package io.github.vinift.traco.nativo

import android.content.ContentUris
import android.content.ContentValues
import android.net.Uri
import android.os.Environment
import android.os.StatFs
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.webkit.WebResourceResponse
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import java.net.URLDecoder

/**
 * v1.90: cópia automática das notas no próprio tablet, FORA do WebView — pasta Documentos/Traço/Backup
 * (MediaStore, sem pedir permissão). Serve para quando o banco do WebView não abre ou some (relato de 11/12/2026).
 *
 * Os arquivos têm os mesmos nomes/formato do backup do Drive (nota-<id>.traco, arquivo-<id>.pdf|img, biblioteca.json, estudo.json).
 * A web lê de volta pelo endereço .../Traco/__native/bak/<nome> (como o inbox).
 *
 * Depois de desinstalar e instalar de novo o Android tira do app a "posse" desses arquivos: aí a web pede a pasta pelo
 * seletor do sistema (SAF, `tree`), que fica guardado com permissão de leitura.
 */
class LocalBak(private val a: MainActivity) {
    companion object { const val REL = "Documents/Traço/Backup/" }
    private val col: Uri = MediaStore.Files.getContentUri("external")
    private val prefs get() = a.getSharedPreferences("traco", android.content.Context.MODE_PRIVATE)
    @Volatile var tree: Uri? = prefs.getString("bakTree", null)?.let { Uri.parse(it) }

    private fun own(name: String): Uri? = try {
        a.contentResolver.query(col, arrayOf(MediaStore.MediaColumns._ID),
            "${MediaStore.MediaColumns.RELATIVE_PATH}=? AND ${MediaStore.MediaColumns.DISPLAY_NAME}=?", arrayOf(REL, name), null)?.use { c ->
            if (c.moveToFirst()) ContentUris.withAppendedId(col, c.getLong(0)) else null
        }
    } catch (_: Exception) { null }

    /* grava num arquivo novo ("<nome>.novo") e só depois troca pelo antigo: se o app fechar no meio, a cópia anterior continua inteira */
    fun write(src: File, name: String): String {
        try {
            val tmpName = "$name.novo"
            own(tmpName)?.let { try { a.contentResolver.delete(it, null, null) } catch (_: Exception) {} }
            val v = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, tmpName)
                put(MediaStore.MediaColumns.MIME_TYPE, "application/octet-stream") /* octet-stream: o Android não troca a extensão do nome */
                put(MediaStore.MediaColumns.RELATIVE_PATH, REL)
            }
            val uri = a.contentResolver.insert(col, v) ?: return "sem acesso à pasta Documentos"
            val ok = a.contentResolver.openOutputStream(uri, "w")?.use { out -> src.inputStream().use { it.copyTo(out) }; true } ?: false
            if (!ok) { try { a.contentResolver.delete(uri, null, null) } catch (_: Exception) {}; return "não consegui gravar" }
            own(name)?.let { try { a.contentResolver.delete(it, null, null) } catch (_: Exception) {} }
            a.contentResolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.DISPLAY_NAME, name) }, null, null)
            return ""
        } catch (e: Exception) { return e.message ?: "erro" } finally { src.delete() }
    }

    fun delete(name: String): String = try { own(name)?.let { a.contentResolver.delete(it, null, null) }; "" } catch (e: Exception) { e.message ?: "erro" }

    /* lista: arquivos do próprio app; se não houver nenhum e o usuário escolheu a pasta (reinstalou), lista a pasta escolhida */
    fun list(): String {
        val arr = JSONArray(); var src = "own"
        try {
            a.contentResolver.query(col, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.DATE_MODIFIED),
                "${MediaStore.MediaColumns.RELATIVE_PATH}=?", arrayOf(REL), null)?.use { c ->
                while (c.moveToNext()) { val n = c.getString(0) ?: continue; if (n.endsWith(".novo")) continue
                    arr.put(JSONObject().put("n", n).put("s", c.getLong(1)).put("t", c.getLong(2) * 1000)) }
            }
        } catch (_: Exception) {}
        if (arr.length() == 0 && tree != null) { src = "tree"; for (x in treeKids()) arr.put(JSONObject().put("n", x.name).put("s", x.size).put("t", x.time)) }
        return JSONObject().put("src", src).put("files", arr).put("tree", tree != null).toString()
    }

    private class Kid(val name: String, val id: String, val size: Long, val time: Long)
    private fun treeKids(): List<Kid> {
        val t = tree ?: return emptyList()
        val out = ArrayList<Kid>()
        try {
            val kids = DocumentsContract.buildChildDocumentsUriUsingTree(t, DocumentsContract.getTreeDocumentId(t))
            a.contentResolver.query(kids, arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_SIZE, DocumentsContract.Document.COLUMN_LAST_MODIFIED), null, null, null)?.use { c ->
                while (c.moveToNext()) { val n = c.getString(1) ?: continue; if (n.endsWith(".novo")) continue
                    out.add(Kid(n, c.getString(0), c.getLong(2), c.getLong(3))) }
            }
        } catch (_: Exception) {}
        return out
    }
    fun chooseTree(u: Uri?) {
        if (u != null) try { a.contentResolver.takePersistableUriPermission(u, android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION) } catch (_: Exception) {}
        tree = u; prefs.edit().putString("bakTree", u?.toString()).apply()
    }

    private fun open(name: String): InputStream? {
        own(name)?.let { u -> try { return a.contentResolver.openInputStream(u) } catch (_: Exception) {} }
        val t = tree ?: return null
        val k = treeKids().firstOrNull { it.name == name } ?: return null
        return try { a.contentResolver.openInputStream(DocumentsContract.buildDocumentUriUsingTree(t, k.id)) } catch (_: Exception) { null }
    }

    fun intercept(u: Uri): WebResourceResponse? {
        if (u.host != MainActivity.HOST) return null
        val p = u.encodedPath ?: return null
        val k = p.indexOf("/__native/bak/"); if (k < 0) return null
        val name = try { URLDecoder.decode(p.substring(k + 14), "UTF-8") } catch (_: Exception) { return null }
        if (name.isBlank() || name.contains('/')) return null
        val s = open(name) ?: return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), null)
        return WebResourceResponse("application/octet-stream", null, 200, "OK", mapOf("Cache-Control" to "no-store", "Access-Control-Allow-Origin" to "*"), s)
    }

    /* espaço do tablet e do app (painel "Armazenamento" das Configurações) */
    private fun dirSize(f: File, depth: Int = 0): Long {
        if (depth > 40) return 0L
        val l = f.listFiles() ?: return if (f.isFile) f.length() else 0L
        var s = 0L; for (x in l) s += if (x.isDirectory) dirSize(x, depth + 1) else x.length(); return s
    }
    fun disk(full: Boolean): JSONObject = try {
        val st = StatFs(Environment.getDataDirectory().path)
        val o = JSONObject().put("free", st.availableBytes).put("total", st.totalBytes)
        if (full) { val data = File(a.applicationInfo.dataDir); o.put("app", dirSize(data)).put("web", dirSize(File(data, "app_webview"))).put("cache", dirSize(a.cacheDir)) }
        o
    } catch (e: Exception) { JSONObject().put("error", e.message ?: "erro") }
}
