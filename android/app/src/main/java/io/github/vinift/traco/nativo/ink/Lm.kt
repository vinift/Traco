package io.github.vinift.traco.nativo.ink

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.RandomAccessFile
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * v2.48 — Modelo de linguagem das sugestões NO APARELHO (Tucano-160m, só português, ~116 MB baixados uma vez no Wi-Fi).
 * A conta é feita por cpp/lm.c (biblioteca traco_lm). Tudo numa linha só (`ex`): o motor atende uma chamada por vez. Ocupa ~200 MB enquanto está
 * aberto: fecha sozinho depois de 4 min sem uso ou quando o Android pede memória, e reabre no próximo uso.
 * Proteção: se o app cair DENTRO da conta (biblioteca nativa derruba o processo inteiro), a marca "lm-rodando" fica no disco; na 2ª vez o modelo não
 * abre mais até um APK novo ou até ele desligar e ligar nas Configurações; as sugestões voltam para a ordem simples (Spell.rankCands sem modelo).
 */
class Lm(private val ctx: Context) {
    private external fun nOpen(path: ByteArray, threads: Int): Int
    private external fun nClose()
    private external fun nScore(ctx: ByteArray, cands: ByteArray, c: FloatArray, lam: Float, top: Int, max: Int): FloatArray?
    private external fun nNext(ctx: ByteArray, k: Int, s: FloatArray): ByteArray?

    private val ex = Executors.newSingleThreadScheduledExecutor { r -> Thread(r, "traco-lm") }
    private val net = Executors.newSingleThreadExecutor { r -> Thread(r, "traco-lm-net") }
    private val dir = File(ctx.filesDir, "lm")
    private val mark = File(ctx.filesDir, "lm-rodando")
    private val falls = File(ctx.filesDir, "lm-quedas")
    private var open = ""            /* nome do modelo aberto (só em `ex`) */
    private var idle: ScheduledFuture<*>? = null
    @Volatile private var got = 0L   /* baixado até agora */
    @Volatile private var total = 0L
    @Volatile private var busy = false
    @Volatile private var err = ""

    private fun ver(): Long = try { val p = ctx.packageManager.getPackageInfo(ctx.packageName, 0); p.longVersionCode } catch (_: Exception) { 0L }
    /** o processador tem as instruções que a biblioteca usa? */
    private val cpu: Boolean by lazy { try { File("/proc/cpuinfo").readText().contains("asimddp") } catch (_: Exception) { false } }
    private val lib: Boolean by lazy { try { System.loadLibrary("traco_lm"); true } catch (_: Throwable) { false } }
    /** a marca ficou no disco = o app acabou no meio da conta. Uma vez pode ser o Android fechando o app; duas na mesma versão = desliga */
    private fun fell(): Boolean = try {
        val v = ver().toString(); val old = if (falls.exists()) falls.readText().trim().split(' ') else emptyList(); var n = if (old.size == 2 && old[0] == v) old[1].toIntOrNull() ?: 0 else 0
        if (mark.exists()) { if (mark.readText().trim() == v) { n++; falls.writeText("$v $n") }; mark.delete() }
        n >= 2
    } catch (_: Exception) { false }
    @Volatile private var bad = fell()
    fun reset() { falls.delete(); bad = false }
    private fun file(id: String) = File(dir, id.filter { it.isLetterOrDigit() || it == '-' } + ".tlm")

    fun state(id: String): JSONObject = JSONObject().put("ok", 1).put("tem", if (file(id).exists()) 1 else 0).put("cpu", if (cpu) 1 else 0).put("caiu", if (bad) 1 else 0)
        .put("baixando", if (busy) 1 else 0).put("feito", got).put("total", total).put("erro", err)

    private fun wifi(): Boolean = try {
        val m = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        m.getNetworkCapabilities(m.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) == true
    } catch (_: Exception) { false }

    /** baixa (continua de onde parou), confere tamanho e SHA-256 e só então troca o nome */
    fun get(id: String, url: String, sha: String, size: Long, wifiOnly: Boolean, cb: (JSONObject) -> Unit) {
        if (file(id).exists() || busy) { cb(state(id)); return }
        if (!cpu) { cb(state(id).put("ok", 0)); return }
        if (wifiOnly && !wifi()) { cb(state(id).put("ok", 0).put("semWifi", 1)); return }
        busy = true; err = ""; total = size
        net.execute {
            try {
                dir.mkdirs(); val part = File(dir, file(id).name + ".part")
                if (part.length() > size) part.delete()
                if (dir.usableSpace < size - part.length() + 200_000_000L) throw Exception("pouco espaço no tablet")
                var tries = 0
                while (part.length() < size) {
                    if (wifiOnly && !wifi()) throw Exception("o Wi-Fi caiu; continua de onde parou")
                    try { fetch(url, part, size) } catch (e: Exception) { if (++tries > 4) throw e; Thread.sleep(3000L * tries) }
                }
                val md = MessageDigest.getInstance("SHA-256"); part.inputStream().use { i -> val b = ByteArray(1 shl 18); while (true) { val n = i.read(b); if (n < 0) break; md.update(b, 0, n) } }
                if (md.digest().joinToString("") { "%02x".format(it) } != sha.lowercase()) { part.delete(); throw Exception("o arquivo chegou com defeito; tente de novo") }
                dir.listFiles()?.forEach { if (it != part) it.delete() } /* modelo antigo */
                if (!part.renameTo(file(id))) throw Exception("não consegui guardar o arquivo")
            } catch (e: Exception) { err = e.message ?: "falhou" } finally { busy = false }
            cb(state(id).put("ok", if (err.isEmpty()) 1 else 0))
        }
    }
    private fun fetch(url: String, part: File, size: Long) {
        val h = URL(url).openConnection() as HttpURLConnection; h.connectTimeout = 20000; h.readTimeout = 30000; h.instanceFollowRedirects = true
        var at = part.length(); if (at > 0) h.setRequestProperty("Range", "bytes=$at-")
        try {
            val c = h.responseCode; if (c != 200 && c != 206) throw Exception("o servidor respondeu $c")
            if (c == 200) at = 0
            RandomAccessFile(part, "rw").use { f -> f.setLength(at); f.seek(at); h.inputStream.use { i -> val b = ByteArray(1 shl 16); while (true) { val n = i.read(b); if (n < 0) break; if (at + n > size) throw Exception("arquivo maior que o esperado"); f.write(b, 0, n); at += n; got = at } } }
        } finally { h.disconnect() }
    }

    fun drop(cb: (JSONObject) -> Unit) = ex.execute { shut(); dir.listFiles()?.forEach { it.delete() }; got = 0; reset(); cb(JSONObject().put("ok", 1)) }

    private fun shut() { idle?.cancel(false); idle = null; if (open.isNotEmpty()) { open = ""; nClose() } }
    /** o Android pediu memória, ou o app saiu da frente */
    fun trim() { if (lib) ex.execute { shut() } }

    /** j = {id, ctx, c: [palavras], s: [notas da leitura], lam, top, nx: contexto da próxima palavra, k} → {ok, s: [total ou null], n: [[palavra, lnP]…], ms} */
    fun ask(json: String, cb: (JSONObject) -> Unit) = ex.execute {
        val t0 = System.nanoTime()
        try {
            val j = JSONObject(json); val id = j.getString("id")
            if (bad || !cpu || !lib) { cb(JSONObject().put("ok", 0).put("erro", if (bad) "desligado depois de uma queda" else "processador sem suporte")); return@execute }
            if (!file(id).exists()) { cb(JSONObject().put("ok", 0).put("erro", "sem modelo")); return@execute }
            mark.writeText(ver().toString())
            if (open != id) { shut(); val r = nOpen(file(id).path.toByteArray(), 4); if (r != 1) { mark.delete(); if (r == -1 || r == -2 || r == -4) file(id).delete(); cb(JSONObject().put("ok", 0).put("erro", "não abriu ($r)")); return@execute }; open = id }
            val o = JSONObject().put("ok", 1); val c = j.optJSONArray("c")
            if (c != null && c.length() > 0) {
                val s = j.getJSONArray("s"); val n = minOf(c.length(), s.length(), 1000); val w = StringBuilder(); val f = FloatArray(n)
                for (i in 0 until n) { if (i > 0) w.append('\n'); w.append(c.getString(i).replace('\n', ' ')); f[i] = s.getDouble(i).toFloat() }
                val r = nScore(j.getString("ctx").toByteArray(), w.toString().toByteArray(), f, j.optDouble("lam", 0.5).toFloat(), j.optInt("top", 3), 64)
                if (r != null) o.put("s", JSONArray().also { a -> for (v in r) a.put(if (v > -1e8f) Math.round(v * 1000) / 1000.0 else JSONObject.NULL) }) else o.put("ok", 0)
            }
            val nx = j.optString("nx", ""); val k = j.optInt("k", 0).coerceIn(0, 8)
            if (k > 0 && nx.isNotEmpty()) { val s = FloatArray(k); val r = nNext(nx.toByteArray(), k, s); if (r != null) o.put("n", JSONArray().also { a -> String(r).split('\n').filter { it.isNotEmpty() }.forEachIndexed { i, p -> if (i < k) a.put(JSONArray().put(p).put(Math.round(s[i] * 1000) / 1000.0)) } }) }
            mark.delete(); idle?.cancel(false); idle = ex.schedule({ shut() }, 4, TimeUnit.MINUTES)
            cb(o.put("ms", (System.nanoTime() - t0) / 1_000_000))
        } catch (e: Throwable) { mark.delete(); cb(JSONObject().put("ok", 0).put("erro", e.message ?: "falhou")) }
    }
}
