'use strict';
/* ===== v1.46.0 — Desenho nativo da nota, etapa 1 (só no Traço Nativo com APK ≥ 1.46) =====
   Problema: no WebView, os blocos da nota (canvas de 512 px, ~1 MB cada, até ~100) ficam na memória de desenho do próprio navegador
   e disputam espaço com a interface — quando aperta, o navegador descarta o desenho de botões/barras/janelas ("tudo pisca menos a nota").
   Etapa 1: a página continua DESENHANDO os blocos (mesmo código, mesma qualidade), mas em telas fora da página (willReadFrequently =
   memória comum, não da GPU). Os pixels vão para o Android por um MessagePort (ArrayBuffer: [id, w, h, 0] em int32 + RGBA) e uma
   camada nativa (PageView, atrás do WebView transparente) mostra as molduras, as miniaturas e os blocos com a mesma câmera.
   A página só manda: posição de cada bloco (pgPlace), miniatura de cada página (pgPrev), molduras (pgFrames) e a cena de cada quadro
   (pgScene: translação, zoom, níveis visíveis). O resto (seleção, prévia do traço, cMain/cLive) continua no WebView, por cima.
   Desliga com S.nativePage = false (Configurações → "Desenho nativo da nota") → tudo volta ao DOM como antes. */
const NatPage = {
  port: null, nid: 1, _bulk: false, _scene: '', _frames: '', sent: 0, _fq: [],
  init() {
    if (typeof Native === 'undefined' || !Native.on || !(Native.info && Native.info.page)) return;
    addEventListener('message', (e) => {
      if (e.data !== 'traco-pg' || !e.ports || !e.ports[0]) return;
      const had = this.on(); this.port = e.ports[0]; this._scene = ''; this._frames = ''; NatInk.resync();
      this.ports = (this.ports || 0) + 1; try { if (typeof BugRec !== 'undefined') BugRec.push('pgport', { n: this.ports, had, nota: !!(typeof Editor !== 'undefined' && Editor.note) }); } catch (_) {}
      /* o canal chegou com a nota já aberta: refaz os blocos no modo nativo. v1.53.1: também quando JÁ estava no modo nativo — o Android
         esvazia a PageView (page.reset) a cada canal novo, e o APK até o 1.0.30 podia mandar um 2º canal na mesma página (onPageFinished de
         uma navegação do histórico, ex.: o replaceState que tira o ?atualizar= depois do "Verificar atualização"); a página achava que os
         blocos já estavam lá e ficavam buracos (cor de fora da nota) e grade de outro zoom */
      if (this.on() && typeof Editor !== 'undefined' && Editor.note) { Editor.resetTiles(); Editor.requestRender(); }
    });
  },
  /* modo nativo ligado (canal pronto + configuração) */
  on() { return !!this.port && !!(Store.settings && Store.settings.nativePage !== false); },
  call(fn, ...a) {
    if (this._hold) { const k = fn === 'pgFrames' ? 'F' : fn === 'pgPrev' ? 'V' + a[0] : fn === 'pgPlace' ? 'P' + a[0] : fn === 'pgScene' ? 'S' : null;
      if (k && !this.busy()) { this._hold.delete(k); this._hold.set(k, [fn, a]); return; } this.release(); }
    try { return TracoNative[fn](...a); } catch (e) { console.warn('natpage', fn, e); }
  },
  /* v1.84.1: troca de uma vez (rascunho/comentário do rolo). A folha muda de altura e os blocos novos vão pelo canal, que chega aos poucos
     no Android: as molduras mudavam na hora e os blocos um a um (miniatura esticada, escrita "rasgada" entre bloco velho e novo).
     Segurando, posições/molduras/cena ficam guardadas (a tela nativa continua com a imagem anterior, inteira) até os pixels novos
     estarem lá (fence); aí vai tudo junto. Solta sozinho em 900 ms ou se um gesto começar. */
  holdSwap() {
    if (!this.on()) return; if (!this._hold) this._hold = new Map(); clearTimeout(this._holdT); this._holdT = setTimeout(() => this.release(), 900);
    const tk = this._holdK = (this._holdK || 0) + 1; requestAnimationFrame(() => requestAnimationFrame(() => this.fence().then(() => { if (this._holdK === tk) this.release(); })));
  },
  release() {
    const H = this._hold; if (!H) return; this._hold = null; clearTimeout(this._holdT);
    const ord = (k) => (k === 'F' ? 0 : k[0] === 'V' ? 1 : k[0] === 'P' ? 2 : 3);
    for (const [, [fn, a]] of [...H.entries()].sort((x, y) => ord(x[0]) - ord(y[0]))) this.call(fn, ...a);
    this.flush();
  },
  ctxOpt() { return this.on() ? { willReadFrequently: true } : undefined; },
  /* pixels de uma tela (bloco ou miniatura) para o Android */
  send(cv) {
    const w = cv.width, h = cv.height; if (!w || !h || !this.port) return;
    const id = cv._nid || (cv._nid = this.nid++);
    let im; try { im = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h); } catch (e) { return; }
    try {
      if (Native.info && Native.info.page2) { this.port.postMessage(new Int32Array([id, w, h, 3]).buffer); this.port.postMessage(im.data.buffer); } /* v1.46.6: cabeçalho + pixels em 2 mensagens, sem a cópia de 1 MB (APK ≥ 1.0.22) */
      else { const buf = new ArrayBuffer(16 + w * h * 4), hd = new Int32Array(buf, 0, 4); hd[0] = id; hd[1] = w; hd[2] = h; hd[3] = 0; new Uint8Array(buf, 16).set(im.data); this.port.postMessage(buf); }
      this.sent++;
    } catch (e) { console.warn('natpage send', e); }
    cv._ns = true; cv._nd = false;
  },
  /* v1.46.6: durante rolagem/zoom/inércia os envios vão para uma fila (_sq) e saem com até ~6 ms por quadro (benchmark no tablet:
     envio p95 16–24 ms no meio do gesto). O id é dado na hora (o pgPlace precisa dele); a camada nativa mostra o bloco anterior/a
     reserva até o novo chegar. Os apagar (_fq) só saem depois da fila vazia, para o bloco velho não sumir antes do novo chegar. */
  _sq: [], _sqT: 0,
  busy() { return typeof Editor !== 'undefined' && !!(Editor.gesture || Editor._inertia); },
  sync(cv) {
    if (cv._ns && !cv._nd) return; if (!cv._nid) cv._nid = this.nid++;
    if (this.busy() || this._sq.length) { if (!cv._nq) { cv._nq = 1; this._sq.push(cv); } this.drainLater(); return; }
    this.send(cv);
  },
  drainLater() { if (!this._sqT) this._sqT = requestAnimationFrame(() => { this._sqT = 0; this.drain(); }); },
  drain() {
    const t0 = performance.now(), lim = this.busy() ? 6 : 30;
    while (this._sq.length && performance.now() - t0 < lim) { const cv = this._sq.shift(); cv._nq = 0; if (cv._nid && cv.width && (!cv._ns || cv._nd)) this.send(cv); }
    if (this._sq.length) this.drainLater(); else { this.flush(); if (typeof Editor !== 'undefined' && Editor.note && Editor._fbLvl != null) Editor.requestRender(); } /* v1.46.11: fila vazia → a página pode tirar a reserva */
  },
  /* apagar vai pelo MESMO canal dos pixels e só depois deles (fila _fq, enviada no fim do quadro): o bloco velho continua na tela
     até o novo chegar — pela ponte, o apagar chegava antes dos pixels e o pedaço piscava (só a miniatura por um instante) */
  free(cv) { if (cv && cv._nid) { if (!this._bulk) this._fq.push(cv._nid); cv._nid = 0; cv._ns = false; } },
  ctl(kind, ids) { if (!this.port) return; const a = new Int32Array(4 + ids.length); a[3] = kind; a.set(ids, 4); try { this.port.postMessage(a.buffer); } catch (e) { console.warn('natpage ctl', e); } },
  flush() { if (this._fq.length && !this._sq.length && !this._hold) { this.ctl(1, this._fq); this._fq = []; } },
  /* bloco: posição (px CSS dentro do nível L, como o placeTile do DOM) — só chama o Android se mudou */
  place(t, left, top) {
    this.sync(t.cv); const k = t.lvl + '|' + left + '|' + top;
    if (t._np !== k) { t._np = k; this.call('pgPlace', t.cv._nid, t.lvl, left, top); }
  },
  preview(pid, cv) { this.sync(cv); if (cv._npid !== pid) { cv._npid = pid; this.call('pgPrev', pid, cv._nid); } },
  frames(list) { const s = JSON.stringify(list); if (s !== this._frames) { this._frames = s; this.call('pgFrames', s); } },
  scene(o) { this.flush(); const s = JSON.stringify(o); if (s !== this._scene) { this._scene = s; this.call('pgScene', s); } },
  /* v2.20: o vidro das barras ficou SEM desfoque sempre no desenho nativo (fim do app.css; a pedido — o liga/desliga da v2.19.1 ficou estranho) */
  /* limpar: a cena/molduras/posições saem na hora (ponte); os bitmaps com id < nid saem pelo canal, na ordem dos pixels */
  clear() { this._hold = null; clearTimeout(this._holdT); this._scene = ''; this._frames = ''; this._fq = []; for (const cv of this._sq) cv._nq = 0; this._sq = []; if (this.port) { this.call('pgClear'); this.ctl(2, [this.nid]); } },
  /* v1.46.16: resolve quando os blocos já enviados estão na tela nativa — fila vazia + resposta do Android (pgFence, APK ≥ 1.0.26), que passa
     pela mesma fila dos pixels e espera 2 quadros da PageView; APK antigo: 150 ms. Limite de 600 ms depois da fila vazia. */
  fence() {
    return new Promise((res) => {
      const t0 = performance.now(), step = () => {
        if (this._sq.length && performance.now() - t0 < 1500) return requestAnimationFrame(step);
        let done = false; const fin = () => { if (!done) { done = true; res(); } }; setTimeout(fin, 600);
        if (typeof TracoNative !== 'undefined' && TracoNative.pgFence) Native.ask('pgFence').then(fin, fin); else setTimeout(fin, 150);
      };
      step();
    });
  },
  stat() { try { return JSON.parse(TracoNative.pgStat()); } catch (_) { return null; } },
};
NatPage.init();

/* fechar/soltar a nota: a camada nativa some junto (senão ficaria a página velha atrás da biblioteca ou do lado passivo) */
(function () {
  if (typeof Editor === 'undefined') return;
  for (const fn of ['close', 'detach']) { const f0 = Editor[fn]; if (typeof f0 !== 'function') continue; Editor[fn] = function (...a) { if (NatPage.on()) NatPage.clear(); return f0.apply(this, a); }; }
})();

/* ===== v2.19 — PDF nativo: o Android (PdfRenderer/PDFium, page/PdfLayer.kt) desenha o PDF da nota, só a parte visível e na resolução
   da tela, numa thread própria; os blocos da página deixam a área do PDF transparente (drawPageContent com natPdf) e o pdf.js nem é
   carregado. Antes, quase todo o tempo de abrir uma nota com PDF era o pdf.js desenhando a página inteira a ~2,8×.
   O Android precisa do arquivo: vai uma vez, em pedaços (fileBegin/fileChunk + pdfKeep → filesDir/pdf/<blobId>.pdf).
   A nota só usa o PDF nativo se TODOS os PDFs dela já estão lá (decidido ao abrir: Editor._natPdf); senão abre como antes e manda os
   arquivos em segundo plano (vale na próxima abertura). Desliga com S.nativePdf = false (Configurações, junto do "Desenho nativo"). */
const NatPdf = {
  ok: new Set(), q: [], wait: new Map(), busy: false, listed: false,
  on() { return typeof Native !== 'undefined' && Native.on && typeof TracoNative !== 'undefined' && typeof TracoNative.pdfHas === 'function' && NatPage.on() && Store.settings.nativePdf !== false; },
  list() { if (this.listed) return; this.listed = true; try { for (const id of JSON.parse(TracoNative.pdfList())) this.ok.add(id); } catch (_) {} },
  blobsOf(note) { const s = new Set(); for (const p of (note && note.pages) || []) { const r = p.pdf && pdfRef(p); if (r && r.blobId) s.add(r.blobId); } return [...s]; },
  ready(note) { if (!this.on()) return false; this.list(); const b = this.blobsOf(note); return b.length > 0 && b.every((id) => this.ok.has(id)); },
  want(note) { if (!this.on()) return; this.list(); for (const id of this.blobsOf(note)) this.push(id); },
  /* manda o arquivo (uma vez); devolve uma promessa que resolve quando ele estiver no Android */
  push(id) {
    if (!this.on()) return Promise.resolve(false); this.list(); if (this.ok.has(id)) return Promise.resolve(true);
    if (this.wait.has(id)) return this.wait.get(id).p;
    let res; const p = new Promise((r) => { res = r; }); this.wait.set(id, { p, res }); this.q.push(id); if (!this.busy) this.run(); return p;
  },
  async run() {
    this.busy = true;
    while (this.q.length) {
      const id = this.q.shift(); let ok = false;
      try { ok = await this.send(id); } catch (e) { logError(e, 'PDF nativo'); }
      if (ok) this.ok.add(id); const w = this.wait.get(id); this.wait.delete(id); if (w) w.res(ok);
    }
    this.busy = false;
  },
  async send(id) {
    const blob = await Store.getBlob(id); if (!blob) return false;
    const out = TracoNative.fileBegin('pdf-' + id + '.pdf', 'application/pdf'), CH = 3 * 256 * 1024;
    for (let o = 0; o < blob.size; o += CH) {
      while (typeof Editor !== 'undefined' && Editor.action && Editor.action.kind === 'draw') await new Promise((r) => setTimeout(r, 300)); /* não atrapalha a escrita */
      TracoNative.fileChunk(out, Native.b64(new Uint8Array(await blob.slice(o, o + CH).arrayBuffer())));
      await new Promise((r) => setTimeout(r, 16));
    }
    return !!TracoNative.pdfKeep(out, id);
  },
  drop(id) { if (!id || !this.ok.has(id)) return; this.ok.delete(id); try { TracoNative.pdfDrop(id); } catch (_) {} },
  /* depois de abrir o app: manda os PDFs das últimas notas abertas (a 1ª abertura delas já sai rápida) */
  async warm(tries = 0) {
    if (!this.on()) { if (tries < 6) setTimeout(() => this.warm(tries + 1), 5000); return; }
    const ids = (Store.settings.recent || []).slice(0, 6);
    for (const nid of ids) { if (!Store.heads[nid]) continue; let n = null; try { n = await DB.get('notes', nid); } catch (_) {} if (n) for (const b of this.blobsOf(n)) await this.push(b); } /* só os metadados (sem carregar os traços) */
  },
};
setTimeout(() => { try { NatPdf.warm(); } catch (_) {} }, 6000);

/* ===== v2.20 — Escrita nativa: páginas "só de traço" desenhadas pelo Android (page/InkLayer.kt) =====
   Página elegível (pageOk): folha comum (não infinita), sem PDF, modelo liso/linhas/grade/pontos, e só traços (caneta de qualquer tipo,
   marca-texto, tracejado) e formas, sem degradê. Nelas a página NÃO desenha blocos nem miniatura: manda os pontos ao Android uma vez
   (tipo 10) e depois só os traços novos (tipo 11) ou a página de novo com a área que mudou (apagar, mover, desfazer). O Android desenha
   os blocos numa thread própria com a mesma geometria do traço (porta de geom.js/render.js). Páginas com texto, imagem, tabela, PDF ou
   degradê continuam no caminho de antes (blocos da página). A tinta ao vivo só sai quando o Android confirma (pgInkReady(seq)).
   Desliga com S.nativeStrokes = false (Configurações, junto do "Desenho nativo"). */
const NatInk = {
  sent: new Map(), nums: new Map(), nextNum: 1, seq: 0, _cc: new Map(),
  on() { return NatPage.on() && !!(Native.info && Native.info.pgInk) && Store.settings.nativeStrokes !== false; },
  forget() { this.sent.clear(); this.spr.clear(); this._bad.clear(); if (this.jobs) { for (const J of this.jobs.values()) J.cv.width = J.cv.height = 0; this.jobs.clear(); } }, /* o Android esvaziou (pgClear): manda tudo de novo */
  num(pid) { let n = this.nums.get(pid); if (!n) { n = this.nextNum++; this.nums.set(pid, n); } return n; },
  SHAPES: new Set(['line', 'arrow', 'rect', 'ellipse', 'triangle', 'diamond', 'path', 'poly']),
  elOk(e) {
    if (e.type === 'table') return !this.tblFig(e); /* v2.70.0: desenho, não figurinha (table) */
    if (e.fade && e.fade.c) return false;
    if (e.holes) return false; /* v2.25.3: preenchimento com buracos (lata de tinta) vai como figurinha até o InkLayer saber 'evenodd' */
    if (e.type === 'stroke') return !!(e.pts && e.pts.length >= 3);
    if (e.type === 'shape') return this.SHAPES.has(e.kind) && (e.kind !== 'poly' && e.kind !== 'path' || (e.pts && e.pts.length >= 4));
    return false;
  },
  pageOk(note, page) {
    if (!note || note.mode === 'infinite' || page.pdf) return false;
    const tpl = page.template || note.template; if (tpl && tpl.type && !['blank', 'lines', 'grid', 'dots'].includes(tpl.type)) return false;
    return true; /* v2.20: itens que o Android não desenha sozinho (texto, imagem, tabela, degradê…) vão como "figurinha" (sprite).
       NUNCA guardar cache dentro do objeto da página (ex.: page._x = …): o cabeçalho da nota é gravado com as páginas sem `elements`,
       e um campo que aponte para os traços levava a escrita de TODAS as páginas a cada salvamento (achado no teste: 330 ms por traço). */
  },
  argb(c, def = 0xff000000) {
    if (c == null || c === '') return def | 0; let v = this._cc.get(c); if (v != null) return v;
    const x = measureCtx; x.fillStyle = '#000000'; x.fillStyle = c; const s = x.fillStyle; v = def;
    if (s[0] === '#') v = 0xff000000 | parseInt(s.slice(1, 7), 16);
    else { const m = s.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(',').map((t) => parseFloat(t)); v = (Math.round((p.length > 3 ? p[3] : 1) * 255) << 24) | (p[0] << 16) | (p[1] << 8) | p[2]; } }
    v |= 0; this._cc.set(c, v); return v;
  },
  /* ---- escrita do buffer (slots de 4 bytes, little-endian) ---- */
  W(n) { const b = new ArrayBuffer(Math.max(64, n)); return { b, dv: new DataView(b), f: new Float32Array(b), o: 0 }; },
  grow(w, need) { if (w.o + need <= w.b.byteLength) return; const nb = new ArrayBuffer(Math.max(w.b.byteLength * 2, w.o + need + 1024)); new Uint8Array(nb).set(new Uint8Array(w.b, 0, w.o)); w.b = nb; w.dv = new DataView(nb); w.f = new Float32Array(nb); },
  i(w, v) { this.grow(w, 4); w.dv.setInt32(w.o, v | 0, true); w.o += 4; },
  fl(w, v) { this.grow(w, 4); w.dv.setFloat32(w.o, +v || 0, true); w.o += 4; },
  arr(w, a) { this.grow(w, a.length * 4); w.f.set(a, w.o / 4); w.o += a.length * 4; },
  /* uma forma → ops (como o buildShapePath): 0 M · 1 L · 2 fechar · 3 elipse · 4 retângulo */
  shapeOps(e, lineOnly) {
    const o = [], g = shapeGeom(e);
    switch (lineOnly ? 'line' : e.kind) {
      case 'line': o.push(0, e.x1, e.y1, 1, e.x2, e.y2); break;
      case 'arrow': { o.push(0, e.x1, e.y1, 1, e.x2, e.y2); const a = Math.atan2(e.y2 - e.y1, e.x2 - e.x1), L = arrowHeadLen(e); o.push(0, e.x2 - L * Math.cos(a - 0.45), e.y2 - L * Math.sin(a - 0.45), 1, e.x2, e.y2, 1, e.x2 - L * Math.cos(a + 0.45), e.y2 - L * Math.sin(a + 0.45)); break; }
      case 'rect': o.push(4, g.x1, g.y1, g.w, g.h); break;
      case 'ellipse': o.push(3, (g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2, g.w / 2, g.h / 2); break;
      case 'triangle': o.push(0, (g.x1 + g.x2) / 2, g.y1, 1, g.x2, g.y2, 1, g.x1, g.y2, 2); break;
      case 'diamond': o.push(0, (g.x1 + g.x2) / 2, g.y1, 1, g.x2, (g.y1 + g.y2) / 2, 1, (g.x1 + g.x2) / 2, g.y2, 1, g.x1, (g.y1 + g.y2) / 2, 2); break;
      case 'path': { const q = pathSamples(e); o.push(0, q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) o.push(1, q[i][0], q[i][1]); break; }
      case 'poly': { const q = e.pts; o.push(0, q[0], q[1]); for (let i = 2; i < q.length; i += 2) o.push(1, q[i], q[i + 1]); if (e.closed) o.push(2); break; }
    }
    return o;
  },
  head(w, kind, color, alpha, width, sub, nib, bb, dash) {
    this.i(w, kind); this.i(w, color); this.fl(w, alpha); this.fl(w, width); this.i(w, sub); this.fl(w, nib);
    this.fl(w, bb.x); this.fl(w, bb.y); this.fl(w, bb.w); this.fl(w, bb.h); this.i(w, dash.length); this.arr(w, dash);
  },
  PEN: { ball: 0, natural: 1, fountain: 2, calli: 3, brush: 4 },
  /* um item da página → 1 ou 2 registros (seta tracejada = linha tracejada + ponta lisa, como no drawElement) */
  el(w, e) { const n = e.type === 'table' ? this.table(w, e) : this.el1(w, e); this._n.set(e, n); return n; },
  tblFig(e) { return !!(e.fade && e.fade.c && Tables.drawing(Tables.up(e)).fills.length); }, /* degradê com fundo: o fundo é figurinha */
  _n: new WeakMap(), /* quantos registros cada item tem no Android (tirar um item manda o lugar de todos os dele) */
  /* v2.70.0 (relato de 28/12: "Falta de nitidez nas linhas da tabela + linhas meio que piscam ao aumentar e distorcem muito"): a tabela ia como figurinha, com teto
     de MAXPX: uma de 600 × 213 saía ~4× menor que o preciso no zoom 7,5 e era refeita (até 16 MB) a cada parada do zoom. Agora vão as peças dela (Tables.drawing):
     linha = retângulo cheio (a ponta "quadrada" não existe no InkLayer), guia = traço. Em degradê, só o fundo do título é figurinha; as linhas vão em pedaços de cor */
  table(w, e0) {
    const e = Tables.up(e0), P = Tables.drawing(e), bb = this.sprBox(e0), op = e.opacity ?? 1, rot = e.rot && hasRot(e) ? e.rot : 0, c = rot ? rawCenter(e) : { x: 0, y: 0 }, fade = e.fade && e.fade.c && e.fade.c.length > 1; let n = 0;
    const rec = (ops, col, a, width) => { if (!ops.length) return; const k = this.argb(col); this.head(w, 3, k, a, width || 0, 0, 0, bb, []); this.i(w, width ? 0 : 1); this.i(w, width ? 0 : k); this.fl(w, 1); this.fl(w, rot); this.fl(w, c.x); this.fl(w, c.y); this.i(w, ops.length); this.arr(w, ops); n++; };
    const box = ([x1, y1, x2, y2], b, cap) => { const h = b / 2; return y1 === y2 ? [4, x1 - (cap ? h : 0), y1 - h, x2 - x1 + (cap ? b : 0), b] : [4, x1 - h, y1 - (cap ? h : 0), b, y2 - y1 + (cap ? b : 0)]; };
    if (this.tblFig(e0)) { this.head(w, 4, 0, 1, 0, 0, 0, bb, []); this.i(w, oid(e0)); n++; } else { const by = new Map(); for (const f of P.fills) { let a = by.get(f.c); if (!a) by.set(f.c, (a = [])); a.push(4, f.x, f.y, f.w, f.h); } for (const [k, a] of by) rec(a, k, op); }
    for (const [L, b, cap] of [[P.thin, P.bw, 1], [P.thick, P.bw2, 0]]) {
      if (!fade) { rec(L.flatMap((q) => box(q, b, cap)), e.fade && e.fade.c ? e.fade.c[0] : P.bc, op); continue; }
      const by = new Map(), at = Fades.at(e.fade, e.x, e.y, e.w, e.h); for (const q of L) { const hz = q[1] === q[3], len = hz ? q[2] - q[0] : q[3] - q[1], m = Math.max(1, Math.ceil((40 * len) / Math.max(e.w, e.h)));
        for (let i = 0; i < m; i++) { const a = (len * i) / m, z = (len * (i + 1)) / m, p = hz ? [q[0] + a, q[1], q[0] + z, q[1]] : [q[0], q[1] + a, q[0], q[1] + z], col = at((p[0] + p[2]) / 2, (p[1] + p[3]) / 2); let A = by.get(col); if (!A) by.set(col, (A = [])); A.push(...box(p, b, cap || i < m - 1)); } }
      for (const [k, a] of by) rec(a, k, op); }
    if (P.guides.length) { const o = []; for (const [x1, y1, x2, y2] of P.guides) o.push(0, x1, y1, 1, x2, y2); rec(o, e.fade && e.fade.c ? e.fade.c[0] : P.bc, op * P.gop, P.gw); }
    if (P.grip) { const [x, y, s] = P.grip, q = 2.5, o = []; [[x + s - q, y + q, -90], [x + s - q, y + s - q, 0], [x + q, y + s - q, 90], [x + q, y + q, 180]].forEach(([cx, cy, a0]) => { for (let k = 0; k <= 4; k++) { const a = ((a0 + k * 22.5) * Math.PI) / 180; o.push(o.length ? 1 : 0, cx + q * Math.cos(a), cy + q * Math.sin(a)); } }); o.push(2); rec(o, P.bc, op * 0.3); }
    return n;
  },
  el1(w, e) {
    if (!this.elOk(e)) { const bb = this.sprBox(e); this.head(w, 4, 0, 1, 0, 0, 0, bb, []); this.i(w, oid(e)); return 1; } /* figurinha: o Android cola a imagem que a página desenhou (spr) */
    const bb = elBBox(e);
    if (e.type === 'stroke') {
      if (e.tool === 'pen' && e.dash && e.dash !== 'solid') { this.head(w, 2, this.argb(e.color), e.opacity ?? 1, e.width, 0, 0, bb, dashPattern(e.dash, e.width)); this.i(w, 1); this.i(w, 0); const P = inkPts(e); this.i(w, P.length); this.arr(w, P); return 1; }
      if (e.tool === 'pen' && e.pen === 'fine') { this.head(w, 2, this.argb(e.color), e.opacity ?? 1, e.width, 0, 0, bb, []); this.i(w, 0); this.i(w, 0); const P = inkPts(e); this.i(w, P.length); this.arr(w, P); return 1; }
      if (e.tool === 'pen') { this.head(w, 1, this.argb(e.color), e.opacity ?? 1, e.width, this.PEN[penKind(e)] ?? 1, e.nib ?? 45, bb, []); this.i(w, 1); this.i(w, 0); const P = inkPts(e); this.i(w, P.length); this.arr(w, P); return 1; }
      const cap = e.cap === 'butt' ? 0 : e.cap === 'square' ? 2 : 1; /* marca-texto (multiply) */
      this.head(w, 2, this.argb(e.color), e.opacity ?? 0.4, e.width, 0, 0, bb, []); this.i(w, cap); this.i(w, 1); this.i(w, e.pts.length); this.arr(w, e.pts); return 1;
    }
    const dashed = e.dash && e.dash !== 'solid', dash = dashed ? dashPattern(e.dash, e.width) : [];
    const rot = e.rot && hasRot(e) ? e.rot : 0, c = rot ? rawCenter(e) : { x: 0, y: 0 }, fillOk = !!(e.fill && e.kind !== 'line' && e.kind !== 'arrow');
    const rec = (ops, d, fill, width) => { this.head(w, 3, this.argb(e.color), e.opacity ?? 1, width, 0, 0, bb, d); this.i(w, fill ? 1 : 0); this.i(w, fill ? this.argb(e.fill) : 0); this.fl(w, e.fillA ?? 1); this.fl(w, rot); this.fl(w, c.x); this.fl(w, c.y); this.i(w, ops.length); this.arr(w, ops); };
    if (dashed && e.kind === 'arrow' && e.width > 0) { rec(this.shapeOps(e, true), dash, false, e.width); const L = arrowHeadLen(e), a = Math.atan2(e.y2 - e.y1, e.x2 - e.x1); rec([0, e.x2 - L * Math.cos(a - 0.45), e.y2 - L * Math.sin(a - 0.45), 1, e.x2, e.y2, 1, e.x2 - L * Math.cos(a + 0.45), e.y2 - L * Math.sin(a + 0.45)], [], false, e.width); return 2; }
    rec(this.shapeOps(e), dash, fillOk, e.width > 0 ? e.width : 0); return 1;
  },
  tplCode: { blank: 0, lines: 1, grid: 2, dots: 3 },
  post(w, pnum, n, flags, kind) { const h = new Int32Array(w.b, 0, 4); h[0] = pnum; h[1] = n; h[2] = flags | ((++this.seq) << 8); h[3] = kind; try { NatPage.port.postMessage(w.b.slice(0, w.o)); } catch (e) { console.warn('natink', e); } },
  /* manda a página se mudou: acrescentar (só itens novos no fim) ou inteira com a área suja */
  sync(note, page, pi) {
    if (!NatPage.port) return;
    const sep = pi > 0 && pageJoined(note) ? 1 : 0, tpl = page.template || note.template || {}, rs = oid(tpl) + '|' + page.w + '|' + page.h + '|' + sep + '|' + (tpl.paper || '');
    const E = page.elements, st = this.sent.get(page.id);
    const sig = Editor.pageSig(page)[0]; if (st && st.sig === sig && st.rs === rs) return; /* nada mudou (mesma assinatura dos blocos: identidade de cada item) */
    const pnum = this.num(page.id), now = new Map(); for (const e of E) now.set(oid(e), e);
    if (st && st.rs === rs) {
      let prefix = st.order.length <= E.length; if (prefix) for (let i = 0; i < st.order.length; i++) if (oid(E[i]) !== st.order[i]) { prefix = false; break; }
      if (prefix && E.length > st.order.length) { const w = this.W(1024 + (E.length - st.order.length) * 256); w.o = 16; let n = 0; for (let i = st.order.length; i < E.length; i++) n += this.el(w, E[i]); this.post(w, pnum, n, 0, 11); this.remember(page, E, rs, now, sig); return; }
      if (prefix && E.length === st.order.length) { this.remember(page, E, rs, now, sig); return; }
      let area = null; for (const [k, e] of now) if (!st.map.has(k)) area = unionBox(area, elBBox(e)); for (const [k, e] of st.map) if (!now.has(k)) area = unionBox(area, elBBox(e));
      if (E.length < st.order.length && area) { /* só remoções (borracha, excluir): manda os índices removidos, não a página inteira */
        const rm = []; let j = 0, k = 0, out = 0; for (let i = 0; i < st.order.length; i++) { const m = this._n.get(st.map.get(st.order[i])) ?? 1; if (j < E.length && oid(E[j]) === st.order[i]) j++; else { out++; for (let q = 0; q < m; q++) rm.push(k + q); } k += m; } /* v2.70.0: k = lugar no Android; um item pode ter vários registros (seta tracejada, tabela) */
        if (j === E.length && out === st.order.length - E.length) { const w = this.W(64 + rm.length * 4); w.o = 16; this.fl(w, area.x - 14); this.fl(w, area.y - 14); this.fl(w, area.w + 28); this.fl(w, area.h + 28); for (const i of rm) this.i(w, i); this.post(w, pnum, rm.length, 1, 13); this.remember(page, E, rs, now, sig); return; }
      }
      this.full(note, page, pnum, sep, tpl, area); this.remember(page, E, rs, now, sig); return;
    }
    this.full(note, page, pnum, sep, tpl, null); this.remember(page, E, rs, now, sig);
  },
  remember(page, E, rs, map, sig) { this.sent.set(page.id, { sig, rs, order: E.map((e) => oid(e)), map }); },
  full(note, page, pnum, sep, tpl, area) {
    let np = 0; for (const e of page.elements) np += e.type === 'stroke' ? inkPts(e).length : e.pts ? e.pts.length : 16;
    const w = this.W(1024 + np * 4 + page.elements.length * 80); w.o = 16;
    this.fl(w, page.w); this.fl(w, page.h); this.i(w, this.argb(tpl.paper || '#ffffff', 0xffffffff)); this.i(w, sep);
    this.i(w, this.tplCode[tpl.type || 'blank'] ?? 0); this.fl(w, +tpl.spacing || 32); this.fl(w, +tpl.thickness || 1); this.fl(w, +tpl.opacity || 1); this.i(w, this.argb(tpl.color || '#000000'));
    this.i(w, tpl.center ? 1 : 0); this.fl(w, +tpl.top || 0); this.fl(w, +tpl.dy || 0); this.i(w, tpl.margin ? 1 : 0); this.i(w, this.argb(tpl.marginColor || '#f19a9a'));
    const a = area || { x: 0, y: 0, w: 0, h: 0 }; this.fl(w, a.x - 14); this.fl(w, a.y - 14); this.fl(w, a.w + 28); this.fl(w, a.h + 28);
    let n = 0; for (const e of page.elements) n += this.el(w, e);
    this.post(w, pnum, n, area ? 1 : 0, 10);
  },
  /* ---- figurinhas (sprites): o item desenhado pela própria página (drawElement) na escala exata do nível, alinhado à grade de pixels
     da página — colado pelo Android na ordem dos itens, sai igual ao bloco. Refeita quando o zoom para noutra escala. ---- */
  spr: new Map(), pend: false, more: false, MAXPX: 4e6,
  sprBox(e) { const b = elBBox(e), m = 6; return { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }; },
  /* imagem (v2.85.2): só vai com o arquivo já carregado, então outra imagem terminar de carregar (imgEpoch) não pede para refazer esta; quem zera os blocos esvazia tudo (forget) */
  sprKey(e) { return e.type === 'image' ? 'img' : (typeof Fonts !== 'undefined' ? Fonts.ver : 0) + '|' + (Editor.imgEpoch || 0); },
  /* escala da figurinha. Imagem (v2.61.1): só 3 degraus da resolução dela (1/4, 1/2, inteira; o Android estica o resto), então mudar o zoom quase nunca
     a refaz. Texto, tabela, post-it e degradê: a escala exata do nível, para ficarem nítidos */
  sprScale(e, s) {
    const bb = this.sprBox(e), px = Math.sqrt(this.MAXPX / Math.max(1, bb.w * bb.h));
    if (e.type === 'image') { const bm = ImgCache.get(e.blobId), nat = bm && e.w > 0 ? (bm.width * (e.crop ? Math.max(1e-3, e.crop.w) : 1)) / e.w : 0; if (nat > 0) { const top = Math.max(nat, 1) * (e.frame ? 2 : 1); return Math.min(px, s <= top / 4 ? top / 4 : s <= top / 2 ? top / 2 : top); } }
    return Math.min(s, px);
  },
  /* manda as figurinhas que faltam (ou noutra escala) dos itens da página; s = px do aparelho por unidade (nível atual) ou null (zoom andando).
     v2.61.1 (relato "rolagem travando": a cada parada do zoom refazia todas as da folha, até 341): area = parte da folha que importa agora (coordenadas dela);
     fora dela, as que já existem ficam como estão e as que faltam vão depois, em escala baixa (far). quick = dedo na tela: só o que falta e as pequenas */
  sprites(note, page, s, budgetEnd, { area = null, quick = false, far = false } = {}) {
    if (!NatPage.port) return; const pnum = this.num(page.id); this.jobs = this.jobs || new Map(); const todo = [], later = [];
    for (const e of page.elements) { if (this.elOk(e)) continue; const id = oid(e), key = this.sprKey(e), have = this.spr.get(id), near = !area || rectsHit(this.sprBox(e), area);
      if (have && (s == null || have.k === key && (!near || have.S === this.sprScale(e, s)))) continue;
      if (s == null) { if (near) this.pend = true; continue; } /* sem nenhuma ainda e o zoom andando: falta */
      if (!near) { later.push([e, id, have]); continue; }
      if (quick && have) { const b = this.sprBox(e), S = this.sprScale(e, s); if (b.w * b.h * S * S > 25e4) { this.more = true; continue; } }
      todo.push([e, id, have]); }
    if (later.length) { if (far && !todo.length) todo.push(...later); else this.more = true; } const low = !!(far && later.length && todo[0] === later[0]);
    for (const [e, id] of todo) {
      if (s == null) { this.pend = true; continue; } /* sem nenhuma ainda e o zoom andando: falta */
      const wait = () => { if (low) this.more = true; else this.pend = true; }; if (performance.now() > budgetEnd) return wait();
      { const B = this._bad.get(id); if (B && performance.now() < B.t) { this.more = true; continue; } }
      if (e.type === 'image' && !ImgCache.get(e.blobId)) { wait(); continue; } /* imagem ainda carregando: espera (não manda o cinza provisório) */
      const bb = this.sprBox(e), key = this.sprKey(e), S = this.sprScale(e, low ? Math.min(s, Editor.dpr) : s);
      let J = this.jobs.get(id);
      if (!J || J.S !== S || J.k !== key) { /* desenha uma vez; os pedaços de 512 px saem aos poucos (getImageData de uma figurinha grande travava ~60 ms) */
        const fx = Math.floor(bb.x * S), fy = Math.floor(bb.y * S), W = Math.max(1, Math.ceil((bb.x + bb.w) * S) - fx), H = Math.max(1, Math.ceil((bb.y + bb.h) * S) - fy);
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true }); if (!c) { this.sprFail(id); continue; }
        c.setTransform(S, 0, 0, S, -fx, -fy); try { if (e.type === 'table') Tables.draw(c, e, 'fills'); else drawElement(c, e); } catch (err) { console.warn('natink spr', err); }
        const P = []; for (let y = 0; y < H; y += 512) for (let x = 0; x < W; x += 512) P.push([x, y]);
        J = { S, k: key, cv, c, fx, fy, P, i: 0, pid: page.id, pnum }; this.jobs.set(id, J);
      }
      let ok = true;
      while (J.i < J.P.length) {
        if (J.i && performance.now() > budgetEnd) return wait();
        const [x, y] = J.P[J.i], w = Math.min(512, J.cv.width - x), h = Math.min(512, J.cv.height - y);
        let im; try { im = J.c.getImageData(x, y, w, h); } catch (_) { ok = false; break; }
        const buf = new ArrayBuffer(16 + 28 + w * h * 4), dv = new DataView(buf); dv.setInt32(0, pnum, true); dv.setInt32(4, id, true); dv.setInt32(8, (++this.seq) << 8, true); dv.setInt32(12, 20, true);
        dv.setFloat32(16, (J.fx + x) / J.S, true); dv.setFloat32(20, (J.fy + y) / J.S, true); dv.setFloat32(24, J.S, true); dv.setInt32(28, w, true); dv.setInt32(32, h, true); dv.setInt32(36, J.i, true); dv.setInt32(40, J.P.length, true);
        new Uint8Array(buf, 44).set(im.data);
        try { NatPage.port.postMessage(buf, [buf]); } catch (err) { console.warn('natink spr', err); }
        J.i++;
      }
      J.cv.width = J.cv.height = 0; this.jobs.delete(id); if (!ok && this.sprFail(id)) continue; if (ok && !this.hasSprs()) this._bad.delete(id); this.spr.set(id, { S: J.S, k: J.k, pnum, pid: page.id, q: this.seq, t: performance.now() }); this._chk = true;
    }
  },
  /* v2.85.2: sem memória para desenhar ou ler a figurinha: antes contava como enviada e o item ficava em branco. Tenta de novo no ocioso, até 5 vezes,
     esperando cada vez mais (o Android leva ~0,7 s para devolver a memória que soltou). true = vai tentar */
  _bad: new Map(),
  sprFail(id) { const n = ((this._bad.get(id) || {}).n || 0) + 1; this._bad.set(id, { n, t: performance.now() + n * 400 }); if (n > 5) return false; this.more = true; return true; },
  /* v2.86.0 (APK com pgSprs): o que mandei chegou mesmo? O Android diz as figurinhas que tem; a que ele já devia ter aplicado (ou que passou de 2 s) e não tem é mandada
     de novo. Uma pergunta só depois de cada leva, no ocioso. Devolve true = ainda há o que esperar ou refazer */
  _chk: false,
  verify() {
    if (!this._chk || typeof TracoNative === 'undefined' || !this.hasSprs()) return false;
    let r; try { r = String(TracoNative.pgSprs()); } catch (_) { this._chk = false; return false; }
    const i = r.indexOf('|'), done = parseInt(r, 10); if (i < 0 || !Number.isFinite(done)) { this._chk = false; return false; }
    const has = new Set(r.slice(i + 1).split(',').map(Number)), now = performance.now(); let again = false;
    for (const [id, x] of this.spr) { if (has.has(id)) { this._bad.delete(id); continue; } if (x.q > done && now - x.t < 2000) { again = true; continue; } if (x.off) continue; if (this.sprFail(id)) { this.spr.delete(id); again = true; } else x.off = 1; }
    this._chk = again; return again;
  },
  hasSprs() { return !!(Native.info && Native.info.sprs); },
  /* figurinhas de páginas longe da tela saem (memória do Android); voltam quando a página voltar.
     v2.85.2 (relatos de 31/12, "Imagem sumindo"): o envio pela metade sai junto. O Android joga fora os pedaços que já tinha; a página continuava do pedaço
     seguinte ao voltar, a figurinha nunca ficava completa lá e aqui constava como enviada: imagem em branco até reabrir a nota. Sai também o de item que já não existe */
  sprTrim(near) {
    const by = new Map(), put = (id, x) => { let a = by.get(x.pnum); if (!a) by.set(x.pnum, (a = new Set())); a.add(id); }; for (const [id, x] of this.spr) if (!near.has(x.pid)) put(id, x);
    if (this.jobs) for (const [id, J] of this.jobs) { const st = this.sent.get(J.pid); if (near.has(J.pid) && st && st.map.has(id)) continue; J.cv.width = J.cv.height = 0; this.jobs.delete(id); put(id, J); }
    for (const set of by.values()) for (const id of set) this._bad.delete(id);
    for (const [pnum, set] of by) { const ids = [...set], a = new Int32Array(4 + ids.length); a[0] = pnum; a[1] = ids.length; a[2] = (++this.seq) << 8; a[3] = 21; a.set(ids, 4); try { NatPage.port.postMessage(a.buffer); } catch (_) {} for (const id of ids) this.spr.delete(id); }
  },
  /* a tela nativa já mostra tudo o que foi mandado? (a tinta ao vivo só sai depois disso) */
  /* v2.47 (vídeo de 25/12: a forma aparecia partida em blocos ao soltar um ponto): o Android guarda o último número aplicado enquanto o app
     está aberto, mas a página recarregada (Verificar atualização, queda do WebView) recomeçava do 0. "Já aplicou o meu número?" dava sempre
     sim, a camada de cima saía no mesmo quadro e os blocos trocavam à vista. A contagem continua de onde o Android está (5º campo do pgStat). */
  resync() { const st = NatPage.stat(), a = st ? parseInt(String(st.escrita || '').split('|')[4], 10) : NaN; if (a > this.seq) this.seq = a; },
  ready() { if (this.pend) return false; try { return !!TracoNative.pgInkReady(this.seq); } catch (_) { return true; } },
};
(function () { const c0 = NatPage.clear; NatPage.clear = function (...a) { NatInk.forget(); return c0.apply(this, a); }; })();
