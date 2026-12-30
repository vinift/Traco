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
  save() { StudyTimer._gh = StudyTimer._pg = null; /* o que falta no cronômetro muda na hora */ StudyTimer.saveLog(); },
  dk(t) { return StudyTimer.dayKey(typeof t === 'string' ? Date.parse(t + 'T12:00') : t); },
  dateOf(t) { return typeof t === 'string' ? new Date(t + 'T12:00') : new Date(t); },
  monOf(t) { const d = this.dateOf(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return StudyTimer.dayKey(d.getTime()); },
  weeksBetween(a, b) { return Math.round((Date.parse(b + 'T12:00') - Date.parse(a + 'T12:00')) / 6048e5); },
  plan(id) { const P = this.data(); return (P && P.plans.find((p) => p.id === id)) || null; },
  planDays(p, mon) { const h = (p.hist || []).find((x) => mon <= x.until); return h ? h.days : p.days; },
  active() { return !!(this.data() && this.cycleStart() && this.data().cycle.seq.length); },
  /* v2.50: sem data de início, o ciclo começa sozinho quando o 1º período (férias) acaba; C.off = ele desligou o ciclo */
  cycleStart() { const P = this.data(), C = (P && P.cycle) || {}; if (C.start || C.off) return C.start || null; const L = this.periods().filter((x) => x.to && this.plan(x.plan)).map((x) => this.monOf(StudyReport.addDays(Date.parse(x.to + 'T12:00'), 1))).sort(); return L[0] || null; },
  subjects() { return Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); },
  /* informação da semana de t: {mon, pos, n, pid, name, days, custom} — null = sem plano (valem as metas antigas) */
  /* v1.48: períodos (ex.: férias) — {id, name, from, to ('AAAA-MM-DD', inclusive), plan}; nos dias deles vale o plano do período */
  periods() { const P = this.data(); return (P && P.periods) || []; },
  periodAt(t) { const k = this.dk(t); return this.periods().find((x) => x.from && x.to && x.from <= k && k <= x.to && this.plan(x.plan)) || null; },
  week(t) {
    const P = this.data(); if (!P || !P.plans.length) return null;
    const mon = this.monOf(t), C = P.cycle || {}, W = (P.weeks || {})[mon], n = (C.seq || []).length, st = this.cycleStart();
    let pos = null, pid = null;
    if (st && n && mon >= st) {
      /* depois de um período o ciclo recomeça da 1ª semana (segunda da semana em que o período termina + 1 dia) */
      const after = this.periods().filter((x) => x.to).map((x) => ({ from: this.monOf(StudyReport.addDays(Date.parse(x.to + 'T12:00'), 1)), pos: 0 }));
      const A = [{ from: st, pos: 0 }, ...(C.anchors || []), ...after].filter((a) => a.from <= mon && a.from >= st).sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)).pop();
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
  hasDfr(t, f, k) { const dk = this.dk(t); return this.defs().some((d) => d.to === dk && d.f === f && d.k === k); },
  setDefer(t, f, on, kind) { const L = StudyTimer.log, from = this.dk(t), to = this.dk(this.dateOf(t).getTime() + 864e5); let D = (L.defer || []).filter((d) => !(d.from === from && d.f === f && d.k === kind));
    if (on) { D.push({ id: uid(), from, to, f, k: kind }); if (this.qEnded(t, f, kind)) this.setQEnd(t, f, false, kind); } D.sort((a, b) => (a.from < b.from ? -1 : 1)); while (D.length > 120) D.shift(); L.defer = D; this.save(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); },
  /* v1.77.4: caderno de erros que acabou (nada para refazer) — a meta de erros do dia fica no tempo feito. Hoje vale o estado
     atual (e fica gravado em log.qEnd como 'r:*', some se aparecerem erros novos no mesmo dia); dias passados, o gravado. */
  rDone(t) { const d = this.dateOf(t); d.setHours(0, 0, 0, 0); const a = d.getTime(); let v = 0; for (const [x, ms] of StudyReport.within(a, StudyReport.addDays(a, 1))) if (x.r) v += ms; return v; },
  rEmpty(t) { const today = this.dk(t) === this.dk(Date.now()), rec = this.qEnded(t, '*', 'r'); if (!today) return rec;
    const L = StudyTimer.log; if (!L || !L.errs) return rec; const now = !this.pending().length; if (now !== rec) this.setQEnd(t, '*', now, 'r'); return now; },
  dayItems(t) { const it = this.dayItems0(t), rv = typeof RevDay !== 'undefined' ? RevDay.apply(t, it) : null; if (rv) return rv; /* v2.50: revisão + erros já divididos em cartões, erros e releitura */ if (!it || !it.some((x) => x.k === 'r') || !this.rEmpty(t)) return it;
    let left = this.rDone(t) / 60000; return it.map((x) => { if (x.k !== 'r') return x; const m = Math.min(x.min, left); left -= m; return { ...x, min: m, end: 1 }; }); },
  dayItems0(t) { const k = this.dk(t), raw = this.rawItems(t), D = this.defs();
    const ex = D.filter((d) => d.to === k).flatMap((d) => { const r = this.defRest(d); if (r <= 0.5) return []; const it = { id: 'dfr-' + d.id, f: d.f, k: d.k, min: r, dfr: d.from }; if (!d.end) return [it];
      const m = Math.min(r, this.dfrDone(d)), out = [{ ...it, min: m, end: 1 }]; if (d.comp && r - m > 0.5) out.push({ id: 'dcmp-' + d.id, f: d.comp === 'e' ? d.f : '*', k: d.comp, min: r - m, cmp: d.f, ck: d.k, cy: 1 }); return out; }); /* v2.14: adiado que acabou/encerrou (d.end) e o resto convertido (d.comp) */
    const L0 = StudyTimer.log; for (const [f, c] of Object.entries((L0 && L0.qComp && L0.qComp[k]) || {})) { if (!this.qEnded(t, f)) continue; const r = this.compRest(t, f); if (r > 0.5) ex.push({ id: 'cmp-' + f, f: c === 'e' ? f : '*', k: c, min: r, cmp: f, ck: 'q' }); } /* v1.69; v2.14: 'v' = revisão geral */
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
  /* v1.69: "Acabaram" pergunta o que fazer com o resto da meta de questões: refazer erros, compensar com estudo ou só considerar cumprida */
  /* v2.14: também no item adiado (D = lista de adiamentos) e com a opção "Revisão geral" (com os flashcards, pelo RevPlan.recent) */
  endPop(anchor, t, f, fin, D) {
    const kind = D ? D[0].k : 'q', q = kind === 'q', rs = D ? D.reduce((s, d) => s + Math.max(0, this.defRest(d) - this.dfrDone(d)), 0) : this.compRest(t, f), rest = Math.round(rs), pend = this.pending().length, eb = !!(typeof Tec !== 'undefined' ? Tec.errBookId() : Store.settings.tecErrNote && Store.heads[Store.settings.tecErrNote]), name = subjectOfNote('f:' + f).name, today = this.dk(t) === this.dk(Date.now());
    const pick = (c, go) => { closePop(); if (D) this.setDfrEnd(D, true, c); else { this.setQEnd(t, f, true, 'q'); this.setComp(t, f, c); } fin(); if (go && today && typeof HomeTop !== 'undefined') HomeTop.go({ ...go, min: rest }, anchor.isConnected ? anchor : $('#today .td-list')); };
    const opt = (ic, b, s, fn, dis) => el('button', { class: 'pu-op td-p', disabled: dis ? true : null, onclick: fn }, el('span', { class: 'pu-i', html: tdSvg(ic) }), el('span', {}, el('b', {}, b), el('small', {}, s)));
    let fc = 0; try { if (typeof Cards !== 'undefined' && Cards.D) fc = Cards.dueCount(); } catch (_) {}
    const fcs = typeof RevDay !== 'undefined' && RevDay.isQ({ k: 'v', cmp: f, min: rs });
    const what = q ? 'questões' : kind === 'v' ? 'revisão' : 'estudo';
    openPop(anchor, el('div', { class: 'pu' }, el('h3', {}, q ? `Acabaram as questões de ${name}` : `Encerrar ${kind === 'v' ? 'a revisão' : 'o estudo'} de ${name}`), el('p', { class: 'np-p' }, `Faltavam ${rest} min ${D ? 'do adiado' : 'da meta'} de ${what}. O que fazer com eles?`),
      q ? opt('redo', 'Refazer erros', pend || eb ? (pend ? `${pend} para refazer` : 'no caderno de erros') : 'nenhum erro para refazer agora', () => pick('r', { k: 'r', f: null }), !pend && !eb) : null,
      kind !== 'e' ? opt('book', `Estudar ${name}`, `os ${rest} min viram estudo`, () => pick('e', { k: 'e', f })) : null,
      fcs ? opt('cards', 'Só flashcards', `${rest} min de revisão geral, sem erros nem releitura`, () => { pick('v'); if (today) RevDay.go('c'); }) /* v2.74.0: sobra curta não dá para reler nem refazer erros */ : opt('hist', 'Revisão geral', fc ? `${fc} flashcards para hoje` : 'flashcards e temas para reler', () => pick('v', { k: 'v', f: null })),
      opt('check', 'Só dar por cumprida', 'a meta fica no tempo que você fez', () => pick(null))));
  },
  /* v2.37.0: a tela (Semana, Ciclo) é o PlanUI, js/planui.js */
  open(onClose) { return PlanUI.open(onClose); },

  /* ---------- caderno de erros ---------- */
  /* chamado a cada ✗: pergunta aula e número da questão (teclado numérico), ou um texto livre ("Simulado 3, Q15") */
  askErr(ans) {
    const T = StudyTimer, E = T.log.errs || (T.log.errs = []), sb = T.ansSubj(ans), last = [...E].reverse().find((x) => x.f === sb.key && x.aula);
    const st = { aula: last ? String(last.aula) : '', q: '', field: last ? 'q' : 'aula' };
    const fld = (k, lab) => el('button', { class: 'er-fld td-p', onclick: () => { st.field = k; paint(); } }, el('small', {}, lab), el('b', {}, ''));
    const fa = fld('aula', 'Aula'), fq = fld('q', 'Questão'), txt = el('input', { class: 'np-in er-txt hidden', placeholder: 'Ex.: Simulado 3, questão 15' });
    const paint = () => { fa.classList.toggle('on', st.field === 'aula'); fq.classList.toggle('on', st.field === 'q'); fa.querySelector('b').textContent = st.aula || '—'; fq.querySelector('b').textContent = st.q || '—'; };
    const key = (k) => { const v = st[st.field]; st[st.field] = k === '⌫' ? v.slice(0, -1) : (v + k).slice(0, 4); paint(); };
    const pad = el('div', { class: 'er-pad' }, ...['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0'].map((k) => el('button', { class: 'er-k td-p', 'aria-label': k === '⌫' ? 'Apagar' : k, onclick: () => key(k) }, k === '⌫' ? iconEl('bksp') : k)),
      el('button', { class: 'er-k td-p ok', 'aria-label': 'Salvar', onclick: () => saveIt() }, iconEl('check')));
    const saveIt = () => {
      const t = txt.value.trim(); if (!st.q && !st.aula && !t) { closePop(); return; }
      E.push({ id: uid(), t: ans[0], f: sb.key, n: ans[2] || null, aula: st.aula || null, q: st.q || null, txt: t || null, done: false }); if (E.length > 5000) E.splice(0, E.length - 5000);
      T.saveLog(); closePop(); toast('Anotado no caderno de erros', 1200);
    };
    const box = el('div', { class: 'pu er-pop' }, el('h3', {}, 'Anotar o erro'), el('p', { class: 'np-p' }, sb.name),
      el('div', { class: 'er-flds' }, fa, fq), pad, txt,
      el('div', { class: 'np-links' }, el('button', { class: 'td-p', onclick: () => { txt.classList.toggle('hidden'); if (!txt.classList.contains('hidden')) txt.focus(); } }, 'Escrever'), el('span', { class: 'td-sp' }), el('button', { class: 'td-p', onclick: () => closePop() }, 'Pular')));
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
    const T = StudyTimer, box = el('div', { class: 'pu rv-pop' }), cs = T.st ? T.curSubj() : null;
    let flt = cs && this.pending().some((x) => x.f === cs.key) ? cs.key : '';
    const sb = (k) => subjectOfNote(k === '_' || k === '~' || k === '?' ? k : 'f:' + k), ib = (ic, t, fn, cls) => Pane.btn(ic, t, fn, cls);
    const paint = () => {
      const P = this.pending(), keys = [...new Set(P.map((x) => x.f))]; if (flt && !keys.includes(flt)) flt = '';
      const L = flt ? P.filter((x) => x.f === flt) : P, q = typeof Tec !== 'undefined' ? Tec.errQuota() : P.length, eid = typeof Tec !== 'undefined' ? Tec.errBookId() : null; /* v1.92: entrar no caderno de erros direto daqui */
      const chip = (k, lab, n) => el('button', { class: 'td-p', 'aria-pressed': String(flt === k), onclick: () => { flt = k; paint(); } }, `${lab}, ${n}`), was = flipSnap(box), y = box.querySelector('.rv-list') ? box.querySelector('.rv-list').scrollTop : 0;
      box.innerHTML = '';
      box.append(...[el('h3', {}, 'Refazer erros'), el('p', { class: 'np-p' }, !P.length ? 'Tudo refeito.' : q >= P.length ? `${P.length} para hoje` : `Cabem ${q} no tempo de hoje, as mais antigas primeiro`),
        keys.length > 1 ? el('div', { class: 'np-seg' }, chip('', 'Todas', P.length), ...keys.map((k) => chip(k, sb(k).name, P.filter((x) => x.f === k).length))) : null,
        L.length ? el('div', { class: 'rv-list np-sc' }, ...L.map((x) => { const web = x.tec && !String(x.tec.id).startsWith('e:'); return el('div', { class: 'rv-row', 'data-id': x.id || String(x.t) }, el('i', { class: 'td-dot', style: { background: sb(x.f).color } }),
          el('button', { class: 'rv-lab', disabled: x.tec ? null : true, title: x.tec ? 'Ver a questão no caderno' : '', onclick: () => { closePop(); Tec.goErr(x); } }, el('b', {}, this.errLabel(x) || 'Sem número'), el('small', {}, [flt ? '' : sb(x.f).name, new Date(x.t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), x.miss ? `errou de novo ${x.miss} ${x.miss === 1 ? 'vez' : 'vezes'}` : '', x.duv ? 'acertou com dúvida' : ''].filter(Boolean).join(', '))),
          web ? ib('external', 'Abrir no TEC (comentários e explicação)', () => window.open(Tec.url(x.tec.id), '_blank')) : null,
          ib('x', 'Errei de novo (volta em 3 dias)', () => { x.miss = (x.miss || 0) + 1; x.tryAt = Date.now(); T.saveLog(); paint(); }, 'no'), ib('check', 'Acertei (sai da lista)', () => { x.done = true; x.doneAt = Date.now(); T.saveLog(); QuizPad.sync(true); paint(); }, 'ok')); }))
          : el('p', { class: 'np-p' }, 'Os erros entram aqui quando você marca um erro no modo Questões.'),
        eid ? el('div', { class: 'np-links' }, el('button', { class: 'td-p', onclick: () => { closePop(); App.openNote(eid); } }, iconEl('library'), 'Abrir o caderno de erros')) : null].filter(Boolean)); /* v1.21: append nativo escrevia "null" */
      const l2 = box.querySelector('.rv-list'); if (l2) l2.scrollTop = y; flipPlay(box, was);
    };
    paint();
    const a = anchor || (QuizPad.el && !QuizPad.el.classList.contains('hidden') ? QuizPad.el : null), r = a ? a.getBoundingClientRect() : { left: innerWidth / 2, right: innerWidth / 2, top: innerHeight / 3, bottom: innerHeight / 3, width: 0, height: 0 };
    openPop({ getBoundingClientRect: () => r }, box);
  },
  /* desfazer o último ✗ também tira a anotação dele */
  dropErr(t) { const L = StudyTimer.log; if (L.errs) L.errs = L.errs.filter((x) => x.t !== t); },
  errLabel(x) { if (x.tec) return `Q${x.q}, ${x.txt}${x.why ? ' (dúvida: ' + x.why + ')' : ''}`; /* v1.21: caderno do TEC */ return x.txt ? x.txt + (x.aula || x.q ? ` · ${x.aula ? 'Aula ' + x.aula : ''}${x.q ? ' Q' + x.q : ''}` : '') : `${x.aula ? 'Aula ' + x.aula : ''}${x.aula && x.q ? ' · ' : ''}${x.q ? 'Questão ' + x.q : ''}`; },
  /* lista do caderno de erros no período (aba Questões): por matéria, com ✓ refeita e ✕ */
  errCard(a, b, render) {
    const L = StudyTimer.log, E = (L.errs || []).filter((x) => x.t >= a && x.t < b); if (!E.length) return el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Caderno de erros'), el('p', { class: 'tm-hint' }, 'Nenhum erro anotado neste período. Ao marcar um erro, o app pergunta a aula e o número da questão.'));
    const by = new Map(); for (const x of E) { const k = x.f; if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    const pend = E.filter((x) => !x.done).length;
    return el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Caderno de erros', el('span', { class: 'rp-hs' }, pend ? `${pend} para refazer` : 'tudo refeito')),
      ...[...by.entries()].map(([k, xs]) => { const sb = subjectOfNote(k === '_' || k === '~' || k === '?' ? k : 'f:' + k);
        return el('div', { class: 'er-grp' }, el('div', { class: 'er-gh' }, el('i', { class: 'sr-dot', style: { background: sb.color } }), sb.name, el('small', {}, `${xs.filter((x) => !x.done).length} de ${xs.length}`)),
          ...xs.sort((p, q) => (+p.aula || 0) - (+q.aula || 0) || (+p.q || 0) - (+q.q || 0) || p.t - q.t).map((x) => el('div', { class: 'er-row' + (x.done ? ' done' : '') },
            el('button', { class: 'er-chk', title: x.done ? 'Marcar como não refeita' : 'Marcar como refeita', onclick: () => { x.done = !x.done; StudyTimer.saveLog(); render(); } }, x.done ? iconEl('check') : ''),
            el('span', {}, this.errLabel(x) || 'sem número'), el('small', {}, (x.miss ? `errou de novo ${x.miss}× · ` : '') + new Date(x.t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })),
            el('button', { class: 'er-del', title: 'Excluir', onclick: () => { L.errs = L.errs.filter((y) => y !== x); StudyTimer.saveLog(); render(); } }, iconEl('x'))))); }));
  },
};
