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
      const had = this.on(); this.port = e.ports[0]; this._scene = ''; this._frames = '';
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
  scene(o) { this.flush(); const s = JSON.stringify(o); if (s !== this._scene) { const c = o.tx + ',' + o.ty + ',' + o.z; if (this._cam && c !== this._cam) this.moving(); this._cam = c; this._scene = s; this.call('pgScene', s); } },
  /* v2.19.1: enquanto a nota se mexe (pinça, rolagem, inércia), o vidro das barras fica sem desfoque (#editor.tr-mov, fim do app.css).
     O backdrop-filter do WebView lê a nota nativa por baixo a cada quadro: medido no tablet (cópia da nota mais pesada, pinça 3×),
     quadros travados 21–23% → 5–6%; parado o desfoque volta e a tela fica idêntica (0 pixels diferentes). */
  moving() { const ed = document.getElementById('editor'); if (!ed) return; if (!this._mv) { this._mv = true; ed.classList.add('tr-mov'); } clearTimeout(this._mvT); this._mvT = setTimeout(() => { this._mv = false; ed.classList.remove('tr-mov'); }, 160); },
  /* limpar: a cena/molduras/posições saem na hora (ponte); os bitmaps com id < nid saem pelo canal, na ordem dos pixels */
  clear() { this._hold = null; clearTimeout(this._holdT); this._scene = ''; this._cam = ''; this._frames = ''; this._fq = []; for (const cv of this._sq) cv._nq = 0; this._sq = []; if (this.port) { this.call('pgClear'); this.ctl(2, [this.nid]); } },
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
