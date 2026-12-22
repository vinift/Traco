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
    { const c = document.getElementById('noteClock'); if (c) c.title = 'Horário · toque para o cronômetro de estudo'; }
    /* v0.22: o histórico só soma o tempo com o app aberto na tela (fechado, em segundo plano ou com a tela apagada não conta) */
    /* v0.42: o tempo fora da tela (com o cronômetro contando) fica registrado à parte em log.away, para o relatório mostrar o que não contou */
    const away = () => { const t = Date.now(); this.evt('h', t); if (this.st.running) this.boundary(t); if (this.counts() && !this.st.awayAt) this.st.awayAt = t; this.st.segAway = true; this.save(); };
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
    const S = this.log.sessions || (this.log.sessions = []), last = S[S.length - 1]; n = n || null; f = f || null; q = q === 'v' ? 3 : q === 'r' ? 2 : q ? 1 : 0; /* v1.15: 2 = caderno de erros (q: 1, r: 1); v1.16: 3 = revisão (v: 1) */
    if (last && !last.lg && !last.m && Math.abs(last.e - a) < 3000 && last.n === n && (last.f || null) === f && (last.v ? 3 : last.r ? 2 : last.q ? 1 : 0) === q) last.e = Math.max(last.e, b);
    else { const x = { id: uid(), s: a, e: b, n }; if (f) x.f = f; if (q === 1 || q === 2) x.q = 1; /* v1.13: trecho de questões */ if (q === 2) x.r = 1; if (q === 3) x.v = 1; S.push(x); }
    if (S.length > 8000) S.splice(0, S.length - 8000);
  },
  /* sessões + o trecho em andamento (para o relatório e os painéis) */
  allSess() {
    const s = this.st, out = (this.log.sessions || []).slice();
    if (s && this.counts() && s.segStart && !s.segAway) { const t = Date.now(); if (t > s.segStart) out.push({ id: '_live', s: s.segStart, e: t, n: s.segNote || null, f: s.segSubj || undefined, q: s.segQ === true || s.segQ === 'r' ? 1 : undefined, r: s.segQ === 'r' ? 1 : undefined, v: s.segQ === 'v' ? 1 : undefined, live: 1 }); }
    return out;
  },
  sessKey(x) { return x.f ? 'f:' + x.f : x.n || '_'; },
  /* matéria escolhida no cronômetro (null = pela nota aberta) */
  setSubj(v) { const s = this.st; if (s.running) this.boundary(Date.now()); s.subj = v || null; if (!s.running) s.segSubj = s.subj; this.save(); this.renderPanel(); this.paint(); },
  /* v1.13: modo questões — ligado no cronômetro (não pela nota: na mesma nota tem aula e questões). O tempo fica marcado com q: 1
     e, enquanto roda, os botões ✓/✗ (QuizPad) ficam na tela, até em tela cheia. Respostas em log.qa = [[t, 1|0, nota, matéria escolhida]] */
  setQ(v) { const s = this.st; v = v === 'r' || v === 'v' ? v : !!v; /* v1.16: 'v' = revisão */ /* v1.15: 'r' = refazer o caderno de erros */ if (s.q === v) return; if (s.running) this.boundary(Date.now()); s.q = v; if (!s.running) s.segQ = v; this.save(); this.renderPanel(); this.paint(); },
  qOn() { const s = this.st; return !!(s && (s.q === true || s.q === 'r') && this.counts()); },
  answer(ok) {
    if (!this.qOn() || this.st.q === 'r') return; const n = this.curNote(), A = this.log.qa || (this.log.qa = []);
    A.push([Date.now(), ok ? 1 : 0, n ? n.id : null, this.st.subj || null]); if (A.length > 30000) A.splice(0, A.length - 30000);
    this.saveLog(); QuizPad.sync(true); if (this.pop && this.pop.isConnected) this._statT = 0;
    if (!ok && typeof StudyPlan !== 'undefined') StudyPlan.askErr(A[A.length - 1]); /* v1.14: caderno de erros */
  },
  undoAnswer() {
    const A = this.log.qa || [], last = A[A.length - 1]; if (!last || this.dayKey(last[0]) !== this.dayKey(Date.now())) return false;
    A.pop(); if (!last[1] && typeof StudyPlan !== 'undefined') StudyPlan.dropErr(last[0]); this.saveLog(); QuizPad.sync(true); return true;
  },
  /* matéria de uma resposta (como a das sessões: a escolhida no cronômetro ou a da nota) */
  ansSubj(x) { return subjectOfNote(x[3] ? 'f:' + x[3] : x[2] || '_'); },
  autoSubj() { const n = this.curNote(); return n ? subjectOfNote(n.id) : subjectOfNote('_'); },
  curSubj() { const s = this.st; return s.subj ? subjectOfNote('f:' + s.subj) : this.autoSubj(); },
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
  boundary(t) {
    const s = this.st;
    if (this.counts() && s.segStart && !s.segAway) this.addLog(s.segStart, t, s.segNote, s.segTitle, s.segSubj, s.segQ);
    const n = this.curNote(), err = this.inErrBook(n); s.segStart = t; s.segNote = n ? n.id : null; s.segTitle = n ? n.title : ''; s.segSubj = err ? null : s.subj || null; s.segQ = err ? 'r' : s.q || false; this.save(); /* v1.29: dentro do caderno de erros do TEC o tempo conta como caderno de erros, sem matéria */
  },
  /* v0.42: fecha o trecho fora da tela [awayAt, t) — só até o fim do temporizador/fase, se acabou nesse meio-tempo */
  /* v1.42.1: saída curta (até AWAY_OK, ex.: conferir no app do TEC) conta como estudo do trecho em que estava; mais longa vai para log.away */
  AWAY_OK: 15 * 60000,
  closeAway(t) {
    const s = this.st, a = s.awayAt; if (!a) return; s.awayAt = 0;
    let e = t; if (s.running && this.hasTarget()) e = Math.min(t, t + this.remaining(t));
    if (!(e > a)) return;
    if (e - a <= this.AWAY_OK) return this.addLog(a, e, s.segNote, s.segTitle, s.segSubj, s.segQ);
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
      const n = this.curNote();
      if ((n ? n.id : null) !== s.segNote || t - s.segStart > 60000) this.boundary(t);
    }
    this.wake(); this.paint();
  },

  /* ---------- controles ---------- */
  start() {
    const s = this.st, t = Date.now(); if (s.running) return;
    if (this.hasTarget() && this.remaining(t) <= 0) this.resetPhase();
    this.evt('s', t); s.segAway = !!document.hidden; s.segStart = 0; /* v1.13.1: o tempo pausado NÃO vira estudo — antes o boundary daqui gravava [hora da pausa, agora) */ s.running = true; s.runStart = t; this.boundary(t); this.unlockAudio(); this.askNotify(); this.paint(); this.renderPanel();
  },
  pause() {
    const s = this.st, t = Date.now(); if (!s.running) return;
    this.evt('p', t); this.closeAway(t); /* v1.42.1: pausado fora do app (notificação): a saída termina aqui */
    this.boundary(t); s.acc += t - s.runStart; s.running = false; this.save(); this.paint(); this.renderPanel();
  },
  reset() {
    this.pause(); const s = this.st; s.acc = 0; s.cycle = 0; s.phase = 'focus'; s.subj = null; s.segSubj = null; this.resetPhase(); this.save(); this.paint(); this.renderPanel();
  },
  /* v1.84: nova etapa do plano (tela inicial) — o mostrador recomeça do zero; o tempo de antes já foi gravado (boundary) */
  restartView() { const s = this.st; if (s.mode === 'pomodoro') return; s.acc = 0; if (s.running) s.runStart = Date.now(); if (s.mode === 'countdown') s.target = s.cdMin * 60000; this.save(); this.paint(); this.renderPanel(); },
  /* v1.84: bateu a meta de hoje do que está sendo contado (item do plano: matéria + estudo/questões/revisão, ou caderno de erros;
     sem plano: a meta do dia) → o cronômetro fica verde. Conta refeita a cada 15 s. */
  goalHit() {
    const s = this.st, now = Date.now(); if (this._gh && now - this._gh.t < 15000 && this._gh.k === `${s.subj}|${s.q}|${s.running}`) return this._gh.v; let v = false;
    try {
      const P = typeof StudyPlan !== 'undefined' ? StudyPlan : null, it = P && P.dayItems(now), kind = s.q === 'r' ? 'r' : s.q === 'v' ? 'v' : s.q ? 'q' : 'e';
      if (it && kind === 'v') { /* v2.3.12: revisão — meta da revisão da matéria escolhida; sem ela (ou sem matéria), a da revisão geral */
        const d = new Date(now); d.setHours(0, 0, 0, 0); const R = P.stats(d.getTime(), now + 1) || [], sb = this.curSubj(), f = sb && sb.key, c = f && !'_~?'.includes(f[0]) ? R.find((x) => x.key === f) : null, w = R.find((x) => x.key === '_v');
        v = c && c.gv > 0 ? reached(c.v, c.gv) : !!(w && w.ge > 0 && reached(w.e, w.ge)); }
      else if (it) { if (kind === 'r') { const g = it.filter((x) => x.k === 'r').reduce((a, x) => a + x.min, 0) * 60000; v = g > 0 && reached(P.rDone(now), g); }
        else { const sb = this.curSubj(), f = sb && sb.key; if (f && !'_~?'.includes(f[0])) { const g = it.filter((x) => x.f === f && x.k === kind).reduce((a, x) => a + x.min, 0) * 60000; v = g > 0 && reached(P.qDone(now, f, kind), g); } } }
      else if (typeof StudyReport !== 'undefined') { const g = StudyReport.goalMs(now), d = new Date(); d.setHours(0, 0, 0, 0); const tot = [...StudyReport.within(d.getTime(), now + 1)].reduce((a, [x, ms]) => a + (StudyReport.countable(x) ? ms : 0), 0); v = g > 0 && reached(tot, g); }
    } catch (_) { v = false; }
    this._gh = { t: now, k: `${s.subj}|${s.q}|${s.running}`, v }; return v;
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
      el('div', { class: 'tma-box' }, el('div', { class: 'tma-ic' }, '⏰'), el('b', { class: 'tma-h' }, head), el('div', { class: 'tma-msg' }, (late ? `Terminou às ${this.hhmm(endT)} · ` : '') + msg), el('div', { class: 'tma-btns' }, ...btns)));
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
      const n = loud ? 4 : 3, vol = loud ? 0.7 : 0.35;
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

  paint() {
    this.sysSync(); this.armEnd();
    const s = this.st, show = !this.idle(), txt = this.display(), brk = s.mode === 'pomodoro' && s.phase !== 'focus';
    for (const n of [document.getElementById('noteTimer'), document.getElementById('libTimer'), ...document.querySelectorAll('.tm-dyn')]) {
      if (!n) continue; const dyn = n.classList.contains('tm-dyn');
      if (dyn && !show) { if (n._k !== 'idle') { n._k = 'idle'; n.className = 'timer-pill tm-dyn tm-click idle'; n.innerHTML = icon('timer') + '<b>Cronômetro</b>'; n.title = 'Toque para abrir o cronômetro'; } continue; }
      if (dyn) n.classList.remove('idle');
      n.classList.toggle('hidden', !show); if (!show) continue;
      const gh = show && this.goalHit(), key = txt + '|' + s.running + '|' + brk + '|' + s.q + '|' + gh; if (n._k === key) continue; n._k = key; n.classList.toggle('goal', !!gh && !brk);
      const eq = s.running && s.segQ === 'r' ? 'r' : s.q; /* v1.29: no caderno de erros o chip mostra E */
      n.innerHTML = icon('timer') + (eq ? '<i class="tm-qtag">' + (eq === 'r' ? 'E' : eq === 'v' ? 'R' : 'Q') + '</i>' : '') + '<b>' + txt + '</b>'; n.classList.toggle('paused', !s.running); n.classList.toggle('brk', brk); n.classList.toggle('qmode', !!s.q);
      n.title = `${this.phaseName()}${s.running ? '' : ' (pausado)'}${gh ? ' · meta de hoje batida ✓' : ''} · toque para abrir`;
    }
    for (const pp of [document.getElementById('noteTimerPP'), document.getElementById('libTimerPP'), ...document.querySelectorAll('.tm-pp')]) /* v1.39.1: pausar/continuar com um toque; v1.45.1: sempre na nota, embaixo do botão de tela cheia; v2.3.5: também na tela inicial e nos flashcards */
    if (pp) { const always = pp.classList.contains('tm-pp'); if (always && !show) { pp.classList.remove('hidden', 'goal'); if (pp._k !== 'i') { pp._k = 'i'; pp.classList.add('paused'); pp.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2Z" fill="currentColor"/></svg>'; pp.title = 'Iniciar o cronômetro'; } continue; }
      pp.classList.toggle('hidden', !show); pp.classList.toggle('goal', !!(show && this.goalHit())); if (show) this.placePP(); const k = show ? (s.running ? 'r' : 'p') : ''; if (pp._k !== k) { pp._k = k; pp.classList.toggle('paused', !s.running);
      pp.innerHTML = s.running ? '<svg viewBox="0 0 24 24" width="20" height="20"><rect x="6" y="5" width="4.2" height="14" rx="1.3" fill="currentColor"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3" fill="currentColor"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2Z" fill="currentColor"/></svg>';
      pp.title = s.running ? 'Pausar' : 'Continuar'; } }
    const lib = document.getElementById('library'); if (lib) lib.classList.toggle('tm-live', show); if (typeof Today !== 'undefined') Today.tick(); /* v2.29 */
    const ct = document.querySelector('.ch-title'); if (ct) ct.classList.toggle('has-timer', show);
    if (typeof QuizPad !== 'undefined') QuizPad.sync();
    if (this.pop && this.pop.isConnected) { const b = this.pop.querySelector('.tm-big'); if (b) b.textContent = txt; this.paintRing(); const st = this.pop.querySelector('.tm-stats'); if (st && (!this._statT || Date.now() - this._statT > 15000)) { this._statT = Date.now(); st.replaceWith(this.statsEl()); } }
  },

  /* ---------- painel ---------- */
  open(anchor) { this._statSel = null; this._dayOpen = false; /* v1.42.9: abre sempre no dia de hoje */ const box = el('div', { class: 'tm-pop' }); this.pop = box; this.renderPanel(true); openPop(anchor, box, { onClose: () => { if (this.pop === box) this.pop = null; } }); this.pop = box; this.fitPop(); },
  /* mantém o painel dentro da tela (largura e altura) */
  fitPop() {
    const box = this.pop, pop = box && box.closest('.pop'); if (!pop) return;
    const H = innerHeight, W = innerWidth; let r = pop.getBoundingClientRect();
    if (r.bottom > H - 8) { pop.style.top = Math.max(8, H - 8 - r.height) + 'px'; r = pop.getBoundingClientRect(); }
    box.style.maxHeight = Math.max(200, H - r.top - 36) + 'px'; /* 36 = padding do .pop + folga */
    if (r.right > W - 8 || r.left < 8) pop.style.left = clamp(r.left, 8, Math.max(8, W - r.width - 8)) + 'px';
  },
  /* v0.43: painel com anel grande, matéria da sessão e meta do dia */
  renderPanel(force) {
    const box = this.pop; if (!box || (!force && !box.isConnected)) return;
    const s = this.st, P = s.pomo, idle = !s.running && s.acc === 0, brk = s.mode === 'pomodoro' && s.phase !== 'focus';
    const tab = (m, label) => el('button', { class: 'tm-tab' + (s.mode === m ? ' on' : ''), onclick: () => this.setMode(m) }, label);
    const btn = (label, fn, cls = '') => el('button', { class: 'btn ' + cls, onclick: fn }, label);
    const sub = s.mode === 'pomodoro' ? `${this.phaseName()} · ${s.cycle % P.every}/${P.every} focos` : s.mode === 'stopwatch' ? 'anel = meta do dia' : this.phaseName();
    const R = 92, C = 2 * Math.PI * R, ring = el('div', { class: 'tm-ring' + (brk ? ' brk' : '') + (s.running ? ' run' : '') });
    ring.innerHTML = `<svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="${R}" class="tm-rbg"/><circle cx="110" cy="110" r="${R}" class="tm-prog" stroke-dasharray="0 ${C.toFixed(1)}" transform="rotate(-90 110 110)"/></svg>`;
    ring.append(el('div', { class: 'tm-rin' }, el('div', { class: 'tm-big' }, this.display()), el('div', { class: 'tm-sub' }, sub + (!s.running && s.acc > 0 ? ' · pausado' : '')),
      s.mode === 'pomodoro' ? el('div', { class: 'tm-dots' }, ...Array.from({ length: P.every }, (_, i) => el('i', { class: i < s.cycle % P.every ? 'on' : '' }))) : null));
    /* matéria */
    const cs = this.curSubj(), subjBtn = el('button', { class: 'tm-subjbtn' + (this._subjOpen ? ' open' : ''), onclick: () => { this._subjOpen = !this._subjOpen; this.renderPanel(); } },
      el('i', { class: 'sr-dot', style: { background: cs.color } }), el('span', {}, cs.name), el('small', {}, s.subj ? 'escolhida' : 'pela nota aberta'), el('b', {}, '▾'));
    let subjList = null;
    if (this._subjOpen) {
      const pick = (v) => { this._subjOpen = false; this.setSubj(v); };
      const subs = Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), auto = this.autoSubj();
      subjList = el('div', { class: 'tm-subjlist' },
        el('button', { class: 'tm-chip' + (!s.subj ? ' on' : ''), onclick: () => pick(null) }, `Pela nota (${auto.name})`),
        ...subs.map((f) => el('button', { class: 'tm-chip' + (s.subj === f.id ? ' on' : ''), onclick: () => pick(f.id) }, el('i', { class: 'sr-dot', style: { background: f.color || FOLDER_COLORS[0] } }), f.name)),
        el('button', { class: 'tm-chip' + (s.subj === '~' ? ' on' : ''), onclick: () => pick('~') }, 'Sem matéria'),
        subs.length ? null : el('p', { class: 'tm-hint' }, 'Marque pastas como matéria (menu ⋯ da pasta) para escolher aqui.'));
    }
    const ck = cs.key, noSubj = s.q !== 'r' && s.q !== 'v' && (ck === '_' || ck === '~' || ck === '?'); /* v1.15: caderno de erros conta mesmo sem matéria */
    const kids = [
      el('div', { class: 'tm-tabs' }, tab('stopwatch', 'Cronômetro'), tab('countdown', 'Temporizador'), tab('pomodoro', 'Pomodoro')),
      el('div', { class: 'tm-kind' }, el('button', { class: 'tm-kbtn' + (!s.q ? ' on' : ''), onclick: () => this.setQ(false) }, '📖 Estudo'), el('button', { class: 'tm-kbtn q' + (s.q === true ? ' on' : ''), onclick: () => this.setQ(true) }, '✍️ Questões'), el('button', { class: 'tm-kbtn r' + (s.q === 'r' ? ' on' : ''), onclick: () => this.setQ('r') }, '🔁 Erros'), el('button', { class: 'tm-kbtn v' + (s.q === 'v' ? ' on' : ''), onclick: () => this.setQ('v') }, '🔄 Revisão')),
      s.q === 'v' ? el('div', { class: 'tm-hint tm-rvhint' }, el('span', {}, 'Tempo de revisão. Com uma matéria escolhida, conta para a revisão dela no plano; sem matéria (ou o que sobrar), conta para a revisão geral.'), typeof RevPlan !== 'undefined' && s.subj && Store.folders.some((f) => f.id === s.subj) ? el('button', { class: 'btn', onclick: () => { closePop(); RevPlan.open(s.subj); } }, '🧭 O que revisar') : null, typeof RevPlan !== 'undefined' ? el('button', { class: 'btn', onclick: () => { closePop(); RevPlan.recent(); } }, '📅 Ontem e hoje') : null, typeof Coach !== 'undefined' ? el('button', { class: 'btn', onclick: () => { closePop(); Coach.view(); } }, '🤖 Orientação') : null) : null, /* v1.85; v2.0.4: flashcards */
      s.q === 'r' ? el('div', { class: 'tm-hint tm-rvhint' }, el('span', {}, `Refazendo o caderno de erros (${StudyPlan.pending().length} pendentes). Com o cronômetro rodando, o botão 🔁 fica na tela.`), el('button', { class: 'btn', onclick: () => StudyPlan.redoPop() }, 'Abrir a lista')) : s.q ? el('p', { class: 'tm-hint' }, 'Tempo de questões. Enquanto o cronômetro roda, os botões ✓ e ✗ ficam na tela (até em tela cheia): toque a cada questão. Segure e arraste para mudar o lugar.') : null,
      ring, subjBtn, subjList, noSubj ? el('p', { class: 'tm-hint tm-away' }, 'Sem matéria: este tempo não entra no relatório. Escolha uma matéria acima.') : null,
      el('div', { class: 'tm-ctrl' },
        s.running ? btn('Pausar', () => this.pause()) : btn(s.acc > 0 ? 'Continuar' : 'Iniciar', () => this.start(), 'primary'),
        s.mode === 'countdown' && !this.idle() ? btn('+5 min', () => { s.target += 300000; this.save(); this.paint(); this.renderPanel(); }) : null, /* v2.29 */
        !this.idle() ? btn(s.mode === 'pomodoro' ? 'Parar' : 'Zerar', () => this.reset()) : null,
        s.mode === 'pomodoro' && !this.idle() ? btn(s.phase === 'focus' ? 'Pular para a pausa' : 'Pular pausa', () => this.skip()) : null),
    ];
    if (s.mode === 'countdown' && idle) {
      const inp = el('input', { type: 'number', min: 1, max: 600, value: s.cdMin, class: 'tm-num', onchange: () => this.setCountdown(+inp.value || s.cdMin) });
      kids.push(el('div', { class: 'tm-chips' }, ...[5, 10, 15, 25, 30, 45, 60, 90].map((m) => el('button', { class: 'tm-chip' + (s.cdMin === m ? ' on' : ''), onclick: () => this.setCountdown(m) }, m + ' min')), el('label', { class: 'tm-own' }, inp, 'min')));
    }
    if (s.mode === 'pomodoro' && this.idle()) {
      const f = (label, k, unit) => { const i = el('input', { type: 'number', min: 1, value: P[k], class: 'tm-num', onchange: () => { this.setPomo(k, +i.value); this.renderPanel(); } }); return el('label', { class: 'tm-field' }, el('span', {}, label), i, unit); };
      kids.push(el('div', { class: 'tm-pomo' }, f('Foco', 'focus', 'min'), f('Pausa', 'short', 'min'), f('Pausa longa', 'long', 'min'), f('Longa a cada', 'every', 'focos')));
      kids.push(el('p', { class: 'tm-hint' }, 'A pausa começa sozinha quando o foco acaba; o próximo foco espera você tocar em Iniciar. As pausas não entram no tempo de estudo.'));
    }
    const colA = kids.splice(0), colB = [this.statsEl()]; this._statT = Date.now();
    { /* v0.24: avisos pelo sistema */
      const perm = 'Notification' in window ? Notification.permission : 'denied', on = Store.settings.timerNotify !== false;
      const cb = el('input', { type: 'checkbox', checked: on && perm === 'granted', onchange: () => { Store.settings.timerNotify = cb.checked; Store.saveSettings(); if (cb.checked) { if (perm === 'default') this.askNotify(); else if (perm === 'denied') toast('As notificações estão bloqueadas para o Traço nas configurações do Android (Apps → Traço → Notificações)', 4200); } this._sysKey = null; this.sysSync(); this.renderPanel(); } });
      colB.push(el('label', { class: 'tm-sys' }, cb, el('span', {}, 'Avisar pelas notificações do tablet', el('small', {}, perm === 'denied' ? 'bloqueadas no Android — libere em Apps → Traço → Notificações' : 'tempo na tela de bloqueio e alarme ao terminar'))));
    }
    /* v0.43.1: duas colunas (controles | números) e altura limitada à tela — antes a parte de baixo saía da tela */
    /* v2.29: abre só com os controles; meta do dia, plano, gráfico e avisos ficam atrás de "Dia e metas" */
    colA.push(el('button', { class: 'tm-dayb' + (this._dayOpen ? ' open' : ''), onclick: () => { this._dayOpen = !this._dayOpen; this.renderPanel(); } }, 'Dia e metas', iconEl('chevRight')));
    box.classList.toggle('one', !this._dayOpen); box.innerHTML = ''; box.append(el('div', { class: 'tm-colA' }, ...colA.filter(Boolean)), this._dayOpen ? el('div', { class: 'tm-colB' }, ...colB.filter(Boolean)) : ''); this.paintRing(); this.fitPop();
  },
  /* tempo registrado num dia (sessões + trecho em andamento) */
  dayMs(t = Date.now()) { const d = new Date(t); d.setHours(0, 0, 0, 0); const a = d.getTime(), b = a + 86400000; let v = 0; for (const x of this.allSess()) if (StudyReport.countable(x)) v += Math.max(0, Math.min(b, x.e) - Math.max(a, x.s)); return v; },
  ringFrac(t = Date.now()) { const s = this.st; if (this.hasTarget()) return s.target > 0 ? clamp(1 - this.remaining(t) / s.target, 0, 1) : 0; const g = StudyReport.goalMs(t); return g ? clamp(this.dayMs(t) / g, 0, 1) : this.dayMs(t) > 0 ? 1 : 0; },
  paintRing() {
    const b = this.pop, p = b && b.querySelector('.tm-prog'); if (!p) return;
    const C = 2 * Math.PI * 92, f = this.ringFrac(); p.setAttribute('stroke-dasharray', `${(C * f).toFixed(1)} ${C.toFixed(1)}`);
    const g = b.querySelector('.tm-goalbar i'), gt = b.querySelector('.tm-goaltxt'); if (g) { const v = this.dayMs(), goal = StudyReport.goalMs(); g.style.width = (goal ? Math.min(100, (v / goal) * 100) : v > 0 ? 100 : 0) + '%'; if (gt) gt.textContent = goal ? `${this.fmtDur(v)} de ${this.fmtDur(goal)}` : `${this.fmtDur(v)} · descanso`; b.querySelector('.tm-goal').classList.toggle('hit', goal ? reached(v, goal) : v > 0); }
  },
  /* hoje (barra da meta), 7 dias e matérias da semana */
  statsEl() {
    const t = Date.now(), map = StudyReport.dayMap(), goal = StudyReport.goalMs(), today = this.dayMs(t), aw = ((this.log.away || {})[this.dayKey(t)]) || 0;
    const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); days.push({ k: this.dayKey(d.getTime()), d }); }
    const R = StudyReport, gl = R.goalCur(Date.parse('2024-01-03T12:00')), vals = days.map((x) => R.sum(map[x.k])), max = Math.max(...vals, gl, 1), week = vals.reduce((a, b) => a + b, 0);
    /* v1.42.9: as matérias são só do dia escolhido nas barras (padrão: hoje) */
    const selK = days.some((x) => x.k === this._statSel) ? this._statSel : days[6].k, selI = days.findIndex((x) => x.k === selK);
    const subj = new Map(); for (const [id, v] of Object.entries(map[selK] || {})) { const sb = subjectOfNote(id), c = subj.get(sb.key) || { ...sb, v: 0 }; c.v += v; subj.set(sb.key, c); }
    const top = [...subj.values()].sort((a, b) => b.v - a.v);
    const selLab = selI === 6 ? 'Hoje' : selI === 5 ? 'Ontem' : days[selI].d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }).replace(/^./, (c) => c.toUpperCase());
    const pick = (k) => { this._statSel = k; const st = this.pop && this.pop.querySelector('.tm-stats'); if (st) { this._statT = Date.now(); st.replaceWith(this.statsEl()); } };
    const WD = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    const rep = el('button', { class: 'btn primary sr-open', onclick: () => { closePop(); StudyReport.open(); } }, 'Abrir relatório');
    return el('div', { class: 'tm-stats' },
      el('div', { class: 'tm-goal' + ((goal ? reached(today, goal) : today > 0) ? ' hit' : '') }, el('div', { class: 'tm-tot' }, el('span', {}, 'Hoje'), el('b', { class: 'tm-goaltxt' }, goal ? `${this.fmtDur(today)} de ${this.fmtDur(goal)}` : `${this.fmtDur(today)} · descanso`)), el('div', { class: 'tm-goalbar' }, el('i', { style: { width: (goal ? Math.min(100, (today / goal) * 100) : today > 0 ? 100 : 0) + '%' } })),
        /* v0.50: dia de pausa (feriado etc.) — não quebra a sequência */
        el('button', { class: 'tm-pausebtn' + (R.isPause(t) ? ' on' : ''), onclick: () => { const on = R.togglePause(t); toast(on ? 'Hoje é dia de pausa: não quebra a sequência' : 'Dia de pausa removido', 1800); this.renderPanel(); } }, R.isPause(t) ? '⏸ Hoje é dia de pausa · tirar' : '⏸ Marcar hoje como dia de pausa'),
        aw >= 60000 ? el('small', { class: 'tm-away' }, `${this.fmtDur(aw)} hoje com o app fora da tela não contaram`) : null),
      (typeof StudyPlan !== 'undefined' && StudyPlan.dayItems(t) ? StudyPlan.todayEl() : StudyReport.qTodayEl()),
      el('div', { class: 'tm-tot' }, el('span', {}, 'Últimos 7 dias'), el('b', {}, this.fmtDur(week))),
      el('div', { class: 'tm-bars' }, el('div', { class: 'tm-gl', style: { bottom: `calc(14px + (100% - 14px) * ${gl / max})` } }), ...days.map((x, i) => el('button', { class: 'tm-bar' + (i === 6 ? ' today' : '') + (x.k === selK ? ' sel' : '') + (R.dayHit(x.k, vals[i]) === 1 ? ' hit' : ''), title: `${x.d.toLocaleDateString('pt-BR')}: ${this.fmtDur(vals[i])}`, onclick: () => pick(x.k) }, el('i', { style: { height: Math.round((vals[i] / max) * 100) + '%' } }), el('small', {}, WD[x.d.getDay()])))),
      el('div', { class: 'tm-tot tm-daysel' }, el('span', {}, selLab), el('b', {}, this.fmtDur(vals[selI]))),
      top.length ? el('div', { class: 'tm-notes' }, ...top.map((x) => el('div', { class: 'tm-row' }, el('span', { class: 'tm-subj' }, el('i', { class: 'sr-dot', style: { background: x.color } }), x.name), el('b', {}, this.fmtDur(x.v))))) : el('p', { class: 'tm-hint' }, selI === 6 ? 'Nada estudado hoje ainda. Toque numa barra para ver outro dia.' : 'Nada estudado neste dia.'),
      rep);
  },
};

/* ===== v0.24 — cronômetro integrado às notificações do sistema (Android) =====
   • Enquanto roda: notificação fixa e silenciosa ("Foco · termina às 14:32") na cortina e na tela de bloqueio, com Pausar/Abrir.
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
    const key = this.idle() ? '' : `${s.mode}|${s.phase}|${s.running}|${Math.round(endAt / 30000)}|${s.running ? 0 : Math.round(this.elapsed(t) / 1000)}`;
    if (key === this._sysKey) return; this._sysKey = key;
    if (!key) return this.sysClose('traco-timer');
    const name = this.phaseName(), note = s.segTitle ? ' · ' + s.segTitle : '';
    let title, body;
    if (!s.running) { title = `⏸ ${name} pausado`; body = (this.hasTarget() ? `Faltam ${this.fmt(this.remaining(t))}` : `${this.fmt(this.elapsed(t))} até agora`) + note; }
    else if (endAt) { title = `⏱ ${name} · termina às ${this.hhmm(endAt)}`; body = `Começou às ${this.hhmm(t - this.elapsed(t))}` + (s.mode === 'pomodoro' ? ` · 🍅 ${s.cycle % s.pomo.every}/${s.pomo.every}` : '') + note; }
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
   última de hoje. Segurar e arrastar move (lugar em S.qzPos). Mostra os números de hoje da matéria em uso. */
const QuizPad = {
  el: null, _k: '',
  build() {
    const B = (cls, html, title) => { const b = el('button', { class: 'qz-b ' + cls, title }); b.innerHTML = html; return b; };
    this.ok = B('ok', '<span>✓</span><b>0</b>', 'Acertei'); this.no = B('no', '<span>✗</span><b>0</b>', 'Errei'); this.undo = B('undo', '↶', 'Desfazer a última');
    this.rv = B('rv', '<span>🔁</span><b>0</b>', 'Refazer erros'); /* v1.15 */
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
    const T = StudyTimer, on = T.st && T.qOn() && !document.querySelector('.settings-page');
    if (!on) { if (this.el) this.el.classList.add('hidden'); return; }
    if (!this.el) { this.build(); addEventListener('resize', () => this.place()); }
    this.el.classList.remove('hidden');
    const A = T.log.qa || [], cs = T.curSubj(), rv = T.st.q === 'r', P = rv ? StudyPlan.pending() : null, key = A.length + '|' + cs.key + '|' + T.dayKey(Date.now()) + '|' + (rv ? P.length : '');
    if (!force && key === this._k) return; this._k = key;
    this.el.classList.toggle('rvmode', rv);
    if (rv) { this.rv.querySelector('b').textContent = P.length; this.info.textContent = P.length ? 'Caderno de erros' : 'Caderno de erros · tudo refeito ✓'; return; }
    const d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(); let ok = 0, no = 0;
    for (let i = A.length - 1; i >= 0 && A[i][0] >= a; i--) if (T.ansSubj(A[i]).key === cs.key) { if (A[i][1]) ok++; else no++; }
    this.ok.querySelector('b').textContent = ok; this.no.querySelector('b').textContent = no;
    this.info.textContent = cs.name + (ok + no ? ' · ' + Math.round((ok / (ok + no)) * 100) + '%' : '');
  },
};
