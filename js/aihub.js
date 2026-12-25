'use strict';
/* ===== v2.33.0: aba "IA e flashcards" (protótipo P, escolhido pelo usuário em 22/12/2026) =====
   Três partes com os nomes grandes em cima: Orientação (o que revisar, com passos de marcar), Cartões (como está a memória, os que
   travam, as matérias e a lista de cada uma) e Pedidos (o que dá para pedir ao Claude). Estudar cartões continua só pelo Hoje.
   Um pedido tem um botão só, que muda: "Enviar e abrir o Claude" → "Colar resposta" → abrir o resultado. O material sai por
   AIFiles.put (arquivo fixo no Drive) e volta por AITools.take (reconhece o tipo). Meta 'aiReq' = {w: pedido em espera {k, at, sent, why},
   done: {k: quando a resposta chegou}}; passos feitos ficam em 'coach'.done {'prioridade-ação': ms | 0}.
   #iaRoot é um só: mora em #ai (aba) ou numa página por cima (open com uma nota ou outra tela aberta). */
const IA_IC = {
  undo: '<path d="M9 6L4 11l5 5M4.500 11H14a5.500 5.500 0 0 1 0 11h-2"/>', pause: '<path d="M9 6v12M15 6v12"/>', skip: '<path d="M5 5l9 7-9 7zM19 5v14"/>', next: '<path d="M4 6h16M4 12h10M4 18h10M17 15l3 3-3 3"/>',
  spark: '<path d="M12 4l1.800 5.200L19 11l-5.200 1.800L12 18l-1.800-5.200L5 11l5.200-1.800z"/>', paste: '<path d="M9 5H6v16h12V5h-3M9 3h6v4H9z"/>', send: '<path d="M4 12l16-8-5 16-4-6zM11 14l9-10"/>', way: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.500 8.500l-2 5-5 2 2-5z"/>',
  toc: '<path d="M5 6h14M9 12h10M9 18h10M5 12h.01M5 18h.01"/>', target: '<path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/>', plan: '<path d="M5 6h14v14H5zM5 10h14M9 3.500V7M15 3.500V7"/>', cloud: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.500 4.300 4.300 0 0 0 7 18z"/>',
  help: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500h.01"/>', find: '<path d="M15.500 15.500L20 20M17 10.500a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0"/>', gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10M18 7a2 2 0 1 1-4 0a2 2 0 0 1 4 0M10 17a2 2 0 1 1-4 0a2 2 0 0 1 4 0"/>', copy: '<path d="M9 9h11v11H9zM15 9V4H4v11h5"/>',
};
const iaSvg = (n) => (IA_IC[n] ? `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IA_IC[n]}</svg>` : rlSvg(n));
const AIHub = {
  view: 'ori', sub: null, filt: 0, card: null, q: '', day: 0, task: 'rev', job: null, ok: null, open1: null,
  pk: {}, /* escolhas de cada pedido: {k: Set} (matérias ou notas) */
  M: { C: null, R: {}, Q: null, P: {} }, _pg: new Map(),
  CLAUDE: 'https://claude.ai/new', FIRM: 21, STUCK: 4,
  /* g = grupo (0 revisar, 1 notas, 2 planejar); pick: 'fc' matérias + erros, 'sb' matérias, 'nt' notas por matéria, 'pdf' */
  TASKS: [
    { g: 0, k: 'rev', ic: 'way', n: 'Orientação de revisão', d: 'O Claude lê seus erros, acertos, tempo e notas, e diz o que revisar primeiro.' },
    { g: 0, k: 'fc', ic: 'cards', n: 'Flashcards', d: 'Cartões novos, feitos das suas notas e do que você errou. O que já virou cartão não vai de novo.', pick: 'fc', pt: 'De onde tirar os cartões' },
    { g: 0, k: 'simulado', ic: 'target', n: 'Simulado', d: 'Itens de Certo ou Errado feitos das suas notas, nos assuntos em que você mais erra.', pick: 'sb', pt: 'Matérias, as piores já marcadas' },
    { g: 0, k: 'resumo', ic: 'note', n: 'Resumo das notas', d: 'Entra como página nova no fim de cada nota.', pick: 'nt', pt: 'Notas de quais matérias' },
    { g: 1, k: 'ocr', ic: 'eye', n: 'Corrigir a leitura da letra', d: 'Arruma o que o app leu errado da sua escrita. Melhora a busca, os cartões e os resumos.', pick: 'nt', pt: 'Notas de quais matérias' },
    { g: 1, k: 'sumario', ic: 'toc', n: 'Sumário das notas', d: 'Põe títulos nas páginas onde começa um assunto novo.', pick: 'nt', pt: 'Notas de quais matérias' },
    { g: 2, k: 'plano', ic: 'plan', n: 'Ajuste do plano', d: 'Sugere quanto tempo dar a cada matéria. O plano não muda sozinho.' },
    { g: 2, k: 'semana', ic: 'chart', n: 'Resumo da semana', d: 'O que melhorou, o que piorou e onde focar.' },
    { g: 2, k: 'edital', ic: 'book', n: 'Edital do concurso', d: 'Você escolhe o PDF, e o Claude monta o peso das matérias e os assuntos que mais caem.', pick: 'pdf' },
  ],
  T(k) { return this.TASKS.find((t) => t.k === k); },
  ago(t) { const d = Math.round((StudyReport.dayStart(Date.now()) - StudyReport.dayStart(t)) / 864e5); return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`; },
  pl(n, a, b) { return `${n} ${n === 1 ? a : b}`; },
  drv() { return typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth(); },
  file(k) { return k === 'rev' ? Coach.FILE : k === 'fc' ? 'traco-flashcards.txt' : AITools.FILE; },
  cmd(k) { return `Leia no meu Google Drive o arquivo "${this.file(k)}" (pasta Traço Notas › IA) inteiro e siga as instruções que estão no começo dele. Responda só com o bloco JSON pedido lá.`; },

  /* ---------- montagem ---------- */
  root() {
    if (this.el) return this.el; const E = (this.E = {});
    E.tabs = el('nav', { class: 'shf-tabs', 'aria-label': 'Partes' }); for (const [k, n] of [['ori', 'Orientação'], ['car', 'Cartões'], ['ped', 'Pedidos']]) E.tabs.append(el('button', { class: 'shf-tab', 'data-v': k, onclick: () => this.go(k) }, n));
    E.back = el('button', { class: 'td-more td-p', title: 'Voltar aos cartões', 'aria-label': 'Voltar aos cartões', html: rlSvg('left'), onclick: () => this.back() }); E.dot = el('i', { class: 'td-dot' }); E.h1 = el('h1', {}); E.tit = el('div', { class: 'shf-title hidden' }, E.back, E.dot, E.h1);
    E.find = el('input', { type: 'search', class: 'ia-find hidden', placeholder: 'Buscar nos cartões', oninput: debounce(() => { this.q = E.find.value; this.card = null; this.paint(); }, 200) }); E.main = el('button', { class: 'rl-btn td-p ia-main' });
    E.mv = el('div', { class: 'rl-mv' }); E.sc = el('div', { class: 'rl-sc' }, el('div', { class: 'rl-cl' }, E.mv)); E.bar = el('div', { class: 'shf-sel', role: 'toolbar', 'aria-label': 'Cartão' });
    this.el = el('div', { id: 'iaRoot', class: 'rl ia' }, el('header', { class: 'rl-head' }, E.tabs, E.tit, E.find, E.main, el('button', { class: 'td-more td-p', title: 'Mais opções', 'aria-label': 'Mais opções', html: tdSvg('dots'), onclick: (e) => this.menu(e.currentTarget) })), E.sc, E.bar);
    return this.el;
  },
  shown() { return !!this.el && this.el.isConnected && this.el.offsetParent !== null; },
  open(view, o = {}) {
    const L = Library; this.root(); if (view) this.view = view; Object.assign(this, { sub: null, card: null, q: '' }, o); this.E.sc.scrollTop = 0;
    if (!$('#library').classList.contains('hidden') && !$('body > .settings-page')) { L.selecting = false; L.selected.clear(); L.query = ''; $('#libSearch').value = ''; $('.lib-top .search').classList.remove('open'); L.view = 'ia'; L.render(); return; }
    if (this._page) this._page.remove(); const back = el('button', { class: 'cbtn round', title: 'Voltar', html: icon('arrowLeft'), onclick: () => { if (this.back()) return; this._page.remove(); this._page = null; if (L.view === 'ia') L.render(); } });
    this._page = el('div', { class: 'settings-page rl-page' }, el('header', { class: 'sp-head' }, back, el('h1', {}, 'IA e flashcards'), StudyTimer.widget(true)), this.root()); document.body.append(this._page); this.refresh();
  },
  /* chamado pelo Library.render */
  render() {
    if (this._page) { if (App._held) App._held = App._held.filter((x) => x !== this._page); this._page.remove(); this._page = null; }
    const h = $('#ai'), r = this.root(); if (r.parentNode !== h) h.append(r); clearTimeout(this._rf); if (!this._ld) return this.refresh(); this.paint(); this._rf = setTimeout(() => this.refresh(), 340); /* relê depois da entrada: repintar no meio dela travava */
  },
  async refresh() {
    if (!this.el || !this.el.isConnected) return; const g = async (k, d) => { try { return (await DB.get('meta', k)) || d; } catch (_) { return d; } };
    try { await Cards.load(); await AI.init(); const [C, R, Q, P] = await Promise.all([g('coach', null), g('aiRes', {}), g('aiQuiz', null), g('aiReq', {})]); this.M = { C, R, Q, P }; this._ld = 1; this.paint(); if (C && C.d) this.pages(C.d); } catch (e) { logError(e, 'aba IA'); }
    if (typeof RevPlan !== 'undefined' && !RevPlan.qiReady()) RevPlan.loadQ().then((ch) => { if (ch && this.shown()) this.paint(); }).catch(() => {});
  },
  async saveP() { await DB.put('meta', this.M.P, 'aiReq'); },
  go(v, o = {}) { const K = ['ori', 'car', 'ped'], d = K.indexOf(v) - K.indexOf(this.view); if (!d && !this.sub && !Object.keys(o).length) return; Object.assign(this, { view: v, sub: null, card: null, q: '' }, o); this.paint(d || -1, 0); },
  back() { if (this.card) { this.card = null; this.paint(); return true; } if (this.sub != null) { this.sub = null; this.q = ''; this.paint(-1, this._y || 0); this.E.sc.scrollTop = this._y || 0; Slide.fix(); return true; } return false; },
  paint(dir, top) {
    const E = this.E, V = this.view, sub = V === 'car' && this.sub != null; if (!this._ld) return; const sl = dir && Slide.begin(E.mv, top);
    try {
      for (const b of E.tabs.children) Shelf.cur(b, b.dataset.v === V); E.tabs.classList.toggle('hidden', sub); E.tit.classList.toggle('hidden', !sub); E.find.classList.toggle('hidden', !sub); if (E.find.value !== this.q && document.activeElement !== E.find) E.find.value = this.q;
      const [ic, t, fn] = V === 'car' ? ['spark', 'Gerar cartões', () => this.ask('fc')] : V === 'ped' ? ['paste', 'Colar resposta', () => this.paste()] : ['redo', this.M.C ? 'Pedir outra' : 'Pedir orientação', () => this.ask('rev')]; E.main.innerHTML = iaSvg(ic); E.main.append(el('span', {}, t)); E.main.onclick = fn; E.main.classList.toggle('hidden', sub);
      const w = V !== 'ped' && !sub && this.M.P.w, B = el('div', {}); if (w) B.append(el('div', { class: 'ia-wait' }, el('i', {}), el('span', {}, el('b', {}, this.T(w.k).n), ' espera a resposta do Claude'), this.btn('paste', 'Colar resposta', () => this.paste(), 'soft')));
      B.append(sub ? this.vSub() : V === 'car' ? this.vCar() : V === 'ped' ? this.vPed() : this.vOri()); E.mv.replaceChildren(B); this.paintBar();
    } catch (e) { logError(e, 'aba IA'); } if (sl) Slide.run(dir);
  },
  btn(ic, t, fn, cls = '') { const b = el('button', { class: 'rl-btn td-p ' + cls, onclick: (e) => fn(e.currentTarget) }); b.innerHTML = ic ? iaSvg(ic) : ''; if (!ic) b.classList.add('txt'); b.append(el('span', {}, t)); return b; },
  /* o que é raro fica aqui */
  menu(b) {
    const car = this.view === 'car', w = this.M.P.w, L = [];
    if (this._txt && w) L.push({ label: 'Copiar o pedido inteiro', svg: iaSvg('copy'), run: async () => toast((await this.copy(this._txt)) ? 'Pedido inteiro copiado. Cole numa conversa nova do Claude.' : 'Não deu para copiar', 3000) }, '-');
    if (car && Cards.D.list.length) L.push({ label: 'Buscar em todos os cartões', svg: iaSvg('find'), run: () => this.openSub('*') });
    if (car && Cards.D.list.length && !(this.sub || '').startsWith('*')) L.push({ label: this.sub ? 'Estudo livre desta matéria' : 'Estudo livre', svg: tdSvg('cards'), run: () => Cards.study(this.sub, { free: 1 }) });
    L.push({ label: 'Releitura por dia', svg: tdSvg('hist'), run: () => RevPlan.recent() }, { label: 'Arquivos no Drive', svg: iaSvg('cloud'), run: () => this.files() }, { label: 'Como funciona', svg: iaSvg('help'), run: () => Cards.help() }, { label: 'Ajustes', svg: iaSvg('gear'), run: () => this.settings() });
    if (car) { L.push('-'); if (Cards.D.list.length) L.push({ label: 'Recomeçar os cartões do zero', svg: tdSvg('bin'), danger: true, run: () => Cards.resetAll() }); L.push({ label: 'Restaurar a cópia dos cartões', svg: iaSvg('undo'), run: () => Cards.restoreBak() }); }
    menu(b, L);
  },
  files() {
    const row = (k, n) => { const f = typeof Drive !== 'undefined' && Drive.entry('aif:' + this.file(k)); return el('div', { class: 'stg-row' }, el('span', {}, n, el('small', {}, this.file(k))), el('b', {}, f && f.at ? `${this.ago(f.at)}, ${AIFiles.kb(f.bytes || f.size || 0)}` : 'nunca enviado')); };
    openModal({ title: 'Arquivos no Drive', body: el('div', {}, el('p', { class: 'muted' }, this.drv() ? 'Ficam em Traço Notas › IA. São sempre os mesmos três, reescritos a cada pedido.' : 'O Drive não está conectado. Sem ele, o app copia o pedido inteiro para você colar no Claude.'), el('div', { class: 'stg' }, row('rev', 'Orientação'), row('fc', 'Flashcards'), row('ocr', 'Os outros pedidos'))), buttons: [{ label: 'Fechar', cls: 'primary' }] });
  },
  settings() { const sec = Cards.settingsSection(), h = sec.querySelector('h3'); if (h) h.remove(); openModal({ title: 'Ajustes da IA e dos cartões', wide: true, body: sec, buttons: [{ label: 'Fechar', cls: 'primary', action: () => { this.refresh(); } }] }); },

  /* ---------- Orientação ---------- */
  /* número da página de cada passo "reler" (lê as notas uma vez, depois da tela pronta) */
  async pages(d) {
    const N = new Set(); for (const p of d.prioridades || []) for (const a of p.acoes || []) if (a.tipo === 'pagina') { const [, n, g] = String(a.k || '').split(':'); if (Store.heads[n] && !this._pg.has(n + ':' + g)) N.add(n); }
    if (!N.size) return; for (const id of N) { try { const n = await Store.getNote(id); if (n) n.pages.forEach((p, i) => this._pg.set(id + ':' + p.id, i + 1)); } catch (_) {} } if (this.shown() && this.view === 'ori') this.paint();
  },
  steps() {
    const C = this.M.C, d = C.d, rev = typeof Tec !== 'undefined' ? Tec.rev() : new Map(), QA = (StudyTimer.log && StudyTimer.log.qa) || [], since = new Set(QA.filter((x) => x[0] >= C.at && x[8]).map((x) => x[8]));
    return (d.prioridades || []).map((p, i) => { const sb = Coach.subjByName(p.materia);
      return { p, sb, acts: (p.acoes || []).map((a, j) => { const id = i + '-' + j, o = { id, t: a.txt || '', n: '', ic: 'book', go: null, auto: false };
        if (a.tipo === 'questoes') { const L = (Array.isArray(a.k) ? a.k : [a.k]).map((k) => { const q = String(k || '').replace(/^q:/, ''), r = rev.get(q), qi = typeof RevPlan !== 'undefined' ? RevPlan.qi(q) : null, note = (r && r.note) || (qi && qi.note); return note ? { q, note, num: (r && r.num) || (qi && qi.num) || '', ass: (r && r.ass) || (qi && qi.ass) || '', ok: since.has(q) } : null; }).filter(Boolean), f = L.filter((x) => x.ok).length;
          o.ic = 'redo'; o.t = o.t || 'Refazer estas questões'; if (L.length) { o.qs = L; o.auto = f === L.length; o.n = f ? `${f} de ${L.length} feitas` : this.pl(L.length, 'questão', 'questões'); o.go = () => { if (L.length === 1) return Tec.openQ(L[0].note, L[0].q); this.open1 = this.open1 === id ? null : id; this.paint(); }; } }
        else if (a.tipo === 'pagina') { const [, n, g] = String(a.k || '').split(':'), h = Store.heads[n], pg = this._pg.get(n + ':' + g); o.ic = 'note'; o.t = o.t || (h ? h.title : 'Reler a página'); if (h) { o.n = (h.title || 'Nota') + (pg ? ', página ' + pg : ''); o.go = () => this.toPage(n, g); } }
        else if (a.tipo === 'flashcards') { const n = sb ? Cards.D.list.filter((c) => c.sb === sb.key && !c.sus).length : 0; o.ic = 'cards'; o.t = o.t || 'Rever os cartões'; if (n) { o.n = this.pl(n, 'cartão', 'cartões'); o.go = () => this.openSub(sb.key); } }
        else if (sb && typeof RevPlan !== 'undefined') { o.go = () => RevPlan.open(sb.key); }
        const dn = (C.done || {})[id]; o.on = dn != null ? !!dn : o.auto; return o; }) }; });
  },
  async toPage(nid, pid) { await App.openNote(nid); Editor.peek(); const i = Editor.note ? Editor.note.pages.findIndex((p) => p.id === pid) : -1; if (i >= 0) Editor.goToPage(i); },
  tag(sb) { if (!sb) return ''; try { const q = Report.acc().map.get(sb.key), w = typeof PFoco !== 'undefined' ? PFoco.folderW(sb.name) : null; return [q && q.n >= 5 ? q.p + '% de acerto' : '', w != null && RL_CAI[w] ? RL_CAI[w] : ''].filter(Boolean).join(', '); } catch (_) { return ''; } },
  /* dia do plano da resposta → data (contada do dia em que ela chegou) */
  dayOf(lab, at) {
    const s = String(lab || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), d0 = StudyReport.dayStart(at), R = StudyReport; if (/^hoje/.test(s)) return d0; if (/^depois de amanha/.test(s)) return R.addDays(d0, 2); if (/^amanha/.test(s)) return R.addDays(d0, 1);
    const m = /^dia (\d)\b/.exec(s); if (m) return R.addDays(d0, m[1] - 1); const w = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'].findIndex((x) => s.startsWith(x)); return w < 0 ? null : R.addDays(d0, (w - new Date(d0).getDay() + 7) % 7);
  },
  vOri() {
    const C = this.M.C; if (!C || !C.d) return el('div', { class: 'rl-v ia-0' }, el('p', { class: 'rl-say' }, 'O que revisar primeiro?'), el('p', { class: 'rl-sub' }, 'O Claude olha seus erros, acertos, tempo de estudo, cartões e notas, e devolve as prioridades com os passos de cada uma.'), this.btn('way', 'Pedir orientação', () => this.ask('rev'), 'go'));
    const d = C.d, S = this.steps(), all = S.flatMap((x) => x.acts), big = el('b', {}), of = el('span', {}), cnt = () => { const n = all.filter((a) => a.on).length; big.textContent = n; of.textContent = `de ${this.pl(all.length, 'passo feito', 'passos feitos')}`; }; cnt();
    const step = (a) => { const n = el('div', { class: 'ia-st' }), upd = () => { n.classList.toggle('on', a.on); tk.setAttribute('aria-pressed', a.on); tk.setAttribute('aria-label', (a.on ? 'Desmarcar: ' : 'Marcar como feito: ') + a.t); }, tk = el('button', { class: 'ia-tk', onclick: () => { a.on = !a.on; (C.done = C.done || {})[a.id] = a.on ? Date.now() : 0; DB.put('meta', C, 'coach').then(() => { if (typeof Drive !== 'undefined' && Drive.configured() && Drive.later) Drive.later(20000); }).catch((e) => logError(e, 'orientação')); upd(); cnt(); if (!Today.calm() && big.animate) big.animate([{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); } }, el('i', { html: tdSvg('check') }));
      const g = el(a.go ? 'button' : 'div', { class: 'ia-sb' + (a.go ? ' td-p' : ''), onclick: a.go }); g.innerHTML = iaSvg(a.ic); g.append(el('span', {}, a.t), a.n ? el('small', {}, a.n) : ''); n.append(tk, g); upd();
      return a.qs && this.open1 === a.id ? [n, el('div', { class: 'ia-qs' }, ...a.qs.map((x) => el('button', { class: 'td-p' + (x.ok ? ' ok' : ''), onclick: () => Tec.openQ(x.note, x.q) }, el('b', {}, 'Questão ' + x.num), el('span', {}, x.ass), x.ok ? el('small', {}, 'feita') : null)))] : [n]; };
    const now = Date.now(), t0 = StudyReport.dayStart(now), q = ((StudyTimer.log && StudyTimer.log.qa) || []).filter((x) => x[0] >= C.at).length, ms = StudyReport.within(C.at, now).reduce((s, x) => s + x[1], 0);
    const PL = (d.plano || []).map((x) => ({ x, t: this.dayOf(x.dia, C.at) })), old = PL.length && PL.every((x) => x.t != null && x.t < t0);
    const days = PL.map(({ x, t }) => { const k = t == null ? null : Math.round((t - t0) / 864e5); return el('div', { class: 'ia-dy' + (k === 0 ? ' now' : k != null && k < 0 ? ' old' : '') }, el('b', {}, k == null ? x.dia || '' : k === 0 ? 'Hoje' : k === 1 ? 'Amanhã' : RL_WL[(new Date(t).getDay() + 6) % 7]), el('div', {}, ...(x.itens || []).map((s) => el('p', {}, s)))); });
    return el('div', { class: 'rl-2 ia-o' }, el('section', {}, el('p', { class: 'rl-big' }, big, of), el('p', { class: 'rl-say' }, d.resumo || ''),
      ...S.map(({ p, sb, acts }) => el('div', { class: 'ia-pr' }, el('h2', {}, el('i', { class: 'td-dot', style: { background: sb ? sb.color : 'var(--muted)' } }), p.materia || 'Geral', el('small', {}, this.tag(sb))), p.por_que ? el('p', {}, p.por_que) : null, ...acts.flatMap(step)))),
    el('section', {}, PL.length ? el('h2', {}, 'Próximos dias') : null, old ? el('p', { class: 'rl-sub' }, 'Os dias sugeridos já passaram. Vale pedir outra.') : el('div', {}, ...days), el('h2', { class: 'ia-h' }, 'Desde esta resposta'), el('p', { class: 'rl-sub' }, `Recebida ${this.ago(C.at)}. ` + (q || ms >= 6e4 ? `Desde então você ${q ? `fez ${this.pl(q, 'questão', 'questões')}` : ''}${q && ms >= 6e4 ? ' e ' : ''}${ms >= 6e4 ? 'estudou ' + Report.fm(ms) : ''}.` : 'Ainda sem estudo registrado depois dela.'))));
  },

  /* ---------- Cartões ---------- */
  stage(c) { return c.r + c.l === 0 ? 2 : (c.fs || c.iv || 0) >= this.FIRM && c.due > Date.now() - 864e5 * 30 ? 0 : 1; },
  /* % lembrados: últimos 30 dias (D.log, desde a v2.33.0); com menos de 30 respostas, o total desde o começo */
  kept() {
    const D = Cards.D, t0 = Cards.d0(Date.now()); let n = 0, ok = 0; for (let i = 0, t = t0; i < 30; i++, t = StudyReport.addDays(t, -1)) { const x = D.log && D.log[Cards.dk(t + 432e5)]; if (x) { n += x[0]; ok += x[1]; } }
    if (n >= 30) return { p: Math.round((ok / n) * 100), t: 'lembrados nos últimos 30 dias' }; n = ok = 0; for (const c of D.list) { n += (c.r || 0) + (c.l || 0); ok += c.r || 0; } return n >= 10 ? { p: Math.round((ok / n) * 100), t: 'lembrados até agora' } : null;
  },
  stuck() { return Cards.D.list.filter((c) => !c.sus && (c.l || 0) >= Math.max(this.STUCK, c.lk || 0)).sort((a, b) => b.l - a.l); }, /* lk = só avisa de novo a partir deste número de erros */
  vCar() {
    const D = Cards.D, L = D.list.filter((c) => !c.sus), pl = this.pl; const batch = D.batch ? el('div', { class: 'ia-wait' }, el('i', {}), el('span', {}, el('b', {}, 'Cartões sendo gerados'), ` desde ${Report.hm(D.batch.t)}` + (D.batch.cnt ? `, ${D.batch.cnt.succeeded || 0} de ${D.batch.n} prontos` : '')), this.btn('redo', 'Conferir agora', () => Cards.poll(true), 'soft')) : null;
    if (!D.list.length) return el('div', { class: 'rl-v ia-0' }, batch, el('p', { class: 'rl-say' }, 'Nenhum cartão ainda'), el('p', { class: 'rl-sub' }, 'O Claude faz os cartões das suas notas e das questões que você errou. Para estudar, eles aparecem no Hoje.'), this.btn('spark', 'Gerar cartões', () => this.ask('fc'), 'go'));
    const K = this.kept(), say = !K ? 'Ainda sem respostas para medir' : K.p >= 89 ? 'Acima da meta de 85%' : K.p >= 81 ? 'Perto da meta de 85%' : 'Abaixo da meta de 85%';
    const R = StudyReport, t0 = Cards.d0(Date.now()), day = []; { const all = Cards.todo(null, true); for (let i = 0; i < 14; i++) { const a = R.addDays(t0, i), b = R.addDays(t0, i + 1); day.push({ a, n: i ? L.filter((c) => c.r + c.l > 0 && !Cards.skd(c) && c.due >= a && c.due < b).length : all.rev.length + all.nw.length, cap: i ? Cards.capOn(a + 432e5) : Cards.quotaLeft(null) }); } }
    const caps = Math.max(1, ...day.map((d) => d.cap)), mx = Math.max(1, Math.min(Math.max(...day.map((d) => d.n), caps), Math.max(caps * 2.5, ...day.slice(1).map((d) => d.n)))) * 1.04, H = 132, bars = el('div', { class: 'rl-bars ia-bars', role: 'group', 'aria-label': 'Cartões por dia' }), read = el('p', { class: 'rl-read', 'aria-live': 'polite' });
    const nm = (i) => (i ? RL_WL[(new Date(day[i].a).getDay() + 6) % 7] : 'Hoje'), sel = () => { const i = this.day, d = day[i]; [...bars.children].forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); }); read.innerHTML = ''; read.append(el('b', {}, `${nm(i)}${i > 6 ? ' da outra semana' : ''}: ${pl(d.n, 'cartão', 'cartões')}${d.n ? `, uns ${Math.max(1, Math.round((d.n * Cards.pace()) / 60))} min` : ''}.`), ' ', d.n > d.cap ? `${pl(d.n - d.cap, 'passa', 'passam')} do seu tempo de revisão e ${d.n - d.cap === 1 ? 'fica' : 'ficam'} para depois.` : i || !d.n ? '' : 'Para estudar, comece pelo Hoje.'); };
    day.forEach((d, i) => bars.append(el('button', { 'aria-label': `${nm(i)}: ${d.n} cartões`, onclick: () => { this.day = i; sel(); } }, el('span', { class: 'rl-bg' }), el('span', { class: 'rl-st' }, el('i', { class: d.n > mx ? 'cut' : '', style: { height: (Math.min(1, d.n / mx) * H || 0) + 'px' } })), el('u', { style: { bottom: 30 + (Math.min(d.cap, mx) / mx) * H - 1 + 'px', opacity: d.cap ? 0.75 : 0 } }), el('small', {}, i ? RL_WD[(new Date(d.a).getDay() + 6) % 7] : 'hoje'))));
    const scrub = (e) => { if (e.type === 'pointermove' && !e.buttons) return; const b = bars.getBoundingClientRect(), i = clamp(Math.floor(((e.clientX - b.left) / b.width) * 14), 0, 13); if (i !== this.day) { this.day = i; sel(); } }; bars.addEventListener('pointerdown', scrub); bars.addEventListener('pointermove', scrub); sel();
    const st = this.stuck(), cx = L.filter((c) => Cards.ctxDep(c)).length, put = async (c, o, msg) => { const old = {}; for (const k in o) old[k] = c[k]; Object.assign(c, o); await Cards.save(); this.paint(); Today.snack(msg, async () => { for (const k in old) if (old[k] == null) delete c[k]; else c[k] = old[k]; await Cards.save(); this.paint(); }); };
    const S = [...this.subs().values()], big = Math.max(...S.map((s) => s.n)), leg = ['Firme', 'Aprendendo', 'Novo'];
    return el('div', {}, batch, el('div', { class: 'rl-2' }, el('section', {}, el('p', { class: 'rl-big' }, el('b', {}, K ? K.p + '%' : String(L.length)), el('span', {}, K ? K.t : 'cartões guardados')), el('p', { class: 'rl-say' }, say), el('p', { class: 'rl-sub' }, `${pl(L.length, 'cartão guardado', 'cartões guardados')}. A marca é o que cabe no seu tempo de revisão.`), bars, read),
      el('section', {}, el('h2', {}, 'Estão travando'), st.length ? null : el('p', { class: 'rl-sub' }, 'Nenhum cartão travando agora.'), ...st.slice(0, 2).map((c) => el('div', { class: 'ia-lk' }, el('b', {}, c.f), el('p', {}, `Errado ${c.l} vezes, ${Cards.subj(c).name}`), el('div', {}, this.btn('pen', 'Reescrever', () => { const f = c.f + c.b; Cards.edit(c, () => { if (c.f + c.b !== f) { c.lk = (c.l || 0) + 3; Cards.save(); } this.refresh(); }); }, 'soft'), this.btn('', 'Suspender', () => put(c, { sus: 1 }, 'Cartão suspenso')), this.btn('', 'Depois', () => put(c, { lk: (c.l || 0) + 1 }, 'O aviso volta se você errar de novo'))))),
        st.length > 2 ? el('p', { class: 'rl-sub' }, `E mais ${st.length - 2}. Aparecem aqui conforme você resolve estes.`) : null, cx ? el('div', { class: 'ia-lk' }, el('b', {}, `${pl(cx, 'cartão depende', 'cartões dependem')} do texto da prova`), el('p', {}, 'Falam em "no texto" ou "o trecho", e sozinhos não fazem sentido.'), el('div', {}, this.btn('eye', 'Ver', () => this.openSub('*ctx'), 'soft'))) : null)),
    el('div', { class: 'rl-h2 ia-mh' }, el('h2', {}, 'Matérias'), el('span', { class: 'td-sp' }), ...leg.map((n, i) => el('small', { class: 'ia-lg' }, el('i', { class: 's' + i }), n))),
    el('div', { class: 'ia-ms' }, ...S.map((s) => el('button', { class: 'ia-m td-p', 'aria-label': `Abrir ${s.sb.name}: ${s.n} cartões, ${s.s.map((v, i) => v + ' ' + ['firmes', 'aprendendo', 'novos'][i]).join(', ')}`, onclick: () => this.openSub(s.sb.key) }, el('i', { class: 'td-dot', style: { background: s.sb.color } }), el('b', {}, s.sb.name), el('span', { class: 'ia-sg' }, ...s.s.map((v, i) => (v ? el('i', { class: 's' + i, style: { width: `calc(${(v / big) * 100}% - 2px)` } }) : null))), el('span', { class: 'ia-mn' }, el('b', {}, String(s.n)), ` ${s.n === 1 ? 'cartão' : 'cartões'}${s.h ? `, ${s.h} hoje` : ''}`), el('span', { html: rlSvg('right') })))));
  },
  /* matéria → {sb, n, s: [firmes, aprendendo, novos], h: para hoje} */
  subs() {
    const m = new Map(), t = Cards.todo(null, true), h = new Map(); for (const c of [...t.rev, ...t.nw]) { const k = c.sb || '~'; h.set(k, (h.get(k) || 0) + 1); }
    for (const c of Cards.D.list) { const k = c.sb || '~'; let o = m.get(k); if (!o) m.set(k, (o = { sb: { ...Cards.subj(c), key: k }, n: 0, s: [0, 0, 0], h: h.get(k) || 0 })); if (c.sus) continue; o.n++; o.s[this.stage(c)]++; }
    return new Map([...m].sort((a, b) => (a[0] === '~') - (b[0] === '~') || b[1].n - a[1].n));
  },
  openSub(k) { if (this.sub == null) this._y = this.view === 'car' ? this.E.sc.scrollTop : 0; Object.assign(this, { view: 'car', sub: k, filt: 0, card: null, q: '' }); this.E.find.value = ''; this.E.sc.scrollTop = 0; this.paint(1); if (k === '*') this.E.find.focus(); },
  /* situação do cartão: [texto, cor de alerta?] */
  state(c) { if (c.sus) return ['suspenso']; if (c.r + c.l === 0) return ['novo']; if ((c.l || 0) >= this.STUCK) return [`errado ${c.l} vezes`, 1]; if (Cards.skd(c)) return ['pulado']; const d = Math.round((Cards.d0(c.due) - Cards.d0(Date.now())) / 864e5); return [d <= 0 ? 'para hoje' : d === 1 ? 'volta amanhã' : `volta em ${d} dias`]; },
  vSub() {
    const k = this.sub, D = Cards.D, E = this.E, ctx = k === '*ctx', nrm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), all = D.list.filter((c) => (k === '*' ? true : ctx ? Cards.ctxDep(c) : (c.sb || '~') === k)), sb = k[0] === '*' ? null : k === '~' ? { name: 'Sem matéria', color: 'var(--muted)' } : subjectOfNote('f:' + k);
    E.h1.textContent = sb ? sb.name : ctx ? 'Dependem do texto da prova' : 'Todos os cartões'; E.dot.style.display = sb ? '' : 'none'; if (sb) E.dot.style.background = sb.color;
    const end = Cards.d0(Date.now()) + 864e5, F = [['Todos', () => true], ['Para hoje', (c) => !c.sus && !Cards.skd(c) && c.r + c.l > 0 && c.due < end], ['Novos', (c) => !c.sus && c.r + c.l === 0], ['Suspensos', (c) => !!c.sus]], s = nrm(this.q.trim()), hit = s ? all.filter((c) => nrm(c.f + ' ' + c.b).includes(s)) : all, L = hit.filter(F[this.filt][1]).sort((a, b) => b.t - a.t), on = ctx ? all.filter((c) => !c.sus) : [];
    if (this.card && !L.some((c) => c.id === this.card)) this.card = null;
    return el('div', { class: 'ia-l' }, el('div', { class: 'ia-fl' }, ...F.map(([n, f], i) => el('button', { class: 'td-p' + (i === this.filt ? ' on' : ''), 'aria-pressed': i === this.filt, onclick: () => { this.filt = i; this.card = null; this.paint(); } }, n, el('small', {}, String(hit.filter(f).length)))), el('span', { class: 'td-sp' }), on.length ? this.btn('pause', `Suspender ${on.length === 1 ? 'este' : 'os ' + on.length}`, async () => { for (const c of on) c.sus = 1; await Cards.save(); this.paint(); Today.snack(`${this.pl(on.length, 'cartão suspenso', 'cartões suspensos')}`, async () => { for (const c of on) delete c.sus; await Cards.save(); this.paint(); }); }, 'soft') : null),
      ...L.slice(0, 300).map((c) => { const [t, w] = this.state(c); return el('button', { class: 'ia-c' + (c.id === this.card ? ' on' : '') + (c.sus ? ' off' : ''), 'data-id': c.id, 'aria-pressed': c.id === this.card, onclick: () => { this.card = this.card === c.id ? null : c.id; for (const b of E.mv.querySelectorAll('.ia-c')) { b.classList.toggle('on', b.dataset.id === this.card); b.setAttribute('aria-pressed', b.dataset.id === this.card); } this.paintBar(); } }, sb ? null : el('i', { class: 'td-dot', style: { background: Cards.subj(c).color } }), el('span', {}, el('b', {}, c.f), el('small', {}, c.b)), el('em', { class: w ? 'w' : '' }, t)); }),
      L.length > 300 ? el('p', { class: 'rl-none' }, `Mostrando 300 de ${L.length}. Use a busca.`) : null, L.length ? null : el('p', { class: 'rl-none' }, 'Nenhum cartão aqui.'));
  },
  paintBar() {
    const B = this.E.bar, c = this.view === 'car' && this.sub != null && this.card ? Cards.D.list.find((x) => x.id === this.card) : null; this.el.classList.toggle('bar', !!c); B.classList.toggle('on', !!c); if (!c) return; /* saindo: o conteúdo fica até descer */
    const A = (ic, t, fn) => { const b = el('button', { class: 'td-p', onclick: fn }); b.innerHTML = iaSvg(ic); b.append(el('span', {}, t)); return b; }; B.innerHTML = '';
    B.append(el('span', { class: 'rl-bt' }, el('b', {}, 'Cartão'), el('small', {}, c.l ? `errado ${this.pl(c.l, 'vez', 'vezes')}` : 'nunca errado')), A('pen', 'Editar', () => Cards.edit(c, () => this.refresh())), A('note', c.src && c.src.k === 'q' ? 'Ver a questão' : 'Ver na nota', () => Cards.goSrc(c)),
      A('pause', c.sus ? 'Reativar' : 'Suspender', async () => { const was = c.sus, set = async (v) => { if (v) c.sus = 1; else delete c.sus; await Cards.save(); this.paint(); }; this.card = null; await set(!was); Today.snack(was ? 'Cartão reativado' : 'Cartão suspenso', () => set(was)); }),
      A('bin', 'Apagar', async () => { const D = Cards.D, i = D.list.indexOf(c); this.card = null; D.list = D.list.filter((x) => x !== c); await Cards.save(); this.paint(); Today.snack('Cartão apagado', async () => { if (!D.list.includes(c)) D.list.splice(Math.min(i, D.list.length), 0, c); await Cards.save(); this.paint(); }); }), el('button', { class: 'shf-x td-p', title: 'Fechar', html: tdSvg('x'), onclick: () => { this.card = null; this.paint(); } }));
  },

  /* ---------- Pedidos ---------- */
  ask(k, sel) { if (sel) this.pk[k] = new Set(sel); if (this.ok && this.ok.k === k) this.ok = null; if (this.shown()) { this.task = k; if (this.view === 'ped') this.paint(); else this.go('ped', { task: k }); } else this.open('ped', { task: k }); },
  when(k) { const { C, R, P } = this.M, t = Math.max((P.done && P.done[k]) || 0, k === 'rev' ? (C && C.at) || 0 : k === 'fc' ? 0 : (R[k] && R[k].at) || 0); return t ? this.ago(t) : ''; },
  mats() { return Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); },
  /* escolha de cada pedido: 'fc' = chaves de matéria + 'q'; 'sb' = matérias; 'nt' = ids de notas */
  sel(t) {
    if (this.pk[t.k]) return this.pk[t.k]; let L = []; if (t.pick === 'fc') L = this.mats().filter((f) => AITools.notesOf(f.id).length).map((f) => f.id);
    else if (t.pick === 'sb') L = AITools.accBy(Date.now() - 60 * 864e5, Date.now()).by.sort((x, y) => AITools.pc(x) - AITools.pc(y)).slice(0, 2).map((s) => s.sb.key); return (this.pk[t.k] = new Set(L));
  },
  fcSel(S) { return { q: S.has('q'), notes: [...S].flatMap((x) => (x === 'q' ? [] : Store.heads[x] ? [x] : AITools.notesOf(x))) }; },
  picks(t) {
    const S = this.sel(t), box = el('div', { class: 'ia-ck' }), chip = (n, color, on, fn, sm) => box.append(el('button', { class: 'td-p' + (on ? ' on' : ''), 'aria-pressed': !!on, onclick: () => { fn(); this.paint(); } }, color ? el('i', { class: 'td-dot', style: { background: color } }) : null, n, sm ? el('small', {}, sm) : null)), flip = (k) => (S.has(k) ? S.delete(k) : S.add(k));
    if (t.pick === 'nt' || (t.pick === 'fc' && [...S].some((x) => Store.heads[x]))) { let any = 0; for (const f of this.mats()) { const ids = AITools.notesOf(f.id); if (!ids.length) continue; any = 1; const n = ids.filter((x) => S.has(x)).length; chip(f.name, f.color, n, () => ids.forEach((x) => (n ? S.delete(x) : S.add(x))), n && n < ids.length ? `${n} de ${ids.length}` : ''); } if (!any) return el('p', { class: 'rl-sub' }, 'Nenhuma nota escrita nas pastas de matéria. As aulas em PDF ficam de fora.');
      const one = el('button', { class: 'ia-ln', onclick: async () => { const r = await AITools.pick({ pick: 'notes', t: t.n, sel: S }); if (r) { this.pk[t.k] = new Set(r.notes); this.paint(); } } }, S.size ? `${this.pl(S.size, 'nota escolhida', 'notas escolhidas')}. Trocar` : 'Escolher nota por nota'); return el('div', {}, box, one); }
    for (const f of this.mats()) { if (t.pick === 'fc' && !AITools.notesOf(f.id).length) continue; chip(f.name, f.color, S.has(f.id), () => flip(f.id)); } if (t.pick === 'fc') chip('Questões que errei', '', S.has('q'), () => flip('q'));
    if (t.pick !== 'sb') return box; const n = this.nIt || 20, seg = el('div', { class: 'ia-ck ia-n' }, ...[10, 20, 30, 40].map((v) => el('button', { class: 'td-p' + (v === n ? ' on' : ''), 'aria-pressed': v === n, onclick: () => { this.nIt = v; this.paint(); } }, `${v} itens`))); return el('div', {}, box, seg);
  },
  vPed() {
    const { R, Q, P } = this.M, t = this.T(this.task), w = P.w, st = this.job && this.job.k === t.k ? 1 : this.ok && this.ok.k === t.k ? 3 : w && w.k === t.k ? 2 : 0, drv = this.drv(), sent = w && w.sent;
    const row = (x) => { const wt = w && w.k === x.k, b = el('button', { class: 'ia-r td-p' + (x.k === t.k ? ' on' : ''), 'aria-pressed': x.k === t.k, onclick: () => { if (this.task !== x.k) { if (this.ok && this.ok.k !== x.k) this.ok = null; this.task = x.k; this.paint(); if (!Today.calm()) { const d = this.E.mv.querySelector('.ia-dt'); if (d && d.animate) d.animate([{ opacity: 0, transform: 'translateX(16px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' }); if (d && innerWidth <= 820) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } } } }); b.innerHTML = iaSvg(x.ic); b.append(el('span', {}, x.n), el('small', { class: wt ? 'w' : '' }, wt ? 'esperando' : this.when(x.k))); return b; };
    const ST = [['Enviar o pedido', st === 1 ? this.job.msg : st > 1 ? (st === 3 || sent ? 'Material no seu Drive.' : `Sem o Drive${w.why ? ' (' + w.why + ')' : ''}: vai tudo pela cópia.`) : drv ? 'O app junta o material e manda ao seu Drive.' : 'O app junta o material e copia tudo.'], ['Colar no Claude', st > 2 ? 'Feito.' : st === 2 ? (sent ? 'O comando já foi copiado. É só colar e mandar.' : 'O pedido inteiro já foi copiado. Cole numa conversa nova.') : `O ${drv ? 'comando' : 'pedido inteiro'} já vai copiado. É só colar e mandar.`], ['Trazer a resposta', st > 2 ? this.ok.msg + '.' : 'Copie a resposta do Claude e volte aqui.']];
    const steps = el('ol', { class: 'ia-ol' }, ...ST.map(([n, s], i) => { const ok = st > i + 1 || st === 3, cur = !ok && (st < 2 ? i === 0 : i === 1); return el('li', { class: ok ? 'ok' : cur ? 'cur' : '' }, el('i', ok ? { html: tdSvg('check') } : {}, ok ? '' : String(i + 1)), el('span', {}, el('b', {}, n), el('small', { 'data-s': i }, s))); }));
    const see = this.see(t.k), A = st === 1 ? [this.btn('send', 'Enviando…', () => {}, 'busy'), this.btn('', 'Cancelar', () => { this.job = null; this.paint(); })] : st === 2 ? [this.btn('paste', 'Colar resposta', () => this.paste(), 'go'), this.btn('', 'Abrir o Claude', () => this.again()), this.btn('', 'Cancelar', async () => { const o = P.w; P.w = null; await this.saveP(); this.paint(); Today.snack('Pedido cancelado', async () => { P.w = o; await this.saveP(); this.paint(); }); })]
      : st === 3 ? [see ? this.btn(see[1], see[0], see[2], 'go') : null, this.btn('', 'Pedir de novo', () => { this.ok = null; this.paint(); })] : [this.btn('send', t.pick === 'pdf' ? 'Escolher o PDF e enviar' : 'Enviar e abrir o Claude', () => this.send(), 'go'), t.k === 'fc' && AI.hasKey() ? this.btn('', 'Pela API, com custo', () => Cards.apiPanel(this.fcSel(this.sel(t)))) : see && (t.k === 'simulado' ? Q : R[t.k]) ? this.btn('', see[0], see[2]) : null];
    return el('div', { class: 'ia-p' }, el('section', {}, ...['Para revisar', 'Para arrumar as notas', 'Para planejar'].flatMap((n, g) => [el('h2', {}, n), ...this.TASKS.filter((x) => x.g === g).map(row)])),
      el('section', { class: 'ia-dt' }, el('h2', {}, t.n), el('p', { class: 'rl-sub' }, t.d), t.pick && t.pick !== 'pdf' && st === 0 ? el('div', { class: 'ia-pk' }, el('b', {}, t.pt), this.picks(t)) : null, steps, el('div', { class: 'ia-go' }, ...A)));
  },
  /* onde ver o resultado: [texto, ícone, ação] */
  see(k) {
    const { R, Q } = this.M, n0 = () => { const j = R[k] && R[k].d, id = AITools.nid(j && (Array.isArray(j.notas) ? j.notas[0] || {} : j).k_nota); return Store.heads[id] ? id : null; };
    if (k === 'rev') return this.M.C ? ['Ver a orientação', 'way', () => this.go('ori')] : null; if (k === 'fc') return ['Ver os cartões', 'cards', () => this.go('car')];
    if (k === 'simulado') return Q && Q.itens && Q.itens.length ? ['Fazer o simulado', 'pen', () => AITools.quiz()] : null; if (k === 'plano') return ['Ver a sugestão', 'plan', () => AITools.view(k)]; if (k === 'semana') return ['Ler o resumo', 'chart', () => AITools.view(k)];
    if (k === 'resumo' || k === 'sumario') { const id = n0(); return id ? [`Abrir "${(Store.heads[id].title || 'a nota').slice(0, 22)}"`, 'note', () => App.openNote(id)] : null; } return null;
  },
  /* junta o material → Drive → copia o comando → abre o Claude */
  async send() {
    const t = this.T(this.task), k = t.k, S = t.pick && t.pick !== 'pdf' ? this.sel(t) : null; if (this.job) return; if (S && !S.size) return toast(t.pick === 'nt' ? 'Marque ao menos uma matéria ou nota' : 'Marque ao menos uma opção', 2200); let sel = {};
    if (t.pick === 'pdf') { const f = await pickPdf(); if (!f) return; const cargo = await askText('Cargo do edital', 'Agente de Polícia Federal'); if (cargo == null) return; sel = { file: f, cargo }; }
    else if (t.pick === 'sb') sel = { subjects: [...S], n: this.nIt || 20 }; else if (t.pick === 'nt') sel = { notes: [...S] }; else if (t.pick === 'fc') sel = this.fcSel(S);
    const J = (this.job = { k, msg: 'Juntando o material…' }), on = () => this.job === J, say = (m) => { if (!on()) return; J.msg = m; const n = this.E.mv.querySelector('.ia-dt [data-s="0"]'); if (n && this.view === 'ped' && this.task === k) n.textContent = m; }; this.ok = null; this.paint(); let text, sent = false, why = '';
    try { text = k === 'rev' ? await Coach.build(say) : k === 'fc' ? await Cards.chatText(sel, say) : await AITools.build(k, sel, say); } catch (e) { if (!on()) return; this.job = null; this.paint(); console.warn('pedido', e); return toast(e.message || String(e), 4500); }
    if (!on()) return;
    if (this.drv()) { try { await AIFiles.put(this.file(k), text, (f, v) => say(f === 'wait' ? 'Esperando o backup terminar…' : f === 'dir' || f === 'check' ? 'Abrindo a pasta no Drive…' : f === 'up' ? `Enviando ao Drive, ${Math.round(v * 100)}%` : 'Material no seu Drive.')); sent = true; } catch (e) { why = AIFiles.why(e); console.warn('pedido: Drive', e); } }
    if (!on()) return; this.job = null; this._txt = text; const P = this.M.P; P.w = { k, at: Date.now(), sent, why }; await this.saveP(); const s = sent ? this.cmd(k) : text, ok = await this.copy(s); this.paint();
    if (!ok) toast('O Android não deixou copiar sozinho. Toque em "Abrir o Claude" para copiar de novo.', 4500); else if (this.shown() && !document.hidden) this.claude(s); /* saiu desta tela enquanto enviava: não abre outro app por cima */ else toast('Pedido pronto na aba IA: falta colar no Claude', 3000);
  },
  async again() { const w = this.M.P.w; if (!w) return; const s = w.sent ? this.cmd(w.k) : this._txt; if (!s) { this.M.P.w = null; await this.saveP(); this.paint(); return toast('O pedido não está mais guardado aqui. Envie de novo.', 3000); } await this.copy(s); this.claude(s); },
  async copy(s) { try { if (Native.on && TracoNative.clipSet) { const e = TracoNative.clipSet(s); if (e) throw new Error(e); this._cp = s; return true; } await navigator.clipboard.writeText(s); this._cp = s; return true; } catch (_) { return false; } },
  /* app do Claude com o texto já na conversa (APK 1.0.100+); sem isso, abre o Claude e é só colar */
  claude(s) { try { if (Native.on) { if (TracoNative.openClaude) return TracoNative.openClaude(s.length < 90000 ? s : ''); return TracoNative.openExternal(this.CLAUDE); } window.open(this.CLAUDE, '_blank', 'noopener'); } catch (e) { console.warn('abrir o Claude', e); } },
  /* um toque: lê o que foi copiado; se não der, abre a caixa de colar */
  async paste() {
    let t = ''; try { if (Native.on) t = TracoNative.clipGet ? (await Native.ask('clipGet')).text || '' : ''; else if (navigator.clipboard && navigator.clipboard.readText) t = await navigator.clipboard.readText(); } catch (_) {}
    if (!t.trim()) return this.pasteBox(''); if (this._cp && t.trim() === this._cp.trim()) return this.pasteBox('O que está copiado ainda é o seu pedido. Copie a resposta do Claude e volte aqui.');
    try { await this.take(t); } catch (e) { this.pasteBox('O texto copiado não é uma resposta do Claude: ' + (e.message || e)); }
  },
  pasteBox(why) {
    const ta = el('textarea', { class: 'rp-in fc-ta', rows: 9, placeholder: 'Cole aqui a resposta do Claude…' }), file = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', style: { display: 'none' }, onchange: async () => { const f = file.files[0]; if (f) ta.value = await f.text(); } });
    openModal({ title: 'Colar resposta', body: el('div', { class: 'fc-edit' }, el('p', { class: 'muted' }, why || 'Serve para qualquer pedido: o app reconhece o tipo sozinho.'), ta, file, el('button', { class: 'btn ghost', onclick: () => file.click() }, 'Escolher arquivo')), buttons: [{ label: 'Cancelar' }, { label: 'Usar', cls: 'primary', action: async () => { try { await this.take(ta.value); } catch (e) { toast(e.message || String(e), 4500); return false; } } }] });
  },
  async take(text) {
    const L = await AITools.take(text), P = this.M.P, k = L[0].k, msg = L.map((x) => x.msg).join(', '); P.done = P.done || {}; for (const x of L) P.done[x.k] = Date.now(); if (P.w && L.some((x) => x.k === P.w.k)) P.w = null; await this.saveP();
    this.ok = { k, msg }; this.root(); await this.refresh(); if (k === 'rev' || k === 'fc') { this.ok = null; this.go(k === 'rev' ? 'ori' : 'car', { open1: null }); toast(msg, 3500); } else if (this.shown()) this.go('ped', { task: k });
  },
};
