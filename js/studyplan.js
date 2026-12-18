'use strict';
/* ===== v1.14 — Plano de estudos (o cronograma da semana vira as metas) e caderno de erros =====
   Fica em StudyTimer.log.plan (vai junto do histórico de estudo no backup, estudo.json):
     plans:  [{id, name, days: {0..6 (getDay): [{id, f: idDaPastaMatéria, k: 'e' estudo | 'q' questões, min}]}, hist: [{until, days}]}]
     cycle:  {start: 'AAAA-MM-DD' (segunda), seq: [idDoPlano…] (ex.: Foco, Foco, Foco, Recuperação), anchors: [{from: segunda, pos}]}
     weeks:  {'segunda': {plan: id | '-' (descanso), days?: {…} (cópia editada só para aquela semana)}}
   A semana do ciclo = (pos da âncora mais recente) + semanas desde ela; "esta semana é a semana N" grava uma âncora (as semanas
   anteriores não mudam). Editar um plano vale da semana atual em diante (o que valia antes fica em hist).
   Caderno de erros: StudyTimer.log.errs = [{id, t, f (matéria), n (nota), aula, q, txt, done}] — perguntado a cada ✗. */
const PL_DOW = [1, 2, 3, 4, 5, 6, 0], PL_DN = { 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex', 6: 'Sáb', 0: 'Dom' };
const StudyPlan = {
  data() { const L = typeof StudyTimer !== 'undefined' && StudyTimer.log; return (L && L.plan) || null; },
  ensure() {
    const L = StudyTimer.log;
    if (!L.plan) { const f = { id: uid(), name: 'Foco', days: {} }, r = { id: uid(), name: 'Recuperação', days: {} }; L.plan = { plans: [f, r], cycle: { start: null, seq: [f.id, f.id, f.id, r.id], anchors: [] }, weeks: {} }; }
    return L.plan;
  },
  save() { StudyTimer.saveLog(); },
  dk(t) { return StudyTimer.dayKey(typeof t === 'string' ? Date.parse(t + 'T12:00') : t); },
  dateOf(t) { return typeof t === 'string' ? new Date(t + 'T12:00') : new Date(t); },
  monOf(t) { const d = this.dateOf(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return StudyTimer.dayKey(d.getTime()); },
  weeksBetween(a, b) { return Math.round((Date.parse(b + 'T12:00') - Date.parse(a + 'T12:00')) / 6048e5); },
  plan(id) { const P = this.data(); return (P && P.plans.find((p) => p.id === id)) || null; },
  planDays(p, mon) { const h = (p.hist || []).find((x) => mon <= x.until); return h ? h.days : p.days; },
  active() { const P = this.data(); return !!(P && P.cycle && P.cycle.start && P.cycle.seq.length); },
  subjects() { return Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); },
  /* informação da semana de t: {mon, pos, n, pid, name, days, custom} — null = sem plano (valem as metas antigas) */
  /* v1.48: períodos (ex.: férias) — {id, name, from, to ('AAAA-MM-DD', inclusive), plan}; nos dias deles vale o plano do período */
  periods() { const P = this.data(); return (P && P.periods) || []; },
  periodAt(t) { const k = this.dk(t); return this.periods().find((x) => x.from && x.to && x.from <= k && k <= x.to && this.plan(x.plan)) || null; },
  week(t) {
    const P = this.data(); if (!P || !P.plans.length) return null;
    const mon = this.monOf(t), C = P.cycle || {}, W = (P.weeks || {})[mon], n = (C.seq || []).length;
    let pos = null, pid = null;
    if (C.start && n && mon >= C.start) {
      /* depois de um período o ciclo recomeça da 1ª semana (segunda da semana em que o período termina + 1 dia) */
      const after = this.periods().filter((x) => x.to).map((x) => ({ from: this.monOf(StudyReport.addDays(Date.parse(x.to + 'T12:00'), 1)), pos: 0 }));
      const A = [{ from: C.start, pos: 0 }, ...(C.anchors || []), ...after].filter((a) => a.from <= mon && a.from >= C.start).sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)).pop();
      pos = (((A.pos + this.weeksBetween(A.from, mon)) % n) + n) % n; pid = C.seq[pos];
    }
    if (W && W.plan) pid = W.plan;
    const per = !(W && (W.plan || W.days)) && this.periodAt(t);
    if (per) { const p = this.plan(per.plan); return { mon, pos: null, n, pid: p.id, per, custom: false, days: this.planDays(p, mon), name: per.name || p.name }; }
    if (!pid && !(W && W.days)) return null;
    const p = pid && pid !== '-' ? this.plan(pid) : null;
    return { mon, pos, n, pid, custom: !!(W && W.days), days: W && W.days ? W.days : p ? this.planDays(p, mon) : {}, name: pid === '-' ? 'Descanso' : p ? p.name : 'Só esta semana' };
  },
  /* v1.59: "acabaram as questões" — StudyTimer.log.qEnd = {'AAAA-MM-DD': [idDaPastaMatéria]}. Naquele dia a meta de questões da
     matéria vira o tempo de questões que você fez (18 de 30 → 18 de 18 ✓); nada de tempo falso no histórico */
  /* v1.60: também estudo ('e:' + pasta) e revisão ('v:' + pasta) — "encerrar por hoje": a meta do dia vira o tempo feito */
  endKey(f, kind = 'q') { return kind === 'q' ? f : kind + ':' + f; },
  qEnded(t, f, kind = 'q') { const L = StudyTimer.log, k = this.dk(t); return !!(L && L.qEnd && (L.qEnd[k] || []).includes(this.endKey(f, kind))); },
  setQEnd(t, f, on, kind = 'q') { if (on) { const D = this.dfrOf(t, f, kind).filter((d) => !d.end); if (D.length) this.setDfrEnd(D, true); } /* v2.17.1: acabou hoje → o adiado de ontem também acaba */ f = this.endKey(f, kind); const L = StudyTimer.log, k = this.dk(t), Q = (L.qEnd = L.qEnd || {}), a = new Set(Q[k] || []); on ? a.add(f) : a.delete(f); if (a.size) Q[k] = [...a]; else delete Q[k]; if (!on && kind === 'q') this.setComp(t, f, null, true); if (on) { const kd = kind, fd = f.includes(':') ? f.split(':')[1] : f; L.defer = (L.defer || []).filter((d) => !(d.from === k && d.f === fd && d.k === kd)); }
    const ks = Object.keys(Q).sort(); while (ks.length > 120) delete Q[ks.shift()]; this.save(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); },
  /* v1.69: o que fazer com o resto quando as questões acabam — StudyTimer.log.qComp = {'AAAA-MM-DD': {idPasta: 'e'|'r'}}:
     'e' = vira tempo de estudo da mesma matéria, 'r' = vira tempo de caderno de erros; sem entrada = só considera cumprida (v1.59) */
  compOf(t, f) { const L = StudyTimer.log; return (L && L.qComp && (L.qComp[this.dk(t)] || {})[f]) || null; },
  setComp(t, f, c, quiet) { const L = StudyTimer.log, k = this.dk(t), C = (L.qComp = L.qComp || {}), o = { ...(C[k] || {}) }; if (c) o[f] = c; else delete o[f];
    if (Object.keys(o).length) C[k] = o; else delete C[k]; const ks = Object.keys(C).sort(); while (ks.length > 120) delete C[ks.shift()]; if (!quiet) this.save(); },
  compRest(t, f) { return Math.max(0, this.baseMin(t, f, 'q') - this.qDone(t, f, 'q') / 60000); },
  qDone(t, f, kind = 'q') { const d = this.dateOf(t); d.setHours(0, 0, 0, 0); const a = d.getTime(), key = subjectOfNote('f:' + f).key; let v = 0;
    const ok = (x) => kind === 'q' ? x.q && !x.r : kind === 'v' ? x.v : !x.q && !x.r && !x.v;
    for (const [x, ms] of StudyReport.within(a, StudyReport.addDays(a, 1))) if (ok(x) && StudyReport.subj(x).key === key) v += ms; return v; },
  /* v1.62: adiar o resto para amanhã — StudyTimer.log.defer = [{id, from, to, f, k}]. No dia de origem a meta da matéria vira o
     feito (cumprido provisório); amanhã entra um item extra com o resto (meta do dia de origem − feito nele). Se amanhã terminar sem
     cumprir meta normal + resto, o dia de origem volta à meta inteira (def 'fail'). */
  rawItems(t) { const k = this.dk(t), F = this.data() && this.data().frozen; if (F && k in F && k < this.dk(Date.now())) return F[k] ? F[k] : null; /* v1.84: dia que já passou = metas congeladas */ return this.rawLive(t); },
  rawLive(t) { const w = this.week(t); return w ? w.days[this.dateOf(t).getDay()] || [] : null; },
  /* v1.84: congela as metas de cada dia que passou (P.frozen = {'AAAA-MM-DD': itens | 0 sem plano}) — mudar o plano, o ciclo ou um período só
     mexe de hoje em diante (antes a semana atual, ou a 1ª semana de um período, era recalculada com o plano novo e a sequência quebrava) */
  freezePast() {
    const P = this.data(); if (!P || !P.plans || !P.plans.length) return; const today = this.dk(Date.now()); if (P.frozenTo && P.frozenTo >= this.dk(Date.now() - 864e5)) return;
    const F = (P.frozen = P.frozen || {}), C = P.cycle || {}, S0 = (StudyTimer.log.sessions || [])[0], c = [C.start, ...this.periods().map((x) => x.from), ...Object.keys(P.weeks || {}), S0 ? this.dk(S0.s) : null].filter(Boolean).sort();
    let t = Date.parse(((P.frozenTo && this.dk(Date.parse(P.frozenTo + 'T12:00') + 864e5)) || c[0] || today) + 'T12:00'); t = Math.max(t, Date.now() - 400 * 864e5); let n = 0;
    for (let k = this.dk(t); k < today; t += 864e5, k = this.dk(t)) { if (!(k in F)) { const it = this.rawLive(t); F[k] = it ? clone(it) : 0; n++; } P.frozenTo = k; }
    const ks = Object.keys(F).sort(); while (ks.length > 500) delete F[ks.shift()]; if (n) this.save();
  },
  baseMin(t, f, k) { return (this.rawItems(t) || []).filter((x) => x.f === f && x.k === k).reduce((s, x) => s + x.min, 0); },
  defs() { const L = StudyTimer.log; return (L && L.defer) || []; },
  defRest(d) { return Math.max(0, this.baseMin(d.from, d.f, d.k) - this.qDone(d.from, d.f, d.k) / 60000); },
  defState(d) { if (d.end) return 'ok'; const need = this.baseMin(d.to, d.f, d.k) + this.defRest(d); if (this.qDone(d.to, d.f, d.k) / 60000 >= need - 0.5) return 'ok'; const e = this.dateOf(d.to); e.setHours(24, 0, 0, 0); return Date.now() >= e.getTime() ? 'fail' : 'wait'; },
  /* v2.14: "Acabaram"/"Encerrar" no item adiado — d.end = 1 (o dia de origem conta cumprido; o item de hoje fica no que passou da meta normal) e
     d.comp = 'e' | 'r' | 'v' (o resto vira estudo da matéria, caderno de erros ou revisão geral, como no qComp) */
  dfrDone(d) { return Math.max(0, this.qDone(d.to, d.f, d.k) / 60000 - this.baseMin(d.to, d.f, d.k)); },
  dfrOf(t, f, k) { const dk = this.dk(t); return this.defs().filter((d) => d.to === dk && d.f === f && d.k === k); },
  setDfrEnd(D, on, c) { const ids = new Set(D.map((d) => d.id)); for (const d of this.defs()) if (ids.has(d.id)) { if (on) { d.end = 1; if (c) d.comp = c; else delete d.comp; } else { delete d.end; delete d.comp; } } this.save(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); },
  dfrBtn(t, f, k, done, goal, after, ic) { const D = this.dfrOf(t, f, k); if (!D.length) return []; const on = D.some((d) => d.end), q = k === 'q', pre = ic ? (q ? '✍️ ' : k === 'v' ? '🔄 ' : '📖 ') : '';
    if (!on && reached(done, goal)) return []; const c = on && (D.find((d) => d.comp) || {}).comp;
    return [el('button', { class: 'pl-end' + (on ? ' on' : ''), title: on ? 'Desfazer: o adiado volta a valer inteiro' : 'O adiado acabou: o dia de origem conta como cumprido e o resto pode virar outra coisa', onclick: (e) => { e.stopPropagation(); const tg = e.target, fin = () => { if (after) after(); if (typeof HomeTop !== 'undefined') HomeTop.refreshPlan(); };
      if (!on && D.reduce((s, d) => s + Math.max(0, this.defRest(d) - this.dfrDone(d)), 0) > 0.5) return this.endPop(tg, t, f, fin, D); this.setDfrEnd(D, !on); fin(); } }, pre + (on ? (q ? 'acabaram' : 'encerrado') + (this.compTxt[c] || '') + ' ✕' : q ? 'Acabaram' : 'Encerrar'))]; },
  compTxt: { e: ' → estudo', r: ' → erros', v: ' → revisão' },
  hasDfr(t, f, k) { const dk = this.dk(t); return this.defs().some((d) => d.to === dk && d.f === f && d.k === k); },
  setDefer(t, f, on, kind) { const L = StudyTimer.log, from = this.dk(t), to = this.dk(this.dateOf(t).getTime() + 864e5); let D = (L.defer || []).filter((d) => !(d.from === from && d.f === f && d.k === kind));
    if (on) { D.push({ id: uid(), from, to, f, k: kind }); if (this.qEnded(t, f, kind)) this.setQEnd(t, f, false, kind); } D.sort((a, b) => (a.from < b.from ? -1 : 1)); while (D.length > 120) D.shift(); L.defer = D; this.save(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); },
  /* v1.77.4: caderno de erros que acabou (nada para refazer) — a meta de erros do dia fica no tempo feito. Hoje vale o estado
     atual (e fica gravado em log.qEnd como 'r:*', some se aparecerem erros novos no mesmo dia); dias passados, o gravado. */
  rDone(t) { const d = this.dateOf(t); d.setHours(0, 0, 0, 0); const a = d.getTime(); let v = 0; for (const [x, ms] of StudyReport.within(a, StudyReport.addDays(a, 1))) if (x.r) v += ms; return v; },
  rEmpty(t) { const today = this.dk(t) === this.dk(Date.now()), rec = this.qEnded(t, '*', 'r'); if (!today) return rec;
    const L = StudyTimer.log; if (!L || !L.errs) return rec; const now = !this.pending().length; if (now !== rec) this.setQEnd(t, '*', now, 'r'); return now; },
  dayItems(t) { const it = this.dayItems0(t); if (!it || !it.some((x) => x.k === 'r') || !this.rEmpty(t)) return it;
    let left = this.rDone(t) / 60000; return it.map((x) => { if (x.k !== 'r') return x; const m = Math.min(x.min, left); left -= m; return { ...x, min: m, end: 1 }; }); },
  dayItems0(t) { const k = this.dk(t), raw = this.rawItems(t), D = this.defs();
    const ex = D.filter((d) => d.to === k).flatMap((d) => { const r = this.defRest(d); if (r <= 0.5) return []; const it = { id: 'dfr-' + d.id, f: d.f, k: d.k, min: r, dfr: d.from }; if (!d.end) return [it];
      const m = Math.min(r, this.dfrDone(d)), out = [{ ...it, min: m, end: 1 }]; if (d.comp && r - m > 0.5) out.push({ id: 'dcmp-' + d.id, f: d.comp === 'e' ? d.f : '*', k: d.comp, min: r - m, cmp: d.f }); return out; }); /* v2.14: adiado que acabou/encerrou (d.end) e o resto convertido (d.comp) */
    const L0 = StudyTimer.log; for (const [f, c] of Object.entries((L0 && L0.qComp && L0.qComp[k]) || {})) { if (!this.qEnded(t, f)) continue; const r = this.compRest(t, f); if (r > 0.5) ex.push({ id: 'cmp-' + f, f: c === 'e' ? f : '*', k: c, min: r, cmp: f }); } /* v1.69; v2.14: 'v' = revisão geral */
    if (!raw && !ex.length) return null;
    return (raw || []).map((x) => { if (!('eqv'.includes(x.k) && x.f && x.f !== '*')) return x;
      const d = D.find((d) => d.from === k && d.f === x.f && d.k === x.k); if (d) { const st = this.defState(d); return st === 'fail' ? { ...x, def: st } : { ...x, min: Math.min(x.min, this.qDone(t, x.f, x.k) / 60000), def: st }; }
      return this.qEnded(t, x.f, x.k) ? { ...x, min: Math.min(x.min, this.qDone(t, x.f, x.k) / 60000), end: 1 } : x; }).concat(ex); },
  goalFor(key, t, k) { const it = this.dayItems(t); return it ? it.filter((x) => x.f === key && x.k === k).reduce((s, x) => s + x.min, 0) * 60000 : null; },
  /* antes de mudar um plano: guarda como ele era até o domingo passado (as semanas que já passaram não mudam) */
  keepHist(p) {
    const P = this.data(), cur = this.monOf(Date.now()); if (!((P.cycle.start && P.cycle.start < cur) || this.periods().some((x) => x.plan === p.id && x.from && x.from < cur))) return;
    const until = StudyTimer.dayKey(Date.parse(cur + 'T12:00') - 864e5), H = (p.hist = p.hist || []);
    if (H.length && H[H.length - 1].until >= until) return; H.push({ until, days: clone(p.days) }); if (H.length > 60) H.shift();
  },
  /* metas × feito por matéria no intervalo [a, b): {key, name, color, e, q, ge, gq, ok, no}; null se o plano não vale no intervalo */
  stats(a, b) {
    const R = StudyReport, m = new Map(); let any = false;
    const get = (sb) => { let c = m.get(sb.key); if (!c) m.set(sb.key, (c = { ...sb, e: 0, q: 0, v: 0, ge: 0, gq: 0, gv: 0, ok: 0, no: 0 })); return c; };
    for (let t = a; t < b; t = R.addDays(t, 1)) { const it = this.dayItems(t + 43200000); if (!it) continue; any = true; for (const x of it) { if (x.k === 'r') { const cr = get(RV_SUBJ); cr.ge += x.min * 60000; if (x.end) cr.eend = 1; continue; } if (x.k === 'v' && x.f === '*') { get(RW_SUBJ).ge += x.min * 60000; continue; } if (x.k === 'v') { const cv = get(subjectOfNote('f:' + x.f)); cv.gv += x.min * 60000; if (x.end) cv.vend = 1; if (x.def) cv.vdef = x.def; continue; } const c = get(subjectOfNote('f:' + x.f)); if (x.k === 'q') { c.gq += x.min * 60000; if (x.end) c.qend = 1; if (x.def) c.qdef = x.def; } else { c.ge += x.min * 60000; if (x.end) c.eend = 1; if (x.def) c.edef = x.def; } } }
    if (!any) return null;
    let allV = 0; for (const [x, v] of R.within(a, b)) { if (x.r) { get(RV_SUBJ).e += v; continue; } if (x.v) { allV += v; const sb = R.subj(x); if (sb.key !== '_v') get(sb).v += v; continue; } /* v1.16: revisão */ /* v1.15: o tempo do caderno de erros vai para a linha própria */ const c = get(R.subj(x)); if (x.q) c.q += v; else c.e += v; }
    /* revisão geral = toda a revisão do período menos o que já cumpriu a revisão de matérias específicas */
    if (allV || m.has('_v')) { let used = 0; for (const c of m.values()) if (c.key !== '_v') { used += Math.min(c.v, c.gv); c.vx = Math.max(0, c.v - c.gv); } get(RW_SUBJ).e = Math.max(0, allV - used); } /* v2.28.1: c.vx = revisão da matéria além da meta dela — já conta na revisão geral (não soma de novo na linha da matéria) */
    for (const r of StudyTimer.log.qa || []) if (r[0] >= a && r[0] < b) { const c = m.get(StudyTimer.ansSubj(r).key); if (c) { if (r[1]) c.ok++; else c.no++; } }
    return [...m.values()].sort((p, q) => q.ge + q.gq + q.gv - (p.ge + p.gq + p.gv) || q.e + q.q + q.v - (p.e + p.q + p.v));
  },
  /* linhas compactas: matéria · 📖 feito/meta · ✍️ feito/meta (barras finas na cor da matéria e no tom escuro) */
  has(c) { return !!(c.ge || c.gq || c.gv || c.e || c.q || c.v); },
  rows(list, endT) {
    const T = StudyTimer, sd = (v) => StudyReport.shortDur(v) || '0m';
    const cell = (ic, v, g, col, end, def) => el('span', { class: 'pl-cell' + (reached(v, g) ? ' hit' : '') + (!g && !v ? ' nil' : '') }, el('small', {}, `${ic} ${sd(v)}${g && !def && !end ? ' / ' + sd(g) : ''}${reached(v, g) && !def && !end ? ' ✓' : ''}`), g ? el('i', { class: 'pl-bar' }, el('b', { style: { width: Math.min(100, (v / g) * 100) + '%', background: col } })) : null,
      def || end ? el('small', { class: 'pl-tag' + (def === 'fail' ? ' bad' : ''), title: '' }, def ? (def === 'fail' ? 'adiado, não cumprido' : def === 'ok' ? 'adiado e cumprido ✓' : 'adiado p/ amanhã ✓') : (ic === '✍️' ? 'acabaram ✓' : ic === '🔁' ? 'acabou o caderno ✓' : 'encerrado ✓')) : null); /* v1.77.2: o aviso fica numa linha própria embaixo da barra (antes passava por cima da coluna vizinha) */
    const hv = list.some((c) => c.key[0] !== '_' && (c.v || c.gv)), blank = () => el('span', { class: 'pl-cell' });
    return el('div', { class: 'pl-rows' + (hv ? ' hv' : '') }, ...list.map((c) => el('div', { class: 'pl-row' }, el('span', { class: 'rp-name' }, el('i', { class: 'sr-dot', style: { background: c.color } }), c.name),
      c.key === '_r' ? cell('🔁', c.e, c.ge, c.color, c.eend) : c.key === '_v' ? cell('🔄', c.e, c.ge, c.color) : cell('📖', c.e, c.ge, c.color, c.eend, c.edef), c.key === '_r' ? el('span', { class: 'pl-cell' }, el('small', { class: 'pl-pend' }, `${this.pending().length} para refazer`)) : c.key === '_v' ? blank() : cell('✍️', c.q, c.gq, StudyReport.qColor(c.color), c.qend, c.qdef),
      hv ? (c.key[0] === '_' || !(c.v || c.gv) ? blank() : cell('🔄', c.v, c.gv, RW_SUBJ.color, c.vend, c.vdef)) : null,
      (() => { const bs = endT == null || c.key[0] === '_' ? [] : [['e', c.e, c.ge, c.eend, c.edef], ['q', c.q, c.gq, c.qend, c.qdef], ['v', c.v, c.gv, c.vend, c.vdef]].flatMap(([k, v, g, en, df]) => this.endBtns(endT, c.key, k, v, g, en, df, null, true));
        return bs.length ? el('span', { class: 'pl-ends' }, ...bs) : el('small', { class: 'pl-ans' }, c.ok + c.no ? `✓${c.ok} ✗${c.no}` : ''); })())));
  },
  /* botão "acabaram" (as questões da matéria acabaram hoje); de novo = desfaz */
  endBtn(t, f, on, after, kind = 'q', ic) {
    const q = kind === 'q', pre = ic ? (q ? '✍️ ' : kind === 'v' ? '🔄 ' : '📖 ') : '';
    return el('button', { class: 'pl-end' + (on ? ' on' : ''), title: on ? 'Desfazer: volta a meta inteira de hoje' : q ? 'Acabaram as questões desta matéria: a meta de hoje fica no tempo que você fez' : 'Encerrar por hoje: a meta de hoje fica no tempo que você fez (o resto fica para a próxima)', onclick: (e) => { e.stopPropagation(); const tg = e.target, fin = () => { if (after) after(); else { const box = tg.closest('.tm-qday'); if (box) box.replaceWith(this.todayEl()); } if (typeof HomeTop !== 'undefined') HomeTop.refreshPlan(); };
      if (q && !on && this.compRest(t, f) > 0.5) return this.endPop(tg, t, f, fin); this.setQEnd(t, f, !on, kind); fin(); } }, pre + (on ? (q ? 'acabaram' + (this.compTxt[this.compOf(t, f)] || '') + ' ✕' : 'encerrado ✕') : (q ? 'Acabaram' : 'Encerrar')));
  },
  /* v1.69: "Acabaram" pergunta o que fazer com o resto da meta de questões: refazer erros, compensar com estudo ou só considerar cumprida */
  /* v2.14: também no item adiado (D = lista de adiamentos) e com a opção "Revisão geral" (com os flashcards, pelo RevPlan.recent) */
  endPop(anchor, t, f, fin, D) {
    const kind = D ? D[0].k : 'q', q = kind === 'q', rest = Math.round(D ? D.reduce((s, d) => s + Math.max(0, this.defRest(d) - this.dfrDone(d)), 0) : this.compRest(t, f)), pend = this.pending().length, eb = !!(typeof Tec !== 'undefined' ? Tec.errBookId() : Store.settings.tecErrNote && Store.heads[Store.settings.tecErrNote]), name = subjectOfNote('f:' + f).name, today = this.dk(t) === this.dk(Date.now());
    const pick = (c, go) => { closePop(); if (D) this.setDfrEnd(D, true, c); else { this.setQEnd(t, f, true, 'q'); this.setComp(t, f, c); } fin(); if (go && today && typeof HomeTop !== 'undefined') HomeTop.go({ ...go, min: rest }, anchor.isConnected ? anchor : $('#homeCards .hc-plan')); };
    const opt = (ic, b, s, fn, dis) => el('button', { class: 'pl-eopt', disabled: dis ? true : null, onclick: fn }, el('span', { class: 'pl-eic' }, ic), el('span', {}, el('b', {}, b), el('small', {}, s)));
    let fc = 0; try { if (typeof Cards !== 'undefined' && Cards.D) fc = Cards.dueCount(); } catch (_) {}
    const what = q ? 'questões' : kind === 'v' ? 'revisão' : 'estudo';
    openPop(anchor, el('div', { class: 'pl-epop' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, q ? `Acabaram as questões de ${name}` : `Encerrar ${kind === 'v' ? 'a revisão' : 'o estudo'} de ${name}`), el('small', {}, `faltavam ${rest} min ${D ? 'do adiado' : 'da meta'} de ${what}`))),
      q ? opt('🔁', 'Refazer erros', pend || eb ? `os ${rest} min viram caderno de erros${pend ? ` · ${pend} para refazer` : ''}` : 'nenhum erro para refazer agora', () => pick('r', { k: 'r', f: null }), !pend && !eb) : null,
      kind !== 'e' ? opt('📖', 'Compensar com estudo', `os ${rest} min viram estudo de ${name}`, () => pick('e', { k: 'e', f })) : null,
      opt('🔄', 'Revisão geral', `os ${rest} min viram revisão geral${fc ? ` · ${fc} flashcards para hoje` : ''} (questões e flashcards)`, () => pick('v', { k: 'v', f: null })),
      opt('✓', 'Só considerar cumprida', `a meta fica no tempo que você fez`, () => pick(null))));
  },
  /* v1.62: botões de um item do dia — Encerrar/Acabaram e Adiar (só hoje, e não num item que já é o adiado de ontem) */
  endBtns(t, f, k, v, g, en, df, after, ic) {
    if (df) return [this.deferBtn(t, f, true, after, k, ic, df)];
    const out = [], dfr = this.hasDfr(t, f, k); if (en || (g && !reached(v, g) && (k === 'q' || v > 0))) /* v2.17.1: com item adiado hoje o Acabaram/Encerrar continua (antes sumia e a matéria não acabava) */ out.push(this.endBtn(t, f, !!en, after, k, ic));
    if (!en && g && !reached(v, g) && this.dk(t) === this.dk(Date.now()) && !dfr) out.push(this.deferBtn(t, f, false, after, k, ic)); return out;
  },
  deferBtn(t, f, on, after, kind, ic, df) {
    const pre = ic ? (kind === 'q' ? '✍️ ' : kind === 'v' ? '🔄 ' : '📖 ') : '', today = this.dk(t) === this.dk(Date.now());
    return el('button', { class: 'pl-end pl-def' + (on ? ' on' : '') + (df === 'fail' ? ' fail' : ''), disabled: on && !today ? true : null, title: on ? 'Desfazer o adiamento: volta a meta inteira de hoje e tira o item de amanhã' : 'Adiar o resto para amanhã: hoje conta como cumprido se amanhã você fizer o resto além da meta normal', onclick: (e) => { e.stopPropagation(); this.setDefer(t, f, !on, kind); if (after) after(); else { const box = e.target.closest('.tm-qday'); if (box) box.replaceWith(this.todayEl()); } if (typeof HomeTop !== 'undefined') HomeTop.refreshPlan(); } }, pre + (on ? (today ? 'adiado ✕' : df === 'fail' ? 'adiado ✗' : 'adiado') : 'Adiar ⇢'));
  },
  /* "Semana 2/4 · Foco" */
  label(w) { if (w && w.per) return `${w.name} · até ${this.dateOf(w.per.to).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`; return w ? (w.pos != null && !w.custom && !(this.data().weeks[w.mon] || {}).plan ? `Semana ${w.pos + 1}/${w.n} · ${w.name}` : w.name + (w.custom ? ' (só esta semana)' : '')) : ''; },
  /* painel do cronômetro: hoje no plano */
  todayEl() {
    const d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(), list = this.stats(a, a + 864e5); if (!list) return null;
    const rows = list.filter((c) => this.has(c)), w = this.week(Date.now());
    return el('div', { class: 'tm-qday' }, el('div', { class: 'tm-tot' }, el('span', {}, '📅 Hoje no plano'), el('b', {}, this.label(w))),
      rows.length ? this.rows(rows) /* v1.77.3: sem os botões Encerrar/Adiar/Acabaram (ficam só no cartão da tela inicial) */ : el('p', { class: 'tm-hint' }, 'Nada planejado para hoje.'));
  },

  /* ---------- editor (página inteira) ---------- */
  open(onClose) {
    this.ensure(); this.freezePast(); const P = this.data(); if (this._page && this._page.isConnected) this._page.remove();
    const body = el('div', { class: 'pl-body' }), close = () => { page.remove(); this._page = null; this.save(); onClose && onClose(); };
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: close }); back.innerHTML = icon('arrowLeft');
    const page = el('div', { class: 'settings-page pl-page' }, el('header', { class: 'sp-head' }, back, el('h1', {}, 'Plano de estudos')), body);
    if (!this._sel || !P.plans.find((p) => p.id === this._sel)) this._sel = P.plans[0] && P.plans[0].id; this._wk = null;
    const render = () => { body.innerHTML = ''; body.append(this.cycleCard(render), this.periodCard(render), this.gridCard(render), this.pastCard(render)); };
    render(); document.body.append(page); this._page = page;
    const iv = setInterval(() => { if (!page.isConnected) { clearInterval(iv); this.save(); onClose && onClose(); } }, 500); /* fechou pelo voltar do Android */
  },
  /* o que está sendo editado: um plano ou a cópia de uma semana */
  target() {
    const P = this.data();
    if (this._wk) { const W = P.weeks[this._wk]; if (W && W.days) return { days: W.days, week: this._wk, title: `Só a semana de ${this.dateOf(this._wk).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` }; this._wk = null; }
    const p = this.plan(this._sel); return p ? { p, days: p.days, title: p.name } : null;
  },
  change(tg, fn) { if (tg.p) this.keepHist(tg.p); fn(); this.save(); },
  gridCard(render) {
    const P = this.data(), tg = this.target(), T = StudyTimer, subs = this.subjects(), sd = (m) => StudyReport.shortDur(m * 60000) || '0m';
    const tabs = el('div', { class: 'pl-tabs' }, ...P.plans.map((p) => el('button', { class: 'pl-tab' + (!this._wk && p.id === this._sel ? ' on' : ''), onclick: () => { this._sel = p.id; this._wk = null; render(); } }, p.name)),
      el('button', { class: 'pl-tab add', onclick: async () => { const n = await askText('Nome do plano', 'Novo plano'); if (!n) return; const p = { id: uid(), name: n.trim(), days: tg && tg.days ? clone(tg.days) : {} }; P.plans.push(p); this._sel = p.id; this._wk = null; this.save(); render(); } }, '+ Novo'));
    if (!tg) return el('div', { class: 'rp-card' }, tabs);
    const head = el('div', { class: 'pl-thead' }, el('b', {}, tg.title),
      tg.week ? el('button', { class: 'btn ghost', onclick: () => { delete P.weeks[tg.week]; this._wk = null; this.save(); render(); } }, 'Voltar ao plano do ciclo') : null,
      tg.p ? el('button', { class: 'btn ghost', onclick: async () => { const n = await askText('Renomear plano', tg.p.name); if (n) { tg.p.name = n.trim(); this.save(); render(); } } }, 'Renomear') : null,
      tg.p && P.plans.length > 1 ? el('button', { class: 'btn ghost danger', onclick: async () => { if (!(await confirmBox('Excluir plano', `Excluir "${tg.p.name}"? As semanas do ciclo que usam este plano ficam sem meta${(P.periods || []).some((x) => x.plan === tg.p.id) ? ' e os períodos dele são apagados' : ''}.`, 'Excluir', true))) return; P.plans = P.plans.filter((x) => x !== tg.p); P.cycle.seq = P.cycle.seq.filter((id) => id !== tg.p.id); P.periods = (P.periods || []).filter((x) => x.plan !== tg.p.id); this._sel = P.plans[0].id; this.save(); render(); } }, 'Excluir') : null);
    if (!subs.length) return el('div', { class: 'rp-card' }, tabs, head, el('p', { class: 'tm-hint' }, 'Marque pastas como matéria (menu ⋯ da pasta → "Marcar como matéria") para montar o plano.'));
    const tot = { e: 0, q: 0, r: 0, v: 0 }, per = new Map();
    const cols = PL_DOW.map((d) => {
      const list = tg.days[d] || [], dt = list.reduce((s, x) => s + x.min, 0);
      for (const x of list) { tot[x.k] += x.min; const pk = x.k === 'v' && x.f === '*' ? '*v' : x.f, c = per.get(pk) || { e: 0, q: 0, r: 0, v: 0 }; c[x.k] += x.min; per.set(pk, c); }
      const add = el('button', { class: 'pl-add', title: 'Adicionar', onclick: () => { const lf = (list[list.length - 1] || {}).f, x = { id: uid(), f: lf && lf !== '*' ? lf : subs[0].id, k: 'e', min: 60 }; this.change(tg, () => { (tg.days[d] = tg.days[d] || []).push(x); }); render(); this.itemPop(add, tg, d, x, render, true); } }, '+');
      const dh = el('button', { class: 'pl-dh', onclick: () => this.dayPop(dh, tg, d, render) }, el('b', {}, PL_DN[d]), el('small', {}, dt ? sd(dt) : 'livre'));
      /* v1.72: segurar e arrastar reordena os itens do dia (como as cores); toque abre o item */
      const arr = list.slice(), wrap = el('div', { class: 'pl-items' });
      makeSortable(wrap, '.pl-item', arr, () => { this.change(tg, () => { tg.days[d] = arr; }); render(); }, { tap: (i) => { const b = wrap.querySelector(`.pl-item[data-i="${i}"]`); if (b && arr[i]) this.itemPop(b, tg, d, arr[i], render); } });
      wrap.append(...list.map((x, i) => { const f = Store.folders.find((y) => y.id === x.f), gen = x.k === 'v' && x.f === '*', col = x.k === 'r' ? RV_SUBJ.color : gen ? RW_SUBJ.color : (f && (f.color || FOLDER_COLORS[0])) || 'var(--muted)';
        const b = el('button', { class: 'pl-item' + (x.k === 'q' ? ' q' : x.k === 'r' ? ' r' : x.k === 'v' ? ' v' : ''), 'data-i': i }, el('span', {}, x.k === 'r' ? '🔁 Caderno de erros' : gen ? '🔄 Revisão geral' : (x.k === 'q' ? '✍️ ' : x.k === 'v' ? '🔄 ' : '📖 ') + (f ? f.name : 'matéria apagada')), el('small', {}, sd(x.min)));
        b.style.setProperty('--c', x.k === 'q' ? StudyReport.qColor(col) : col); /* el() não grava variáveis CSS pelo objeto style */
        return b; }));
      return el('div', { class: 'pl-col' }, dh, wrap, add);
    });
    const sum = el('div', { class: 'pl-sum' }, el('b', {}, `Semana: ${sd(tot.e + tot.q + tot.v + tot.r)}`), el('small', {}, `📖 ${sd(tot.e)} · ✍️ ${sd(tot.q)}${tot.v ? ' · 🔄 ' + sd(tot.v) : ''}${tot.r ? ' · 🔁 ' + sd(tot.r) : ''}`),
      ...[...per.entries()].map(([fid, c]) => { if (fid === '*') return el('span', { class: 'pl-sumi' }, el('i', { class: 'sr-dot', style: { background: RV_SUBJ.color } }), `Caderno de erros 🔁${sd(c.r)}`); if (fid === '*v') return el('span', { class: 'pl-sumi' }, el('i', { class: 'sr-dot', style: { background: RW_SUBJ.color } }), `Revisão geral 🔄${sd(c.v)}`); const f = Store.folders.find((y) => y.id === fid); return el('span', { class: 'pl-sumi' }, el('i', { class: 'sr-dot', style: { background: (f && f.color) || FOLDER_COLORS[0] } }), `${f ? f.name : '—'} ${c.e ? '📖' + sd(c.e) : ''} ${c.q ? '✍️' + sd(c.q) : ''} ${c.v ? '🔄' + sd(c.v) : ''}`); }));
    /* v2.10.0: peso de cada matéria na prova do foco × a parte da semana que ela recebe neste plano (só mostra; o plano não muda) */
    let pfRow = null; if (typeof PFoco !== 'undefined' && PFoco.on()) { const wk = tot.e + tot.q + tot.v + tot.r, L = subs.map((f) => { const c = per.get(f.id) || { e: 0, q: 0, v: 0 }, m = c.e + c.q + c.v, w = PFoco.folderW(f.name); return { f, m, w, pc: wk ? Math.round((m / wk) * 100) : 0 }; }).filter((x) => x.w != null).sort((a, b) => b.w - a.w || b.m - a.m);
      if (L.length) pfRow = el('div', { class: 'pl-pf' }, el('b', {}, 'Peso na prova (' + PFoco.prof().name + ')'), el('div', { class: 'pl-pfl' }, ...L.map((x) => el('span', { class: 'pl-pfi' + (x.w >= 3 && x.pc < 12 ? ' low' : x.w === 0 && x.pc > 0 ? ' off' : x.w === 1 && x.pc > 25 ? ' over' : ''), title: x.w >= 3 && x.pc < 12 ? 'Peso alto e pouco tempo no plano' : x.w === 1 && x.pc > 25 ? 'Peso baixo e muito tempo no plano' : '' }, el('i', { class: 'sr-dot', style: { background: x.f.color || FOLDER_COLORS[0] } }), x.f.name + ' ', el('em', {}, x.w ? PFoco.stars(x.w) : 'não cai'), ` ${x.pc}%`))),
        el('small', {}, 'Vermelho: peso alto com menos de 12% da semana · laranja: peso baixo com mais de 25% · riscada: não cai. Pesos em Configurações → Questões e concurso.')); }
    return el('div', { class: 'rp-card' }, tabs, head, el('div', { class: 'pl-grid' }, ...cols), sum, pfRow,
      el('p', { class: 'tm-hint' }, tg.week ? 'Mudanças aqui valem só para esta semana.' : 'Toque num item para mudar a matéria, o tipo ou o tempo; toque no dia para copiar ou limpar. Mudanças valem de hoje em diante (os dias que passaram não mudam).'));
  },
  itemPop(anchor, tg, d, x, render, isNew) {
    const subs = this.subjects(), box = el('div', { class: 'pl-pop' });
    const sel = el('select', { class: 'rp-in' }, el('option', { value: '*', class: 'pl-anyopt' }, 'Qualquer matéria (geral)'), ...subs.map((f) => el('option', { value: f.id }, f.name)));
    const anyOpt = () => { sel.querySelector('.pl-anyopt').hidden = sel.querySelector('.pl-anyopt').disabled = x.k !== 'v'; };
    sel.value = x.f !== '*' || x.k === 'v' ? x.f : subs[0].id; anyOpt(); sel.onchange = () => this.change(tg, () => { x.f = sel.value; });
    const kind = UI.seg([['e', '📖 Estudo'], ['q', '✍️ Questões'], ['v', '🔄 Revisão'], ['r', '🔁 Caderno de erros']], x.k, (v) => { this.change(tg, () => { x.k = v; x.f = v === 'r' ? '*' : x.f === '*' && v !== 'v' ? (sel.value !== '*' && sel.value) || subs[0].id : x.f; }); anyOpt(); if (v !== 'r') sel.value = x.f; subjL.classList.toggle('hidden', v === 'r'); });
    /* v1.71: −5/+5 e mais predefinições; a predefinição igual ao tempo fica marcada */
    const setMin = (m) => { m = clamp(Math.round(m), 5, 600); min.value = m; this.change(tg, () => { x.min = m; }); mark(); };
    const min = el('input', { type: 'number', min: 5, max: 600, step: 5, value: x.min, class: 'sr-goalin', onchange: () => setMin(+min.value || 30) });
    const step = (dv) => el('button', { class: 'tm-chip pl-step', onclick: () => setMin((+min.value || x.min) + dv) }, dv > 0 ? '+5' : '−5');
    const chips = el('div', { class: 'pl-chips pl-mins' }, ...[5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180, 210, 240].map((m) => el('button', { class: 'tm-chip', 'data-m': m, onclick: () => setMin(m) }, StudyReport.shortDur(m * 60000))));
    const mark = () => chips.querySelectorAll('.tm-chip').forEach((b) => b.classList.toggle('on', +b.dataset.m === x.min));
    mark();
    const subjL = el('label', { class: x.k === 'r' ? 'hidden' : '' }, 'Matéria', sel);
    box.append(subjL, kind, el('div', { class: 'pl-time' }, el('span', {}, 'Tempo'), step(-5), min, step(5), el('span', {}, 'min')), chips,
      el('div', { class: 'pl-btns' }, el('button', { class: 'btn ghost danger', onclick: () => { this.change(tg, () => { tg.days[d] = (tg.days[d] || []).filter((y) => y !== x); }); closePop(); } }, 'Excluir'), el('button', { class: 'btn primary', onclick: () => closePop() }, 'Pronto')));
    openPop(anchor, box, { onClose: () => render() });
  },
  dayPop(anchor, tg, d, render) {
    const box = el('div', { class: 'pl-pop' }, el('b', {}, `${PL_DN[d]}: copiar para…`),
      el('div', { class: 'pl-chips' }, ...PL_DOW.filter((x) => x !== d).map((x) => el('button', { class: 'tm-chip', onclick: (ev) => { this.change(tg, () => { tg.days[x] = clone(tg.days[d] || []).map((y) => ({ ...y, id: uid() })); }); ev.currentTarget.classList.add('on'); } }, PL_DN[x]))),
      el('div', { class: 'pl-btns' }, el('button', { class: 'btn ghost danger', onclick: () => { this.change(tg, () => { tg.days[d] = []; }); closePop(); } }, 'Limpar o dia'), el('button', { class: 'btn primary', onclick: () => closePop() }, 'Pronto')));
    openPop(anchor, box, { onClose: () => render() });
  },
  cycleCard(render) {
    const P = this.data(), C = P.cycle, now = Date.now(), mon = this.monOf(now), w = this.week(now);
    const start = el('input', { type: 'date', value: C.start || '', class: 'rp-in', onchange: () => { C.start = start.value ? this.monOf(start.value) : null; C.anchors = []; this.save(); render(); } });
    const seq = el('div', { class: 'pl-seq' }, ...C.seq.map((id, i) => { const s = el('select', { class: 'rp-in' }, ...P.plans.map((p) => el('option', { value: p.id }, p.name))); s.value = id; s.onchange = () => { C.seq[i] = s.value; this.save(); render(); }; return el('label', {}, `${i + 1}ª`, s); }),
      el('button', { class: 'tm-chip', title: 'Mais uma semana no ciclo', onclick: () => { C.seq.push(C.seq[C.seq.length - 1] || P.plans[0].id); this.save(); render(); } }, '+'),
      C.seq.length > 1 ? el('button', { class: 'tm-chip', title: 'Uma semana a menos', onclick: () => { C.seq.pop(); this.save(); render(); } }, '−') : null);
    /* ajustes desta semana: em que semana do ciclo estou, plano só desta semana, editar só esta semana */
    const W = P.weeks[mon] || {}, posSel = el('select', { class: 'rp-in' }, ...C.seq.map((id, i) => el('option', { value: i }, `${i + 1}ª (${(this.plan(id) || {}).name || '—'})`)));
    if (w && w.pos != null) posSel.value = w.pos;
    posSel.onchange = () => { C.anchors = (C.anchors || []).filter((a) => a.from !== mon); C.anchors.push({ from: mon, pos: +posSel.value }); this.save(); render(); };
    const only = el('select', { class: 'rp-in' }, el('option', { value: '' }, 'Pelo ciclo'), ...P.plans.map((p) => el('option', { value: p.id }, p.name)), el('option', { value: '-' }, 'Descanso (sem meta)'));
    only.value = W.plan || ''; only.onchange = () => { const v = only.value; if (!v && !W.days) delete P.weeks[mon]; else P.weeks[mon] = { ...W, plan: v || undefined }; this.save(); render(); };
    const editWeek = el('button', { class: 'btn ghost', onclick: () => { const cur = this.week(now); P.weeks[mon] = { ...(P.weeks[mon] || {}), days: clone(cur ? cur.days : {}) }; this._wk = mon; this.save(); render(); } }, W.days ? 'Editando só esta semana' : 'Editar só esta semana…');
    if (W.days) editWeek.onclick = () => { this._wk = mon; render(); };
    return el('div', { class: 'rp-card pl-cycle' },
      el('div', { class: 'pl-now' }, el('b', {}, w ? this.label(w) : C.start ? 'Esta semana: sem plano' : 'Defina o início do ciclo'), el('small', {}, w ? 'esta semana' : 'enquanto não houver ciclo, valem as metas antigas')),
      el('div', { class: 'pl-line' }, el('label', {}, 'Início do ciclo (segunda)', start), el('div', {}, el('span', { class: 'tm-hint' }, 'Ordem das semanas'), seq)),
      C.start || (w && w.per) ? el('div', { class: 'pl-line' }, C.start && !(w && w.per) ? el('label', {}, 'Esta semana é a', posSel) : null, el('label', {}, 'Plano só desta semana', only), editWeek) : null,
      C.start && !(w && w.per) ? el('small', { class: 'tm-hint' }, 'Falhou uma semana ou precisa descansar antes? Mude "esta semana é a" e o ciclo segue a partir dela (as semanas que passaram não mudam).') : null);
  },

  /* v1.84: corrigir as metas de dias que já passaram (escolhe o plano que valia) — grava em P.frozen */
  pastCard(render) {
    const P = this.data(), y = this.dk(Date.now() - 864e5), d0 = this.dk(Date.now() - 7 * 864e5);
    const from = el('input', { type: 'date', class: 'rp-in', value: d0, max: y }), to = el('input', { type: 'date', class: 'rp-in', value: y, max: y });
    const plan = el('select', { class: 'rp-in' }, ...P.plans.map((p) => el('option', { value: p.id }, p.name)), el('option', { value: '-' }, 'Sem plano (meta simples)'));
    const go = el('button', { class: 'btn', onclick: async () => {
      let a = from.value, b = to.value; if (!a || !b) return; if (a > b) [a, b] = [b, a]; if (b > y) b = y; const p = this.plan(plan.value), F = (P.frozen = P.frozen || {});
      const fmt = (k) => this.dateOf(k).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); let n = 0, hit0 = 0, hit1 = 0; const v = {};
      for (let t = Date.parse(a + 'T12:00'); this.dk(t) <= b; t += 864e5) { const k = this.dk(t), dd = StudyReport.dayStart(t); v[k] = [...StudyReport.within(dd, StudyReport.addDays(dd, 1))].reduce((s0, [x, ms]) => s0 + (StudyReport.countable(x) ? ms : 0), 0); if (StudyReport.dayHit(k, v[k]) > 0) hit0++; }
      if (!(await confirmBox('Metas de dias passados', `De ${fmt(a)} a ${fmt(b)} as metas passam a ser as do ${p ? 'plano "' + p.name + '"' : 'modo sem plano (meta simples)'}. O tempo estudado não muda.`, 'Aplicar'))) return;
      for (let t = Date.parse(a + 'T12:00'); this.dk(t) <= b; t += 864e5) { const k = this.dk(t); F[k] = p ? clone(p.days[this.dateOf(t).getDay()] || []) : 0; n++; if (StudyReport.dayHit(k, v[k]) > 0) hit1++; }
      this.save(); toast(`${n} ${n === 1 ? 'dia corrigido' : 'dias corrigidos'} · metas cumpridas: ${hit0} → ${hit1}`, 3200); render();
    } }, 'Aplicar');
    return el('div', { class: 'rp-card pl-cycle' }, el('div', { class: 'pl-now' }, el('b', {}, 'Metas de dias passados'), el('small', {}, 'para corrigir dias antigos')),
      el('div', { class: 'pl-per' }, el('label', {}, 'De', from), el('label', {}, 'até', to), el('label', {}, 'Plano', plan), go),
      el('small', { class: 'tm-hint' }, 'Os dias que já passaram guardam as metas que valiam neles: mudar o plano, o ciclo ou um período só vale de hoje em diante.'));
  },
  /* v1.48: períodos com outro plano (férias, semana de provas…). Valem por cima do ciclo; uma semana com "plano só desta semana" vence o período */
  periodCard(render) {
    const P = this.data(), L = (P.periods = P.periods || []), fmt = (k) => this.dateOf(k).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }), today = this.dk(Date.now());
    const row = (x) => {
      const plan = el('select', { class: 'rp-in' }, ...P.plans.map((p) => el('option', { value: p.id }, p.name))); plan.value = x.plan; plan.onchange = () => { x.plan = plan.value; this.save(); render(); };
      const d = (k) => el('input', { type: 'date', class: 'rp-in', value: x[k] || '', onchange: (ev) => { const v = ev.target.value; if (!v) return render(); x[k] = v; if (x.from > x.to) { if (k === 'from') x.to = v; else x.from = v; } this.save(); render(); } });
      const st = x.to < today ? 'terminou' : x.from > today ? 'começa ' + fmt(x.from) : 'valendo agora';
      return el('div', { class: 'pl-per' + (x.from <= today && today <= x.to ? ' on' : '') },
        el('button', { class: 'pl-pername', onclick: async () => { const n = await askText('Nome do período', x.name); if (n) { x.name = n.trim(); this.save(); render(); } } }, el('b', {}, x.name), el('small', {}, st)),
        el('label', {}, 'De', d('from')), el('label', {}, 'até', d('to')), el('label', {}, 'Plano', plan),
        el('button', { class: 'btn ghost', onclick: () => { this._sel = x.plan; this._wk = null; render(); } }, 'Editar plano'),
        el('button', { class: 'btn ghost danger', onclick: async () => { if (!(await confirmBox('Apagar período', `Apagar "${x.name}"? O plano dele continua na lista.`, 'Apagar', true))) return; P.periods = L.filter((y) => y !== x); this.save(); render(); } }, 'Apagar'));
    };
    const add = el('button', { class: 'btn', onclick: async () => {
      const n = await askText('Nome do período', 'Férias'); if (!n) return; const name = n.trim();
      let p = P.plans.find((y) => y.name.toLowerCase() === name.toLowerCase());
      if (!p) { const cur = this.week(Date.now()); p = { id: uid(), name, days: clone(cur ? cur.days : {}) }; P.plans.push(p); }
      L.push({ id: uid(), name, from: today, to: this.dk(StudyReport.addDays(Date.now(), 30)), plan: p.id });
      this._sel = p.id; this._wk = null; this.save(); render();
    } }, '+ Novo período');
    return el('div', { class: 'rp-card pl-cycle' },
      el('div', { class: 'pl-now' }, el('b', {}, 'Períodos'), el('small', {}, 'férias, semana de provas… com outro plano')),
      ...L.slice().sort((a, b) => (a.from < b.from ? -1 : 1)).map(row), add,
      el('small', { class: 'tm-hint' }, L.length ? 'Nos dias do período vale o plano dele, por cima do ciclo. Quando ele acaba, o ciclo recomeça da 1ª semana.' : 'Ex.: "Férias" de 01/12 a 31/01 com um plano próprio. O plano novo é criado a partir do desta semana; ajuste na grade abaixo.'));
  },

  /* ---------- caderno de erros ---------- */
  /* chamado a cada ✗: pergunta aula e número da questão (teclado numérico), ou um texto livre ("Simulado 3, Q15") */
  askErr(ans) {
    const T = StudyTimer, E = T.log.errs || (T.log.errs = []), sb = T.ansSubj(ans), last = [...E].reverse().find((x) => x.f === sb.key && x.aula);
    const st = { aula: last ? String(last.aula) : '', q: '', field: last ? 'q' : 'aula' };
    const fld = (k, lab) => el('button', { class: 'er-fld', onclick: () => { st.field = k; paint(); } }, el('small', {}, lab), el('b', {}, ''));
    const fa = fld('aula', 'Aula'), fq = fld('q', 'Questão'), txt = el('input', { class: 'tp-input er-txt hidden', placeholder: 'Ex.: Simulado 3, questão 15' });
    const paint = () => { fa.classList.toggle('on', st.field === 'aula'); fq.classList.toggle('on', st.field === 'q'); fa.querySelector('b').textContent = st.aula || '—'; fq.querySelector('b').textContent = st.q || '—'; };
    const key = (k) => { const v = st[st.field]; st[st.field] = k === '⌫' ? v.slice(0, -1) : (v + k).slice(0, 4); paint(); };
    const pad = el('div', { class: 'er-pad' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map((k) => el('button', { class: 'er-k', onclick: () => key(k) }, k)),
      el('button', { class: 'er-k ok', onclick: () => saveIt() }, '✓'));
    const saveIt = () => {
      const t = txt.value.trim(); if (!st.q && !st.aula && !t) { closePop(); return; }
      E.push({ id: uid(), t: ans[0], f: sb.key, n: ans[2] || null, aula: st.aula || null, q: st.q || null, txt: t || null, done: false }); if (E.length > 5000) E.splice(0, E.length - 5000);
      T.saveLog(); closePop(); toast('Anotado no caderno de erros', 1200);
    };
    const box = el('div', { class: 'er-pop' }, el('div', { class: 'er-head' }, el('b', {}, '✗ Anotar o erro'), el('small', {}, sb.name)),
      el('div', { class: 'er-flds' }, fa, fq), pad, txt,
      el('div', { class: 'pl-btns' }, el('button', { class: 'btn ghost', onclick: () => { txt.classList.toggle('hidden'); if (!txt.classList.contains('hidden')) txt.focus(); } }, 'Outro…'), el('button', { class: 'btn ghost', onclick: () => closePop() }, 'Pular'), el('button', { class: 'btn primary', onclick: () => saveIt() }, 'Salvar')));
    paint();
    const a = QuizPad.el && !QuizPad.el.classList.contains('hidden') ? QuizPad.el : null, r = a ? a.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 2, bottom: innerHeight / 2, width: 0, height: 0 };
    openPop({ getBoundingClientRect: () => r }, box);
  },
  /* v1.15: erros ainda não refeitos (mais antigos primeiro) */
  /* v2.28.0: uma lista só com o caderno de erros — questão do TEC entra pelo registro mais novo dela e só se está vencida pela regra
     de Tec.rev (errou 3 dias, dúvida 7, acertou sai); erros sem questão do TEC (✗ no modo Questões) continuam até o ✓ */
  pending() { const L = typeof StudyTimer !== 'undefined' && StudyTimer.log, E = (L && L.errs) || [], TC = typeof Tec !== 'undefined' ? Tec : null, seen = new Set(), out = [];
    for (let i = E.length - 1; i >= 0; i--) { const x = E[i], id = x.tec && x.tec.id; if (id && TC) { if (seen.has(id)) continue; seen.add(id); if (!x.done && TC.revDue(id)) out.push(x); } else if (!x.done) out.push(x); }
    return out.sort((a, b) => a.t - b.t); },
  /* lista para refazer: ✓ acertei (sai da lista) / ✗ errei de novo (continua, conta as vezes) */
  redoPop(anchor) {
    const T = StudyTimer, box = el('div', { class: 'er-pop rv-pop' }), cs = T.st ? T.curSubj() : null;
    let flt = cs && this.pending().some((x) => x.f === cs.key) ? cs.key : '';
    const sb = (k) => subjectOfNote(k === '_' || k === '~' || k === '?' ? k : 'f:' + k);
    const paint = () => {
      const P = this.pending(), keys = [...new Set(P.map((x) => x.f))]; if (flt && !keys.includes(flt)) flt = '';
      const L = flt ? P.filter((x) => x.f === flt) : P;
      const chip = (k, lab, n) => el('button', { class: 'tm-chip' + (flt === k ? ' on' : ''), onclick: () => { flt = k; paint(); } }, `${lab} ${n}`);
      box.innerHTML = '';
      const eid = typeof Tec !== 'undefined' ? Tec.errBookId() : null; /* v1.92: entrar no caderno de erros direto daqui */
      box.append(...[el('div', { class: 'er-head' }, el('b', { class: 'rv-t' }, '🔁 Refazer erros'), el('small', {}, P.length ? (() => { const q = typeof Tec !== 'undefined' ? Tec.errQuota() : P.length; return q >= P.length ? `${P.length} para hoje` : `cabem ${q} no tempo de hoje · as mais antigas primeiro`; })() : 'tudo refeito ✓')),
        eid ? el('button', { class: 'btn primary er-open', onclick: () => { closePop(); App.openNote(eid); } }, '📕 Abrir o caderno de erros') : null,
        keys.length > 1 ? el('div', { class: 'pl-chips' }, chip('', 'Todas', P.length), ...keys.map((k) => chip(k, sb(k).name, P.filter((x) => x.f === k).length))) : null,
        L.length ? el('div', { class: 'rv-list' }, ...L.map((x) => el('div', { class: 'rv-row' },
          el('span', { class: 'rv-lab' }, el('i', { class: 'sr-dot', style: { background: sb(x.f).color } }), el('b', {}, this.errLabel(x) || 'sem número'),
            el('small', {}, `${flt ? '' : sb(x.f).name + ' · '}${new Date(x.t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}${x.miss ? ` · errou de novo ${x.miss}×` : ''}${x.duv ? ' · acertou com dúvida' : ''}`)),
          x.tec && typeof Tec !== 'undefined' ? el('button', { class: 'rv-b go', title: 'Ver a questão no caderno', onclick: () => { closePop(); Tec.goErr(x); } }, 'Ver') : null,
          x.tec && !String(x.tec.id).startsWith('e:') ? el('button', { class: 'rv-b go', title: 'Abrir no TEC (comentários e explicação)', onclick: () => window.open(Tec.url(x.tec.id), '_blank') }, 'TEC') : null,
          el('button', { class: 'rv-b ok', title: 'Acertei (sai da lista)', onclick: () => { x.done = true; x.doneAt = Date.now(); T.saveLog(); QuizPad.sync(true); paint(); } }, '✓'),
          el('button', { class: 'rv-b no', title: 'Errei de novo (volta em 3 dias)', onclick: () => { x.miss = (x.miss || 0) + 1; x.tryAt = Date.now(); T.saveLog(); paint();  } }, '✗'))))
          : el('p', { class: 'tm-hint' }, 'Nenhum erro para refazer. Os erros entram aqui quando você toca em ✗ no modo Questões.'),
        el('div', { class: 'pl-btns' }, el('button', { class: 'btn primary', onclick: () => closePop() }, 'Pronto'))].filter(Boolean)); /* v1.21: append nativo escrevia "null" */
    };
    paint();
    const a = anchor || (QuizPad.el && !QuizPad.el.classList.contains('hidden') ? QuizPad.el : null), r = a ? a.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 3, bottom: innerHeight / 3, width: 0, height: 0 };
    openPop({ getBoundingClientRect: () => r }, box);
  },
  /* desfazer o último ✗ também tira a anotação dele */
  dropErr(t) { const L = StudyTimer.log; if (L.errs) L.errs = L.errs.filter((x) => x.t !== t); },
  errLabel(x) { if (x.tec) return `Q${x.q} · ${x.txt}${x.why ? ' · 🤔 ' + x.why : ''}`; /* v1.21: caderno do TEC */ return x.txt ? x.txt + (x.aula || x.q ? ` · ${x.aula ? 'Aula ' + x.aula : ''}${x.q ? ' Q' + x.q : ''}` : '') : `${x.aula ? 'Aula ' + x.aula : ''}${x.aula && x.q ? ' · ' : ''}${x.q ? 'Questão ' + x.q : ''}`; },
  /* lista do caderno de erros no período (aba Questões): por matéria, com ✓ refeita e ✕ */
  errCard(a, b, render) {
    const L = StudyTimer.log, E = (L.errs || []).filter((x) => x.t >= a && x.t < b); if (!E.length) return el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Caderno de erros'), el('p', { class: 'tm-hint' }, 'Nenhum erro anotado neste período. Ao tocar em ✗, o app pergunta a aula e o número da questão.'));
    const by = new Map(); for (const x of E) { const k = x.f; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    const pend = E.filter((x) => !x.done).length;
    return el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Caderno de erros', el('span', { class: 'rp-hs' }, pend ? `${pend} para refazer` : 'tudo refeito ✓')),
      ...[...by.entries()].map(([k, xs]) => { const sb = subjectOfNote(k === '_' || k === '~' || k === '?' ? k : 'f:' + k);
        return el('div', { class: 'er-grp' }, el('div', { class: 'er-gh' }, el('i', { class: 'sr-dot', style: { background: sb.color } }), sb.name, el('small', {}, `${xs.filter((x) => !x.done).length} de ${xs.length}`)),
          ...xs.sort((p, q) => (+p.aula || 0) - (+q.aula || 0) || (+p.q || 0) - (+q.q || 0) || p.t - q.t).map((x) => el('div', { class: 'er-row' + (x.done ? ' done' : '') },
            el('button', { class: 'er-chk', title: x.done ? 'Marcar como não refeita' : 'Marcar como refeita', onclick: () => { x.done = !x.done; StudyTimer.saveLog(); render(); } }, x.done ? '✓' : ''),
            el('span', {}, this.errLabel(x) || 'sem número'), el('small', {}, (x.miss ? `errou de novo ${x.miss}× · ` : '') + new Date(x.t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })),
            el('button', { class: 'er-del', title: 'Excluir', onclick: () => { L.errs = L.errs.filter((y) => y !== x); StudyTimer.saveLog(); render(); } }, '✕')))); }));
  },
};
