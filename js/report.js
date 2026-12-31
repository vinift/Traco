'use strict';
/* ===== v2.31.0: aba "Relatório" (protótipo O, escolhido pelo usuário em 22/12/2026) =====
   Três partes com os nomes grandes em cima: Ritmo (tempo × plano, avisos, matérias), Acertos (últimas 8 semanas) e Dias (calendário,
   sessões do dia, melhor horário). As contas e as listas longas do ⋮ continuam no StudyReport (js/studyreport.js).
   Um gesto = um significado: arrastar a tela de lado troca o período (rolagem nativa, swipe); arrastar nas barras lê o dia (scrub); as pontas da sessão
   escolhida ajustam o horário (handle). Tocar numa matéria destaca (hl). Nada é animado ao abrir o app.
   #rlRoot é um só: mora em #report (aba) ou numa página por cima da nota (open com a nota aberta). O DOM é reaproveitado (Today.sync). */
const RL_IC = { volta: '<path d="M9 6L4 11l5 5M4.500 11H14a5.500 5.500 0 0 1 0 11h-2"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', minus: '<path d="M5 12h14"/>', note: '<path d="M7 3h7l5 5v13H7zM14 3v5h5"/>', eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0"/>' };
const rlSvg = (n) => (TD_IC[n] ? tdSvg(n) : `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${RL_IC[n]}</svg>`);
const RL_WD = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'], RL_WL = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const RL_MO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const RL_KIND = { e: ['Estudo', 'book'], q: ['Questões', 'pen'], r: ['Erros', 'redo'], v: ['Revisão', 'hist'] };
const Report = {
  view: 'ritmo', unit: 'week', anchor: 0, month: 0, sel: null, day: 0, hl: null, ses: null, wi: null, mt: null, offs: false,
  _d: new Map(), _swT: 0, _mv: false, _tc: 0, _rd: {}, _v: 0, _vt: 0, _vx: 0, _go: null,

  /* ---------- números ---------- */
  /* 460 min → "7h40"; 45 → "45 min" */
  fm(ms) { const m = Math.round(ms / 60000), h = Math.floor(m / 60), r = m % 60; return h ? h + 'h' + (r ? String(r).padStart(2, '0') : '') : r + ' min'; },
  hm(t) { const d = new Date(t); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); },
  cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); },
  dow(t) { return (new Date(t).getDay() + 6) % 7; },
  today() { return StudyReport.dayStart(Date.now()); },
  kindOf(x) { return x.v ? 'v' : x.r ? 'r' : x.q ? 'q' : 'e'; },
  planOn(t = Date.now()) { return typeof StudyPlan !== 'undefined' && !!StudyPlan.week(t); },
  /* um dia: {v feito, g meta, rows: matéria → {e, q, v, ge, gq, gv}}; mesma divisão do StudyPlan.stats, dia a dia (a soma das barras bate com
     a das linhas): erros e revisão geral têm linha própria; revisão da matéria além da meta dela conta na geral, uma vez só */
  dayOf(a) {
    const c = this._d.get(a); if (c) return c; const R = StudyReport, b = R.addDays(a, 1), mid = a + 432e5, rows = new Map(), o = { a, b, v: 0, g: 0, rows };
    const get = (sb) => { let r = rows.get(sb.key); if (!r) rows.set(sb.key, (r = { key: sb.key, name: sb.name, color: sb.color, e: 0, q: 0, v: 0, ge: 0, gq: 0, gv: 0 })); return r; };
    const old = b <= this.first(); /* antes da 1ª sessão não havia meta a cumprir (o ano somava o plano de meses sem o app) */ const it = !old && typeof StudyPlan !== 'undefined' && !R.isPause(mid) ? StudyPlan.dayItems(mid) : null;
    for (const x of it || []) { const m = x.min * 60000; if (x.k === 'r') get(RV_SUBJ).ge += m; else if (x.k === 'v' && x.f === '*') get(RW_SUBJ).ge += m; else get(subjectOfNote('f:' + x.f))['g' + x.k] += m; }
    let all = 0; for (const [x, v] of R.within(a, b)) { o.v += v; if (x.r) get(RV_SUBJ).e += v; else if (x.v) { all += v; const sb = R.subj(x); if (sb.key !== '_v') get(sb).v += v; } else get(R.subj(x))[x.q ? 'q' : 'e'] += v; }
    if (all) { let used = 0; for (const r of rows.values()) if (r.key !== '_v' && r.v) { if (it) r.v = Math.min(r.v, r.gv); used += r.v; } if (all - used > 0) get(RW_SUBJ).e = all - used; }
    o.g = old ? 0 : R.goalMs(mid); this._d.set(a, o); return o;
  },
  /* soma de [a, b): {v, g, rows (com d = feito e gt = meta)} */
  agg(a, b) {
    const m = new Map(), o = { v: 0, g: 0 }; for (let t = a; t < b; t = StudyReport.addDays(t, 1)) { const D = this.dayOf(t); o.v += D.v; o.g += D.g; for (const r of D.rows.values()) { let c = m.get(r.key); if (!c) m.set(r.key, (c = { ...r, e: 0, q: 0, v: 0, ge: 0, gq: 0, gv: 0 })); for (const k of ['e', 'q', 'v', 'ge', 'gq', 'gv']) c[k] += r[k]; } }
    for (const c of m.values()) { c.d = c.e + c.q + c.v; c.gt = c.ge + c.gq + c.gv; } const sp = (c) => (c.key[0] === '_' ? 1 : 0);
    o.rows = [...m.values()].filter((c) => c.d >= 30000 || c.gt > 0).sort((p, q) => sp(p) - sp(q) || q.gt - p.gt || q.d - p.d || p.name.localeCompare(q.name, 'pt-BR')); return o;
  },
  /* período de Ritmo: {a, b, live, label, bk: barras [{a, b, lab, long}]} */
  range(unit = this.unit, t = this.anchor) {
    const R = StudyReport, { a, b } = R.range(unit, t), now = Date.now(), A = new Date(a), Z = new Date(b - 1), live = now >= a && now < b, bk = [], y = A.getFullYear() !== new Date().getFullYear() ? ' de ' + A.getFullYear() : ''; let label;
    if (unit === 'week') { const last = R.addDays(R.range('week', now).a, -7); label = live ? 'Esta semana' : a === last ? 'Semana passada' : a === R.range('week', now).b ? 'Próxima semana' : A.getDate() + (A.getMonth() !== Z.getMonth() ? ' ' + RL_MO[A.getMonth()].slice(0, 3) : '') + ' a ' + Z.getDate() + ' ' + RL_MO[Z.getMonth()].slice(0, 3); for (let i = 0, d = a; i < 7; i++, d = R.addDays(d, 1)) bk.push({ a: d, b: R.addDays(d, 1), lab: RL_WD[i], long: RL_WL[i] + ', ' + new Date(d).getDate() }); }
    else if (unit === 'month') { label = this.cap(RL_MO[A.getMonth()]) + y; for (let s = a; s < b; ) { const e = Math.min(b, R.addDays(s, 7 - this.dow(s))), d1 = new Date(s).getDate(), d2 = new Date(e - 1).getDate(); bk.push({ a: s, b: e, lab: d1 === d2 ? String(d1) : d1 + ' a ' + d2, long: d1 === d2 ? 'Dia ' + d1 : 'De ' + d1 + ' a ' + d2 }); s = e; } }
    else { label = String(A.getFullYear()); for (let m = 0; m < 12; m++) bk.push({ a: new Date(A.getFullYear(), m, 1).getTime(), b: new Date(A.getFullYear(), m + 1, 1).getTime(), lab: RL_MO[m].slice(0, 3), long: this.cap(RL_MO[m]) }); }
    return { a, b, live, fut: a > now, label, bk };
  },
  first() { const s = (StudyTimer.log.sessions || [])[0]; return s ? s.s : Date.now(); },
  /* respostas das últimas 8 semanas: total, por semana, por parte do dia e por matéria (cada uma com as semanas dela) */
  acc() {
    const QA = StudyTimer.log.qa || [], T = StudyTimer, R = StudyReport, k = QA.length + '|' + T.dayKey(Date.now()) + '|' + (typeof RevPlan !== 'undefined' && RevPlan._qi ? 1 : 0); if (this._acc && this._acc.k === k) return this._acc;
    const w0 = R.addDays(R.range('week', Date.now()).a, -49), nw = () => ({ ok: 0, d: 0, no: 0 }), real = (s) => s && !'~?_'.includes(s.key[0]), tot = nw(), wk = [], part = [nw(), nw(), nw()], S = new Map(), byId = new Map(), rev = typeof Tec !== 'undefined' ? Tec.rev() : new Map();
    const starts = Array.from({ length: 9 }, (_, i) => R.addDays(w0, i * 7)); for (let i = 0; i < 8; i++) wk.push(nw());
    const put = (o, x) => { if (!x[1]) o.no++; else if (x[5]) o.d++; else o.ok++; };
    for (const x of QA) if (x[8] && !byId.has(x[8])) { const s = T.ansSubj(x); if (real(s)) byId.set(x[8], s); } /* resposta dada no caderno de erros: a matéria vem do caderno de origem */
    for (const x of QA) {
      if (x[0] < w0) continue; put(tot, x); let i = 7; while (i > 0 && x[0] < starts[i]) i--; put(wk[i], x); const h = new Date(x[0]).getHours(); put(part[h < 5 ? 2 : h < 12 ? 0 : h < 18 ? 1 : 2], x);
      let s = T.ansSubj(x); if (!real(s)) s = byId.get(x[8]) || (rev.get(x[8]) || {}).subj; if (!real(s)) continue;
      let o = S.get(s.key); if (!o) S.set(s.key, (o = { key: s.key, name: s.name, color: s.color, ...nw(), wk: wk.map(nw) })); put(o, x); put(o.wk[i], x);
    }
    const fin = (o) => { o.n = o.ok + o.d + o.no; o.p = o.n ? Math.round(((o.ok + o.d) / o.n) * 100) : null; return o; }; fin(tot); wk.forEach(fin); part.forEach(fin);
    for (const s of S.values()) { fin(s); s.wk.forEach(fin); const w = typeof PFoco !== 'undefined' ? PFoco.folderW(s.name) : null; s.w = w; }
    return (this._acc = { k, tot, wk, starts, part, subs: [...S.values()].sort((p, q) => (q.w || 0) - (p.w || 0) || q.n - p.n), map: S });
  },

  /* ---------- montagem ---------- */
  root() {
    if (this.el) return this.el; const E = (this.E = {}), B = (ic, title, fn, cls = '') => el('button', { class: 'td-more td-p ' + cls, title, 'aria-label': title, html: rlSvg(ic), onclick: fn });
    E.tabs = el('nav', { class: 'shf-tabs', 'aria-label': 'Partes do relatório' }); for (const [k, n] of [['ritmo', 'Ritmo'], ['acertos', 'Acertos'], ['dias', 'Dias']]) E.tabs.append(el('button', { class: 'shf-tab', 'data-v': k, onclick: () => this.go(k) }, n));
    E.prev = B('left', 'Período anterior', () => this.step(-1)); E.next = B('right', 'Próximo período', () => this.step(1)); E.per = el('button', { class: 'rl-per td-p', title: 'Trocar o período', onclick: () => this.perMenu() });
    E.mv = el('div', { class: 'rl-mv' }); E.pv = el('div', { class: 'rl-pg hidden', 'aria-hidden': 'true', inert: '' }); E.nx = el('div', { class: 'rl-pg hidden', 'aria-hidden': 'true', inert: '' }); E.strip = el('div', { class: 'rl-strip' }, E.pv, el('div', { class: 'rl-cl' }, E.mv), E.nx); E.hs = el('div', { class: 'rl-hs' }, E.strip); E.sc = el('div', { class: 'rl-sc sw' }, E.hs); E.bar = el('div', { class: 'shf-sel', role: 'toolbar', 'aria-label': 'Ajustar' });
    this.el = el('div', { id: 'rlRoot', class: 'rl' }, el('header', { class: 'rl-head' }, E.tabs, el('span', { class: 'rl-pb' }, E.prev, E.per, E.next), B('dots', 'Mais opções', (e) => this.menu(e.currentTarget))), E.sc, E.bar);
    this.swipe(E.hs); setInterval(() => { if (this.shown() && !document.hidden && !this._mv && !this._tc && !this._hd) this.refresh(); }, 60000);
    return this.el;
  },
  shown() { return !!this.el && this.el.isConnected && this.el.offsetParent !== null; },
  /* aba (o topo é o da biblioteca) ou, com uma nota ou outra página aberta, por cima dela */
  open() {
    const L = Library; if (!$('#library').classList.contains('hidden') && !$('body > .settings-page')) { L.selecting = false; L.selected.clear(); L.query = ''; $('#libSearch').value = ''; $('.lib-top .search').classList.remove('open'); if (L.view !== 'rel') this.start(); L.view = 'rel'; L.render(); return; }
    if (this._page) this._page.remove(); const back = el('button', { class: 'cbtn round', title: 'Voltar', html: icon('arrowLeft'), onclick: () => { if (this.back()) return; this._page.remove(); this._page = null; if (L.view === 'rel') L.render(); } });
    this.start(); this._page = el('div', { class: 'settings-page rl-page' }, el('header', { class: 'sp-head' }, back, el('h1', {}, 'Relatório'), StudyTimer.widget(true)), this.root()); document.body.append(this._page); this.refresh();
  },
  start() { this.anchor = Date.now(); this.month = this.today(); this.day = this.today(); this.sel = this.hl = this.kd = this.ses = this.wi = null; if (this.E) this.E.sc.scrollTop = 0; },
  /* chamado pelo Library.render */
  render() {
    if (this._page) { if (App._held) App._held = App._held.filter((x) => x !== this._page); this._page.remove(); this._page = null; }
    const h = $('#report'), r = this.root(); if (r.parentNode !== h) h.append(r); this.refresh();
  },
  refresh() {
    if (!this.el || !this.el.isConnected) return; const T = StudyTimer;
    if (typeof StudyPlan === 'undefined' || !T.st || !T.log) { if (T._initP && !this._wp) { this._wp = 1; T._initP.then(() => { this._wp = 0; this.refresh(); }); } return; }
    try { StudyPlan.freezePast(); } catch (_) {} { const t = this.today(); if (!this.anchor || this._td !== t) this.start(); this._td = t; } /* 1ª vez ou virou o dia */ this._d.clear(); this._stk = null; this.paint();
    if (typeof RevPlan !== 'undefined' && !RevPlan.qiReady()) RevPlan.loadQ().then((ch) => { if (ch && this.shown()) { this._acc = null; this.paint(); } }).catch(() => {});
  },
  /* período que a parte mostra: {a, b, label, prev, next…} */
  calc() {
    const V = this.view, N = V === 'ritmo' ? this.range() : V === 'dias' ? { ...StudyReport.range('month', this.month) } : null; if (!N) return null; N.prev = N.a > this.first(); N.next = N.b <= Date.now() || (V === 'ritmo' && this.unit === 'week' && N.b < Date.now() + 56 * 864e5 && this.planOn(N.b + 432e5)); /* v2.51: com plano, as próximas semanas também abrem */
    if (V === 'dias') { const d = new Date(N.a); N.label = this.cap(RL_MO[d.getMonth()]) + (d.getFullYear() !== new Date().getFullYear() ? ' de ' + d.getFullYear() : ''); } return N;
  },
  /* nome do período e setas */
  head() { const E = this.E, N = this.nav; if (!N) return; Today.set(E.per, N.label); E.prev.disabled = !N.prev; E.next.disabled = !N.next; },
  /* dir = troca de página com movimento; top = altura da rolagem da que entra */
  paint(dir, top) {
    const E = this.E, V = this.view, sl = dir && Slide.begin(E.mv, top); try {
      for (const b of E.tabs.children) Shelf.cur(b, b.dataset.v === V); const pb = E.per.parentNode; pb.classList.toggle('hidden', V === 'acertos');
      this.nav = this.calc(); this.head();
      for (const k of ['ritmo', 'acertos', 'dias']) { if (E[k]) E[k].root.classList.toggle('hidden', k !== V); if (k === V) { if (!E[k]) { E[k] = this['mk_' + k](); E.mv.append(E[k].root); } this['up_' + k](E[k]); } }
      this.paintBar(); this.sides();
    } catch (e) { logError(e, 'relatório'); } if (sl) Slide.run(dir);
  },
  go(v, key) { Slide.end(); const o = ['ritmo', 'acertos', 'dias'], d = o.indexOf(v) - o.indexOf(this.view); if (!d) return; this.view = v; this.ses = null; this.pop = null; if (v !== 'ritmo') this.hl = this.kd = null; this.mt = key || null; this.paint(d, 0); },
  step(n) { if (this._mv) return; Slide.end(); const N = this.nav; if (!N || !(n < 0 ? N.prev : N.next)) return; this.shift(n); this.paint(n); },
  /* só o estado: um período para trás ou para a frente */
  shift(n) {
    const N = this.nav, R = StudyReport; this.pop = null;
    if (this.view === 'dias') { const d = new Date(N.a); d.setMonth(d.getMonth() + n, 1); this.month = d.getTime(); const M = R.range('month', this.month); this.day = Math.min(this.today(), R.addDays(M.b, -1)); this.ses = null; this.offs = false; }
    else { const d = new Date(N.a); if (this.unit === 'week') d.setDate(d.getDate() + 7 * n); else if (this.unit === 'month') d.setMonth(d.getMonth() + n, 1); else d.setFullYear(d.getFullYear() + n); this.anchor = d.getTime(); this.sel = null; }
  },
  back() { if (!this.ses && !(this.mt && this.view === 'acertos') && !this.hl && !this.kd) return false; this.ses = this.mt = this.hl = this.kd = null; this.paint(); return true; },
  tap(f) { return (e) => { if (Date.now() - this._swT > 90) f(e); }; },

  /* v2.38.1: arrastar de lado = rolagem nativa (.rl-hs). Antes a página seguia o pointermove, e no tablet ele só chega umas 8 vezes por segundo
     dentro de uma área que rola: a página andava aos saltos. Agora quem acompanha o dedo é o navegador; o período de antes (.pv) e o de depois (.nx)
     ficam prontos ao lado, pintados com calma em outra cópia das peças (fill). Soltou → release: a faixa termina o caminho por transform
     (mais de 8% da largura, ou um arrasto rápido, troca) e finish repinta a do meio e recentraliza na mesma tarefa (não se vê).
     [data-ns] = áreas em que o arrasto é outra coisa (touch-action: pan-y). */
  swipe(h) {
    const off = () => { this._tc = 0; if (this._mv) this.release(); };
    h.addEventListener('touchstart', (e) => { this._tc = touchIn(e, h); touchOff(e.target, h, (x, n) => { if (!n) off(); }); if (this._go) this.finish(); }, { passive: true }); /* ouvido no próprio alvo: se ele sair da tela no meio, o fim do toque ainda chega */
    h.addEventListener('scroll', () => {
      if (this._go) return; const d = this.shiftX(), t = performance.now(), dt = t - this._vt; if (dt > 4) { this._v = dt > 200 ? 0 : this._v * 0.4 + ((d - this._vx) / dt) * 0.6; this._vt = t; this._vx = d; } if (Math.abs(d) <= 1) { if (!this._tc && this._mv) this.wait(); return; }
      this._mv = true; this._swT = Date.now(); if (Slide.s) Slide.end(); const n = Math.sign(d); if (!this._rd[n]) this.fill(n); if (!this._tc) this.wait();
    }, { passive: true });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (this._go) this.finish(); if (!this._mv) this.center(); }).observe(h);
  },
  mid() { return this.E.pv.classList.contains('hidden') ? 0 : this.E.hs.clientWidth; },
  shiftX() { return this.E.hs.scrollLeft - this.mid(); },
  center() { const h = this.E.hs, m = this.mid(); if (h.clientWidth && Math.abs(h.scrollLeft - m) > 0.5) h.scrollLeft = m; },
  wait() { clearTimeout(this._st); this._st = setTimeout(() => { if (!this._tc && this._mv && !this._go) this.release(); }, 120); }, /* rede de segurança: rolou e parou sem o fim do toque chegar */
  /* .go tira a rolagem da faixa (corta o embalo do navegador) e o transform assume da mesma posição */
  release() {
    const E = this.E, h = E.hs, W = h.clientWidth, m = this.mid(), d = this.shiftX(), n = Math.sign(d), N = this.nav; if (this._go) return; if (!W || !N) { this._mv = false; return this.center(); }
    const v = performance.now() - this._vt > 100 ? 0 : this._v * n, can = n < 0 ? N.prev : n > 0 && N.next, k = can && (Math.abs(v) > 0.35 ? v > 0 && Math.abs(d) > 16 : Math.abs(d) > W * 0.08) ? n : 0, left = Math.abs(k * W - d); clearTimeout(this._st); this._go = { k, a: null };
    if (k) Today.set(E.per, (k < 0 ? E.pv : E.nx)._lab || N.label); if (Today.calm() || left < 1) return this.finish(); const tx = (x) => `translate3d(${-x}px,0,0)`, ms = clamp(140 + (left / W) * 180, 160, 300); h.classList.add('go'); E.strip.style.translate = -m + 'px';
    const a = (this._go.a = E.strip.animate([{ transform: tx(d) }, { transform: tx(k * W) }], { duration: ms, easing: 'cubic-bezier(.25,.7,.3,1)', fill: 'both' })), g = this._go, fim = () => { if (this._go === g) this.finish(); }; a.onfinish = fim; setTimeout(fim, ms + 150); requestAnimationFrame(() => requestAnimationFrame(() => { if (this._go === g) this.thaw(); }));
  },
  /* embalo cortado: a faixa volta a rolar (parada no meio) já durante a animação, para o próximo arrasto pegar */
  thaw() { const h = this.E.hs; if (!h.classList.contains('go')) return; h.classList.remove('go'); this.E.strip.style.translate = ''; h.scrollLeft = this.mid(); },
  finish() {
    const g = this._go, mv = this.E.mv; if (!g) return; this._go = null; if (g.a) { g.a.onfinish = null; g.a.cancel(); } this.thaw(); this._mv = false; this._v = 0; if (!g.k) { this.center(); return this.head(); }
    mv.classList.add('q'); this.shift(g.k); this.paint(); void mv.offsetWidth; mv.classList.remove('q'); this.wait2(80);
  },
  /* depois de cada pintura: mostra só os vizinhos que existem e marca para refazer */
  sides() { const E = this.E, N = this.nav; this._rd = {}; if (this._mv) return; E.pv.classList.toggle('hidden', !(N && N.prev)); E.nx.classList.toggle('hidden', !(N && N.next)); this.center(); this.wait2(420); },
  wait2(ms) { clearTimeout(this._pt); this._pt = setTimeout(() => { if (!this.nav || !this.shown()) return; if (this._mv || this._tc || this._hd || Slide.s) return this.wait2(300); const n = [1, -1].find((n) => !this._rd[n] && (n < 0 ? this.nav.prev : this.nav.next)); if (n) { this.fill(n); this.wait2(30); } }, ms); },
  /* pinta o vizinho n sem mexer no que está na tela: muda o estado, desenha em outra cópia das peças e devolve o estado */
  fill(n) {
    const V = this.view, P = n < 0 ? this.E.pv : this.E.nx, K = ['anchor', 'month', 'day', 'sel', 'ses', 'offs', 'pop', 'hl', 'kd', 'nav', 'A', 'B', '_si', '_win'], was = K.map((k) => this[k]); this._rd[n] = 1; if (!this.nav) return;
    try { this.shift(n); this.nav = this.calc(); P._lab = this.nav.label; const S = P._v || (P._v = {}); if (!S[V]) { S[V] = this['mk_' + V](); if (!P.firstChild) P.append(el('div', { class: 'rl-mv' })); P.firstChild.append(S[V].root); } for (const k in S) S[k].root.classList.toggle('hidden', k !== V); this['up_' + V](S[V]); }
    catch (e) { logError(e, 'relatório: vizinho'); } finally { K.forEach((k, i) => (this[k] = was[i])); }
  },
  perMenu() {
    const b = this.E.per; if (this.view === 'ritmo') return menu(b, [['week', 'Semana'], ['month', 'Mês'], ['year', 'Ano']].map(([u, label]) => ({ label: (u === this.unit ? '✓ ' : '') + label, run: () => { this.unit = u; this.anchor = Date.now(); this.sel = null; this.paint(1); } })));
    const L = [], f = this.first(), d = new Date(this.today()); d.setDate(1); for (let i = 0; i < 12 && StudyReport.range('month', d.getTime()).b > f; i++) { const t = d.getTime(), v = this.agg(t, StudyReport.range('month', t).b).v; L.push({ label: `${this.cap(RL_MO[d.getMonth()])}${d.getFullYear() !== new Date().getFullYear() ? ' de ' + d.getFullYear() : ''}, ${this.fm(v)}`, run: () => { const old = this.month; this.month = t; const M = StudyReport.range('month', t); this.day = Math.min(this.today(), StudyReport.addDays(M.b, -1)); this.ses = null; this.paint(t < old ? -1 : 1); } }); d.setMonth(d.getMonth() - 1); }
    menu(b, L);
  },
  /* o que é raro fica aqui */
  menu(b) {
    const R = StudyReport, dias = this.view === 'dias', t = (dias ? this.day : this.today()) + 432e5, on = R.isPause(t), hoje = t - 432e5 === this.today(), nm = hoje ? 'hoje' : 'o dia ' + new Date(t).getDate(), at = dias ? { unit: 'month', anchor: this.month } : { unit: this.unit, anchor: this.anchor }, pl = StudyPlan.active() || this.planOn();
    menu(b, [{ label: pl ? 'Editar o plano' : 'Montar um plano de estudos', icon: 'checklist', run: () => StudyPlan.open(() => this.refresh()) }, ...(pl ? [] : [{ label: 'Metas de estudo', icon: 'timer', run: () => R.goalsDialog(() => this.refresh()) }]),
      { label: 'Temas para reler', icon: 'redo', run: () => RevUI.open() }, '-',
      { label: 'Notas mais estudadas', icon: 'file', run: () => R.open({ tab: 'notes', ...at }) }, { label: 'Questões por período', icon: 'pen', run: () => R.open({ tab: 'quest', ...at }) }, { label: 'Horários da semana', icon: 'clock', run: () => R.open({ tab: 'hours', ...at }) }, '-',
      { label: 'Lista de sessões', icon: 'list', run: () => R.open({ tab: 'sess', ...at }) }, { label: 'Selecionar sessões', icon: 'checkSq', run: () => R.open({ tab: 'sess', select: true, ...at }) },
      { label: on ? `Tirar a pausa: ${nm} volta a contar` : `Marcar ${nm} como dia de pausa`, icon: 'calDate', run: () => { R.togglePause(t); this.refresh(); Today.snack(on ? 'Pausa removida' : 'Dia de pausa: não quebra a sequência', () => { R.togglePause(t); this.refresh(); }); } }]);
  },
  h2(t, ...k) { return el('div', { class: 'rl-h2' }, el('h2', {}, t), ...k); },
  btn(ic, txt, fn, cls = '') { const b = el('button', { class: 'rl-btn td-p ' + cls, onclick: this.tap((e) => fn(e && e.currentTarget)) }); b.innerHTML = rlSvg(ic); b.append(el('span', {}, txt)); return b; },

  /* ---------- Ritmo ---------- */
  mk_ritmo() {
    const E = {}; E.big = el('b', {}); E.of = el('span', {}); E.s1 = el('p', { class: 'rl-say fx' }); E.s2 = el('p', { class: 'rl-sub fx' }); E.bars = el('div', { class: 'rl-bars', role: 'group', 'aria-label': 'Tempo por dia', 'data-ns': 1 }); E.cur = el('i', { class: 'rl-cur', 'aria-hidden': 'true' }); E.bw = el('div', { class: 'rl-bw' }, E.cur, E.bars); E.dt = el('b', {}); E.ds = el('span', {}); E.dj = el('button', { class: 'rl-btn txt td-p rl-dj' }); E.dl = el('div', { class: 'rl-dl' }); E.day = el('div', { class: 'rl-day' }, el('div', { class: 'rl-dt' }, el('p', { 'aria-live': 'polite' }, E.dt, E.ds), el('span', { class: 'td-sp' }), E.dj), E.dl); E.wt = el('span', { class: 'rl-wl', 'aria-live': 'polite' }); E.wb = this.mk_w8('Tempo por semana'); E.mix = this.mk_ring(); E.subs = el('div', { class: 'rl-subs' }); E.leg = el('small', {}, 'A marca é o plano');
    E.root = el('div', { class: 'rl-v' }, el('div', { class: 'rl-2' }, el('section', {}, el('p', { class: 'rl-big' }, E.big, E.of), E.s1, E.s2, E.bw, E.day), el('section', {}, this.h2('Últimas 8 semanas', el('span', { class: 'td-sp' }), E.wt), E.wb.parentNode, E.mix)), this.h2('Matérias', el('span', { class: 'td-sp' }), E.leg), E.subs);
    this.scrub(E.bars, (i) => { if (i !== this._si) { const d = i - this._si; this.sel = i; this.bars(E, d); } }); /* o dedo corre pelas barras e abre cada dia */
    let h0 = null; this.scrub(E.wb, (i) => { this.hl = h0; this.toWeek(i); }, () => { h0 = this.hl; }); return E; /* a matéria escolhida continua ao passar por uma semana sem ela */
  },
  /* o dedo corre por um grupo de barras: fn(i). Com `start`, só depois de andar 8 px de lado (toque = clique da barra): para o que muda a tela toda,
     senão começar a rolar em cima dela já mudaria */
  scrub(box, fn, start) {
    let g = null; const at = (e) => { const b = box.getBoundingClientRect(), n = box.children.length; if (n) fn(clamp(Math.floor(((e.clientX - b.left) / b.width) * n), 0, n - 1)); };
    box.addEventListener('pointerdown', (e) => { g = { x: e.clientX, on: !start }; if (g.on) at(e); });
    box.addEventListener('pointermove', (e) => { if (!g || !e.buttons) return; if (!g.on) { if (Math.abs(e.clientX - g.x) < 8) return; g.on = true; start(); } at(e); });
  },
  up_ritmo(E) {
    const N = this.nav, A = this.agg(N.a, N.b), R = StudyReport, t0 = this.today(), now = Date.now(), set = Today.set.bind(Today), pl = this.planOn(Math.min(now, N.a + 432e5)) || this.planOn(), P = pl ? 'plano' : 'meta', do_ = pl ? 'do plano' : 'da meta', fm = this.fm.bind(this); this.A = A;
    if (this.hl && !A.rows.some((r) => r.key === this.hl)) this.hl = null;
    set(E.big, fm(N.fut ? A.g : A.v)); set(E.of, N.fut ? 'no plano' : A.g ? 'de ' + fm(A.g) : '');
    /* está no ritmo? O dia de hoje só conta contra quando acaba */
    const past = N.live ? this.agg(N.a, t0) : A, D0 = N.live ? this.dayOf(t0) : null, cur = past.v - past.g; let s1, s2 = '';
    if (N.live && !past.g && !past.v) s1 = D0.g ? `${fm(D0.v)} de ${fm(D0.g)} hoje` : 'Começando agora'; else s1 = !A.g ? '' : Math.abs(cur) < 3e5 ? `No ritmo ${do_}` : `${fm(Math.abs(cur))} ${cur < 0 ? 'abaixo' : 'acima'} ${do_}${N.live ? ' até ontem' : ''}`;
    if (N.live && A.g) {
      let left = 0, rest = 0; for (let t = t0; t < N.b; t = R.addDays(t, 1)) { const g = this.dayOf(t).g; if (g) { left++; rest += t === t0 ? Math.max(0, g - D0.v) : g; } }
      const need = Math.max(0, A.g - A.v), per = Math.ceil(need / Math.max(1, left) / 3e5) * 3e5, nm = { week: 'a semana', month: 'o mês', year: 'o ano' }[this.unit];
      s2 = need < 30000 ? `${this.cap(P)} já fechad${pl ? 'o' : 'a'}. ` : !left ? '' : per <= Math.max(6e5, (rest / left) * 1.5) ? `Para fechar ${nm}: ${fm(per)} por dia, contando hoje. ` : `Fechar ${nm} já não cabe. Seguindo ${pl ? 'o plano' : 'a meta'}, termina em ${fm(A.v + rest)}. `;
    }
    if (N.fut) { const w = StudyPlan.week(N.a + 432e5), top = N.bk.map((b) => [b, this.dayOf(b.a).g]).sort((x, y) => y[1] - x[1])[0]; s1 = w ? w.name + (w.pos != null ? `, ${w.pos + 1}ª semana do ciclo` : '') : ''; s2 = top && top[1] ? `Dia mais cheio: ${top[0].long.split(',')[0].toLowerCase()}, ${fm(top[1])}.` : ''; } /* v2.51: semana que ainda vem = só o plano */
    if (!N.fut && !A.v && !A.g) s2 = 'O tempo conta com o cronômetro rodando.';
    set(E.s1, s1); set(E.s2, s2); this.bars(E, this._mo); this.weeks(E); this.ring(E); E.leg.classList.toggle('hidden', N.fut || !A.rows.some((r) => r.gt));
    const kd = this.kd, dn = (r) => (kd ? this.kdOf(r) : r.d), gl = (r) => (kd ? this.kdOf(r, 1) : r.gt), mx = Math.max(1, ...A.rows.map((r) => Math.max(r.d, r.gt))), Q = this.acc().map, w = (v) => (v / mx) * 100;
    Today.sync(E.subs, A.rows, (r) => { const n = el('div', { class: 'rl-sr' }, el('button', { class: 'rl-sb td-p', onclick: this.tap(() => { this.hl = this.hl === r.key ? null : r.key; this.paint(); }) }, el('i', { class: 'td-dot' }), el('b', {}), el('span', { class: 'rl-tr' }, el('i', {}), el('u', {}), el('small', {})), el('span', { class: 'rl-sv' }, el('b', {}), el('small', {})), el('span', { class: 'rl-sp' })), el('button', { class: 'rl-btn td-p rl-see' })), b = n.firstChild; n._ = { b, dot: b.children[0], nm: b.children[1], bar: b.children[2].children[0], mk: b.children[2].children[1], det: b.children[2].children[2], v: b.children[3].firstChild, g: b.children[3].lastChild, p: b.children[4], see: n.lastChild }; return n; }, (n, r) => {
      const _ = n._, on = this.hl === r.key, q = Q.get(r.key); n.className = 'rl-sr' + (on ? ' on' : this.hl || (kd && !dn(r) && !gl(r)) ? ' dim' : ''); _.b.setAttribute('aria-pressed', on); _.dot.style.background = _.bar.style.background = r.color; set(_.nm, r.name); _.bar.style.width = `max(3px, ${w(N.fut ? gl(r) : dn(r))}%)`; _.bar.style.opacity = N.fut ? 0.5 : ''; _.mk.style.display = gl(r) && !N.fut ? '' : 'none'; _.mk.style.left = w(gl(r)) + '%'; set(_.v, fm(N.fut ? gl(r) : dn(r))); set(_.g, gl(r) && !N.fut ? ' de ' + fm(gl(r)) : '');
      const ks = r.key === '_r' || r.key === '_v' ? [] : [['Estudo', r.e, r.ge], ['questões', r.q, r.gq], ['revisão', r.v, r.gv]].filter((x) => x[1] >= 30000 || x[2]); set(_.det, on ? this.cap(ks.map(([k, v, g]) => N.fut ? `${k} ${fm(g)}` : `${k} ${fm(v)}${g ? ' de ' + fm(g) : ''}`).join(', ')) : '');
      const er = r.key === '_r' && typeof Tec !== 'undefined' ? StudyPlan.pending().length : 0, lab = r.key === '_r' ? (er ? `${er} para refazer` : 'Abrir') : r.key === '_v' ? 'O que revisar' : q && q.n ? `${q.p}% de acerto` : ''; set(_.p, r.key[0] === '_' ? (er ? lab : '') : lab); _.p.classList.toggle('hidden', on); _.see.classList.toggle('hidden', !on || !lab);
      if (on && lab) { _.see.innerHTML = ''; _.see.append(lab); _.see.insertAdjacentHTML('beforeend', rlSvg('right')); _.see.onclick = this.tap(() => (r.key === '_r' ? this.errBook() : r.key === '_v' ? RevPlan.recent() : this.go('acertos', r.key))); }
    });
    if (E.fac) E.fac.remove(); E.fac = Disc.report(); if (E.fac) E.subs.after(E.fac); /* v2.82.0 */
    if (!A.rows.length) E.subs.append(this.none(Store.folders.some((f) => f.subject) ? 'Nada estudado neste período.' : 'Marque pastas como matéria (segure o nome da pasta, Mais, "Marcar como matéria") para ver o tempo de cada uma.')); else E.subs.querySelectorAll('.rl-none').forEach((n) => n.remove());
  },
  none(t) { return el('p', { class: 'rl-none' }, t); },
  /* dir = o usuário trocou de dia (anima); sem dir, só desenha */
  bars(E, dir) {
    const N = this.nav, H = 150, now = Date.now(), ni = N.bk.findIndex((b) => now >= b.a && now < b.b), fm = this.fm.bind(this), t0 = this.today(), si = this.sel != null && N.bk[this.sel] ? this.sel : ni >= 0 ? ni : N.fut ? 0 : N.bk.length - 1; this._si = si;
    const D = N.bk.map((b) => this.agg(b.a, b.b)), mx = Math.max(1, ...D.map((d) => Math.max(d.v, d.g))) * 1.04 /* só o feito e a marca do plano: ele não quis o que ainda falta no gráfico (25/12) */;
    E.cur.style.setProperty('--n', N.bk.length); E.cur.style.setProperty('--i', si);
    Today.sync(E.bars, N.bk.map((b, i) => ({ key: i, b, i })), (x) => el('button', { onclick: () => { if (this._si !== x.i) { const d = x.i - this._si; this.sel = x.i; this.bars(E, d); } } }, el('span', { class: 'rl-st' }), el('u', {}), el('small', {})), (n, { b, i }) => {
      const d = D[i];
      n.className = (i === si ? 'on' : '') + (N.bk.length > 7 ? ' thin' : ''); n.setAttribute('aria-pressed', i === si); n.setAttribute('aria-label', `${b.long}: ${fm(d.v)}${d.g ? ' de ' + fm(d.g) : ''}`);
      this.pile(n.children[0], this.split(this.A.rows, d.rows), H / mx);
      const u = n.children[1]; u.style.bottom = 30 + (d.g / mx) * H - 1 + 'px'; u.style.opacity = d.g ? (b.a > t0 ? 0.3 : 0.75) : 0; Today.set(n.children[2], b.lab);
    });
    this.dayBox(E, D, si, dir);
  },

  /* tempo de um tipo (estudo, questões, revisão e erros) numa linha; g = o do plano */
  kdOf(r, g) { const k = this.kd; return !r ? 0 : r.key === '_v' || r.key === '_r' ? (k === 'v' ? (g ? r.gt : r.d) : 0) : r[(g ? 'g' : '') + k]; },
  /* v2.85.0: pedaços de uma barra, para todos os gráficos: o que está escolhido (matéria, tipo ou os dois) vai para a base, na cor cheia, e o resto
     fica claro em cima: aí dá para comparar as barras */
  split(base, rows) {
    const by = new Map(rows.map((r) => [r.key, r])), hl = this.hl, kd = this.kd, up = [], dn = []; if (kd) this._k2 = 1;
    for (const { key, color: c } of base) { const x = by.get(key), d = x ? x.d : 0, on = hl && key !== hl ? 0 : kd ? this.kdOf(x) : d, z = d - on, m = on >= 30000 || z < 30000; (m ? up : dn).push({ key, c, v: m ? on : z, o: m ? 1 : 0.22 }); if (this._k2) dn.push({ key: key + '~', c, v: m && z >= 30000 ? z : 0, o: 0.22 }); }
    return [...up, ...dn].map((x) => (x.v < 30000 ? { ...x, v: 0 } : x));
  },
  /* desenha os pedaços empilhados; no DOM a ordem é fixa, porque um nó que muda de lugar perde a transição */
  pile(st, L, k) {
    let y = 0; const top = L.map((x) => x.v > 0).lastIndexOf(true); L.forEach((x, j) => { x.y = y; x.h = x.v > 0 ? Math.max(3, x.v * k - 2) : 0; x.r = j === top ? '5px 5px 0 0' : '0'; if (x.h) y += x.h + 2; });
    Today.sync(st, L.slice().sort((p, q) => (p.key < q.key ? -1 : 1)), () => el('i', {}), (n, x) => { const s = n.style; s.background = x.c; s.bottom = x.y + 'px'; s.height = x.h + 'px'; s.borderRadius = x.r; s.opacity = x.o; });
  },

  /* ---------- v2.51: o dia da barra tocada, matéria por matéria (pedido de 25/12/2026: ver o que tem de fazer em cada dia, com as cores das matérias) ----------
     Cada linha = uma barra na cor da matéria, um pedaço por tipo (na mesma ordem dos tempos à direita): cheio = feito, claro = falta. */
  dayRows(b, d) {
    const one = StudyReport.addDays(b.a, 1) === b.b, t0 = this.today(), hj = one && b.a === t0, rec = hj && typeof RevDay !== 'undefined' ? RevDay.today() : null, by = new Map(d.rows.map((r) => [r.key, r])), out = [], ord = one ? [...this.dayOf(b.a).rows.keys()] : d.rows.map((r) => r.key);
    const seg = (k, ic, nm, dn, g, c) => ({ k, ic, nm, d: dn, g, c }), rv = (f, c, r) => { /* revisão de hoje já dividida em cartões e releitura */ if (!rec || !rec.s[f]) return r[0] >= 30000 || r[1] > 0 ? [seg('v', 'hist', 'revisão', r[0], r[1], c)] : []; return ['c', 'l'].map((k) => { const p = RevDay.part(rec, k, f); return seg(k, RevDay.IC[k], k === 'c' ? 'cartões' : 'releitura', p.d, p.hit ? Math.min(p.g, p.d) : p.g, c); }); };
    for (const k of ord) { const r = by.get(k); if (!r || k === '_r' || k === '_v') continue; out.push({ key: k, name: r.name, color: r.color, segs: [seg('e', 'book', 'estudo', r.e, r.ge, r.color), seg('q', 'pen', 'questões', r.q, r.gq, r.color), ...rv(k, r.color, [r.v, r.gv])] }); }
    const v = by.get('_v'), e = by.get('_r'); if (v || e) { const V = rv('*', RW_SUBJ.color, v ? [v.d, v.gt] : [0, 0]); out.push({ key: '_v', name: 'Revisar', color: RW_SUBJ.color, segs: [...V.slice(0, 1), ...(e ? [seg('r', 'redo', 'erros', e.d, e.gt, RV_SUBJ.color)] : []), ...V.slice(1)] }); }
    for (const o of out) { o.segs = o.segs.filter((x) => x.d >= 30000 || x.g >= 30000); o.w = o.segs.reduce((n, x) => n + Math.max(x.d, x.g), 0); } return out.filter((o) => o.segs.length);
  },
  dayBox(E, D, si, dir) {
    const N = this.nav, b = N.bk[si], d = D[si], fm = this.fm.bind(this), set = Today.set.bind(Today), t0 = this.today(), R = StudyReport, wk = this.unit === 'week', fut = b.a > t0, hj = wk && b.a === t0, L = this.dayRows(b, d), mx = Math.max(1, ...L.map((o) => o.w));
    const rel = !wk ? '' : hj ? 'Hoje' : b.a === R.addDays(t0, 1) ? 'Amanhã' : b.a === R.addDays(t0, -1) ? 'Ontem' : '', left = Math.max(0, d.g - d.v), nm = wk ? b.long.replace(',', '') : b.long;
    set(E.dt, rel ? `${rel}, ${nm.toLowerCase()}` : nm); set(E.ds, fut ? (d.g ? fm(d.g) + ' no plano' : 'descanso') : d.g ? `${d.v >= 30000 ? fm(d.v) : 'nada'} de ${fm(d.g)}${hj && left >= 30000 && d.v >= 30000 ? `, faltam ${fm(left)}` : ''}` : d.v >= 30000 ? fm(d.v) : 'descanso');
    /* atalho: de hoje para amanhã (no domingo, abre a próxima semana); de qualquer outro dia, de volta para hoje */
    const can = wk && (!hj || si < N.bk.length - 1 || N.next); E.dj.classList.toggle('hidden', !can); if (can) { const k = hj ? 'Amanhã' : 'Hoje'; if (E.dj._k !== k + fut) { E.dj._k = k + fut; E.dj.innerHTML = ''; E.dj.append(el('span', {}, k)); E.dj.insertAdjacentHTML(fut ? 'afterbegin' : 'beforeend', rlSvg(fut ? 'left' : 'right')); } E.dj.onclick = this.tap(() => this.toDay(E, hj ? R.addDays(t0, 1) : t0)); }
    const calm = !dir || Today.calm(), was = new Map(); if (!calm) for (const n of E.dl.children) if (n._key) was.set(n._key, { y: n.offsetTop, s: new Map([...n._.b.children].map((g) => [g._key, [g.offsetLeft, g.offsetWidth]])) });
    E.dl.style.minHeight = Math.max(1, ...N.bk.map((x, i) => this.dayRows(x, D[i]).length)) * 44 + 'px'; /* o resto da tela não pula de um dia para o outro */
    E.dl.querySelectorAll('.rl-none').forEach((n) => n.remove());
    Today.sync(E.dl, L, () => { const n = el('button', { class: 'rl-dr td-p' }, el('i', { class: 'td-dot' }), el('b', {}), el('span', { class: 'rl-db' }), el('span', { class: 'rl-dk' })); n._ = { dot: n.children[0], nm: n.children[1], b: n.children[2], k: n.children[3] }; return n; }, (n, o) => {
      const _ = n._, on = this.hl === o.key; _.dot.style.background = o.color; set(_.nm, o.name); n.className = 'rl-dr td-p' + (this.hl && !on ? ' dim' : ''); n.setAttribute('aria-pressed', on); n.onclick = this.tap(() => { this.hl = on ? null : o.key; this.paint(); }); n.setAttribute('aria-label', `${o.name}: ` + o.segs.map((x) => `${x.nm} ${fut ? fm(x.g) : fm(x.d) + (x.g ? ' de ' + fm(x.g) : '')}`).join(', '));
      Today.sync(_.b, o.segs.map((x) => ({ ...x, key: x.k })), () => el('i', {}, el('i', {})), (g, x) => { const w = Math.max(x.d, x.g); g.style.width = `max(6px, calc(${(w / mx) * 100}% - 3px))`; g.style.setProperty('--c', x.c); g.style.opacity = !this.kd || this.kd === (x.k === 'e' || x.k === 'q' ? x.k : 'v') ? '' : 0.25; g.firstChild.style.transform = `scaleX(${fut ? 0 : clamp(x.d / w, 0, 1)})`; });
      const tx = JSON.stringify(o.segs.map((x) => [x.k, Math.round(x.d / 6e4), Math.round(x.g / 6e4), fut])); if (_.k._t !== tx) { _.k._t = tx; _.k.innerHTML = ''; if (!wk) { const g = o.segs.reduce((n, x) => n + x.g, 0), v = o.segs.reduce((n, x) => n + x.d, 0); _.k.append(el('span', {}, el('b', {}, fm(fut ? g : v)), g && !fut ? el('small', {}, 'de ' + fm(g)) : '')); } /* mês e ano: só o total, senão a barra some */ else for (const x of o.segs) { const ok = !fut && x.g > 0 && reached(x.d, x.g), s = el('span', { class: ok ? 'ok' : '', html: rlSvg(x.ic) }); const so = fut || (hj && x.d < 30000), de = !so && !ok && x.g; s.append(el('b', {}, so ? fm(x.g) : de && Math.round(x.g / 6e4) < 60 ? String(Math.round(x.d / 6e4)) : fm(x.d)), de ? el('small', {}, 'de ' + fm(x.g)) : ''); _.k.append(s); } }
    });
    E.dl.style.removeProperty('--kw'); E.dl.style.setProperty('--kw', Math.max(0, ...[...E.dl.children].map((n) => (n._ ? n._.k.offsetWidth : 0))) + 'px'); /* tempos na mesma largura: as barras ficam na mesma escala */
    E.dl.classList.toggle('fut', fut); if (!L.length) E.dl.append(this.none(fut ? 'Nada no plano para este dia.' : d.g ? 'Nada estudado.' : 'Dia de descanso.')); if (calm) return;
    const ea = 'cubic-bezier(.2,.8,.2,1)', dx = dir > 0 ? 28 : -28, an = (n, k, ms, delay) => { n.getAnimations().forEach((a) => a.cancel()); n.animate(k, { duration: ms, delay, easing: ea, fill: 'backwards' }); };
    /* matéria que continua desliza e a barra muda de tamanho; a que chega entra do lado para onde ele foi, com a barra crescendo */
    [...E.dl.children].forEach((n, i) => { if (!n._key) return an(n, [{ opacity: 0 }, { opacity: 1 }], 200, 0); const w = was.get(n._key), t = Math.min(i, 6) * 28; if (w) { if (w.y !== n.offsetTop) an(n, [{ transform: `translateY(${w.y - n.offsetTop}px)` }, { transform: 'none' }], 260, 0); } else an(n, [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], 260, t);
      for (const g of n._.b.children) { const o = w && w.s.get(g._key), W = g.offsetWidth || 1; an(g, [{ transform: o ? `translateX(${o[0] - g.offsetLeft}px) scaleX(${o[1] / W})` : 'scaleX(0)' }, { transform: 'none' }], o ? 280 : 340, o ? 0 : t + 40); } if (w) an(n._.k, [{ opacity: 0.2 }, { opacity: 1 }], 220, 0); });
  },
  /* abre o dia t: na mesma semana, só troca a barra; fora dela, a página desliza */
  toDay(E, t) {
    const i = this.nav.bk.findIndex((b) => b.a === t); if (i >= 0) { const d = i - this._si; if (!d) return; this.sel = i; return this.bars(E, d); }
    Slide.end(); const d = t > this.nav.a ? 1 : -1; this.anchor = t; this.sel = this.dow(t); this.pop = null; this.paint(d);
  },

  /* ---------- v2.84.0: no lugar de "Merece atenção" (30/12/2026: "eu acabo não lendo"): dois desenhos, sem frase ----------
     weeks = tempo das últimas 8 semanas (tocar ou correr o dedo muda a semana ao lado, sem sair do lugar); ring = de que foi feito o tempo do período
     (tocar num pedaço mostra só ele nas barras e nas matérias). v2.85.0 (31/12/2026): mesmo movimento e mesmo toque das barras do período. */
  mk_w8(lab) { const b = el('div', { class: 'rl-bars rl-w8', role: 'group', 'aria-label': lab, 'data-ns': 1 }); el('div', { class: 'rl-bw w8' }, el('i', { class: 'rl-cur', 'aria-hidden': 'true' }), b); return b; },
  w8(box, L) { /* L = [{n, g, lab, aria, on, fn, segs: [{key, c, v, o}]}] */
    const H = 104, mx = Math.max(1, ...L.map((x) => Math.max(x.n, x.g || 0))), cur = box.previousSibling, i = L.findIndex((x) => x.on); cur.style.setProperty('--n', L.length); cur.style.opacity = i < 0 ? 0 : 1; if (i >= 0) cur.style.setProperty('--i', i);
    Today.sync(box, L.map((x, i) => ({ key: i, x })), () => el('button', {}, el('span', { class: 'rl-st' }), el('u', {}), el('small', {})), (n, { x }) => { n.className = x.on ? 'on' : ''; n.setAttribute('aria-label', x.aria); n.setAttribute('aria-pressed', !!x.on); n.onclick = this.tap(x.fn); this.pile(n.children[0], x.segs, H / mx); const u = n.children[1]; u.style.bottom = 28 + ((x.g || 0) / mx) * H - 1 + 'px'; u.style.opacity = x.g ? 0.75 : 0; Today.set(n.children[2], x.lab); });
  },
  wkA(i) { return StudyReport.addDays(StudyReport.range('week', Date.now()).a, (i - 7) * 7); },
  weeks(E) {
    const R = StudyReport, z = R.addDays(this.wkA(7), 7), all = this.agg(this.wkA(0), z), L = Array.from({ length: 8 }, (_, i) => { const a = this.wkA(i), D = this.agg(a, R.addDays(a, 7)), d = new Date(a), nm = i === 7 ? 'Esta semana' : 'Semana de ' + d.getDate() + ' ' + RL_MO[d.getMonth()].slice(0, 3); return { n: D.v, g: D.g, D, lab: d.getDate() + '/' + (d.getMonth() + 1), on: this.unit === 'week' && this.nav.a === a, segs: this.split(all.rows, D.rows), aria: `${nm}: ${this.fm(D.v)}${D.g ? ' de ' + this.fm(D.g) : ''}`, fn: () => this.toWeek(i) }; });
    this.w8(E.wb, L); const c = L.find((x) => x.on), sum = (D) => D.rows.reduce((n, r) => n + (this.hl && r.key !== this.hl ? 0 : this.kd ? this.kdOf(r) : r.d), 0); Today.set(E.wt, c ? this.fm(this.hl || this.kd ? sum(c.D) : c.n) : '');
  },
  /* abre a semana i das 8: as barras, os dias e as matérias mudam de tamanho no lugar; vindo de mês ou ano, a página desliza */
  toWeek(i) {
    const a = this.wkA(i), wk = this.unit === 'week', d = this.nav.a < a ? 1 : -1; if (wk && this.nav.a === a) return; Slide.end(); this.unit = 'week'; this.anchor = a + 432e5; this.sel = wk ? this._si : null; this.pop = null; if (!wk) return this.paint(d); /* mesmo dia da semana nas duas */ this._mo = d; try { this.paint(); } finally { this._mo = 0; }
  },
  KIND3: [['e', 'Estudo', 1], ['q', 'Questões', 0.55], ['v', 'Revisão e erros', 0.24]],
  tone(o) { return `color-mix(in srgb,var(--rc,var(--accent)) ${o * 100}%,var(--home))`; },
  mk_ring() {
    const pick = (k) => { this.kd = this.kd === k ? null : k; this.paint(); }, col = (o) => this.tone(o), box = el('div', { class: 'rl-ring' }), sv = el('span', { class: 'rl-rg', 'data-ns': 1 }); box._r = {};
    sv.innerHTML = `<svg viewBox="0 0 128 128" width="128" height="128" aria-hidden="true"><g transform="rotate(-90 64 64)">${this.KIND3.map(([, , o]) => `<circle cx="64" cy="64" r="50" style="stroke:${col(o)}"/>`).join('')}</g></svg>`; box._n = el('b', {}); sv.append(box._n);
    const at = (e) => { const b = sv.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, f = ((Math.atan2(y, x) / (2 * Math.PI)) + 1.25) % 1, G = box._at || [], g = G.find((q) => f < q[1]) || G[G.length - 1]; return g && g[0]; };
    let g = null; sv.addEventListener('pointerdown', (e) => { g = { x: e.clientX, on: false }; }); sv.addEventListener('pointermove', (e) => { if (!g || !e.buttons || (!g.on && Math.abs(e.clientX - g.x) < 8)) return; g.on = true; const k = at(e); if (k && k !== this.kd) pick(k); });
    sv.addEventListener('click', this.tap((e) => { if (g && g.on) return; const k = at(e); if (k) pick(k); })); /* o dedo também corre em volta do anel */
    box.append(sv, el('div', {}, ...this.KIND3.map(([k, n, o], i) => { const v = el('b', {}), b = el('button', { class: 'td-p', onclick: this.tap(() => pick(k)) }, el('i', { style: { background: col(o) } }), v, n); box._r[k] = { b, v, i: b.firstChild, c: sv.querySelectorAll('circle')[i] }; return b; }))); return box;
  },
  ring(E) {
    const box = E.mix, h = this.hl && this.A.rows.find((r) => r.key === this.hl), t = { e: 0, q: 0, v: 0 }; for (const r of h ? [h] : this.A.rows) { if (r.key === '_v' || r.key === '_r') t.v += r.d; else { t.e += r.e; t.q += r.q; t.v += r.v; } } const T = t.e + t.q + t.v, off = this.nav.fut || (T < 6e4 && !h); box.classList.toggle('hidden', off); if (off) return;
    const C = 100 * Math.PI, G = this.KIND3.filter(([k]) => t[k] >= 6e4), gap = G.length > 1 ? 4 : 0, S = G.reduce((n, [k]) => n + t[k], 0) || 1; let at = 0; box._at = []; box.style.setProperty('--rc', h ? h.color : 'var(--accent)');
    for (const [k, , o] of this.KIND3) { const R = box._r[k], has = t[k] >= 6e4, l = has ? (t[k] / S) * C : 0, on = this.kd === k, s = R.c.style; s.strokeDasharray = `${Math.max(has ? 1 : 0, l - gap).toFixed(1)}px ${C.toFixed(1)}px`; s.strokeDashoffset = (-at - (has ? gap / 2 : 0)).toFixed(1) + 'px'; s.strokeWidth = on ? '24px' : ''; s.stroke = R.i.style.background = this.tone(on ? 1 : o); /* escolhido = cor cheia */ s.opacity = !has ? 0 : this.kd && !on ? 0.3 : 1; at += l; if (has) box._at.push([k, at / C]);
      Today.set(R.v, this.fm(t[k])); R.b.className = 'td-p' + (on ? ' on' : this.kd ? ' dim' : ''); R.b.setAttribute('aria-pressed', on); R.b.classList.toggle('hidden', !has && !on && !h); }
    Today.set(box._n, this.kd ? Math.round((t[this.kd] / (T || 1)) * 100) + '%' : this.fm(T));
  },
  errBook() { if (typeof Tec !== 'undefined' && Tec.errBookId()) return App.openNote(Tec.errBookId()); if (StudyPlan.pending().length) return StudyPlan.redoPop(this.E.per); return Tec.bankCreate(); },

  /* ---------- Acertos ---------- */
  mk_acertos() {
    const E = {}; E.big = el('b', {}); E.of = el('span', {}); E.s1 = el('p', { class: 'rl-say' }); E.mix = el('div', { class: 'rl-mix', 'aria-hidden': 'true' }, el('i', {}), el('i', {}), el('i', {})); E.leg = el('p', { class: 'rl-leg' }); E.wl = el('span', { class: 'rl-wl', 'aria-live': 'polite' }); E.line = el('div', { class: 'rl-line', 'data-ns': 1 }); E.qt = el('span', { class: 'rl-wl', 'aria-live': 'polite' }); E.qb = this.mk_w8('Questões por semana'); E.qs = el('section', {}, this.h2('Questões por semana', el('span', { class: 'td-sp' }), E.qt), E.qb.parentNode); E.list = el('div', { class: 'rl-ms' });
    E.root = el('div', { class: 'rl-v' }, el('div', { class: 'rl-2' }, el('section', {}, el('p', { class: 'rl-big' }, E.big, E.of), E.s1, E.mix, E.leg), el('section', {}, this.h2('Últimas 8 semanas', el('span', { class: 'td-sp' }), E.wl), E.line)), el('div', { class: 'rl-2' }, el('section', {}, this.h2('Por matéria'), E.list), E.qs));
    const rd = (e) => { if ((e.type === 'pointermove' && !e.buttons) || !this._lx) return; const b = E.line.getBoundingClientRect(), x = (e.clientX - b.left) / uiScale(), i = this._lx.reduce((m, p) => (Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m)).i; this.wkSel(E, i); }; E.line.addEventListener('pointerdown', rd); E.line.addEventListener('pointermove', rd); this.scrub(E.qb, (i) => this.wkSel(E, i)); return E;
  },
  up_acertos(E) {
    const A = this.accOf(), t = A.tot, set = Today.set.bind(Today), half = (a, b) => { let n = 0, k = 0; for (let i = a; i < b; i++) { n += A.wk[i].n; k += A.wk[i].ok + A.wk[i].d; } return n >= 10 ? Math.round((k / n) * 100) : null; }, p0 = half(0, 4), p1 = half(4, 8), df = p1 - p0;
    set(E.big, t.n ? t.p + '%' : '0'); set(E.of, t.n ? `de acerto em ${t.n} ${t.n === 1 ? 'questão' : 'questões'}` : 'questões em 8 semanas');
    set(E.s1, !t.n ? 'Responda questões nos cadernos para ver seus acertos aqui.' : p0 == null || p1 == null ? 'Ainda são poucas semanas para comparar.' : Math.abs(df) < 2 ? 'Estável: igual às 4 semanas anteriores' : `${df > 0 ? 'Subiu' : 'Caiu'} ${Math.abs(df)} pontos: ${p0}% nas 4 semanas anteriores, ${p1}% nas últimas 4`);
    E.mix.classList.toggle('hidden', !t.n); E.line.parentNode.classList.toggle('hidden', !t.n); [t.ok, t.d, t.no].forEach((v, i) => { E.mix.children[i].style.flexGrow = v; E.mix.children[i].style.display = v ? '' : 'none'; });
    E.leg.innerHTML = ''; if (t.n) [[t.ok, 'com certeza', 'ok'], [t.d, 'na dúvida', 'dv'], [t.no, t.no === 1 ? 'errada' : 'erradas', 'no']].forEach(([n, l, c]) => E.leg.append(el('span', {}, el('i', { class: c }), el('b', {}, String(n)), l))); this.lineEl(E, A);
    /* v2.84.0: no lugar de "Assuntos" (30/12/2026: "eu não olho nada aí"): uma barra por matéria; tocar mostra a tela toda só dela, tocar de novo volta */
    const L = A.subs.filter((s) => s.n); this.qsEl(E, A); E.qs.classList.toggle('hidden', !t.n); if (!L.length) { E.list.innerHTML = ''; return E.list.append(this.none('As matérias aparecem com as questões respondidas nos cadernos.')); }
    E.list.querySelectorAll('.rl-none').forEach((n) => n.remove());
    Today.sync(E.list, L, () => el('button', { class: 'rl-am td-p' }, el('i', { class: 'td-dot' }), el('b', {}), el('span', { class: 'rl-at' }, el('i', {})), el('span', {})), (n, s) => { const on = this.mt === s.key; n.className = 'rl-am td-p' + (on ? ' on' : this.mt ? ' dim' : ''); n.setAttribute('aria-pressed', on); n.setAttribute('aria-label', `${s.name}: ${s.p}% de acerto em ${s.n}`); n.onclick = this.tap(() => { this.mt = on ? null : s.key; this.up_acertos(E); }); n.children[0].style.background = n.children[2].firstChild.style.background = s.color; set(n.children[1], s.name); n.children[2].firstChild.style.width = s.p + '%'; set(n.children[3], s.p + '%'); });
  },
  /* os números de todas as matérias ou só da escolhida (this.mt) */
  accOf() { const A = this.acc(), s = this.mt && A.map.get(this.mt); if (!s) { this.mt = null; return A; } return { ...A, tot: s, wk: s.wk }; },
  /* a linha e as barras andam juntas: escolher a semana numa escolhe na outra */
  wkOn(A) { if (this.wi != null) return this.wi; let i = 7; while (i > 0 && !A.wk[i].n) i--; return A.wk[i].n ? i : 7; }, /* sem escolha: a última com questões */
  wkSel(E, i) { if (i === this.wkOn(this.accOf())) return; this.wi = i; const s = this.accOf(); this.lineEl(E, s); this.qsEl(E, s); },
  qsEl(E, A) {
    const wi = this.wkOn(A), L = A.wk.map((w, i) => { const d = new Date(A.starts[i]); return { n: w.n, on: i === wi, lab: d.getDate() + '/' + (d.getMonth() + 1), aria: w.n ? `${w.n} questões: ${w.ok} com certeza, ${w.d} na dúvida, ${w.no} erradas` : 'sem questões', fn: () => this.wkSel(E, i), segs: [['ok', 'var(--accent)'], ['d', 'var(--rl-dv)'], ['no', 'var(--rl-no)']].map(([key, c]) => ({ key, c, v: w[key], o: 1 })) }; }); this.w8(E.qb, L); const c = L.find((x) => x.on); Today.set(E.qt, c ? `${c.n} ${c.n === 1 ? 'questão' : 'questões'}` : '');
  },
  /* v2.85.0: o desenho fica e só muda de forma (antes era refeito a cada toque). São sempre 8 pontos, para o caminho poder se transformar no outro:
     semana sem questão fica em cima da reta entre as vizinhas, e antes da primeira ou depois da última, no mesmo ponto dela */
  lineEl(E, A) {
    const P = A.wk.map((w, i) => ({ ...w, i })).filter((w) => w.n), W = E.line.clientWidth || 416, X = (i) => 4 + (i / 7) * (W - 56), hi = Math.min(100, Math.max(...P.map((w) => w.p)) + 4), lo = Math.max(0, Math.min(hi - 24, Math.min(...P.map((w) => w.p)) - 4)), Y = (p) => 104 - ((p - lo) / (hi - lo || 1)) * 88, dt = (i) => { const d = new Date(A.starts[i]); return d.getDate() + ' ' + RL_MO[d.getMonth()].slice(0, 3); };
    this._lx = P.length ? P.map((w) => ({ i: w.i, x: X(w.i) })) : null; if (!P.length) { E.line.innerHTML = ''; E.ln = null; Today.set(E.wl, ''); return; }
    const last = P[P.length - 1], a = P[0], wi = this.wkOn(A), c = P.find((w) => w.i === wi); Today.set(E.wl, `${wi === 7 ? 'Esta semana' : 'Semana de ' + dt(wi)}: ${c ? c.p + '%' : 'sem questões'}`);
    if (!E.ln) { E.line.innerHTML = '<svg role="img" height="136"><path class="ax"/><path class="cur" d="M0 6V112"/><path class="ln"/><circle r="6.5"/><text y="132"></text><text y="132" text-anchor="end">esta semana</text><text class="mv"></text><text class="b mv"></text></svg>'; const v = E.line.firstChild; E.ln = { v, ax: v.children[0], cur: v.children[1], ln: v.children[2], dot: v.children[3], t0: v.children[4], t1: v.children[5], a: v.children[6], z: v.children[7] }; }
    const _ = E.ln, mv = (n, x, y) => { n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }, at = (i) => { const n = P.find((w) => w.i >= i) || last, p = [...P].reverse().find((w) => w.i <= i) || a, f = n.i === p.i ? 0 : (i - p.i) / (n.i - p.i); return [X(clamp(i, a.i, last.i)), Y(p.p + (n.p - p.p) * f)]; };
    _.v.setAttribute('width', W); _.v.setAttribute('aria-label', 'Acerto por semana: ' + P.map((w) => w.p + '%').join(', ')); _.ax.setAttribute('d', `M0 112H${W - 48}`); _.t1.setAttribute('x', W - 48); Today.set(_.t0, dt(0));
    _.ln.style.d = `path("${A.wk.map((_w, i) => (i ? 'L' : 'M') + at(i).map((v) => v.toFixed(1)).join(' ')).join('')}")`; const q = at(wi); mv(_.cur, X(wi), 0); mv(_.dot, X(wi), q[1]); _.dot.style.opacity = c ? 1 : 0;
    Today.set(_.a, a !== last ? a.p + '%' : ''); mv(_.a, X(a.i), Y(a.p) - 12); Today.set(_.z, last.p + '%'); mv(_.z, X(last.i) + 12, Y(last.p) + 6);
  },

  /* ---------- Dias ---------- */
  mk_dias() {
    const E = {}; E.big = el('b', {}); E.of = el('span', {}); E.s1 = el('p', { class: 'rl-say' }); E.s2 = el('p', { class: 'rl-sub' }); E.cal = el('div', { class: 'rl-cal' }); E.t = el('h2', {}); E.d = el('p', { class: 'rl-sub' }); E.tl = el('div', { class: 'rl-tl', 'data-ns': 1 }, el('div', { class: 'rl-tin' })); E.tk = el('div', { class: 'rl-tk', 'aria-hidden': 'true' }); E.list = el('div', { class: 'rl-ses' }); E.hs = el('p', { class: 'rl-sub' }); E.hh = el('div', { class: 'rl-hh', role: 'img', 'aria-label': 'Horas mais estudadas no mês' });
    E.root = el('div', { class: 'rl-v' }, el('div', { class: 'rl-2 d' }, el('section', {}, el('p', { class: 'rl-big' }, E.big, E.of), E.s1, E.s2, el('div', { class: 'rl-wd', 'aria-hidden': 'true' }, ...RL_WD.map((w) => el('span', {}, w))), E.cal, el('p', { class: 'rl-key', 'aria-hidden': 'true' }, 'menos', ...[0, 1, 2, 3].map((l) => el('i', { class: 'l' + l })), 'meta do dia batida')),
      el('section', {}, el('div', { class: 'rl-dh' }, E.t, el('span', { class: 'td-sp' }), this.btn('plus', 'Sessão', () => { const a = this.day; StudyReport.editSess(null, () => this.refresh(), { a, b: StudyReport.addDays(a, 1) }); })), E.d, E.tl, E.tk, E.list)), this.h2('Melhor horário'), E.hs, E.hh);
    return E;
  },
  streak() { return this._stk || (this._stk = StudyReport.streaks(StudyReport.dayMap())); },
  up_dias(E) {
    const N = this.nav, R = StudyReport, t0 = this.today(), set = Today.set.bind(Today), mn = RL_MO[new Date(N.a).getMonth()], C = []; let st = 0, due = 0, hit = 0, pl = false;
    for (let i = 0; i < this.dow(N.a); i++) C.push({ key: 'x' + i });
    for (let a = N.a; a < N.b; a = R.addDays(a, 1)) { const D = this.dayOf(a), f = a > t0, ps = R.isPause(a + 432e5), ok = !f && D.v > 0 && (D.g ? reached(D.v, D.g) : true), p = D.g ? D.v / D.g : D.v ? 1 : 0; if (!f) { if (D.v >= 30000) st++; if (D.g && (a < t0 || ok)) due++; if (D.g && ok) hit++; } if (D.g && this.planOn(a + 432e5)) pl = true; C.push({ key: a, a, n: new Date(a).getDate(), f, ps, l: f ? 'f' : ok ? 3 : p >= 0.6 ? 2 : D.v >= 30000 ? 1 : 0, D }); }
    set(E.big, String(st)); set(E.of, `${st === 1 ? 'dia' : 'dias'} de estudo em ${mn}`); set(E.s1, due ? `Meta batida em ${hit} de ${due} ${due === 1 ? 'dia' : 'dias'}${pl ? ' do plano' : ''}` : ''); const k = this.streak(); set(E.s2, k.best ? (k.cur ? `Sequência de ${k.cur} ${k.cur === 1 ? 'dia' : 'dias'}${k.best > k.cur ? `, a melhor foi de ${k.best}` : ', a melhor até agora'}.` : `Sua melhor sequência foi de ${k.best} ${k.best === 1 ? 'dia' : 'dias'}.`) : '');
    Today.sync(E.cal, C, (x) => (x.a ? el('button', { class: 'td-p', onclick: this.tap(() => { this.day = x.a; this.ses = null; this.pop = null; this.offs = false; this.paint(); }) }) : el('i', {})), (n, x) => { if (!x.a) return; const on = x.a === this.day; set(n, String(x.n)); n.className = 'td-p l' + x.l + (on ? ' on' : '') + (x.a === t0 ? ' now' : '') + (x.ps ? ' ps' : '') + (this.pop === x.a ? ' pop' : ''); n.setAttribute('aria-pressed', on); n.setAttribute('aria-label', `${RL_WL[this.dow(x.a)]}, ${x.n}: ${x.f ? 'ainda não chegou' : x.ps ? 'dia de pausa' : x.D.v >= 30000 ? this.fm(x.D.v) : 'sem estudo'}`); });
    this.dayEl(E); this.hours(E, N);
  },
  blocks(a) { const R = StudyReport, L = R.within(a, R.addDays(a, 1), true).map((x) => x[0]), B = R.sessBlocks(L); for (const b of B) { b.id = b.parts[0].id; b.x = b.parts.reduce((m, x) => (R.countable(x) && !R.countable(m) ? x : R.countable(x) === R.countable(m) && x.e - x.s > m.e - m.s ? x : m)); b.sb = R.subj(b.x); b.k = this.kindOf(b.x); } return B; },
  dayEl(E) {
    const R = StudyReport, a = this.day, b = R.addDays(a, 1), D = this.dayOf(a), t0 = this.today(), fm = this.fm.bind(this), set = Today.set.bind(Today), ps = R.isPause(a + 432e5), B = this.blocks(a), on = B.filter((x) => !x.off), off = B.filter((x) => x.off); this.B = on; if (this.ses && !on.some((x) => x.id === this.ses)) { const j = on.find((x) => x.parts.some((p) => p.id === this.ses)); this.ses = j ? j.id : null; } /* encostou na vizinha do mesmo tipo: viraram uma só */
    set(E.t, `${RL_WL[this.dow(a)]}, ${new Date(a).getDate()}${a === t0 ? ' (hoje)' : ''}`);
    const miss = D.g && !ps && a <= t0 && !reached(D.v, D.g) ? [...D.rows.values()].flatMap((r) => [['', r.ge - r.e], [' (questões)', r.gq - r.q], [' (revisão)', r.gv - r.v]].filter((x) => x[1] >= 6e4).map((x) => `${r.name}${x[0]} ${fm(x[1])}`)) : [], aw = ((StudyTimer.log.away || {})[StudyTimer.dayKey(a + 432e5)]) || 0;
    set(E.d, (a > t0 ? (D.g ? fm(D.g) + ' no plano' : 'Dia de descanso') : ps ? (D.v ? fm(D.v) + ' num dia de pausa' : 'Dia de pausa: não quebra a sequência') : D.g ? `${D.v >= 30000 ? fm(D.v) : 'Nada'} de ${fm(D.g)}${reached(D.v, D.g) ? ', meta batida' : ''}` : D.v ? fm(D.v) + ' num dia de descanso' : 'Dia de descanso') + (miss.length ? `. ${a === t0 ? 'Falta' : 'Faltou'}: ${miss.slice(0, 3).join(', ')}${miss.length > 3 ? ` e mais ${miss.length - 3}` : ''}.` : '') + (aw >= 6e4 ? `${miss.length ? '' : '.'} ${fm(aw)} com o app fora da tela não contaram.` : ''));
    this.timeline(E, a, b, on);
    const row = (x) => { const lg = x.lg, act = this.ses === x.id, n = el('button', { class: 'rl-se td-p' + (act ? ' on' : '') + (x.off ? ' off' : ''), 'aria-pressed': act, disabled: !!x.live, onclick: this.tap(() => (lg || x.off ? R.editSess(x.x, () => this.refresh(), { a, b }) : this.pick(x))) }, el('i', { style: { color: x.sb.color }, html: rlSvg(RL_KIND[x.k][1]) }), el('span', {}, el('b', {}, x.sb.name), el('small', {}, `${RL_KIND[x.k][0]}, ${lg ? 'sem horário' : `${this.hm(x.s)} às ${x.live ? 'agora' : this.hm(x.e)}`}${x.pause >= 6e4 ? `, pausa de ${fm(x.pause)}` : ''}`)), el('b', {}, fm(x.off ? x.e - x.s : x.study))); return n; };
    E.list.innerHTML = ''; for (const x of on.slice().sort((p, q) => q.s - p.s)) E.list.append(row(x)); /* mais recente em cima */
    if (!on.length) E.list.append(this.none(a > t0 ? 'Ainda não chegou.' : 'Nenhuma sessão neste dia.'));
    if (off.length) { const ms = off.reduce((s, x) => s + x.e - x.s, 0); if (ms >= 6e4) { E.list.append(el('button', { class: 'rl-btn txt td-p rl-off', onclick: this.tap(() => { this.offs = !this.offs; this.dayEl(E); }) }, `${fm(ms)} sem matéria não contam. ${this.offs ? 'Esconder' : 'Ver'}`)); if (this.offs) for (const x of off.sort((p, q) => q.s - p.s)) E.list.append(row(x)); } }
  },
  /* a linha do dia: 6 h às 22 h; com uma sessão escolhida, aproxima (janela múltipla de 2 h) e ganha as duas pontas */
  win(x) { const m = (x.e - x.s) / 6e4, w = Math.max(150, m + 100), day = this.day, c = ((x.s + x.e) / 2 - day) / 6e4, len = Math.ceil(w / 120) * 120, a0 = clamp(Math.round((c - w / 2) / 30) * 30, 0, Math.max(0, 1440 - len)); return [day + a0 * 6e4, day + (a0 + len) * 6e4]; },
  timeline(E, day, end, on) {
    const L = on.filter((x) => !x.lg), x = this.ses && L.find((b) => b.id === this.ses), H = 36e5; let A, Z; E.tl.classList.toggle('hidden', !L.length); E.tk.classList.toggle('hidden', !L.length); if (!L.length) return;
    if (x) { if (!this._win) this._win = this.win(x); [A, Z] = this._win; } else { this._win = null; A = Math.min(6, ...L.map((b) => Math.floor((b.s - day) / H))); Z = Math.max(22, ...L.map((b) => Math.ceil(((b.live ? Date.now() : b.e) - day) / H))); A = Math.max(0, A); Z = Math.min(24, Z); while ((Z - A) % 4) { if (Z < 24) Z++; else A--; } A = day + A * H; Z = day + Z * H; }
    const pc = (t) => ((t - A) / (Z - A)) * 100, tin = E.tl.firstChild; E.tl.classList.toggle('drag', !!this._hd);
    Today.sync(tin, L.map((b) => ({ key: b.id, b })), () => el('button', {}), (n, { b }) => { const e = b.live ? Date.now() : b.e; n.style.left = pc(b.s) + '%'; n.style.width = Math.max(0.4, pc(e) - pc(b.s)) + '%'; n.style.background = b.sb.color; n.style.opacity = x && b !== x ? 0.35 : 1; n.disabled = !!b.live; n.setAttribute('aria-label', `${b.sb.name}, ${this.hm(b.s)} às ${this.hm(e)}`); n.onclick = () => this.pick(b); });
    E.tk.innerHTML = ''; for (let k = 0; k <= 4; k++) { const t = A + ((Z - A) * k) / 4; E.tk.append(el('span', {}, new Date(t).getMinutes() ? this.hm(t) : Math.round((t - day) / H) + 'h')); }
    let hs = E.tl.querySelectorAll('.rl-h'); if (!x) { hs.forEach((h) => h.remove()); return; }
    if (!hs.length) { for (const side of [0, 1]) E.tl.append(this.handle(side)); hs = E.tl.querySelectorAll('.rl-h'); } hs[0].style.left = pc(x.s) + '%'; hs[1].style.left = pc(x.e) + '%';
  },
  /* até onde a sessão pode ir: sem passar das vizinhas, do dia nem de agora */
  lim(x) { const L = this.B.filter((b) => !b.lg).sort((p, q) => p.s - q.s), i = L.indexOf(x); return { lo: Math.max(Math.min(x.s, this.day), i > 0 ? L[i - 1].e : 0), hi: Math.min(Math.max(x.e, StudyReport.addDays(this.day, 1)), L[i + 1] ? L[i + 1].s : Infinity, Math.max(x.e, Date.now())) }; },
  handle(side) {
    const h = el('button', { class: 'rl-h' + (side ? ' r' : ''), 'aria-label': side ? 'Fim da sessão' : 'Começo da sessão' }, el('i', {})), at = () => this.B.find((b) => b.id === this.ses);
    h.addEventListener('pointerdown', (e) => { const x = at(); if (!x) return; e.stopPropagation(); try { h.setPointerCapture(e.pointerId); } catch (_) {} const w = h.parentNode.getBoundingClientRect().width; this._hd = { side, x0: e.clientX, s: x.s, e: x.e, P: x.parts.map((p) => ({ ...p })), k: (this._win[1] - this._win[0]) / w, ...this.lim(x), d: 0 }; });
    h.addEventListener('pointermove', (e) => { const g = this._hd; if (!g || g.side !== side || !e.buttons) return; const d = Math.round(((e.clientX - g.x0) * g.k) / 3e5) * 3e5; if (d === g.d) return; g.d = d; let { s, e: f } = g; if (side) f = clamp(f + d, s + 3e5, Math.max(g.hi, s + 3e5)); else s = clamp(s + d, Math.min(g.lo, f - 3e5), f - 3e5); this.resize(g.P, s, f, true); });
    const end = () => { const g = this._hd; if (!g) return; this._hd = null; StudyTimer.saveLog(); this.paint(); const x = at(); if (g.d && x) this.mark(g.P, `${x.sb.name}: ${this.hm(x.s)} às ${this.hm(x.e)}`); }; h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    h.addEventListener('keydown', (e) => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); this.nudge(d, side); } }); return h;
  },
  /* grava a sessão P (trechos) indo de s a e: os trechos das pontas esticam ou encurtam; os que ficam de fora saem. As metades de antes voltam ao arrastar de volta (P = cópia) */
  resize(P, s, e, live) {
    let out = P.map((p) => ({ ...p })).sort((a, b) => a.s - b.s).filter((p) => Math.min(p.e, e) - Math.max(p.s, s) > 0); if (!out.length) out = [{ ...P[0] }]; out[0].s = s; out[out.length - 1].e = e; this.put(new Set(P.map((p) => p.id)), out, live);
  },
  /* troca trechos do histórico, refaz as contas do dia e comemora se a meta foi batida agora */
  put(ids, out, live) {
    const L = StudyTimer.log, a = this.day, D = this.dayOf(a), was = !D.g || reached(D.v, D.g); L.sessions = L.sessions.filter((x) => !ids.has(x.id)).concat(out).sort((p, q) => p.s - q.s); if (out[0]) this.ses = this.ses && out[0].id; this._d.clear(); this._stk = null;
    const N = this.dayOf(a); this.pop = N.g && reached(N.v, N.g) ? (was ? this.pop : a) : null; if (!live) StudyTimer.saveLog(); this.paint();
  },
  nudge(n, side = 1) { const x = this.B.find((b) => b.id === this.ses); if (!x) return; const g = this.lim(x), s = side ? x.s : clamp(x.s + n * 3e5, g.lo, x.e - 3e5), e = side ? clamp(x.e + n * 3e5, x.s + 3e5, Math.max(g.hi, x.s + 3e5)) : x.e; if (s === x.s && e === x.e) return toast(n > 0 ? 'Encosta na próxima sessão' : 'Já está no mínimo', 1500); const old = x.parts.map((p) => ({ ...p })); this.resize(x.parts, s, e); this.mark(old, `${x.sb.name}: ${this.hm(s)} às ${this.hm(e)}`); if (this._win && (e > this._win[1] || s < this._win[0])) { this._win = null; this.paint(); } },
  pick(x) { const on = this.ses === x.id; this.ses = on ? null : x.id; this._win = null; this.pop = null; this.paint(); },
  hours(E, N) {
    const H = Array(24).fill(0), R = StudyReport; for (const [x] of R.within(N.a, N.b)) { if (x.lg) continue; let a = Math.max(N.a, x.s); const b = Math.min(N.b, x.e); while (a < b) { const d = new Date(a), e = Math.min(b, new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime()); H[d.getHours()] += e - a; a = e; } }
    const mx = Math.max(...H), f = H.findIndex((v) => v), A = f < 0 ? 6 : Math.min(6, f), Z = Math.max(22, H.reduce((m, v, i) => (v ? i : m), 0)); E.hh.innerHTML = ''; E.hh.classList.toggle('hidden', !mx); let bi = 0; for (let h = 0; h < 23; h++) if (H[h] + H[h + 1] > H[bi] + H[bi + 1]) bi = h;
    const P = this.acc().part.map((p, i) => ({ ...p, nm: ['de manhã', 'à tarde', 'à noite'][i], para: ['a manhã', 'a tarde', 'a noite'][i] })).filter((p) => p.n >= 20).sort((p, q) => q.p - p.p), a = P[0], z = P[P.length - 1];
    Today.set(E.hs, !mx ? 'Nenhuma sessão com horário neste mês.' : `Você estuda mais entre ${bi}h e ${bi + 2}h.` + (P.length > 1 && a.p - z.p >= 5 ? ` ${this.cap(a.nm)} você acerta ${a.p}% das questões; ${z.nm}, ${z.p}%. Vale deixar as questões para ${a.para}.` : ''));
    if (mx) for (let h = A; h <= Z; h++) E.hh.append(el('span', { title: `${h}h: ${this.fm(H[h])}` }, el('i', { style: { height: (H[h] ? Math.max(3, (H[h] / mx) * 78) : 0) + 'px' } }), (h - A) % 4 ? '\u00a0' : h + 'h'));
  },

  /* ---------- barra de baixo: a sessão escolhida ---------- */
  paintBar() {
    const B = this.E.bar, x = this.view === 'dias' && this.ses && (this.B || []).find((b) => b.id === this.ses), on = !!x; this.el.classList.toggle('bar', on); B.classList.toggle('on', on); if (!on) return; /* saindo: o conteúdo fica até descer */
    const A = (ic, txt, fn, tt) => { const b = el('button', { class: 'td-p', title: tt || txt, 'aria-label': tt || txt, onclick: () => fn(b) }); b.innerHTML = rlSvg(ic); b.append(el('span', {}, txt)); return b; }, X = (fn) => el('button', { class: 'shf-x td-p', title: 'Fechar', html: tdSvg('x'), onclick: fn });
    const vt = this.canUndo(x), k = 's' + x.id + vt, T = [`${x.sb.name}, ${this.fm(x.study)}`, `${this.hm(x.s)} às ${this.hm(x.e)}`];
    if (this._bk === k && B.firstChild) { Today.set(B.firstChild.firstChild, T[0]); Today.set(B.firstChild.lastChild, T[1]); return; } this._bk = k; B.innerHTML = ''; B.append(el('span', { class: 'rl-bt' }, el('b', {}, T[0]), el('small', {}, T[1])));
    if (vt) B.append(A('volta', 'Desfazer', () => this.undo(), 'Voltar a sessão como estava'));
    B.append(A('minus', '5 min', () => this.nudge(-1), 'Tirar 5 minutos do fim'), A('plus', '5 min', () => this.nudge(1), 'Somar 5 minutos no fim'), A('book', 'Matéria', (b) => this.subjPop(b)), A('dots', 'Mais', () => this.moreSes()), A('bin', 'Excluir', () => this.del()), X(() => { this.ses = null; this.paint(); }));
  },
  cur() { return this.B.find((b) => b.id === this.ses); },
  moreSes() { const x = this.cur(); if (!x) return; if (x.parts.length === 1) return StudyReport.editSess(x.x, () => this.refresh(), { a: this.day, b: StudyReport.addDays(this.day, 1) }); StudyReport.openBlock = x.parts[0].id; StudyReport.open({ tab: 'sess', unit: 'day', anchor: this.day }); }, /* vários trechos: a lista mostra cada um e as pausas */
  /* v2.84.0: toda mexida numa sessão tem volta. _H = como cada uma estava (vale até fechar o app); mexidas seguidas na mesma sessão contam como uma só */
  mark(old, msg) {
    const H = this._H || (this._H = []), l = H[H.length - 1], id = old[0].id, now = Date.now(); if (l && l.id === id && l.day === this.day && now - l.t < 5000) l.t = now; else H.push({ id, old: old.map((p) => ({ ...p })), day: this.day, t: now }); if (H.length > 30) H.shift();
    if (this.ses && this.cur()) this.paintBar(); /* o Desfazer fica na própria barra: o aviso a cobriria */ else Today.snack(msg, () => this.undo());
  },
  undo() { const H = this._H || [], h = H.pop(); if (!h) return; if (h.day !== this.day) { this.day = h.day; this.month = StudyReport.range('month', h.day).a; } this.ses = h.id; this._win = null; this.put(new Set(h.old.map((p) => p.id)), h.old.map((p) => ({ ...p }))); },
  canUndo(x) { const H = this._H || [], l = H[H.length - 1]; return !!l && l.id === x.id && l.day === this.day; },
  /* troca com volta: guarda os trechos como estavam */
  swap(msg, fn) { const x = this.cur(); if (!x) return; const old = x.parts.map((p) => ({ ...p })), ids = new Set(old.map((p) => p.id)), out = fn(old.map((p) => ({ ...p }))); this.put(ids, out); this.mark(old, msg); },
  del() { const n = this.cur(); if (!n) return; this.swap(`${n.sb.name}: sessão excluída`, () => []); },
  subjPop(b) {
    const x = this.cur(); if (!x) return; const box = el('div', { class: 'rl-pop' }), subs = Store.folders.filter((f) => f.subject).sort((p, q) => p.name.localeCompare(q.name, 'pt-BR'));
    box.append(el('div', { class: 'rs-chips' }, ...subs.map((f) => { const s = subjectOfNote('f:' + f.id), on = x.sb.key === s.key; return el('button', { class: 'rs-chip' + (on ? ' on' : ''), onclick: () => { closePop(); if (!on) this.swap('Matéria: ' + s.name, (P) => P.map((p) => ({ ...p, f: f.id }))); } }, el('i', { class: 'sr-dot', style: { background: s.color } }), s.name); })),
      el('div', { class: 'rs-chips' }, ...Object.entries(RL_KIND).map(([k, [nm]]) => el('button', { class: 'rs-chip' + (x.k === k ? ' on' : ''), onclick: () => { closePop(); if (x.k !== k) this.swap('Tipo: ' + nm, (P) => P.map((p) => { const o = { ...p }; delete o.q; delete o.r; delete o.v; if (k === 'q' || k === 'r') o.q = 1; if (k === 'r') o.r = 1; if (k === 'v') o.v = 1; return o; })); } }, nm))));
    const ds = new Map(); for (const p of x.parts) { const d = p.n && Disc.ofNote(p.n); if (d && (p.f || p.v || p.r)) ds.set(d.id, d); } /* v2.85.1: só os trechos feitos em notas da disciplina passam para ela */
    if (ds.size) box.append(el('div', { class: 'rs-chips' }, ...[...ds.values()].map((d) => el('button', { class: 'rs-chip', onclick: () => { closePop(); this.swap('Faculdade: ' + d.name, (P) => P.map((p) => { const o = { ...p }; if ((Disc.ofNote(p.n) || {}).id !== d.id) return o; delete o.f; delete o.q; delete o.r; delete o.v; delete o.c; return o; })); } }, el('i', { class: 'sr-dot', style: { background: d.color || FOLDER_COLORS[0] } }), d.name))));
    openPop(b, box);
  },
};
