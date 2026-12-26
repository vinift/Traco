'use strict';
/* ===== v2.54.0: arrumar a mesa das Pastas à mão (pedido de 26/12/2026: "arrastando e posicionando e configurando, para além da ordem de nome/data") =====
   S.mesa = { n: 1|2|3 colunas, w: coluna larga (índice; −1 = iguais), c: [[ids], …] } — id da pasta principal, '~' = "Sem pasta".
   Vale com S.libSort.by === 'man' ("Minha ordem"); nome e data continuam no ⋮ e não apagam a arrumação. A ordem das pastas de dentro é f.ord.
   A tela mostra a mesa em miniatura: arrastar uma pasta grande muda a coluna e a posição; arrastar uma de dentro muda a ordem dela. */
const Mesa = {
  page: null, at: null,
  S() { return Store.settings; },
  man() { const o = this.S().libSort; return !!o && o.by === 'man'; },
  key: (f) => (f ? f.id : '~'),
  /* colunas para a largura W e as pastas K (na ordem automática): a arrumação dele, com as novas na coluna mais curta; null = automático */
  cols(K, W) {
    const M = this.S().mesa; if (!this.man() || !M || !Array.isArray(M.c)) return null; const n = W < 760 ? 1 : W < 1000 ? Math.min(2, M.n) : M.n, C = Array.from({ length: n }, () => []), left = new Set(K);
    M.c.forEach((L, i) => { for (const k of L) if (left.delete(k)) C[Math.min(i, n - 1)].push(k); }); for (const k of left) C.reduce((a, b) => (b.length < a.length ? b : a)).push(k);
    const g = C.map((_, i) => (n > 1 && M.w === i ? 2 : 1)), sum = g.reduce((a, b) => a + b, 0), free = W - 20 * (n - 1); return C.map((ks, i) => ({ ks, w: (free * g[i]) / sum }));
  },
  /* primeira vez: parte de como a mesa está agora */
  now(K) {
    const M = this.S().mesa; if (M && Array.isArray(M.c)) { const C = Array.from({ length: M.n }, (_, i) => (M.c[i] || []).filter((k) => K.includes(k))), has = new Set(C.flat()); for (const k of K) if (!has.has(k)) C.reduce((a, b) => (b.length < a.length ? b : a)).push(k); return { n: M.n, w: M.w, c: C }; }
    const A = Shelf._auto && Shelf._auto.length > 1 ? Shelf._auto : null; return A ? { n: 2, w: 0, c: A.map((L) => L.filter((k) => K.includes(k))) } : { n: 2, w: 0, c: [K.filter((_, i) => i % 2 === 0), K.filter((_, i) => i % 2)] };
  },
  tops() { const t = Shelf.order(Library.children(null)); return [...t.map((f) => f.id), ...(Shelf.loose().length ? ['~'] : [])]; },

  open(at = null) {
    if (this.page) this.page.remove(); this.at = at && Store.folders.find((f) => f.id === at) ? at : null; const S = this.S(), o = clone({ m: S.mesa || null, s: S.libSort || null }), F = new Map(Store.folders.map((f) => [f.id, f.ord]));
    this._undo = () => { if (o.m) S.mesa = o.m; else delete S.mesa; if (o.s) S.libSort = o.s; for (const f of Store.folders) if (F.has(f.id)) { if (F.get(f.id) === undefined) delete f.ord; else f.ord = F.get(f.id); } this.save(); this.paint(); };
    if (!this.at) this.M = this.now(this.tops()); this.body = el('div', { class: 'ms-b np-sc' }); const f = this.at && Store.folders.find((x) => x.id === this.at);
    this.page = el('div', { class: 'settings-page cf-page ms' }, el('header', { class: 'cf-hd' }, Pane.btn('back', 'Voltar', () => this.close(), 'cf-back'), el('h1', {}, f ? `Arrumar ${f.name}` : 'Arrumar a mesa'), el('span', { class: 'td-sp' }), el('button', { class: 'cf-go td-p', onclick: () => this.auto() }, 'Ordem automática')), this.top = el('div', { class: 'ms-top' }), this.body);
    document.body.append(this.page); this.drag(); this.paint();
  },
  close() { this.page.remove(); this.page = null; Library.render(); },
  save() { Store.saveSettings(); Store.saveFolders(); if (typeof Drive !== 'undefined') Drive.schedule(); },
  /* guarda e passa a usar "Minha ordem" */
  keep() { const S = this.S(); if (!this.at) S.mesa = clone(this.M); S.libSort = { by: 'man', dir: 1 }; this.save(); },
  auto() { const u = this._undo, S = this.S(); if (this.at) for (const f of Library.children(this.at)) delete f.ord; else { delete S.mesa; for (const f of Library.children(null)) { delete f.ord; for (const x of Library.children(f.id)) delete x.ord; } S.libSort = { by: 'name', dir: 1 }; } this.save(); this.close(); Today.snack('Pastas na ordem automática', () => { u(); Library.render(); }); },

  tile(f) { return el('div', { class: 'ms-f', 'data-id': 'f:' + f.id }, el('span', { html: folderSvg(f.color || FOLDER_COLORS[0]) }), el('b', {}, f.name)); },
  card(k) {
    const f = k === '~' ? null : Store.folders.find((x) => x.id === k), kids = f ? Shelf.order(Library.children(f.id)) : [], n = f ? Object.values(Store.heads).filter((h) => h.folderId === f.id).length : Shelf.loose().length;
    const c = el('section', { class: 'ms-c', 'data-id': 'c:' + k }, el('header', {}, el('i', { class: 'td-dot' }), el('b', {}, f ? f.name : 'Sem pasta'), el('small', {}, n ? (n === 1 ? '1 nota' : n + ' notas') : ''), el('span', { class: 'ms-gr', html: tdSvg('grip') })), kids.length ? el('div', { class: 'ms-fs' }, ...kids.map((x) => this.tile(x))) : null); c.style.setProperty('--c', f ? f.color || FOLDER_COLORS[0] : '#8a8378'); return c;
  },
  paint() {
    if (!this.page) return; const T = this.top, B = this.body; T.innerHTML = ''; B.innerHTML = '';
    if (this.at) { const c = this.card(this.at); c.classList.add('one'); c.querySelector('header').remove(); B.append(el('p', { class: 'np-p ms-tip' }, 'Arraste as pastas para a posição que quiser.'), el('div', { class: 'ms-cs' }, el('div', { class: 'ms-col' }, c))); return; }
    const M = this.M, seg = (n, L, v, fn) => el('div', { class: 'ms-o' }, el('span', {}, n), el('div', { class: 'np-seg', role: 'group', 'aria-label': n }, ...L.map(([k, t]) => el('button', { class: 'td-p', 'aria-pressed': String(k === v), onclick: () => { fn(k); this.keep(); const was = flipSnap(B); this.paint(); flipPlay(B, was); } }, t))));
    T.append(seg('Colunas', [[1, '1'], [2, '2'], [3, '3']], M.n, (n) => { const C = M.c.map((x) => x.slice()); while (C.length > n) { const x = C.pop(); C[C.length - 1].push(...x); } while (C.length < n) { const big = C.reduce((a, b) => (b.length > a.length ? b : a)); C.push(big.length > 1 ? [big.pop()] : []); } M.c = C; M.n = n; if (M.w >= n) M.w = n > 1 ? 0 : -1; }),
      M.n > 1 ? seg('Largura', [[-1, 'Iguais'], [0, 'Esquerda maior'], ...(M.n > 2 ? [[1, 'Meio maior'], [2, 'Direita maior']] : [[1, 'Direita maior']])], M.w, (w) => { M.w = w; }) : '');
    B.append(el('p', { class: 'np-p ms-tip' }, 'Arraste uma pasta grande para mudar de lugar ou de coluna. As de dentro também mudam de ordem.'), el('div', { class: 'ms-cs' }, ...M.c.map((L, i) => { const c = el('div', { class: 'ms-col', 'data-c': i }, ...L.map((k) => this.card(k))); c.style.flexGrow = M.w === i ? 2 : 1; return c; })));
  },
  /* lê a posição que ficou na tela */
  read() {
    if (!this.at) this.M.c = [...this.body.querySelectorAll('.ms-col')].map((c) => [...c.children].filter((n) => n.dataset.id).map((n) => n.dataset.id.slice(2)));
    for (const g of this.body.querySelectorAll('.ms-fs')) [...g.children].filter((n) => n.dataset.id).forEach((n, i) => { const f = Store.folders.find((x) => x.id === n.dataset.id.slice(2)); if (f) f.ord = i + 1; });
  },
  /* arrastar: começa a andar no 1º movimento (nada aqui rola por cima dos cartões); o que se arrasta segue o dedo e os outros abrem espaço */
  drag() {
    let s = null; const page = this.page, B = this.body, z = () => uiScale();
    const paintG = () => { const r = page.getBoundingClientRect(); s.g.style.transform = `translate(${(s.x - s.gx - r.left) / z()}px,${(s.y - s.gy - r.top) / z()}px)`; };
    const put = (par, before) => { let nx = s.hole.nextElementSibling; if (nx === s.it) nx = nx.nextElementSibling; if (s.hole.parentNode === par && nx === before) return; const was = flipSnap(B); was.delete(s.it.dataset.id); par.insertBefore(s.hole, before); flipPlay(B, was); s.ch = true; if (navigator.vibrate) navigator.vibrate(4); };
    const place = () => {
      const cx = s.x - s.gx + s.w / 2, cy = s.y - s.gy + s.h / 2, rest = (p) => [...p.children].filter((n) => n !== s.hole && n !== s.it);
      if (s.card) { let col = null, best = 1e9; for (const c of B.querySelectorAll('.ms-col')) { const r = c.getBoundingClientRect(), k = s.x < r.left ? r.left - s.x : s.x > r.right ? s.x - r.right : 0; if (k < best) { best = k; col = c; } } let b = null; const top = s.y - s.gy; for (const n of rest(col)) { const r = n.getBoundingClientRect(); if (top < r.top + r.height / 2 && s.y < r.bottom) { b = n; break; } } return put(col, b); }
      const p = s.hole.parentNode; let b = null; for (const n of rest(p)) { const r = n.getBoundingClientRect(); if (cy < r.top || (cy <= r.bottom && cx < r.left + r.width / 2)) { b = n; break; } } put(p, b);
    };
    const tick = () => { if (!s || !s.g) return; const r = B.getBoundingClientRect(), v = s.y < r.top + 50 ? s.y - r.top - 50 : s.y > r.bottom - 50 ? s.y - r.bottom + 50 : 0; if (v) { const y0 = B.scrollTop; B.scrollTop += v / 5; if (B.scrollTop !== y0) place(); } s.raf = requestAnimationFrame(tick); };
    const lift = () => { const r = s.it.getBoundingClientRect(), k = z(); s.gx = s.x0 - r.left; s.gy = s.y0 - r.top; s.w = r.width; s.h = r.height; if (navigator.vibrate) navigator.vibrate(12); s.g = el('div', { class: 'pu-ghost ms-g' }, s.it.cloneNode(true)); s.g.style.width = r.width / k + 'px'; s.g.style.height = r.height / k + 'px'; s.g.firstChild.removeAttribute('data-id'); s.hole = el('i', { class: 'ms-hole', style: { height: r.height / k + 'px' } }); s.it.before(s.hole); s.it.classList.add('gone'); page.append(s.g); paintG(); requestAnimationFrame(() => s && s.g && s.g.classList.add('up')); s.raf = requestAnimationFrame(tick); };
    const move = (e) => { if (!s || e.pointerId !== s.id) return; s.x = e.clientX; s.y = e.clientY; if (!s.g) { if (Math.hypot(s.x - s.x0, s.y - s.y0) < 7) return; lift(); } e.preventDefault(); paintG(); place(); };
    const stop = () => { if (!s) return; cancelAnimationFrame(s.raf); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); s = null; };
    const up = (e) => { if (!s || e.pointerId !== s.id) return; const c = s; stop(); if (!c.g) return; const h = c.hole.getBoundingClientRect(), r = page.getBoundingClientRect(), k = z(), done = () => { if (c.end) return; c.end = 1; c.g.remove(); c.hole.replaceWith(c.it); c.it.classList.remove('gone'); if (c.ch && this.page) { this.read(); this.keep(); } };
      if (Today.calm()) return done(); c.g.classList.remove('up'); const a = c.g.animate([{ transform: c.g.style.transform }, { transform: `translate(${(h.left - r.left) / k}px,${(h.top - r.top) / k}px)` }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }); a.onfinish = a.oncancel = done; setTimeout(done, 320); };
    B.addEventListener('pointerdown', (e) => { const it = e.target.closest('.ms-f') || (this.at ? null : e.target.closest('.ms-c')); if (!it || s || (e.button && e.pointerType === 'mouse')) return; s = { it, card: it.classList.contains('ms-c'), id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); });
    B.addEventListener('touchmove', (e) => { if (s && e.cancelable) e.preventDefault(); }, { passive: false }); B.addEventListener('contextmenu', (e) => e.preventDefault());
  },
};
