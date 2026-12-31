'use strict';
/* ===== v2.29.0: tela inicial "Hoje" (protótipo H, escolhido pelo usuário em 22/12/2026) =====
   Sem barra lateral: navegação no topo (#libNav, só ícones; a aba aberta mostra o nome), o dia por matéria quase sem caixas
   (.td-row; botões Estudar/Questões/Revisar), linha "Revisar" (revisão geral, erros, cartões), "Continuar de onde parei",
   3 pastas e Nova nota. Com o cronômetro em uso, o título vira o tempo grande (.td-hero); nas outras telas ele é a cápsula do topo.
   As REGRAS do plano continuam no StudyPlan (setDefer/setQEnd/endPop) e no HomeTop (go/openFor: liga o cronômetro e abre a nota).
   O DOM é reaproveitado por chave (sync) para as transições funcionarem: não troque por innerHTML = ''. */
const TD_IC = {
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.500V5C17 4.5 14 5 12 6.500zM12 6.500V20"/>',
  pen: '<path d="M4 20l1-4.500L16.5 4a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.900L8.5 19zM14.5 6l3.5 3.5"/>',
  redo: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.400M19.5 3.500V8H15"/>',
  cards: '<path d="M6 7h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM8 7V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2"/>',
  hist: '<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.400M4.5 3.500V8H9M12 8v4.500l3 1.7"/>',
  read: '<path d="M2.500 15a3.700 3.700 0 1 0 7.400 0a3.700 3.700 0 1 0-7.400 0M14.100 15a3.700 3.700 0 1 0 7.400 0a3.700 3.700 0 1 0-7.400 0M9.900 14.500c1-1 3.200-1 4.200 0M2.700 14L5 6.500l2-.7M21.300 14L19 6.500l-2-.7"/>', /* óculos = reler; hist = revisão; um desenho por função */
  chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>', check: '<path class="td-ckp" d="M5 12.500l4.5 4.500L19 7.5"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', later: '<path d="M5 12h13M13 6.500l5.5 5.5-5.5 5.5"/>',
  folder: '<path d="M3.5 7.500V18a1.500 1.500 0 0 0 1.500 1.500h14a1.500 1.500 0 0 0 1.500-1.500V9A1.500 1.500 0 0 0 19 7.500h-7L10 5H5a1.500 1.500 0 0 0-1.500 1.500z"/>',
  to: '<path d="M4.5 5v5.500a4 4 0 0 0 4 4H20M15 9.500l5 5-5 5"/>', grip: '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="2.8"/>', dots: '<path d="M12 6h.01M12 12h.01M12 18h.01" stroke-width="2.8"/>', plus: '<path d="M12 5v14M5 12h14"/>',
};
const tdSvg = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TD_IC[n]}</svg>`;
const Today = {
  _t: 0, _tk: '',
  on() { const L = $('#library'); return !!L && !L.classList.contains('hidden') && L.classList.contains('tdy'); },
  calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; },
  /* 60 → "1 h"; 165 → "2 h 45"; 15 → "15 min" */
  dur(ms) { const m = Math.max(ms > 0 ? 1 : 0, Math.round(ms / 60000)), h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`) : `${m} min`; },
  long(ms) { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60), r = m % 60; return !h ? `${r} min` : r ? `${h} h ${r} min` : h === 1 ? '1 hora' : `${h} horas`; },

  /* ---------- topo: abas ---------- */
  wire() {
    const nav = $('#libNav'); if (!nav || nav._w) return; nav._w = 1;
    for (const b of nav.querySelectorAll('button')) { const n = b.dataset.t; b.querySelector('.lt-i').innerHTML = n === 'hoje' ? icon('home') : n === 'pastas' ? icon('folder') : tdSvg(n === 'rel' ? 'chart' : 'cards'); b.onclick = () => this.go(n); }
    Seek.wire(); /* v2.83.0 */
  },
  go(n) {
    if (n === 'rel') return Report.open();
    if (n === 'ia') return AIHub.open();
    const L = Library; L._ft = null; L.selecting = false; L.selected.clear(); L.atRoot = false; L.query = ''; $('#libSearch').value = ''; $('.lib-top .search').classList.remove('open'); L.view = 'home'; L.folder = null; /* v2.38: Pastas abre sempre na mesa */ L.today = n === 'hoje'; L.render();
  },
  nav(i) {
    /* v2.37.2: larguras e posições mudam de uma vez; o que se mexe é só transform (antes a largura animada refazia o layout da tela a cada quadro) */
    const nav = $('#libNav'); if (!nav) return; const B = [...nav.querySelectorAll('button')], p = nav.querySelector('.lt-pill'), mv = nav._i != null && nav._i !== i && nav.offsetWidth && !this.calm(), was = mv && [p, ...B].map((n) => n.getBoundingClientRect()); nav._i = i;
    B.forEach((b, k) => { const on = k === i; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); b.style.width = on ? 17 + 22 + 10 + b.querySelector('.lt-n').scrollWidth + 20 + 'px' : ''; });
    p.style.left = i * 60 + 'px'; p.style.width = B[i].style.width; if (!mv) return; const z = uiScale(), o = { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' };
    [p, ...B].forEach((n, k) => { const a = was[k], b = n.getBoundingClientRect(), dx = (a.left - b.left) / z; if (n === p) n.animate([{ transform: `translateX(${dx}px) scaleX(${a.width / b.width})` }, { transform: 'none' }], o); else if (Math.abs(dx) > 1) n.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], o); });
    B[i].querySelector('.lt-n').animate([{ opacity: 0 }, { opacity: 1 }], o);
  },

  /* ---------- montagem ---------- */
  render(on, rel, ia) {
    this.wire(); const L = $('#library'), box = $('#today'); if (!box) return; const was = L.classList.contains('tdy') ? 0 : L.classList.contains('rep') ? 2 : L.classList.contains('ai') ? 3 : 1, now = on ? 0 : rel ? 2 : ia ? 3 : 1, seen = this._seen; this._seen = 1;
    L.classList.toggle('tdy', on); L.classList.toggle('rep', !!rel); box.classList.toggle('hidden', !on); $('#report').classList.toggle('hidden', !rel); L.classList.toggle('ai', !!ia); $('#ai').classList.toggle('hidden', !ia); this.nav(now); clearInterval(this._t);
    if (seen && was !== now && !this.calm()) { const n = [box, $('.lib-row'), $('#report'), $('#ai')][now]; n.classList.remove('td-in', 'td-inr'); void n.offsetWidth; n.classList.add(now < was ? 'td-in' : 'td-inr'); setTimeout(() => n.classList.remove('td-in', 'td-inr'), 260); }
    if (!on) return;
    this.build(); this.refresh(); this.bottom();
    this._t = setInterval(() => { if (this.on() && document.visibilityState === 'visible') { this.refresh(); App.peekUpdate(); } }, 30000);
  },
  build() {
    const box = $('#today'); if (box.firstChild) return; const T = StudyTimer, E = (this.E = {});
    E.h1 = el('button', { class: 'td-h1 td-p', title: 'Abrir o plano de estudos', onclick: () => this.plan() });
    E.date = el('span', { class: 'td-date' }); E.plan = el('button', { class: 'td-link', onclick: () => this.plan() }, 'Ver plano');
    E.time = el('button', { class: 'td-time td-p', title: 'Abrir o cronômetro', onclick: (e) => T.open(e.currentTarget) }); E.who = el('b', {}); E.kind = el('small', {}); E.left = el('span', { class: 'td-left' });
    E.pp = el('button', { class: 'td-pp td-p', type: 'button' }); T.bindPP(E.pp);
    E.bar = el('div', { class: 'td-bar' }); E.list = el('section', { class: 'td-list' }); E.foot = el('div', { class: 'td-foot hidden' }); E.bot = el('section', { class: 'td-bot' });
    box.append(el('div', { class: 'td-head' },
      el('div', { class: 'td-fold td-tit' }, el('div', {}, el('div', { class: 'td-line' }, E.h1, el('span', { class: 'td-sp' }), E.date, E.plan))),
      el('div', { class: 'td-fold td-hero' }, el('div', {}, el('div', { class: 'td-line' }, E.time, el('span', { class: 'td-who' }, E.who, E.kind), el('span', { class: 'td-sp' }), E.left, E.pp)))),
    E.bar, E.list, E.foot, el('span', { class: 'td-sp' }), E.bot);
    window.addEventListener('resize', () => { applyUiScale(); if (this.on()) { this.fit(); this.barTx(); this.nav(0); } });
  },
  plan() { if (typeof StudyPlan !== 'undefined') StudyPlan.open(() => this.refresh()); },

  /* itens do plano de hoje, juntos por tipo e matéria, com o que já foi feito (mesma conta do cartão antigo "Hoje no plano") */
  items() {
    const P = StudyPlan, T = StudyTimer, now = Date.now(), its = P.dayItems(now); if (!its) return null;
    const d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(), st = new Map((P.stats(a, a + 864e5) || []).map((c) => [c.key, c])), g = new Map();
    for (const x of its) { const k = x.k + ':' + (x.k === 'r' ? '*' : x.f) + (x.dfr ? ':d' : ''), o = g.get(k) || { key: k, k: x.k, f: x.k === 'r' || x.f === '*' ? null : x.f, min: 0 }; o.min += x.min; if (x.end) o.end = 1; if (x.def) o.def = x.def; if (x.dfr) o.dfr = x.dfr; g.set(k, o); }
    const base = (o) => { const n = g.get(o.k + ':' + o.f); return n ? n.min * 60000 : 0; }; /* v1.62: o adiado de ontem conta o que passar da meta normal */
    const live = !T.idle();
    return [...g.values()].map((o) => {
      const gv = o.k === 'v' && !o.f, sb = o.k === 'r' ? RV_SUBJ : gv ? RW_SUBJ : subjectOfNote('f:' + o.f), c = st.get(sb.key) || {}, d0 = o.k === 'q' ? c.q || 0 : o.k === 'v' && !gv ? c.v || 0 : c.e || 0;
      const done = o.dfr ? Math.max(0, d0 - base(o)) : d0, goal = o.min * 60000;
      const on = live && (o.k === 'r' ? T.st.q === 'r' : gv ? this.gvOn(its) : (T.st.subj || null) === o.f && (o.k === 'q' ? T.st.q === true : o.k === 'v' ? T.st.q === 'v' : !T.st.q));
      const real = !o.dfr && g.has(o.key + ':d') ? Math.min(done, goal) : done; /* v2.81.1: com um adiado de ontem do mesmo tipo, o que passa da meta de hoje já aparece nele */
      return { ...o, gv, sb, done, real, goal, on, hit: !o.end && !o.def && reached(done, goal) };
    });
  },
  /* revisão geral em andamento: sem matéria ou com uma matéria que não tem revisão no plano de hoje (o tempo conta para a geral) */
  gvOn(its) { const s = StudyTimer.st; return s.q === 'v' && !(s.subj && (its || []).some((x) => x.k === 'v' && x.f === s.subj)); },
  /* o que aparece: linhas por matéria + a linha Revisar */
  model() {
    const P = StudyPlan, its = this.items(), L = its || [], rows = [], by = new Map(), away = [];
    for (const o of L) if (o.f) { let r = by.get(o.f); if (!r) { by.set(o.f, (r = { key: 's:' + o.f, f: o.f, name: o.sb.name, color: o.sb.color, its: [] })); rows.push(r); } r.its.push(o); }
    const ord = { e: 0, q: 1, v: 2 };
    for (const r of rows) { r.its.sort((a, b) => ord[a.k] - ord[b.k] || (a.dfr ? 1 : 0) - (b.dfr ? 1 : 0)); if (r.its.every((o) => o.def)) away.push(r); }
    const show = rows.filter((r) => !away.includes(r)), gv = L.find((o) => o.gv), er = L.find((o) => o.k === 'r');
    let pend = 0, fc = 0, any = false; try { pend = P.pending().length; if (pend && typeof Tec !== 'undefined') pend = Math.min(pend, Math.max(Tec.errQuota(), 0)); } catch (_) {} /* v2.28: só o que cabe no tempo de hoje */
    try { if (typeof Cards !== 'undefined' && Cards.D) { fc = Cards.dueCount(); any = Cards.D.list.some((c) => !c.sus); } } catch (_) {}
    const rv = { key: 'rev', name: 'Revisar', color: RW_SUBJ.color, its: [], extra: [] };
    if (gv) rv.its.push(gv); if (er) rv.its.push(er);
    /* v2.44.1 (decisão dele, 24/12/2026): revisão, erros e cartões seguem o plano — sem o item no dia, não aparecem; cartões = parte do tempo de revisão
       (somem quando ele acaba). Só sem plano nenhum continuam como atalho. */
    const rec = its && typeof RevDay !== 'undefined' ? RevDay.today() : null; /* v2.50: com a divisão do dia, os cartões e a releitura são botões do próprio item de revisão */
    const vs = L.filter((o) => o.k === 'v'), vOpen = vs.some((o) => !o.hit && !o.end && !o.def);
    if (!its) { if (pend) rv.extra.push('err'); if (fc) rv.extra.push('fc'); } else if (!rec && vOpen && (fc || (gv && any))) rv.extra.push('fc');
    if (rv.its.length || rv.extra.length) show.push(rv);
    const shut = (o) => !!(o.hit || o.end || (o.k === 'r' && rec && rec.he > 1)); /* feito (a meta aceita 30 s a menos) */
    let left = 0; for (const o of L) if (!o.def && !shut(o)) left += Math.max(0, o.goal - o.done); /* v2.81.1: item com ✓ não deve nada (quatro sobras de segundos somavam "1 min para hoje") */
    const bars = [...rows, { key: 'rev', color: RW_SUBJ.color, its: rv.its }].map((r) => ({ key: r.key, name: r.name || 'Revisar', color: r.color, goal: r.its.reduce((n, o) => n + o.goal, 0), done: r.its.reduce((n, o) => n + o.real, 0), all: r.its.reduce((n, o) => n + (shut(o) ? o.real : Math.max(o.goal, o.real)), 0), ok: r.its.every(shut) })) /* v2.81.1 (pedido de 30/12/2026): o tempo feito de verdade, a mais ou a menos, sem arredondar para a meta; all = feito + o que falta */.filter((b) => b.goal > 0);
    const M = { its, rows: show, away, left, bars, pend, fc, rec }; M.cv = []; try { M.cv = this.convs(M, L); } catch (e) { logError(e, 'tempo convertido'); } return M;
  },
  /* v2.53: tempo encerrado que virou outra coisa (questões → revisão geral, erros ou estudo): M.cv = [{cmp: matéria de origem, ck: tipo de origem, k: destino, min, rest: ms que faltam}].
     Vira um bloco com seta ao lado do botão de origem (acts) e, na linha Revisar, a marca "+22 min" na cor da matéria (rowUpd). O que veio de fora é a ÚLTIMA parte do destino: falta dela = o que falta lá, até o tamanho dela */
  convs(M, L) {
    const cv = ((M.its && StudyPlan.dayItems0(Date.now())) || []).filter((x) => x.cmp && x.min >= 0.5), left = new Map(), sum = (A) => A.reduce((n, o) => n + (o.hit || o.end || o.def ? 0 : Math.max(0, o.goal - o.done)), 0);
    let qk = 0; if (M.rec) { const p = RevDay.part(M.rec, 'c', '*'); let T = p.hit ? 0 : Math.max(0, p.g - p.d); for (const x of [...cv].reverse()) if (RevDay.isQ(x)) { x.q = 1; x.rest = Math.min(x.min * 60000, T); T -= x.rest; qk += x.rest; } } /* v2.74.0: sobra curta = só cartões */
    const rest = (x) => (x.k === 'e' ? sum(L.filter((o) => o.k === 'e' && o.f === x.f && !o.dfr)) : M.rec ? RevDay.parts(M.rec).reduce((n, p) => n + (p.f === '*' && !p.hit ? Math.max(0, p.g - p.d) : 0), 0) - qk : sum(L.filter((o) => o.gv || o.k === 'r')));
    for (const x of [...cv].reverse()) { if (x.q) continue; const k = x.k === 'e' ? x.f : '*', T = left.has(k) ? left.get(k) : rest(x); x.rest = Math.min(x.min * 60000, T); left.set(k, T - x.rest); } /* duas matérias no mesmo destino: cada uma com a sua parte do que falta */
    return cv;
  },
  /* o bloco "→ revisão, 22 min ✓": tocar leva ao destino; concluído, abre as opções da linha (desfazer) */
  convAct(r, x, M) {
    const ok = x.rest < 30000, to = x.q ? 'flashcards' : { e: 'estudo', v: 'revisão geral', r: 'revisão e erros' }[x.k], run = StudyTimer.st.running;
    return { key: 'cv:' + x.id, cv: ok ? 'check' : '', st: ok ? 'done' : '', dim: run && !ok && !(x.k === 'e' ? !StudyTimer.st.q && StudyTimer.st.subj === r.f : StudyTimer.st.q === 'v' || StudyTimer.st.q === 'r'), ic: x.q ? 'cards' : { e: 'book', v: 'hist', r: 'redo' }[x.k], color: x.k === 'e' ? r.color : x.k === 'r' ? RV_SUBJ.color : RW_SUBJ.color, lb: '', val: this.dur(ok ? x.min * 60000 : x.rest), fill: ok ? 0 : 1 - x.rest / (x.min * 60000),
      aria: `${this.dur(x.min * 60000)} de ${{ e: 'estudo', q: 'questões', v: 'revisão' }[x.ck]} de ${r.name} viraram ${to}, ${ok ? 'feito' : 'faltam ' + this.dur(x.rest)}`,
      run: (b) => { if (ok) return menu(b, this.menuFor(r, this.M, b)); if (x.q) return RevDay.go('c', '*', b); const n = x.k !== 'e' && M.rec && RevDay.parts(M.rec).filter((p) => p.f === '*' && !p.hit).sort((a, c) => (c.k === 'e') * (x.k === 'r') - (a.k === 'e') * (x.k === 'r'))[0]; n ? RevDay.go(n.k, '*', b) : HomeTop.go({ k: x.k, f: x.k === 'e' ? r.f : null }, b); } };
  },
  acts(r, M, hot) {
    const T = StudyTimer, run = T.st.running, LB = { e: ['book', 'Estudar'], q: ['pen', 'Questões'], v: ['hist', 'Revisar'], r: ['redo', 'Erros'] }, out = [];
    for (const o of r.its) {
      if (o.k === 'v' && !o.end && !o.def && !o.dfr && M.rec && M.rec.s[o.f || '*']) { /* v2.50: revisão = cartões + releitura, cada um com o tempo dele */
        const f = o.f || '*', C = RevDay.part(M.rec, 'c', f), R = RevDay.part(M.rec, 'l', f), here = o.on ? RevDay.curK(M.rec, f) : '', h1 = o === hot ? (!C.hit && C.g > 0 ? 'c' : 'l') : '';
        for (const p of [C, R]) { if (!(p.g > 30000) && !(p.d > 30000) && !(p.hit && p.n)) continue; const s1 = p.hit ? 'done' : here === p.k ? 'on' : h1 === p.k ? 'hot' : '', n = Math.max(0, p.of - p.n);
          out.push({ key: o.key + ':' + p.k, st: s1, now: run && p.hit && here === p.k, dim: run && s1 !== 'on' && s1 !== 'done', ic: s1 === 'done' ? 'check' : RevDay.IC[p.k], lb: RevDay.NAME[p.k], sub: p.k === 'c' && !p.hit && n ? String(n) : '', val: p.hit ? this.dur(p.d) : this.dur(Math.max(60000, p.g - p.d)), cool: p.k === 'c', fill: p.hit ? 0 : Math.min(1, Math.max(p.d / Math.max(1, p.g), p.of ? p.n / p.of : 0)), aria: `${RevDay.NAME[p.k]}, ${o.sb.name}, ${this.dur(p.d)} de ${this.dur(p.g)}`, run: (b) => RevDay.go(p.k, f, b) }); }
        continue; }
      const st = o.end ? 'end' : o.def ? 'def' : o.hit || (o.k === 'r' && M.rec && M.rec.he > 1) ? 'done' /* v2.53: bateu a meta = feito, mesmo com o cronômetro ainda nele (antes só depois de zerar) */ : o.on ? 'on' : o === hot ? 'hot' : '', [ic, lb] = LB[o.k], rest = o.goal - o.done;
      const val = st === 'done' || st === 'end' ? (o.real >= 60000 ? this.dur(o.real) : '') : st === 'def' ? 'amanhã' : o.on ? 'abrir' : this.dur(o.done >= 60000 ? Math.max(60000, rest) : o.goal);
      out.push({ key: o.key, st, now: run && o.on && st === 'done', dim: run && !o.on && st !== 'done' && st !== 'end', ic: st === 'done' || st === 'end' ? 'check' : st === 'def' ? 'later' : ic, lb: st === 'done' || st === 'end' ? { e: 'Estudo', q: 'Questões', v: 'Revisão', r: 'Erros' }[o.k] /* v2.53: o ✓ já diz que está feito; o nome diz o quê */ : st === 'def' ? 'Adiado' : o.gv ? 'Revisão' : lb, sub: o.dfr ? 'de ontem' : o.k === 'r' && M.pend && !['done', 'end', 'def'].includes(st) ? String(M.pend) : '', val, warm: o.k === 'r' && !!M.pend, fill: st === 'done' || st === 'end' || st === 'def' ? 0 : o.goal ? Math.min(1, o.done / o.goal) : 0,
        aria: `${lb}, ${o.sb.name}, ${this.dur(o.done)} de ${this.dur(o.goal)}`, run: (b) => HomeTop.go(o, b) });
      for (const x of M.cv) if (o.f && o.end && x.cmp === o.f && x.ck === o.k && !!x.cy === !!o.dfr) out.push(this.convAct(r, x, M));
    }
    if (M.rec) { const i = out.findIndex((x) => x.key === 'v:*:l'); if (i >= 0) out.push(out.splice(i, 1)[0]); } /* cartões, erros, reler */
    for (const x of r.extra || []) out.push(x === 'err' ? { key: 'err', st: '', dim: run, ic: 'redo', lb: 'Erros', val: String(M.pend), warm: true, fill: 0, aria: `${M.pend} erros para hoje`, run: () => StudyPlan.redoPop() }
      : { key: 'fc', st: '', dim: run && T.st.q !== 'v', ic: 'cards', lb: 'Cartões', val: M.fc ? String(M.fc) : '', cool: true, fill: 0, aria: `${M.fc} flashcards para hoje`, run: () => (r.its.some((o) => o.gv) ? Cards.study(null, { rev: true }) : Cards.study(null)) }); /* com revisão no plano, os cartões ligam o cronômetro em revisão */
    return out;
  },
  /* reaproveita os elementos por chave (x.key); com anim, os que saem deslizam por cima (fora do fluxo) e os outros vão ao lugar novo pelo flow() */
  sync(par, list, make, upd, anim) {
    const first = !par._init, old = new Map(); par._init = 1; for (const n of par.children) if (!n._out) old.set(n._key, n); let prev = null;
    for (const x of list) {
      let n = old.get(x.key); old.delete(x.key); if (!n) { n = make(x); n._key = x.key; if (anim && !first && !this.calm()) n.animate([{ opacity: 0, transform: 'translateX(48px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
      upd(n, x); const ref = prev ? prev.nextSibling : par.firstChild; if (n !== ref) par.insertBefore(n, ref); prev = n;
    }
    for (const n of old.values()) { if (!anim || this.calm()) { n.remove(); continue; } n._out = 1; n.style.cssText += `;position:absolute;left:0;right:0;top:${n._y || 0}px;height:${n._h || 0}px;pointer-events:none`; n.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(48px)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => n.remove(), 220); }
  },
  set(n, v) { if (n.textContent !== v) n.textContent = v; },

  /* v2.37.2: muda tudo de uma vez e desliza cada bloco do lugar antigo até o novo, só com transform (antes a altura das linhas era animada e a tela era redesenhada a cada quadro) */
  flow(fn) {
    const E = this.E, pick = () => [E.bar, ...E.list.children, E.foot, E.bot].filter((n) => n && !n._out), was = new Map(); if (this.calm() || !E || !E.list.firstChild || !E.list.offsetHeight) return fn();
    for (const n of pick()) { was.set(n, n.getBoundingClientRect().top); if (n.parentNode === E.list) { n._y = n.offsetTop; n._h = n.offsetHeight; } } const sc = $('#today'), y = sc.scrollTop; fn(); if (sc.scrollTop !== y) return; const z = uiScale();
    for (const n of pick()) { if (!was.has(n) || !n.offsetHeight) continue; const dy = (was.get(n) - n.getBoundingClientRect().top) / z; if (Math.abs(dy) > 1) n.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  },
  refresh() { if (this.on() && this.E && typeof RevDay !== 'undefined' && StudyTimer.st && StudyTimer.log) RevDay.tick(); /* cartões, erros ou releitura que acabaram com o cronômetro parado */ if (this.on() && this.E) this.flow(() => this.refresh0()); },
  refresh0() {
    if (!this.on() || !this.E) return; const E = this.E, d = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace('-feira', ''); this.set(E.date, d.charAt(0).toUpperCase() + d.slice(1));
    if (typeof StudyPlan === 'undefined' || !StudyTimer.st || !StudyTimer.log) { this.set(E.h1, 'Hoje'); if (StudyTimer._initP && !this._wp) { this._wp = 1; StudyTimer._initP.then(() => { this._wp = 0; this.refresh(); }); } return; } /* cronômetro ainda carregando */
    let M; try { M = this.model(); } catch (e) { logError(e, 'tela Hoje'); return; } this.M = M;
    const w = StudyPlan.week(Date.now()), T = StudyTimer, live = !T.idle();
    this.set(E.h1, M.its && M.its.length ? (M.left < 30000 ? 'Dia cumprido' : this.long(M.left) + ' para hoje') : w && w.name === 'Descanso' ? 'Semana de descanso' : w && Object.values(w.days || {}).some((L) => L && L.length) ? 'Dia de descanso' /* v2.91.0: o plano deixa este dia livre */ : 'Nada planejado para hoje');
    this.set(E.plan, M.its && M.its.length ? 'Ver plano' : 'Abrir o plano');
    $('#today').classList.toggle('live', live); this.hero(M);
    E.bar.classList.toggle('hidden', !M.bars.length);
    this.sync(E.bar, M.bars, () => el('i', { role: 'img' }, el('em', {}), el('b', {}, el('em', {}))), (n, b) => this.barUpd(n, b)); this.barTx();
    const hot = live ? null : M.rows.flatMap((r) => r.its).find((o) => !o.hit && !o.end && !o.def && !(o.k === 'r' && M.rec && M.rec.he > 1));
    this.sync(E.list, M.rows, () => this.rowEl(), (n, r) => this.rowUpd(n, r, M, hot), true);
    E.foot.classList.toggle('hidden', !M.away.length); if (M.away.length) { E.foot.innerHTML = ''; E.foot.append(el('span', {}, 'Adiado para amanhã: ' + M.away.map((r) => r.name).join(', ')), el('button', { class: 'td-link', onclick: (e) => { const back = (r) => { for (const o of r.its) StudyPlan.setDefer(Date.now(), r.f, false, o.k); this.refresh(); }; if (M.away.length === 1) back(M.away[0]); else menu(e.currentTarget, M.away.map((r) => ({ label: r.name, icon: 'undo', run: () => back(r) }))); } }, 'Trazer de volta')); }
    this.fit();
  },
  /* v2.54 (pedido de 26/12/2026): o tempo dentro da barra, "10/40 min". O texto existe duas vezes: escuro sobre a parte clara e, dentro do pedaço cheio, na cor que se lê
     sobre ele. O cheio desliza (translateX) e o texto dele volta o mesmo tanto, então as duas cópias ficam no mesmo lugar e só a cor muda */
  barUpd(n, b) {
    /* v2.81.1: cheio = feito; o segmento cresce com o que passou da meta, e dois riscos marcam onde ela estava. ✓ = acabou, mesmo com segundos a menos */
    const W = b.all > 0 ? b.all : b.goal, k = b.ok ? 1 : clamp(b.done / W, 0, 1), off = (1 - k) * 100, m = (ms) => Math.round(ms / 60000), g = m(b.goal), d = m(b.done), c = b.color || '#1c6b80', ov = b.ok && b.done > b.goal + 30000; n.style.flexGrow = W; n.classList.toggle('ov', ov); n.style.setProperty('--g', (ov ? (b.goal / b.done) * 100 : 100) + '%'); n.style.setProperty('--c', c); n.style.setProperty('--on', Groups.ctr(c) >= 3 ? '#fff' : '#1b1b1b');
    n.lastChild.style.transform = `translateX(${-off}%)`; n.lastChild.firstChild.style.transform = `translateX(${off}%)`; const v = b.ok ? '✓ ' : ''; n._t = [`${v}${d}/${g} min`, `${v}${d}/${g}`, `${d}/${g}`]; n._f = W; n.setAttribute('aria-label', `${b.name || ''}: ${d} de ${g} minutos${b.ok ? ', feito' : ''}`);
  },
  /* cabe "10/40 min"? senão "10/40"; senão nada (a largura sai da conta, sem medir cada barra) */
  barTx() {
    const B = this.E.bar, L = [...B.children].filter((n) => n._t && !n._out), W = B.clientWidth - 6 * (L.length - 1), sum = L.reduce((n, x) => n + x._f, 0); if (!(W > 0) || !sum) return;
    for (const n of L) { const w = (W * n._f) / sum - 12, t = n._t.find((x) => x.length * 7.3 <= w) || ''; for (const e of n.querySelectorAll('em')) this.set(e, t); }
  },
  /* altura das linhas: de 64 a 96 px, para o dia caber sem rolar */
  fit() { const box = $('#today'), M = this.M; if (!M) return; const n = Math.max(1, M.rows.length), free = box.clientHeight - (box.classList.contains('live') ? 338 : 300) - (M.away.length ? 40 : 0); box.style.setProperty('--rh', clamp(Math.floor(free / n), 64, 96) + 'px'); },
  rowEl() {
    const n = el('div', { class: 'td-row td-fold' }, el('div', {}, el('div', { class: 'td-rin' }, el('span', { class: 'td-nm' }, el('i', { class: 'td-dot' }), el('span', { class: 'td-nt' }, el('b', {}), el('span', { class: 'td-from' }), el('button', { class: 'td-ler td-p' }))), el('span', { class: 'td-acts' }), el('button', { class: 'td-more td-p', title: 'Mais opções' })))), q = (s) => n.querySelector(s);
    n._ = { dot: q('.td-dot'), nm: q('.td-nm b'), from: q('.td-from'), ler: q('.td-ler'), acts: q('.td-acts'), more: q('.td-more') }; n._.more.innerHTML = tdSvg('dots'); return n;
  },
  rowUpd(n, r, M, hot) {
    const _ = n._; _.dot.style.background = r.color; this.set(_.nm, r.name); { const F = r.key === 'rev' ? M.cv.filter((x) => x.k !== 'e') : [], k = F.map((x) => x.id + Math.round(x.min)).join(); if (_.fk !== k) { _.fk = k; _.from.innerHTML = ''; for (const x of F) { const sb = subjectOfNote('f:' + x.cmp), t = `mais ${this.dur(x.min * 60000)} de ${sb.name}`, g = el('span', { title: t, 'aria-label': t, role: 'img', html: tdSvg({ e: 'book', q: 'pen', v: 'hist' }[x.ck]) }, '+' + this.dur(x.min * 60000)); g.style.setProperty('--c', sb.color); _.from.append(g); } } } const cn = (x) => (x.its.length + (x.extra || []).length) + (!M.cv.length ? 0 : x.f ? M.cv.filter((c) => c.cmp === x.f).length : x.its.some((o) => o.gv) && M.rec ? 1 : 0); n.style.setProperty('--gap', Math.max(0, Math.min(3, Math.max(...M.rows.map(cn))) - cn(r))); /* colunas alinhadas: Estudar embaixo de Estudar */ n.classList.toggle('fin', !!r.f && r.its.every((o) => o.hit || o.end));
    { const o = r.f && typeof Guia !== 'undefined' && r.its.find((x) => x.k === 'e' && !x.end && !x.def); let g = null; if (o) try { g = Guia.today(r.f, o.min); } catch (e) { logError(e, 'o que ler'); } /* v2.91.0 */ this.set(_.ler, g ? g.t : ''); _.ler.hidden = !g; if (g) { _.ler.classList.toggle('ok', !!g.ok); _.ler.setAttribute('aria-label', `Ler ${g.t}, ${r.name}`); _.ler.onclick = () => Guia.open(g); } }
    const opts = () => this.menuFor(r, this.M, _.more); _.more.style.visibility = opts().length ? '' : 'hidden'; _.more.setAttribute('aria-label', 'Mais opções de ' + r.name); _.more.onclick = () => menu(_.more, opts());
    this.sync(_.acts, this.acts(r, M, hot), () => { const b = el('button', { class: 'td-act td-p' }); b.innerHTML = '<i class="td-fill"></i><span class="td-ic"></span><span class="td-lb"><b></b><small></small></span><span class="td-v"></span>'; return b; }, (b, a) => {
      const was = b._st; b._st = a.st; b.className = 'td-act td-p' + (a.st ? ' ' + a.st : '') + (a.dim ? ' dim' : '') + (a.warm ? ' warm' : '') + (a.cool ? ' cool' : '') + (a.cv != null ? ' cv' : '') + (a.now ? ' now' : ''); if (a.color) b.style.setProperty('--c', a.color);
      const ik = a.ic + (a.cv || ''); if (b._ic !== ik) { b._ic = ik; b.children[1].innerHTML = a.cv != null ? tdSvg('to') + tdSvg(a.ic) + (a.cv ? tdSvg('check') : '') : tdSvg(a.ic); b.children[1].classList.toggle('draw', a.ic === 'check' && was !== undefined); }
      this.set(b.children[2].firstChild, a.lb); this.set(b.children[2].lastChild, a.sub || ''); this.set(b.children[3], a.val); b.firstChild.style.transform = `scaleX(${a.fill})`; b.setAttribute('aria-label', a.aria); b.onclick = () => a.run(b);
    });
  },
  /* ⋮ da linha: Adiar, Acabaram/Encerrar e desfazer (as regras são do StudyPlan) */
  menuFor(r, M, anchor) {
    const P = StudyPlan, now = Date.now(), out = [], KN = { e: 'o estudo', q: 'as questões', v: 'a revisão' }, fin = () => this.refresh();
    if (!r.f) {
      const gv = r.its.find((o) => o.gv); if (M && M.rec && M.rec.s['*'] && !M.rec.s['*'].hl) out.push({ label: 'Dar a releitura por feita', icon: 'check', run: () => { RevDay.endRead('*'); fin(); this.snack('Releitura de hoje dada por feita', () => { RevDay.backRead('*'); fin(); }); } });
      if (gv) out.push({ label: 'Só ligar o cronômetro da revisão', icon: 'timer', run: () => HomeTop.go(gv, anchor, true) }, { label: 'Ver o que revisar, sem cronômetro', icon: 'eye', run: () => RevPlan.recent() });
      if (M && (M.pend || r.its.some((o) => o.k === 'r'))) out.push({ label: 'Lista de erros para refazer', icon: 'checklist', run: () => P.redoPop() }); return out;
    }
    const can = r.its.filter((o) => !o.dfr && !o.def && !o.end && !o.hit && !P.hasDfr(now, r.f, o.k)), many = r.its.filter((o) => !o.dfr).length > 1;
    const defer = (L, what) => { for (const o of L) P.setDefer(now, r.f, true, o.k); fin(); this.snack(`${what} para amanhã`, () => { for (const o of L) P.setDefer(now, r.f, false, o.k); fin(); }); };
    if (can.length > 1 || (can.length === 1 && !many)) out.push({ label: 'Adiar para amanhã', icon: 'chevRight', run: () => defer(can, r.name) });
    if (many) for (const o of can) out.push({ label: `Adiar só ${KN[o.k]}`, icon: 'chevRight', run: () => defer([o], `${KN[o.k].replace(/^\w+ /, '').replace(/^./, (c) => c.toUpperCase())} de ${r.name}`) });
    { const o = typeof Guia !== 'undefined' && r.its.some((x) => x.k === 'e') && Guia.ok && Leitura.ok ? Guia.at(r.f) : null; if (o && Leitura.nb[o.h.id]) { const nm = o.k === 'EX' ? 'a aula extra' : 'a aula ' + o.k; out.push({ label: `Terminei ${nm}`, icon: 'check', run: () => { const u = Guia.finish(o.h); fin(); if (u) this.snack(`${nm[2].toUpperCase() + nm.slice(3)} terminada`, () => { clearTimeout(this._ta); u(); fin(); }); clearTimeout(this._ta); this._ta = setTimeout(() => Guia.auto(), 6000); /* dá tempo de desfazer */ } }); } } /* v2.92.0 */
    const E = [];
    for (const o of r.its) {
      if (o.dfr) { const D = P.dfrOf(now, r.f, o.k), on = D.some((d) => d.end); if (!D.length || (!on && o.hit)) continue; /* o que veio de ontem */
        E.push({ label: on ? `Desfazer: ${KN[o.k]} de ontem voltam a valer` : `Já acabei ${KN[o.k]} de ontem`, icon: on ? 'undo' : 'check', run: () => { if (!on && D.reduce((s, d) => s + Math.max(0, P.defRest(d) - P.dfrDone(d)), 0) > 0.5) return P.endPop(anchor, now, r.f, fin, D); P.setDfrEnd(D, !on); fin(); } }); continue; }
      if (o.def) { E.push({ label: `Trazer ${KN[o.k]} de volta para hoje`, icon: 'undo', run: () => { P.setDefer(now, r.f, false, o.k); fin(); } }); continue; }
      if (o.end) { E.push({ label: o.k === 'q' ? 'Desfazer: ainda há questões' : `Desfazer: continuar ${KN[o.k]}`, icon: 'undo', run: () => { P.setQEnd(now, r.f, false, o.k); fin(); } }); continue; }
      if (!o.hit && (o.k === 'q' || o.done > 0)) E.push({ label: o.k === 'q' ? 'Acabaram as questões' : `Encerrar ${KN[o.k]} por hoje`, icon: 'check', run: () => {
        if (o.k === 'q' && P.compRest(now, r.f) > 0.5) return P.endPop(anchor, now, r.f, fin); P.setQEnd(now, r.f, true, o.k); fin(); this.snack(`${r.name}: ${o.k === 'q' ? 'questões' : o.k === 'v' ? 'revisão' : 'estudo'} por hoje, encerrado`, () => { P.setQEnd(now, r.f, false, o.k); fin(); }); } });
    }
    if (out.length && E.length) out.push('-'); out.push(...E); if (Store.folders.some((f) => f.id === r.f)) { if (out.length) out.push('-'); out.push({ label: 'Abrir a pasta', icon: 'folder', run: () => Library.openFolder(r.f) }); } return out;
  },

  /* ---------- cronômetro grande ---------- */
  hero(M) {
    const E = this.E, T = StudyTimer, s = T.st, live = !T.idle(); if (!live) return; const brk = s.mode === 'pomodoro' && s.phase !== 'focus';
    const cs = T.curSubj(), nm = s.q === 'r' ? 'Caderno de erros' : s.q === 'v' && this.gvOn(M && M.its) ? 'Revisão geral' : cs.name;
    this.set(E.time, T.display()); this.set(E.who, nm); this.set(E.kind, this.kindTx());
    this.set(E.left, M && M.its && M.left >= 30000 ? 'Faltam ' + this.long(M.left) : M && M.its && M.its.length ? 'Dia cumprido' : '');
    $('#today').classList.toggle('pz', !s.running); const k = s.running ? 'r' : 'p'; if (E.pp._k !== k) { E.pp._k = k; E.pp.title = s.running ? 'Pausar' : 'Continuar'; E.pp.setAttribute('aria-label', E.pp.title); E.pp.innerHTML = s.running ? '<svg viewBox="0 0 24 24"><rect x="6.5" y="5" width="4" height="14" rx="1.3"/><rect x="13.5" y="5" width="4" height="14" rx="1.3"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5.200v13.600a1 1 0 0 0 1.5.860l10.6-6.800a1 1 0 0 0 0-1.720L9.5 4.340A1 1 0 0 0 8 5.200Z"/></svg>'; }
  },
  /* chamado a cada segundo pelo StudyTimer.paint: mudou de estado → atualiza tudo; senão, só o relógio */
  tick() {
    if (!this.on() || !this.E) return; const s = StudyTimer.st, k = [StudyTimer.idle(), s.running, s.subj, s.pg, s.q, s.mode, s.phase, this.hitNow(), s.running ? Math.floor(Date.now() / 60000) : 0].join('|'); /* v2.53: bater a meta e cada minuto também atualizam a tela */
    if (k !== this._tk) { this._tk = k; return this.refresh(); } if (!StudyTimer.idle()) { this.set(this.E.time, StudyTimer.display()); this.set(this.E.kind, this.kindTx()); }
  },
  hitNow() { try { const p = StudyTimer.idle() ? null : StudyTimer.prog(); return !!(p && !p.tm && reached(p.d, p.g)); } catch (_) { return false; } },
  /* o que está rodando e quanto falta dele (v2.50) */
  kindTx() {
    const T = StudyTimer, s = T.st; if (s.mode === 'pomodoro' && s.phase !== 'focus') return T.phaseName(); const p = T.prog(), k = p && p.p ? p.p.k : '';
    return (s.running ? '' : 'Pausado, ') + (s.q === 'r' ? 'Erros' : s.q === 'v' ? (k === 'c' ? 'Cartões' : k === 'l' ? 'Releitura' : 'Revisão') : s.q ? 'Questões' : 'Estudo') + (p && !p.tm ? (!reached(p.d, p.g) ? `, ${this.dur(Math.max(60000, Math.ceil((p.g - p.d) / 60000) * 60000))} para acabar` : ', feito') : '');
  },

  /* ---------- parte de baixo: continuar, pastas, nova nota ---------- */
  bottom() {
    const B = this.E.bot, id = (Store.settings.recent || []).find((x) => Store.heads[x] && !Library.hid(Store.heads[x])), h = id && Store.heads[id], key = h ? id + '|' + (h.updated || 0) + '|' + h.title : ''; let c = B._cont; if (!c || B._ck !== key) { B._ck = key; c = B._cont = h ? this.cont(id, h) : null; }
    const last = (f) => Library.folderStats(f).latest || 0, F = Library.children(null).sort((a, b) => last(b) - last(a)).slice(0, 3).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true })); /* as 3 usadas por último; todas ficam em Pastas */
    B.innerHTML = ''; if (c) B.append(c);
    for (const f of F) { const t = el('button', { class: 'td-tile td-p', onclick: () => this.grow(t, () => Library.openFolder(f.id)) }, el('span', { class: 'td-fi', html: folderSvg(f.color || FOLDER_COLORS[0]) }), el('span', { class: 'td-tn' }, f.name)); B.append(t); }
    const nw = el('button', { class: 'td-tile td-new td-p', onclick: async () => { const n = await newNoteDialog(null); if (n) App.openNote(n.id); } }); nw.innerHTML = tdSvg('plus') + '<span class="td-tn">Nova nota</span>'; B.append(nw);
  },
  cont(id, h) {
    const img = el('img', { alt: '' }); if (h.thumb) img.src = h.thumb; const cv = Library.coverEl(h, true), pg = el('small', {}, h.pages > 1 ? h.pages + ' páginas' : '');
    const card = el('button', { class: 'td-cont td-p', onclick: () => App.openNote(id) }, el('span', { class: 'td-th' + (cv ? ' has-cover' : '') }, cv || img), el('span', { class: 'td-ct' }, el('small', {}, 'Continuar de onde parei'), el('b', {}, h.title || 'Sem título'), pg));
    (async () => { try { const v = ((await DB.get('meta', 'views')) || {})[id]; if (!v || !(v.page > 0)) return; const n = await Store.getNote(id), p = n && n.pages[v.page]; if (!p) return; pg.textContent = `página ${v.page + 1} de ${n.pages.length}`; if (!cv) img.src = await pageThumb(n, p); } catch (_) {} })(); /* miniatura da página onde parou */
    return card;
  },
  /* a pasta tocada cresce até virar a tela */
  grow(from, fn) {
    const top = $('.lib-top'); if (this.calm() || !from.animate || !top) return fn(); const r = from.getBoundingClientRect(), y0 = top.getBoundingClientRect().bottom, g = el('div', { class: 'td-grow' }); g.style.top = y0 + 'px'; document.body.append(g);
    const H = innerHeight - y0, a = `translate(${r.left}px,${r.top - y0}px) scale(${r.width / innerWidth},${r.height / H})`; let ok = false; const go = () => { if (ok) return; ok = true; try { fn(); } finally { const o = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out' }); o.onfinish = () => g.remove(); setTimeout(() => g.remove(), 400); } };
    g.style.transformOrigin = '0 0'; g.animate([{ transform: a }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' }).onfinish = go; setTimeout(go, 230);
  },
  /* aviso com Desfazer (5 s) */
  snack(msg, undo) {
    clearTimeout(this._st); let n = $('#tdSnack'); if (!n) { n = el('div', { id: 'tdSnack', role: 'status' }); document.body.append(n); } n.innerHTML = ''; n.style.transform = n.style.transition = ''; if (!n._sw) { n._sw = 1; Motion.swipe(n, { ax: 'y', to: 1, dist: 26, close: () => { clearTimeout(this._st); n.style.transition = ''; n.style.transform = ''; n.classList.remove('on'); } }); } n.append(el('span', {}, msg), el('button', { class: 'td-p', onclick: () => { n.classList.remove('on'); undo(); } }, 'Desfazer'));
    void n.offsetWidth; n.classList.add('on'); this._st = setTimeout(() => n.classList.remove('on'), 5000);
  },
};

/* v2.37.1: troca de página lado a lado (Relatório e IA): a que sai (cópia parada, .rl-gh) e a que entra andam juntas, só com transform.
   begin() ANTES de repintar; depois run(). n = 1 entra pela direita, -1 pela esquerda. O arrasto do Relatório não passa por aqui: é rolagem nativa (Report.swipe). */
const Slide = {
  s: null,
  begin(mv, top) {
    this.end(); const sc = mv.closest('.rl-sc'), y = sc.scrollTop; if (Today.calm() || !mv.offsetWidth) { if (top != null) sc.scrollTop = top; return false; }
    const g = mv.cloneNode(true); g.classList.add('rl-gh'); g.setAttribute('aria-hidden', 'true'); g.inert = true; mv.parentNode.append(g); mv.classList.add('q'); if (top != null) sc.scrollTop = top; this.s = { mv, sc, g, y, a: [] }; this.fix(); return true;
  },
  /* a rolagem mudou depois do begin: a cópia continua na altura em que estava */
  fix() { const s = this.s; if (s) s.g.style.top = s.sc.scrollTop - s.y + 'px'; },
  run(n) {
    const s = this.s; if (!s) return; n = Math.sign(n); const o = { duration: 300, easing: 'cubic-bezier(.35,.1,.15,1)', fill: 'both' }, at = (pc) => `translate3d(${pc}%,0,0)`;
    s.a = [s.g.animate([{ transform: at(0) }, { transform: at(-n * 100) }], o), s.mv.animate([{ transform: at(n * 100) }, { transform: at(0) }], o)];
    const fim = () => { if (this.s === s) this.end(); }; s.a[1].onfinish = fim; setTimeout(fim, o.duration + 150);
  },
  end() { const s = this.s; if (!s) return; this.s = null; for (const a of s.a) { a.onfinish = null; a.cancel(); } s.mv.style.transform = ''; s.g.remove(); void s.mv.offsetWidth; s.mv.classList.remove('q'); },
};
