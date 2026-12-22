/* v1.40.2: meta cumprida quando o tempo, arredondado ao minuto como aparece na tela, chega na meta (29 min 40 s de 30 min = "30 de 30" → ✓) */
function reached(v, g) { return g > 0 && v >= g - 30000; }
'use strict';
/* ===== v0.43 — Relatório de estudo (página inteira com abas) =====
   Lê as SESSÕES do cronômetro (StudyTimer.allSess(): log.sessions + trecho em andamento). Período: Dia / Semana (seg–dom) / Mês / Ano,
   com ‹ › para andar e "Hoje". Abas: Visão geral (resumo + gráfico empilhado por matéria; tocar numa barra mostra o detalhe e abre o
   dia/mês), Calendário (mapa de calor pela meta), Matérias (rosca + lista; tocar abre as notas), Horários (por hora e dia × hora),
   Sessões (lista editável: matéria, horário, excluir, adicionar) e Notas. Registros antigos (antes da v0.43) não têm horário (lg). */
const RV_SUBJ = { key: '_r', name: 'Caderno de erros', color: '#f59e0b' }; /* v1.15 */
const RW_SUBJ = { key: '_v', name: 'Revisão geral', color: '#0ea5e9' }; /* v1.16: revisão geral (qualquer matéria) */
const StudyReport = {
  unit: 'week', anchor: null, tab: 'geral', sel: null, openSubj: null,
  /* v0.50: meta de segunda a sexta (S.studyGoal, mín. 5) e de sábado (S.studyGoalWE) e domingo (S.studyGoalSun, v0.50.1); vazio = igual; 0 = descanso.
     t = instante (ms) ou chave 'AAAA-MM-DD'; sem t = hoje */
  goalMs(t = Date.now()) {
    const S = Store.settings, d = typeof t === 'string' ? new Date(t + 'T12:00') : new Date(t), k = StudyTimer.dayKey(d.getTime());
    if ((S.pauseDays || []).includes(k)) return 0; /* v0.50: dia de pausa (feriado etc.) = descanso */
    { const it = typeof StudyPlan !== 'undefined' ? StudyPlan.dayItems(k) : null; if (it) return it.reduce((s, x) => s + x.min, 0) * 60000; } /* v1.14: com plano de estudos, a meta do dia é a soma dos itens do dia */
    /* v1.12: mudar a meta vale de amanhã em diante — hoje e os dias anteriores usam a meta guardada em S.goalHist [{until: 'AAAA-MM-DD', g, we, sun}] */
    const h = (S.goalHist || []).find((x) => k <= x.until);
    return this.goalOf(h ? { studyGoal: h.g, studyGoalWE: h.we, studyGoalSun: h.sun } : S, d);
  },
  /* ---------- v1.13: questões ----------
     Tempo de questões = sessões com q: 1 (modo "Questões" do cronômetro); respostas em StudyTimer.log.qa [[t, 1|0, nota, matéria]].
     Meta de questões POR MATÉRIA: S.qGoal = {each: min (para cada matéria estudada no dia), subj: {idDaPasta: min}} (0 = sem meta). */
  qGoalFor(key, t) { if (t != null && typeof StudyPlan !== 'undefined') { const g = StudyPlan.goalFor(key, t, 'q'); if (g != null) return g; } const G = Store.settings.qGoal || {}, v = G.subj && G.subj[key] != null ? G.subj[key] : G.each; return +v > 0 ? +v * 60000 : 0; },
  qStats(a, b) {
    const m = new Map(), get = (sb) => { let c = m.get(sb.key); if (!c) m.set(sb.key, (c = { ...sb, study: 0, q: 0, ok: 0, no: 0 })); return c; };
    for (const [x, v] of this.within(a, b)) { const c = get(this.subj(x)); c.study += v; if (x.q) c.q += v; }
    for (const r of StudyTimer.log.qa || []) if (r[0] >= a && r[0] < b) { const c = get(StudyTimer.ansSubj(r)); if (r[1]) c.ok++; else c.no++; }
    return [...m.values()].filter((c) => c.study > 0 || c.ok + c.no > 0).sort((p, q) => q.study - p.study);
  },
  /* soma das metas de questões dos dias em que a matéria foi estudada (dia a dia) */
  qGoalSum(a, b) {
    const out = {}; if (!(Store.settings.qGoal && (Store.settings.qGoal.each > 0 || Object.values(Store.settings.qGoal.subj || {}).some((v) => v > 0)))) return out;
    /* v1.13.4: por matéria {goal (meta de 1 dia), days (dias estudados com meta), hit (dias em que bateu), multi} — na semana/mês
       mostra "meta em H de D dias" (antes somava as metas dos dias: 2 dias × 30 min = "de 1h", que parecia errado) */
    const multi = b - a > 90000000;
    for (let t = a; t < b; ) { const d = new Date(t); d.setHours(24, 0, 0, 0); const e = Math.min(b, d.getTime());
      for (const c of this.qStats(t, e)) { const g = this.qGoalFor(c.key, t + 43200000); if (!(c.study > 0 && g && this.countableKey(c.key))) continue; const o = out[c.key] || (out[c.key] = { goal: g, days: 0, hit: 0, multi }); o.days++; if (reached(c.q, g)) o.hit++; }
      t = e; }
    return out;
  },
  qNote(p, I) {
    const T = StudyTimer, q = p.q || 0, done = I.multi ? I.hit >= I.days : reached(q, I.goal);
    return el('small', { class: 'rp-qnote' + (done ? ' hit' : '') }, I.multi ? `✍️ ${T.fmtDur(q)} · meta em ${I.hit} de ${I.days} ${I.days === 1 ? 'dia' : 'dias'}` + (done ? ' ✓' : '') : `✍️ ${T.fmtDur(q)} de ${T.fmtDur(I.goal)}` + (done ? ' ✓' : ''));
  },
  countableKey(k) { return k !== '_' && k !== '~' && k !== '?'; },
  pct(c) { const n = c.ok + c.no; return n ? Math.round((c.ok / n) * 100) + '%' : '—'; },
  /* g = meta de 1 dia (número) ou info de qGoalSum ({goal, days, hit, multi}) */
  qRow(c, g) {
    const T = StudyTimer, n = c.ok + c.no, I = typeof g === 'number' ? (g ? { goal: g, days: 1, hit: reached(c.q, g) ? 1 : 0 } : null) : g;
    const done = I ? I.hit >= I.days : false, frac = I ? (I.multi ? I.hit / I.days : Math.min(1, c.q / I.goal)) : 0;
    return el('div', { class: 'rp-qrow' + (done ? ' hit' : '') },
      el('span', { class: 'rp-name' }, el('i', { class: 'sr-dot', style: { background: c.color } }), c.name),
      el('span', { class: 'rp-qtime' }, el('b', {}, T.fmtDur(c.q)), I ? el('small', {}, I.multi ? ` · meta em ${I.hit} de ${I.days} ${I.days === 1 ? 'dia' : 'dias'}` + (done ? ' ✓' : '') : ' de ' + T.fmtDur(I.goal) + (done ? ' ✓' : '')) : null,
        I ? el('span', { class: 'rp-qbar' }, el('i', { style: { width: frac * 100 + '%' } })) : null),
      el('span', { class: 'rp-qans' }, el('b', { class: 'ok' }, '✓ ' + c.ok), el('b', { class: 'no' }, '✗ ' + c.no), el('b', { class: 'pc' }, this.pct(c))),
      el('small', { class: 'rp-qpace' }, n && c.q ? T.fmtDur(c.q / n) + '/questão' : ''));
  },
  /* bloco "Questões hoje" no painel do cronômetro */
  qTodayEl() {
    const T = StudyTimer, d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(), list = this.qStats(a, a + 86400000);
    const rows = list.filter((c) => c.q > 0 || c.ok + c.no > 0 || (c.study > 0 && this.countableKey(c.key) && this.qGoalFor(c.key, a + 43200000)));
    if (!rows.length && !T.st.q) return null;
    return el('div', { class: 'tm-qday' }, el('div', { class: 'tm-tot' }, el('span', {}, '✍️ Questões hoje'), el('b', {}, T.fmtDur(rows.reduce((s, c) => s + c.q, 0)))),
      rows.length ? el('div', { class: 'rp-qlist' }, ...rows.map((c) => this.qRow(c, this.countableKey(c.key) ? this.qGoalFor(c.key, a + 43200000) : 0))) : el('p', { class: 'tm-hint' }, 'Ligue "Questões" e inicie o cronômetro para contar.'));
  },
  /* v1.13.3: meta de questões compacta, na mesma linha das metas de estudo (Visão geral): um valor para cada matéria
     estudada no dia + "Por matéria" abre uma janelinha com um campo por matéria (vazio = igual, 0 = sem meta) */
  qGoalEl(render) {
    const S = Store.settings, G = (S.qGoal = S.qGoal || {}), T = StudyTimer;
    const each = el('input', { type: 'number', min: 0, max: 600, step: 5, value: G.each > 0 ? G.each : '', placeholder: '—', class: 'sr-goalin', onchange: () => { const v = Math.round(+each.value || 0); G.each = v > 0 ? clamp(v, 1, 600) : 0; Store.saveSettings(); render(); } });
    const subs = Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')), nOwn = Object.keys(G.subj || {}).length;
    const btn = el('button', { class: 'btn ghost rp-qsub', onclick: () => {
      const box = el('div', { class: 'rp-qpop' }, el('b', {}, 'Meta de questões por matéria'), el('small', { class: 'tm-hint' }, 'Vazio = igual à geral' + (G.each > 0 ? ` (${G.each} min)` : '') + ' · 0 = sem meta'),
        ...subs.map((f) => { const cur = G.subj && G.subj[f.id] != null ? G.subj[f.id] : ''; const i = el('input', { type: 'number', min: 0, max: 600, step: 5, value: cur, placeholder: 'igual', class: 'sr-goalin', onchange: () => { G.subj = G.subj || {}; const t = i.value.trim(); if (t === '') delete G.subj[f.id]; else G.subj[f.id] = clamp(Math.round(+t || 0), 0, 600); Store.saveSettings(); } });
          return el('label', {}, el('i', { class: 'sr-dot', style: { background: f.color || FOLDER_COLORS[0] } }), el('span', {}, f.name), i, 'min'); }),
        subs.length ? null : el('p', { class: 'tm-hint' }, 'Marque pastas como matéria para definir aqui.'));
      openPop(btn, box, { onClose: () => render() });
    } }, nOwn ? `Por matéria (${nOwn}) ▾` : 'Por matéria ▾');
    return el('div', { class: 'rp-qgoalrow' }, el('label', {}, '✍️ Meta de questões', each, 'min para cada matéria estudada no dia'), btn);
  },
  /* aba Questões do relatório */
  viewQuest(r, render) {
    const T = StudyTimer, S = Store.settings, G = (S.qGoal = S.qGoal || {}), list = this.qStats(r.a, r.b), goals = this.unit === 'year' ? {} : this.qGoalSum(r.a, r.b);
    const tq = list.reduce((s, c) => s + c.q, 0), ok = list.reduce((s, c) => s + c.ok, 0), no = list.reduce((s, c) => s + c.no, 0), n = ok + no;
    const tile = (lab, val, sub) => el('div', { class: 'rp-tile' }, el('small', {}, lab), el('b', {}, val), sub ? el('span', {}, sub) : null);
    const tiles = el('div', { class: 'rp-tiles' }, tile('Tempo de questões', T.fmtDur(tq)), tile('Questões', String(n), n ? `✓ ${ok} · ✗ ${no}` : ''), tile('Acertos', n ? Math.round((ok / n) * 100) + '%' : '—'), tile('Tempo por questão', n && tq ? T.fmtDur(tq / n) : '—'));
    const rows = list.filter((c) => c.q > 0 || c.ok + c.no > 0 || goals[c.key]);
    const table = el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Por matéria', el('span', { class: 'rp-hs' }, this.unit === 'day' ? 'meta = para cada matéria estudada no dia' : this.unit === 'year' ? '' : 'meta = dias em que bateu a meta de questões / dias em que estudou a matéria')),
      rows.length ? el('div', { class: 'rp-qlist' }, ...rows.map((c) => this.qRow(c, goals[c.key] || 0))) : el('p', { class: 'tm-hint' }, 'Sem questões neste período. No cronômetro, toque em "✍️ Questões" e inicie: os botões ✓ e ✗ aparecem na tela.'));
    return el('div', { class: 'rp-quest' }, tiles, table, this.assCard(r.a, r.b), typeof StudyPlan !== 'undefined' ? StudyPlan.errCard(r.a, r.b, render) : null);
  },
  /* v1.84: aba Revisão — questões dos cadernos (TEC/Estratégia) que você errou ou respondeu com dúvida, pela revisão espaçada
     (Tec.rev; v2.28.0: errou 3 dias, dúvida 7, acertou sai). Agrupadas por matéria e assunto (onde mais erro primeiro); tocar numa questão abre a nota nela. */
  /* v2.0.4: flashcards como opção de revisão (pedido): faixa no topo da aba Revisão */
  fcBanner() {
    if (typeof Cards === 'undefined' || !Cards.D || !Cards.D.list.length) return null; const t = Cards.todo(null), n = t.rev.length + t.nw.length;
    const by = new Map(); for (const c of Cards.D.list) if (!c.sus) { const k = c.sb || '~'; by.set(k, (by.get(k) || 0) + 1); }
    return el('div', { class: 'rp-fcb' }, el('div', {}, el('b', {}, `🃏 Flashcards: ${n ? n + ' para hoje' : 'tudo em dia'}`), el('small', {}, 'Revisar com flashcards liga o cronômetro em revisão.')),
      el('div', { class: 'rp-fcbs' }, ...[...by.keys()].filter((k) => k !== '~').map((k) => { const sb = subjectOfNote('f:' + k); return el('button', { class: 'btn', onclick: () => { Cards.study(k, { rev: true }); } }, el('i', { class: 'sr-dot', style: { background: sb.color } }), ' ', sb.name); }),
        el('button', { class: 'btn primary', onclick: () => { Cards.study(null, { rev: true }); } }, 'Todas'),
        typeof RevPlan !== 'undefined' ? el('button', { class: 'btn', onclick: () => { RevPlan.recent(); } }, '📅 Ontem e hoje') : null));
  },
  viewRev(r, render) { const v = this.viewRev0(r, render), b = null; /* v2.17: faixa de flashcards saiu (fica no painel inicial) */ if (v && typeof Coach !== 'undefined') v.prepend(el('div', { class: 'rp-fcb co-bar' }, el('div', {}, el('b', {}, '🤖 Orientação da IA'), el('small', {}, 'A IA olha seus erros, acertos, flashcards e notas e diz o que revisar primeiro.')), el('div', { class: 'rp-fcbs' }, Coach.button('btn primary')))); return v; },
  viewRev0(r, render) {
    if (typeof Tec === 'undefined') return el('p', { class: 'tm-hint' }, 'Indisponível.');
    const T = StudyTimer, now = Date.now(), tm = new Date(); tm.setHours(24, 0, 0, 0); const R = [...Tec.rev().values()], act = R.filter((x) => !x.out), today = act.filter((x) => x.due <= now), tom = act.filter((x) => x.due > now && x.due <= tm.getTime());
    const tile = (lab, val, sub, cls = '') => el('div', { class: 'rp-tile ' + cls, onclick: cls === 'rv-dtile' ? () => { this._rvF = 'duv'; render(); } : null }, el('small', {}, lab), el('b', {}, val), sub ? el('span', {}, sub) : null);
    const tiles = el('div', { class: 'rp-tiles' }, (() => { const q = Math.min(today.length, Tec.errQuota()); return tile('Para refazer hoje', String(q), today.length > q ? 'o que cabe no seu tempo de erros' : tom.length ? `+${tom.length} amanhã` : 'nenhuma amanhã', q ? 'down' : 'up'); })(), tile('Erradas', String(act.filter((x) => x.st === 'err').length), 'última vez que errou'), tile('Com dúvida', String(act.filter((x) => x.st === 'duv').length), 'toque para ver as questões', 'rv-dtile'), tile('Resolvidas', String(R.filter((x) => x.out).length), 'acertou depois do erro', 'up'));
    const bank = el('div', { class: 'rp-goalrow' }, el('button', { class: 'btn primary', onclick: () => { const pg = this._page; Tec.bankCreate(); } }, '📕 Abrir o caderno de erros'), el('small', {}, 'Errou → volta em 3 dias · acertou com dúvida → em 7 · acertou → sai de vez. Cada dia vem só o que cabe no seu tempo de erros, as mais antigas primeiro.'));
    if (!R.length) return el('div', { class: 'rp-quest' }, tiles, el('div', { class: 'rp-card' }, el('p', { class: 'tm-hint' }, 'Nada para revisar ainda. Responda questões nos cadernos (TEC ou Estratégia): as que você errar ou marcar dúvida aparecem aqui.')));
    const fd = (t) => { const d = Math.round((StudyReport.dayStart(t) - StudyReport.dayStart(now)) / 864e5); return d <= 0 ? 'para hoje' : d === 1 ? 'amanhã' : `em ${d} dias`; };
    const leave = () => {}; /* v2.5.2: a tela fica guardada (App._held) */
    const qRow = (x) => el('button', { class: 'rv-q', onclick: () => { leave(); Tec.openQ(x.note, x.id).then(() => typeof RevPlan !== 'undefined' && RevPlan.backPill()); } },
      el('span', { class: 'rv-st ' + x.st }, x.st === 'err' ? '✗' : '?'), el('span', { class: 'rv-qt' }, el('b', {}, `Questão ${x.num || ''}`), el('small', {}, `${x.nE ? `errou ${x.nE}×` : ''}${x.nE && x.nD ? ' · ' : ''}${x.nD ? `dúvida ${x.nD}×` : ''} · ${(Store.heads[x.note] && Store.heads[x.note].title) || 'nota apagada'}`)),
      el('span', { class: 'rv-due' + (x.due <= now ? ' now' : '') }, x.out ? 'resolvida ✓' : fd(x.due)));
    /* v1.85: por matéria, os assuntos juntados em TEMAS pelo material (RevPlan): páginas para reler + questões para refazer */
    /* v1.86: filtro Todas / Erradas / Dúvidas — nas dúvidas, cada questão aparece com o recorte dela */
    const f = this._rvF || 'all', sel = f === 'all' ? act : act.filter((x) => x.st === f), seg = RevPlan.filtSeg(f, act, (v) => { this._rvF = v; render(); });
    if (!RevPlan.qiReady()) RevPlan.loadQ().then((ch) => ch && render()).catch(() => {});
    if (f === 'duv') return el('div', { class: 'rp-quest' }, tiles, bank, seg, ...RevPlan.doubts(sel, { leave, render }));
    const by = new Map(); for (const x of sel) { const k = x.subj.key; let g = by.get(k); if (!g) by.set(k, (g = { sb: x.subj, L: [] })); g.L.push(x); }
    this._rvOpen = this._rvOpen || new Set();
    const G = [...by.values()].sort((a, b) => b.L.length - a.L.length), cards = G.map((g) => RevPlan.card(g.sb, g.L, { qRow, leave, render, open: this._rvOpen, plan: true }));
    /* v1.89.3: resumo por matéria no alto (toque → desce até a matéria) */
    const ov = G.length > 1 ? el('div', { class: 'rv-subjs' }, ...G.map((g) => { const d = g.L.filter((x) => x.due <= now).length, e = g.L.filter((x) => x.st === 'err').length;
      return el('button', { class: 'rv-sb', onclick: () => { const c = document.querySelector(`.rt-card[data-sk="${CSS.escape(g.sb.key)}"]`); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); } },
        el('span', { class: 'rv-sbn' }, el('i', { class: 'sr-dot', style: { background: g.sb.color } }), g.sb.name),
        el('b', { class: d ? 'now' : 'ok' }, d ? `${d} para hoje` : 'em dia'), el('small', {}, `${g.L.length} em revisão · ${e} ${e === 1 ? 'errada' : 'erradas'} · ${g.L.length - e} ${g.L.length - e === 1 ? 'dúvida' : 'dúvidas'}`)); })) : null;
    return el('div', { class: 'rp-quest' }, tiles, bank, seg, ov, el('div', { class: 'rp-h rv-top' }, 'Onde mais erro', el('span', { class: 'rp-hs' }, 'por tema · toque num tema para ver onde está no seu caderno e o que refazer')), ...cards);
  },
  /* v1.21: acertos por assunto (respostas dos cadernos do TEC guardam o assunto em qa[4] e a dúvida em qa[5]) — piores primeiro */
  assCard(a, b) {
    const by = new Map(); for (const x of StudyTimer.log.qa || []) { if (x[0] < a || x[0] >= b || !x[4]) continue; const sb = StudyTimer.ansSubj(x), k = sb.key + '|' + x[4], o = by.get(k) || { sb, ass: x[4], ok: 0, n: 0, d: 0 }; o.n++; if (x[1]) o.ok++; if (x[5]) o.d++; by.set(k, o); }
    if (!by.size) return null;
    const sm = (o) => (o.ok + 3) / (o.n + 4), L = [...by.values()].sort((p, q) => sm(p) - sm(q) || q.n - p.n).slice(0, 40); /* v1.89.4: poucas questões não vão para o topo */
    return el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Por assunto', el('span', { class: 'rp-hs' }, 'cadernos do TEC · piores primeiro')),
      el('div', { class: 'tec-ass' }, ...L.map((o) => { const p = o.ok / o.n; return el('div', { class: 'tec-arow' }, el('i', { class: 'sr-dot', style: { background: o.sb.color } }), el('span', {}, o.ass, el('small', {}, ` ${o.sb.name}${o.d ? ` · ${o.d} com dúvida` : ''}`)), el('b', { class: o.n < 5 ? '' : p < 0.6 ? 'bad' : p >= 0.8 ? 'good' : '' }, o.n < 5 ? `${o.ok}/${o.n}` : `${o.ok}/${o.n} · ${Math.round(p * 100)}%`)); })));
  },
  /* v1.13.2: tom mais escuro da matéria para o tempo de questões */
  kindTag(q, r, v) { return el('span', { class: 'rp-kind' + (v ? ' v' : r ? ' r' : q ? ' q' : '') }, v ? '🔄 Revisão' : r ? '🔁 Erros' : q ? '✍️ Questões' : '📖 Estudo'); },
  qColor(c) { if (c === RV_SUBJ.color) return c; /* v2.3.12: caderno de erros fica laranja (não marrom) */ return `color-mix(in srgb, ${c} 58%, #000)`; },
  /* v1.12: total da barra (soma das matérias) — dentro do topo da barra se couber, senão logo acima */
  shortDur(ms) { const m = Math.round(ms / 60000); if (m < 1) return ms > 0 ? '<1m' : ''; const h = Math.floor(m / 60); return h ? h + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + 'm'; },
  totLabel(v, max, dense) {
    if (!v) return null; const p = (v / max) * 100, inside = p >= (dense ? 30 : 16);
    return el('span', { class: 'rp-tot' + (inside ? ' in' : '') + (dense ? ' dn' : ''), style: { bottom: inside ? `calc(${p}% - ${dense ? 30 : 17}px)` : `calc(${p}% + 2px)` } }, this.shortDur(v));
  },
  /* meta atual (sem histórico nem pausa) — para a linha de referência dos gráficos */
  goalCur(t) { const d = typeof t === 'string' ? new Date(t + 'T12:00') : new Date(t); return this.goalOf(Store.settings, d); },
  goalOf(S, d) {
    const wd = Math.max(5, +S.studyGoal || 60) * 60000;
    /* v0.50.1: sábado (S.studyGoalWE) e domingo (S.studyGoalSun) separados; domingo nunca definido (undefined) segue o sábado (como na v0.50.0) */
    const g = d.getDay() === 6 ? S.studyGoalWE : d.getDay() === 0 ? (S.studyGoalSun === undefined ? S.studyGoalWE : S.studyGoalSun) : null;
    if (g != null && g !== '') return Math.max(0, +g) * 60000;
    return wd;
  },
  /* chamado ANTES de mudar uma meta: guarda a meta atual como a que vale até HOJE (a nova começa amanhã; várias mudanças no mesmo dia guardam só a 1ª) */
  keepGoal() {
    /* v1.12.1: S.goalFrom 'tomorrow' (padrão: hoje continua com a meta antiga) | 'today' (a meta nova já vale hoje) */
    const S = Store.settings, T = StudyTimer, today = T.dayKey(Date.now()), y = new Date(); y.setHours(12, 0, 0, 0); y.setDate(y.getDate() - 1);
    const until = S.goalFrom === 'today' ? T.dayKey(y.getTime()) : today;
    const H = (S.goalHist = S.goalHist || []), last = H[H.length - 1];
    if (last && last.until >= until) {
      /* registro feito hoje no modo "amanhã" e agora "hoje": o registro passa a valer só até ontem (some se já houver um até ontem) */
      if (last.until > until) { const prev = H[H.length - 2]; if (prev && prev.until >= until) H.pop(); else last.until = until; }
      return;
    }
    H.push({ until, g: S.studyGoal, we: S.studyGoalWE, sun: S.studyGoalSun }); if (H.length > 200) H.splice(0, H.length - 200);
  },
  /* 1 = bateu a meta (ou estudou num dia de descanso), 0 = descanso sem estudo (não quebra nem conta), −1 = não bateu */
  dayHit(k, v) { const g = this.goalMs(k); return g === 0 ? (v > 0 ? 1 : 0) : reached(v, g) ? 1 : -1; },
  sum(d) { let v = 0; for (const x in d || {}) v += d[x]; return v; },
  /* dia → { chave: ms } (chave = nota, 'f:<pasta>' se a matéria foi escolhida, '_' fora das notas) — usado também pela tela inicial */
  /* v0.43.1: só o tempo de MATÉRIAS entra no relatório (fora das notas, sem matéria e notas apagadas ficam de fora) */
  countable(x) { const k = this.subj(x).key; /* v1.15: caderno de erros sem matéria tem a chave '_r' (conta) */ return k !== '_' && k !== '~' && k !== '?'; },
  dayMap() {
    const T = StudyTimer, out = {};
    for (const x of T.allSess()) if (this.countable(x)) this.split(x, x.s, x.e, (a, b) => { const k = T.dayKey(a), d = out[k] || (out[k] = {}), sk = this.subj(x).key, key = sk === '_r' || sk === '_v' ? sk : T.sessKey(x); d[key] = (d[key] || 0) + (b - a); });
    return out;
  },
  /* corta [a, b) na meia-noite */
  split(x, a, b, fn) { while (a < b) { const d = new Date(a); d.setHours(24, 0, 0, 0); const e = Math.min(b, d.getTime()); fn(a, e); a = e; } },
  subj(x) { if (x.r && x.n && x.n === (Store.settings && Store.settings.tecErrNote)) return RV_SUBJ; /* v1.29: tempo no caderno de erros do TEC = geral, mesmo numa pasta de matéria */ const s = subjectOfNote(StudyTimer.sessKey(x)); return (x.r || x.v) && (s.key === '_' || s.key === '~' || s.key === '?') ? (x.r ? RV_SUBJ : RW_SUBJ) : s; },
  dayStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); },
  addDays(t, n) { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); },
  /* período atual */
  range(unit = this.unit, anchor = this.anchor) {
    const d = new Date(anchor); d.setHours(0, 0, 0, 0); let a, b, label;
    const M = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const dm = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
    if (unit === 'day') { a = d.getTime(); b = this.addDays(a, 1); label = d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }); }
    else if (unit === 'week') { const wd = (d.getDay() + 6) % 7; a = this.addDays(d.getTime(), -wd); b = this.addDays(a, 7); label = `${dm(a)} – ${dm(b - 1)}`; }
    else if (unit === 'month') { a = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); b = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); label = `${M[d.getMonth()]} de ${d.getFullYear()}`; }
    else { a = new Date(d.getFullYear(), 0, 1).getTime(); b = new Date(d.getFullYear() + 1, 0, 1).getTime(); label = String(d.getFullYear()); }
    return { a, b, label: label.charAt(0).toUpperCase() + label.slice(1) };
  },
  shift(n) { const d = new Date(this.anchor); if (this.unit === 'day') d.setDate(d.getDate() + n); else if (this.unit === 'week') d.setDate(d.getDate() + 7 * n); else if (this.unit === 'month') d.setMonth(d.getMonth() + n, 1); else d.setFullYear(d.getFullYear() + n); this.anchor = d.getTime(); this.sel = null; },
  /* colunas do gráfico do período */
  buckets(r) {
    const out = [], WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    if (this.unit === 'day') for (let h = 0; h < 24; h++) { const a = r.a + h * 3600000; out.push({ a, b: a + 3600000, lab: h % 3 === 0 ? h + 'h' : '', tip: `${h}h–${h + 1}h` }); }
    else if (this.unit === 'year') for (let m = 0; m < 12; m++) { const a = new Date(new Date(r.a).getFullYear(), m, 1).getTime(), b = new Date(new Date(r.a).getFullYear(), m + 1, 1).getTime(); out.push({ a, b, lab: new Date(a).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), tip: new Date(a).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), drill: ['month', a] }); }
    else for (let t = r.a; t < r.b; t = this.addDays(t, 1)) { const d = new Date(t); out.push({ a: t, b: this.addDays(t, 1), lab: this.unit === 'week' ? WD[d.getDay()] + ' ' + d.getDate() : d.getDate() === 1 || d.getDate() % 5 === 0 ? String(d.getDate()) : '', tip: d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }), drill: ['day', t], day: 1 }); }
    return out;
  },
  /* v1.10: sessões "abrangentes" — trechos seguidos da mesma matéria com pausa de até S.sessGap min (padrão 10) viram um bloco.
     Bloco = {parts, s, e, study (soma dos trechos), pause (soma das pausas), key}. Registros antigos sem horário ficam sozinhos. */
  gapMs() { const g = Store.settings.sessGap; return (g == null ? 10 : +g) * 60000; },
  blocks(xs) {
    const gap = this.gapMs(), out = []; let b = null, pend = [];
    const keyOf = (x) => this.subj(x).key + (this.countable(x) ? '' : '#off') + (x.v ? '#v' : x.r ? '#r' : x.q ? '#q' : ''); /* v1.13.2: questões e estudo em sessões separadas */
    const start = (x) => { b = { parts: [x], s: x.s, e: x.e, study: this.countable(x) ? x.e - x.s : 0, pause: 0, key: keyOf(x), off: !this.countable(x), lg: !!x.lg, live: !!x.live }; out.push(b); };
    const join = (x) => { b.parts.push(x); b.pause += Math.max(0, x.s - b.e); b.e = Math.max(b.e, x.e); if (this.countable(x)) b.study += x.e - x.s; if (x.live) b.live = 1; };
    const plain = (x) => { if (b && !x.lg && !b.lg && keyOf(x) === b.key && x.s - b.e <= gap && x.s >= b.e - 1000) join(x); else start(x); };
    const flush = () => { const P = pend; pend = []; for (const x of P) plain(x); };
    for (const x of xs.slice().sort((p, q) => p.s - q.s)) {
      /* v1.10.1: trecho que não conta (fora das notas / sem matéria) logo depois de uma sessão fica "em espera"; se a mesma matéria volta
         dentro do limite de pausa (contado desde o fim da sessão), ele vira pausa dela em vez de partir a sessão */
      if (b && !b.off && !b.lg && !x.lg && !this.countable(x) && x.s - b.e <= gap) { pend.push(x); continue; }
      if (pend.length && b && !x.lg && keyOf(x) === b.key && x.s - b.e <= gap) {
        for (const q of pend) { b.parts.push(q); b.pause += Math.max(0, q.s - b.e) + (q.e - q.s); b.e = Math.max(b.e, q.e); if (q.live) b.live = 1; }
        pend = []; join(x); continue;
      }
      if (pend.length) flush();
      plain(x);
    }
    flush();
    return out;
  },
  /* sessões que tocam [a, b) com o tempo cortado */
  within(a, b, all) { const out = []; for (const x of StudyTimer.allSess()) { if (!all && !this.countable(x)) continue; const v = Math.min(b, x.e) - Math.max(a, x.s); if (v > 0) out.push([x, v]); } return out; },
  bySubj(list) { const m = new Map(); for (const [x, v] of list) { const s = this.subj(x), c = m.get(s.key) || { ...s, v: 0, n: 0, q: 0 }; c.v += v; c.n++; if (x.q) c.q += v; m.set(s.key, c); } return [...m.values()].sort((p, q) => q.v - p.v); },
  /* sequência atual e melhor (dias seguidos na meta) */
  streaks(map) { /* v0.50: meta por dia (dias úteis/fim de semana); dia de descanso sem estudo não quebra; hoje só conta se já bateu */
    const T = StudyTimer, t0 = this.dayStart(Date.now()), key = (i) => T.dayKey(this.addDays(t0, -i) + 43200000); let cur = 0;
    const hitS = (k) => (this.isPause(k) ? 0 : this.dayHit(k, this.sum(map[k]))); /* v1.29.2: dia de pausa é neutro — não quebra e não soma, mesmo com estudo */
    for (let i = 0; i < 800; i++) { const k = key(i), h = hitS(k); if (h === 1) cur++; else if (h === -1) { if (i === 0) continue; break; } }
    const keys = Object.keys(map).sort(); let best = 0, run = 0;
    if (keys.length) { const first = new Date(keys[0] + 'T12:00').getTime(); for (let t = first; t <= t0 + 43200000; t = this.addDays(t, 1)) { const k = T.dayKey(t), h = hitS(k); if (h === 1) { run++; best = Math.max(best, run); } else if (h === -1 && k !== T.dayKey(Date.now())) run = 0; } }
    return { cur, best: Math.max(best, cur) };
  },

  open(opt = {}) {
    try { if (typeof StudyPlan !== 'undefined') StudyPlan.freezePast(); } catch (_) {}
    if (this._page && this._page.isConnected) this._page.remove();
    this.anchor = opt.anchor || Date.now(); if (opt.unit) this.unit = opt.unit; if (opt.tab) this.tab = opt.tab; this.sel = null; this.openSubj = null;
    const T = StudyTimer, body = el('div', { class: 'rp-body' }), close = () => { clearInterval(this._iv); page.remove(); this._page = null; };
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: close }); back.innerHTML = icon('arrowLeft');
    const units = el('div', { class: 'xp-tabs rp-units' }), nav = el('div', { class: 'rp-nav' }), tabs = el('div', { class: 'rp-tabs' });
    const reload = el('button', { class: 'btn rp-reload', title: 'Recarregar informações', onclick: async () => {
      reload.classList.add('spin');
      try { if (T.st && T.st.running) T.boundary(Date.now()); await new Promise((r) => setTimeout(r, 120)); const l = await DB.get('meta', 'studyLog'); if (l && l.days) { T.log = l; T.migrate(); } } catch (e) { console.warn('relatório', e); }
      render(); reload.classList.remove('spin'); toast('Relatório atualizado', 1500);
    } }, iconEl('refresh'), el('span', {}, 'Recarregar'));
    const page = el('div', { class: 'settings-page rp-page' }, el('header', { class: 'sp-head rp-head' }, back, el('h1', {}, 'Relatório de estudo'), units, nav, reload, T.widget(true)), tabs, body);
    const TABS = [['geral', 'Visão geral'], ['cal', 'Calendário'], ['subj', 'Matérias'], ['quest', 'Questões'], ['rev', 'Revisão'], ['hours', 'Horários'], ['sess', 'Sessões'], ['notes', 'Notas']];
    const render = () => {
      const r = this.range();
      units.innerHTML = ''; for (const [k, n] of [['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês'], ['year', 'Ano']]) units.append(el('button', { class: 'xp-tab' + (this.unit === k ? ' on' : ''), onclick: () => { this.unit = k; this.sel = null; render(); } }, n));
      const isNow = Date.now() >= r.a && Date.now() < r.b;
      nav.innerHTML = ''; nav.append(...[el('button', { class: 'btn ghost rp-arrow', title: 'Anterior', onclick: () => { this.shift(-1); render(); } }, '‹'), el('b', { class: 'rp-label' }, r.label), el('button', { class: 'btn ghost rp-arrow', title: 'Próximo', disabled: isNow || r.a > Date.now(), onclick: () => { this.shift(1); render(); } }, '›'),
        isNow ? null : el('button', { class: 'btn ghost rp-today', onclick: () => { this.anchor = Date.now(); this.sel = null; render(); } }, 'Hoje')].filter(Boolean));
      tabs.innerHTML = ''; for (const [k, n] of TABS) tabs.append(el('button', { class: 'rp-tab' + (this.tab === k ? ' on' : ''), onclick: () => { this.tab = k; render(); } }, n));
      body.innerHTML = '';
      const fn = { geral: 'viewGeral', cal: 'viewCal', subj: 'viewSubj', quest: 'viewQuest', rev: 'viewRev', hours: 'viewHours', sess: 'viewSess', notes: 'viewNotes' }[this.tab] || 'viewGeral';
      try { body.append(this[fn](r, render, close)); } catch (e) { console.error(e); body.append(el('p', { class: 'tm-hint' }, 'Erro ao montar esta aba: ' + e.message)); }
    };
    this._render = render; render();
    this._iv = setInterval(() => { if (!page.isConnected) return clearInterval(this._iv); if (T.st && T.st.running && !document.hidden && this.tab !== 'sess') render(); }, 60000); /* com o cronômetro rodando, atualiza sozinho a cada minuto */
    document.body.append(page); this._page = page;
  },
  go(unit, anchor, tab) { this.unit = unit; this.anchor = anchor; this.sel = null; if (tab) this.tab = tab; this._render && this._render(); },

  /* ---------- Visão geral ---------- */
  viewGeral(r, render) {
    const T = StudyTimer, goal = this.goalMs(this.unit === 'day' ? r.a + 43200000 : Date.now()), now = Date.now(), list = this.within(r.a, r.b), total = list.reduce((a, [, v]) => a + v, 0);
    const map = this.dayMap(), days = []; for (let t = r.a; t < r.b && t <= now; t = this.addDays(t, 1)) days.push(T.dayKey(t + 43200000));
    const dv = days.map((k) => this.sum(map[k])), studied = dv.filter((v) => v > 0).length, hs = days.map((k, i) => this.dayHit(k, dv[i])), hit = hs.filter((h) => h === 1).length, nGoal = hs.filter((h) => h !== 0).length;
    const nSess = list.filter(([x]) => !x.lg).length, real = list.filter(([x]) => !x.lg).reduce((a, [, v]) => a + v, 0);
    const prev = (() => { const d = new Date(r.a); if (this.unit === 'day') d.setDate(d.getDate() - 1); else if (this.unit === 'week') d.setDate(d.getDate() - 7); else if (this.unit === 'month') d.setMonth(d.getMonth() - 1); else d.setFullYear(d.getFullYear() - 1); const p = this.range(this.unit, d.getTime()), cut = Math.min(p.b, p.a + (Math.min(now, r.b) - r.a)); return this.within(p.a, cut).reduce((a, [, v]) => a + v, 0); })();
    const cmp = prev > 0 ? Math.round(((total - prev) / prev) * 100) : null;
    const aw = (T.log.away || {}), awTot = days.reduce((a, k) => a + (aw[k] || 0), 0), st = this.streaks(map);
    const tile = (lab, val, sub, cls = '') => el('div', { class: 'rp-tile ' + cls }, el('small', {}, lab), el('b', {}, val), sub ? el('span', {}, sub) : null);
    const tiles = el('div', { class: 'rp-tiles' },
      tile('Total', T.fmtDur(total), cmp == null ? (studied ? `em ${studied} ${studied === 1 ? 'dia' : 'dias'}` : 'nada ainda') : `${cmp >= 0 ? '▲' : '▼'} ${Math.abs(cmp)}% vs. período anterior`, cmp == null ? '' : cmp >= 0 ? 'up' : 'down'),
      this.unit === 'day' ? (goal ? tile('Meta do dia', `${Math.min(999, Math.round((total / goal) * 100))}%`, `${T.fmtDur(total)} de ${T.fmtDur(goal)}`, reached(total, goal) ? 'up' : '') : tile('Meta do dia', 'Descanso', total ? `${T.fmtDur(total)} estudados (conta na sequência)` : 'não quebra a sequência', total ? 'up' : '')) : tile('Média por dia', T.fmtDur(days.length ? total / days.length : 0), studied ? `${T.fmtDur(total / Math.max(1, studied))} nos dias estudados` : ''),
      this.unit === 'day' ? tile('Sessões', String(nSess), nSess ? `média ${T.fmtDur(real / nSess)}` : '') : tile('Dias na meta', `${hit} de ${nGoal}`, (typeof StudyPlan !== 'undefined' && StudyPlan.week(r.a + 43200000)) ? 'meta pelo plano' : this.goalTxt()),
      tile('Sequência', `${st.cur} ${st.cur === 1 ? 'dia' : 'dias'}`, `melhor: ${st.best} ${st.best === 1 ? 'dia' : 'dias'}`),
      awTot >= 60000 ? tile('Não contado', T.fmtDur(awTot), 'app fora da tela', 'down') : this.unit === 'day' ? null : tile('Sessões', String(nSess), nSess ? `média ${T.fmtDur(real / nSess)}` : ''));
    /* gráfico empilhado por matéria */
    const B = this.buckets(r); for (const b of B) { b.list = list.filter(([x]) => x.e > b.a && x.s < b.b).map(([x]) => [x, Math.min(b.b, x.e) - Math.max(b.a, x.s)]); b.v = b.list.reduce((a, [, v]) => a + v, 0); b.parts = this.bySubj(b.list); }
    for (const b of B) if (b.day) b.g = this.goalMs(b.a + 43200000); const planOn = typeof StudyPlan !== 'undefined' && !!StudyPlan.week(r.a + 43200000), gl = B[0].day && !planOn ? this.goalCur(Date.parse('2024-01-03T12:00')) : 0, max = Math.max(...B.map((b) => b.v), ...B.map((b) => (b.g || 0) * 1.1), gl * 1.1, this.unit === 'day' ? 3600000 : 1); /* linha tracejada = meta de seg–sex; fim de semana com meta própria ganha um tracinho na coluna */
    const detail = el('div', { class: 'rp-detail' });
    const showB = (b, i) => {
      this.sel = i; detail.innerHTML = '';
      detail.append(el('div', { class: 'rp-dhead' }, el('b', {}, `${b.tip}: ${T.fmtDur(b.v)}${b.day && b.g === 0 ? ' · descanso' : b.day && reached(b.v, b.g) ? ' ✓ meta' : ''}`), b.drill ? el('button', { class: 'btn ghost', onclick: () => this.go(b.drill[0], b.drill[1]) }, b.drill[0] === 'day' ? 'Abrir o dia →' : 'Abrir o mês →') : null));
      const pl = b.day && planOn ? StudyPlan.stats(b.a, b.b) : null; detail.append(pl ? StudyPlan.rows(pl.filter((c) => StudyPlan.has(c))) : b.parts.length ? this.subjRows(b.parts, b.v, b.day ? this.qGoalSum(b.a, b.b) : null) : el('p', { class: 'tm-hint' }, 'Nada registrado.'));
      if (b.day && aw[T.dayKey(b.a + 43200000)] >= 30000) detail.append(el('p', { class: 'tm-hint rp-warn' }, `Não contado (app fora da tela com o cronômetro rodando): ${T.fmtDur(aw[T.dayKey(b.a + 43200000)])}`));
      [...plot.querySelectorAll('.rp-col.on')].forEach((c) => c.classList.remove('on')); plot.children[i + (gl ? 1 : 0)] && plot.children[i + (gl ? 1 : 0)].classList.add('on');
    };
    const plot = el('div', { class: 'rp-plot' + (B.length > 14 ? ' dense' : '') }, gl ? el('div', { class: 'rp-goal', style: { bottom: `calc(20px + (100% - 20px) * ${gl / max})` } }, el('span', {}, 'meta')) : null,
      ...B.map((b, i) => el('button', { class: 'rp-col' + (b.day && (b.g === 0 ? b.v > 0 : reached(b.v, b.g)) ? ' hit' : '') + (b.day && b.g === 0 ? ' rest' : '') + (now >= b.a && now < b.b ? ' now' : ''), title: `${b.tip}: ${T.fmtDur(b.v)}`, onclick: () => showB(b, i) },
        b.day && b.g !== gl && b.g > 0 ? el('i', { class: 'rp-gtick', style: { bottom: `calc(${(b.g / max) * 100}% - 1px)` } }) : null, el('div', { class: 'rp-stack', style: { height: b.v ? Math.max(1.5, (b.v / max) * 100) + '%' : '0' } }, ...b.parts.flatMap((p) => [p.v - p.q > 0 ? el('i', { style: { flex: String(p.v - p.q), background: p.color } }) : null, p.q > 0 ? el('i', { class: 'qpart', style: { flex: String(p.q), background: this.qColor(p.color) } }) : null].filter(Boolean))), this.totLabel(b.v, max, B.length > 14), el('small', {}, b.lab))));
    const side = this.subjCard(r, list, planOn);
    const S = Store.settings, goalIn = el('input', { type: 'number', min: 5, max: 900, step: 15, value: Math.round(Math.max(5, +S.studyGoal || 60)), class: 'sr-goalin', onchange: () => { this.keepGoal(); S.studyGoal = clamp(Math.round(+goalIn.value || 60), 5, 900); Store.saveSettings(); toast(S.goalFrom === 'today' ? 'Meta nova já vale hoje — os dias anteriores não mudam' : 'Meta nova vale a partir de amanhã — a sequência não quebra', 2200); render(); } });
    const dayIn = (key) => { const v = S[key] === undefined && key === 'studyGoalSun' ? S.studyGoalWE : S[key], i = el('input', { type: 'number', min: 0, max: 900, step: 15, value: v != null && v !== '' ? v : '', placeholder: 'igual', class: 'sr-goalin', onchange: () => { const t = i.value.trim(); this.keepGoal(); S[key] = t === '' ? null : clamp(Math.round(+t || 0), 0, 900); Store.saveSettings(); toast(S.goalFrom === 'today' ? 'Meta nova já vale hoje — os dias anteriores não mudam' : 'Meta nova vale a partir de amanhã — a sequência não quebra', 2200); render(); } }); return i; };
    const satIn = dayIn('studyGoalWE'), sunIn = dayIn('studyGoalSun');
    const fromSeg = UI.seg([['today', 'Hoje'], ['tomorrow', 'Amanhã']], S.goalFrom === 'today' ? 'today' : 'tomorrow', (v) => { S.goalFrom = v; Store.saveSettings(); });
    const hint = !Store.folders.some((f) => f.subject) ? el('p', { class: 'tm-hint' }, 'Dica: marque pastas como matéria (menu ⋯ da pasta → "Marcar como matéria") para ver o tempo por matéria.') : null;
    const pauseRow = this.unit === 'day' ? el('div', { class: 'rp-pause' }, el('button', { class: 'btn' + (this.isPause(r.a + 43200000) ? ' primary' : ''), onclick: () => { const on = this.togglePause(r.a + 43200000); toast(on ? 'Dia de pausa: não quebra a sequência' : 'Dia de pausa removido', 1800); render(); } }, this.isPause(r.a + 43200000) ? '⏸ Dia de pausa (tocar para tirar)' : '⏸ Marcar como dia de pausa'), el('small', {}, 'Feriado, viagem… o dia não quebra a sequência; se estudar, conta.')) : null;
    const wk = typeof StudyPlan !== 'undefined' && (this.unit === 'day' || this.unit === 'week') ? StudyPlan.week(r.a + 43200000) : null;
    const planBar = wk ? el('button', { class: 'pl-bar-top', onclick: () => StudyPlan.open(render) }, '📅 ', el('b', {}, StudyPlan.label(wk)), el('span', {}, 'editar plano')) : null;
    const out = el('div', { class: 'rp-geral' }, planBar, tiles, pauseRow,
      el('div', { class: 'rp-grid' }, el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, this.unit === 'day' ? 'Tempo por hora' : this.unit === 'year' ? 'Tempo por mês' : 'Tempo por dia', el('span', { class: 'rp-hs' }, 'toque numa barra')), plot,
          list.some(([x]) => x.q) ? el('div', { class: 'rp-legend' }, el('span', {}, el('i', { style: { background: 'var(--accent)' } }), 'estudo'), el('span', {}, el('i', { style: { background: this.qColor('var(--accent)') } }), 'questões (tom mais escuro da matéria)')) : null, detail,
        planOn || (typeof StudyPlan !== 'undefined' && StudyPlan.active()) ? el('div', { class: 'rp-goalrow pl-goalrow' }, el('span', {}, '📅 Metas pelo plano de estudos'), el('button', { class: 'btn', onclick: () => StudyPlan.open(render) }, 'Abrir o plano')) : el('div', { class: 'rp-goalrow' }, el('button', { class: 'btn ghost pl-start', onclick: () => StudyPlan.open(render) }, '📅 Montar plano de estudos (cronograma da semana)…'), el('label', {}, 'Meta seg–sex', goalIn, 'min'), el('label', {}, 'Sábado', satIn, 'min'), el('label', {}, 'Domingo', sunIn, 'min'), el('label', { class: 'rp-from' }, 'Mudança vale a partir de', fromSeg), el('small', {}, 'vazio = igual a seg–sex · 0 = descanso (não quebra a sequência) · os dias que já passaram nunca mudam'), this.qGoalEl(render))), side), hint);
    const ci = B.findIndex((b) => now >= b.a && now < b.b), si = this.sel != null && B[this.sel] ? this.sel : ci >= 0 ? ci : B.length - 1;
    if (B[si]) showB(B[si], si); /* v0.43.1: na hora (antes num setTimeout → a tela mudava depois de aparecer) */
    return out;
  },
  /* v1.84: "Matérias no período" — uma linha por matéria: total feito × meta do plano, barra única (estudo, questões e revisão
     empilhados, marca da meta) e o detalhe pequeno embaixo; no topo, o total do período contra o planejado */
  subjCard(r, list, planOn) {
    const T = StudyTimer, sd = (v) => this.shortDur(v) || '0m', pl = planOn && this.unit !== 'year' ? StudyPlan.stats(r.a, r.b) : null;
    let rows;
    if (pl) rows = pl.filter((c) => StudyPlan.has(c)).map((c) => ({ ...c, v: c.v - (c.vx || 0), d: c.e + c.q + c.v - (c.vx || 0), g: c.ge + c.gq + c.gv })); /* v2.28.1: sem contar duas vezes a revisão que foi para a revisão geral */
    else { const m = new Map(); for (const [x, v] of list) { const sb = this.subj(x), c = m.get(sb.key) || { ...sb, e: 0, q: 0, v: 0, ge: 0, gq: 0, gv: 0 }; if (x.q) c.q += v; else if (x.v) c.v += v; else c.e += v; m.set(sb.key, c); } rows = [...m.values()].map((c) => ({ ...c, d: c.e + c.q + c.v, g: 0 })); }
    rows.sort((a, b) => b.d - a.d || b.g - a.g);
    const head = el('div', { class: 'rp-h' }, 'Matérias no período');
    if (!rows.length) return el('div', { class: 'rp-card' }, head, el('p', { class: 'tm-hint' }, 'Sem tempo registrado. O tempo conta com o cronômetro rodando e o app na tela.'));
    const D = rows.reduce((s0, c) => s0 + c.d, 0), G = rows.reduce((s0, c) => s0 + c.g, 0), mx = Math.max(1, ...rows.map((c) => Math.max(c.d, c.g)));
    const eT = this.addDays(this.dayStart(Date.now()), 1), part = pl && r.b > eT && r.a < eT, G2 = part ? (StudyPlan.stats(r.a, eT) || []).reduce((s0, c) => s0 + c.ge + c.gq + c.gv, 0) : G, GG = G2 || G; /* período em andamento: compara com o planejado ATÉ HOJE */
    const top = G ? el('div', { class: 'rp-sxtop' + (reached(D, GG) ? ' hit' : '') }, el('div', {}, el('b', {}, T.fmtDur(D)), el('span', {}, part ? ` de ${T.fmtDur(G2)} planejados até hoje · ${T.fmtDur(G)} no período` : ` de ${T.fmtDur(G)} planejados`), el('em', {}, Math.min(999, Math.round((D / GG) * 100)) + '%')), el('i', { class: 'rp-sxprog' }, el('b', { style: { width: Math.min(100, (D / GG) * 100) + '%' } })))
      : el('div', { class: 'rp-sxtop' }, el('div', {}, el('b', {}, T.fmtDur(D)), el('span', {}, ` em ${rows.length} ${rows.length === 1 ? 'matéria' : 'matérias'}`)));
    const chip = (ic, v, g, end, def) => (!v && !g ? null : el('span', { class: 'rp-sxc' + (reached(v, g) || end || def === 'ok' || def === 'wait' ? ' ok' : '') }, `${ic} ${sd(v)}${g && !end && !def ? ' / ' + sd(g) : ''}${end ? ' · encerrado' : def ? ' · adiado' : ''}`));
    const row = (c) => {
      const sp = c.key === '_r' || c.key === '_v', hit = c.g ? reached(c.d, c.g) || ['e', 'q', 'v'].every((k) => !c['g' + k] || reached(c[k], c['g' + k]) || c[k + 'end'] || (c[k + 'def'] && c[k + 'def'] !== 'fail')) : false;
      const seg = (v, col) => (v > 0 ? el('i', { style: { width: (v / mx) * 100 + '%', background: col } }) : null);
      return el('div', { class: 'rp-sx' + (hit ? ' hit' : '') },
        el('div', { class: 'rp-sxh' }, el('i', { class: 'sr-dot', style: { background: c.color } }), el('span', { class: 'rp-sxn' }, c.name), el('span', { class: 'rp-sxv' }, el('b', {}, sd(c.d)), c.g ? el('small', {}, ' / ' + sd(c.g)) : null, hit ? el('em', {}, '✓') : null)),
        el('div', { class: 'rp-sxbar' }, seg(c.e, c.color), seg(c.q, this.qColor(c.color)), seg(c.v, `color-mix(in srgb, ${c.color} 45%, #fff)`), c.g ? el('u', { style: { left: `calc(${(c.g / mx) * 100}% - 1px)` } }) : null),
        el('div', { class: 'rp-sxd' }, ...(sp ? [chip(c.key === '_r' ? '🔁' : '🔄', c.e, c.ge, c.eend)] : [chip('📖', c.e, c.ge, c.eend, c.edef), chip('✍️', c.q, c.gq, c.qend, c.qdef), chip('🔄', c.v, c.gv, c.vend, c.vdef), c.vx >= 30000 ? el('span', { class: 'rp-sxc' }, `🔄 ${sd(c.vx)} → revisão geral`) : null]).filter(Boolean),
          c.ok + c.no ? el('span', { class: 'rp-sxc' }, `✓${c.ok} ✗${c.no}`) : null, c.key === '_r' && typeof StudyPlan !== 'undefined' ? el('span', { class: 'rp-sxc warn' }, `${StudyPlan.pending().length} para refazer`) : null));
    };
    return el('div', { class: 'rp-card rp-subjcard' }, head, top, el('div', { class: 'rp-sxlist' }, ...rows.map(row)),
      el('div', { class: 'rp-legend' }, el('span', {}, el('i', { style: { background: 'var(--accent)' } }), 'estudo'), el('span', {}, el('i', { style: { background: this.qColor('var(--accent)') } }), 'questões'), el('span', {}, el('i', { style: { background: 'color-mix(in srgb, var(--accent) 45%, #fff)' } }), 'revisão'), G ? el('span', {}, el('i', { class: 'mk' }), 'meta') : null));
  },
  /* lista de matérias com barra; tocar abre as notas daquela matéria no período */
  isPause(t) { return (Store.settings.pauseDays || []).includes(StudyTimer.dayKey(typeof t === 'string' ? new Date(t + 'T12:00').getTime() : t)); },
  togglePause(t) { const S = Store.settings, k = StudyTimer.dayKey(typeof t === 'string' ? new Date(t + 'T12:00').getTime() : t), had = (S.pauseDays || []).includes(k); S.pauseDays = (S.pauseDays || []).filter((x) => x !== k); if (!had) S.pauseDays = [...S.pauseDays, k].sort().slice(-120); Store.saveSettings(); return !had; },
  goalTxt() {
    const S = Store.settings, f = StudyTimer.fmtDur.bind(StudyTimer), wd = Math.max(5, +S.studyGoal || 60) * 60000, sat = this.goalCur('2024-01-06'), sun = this.goalCur('2024-01-07'), g = (v) => v ? f(v) : 'descanso';
    if (sat === wd && sun === wd) return `meta ${f(wd)}/dia`;
    return sat === sun ? `meta ${f(wd)} seg–sex · ${g(sat)} fim de semana` : `meta ${f(wd)} seg–sex · sáb ${g(sat)} · dom ${g(sun)}`;
  },
  subjRows(parts, total, goals) {
    const T = StudyTimer, mx = Math.max(1, ...parts.map((p) => p.v));
    return el('div', { class: 'rp-list' }, ...parts.map((p) => el('div', { class: 'rp-row' }, el('span', { class: 'rp-name' }, el('i', { class: 'sr-dot', style: { background: p.color } }), p.name, goals && goals[p.key] ? this.qNote(p, goals[p.key]) : p.q ? el('small', { class: 'rp-qnote' }, '✍️ ' + T.fmtDur(p.q) + ' de questões') : null), el('span', { class: 'rp-track', style: { display: 'flex' } }, el('i', { style: { width: ((p.v - (p.q || 0)) / mx) * 100 + '%', background: p.color, borderRadius: p.q ? '4px 0 0 4px' : '' } }), p.q ? el('i', { style: { width: (p.q / mx) * 100 + '%', background: this.qColor(p.color), borderRadius: '0 4px 4px 0' } }) : null), el('b', {}, T.fmtDur(p.v)), el('small', {}, Math.round((p.v / Math.max(1, total)) * 100) + '%'))));
  },

  /* ---------- Calendário ---------- */
  viewCal(r) {
    const T = StudyTimer, map = this.dayMap(), now = Date.now();
    const lvl = (v, k) => { const goal = this.goalMs(k); return v <= 0 ? 0 : !goal || reached(v, goal) ? 4 : v >= goal * 0.6 ? 3 : v >= goal * 0.3 ? 2 : 1; };
    const month = (y, m, big) => {
      const first = new Date(y, m, 1), pad = (first.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate(), cells = [];
      for (let i = 0; i < pad; i++) cells.push(el('i', { class: 'rp-cell empty' }));
      for (let d = 1; d <= n; d++) {
        const t = new Date(y, m, d, 12).getTime(), v = this.sum(map[T.dayKey(t)]), fut = t > now + 43200000;
        cells.push(el('button', { class: `rp-cell l${lvl(v, T.dayKey(t))}` + (fut ? ' fut' : '') + (!this.goalMs(t) && !v ? ' rest' : '') + (T.dayKey(t) === T.dayKey(now) ? ' today' : ''), title: `${new Date(t).toLocaleDateString('pt-BR')}: ${T.fmtDur(v)}`, onclick: () => this.go('day', t, 'geral') },
          el('span', {}, String(d) + (this.isPause(t) ? ' ⏸' : '')), big && v > 0 ? el('small', {}, T.fmtDur(v)) : null));
      }
      const tot = Object.entries(map).filter(([k]) => k.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).reduce((a, [, d]) => a + this.sum(d), 0);
      return el('div', { class: 'rp-month' + (big ? ' big' : '') }, el('div', { class: 'rp-mh' }, el('button', { class: 'rp-mname', onclick: () => this.go('month', new Date(y, m, 1).getTime(), 'geral') }, first.toLocaleDateString('pt-BR', { month: 'long' })), el('small', {}, T.fmtDur(tot))),
        el('div', { class: 'rp-wd' }, ...['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x) => el('i', {}, x))), el('div', { class: 'rp-days' }, ...cells));
    };
    const d = new Date(r.a), legend = el('div', { class: 'rp-legend' }, el('span', {}, 'menos'), ...[0, 1, 2, 3, 4].map((l) => el('i', { class: 'rp-cell l' + l })), el('span', {}, 'meta batida'));
    if (this.unit === 'year') return el('div', { class: 'rp-cal' }, legend, el('div', { class: 'rp-year' }, ...Array.from({ length: 12 }, (_, m) => month(d.getFullYear(), m, false))));
    return el('div', { class: 'rp-cal' }, legend, month(d.getFullYear(), d.getMonth(), true), el('p', { class: 'tm-hint' }, 'Toque num dia para abrir (lá dá para marcar dia de pausa ⏸). A cor mostra quanto da meta do dia foi cumprido.'));
  },

  /* ---------- Matérias (rosca + lista com notas) ---------- */
  viewSubj(r, render) {
    const T = StudyTimer, list = this.within(r.a, r.b), total = list.reduce((a, [, v]) => a + v, 0), parts = this.bySubj(list);
    if (!parts.length) return el('p', { class: 'tm-hint rp-empty' }, 'Sem tempo registrado neste período.');
    const R = 70, C = 2 * Math.PI * R; let off = 0, svg = `<svg viewBox="0 0 180 180" class="rp-donut"><circle cx="90" cy="90" r="${R}" fill="none" stroke="var(--panel2)" stroke-width="26"/>`;
    for (const p of parts) { const L = (p.v / total) * C; svg += `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${p.color}" stroke-width="26" stroke-dasharray="${Math.max(0, L - 1.5).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 90 90)"/>`; off += L; }
    svg += '</svg>'; const donut = el('div', { class: 'rp-dwrap' }); donut.innerHTML = svg; donut.append(el('div', { class: 'rp-dc' }, el('b', {}, T.fmtDur(total)), el('small', {}, `${parts.length} ${parts.length === 1 ? 'matéria' : 'matérias'}`)));
    const rows = el('div', { class: 'rp-list' }, ...parts.map((p) => {
      const open = this.openSubj === p.key, real = list.filter(([x]) => this.subj(x).key === p.key && !x.lg), ns = this.blocks(real.map(([x]) => x)).length; /* v1.10: pausas curtas não partem a sessão */
      const row = el('button', { class: 'rp-row link' + (open ? ' open' : ''), onclick: () => { this.openSubj = open ? null : p.key; render(); } }, el('span', { class: 'rp-name' }, el('i', { class: 'sr-dot', style: { background: p.color } }), p.name), el('span', { class: 'rp-track' }, el('i', { style: { width: (p.v / parts[0].v) * 100 + '%', background: p.color } })), el('b', {}, T.fmtDur(p.v)), el('small', {}, Math.round((p.v / total) * 100) + '%'));
      if (!open) return row;
      const notes = new Map(); for (const [x, v] of list) if (this.subj(x).key === p.key) { const k = x.n || '_'; notes.set(k, (notes.get(k) || 0) + v); }
      return el('div', { class: 'rp-sub' }, row, el('div', { class: 'rp-subin' }, el('small', {}, ns ? `${ns} ${ns === 1 ? 'sessão' : 'sessões'} · média ${T.fmtDur(real.reduce((a, [, v]) => a + v, 0) / ns)}` : ''),
        ...[...notes.entries()].sort((a, b) => b[1] - a[1]).map(([id, v]) => this.noteRow(id, v))));
    }));
    return el('div', { class: 'rp-grid rp-subj' }, el('div', { class: 'rp-card rp-center' }, donut), el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Por matéria', el('span', { class: 'rp-hs' }, 'toque para ver as notas')), rows));
  },
  noteTitle(id) { const T = StudyTimer; return id === '_' ? 'Fora das notas / sem nota' : (Store.heads[id] && Store.heads[id].title) || (T.log.titles || {})[id] || 'Nota apagada'; },
  noteRow(id, v) { const ok = !!Store.heads[id]; return el('div', { class: 'rp-nrow' + (ok ? ' link' : ''), onclick: () => { if (ok) { App.openNote(id); } } }, el('span', {}, this.noteTitle(id)), el('b', {}, StudyTimer.fmtDur(v))); },

  /* ---------- Horários ---------- */
  viewHours(r) {
    const T = StudyTimer, list = this.within(r.a, r.b), H = new Array(24).fill(0), G = Array.from({ length: 7 }, () => new Array(24).fill(0)); let lg = 0;
    for (const [x] of list) {
      if (x.lg) { lg += Math.min(r.b, x.e) - Math.max(r.a, x.s); continue; }
      let a = Math.max(r.a, x.s); const b = Math.min(r.b, x.e);
      while (a < b) { const d = new Date(a), e = Math.min(b, new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1).getTime()); H[d.getHours()] += e - a; G[(d.getDay() + 6) % 7][d.getHours()] += e - a; a = e; }
    }
    const tot = H.reduce((a, b) => a + b, 0);
    if (!tot) return el('div', {}, el('p', { class: 'tm-hint rp-empty' }, 'Sem sessões com horário neste período.'), lg ? el('p', { class: 'tm-hint' }, `${T.fmtDur(lg)} são registros antigos (de antes desta versão), sem horário.`) : null);
    const mx = Math.max(...H); let best = 0, bi = 0; for (let h = 0; h < 24; h++) { const w = H[h] + (H[(h + 1) % 24] || 0); if (w > best) { best = w; bi = h; } }
    const part = (h) => (h < 6 ? 'madrugada' : h < 12 ? 'manhã' : h < 18 ? 'tarde' : 'noite');
    const P = { madrugada: 0, manhã: 0, tarde: 0, noite: 0 }; H.forEach((v, h) => { P[part(h)] += v; });
    const plot = el('div', { class: 'rp-hplot' }, ...H.map((v, h) => el('div', { class: 'rp-hcol', title: `${h}h–${h + 1}h: ${T.fmtDur(v)}` }, el('i', { style: { height: v ? Math.max(2, (v / mx) * 100) + '%' : '0' } }), el('small', {}, h % 3 === 0 ? h + 'h' : ''))));
    const gm = Math.max(1, ...G.flat()), WD = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
    const grid = el('div', { class: 'rp-heat' }, ...G.map((row, i) => el('div', { class: 'rp-hrow' }, el('small', {}, WD[i]), ...row.map((v, h) => el('i', { title: `${WD[i]} ${h}h: ${T.fmtDur(v)}`, style: { opacity: v ? 0.18 + 0.82 * (v / gm) : 1, background: v ? 'var(--accent)' : 'var(--panel2)' } })))),
      el('div', { class: 'rp-hrow rp-haxis' }, el('small', {}, ''), ...Array.from({ length: 24 }, (_, h) => el('span', {}, h % 6 === 0 ? h + 'h' : ''))));
    return el('div', { class: 'rp-hours' },
      el('div', { class: 'rp-tiles' }, ...Object.entries(P).map(([k, v]) => el('div', { class: 'rp-tile' + (v === Math.max(...Object.values(P)) && v ? ' up' : '') }, el('small', {}, k.charAt(0).toUpperCase() + k.slice(1)), el('b', {}, T.fmtDur(v)), el('span', {}, Math.round((v / tot) * 100) + '%')))),
      el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Por hora do dia', el('span', { class: 'rp-hs' }, `pico: ${bi}h–${(bi + 2) % 24}h`)), plot),
      this.unit === 'day' ? null : el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Dia da semana × hora'), grid),
      lg ? el('p', { class: 'tm-hint' }, `${T.fmtDur(lg)} deste período são registros antigos, sem horário, e ficam fora destes gráficos.`) : null);
  },

  /* ---------- Sessões (editar / excluir / adicionar) ---------- */
  /* v2.28.1 (pedido de 18/12: "visual mais limpo e fácil de ajustar nas sessões, menos quebrado"): blocos só desta aba (o resto do
     relatório segue com blocks). 1) pedaços de menos de 2 min entram no bloco vizinho (o do mesmo tipo/matéria até 60 min; senão o
     mais perto até 10 min); 2) blocos seguidos do mesmo tipo e matéria (nada entre eles) viram um só, com pausa de até 60 min. */
  sessBlocks(list) {
    const B = this.blocks(list), out = [], tiny = (b) => !b.lg && !b.live && b.e - b.s < 120000;
    const absorb = (p, b) => { p.parts.push(...b.parts); p.parts.sort((x, y) => x.s - y.s); p.pause += Math.max(0, b.s - p.e) + (b.pause || 0); p.s = Math.min(p.s, b.s); p.e = Math.max(p.e, b.e); p.study += b.study; if (b.live) p.live = 1; };
    for (let i = 0; i < B.length; i++) { const b = B[i];
      if (tiny(b)) { const p = out[out.length - 1], n = B[i + 1], okP = p && !p.lg, okN = n && !n.lg && !tiny(n), dP = okP ? b.s - p.e : 1e12, dN = okN ? n.s - b.e : 1e12;
        const same = (x, d) => x && x.key === b.key && d <= 3600000, tgt = same(p, dP) ? p : same(n, dN) ? n : Math.min(dP, dN) <= 600000 ? (dP <= dN ? p : n) : null;
        if (tgt === p) { absorb(p, b); continue; } if (tgt === n) { absorb(n, b); continue; } }
      out.push(b); }
    const M = []; for (const b of out) { const p = M[M.length - 1]; if (p && !p.lg && !b.lg && p.key === b.key && b.s - p.e <= 3600000) absorb(p, b); else M.push(b); }
    return M;
  },
  kindIc(x) { return x.v ? '🔄' : x.r ? '🔁' : x.q ? '✍️' : '📖'; },
  kindName(x) { return x.v ? 'Revisão' : x.r ? 'Erros' : x.q ? 'Questões' : 'Estudo'; },
  viewSess(r, render) {
    const T = StudyTimer, S = Store.settings, list = this.within(r.a, r.b, true).map(([x]) => x), groups = new Map();
    for (const b of this.sessBlocks(list).sort((p, q) => q.s - p.s)) { const k = T.dayKey(b.s); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(b); }
    const hm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const add = el('button', { class: 'btn primary', onclick: () => this.editSess(null, render, r) }, '+ Adicionar sessão');
    const cur = S.sessGap == null ? 10 : +S.sessGap;
    const gapRow = el('div', { class: 'rp-gap' }, el('span', { class: 'tm-hint' }, 'Juntar pausas de até'), UI.seg([0, 5, 10, 15, 30].map((m) => [String(m), m ? m + ' min' : 'não juntar']), String(cur), (v) => { S.sessGap = +v; Store.saveSettings(); setTimeout(render, 280); }));
    /* v1.92.1: modo Selecionar — tocar marca a sessão inteira (todos os trechos), "Selecionar o dia" marca o dia, e exclui tudo de uma vez (com Desfazer) */
    const sm = this.sessSel, vis = new Set(list.filter((x) => !x.live).map((x) => x.id));
    if (sm) for (const id of [...sm]) if (!vis.has(id)) sm.delete(id);
    const tog = (xs) => { const ids = xs.filter((x) => !x.live).map((x) => x.id), all = ids.every((id) => sm.has(id)); ids.forEach((id) => all ? sm.delete(id) : sm.add(id)); render(); };
    const selBtn = el('button', { class: 'btn' + (sm ? ' on' : ''), onclick: () => { this.sessSel = sm ? null : new Set(); render(); } }, sm ? 'Cancelar seleção' : 'Selecionar');
    const out = el('div', { class: 'rp-sess' + (sm ? ' selmode' : '') }, el('div', { class: 'rp-shead' }, el('div', { class: 'rp-sbtns' }, sm ? null : add, selBtn), gapRow),
      el('p', { class: 'tm-hint' }, sm ? 'Toque nas sessões que quer excluir (a sessão inteira, com todos os trechos) ou use "Selecionar o dia".' : 'Toque numa sessão para ajustar. Sessões sem matéria aparecem apagadas e não contam.'));
    const U = this._sessUndo; if (U && Date.now() - U.t < 120000) out.append(el('div', { class: 'rp-undo' }, el('span', {}, `${U.n} ${U.n === 1 ? 'trecho excluído' : 'trechos excluídos'} (${T.fmtDur(U.ms)})`), el('button', { class: 'btn', onclick: () => { const L = T.log, have = new Set(L.sessions.map((x) => x.id)); L.sessions.push(...U.list.filter((x) => !have.has(x.id))); L.sessions.sort((p, q) => p.s - q.s); T.saveLog(); this._sessUndo = null; toast('Sessões de volta', 1500); render(); } }, 'Desfazer')));
    if (!list.length) out.append(el('p', { class: 'tm-hint rp-empty' }, 'Nenhuma sessão neste período.'));
    const dotC = (x, s) => (x.q ? this.qColor(s.color) : s.color);
    /* linha em dois andares: cor + tipo + matéria e a duração em cima; horário e detalhe embaixo */
    const line = ({ x, dur, sub, cls, click, chev }) => { const s = this.subj(x); return el('button', { class: 'rp-srow2' + cls + (this.countable(x) ? '' : ' off'), disabled: !!x.live && !chev, onclick: click },
      el('i', { class: 'sr-dot', style: { background: dotC(x, s) } }),
      el('span', { class: 'rs-main' }, el('b', {}, el('span', { class: 'rs-ic' }, this.kindIc(x)), s.name), el('small', {}, sub)),
      el('b', { class: 'rs-dur' }, dur), chev ? el('span', { class: 'rs-chev' }, chev) : null); };
    const row = (x, subRow) => line({ x, dur: T.fmtDur(x.e - x.s), cls: (subRow ? ' sub' : '') + (sm && sm.has(x.id) ? ' sel' : '') + (x.live ? ' live' : ''), click: () => (sm ? tog([x]) : x.live ? null : this.editSess(x, render, r)),
      sub: [x.lg ? 'sem horário' : `${hm(x.s)}–${x.live ? 'agora' : hm(x.e)}`, this.kindName(x), this.countable(x) ? null : 'não conta (sem matéria)', x.n ? this.noteTitle(x.n) : x.m ? 'adicionada à mão' : null].filter(Boolean).join(' · ') });
    for (const [k, bs] of groups) {
      const d = new Date(k + 'T12:00'), tot = bs.reduce((a, b) => a + b.parts.filter((x) => this.countable(x)).reduce((c, x) => c + (x.e - x.s), 0), 0);
      /* linha do tempo do dia: do 1º ao último horário (mín. 4 h), blocos na cor da matéria; tocar abre o bloco ou a sessão */
      const P = bs.flatMap((b) => b.parts.filter((x) => !x.lg).map((x) => [x, b])), tl = (() => { if (!P.length) return null;
        let h0 = Math.floor(Math.min(...P.map(([x]) => new Date(x.s).getHours()))), h1 = Math.ceil(Math.max(...P.map(([x]) => { const e = new Date(x.live ? Date.now() : x.e); return e.getHours() + e.getMinutes() / 60; })));
        if (h1 - h0 < 4) h1 = Math.min(24, h0 + 4); const day0 = new Date(k + 'T00:00').getTime(), A = day0 + h0 * 3600000, W = (h1 - h0) * 3600000, pc = (t) => clamp(((t - A) / W) * 100, 0, 100);
        const bar = el('div', { class: 'rs-tl' }, ...P.map(([x, b]) => { const s = this.subj(x), e = x.live ? Date.now() : x.e; return el('button', { class: 'rs-seg' + (this.countable(x) ? '' : ' off'), title: `${hm(x.s)}–${hm(e)} · ${s.name}`, style: { left: pc(x.s) + '%', width: `max(3px, ${pc(e) - pc(x.s)}%)`, background: dotC(x, s) }, onclick: () => { if (sm) return tog(b.parts); if (b.parts.length > 1) { this.openBlock = b.parts[0].id; render(); } else if (!x.live) this.editSess(x, render, r); } }); }));
        const ticks = el('div', { class: 'rs-tk' }); for (let h = h0; h <= h1; h += h1 - h0 > 8 ? 2 : 1) ticks.append(el('span', { style: { left: ((h - h0) / (h1 - h0)) * 100 + '%' } }, h + 'h'));
        return el('div', { class: 'rs-tlw' }, bar, ticks); })();
      const items = [];
      for (const b of bs) {
        const x0 = b.parts[0];
        if (b.parts.length === 1) { items.push(row(x0)); continue; }
        const main = b.parts.reduce((m, x) => (x.e - x.s > m.e - m.s ? x : m), x0), id = x0.id, open = this.openBlock === id, notes = new Set(b.parts.map((x) => x.n).filter(Boolean)), others = new Set(b.parts.map((x) => this.subj(x).name)); others.delete(this.subj(main).name);
        const note = notes.size > 1 ? `${notes.size} notas` : notes.size ? this.noteTitle([...notes][0]) : main.m ? 'adicionada à mão' : null;
        const bsel = sm && b.parts.some((x) => sm.has(x.id)) ? (b.parts.every((x) => x.live || sm.has(x.id)) ? ' sel' : ' half') : '';
        items.push(line({ x: main, dur: T.fmtDur(b.study), chev: open ? '▴' : '▾', cls: ' blk' + bsel + (open ? ' open' : '') + (b.live ? ' live' : ''), click: () => { if (sm) return tog(b.parts); this.openBlock = open ? null : id; render(); },
          sub: [`${hm(b.s)}–${b.live ? 'agora' : hm(b.e)}`, this.kindName(main), note, `${b.parts.length} partes`, b.pause >= 60000 ? `pausas ${T.fmtDur(b.pause)}` : null, others.size ? 'com ' + [...others].join(', ') : null].filter(Boolean).join(' · ') }));
        if (open) { const box = el('div', { class: 'rs-parts' }); b.parts.forEach((x, i) => { const g = i && this.gapRow(b.parts[i - 1].e, x.s, hm); if (g) box.append(g); box.append(row(x, true)); }); items.push(box); }
      }
      const dayParts = bs.flatMap((b) => b.parts), dayAll = sm && dayParts.every((x) => x.live || sm.has(x.id));
      out.append(el('div', { class: 'rp-sday' }, el('div', { class: 'rp-h' }, ((t) => t.charAt(0).toUpperCase() + t.slice(1))(d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })), sm ? el('button', { class: 'rp-dsel' + (dayAll ? ' on' : ''), onclick: () => tog(dayParts) }, dayAll ? '✓ Dia selecionado' : 'Selecionar o dia') : el('span', { class: 'rp-hs' }, T.fmtDur(tot))), tl, ...items));
    }
    if (sm) { /* barra de baixo: quantos e quanto tempo, Excluir */
      const xs = list.filter((x) => sm.has(x.id)), ms = xs.reduce((a, x) => a + (x.e - x.s), 0);
      const del = async () => {
        if (!xs.length) return; if (!(await confirmBox('Excluir sessões', `${xs.length} ${xs.length === 1 ? 'trecho' : 'trechos'} (${T.fmtDur(ms)}) saem do relatório. Dá para desfazer logo depois.`, 'Excluir', true))) return;
        const L = T.log, ids = new Set(xs.map((x) => x.id)), gone = L.sessions.filter((x) => ids.has(x.id)); L.sessions = L.sessions.filter((x) => !ids.has(x.id)); T.saveLog();
        this._sessUndo = { list: gone, n: gone.length, ms, t: Date.now() }; this.sessSel = null; render();
      };
      out.append(el('div', { class: 'rp-selbar' }, el('span', {}, xs.length ? `${xs.length} ${xs.length === 1 ? 'trecho' : 'trechos'} · ${T.fmtDur(ms)}` : 'Nada selecionado'), el('button', { class: 'btn', onclick: () => { this.sessSel = null; render(); } }, 'Cancelar'), el('button', { class: 'btn danger', disabled: !xs.length, onclick: del }, 'Excluir')));
    }
    return out;
  },
  /* v1.42.2: vão entre dois trechos (≥ 30 s): o diário do cronômetro (log.evts) diz se foi fora do app, pausa ou sem registro */
  gapRow(a, b, hm) {
    if (b - a < 30000) return null; const E = (StudyTimer.log.evts || []).filter(([t]) => t >= a - 2000 && t <= b + 2000).map(([, c]) => c);
    const why = E.includes('p') || E.includes('s') ? 'cronômetro pausado' : E.includes('h') || E.includes('v') ? 'app fora da tela (não contou)' : 'sem registro';
    return el('div', { class: 'rp-gaprow' + (why === 'sem registro' ? ' unk' : '') }, `${hm(a)}–${hm(b)} · ${StudyTimer.fmtDur(b - a)} · ${why}`);
  },
  editSess(x, render, r) {
    const T = StudyTimer, L = T.log, isNew = !x, now = Date.now();
    const pad = (n) => String(n).padStart(2, '0'), dstr = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }, tstr = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    const base = x ? x.s : Math.min(now - 3600000, r.b - 3600000);
    const dIn = el('input', { type: 'date', value: dstr(base), max: dstr(now), class: 'rp-in' });
    const sIn = el('input', { type: 'time', value: tstr(base), class: 'rp-in' }), eIn = el('input', { type: 'time', value: tstr(x ? x.e : base + 30 * 60000), class: 'rp-in' });
    const mIn = el('input', { type: 'number', min: 1, max: 900, value: x ? Math.round((x.e - x.s) / 60000) : 30, class: 'rp-in' });
    /* v2.28.1: ajuste rápido — matéria e tipo em botões, início/fim com −5/+5 min e "Juntar com a anterior" (mesma matéria e tipo da
       sessão de antes, para virarem um bloco só); a duração aparece na hora */
    const subs = Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    const cur = x ? (x.f ? 'f:' + x.f : '') : '', auto = x && x.n ? subjectOfNote(x.n) : null;
    const opts = [...(x && x.n ? [['', `Pela nota (${auto.name})`, auto.color]] : []), ...subs.map((f) => ['f:' + f.id, f.name, subjectOfNote('f:' + f.id).color]), ['f:~', 'Sem matéria', 'var(--muted)'], ...(!x || !x.n ? [['_', 'Fora das notas', 'var(--muted)']] : [])];
    let sv = cur || (x && x.n ? '' : x && !x.f ? '_' : subs[0] ? 'f:' + subs[0].id : 'f:~'), kv = x && x.v ? 'v' : x && x.r ? 'r' : x && x.q ? 'q' : '';
    const chips = el('div', { class: 'rs-chips' }), paintChips = () => { chips.innerHTML = ''; for (const [v, lab, c] of opts) chips.append(el('button', { class: 'rs-chip' + (v === sv ? ' on' : ''), onclick: () => { sv = v; paintChips(); } }, el('i', { class: 'sr-dot', style: { background: c } }), lab)); }; paintChips();
    let kindBox = el('div', {}); const paintKind = () => { const n = UI.seg([['', '📖 Estudo'], ['q', '✍️ Questões'], ['r', '🔁 Erros'], ['v', '🔄 Revisão']], kv, (v) => { kv = v; }); kindBox.replaceWith(n); kindBox = n; };
    const durL = el('b', { class: 'rs-durl' }), upDur = () => { if (lg) return; const [sh, sm2] = sIn.value.split(':').map(Number), [eh, em] = eIn.value.split(':').map(Number); let m = eh * 60 + em - (sh * 60 + sm2); if (m <= 0 && sh >= 18 && eh < 6) m += 1440; durL.textContent = !isFinite(m) ? '' : m <= 0 ? 'o fim está antes do início' : StudyTimer.fmtDur(m * 60000); durL.classList.toggle('bad', !(m > 0)); }; /* passa da meia-noite só se começou de noite */
    const step = (inp, dm) => { const [h, m] = inp.value.split(':').map(Number); if (!isFinite(h)) return; let t = (h * 60 + m + dm + 1440) % 1440; inp.value = `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; upDur(); };
    const stepper = (inp) => el('div', { class: 'rs-step' }, el('button', { class: 'btn', onclick: () => step(inp, -5) }, '−5'), inp, el('button', { class: 'btn', onclick: () => step(inp, 5) }, '+5'));
    sIn.addEventListener('input', upDur); eIn.addEventListener('input', upDur);
    const lg = x && x.lg, fields = [el('label', {}, 'Dia', dIn)];
    if (lg) fields.push(el('label', {}, 'Minutos', mIn)); else fields.push(el('label', {}, 'Início', stepper(sIn)), el('label', {}, 'Fim', stepper(eIn)), el('label', {}, 'Duração', durL));
    const prev = x && !lg ? L.sessions.filter((y) => y !== x && !y.lg && y.e <= x.s + 1000 && x.s - y.e < 12 * 3600000).sort((p, q) => q.e - p.e)[0] : null;
    const prevBtn = prev ? el('button', { class: 'btn ghost rs-prev', onclick: () => { sv = prev.f ? 'f:' + prev.f : prev.n && x.n ? '' : 'f:~'; kv = prev.v ? 'v' : prev.r ? 'r' : prev.q ? 'q' : ''; paintChips(); paintKind(); toast('Mesma matéria e tipo da anterior: toque em Salvar', 1800); } }, `⤒ Juntar com a anterior (${this.subj(prev).name} · ${this.kindName(prev)})`) : null;
    const body = el('div', { class: 'rp-edit rs-edit' }, x && x.n ? el('p', { class: 'tm-hint' }, 'Nota: ' + this.noteTitle(x.n)) : null, lg ? el('p', { class: 'tm-hint' }, 'Registro de antes desta versão: só tem a duração do dia, sem horário.') : null,
      el('div', { class: 'rs-lab' }, 'Matéria'), chips, el('div', { class: 'rs-lab' }, 'Tipo'), kindBox, ...fields, prevBtn);
    paintKind(); upDur();
    const save = () => {
      const [y, m, d] = dIn.value.split('-').map(Number); if (!y) { toast('Escolha o dia'); return false; }
      let s, e;
      if (lg) { s = x.s; const k = T.dayKey(x.s), day = new Date(y, m - 1, d).getTime(); if (T.dayKey(day + 43200000) !== k) s = day + 8 * 3600000; e = s + clamp(Math.round(+mIn.value || 0), 1, 900) * 60000; }
      else { const [sh, sm] = sIn.value.split(':').map(Number), [eh, em] = eIn.value.split(':').map(Number); s = new Date(y, m - 1, d, sh, sm).getTime(); e = new Date(y, m - 1, d, eh, em).getTime(); if (e <= s) e += 86400000; }
      if (!(e > s) || e - s > 16 * 3600000) { toast('Horário inválido'); return false; }
      if (e > now + 60000) { toast('A sessão não pode terminar no futuro'); return false; }
      const o = x || { id: uid(), n: null, m: 1 }; o.s = s; o.e = e; delete o.f; if (kv === 'q' || kv === 'r') o.q = 1; else delete o.q; if (kv === 'r') o.r = 1; else delete o.r; if (kv === 'v') o.v = 1; else delete o.v;
      if (sv.startsWith('f:')) o.f = sv.slice(2); else if (sv === '_') o.n = o.m ? null : o.n;
      if (isNew) L.sessions.push(o); L.sessions.sort((p, q) => p.s - q.s); T.saveLog();
      toast(isNew ? 'Sessão adicionada' : 'Sessão alterada', 1500); render();
    };
    const del = async () => { if (!(await confirmBox('Excluir sessão', 'O tempo dela sai do relatório.', 'Excluir', true))) return false; L.sessions = L.sessions.filter((y) => y !== x); T.saveLog();  render(); };
    openModal({ title: isNew ? 'Adicionar sessão' : 'Editar sessão', body, buttons: [...(isNew ? [] : [{ label: 'Excluir', cls: 'danger', action: del }]), { label: 'Cancelar' }, { label: 'Salvar', cls: 'primary', action: save }] });
  },

  /* ---------- Notas ---------- */
  viewNotes(r) {
    const list = this.within(r.a, r.b), m = new Map(); for (const [x, v] of list) if (x.n) m.set(x.n, (m.get(x.n) || 0) + v);
    const L = [...m.entries()].sort((a, b) => b[1] - a[1]); if (!L.length) return el('p', { class: 'tm-hint rp-empty' }, 'Nenhuma nota estudada neste período.');
    const mx = L[0][1];
    return el('div', { class: 'rp-card' }, el('div', { class: 'rp-h' }, 'Notas mais estudadas', el('span', { class: 'rp-hs' }, 'toque para abrir')), el('div', { class: 'rp-list' }, ...L.slice(0, 40).map(([id, v]) => {
      const s = subjectOfNote(id), ok = !!Store.heads[id];
      return el('div', { class: 'rp-row' + (ok ? ' link' : ''), onclick: () => { if (ok) { App.openNote(id); } } }, el('span', { class: 'rp-name' }, el('i', { class: 'sr-dot', style: { background: s.color } }), this.noteTitle(id)), el('span', { class: 'rp-track' }, el('i', { style: { width: (v / mx) * 100 + '%', background: s.color } })), el('b', {}, StudyTimer.fmtDur(v)), el('small', {}, s.name));
    })));
  },
};
