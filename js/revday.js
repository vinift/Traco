'use strict';
/* ===== v2.50: o tempo de revisão do dia dividido em cartões, erros e releitura (carregado depois do studyplan.js) =====
   Pedido de 25/12/2026: avisar quando bater os cartões e quando bater os erros, separar tempo para reler e equilibrar os três pelo tempo do plano.
   Escolha dele: juntar Revisão + Erros do plano num tempo só (nunca passa do total do dia).
   • Pesos: 80% lembrar (cartões + erros) e 20% reler. Dentro dos 80%, cada um fica entre 30% e 50% do total, conforme o que está pendente (cartões
     vencidos × S.fcPace; erros × Tec.errPace). Quem tem menos pendente do que a parte dele cede o resto. Dia com menos de 15 min não separa releitura.
     Base: testar a memória e espaçar rendem muito mais que reler (Dunlosky 2013); reler ajuda depois do erro, no ponto que falhou.
   • Um registro por dia em StudyTimer.log.rv[dia] = {t: total, e: min de erros, ne: quantos, he, s: {'*' | idDaMatéria: {v: min no plano, c, nc, l, hc, hl}}}.
     s = de onde vem a revisão (geral ou de uma matéria). Feito no 1º uso do dia e só refeito se o tempo do plano mudar: os alvos não ficam andando.
   • StudyPlan.dayItems passa por apply(): Hoje, metas, relatório e cronômetro veem os minutos já divididos. Dias passados usam o registro deles.
   • Cartões × releitura no cronômetro: sessão de revisão com a tela de cartões aberta leva c: 1 (StudyTimer.cardsOn). */
const RevDay = {
  W: 0.8, LMAX: 0.35, MIN: 0.375, SHORT: 15,
  NAME: { c: 'Cartões', e: 'Erros', l: 'Reler' }, IC: { c: 'cards', e: 'redo', l: 'read' },
  recs() { const L = StudyTimer.log; return L ? L.rv || (L.rv = {}) : {}; },
  /* v2.74.0 (pedido de 30/12/2026): sobra curta (< SHORT min) de questões ou estudo que virou revisão geral = só cartões; não entra na divisão com erros e releitura */
  isQ(x) { return !!(x && x.k === 'v' && x.cmp && x.min > 0 && x.min < this.SHORT && !this.fix(x) && (typeof Cards === 'undefined' || !Cards.D || Cards.D.list.length)); },
  /* o que entra na divisão: revisão e erros do dia, menos o que foi adiado, encerrado ou veio de ontem */
  pool(it) { const v = new Map(); let r = 0, t = 0, q = 0; for (const x of it || []) { if (this.fix(x) || !(x.min > 0)) continue; if (this.isQ(x)) q += x.min; if (x.k === 'v') v.set(x.f || '*', (v.get(x.f || '*') || 0) + x.min); else r += x.min; t += x.min; } return { v, r, t, q }; },
  fix(x) { return !(x.k === 'v' || x.k === 'r') || !!(x.def || x.end || x.dfr); },
  /* registro do dia de t (hoje: cria ou refaz se preciso) */
  of(t, it) {
    const P = StudyPlan, k = P.dk(t), R = this.recs(), rec = R[k]; if (k !== P.dk(Date.now())) return rec || null; const p = this.pool(it === undefined ? P.dayItems0(t) : it);
    if (p.t < 1) { if (rec) delete R[k]; return null; } const ready = typeof Cards !== 'undefined' && !!Cards.D;
    const q0 = (rec && rec.q) || 0, bv = new Map(p.v); if (p.q > 0) { const m = (bv.get('*') || 0) - p.q; if (m > 0.05) bv.set('*', m); else bv.delete('*'); } const b = { v: bv, r: p.r, t: p.t - p.q }; /* b = o dia sem a sobra curta */
    const same = !!rec && Math.abs(rec.t - q0 - b.t) < 0.6 && !(rec.p && ready) && [...bv.keys()].every((f) => rec.s[f]); if (same && Math.abs(q0 - p.q) < 0.3) return rec;
    const nw = same ? rec : b.t >= 1 ? this.make(b, ready, p.q) : this.bare(q0); if (rec && !same) this.keepRead(rec, nw); if (p.q > 0 || nw.q) this.quick(nw, p.q, p.t); R[k] = nw; this._d = null; const ks = Object.keys(R).sort(); while (ks.length > 200) delete R[ks.shift()]; this.settle(nw, true); StudyTimer.saveLog(); return nw;
  },
  today() { try { return typeof StudyPlan !== 'undefined' && StudyTimer.log ? this.of(Date.now()) : null; } catch (e) { logError(e, 'divisão da revisão'); return null; } },
  /* v2.74.0: dia sem revisão no plano: só a sobra curta (o que já foi feito de cartões antes dela não conta para ela) */
  bare(q0) { const rec = { t: 0, r: 0, e: 0, ne: 0, he: 1, s: { '*': { v: 0, c: 0, l: 0, nc: 0, hl: 1 } } }, D = this.sums(rec), s = rec.s['*']; s.c = r2(Math.max(0, (D.c['*'] || 0) / 60000 - q0)); s.nc = Math.max(0, (D.nc['*'] || 0) - Math.round((q0 * 60) / Cards.pace())); return rec; },
  /* v2.74.0: soma (ou tira, ao desfazer) a sobra curta nos cartões da revisão geral, sem refazer o que já estava dividido ou feito */
  quick(rec, q, t) {
    const s = rec.s['*'] || (rec.s['*'] = { v: 0, c: 0, l: 0, nc: 0, hl: 1 }), dq = q - (rec.q || 0), k = Math.round((Math.abs(dq) * 60) / Cards.pace()); this._d = null; const D = this.sums(rec), d = (D.c['*'] || 0) / 60000, n = D.nc['*'] || 0;
    if (dq > 0) { if (s.hc) { s.l = r2(Math.max(0, s.l - Math.max(0, d - s.c))); s.c = r2(Math.max(d, s.c) + dq); s.nc = n + k; } else { s.c = r2(s.c + dq); s.nc += k; } s.nc = Math.max(1, s.nc); }
    else { s.c = r2(Math.max(Math.min(d, s.c), s.c + dq)); s.nc = Math.max(s.c > 0.3 ? 1 : 0, s.nc - k); }
    delete s.hc; rec.t = t; if (q > 0) rec.q = r2(q); else delete rec.q;
  },
  make(p, ready, q = 0) {
    const T = p.t, L = StudyTimer.log; if (!L.rvFrom) L.rvFrom = Date.now(); /* revisão de antes disso conta como cartões */ const sc = p.v.size ? [...p.v] : [['*', 0]], V = sc.reduce((n, x) => n + x[1], 0) || 1, only = p.v.size ? 0 : 1;
    const pc = Cards.pace() / 60, pe = Tec.errPace() / 60000, own = sc.map((x) => x[0]).filter((f) => f !== '*'), done = this.sums({ s: Object.fromEntries(sc.map(([f]) => [f, 1])) }), kq = Math.round(q / pc); if (q > 0) { done.c['*'] = Math.max(0, (done.c['*'] || 0) - q * 60000); done.nc['*'] = Math.max(0, (done.nc['*'] || 0) - kq); } /* v2.74.0: a sobra curta entra por cima (quick) */
    const have = (f) => { if (!ready) return Infinity; const n = (sb) => { const o = Cards.todo(sb, true); return o.rev.length + o.nw.length; }; return (f === '*' ? n(null) - own.reduce((a, g) => a + n(g), 0) : n(f)) + (done.nc[f] || 0); };
    const nc = sc.map(([f]) => Math.max(0, have(f) - (f === '*' ? kq : 0))), needC = nc.reduce((a, n) => a + n, 0) * pc, ne = StudyPlan.pending().length + done.ne, needE = ne * pe;
    const f = !isFinite(needC) ? 0.5 : needC + needE > 0 ? clamp(needC / (needC + needE), this.MIN, 1 - this.MIN) : 0.5, w = T < this.SHORT ? 1 : this.W;
    let c = Math.min(T * w * f, needC), e = Math.min(T * w * (1 - f), needE), left = T * w - c - e; { const a = Math.min(left, needC - c); c += a; left -= a; e += Math.min(left, needE - e); }
    c = Math.round(Math.max(c, Object.values(done.c).reduce((a, b) => a + b, 0) / 60000)); e = Math.min(T, Math.round(Math.max(e, done.e / 60000))); const sc1 = Object.values(done.c).reduce((a, b) => a + b, 0) / 60000; e = Math.max(Math.min(e, T - sc1), Math.min(T, done.e / 60000)); c = Math.min(c, T - e);
    { let ov = Object.values(done.l).reduce((a, b) => a + b, 0) / 60000 - (T - c - e); const cut = (g, d) => { const x = clamp(ov, 0, Math.max(0, g - d)); ov -= x; return g - x; }; if (ov > 0) { e = cut(e, done.e / 60000); c = cut(c, sc1); } } /* v2.53: o que já foi relido a mais também conta — o tempo mudou depois de tudo feito, nada reabre */
    const l = T - c - e, S = {};
    /* cada origem (geral, matéria) fica com a parte dela; sem cartões para a parte, vira releitura */
    let cl = c; const part = sc.map(([, v]) => (only ? 1 : v / V)), cs = part.map((q, i) => { const a = Math.min(c * q, nc[i] * pc); cl -= a; return a; }); part.forEach((q, i) => { const a = Math.min(cl, nc[i] * pc - cs[i], (c + l) * q - cs[i]); if (a > 0) { cs[i] += a; cl -= a; } });
    sc.forEach(([g, v], i) => { const m = (c + l) * part[i], a = Math.min(cs[i], m); S[g] = { v, c: r2(a), l: r2(m - a), nc: a > 0.3 ? Math.max(1, Math.min(nc[i], Math.round(a / pc))) : 0 }; });
    return { t: T, r: p.r, e, ne: e > 0 ? Math.max(1, Math.min(ne, Math.round(e / pe))) : 0, s: S, ...(ready ? {} : { p: 1 }) };
  },
  /* itens do dia com os minutos da divisão; null = dia sem registro (vale a regra antiga) */
  apply(t, it) {
    if (!it || typeof Cards === 'undefined' || typeof Tec === 'undefined') return null; let rec; try { rec = this.of(t, it); } catch (e) { logError(e, 'divisão da revisão'); return null; } if (!rec) return null;
    const p = this.pool(it), out = []; for (const x of it) { if (this.fix(x)) { out.push(x); continue; } const s = rec.s[x.f || '*'], m = x.k === 'r' ? (p.r > 0 ? (x.min * rec.e) / p.r : 0) : s ? (x.min * (s.c + s.l)) / p.v.get(x.f || '*') : x.min; if (m > 0.05 || (x.k === 'r' && rec.he > 1)) out.push({ ...x, min: Math.max(m, 0.02) }); }
    if (!(p.r > 0) && rec.e > 0) out.push({ id: 'rv-e', f: '*', k: 'r', min: rec.e }); if (!p.v.size && rec.s['*'] && rec.s['*'].c + rec.s['*'].l > 0.05) out.push({ id: 'rv-v', f: '*', k: 'v', min: rec.s['*'].c + rec.s['*'].l });
    return out;
  },
  /* feito hoje: e (ms de erros), ne, c/l (ms por origem), nc (cartões por origem) */
  sums(rec) {
    const L = StudyTimer.log, d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(), now = Date.now(), o = { e: 0, ne: 0, c: {}, l: {}, nc: {} }, iv = [], key = (k) => (rec.s[k] ? k : '*');
    for (const [x, ms] of StudyReport.within(a, now)) { if (x.r) { o.e += ms; iv.push([x.s, x.e]); } else if (x.v) { const m = x.c || x.s < (L.rvFrom || 0) ? o.c : o.l, k = key(StudyReport.subj(x).key); m[k] = (m[k] || 0) + ms; } }
    const Q = L.qa || [], bk = Tec.errBookId(); for (let i = Q.length - 1; i >= 0 && Q[i][0] >= a; i--) if ((bk && Q[i][2] === bk) || iv.some((r) => Q[i][0] >= r[0] && Q[i][0] <= r[1])) o.ne++; for (const x of L.errs || []) if (!x.tec && x.done && x.doneAt >= a) o.ne++;
    if (typeof Cards !== 'undefined' && Cards.D) for (const c of Cards.D.list) if (c.r + c.l > 0 && (c.u || 0) >= a) { const k = key(c.sb || '~'); o.nc[k] = (o.nc[k] || 0) + 1; }
    return o;
  },
  done(rec) { const n = performance.now(); if (!this._d || this._d.r !== rec || n - this._d.t > 1500) this._d = { r: rec, t: n, v: this.sums(rec) }; return this._d.v; },
  /* uma parte: {k, f, d: ms feitos, g: ms da meta, n: feitos, of: quantos, hit}. O que os cartões passaram do tempo sai da releitura (o total não aumenta) */
  part(rec, k, f = '*') {
    const D = this.done(rec), s = rec.s[f] || { c: 0, l: 0, nc: 0 }; if (k === 'e') return { k, f: '*', d: D.e, g: rec.e * 60000, n: D.ne, of: rec.ne, hit: !!rec.he };
    if (k === 'c') return { k, f, d: D.c[f] || 0, g: s.c * 60000, n: D.nc[f] || 0, of: s.nc, hit: !!s.hc }; const ov = Math.max(0, (D.c[f] || 0) - s.c * 60000);
    return { k, f, d: D.l[f] || 0, g: Math.max(0, s.l * 60000 - ov), n: 0, of: 0, hit: !!s.hl };
  },
  parts(rec) { const out = []; for (const f in rec.s) out.push(this.part(rec, 'c', f)); out.push(this.part(rec, 'e')); for (const f in rec.s) out.push(this.part(rec, 'l', f)); return out.filter((p) => p.g > 0 || p.hit === true && p.d > 0); },
  /* marca o que foi batido (pela quantidade ou pelo tempo). Acabou antes do tempo: o resto vai para a releitura (até LMAX); o que não couber nela, a meta fecha no feito */
  settle(rec, quiet) {
    const news = [], S = rec.s, T0 = rec.t - (rec.q || 0), near = (d, g) => reached(d, g), lo = (f) => (S[f] && !S[f].hl ? f : Object.keys(S).find((k) => !S[k].hl)), give = (f, min) => { const g = min > 0 && T0 >= this.SHORT ? lo(f) : null; if (g) S[g].l = r2(S[g].l + Math.min(min, Math.max(0, this.LMAX * T0 - Object.values(S).reduce((n, s) => n + s.l, 0)))); }; /* releitura cresce até 35% do total; o que sobra fecha a meta mais cedo */
    this._d = null; let pend = -1; const D = this.done(rec);
    for (const f in S) { const s = S[f], d = (D.c[f] || 0) / 60000, n = D.nc[f] || 0; if (s.hc || (rec.p && !quiet)) continue; if (!(s.c > 0.3)) { s.hc = 1; continue; } if ((s.nc && n >= s.nc) || near(d * 60000, s.c * 60000)) { s.hc = Date.now(); news.push(['c', f, n, d]); if (d < s.c) { const x = s.c - d; s.c = r2(d); give(f, x - (f === '*' ? rec.q || 0 : 0)); } } }
    if (!rec.he) { const d = D.e / 60000; if (!(rec.e > 0.3)) rec.he = 1; else { pend = StudyPlan.pending().length; if (D.ne >= rec.ne || !pend || near(D.e, rec.e * 60000)) { rec.he = Date.now(); news.push(['e', '*', D.ne, d]); if (d < rec.e) { const x = rec.e - d; rec.e = r2(d); give('*', x); } } } }
    this._d = null; for (const f in S) { const s = S[f]; if (s.hl) continue; const p = this.part(rec, 'l', f); if (p.g < 30000) { if (s.hc) s.hl = 1; } else if (near(p.d, p.g)) { s.hl = Date.now(); news.push(['l', f, 0, p.d / 60000]); } }
    return news;
  },
  /* chamado pelo relógio do cronômetro (a cada 2 s) */
  tick() {
    if (document.hidden || (this._t && Date.now() - this._t < 2000)) return; this._t = Date.now(); const rec = this.today(); if (!rec) return; if (rec.he && Object.values(rec.s).every((s) => s.hc && s.hl)) return;
    const N = this.settle(rec); if (!N.length) return; StudyTimer._gh = StudyTimer._pg = null; StudyTimer.saveLog(); this.say(rec, N[N.length - 1]); if (typeof Today !== 'undefined') Today.refresh(); StudyTimer.renderPanel();
  },
  /* v2.53: o tempo do dia mudou (questões viraram revisão, voltou às questões): a releitura já dada por feita continua feita; só entra a parte do tempo novo */
  keepRead(old, nw) {
    const D = this.sums(nw); for (const f in nw.s) { const o = old.s[f], s = nw.s[f]; if (!o || !(o.dl > 0)) continue; const d = (D.l[f] || 0) / 60000; s.dl = o.dl; s.l0 = s.l; s.l = r2(Math.min(s.l, Math.max(d, s.l - o.dl))); if (s.l - d < 0.5) s.hl = Date.now(); }
  },
  /* dar a releitura de hoje por feita (não há como o app saber que acabou) */
  endRead(f) { const rec = this.today(), s = rec && rec.s[f]; if (!s) return; s.l0 = s.l; s.l = r2(Math.min(s.l, this.part(rec, 'l', f).d / 60000)); s.dl = Math.max(0, s.l0 - s.l); s.hl = Date.now(); this._d = null; StudyTimer._gh = StudyTimer._pg = null; StudyTimer.saveLog(); },
  backRead(f) { const rec = this.today(), s = rec && rec.s[f]; if (!s || s.l0 == null) return; s.l = s.l0; delete s.l0; delete s.dl; delete s.hl; this._d = null; StudyTimer._gh = StudyTimer._pg = null; StudyTimer.saveLog(); },
  sbj(f) { return f === '*' ? '' : ' de ' + subjectOfNote('f:' + f).name; },
  txt(k, f, n, min) { const m = Math.max(1, Math.round(min)) + ' min'; return k === 'l' ? `Releitura${this.sbj(f)} feita: ${m}` : `${k === 'c' ? 'Cartões' + this.sbj(f) : 'Erros'} de hoje feitos: ${n ? `${n} em ${m}` : m}`; },
  /* aviso no alto, sem parar nada: o que foi batido e a próxima parte */
  say(rec, [k, f, n, min]) {
    const nx = this.parts(rec).filter((p) => !p.hit).sort((a, b) => (b.f === f) - (a.f === f) || 'cel'.indexOf(a.k) - 'cel'.indexOf(b.k))[0]; if (navigator.vibrate) navigator.vibrate([60, 80, 60]); StudyTimer.beep('um');
    clearTimeout(this._nt); if (this._n) this._n.remove(); const off = () => { clearTimeout(this._nt); const x = this._n; this._n = null; if (x) { x.classList.remove('on'); setTimeout(() => x.remove(), 260); } };
    const sub = !nx ? 'Revisão de hoje completa' : `${nx.k !== 'l' && nx.of - nx.n !== 1 ? 'Faltam' : 'Falta'} ${this.what(nx)}`;
    this._n = el('div', { id: 'rvNote', role: 'status' }, el('i', { html: tdSvg('check') }), el('span', {}, el('b', {}, this.txt(k, f, n, min)), el('small', {}, sub)), nx ? el('button', { class: 'td-p go', onclick: () => { off(); this.go(nx.k, nx.f, null, false, true); } }, 'Ir para ' + { c: 'cartões', e: 'erros', l: 'reler' }[nx.k]) : null, el('button', { class: 'td-p', onclick: off }, nx ? 'Depois' : 'Fechar'));
    document.body.append(this._n); { const n = this._n; Motion.swipe(n, { ax: 'y', to: -1, dist: 24, close: () => { n.style.transition = n.style.transform = ''; off(); } }); } void this._n.offsetWidth; this._n.classList.add('on'); this._nt = setTimeout(off, 15000);
  },
  what(p) { const m = Math.max(1, Math.round((p.g - p.d) / 60000)) + ' min', q = Math.max(0, p.of - p.n); return p.k === 'l' ? `reler${this.sbj(p.f)}, ${m}` : p.k === 'c' ? `${q} ${q === 1 ? 'cartão' : 'cartões'}${this.sbj(p.f)}, ${m}` : `${q} ${q === 1 ? 'erro' : 'erros'}, ${m}`; },
  /* vai para a parte, com o cronômetro no tipo certo */
  go(k, f = '*', btn, timerOnly, now) {
    clearTimeout(this._nt); if (this._n) { this._n.remove(); this._n = null; } const rec = this.today(), p = rec && this.part(rec, k, f), min = p ? Math.max(1, Math.round((p.g - p.d) / 60000)) : 0, m = f === '*' ? null : f; StudyTimer.close(true); if (k !== 'c' && Cards._study) Cards._study.close(); if (k !== 'l' && Reread.run) Reread.close(); if (k !== 'l' && RevUI.page) RevUI.close();
    if (k === 'c') return Cards.study(m, { rev: true }); if (k === 'l' && !timerOnly) { if (now) return Reread.begin(); if (StudyTimer.st.running) StudyTimer.review('v', m); return RevUI.open({ mode: 'dia' }); } /* v2.52: parado, o cronômetro só liga ao começar a ler; andando, já passa para revisão */ HomeTop.go({ k: k === 'e' ? 'r' : 'v', f: m, min }, btn, timerOnly);
  },
  /* parte em que o cronômetro está agora */
  cur(rec) { const s = StudyTimer.st, q = s.running && s.segQ === 'r' ? 'r' : StudyTimer.kd(); if (q === 'r') return this.part(rec, 'e'); if (q !== 'v') return null; const k = StudyTimer.curSubj().key, f = rec.s[k] ? k : '*'; return rec.s[f] ? this.part(rec, this.curK(rec, f), f) : null; },
  /* v2.74.1: fora da tela de cartões é releitura; sem releitura para fazer e com cartões faltando (sobra curta), continua nos cartões (a releitura de 0 min deixava o cronômetro verde) */
  curK(rec, f) { const s = rec.s[f]; return StudyTimer.cardsOn() || (s && !s.hc && s.c > 0.3 && this.part(rec, 'l', f).g < 30000) ? 'c' : 'l'; },
  /* cartões que cabem no dia t (gráfico da aba Cartões) */
  cardMin(t) { const P = StudyPlan; if (P.dk(t) === P.dk(Date.now())) { const r = this.today(); return r ? Object.values(r.s).reduce((n, s) => n + s.c, 0) : null; } const p = this.pool(P.dayItems0(t)); return p.t >= 1 ? (p.t < this.SHORT ? 0.5 : this.W / 2) * p.t : null; },
};
