'use strict';
/* ===== v2.83.0: gesto e movimento das telas (pedido de 30/12/2026: "arrasta para fechar… tudo muito fluido", sem pesar) =====
   Tudo com transform/opacity, 0,1 a 0,3 s, e nada quando o Android pede menos movimento (Today.calm).
   • Motion.swipe(n, {ax, to, close, ok, dist}) = arrastar n para um lado fecha, igual às folhas da nota (Pane.swipe): segue o dedo, solta antes = volta.
     Quem usa: Alternar rapidamente (esquerda), cronômetro (cima), janelas de pergunta (baixo, pelo título), avisos com botão (baixo) e o da revisão (cima).
   • Motion.flip(nós, fn) = fn muda o layout de uma vez e cada nó desliza do lugar antigo até o novo.
   • Seek = a busca da tela inicial: a lupa desliza e vira o campo; vazio, mostra as buscas recentes e as últimas notas. */
const Motion = {
  calm() { return typeof Today === 'undefined' || Today.calm(); },
  EASE: 'cubic-bezier(.2,.8,.2,1)',
  /* ax: 'x' | 'y'; to: 1 (direita/baixo) ou -1; close(px): já passou do ponto; ok(e): pode começar aqui? */
  swipe(n, { ax, to, close, ok, dist = 80 }) {
    let g = null; const X = ax === 'x', z = () => (n.offsetWidth ? n.getBoundingClientRect().width / n.offsetWidth : 1) || 1, tf = (p) => (X ? `translate3d(${p * to}px,0,0)` : `translate3d(0,${p * to}px,0)`);
    n.addEventListener('pointerdown', (e) => { if ((g && g.on) || e.button > 0) return; g = e.target.closest('input,textarea,select,[contenteditable],[role=slider],.qs-grip') || (ok && !ok(e)) ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    n.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id || !n.isConnected) return; const a = ((X ? e.clientX - g.x : e.clientY - g.y) * to), b = Math.abs(X ? e.clientY - g.y : e.clientX - g.x);
      if (!g.on) { if (Math.max(Math.abs(a), b) < 9) return; if (a < 9 || a < b * 1.3) { g = null; return; } g.on = 1; g.z = z(); const m = getComputedStyle(n).transform; g.b = m === 'none' ? '' : m; g.o = a; for (const q of n.getAnimations()) q.finish(); n.style.transition = 'none'; try { n.setPointerCapture(g.id); } catch (_) { /* sem captura */ } g.h = [[0, g.t]]; }
      g.p = Math.max(0, (a - g.o) / g.z); n.style.transform = tf(g.p) + (g.b ? ' ' + g.b : ''); g.h.push([g.p, e.timeStamp]); if (g.h.length > 5) g.h.shift();
    });
    const up = (e) => {
      if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (!q.on) return; const a = q.h[0], l = q.h[q.h.length - 1], v = e.timeStamp - l[1] > 120 ? 0 : (l[0] - a[0]) / Math.max(1, l[1] - a[1]);
      if (e.type === 'pointerup' && v > -0.1 && (q.p > dist || (v > 0.35 && q.p > 16))) return close(q.p * to);
      const back = tf(q.p) + (q.b ? ' ' + q.b : ''); n.style.transform = n.style.transition = ''; if (!this.calm()) n.animate([{ transform: back }, { transform: q.b || 'none' }], { duration: 220, easing: this.EASE });
    };
    n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
  },
  /* sai deslizando para onde foi arrastado; `end` = tirar da tela */
  away(n, tr, end, ms = 170) { if (this.calm() || !n.animate) return end(); const a = getComputedStyle(n), f = { transform: a.transform, opacity: a.opacity }; n.style.pointerEvents = 'none'; const m = n.animate([f, { transform: tr + (f.transform === 'none' ? '' : ' ' + f.transform), opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'forwards' }); let k = 0; const fim = () => { if (!k++) { end(); m.cancel(); } }; m.onfinish = fim; setTimeout(fim, ms + 60); },
  flip(L, fn, ms = 260) {
    if (this.calm()) return fn(); const was = L.map((n) => n && n.offsetWidth ? n.getBoundingClientRect().left : null); fn(); const k = typeof uiScale === 'function' ? uiScale() : 1;
    L.forEach((n, i) => { if (was[i] == null || !n.offsetWidth) return; const dx = (was[i] - n.getBoundingClientRect().left) / k; if (Math.abs(dx) > 1) n.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: ms, easing: this.EASE }); });
  },
  /* itens que chegam um atrás do outro (no máximo 14; o resto já está no lugar) */
  rise(L, d = 26) { if (this.calm()) return; [...L].slice(0, 14).forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: i * d, easing: this.EASE, fill: 'backwards' })); },
};

const Seek = {
  ALL: ' ', /* consulta vazia: a tela de começo */
  box() { return $('.lib-top .search'); },
  on() { const b = this.box(); return !!b && b.classList.contains('open'); },
  wire() {
    const b = this.box(), i = $('#libSearch'), s = $('#btnLibSearch'); if (!b || b._w) return; b._w = 1; b.append(el('button', { class: 'sk-x td-p', type: 'button', title: 'Fechar a busca', 'aria-label': 'Fechar a busca', html: tdSvg('x'), onclick: () => { if (i.value) { i.value = ''; Library.query = ''; Library.render(); i.focus(); } else this.close(); } }));
    s.onclick = () => this.open(); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { this.keep(i.value); i.blur(); } else if (e.key === 'Escape') this.close(); });
  },
  around() { return [...$('.lib-top').children].filter((n) => !n.matches('.lt-nav,.td-sp,.search,#btnLibSearch') && n.offsetWidth); },
  open() {
    const b = this.box(), i = $('#libSearch'), s = $('#btnLibSearch'); if (this.on()) return i.focus(); const r = s.getBoundingClientRect();
    Motion.flip(this.around(), () => b.classList.add('open')); Library.selecting = false; Library.selected.clear(); Library.render(); i.focus({ preventScroll: true });
    if (Motion.calm()) return; const q = b.getBoundingClientRect(), k = uiScale(), o = { duration: 280, easing: Motion.EASE }, ic = b.firstElementChild; b.style.setProperty('--sx', Math.min(1, r.width / q.width));
    b.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 120 }); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); setTimeout(() => b.classList.remove('go'), 300);
    ic.animate([{ transform: `translateX(${(r.left + r.width / 2 - ic.getBoundingClientRect().left - ic.offsetWidth * k / 2) / k}px)` }, { transform: 'none' }], o); i.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { ...o, delay: 60, fill: 'backwards' });
    Motion.rise($('#shfBody').querySelectorAll('.sk-a'));
  },
  close() {
    const b = this.box(), i = $('#libSearch'), s = $('#btnLibSearch'), x0 = this.on() ? b.firstElementChild.getBoundingClientRect().left : null; i.blur(); i.value = ''; Library.query = '';
    Motion.flip(this.around(), () => b.classList.remove('open'), 220); Library.render(); if (Motion.calm() || x0 == null) return; const v = s.firstElementChild, k = uiScale(); v.animate([{ transform: `translateX(${(x0 - v.getBoundingClientRect().left) / k}px)`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: Motion.EASE });
    const n = Library.view === 'rel' ? $('#report') : Library.view === 'ia' ? $('#ai') : Today.on() ? $('#today') : $('.lib-row'); n.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 160 });
  },
  /* buscas recentes (as que levaram a algum lugar) */
  keep(q) { q = String(q || '').trim(); if (q.length < 2) return; const S = Store.settings, L = (S.seekLast || []).filter((x) => norm(x) !== norm(q)); L.unshift(q); S.seekLast = L.slice(0, 8); Store.saveSettings(); },
  start(B) {
    const L = Library, S = Store.settings, q = S.seekLast || [], use = (t) => { $('#libSearch').value = t; L.query = t; L.render(); this.found(); };
    if (q.length) B.append(el('div', { class: 'sk-h sk-a' }, el('h2', {}, 'Buscas recentes'), el('button', { class: 'td-link', onclick: () => { const o = S.seekLast; S.seekLast = []; Store.saveSettings(); L.render(); Today.snack('Buscas apagadas', () => { S.seekLast = o; Store.saveSettings(); L.render(); }); } }, 'Limpar')), el('div', { class: 'sk-q' }, ...q.map((t) => el('button', { class: 'sk-c sk-a td-p', onclick: () => use(t) }, iconEl('clock'), t))));
    const ids = (S.recent || []).map((id) => Store.heads[id]).filter((h) => h && !L.hid(h)).slice(0, 8); if (ids.length) B.append(el('h2', { class: 'sk-a' }, 'Abertas por último'), Shelf.grid(ids.map((h) => { const b = Shelf.note(h, { where: 1 }); b.classList.add('sk-a'); return b; })));
    if (!q.length && !ids.length) B.append(el('p', { class: 'shf-none sk-a' }, 'Procure pelo título ou pelo que você escreveu à mão.'));
  },
  found() { Motion.rise($('#shfBody').querySelectorAll('.shf-it'), 16); },
};
