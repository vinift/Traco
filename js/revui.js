'use strict';
/* ===== v2.37.0 — Revisão no visual novo =====
   Uma tela só no lugar de três ("Plano de revisão" da matéria, "Revisão de ontem e hoje" e "Revisão e erros" do Relatório).
   Em cima, os nomes das matérias; à esquerda os temas (Para hoje, Depois, Relidos); à direita o tema aberto: páginas do caderno para
   reler, as questões erradas com o recorte de cada uma e os assuntos. As contas (temas, páginas, trechos) são do RevPlan.
   Gestos: arrastar um tema para a direita = já reli (Desfazer no aviso); tocar numa questão abre o recorte ali mesmo.
   A revisão é para RELER (v2.28): refazer questão fica no caderno de erros; flashcards ficam nos Cartões. */

/* desliza os nós [data-id] de root até o lugar novo depois de um redesenho */
function flipSnap(root) { const m = new Map(); if (!Today.calm()) for (const n of root.querySelectorAll('[data-id]')) m.set(n.dataset.id, n.getBoundingClientRect()); return m; }
function flipPlay(root, was, born) {
  if (!was.size) return; const z = uiScale();
  for (const n of root.querySelectorAll('[data-id]')) {
    const a = was.get(n.dataset.id), b = n.getBoundingClientRect(); if (!a) { if (born) n.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' }); continue; }
    const dx = (a.left - b.left) / z, dy = (a.top - b.top) / z; if (Math.abs(dx) + Math.abs(dy) > 1) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 230, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}
/* arrastar a linha para a direita executa fn (a rolagem na vertical continua do sistema) */
function swipeRight(row, fn) {
  let s = null; const end = (go) => { if (!s) return; const d = s.d; s = null; row.classList.remove('sw', 'go'); if (go && d >= 84) { row.style.transform = 'translateX(110%)'; row.style.opacity = '0'; setTimeout(fn, Today.calm() ? 0 : 160); } else row.style.transform = ''; };
  row.addEventListener('pointerdown', (e) => { s = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0 }; });
  row.addEventListener('pointermove', (e) => { if (!s || e.pointerId !== s.id) return; const dx = (e.clientX - s.x) / uiScale(), dy = Math.abs(e.clientY - s.y); if (!s.on) { if (dy > 10) { s = null; return; } if (dx < 12) return; s.on = 1; try { row.setPointerCapture(s.id); } catch (_) { /* sem captura */ } row.classList.add('sw'); }
    s.d = Math.max(0, dx - 12); row.style.transform = `translateX(${s.d > 120 ? 120 + (s.d - 120) * 0.3 : s.d}px)`; const go = s.d >= 84; if (go !== row.classList.contains('go')) { row.classList.toggle('go', go); if (navigator.vibrate) navigator.vibrate(8); } });
  row.addEventListener('pointerup', () => { if (s && s.on) row._sw = 1; end(true); setTimeout(() => (row._sw = 0), 60); }); row.addEventListener('pointercancel', () => end(false));
  row.addEventListener('click', (e) => { if (row._sw) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

const RevUI = {
  page: null, mode: 'all', sk: null, tk: null, min: 0, qf: 'all',
  /* mode: 'dia' = releitura por dia (Reread, js/reread.js; v2.52, no lugar de "Ontem e hoje"); 'all' = por matéria, todas com algo em revisão. sk = matéria em que abre; min = minutos do plano */
  async open({ mode = 'all', sk = null, min = 0 } = {}) {
    if (typeof Tec === 'undefined') return; if (this.page) this.page.remove(); this.mode = mode; this.sk = sk; this.min = min; this.tk = null; this.qf = 'all'; this._o = new Set();
    this.names = el('div', { class: 'ru-names', role: 'group', 'aria-label': 'Matérias' }); this.seg = el('div', { class: 'np-seg ru-seg', role: 'group', 'aria-label': 'Como mostrar' }, ...[['dia', 'Por dia'], ['all', 'Por matéria']].map(([k, n]) => el('button', { class: 'td-p', 'data-k': k, onclick: () => { if (this.mode === k) return; this.mode = k; this.tk = null; Reread._pv = null; this.paint(k === 'all' ? 1 : -1); } }, n)));
    this.list = el('nav', { class: 'cf-nav ru-list np-sc', 'aria-label': 'Temas' }); this.main = el('section', { class: 'cf-main np-sc' });
    this.page = el('div', { class: 'settings-page cf-page ru-page', 'aria-label': 'Revisão' }, el('header', { class: 'cf-hd' }, Pane.btn('back', 'Voltar', () => this.close(), 'cf-back'), this.names, typeof StudyTimer !== 'undefined' ? StudyTimer.widget() : null /* v2.52.1: cronômetro também aqui */, this.seg, Pane.btn('more', 'Mais opções', (e) => this.more(e.currentTarget))), el('div', { class: 'cf-body' }, this.list, this.main));
    document.body.append(this.page); this.paint(1);
  },
  close() { if (this.page) this.page.remove(); this.page = null; },
  live() { return !!this.page && (this.page.isConnected || !!(App._held && App._held.includes(this.page))); },
  soon() { if (this._s) return; this._s = 1; requestAnimationFrame(() => { this._s = 0; if (this.live()) this.paint(); }); },
  n(k, one, many) { return `${k} ${k === 1 ? one : many}`; },
  more(b) {
    menu(b, [{ label: 'Abrir o caderno de erros', icon: 'library', run: () => Report.errBook.call({ E: { per: b } }) }, typeof AIHub !== 'undefined' ? { label: 'Orientação da IA', icon: 'sparkle', run: () => { this.close(); AIHub.open('ori'); } } : null].filter(Boolean));
  },
  /* matérias em cima: [{sb, act}] */
  subjects(R) {
    const by = new Map(), put = (sb) => { let o = by.get(sb.key); if (!o) by.set(sb.key, (o = { sb, act: [] })); return o; };
    if (this.sk && this.mode === 'all' && Store.folders.some((f) => f.id === this.sk)) put(subjectOfNote('f:' + this.sk));
    for (const x of R) if (!x.out && x.subj) { put(x.subj).act.push(x); }
    const L = [...by.values()], now = Date.now(); for (const o of L) o.due = o.act.filter((x) => x.due <= now).length; L.sort((a, b) => RevPlan.real(b.sb) - RevPlan.real(a.sb) || b.due - a.due || b.act.length - a.act.length); return L;
  },
  paint(fresh) {
    if (!this.live()) return; for (const b of this.seg.children) b.setAttribute('aria-pressed', String(b.dataset.k === this.mode)); this.page.classList.toggle('dia', this.mode === 'dia'); if (this.mode === 'dia') { try { return Reread.paint(this, fresh); } finally { if (fresh && !Today.calm()) for (const n of [this.list, this.main]) n.animate([{ opacity: 0, transform: `translateX(${fresh * 22}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' }); } } const calm = Today.calm(), was = fresh ? new Map() : flipSnap(this.list), y = this.list.scrollTop, y2 = this.main.scrollTop;
    if (!RevPlan.qiReady()) RevPlan.loadQ().then((ch) => ch && this.soon()).catch((e) => logError(e, 'revisão: questões'));
    const R = [...Tec.rev().values()], S = this.subjects(R); let o = S.find((x) => x.sb.key === this.sk); if (!o) { o = S[0] || null; if (o) { this.sk = o.sb.key; this.tk = null; } }
    this.names.innerHTML = ''; for (const x of S) this.names.append(el('button', { class: 'np-tab', 'aria-current': x === o ? 'page' : 'false', onclick: () => { if (this.sk === x.sb.key) return; const L = [...this.names.children], back = L.findIndex((n) => n.getAttribute('aria-current') === 'page') > S.indexOf(x); this.sk = x.sb.key; this.tk = null; this.qf = 'all'; this.paint(back ? -1 : 1); } }, el('i', { class: 'td-dot', style: { background: x.sb.color } }), x.sb.name));
    { const c = this.names.querySelector('[aria-current=page]'); if (c && fresh) this.names.scrollTo({ left: c.offsetLeft - this.names.offsetLeft - 60, behavior: calm || !this._p1 ? 'auto' : 'smooth' }); this._p1 = 1; }
    this.list.innerHTML = this.main.innerHTML = ''; if (!o) { this.main.append(this.none('Nada em revisão. As questões que você errar ou marcar com dúvida nos cadernos aparecem aqui, juntadas por tema.')); this.page.classList.add('no'); return; }
    this.page.classList.toggle('no', !o.act.length); if (!o.act.length) this.main.append(this.none('Nenhum erro para reler nesta matéria. Revise pelos flashcards, em Cartões.'));
    else if (!RevPlan.real(o.sb)) this.loose(o); else this.themes(o);
    this.list.scrollTop = fresh ? 0 : y; this.main.scrollTop = fresh ? 0 : y2; flipPlay(this.list, was);
    if (fresh && !calm) for (const n of [this.list, this.main]) n.animate([{ opacity: 0, transform: `translateX(${fresh * 22}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
  },
  none(t) { return el('p', { class: 'ru-none' }, t); },

  /* ---------- temas da matéria ---------- */
  themes(o) {
    const sk = o.sb.key, RP = RevPlan, ids = RP.materialIds(sk), rd = RP.ready(sk), pr = RP.prog[sk]; this.has = ids.length > 0; this.I = this.has && rd ? RP._idx.get(sk) : null;
    if (this.has && !rd && !RP._bld.has(sk)) RP.build(sk).then(() => this.soon()).catch((e) => logError(e, 'material da revisão'));
    else if (this.I && RP.qiReady() && o.act.some((x) => !RP._qt.has(x.id)) && !RP._ldT) { RP._ldT = 1; RP.loadToks(o.act).then((n) => { RP._ldT = 0; if (n) this.soon(); }).catch(() => { RP._ldT = 0; }); }
    const th = (this.th = RP.themes(sk, o.act)), sg = RP.suggest(th, this.min).map((x) => x[0]), rest = th.filter((t) => !t.done && !sg.includes(t)), done = th.filter((t) => t.done); let t = th.find((x) => x.k === this.tk); if (!t) { t = sg[0] || th[0]; this.tk = t.k; } this.cur = t;
    const row = (x) => {
      const p = x.rate == null || x.nq < RP.FEW ? null : Math.round(x.rate * 100), np = x.pages.filter((g) => !RP.isRead(g)).length, sub = x.done ? 'relido em ' + new Date(x.done).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ') : [np ? this.n(np, 'página', 'páginas') : '', this.n(x.items.length, 'questão', 'questões')].filter(Boolean).join(', ');
      const b = el('button', { class: 'ru-t' + (x.done ? ' done' : ''), 'data-id': x.k, 'aria-current': x === t ? 'true' : 'false', onclick: () => { if (this.tk === x.k) return; this.tk = x.k; this.qf = 'all'; this.paint(); this.main.scrollTop = 0; if (!Today.calm()) this.main.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); } },
        el('span', {}, el('b', {}, x.n), el('small', {}, sub)), x.done ? iconEl('check') : p != null ? el('em', { class: p < 60 ? 'bad' : p >= 80 ? 'good' : '', 'aria-label': `${p}% de acerto` }, p + '%') : null);
      if (x.done) return b; swipeRight(b, () => this.done(x, true)); return el('div', { class: 'ru-sw' }, el('i', {}, iconEl('check'), 'Já reli'), b);
    };
    const grp = (n, L) => (L.length ? this.list.append(el('h3', { class: 'cf-h' }, n), ...L.map(row)) : null);
    if (this.has && !rd) this.list.append(el('p', { class: 'np-p' }, pr && pr[1] ? `Lendo o seu caderno: ${pr[0]} de ${pr[1]} páginas` : 'Lendo o seu caderno…'), el('div', { class: 'cf-bar' }, el('i', { style: { width: (pr && pr[1] ? (pr[0] / pr[1]) * 100 : 4) + '%' } }))), clearTimeout(this._pt), (this._pt = setTimeout(() => this.soon(), 700));
    grp(this.min ? `Para hoje, ${this.min} min` : 'Comece por aqui', sg); grp('Depois', rest); grp('Relidos', done); this.detail(o, t);
  },
  done(x, on) {
    const sk = this.sk, L = this.th.filter((t) => !t.done), i = L.indexOf(x), old = (Store.settings.revDone || {})[sk + '|' + x.k]; RevPlan.setDone(sk, x.k, on); if (on && this.tk === x.k) { const nx = L[i + 1] || L[i - 1]; this.tk = nx ? nx.k : x.k; this.main.scrollTop = 0; } this.paint();
    Today.snack(on ? `${x.n}: relido` : `${x.n} volta para reler`, () => { const D = Store.settings.revDone || (Store.settings.revDone = {}); if (on) { if (old) D[sk + '|' + x.k] = old; else delete D[sk + '|' + x.k]; } else D[sk + '|' + x.k] = old; Store.saveSettings(); this.tk = x.k; if (this.live()) this.paint(); });
  },
  h(t, sub) { return el('h3', { class: 'cf-h ru-h' }, t, sub ? el('small', {}, sub) : null); },
  detail(o, t) {
    const sk = o.sb.key, M = this.main, I = this.I, nE = t.items.filter((x) => x.st === 'err').length, nD = t.items.length - nE;
    M.append(el('h2', { class: 'cf-t ru-tt' }, t.n), el('p', { class: 'ru-sub' }, [t.nq ? `Acertou ${t.ok} de ${this.n(t.nq, 'questão', 'questões')}` : '', nE ? this.n(nE, 'errada', 'erradas') : '', nD ? nD + ' com dúvida' : ''].filter(Boolean).join(', ')));
    M.append(this.h('Reler no caderno')); if (t.pages.length) for (const pg of t.pages) M.append(this.pageRow(I, pg)); else M.append(el('p', { class: 'np-p' }, !this.has ? `Não achei o seu caderno de ${o.sb.name}: crie, na pasta da matéria, uma nota com o nome "${o.sb.name}".` : I ? 'Não achei este tema no seu caderno. Vale anotar nele o que você errou.' : 'Procurando no seu caderno…'));
    M.append(el('div', { class: 'np-links ru-act' }, el('button', { class: 'ru-go td-p' + (t.done ? ' on' : ''), onclick: () => this.done(t, !t.done) }, iconEl(t.done ? 'undo' : 'check'), t.done ? 'Reler de novo' : 'Já reli este tema'), this.th.length > 1 ? el('button', { class: 'td-p', onclick: (e) => this.move(e.currentTarget, sk, [...t.ass.keys()], t) }, iconEl('merge'), 'Juntar com outro tema') : null));
    const L = this.qf === 'all' ? t.items : t.items.filter((x) => x.st === this.qf); M.append(this.h('O que você errou', 'refazer fica no caderno de erros'));
    if (nE && nD) M.append(el('div', { class: 'np-seg' }, ...[['all', `Todas, ${t.items.length}`], ['err', `Erradas, ${nE}`], ['duv', `Com dúvida, ${nD}`]].map(([k, n]) => el('button', { class: 'td-p', 'aria-pressed': String(this.qf === k), onclick: () => { this.qf = k; this.paint(); } }, n))));
    M.append(...L.slice(0, 40).map((x) => this.qRow(x)));
    if (!t.solo || t.ass.size > 1 || t.man) M.append(this.h('Assuntos deste tema', 'toque para mudar de tema'), el('div', { class: 'ru-as' }, ...[...t.ass.entries()].sort((a, b) => b[1].length - a[1].length).map(([a, Q]) => el('button', { class: 'td-p', onclick: (e) => this.move(e.currentTarget, sk, [a], t) }, a, el('small', {}, String(Q.length))))));
  },
  pageRow(I, pg) {
    const h = RevPlan.hits(I, pg), ck = el('button', { class: 'ru-ck td-p', role: 'checkbox', 'aria-checked': String(RevPlan.isRead(pg)), 'aria-label': `Página ${pg.pi + 1} relida`, onclick: () => { RevPlan.toggleRead(pg); ck.setAttribute('aria-checked', String(RevPlan.isRead(pg))); row.classList.toggle('read', RevPlan.isRead(pg)); const s = this.list.querySelector(`[data-id="${CSS.escape(this.tk)}"] small`), n = this.cur.pages.filter((g) => !RevPlan.isRead(g)).length; if (s && !this.cur.done) s.textContent = [n ? this.n(n, 'página', 'páginas') : '', this.n(this.cur.items.length, 'questão', 'questões')].filter(Boolean).join(', '); } }, el('i', { html: tdSvg('check') }));
    const row = el('div', { class: 'ru-pg' + (RevPlan.isRead(pg) ? ' read' : '') }, ck, el('button', { class: 'td-p', onclick: () => RevPlan.goPage(I, pg) }, el('span', {}, el('b', {}, `Página ${pg.pi + 1}`, pg.sub ? `, ${RevPlan.pretty(pg.sub)}` : ''), h.snip ? el('small', {}, h.snip) : null), iconEl('chevRight'))); return row;
  },
  /* uma questão: a linha; tocando, abre o recorte dela (lido do PDF do caderno) */
  qRow(x, all) {
    const RP = RevPlan, q = RP.qi(x.id), why = RP.whyOf(x.id), now = Date.now(), nt = (Store.heads[x.note] && Store.heads[x.note].title) || 'nota apagada', id = 'q' + x.id, box = el('div', { class: 'ru-im' }), row = el('div', { class: 'ru-q' });
    const fill = () => { if (box.firstChild) return; const im = el('div', { class: 'ru-crop' }, el('small', {}, q && q.ref ? 'Carregando a questão…' : RP.qiReady() ? 'O recorte desta questão não está mais no caderno.' : 'Procurando…'));
      box.append(...[why ? el('p', { class: 'np-p' }, 'Sua dúvida: ' + why) : null, im, el('div', { class: 'np-links' }, el('button', { class: 'td-p', onclick: () => Tec.openQ(x.note, x.id) }, iconEl('external'), 'Abrir no caderno'))].filter(Boolean));
      if (q && q.ref) RP.qImg(x.id, 1100).then((cv) => { im.innerHTML = ''; im.append(cv || el('small', {}, 'Sem imagem desta questão.')); }).catch(() => { im.innerHTML = ''; im.append(el('small', {}, 'Não consegui mostrar a questão.')); }); };
    const set = (on) => { if (on) fill(); row.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); on ? this._o.add(id) : this._o.delete(id); };
    const b = el('button', { class: 'ru-qh', 'aria-expanded': 'false', onclick: () => set(!row.classList.contains('open')) }, el('i', { class: x.st, title: x.st === 'err' ? 'Errou' : 'Com dúvida' }, iconEl(x.st === 'err' ? 'x' : 'ask')), el('span', {}, el('b', {}, x.num ? `Questão ${x.num}` : 'Questão', x.ass && (all || (this.cur && this.cur.ass.size > 1)) ? ', ' + x.ass : ''), el('small', {}, [nt, x.nE > 1 ? `errou ${x.nE} vezes` : '', x.nD > 1 ? `dúvida ${x.nD} vezes` : '', x.out ? 'resolvida' : x.due <= now ? '' : 'volta ' + new Date(x.due).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '').replace(' de ', ' ')].filter(Boolean).join(', '))), iconEl('chevDown'));
    row.append(b, el('div', { class: 'ru-ex' }, box)); if (this._o.has(id)) set(true); return row;
  },
  move(a, sk, ass, cur) {
    const pick = (t) => { const S = Store.settings, old = clone(S.revMap || {}); RevPlan.moveAss(sk, ass, t); if (t) this.tk = t.k; this.paint(); Today.snack(t ? `${ass.length > 1 ? cur.n : ass[0]} foi para ${t.n}` : 'Tema de volta ao automático', () => { S.revMap = old; Store.saveSettings(); this.tk = cur.k; if (this.live()) this.paint(); }); };
    const man = ass.some((x) => ((Store.settings.revMap || {})[sk] || {})[x]);
    menu(a, [...this.th.filter((t) => t.k !== cur.k).slice(0, 30).map((t) => ({ label: t.n, run: () => pick(t) })), '-', { label: 'Tema novo', icon: 'plus', run: async () => { const n = await askText('Nome do tema', '', 'Ex.: Lógica proposicional'); if (n && this.live()) pick({ k: 'u|' + RevPlan.key(n), n: n.trim() }); } }, man ? { label: 'Voltar ao automático', icon: 'undo', run: () => pick(null) } : null].filter(Boolean));
  },
  /* questões de cadernos fora das pastas de matéria: dizer de qual matéria é cada matéria do TEC */
  loose(o) {
    const RP = RevPlan, by = new Map(); this.cur = null; for (const x of o.act) { const q = RP.qi(x.id), k = (q && q.mat) || ''; (by.get(k) || by.set(k, []).get(k)).push(x); } const F = StudyPlan.subjects();
    this.list.append(el('p', { class: 'np-p' }, RP.qiReady() ? 'Estas questões vêm de cadernos fora das pastas de matéria. Toque para dizer de qual matéria são, uma vez só.' : 'Procurando a matéria destas questões…'), ...[...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([m, L]) => el('button', { class: 'ru-t', disabled: m ? null : true, onclick: (e) => menu(e.currentTarget, F.map((f) => ({ label: f.name, svg: `<i class="td-dot" style="background:${f.color || FOLDER_COLORS[0]}"></i>`, run: () => { RP.setMatSubj(m, f.id); this.paint(); } }))) }, el('span', {}, el('b', {}, m || 'Matéria não informada'), el('small', {}, m ? this.n(L.length, 'questão', 'questões') : 'Mova a nota do caderno para a pasta da matéria')), m ? iconEl('chevRight') : null)));
    this.main.append(this.h('Questões'), ...o.act.slice(0, 40).map((x) => this.qRow(x, true)));
  },
  /* uma lista de questões numa página própria (Relatório → Acertos → assunto) */
  questions(title, L) {
    this._o = new Set(); this.cur = null; const main = el('section', { class: 'cf-main ru-one np-sc' }), page = el('div', { class: 'settings-page cf-page ru-page' }, el('header', { class: 'cf-hd' }, Pane.btn('back', 'Voltar', () => page.remove(), 'cf-back'), el('h1', {}, title)), main);
    const fill = () => { main.innerHTML = ''; const R = L.map((x) => this.qRow(x, true)); main.append(...R); if (R[0]) R[0].querySelector('.ru-qh').click(); if (!R.length) main.append(this.none('Nenhuma questão aqui agora.')); }; fill(); if (!RevPlan.qiReady()) RevPlan.loadQ().then(() => page.isConnected && fill()).catch(() => {}); document.body.append(page);
  },
};
