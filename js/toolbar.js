'use strict';
/* ===== Barra lateral de ferramentas (estilo Notewise): trilho, sub-trilho de predefinições e painel ===== */
const TOOLS = [
  { id: 'pen', name: 'Caneta', icon: 'pen' },
  { id: 'highlighter', name: 'Marca-texto', icon: 'highlighter' },
  { id: 'fill', name: 'Lata de tinta (toque dentro de uma área fechada)', icon: 'fill' }, /* v2.18 */
  { id: 'eraser', name: 'Borracha', icon: 'eraser' },
  { id: 'lasso', name: 'Laço', icon: 'lasso' },
  { id: 'shape', name: 'Formas', icon: 'shapes' },
  { id: 'text', name: 'Texto', icon: 'text' },
  { id: 'sticky', name: 'Post-it', icon: 'sticky' },
  { id: 'table', name: 'Tabela', icon: 'table' },
];
const SHAPE_KINDS = [['line', 'Linha'], ['arrow', 'Seta'], ['rect', 'Retângulo'], ['ellipse', 'Elipse'], ['triangle', 'Triângulo'], ['diamond', 'Losango']];
const STICKY_COLORS = ['#fde68a', '#fecaca', '#bbf7d0', '#bfdbfe', '#e9d5ff', '#fed7aa', '#f5f5f4'];
const fmtW = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
const WIDTH_RANGE = { pen: [0.1, 20, 0.1], highlighter: [1, 60, 0.1], shape: [0.1, 20, 0.1], text: [8, 96, 1], eraser: [4, 120, 1], sticky: [10, 40, 1] };

function onPress(node, tap, long) {
  let t = null, fired = false;
  node.addEventListener('pointerdown', () => { fired = false; t = setTimeout(() => { fired = true; t = null; long && long(); }, 550); });
  const cancel = () => { if (t) { clearTimeout(t); t = null; } };
  node.addEventListener('pointerup', () => { if (t) { cancel(); if (!fired) tap(); } });
  node.addEventListener('pointerleave', cancel); node.addEventListener('pointercancel', cancel);
}
function mapPressure(raw) {
  const s = Store.settings.pressureSens ?? 0.6;
  return clamp(0.5 + (raw - 0.5) * s * 1.8, 0.04, 1);
}
/* amostra de um tipo de caneta (ícone e prévia) */
function penSample(kind, W, H, { color = 'currentColor', width, nib = 45, pad = 4 } = {}) {
  const d = devicePixelRatio || 1, cv = el('canvas', { class: 'pen-sample', style: { width: W + 'px', height: H + 'px' } }); cv.width = W * d; cv.height = H * d;
  const c = cv.getContext('2d'); c.scale(d, d);
  const col = color === 'currentColor' ? getComputedStyle(document.documentElement).getPropertyValue('--chfg').trim() || '#222' : color;
  const pts = [], N = Math.max(24, Math.round(W / 3));
  for (let i = 0; i <= N; i++) { const u = i / N; pts.push(pad + u * (W - 2 * pad), H / 2 - Math.sin(u * Math.PI * 2) * (H / 2 - pad - 2) * 0.8, clamp(0.2 + 0.75 * Math.sin(u * Math.PI), 0, 1)); }
  drawElement(c, { type: 'stroke', tool: 'pen', pen: kind, nib, color: col, width: width || Math.max(2, H / 9), pts });
  return cv;
}
function lineTypeSvg(dash, size = 34) {
  const pat = { solid: '', dot: '0.1 4', long: '9 4', short: '4 4', dashdot: '8 3.5 0.1 3.5', mixed: '9 3 3 3' }[dash] || '';
  return `<svg width="${size}" height="${size * 0.7}" viewBox="0 0 40 28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 24 C 16 24, 14 4, 34 4" stroke-dasharray="${pat}"/></svg>`;
}

/* Predefinições: tocar seleciona; SEGURAR ~0,45 s e arrastar reordena (v0.16: antes bastava arrastar e movia sem querer);
   segurar parado mais tempo mostra o × para remover */
function makeSortable(container, selector, list, onDone, { tap, long }) {
  let st = null;
  container.addEventListener('pointerdown', (e) => {
    const it = e.target.closest(selector); if (!it || e.target.closest('.xbadge')) return;
    if (st) end({ pointerId: st.id, type: 'pointercancel' }); /* um arrasto antigo que ficou preso: grava a ordem antes de começar outro */
    _sortActive = container;
    st = { it, id: e.pointerId, x: e.clientX, y: e.clientY, drag: false, ready: false };
    st.readyT = setTimeout(() => { if (st && !st.moved) { st.ready = true; st.it.classList.add('lifted'); if (navigator.vibrate) navigator.vibrate(8); } }, 450);
    st.longT = setTimeout(() => { if (st && !st.drag && !st.moved) { st.longDone = true; st.it.classList.remove('lifted'); long && long(); } }, 1100);
    it.setPointerCapture(e.pointerId);
  });
  container.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const far = Math.abs(e.clientY - st.y) > 8 || Math.abs(e.clientX - st.x) > 12;
    if (!st.drag) {
      if (!far) return;
      if (!st.ready) { st.moved = true; clearTimeout(st.readyT); clearTimeout(st.longT); return; } // mexeu antes de segurar: não arrasta (nem conta como toque)
      st.drag = true; clearTimeout(st.longT); st.it.classList.add('dragging');
    }
    e.preventDefault();
    const sibs = $$(selector, container).filter((x) => x !== st.it);
    const horiz = getComputedStyle(container).flexDirection.startsWith('row');
    let before = null; for (const sb of sibs) { const r = sb.getBoundingClientRect(); if (horiz ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2) { before = sb; break; } }
    if (before) { if (st.it.nextSibling !== before) container.insertBefore(st.it, before); } else if (sibs.length && sibs[sibs.length - 1].nextSibling !== st.it) sibs[sibs.length - 1].after(st.it);
    try { st.it.setPointerCapture(e.pointerId); } catch (_) {} /* v0.32: mover o item no DOM solta a captura — o soltar não chegava e o item ficava cinza, voltando ao lugar */
  });
  const end = (e) => {
    if (!st || e.pointerId !== st.id) return; clearTimeout(st.longT); clearTimeout(st.readyT);
    const s0 = st; st = null; s0.it.classList.remove('dragging', 'lifted');
    if (s0.drag) { const order = $$(selector, container).map((x) => list[+x.dataset.i]); list.splice(0, list.length, ...order); onDone(); }
    else if (!s0.longDone && !s0.moved && e.type === 'pointerup') tap && tap(+s0.it.dataset.i);
  };
  /* v1.43.3: os itens deixam a lista/painel rolar (touch-action pan); depois de segurar (pronto para arrastar), o touchmove é barrado para a rolagem não roubar o arrasto */
  container.addEventListener('touchmove', (e) => { if (st && (st.ready || st.drag)) e.preventDefault(); }, { passive: false });
  container.addEventListener('pointerup', end); container.addEventListener('pointercancel', end);
  container._sortEnd = (e) => { if (st && e.pointerId === st.id) end(e); };
}
/* rede de segurança (uma vez só): soltar fora da barra também termina (e grava) o arrasto da barra que está arrastando */
let _sortActive = null;
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { const c = _sortActive; if (c && c._sortEnd) c._sortEnd(e); }, true);

const UI = {
  editMode: false, panelOpen: false,

  /* ---------- ferramenta ativa ---------- */
  setTool(t, keepSel = false) {
    setTimeout(() => { if (typeof AdvBtn !== 'undefined') AdvBtn.sync(); }, 0); /* v1.84 */
    Topics.unpill();
    if (Editor.crop) Editor.applyCrop(); // trocou de ferramenta no meio do recorte: aplica
    Editor.commitText();
    if (Editor.readOnly) Editor.setReadOnly(false);
    if (this.clipsOpen) this.closePanel();
    if (Editor.tool === t && !keepSel) { this.togglePanel(); return; }
    { const L = Store.settings.tools.lasso; if (L && L.mode === 'shot' && t !== 'lasso') { L.mode = 'free'; this.save(); } } /* v0.25: o print nunca fica como padrão do laço */
    if (!keepSel && t !== 'lasso') Editor.sel = null;
    Editor.tool = t; this.editMode = false;
    this.buildToolbar(); this.renderOptions();
    if (this.panelOpen) this.buildPanel();
    Editor.clearLive(); Editor.requestRender();
  },
  save() { Store.saveSettings(); },

  /* ---------- trilho principal ---------- */
  /* v2.34.0: o realce desliza do botão de antes para o novo (só transform, por cima das barras de sempre). from = this.hiRect(...) lido antes de refazer a barra */
  hiRect(host, sel) { const b = host && host.querySelector(sel); return b && b.offsetWidth ? b.getBoundingClientRect() : null; },
  glide(host, sel, from) {
    const b = host.querySelector(sel); if (!b || !from || Today.calm() || !b.animate) return; const to = b.getBoundingClientRect(), h = host.getBoundingClientRect(), dx = from.left - to.left, dy = from.top - to.top; if (!to.width || (Math.abs(dx) < 2 && Math.abs(dy) < 2)) return;
    const cs = getComputedStyle(b), g = el('i', { class: 'hi-glide', style: { left: to.left - h.left - host.clientLeft + host.scrollLeft + 'px', top: to.top - h.top - host.clientTop + host.scrollTop + 'px', width: to.width + 'px', height: to.height + 'px', background: cs.backgroundColor, borderRadius: cs.borderRadius } });
    host.prepend(g); b.classList.add('gliding'); const end = () => { if (!g.parentNode) return; b.style.transition = 'none'; b.classList.remove('gliding'); g.remove(); void b.offsetWidth; b.style.transition = ''; }; /* v2.37.1: sem a transição de cor do .cbtn, senão o botão apaga e reacende na chegada */ g.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.3,1.15,.4,1)' }).onfinish = end; setTimeout(end, 320);
  },
  /* trocou a grossura ou a cor: mostra por 1,1 s como o traço fica, no tamanho que ele tem na tela agora */
  strokePrev(t) {
    if (!['pen', 'highlighter', 'shape'].includes(t) || !Editor.note) return; const st = Store.settings.tools[t], hb = $('#hbar'), c = hb.querySelector('.wchip.sel') || hb, r = c.getBoundingClientRect(), H = hb.getBoundingClientRect(); if (!H.width) return;
    let b = $('#penPrev'); if (!b) { b = el('div', { id: 'penPrev', 'aria-hidden': 'true', html: '<svg viewBox="0 0 212 50"><path d="M8 34C30 4 44 6 50 24s18 20 32 0 26-18 32 0 18 18 32 0 26-18 56 0"/></svg>' }); $('#editor').append(b); }
    const p = b.querySelector('path'), W = 252, up = H.top > 110; p.style.stroke = st.color; p.style.strokeWidth = clamp((st.width || 2) * Editor.cam.z, 0.8, 34); p.style.opacity = t === 'highlighter' ? 0.5 : 1;
    b.style.left = clamp(r.left + r.width / 2 - W / 2, 8, innerWidth - W - 8) + 'px'; b.style.top = (up ? H.top - 90 : H.bottom + 12) + 'px'; b.classList.add('on'); clearTimeout(this._pvT); this._pvT = setTimeout(() => b.classList.remove('on'), 1100);
  },
  /* v2.45: botão com toque e segurar. A janelinha do segurar só abre quando o dedo SOLTA, e o toque inteiro fica preso no botão: antes ela abria com o
     dedo ainda na tela, e a soltura caía no que estivesse embaixo (relato de 25/12: "toques que vão para além do botão quando segura") */
  /* v2.73: pick = {open, move(x, y), drop(x, y)}: segurar abre na hora, o dedo arrasta até a opção e solta nela (a soltura continua presa no botão) */
  holdBtn(b, tap, hold, pick) {
    let id = null, t = 0, held = false, x = 0, y = 0; const off = () => { clearTimeout(t); id = null; b.classList.remove('held'); };
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (id != null) return; id = e.pointerId; held = false; x = e.clientX; y = e.clientY; try { b.setPointerCapture(id); } catch (_) {} t = setTimeout(() => { held = true; b.classList.add('held'); if (navigator.vibrate) navigator.vibrate(12); if (pick) pick.open(); }, pick ? 300 : 420); });
    b.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (held && pick) return pick.move(e.clientX, e.clientY); if (Math.hypot(e.clientX - x, e.clientY - y) > 18) off(); });
    b.addEventListener('pointerup', (e) => { e.stopPropagation(); if (e.pointerId !== id) return; e.preventDefault(); const h = held; off(); b._up = Date.now(); if (h && pick) pick.drop(e.clientX, e.clientY); else if (h) setTimeout(hold, 30); else tap(); });
    b.addEventListener('pointercancel', (e) => { if (e.pointerId !== id) return; if (held && pick) closePop(); off(); }); b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); if (e.detail === 0 && Date.now() - (b._up || 0) > 700) tap(); }); /* detail 0 = teclado */
  },
  buildToolbar() {
    const r = $('#rail'), was = this._hiTool !== Editor.tool ? this.hiRect(r, '.cbtn.on') : null; this._hiTool = Editor.tool; r.innerHTML = '';
    const S = Store.settings;
    if (!S.tools.fill) S.tools.fill = { color: '#93c5fd', opacity: 0.45 }; /* v2.18: lata de tinta */
    if (Array.isArray(S.railOrder) && S.railOrder.length && !S.railOrder.includes('fill')) { const k = S.railOrder.indexOf('highlighter'); S.railOrder.splice(k < 0 ? S.railOrder.length : k + 1, 0, 'fill'); }
    const B = (ic, title, fn, cls = '', html) => { const b = el('button', { class: 'cbtn ' + cls, title, onclick: fn }); b.innerHTML = html || icon(ic); r.append(b); return b; };
    B('undo', 'Desfazer (toque com 2 dedos)', () => Editor.undo(), 'keep').id = 'btnUndo';
    B('redo', 'Refazer (toque com 3 dedos)', () => Editor.redo(), 'keep').id = 'btnRedo';
    /* v1.56.0: bloquear o lado da mão (toque = liga/desliga; segurar = quanto da tela) */
    const sb = B('sideBlock', 'Bloquear toques no lado direito (segure para ajustar)', null, S.sideBlock ? 'soft-on' : '');
    sb.id = 'btnSideBlock';
    this.holdBtn(sb, () => { S.sideBlock = !S.sideBlock; this.save(); sb.classList.toggle('soft-on', !!S.sideBlock); this.flashSideBlock(); }, () => this.sideBlockPop(sb));
    /* v2.45 (pedido de 25/12): um botão para o corretor e outro para as sugestões, numa cápsula só (1,5 vez a altura de um botão). Tocar liga/desliga; segurar = ajustes */
    if (typeof Spell !== 'undefined') {
      const duo = el('div', { class: 'rail-duo' }), D = (id, ic, title, key, hold) => { const b = B(ic, title, null, S[key] !== false ? 'soft-on' : ''); b.id = id; b.setAttribute('aria-pressed', String(S[key] !== false)); duo.append(b); this.holdBtn(b, () => { S[key] = S[key] === false; this.save(); if (key === 'spell') { if (!S.spell) Spell.clearMarks(); } else Spell.hideStrip(true); Spell.syncBtn(); const on = S[key]; toast((key === 'spell' ? 'Corretor ' : 'Sugestões ') + (on ? (key === 'spell' ? 'ligado' : 'ligadas') : key === 'spell' ? 'desligado' : 'desligadas'), 1200); }, () => hold(b)); };
      D('btnSpell', 'spell', 'Corretor: ondinha na palavra errada (segure para os ajustes)', 'spell', (b) => Spell.menu(b)); D('btnSug', 'suggest', 'Sugestões enquanto escreve (segure para os ajustes)', 'wordComplete', (b) => Spell.barMenu(b)); r.append(duo);
    }
    const fb = B('hand', 'Escrever com o dedo', () => { S.fingerDraws = !S.fingerDraws; this.save(); fb.classList.toggle('soft-on', S.fingerDraws); toast(S.fingerDraws ? 'Dedo escreve (2 dedos movem a página)' : 'Dedo só navega', 1600); }, S.fingerDraws ? 'soft-on' : '');
    fb.id = 'btnFinger';
    r.append(el('div', { class: 'sep' }));
    /* v1.65.0: ferramentas, plugins, imagem, biblioteca, régua e transferidor numa lista que se reordena (segurar e arrastar); ordem em S.railOrder */
    const mid = el('div', { class: 'rail-mid' }), items = [], dragAt = () => mid._dragT && Date.now() - mid._dragT < 500;
    const M = (k, ic, title, fn, cls = '', html) => { const b = el('button', { class: 'cbtn ' + cls, title: title + '. Segure e arraste para mudar a ordem', onclick: (e) => { if (!dragAt()) fn(e); } }); b.innerHTML = html || icon(ic); items.push({ k, b }); return b; };
    for (const t of TOOLS) {
      const b = M(t.id, t.icon, t.name, () => this.setTool(t.id), Editor.tool === t.id ? 'on' : ''); b.dataset.tool = t.id;
      if ((t.id === 'pen' || t.id === 'highlighter' || t.id === 'fill') && Editor.tool !== t.id) b.append(el('span', { style: { position: 'absolute', right: '7px', bottom: '7px', width: '9px', height: '9px', borderRadius: '50%', background: S.tools[t.id].color, boxShadow: '0 0 0 1.5px var(--ch)' } }));
    }
    /* v0.24.8: ferramentas próprias (carimbo de data etc.) junto com as outras, sem divisória */
    for (const t of Plugins.tools) M(t.id, null, t.name, () => this.setTool(t.id), Editor.tool === t.id ? 'on' : '', pluginIcon(t.icon));
    M('image', 'image', 'Inserir imagem', async () => Editor.insertImage(await pickFile('image/*')));
    M('clips', 'library', 'Biblioteca (itens copiados)', () => this.openClips(), this.clipsOpen ? 'soft-on' : '').id = 'btnClips';
    M('ruler', 'ruler', 'Régua', () => Instruments.toggle('ruler'), Instruments.ruler.on ? 'soft-on' : '');
    M('prot', 'protractor', 'Transferidor', () => Instruments.toggle('prot'), Instruments.prot.on ? 'soft-on' : '');
    { const ord = Array.isArray(S.railOrder) ? S.railOrder : [], pos = (k) => { const i = ord.indexOf(k); return i < 0 ? 1e3 : i; };
      items.forEach((x, i) => { x.i = i; }); items.sort((a, b) => (pos(a.k) - pos(b.k)) || (a.i - b.i));
      const keys = items.map((x) => x.k); items.forEach((x, i) => { x.b.dataset.i = i; mid.append(x.b); });
      r.append(mid);
      makeSortable(mid, '.cbtn', keys, () => { mid._dragT = Date.now(); S.railOrder = keys.slice(); this.save(); setTimeout(() => this.buildToolbar(), 0); }, {}); }
    if (Plugins.actions.length) {
      r.append(el('div', { class: 'sep' }));
      for (const a of Plugins.actions) B(null, a.name, () => Plugins.runAction(a), '', pluginIcon(a.icon));
    }
    r.append(el('div', { class: 'grow' }));
    const col = $('#editor').classList.contains('collapsed');
    B(col ? 'chevRight' : 'chevLeft', col ? 'Mostrar ferramentas' : 'Esconder ferramentas', () => { $('#editor').classList.toggle('collapsed'); this.buildToolbar(); }, 'keep');
    if (Editor.note) Editor.updateUndoBtns(); if (was) this.glide(r, '.cbtn.on', was);
  },

  /* ---------- grupos de predefinições ---------- */
  group() { return Store.activeGroup(Editor.note); },
  colorList(t) { const g = this.group(); const k = t === 'highlighter' || t === 'fill' ? 'highlighter' : 'pen'; g.colors = g.colors || {}; return g.colors[k] || (g.colors[k] = []); },
  /* v0.28: cores do grupo atual (caneta + marca-texto), para aparecerem em todos os seletores de cor */
  /* v1.20: adicionar cor à barra — com S.colorAllGroups liga, entra também em todos os outros grupos/subgrupos (mesma ferramenta) */
  /* v1.42.4: "também nos outros grupos" vale só para a cor escolhida com a caixa marcada NESTA janela (começa desmarcada) */
  allOnce() { const cb = this._allCb; return !!(cb && cb.isConnected && cb.checked); },
  addColorTo(t, c, all = this.allOnce()) {
    const k = t === 'highlighter' ? 'highlighter' : 'pen', has = (l) => l.some((x) => x.toLowerCase() === c.toLowerCase()); let n = 0;
    const cur = this.colorList(t); if (!has(cur)) { cur.push(c); n++; }
    if (all && t !== 'text') for (const g of Store.settings.presetGroups || []) { g.colors = g.colors || {}; const l = g.colors[k] || (g.colors[k] = []); if (l !== cur && !has(l)) { l.push(c); n++; } }
    return n;
  },
  /* v1.42.3: tira as cores (minúsculas ou não) da lista da ferramenta em TODOS os grupos; devolve quantas saíram */
  dropColor(t, cols) {
    const k = t === 'highlighter' ? 'highlighter' : 'pen', set = new Set(cols.map((c) => c.toLowerCase())); let n = 0;
    for (const g of Store.settings.presetGroups || []) { const l = (g.colors || {})[k]; if (!l) continue; for (let i = l.length - 1; i >= 0; i--) if (!Fades.isKey(l[i]) && set.has(l[i].toLowerCase())) { l.splice(i, 1); n++; } }
    return n;
  },
  /* v1.42.3: tela "Limpar cores" — todas as cores de todos os grupos, com em quantos grupos cada uma está; marcar e tirar de todos */
  cleanColors(t = 'pen', g0) {
    /* v1.42.6: gerenciador de cores — escolhe o grupo (ou todos), marca e tira várias, adiciona cor */
    const S = Store.settings, G = S.presetGroups || [], sel = new Set(), body = el('div', { class: 'cc-body' });
    let k = t === 'highlighter' ? 'highlighter' : 'pen', gid = g0 || this.group().id, go = null; /* gid '*' = todos os grupos */
    const grp = () => G.find((g) => g.id === gid) || this.group();
    const listOf = (g) => { g.colors = g.colors || {}; return g.colors[k] || (g.colors[k] = []); };
    const stats = () => { const m = new Map(); for (const g of G) for (const c of ((g.colors || {})[k] || [])) { if (Fades.isKey(c)) continue; const l = c.toLowerCase(); m.set(l, (m.get(l) || 0) + 1); } return m; };
    const label = () => gid === '*' ? 'Tirar de todos os grupos' : `Tirar de "${grp().name}"`;
    const done = () => { this.save(); if (Editor.note) this.refresh(); render(); };
    const render = () => {
      const m = stats(), all = G.length, list = gid === '*' ? [...m.keys()] : [...new Set(listOf(grp()).filter((c) => !Fades.isKey(c)).map((c) => c.toLowerCase()))]; body.innerHTML = '';
      for (const c of [...sel]) if (!list.includes(c)) sel.delete(c);
      const chip = (v, l, on, f, cls = '') => el('button', { class: 'seg-b ' + cls + (on ? ' on' : ''), onclick: () => { f(v); sel.clear(); render(); } }, l);
      const groups = all > 1 ? el('div', { class: 'cc-seg cc-groups' }, ...this.groupTree().map(([g, d]) => chip(g.id, (d ? '› '.repeat(d) : '') + g.name, gid === g.id, (v) => { gid = v; })), chip('*', 'Todos os grupos', gid === '*', (v) => { gid = v; }, 'cc-allg')) : null;
      const kinds = el('div', { class: 'cc-seg' }, chip('pen', 'Caneta', k === 'pen', (v) => { k = v; }), chip('highlighter', 'Marca-texto', k === 'highlighter', (v) => { k = v; }));
      const add = el('button', { class: 'btn cc-add', onclick: () => colorPop(add, '#2563eb', (c) => {
        const targets = gid === '*' ? G : [grp()]; for (const g of targets) { const l = listOf(g); if (!l.some((x) => x.toLowerCase() === c.toLowerCase())) l.push(c); } done();
      }) }, gid === '*' ? '+ Adicionar cor a todos' : `+ Adicionar cor a "${grp().name}"`);
      const tools = el('div', { class: 'cc-tools' }, add,
        el('button', { class: 'btn ghost', onclick: () => { for (const c of list) sel.add(c); render(); } }, 'Marcar tudo'),
        gid === '*' && all > 1 ? el('button', { class: 'btn ghost', onclick: () => { for (const [c, n] of m) if (n === all) sel.add(c); render(); } }, `Marcar as que estão nos ${all}`) : null,
        el('button', { class: 'btn ghost', onclick: () => { sel.clear(); render(); } }, 'Desmarcar'));
      const grid = el('div', { class: 'cc-grid' });
      for (const c of list) { const n = m.get(c) || 0; grid.append(el('button', { class: 'cc-it' + (sel.has(c) ? ' on' : ''), title: c, onclick: () => { if (sel.has(c)) sel.delete(c); else sel.add(c); render(); } }, el('i', { class: 'cc-dot', style: { background: c } }), el('small', {}, all < 2 ? '' : n === all ? 'em todos' : `em ${n} de ${all}`))); }
      body.append(groups, kinds,
        el('p', { class: 'tm-hint' }, gid === '*' ? 'Todas as cores de todos os grupos: o que você adicionar ou tirar aqui vale para todos. Degradês não aparecem aqui.' : `Cores do grupo "${grp().name}": adicione ou marque e tire; os outros grupos não mudam. Troque o grupo acima para mexer em outro.`),
        tools, list.length ? grid : el('p', { class: 'tm-hint' }, 'Nenhuma cor aqui.'));
      if (go) { go.textContent = sel.size ? `${label()} (${sel.size})` : label(); go.disabled = !sel.size; }
    };
    render();
    const p = openModal({ title: 'Gerenciar cores', body, wide: true, buttons: [{ label: 'Fechar' }, { label: 'Tirar', cls: 'primary', action: () => {
      if (!sel.size) return false;
      if (gid === '*') this.dropColor(k, [...sel]); else { const l = listOf(grp()); for (let i = l.length - 1; i >= 0; i--) if (!Fades.isKey(l[i]) && sel.has(l[i].toLowerCase())) l.splice(i, 1); }
      sel.clear(); done(); return false; } }] });
    go = [...document.querySelectorAll('#modalRoot .modal-back')].pop().querySelector('.mf .primary'); render();
    return p;
  },
  /* linha "também nos outros grupos" para o seletor de cor (só com mais de 1 grupo) */
  allGroupsRow() {
    const S = Store.settings; if ((S.presetGroups || []).length < 2) return null;
    const cb = el('input', { type: 'checkbox' }); cb.checked = false; this._allCb = cb; if ('colorAllGroups' in S) { delete S.colorAllGroups; Store.saveSettings(); }
    return el('div', { class: 'cpk-allrow' }, el('label', { class: 'cpk-allg' }, cb, el('span', {}, 'Adicionar também aos outros grupos (' + (S.presetGroups.length - 1) + ')')), el('button', { class: 'btn ghost cpk-clean', onclick: () => { closePop(); this.cleanColors(Editor.tool === 'highlighter' ? 'highlighter' : 'pen'); } }, 'Gerenciar cores…'));
  },
  groupColors() { try { return [...new Set([...this.colorList('pen'), ...this.colorList('highlighter')].filter((c) => !Fades.isKey(c)).map((c) => c.toLowerCase()))]; } catch (_) { return []; } },
  widthList(t) { const g = this.group(); g.widths = g.widths || {}; return g.widths[t] || (g.widths[t] = (Store.settings.widthPresets[t] || []).slice()); },
  /* grupos em árvore: um grupo pode ter subgrupos (ex.: Direito › Constitucional) */
  groupTree() {
    const G = Store.settings.presetGroups, ids = new Set(G.map((g) => g.id)), out = [];
    const kids = (pid) => G.filter((g) => (g.parentId && ids.has(g.parentId) ? g.parentId : null) === pid);
    const walk = (pid, d) => { for (const g of kids(pid)) { out.push([g, d]); if (d < 6) walk(g.id, d + 1); } };
    walk(null, 0); return out;
  },
  /* v2.54: botão do grupo → escolher o grupo (a lista rola, as ações ficam sempre embaixo). Criar, renomear, ordenar e excluir: tela Cores e títulos (Groups, js/groups.js) */
  groupMenu(anchor) {
    const note = Editor.note, cur = this.group(), folder = Store.folderOf(note), done = () => { Editor.markChanged(); this.refresh(); if (typeof Outline !== 'undefined') Outline.titleLater(); };
    const list = el('div', { class: 'gm-l np-sc' }, ...this.groupTree().map(([g, d]) => el('button', { class: 'gm-i td-p', 'aria-pressed': String(g.id === cur.id), style: { paddingLeft: 12 + d * 18 + 'px' }, onclick: () => { closePop(); note.groupId = g.id; done(); } }, el('span', {}, g.name), Groups.dots(Groups.look(g)))));
    const A = (ic, t, fn) => el('button', { class: 'gm-a td-p', onclick: () => { closePop(); fn(); } }, iconEl(ic), el('span', {}, t));
    openPop(anchor, el('div', { class: 'pu gm' }, list, el('div', { class: 'gm-f' }, A('duo', 'Cores e títulos…', () => Groups.open({ g: cur.id })),
      folder && folder.groupId !== cur.id ? A('folder', `Usar em toda a pasta ${folder.name}`, async () => { folder.groupId = cur.id; delete note.groupId; await Store.saveFolders(); done(); }) : null)));
    const on = list.querySelector('[aria-pressed=true]'); if (on) list.scrollTop = on.offsetTop - list.clientHeight / 2;
  },

  /* ---------- sub-trilho: predefinições de espessura e cor ---------- */
  renderOptions() {
    const sr = $('#subrail'); sr.innerHTML = '';
    const hb = $('#hbar'), wasW = this._hiW === Editor.tool ? this.hiRect(hb, '.wchip.sel') : null; this._hiW = Editor.tool; hb.innerHTML = ''; // barra horizontal: espessuras, tipo de caneta e tipo de linha
    const t = Editor.tool, S = Store.settings, st = S.tools[t];
    const hsep = () => hb.append(el('div', { class: 'sep' }));
    this.placeSubrail();
    const sep = () => sr.append(el('div', { class: 'sep' }));
    const tune = () => { const b = el('button', { class: 'cbtn' + (this.panelOpen ? ' soft-on' : ''), title: 'Ajustes da ferramenta', onclick: () => this.togglePanel() }); b.innerHTML = icon('tune'); sr.append(b); };
    const groupBtn = (into = sr) => {
      const g = this.group(); const b = el('button', { class: 'cbtn', title: 'Grupo de predefinições: ' + g.name, style: { fontSize: '10.5px', fontWeight: 700, background: 'var(--ch2)', width: 'calc(var(--cb) + 2px)', height: '28px', borderRadius: '10px', overflow: 'hidden', whiteSpace: 'nowrap' } }, g.name.length <= 5 ? g.name : g.name.slice(0, 4) + '…'); /* v0.34: "Geral" aparece inteiro */
      b.onclick = () => this.groupMenu(b); into.append(b);
    };
    const penBtn = () => { const k = st.type || 'ball', b = el('button', { class: 'cbtn pen-type-btn', title: 'Tipo de caneta: ' + PEN_TYPES.find((x) => x[0] === k)[1] }, penSample(k, 26, 22, { nib: st.nib })); b.onclick = () => this.penTypePop(b); hb.append(b); };
    const lineBtn = (into = sr) => { const b = el('button', { class: 'cbtn', title: 'Tipo de linha' }); b.innerHTML = lineTypeSvg(st.dash || 'solid', 26); b.onclick = () => this.lineTypePop(b); into.append(b); };
    if (t === 'pen' || t === 'highlighter') {
      groupBtn(); sep(); this.colorDots(sr, t); sep(); tune();
      if (t === 'pen') { penBtn(); lineBtn(hb); hsep(); }
      this.widthChips(hb, t);
      if (t === 'pen') { hsep(); this.titleBtns(hb); } /* v1.92: Título / Subtítulo */
    }
    else if (t === 'shape') {
      for (const [k, n] of SHAPE_KINDS) { const b = el('button', { class: 'cbtn shp' + (st.kind === k ? ' soft-on' : ''), title: n, onclick: () => { st.kind = k; this.save(); this.renderOptions(); } }); b.innerHTML = icon(k); sr.append(b); }
      sep(); this.colorDots(sr, 'shape'); sep(); tune();
      lineBtn(hb); hsep(); this.widthChips(hb, 'shape');
    } else if (t === 'text') { groupBtn(); sep(); this.colorDots(sr, 'text'); sep(); tune(); this.widthChips(hb, 'text'); }
    else if (t === 'table') { groupBtn(); sep(); this.tableDots(sr); sep(); tune(); this.tableChips(hb); } /* v2.66 */
    else if (t === 'fill') { groupBtn(); sep(); this.colorDots(sr, 'fill'); sep(); tune(); } /* v2.18: lata de tinta (cores do marca-texto do grupo) */
    else if (t === 'sticky') {
      this.stickyDots(sr); sep(); tune();
    } else if (t === 'eraser') {
      for (const [m, n] of [['stroke', 'Traço'], ['area', 'Área']]) sr.append(el('button', { class: 'wchip' + (st.mode === m ? ' sel' : ''), title: n === 'Traço' ? 'Apaga o traço inteiro' : 'Apaga só a parte tocada', onclick: () => { st.mode = m; this.save(); this.refresh(); } }, el('span', { class: 'n', style: { fontSize: '11px' } }, n)));
      sep(); tune(); this.widthChips(hb, 'eraser');
    } else if (t === 'lasso') {
      const L = S.tools.lasso;
      for (const [m, ic, n] of [['free', 'lassoFree', 'Laço livre'], ['rect', 'lassoRect', 'Laço retangular'], ['shot', 'camera', 'Print da área (vai para a biblioteca)'], ['space', 'spaceIns', 'Abrir espaço: toque numa altura e arraste para baixo (ou para cima, para fechar); o que passar do fim vai para a próxima página']]) {
        const b = el('button', { class: 'cbtn' + (L.mode === m ? ' soft-on' : ''), title: n, onclick: () => { L.mode = m; this.save(); Editor.sel = null; Editor.requestRender(); this.renderOptions(); if (m === 'shot') hint('shot', 'Arraste sobre a área para tirar o print', 1800); } }); b.innerHTML = icon(ic); sr.append(b);
      }
      if (Topics.ok()) { const b = el('button', { class: 'cbtn', title: 'Arrumar tópicos: mesma coluna, na grade e com o mesmo espaço entre eles', onclick: () => Topics.tidy() }); b.innerHTML = icon('topicsFix'); sr.append(b); } /* v2.104.0 */
      sep(); /* v0.58: o que o laço pega — por área (dentro do laço) ou passando por cima (o que o traço tocar) */
      for (const [m, n, tt] of [['area', 'Área', 'Escrita entra só se ficar (quase toda) dentro do laço'], ['touch', 'Tocar', 'Basta o laço encostar: entra o que tiver qualquer parte dentro ou que o contorno cruzar']]) sr.append(el('button', { class: 'wchip' + ((L.pick || 'area') === m ? ' sel' : ''), title: tt, onclick: () => { L.pick = m; this.save(); this.renderOptions(); toast(m === 'touch' ? 'Laço: basta encostar para selecionar' : 'Laço: só o que ficar dentro', 1400); } }, el('span', { class: 'n', style: { fontSize: '10px' } }, n)));
      sep();
      const lk = el('button', { class: 'cbtn' + (L.locked ? ' soft-on' : ''), title: L.locked ? 'Selecionando também objetos bloqueados (toque para desligar)' : 'Selecionar objetos bloqueados', onclick: () => { L.locked = !L.locked; this.save(); this.renderOptions(); toast(L.locked ? 'O laço agora pega também objetos bloqueados' : 'Objetos bloqueados ficam de fora do laço', 1600); } }); lk.innerHTML = icon('lock'); sr.append(lk);
      if (Editor.clip) { const b = el('button', { class: 'cbtn', title: 'Colar', onclick: () => Editor.paste() }); b.innerHTML = icon('paste'); sr.append(b); }
    } else {
      const pt = Plugins.tools.find((x) => x.id === t);
      if (pt && pt.renderRail) { try { pt.renderRail(sr, Plugins.api(Editor.currentPageIndex(), pt.owner)); } catch (e) { console.error(e); } } /* v1.11.3: itens na barra da esquerda (ex.: tamanhos do carimbo de texto) */
      if (pt && pt.renderOptions) { if (pt.renderRail) sep(); tune(); }
      if (pt && pt.renderBar) { try { pt.renderBar(hb, Plugins.api(Editor.currentPageIndex(), pt.owner)); } catch (e) { console.error(e); } }
    }
    this.addGrip(); this.addHGrip();
    if (typeof Spell !== 'undefined') Spell.barSync(); /* v2.45: a barra solta das sugestões aparece com a caneta */
    if (wasW) this.glide(hb, '.wchip.sel', wasW);
  },
  /* v1.92: botões T1 (título) e T2 (subtítulo) — cor + espessura guardadas em S.titleStyles. Tocar: a caneta passa a escrever com o
     estilo (tocar de novo volta ao de antes); segurar: escolher o estilo. O que for escrito assim vira título para o plano de revisão (Outline.syncTitles). */
  titleBtns(hb) {
    const S = Store.settings, pen = S.tools.pen || {}, TL = typeof Outline !== 'undefined' ? Outline.tList(Editor.note) : [];
    for (const lv of [1, 2]) {
      const ts = TL.find((x) => x && x.lv === lv), on = !!ts && (pen.color || '').toLowerCase() === ts.c.toLowerCase() && Math.abs((pen.width || 0) - ts.w) < 0.01;
      const b = el('button', { class: 'cbtn ttl-btn' + (on ? ' soft-on' : '') + (ts ? '' : ' unset'), title: (lv === 1 ? 'Título' : 'Subtítulo') + (ts ? ' — escreve no estilo (segure para mudar)' : ' — toque para escolher a cor e a espessura') },
        el('b', { style: ts ? { color: ts.c } : {} }, lv === 1 ? 'T1' : 'T2'), el('i', { style: { height: ts ? Math.max(1.5, Math.min(5, ts.w)) + 'px' : '1.5px', background: ts ? ts.c : 'currentColor' } }));
      let held = false, tm = 0;
      b.addEventListener('pointerdown', () => { held = false; clearTimeout(tm); tm = setTimeout(() => { held = true; this.titlePop(b, lv); }, 450); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => clearTimeout(tm));
      b.onclick = () => { if (held) { held = false; return; } if (!ts) return this.titlePop(b, lv);
        if (on) { const pv = S.titlePrev; if (pv && pv.c) { pen.color = pv.c; pen.width = pv.w || pen.width; } S.titlePrev = null; }
        else { if (!(S.titlePrev && S.titlePrev.c) || !TL.some((x) => x && x.c && x.c.toLowerCase() === (pen.color || '').toLowerCase() && Math.abs(x.w - (pen.width || 0)) < 0.01)) S.titlePrev = { c: pen.color, w: pen.width }; pen.color = ts.c; pen.width = ts.w; pen.fade = null; }
        this.save(); this.refresh(); };
      hb.append(b);
    }
  },
  titlePop(anchor, lv) {
    const S = Store.settings, n = Editor.note, G = this.group(), nm = lv === 1 ? 'Título' : 'Subtítulo', box = el('div', { class: 'toc-pop ttl-pop' }), later = () => { if (typeof Outline !== 'undefined') Outline.titleLater(); };
    /* v2.54: a nota segue o grupo até alguém mudar o estilo só nela */
    let L = Outline.tList(n); const own = () => Array.isArray(n.titleStyles), mine = () => { if (!own()) n.titleStyles = clone(L); L = n.titleStyles; };
    const cur = () => L.find((x) => x && x.lv === lv), set = (patch) => { mine(); const i = L.findIndex((x) => x && x.lv === lv), base = cur() || { lv, c: (S.tools.pen || {}).color || '#111827', w: (S.tools.pen || {}).width || 2 }; const v = { ...base, ...patch }; if (i < 0) L.push(v); else L[i] = v; Editor.markChanged(); draw(); this.refresh(); later(); };
    const toGroup = () => { const u = Groups.snap(), o = clone(n.titleStyles), a = L.find((x) => x.lv === 1), b = L.find((x) => x.lv === 2), l = Groups.look(G); Groups.set(G, { t1: a ? a.c : l.t1, w1: a ? a.w : l.w1, t2: b ? b.c : l.t2, w2: b ? b.w : l.w2 }); delete n.titleStyles; Editor.markChanged(); Groups.save(); closePop(); Today.snack(`Todas as notas de ${G.name} usam estes títulos`, () => { n.titleStyles = o; Editor.markChanged(); u(); }); };
    const draw = () => {
      const c = cur(), cols = (this.groupColors ? this.groupColors() : []).slice(0, 12), ws = [...new Set((this.widthList ? this.widthList('pen') : []).map(Number).filter((x) => x > 0))].sort((a, b) => a - b);
      if (c && !ws.some((x) => Math.abs(x - c.w) < 0.01)) ws.push(c.w); ws.sort((a, b) => a - b);
      box.innerHTML = '';
      box.append(el('b', {}, `${nm} (T${lv})`),
        el('small', { class: 'tm-hint' }, own() || !G.ttl ? `Só nesta nota.` : `Vem do grupo ${G.name}. Mudar aqui vale só para esta nota.`),
        el('div', { class: 'qk-srow' }, el('small', {}, 'cor'), ...cols.map((cc) => el('button', { class: 'qk-dot' + (c && c.c.toLowerCase() === cc.toLowerCase() ? ' on' : ''), title: cc, style: { background: cc }, onclick: () => set({ c: cc }) }))),
        el('div', { class: 'qk-srow' }, el('small', {}, 'espessura'), ...ws.map((w) => { const bt = el('button', { class: 'qk-chip qk-w' + (c && Math.abs(c.w - w) < 0.01 ? ' on' : ''), title: String(w).replace('.', ',') + ' px', onclick: () => set({ w }) }); bt.append(el('i', { style: { height: Math.max(1, Math.min(8, w)) + 'px' } }), el('small', {}, String(Math.round(w * 10) / 10).replace('.', ','))); return bt; })),
        el('div', { class: 'pl-btns' }, el('button', { class: 'btn ghost', onclick: () => { const p = S.tools.pen || {}; set({ c: p.color || '#111827', w: p.width || 2 }); } }, 'Usar a caneta atual'),
          own() && L.length ? el('button', { class: 'btn ghost', onclick: toGroup }, 'Usar no grupo todo') : null,
          own() && G.ttl ? el('button', { class: 'btn ghost', onclick: () => { delete n.titleStyles; L = Outline.tList(n); Editor.markChanged(); draw(); this.refresh(); later(); } }, 'Voltar ao do grupo') : null,
          !own() && G.ttl ? el('button', { class: 'btn ghost', onclick: () => { closePop(); Groups.open({ g: G.id }); } }, 'Mudar no grupo') : null,
          c ? el('button', { class: 'btn ghost danger', onclick: () => { mine(); const i = L.findIndex((x) => x && x.lv === lv); if (i >= 0) L.splice(i, 1); Editor.markChanged(); closePop(); this.refresh(); if (typeof Outline !== 'undefined' && Editor.note) Outline.syncTitles(Editor.note); } }, 'Desligar') : null));
    };
    if (!cur()) set({}); draw(); openPop(anchor, box);
  },
  /* barra horizontal: arrasta para qualquer lugar pela alça; toque duplo volta ao lugar padrão */
  placeHbar() {
    const hb = $('#hbar'), p = Store.settings.hbarPos;
    if (!p) { hb.style.left = ''; hb.style.top = ''; hb.style.bottom = ''; hb.style.transform = ''; return; }
    const w = hb.offsetWidth || 300, h = hb.offsetHeight || 50;
    hb.style.left = clamp(p.x, 6, innerWidth - w - 6) + 'px'; hb.style.top = clamp(p.y, 6, innerHeight - h - 6) + 'px'; hb.style.bottom = 'auto'; hb.style.transform = 'none';
  },
  addHGrip() {
    const hb = $('#hbar'); if (!hb.childElementCount) return;
    const g = el('div', { class: 'grip hgrip', title: 'Segure e arraste para mover a barra; toque duas vezes para voltar' }, el('span'), el('span'), el('span'));
    hb.prepend(g); this.placeHbar();
    let st = null;
    g.addEventListener('pointerdown', (e) => { e.preventDefault(); g.setPointerCapture(e.pointerId); const r = hb.getBoundingClientRect(); st = { id: e.pointerId, x: e.clientX, y: e.clientY, l: r.left, t: r.top }; g.classList.add('on'); });
    g.addEventListener('pointermove', (e) => { if (!st || e.pointerId !== st.id) return; Store.settings.hbarPos = { x: st.l + e.clientX - st.x, y: st.t + e.clientY - st.y }; this.placeHbar(); });
    const end = (e) => { if (!st || e.pointerId !== st.id) return; st = null; g.classList.remove('on'); this.save(); };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('dblclick', () => { delete Store.settings.hbarPos; this.save(); this.placeHbar(); });
  },
  /* barra de predefinições: posição vertical ajustável pela alça */
  placeSubrail() {
    const sr = $('#subrail'), y = Store.settings.subrailY;
    if (y == null) { sr.style.top = ''; sr.style.maxHeight = ''; return; }
    const top = clamp(y, 64, Math.max(64, innerHeight - 140)); sr.style.top = top + 'px'; sr.style.maxHeight = `calc(100% - ${top + 12}px)`;
  },
  addGrip() {
    const sr = $('#subrail'); if (!sr.childElementCount) return;
    const g = el('div', { class: 'grip', title: 'Segure e arraste para subir ou descer a barra' }, el('span'), el('span'), el('span'));
    sr.prepend(g);
    let st = null;
    g.addEventListener('pointerdown', (e) => { e.preventDefault(); g.setPointerCapture(e.pointerId); st = { id: e.pointerId, y: e.clientY, top: sr.getBoundingClientRect().top }; g.classList.add('on'); });
    g.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      Store.settings.subrailY = clamp(st.top + e.clientY - st.y, 64, innerHeight - 140); this.placeSubrail();
      if (this.panelOpen) $('#toolPanel').style.top = '';
    });
    const end = (e) => { if (!st || e.pointerId !== st.id) return; st = null; g.classList.remove('on'); this.save(); };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('dblclick', () => { delete Store.settings.subrailY; this.save(); this.placeSubrail(); });
  },
  refresh() { this.renderOptions(); if (this.panelOpen) this.buildPanel(); this.buildToolbar(); },
  widthKey(t) { return t === 'text' || t === 'eraser' || t === 'sticky' ? 'size' : 'width'; },
  widthChips(sr, t) {
    const st = Store.settings.tools[t], list = this.widthList(t), key = this.widthKey(t);
    const box = el('div', { class: 'scol' });
    list.forEach((w, i) => {
      const ch = el('button', { class: 'wchip' + (Math.abs(st[key] - w) < 0.01 ? ' sel' : ''), title: fmtW(w) + 'px. Arraste para reordenar' }); ch.dataset.i = i;
      if (t === 'text') ch.append(el('span', { style: { fontWeight: 600, fontSize: Math.min(20, 9 + w / 4) + 'px', lineHeight: 1 } }, 'A'));
      else if (t === 'eraser') ch.append(el('span', { class: 'ln', style: { width: Math.min(26, 6 + w / 3) + 'px', height: Math.min(26, 6 + w / 3) + 'px', borderRadius: '50%', background: 'transparent', border: '1.5px solid var(--chfg)' } }));
      else ch.append(el('span', { class: 'ln', style: { height: clamp(t === 'highlighter' ? w / 3 : w * 1.1, 1, 12) + 'px', opacity: t === 'highlighter' ? 0.6 : 1 } }));
      ch.append(el('span', { class: 'n' }, fmtW(w)));
      if (this.editMode) ch.append(el('span', { class: 'xbadge', onclick: (e) => { e.stopPropagation(); list.splice(i, 1); this.save(); this.renderOptions(); } }, '×'));
      box.append(ch);
    });
    makeSortable(box, '.wchip', list, () => { this.save(); this.renderOptions(); }, {
      tap: (i) => { if (this.editMode) return; st[key] = list[i]; this.save(); if (t === 'text') this.applyTextStyle({ size: list[i] }); this.refresh(); this.strokePrev(t); },
      long: () => { this.editMode = !this.editMode; this.renderOptions(); if (this.editMode) hint('editx', 'Toque no × para remover', 1500); },
    });
    const [mn, mx, stp] = WIDTH_RANGE[t] || [0.5, 40, 0.1], isTxt = t === 'text' || t === 'sticky';
    const add = el('button', { class: 'cbtn addb', title: isTxt ? 'Adicionar tamanho' : 'Adicionar espessura', onclick: () => this.addSizePop(add, {
      title: isTxt ? 'Novo tamanho de letra' : t === 'eraser' ? 'Novo tamanho' : 'Nova espessura', val: st[key], min: mn, max: mx, step: stp, text: isTxt,
      onAdd: (v) => { if (list.some((w) => Math.abs(w - v) < 0.01)) { toast(isTxt ? 'Esse tamanho já está salvo' : 'Essa espessura já está salva', 1200); return false; } list.push(v); list.sort((a, b) => a - b); this.save(); this.renderOptions(); },
    }) });
    add.innerHTML = icon('plus'); box.append(add, this.editBtn('espessuras'));
    sr.append(box);
  },
  /* v1.74: o + das espessuras/tamanhos abre esta janelinha para escolher o valor (começa no atual) */
  addSizePop(anchor, o) {
    let v = o.val;
    const prev = el('div', { class: 'asz-prev' }), paint = () => {
      prev.innerHTML = '';
      if (o.text) prev.append(el('span', { style: { fontWeight: 600, fontSize: clamp(v, 8, 60) + 'px', lineHeight: 1 } }, 'Aa'));
      else prev.append(el('span', { class: 'asz-ln', style: { height: clamp(v * 1.4, 1, 30) + 'px' } }));
    };
    const inp = el('input', { class: 'tp-input asz-in', type: 'text', inputmode: 'decimal', value: fmtW(v) });
    const rows = this.sliderRows('Valor', v, o.min, o.max, o.step, (x) => fmtW(x), (x) => { v = x; inp.value = fmtW(x); paint(); });
    const rng = rows[0].querySelector('input[type=range]'), val = rows[0].querySelector('.tp-val');
    inp.addEventListener('input', () => { const x = parseFloat(inp.value.replace(',', '.')); if (!isNaN(x) && x > 0) { v = Math.round(x * 100) / 100; rng.value = clamp(v, o.min, o.max); val.textContent = fmtW(v); paint(); } });
    const go = () => { if (o.onAdd(v) !== false) closePop(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    const box = el('div', { class: 'asz-pop' }, el('div', { class: 'tp-sec' }, o.title), prev, inp, ...rows,
      el('button', { class: 'btn primary', style: { width: '100%', marginTop: '10px' }, onclick: go }, 'Adicionar'));
    paint(); const pop = openPop(anchor, box); pop.style.background = 'var(--ch)'; pop.style.color = 'var(--chfg)';
  },
  /* botão de editar as barras: liga/desliga o modo de remover itens (×) */
  editBtn(what) {
    const b = el('button', { class: 'cbtn addb editb' + (this.editMode ? ' soft-on' : ''), title: this.editMode ? 'Concluir edição' : `Editar ${what} (remover)`, onclick: () => { this.editMode = !this.editMode; this.renderOptions(); if (this.editMode) hint('editx', 'Toque no × para remover; toque em ✓ para concluir', 1800); } });
    b.innerHTML = icon(this.editMode ? 'check' : 'listEdit'); return b; /* v2.18: não repete o lápis da caneta */
  },
  /* v2.57: aba Degradê na janela de cor das ferramentas (caneta, formas e texto): o escolhido entra na barra do grupo e já fica em uso */
  toolFade(t) {
    if (!['pen', 'shape', 'text'].includes(t)) return null; const st = Store.settings.tools[t], TE = () => (t !== 'text' ? null : Editor.textEl ? Editor.textCtx.el : Editor.sel ? Editor.selElements().find((e) => e.type === 'text' && !e.sticky) : null);
    return { cur: () => { const x = TE(); return x ? x.fade || null : Fades.active(st); }, o: { dirs: false, close: true, a: 0 },
      pick: (f) => { const x = TE(); if (!f) { st.fade = null; if (x) Editor.textEl ? Editor.txFade(null) : Editor.fadeTo(null); } else { const id = Fades.ensure(f.c), L = this.colorList(t), k = 'fade:' + id; if (!L.includes(k)) L.push(k); Fades.select(st, id); if (x) this.applyTextStyle({ fade: Fades.lin(f.c, 0) }); } this.save(); this.refresh(); } };
  },
  /* v1.11.4: bolinha de degradê sem definição (veio de um backup antigo): procura no Drive; se não achar, oferece remover */
  async lostFade(list, i) {
    const key = list[i];
    if (typeof Drive !== 'undefined' && Drive.configured && Drive.configured() && Drive.hasAuth && Drive.hasAuth()) {
      toast('Procurando as cores desse degradê no Drive…', 1800);
      try { if (await Drive.repairFades(true)) { toast('Degradês recuperados do Drive', 1800); this.refresh(); return; } } catch (_) {}
    }
    if (await confirmBox('Degradê sem cores', 'As cores deste degradê não estão neste aparelho (o backup antigo não as guardava). Se ele ainda existe no outro app, abra-o, atualize e toque em "Fazer backup agora"; depois toque aqui de novo. Remover a bolinha da lista?', 'Remover', true)) {
      const k = list.indexOf(key); if (k >= 0) list.splice(k, 1); this.save(); this.refresh();
    }
  },
  colorDots(sr, t) {
    const st = Store.settings.tools[t], list = this.colorList(t);
    const box = el('div', { class: 'scol' });
    const fa = Fades.active(st);
    list.forEach((c, i) => {
      const fk = Fades.isKey(c), fd = fk && Fades.get(Fades.idOf(c)); /* v0.38: degradê na lista de cores */
      const on = fk ? !!fa && st.fade === Fades.idOf(c) : !fa && st.color.toLowerCase() === c.toLowerCase();
      const d = el('button', { class: 'cdot' + (fk ? ' fdot-g' : '') + (on ? ' sel' : ''), style: { background: fk ? Fades.css(fd) : c }, title: (fk ? 'Degradê. Toque de novo para configurar' : c) + '. Arraste para reordenar' }); d.dataset.i = i;
      if (this.editMode) d.append(el('span', { class: 'xbadge', onclick: (e) => { e.stopPropagation(); list.splice(i, 1); /* v1.42.4: o × tira só deste grupo (para todos: "Limpar cores…") */ this.save(); this.renderOptions(); } }, '×'));
      box.append(d);
    });
    makeSortable(box, '.cdot', list, () => { this.save(); this.renderOptions(); }, {
      tap: (i) => { if (this.editMode) return;
        if (Fades.isKey(list[i])) { const id = Fades.idOf(list[i]); if (!Fades.get(id)) { this.lostFade(list, i); return; } const TE = t === 'text' ? (Editor.textEl ? Editor.textCtx.el : Editor.selElements().find((e) => e.type === 'text' && !e.sticky)) : null, FC = Fades.get(id).c; if (TE && !(TE.fade && TE.fade.c.join() === FC.join())) { Fades.select(st, id); pushRecentFade(FC); this.save(); this.applyTextStyle({ fade: Fades.lin(FC, 0) }); this.refresh(); return; } if (Fades.active(st) && st.fade === id) { Fades.edit(id, () => this.renderOptions()).then((r) => { if (r === 'del') { const k = list.indexOf('fade:' + id); if (k >= 0) list.splice(k, 1); Fades.purge(id); st.fade = null; } this.save(); this.renderOptions(); }); return; } Fades.select(st, id); pushRecentFade(FC); this.save(); this.refresh(); return; }
        st.color = list[i]; st.fade = null; /* v0.38.2: cor normal desliga o degradê (mesmo sendo igual à 1ª cor dele) */ this.save(); if (t === 'text') this.applyTextStyle({ color: list[i] });
        /* v0.52.1: só troca a marcação (antes refazia rail, subrail e hbar inteiros a cada toque → piscava no tablet) */ box.querySelectorAll('.cdot').forEach((x) => x.classList.toggle('sel', +x.dataset.i === i)); if (this.panelOpen) this.buildPanel(); this.strokePrev(t); },
      long: () => { this.editMode = !this.editMode; this.renderOptions(); if (this.editMode) hint('editx', 'Toque no × para remover', 1500); },
    });
    const add = el('button', { class: 'cbtn addb', title: 'Adicionar cor' }); add.innerHTML = icon('plus');
    add.onclick = () => colorPop(add, st.color, (c) => { const n = this.addColorTo(t, c); st.color = c; st.fade = null; this.save(); this.refresh(); if (n > 1) toast('Cor adicionada a todos os grupos', 1500); }, t === 'highlighter' || t === 'fill' ? HL_PALETTE.concat(PALETTE.slice(4, 14)) : PALETTE, { alpha: t !== 'highlighter' && t !== 'fill', tool: t, allGroups: true, fade: this.toolFade(t) });
    box.append(add);
    if (t === 'pen') { const fb = el('button', { class: 'cbtn addb fd-new', title: 'Nova cor em degradê', onclick: () => { const id = Fades.create(st.color); list.push('fade:' + id); Fades.select(st, id); this.save(); this.refresh(); Fades.edit(id, () => this.renderOptions()).then((r) => { if (r === 'del') { list.splice(list.indexOf('fade:' + id), 1); delete Fades.all()[id]; st.fade = null; st.color = st.fadeBase || st.color; } this.save(); this.renderOptions(); }); } }); fb.append(el('span', { class: 'fd-ico' }), el('b', {}, '+')); box.append(fb); } /* v0.38 */
    box.append(this.editBtn('cores'));
    sr.append(box);
  },
  /* espessuras e cores lado a lado (alcance fácil com a mão esquerda) */
  lineTypePop(anchor) {
    const t = Editor.tool, st = Store.settings.tools[t];
    const grid = el('div', { class: 'tp-seg', style: { gridTemplateColumns: 'repeat(3, 110px)', margin: 0 } });
    for (const [k, n] of LINE_TYPES) { const b = el('button', { class: (st.dash || 'solid') === k ? 'on' : '', onclick: () => { st.dash = k; this.save(); closePop(); this.refresh(); } }); b.innerHTML = lineTypeSvg(k) + n; grid.append(b); }
    const pop = openPop(anchor, grid); pop.style.background = 'var(--ch)'; pop.style.color = 'var(--chfg)';
  },

  /* ---------- painel de ajustes da ferramenta ---------- */
  togglePanel() { this.panelOpen ? this.closePanel() : this.openPanel(); },
  openPanel() { this.panelOpen = true; this.buildPanel(); const b = $('#subrail [title="Ajustes da ferramenta"]'); if (b) b.classList.add('soft-on'); /* v2.37.2: só acende o botão (refazer as barras inteiras atrasava a abertura) */ },
  closePanel() { this.panelOpen = false; this.tableEdit = null; if (this.clipsOpen) { this.clipsOpen = false; this.buildToolbar(); } $('#toolPanel').classList.add('hidden'); this.renderOptions(); },
  openTableEdit(id) { this.tableEdit = id; this.panelOpen = true; this.buildPanel(); },
  buildPanel() {
    const p = $('#toolPanel'); p.innerHTML = ''; p.classList.remove('hidden');
    const sr = $('#subrail'), rr = $('#rail'); const anchorR = (sr.childElementCount && getComputedStyle(sr).display !== 'none' ? sr : rr).getBoundingClientRect().right;
    if (innerWidth > 700) p.style.left = anchorR + 10 + 'px'; else p.style.left = '';
    if (this.tableEdit) return this.buildTablePanel(p);
    if (this.clipsOpen) return this.buildClipsPanel(p);
    if (Editor.tool === 'table') return this.buildTablePanel(p, true);
    const t = Editor.tool, S = Store.settings, st = S.tools[t];
    const pt = Plugins.tools.find((x) => x.id === t);
    const name = (TOOLS.find((x) => x.id === t) || pt || { name: 'Ferramenta' }).name;
    const x = el('button', { class: 'cbtn', title: 'Fechar', onclick: () => this.closePanel() }); x.innerHTML = icon('x');
    p.append(el('div', { class: 'tp-head' }, name, x));
    let prev = null;
    const upd = () => { this.renderOptions(); this.buildToolbar(); if (prev) this.drawPreview(prev, t); };
    if (t === 'pen' || t === 'highlighter') { prev = el('canvas', { class: 'tp-prev' }); p.append(prev); setTimeout(() => this.drawPreview(prev, t), 0); }
    const key = this.widthKey(t);
    if (t === 'pen') {
      const g = el('div', { class: 'pen-types' });
      for (const [k, n] of PEN_TYPES) { const b = el('button', { class: (st.type || 'ball') === k ? 'on' : '', title: n, onclick: () => { st.type = k; this.save(); this.refresh(); } }, penSample(k, 74, 30, { nib: st.nib }), el('span', {}, n)); g.append(b); }
      p.append(el('div', { class: 'tp-sec' }, 'Tipo de caneta'), g);
      if (st.type === 'calli') p.append(...this.sliderRows('Ângulo da pena', st.nib ?? 45, 0, 90, 5, (v) => v + '°', (v) => { st.nib = v; this.save(); upd(); }, false));
    }
    if (t === 'pen' || t === 'shape') {
      const seg = el('div', { class: 'tp-seg', style: { gridTemplateColumns: 'repeat(3,1fr)' } });
      for (const [k, n] of LINE_TYPES) { const b = el('button', { class: (st.dash || 'solid') === k ? 'on' : '', onclick: () => { st.dash = k; this.save(); this.refresh(); } }); b.innerHTML = lineTypeSvg(k, 28) + n; seg.append(b); }
      p.append(el('div', { class: 'tp-sec' }, 'Tipo de linha'), seg);
    }
    if (t === 'shape') {
      const seg = el('div', { class: 'tp-seg' });
      for (const [k, n] of SHAPE_KINDS) { const b = el('button', { class: st.kind === k ? 'on' : '', onclick: () => { st.kind = k; this.save(); this.refresh(); } }); b.innerHTML = icon(k) + n; seg.append(b); }
      p.append(el('div', { class: 'tp-sec' }, 'Forma'), seg);
    }
    if (t === 'eraser') {
      const seg = el('div', { class: 'tp-seg' });
      for (const [m, n, d] of [['stroke', 'Traço inteiro', 'eraser'], ['area', 'Só a área tocada', 'scribble']]) { const b = el('button', { class: st.mode === m ? 'on' : '', onclick: () => { st.mode = m; this.save(); this.refresh(); } }); b.innerHTML = icon(d) + n; seg.append(b); }
      p.append(seg);
    }
    if (['pen', 'highlighter', 'shape', 'text', 'eraser', 'sticky'].includes(t)) {
      const [mn, mx, step] = WIDTH_RANGE[t];
      p.append(...this.sliderRows(t === 'text' || t === 'sticky' ? 'Tamanho da letra' : t === 'eraser' ? 'Tamanho' : 'Espessura', st[key], mn, mx, step, (v) => fmtW(v), (v) => { st[key] = v; this.save(); if (t === 'text' || t === 'sticky') this.applyTextStyle({ size: v }); upd(); }));
    }
    if (t === 'fill') p.append(...this.sliderRows('Opacidade do preenchimento', st.opacity ?? 0.45, 0.1, 1, 0.05, (v) => Math.round(v * 100) + '%', (v) => { st.opacity = v; this.save(); }, false));
    if (t === 'highlighter') p.append(...this.sliderRows('Opacidade', st.opacity ?? 0.4, 0.1, 0.9, 0.05, (v) => Math.round(v * 100) + '%', (v) => { st.opacity = v; this.save(); upd(); }, false));
    if (t === 'pen') {
      p.append(this.switchRow('Pressione e segure para desenhar forma', 'Desenhe e segure a caneta parada no fim', S.shapeHold, (v) => { S.shapeHold = v; this.save(); }));
      p.append(this.switchRow('Conectar formas', 'Retas e formas se ajustam às vizinhas: pontas, paralelas e colchete na mesma vertical', S.shapeConnect !== false, (v) => { S.shapeConnect = v; this.save(); }));
      p.append(this.switchRow('Sempre fazer linhas retas', 'Cada traço vira uma linha reta do início ao fim', S.straightAlways, (v) => { S.straightAlways = v; this.save(); }));
      p.append(this.switchRow('Preferir os ângulos comuns', 'A reta aceita qualquer ângulo e é puxada por 0°, 30°, 45°, 60° e 90°', S.angleSnap !== false, (v) => { S.angleSnap = v; this.save(); }));
      p.append(this.switchRow('Rabiscar para apagar', 'Rabisque em vai-e-volta por cima do que quer apagar', S.scribbleErase, (v) => { S.scribbleErase = v; this.save(); }));
      p.append(...this.sliderRows('Sensibilidade à pressão', S.pressureSens ?? 0.6, 0, 1, 0.05, (v) => (v === 0 ? 'Sem' : Math.round(v * 100) + '%'), (v) => { S.pressureSens = v; S.pressure = v > 0; this.save(); upd(); }, false));
    }
    if (t === 'shape') p.append(this.switchRow('Preferir os ângulos comuns', 'Linha e seta aceitam qualquer ângulo e são puxadas por 0°, 30°, 45°, 60° e 90°', S.angleSnap !== false, (v) => { S.angleSnap = v; this.save(); }));
    if (t === 'highlighter') {
      p.append(this.switchRow('Segure para ficar reto', 'Segure a caneta parada no fim do traço', S.hlHold !== false, (v) => { S.hlHold = v; this.save(); }));
      p.append(this.switchRow('Sempre reto', 'Cada traço vira uma faixa reta do início ao fim', S.hlStraight, (v) => { S.hlStraight = v; this.save(); }));
      p.append(this.switchRow('Grudar no texto do PDF', 'Em páginas de PDF, a marcação fica reta e na altura exata da linha', S.hlSnapPdf !== false, (v) => { S.hlSnapPdf = v; this.save(); }));
      p.append(this.switchRow('Grudar na escrita', 'Sobre a sua letra (caneta), a marcação fica reta e na altura das palavras', S.hlSnapInk !== false, (v) => { S.hlSnapInk = v; this.save(); }));
      p.append(this.switchRow('Preferir os ângulos comuns', 'A faixa aceita qualquer ângulo e é puxada por 0°, 30°, 45°, 60° e 90°', S.angleSnap !== false, (v) => { S.angleSnap = v; this.save(); }));
    }
    if (t === 'pen') { const pt = st.type || 'ball', nm = (PEN_TYPES.find((x) => x[0] === pt) || [, 'caneta'])[1];
      p.append(...this.sliderRows('Estabilização: ' + nm, stabLevel('pen', pt), 0, STAB_MAX, 1, (v) => (v === 0 ? 'Desligada' : v > 10 ? v + ', forte' : String(v)), (v) => { S.stabPen = { ...(S.stabPen || {}), [pt]: v }; this.save(); }, false)); }
    if (t === 'highlighter') p.append(...this.sliderRows('Estabilização', stabLevel('highlighter'), 0, STAB_MAX, 1, (v) => (v === 0 ? 'Desligada' : v > 10 ? v + ', forte' : String(v)), (v) => { S.stabHl = v; this.save(); }, false));
    if (t === 'eraser') {
      p.append(this.switchRow('Apagar só marca-texto', 'Mantém a escrita da caneta', st.onlyHl, (v) => { st.onlyHl = v; this.save(); }));
      p.append(this.switchRow('Rabiscar para apagar (com a caneta)', 'Funciona com a ferramenta Caneta ativa', S.scribbleErase, (v) => { S.scribbleErase = v; this.save(); }));
    }
    if (t === 'shape') {
      p.append(this.switchRow('Preencher forma', null, st.fill, (v) => { st.fill = v; this.save(); }));
      p.append(this.colorSection('Cor do preenchimento', st.fillColor, (c) => { st.fillColor = c; st.fill = true; this.save(); this.buildPanel(); }, PALETTE.concat(HL_PALETTE), false));
      p.append(...this.sliderRows('Opacidade do preenchimento', Math.round((st.fillA ?? 1) * 100), 10, 100, 5, (v) => v + '%', (v) => { st.fillA = v / 100; st.fill = true; this.save(); }, false)); /* v1.84 */
    }
    if (t === 'text') {
      p.append(this.switchRow('Negrito', null, st.bold, (v) => { st.bold = v; this.save(); this.applyTextStyle({ bold: v }); }));
      const fl = el('div', { class: 'font-pop in-panel' }); let g = null;
      for (const f of FONTS) { if (f[3] !== g) { g = f[3]; fl.append(el('div', { class: 'fp-g' }, g)); } Fonts.link(f[0]); fl.append(el('button', { class: 'fp-i' + ((st.font || 'sys') === f[0] ? ' on' : ''), style: { fontFamily: f[2] }, onclick: () => { st.font = f[0]; this.save(); this.applyTextStyle({ font: f[0] }); this.buildPanel(); } }, f[1])); }
      p.append(el('div', { class: 'tp-sec' }, 'Fonte padrão'), fl);
      const al = el('div', { class: 'tp-seg', style: { gridTemplateColumns: 'repeat(4,1fr)' } });
      for (const [k, ic, n] of [['left', 'alignL', 'Esquerda'], ['center', 'alignC', 'Centro'], ['right', 'alignR', 'Direita'], ['justify', 'alignJ', 'Justificado']]) { const b = el('button', { class: (st.align || 'left') === k ? 'on' : '', onclick: () => { st.align = k; this.save(); this.buildPanel(); } }); b.innerHTML = tbIcon(ic) + n; al.append(b); }
      p.append(el('div', { class: 'tp-sec' }, 'Alinhamento'), al);
      p.append(this.switchRow('Alinhar às linhas do modelo', 'Cada linha do texto fica sobre a pauta, a grade ou os pontos da página', st.ruled, (v) => { st.ruled = v; this.save(); }));
    }
    if (t === 'sticky') {
      p.append(this.colorSection('Cor do post-it', st.bg, (c) => { this.stickyAdd(c); st.bg = c; this.save(); this.applyStickyBg(c); this.refresh(); }, this.stickyList(), false)); /* v1.7: cor nova entra na lista da esquerda */
      p.append(this.colorSection('Cor do texto', st.color, (c) => { st.color = c; this.save(); this.applyTextStyle({ color: c }); this.refresh(); }, PALETTE.slice(0, 14), false));
      p.append(el('p', { style: { color: 'var(--chmuted)', fontSize: '13px' } }, 'Toque na página para colar um post-it: a ferramenta volta para a caneta e o que você escrever em cima dele passa a fazer parte do post-it (move, apaga e copia junto). Para digitar, toque duas vezes nele.'));
    }
    if (['pen', 'highlighter', 'shape', 'text'].includes(t)) {
      p.append(this.colorSection('Cor', st.color, (c) => { st.color = c; st.fade = null; this.save(); if (t === 'text') this.applyTextStyle({ color: c }); this.refresh(); }, t === 'highlighter' ? HL_PALETTE.concat(PALETTE.slice(4, 14)) : PALETTE, true, t));
    }
    if (t === 'lasso') p.append(el('p', { style: { color: 'var(--chmuted)', fontSize: '14px' } }, 'Desenhe em volta dos itens ou toque em um deles. Arraste para mover, use a bolinha do canto para redimensionar e a alça de cima para girar — com a caneta ou com o dedo.'));
    if (pt && pt.renderOptions) { const box = el('div', {}); p.append(box); try { pt.renderOptions(box, Plugins.api(Editor.currentPageIndex(), pt.owner)); } catch (e) { box.textContent = 'Erro: ' + e.message; } }
  },
  /* ---------- biblioteca de itens copiados ---------- */
  openClips() { if (this.clipsOpen) return this.closePanel(); this.tableEdit = null; this.clipsOpen = true; this.panelOpen = true; this.buildPanel(); this.buildToolbar(); },
  async buildClipsPanel(p) {
    const x = el('button', { class: 'cbtn', title: 'Fechar', onclick: () => this.closePanel() }); x.innerHTML = icon('x');
    p.append(el('div', { class: 'tp-head' }, 'Biblioteca', x));
    const list = await Clips.all();
    if (!list.length) { p.append(el('p', { style: { color: 'var(--chmuted)', fontSize: '14px', lineHeight: 1.5 } }, 'Ainda não há itens aqui. Selecione formas, imagens, tabelas ou escrita com o laço e toque em Copiar: eles ficam guardados nesta biblioteca para você colar em qualquer nota.')); return; }
    p.append(el('p', { style: { color: 'var(--chmuted)', fontSize: '13px', margin: '0 0 10px' } }, 'Toque num item para colar no meio da tela. Segure para fixar no topo ou remover.'));
    const grid = el('div', { class: 'clip-grid' });
    for (const c of list) {
      const card = el('button', { class: 'clip' + (c.pin ? ' pin' : ''), title: c.label }, el('img', { src: c.thumb || '', alt: '' }), c.pin ? el('span', { class: 'clip-pin' }, iconEl('bookmark')) : null);
      onPress(card, () => { Editor.pasteElements(c.els);  }, () => menu(card, [
        { label: c.pin ? 'Desafixar' : 'Fixar no topo', icon: 'star', run: async () => { await Clips.update(c.id, { pin: !c.pin }); this.buildPanel(); } },
        { label: 'Remover da biblioteca', icon: 'trash', danger: true, run: async () => { await Clips.remove(c.id); this.buildPanel(); } },
      ]));
      grid.append(card);
    }
    p.append(grid, el('button', { class: 'btn ghost', style: { marginTop: '12px', color: 'var(--chmuted)' }, onclick: async () => { if (await confirmBox('Limpar biblioteca', 'Remover todos os itens não fixados?', 'Limpar', true)) { await Clips.clear(); this.buildPanel(); } } }, 'Limpar itens não fixados'));
  },
  /* ---------- v2.66.0: ferramenta Tabela — cores do grupo na barra da esquerda, prontos e modelos salvos na horizontal ---------- */
  tableDots(sr) {
    const { t1, t2 } = Tables.roles(), C = Tables.color(), lo = (c) => String(c || '').toLowerCase(), cur = C.fade ? lo(C.fade.c.join()) : lo(C.bc), box = el('div', { class: 'scol' }), seen = new Set();
    const pick = (c) => { Tables.setColor(c); this.renderOptions(); if (this.panelOpen) this.buildPanel(); };
    const add = (c, name, tag) => {
      const cs = Array.isArray(c) ? c : Fades.isKey(c) ? (Fades.get(Fades.idOf(c)) || {}).c : null; if (Fades.isKey(c) && !cs) return; const k = cs ? lo(cs.join()) : lo(c); if (!k || seen.has(k)) return; seen.add(k);
      box.append(el('button', { class: 'cdot tb-dot' + (cs ? ' fdot-g' : '') + (k === cur ? ' sel' : ''), title: name, 'aria-label': name, 'aria-pressed': String(k === cur), style: { background: cs ? Fades.css({ c: cs }) : c, color: !cs && Groups.ctr(c) < 3 ? '#111827' : '#fff' }, onclick: () => pick(c) }, tag || null));
    };
    add(t1, 'Tabela na cor do Título 1', 'T1'); add(t2, 'Tabela na cor do Título 2', 'T2'); const P = this.colorList('pen'); for (const c of P) if (Fades.isKey(c)) add(c, 'Tabela em degradê'); for (const c of P) if (!Fades.isKey(c)) add(c, 'Tabela nesta cor'); const H = Tables.ideas(), own = C.fade || !H.some((c) => lo(c) === cur); if (own) add(C.fade ? C.fade.c : C.bc, 'Cor em uso');
    if (H.length) { box.append(el('span', { class: 'tb-idea' }, 'Ideias')); for (const c of H) add(c, 'Sugestão: combina com as cores da nota'); } /* v2.71 */
    const w = el('button', { class: 'cdot wheel', title: 'Outra cor', 'aria-label': 'Outra cor' }); w.onclick = () => colorPop(w, C.bc, pick, Tables.ideas(), { sug: Tables.SUG, fade: { cur: () => Tables.color().fade || null, pick: (f) => pick(f ? f.c : Tables.color().bc), o: { dirs: false, close: true } } });
    box.append(w); sr.append(box);
  },
  /* miniatura da tabela: linhas na cor do texto da barra, títulos na cor da tabela */
  tableThumb(t, w = 34, h = 22) {
    const e = Tables.up({ ...t, type: 'table', x: 1, y: 1, w: w - 2, h: h - 2 }), I = Tables.info(e), g = tableGrid(e), r = (v) => Math.round(v * 10) / 10; let s = '';
    for (const b of I.blocks.values()) { if (I.gone.has(b.k)) continue; const o = I.cells[b.k] || {}; s += `<rect x="${r(g.xs[b.c])}" y="${r(g.ys[b.r])}" width="${r(g.xs[b.c2 + 1] - g.xs[b.c])}" height="${r(g.ys[b.r2 + 1] - g.ys[b.r])}" fill="${o.t ? hexToRgba(e.bc) ? Tables.tone(e.bc, 0.62) : 'currentColor' : 'none'}"/>`; }
    const i = el('i', { class: 'tb-th' }); i.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" stroke="currentColor" stroke-width="1">${s}</svg>`; return i;
  },
  /* lista de escolhas: Montar, prontos e salvos; null = separador */
  tableList() {
    const st = Store.settings.tools.table, C = Tables.color(), one = (id) => Tables.spec({ ...st, model: id }, C), L = st.models || [];
    return [{ id: null, nm: 'Montar', tt: 'Montar: a tabela do jeito que está nos Ajustes', t: one(null) }, null, ...Tables.READY.map((m) => m && { ...m, t: one(m.id) }), ...(L.length ? [null] : []), ...L.map((m) => ({ id: m.id, nm: m.name, tt: 'Seu modelo: ' + m.name, t: one(m.id), own: m }))];
  },
  tableChips(hb) {
    const st = Store.settings.tools.table, now = Tables.model(st) || Tables.ready(st) ? st.model : null, box = el('div', { class: 'scol' });
    for (const m of this.tableList()) box.append(!m ? el('div', { class: 'sep' }) : el('button', { class: 'wchip tb-chip' + (m.id === now ? ' sel' : ''), title: m.tt, 'aria-label': m.tt, 'aria-pressed': String(m.id === now), onclick: () => {
      if (m.id === null && now === null) return this.togglePanel(); /* tocar de novo em Montar abre as peças */ st.model = m.id; this.save(); this.renderOptions(); if (this.panelOpen) this.buildPanel(); hint('tbready', 'Agora toque na folha para colocar a tabela, ou arraste para escolher o tamanho', 3200); } }, this.tableThumb(m.t), el('span', { class: 'n' }, m.nm)));
    const y = this._tbX || 0; hb.append(box); hb.onscroll = () => { if (Editor.tool === 'table') this._tbX = hb.scrollLeft; }; hb.scrollLeft = y; if (y) requestAnimationFrame(() => { if (Editor.tool === 'table') hb.scrollLeft = y; }); /* a alça entra depois e muda o fim da rolagem */
  },
  buildTablePanel(p, isTool) {
    const S = Store.settings, st = S.tools.table;
    const page = this.tableEdit && Editor.sel ? Editor.pageById(Editor.sel.pageId) : null;
    const cur = () => (page ? page.elements.find((e) => e.id === this.tableEdit) : null);
    if (this.tableEdit && !cur()) { this.tableEdit = null; return this.closePanel(); }
    { const e0 = cur(); if (e0 && e0.tv !== 2) { const u = Editor.undoStack.length; Editor.recReplace(page, e0, Tables.up(e0)); Editor.opCommit(); if (Editor.undoStack.length > u) Editor.undoStack.pop(); } } /* v2.6: formato novo */
    const get = () => { if (cur() || !isTool) return cur() || st; const R = Tables.ready(st); /* na hora: mexer numa peça troca o pronto pela montada */ return { ...st, ...(R ? Tables.parts(R) : {}), bc: Tables.color().bc }; };
    const set = (patch) => {
      const e = cur(); if (isTool && Object.keys(patch).some((k) => k !== 'bw' && k !== 'fill' && k !== 'bc')) { const R = Tables.ready(st); if (R) { Object.assign(st, Tables.parts(R)); st.model = null; } if (patch.cols != null) st.colW = null; } /* v2.66: mexeu nas peças de um pronto → vira a montada */
      if (patch.bc) { Tables.setColor(patch.bc); if (!e) patch = {}; }
      if (e) { const n = { ...(patch.bc ? Tables.repaint(e, patch.bc) : e), ...patch }; if (patch.cols != null) n.colW = null; if (patch.rows != null) n.rowH = null; Editor.recReplace(page, e, n); Editor.opCommit(); }
      { const { bc, ...rest } = patch; Object.assign(st, rest); } /* v2.66: a cor é do grupo (Tables.setColor), não do painel */ this.save(); draw(); if (isTool) { this.renderOptions(); marks(); }
    };
    /* v2.66.0 (pedido de 27/12/2026: "dar uma enxugada, sem tirar função"): três abas curtas no lugar de uma lista comprida; a tabela pronta só tem as duas últimas */
    let marks = () => {}; const tab = isTool ? this._tbTab || 'm' : this._tbTab === 'w' ? 'w' : 'a', re = () => { const y = p.scrollTop; this.buildPanel(); p.scrollTop = y; };
    const x = el('button', { class: 'cbtn', title: 'Fechar', onclick: () => this.closePanel() }); x.innerHTML = icon('x');
    p.append(el('div', { class: 'tp-head' }, this.tableEdit ? 'Borda, fundo e guia' : 'Tabela', x));
    const prev = el('canvas', { class: 'tp-prev', style: { height: '112px' } }); p.append(prev, this.seg([...(isTool ? [['m', 'Modelo']] : []), ['a', 'Aparência'], ['w', 'Escrita']], tab, (v) => { this._tbTab = v; this._tmEdit = false; this.buildPanel(); }));
    const draw = () => {
      const r = prev.getBoundingClientRect(), d = devicePixelRatio || 1; if (!r.width) return;
      prev.width = r.width * d; prev.height = r.height * d; const c = prev.getContext('2d'); c.scale(d, d);
      const cE = cur(), { _w, _h, ...T } = cE ? { ...cE } : Tables.spec(st), w = Math.min(r.width - 40, T.cols * 70), h = Math.min(r.height - 20, T.rows * 18); /* v1.44: prévia com título/rodapé/coluna única ou o modelo */
      drawElement(c, { ...T, type: 'table', x: (r.width - w) / 2, y: (r.height - h) / 2, w, h, rot: 0, bw: Math.min(T.bw || 1, 4) });
    };
    setTimeout(draw, 0);
    const T = get();
    if (tab === 'm') { /* v1.44: modelos salvos + peças da estrutura (só para a tabela nova) */
      const L = st.models || [], mdl = Tables.model(st), mrow = el('div', { class: 'tp-models tb-grid' });
      const pick = (id) => { st.model = id; this.save(); this.renderOptions(); this.buildPanel(); };
      const B = []; /* v2.66: Montar, prontos e salvos, em miniatura */
      for (const o of this.tableList()) {
        if (!o) continue; const m = o.own, b = el('button', { class: 'tb-card', title: o.tt, onclick: () => (this._tmEdit ? null : pick(o.id)) }, this.tableThumb(o.t, 56, 36), el('span', {}, o.nm)); B.push([b, o.id]);
        if (m && this._tmEdit) b.append(el('span', { class: 'tp-mx', title: 'Apagar modelo', onclick: async (ev) => { ev.stopPropagation(); if (!(await confirmBox('Apagar o modelo "' + m.name + '"?', 'Apagar'))) return; st.models = L.filter((x) => x !== m); if (st.model === m.id) st.model = null; this.save(); this.refresh(); } }, '✕'));
        mrow.append(b);
      }
      marks = () => { const id = Tables.model(st) || Tables.ready(st) ? st.model : null; for (const [b, i] of B) { b.classList.toggle('on', i === id); b.setAttribute('aria-pressed', String(i === id)); } }; marks();
      if (L.length) mrow.append(el('button', { class: 'qk-chip', title: 'Apagar modelos', onclick: () => { this._tmEdit = !this._tmEdit; this.buildPanel(); } }, this._tmEdit ? 'Pronto' : iconEl('trash')));
      p.append(mrow);
      if (mdl) { p.append(el('p', { class: 'tp-hint' }, 'O modelo "' + mdl.name + '" sai como foi salvo, na cor do grupo. Para mudar as peças: escolha outro, ou coloque na folha e toque em Peças.')); return; }
      /* contagem: toque muda de 1 em 1; segurar continua */
      const num = (name, k, max) => { const n = el('b', {}, String(T[k])), go = (d) => { const v = clamp(get()[k] + d, 1, max); if (v === get()[k]) return; set({ [k]: v }); n.textContent = String(v); };
        const B = (d, ic, lab) => { let t = 0; const b = el('button', { class: 'sz-pm', 'aria-label': name + ': ' + lab }, iconEl(ic)), end = () => { clearTimeout(t); clearInterval(t); t = 0; }; b.onclick = (ev) => { if (!ev.detail || !b._h) go(d); b._h = 0; };
          b.addEventListener('pointerdown', () => { b._h = 0; end(); t = setTimeout(() => { b._h = 1; t = setInterval(() => (b.isConnected ? go(d) : end()), 110); }, 420); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, end); return b; };
        return el('div', { class: 'tpp-n' }, el('span', {}, name), B(-1, 'minus', 'menos'), n, B(1, 'plus', 'mais')); };
      p.append(el('div', { class: 'tpp-2 tb-num' }, num('Colunas', 'cols', 20), num('Linhas', 'rows', 40)));
      const C = Tables.color(), pc = el('div', { class: 'tb-pcs' });
      for (const [k, nm, tt] of [['tTitle', 'Título', 'Linha de título: uma célula de ponta a ponta em cima'], ['hRow', '1ª linha', 'Linha de cabeçalho: destaca a 1ª linha'], ['hCol', '1ª coluna', 'Coluna de cabeçalho: destaca a 1ª coluna'], ['tFoot', 'Rodapé', 'Linha de rodapé: uma célula de ponta a ponta embaixo'], ['tSide', 'Lateral', 'Coluna única: uma célula de cima a baixo, à esquerda']]) {
        const b = el('button', { class: 'tb-card' + (T[k] ? ' on' : ''), title: tt, 'aria-label': tt, 'aria-pressed': String(!!T[k]), onclick: () => { const v = !get()[k]; set({ [k]: v }); b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); } }, this.tableThumb(Tables.build({ cols: 2, rows: 3, bw: 1, bc: C.bc, [k]: true }), 38, 28), el('span', {}, nm)); pc.append(b);
      }
      p.append(pc, el('p', { class: 'tp-hint' }, 'Toque na folha para colocar, ou arraste para escolher o tamanho.' + (L.length ? '' : ' Para guardar um modelo seu: selecione a tabela, Mais, "Salvar como modelo".')));
      return;
    }
    if (tab === 'a') {
      /* cor numa linha só: a bolinha abre a janela de cor; "Padrão" volta ao automático */
      const row = (label, hintT, c, css, on, reset, o = {}) => { const d = el('button', { class: 'cdot', title: label, 'aria-label': label, style: { background: css } }); d.onclick = () => colorPop(d, c || '#ffffff', on, o.pal || ['#ffffff'].concat(HL_PALETTE, STICKY_COLORS), o.fade ? { fade: o.fade, sug: o.sug } : {});
        return el('div', { class: 'tp-row' }, el('span', { class: 'lab' }, label, el('small', {}, hintT)), c && reset ? el('button', { class: 'tb-rs', onclick: () => { reset(); re(); } }, o.rs || 'Padrão') : null, d); };
      const e = cur(), C = isTool ? Tables.color() : { bc: e.bc, fade: e.fade }, none = 'repeating-linear-gradient(45deg,transparent 0 4px,var(--chline) 4px 6px)';
      const paint = (c) => { if (isTool) { Tables.setColor(c); this.renderOptions(); } else if (Array.isArray(c)) Editor.fadeTo(Fades.lin(c)); else Editor.recolorSel(c); re(); };
      const patch = (fn) => { const x = cur(); if (!x) return; Editor.recReplace(page, x, fn(Tables.up(x))); Editor.opCommit(); };
      p.append(row('Cor da tabela', isTool ? 'A última usada no grupo desta nota' : 'Linhas e títulos', C.bc, C.fade ? Fades.css({ c: C.fade.c }) : C.bc, paint, null, { pal: Tables.ideas(), sug: Tables.SUG, fade: { cur: () => (isTool ? Tables.color().fade : (cur() || {}).fade) || null, pick: (f) => paint(f ? f.c : C.bc), o: { dirs: false, close: true } } }),
        row('Fundo das células', T.fill ? 'Cor escolhida' : 'Sem cor', T.fill, T.fill || none, (c) => { set({ fill: c }); re(); }, () => set({ fill: null }), { rs: 'Sem cor' }));
      if (isTool) p.append(row('Fundo do título', T.tColor ? 'Cor escolhida' : 'Tom da cor da tabela', T.tColor, T.tColor || Tables.tone(T.bc, 0.3), (c) => { set({ tColor: c }); re(); }, () => set({ tColor: null })),
        row('Fundo dos cabeçalhos', T.hColor ? 'Cor escolhida' : 'Também rodapé e lateral', T.hColor, T.hColor || Tables.tone(T.bc, 0.18), (c) => { set({ hColor: c }); re(); }, () => set({ hColor: null })));
      else p.append(row('Fundo dos títulos', e.tc ? 'Cor escolhida' : 'Tom da cor da tabela', e.tc, e.tc || Tables.tone(e.bc, 0.18), (c) => { patch((x) => ({ ...x, tc: c })); re(); }, () => patch((x) => ({ ...x, tc: null }))));
      p.append(...this.sliderRows('Largura da borda', T.bw, 0.5, 10, 0.5, (v) => fmtW(v), (v) => set({ bw: v }))); return;
    }
    /* Escrita (v2.6: guia só na tela, não sai no PDF nem na imagem) — vale para todas as tabelas */
    const G = Tables.guide(), gs = (k, v) => { S.tableGuide = { ...(S.tableGuide || {}), [k]: v }; this.save(); if (Editor.note) { Editor.resetTiles(); Editor.requestRender(); } draw(); };
    p.append(this.switchRow('Cresce com a escrita', 'Perto do fim da guia a coluna alarga; na borda da folha, abre outra guia embaixo', S.tableGrow !== false, (v) => { S.tableGrow = v; this.save(); }), this.switchRow('Guia de escrita', 'Linha fina em cada célula; não sai no PDF', G.on, (v) => { gs('on', v); re(); }));
    if (G.on) p.append(...this.sliderRows('Altura da guia', Math.round(G.pos * 100), 40, 90, 1, (v) => v + '%', (v) => gs('pos', v / 100)), ...this.sliderRows('Opacidade da guia', Math.round(G.op * 100), 5, 70, 1, (v) => v + '%', (v) => gs('op', v / 100)));
    p.append(el('p', { class: 'tp-hint' }, 'Vale para todas as tabelas.'));
  },
  sliderRows(label, val, min, max, step, fmt, on, plusMinus = true) {
    const v = el('div', { class: 'tp-val' }, fmt(val));
    const r = el('input', { type: 'range', min, max, step, value: val });
    const set = (x) => { x = clamp(Math.round(x / step) * step, min, max); x = Math.round(x * 100) / 100; r.value = x; v.textContent = fmt(x); on(x); };
    r.addEventListener('input', () => set(+r.value));
    const row = el('div', { class: 'tp-row', style: { borderBottom: '0', minHeight: '44px' } }, el('span', { class: 'lab' }, label), v);
    const s = el('div', { class: 'tp-slider' });
    if (plusMinus) { const m = el('button', { class: 'cbtn', title: '−' + fmtW(step), onclick: () => set(+r.value - step) }); m.innerHTML = icon('minus'); s.append(m); }
    s.append(r);
    if (plusMinus) { const pl = el('button', { class: 'cbtn', title: '+' + fmtW(step), onclick: () => set(+r.value + step) }); pl.innerHTML = icon('plus'); s.append(pl); }
    return [el('div', { style: { borderBottom: '1px solid var(--chline)' } }, row, s)];
  },
  switchRow(label, hint, val, on) {
    const i = el('input', { type: 'checkbox' }); i.checked = !!val; i.addEventListener('change', () => on(i.checked));
    return el('label', { class: 'tp-row', style: { cursor: 'pointer' } }, el('span', { class: 'lab' }, label, hint ? el('small', {}, hint) : null), el('span', { class: 'switch' }, i, el('span')));
  },
  colorSection(label, cur, on, palette, withAdd, tool) {
    const box = el('div', {});
    const head = el('div', { class: 'tp-sec' }, label, el('span', { class: 'sp' }));
    if (withAdd) {
      const add = el('button', { class: 'cbtn', title: 'Salvar a cor atual nas predefinições', style: { width: '34px', height: '34px' }, onclick: () => { const c = Store.settings.tools[tool].color; if (this.addColorTo(tool, c)) { this.save(); this.renderOptions(); toast(Store.settings.colorAllGroups && tool !== 'text' ? 'Cor salva em todos os grupos' : 'Cor salva nas predefinições', 1200); } } });
      add.innerHTML = icon('plus'); head.append(add);
    }
    const gc = this.groupColors().filter((c) => !palette.some((x) => x.toLowerCase() === c));
    if (gc.length && tool !== 'pen' && tool !== 'highlighter') { const gr = el('div', { class: 'tp-colors' }); for (const c of gc) gr.append(el('button', { class: 'cdot' + (c === (cur || '').toLowerCase() ? ' sel' : ''), style: { background: c }, title: 'Cor do grupo atual', onclick: () => on(c) })); box.append(el('div', { class: 'lbl-sm', style: { margin: '2px 0 4px', opacity: '.7' } }, 'Grupo atual'), gr); }
    const row = el('div', { class: 'tp-colors' });
    for (const c of palette) row.append(el('button', { class: 'cdot' + (c.toLowerCase() === (cur || '').toLowerCase() ? ' sel' : ''), style: { background: c }, onclick: () => on(c) }));
    const wheel = el('button', { class: 'cdot wheel', title: 'Mais cores: espectro, roda, conta-gotas e opacidade', onclick: () => colorPop(wheel, cur, on, palette, { alpha: !!tool && tool !== 'highlighter' && tool !== 'sticky', tool, fade: this.toolFade(tool) }) });
    row.append(wheel);
    box.prepend(head); box.append(row); return box;
  },
  drawPreview(cv, t) {
    const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; if (!r.width) return;
    cv.width = r.width * d; cv.height = r.height * d; const c = cv.getContext('2d'); c.scale(d, d);
    const st = Store.settings.tools[t], pts = [];
    for (let i = 0; i <= 60; i++) { const u = i / 60; const x = 30 + u * (r.width - 60), y = r.height / 2 - Math.sin(u * Math.PI * 1.6) * 22; pts.push(x, y, t === 'pen' ? mapPressure(0.15 + 0.75 * Math.sin(u * Math.PI)) : 0.5); }
    if (t === 'pen' && st.dash && st.dash !== 'solid') { c.strokeStyle = st.color; c.lineWidth = st.width; c.lineCap = 'round'; c.setLineDash(dashPattern(st.dash, st.width)); c.stroke(buildPolyPath(pts)); }
    else if (t === 'pen') drawElement(c, { type: 'stroke', tool: 'pen', pen: st.type || 'ball', nib: st.nib, color: st.color, width: st.width, pts });
    else { c.globalAlpha = st.opacity ?? 0.4; c.strokeStyle = st.color; c.lineWidth = st.width; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(buildPolyPath(pts)); }
  },
  applyTextStyle(patch) {
    if (patch.fade) return Editor.textEl ? Editor.txFade(patch.fade) : Editor.sel ? Editor.fadeTo(patch.fade) : undefined; /* v2.43.0 */
    if (Editor.textEl) { // editando: cor e negrito vão para o trecho selecionado; tamanho e fonte padrão para a caixa
      const s = getSelection(), has = Editor._rtRange && !Editor._rtRange.collapsed;
      if (patch.color && has) Editor.textCmd('foreColor', patch.color);
      else if (patch.color) Editor.setBoxStyle({ color: patch.color });
      if (patch.bold !== undefined) Editor.textCmd('bold');
      if (patch.size) Editor.setBoxStyle({ size: patch.size });
      if (patch.font) Editor.setBoxStyle({ font: patch.font });
      void s;
    } else if (Editor.sel) Editor.txSel(patch); /* caixas selecionadas: vale para o texto todo (textbox.js) */
  },
  /* v1.7: cores do post-it na barra da esquerda — lista própria (st.colors), com "+" para adicionar, segurar para remover e arrastar para reordenar */
  stickyList() { const st = Store.settings.tools.sticky; if (!Array.isArray(st.colors) || !st.colors.length) st.colors = STICKY_COLORS.slice(); return st.colors; },
  stickyAdd(c) { const list = this.stickyList(); if (!list.some((x) => x.toLowerCase() === c.toLowerCase())) list.push(c); },
  stickyDots(sr) {
    const st = Store.settings.tools.sticky, list = this.stickyList(), box = el('div', { class: 'scol' });
    list.forEach((c, i) => {
      const d = el('button', { class: 'cdot' + (String(st.bg).toLowerCase() === c.toLowerCase() ? ' sel' : ''), style: { background: c, borderRadius: '8px' }, title: 'Cor do post-it. Arraste para reordenar' }); d.dataset.i = i;
      if (this.editMode) d.append(el('span', { class: 'xbadge', onclick: (e) => { e.stopPropagation(); if (list.length > 1) list.splice(i, 1); this.save(); this.renderOptions(); } }, '×'));
      box.append(d);
    });
    makeSortable(box, '.cdot', list, () => { this.save(); this.renderOptions(); }, {
      tap: (i) => { if (this.editMode) return; st.bg = list[i]; this.save(); this.applyStickyBg(list[i]); box.querySelectorAll('.cdot').forEach((x) => x.classList.toggle('sel', +x.dataset.i === i)); if (this.panelOpen) this.buildPanel(); },
      long: () => { this.editMode = !this.editMode; this.renderOptions(); if (this.editMode) hint('editx', 'Toque no × para remover', 1500); },
    });
    const add = el('button', { class: 'cbtn addb', title: 'Adicionar cor de post-it' }); add.innerHTML = icon('plus');
    add.onclick = () => colorPop(add, st.bg, (c) => { this.stickyAdd(c); st.bg = c; this.save(); this.applyStickyBg(c); this.refresh(); }, STICKY_COLORS.concat(HL_PALETTE, PALETTE.slice(4, 16)));
    box.append(add, this.editBtn('cores')); sr.append(box);
  },
  applyStickyBg(c) {
    if (Editor.textEl && Editor.textCtx.el.sticky) { Editor.textCtx.el = { ...Editor.textCtx.el, bg: c }; Editor.requestRender(); }
    else if (Editor.sel) { const page = Editor.pageById(Editor.sel.pageId); for (const e of Editor.selElements()) if (e.sticky) Editor.recReplace(page, e, { ...e, bg: c }); Editor.opCommit(); }
  },

  /* ---------- barra da seleção ---------- */
  buildSelBar() {
    const bar = $('#selBar'); bar.innerHTML = ''; bar.classList.remove('named');
    const B = (ic, title, fn) => { const b = el('button', { class: 'icon-btn', title, onclick: fn }); b.innerHTML = icon(ic); bar.append(b); return b; };
    const te = Editor.tableCells(), ts = te ? Editor.tselFit(Tables.up(te)) : Editor.tsel; /* v2.7.1 */
    if (te && ts && ts.id === te.id) return this.buildCellBar(bar, B, te, ts);
    if (Editor.selLocked()) { // bloqueados: só desbloquear ou copiar
      B('unlock', 'Desbloquear', () => Editor.lockSel(false));
      B('copy', 'Copiar', () => Editor.copySel());
      return;
    }
    { const E = Editor.selElements(); if (!Editor.readOnly && !(E.length === 1 && E[0].type === 'table')) Editor.moveBtn(B('move', 'Mover pela grade: puxe para o lado que quiser. Um toque mostra as setinhas e as alças de esticar')); } /* v2.104.0 */
    if (Editor.sel && Editor.sel === Topics._sel) B('topicsFix', 'Arrumar tópicos desta folha', () => Topics.tidy()); /* v2.104.0 */
    { const E = Editor.selElements(), T = E.length === 1 && E[0].type === 'table' ? E[0] : null; if (T) return this.buildTableBar(bar, T); } /* v2.58 */
    { const E = Editor.selElements(); if (E.length === 1 && E[0].type === 'text' && !E[0].folded && !E[0].tw) { /* v2.42.0: tamanho da letra sem abrir o teclado */
      const now = () => (Editor.selElements()[0] || E[0]).size, num = el('span', { class: 'sb-num', 'aria-live': 'polite' }, fmtW(now())), step = (d) => { Editor.txSel({ size: clamp(Math.round((now() + d) * 2) / 2, TX_MIN, TX_MAX) }); num.textContent = fmtW(now()); };
      B('minus', 'Diminuir a letra', () => step(-1)); bar.append(num); B('plus', 'Aumentar a letra', () => step(1)); bar.append(el('span', { class: 'tb-sep' })); } }
    const allSticky = Editor.selElements().length && Editor.selElements().every((e) => e.type === 'text' && e.sticky); /* v1.7: só post-its → o botão muda a cor do papel */
    if (allSticky) { const sb = B('palette', 'Cor do post-it', () => colorPop(sb, Editor.selElements()[0].bg || '#fde68a', (c) => { this.stickyAdd(c); this.save(); this.applyStickyBg(c); this.refresh(); }, this.stickyList().concat(STICKY_COLORS.filter((x) => !this.stickyList().includes(x)), HL_PALETTE, PALETTE.slice(4, 16)))); 
      const one = Editor.selElements(); if (one.length === 1) { const sk = one[0], pg = Editor.pageById(Editor.sel.pageId), S = Store.settings; /* v1.8 */
        B(sk.folded ? 'full' : 'unfull', sk.folded ? 'Abrir o post-it' : 'Recolher o post-it (vira um símbolo; toque nele para abrir)', () => { const cur = pg.elements.find((x) => x.id === sk.id); if (sk.folded) Editor.unfoldSticky(pg, cur); else Editor.foldSticky(pg, cur); });
        if (!sk.folded) { const ib = B('fit', S.stickyInkScale ? 'Ao redimensionar: papel e escrita (toque para só o papel)' : 'Ao redimensionar: só o papel (toque para papel e escrita)', () => { S.stickyInkScale = !S.stickyInkScale; Store.saveSettings(); this.buildSelBar(); toast(S.stickyInkScale ? 'Redimensionar: o papel e a escrita mudam juntos' : 'Redimensionar: só o papel muda', 1800); }); if (S.stickyInkScale) ib.classList.add('tcell-on'); }
      }
    }
    else {
      const cb = B('palette', 'Mudar cor', () => colorPop(cb, ((e0) => (e0.bucket ? rgbaToHex({ ...hexToRgba(e0.fill), a: e0.fillA ?? 1 }) : e0.type === 'table' ? e0.bc : e0.color))(Editor.selElements()[0] || {}) || '#000000', /* v2.26.1: área da lata de tinta mostra a cor do preenchimento (v2.39.0: com a opacidade dela) */ (c, a) => Editor.recolorSel(c, a), PALETTE, { alpha: true, fade: Fades.selOpts() }));
      if (Editor.selElements().some((e) => e.type === 'shape' && !e.bucket /* v2.39.0: tinta do balde muda só pelo botão de cor */ && !['line', 'arrow', 'path'].includes(e.kind) && !(e.kind === 'poly' && !e.closed))) { const fb2 = B('shapeFill', 'Preenchimento (cor e opacidade)', () => this.fillPop(fb2)); } /* v1.84 */
    }
    if (Editor.selElements().some((e) => (e.type === 'stroke' || e.type === 'shape') && !e.lock)) { const wb = B('line', 'Espessura e tipo de linha', () => this.selWidthPop(wb)); }
    { const one = Editor.selElements(); if (one.length === 1 && one[0].type === 'shape') { const vb = B('nodes', 'Editar pontos: vértices, arestas e curvas (a espessura não muda)', () => Editor.toggleVEdit()); if (Editor.vEdit) vb.classList.add('vedit-on'); } }
    if (Editor.selElements().some((e) => !e.lock && mirrorable(e)) || Editor.selElements().filter((e) => e.type === 'shape').length > 1) { const mb = B('mirror', 'Espelhar', () => this.mirrorPop(mb)); } /* v2.56 */
    if (Editor.selElements().some((e) => (e.type === 'text' && !e.sticky) || e.type === 'image')) { const fb = B('frame', 'Moldura (borda e cantos arredondados)', () => this.framePop(fb)); }
    Pecas.bar(B); /* v2.105.0: peças de um recorte */
    B('copy', 'Copiar', () => Editor.copySel());
    B('cut', 'Recortar', () => Editor.cutSel());
    B('dup', 'Duplicar', () => Editor.duplicateSel());
    B('front', 'Trazer para frente', () => Editor.orderSel(true));
    B('toBack', 'Enviar para trás', () => Editor.orderSel(false)); /* v1.76 */
    B('lock', 'Bloquear (não move, não apaga e o laço comum ignora)', () => Editor.lockSel(true));
    { const ge = Editor.selElements(), old = (e) => !!(Editor.qkOld && Editor.qkOld(e)), gs = new Set(ge.map((e) => e.grp || (old(e) ? 'q' + e.qg : ''))); /* v1.55.0 */
      if (ge.length > 1 && (gs.size > 1 || gs.has(''))) B('group', 'Agrupar (tocar num item seleciona o grupo inteiro)', () => Editor.groupSel(true));
      if (ge.some((e) => e.grp || old(e))) B('ungroup', 'Desagrupar', () => Editor.groupSel(false)); }
    const one = Editor.selElements(); 
    if (one.length === 1 && ['stroke', 'shape', 'text'].includes(one[0].type)) B('eyedrop', 'Conta-gotas: usar este estilo na ferramenta', () => Editor.pickStyle());
    if (one.length === 1 && one[0].type === 'text' && !one[0].folded) B('text', 'Formatar o texto (toque no texto para digitar)', () => { const e = one[0], pg = Editor.pageById(Editor.sel.pageId); Editor.sel = null; Editor.openTextEditor(pg, e, false, true); });
    const els = Editor.selElements();
    if (els.length === 1 && els[0].type === 'image') B('crop', 'Recortar imagem', () => Editor.cropSel());
    if (Editor.selElements().some((e) => e.type === 'stroke' && e.tool === 'pen')) {
      B('ocr', 'Reconhecer texto (copiar ou converter)', () => recognizeSelection());
      B('align', 'Alinhar a escrita na horizontal', () => straightenSelection());
    }
    const d = B('trash', 'Excluir', () => Editor.deleteSel()); d.style.color = 'var(--danger)';
  },

  /* v1.84: preenchimento das formas selecionadas — sem/cor (grupo, paleta, personalizada) + opacidade; a cor do contorno fica no botão de cor */
  fillPop(anchor) {
    const box = el('div', { class: 'sw-pop fr-pop' }), cur = () => Editor.selElements().find((e) => e.type === 'shape' && !e.bucket && e.fill) || null;
    const slow = debounce((v) => { const f = cur(); if (f) Editor.fillSel({ fill: f.fill, fillA: v / 100 }); }, 300); /* um passo no desfazer por ajuste, não por pixel */
    const render = () => {
      const f = cur(), fc = ((f && f.fill) || '').toLowerCase(), a = f ? Math.round((f.fillA ?? 1) * 100) : 100, fa = f ? f.fillA : Store.settings.tools.shape.fillA; box.innerHTML = '';
      const cols = [...new Set([...this.groupColors(), ...PALETTE, ...HL_PALETTE].map((c) => c.toLowerCase()))].slice(0, 28);
      const custom = el('button', { class: 'fr-c fr-more', title: 'Outra cor' }); custom.onclick = () => colorPop(custom, fc || '#7c3aed', (c) => { Editor.fillSel({ fill: c, fillA: fa }); render(); }, PALETTE);
      const sw = el('div', { class: 'fr-colors' }, el('button', { class: 'fr-c fr-none' + (!f ? ' on' : ''), title: 'Sem preenchimento', onclick: () => { Editor.fillSel({ fill: null }); render(); } }),
        ...cols.map((c) => el('button', { class: 'fr-c' + (c === fc ? ' on' : ''), style: { background: c }, title: c, onclick: () => { Editor.fillSel({ fill: c, fillA: fa }); render(); } })), custom);
      box.append(el('div', { class: 'sw-head' }, el('span', {}, 'Preenchimento')), sw);
      if (f) box.append(...this.sliderRows('Opacidade do preenchimento', a, 10, 100, 5, (v) => v + '%', (v) => slow(v), false));
      box.append(el('small', { class: 'tm-hint' }, 'A cor do contorno muda no botão de cor da barra.'));
    };
    render(); openPop(anchor, box);
  },
  /* laço: mudar a espessura dos traços e formas selecionados */
  /* v0.27: moldura das caixas de texto e imagens selecionadas */
  framePop(anchor) {
    const els = Editor.selElements().filter((e) => ((e.type === 'text' && !e.sticky) || e.type === 'image') && !e.lock); if (!els.length) return;
    const S = Store.settings, hasText = els.some((e) => e.type === 'text');
    const cur = () => (Editor.selElements().find((e) => e.frame) || {}).frame || null;
    const base = () => cur() || { color: '#334155', w: 1.5, r: 8, pad: 8, ...(S.frameLast || {}) };
    const set = (patch) => { const f = patch === null ? null : { ...base(), ...patch }; if (f) S.frameLast = { ...f }; Store.saveSettings(); Editor.frameSel(() => (f ? { ...f } : null)); render(); };
    const box = el('div', { class: 'sw-pop fr-pop' });
    const render = () => {
      const f = cur(); box.innerHTML = '';
      box.append(el('div', { class: 'sw-head' }, el('span', {}, `Moldura de ${els.length} ${els.length === 1 ? 'item' : 'itens'}`)),
        UI.seg([['off', 'Sem moldura'], ['on', 'Com moldura']], f ? 'on' : 'off', (v) => set(v === 'on' ? {} : null)));
      if (!f) return;
      const cols = [...new Set([...this.groupColors(), ...PALETTE.map((c) => c.toLowerCase())])], fc = (f.color || '').toLowerCase();
      const custom = el('button', { class: 'fr-c fr-more', title: 'Cor personalizada (espectro, roda, código, conta-gotas)', onclick: () => colorPop(custom, f.color, (c) => set({ color: c, fade: undefined }), PALETTE, { fade: { cur: () => (cur() || {}).fade || null, pick: (x) => set({ fade: x || undefined }) } }) });
      const sw = el('div', { class: 'fr-colors' }, ...cols.map((c) => el('button', { class: 'fr-c' + (!f.fade && fc === c ? ' on' : ''), style: { background: c }, title: c, onclick: () => set({ color: c, fade: undefined }) })), custom);
      if (f.fade) sw.insertBefore(el('button', { class: 'fr-c on', style: { background: Fades.css(f.fade) }, title: 'Degradê: toque para mudar', onclick: () => custom.click() }), custom); /* v2.57: degradê só pela janela de cor */
      if (fc && !f.fade && !cols.includes(fc)) sw.insertBefore(el('button', { class: 'fr-c on', style: { background: f.color }, title: f.color }), custom);
      const rng = (label, k, mn, mx, st, fmt) => { const v = el('b', {}, fmt(f[k] ?? 0)), r = el('input', { type: 'range', min: mn, max: mx, step: st, value: f[k] ?? 0 }); r.addEventListener('input', () => (v.textContent = fmt(+r.value))); r.addEventListener('change', () => set({ [k]: +r.value })); return el('div', { class: 'fr-row' }, el('div', { class: 'sw-head' }, el('span', {}, label), v), r); };
      box.append(sw, UI.seg([['solid', 'Contínua'], ['dash', 'Tracejada'], ['dot', 'Pontilhada']], f.dash || 'solid', (v) => set({ dash: v })),
        rng('Espessura', 'w', 0.5, 8, 0.5, (x) => String(x).replace('.', ',')), rng('Cantos arredondados', 'r', 0, 40, 1, (x) => (x ? x : 'retos')));
      if (hasText) box.append(rng('Espaço entre o texto e a moldura', 'pad', 0, 30, 1, (x) => x));
    };
    render(); openPop(anchor, box);
  },
  /* v2.56.0: espelhar — dois botões que ficam abertos (dá para virar dos dois jeitos em seguida) */
  mirrorPop(anchor) {
    const O = (ic, t, v) => el('button', { class: 'mr-b td-p', onclick: () => { if (Editor.sel) Editor.mirrorSel(v); else closePop(); } }, iconEl(ic), el('span', {}, t));
    const bar = $('#selBar').getBoundingClientRect(), p = openPop(anchor, el('div', { class: 'pu mr-pop' }, O('mirror', 'Lados', false), O('mirrorV', 'Cima e baixo', true))), y = bar.top - p.offsetHeight - 8; if (y >= 8) p.style.top = y + 'px'; /* em cima da barra: não cobre a forma enquanto ela vira */
  },
  selWidthPop(anchor) {
    const els = Editor.selElements().filter((e) => (e.type === 'stroke' || e.type === 'shape') && !e.lock); if (!els.length) return;
    const onlyHl = els.every((e) => e.tool === 'highlighter'), [mn, mx, step] = WIDTH_RANGE[onlyHl ? 'highlighter' : 'pen'];
    const cur = els[0].width, presets = [...new Set(this.widthList(onlyHl ? 'highlighter' : 'pen'))].slice(0, 14); /* v0.22: as mesmas espessuras da barra da caneta (grupo atual) */
    const val = el('b', { class: 'tp-val' }, fmtW(cur) + (onlyHl ? '' : ' mm'));
    const set = (v) => { v = clamp(Math.round(v / step) * step, mn, mx); Editor.widthSel(() => v); val.textContent = fmtW(v); r.value = v; };
    const chips = el('div', { class: 'sw-chips' }, ...presets.map((w) => el('button', { class: 'sw-chip', title: fmtW(w), onclick: () => set(w) }, el('i', { style: { height: Math.max(1, Math.min(14, w * (onlyHl ? 0.4 : 1.6))) + 'px' } }), el('span', {}, fmtW(w)))));
    const r = el('input', { type: 'range', min: mn, max: mx, step, value: cur }); r.addEventListener('change', () => set(+r.value)); r.addEventListener('input', () => (val.textContent = fmtW(+r.value)));
    const scale = (k) => Editor.widthSel((w) => clamp(Math.round((w * k) / step) * step, mn, mx));
    const nudge = (d) => { let first = null; Editor.widthSel((w) => { const v = clamp(Math.round((w + d) * 10) / 10, mn, mx); if (first == null) first = v; return v; }); if (first != null) { val.textContent = fmtW(first) + (onlyHl ? '' : ' mm'); r.value = first; } }; /* v0.23: ±0,1 */
    const box = el('div', { class: 'sw-pop' },
      el('div', { class: 'sw-head' }, el('span', {}, `Espessura de ${els.length} ${els.length === 1 ? 'item' : 'itens'}`), val),
      chips, r,
      el('div', { class: 'sw-row' }, el('button', { class: 'btn', title: 'Todos os itens 0,1 mais finos', onclick: () => nudge(-0.1) }, '− 0,1'), el('button', { class: 'btn', title: 'Todos os itens 0,1 mais grossos', onclick: () => nudge(0.1) }, '+ 0,1')),
      el('div', { class: 'sw-row' }, el('button', { class: 'btn', onclick: () => scale(1 / 1.25) }, 'Mais fino'), el('button', { class: 'btn', onclick: () => scale(1.25) }, 'Mais grosso')),
      el('p', { class: 'sw-hint' }, '"Mais fino/grosso" mantém a diferença entre traços de espessuras diferentes.'));
    /* v0.34.2: tipo de linha (pontilhada, tracejada…) para traços da caneta e formas */
    const dashable = els.filter((e) => (e.type === 'stroke' && e.tool === 'pen') || e.type === 'shape');
    if (dashable.length) {
      const curD = dashable.every((e) => (e.dash || 'solid') === (dashable[0].dash || 'solid')) ? dashable[0].dash || 'solid' : null;
      const row = el('div', { class: 'sw-dashes' });
      for (const [k, n] of LINE_TYPES) { const b = el('button', { class: 'sw-dash' + (curD === k ? ' on' : ''), title: n, onclick: () => { Editor.dashSel(k); [...row.children].forEach((x) => x.classList.toggle('on', x === b)); } }); b.innerHTML = lineTypeSvg(k, 30); row.append(b); }
      box.insertBefore(el('div', { class: 'sw-head sw-sub' }, el('span', {}, 'Tipo de linha')), box.lastChild); box.insertBefore(row, box.lastChild);
    }
    openPop(anchor, box);
  },
  penTypePop(anchor) {
    const st = Store.settings.tools.pen, box = el('div', { class: 'pen-types pop-list' });
    for (const [k, n, d] of PEN_TYPES) box.append(el('button', { class: (st.type || 'ball') === k ? 'on' : '', onclick: () => { st.type = k; this.save(); closePop(); this.refresh(); } }, penSample(k, 74, 30, { nib: st.nib, color: st.color }), el('span', {}, el('b', {}, n), el('small', {}, d))));
    openPop(anchor, box);
  },
  /* resultado do print do laço (v1.11.1: abre na hora com a prévia; botões esperam o print nítido; "Descartar" tira da biblioteca) */
  shotPop(pv, job) {
    const prev = el('img', { src: pv.toDataURL('image/png'), style: { maxWidth: '300px', maxHeight: '220px', borderRadius: '10px', border: '1px solid var(--line)', display: 'block', background: '#fff' } });
    pv.width = pv.height = 1;
    const name = () => safeName((Editor.note && Editor.note.title) || 'print') + ' — print.png';
    const btn = (ic, label, fn, cls = '') => { const b = el('button', { class: 'btn ' + cls, onclick: fn }); b.innerHTML = icon(ic); b.append(label); return b; };
    const title = el('div', { style: { fontWeight: 600 } }, 'Preparando o print…');
    const hint = el('div', { class: 'lbl-sm' }, 'Já pode escolher: o print fica pronto em instantes.');
    const got = async () => { const r = await job.p.catch(() => null); if (!r) toast('Não deu para gerar o print'); return r; };
    const dl = btn('download', 'Baixar PNG', async () => { const r = await got(); if (r) downloadBlob(r.blob, name()); });
    const paste = btn('paste', 'Colar aqui', async () => { closePop(); const r = await got(); if (!r) return; Store.settings.tools.lasso.mode = 'free'; UI.setTool('lasso', true); Editor.pasteElements([r.img]); });
    const discard = btn('trash', 'Descartar', async () => {
      closePop(); job.cancel = true; const r = await job.p.catch(() => null);
      if (r) { await Clips.remove(r.cid); await Store.dropBlob(r.blobId); if (Editor.lastShot && Editor.lastShot.img === r.img) Editor.lastShot = null; if (Editor._shotClip && Editor.clip === Editor._shotClip) { Editor.clip = Editor._shotPrev || null; Editor._shotClip = null; UI.renderOptions(); } if (UI.clipsOpen) UI.buildPanel(); }
      
    }, 'ghost danger');
    const box = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'stretch' } }, title, hint, prev,
      el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, dl, paste, discard, btn('check', 'OK', () => closePop(), 'primary')));
    job.p.then((r) => { if (r) { title.textContent = 'Print salvo na biblioteca'; hint.textContent = 'Abra a biblioteca na barra lateral (em qualquer nota) para colar.'; } }).catch(() => {});
    const r = { left: innerWidth / 2, right: innerWidth / 2, width: 0, top: innerHeight / 2 - 170, bottom: innerHeight / 2 - 170, height: 0 };
    openPop({ getBoundingClientRect: () => r }, box);
  },

  buildCellBar(bar, B, e0, t) {
    const e = Tables.up(e0), I = Tables.info(e);
    const nCells = (t.r2 - t.r1 + 1) * (t.c2 - t.c1 + 1), fullRows = t.c1 === 0 && t.c2 === e.cols - 1, fullCols = t.r1 === 0 && t.r2 === e.rows - 1;
    const origins = () => { const S = new Set(); for (let r = t.r1; r <= t.r2; r++) for (let c = t.c1; c <= t.c2; c++) S.add(I.own[r][c]); return [...S]; };
    /* v2.6: título/cor/removida ficam em e.cells (célula de origem) */
    const setCells = (fn) => Editor.tableOp((x) => { const cs = { ...(x.cells || {}) }; for (const k of origins()) { const v = fn({ ...(cs[k] || {}) }); if (v && Object.keys(v).length) cs[k] = v; else delete cs[k]; } return { n: { ...x, cells: cs } }; });
    const O = origins(), allT = O.every((k) => I.cells[k] && I.cells[k].t), anyGone = O.some((k) => I.gone.has(k));
    /* v2.58.0 (pedido dele: "confuso de entender o que é o que"): poucos botões, todos com nome; o que é de linha, de coluna e o resto ficam em menus */
    const N = this.namedBar(bar), R = t.r2 > t.r1, K = t.c2 > t.c1, cols = ['#ede4fd', '#dbeafe', '#dcfce7', '#fef9c3', '#fee2e2', '#ffedd5', '#f3f4f6', '#ffffff'].concat(HL_PALETTE, PALETTE.slice(4, 16));
    const fb = N('fillCell', 'Cor', 'Cor das células', () => colorPop(fb, (I.cells[O[0]] || {}).f || '#ede4fd', (c) => setCells((v) => ({ ...v, f: c })), cols));
    { const tb = N('cellTitle', 'Título', allT ? 'Tirar o título destas células' : 'Célula de título (fundo e borda de baixo mais forte)', () => setCells((v) => { if (allT) delete v.t; else v.t = 1; return v; })); if (allT) tb.classList.add('tcell-on'); }
    const lb = N('cellLines', 'Escritas', 'Quantas linhas de escrita cabem em cada célula', () => this.cellLinesPop(lb));
    this.tableAlignCtl(N, 'Alinhar a escrita destas células', { r1: t.r1, r2: t.r2, c1: t.c1, c2: t.c2 }); /* v2.66: sempre direto na barra, a um toque (pedido dele) */
    if (nCells > 1) N('merge', 'Juntar', 'Juntar as células escolhidas numa só', () => Editor.tableOp((e) => { const M = (e.merges || []).filter((m) => !(m.r >= t.r1 && m.r + m.rs - 1 <= t.r2 && m.c >= t.c1 && m.c + m.cs - 1 <= t.c2)); M.push({ r: t.r1, c: t.c1, rs: t.r2 - t.r1 + 1, cs: t.c2 - t.c1 + 1 }); return { n: { ...e, merges: M } }; }));
    if ((e.merges || []).some((m) => m.r <= t.r2 && m.r + m.rs - 1 >= t.r1 && m.c <= t.c2 && m.c + m.cs - 1 >= t.c1)) N('split', 'Separar', 'Separar a célula juntada', () => Editor.tableOp((e) => ({ n: { ...e, merges: (e.merges || []).filter((m) => !(m.r <= t.r2 && m.r + m.rs - 1 >= t.r1 && m.c <= t.c2 && m.c + m.cs - 1 >= t.c1)) } })));
    if (!K && t.mode !== 'row' && t.mode !== 'col' && !anyGone) N('cellCut', 'Dividir', R ? 'Dividir estas células em duas colunas' : 'Dividir a célula em duas colunas', () => Editor.tableOp((x) => Tables.splitCol(Editor.pageById(Editor.sel.pageId), x, t.r1, t.r2, t.c1))); /* v2.103.0 */
    N.sep();
    if (t.mode === 'row' || t.mode === 'col') hint('tdrag', 'Arraste a faixa selecionada para mudar a ' + (t.mode === 'row' ? 'linha' : 'coluna') + ' de lugar (a escrita vai junto)', 2600);
    const S1 = t.mode === 'row' || t.mode === 'col' ? null : Tables.flank(e, t.c1, t.c2), side = (fn) => Editor.tableOp((x) => fn(Editor.pageById(Editor.sel.pageId), x));
    if (t.mode !== 'col') { const rb = N('tRow', R ? 'Linhas' : 'Linha', 'Inserir, duplicar ou excluir linha', () => menu(rb, [
      { label: 'Inserir acima', icon: 'rowAbove', run: () => Editor.tableOp((e) => ({ ...Tables.insertRows(e, t.r1), tsel: { r1: t.r1 + 1, r2: t.r2 + 1 } })) },
      { label: 'Inserir abaixo', icon: 'rowBelow', run: () => Editor.tableOp((e) => Tables.insertRows(e, t.r2 + 1)) },
      { label: 'Duplicar, sem a escrita', icon: 'dup', run: () => Editor.tableOp((x) => Tables.dupRows(x, t.r1, t.r2)) },
      ...(S1 ? ['-', { label: 'Só deste lado: acima', icon: 'sideAbove', run: () => side((g, x) => { const o = Tables.insertSide(g, x, t.r1, S1); return o.err ? o : { ...o, tsel: { r1: t.r1 + 1, r2: t.r2 + 1 } }; }) },
        { label: 'Só deste lado: abaixo', icon: 'sideBelow', run: () => side((g, x) => Tables.insertSide(g, x, t.r2 + 1, S1)) },
        ...(t.r2 < e.rows - 1 ? [{ label: 'Só deste lado: excluir', icon: 'sideDel', danger: true, run: () => side((g, x) => Tables.deleteSide(g, x, t.r1, t.r2, S1)) }] : [])] : []), /* v2.77 */
      ...(!fullCols || t.mode === 'row' ? ['-', { label: R ? `Excluir as ${t.r2 - t.r1 + 1} linhas` : 'Excluir a linha', icon: 'trash', danger: true, run: () => Editor.tableOp((e) => { const r = Tables.deleteRows(e, t.r1, t.r2); return r && { ...r, keepSel: false }; }) }] : [])])); } /* v2.66: com a coluna escolhida, só o menu dela (e o mesmo com a linha) */
    if (t.mode !== 'row') { const kb = N('tCol', K ? 'Colunas' : 'Coluna', 'Inserir, duplicar ou excluir coluna', () => menu(kb, [
      { label: 'Inserir à esquerda', icon: 'colLeft', run: () => Editor.tableLeft((e) => Tables.insertCols(e, t.c1), { c1: t.c1 + 1, c2: t.c2 + 1 }) },
      { label: 'Inserir à direita', icon: 'colRight', run: () => Editor.tableOp((e) => Tables.insertCols(e, t.c2 + 1)) },
      { label: 'Duplicar, sem a escrita', icon: 'dup', run: () => Editor.tableOp((x) => Tables.dupCols(x, t.c1, t.c2)) },
      ...(!fullRows || t.mode === 'col' ? ['-', { label: K ? `Excluir as ${t.c2 - t.c1 + 1} colunas` : 'Excluir a coluna', icon: 'trash', danger: true, run: () => Editor.tableOp((e) => { const r = Tables.deleteCols(e, t.c1, t.c2); return r && { ...r, keepSel: false }; }) }] : [])])); }
    N.sep();
    const mb = N('more', 'Mais', 'Mais opções', () => menu(mb, [
      ...(O.some((k) => I.cells[k] && I.cells[k].f) ? [{ label: 'Tirar a cor das células', icon: 'noColor', run: () => setCells((v) => { delete v.f; return v; }) }] : []),
      ...(R || K ? [{ label: 'Deixar do mesmo tamanho', icon: 'distribute', run: () => Editor.tableOp((e) => {
        const { cw, rh } = Tables.dims(e), ncw = cw.slice(), nrh = rh.slice();
        if (R) { const avg = rh.slice(t.r1, t.r2 + 1).reduce((a, b) => a + b, 0) / (t.r2 - t.r1 + 1); for (let r = t.r1; r <= t.r2; r++) nrh[r] = avg; }
        if (K) { const avg = cw.slice(t.c1, t.c2 + 1).reduce((a, b) => a + b, 0) / (t.c2 - t.c1 + 1); for (let c = t.c1; c <= t.c2; c++) ncw[c] = avg; }
        return { n: { ...e, colW: ncw, rowH: nrh } };
      }) }] : []),
      { label: 'Peças da tabela…', icon: 'tParts', run: () => this.tablePartsPop(mb) }, { label: 'Borda, fundo e guia…', icon: 'tableSet', run: () => this.openTableEdit(e.id) }, '-',
      anyGone ? { label: 'Restaurar a célula', icon: 'restore', run: () => setCells((v) => { delete v.x; return v; }) }
        : { label: O.length > 1 ? 'Remover as células (a escrita fica)' : 'Remover a célula (a escrita fica)', icon: 'cellDel', danger: true, run: () => { if (I.blocks.size - I.gone.size - O.length < 1) return toast('A tabela precisa de pelo menos uma célula'); setCells((v) => ({ ...v, x: 1 })); } }]));
    N('check', 'Pronto', 'Concluir seleção de células', () => { Editor.tsel = null; this.buildSelBar(); Editor.requestRender(); });
  },
  /* v2.58.0: barra com o nome embaixo de cada ícone (só nas barras da tabela) */
  namedBar(bar) {
    bar.classList.add('named'); const N = (ic, name, title, fn) => { const b = el('button', { class: 'icon-btn', title, 'aria-label': title, onclick: fn }, iconEl(ic), el('small', {}, name)); bar.append(b); return b; };
    N.sep = () => bar.append(el('span', { class: 'sb-sep' })); return N;
  },
  /* v2.73.0 (escolha de 29/12/2026): tocar = o último lado usado (o ícone mostra qual); segurar, arrastar até o lado e soltar = usa aquele */
  tableAlignCtl(N, title, rng) {
    const now = Store.settings.tableAl || 'c', L = [['l', 'alignL', 'Esquerda'], ['c', 'alignC', 'Centro'], ['r', 'alignR', 'Direita']], b = N('align', 'Alinhar', `${title} ${Editor.SIDES[now]} (segure para escolher o lado)`, null);
    b.firstChild.replaceWith(el('span', { class: 'al-ic', html: tbIcon(L.find((q) => q[0] === now)[1]) })); b.classList.add('al-btn');
    let box = null, B = [], moved = false, r0 = null; const go = (k) => { closePop(); Editor.tableAlignBtn(rng, k); };
    /* de lado escolhe pelo x; vale também com o dedo ainda na altura do botão */
    const at = (x, y) => { if (!moved && r0) moved = x < r0.left - 4 || x > r0.right + 4 || y < r0.top - 4 || y > r0.bottom + 4; if (!moved || !box) return -1; const q = box.getBoundingClientRect(); if (y < Math.min(q.top, r0.top) - 40 || y > Math.max(q.bottom, r0.bottom) + 40 || x < q.left - 40 || x > q.right + 40) return -1; return clamp(Math.floor((x - q.left) / (q.width / 3)), 0, 2); };
    this.holdBtn(b, () => { Editor.tableAlignBtn(rng); hint('talign', 'Segure o Alinhar e arraste para escolher esquerda, centro ou direita', 3200); }, null, {
      open: () => { moved = false; r0 = b.getBoundingClientRect(); B = L.map(([k, ic, n]) => el('button', { class: 'al-o' + (k === now ? ' now' : ''), 'aria-label': n, onclick: () => go(k) }, el('span', { html: tbIcon(ic) }), el('small', {}, n))); box = el('div', { class: 'al-pop' }, ...B); openPop(b, box); },
      move: (x, y) => { const i = at(x, y); B.forEach((o, j) => o.classList.toggle('on', i === j)); if (moved) box.classList.add('mv'); },
      drop: (x, y) => { const i = at(x, y); if (i >= 0) setTimeout(() => go(L[i][0]), 30); else if (moved) closePop(); }, /* soltou sem arrastar: fica aberta para tocar */
    });
  },
  /* tabela inteira selecionada */
  buildTableBar(bar, e) {
    const N = this.namedBar(bar), S = Store.settings;
    const cb = N('palette', 'Cor', 'Cor da tabela (linhas e título)', () => colorPop(cb, e.bc || '#000000', (c, a) => Editor.recolorSel(c, a), Tables.ideas(), { sug: Tables.SUG, alpha: true, fade: Fades.selOpts() }));
    if (!e.rot) { const pb = N('tParts', 'Peças', 'Linhas, colunas, título, cabeçalhos e rodapé', () => this.tablePartsPop(pb)); const lb = N('cellLines', 'Escritas', 'Quantas linhas de escrita em cada célula da tabela', () => this.cellLinesPop(lb)); }
    this.tableAlignCtl(N, 'Alinhar a escrita da tabela toda', null);
    N.sep(); Editor.moveBtn(N('move', 'Mover', 'Mover pela grade: puxe para o lado que quiser. Um toque mostra as setinhas e as alças de esticar')); N('copy', 'Copiar', 'Copiar', () => Editor.copySel()); N('dup', 'Duplicar', 'Duplicar', () => Editor.duplicateSel()); N.sep();
    const mb = N('more', 'Mais', 'Mais opções', () => menu(mb, [
      { label: 'Borda, fundo e guia…', icon: 'tableSet', run: () => this.openTableEdit(e.id) }, { label: 'Salvar como modelo…', icon: 'save', run: async () => { const n = await askText('Nome do modelo', 'Minha tabela'); if (!n) return; Tables.saveModel(e, n); toast('Modelo salvo: está na barra da ferramenta Tabela'); } }, '-',
      { label: 'Recortar', icon: 'cut', run: () => Editor.cutSel() },
      { label: 'Trazer para frente', icon: 'front', run: () => Editor.orderSel(true) }, { label: 'Enviar para trás', icon: 'toBack', run: () => Editor.orderSel(false) }, { label: 'Bloquear', icon: 'lock', run: () => Editor.lockSel(true) },
      { label: S.tableEqual ? 'Alças: manter as proporções' : 'Alças: deixar células iguais', icon: 'distribute', run: () => { S.tableEqual = !S.tableEqual; Store.saveSettings(); Editor.requestRender(); toast(S.tableEqual ? 'Alças de baixo e da direita: deixam todas as células iguais' : 'Alças de baixo e da direita: mantêm as proporções', 2000); } }]));
    N('trash', 'Excluir', 'Excluir', () => Editor.deleteSel()).style.color = 'var(--danger)';
  },
  /* v2.58.0: quantas linhas de escrita em cada célula escolhida; a janelinha fica aberta para experimentar */
  cellLinesPop(anchor) {
    const now = () => { const e = Editor.selTable(), t = Editor.tsel || (e && { r1: 0, c1: 0, r2: e.rows - 1, c2: e.cols - 1 }); if (!e) return 0; const I = Tables.info(Tables.up(e)), n = new Set(); for (let r = t.r1; r <= t.r2; r++) for (let c = t.c1; c <= t.c2; c++) if (Editor.tsel || !(I.cells[I.own[r][c]] || {}).t) n.add(Tables.lnOf(I.cells[I.own[r][c]]).length); return n.size === 1 ? [...n][0] : 0; };
    const row = el('div', { class: 'cl-row' }), draw = () => { const c = now(); row.replaceChildren(...[1, 2, 3, 4].map((n) => el('button', { class: 'cl-b' + (c === n ? ' on' : ''), 'aria-pressed': String(c === n), 'aria-label': n === 1 ? 'Uma linha de escrita' : n + ' linhas de escrita', onclick: () => { Editor.cellLines(n); draw(); } }, el('i', {}, ...Array.from({ length: n }, () => el('u'))), el('span', {}, String(n))))); };
    draw(); openPop(anchor, el('div', { class: 'cl-pop' }, el('b', {}, 'Linhas de escrita por célula'), row, el('small', {}, 'A linha da tabela cresce só se faltar espaço. Em célula alta, basta escrever embaixo do que já está lá: a segunda linha aparece sozinha.')));
  },
  /* v2.66.0 (pedido de 27/12/2026: peças depois da tabela pronta): contagem, coluna à esquerda, linha em cima e as cinco peças; fica aberta para experimentar */
  tablePartsPop(anchor) {
    const box = el('div', { class: 'cl-pop tpp' }), E = Editor, cur = () => E.selTable(), pg = () => E.pageById(E.sel.pageId), M = Math.round;
    const ask = async (has, msg) => !has || confirmBox(msg, 'A escrita que está nela também sai.', 'Tirar', true);
    const step = (k, d) => async () => { const e = cur(); if (!e) return; const c = k === 'c', n = c ? e.cols : e.rows; if (n + d < 1 || n + d > (c ? 20 : 40)) return;
      if (d < 0 && !(await ask(Tables.hasInkAt(pg(), e, k), c ? 'Tirar a última coluna?' : 'Tirar a última linha?'))) return; if (!cur()) return;
      E.tsel = null; E.tableOp((t) => (c ? (d > 0 ? Tables.addCol(t) : Tables.delCol(t)) : d > 0 ? Tables.addRow(t) : Tables.delRow(t))); draw(); };
    const op = (fn) => { E.tsel = null; fn(); draw(); };
    const part = (label, hint, on, run, ink) => this.switchRow(label, hint, on, async (v) => { const e = cur(); if (!e) return; if (!v && ink && !(await ask(ink(e), 'Tirar "' + label.toLowerCase() + '"?'))) return draw(); if (cur()) op(() => run(v)); });
    const num = (k, name, n) => el('div', { class: 'tpp-n' }, el('span', {}, name), el('button', { class: 'sz-pm', 'aria-label': name + ': tirar a última', onclick: step(k, -1) }, iconEl('minus')), el('b', {}, String(n)), el('button', { class: 'sz-pm', 'aria-label': name + ': acrescentar no fim', onclick: step(k, 1) }, iconEl('plus')));
    const draw = () => {
      const e = cur(); if (!e) return closePop(); const B = Tables.body(e);
      box.replaceChildren(el('div', { class: 'tpp-2' }, num('c', 'Colunas', e.cols), num('r', 'Linhas', e.rows)),
        el('div', { class: 'tpp-2' }, el('button', { class: 'cl-al', onclick: () => op(() => E.tableLeft()) }, iconEl('colLeft'), 'Coluna à esquerda'), el('button', { class: 'cl-al', onclick: () => op(() => E.tableOp((t) => Tables.insertRows(t, 0, 1))) }, iconEl('rowAbove'), 'Linha em cima')),
        el('div', { class: 'tpp-s' }, part('Linha de título', 'Nova, de ponta a ponta em cima', Tables.hasTitle(e), (v) => E.tableOp((t) => (v ? Tables.addTitle(t) : Tables.delTitle(t))), (x) => Tables.inkInRow(pg(), x, 0)),
          part('Linha de cabeçalho', 'Destaca a 1ª linha', B.hRow, (v) => E.tableOp((t) => Tables.setHead(t, 'r', v))), part('Coluna de cabeçalho', 'Destaca a 1ª coluna', B.hCol, (v) => E.tableOp((t) => Tables.setHead(t, 'c', v))),
          part('Linha de rodapé', 'Nova, de ponta a ponta embaixo', Tables.hasFoot(e), (v) => E.tableOp((t) => (v ? Tables.addFoot(t) : Tables.delFoot(t))), (x) => Tables.inkInRow(pg(), x, x.rows - 1)),
          part('Coluna única', 'Nova, de cima a baixo à esquerda', Tables.sideOf(e), (v) => (v ? E.tableLeft((t) => Tables.addSide(t)) : E.tableOp((t) => Tables.delSide(t))), (x) => Tables.inkInCol(pg(), x, 0))));
    };
    draw(); if (cur()) openPop(anchor, box);
  },

  /* ---------- auxiliares usados nos diálogos ---------- */
  sideBlockPop(anchor) {
    const S = Store.settings;
    const sw = el('label', { class: 'switch-row', style: { display: 'flex', alignItems: 'center', gap: '10px', margin: '4px 0 10px' } });
    const cb = el('input', { type: 'checkbox' }); cb.checked = !!S.sideBlock;
    cb.onchange = () => { S.sideBlock = cb.checked; this.save(); const b = $('#btnSideBlock'); if (b) b.classList.toggle('soft-on', cb.checked); this.flashSideBlock(); };
    sw.append(cb, el('span', {}, 'Bloquear toques do dedo neste lado'));
    openPop(anchor, el('div', { style: { width: '270px', padding: '4px' } }, el('b', {}, S.hand === 'left' ? 'Lado esquerdo bloqueado' : 'Lado direito bloqueado'), sw,
      this.slider('Quanto da tela', 10, 90, 5, Palm.blockPct(), (v) => { S.sideBlockPct = v; Store.saveSettings(); this.flashSideBlock(); }, (v) => v + '%'),
      el('div', { class: 'hint', style: { fontSize: '12px', opacity: '.7', marginTop: '8px' } }, 'A caneta continua funcionando. Janelas e menus por cima não são bloqueados.')));
  },
  /* mostra por um instante a área bloqueada */
  flashSideBlock() {
    const S = Store.settings; let d = $('#sideBlockFlash');
    if (!d) { d = el('div', { id: 'sideBlockFlash' }); document.body.append(d); }
    const f = Palm.blockPct(); clearTimeout(this._sbT);
    d.style.cssText = `position:fixed;top:0;bottom:0;${S.hand === 'left' ? 'left' : 'right'}:0;width:${f}vw;pointer-events:none;z-index:40;background:repeating-linear-gradient(135deg,rgba(124,58,237,.10) 0 10px,rgba(124,58,237,.03) 10px 20px);border-${S.hand === 'left' ? 'right' : 'left'}:2px dashed rgba(124,58,237,.55);transition:opacity .4s;opacity:${S.sideBlock ? 1 : 0}`;
    if (S.sideBlock) this._sbT = setTimeout(() => { d.style.opacity = 0; }, 1100);
  },
  slider(label, min, max, step, val, onInput, fmt = (v) => v) {
    const out = el('span', { class: 'val' }, fmt(val));
    const r = el('input', { type: 'range', min, max, step, value: val });
    r.addEventListener('input', () => { out.textContent = fmt(+r.value); onInput(+r.value); });
    out.classList.add('rng-val'); /* v0.52: valor escrito dentro da barra */
    return el('div', { class: 'grp', style: { display: 'flex', gap: '8px', alignItems: 'center' } }, el('label', {}, label), el('div', { class: 'rng-wrap' }, r, out));
  },
  check(label, val, on) { const i = el('input', { type: 'checkbox' }); i.checked = !!val; i.addEventListener('change', () => on(i.checked)); return el('label', { class: 'chk' }, i, label); },
  seg(items, cur, on) {
    const s = el('div', { class: 'seg' });
    for (const [v, lab, ic] of items) { const b = el('button', { class: v === cur ? 'on' : '', title: lab, onclick: () => { $$('button', s).forEach((x) => x.classList.remove('on')); b.classList.add('on'); on(v); } }); if (ic) b.innerHTML = icon(ic); else b.textContent = lab; s.append(b); }
    return s;
  },
};
function pluginIcon(ic) { if (ic === '📅') ic = 'calDate'; /* v1.57.1: carimbo de data com ícone do padrão, mesmo em cópia editada */ return ic && ICONS[ic] ? icon(ic) : `<span class="emo" style="font-size:20px;line-height:1">${(ic || '★').replace(/[<>&]/g, '')}</span>`; }

/* ===== Biblioteca: últimos itens copiados (guardados no aparelho) ===== */
const Clips = {
  MAX: 40,
  async all() { const l = (await DB.get('meta', 'clips')) || []; return l.sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at); },
  async save(l) { await DB.put('meta', l, 'clips'); },
  async add(els, label) {
    const copy = clone(els).map((e) => { delete e.lock; return e; }), b = bboxUnion(copy); if (!b) return;
    const kinds = new Set(copy.map((e) => (e.type === 'stroke' ? 'escrita' : e.type === 'shape' ? 'forma' : e.type === 'image' ? 'imagem' : e.type === 'table' ? 'tabela' : 'texto')));
    const entry = { id: uid(), at: Date.now(), els: copy, label: label || [...kinds].join(', '), thumb: await this.thumb(copy, b) };
    let l = (await DB.get('meta', 'clips')) || [];
    const sig = JSON.stringify(copy.map((e) => [e.type, e.kind, e.blobId, e.pts ? e.pts.length : 0, Math.round(b.w), Math.round(b.h)]));
    l = l.filter((c) => c.sig !== sig); entry.sig = sig; // não repete o mesmo item
    l.unshift(entry);
    const pinned = l.filter((c) => c.pin), rest = l.filter((c) => !c.pin).slice(0, this.MAX);
    await this.save(pinned.concat(rest));
    if (UI.clipsOpen) UI.buildPanel();
    return entry.id;
  },
  async thumb(els, b) {
    for (const e of els) if (e.type === 'image') await ImgCache.load(e.blobId);
    const S = 160, pad = 8, sc = Math.min((S - 2 * pad) / Math.max(b.w, 1), (S - 2 * pad) / Math.max(b.h, 1), 3);
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S);
    c.setTransform(sc, 0, 0, sc, (S - b.w * sc) / 2 - b.x * sc, (S - b.h * sc) / 2 - b.y * sc);
    for (const e of els) drawElement(c, e);
    return cv.toDataURL('image/png');
  },
  async update(id, patch) { const l = (await DB.get('meta', 'clips')) || []; const c = l.find((x) => x.id === id); if (c) Object.assign(c, patch); await this.save(l); },
  async remove(id) { await this.save(((await DB.get('meta', 'clips')) || []).filter((c) => c.id !== id)); },
  async clear() { await this.save(((await DB.get('meta', 'clips')) || []).filter((c) => c.pin)); },
};

/* tamanho das barras: escala contínua (55%–130% do "Normal"); Normal/Compacta/Bem compacta são só atalhos */
const BAR_PRESETS = { normal: 1, compact: 0.86, mini: 0.73 };
function barScale() { const S = Store.settings; return clamp(+S.barScale || BAR_PRESETS[S.barSize || 'compact'] || 0.86, 0.55, 1.3); }
/* v2.34.0: escala da interface fora das barras da nota (telas iniciais, Configurações, folhas, janelas e menus): --ui no CSS (zoom).
   As posições lidas com getBoundingClientRect/clientX já vêm na escala da tela; ao gravar px dentro de algo com zoom, divida por uiScale(). */
function uiScale() { return clamp(+Store.settings.uiScale || 0.9, 0.7, 1.2); }
function applyUiScale() { const d = document.documentElement, k = uiScale(); d.style.setProperty('--ui', k); d.classList.toggle('ui-comp', innerWidth / k < 1100); }
function applyBarSize() {
  const k = barScale(), e = $('#editor'); if (!e) return; if (typeof Editor !== 'undefined' && Editor.resetMargins) Editor.resetMargins();
  e.classList.toggle('bar-compact', k < 0.93 && k >= 0.8); e.classList.toggle('bar-mini', k < 0.8);
  const px = (v, min = 0) => Math.max(min, Math.round(v * k * 10) / 10) + 'px';
  const V = { '--rw': px(58), '--cb': px(44, 24), '--ci': px(23, 13), '--cd': px(30, 16), '--wcw': px(44, 24), '--wch': px(40, 22), '--cr': px(50, 28), '--tfs': px(15, 11), '--sbb': px(38, 22), '--sbi': px(19, 12), '--ptop': px(62, 36), '--pill-pad': px(3, 1) };
  for (const [n, v] of Object.entries(V)) e.style.setProperty(n, v);
  if (typeof AdvBtn !== 'undefined' && AdvBtn.el) AdvBtn.sync(); /* v2.67: o botão de avançar segue a largura e os cantos das barras */
}

