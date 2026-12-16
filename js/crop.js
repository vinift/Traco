/* ===== v0.19 — recorte de imagem direto na página =====
   "Recortar imagem" (barra do laço) mostra a imagem inteira, apagadinha, no próprio lugar, com a moldura do recorte e 8 alças.
   Arraste as alças (caneta ou dedo) ou o meio da moldura; tocar na parte apagada desenha uma moldura nova.
   Fora da imagem o dedo continua rolando e dando zoom.
   Aplicar: ✓, Enter ou tocar fora da imagem. Cancelar: ✕, Esc ou desfazer.
   O recorte fica em frações da imagem original (e.crop), então dá para desfazer ou mudar depois sem perder nada. */

const BR_CURVE = 5; /* v1.4.0: curvatura padrão do colchete do toque duplo (% do quadrado; antes 18), a pedido */
/* v1.4.0: ajustes dos atalhos rápidos guardados por grupo/subgrupo de caneta (S.quickByGroup[grupo] = {chave: valor}). Quem está em uso
   fica nas chaves normais de Store.settings; ao trocar de grupo (qkSync) o conjunto atual é guardado e o do grupo novo é carregado.
   Grupo nunca usado começa com os ajustes de agora. A contagem (I, II…, 1, 2…, a, b…) continua por nota. */
const QK_KEYS = ['quickKind', 'quickTab', 'hyphenLen', 'hyphenDrop', 'bulletSize', 'bulletDrop', 'arrowLen', 'arrowDrop', 'arrowHead', 'boxSize', 'boxDrop', 'romanSize', 'romanDrop', 'romanGap', 'romanSufSize', 'romanSufGap', 'romanStyle', 'romanSuffix', 'numSuffix', 'alphaSuffix', 'seqAlign', 'quickColors', 'quickSufColors', 'quickWidths', 'quickColor', 'quickSufColor', 'quickBrW', 'quickBrC', 'quickAfter', 'quickFollow', 'brCurve', 'brTop', 'brLines', 'bracketDrop', 'brTip', 'quickPresets', 'quickPresetsSeeded'];
const CROP_RATIOS = [['Livre', 0], ['Original', -1], ['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4], ['16:9', 16 / 9]];

/* arrasto de uma alça: c0 = moldura no início, h = alça (n, ne, e… ou move), dx/dy em frações, ratio = largura/altura em px (0 = livre) */
function cropDragMath(c0, h, dx, dy, IW, IH, ratio, mw, mh) {
  if (h === 'move') return { ...c0, x: clamp(c0.x + dx, 0, 1 - c0.w), y: clamp(c0.y + dy, 0, 1 - c0.h) };
  let x1 = c0.x, y1 = c0.y, x2 = c0.x + c0.w, y2 = c0.y + c0.h;
  if (h.includes('w')) x1 = clamp(x1 + dx, 0, x2 - mw);
  if (h.includes('e')) x2 = clamp(x2 + dx, x1 + mw, 1);
  if (h.includes('n')) y1 = clamp(y1 + dy, 0, y2 - mh);
  if (h.includes('s')) y2 = clamp(y2 + dy, y1 + mh, 1);
  if (ratio > 0) { /* mantém a proporção: o lado arrastado manda, o outro acompanha */
    let w = (x2 - x1) * IW, hh = (y2 - y1) * IH;
    if (h === 'n' || h === 's') w = hh * ratio; else if (h === 'e' || h === 'w') hh = w / ratio; else if (w / hh > ratio) hh = w / ratio; else w = hh * ratio;
    w = Math.min(w, (h.includes('w') ? x2 : 1 - x1) * IW); hh = w / ratio;
    hh = Math.min(hh, (h.includes('n') ? y2 : 1 - y1) * IH); w = hh * ratio;
    if (h.includes('w')) x1 = x2 - w / IW; else x2 = x1 + w / IW;
    if (h.includes('n')) y1 = y2 - hh / IH; else y2 = y1 + hh / IH;
  }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
/* aplica uma proporção mantendo o centro da moldura */
function cropFitRatio(c, ratio, IW, IH) {
  if (!(ratio > 0)) return c;
  const cx = c.x + c.w / 2, cy = c.y + c.h / 2; let w = c.w * IW, h = c.h * IH;
  if (w / h > ratio) w = h * ratio; else h = w / ratio;
  const nw = w / IW, nh = h / IH;
  return { x: clamp(cx - nw / 2, 0, 1 - nw), y: clamp(cy - nh / 2, 0, 1 - nh), w: nw, h: nh };
}

Object.assign(Editor, {
  crop: null,
  async cropSel() {
    const els = this.selElements(); if (els.length !== 1 || els[0].type !== 'image' || els[0].lock) return;
    const e = els[0], page = this.pageById(this.sel.pageId);
    const bmp = await ImgCache.load(e.blobId); if (!bmp) return toast('A imagem ainda não carregou. Tente de novo.', 2500);
    if (!this.sel || !this.sel.ids.has(e.id) || !page.elements.includes(e)) return;
    this.commitText();
    const oc = e.crop || { x: 0, y: 0, w: 1, h: 1 }, fw = e.w / oc.w, fh = e.h / oc.h;
    this.crop = {
      pageId: page.id, id: e.id, bmp, IW: bmp.width, IH: bmp.height, oc, c: { ...oc }, ratio: 0,
      F: { x: e.x - oc.x * fw, y: e.y - oc.y * fh, w: fw, h: fh }, // imagem inteira, no referencial sem giro
      pc: { x: e.x + e.w / 2, y: e.y + e.h / 2 }, rot: e.rot || 0, // o giro é em torno do centro da caixa visível atual
    };
    $('#selBar').classList.add('hidden'); this.buildCropBar(); this.requestRender();
  },
  cropPi() { return this.crop ? this.pageIdx(this.pageById(this.crop.pageId)) : -1; },
  /* tela → frações (u, v) da imagem inteira */
  cropUV(p) {
    const K = this.crop, pi = this.cropPi(); if (pi < 0) return { u: -1, v: -1 };
    const w = this.toWorld(p.x, p.y), l = this.local(pi, w.x, w.y);
    const [x, y] = K.rot ? rotPt(l.x, l.y, K.pc.x, K.pc.y, -K.rot) : [l.x, l.y];
    return { u: (x - K.F.x) / K.F.w, v: (y - K.F.y) / K.F.h };
  },
  /* frações (u, v) → tela */
  cropScr(u, v) {
    const K = this.crop, o = this.layout[this.cropPi()]; let x = K.F.x + u * K.F.w, y = K.F.y + v * K.F.h;
    if (K.rot) [x, y] = rotPt(x, y, K.pc.x, K.pc.y, K.rot);
    return this.toScreen(x + o.x, y + o.y);
  },
  cropHandles() {
    const c = this.crop.c, x1 = c.x, y1 = c.y, x2 = c.x + c.w, y2 = c.y + c.h, xm = (x1 + x2) / 2, ym = (y1 + y2) / 2;
    return [['nw', x1, y1], ['ne', x2, y1], ['se', x2, y2], ['sw', x1, y2], ['n', xm, y1], ['e', x2, ym], ['s', xm, y2], ['w', x1, ym]].map(([h, u, v]) => { const s = this.cropScr(u, v); return [h, s.x, s.y]; });
  },
  cropHit(p) {
    let best = null, bd = 26;
    for (const [h, x, y] of this.cropHandles()) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = h; } }
    if (best) return best;
    const { u, v } = this.cropUV(p), c = this.crop.c;
    if (u >= c.x && u <= c.x + c.w && v >= c.y && v <= c.y + c.h) return 'move';
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return 'img';
    return null;
  },
  /* chamado no onDown: true = o toque/caneta foi usado pelo recorte */
  cropDown(e, p, rec) {
    if (this.action) { if (this.action.kind === 'crop' || this.action.kind === 'cropout') { rec.ignored = true; return true; } return false; }
    if (e.pointerType === 'mouse' && e.button !== 0) return false;
    if (e.pointerType === 'touch') {
      if (this.gesture || this.touchIds().length > 1) return false; // pinça: zoom normal
      if (Store.settings.palmGuard && (this.penDown || performance.now() - this.lastPenSeen < 500)) return false;
    }
    const k = this.cropHit(p);
    if (!k) { if (e.pointerType === 'touch') return false; rec.drawing = true; this.action = { pid: e.pointerId, ptype: e.pointerType, kind: 'cropout', sx: p.x, sy: p.y }; return true; }
    rec.drawing = true; const K = this.crop, uv = this.cropUV(p);
    this.action = { pid: e.pointerId, ptype: e.pointerType, kind: 'crop', h: k, c0: { ...K.c }, p0: [uv.u, uv.v] };
    if (k === 'img') { const u = clamp(uv.u, 0, 1), v = clamp(uv.v, 0, 1); K.c = { x: u, y: v, w: 0, h: 0 }; Object.assign(this.action, { h: 'se', c0: { ...K.c }, p0: [u, v], fresh: true, prev: this.action.c0 }); }
    return true;
  },
  cropMove(p) {
    const a = this.action, K = this.crop; if (!K) return;
    const uv = this.cropUV(p), z = this.cam.z, mw = 16 / (z * K.F.w), mh = 16 / (z * K.F.h);
    const dx = (a.h === 'move' ? uv.u : clamp(uv.u, 0, 1)) - a.p0[0], dy = (a.h === 'move' ? uv.v : clamp(uv.v, 0, 1)) - a.p0[1];
    K.c = cropDragMath(a.c0, a.h, dx, dy, K.IW, K.IH, K.ratio, mw, mh); this.requestRender();
  },
  cropEnd(a) {
    const K = this.crop; if (!K) return;
    const z = this.cam.z; if (K.c.w * K.F.w * z < 12 || K.c.h * K.F.h * z < 12) K.c = a.fresh ? { ...a.prev } : a.c0; // moldura pequena demais: volta
    this.requestRender();
  },
  setCropRatio(r) {
    const K = this.crop; if (!K) return;
    if (r === -1) { K.ratio = K.IW / K.IH; K.c = { x: 0, y: 0, w: 1, h: 1 }; } else { K.ratio = r; K.c = cropFitRatio(K.c, r, K.IW, K.IH); }
    K.ratioKey = r; this.paintCropBar(); this.requestRender();
  },
  cropReset() { const K = this.crop; if (!K) return; K.ratio = 0; K.ratioKey = 0; K.c = { x: 0, y: 0, w: 1, h: 1 }; this.paintCropBar(); this.requestRender(); },
  cancelCrop() { if (!this.crop) return; this.crop = null; this.removeCropBar(); if (this.action && /^crop/.test(this.action.kind)) this.action = null; this.requestRender(); },
  applyCrop() {
    const K = this.crop; if (!K) return; this.cancelCrop();
    const page = this.pageById(K.pageId), cur = page && page.elements.find((x) => x.id === K.id); if (!cur) return;
    const r5 = (v) => Math.round(v * 1e5) / 1e5, nc = { x: r5(K.c.x), y: r5(K.c.y), w: r5(K.c.w), h: r5(K.c.h) }, oc = K.oc;
    if (Math.abs(nc.x - oc.x) < 1e-5 && Math.abs(nc.y - oc.y) < 1e-5 && Math.abs(nc.w - oc.w) < 1e-5 && Math.abs(nc.h - oc.h) < 1e-5) return; // nada mudou
    const F = K.F; let nw = nc.w * F.w, nh = nc.h * F.h, nx = F.x + nc.x * F.w, ny = F.y + nc.y * F.h;
    if (cur.rot) { const q = rotPt(nx + nw / 2, ny + nh / 2, K.pc.x, K.pc.y, cur.rot); nx = q[0] - nw / 2; ny = q[1] - nh / 2; }
    const n = { ...cur, x: nx, y: ny, w: nw, h: nh };
    if (nc.x < 1e-4 && nc.y < 1e-4 && nc.w > 0.9999 && nc.h > 0.9999) delete n.crop; else n.crop = nc;
    this.recReplace(page, cur, n); this.opCommit();
    this.sel = { pageId: page.id, ids: new Set([cur.id]) }; UI.buildSelBar(); this.requestRender();
  },

  /* desenho (dentro do laço das páginas, com a transformação da página): imagem inteira apagada + parte recortada nítida */
  drawCropImage(ctx) {
    const K = this.crop, F = K.F, c = K.c, W = K.IW, H = K.IH;
    ctx.save();
    if (K.rot) { ctx.translate(K.pc.x, K.pc.y); ctx.rotate(K.rot); ctx.translate(-K.pc.x, -K.pc.y); }
    ctx.globalAlpha = 0.3; ctx.drawImage(K.bmp, F.x, F.y, F.w, F.h); ctx.globalAlpha = 1;
    if (c.w > 0 && c.h > 0) ctx.drawImage(K.bmp, c.x * W, c.y * H, Math.max(1e-3, c.w * W), Math.max(1e-3, c.h * H), F.x + c.x * F.w, F.y + c.y * F.h, c.w * F.w, c.h * F.h);
    ctx.restore();
  },
  /* moldura, linhas dos terços e alças (em pixels da tela) */
  drawCropUI() {
    const K = this.crop, ctx = this.ctx, d = this.dpr, c = K.c; ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0);
    const P = (u, v) => { const s = this.cropScr(u, v); return [s.x, s.y]; };
    const poly = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
    poly([P(0, 0), P(1, 0), P(1, 1), P(0, 1)]); ctx.setLineDash([4, 4]); ctx.strokeStyle = UI_ACCA(.55); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    const x1 = c.x, y1 = c.y, x2 = c.x + c.w, y2 = c.y + c.h;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
    for (const t of [1 / 3, 2 / 3]) {
      ctx.beginPath(); ctx.moveTo(...P(x1 + c.w * t, y1)); ctx.lineTo(...P(x1 + c.w * t, y2)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(...P(x1, y1 + c.h * t)); ctx.lineTo(...P(x2, y1 + c.h * t)); ctx.stroke();
    }
    poly([P(x1, y1), P(x2, y1), P(x2, y2), P(x1, y2)]); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    for (const [h, x, y] of this.cropHandles()) {
      ctx.beginPath(); if (h.length === 2) ctx.arc(x, y, 8, 0, Math.PI * 2); else ctx.roundRect(x - 6, y - 6, 12, 12, 3);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = UI_ACC; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
    /* barra do recorte perto da imagem (em cima, ou embaixo se não couber) */
    const bar = $('#cropBar'); if (!bar) return;
    const hs = this.cropHandles(), xs = hs.map((q) => q[1]), ys = hs.map((q) => q[2]);
    const bx1 = Math.min(...xs), bx2 = Math.max(...xs), by1 = Math.min(...ys), by2 = Math.max(...ys), bw = bar.offsetWidth, bh = bar.offsetHeight;
    let y = by1 - bh - 22; if (y < 6) y = by2 + 22; if (y + bh > this.H - 6) y = clamp(by1 + 10, 6, this.H - bh - 6);
    bar.style.left = Math.max(this.barsLeft(), Math.min((bx1 + bx2) / 2 - bw / 2, this.W - bw - 6)) + 'px'; /* v2.6.7 */ bar.style.top = y + 'px';
  },
  buildCropBar() {
    this.removeCropBar();
    const bar = el('div', { id: 'cropBar', class: 'sel-bar crop-pbar' });
    for (const [n, r] of CROP_RATIOS) bar.append(el('button', { class: 'crop-chip', 'data-r': r, onclick: () => this.setCropRatio(r) }, n));
    const B = (ic, title, fn, cls = '') => { const b = el('button', { class: 'icon-btn ' + cls, title, onclick: fn }); b.innerHTML = icon(ic); bar.append(b); return b; };
    bar.append(el('span', { class: 'crop-sep' }));
    B('restore', 'Restaurar original (imagem inteira)', () => this.cropReset());
    B('x', 'Cancelar (Esc)', () => this.cancelCrop());
    B('check', 'Aplicar recorte (Enter ou toque fora da imagem)', () => this.applyCrop(), 'crop-ok');
    this.stage.append(bar); this.paintCropBar();
  },
  paintCropBar() { const K = this.crop; $$('#cropBar .crop-chip').forEach((b) => b.classList.toggle('on', K && +b.dataset.r === (K.ratioKey || 0))); },
  removeCropBar() { const b = $('#cropBar'); if (b) b.remove(); },
});

/* ===== v0.20 — três toques rápidos com a caneta = laço (v0.21: e, com o laço ativo, de volta para a caneta) =====
   Funciona com qualquer ferramenta. Só observa os eventos (captura no #stage, antes do editor) e, no 3º toque,
   desfaz o que os toques criaram (pontinhos, borrachadas, seleção, caixa de texto) e troca para o laço. */
Object.assign(Editor, {
  initPenTriple() {
    /* v0.23: toque DUPLO (antes triplo), no mesmo lugar; a ação vem de Configurações → Botões da caneta (penDouble) */
    /* v0.25: mais exigente — os dois pontos do ":" (pertinho e um logo depois do outro) disparavam o toque duplo. Agora: no MESMO ponto (≤ 8 px), toques curtos (< 200 ms) e o 2º logo em seguida (< 260 ms) */
    const TAP_MS = 200, GAP_MS = 260, MOVE = 6, NEAR = 8;
    const skip = (e) => e.target.closest && e.target.closest('#selBar,#cropBar,#textBar,#hbar,.chrome');
    let down = null, taps = [];
    this.stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'pen' || !(e.buttons & 1) || !this.note || this.crop || skip(e)) { down = null; return; } /* v0.40: mesmo com a ação 'nada', o toque duplo num colchete continua o colchete */
      if (this.vEditEl && this.vEditEl()) { down = null; taps = []; return; } /* v0.26.1: editando pontos, o toque duplo é para criar/remover vértice */
      const now = performance.now(), last = taps[taps.length - 1];
      if (!last || now - last.up > GAP_MS || Math.hypot(e.clientX - taps[0].x, e.clientY - taps[0].y) > NEAR) {
        taps = [];
        /* início de uma possível sequência: o que já estava pendente fica valendo (não entra no "desfazer" dos toques) */
        if (this.textEl) this.commitText(); if (this._penDot) this.flushPenDot();
      }
      down = { id: e.pointerId, t: now, x: e.clientX, y: e.clientY, far: false };
      if (!taps.length) { this._tripleBase = now; this._tripleTool = this.tool; } /* ferramenta de antes dos toques */
    }, true);
    this.stage.addEventListener('pointermove', (e) => { if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > MOVE) down.far = true; }, true);
    const up = (e) => {
      if (!down || e.pointerId !== down.id) return; const d = down; down = null; const now = performance.now();
      if (d.far || now - d.t > TAP_MS) { taps = []; return; }
      taps.push({ x: d.x, y: d.y, up: now });
      if (taps.length < 2) return;
      taps = []; const base = this._tripleBase, was = this._tripleTool;
      setTimeout(() => this.penTripleFire(base, was, { x: d.x, y: d.y }), 0); // depois que o editor terminar de tratar o 2º toque
    };
    this.stage.addEventListener('pointerup', up, true);
    this.stage.addEventListener('pointercancel', () => { down = null; }, true);
  },
  /* v0.40: toque duplo da caneta em cima (na área) de um colchete → cria outro colchete que continua a mesma reta e termina
     DUAS linhas da pauta/grade abaixo do fim deste (pula uma linha), com a mesma ponta, curva, cor e espessura. A reta nova começa
     em (canto − raio), como no encadear da v0.34.1, então passa direto pela junção. Sem pauta: o mesmo comprimento do colchete tocado */
  bracketChain(pos, at) {
    /* v1.64: `at` = {page, l} (toque SIMPLES da caneta, penTap): só vale encostando no próprio colchete/atalho (8 px de tela), sem o hífen à mão */
    let page, l, m = 18 / this.cam.z; const one = !!at, tol = 8 / this.cam.z, onIt = (e) => !one || hitElement(e, l.x, l.y, tol);
    if (one) { page = at.page; l = at.l; m = tol; } else { const r = this.stage.getBoundingClientRect(), w = this.toWorld(pos.x - r.left, pos.y - r.top), pi = this.pageIndexAt(w.x, w.y, true); page = this.note.pages[pi]; if (!page) return false; l = this.local(pi, w.x, w.y); }
    this.qkSync();
    for (let i = page.elements.length - 1; i >= 0; i--) {
      const e = page.elements[i]; if (e.type !== 'shape' || e.kind !== 'path' || e.lock) continue;
      const b = elBBox(e); if (l.x < b.x - m || l.x > b.x + b.w + m || l.y < b.y - m || l.y > b.y + b.h + m) continue;
      const k = bracketBottom(e); if (!k || !onIt(e)) continue;
      const rg = this.ruledFor(page), step = rg && rg.s > 0 ? 2 * rg.s : Math.max(20, k.len), y2 = k.y + step;
      const n = { id: uid(), type: 'shape', kind: 'path', pts: [k.x, k.y - k.r, k.x, y2, k.x + k.tip, y2].map(r2), rr: [0, r2(k.r), 0], color: (Store.settings.tools.pen || {}).color || e.color, width: e.width, fill: null }; /* v0.47.3: cor da caneta selecionada */
      if (e.dash) n.dash = e.dash; if (e.opacity != null) n.opacity = e.opacity;
      this.recAdd(page, n); this.opCommit(); { for (const kd of Object.keys(this.QKP)) { const sty = this.qkStyle(kd); if (sty.follow && sty.b.w > 0 && Math.abs(n.width - sty.b.w) < 0.01) { this.penStyle(null, sty.b.w); break; } } } return true;
    }
    /* v0.41.4: toque duplo num HÍFEN → colchete embaixo dele (como na foto do usuário): reta no meio do hífen, começando logo abaixo da
       linha do hífen (topo do quadrado seguinte + 22%), descendo até o CENTRO do quadrado duas linhas abaixo; ponta até o fim do hífen,
       curva de 18% do quadrado. Hífen = traço/linha curto quase horizontal (≤ 1,3 quadrado; altura ≤ max(1,5·espessura, 25% do comprimento)) */
    const rg = this.ruledFor(page);
    /* colchete embaixo de [x1, x2] × [y1, y2] (reta no meio, ponta até x2) */
    const under = (x1, x2, y1, y2, e, kind) => {
      const s = rg && rg.s > 0 ? rg.s : (x2 - x1) * 4, hy = (y1 + y2) / 2, o = rg && rg.s > 0 ? rg.o : hy - s * 0.6, gm = this.bracketGeom(x1, x2, y1, y2, s, o), pen = Store.settings.tools.pen || {}, bs = this.brStyle(kind || 'hyphen');
      const sty = this.qkStyle(kind || 'hyphen'), bc = sty.b.c === 'atalho' ? e.color : sty.b.c, bw = sty.b.w === 'atalho' ? e.width : sty.b.w; /* v1.91: estilo do colchete (todas as notas ou só esta) */
      const n = { id: uid(), type: 'shape', kind: 'path', pts: gm.pts.map(r2), rr: gm.rr.map(r2), color: bc || pen.color || e.color, width: bw > 0 ? bw : pen.width || e.width, fill: null };
      if (e.dash && e.dash !== 'solid') n.dash = e.dash;
      this.recAdd(page, n); this.opCommit(); if (sty.follow) this.penStyle(bc || null, bw > 0 ? bw : 0); /* …e a caneta fica nele para escrever embaixo */ return true;
    };
    /* v0.47.2: toque duplo em QUALQUER atalho rápido (número, letra, romano, tópico, seta, caixa — marcados com `qg` no quickPlace) →
       colchete embaixo do atalho inteiro (todas as peças do grupo), como no hífen */
    for (let i = page.elements.length - 1; i >= 0; i--) {
      const e = page.elements[i]; if (!e.qg || e.lock) continue;
      const b = elBBox(e); if (l.x < b.x - m || l.x > b.x + b.w + m || l.y < b.y - m || l.y > b.y + b.h + m) continue;
      if (!onIt(e)) continue;
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, first = null;
      const near = (rg && rg.s > 0 ? rg.s : 40) * 3; /* cópias coladas longe têm o mesmo qg: só as peças perto da tocada */
      for (const q of page.elements) if (q.qg === e.qg) { const bb = elBBox(q); if (Math.abs(bb.x + bb.w / 2 - (b.x + b.w / 2)) > near || Math.abs(bb.y + bb.h / 2 - (b.y + b.h / 2)) > near) continue; x1 = Math.min(x1, bb.x); y1 = Math.min(y1, bb.y); x2 = Math.max(x2, bb.x + bb.w); y2 = Math.max(y2, bb.y + bb.h); first = first || q; }
      /* v0.47.5: colchete como se fosse um HÍFEN no quadrado do atalho (reta no meio do quadrado, ponta do tamanho do hífen) — antes ia até o
         fim do atalho e, nos romanos/números longos, a ponta ia longe para a direita */
      { const tpl = page.template || this.note.template, cols = tpl && tpl.type !== 'blank' ? this.gridLines(tpl, page, 0) : null, o = this.quickOpt();
        const s = cols && cols.s > 0 ? cols.s : rg && rg.s > 0 ? rg.s : 40, cx = cols && cols.s > 0 ? cols.o + (Math.floor((x1 + Math.min(s * 0.1, (x2 - x1) / 2) - cols.o) / s) + 0.5) * s : (x1 + x2) / 2, h = (s * o.hL) / 2;
        return under(cx - h, cx + h, y1, y2, first, first.qk || 'hyphen'); }
    }
    if (one) return false; /* hífen desenhado à mão: só no toque duplo (um toque simples perto do corte do "t" ou de um "=" viraria colchete) */
    for (let i = page.elements.length - 1; i >= 0; i--) {
      const e = page.elements[i]; if (e.lock || !(e.type === 'stroke' && e.tool === 'pen') && !(e.type === 'shape' && e.kind === 'line')) continue;
      let x1, x2, y1, y2; if (e.type === 'shape') { x1 = Math.min(e.x1, e.x2); x2 = Math.max(e.x1, e.x2); y1 = Math.min(e.y1, e.y2); y2 = Math.max(e.y1, e.y2); }
      else { x1 = y1 = Infinity; x2 = y2 = -Infinity; for (let k = 0; k < e.pts.length; k += 3) { x1 = Math.min(x1, e.pts[k]); x2 = Math.max(x2, e.pts[k]); y1 = Math.min(y1, e.pts[k + 1]); y2 = Math.max(y2, e.pts[k + 1]); } }
      const L = x2 - x1, H = y2 - y1, s = rg && rg.s > 0 ? rg.s : L * 4; if (L < 2 || L > s * 1.3 || H > Math.max((e.width || 1) * 1.5, L * 0.25)) continue;
      if (l.x < x1 - m || l.x > x2 + m || l.y < y1 - m || l.y > y2 + m) continue;
      return under(x1, x2, y1, y2, e, 'hyphen'); /* v0.41.4–6: hífen comum (desenhado à mão) */
    }
    return false;
  },
  /* v0.41: hífen rápido — no centro do quadrado da grade (um pouco abaixo do meio), com a cor/espessura/tipo da caneta atual.
     Pauta (só linhas): no meio da faixa entre as linhas, onde a caneta tocou. Folha lisa: onde tocou, com 14 de comprimento.
     Disparo: botão da caneta com a ação 'hyphen' (arma; o próximo toque da ponta coloca — `_hyArm`, vale 8 s) ou toque duplo ('hyphen') */
  /* v0.46: os atalhos rápidos (hífen, tópico, romano) montam os itens a partir do "quadrado" tocado — `quickCell(p)` — com
     `quickEls(kind, c, n)`, usado tanto para colocar na folha quanto para a prévia da telinha. c = {s (lado do quadrado),
     cx/cy (centro; sem grade: o ponto tocado), left (borda esquerda), rows/cols (tem pauta/grade)}. */
  quickCell(p) {
    const w = this.toWorld(p.x, p.y), pi = this.pageIndexAt(w.x, w.y, true), page = this.note.pages[pi]; if (!page) return null;
    const l = this.local(pi, w.x, w.y), tpl = page.template || this.note.template, has = tpl && tpl.type !== 'blank';
    const rows = has ? this.gridLines(tpl, page, 1) : null, cols = has ? this.gridLines(tpl, page, 0) : null;
    const c = { page, s: 0, cx: l.x, cy: l.y, left: null, rows: !!(rows && rows.s > 0), cols: !!(cols && cols.s > 0) };
    if (c.rows) { const k = Math.floor((l.y - rows.o) / rows.s); c.cy = rows.o + (k + 0.5) * rows.s; c.s = rows.s; }
    if (c.cols) { const k = Math.floor((l.x - cols.o) / cols.s); c.left = cols.o + k * cols.s; c.cx = c.left + cols.s / 2; c.s = cols.s; }
    return c;
  },
  quickOpt() {
    const S = Store.settings, pc = (v, d, a, b) => clamp((v ?? d) / 100, a, b), hd = S.hyphenDrop ?? 10;
    return { hL: pc(S.hyphenLen, 25, 0.05, 0.95), hD: pc(S.hyphenDrop, 10, -0.45, 0.45), bS: pc(S.bulletSize, 30, 0.05, 0.95), bD: pc(S.bulletDrop, hd, -0.45, 0.45),
      rH: pc(S.romanSize, 50, 0.15, 0.95), rD: pc(S.romanDrop, hd, -0.45, 0.45), rSuf: S.romanSuffix ?? '.', rSS: pc(S.romanSufSize, 100, 0.1, 2.5), rSG: pc(S.romanSufGap, 100, 0, 4) /* v1.83.1: distância do sinal (× a de antes) */, rGap: pc(S.romanGap, 30, 0.05, 0.8), rSty: S.romanStyle || 'hand',
      aL: pc(S.arrowLen, 70, 0.2, 1.6), aH: pc(S.arrowHead, 18, 0.04, 0.8), aD: pc(S.arrowDrop, hd, -0.45, 0.45), xS: pc(S.boxSize, 55, 0.15, 0.95), xD: pc(S.boxDrop, hd, -0.45, 0.45) };
  },
  /* v0.53: cor salva POR TIPO de atalho (S.quickColors / S.quickSufColors = {tipo: cor|null}); tipo sem entrada usa a cor geral antiga (S.quickColor / S.quickSufColor) */
  qkColor(kind, suf) { const S = Store.settings, m = S[suf ? 'quickSufColors' : 'quickColors'] || {}; return (kind in m ? m[kind] : S[suf ? 'quickSufColor' : 'quickColor']) || null; },
  setQkColor(kind, c, suf) { const S = Store.settings, key = suf ? 'quickSufColors' : 'quickColors'; S[key] = { ...(S[key] || {}), [kind]: c || null }; Store.saveSettings(); },
  /* v0.56: colchete do toque duplo — ajustes globais (padrões = forma da v0.41.4–v0.47.5): curvatura brCurve (% do quadrado, 18), início
     brTop (% abaixo da linha seguinte, 22), comprimento brLines (linhas para baixo, 2 → centro do quadrado 2 linhas abaixo), fim abaixo do
     centro bracketDrop (%, = hyphenDrop ou 10), ponta brTip (% do meio-hífen, 100) */
  brOpt() { const S = Store.settings, pc = (v, d, a, b) => clamp((v ?? d) / 100, a, b); return { curve: pc(S.brCurve, BR_CURVE, 0, 0.6), top: pc(S.brTop, 22, 0, 0.9), lines: clamp(Math.round(+(S.brLines ?? 2)), 1, 8), drop: pc(S.bracketDrop, S.hyphenDrop ?? 10, -0.45, 0.45), tip: pc(S.brTip, 100, 0.2, 4) }; },
  bracketGeom(x1, x2, y1, y2, s, o) {
    const B = this.brOpt(), hy = (y1 + y2) / 2, cx = (x1 + x2) / 2, k = Math.floor((hy - o) / s);
    const top = Math.max(o + (k + 1) * s + s * B.top, y2 + s * 0.12), end = Math.max(o + (k + 0.5 + B.lines) * s + s * B.drop, top + s * 0.6), tip = (x2 - cx) * B.tip, r = Math.min(s * B.curve, tip * 0.9);
    return { pts: [cx, top, cx, end, cx + tip, end], rr: [0, r, 0] };
  },
  /* espessura/cor do colchete por tipo de atalho: S.quickBrW / S.quickBrC = {tipo: 'atalho'} (sem entrada = da caneta) */
  brStyle(kind) { const S = Store.settings, w = (S.quickBrW || {})[kind], c = (S.quickBrC || {})[kind]; return { w: w === 'atalho', wn: +w > 0 ? +w : 0, c: c === 'atalho', cc: typeof c === 'string' && c[0] === '#' ? c : null }; }, /* v1.47: wn = espessura fixa; v1.91: cc = cor fixa */
  setBrStyle(kind, which, v) { const S = Store.settings, key = which === 'w' ? 'quickBrW' : 'quickBrC'; S[key] = { ...(S[key] || {}), [kind]: typeof v === 'number' && v > 0 ? v : typeof v === 'string' && v[0] === '#' ? v : v ? 'atalho' : null }; Store.saveSettings(); },
  /* v1.91: estilo de um atalho em 3 partes — a = o atalho, d = a escrita depois dele, b = o colchete (toque duplo) — cada uma com cor e
     espessura (null = a da caneta; no colchete 'atalho' = igual ao atalho), e se a caneta acompanha. Escopo: todas as notas (Store.settings,
     por grupo de caneta) ou "só nesta nota" (note.qkPen: espessuras nas chaves do QKP, cores em qkPen.c[tipo] = {a, d, b}). */
  qkStyle(kind) {
    const S = Store.settings, bs = this.brStyle(kind), af = (S.quickAfter || {})[kind] || {};
    const all = { scope: 'all', a: { c: this.qkColor(kind), w: this.qkWidth(kind) }, d: { c: af.c || null, w: +af.w > 0 ? +af.w : null }, b: { c: bs.cc || (bs.c ? 'atalho' : null), w: bs.wn || (bs.w ? 'atalho' : null) }, follow: !!(S.quickFollow || {})[kind], s: { c: this.qkColor(kind, true) } }; /* v2.3.13: s = sinal (ponto/hífen/parêntese do número/letra/romano) */
    const np = this.qkPen(kind); if (!np) return all;
    const nc = ((this.note.qkPen || {}).c || {})[kind] || {}, pick = (v, d) => (v !== undefined ? v : d);
    return { scope: 'note', a: { c: pick(nc.a, all.a.c), w: np.w > 0 ? np.w : all.a.w }, d: { c: pick(nc.d, all.d.c), w: np.after > 0 ? np.after : all.d.w }, b: { c: pick(nc.b, all.b.c), w: np.br > 0 ? np.br : all.b.w }, follow: np.pen !== false, s: { c: pick(nc.s, all.s.c) } };
  },
  setQkPart(kind, part, prop, v) {
    const st = this.qkStyle(kind), S = Store.settings;
    if (st.scope === 'note') {
      if (prop === 'c') { const q = this.note.qkPen || {}, c = { ...(q.c || {}) }; c[kind] = { ...(c[kind] || {}), [part]: v }; this.setQkPen({ c }); return; }
      const K = this.QKP[kind]; this.setQkPen({ [K[{ a: 1, b: 2, d: 3 }[part]]]: typeof v === 'number' ? v : null }); return;
    }
    if (part === 's') return this.setQkColor(kind, v, true);
    if (part === 'a') return prop === 'c' ? this.setQkColor(kind, v) : this.setQkWidth(kind, v);
    if (part === 'b') return this.setBrStyle(kind, prop, prop === 'c' ? (v === 'atalho' ? true : v || false) : (v === 'atalho' ? true : v || false));
    const m = { ...(S.quickAfter || {}) }; m[kind] = { ...(m[kind] || {}), [prop]: v || null }; S.quickAfter = m; Store.saveSettings();
  },
  setQkFollow(kind, on) { if (this.qkStyle(kind).scope === 'note') return this.setQkPen({ pen: on }); const S = Store.settings; S.quickFollow = { ...(S.quickFollow || {}), [kind]: !!on }; Store.saveSettings(); },
  /* troca a nota para "só nesta nota" (começa com o que vale em todas) ou de volta para todas */
  setQkScope(kind, note) {
    if (!this.note || !this.QKP[kind]) return; const K = this.QKP[kind];
    if (!note) return this.setQkPen({ [K[0]]: false });
    const g = this.qkStyle(kind), q = this.note.qkPen || {}, c = { ...(q.c || {}) }; if (!c[kind]) c[kind] = { a: g.a.c, d: g.d.c, b: g.b.c, s: g.s.c };
    this.setQkPen({ [K[0]]: true, [K[1]]: q[K[1]] || (typeof g.a.w === 'number' ? g.a.w : null), [K[2]]: q[K[2]] || (typeof g.b.w === 'number' ? g.b.w : null), [K[3]]: q[K[3]] || g.d.w || null, c, pen: q.pen !== undefined ? q.pen : true }); /* como antes: na nota, a caneta acompanha por padrão */
  },
  /* a caneta passa a escrever com {c, w} (cor sem degradê) */
  penStyle(c, w) { const t = Store.settings.tools.pen; if (!t) return; let ch = false; if (w > 0 && Math.abs((t.width || 0) - w) >= 0.001) { t.width = w; ch = true; } if (c && c[0] === '#' && (t.color || '').toLowerCase() !== c.toLowerCase()) { t.color = c; t.fade = null; ch = true; } if (ch && typeof UI !== 'undefined') { UI.save && UI.save(); UI.refresh && UI.refresh(); } },
  /* v0.55: espessura salva POR TIPO de atalho (S.quickWidths = {tipo: px|null}; null/sem entrada = espessura da caneta) */
  qkWidth(kind) { const m = Store.settings.quickWidths || {}; return +m[kind] > 0 ? +m[kind] : null; },
  setQkWidth(kind, w) { const S = Store.settings; S.quickWidths = { ...(S.quickWidths || {}), [kind]: w || null }; Store.saveSettings(); },
  /* v1.41: padrão do hífen POR NOTA — note.qkPen = {on, hy (espessura do hífen), br (do colchete do toque duplo), pen (a caneta
     passa a escrever com essa espessura depois de pôr o hífen / o colchete)} */
  /* v1.52: também a bolinha do tópico — note.qkPen.bon/bu/bbr (ligado, espessura da bolinha, do colchete); `pen` vale para os dois.
     Devolve {on, w, br, pen} normalizado (hífen: hy/br; tópico: bu/bbr) ou null */
  QKP: { hyphen: ['on', 'hy', 'br', 'hyA'], bullet: ['bon', 'bu', 'bbr', 'buA'], roman: ['ron', 'ro', 'rbr', 'roA'], num: ['non', 'nu', 'nbr', 'nuA'], alpha: ['aon', 'al', 'abr', 'alA'], arrow: ['won', 'ar', 'wbr', 'arA'], box: ['xon', 'bx', 'xbr', 'bxA'] }, /* v1.65: todos os atalhos */
  QKN: { hyphen: ['Hífen', 'do hífen', 'no hífen'], bullet: ['Bolinha', 'da bolinha', 'na bolinha'], roman: ['Romano', 'do romano', 'no romano'], num: ['Número', 'do número', 'no número'], alpha: ['Letra', 'da letra', 'na letra'], arrow: ['Seta', 'da seta', 'na seta'], box: ['Caixa', 'da caixa', 'na caixa'] }, /* v1.63: 4ª = espessura da escrita depois do atalho */
  qkPen(kind = 'hyphen') { const n = this.note, q = n && n.qkPen, K = this.QKP[kind]; return K && q && q[K[0]] ? { on: true, w: q[K[1]], br: q[K[2]], after: q[K[3]], pen: q.pen } : null; },
  setQkPen(patch) { if (!this.note) return; this.note.qkPen = { on: false, hy: null, br: null, pen: true, ...(this.note.qkPen || {}), ...patch }; this.markChanged(); },
  quickEls(kind, c, n) {
    const o = this.quickOpt(), st = { ...Store.settings.tools.pen }, els = [], s = c.s || 40;
    const sty = this.qkStyle(kind); { if (sty.a.c) { st.color = sty.a.c; st.fade = null; } if (sty.a.w > 0) st.width = sty.a.w; } /* v1.91: estilo do atalho (todas as notas ou só esta) */ /* v1.41: padrão da nota (v1.52: hífen e tópico) */ /* v0.55: espessura por tipo (null = a da caneta) */ /* v0.47: cor só do atalho (null = cor da caneta); v0.53: uma por tipo */
    const lw = st.width || 2, sc = (sty.s && sty.s.c) || st.color; /* v0.47.1: cor só do sinal (ponto/hífen/parêntese) */
    if (kind === 'arrow') { /* v0.47: seta → centralizada no quadrado */
      const len = s * o.aL, cy = c.rows ? c.cy + s * o.aD : c.cy;
      return [{ id: uid(), type: 'shape', kind: 'arrow', x1: r2(c.cx - len / 2), y1: r2(cy), x2: r2(c.cx + len / 2), y2: r2(cy), color: st.color, width: lw, fill: null, hl: r2(Math.max(lw * 1.5, Math.min(s * o.aH, len * 0.6))) }];
    }
    if (kind === 'box') { /* v0.47: caixinha de marcar */
      const d = s * o.xS, cy = c.rows ? c.cy + s * o.xD : c.cy;
      return [{ id: uid(), type: 'shape', kind: 'rect', x1: r2(c.cx - d / 2), y1: r2(cy - d / 2), x2: r2(c.cx + d / 2), y2: r2(cy + d / 2), color: st.color, width: lw, fill: null }];
    }
    if (kind === 'num' || kind === 'alpha') return this.seqEls(kind, c, n, st, o, sc);
    if (kind === 'hyphen') { /* v0.41: traço da caneta; lisa → 56·comprimento no ponto */
      const len = c.s ? c.s * o.hL : 56 * o.hL, cy = c.rows ? c.cy + c.s * o.hD : c.cy, cx = c.cx, h = len / 2;
      const e = { id: uid(), type: 'stroke', tool: 'pen', color: st.color, width: st.width, pen: st.type || 'ball', pts: [r2(cx - h), r2(cy), 0.5, r2(cx), r2(cy), 0.5, r2(cx + h), r2(cy), 0.5] };
      if (st.type === 'calli') e.nib = st.nib ?? 45; if (st.dash && st.dash !== 'solid') e.dash = st.dash; return [e];
    }
    if (kind === 'bullet') { /* v0.44: bolinha vazia */
      const d = c.s ? c.s * o.bS : 14, r = d / 2, cy = c.rows ? c.cy + c.s * o.bD : c.cy, cx = c.cx;
      const e = { id: uid(), type: 'shape', kind: 'ellipse', x1: r2(c.cx - r), y1: r2(cy - r), x2: r2(cx + r), y2: r2(cy + r), color: st.color, width: st.width, fill: null };
      if (st.dash && st.dash !== 'solid') e.dash = st.dash; return [e];
    }
    /* v0.45: número romano; centralizado no quadrado, mais largo que ele → começa na borda esquerda e cresce para a direita (v1.83: montagem em romanBuild) */
    const cy = (c.rows ? c.cy + s * o.rD : c.cy), left = c.left != null ? c.left : c.cx - s / 2, H = s * o.rH;
    return this.romanBuild(n || 1, { H, top: cy - H / 2, color: st.color, lw, sc, suf: this.seqSuffix('roman'), k: o.rSS, sg: o.rSG, gap: o.rGap, sty: o.rSty,
      place: (Wpx) => Wpx <= s * 0.92 && Store.settings.seqAlign !== 'left' ? c.cx - Wpx / 2 : left + s * 0.04 /* v0.47.4: S.seqAlign 'left' = sempre a partir da borda esquerda do quadrado */ });
  },
  /* v1.83: desenha o número romano n — P = {H (altura), top, place(largura px) → x da esquerda, color, lw, sc (cor do sinal), suf, k (tamanho do sinal), gap, sty} */
  romanBuild(n, P) {
    const els = [], H = P.H, gap = P.gap, txt = this.romanStr(n), suf = P.suf, k = P.k, lw = P.lw, sc = P.sc, st = { color: P.color };
    /* v1.82.1: tudo é manuscrito (letras juntas); variações: 'hand' (padrão, serifa única = barra em cima e embaixo passando das pontas; o antigo 'bar' também), 'serif' (serifa em cada letra), 'sans' (só os traços) */
    const sty = P.sty === 'serif' || P.sty === 'sans' ? P.sty : 'hand', gl = [...txt].map((ch) => this.romanGlyph(ch)), gp = gap * 1.35 /* v1.19: I sem largura → espaço 30% vira 0,4 entre as hastes */; let W = gl.reduce((a, g) => a + g.w, 0) + gp * (gl.length - 1);
    const hPad = sty === 'hand' ? Math.max(0.09, (0.36 - W) / 2) : sty === 'serif' ? 0.12 : 0; W += 2 * hPad;
    const sufW = suf === '.' ? 0.22 * k : suf === '-' ? 0.55 * k : suf === ')' ? 0.32 * k : 0, sGap = 0.22 * (P.sg ?? 1); if (suf) W += sGap + sufW;
    const Wpx = W * H, x0 = P.place(Wpx), top = P.top, X = (u) => r2(x0 + u * H), Y = (v) => r2(top + v * H);
    const line = (a, b, cc, d) => els.push({ id: uid(), type: 'shape', kind: 'line', x1: X(a), y1: Y(b), x2: X(cc), y2: Y(d), color: st.color, width: lw, fill: null });
    let u = hPad; /* a barra/serifa passa das pontas — o número começa depois dela */
    gl.forEach((g, i) => { const m = u + g.w / 2; for (const [a, b, cc, d, isS] of g.L) if (!isS || sty === 'serif') line(m + a, b, m + cc, d); u += g.w + (i < gl.length - 1 ? gp : 0); });
    if (sty === 'hand') { /* v1.19: modelo do usuário — uma barra em cima e outra embaixo passando um pouco das pontas */ line(0, 0, u + hPad, 0); line(0, 1, u + hPad, 1); }
    u += hPad;
    if (suf) {
      u += sGap;
      if (suf === '.') { /* v0.47.4: sem piso pela espessura da caneta — o contorno acompanha o raio, senão o ponto não diminuía */ const D = Math.max(0.5, (2 * Math.max(lw * 0.75, H * 0.06) + lw) * k), R = D / 2, ow = Math.min(lw, D * 0.4), dx = X(u + sufW / 2), dy = Y(1) - R; /* D = diâmetro visível; em 100% igual ao de antes */ els.push({ id: uid(), type: 'shape', kind: 'ellipse', x1: r2(dx - R + ow / 2), y1: r2(dy - R + ow / 2), x2: r2(dx + R - ow / 2), y2: r2(dy + R - ow / 2), color: sc, width: r2(ow), fill: sc }); }
      else if (suf === '-') { line(u, 0.55, u + sufW, 0.55); els[els.length - 1].color = sc; }
      else if (suf === ')') { const hh = 0.5 * Math.min(1.25, 0.75 + 0.25 * k); els.push({ id: uid(), type: 'shape', kind: 'path', pts: [X(u), Y(0.5 - hh), X(u + sufW * 0.8), Y(0.5), X(u), Y(0.5 + hh)], rr: [0, r2(H * 0.9 * k), 0], color: sc, width: lw, fill: null }); }
    }
    return els;
  },
  qkSync() {
    try {
      const S = Store.settings, g = Store.activeGroup(this.note), gid = g && g.id; if (!gid) return;
      const cur = S.quickGroupCur; if (cur === gid) return;
      const by = S.quickByGroup || (S.quickByGroup = {}), snap = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
      if (cur) { const o = {}; for (const k of QK_KEYS) if (S[k] !== undefined) o[k] = snap(S[k]); by[cur] = o; }
      const nw = by[gid];
      if (nw) for (const k of QK_KEYS) { if (nw[k] === undefined) delete S[k]; else S[k] = snap(nw[k]); }
      S.quickGroupCur = gid; Store.saveSettings();
    } catch (e) { console.warn('atalhos por grupo', e); }
  },
  quickPlace(kind, p) {
    this.qkSync();
    const c = this.quickCell(p); if (!c) return false; const seq = !!this.SEQ[kind], els = this.quickEls(kind, c, seq ? this.seqNext(kind) : 0);
    const g = uid(), gr = seq && els.length > 1; for (const e of els) { e.qg = g; e.qk = kind; if (gr) e.grp = g; /* v1.83: número = um grupo só */ this.recAdd(c.page, e); } this.opCommit(); if (seq) this.setSeqNext(kind, this.seqNext(kind) + 1); if ((Store.settings.qkToc || {})[kind] && typeof Outline !== 'undefined') Outline.syncQk(this.note); /* v1.87: atalho ligado ao sumário */
    if (this.tool !== 'pen' && typeof UI !== 'undefined' && UI.setTool) UI.setTool('pen'); /* v1.76: depois do atalho, já na caneta para escrever */
    { const sty = this.qkStyle(kind); if (sty.follow) { const st0 = Store.settings.tools.pen || {}; this.penStyle(sty.d.c, sty.d.w > 0 ? sty.d.w : (sty.a.w > 0 ? sty.a.w : 0)); } } /* v1.41/v1.91: a caneta acompanha — cor e espessura da "escrita depois" (sem espessura própria: a do atalho) */
    return true;
  },
  /* ===== v1.83: números do atalho como uma forma só e troca do estilo dos romanos da nota =====
     Os novos já saem com e.grp; os de antes só têm e.qg (o mesmo nas cópias coladas) → qkOld/qkCluster juntam as peças vizinhas do mesmo qg.
     Desagrupar marca e.ug (não junta mais). */
  qkOld(e) { return !!(e && e.qg && !e.grp && !e.ug && this.SEQ[e.qk]); },
  qkCluster(page, e) {
    const bx = new Map(), same = page.elements.filter((q) => q.qg === e.qg && q.qk === e.qk && !q.grp && !q.ug); for (const q of same) bx.set(q, elBBox(q));
    const tol = 0.8 * Math.max(...[...bx.values()].map((b) => b.h)), gapOf = (a, b) => (Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) < -0.5 ? Infinity : Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w))); /* mesma linha (alturas se cruzam) e perto na horizontal */
    const out = new Set([e]); let grew = true;
    while (grew) { grew = false; for (const q of same) if (!out.has(q) && [...out].some((r) => gapOf(bx.get(q), bx.get(r) || elBBox(r)) <= tol)) { out.add(q); grew = true; } }
    return [...out];
  },
  /* lê um romano já colocado (qualquer estilo, também os antigos): número, altura, topo, cores, espessura, sinal e seu tamanho */
  romanRead(pcs) {
    const L = pcs.filter((e) => e.type === 'shape' && e.kind === 'line'), sfx = pcs.filter((e) => e.type === 'shape' && (e.kind === 'ellipse' || e.kind === 'path'));
    const tall = L.filter((e) => Math.abs(e.y2 - e.y1) > 1e-6); if (!tall.length) return null;
    const top = Math.min(...tall.map((e) => Math.min(e.y1, e.y2))), H = Math.max(...tall.map((e) => Math.max(e.y1, e.y2))) - top; if (!(H > 0)) return null;
    const flat = L.filter((e) => Math.abs(e.y2 - e.y1) <= 1e-6), mid = flat.filter((e) => Math.abs(e.y1 - top) > 0.2 * H && Math.abs(e.y1 - top - H) > 0.2 * H);
    const full = tall.filter((e) => Math.abs(e.y2 - e.y1) > 0.6 * H), vert = full.filter((e) => Math.abs(e.x2 - e.x1) < 0.08 * H), diag = full.filter((e) => Math.abs(e.x2 - e.x1) >= 0.08 * H);
    const curl = tall.filter((e) => Math.abs(e.y2 - e.y1) <= 0.6 * H), tk = [];
    for (const v of vert) { const x = v.x1, isL = curl.some((c) => c.x1 > x + 0.05 * H && c.x1 < x + 0.9 * H); tk.push([x, isL ? 'L' : 'I']); }
    const ds = diag.map((e) => ({ e, x: Math.min(e.x1, e.x2) })).sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < ds.length; i += 2) { const a = ds[i].e, b = ds[i + 1].e, bot = (q) => (q.y1 > q.y2 ? q.x1 : q.x2); tk.push([(Math.min(a.x1, a.x2) + Math.max(b.x1, b.x2)) / 2, Math.abs(bot(a) - bot(b)) < 0.1 * H ? 'V' : 'X']); }
    tk.sort((a, b) => a[0] - b[0]); const str = tk.map((t) => t[1]).join(''), val = { I: 1, V: 5, X: 10, L: 50 }; let n = 0;
    for (let i = 0; i < str.length; i++) { const v = val[str[i]], nx = val[str[i + 1]] || 0; n += v < nx ? -v : v; }
    if (!(n >= 1 && n <= 89) || this.romanStr(n) !== str) return null;
    const letter = tall[0], dot = sfx.find((e) => e.kind === 'ellipse'), par = sfx.find((e) => e.kind === 'path'), dash = mid[0];
    let suf = '', k = 1, sc = letter.color;
    if (dot) { suf = '.'; sc = dot.color; const D = (dot.x2 - dot.x1) + (dot.width || 0), lw = letter.width || 2; k = D / (2 * Math.max(lw * 0.75, H * 0.06) + lw); }
    else if (dash) { suf = '-'; sc = dash.color; k = Math.abs(dash.x2 - dash.x1) / (0.55 * H); }
    else if (par) { suf = ')'; sc = par.color; k = (Math.max(...par.pts.filter((_, i) => i % 2 === 0)) - Math.min(...par.pts.filter((_, i) => i % 2 === 0))) / (0.256 * H); }
    const bb = pcs.map(elBBox), x1 = Math.min(...bb.map((b) => b.x)), x2 = Math.max(...bb.map((b) => b.x + b.w));
    return { n, H, top, color: letter.color, lw: letter.width || 2, dash: letter.dash, sc, suf, k: clamp(k || 1, 0.1, 2.5), x1, x2 };
  },
  /* troca o estilo (S.romanStyle atual + espaço entre letras atual) de todos os romanos do atalho na nota; mantém número, tamanho, cor, espessura, sinal e lugar */
  restyleRomans(sty) {
    if (!this.note) return 0; const S = Store.settings; sty = sty || S.romanStyle || 'hand'; const gap = clamp((S.romanGap ?? 30) / 100, 0.05, 0.8); let cnt = 0, bad = 0;
    for (const page of this.note.pages) {
      const seen = new Set(), groups = [];
      for (const e of page.elements) { if (e.qk !== 'roman' || seen.has(e) || e.lock) continue; const pcs = e.grp ? page.elements.filter((q) => q.grp === e.grp) : this.qkCluster(page, e); pcs.forEach((q) => seen.add(q)); groups.push(pcs); }
      for (const pcs of groups) {
        if (pcs.some((q) => q.lock || q.qk !== 'roman')) { bad++; continue; } const r = this.romanRead(pcs); if (!r) { bad++; continue; }
        const tpl = page.template || this.note.template, cols = tpl && tpl.type !== 'blank' ? this.gridLines(tpl, page, 0) : null, sq = cols && cols.s > 0 ? cols.s : 0, oldW = r.x2 - r.x1, cx = (r.x1 + r.x2) / 2;
        const leftKeep = S.seqAlign === 'left' || !sq || oldW > sq * 0.92, cellL = sq ? cols.o + Math.floor((cx - cols.o) / sq) * sq : r.x1;
        const els = this.romanBuild(r.n, { H: r.H, top: r.top, color: r.color, lw: r.lw, sc: r.sc, suf: r.suf, k: r.k, sg: clamp((S.romanSufGap ?? 100) / 100, 0, 4), gap, sty, place: (W) => (leftKeep ? r.x1 : W <= sq * 0.92 ? cx - W / 2 : cellL + sq * 0.04) });
        const g = uid(), at = Math.min(...pcs.map((q) => page.elements.indexOf(q)));
        for (const q of pcs) this.recRemove(page, q);
        els.forEach((e, i) => { e.qg = g; e.qk = 'roman'; e.grp = g; if (r.dash && e.kind === 'line') e.dash = r.dash; this.recAdd(page, e, Math.min(at + i, page.elements.length)); });
        cnt++;
      }
    }
    if (cnt) { this.opCommit(); this.sel = null; this.requestRender(); }
    return { cnt, bad };
  },
  restyleRomansAsk() {
    const S = Store.settings, nm = { serif: 'Serifado', sans: 'Sem serifa' }[S.romanStyle] || 'Serifa única';
    confirmBox('Trocar estilo dos romanos', `Trocar todos os números romanos desta nota para "Manuscrito – ${nm}"? Número, tamanho, cor e lugar ficam iguais; o espaço entre letras e a distância do sinal seguem os ajustes atuais. Dá para desfazer.`, 'Trocar').then((ok) => {
      if (!ok) return; const r = this.restyleRomans(); toast(!r.cnt ? 'Nenhum número romano do atalho nesta nota' : `${r.cnt} número${r.cnt > 1 ? 's' : ''} romano${r.cnt > 1 ? 's' : ''} trocado${r.cnt > 1 ? 's' : ''}` + (r.bad ? ` (${r.bad} não reconhecido${r.bad > 1 ? 's' : ''})` : ''));
    });
  },
  /* v2.11.0: recuperar o padrão dos romanos — lê os números romanos do atalho desta nota e deduz os ajustes (estilo, tamanho, altura no
     quadrado, espaço entre letras, sinal, tamanho e distância do sinal, posição, cor, espessura); agrupa os iguais e o usuário escolhe um */
  romanLearn() {
    const note = this.note; if (!note) return []; const med = (a) => { a = a.filter((x) => Number.isFinite(x)).sort((p, q) => p - q); return a.length ? a[a.length >> 1] : null; };
    const found = new Map();
    for (const page of note.pages) {
      const seen = new Set(), tpl = page.template || note.template, has = tpl && tpl.type !== 'blank', rows = has ? this.gridLines(tpl, page, 1) : null, cols = has ? this.gridLines(tpl, page, 0) : null;
      for (const e of page.elements) {
        if (e.qk !== 'roman' || seen.has(e)) continue; const pcs = e.grp ? page.elements.filter((q) => q.grp === e.grp) : this.qkCluster(page, e); pcs.forEach((q) => seen.add(q));
        const r = this.romanRead(pcs); if (!r) continue; const H = r.H, flat = pcs.filter((q) => q.type === 'shape' && q.kind === 'line' && Math.abs(q.y2 - q.y1) <= 1e-6);
        const edge = flat.filter((q) => Math.abs(q.y1 - r.top) < 0.05 * H || Math.abs(q.y1 - r.top - H) < 0.05 * H), len = (q) => Math.abs(q.x2 - q.x1);
        const sty = edge.some((q) => len(q) > 0.3 * H) ? 'hand' : edge.some((q) => len(q) > 0.1 * H) ? 'serif' : 'sans';
        const isSuf = (q) => q.kind === 'ellipse' || q.kind === 'path' || (r.suf === '-' && q.kind === 'line' && Math.abs(q.y2 - q.y1) <= 1e-6 && Math.abs(q.y1 - r.top - 0.55 * H) < 0.08 * H);
        const bx = (L) => { const b = L.map(elBBox); return b.length ? [Math.min(...b.map((v) => v.x)), Math.max(...b.map((v) => v.x + v.w))] : null; };
        const lt = bx(pcs.filter((q) => !isSuf(q))), sf = r.suf ? bx(pcs.filter(isSuf)) : null, x0 = lt[0];
        const P = (gap, sg, suf) => ({ H, top: r.top, color: r.color, lw: r.lw, sc: r.sc, suf, k: r.k, sg, gap, sty, place: () => x0 });
        let gap = null; if (this.romanStr(r.n).length > 1) { let best = Infinity; for (let g = 5; g <= 80; g++) { const B = bx(this.romanBuild(r.n, P(g / 100, 1, ''))), d = Math.abs((B[1] - B[0]) - (lt[1] - lt[0])); if (d < best) { best = d; gap = g; } } }
        let sg = null; if (sf) { const g0 = (gap ?? 30) / 100; let best = Infinity; for (let s = 0; s <= 400; s += 5) { const A = this.romanBuild(r.n, P(g0, s / 100, r.suf)), B = A.filter(isSuf), d = B.length ? Math.abs((bx(B)[0] - bx(A.filter((q) => !isSuf(q)))[0]) - (sf[0] - lt[0])) : Infinity; if (d < best) { best = d; sg = s; } } }
        const cy = r.top + H / 2; let size = null, drop = null, align = null;
        if (rows && rows.s > 0) { const s = rows.s, k = Math.round((cy - rows.o) / s - 0.5); size = Math.round(H / s * 100); drop = Math.round((cy - (rows.o + (k + 0.5) * s)) / s * 100); }
        if (cols && cols.s > 0) { const s = cols.s, cx = (r.x1 + r.x2) / 2, k = Math.floor((cx - cols.o) / s), c0 = cols.o + (k + 0.5) * s; if (r.x2 - r.x1 <= s * 0.92) align = Math.abs(cx - c0) < 0.06 * s ? 'center' : 'left'; }
        const key = [sty, r.suf, String(r.color).toLowerCase(), String(r.sc).toLowerCase(), Math.round(r.lw * 10), size != null ? Math.round(size / 5) : '-'].join('|');
        const f = found.get(key) || found.set(key, { sty, suf: r.suf, color: r.color, sc: r.sc, lw: [], dash: r.dash, size: [], drop: [], gap: [], sg: [], k: [], al: [], ns: [], H: [], n: 0, smp: pcs }).get(key);
        f.n++; f.lw.push(r.lw); f.size.push(size); f.drop.push(drop); f.gap.push(gap); f.sg.push(sg); f.k.push(r.k * 100); if (align) f.al.push(align); f.ns.push(r.n); f.H.push(H);
      }
    }
    return [...found.values()].map((f) => { const ca = f.al.filter((a) => a === 'center').length;
      return { n: f.n, sty: f.sty, suf: f.suf, color: f.color, sc: f.sc, dash: f.dash, lw: Math.round(med(f.lw) * 100) / 100, size: med(f.size), drop: med(f.drop), gap: med(f.gap), sg: med(f.sg), sufK: Math.round(med(f.k) / 5) * 5, align: f.al.length ? (ca * 2 >= f.al.length ? 'center' : 'left') : null, nmax: Math.max(...f.ns), H: med(f.H), smp: f.smp, kind: 'roman' }; }).sort((a, b) => b.n - a.n);
  },
  romanLearnApply(p) {
    const S = Store.settings, cl = (v, a, b) => clamp(Math.round(v), a, b);
    S.romanStyle = p.sty; S.romanSuffix = p.suf; if (p.size != null) S.romanSize = cl(p.size, 15, 95); if (p.drop != null) S.romanDrop = cl(p.drop, -40, 40); if (p.gap != null) S.romanGap = cl(p.gap, 5, 80);
    if (p.suf) { S.romanSufSize = cl(p.sufK, 10, 250); if (p.sg != null) S.romanSufGap = cl(p.sg, 0, 400); } if (p.align) S.seqAlign = p.align; Store.saveSettings();
    this.setQkPart('roman', 'a', 'c', p.color || null); this.setQkPart('roman', 'a', 'w', p.lw > 0 ? p.lw : null); this.setQkPart('roman', 's', 'c', p.sc && p.sc !== p.color ? p.sc : null);
  },
  romanLearnAsk(after) { return this.qkLearnAsk('roman', after); },

  /* v2.12.0: recuperar o padrão dos OUTROS atalhos (hífen, bolinha, seta, caixa, número, letra) — mesma ideia do romano: lê os atalhos
     já colocados nesta nota (e.qk), mede pelo quadrado da pauta e agrupa os iguais. Número e letra: o texto é achado comparando os
     traços com strokeGlyph (forma normalizada), e daí altura, topo, sinal e distância do sinal. */
  qkCellAt(page, x, y) {
    const note = this.note, tpl = page.template || note.template, has = tpl && tpl.type !== 'blank', rows = has ? this.gridLines(tpl, page, 1) : null, cols = has ? this.gridLines(tpl, page, 0) : null, o = {};
    if (rows && rows.s > 0) { const k = Math.round((y - rows.o) / rows.s - 0.5); o.s = rows.s; o.cy = rows.o + (k + 0.5) * rows.s; }
    if (cols && cols.s > 0) { const k = Math.floor((x - cols.o) / cols.s); o.cs = cols.s; o.cx = cols.o + (k + 0.5) * cols.s; o.left = cols.o + k * cols.s; } return o;
  },
  seqMatch(kind, L) { /* L = traços das letras (página) → {str, H, x0, top, W (largura em unidades)} ou null */
    const gap = 0.14, pts = (e) => { const P = []; for (let i = 0; i + 1 < e.pts.length; i += 3) P.push([e.pts[i], e.pts[i + 1]]); return P; }, M = L.map(pts), all = M.flat();
    const bb = (A) => { const xs = A.map((q) => q[0]), ys = A.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }, B = bb(all), mh = B[3] - B[1]; if (!(mh > 0)) return null;
    const max = kind === 'alpha' ? 26 : 999;
    for (let n = 1; n <= max; n++) {
      const str = this.seqStr(kind, n), gl = [...str].map((ch) => this.strokeGlyph(ch)), C = []; let u = 0;
      gl.forEach((g, i) => { for (const P of g.P) C.push(P.map(([x, y]) => [u + x, y])); u += g.w + (i < gl.length - 1 ? gap : 0); });
      if (C.length !== M.length || C.some((P, i) => P.length !== M[i].length)) continue;
      const cb = bb(C.flat()), ch = cb[3] - cb[1], H = mh / ch; if (!(H > 0)) continue; const x0 = B[0] - cb[0] * H, top = B[1] - cb[1] * H;
      let err = 0; C.forEach((P, i) => P.forEach(([x, y], j) => { err = Math.max(err, Math.hypot(x0 + x * H - M[i][j][0], top + y * H - M[i][j][1])); }));
      if (err <= Math.max(1, 0.04 * H)) return { str, n, H, x0, top, W: u };
    }
    return null;
  },
  qkLearn(kind) {
    if (kind === 'roman') return this.romanLearn(); const note = this.note; if (!note) return [];
    const med = (a) => { a = a.filter((x) => Number.isFinite(x)).sort((p, q) => p - q); return a.length ? a[a.length >> 1] : null; }, found = new Map(), seq = kind === 'num' || kind === 'alpha', R = (v) => (v == null ? null : Math.round(v));
    for (const page of note.pages) {
      const seen = new Set();
      for (const e of page.elements) {
        if (e.qk !== kind || seen.has(e)) continue; const pcs = seq ? (e.grp ? page.elements.filter((q) => q.grp === e.grp) : this.qkCluster(page, e)) : [e]; pcs.forEach((q) => seen.add(q));
        const b = pcs.map(elBBox), x1 = Math.min(...b.map((v) => v.x)), x2 = Math.max(...b.map((v) => v.x + v.w)), y1 = Math.min(...b.map((v) => v.y)), y2 = Math.max(...b.map((v) => v.y + v.h));
        const p = { color: e.color, lw: e.width || 2, v: {} }; let cy = (y1 + y2) / 2, cx = (x1 + x2) / 2, len = null;
        if (kind === 'hyphen') { if (e.type !== 'stroke') continue; const xs = e.pts.filter((_, i) => i % 3 === 0), ys = e.pts.filter((_, i) => i % 3 === 1); len = Math.max(...xs) - Math.min(...xs); cy = (Math.max(...ys) + Math.min(...ys)) / 2; p.pen = e.pen; }
        else if (kind === 'bullet' || kind === 'box') len = Math.abs(e.x2 - e.x1);
        else if (kind === 'arrow') { len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1); cy = (e.y1 + e.y2) / 2; p.hl = e.hl; }
        const c = this.qkCellAt(page, cx, cy);
        if (!seq) { const s = c.s || c.cs; if (s) { p.v.size = R(len / s * 100); if (c.s) p.v.drop = R((cy - c.cy) / c.s * 100); if (kind === 'arrow' && e.hl > p.lw * 1.5 + 0.05 && e.hl < len * 0.6 - 0.05) p.v.head = R(e.hl / s * 100); } }
        else {
          /* sinal = a última peça, se for bolinha (ponto) ou um traço de outra cor/forma que não fecha com as letras */
          let suf = '', sp = null, L = pcs.filter((q) => q.type === 'stroke'), m = null; const dot = pcs.find((q) => q.type === 'shape' && q.kind === 'ellipse');
          if (dot) { suf = '.'; sp = dot; m = this.seqMatch(kind, L); }
          else { m = this.seqMatch(kind, L); if (!m && L.length > 1) { const last = L[L.length - 1], mm = this.seqMatch(kind, L.slice(0, -1)); if (mm) { m = mm; sp = last; suf = last.pts.length > 6 ? ')' : '-'; } } }
          if (!m) continue; const H = m.H, gp = (bx) => (bx - m.x0) / H - m.W; p.lw = L[0] ? L[0].width || 2 : p.lw; p.color = L[0] ? L[0].color : p.color;
          p.v.suf = suf; p.sc = sp ? sp.color : p.color; let k = null, sg = null;
          if (suf === '.') { const D = (sp.x2 - sp.x1) + (sp.width || 0); k = D / (2 * Math.max(p.lw * 0.75, H * 0.06) + p.lw); const sufW = 0.22 * k; sg = (gp((sp.x1 + sp.x2) / 2) - sufW / 2) / 0.22; }
          else if (suf === '-') { const xs = sp.pts.filter((_, i) => i % 3 === 0); k = (Math.max(...xs) - Math.min(...xs)) / (0.55 * H); sg = gp(Math.min(...xs)) / 0.22; }
          else if (suf === ')') { const xs = sp.pts.filter((_, i) => i % 3 === 0); k = (Math.max(...xs) - Math.min(...xs)) / (0.225 * H); sg = gp(Math.min(...xs)) / 0.16; }
          if (k != null) { p.v.sufK = Math.round(k * 20) * 5; p.v.sg = Math.round(sg * 20) * 5; }
          const ccy = m.top + H / 2, cc = this.qkCellAt(page, m.x0, ccy); if (cc.s) { p.v.size = R(H / cc.s * 100); p.v.drop = R((ccy - cc.cy) / cc.s * 100); }
          const Wp = (pcs.length ? x2 - x1 : 0); if (cc.cs && Wp <= cc.cs * 0.92) { const mid = (x1 + x2) / 2; p.v.align = Math.abs(mid - this.qkCellAt(page, mid, ccy).cx) < 0.06 * cc.cs ? 'center' : 'left'; }
          p.ex = m.str;
        }
        const key = [String(p.color).toLowerCase(), String(p.sc || '').toLowerCase(), Math.round(p.lw * 10), p.v.suf ?? '', p.v.size != null ? Math.round(p.v.size / 5) : '-', p.v.drop != null ? Math.round(p.v.drop / 5) : '-'].join('|');
        const f = found.get(key) || found.set(key, { color: p.color, sc: p.sc, lw: [], v: {}, n: 0, smp: pcs, ex: p.ex, pen: p.pen }).get(key);
        f.n++; f.lw.push(p.lw); for (const [kk, vv] of Object.entries(p.v)) (f.v[kk] = f.v[kk] || []).push(vv);
      }
    }
    return [...found.values()].map((f) => { const v = {}; for (const [kk, a] of Object.entries(f.v)) v[kk] = typeof a[0] === 'string' ? (a.filter((x) => x === a[0]).length * 2 >= a.length ? a[0] : a.sort()[a.length >> 1]) : med(a);
      if (f.v.align) { const ca = f.v.align.filter((x) => x === 'center').length; v.align = ca * 2 >= f.v.align.length ? 'center' : 'left'; }
      return { kind, n: f.n, color: f.color, sc: f.sc, lw: Math.round(med(f.lw) * 100) / 100, v, smp: f.smp, ex: f.ex }; }).sort((a, b) => b.n - a.n);
  },
  qkLearnApply(p) {
    if (p.kind === 'roman' || !p.kind) return this.romanLearnApply(p);
    const S = Store.settings, cl = (v, a, b) => clamp(Math.round(v), a, b), v = p.v, k = p.kind;
    const KEY = { hyphen: ['hyphenLen', 'hyphenDrop', 5, 90], bullet: ['bulletSize', 'bulletDrop', 5, 90], arrow: ['arrowLen', 'arrowDrop', 20, 160], box: ['boxSize', 'boxDrop', 15, 95], num: ['romanSize', 'romanDrop', 15, 95], alpha: ['romanSize', 'romanDrop', 15, 95] }[k];
    if (v.size != null) S[KEY[0]] = cl(v.size, KEY[2], KEY[3]); if (v.drop != null) S[KEY[1]] = cl(v.drop, -40, 40); if (k === 'arrow' && v.head != null) S.arrowHead = cl(v.head, 4, 80);
    if (k === 'num' || k === 'alpha') { S[this.SEQ[k][2]] = v.suf || ''; if (v.suf && v.sufK != null) S.romanSufSize = cl(v.sufK, 10, 250); if (v.suf && v.sg != null) S.romanSufGap = cl(v.sg, 0, 400); if (v.align) S.seqAlign = v.align; }
    Store.saveSettings(); this.setQkPart(k, 'a', 'c', p.color || null); this.setQkPart(k, 'a', 'w', p.lw > 0 ? p.lw : null); if (k === 'num' || k === 'alpha') this.setQkPart(k, 's', 'c', p.sc && p.sc !== p.color ? p.sc : null);
  },
  async qkLearnAsk(kind, after) {
    const L = this.qkLearn(kind), nm = (this.QKN[kind] || ['Atalho'])[0];
    if (!L.length) { toast(`Nenhum atalho "${nm}" nesta nota`); return; }
    const sfn = { '': 'sem sinal', '.': 'ponto', '-': 'hífen', ')': 'parêntese' }, rn = { hand: 'Serifa única', serif: 'Serifado', sans: 'Sem serifa' }, pc = (x) => (x == null ? null : x + '%'), sg = (x) => (x > 0 ? '+' : '') + x + '%';
    let cur = L[0]; const list = el('div', { class: 'stamp-rec' });
    L.slice(0, 8).forEach((p, i) => {
      const smp = p.smp || [], bb = smp.map(elBBox), x1 = Math.min(...bb.map((b) => b.x)), y1 = Math.min(...bb.map((b) => b.y)), w = Math.max(...bb.map((b) => b.x + b.w)) - x1, h = Math.max(...bb.map((b) => b.y + b.h)) - y1;
      const sc = Math.min(34 / Math.max(1, h), 120 / Math.max(1, w), 6), W = Math.ceil(w * sc + 20), dpr = window.devicePixelRatio || 1, cv = el('canvas', { class: 'rl-cv' });
      cv.width = W * dpr; cv.height = 50 * dpr; cv.style.width = W + 'px'; cv.style.height = '50px'; const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, 50);
      ctx.translate(10, 25 - h * sc / 2); ctx.scale(sc, sc); ctx.translate(-x1, -y1); for (const e of smp) { try { drawElement(ctx, e); } catch (er) { /* prévia */ } }
      const v = p.v || {}, info = (kind === 'roman' ? [rn[p.sty], pc(p.size) && 'tamanho ' + pc(p.size), p.drop != null && 'altura ' + sg(p.drop), p.gap != null && 'espaço ' + p.gap + '%', sfn[p.suf] + (p.suf ? ' ' + p.sufK + '%' : '')]
        : [v.size != null && ({ hyphen: 'comprimento ', arrow: 'comprimento ' }[kind] || 'tamanho ') + v.size + '%', v.drop != null && 'altura ' + sg(v.drop), v.head != null && 'ponta ' + v.head + '%', v.suf != null && sfn[v.suf] + (v.suf && v.sufK != null ? ' ' + v.sufK + '%' : '')]).concat(['espessura ' + String(p.lw).replace('.', ',')]).filter(Boolean).join(' · ');
      const rb = el('input', { type: 'radio', name: 'rlpick' }); rb.checked = i === 0; rb.onchange = () => { if (rb.checked) cur = p; };
      list.append(el('label', { class: 'stamp-rec-row' }, rb, el('div', {}, cv, el('small', {}, `${p.n} nesta nota · ${info}`))));
    });
    const shared = kind === 'num' || kind === 'alpha' ? ' Tamanho, altura e distância do sinal são os mesmos do número, da letra e do romano.' : '';
    const ok = await openModal({ title: `Recuperar padrão: ${nm}`, body: el('div', {}, el('p', { class: 'muted' }, `Padrões encontrados nesta nota (o mais usado primeiro). O escolhido vira o ajuste do atalho, com cor e espessura.${shared}`), list),
      buttons: [{ label: 'Cancelar', value: false }, { label: 'Usar este padrão', cls: 'primary', value: true }] });
    if (!ok || !cur) return; this.qkLearnApply(cur); toast('Padrão recuperado', 2200); if (after) after();
  },
  /* v0.41 hífen rápido / v0.44 tópico rápido (chamados também pelo toque duplo) */
  placeHyphen(p) { return this.quickPlace('hyphen', p); },
  placeBullet(p) { return this.quickPlace('bullet', p); },
  /* ===== v0.45: número romano (traços com serifa) — contagem por nota em note.romanN (1–89: I V X L) ===== */
  romanStr(n) { const T = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, c] of T) while (n >= v) { s += c; n -= v; } return s; },
  /* v0.47: contagens por nota — romano (note.romanN, até 89), números (note.numN, até 999), letras (note.alphaN, a–z) */
  SEQ: { roman: ['romanN', 89, 'romanSuffix', '.'], num: ['numN', 999, 'numSuffix', '.'], alpha: ['alphaN', 26, 'alphaSuffix', ')'] },
  seqNext(k) { const q = this.SEQ[k]; return clamp(Math.round((this.note && this.note[q[0]]) || 1), 1, q[1]); },
  setSeqNext(k, n) { if (!this.note) return; const q = this.SEQ[k]; this.note[q[0]] = clamp(Math.round(n), 1, q[1]); this.markChanged(); },
  seqStr(k, n) { return k === 'roman' ? this.romanStr(n) : k === 'alpha' ? String.fromCharCode(96 + clamp(n, 1, 26)) : String(n); },
  seqSuffix(k) { const q = this.SEQ[k]; const v = Store.settings[q[2]]; return v == null ? q[3] : v; },
  /* v0.47: algarismos e letras minúsculas em traços (polilinhas em unidades da altura H: y 0 = topo, 1 = base, até 1,32 nas pernas) */
  strokeGlyph(ch) {
    const A = (cx, cy, rx, ry, a0, a1) => { const out = [], n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 9)); for (let i = 0; i <= n; i++) { const a = ((a0 + (a1 - a0) * i / n) * Math.PI) / 180; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return out; };
    const C = (cx, cy, rx, ry, a = 0) => A(cx, cy, rx, ry, a, a + 360), ox = 0.24, oy = 0.71, orx = 0.23, ory = 0.29; /* bojo das minúsculas */
    const G = {
      /* v1.55.0: algarismos com jeito de escrita à mão (mais estreitos, curvas soltas, 4 aberto, 1 sem base; inclinação em DG) — antes pareciam fonte */
      0: [A(0.22, 0.5, 0.21, 0.5, 285, 650)], 1: [[[0.02, 0.2], [0.2, 0.03], [0.24, 0], [0.22, 0.5], [0.2, 1]]],
      2: [[...A(0.22, 0.27, 0.21, 0.25, 195, 345), [0.4, 0.45], [0.24, 0.68], [0.08, 0.86], [0.01, 0.98], [0.16, 0.975], [0.32, 0.985], [0.48, 1]]],
      3: [[...A(0.21, 0.24, 0.2, 0.23, 205, 448), ...A(0.21, 0.73, 0.24, 0.27, 272, 515)]], 4: [[[0.33, 0], [0.16, 0.36], [0.0, 0.66], [0.5, 0.65]], [[0.37, 0.32], [0.36, 0.66], [0.35, 1]]],
      5: [[[0.46, 0.02], [0.08, 0], [0.05, 0.44], ...A(0.22, 0.69, 0.24, 0.3, 235, 505)]], 6: [[[0.42, 0.03], [0.26, 0.2], [0.11, 0.42], [0.03, 0.66], ...A(0.23, 0.74, 0.2, 0.25, 180, 535)]],
      7: [[[0.0, 0.04], [0.22, 0.01], [0.47, 0.0], [0.32, 0.35], [0.2, 0.68], [0.14, 1]]], 8: [[...A(0.22, 0.24, 0.18, 0.23, 100, 455), ...A(0.22, 0.73, 0.22, 0.27, 265, 625)]],
      9: [[...A(0.23, 0.28, 0.21, 0.26, 5, 365), [0.44, 0.45], [0.42, 0.72], [0.38, 1]]],
      a: [C(ox, oy, orx, ory), [[0.47, 0.42], [0.47, 1]]], b: [[[0.02, 0], [0.02, 1]], C(0.26, oy, orx, ory, 180)], c: [A(0.27, oy, 0.25, ory, 320, 40)],
      d: [C(ox, oy, orx, ory), [[0.47, 0], [0.47, 1]]], e: [[[0.03, oy], [0.5, oy], ...A(0.27, oy, 0.24, ory, 360, 40)]],
      f: [[...A(0.33, 0.17, 0.14, 0.17, 330, 180), [0.19, 1]], [[0.02, 0.44], [0.38, 0.44]]], g: [C(ox, oy, orx, ory), [[0.47, 0.42], ...A(0.25, 1.08, 0.22, 0.24, 0, 160)]],
      h: [[[0.03, 0], [0.03, 1]], [[0.03, 0.66], ...A(0.25, 0.64, 0.22, 0.2, 180, 360), [0.47, 1]]], i: [[[0.1, 0.42], [0.1, 1]], [[0.1, 0.22], [0.1, 0.235]]],
      j: [[[0.3, 0.42], ...A(0.14, 1.1, 0.16, 0.2, 0, 160)], [[0.3, 0.22], [0.3, 0.235]]], k: [[[0.03, 0], [0.03, 1]], [[0.42, 0.44], [0.03, 0.76]], [[0.16, 0.66], [0.45, 1]]],
      l: [[[0.1, 0], [0.1, 1]]], m: [[[0.03, 0.42], [0.03, 1]], [[0.03, 0.62], ...A(0.19, 0.62, 0.16, 0.18, 180, 360), [0.35, 1]], [[0.35, 0.62], ...A(0.51, 0.62, 0.16, 0.18, 180, 360), [0.67, 1]]],
      n: [[[0.03, 0.42], [0.03, 1]], [[0.03, 0.66], ...A(0.25, 0.64, 0.22, 0.2, 180, 360), [0.47, 1]]], o: [C(0.26, oy, 0.25, ory)],
      p: [[[0.03, 0.42], [0.03, 1.32]], C(0.27, oy, orx, ory, 180)], q: [C(ox, oy, orx, ory), [[0.47, 0.42], [0.47, 1.32]]],
      r: [[[0.03, 0.42], [0.03, 1]], [[0.03, 0.66], ...A(0.24, 0.64, 0.21, 0.2, 180, 300)]], s: [[...A(0.24, 0.57, 0.2, 0.15, 330, 90), ...A(0.24, 0.86, 0.22, 0.14, 270, 520)]],
      t: [[[0.15, 0.14], ...A(0.28, 0.9, 0.13, 0.1, 180, 60)], [[0.0, 0.44], [0.36, 0.44]]], u: [[[0.03, 0.42], ...A(0.24, 0.78, 0.21, 0.22, 180, 0)], [[0.45, 0.42], [0.45, 1]]],
      v: [[[0, 0.42], [0.24, 1], [0.48, 0.42]]], w: [[[0, 0.42], [0.16, 1], [0.32, 0.5], [0.48, 1], [0.64, 0.42]]], x: [[[0, 0.42], [0.46, 1]], [[0.46, 0.42], [0, 1]]],
      y: [[[0, 0.42], [0.24, 0.98]], [[0.48, 0.42], [0.14, 1.32]]], z: [[[0, 0.42], [0.46, 0.42], [0, 1], [0.46, 1]]],
    };
    const DG = 0, P0 = G[ch] || [[[0, 0.5], [0.4, 0.5]]], P = /[0-9]/.test(ch) ? P0.map((L) => L.map(([x, y]) => [x + (1 - y) * DG, y])) : P0; let x0 = Infinity, x1 = -Infinity; for (const L of P) for (const [x] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    return { P: P.map((L) => L.map(([x, y]) => [x - x0, y])), w: x1 - x0 };
  },
  /* v0.47: números e letras em sequência — mesmo posicionamento do romano (centralizado; largo → começa na borda e cresce p/ direita) */
  seqEls(kind, c, n, st, o, sc = st.color) {
    const s = c.s || 40, H = s * o.rH, gap = 0.14, txt = this.seqStr(kind, n || 1), suf = this.seqSuffix(kind), k = o.rSS, els = [], lw = st.width || 2;
    const gl = [...txt].map((ch) => this.strokeGlyph(ch)); let W = gl.reduce((a, g) => a + g.w, 0) + gap * (gl.length - 1);
    const sufW = suf === '.' ? 0.22 * k : suf === '-' ? 0.55 * k : suf === ')' ? 0.3 * k : 0, sGap = (suf === ')' ? 0.16 : 0.22) * (o.rSG ?? 1); if (suf) W += sGap + sufW;
    const cy = c.rows ? c.cy + s * o.rD : c.cy, left = c.left != null ? c.left : c.cx - s / 2;
    const Wpx = W * H, x0 = Wpx <= s * 0.92 && Store.settings.seqAlign !== 'left' ? c.cx - Wpx / 2 : left + s * 0.04 /* v0.47.4: S.seqAlign 'left' = sempre a partir da borda esquerda do quadrado */, top = cy - H / 2, X = (u) => r2(x0 + u * H), Y = (v) => r2(top + v * H);
    const stroke = (pts) => { const e = { id: uid(), type: 'stroke', tool: 'pen', color: st.color, width: lw, pen: st.type === 'calli' ? 'ball' : st.type || 'ball', pts: [] }; for (const [x, y] of pts) e.pts.push(X(x), Y(y), 0.5); els.push(e); };
    let u = 0;
    gl.forEach((g, i) => { for (const L of g.P) stroke(L.map(([x, y]) => [u + x, y])); u += g.w + (i < gl.length - 1 ? gap : 0); });
    if (suf) {
      u += sGap;
      if (suf === '.') { /* v0.47.4: sem piso pela espessura da caneta — o contorno acompanha o raio, senão o ponto não diminuía */ const D = Math.max(0.5, (2 * Math.max(lw * 0.75, H * 0.06) + lw) * k), R = D / 2, ow = Math.min(lw, D * 0.4), dx = X(u + sufW / 2), dy = Y(1) - R; /* D = diâmetro visível; em 100% igual ao de antes */ els.push({ id: uid(), type: 'shape', kind: 'ellipse', x1: r2(dx - R + ow / 2), y1: r2(dy - R + ow / 2), x2: r2(dx + R - ow / 2), y2: r2(dy + R - ow / 2), color: sc, width: r2(ow), fill: sc }); }
      else if (suf === '-') { stroke([[u, 0.62], [u + sufW, 0.62]]); els[els.length - 1].color = sc; }
      else if (suf === ')') { const hh = 0.52 * Math.min(1.25, 0.8 + 0.2 * k); stroke(Array.from({ length: 15 }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / 14; return [u + sufW * 0.75 * Math.cos(a), 0.52 + hh * Math.sin(a)]; })); els[els.length - 1].color = sc; }
    }
    return els;
  },
  /* linhas de cada letra em unidades da altura H (y 0 = topo, 1 = base). v1.82.1: só letras manuscritas (v1.19: juntas, I sem largura);
     serifa = tracinho horizontal de meia largura 0,12 marcado com 5º valor 1 — só aparece na variação 'serif' */
  romanGlyph(ch) {
    const L = [], serif = (x, y) => L.push([x - 0.12, y, x + 0.12, y, 1]);
    if (ch === 'I') { L.push([0, 0, 0, 1]); serif(0, 0); serif(0, 1); return { L, w: 0 }; }
    if (ch === 'V') { const a = 0.26; L.push([-a, 0, 0, 1], [a, 0, 0, 1]); serif(-a, 0); serif(a, 0); return { L, w: 2 * a }; }
    if (ch === 'X') { const a = 0.24; L.push([-a, 0, a, 1], [a, 0, -a, 1]); serif(-a, 0); serif(a, 0); serif(-a, 1); serif(a, 1); return { L, w: 2 * a }; }
    if (ch === 'L') { L.push([-0.16, 0, -0.16, 1], [-0.16, 1, 0.16, 1], [0.16, 1, 0.16, 0.8]); serif(-0.16, 0); return { L, w: 0.32 }; }
    return { L, w: 0.4 };
  },
  /* ===== v0.45/v0.46: telinha do atalho rápido (botão da caneta 'hyphen') — canto inferior direito =====
     Escolhe hífen / tópico / romano (S.quickKind, salvo); prévia ao vivo num pedaço de grade com a caneta atual; ajustes do atalho
     escolhido (os mesmos das Configurações) em "Ajustes" (S.quickAdj aberto/fechado). Enquanto aberta, o próximo toque da ponta
     da caneta na folha coloca o atalho. */
  openQuick() {
    this.qkSync(); this.closeQuick(); const S = Store.settings, box = el('div', { class: 'qk-panel' });
    const pv = el('canvas', { class: 'qk-prev' }), PW = 220, dpr = Math.min(3, devicePixelRatio || 1);
    const preview = () => {
      const br = S.quickTab === 'br', PH = br ? 64 + 44 * Math.min(4, this.brOpt().lines + 0.6) : 64; /* v0.56: com a seção do colchete aberta, mostra o colchete embaixo */
      if (pv.height !== Math.round(PH * dpr)) { pv.width = PW * dpr; pv.height = Math.round(PH * dpr); pv.style.width = PW + 'px'; pv.style.height = PH + 'px'; }
      const ctx = pv.getContext('2d'), k = S.quickKind || 'hyphen', sq = 44; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, PW, PH);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH); ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1; const x0 = 18, y0 = 10;
      for (let x = x0 - sq; x < PW; x += sq) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, PH); ctx.stroke(); }
      for (let y = y0; y < PH; y += sq) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(PW, y + 0.5); ctx.stroke(); }
      ctx.fillStyle = UI_ACCA(.08); ctx.fillRect(x0, y0, sq, sq);
      const c = { s: sq, cx: x0 + sq / 2, cy: y0 + sq / 2, left: x0, rows: true, cols: true }, k2 = sq / 40;
      const n = this.SEQ[k] ? this.seqNext(k) : 0, els = this.quickEls(k, c, n); let y1 = Infinity, y2 = -Infinity;
      for (const e of els) { const bb = elBBox(e); y1 = Math.min(y1, bb.y); y2 = Math.max(y2, bb.y + bb.h); }
      if (br && els.length) { const h = (sq * this.quickOpt().hL) / 2, gm = this.bracketGeom(c.cx - h, c.cx + h, y1, y2, sq, y0), bs = this.brStyle(k), pen = S.tools.pen || {}, e0 = els[0];
        drawElement(ctx, { type: 'shape', kind: 'path', pts: gm.pts, rr: gm.rr, color: bs.c ? e0.color : pen.color || '#111827', width: Math.max(1, (bs.wn || (bs.w ? e0.width : pen.width || 2)) * k2), fill: null }); }
      for (const e of els) { e.width = Math.max(1, e.width * k2); drawElement(ctx, e); }
    };
    const pct = (v) => (v === 0 ? 'no centro' : v < 0 ? Math.abs(v) + '% p/ cima' : v + '% p/ baixo');
    /* v0.47.6: ajuste fino — linha com − / número (digitável) / + de 1 em 1 (segurar repete) e texto explicando; as chaves usadas
       ficam em `qkKeys` para as predefinições */
    let qkKeys = [];
    const sl = (label, key, min, max, def, fmt) => {
      qkKeys.push([key, def]);
      const cur = () => S[key] ?? def, desc = el('small', { class: 'qk-desc' }, fmt(cur()));
      const inp = el('input', { type: 'number', class: 'qk-val', min, max, step: 1, value: cur(), inputmode: 'numeric' });
      const set = (v) => { v = clamp(Math.round(+v || 0), min, max); S[key] = v; Store.saveSettings(); inp.value = v; desc.textContent = fmt(v); preview(); };
      inp.addEventListener('change', () => set(inp.value));
      const stepBtn = (d, t) => { const b = el('button', { class: 'qk-step', title: d < 0 ? 'Diminuir' : 'Aumentar' }, t); let to = 0, iv = 0; const stop = () => { clearTimeout(to); clearInterval(iv); };
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); set(cur() + d); to = setTimeout(() => { iv = setInterval(() => set(cur() + d), 70); }, 420); });
        for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop); return b; };
      return el('div', { class: 'qk-field' }, el('span', { class: 'qk-flab' }, label), stepBtn(-1, '−'), inp, stepBtn(1, '+'), desc);
    };
    /* predefinições: Pequeno/Médio/Grande (só o tamanho principal), Padrão (apaga os ajustes do atalho) e as do usuário (S.quickPresets[tipo]) */
    const QP = { hyphen: ['hyphenLen', 18, 25, 40], bullet: ['bulletSize', 20, 30, 45], arrow: ['arrowLen', 50, 70, 100], box: ['boxSize', 40, 55, 75], roman: ['romanSize', 35, 50, 70], num: ['romanSize', 35, 50, 70], alpha: ['romanSize', 35, 50, 70] };
    /* v1.2.0: lista de predefinições editável — tocar aplica; ✎ liga a edição com ‹ › (mover) e ✕ (apagar). P/M/G viraram itens comuns
       da lista (semeados uma vez em S.quickPresets[tipo]); o colchete usa S.quickPresets.br. "Padrão" e "+ Salvar" ficam fixos. */
    const presetList = (id, list0, keys, redraw, label, fixed, seed) => {
      const P = (S.quickPresets = S.quickPresets || {}), seeded = (S.quickPresetsSeeded = S.quickPresetsSeeded || {});
      if (seed && !seeded[id]) { P[id] = [...seed, ...(P[id] || [])]; seeded[id] = true; Store.saveSettings(); }
      const my = P[id] || [], ed = (this._qkEd = this._qkEd || {}), editing = !!ed[id];
      const chip = (lb, on, fn, title) => el('button', { class: 'qk-chip qk-pre' + (on ? ' on' : ''), title, onclick: fn }, lb);
      const cur = (kk, d) => S[kk] ?? d, defs = Object.fromEntries(keys);
      const isOn = (v) => Object.entries(v).every(([kk, val]) => cur(kk, defs[kk]) === val);
      const apply = (v) => { for (const [kk, val] of Object.entries(v)) S[kk] = val; Store.saveSettings(); redraw(); };
      const save = (L) => { P[id] = L; Store.saveSettings(); redraw(); };
      const out = [...fixed(chip)];
      my.forEach((pr, i) => {
        if (!editing) return out.push(chip(pr.name, isOn(pr.v), () => apply(pr.v), 'Aplicar'));
        const mv = (d) => { const L = my.slice(), j = i + d; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; save(L); };
        out.push(el('span', { class: 'qk-mine editing' }, el('button', { class: 'qk-mv', title: 'Mover para a esquerda', disabled: i === 0, onclick: () => mv(-1) }, '‹'), el('b', {}, pr.name),
          el('button', { class: 'qk-mv', title: 'Mover para a direita', disabled: i === my.length - 1, onclick: () => mv(1) }, '›'),
          el('button', { class: 'qk-del', title: 'Apagar predefinição', onclick: () => save(my.filter((x) => x !== pr)) }, '✕')));
      });
      if (!editing) out.push(chip('+ Salvar', false, async () => { const name = await askText('Nome da predefinição', ''); if (!name) return; const v = {}; for (const [kk, d] of keys) v[kk] = cur(kk, d); save([...my, { name: name.slice(0, 18), v }].slice(-12)); }, 'Guardar os ajustes atuais com um nome'));
      if (my.length) out.push(chip(editing ? '✓ Pronto' : '✎', editing, () => { ed[id] = !editing; redraw(); }, editing ? 'Terminar de editar' : 'Mover ou apagar predefinições'));
      return el('div', { class: 'qk-row qk-presets' }, el('span', {}, label), ...out);
    };
    const presetsRow = (k, redraw) => {
      const q = QP[k], keys = qkKeys.slice();
      return presetList(k, null, keys, redraw, 'Tamanhos', (chip) => [chip('Padrão', false, () => { for (const [kk] of keys) delete S[kk]; Store.saveSettings(); redraw(); }, 'Volta todos os ajustes deste atalho ao padrão')],
        [{ name: 'P', v: { [q[0]]: q[1] } }, { name: 'M', v: { [q[0]]: q[2] } }, { name: 'G', v: { [q[0]]: q[3] } }]);
    };
    /* v1.4.0: telinha em abas (pedido: estava confusa). Em cima, sempre: tipo, prévia, próximo número e Fixar; embaixo, uma aba por vez
       (S.quickTab): Tamanho (predefinições + medidas), Cor e traço, Número e sinal (só tipos com contagem) e Colchete. Nada saiu. */
    const draw = () => {
      const k = S.quickKind || 'hyphen', chip = (label, on, fn, title) => el('button', { class: 'qk-chip' + (on ? ' on' : ''), title, onclick: fn }, label);
      const KINDS = [['hyphen', '— Hífen'], ['bullet', '○ Tópico'], ['roman', 'IV Romano'], ['num', '1. Número'], ['alpha', 'a) Letra'], ['arrow', '→ Seta'], ['box', '☐ Caixa']];
      const kinds = el('div', { class: 'qk-kinds' }, ...KINDS.map(([v, lb]) => chip(lb, k === v, () => { S.quickKind = v; Store.saveSettings(); draw(); })));
      const pin = !!this._qkPin, seq = !!this.SEQ[k];
      const pinBtn = el('button', { class: 'qk-pin' + (pin ? ' on' : ''), title: 'Fixar: colocar vários seguidos sem fechar a telinha', onclick: () => { this._qkPin = !pin; draw(); } }, pin ? '📌 Fixada' : '📌 Fixar');
      const grp = typeof UI !== 'undefined' && UI.group ? UI.group() : null;
      const kids = [el('div', { class: 'qk-head' }, el('b', {}, 'Atalho rápido'), grp ? el('small', { class: 'qk-grp', title: 'Os ajustes dos atalhos são guardados por grupo de caneta' }, grp.name) : null, pinBtn, el('button', { class: 'qk-x', title: 'Fechar', onclick: () => this.closeQuick() }, '✕')), kinds, pv];
      if (seq) { const n = this.seqNext(k), max = this.SEQ[k][1];
        kids.push(el('div', { class: 'qk-row qk-num' }, el('span', {}, 'Próximo'), chip('−', false, () => { this.setSeqNext(k, n - 1); draw(); }), el('b', { class: 'qk-rn' }, this.seqStr(k, n) + this.seqSuffix(k)), chip('+', false, () => { this.setSeqNext(k, Math.min(max, n + 1)); draw(); }), chip('Recomeçar', false, () => { this.setSeqNext(k, 1); draw(); }, 'Volta para o primeiro'))); }
      const TABS = [['size', 'Tamanho'], ['look', 'Estilo'], ...(seq ? [['sign', 'Sinal']] : []), ['br', 'Colchete']];
      let tab = S.quickTab; if (!TABS.some(([v]) => v === tab)) tab = 'size';
      const tabs = el('div', { class: 'qk-tabs' }, ...TABS.map(([v, lb]) => el('button', { class: 'qk-tab' + (tab === v ? ' on' : ''), onclick: () => { S.quickTab = v; Store.saveSettings(); draw(); } }, lb)));
      const body = el('div', { class: 'qk-adj qk-tabbody' }), info = (t) => el('p', { class: 'qk-info' }, t); qkKeys = [];
      const colorRow = (label, cur, setFn, noneLabel, noneTitle) => el('div', { class: 'qk-row qk-cols' }, el('span', {}, label), chip(noneLabel, !cur, () => { setFn(null); draw(); }, noneTitle),
        ...(UI.groupColors ? UI.groupColors() : []).slice(0, 9).map((cc) => el('button', { class: 'qk-dot' + (cur && cur.toLowerCase() === cc.toLowerCase() ? ' on' : ''), title: cc, style: { background: cc }, onclick: () => { setFn(cc); draw(); } })));
      if (tab === 'size') {
        body.append(info(seq ? 'Altura das letras, posição no quadrado e espaço entre elas. As predefinições guardam também o tamanho do sinal.' : 'Tamanho do atalho e altura dentro do quadrado da pauta.'));
        if (k === 'hyphen') body.append(sl('Comprimento', 'hyphenLen', 5, 90, 25, (v) => v + '%'), sl('Altura', 'hyphenDrop', -40, 40, 10, pct));
        else if (k === 'bullet') body.append(sl('Tamanho', 'bulletSize', 5, 90, 30, (v) => v + '%'), sl('Altura', 'bulletDrop', -40, 40, S.hyphenDrop ?? 10, pct));
        else if (k === 'arrow') body.append(sl('Comprimento', 'arrowLen', 20, 160, 70, (v) => v + '%'), sl('Ponta', 'arrowHead', 4, 80, 18, (v) => v + '% do quadrado'), sl('Altura', 'arrowDrop', -40, 40, S.hyphenDrop ?? 10, pct));
        else if (k === 'box') body.append(sl('Tamanho', 'boxSize', 15, 95, 55, (v) => v + '%'), sl('Altura', 'boxDrop', -40, 40, S.hyphenDrop ?? 10, pct));
        if (seq) { body.append(sl('Tamanho', 'romanSize', 15, 95, 50, (v) => v + '%'), sl('Altura', 'romanDrop', -40, 40, S.hyphenDrop ?? 10, pct)); if (k === 'roman') body.append(sl('Espaço entre letras', 'romanGap', 5, 80, 30, (v) => v + '%')); qkKeys.push(['romanSufSize', 100]); }
        body.insertBefore(presetsRow(k, draw), body.children[1]);
        body.append(el('div', { class: 'qk-row' }, el('span', {}, 'Nesta nota'), chip('Recuperar padrão', false, () => this.qkLearnAsk(k, draw), 'Lê os atalhos deste tipo já colocados nesta nota e volta os ajustes para o padrão que eles usam'))); /* v2.12 */
      } else if (tab === 'look') {
        /* v1.91: aba "Estilo" — atalho, escrita depois e colchete, cada um com cor e espessura, para todas as notas ou só nesta (pedido: o
           painel repetia espessura em 3 lugares e o padrão da nota não tinha cor) */
        const st = this.qkStyle(k), canNote = !!(this.QKP[k] && this.note), onNote = st.scope === 'note', nm = this.QKN[k] ? this.QKN[k][0] : 'Atalho';
        const ws = [...new Set((UI.widthList ? UI.widthList('pen') : []).map(Number).filter((x) => x > 0))].sort((a, b) => a - b).slice(0, 12);
        for (const x of [st.a.w, st.d.w, st.b.w]) if (x > 0 && !ws.some((y) => Math.abs(y - x) < 0.01)) ws.push(x); ws.sort((a, b) => a - b);
        const cols = (UI.groupColors ? UI.groupColors() : []).slice(0, 9);
        const part = (label, pk, cur, alt) => { /* alt = [valor, rótulo, dica] das opções "caneta"/"do atalho"/"manter" */
          const crow = el('div', { class: 'qk-srow' }, el('small', {}, 'cor'), ...alt.c.map(([v, lb, t]) => chip(lb, (cur.c || null) === v, () => { this.setQkPart(k, pk, 'c', v); draw(); }, t)),
            ...cols.map((cc) => el('button', { class: 'qk-dot' + (cur.c && cur.c !== 'atalho' && cur.c.toLowerCase() === cc.toLowerCase() ? ' on' : ''), title: cc, style: { background: cc }, onclick: () => { this.setQkPart(k, pk, 'c', cc); draw(); } })));
          const wrow = !alt.w ? null : el('div', { class: 'qk-srow' }, el('small', {}, 'espessura'), ...alt.w.map(([v, lb, t]) => chip(lb, (cur.w || null) === v, () => { this.setQkPart(k, pk, 'w', v); draw(); }, t)),
            ...ws.map((w) => { const bt = chip('', typeof cur.w === 'number' && Math.abs(cur.w - w) < 0.01, () => { this.setQkPart(k, pk, 'w', w); draw(); }, String(w).replace('.', ',') + ' px'); bt.classList.add('qk-w'); bt.append(el('i', { style: { height: Math.max(1, Math.min(8, w)) + 'px' } }), el('small', {}, String(Math.round(w * 10) / 10).replace('.', ','))); return bt; }));
          return el('div', { class: 'qk-part' }, el('b', {}, label), crow, alt.w ? wrow : null);
        };
        body.append(
          canNote ? el('div', { class: 'qk-row qk-scope' }, el('span', {}, 'Vale para'), chip('Todas as notas', !onNote, () => { this.setQkScope(k, false); draw(); }, 'Os ajustes valem em todas as notas (guardados por grupo de caneta)'), chip('📒 Só nesta nota', onNote, () => { this.setQkScope(k, true); draw(); }, 'Ajustes só desta nota — ex.: hífen grosso para títulos aqui')) : null,
          info(onNote ? 'Só nesta nota. "caneta" = o que estiver na caneta na hora.' : 'Em todas as notas. "caneta" = o que estiver na caneta na hora.'),
          part(nm, 'a', st.a, { c: [[null, 'caneta', 'Cor da caneta']], w: [[null, 'caneta', 'Espessura da caneta']] }),
          seq ? part('Sinal (. ) -)', 's', st.s, { c: [[null, 'do atalho', 'Mesma cor do número/letra']] }) : null,
          part('Escrita depois', 'd', st.d, { c: [[null, 'manter', 'A caneta continua com a cor que estava']], w: [[null, 'a do atalho', 'Mesma espessura do atalho']] }),
          part('Colchete', 'b', st.b, { c: [[null, 'caneta', 'Cor da caneta'], ['atalho', 'do atalho', 'Mesma cor do atalho']], w: [[null, 'caneta', 'Espessura da caneta'], ['atalho', 'do atalho', 'Mesma espessura do atalho']] }),
          el('label', { class: 'qk-note-sw' }, el('input', { type: 'checkbox', checked: st.follow, onchange: (ev) => { this.setQkFollow(k, ev.target.checked); draw(); } }), el('span', {}, `A caneta acompanha: depois ${this.QKN[k] ? this.QKN[k][1] : 'do atalho'} fica com a cor e a espessura da "Escrita depois"; depois do colchete, com as dele`)));
      } else if (tab === 'sign') {
        const suf = this.seqSuffix(k), ex = this.seqStr(k, 1);
        body.append(info('O que vem depois do número ou da letra, e onde ele começa no quadrado.'),
          el('div', { class: 'qk-row' }, el('span', {}, 'Depois'), ...[['', 'nada'], ['.', ex + '.'], ['-', ex + ' -'], [')', ex + ')']].map(([v, lb]) => chip(lb, suf === v, () => { S[this.SEQ[k][2]] = v; Store.saveSettings(); draw(); }))),
          el('div', { class: 'qk-row' }, el('span', {}, 'Posição'), ...[['center', 'Centralizado', 'No meio do quadrado (largo demais → começa na borda e cresce p/ direita)'], ['left', 'À esquerda', 'Começa na borda esquerda do quadrado']].map(([v, lb, t]) => chip(lb, (S.seqAlign || 'center') === v, () => { S.seqAlign = v; Store.saveSettings(); draw(); }, t))));
        if (k === 'roman') body.append(el('div', { class: 'qk-row' }, el('span', {}, 'Manuscrito'), ...[['hand', 'Serifa única', 'Uma barra em cima e outra embaixo do número inteiro'], ['serif', 'Serifado', 'Serifa em cada letra'], ['sans', 'Sem serifa', 'Só os traços']].map(([v, lb, t]) => chip(lb, (S.romanStyle === 'serif' || S.romanStyle === 'sans' ? S.romanStyle : 'hand') === v, () => { S.romanStyle = v; Store.saveSettings(); draw(); }, t))),
          el('div', { class: 'qk-row' }, el('span', {}, 'Nesta nota'), chip('Aplicar a todos', false, () => this.restyleRomansAsk(), 'Troca o estilo (e o espaço entre letras e a distância do sinal) de todos os números romanos desta nota pelo escolhido acima'), chip('Recuperar padrão', false, () => this.romanLearnAsk(draw), 'Lê os números romanos desta nota e volta os ajustes do atalho para o padrão que eles usam')));
        body.append(sl('Tamanho do sinal (ponto, hífen, parêntese)', 'romanSufSize', 10, 250, 100, (v) => v + '%'), sl('Distância do sinal até o número', 'romanSufGap', 0, 400, 100, (v) => v + '%'));
      } else {
        const BRK = ['brCurve', 'brTop', 'brLines', 'bracketDrop', 'brTip'], bs = this.brStyle(k);
        body.append(info('Forma do colchete criado com toque duplo da caneta em cima do atalho. Cor e espessura dele ficam na aba Estilo.'),
          presetList('br', null, [['brCurve', BR_CURVE], ['brTop', 22], ['brLines', 2], ['bracketDrop', S.hyphenDrop ?? 10], ['brTip', 100]], draw, 'Forma', (c) => [c('Padrão', BRK.every((x) => S[x] == null), () => { for (const x of BRK) delete S[x]; Store.saveSettings(); draw(); }, 'Volta ao colchete padrão')]),
          sl('Curvatura', 'brCurve', 0, 60, BR_CURVE, (v) => (v === 0 ? 'canto reto' : v + '% do quadrado (até o tamanho da ponta)')),
          sl('Início', 'brTop', 0, 90, 22, (v) => v + '% abaixo da linha'),
          sl('Comprimento', 'brLines', 1, 8, 2, (v) => v + (v === 1 ? ' linha' : ' linhas') + ' para baixo'),
          sl('Fim', 'bracketDrop', -40, 40, S.hyphenDrop ?? 10, pct),
          sl('Ponta', 'brTip', 20, 400, 100, (v) => v + '% (100 = até o fim do hífen)'));
      }
      kids.push(tabs, body, el('small', { class: 'qk-hint' + (pin ? ' pin' : '') }, pin ? 'Fixada: cada toque da caneta coloca um. Toque em ✕ para voltar a escrever.' : 'Toque no quadrado com a caneta'));
      box.innerHTML = ''; box.append(...kids.filter(Boolean)); preview();
    };
    this._qkDraw = draw;
    draw(); $('#editor').append(box); this._qk = box; this._hyArm = { t: performance.now(), panel: true };
  },
  closeQuick() { if (this._qk) { this._qk.remove(); this._qk = null; } this._qkPin = false; if (this._hyArm && this._hyArm.panel) this._hyArm = null; },
  /* v0.47: fixada (_qkPin, botão 📌 — vale só enquanto a telinha está aberta) → continua aberta e armada depois de colocar */
  placeQuick(p) { const k = Store.settings.quickKind || 'hyphen'; if (!this._qkPin) { this.closeQuick(); return this.quickPlace(k, p); } const ok = this.quickPlace(k, p); this._hyArm = { t: performance.now(), panel: true }; if (this._qkDraw) this._qkDraw(); return ok; },
  /* ===== v0.49: seleção rápida de palavras com o dedo (ferramenta caneta) =====
     Palavras = linhas de `OCR.groupLines` (só tinta da caneta, sem itens travados) quebradas onde o vão horizontal passa de
     0,42 × altura típica da letra da linha. `wordsOf(page)` guarda em cache por página (muda quando muda a lista de elementos). */
  wordsOf(page) {
    const els = page.elements, sig = els.length + ':' + (els.length ? els[els.length - 1].id : '') + ':' + (this._chgN || 0); /* v1.42.13: mover não muda a contagem — o contador de mudanças refaz */ this._wc = this._wc || new WeakMap();
    const c = this._wc.get(page); if (c && c.sig === sig) return c.words;
    const words = [];
    /* v1.18.1: a linha do OCR pode juntar duas linhas visuais (ex.: anotação pequena logo embaixo) — separa pelos centros dos traços de altura de letra baixa (salto > 0,9 × corpo da letra) */
    const rows = []; for (const L0 of OCR.groupLines(els.filter((e) => e.type === 'stroke' && e.tool === 'pen' && !e.lock))) {
      const it = L0.items, hh0 = it.map((o) => o.b.h).sort((a, b) => a - b), hm0 = hh0[hh0.length >> 1] || L0.h, h2 = hh0.filter((h) => h > hm0 * 0.35), xh0 = h2[Math.floor(h2.length * 0.25)] || hm0;
      const big = it.filter((o) => o.b.h > hm0 * 0.35 && o.b.h <= xh0 * 1.6).sort((a, b) => (a.b.y + a.b.h / 2) - (b.b.y + b.b.h / 2)), G = []; let g = [];
      for (const o of big) { const c = o.b.y + o.b.h / 2; if (g.length && c - g.cMax > xh0 * 0.9) { G.push(g); g = []; } g.push(o); g.cMax = c; } if (g.length) G.push(g);
      if (G.length < 2) { rows.push(L0); continue; }
      const mid = (gr) => { const c = gr.map((o) => o.b.y + o.b.h / 2).sort((a, b) => a - b); return c[c.length >> 1]; }, M = G.map(mid);
      for (const o of it) if (!(o.b.h > hm0 * 0.35 && o.b.h <= xh0 * 1.6)) { /* pontos, acentos e traços altos (hastes, setas que ligam as linhas) vão para a linha mais perto */ const c = o.b.y + o.b.h / 2; let bi = 0; M.forEach((m, i) => { if (Math.abs(c - m) < Math.abs(c - M[bi])) bi = i; }); G[bi].push(o); }
      for (const gr of G) { gr.sort((a, b) => a.b.x - b.b.x); const y1 = Math.min(...gr.map((o) => o.b.y)), y2 = Math.max(...gr.map((o) => o.b.y + o.b.h)); rows.push({ items: gr, y: y1, h: y2 - y1 }); }
    }
    for (const L of rows) {
      const hs = L.items.map((o) => o.b.h).filter((h) => h > L.h * 0.3).sort((a, b) => a - b), hm = hs[hs.length >> 1] || L.h, thr = Math.max(hm * 0.42, 2);
      const hh = L.items.map((o) => o.b.h).sort((a, b) => a - b), hmed = hh[hh.length >> 1] || L.h, hs2 = hh.filter((h) => h > hmed * 0.35), xh = hs2[Math.floor(hs2.length * 0.25)] || hmed;
      /* v1.17.3: centro do corpo das letras pelas letras "baixas" (a, e, o, s…: altura perto do 1º quartil das alturas). Antes o filtro usava a altura da LINHA
         (com hastes e pernas), letras baixas um pouco menores saíam e as altas (A, l, t) entravam — a faixa do marca-texto subia. Sem 3 letras baixas (escrita
         ligada): meio da faixa de altura xh com mais tinta. */
      const cs = L.items.filter((o) => o.b.h >= xh * 0.7 && o.b.h <= xh * 1.3).map((o) => o.b.y + o.b.h / 2).sort((a, b) => a - b); let cy = L.y + L.h / 2;
      if (cs.length >= 3 && xh <= L.h * 0.6) cy = cs[cs.length >> 1]; /* letras baixas bem menores que a linha; senão (escrita ligada / só letras baixas) a densidade */
      else { const yw = []; for (const o of L.items) { const P = o.e.pts; if (!P) continue; for (let i = 3; i < P.length; i += 3) { const w = Math.hypot(P[i] - P[i - 3], P[i + 1] - P[i - 2]); if (w > 0) yw.push([(P[i + 1] + P[i - 2]) / 2, w]); } }
        yw.sort((a, b) => a[0] - b[0]); let best = -1, acc = 0, lo = 0, W = xh * 0.9; for (let hi = 0; hi < yw.length; hi++) { acc += yw[hi][1]; while (yw[hi][0] - yw[lo][0] > W) acc -= yw[lo++][1]; if (acc > best) { best = acc; cy = (yw[lo][0] + yw[hi][0]) / 2; } } } /* v1.17: centro do miolo das letras (sem pernas/hastes) — usado pelo marca-texto */
      /* v1.18: vão que separa palavras, pela própria linha — os vãos entre letras e entre palavras formam 2 grupos (Otsu); se não há 2 grupos claros,
         0,5·corpo da letra. Antes era fixo em 0,42 × altura típica (com hastes), e palavras próximas viravam uma só (marca-texto e seleção com o dedo). */
      const G = []; { let mx = -Infinity; for (const o of L.items.slice().sort((a, b) => a.b.x - b.b.x)) { if (mx > -Infinity) G.push(Math.max(0, o.b.x - mx)); /* letras encostadas/sobrepostas = vão 0 (grupo das letras) */ mx = Math.max(mx, o.b.x + o.b.w); } }
      let wthr = Math.min(thr, xh * 0.5);
      if (G.length >= 3) { G.sort((a, b) => a - b); const n = G.length, tot = G.reduce((s, v) => s + v, 0); let best = -1, bk = 0, sl = 0;
        for (let k = 1; k < n; k++) { sl += G[k - 1]; const m1 = sl / k, m2 = (tot - sl) / (n - k), v = k * (n - k) * (m1 - m2) * (m1 - m2); if (v > best) { best = v; bk = k; } }
        const lo = G.slice(0, bk), hi = G.slice(bk), m1 = lo.reduce((s, v) => s + v, 0) / lo.length, m2 = hi.reduce((s, v) => s + v, 0) / hi.length;
        if (m2 >= m1 * 2.2 + 0.5 && G[bk] >= G[bk - 1] * 1.4 + 0.5) wthr = clamp((G[bk - 1] + G[bk]) / 2, xh * 0.18, thr); }
      let cur = null, maxX = -Infinity;
      for (const o of L.items) {
        const ck = o.e.fade && o.e.fade.c ? 'fade:' + o.e.fade.c.join(',') : (o.e.color || ''); /* v1.43.1: degradê = uma cor só (cada traço guarda a cor do começo) */
        if (!cur || o.b.x - maxX > wthr || ck !== cur.color) { /* v1.17.2: cor diferente = outra palavra (ex.: título azul colado no texto preto) */ cur = { ids: [], x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity, hm, cy, color: ck }; words.push(cur); }
        cur.ids.push(o.e.id); cur.x1 = Math.min(cur.x1, o.b.x); cur.y1 = Math.min(cur.y1, o.b.y); cur.x2 = Math.max(cur.x2, o.b.x + o.b.w); cur.y2 = Math.max(cur.y2, o.b.y + o.b.h); maxX = Math.max(maxX, o.b.x + o.b.w);
      }
    }
    this._wc.set(page, { sig, words }); return words;
  },
  wordAt(words, l, pad) { let best = null, bd = Infinity; for (const w of words) { const p = Math.max(pad, w.hm * 0.2); if (l.x < w.x1 - p || l.x > w.x2 + p || l.y < w.y1 - p || l.y > w.y2 + p) continue; const d = Math.hypot(l.x - (w.x1 + w.x2) / 2, l.y - (w.y1 + w.y2) / 2); if (d < bd) { bd = d; best = w; } } return best; },
  /* v1.61: o segurar com o dedo também pega formas (colchete/reta/linha com cantos do segurar para forma, atalhos rápidos) */
  holdShapes(page) { return page.elements.filter((e) => e.type === 'shape' && !e.lock && !uiTag(e)); }, /* v2.18.3: sem as peças do app (linha pontilhada de dividir) */
  shapeAt(shapes, l, tol, skip) { let best = null, bd = Infinity; for (const e of shapes) { if (skip && skip.has(e.id)) continue; if (!hitElement(e, l.x, l.y, tol)) continue; const b = elBBox(e), d = b.w * b.h; if (d < bd) { bd = d; best = e; } } return best; },
  addShapeSel(s, e) { s.ids.add(e.id); if (e.qg) for (const o of s.page.elements) if (o.qg === e.qg && !o.lock) s.ids.add(o.id); },
  wordSelStart(g) {
    const W = this.toWorld(g.p0.x, g.p0.y), pi = this.pageIndexAt(W.x, W.y, true), page = this.note && this.note.pages[pi]; if (!page) return;
    const l = this.local(pi, W.x, W.y), words = this.wordsOf(page), w = this.wordAt(words, l, 6 / this.cam.z), shapes = this.holdShapes(page), sh = w ? null : this.shapeAt(shapes, l, 8 / this.cam.z); if (!w && !sh) return; /* sem palavra nem forma embaixo: continua rolando como sempre */
    g.held = true; g.wsel = { pi, page, words, shapes, ids: new Set(w ? w.ids : []), last: l }; if (sh) this.addShapeSel(g.wsel, sh);
    this.sel = { pageId: page.id, ids: g.wsel.ids }; this._wordSel = true; this._wordSelRef = this.sel; /* v1.42.11: só esta seleção tem o halo */
    if (navigator.vibrate) navigator.vibrate(15); this.requestRender();
  },
  wordSelMove(g, q) {
    const s = g.wsel, W = this.toWorld(q.x, q.y), l = this.local(s.pi, W.x, W.y), a = s.last, d = Math.hypot(l.x - a.x, l.y - a.y), step = 4 / this.cam.z, n = Math.max(1, Math.ceil(d / step)), pad = 3 / this.cam.z;
    let added = false;
    for (let i = 1; i <= n; i++) { const pt = { x: a.x + ((l.x - a.x) * i) / n, y: a.y + ((l.y - a.y) * i) / n }, w = this.wordAt(s.words, pt, pad); if (w && w.ids.some((id) => !s.ids.has(id))) { for (const id of w.ids) s.ids.add(id); added = true; } const sh = this.shapeAt(s.shapes, pt, 5 / this.cam.z, s.ids); if (sh) { this.addShapeSel(s, sh); added = true; } }
    s.last = l; if (added) { if (navigator.vibrate) navigator.vibrate(6); this.requestRender(); }
  },
  wordSelEnd(g) { if (!g.wsel.ids.size) { this.sel = null; return this.requestRender(); } this.sel = { pageId: g.wsel.page.id, ids: g.wsel.ids }; this._wordSelRef = this.sel; UI.buildSelBar(); this.requestRender(); },
  penTripleFire(base, was, pos) {
    if (!this.note) return;
    if (this._penDot) { clearTimeout(this._penDot.timer); this._penDot = null; } // pontinho ainda não gravado: descarta
    if (this.textEl) this.commitText();
    if (this.action) this.cancelAction();
    let n = 0; // desfaz só o que nasceu durante os toques
    while (this.undoStack.length && this.undoStack[this.undoStack.length - 1].t >= base) { this.undo(); n++; }
    if (n) this.redoStack.splice(this.redoStack.length - n, n);
    this.sel = null; this.updateUndoBtns();
    if (pos && this.bracketChain(pos)) { if (navigator.vibrate) navigator.vibrate(12); this.requestRender(); return; } /* v0.40: em cima de um colchete → continua o colchete, sem trocar de ferramenta */
    if (navigator.vibrate) navigator.vibrate(12);
    const act = penDoubleAction(); if (act === 'none') return this.requestRender();
    if (act === 'lassoToggle') { /* laço ↔ caneta (a caneta volta com o tipo, cor e espessura de antes) */
      const to = was === 'lasso' ? 'pen' : 'lasso'; UI.setTool(to, true); toast(to === 'pen' ? 'Caneta' : 'Laço', 700);
    } else if (act === 'eraserToggle') {
      const to = was === 'eraser' ? (this._prevTool && this._prevTool !== 'eraser' ? this._prevTool : 'pen') : 'eraser'; if (to === 'eraser') this._prevTool = was; UI.setTool(to, true); toast(to === 'eraser' ? 'Borracha' : 'Caneta', 700);
    } else if (act === 'undo') { this.undo();  }
    else if (act === 'redo') { this.redo();  }
    else if (act === 'read') { this.setReadOnly(!this.readOnly); toast(this.readOnly ? 'Modo leitura' : 'Edição', 700); }
    else if (act === 'hyphen' && pos) { const r = this.stage.getBoundingClientRect(); this.placeHyphen({ x: pos.x - r.left, y: pos.y - r.top }); }
    else if (act === 'bullet' && pos) { const r = this.stage.getBoundingClientRect(); this.placeBullet({ x: pos.x - r.left, y: pos.y - r.top }); }
    this.requestRender();
  },
});

/* ===== v0.22 — segurar o dedo com o laço: colar da biblioteca =====
   Mostra o último item salvo em destaque e os recentes embaixo; tocar cola no lugar onde o dedo segurou. */
Object.assign(Editor, {
  async lassoHoldPaste(p) {
    if (navigator.vibrate) navigator.vibrate(15);
    const all = (await Clips.all()).slice().sort((a, b) => b.at - a.at); // o mais recente primeiro (fixados não furam a fila aqui)
    if (!all.length) return toast('A biblioteca está vazia: copie algo com o laço para colar aqui depois', 2600);
    const r = this.stage.getBoundingClientRect(), X = r.left + p.x, Y = r.top + p.y;
    const anchor = { getBoundingClientRect: () => ({ left: X, right: X, top: Y, bottom: Y, width: 0, height: 0 }) };
    const paste = (c) => { closePop(); this.pasteAt(c.els, p.x, p.y);  };
    const [last, ...rest] = all;
    const big = el('button', { class: 'hp-last', onclick: () => paste(last) }, el('img', { src: last.thumb || '', alt: '' }), el('span', {}, el('b', {}, 'Colar aqui'), el('small', {}, last.label || 'último item')));
    const box = el('div', { class: 'hp-pop' }, el('div', { class: 'hp-h' }, 'Último item da biblioteca'), big);
    if (rest.length) box.append(el('div', { class: 'hp-h' }, 'Recentes'), el('div', { class: 'hp-grid' }, ...rest.slice(0, 8).map((c) => el('button', { class: 'hp-item', title: c.label || '', onclick: () => paste(c) }, el('img', { src: c.thumb || '', alt: '' })))));
    box.append(el('button', { class: 'btn ghost hp-all', onclick: () => { closePop(); UI.openClips(); } }, 'Abrir a biblioteca'));
    openPop(anchor, box);
  },
});

/* ação do toque duplo da caneta (configuração; quem tinha desligado os "três toques" fica com "nada") */
const PEN_DOUBLE_ACTIONS = [['lassoToggle', 'Alternar laço ↔ caneta'], ['hyphen', 'Hífen no quadrado tocado'], ['bullet', 'Tópico (bolinha) no quadrado tocado'], ['eraserToggle', 'Alternar caneta ↔ borracha'], ['undo', 'Desfazer'], ['redo', 'Refazer'], ['read', 'Modo leitura liga/desliga'], ['none', 'Nada (desligado)']];
function penDoubleAction() { const S = Store.settings; return S.penDouble || (S.penTriple === false ? 'none' : 'lassoToggle'); }

/* v1.76: escrita que passa de uma página para a outra — "Abrir espaço" (laço) e seleção em várias páginas.
   A nota vira uma faixa contínua (V = soma das alturas das páginas acima + y); o que é movido vai em FAIXAS (itens que se
   sobrepõem na vertical andam juntos, para a linha não se partir). Faixa que passa do fim da página vai para o começo da
   seguinte (margem de cima, mesma posição na pauta/grade), e o que vem depois desce o mesmo tanto. Sem página, cria uma no fim. */
Object.assign(Editor, {
  flowOk() { return !!(this.note && this.note.mode !== 'infinite' && this.note.pages.length); },
  flowGrid(page) { try { const R = this.ruledFor(page); return R && R.s > 2 ? R : null; } catch (_) { return null; } },
  flowMove(items, dx, dy) {
    const P = this.note.pages, n = P.length; if (!items.length) return null;
    const last = P[n - 1], tp = last.pdf ? { w: 794, h: 1123, template: null } : { w: last.w, h: last.h, template: last.template || null };
    const pg = (j) => P[j] || tp, base = []; let acc = 0; for (const p of P) { base.push(acc); acc += p.h; }
    const B = (j) => (j < n ? base[j] : acc + (j - n) * tp.h), H = (j) => pg(j).h, M = (j) => Math.min(40, H(j) * 0.04);
    const jAt = (V) => { if (V < 0) return 0; if (V >= acc) return n + Math.floor((V - acc) / tp.h); let j = 0; while (j + 1 < n && base[j + 1] <= V) j++; return j; };
    const md = (a, s) => ((a % s) + s) % s;
    const it = items.map((o) => { const b = elBBox(o.e); return { ...o, b, V1: B(o.pi) + b.y, V2: B(o.pi) + b.y + b.h }; }).sort((a, b) => a.V1 - b.V1);
    const bands = []; for (const x of it) { const c = bands[bands.length - 1]; if (c && x.V1 <= c.V2 + 1) { c.V2 = Math.max(c.V2, x.V2); c.items.push(x); } else bands.push({ V1: x.V1, V2: x.V2, pi: x.pi, items: [x] }); }
    let extra = 0; const out = [];
    for (const bd of bands) {
      const h = bd.V2 - bd.V1, j0 = bd.pi, y0 = bd.V1 - B(j0), G0 = this.flowGrid(pg(j0)), target = bd.V1 + dy + extra;
      let j = jAt(target), y = target - B(j);
      const phase = (jj, yy) => { const G = this.flowGrid(pg(jj)); if (!G || !G0 || Math.abs(G.s - G0.s) > 0.01) return yy; let d = md(y0 - G0.o, G.s) - md(yy - G.o, G.s); if (d > G.s / 2) d -= G.s; if (d <= -G.s / 2) d += G.s; return yy + d; };
      const top = (jj) => { const m = M(jj), G = this.flowGrid(pg(jj)); if (!G || !G0 || Math.abs(G.s - G0.s) > 0.01) return m; let yy = G.o + md(y0 - G0.o, G.s); while (yy < m) yy += G.s; return yy; };
      y = phase(j, y); if (j !== j0 && y < M(j)) y = top(j);
      if (y < 0) y = 0;
      for (let g = 0; g < 60 && y + h > H(j) - M(j) && h <= H(j) - 2 * M(j); g++) { j++; y = top(j); }
      extra += B(j) + y - target;
      for (const x of bd.items) out.push({ x, j, ddy: y + (B(x.pi) + x.b.y - bd.V1) - x.b.y });
    }
    const need = Math.max(...out.map((o) => o.j)) + 1;
    this.opBegin();
    if (need > n) { const a = P.slice(); for (let j = n; j < need; j++) P.push(newPage(tp.w, tp.h, tp.template ? clone(tp.template) : null)); this.curOp.changes.push({ k: 'pages', a, b: P.slice() }); }
    out.sort((a, b) => P[a.x.pi].elements.indexOf(a.x.e) - P[b.x.pi].elements.indexOf(b.x.e));
    const where = new Map();
    for (const o of out) {
      const nw = transformEl(clone(o.x.e), { ox: 0, oy: 0, sx: 1, sy: 1, dx, dy: o.ddy });
      if (o.j === o.x.pi) this.recReplace(P[o.j], o.x.e, nw); else { this.recRemove(P[o.x.pi], o.x.e); this.recAdd(P[o.j], nw); }
      where.set(nw.id, o.j);
    }
    this.opCommit(); this.computeLayout(); this.clampCam(); this.markChanged(); this.requestRender();
    return where;
  },
  /* "Abrir espaço": tudo abaixo da altura tocada (nesta página e nas seguintes) desce (ou sobe, arrastando para cima) */
  spaceDy(a) { const z = this.cam.z, page = this.note.pages[a.pi]; let dy = ((a.p1 ? a.p1.y : a.p0.y) - a.p0.y) / z; const G = this.flowGrid(page); if (G) dy = Math.round(dy / G.s) * G.s;
    if (dy < 0) { let lim = a.y0; for (const e of page.elements) { const b = elBBox(e); if (b.y < a.y0 - 0.5) lim = Math.min(lim, a.y0 - (b.y + b.h)); } dy = Math.max(dy, -Math.max(0, lim)); if (G) dy = -Math.floor(-dy / G.s + 1e-6) * G.s; }
    return dy; },
  drawSpace() {
    this.liveOn(); const a = this.action, c = this.lctx, d = this.dpr; this.clearLive(); c.setTransform(d, 0, 0, d, 0, 0);
    const o = this.layout[a.pi], page = this.note.pages[a.pi], s0 = this.toScreen(o.x, o.y + a.y0), x1 = s0.x, x2 = this.toScreen(o.x + page.w, 0).x, dy = this.spaceDy(a), h = dy * this.cam.z;
    c.fillStyle = dy >= 0 ? UI_ACCA(.12) : 'rgba(239,68,68,.12)'; c.fillRect(x1, Math.min(s0.y, s0.y + h), x2 - x1, Math.abs(h));
    c.strokeStyle = UI_ACC; c.lineWidth = 2; c.setLineDash([8, 5]); c.beginPath(); c.moveTo(x1, s0.y); c.lineTo(x2, s0.y); c.stroke(); c.setLineDash([]);
    if (dy) { c.beginPath(); c.moveTo(x1, s0.y + h); c.lineTo(x2, s0.y + h); c.stroke(); }
    const G = this.flowGrid(page), t = dy === 0 ? 'arraste para baixo para abrir espaço' : (dy > 0 ? '+ ' : '− ') + (G ? Math.round(Math.abs(dy) / G.s) + ' linha(s)' : Math.round(Math.abs(dy)) + ' de espaço');
    c.font = '600 13px system-ui, sans-serif'; const tw = c.measureText(t).width, lx = Math.max(8, Math.min(this.W - tw - 20, (x1 + x2) / 2 - tw / 2)), ly = s0.y - 12;
    c.fillStyle = 'rgba(255,255,255,.92)'; c.fillRect(lx - 6, ly - 15, tw + 12, 21); c.fillStyle = '#5b21b6'; c.fillText(t, lx, ly);
  },
  endSpace(a) {
    this.clearLive(); const dy = this.spaceDy(a); if (!dy) return;
    const P = this.note.pages, items = [];
    for (let j = a.pi; j < P.length; j++) for (const e of P[j].elements) { if (e.lock || uiTag(e)) continue; if (j === a.pi && elBBox(e).y < a.y0 - 0.5) continue; items.push({ pi: j, e }); }
    if (!items.length) return hint('space0', 'Não há nada abaixo dessa altura para descer');
    this.flowMove(items, 0, dy);
  },
  /* seleção em várias páginas (laço que passa por mais de uma página) */
  mselParts() { const m = this.msel; if (!m) return []; const out = []; this.note.pages.forEach((p, pi) => { const els = p.elements.filter((e) => m.has(e.id)); if (els.length) out.push({ pi, page: p, els }); }); return out; },
  mselBoxes() { return this.mselParts().map((q) => { const b = bboxUnion(q.els), o = this.layout[q.pi], a = this.toScreen(o.x + b.x, o.y + b.y); return { ...q, x: a.x, y: a.y, w: b.w * this.cam.z, h: b.h * this.cam.z }; }); },
  mselClear() { this.msel = null; const bar = document.getElementById('mselBar'); if (bar) bar.remove(); this.requestRender(); },
  mselHit(p) { return this.mselBoxes().some((b) => p.x >= b.x - 12 && p.x <= b.x + b.w + 12 && p.y >= b.y - 12 && p.y <= b.y + b.h + 12); },
  drawMsel(ctx) {
    if (!this.msel) return; if (this.tool !== 'lasso' || !this.note) return this.mselClear();
    const bx = this.mselBoxes(); if (!bx.length) return this.mselClear();
    const a = this.action && this.action.kind === 'mmove' ? this.action : null, ox = a && a.p1 ? a.p1.x - a.p0.x : 0, oy = a && a.p1 ? a.p1.y - a.p0.y : 0, d = this.dpr;
    ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.strokeStyle = UI_ACC; ctx.fillStyle = UI_ACCA(.07);
    for (const b of bx) { ctx.fillRect(b.x - 6 + ox, b.y - 6 + oy, b.w + 12, b.h + 12); ctx.strokeRect(b.x - 6 + ox, b.y - 6 + oy, b.w + 12, b.h + 12); }
    ctx.restore(); this.mselBar(bx);
  },
  mselBar(bx) {
    let bar = document.getElementById('mselBar'); const n = this.msel.size;
    if (!bar) { bar = el('div', { id: 'mselBar', class: 'msel-bar' }); document.getElementById('editor').append(bar); }
    const key = n + ':' + bx.length; if (bar._k === key) return; bar._k = key; bar.innerHTML = '';
    bar.append(el('span', {}, `${n} item(ns) em ${bx.length} páginas · arraste para mover`),
      el('button', { class: 'cbtn', onclick: () => { const P = this.mselParts(); for (const q of P) for (const e of q.els) if (!e.lock) this.recRemove(q.page, e); this.opCommit(); this.mselClear(); } }, 'Excluir'),
      el('button', { class: 'cbtn', title: 'Desfazer a seleção', onclick: () => this.mselClear() }, '✕'));
  },
  endMmove(a) {
    const p1 = a.p1 || a.p0, z = this.cam.z; if (Math.hypot(p1.x - a.p0.x, p1.y - a.p0.y) < 4) { this.requestRender(); return; }
    const parts = this.mselParts(); if (!parts.length) return this.mselClear();
    let dy = (p1.y - a.p0.y) / z; const G = this.flowGrid(parts[0].page); if (G) dy = Math.round(dy / G.s) * G.s;
    const items = []; for (const q of parts) for (const e of q.els) if (!e.lock) items.push({ pi: q.pi, e });
    const w = this.flowMove(items, (p1.x - a.p0.x) / z, dy); if (w) this.msel = new Set(w.keys()); this.requestRender();
  },
});
