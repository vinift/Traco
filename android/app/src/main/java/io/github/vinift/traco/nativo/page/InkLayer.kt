package io.github.vinift.traco.nativo.page

import android.graphics.Bitmap
import android.graphics.BlendMode
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * v2.20 — Escrita nativa: o Android desenha as páginas "só de traço" (caneta, marca-texto, formas, modelo da folha) numa thread
 * própria, em blocos de 512 px na mesma grade da página web (tiles.js), com a MESMA geometria do traço (porta de geom.js:
 * splinePts, penRadii, buildRadiiPath/addCapsule/addCircle, buildCalliPath, buildPolyPath) e do modelo (render.js: drawTemplate,
 * crispLine, tintTemplate, patternCoverage; editor.js: drawPageSep). O Chrome e o Android desenham com o mesmo motor (Skia).
 * Antes cada bloco era desenhado no JavaScript (linha principal), lido com getImageData e copiado para cá (natpage.js) — numa nota de
 * 4 milhões de pontos isso dava pausas de 50–68 ms ao rolar. Agora a página só manda os pontos (uma vez; depois só os traços novos).
 *
 * Mensagens (pelo mesmo canal dos pixels, PageView.pixels): cabeçalho int32 [pnum, n, flags, tipo] + corpo (slots de 4 bytes, LE)
 *  tipo 10 = página inteira (substitui; flags&1 = só a área suja muda), 11 = acrescentar itens no fim, 12 = esquecer tudo,
 *  13 = remover itens (índices + área suja), 20 = figurinha de um item (pixels RGBA), 21 = soltar figurinhas.
 *  flags>>8 = número de sequência (a página pergunta pgInkReady(seq) antes de apagar a tinta ao vivo).
 * Tudo que mexe nos dados roda na thread "traco-ink" (uma fila); a tela só lê blocos/miniaturas, sob `lk`.
 */
class InkLayer(private val retire: (Bitmap?) -> Unit, private val invalidate: () -> Unit) {
    /* ---------------- dados (só na thread traco-ink) ---------------- */
    private class El(
        val kind: Int, val color: Int, val alpha: Float, val width: Float, val sub: Int, val nib: Float,
        val bx: Float, val by: Float, val bw: Float, val bh: Float, val dash: FloatArray?,
        val cap: Int, val blend: Int, val pts: FloatArray,
        val hasFill: Boolean, val fill: Int, val fillA: Float, val rot: Float, val rcx: Float, val rcy: Float,
    ) { var path: Path? = null; var strokeW = 0f; var cost = 0 }
    private class Pg(val num: Int) {
        var w = 0f; var h = 0f; var paper = -1; var sep = false
        var tpl = 0; var spacing = 32f; var thick = 1f; var opac = 1f; var tcolor = 0; var center = false; var top = 0f; var dy = 0f; var margin = false; var mcolor = 0
        var els = ArrayList<El>()
        var ver = 0 // muda a cada alteração (bloco feito com ver antiga e fora da área suja continua valendo)
    }
    private val pages = HashMap<Int, Pg>()

    /* ---------------- blocos e miniaturas (lidos pela tela, sob lk) ---------------- */
    private data class TK(val p: Int, val L: Double, val tx: Int, val ty: Int)
    private class Tile(val bmp: Bitmap) { @Volatile var stale = false; var used = 0L }
    private class Prev(val bmp: Bitmap, val s: Float) { @Volatile var stale = false }
    private val lk = Any()
    private val tiles = HashMap<TK, Tile>()
    private val prevs = HashMap<Int, Prev>()
    private var bytes = 0L

    /* ---------------- vista (copiada da PageView) ---------------- */
    class View(val z: Float, val d: Float, val sl: Float, val st: Float, val sw: Float, val sh: Float, val tx: Float, val ty: Float)
    class F(val num: Int, val x: Float, val y: Float, val w: Float, val h: Float)
    @Volatile private var view: View? = null
    @Volatile private var frames: List<F> = emptyList()
    @Volatile private var lastS = 0.0
    @Volatile private var sChangedAt = 0L
    @Volatile private var movedAt = 0L // v2.61.1: última vez que a folha andou (a camada afastada espera parar)
    @Volatile var curL = 0.0; private set
    @Volatile private var fbL = 0.0
    @Volatile private var curDone = false
    @Volatile private var prevL = 0.0 // nível anterior (mesmo incompleto): fica por baixo até o novo cobrir — senão aparecia a miniatura borrada
    @Volatile private var ovL = 0.0 // v2.20: camada "afastada" (metade do zoom, página atual inteira + 2× a tela), como a qualidade alta da web
    @Volatile private var readyFlag = false
    @Volatile private var applied = 0 // última sequência aplicada
    private val ZOOM_MS = 120L
    private val CAP = 110 // v2.20: + camada afastada (~12–30 blocos); blocos de 1 MB (medido: com 170 a memória de desenho passava de 0,7 GB; a tela cheia usa ~24–40)
    private val PREV_CAP = 8
    private val OV_WHOLE = 40 // v2.61.1: folha inteira na camada afastada só se couber nisto (folha grande com zoom pedia 280 a 960 blocos, sem parar)
    private val IDLE_MS = 200L
    /* v2.63.1 (relato "escritas piscaram", zoom 7,5): para o relatório: média e pior tempo de um bloco; vezes que a tela pediu um pedaço sem nada nítido por baixo */
    @Volatile private var tileMs = 0.0; @Volatile private var tileMax = 0L; @Volatile private var holes = 0
    private fun ovDiv(L: Double) = if (L >= 8.0) 4 else 2 // zoom alto: reserva em 1/4 (um bloco dela cobre 16), chega rápido e cobre 3 telas

    private val th = HandlerThread("traco-ink").apply { start() }
    private val h = Handler(th.looper)
    private val tick = Runnable { work() }
    private val late = Runnable { kick() }
    private var clock = 0L

    /* ================= entrada ================= */
    fun message(b: ByteArray) { // thread do canal
        if (b.size < 16) return
        val bb = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN)
        val kind = bb.getInt(12)
        readyFlag = false
        h.post {
            readyFlag = false // v2.63.1: um passo que já estava na fila podia ligar de novo antes de esta mensagem valer (dizia "pronto" sem ter desenhado)
            try {
                when (kind) { 10 -> full(bb, b.size); 11 -> append(bb, b.size); 12 -> forgetAll(); 13 -> remove(bb, b.size); 20 -> sprite(b, bb); 21 -> sprDrop(bb, b.size) }
                val seq = bb.getInt(8) ushr 8; if (seq > applied) applied = seq
            } catch (_: Throwable) {}
            kick()
        }
    }
    fun setView(v: View?, fs: List<F>) {
        if (v != null) { val s = (v.z * v.d).toDouble(); if (Math.abs(s - lastS) > 1e-9) { lastS = s; sChangedAt = SystemClock.uptimeMillis(); readyFlag = false } }
        val o = view; if (v == null || o == null || v.tx != o.tx || v.ty != o.ty || v.z != o.z) movedAt = SystemClock.uptimeMillis()
        view = v; frames = fs
        h.post { kick() }
        h.postDelayed({ kick() }, ZOOM_MS + 15)
        h.removeCallbacks(late); h.postDelayed(late, IDLE_MS + 15)
    }
    fun clear() { readyFlag = false; h.post { forgetAll(); kick() } }
    fun ready(seq: Int): Boolean = readyFlag && applied >= seq
    fun stat(): String = synchronized(lk) { "${tiles.size}|${prevs.size}|${bytes / 1048576L}|${"%.3f".format(curL)}|$applied|spr ${sprs.size}/${sprBytes / 1048576L}|bloco ${"%.1f".format(tileMs)}/$tileMax ms|falta $holes" }

    /* ---- figurinhas (sprites): itens desenhados pela página (texto, imagem, tabela, degradê…) colados na ordem dos itens ---- */
    /* figurinha em pedaços de 512 px (a página lê os pixels aos poucos); a versão nova só substitui a velha com TODOS os pedaços */
    private class Piece(val bmp: Bitmap, val x: Float, val y: Float)
    private class Spr(val s: Float, val n: Int, val pnum: Int) { val p = arrayOfNulls<Piece>(n); var got = 0; var bytes = 0L }
    private val sprs = HashMap<Int, Spr>()
    private val sprNew = HashMap<Int, Spr>()
    private var sprBytes = 0L
    /* v2.86.0 (relatos de 31/12, "Imagem sumindo"): as figurinhas completas que estão aqui. A página confere (pgSprs) depois de mandar e reenvia o que se perdeu
       por falta de memória: antes a mensagem falhava calada e a imagem ficava em branco. applied vai primeiro: o que ele diz já está na lista */
    private val sprIds: MutableSet<Int> = java.util.concurrent.ConcurrentHashMap.newKeySet()
    fun sprHas(): String { val a = applied; return "$a|" + sprIds.joinToString(",") }
    /** falta de memória: solta os blocos de reserva (outro zoom) e as miniaturas de folhas fora da tela; voltam sozinhos quando a memória der */
    private fun lighten() {
        val olds = ArrayList<Bitmap>()
        synchronized(lk) {
            for (k in tiles.keys.filter { it.L != curL }) tiles.remove(k)?.let { bytes -= it.bmp.allocationByteCount; olds.add(it.bmp) }
            val vis = frames.map { it.num }.toSet()
            for (k in prevs.keys.filter { it !in vis }) prevs.remove(k)?.let { bytes -= it.bmp.allocationByteCount; olds.add(it.bmp) }
        }
        for (b in olds) retire(b)
        if (olds.isNotEmpty()) h.postDelayed({ retire(null) }, 700)
    }
    private val pSpr = Paint(Paint.FILTER_BITMAP_FLAG)
    private fun sprFree(sp: Spr?) { if (sp == null) return; for (q in sp.p) q?.bmp?.recycle(); sprBytes -= sp.bytes }
    private fun sprite(b: ByteArray, bb: ByteBuffer) {
        val pnum = bb.getInt(0); val sid = bb.getInt(4)
        val x = bb.getFloat(16); val y = bb.getFloat(20); val s = bb.getFloat(24); val w = bb.getInt(28); val hh = bb.getInt(32); val k = bb.getInt(36); val n = bb.getInt(40)
        if (w <= 0 || hh <= 0 || n <= 0 || k !in 0 until n || b.size < 44 + w * hh * 4) return
        var i = 44; val end = 44 + w * hh * 4
        while (i < end) { val a = b[i + 3].toInt() and 255; if (a != 255) { if (a == 0) { b[i] = 0; b[i + 1] = 0; b[i + 2] = 0 } else { b[i] = ((b[i].toInt() and 255) * a / 255).toByte(); b[i + 1] = ((b[i + 1].toInt() and 255) * a / 255).toByte(); b[i + 2] = ((b[i + 2].toInt() and 255) * a / 255).toByte() } }; i += 4 }
        val bmp = try { Bitmap.createBitmap(w, hh, Bitmap.Config.ARGB_8888) } catch (_: Throwable) { sprFree(sprNew.remove(sid)); lighten(); return } // fica fora de sprIds: a página manda de novo
        bmp.copyPixelsFromBuffer(ByteBuffer.wrap(b, 44, w * hh * 4))
        var sp = sprNew[sid]; if (sp == null || sp.s != s || sp.n != n) { sprFree(sp); sp = Spr(s, n, pnum); sprNew[sid] = sp }
        sp.p[k]?.bmp?.recycle(); if (sp.p[k] == null) sp.got++
        sp.p[k] = Piece(bmp, x, y); sp.bytes += bmp.allocationByteCount; sprBytes += bmp.allocationByteCount
        if (sp.got < n) return
        sprNew.remove(sid); sprFree(sprs.put(sid, sp)); sprIds.add(sid)
        var u: RectF? = null; for (q in sp.p) { if (q == null) continue; val r = RectF(q.x, q.y, q.x + q.bmp.width / s, q.y + q.bmp.height / s); if (u == null) u = r else u.union(r) }
        markStale(pnum, u)
    }
    private fun sprDrop(bb: ByteBuffer, size: Int) {
        val n = bb.getInt(4); var o = 16
        for (k in 0 until n) { if (o + 4 > size) break; val sid = bb.getInt(o); o += 4; sprIds.remove(sid); sprFree(sprs.remove(sid)); sprFree(sprNew.remove(sid)) }
    }

    private fun forgetAll() {
        pages.clear()
        for (sp in sprs.values) sprFree(sp); for (sp in sprNew.values) sprFree(sp); sprs.clear(); sprNew.clear(); sprIds.clear(); sprBytes = 0
        val olds = synchronized(lk) { val l = tiles.values.map { it.bmp } + prevs.values.map { it.bmp }; tiles.clear(); prevs.clear(); bytes = 0; l }
        for (b in olds) retire(b)
        invalidate()
    }

    /* ================= leitura das mensagens ================= */
    private class Rd(val bb: ByteBuffer, var o: Int, val end: Int) {
        fun i(): Int { val v = bb.getInt(o); o += 4; return v }
        fun f(): Float { val v = bb.getFloat(o); o += 4; return v }
        fun fa(n: Int): FloatArray { val a = FloatArray(n); for (k in 0 until n) a[k] = bb.getFloat(o + k * 4); o += n * 4; return a }
    }
    private fun readEls(r: Rd, n: Int, out: ArrayList<El>) {
        for (k in 0 until n) {
            if (r.o + 48 > r.end) return
            val kind = r.i(); val color = r.i(); val alpha = r.f(); val width = r.f(); val sub = r.i(); val nib = r.f()
            val bx = r.f(); val by = r.f(); val bw = r.f(); val bh = r.f()
            val nd = r.i(); val dash = if (nd > 0) r.fa(nd) else null
            if (kind == 4) { val sid = r.i(); out.add(El(kind, 0, 1f, 0f, sid, 0f, bx, by, bw, bh, null, 1, 0, FloatArray(0), false, 0, 1f, 0f, 0f, 0f)); continue }
            if (kind == 3) {
                val hasFill = r.i() != 0; val fill = r.i(); val fillA = r.f(); val rot = r.f(); val rcx = r.f(); val rcy = r.f()
                val no = r.i(); val ops = r.fa(no)
                out.add(El(kind, color, alpha, width, sub, nib, bx, by, bw, bh, dash, 1, 0, ops, hasFill, fill, fillA, rot, rcx, rcy))
            } else {
                val cap = r.i(); val blend = r.i(); val np = r.i(); val pts = r.fa(np)
                out.add(El(kind, color, alpha, width, sub, nib, bx, by, bw, bh, dash, cap, blend, pts, false, 0, 1f, 0f, 0f, 0f))
            }
        }
    }
    private fun full(bb: ByteBuffer, size: Int) {
        val num = bb.getInt(0); val n = bb.getInt(4); val flags = bb.getInt(8)
        val r = Rd(bb, 16, size)
        val pg = pages[num] ?: Pg(num).also { pages[num] = it }
        val w = r.f(); val hh = r.f(); val paper = r.i(); val sep = r.i() != 0
        val tpl = r.i(); val spacing = r.f(); val thick = r.f(); val opac = r.f(); val tcolor = r.i(); val center = r.i() != 0; val top = r.f(); val dy = r.f(); val margin = r.i() != 0; val mcolor = r.i()
        val dx = r.f(); val dyy = r.f(); val dw = r.f(); val dh = r.f()
        val same = pg.w == w && pg.h == hh && pg.paper == paper && pg.sep == sep && pg.tpl == tpl && pg.spacing == spacing && pg.thick == thick && pg.opac == opac && pg.tcolor == tcolor && pg.center == center && pg.top == top && pg.dy == dy && pg.margin == margin && pg.mcolor == mcolor
        pg.w = w; pg.h = hh; pg.paper = paper; pg.sep = sep; pg.tpl = tpl; pg.spacing = spacing; pg.thick = thick; pg.opac = opac; pg.tcolor = tcolor; pg.center = center; pg.top = top; pg.dy = dy; pg.margin = margin; pg.mcolor = mcolor
        val list = ArrayList<El>(n); readEls(r, n, list)
        pg.els = list; pg.ver++
        val dirty = if (same && (flags and 1) != 0) RectF(dx - 2f, dyy - 2f, dx + dw + 2f, dyy + dh + 2f) else null
        markStale(num, dirty)
    }
    private fun append(bb: ByteBuffer, size: Int) {
        val num = bb.getInt(0); val n = bb.getInt(4)
        val pg = pages[num] ?: return
        val list = ArrayList<El>(n); readEls(Rd(bb, 16, size), n, list)
        if (list.isEmpty()) return
        pg.els.addAll(list); pg.ver++
        var u: RectF? = null
        for (e in list) { val rr = RectF(e.bx - 2f, e.by - 2f, e.bx + e.bw + 2f, e.by + e.bh + 2f); if (u == null) u = rr else u.union(rr) }
        markStale(num, u)
    }
    /** 13 = itens removidos (índices na ordem antiga, crescentes) + área suja */
    private fun remove(bb: ByteBuffer, size: Int) {
        val num = bb.getInt(0); val n = bb.getInt(4); val pg = pages[num] ?: return
        val r = Rd(bb, 16, size); val x = r.f(); val y = r.f(); val w = r.f(); val hh = r.f()
        val idx = IntArray(n) { r.i() }
        for (k in idx.indices.reversed()) { val i = idx[k]; if (i in 0 until pg.els.size) pg.els.removeAt(i) }
        pg.ver++; markStale(num, RectF(x, y, x + w, y + hh))
    }
    /** blocos da página que cruzam a área (null = todos) ficam velhos: continuam na tela até o novo ficar pronto */
    private fun markStale(num: Int, area: RectF?) {
        synchronized(lk) {
            for ((k, t) in tiles) { if (k.p != num) continue
                if (area == null) { t.stale = true; continue }
                val L = k.L; val x0 = k.tx * 512.0 / L; val y0 = k.ty * 512.0 / L; val s = 512.0 / L
                if (area.left < x0 + s && area.right > x0 && area.top < y0 + s && area.bottom > y0) t.stale = true }
            prevs[num]?.stale = true
        }
        invalidate()
    }

    /* ================= agenda: um bloco por vez, o mais importante primeiro ================= */
    private fun kick() { h.removeCallbacks(tick); h.post(tick) }
    private fun round5(s: Double) = Math.round(s * 1e5) / 1e5
    private class Job(val pg: Pg, val L: Double, val tx: Int, val ty: Int, val prev: Boolean, val pri: Double)

    private fun work() {
        val v = view ?: run { readyFlag = false; return }
        val fs = frames
        val now = SystemClock.uptimeMillis()
        val s = (v.z * v.d).toDouble()
        val zooming = now - sChangedAt < ZOOM_MS
        if (!zooming) { val L = round5(s); if (L != curL) { if (curL != 0.0 && (curDone || fbL == 0.0)) fbL = curL; prevL = curL; curL = L; curDone = false } }
        val L = curL
        if (L <= 0.0) { readyFlag = false; return }
        val sc = s / L
        val offX = (v.sl + v.tx) * v.d; val offY = (v.st + v.ty) * v.d
        val vx0 = v.sl * v.d; val vy0 = v.st * v.d; val vx1 = (v.sl + v.sw) * v.d; val vy1 = (v.st + v.sh) * v.d
        val cx = (vx0 + vx1) / 2; val cy = (vy0 + vy1) / 2
        var best: Job? = null; var visPending = false; var dataMissing = false
        val keep = HashSet<TK>(); val ovq = ovDiv(L); val ovR = round5(L / ovq)
        fun consider(j: Job) { if (best == null || j.pri < best!!.pri) best = j }
        val vfs = ArrayList<Pair<F, Pg>>()
        for (f in fs) {
            val pg = pages[f.num]
            val px0 = offX + f.x * v.z * v.d; val py0 = offY + f.y * v.z * v.d; val px1 = px0 + f.w * v.z * v.d; val py1 = py0 + f.h * v.z * v.d
            val visible = px1 > vx0 && px0 < vx1 && py1 > vy0 && py0 < vy1
            val near = py1 > vy0 - (vy1 - vy0) * 0.35 && py0 < vy1 + (vy1 - vy0) * 0.35 && px1 > vx0 - (vx1 - vx0) * 0.15 && px0 < vx1 + (vx1 - vx0) * 0.15
            if (pg == null) { if (visible) dataMissing = true; continue }
            if (!near) continue
            vfs.add(f to pg)
            val bx = Math.round(f.x * L).toDouble(); val by = Math.round(f.y * L).toDouble()
            val ntx = Math.ceil(pg.w * L / 512.0).toInt(); val nty = Math.ceil(pg.h * L / 512.0).toInt()
            for (pass in 0..1) { // 0 = visível, 1 = folga de pré-carga
                val mx = if (pass == 0) 0.0 else (vx1 - vx0) * 0.15; val my = if (pass == 0) 0.0 else (vy1 - vy0) * 0.35
                val a0 = ((vx0 - mx - offX) / sc - bx) / 512.0; val a1 = ((vx1 + mx - offX) / sc - bx) / 512.0
                val b0 = ((vy0 - my - offY) / sc - by) / 512.0; val b1 = ((vy1 + my - offY) / sc - by) / 512.0
                val tx0 = Math.max(0, Math.floor(a0).toInt()); val tx1 = Math.min(ntx - 1, Math.floor(a1 - 1e-9).toInt())
                val ty0 = Math.max(0, Math.floor(b0).toInt()); val ty1 = Math.min(nty - 1, Math.floor(b1 - 1e-9).toInt())
                for (ty in ty0..ty1) for (tx in tx0..tx1) {
                    val k = TK(pg.num, L, tx, ty); keep.add(k)
                    val t = synchronized(lk) { tiles[k] }
                    if (t != null && !t.stale) { t.used = SystemClock.uptimeMillis(); continue }
                    val tcx = offX + (bx + (tx + 0.5) * 512) * sc; val tcy = offY + (by + (ty + 0.5) * 512) * sc
                    val d = Math.hypot(tcx - cx, tcy - cy)
                    if (pass == 0) visPending = true
                    if (pass == 0 && t == null && !zooming && ovq == 4) { // falta escrita à vista: primeiro o bloco largo da reserva, depois o nítido
                        val ko = TK(pg.num, ovR, tx / 4, ty / 4)
                        if (synchronized(lk) { tiles[ko] } == null) { holes++; consider(Job(pg, ovR, tx / 4, ty / 4, false, -1e6 + d)) }
                    }
                    if (zooming && pass == 1) continue
                    if (!zooming || t == null) consider(Job(pg, L, tx, ty, false, (if (pass == 0) 0.0 else 3e6) + d))
                }
            }
            val pv = synchronized(lk) { prevs[pg.num] }
            if (pv == null || pv.stale) consider(Job(pg, 0.0, 0, 0, true, (if (visible) 2e6 else 4e6) + Math.abs((py0 + py1) / 2 - cy)))
        }
        /* camada afastada: com o nível atual pronto e parado, metade do zoom cobrindo a área em volta da tela (1,7×) e, se couber em OV_WHOLE blocos,
           a página do meio inteira. v2.61.1: antes era sempre a página inteira, sem limite, e desenhava também durante a rolagem (relato: "rolagem travando") */
        val still = now - movedAt >= IDLE_MS
        val oL = ovR; val om = if (ovq == 4) 1.0 else 0.35
        if (oL >= 0.45 * v.d) {
            val ow = (vx1 - vx0); val oh = (vy1 - vy0); val osc = s / oL
            for ((f, pg) in vfs) {
                val bx = Math.round(f.x * oL).toDouble(); val by = Math.round(f.y * oL).toDouble()
                val ntx = Math.ceil(pg.w * oL / 512.0).toInt(); val nty = Math.ceil(pg.h * oL / 512.0).toInt()
                val py0 = offY + f.y * v.z * v.d; val py1 = py0 + f.h * v.z * v.d
                val center = py0 <= cy && py1 >= cy && ntx * nty <= OV_WHOLE
                val a0 = if (center) 0.0 else ((vx0 - ow * om - offX) / osc - bx) / 512.0; val a1 = if (center) ntx.toDouble() else ((vx1 + ow * om - offX) / osc - bx) / 512.0
                val b0 = if (center) 0.0 else ((vy0 - oh * om - offY) / osc - by) / 512.0; val b1 = if (center) nty.toDouble() else ((vy1 + oh * om - offY) / osc - by) / 512.0
                for (ty in Math.max(0, Math.floor(b0).toInt())..Math.min(nty - 1, Math.floor(b1 - 1e-9).toInt())) for (tx in Math.max(0, Math.floor(a0).toInt())..Math.min(ntx - 1, Math.floor(a1 - 1e-9).toInt())) {
                    val k = TK(pg.num, oL, tx, ty); if (k !in keep && keep.size >= CAP + 16) continue; keep.add(k) // v2.63.1: não pede mais do que cabe (senão desenhava e soltava sem parar)
                    val tt = synchronized(lk) { tiles[k] }
                    if (tt != null && !tt.stale) continue
                    if (!zooming && still) consider(Job(pg, oL, tx, ty, false, 5e6 + Math.hypot(offX + (bx + (tx + 0.5) * 512) * osc - cx, offY + (by + (ty + 0.5) * 512) * osc - cy)))
                }
            }
            ovL = oL
        } else ovL = 0.0
        if (zooming) { readyFlag = false } // durante o zoom: só o que falta de todo (bloco inexistente) — os prontos vão esticados
        val j = best
        if (synchronized(lk) { tiles.size } > CAP) evict(keep) // teto sempre (antes só com a fila vazia: na pinça passava de 130 blocos)
        if (j == null) { if (!zooming) { curDone = true; readyFlag = !dataMissing; evict(keep) }; return }
        if (!visPending && !zooming) { curDone = true; readyFlag = !dataMissing } else readyFlag = false
        try { if (j.prev) renderPrev(j.pg) else { renderTile(j.pg, j.L, j.tx, j.ty); if (j.pri < 0) invalidate() } } catch (_: Throwable) {}
        h.post(tick)
    }
    private fun evict(keep: Set<TK>) {
        val olds = ArrayList<Bitmap>()
        synchronized(lk) {
            if (tiles.size > CAP) {
                val list = tiles.entries.filter { it.key !in keep }.sortedBy { it.value.used } /* reserva (fbL) só fica se foi desenhada há pouco (used na tela) */
                val extra = if (list.size < tiles.size - CAP - 20) tiles.entries.filter { it.key in keep && it.key.L != curL }.sortedBy { it.value.used } else emptyList() /* v2.61.1: teto de verdade, mesmo com tudo "em uso" */
                for (e in (list + extra).take(tiles.size - CAP)) { tiles.remove(e.key); bytes -= e.value.bmp.allocationByteCount; olds.add(e.value.bmp) }
            }
            if (prevs.size > PREV_CAP) {
                val vis = frames.map { it.num }.toSet()
                val far = prevs.keys.filter { it !in vis }.take(prevs.size - PREV_CAP)
                for (p in far) prevs.remove(p)?.let { bytes -= it.bmp.allocationByteCount; olds.add(it.bmp) }
            }
            val gone = tiles.keys.filter { pages[it.p] == null }; for (k in gone) tiles.remove(k)?.let { bytes -= it.bmp.allocationByteCount; olds.add(it.bmp) }
        }
        for (b in olds) retire(b)
        if (olds.isNotEmpty()) h.postDelayed({ retire(null) }, 700) // libera de vez os trocados (a fila só andava na próxima troca)
    }

    private fun hw(b: Bitmap): Bitmap { val c = try { b.copy(Bitmap.Config.HARDWARE, false) } catch (_: Throwable) { null }; return if (c != null) { b.recycle(); c } else b }
    private fun renderTile(pg: Pg, L: Double, tx: Int, ty: Int) {
        val v = view ?: return; val t0 = SystemClock.uptimeMillis()
        val b = Bitmap.createBitmap(512, 512, Bitmap.Config.ARGB_8888); val c = Canvas(b)
        c.translate(-tx * 512f, -ty * 512f); c.scale(L.toFloat(), L.toFloat())
        val vis = RectF((tx * 512.0 / L).toFloat(), (ty * 512.0 / L).toFloat(), ((tx + 1) * 512.0 / L).toFloat(), ((ty + 1) * 512.0 / L).toFloat())
        drawPage(c, pg, vis, L, v.d.toDouble())
        val out = hw(b); val ms = SystemClock.uptimeMillis() - t0; tileMs += (ms - tileMs) * 0.05; if (ms > tileMax) tileMax = ms
        val old: Tile?
        synchronized(lk) { old = tiles.put(TK(pg.num, L, tx, ty), Tile(out).also { it.used = SystemClock.uptimeMillis() }); bytes += out.allocationByteCount; if (old != null) bytes -= old.bmp.allocationByteCount }
        retire(old?.bmp); if (L == curL || !curDone) invalidate() // bloco da camada afastada não muda a tela
    }
    private fun renderPrev(pg: Pg) {
        if (pg.w <= 0f || pg.h <= 0f) return
        val s = Math.min(1.2, 1200.0 / Math.max(pg.w, pg.h))
        val bw = Math.ceil(pg.w * s).toInt(); val bh = Math.ceil(pg.h * s).toInt()
        val b = Bitmap.createBitmap(Math.max(1, bw), Math.max(1, bh), Bitmap.Config.ARGB_8888); val c = Canvas(b)
        c.scale(s.toFloat(), s.toFloat())
        drawPage(c, pg, RectF(0f, 0f, pg.w, pg.h), s, 1.0)
        val out = hw(b)
        val old: Prev?
        synchronized(lk) { old = prevs.put(pg.num, Prev(out, s.toFloat())); bytes += out.allocationByteCount; if (old != null) bytes -= old.bmp.allocationByteCount }
        retire(old?.bmp); invalidate()
    }

    /* ================= composição (thread da tela, chamada pela PageView dentro do lock dela) ================= */
    private val pT = Paint(Paint.FILTER_BITMAP_FLAG)
    private val pP = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    private val dst = RectF()
    /** desenha a página num: c já transladado para a origem da folha (px do aparelho); k = z·d; r = retângulo da página (px) */
    fun drawPage(c: Canvas, num: Int, fx: Float, fy: Float, r: RectF, s: Double, offX: Float, offY: Float) {
        synchronized(lk) {
            val L = curL
            // nível atual cobre tudo o que aparece da página? então não desenha miniatura nem reserva por baixo (menos sobreposição)
            val cover = covers(num, L, fx, fy, r, s, c)
            c.save(); c.clipRect(r)
            if (!cover) { // por baixo, do mais borrado ao mais nítido: miniatura → afastada → reserva → nível anterior
                prevs[num]?.let { if (!it.bmp.isRecycled) c.drawBitmap(it.bmp, null, r, pP) }
                val drawn = HashSet<Double>(); drawn.add(L)
                for (x in listOf(ovL, fbL, prevL).filter { it > 0.0 }.sortedBy { Math.abs(Math.log(it / s)) }.reversed()) if (drawn.add(x)) level(c, num, x, fx, fy, s, offX, offY)
            }
            level(c, num, L, fx, fy, s, offX, offY)
            c.restore()
        }
    }
    private fun covers(num: Int, L: Double, fx: Float, fy: Float, r: RectF, s: Double, c: Canvas): Boolean {
        if (L <= 0.0) return false
        val cb = c.clipBounds; val x0 = Math.max(r.left, cb.left.toFloat()); val y0 = Math.max(r.top, cb.top.toFloat()); val x1 = Math.min(r.right, cb.right.toFloat()); val y1 = Math.min(r.bottom, cb.bottom.toFloat())
        if (x1 <= x0 || y1 <= y0) return true
        val sc = s / L; val bx = Math.round(fx * L).toDouble(); val by = Math.round(fy * L).toDouble()
        val tx0 = Math.floor((x0 / sc - bx) / 512.0).toInt(); val tx1 = Math.floor((x1 / sc - bx - 1e-6) / 512.0).toInt()
        val ty0 = Math.floor((y0 / sc - by) / 512.0).toInt(); val ty1 = Math.floor((y1 / sc - by - 1e-6) / 512.0).toInt()
        for (ty in Math.max(0, ty0)..ty1) for (tx in Math.max(0, tx0)..tx1) if (tiles[TK(num, L, tx, ty)] == null) return false
        return true
    }
    private fun level(c: Canvas, num: Int, L: Double, fx: Float, fy: Float, s: Double, offX: Float, offY: Float) {
        val sc = (s / L).toFloat(); val bx = Math.round(fx * L).toFloat(); val by = Math.round(fy * L).toFloat()
        c.save(); if (sc != 1f) c.scale(sc, sc)
        for ((k, t) in tiles) {
            if (k.p != num || k.L != L || t.bmp.isRecycled) continue
            val x = bx + k.tx * 512f; val y = by + k.ty * 512f
            if (c.quickReject(x, y, x + 512f, y + 512f)) continue
            val l = (Math.round(offX + x * sc) - offX) / sc; val tt = (Math.round(offY + y * sc) - offY) / sc
            val rr = (Math.round(offX + (x + 512f) * sc) - offX) / sc; val bb = (Math.round(offY + (y + 512f) * sc) - offY) / sc
            dst.set(l, tt, rr, bb); c.drawBitmap(t.bmp, null, dst, pT); t.used = SystemClock.uptimeMillis()
        }
        c.restore()
    }

    /* ================= desenho de uma página (porta de drawPageContent para as páginas só de traço) ================= */
    private val pFill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val pStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    /** c em unidades da página; vis = parte a desenhar; S = px do aparelho por unidade; dpr */
    private fun drawPage(c: Canvas, pg: Pg, vis: RectF, S: Double, dpr: Double) {
        c.save(); c.clipRect(0f, 0f, pg.w, pg.h)
        pFill.reset(); pFill.isAntiAlias = true; pFill.color = pg.paper; c.drawRect(0f, 0f, pg.w, pg.h, pFill)
        drawTemplate(c, pg, vis, S / dpr, dpr)
        for (e in pg.els) {
            if (e.bx > vis.right || e.by > vis.bottom || e.bx + e.bw < vis.left || e.by + e.bh < vis.top) continue
            try { drawEl(c, e) } catch (_: Throwable) {}
        }
        if (pg.sep) drawSep(c, pg, S)
        c.restore()
    }
    private fun withAlpha(color: Int, a: Float): Int { val ca = (color ushr 24) and 255; val na = Math.round(ca * a.coerceIn(0f, 1f)).coerceIn(0, 255); return (color and 0xFFFFFF) or (na shl 24) }

    private fun drawEl(c: Canvas, e: El) {
        when (e.kind) {
            1 -> { // caneta com contorno (natural, esferográfica, tinteiro, pincel, caligrafia)
                val p = pathOf(e)
                if (e.strokeW > 0f) { setStroke(e.color, e.alpha, e.strokeW, 1, null); pStroke.strokeJoin = Paint.Join.ROUND; c.drawPath(p, pStroke) }
                else { pFill.reset(); pFill.isAntiAlias = true; pFill.style = Paint.Style.FILL; pFill.color = withAlpha(e.color, e.alpha); c.drawPath(p, pFill) }
            }
            2 -> { // linha suavizada (marca-texto, marcador fino, caneta tracejada)
                val p = pathOf(e)
                setStroke(e.color, e.alpha, e.width, e.cap, e.dash); pStroke.strokeJoin = Paint.Join.ROUND
                if (e.blend == 1) pStroke.blendMode = BlendMode.MULTIPLY
                c.drawPath(p, pStroke)
            }
            3 -> { // forma
                val p = pathOf(e)
                c.save(); if (e.rot != 0f) { c.translate(e.rcx, e.rcy); c.rotate(Math.toDegrees(e.rot.toDouble()).toFloat()); c.translate(-e.rcx, -e.rcy) }
                if (e.hasFill) { pFill.reset(); pFill.isAntiAlias = true; pFill.style = Paint.Style.FILL; pFill.color = withAlpha(e.fill, e.alpha * (if (e.fillA < 1f) e.fillA else 1f)); c.drawPath(p, pFill) }
                if (e.width > 0f) { setStroke(e.color, e.alpha, e.width, 1, e.dash); pStroke.strokeJoin = Paint.Join.ROUND; c.drawPath(p, pStroke) }
                c.restore()
            }
            4 -> { val sp = sprs[e.sub] ?: return; for (q in sp.p) { if (q == null || q.bmp.isRecycled) continue; c.drawBitmap(q.bmp, null, RectF(q.x, q.y, q.x + q.bmp.width / sp.s, q.y + q.bmp.height / sp.s), pSpr) } }
        }
    }
    private fun setStroke(color: Int, alpha: Float, w: Float, cap: Int, dash: FloatArray?) {
        pStroke.reset(); pStroke.isAntiAlias = true; pStroke.style = Paint.Style.STROKE
        pStroke.color = withAlpha(color, alpha); pStroke.strokeWidth = w
        pStroke.strokeCap = when (cap) { 0 -> Paint.Cap.BUTT; 2 -> Paint.Cap.SQUARE; else -> Paint.Cap.ROUND }
        pStroke.pathEffect = if (dash != null && dash.size >= 2) DashPathEffect(if (dash.size % 2 == 0) dash else dash + dash, 0f) else null
    }

    /* caminhos guardados com limite (como o PathLRU da página) */
    private val lru = LinkedHashMap<El, Unit>(256, 0.75f, true)
    private var lruCost = 0
    private fun pathOf(e: El): Path {
        e.path?.let { lru[e] = Unit; return it }
        val p = when (e.kind) { 1 -> penPath(e); 2 -> polyPath(e.pts); else -> shapePath(e.pts) }
        e.path = p; e.cost = e.pts.size + 40; lruCost += e.cost; lru[e] = Unit
        if (lruCost > 1_600_000) { val it = lru.keys.iterator(); while (it.hasNext() && lruCost > 1_280_000) { val x = it.next(); if (x === e) continue; x.path = null; lruCost -= x.cost; it.remove() } }
        return p
    }

    /* ---- porta de geom.js ---- */
    private fun clamp(v: Double, a: Double, b: Double) = if (v < a) a else if (v > b) b else v
    private fun penRadius(w: Double, p: Double) = (w / 2) * (0.35 + 1.3 * clamp(p, 0.0, 1.0))
    private fun addCapsule(path: Path, x1: Double, y1: Double, r1: Double, x2: Double, y2: Double, r2: Double) {
        val dx = x2 - x1; val dy = y2 - y1; val d = Math.hypot(dx, dy)
        if (d < Math.abs(r1 - r2) || d < 0.01) return
        val th = Math.atan2(dy, dx); val al = Math.acos(clamp((r1 - r2) / d, -1.0, 1.0))
        val a1 = th + al; val a2 = th - al
        val P = arrayOf(doubleArrayOf(x1 + r1 * Math.cos(a1), y1 + r1 * Math.sin(a1)), doubleArrayOf(x2 + r2 * Math.cos(a1), y2 + r2 * Math.sin(a1)),
            doubleArrayOf(x2 + r2 * Math.cos(a2), y2 + r2 * Math.sin(a2)), doubleArrayOf(x1 + r1 * Math.cos(a2), y1 + r1 * Math.sin(a2)))
        var area = 0.0; for (i in 0 until 4) { val a = P[i]; val b = P[(i + 1) % 4]; area += a[0] * b[1] - b[0] * a[1] }
        if (area < 0) P.reverse()
        path.moveTo(P[0][0].toFloat(), P[0][1].toFloat()); for (i in 1 until 4) path.lineTo(P[i][0].toFloat(), P[i][1].toFloat()); path.close()
    }
    private fun addCircle(path: Path, x: Double, y: Double, r: Double) { path.addCircle(x.toFloat(), y.toFloat(), r.toFloat(), Path.Direction.CW) }
    private fun splinePts(pts: DoubleArray): DoubleArray {
        val n = pts.size / 3; if (n < 3) return pts
        val out = DoubleArrayList(pts.size * 2)
        for (i in 0 until n - 1) {
            val i0 = Math.max(0, i - 1); val i2 = i + 1; val i3 = Math.min(n - 1, i + 2)
            val x0 = pts[i0 * 3]; val y0 = pts[i0 * 3 + 1]; val x1 = pts[i * 3]; val y1 = pts[i * 3 + 1]; val p1 = pts[i * 3 + 2]; val x2 = pts[i2 * 3]; val y2 = pts[i2 * 3 + 1]; val p2 = pts[i2 * 3 + 2]; val x3 = pts[i3 * 3]; val y3 = pts[i3 * 3 + 1]
            out.add(x1, y1, p1)
            val segs = Math.min(8, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 1.2).toInt())
            for (j in 1 until segs) {
                val t = j.toDouble() / segs; val t2 = t * t; val t3 = t2 * t
                val cx = 0.5 * (2 * x1 + (-x0 + x2) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t2 + (-x0 + 3 * x1 - 3 * x2 + x3) * t3)
                val cy = 0.5 * (2 * y1 + (-y0 + y2) * t + (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 + (-y0 + 3 * y1 - 3 * y2 + y3) * t3)
                out.add(cx, cy, p1 + (p2 - p1) * t)
            }
        }
        out.add(pts[(n - 1) * 3], pts[(n - 1) * 3 + 1], pts[(n - 1) * 3 + 2])
        return out.toArray()
    }
    private class DoubleArrayList(cap: Int) {
        private var a = DoubleArray(Math.max(8, cap)); var size = 0
        fun add(x: Double, y: Double, z: Double) { if (size + 3 > a.size) a = a.copyOf(a.size * 2 + 3); a[size] = x; a[size + 1] = y; a[size + 2] = z; size += 3 }
        fun toArray(): DoubleArray = a.copyOf(size)
    }
    /** kind: 0 esferográfica, 1 natural, 2 tinteiro, 3 caligrafia, 4 pincel */
    private fun penRadii(pts: DoubleArray, w: Double, kind: Int): DoubleArray {
        val n = pts.size / 3; val r = DoubleArray(n)
        if (kind == 0) { r.fill(w / 2); return r }
        if (kind == 1) { for (i in 0 until n) r[i] = penRadius(w, pts[i * 3 + 2]); return r }
        val brush = kind == 4; val taperN = if (brush) 9.0 else 6.0; val tmin = if (brush) 0.18 else 0.3
        var sf = 1.0
        for (i in 0 until n) {
            val p = clamp(pts[i * 3 + 2], 0.0, 1.0)
            val base: Double
            if (brush) base = (w / 2) * (0.1 + 1.55 * Math.pow(p, 1.3))
            else {
                val d = if (i > 0) Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 1] - pts[i * 3 - 2]) else 0.0
                val target = clamp(1.25 - 0.3 * (d / Math.max(w, 0.5)), 0.5, 1.2); sf += (target - sf) * 0.35
                base = (w / 2) * (0.55 + 0.75 * p) * sf
            }
            val t = Math.min(i, n - 1 - i).toDouble(); val taper = if (n > 3) tmin + (1 - tmin) * Math.min(1.0, t / taperN) else 1.0
            r[i] = Math.min(base * taper, (w / 2) * 1.65)
        }
        return r
    }
    private fun buildRadiiPath(pts: DoubleArray, r: DoubleArray): Path {
        val path = Path(); val n = pts.size / 3; if (n == 0) return path
        var px = pts[0]; var py = pts[1]; var pr = r[0]
        addCircle(path, px, py, pr)
        for (i in 1 until n) { val x = pts[i * 3]; val y = pts[i * 3 + 1]; addCircle(path, x, y, r[i]); addCapsule(path, px, py, pr, x, y, r[i]); px = x; py = y; pr = r[i] }
        return path
    }
    private fun buildCalliPath(pts: DoubleArray, w: Double, nibDeg: Double): Path {
        val path = Path(); val n = pts.size / 3; if (n == 0) return path
        val a = -nibDeg * Math.PI / 180; val cx = Math.cos(a); val cy = Math.sin(a); val hair = Math.max(0.25, w * 0.06)
        fun half(i: Int) = (w / 2) * (0.8 + 0.5 * clamp(pts[i * 3 + 2], 0.0, 1.0))
        fun quad(P: Array<DoubleArray>) {
            var ar = 0.0; for (k in 0 until 4) { val u = P[k]; val v = P[(k + 1) % 4]; ar += u[0] * v[1] - v[0] * u[1] }
            if (Math.abs(ar) < 1e-6) return; if (ar < 0) P.reverse()
            path.moveTo(P[0][0].toFloat(), P[0][1].toFloat()); for (k in 1 until 4) path.lineTo(P[k][0].toFloat(), P[k][1].toFloat()); path.close()
        }
        var x0 = pts[0]; var y0 = pts[1]; var h0 = half(0)
        quad(arrayOf(doubleArrayOf(x0 - cx * h0 - cy * hair, y0 - cy * h0 + cx * hair), doubleArrayOf(x0 + cx * h0 - cy * hair, y0 + cy * h0 + cx * hair), doubleArrayOf(x0 + cx * h0 + cy * hair, y0 + cy * h0 - cx * hair), doubleArrayOf(x0 - cx * h0 + cy * hair, y0 - cy * h0 - cx * hair)))
        for (i in 1 until n) {
            val x = pts[i * 3]; val y = pts[i * 3 + 1]; val hh = half(i)
            quad(arrayOf(doubleArrayOf(x0 - cx * h0, y0 - cy * h0), doubleArrayOf(x0 + cx * h0, y0 + cy * h0), doubleArrayOf(x + cx * hh, y + cy * hh), doubleArrayOf(x - cx * hh, y - cy * hh)))
            addCapsule(path, x0, y0, hair, x, y, hair)
            x0 = x; y0 = y; h0 = hh
        }
        return path
    }
    private fun penPath(e: El): Path {
        val pts = DoubleArray(e.pts.size) { e.pts[it].toDouble() }; val w = e.width.toDouble()
        if (e.sub == 3) return buildCalliPath(splinePts(pts), w, e.nib.toDouble())
        val r = penRadii(pts, w, e.sub); val q = pts.copyOf(); for (i in r.indices) q[i * 3 + 2] = r[i]
        var same = r.isNotEmpty(); for (i in 1 until r.size) { if (Math.abs(r[i] - r[0]) > 1e-6) { same = false; break } }
        val sp = splinePts(q)
        if (same) { // espessura constante: linha com pontas e juntas redondas (o mesmo atalho da página)
            val path = Path(); val n = sp.size / 3; path.moveTo(sp[0].toFloat(), sp[1].toFloat())
            var moved = 0.0; for (i in 1 until n) { path.lineTo(sp[i * 3].toFloat(), sp[i * 3 + 1].toFloat()); moved += Math.abs(sp[i * 3] - sp[i * 3 - 3]) + Math.abs(sp[i * 3 + 1] - sp[i * 3 - 2]) }
            if (moved < 0.01) path.lineTo((sp[0] + 0.01).toFloat(), sp[1].toFloat())
            e.strokeW = (r[0] * 2).toFloat(); return path
        }
        val rr = DoubleArray(sp.size / 3) { sp[it * 3 + 2] }
        return buildRadiiPath(sp, rr)
    }
    private fun polyPath(pf: FloatArray): Path {
        val path = Path(); val n = pf.size / 3; if (n == 0) return path
        path.moveTo(pf[0], pf[1])
        if (n == 1) { path.lineTo(pf[0] + 0.01f, pf[1]); return path }
        for (i in 1 until n - 1) {
            val x = pf[i * 3].toDouble(); val y = pf[i * 3 + 1].toDouble(); val nx = pf[(i + 1) * 3].toDouble(); val ny = pf[(i + 1) * 3 + 1].toDouble()
            path.quadTo(x.toFloat(), y.toFloat(), ((x + nx) / 2).toFloat(), ((y + ny) / 2).toFloat())
        }
        path.lineTo(pf[(n - 1) * 3], pf[(n - 1) * 3 + 1])
        var same = true; var i = 3; while (i < pf.size && same) { if (Math.abs(pf[i] - pf[0]) + Math.abs(pf[i + 1] - pf[1]) > 0.005f) same = false; i += 3 }
        if (same) path.lineTo(pf[0] + 0.01f, pf[1])
        return path
    }
    /** ops (montados na página, como o buildShapePath): 0 M x y · 1 L x y · 2 fechar · 3 elipse cx cy rx ry · 4 retângulo x y w h */
    private fun shapePath(o: FloatArray): Path {
        val p = Path(); var i = 0
        while (i < o.size) {
            when (o[i].toInt()) {
                0 -> { p.moveTo(o[i + 1], o[i + 2]); i += 3 }
                1 -> { p.lineTo(o[i + 1], o[i + 2]); i += 3 }
                2 -> { p.close(); i += 1 }
                3 -> { p.addOval(RectF(o[i + 1] - o[i + 3], o[i + 2] - o[i + 4], o[i + 1] + o[i + 3], o[i + 2] + o[i + 4]), Path.Direction.CW); i += 5 }
                4 -> { p.addRect(o[i + 1], o[i + 2], o[i + 1] + o[i + 3], o[i + 2] + o[i + 4], Path.Direction.CW); i += 5 }
                else -> return p
            }
        }
        return p
    }

    /* ---- porta de render.js (modelos) e editor.js (linha entre páginas) ---- */
    private fun crispW(th: Double, S: Double): Double { val wd = Math.max(1.0, Math.round(th * S).toDouble()); return wd / S }
    private fun crispAt(th: Double, S: Double, v: Double): Double { val wd = Math.max(1.0, Math.round(th * S).toDouble()); return (Math.round(v * S - wd / 2) + wd / 2) / S }
    private fun coverage(type: Int, th: Double, s: Double): Double { val f = Math.min(0.25, th / s); return if (type == 2) 2 * f - f * f else if (type == 3) Math.PI * Math.pow(Math.min(th * 1.1, s * 0.2), 2.0) / (s * s) else f }
    /** tipo: 1 linhas, 2 grade, 3 pontos */
    private fun drawTemplate(c: Canvas, pg: Pg, vis: RectF, z: Double, dpr: Double) {
        val type = pg.tpl; if (type == 0) return
        val s = Math.max(4.0, if (pg.spacing > 0f) pg.spacing.toDouble() else 32.0)
        val S = z * dpr; val th0 = if (pg.thick > 0f) pg.thick.toDouble() else 1.0; val dev = th0 * S
        var op = clamp(if (pg.opac > 0f) pg.opac.toDouble() else 1.0, 0.05, 1.0)
        val th = if (type == 3) th0 else Math.max(th0, 1 / S)
        val fade = if (type == 3) 1.0 else Math.max(0.2, Math.min(1.0, dev))
        if (s * z < (if (type == 3) 2.4 else 1.8)) { // muito afastado: tom suave do papel
            val a = op * coverage(type, th0, s); if (a <= 0.003) return
            pFill.reset(); pFill.isAntiAlias = true; pFill.color = withAlpha(pg.tcolor, Math.min(1.0, a).toFloat())
            val x1 = Math.max(0f, vis.left); val y1 = Math.max(0f, vis.top); val x2 = Math.min(pg.w, vis.right); val y2 = Math.min(pg.h, vis.bottom)
            if (x2 > x1 && y2 > y1) c.drawRect(x1, y1, x2, y2, pFill); return
        }
        val lw = crispW(th, S)
        val top = pg.top.toDouble()
        val x1 = vis.left.toDouble(); val x2 = vis.right.toDouble(); val y1 = vis.top.toDouble(); val y2 = vis.bottom.toDouble()
        var ox = 0.0; var oy = 0.0; var xEnd = Double.POSITIVE_INFINITY; var yEnd = Double.POSITIVE_INFINITY
        val pw = pg.w.toDouble(); val ph = pg.h.toDouble()
        if (pg.center && pw > 0 && ph > 0) {
            val nx = Math.floor((pw - s) / s + 1e-3); val ny = Math.floor((ph - s) / s + 1e-3)
            ox = (pw - nx * s) / 2; oy = (ph - ny * s) / 2; xEnd = ox + nx * s + 0.01; yEnd = oy + ny * s + 0.01
            val dy = pg.dy.toDouble(); if (dy != 0.0) { oy += dy; yEnd += dy; if (oy - s > -0.01) oy -= s; yEnd = Math.min(yEnd, ph) }
        }
        fun first(v: Double, o: Double): Double { val k = Math.ceil((v - o) / s); return o + Math.max(0.0, k) * s }
        val m = lw
        val path = Path()
        if (type == 1 || type == 2) {
            val startY = if (type == 1 && !pg.center) top else oy
            var y = first(y1 - m, startY); while (y <= Math.min(y2 + m, yEnd)) { val q = crispAt(th, S, y).toFloat(); path.moveTo(x1.toFloat(), q); path.lineTo(x2.toFloat(), q); y += s }
            if (type == 2) { var x = first(x1 - m, ox); while (x <= Math.min(x2 + m, xEnd)) { val q = crispAt(th, S, x).toFloat(); path.moveTo(q, y1.toFloat()); path.lineTo(q, y2.toFloat()); x += s } }
            pStroke.reset(); pStroke.isAntiAlias = true; pStroke.style = Paint.Style.STROKE; pStroke.strokeWidth = lw.toFloat(); pStroke.strokeCap = Paint.Cap.BUTT; pStroke.strokeJoin = Paint.Join.MITER
            pStroke.color = withAlpha(pg.tcolor, (op * fade).toFloat()); c.drawPath(path, pStroke)
        } else if (type == 3) {
            var r = th0 * 1.1; val rMin = 0.7 / S; var a = op
            if (r < rMin) { a = op * Math.max(0.25, Math.pow(r / rMin, 2.0)); r = rMin }
            var y = first(y1 - r, oy); while (y <= Math.min(y2 + r, yEnd)) { var x = first(x1 - r, ox); while (x <= Math.min(x2 + r, xEnd)) { path.addCircle(x.toFloat(), y.toFloat(), r.toFloat(), Path.Direction.CW); x += s }; y += s }
            pFill.reset(); pFill.isAntiAlias = true; pFill.color = withAlpha(pg.tcolor, a.toFloat()); c.drawPath(path, pFill)
        }
        if (type == 1 && pg.margin) {
            val mt = Math.max(th0, 1 / S); val mw = crispW(mt, S); val mx = crispAt(mt, S, Math.round(s * 2.5).toDouble()).toFloat()
            op = op * Math.max(0.35, Math.min(1.0, th0 * S))
            pStroke.reset(); pStroke.isAntiAlias = true; pStroke.style = Paint.Style.STROKE; pStroke.strokeWidth = mw.toFloat(); pStroke.strokeCap = Paint.Cap.BUTT
            pStroke.color = withAlpha(pg.mcolor, op.toFloat()); c.drawLine(mx, y1.toFloat(), mx, y2.toFloat(), pStroke)
        }
    }
    private fun drawSep(c: Canvas, pg: Pg, k: Double) {
        val lw = Math.max(1.1, 1 / k).toFloat()
        pStroke.reset(); pStroke.isAntiAlias = true; pStroke.style = Paint.Style.STROKE; pStroke.strokeWidth = lw; pStroke.strokeCap = Paint.Cap.BUTT
        pStroke.color = android.graphics.Color.argb(204, 110, 110, 110)
        pStroke.pathEffect = DashPathEffect(floatArrayOf(Math.max(9.0, 5 / k).toFloat(), Math.max(6.0, 3.5 / k).toFloat()), 0f)
        c.drawLine(0f, lw / 2, pg.w, lw / 2, pStroke)
    }
}
