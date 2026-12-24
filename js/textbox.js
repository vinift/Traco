'use strict';
/* ===== v2.42.0: caixa de texto (refeita) =====
   Pedido de 24/12/2026: "mudar o tamanho, garantir que a caixa está sempre de acordo com a escrita". Uma regra só, digitando ou com a caixa
   selecionada (txResize): CANTO = tamanho da letra (a caixa inteira na mesma proporção, sem mudar onde o texto quebra); LADO = largura em que o
   texto quebra; a ALTURA é sempre a do texto. A caixa abraça o que está escrito: `auto` + `maxW` (largura máxima) em vez de `w` fixo; só o
   justificado e o post-it têm largura fixa. `lh` = entrelinha (padrão 1,3).
   Digitando, o texto é um contenteditable sobre a folha e a moldura (.tx-fr) é DOM com a posição por transform: puxar uma alça não redesenha a
   folha. Os toques nas alças passam pelo mesmo caminho dos da nota (Editor.onDown → action 'tx'), não por ouvinte próprio. */
const TX_MIN = 6, TX_MAX = 400, TX_SIZES = [12, 14, 18, 22, 28, 36, 48, 64];
const TX_STYLES = [{ n: 'Título', size: 34, bold: true }, { n: 'Subtítulo', size: 26, bold: true }, { n: 'Texto', size: 22, bold: false }, { n: 'Legenda', size: 16, bold: false }];
const TX_LH = [[1.1, 'Justa'], [1.3, 'Normal'], [1.6, 'Folgada'], [2, 'Dupla']];
/* tamanho da letra enquanto puxa (contínuo) e ao soltar (número inteiro) */
const txSize = (v, end) => { v = clamp(v, TX_MIN, TX_MAX); return end ? (v >= 10 ? Math.round(v) : Math.round(v * 2) / 2) : v; };
/* linhas que o texto teria sem quebrar */
const txNatural = (e) => { const { w, ...n } = e; return layoutText({ ...n, auto: true, maxW: 1e6 }).w; };
/* largura mínima: a palavra mais longa inteira (não parte palavra no meio) */
const txMin = (e) => { let m = e.size, ind = 0; for (const p of (e.text || '').split('\n')) { const q = p.match(LIST_RE); if (q) ind = Math.max(ind, rtMeasure(rtMetrics(e).rootFont, q[1])); } let g = 0; for (const r of rtRuns(e)) { const f = rtFont(r.st, e.size); for (const t of r.t.split(/(\s+)/)) { if (!t) continue; if (/^\s/.test(t)) g = 0; else m = Math.max(m, (g += rtMeasure(f, t))); } } return Math.ceil(m + ind + 1); };
/* mudou o tamanho pelo número (e0 = antes, e = depois): o que não quebrava linha continua sem quebrar até a margem, e a caixa nunca fica menor que a maior palavra */
const txGrow = (e0, e, page, inf) => { if (e.auto) { const one = layoutText({ ...e0 }).lines.length === (e0.text || '').split('\n').length; if (one) e.maxW = Math.max(e.maxW || 0, inf ? 600 : page.w - e.x - 16); e.maxW = Math.max(e.maxW || 0, txMin(e)); } else if (e.w && !e.sticky) e.w = Math.max(e.w, txMin(e)); return e; };
/* nova caixa ao puxar a alça h (nw, e, se…). b = caixa no começo; dx, dy = quanto o dedo andou, em unidades da folha.
   Devolve {n: item novo, box: moldura enquanto puxa, one: ficou numa linha só} */
function txResize(e, h, b, dx, dy, end) {
  e = txAuto(e);
  const X = h.includes('e') ? 1 : h.includes('w') ? -1 : 0, Y = h.includes('s') ? 1 : h.includes('n') ? -1 : 0;
  if (X && Y) {
    const k0 = ((b.w + X * dx) * b.w + (b.h + Y * dy) * b.h) / (b.w * b.w + b.h * b.h), size = txSize(e.size * k0, end), k = size / e.size, n = { ...e, size };
    if (e.auto) n.maxW = (e.maxW || 600) * k + 0.05; if (e.w) n.w = e.w * k;
    const q = elBBox(n); n.x += X < 0 ? b.x + b.w - q.x - q.w : b.x - q.x; n.y += Y < 0 ? b.y + b.h - q.y - q.h : b.y - q.y;
    const o = { ...n }; return { n: o, box: elBBox(o), k };
  }
  const L = layoutText(e), pad = b.w - (e.auto ? L.w : e.w), just = e.align === 'justify', nat = just ? 1e6 : txNatural(e); let w = Math.max(Math.min(txMin(e), nat), b.w + X * dx - pad); const one = w >= nat; if (one) w = nat;
  const n = { ...e }; if (just) { delete n.auto; n.w = w; } else { n.auto = true; n.maxW = one ? nat + 1 : w; delete n.w; }
  const q = elBBox(n), box = { x: X < 0 ? b.x + b.w - w - pad : b.x, y: b.y, w: w + pad, h: q.h }, f = e.align === 'right' ? 1 : e.align === 'center' ? 0.5 : 0;
  const o = { ...n, x: n.x + box.x - q.x + (box.w - q.w) * f }; return { n: o, box, one };
}

Object.assign(Editor, {
  /* ---------- criar ---------- */
  textAt(w, width) {
    const pi = this.pageIndexAt(w.x, w.y, this.note.mode === 'infinite'); if (pi < 0) return;
    const page = this.note.pages[pi], l = this.local(pi, w.x, w.y);
    if (this.tapFolded(page, l.x, l.y)) return; /* v1.8 */
    const hit = !width && [...page.elements].reverse().find((e) => e.type === 'text' && !e.lock && hitElement(e, l.x, l.y, 4));
    if (hit) return this.openTextEditor(page, hit, false);
    const st = Store.settings.tools.text, sk = Store.settings.tools.sticky, inf = this.note.mode === 'infinite';
    if (this.tool === 'sticky') { /* v1.7: cola o post-it vazio e volta para a caneta (escrever por cima); para digitar, toque duas vezes nele */
      this.recAdd(page, { id: uid(), type: 'text', sticky: true, bg: sk.bg, x: l.x - 20, y: l.y - 20, w: 220, minH: 200, text: '', size: sk.size, color: sk.color, bold: false, font: st.font || 'sys' });
      this.opCommit(); UI.setTool('pen'); hint('sticky', 'Post-it colado — escreva com a caneta · toque duas vezes para digitar', 2200); return;
    }
    const al = st.align || 'left', room = inf ? 600 : Math.max(60, page.w - l.x - 16);
    const el = { id: uid(), type: 'text', x: l.x, y: l.y - st.size * 0.6, auto: true, maxW: width || room, w: 20, text: '', size: st.size, color: st.color, bold: !!st.bold, font: st.font || 'sys', align: al };
    { const f = Fades.active(st); if (f) { el.fade = Fades.lin(f.c, 0); el.color = f.c[0]; } } /* v2.43.0 */
    if (st.lh && st.lh !== 1.3) el.lh = st.lh; if (al === 'justify') { delete el.auto; el.w = width || Math.min(room, 420); }
    if (st.ruled) this.applyRuled(page, el, true, l.y);
    this.openTextEditor(page, el, true);
  },
  /* arrastar com a ferramenta de texto = caixa já com a largura (a.w = começo em coordenadas da nota) */
  txDrag(a, p) {
    const dx = p.x - a.sx; if (!a.rub && Math.abs(dx) < 14) return; let r = a.rub; if (!r) { r = a.rub = el('div', { class: 'tx-rub' }); this.overlay.append(r); }
    const h = Math.max(24, Store.settings.tools.text.size * 1.3 * this.cam.z); r.style.transform = `translate(${Math.min(a.sx, p.x)}px,${a.sy - h / 2}px)`; r.style.width = Math.abs(dx) + 'px'; r.style.height = h + 'px';
  },
  txDrop(a, p) {
    const z = this.cam.z, d = p.x - a.sx; if (a.rub) a.rub.remove();
    if (a.rub && Math.abs(d) >= 40) return this.textAt({ x: a.w.x + Math.min(0, d) / z, y: a.w.y }, Math.abs(d) / z);
    if (Math.hypot(d, p.y - a.sy) < 14) this.textAt(a.w);
  },
  ruledFor(page) { const tpl = page.template || this.note.template; if (!tpl || tpl.type === 'blank' || this.note.mode === 'infinite') return null; return this.gridLines(tpl, page, 1); },
  /* liga/desliga "escrever sobre as linhas": entrelinha = espaçamento do modelo e base das letras sobre as linhas */
  applyRuled(page, el, on, nearY) {
    if (!on) { delete el.ruled; return true; }
    const g = this.ruledFor(page); if (!g) { toast('Esta página não tem pauta, grade ou pontos'); return false; }
    const was = nearY ?? el.y + rtMetrics(el).base;
    el.ruled = g.s; const LH = rtLineHeight(el);
    const k = Math.round((was - g.o) / g.s); el.y = g.o + k * g.s - LH; // a 1ª linha de texto fica sobre a linha mais próxima
    return true;
  },

  /* ---------- abrir ---------- */
  /* quiet (v2.42.1, botão T da barra da seleção): abre só a barra, sem teclado; ele aparece quando você toca no texto (txWake) */
  openTextEditor(page, src, isNew, quiet) {
    this.commitText();
    const work = { ...src }, ed = document.createElement('div'), D = this._txDown;
    if (txLoose(work)) { work.auto = true; work.maxW = work.w; } /* caixa antiga de largura fixa: igual na tela, mas passa a abraçar o texto */
    if (work.auto && !isNew && this.note.mode !== 'infinite' && layoutText(work).lines.length === (work.text || '').split('\n').length) work.maxW = Math.max(work.maxW || 0, page.w - work.x - 16); /* não quebra em lugar nenhum: pode crescer até a margem */
    ed.className = 'text-edit' + (isNew ? ' novo' : ''); ed.contentEditable = 'true'; ed.spellcheck = true; ed.dataset.ph = 'Digite aqui'; ed.innerHTML = rtToHtml(work);
    this.textEl = ed; this.textCtx = { page, el: work, orig: isNew ? null : src, isNew, quiet: !!quiet }; if (quiet) { ed.inputMode = 'none'; ed.classList.add('quieto'); ed.addEventListener('click', () => this.txWake()); hint('txquiet', 'Toque no texto para digitar', 2200); } this.editingId = isNew ? null : src.id;
    this.overlay.append(ed); this.txFrame(); this.styleTextEditor(); this.positionText(); this.textCtx.base = JSON.stringify(this.txPack());
    ed.addEventListener('input', (ev) => this.onTextInput(ev));
    ed.addEventListener('paste', (ev) => { const t = ev.clipboardData && ev.clipboardData.getData('text/plain'); if (!t) return; ev.preventDefault(); document.execCommand('insertText', false, t.replace(/\r/g, '')); }); /* cola só o texto, com o estilo da caixa */
    ed.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ed.blur(); this.commitText(); } });
    ed.addEventListener('blur', () => setTimeout(() => {
      if (this.textEl !== ed || this._rtHold) return;
      const a = document.activeElement; if (a === ed || (a && a.closest && a.closest('#textBar,#popRoot'))) return;
      this.commitText();
    }, 0));
    document.addEventListener('selectionchange', this._rtSelFn || (this._rtSelFn = () => this.onTextSel()));
    const at = !isNew && !quiet && D && performance.now() - D.t < 900 ? D : null;
    setTimeout(() => {
      if (this.textEl !== ed) return; ed.focus({ preventScroll: true });
      try { document.execCommand('styleWithCSS', false, true); document.execCommand('defaultParagraphSeparator', false, 'div'); } catch (_) {}
      let r = at && document.caretRangeFromPoint ? document.caretRangeFromPoint(at.x, at.y) : null; /* o cursor vai para onde você tocou */
      if (!r || !ed.contains(r.startContainer)) { r = document.createRange(); r.selectNodeContents(ed.lastElementChild || ed); r.collapse(false); }
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); this.txView();
    }, 30);
    this.buildTextBar(); this.requestRender();
  },
  /* tocou no texto: agora sim o teclado (tirar e devolver o foco faz o Android reler o inputmode), com o cursor onde tocou */
  txWake() {
    const ed = this.textEl, c = this.textCtx; if (!ed || !c.quiet) return; c.quiet = false; ed.classList.remove('quieto'); ed.inputMode = 'text';
    const s = getSelection(), r = s.rangeCount && ed.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null, h = this._rtHold; this._rtHold = true; ed.blur(); ed.focus({ preventScroll: true });
    if (r) { s.removeAllRanges(); s.addRange(r); this._rtRange = r.cloneRange(); } setTimeout(() => { this._rtHold = h; }, 0); this.updateTextBar();
  },
  /* o item como está agora na tela */
  txPack() {
    const ed = this.textEl, e = this.textCtx.el, r = rtFromDom(ed, e), n = { ...e, text: r.text }; if (r.spans) n.spans = r.spans; else delete n.spans;
    if (n.auto) { delete n.w; n.w = Math.max(8, Math.ceil(layoutText({ ...n }).w * 10) / 10); } return n;
  },
  commitText() {
    const ed = this.textEl; if (!ed) return; const n = this.txPack(), { page, from, orig, isNew, base } = this.textCtx, fr = this._fr; this.textEl = null; this.editingId = null; this._fr = null; this._rtHold = false;
    document.removeEventListener('selectionchange', this._rtSelFn); if (this.action && this.action.kind === 'tx') this.action = null;
    const tb = $('#textBar'); if (tb) { tb.id = ''; tb.classList.add('out'); setTimeout(() => tb.remove(), 160); } if (fr) { fr.classList.add('out'); setTimeout(() => fr.remove(), 180); } ed.remove(); $('#editor').classList.remove('tx-on');
    if (isNew) { if (n.text || n.sticky) this.recAdd(page, n); }
    else if (!n.text && !n.sticky) this.recRemove(from || page, orig);
    else if (from) { this.recRemove(from, orig); this.recAdd(page, n); }
    else if (JSON.stringify(n) !== base) this.recReplace(page, orig, n);
    else { this.requestRender(); return; }
    this._mvHold = { pids: new Set([page.id]), t: performance.now() }; /* a camada de cima segura a página até os blocos terem o texto novo (não pisca) */
    this.opCommit(); this.requestRender();
  },

  /* ---------- posição e medida ---------- */
  styleTextEditor() {
    const ed = this.textEl, e = this.textCtx.el, M = rtMetrics(e);
    ed.style.font = textFont(e); ed.style.lineHeight = M.LH + 'px'; ed.style.color = e.color; ed.style.textAlign = e.align || 'left'; ed.classList.toggle('degrade', !!e.fade); ed.style.backgroundImage = e.fade ? Fades.cssLin(e.fade) : ''; ed.classList.toggle('ruled', !!e.ruled); this.normalizeParas(); this.txFit();
  },
  /* largura do DOM = a da linha mais longa (o CSS sozinho deixa a caixa na largura máxima quando o texto quebra) */
  txFit() {
    const ed = this.textEl, c = this.textCtx, e = c.el, empty = !ed.textContent.replace(/\u200b/g, ''); ed.classList.toggle('vazio', empty && !e.sticky);
    if (!e.auto) { ed.style.width = e.w - (e.sticky ? 2 * STICKY_PAD : 0) + 'px'; ed.style.maxWidth = ''; }
    else {
      const max = e.maxW || 600; ed.style.width = 'max-content'; ed.style.maxWidth = max + 'px';
      if (!empty && ed.offsetWidth >= max - 1) { const r = document.createRange(), k = ed.getBoundingClientRect().width / ed.offsetWidth || 1; let m = 0; for (const d of ed.children) { r.selectNodeContents(d); let a = Infinity, b = -Infinity; for (const q of r.getClientRects()) if (q.width) { a = Math.min(a, q.left); b = Math.max(b, q.right); } if (b > a) m = Math.max(m, (b - a) / k + (parseFloat(d.style.paddingLeft) || 0) * (d.style.textIndent ? 0 : 1)); } if (m) { const h = ed.offsetHeight, w = layoutText(this.txPack()).w + 1.2, dom = Math.min(max, m + 0.8) + 'px'; ed.style.width = Math.min(max, w) + 'px'; if (ed.offsetHeight !== h) ed.style.width = dom; } } /* a conta da folha não inclui o espaço do fim da linha; se com ela o texto quebrasse em outro lugar, vale a do DOM */ /* por parágrafo: o retângulo da caixa inteira incluiria os próprios parágrafos, sempre na largura máxima */
    }
    c.w = ed.offsetWidth; c.h = ed.offsetHeight;
  },
  positionText() {
    const ed = this.textEl; if (!ed) return; const c = this.textCtx, { page, el } = c, o = this.layout[this.pageIdx(page)], z = this.cam.z; if (!o) return;
    const pad = el.sticky ? STICKY_PAD : 0, k = c.k || 1, s = this.toScreen(el.x + pad + o.x, el.y + pad + rtMetrics(el).shift * k + o.y);
    ed.style.transform = `translate(${s.x}px,${s.y}px) scale(${z * k})`; this.txPlace();
    if (this._txH !== this.H) { const f = this._txH; this._txH = this.H; if (f) setTimeout(() => this.txView(), 60); } /* o teclado abriu ou fechou */
  },
  /* moldura da caixa em unidades da folha (enquanto puxa um lado, c.box é a largura do dedo) */
  txBox() { const c = this.textCtx, e = c.el, k = c.k || 1; return c.box || { x: e.x, y: e.y, w: c.w * k, h: c.h * k }; },
  txScreen() { const b = this.txBox(), o = this.layout[this.pageIdx(this.textCtx.page)], s = this.toScreen(b.x + o.x, b.y + o.y), z = this.cam.z; return { x: s.x - 6, y: s.y - 6, w: b.w * z + 12, h: b.h * z + 12 }; },
  txFrame() {
    $('#editor').classList.add('tx-on'); this._txH = this.H; if (this.textCtx.el.sticky) return;
    const f = (this._fr = el('div', { class: 'tx-fr' })); f._p = {}; for (const k of ['t', 'b', 'l', 'r']) f.append((f._p[k] = el('u', { class: k }))); for (const k of ['nw', 'ne', 'sw', 'se', 'e', 'w', 'mv']) f.append((f._p[k] = el('span', { class: 'tx-h ' + k }, el('i', { html: k === 'mv' ? icon('move') : '' })))); f.append((f._p.lab = el('b', {})));
    f.addEventListener('mousedown', (ev) => ev.preventDefault()); /* não tira o cursor do texto */ this.overlay.append(f);
  },
  txPlace() {
    const f = this._fr; if (!f) return; const b = this.txScreen(), P = f._p, T = (n, x, y, s = '') => { n.style.transform = `translate(${x}px,${y}px)${s}`; }, xm = b.x + b.w / 2, ym = b.y + b.h / 2;
    T(P.t, b.x, b.y, ` scaleX(${b.w})`); T(P.b, b.x, b.y + b.h, ` scaleX(${b.w})`); T(P.l, b.x, b.y, ` scaleY(${b.h})`); T(P.r, b.x + b.w, b.y, ` scaleY(${b.h})`);
    T(P.nw, b.x, b.y); T(P.ne, b.x + b.w, b.y); T(P.sw, b.x, b.y + b.h); T(P.se, b.x + b.w, b.y + b.h); T(P.e, b.x + b.w, ym); T(P.w, b.x, ym); f.classList.toggle('low', b.h < 52); T(P.mv, xm, b.y - 24); T(P.lab, b.x + b.w + 14, b.y + b.h + 10);
  },
  /* alça sob o ponto da tela; dentro do texto só vale bem perto do canto */
  txHit(p) {
    if (!this._fr) return null; const b = this.txScreen(), x2 = b.x + b.w, y2 = b.y + b.h, ym = b.y + b.h / 2, H = [['se', x2, y2], ['nw', b.x, b.y], ['ne', x2, b.y], ['sw', b.x, y2], ['e', x2 + 4, ym], ['w', b.x - 4, ym], ['mv', b.x + b.w / 2, b.y - 24]].filter(([k]) => b.h >= 52 || (k !== 'ne' && k !== 'sw'));
    const inn = p.x > b.x + 8 && p.x < x2 - 8 && p.y > b.y + 4 && p.y < y2 - 4; if (inn) return null; let best = null, bd = 28; for (const [k, x, y] of H) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = k; } }
    if (!best && p.x > b.x - 12 && p.x < x2 + 12 && p.y > b.y - 12 && p.y < y2 + 12) best = 'mv'; return best; /* a própria moldura também move */
  },

  /* ---------- puxar as alças digitando ---------- */
  txGrab(e) {
    if (!this.textEl || this.gesture || this.action) return false; const p = this.pt(e), h = this.txHit(p); if (!h) return false; if (e.pointerType === 'mouse' && e.button) return false;
    e.preventDefault(); try { this.stage.setPointerCapture(e.pointerId); } catch (_) {} const c = this.textCtx, ed = this.textEl; this.txFit(); this._rtHold = true;
    this.pointers.set(e.pointerId, { ...p, sx: p.x, sy: p.y, type: e.pointerType, t0: performance.now(), drawing: true }); if (e.pointerType === 'pen') this.penDown = true;
    const a = (this.action = { pid: e.pointerId, ptype: e.pointerType, t0: performance.now(), tool: 'text', kind: 'tx', h, sx: p.x, sy: p.y, start: p, e0: { ...c.el }, b: { x: c.el.x, y: c.el.y, w: c.w, h: c.h } });
    if (h === 'e' || h === 'w') { const w = ed.style.width; ed.style.width = 'max-content'; ed.style.maxWidth = 'none'; a.nat = ed.offsetWidth; a.min = Math.min(a.nat, txMin(this.txPack())); ed.style.width = w; ed.style.maxWidth = c.el.auto ? (c.el.maxW || 600) + 'px' : ''; }
    this._fr.classList.remove('snap'); this._fr.classList.add('drag', 'd-' + h); return true;
  },
  txMove(p) { const a = this.action; a.p = p; if (!a.raf) a.raf = requestAnimationFrame(() => { a.raf = 0; if (this.action === a && this.textEl) this.txStep(a); }); },
  txStep(a) {
    const c = this.textCtx, e = c.el, z = this.cam.z, dx = (a.p.x - a.start.x) / z, dy = (a.p.y - a.start.y) / z, b = a.b, h = a.h, lab = this._fr._p.lab;
    if (h === 'mv') { e.x = a.e0.x + dx; e.y = a.e0.y + dy; if (e.ruled) { const g = this.ruledFor(c.page), M = rtMetrics(e); if (g) e.y = g.o + Math.round((e.y + M.LH - g.o) / g.s) * g.s - M.LH; } return this.positionText(); }
    if (h.length === 2) { /* canto: só transform enquanto puxa; a letra de verdade muda ao soltar */
      const X = h[1] === 'e' ? 1 : -1, Y = h[0] === 's' ? 1 : -1, k0 = ((b.w + X * dx) * b.w + (b.h + Y * dy) * b.h) / (b.w * b.w + b.h * b.h), size = txSize(a.e0.size * k0, a.fim), k = (c.k = size / a.e0.size);
      e.x = X < 0 ? b.x + b.w * (1 - k) : b.x; e.y = Y < 0 ? b.y + b.h * (1 - k) : b.y; a.size = size; lab.textContent = fmtW(txSize(size, 1)); return this.positionText();
    }
    const X = h === 'e' ? 1 : -1, just = e.align === 'justify'; let w = Math.max(a.min, b.w + X * dx); const one = !just && w >= a.nat; if (one) w = a.nat;
    if (just) e.w = w; else { e.auto = true; e.maxW = one ? a.nat + 1 : w; } this.txFit();
    const x = X < 0 ? b.x + b.w - w : b.x, f = e.align === 'right' ? 1 : e.align === 'center' ? 0.5 : 0; c.box = { x, y: b.y, w, h: c.h }; e.x = x + (w - c.w) * f; lab.textContent = one ? 'uma linha' : ''; this.positionText();
  },
  txEnd(a) {
    const c = this.textCtx, e = c && c.el, f = this._fr; if (!this.textEl || !f) return; if (a.raf) { cancelAnimationFrame(a.raf); a.raf = 0; } a.fim = 1; if (a.p) this.txStep(a);
    f.classList.remove('drag', 'd-' + a.h); this.txSnap();
    if (a.size) { const k = c.k; c.k = 0; e.size = a.size; if (e.auto) e.maxW = (a.e0.maxW || 600) * k + 0.05; else e.w = a.e0.w * k; if (e.ruled) this.applyRuled(c.page, e, true); this.txKeep(); this.styleTextEditor(); }
    c.box = null; if (a.h === 'mv') this.txPage(); this._rtHold = false; this.positionText(); this.restoreTextSel(); this.updateTextBar();
  },
  txUndo(a) { if (a.raf) cancelAnimationFrame(a.raf); const c = this.textCtx, f = this._fr; this._rtHold = false; if (!this.textEl || !f) return; f.classList.remove('drag', 'd-' + a.h); c.el = { ...a.e0 }; c.k = 0; c.box = null; this.styleTextEditor(); this.positionText(); },
  /* a moldura termina o caminho até abraçar o texto (só transform) */
  txSnap() { const f = this._fr; if (!f || Today.calm()) return; f.classList.add('snap'); clearTimeout(this._snT); this._snT = setTimeout(() => f.classList.remove('snap'), 220); },
  /* levada para outra página */
  txPage() {
    const c = this.textCtx, e = c.el; if (this.note.mode === 'infinite') return; const i = this.pageIdx(c.page), o = this.layout[i], d = this.pageIndexAt(o.x + e.x + c.w / 2, o.y + e.y + c.h / 2); if (d < 0 || d === i) return;
    const q = this.layout[d]; if (!c.isNew && !c.from) c.from = c.page; c.page = this.note.pages[d]; if (c.from === c.page) c.from = null; e.x += o.x - q.x; e.y += o.y - q.y;
  },
  /* o cursor sempre à vista, entre o título e a barra (teclado aberto, texto que cresce) */
  txView() {
    const ed = this.textEl; if (!ed || this.action) return; const s = getSelection(), sr = this.stage.getBoundingClientRect(), tb = $('#textBar'), er = ed.getBoundingClientRect(); let r = null;
    if (s.rangeCount && ed.contains(s.anchorNode)) { const g = s.getRangeAt(0).cloneRange(); g.collapse(false); r = g.getClientRects()[0]; if (!r) { let n = s.anchorNode; if (n.nodeType !== 1) n = n.parentElement; r = n === ed ? null : n.getBoundingClientRect(); } }
    const top = (r ? r.top : er.top) - sr.top, bot = (r ? r.bottom : er.bottom) - sr.top, lo = (tb ? tb.offsetTop : this.H) - 30, hi = 96, tk = (this._vwT = (this._vwT || 0) + 1), d = bot > lo ? bot - lo : top < hi ? top - hi : 0; if (Math.abs(d) < 2) return;
    const y0 = this.cam.y, y1 = y0 + d / this.cam.z, t0 = performance.now(), ms = Today.calm() ? 1 : 200, z = this.cam.z, step = () => { if (this._vwT !== tk || this.textEl !== ed || this.cam.z !== z || this.gesture) return; const t = Math.min(1, (performance.now() - t0) / ms), q = 1 - (1 - t) ** 3; this.cam.y = y0 + (y1 - y0) * q; this.clampCam(); this.requestRender(); if (t < 1) requestAnimationFrame(step); }; step();
  },

  /* ---------- digitar ---------- */
  /* recuo pendurado das listas (igual ao desenho no canvas) */
  normalizeParas() {
    const ed = this.textEl; if (!ed) return; const M = rtMetrics(this.textCtx.el);
    // texto solto na raiz vai para dentro de um parágrafo (mantendo o cursor)
    if ([...ed.childNodes].some((n) => n.nodeType === 3 || (n.nodeType === 1 && !/^(DIV|P)$/.test(n.nodeName)))) {
      const s = getSelection(), an = s.anchorNode, ao = s.anchorOffset;
      const blocks = []; let cur = null;
      for (const n of [...ed.childNodes]) { if (n.nodeType === 1 && /^(DIV|P)$/.test(n.nodeName)) { cur = null; blocks.push(n); } else { if (!cur) { cur = document.createElement('div'); ed.insertBefore(cur, n); blocks.push(cur); } cur.append(n); } }
      if (an && ed.contains(an)) try { s.collapse(an, ao); } catch (_) {}
    }
    for (const d of ed.children) {
      const m = d.textContent.replace(/\u00a0/g, ' ').match(LIST_RE), w = m ? rtMeasure(M.rootFont, m[1]) : 0, k = w ? w + 'px' : '';
      if (d.style.paddingLeft !== k) { d.style.paddingLeft = k; d.style.textIndent = w ? -w + 'px' : ''; }
    }
  },
  curPara() { const s = getSelection(); let n = s.anchorNode; if (!n || !this.textEl || !this.textEl.contains(n)) return null; while (n && n.parentNode !== this.textEl) n = n.parentNode; return n && n.nodeType === 1 ? n : null; },
  caretEnd(p) { const r = document.createRange(), s = getSelection(); r.selectNodeContents(p); r.collapse(false); s.removeAllRanges(); s.addRange(r); },
  onTextInput(ev) {
    const ed = this.textEl; if (!ed) return;
    if (ev && ev.inputType === 'insertParagraph') { // Enter numa lista continua a lista
      const p = this.curPara(), prev = p && p.previousElementSibling;
      const m = prev && prev.textContent.replace(/\u00a0/g, ' ').match(LIST_RE);
      if (m) {
        if (prev.textContent.replace(/\u00a0/g, ' ').trim() === m[1].trim()) { prev.innerHTML = '<br>'; p.remove(); const r = document.createRange(); r.setStart(prev, 0); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); }
        else { const nm = /^\d/.test(m[1]) ? (parseInt(m[1], 10) + 1) + m[1].replace(/^\d+/, '') : m[1] === '☑ ' ? '☐ ' : m[1]; document.execCommand('insertText', false, nm); }
      }
    }
    if (ev && /^insert(Text|CompositionText)$/.test(ev.inputType || '')) this.txShort();
    this.normalizeParas(); this.txFit();
    const e = this.textCtx.el;
    if (e.sticky) { const r = rtFromDom(ed, e); e.text = r.text; e.spans = r.spans; _textCache.delete(e); this.requestRender(); }
    this.positionText(); this.txView();
  },
  /* atalhos no começo da linha: "- " ou "* " = tópico, "[] " = tarefa, "# " = Título, "## " = Subtítulo (só no texto que ainda está vazio) */
  txShort() {
    const p = this.curPara(), t = p ? p.textContent.replace(/\u00a0/g, ' ') : '', m = /^(-|\*|\[ ?\]|#{1,2}) $/.exec(t); if (!m) return;
    if (m[1][0] === '#') { if (this.textEl.textContent.replace(/\u00a0/g, ' ') !== t || this.textCtx.el.sticky) return; p.innerHTML = '<br>'; this.caretEnd(p); return this.txStyle(this.txStyles()[m[1].length - 1]); }
    p.textContent = m[1][0] === '[' ? '☐ ' : '• '; this.caretEnd(p);
  },
  onTextSel() { if (!this.textEl) return; const s = getSelection(); if (s.rangeCount && this.textEl.contains(s.anchorNode)) { this._rtRange = s.getRangeAt(0).cloneRange(); this.updateTextBar(); } },
  restoreTextSel() { const ed = this.textEl; if (!ed) return; const s0 = getSelection(); if (document.activeElement === ed && s0.rangeCount && ed.contains(s0.anchorNode)) return; /* o cursor não saiu: a seleção da tela vale mais que a guardada */ ed.focus({ preventScroll: true }); if (this._rtRange && ed.contains(this._rtRange.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(this._rtRange); } },
  textCmd(cmd, val) { this.restoreTextSel(); const q = this.textCtx.quiet && getSelection().isCollapsed; if (q) getSelection().selectAllChildren(this.textEl); /* sem teclado e sem trecho marcado: vale para o texto todo */ try { document.execCommand('styleWithCSS', false, true); document.execCommand(cmd, false, val); } catch (_) {} if (q) { getSelection().collapseToEnd(); this._rtRange = getSelection().getRangeAt(0).cloneRange(); } this.onTextInput(); this.updateTextBar(); },
  /* listas: põe ou tira o prefixo nos parágrafos selecionados */
  toggleList(kind) {
    this.restoreTextSel(); const ed = this.textEl, s = getSelection(); if (!s.rangeCount) return;
    const r = s.getRangeAt(0); let paras;
    if (r.collapsed) { let n = r.startContainer; if (n === ed) n = ed.children[Math.max(0, r.startOffset - 1)]; else while (n && n.parentNode !== ed) n = n.parentNode; paras = n && n.nodeType === 1 ? [n] : []; }
    else paras = [...ed.children].filter((d) => r.intersectsNode(d));
    if (!paras.length) return;
    const pre = (i) => (kind === 'b' ? '• ' : kind === 'c' ? '☐ ' : i + 1 + '. ');
    const isK = (m) => m && (kind === 'b' ? m[1] === '• ' : kind === 'c' ? /^[☐☑] $/.test(m[1]) : /^\d/.test(m[1]));
    const all = paras.every((d) => isK(d.textContent.replace(/\u00a0/g, ' ').match(LIST_RE)));
    paras.forEach((d, i) => {
      const m = d.textContent.replace(/\u00a0/g, ' ').match(LIST_RE);
      const tw = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let tn = tw.nextNode();
      if (m && tn) { let left = m[1].length; while (tn && left > 0) { const k = Math.min(left, tn.data.length); tn.data = tn.data.slice(k); left -= k; tn = tw.nextNode(); } }
      if (!all) { const first = document.createTreeWalker(d, NodeFilter.SHOW_TEXT).nextNode(); if (first) first.data = pre(i) + first.data; else d.innerHTML = rtEsc(pre(i)); }
    });
    this.caretEnd(paras[paras.length - 1]); this.onTextInput();
  },

  /* ---------- estilo da caixa toda ---------- */
  setBoxStyle(patch, quiet) { // alinhamento, tamanho, entrelinha, fonte, linhas do modelo
    const c = this.textCtx, e = c.el, s0 = e.size, p0 = patch.size ? this.txPack() : null; Object.assign(e, patch); if (patch.color && !patch.fade) delete e.fade; if (p0) { const q = txGrow(p0, { ...p0, ...patch }, c.page, this.note.mode === 'infinite'); if (e.auto) e.maxW = q.maxW; else if (e.w) e.w = q.w; } _textCache.delete(e);
    if (patch.align) { if (e.align === 'justify') { if (e.auto) { e.w = Math.max(c.w, Math.min(e.maxW || 600, 420)); delete e.auto; } } else if (!e.sticky && !e.auto) { e.auto = true; e.maxW = e.w; } }
    if (e.ruled && patch.size) this.applyRuled(c.page, e, true);
    this.styleTextEditor(); if (!quiet) this.txSnap(); this.positionText(); this.updateTextBar(); if (e.sticky) this.requestRender();
    if (!quiet && s0 !== e.size && !Today.calm()) { const t = this.textEl.style.transform; this.textEl.animate([{ transform: t.replace(/scale\(([\d.]+)\)/, (m, z) => `scale(${(z * s0) / e.size})`) }, { transform: t }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }); } /* a letra cresce até o tamanho novo */
    this.txKeep(); if (!this._rtHold) this.restoreTextSel();
  },
  /* v2.43.0: degradê do texto aberto (tira a cor própria dos trechos) */
  txFade(f) {
    const c = this.textCtx; if (!this.textEl) return this.fadeTo(f); if (!f) { delete c.el.fade; return this.setBoxStyle({}, true); }
    this.txStyle({ size: c.el.size, color: f.c[0] }); c.el.fade = f; this.setBoxStyle({}, true);
  },
  /* tamanho e estilo das caixas SELECIONADAS (barra da seleção e barra da ferramenta), sem abrir o teclado */
  txSel(patch) {
    if (!this.sel) return; const page = this.pageById(this.sel.pageId), D = { b: patch.bold !== undefined, f: !!patch.font, c: !!patch.color };
    for (const e of this.selElements()) if (e.type === 'text' && !e.lock && !e.tw) {
      const n = { ...(patch.size ? txAuto(e) : e), ...patch }; if (patch.color) delete n.fade; if (n.spans) { n.spans = n.spans.map((s) => { const q = { ...s }; for (const k in D) if (D[k]) delete q[k]; return q; }); if (!n.spans.some((s) => Object.keys(s).length > 1)) delete n.spans; }
      if (patch.size) { txGrow(e, n, page, this.note.mode === 'infinite'); if (n.ruled) this.applyRuled(page, n, true, e.y + rtMetrics(e).base); } this.recReplace(page, e, n);
    }
    this.opCommit(); this.requestRender();
  },
  /* o próximo texto nasce como o último que você ajustou */
  txKeep() { const c = this.textCtx, e = c.el, st = Store.settings.tools.text; if (e.sticky || !c.isNew) return; Object.assign(st, { size: e.size, font: e.font || 'sys', bold: !!e.bold, align: e.align || 'left', lh: e.lh || 1.3, ruled: !!e.ruled }); Store.saveSettings(); },
  txStyles() { const S = Store.settings; if (!Array.isArray(S.textStyles) || !S.textStyles.length) S.textStyles = clone(TX_STYLES); return S.textStyles; },
  /* aplica um estilo ao texto inteiro (tira negrito, fonte e cor postos em pedaços) */
  txStyle(st) {
    const patch = { size: st.size, ...(st.bold !== undefined ? { bold: !!st.bold } : {}), ...(st.font ? { font: st.font } : {}), ...(st.color ? { color: st.color } : {}), ...(st.lh ? { lh: st.lh } : {}) };
    if (!this.textEl) return UI.applyTextStyle(patch);
    const c = this.textCtx, n = this.txPack(), at = this.txCaret(); if (n.spans) { const K = [...(st.bold !== undefined ? ['b'] : []), ...(st.font ? ['f'] : []), ...(st.color ? ['c'] : [])]; n.spans = n.spans.map((s) => { const q = { ...s }; for (const k of K) delete q[k]; return q; }); }
    Object.assign(n, { bold: patch.bold ?? n.bold, font: patch.font || n.font, color: patch.color || n.color }); this.textEl.innerHTML = rtToHtml(n); Object.assign(c.el, { bold: n.bold, font: n.font, color: n.color }); if (patch.color) { if (st.fade) c.el.fade = clone(st.fade); else delete c.el.fade; } this.normalizeParas(); this.txCaret(at); this.setBoxStyle({ size: patch.size, ...(patch.lh ? { lh: patch.lh } : {}) });
  },
  /* cursor como posição no texto (sobrevive a refazer o DOM) */
  txCaret(at) {
    const ed = this.textEl, s = getSelection();
    if (at === undefined) { if (!s.rangeCount || !ed.contains(s.anchorNode)) return null; const r = document.createRange(); r.selectNodeContents(ed); r.setEnd(s.anchorNode, s.anchorOffset); let p = this.curPara(), i = p ? [...ed.children].indexOf(p) : 0; const q = document.createRange(); if (p) { q.selectNodeContents(p); q.setEnd(s.anchorNode, s.anchorOffset); } return [i, p ? q.toString().length : 0]; }
    const p = ed.children[at ? at[0] : ed.children.length - 1] || ed.lastElementChild; if (!p) return; let left = at ? at[1] : 1e9; const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n, last = null;
    while ((n = w.nextNode())) { last = n; if (left <= n.data.length) { s.collapse(n, left); break; } left -= n.data.length; } if (!n) last ? s.collapse(last, last.data.length) : this.caretEnd(p); if (s.rangeCount) this._rtRange = s.getRangeAt(0).cloneRange();
  },

  /* ---------- barra (embaixo, no lugar da barra da ferramenta: não anda com o texto nem o cobre) ---------- */
  buildTextBar() {
    let bar = $('#textBar'); if (bar) bar.remove(); const sticky = this.textCtx.el.sticky, t = (this._tb = {});
    bar = el('div', { id: 'textBar', class: 'sel-bar text-bar', role: 'toolbar', 'aria-label': 'Formatar o texto' }); this.stage.append(bar);
    bar.addEventListener('mousedown', (ev) => ev.preventDefault()); /* mantém o cursor no texto */ bar.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    const B = (html, title, fn, cls = '') => { const b = el('button', { class: 'icon-btn ' + cls, title, 'aria-label': title, onclick: (ev) => { ev.preventDefault(); fn(b); } }); b.innerHTML = html; bar.append(b); return b; }, sep = () => bar.append(el('span', { class: 'tb-sep' }));
    if (!sticky) t.st = B('<span class="tb-font">Texto</span>' + icon('chevDown'), 'Estilo', (b) => this.txPop(b, this.stylePop()), 'wide');
    t.font = B('<span class="tb-font">Aa</span>' + icon('chevDown'), 'Fonte', (b) => this.fontPop(b), 'wide');
    sep();
    const step = (d) => this.setBoxStyle({ size: clamp(Math.round((this.textCtx.el.size + d) * 2) / 2, TX_MIN, TX_MAX) }, true), rep = (b, d) => { let a = 0, i = 0; const off = () => { clearTimeout(a); clearInterval(i); }; b.addEventListener('pointerdown', () => { off(); a = setTimeout(() => { i = setInterval(() => { b._rep = 1; if (!b.isConnected) return off(); step(d); }, 70); }, 380); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, off); };
    for (const [ic, n, d] of [['minus', 'Diminuir a letra', -1], ['plus', 'Aumentar a letra', 1]]) { const b = B(icon(ic), n + ' (segure para ir mais rápido)', () => { if (b._rep) { b._rep = 0; return; } step(d); }); rep(b, d); if (d < 0) t.sz = B('', 'Tamanho da letra', (x) => this.txPop(x, this.sizePop()), 'tb-size'); }
    sep();
    t.b = B('<b>B</b>', 'Negrito', () => this.textCmd('bold')); t.i = B('<i style="font-family:Georgia,serif">I</i>', 'Itálico', () => this.textCmd('italic')); t.u = B('<u>U</u>', 'Sublinhado', () => this.textCmd('underline')); t.s = B('<s>S</s>', 'Tachado', () => this.textCmd('strikeThrough'));
    sep();
    const hold = (fn) => { this._rtHold = true; fn(() => { this._rtHold = false; setTimeout(() => this.restoreTextSel(), 0); }); };
    t.c = B('<span class="tb-a">A<i></i></span>', 'Cor do texto', (b) => hold((done) => { colorPop(b, '#111827', (c) => { this._rtHold = false; this.restoreTextSel(); this.textCmd('foreColor', c); }); openPop._close = done; }));
    if (!sticky) B(icon('fade'), 'Degradê', (b) => this.txPop(b, el('div', { class: 'sw-pop fd-pop' }, el('div', { class: 'sw-head' }, el('span', {}, 'Degradê')), Fades.picker(() => (this.textEl && this.textCtx.el.fade) || null, (f) => this.txFade(f), { a: 0 }))));
    t.hl = B(tbIcon('hl'), 'Realce (marca-texto)', (b) => { const box = el('div', { class: 'hl-pop' }), go = (c) => { closePop(); this.textCmd('hiliteColor', c); }; for (const c of HL_PALETTE) box.append(el('button', { class: 'cdot', title: 'Realce', style: { background: c }, onclick: () => go(c) })); box.append(el('button', { class: 'btn', onclick: () => go('transparent') }, 'Sem realce')); this.txPop(b, box); });
    sep();
    if (!sticky) t.al = B(tbIcon('alignL'), 'Alinhamento e entrelinha', (b) => this.txPop(b, this.paraPop()));
    t.ls = B(tbIcon('listB'), 'Listas', (b) => menu(b, [['b', 'listB', 'Tópicos'], ['c', 'listC', 'Tarefas'], ['n', 'listN', 'Numerada']].map(([k, ic, n]) => ({ label: n, svg: tbIcon(ic), run: () => this.toggleList(k) }))));
    if (!sticky) B(icon('more'), 'Mais opções', (b) => this.txMore(b));
    B(icon('check'), 'Concluir', () => this.commitText(), 'tb-ok');
    this.updateTextBar();
  },
  /* janelinha que não tira o cursor do texto */
  txPop(b, box) { this._rtHold = true; box.addEventListener('mousedown', (ev) => ev.preventDefault()); openPop(b, box, { onClose: () => { this._rtHold = false; setTimeout(() => this.restoreTextSel(), 0); } }); },
  stylePop() {
    const L = this.txStyles(), e = this.textCtx ? this.textCtx.el : {}, box = el('div', { class: 'ts-pop' }), now = () => { const e = this.textCtx.el; return { size: e.size, bold: !!e.bold, font: e.font || 'sys', color: e.color, lh: e.lh || 1.3, ...(e.fade ? { fade: clone(e.fade) } : {}) }; };
    L.forEach((st, i) => { const more = el('button', { class: 'ts-m', title: 'Opções do estilo ' + st.n, 'aria-label': 'Opções do estilo ' + st.n, html: icon('more') });
      more.onclick = () => { const ops = [{ label: 'Guardar como o texto está agora', icon: 'check', run: () => { L[i] = { n: st.n, ...now() }; Store.saveSettings(); toast(`Estilo "${st.n}" atualizado`, 1600); } }, { label: 'Mudar o nome', icon: 'rename', run: () => this.txAsk('Nome do estilo', st.n, (n) => { L[i] = { ...st, n }; Store.saveSettings(); this.updateTextBar(); }) }, ...(L.length > 1 ? [{ label: 'Apagar o estilo', icon: 'trash', danger: true, run: () => { L.splice(i, 1); Store.saveSettings(); } }] : [])]; menu(this._tb.st, ops); };
      box.append(el('div', { class: 'ts-r' + (this.styleOf(e) === st ? ' on' : '') }, el('button', { class: 'ts-b', onclick: () => { closePop(); this.txStyle(st); } }, el('span', { style: { fontFamily: Fonts.css(st.font || e.font || 'sys'), fontWeight: st.bold ? 700 : 400, fontSize: clamp(st.size * 0.72, 13, 30) + 'px', color: st.color || 'inherit' } }, st.n), el('small', {}, fmtW(st.size))), more)); });
    box.append(el('button', { class: 'ts-add', onclick: () => { closePop(); this.txAsk('Nome do novo estilo', '', (n) => { L.push({ n, ...now() }); Store.saveSettings(); this.updateTextBar(); toast(`Estilo "${n}" guardado`, 1600); }); } }, iconEl('plus'), 'Guardar o estilo deste texto')); return box;
  },
  async txAsk(title, v, fn) { this._rtHold = true; const n = await askText(title, v); this._rtHold = false; if (n && n.trim()) fn(n.trim().slice(0, 24)); this.restoreTextSel(); },
  styleOf(e) { return this.txStyles().find((s) => s.size === e.size && !!s.bold === !!e.bold && (!s.font || s.font === (e.font || 'sys')) && (!s.color || s.color === e.color)) || null; },
  sizePop() { const cur = this.textCtx.el.size, box = el('div', { class: 'sz-pop' }); for (const s of [...new Set([...TX_SIZES, ...UI.widthList('text')])].sort((a, b) => a - b)) box.append(el('button', { class: s === cur ? 'on' : '', onclick: () => { closePop(); this.setBoxStyle({ size: s }); } }, fmtW(s))); return box; },
  paraPop() {
    const box = el('div', { class: 'pa-pop' }), draw = () => { const e = this.textCtx.el, seg = (L, cur, fn, cls = '') => el('div', { class: 'pa-seg ' + cls }, ...L.map(([k, h, n]) => el('button', { class: k === cur ? 'on' : '', title: n, 'aria-label': n, onclick: () => { fn(k); draw(); }, html: h })));
      box.replaceChildren(seg([['left', tbIcon('alignL'), 'À esquerda'], ['center', tbIcon('alignC'), 'No centro'], ['right', tbIcon('alignR'), 'À direita'], ['justify', tbIcon('alignJ'), 'Justificado']], e.align || 'left', (k) => this.setBoxStyle({ align: k })), el('small', {}, 'Entrelinha'), seg(TX_LH.map(([k, n]) => [k, n, n]), e.lh || 1.3, (k) => { if (e.ruled) { delete e.ruled; } this.setBoxStyle({ lh: k }); }, 'tx'),
        el('button', { class: 'pa-ru' + (e.ruled ? ' on' : ''), onclick: () => { const on = !e.ruled, q = { ...e }; if (this.applyRuled(this.textCtx.page, q, on)) { if (!on) delete e.ruled; this.setBoxStyle(on ? { ruled: q.ruled, y: q.y } : {}); } draw(); }, html: tbIcon('ruled') + '<span>Escrever sobre as linhas da página</span>' })); }; draw(); return box;
  },
  txMore(b) {
    const sel = (then) => { const c = this.textCtx, id = c.el.id; this.commitText(); const pg = this.note.pages.find((p) => p.elements.some((x) => x.id === id)); if (!pg) return; this.sel = { pageId: pg.id, ids: new Set([id]) }; this._lastTap = null; UI.buildSelBar(); this.requestRender(); then && then(); }, e = this.textCtx.el;
    menu(b, [{ label: 'Moldura e fundo', icon: 'frame', run: () => sel(() => setTimeout(() => UI.framePop($('#selBar')), 60)) }, { label: 'Duplicar', icon: 'copy', run: () => sel(() => this.duplicateSel && this.duplicateSel()) }, { label: 'Selecionar a caixa (girar, alinhar)', icon: 'lassoRect', run: () => sel() },
      ...(e.auto && this.note.mode !== 'infinite' ? [{ label: 'Largura até a margem', svg: tbIcon('alignJ'), run: () => { e.maxW = Math.max(60, this.textCtx.page.w - e.x - 16); this.txSnap(); this.txFit(); this.positionText(); } }] : []),
      '-', { label: 'Apagar a caixa', icon: 'trash', danger: true, run: () => { this.textEl.innerHTML = '<div><br></div>'; this.commitText(); } }]);
  },
  fontPop(anchor) {
    const box = el('div', { class: 'font-pop' }); let g = null; const cur = this._tb.fam;
    for (const f of FONTS) {
      if (f[3] !== g) { g = f[3]; box.append(el('div', { class: 'fp-g' }, g)); }
      Fonts.link(f[0]);
      box.append(el('button', { class: 'fp-i' + (cur === f[0] ? ' on' : ''), style: { fontFamily: f[2] }, onclick: () => { closePop(); this._rtHold = false; const r = this._rtRange; if (!r || r.collapsed) { this.txStyle({ size: this.textCtx.el.size, font: f[0] }); } else this.textCmd('fontName', f[2].replace(/"/g, "'")); } }, f[1]));
    }
    this.txPop(anchor, box);
  },
  updateTextBar() {
    const t = this._tb; if (!t || !this.textEl || !t.b) return; const e = this.textCtx.el;
    const q = (c) => { try { return document.queryCommandState(c); } catch (_) { return false; } };
    for (const [k, c] of [['b', 'bold'], ['i', 'italic'], ['u', 'underline'], ['s', 'strikeThrough']]) t[k].classList.toggle('on', q(c));
    let fam = e.font || 'sys', col = e.color; const s = getSelection();
    if (s.anchorNode && this.textEl.contains(s.anchorNode)) { const n = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement; const cs = getComputedStyle(n); fam = Fonts.keyFromFamily(cs.fontFamily); col = rtHex(cs.color) || col; }
    const fs = t.font.querySelector('.tb-font'); t.fam = fam; fs.style.fontFamily = Fonts.css(fam); fs.textContent = (FONT_MAP[fam] || FONT_MAP.sys)[1];
    t.c.querySelector('i').style.background = e.fade && col === (e.color || '').toLowerCase() ? Fades.css(e.fade) : col; t.sz.textContent = fmtW(e.size);
    if (t.al) t.al.innerHTML = tbIcon({ left: 'alignL', center: 'alignC', right: 'alignR', justify: 'alignJ' }[e.align || 'left']);
    if (t.st) { const st = this.styleOf(e); t.st.querySelector('.tb-font').textContent = st ? st.n : 'Estilo'; }
  },
});
