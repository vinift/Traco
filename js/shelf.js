'use strict';
/* ===== v2.30.0: aba "Pastas" = estante (protótipo L, escolhido pelo usuário em 22/12/2026) =====
   Em cima, os nomes das pastas principais (#shfTabs, tocáveis; "Sem pasta" só aparece se houver nota solta no Início). Dentro de uma
   delas, a 2ª fileira (#shfMats) mostra as pastas-irmãs para trocar com um toque. Embaixo (#shfBody): pastas, "Abertas por último" e notas.
   Não existe mais a tela "raiz": Library.folder nulo = a última pasta aberta (place) ou, com Library.atRoot, as notas sem pasta.
   Segurar uma nota, pasta ou nome → seleção (Library.selecting/selected) com a barra #shfSel. As ações (menus, mover, lixeira) são da Library. */
const LAST_FOLDER = 'traco-lib-last';
const Shelf = {
  _sc: {}, _key: null, _chain: [],
  /* pastas de um nível na ordem dos nomes de cima: "Colocar em primeiro" (f.ord), depois as que têm matéria, depois o nome */
  order(list) {
    const L = Library, sj = new Map(list.map((f) => [f.id, f.subject || L.descendants(f.id).some((x) => x.subject) ? 0 : 1]));
    const nm = (f) => f.name.replace(/^[^\p{L}\p{N}]+/u, '') || f.name; /* emoji na frente não conta */
    return list.sort((a, b) => (a.ord || 0) - (b.ord || 0) || sj.get(a.id) - sj.get(b.id) || nm(a).localeCompare(nm(b), 'pt-BR', { numeric: true, sensitivity: 'base' }));
  },
  loose() { const ids = new Set(Store.folders.map((f) => f.id)); return Object.values(Store.heads).filter((h) => !h.folderId || !ids.has(h.folderId)); },
  /* onde a aba abre: a última pasta usada; sem ela, a primeira */
  place() {
    const L = Library; if (L.folder && !Store.folders.some((f) => f.id === L.folder)) L.folder = null;
    if (!L.folder && L.atRoot && !this.loose().length) L.atRoot = false;
    if (!L.folder && !L.atRoot) { let id = null; try { id = localStorage.getItem(LAST_FOLDER); } catch (_) {} if (!Store.folders.some((f) => f.id === id)) { const t = this.order(L.children(null))[0]; id = t ? t.id : null; } L.folder = id; }
    if (L.folder) { L.atRoot = false; try { localStorage.setItem(LAST_FOLDER, L.folder); } catch (_) {} }
  },
  leave() { this._key = null; this.save(); },
  save() { const s = $('.lib-scroll'); if (s && this._key) this._sc[this._key] = s.scrollTop; },
  back(to) { const L = Library; if (L.query) { L.query = ''; $('#libSearch').value = ''; $('.lib-top .search').classList.remove('open'); } else if (L.view !== 'home') L.view = 'home'; else L.folder = to; L.render(); },

  render(q) {
    this.wire(); const L = Library, home = L.view === 'home' && !q; if (home) this.place();
    const chain = home && L.folder ? Store.folderChain(L.folder) : [], c = chain[chain.length - 1] || null, key = q ? '?' : home ? (c ? c.id : '~') : L.view;
    /* muda de lugar: a folha desliza para o lado certo; volta de onde veio = na mesma altura da rolagem */
    const was = this._key, sc = $('.lib-scroll'), top = sc.scrollTop, dir = was && was !== key ? this.dir(was, key, chain) : 0; if (dir) this.save();
    this.tabs(home, chain); this.mats(chain); this.tools(home, c, q);
    const B = $('#shfBody'); B.innerHTML = '';
    if (q) this.found(B, q); else if (L.view === 'trash') this.trash(B); else if (L.view === 'marked') this.marked(B); else this.fill(B, chain, c);
    this._key = key; this._chain = chain; sc.scrollTop = was === key ? top : dir < 0 || !was ? this._sc[key] || 0 : 0;
    if (dir && !Today.calm()) { B.classList.remove('fw', 'bk'); void B.offsetWidth; B.classList.add(dir > 0 ? 'fw' : 'bk'); }
    this.paint();
  },
  /* 1 = entra pela direita (mais fundo ou nome seguinte); -1 = pela esquerda (voltando) */
  dir(was, key, chain) {
    const view = (k) => k === '?' || k === 'trash' || k === 'marked', o = this._chain; if (view(key)) return 1; if (view(was)) return -1;
    if (key === '~') return 1; if (was === '~') return -1; if (o.some((f) => f.id === key)) return -1; if (chain.some((f) => f.id === was)) return 1;
    const i = chain.findIndex((f, k) => !o[k] || o[k].id !== f.id); if (i < 0 || !o[i]) return 1;
    const S = this.order(Library.children(chain[i].parentId)).map((f) => f.id); return S.indexOf(o[i].id) < S.indexOf(chain[i].id) ? 1 : -1;
  },

  /* ---------- cabeçalho ---------- */
  wire() {
    const h = $('#shfTools'); if (!h || h._w) return; h._w = 1; const L = Library;
    const B = (id, ic, txt, fn, cls) => { const b = el('button', { id, class: 'shf-btn td-p ' + (cls || ''), title: txt, onclick: (e) => fn(e.currentTarget) }); b.innerHTML = tdSvg(ic) + `<span>${txt}</span>`; return b; };
    h.append(B('shfQ', 'pen', 'Questões', (b) => L.questMenu(b)), B('shfNew', 'plus', 'Novo', (b) => L.fabMenu(b), 'new'), B('shfEmpty', 'bin', 'Esvaziar', () => L.emptyTrash()),
      el('button', { id: 'shfMore', class: 'td-more td-p', title: 'Mais opções', html: tdSvg('dots'), onclick: (e) => this.more(e.currentTarget) }));
    $('#shfBack').onclick = () => this.back(L.folder); $('#shfBack').innerHTML = tdSvg('back');
  },
  tabs(home, chain) {
    const L = Library, T = $('#shfTabs'), tt = $('#shfTitle'), tops = this.order(L.children(null)), list = tops.map((f) => ({ key: f.id, f, name: f.name })); if (home && tops.length && this.loose().length) list.push({ key: '~', name: 'Sem pasta' });
    const show = home && list.length > 0, cur = chain[0] ? chain[0].id : '~'; T.classList.toggle('hidden', !show); tt.classList.toggle('hidden', show);
    if (!show) { $('#shfBack').classList.toggle('hidden', home); $('#shfH').textContent = home ? 'Pastas' : L.query.trim() ? 'Resultados da busca' : L.view === 'trash' ? 'Lixeira' : 'Com marcadores'; return; }
    Today.sync(T, list, (x) => { const b = el('button', { class: 'shf-tab' }); if (x.f) this.hold(b, 'f:' + x.key, () => this.open(x.key, chain)); else b.onclick = () => { if (L.selecting) return; L.folder = null; L.atRoot = true; L.render(); }; return b; }, (b, x) => { Today.set(b, x.name); this.cur(b, x.key === cur); });
    this.center(T);
  },
  mats(chain) {
    const M = $('#shfMats'), fold = M.closest('.td-fold'), c = chain[1]; fold.classList.toggle('out', !c); if (!c) return; /* fechada: guarda os nomes até sumir */
    if (M._p !== c.parentId) { M._p = c.parentId; M.innerHTML = ''; }
    Today.sync(M, this.order(Library.children(c.parentId)).map((f) => ({ key: f.id, f })), (x) => { const b = el('button', { class: 'shf-mat td-p' }, el('i', { class: 'td-dot' }), el('span', {})); this.hold(b, 'f:' + x.key, () => this.open(x.key)); return b; },
      (b, x) => { b.firstChild.style.background = x.f.color || FOLDER_COLORS[0]; Today.set(b.lastChild, x.f.name); this.cur(b, x.key === c.id); });
    this.center(M);
  },
  cur(b, on) { b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); },
  center(box) { const b = box.querySelector('.on'); if (b && box.scrollWidth > box.clientWidth) box.scrollLeft = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2; },
  open(id) { if (Library.folder !== id) Library.openFolder(id); },
  tools(home, c, q) {
    const L = Library, tr = !home && !q && L.view === 'trash'; $('#shfQ').classList.toggle('hidden', !(c && c.subject)); $('#shfNew').classList.toggle('hidden', !home);
    $('#shfEmpty').classList.toggle('hidden', !(tr && Store.trashCount())); $('#shfMore').classList.toggle('hidden', tr);
  },
  more(b) {
    const L = Library, S = Store.settings, so = S.libSort || { by: 'name', dir: 1 }, n = Store.trashCount(), set = (by, dir) => { S.libSort = { by, dir }; Store.saveSettings(); L.render(); };
    const go = (v) => { L.query = ''; $('#libSearch').value = ''; L.selecting = false; L.selected.clear(); L.view = v; L.render(); }, a = (by) => (so.by === by ? (so.dir > 0 ? '✓ ' : '✓ (invertida) ') : '');
    menu(b, [{ label: a('name') + 'Ordenar por nome', icon: 'text', run: () => set('name', so.by === 'name' ? -so.dir : 1) }, { label: a('date') + 'Ordenar por data', icon: 'clock', run: () => set('date', so.by === 'date' ? -so.dir : 1) }, '-',
      { label: 'Selecionar', icon: 'checkSq', run: () => { L.selecting = true; L.selected.clear(); this.paint(); } }, '-',
      { label: 'Com marcadores', icon: 'bookmark', run: () => go('marked') }, { label: 'Lixeira' + (n ? ` (${n})` : ''), icon: 'trash', run: () => go('trash') }]);
  },

  /* ---------- conteúdo ---------- */
  fill(B, chain, c) {
    const L = Library, so = L.S.libSort || { by: 'name', dir: 1 }, kids = c ? L.children(c.id) : [], fs = so.by === 'name' && so.dir > 0 ? this.order(kids) : L.sortItems(kids, (x) => x.name, (x) => L.folderStats(x).latest);
    const ns = L.sortItems(c ? Object.values(Store.heads).filter((h) => h.folderId === c.id) : this.loose(), (x) => x.title, (x) => x.updated);
    if (chain.length > 2) { const up = el('button', { class: 'shf-up td-p', title: 'Voltar para ' + chain[chain.length - 2].name, onclick: () => this.back(c.parentId) }); up.innerHTML = tdSvg('back'); up.append(c.name); B.append(up); }
    const inside = chain.length > 1 && fs.length <= 3 && ns.length > 0, rec = c && chain.length < 2 && fs.length ? (L.S.recent || []).map((id) => Store.heads[id]).filter((h) => h && Store.folderChain(h.folderId).some((f) => f.id === c.id)).slice(0, 8) : [];
    if (!c) { const n = Tidy.loose().length; if (n) B.append(el('div', { class: 'shf-tidy' }, el('p', { class: 'shf-info' }, n === 1 ? '1 nota daqui parece cópia de outra ou perdeu a pasta.' : `${n} notas daqui parecem cópias de outras ou perderam a pasta.`), el('button', { class: 'shf-btn td-p', onclick: () => Tidy.open(), html: tdSvg('cards') + '<span>Conferir repetidas</span>' }))); } /* v2.32 */
    /* v2.37.1: atalho primeiro, depois a pasta inteira junta (pastas e soltas); antes as últimas abertas ficavam no meio */
    if (rec.length) B.append(el('h2', {}, 'Abertas por último'), this.grid(rec.map((h) => this.note(h, { rec: 1 })), 'rec'), el('h2', {}, 'Pastas em ' + c.name));
    if (fs.length && !inside) B.append(this.grid(fs.map((f) => this.folder(f)))); if (rec.length && ns.length) B.append(el('h2', {}, 'Soltas em ' + c.name));
    if (ns.length || inside) B.append(this.grid([...(inside ? fs.map((f) => this.folder(f, 1)) : []), ...ns.map((h) => this.note(h, { c }))]));
    if (!fs.length && !ns.length) B.append(el('p', { class: 'shf-none' }, 'Nada aqui ainda. Toque em Novo para criar a primeira nota.'));
  },
  found(B, q) {
    const L = Library, nq = norm(q), hits = {}, fs = L.sortItems(Store.folders.filter((f) => norm(f.name).includes(nq)), (x) => x.name, (x) => L.folderStats(x).latest);
    const ns = L.sortItems(Object.values(Store.heads).filter((h) => { if (norm(h.title).includes(nq)) return true; const t = (h.texts || []).find((x) => norm(x[2]).includes(nq)); if (t) hits[h.id] = t; return !!t; }), (x) => x.title, (x) => x.updated);
    if (fs.length) B.append(this.grid(fs.map((f) => this.folder(f)))); if (ns.length) B.append(this.grid(ns.map((h) => this.note(h, { where: 1, hit: hits[h.id], q }))));
    if (!fs.length && !ns.length) B.append(el('p', { class: 'shf-none' }, `Nada encontrado para "${q}".`));
  },
  marked(B) { const L = Library, ns = L.sortItems(Object.values(Store.heads).filter((h) => h.bm), (x) => x.title, (x) => x.updated); if (ns.length) B.append(this.grid(ns.map((h) => this.note(h, { where: 1, bm: 1 })))); else B.append(el('p', { class: 'shf-none' }, 'Nenhuma nota com página marcada.')); },
  trash(B) {
    const L = Library, list = L.trashGroups(), days = (at) => Math.max(0, Math.ceil((at + Store.TRASH_DAYS * 864e5 - Date.now()) / 864e5)); if (!list.length) return void B.append(el('p', { class: 'shf-none' }, 'A Lixeira está vazia.'));
    B.append(el('p', { class: 'shf-info' }, `O que você exclui fica aqui por ${Store.TRASH_DAYS} dias. Toque num item para restaurar.`), this.grid(list.map((x) => {
      const d = days(x.at), b = this.tile(x.folder ? this.fth(x.folder.color, 1) : this.nth(x.head), x.name, [x.sub, d === 1 ? 'some amanhã' : `some em ${d} dias`]); b.classList.add('tr'); b.onclick = () => L.trashMenu(b, x); return b; })));
  },
  grid(items, cls) { return el('div', { class: 'shf-grid ' + (cls || '') }, ...items); },
  tile(th, name, meta) { th.append(el('span', { class: 'shf-ck', html: tdSvg('check') })); return el('button', { class: 'shf-it td-p' }, th, el('b', {}, name || 'Sem título'), ...(meta || []).filter(Boolean).map((m) => el('small', {}, m))); },
  fth(color, tall) { return el('span', { class: 'shf-th fo' + (tall ? ' tall' : ''), html: folderSvg(color || FOLDER_COLORS[0]) }); },
  nth(h) { const cv = Library.coverEl(h, true); return el('span', { class: 'shf-th no' }, cv || (h.thumb ? el('img', { src: h.thumb, alt: '', draggable: 'false' }) : null)); },
  folder(f, tall) { const b = this.tile(this.fth(f.color, tall), f.name); this.hold(b, 'f:' + f.id, () => Library.openFolder(f.id)); return b; },
  note(h, o) {
    const Q = h.qb, inS = o.c && o.c.subject, pg = h.mode === 'infinite' ? 'Tela infinita' : h.hasPdf ? `PDF, ${h.pages} pág.` : h.pages === 1 ? '1 página' : `${h.pages} páginas`;
    const info = Q ? (Q.bank ? `${Q.n} para refazer` : Q.n ? `${Q.n} questões` : 'vazio') : o.bm ? `${h.bm} marcador${h.bm > 1 ? 'es' : ''}` : pg;
    const b = this.tile(this.nth(h), Q && !Q.bank && inS && /^Questões — /.test(h.title) ? 'Questões' : h.title, [o.where ? Store.folderChain(h.folderId).map((f) => f.name).join(' › ') || 'Sem pasta' : null, info]);
    if (o.hit) b.append(el('span', { class: 'shf-hit' }, el('b', {}, 'Pág. ' + (o.hit[0] + 1) + ': '), snippet(o.hit[2], o.q)));
    this.hold(b, (o.rec ? 'r:' : 'n:') + h.id, () => App.openNote(h.id, o.hit ? [o.hit[0], o.hit[1]] : null)); return b;
  },

  /* ---------- seleção: segurar 0,45 s começa; depois cada toque soma ou tira ---------- */
  hold(b, k, open) {
    let t = 0, x = 0, y = 0, held = false; const stop = () => { clearTimeout(t); t = 0; }; b.dataset.k = k = k.replace(/^r:/, 'n:');
    b.addEventListener('pointerdown', (e) => { stop(); held = false; if (e.button > 0) return; x = e.clientX; y = e.clientY; t = setTimeout(() => { t = 0; held = true; try { navigator.vibrate && navigator.vibrate(12); } catch (_) {} Library.selecting = true; this.toggle(k); }, 450); });
    b.addEventListener('pointermove', (e) => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, stop);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', () => { if (held) { held = false; return; } if (Library.selecting) this.toggle(k); else open(); });
  },
  toggle(k) { const s = Library.selected; if (!s.delete(k)) s.add(k); this.paint(); },
  done() { Library.selecting = false; Library.selected.clear(); this.paint(); },
  paint() {
    const L = Library, bar = $('#shfSel'), on = L.selecting && !Today.on(); $('#shelf').classList.toggle('sel', on); for (const n of $$('#shelf [data-k]')) { const s = on && L.selected.has(n.dataset.k); n.classList.toggle('sl', s); if (on) n.setAttribute('aria-pressed', s); else n.removeAttribute('aria-pressed'); }
    bar.classList.toggle('on', on); if (!on) return; /* saindo: o conteúdo fica até a barra descer */
    const ids = [...L.selected], one = ids.length === 1 ? ids[0] : null, f = one && one[0] === 'f' ? Store.folders.find((x) => x.id === one.slice(2)) : null, h = one && one[0] === 'n' ? Store.heads[one.slice(2)] : null;
    const A = (ic, txt, fn, keep) => { const b = el('button', { class: 'td-p', title: txt, onclick: () => { if (!keep) this.done(); fn(b); } }); b.innerHTML = icon(ic) + `<span>${txt}</span>`; return b; };
    bar.innerHTML = ''; bar.append(el('b', {}, !ids.length ? 'Toque para escolher' : one ? '1 selecionado' : ids.length + ' selecionados'));
    if (ids.length) bar.append(A('move', 'Mover', () => L.moveSelected(), 1));
    if (f) bar.append(A('pen', 'Renomear', () => L.renameFolder(f)), A('palette', 'Cor', (b) => L.folderColor(b, f), 1), A('more', 'Mais', (b) => L.folderMenu(b, f, true), 1));
    if (h) bar.append(A('pen', 'Renomear', () => L.renameNote(h)), A('palette', 'Capa', () => L.coverDialog(h)), A('sidebar', 'Ao lado', () => SplitView.openFromLibrary(h.id)), A('more', 'Mais', (b) => L.noteMenu(b, h, true), 1));
    if (ids.length) bar.append(A('trash', 'Excluir', () => L.deleteSelected(), 1));
    bar.append(el('button', { class: 'shf-x td-p', title: 'Sair da seleção', html: tdSvg('x'), onclick: () => this.done() }));
  },
};
