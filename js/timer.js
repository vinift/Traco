'use strict';
/* ===== v0.21 — Cronômetro de estudo =====
   Três modos: cronômetro (conta para cima), temporizador (contagem regressiva) e Pomodoro (foco/pausa automáticos).
   Fica no topo, ao lado do horário e da bateria (e na biblioteca, ao lado do backup); tocar no horário ou no tempo abre o painel.
   O tempo é calculado por horários (Date.now), então continua certo com o app em segundo plano ou fechado.
   Histórico: o tempo de estudo (não conta as pausas do Pomodoro) é somado por dia e pela nota que estava aberta.
   Guardado em meta 'studyTimer' (estado) e meta 'studyLog' ({ days: { 'AAAA-MM-DD': { idDaNota | '_': ms } }, titles: { id: título } }). */

const StudyTimer = {
  DEF: { mode: 'stopwatch', running: false, acc: 0, runStart: 0, target: 25 * 60000, phase: 'focus', cycle: 0, segStart: 0, segNote: null, segTitle: '', q: false, segQ: false, cdMin: 25, pomo: { focus: 25, short: 5, long: 15, every: 4 } },
  st: null, log: null,

  async init() {
    let s = null, l = null;
    try { s = await DB.get('meta', 'studyTimer'); l = await DB.get('meta', 'studyLog'); } catch (e) { console.warn('cronômetro', e); }
    this.st = { ...clone(this.DEF), ...(s || {}) }; this.st.pomo = { ...this.DEF.pomo, ...(this.st.pomo || {}) };
    this.log = l && l.days ? l : { days: {}, titles: {} };
    try { this.migrate(); this.cleanSess(); this.fillGaps1126(); this.fixStale(); } catch (e) { console.warn('histórico', e); }
    try { if (typeof StudyPlan !== 'undefined') StudyPlan.freezePast(); } catch (e) { console.warn('plano', e); } /* v1.84 */
    if (this._on) return this.tick(); this._on = true; // eventos só uma vez
    { const pp = document.getElementById('noteTimerPP'); if (pp) this.bindPP(pp); const lp = document.getElementById('libTimerPP'); if (lp) this.bindPP(lp); }
    for (const id of ['noteClock', 'noteTimer', 'libTimer']) { const n = document.getElementById(id); if (n) { n.classList.add('tm-click'); n.addEventListener('click', (e) => { e.stopPropagation(); this.open(n); }); } }
    { const c = document.getElementById('noteClock'); if (c) c.title = 'Horário. Toque para abrir o cronômetro'; }
    /* v0.22: o histórico só soma o tempo com o app aberto na tela (fechado, em segundo plano ou com a tela apagada não conta) */
    /* v0.42: o tempo fora da tela (com o cronômetro contando) fica registrado à parte em log.away, para o relatório mostrar o que não contou */
    const away = () => { const t = Date.now(); this.evt('h', t); if (this.st.running) this.boundary(t); if (this.counts() && !this.st.awayAt) this.st.awayAt = t; this.st.segAway = true; this.save(); if (document.hidden) this.sysSync(); /* v2.62.1: saiu do app → a notificação aparece */ };
    const back = () => { this.evt('v'); this.closeAway(Date.now()); if (this.st.segAway) { this.st.segAway = false; this.st.segStart = Date.now(); this.save(); } this.tick(); };
    document.addEventListener('visibilitychange', () => (document.hidden ? away() : back()));
    addEventListener('pagehide', away);
    this.closeAway(Date.now());
    this.st.segAway = !!document.hidden; /* v1.42.7: antes só zerava com o cronômetro rodando — um "pagehide" (atualizar o app) com ele pausado deixava segAway preso e o próximo Iniciar não gravava nada */
    if (this.st.running) { this.st.segStart = Date.now(); } this.save(); // app reaberto: o tempo fechado fica de fora
    setInterval(() => this.tick(), 1000);
    this.tick();
  },

  /* ---------- contas ---------- */
  now() { return Date.now(); },
  elapsed(t = Date.now()) { const s = this.st; return s.acc + (s.running ? t - s.runStart : 0); },
  hasTarget() { return this.st.mode !== 'stopwatch'; },
  remaining(t) { return this.st.target - this.elapsed(t); },
  counts() { const s = this.st; return s.running && (s.mode !== 'pomodoro' || s.phase === 'focus'); }, // pausa do Pomodoro não é estudo
  idle() { const s = this.st; return !s.running && s.acc === 0 && !(s.mode === 'pomodoro' && (s.cycle > 0 || s.phase !== 'focus')); },
  curNote() { const ed = document.getElementById('editor'); return typeof Editor !== 'undefined' && Editor.note && ed && !ed.classList.contains('hidden') ? Editor.note : null; },
  dayKey(t) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },

  /* v0.43: histórico por SESSÃO em log.sessions [{id, s, e, n (nota|null), f? (matéria escolhida: id da pasta | '~'), lg? (registro antigo,
     sem horário), m? (sessão adicionada à mão)}]. log.days continua sendo gravado (compatibilidade), mas o relatório lê as sessões. */
  migrate() {
    const L = this.log; if (Array.isArray(L.sessions)) return;
    const S = [];
    for (const [d, map] of Object.entries(L.days || {})) {
      const [y, m, dd] = d.split('-').map(Number), d0 = new Date(y, m - 1, dd).getTime(), subj = (k) => (k.startsWith('f:') || k === '_' ? k : subjectOfNote(k).key);
      const pos = Object.entries(map).filter(([, v]) => v > 0).map(([k, v]) => [k, v]);
      for (const [k, v] of Object.entries(map)) if (v < 0) { let r = -v; for (const p of pos) if (r > 0 && subj(p[0]) === subj(k)) { const t = Math.min(r, p[1]); p[1] -= t; r -= t; } } /* ajustes "Tirar" da v0.42.1 */
      const tot = pos.reduce((a, p) => a + Math.max(0, p[1]), 0); let cur = Math.max(d0, Math.min(d0 + 8 * 3600000, d0 + 86400000 - tot - 1000));
      for (const [k, v] of pos) { if (v < 1000) continue; const x = { id: uid(), s: cur, e: cur + v, n: null, lg: 1 }; if (k.startsWith('f:')) x.f = k.slice(2); else if (k !== '_') x.n = k; S.push(x); cur += v; }
    }
    S.sort((a, b) => a.s - b.s); L.sessions = S; L.v = 2; this.saveLog();
  },
  /* v1.10: sessões sobrepostas = tempo contado duas vezes (ex.: histórico antigo convertido em dois aparelhos e juntado pela restauração
     do Drive, que só compara o id). Varre em ordem: a que está inteira dentro de outra sai; a que entra em parte é cortada. Registro
     antigo sem horário (lg) cede para sessão real. Antes da 1ª limpeza com mudança guarda uma cópia em meta 'studyLogBak'. */
  cleanSess() {
    const L = this.log, S = L.sessions; if (!Array.isArray(S) || !S.length) return { removed: 0, trimmed: 0 };
    const before = S.length, out = []; let removed = 0, trimmed = 0, end = -Infinity;
    const list = S.slice().sort((a, b) => a.s - b.s || (b.e - b.s) - (a.e - a.s) || (a.lg ? 1 : 0) - (b.lg ? 1 : 0));
    for (const x0 of list) {
      const x = { ...x0 }; if (!(x.e > x.s)) { removed++; continue; }
      let prev = out[out.length - 1], ch = false;
      while (prev && prev.lg && !x.lg && prev.e > x.s) { /* registro antigo cede */ if (prev.s >= x.s) { out.pop(); removed++; } else { prev.e = x.s; trimmed++; } ch = true; prev = out[out.length - 1]; }
      if (ch) end = out.length ? Math.max(...out.slice(-50).map((y) => y.e)) : -Infinity;
      if (x.s >= end) { out.push(x); end = x.e; continue; }
      if (x.e <= end) { removed++; continue; }
      x.s = end; trimmed++; out.push(x); end = x.e;
    }
    if (removed || trimmed) {
      if (!L.cleanedAt) DB.put('meta', clone({ ...L, sessions: S }), 'studyLogBak').catch(() => {});
      L.sessions = out; L.cleanedAt = Date.now(); this.saveLog();
      console.info(`histórico: ${removed} sessão(ões) repetida(s) removida(s), ${trimmed} cortada(s) (${before} → ${out.length})`);
    }
    return { removed, trimmed };
  },
  addSess(a, b, n, f, q) {
    const S = this.log.sessions || (this.log.sessions = []), last = S[S.length - 1]; n = n || null; f = f || null; const cd = q === 'c'; q = q === 'v' || cd ? 3 : q === 'r' ? 2 : q ? 1 : 0; /* v2.50: 'c' = revisão nos cartões (v: 1, c: 1) */ /* v1.15: 2 = caderno de erros (q: 1, r: 1); v1.16: 3 = revisão (v: 1) */
    if (last && !last.lg && !last.m && Math.abs(last.e - a) < 3000 && last.n === n && (last.f || null) === f && !!last.c === cd && (last.v ? 3 : last.r ? 2 : last.q ? 1 : 0) === q) last.e = Math.max(last.e, b);
    else { const x = { id: uid(), s: a, e: b, n }; if (f) x.f = f; if (q === 1 || q === 2) x.q = 1; /* v1.13: trecho de questões */ if (q === 2) x.r = 1; if (q === 3) x.v = 1; if (cd) x.c = 1; S.push(x); }
    if (S.length > 8000) S.splice(0, S.length - 8000);
  },
  /* sessões + o trecho em andamento (para o relatório e os painéis) */
  allSess() {
    const s = this.st, out = (this.log.sessions || []).slice();
    if (s && this.counts() && s.segStart && !s.segAway) { const t = Date.now(); if (t > s.segStart) out.push({ id: '_live', s: s.segStart, e: t, n: s.segNote || null, f: s.segSubj || undefined, q: s.segQ === true || s.segQ === 'r' ? 1 : undefined, r: s.segQ === 'r' ? 1 : undefined, v: s.segQ === 'v' ? 1 : undefined, c: this.segK() === 'c' ? 1 : undefined, live: 1 }); }
    return out;
  },
  /* v2.50: estudando os cartões agora? (o tempo de revisão neles conta à parte da releitura) */
  cardsOn() { return !!(typeof Cards !== 'undefined' && Cards._study && document.querySelector('body > .fc-study')); },
  segK() { const s = this.st; return s.segQ === 'v' && s.segC ? 'c' : s.segQ; },
  sessKey(x) { return x.f ? 'f:' + x.f : x.n || '_'; },
  /* matéria escolhida no cronômetro (null = pela nota aberta) */
  setSubj(v, hand) { const s = this.st; if (s.running) this.boundary(Date.now()); if (hand) { const n = this.curNote(), d = n && Disc.ofNote(n.id); s.fx = v && d && d.id !== v ? d.id : null; } s.pg = null; s.subj = v || null; if ((s.q === 'v' || s.q === 'r') && v && v !== '~' && (Disc.get(v) || {}).disc) s.q = false; /* disciplina não tem revisão */ s.gen = v === '~' && (s.q === 'v' || s.q === 'r') ? 1 : 0; s.was = null; if (!s.running) s.segSubj = s.subj; else this.segNow(); this.save(); this.renderPanel(); this.paint(); },
  /* v2.52.1: revisão e erros são GERAIS, a não ser que o plano de hoje tenha revisão daquela matéria (relato de 25/12/2026: o Reler vinha como revisão da
     matéria que estava no cronômetro). Geral = subj '~' (nem a matéria de antes, nem a da nota aberta) com gen = 1; s.was = a matéria de antes, que volta
     ao sair da revisão. Todo caminho que liga revisão ou erros passa por aqui (Hoje, aviso, cartões, releitura, painel). */
  review(q, f) {
    const s = this.st; let own = false; if (q === 'v' && f && !'_~?'.includes(f[0])) { const it = typeof StudyPlan !== 'undefined' ? StudyPlan.dayItems0(Date.now()) : null; own = !it || it.some((x) => x.k === 'v' && x.f === f); }
    if (own) { if (s.subj !== f) this.setSubj(f); } else if (!(s.gen && s.subj === '~')) { const w = s.subj && s.subj !== '~' ? s.subj : null; this.setSubj('~'); s.gen = 1; s.was = w; } this.setQ(q); this.save();
  },
  /* v1.13: modo questões — ligado no cronômetro (não pela nota: na mesma nota tem aula e questões). O tempo fica marcado com q: 1
     e, enquanto roda, os botões ✓/✗ (QuizPad) ficam na tela, até em tela cheia. Respostas em log.qa = [[t, 1|0, nota, matéria escolhida]] */
  setQ(v) { const s = this.st; v = v === 'r' || v === 'v' ? v : !!v; /* v1.16: 'v' = revisão */ /* v1.15: 'r' = refazer o caderno de erros */ if (s.q === v) return; if (s.running) this.boundary(Date.now()); s.q = v; if (s.gen && v !== 'r' && v !== 'v') { s.subj = s.was || null; s.gen = 0; s.was = null; if (!s.running) s.segSubj = s.subj; } if (!s.running) s.segQ = v; else this.segNow(); this.save(); this.renderPanel(); this.paint(); },
  /* v2.85.1 (relato de 31/12/2026: o temporizador numa disciplina da faculdade ficava preso em "Revisão geral" e contava na revisão do plano): a revisão da
     última vez continua ligada e a disciplina não é matéria, então caía na geral. Agora a nota de uma disciplina aberta manda, como a do caderno de erros:
     o tempo é dela, como estudo (ou questões), e a revisão ou a matéria de antes volta ao sair da nota. fac() = a disciplina que vale agora: a da nota
     aberta (s.fx = nela ele escolheu outra matéria no painel), a escolhida no painel, a da página dela (parado) ou onde começou (s.pg). Com cartões,
     releitura ou revisão por cima, nenhuma. kd() = a atividade de verdade; segOf() = como o trecho de agora é gravado. */
  fac() {
    const s = this.st; if (!s || typeof Disc === 'undefined' || document.querySelector('body > :is(.ru-page, .fc-study, .rr)')) return null; const n = this.curNote(), ok = (id) => { const f = id && Disc.get(id); return f && f.disc ? f : null; };
    const d = n && Disc.ofNote(n.id); if (d) return s.fx === d.id ? null : d; if (s.subj) { const f = ok(s.subj); if (f || !this.idle()) return f; } if (n) return null;
    return this.idle() ? (typeof Library !== 'undefined' && Library.view === 'home' && !Today.on() ? Disc.chain(Library.folder) : null) : s.q ? null : ok(s.pg);
  },
  kd(f = this.fac()) { const q = this.st.q; return f && (q === 'v' || q === 'r') ? false : q; },
  segOf(n = this.curNote()) { const s = this.st, err = this.errHere(n), f = err ? null : this.fac(), d = f && n && Disc.ofNote(n.id); return { subj: err ? null : f ? (d && d.id === f.id ? null : f.id) : s.subj || null, q: err ? 'r' : this.kd(f) || false, f }; },
  qOn() { const s = this.st, q = s && this.kd(); return !!((q === true || q === 'r') && this.counts()); },
  answer(ok) {
    if (!this.qOn() || this.kd() === 'r') return; const n = this.curNote(), A = this.log.qa || (this.log.qa = []);
    A.push([Date.now(), ok ? 1 : 0, n ? n.id : null, this.segOf(n).subj]); if (A.length > 30000) A.splice(0, A.length - 30000);
    this.saveLog(); QuizPad.sync(true); this._statT = 0;
    if (!ok && typeof StudyPlan !== 'undefined') StudyPlan.askErr(A[A.length - 1]); /* v1.14: caderno de erros */
  },
  undoAnswer() {
    const A = this.log.qa || [], last = A[A.length - 1]; if (!last || this.dayKey(last[0]) !== this.dayKey(Date.now())) return false;
    A.pop(); if (!last[1] && typeof StudyPlan !== 'undefined') StudyPlan.dropErr(last[0]); this.saveLog(); QuizPad.sync(true); return true;
  },
  /* matéria de uma resposta (como a das sessões: a escolhida no cronômetro ou a da nota) */
  ansSubj(x) { return subjectOfNote(x[3] ? 'f:' + x[3] : x[2] || '_'); },
  autoSubj() { const n = this.curNote(); return n ? subjectOfNote(n.id) : subjectOfNote('_'); },
  curSubj() { const s = this.st, fc = this.fac(); if (fc) return subjectOfNote('f:' + fc.id); const sb = s.subj ? subjectOfNote('f:' + s.subj) : this.autoSubj(); return (s.q === 'v' || s.q === 'r') && '_~?'.includes(sb.key[0]) ? (s.q === 'r' ? RV_SUBJ : RW_SUBJ) : sb; },
  /* v1.42.1 (uma vez): completa os vãos (saídas curtas do app) da sessão de 26/11/2026 entre 18:45 e 19:55, como a regra nova faria */
  fillGaps1126() {
    const L = this.log; if (L.fill1126) return; L.fill1126 = 1;
    const a = new Date(2026, 10, 26, 18, 45).getTime(), b = new Date(2026, 10, 26, 19, 55).getTime();
    const S = L.sessions || [], xs = S.filter((x) => !x.lg && !x.m && x.s >= a && x.e <= b).sort((p, q) => p.s - q.s);
    const kind = (x) => [x.n || null, x.f || null, x.v ? 3 : x.r ? 2 : x.q ? 1 : 0].join('|'); let add = 0;
    for (let i = 1; i < xs.length; i++) {
      const p = xs[i - 1], x = xs[i], g = x.s - p.e; if (!(g > 0 && g <= this.AWAY_OK) || kind(p) !== kind(x)) continue;
      const y = { ...p, id: uid(), s: p.e, e: x.s }; S.push(y); add += g;
      const day = L.days[this.dayKey(p.e)] || (L.days[this.dayKey(p.e)] = {}), k = p.n || '_'; day[k] = (day[k] || 0) + g;
    }
    if (add) { S.sort((p, q) => p.s - q.s); const k = this.dayKey(a); if (L.away && L.away[k]) L.away[k] = Math.max(0, L.away[k] - add); }
    this.saveLog();
  },
  /* v1.42.7 (uma vez): Iniciar com segAway preso não gravava até a próxima volta à tela. Pelo diário (log.evts): de cada 's' até o 1º trecho gravado
     depois dele (mesma matéria/nota/tipo do trecho), parando numa pausa 'p' ou numa saída 'h' que durou mais que AWAY_OK */
  fixStale() {
    const L = this.log; if (L.fixStale) return; L.fixStale = 1; const E = (L.evts || []).slice().sort((a, b) => a[0] - b[0]), S = L.sessions || []; let add = 0;
    const real = S.filter((x) => !x.lg && !x.m).sort((a, b) => a.s - b.s);
    for (const [ts, c] of E) {
      if (c !== 's') continue; const nx = real.find((x) => x.s >= ts - 2000); if (!nx || nx.s - ts < 30000 || nx.s - ts > 3 * 3600000) continue;
      let end = nx.s, hAt = 0; for (const [t2, c2] of E) { if (t2 <= ts || t2 >= nx.s) continue; if (c2 === 'p' || c2 === 's') { end = Math.min(end, t2); break; } if (c2 === 'h' && !hAt) hAt = t2; if (c2 === 'v' && hAt) { if (t2 - hAt > this.AWAY_OK) { end = Math.min(end, hAt); break; } hAt = 0; } }
      if (end - ts < 30000) continue; const y = { ...nx, id: uid(), s: ts, e: end }; delete y.live; S.push(y); add += end - ts;
      const k = this.dayKey(ts), day = L.days[k] || (L.days[k] = {}), nk = nx.n || '_'; day[nk] = (day[nk] || 0) + (end - ts);
    }
    if (add) S.sort((a, b) => a.s - b.s);
    this.saveLog();
  },
  /* soma no histórico o trecho [a, b), separando na meia-noite */
  addLog(a, b, noteId, title, subj, q) {
    this.addSess(a, b, noteId, subj, q);
    if (!(b > a)) return; const L = this.log, k = noteId || '_';
    while (a < b) {
      const d = new Date(a); d.setHours(24, 0, 0, 0); const e = Math.min(b, d.getTime()), key = this.dayKey(a);
      const day = L.days[key] || (L.days[key] = {}); day[k] = (day[k] || 0) + (e - a); a = e;
    }
    if (noteId && title) L.titles[noteId] = title;
    const keys = Object.keys(L.days).sort(); while (keys.length > 400) delete L.days[keys.shift()]; // guarda ~1 ano e pouco
    this.saveLog();
  },
  /* fecha o trecho atual (troca de nota, pausa, fim de fase ou a cada minuto) e começa outro */
  /* v1.29: a nota é o caderno de erros do TEC (S.tecErrNote ou note.bank)? */
  inErrBook(n) { return !!n && (n.id === (Store.settings && Store.settings.tecErrNote) || !!n.bank); },
  /* v2.50: o trecho que começou agora já é do tipo e da matéria novos (antes, trocar com o cronômetro rodando deixava até 1 min no tipo antigo) */
  /* v2.81.0: contando como caderno de erros por causa da nota aberta? Não com o Reler ou os cartões por cima dela (o Reler contava como erros e o cronômetro ficava verde) */
  errHere(n = this.curNote()) { return this.inErrBook(n) && !this.cardsOn() && !(typeof Reread !== 'undefined' && Reread.run); },
  segNow() { const s = this.st, g = this.segOf(); s.segSubj = g.subj; s.segQ = g.q; s.segC = this.cardsOn() ? 1 : 0; this._pg = null; },
  boundary(t) {
    const s = this.st;
    if (this.counts() && s.segStart && t > s.segStart && !s.segAway) this.addLog(s.segStart, t, s.segNote, s.segTitle, s.segSubj, this.segK());
    const n = this.curNote(), g = this.segOf(n); if (n) { s.pg = g.f ? g.f.id : null; if (s.fx && (Disc.ofNote(n.id) || {}).id !== s.fx) s.fx = null; } s.segStart = t; s.segNote = n ? n.id : null; s.segTitle = n ? n.title : ''; s.segSubj = g.subj; s.segQ = g.q; s.segC = this.cardsOn() ? 1 : 0; this._pg = null; this.save(); /* v1.29: dentro do caderno de erros do TEC o tempo conta como caderno de erros, sem matéria */
  },
  /* v0.42: fecha o trecho fora da tela [awayAt, t) — só até o fim do temporizador/fase, se acabou nesse meio-tempo */
  /* v1.42.1: saída curta (até AWAY_OK, ex.: conferir no app do TEC) conta como estudo do trecho em que estava; mais longa vai para log.away */
  AWAY_OK: 15 * 60000,
  closeAway(t) {
    const s = this.st, a = s.awayAt; if (!a) return; s.awayAt = 0;
    let e = t; if (s.running && this.hasTarget()) e = Math.min(t, t + this.remaining(t));
    if (!(e > a)) return;
    if (e - a <= this.AWAY_OK) return this.addLog(a, e, s.segNote, s.segTitle, s.segSubj, this.segK());
    const L = this.log, k = this.dayKey(a); L.away = L.away || {}; L.away[k] = (L.away[k] || 0) + (e - a); this.saveLog();
  },
  /* v0.42: tela acesa enquanto o cronômetro roda (o Android apagava a tela lendo sem tocar e o tempo parava de contar) */
  wake() {
    const want = this.st && this.st.running && !document.hidden && 'wakeLock' in navigator;
    if (want && !this._wl && !this._wlBusy) { this._wlBusy = true; navigator.wakeLock.request('screen').then((l) => { this._wl = l; l.addEventListener('release', () => { if (this._wl === l) this._wl = null; }); }).catch(() => {}).finally(() => { this._wlBusy = false; }); }
    else if (!want && this._wl) { const l = this._wl; this._wl = null; l.release().catch(() => {}); }
  },
  /* v1.42.2: diário curto do cronômetro (h = saiu da tela, v = voltou, s = iniciou, p = pausou) para explicar os vãos entre trechos no relatório */
  evt(c, t = Date.now()) { const E = this.log.evts || (this.log.evts = []); E.push([t, c]); if (E.length > 400) E.splice(0, E.length - 400); this.saveLog(); /* v1.42.8: grava já — antes só ia junto com o próximo trecho e podia se perder */ },
  save() { DB.put('meta', clone(this.st), 'studyTimer').catch(() => {}); },
  saveLog() { DB.put('meta', this.log, 'studyLog').catch(() => {}); },

  tick() {
    const s = this.st; if (!s) return; const t = Date.now();
    if (s.segAway && !document.hidden) { this.evt('x', t); this.closeAway(t); s.segAway = false; s.segStart = t; this.save(); } /* v1.42.7: na tela mas marcado como fora → conserta na hora */
    if (s.running) {
      if (this.hasTarget()) { const left = this.remaining(t); if (left <= 0) { this.phaseEnd(t + left); return this.tick(); } }
      const n = this.curNote(), g = this.segOf(n);
      if ((n ? n.id : null) !== s.segNote || t - s.segStart > 60000 || (s.segQ === 'v' && !!s.segC !== this.cardsOn()) || g.q !== s.segQ || g.subj !== (s.segSubj || null)) this.boundary(t); /* caderno de erros, disciplina ou uma revisão que abriu por cima */
    }
    this.wake(); this.paint(); if (typeof RevDay !== 'undefined') RevDay.tick();
  },

  /* ---------- controles ---------- */
  start() {
    const s = this.st; if (s.running) return; if (this.idle() && s.q !== 'v' && s.q !== 'r' && document.querySelector('body > :is(.ru-page, .fc-study, .rr)')) this.review('v'); /* v2.52.1: ▶ numa tela de revisão = revisão */ else if (this.idle()) { const f = this.fac(); if (f) { if (s.q === 'v' || s.q === 'r') s.q = false; if (s.subj !== f.id) s.subj = null; s.gen = 0; s.was = null; s.pg = f.id; } } /* v2.85.1: começou na disciplina = o que sobrou da última vez sai */ const t = Date.now();
    if (this.hasTarget() && this.remaining(t) <= 0) this.resetPhase();
    this.evt('s', t); s.segAway = !!document.hidden; s.segStart = 0; /* v1.13.1: o tempo pausado NÃO vira estudo — antes o boundary daqui gravava [hora da pausa, agora) */ s.running = true; s.runStart = t; this.boundary(t); this.unlockAudio(); this.askNotify(); this.paint(); this.renderPanel();
  },
  pause() {
    const s = this.st, t = Date.now(); if (!s.running) return;
    this.evt('p', t); this.closeAway(t); /* v1.42.1: pausado fora do app (notificação): a saída termina aqui */
    this.boundary(t); s.acc += t - s.runStart; s.running = false; this._pg = this._gh = null; this.save(); if (typeof RevDay !== 'undefined') { RevDay._t = 0; RevDay.tick(); } /* v2.53: parou logo depois de acabar uma parte → já marca */ this.paint(); this.renderPanel();
  },
  reset() {
    this.pause(); const s = this.st; s.acc = 0; s.cycle = 0; s.phase = 'focus'; s.subj = null; s.segSubj = null; s.gen = 0; s.was = s.pg = s.fx = null; if (s.q === 'v' || s.q === 'r') s.q = s.segQ = false; /* v2.85.1: zerar também sai da revisão */ this.resetPhase(); this.save(); this.paint(); this.renderPanel();
  },
  /* v1.84: nova etapa do plano (tela inicial) — o mostrador recomeça do zero; o tempo de antes já foi gravado (boundary) */
  restartView() { const s = this.st; if (s.mode === 'pomodoro') return; s.acc = 0; if (s.running) s.runStart = Date.now(); if (s.mode === 'countdown') s.target = s.cdMin * 60000; this.save(); this.paint(); this.renderPanel(); },
  /* v1.84: bateu a meta de hoje do que está sendo contado (item do plano: matéria + estudo/questões/revisão, ou caderno de erros;
     sem plano: a meta do dia) → o cronômetro fica verde. Conta refeita a cada 15 s. */
  goalHit() {
    const s = this.st, now = Date.now(), fc = this.fac(), Q = this.kd(fc), k0 = [fc ? fc.id : s.subj, Q, s.segQ, s.running, this.cardsOn()].join('|') /* v2.74.1: abrir os cartões refaz a conta na hora (ficava 15 s com a resposta da releitura) */; if (this._gh && now - this._gh.t < 15000 && this._gh.k === k0) return this._gh.v; let v = false;
    try {
      const P = typeof StudyPlan !== 'undefined' ? StudyPlan : null, it = P && P.dayItems(now), kind = Q === 'r' ? 'r' : Q === 'v' ? 'v' : Q ? 'q' : 'e';
      if (it && kind === 'v') { /* v2.3.12: revisão — meta da revisão da matéria escolhida; sem ela (ou sem matéria), a da revisão geral */
        const d = new Date(now); d.setHours(0, 0, 0, 0); const R = P.stats(d.getTime(), now + 1) || [], sb = this.curSubj(), f = sb && sb.key, c = f && !'_~?'.includes(f[0]) ? R.find((x) => x.key === f) : null, w = R.find((x) => x.key === '_v');
        v = c && c.gv > 0 ? reached(c.v, c.gv) : !!(w && w.ge > 0 && reached(w.e, w.ge)); }
      else if (it) { if (kind === 'r') { const g = it.filter((x) => x.k === 'r').reduce((a, x) => a + x.min, 0) * 60000; v = g > 0 && reached(P.rDone(now), g); }
        else { const sb = this.curSubj(), f = sb && sb.key; if (f && !'_~?'.includes(f[0])) { const g = it.filter((x) => x.f === f && x.k === kind).reduce((a, x) => a + x.min, 0) * 60000; v = g > 0 && reached(P.qDone(now, f, kind), g); } } }
      else if (typeof StudyReport !== 'undefined') { const g = StudyReport.goalMs(now), d = new Date(); d.setHours(0, 0, 0, 0); const tot = [...StudyReport.within(d.getTime(), now + 1)].reduce((a, [x, ms]) => a + (StudyReport.countable(x) ? ms : 0), 0); v = g > 0 && reached(tot, g); }
    } catch (_) { v = false; }
    { const rec = (Q === 'v' || Q === 'r') && typeof RevDay !== 'undefined' && RevDay.today(), p = rec && RevDay.cur(rec); if (p) v = p.hit; } /* v2.50: na revisão, verde = a parte de agora (cartões, erros ou releitura) foi batida */
    this._gh = { t: now, k: k0, v }; return v;
  },
  resetPhase() {
    const s = this.st, P = s.pomo; s.acc = 0;
    s.target = s.mode === 'countdown' ? s.cdMin * 60000 : s.mode === 'pomodoro' ? (s.phase === 'focus' ? P.focus : s.phase === 'long' ? P.long : P.short) * 60000 : 0;
  },
  setMode(m) {
    const s = this.st; if (s.mode === m) return; this.pause();
    s.mode = m; s.acc = 0; s.cycle = 0; s.phase = 'focus'; this.resetPhase(); this.save(); this.paint(); this.renderPanel();
  },
  setCountdown(min) { const s = this.st; min = clamp(Math.round(min), 1, 600); s.cdMin = min; if (!s.running && s.acc === 0) s.target = min * 60000; this.save(); this.paint(); this.renderPanel(); },
  setPomo(k, v) { const s = this.st; s.pomo[k] = clamp(Math.round(v) || 1, 1, k === 'every' ? 12 : 180); if (this.idle() || (!s.running && s.acc === 0)) this.resetPhase(); this.save(); this.paint(); },
  /* Pomodoro: pula para a próxima fase */
  skip() { const t = Date.now(), s = this.st; if (s.mode !== 'pomodoro') return; if (!s.running) { s.running = true; s.runStart = t; s.segStart = t; } /* pausado: o tempo parado não vira estudo */ this.phaseEnd(t, true); this.renderPanel(); },

  /* fim do temporizador ou de uma fase do Pomodoro (endT = quando acabou de verdade, pode ser no passado) */
  phaseEnd(endT, skipped) {
    const s = this.st, P = s.pomo; this.closeAway(Math.max(endT, s.awayAt || 0)); this.boundary(endT);
    if (s.mode === 'countdown') { const tgt = s.target; s.running = false; s.acc = 0; s.target = s.cdMin * 60000; this.save(); this.alert('Tempo esgotado! ' + this.fmtDur(tgt) + ' de estudo', endT, skipped); this.paint(); this.renderPanel(); return; }
    if (s.phase === 'focus') { // foco acabou: a pausa começa sozinha
      s.cycle++; s.phase = s.cycle % P.every === 0 ? 'long' : 'short'; this.resetPhase(); s.running = true; s.runStart = endT; s.segStart = endT;
      this.alert(`Foco concluído (${s.cycle}º). Pausa ${s.phase === 'long' ? 'longa ' : ''}de ${s.phase === 'long' ? P.long : P.short} min`, endT, skipped);
    } else { // pausa acabou: espera você tocar para começar o próximo foco
      s.phase = 'focus'; this.resetPhase(); s.running = false;
      this.alert('Pausa terminou. Toque em Iniciar para o próximo foco', endT, skipped);
    }
    this.save(); this.paint(); this.renderPanel();
  },
  alert(msg, endT, quiet) {
    if (quiet) return toast(msg, 2500);
    const late = Date.now() - endT > 5000; // terminou enquanto o app estava fechado/em segundo plano
    this.sysAlarm(msg, endT, late); // v0.24: alarme também como notificação do sistema
    this.alarmShow(msg, endT, late);
  },
  /* v0.42: alarme chamativo — tela por cima de tudo piscando, som e vibração repetindo a cada 2 s até tocar em "Parar" (no máximo 1 min).
     Terminou com o app fora (late): mostra a tela sem som. */
  alarmShow(msg, endT, late) {
    clearInterval(this._alarmT); if (this._alarm) this._alarm.remove(); this._alarm = null; const s = this.st, brk = s.mode === 'pomodoro' && s.phase !== 'focus';
    const head = s.mode === 'countdown' ? 'Tempo esgotado!' : brk ? 'Hora da pausa' : 'Hora de voltar ao foco';
    const stop = () => this.alarmStop();
    const btns = [el('button', { class: 'btn primary tma-stop', onclick: stop }, 'Parar')];
    if (s.mode === 'countdown') btns.push(el('button', { class: 'btn tma-more', onclick: () => { stop(); s.acc = 0; s.target = 5 * 60000; s.segStart = 0; s.running = true; s.runStart = Date.now(); this.boundary(s.runStart); this.save(); this.paint(); this.renderPanel(); } }, '+5 min'));
    else if (s.mode === 'pomodoro' && !s.running) btns.push(el('button', { class: 'btn tma-more', onclick: () => { stop(); this.start(); } }, 'Iniciar foco'));
    const ov = el('div', { class: 'tm-alarm' + (late ? ' late' : '') },
      el('div', { class: 'tma-box' }, el('div', { class: 'tma-ic', html: icon('timer') }), el('b', { class: 'tma-h' }, head), el('div', { class: 'tma-msg' }, (late ? `Terminou às ${this.hhmm(endT)}. ` : '') + msg), el('div', { class: 'tma-btns' }, ...btns)));
    ov.addEventListener('pointerdown', (e) => { if (e.target === ov) stop(); });
    document.body.append(ov); this._alarm = ov;
    if (late) return;
    const ring = () => { if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 700]); this.beep(true); };
    ring(); let n = 0; this._alarmT = setInterval(() => { if (++n >= 30 || !this._alarm) return this.alarmStop(true); ring(); }, 2000);
  },
  alarmStop(keep) {
    clearInterval(this._alarmT); this._alarmT = null; if (navigator.vibrate) navigator.vibrate(0);
    if (this._alarm && !keep) { this._alarm.remove(); this._alarm = null; this.sysClose && this.sysClose('traco-timer-end'); }
    if (this._alarm && keep) this._alarm.classList.add('late'); // tocou 1 min: para o som, a tela fica até tocar
  },
  unlockAudio() { try { if (!this.ac) this.ac = new (window.AudioContext || window.webkitAudioContext)(); if (this.ac.state === 'suspended') this.ac.resume(); } catch (_) {} },
  beep(loud) {
    try {
      this.unlockAudio(); const ac = this.ac; if (!ac) return; const t0 = ac.currentTime;
      /* v0.42 (loud): 4 bipes alternando 880/1320 Hz, onda triangular e volume maior — mais fácil de ouvir */
      const um = loud === 'um'; if (um) loud = false; const n = um ? 1 : loud ? 4 : 3, vol = um ? 0.22 : loud ? 0.7 : 0.35; /* v2.50: 'um' = um toque curto (parte da revisão batida) */
      for (let i = 0; i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = loud && i % 2 ? 1320 : 880; o.type = loud ? 'triangle' : 'sine'; o.connect(g); g.connect(ac.destination); const a = t0 + i * (loud ? 0.28 : 0.35); g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(vol, a + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.22); o.start(a); o.stop(a + 0.24); }
    } catch (_) {}
  },

  /* ---------- tela ---------- */
  fmt(ms) { ms = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(ms / 3600), m = Math.floor((ms % 3600) / 60), s = ms % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0'); },
  fmtDur(ms) { const m = Math.round(ms / 60000); if (m < 1) return ms > 0 ? '<1 min' : '0 min'; const h = Math.floor(m / 60); return h ? `${h}h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') + 'min' : ''}` : m + ' min'; },
  display(t = Date.now()) { return this.fmt(this.hasTarget() ? this.remaining(t) : this.elapsed(t)); },
  phaseName() { const s = this.st; return s.mode === 'stopwatch' ? 'Cronômetro' : s.mode === 'countdown' ? 'Temporizador' : s.phase === 'focus' ? 'Foco' : s.phase === 'long' ? 'Pausa longa' : 'Pausa'; },
  /* v1.45.2: o botão fica sempre no canto de cima à direita, embaixo do lugar do botão de sair da tela cheia (posição pelo CSS) */
  placePP() {},
  /* v1.76: age no pointerup (o click podia ser barrado pela proteção de palma ou se perder no meio de uma rolagem). v2.3.5: serve a
     qualquer botão de pausar/continuar (nota, tela inicial #libTimerPP, flashcards .tm-pp) */
  bindPP(pp) {
    let d = null, done = 0; const act = () => { done = performance.now(); if (this.st.running) this.pause(); else this.start(); };
      pp.addEventListener('pointerdown', (e) => { e.stopPropagation(); d = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; try { pp.setPointerCapture(e.pointerId); } catch (_) {} });
      pp.addEventListener('pointerup', (e) => { e.stopPropagation(); const o = d; d = null; if (o && o.id === e.pointerId && Math.hypot(e.clientX - o.x, e.clientY - o.y) < 30 && performance.now() - o.t < 900) act(); });
      pp.addEventListener('pointercancel', () => { d = null; });
      pp.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); if (performance.now() - done > 700) act(); });
  },
  /* v2.3.5: cronômetro + pausar/continuar para páginas inteiras (flashcards). Sempre visível: parado mostra "Cronômetro" e ▶ (iniciar). */
  widget(live) { /* live = só aparece com o cronômetro em uso (relatório e IA) */
    const pill = el('span', { class: 'timer-pill tm-dyn tm-click' }), pp = el('button', { class: 'tm-pp tm-ppb', type: 'button' });
    pill.addEventListener('click', (e) => { e.stopPropagation(); this.open(pill); }); this.bindPP(pp);
    const w = el('span', { class: 'tm-wid' + (live ? ' lv' : '') }, pill, pp); if (this.st) { pill._k = pp._k = null; setTimeout(() => this.paint(), 0); } return w;
  },

  /* v2.99.1 (pedido de 31/12/2026: o card de acertei/errei saiu, a porcentagem fica no cronômetro): acertos de hoje na matéria de agora, só no tempo de questões */
  score() {
    if (!this.log || this.kd() !== true) return null; const A = this.log.qa || [], k = this.curSubj().key, d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(); let ok = 0, no = 0;
    for (let i = A.length - 1; i >= 0 && A[i][0] >= a; i--) if (this.ansSubj(A[i]).key === k) { if (A[i][1]) ok++; else no++; } return ok + no ? { ok, no, pc: Math.round((ok / (ok + no)) * 100) } : null;
  },
  paint() {
    this.sysSync(); this.armEnd();
    const s = this.st, Q = this.kd(), show = !this.idle(), txt = this.display(), brk = s.mode === 'pomodoro' && s.phase !== 'focus', pg = show ? this.prog() : null, pf = pg ? Math.round(clamp(pg.d / Math.max(1, pg.g), 0, 1) * 500) / 500 : -1, /* v2.50: linha de progresso na pílula */ sc = show && !brk ? this.score() : null;
    for (const n of [document.getElementById('noteTimer'), document.getElementById('libTimer'), ...document.querySelectorAll('.tm-dyn')]) {
      if (!n) continue; const dyn = n.classList.contains('tm-dyn');
      if (dyn && !show) { if (n._k !== 'idle') { n._k = 'idle'; n.className = 'timer-pill tm-dyn tm-click idle'; n.innerHTML = icon('timer') + '<b>Cronômetro</b>'; n.title = 'Toque para abrir o cronômetro'; } continue; }
      if (dyn) n.classList.remove('idle');
      n.classList.toggle('hidden', !show); if (!show) continue;
      const gh = show && this.goalHit(), key = txt + '|' + s.running + '|' + brk + '|' + Q + '|' + gh + '|' + pf + '|' + (sc ? sc.ok + '/' + sc.no : ''); if (n._k === key) continue; n._k = key; n.classList.toggle('goal', !!gh && !brk);
      const eq = s.running && s.segQ === 'r' ? 'r' : Q; /* v1.29: no caderno de erros o chip mostra E */
      n.innerHTML = icon('timer') + (eq ? '<i class="tm-qtag">' + (eq === 'r' ? 'E' : eq === 'v' ? 'R' : 'Q') + '</i>' : '') + '<b>' + txt + '</b>' + (sc ? `<i class="tm-pc">${sc.pc}%</i>` : '') + (pf >= 0 ? `<i class="tm-pb"><i style="transform:scaleX(${pf})"></i></i>` : ''); n.classList.toggle('paused', !s.running); n.classList.toggle('brk', brk); n.classList.toggle('qmode', !!Q);
      n.title = `${this.phaseName()}${s.running ? '' : ' (pausado)'}${gh ? ', meta de hoje batida' : pg ? ', ' + this.progTx(pg).join(', ') : ''}${sc ? `, ${sc.ok} certas e ${sc.no} erradas hoje` : ''}. Toque para abrir`;
    }
    for (const pp of [document.getElementById('noteTimerPP'), document.getElementById('libTimerPP'), ...document.querySelectorAll('.tm-pp')]) /* v1.39.1: pausar/continuar com um toque; v1.45.1: sempre na nota, embaixo do botão de tela cheia; v2.3.5: também na tela inicial e nos flashcards */
    if (pp) { const always = pp.classList.contains('tm-pp'); if (always && !show) { pp.classList.remove('hidden', 'goal'); if (pp._k !== 'i') { pp._k = 'i'; pp.classList.add('paused'); pp.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2Z" fill="currentColor"/></svg>'; pp.title = 'Iniciar o cronômetro'; } continue; }
      pp.classList.toggle('hidden', !show); pp.classList.toggle('goal', !!(show && this.goalHit())); if (show) this.placePP(); const k = show ? (s.running ? 'r' : 'p') : ''; if (pp._k !== k) { pp._k = k; pp.classList.toggle('paused', !s.running);
      pp.innerHTML = s.running ? '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="6" y="5" width="4.2" height="14" rx="1.3" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3" fill="currentColor"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2Z" fill="currentColor"/></svg>';
      pp.title = s.running ? 'Pausar' : 'Continuar'; } }
    const lib = document.getElementById('library'); if (lib) lib.classList.toggle('tm-live', show); if (typeof Today !== 'undefined') Today.tick(); /* v2.29 */
    const ct = document.querySelector('.ch-title'); if (ct) ct.classList.toggle('has-timer', show);
    if (typeof QuizPad !== 'undefined') QuizPad.sync();
    if (this._in) { const b = this._in.querySelector('.tmc-big'); if (b && b.textContent !== txt) { b.textContent = txt; b.classList.toggle('h', txt.length > 5); } this.paintAct(); if (Date.now() - (this._statT || 0) > 15000) this.paintDay(); }
  },

  /* ---------- v2.50: progresso da atividade atual ----------
     {t: nome, d: feito (ms), g: meta (ms), p: parte da revisão}; null = nada no plano para isso (com temporizador ou Pomodoro, vale o tempo deles).
     A conta do histórico é refeita a cada 10 s; entre uma e outra só soma o relógio. */
  prog() {
    const s = this.st, now = Date.now(); if (!s || this.idle()) return null; const brk = s.mode === 'pomodoro' && s.phase !== 'focus', sb = this.curSubj(), k = [this.kd(), s.segQ, s.running, sb.key, sb.disc, this.cardsOn(), s.mode, s.phase].join('|');
    if (!this._pg || this._pg.k !== k || now - this._pg.at > 10000) { let v = null; try { v = brk ? null : this.prog0(now, sb); } catch (e) { logError(e, 'progresso do cronômetro'); } this._pg = { k, at: now, v }; }
    const v = this._pg.v; if (v) return { ...v, d: v.d + (this.counts() ? now - this._pg.at : 0) }; return this.hasTarget() ? { t: this.phaseName(), d: this.elapsed(now), g: s.target, tm: 1 } : null;
  },
  prog0(now, sb) {
    const s = this.st, P = typeof StudyPlan !== 'undefined' ? StudyPlan : null, it = P && P.dayItems(now); if (!it) return null; const q = s.running && s.segQ === 'r' ? 'r' : this.kd(), sum = (f) => it.filter(f).reduce((n, x) => n + x.min, 0) * 60000;
    if (q === 'r' || q === 'v') { const rec = RevDay.today(), p = rec && RevDay.cur(rec); if (p && (p.g > 0 || p.d > 0)) return { t: p.k === 'e' ? 'Erros' : (p.k === 'c' ? 'Cartões' : 'Releitura') + RevDay.sbj(p.f), d: p.d, g: p.g, p }; if (q === 'r') { const g = sum((x) => x.k === 'r'); return g ? { t: 'Erros', d: P.rDone(now), g } : null; } return null; }
    const f = sb.key, K = q ? 'q' : 'e', g = '_~?'.includes(f[0]) ? 0 : sum((x) => x.f === f && x.k === K && !x.end); return g ? { t: (q ? 'Questões de ' : 'Estudo de ') + sb.name, d: P.qDone(now, f, K), g } : null;
  },
  /* "35 de 60 min" e "faltam 25 min, até 18:41" */
  progTx(p) { const m = (v) => Math.floor(v / 60000), left = p.g - p.d, run = this.counts() || (p.tm && this.st.running); return [`${this.fmtDur(m(p.d + 500) * 60000)} de ${this.fmtDur(p.g)}`, left > 0 ? `${left < 60000 ? 'falta menos de 1 min' : (Math.ceil(left / 60000) === 1 ? 'falta ' : 'faltam ') + this.fmtDur(Math.ceil(left / 60000) * 60000)}${run ? ', até ' + this.hhmm(Date.now() + left) : ''}` : left > -60000 ? 'feito' : 'feito, ' + this.fmtDur(-left) + ' a mais']; },
  /* bloco do painel: a atividade atual ou, na revisão, as três partes (tocar numa vai para ela) */
  actEl() {
    const p = this.prog(), rv = !p && this.kd() === 'v' && typeof RevDay !== 'undefined' ? RevDay.today() : null /* revisão de matéria fora do plano de hoje: mostra as partes que há */, rec = p && p.p ? RevDay.today() : rv, row = (t, l, r, f, ok, fn, on) => { const n = el(fn ? 'button' : 'div', { class: 'tmc-ac' + (ok ? ' ok' : '') + (on ? ' on' : '') + (fn ? ' td-p' : ''), ...(fn ? { onclick: fn } : {}) }, el('span', {}, el('b', {}, t), el('small', {}, l), el('em', {}, r)), el('i', {}, el('i', {}))); n.lastChild.firstChild.style.transform = `scaleX(${clamp(f, 0, 1)})`; return n; };
    if (!p && !rec) return el('div', { class: 'tmc-acs' }); if (!rec) { const [a, b] = this.progTx(p); return el('div', { class: 'tmc-acs one' }, row(p.t.split(' de ')[0], a, b, p.d / p.g, p.d >= p.g)); }
    const f0 = p ? p.p.f : null, many = Object.keys(rec.s).length > 1, L = RevDay.parts(rec).filter((x) => x.k === 'e' || !p || x.f === f0);
    return el('div', { class: 'tmc-acs' }, ...L.map((x) => { const on = !!p && x.k === p.p.k, y = on ? p : x, [a, b] = this.progTx({ ...y, g: Math.max(y.g, 1) }), ok = x.hit; return row(RevDay.NAME[x.k] + (many && x.k !== 'e' && x.f !== '*' ? RevDay.sbj(x.f) : ''), x.of ? `${x.n} de ${x.of}` : '', ok ? 'feito' : on ? b : y.d > 30000 ? `faltam ${this.fmtDur(Math.max(60000, y.g - y.d))}` : this.fmtDur(y.g), ok ? 1 : x.of ? Math.max(x.n / x.of, y.d / y.g) : y.d / y.g, ok, on ? null : () => RevDay.go(x.k, x.f), on); }));
  },
  paintAct() { const o = this._in && this._in.querySelector('.tmc-acs'); if (!o) return; const n = this.actEl(); if (n.childElementCount !== o.childElementCount) return this.renderPanel(); if (n.outerHTML !== o.outerHTML) o.replaceWith(n); },

  /* ---------- painel (v2.34.0: cresce da pílula tocada e encolhe de volta; protótipo S) ----------
     this.pop = o cartão; this._in = o conteúdo (largura fixa, então a animação do cartão não mexe nas linhas dele) */
  KIND: [[false, 'Estudo', 'book'], [true, 'Questões', 'pen'], ['r', 'Erros', 'redo'], ['v', 'Revisão', 'hist']],
  PP: { p: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2Z"/></svg>', r: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.6" y="4.6" width="4.8" height="14.8" rx="1.5"/><rect x="13.6" y="4.6" width="4.8" height="14.8" rx="1.5"/></svg>' },
  open(anchor) {
    if (!this.st) return; if (this.pop) return this.close(); closePop(); if (typeof Pane !== 'undefined') Pane.close();
    this._subjOpen = this._pomoOpen = false; const a = anchor && anchor.isConnected ? anchor.closest('.ch-title') || anchor : null;
    const box = el('section', { class: 'tmc', 'aria-label': 'Cronômetro' }), inn = el('div', { class: 'tmc-in' }), root = el('div', { class: 'tmc-root' }, el('div', { class: 'np-veil', onpointerdown: (e) => { e.preventDefault(); this.close(); } }), box);
    box.append(inn); document.body.append(root); { const free = () => box.scrollHeight <= box.clientHeight + 2; box.style.touchAction = 'pan-y'; requestAnimationFrame(() => { if (free()) box.style.touchAction = 'none'; }); Motion.swipe(box, { ax: 'y', to: -1, dist: 70, ok: (e) => !this._drag && (free() || e.clientY - box.getBoundingClientRect().top < 64), close: (d) => { this._dy = d; box.style.transform = ''; this.close(); } }); } /* v2.83.0: empurrar para cima devolve à pílula */ Object.assign(this, { pop: box, _in: inn, _root: root, _from: a }); this.renderPanel();
    const r = a && a.getBoundingClientRect(), f = this.place(r); if (r && r.width && !Today.calm() && box.animate) {
      a.style.visibility = 'hidden'; const t = this.shrunk(r, f); box.animate([{ transform: t, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.3,1.1,.4,1)' }); }
  },
  /* lugar final: centrado na pílula, dentro da tela */
  place(r) {
    const W = this._in.offsetWidth * uiScale(), H = Math.min(this._in.offsetHeight * uiScale(), innerHeight - 24), x = r ? r.left + r.width / 2 : innerWidth / 2;
    const f = { left: clamp(x - W / 2, 12, Math.max(12, innerWidth - W - 12)) + 'px', top: clamp(r ? r.top : 12, 12, Math.max(12, innerHeight - H - 12)) + 'px', width: W + 'px', height: H + 'px', borderRadius: 'var(--rj)' }; Object.assign(this.pop.style, f); return f;
  },
  /* v2.37.2: o cartão pronto encolhido em cima da pílula (só transform; antes animava largura e altura e refazia o conteúdo a cada quadro) */
  shrunk(r, f) { const L = parseFloat(f.left), T = parseFloat(f.top), W = parseFloat(f.width), k = clamp(r.width / W, 0.2, 1); this.pop.style.transformOrigin = '50% 0'; return `translate(${r.left + r.width / 2 - L - W / 2}px,${r.top - T}px) scale(${k})`; },
  close(now) {
    const box = this.pop, root = this._root, a = this._from; if (!box) return false; this.pop = this._in = this._root = this._from = null;
    const end = () => { if (a) a.style.visibility = ''; root.remove(); }, r = a && a.isConnected && a.getBoundingClientRect(); if (now || !r || !r.width || Today.calm() || !box.animate) { end(); return true; }
    root.classList.add('out'); const b = box.getBoundingClientRect(), k = clamp(r.width / b.width, 0.2, 1); box.style.transformOrigin = '50% 0'; const dy = this._dy || 0; this._dy = 0; box.animate([{ transform: `translateY(${dy}px)`, opacity: 1 }, { opacity: 1, offset: 0.5 }, { transform: `translate(${r.left + r.width / 2 - b.left - b.width / 2}px,${r.top - b.top}px) scale(${k})`, opacity: 0 }], { duration: 200, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }); setTimeout(end, 195); return true;
  },
  renderPanel() {
    const box = this._in; if (!box || this._drag) return; const s = this.st, P = s.pomo, idle = this.idle(), brk = s.mode === 'pomodoro' && s.phase !== 'focus', cs = this.curSubj(), fc = this.fac(), Q = this.kd(fc), sel = fc ? this.segOf().subj : s.subj, dot = (c) => el('i', { class: 'tmc-dot', style: { background: c } }), go = (fn) => () => { this.close(true); fn(); };
    const ic = (i, title, fn) => el('button', { class: 'np-ib td-p', title, 'aria-label': title, onclick: fn }, iconEl(i)), lk = (t, fn) => el('button', { class: 'tmc-lk td-p', onclick: fn }, t), K = [];
    K.push(el('div', { class: 'tmc-top' }, el('button', { class: 'tmc-sj td-p', 'aria-expanded': String(!!this._subjOpen), onclick: () => { this._subjOpen = !this._subjOpen; this.renderPanel(); } }, dot(cs.color), el('span', {}, cs.name), iconEl('chevDown')), el('span', { class: 'td-sp' }), idle ? null : ic('toZero', 'Zerar', () => this.zero())));
    if (this._subjOpen) {
      const row = (c, n, on, v, t) => el('button', { class: 'tmc-sr td-p' + (on ? ' on' : ''), onclick: () => { this._subjOpen = false; this.setSubj(v, 1); } }, dot(c), el('span', {}, n), t ? el('small', {}, t) : null), auto = this.autoSubj(), subs = Store.folders.filter((f) => f.subject).sort((x, y) => x.name.localeCompare(y.name, 'pt-BR')), dcs = Store.folders.filter((f) => f.disc && f.id !== auto.disc && !Store.folderChain(f.id).some((x) => x.kept)).sort((x, y) => x.name.localeCompare(y.name, 'pt-BR'));
      K.push(el('div', { class: 'tmc-sl np-sc' }, row(auto.color, auto.name, !sel, null, 'pela nota aberta'), ...subs.map((f) => row(f.color || FOLDER_COLORS[0], f.name, sel === f.id, f.id)), ...dcs.map((f) => row(f.color || FOLDER_COLORS[0], f.name, sel === f.id, f.id, 'faculdade')), row('var(--muted)', Q === 'v' ? 'Revisão geral' : Q === 'r' ? 'Todas as matérias' : 'Sem matéria', sel === '~', '~'), subs.length ? null : el('p', { class: 'np-p' }, 'Marque pastas como matéria (⋯ da pasta) para escolher aqui.')));
    } else {
      const set0 = s.mode === 'countdown' && idle, txt = this.display(), big = el('div', { class: 'tmc-big' + (s.running || idle ? '' : ' off') + (txt.length > 5 ? ' h' : '') + (set0 ? ' set' : '') }, txt); if (set0) this.dragTime(big);
      const more = (d) => { if (set0) this.setCountdown(Math.max(5, Math.round((s.cdMin + d) / 5) * 5)); else { s.target += d * 60000; this.save(); this.paint(); this.renderPanel(); } };
      K.push(el('div', { class: 'tmc-row' }, big, set0 ? ic('minus', 'Menos 5 minutos', () => more(-5)) : null, s.mode === 'countdown' ? ic('plus', 'Mais 5 minutos', () => more(5)) : null, el('button', { class: 'tmc-pp td-p' + (!s.running && !idle ? ' pz' : ''), title: s.running ? 'Pausar' : idle ? 'Iniciar' : 'Continuar', 'aria-label': s.running ? 'Pausar' : 'Iniciar', html: this.PP[s.running ? 'r' : 'p'], onclick: () => (s.running ? this.pause() : this.start()) })));
      const cyc = s.cycle % P.every, left = this.hhmm(Date.now() + this.remaining()), when = s.mode === 'stopwatch' ? (s.running ? 'contando desde ' + this.hhmm(s.runStart) : idle ? 'pronto para começar' : s.segStart ? 'pausado às ' + this.hhmm(s.segStart) : 'pausado')
        : s.mode === 'countdown' ? (s.running ? 'termina às ' + left : idle ? 'arraste o tempo para ajustar' : 'pausado')
        : brk ? (s.running ? 'pausa até ' + left : 'pausa parada') : `foco ${cyc + 1} de ${P.every}, ` + (s.running ? 'pausa às ' + left : `depois ${cyc + 1 === P.every ? P.long : P.short} min de pausa`);
      K.push(el('div', { class: 'tmc-st' }, s.mode === 'pomodoro' ? el('span', { class: 'tmc-dots' }, ...Array.from({ length: P.every }, (_, i) => el('i', { class: i < cyc ? 'ok' : i === cyc && !brk ? 'now' : '' }))) : null, el('span', {}, when), s.mode === 'pomodoro' && !idle ? lk(brk ? 'Pular a pausa' : 'Pular', () => this.skip()) : null));
      K.push(el('div', { class: 'tmc-kd', role: 'group', 'aria-label': 'O que estou fazendo' }, ...this.KIND.filter(([k]) => !fc || (k !== 'r' && k !== 'v')).map(([k, n, i]) => el('button', { class: 'td-p', 'aria-pressed': String((Q || false) === k), onclick: () => { if (k === 'r' || k === 'v') this.review(k, s.gen ? s.was : s.subj || this.autoSubj().key); else this.setQ(k); if (k === true && Store.settings.quizPad) hint('tmQ', 'Com o cronômetro rodando, os botões de acerto e erro ficam na tela: toque a cada questão', 3500); } }, el('span', { html: tdSvg(i) }), n))));
      if (!idle) K.push(this.actEl()); { const c = this.score(); if (c) K.push(el('div', { class: 'tmc-sc' }, el('b', {}, c.pc + '%'), el('span', {}, `${c.ok} ${c.ok === 1 ? 'certa' : 'certas'}, ${c.no} ${c.no === 1 ? 'errada' : 'erradas'} hoje`))); }
      if (Q === 'r' && typeof StudyPlan !== 'undefined') { const n = StudyPlan.pending().length; K.push(el('div', { class: 'tmc-lks' }, lk(n ? `Ver os ${n} erros` : 'Ver os erros', go(() => StudyPlan.redoPop())))); }
      else if (Q === 'v' && typeof RevPlan !== 'undefined') K.push(el('div', { class: 'tmc-lks' }, s.subj && Store.folders.some((f) => f.id === s.subj) ? lk('O que revisar', go(() => RevPlan.open(s.subj))) : null, lk('Releitura por dia', go(() => RevPlan.recent())), typeof AIHub !== 'undefined' ? lk('Orientação', go(() => AIHub.open('ori'))) : null));
      if (Q !== 'r' && Q !== 'v' && '_~?'.includes(cs.key)) K.push(el('button', { class: 'tmc-no td-p', onclick: () => { this._subjOpen = true; this.renderPanel(); } }, cs.disc ? 'Faculdade: não conta na meta' : 'Sem matéria, este tempo não entra no relatório. Escolher'));
      K.push(el('button', { class: 'tmc-day td-p', title: 'Abrir o relatório', onclick: go(() => StudyReport.open()) }, el('span', {}, el('b', {}), el('span', { class: 'g' }), el('small', {})), el('i', {}, el('i', {}))));
      K.push(el('div', { class: 'tmc-md', role: 'group', 'aria-label': 'Modo' }, ...[['stopwatch', 'Cronômetro'], ['countdown', 'Temporizador'], ['pomodoro', 'Pomodoro']].map(([m, n]) => el('button', { 'aria-pressed': String(s.mode === m), onclick: () => this.setMode(m) }, n))));
      if (s.mode === 'pomodoro' && idle) { K.push(el('button', { class: 'tmc-lk td-p tmc-pt' + (this._pomoOpen ? ' open' : ''), onclick: () => { this._pomoOpen = !this._pomoOpen; this.renderPanel(); } }, `Tempos: ${P.focus} de foco, ${P.short} de pausa`, iconEl('chevRight'))); if (this._pomoOpen) K.push(this.pomoRows()); }
    }
    box.innerHTML = ''; box.append(...K); this.paintDay(); const h = box.offsetHeight * uiScale(); if (this.pop.style.height) { this.pop.style.height = Math.min(h, innerHeight - 24) + 'px'; const t = parseFloat(this.pop.style.top); if (t + h > innerHeight - 12) this.pop.style.top = Math.max(12, innerHeight - 12 - h) + 'px'; }
  },
  /* tempos do Pomodoro (também nas Configurações) */
  pomoRows() { const P = this.st.pomo; return el('div', { class: 'tmc-pm' }, ...[['focus', 'Foco', 5, ' min'], ['short', 'Pausa', 1, ' min'], ['long', 'Pausa longa', 5, ' min'], ['every', 'Longa a cada', 1, ' focos']].map(([k, n, d, u]) => { const v = el('b', {}, P[k] + u), st = (x) => () => { const y = P[k] + x; this.setPomo(k, d === 5 && P[k] % 5 ? (x > 0 ? Math.ceil(P[k] / 5) : Math.floor(P[k] / 5)) * 5 || 1 : y); v.textContent = P[k] + u; }; return el('div', {}, el('span', {}, n), Pane.btn('minus', 'Menos', st(-d)), v, Pane.btn('plus', 'Mais', st(d))); })); },
  /* zerar com "Desfazer": volta o mostrador, a matéria e o ponto do Pomodoro (o tempo estudado já está no histórico) */
  zero() { const s = this.st, run = s.running, o = { acc: this.elapsed(), cycle: s.cycle, phase: s.phase, subj: s.subj, q: s.q, pg: s.pg, fx: s.fx, gen: s.gen, was: s.was, segSubj: s.segSubj, target: s.target, mode: s.mode }; this.reset(); Today.snack('Cronômetro zerado', () => { this.pause(); Object.assign(s, o); this.save(); if (run) this.start(); else { this.paint(); this.renderPanel(); } }); },
  /* temporizador parado: arrastar o tempo para os lados ajusta de 5 em 5 minutos */
  dragTime(b) {
    let d = null; const s = this.st;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); d = { id: e.pointerId, x: e.clientX, m: s.cdMin }; this._drag = true; try { b.setPointerCapture(e.pointerId); } catch (_) { /* sem captura */ } });
    b.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; const m = clamp(Math.round(d.m / 5 + (e.clientX - d.x) / 14) * 5, 5, 600); if (m !== s.cdMin) { this.setCountdown(m); if (navigator.vibrate) navigator.vibrate(4); } });
    for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, (e) => { if (!d || e.pointerId !== d.id) return; d = null; this._drag = false; this.renderPanel(); });
  },
  paintDay() {
    const b = this._in && this._in.querySelector('.tmc-day'); if (!b) return; this._statT = Date.now(); const v = this.dayMs(), g = StudyReport.goalMs(), hit = g && reached(v, g);
    b.querySelector('b').textContent = this.fmtDur(v); b.querySelector('.g').textContent = g ? ` de ${this.fmtDur(g)} hoje` : ' hoje'; b.querySelector('small').textContent = !g ? 'dia de descanso' : hit ? 'Meta de hoje feita' : `Faltam ${this.fmtDur(g - v)}`; b.querySelector('i i').style.width = (g ? Math.min(100, (v / g) * 100) : 0) + '%'; b.classList.toggle('ok', !!hit);
  },
  /* tempo registrado num dia (sessões + trecho em andamento) */
  dayMs(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); const a = d.getTime(), b = a + 86400000; let v = 0; for (const x of this.allSess()) if (StudyReport.countable(x)) v += Math.max(0, Math.min(b, x.e) - Math.max(a, x.s)); return v; },
};

/* ===== v0.24 — cronômetro integrado às notificações do sistema (Android) =====
   • Com o app fora da tela (v2.62.1): notificação fixa e silenciosa ("Foco · termina às 14:32") na cortina e na tela de bloqueio, com Pausar/Abrir.
   • Ao terminar: alarme do sistema com vibração, que fica até você tocar (com o app em segundo plano ou a tela apagada).
   Limite do Android/Chrome: um site não consegue tocar alarme com o app totalmente encerrado; nesse caso o aviso aparece ao voltar.
   Em segundo plano por muito tempo o Chrome pode atrasar o alarme em até ~1 min. Desligável no painel do cronômetro. */
Object.assign(StudyTimer, {
  sysOn() { if (Native.on) return Store.settings.timerNotify !== false && Native.notifyOk(); /* v1.0: notificações do Android */ return Store.settings.timerNotify !== false && 'Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator; },
  askNotify() {
    if (Native.on) { if (Store.settings.timerNotify !== false && !Native.notifyOk()) Native.notifyAsk(); return; }
    if (Store.settings.timerNotify === false || !('Notification' in window) || Notification.permission !== 'default') return;
    try { Notification.requestPermission().then((p) => { if (p === 'granted') { toast('Avisos do cronômetro ligados nas notificações do tablet', 2200); this._sysKey = null; this.sysSync(); } }); } catch (_) {}
  },
  async sysShow(tag, title, opts) {
    if (Native.on) return Native.notify(tag, title, opts);
    try { const r = await navigator.serviceWorker.ready; await r.showNotification(title, { tag, icon: 'icons/icon-192.png', lang: 'pt-BR', ...opts }); } catch (e) { console.warn('notificação', e); }
  },
  async sysClose(tag) { if (Native.on) return Native.notifyClose(tag); try { const r = await navigator.serviceWorker.ready; for (const n of await r.getNotifications({ tag })) n.close(); } catch (_) {} },
  hhmm(t) { return new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); },
  /* notificação fixa: só é refeita quando algo muda (não a cada segundo) */
  sysSync() {
    const s = this.st; if (!s) return;
    if (!this.sysOn()) { if (this._sysKey) { this._sysKey = null; this.sysClose('traco-timer'); } return; }
    const t = Date.now(), endAt = this.hasTarget() && s.running ? t + this.remaining(t) : 0;
    /* v2.62.1: com o app na tela não tem notificação (a pílula já mostra o tempo): em tela cheia o Android desenhava uma faixa em cima dela a cada pausa */
    const key = this.idle() || !document.hidden ? '' : `${s.mode}|${s.phase}|${s.running}|${Math.round(endAt / 30000)}|${s.running ? 0 : Math.round(this.elapsed(t) / 1000)}`;
    if (key === this._sysKey) return; this._sysKey = key;
    if (!key) return this.sysClose('traco-timer');
    const name = this.phaseName(), note = s.segTitle ? ', ' + s.segTitle : '';
    let title, body;
    if (!s.running) { title = `⏸ ${name} pausado`; body = (this.hasTarget() ? `Faltam ${this.fmt(this.remaining(t))}` : `${this.fmt(this.elapsed(t))} até agora`) + note; }
    else if (endAt) { title = `⏱ ${name}, termina às ${this.hhmm(endAt)}`; body = `Começou às ${this.hhmm(t - this.elapsed(t))}` + (s.mode === 'pomodoro' ? `, 🍅 ${s.cycle % s.pomo.every}/${s.pomo.every}` : '') + note; }
    else { title = `⏱ Cronômetro rodando desde ${this.hhmm(t - this.elapsed(t))}`; body = 'Toque para abrir' + note; }
    this.sysShow('traco-timer', title, { body, silent: true, renotify: false, requireInteraction: true, data: { timer: true },
      actions: s.running ? [{ action: 'timer-pause', title: 'Pausar' }, { action: 'open', title: 'Abrir' }] : [{ action: 'timer-start', title: 'Continuar' }, { action: 'open', title: 'Abrir' }] });
  },
  /* alarme no instante exato do fim (o tick de 1 s pode ser atrasado pelo Chrome com o app em segundo plano) */
  armEnd() {
    const s = this.st; clearTimeout(this._endT); this._endT = null;
    if (Native.on) { /* v1.0: alarme marcado no Android — toca mesmo com o app fechado */
      const on = s.running && this.hasTarget() && this.sysOn(), brk = s.mode === 'pomodoro' && s.phase !== 'focus';
      Native.alarm(on ? Date.now() + this.remaining(Date.now()) : 0, '⏰ ' + (s.mode === 'countdown' ? 'Tempo esgotado!' : brk ? 'Hora de voltar ao foco' : 'Hora da pausa'), s.segTitle || 'Traço');
    }
    if (!s.running || !this.hasTarget()) return;
    const left = this.remaining(Date.now()); if (left > 0) this._endT = setTimeout(() => this.tick(), left + 30);
  },
  sysAlarm(msg, endT, late) {
    if (!this.sysOn()) return;
    const s = this.st, brk = s.mode === 'pomodoro' && s.phase !== 'focus';
    this.sysShow('traco-timer-end', late ? `⏰ Terminou às ${this.hhmm(endT)}` : '⏰ ' + (s.mode === 'countdown' ? 'Tempo esgotado!' : brk ? 'Hora da pausa' : 'Hora de voltar ao foco'), {
      body: msg, silent: false, renotify: true, requireInteraction: true, vibrate: [300, 150, 300, 150, 600], timestamp: endT, data: { timer: true },
      actions: s.mode === 'pomodoro' && !s.running ? [{ action: 'timer-start', title: 'Iniciar foco' }, { action: 'open', title: 'Abrir' }] : [{ action: 'open', title: 'Abrir' }],
    });
    this._sysKey = null; this.sysSync();
  },
  /* botões das notificações (o service worker repassa para cá) */
  onSysAction(a) {
    if (!this.st) return setTimeout(() => this.onSysAction(a), 800); // app acabou de abrir pela notificação
    if (a === 'timer-pause') this.pause();
    else if (a === 'timer-start') this.start();
    this.sysClose('traco-timer-end');
  },
});
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'traco-timer') StudyTimer.onSysAction(e.data.action); });

/* ===== v1.13 — botões ✓ / ✗ na tela durante o tempo de questões =====
   Aparecem com o cronômetro rodando no modo "Questões" (até com a nota em tela cheia); tocar = acertei/errei, ↶ = desfaz a
   última de hoje. v2.99.1: desligado por padrão (S.quizPad): as respostas dos cadernos já se registram sozinhas. Segurar e arrastar move (lugar em S.qzPos). Mostra os números de hoje da matéria em uso. */
const QuizPad = {
  el: null, _k: '',
  build() {
    const B = (cls, html, title) => { const b = el('button', { class: 'qz-b ' + cls, title }); b.innerHTML = html; return b; };
    this.ok = B('ok', icon('check') + '<b>0</b>', 'Acertei'); this.no = B('no', icon('x') + '<b>0</b>', 'Errei'); this.undo = B('undo', icon('undo'), 'Desfazer a última');
    this.rv = B('rv', tdSvg('redo') + '<b>0</b>', 'Refazer erros'); /* v1.15 */
    this.info = el('div', { class: 'qz-info' });
    const box = el('div', { class: 'qz-pad' }, this.info, el('div', { class: 'qz-row' }, this.ok, this.no, this.undo, this.rv));
    let st = null;
    box.addEventListener('pointerdown', (e) => { e.stopPropagation(); st = { id: e.pointerId, x: e.clientX, y: e.clientY, r: box.getBoundingClientRect(), drag: false, b: e.target.closest('.qz-b') }; try { box.setPointerCapture(e.pointerId); } catch (_) {} });
    box.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!st.drag && Math.hypot(dx, dy) > 12) st.drag = true;
      if (st.drag) { const x = clamp(st.r.left + dx, 4, innerWidth - st.r.width - 4), y = clamp(st.r.top + dy, 4, innerHeight - st.r.height - 4); box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.bottom = 'auto'; }
    });
    const end = (e) => {
      if (!st || e.pointerId !== st.id) return; const s0 = st; st = null; e.stopPropagation();
      if (s0.drag) { const r = box.getBoundingClientRect(); Store.settings.qzPos = { x: r.left / innerWidth, y: r.top / innerHeight }; Store.saveSettings(); return; }
      if (e.type !== 'pointerup' || !s0.b) return;
      const b = s0.b; b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); if (navigator.vibrate) navigator.vibrate(8);
      if (b === this.rv) StudyPlan.redoPop(); else if (b === this.ok) StudyTimer.answer(true); else if (b === this.no) StudyTimer.answer(false); else if (!StudyTimer.undoAnswer()) toast('Nada para desfazer hoje', 1200);
    };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('click', (e) => e.stopPropagation());
    document.body.append(box); this.el = box; this.place();
  },
  place() {
    const b = this.el, P = Store.settings.qzPos; if (!b) return;
    if (P) { const r = b.getBoundingClientRect(); b.style.left = clamp(P.x * innerWidth, 4, innerWidth - r.width - 4) + 'px'; b.style.top = clamp(P.y * innerHeight, 4, innerHeight - r.height - 4) + 'px'; b.style.bottom = 'auto'; }
    else { b.style.left = ''; b.style.top = ''; b.style.bottom = ''; }
  },
  sync(force) {
    const T = StudyTimer, on = Store.settings.quizPad === true && T.st && T.qOn() && !document.querySelector('.settings-page');
    if (!on) { if (this.el) this.el.classList.add('hidden'); return; }
    if (!this.el) { this.build(); addEventListener('resize', () => this.place()); }
    this.el.classList.remove('hidden');
    const A = T.log.qa || [], cs = T.curSubj(), rv = T.st.q === 'r', P = rv ? StudyPlan.pending() : null, key = A.length + '|' + cs.key + '|' + T.dayKey(Date.now()) + '|' + (rv ? P.length : '');
    if (!force && key === this._k) return; this._k = key;
    this.el.classList.toggle('rvmode', rv);
    if (rv) { this.rv.querySelector('b').textContent = P.length; this.info.textContent = P.length ? 'Caderno de erros' : 'Caderno de erros, tudo refeito'; return; }
    const d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(); let ok = 0, no = 0;
    for (let i = A.length - 1; i >= 0 && A[i][0] >= a; i--) if (T.ansSubj(A[i]).key === cs.key) { if (A[i][1]) ok++; else no++; }
    this.ok.querySelector('b').textContent = ok; this.no.querySelector('b').textContent = no;
    this.info.textContent = cs.name + (ok + no ? ', ' + Math.round((ok / (ok + no)) * 100) + '%' : '');
  },
};
