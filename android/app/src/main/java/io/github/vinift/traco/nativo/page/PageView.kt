package io.github.vinift.traco.nativo.page

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.view.View
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * v1.46 — Desenho nativo da nota, etapa 1 (ver js/natpage.js e a seção 3d do CLAUDE.md).
 * Fica ATRÁS do WebView (transparente com a nota aberta). A página desenha os blocos e manda:
 *  - pixels(buf): [id, w, h, 0] int32 little-endian + RGBA (não pré-multiplicado, como o getImageData) — bloco ou miniatura;
 *  - place(id, L, x, y): bloco id fica no nível L na posição (x, y) em px CSS dentro do nível;
 *  - prev(pid, id): miniatura da página pid;  frames(json): [[pid, x, y, w, h, cor], …] em unidades da página (mundo);
 *  - scene(json): {sl, st, sw, sh (retângulo do #stage, px CSS), d (dpr), desk, tx, ty (translação da folha, px CSS), z, lv: [[L, escala, ordem]]}.
 * Desenho = o mesmo que o DOM fazia: fundo → molduras (papel + sombra + miniatura, escala z) → níveis por ordem (escala s/L).
 * Tudo protegido por `lock` (a ponte chama numa thread, os pixels chegam noutra, o desenho é na thread da tela).
 */
class PageView(ctx: Context) : View(ctx) {
    private class Place(val L: Double, val x: Float, val y: Float)
    /* v2.19: file/idx/pw/ph = PDF nativo desta página (blobId, página do PDF, área pw×ph que o PDF ocupa); file null = sem PDF nativo */
    private class Frame(val pid: String, val x: Float, val y: Float, val w: Float, val h: Float, val color: Int, val file: String? = null, val idx: Int = 0, val pw: Float = 0f, val ph: Float = 0f, val ink: Int = -1) /* v2.20: ink ≥ 0 = página de escrita nativa (InkLayer) */
    private class Scene(val sl: Float, val st: Float, val sw: Float, val sh: Float, val d: Float, val desk: Int, val tx: Float, val ty: Float, val z: Float, val lv: List<Triple<Double, Float, Int>>)

    private val lock = Any()
    private val bmps = HashMap<Int, Bitmap>()
    private val places = HashMap<Int, Place>()
    private val prevOf = HashMap<String, Int>()
    private val prevLast = HashMap<String, Int>() // miniatura anterior: fica na tela até a nova chegar
    private val freed = LinkedHashSet<Int>()
    private var frames: List<Frame> = emptyList()
    private var shades: List<RectF> = emptyList() // v1.92.1: uma sombra por bloco de páginas coladas (antes uma por página: os cantos se somavam na emenda)
    private var scene: Scene? = null
    /* v1.46.11: níveis que saíram da cena continuam sendo desenhados (por baixo) enquanto algum bloco visível dos níveis novos ainda
       não chegou, no máximo LINGER_MS. A página tira a reserva assim que DESENHA os blocos novos, mas os pixels chegam aqui alguns
       quadros depois (outro canal/thread) → nesse vão aparecia só o papel: "quadrados escuros ao tirar o zoom, depois carrega" */
    private var linger: List<Double> = emptyList()
    private var lingerT = 0L
    private val LINGER_MS = 1500L
    private val pBmp = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    /* v2.15.4: blocos sem borda suavizada e com as bordas presas ao pixel da tela — com zoom fracionário a borda AA de dois blocos vizinhos deixava passar o papel (linha branca fina cortando o traço; vídeo de 15/12) */
    private val pTile = Paint(Paint.FILTER_BITMAP_FLAG)
    private val dst = RectF()
    private var offX = 0f
    private var offY = 0f
    private val pPaper = Paint(Paint.ANTI_ALIAS_FLAG)
    private val pShadow = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    /* v1.46.7: bitmap trocado/apagado só é liberado (recycle) ~0,6 s depois. Com bitmaps de HARDWARE (v1.46.2), liberar na hora
       podia acontecer enquanto o Android ainda desenhava o quadro anterior com ele → quadrados escuros ao tirar o zoom rápido */
    private val retired = ArrayDeque<Pair<Long, Bitmap>>()
    private fun retire(b: Bitmap?) {
        val now = android.os.SystemClock.uptimeMillis()
        synchronized(retired) {
            if (b != null) retired.addLast(now to b)
            while (retired.isNotEmpty() && now - retired.first().first > 600) retired.removeFirst().second.recycle()
        }
    }
    private val r = RectF()
    private val sr = RectF()

    init { setWillNotDraw(false) }

    /* ---- v2.20: escrita nativa (InkLayer) — páginas só de traço desenhadas aqui, numa thread própria ---- */
    val inkL = InkLayer({ b -> retire(b) }, { postInvalidateOnAnimation() })
    private fun inkPush() {
        val s = scene; val fs = frames
        inkL.setView(if (s == null) null else InkLayer.View(s.z, s.d, s.sl, s.st, s.sw, s.sh, s.tx, s.ty), fs.filter { it.ink >= 0 }.map { InkLayer.F(it.ink, it.x, it.y, it.w, it.h) })
    }
    fun inkReady(seq: Int): Boolean = inkL.ready(seq)
    fun sprHas(): String = inkL.sprHas()

    /* ---- v2.19: PDF nativo (PdfLayer) — fica entre o papel e a miniatura/blocos (a página deixa a área do PDF transparente) ---- */
    private val pimgs = HashMap<String, PdfLayer.Img>()
    val pdf = PdfLayer(java.io.File(ctx.filesDir, "pdf"), { img -> gotImg(img) }, { r -> synchronized(lock) { val im = pimgs[r.pid]; im != null && !im.bmp.isRecycled && im.file == r.file && im.index == r.index && Math.abs(im.k - r.k) <= r.k * 0.04f && im.rx <= r.rx + 0.5f && im.ry <= r.ry + 0.5f && im.rx + im.rw >= r.rx + r.rw - 0.5f && im.ry + im.rh >= r.ry + r.rh - 0.5f } })
    private val pdfJob = Runnable { pdfSchedule() }
    private fun gotImg(img: PdfLayer.Img) {
        val old: PdfLayer.Img?
        synchronized(lock) {
            if (frames.none { it.pid == img.pid && it.file == img.file && it.idx == img.index }) { img.bmp.recycle(); return } // a página saiu
            val cur = pimgs[img.pid]
            /* v2.21.1: o desenho que terminou depois de a tela andar não é jogado fora; só não troca uma imagem que já cobre mais na mesma escala */
            if (cur != null && !cur.bmp.isRecycled && cur.file == img.file && cur.index == img.index && Math.abs(cur.k - img.k) <= img.k * 0.04f && cur.rx <= img.rx + 0.5f && cur.ry <= img.ry + 0.5f && cur.rx + cur.rw >= img.rx + img.rw - 0.5f && cur.ry + cur.rh >= img.ry + img.rh - 0.5f) { img.bmp.recycle(); return }
            if (cur != null && !cur.bmp.isRecycled && cur.file == img.file && cur.index == img.index && cur.g > img.g && Math.abs(cur.k - img.k) > img.k * 0.04f) { img.bmp.recycle(); return } // escala de um zoom que já passou
            old = pimgs.put(img.pid, img)
        }
        retire(old?.bmp); postInvalidateOnAnimation()
        pdfLater() // pode faltar outra página (a fila só anda uma de cada vez)
    }
    /** área visível (unidades da página/mundo) com folga, escala alvo; mesma conta do desenho (k = z·d px por unidade) */
    private fun wanted(s: Scene, f: Frame, margin: Float): FloatArray? {
        val z = if (s.z > 0f) s.z else 1f
        val vx = -s.tx / z; val vy = -s.ty / z; val vw = s.sw / z; val vh = s.sh / z
        val mx = vw * margin; val my = vh * margin
        val x0 = Math.max(f.x, vx - mx); val y0 = Math.max(f.y, vy - my); val x1 = Math.min(f.x + f.pw, vx + vw + mx); val y1 = Math.min(f.y + f.ph, vy + vh + my)
        if (x1 <= x0 || y1 <= y0) return null
        return floatArrayOf(x0 - f.x, y0 - f.y, x1 - x0, y1 - y0)
    }
    private fun capK(s: Scene, list: List<Pair<Frame, FloatArray>>): Float {
        val k = s.z * s.d; var px = 0.0; for ((_, w) in list) px += (w[2] * k).toDouble() * (w[3] * k)
        val cap = 2.6 * Math.max(1, width) * Math.max(1, height) // no máximo ~2,6 telas de pixels de PDF ao mesmo tempo
        return if (px > cap) (k * Math.sqrt(cap / px)).toFloat() else k
    }
    /* v2.22.6 (vídeo 17/12: no grupo de itens o enunciado não trocava): a imagem só serve se for do MESMO arquivo/página do PDF que a folha mostra agora */
    private fun same(img: PdfLayer.Img?, f: Frame): Boolean = img != null && !img.bmp.isRecycled && img.file == f.file && img.index == f.idx
    private fun covers(img: PdfLayer.Img?, f: Frame, w: FloatArray, k: Float): Boolean =
        img != null && same(img, f) && Math.abs(img.k - k) <= k * 0.04f && img.rx <= w[0] + 0.5f && img.ry <= w[1] + 0.5f && img.rx + img.rw >= w[0] + w[2] - 0.5f && img.ry + img.rh >= w[1] + w[3] - 0.5f
    /* v2.21.1 (vídeo de 17/12: no caderno em rolo as questões passavam EM BRANCO ao rolar e só apareciam quando a rolagem parava):
       1) o pedido era adiado a cada quadro do gesto (só saía 60 ms depois do último) → agora sai no máximo a cada 60 ms, também durante o gesto;
       2) cada pedido novo jogava fora o desenho em andamento → o que termina é aproveitado (gotImg);
       3) só a página na tela era pedida e a que saía era apagada → pede antes as páginas até ~0,7 tela adiante/atrás e guarda até ~1,5 tela. */
    private fun pdfSchedule() {
        pdfPend = false
        val reqs = ArrayList<PdfLayer.Req>(); val drop = ArrayList<Bitmap>()
        synchronized(lock) {
            val s = scene ?: return
            val pf = frames.filter { it.file != null }
            val vis = pf.mapNotNull { f -> wanted(s, f, 0f)?.let { f to it } }
            val k = capK(s, vis)
            val seen = HashSet<String>()
            for ((f, w) in vis) {
                seen.add(f.pid)
                if (covers(pimgs[f.pid], f, w, k)) continue
                val e = wanted(s, f, 0.3f) ?: w // pede com folga (rolar um pouco não pede de novo)
                reqs.add(PdfLayer.Req(f.pid, f.file!!, f.idx, f.pw, f.ph, e[0], e[1], e[2], e[3], k))
            }
            if (vis.isNotEmpty()) for (f in pf) { // as vizinhas, depois das da tela
                if (f.pid in seen) continue
                val w = wanted(s, f, 0.7f) ?: continue
                val im = pimgs[f.pid]
                if (im != null && same(im, f) && Math.abs(im.k - k) <= k * 0.04f) continue // já tem (pelo menos a parte que vai entrar primeiro)
                reqs.add(PdfLayer.Req(f.pid, f.file!!, f.idx, f.pw, f.ph, w[0], w[1], w[2], w[3], k))
            }
            val keep = pf.filter { wanted(s, it, 1.5f) != null }.map { it.pid }.toSet()
            val it = pimgs.entries.iterator(); while (it.hasNext()) { val en = it.next(); if (en.key !in keep) { drop.add(en.value.bmp); it.remove() } }
        }
        for (b in drop) retire(b)
        if (reqs.isNotEmpty()) pdf.request(reqs)
    }
    @Volatile private var pdfPend = false
    private fun pdfLater() { if (pdfPend) return; pdfPend = true; postDelayed(pdfJob, 60) }
    /** a página espera isto antes de mostrar a nota (Editor.whenShown): o PDF visível já está desenhado na escala atual */
    fun pdfReady(): Boolean = synchronized(lock) {
        val s = scene ?: return false // a cena ainda não chegou
        val vis = frames.filter { it.file != null }.mapNotNull { f -> wanted(s, f, 0f)?.let { f to it } }
        val k = capK(s, vis)
        vis.all { (f, w) -> covers(pimgs[f.pid], f, w, k) }
    }

    private fun color(s: String?, def: Int): Int = try { if (s.isNullOrBlank()) def else Color.parseColor(s.trim()) } catch (_: Exception) { def }

    /* chega numa thread própria (Handler do canal), nunca na da tela */
    /* v1.46.6: modo de 2 mensagens (sem a cópia de 1 MB na página): cabeçalho [id, w, h, 3] e, logo depois, só os pixels RGBA */
    private var hdr: IntArray? = null
    fun pixels(b: ByteArray) {
        try {
            val h = hdr
            if (h != null) { hdr = null; if (b.size == h[1] * h[2] * 4) { bitmapFrom(h[0], h[1], h[2], b, 0); return } }
            pixels0(b)
        } catch (_: Throwable) {} // erro aqui não pode derrubar o app
    }
    private fun pixels0(b: ByteArray) {
        if (b.size < 16) return
        val bb = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN)
        val id = bb.getInt(0); val w = bb.getInt(4); val h = bb.getInt(8); val kind = bb.getInt(12)
        if (kind == 1 || kind == 2) { control(kind, bb, b.size); return } // apagar (na ordem dos pixels)
        if (kind in 10..13 || kind == 20 || kind == 21) { inkL.message(b); return } // v2.20: dados da escrita nativa
        if (kind == 3) { if (b.size == 16 && w > 0 && h > 0) hdr = intArrayOf(id, w, h); return }
        if (w <= 0 || h <= 0 || b.size < 16 + w * h * 4) return
        bitmapFrom(id, w, h, b, 16)
    }

    private fun bitmapFrom(id: Int, w: Int, h: Int, b: ByteArray, off: Int) {
        synchronized(lock) { if (freed.contains(id)) { freed.remove(id); return } }
        var i = off; val end = off + w * h * 4
        while (i < end) { // pré-multiplica (o Canvas do Android só desenha bitmaps pré-multiplicados); quase tudo é opaco
            val a = b[i + 3].toInt() and 255
            if (a != 255) {
                if (a == 0) { b[i] = 0; b[i + 1] = 0; b[i + 2] = 0 }
                else { b[i] = ((b[i].toInt() and 255) * a / 255).toByte(); b[i + 1] = ((b[i + 1].toInt() and 255) * a / 255).toByte(); b[i + 2] = ((b[i + 2].toInt() and 255) * a / 255).toByte() }
            }
            i += 4
        }
        val sw = try { Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888) } catch (_: Throwable) { return }
        sw.copyPixelsFromBuffer(ByteBuffer.wrap(b, off, w * h * 4))
        /* v1.46.2: bitmap de HARDWARE (fica na GPU, enviado uma vez só). Com ~130 bitmaps comuns, o Android reenviava as texturas e o
           benchmark no Pad 7 mostrou quase todos os quadros lentos por "Slow issue draw commands". Se a cópia falhar, fica o comum. */
        val hw = try { sw.copy(Bitmap.Config.HARDWARE, false) } catch (_: Throwable) { null }
        val bmp = if (hw != null) { sw.recycle(); hw } else sw
        val old: Bitmap?; val vis: Boolean
        synchronized(lock) {
            if (freed.contains(id)) { freed.remove(id); bmp.recycle(); return }
            old = bmps.put(id, bmp); vis = shownLocked(id, bmp.width, bmp.height)
        }
        retire(old)
        if (vis) postInvalidateOnAnimation()
    }

    /* v1.46.4: só redesenha quando o bloco que chegou/mudou APARECE na tela. Depois de um gesto, a página prepara em segundo plano os
       blocos em volta (fora da tela); antes cada um redesenhava a janela inteira (~38 quadros/s por alguns segundos, refazendo o vidro) */
    private fun shownLocked(id: Int, w: Int = 512, h: Int = 512): Boolean {
        val s = scene ?: return false; val p = places[id] ?: return false
        val lv = s.lv.firstOrNull { it.first == p.L } ?: return false
        val d = s.d; val k = lv.second; val ox = (s.sl + s.tx) * d; val oy = (s.st + s.ty) * d
        val x0 = ox + k * p.x * d; val y0 = oy + k * p.y * d; val x1 = x0 + k * w; val y1 = y0 + k * h
        return x1 > s.sl * d && x0 < (s.sl + s.sw) * d && y1 > s.st * d && y0 < (s.st + s.sh) * d
    }

    /* 1 = apagar os ids da lista; 2 = apagar todos os bitmaps com id menor que o informado (depois de um "limpar") */
    private fun control(kind: Int, bb: ByteBuffer, size: Int) {
        val olds = ArrayList<Bitmap>(); var vis = false
        synchronized(lock) {
            if (kind == 1) { var o = 16; while (o + 4 <= size) { val id = bb.getInt(o); o += 4; if (!vis && shownLocked(id)) vis = true; places.remove(id); bmps.remove(id)?.let { olds.add(it) } } }
            else { vis = true; val lim = bb.getInt(16); val it = bmps.entries.iterator(); while (it.hasNext()) { val e = it.next(); if (e.key < lim) { olds.add(e.value); it.remove() } } }
        }
        for (x in olds) retire(x)
        if (vis) postInvalidateOnAnimation()
    }

    fun place(id: Int, L: Double, x: Float, y: Float) { val vis: Boolean; synchronized(lock) { val was = shownLocked(id); places[id] = Place(L, x, y); vis = was || (bmps.containsKey(id) && shownLocked(id)) }; if (vis) postInvalidateOnAnimation() }
    fun prev(pid: String, id: Int) { synchronized(lock) { prevOf[pid]?.let { if (it != id && bmps.containsKey(it)) prevLast[pid] = it }; prevOf[pid] = id }; postInvalidateOnAnimation() }

    fun free(id: Int) {
        val old: Bitmap?
        synchronized(lock) {
            places.remove(id); old = bmps.remove(id)
            if (old == null) { freed.add(id); while (freed.size > 4000) freed.remove(freed.first()) } // os pixels ainda não chegaram: descarta quando chegarem
        }
        retire(old)
        postInvalidateOnAnimation()
    }

    fun frames(json: String) {
        val list = ArrayList<Frame>()
        try { val a = JSONArray(json); for (k in 0 until a.length()) { val f = a.getJSONArray(k); list.add(Frame(f.getString(0), f.getDouble(1).toFloat(), f.getDouble(2).toFloat(), f.getDouble(3).toFloat(), f.getDouble(4).toFloat(), color(f.optString(5), Color.WHITE),
            if (f.length() > 9 && !f.isNull(6) && f.optString(6).isNotBlank() && pdf.has(f.optString(6))) f.optString(6) else null, f.optInt(7), f.optDouble(8).toFloat(), f.optDouble(9).toFloat(), if (f.length() > 10) f.optInt(10, -1) else -1)) } } catch (_: Exception) {}
        val sh = ArrayList<RectF>() // páginas encostadas (mesma coluna, sem vão) → um retângulo só
        for (f in list) { val l = sh.lastOrNull(); if (l != null && Math.abs(l.left - f.x) < 0.5f && Math.abs(l.right - (f.x + f.w)) < 0.5f && Math.abs(l.bottom - f.y) < 0.5f) l.bottom = f.y + f.h else sh.add(RectF(f.x, f.y, f.x + f.w, f.y + f.h)) }
        val stale = ArrayList<Bitmap>()
        synchronized(lock) { frames = list; shades = sh; val keep = list.map { it.pid }.toSet(); prevOf.keys.retainAll(keep); prevLast.keys.retainAll(keep)
            val byPid = list.associateBy { it.pid }; val iter = pimgs.entries.iterator(); while (iter.hasNext()) { val en = iter.next(); val f = byPid[en.key]; if (f != null && !same(en.value, f)) { stale.add(en.value.bmp); iter.remove() } } } /* v2.22.6: a folha trocou de página do PDF (item do grupo) */
        for (b in stale) retire(b)
        postInvalidateOnAnimation(); pdfLater(); inkPush()
    }

    fun scene(json: String) {
        val sc = try {
            val o = JSONObject(json); val lv = ArrayList<Triple<Double, Float, Int>>(); val a = o.optJSONArray("lv")
            if (a != null) for (k in 0 until a.length()) { val l = a.getJSONArray(k); lv.add(Triple(l.getDouble(0), l.getDouble(1).toFloat(), l.getInt(2))) }
            lv.sortBy { it.third }
            Scene(o.optDouble("sl").toFloat(), o.optDouble("st").toFloat(), o.optDouble("sw").toFloat(), o.optDouble("sh").toFloat(), o.optDouble("d", 1.0).toFloat(), color(o.optString("desk"), Color.LTGRAY), o.optDouble("tx").toFloat(), o.optDouble("ty").toFloat(), o.optDouble("z", 1.0).toFloat(), lv)
        } catch (_: Exception) { null }
        var later = false
        synchronized(lock) {
            val old = scene
            if (sc != null && old != null) {
                val now = sc.lv.map { it.first }.toSet()
                val gone = old.lv.map { it.first }.filter { it !in now }
                val keep = linger.filter { it !in now }
                if (gone.isNotEmpty()) { linger = (gone + keep).distinct().take(3); lingerT = android.os.SystemClock.uptimeMillis(); later = true }
                else linger = keep
            } else linger = emptyList()
            scene = sc
        }
        postInvalidateOnAnimation(); pdfLater(); inkPush()
        if (later) postInvalidateDelayed(LINGER_MS + 50)
    }

    private fun pdfDropAll() { val olds = synchronized(lock) { val l = pimgs.values.map { it.bmp }; pimgs.clear(); l }; for (b in olds) retire(b); pdf.request(emptyList()) }
    fun clear() {
        pdfDropAll(); inkL.clear()
        synchronized(lock) { places.clear(); prevOf.clear(); prevLast.clear(); frames = emptyList(); shades = emptyList(); scene = null; linger = emptyList() } // os bitmaps saem pelo canal (tipo 2), na ordem dos pixels
        postInvalidateOnAnimation()
    }

    fun reset() {
        pdfDropAll(); inkL.clear()
        val olds: List<Bitmap>
        synchronized(lock) { olds = bmps.values.toList(); bmps.clear(); freed.clear(); places.clear(); prevOf.clear(); prevLast.clear(); frames = emptyList(); shades = emptyList(); scene = null; linger = emptyList() }
        for (b in olds) retire(b)
        postInvalidateOnAnimation()
    }

    fun stat(): String = synchronized(lock) {
        var bytes = 0L; for (b in bmps.values) bytes += b.allocationByteCount.toLong()
        var falta = 0; var vis = 0; for ((id, _) in places) if (shownLocked(id)) { vis++; if (bmps[id] == null) falta++ } /* v1.47.1: diagnóstico — blocos na tela sem imagem */
        JSONObject().put("bitmaps", bmps.size).put("blocos", places.size).put("miniaturas", prevOf.size).put("mb", bytes / 1048576L).put("cena", scene != null)
            .put("escrita", inkL.stat()).put("naTela", vis).put("semImagem", falta).put("pdfNativo", pimgs.size).put("pdfPronto", run { val s = scene; if (s == null) true else { val v = frames.filter { it.file != null }.mapNotNull { f -> wanted(s, f, 0f)?.let { f to it } }; val kk = capK(s, v); v.all { (f, w) -> covers(pimgs[f.pid], f, w, kk) } } }).put("niveis", scene?.lv?.map { it.first }?.joinToString(",") ?: "").put("linger", linger.joinToString(",")).toString()
    }

    override fun onDraw(c: Canvas) { try { draw0(c) } catch (_: Throwable) {} }
    private fun draw0(c: Canvas) {
        synchronized(lock) {
            val s = scene ?: return
            val d = s.d
            c.save()
            /* v1.52.1: borda do #stage a menos de 3 px da borda da tela (altura em px CSS arredondada para baixo) → estica até a borda; senão sobrava uma faixa do fundo branco da janela. Nomes cl/ct/cr/cb: "r" é o RectF da classe */
            var cl = s.sl * d; var ct = s.st * d; var cr = (s.sl + s.sw) * d; var cb = (s.st + s.sh) * d
            if (cl < 3f) cl = 0f
            if (ct < 3f) ct = 0f
            if (cr > width - 3f) cr = width.toFloat()
            if (cb > height - 3f) cb = height.toFloat()
            c.clipRect(cl, ct, cr, cb)
            c.drawColor(s.desk)
            offX = ((s.sl + s.tx) * d).toFloat(); offY = ((s.st + s.ty) * d).toFloat()
            c.translate((s.sl + s.tx) * d, (s.st + s.ty) * d)
            val k = s.z * d
            val sd = (2.2f * k).coerceIn(1f, 14f); pShadow.strokeWidth = sd
            for (g in shades) { /* sombra em 4 contornos translúcidos (v1.46.5: sem desfoque; mesmo visual do box-shadow 0 1px 8px rgba(0,0,0,.16)). v1.92.1: por bloco de páginas coladas */
                r.set(g.left * k, g.top * k, g.right * k, g.bottom * k)
                if (c.quickReject(r.left - 12f * k, r.top - 12f * k, r.right + 12f * k, r.bottom + 12f * k, Canvas.EdgeType.AA)) continue
                for (j in 4 downTo 1) {
                    val e = sd * (j - 0.5f); pShadow.color = Color.argb(8 + (4 - j) * 7, 0, 0, 0) // só anéis (contorno), sem preencher a página 4 vezes
                    sr.set(r.left - e, r.top - e + sd * 0.5f, r.right + e, r.bottom + e + sd * 0.5f); c.drawRoundRect(sr, e, e, pShadow)
                }
            }
            pdfVis.clear()
            for (f in frames) { // papel + miniatura (a sombra já foi, por baixo de todas)
                r.set(f.x * k, f.y * k, (f.x + f.w) * k, (f.y + f.h) * k)
                if (c.quickReject(r.left, r.top, r.right, r.bottom, Canvas.EdgeType.AA)) continue // fora da tela
                pPaper.color = f.color; c.drawRect(r, pPaper)
                if (f.ink >= 0) { inkL.drawPage(c, f.ink, f.x, f.y, r, k.toDouble(), offX, offY); continue } // v2.20: escrita nativa (sem miniatura da página web)
                if (f.file != null) pimgs[f.pid]?.let { im -> if (same(im, f)) { pdfVis.add(f); sr.set((f.x + im.rx) * k, (f.y + im.ry) * k, (f.x + im.rx + im.rw) * k, (f.y + im.ry + im.rh) * k); c.drawBitmap(im.bmp, null, sr, pBmp) } } // v2.19: PDF nativo (por baixo da miniatura e dos blocos, que deixam a área do PDF transparente)
                val pb = prevOf[f.pid]?.let { bmps[it] } ?: prevLast[f.pid]?.let { bmps[it] }
                if (pb != null && !pb.isRecycled) c.drawBitmap(pb, null, r, pBmp)
            }
            if (linger.isNotEmpty()) { // v1.46.11: reserva antiga por baixo, só enquanto falta bloco visível dos níveis atuais
                var missing = false
                for ((L, sc, _) in s.lv) {
                    if (missing) break
                    c.save(); if (sc != 1f) c.scale(sc, sc)
                    for ((id, p) in places) { if (p.L != L || bmps[id] != null) continue; val x = p.x * d; val y = p.y * d; if (!c.quickReject(x, y, x + 512f, y + 512f, Canvas.EdgeType.AA)) { missing = true; break } }
                    c.restore()
                }
                if (!missing || android.os.SystemClock.uptimeMillis() - lingerT > LINGER_MS) linger = emptyList()
                else for (L in linger) drawLevel(c, L, (s.z * d / L).toFloat(), d, if (pdfVis.isNotEmpty()) k else 0f)
            }
            for (t in s.lv) drawLevel(c, t.first, t.second, d, if (pdfVis.isNotEmpty()) k else 0f)
            c.restore()
        }
    }
    /* v2.22.7: com PDF nativo os blocos deixam a área do PDF transparente; a miniatura e os blocos de outros níveis (reserva, afastado,
       linger) apareciam por baixo da escrita nítida = "sombreado"/traço mais grosso que mudava ao soltar a caneta. Antes de cada bloco,
       papel + PDF de novo só no retângulo do bloco (onde ainda falta bloco, a reserva continua aparecendo).
       v2.40.4 (vídeo de 23/12: "Dúvida" e "Rascunho" grossos por um instante depois do zoom): vale para TODOS os níveis — antes só o de cima, e
       a reserva esticada saía por cima da miniatura borrada. E só na página do próprio bloco (a do canto de cima dele): o bloco tem 512 px e
       passa, transparente, por cima da folha seguinte (questões curtas), onde apagaria o que já foi desenhado. */
    private val pdfVis = ArrayList<Frame>()
    private fun coverPdf(c: Canvas, k: Float, sc: Float) {
        val px = (dst.left + 1.2f / sc) * sc / k; val py = (dst.top + 1.2f / sc) * sc / k // canto do bloco, em unidades do mundo
        for (f in pdfVis) {
            if (px < f.x || px >= f.x + f.w || py < f.y || py >= f.y + f.h) continue
            val im = pimgs[f.pid] ?: continue
            if (!same(im, f)) continue
            val il = maxOf(dst.left, f.x * k / sc); val it2 = maxOf(dst.top, f.y * k / sc)
            val ir = minOf(dst.right, (f.x + f.w) * k / sc); val ib = minOf(dst.bottom, (f.y + f.h) * k / sc)
            if (il >= ir || it2 >= ib) continue
            c.save(); c.clipRect(il, it2, ir, ib)
            pPaper.color = f.color; c.drawRect(il, it2, ir, ib, pPaper)
            cr2.set((f.x + im.rx) * k / sc, (f.y + im.ry) * k / sc, (f.x + im.rx + im.rw) * k / sc, (f.y + im.ry + im.rh) * k / sc); c.drawBitmap(im.bmp, null, cr2, pBmp)
            c.restore()
        }
    }
    private val cr2 = RectF()
    private fun drawLevel(c: Canvas, L: Double, sc: Float, d: Float, cover: Float = 0f) {
        c.save(); if (sc != 1f) c.scale(sc, sc)
        for ((id, p) in places) {
            if (p.L != L) continue
            val b = bmps[id] ?: continue
            if (b.isRecycled) continue
            val x = p.x * d; val y = p.y * d
            if (c.quickReject(x, y, x + b.width, y + b.height, Canvas.EdgeType.AA)) continue // v1.46.2: bloco fora da tela não é desenhado (antes iam os ~130 a cada quadro)
            /* borda de cada bloco arredondada ao pixel do aparelho (mesma conta para os dois vizinhos → sem fresta nem sobreposição) */
            val l = (Math.round(offX + x * sc) - offX) / sc; val t = (Math.round(offY + y * sc) - offY) / sc
            val rr = (Math.round(offX + (x + b.width) * sc) - offX) / sc; val bb = (Math.round(offY + (y + b.height) * sc) - offY) / sc
            dst.set(l, t, rr, bb); if (cover > 0f) coverPdf(c, cover, sc); c.drawBitmap(b, null, dst, pTile)
        }
        c.restore()
    }
}
