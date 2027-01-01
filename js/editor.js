'use strict';
/* ===== Editor: câmera, entrada (caneta/dedo), ferramentas e desenho ===== */
const GAP = 28;
/* v1.84: etiquetas e botões do caderno de questões (Certo/Errado marcados, pílulas, comentário) não são selecionáveis nem apagáveis */
function uiTag(e) { return typeof Tec !== 'undefined' && Tec.isTag(e) && e.tqg == null; }
/* v1.86: páginas coladas (S.pageJoin, padrão ligado) — sem o vão; uma linha pontilhada cinza no alto de cada página (menos a 1ª)
   mostra onde o PDF exportado quebra a página. Só na tela: desenhada por drawPageSep nos blocos e miniaturas, não no exportar. */
function pageJoined(n) { return !!n && n.mode !== 'infinite' && !(n.tec && n.tec.roll) && Store.settings.pageJoin !== false; }
function pageGap(n) { return n && n.tec && n.tec.roll ? 0 : pageJoined(n) ? 0 : GAP; }
function drawPageSep(c, n, page, pi, k) { /* k = pixels do aparelho por unidade da página. v1.87: espessura e traços crescem com o zoom (mín. 1 px) */
  if (!(pi > 0) || !pageJoined(n)) return; const lw = Math.max(1.1, 1 / k); c.save(); c.strokeStyle = 'rgba(110,110,110,.8)'; c.lineWidth = lw; c.setLineDash([Math.max(9, 5 / k), Math.max(6, 3.5 / k)]);
  c.beginPath(); c.moveTo(0, lw / 2); c.lineTo(page.w, lw / 2); c.stroke(); c.restore();
}
const Editor = {
  note: null, cam: { x: 0, y: 0, z: 1 }, W: 0, H: 0, dpr: 1, layout: [], maxW: 0, totalH: 0,
  tool: 'pen', undoStack: [], redoStack: [], curOp: null,
  pointers: new Map(), action: null, gesture: null, lastPenSeen: 0, penDown: false,
  sel: null, selTf: null, clip: null, editingId: null, textEl: null, needs: false, desk: '#d9dde3', readOnly: false, penBtns: 0,

  init() {
    this.stage = $('#stage'); this.cMain = $('#cMain'); this.cLive = $('#cLive'); this.overlay = $('#overlay');
    // Baixa latência: o canvas principal (opaco) fica "dessincronizado" e a tinta da caneta é desenhada direto nele.
    // Um canvas transparente dessincronizado deixava a tela preta em alguns tablets Android.
    this.lowLat = Store.settings.lowLatency === true;
    this.ctx = this.cMain.getContext('2d', { alpha: true }); // transparente: os blocos da página ficam por baixo
    // v0.15 baixa latência: só a TINTA vai numa tela "rápida" (dessincronizada), mostrada apenas enquanto a caneta escreve.
    // Rolar e dar zoom usam a camada normal — antes a tela inteira era dessincronizada e piscava ao mexer.
    if (this.lowLat) {
      this.cInk = document.createElement('canvas'); this.cInk.id = 'cInk'; this.cInk.style.display = 'none'; this.cMain.after(this.cInk);
      try { this.ictx = this.cInk.getContext('2d', { alpha: false, desynchronized: true }); } catch (_) { this.ictx = this.cInk.getContext('2d', { alpha: false }); }
    }
    this.lctx = this.cLive.getContext('2d');
    for (const ev of ['pointermove', 'pointerdown']) this.stage.addEventListener(ev, (e) => { if (e.pointerType !== 'touch' && this._liveOff) this.liveOn(); }, { capture: true, passive: true }); /* v0.58.3 */
    this.initPenTriple();
    // o Android pode descartar a memória de desenho (app em segundo plano, memória cheia): refaz tudo em vez de ficar em branco
    for (const c of [this.cMain, this.cLive]) {
      c.addEventListener('contextlost', (ev) => { ev.preventDefault(); logError('contexto do canvas perdido (memória)', 'canvas'); });
      c.addEventListener('contextrestored', () => { this.resetTiles(); PdfCache.bmps.clear(); this.resize(true); this.requestRender(); });
    }
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
      if (!this.note) return;
      if (Date.now() - hiddenAt > 20000) { this.resetTiles(); PdfCache.bmps.clear(); } // voltou depois de um tempo: blocos podem ter sido descartados
      this.resize(true); this.requestRender();
    });
    const s = this.stage;
    s.addEventListener('pointerdown', (e) => this.onDown(e));
    s.addEventListener('pointermove', (e) => this.onMove(e));
    /* v0.22: pointerrawupdate entrega os pontos da caneta assim que chegam (o pointermove espera o próximo quadro): a tinta sai mais colada na ponta */
    if ('onpointerrawupdate' in window) s.addEventListener('pointerrawupdate', (e) => this.onRaw(e));
    s.addEventListener('pointerup', (e) => this.onUp(e));
    s.addEventListener('pointercancel', (e) => this.onUp(e, true));
    s.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    s.addEventListener('contextmenu', (e) => e.preventDefault());
    new ResizeObserver(() => { if (this.note) { this.resize(); } }).observe(s);
    setTimeout(() => { const ro = new ResizeObserver(() => { this._mg = null; }); for (const id of ['rail', 'subrail']) { const n = document.getElementById(id); if (n) ro.observe(n); } }, 0); /* barras mudaram: margens medidas de novo */
    ImgCache.onReady = () => { this.imgEpoch = (this.imgEpoch || 0) + 1; this.requestRender(); };
    PdfCache.onReady = () => { this._pdfEpoch = (this._pdfEpoch || 0) + 1; this.requestRender(); };
    window.addEventListener('keydown', (e) => this.onKey(e));
    // atalhos dos botões da caneta (capturados antes de tudo)
    for (const t of ['pointerdown', 'pointermove', 'pointerup']) window.addEventListener(t, (e) => this.penButtons(e), true);
    window.addEventListener('contextmenu', (e) => { if (e.pointerType === 'pen' && (this.note || PenCapture.active)) { e.preventDefault(); this.firePenSig('pen:ctx'); } }, true);
    this.saveDebounced = debounce(() => this.saveNow().then(() => { this._sf = 0; }, (e) => this.saveFail(e)), 900);
    this.thumbDebounced = debounce(() => this.updateThumb(), 8000);
    this.viewDebounced = debounce(() => this.saveView(), 1500);
    this.ocrDebounced = debounce(() => OCR.scheduleNote(this.note), 12000);
  },

  /* ---------- Abrir / salvar ---------- */
  /* pre (v0.25, tela dividida): { note, cam, undo, redo, fast } — troca de lado ativo sem recarregar a nota nem perder o desfazer */
  async open(id, pre) {
    const note = (pre && pre.note) || await Store.getNote(id); if (!note) { toast('Nota não encontrada'); return false; }
    this._natPdf = typeof NatPdf !== 'undefined' && NatPdf.ready(note) && !(note.tec && note.tec.gbx && Object.keys(note.tec.gbx).length && !(Native.info && Native.info.pdfIdx)); /* v2.22.6: APK antigo não troca o PDF do item do grupo → caderno com grupos fica no PDF da página */ /* v2.19: PDF nativo nesta nota (todos os PDFs dela já no Android) */
    if (typeof NatPdf !== 'undefined' && !this._natPdf) setTimeout(() => { if (this.note === note) NatPdf.want(note); }, 2500); /* manda em segundo plano: vale na próxima abertura */
    this.resetTiles(); this._prevZ = undefined; this.lastInput = Date.now(); // nota recém-aberta conta como "em uso" (o backup pesado espera)
    { const L = Store.settings.tools.lasso; if (L && L.mode === 'shot') L.mode = 'free'; }
    if (this.crop) this.cancelCrop(); this.note = note; this._mg = null; this._peek = false; this.undoStack = (pre && pre.undo) || []; this.redoStack = (pre && pre.redo) || []; this.sel = null; this.selTf = null; this.action = null; this.editingId = null; this._tg = null; /* v2.6.1 */
    this.readOnly = false; $('#editor').classList.remove('reading'); { const rb = $('#btnRead'); if (rb) rb.classList.remove('soft-on'); }
    $('#noteTitle').value = note.title;
    this.desk = getComputedStyle(document.documentElement).getPropertyValue('--desk').trim() || '#d9dde3';
    this.computeLayout(); this.resize(true); Store.compactLater(note);
    if (pre && pre.cam) { this.cam = { x: pre.cam.x, y: pre.cam.y, z: pre.cam.z }; this.clampCam(); }
    else { const views = (await DB.get('meta', 'views')) || {}; const v = views[note.id] || note.view; /* continua de onde parou */ if (v) { this.cam = { ...v }; this.clampCam(); } else { this.fitHome(); this._fitAfter = true; } }
    if (!(pre && pre.fast)) { applyBarSize(); UI.buildToolbar(); UI.renderOptions(); }
    this._mg = null; if (this._fitAfter) { this._fitAfter = false; this.fitHome(); } else this.clampCam(); /* margens medidas com as barras já montadas */
    this.updateUndoBtns(); Instruments.sync(); Focus.restore(); setTimeout(() => this.placeScroll(), 80);
    this.requestRender(); clearTimeout(this._spT); this._spT = setTimeout(() => { if (this.note === note && typeof Spell !== 'undefined' && Spell.active()) Spell.load(); }, 1500); /* v2.65.0: o dicionário fica pronto antes do primeiro traço */
    return true;
  },
  /* v2.76.1: fechar no meio de um traço (voltar sem querer) deixava a tinta nativa presa na tela e a caneta "encostada" para sempre, e aí a
     proteção da palma recusava todo toque de dedo. Agora o traço em andamento é gravado, nada novo começa enquanto fecha e a entrada é zerada no fim. */
  async close() {
    const a = this.action; if (a) { try { if (a.kind === 'draw' && a.pts && a.pts.length) this.endAction(null); else this.cancelAction(); } catch (e) { logError(e, 'fechar: traço'); } }
    this._closing = true; try { return await this._close(); } finally { this._closing = false; this.pointers.clear(); this.penDown = false; if (Native.on) Native.inkClear('all'); }
  },
  async _close() {
    if (Native.on) { Native.inkClear('all'); this._natPend = null; }
    try { this.commitText(); } catch (e) { logError(e, 'fechar: texto'); }
    this.ocrDebounced.cancel(); this.viewDebounced.cancel(); this.thumbDebounced.cancel && this.thumbDebounced.cancel();
    try { await this.saveView(); await this.saveNow(); } catch (e) { logError(e, 'fechar: salvar'); toast('Não deu para salvar a nota. ' + whyMsg(e), 4000); }
    const note = this.note;
    if (note) this.thumbAfter(note); /* v2.65.0: a miniatura é feita fora da linha da tela; fechar não espera por ela */
    try { Instruments.hideAll(); } catch (e) { logError(e, 'fechar: instrumentos'); }
    if (this.crop) this.cancelCrop();
    this.note = null; this.sel = null; this.selTf = null; this.action = null; this.gesture = null; Topics.unpill(); this.stopInertia();
    this.resetTiles(); PdfCache.clear(); ImgCache.clear(); PathLRU.clear(); // libera a memória dos blocos, do PDF e das imagens
    for (const c of [this.cMain, this.cLive, this.cInk]) if (c) { c.width = 1; c.height = 1; } this._inkKey = null; clearTimeout(this._mainT); clearTimeout(this._liveIdleT); this._mainT = this._liveIdleT = null; this._mainOff = this._liveOff = false; /* v0.34: as 3 telas do editor (~50 MB no Pad 7) não ficam ocupando memória com a nota fechada; open() → resize() refaz */
    if (note) OCR.scheduleNote(note);
    if (typeof PdfExt !== 'undefined' && PdfExt.told.size) { PdfExt.told.clear(); setTimeout(() => PdfExt.check(true), 1200); } /* v2.75.0: o PDF desta nota mudou no computador e esperava fechar */
  },
  /* v0.25 (tela dividida): solta a nota sem o trabalho pesado do close() — salva em segundo plano e devolve a "folha" com os
     blocos que estão na tela (o lado passivo mostra essa imagem até as páginas dele ficarem prontas) */
  detach() {
    try { this.commitText(); } catch (e) { logError(e, 'trocar lado: texto'); }
    this.ocrDebounced.cancel(); this.viewDebounced.cancel(); this.thumbDebounced.cancel && this.thumbDebounced.cancel();
    if (this.crop) this.cancelCrop();
    const note = this.note; if (!note) return null;
    this.saveNow().catch((e) => logError(e, 'trocar lado: salvar')); /* lê nota e título agora, grava depois */
    { const pk = this._peek && !this.undoStack.length, cur = pk ? null : this.viewNow(), end = pk ? this.viewNow(null) : null; DB.get('meta', 'views').then((v) => { v = v || {}; const x = cur || (end ? { ...end, ...(v[note.id] ? { x: v[note.id].x } : {}) } : v[note.id]); if (!x) return; v[note.id] = x; return DB.put('meta', v, 'views'); }).catch(() => {}); }
    this.sel = null; this.selTf = null; this.action = null; this.gesture = null; Topics.unpill(); this.stopInertia(); this.pointers.clear(); this.vEdit = false; this.tEdit = false; this.tsel = null; this.tPreview = null; this.guides = null;
    if (this.inkOn) this.inkHide(); this.clearLive();
    const w = this.world; this.world = null; this.wFrames = null; this.wLevels = new Map(); this._frDivs = new Map(); this._frSig = null;
    this.tiles = new Map(); this.pcache = new Map(); this._curLvl = null; this._fbLvl = null; this._ovLvl = null; this._ovNext = null; this.imgEpoch = (this.imgEpoch || 0) + 1;
    this.note = null;
    setTimeout(() => { Pack.thumb(note).then((t) => t && Store.setThumb(note.id, t)).catch(() => {}); OCR.scheduleNote(note); }, 2500);
    return w;
  },
  /* chama fn quando os blocos da tela ficarem prontos (ou depois de ms, o que vier antes) */
  /* v2.18.5: espera a primeira tela da nota ficar toda desenhada (blocos + PDF na resolução certa; no nativo, até a página nativa mostrar), no máx. ms */
  whenShown(ms = 1500) { return new Promise((res) => { let ok = false; const f = () => { if (ok) return; ok = true; if (this._shown === f) this._shown = null; res(); }; this._shown = f; setTimeout(f, ms); this.requestRender(); }); },
  onDone(fn, ms = 1500) { this._onDone = fn; setTimeout(() => { if (this._onDone === fn) { this._onDone = null; fn(); } }, ms); },
  markChanged() { if (typeof Spell !== 'undefined') Spell.barCheck(); /* v2.48: apagou ou moveu a palavra das sugestões */
    if (!this.note) return;
    this._chgN = (this._chgN || 0) + 1; /* v1.42.13: invalida caches por página (palavras do wordsOf) */
    this.note.updated = Date.now(); this.saveDebounced(); this.thumbDebounced(); this.ocrDebounced(); this.updateUndoBtns();
  },
  /* v2.40.9: não gravou (banco indisponível, tablet sem espaço): avisa e tenta de novo; antes falhava calado e o traço sumia ao reabrir */
  saveFail(e) { const n = (this._sf = (this._sf || 0) + 1); if (n === 1 || n % 6 === 0) { logError(e, 'salvar nota'); toast('Não consegui salvar a nota agora. Vou tentar de novo; não feche o app.', 5000); } setTimeout(() => { if (this.note) this.saveDebounced(); }, Math.min(30000, 3000 * n)); },
  async saveNow() {
    if (!this.note) return; this.saveDebounced.cancel();
    this.note.view = { ...this.cam }; this.note.title = $('#noteTitle').value.trim() || 'Nota sem título';
    await Store.putNote(this.note);
  },
  /* v2.40.6: nota aberta só para OLHAR um ponto (flashcard, revisão, orientação, resultado da busca): se nada foi escrito, esse lugar não vira o
     "de onde parei" — a nota volta no fim do que está escrito (última página com alguma coisa). Caderno de questões e nota sem escrita: fica como estava. */
  peek() { if (this.note && !this.undoStack.length) this._peek = true; },
  viewNow(prev) {
    if (!this._peek || this.undoStack.length) return { ...this.cam, page: this.currentPageIndex(), at: Date.now() };
    const n = this.note; if (n.mode === 'infinite' || n.tec) return prev || null; let i = n.pages.length - 1, b = 0;
    for (; i >= 0; i--) { b = 0; for (const e of n.pages[i].elements) { const r = elBBox(e); if (r) b = Math.max(b, r.y + r.h); } if (b > 0) break; } if (i < 0 || !this.layout[i]) return prev || null;
    const m = this.barMargins(), z = prev ? prev.z : this.homeZ(), o = this.layout[i];
    return { x: prev ? prev.x : -this.maxW / 2 - m.mL / z, y: Math.max(o.y - 16 / z, o.y + Math.min(b, n.pages[i].h) - (this.H * 0.6) / z), z, page: i, at: Date.now() };
  },
  async saveView() { // posição de leitura salva à parte (não dispara backup no Drive)
    if (!this.note) return; const note = this.note, views = (await DB.get('meta', 'views')) || {}; if (this.note !== note) return;
    const v = this.viewNow(views[note.id]); if (!v) return; views[note.id] = v;
    const keys = Object.keys(views); if (keys.length > 400) keys.sort((a, b) => views[a].at - views[b].at).slice(0, keys.length - 400).forEach((k) => delete views[k]);
    await DB.put('meta', views, 'views');
  },
  async updateThumb() { const n = this.note; if (!n) return; const t = await Pack.thumb(n); if (t) await Store.setThumb(n.id, t); },
  async thumbAfter(note) { try { const a = (Store.heads[note.id] || {}).thumb, t = await Pack.thumb(note); if (!t || t === a) return; await Store.setThumb(note.id, t); if (!this.note) for (const m of document.querySelectorAll('#library img')) if (a && m.src === a) m.src = t; } catch (e) { logError(e, 'fechar: miniatura'); } },

  /* ---------- Layout e câmera ---------- */
  computeLayout() {
    this._layoutVer = (this._layoutVer || 0) + 1;
    const n = this.note;
    if (n.mode === 'infinite') { this.layout = [{ x: 0, y: 0 }]; this.maxW = 0; this.totalH = 0; return; }
    let y = 0, mw = 0;
    const G = pageGap(n); /* v1.84: caderno de questões em rolo contínuo = folhas coladas */
    this.layout = n.pages.map((p) => { const o = { x: -p.w / 2, y }; y += p.h + G; mw = Math.max(mw, p.w); return o; });
    this.totalH = y - G; this.maxW = mw;
  },
  resize(silent) {
    const r = this.stage.getBoundingClientRect(); this.dpr = Math.min(3, devicePixelRatio || 1);
    this.W = r.width; this.H = r.height; this.rect = r;
    this._pw = Math.round(r.width * this.dpr); this._ph = Math.round(r.height * this.dpr); /* v0.58.3: tamanho cheio das telas (as contas usam isto, não o tamanho atual da tela, que pode estar liberada em 1×1) */
    if (!this._mainOff) this.setCv(this.cMain, true); if (!this._liveOff) this.setCv(this.cLive, true); /* v0.25.1: mudar o tamanho (mesmo para o igual) apaga a tela: só quando muda */
    this._mg = null; if (this.placeScroll) this.placeScroll(); /* margens e rolagem rápida medidas de novo só quando a tela muda */
    if (!silent) { this.clampCam(); this.requestRender(); Instruments.redraw(); }
  },
  /* v2.59.0: zoom de sempre = o que encaixa a folha PADRÃO (1000) na tela, seja qual for a folha da nota: a letra sai do mesmo tamanho em todas.
     Com PDF e caderno de questões continua encaixando a página. O botão "Largura" encaixa a folha de verdade (fitWidth). */
  homeZ() { const m = this.barMargins(), n = this.note, own = n && !n.tec && !n.pages.some((p) => p.pdf); return clamp((this.W - m.mL - m.mR) / (own ? 1000 : this.maxW), 0.2, 3); },
  fitHome() { if (this.note.mode === 'infinite') return this.fitWidth(); const m = this.barMargins(), z = this.homeZ(); this.cam = { z, x: -this.maxW / 2 - m.mL / z, y: -16 / z }; this.clampCam(); this.requestRender(); },
  fitWidth() {
    if (this.note.mode === 'infinite') { this.cam = { x: -40, y: -40, z: 1 }; return this.requestRender(); }
    const m = this.barMargins(), z = clamp((this.W - m.mL - m.mR) / this.maxW, 0.2, 3); this.cam.z = z; /* v0.25.1: largura = área entre as barras e a margem */
    this.cam.x = -this.maxW / 2 - m.mL / z; this.cam.y = -16 / z; this.clampCam(); this.requestRender();
  },
  /* v1.4.1: perto do zoom máximo (até 50 pontos de % abaixo dele) o dedo não seleciona nem mexe em tabelas — só rola/zoom */
  tableFingerLock() { return this.cam.z * 100 >= this.zoomLimits()[1] * 100 - 50 - 1e-6; },
  zoomLimits() { // ajustável em Configurações → Zoom (em %)
    const S = Store.settings, inf = this.note && this.note.mode === 'infinite';
    const a = clamp((+S.zoomMin || (inf ? 10 : 20)) / 100, 0.05, 1), b = clamp((+S.zoomMax || 800) / 100, 1.5, 20);
    return [a, b];
  },
  /* v0.25.1 (estilo Notewise): margens laterais da tela = barras de ferramentas + cores à esquerda (se estiverem por cima desta tela) e
     ~12 px à direita. Medidas uma vez (ResizeObserver) e guardando o maior valor visto: trocar de ferramenta não faz a folha pular */
  barMargins() {
    if (this._mg && this._mgW === this.W) return this._mg;
    const x = this.barsOver(this.stage.getBoundingClientRect());
    const mL = Math.max(12, Math.round(Math.max(x + 8, this._mgMax || 0))); this._mgMax = Math.max(this._mgMax || 0, x + 8);
    this._mg = { mL, mR: 12 }; this._mgW = this.W; return this._mg;
  },
  /* quanto as barras da esquerda (ferramentas + cores) entram por cima de uma tela (px a partir da borda esquerda dela) */
  barsOver(st) { let x = 0; for (const id of ['rail', 'subrail']) { const n = document.getElementById(id); if (!n || !n.offsetWidth || getComputedStyle(n).display === 'none') continue; const r = n.getBoundingClientRect(); if (r.right > st.left && r.left < st.left + 40 + (r.width || 0) * 2) x = Math.max(x, r.right - st.left); } return x; },
  /* v2.6.7: borda esquerda livre para barras flutuantes (selBar/cropBar): à direita do rail/subrail visíveis agora */
  barsLeft() { const st = this.stage.getBoundingClientRect(), x = this.barsOver(st); return Math.max(6, x + 8); },
  resetMargins() { this._mg = null; this._mgMax = 0; },
  /* a folha (na largura atual) cabe entre as margens? então a rolagem lateral trava */
  /* v0.33: tela infinita → volta ao ponto de partida (origem no canto de cima, como ao criar a nota), animando e mantendo o zoom */
  goHome() {
    if (!this.note || this.note.mode !== 'infinite') return; this.stopInertia && this.stopInertia();
    const z = this.cam.z, from = { x: this.cam.x, y: this.cam.y }, to = { x: -40 / z, y: -40 / z }, t0 = performance.now(), D = 320;
    const step = (now) => { const u = clamp((now - t0) / D, 0, 1), e = 1 - Math.pow(1 - u, 3); this.cam.x = from.x + (to.x - from.x) * e; this.cam.y = from.y + (to.y - from.y) * e; this.requestRender(); if (u < 1) requestAnimationFrame(step); else { this.updateHud(); this.viewDebounced && this.viewDebounced(); } };
    requestAnimationFrame(step);
  },
  hScrollable() { if (!this.note || this.note.mode === 'infinite') return true; const m = this.barMargins(); return this.maxW * this.cam.z > this.W - m.mL - m.mR + 0.5; },
  clampCam() {
    const [a, b] = this.zoomLimits(); const c = this.cam; c.z = clamp(c.z, a, b);
    if (this.note.mode === 'infinite') return;
    const vw = this.W / c.z, L = -this.maxW / 2, R = this.maxW / 2, m = this.barMargins(), pw = this.maxW * c.z;
    /* v0.25.1: folha mais larga que a área entre as margens → rola para os lados até a borda encostar na margem (sem folga).
       Mais estreita → rolagem lateral travada: a folha encosta nas barras e, tirando mais zoom, vai para o meio da tela aos poucos */
    /* v2.34: com a folha da esquerda por cima (NavPane.goRect), a página pode chegar para o lado para o trecho aparecer */
    if (this.paneL) c.x = clamp(c.x, L - (this.paneL + 16) / c.z, pw > this.W - m.mL - m.mR ? R + m.mR / c.z - vw : L - Math.max(m.mL, (this.W - pw) / 2) / c.z);
    else if (pw > this.W - m.mL - m.mR) c.x = clamp(c.x, L - m.mL / c.z, R + m.mR / c.z - vw);
    else { const left = Math.max(m.mL, (this.W - pw) / 2); c.x = L - left / c.z; }
    c.y = clamp(c.y, this.camMinY(), this.camMaxY());
  },
  /* fim da rolagem: o fim da última página fica um pouco acima da borda de baixo da tela (daí em diante é "puxar para adicionar") */
  camMinY() { return -60 / this.cam.z; }, // topo: só um pouquinho acima da 1ª página
  /* v2.23.1: a última página pode subir até o meio da tela (pedido do usuário; antes até a altura do botão do dedo, v1.76 `endRoom`) */
  camMaxBase() { const z = this.cam.z, vh = this.H / z; return Math.max(this.camMinY(), this.totalH - vh + Math.max(220, this.H * 0.5) / z); },
  camMaxY() { return this.camMaxBase() + (this.pull || 0) * 0.9 / this.cam.z; }, // ao puxar, a folha sobe um pouco (efeito elástico)
  /* ---------- puxar para adicionar página (como no Notewise) ---------- */
  PULL_MAX: 200, PULL_ADD: 110, /* v2.23.1: como no Notewise (vídeo do usuário): ~160 px de puxada, a folha acompanha mais o dedo (antes 260/190, ~340 px) */
  setPull(px) {
    px = this.note && this.note.mode !== 'infinite' && !this.readOnly ? Math.max(0, px) : 0;
    const eased = px ? this.PULL_MAX * (1 - Math.exp(-px / this.PULL_MAX)) : 0; // resistência elástica
    const was = this.pull || 0; this.pull = eased;
    let h = $('#pullHint');
    if (!eased) { if (h) h.classList.remove('on', 'ready'); return; }
    if (!h) { h = el('div', { id: 'pullHint', class: 'pull-hint' }, el('div', { class: 'ph-ring' }, el('span', { html: icon('addPage') })), el('div', { class: 'ph-txt' })); this.stage.append(h); }
    const ready = eased >= this.PULL_ADD;
    h.classList.add('on'); h.classList.toggle('ready', ready);
    h.style.setProperty('--p', Math.min(1, eased / this.PULL_ADD));
    h.querySelector('.ph-txt').textContent = ready ? 'Solte para adicionar uma página' : 'Puxe para adicionar uma página';
    if (ready && was < this.PULL_ADD && navigator.vibrate) navigator.vibrate(10);
  },
  placePull() { const h = $('#pullHint'); if (!h || !this.pull) return; const y = this.toScreen(0, this.totalH).y; h.style.top = Math.min(this.H - 120, y + 14) + 'px'; },
  releasePull() {
    const ready = (this.pull || 0) >= this.PULL_ADD; this.setPull(0);
    if (!ready) return;
    const last = this.note.pages.length - 1; this.addPage(last); toast(`Página ${last + 2} adicionada`, 1200);
  },
  toWorld(sx, sy) { return { x: this.cam.x + sx / this.cam.z, y: this.cam.y + sy / this.cam.z }; },
  toScreen(wx, wy) { return { x: (wx - this.cam.x) * this.cam.z, y: (wy - this.cam.y) * this.cam.z }; },
  pageIndexAt(wx, wy, loose = false) {
    if (this.note.mode === 'infinite') return 0;
    const pages = this.note.pages;
    for (let i = 0; i < pages.length; i++) { const o = this.layout[i], p = pages[i]; if (wx >= o.x && wx <= o.x + p.w && wy >= o.y && wy <= o.y + p.h) return i; }
    if (!loose) return -1;
    let best = 0, bd = Infinity;
    for (let i = 0; i < pages.length; i++) { const o = this.layout[i], p = pages[i]; const d = wy < o.y ? o.y - wy : wy > o.y + p.h ? wy - o.y - p.h : 0; if (d < bd) { bd = d; best = i; } }
    return best;
  },
  currentPageIndex() { const w = this.toWorld(this.W / 2, this.H / 2); return this.pageIndexAt(w.x, w.y, true); },
  pageById(id) { return this.note.pages.find((p) => p.id === id); },
  pageIdx(page) { return this.note.pages.indexOf(page); },
  local(pi, wx, wy) { const o = this.layout[pi]; return { x: wx - o.x, y: wy - o.y }; },
  pageTf(ctx, pi) { const o = this.layout[pi], z = this.cam.z, d = this.dpr; ctx.setTransform(d * z, 0, 0, d * z, d * (o.x - this.cam.x) * z, d * (o.y - this.cam.y) * z); },

  /* ---------- Desenho ---------- */
  requestRender() { if (this.needs) return; this.needs = true; requestAnimationFrame(() => { this.needs = false; this.safeDraw(); }); },
  safeDraw() { // um erro no desenho não pode congelar a tela: registra, volta ao desenho direto e tenta de novo
    try { this.draw(); this._drawErr = 0; }
    catch (e) {
      logError(e, 'desenho'); this._drawErr = (this._drawErr || 0) + 1;
      try { this.ctx.reset ? this.ctx.reset() : this.ctx.setTransform(1, 0, 0, 1, 0, 0); } catch (_) {}
      this.resetTiles(); if (this._drawErr >= 2) this.noTiles = true;
      if (this._drawErr < 4) setTimeout(() => this.requestRender(), 50);
    }
  },
  /* v2.42.0: enquanto a seleção é movida ou redimensionada, o resto da página fica numa imagem pronta (antes a página inteira era redesenhada a cada
     quadro: numa página com milhares de traços o arrasto engasgava). Refeita se a câmera, a tela, o que está sendo mexido ou uma imagem/PDF que acabou de carregar mudar */
  backdrop(page, i, skip, lv, paint) {
    const M = this.cMain, c = this.cam, key = `${page.id}|${c.x}|${c.y}|${c.z}|${M.width}x${M.height}|${skip.size}|${this._chgN || 0}|${this._pdfEpoch || 0}|${this.imgEpoch || 0}|${Fonts.ver}`, B = this._bk || (this._bk = new Map()); let b = B.get(page.id);
    if (b && b.key === key && b.a === this.action) return b.cv; const cv = (b && b.cv) || document.createElement('canvas'); if (cv.width !== M.width || cv.height !== M.height) { cv.width = M.width; cv.height = M.height; }
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); this.pageTf(x, i); x.save(); x.beginPath(); x.rect(0, 0, page.w, page.h); x.clip(); paint(x); x.restore(); B.set(page.id, { key, a: this.action, cv }); return cv;
  },
  dropBackdrop() { if (!this._bk) return; for (const b of this._bk.values()) b.cv.width = b.cv.height = 1; this._bk = null; },
  draw() {
    if (!this.note) return;
    const ctx = this.ctx, z = this.cam.z, d = this.dpr, note = this.note, inf = note.mode === 'infinite';
    const vis = { x: this.cam.x, y: this.cam.y, w: this.W / z, h: this.H / z };
    const skip = new Set(); if (this.editingId) skip.add(this.editingId);
    const selActive = this.sel && this.selTf; if (this._bk && !this.action) this.dropBackdrop(); if (selActive) for (const id of this.sel.ids) skip.add(id);
    if (this.crop) skip.add(this.crop.id); // recorte na página: a imagem é desenhada por cima, inteira
    const att = selActive && this.action && this.action.attached && (!this.selTf.free || this.action.inkScale) ? this.action.attached : null; /* v1.8: post-it com "escrita junto" */ if (att) for (const id of att) skip.add(id);
    const pv = this.tPreview; if (pv) { for (const id of pv.map.keys()) skip.add(id); for (const x of pv.removed) skip.add(x.id); }
    // zoom em andamento: usa os blocos já prontos (esticados) e redesenha nítido quando o zoom para
    const now = performance.now(); this.frameNo = (this.frameNo || 0) + 1;
    if (this._prevZ !== undefined && this._prevZ !== z) { this._zoomAt = now; clearTimeout(this._zT); this._zT = setTimeout(() => this.requestRender(), 150); }
    this._prevZ = z;
    const st = { t0: now, rendered: 0, zooming: now - (this._zoomAt || 0) < 120 }; let allDone = true;
    // v0.13: com a camada de composição, os blocos ficam na tela e só a "folha" se move; esta tela de cima só desenha o que está sendo mexido
    const dom = this.domMode(); let skipPages = null;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (dom) {
      skipPages = new Set(); if (skip.size) for (const p of note.pages) if (p.elements.some((e) => skip.has(e.id))) skipPages.add(p.id);
      const mh = this._mvHold; if (mh && ((this.action && this.action.kind === 'draw') || now - mh.t > 1500)) this._mvHold = null; else if (mh) for (const id of mh.pids) skipPages.add(id); /* v2.28.3: seleção solta, Android ainda sem a página nova */
      allDone = this.drawDom(vis, st, skipPages); if (allDone && Spell._land) Spell.landed(); /* v2.104.3 */
      /* a camada de cima só sai quando os blocos novos estão NA TELA do Android (fence), não só enviados */
      if (mh && this._mvHold && allDone) { if (!mh.f) { mh.f = 1; const go = () => { if (this._mvHold === mh) { this._mvHold = null; this.requestRender(); } }; if (typeof NatPage !== 'undefined' && NatPage.on()) NatPage.fence().then(go, go); else requestAnimationFrame(go); } } else if (this._mvHold && !this._mvHold.f) setTimeout(() => this.requestRender(), 30);
      const needOv = skipPages.size || this.sel || (this.gesture && this.gesture.tp) || this.msel || this.flash || this.guides || pv || this._tg || (typeof Spell !== 'undefined' && Spell.need()); /* v2.15: ondinha do corretor / completar palavra */
      this._wantMain = !!(needOv || this.crop || this.textEl || this.action); if (this._wantMain) this.mainOn(); /* v0.58.3: a liberação é agendada no fim do draw */
      if (needOv || this._ovDirty) ctx.clearRect(0, 0, this.cMain.width, this.cMain.height);
      this._ovDirty = !!needOv;
    } else { this._wantMain = true; this.mainOn(); this._ovDirty = true; if (this.world) this.world.style.display = 'none'; ctx.fillStyle = this.desk; ctx.fillRect(0, 0, this.cMain.width, this.cMain.height); }
    let moveLater = -1;
    note.pages.forEach((page, i) => {
      if (dom && !skipPages.has(page.id)) return;
      const o = this.layout[i];
      const pr = inf ? vis : { x: o.x, y: o.y, w: page.w, h: page.h };
      if (!inf && !rectsHit(pr, vis)) return;
      this.pageTf(ctx, i); ctx.save();
      let lv = { x: vis.x - o.x, y: vis.y - o.y, w: vis.w, h: vis.h };
      if (!inf) {
        if (!dom) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.18)'; ctx.shadowBlur = 10 * d; ctx.shadowOffsetY = 2 * d; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, page.w, page.h); ctx.restore(); }
        ctx.beginPath(); ctx.rect(0, 0, page.w, page.h); ctx.clip();
        const x1 = Math.max(0, lv.x), y1 = Math.max(0, lv.y); lv = { x: x1, y: y1, w: Math.min(page.w, lv.x + lv.w) - x1, h: Math.min(page.h, lv.y + lv.h) - y1 };
      }
      const direct = dom || this.noTiles || (skip.size && page.elements.some((e) => skip.has(e.id))); // item sendo movido/editado nesta página: desenho direto
      if (direct) { /* v1.87: a linha não some ao mover */
        const paint = (c) => { drawPageContent(c, note, page, lv, z, { dpr: d, skip, natPdf: this.natPdfOn() }); drawPageSep(c, note, page, i, z * d); };
        if ((selActive || pv) && this.action && !inf) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.backdrop(page, i, skip, lv, paint), 0, 0); ctx.restore(); } else paint(ctx);
      }
      else if (!this.drawPageTiled(ctx, page, i, o, vis, st)) allDone = false;
      if (this.textEl && this.textCtx && this.textCtx.page === page && this.textCtx.el.sticky) { const te = this.textCtx.el, h = layoutText(te).h; drawElement(ctx, { ...te, text: '', spans: undefined, minH: Math.max(te.minH || te.w, h) }); } // post-it em edição
      /* v0.58: só MOVER (sem girar/escalar/editar pontos) — desenha por último e sem o recorte da página, para o item aparecer ao passar para a página vizinha */
      const plainMove = selActive && this.sel.pageId === page.id && !this.selTf.free && !this.selTf.node && this.selTf.rot == null && this.selTf.sx === 1 && this.selTf.sy === 1 && this.note.mode !== 'infinite';
      if (plainMove) moveLater = i;
      else if (selActive && this.sel.pageId === page.id) {
        const t = this.selTf;
        if (t.free) { for (const e of page.elements) if (this.sel.ids.has(e.id) || (att && att.has(e.id))) drawElement(ctx, t.node || transformEl(e, t)); }
        else {
          if (t.rot != null) { ctx.translate(t.cx, t.cy); ctx.rotate(t.rot); ctx.translate(-t.cx, -t.cy); }
          else { ctx.translate(t.ox + t.dx, t.oy + t.dy); ctx.scale(t.sx, t.sy); ctx.translate(-t.ox, -t.oy); }
          for (const e of page.elements) if (this.sel.ids.has(e.id) || (att && att.has(e.id))) drawElement(ctx, e);
        }
      }
      if (pv && this.sel && this.sel.pageId === page.id) { // prévia da tabela (linha/coluna redimensionada, escrita acompanhando)
        for (const e of page.elements) { const n = pv.map.get(e.id); if (n) drawElement(ctx, n); }
      }
      ctx.restore();
      if (this.crop && this.crop.pageId === page.id) { this.pageTf(ctx, i); this.drawCropImage(ctx); }
    });
    if (moveLater >= 0 && this.selTf) { /* v0.58: itens sendo movidos por cima de todas as páginas (podem passar para outra) */
      const page = note.pages[moveLater], t = this.selTf; this.pageTf(ctx, moveLater); ctx.save(); ctx.translate(t.dx, t.dy);
      for (const e of page.elements) if (this.sel.ids.has(e.id) || (att && att.has(e.id))) drawElement(ctx, e);
      ctx.restore();
    }
    /* v0.23: a tinta ao vivo (tela rápida ou camada de prévia) só some quando os blocos já mostram o traço inteiro — antes sumia um quadro antes (ou vários, se a área precisava ser redesenhada) e a tela piscava */
    const drawing = this.action && this.action.kind === 'draw';
    if (!drawing && (this._inkHide || this._liveClear || this._natPend) && (allDone || performance.now() - (this._liveT || 0) > 600)) {
      if (this._natPend) { const ids = this._natPend; this._natPend = null; const t0 = performance.now(), go = () => { if (typeof NatPage !== 'undefined' && NatPage.on() && NatPage._sq.length && performance.now() - t0 < 1500) return requestAnimationFrame(go); Native.inkClear(ids); }; requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(go, 70))); /* v1.46.15: no desenho nativo, espera a fila de envio dos blocos esvaziar */ } /* v1.0.4: o WebView leva alguns quadros para mostrar os blocos na tela — tirar a tinta nativa na hora deixava um quadro sem o traço (piscava) */
      if (this._inkHide) { this._inkHide = false; this.inkHide(); }
      if (this._liveClear) { this._liveClear = false;
        if (typeof NatPage !== 'undefined' && NatPage.on()) { const tok = this._lcTok = (this._lcTok || 0) + 1; NatPage.fence().then(() => { if (this._lcTok !== tok || !this.note || (this.action && this.action.kind === 'draw')) return; this.clearLive(); }); } /* v1.46.16: no desenho nativo, a prévia (degradê, marca-texto, etc.) só sai depois que a camada nativa já mostra o traço */
        else this.clearLive(); }
    }
    this.idleCanvases(this._wantMain); /* v0.58.3: agenda liberar as telas paradas (depois de limpar a prévia do traço) */
    this.drawSelection(); if (this.msel) this.drawMsel(ctx); this.drawFlash(ctx); if (typeof Spell !== 'undefined') Spell.draw(ctx); Topics.draw(ctx); this.drawGuides(); if (this._tg) this.drawTgHi(ctx); this.updateHud(); this.positionText(); this.placePull(); this.updateScroll();
    if (!allDone && !st.zooming) this.requestRender(); // ainda há blocos a desenhar: continua no próximo quadro
    this._drawnCam = { ...this.cam }; this._drawnComplete = allDone && !st.zooming;
    if (st.rendered && !this.inkOn) this._inkKey = null; /* blocos novos: o fundo da tela rápida precisa ser refeito */
    if (this._onDone && allDone && !st.zooming) { const f = this._onDone; this._onDone = null; setTimeout(f, 30); }
    if (this._shown && allDone && !st.zooming && this._pdfWait) setTimeout(() => this.requestRender(), 40); /* v2.19: esperando o PDF (nativo ou pdf.js): confere de novo */
    if (this._shown && allDone && !st.zooming && !this._pdfWait) { const f = this._shown; this._shown = null; (typeof NatPage !== 'undefined' && NatPage.on() ? NatPage.fence() : Promise.resolve()).then(() => setTimeout(f, 16), f); } /* v2.18.5: primeira tela pronta (com o PDF) */
    this.evictTiles(); if (allDone && !st.zooming) { this.schedulePrefetch(); if (this.lowLat) this.inkPrepLater(); }
    if (this._lastCam !== `${this.cam.x}|${this.cam.y}|${this.cam.z}`) { this._lastCam = `${this.cam.x}|${this.cam.y}|${this.cam.z}`; this.viewDebounced(); }
  },
  /* v0.39.1: arrastar a seleção só conta como TOQUE se quase não mexeu (< 1,2 px) ou se foi rápido (< 200 ms) e curto (< 4 px).
     Ajuste fino e lento (1–3 px, para quem escreve pequeno) fica gravado — antes < 3,5 px sempre voltava ao lugar */
  isTapMove(a, md) { const dt = performance.now() - (a.t0 || 0); return md < 1.2 || (md < 4 && dt < 200); },
  selTextOne() { const E = this.selElements(); return E.length === 1 && E[0].type === 'text' && !E[0].sticky && !E[0].rot; },
  selElements() { if (!this.sel) return []; const p = this.pageById(this.sel.pageId); return p ? p.elements.filter((e) => this.sel.ids.has(e.id)) : []; },
  selScreenBox() {
    const els = this.selElements(); if (!els.length) return null;
    const t = this.selTf, one = els.length === 1 && els[0].type === 'text'; let b = t && t.box ? t.box : t && t.node ? elBBox(t.node) : one && t && t.free ? elBBox(transformEl(els[0], t)) : bboxUnion(els); const pi = this.pageIdx(this.pageById(this.sel.pageId)), o = this.layout[pi]; if (!b || !o) return null;
    if (this.tPreview && !t) b = bboxUnion(els.map((e) => this.tPreview.map.get(e.id) || e)); /* v2.66: puxando linha ou coluna da tabela, a moldura tracejada acompanha a prévia (ficava no tamanho antigo até soltar) */
    if (this._selAn && !t) { const A = this._selAn, q = (performance.now() - A.t) / 170; if (q >= 1 || A.id !== els[0].id) this._selAn = null; else { const f = 1 - (1 - q) ** 3, m = (k) => A.b[k] + (b[k] - A.b[k]) * f; b = { x: m('x'), y: m('y'), w: m('w'), h: m('h') }; this.requestRender(); } } /* v2.42.0: soltou a alça do texto: a moldura termina abraçando a escrita */
    let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
    if (t && t.rot == null && !t.box && !(one && t.free)) { const f = (x, y) => [t.ox + (x - t.ox) * t.sx + t.dx, t.oy + (y - t.oy) * t.sy + t.dy]; [x1, y1] = f(x1, y1); [x2, y2] = f(x2, y2); }
    const a = this.toScreen(x1 + o.x, y1 + o.y), c = this.toScreen(x2 + o.x, y2 + o.y);
    return { x: a.x - 6, y: a.y - 6, w: c.x - a.x + 12, h: c.y - a.y + 12, local: b };
  },
  /* v1.42.11: halo leve só na seleção de palavras com o dedo (`_wordSelRef`): um único caminho com todos os traços, sem sombra,
     roxo translúcido um pouco mais largo que a tinta. Não desenha durante gesto (rolar/zoom) nem acima de 400 traços. */
  drawSelGlow() {
    if (!this._wordSelRef || this.sel !== this._wordSelRef || (this.gesture && !this.gesture.wsel)) return;
    const page = this.pageById(this.sel.pageId); if (!page) return; const pi = this.pageIdx(page); if (pi < 0 || !this.layout[pi]) return;
    const els = page.elements.filter((e) => this.sel.ids.has(e.id) && e.type === 'stroke' && e.pts && !e.rot), shs = typeof Fades !== 'undefined' ? page.elements.filter((e) => this.sel.ids.has(e.id) && e.type === 'shape' && !e.rot) : []; if ((!els.length && !shs.length) || els.length > 400) return;
    const ctx = this.ctx, z = this.cam.z, path = new Path2D(); let w = 0, tot = 0; for (const e of els) tot += e.pts.length / 3; const st = Math.max(1, Math.ceil(tot / 5000));
    for (const e of els) { const P = e.pts, n = P.length / 3; w = Math.max(w, e.width || 2); path.moveTo(P[0], P[1]); for (let k = st; k < n; k += st) path.lineTo(P[k * 3], P[k * 3 + 1]); if (n > 1) path.lineTo(P[(n - 1) * 3], P[(n - 1) * 3 + 1]); else path.lineTo(P[0] + 0.01, P[1]); }
    for (const e of shs.slice(0, 60)) { const q = Fades.shapeOutline(e); if (!q || !q.length) continue; w = Math.max(w, e.width || 2); path.moveTo(q[0][0], q[0][1]); for (let k = 1; k < q.length; k++) path.lineTo(q[k][0], q[k][1]); }
    ctx.save(); this.pageTf(ctx, pi); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = UI_ACCA(.2); ctx.lineWidth = w + 7 / z; ctx.stroke(path); ctx.restore();
  },
  drawSelection() {
    const bar = $('#selBar'), pad = $('#selPad'); if (pad) pad.classList.add('hidden');
    if (this.crop) { bar.classList.add('hidden'); this.drawCropUI(); return; }
    if (!this.sel) { bar.classList.add('hidden'); return; }
    const box = this.selScreenBox();
    if (!box) { this.sel = null; bar.classList.add('hidden'); return; }
    const ctx = this.ctx, d = this.dpr; ctx.setTransform(d, 0, 0, d, 0, 0);
    if (this.selLocked()) { // seleção bloqueada: só a moldura e um cadeado
      ctx.save(); ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.strokeRect(box.x, box.y, box.w, box.h); ctx.setLineDash([]);
      ctx.fillStyle = '#6b7280'; ctx.beginPath(); ctx.roundRect(box.x + box.w - 22, box.y - 26, 22, 20, 6); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.strokeRect(box.x + box.w - 16, box.y - 18, 10, 7); ctx.beginPath(); ctx.arc(box.x + box.w - 11, box.y - 19, 3, Math.PI, 0); ctx.stroke(); ctx.restore();
    } else if (this.vEditEl()) { this.drawVEdit(box); } else if (this.tableCells()) { /* v0.39: modo células da tabela — sem alças, moldura verde-azulada */
      ctx.save(); ctx.strokeStyle = '#0d9488'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.strokeRect(box.x, box.y, box.w, box.h); ctx.setLineDash([]); ctx.restore();
      if (!this.selTf && !this.tPreview) this.drawTableOverlay(box);
    } else {
    if (!this.selTf) this.drawSelGlow(); /* v1.42.11: halo leve, só na seleção de palavras */
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.save(); ctx.strokeStyle = UI_ACC; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.strokeRect(box.x, box.y, box.w, box.h); ctx.setLineDash([]);
    for (const [h, x, y] of this.selHandles(box)) { /* v0.22: alças em todos os cantos e lados */
      /* v0.26.1: alças menores (a área de toque continua a mesma) */
      ctx.fillStyle = '#fff'; ctx.beginPath(); if (h.length === 2) ctx.arc(x, y, 5.5, 0, Math.PI * 2); else if (h !== 's' && h !== 'n' && this.selTextOne()) ctx.roundRect(x - 3, y - (box.h > 46 ? 9 : 6), 6, box.h > 46 ? 18 : 12, 3); else ctx.roundRect(x - 4, y - 4, 8, 8, 2); ctx.fill(); ctx.stroke();
      if (h === 'se') { ctx.fillStyle = UI_ACC; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
    }
    const rx = box.x + box.w / 2, ry = box.y - 34; // alça de rotação
    ctx.beginPath(); ctx.moveTo(rx, box.y); ctx.lineTo(rx, ry + 8); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rx, ry, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(rx, ry, 3.5, -Math.PI * 0.9, Math.PI * 0.4); ctx.stroke();
    if (this.ratioLabel) { ctx.fillStyle = UI_ACC; ctx.font = '600 12px system-ui'; ctx.textAlign = 'right'; ctx.fillText(this.ratioLabel, box.x + box.w - 14, box.y + box.h + 22); }
    if (this.selTf && this.selTf.rot != null) { ctx.fillStyle = UI_ACC; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText(Math.round(this.selTf.rot * 180 / Math.PI) + '°', rx, ry - 18); }
    ctx.restore();
    }
    if (this._mvBar && this.selTf) return; /* v2.104.0: puxando o botão Mover, a barra fica parada embaixo do dedo */
    if (this.selTf || this.tPreview) { bar.classList.add('hidden'); return; } /* v1.78: as setinhas também somem enquanto move */
    const bn = this.selKey(); /* v2.42.0: outro item sozinho também refaz a barra (antes só quando a quantidade mudava) */
    if (bar.classList.contains('hidden') || bar.dataset.n !== bn) { try { UI.buildSelBar(); } catch (err) { logError(err, 'barra da seleção'); this.tsel = null; } } /* v2.7.1: erro na barra não apaga mais o desenho da nota */
    bar.classList.remove('hidden'); bar.dataset.n = bn; { const num = bar.querySelector('.sb-num'); if (num) { const e = this.selElements()[0]; if (e && e.type === 'text') { const v = fmtW(e.size); if (num.textContent !== v) num.textContent = v; } } }
    const named = bar.classList.contains('named'), lo = this.barsLeft(); bar.style.maxWidth = named ? Math.max(220, this.W - lo - 6) + 'px' : ''; /* v2.58: barra da tabela cabe na tela (o resto rola) e não fica sob os botões de cima */
    const bw = bar.offsetWidth, bh = bar.offsetHeight, tl = named && !$('#editor').matches('.immersive,.writing') ? $('#editor .ch-topleft') : null;
    const pin = $('#tqPin:not(.out)'), top = pin ? pin.offsetTop + pin.offsetHeight + 6 : tl && tl.offsetHeight ? tl.offsetTop + tl.offsetHeight + 6 : 6; /* v2.48.1: nunca por baixo do enunciado preso */
    let y = box.y - bh - (named ? 48 : 52); if (y < top) y = box.y + box.h + (named ? 28 : 16); if (y + bh > this.H - 6) y = clamp(box.y + 10, top, Math.max(top, this.H - bh - 6));
    bar.style.left = Math.max(lo, Math.min(box.x + box.w / 2 - bw / 2, this.W - bw - 6)) + 'px'; bar.style.top = y + 'px'; /* v2.6.7: nunca por baixo das barras da esquerda */
    if (pad && this.selFull() && !this.readOnly && !this.selLocked() && !this.vEditEl() && !this.tableCells()) this.placePad(pad, box, { x: parseFloat(bar.style.left), y, w: bw, h: bh });
  },
  /* v1.78: setinhas (cruz) embaixo da seleção; sem espaço, à direita, à esquerda ou em cima — sem cobrir a barra da seleção */
  placePad(pad, box, sb) {
    if (!pad._on) { pad._on = 1; pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const [ix, iy] = b.dataset.d.split(',').map(Number); this.nudgeSel(ix, iy); }); }
    pad.classList.remove('hidden'); const pw = pad.offsetWidth, ph = pad.offsetHeight, W = this.W, H = this.H, g = 12;
    const over = (x, y) => x < sb.x + sb.w && x + pw > sb.x && y < sb.y + sb.h && y + ph > sb.y;
    const cx = box.x + box.w / 2 - pw / 2, cy = box.y + box.h / 2 - ph / 2;
    const opts = [[cx, box.y + box.h + g], [box.x + box.w + g, cy], [box.x - pw - g, cy], [cx, box.y - ph - g - 34]];
    let pos = opts.find(([x, y]) => x >= this.barsLeft() && y >= 6 && x + pw <= W - 6 && y + ph <= H - 6 && !over(x, y));
    if (!pos) pos = [clamp(opts[0][0], 6, W - pw - 6), clamp(opts[0][1], 6, H - ph - 6)];
    pad.style.left = pos[0] + 'px'; pad.style.top = pos[1] + 'px';
  },
  updateHud() { // só mexe na tela quando o texto muda (a cada quadro isso custava um recálculo de layout)
    const ci = this.currentPageIndex(), pg = this.note.pages[ci], key = `${Math.round(this.cam.z * 100)}|${ci}|${this.note.pages.length}|${this.note.mode}|${!!(pg && pg.bookmark)}`;
    if (key === this._hudKey) return;
    /* v0.24.1: na pinça o zoom muda a cada quadro; reescrever o "157%" a cada quadro redesenhava a barra de cima o tempo todo (piscava no Android) */
    if (this.gesture && this._hudKey && performance.now() - (this._hudT || 0) < 120) { clearTimeout(this._hudTO); this._hudTO = setTimeout(() => this.updateHud(), 130); return; }
    this._hudKey = key; this._hudT = performance.now(); if (typeof AdvBtn !== 'undefined') AdvBtn.sync(); /* v1.84 */
    $('#hudZoom').textContent = Math.round(this.cam.z * 100) + '%';
    const hp = $('#hudPage');
    if (this.note.mode === 'infinite') hp.classList.add('hidden');
    else { hp.classList.remove('hidden'); hp.textContent = `${ci + 1} / ${this.note.pages.length}`; }
    const bm = $('#btnBookmark'); if (bm) bm.classList.toggle('soft-on', !!(pg && pg.bookmark));
    if (typeof SplitView !== 'undefined' && SplitView.shown) SplitView.hud();
  },
  clearLive() { const c = this.lctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cLive.width, this.cLive.height); },
  /* v0.58.3: as duas telas de tela cheia (cMain = seleção/guias/destaques por cima dos blocos; cLive = traço ao vivo, laço, prévia de forma)
     ocupam ~26 MB cada no Pad 7. Paradas, vão para 1×1 (cMain depois de 1,5 s sem nada por cima; cLive depois de 2 s sem traço) e voltam
     na hora em que forem usadas (cLive já quando a caneta chega perto da tela). */
  setCv(c, on) { const w = on ? this._pw || 1 : 1, h = on ? this._ph || 1 : 1; if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; },
  liveOn() { clearTimeout(this._liveIdleT); this._liveIdleT = null; if (this._liveOff) { this._liveOff = false; this.setCv(this.cLive, true); } },
  mainOn() { clearTimeout(this._mainT); this._mainT = null; if (this._mainOff) { this._mainOff = false; this.setCv(this.cMain, true); } },
  idleCanvases(wantMain) {
    if (wantMain) this.mainOn();
    else if (!this._mainOff && !this._mainT) this._mainT = setTimeout(() => { this._mainT = null; if (this.note && this.domMode() && !this.sel && !this.flash && !this.guides && !this.crop && !this.textEl && !this.tPreview && !this.action) { this._mainOff = true; this.setCv(this.cMain, false); } }, 1500);
    if (!this.action && !this._liveClear && !this._inkHide && !this._liveOff && !this._liveIdleT) this._liveIdleT = setTimeout(() => { this._liveIdleT = null; if (this.note && !this.action && !this._liveClear && !this._inkHide) { this._liveOff = true; this.setCv(this.cLive, false); } }, 2000);
  },

  /* ---------- Histórico (desfazer/refazer) ---------- */
  opBegin() { if (!this.curOp) this.curOp = { changes: [] }; },
  recAdd(page, el, i = page.elements.length) { this.opBegin(); page.elements.splice(i, 0, el); this.curOp.changes.push({ p: page.id, k: 'add', el, i }); },
  recRemove(page, el) { const i = page.elements.indexOf(el); if (i < 0) return; this.opBegin(); page.elements.splice(i, 1); this.curOp.changes.push({ p: page.id, k: 'rem', el, i }); },
  recReplace(page, old, el) { const i = page.elements.indexOf(old); if (i < 0) return; this.opBegin(); page.elements[i] = el; this.curOp.changes.push({ p: page.id, k: 'rep', old, el, i }); },
  /* mudanças de modelo de página entram no desfazer/refazer */
  tplSnap() { return { nt: clone(this.note.template), pages: this.note.pages.map((p) => [p.id, clone(p.template || null)]) }; },
  tplApply(s) { this.note.template = clone(s.nt); for (const [id, t] of s.pages) { const p = this.pageById(id); if (p) p.template = clone(t); } },
  recTemplate(fn) { const a = this.tplSnap(); fn(); const b = this.tplSnap(); if (JSON.stringify(a) === JSON.stringify(b)) return; this.opBegin(); this.curOp.changes.push({ k: 'tpl', a, b }); this.opCommit(); },
  /* v0.19: adicionar, excluir, duplicar e mudar a ordem das páginas também entra no desfazer/refazer.
     Guarda a lista de páginas antes e depois (as próprias páginas, não cópias: o resto do histórico continua apontando para elas). */
  recPages(fn) {
    const a = this.note.pages.slice(), r = fn(), b = this.note.pages.slice();
    if (a.length === b.length && a.every((p, i) => p === b[i])) return r;
    this.opBegin(); this.curOp.changes.push({ k: 'pages', a, b }); this.opCommit(); this.computeLayout(); this.clampCam();
    return r;
  },
  opCommit() {
    const op = this.curOp; this.curOp = null; if (op) op.t = performance.now();
    if (op && op.changes.length) { this.undoStack.push(op); if (this.undoStack.length > 300) this.undoStack.shift(); this.redoStack = []; this.markChanged(); }
    this.requestRender();
  },
  undo() {
    if (this.crop) return this.cancelCrop(); // desfazer durante o recorte: só cancela o recorte
    this.commitText(); const op = this.undoStack.pop(); if (!op) return; let pg = false;
    if (op.grow) for (const k of op.grow.k) this._ng.set(k, op.grow.id); else for (const [k, id] of this._ng) if (op.changes.some((c) => c.k === 'add' && c.el.id === id)) this._ng.delete(k); /* v2.66: desfez o crescimento da tabela → não cresce de novo ali */
    for (let j = op.changes.length - 1; j >= 0; j--) {
      const c = op.changes[j]; if (c.k === 'tpl') { this.tplApply(c.a); continue; } if (c.k === 'size') { Sheet.put(c.a); continue; }
      if (c.k === 'pages') { this.note.pages = c.a.slice(); pg = true; continue; }
      const page = this.pageById(c.p); if (!page) continue; const els = page.elements;
      if (c.k === 'add') { const i = els.findIndex((e) => e.id === c.el.id); if (i >= 0) els.splice(i, 1); }
      else if (c.k === 'rem') els.splice(Math.min(c.i, els.length), 0, c.el);
      else { const i = els.findIndex((e) => e.id === c.el.id); if (i >= 0) els[i] = c.old; }
    }
    this.redoStack.push(op); this.sel = null; if (pg) this.pagesUndone(op, true); this.markChanged(); this.requestRender();
  },
  redo() {
    if (this.crop) return;
    const op = this.redoStack.pop(); if (!op) return; let pg = false; if (op.grow) for (const k of op.grow.k) this._ng.delete(k);
    for (const c of op.changes) {
      if (c.k === 'tpl') { this.tplApply(c.b); continue; } if (c.k === 'size') { Sheet.put(c.b); continue; }
      if (c.k === 'pages') { this.note.pages = c.b.slice(); pg = true; continue; }
      const page = this.pageById(c.p); if (!page) continue; const els = page.elements;
      if (c.k === 'add') els.splice(Math.min(c.i, els.length), 0, c.el);
      else if (c.k === 'rem') { const i = els.findIndex((e) => e.id === c.el.id); if (i >= 0) els.splice(i, 1); }
      else { const i = els.findIndex((e) => e.id === c.old.id); if (i >= 0) els[i] = c.el; }
    }
    this.undoStack.push(op); this.sel = null; if (pg) this.pagesUndone(op, false); this.markChanged(); this.requestRender();
  },
  /* depois de desfazer/refazer uma mudança de páginas: refaz o layout e mostra a página que voltou (ou a vizinha da que saiu) */
  pagesUndone(op, undo) {
    const c = op.changes.find((x) => x.k === 'pages'), from = undo ? c.b : c.a, to = undo ? c.a : c.b;
    this.computeLayout(); this.clampCam();
    if (typeof PageManager !== 'undefined' && PageManager.root) PageManager.render();
    if (this.note.mode === 'infinite') return;
    const back = to.findIndex((p) => !from.includes(p)); // página que voltou
    if (back >= 0) { this.goToPage(back); toast(undo ? 'Página restaurada' : 'Página refeita', 1100); return; }
    const gone = from.findIndex((p) => !to.includes(p)); // página que saiu
    if (gone >= 0) { this.goToPage(Math.min(gone, to.length - 1)); toast(undo ? 'Página adicionada foi desfeita' : 'Página excluída de novo', 1100); return; }
  },
  updateUndoBtns() { const u = $('#btnUndo'), r = $('#btnRedo'); if (u) u.disabled = !this.undoStack.length; if (r) r.disabled = !this.redoStack.length; },

  /* ---------- Entrada ---------- */
  pt(e) { return { x: e.clientX - this.rect.left, y: e.clientY - this.rect.top }; },
  touchIds() { return [...this.pointers.entries()].filter(([, p]) => p.type === 'touch' && !p.ignored && !p.drawing).map(([id]) => id); },
  onDown(e) {
    this.lastInput = Date.now();
    if (!this.note || this._closing) return;
    this.rect = this.stage.getBoundingClientRect();
    this.stopInertia(); if (this.flash && this.flash.hold === 'keep' && e.pointerType !== 'touch' && performance.now() - this.flash.t0 > 600) { this.flash = null; this.requestRender(); } /* tocou na página: a marca do PDF sai */
    if (this._eyedrop && !(e.target.closest && e.target.closest('#selBar,#textBar,#hbar'))) { e.preventDefault(); this.eyedropDown(e); return; } // conta-gotas (v0.32: prévia, solta para confirmar)
    this._txDown = { x: e.clientX, y: e.clientY, t: performance.now() }; if (this.textEl && this.txGrab(e)) return; /* v2.42.0: alças da caixa de texto (textbox.js) */
    if (this.textEl && this.textEl.contains(e.target)) { /* caixa de texto aberta: 1 dedo/caneta escreve nela; v0.34.5: 2 dedos (um deles nela) fazem zoom/rolagem */
      if (e.pointerType !== 'touch') return;
      const p = this.pt(e); this.pointers.set(e.pointerId, { ...p, sx: p.x, sy: p.y, type: 'touch', t0: performance.now(), onText: true });
      if (this.touchIds().length >= 2) this.startGesture();
      return;
    }
    if (e.target.closest && e.target.closest('#textBar,#hbar')) return;
    if (e.target.closest && e.target.closest('#selBar,#cropBar,#selPad')) return; // botões da seleção não iniciam novo laço
    if (UI.panelOpen) UI.closePanel();
    try { this.stage.setPointerCapture(e.pointerId); } catch (_) {}
    const p = this.pt(e); const rec = { ...p, sx: p.x, sy: p.y, type: e.pointerType, t0: performance.now() };
    this.pointers.set(e.pointerId, rec);
    if (e.pointerType === 'pen') { this.penDown = true; this.lastPenSeen = performance.now(); if (this.gesture) this.endGesture(); }
    if (this.readOnly && e.pointerType !== 'touch') { rec.type = 'touch'; this.startGesture(); return; } // modo leitura: caneta só navega
    if (e.pointerType === 'pen' && this._hyArm && (e.buttons & 1) && !this.penClickHeld(e)) { const arm = this._hyArm; this._hyArm = null; if ((arm.panel || performance.now() - arm.t < 8000) && !this.readOnly) { rec.ignored = true; if (arm.panel) this.placeQuick(p); else if (arm.kind === 'bullet') this.placeBullet(p); else this.placeHyphen(p); return; } } /* v0.41: hífen (v0.44: ou tópico) armado pelo botão da caneta */
    if (e.pointerType === 'pen' && (!(e.buttons & 1) || this.penClickHeld(e))) { rec.ignored = true; return; } // sem encostar (só botão) ou botão com atalho de clique: não desenha
    if (e.pointerType === 'pen' && typeof Recorte !== 'undefined' && Recorte.arm) { rec.ignored = true; Recorte.put(p); return; } /* v2.98.0: recorte do Leitor escolhido: a caneta diz onde ele entra */
    if (this.crop && this.cropDown(e, p, rec)) return; // recorte na página: alças e moldura
    if (!this.action && !this.gesture && (e.pointerType === 'pen' || !(Store.settings.palmGuard && this.penDown)) && this.tableGripDown(p)) { rec.ignored = true; return; } /* v2.6: botãozinho do canto da tabela */
    if (e.pointerType === 'touch') {
      const tr = this.action && ['move', 'scale', 'rotate', 'vnode'].includes(this.action.kind) && this.action.pid !== e.pointerId;
      const sideT = typeof Palm !== 'undefined' && Palm.sideIds.has(e.pointerId);
      if (tr && !sideT && this.action.ptype === 'touch' && performance.now() - (this.action.t0 || 0) < 320) { /* v0.34.5: dois dedos quase juntos em cima da seleção (ex.: caixa de texto) = pinça de zoom, não mover */
        const ap = this.pointers.get(this.action.pid);
        if (!ap || Math.hypot(ap.x - ap.sx, ap.y - ap.sy) < 12) { this.cancelAction(); if (ap) ap.drawing = false; const p = this.pt(e); this.pointers.set(e.pointerId, { ...p, sx: p.x, sy: p.y, type: 'touch', t0: performance.now() }); try { this.stage.setPointerCapture(e.pointerId); } catch (_) {} this.startGesture(); return; }
      }
      if (tr) { // segundo dedo enquanto move/redimensiona: sem ajustes automáticos (palma grande é ignorada)
        rec.ignored = true;
        if (!(e.width > 48 || e.height > 48)) { rec.noSnap = true; this.action.noSnap = (this.action.noSnap || 0) + 1; const ap = this.pointers.get(this.action.pid); if (ap) this.moveAction([], { clientX: ap.x + this.rect.left, clientY: ap.y + this.rect.top }); }
        return;
      }
      if (Store.settings.palmGuard && (this.penDown || (performance.now() - this.lastPenSeen < (Store.settings.penGuardMs ?? 300) && !Palm.safe(e.clientX))) /* v1.54.0: faixa sempre dedo */ /* v1.46.14: como na v1.45.4 */) { rec.ignored = true; if (typeof BugRec !== 'undefined') BugRec.push('tch', { why: 'logo depois da caneta', ms: Math.round(performance.now() - this.lastPenSeen), pd: this.penDown ? 1 : 0 }); return; } /* v1.3.2: 500 → 300 ms; a palma grande já é barrada pelo tamanho (Palm) */
      if (this.gesture && this.gesture.side && !this.gesture.wsel && !(typeof Palm !== 'undefined' && Palm.sideIds.has(e.pointerId))) { clearTimeout(this.gesture.holdT); this.gesture = null; for (const q of this.pointers.values()) if (q.side) q.ignored = true; } /* dedo de verdade chegou: a palma do lado bloqueado sai do gesto */
      if (typeof Palm !== 'undefined' && Palm.sideIds.has(e.pointerId)) { /* v1.56.1: lado bloqueado — sozinho, só seleciona (toque/segurar); junto de outro dedo, ignorado */
        if (this.gesture || this.action || this.touchIds().length > 1) { rec.ignored = true; return; }
        rec.side = true; /* v1.56.3: mover/redimensionar/girar a seleção (e escrever com o dedo, se ligado) vale; só rolar e zoom travam */
        const k = this.sel && !this.readOnly ? (this.tableFingerLock() && this.selElements().some((x) => x.type === 'table') ? null : this.selHit(p)) : null;
        if (!k && !(Store.settings.fingerDraws && !this.readOnly)) { this.startGesture(); this.gesture.side = true; return; }
      }
      const drawingTouch = this.action && this.action.ptype === 'touch';
      if (!this.gesture && !drawingTouch && this.touchIds().length === 1 && this.sel && !this.readOnly) { // dedo também move, redimensiona e gira a seleção
        const k = this.tableFingerLock() && this.selElements().some((x) => x.type === 'table') ? null : this.selHit(p); /* v1.4.1: tabela travada para o dedo no zoom alto */
        if (k === 'move' && Topics.again(p)) return; /* v2.104.0 */
        if (k) { rec.drawing = true; this.action = { pid: e.pointerId, ptype: 'touch', t0: performance.now(), tool: 'lasso', sx: p.x, sy: p.y, kind: k, hh: this._sh, start: p, box: this.selScreenBox() }; if (k === 'tableact') { this.action.th = this._thit; this.startTableAct(this.action); } return; }
      }
      if (Store.settings.fingerDraws && !this.readOnly && !this.gesture && !drawingTouch && this.touchIds().length === 1) { rec.drawing = true; this.startAction(e, p); return; }
      if (drawingTouch) { const ap = this.pointers.get(this.action.pid); this.cancelAction(); if (ap) ap.drawing = false; }
      this.startGesture(); return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) { rec.type = 'touch'; this.startGesture(); return; }
    if (this.action) return;
    this.startAction(e, p);
  },
  onRaw(e) {
    const a = this.action; if (!a || a.kind !== 'draw' || a.pid !== e.pointerId || e.pointerType !== 'pen' || !this.note) return;
    const rec = this.pointers.get(e.pointerId); if (!rec || rec.ignored) return;
    const p = this.pt(e); rec.x = p.x; rec.y = p.y; this.lastPenSeen = performance.now(); this.lastInput = Date.now(); a.raw2 = true;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
    this.moveAction(evs && evs.length ? evs : [e], e);
  },
  onMove(e) {
    if (e.buttons || e.pressure) this.lastInput = Date.now();
    if (!this.note) return;
    if (e.pointerType === 'pen' && (e.buttons || e.pressure > 0)) this.lastPenSeen = performance.now(); /* v1.3.2: só a caneta ENCOSTADA conta (pairando perto da tela barrava o 1º arrasto do dedo) */
    const rec = this.pointers.get(e.pointerId);
    if (!rec) { if (e.pointerType === 'pen' && this.tool === 'eraser') this.hoverEraser(this.pt(e)); return; }
    const p = this.pt(e); rec.x = p.x; rec.y = p.y;
    if (rec.ignored) return;
    if (this.action && this.action.pid === e.pointerId) {
      if (this.action.raw2 && this.action.kind === 'draw') return; // já tratado no pointerrawupdate
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      this.moveAction(evs && evs.length ? evs : [e], e); return;
    }
    if (this.gesture) { this._evT = e.timeStamp || 0; this.moveGesture(); }
  },
  onUp(e, cancel = false) {
    if (!this.note) { this.pointers.delete(e.pointerId); if (e.pointerType === 'pen') this.penDown = false; return; } /* v2.76.1 */
    const rec = this.pointers.get(e.pointerId); this.pointers.delete(e.pointerId);
    if (e.pointerType === 'pen') { this.penDown = false; this.lastPenSeen = performance.now(); Focus.writingEnd(); }
    if (!rec) return;
    if (rec.noSnap && this.action && this.action.noSnap) { this.action.noSnap--; const ap = this.pointers.get(this.action.pid); if (ap) this.moveAction([], { clientX: ap.x + this.rect.left, clientY: ap.y + this.rect.top }); }
    if (this.action && this.action.pid === e.pointerId) { if (cancel) this.cancelAction(); else this.endAction(e); return; }
    if (cancel && this.gesture && this.gesture.tp) Topics.cancel(this.gesture);
    if (this.gesture) {
      this._upT = e.timeStamp || 0; /* v1.45.6: hora do evento (não a do processamento) */
      if (!this.touchIds().length) this.endGesture(); else this.rebaseGesture();
    }
  },
  onWheel(e) {
    if (!this.note) return; e.preventDefault();
    if (e.ctrlKey || e.metaKey) { const p = this.pt(e); this.zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.01)); }
    else {
      const before = this.cam.y; this.cam.x += e.deltaX / this.cam.z; this.cam.y += e.deltaY / this.cam.z;
      const over = (this.cam.y - this.camMaxBase()) * this.cam.z; // roda do mouse/trackpad também puxa
      if (e.deltaY > 0 && over > 0 && before >= this.camMaxBase() - 0.5) { this.wheelPull = (this.wheelPull || 0) + e.deltaY * 0.6; this.setPull(this.wheelPull); }
      clearTimeout(this._wheelT); this._wheelT = setTimeout(() => { this.wheelPull = 0; if (this.pull) this.releasePull(); }, 260);
      this.clampCam(); this.requestRender();
    }
  },
  zoomAt(sx, sy, f) { const w = this.toWorld(sx, sy); this.cam.z *= f; this.clampCam(); this.cam.x = w.x - sx / this.cam.z; this.cam.y = w.y - sy / this.cam.z; this.clampCam(); this.requestRender(); Instruments.redraw(); },
  onKey(e) {
    if (!this.note || $('#editor').classList.contains('hidden')) return;
    if (/INPUT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
    const ksig = 'key:' + (e.code || e.key); if ((Store.settings.penMap || {})[ksig]) { e.preventDefault(); return this.firePenSig(ksig); }
    const k = e.key.toLowerCase();
    if (this.crop) { if (k === 'escape') this.cancelCrop(); else if (k === 'enter') this.applyCrop(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); this.redo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'c') this.copySel();
    else if ((e.ctrlKey || e.metaKey) && k === 'v') this.paste();
    else if ((k === 'delete' || k === 'backspace') && this.sel) this.deleteSel();
    else if (!e.ctrlKey && !e.metaKey) { const m = { p: 'pen', h: 'highlighter', e: 'eraser', l: 'lasso', s: 'shape', t: 'text' }[k]; if (m) UI.setTool(m); }
  },

  /* ---------- Gestos de navegação ---------- */
  startGesture() {
    if (this._natPend) { Native.inkClear(this._natPend); this._natPend = null; } /* v1.0: a tinta nativa fica presa à tela — sai antes de rolar/zoom */
    const f = this.pointers.get(this.touchIds()[0]); const g = this.gesture = { t0: performance.now(), moved: false, max: 0, p0: f ? { x: f.x, y: f.y } : null }; this.rebaseGesture();
    /* v0.22: com o laço, segurar o dedo parado abre o painel de colar da biblioteca */
    /* v0.49: com a caneta, segurar o dedo parado 0,4 s numa palavra seleciona a palavra; arrastando, a faixa junta as palavras tocadas */
    /* v1.18: seleção de palavras com o dedo em TODAS as ferramentas; colar da biblioteca = segurar DOIS dedos parados (em rebaseGesture) */
    if (!this.readOnly && !this.crop && !this.textEl && g.p0 && g.n === 1) g.holdT = setTimeout(() => { if (this.gesture === g && !g.moved && g.n === 1 && g.max === 1) this.wordSelStart(g); }, 400);
  },
  rebaseGesture() {
    const g = this.gesture; if (!g) return;
    const ids = this.touchIds(); g.max = Math.max(g.max, ids.length); if (ids.length > 1) clearTimeout(g.holdT);
    if (ids.length === 2 && g.max === 2 && !g.moved && !this.readOnly && !this.crop && !this.textEl) { const Q = ids.map((id) => this.pointers.get(id)), at = { x: (Q[0].x + Q[1].x) / 2, y: (Q[0].y + Q[1].y) / 2 };
      g.holdT = setTimeout(() => { if (this.gesture === g && !g.moved && g.n === 2 && g.max === 2) { g.held = true; this.lassoHoldPaste(at); } }, 550); } /* v1.18: 2 dedos parados 0,55 s → colar da biblioteca (no meio dos dedos) */
    const P = ids.map((id) => this.pointers.get(id));
    for (const q of P) { g.minX = Math.min(g.minX ?? Infinity, q.sx ?? q.x); g.maxX = Math.max(g.maxX ?? -Infinity, q.sx ?? q.x); } /* onde os dedos encostaram (destro/canhoto) */
    g.cam = { ...this.cam }; g.n = P.length;
    if (P.length >= 2) { g.mid = { x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2 }; g.dist = Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y) || 1; }
    else if (P.length === 1) g.mid = { x: P[0].x, y: P[0].y };
  },
  moveGesture() {
    const g = this.gesture, ids = this.touchIds(); if (!ids.length) return;
    if (g.tp) { const q = this.pointers.get(ids[0]); if (q) Topics.move(g, q); return; } /* v2.104.0: arrastando um tópico */
    if (g.wsel) { const q = this.pointers.get(ids[0]); if (q) this.wordSelMove(g, q); return; } /* v0.49: faixa de seleção de palavras */
    if (ids.length !== g.n) this.rebaseGesture();
    const P = ids.map((id) => this.pointers.get(id));
    if (g.side) { for (const p of P) if (Math.hypot(p.x - p.sx, p.y - p.sy) > 10) { g.moved = true; clearTimeout(g.holdT); } return; } /* v1.56.1: lado bloqueado não rola */
    for (const p of P) if (Math.hypot(p.x - p.sx, p.y - p.sy) > 10) { g.moved = true; clearTimeout(g.holdT); }
    if (P.length >= 2) {
      const mid = { x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2 }, dist = Math.hypot(P[0].x - P[1].x, P[0].y - P[1].y) || 1;
      const [a, b] = this.zoomLimits(); const z = clamp(g.cam.z * dist / g.dist, a, b);
      const wx = g.cam.x + g.mid.x / g.cam.z, wy = g.cam.y + g.mid.y / g.cam.z;
      this.cam = { z, x: wx - mid.x / z, y: wy - mid.y / z }; this._pinching = true;
    } else { // 1 dedo: prioriza o movimento vertical (o horizontal só entra quando o dedo vai claramente para o lado)
      const p = P[0], dx = p.x - g.mid.x, dy = p.y - g.mid.y;
      // v0.13: trava só quando o gesto começa quase reto na vertical (até ~22°) e solta fácil se o dedo for para o lado
      /* v0.23.2: trava vertical bem mais leve — só quando o dedo sai quase reto (até ~11°) e solta com 14 px para o lado (antes ~22° e 32 px: o horizontal parecia preso) */
      if (!g.lock && Math.hypot(dx, dy) > 10) { g.lock = Math.abs(dx) <= Math.abs(dy) * 0.2 ? 'v' : 'free'; g.xoff = 0; }
      if (g.lock === 'v' && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 0.18) { g.lock = 'free'; g.xoff = dx; } // foi para o lado de propósito
      const ex = g.lock === 'free' && this.hScrollable() ? dx - (g.xoff || 0) : 0; /* v0.25.1: folha cabe entre as margens → só rolagem vertical */
      this.cam = { z: g.cam.z, x: g.cam.x - ex / g.cam.z, y: g.cam.y - dy / g.cam.z };
    }
    if (P.length === 1) { const now = this._evT || performance.now(); this._evT = 0; /* v1.45.6: hora em que o dedo mexeu (o app ocupado logo depois do traço atrasava o processamento e matava a inércia) */ (g.vs = g.vs || []).push([now, this.cam.x, this.cam.y]); while (g.vs.length > 2 && now - g.vs[0][0] > 90) g.vs.shift(); } else g.vs = null;
    const over = P.length === 1 ? (this.cam.y - this.camMaxBase()) * this.cam.z : 0; // passou do fim da última página (v2.23.1: vale também quando o arrasto chega ao fim no meio do gesto; antes só se começava parado no fim, `g.atEnd`)
    this.setPull(over > 0 ? over : 0);
    this.clampCam(); this._pinching = false; this.requestRender(); if (P.length >= 2) Instruments.redraw();
  },
  endGesture() {
    const g = this.gesture; this.gesture = null; if (!g) return; clearTimeout(g.holdT); if (g.tp) return Topics.end(g); if (g.wsel) return this.wordSelEnd(g); if (g.held) return;
    if (this.pull) this.releasePull();
    else if (!g.side && g.moved && g.max === 1 && g.vs && g.vs.length >= 2 && (this._upT || performance.now()) - g.vs[g.vs.length - 1][0] < 60) this.startInertia(g.vs, g.lock === 'v' || !this.hScrollable());
    if (typeof BugRec !== 'undefined' && g.vs && g.vs.length) { const v0 = g.vs[0], v1 = g.vs[g.vs.length - 1]; BugRec.push('gi', { inercia: this._inertia ? 1 : 0, gap: Math.round((this._upT || performance.now()) - v1[0]), atraso: Math.round(performance.now() - (this._upT || performance.now())), dx: Math.round((v1[1] - v0[1]) * this.cam.z), dy: Math.round((v1[2] - v0[2]) * this.cam.z) }); } /* v1.45.6: diagnóstico do arrasto */
    this._upT = 0;
    const dt = performance.now() - g.t0;
    /* v0.23: destro → toques de 2/3 dedos só valem na metade esquerda (a palma apoia na direita); canhoto → o contrário */
    const hand = Store.settings.hand || 'right', half = this.W / 2, sideOk = hand === 'none' || (hand === 'right' ? g.maxX < half : g.minX > half);
    if (g.max >= 4 && dt < 800) { if (typeof BugRec !== 'undefined') BugRec.capture('4 dedos'); return; } /* v0.54: toque com 4 dedos = relatar problema visual */
    if (typeof BugRec !== 'undefined' && BugRec.four >= g.t0) return; /* v2.38.2: 4 dedos com parte no lado bloqueado (BugRec abre a janela): os outros não desfazem nada */
    if (!g.moved && dt < 350 && g.max >= 2 && !sideOk) return;
    if (!g.moved && dt < 350) { if (g.max === 2) { this.undo();  } else if (g.max === 3) { this.redo();  } else if (g.max === 1 && g.p0 && !this.readOnly && !(typeof Focus !== 'undefined' && Focus._eatTap && performance.now() - Focus._eatTap < 300)) this.fingerTap(g.p0); } /* v1.36.5: toque que saiu da tela cheia não seleciona nada */
  },

  /* ---------- Ações de ferramenta ---------- */
  startAction(e, p) {
    const wasEditing = !!this.textEl;
    this.commitText();
    let tool = this.tool;
    if (e.pointerType === 'pen') { const h = this.penHoldTool(e.buttons); if (h) tool = h; }
    if (this._wordSel && this.sel && tool !== 'lasso') { if (this.selHit(p)) tool = 'lasso'; else { this.sel = null; this._wordSel = false; this.requestRender(); } } /* v0.49: seleção de palavras com a caneta ativa — caneta na seleção move; fora, desfaz e escreve */
    const w = this.toWorld(p.x, p.y);
    const base = { pid: e.pointerId, ptype: e.pointerType, tool, sx: p.x, sy: p.y };
    if (tool === 'pen' || tool === 'highlighter') return this.startDraw(base, e, p, w);
    if (tool === 'eraser') { this.action = { ...base, kind: 'erase', last: w }; this.eraseAt(w, w); this.drawEraserCursor(p); return; }
    if (tool === 'fill') { if (typeof this.fillAt === 'function') this.fillAt(w); return; } /* v2.18: lata de tinta */
    if (tool === 'lasso') return this.startLasso(base, p, w);
    if (tool === 'shape') return this.startShape(base, w);
    if (tool === 'table') return this.startTable(base, w);
    if (tool === 'text' || tool === 'sticky') { if (wasEditing) return; this.action = { ...base, kind: 'text', w }; return; } // tocar fora só fecha a caixa
    const pt = Plugins.tools.find((t) => t.id === tool);
    if (pt) {
      const pi = this.pageIndexAt(w.x, w.y, this.note.mode === 'infinite'); if (pi < 0) return;
      this.action = { ...base, kind: 'plugin', plugin: pt, pi };
      this.callPlugin('onDown', e, p);
    }
  },
  moveAction(evs, e) {
    const a = this.action; if (!a) return;
    if (a.kind === 'draw') { for (const ev of evs) this.addDrawPoint(ev); if (a.gh) Spell.tapMove(a); this.drawLiveStroke(); if (typeof Spell !== 'undefined') Spell.ghPen(a); return; }
    const p = this.pt(e), w = this.toWorld(p.x, p.y);
    if (a.kind === 'erase') { this.eraseAt(a.last, w); a.last = w; this.drawEraserCursor(p); return; }
    if (a.kind === 'crop') return this.cropMove(p);
    if (a.kind === 'cropout') return;
    if (a.kind === 'space') { a.p1 = p; this.drawSpace(); return; }
    if (a.kind === 'mmove') { a.p1 = p; this.requestRender(); return; }
    if (a.kind === 'lasso') { if (a.mode === 'free') a.pts.push([p.x, p.y]); else a.pts = [a.pts[0], [p.x, p.y]]; this.drawLasso(); return; }
    if (a.kind === 'move' || a.kind === 'scale' || a.kind === 'rotate') { if (a.start) a.maxD = Math.max(a.maxD || 0, Math.hypot(p.x - a.start.x, p.y - a.start.y)); return this.moveSel(p); }
    if (a.kind === 'vnode') { if (a.start) a.maxD = Math.max(a.maxD || 0, Math.hypot(p.x - a.start.x, p.y - a.start.y)); if ((a.maxD || 0) < 1.2) return; return this.moveVNode(p); }
    if (a.kind === 'tx') return this.txMove(p); if (a.kind === 'text') return this.txDrag(a, p);
    if (a.kind === 'tableact') return this.moveTableAct(p);
    if (a.kind === 'shape') return this.moveShape(w);
    if (a.kind === 'table') return this.moveTable(w);
    if (a.kind === 'plugin') return this.callPlugin('onMove', e, p);
  },
  endAction(e) {
    const a = this.action; if (!a) return; this.action = null; this._lastAction = a;
    const rec = [...this.pointers.values()].find((r) => r.drawing); if (rec) rec.drawing = false;
    if (a.kind === 'tx') return this.txEnd(a);
    if (a.kind === 'tableact') return this.endTableAct();
    if (a.kind === 'crop') return this.cropEnd(a);
    if (a.kind === 'cropout') { const p = this.pt(e); if (Math.hypot(p.x - a.sx, p.y - a.sy) < 10) this.applyCrop(); return; } // tocar fora da imagem aplica
    if (a.kind === 'draw') { if (e && e.pointerType === 'pen' && e.clientX != null) { this.action = a; try { this.addDrawPoint(e); } catch (er) { console.warn(er); } this.action = null; } return this.endDraw(a); } /* v1.2.1: o ponto onde a caneta levantou também entra (a tinta nativa já ia até ele — sem isto o fim do traço "voltava" um pouco ao trocar) */
    if (a.kind === 'erase') { this.clearLive(); this.opCommit(); return; }
    if (a.kind === 'lasso') return this.endLasso(a);
    if (a.kind === 'space') return this.endSpace(a);
    if (a.kind === 'mmove') { a.p1 = this.pt(e) || a.p1; return this.endMmove(a); }
    if (a.kind === 'move') { const p = this.pt(e), md = Math.max(a.maxD || 0, Math.hypot(p.x - a.start.x, p.y - a.start.y)), tap = this.isTapMove(a, md); /* v0.25.1: só é toque se quase não mexeu (antes < 8 px: arrastar um pouquinho voltava ao lugar) */ if (tap) { this.selTf = null; this.guides = null; this.ratioLabel = null; this.requestRender(); if (this.vEditEl()) return this.vTap(p, null); return this.tapOnSel(a, p); } }
    if (a.kind === 'vnode' && this.isTapMove(a, a.maxD || 0)) { this.selTf = null; this.requestRender(); return this.vTap(this.pt(e), a.node || this._vn); } /* toque num ponto (sem arrastar) */
    if (a.kind === 'move' || a.kind === 'scale' || a.kind === 'rotate' || a.kind === 'vnode') return this.endMoveSel();
    if (a.kind === 'shape') return this.endShape(a);
    if (a.kind === 'table') return this.endTable(a);
    if (a.kind === 'text') return this.txDrop(a, this.pt(e));
    if (a.kind === 'plugin') { this.action = a; this.callPlugin('onUp', e, this.pt(e)); this.action = null; this.opCommit(); }
  },
  cancelAction() {
    const a = this.action; this.action = null; if (!a) return;
    clearTimeout(a.holdT); clearTimeout(a.holdBk); this.clearLive(); if (this.inkOn) this.inkHide(); if (a.nat) Native.inkClear('all'); /* v2.76.3: 'all' limpa também a camada guardada (Native.inkDrop) */
    if (a.kind === 'tx') this.txUndo(a); if (a.rub) a.rub.remove();
    if (a.kind === 'crop' && this.crop) this.crop.c = a.fresh ? a.prev : a.c0;
    if (a.kind === 'erase' || a.kind === 'plugin') this.opCommit();
    if (a.kind === 'move' || a.kind === 'scale' || a.kind === 'rotate' || a.kind === 'vnode' || a.kind === 'tableact') { this.selTf = null; this.tPreview = null; this.guides = null; }
    this.requestRender();
  },

  /* --- Caneta e marca-texto --- */
  startDraw(base, e, p, w) {
    const inf = this.note.mode === 'infinite';
    const pi = this.pageIndexAt(w.x, w.y); if (pi < 0) return;
    const st = Store.settings.tools[base.tool];
    if (this._liveClear && this._drawnComplete) { this._liveClear = false; this.clearLive(); }
    const a = this.action = { ...base, kind: 'draw', pi, pts: [], color: st.color, width: st.width, opacity: base.tool === 'highlighter' ? st.opacity ?? 0.4 : 1, drawn: 0, snap: Instruments.snapFor(p), hold: { x: p.x, y: p.y } };
    a.dash = base.tool === 'pen' ? st.dash || 'solid' : 'solid';
    if (base.tool === 'pen') { a.pen = st.type || 'ball'; a.nib = st.nib ?? 45; a.inc = a.dash === 'solid' && (a.pen === 'ball' || a.pen === 'natural') && !colorHasAlpha(a.color); if (typeof Fades !== 'undefined') Fades.begin(a, st); } /* v0.38: cor em degradê */
    if (base.tool === 'pen') this.tgStart(pi, w); /* v2.6: guia da célula acesa */
    a.stab = stabLevel(base.tool, a.pen); a.inf = inf; if (e.pointerType === 'pen') Focus.writing(); // só a caneta esconde as barras do topo
    if (this.lowLat && !Native.inkOk() && e.pointerType === 'pen' && a.inc && a.tool === 'pen') this.inkBegin(); // baixa latência: tinta direto numa tela "rápida"
    this.addDrawPoint(e);
    if (base.tool === 'highlighter' && Store.settings.hlSnapPdf !== false) { const pg = this.note.pages[pi]; if (pg && pg.pdf) PdfText.prefetch(pg.pdf); } // lê o texto do PDF enquanto você passa o marca-texto
    const S0 = Store.settings;
    if (((base.tool === 'pen' && S0.straightAlways) || (base.tool === 'highlighter' && S0.hlStraight)) && !a.snap) { // sempre linhas retas
      const q = a.pts; a.straight = true; a.ls = LineSnap.prep(this, pi, { only: a.tool === 'highlighter' }); const [x0, y0] = LineSnap.start(a.ls, q[0], q[1]); a.sx = x0; a.sy = y0;
      a.shape = { id: uid(), type: 'shape', kind: 'line', x1: x0, y1: y0, x2: x0, y2: y0, color: a.color, width: a.width, fill: null, dash: a.dash };
    }
    if (a.tool === 'pen' && !a.snap && typeof Spell !== 'undefined') a.gh = Spell.tapArm(this.note.pages[pi], a, e) || this.tapHint(this.note.pages[pi], a.pts[0], a.pts[1]); /* v2.103.3: encostou numa sugestão (v2.103.4: ou em algo que responde ao toque) — a tinta espera até saber se é toque ou escrita */
    if (!a.gh) this.inkNative(a);
    this.drawLiveStroke();
  },
  /* v1.0: app nativo — a tinta ao vivo é desenhada pelo Android (ele guarda os pontos desde que a caneta encostou: chamar mais tarde não perde o começo) */
  inkNative(a) { if (a.tool === 'pen' && a.ptype === 'pen' && a.inc && !a.fade && !a.snap && !a.straight && Native.inkOk()) { if (this.pxSnap) this.pxSnap(a.pi); a.nat = Native.inkGo(this, a); } },
  addDrawPoint(ev) {
    const a = this.action; let p = this.pt(ev);
    if (a.snap) p = Instruments.project(a.snap, p);
    const w = this.toWorld(p.x, p.y), l = this.local(a.pi, w.x, w.y);
    let pr = 0.5;
    if (ev.pointerType === 'pen' && a.tool === 'pen' && (Store.settings.pressureSens ?? 0.6) > 0) pr = mapPressure(ev.pressure || 0.5);
    if (a.tool === 'pen' && !a.snap) (a.rawPts || (a.rawPts = [])).push(l.x, l.y, pr); /* v0.24.3: pontos crus (sem estabilização) para reconhecer o rabisco de apagar */
    const n = a.pts.length;
    if (n) {
      const lx = a.pts[n - 3], ly = a.pts[n - 2], lp = a.pts[n - 1];
      // "corda": nos níveis altos a ponta só puxa o traço depois de se afastar um pouquinho (some o tremido fino)
      const L = a.stab ?? 5, X = Math.max(0, L - 10), rope = a.snap ? 0 : Math.max(0, Math.min(L, 10) - 8) * 0.45 + X * 1.1; /* v0.22: "corda" só nos níveis 9–10 (antes desde o 6: arredondava e encolhia letras pequenas); v0.37.1: 11–20 corda maior (até ~12 px de tela) */
      if (rope) { const d = Math.hypot(l.x - lx, l.y - ly) * this.cam.z; if (d <= rope) { a.raw = l; return; } const t = (d - rope) / d; l.x = lx + (l.x - lx) * t; l.y = ly + (l.y - ly) * t; }
      // estabilização adaptativa: segura o tremido em movimentos lentos e acompanha os rápidos
      const sb = clamp(L / 10, 0, 1), kb = 1 - sb * 0.75 - X * 0.0145; /* 10 → 0,25; 20 → 0,105 */
      const spd = Math.hypot(l.x - lx, l.y - ly) * this.cam.z; // px de tela desde a última amostra
      const k = a.snap ? 1 : clamp(kb + spd / (40 + 80 * sb + X * 14), kb, 1);
      const x = lx + (l.x - lx) * k, y = ly + (l.y - ly) * k;
      if (Math.hypot(x - lx, y - ly) < 0.35 / this.cam.z) return;
      a.pts.push(x, y, lp + (pr - lp) * 0.45);
    } else a.pts.push(l.x, l.y, pr);
    a.raw = l;
    // reconhecimento de forma ao segurar
    if (((a.tool === 'pen' && Store.settings.shapeHold) || (a.tool === 'highlighter' && Store.settings.hlHold !== false)) && !a.snap && !a.shape) {
      if (Math.hypot(p.x - a.hold.x, p.y - a.hold.y) > 5) { a.hold = { x: p.x, y: p.y }; clearTimeout(a.holdT); clearTimeout(a.holdBk); a.holdBk = setTimeout(() => this.tryRecognize(true), 250); a.holdT = setTimeout(() => this.tryRecognize(), 600); } /* v0.34.6: colchete sai com 0,3 s parado; as outras formas continuam com 0,6 s */
    } else if (a.shape) { this.updateHeldShape(l); this.connectHeld(); }
  },
  tryRecognize(onlyBracket = false) {
    const a = this.action; if (!a || a.kind !== 'draw' || a.pts.length < 9 /* 3 pontos */ || a.shape || a.gh) return;
    if (onlyBracket && a.tool !== 'pen') return;
    if (a.tool === 'pen' && Store.settings.scribbleErase && a.rawPts) { const pg = this.note.pages[a.pi]; if (pg && scribbleCross(pg.elements.filter((e) => !uiTag(e)), a.rawPts, this.cam.z).length) return; } /* v2.41.1: parou a caneta no fim do rabisco: não vira forma */
    let r = recognizeShape(a.pts, this.cam.z, onlyBracket); if (r && r.arc) { const { arc, ...q } = r; r = q; }
    if (onlyBracket && !(r && r.bk)) return; /* tentativa cedo: só vale se for colchete */
    if (a.tool === 'highlighter') { // marca-texto: segurar só endireita a linha
      const n = a.pts.length; r = { kind: 'line', x1: a.pts[0], y1: a.pts[1], x2: a.pts[n - 3], y2: a.pts[n - 2] };
    }
    if (!r) return;
    if (r.kind === 'line') { a.ls = LineSnap.prep(this, a.pi, { only: a.tool === 'highlighter' }); [a.sx, a.sy] = LineSnap.start(a.ls, r.x1, r.y1); Object.assign(r, LineSnap.tip(a.ls, a.sx, a.sy, r.x2, r.y2)); } /* v2.47: ímã das retas (linesnap.js) */
    a.shape = { id: uid(), type: 'shape', color: a.color, width: a.width /* v0.31.1: sempre a espessura selecionada (antes 0,9×) */, fill: null, dash: a.dash, ...r };
    a.heldAt = a.raw ? { x: a.raw.x, y: a.raw.y } : { x: a.pts[a.pts.length - 3], y: a.pts[a.pts.length - 2] };
    if (a.shape.bk) { /* v0.31: colchete parecido com o último e ponto de partida para seguir a caneta sem entortar */
      a.shape = applyBracketStyle(a.shape, Store.settings.bracketStyle);
      const P = a.shape.pts, n = P.length / 2, k = n - 1, horiz = Math.abs(P[k * 2 + 1] - P[k * 2 - 1]) < 0.01;
      const l = a.raw || { x: a.pts[a.pts.length - 3], y: a.pts[a.pts.length - 2] }; /* posição real da caneta (a.pts é estabilizado e fica atrás) */
      a.bkBase = { horiz, px: l.x, py: l.y, len: Math.abs(P[k * 2] - P[k * 2 - 2]), y: P[k * 2 + 1], side: Math.sign(P[k * 2] - P[k * 2 - 2]) || 1 };
    }
    this.connectHeld();
    if (navigator.vibrate) navigator.vibrate(12);
    if (this.inkOn) this.inkHide(); // virou forma: a tinta rápida sai, a forma aparece na camada de prévia
    if (a.nat) { Native.inkClear('all'); a.nat = 0; } /* v2.76.3: 'all' limpa também a camada guardada (Native.inkDrop) */
    this.drawLiveStroke();
  },
  /* v0.31: conectar a forma do "segurar" às formas da página (connectShape em geom.js; desliga em S.shapeConnect) */
  connectHeld() {
    const a = this.action; if (!a || !a.shape || a.tool === 'highlighter' || a.shape.kind === 'line' /* a reta tem o ímã dela */ || Store.settings.shapeConnect === false) return;
    const page = this.note.pages[a.pi]; if (!page) return;
    let sh = connectShape(a.shape, page.elements, this.cam.z);
    if (sh.sm && sh !== a.shape) { const p = a.shape.pts, q = sh.pts, k = p.length; sh = { ...sh, pts: bendSmooth(p, [q[0] - p[0], q[1] - p[1]], [q[k - 2] - p[k - 2], q[k - 1] - p[k - 1]]) }; } /* v2.60: a curva inteira acompanha a ponta que grudou */
    if (sh._srcStyle) { /* v0.34.1: conectou noutro colchete → fica com o MESMO formato dele (ponta e curva), uma vez; depois a ponta ainda segue a caneta */
      const st = sh._srcStyle; delete sh._srcStyle;
      if (!a.bkSrc) { sh = applyBracketStyle(sh, { ...st, force: true }); a.bkSrc = true; const P = sh.pts, k = P.length / 2 - 1; if (a.bkBase) { a.bkBase.len = Math.abs(P[k * 2] - P[k * 2 - 2]) || a.bkBase.len; if (a.raw) { a.bkBase.px = a.raw.x; a.bkBase.py = a.raw.y; } } }
    }
    a.shape = sh;
  },
  hlLine(a) { const sh = a.shape; return { id: sh.id, type: 'stroke', tool: 'highlighter', color: a.color, width: a.width, opacity: a.opacity, cap: 'round', pts: [r2(sh.x1), r2(sh.y1), 0.5, r2(sh.x2), r2(sh.y2), 0.5] }; },
  /* forma fechada segura: cresce e diminui a partir do centro, com a distância da caneta até ele. d = distância na hora em que virou forma (nada pula);
     os primeiros 4 px de tela não contam (mão parada não muda o tamanho) */
  heldBase(cx, cy, b) { const q = (this.action && this.action.heldAt) || { x: b.x, y: b.y + b.h / 2 }; return { cx, cy, d: Math.max(Math.hypot(q.x - cx, q.y - cy), 0.3 * Math.max(b.w, b.h), 6 / this.cam.z) , d0: Math.hypot(q.x - cx, q.y - cy) }; },
  heldScale(B, l) { const v = Math.hypot(l.x - B.cx, l.y - B.cy) - B.d0, m = 4 / this.cam.z, u = Math.abs(v) <= m ? 0 : v - Math.sign(v) * m; return clamp(1 + u / B.d, 0.15, 8); },
  updateHeldShape(l) {
    const a = this.action, s = a.shape;
    if (s.kind === 'path' && s.bk && a.bkBase) { /* v0.31: colchete — a ponta segue a caneta SEM sair do eixo (ponta horizontal / reta vertical) */
      const B = a.bkBase, P = s.pts.slice(), k = P.length / 2 - 1, prev = [P[k * 2 - 2], P[k * 2 - 1]];
      if (B.horiz) { const len = Math.max(4 / this.cam.z, B.len + (l.x - B.px) * B.side); P[k * 2] = r2(prev[0] + B.side * len); P[k * 2 + 1] = prev[1]; }
      else { P[k * 2] = prev[0]; P[k * 2 + 1] = r2(B.y + (l.y - B.py)); }
      a.shape = { ...s, pts: P }; return;
    }
    if (s.kind === 'path' && s.sm) { const B = a.smBase || (a.smBase = { pts: s.pts, x: l.x, y: l.y }); a.shape = { ...s, pts: bendSmooth(B.pts, [0, 0], [l.x - B.x, l.y - B.y]) }; return; } /* v2.60 */
    if (s.kind === 'path') { const P = s.pts.slice(); P[P.length - 2] = r2(l.x); P[P.length - 1] = r2(l.y); a.shape = { ...s, pts: P }; return; } /* v0.25.1: a ponta final acompanha a caneta (onde a linha termina) */
    if (s.kind === 'poly') { /* v0.25: forma reconhecida continua mudando enquanto segura a caneta */
      if (s.br) { /* colchete: a ponta onde a caneta está (fim do traço) acompanha a caneta — comprimento e o rabinho */
        const b = { ...s.br }, ax = b.v ? l.y : l.x, cr = b.v ? l.x : l.y, end = b.rev ? 'T' : 'B';
        if (end === 'B') { b.bot = Math.max(b.top + 8, ax); if (b.hB) b.hB = Math.abs(cr - b.sx) < 2 ? Math.sign(b.hB) * 2 : cr - b.sx; }
        else { b.top = Math.min(b.bot - 8, ax); if (b.hT) b.hT = Math.abs(cr - b.sx) < 2 ? Math.sign(b.hT) * 2 : cr - b.sx; }
        if (b.hT && b.hB && Math.sign(b.hT) !== Math.sign(b.hB)) { if (end === 'B') b.hB = Math.sign(b.hT) * 2; else b.hT = Math.sign(b.hB) * 2; } /* não vira "S" */
        a.shape = { ...s, ...bracketShape(b) }; return;
      }
      /* outras formas fechadas (triângulo, quadrilátero): crescem/encolhem a partir do centro, seguindo a distância da caneta */
      const P = s.pts, n = P.length / 2; let cx = 0, cy = 0; for (let i = 0; i < P.length; i += 2) { cx += P[i]; cy += P[i + 1]; } cx /= n; cy /= n;
      if (!a.polyBase) a.polyBase = { pts: P.slice(), ...this.heldBase(cx, cy, elBBox(s)) }; const B = a.polyBase, k = this.heldScale(B, l);
      a.shape = { ...s, pts: B.pts.map((v, i) => r2(i % 2 ? B.cy + (v - B.cy) * k : B.cx + (v - B.cx) * k)) }; return;
    }
    let x2 = l.x, y2 = l.y; if (s.kind === 'line') { if (!a.ls) { a.ls = LineSnap.prep(this, a.pi, { only: a.tool === 'highlighter' }); a.sx = s.x1; a.sy = s.y1; } a.shape = { ...s, ...LineSnap.tip(a.ls, a.sx, a.sy, x2, y2) }; return; }
    if (s.kind !== 'arrow') { /* v2.60.1: círculo, retângulo, losango e triângulo terminam onde começaram; usar a caneta como canto oposto fazia a forma encolher para o começo */
      const B = a.boxBase || (a.boxBase = { x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, ...this.heldBase((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, elBBox(s)) }), k = this.heldScale(B, l), X = (v) => r2(B.cx + (v - B.cx) * k), Y = (v) => r2(B.cy + (v - B.cy) * k);
      a.shape = { ...s, x1: X(B.x1), x2: X(B.x2), y1: Y(B.y1), y2: Y(B.y2) }; return;
    }
    { const w = Math.abs(x2 - s.x1), h = Math.abs(y2 - s.y1); if (w && h && Math.abs(w - h) / Math.max(w, h) < 0.1 && (s.kind === 'rect' || s.kind === 'ellipse' || s.kind === 'diamond')) { const m = Math.max(w, h); x2 = s.x1 + Math.sign(x2 - s.x1) * m; y2 = s.y1 + Math.sign(y2 - s.y1) * m; } }
    a.shape = { ...s, x2, y2 };
  },
  drawLiveStroke() {
    this.liveOn(); const a = this.action, c = this.lctx; if (a.gh) return; /* toque numa sugestão: nada de pontinho */
    if (a.shape) { this.clearLive(); this.pageTf(c, a.pi); drawElement(c, a.tool === 'highlighter' ? this.hlLine(a) : (a.fade ? { ...a.shape, fade: { c: a.fade.c, p: a.fade.p, o: a.fade.o } } : a.shape)); if (a.ls && a.shape.kind === 'line') LineSnap.draw(c, a.ls, a.shape); return; }
    this.pageTf(c, a.pi);
    if (a.fade) { this.clearLive(); this.pageTf(c, a.pi); drawElement(c, { type: 'stroke', tool: 'pen', pen: a.pen, nib: a.nib, color: a.color, width: a.width, dash: a.dash !== 'solid' ? a.dash : undefined, pts: a.pts, fade: a.fade }); return; } /* v0.38: degradê */
    if (a.tool === 'pen' && a.dash !== 'solid') {
      this.clearLive(); this.pageTf(c, a.pi);
      c.save(); c.strokeStyle = a.color; c.lineWidth = a.width; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(dashPattern(a.dash, a.width));
      c.stroke(buildPolyPath(a.pts)); c.restore(); return;
    }
    if (a.tool === 'pen' && !a.inc) { // tinteiro, caligrafia, pincel e marcador fino: redesenha o traço inteiro
      this.clearLive(); this.pageTf(c, a.pi); drawElement(c, { type: 'stroke', tool: 'pen', pen: a.pen, nib: a.nib, color: a.color, width: a.width, pts: a.pts }); return;
    }
    if (a.tool === 'highlighter') {
      this.clearLive(); this.pageTf(c, a.pi);
      c.save(); c.globalAlpha = a.opacity; c.strokeStyle = a.color; c.lineWidth = a.width; c.lineCap = 'round'; c.lineJoin = 'round';
      c.stroke(buildPolyPath(a.pts)); c.restore(); return;
    }
    const n = a.pts.length / 3; const from = Math.max(0, a.drawn - 1);
    if (n - from < 1) return;
    if (a.nat) { a.drawn = n; return; } /* v1.0: o Android já desenhou */
    const tc = this.inkOn ? this.ictx : c; if (this.inkOn) this.pageTf(tc, a.pi);
    const seg = a.pts.slice(from * 3); tc.fillStyle = a.color; tc.fill(buildRadiiPath(seg, penRadii(seg, a.width, a.pen)));
    a.drawn = n;
  },
  endDraw(a) {
    clearTimeout(a.holdT); clearTimeout(a.holdBk); Focus.writingEnd();
    this._liveClear = true; this._liveT = performance.now(); this.requestRender(); // a prévia sai no próximo desenho completo (sem piscar)
    if (this.inkOn) { this._inkHide = true; this.requestRender(); } // some depois que os blocos já mostram o traço (sem piscar)
    if (a.nat) { (this._natPend || (this._natPend = [])).push(a.nat); this.requestRender(); } /* v1.0: tinta nativa sai junto, sem piscar */
    const page = this.note.pages[a.pi];
    if (a.gh && Spell.tapDone(a, page)) return; /* v2.103.3: foi toque na sugestão: entra a palavra, nunca um ponto */
    if (a.shape && a.shape.bk) { const st = bracketStyleOf(a.shape); if (st) { Store.settings.bracketStyle = st; Store.saveSettings(); } const { bk, ...rest } = a.shape; a.shape = rest; } /* v0.31: lembra o estilo do colchete; a marca bk não fica salva */
    if (a.shape && !(a.straight && Math.hypot(a.shape.x2 - a.shape.x1, a.shape.y2 - a.shape.y1) < 2)) { this.recAdd(page, a.tool === 'highlighter' ? this.hlLine(a) : (a.fade && typeof Fades !== 'undefined' ? Fades.endShape(a, a.shape) : a.shape)); this.opCommit(); return; } /* v1.42.15: forma com degradê */
    if (a.nat && !a.shape && typeof Native !== 'undefined' && Native.inkAdopt) Native.inkAdopt(this, a); /* v1.43.2: grava os pontos que o Android desenhou */
    if (a.raw && !a.snap) { const n = a.pts.length; if (Math.hypot(a.pts[n - 3] - a.raw.x, a.pts[n - 2] - a.raw.y) > 0.5) a.pts.push(a.raw.x, a.raw.y, a.pts[n - 1]); }
    if (!a.pts.length) return;
    if (this.penTap(a, page)) { if (a.nat) Native.inkDrop(this, a); return; } // toque da caneta: caixinha ☐ ou toque duplo num texto
    const sp = a.rawPts && a.rawPts.length >= 24 /* 8 pontos */ ? a.rawPts : a.pts; // a estabilização arredonda o vai-e-vem rápido: o rabisco é lido nos pontos crus
    const scr = a.tool === 'pen' && !a.snap && Store.settings.scribbleErase ? isScribble(sp, this.cam.z) : 0;
    if (a.tool === 'pen' && !a.snap && Store.settings.scribbleErase) {
      const E0 = page.elements.filter((e) => !uiTag(e)), targets = [...new Set([...(scr ? scribbleTargets(E0, sp, this.cam.z, scr) : []), ...scribbleCross(E0, sp, this.cam.z)])];
      if (targets.length) { for (const e of targets) this.recRemove(page, e); this.sel = null; this.opCommit(); if (a.nat) Native.inkDrop(this, a); return; }
    }
    if (a.tool === 'highlighter' && !a.snap && ((page.pdf && Store.settings.hlSnapPdf !== false) || Store.settings.hlSnapInk !== false)) { // marca-texto no PDF: vira faixa reta exatamente sobre as linhas do texto
      const segs = (page.pdf && Store.settings.hlSnapPdf !== false ? PdfText.snap(page, a.pts) : null) || (Store.settings.hlSnapInk !== false ? PdfText.snapInk(page, a.pts) : null);
      if (segs) { for (const s of segs) { const sw = s.ink ? a.width : s.h, k = Math.min(sw * 0.4, (s.x2 - s.x1) / 2 - 0.5); this.recAdd(page, { id: uid(), type: 'stroke', tool: 'highlighter', color: a.color, width: r2(sw), opacity: a.opacity, cap: 'round', pts: [r2(s.x1 + k), r2(s.y), 0.5, r2(s.x2 - k), r2(s.y), 0.5] }); } /* pontas redondas, como o marca-texto à mão */ this.opCommit(); this.requestRender(); return; }
    }
    if (!a.snap) { /* v0.23: caneta → "melhorar escrita" automático (alisa por distância e guarda os cantos); marca-texto → alisamento leve de antes */
      const sg = a.tool === 'pen' && typeof smoothArc === 'function' ? autoBeautifySigma(this.cam.z) : 0;
      if (sg) a.pts = smoothArc(a.pts, sg * (1 + Math.max(0, (a.stab ?? 5) - 10) * 0.12)); /* v0.37.1: 11–20 também alisam mais no fim */ else if (a.tool !== 'pen') smoothStroke(a.pts, (a.stab ?? 5) / 20); /* v1.2.2: caneta com "melhorar escrita" desligado não alisa mais depois de levantar — o traço gravado fica igual ao que se viu escrevendo (a tinta nativa "voltava" um pouco na troca) */
    }
    const pts = a.pts.map((v, i) => (i % 3 === 2 ? Math.round(v * 100) / 100 : r2(v)));
    const el = { id: uid(), type: 'stroke', tool: a.tool, color: a.color, width: a.width, pts };
    if (a.tool === 'highlighter') { el.opacity = a.opacity; if (a.snap) el.cap = 'butt'; }
    if (a.tool === 'pen' && a.dash !== 'solid') el.dash = a.dash;
    if (a.tool === 'pen') { el.pen = a.pen; if (a.pen === 'calli') el.nib = a.nib; if (a.fade) Fades.end(a, el); }
    if (a.nat) Native.inkNote(this, a, el); /* v1.2.3: diagnóstico da tinta nativa (vai no relatório de problema visual) */
    this.recAdd(page, el); { const n0 = this.curOp.changes.length, k = a.tool === 'pen' ? this.tableGrow(page, el) : null, ex = k ? this.curOp.changes.splice(n0) : []; this.opCommit(); /* v2.6: a tabela cresce com a escrita; v2.66: num passo só dela no desfazer */
      if (ex.length) { this.curOp = { changes: ex, grow: { k, id: el.id } }; this.opCommit(); hint('tgrow', 'A tabela cresceu com a escrita. Desfazer volta só o tamanho, e a célula para de crescer sozinha', 3600); } }
    if (a.tool === 'pen') { this._lastInk = { pg: page.id, id: el.id }; if (typeof AdvBtn !== 'undefined') AdvBtn.afterStroke(page, el); if (typeof Spell !== 'undefined') Spell.onStroke(page, el); } /* v2.15: corretor e completar palavra */ /* v1.84: botão de avançar a escrita */
  },

  /* --- Borracha --- */
  eraseAt(from, to) {
    const st = Store.settings.tools.eraser, r = st.size / 2 / this.cam.z;
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / (r * 0.5)));
    let changed = false;
    for (let s = 1; s <= steps; s++) {
      const wx = from.x + (to.x - from.x) * (s / steps), wy = from.y + (to.y - from.y) * (s / steps);
      const pi = this.pageIndexAt(wx, wy); if (pi < 0) continue;
      const page = this.note.pages[pi], l = this.local(pi, wx, wy);
      for (let i = page.elements.length - 1; i >= 0; i--) {
        const e = page.elements[i];
        if (st.onlyHl && !(e.type === 'stroke' && e.tool === 'highlighter')) continue;
        if (e.type === 'table' || e.type === 'image' || e.lock || uiTag(e)) continue; // tabelas, imagens e bloqueados: apagar pelo laço (evita sumir ao apagar a escrita em cima)
        if (st.mode === 'area' && e.type === 'stroke') {
          const parts = eraseFromStroke(e, l.x, l.y, r);
          if (parts) { const idx = page.elements.indexOf(e); this.recRemove(page, e); parts.forEach((pp, k) => this.recAdd(page, pp, idx + k)); changed = true; }
        } else if (hitElement(e, l.x, l.y, r)) { this.recRemove(page, e); changed = true; }
      }
    }
    if (changed) { this.sel = null; this.requestRender(); }
  },
  drawEraserCursor(p) {
    this.clearLive(); const c = this.lctx, d = this.dpr; c.setTransform(d, 0, 0, d, 0, 0);
    c.beginPath(); c.arc(p.x, p.y, Store.settings.tools.eraser.size / 2, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); c.strokeStyle = 'rgba(80,80,80,.8)'; c.lineWidth = 1; c.stroke();
  },
  hoverEraser(p) { this.drawEraserCursor(p); clearTimeout(this._hoverT); this._hoverT = setTimeout(() => { if (!this.action) this.clearLive(); }, 400); },

  /* --- Laço / seleção --- */
  startLasso(base, p, w) {
    const mode = (Store.settings.tools.lasso || {}).mode || 'free';
    if (this.msel) { if (mode !== 'space' && this.mselHit(p)) { this.action = { ...base, kind: 'mmove', p0: p }; return; } this.mselClear(); } /* v1.76: seleção em várias páginas */
    if (mode === 'space' && this.flowOk()) { this.sel = null; const pi = this.pageIndexAt(w.x, w.y, true); if (pi < 0) return; const l = this.local(pi, w.x, w.y); this.action = { ...base, kind: 'space', pi, y0: clamp(l.y, 0, this.note.pages[pi].h), p0: p }; this.drawSpace(); return; } /* v1.76: abrir espaço */
    const k = mode !== 'shot' && this.sel && this.selHit(p);
    if (k) { this.action = { ...base, kind: k, hh: this._sh, start: p, t0: performance.now(), box: this.selScreenBox(), penFree: base.ptype === 'pen' }; /* v0.25: com a caneta, mover/redimensionar/girar é sempre livre (sem grudar), como com o 2º dedo */ if (k === 'tableact') { this.action.th = this._thit; this.startTableAct(this.action); } return; }
    this.tsel = null;
    this.sel = null; this.vEdit = false; this.tEdit = false; this.requestRender();
    const pi = this.pageIndexAt(w.x, w.y, true);
    this.action = { ...base, kind: 'lasso', pi, pts: [[p.x, p.y]], mode };
  },
  lassoPoly(a) { // laço retangular/print: 4 cantos
    if (a.mode === 'free' || a.pts.length < 2) return a.pts;
    const [[x1, y1], [x2, y2]] = a.pts; return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
  },
  selLocked() { return this.selElements().some((e) => e.lock); },
  lockSel(on) {
    const page = this.pageById(this.sel.pageId);
    for (const e of this.selElements()) { const n = { ...e }; if (on) n.lock = true; else delete n.lock; this.recReplace(page, e, n); }
    this.opCommit(); toast(on ? 'Bloqueado: não move, não apaga e não é selecionado pelo laço comum' : 'Desbloqueado', 1800);
    if (on) this.sel = null; UI.buildSelBar(); this.requestRender();
  },
  /* v1.55.0: grupos — itens com o mesmo `grp` (na mesma página) são selecionados juntos */
  expandGroups() { const s = this.sel; if (!s) return; const page = this.pageById(s.pageId); if (!page) return; const g = new Set(); for (const e of page.elements) if (s.ids.has(e.id) && e.grp) g.add(e.grp); if (this.qkOld) for (const e of page.elements.filter((q) => s.ids.has(q.id) && this.qkOld(q))) for (const q of this.qkCluster(page, e)) if (!q.lock) s.ids.add(q.id); /* v1.83: números antigos do atalho = uma forma só */ if (!g.size) return; for (const e of page.elements) if (e.grp && g.has(e.grp) && !e.lock) s.ids.add(e.id); },
  groupSel(on) { const page = this.pageById(this.sel.pageId), id = uid(); for (const e of this.selElements()) { if (e.lock) continue; const n = { ...e }; if (on) { n.grp = id; delete n.ug; } else { delete n.grp; if (n.qg) n.ug = 1; /* v1.83: número do atalho desagrupado não se junta de novo */ } this.recReplace(page, e, n); } this.opCommit(); UI.buildSelBar(); this.requestRender(); },
  /* print da área: recorta a página (com modelo, PDF e tudo) como imagem */
  async captureArea(pi, poly) {
    const page = this.note.pages[pi]; if (!page) return;
    const loc = poly.map(([x, y]) => { const w = this.toWorld(x, y); return this.local(pi, w.x, w.y); });
    let x1 = Math.min(...loc.map((q) => q.x)), y1 = Math.min(...loc.map((q) => q.y)), x2 = Math.max(...loc.map((q) => q.x)), y2 = Math.max(...loc.map((q) => q.y));
    if (this.note.mode !== 'infinite') { x1 = Math.max(0, x1); y1 = Math.max(0, y1); x2 = Math.min(page.w, x2); y2 = Math.min(page.h, y2); }
    if (x2 - x1 < 4 || y2 - y1 < 4) return hint('shot', 'Arraste para marcar a área do print');
    const area = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }, sc = clamp(4096 / Math.max(area.w, area.h), 2, 8); // print nítido: até 4096 px no lado maior
    /* v1.11.1: a janela abre logo com uma prévia leve (600 px); o print nítido (render grande + PNG) e o salvar na biblioteca
       vão por trás em job.p — antes tudo isso (e mais um toDataURL do canvas grande) vinha antes da janela. job.cancel = descartado antes de salvar */
    const note = this.note, pv = await renderPageCanvas(note, page, Math.min(sc, 600 / Math.max(area.w, area.h)), { area });
    const job = { cancel: false };
    job.p = (async () => {
      const cv = await renderPageCanvas(note, page, sc, { area });
      const blob = await new Promise((r) => cv.toBlob(r, 'image/png')); cv.width = cv.height = 1;
      if (job.cancel || !blob) return null;
      const id = await Store.putBlob(blob);
      const img = { id: uid(), type: 'image', x: area.x, y: area.y, w: area.w, h: area.h, blobId: id };
      const cid = await Clips.add([img], 'print');
      this.lastShot = { img, blob };
      this._shotPrev = this.clip; this.clip = [clone(img)]; this._shotClip = this.clip; UI.renderOptions(); /* v1.65.1: o print vira o "copiado": o Colar do laço (e Ctrl+V) cola ele, também em outra nota */
      return { img, blob, cid, blobId: id };
    })();
    UI.shotPop(pv, job);
  },
  /* alças de redimensionar: 4 cantos (proporcional) e 4 lados (estica um eixo). Sem alças dos lados em itens girados;
     no texto, só as laterais (a altura do texto acompanha o conteúdo); caixa pequena demais esconde as do meio */
  selHandles(box) {
    if (this.selElements().some((e) => e.folded)) return []; /* v1.8: post-it recolhido só move */
    const els = this.selElements(), x1 = box.x, y1 = box.y, x2 = box.x + box.w, y2 = box.y + box.h, xm = (x1 + x2) / 2, ym = (y1 + y2) / 2;
    const H = [['se', x2, y2], ['nw', x1, y1], ['ne', x2, y1], ['sw', x1, y2]];
    if (!els.some((e) => e.rot)) {
      const onlyText = els.length === 1 && els[0].type === 'text' && !els[0].sticky; /* v1.7: o post-it também tem alças em cima e embaixo */
      if (box.h > 46) H.push(['e', x2, ym], ['w', x1, ym]); else if (onlyText) { H.splice(2, 2); H.push(['e', x2 + 4, ym], ['w', x1 - 4, ym]); } /* v2.42.0: texto de uma linha também muda a largura */
      if (box.w > 64 && !onlyText) H.push(['s', xm, y2], ['n', xm, y1]);
    }
    /* v2.104.0 (pedido de 01/01/2027: as alças "principalmente fora de proporção, eu uso muito pouco"): fica uma, no canto de baixo, que muda o tamanho sem
       deformar (canto fora da tela: o primeiro que aparecer). Um toque no botão Mover mostra todas. Texto e post-it ficam com todas: o lado é a largura da caixa */
    if (this.selFull() || (els.length === 1 && els[0].type === 'text')) return H; const C = H.slice(0, 4); return [C.find(([, x, y]) => x > this.barsLeft() && x < this.W - 4 && y > 4 && y < this.H - 4) || C[0]];
  },
  selKey() { return this.sel ? this.sel.ids.size + '|' + [...this.sel.ids][0] : null; },
  selFull() { return !!this._padFor && this._padFor === this.selKey(); },
  selHit(p) {
    const box = this.selScreenBox(); if (!box) return null;
    if (this.selLocked()) return null; // bloqueados não se movem
    /* v0.24.6: objeto pequeno (ponto, acento…): tocar DENTRO da caixa sempre move; as alças só pegam do lado de fora dos cantos.
       Antes o raio de 26 px das alças cobria a caixa inteira e não dava para arrastar coisas pequenas */
    const small = Math.min(box.w, box.h), inBox = p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
    if (this.vEditEl()) { const n = this.vHit(p); if (n) { this._vn = n; return 'vnode'; } return inBox ? 'move' : null; } /* v0.25: editar pontos da forma */
    { const tc = this.tableCells(); if (tc) { const h = this.tableHit(tc, p); this._thit = h; return h ? (h.k === 'tmove' ? 'move' : h.k === 'tscale' ? ((this._sh = 'se'), 'scale') : 'tableact') : null; } } /* v0.39: tabela no modo células */
    const tx1 = small < 70 && inBox && this.selTextOne(); /* v2.42.0: texto de uma linha: bem em cima da alça vale a alça, mesmo dentro da caixa */ if (!(small < 70 && inBox) || tx1) { let best = null, bd = tx1 ? 13 : small < 70 ? 20 : 26; for (const [h, x, y] of this.selHandles(box)) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = h; } } if (best) { this._sh = best; return 'scale'; } }
    if (Math.hypot(p.x - (box.x + box.w / 2), p.y - (box.y - 34)) < 24) return 'rotate';
    if (p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h) return 'move';
    return null;
  },
  drawLasso() {
    this.liveOn(); const a = this.action, c = this.lctx, d = this.dpr; this.clearLive(); c.setTransform(d, 0, 0, d, 0, 0);
    c.beginPath(); this.lassoPoly(a).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
    if (a.mode === 'shot') { c.fillStyle = 'rgba(236,72,153,.08)'; c.fill(); c.setLineDash([7, 4]); c.strokeStyle = '#ec4899'; c.lineWidth = 2; c.stroke(); c.setLineDash([]); return; }

    c.fillStyle = UI_ACCA(.08); c.fill(); c.setLineDash([5, 5]); c.strokeStyle = UI_ACC; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
  },
  endLasso(a) {
    this.clearLive(); const page = this.note.pages[a.pi]; if (!page) return;
    if (!a._one && a.mode !== 'shot' && this.flowOk() && a.pts.length > 1) { /* v1.76: laço que passa por mais de uma página seleciona em todas */
      const pis = new Set(); for (const [x, y] of this.lassoPoly(a)) { const w = this.toWorld(x, y), i = this.pageIndexAt(w.x, w.y); if (i >= 0) pis.add(i); }
      if (pis.size > 1) { const lo = Math.min(...pis), hi = Math.max(...pis), ids = new Set(); let one = null, cnt = 0;
        for (let i = lo; i <= hi; i++) { this.endLasso({ ...a, pi: i, _one: true }); if (this.sel && this.sel.ids.size) { cnt++; one = this.sel; for (const id of this.sel.ids) ids.add(id); } }
        this.sel = null; if (cnt === 1) this.sel = one; else if (cnt > 1) this.msel = ids; this.requestRender(); return; } }
    if (a.mode === 'shot') { const L = Store.settings.tools.lasso; L.mode = 'free'; Store.saveSettings(); UI.renderOptions(); return this.captureArea(a.pi, this.lassoPoly(a)); } /* v0.25: depois do print o laço volta a ser o livre */
    const canSel = (e) => !uiTag(e) && (!e.lock || (Store.settings.tools.lasso || {}).locked);
    const toL = ([x, y]) => { const w = this.toWorld(x, y), l = this.local(a.pi, w.x, w.y); return [l.x, l.y]; };
    let len = 0; for (let i = 1; i < a.pts.length; i++) len += Math.hypot(a.pts[i][0] - a.pts[i - 1][0], a.pts[i][1] - a.pts[i - 1][1]);
    let ids = [];
    if (len < 14) { // toque: seleciona o elemento sob o dedo/caneta
      const [x, y] = toL(a.pts[0]);
      for (let i = page.elements.length - 1; i >= 0; i--) if (canSel(page.elements[i]) && hitElement(page.elements[i], x, y, 8 / this.cam.z)) { ids = [page.elements[i].id]; break; }
      if (a.ptype === 'touch' && this.tableFingerLock()) ids = ids.filter((id) => { const e = page.elements.find((x) => x.id === id); return !e || e.type !== 'table'; }); /* v1.4.1 */
      /* v2.6: tocar DENTRO de uma célula não seleciona a tabela (só a linha da grade, o laço em volta ou o botãozinho do canto) */
    } else if ((Store.settings.tools.lasso || {}).pick === 'touch') { /* v0.58: "passar por cima" */
      if (a.mode === 'rect') { /* retângulo: tudo que tiver alguma parte dentro */
        const poly = this.lassoPoly(a).map(toL), xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]), R = { x: Math.min(...xs), y: Math.min(...ys) }; R.w = Math.max(...xs) - R.x; R.h = Math.max(...ys) - R.y;
        ids = page.elements.filter((e) => { if (!canSel(e)) return false; const b = elBBox(e); if (!rectsHit(b, R)) return false; if (e.sticky && !e.folded && R.x > b.x && R.y > b.y && R.x + R.w < b.x + b.w && R.y + R.h < b.y + b.h) return false; /* v1.8: retângulo dentro do post-it não o pega */ if (e.type === 'stroke') { for (let i = 0; i < e.pts.length; i += 3) if (e.pts[i] >= R.x && e.pts[i] <= R.x + R.w && e.pts[i + 1] >= R.y && e.pts[i + 1] <= R.y + R.h) return true; return false; } return true; }).map((e) => e.id); /* formas, textos, imagens: a caixa encostar já basta */
      } else { /* v0.58.1 livre: o laço fechado de sempre, mas basta ENCOSTAR — entra o que tiver alguma parte dentro ou que o contorno do laço cruzar (a 4 px de tela) */
        const poly = this.lassoPoly(a).map(toL), tol = 4 / this.cam.z, P = [], C = [...poly, poly[0]];
        for (let i = 0; i + 1 < C.length; i++) { P.push(C[i]); const nx = C[i + 1], n = Math.min(30, Math.floor(Math.hypot(nx[0] - C[i][0], nx[1] - C[i][1]) / (tol * 0.8))); for (let k = 1; k < n; k++) P.push([C[i][0] + ((nx[0] - C[i][0]) * k) / n, C[i][1] + ((nx[1] - C[i][1]) * k) / n]); }
        const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1]), R = { x: Math.min(...xs) - tol, y: Math.min(...ys) - tol }; R.w = Math.max(...xs) - R.x + tol; R.h = Math.max(...ys) - R.y + tol;
        ids = page.elements.filter((e) => {
          if (!canSel(e)) return false; const b = elBBox(e); if (!rectsHit(b, R)) return false;
          if (e.type === 'stroke') { for (let i = 0; i < e.pts.length; i += 3) if (pointInPoly(e.pts[i], e.pts[i + 1], poly)) return true; }
          else if (elInLasso(e, poly)) return true;
          if (e.sticky && !e.folded) return false; /* v1.8: post-it aberto só pela borda (como a tabela) */
          for (const [x, y] of P) if (x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol && hitElement(e, x, y, tol)) return true;
          return false;
        }).map((e) => e.id);
      }
    } else {
      const poly = this.lassoPoly(a).map(toL);
      ids = page.elements.filter((e) => canSel(e) && elInLasso(e, poly)).map((e) => e.id);
    }
    this.sel = ids.length ? { pageId: page.id, ids: new Set(ids) } : null; this.expandGroups();
    if (len < 14 && ids.length === 1) this._lastTap = { id: ids[0], t: performance.now() };
    this.requestRender();
  },
  deleteSel() { const page = this.pageById(this.sel.pageId); for (const e of this.selWithAtt()) if (!e.lock) this.recRemove(page, e); this.sel = null; this.opCommit(); }, /* v1.7: a escrita do post-it vai junto */
  copySel(record = true) { const els = this.selWithAtt(true); if (!els.length) return; this.clip = clone(els); if (record) { Clips.add(els); toast(els.length === 1 ? 'Copiado e salvo na biblioteca' : `${els.length} itens copiados e salvos na biblioteca`, 1400); } UI.renderOptions(); },
  cutSel() { this.copySel(); this.deleteSel(); },
  duplicateSel() { const keep = this.clip; this.copySel(false);
    /* v1.55.0: tabela duplicada vai para baixo (ou ao lado) da original, sem se sobrepor — em cima, a escrita das duas se misturava. v2.77.1: e só onde a folha está livre (freeSpot) */
    let dx = 20, dy = 20, T = 0; const page = this.sel && this.pageById(this.sel.pageId);
    if (page && this.clip && this.clip.some((e) => e.type === 'table')) { const q = this.freeSpot(page, bboxUnion(this.clip)); dx = q.dx; dy = q.dy; T = 1; }
    this.paste(dx, dy); this.clip = keep || this.clip; if (T) this.showSel(); },
  /* v2.77.1 (relato de 30/12/2026: a cópia "cai em cima do tópico que eu já escrevi"): lugar livre para a cópia de b — logo abaixo, ao lado, o primeiro vão mais para baixo ou, por fim, qualquer vão da folha.
     Anda em quadradinhos inteiros, para a escrita copiada continuar na linha. Folha cheia: abaixo se couber, senão ao lado */
  freeSpot(page, b, gap = 24) {
    const inf = this.note.mode === 'infinite', W = inf ? Infinity : page.w || Infinity, H = inf ? Infinity : page.h || Infinity, sx = this.nudgeStep(page, 0), sy = this.nudgeStep(page, 1), up = (v, k) => Math.ceil(v / k - 1e-6) * k;
    const B = []; for (const e of page.elements) { if (e.type === 'image' && e.lock) continue; const q = elBBox(e); if (q) B.push(q); } /* imagem presa = fundo */
    const fits = (dx, dy) => (!dx || (b.x + dx + b.w <= W && b.x + dx >= 0)) && b.y + dy + b.h <= H && b.y + dy >= 0, hits = (dx, dy, m) => B.filter((q) => q.x < b.x + dx + b.w + m && q.x + q.w > b.x + dx - m && q.y < b.y + dy + b.h + m && q.y + q.h > b.y + dy - m);
    const down = { dx: 0, dy: up(b.h + gap, sy) }, side = { dx: up(b.w + gap, sx), dy: 0 }, m = 6; for (const q of [down, side]) if (fits(q.dx, q.dy) && !hits(q.dx, q.dy, m).length) return q;
    const top = -Math.floor(b.y / sy) * sy; for (const [col, y0] of [[0, down.dy], [side.dx, 0], [-side.dx, 0], [side.dx, top], [0, top], [-side.dx, top]]) for (let dy = y0, i = 0; i < 400 && fits(col, dy); i++) { const h = hits(col, dy, m); if (!h.length) return { dx: col, dy }; dy = Math.max(dy + sy, up(Math.max(...h.map((q) => q.y + q.h)) + gap - b.y, sy)); }
    return fits(0, down.dy) || !fits(side.dx, 0) ? down : side;
  },
  /* a seleção ficou fora da tela: a folha anda até ela aparecer */
  showSel() {
    const pi = this.sel ? this.pageIdx(this.pageById(this.sel.pageId)) : -1, b = pi >= 0 && bboxUnion(this.selElements()); if (!b || !this.camTo) return;
    const z = this.cam.z, a = this.local(pi, this.cam.x, this.cam.y), w = this.W / z, h = this.H / z, mx = Math.min(130 / z, w / 4), my = Math.min(110 / z, h / 4);
    const go = (p0, len, v0, view, m) => (p0 >= v0 + m && p0 + len <= v0 + view - m ? 0 : len > view - 2 * m || p0 < v0 + m ? p0 - v0 - m : p0 + len - v0 - view + m), dx = go(b.x, b.w, a.x, w, mx), dy = go(b.y, b.h, a.y, h, my);
    if (dx || dy) this.camTo(this.cam.x + dx, this.cam.y + dy);
  },
  paste(offset, offY) {
    if (!this.clip || !this.clip.length) return toast('Nada para colar');
    const pi = this.sel ? this.pageIdx(this.pageById(this.sel.pageId)) : this.currentPageIndex(); const page = this.note.pages[pi];
    const b = bboxUnion(this.clip); let dx, dy;
    if (offset || offY) { dx = offset || 0; dy = offY ?? offset; }
    else { const c = this.toWorld(this.W / 2, this.H / 2), l = this.local(pi, c.x, c.y); dx = l.x - (b.x + b.w / 2); dy = l.y - (b.y + b.h / 2); }
    const ids = [], gm = {}, was = page.elements.slice();
    for (const e of this.clip) { let n = transformEl({ ...clone(e), id: uid() }, { ox: 0, oy: 0, sx: 1, sy: 1, dx, dy }); if (n.type === 'table') n = Tables.keepOut(was, n); /* v2.77.1: o que já estava na folha não vira da tabela colada */ if (n.grp) n.grp = gm[n.grp] || (gm[n.grp] = uid()); ids.push(n.id); this.recAdd(page, n); } /* v1.55.0: cópia ganha grupo próprio */
    this.opCommit(); this.sel = { pageId: page.id, ids: new Set(ids) }; if (this.tool !== 'lasso') UI.setTool('lasso', true); this.requestRender();
  },
  /* cola com o centro no ponto da tela (sx, sy), na página que está ali */
  pasteAt(els, sx, sy) {
    if (!els || !els.length || !this.note) return;
    const w = this.toWorld(sx, sy); let pi = this.pageIndexAt(w.x, w.y, true); if (pi < 0) pi = this.currentPageIndex();
    const page = this.note.pages[pi], l = this.local(pi, w.x, w.y), b = bboxUnion(els), dx = l.x - (b.x + b.w / 2), dy = l.y - (b.y + b.h / 2), ids = [], gm = {}, was = page.elements.slice();
    for (const e of els) { let n = transformEl({ ...clone(e), id: uid() }, { ox: 0, oy: 0, sx: 1, sy: 1, dx, dy }); if (n.type === 'table') n = Tables.keepOut(was, n); delete n.lock; if (n.grp) n.grp = gm[n.grp] || (gm[n.grp] = uid()); ids.push(n.id); this.recAdd(page, n); }
    this.opCommit(); this.sel = { pageId: page.id, ids: new Set(ids) }; if (this.tool !== 'lasso') UI.setTool('lasso', true); this.requestRender();
  },
  pasteElements(els) { const keep = this.clip; this.clip = clone(els); this.paste(); this.clip = keep; UI.renderOptions(); },
  /* recortar imagem: direto na página (js/crop.js) */
  /* v2.9.0: degradê nos itens selecionados — formas (contorno, Fades.drawShape) e traços da caneta (Fades.draw), no modo "dentro do
     traço" ('len'): começa na 1ª cor e continua de um item para o outro na ordem da página (como letras seguidas). Texto e
     marca-texto ficam como estão. Um passo no desfazer. */
  fadeable(e) { return !e.lock && !e.bucket /* v2.39.0: o balde não tem contorno para o degradê */ && ((e.type === 'shape' && e.width > 0 && !!Fades.shapeOutline(e)) || (e.type === 'text' && !e.sticky && !e.tw) || e.type === 'table' || (e.type === 'stroke' && e.tool === 'pen' && e.pts && e.pts.length >= 3)); },
  /* v2.43.0: f = null tira; f.lin = atravessa o item na direção f.a; f.lin ausente e f.o presente = corre pelo contorno. Reta, seta, linha aberta e
     traço da caneta sempre correm pela linha. Sem nenhum dos dois (paleta): cada tipo no seu padrão. Um passo no desfazer. */
  fadeTo(f) {
    if (!this.sel) return; const page = this.pageById(this.sel.pageId); let o = 0, n = 0; const p = (f && f.p) || 200, cyc = f ? p * f.c.length : 1;
    for (const e of this.selElements()) {
      if (!this.fadeable(e)) continue; const m = { ...e }; n++; if (!f) { delete m.fade; this.recReplace(page, e, m); continue; }
      if (e.type === 'table') { this.recReplace(page, e, Tables.repaint(e, f.c[0], Fades.lin(f.c, f.lin ? f.a || 0 : 45))); continue; } /* v2.57: título junto */
      const box = e.type === 'text', across = box || (Fades.closed(e) && (f.lin || f.o == null));
      m.color = f.c[0];
      if (e.type === 'text' && m.spans) { m.spans = m.spans.map((s) => { const q = { ...s }; delete q.c; return q; }); if (!m.spans.some((s) => Object.keys(s).length > 1)) delete m.spans; }
      if (across) m.fade = Fades.lin(f.c, f.lin ? f.a || 0 : e.type === 'text' ? 0 : 45); else { m.fade = { c: f.c.slice(), p, o: Math.round(o * 10) / 10 }; o = (o + (e.type === 'shape' ? Fades.shapeLen(e) : Fades.len(e.pts))) % cyc; }
      this.recReplace(page, e, m);
    }
    if (n) { this.opCommit(); this.requestRender(); } if (f) this.tableTint(f.c);
  },
  /* v2.66: pintou UMA tabela → é a cor das próximas do grupo */
  tableTint(c) { const L = this.selElements(); if (L.length === 1 && L[0].type === 'table' && !L[0].lock) Tables.setColor(c); },
  /* v2.39.0: `alpha` (0–1) = opacidade escolhida na janela de cor; só a tinta do balde usa à parte (vira `fillA`). Cor tocada na paleta vem sem
     alpha e mantém a transparência que a tinta já tinha */
  recolorSel(color, alpha) {
    const page = this.pageById(this.sel.pageId);
    for (const e of this.selElements()) if (e.type === 'table' && !e.lock) this.recReplace(page, e, Tables.repaint(e, color)); /* v2.48.1: na tabela, a cor das linhas (o título sem cor própria acompanha) */
    else if (!e.lock && ['stroke', 'shape', 'text'].includes(e.type) && !e.sticky) { /* v1.7: post-it muda pela cor do papel */ const { fade, ...r } = e; this.recReplace(page, e, e.bucket ? { ...r, color: color.slice(0, 7), fill: color.slice(0, 7), fillA: alpha ?? r.fillA } : { ...r, color }); } /* v2.26.1: área da lata de tinta troca o preenchimento */ /* v0.38: cor nova tira o degradê */
    this.opCommit(); this.tableTint(color);
  },
  /* v1.84: preenchimento das formas selecionadas — patch {fill: cor|null, fillA: 0–1}; entra no desfazer */
  fillSel(patch) {
    const page = this.pageById(this.sel.pageId);
    for (const e of this.selElements()) { if (e.lock || e.bucket || e.type !== 'shape' || ['line', 'arrow'].includes(e.kind) || (e.kind === 'poly' && !e.closed) || e.kind === 'path') continue; const n = { ...e, ...patch }; if (!n.fill) { n.fill = null; delete n.fillA; } else if (n.fillA == null || n.fillA >= 1) delete n.fillA; this.recReplace(page, e, n); }
    this.opCommit();
  },
  /* v0.27: moldura de caixas de texto e imagens — fn(moldura atual ou null) → nova moldura (null = sem); cada mudança entra no desfazer */
  frameSel(fn) {
    const page = this.pageById(this.sel.pageId);
    for (const e of this.selElements()) if (!e.lock && ((e.type === 'text' && !e.sticky) || e.type === 'image')) { const f = fn(e.frame || null), n = { ...(f ? txAuto(e) : e) }; if (f) n.frame = f; else delete n.frame; this.recReplace(page, e, n); }
    this.opCommit(); this.requestRender();
  },
  /* v2.56.0: espelhar a seleção no próprio lugar (v = cima ↔ baixo; senão, um lado ↔ outro). O que está dentro de uma tabela anda com ela, sem virar */
  mirrorSel(v) {
    if (!this.sel) return; const page = this.pageById(this.sel.pageId), els = this.selElements().filter((e) => !e.lock && !uiTag(e)), b = bboxUnion(els.map((e) => (e.type === 'text' ? txAuto(e) : e))); if (!b) return; const c = v ? b.y + b.h / 2 : b.x + b.w / 2, done = new Set();
    for (const T of els.filter((e) => e.type === 'table')) { const n = mirrorEl(T, v, c), t = { ox: 0, oy: 0, sx: 1, sy: 1, dx: n.x - T.x, dy: n.y - T.y }; for (const x of Tables.attached(page, T)) if (!done.has(x.id)) { done.add(x.id); this.recReplace(page, x, transformEl(x, t)); } done.add(T.id); this.recReplace(page, T, n); }
    for (const e of els) if (!done.has(e.id)) this.recReplace(page, e, mirrorEl(e.type === 'text' ? txAuto(e) : e, v, c));
    this.opCommit(); this.requestRender();
  },
  widthSel(fn) { // fn(largura atual) → nova largura; cada mudança entra no desfazer
    const page = this.pageById(this.sel.pageId);
    for (const e of this.selElements()) if (!e.lock && (e.type === 'stroke' || e.type === 'shape')) { const w = fn(e.width); if (w !== e.width) this.recReplace(page, e, { ...e, width: w }); }
    this.opCommit(); this.requestRender();
  },
  /* v0.34.2: tipo de linha da seleção (traços da caneta e formas; marca-texto fica como está) — um passo no desfazer */
  dashSel(k) {
    const page = this.pageById(this.sel.pageId);
    for (const e of this.selElements()) if (!e.lock && ((e.type === 'stroke' && e.tool === 'pen') || e.type === 'shape') && (e.dash || 'solid') !== k) { const n = { ...e }; if (k === 'solid') delete n.dash; else n.dash = k; this.recReplace(page, e, n); }
    this.opCommit(); this.requestRender();
  },
  orderSel(front) {
    const page = this.pageById(this.sel.pageId), els = this.selWithAtt(); /* v1.7: post-it leva a escrita junto (continua por cima dele) */
    for (const e of els) this.recRemove(page, e);
    els.forEach((e, k) => this.recAdd(page, e, front ? page.elements.length : k));
    this.opCommit();
  },

  /* --- Formas --- */
  startShape(base, w) {
    const pi = this.pageIndexAt(w.x, w.y, this.note.mode === 'infinite'); if (pi < 0) return;
    const st = Store.settings.tools.shape, l = this.local(pi, w.x, w.y);
    this.action = { ...base, kind: 'shape', pi, el: { id: uid(), type: 'shape', kind: st.kind, x1: l.x, y1: l.y, x2: l.x, y2: l.y, color: st.color, width: st.width, fill: st.fill ? st.fillColor : null, ...(st.fill && st.fillA != null && st.fillA < 1 ? { fillA: st.fillA } : {}), dash: st.dash || 'solid' } };
    /* v1.87: cor em degradê também na ferramenta de formas (na linha) */
    if (typeof Fades !== 'undefined' && Fades.active(st)) { const f0 = { tool: 'pen' }; Fades.begin(f0, st); const e = this.action.el; e.color = f0.color || e.color; if (f0.fade && Fades.closed({ ...e, type: 'shape' })) e.fade = Fades.lin(f0.fade.c); /* v2.43.0: forma fechada = atravessando */ else if (f0.fade) { e.fade = { c: f0.fade.c, p: f0.fade.p, o: f0.fade.o }; this.action.fade = f0.fade; this.action.fadeDef = f0.fadeDef; } }
  },
  moveShape(w) {
    const a = this.action, l = this.local(a.pi, w.x, w.y); let { x, y } = l; const e = a.el;
    const ln = e.kind === 'line' || e.kind === 'arrow'; if (ln) { if (!a.ls) { a.ls = LineSnap.prep(this, a.pi); [a.sx, a.sy] = LineSnap.start(a.ls, e.x1, e.y1); } a.el = { ...e, ...LineSnap.tip(a.ls, a.sx, a.sy, x, y) }; }
    else if (Store.settings.angleSnap !== false) { // quase quadrado/círculo/equilátero → exato, preso no canto inicial
      const w = Math.abs(x - e.x1), h = Math.abs(y - e.y1), sx = Math.sign(x - e.x1) || 1, sy = Math.sign(y - e.y1) || 1;
      if (e.kind === 'triangle') { const eq = w * 0.866; if (w && Math.abs(h - eq) / eq < 0.1) y = e.y1 + sy * eq; }
      else if (w && h && Math.abs(w - h) / Math.max(w, h) < 0.1) { const m = Math.max(w, h); x = e.x1 + sx * m; y = e.y1 + sy * m; }
    }
    if (!ln) a.el = { ...e, x2: x, y2: y };
    this.liveOn(); this.clearLive(); this.pageTf(this.lctx, a.pi); drawElement(this.lctx, a.el); if (ln) LineSnap.draw(this.lctx, a.ls, a.el);
  },
  endShape(a) {
    this.clearLive(); const e = a.el;
    if (Math.hypot(e.x2 - e.x1, e.y2 - e.y1) * this.cam.z < 4) return;
    if (a.fade && a.fadeDef) { const cyc = a.fade.p * a.fade.c.length; a.fadeDef.o = (a.fade.o + Fades.shapeLen(e)) % cyc; Store.saveSettings(); } /* v1.87 */
    this.recAdd(this.note.pages[a.pi], e); this.opCommit();
  },

  /* --- Tabela --- */
  startTable(base, w) {
    const pi = this.pageIndexAt(w.x, w.y, this.note.mode === 'infinite'); if (pi < 0) return;
    const l = this.local(pi, w.x, w.y);
    this.action = { ...base, kind: 'table', pi, l0: l, el: null };
  },
  tableFrom(st, x1, y1, x2, y2) { const { _w, _h, ...sp } = Tables.spec(st); return Tables.up({ id: uid(), type: 'table', x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), ...sp }); }, /* v1.44: estrutura do painel ou modelo salvo */
  moveTable(w) {
    const a = this.action, l = this.local(a.pi, w.x, w.y);
    a.el = this.tableFrom(Store.settings.tools.table, a.l0.x, a.l0.y, l.x, l.y);
    this.liveOn(); this.clearLive(); this.pageTf(this.lctx, a.pi); drawElement(this.lctx, a.el);
  },
  endTable(a) {
    this.clearLive(); const st = Store.settings.tools.table, page = this.note.pages[a.pi];
    let el = a.el;
    if (!el || el.w * this.cam.z < 30 || el.h * this.cam.z < 20) { // toque: tamanho padrão
      const sp = Tables.spec(st), maxW = this.note.mode === 'infinite' ? 900 : page.w - 40; let W = Math.min(sp._w || sp.cols * 130, maxW), H = sp._h ? sp._h * (W / (sp._w || W)) : sp.rows * 40; /* v1.44: modelo salvo volta no tamanho em que foi salvo */
      const inf = this.note.mode === 'infinite', x = inf ? a.l0.x : clamp(a.l0.x, 20, Math.max(20, page.w - W - 20)), y = inf || !page.h ? a.l0.y : clamp(a.l0.y, 0, Math.max(0, page.h - H - 20)); /* v2.66: tocar perto da beirada não deixa a tabela sair da folha */
      el = this.tableFrom(st, x, y, x + W, y + H);
    }
    this.recAdd(page, el); this.opCommit();
    UI.setTool('lasso', true); this.sel = { pageId: page.id, ids: new Set([el.id]) }; this.requestRender();
  },

  /* --- Texto --- */
  /* textAt, openTextEditor, positionText e commitText ficam em textbox.js */

  /* --- Botões da caneta --- */
  penSigs(buttons) { const out = []; for (const bit of [2, 4, 8, 16, 32]) if (buttons & bit) out.push('pen:' + bit); return out; },
  penHoldTool(buttons) { const M = Store.settings.penMap || {}; for (const sg of this.penSigs(buttons)) { const a = M[sg]; if (a === 'eraser' || a === 'lasso' || a === 'highlighter') return a; } return null; },
  penClickHeld(e) { const M = Store.settings.penMap || {}; return this.penSigs(e.buttons).some((sg) => ['undo', 'redo', 'toggle', 'read', 'hyphen', 'hyphenDirect', 'gotoPage', 'stamps'].includes(M[sg]) || !!M[sg + ':2']); },
  penButtons(e) {
    if (e.pointerType !== 'pen') return;
    const b = e.type === 'pointerup' ? e.buttons & ~1 : e.buttons & ~1;
    if (PenCapture.active) { if (b) PenCapture.got(this.penSigs(b)[0]); this.penBtns = b; return; }
    if (!this.note || $('#editor').classList.contains('hidden')) { this.penBtns = b; return; }
    const rising = b & ~this.penBtns; this.penBtns = b;
    for (const sg of this.penSigs(rising)) this.firePenSig(sg);
  },
  firePenSig(sg) {
    if (PenCapture.active) return PenCapture.got(sg);
    const M = Store.settings.penMap || {}, now = performance.now();
    /* v1.42: dois toques rápidos no mesmo botão (penMap[sg + ':2']). Com ação de um toque no mesmo botão, ela espera 380 ms para ver se vem o 2º */
    if (M[sg + ':2']) {
      const pd = this._sigDbl;
      if (pd && pd.sg === sg && now - pd.t < 380) { if (now - pd.t < 40) return; clearTimeout(pd.timer); this._sigDbl = null; return this.penAction(M[sg + ':2'], true); }
      if (pd) clearTimeout(pd.timer);
      this._sigDbl = { sg, t: now, timer: M[sg] ? setTimeout(() => { this._sigDbl = null; this.penAction(M[sg]); }, 380) : null };
      return;
    }
    this.penAction(M[sg]);
  },
  penAction(a, force) {
    const now = performance.now();
    if (!force && now - (this._lastSig || 0) < 250) return; // evita disparo duplo (botão + menu de contexto)
    if (a === 'stamps') { this._lastSig = now; const t = 'pl:carimbo-texto'; if (typeof Plugins !== 'undefined' && !Plugins.tools.some((x) => x.id === t)) return toast('O carimbo de texto está desligado (Configurações → Ferramentas próprias)', 2500); if (this.tool === t) UI.setTool(this._preStamp && this._preStamp !== t ? this._preStamp : 'pen', true); else { this._preStamp = this.tool; UI.setTool(t, true); } return; } /* v1.42: ir para os carimbos (e voltar) */
    if (a === 'undo') { this._lastSig = now; this.undo();  }
    else if (a === 'redo') { this._lastSig = now; this.redo();  }
    else if (a === 'toggle') { this._lastSig = now; const t = this.tool === 'eraser' ? (this._prevTool || 'pen') : 'eraser'; if (t === 'eraser') this._prevTool = this.tool; UI.setTool(t, true); }
    else if (a === 'read') { this._lastSig = now; this.setReadOnly(!this.readOnly); }
    else if (a === 'hyphen') { this._lastSig = now; if (this._qk) this.closeQuick(); else this.openQuick(); } /* v0.45: telinha do atalho rápido (hífen / tópico / romano) */
    else if (a === 'gotoPage') { this._lastSig = now; if ($('#popRoot .gp-pop')) closePop(); else GoPage.open(); } /* v0.48 */
    else if (a === 'hyphenDirect') { this._lastSig = now; if (this._hyArm && this._hyArm.kind === 'hyphen' && !this._hyArm.panel) { this._hyArm = null;  } else { if (this._qk) this.closeQuick(); this._hyArm = { t: now, kind: 'hyphen' }; hint('hyphen', 'Hífen: toque no quadrado com a caneta', 1400); } } /* v0.47.1: hífen direto, sem telinha (antes 'bullet' = tópico) */
  },
  setReadOnly(v) {
    this.readOnly = v; this.commitText(); this.sel = null; $('#editor').classList.toggle('reading', v);
    const b = $('#btnRead'); if (b) b.classList.toggle('soft-on', v);
    toast(v ? 'Modo leitura: a caneta só rola a página' : 'Modo de edição', 1400); this.requestRender();
  },
  toggleBookmark() {
    if (this.note.mode === 'infinite') return toast('Notas em tela infinita não têm páginas');
    const p = this.note.pages[this.currentPageIndex()]; p.bookmark = !p.bookmark; this.markChanged(); this.updateHud();
    toast(p.bookmark ? 'Página marcada' : 'Marcador removido', 1000);
  },
  /* destaque amarelo da busca: flashRects(página, [retângulos], ir até lá) ou flashRects([[página, ret], …]) para vários */
  flashRects(pi, rects, go = false, hold = false) {
    const oldT = this.flash && this.flash.terms; if (oldT && typeof Tec !== 'undefined') setTimeout(() => Tec.termsPill(this.note, oldT.pg), 0); /* v1.88.1: o 🔎 Termos apaga quando a marca dele sai */
    if (pi == null) { this.flash = null; return this.requestRender(); }
    const items = Array.isArray(pi) ? pi : rects.map((r) => [pi, r]);
    this.flash = { items, t0: performance.now(), hold };
    if (go && items.length && this.note.mode !== 'infinite') {
      const [i, r] = items[0], o = this.layout[i]; if (o) {
        const z = this.cam.z < 0.6 ? 1 : this.cam.z; this.cam.z = z;
        this.cam.x = o.x + r.x + r.w / 2 - this.W / 2 / z; this.cam.y = o.y + r.y + r.h / 2 - this.H / 2 / z; this.clampCam();
      }
    } else if (go && items.length) { const [, r] = items[0]; this.cam.x = r.x + r.w / 2 - this.W / 2 / this.cam.z; this.cam.y = r.y + r.h / 2 - this.H / 2 / this.cam.z; }
    this.requestRender();
  },
  drawFlash(ctx) {
    const f = this.flash; if (!f) return;
    const age = performance.now() - f.t0, life = f.hold === 'keep' || f.hold === 'terms' ? Infinity : f.hold ? 8000 : 4500; if (age > life) { this.flash = null; return; } /* v0.28: 'keep' = resultado do PDF fica marcado até tocar na página */
    const a = age < life - 1200 ? 1 : (life - age) / 1200, pulse = age < 900 ? 0.5 + 0.5 * Math.abs(Math.sin(age / 150)) : 1;
    /* v1.92: marcas que ficam (busca no PDF, 🔎 Termos) saem sozinhas quando a página delas some da tela (rolou para longe) */
    if (life === Infinity && age > 1500 && !this._flashOff) { const z = this.cam.z, vx = this.cam.x, vy = this.cam.y, vw = this.W / z, vh = this.H / z, m = 0.35;
      const vis = f.items.some(([pi, r]) => { const o = this.layout[pi]; if (!o) return false; const x = o.x + r.x, y = o.y + r.y; return x + r.w > vx - vw * m && x < vx + vw * (1 + m) && y + r.h > vy - vh * m && y < vy + vh * (1 + m); });
      if (!vis) { this._flashOff = 1; setTimeout(() => { this._flashOff = 0; if (this.flash === f) this.flashRects(null); }, 0); return; } }
    /* v1.92: estilo de marca-texto (pedido: "barras muito grossas") — faixa amarela translúcida um pouco menor que a linha, sem contorno,
       com um traço fino embaixo; pisca de leve só no começo */
    ctx.save();
    for (const [pi, r] of f.items) {
      if (!this.layout[pi]) continue; this.pageTf(ctx, pi);
      const ins = Math.min(r.h * 0.1, 3), y = r.y + ins, h = Math.max(1, r.h - 2 * ins), px = 1 / this.cam.z;
      ctx.globalAlpha = a; ctx.fillStyle = `rgba(255,214,10,${0.22 + 0.14 * pulse})`;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(r.x - px, y, r.w + 2 * px, h, Math.min(3 * px + 1, h / 3)) : ctx.rect(r.x, y, r.w, h); ctx.fill();
      ctx.fillStyle = 'rgba(217,119,6,.85)'; ctx.fillRect(r.x, y + h - 1.5 * px, r.w, 1.5 * px);
    }
    ctx.restore(); if (life !== Infinity || age < 1200) this.requestRender();
  },
  focusElement(pi, id) {
    const page = this.note.pages[pi]; if (!page) return; const e = page.elements.find((x) => x.id === id);
    if (!e) return this.goToPage(pi);
    const b = elBBox(e), o = this.layout[pi];
    this.cam.x = o.x + b.x + b.w / 2 - this.W / 2 / this.cam.z; this.cam.y = o.y + b.y + b.h / 2 - this.H / 2 / this.cam.z; this.clampCam();
    if (this.tool !== 'lasso') UI.setTool('lasso', true);
    this.sel = { pageId: page.id, ids: new Set([id]) }; this.requestRender();
  },

  /* --- Imagens --- */
  async insertImage(file) {
    if (!file) return;
    try {
      let bmp = await createImageBitmap(file); let blob = file;
      const max = 2200;
      if (bmp.width > max || bmp.height > max || file.size > 2.5e6) {
        const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const cv = document.createElement('canvas');
        cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
        blob = await new Promise((r) => cv.toBlob(r, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88));
        bmp = await createImageBitmap(blob);
      }
      const id = await Store.putBlob(blob); ImgCache.map.set(id, bmp);
      const pi = this.currentPageIndex(), page = this.note.pages[pi];
      const c = this.toWorld(this.W / 2, this.H / 2), l = this.local(pi, c.x, c.y);
      const maxW = (this.note.mode === 'infinite' ? this.W / this.cam.z : page.w) * 0.6;
      const w = Math.min(maxW, bmp.width), h = w * bmp.height / bmp.width;
      const el = { id: uid(), type: 'image', x: l.x - w / 2, y: l.y - h / 2, w, h, blobId: id };
      this.recAdd(page, el); this.opCommit();
      UI.setTool('lasso', true); this.sel = { pageId: page.id, ids: new Set([el.id]) }; this.requestRender();
    } catch (e) { console.error(e); toast('Não foi possível abrir a imagem'); }
  },

  /* --- Plugins --- */
  callPlugin(fn, e, p) {
    const a = this.action, t = a.plugin; if (!t[fn]) return;
    const w = this.toWorld(p.x, p.y), l = this.local(a.pi, w.x, w.y);
    try { t[fn]({ x: l.x, y: l.y, pressure: e.pressure || 0.5, pointerType: e.pointerType, screenX: p.x, screenY: p.y }, Plugins.api(a.pi, t.owner)); }
    catch (err) { console.error(err); toast('O plugin ' + t.name + ' falhou. ' + whyMsg(err), 4000); }
  },

  /* ---------- Páginas ---------- */
  addPage(after = this.currentPageIndex(), page) {
    const ref = this.note.pages[after] || this.note.pages[0];
    const p = page || newPage(ref.pdf ? 794 : ref.w, ref.pdf ? 1123 : ref.h, ref.pdf ? null : ref.template ? clone(ref.template) : null);
    this.recPages(() => this.note.pages.splice(after + 1, 0, p)); this.afterPagesChanged(); this.goToPage(after + 1); return p;
  },
  afterPagesChanged() { this.computeLayout(); this.clampCam(); this.markChanged(); this.requestRender(); },
  goToPage(i) {
    if (this.note.mode === 'infinite') return; const o = this.layout[i]; if (!o) return;
    this.cam.y = o.y - 16 / this.cam.z; this.clampCam(); this.requestRender();
  },
};
