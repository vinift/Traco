'use strict';
/* ===== v2.52: releitura (carregado depois do revui.js e do revday.js) =====
   Pedido de 25/12/2026: reler com base "principalmente nos flashcards que não lembrei", já separado por dia, com os temas de cada matéria e o tempo de
   cada um, passando de um para o outro sem ele ter de trocar de matéria nem calcular o tempo. Escolhas dele: ler na própria tela (a página do caderno com o
   trecho marcado, junto do cartão esquecido), no fim do tempo avisar e esperar, e completar com o que escreveu ontem e hoje.
   • Tema (u) = uma página do caderno: {key 'nota:página', sk matéria, note, pid, pi, n título, cards: [esquecidos], qs: [erradas], nw, min, y, rects, tier, score}.
     tier 0 = cartão não lembrado nos últimos WIN dias (c.lt, gravado no Cards.grade), 1 = questão errada (temas do RevPlan), 2 = escrito desde ontem.
     Relido depois do esquecimento (S.revRead) sai da lista até errar de novo.
   • Tempo do tema = palavras em volta do trecho ÷ ritmo de leitura medido (S.rrWpm), entre 1 e 5 min.
   • days(): hoje usa a parte "reler" do RevDay; os outros dias, 20% da revisão do plano. Dia com revisão de uma matéria só recebe temas dela.
   • Feito em StudyTimer.log.rr[dia] = {d: [{k, sk, n, s, t}], skip: [k]}.
   • v2.106.0 (pedido de 01/01/2027: "fazer uma telinha específica só pro dia de hoje, pra eu ler esse conteúdo da aula"): rr[dia].x = [{id, sk, note, n, min,
     tx: o essencial, qa: [[pergunta, resposta]], s: [[idDaPágina, y1, y2]]}] = trechos de aula para ler SÓ naquele dia, antes do resto, emendados numa folha
     (y em partes da altura da página). Quem põe é o Claude, direto no tablet; no dia seguinte some sozinho. */
const Reread = {
  WIN: 10, MAXD: 6, _u: new Map(), _sig: '', _busy: null, prog: '', run: null, sel: null,
  dk(t = Date.now()) { return StudyTimer.dayKey(t); },
  day(k = this.dk(), mk) { const L = StudyTimer.log, R = L.rr || (mk ? (L.rr = {}) : null); if (!R) return { d: [], skip: [] }; if (!R[k] && mk) { R[k] = { d: [], skip: [] }; const ks = Object.keys(R).sort(); while (ks.length > 60) delete R[ks.shift()]; } return R[k] || { d: [], skip: [] }; },
  wpm() { return clamp(+Store.settings.rrWpm || 100, 40, 300); },
  readAt(key) { return (Store.settings.revRead || {})[key] || 0; },
  /* quando este cartão escapou pela última vez (0 = não conta). Cartões de antes da v2.52 não têm a hora: vale a última vez visto, com peso menor */
  miss(c) { if (c.sus || !c.l) return null; if (c.lt) return { t: c.lt, w: 1 }; if (!c.u) return null; if (!c.iv) return { t: c.u, w: 1 }; return (c.fs || 99) < 8 && c.l / (c.l + c.r) >= 0.34 ? { t: c.u, w: 0.5 } : null; },
  sig() { const D = Cards.D; return this.dk() + '|' + (D ? D.list.reduce((n, c) => n + (c.l || 0), D.list.length) : -1) + '|' + ((StudyTimer.log.qa || []).length) + '|' + Object.keys(Store.settings.revRead || {}).length + '|' + (this.day().x || []).length; },
  subs() { return Store.folders.filter((f) => f.subject); },
  /* os trechos de hoje entram como temas, na ordem em que foram postos */
  extras() { const X = this.day().x || []; return X.filter((x) => Store.heads[x.note] && x.s && x.s.length).map((x, i) => { const key = 'x:' + x.id; return { key, x, sk: x.sk, note: x.note, pid: x.s[0][0], pi: x.pi || 0, P: { pid: x.s[0][0], lines: [] }, tier: -1, score: 1000 - i, cards: [], qs: [], rects: [], n: x.n, min: x.min || 2, words: 0 }; }); },

  /* ---------- juntar os temas: uma matéria por vez; cb a cada uma pronta ---------- */
  gather(cb) {
    const s = this.sig(); if (this._busy) { this._cb = cb; return this._busy; } if (this._sig === s) return Promise.resolve(); this._cb = cb;
    this._busy = this._gather().catch((e) => logError(e, 'releitura')).finally(() => { this._busy = null; this.prog = ''; this._sig = this.sig(); if (this._cb) this._cb(); }); return this._busy;
  },
  async _gather() {
    await Cards.load(); const X = new Map(this.extras().map((u) => [u.key, u])); if (X.size) this._u = X; const now = Date.now(), from = now - this.WIN * 864e5, d0 = new Date(); d0.setHours(0, 0, 0, 0); const y0 = d0.getTime() - 864e5, U = new Map(X), by = new Map(), F = this.subs(), get = (k) => by.get(k) || by.set(k, { cards: [], act: [], nw: 0 }).get(k);
    for (const c of Cards.D.list) { const m = this.miss(c); if (!m || m.t < from) continue; const s = c.src || {}, k = c.sb || (s.n && Store.heads[s.n] ? subjectOfNote(s.n).key : null); if (k && F.some((f) => f.id === k)) get(k).cards.push([c, m]); }
    if (typeof Tec !== 'undefined') { await RevPlan.loadQ(); for (const x of Tec.rev().values()) if (!x.out && x.subj && F.some((f) => f.id === x.subj.key)) get(x.subj.key).act.push(x); }
    for (const f of F) if (RevPlan.materialIds(f.id).some((id) => (Store.heads[id].updated || 0) >= y0)) get(f.id).nw = 1;
    const ord = [...by.entries()].sort((a, b) => b[1].cards.length - a[1].cards.length || b[1].act.length - a[1].act.length);
    for (const [sk, o] of ord) { const f = F.find((x) => x.id === sk); this.prog = f ? f.name : ''; this._cb && this._cb(); let I = null; try { I = await RevPlan.build(sk); } catch (e) { logError(e, 'material da releitura'); } await this.subject(sk, I, o, U, y0); this._u = U; this._cb && this._cb(); await new Promise((r) => setTimeout(r, 0)); }
    this._u = U;
  },
  async subject(sk, I, o, U, y0) {
    const now = Date.now(), put = (note, pi, P, tier, sc) => { const key = note.id + ':' + P.pid; let u = U.get(key); if (!u) U.set(key, (u = { key, sk, note: note.id, pid: P.pid, pi, P, tier, score: 0, cards: [], qs: [], rects: [], n: '' })); u.tier = Math.min(u.tier, tier); u.score = Math.max(u.score, sc) + 0.4 * Math.min(u.score, sc); return u; };
    const find = (id, pid) => { const n = I && I.notes.find((x) => x.id === id), i = n ? n.pages.findIndex((p) => p.pid === pid) : -1; return i >= 0 ? [n, i, n.pages[i]] : null; }, extra = new Map(), J = I && I.N ? I : null;
    for (const [c, m] of o.cards) {
      const s = c.src || {}, sc = 3 * m.w * Math.exp(-(now - m.t) / (5 * 864e5)) * (1 + 0.35 * Math.min(3, (c.l || 1) - 1)); let hit = s.k === 'n' ? find(s.n, s.p) : null;
      if (!hit && s.k === 'n' && Store.heads[s.n]) { /* cartão de uma nota que não é o caderno da matéria */ if (!extra.has(s.n)) { let n = null; try { n = await Store.getNote(s.n); } catch (_) { /* sem a nota */ } extra.set(s.n, n); } const n = extra.get(s.n), i = n ? n.pages.findIndex((p) => p.id === s.p) : -1; if (i >= 0) hit = [{ id: n.id, title: n.title }, i, { pid: n.pages[i].id, lines: this.linesOf(n.pages[i]), sub: null }]; }
      if (!hit && J) { const q = s.k === 'q' ? RevPlan.qi(s.q) : null, a = q && q.ass, p = (a && !RevPlan.lessonAss(a) && RevPlan.rank(J, [a], [])[0]) || RevPlan.rank(J, [c.f + ' ' + c.b], [])[0]; if (p) hit = find(p.note, p.pid); } /* cartão feito de questão: a página do caderno que fala do assunto */
      if (!hit) { const id = s.k === 'q' ? s.q : null; if (!id) continue; const key = 'q:' + id; if (this.readAt(key) > m.t) continue; const u = U.get(key) || U.set(key, { key, sk, q: id, tier: 0, score: 0, cards: [], qs: [], rects: [], n: ((RevPlan.qi(id) || {}).ass || 'Questão') }).get(key); u.cards.push(c); u.score += sc; continue; }
      const [n, pi, P] = hit, key = n.id + ':' + P.pid; if (this.readAt(key) > m.t) continue; const u = put(n, pi, P, 0, sc); u.cards.push(c); const r = Cards.locate({ ocr: { lines: P.lines }, elements: [] }, c); if (r) u.rects.push(r);
    }
    if (J && o.act.length) { try { await RevPlan.loadToks(o.act); } catch (_) { /* sem o texto das questões */ }
      for (const t of RevPlan.themes(sk, o.act)) { if (t.done || t.k === 'aulas' || !t.pages.length) continue; const last = Math.max(t.last || 0, ...t.items.map((x) => x.t || 0)), p = t.pages.find((x) => this.readAt(RevPlan.readKey(x)) <= last), h = p && find(p.note, p.pid); if (!h) continue;
        const u = put(h[0], h[1], h[2], 1, t.score); u.qs.push(...t.items); if (u.tier === 1) u.n = t.n; /* com cartão esquecido, vale o título que ele escreveu na página */ if (!u.rects.length) u.rects.push(...RevPlan.hits(J, p).rects); } }
    if (J) for (const n of J.notes) n.pages.forEach((P, pi) => { if (!(P.at >= y0) || P.q || P.toc || P.len < 12 || this.readAt(n.id + ':' + P.pid) > P.at) return; const u = put(n, pi, P, 2, P.at / 1e15); u.nw = P.at; });
    for (const u of U.values()) if (u.sk === sk && !u.min) this.fin(u, I);
  },
  linesOf(p) { const out = []; for (const L of (p.ocr && p.ocr.lines) || []) if (L && L.t) out.push({ t: L.t, x: L.x, y: L.y, w: L.w, h: L.h, ocr: 1 }); for (const e of p.elements || []) if (e.type === 'text' && e.text) out.push({ t: e.text, x: e.x, y: e.y, w: e.w || 200, h: e.h || 24 }); return out; },
  /* título, trecho e tempo */
  fin(u) {
    if (u.q) { u.min = 1.5; return; } const L = u.P.lines.filter((l) => l.t && l.t.trim()).sort((a, b) => a.y - b.y); let y1 = 0, y2 = Infinity;
    if (u.rects.length && L.length) { const H = Math.max(...L.map((l) => l.y + l.h)), pad = Math.max(120, H * 0.16); y1 = Math.min(...u.rects.map((r) => r.y)) - pad; y2 = Math.max(...u.rects.map((r) => r.y + r.h)) + pad; u.y = Math.max(0, y1); }
    let w = 0; for (const l of L) if (l.y + l.h > y1 && l.y < y2) w += (l.t.match(/\S+/g) || []).length; u.words = w; u.min = clamp(Math.ceil((w / this.wpm() + 0.3 * Math.min(4, u.cards.length)) * 2) / 2, 1, 5); if (!u.n) u.n = this.title(u, L);
  },
  /* o título escrito mais perto, acima do trecho: linha curta encostada na margem (os detalhes ficam mais para dentro) */
  title(u, L) {
    if (u.P.sub) return RevPlan.pretty(u.P.sub); const ok = (l) => (l.t.match(/\p{L}/gu) || []).length >= 4 && l.t.trim().length <= 64; if (!L.length) return 'Página ' + (u.pi + 1); const x0 = Math.min(...L.filter(ok).map((l) => l.x), 1e9), yy = u.rects.length ? Math.min(...u.rects.map((r) => r.y + r.h * 0.6)) : 1e9;
    const C = L.filter((l) => ok(l) && l.x <= x0 + 60), up = C.filter((l) => l.y <= yy), l = (u.rects.length ? up[up.length - 1] : C[0]) || C[0] || L.find(ok); if (!l) return 'Página ' + (u.pi + 1);
    const t = l.t.replace(/^[\s\-–—•*·.o°]+(?=\S{2})/, '').replace(/\s+/g, ' ').replace(/[\s:;,–-]+$/, '').trim(); return t ? t[0].toUpperCase() + t.slice(1) : 'Página ' + (u.pi + 1);
  },
  why(u) { if (u.x) return 'aula, só hoje'; const a = u.cards.length, b = u.qs.length, p = (n, x, y) => `${n} ${n === 1 ? x : y}`; return [a ? p(a, 'cartão esquecido', 'cartões esquecidos') : '', b ? p(b, 'questão errada', 'questões erradas') : '', !a && !b ? 'escrito ' + (u.nw && this.dk(u.nw) === this.dk() ? 'hoje' : 'ontem') : ''].filter(Boolean).join(', '); },
  queue() { const sk = new Set(this.day().skip); return [...this._u.values()].filter((u) => this.live(u) && !sk.has(u.key)).sort((a, b) => a.tier - b.tier || b.score - a.score); },
  live(u) { if (!u.q && !Store.heads[u.note]) return false; const r = this.readAt(u.key); return !r || r <= Math.max(u.nw || 0, ...u.cards.map((c) => { const m = this.miss(c); return m ? m.t : 0; }), ...u.qs.map((x) => x.t || 0)); },

  /* ---------- por dia ---------- */
  budget(t) {
    const P = StudyPlan, hj = P.dk(t) === P.dk(Date.now()); if (hj) { const rec = RevDay.today(); if (!rec) return null; const S = Object.keys(rec.s).map((f) => { const p = RevDay.part(rec, 'l', f); return { f, g: p.g / 6e4, left: p.hit ? 0 : Math.max(0, (p.g - p.d) / 6e4) }; }); return { S, g: S.reduce((n, x) => n + x.g, 0) }; }
    const p = RevDay.pool(P.dayItems0(t)); if (p.t < RevDay.SHORT) return null; const g = p.t * (1 - RevDay.W), V = [...p.v], sum = V.reduce((n, x) => n + x[1], 0); return { g, S: V.length ? V.map(([f, v]) => ({ f, g: (g * v) / sum, left: (g * v) / sum })) : [{ f: '*', g, left: g }] };
  },
  /* tira da fila o que cabe em `left` minutos; aceita passar um pouco para não cortar um tema */
  take(Q, f, left) { const out = []; let acc = 0; if (left < 0.5) return out; for (let i = 0; i < Q.length && acc < left - 0.4; ) { const u = Q[i]; if ((f !== '*' && u.sk !== f) || (out.length && acc + u.min > left + 1)) { i++; continue; } out.push(u); acc += u.min; Q.splice(i, 1); } return out; },
  /* temas da mesma matéria ficam juntos; a matéria com o tema mais urgente vem primeiro */
  group(L) { const o = [...new Set(L.map((u) => u.sk))]; return L.slice().sort((a, b) => o.indexOf(a.sk) - o.indexOf(b.sk)); },
  days() {
    let Q = this.queue(); const out = [], R = StudyReport, t0 = R.dayStart(Date.now()); for (let i = 0; i < 15 && out.length < this.MAXD; i++) { const t = R.addDays(t0, i) + 432e5; let b = null; try { b = this.budget(t); } catch (e) { logError(e, 'releitura: dia'); } const done = i ? [] : this.day().d, X = i ? [] : Q.filter((u) => u.x), xm = X.reduce((n, u) => n + u.min, 0); if (!i) Q = Q.filter((u) => !u.x); /* os trechos de hoje aparecem até serem lidos, mesmo com o tempo já feito */
      if (!b && !(i === 0)) continue; let L = X; if (b) for (const s of b.S.slice().sort((x, y) => (x.f === '*') - (y.f === '*'))) L.push(...this.take(Q, s.f, s.left - xm)); if (i && !L.length) continue; out.push({ t, i, g: b ? b.g : 0, off: !b, done, L: this.group(L) }); }
    out.rest = Q.length; return out;
  },
  dayName(d) { const x = new Date(d.t); return d.i === 0 ? 'Hoje' : d.i === 1 ? 'Amanhã' : RL_WL[(x.getDay() + 6) % 7] + ', ' + x.getDate(); },
  mn(m) { return String(Math.round(m * 2) / 2).replace('.', ',') + ' min'; },

  /* ---------- tela "Por dia" (dentro do RevUI) ---------- */
  paint(ui, fresh) {
    if (this._sig !== this.sig() && !this._busy) this.gather(() => ui.live() && ui.mode === 'dia' && ui.soon()); else if (this._busy) this._cb = () => ui.live() && ui.mode === 'dia' && ui.soon();
    const D = this.days(), all = D.flatMap((d) => d.L), n0 = D[0], y = ui.list.scrollTop; let u = all.find((x) => x.key === this.sel); if (!u) { u = all[0] || null; this.sel = u && u.key; }
    ui.names.innerHTML = ''; ui.names.append(el('span', { class: 'rr-h1' }, 'Releitura')); const adv = n0.L.length || n0.done.length ? null : D.find((d) => d.L.length); ui.page.classList.remove('no'); ui.list.innerHTML = '';
    const sub = (sk) => subjectOfNote('f:' + sk), go = n0.L.length ? el('button', { class: 'rr-go td-p', onclick: () => this.start(n0.L) }, el('span', { html: this.PLAY }), el('span', {}, el('b', {}, n0.done.length ? 'Continuar a releitura' : 'Começar a releitura'), el('small', {}, `${n0.L.length} ${n0.L.length === 1 ? 'tema' : 'temas'}, uns ${Math.max(1, Math.round(n0.L.reduce((n, x) => n + x.min, 0)))} min`))) : adv ? el('button', { class: 'rr-go sec td-p', onclick: () => this.start(adv.L) }, el('span', { html: this.PLAY }), el('span', {}, el('b', {}, 'Adiantar'), el('small', {}, `a releitura de ${this.dayName(adv).toLowerCase()}`))) : null; if (go) ui.list.append(go);
    if (this.prog) ui.list.append(el('p', { class: 'np-p rr-busy' }, `Lendo as suas notas: ${this.prog}`));
    for (const d of D) {
      ui.list.append(el('h3', { class: 'rr-d' }, this.dayName(d), el('small', {}, d.off ? 'sem revisão no plano' : d.done.length && !d.L.length ? `${Math.max(1, Math.round(d.done.reduce((n, x) => n + x.s, 0) / 60))} min lidos` : `${Math.max(1, Math.round(d.g))} min para reler`))); let last = null;
      for (const x of d.done) ui.list.append(el('div', { class: 'rr-u done', 'data-id': 'ok' + x.k }, el('i', { class: 'td-dot', style: { background: sub(x.sk).color } }), el('span', {}, el('b', {}, x.n), el('small', {}, sub(x.sk).name)), el('em', { html: tdSvg('check') })));
      for (const x of d.L) { const sb = sub(x.sk); if (last !== x.sk) { last = x.sk; ui.list.append(el('p', { class: 'rr-s' }, el('i', { class: 'td-dot', style: { background: sb.color } }), sb.name)); } ui.list.append(el('button', { class: 'rr-u td-p', 'data-id': x.key, 'aria-current': x === u ? 'true' : 'false', onclick: () => { if (this.sel === x.key) return; this.sel = x.key; ui.paint(); if (!Today.calm()) ui.main.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); } }, el('span', {}, el('b', {}, x.n), el('small', {}, this.why(x))), el('em', {}, this.mn(x.min)))); }
      if (!d.L.length && !d.off && !this.prog) ui.list.append(el('p', { class: 'np-p rr-ok' }, d.done.length ? 'Releitura de hoje feita.' : all.length ? 'O tempo de releitura de hoje já foi feito.' : 'Nada para reler: nenhum cartão esquecido, erro novo ou página recente.'));
    }
    if (D.rest && D.length) ui.list.append(el('p', { class: 'np-p rr-ok' }, `Mais ${D.rest} ${D.rest === 1 ? 'tema espera' : 'temas esperam'} vaga. A ordem muda conforme você acerta e erra.`)); ui.list.scrollTop = fresh ? 0 : y;
    const same = u && this._pv === u.key && ui.main.firstChild; if (same && !fresh) return; this._pv = u ? u.key : null; ui.main.innerHTML = ''; if (!u) { ui.main.append(ui.none(this.prog ? 'Procurando o que você esqueceu…' : 'Quando você não lembrar um cartão ou errar uma questão, a página do caderno aparece aqui.')); return; }
    ui.main.append(this.head(u), this.sheet(u, 1), el('div', { class: 'np-links ru-act' }, el('button', { class: 'td-p', onclick: () => this.open(u) }, iconEl('external'), u.q ? 'Abrir a questão' : 'Abrir na nota'), this.day().skip.includes(u.key) ? null : el('button', { class: 'td-p', onclick: () => this.skip(u, () => ui.live() && ui.paint()) }, iconEl('chevRight'), 'Deixar para outro dia')));
  },
  PLAY: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.86l10.6-6.8a1 1 0 0 0 0-1.72L9.5 4.34A1 1 0 0 0 8 5.2Z"/></svg>',
  skip(u, fn) { const R = this.day(this.dk(), true); R.skip.push(u.key); StudyTimer.saveLog(); fn(); Today.snack('Fica para outro dia', () => { R.skip = R.skip.filter((k) => k !== u.key); StudyTimer.saveLog(); fn(); }); },
  /* matéria, título e o que ele esqueceu (tocar no cartão mostra a resposta) */
  head(u) {
    const sb = subjectOfNote('f:' + u.sk), box = el('div', { class: 'rr-hd' }, el('p', { class: 'rr-sb' }, el('i', { class: 'td-dot', style: { background: sb.color } }), sb.name, u.q ? '' : el('small', {}, `página ${u.pi + 1}`)), el('h2', { class: 'rr-t' }, u.n));
    const ask = (f, b) => { const q = el('button', { class: 'rr-c td-p', 'aria-expanded': 'false', onclick: () => { const on = q.classList.toggle('open'); q.setAttribute('aria-expanded', String(on)); } }, el('b', {}, f), el('span', {}, el('span', {}, b))); q.style.setProperty('--sc', sb.color); return q; };
    if (u.x) { box.querySelector('small').textContent = (Store.heads[u.note] || {}).title || ''; if (u.x.tx) box.append(el('p', { class: 'rr-x' }, u.x.tx)); if ((u.x.qa || []).length) box.append(el('p', { class: 'rr-l' }, 'Depois de ler, responda sem olhar'), ...u.x.qa.map(([f, b]) => ask(f, b))); return box; }
    if (u.cards.length) box.append(el('p', { class: 'rr-l' }, u.cards.length === 1 ? 'Você não lembrou' : `Você não lembrou destes ${u.cards.length}`), ...u.cards.slice(0, 5).map((c) => ask(c.f, c.b)));
    if (u.qs.length) box.append(el('p', { class: 'rr-l' }, `Errou ${u.qs.length} ${u.qs.length === 1 ? 'questão' : 'questões'} deste tema`)); if (!u.cards.length && !u.qs.length) box.append(el('p', { class: 'rr-l' }, 'Matéria nova: a primeira volta é quando mais ajuda')); return box;
  },
  /* a página do caderno, com o trecho marcado, já rolada até ele */
  _nt: [],
  async note(id) { const o = this._nt.find((x) => x.id === id && x.v === (Store.heads[id] || {}).updated); if (o) return o.p; const p = Store.getNote(id); this._nt.unshift({ id, v: (Store.heads[id] || {}).updated, p }); this._nt.length = Math.min(this._nt.length, 2); return p; },
  sheet(u, small) {
    const box = el('div', { class: 'rr-pg np-sc' + (small ? ' sm' : '') }, el('small', { class: 'rr-w' }, 'Abrindo a página…')), fail = (t) => { box.innerHTML = ''; box.append(el('small', { class: 'rr-w' }, t)); };
    box._go = () => { const y = box._y ? box._y * box.firstChild.offsetHeight - box.clientHeight * 0.18 : 0; box.scrollTop = y > 90 ? y : 0; }; /* perto do alto: mostra a página desde o começo */
    (async () => {
      if (u.q) { const cv = await RevPlan.qImg(u.q, 1400); if (!cv) return fail('Sem imagem desta questão.'); box.innerHTML = ''; box.append(el('div', { class: 'rr-in' }, cv)); this.pinch(box); return; }
      const n = await this.note(u.note), p = n && n.pages.find((x) => x.id === u.pid); if (!p) return fail('Esta página não existe mais.');
      if (u.x) { const inn = el('div', { class: 'rr-in rr-xs' }); for (const [pid, a, b] of u.x.s) { const q = n.pages.find((x) => x.id === pid); if (!q) continue; inn.append(await renderPageCanvas(n, q, 1, { maxW: small ? 1100 : Math.min(2000, Math.round(900 * Math.max(1.5, devicePixelRatio || 1))), area: { x: 0, y: a * q.h, w: q.w, h: (b - a) * q.h } })); } box.innerHTML = ''; box.append(inn); this.pinch(box); return; }
      let area = null; const top = u.rects.length ? Math.min(...u.rects.map((r) => r.y)) : 0; if (n.mode !== 'infinite' && p.h > p.w * 2.4) { const h = p.w * 2.2, y = clamp(top - h * 0.3, 0, p.h - h); area = { x: 0, y, w: p.w, h }; } /* folha muito comprida: só a parte em volta do trecho */
      const cv = await renderPageCanvas(n, p, 1, { maxW: small ? 1100 : Math.min(2000, Math.round(760 * Math.max(1.5, devicePixelRatio || 1))), ...(area ? { area } : {}) }), A = area || { x: 0, y: 0, w: p.w, h: p.h }; if (!u.P.lines.length && n.mode === 'infinite') u.rects = [];
      const inn = el('div', { class: 'rr-in' }, cv, ...(n.mode === 'infinite' ? [] : u.rects.map((r) => el('i', { style: { left: ((r.x - A.x) / A.w) * 100 + '%', top: ((r.y - A.y) / A.h) * 100 + '%', width: (r.w / A.w) * 100 + '%', height: (r.h / A.h) * 100 + '%' } })))); box.innerHTML = ''; box.append(inn); this.pinch(box, n, p, A); box._y = u.rects.length && n.mode !== 'infinite' ? (top - A.y) / A.h : 0; requestAnimationFrame(box._go);
    })().catch((e) => { logError(e, 'releitura: página'); fail('Não consegui mostrar esta página.'); }); return box;
  },
  async open(u) {
    if (u.q) return Tec.openQ((RevPlan.qi(u.q) || {}).note, u.q); if (!Store.heads[u.note]) return toast('Essa nota não existe mais', 2000); await App.openNote(u.note); Editor.peek(); const i = Editor.note ? Editor.note.pages.findIndex((p) => p.id === u.pid) : -1; if (i < 0) return; setTimeout(() => { if (u.rects.length) Editor.flashRects(i, u.rects, true, 'keep'); else Editor.goToPage(i); }, 80);
  },

  /* v2.81.0 (pedido de 30/12/2026: "minha letra está pequena"): pinça amplia até 6×, um dedo arrasta, toque duplo amplia e volta. Ampliado, a parte à vista é
     desenhada de novo na resolução da tela (n, p, A = nota, folha e área; questão do PDF fica só com a imagem dela) */
  ZMAX: 6,
  pinch(box, n, p, A) {
    const inn = box.firstElementChild; let z = 1, g = null, hi = null, tk = 0, T = 0, tap = null; const at = (x, y) => { const r = box.getBoundingClientRect(), k = r.width / (box.offsetWidth || r.width) || 1; return [(x - r.left) / k, (y - r.top) / k]; };
    const set = (nz, fx, fy, cx, cy) => { z = nz; inn.style.width = z * 100 + '%'; box.scrollLeft = fx * inn.offsetWidth - cx; box.scrollTop = fy * inn.offsetHeight - cy; }, frac = (cx, cy) => [(box.scrollLeft + cx) / inn.offsetWidth, (box.scrollTop + cy) / inn.offsetHeight];
    const sharp = () => { clearTimeout(T); T = setTimeout(async () => {
      if (!box.isConnected || g) return; if (z < 1.3 || !n) { if (hi) hi.remove(); hi = null; return; } const W = inn.offsetWidth, H = inn.offsetHeight, m = 80, x0 = Math.max(0, box.scrollLeft - m), y0 = Math.max(0, box.scrollTop - m), x1 = Math.min(W, box.scrollLeft + box.clientWidth + m), y1 = Math.min(H, box.scrollTop + box.clientHeight + m), k = ++tk;
      try { const cv = await renderPageCanvas(n, p, 1, { maxW: Math.round((x1 - x0) * Math.min(2, devicePixelRatio || 1) * uiScale()), area: { x: A.x + (x0 / W) * A.w, y: A.y + (y0 / H) * A.h, w: ((x1 - x0) / W) * A.w, h: ((y1 - y0) / H) * A.h } }); if (k !== tk || !box.isConnected) return; cv.className = 'rr-hi'; Object.assign(cv.style, { left: (x0 / W) * 100 + '%', top: (y0 / H) * 100 + '%', width: ((x1 - x0) / W) * 100 + '%', height: ((y1 - y0) / H) * 100 + '%' }); if (hi) hi.remove(); hi = cv; inn.firstElementChild.after(cv); } catch (e) { logError(e, 'releitura: ampliar'); }
    }, 160); };
    const two = (e) => { const [a, b] = e.touches, c = at((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); return { d: Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)), c }; };
    box.addEventListener('touchstart', (e) => { if (e.touches.length !== 2) { if (e.touches.length > 2) g = null; return; } const t = two(e); tap = null; g = { d: t.d, z, f: frac(...t.c), c: t.c, nz: z, raf: 0 }; box.style.overflow = 'hidden'; }, { passive: true });
    box.addEventListener('touchmove', (e) => { if (!g || e.touches.length < 2) return; const t = two(e); g.nz = clamp((g.z * t.d) / g.d, 0.85, this.ZMAX); g.c = t.c; if (!g.raf) g.raf = requestAnimationFrame(() => { if (!g) return; g.raf = 0; set(Math.max(1, g.nz), ...g.f, ...g.c); }); }, { passive: true });
    const end = (e) => {
      if (g && e.touches.length < 2) { const q = g; g = null; cancelAnimationFrame(q.raf); set(q.nz < 1.06 ? 1 : q.nz, ...q.f, ...q.c); box.style.overflow = ''; sharp(); tap = null; return; }
      const c = e.changedTouches[0]; if (g || e.type !== 'touchend' || !c || e.touches.length) return; const now = performance.now(); if (tap && now - tap.t < 320 && Math.hypot(c.clientX - tap.x, c.clientY - tap.y) < 26 && Math.abs(box.scrollTop - tap.s) < 4) { tap = null; const q = at(c.clientX, c.clientY), f = frac(...q); set(z > 1.05 ? 1 : 2.5, ...f, ...q); sharp(); } else tap = { t: now, x: c.clientX, y: c.clientY, s: box.scrollTop };
    };
    box.addEventListener('touchend', end, { passive: true }); box.addEventListener('touchcancel', end, { passive: true }); box.addEventListener('scroll', () => { if (z > 1.05) sharp(); }, { passive: true }); box._z = () => z;
  },

  /* ---------- leitura em sequência ---------- */
  async begin() { /* direto do aviso ou do Hoje: junta os temas e começa */ if (this._sig !== this.sig()) { const H = this._u.size ? null : Progress.open('Escolhendo o que reler', { mini: true }); await this.gather(null); if (H) H.close(); } const L = this.days()[0].L; if (L.length) this.start(L); else RevUI.open({ mode: 'dia' }); },
  start(L) {
    if (this.run) this.close(); const E = {}, ic = (svg, t, fn) => el('button', { class: 'np-ib td-p', title: t, 'aria-label': t, html: svg, onclick: fn }); this.run = { L: L.slice(), i: 0, s: new Map(), E, ex: 0 };
    E.pos = el('b', {}); E.segs = el('div', { class: 'rr-segs', 'aria-hidden': 'true' }); E.tm = el('span', { class: 'rr-tm', role: 'status' }); E.bar = el('i', {}); E.st = el('div', { class: 'rr-st' }); E.nx = el('button', { class: 'rr-nx td-p', onclick: () => this.next() }); E.pv = ic(rlSvg('left'), 'Tema anterior', () => this.step(-1)); E.sk = el('button', { class: 'rr-b td-p', onclick: () => this.later() }, 'Outro dia'); E.op = el('button', { class: 'rr-b td-p', onclick: () => this.open(this.cur()) });
    E.root = el('div', { class: 'settings-page cf-page rr', 'aria-label': 'Releitura' }, el('header', { class: 'rr-top' }, ic(tdSvg('x'), 'Sair', () => this.close()), E.pos, E.segs, E.tm, typeof StudyTimer !== 'undefined' ? StudyTimer.widget() : null), el('div', { class: 'rr-bar' }, E.bar), E.st, el('footer', { class: 'rr-ft' }, E.pv, E.op, E.sk, el('span', { class: 'td-sp' }), E.nx));
    document.body.append(E.root); this._ck = Date.now(); clearInterval(this._iv); this._iv = setInterval(() => this.tick(), 1000); this.show(0);
  },
  cur() { return this.run && this.run.L[this.run.i]; },
  /* o cronômetro vai junto: revisão geral, ou a da matéria se ela tem revisão própria no plano de hoje */
  timer(u) { const T = StudyTimer; try { T.review('v', u.sk); if (!T.st.running) T.start(); } catch (e) { logError(e, 'releitura: cronômetro'); } },
  show(dir) {
    const R = this.run, E = R.E, u = this.cur(), nx = R.L[R.i + 1], sb = nx && subjectOfNote('f:' + nx.sk); this.timer(u); R.warn = (R.s.get(u.key) || 0) >= u.min * 60; Today.set(E.pos, `${R.i + 1} de ${R.L.length}`); E.segs.innerHTML = ''; R.L.forEach((x, i) => { const s = el('i', { class: i < R.i ? 'ok' : i === R.i ? 'at' : '' }); s.style.setProperty('--sc', subjectOfNote('f:' + x.sk).color); s.style.flexGrow = x.min; E.segs.append(s); });
    E.pv.disabled = R.i === 0; E.op.textContent = u.q ? 'Abrir a questão' : 'Abrir na nota'; E.nx.innerHTML = ''; E.nx.append(el('span', {}, el('b', {}, nx ? 'Li, próximo' : 'Li, terminar'), nx ? el('small', {}, (nx.sk !== u.sk ? sb.name + ': ' : '') + nx.n) : null)); E.nx.insertAdjacentHTML('beforeend', nx ? rlSvg('right') : tdSvg('check')); E.nx.classList.toggle('go', R.warn);
    const old = E.st.lastElementChild, v = el('div', { class: 'rr-v' }, el('section', { class: 'np-sc' }, this.head(u)), R.pre && R.pre.key === u.key ? R.pre.el : this.sheet(u)); const pg = v.lastElementChild; E.st.append(v); requestAnimationFrame(() => pg._go && pg._go()); R.pre = null; const dx = dir > 0 ? 1 : -1;
    if (old) { if (!dir || Today.calm()) old.remove(); else { const o = { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }; old.classList.add('out'); old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-60 * dx}px)`, opacity: 0 }], { ...o, fill: 'forwards' }); setTimeout(() => old.remove(), 250); v.animate([{ transform: `translateX(${90 * dx}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], o); } }
    if (nx) setTimeout(() => { if (this.run === R && R.L[R.i + 1] === nx && !R.pre) R.pre = { key: nx.key, el: this.sheet(nx) }; }, 900); this.tick(1);
  },
  /* conta só com a tela ligada e o cronômetro andando */
  tick(now) {
    const R = this.run, t = Date.now(), dt = Math.min(5, (t - (this._ck || t)) / 1000); this._ck = t; if (!R || R.end) return; const u = this.cur(), T = StudyTimer; if (!now && !document.hidden && T.st.running) R.s.set(u.key, (R.s.get(u.key) || 0) + dt); const s = R.s.get(u.key) || 0, m = u.min * 60, E = R.E, over = s >= m;
    Today.set(E.tm, !T.st.running ? 'pausado' : over ? 'tempo deste tema feito' : `${T.fmt(s * 1000)} de ${this.mn(u.min)}`); E.tm.classList.toggle('ok', over); E.bar.style.transform = `scaleX(${clamp(s / m, 0, 1)})`; if (over && !R.warn) { R.warn = true; E.nx.classList.add('go'); if (navigator.vibrate) navigator.vibrate(40); }
  },
  step(n) { const R = this.run; if (!R || R.i + n < 0 || R.i + n >= R.L.length) return; R.i += n; this.show(n); },
  /* lido: guarda, aprende o ritmo e segue; no fim, vê se ainda cabe mais algum tema no tempo de hoje */
  next() {
    const R = this.run, u = this.cur(); if (!R || !u) return; const S = Store.settings, s = Math.round(R.s.get(u.key) || 0), D = this.day(this.dk(), true), M = S.revRead || (S.revRead = {}); M[u.key] = Date.now(); const ks = Object.keys(M); if (ks.length > 900) ks.sort((a, b) => M[a] - M[b]).slice(0, ks.length - 900).forEach((k) => delete M[k]);
    if (u.words >= 25 && s >= 15 && s <= 720) S.rrWpm = Math.round(clamp(this.wpm() * 0.8 + 0.2 * clamp(u.words / (s / 60), 40, 300), 40, 300)); Store.saveSettings(); D.d = D.d.filter((x) => x.k !== u.key); D.d.push({ k: u.key, sk: u.sk, n: u.n, s, t: Date.now() }); StudyTimer.saveLog(); this._sig = this.sig();
    const rest = R.L.slice(R.i + 1).filter((x) => !this.day().d.some((y) => y.k === x.key)); if (rest.length) { if (!R.ex && this.over() && rest.reduce((n, x) => n + x.min, 0) > 2) return this.finish(rest); /* bateu o tempo de hoje: para aqui e oferece o resto */ return this.step(1); } if (!this.over()) { const have = new Set(R.L.map((x) => x.key)), more = this.days()[0].L.filter((x) => !have.has(x.key)); if (more.length) { R.L.push(...more); return this.step(1); } } this.finish();
  },
  over() { const rec = RevDay.today(); if (!rec) return true; return Object.keys(rec.s).every((f) => { const p = RevDay.part(rec, 'l', f); return p.hit || p.g - p.d < 45000; }); },
  later() { const R = this.run, u = this.cur(); if (!u) return; const D = this.day(this.dk(), true); if (!D.skip.includes(u.key)) D.skip.push(u.key); StudyTimer.saveLog(); R.L.splice(R.i, 1); if (!R.L.length || R.i >= R.L.length) { if (R.L.length) R.i = R.L.length - 1; return this.finish(); } this.show(1); },
  finish(rest = []) {
    const R = this.run, E = R.E, D = this.day().d, rec = RevDay.today(), s = D.reduce((n, x) => n + x.s, 0); R.end = 1; E.root.classList.add('end'); if (rec && !rest.length) for (const f of Object.keys(rec.s)) if (!rec.s[f].hl && !this.days()[0].L.length) RevDay.endRead(f); /* acabou a lista antes do tempo: a meta fecha no que foi lido */ StudyTimer._pg = StudyTimer._gh = null;
    const nd = this.days().find((d) => d.i > 0), left = nd ? nd.L.length : 0; E.st.innerHTML = ''; const box = el('div', { class: 'rr-end' }, el('p', { class: 'rr-big' }, el('b', {}, String(D.length)), D.length === 1 ? 'tema relido' : 'temas relidos'), el('p', { class: 'rr-l' }, `${Math.max(1, Math.round(s / 60))} min de releitura hoje${rest.length ? ', o tempo do plano' : ''}.` + (left ? ` ${this.dayName(nd)}: ${left} ${left === 1 ? 'tema' : 'temas'}.` : '')), el('div', { class: 'rr-ls' }, ...D.map((x) => el('div', {}, el('i', { class: 'td-dot', style: { background: subjectOfNote('f:' + x.sk).color } }), el('b', {}, x.n), el('small', {}, StudyTimer.fmt(x.s * 1000)))))), more = rest.length ? rest : this.days()[0].L;
    box.append(el('div', { class: 'rr-ebs' }, el('button', { class: 'rr-nx go td-p', onclick: () => this.close() }, 'Concluir'), more.length ? el('button', { class: 'rr-b td-p', onclick: () => { this.close(); this.start(more); this.run.ex = 1; } }, `Ler mais ${more.length === 1 ? 'um tema' : more.length + ' temas'}`) : null)); E.st.append(box); if (!Today.calm()) box.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' });
  },
  close() { const R = this.run; clearInterval(this._iv); this.run = null; if (R) { if (App._held) App._held = App._held.filter((x) => x !== R.E.root); R.E.root.remove(); } this._pv = null; if (RevUI.live()) RevUI.paint(); if (typeof Today !== 'undefined') Today.refresh(); },
};
