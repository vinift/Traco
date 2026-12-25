'use strict';
/* ===== v2.37.0 — Plano de estudos no visual novo =====
   Só a tela; as regras (semana do ciclo, metas, congelar dias passados, hist) continuam no StudyPlan.
   Duas partes com os nomes em cima:
   • Semana: os 7 dias lado a lado. Segurar uma matéria (LIFT ms) levanta: arrastar muda a ordem e o dia; soltar em "Apagar" ou
     "Repetir em todos os dias" (aparecem embaixo durante o arrasto). Toque abre o cartão da matéria (tipo, matéria, tempo).
   • Ciclo: a ordem das semanas (segurar e arrastar), as próximas 8 semanas (toque muda só aquela) e os períodos.
   Toda mudança passa por act(fn, msg): tira uma cópia do plano antes e, com msg, mostra "Desfazer". */
const PU_DN = { 1: 'segunda', 2: 'terça', 3: 'quarta', 4: 'quinta', 5: 'sexta', 6: 'sábado', 0: 'domingo' };
const PU_K = { e: ['book', 'Estudo'], q: ['pen', 'Questões'], v: ['hist', 'Revisão'], r: ['redo', 'Erros'] };
const PlanUI = {
  LIFT: 230, view: 'w', page: null, sel: null, wk: null,
  P() { return StudyPlan.data(); },
  dur(m) { return Today.dur(m * 60000); },
  svg(n) { return el('span', { class: 'pu-i', html: tdSvg(n) }); },
  open(onClose) {
    StudyPlan.ensure(); StudyPlan.freezePast(); if (this.page) this.page.remove(); this.onClose = onClose; this.view = 'w';
    /* abre no que vale nesta semana (antes abria sempre no primeiro plano) */
    const P = this.P(), w = StudyPlan.week(Date.now()), W = (P.weeks || {})[StudyPlan.monOf(Date.now())]; this.wk = W && W.days ? StudyPlan.monOf(Date.now()) : null; this.sel = w && w.pid && w.pid !== '-' && StudyPlan.plan(w.pid) ? w.pid : (P.plans[0] || {}).id;
    this.tabs = el('div', { class: 'pu-tabs' }, ...[['w', 'Semana'], ['c', 'Ciclo']].map(([k, n]) => el('button', { class: 'np-tab', 'data-k': k, onclick: () => this.go(k) }, n)));
    this.body = el('div', { class: 'pu-body np-sc' }); this.bar = el('div', { class: 'pu-drop', 'aria-hidden': 'true' }, el('span', { 'data-z': 'all' }, iconEl('copy'), 'Repetir em todos os dias'), el('span', { 'data-z': 'del' }, iconEl('trash'), 'Apagar'));
    this.page = el('div', { class: 'settings-page cf-page pu-page', 'aria-label': 'Plano de estudos' }, el('header', { class: 'cf-hd' }, Pane.btn('back', 'Voltar', () => this.close(), 'cf-back'), this.tabs, el('span', { class: 'td-sp' }), Pane.btn('more', 'Mais opções', (e) => this.more(e.currentTarget))), this.body, this.bar);
    document.body.append(this.page); this.paint(); return this.page;
  },
  close() { if (!this.page) return; this.page.remove(); this.page = null; StudyPlan.save(); if (this.onClose) this.onClose(); },
  go(k, dir) { if (this.view === k && !dir) return; this.view = k; this.body.scrollTop = 0; this.paint(true); },
  /* muda o plano guardando como era (Desfazer). days = mexe nos itens da semana em edição */
  act(fn, msg, days) {
    const P = this.P(), old = clone({ plans: P.plans, cycle: P.cycle, weeks: P.weeks || {}, periods: P.periods || [] }), s = [this.sel, this.wk]; if (days) { const t = this.target(); if (t && t.p) StudyPlan.keepHist(t.p); }
    fn(P); StudyPlan.save(); this.paint(); if (msg) Today.snack(msg, () => { closePop(); Object.assign(P, old); [this.sel, this.wk] = s; StudyPlan.save(); if (this.page) this.paint(); });
  },
  /* o que está em edição: um plano ou a cópia de uma semana só */
  target() {
    const P = this.P(); if (this.wk) { const W = (P.weeks || {})[this.wk]; if (W && W.days) return { days: W.days, week: this.wk, name: this.range(this.wk) }; this.wk = null; }
    let p = StudyPlan.plan(this.sel); if (!p) { p = P.plans[0]; this.sel = p && p.id; } return p ? { p, days: p.days, name: p.name } : null;
  },
  range(mon) { const a = StudyPlan.dateOf(mon), b = new Date(a); b.setDate(b.getDate() + 6); const m = (d) => d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''); return a.getMonth() === b.getMonth() ? `${a.getDate()} a ${b.getDate()} ${m(b)}` : `${a.getDate()} ${m(a)} a ${b.getDate()} ${m(b)}`; },
  day(k) { return StudyPlan.dateOf(k).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' '); },
  info(x) { const f = Store.folders.find((y) => y.id === x.f), gen = x.k === 'v' && x.f === '*', col = x.k === 'r' ? RV_SUBJ.color : gen ? RW_SUBJ.color : (f && (f.color || FOLDER_COLORS[0])) || 'var(--muted)'; return { name: x.k === 'r' ? 'Caderno de erros' : gen ? 'Revisão geral' : f ? f.name : 'Matéria apagada', color: col, tone: x.k === 'q' ? StudyReport.qColor(col) : col, key: x.k === 'r' ? '_r' : gen ? '_v' : x.f }; },
  /* redesenha; quem já estava na tela desliza até o lugar novo */
  paint(fresh) {
    if (!this.page) return; const y = this.body.scrollTop, calm = Today.calm(), was = fresh ? new Map() : flipSnap(this.body);
    const wid = new Map([...this.body.querySelectorAll('.pu-mix i')].map((n) => [n.dataset.k, n.style.flexGrow])); for (const b of this.tabs.children) b.setAttribute('aria-current', b.dataset.k === this.view ? 'page' : 'false');
    this.body.innerHTML = ''; const v = this.view === 'w' ? this.week() : this.cycle(); if (fresh && !calm) v.classList.add('pu-in'); this.body.append(v); this.body.scrollTop = y;
    if (was.size) flipPlay(this.body, was, true); for (const n of this.body.querySelectorAll('.pu-mix i')) { const to = n.style.flexGrow, a = wid.get(n.dataset.k); if (a && a !== to) { n.style.flexGrow = a; void n.offsetWidth; n.style.flexGrow = to; } }
  },

  /* ---------- Semana ---------- */
  week() {
    const P = this.P(), tg = this.target(), subs = StudyPlan.subjects(), now = StudyPlan.monOf(Date.now()), today = new Date().getDay(), box = el('div', { class: 'pu-w' });
    const wks = Object.keys(P.weeks || {}).filter((k) => P.weeks[k].days && k >= now).sort(), seg = el('div', { class: 'np-seg pu-seg', role: 'group', 'aria-label': 'Plano' }, ...P.plans.map((p) => el('button', { class: 'td-p', 'aria-pressed': String(!this.wk && p.id === this.sel), onclick: () => { this.sel = p.id; this.wk = null; this.paint(true); } }, p.name)),
      ...wks.map((k) => el('button', { class: 'td-p', 'aria-pressed': String(this.wk === k), onclick: () => { this.wk = k; this.paint(true); } }, 'Só ' + this.range(k))));
    let all = 0; const per = new Map(), cols = el('div', { class: 'pu-grid' });
    if (!subs.length) { box.append(el('p', { class: 'np-p' }, 'Para montar o plano, marque pastas como matéria: em Pastas, segure o nome da pasta, toque em Mais e em "Marcar como matéria".')); return box; }
    for (const d of PL_DOW) {
      const L = tg.days[d] || [], sum = L.reduce((s, x) => s + x.min, 0); all += sum; for (const x of L) { const i = this.info(x), c = per.get(i.key) || { ...i, m: 0 }; c.m += x.min; per.set(i.key, c); }
      const dh = el('button', { class: 'pu-dh td-p' + (d === today ? ' now' : ''), 'aria-label': `${PU_DN[d]}, ${sum ? this.dur(sum) : 'livre'}`, onclick: () => this.dayPop(dh, d) }, el('b', {}, PL_DN[d]), el('small', {}, sum ? this.dur(sum) : 'livre'));
      const its = el('div', { class: 'pu-its', 'data-d': d }, ...L.map((x) => this.item(x, d))), add = el('button', { class: 'pu-add td-p', title: 'Pôr uma matéria', 'aria-label': 'Pôr uma matéria na ' + PU_DN[d], onclick: () => this.add(d) }, iconEl('plus'));
      cols.append(el('div', { class: 'pu-col', 'data-d': d }, dh, its, add));
    }
    this.drag(cols); box.append(el('div', { class: 'pu-top' }, seg, el('span', { class: 'td-sp' }), el('span', { class: 'pu-all' }, el('b', {}, this.dur(all)), ' na semana')), cols);
    /* quanto cada matéria recebe na semana e, com o foco do concurso ligado, se o peso dela na prova combina com isso */
    const M = [...per.values()].sort((a, b) => b.m - a.m), pf = typeof PFoco !== 'undefined' && PFoco.on(); if (pf) for (const f of subs) if (!per.has(f.id) && PFoco.folderW(f.name) >= 3) M.push({ ...this.info({ k: 'e', f: f.id }), m: 0 });
    if (M.length) box.append(el('div', { class: 'pu-mix', 'aria-hidden': 'true' }, ...M.filter((c) => c.m).map((c) => el('i', { 'data-k': c.key, style: { flexGrow: String(c.m), background: c.color } }))), el('div', { class: 'pu-leg' }, ...M.map((c) => {
      const pc = all ? Math.round((c.m / all) * 100) : 0, w = pf && c.key[0] !== '_' ? PFoco.folderW(c.name) : null, wn = w == null ? '' : w >= 3 && pc < 12 ? 'peso alto, pouco tempo' : w === 0 && pc ? 'não cai na prova' : w === 1 && pc > 25 ? 'peso baixo, muito tempo' : '';
      return el('span', {}, el('i', { class: 'td-dot', style: { background: c.color } }), el('b', {}, c.name), c.m ? `${this.dur(c.m)}, ${pc}%` : 'sem tempo', wn ? el('em', {}, wn) : null); })));
    return box;
  },
  item(x, d) {
    const i = this.info(x), b = el('button', { class: 'pu-it k-' + x.k, 'data-id': x.id, 'aria-label': `${PU_K[x.k][1]}, ${i.name}, ${this.dur(x.min)}`, style: { minHeight: Math.round(56 + clamp(x.min - 30, 0, 150) * 0.36) + 'px' }, onclick: () => { if (this._skip) return; this.itemPop(b, x, d); } }, el('b', {}, i.name), el('small', {}, this.svg(PU_K[x.k][0]), this.dur(x.min)));
    b.style.setProperty('--c', i.tone); return b;
  },
  add(d) {
    const tg = this.target(), L = tg.days[d] || [], lf = (L[L.length - 1] || {}).f, x = { id: uid(), f: lf && lf !== '*' ? lf : StudyPlan.subjects()[0].id, k: 'e', min: 60 };
    this.act(() => { (tg.days[d] = tg.days[d] || []).push(x); }, null, true); const b = this.body.querySelector(`[data-id="${x.id}"]`); if (b) { b.scrollIntoView({ block: 'nearest' }); this.itemPop(b, x, d); }
  },
  find(id) { const days = this.target().days; for (const d of PL_DOW) { const i = (days[d] || []).findIndex((x) => x.id === id); if (i >= 0) return { d, i, x: days[d][i] }; } return null; },
  del(id) { const o = this.find(id); if (o) this.act(() => { this.target().days[o.d].splice(o.i, 1); }, `${this.info(o.x).name} saiu da ${PU_DN[o.d]}`, true); },
  /* a matéria entra em cada dia que ainda não tem o mesmo tipo dela; onde já tem, fica com o mesmo tempo */
  repeat(id) {
    const o = this.find(id); if (!o) return; const { x } = o, T = this.target().days;
    this.act(() => { for (const d of PL_DOW) { const L = (T[d] = T[d] || []), y = L.find((z) => z !== x && z.f === x.f && z.k === x.k); if (d === o.d) continue; if (y) y.min = x.min; else L.push({ ...x, id: uid() }); } }, `${this.info(x).name}: ${this.dur(x.min)} em todos os dias`, true);
  },
  itemPop(a, x, d) {
    const box = el('div', { class: 'pu' }), subs = StudyPlan.subjects(), ch = (fn) => { this.act(fn, null, true); draw(); };
    const draw = () => {
      box.innerHTML = ''; const kinds = el('div', { class: 'np-acts pu-ks' }, ...Object.entries(PU_K).map(([k, [ic, n]]) => { const b = el('button', { class: 'np-act td-p' + (x.k === k ? ' on' : ''), 'aria-pressed': String(x.k === k), onclick: () => ch(() => { if (k === 'r') { if (x.f !== '*') this._lf = x.f; x.f = '*'; } else if (x.f === '*' && k !== 'v') x.f = this._lf || subs[0].id; x.k = k; }) }, this.svg(ic), el('span', {}, n)); return b; }));
      const mats = x.k === 'r' ? el('p', { class: 'np-p' }, 'O tempo vai para as questões erradas de todas as matérias.') : el('div', { class: 'pu-mats np-sc' }, x.k === 'v' ? el('button', { class: 'td-p', 'aria-pressed': String(x.f === '*'), onclick: () => ch(() => { x.f = '*'; }) }, el('i', { class: 'td-dot', style: { background: RW_SUBJ.color } }), 'Geral') : null,
        ...subs.map((f) => el('button', { class: 'td-p', 'aria-pressed': String(x.f === f.id), onclick: () => ch(() => { x.f = f.id; }) }, el('i', { class: 'td-dot', style: { background: f.color || FOLDER_COLORS[0] } }), f.name)));
      const big = el('b', {}, this.dur(x.min)), set = (m, live) => { m = clamp(m, 5, 600); if (m === x.min && live) return; x.min = m; big.textContent = this.dur(m); tr.set((m - 5) / 235); const it = this.body.querySelector(`[data-id="${x.id}"]`); if (it && live) { it.style.minHeight = Math.round(56 + clamp(m - 30, 0, 150) * 0.36) + 'px'; it.querySelector('small').lastChild.textContent = this.dur(m); } else this.act(() => {}, null, true); };
      const tr = Pane.track('Tempo', (x.min - 5) / 235, (f) => set(5 + Math.round((f * 235) / 5) * 5, true), () => this.act(() => {}, null, true));
      box.append(kinds, mats, el('div', { class: 'pu-tm' }, big, Pane.btn('minus', 'Menos 5 minutos', () => set(x.min - 5)), tr, Pane.btn('plus', 'Mais 5 minutos', () => set(x.min + 5))),
        el('div', { class: 'np-links' }, el('button', { class: 'td-p', onclick: () => { closePop(); this.repeat(x.id); } }, iconEl('copy'), 'Repetir em todos os dias'), el('span', { class: 'td-sp' }), el('button', { class: 'td-p', onclick: () => { closePop(); this.del(x.id); } }, iconEl('trash'), 'Apagar')));
      const on = box.querySelector('.pu-mats [aria-pressed=true]'); if (on) { const m = on.parentNode; m.scrollTop = on.offsetTop - m.offsetTop - 50; }
    };
    if (x.f !== '*') this._lf = x.f; const p = this.target(); if (p.p) StudyPlan.keepHist(p.p); /* antes de mexer: o cartão muda o item direto */ draw(); openPop(a, box);
  },
  dayPop(a, d) {
    const T = this.target().days, copy = (L, msg) => { this.act(() => { for (const x of L) T[x] = clone(T[d] || []).map((y) => ({ ...y, id: uid() })); }, msg, true); }, n = PU_DN[d];
    openPop(a, el('div', { class: 'pu' }, el('h3', {}, `Copiar a ${n} para`.replace('a sábado', 'o sábado').replace('a domingo', 'o domingo')), el('div', { class: 'pu-ds' }, ...PL_DOW.filter((x) => x !== d).map((x) => el('button', { class: 'td-p', 'aria-label': PU_DN[x], onclick: (e) => { e.currentTarget.setAttribute('aria-pressed', 'true'); copy([x], `${PL_DN[d]} copiado para ${PL_DN[x]}`); } }, PL_DN[x]))),
      el('div', { class: 'np-links' }, el('button', { class: 'td-p', onclick: () => { closePop(); copy(PL_DOW.filter((x) => x !== d), 'A semana toda ficou igual'); } }, iconEl('copy'), 'Todos os dias'), el('span', { class: 'td-sp' }), (T[d] || []).length ? el('button', { class: 'td-p', onclick: () => { closePop(); this.act(() => { T[d] = []; }, `${n[0].toUpperCase() + n.slice(1)} livre`, true); } }, iconEl('trash'), 'Limpar o dia') : null)));
  },

  /* ---------- segurar e arrastar (ordem e dia) ---------- */
  drag(grid) {
    let s = null; const page = this.page, body = this.body, zones = () => [...this.bar.children];
    const over = (r, x, y, p = 0) => x >= r.left - p && x <= r.right + p && y >= r.top - p && y <= r.bottom + p;
    const place = () => { /* o vão acompanha o dedo: coluna pelo x, posição pelo meio de cada item */
      let col = null, best = 1e9; for (const c of grid.children) { const r = c.getBoundingClientRect(), k = s.x < r.left ? r.left - s.x : s.x > r.right ? s.x - r.right : 0; if (k < best) { best = k; col = c; } }
      const its = col.querySelector('.pu-its'), mid = s.y - s.gy + s.h / 2; let before = null; for (const n of its.children) { if (n === s.hole || n === s.it) continue; const r = n.getBoundingClientRect(); if (mid < r.top + r.height / 2) { before = n; break; } }
      let nx = s.hole.nextElementSibling; if (nx === s.it) nx = nx.nextElementSibling; if (s.hole.parentNode === its && nx === before) return;
      const was = flipSnap(grid); was.delete(s.it.dataset.id);
      its.insertBefore(s.hole, before); for (const c of grid.children) c.classList.toggle('to', c === col); if (was.size) flipPlay(grid, was); if (navigator.vibrate) navigator.vibrate(4);
    };
    const paintGhost = () => { const z = uiScale(), r = page.getBoundingClientRect(); s.g.style.transform = `translate(${(s.x - s.gx - r.left) / z}px,${(s.y - s.gy - r.top) / z}px)`; };
    const tick = () => { if (!s || !s.g) return; const r = body.getBoundingClientRect(), v = s.y < r.top + 60 ? s.y - r.top - 60 : s.y > r.bottom - 60 && !s.z ? s.y - r.bottom + 60 : 0; if (v && this.bar.getBoundingClientRect().top > s.y) { const y0 = body.scrollTop; body.scrollTop += v / 5; if (body.scrollTop !== y0) place(); } s.raf = requestAnimationFrame(tick); };
    const lift = () => {
      if (!s) return; const sn = $('#tdSnack'); if (sn) sn.classList.remove('on'); /* o aviso cobriria os alvos de baixo */ const r = s.it.getBoundingClientRect(), z = uiScale(); s.gx = s.x - r.left; s.gy = s.y - r.top; s.h = r.height; if (navigator.vibrate) navigator.vibrate(12);
      s.g = el('div', { class: 'pu-ghost' }, s.it.cloneNode(true)); s.g.style.width = r.width / z + 'px'; s.g.firstChild.removeAttribute('data-id'); s.hole = el('i', { class: 'pu-hole', style: { height: r.height / z + 'px' } }); s.hole.style.setProperty('--c', s.it.style.getPropertyValue('--c'));
      s.it.before(s.hole); s.it.classList.add('gone'); page.append(s.g); page.classList.add('dragging'); paintGhost(); requestAnimationFrame(() => s && s.g && s.g.classList.add('up')); s.raf = requestAnimationFrame(tick);
    };
    const move = (e) => {
      if (!s || e.pointerId !== s.id) return; s.x = e.clientX; s.y = e.clientY; if (!s.g) { if (Math.hypot(s.x - s.x0, s.y - s.y0) > 10) stop(); return; }
      e.preventDefault(); s.moved = s.moved || Math.hypot(s.x - s.x0, s.y - s.y0) > 8; paintGhost(); const z = zones().find((n) => over(n.getBoundingClientRect(), s.x, s.y, 6)); if (z !== s.z) { s.z = z; zones().forEach((n) => n.classList.toggle('on', n === z)); page.classList.toggle('zn', !!z); s.g.classList.toggle('del', !!z && z.dataset.z === 'del'); if (z && navigator.vibrate) navigator.vibrate(8); } if (!z) place();
    };
    const stop = () => { if (!s) return; clearTimeout(s.t); cancelAnimationFrame(s.raf); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); s = null; };
    const up = (e) => {
      if (!s || e.pointerId !== s.id) return; const c = s; stop(); if (!c.g) return; this._skip = true; setTimeout(() => (this._skip = false), 60); page.classList.remove('dragging', 'zn'); zones().forEach((n) => n.classList.remove('on'));
      const id = c.it.dataset.id, to = c.hole.parentNode, d = +to.dataset.d, L = [...to.children].filter((n) => n !== c.it), i = L.indexOf(c.hole), h = c.hole.getBoundingClientRect(), r = page.getBoundingClientRect(), z = uiScale();
      const clean = () => { c.g.remove(); c.hole.remove(); c.it.classList.remove('gone'); for (const x of grid.children) x.classList.remove('to'); };
      if (e.type === 'pointercancel') return clean();
      if (c.z) { clean(); return c.z.dataset.z === 'del' ? this.del(id) : this.repeat(id); }
      if (!c.moved) { clean(); const o = this.find(id); if (o) this.itemPop(c.it, o.x, o.d); return; }
      const done = () => { clean(); const o = this.find(id); if (!o || !this.page || (o.d === d && o.i === i)) return; this.act(() => { const T = this.target().days; T[o.d].splice(o.i, 1); (T[d] = T[d] || []).splice(i, 0, o.x); }, o.d === d ? 'Ordem mudada' : `${this.info(o.x).name}: ${PL_DN[o.d]} para ${PL_DN[d]}`, true); };
      if (Today.calm()) return done(); c.g.classList.remove('up'); const an = c.g.animate([{ transform: c.g.style.transform }, { transform: `translate(${(h.left - r.left) / z}px,${(h.top - r.top) / z}px)` }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }); an.onfinish = done; an.oncancel = done;
    };
    grid.addEventListener('pointerdown', (e) => { const it = e.target.closest('.pu-it'); if (!it || s || (e.button && e.pointerType === 'mouse')) return; s = { it, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }; s.t = setTimeout(lift, this.LIFT); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); });
    grid.addEventListener('touchmove', (e) => { if (s && s.g && e.cancelable) e.preventDefault(); }, { passive: false }); /* levantada, a rolagem não rouba o arrasto */
    grid.addEventListener('contextmenu', (e) => e.preventDefault());
  },

  /* ---------- Ciclo ---------- */
  cycle() {
    const SP = StudyPlan, P = this.P(), C = P.cycle, mon = SP.monOf(Date.now()), w = SP.week(Date.now()), cs = SP.cycleStart(), W = P.weeks || {}, nm = (id) => (SP.plan(id) || {}).name || '—', H = (t, ...k) => el('div', { class: 'pu-h' }, el('h2', {}, t), ...k), cap = (t) => t[0].toUpperCase() + t.slice(1);
    const seq = C.seq.slice(), strip = el('div', { class: 'pu-seq' }), chip = (id, i) => el('button', { class: 'pu-wk' + (w && w.pos === i ? ' now' : ''), 'data-i': i }, el('small', {}, w && w.pos === i ? 'esta semana' : `${i + 1}ª semana`), el('b', {}, nm(id)));
    makeSortable(strip, '.pu-wk', seq, () => this.act(() => { C.seq = seq; }, 'Ordem das semanas mudada'), { tap: (i) => { const b = strip.querySelectorAll('.pu-wk')[i]; if (b) this.seqMenu(b, i); } }); strip.append(...seq.map(chip));
    strip.append(el('button', { class: 'np-ib td-p', title: 'Mais uma semana no ciclo', 'aria-label': 'Mais uma semana no ciclo', onclick: () => this.act(() => { C.seq.push(C.seq[C.seq.length - 1] || P.plans[0].id); }) }, iconEl('plus')));
    const start = el('input', { type: 'date', class: 'pu-date', value: cs || '', 'aria-label': 'Início do ciclo', onchange: () => this.act(() => { C.start = start.value ? SP.monOf(start.value) : null; if (start.value) delete C.off; else C.off = 1; C.anchors = []; }, start.value ? 'O ciclo começa em ' + this.day(SP.monOf(start.value)) : 'Ciclo desligado') });
    const left = el('section', {}, H(w ? cap(w.per ? w.name : w.pos != null ? `Semana ${w.pos + 1} de ${w.n}, ${w.name}` : w.name) : cs ? 'Esta semana sem plano' : 'Sem ciclo'), cs ? null : el('p', { class: 'np-p' }, 'Sem o ciclo, valem as metas simples.'), strip,
      el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, 'O ciclo começa em'), el('small', {}, cs && !C.start ? 'Sozinho, quando acaba o período' : 'Sempre numa segunda')), cs ? start : el('button', { class: 'cf-go td-p', onclick: () => this.act(() => { C.start = mon; delete C.off; C.anchors = []; }, 'Ciclo ligado a partir desta semana') }, el('span', {}, 'Nesta semana'), iconEl('chevRight'))));
    if (cs || SP.periods().length) { const list = el('div', { class: 'pu-list' }); for (let i = 0; i < 8; i++) { const m = StudyTimer.dayKey(StudyReport.addDays(Date.parse(mon + 'T12:00'), i * 7)), x = SP.week(m), o = W[m] || {};
        const b = el('button', { class: 'pu-row td-p' + (i ? '' : ' now'), onclick: () => this.weekMenu(b, m) }, el('span', {}, this.range(m)), el('b', {}, x ? x.name : 'Sem plano'), el('small', {}, o.days ? 'mudada só nesta' : o.plan ? 'só nesta semana' : x && x.per ? 'período' : x && x.pos != null ? `${x.pos + 1}ª do ciclo` : ''), iconEl('chevRight')); list.append(b); } left.append(H('Próximas semanas'), list); }
    const today = SP.dk(Date.now()), L = SP.periods().slice().sort((a, b) => (a.from < b.from ? -1 : 1)), pl = el('div', { class: 'pu-list' }, ...L.map((x) => { const st = x.to < today ? 'terminou' : x.from > today ? '' : 'valendo agora', b = el('button', { class: 'pu-row per td-p' + (st === 'valendo agora' ? ' now' : ''), 'data-pid': x.id, onclick: () => this.perPop(b, x) }, el('span', {}, el('b', {}, x.name), el('small', {}, `${this.day(x.from)} a ${this.day(x.to)}${st ? ', ' + st : ''}`)), el('small', {}, nm(x.plan) === x.name ? '' : nm(x.plan)), iconEl('chevRight')); return b; }));
    return el('div', { class: 'pu-2' }, left, el('section', {}, H('Períodos'), el('p', { class: 'np-p' }, L.length ? 'Nos dias de um período vale o plano dele. Quando acaba, o ciclo recomeça da 1ª semana.' : 'Férias ou semana de provas com um plano próprio, por cima do ciclo.'), pl, el('button', { class: 'cf-more pu-new td-p', onclick: () => this.newPer() }, iconEl('plus'), 'Novo período')));
  },
  seqMenu(b, i) {
    const P = this.P(), C = P.cycle, mon = StudyPlan.monOf(Date.now()), w = StudyPlan.week(Date.now());
    menu(b, [...P.plans.map((p) => ({ label: p.name, icon: C.seq[i] === p.id ? 'check' : null, run: () => this.act(() => { C.seq[i] = p.id; }) })), '-',
      StudyPlan.cycleStart() && !(w && w.per) && !(w && w.pos === i) ? { label: 'Estou nesta semana agora', icon: 'bookmark', run: () => this.act(() => { C.anchors = (C.anchors || []).filter((a) => a.from !== mon); C.anchors.push({ from: mon, pos: i }); }, `O ciclo segue da ${i + 1}ª semana`) } : null,
      C.seq.length > 1 ? { label: 'Tirar do ciclo', icon: 'trash', run: () => this.act(() => { C.seq.splice(i, 1); }, 'Semana fora do ciclo') } : null].filter(Boolean));
  },
  weekMenu(b, m) {
    const P = this.P(), W = (P.weeks = P.weeks || {}), o = W[m] || {}, set = (v) => this.act(() => { if (v) W[m] = { plan: v }; else delete W[m]; }, v ? `${this.range(m)}: ${v === '-' ? 'descanso' : StudyPlan.plan(v).name}` : `${this.range(m)} volta ao ciclo`), ic = (v) => ((o.days ? '#' : o.plan || '') === v ? 'check' : null);
    menu(b, [{ label: 'Pelo ciclo', icon: ic(''), run: () => set('') }, ...P.plans.map((p) => ({ label: p.name, icon: ic(p.id), run: () => set(p.id) })), { label: 'Descanso, sem meta', icon: ic('-'), run: () => set('-') }, '-',
      { label: o.days ? 'Abrir a semana mudada' : 'Mudar os dias só desta semana', icon: 'pen', run: () => { if (!o.days) { const cur = StudyPlan.week(m); this.act(() => { W[m] = { ...o, days: clone(cur ? cur.days : {}) }; }); } this.wk = m; this.go('w', 1); } }]);
  },
  async newPer() {
    const n = await askText('Nome do período', 'Férias'); if (!n || !this.page) return; const name = n.trim(), P = this.P(), id = uid();
    this.act(() => { let p = P.plans.find((y) => y.name.toLowerCase() === name.toLowerCase()); if (!p) { const cur = StudyPlan.week(Date.now()); p = { id: uid(), name, days: clone(cur ? cur.days : {}) }; P.plans.push(p); } (P.periods = P.periods || []).push({ id, name, from: StudyPlan.dk(Date.now()), to: StudyPlan.dk(StudyReport.addDays(Date.now(), 30)), plan: p.id }); });
    const b = this.body.querySelector(`[data-pid="${id}"]`); if (b) this.perPop(b, P.periods.find((x) => x.id === id));
  },
  perPop(a, x) {
    const P = this.P(), box = el('div', { class: 'pu' }), draw = () => {
      box.innerHTML = ''; const nm = el('input', { class: 'np-in', value: x.name, 'aria-label': 'Nome do período', onchange: () => { if (nm.value.trim()) this.act(() => { x.name = nm.value.trim(); }); } });
      const dt = (k, t) => { const i = el('input', { type: 'date', class: 'pu-date', value: x[k], onchange: () => { const v = i.value; if (v) this.act(() => { x[k] = v; if (x.from > x.to) x[k === 'from' ? 'to' : 'from'] = v; }); draw(); } }); return el('label', {}, t, i); };
      box.append(nm, el('div', { class: 'pu-dts' }, dt('from', 'De'), dt('to', 'até')), el('h3', {}, 'Plano nesses dias'), el('div', { class: 'np-seg' }, ...P.plans.map((p) => el('button', { class: 'td-p', 'aria-pressed': String(x.plan === p.id), onclick: () => { this.act(() => { x.plan = p.id; }); draw(); } }, p.name))),
        el('div', { class: 'np-links' }, el('button', { class: 'td-p', onclick: () => { closePop(); this.sel = x.plan; this.wk = null; this.go('w', 1); } }, iconEl('pen'), 'Mudar os dias'), el('span', { class: 'td-sp' }), el('button', { class: 'td-p', onclick: () => { closePop(); this.act(() => { P.periods = P.periods.filter((y) => y.id !== x.id); }, `${x.name}: período apagado`); } }, iconEl('trash'), 'Apagar')));
    }; draw(); openPop(a, box);
  },

  /* ---------- o que é raro ---------- */
  more(b) {
    const P = this.P(), tg = this.view === 'w' ? this.target() : null, L = [];
    if (tg && tg.week) L.push({ label: 'Voltar esta semana ao ciclo', icon: 'undo', run: () => { const k = tg.week; this.act(() => { delete P.weeks[k]; this.wk = null; }, 'A semana voltou ao plano do ciclo'); } });
    if (tg && tg.p) L.push({ label: `Mudar o nome de "${tg.p.name}"`, icon: 'rename', run: async () => { const n = await askText('Nome do plano', tg.p.name); if (n && this.page) this.act(() => { tg.p.name = n.trim(); }); } });
    L.push({ label: tg ? `Novo plano a partir de "${tg.name}"` : 'Novo plano', icon: 'copy', run: async () => { const n = await askText('Nome do plano', 'Novo plano'); if (!n || !this.page) return; const p = { id: uid(), name: n.trim(), days: tg ? clone(tg.days) : {} }; this.act(() => { P.plans.push(p); this.sel = p.id; this.wk = null; }); this.go('w', 1); } });
    if (tg && tg.p && P.plans.length > 1) L.push({ label: 'Excluir este plano', icon: 'trash', danger: true, run: () => { const p = tg.p; this.act(() => { P.plans = P.plans.filter((x) => x !== p); P.cycle.seq = P.cycle.seq.filter((id) => id !== p.id); if (!P.cycle.seq.length) P.cycle.seq.push(P.plans[0].id); P.periods = (P.periods || []).filter((x) => x.plan !== p.id); this.sel = P.plans[0].id; }, `Plano "${p.name}" excluído`); } });
    L.push('-', { label: 'Corrigir metas de dias que passaram', icon: 'restore', run: () => this.past(b) }); menu(b, L);
  },
  /* v1.84: os dias que passaram guardam as metas que valiam neles (P.frozen); aqui dá para trocar pelas de outro plano */
  past(b) {
    const SP = StudyPlan, P = this.P(), y = SP.dk(Date.now() - 864e5); let id = P.plans[0].id; const inp = (v) => el('input', { type: 'date', class: 'pu-date', value: v, max: y }), from = inp(SP.dk(Date.now() - 7 * 864e5)), to = inp(y);
    const seg = el('div', { class: 'np-seg' }, ...[...P.plans.map((p) => [p.id, p.name]), ['-', 'Sem plano']].map(([k, n]) => el('button', { class: 'td-p', 'aria-pressed': String(k === id), onclick: (e) => { id = k; for (const z of seg.children) z.setAttribute('aria-pressed', String(z === e.currentTarget)); } }, n)));
    const go = () => { let a = from.value, z = to.value; if (!a || !z) return; if (a > z) [a, z] = [z, a]; if (z > y) z = y; closePop(); const p = SP.plan(id), F = (P.frozen = P.frozen || {}), old = clone(F); let n = 0, h0 = 0, h1 = 0;
      for (let t = Date.parse(a + 'T12:00'); SP.dk(t) <= z; t += 864e5) { const k = SP.dk(t), d = StudyReport.dayStart(t), v = [...StudyReport.within(d, StudyReport.addDays(d, 1))].reduce((s, [x, ms]) => s + (StudyReport.countable(x) ? ms : 0), 0); if (StudyReport.dayHit(k, v) > 0) h0++; F[k] = p ? clone(p.days[SP.dateOf(t).getDay()] || []) : 0; n++; if (StudyReport.dayHit(k, v) > 0) h1++; }
      SP.save(); Today.snack(`${n} ${n === 1 ? 'dia corrigido' : 'dias corrigidos'}, metas cumpridas: ${h0} para ${h1}`, () => { P.frozen = old; SP.save(); }); };
    openPop(b, el('div', { class: 'pu' }, el('h3', {}, 'Metas de dias que passaram'), el('p', { class: 'np-p' }, 'Os dias que passaram guardam a meta que valia neles. Troque pela de outro plano; o tempo estudado não muda.'), el('div', { class: 'pu-dts' }, el('label', {}, 'De', from), el('label', {}, 'até', to)), seg, el('div', { class: 'np-links' }, el('span', { class: 'td-sp' }), el('button', { class: 'td-p', onclick: go }, iconEl('check'), 'Aplicar'))));
  },
};
