'use strict';
/* ===== v2.36.0 — atalhos rápidos (protótipo Z) =====
   QuickUI = a telinha aberta pelo botão da caneta (Editor.openQuick / closeQuick / placeQuick no crop.js, onde ficam os sinais e o
   estilo). Em cima os sete sinais e a prévia (v2.86.0: só mostra; arrastar nela mudava tamanho e altura sem querer);
   embaixo Tamanho, Estilo e Colchete (S.quickTab 'size' | 'look' | 'br'). O cabeçalho arrasta a telinha de um lado para o outro (S.quickSide).
   As mesmas chaves de sempre (QK_KEYS, por grupo de caneta). "Meu padrão" (S.qkDef, v2.86.0) vale para todos os grupos. */
const QuickUI = {
  KINDS: [['hyphen', 'Hífen', '<path d="M11 20h18"/>'], ['bullet', 'Tópico', '<circle cx="20" cy="20" r="6"/>'],
    ['roman', 'Romano', '<path d="M10 11h15M10 29h15M13 11v18M17.500 11v18M22 11v18"/><circle cx="29.500" cy="28" r="1" fill="currentColor"/>'], ['num', 'Número', '', '1.'], ['alpha', 'Letra', '', 'a)'],
    ['arrow', 'Seta', '<path d="M10 20h20M24 14l6 6-6 6"/>'], ['box', 'Caixa', '<rect x="12.500" y="12.500" width="15" height="15" rx="1"/>']],
  /* [chave do tamanho, mín, máx, padrão, chave da altura, P, M, G] */
  SZ: { hyphen: ['hyphenLen', 5, 90, 25, 'hyphenDrop', 18, 25, 40], bullet: ['bulletSize', 5, 90, 30, 'bulletDrop', 20, 30, 45], arrow: ['arrowLen', 20, 160, 70, 'arrowDrop', 50, 70, 100],
    box: ['boxSize', 15, 95, 55, 'boxDrop', 40, 55, 75], roman: ['romanSize', 15, 95, 50, 'romanDrop', 35, 50, 70], num: ['romanSize', 15, 95, 50, 'romanDrop', 35, 50, 70], alpha: ['romanSize', 15, 95, 50, 'romanDrop', 35, 50, 70] },
  BRK: ['brCurve', 'brTop', 'brLines', 'bracketDrop', 'brTip'],
  part: 'a',
  S() { return Store.settings; },
  k() { return Store.settings.quickKind || 'hyphen'; },
  tab() { const t = Store.settings.quickTab; return t === 'br' ? 'br' : t === 'look' || t === 'sign' ? 'look' : 'size'; },
  name(k = this.k()) { return this.KINDS.find((x) => x[0] === k)[1]; },
  live() { return !!(this.box && this.box.isConnected && Editor._qk === this.box); },

  open() {
    const E = Editor; E.qkSync(); E.closeQuick(); this.part = 'a'; const grp = typeof UI !== 'undefined' && UI.group ? UI.group() : null;
    this.title = el('h2', {}); this.pin = Pane.btn('pin', 'Manter aberta depois de colocar', () => { E._qkPin = !E._qkPin; this.pin.setAttribute('aria-pressed', String(E._qkPin)); if (E._qkPin) hint('qkpin', 'Cada toque da caneta coloca um; feche no × para voltar a escrever'); }); this.pin.setAttribute('aria-pressed', 'false');
    const hd = el('header', { class: 'qu-hd' }, this.title, grp ? el('small', { title: 'Os ajustes são guardados por grupo de caneta' }, grp.name) : null, el('span', { class: 'td-sp' }), this.pin, Pane.btn('x', 'Fechar', () => E.closeQuick()));
    this.kinds = el('div', { class: 'qu-ks', role: 'tablist', 'aria-label': 'Qual atalho' }, el('i', { 'aria-hidden': 'true' }), ...this.KINDS.map(([k, n, d, t]) => el('button', { class: 'td-p', role: 'tab', 'aria-label': n, title: n, onclick: () => this.pick(k) }, d ? el('span', { html: `<svg viewBox="0 0 40 40" aria-hidden="true">${d}</svg>` }) : el('b', {}, t))));
    this.cv = el('canvas', {});
    this.pv = el('div', { class: 'qu-pv', role: 'img', 'aria-label': 'Prévia' }, this.cv);
    this.next = el('div', { class: 'qu-nx' });
    this.tabs = el('div', { class: 'qu-tabs', role: 'tablist', 'aria-label': 'O que ajustar' }, ...[['size', 'Tamanho'], ['look', 'Estilo'], ['br', 'Colchete']].map(([v, n]) => el('button', { class: 'td-p', role: 'tab', 'data-v': v, onclick: () => { this.S().quickTab = v; Store.saveSettings(); this.render(); } }, n)));
    this.body = el('div', { class: 'qu-bd np-sc' });
    const ft = el('footer', { class: 'np-links qu-ft' }, el('button', { class: 'td-p', title: 'Procura nas suas notas e mostra primeiro o que você mais usa', onclick: () => E.qkLearnAsk(this.k(), () => this.render()) }, iconEl('fromNote'), 'Copiar das notas'), el('span', { class: 'td-sp' }), (this.mine = el('button', { class: 'td-p qu-my', onclick: () => this.myMenu() }, iconEl('star'), 'Meu padrão')));
    const box = el('section', { class: 'np qu in', 'aria-label': 'Atalhos rápidos' }, hd, this.kinds, this.pv, this.next, this.tabs, this.body, ft);
    this.box = box; $('#editor').append(box); E._qk = box; E._qkDraw = () => this.placed(); E._hyArm = { t: performance.now(), panel: true }; this.dragHd(hd); this.side(); this.render();
    setTimeout(() => { if (this.box === box) this.scan(() => {}, () => this.live()).catch(() => {}); }, 700); /* v2.100.2: a busca do "Copiar das notas" já adianta */
  },
  close() { const b = this.box; if (!b) return; this.box = null; clearInterval(this._iv); clearTimeout(this._to); b.classList.add('out'); setTimeout(() => b.remove(), 200); },
  /* depois de colocar um com a telinha fixada: só o "Próximo" e a prévia mudam */
  placed() { if (!this.live()) return; this.nextRow(); this.draw(); },
  pick(k) { if (k === this.k()) return; this.S().quickKind = k; Store.saveSettings(); if (!Editor.SEQ[k] && this.part === 's') this.part = 'a'; this.render(); },
  save() { Store.saveSettings(); this.draw(); },

  /* ----- lado da tela: arrastar o cabeçalho ----- */
  side() { const l = this.S().quickSide === 'l', b = this.box, z = b.getBoundingClientRect().width / (b.offsetWidth || 1) || 1; b.classList.toggle('l', l); b.style.left = l ? Math.max(12, Editor.barMargins().mL + 6) / z + 'px' : 'auto'; b.style.right = l ? 'auto' : ''; },
  dragHd(hd) {
    let g = null; const b = this.box, k = () => b.getBoundingClientRect().width / (b.offsetWidth || 1) || 1;
    hd.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); g = { id: e.pointerId, x: e.clientX, k: k() }; try { hd.setPointerCapture(e.pointerId); } catch (_) { /* sem captura */ } });
    hd.addEventListener('pointermove', (e) => { if (!g || g.id !== e.pointerId) return; const dx = e.clientX - g.x; if (!g.on && Math.abs(dx) < 8) return; g.on = true; b.classList.remove('in'); b.style.transform = `translateX(${dx / g.k}px)`; });
    const up = (e) => { if (!g || g.id !== e.pointerId) return; const on = g.on; g = null; if (!on) return;
      const r0 = b.getBoundingClientRect(), st = Editor.stage.getBoundingClientRect(); this.S().quickSide = r0.left + r0.width / 2 < st.left + st.width / 2 ? 'l' : 'r'; Store.saveSettings(); b.style.transform = ''; this.side();
      const r1 = b.getBoundingClientRect(); if (b.animate && !Today.calm()) b.animate([{ transform: `translateX(${(r0.left - r1.left) / k()}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
    hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
  },

  /* ----- prévia ----- */
  /* desenha na medida da pauta da nota (mesma proporção da folha) e amplia */
  draw() {
    if (!this.live()) return; const E = Editor, S = this.S(), W = this.pv.clientWidth, H = this.pv.clientHeight, z = (this.pv.getBoundingClientRect().width / (W || 1)) * Math.min(3, devicePixelRatio || 1), cv = this.cv; if (!W) return;
    if (cv.width !== Math.round(W * z) || cv.height !== Math.round(H * z)) { cv.width = Math.round(W * z); cv.height = Math.round(H * z); }
    const k = this.k(), br = this.tab() === 'br', pg = E.note && E.note.pages[E.currentPageIndex()], rg = pg && E.ruledFor(pg), s = rg && rg.s > 0 ? rg.s : 32, sq = br ? Math.min(56, (H - 24) / (E.brOpt().lines + 1)) : 56, x0 = k === 'arrow' ? 40 : 18, y0 = 14, m = sq / s, ctx = cv.getContext('2d');
    ctx.setTransform(z, 0, 0, z, 0, 0); ctx.fillStyle = '#fdfdfb'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#d3dee5'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = x0 % sq; x < W; x += sq) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = y0 % sq; y < H; y += sq) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    ctx.translate(x0, y0); ctx.scale(m, m); const c = { s, cx: s / 2, cy: s / 2, left: 0, rows: true, cols: true }, els = E.quickEls(k, c, E.SEQ[k] ? E.seqNext(k) : 0).map((e) => ({ ...e, qg: 1 })) /* prévia redonda como na folha (inkPts) */, sty = E.qkStyle(k), pen = S.tools.pen || {}; let y1 = Infinity, y2 = -Infinity, x2 = 0;
    for (const e of els) { const b = elBBox(e); y1 = Math.min(y1, b.y); y2 = Math.max(y2, b.y + b.h); x2 = Math.max(x2, b.x + b.w); }
    if (br && els.length) { const h = (s * E.quickOpt().hL) / 2, g = E.bracketGeom(s / 2 - h, s / 2 + h, y1, y2, s, 0), e0 = els[0];
      drawElement(ctx, { type: 'shape', kind: 'path', pts: g.pts, rr: g.rr, color: sty.b.c === 'atalho' ? e0.color : sty.b.c || pen.color || '#111827', width: sty.b.w === 'atalho' ? e0.width : sty.b.w || pen.width || 2, fill: null }); }
    for (const e of els) drawElement(ctx, e);
    /* a escrita depois do atalho, com a cor e a grossura que a caneta vai ter */
    const col = (sty.follow && sty.d.c) || pen.color || '#111827', wd = (sty.follow && (sty.d.w || sty.a.w)) || pen.width || 2, h = s * 0.62, by = s * 0.19; let x = Math.max(s * 1.08, x2 + s * 0.16);
    for (const ch of 'rede privada') { if (ch === ' ') { x += h * 0.42; continue; } const G = E.strokeGlyph(ch); for (const L of G.P) { const pts = []; for (const [a, b] of L) pts.push(x + a * h, by + b * h, 0.5); drawElement(ctx, { type: 'stroke', tool: 'pen', pen: 'ball', color: col, width: wd, pts }); } x += (G.w + 0.14) * h; }
  },

  /* ----- peças ----- */
  /* linha com o nome, −, a faixa, + e o valor; get/set na unidade mostrada (a altura aparece ao contrário da chave: + = para cima) */
  sl(name, o) {
    const val = el('span', { class: 'qu-v' }), f = (v) => (v - o.lo) / (o.hi - o.lo), put = (v) => { v = clamp(Math.round(v), o.lo, o.hi); if (v === o.get()) return; o.set(v); sync(); this.draw(); this.marks(); };
    const tr = Pane.track(name, 0, (x) => put(o.lo + x * (o.hi - o.lo)), () => Store.saveSettings()), sync = () => { const v = o.get(); tr.set(f(v)); val.textContent = o.f(v); tr.setAttribute('aria-valuetext', o.f(v)); };
    const st = (d) => { const b = Pane.btn(d < 0 ? 'minus' : 'plus', (d < 0 ? 'Diminuir ' : 'Aumentar ') + name.toLowerCase(), () => {}, 'qu-st'), stop = () => { clearTimeout(this._to); clearInterval(this._iv); Store.saveSettings(); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); clearInterval(this._iv); put(o.get() + d); this._to = setTimeout(() => { this._iv = setInterval(() => put(o.get() + d), 60); }, 400); }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop); return b; };
    const r = el('div', { class: 'qu-sl' }, el('span', {}, name), st(-1), tr, st(1), val); r.sync = sync; sync(); this.rows.push(r); return r;
  },
  key(name, key, lo, hi, def, f = (v) => v + '%') { this.keys.push([key, def]); return this.sl(name, { lo, hi, f, get: () => this.S()[key] ?? def, set: (v) => { this.S()[key] = v; } }); },
  up(name, key, def) { this.keys.push([key, def]); return this.sl(name, { lo: -40, hi: 40, f: (v) => (v ? (v > 0 ? '+' : '−') + Math.abs(v) + '%' : 'centro'), get: () => -(this.S()[key] ?? def) || 0, set: (v) => { this.S()[key] = -v || 0; } }); },
  chip(n, on, fn, title) { return el('button', { class: 'td-p', 'aria-pressed': String(!!on), title, onclick: fn }, n); },
  seg(label, kids, cls = '') { return el('div', { class: 'np-seg qu-sg np-sc ' + cls, role: 'group', 'aria-label': label }, ...kids); },
  /* guarda tudo o que a telinha mexe; devolve a função que põe de volta */
  snap() {
    const S = this.S(), n = Editor.note, g = S.quickGroupCur, cp = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v))), o = {}, q = n && cp(n.qkPen); for (const k of QK_KEYS) if (S[k] !== undefined) o[k] = cp(S[k]);
    return () => { if (S.quickGroupCur !== g && g) { (S.quickByGroup = S.quickByGroup || {})[g] = o; } else for (const k of QK_KEYS) { if (o[k] === undefined) delete S[k]; else S[k] = o[k]; }
      if (n && Editor.note === n) { if (q === undefined) delete n.qkPen; else n.qkPen = q; Editor.markChanged(); } Store.saveSettings(); if (this.live()) this.render(); };
  },
  /* tamanhos guardados: tocar usa; tocar no que está em uso abre Renomear, Mover e Apagar */
  presets(id, seed, label) {
    const S = this.S(), P = (S.quickPresets = S.quickPresets || {}), sd = (S.quickPresetsSeeded = S.quickPresetsSeeded || {}), keys = this.keys.slice(), defs = Object.fromEntries(keys); if (seed && !sd[id]) { P[id] = [...seed, ...(P[id] || [])]; sd[id] = true; Store.saveSettings(); }
    const L = () => P[id] || [], put = (x) => { P[id] = x; Store.saveSettings(); this.render(); }, is = (p) => Object.entries(p.v).every(([k, v]) => (S[k] ?? defs[k]) === v), nm = (p) => ({ P: 'Pequeno', M: 'Médio', G: 'Grande' }[p.name] || p.name);
    const edit = (a, p) => { const l = L(), i = l.indexOf(p), mv = (d) => { const x = l.slice(); [x[i], x[i + d]] = [x[i + d], x[i]]; put(x); };
      menu(a, [{ label: 'Renomear', icon: 'rename', run: async () => { const t = await askText('Nome', nm(p)); if (t) put(l.map((x) => (x === p ? { ...p, name: t.slice(0, 18) } : x))); } }, i > 0 ? { label: 'Mover para a esquerda', icon: 'arrowLeft', run: () => mv(-1) } : null, i < l.length - 1 ? { label: 'Mover para a direita', icon: 'chevRight', run: () => mv(1) } : null,
        { label: 'Apagar', icon: 'trash', danger: true, run: () => { const u = this.snap(); put(l.filter((x) => x !== p)); Today.snack(`"${nm(p)}" apagado`, u); } }].filter(Boolean)); };
    const row = this.seg(label, [...L().map((p) => { const b = this.chip(nm(p), is(p), () => { if (is(p)) return edit(b, p); Object.assign(S, p.v); Store.saveSettings(); this.rows.forEach((r) => r.sync()); this.draw(); this.marks(); hint('qkpre', 'Toque de novo para renomear, mover ou apagar'); }); b._is = () => is(p); return b; }),
      Pane.btn('plus', 'Guardar os ajustes de agora', async () => { const t = await askText('Nome', ''); if (!t) return; const v = {}; for (const [k, d] of keys) v[k] = S[k] ?? d; put([...L(), { name: t.slice(0, 18), v }].slice(-12)); }, 'qu-add'), L().length ? null : el('span', { class: 'qu-gd' }, id === 'br' ? 'Guardar esta forma' : 'Guardar este tamanho')].filter(Boolean), 'qu-pre'); const g = row.querySelector('.qu-gd'); if (g) g.onclick = () => row.querySelector('.qu-add').click(); return row;
  },
  marks() { if (this.mine) this.mine.setAttribute('aria-pressed', String(this.isDef(this.k()))); if (this.body) this.body.querySelectorAll('.qu-pre button').forEach((b) => { if (b._is) b.setAttribute('aria-pressed', String(b._is())); }); },
  /* cores e grossuras de uma parte (a = atalho, s = sinal, d = escrita depois, b = colchete); alt = opções além das fixas */
  look(pk, cur, altC, altW) {
    const E = Editor, k = this.k(), set = (p, v) => { E.setQkPart(k, pk, p, v); this.render(true); }, cols = (UI.groupColors ? UI.groupColors() : []).slice(), cc = cur.c && cur.c !== 'atalho' ? cur.c.toLowerCase() : null; if (cc && !cols.some((c) => c.toLowerCase() === cc)) cols.unshift(cur.c);
    const out = [el('div', { class: 'qu-cl np-sc', role: 'group', 'aria-label': 'Cor' }, ...cols.map((c) => el('button', { class: 'td-p', 'aria-label': 'Cor ' + c, 'aria-pressed': String(c.toLowerCase() === cc), onclick: () => set('c', c) }, el('i', { style: { background: c } }))))];
    if (altW) { const ws = [...new Set((UI.widthList ? UI.widthList('pen') : []).map(Number).filter((x) => x > 0))]; if (cur.w > 0 && !ws.some((w) => Math.abs(w - cur.w) < 0.01)) ws.push(+cur.w); ws.sort((a, b) => a - b);
      out.push(el('div', { class: 'qu-ws np-sc', role: 'group', 'aria-label': 'Grossura' }, ...ws.map((w) => el('button', { class: 'td-p', 'aria-pressed': String(typeof cur.w === 'number' && Math.abs(cur.w - w) < 0.01), onclick: () => set('w', w) }, el('i', { style: { height: clamp(w * 1.6, 1, 10) + 'px' } }), el('small', {}, String(Math.round(w * 10) / 10).replace('.', ',')))))); }
    const ec = altC.map(([v, n]) => this.chip(n, (cur.c || null) === v, () => set('c', v))), ew = (altW || []).map(([v, n]) => this.chip(n, (cur.w || null) === v, () => set('w', v))); if (altC.length > 1) out.push(this.seg('Cor igual a', ec), this.seg('Grossura igual a', ew)); else out.push(this.seg('Igual a', [...ec, ...ew])); return out;
  },
  scope() { const E = Editor, k = this.k(), st = E.qkStyle(k), go = (v) => { E.setQkScope(k, v); this.render(true); }; return this.seg('Vale para', [this.chip('Em todas as notas', st.scope !== 'note', () => go(false)), this.chip('Só nesta', st.scope === 'note', () => go(true))]); },

  /* ----- abas ----- */
  nextRow() {
    const E = Editor, k = this.k(), seq = E.SEQ[k], on = !!seq && this.tab() === 'size'; this.next.innerHTML = ''; this.next.classList.toggle('hidden', !on); if (!on) return; const n = E.seqNext(k), go = (v) => { E.setSeqNext(k, v); this.placed(); };
    this.next.append(el('span', {}, 'Próximo'), n > 1 ? el('button', { class: 'td-p', onclick: () => { go(1); Today.snack('Contagem recomeçada', () => { E.setSeqNext(k, n); this.placed(); }); } }, 'Recomeçar') : '', Pane.btn('minus', 'Anterior', () => go(n - 1)), el('b', {}, E.seqStr(k, n)), Pane.btn('plus', 'Seguinte', () => go(n + 1)));
  },
  render(keep) {
    if (!this.live()) return; const E = Editor, S = this.S(), k = this.k(), tab = this.tab(), seq = !!E.SEQ[k], b = this.body, sc = b.scrollTop, sx = keep ? [...b.querySelectorAll('.qu-cl,.qu-ws,.qu-sg')].map((x) => x.scrollLeft) : null, kd = S.hyphenDrop ?? 10; this.rows = []; this.keys = [];
    this.title.textContent = this.name(k); const i = this.KINDS.findIndex((x) => x[0] === k); this.kinds.firstChild.style.transform = `translateX(${i * 100}%)`; this.kinds.querySelectorAll('button').forEach((x, j) => x.setAttribute('aria-selected', String(i === j)));
    this.tabs.querySelectorAll('button').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.v === tab))); this.nextRow(); b.innerHTML = '';
    if (tab === 'size') {
      const z = this.SZ[k]; b.append(this.key('Tamanho', z[0], z[1], z[2], z[3]), this.up('Altura', z[4], z[4] === 'hyphenDrop' ? 10 : kd)); if (k === 'roman') b.append(this.key('Espaço', 'romanGap', 5, 80, 30)); if (k === 'arrow') b.append(this.key('Ponta', 'arrowHead', 4, 80, 18)); if (seq) this.keys.push(['romanSufSize', 100]);
      b.append(this.presets(k, [['P', 5], ['M', 6], ['G', 7]].map(([n, j]) => ({ name: n, v: { [z[0]]: z[j] } })), 'Tamanhos guardados'));
      if (seq) b.append(this.seg('Posição no quadrado', [['center', 'Centralizado'], ['left', 'À esquerda']].map(([v, n]) => this.chip(n, (S.seqAlign || 'center') === v, () => { S.seqAlign = v; Store.saveSettings(); this.render(true); }))));
    } else if (tab === 'look') {
      const st = E.qkStyle(k), suf = seq ? E.seqSuffix(k) : '', P = [['a', 'Atalho'], ...(seq ? [['s', { '.': 'Ponto', '-': 'Hífen', ')': 'Parêntese' }[suf] || 'Sinal']] : []), ['d', 'Escrita depois']]; if (!P.some(([x]) => x === this.part)) this.part = 'a'; const pt = this.part;
      b.append(this.seg('Parte', P.map(([x, n]) => this.chip(n, pt === x, () => { this.part = x; this.render(); }))));
      if (pt === 'a') { b.append(...this.look('a', st.a, [[null, 'Cor da caneta']], [[null, 'Grossura da caneta']]));
        if (k === 'roman') b.append(this.seg('Letra', [['hand', 'Serifa única'], ['serif', 'Serifado'], ['sans', 'Sem serifa']].map(([v, n]) => this.chip(n, (S.romanStyle === 'serif' || S.romanStyle === 'sans' ? S.romanStyle : 'hand') === v, () => { S.romanStyle = v; Store.saveSettings(); this.render(true); }))), el('div', { class: 'np-links qu-all' }, el('button', { class: 'td-p', onclick: () => E.restyleRomansAsk() }, 'Usar esta letra nos romanos da nota'))); }
      if (pt === 's') { const ex = E.seqStr(k, 1); b.append(this.seg('Sinal', [['.', ex + '.'], [')', ex + ')'], ['-', ex + ' -'], ['', 'Nenhum']].map(([v, n]) => this.chip(n, suf === v, () => { S[E.SEQ[k][2]] = v; Store.saveSettings(); this.render(true); })))); if (suf) b.append(this.key('Tamanho', 'romanSufSize', 10, 250, 100), this.key('Distância', 'romanSufGap', 0, 400, 100), ...this.look('s', st.s, [[null, 'Cor do atalho']])); }
      if (pt === 'd') b.append(...this.look('d', st.d, [[null, 'Cor que estava']], [[null, 'Grossura do atalho']]));
      const sw = el('button', { class: 'cf-sw', role: 'switch', 'aria-label': 'A caneta acompanha o atalho', 'aria-checked': String(st.follow), onclick: () => { E.setQkFollow(k, !E.qkStyle(k).follow); sw.setAttribute('aria-checked', String(E.qkStyle(k).follow)); this.draw(); } }, el('i', {}, el('i')));
      b.append(el('div', { class: 'qu-sw' }, el('span', {}, 'A caneta acompanha o atalho'), sw), this.scope());
    } else {
      const st = E.qkStyle(k); b.append(this.key('Altura', 'brLines', 1, 8, 2, (v) => v + ' lin.'), this.key('Ponta', 'brTip', 20, 400, 100), this.key('Curva', 'brCurve', 0, 60, BR_CURVE, (v) => (v ? v + '%' : 'reto'))); 
      b.append(...this.look('b', st.b, [[null, 'Cor da caneta'], ['atalho', 'Cor do atalho']], [[null, 'Grossura da caneta'], ['atalho', 'Grossura do atalho']]), this.scope(), this.key('Começo', 'brTop', 0, 90, 22), this.up('Fim', 'bracketDrop', kd), this.presets('br', null, 'Formas guardadas'));
    }
    b.scrollTop = keep ? sc : 0; b.querySelectorAll('.qu-cl,.qu-ws,.qu-sg').forEach((x, j) => { if (sx && sx[j]) x.scrollLeft = sx[j]; else { const o = x.querySelector('[aria-pressed=true]'); if (o && o.offsetLeft + o.offsetWidth > x.clientWidth) x.scrollLeft = o.offsetLeft - x.clientWidth / 2; } });
    this.draw(); this.marks();
  },
  /* ----- v2.86.0: "Meu padrão" (pedido de 31/12: "definir uns atalhos padrões… às vezes tem que ficar configurando, eu posso acabar errando") -----
     S.qkDef = {tipo: {v: {chave: valor} (tamanho, altura, sinal, forma do colchete), a/d/b: [cor, grossura], s: cor do sinal, f: a caneta acompanha}}.
     Vale para todos os grupos; a cor de título fica como 't1'/'t2' e é a da nota em que é usado. Disciplina nova já começa com ele (Editor.qkSync → seed). */
  def(k) { const D = (this.S().qkDef || {})[k] || null; return D && 't' in D ? this.byRole(k, D) : D; },
  /* v2.100.2: padrão guardado antes, com a cor fixa → 't1'/'t2'. Sem saber de que nota veio, vale a cor de título de qualquer grupo */
  byRole(k, D) {
    const to = { t1: 't1', t2: 't2' }, G = Groups.G().filter((g) => g.id !== 'default').map((g) => Groups.look(g)), lo = (c) => String(c || '').toLowerCase(), has = (t) => G.some((l) => lo(l[t]) === lo(D.a[0])); let { t, ...r } = D;
    if (t) r = Groups.swap(r, t, to); else if (D.a[0] && Tables.ink(D.a[0])) { const x = has('t1') ? 't1' : has('t2') ? 't2' : null; if (x) r.a = [x, D.a[1]]; } this.setDef(k, r); return r;
  },
  defKeys(k) {
    const S = this.S(), z = this.SZ[k], q = Editor.SEQ[k], hd = S.hyphenDrop ?? 10; return [[z[0], z[3]], [z[4], hd], ...(k === 'roman' ? [['romanGap', 30], ['romanStyle', 'hand']] : []), ...(k === 'arrow' ? [['arrowHead', 18]] : []), ...(q ? [[q[2], q[3]], ['romanSufSize', 100], ['romanSufGap', 100], ['seqAlign', 'center']] : []),
      ['brCurve', BR_CURVE], ['brTop', 22], ['brLines', 2], ['bracketDrop', hd], ['brTip', 100]];
  },
  cap(k) { const S = this.S(), st = Editor.qkRaw(k), c = (x) => Editor.qkRole(x); return { v: Object.fromEntries(this.defKeys(k).map(([x, d]) => [x, S[x] ?? d])), a: [c(st.a.c), st.a.w], d: [c(st.d.c), st.d.w], b: [c(st.b.c), st.b.w], s: c(st.s.c), f: st.follow }; },
  setDef(k, D = this.cap(k)) { const S = this.S(), m = { ...(S.qkDef || {}) }; if (D) m[k] = D; else delete m[k]; S.qkDef = m; Store.saveSettings(); },
  /* v2.103.2: colchete e escrita que ele costuma usar com este atalho, lidos das notas (Editor.qkNear) */
  async usual(k, lw) {
    const E = Editor, T = [], add = (L) => T.push(...L.map((p) => ({ p, r: [0, 0], id: 1 }))); try { if (E.note) add(E.qkLearn(k)); } catch (e) { console.warn('atalhos da nota', e); }
    await this.scan((n, i, t, c) => { if (!n || !n.pages.length) return; try { const F = (c.F = c.F || {}); add(F[k] || (F[k] = E.qkLearn(k, n))); } catch (e) { console.warn('atalhos da nota', e); } }, () => true);
    const L = T.map((t) => t.p), M = lw > 0 ? L.filter((p) => Math.abs(p.lw - lw) < 0.11) : L; return E.qkTop(M.length ? M : L);
  },
  open0(D) { return !!D && (!D.b[0] || !D.b[1] || !D.d[0] || !D.d[1]); }, /* alguma parte ainda "igual à caneta" */
  fillDef(D, near) { const g = (v, n) => (n ? [v[0] || n[0], v[1] || n[1]] : v), r = { ...D, b: g(D.b, near.b), d: g(D.d, near.d) }; if (JSON.stringify(r) !== JSON.stringify(D)) r.f = true; return r; },
  /* "Guardar este como meu padrão": o que estava igual à caneta entra com o que ele usa nas notas, no atalho de agora e no padrão */
  async keepDef(k, D0) {
    const u = this.snap(); let all = false; if (this.open0(this.cap(k))) all = Editor.qkSetNear(k, await this.usual(k, Editor.qkRaw(k).a.w), true); this.setDef(k); if (this.live()) this.render(true);
    Today.snack(`${this.name(k)}: guardado como seu padrão` + (all ? ', com o colchete e a escrita que você usa' : ''), () => { this.setDef(k, D0); u(); });
  },
  /* uma vez: completa os padrões guardados antes, e as disciplinas que começaram com eles */
  async heal() {
    const S = this.S(); if (S.qkDefV >= 2 || DB.mem) return; if (Spell.calm) await Spell.calm(6000); const M = S.qkDef || {};
    for (const k of Object.keys(M)) { const D = this.def(k); if (!this.open0(D)) continue; const N = this.fillDef(D, await this.usual(k, D.a[1])), nul = (o, q) => !((o[q] || {})[k]);
      for (const o of [S, ...Object.entries(S.quickByGroup || {}).filter(([id]) => id !== S.quickGroupCur).map((x) => x[1])]) { const a = ((o.quickWidths || {})[k] || null) === D.a[1] && ((o.quickColors || {})[k] || null) === D.a[0], af = (o.quickAfter || {})[k] || {}; if (!a || !nul(o, 'quickBrW') || !nul(o, 'quickBrC') || af.c || af.w) continue;
        const m = (key, v) => { o[key] = { ...(o[key] || {}), [k]: v }; }; m('quickBrC', N.b[0]); m('quickBrW', N.b[1]); m('quickAfter', { c: N.d[0], w: N.d[1] }); m('quickFollow', N.f); }
      this.setDef(k, N); }
    S.qkDefV = 2; Store.saveSettings(); if (this.live()) this.render(true);
  },
  /* escreve o padrão em `to` (as chaves em uso ou as guardadas de outro grupo) */
  put(k, to) { const r = this.def(k); if (!r) return; const m = (key, v) => { to[key] = { ...(to[key] || {}), [k]: v }; }; Object.assign(to, r.v); m('quickColors', r.a[0]); m('quickWidths', r.a[1]); m('quickSufColors', r.s); m('quickAfter', { c: r.d[0], w: r.d[1] }); m('quickBrC', r.b[0]); m('quickBrW', r.b[1]); m('quickFollow', r.f); },
  seed(to) { for (const [k] of this.KINDS) this.put(k, to); },
  isDef(k) { const D = this.def(k); return !!D && JSON.stringify(D).toLowerCase() === JSON.stringify(this.cap(k)).toLowerCase(); },
  useDef(k, all) {
    const S = this.S(), u = this.snap(), by = S.quickByGroup || {}, was = all ? JSON.parse(JSON.stringify(by)) : null; if (Editor.qkStyle(k).scope === 'note') Editor.setQkScope(k, false); this.put(k, S);
    if (all) for (const id in by) if (id !== S.quickGroupCur) this.put(k, by[id]); Store.saveSettings(); this.render(true);
    Today.snack(all ? `${this.name(k)}: seu padrão em todas as disciplinas` : `${this.name(k)} no seu padrão`, () => { if (was) S.quickByGroup = was; u(); });
  },
  myMenu() {
    const k = this.k(), D = this.def(k), is = this.isDef(k), tab = { size: 'Tamanho', look: 'Estilo', br: 'Colchete' }[this.tab()];
    menu(this.mine, [D && !is ? { label: 'Usar meu padrão', icon: 'star', run: () => this.useDef(k) } : null, is ? null : { label: 'Guardar este como meu padrão', icon: 'check', run: () => this.keepDef(k, D).catch((e) => { logError(e, 'meu padrão'); this.setDef(k); this.marks(); }) },
      D ? { label: 'Usar em todas as disciplinas', icon: 'layers', run: () => this.useDef(k, true) } : { label: 'Achar o que eu mais uso', icon: 'fromNote', run: () => Editor.qkLearnAsk(k, () => this.render()) }, '-', { label: `${tab} como veio no app`, icon: 'undo', run: () => this.reset() }].filter(Boolean));
  },
  /* v2.86.0: lê as outras notas e só as peças de atalho (não grava nada nelas). v2.100.2 (relato de 01/01/2027: "demorando muito para achar"): o que leu fica guardado
     no aparelho (meta 'qkIdx'), só se lê de novo a nota que mudou; primeiro as escritas, e as folhas de PDF ficam de fora (em 12 mil delas não havia nenhum atalho).
     fn(nota leve, quantas, total, guardado); go() falso = para. Devolve true se leu todas */
  _sc: null,
  async cache() { if (!this._sc) this._sc = DB.get('meta', 'qkIdx').catch(() => null).then((j) => new Map(Object.entries((j && j.v === 2 && j.n) || {}))); return this._sc; },
  async scan(fn, go) {
    const C = await this.cache(), L = Object.values(Store.heads).filter((h) => h && !h.qb && !Library.hid(h) && !(Editor.note && h.id === Editor.note.id)).sort((a, b) => !!a.hasPdf - !!b.hasPdf || (b.updated || 0) - (a.updated || 0)); let i = 0;
    try { for (; i < L.length; i++) { if (!go()) return false; const h = L[i]; let c = C.get(h.id); if (!c || c.u !== h.updated) { c = { u: h.updated, n: this.light(h.id).catch((e) => { console.warn('atalhos: nota', e); return null; }) }; C.set(h.id, c); this._new = true; } if (c.n && c.n.then) { c.n = await c.n; await sleep(0); } fn(c.n && { ...c.n, folderId: h.folderId }, i + 1, L.length, c); } return true; }
    finally { if (this._new) { this._new = false; const n = {}; for (const [id, c] of C) if (Store.heads[id] && c.n && !c.n.then) n[id] = { u: c.u, n: c.n }; DB.put('meta', { v: 2, n }, 'qkIdx').catch(() => {}); } }
  },
  async light(id) {
    const n = await DB.get('notes', id); if (!n) return null; const out = { id, template: n.template, groupId: n.groupId, folderId: n.folderId, titleStyles: n.titleStyles, pages: [] }, P = n.pages.filter((p) => !p.pdf);
    for (let i = 0; i < P.length; i += 8) { const S = P.slice(i, i + 8), M = n.split ? await DB.getMany('pages', S.map((p) => id + '/' + p.id)) : S.map((p) => p.elements);
      S.forEach((p, j) => { const E = (M[j] || []).filter((e) => e && e.qk && e.qg); if (!E.length) return; for (const e of M[j]) if (e && (e.qg || e.type === 'stroke')) toPts32(e); const g = { id: p.id, w: p.w, h: p.h, template: p.template, elements: M[j].filter(Boolean) }; let nr = {}; try { nr = Editor.qkNear(g, out); } catch (e) { console.warn('atalhos: colchete', e); } out.pages.push({ ...g, elements: E, nr }); }); await sleep(0); }
    return out;
  },
  /* volta ao que veio no app o que está na aba aberta */
  reset() {
    const E = Editor, S = this.S(), k = this.k(), tab = this.tab(), u = this.snap(), what = { size: 'Tamanho', look: 'Estilo', br: 'Colchete' }[tab];
    if (tab === 'size') { for (const [x] of this.keys) delete S[x]; if (E.SEQ[k]) delete S.seqAlign; }
    else if (tab === 'look') { const ps = E.SEQ[k] ? ['a', 's', 'd'] : ['a', 'd']; for (const p of ps) { E.setQkPart(k, p, 'c', null); if (p !== 's') E.setQkPart(k, p, 'w', null); } E.setQkFollow(k, false); if (E.SEQ[k]) for (const x of [E.SEQ[k][2], 'romanSufSize', 'romanSufGap']) delete S[x]; if (k === 'roman') delete S.romanStyle; }
    else { for (const x of this.BRK) delete S[x]; E.setQkPart(k, 'b', 'c', null); E.setQkPart(k, 'b', 'w', null); }
    Store.saveSettings(); this.render(true); Today.snack(`${what} como veio no app`, u);
  },
};
setTimeout(() => { const go = () => (typeof Store !== 'undefined' && Store.settings && Store.settings.qkDef && !document.hidden ? QuickUI.heal().catch((e) => logError(e, 'meu padrão: completar')) : 0); go(); }, 15000); /* v2.103.2 */
