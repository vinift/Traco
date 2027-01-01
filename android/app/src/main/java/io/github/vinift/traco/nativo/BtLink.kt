package io.github.vinift.traco.nativo

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothServerSocket
import android.bluetooth.BluetoothSocket
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.Executors

/**
 * v2.99.0: ligação por Bluetooth com o Leitor aberto no navegador de um computador (Web Serial, que fala RFCOMM pelo serviço padrão de porta serial).
 * O tablet espera; quem liga é o computador, que precisa estar pareado. Uma linha de texto por mensagem, nos dois sentidos.
 * Só funciona enquanto a página pede (btStart/btStop). Avisos: "bt" = {e: on|off|err, n}; "btm" = a linha que chegou.
 */
@SuppressLint("MissingPermission") // conferida em can()
class BtLink(private val a: MainActivity, private val ev: (String, String) -> Unit) {
    private val spp: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
    private val lk = Any()
    private var srv: BluetoothServerSocket? = null
    private var con: BluetoothSocket? = null
    @Volatile private var run = 0 // muda a cada start/stop: a linha de execução antiga percebe e sai
    @Volatile private var name = ""
    private val out = Executors.newSingleThreadExecutor { r -> Thread(r, "bt-envia").apply { isDaemon = true } }

    private fun ad(): BluetoothAdapter? = (a.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter
    private fun can() = Build.VERSION.SDK_INT < 31 || ContextCompat.checkSelfPermission(a, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED
    fun state(): String { val d = ad(); return JSONObject().put("tem", d != null).put("perm", can()).put("ligado", d?.isEnabled == true).put("espera", synchronized(lk) { srv != null }).put("con", synchronized(lk) { con != null }).put("n", name).toString() }

    fun start(reply: (JSONObject) -> Unit) {
        if (!can()) { a.runOnUiThread { a.btCb = { ok -> if (ok) start(reply) else reply(JSONObject().put("error", "perm")) }; a.btPerm.launch(Manifest.permission.BLUETOOTH_CONNECT) }; return }
        val d = ad(); if (d == null) { reply(JSONObject().put("error", "sem")); return }; if (!d.isEnabled) { reply(JSONObject().put("error", "off")); return }
        stop(); val me = ++run
        val s = try { d.listenUsingRfcommWithServiceRecord("Traco", spp) } catch (e: Throwable) { reply(JSONObject().put("error", e.message ?: "falhou")); return }
        synchronized(lk) { srv = s }
        Thread({
            while (run == me) {
                val c = try { s.accept() } catch (e: Throwable) { if (run == me) ev("bt", JSONObject().put("e", "err").put("n", e.message ?: "").toString()); break }
                if (run != me) { shut(c); break }
                val old = synchronized(lk) { val o = con; con = c; o }; shut(old); name = try { c.remoteDevice?.name ?: "" } catch (_: Throwable) { "" }
                ev("bt", JSONObject().put("e", "on").put("n", name).toString()); Thread({ read(c) }, "bt-recebe").apply { isDaemon = true }.start()
            }
            synchronized(lk) { if (srv === s) srv = null }
        }, "bt-espera").apply { isDaemon = true }.start()
        reply(JSONObject().put("ok", 1))
    }
    private fun read(c: BluetoothSocket) {
        try {
            val r = c.inputStream.buffered(65536); val b = java.io.ByteArrayOutputStream()
            while (true) { val x = r.read(); if (x < 0) break; if (x != 10) { b.write(x); if (b.size() > 8_000_000) break; continue }; if (b.size() > 0) ev("btm", b.toString("UTF-8")); b.reset() }
        } catch (_: Throwable) {}
        val mine = synchronized(lk) { if (con === c) { con = null; true } else false }; shut(c); if (mine) ev("bt", JSONObject().put("e", "off").toString())
    }
    fun send(line: String): Boolean {
        val c = synchronized(lk) { con } ?: return false
        out.execute { try { c.outputStream.write((line + "\n").toByteArray()); c.outputStream.flush() } catch (_: Throwable) { shut(c) } }; return true
    }
    fun stop() { run++; val (s, c) = synchronized(lk) { val p = Pair(srv, con); srv = null; con = null; p }; try { s?.close() } catch (_: Throwable) {}; shut(c) }
    private fun shut(c: BluetoothSocket?) { try { c?.close() } catch (_: Throwable) {} }
}
