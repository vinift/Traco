package io.github.vinift.traco.nativo.page

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.os.Handler
import android.os.HandlerThread
import android.os.ParcelFileDescriptor
import java.io.File

/**
 * v2.19 — PDF nativo: o Android desenha o PDF da nota com o PdfRenderer (motor PDFium, o mesmo do Chrome), numa thread própria,
 * só o recorte visível e na resolução da tela. Antes era o pdf.js (JavaScript) desenhando a página inteira a ~2,8× dentro do WebView,
 * o que era quase todo o tempo de abrir uma nota com PDF.
 * Os arquivos ficam em filesDir/pdf/<blobId>.pdf (a página manda uma vez, em pedaços: Bridge.pdfKeep).
 * O PdfRenderer não aceita duas páginas abertas nem duas threads: tudo passa pela mesma HandlerThread, um pedido por vez.
 */
class PdfLayer(private val dir: File, private val onImg: (Img) -> Unit, private val done: (Req) -> Boolean = { false }) {
    /** pedido: página pid (arquivo, índice) cujo PDF ocupa pw×ph unidades da página; desenhar o recorte (rx, ry, rw, rh) com k px por unidade */
    class Req(val pid: String, val file: String, val index: Int, val pw: Float, val ph: Float, val rx: Float, val ry: Float, val rw: Float, val rh: Float, val k: Float)
    class Img(val pid: String, val file: String, val index: Int, val bmp: Bitmap, val rx: Float, val ry: Float, val rw: Float, val rh: Float, val k: Float, val g: Int = 0)

    private val th = HandlerThread("traco-pdf").apply { start() }
    private val h = Handler(th.looper)
    @Volatile private var gen = 0
    private var docFile: String? = null
    private var pfd: ParcelFileDescriptor? = null
    private var ren: PdfRenderer? = null

    init { dir.mkdirs() }

    private fun safe(id: String) = id.replace(Regex("[^A-Za-z0-9_-]"), "_")
    fun fileOf(id: String) = File(dir, safe(id) + ".pdf")
    fun has(id: String): Boolean = try { fileOf(id).length() > 0 } catch (_: Throwable) { false }
    fun list(): List<String> = try { dir.listFiles()?.filter { it.name.endsWith(".pdf") }?.map { it.name.removeSuffix(".pdf") } ?: emptyList() } catch (_: Throwable) { emptyList() }

    /** guarda o arquivo recebido (confere se o PdfRenderer abre; senão apaga) */
    fun keep(src: File, id: String): Boolean = try {
        val dst = fileOf(id); val tmp = File(dir, safe(id) + ".tmp")
        tmp.delete(); if (!src.renameTo(tmp)) { src.copyTo(tmp, true); src.delete() }
        val ok = try {
            val f = ParcelFileDescriptor.open(tmp, ParcelFileDescriptor.MODE_READ_ONLY)
            try { val pr = PdfRenderer(f); try { pr.pageCount > 0 } finally { pr.close() } } finally { try { f.close() } catch (_: Throwable) {} }
        } catch (_: Throwable) { false }
        if (ok) { dst.delete(); tmp.renameTo(dst) } else tmp.delete()
        ok
    } catch (_: Throwable) { false }

    fun drop(id: String) { h.post { if (docFile == safe(id)) closeDoc(); try { fileOf(id).delete() } catch (_: Throwable) {} } }

    /** novos pedidos substituem os que ainda não começaram */
    fun request(list: List<Req>): Int {
        val g = ++gen
        h.removeCallbacksAndMessages(null)
        if (list.isNotEmpty()) h.post { for (r in list) { if (gen != g) return@post; if (done(r)) continue; render(r, g) } /* v2.21.1: done = já chegou (pedido repetido enquanto desenhava) */ }
        return g
    }

    private fun closeDoc() { try { ren?.close() } catch (_: Throwable) {}; try { pfd?.close() } catch (_: Throwable) {}; ren = null; pfd = null; docFile = null }
    private fun open(file: String): PdfRenderer? {
        val key = safe(file)
        if (docFile == key && ren != null) return ren
        closeDoc()
        val f = fileOf(file); if (!f.exists()) return null
        return try { pfd = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY); ren = PdfRenderer(pfd!!); docFile = key; ren } catch (_: Throwable) { closeDoc(); null }
    }

    private fun render(r: Req, g: Int) {
        try {
            val R = open(r.file) ?: return
            if (r.index < 0 || r.index >= R.pageCount) return
            val pg = R.openPage(r.index)
            try {
                val bw = Math.max(1, Math.ceil((r.rw * r.k).toDouble()).toInt()); val bh = Math.max(1, Math.ceil((r.rh * r.k).toDouble()).toInt())
                val bmp = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
                bmp.eraseColor(Color.WHITE) // o PdfRenderer desenha sobre transparente: o papel do PDF é branco
                val m = Matrix()
                m.setScale(r.pw * r.k / pg.width, r.ph * r.k / pg.height) // pontos do PDF → px (o PDF ocupa pw×ph da página, como no drawImage da web)
                m.postTranslate(-r.rx * r.k, -r.ry * r.k)
                pg.render(bmp, null, m, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                /* v2.21.1: mesmo se já pediram outro recorte, entrega (a PageView decide se serve): jogar fora fazia a página ficar em branco enquanto a rolagem não parava */
                val hw = try { bmp.copy(Bitmap.Config.HARDWARE, false) } catch (_: Throwable) { null }
                val out = if (hw != null) { bmp.recycle(); hw } else bmp
                onImg(Img(r.pid, r.file, r.index, out, r.rx, r.ry, r.rw, r.rh, r.k, g))
            } finally { pg.close() }
        } catch (_: Throwable) {} // PDF estragado ou memória: fica sem a camada (a página mostra o papel)
    }
}
