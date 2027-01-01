package io.github.vinift.traco.nativo

import android.Manifest
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import android.view.WindowManager
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap

/**
 * window.TracoNative — tudo que a web (js/native.js) pode pedir ao Android.
 * Os métodos rodam numa linha de execução do WebView (não na da tela): o que mexe na tela vai por runOnUiThread.
 * Respostas demoradas voltam por Native._cb(id, json); avisos por Native._ev(tipo, dado).
 */
class Bridge(private val a: MainActivity) {
    private class Out(val name: String, val mime: String, val file: File, val stream: FileOutputStream)
    private val outs = ConcurrentHashMap<Int, Out>()
    private var nextOut = 1

    fun event(type: String, data: String?) = a.js("window.Native&&Native._ev(${a.quote(type)},${a.quote(data)})")
    private fun reply(id: Int, o: JSONObject) = a.js("window.Native&&Native._cb($id,${a.quote(o.toString())})")

    /* v2.15.5: por que o app fechou da última vez — crash.txt (erro do código) + ApplicationExitInfo do Android (falta de memória, queda nativa, travamento…) */
    @JavascriptInterface fun lastExit(): String = try {
        val o = JSONObject(); val f = java.io.File(a.filesDir, "crash.txt")
        if (f.exists()) { o.put("crash", f.readText()); f.delete() }
        if (Build.VERSION.SDK_INT >= 30) {
            val am = a.getSystemService(android.content.Context.ACTIVITY_SERVICE) as android.app.ActivityManager
            val pr = a.getSharedPreferences("traco", android.content.Context.MODE_PRIVATE); val seen = pr.getLong("exitSeen", 0L); var top = seen
            val arr = org.json.JSONArray()
            for (x in am.getHistoricalProcessExitReasons(null, 0, 5)) { if (x.timestamp <= seen) continue; top = maxOf(top, x.timestamp)
                arr.put(JSONObject().put("at", x.timestamp).put("motivo", x.reason).put("desc", x.description ?: "").put("pss", x.pss / 1024).put("rss", x.rss / 1024).put("status", x.status)) }
            pr.edit().putLong("exitSeen", top).apply(); o.put("saidas", arr)
        }
        o.toString()
    } catch (e: Throwable) { "{\"erro\":\"" + (e.message ?: "").replace("\"", "'") + "\"}" }

    @JavascriptInterface fun info(): String = JSONObject()
        .put("app", "nativo").put("ver", BuildConfigLite.version(a)).put("sdk", Build.VERSION.SDK_INT)
        .put("ink", a.ink.supported()).put("page", a.pageOk).put("page2", a.pageOk).put("pgInk", a.pageOk).put("sprs", a.pageOk).put("pdfIdx", true).put("rec", true).put("lm", 1).put("clip", true).toString() /* v2.20: escrita nativa */

    /* v1.88: cor do fundo da abertura (próxima vez que o app abrir) */
    @JavascriptInterface fun bootBg(c: String) { try { val k = Color.parseColor(c); a.getSharedPreferences("traco", android.content.Context.MODE_PRIVATE).edit().putString("bootBg", c).apply()
        a.runOnUiThread { a.bootColor = k; a.window.setBackgroundDrawable(android.graphics.drawable.ColorDrawable(k)) } } catch (_: Exception) {} } /* a página já desenha: tira o ícone do fundo */

    /* ---- tinta ---- */
    /* v1.45.10: diagnóstico de memória para o relatório de bug — lido numa thread a cada 2,5 s (getMemoryInfo é lento); a web lê o último */
    @Volatile private var memJson = "{}"
    @Volatile private var memAt = 0L
    @JavascriptInterface fun memStat(): String {
        val now = System.currentTimeMillis()
        if (now - memAt > 2500) { memAt = now; Thread { memJson = readMem() }.start() }
        return memJson
    }
    private fun readMem(): String = try {
        val mi = android.os.Debug.MemoryInfo(); android.os.Debug.getMemoryInfo(mi)
        val am = a.getSystemService(android.content.Context.ACTIVITY_SERVICE) as android.app.ActivityManager
        val si = android.app.ActivityManager.MemoryInfo(); am.getMemoryInfo(si)
        fun st(k: String): Long = (mi.getMemoryStat(k)?.toLongOrNull() ?: -1024L) / 1024L
        JSONObject().put("gfx", st("summary.graphics")).put("pss", st("summary.total-pss")).put("java", st("summary.java-heap"))
            .put("nat", st("summary.native-heap")).put("livre", si.availMem / 1048576L).put("baixa", si.lowMemory)
            .put("limite", si.threshold / 1048576L).put("t", System.currentTimeMillis()).toString()
    } catch (e: Exception) { JSONObject().put("erro", e.message ?: "?").toString() }

    /* v1.46: desenho nativo da nota (page/PageView.kt; os pixels chegam pelo canal binário criado no MainActivity.pgChannel) */
    @JavascriptInterface fun pgPlace(id: Int, L: Double, x: Double, y: Double) = a.page.place(id, L, x.toFloat(), y.toFloat())
    @JavascriptInterface fun pgPrev(pid: String, id: Int) = a.page.prev(pid, id)
    @JavascriptInterface fun pgFree(id: Int) = a.page.free(id)
    @JavascriptInterface fun pgFrames(json: String) = a.page.frames(json)
    @JavascriptInterface fun pgScene(json: String) = a.page.scene(json)
    @JavascriptInterface fun pgClear() = a.page.clear()
    @JavascriptInterface fun pgStat(): String = a.page.stat()
    /* v2.19: PDF nativo (page/PdfLayer.kt) — a página manda o arquivo uma vez (fileBegin/fileChunk + pdfKeep) e pergunta se a parte visível já está desenhada */
    @JavascriptInterface fun pdfHas(id: String): Boolean = a.page.pdf.has(id)
    @JavascriptInterface fun pdfList(): String = JSONArray(a.page.pdf.list()).toString()
    @JavascriptInterface fun pdfKeep(out: Int, id: String): Boolean { val o = close(out) ?: return false; return a.page.pdf.keep(o.file, id) }
    @JavascriptInterface fun pdfDrop(id: String) = a.page.pdf.drop(id)
    @JavascriptInterface fun pgPdfReady(): Boolean = a.page.pdfReady()
    /** v2.20: escrita nativa pronta na tela (blocos visíveis desenhados) e com os dados até a sequência seq já aplicados */
    @JavascriptInterface fun pgInkReady(seq: Int): Boolean = a.page.inkReady(seq)
    @JavascriptInterface fun pgSprs(): String = a.page.sprHas() // v2.86.0: "último número aplicado|figurinhas que estão aqui"
    /* v1.46.1: print da janela inteira (WebView + página nativa; a tinta ao vivo, que é outra superfície, não entra) para o relatório de bug.
       Responde {jpg: base64} (escala 0,1–1, JPEG 72) ou {error} */
    @JavascriptInterface fun screenshot(id: Int, scale: Double) {
        a.runOnUiThread {
            try {
                val v = a.window.decorView; val w = v.width; val h = v.height
                if (w <= 0 || h <= 0) { reply(id, JSONObject().put("error", "sem tela")); return@runOnUiThread }
                val bmp = android.graphics.Bitmap.createBitmap(w, h, android.graphics.Bitmap.Config.ARGB_8888)
                android.view.PixelCopy.request(a.window, bmp, { r ->
                    if (r != android.view.PixelCopy.SUCCESS) { bmp.recycle(); reply(id, JSONObject().put("error", "PixelCopy $r")); return@request }
                    Thread {
                        try {
                            val k = scale.coerceIn(0.1, 1.0); val sc = android.graphics.Bitmap.createScaledBitmap(bmp, (w * k).toInt().coerceAtLeast(1), (h * k).toInt().coerceAtLeast(1), true)
                            val out = java.io.ByteArrayOutputStream(); sc.compress(android.graphics.Bitmap.CompressFormat.JPEG, 72, out)
                            if (sc !== bmp) sc.recycle(); bmp.recycle()
                            reply(id, JSONObject().put("jpg", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)))
                        } catch (e: Throwable) { reply(id, JSONObject().put("error", e.message ?: "erro")) }
                    }.start()
                }, android.os.Handler(android.os.Looper.getMainLooper()))
            } catch (e: Throwable) { reply(id, JSONObject().put("error", e.message ?: "erro")) }
        }
    }

    @JavascriptInterface fun inputLog(): String = synchronized(a.inLog) { JSONArray(a.inLog.toList()).toString() }
    @JavascriptInterface fun inkGo(style: String): Int = a.ink.go(style)
    /* v1.46.15: com o desenho nativo da nota, a tinta ao vivo só sai DEPOIS que a fila da página processou os pixels já enviados
       (o bloco com a letra nova) e a PageView desenhou 2 quadros com ele. Antes a tinta saía primeiro → a letra piscava (relatório 28/11) */
    @JavascriptInterface fun inkClear(ids: String) {
        if (!a.pageOk || ids == "all") { a.ink.clear(ids); return }
        try { a.pgHandler.post { a.page.postOnAnimation { a.page.postOnAnimation { a.ink.clear(ids) } } } } catch (_: Throwable) { a.ink.clear(ids) }
    }
    /* v1.46.16: "cerca" da camada nativa: responde depois que a fila dos pixels processou o que já chegou e a PageView desenhou 2 quadros
       (a página só tira a prévia do traço — degradê, marca-texto — depois disso; antes a letra sumia por alguns quadros) */
    @JavascriptInterface fun pgFence(id: Int) {
        if (!a.pageOk) { reply(id, JSONObject().put("ok", 0)); return }
        try { a.pgHandler.post { a.page.postOnAnimation { a.page.postOnAnimation { a.page.postDelayed({ reply(id, JSONObject().put("ok", 1)) }, 24) } } } } catch (_: Throwable) { reply(id, JSONObject().put("ok", 0)) }
    }
    /* v2.21: leitura da escrita no aparelho (ML Kit) — estado/baixar o modelo de português e reconhecer uma linha/palavra */
    private val inkRec by lazy { io.github.vinift.traco.nativo.ink.InkRec() }
    @JavascriptInterface fun recModel(id: Int, download: Boolean, wifiOnly: Boolean) { a.runOnUiThread { try { inkRec.model(download, wifiOnly) { reply(id, it) } } catch (e: Throwable) { reply(id, JSONObject().put("ok", 0).put("erro", e.message ?: "falhou")) } } }
    @JavascriptInterface fun recInk(id: Int, json: String) { a.runOnUiThread { try { inkRec.recognize(json) { reply(id, it) } } catch (e: Throwable) { reply(id, JSONObject().put("ok", 0).put("erro", e.message ?: "falhou")) } } }
    /* v2.48: modelo de linguagem das sugestões (ink/Lm.kt, cpp/lm.c); respostas por Native._cb */
    val lm by lazy { io.github.vinift.traco.nativo.ink.Lm(a.applicationContext) }
    @Volatile var lmUsed = false
    @JavascriptInterface fun lmState(id: Int, m: String) { reply(id, lm.state(m)) }
    @JavascriptInterface fun lmGet(id: Int, m: String, url: String, sha: String, size: Double, wifiOnly: Boolean) = lm.get(m, url, sha, size.toLong(), wifiOnly) { reply(id, it) }
    @JavascriptInterface fun lmDrop(id: Int) { lm.drop { reply(id, it) } }
    @JavascriptInterface fun lmReset() = lm.reset()
    @JavascriptInterface fun lmAsk(id: Int, json: String) { lmUsed = true; lm.ask(json) { reply(id, it) } }
    /* v2.99.0: Bluetooth com o computador (BtLink.kt); avisos "bt" e "btm" */
    private val btL = lazy { BtLink(a) { t, d -> event(t, d) } }
    @JavascriptInterface fun btState(): String = btL.value.state()
    @JavascriptInterface fun btStart(id: Int) = btL.value.start { reply(id, it) }
    @JavascriptInterface fun btSend(line: String): Boolean = btL.isInitialized() && btL.value.send(line)
    @JavascriptInterface fun btStop() { if (btL.isInitialized()) btL.value.stop() }
    @JavascriptInterface fun inkDebug(): String = a.ink.debugJson()
    @JavascriptInterface fun inkPts(id: Int): String = a.ink.ptsJson(id)
    @JavascriptInterface fun inkEnd(id: Int, x: Double, y: Double) = a.ink.endFrom(id, x.toFloat(), y.toFloat())

    /* ---- arquivos para fora: a web manda em pedaços base64 ---- */
    @JavascriptInterface fun fileBegin(name: String, mime: String): Int {
        val dir = File(a.cacheDir, "out").apply { mkdirs() }
        val id = synchronized(this) { nextOut++ }
        val safe = name.replace(Regex("[\\\\/:*?\"<>|]"), "_").ifBlank { "arquivo" }
        val f = File(dir, "$id-$safe")
        outs[id] = Out(safe, mime, f, FileOutputStream(f))
        return id
    }
    @JavascriptInterface fun fileChunk(id: Int, b64: String) { outs[id]?.stream?.write(Base64.decode(b64, Base64.DEFAULT)) }
    private fun close(id: Int): Out? = outs.remove(id)?.also { try { it.stream.close() } catch (_: Exception) {} }

    @JavascriptInterface fun shareFiles(ids: String, title: String): String {
        val list = ids.split(',').mapNotNull { it.trim().toIntOrNull() }.mapNotNull { close(it) }
        if (list.isEmpty()) return "nenhum arquivo"
        return try {
            val uris = ArrayList(list.map { FileProvider.getUriForFile(a, a.packageName + ".files", it.file) })
            val i = if (uris.size == 1) Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris[0])
                    else Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
            i.type = if (list.all { it.mime == list[0].mime }) list[0].mime else "*/*"
            if (title.isNotBlank()) i.putExtra(Intent.EXTRA_SUBJECT, title)
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            a.runOnUiThread { a.startActivity(Intent.createChooser(i, title.ifBlank { "Compartilhar" })) }
            ""
        } catch (e: Exception) { e.message ?: "erro" }
    }
    @JavascriptInterface fun shareText(text: String, title: String): String = try {
        val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
        a.runOnUiThread { a.startActivity(Intent.createChooser(i, title.ifBlank { "Compartilhar" })) }; ""
    } catch (e: Exception) { e.message ?: "erro" }

    /* salvar na pasta Downloads (sem pedir permissão) */
    @JavascriptInterface fun saveFile(id: Int): String {
        val o = close(id) ?: return "arquivo não encontrado"
        return try {
            val v = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, o.name); put(MediaStore.Downloads.MIME_TYPE, o.mime)
                put(MediaStore.Downloads.RELATIVE_PATH, "Download/Traço")
            }
            val uri = a.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: return "sem acesso à pasta Downloads"
            a.contentResolver.openOutputStream(uri)?.use { out -> o.file.inputStream().use { it.copyTo(out) } }
            o.file.delete(); ""
        } catch (e: Exception) { e.message ?: "erro" }
    }

    /* ---- v1.90: cópia no tablet (Documentos/Traço/Backup) e espaço livre ---- */
    @JavascriptInterface fun bakWrite(id: Int, name: String): String { val o = close(id) ?: return "arquivo não encontrado"; return a.bak.write(o.file, name) }
    @JavascriptInterface fun bakList(): String = a.bak.list()
    @JavascriptInterface fun bakDelete(name: String): String = a.bak.delete(name)
    /* v2.40.5: as mesmas, fora da vez da página. As chamadas da ponte são síncronas: gravar a cópia de uma nota de 14 MB segurava a tela ~2 s,
       justo quando o usuário voltava a mexer (relatório de 23/12). Uma por vez, na ordem, com resposta por Native._cb. */
    private val bakEx = java.util.concurrent.Executors.newSingleThreadExecutor { r -> Thread(r, "traco-bak").apply { priority = Thread.MIN_PRIORITY } }
    @JavascriptInterface fun bakWriteA(rid: Int, id: Int, name: String) { val o = close(id); bakEx.execute { reply(rid, JSONObject().put("err", if (o == null) "arquivo não encontrado" else a.bak.write(o.file, name))) } }
    @JavascriptInterface fun bakListA(rid: Int) { bakEx.execute { reply(rid, try { JSONObject(a.bak.list()) } catch (_: Exception) { JSONObject().put("files", JSONArray()) }) } }
    @JavascriptInterface fun bakDeleteA(rid: Int, name: String) { bakEx.execute { reply(rid, JSONObject().put("err", a.bak.delete(name))) } }
    @JavascriptInterface fun bakPick(id: Int) = a.runOnUiThread {
        a.treeCb = { ok -> reply(id, JSONObject().put("ok", ok)) }
        try { a.treePick.launch(null) } catch (e: Exception) { a.treeCb = null; reply(id, JSONObject().put("ok", false).put("error", e.message ?: "erro")) }
    }
    @JavascriptInterface fun diskStat(id: Int, full: Boolean) { Thread { reply(id, a.bak.disk(full)) }.start() }

    /* ---- v2.0.3: pedidos à API do Claude pelo Android (no WebView a chamada direta falhava com "sem conexão").
       Só https://api.anthropic.com; a chave vem da página (é do usuário) e não fica guardada aqui. ---- */
    @JavascriptInterface fun http(id: Int, url: String, method: String, headers: String, body: String?) {
        Thread {
            val o = JSONObject()
            try {
                val u = java.net.URL(url)
                if (u.protocol != "https" || u.host != "api.anthropic.com") throw IllegalArgumentException("endereço não permitido")
                val c = u.openConnection() as java.net.HttpURLConnection
                c.requestMethod = method; c.connectTimeout = 30000; c.readTimeout = 300000
                val h = JSONObject(headers); for (k in h.keys()) c.setRequestProperty(k, h.getString(k))
                if (body != null && method != "GET") { c.doOutput = true; c.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) } }
                val st = c.responseCode
                val txt = (if (st >= 400) c.errorStream else c.inputStream)?.use { it.readBytes().toString(Charsets.UTF_8) } ?: ""
                val hs = JSONObject(); for ((k, v) in c.headerFields) if (k != null && v != null) hs.put(k.lowercase(), v.joinToString(", "))
                o.put("status", st).put("headers", hs).put("body", txt); c.disconnect()
            } catch (e: Exception) { o.put("error", e.toString()) }
            reply(id, o)
        }.start()
    }

    /* ---- tela acesa ---- */
    @JavascriptInterface fun keepScreen(on: Boolean) = a.runOnUiThread {
        if (on) a.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else a.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    /* ---- notificações e alarme ---- */
    @JavascriptInterface fun notifyOk(): Boolean = Build.VERSION.SDK_INT < 33 ||
        ContextCompat.checkSelfPermission(a, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    @JavascriptInterface fun notifyAsk() { if (Build.VERSION.SDK_INT >= 33) a.runOnUiThread { a.notifyPerm.launch(Manifest.permission.POST_NOTIFICATIONS) } }
    @JavascriptInterface fun notify(tag: String, title: String, body: String, opts: String) {
        val o = try { JSONObject(opts) } catch (_: Exception) { JSONObject() }
        val acts = o.optJSONArray("actions") ?: JSONArray()
        Notify.show(a, tag, title, body, o.optBoolean("silent", true), o.optBoolean("sticky", false),
            (0 until acts.length()).map { acts.getJSONArray(it).let { x -> x.getString(0) to x.getString(1) } })
    }
    @JavascriptInterface fun notifyCancel(tag: String) = Notify.cancel(a, tag)
    @JavascriptInterface fun alarmAt(at: Double, title: String, body: String) = Notify.alarmAt(a, at.toLong(), title, body)
    @JavascriptInterface fun alarmCancel() = Notify.alarmCancel(a)

    /* ---- Drive ---- */
    /* v1.3.1: o Google Play guarda a chave de acesso; se o Drive a recusou (401), esquece para a próxima vir nova */
    @JavascriptInterface fun driveForget(id: Int, token: String) {
        Thread {
            try { com.google.android.gms.auth.GoogleAuthUtil.clearToken(a, token) } catch (_: Exception) {}
            reply(id, JSONObject().put("ok", true))
        }.start()
    }
    @JavascriptInterface fun driveAuth(id: Int, interactive: Boolean) = a.runOnUiThread {
        DriveAuth.authorize(a, interactive) { res -> reply(id, res) }
    }
    @JavascriptInterface fun driveAuthRead(id: Int, interactive: Boolean) = a.runOnUiThread {
        DriveAuth.authorize(a, interactive, true) { res -> reply(id, res) }
    }

    /* ---- outros ---- */
    @JavascriptInterface fun openExternal(url: String) = a.openExternal(url)
    /* v2.33: pedidos ao Claude (aba IA). A leitura só vale com o app na frente, e a web só chama no toque em "Colar resposta" */
    @JavascriptInterface fun clipSet(text: String): String = try { a.clip().setPrimaryClip(android.content.ClipData.newPlainText("Traço", text)); "" } catch (e: Throwable) { e.message ?: "erro" }
    @JavascriptInterface fun clipGet(id: Int) = a.runOnUiThread {
        val o = JSONObject()
        try { val c = a.clip().primaryClip; o.put("text", if (c != null && c.itemCount > 0) c.getItemAt(0).coerceToText(a).toString() else "") } catch (e: Throwable) { o.put("error", e.message ?: "erro") }
        reply(id, o)
    }
    @JavascriptInterface fun openClaude(text: String) = a.runOnUiThread { a.openClaude(text) }
    @JavascriptInterface fun inbox(): String = a.inbox.list()
    @JavascriptInterface fun inboxDone(id: String) = a.inbox.done(id)
}
