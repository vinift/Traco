'use strict';
/* ===== Biblioteca de notas e pastas ===== */
const FOLDER_COLORS = ['#7c3aed', '#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#0891b2', '#db2777', '#92400e', '#65a30d', '#4b5563', '#0f766e', '#9333ea'];
const folderSvg = (c) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M6 20a8 8 0 0 1 8-8h22a6 6 0 0 1 4.6 2.2L46 20h40a8 8 0 0 1 8 8v56a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8Z" fill="${c}"/><path d="M6 32a6 6 0 0 1 6-6h76a6 6 0 0 1 6 6v52a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8Z" fill="${c}" style="filter:brightness(1.14)"/><path d="M58 30h30" stroke="rgba(0,0,0,.45)" stroke-width="3.5" stroke-linecap="round"/></svg>`;
const Library = {
  folder: null, query: '', view: 'home', selecting: false, selected: new Set(),
  show() {
    $('#editor').classList.add('hidden'); $('#library').classList.remove('hidden'); if (typeof SplitView !== 'undefined') SplitView.visible(false); this.render(); Drive.refreshStatus();
  },
  get S() { return Store.settings; },
  children(fid) { return Store.folders.filter((f) => (f.parentId || null) === (fid || null)); },
  descendants(fid) { const out = [], walk = (id) => { for (const c of this.children(id)) { out.push(c); walk(c.id); } }; walk(fid); return out; },
  /* v0.34: estatísticas de TODAS as pastas numa passada só (antes cada pasta varria todas as notas, e a ordenação por data
     chamava isso a cada comparação: ~45% do tempo de desenhar a biblioteca). Vale até o fim da tarefa atual (microtask). */
  folderStats(f) {
    if (!this._fst) {
      const own = new Map(), sub = new Map(), latest = new Map(), byId = new Map(Store.folders.map((x) => [x.id, x]));
      for (const x of Store.folders) { if (x.parentId) sub.set(x.parentId, (sub.get(x.parentId) || 0) + 1); latest.set(x.id, x.created || 0); }
      for (const h of Object.values(Store.heads)) {
        if (!h.folderId) continue; own.set(h.folderId, (own.get(h.folderId) || 0) + 1);
        let c = byId.get(h.folderId), g = 0; while (c && g++ < 50) { if ((latest.get(c.id) || 0) < h.updated) latest.set(c.id, h.updated); c = byId.get(c.parentId); } /* a nota conta para a pasta e as de cima */
      }
      this._fst = { own, sub, latest }; queueMicrotask(() => { this._fst = null; });
    }
    const S = this._fst; return { n: (S.sub.get(f.id) || 0) + (S.own.get(f.id) || 0), latest: S.latest.get(f.id) ?? (f.created || 0) };
  },
  sortItems(list, getName, getDate) {
    const { by, dir } = this.S.libSort || { by: 'name', dir: 1 };
    return list.sort((a, b) => (by === 'name' ? getName(a).localeCompare(getName(b), 'pt-BR', { numeric: true, sensitivity: 'base' }) : getDate(b) - getDate(a)) * (by === 'name' ? dir : dir));
  },
  render() {
    try { localStorage.setItem('traco-lib-place', JSON.stringify({ folder: this.folder, view: this.view, t: Date.now() })); } catch (_) {} /* v0.29: lembra a pasta/visão sempre (o app volta para ela ao reabrir) */
    const S = this.S, q = this.query.trim();
    HomeTop.render(this.view === 'home' && !this.folder && !q); /* v0.37: data + frase do dia + Continuar + painel de estudo (no lugar do "Olá") */
    const ver = $('#libVersion'); if (ver) ver.textContent = 'Versão ' + App.version; const uv = $('#updVer'); if (uv && !$('#btnUpdate.has-upd')) uv.textContent = 'v' + App.version; ApkPill.paint(); App.peekUpdate(); /* v1.89 */
    $('#library').classList.toggle('side-closed', !!S.sideClosed);
    $$('.side-item[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === this.view && !q && (this.view !== 'home' || !this.folder)));
    // pastas na barra lateral
    /* v0.33: árvore de pastas — a seta abre/fecha as subpastas (lembra em S.sideOpen; o caminho da pasta aberta já vem aberto) */
    const sf = $('#sideFolders'); sf.innerHTML = '';
    const chain = this.folder ? Store.folderChain(this.folder).map((x) => x.id).filter((x) => x !== this.folder) : [];
    if (chain.some((x) => !(S.sideOpen || []).includes(x))) { S.sideOpen = [...new Set([...(S.sideOpen || []), ...chain])]; Store.saveSettings(); } /* abriu uma subpasta: as de cima ficam abertas */
    const openSet = new Set(S.sideOpen || []);
    const walk = (pid, depth) => {
      for (const f of this.sortItems(this.children(pid), (x) => x.name, (x) => this.folderStats(x).latest)) {
        const kids = this.children(f.id), open = openSet.has(f.id);
        const arrow = kids.length ? el('span', { class: 'side-arrow' + (open ? ' open' : ''), title: open ? 'Fechar' : 'Mostrar subpastas', onclick: (e) => { e.stopPropagation(); const o = new Set(S.sideOpen || []); if (open) o.delete(f.id); else o.add(f.id); S.sideOpen = [...o]; Store.saveSettings(); this.render(); } }, iconEl('chevRight')) : el('span', { class: 'side-arrow none' });
        sf.append(el('button', { class: 'side-item side-fold' + (this.folder === f.id ? ' on' : ''), style: { paddingLeft: 8 + depth * 18 + 'px' }, onclick: () => this.openFolder(f.id) }, arrow, el('span', { class: 'fdot' + (f.subject ? ' subj' : ''), title: f.subject ? 'Matéria' : '', style: { background: f.color || FOLDER_COLORS[0] } }), el('span', { class: 'side-fname' }, f.name)));
        if (open && kids.length) walk(f.id, depth + 1);
      }
    };
    walk(null, 0);
    /* v0.33: notas recentes (as 4 últimas abertas) embaixo das pastas */
    const sr = $('#sideRecent');
    if (sr) {
      sr.innerHTML = ''; const rec = (S.recent || []).filter((id) => Store.heads[id]).slice(0, 4);
      if (rec.length) {
        sr.append(el('div', { class: 'side-sec' }, 'Notas recentes'));
        for (const id of rec) { const h = Store.heads[id]; sr.append(el('button', { class: 'side-item side-note', title: h.title, onclick: () => App.openNote(id) }, (() => { const c = this.coverEl(h, true); if (c) { c.classList.add('side-thumb'); return c; } return null; })() || (h.thumb ? el('img', { class: 'side-thumb', src: h.thumb, alt: '' }) : el('span', { class: 'side-thumb' })), el('span', { class: 'side-fname' }, h.title || 'Sem título'))); }
      }
    }
    // caminho
    const crumbs = $('#crumbs'); crumbs.innerHTML = '';
    const home = el('button', { class: 'crumb', title: 'Início', onclick: () => { this.view = 'home'; this.openFolder(null); } }); home.innerHTML = icon('home'); crumbs.append(home);
    if (q) crumbs.append(iconEl('chevRight'), el('span', { class: 'crumb cur' }, 'Busca: "' + q + '"'));
    else if (this.view === 'recent') crumbs.append(iconEl('chevRight'), el('span', { class: 'crumb cur' }, 'Recentes'));
    else if (this.view === 'marked') crumbs.append(iconEl('chevRight'), el('span', { class: 'crumb cur' }, 'Com marcadores'));
    else if (this.view === 'trash') crumbs.append(iconEl('chevRight'), el('span', { class: 'crumb cur' }, 'Lixeira'));
    else for (const f of Store.folderChain(this.folder)) { crumbs.append(iconEl('chevRight')); crumbs.append(el('button', { class: 'crumb' + (f.id === this.folder ? ' cur' : ''), onclick: () => this.openFolder(f.id) }, f.name)); }
    const so = S.libSort || { by: 'name', dir: 1 };
    { const cf = this.folder && !q && this.view === 'home' ? Store.folders.find((x) => x.id === this.folder) : null, ab = $('#btnAddQ'); /* v1.32: dentro da pasta-matéria */
      if (ab) { ab.classList.toggle('hidden', !(cf && cf.subject)); $('#btnAddQTec').onclick = () => cf && Tec.addToSubject(cf); $('#btnAddQAula').onclick = async () => { if (!cf || typeof Estr === 'undefined') return; try { const id = await Tec.qbook(cf); Library.render(); const n = await Store.getNote(id); if (n) await Estr.pick(n, cf); } catch (e) { logError(e, 'questões das aulas'); } }; } } /* v1.81: botão dividido TEC | aula */
    $('#btnSort').innerHTML = icon(so.dir > 0 ? 'sortUp' : 'sortDown') + `<span>${so.by === 'name' ? 'Nome' : 'Data'}</span>`;
    $('#btnView').innerHTML = icon(S.libView === 'list' ? 'pages' : 'list');
    $('#btnSelect').classList.toggle('on', this.selecting);
    // itens
    const grid = $('#itemGrid'); grid.innerHTML = ''; grid.className = 'item-grid ' + (S.libView === 'list' ? 'as-list' : 'as-grid');
    const tb = $('#trashBadge'); if (tb) { const n = Store.trashCount(); tb.textContent = n || ''; }
    $('#libEmpty p').textContent = 'Nada por aqui ainda.'; $('#btnNewNote2').classList.toggle('hidden', this.view === 'trash' && !q);
    if (this.view === 'trash' && !q) { this.selecting = false; return this.renderTrash(grid); }
    let folders = [], heads = Object.values(Store.heads); const hits = {};
    if (q) {
      const nq = norm(q);
      folders = Store.folders.filter((f) => norm(f.name).includes(nq));
      heads = heads.filter((h) => { if (norm(h.title).includes(nq)) return true; const t = (h.texts || []).find((x) => norm(x[2]).includes(nq)); if (t) { hits[h.id] = t; return true; } return false; });
    } else if (this.view === 'recent') heads = heads.sort((a, b) => b.updated - a.updated).slice(0, 60);
    else if (this.view === 'marked') heads = heads.filter((h) => h.bm);
    else { folders = this.children(this.folder); heads = heads.filter((h) => (h.folderId || null) === (this.folder || null)); }
    if (this.view === 'home' || q) { folders = this.sortItems(folders, (x) => x.name, (x) => this.folderStats(x).latest); heads = this.sortItems(heads, (x) => x.title, (x) => x.updated); }
    for (const f of folders) grid.append(this.folderItem(f));
    for (const h of heads) grid.append(this.noteItem(h, hits[h.id], q));
    $('#libEmpty').classList.toggle('hidden', folders.length + heads.length > 0);
    this.renderSelBar();
  },
  folderItem(f) {
    const st = this.folderStats(f), sel = this.selected.has('f:' + f.id);
    const mb = el('button', { class: 'icon-btn more', title: 'Opções', onclick: (e) => { e.stopPropagation(); this.folderMenu(mb, f); } }); mb.innerHTML = icon('more');
    const ic = el('div', { class: 'ficon', html: folderSvg(f.color || FOLDER_COLORS[0]) });
    return el('div', { class: 'item' + (sel ? ' sel' : ''), onclick: () => this.selecting ? this.toggleSel('f:' + f.id) : this.openFolder(f.id) }, ic,
      el('div', { class: 'meta' }, el('div', { class: 'dt' }, st.latest ? fmtDate(st.latest) : ''), el('div', { class: 'nm' }, f.name), el('div', { class: 'cnt' }, f.subject ? el('span', { class: 'subj-chip' }, 'matéria') : null, st.n === 1 ? '1 item' : `${st.n} itens`), f.subject ? this.subjWeek(f.id) : null), this.selecting ? el('span', { class: 'chk-dot' }, sel ? '✓' : '') : mb);
  },
  /* v1.89: tempo de estudo da matéria nos últimos 7 dias, no cartão da pasta-matéria (mapa calculado uma vez por render) */
  subjWeek(fid) {
    try {
      if (typeof StudyReport === 'undefined' || typeof StudyTimer === 'undefined' || !StudyTimer.st || !StudyTimer.log) return null;
      if (!this._wk || Date.now() - this._wk.t > 5000) { const map = StudyReport.dayMap(), m = new Map(), x = new Date(); x.setHours(12, 0, 0, 0);
        for (let i = 0; i < 7; i++) { for (const [nid, ms] of Object.entries(map[StudyTimer.dayKey(x.getTime())] || {})) { const k = subjectOfNote(nid).key; m.set(k, (m.get(k) || 0) + ms); } x.setDate(x.getDate() - 1); }
        this._wk = { t: Date.now(), m }; }
      const ms = this._wk.m.get(fid) || 0; return ms >= 60000 ? el('div', { class: 'cnt subj-wk' }, '⏱ ' + (StudyReport.shortDur(ms) || '') + ' em 7 dias') : null;
    } catch (_) { return null; }
  },
  noteItem(h, hit, q) {
    const sel = this.selected.has('n:' + h.id);
    const mb = el('button', { class: 'icon-btn more', title: 'Opções', onclick: (e) => { e.stopPropagation(); this.noteMenu(mb, h); } }); mb.innerHTML = icon('more');
    const cv = this.coverEl(h), th = el('div', { class: 'nthumb' + (cv ? ' has-cover' : '') }, cv || (h.thumb ? el('img', { src: h.thumb, alt: '' }) : null));
    const info = h.mode === 'infinite' ? 'Tela infinita' : `${h.pages} pág.` + (h.hasPdf ? ' · PDF' : '') + (h.bm ? ` · ${h.bm} marcador${h.bm > 1 ? 'es' : ''}` : '');
    const where = this.view !== 'home' || q ? (Store.folderChain(h.folderId).map((f) => f.name).join(' › ') || 'Início') : null;
    return el('div', { class: 'item' + (sel ? ' sel' : ''), onclick: () => this.selecting ? this.toggleSel('n:' + h.id) : App.openNote(h.id, hit ? [hit[0], hit[1]] : null) }, th,
      el('div', { class: 'meta' }, el('div', { class: 'dt' }, fmtDate(h.updated)), el('div', { class: 'nm' }, h.title), el('div', { class: 'cnt' }, where ? where + ' · ' + info : info),
        hit ? el('div', { class: 'lib-hit', title: hit[2] }, el('b', {}, 'Pág. ' + (hit[0] + 1) + (hit[1] ? '' : ' ✍') + ': '), snippet(hit[2], q)) : null), this.selecting ? el('span', { class: 'chk-dot' }, sel ? '✓' : '') : mb);
  },
  /* v1.34: capa dos cadernos — padrão nos cadernos de questões (cor da pasta-matéria) e no caderno de erros; qualquer nota pode
     ter capa (⋯ → Capa…): note.cover = {page: true} (volta à miniatura) | {color: null|hex, icon}. Dados no head (Store.putNote). */
  coverInfo(h) {
    const C = h && h.cover; if (!h || (C && C.page) || (!h.qb && !C)) return null;
    const chain = Store.folderChain(h.folderId), sub = [...chain].reverse().find((f) => f.subject) || chain[chain.length - 1];
    const def = h.qb && h.qb.bank ? '#f59e0b' : (sub && sub.color) || FOLDER_COLORS[0];
    const name = h.qb ? (h.qb.bank ? 'Caderno de erros' : h.title.replace(/^Questões — /, '')) : h.title;
    const sub2 = h.qb ? (h.qb.bank ? `${h.qb.n} para refazer` : h.qb.n ? `${h.qb.n} questões` : 'vazio') : '';
    return { color: (C && C.color) || def, def, icon: (C && C.icon) || (h.qb ? (h.qb.bank ? '📕' : '✍️') : '📓'), name, sub: sub2 };
  },
  coverEl(h, small) {
    const I = this.coverInfo(h); if (!I) return null;
    const d = el('div', { class: 'qcover' + (small ? ' sm' : '') }, el('span', { class: 'qc-spine' }), el('span', { class: 'qc-ico' }, I.icon), small ? null : el('span', { class: 'qc-name' }, I.name), small || !I.sub ? null : el('span', { class: 'qc-n' }, I.sub));
    d.style.setProperty('--c', I.color); return d;
  },
  async coverDialog(h) {
    const note = await Store.getNote(h.id); if (!note) return; const base = this.coverInfo({ ...h, cover: null }) || this.coverInfo({ ...h, cover: {} });
    let cur = { ...(note.cover || (h.qb ? {} : { page: true })) };
    const ICONS = ['✍️', '📕', '📘', '📗', '📙', '📓', '🧠', '⚖️', '💻', '🔢', '📊', '🗣️', '🧮', '🌎', '🧪', '📜', '💡', '⭐'];
    const prev = el('div', { class: 'nthumb cv-prev' }), body = el('div', { class: 'cv-dlg' });
    const paint = () => {
      prev.innerHTML = ''; const cv = this.coverEl({ ...h, cover: cur.page ? { page: true } : { color: cur.color || null, icon: cur.icon || null } }); prev.classList.toggle('has-cover', !!cv); prev.append(cv || (h.thumb ? el('img', { src: h.thumb, alt: '' }) : ''));
      kind.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === (cur.page ? 0 : 1))); opts.classList.toggle('hidden', !!cur.page);
      cols.querySelectorAll('.cv-c').forEach((b) => b.classList.toggle('on', (b.dataset.c || null) === (cur.color || null))); icons.querySelectorAll('.cv-i').forEach((b) => b.classList.toggle('on', b.textContent === (cur.icon || (base && base.icon))));
    };
    const kind = el('div', { class: 'seg' }, el('button', { onclick: () => { cur = { page: true }; paint(); } }, 'Página'), el('button', { onclick: () => { if (cur.page) cur = {}; paint(); } }, 'Capa'));
    const cols = el('div', { class: 'cv-row' }, el('button', { class: 'cv-c def', title: 'Cor da pasta', style: { background: base ? base.def : FOLDER_COLORS[0] }, onclick: () => { cur.color = null; paint(); } }, 'pasta'),
      ...FOLDER_COLORS.map((c) => { const b = el('button', { class: 'cv-c', style: { background: c }, onclick: () => { cur.color = c; paint(); } }); b.dataset.c = c; return b; }));
    const icons = el('div', { class: 'cv-row' }, ...ICONS.map((ic) => el('button', { class: 'cv-i', onclick: () => { cur.icon = ic; paint(); } }, ic)));
    const opts = el('div', { class: 'cv-opts' }, el('small', {}, 'Cor'), cols, el('small', {}, 'Ícone'), icons);
    body.append(el('div', { class: 'cv-top' }, prev, kind), opts); paint();
    const ok = await openModal({ title: 'Capa — ' + h.title, body, buttons: [{ label: 'Cancelar', value: false }, { label: 'Salvar', cls: 'primary', value: true }] });
    if (!ok) return; note.cover = cur.page && !h.qb ? null : cur.page ? { page: true } : { color: cur.color || null, icon: cur.icon || null }; await Store.putNote(note); this.render();
  },
  openFolder(id) { this.folder = id; this.view = 'home'; this.query = ''; $('#libSearch').value = ''; this.selected.clear(); this.render(); $('.lib-scroll').scrollTop = 0; },
  /* ---- seleção múltipla ---- */
  toggleSel(k) { this.selected.has(k) ? this.selected.delete(k) : this.selected.add(k); this.render(); },
  renderSelBar() {
    const bar = $('#selActions'); bar.classList.toggle('hidden', !this.selecting); if (!this.selecting) return;
    const n = this.selected.size; bar.innerHTML = '';
    const B = (l, fn, cls = '') => el('button', { class: 'btn ' + cls, disabled: !n, onclick: fn }, l);
    bar.append(el('b', {}, n ? `${n} selecionado(s)` : 'Toque nos itens para selecionar'), el('span', { class: 'sp' }),
      B('Mover…', () => this.moveSelected()), B('Excluir', () => this.deleteSelected(), 'danger'),
      el('button', { class: 'btn ghost', onclick: () => { this.selecting = false; this.selected.clear(); this.render(); } }, 'Cancelar'));
  },
  async moveSelected() {
    const fIds = [...this.selected].filter((k) => k.startsWith('f:')).map((k) => k.slice(2));
    const exclude = new Set(fIds.flatMap((id) => [id, ...this.descendants(id).map((x) => x.id)]));
    const dest = await this.folderPicker('Mover para', exclude); if (dest === undefined) return;
    for (const k of this.selected) {
      if (k.startsWith('n:')) { const n = await Store.getNote(k.slice(2)); if (n) { n.folderId = dest; await Store.putNote(n); } }
      else { const f = Store.folders.find((x) => x.id === k.slice(2)); if (f) f.parentId = dest; }
    }
    await Store.saveFolders(); Drive.schedule(); this.selecting = false; this.selected.clear(); this.render(); 
  },
  async deleteSelected() {
    const notes = [...this.selected].filter((k) => k.startsWith('n:')), folders = [...this.selected].map((k) => k.startsWith('f:') && Store.folders.find((x) => x.id === k.slice(2))).filter(Boolean);
    let mode = 'keep';
    if (folders.length) { mode = await this.folderDeleteDialog(folders, notes.length); if (!mode) return; }
    const group = uid();
    for (const k of notes) await Store.trashNote(k.slice(2), group);
    for (const f of folders) { if (Store.folders.includes(f)) await (mode === 'all' ? this.removeFolderDeep(f, group) : this.removeFolder(f, group)); }
    this.selecting = false; this.selected.clear(); this.render(); toast('Itens movidos para a Lixeira (30 dias para restaurar)', 2500);
  },
  /* tudo o que está dentro de uma pasta (subpastas em qualquer nível e notas) */
  folderContents(f) {
    const ids = new Set([f.id]); let grew = true;
    while (grew) { grew = false; for (const x of Store.folders) if (x.parentId && ids.has(x.parentId) && !ids.has(x.id)) { ids.add(x.id); grew = true; } }
    const notes = Object.values(Store.heads).filter((h) => ids.has(h.folderId));
    return { ids, notes, subfolders: ids.size - 1 };
  },
  /* pergunta: excluir tudo ou só a pasta (conteúdo sobe um nível) → 'all' | 'keep' | false */
  folderDeleteDialog(folders, extraNotes = 0) {
    let n = 0, sub = 0; for (const f of folders) { const c = this.folderContents(f); n += c.notes.length; sub += c.subfolders; }
    const one = folders.length === 1, what = [n ? `${n} nota(s)` : null, sub ? `${sub} subpasta(s)` : null].filter(Boolean).join(' e ');
    const intro = one ? (what ? `A pasta "${folders[0].name}" tem ${what}.` : `A pasta "${folders[0].name}" está vazia.`) : (what ? `As ${folders.length} pastas têm ${what}.` : `As ${folders.length} pastas estão vazias.`);
    const body = el('div', {},
      el('p', {}, intro),
      extraNotes ? el('p', { class: 'lbl-sm' }, `As ${extraNotes} nota(s) selecionadas fora das pastas também serão excluídas.`) : null,
      el('p', { class: 'lbl-sm' }, (what ? '"Excluir tudo" leva também as notas e subpastas de dentro. "Só a pasta" mantém o conteúdo, que vai para a pasta de cima. ' : '') + 'Tudo fica na Lixeira por 30 dias e pode ser restaurado.'));
    const buttons = [{ label: 'Cancelar', value: false }];
    if (what) buttons.push({ label: 'Só a pasta', value: 'keep' }, { label: 'Excluir tudo', cls: 'danger', value: 'all' });
    else buttons.push({ label: 'Excluir', cls: 'danger', value: 'keep' });
    return openModal({ title: 'Excluir ' + (folders.length === 1 ? 'pasta' : 'pastas'), body, buttons });
  },
  async removeFolderDeep(f, group = uid()) { // pasta, subpastas e notas vão juntas para a lixeira
    const c = this.folderContents(f);
    for (const h of c.notes) await Store.trashNote(h.id, group);
    await Store.trashFolders(Store.folders.filter((x) => c.ids.has(x.id)), group); Drive.schedule();
    if (c.ids.has(this.folder)) this.folder = f.parentId || null;
  },
  /* ---------- tela da Lixeira ---------- */
  renderTrash(grid) {
    const T = Store.trash, now = Date.now(), days = (at) => Math.max(0, Math.ceil((at + Store.TRASH_DAYS * 864e5 - now) / 864e5));
    const groups = {};
    for (const [id, x] of Object.entries(T.folders)) (groups[x.group] = groups[x.group] || { folders: [], notes: [], at: x.at }).folders.push({ id, ...x });
    for (const [id, x] of Object.entries(T.notes)) (groups[x.group] = groups[x.group] || { folders: [], notes: [], at: x.at }).notes.push({ id, ...x });
    const list = Object.entries(groups).sort((a, b) => b[1].at - a[1].at);
    const bar = $('#selActions'); bar.classList.toggle('hidden', !list.length); bar.innerHTML = '';
    if (list.length) bar.append(el('span', { class: 'lbl-sm' }, `Itens excluídos ficam aqui por ${Store.TRASH_DAYS} dias e depois são apagados de vez.`), el('span', { class: 'sp' }),
      el('button', { class: 'btn danger', onclick: async () => { if (!(await confirmBox('Esvaziar lixeira', 'Apagar de vez tudo o que está na Lixeira? Não dá para desfazer (no Drive, os arquivos vão para a lixeira do Drive).', 'Esvaziar', true))) return; const n = await Store.purgeTrash(); toast(`${n} item(ns) apagados de vez`); this.render(); } }, 'Esvaziar lixeira'));
    for (const [g, it] of list) {
      const inF = new Set(it.folders.map((f) => f.id));
      const tops = it.folders.filter((f) => !inF.has(f.folder.parentId));
      const looseNotes = it.notes.filter((n) => !inF.has(n.head.folderId));
      const mk = (iconHtml, name, sub, at) => {
        const mb = el('button', { class: 'icon-btn more', title: 'Opções' }); mb.innerHTML = icon('more');
        const open = (anchor) => menu(anchor, [
          { label: 'Restaurar', icon: 'undo', run: async () => { const r = await Store.restoreTrash(g); toast(`Restaurado: ${r.notes} nota(s)` + (r.folders ? ` e ${r.folders} pasta(s)` : ''), 2000); this.render(); } },
          { label: 'Excluir de vez', icon: 'trash', danger: true, run: async () => { if (!(await confirmBox('Excluir de vez', `Apagar de vez "${name}"? Não dá para desfazer.`, 'Excluir', true))) return; await Store.purgeTrash((x) => x.group === g); this.render(); } },
        ]);
        mb.onclick = (e) => { e.stopPropagation(); open(mb); };
        return el('div', { class: 'item trash-item', onclick: (e) => open(e.currentTarget.querySelector('.more')) }, iconHtml,
          el('div', { class: 'meta' }, el('div', { class: 'dt' }, `${days(at)} dia(s) para restaurar`), el('div', { class: 'nm' }, name), el('div', { class: 'cnt' }, sub)), mb);
      };
      for (const f of tops) { const nNotes = it.notes.length, nSub = it.folders.length - 1; grid.append(mk(el('div', { class: 'ficon', html: folderSvg(f.folder.color || FOLDER_COLORS[0]) }), f.folder.name, [nNotes ? `${nNotes} nota(s)` : 'pasta vazia', nSub > 0 ? `${nSub} subpasta(s)` : null].filter(Boolean).join(' · '), f.at)); }
      for (const n of looseNotes) grid.append(mk(el('div', { class: 'nthumb' }, n.head.thumb ? el('img', { src: n.head.thumb, alt: '' }) : null), n.head.title, `${n.head.pages} pág.`, n.at));
    }
    $('#libEmpty').classList.toggle('hidden', list.length > 0);
    $('#libEmpty p').textContent = list.length ? '' : 'A Lixeira está vazia.';
  },
  /* ---- pastas ---- */
  async removeFolder(f, group = uid()) { // só a pasta: o conteúdo sobe um nível e a pasta (vazia) vai para a lixeira
    const up = f.parentId || null;
    for (const h of Object.values(Store.heads)) if (h.folderId === f.id) { const n = await Store.getNote(h.id); n.folderId = up; await Store.putNote(n); }
    for (const c of this.children(f.id)) c.parentId = up;
    await Store.trashFolders([f], group); Drive.schedule();
    if (this.folder === f.id) this.folder = up;
  },
  folderTreeOptions(exclude = new Set()) {
    const out = [], walk = (pid, depth) => { for (const f of this.sortItems(this.children(pid), (x) => x.name, () => 0)) { if (exclude.has(f.id)) continue; out.push([f.id, ' '.repeat(depth) + f.name]); walk(f.id, depth + 1); } };
    walk(null, 0); return out;
  },
  async folderPicker(title, exclude = new Set(), current = null) {
    const sel = el('select', {}, el('option', { value: '' }, 'Início (sem pasta)'), ...this.folderTreeOptions(exclude).map(([id, n]) => el('option', { value: id }, n)));
    sel.value = current || '';
    const ok = await openModal({ title, body: el('div', { class: 'field' }, el('label', {}, 'Pasta de destino'), sel), buttons: [{ label: 'Cancelar', value: false }, { label: 'Mover', cls: 'primary', value: true }] });
    return ok ? sel.value || null : undefined;
  },
  folderMenu(anchor, f) {
    menu(anchor, [
      { label: 'Renomear', icon: 'pen', run: async () => { const n = await askText('Renomear pasta', f.name); if (n) { f.name = n; await Store.saveFolders(); Drive.schedule(); this.render(); } } },
      { label: 'Cor da pasta', icon: 'palette', run: () => colorPop(anchor, f.color || FOLDER_COLORS[0], async (c) => { f.color = c; await Store.saveFolders(); this.render(); }, FOLDER_COLORS.concat(['#111827', '#a16207', '#be185d', '#1d4ed8', '#15803d', '#b91c1c'])) },
      ...(f.subject && typeof Tec !== 'undefined' ? [{ label: 'Adicionar questões (PDF)', icon: 'plus', run: () => Tec.addToSubject(f) }] : []),
      ...(f.subject && typeof Estr !== 'undefined' ? [{ label: 'Trazer questões das aulas…', icon: 'pages', run: async () => { try { const id = await Tec.qbook(f), n = await Store.getNote(id); if (n) await Estr.pick(n, f); } catch (e) { logError(e, 'aulas'); } } }] : []),
      { label: 'Nova pasta dentro', icon: 'folder', run: () => this.newFolder(f.id) },
      { label: 'Nova matéria dentro', icon: 'timer', run: () => this.newFolder(f.id, true) },
      f.subject ? { label: 'Deixar de ser matéria', icon: 'timer', run: () => { this.setSubject([f], false);  } } : { label: 'Marcar como matéria', icon: 'timer', run: () => { this.setSubject([f], true); hint('subject', `"${f.name}" agora é uma matéria: o tempo de estudo das notas dela conta separado`, 2600); } },
      ...(this.children(f.id).length ? [{ label: 'Transformar as subpastas em matérias', icon: 'timer', run: async () => { const kids = this.children(f.id); if (!(await confirmBox('Subpastas viram matérias', `As ${kids.length} pastas dentro de "${f.name}" (${kids.slice(0, 5).map((k) => k.name).join(', ')}${kids.length > 5 ? '…' : ''}) passam a contar tempo de estudo separado.`, 'Transformar'))) return; this.setSubject(kids, true);  } }] : []),
      { label: 'Mover para…', icon: 'move', run: async () => { const d = await this.folderPicker('Mover pasta', new Set([f.id, ...this.descendants(f.id).map((x) => x.id)]), f.parentId); if (d !== undefined) { f.parentId = d; await Store.saveFolders(); Drive.schedule(); this.render(); } } },
      { label: 'Grupo de predefinições…', icon: 'layers', run: async () => {
        const G = Store.settings.presetGroups; const sel = el('select', {}, el('option', { value: '' }, '(herdar da pasta de cima)'), ...G.map((g) => el('option', { value: g.id }, g.name))); sel.value = f.groupId || '';
        const ok = await openModal({ title: 'Grupo da pasta "' + f.name + '"', body: el('div', { class: 'field' }, el('label', {}, 'Cores e espessuras usadas nas notas desta pasta (e das pastas dentro dela)'), sel, el('p', { class: 'lbl-sm' }, 'Crie e edite grupos dentro de uma nota, no botão do grupo no topo da barra de predefinições.')), buttons: [{ label: 'Cancelar', value: false }, { label: 'Salvar', cls: 'primary', value: true }] });
        if (ok) { if (sel.value) f.groupId = sel.value; else delete f.groupId; await Store.saveFolders();  }
      } },
      '-',
      { label: 'Excluir pasta', icon: 'trash', danger: true, run: async () => {
        const mode = await this.folderDeleteDialog([f]); if (!mode) return;
        await (mode === 'all' ? this.removeFolderDeep(f) : this.removeFolder(f)); this.render(); toast(mode === 'all' ? 'Pasta e conteúdo excluídos' : 'Pasta excluída', 1500);
      } },
    ]);
  },
  noteMenu(anchor, h) {
    menu(anchor, [
      { label: 'Renomear', icon: 'pen', run: async () => { const t = await askText('Renomear nota', h.title); if (t) { const n = await Store.getNote(h.id); n.title = t; n.updated = Date.now(); await Store.putNote(n); this.render(); } } },
      { label: 'Abrir ao lado da última nota', icon: 'sidebar', run: () => SplitView.openFromLibrary(h.id) },
      { label: 'Capa…', icon: 'palette', run: () => this.coverDialog(h) },
      { label: QuickSwitch.isPinned(h.id) ? 'Desafixar de Alternar rapidamente' : 'Fixar em Alternar rapidamente', icon: 'layers', run: () => QuickSwitch.pin(h.id) },
      { label: 'Mover para…', icon: 'folder', run: () => this.moveDialog(h) },
      { label: 'Duplicar', icon: 'copy', run: async () => { const n = await Store.getNote(h.id); const c = clone(n); c.id = uid(); c.title = n.title + ' (cópia)'; c.created = c.updated = Date.now(); await Store.putNote(c); await Store.setThumb(c.id, h.thumb); this.render(); } },
      { label: 'Exportar…', icon: 'download', run: async () => ExportPanel.open(await Store.getNote(h.id)) },
      { label: 'Compartilhar PDF…', icon: 'external', run: async () => ExportPanel.open(await Store.getNote(h.id), { share: true }) },
      { label: 'Abrir no Google Drive', icon: 'external', run: () => Drive.openInDrive(h.id) },
      '-',
      { label: 'Excluir', icon: 'trash', danger: true, run: async () => { await Store.trashNote(h.id); this.render(); toast(`"${h.title}" foi para a Lixeira (30 dias para restaurar)`, 2500); } },
    ]);
  },
  async moveDialog(h) {
    const d = await this.folderPicker('Mover nota', new Set(), h.folderId); if (d === undefined) return;
    const n = await Store.getNote(h.id); n.folderId = d; await Store.putNote(n); this.render(); 
  },
  async newFolder(parentId = this.folder, subject = false) {
    const n = await askText(subject ? 'Nova matéria' : 'Nova pasta', '', subject ? 'Nome da matéria (ex.: Direito Penal I) — o tempo de estudo das notas dela soma separado' : 'Nome da pasta (ex.: Direito Penal I)'); if (!n) return;
    const color = FOLDER_COLORS[Store.folders.length % FOLDER_COLORS.length];
    const f = { id: uid(), name: n, parentId: parentId || null, color, created: Date.now(), ...(subject ? { subject: true } : {}) }; Store.folders.push(f); await Store.saveFolders(); Drive.schedule();
    if (subject && typeof Tec !== 'undefined') await Tec.qbook(f); /* v1.32: a matéria já nasce com o caderno de questões */
    this.render();
  },
  /* v0.35: pasta-matéria (f.subject) — o tempo de estudo das notas dela e das subpastas soma para ela */
  async setSubject(list, on) { for (const f of list) { if (on) f.subject = true; else delete f.subject; } await Store.saveFolders(); Drive.schedule();
    if (on && typeof Tec !== 'undefined') for (const f of list) await Tec.qbook(f); /* v1.32: caderno "Questões — <matéria>" (não recria se já existe) */
    this.render(); },
  fabMenu(anchor) {
    menu(anchor, [
      { label: 'Nova nota', icon: 'pen', run: async () => { const n = await newNoteDialog(this.folder); if (n) App.openNote(n.id); } },
      { label: 'Nova pasta', icon: 'folder', run: () => this.newFolder() },
      { label: 'Nova matéria', icon: 'timer', run: () => this.newFolder(this.folder, true) },
      '-',
      { label: 'Importar PDF', icon: 'file', run: () => this.importPdf() },
      { label: 'Caderno de erros (questões do TEC)', icon: 'layers', run: () => Tec.bankCreate() }, /* v1.26; v1.27: caderno de erros */
      { label: 'Restaurar cópia do Traço (.json)', icon: 'download', run: () => importAll() },
    ]);
  },

  async importPdf() {
    const f = await pickPdf(); if (!f) return;
    try {
      const pages = await importPdfUI(f); if (!pages) return; /* v2.7.0 */
      const note = newNote({ title: f.name.replace(/\.pdf$/i, ''), folderId: this.folder, mode: 'pages', template: { ...Store.settings.template, type: 'blank' } });
      note.pages = pages; await Store.putNote(note);
      App.openNote(note.id);
    } catch (e) { console.error(e); toast('Não foi possível abrir o PDF: ' + e.message, 5000); }
  },
};

/* v1.3.0: "Arrumar o Drive" — analisa (Drive.tidyPlan), mostra a lista e só executa (Drive.tidyRun) depois do OK */
async function tidyDrive() {
  if (!Drive.configured() || !Drive.hasAuth()) return toast('Conecte o Drive primeiro', 3000);
  let plan;
  const HA = Progress.open('Analisando o Drive', { phase: 'Lendo as pastas do backup', delay: 0 }); /* v2.7.0 */
  try { plan = await Drive.tidyPlan((n) => HA.set({ info: { 'Pastas lidas': n } })); HA.close(); }
  catch (e) { return HA.fail(e.needAuth ? 'Conecte o Drive primeiro' : 'Não deu para analisar: ' + e.message); }
  const mv = plan.ops.filter((o) => o.op === 'move'), tr = plan.ops.filter((o) => o.op === 'trash'), trF = tr.filter((o) => o.folder), trA = tr.filter((o) => !o.folder);
  if (!plan.ops.length) return openModal({ title: 'Arrumar o Drive', body: el('p', {}, `Nada repetido: o Drive já está organizado (${plan.scanned} pastas analisadas).` + (plan.kept.length ? ` ${plan.kept.length} pasta(s) com o mesmo nome ficaram separadas porque são notas diferentes.` : '')), buttons: [{ label: 'Ok', cls: 'primary', value: true }] });
  const line = (txt, sub) => el('li', {}, el('span', {}, txt), sub ? el('small', { class: 'muted', style: { display: 'block' } }, sub) : null);
  const sec = (t, items) => items.length ? el('div', {}, el('h4', { style: { margin: '12px 0 4px' } }, t), el('ul', { style: { margin: 0, paddingLeft: '18px' } }, ...items.slice(0, 250), items.length > 250 ? el('li', {}, `… e mais ${items.length - 250}`) : null)) : null;
  const body = el('div', {},
    el('p', {}, `Analisei ${plan.scanned} pastas. Vou juntar ${trF.length} pasta(s) repetida(s) (${mv.length} item(ns) mudam de lugar) e mandar ${trA.length} cópia(s) antiga(s) para a lixeira do Drive. Nada que o app usa é apagado, e tudo que vai para a lixeira pode ser recuperado por 30 dias.`),
    el('div', { style: { maxHeight: '48vh', overflow: 'auto', fontSize: '13px' } },
      sec('Pastas repetidas que serão juntadas', trF.map((o) => line(o.path, o.why))),
      sec('Itens que mudam de lugar', mv.map((o) => line(o.path, '→ ' + o.dest))),
      sec('Cópias antigas para a lixeira', trA.map((o) => line(o.path, o.why))),
      plan.kept.length ? sec('Ficam como estão (notas diferentes com o mesmo nome)', plan.kept.map((p) => line(p))) : null));
  const ok = await openModal({ title: 'Arrumar o Drive', body, wide: true, buttons: [{ label: 'Cancelar', value: false }, { label: 'Arrumar', cls: 'primary', value: true }] });
  if (!ok) return;
  const H = Progress.open('Arrumando o Drive', { unit: 'mudanças', phase: 'Juntando pastas e movendo itens', delay: 0 });
  try { await Drive.tidyRun(plan, (i, t) => H.set({ done: i, total: t })); H.ok(`${trF.length} pasta(s) juntada(s), ${trA.length} cópia(s) na lixeira do Drive`); }
  catch (e) { H.fail('Parou no meio: ' + e.message + ' — toque em "Arrumar o Drive" de novo para continuar'); }
}
/* ===== Configurações ===== */
async function openSettings(focus) {
  const S = Store.settings, D = S.drive;
  const body = el('div', {});
  // --- Drive
  const cid = el('input', { type: 'text', value: D.clientId || '', placeholder: 'xxxxxxxx.apps.googleusercontent.com' });
  const sec = el('input', { type: 'password', value: D.clientSecret || '', placeholder: 'Opcional — evita ter que reconectar a cada hora' });
  const auto = el('input', { type: 'checkbox' }); auto.checked = D.enabled !== false;
  const stTxt = () => (Drive.configured() ? (Drive.hasAuth() ? '✅ Conectado.' : '⚠️ Configurado, mas precisa conectar.') + (D.lastSync ? ' Último backup: ' + new Date(D.lastSync).toLocaleString('pt-BR') : '') : 'Backup no Drive desligado.') + (Drive.lastErr ? ' — Erro do login: ' + Drive.lastErr : '');
  const status = el('p', {}, stTxt());
  const saveDrive = () => { const changed = cid.value.trim() !== D.clientId || sec.value.trim() !== (D.clientSecret || ''); D.clientId = cid.value.trim(); D.clientSecret = sec.value.trim(); D.enabled = auto.checked && (!!D.clientId || Drive.native()); if (changed) { delete D.refreshToken; Drive.token = null; } Store.saveSettings.flush(); Drive.refreshStatus(); };
  const B = (label, cls, fn) => el('button', { class: 'btn ' + cls, onclick: fn }, label);
  const driveSec = el('div', { class: 'set-sec', id: 'set-drive' }, el('h3', {}, 'Backup automático no Google Drive'),
    el('p', {}, 'Suas notas ficam salvas no tablet e são copiadas automaticamente para o seu Drive alguns segundos depois de cada alteração, organizadas como: Traço Notas › nome da pasta › título da nota. O Drive guarda o histórico de versões de cada arquivo.'),
    !Drive.canUse() ? el('p', { style: { color: 'var(--danger)' } }, 'Atenção: o backup só funciona quando o app está hospedado em um endereço https (veja o guia de instalação).') : null,
    ...(Drive.native() ? [el('p', { class: 'muted' }, 'No Traço Nativo o login é pela conta Google do tablet (não precisa de Client ID).')] : [ /* v1.0 */
    el('div', { class: 'field' }, el('label', {}, 'Client ID (OAuth do Google Cloud)'), cid),
    el('div', { class: 'field' }, el('label', {}, 'Client Secret (opcional, recomendado)'), sec),
    el('div', { class: 'field' }, el('label', {}, 'URI de redirecionamento e origem para cadastrar no Google Cloud'), el('code', { class: 'k' }, Drive.redirectUri()), el('code', { class: 'k' }, location.origin))]),
    el('label', { class: 'chk', style: { marginBottom: '10px' } }, auto, 'Backup automático ligado'),
    UI.check('Salvar também uma cópia em PDF de cada nota (para ler direto no Drive)', D.pdf !== false, (v) => { D.pdf = v; Store.saveSettings(); }),
    el('div', { class: 'field' }, el('label', {}, 'Qualidade do PDF no Drive (mais alta = arquivo maior e mais memória para gerar)'), (() => { const s = el('select', {}, el('option', { value: '150' }, 'Normal · 150 dpi'), el('option', { value: '200' }, 'Alta · 200 dpi (padrão)'), el('option', { value: '300' }, 'Máxima · 300 dpi')); s.value = String(D.pdfDpi || 200); s.addEventListener('change', () => { D.pdfDpi = +s.value; D.pdfCrash = {}; Store.saveSettings(); }); return s; })()),
    status,
    el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
      B(Drive.native() ? 'Conectar' : 'Salvar e conectar', 'primary', async () => { if (Drive.native()) auto.checked = true; /* v1.0.1: no nativo, conectar já liga o backup (antes a caixa desmarcada deixava "desligado") */ saveDrive(); if (D.clientId || Drive.native()) { status.textContent = 'Conectando…'; await Drive.connect(); auto.checked = D.enabled !== false; status.textContent = stTxt(); } else toast('Informe o Client ID'); }),
      B('Fazer backup agora', '', () => { saveDrive(); Drive.sync(true); }),
      B('Arrumar o Drive…', '', () => tidyDrive()), /* v1.3.0 */
      B('Restaurar do Drive', '', async () => {
        saveDrive(); if (!(await confirmBox('Restaurar do Drive', 'Baixar as notas do Drive? Notas que estão mais novas no Drive substituem as do tablet; as demais ficam como estão.', 'Restaurar'))) return;
        RestorePanel.start(); /* v1.90.3: painel com barra, velocidade, tempo restante, arquivo atual, falhas e Parar */
      }),
      Drive.hasAuth() ? B('Desconectar', 'ghost danger', () => { Drive.disconnect(); toast('Drive desconectado'); }) : null));
  body.append(driveSec);
  /* v0.51: a seção "Você" (S.userName) saiu — o nome não aparece mais desde a v0.37 */
  // --- Escrita
  const chk = (label, key, after) => UI.check(label, S[key], (v) => { S[key] = v; Store.saveSettings(); after && after(v); });
  const th = el('select', {}, el('option', { value: 'auto' }, 'Automático'), el('option', { value: 'light' }, 'Claro'), el('option', { value: 'dark' }, 'Escuro')); th.value = S.theme || 'auto'; th.addEventListener('change', () => { S.theme = th.value; Store.saveSettings(); App.applyTheme(); });
  const barSl = UI.slider('Tamanho', 55, 130, 1, Math.round(barScale() * 100), (v) => { S.barScale = v / 100; Store.saveSettings(); applyBarSize(); }, (v) => v + '%');
  const bar = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, UI.seg([['normal', 'Normal'], ['compact', 'Compacta'], ['mini', 'Bem compacta']], S.barSize || 'compact', (v) => { S.barSize = v; S.barScale = BAR_PRESETS[v]; Store.saveSettings(); applyBarSize(); const r = barSl.querySelector('input'); r.value = Math.round(S.barScale * 100); r.dispatchEvent(new Event('input')); }), barSl);
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Aparência e barras'),
    el('div', { class: 'field' }, el('label', {}, 'Tamanho das barras do editor (mais estreitas deixam mais espaço para escrever)'), bar),
    UI.check('Barras em vidro (transparentes)', S.glassBars !== false, (v) => { S.glassBars = v; Store.saveSettings(); const e = document.getElementById('editor'); if (e) e.classList.toggle('noglass', !v); }), /* v1.36 */
    el('div', { class: 'field' }, el('label', {}, 'Tom do vidro das barras'), UI.seg(GLASS_TONES.map((t) => [t[0], t[1]]), S.glassTone || 'light', (v) => { S.glassTone = v; Store.saveSettings(); glassTone(); })), /* v1.77.5 */
    UI.check('Botão de avançar a escrita (rola de lado até o fim da última palavra; arraste o botão para mudar o lugar dele)', S.advBtn !== false, (v) => { S.advBtn = v; Store.saveSettings(); if (typeof AdvBtn !== 'undefined') AdvBtn.sync(); }), /* v1.84 */
    UI.slider('O botão de avançar só aparece com zoom a partir de', 100, 1000, 50, S.advMinZ ?? 500, (v) => { S.advMinZ = v; Store.saveSettings(); if (typeof AdvBtn !== 'undefined') AdvBtn.sync(); }, (v) => v + '%'), /* v2.22.3 */
    UI.slider('Onde a última letra da linha para ao avançar (0 = na borda esquerda, 50 = no meio)', 0, 60, 5, S.advTo ?? 25, (v) => { S.advTo = v; Store.saveSettings(); }, (v) => v + '%'), /* v1.88 */
    UI.check('Avançar sozinho ao levantar a caneta perto da borda direita', !!S.autoAdvance, (v) => { S.autoAdvance = v; Store.saveSettings(); }),
    UI.check('Esconder as barras do topo enquanto escrevo com a caneta', S.hideWhileWriting !== false, (v) => { S.hideWhileWriting = v; Store.saveSettings(); }),
    UI.slider('Barras voltam depois de parar de escrever', 1, 15, 0.5, +S.writeHideSec || 2.5, (v) => { S.writeHideSec = v; Store.saveSettings(); }, (v) => String(v).replace('.', ',') + ' s'),
    el('p', { class: 'muted' }, 'Tela cheia: toque duplo com o dedo numa área vazia da nota. Para trazer as barras de volta, toque no topo da tela.'),
    el('div', { class: 'field' }, el('label', {}, 'Tema do app'), th)));
  { /* v2.4.0: alinhamento novo (js/align.js), estilo Canva */
    const prev = el('div', { class: 'al-prev' }); prev.innerHTML = '<svg viewBox="0 0 240 92" width="240" height="92" aria-hidden="true"><rect x="16" y="14" width="56" height="40" rx="5" fill="none" stroke="var(--muted)" stroke-width="1.5"/><rect x="92" y="14" width="56" height="40" rx="5" fill="none" stroke="var(--accent)" stroke-width="2"/><rect x="168" y="14" width="56" height="40" rx="5" fill="none" stroke="var(--muted)" stroke-width="1.5"/><rect x="14" y="12" width="60" height="44" rx="6" fill="none" stroke="var(--accent)" stroke-opacity=".4"/><line x1="8" y1="14" x2="232" y2="14" stroke="var(--accent)" stroke-width="1"/><line x1="72" y1="72" x2="92" y2="72" stroke="var(--accent)"/><line x1="148" y1="72" x2="168" y2="72" stroke="var(--accent)"/><line x1="72" y1="68" x2="72" y2="76" stroke="var(--accent)"/><line x1="92" y1="68" x2="92" y2="76" stroke="var(--accent)"/><line x1="148" y1="68" x2="148" y2="76" stroke="var(--accent)"/><line x1="168" y1="68" x2="168" y2="76" stroke="var(--accent)"/><rect x="70" y="78" width="24" height="12" rx="6" fill="var(--accent)"/><text x="82" y="87" font-size="8" fill="#fff" text-anchor="middle" font-family="system-ui">20</text><rect x="146" y="78" width="24" height="12" rx="6" fill="var(--accent)"/><text x="158" y="87" font-size="8" fill="#fff" text-anchor="middle" font-family="system-ui">20</text></svg>';
    const ck = (lab, k, def) => UI.check(lab, def ? S[k] !== false : !!S[k], (v) => { S[k] = v; Store.saveSettings(); });
    body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Alinhamento'),
      el('p', {}, 'Ao mover ou redimensionar formas, textos, post-its, imagens e tabelas, o item gruda em bordas e centros e aparece uma linha-guia fina azul, só entre ele e o objeto alinhado. Escrita à mão só gruda no meio da página. Para mover livre, apoie um 2º dedo na tela (ou use a caneta).'), prev,
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        ck('Outros objetos: bordas e centros dos objetos que estão na tela', 'snapObjects', true),
        ck('Tabelas: a escrita movida centraliza na célula e assenta na linha guia', 'snapTable', true), /* v2.6.2 */
        ck('Página: bordas e meio da página', 'snapPage', true),
        ck('Espaçamento igual: mostra e gruda quando o espaço entre os itens fica igual', 'alignGap', true),
        ck('Tamanho igual: ao redimensionar, gruda na largura/altura de outro objeto', 'alignSize', true),
        ck('Grudar na pauta/grade do modelo da página', 'alignGrid', false),
        ck('Ângulo: girar grudando a cada 15° (0°, 45°, 90°…)', 'snapAngle', true),
        ck('Proporção: ao redimensionar, grudar em 1:1 ou na proporção original', 'snapRatio', true),
        ck('Linhas retas da caneta e do marca-texto grudam a cada 15°', 'angleSnap', true),
        ck('Editar pontos das formas: o vértice gruda quando o lado fica a 0°, 45° ou 90° (um 2º dedo na tela solta)', 'vertexSnap', true))));
  }
  const zApply = () => { if (Editor.note) { Editor.clampCam(); Editor.requestRender(); } };
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Zoom'),
    el('p', {}, 'Até onde o movimento de pinça pode afastar e aproximar a folha. O menu de zoom (porcentagem no canto) segue estes limites.'),
    UI.check('Páginas coladas, com uma linha pontilhada mostrando onde a página quebra no PDF exportado (desligado = páginas separadas por um vão)', S.pageJoin !== false, (v) => { S.pageJoin = v; Store.saveSettings(); if (typeof Editor !== 'undefined' && Editor.note) { Editor.resetTiles && Editor.resetTiles(); Editor.computeLayout(); Editor.clampCam(); Editor.requestRender(); } }), /* v1.86 */
    UI.slider('Zoom mínimo (afastar)', 10, 100, 5, +S.zoomMin || 20, (v) => { S.zoomMin = v; Store.saveSettings(); zApply(); }, (v) => v + '%'),
    (() => { /* v0.23.3 */
      const sel = el('select', { onchange: () => { S.zoomQuality = sel.value; Store.saveSettings(); if (typeof Editor !== 'undefined' && Editor.evictTiles && Editor.tiles) { if (Editor.pcache) for (const pc of Editor.pcache.values()) if (pc.preview) pc.preview.stale = true; /* v1.1.0: miniaturas refeitas no tamanho da qualidade nova */ Editor.evictTiles(); } } }, Native.on ? el('option', { value: 'ultra' }, 'Ultra — guarda muito mais da nota em alta (só no app nativo; usa ~300 MB)') : null, el('option', { value: 'high' }, 'Alta — a página atual fica nítida ao tirar o zoom (usa mais memória)'), el('option', { value: 'eco' }, 'Econômica — menos memória (as bordas podem desfocar por um instante)'));
      sel.value = S.zoomQuality === 'ultra' && Native.on ? 'ultra' : S.zoomQuality === 'high' || S.zoomQuality === 'ultra' ? 'high' : 'eco';
      return el('div', { class: 'field' }, el('label', {}, 'Qualidade ao tirar o zoom'), sel);
    })(),
    /* v0.25.1: a 'Trava de rolagem (%)' saiu — as margens das barras definem quando a rolagem lateral trava (clampCam) */
    UI.slider('Zoom máximo (aproximar)', 200, 2000, 10, /* v1.2.6: de 10 em 10 (antes de 100 em 100: 750% não dava) */ +S.zoomMax || 800, (v) => { S.zoomMax = v; Store.saveSettings(); zApply(); }, (v) => v + '%'),
    el('p', { class: 'muted' }, 'No modo tela infinita o mínimo padrão é 10%.')));
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Escrita e caneta'),
    el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      chk('Ignorar a palma da mão em todo o app (toques grandes e toques enquanto a caneta escreve não fazem nada)', 'palmGuard'),
      (() => { /* v0.28: calibrar o tamanho da palma */ const info = el('small', { class: 'muted' }, ''); const upd = () => { info.textContent = Palm.last ? `Seu último toque: ${Palm.last} px` : 'Toque na tela para ver o tamanho do seu toque'; };
        upd(); const iv = setInterval(() => { if (!info.isConnected) return clearInterval(iv); upd(); }, 500);
        const cal = el('button', { class: 'btn', onclick: () => PalmCal.open() }, 'Calibrar a palma…'); /* v1.9 */
        const zn = el('small', { class: 'muted' }, S.palmZone && S.palmZone.on ? ' Zona da mão ligada (calibrada).' : '');
        return el('div', {}, UI.slider('Toque considerado palma a partir de', 20, 90, 2, +S.palmSize || 40, (v) => { S.palmSize = v; Store.saveSettings(); }, (v) => v + ' px'), UI.slider('Bloqueio do lado da mão (botão da barra)', 10, 90, 5, Palm.blockPct(), (v) => { S.sideBlockPct = v; Store.saveSettings(); }, (v) => v + '% da tela'), UI.slider('Faixa sempre dedo (lado da outra mão)', 0, 50, 5, Math.round(Palm.safeFrac() * 100), (v) => { S.fingerSafe = v / 100; Store.saveSettings(); }, (v) => v ? v + '% da tela' : 'desligada'), info, zn,
          /* v1.54.1: tempos de bloqueio depois da caneta configuráveis (0 = desligado) */
          UI.slider('Bloqueio do lado da mão depois da caneta', 0, 3000, 100, S.palmZone && S.palmZone.on ? (+S.palmZone.ms || 600) : 0, (v) => { const Z = S.palmZone || { dx: -40, dy: -120, ms: 600 }; S.palmZone = { ...Z, on: v > 0, ms: v > 0 ? v : Z.ms }; zn.textContent = ''; Store.saveSettings(); }, (v) => v ? (v / 1000).toLocaleString('pt-BR') + ' s' : 'desligado'),
          UI.slider('Bloqueio de todo toque na folha logo depois da caneta', 0, 1000, 50, S.penGuardMs ?? 300, (v) => { S.penGuardMs = v; Store.saveSettings(); }, (v) => v ? v + ' ms' : 'desligado'),
          el('div', { style: { marginTop: '8px' } }, cal)); })(),
      chk('Rabiscar para apagar (zigue-zague com a caneta por cima do que quer apagar)', 'scribbleErase'),
      typeof Spell !== 'undefined' ? Spell.section() : null, /* v2.15 */
      UI.slider('Sensibilidade à pressão', 0, 1, 0.05, S.pressureSens ?? 0.6, (v) => { S.pressureSens = v; S.pressure = v > 0; Store.saveSettings(); }, (v) => (v === 0 ? 'sem' : Math.round(v * 100) + '%')),
      (() => { /* v0.23: mão que escreve → onde valem os toques de 2/3 dedos (desfazer/refazer) */
        const sel = el('select', { onchange: () => { S.hand = sel.value; Store.saveSettings(); } }, el('option', { value: 'right' }, 'Destro (vale só na metade esquerda)'), el('option', { value: 'left' }, 'Canhoto (vale só na metade direita)'), el('option', { value: 'none' }, 'Tela toda'));
        sel.value = S.hand || 'right';
        return el('div', { class: 'field' }, el('label', {}, 'Mão que escreve — toques de 2 e 3 dedos (desfazer/refazer) do lado da palma são ignorados'), sel);
      })(),
      UI.slider('Melhorar escrita automático (ao levantar a caneta)', 0, 10, 1, autoBeautifyLevel(), (v) => { S.autoBeautify = v; Store.saveSettings(); }, (v) => (v === 0 ? 'desligado' : String(v))),
      el('p', { class: 'muted' }, 'Arredonda as curvas e tira o tremido sem apagar os cantos das letras.'),
      Native.on ? UI.check('Tinta nativa do Android (a escrita aparece com o mínimo de atraso; desligue se algo parecer estranho ao escrever)', S.nativeInk !== false, (v) => { S.nativeInk = v; Store.saveSettings(); }) : null, /* v1.0 */
      Native.on ? UI.check('Previsão do traço (a tinta vai alguns milissegundos à frente da caneta e parece colar na ponta; precisa da Tinta nativa e do app atualizado)', S.inkPredict !== false, (v) => { S.inkPredict = v; Store.saveSettings(); }) : null, /* v2.15 */
      Native.on && Native.info && Native.info.page ? UI.check('Desenho nativo da nota (a página é mostrada pelo Android, fora do navegador: os botões e barras não piscam por falta de memória; desligue se a página aparecer errada)', S.nativePage !== false, (v) => { S.nativePage = v; Store.saveSettings(); if (typeof Editor !== 'undefined' && Editor.note) Editor.requestRender(); }) : null, /* v1.46 */
      Native.on && typeof TracoNative !== 'undefined' && typeof TracoNative.pdfHas === 'function' ? UI.check('PDF nativo (o Android desenha os PDFs das notas: abre e rola bem mais rápido; vale a partir da próxima vez que a nota abrir)', S.nativePdf !== false, (v) => { S.nativePdf = v; Store.saveSettings(); }) : null, /* v2.19 */
      Native.on && Native.info && Native.info.pgInk ? UI.check('Escrita nativa (o Android desenha as páginas de escrita: rolagem e zoom mais leves em notas pesadas; páginas com texto, imagem, tabela ou PDF continuam como antes)', S.nativeStrokes !== false, (v) => { S.nativeStrokes = v; Store.saveSettings(); if (typeof Editor !== 'undefined' && Editor.note) { Editor.resetTiles(); Editor.requestRender(); } }) : null, /* v2.20 */
      Native.on ? null : UI.check('Modo de baixa latência para a caneta (a tinta aparece mais rápido; reabra o app depois de mudar)', S.lowLatency === true, (v) => { S.lowLatency = v; Store.saveSettings(); toast('Reabra o app para aplicar'); }),
      )));
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Formas ao segurar'), el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    chk('Reconhecer formas ao segurar a caneta parada no fim do traço', 'shapeHold'),
    chk('Conectar as formas do segurar às outras (pontas e colchetes na mesma vertical)', 'shapeConnect'))));
  body.append(penMapSection());
  S.ocr = S.ocr || { enabled: true, lang: 'pt_BR' };
  const ocrLang = el('select', {}, ...[['pt_BR', 'Português (Brasil)'], ['pt_PT', 'Português (Portugal)'], ['en', 'Inglês'], ['es', 'Espanhol'], ['fr', 'Francês'], ['it', 'Italiano'], ['de', 'Alemão'], ['la', 'Latim']].map(([v, n]) => el('option', { value: v }, n)));
  ocrLang.value = S.ocr.lang || 'pt_BR'; ocrLang.addEventListener('change', () => { S.ocr.lang = ocrLang.value; Store.saveSettings(); });
  const ocrStatus = el('p', {});
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Leitura da escrita à mão (OCR)'),
    el('p', {}, 'O app lê os traços da caneta para você buscar palavras escritas à mão, copiar o texto e converter a escrita em texto digitado (selecione com o laço). Os traços são enviados ao serviço de reconhecimento de escrita do Google, que é gratuito mas não oficial e pode mudar sem aviso.'),
    UI.check('Ler a escrita automaticamente para a busca (precisa de internet)', S.ocr.enabled !== false, (v) => { S.ocr.enabled = v; Store.saveSettings(); }),
    el('div', { class: 'row', style: { marginTop: '10px' } }, el('div', { class: 'field' }, el('label', {}, 'Idioma da escrita'), ocrLang)),
    el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, B('Ler todas as notas agora', '', async () => {
      if (!navigator.onLine) return toast('Precisa de internet');
      try { await OCR.indexAll((i, t) => { ocrStatus.textContent = `Lendo notas… ${i} de ${t}`; }); ocrStatus.textContent = '✅ Todas as notas foram lidas.'; }
      catch (e) { ocrStatus.textContent = '⚠️ Não foi possível ler: ' + e.message; }
    })), ocrStatus));
  // --- Modelo padrão
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Modelo padrão para novas notas'),
    el('button', { class: 'btn', onclick: async () => {
      const te = templateEditor(S.template);
      const ok = await openModal({ title: 'Modelo padrão', body: te.el, wide: true, buttons: [{ label: 'Cancelar', value: false }, { label: 'Salvar', cls: 'primary', value: true }] });
      if (ok) { S.template = te.get(); Store.saveSettings();  }
    } }, 'Editar modelo padrão')));
  // --- Plugins
  const plist = el('div', {});
  const renderPlugins = () => {
    plist.innerHTML = '';
    for (const p of S.plugins) {
      const t = el('input', { type: 'checkbox' }); t.checked = p.enabled;
      t.addEventListener('change', () => { p.enabled = t.checked; Store.saveSettings(); Plugins.loadAll(); renderPlugins(); });
      const err = Plugins.errors[p.id];
      plist.append(el('div', { class: 'plugin-row' }, t, el('span', { class: 'nm' }, p.name, err ? el('div', { style: { color: 'var(--danger)', fontSize: '12px' } }, 'Erro: ' + err) : null),
        B('Editar', 'ghost', () => editPlugin(p).then(renderPlugins)),
        B('Excluir', 'ghost danger', async () => { if (await confirmBox('Excluir plugin', `Excluir "${p.name}"?`, 'Excluir', true)) { S.plugins = S.plugins.filter((x) => x !== p); Store.saveSettings(); Plugins.loadAll(); renderPlugins(); } })));
    }
    if (!S.plugins.length) plist.append(el('p', {}, 'Nenhum plugin instalado.'));
  };
  renderPlugins();
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Ferramentas próprias (plugins)'),
    el('p', {}, 'Crie suas próprias ferramentas em JavaScript. Elas aparecem na barra do editor. Use apenas código que você escreveu ou em que confia.'),
    plist,
    el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' } },
      B('Novo plugin', 'primary', () => editPlugin(null).then(renderPlugins)),
      B('Carregar arquivo .js', '', async () => { const f = await pickFile('.js,text/javascript'); if (!f) return; S.plugins.push({ id: uid(), name: f.name.replace(/\.js$/, ''), code: await f.text(), enabled: true }); Store.saveSettings(); Plugins.loadAll(); renderPlugins(); }),
      B('Como criar (API)', 'ghost', () => openModal({ title: 'API de plugins', wide: true, body: el('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '12.5px' } }, PLUGIN_DOC), buttons: [{ label: 'Fechar', cls: 'primary' }] })))));
  // --- Backup local
  /* v1.90: cópia automática no tablet (Documentos/Traço/Backup) — só no app nativo com o APK novo */
  const lbBox = el('div', { class: 'lb-box' });
  const lbPaint = () => {
    lbBox.innerHTML = '';
    if (typeof Native === 'undefined' || !Native.on) { lbBox.append(el('p', { class: 'muted' }, 'A cópia automática no tablet funciona no app Traço Nativo.')); return; }
    if (!LocalBak.ok()) { lbBox.append(el('p', {}, 'Para guardar uma cópia automática no tablet (restaurar sem internet), instale o APK novo do Traço Nativo.'), B('Baixar o APK novo', 'primary', () => { Native.appUpdate(); toast('Baixando o APK… abra o download para instalar', 4000); })); return; }
    const I = LocalBak.info(), st = LocalBak.st || {};
    lbBox.append(
      UI.check('Guardar uma cópia automática no tablet (pasta Documentos/Traço/Backup). Se o app abrir vazio, ela volta sem internet.', S.localBak !== false, (v) => { S.localBak = v; Store.saveSettings(); if (v) LocalBak.schedule(3000); lbPaint(); }),
      el('p', { class: 'muted lb-st' }, I.n ? `${I.notes} ${I.notes === 1 ? 'nota' : 'notas'} e ${I.n - I.notes} outros arquivos · ${fmtBytes(I.size)}` + (st.at ? ' · atualizada ' + new Date(st.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '') + (I.src === 'tree' ? ' · (pasta escolhida)' : '') : 'Ainda não há cópia no tablet.', LocalBak.last ? el('b', { style: { color: 'var(--danger)' } }, ' · ' + LocalBak.last) : null),
      el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
        B('Copiar agora', '', async (e) => { const b = e && e.currentTarget; if (b) b.disabled = true; await LocalBak.run(true); /* v2.7.0: janela de progresso dentro do run */ if (b) b.disabled = false; lbPaint(); }),
        B('Restaurar da cópia do tablet', '', () => LocalBak.restoreAsk(lbPaint)),
        B('Escolher a pasta da cópia…', 'ghost', async () => { if (await LocalBak.pickFolder()) { toast('Pasta escolhida', 1800); lbPaint(); } })),
      el('p', { class: 'muted' }, '"Escolher a pasta" só é preciso depois de desinstalar e instalar o app de novo: aponte para Documentos › Traço › Backup.'));
  };
  lbPaint(); if (typeof LocalBak !== 'undefined' && LocalBak.ok()) LocalBak.state().then(lbPaint).catch(() => {});
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Cópia local'), lbBox,
    el('p', {}, 'Um arquivo único com todas as notas, imagens e PDFs, para guardar onde quiser ou levar para outro aparelho.'),
    el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, B('Exportar tudo', '', exportAll), B('Importar arquivo de backup', '', importAll))));
  // --- v1.90: Armazenamento (quanto o app ocupa e quanto sobra no tablet)
  const stBox = el('div', { class: 'stg' }, el('p', { class: 'muted' }, 'Calculando…'));
  const stPaint = async () => {
    const rows = [], row = (k, v, sub, warn) => el('div', { class: 'stg-row' + (warn ? ' warn' : '') }, el('span', {}, k, sub ? el('small', {}, sub) : null), el('b', {}, v));
    let disk = null; try { if (typeof Native !== 'undefined' && Native.on && TracoNative.diskStat) disk = await Native.ask('diskStat', true); } catch (_) {}
    let est = null; try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (_) {}
    let blobB = 0, nPdf = 0, nImg = 0; try { for (const b of await DB.all('blobs')) { if (!b) continue; blobB += b.size || 0; if (b.type === 'application/pdf') nPdf++; else nImg++; } } catch (_) {}
    const nNotes = Object.keys(Store.heads).length;
    if (disk && disk.total > 0) { const used = disk.total - disk.free, pct = Math.round((used / disk.total) * 100), low = disk.free < 2 * 1024 ** 3;
      rows.push(el('div', { class: 'stg-bar' + (low ? ' warn' : '') }, el('i', { style: { width: pct + '%' } })), row('Livre no tablet', fmtBytes(disk.free), `de ${fmtBytes(disk.total)} · ${pct}% usado` + (low ? ' — pouco espaço: pode impedir o app de abrir as notas' : ''), low)); }
    if (disk && disk.app >= 0) rows.push(row('Traço Nativo no tablet', fmtBytes(disk.app), `dados do app: notas e anexos ${fmtBytes(disk.web)} · cache ${fmtBytes(disk.cache)}`));
    if (est && est.usage >= 0) rows.push(row('Notas, PDFs e cache do app', fmtBytes(est.usage), `${nNotes} ${nNotes === 1 ? 'nota' : 'notas'} · ${nPdf} PDFs e ${nImg} imagens (${fmtBytes(blobB)})` + (est.quota ? ` · limite do navegador ${fmtBytes(est.quota)}` : '')));
    if (typeof LocalBak !== 'undefined' && LocalBak.ok()) { const I = LocalBak.info(); rows.push(row('Cópia no tablet (Documentos/Traço/Backup)', I.n ? fmtBytes(I.size) : '—', I.n ? `${I.n} arquivos` : 'ainda não feita')); }
    if (DB.mem) rows.push(row('Banco de dados do app', 'não abriu', 'o app está sem acesso aos dados salvos — feche e abra de novo', true));
    stBox.innerHTML = ''; stBox.append(...rows, B('Atualizar', 'ghost', () => { stBox.innerHTML = ''; stBox.append(el('p', { class: 'muted' }, 'Calculando…')); stPaint(); }));
  };
  setTimeout(stPaint, 50);
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Armazenamento'), stBox));
  // --- Diagnóstico
  const errBox = el('div', { class: 'errlog' });
  const renderErr = () => {
    const errs = readErrors(); errBox.innerHTML = '';
    if (!errs.length) { errBox.append(el('p', {}, '✅ Nenhum erro registrado.')); return; }
    for (const x of errs.slice().reverse().slice(0, 12)) errBox.append(el('div', { class: 'errrow' }, el('b', {}, new Date(x.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + (x.n > 1 ? ` (${x.n}×)` : '') + ' · ' + (x.where || '')), el('span', {}, x.msg)));
  };
  renderErr();
  const diagText = () => JSON.stringify({ versao: App.version, ua: navigator.userAgent, memoria: navigator.deviceMemory, tela: [innerWidth, innerHeight, devicePixelRatio], baixaLatencia: !!S.lowLatency, blocos: Editor.tiles ? Editor.tiles.size : 0, erros: readErrors() }, null, 1);
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Diagnóstico'),
    el('p', {}, 'Se o app travar ou as barras sumirem, os erros ficam registrados aqui. Copie e me mande para eu achar a causa.'),
    S.lowLatency ? el('p', { style: { color: 'var(--danger)' } }, 'O modo de baixa latência está ligado (desde a v0.15 ele só age enquanto a caneta escreve).') : null,
    UI.check('Enviar os erros automaticamente para o desenvolvedor (Sentry: só a mensagem do erro, a versão e o aparelho; nada das suas notas)', S.sentry !== false, (v) => { S.sentry = v; Store.saveSettings(); if (!v) ErrSend.save([]); }), /* v2.23.0 */
    errBox,
    el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' } },
      B('Copiar relatório', '', async () => { try { await navigator.clipboard.writeText(diagText()); toast('Relatório copiado'); } catch (_) { openModal({ title: 'Relatório', wide: true, body: el('textarea', { style: { width: '100%', height: '300px' } }, diagText()), buttons: [{ label: 'Fechar', cls: 'primary' }] }); } }),
      B('Limpar', 'ghost', () => { localStorage.removeItem(ERRLOG_KEY); renderErr(); })),
    typeof BugRec !== 'undefined' ? BugRec.listEl() : null)); /* v0.54: relatórios de problema visual */
  body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Sobre'), el('p', {}, `Traço Notas · versão ${App.version}` + (Native.on ? ` · app nativo ${Native.info.ver || '?'}` : '')), Native.on ? el('div', { class: 'field' }, el('button', { class: 'btn', onclick: () => Native.appUpdate() }, 'Baixar a versão mais nova do app nativo'), el('p', { class: 'muted' }, 'A parte do Android só muda instalando o APK novo; o resto atualiza pelo "Verificar atualização".')) : null, el('p', {}, 'Caderno digital feito sob medida: escrita com caneta, PDFs, tabelas, importação do Notewise e backup no seu Google Drive. As notas ficam guardadas no aparelho.')));
  if (typeof PFoco !== 'undefined') body.append(el('div', { class: 'set-sec' }, el('h3', {}, 'Foco do concurso'), el('p', { class: 'muted' }, 'Estrelas nas questões dos cadernos (★★★ = mais parecida com a prova), ordem "Prioridade" no Reorganizar e revisão pelo peso. Nada é excluído sozinho.'), PFoco.section())); /* v2.10.0 */
  /* v0.51: 7 grupos em abas que expandem; o resumo aparece com a aba fechada */
  const old = new Map([...body.querySelectorAll(':scope > .set-sec')].map((x) => [x.querySelector('h3').textContent, x]));
  const grp = (title, parts, sum) => {
    const g = el('div', { class: 'set-sec' }, el('h3', {}, title)); g._sum = sum;
    for (const [t, sub] of parts) { const x = old.get(t); if (!x) continue; x.querySelector(':scope > h3').remove(); if (sub) g.append(el('h4', { class: 'set-sub' }, sub)); g.append(...x.childNodes); }
    return g;
  };
  const SNAPS = ['snapPage', 'snapObjects', 'snapTable', 'snapAngle', 'snapRatio', 'angleSnap', 'vertexSnap', 'alignGap', 'alignSize', 'alignGrid'];
  const groups = [
    grp('Caneta e escrita', [['Escrita e caneta']], () => `Palma ${S.palmGuard ? (+S.palmSize || 40) + ' px' : 'desligada'} · pressão ${S.pressureSens === 0 ? 'sem' : Math.round((S.pressureSens ?? 0.6) * 100) + '%'} · melhorar escrita ${autoBeautifyLevel() || 'desligado'}`),
    grp('Formas e alinhamento', [['Formas ao segurar', 'Segurar a caneta no fim do traço'], ['Alinhamento', 'Guias ao mover, redimensionar e girar']], () => `Formas ao segurar ${S.shapeHold !== false ? 'ligadas' : 'desligadas'} · ${SNAPS.filter((k) => (k === 'alignGrid' ? !!S[k] : S[k] !== false)).length} de ${SNAPS.length} guias`),
    grp('Botões da caneta', [['Botões da caneta (Focus Pen)']], () => { const n = Object.keys(S.penMap || {}).length, d = typeof PEN_DOUBLE_ACTIONS !== 'undefined' && PEN_DOUBLE_ACTIONS.find(([k]) => k === (S.penDouble || 'lassoToggle')); return `${n ? n + (n > 1 ? ' botões configurados' : ' botão configurado') : 'nenhum botão configurado'} · toque duplo: ${S.penTriple === false || S.penDouble === 'none' ? 'desligado' : d ? d[1] : 'padrão'}`; }),
    grp('Tela e zoom', [['Aparência e barras', 'Aparência e barras'], ['Zoom', 'Zoom']], () => `Barras ${{ normal: 'normais', compact: 'compactas', mini: 'bem compactas' }[S.barSize || 'compact'] || 'compactas'} · tema ${{ auto: 'automático', light: 'claro', dark: 'escuro' }[S.theme || 'auto']} · zoom ${+S.zoomMin || 20}–${+S.zoomMax || 800}%`),
    grp('Leitura da escrita (OCR)', [['Leitura da escrita à mão (OCR)']], () => `Leitura automática ${S.ocr.enabled !== false ? 'ligada' : 'desligada'} · ${ocrLang.selectedOptions[0] ? ocrLang.selectedOptions[0].textContent : ''}`),
    grp('Questões e concurso', [['Foco do concurso']], () => (typeof PFoco !== 'undefined' ? (PFoco.on() ? 'Foco: ' + PFoco.prof().name : 'Foco desligado') : '')), /* v2.10.0 */
    grp('Backup e dados', [['Backup automático no Google Drive', 'Google Drive'], ['Cópia local', 'Cópia local'], ['Armazenamento', 'Armazenamento'], ['Modelo padrão para novas notas', 'Modelo padrão para novas notas']], () => !Drive.configured() ? 'Drive desligado' : (Drive.hasAuth() ? 'Drive conectado' : 'Drive precisa conectar') + (D.lastSync ? ' · último backup ' + new Date(D.lastSync).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '')),
    grp('Avançado', [['Ferramentas próprias (plugins)', 'Ferramentas próprias (plugins)'], ['Diagnóstico', 'Diagnóstico'], ['Sobre', 'Sobre']], () => { const n = readErrors().length; return `${S.plugins.length} plugin${S.plugins.length === 1 ? '' : 's'} · ${n ? n + ' erro' + (n > 1 ? 's' : '') + ' registrado' + (n > 1 ? 's' : '') : 'sem erros'} · versão ${App.version}`; }),
  ];
  body.innerHTML = ''; body.append(...groups.filter(Boolean));
  return settingsPage(body, focus, () => { saveDrive(); applyBarSize(); if (Editor.note) { UI.buildToolbar(); UI.renderOptions(); Editor.requestRender(); } });
}
const SET_ORDER = [['Caneta e escrita', 'pen'], ['Formas e alinhamento', 'fit'], ['Botões da caneta', 'hand'], ['Tela e zoom', 'palette'], ['Leitura da escrita (OCR)', 'ocr'], ['Questões e concurso', 'sparkle'], ['Backup e dados', 'cloud'], ['Avançado', 'tune']];
function settingsPage(body, focus, onClose) {
  return new Promise((resolve) => {
    const secs = [...body.querySelectorAll(':scope > .set-sec')];
    const byTitle = new Map(secs.map((x) => [x.querySelector('h3').textContent, x]));
    const content = el('div', { class: 'sp-content' }), nav = el('nav', { class: 'sp-nav' });
    const ordered = SET_ORDER.filter(([t]) => byTitle.has(t)).concat(secs.map((x) => [x.querySelector('h3').textContent, 'settings']).filter(([t]) => !SET_ORDER.some(([o]) => o === t)));
    for (const [t, ic] of ordered) {
      const sec = byTitle.get(t); sec.id = 'sec-' + uid(); const h = sec.querySelector('h3'); h.prepend(iconEl(ic)); content.append(sec);
      /* v0.51: aba que expande — cabeçalho (título + resumo + seta) e corpo; só uma aberta por vez */
      const sum = el('span', { class: 'set-sum' }), chev = iconEl('chevRight'); chev.classList.add('set-chev');
      const head = el('button', { class: 'set-head', type: 'button', onclick: () => toggle(sec) }, h, sum, chev);
      const bodyW = el('div', { class: 'set-body' }, ...[...sec.childNodes]); sec.append(head, bodyW); sec._sumEl = sum;
      const b = el('button', { class: 'sp-item', onclick: () => toggle(sec, true) }, iconEl(ic), el('span', {}, t.replace(' (Focus Pen)', '').replace(' (OCR)', '').replace('Backup automático no ', '').replace(' para novas notas', '').replace(' (plugins)', '')));
      b.dataset.sec = sec.id; nav.append(b);
    }
    const sums = () => { for (const x of secs) if (x._sumEl) { let t = ''; try { t = x._sum ? x._sum() : ''; } catch (_) {} x._sumEl.textContent = t; } };
    const mark = () => $$('.sp-item', nav).forEach((b) => b.classList.toggle('on', !!document.getElementById(b.dataset.sec)?.classList.contains('open')));
    function toggle(sec, force) {
      const open = force || !sec.classList.contains('open');
      if (content.classList.contains('searching')) { search.value = ''; search.dispatchEvent(new Event('input')); }
      for (const x of secs) x.classList.toggle('open', open && x === sec);
      sums(); mark();
      if (open) { const r = sec.getBoundingClientRect(), c = content.getBoundingClientRect(); if (r.top < c.top || r.bottom > c.bottom) content.scrollTo({ top: Math.max(0, content.scrollTop + r.top - c.top - 12) }); }
    }
    const close = () => { page.remove(); onClose && onClose(); resolve(); };
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: close }); back.innerHTML = icon('arrowLeft');
    const ITEM = '.chk,.field,.grp,.sl-row,.slider-row,.pen-map-row,.plugin-row,.seg,p,button,label,select,input';
    const spItems = (node) => { const out = []; for (const c of node.children) { if (c.tagName === 'H3' || c.tagName === 'H4') continue; if (!c.matches(ITEM) && c.children.length > 1) out.push(...spItems(c)); else out.push(c); } return out; }; /* opções "folha" (desce nos blocos que só agrupam) */
    /* v0.36: busca nas configurações — mostra só os itens (e seções) com o texto procurado, sem acento/maiúscula */
    const nrm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const empty = el('p', { class: 'sp-empty hidden' }, 'Nada encontrado nas configurações.');
    const search = el('input', { class: 'sp-search', type: 'search', placeholder: 'Buscar uma opção…', oninput: () => {
      const q = nrm(search.value.trim()); let any = false;
      for (const sec of secs) {
        const kids = spItems(sec.querySelector('.set-body') || sec), titleHit = q && nrm(sec.querySelector('h3').textContent).includes(q); let hits = 0;
        for (const c of kids) { const ok = !q || titleHit || nrm(c.textContent).includes(q) || [...c.querySelectorAll('option')].some((o) => nrm(o.textContent).includes(q)); c.classList.toggle('sp-hide', !ok); if (ok) hits++; }
        sec.classList.toggle('sp-hide', !!q && !hits); if (hits) any = true;
        const b = nav.querySelector(`[data-sec="${sec.id}"]`); if (b) b.classList.toggle('sp-dim', !!q && !hits);
      }
      empty.classList.toggle('hidden', !q || any); content.classList.toggle('searching', !!q); content.scrollTop = 0; /* v0.51: buscando, as abas com resultado ficam abertas */
    } });
    const page = el('div', { class: 'settings-page' },
      el('header', { class: 'sp-head' }, back, el('h1', {}, 'Configurações'), el('span', { class: 'sp-ver' }, 'v' + App.version)),
      el('div', { class: 'sp-body' }, el('div', { class: 'sp-side' }, search, nav), el('div', { class: 'sp-main' }, empty, content)));
    document.body.append(page);
    setTimeout(() => {
      sums();
      if (focus === 'drive') { const d = secs.find((x) => x.querySelector('h3').textContent.includes('Backup')); if (d) toggle(d, true); }
      else if (focus) { const d = secs.find((x) => x.querySelector('h3').textContent.includes(focus)); if (d) toggle(d, true); } /* v2.0: abre na seção pedida (ex.: Inteligência artificial) */
    }, 30);
  });
}
async function editPlugin(p) {
  const S = Store.settings;
  const name = el('input', { type: 'text', value: p ? p.name : 'Minha ferramenta' });
  const code = el('textarea', { spellcheck: 'false' }); code.value = p ? p.code : `Traco.registerTool({
  id: 'minha-ferramenta', name: 'Minha ferramenta', icon: '✨',
  hint: 'Toque na página',
  onUp(p, api) {
    api.addShape('ellipse', p.x - 10, p.y - 10, p.x + 10, p.y + 10, { color: '#dc2626', width: 2 });
  }
});`;
  code.style.height = '320px';
  const ok = await openModal({ title: p ? 'Editar plugin' : 'Novo plugin', wide: true, body: el('div', {}, el('div', { class: 'field' }, el('label', {}, 'Nome'), name), el('div', { class: 'field' }, el('label', {}, 'Código'), code), el('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '11.5px', color: 'var(--muted)' } }, PLUGIN_DOC)), buttons: [{ label: 'Cancelar', value: false }, { label: 'Salvar', cls: 'primary', value: true }] });
  if (!ok) return;
  if (p) { if (p.code !== code.value) p.edited = true; p.name = name.value; p.code = code.value; } else S.plugins.push({ id: uid(), name: name.value, code: code.value, enabled: true });
  Store.saveSettings(); Plugins.loadAll();
  const target = p || S.plugins[S.plugins.length - 1];
  toast(Plugins.errors[target.id] ? 'Plugin com erro: ' + Plugins.errors[target.id] : 'Plugin salvo', 4000);
}
async function exportAll() {
  toast('Preparando cópia…', 6000);
  const notes = []; for (const id of await DB.keys('notes')) { const n = await Store.getNote(id); if (n) notes.push(n); } const blobs = {};
  for (const k of await DB.keys('blobs')) { const b = await DB.get('blobs', k); if (b) blobs[k] = await blobToDataURL(b); }
  const data = { app: 'traco-notas', v: 1, exported: Date.now(), folders: Store.folders, notes, blobs, thumbs: Object.fromEntries(Object.values(Store.heads).map((h) => [h.id, h.thumb])) };
  downloadBlob(new Blob([JSON.stringify(data, ptsJSON)], { type: 'application/json' }), `traco-backup-${new Date().toISOString().slice(0, 10)}.json`);
}
async function importAll() {
  const f = await pickFile('application/json,.json'); if (!f) return;
  try {
    const data = JSON.parse(await f.text()); if (data.app !== 'traco-notas') throw new Error('arquivo não é um backup do Traço');
    for (const [k, v] of Object.entries(data.blobs || {})) { await DB.put('blobs', dataURLToBlob(v), k); Store.dirty.blobs[k] = 1; }
    for (const fo of data.folders || []) if (!Store.folders.find((x) => x.id === fo.id)) Store.folders.push(fo);
    await Store.saveFolders();
    let n = 0;
    for (const note of data.notes || []) { const h = Store.heads[note.id]; if (!h || note.updated > h.updated) { await Store.putNote(note); if (data.thumbs && data.thumbs[note.id]) await Store.setThumb(note.id, data.thumbs[note.id]); n++; } }
    toast(`${n} nota(s) importadas`); Library.render();
  } catch (e) { toast('Erro ao importar: ' + e.message, 5000); }
}

/* ===== Botões da caneta: mapear como em jogos ("pressione o botão") ===== */
const PEN_ACTIONS = [['hyphen', 'Atalho rápido: hífen, tópico ou número romano (aperte, escolha e toque no quadrado)', 'clique'], ['hyphenDirect', 'Hífen direto no quadrado (aperte e toque, sem telinha)', 'clique'], ['gotoPage', 'Ir para página (teclado numérico)', 'clique'], ['stamps', 'Ir para os carimbos de texto (e voltar)', 'duplo'], ['undo', 'Desfazer', 'clique'], ['redo', 'Refazer', 'clique'], ['toggle', 'Alternar caneta ↔ borracha', 'clique'], ['read', 'Modo leitura liga/desliga', 'clique'], ['eraser', 'Borracha enquanto segura', 'segurar'], ['lasso', 'Laço enquanto segura', 'segurar'], ['highlighter', 'Marca-texto enquanto segura', 'segurar']];
function sigLabel(sg) {
  return { 'pen:2': 'Botão lateral 1', 'pen:4': 'Botão lateral 2', 'pen:8': 'Botão extra', 'pen:16': 'Botão extra 2', 'pen:32': 'Ponta/botão borracha', 'pen:ctx': 'Clique do botão (menu)' }[sg] || (sg.startsWith('key:') ? 'Tecla ' + sg.slice(4) : sg);
}
const PenCapture = {
  active: false, cb: null,
  start(cb) {
    this.active = true; this.cb = cb;
    this.kh = (e) => { if (!this.active) return; if (e.key === 'Escape') return this.stop(); e.preventDefault(); this.got('key:' + (e.code || e.key)); };
    window.addEventListener('keydown', this.kh, true);
  },
  got(sg) { if (!this.active || !sg) return; const cb = this.cb; this.stop(); cb && cb(sg); },
  stop() { this.active = false; window.removeEventListener('keydown', this.kh, true); },
};
function penMapSection() {
  const S = Store.settings; S.penMap = S.penMap || {};
  const sec = el('div', { class: 'set-sec' }, el('h3', {}, 'Botões da caneta (Focus Pen)'),
    el('p', {}, 'Toque em "Definir" e aperte o botão da caneta que você quer usar, com a ponta perto da tela. Se nada acontecer, o Android pode estar usando esse botão para outra função: nas configurações do tablet, procure Caneta → Atalhos dos botões e desative o atalho do sistema.'));
  /* v0.23: toque duplo com a ponta da caneta (os dois toques não deixam marca) */
  const dsel = el('select', { onchange: () => { S.penDouble = dsel.value; Store.saveSettings(); } }, ...PEN_DOUBLE_ACTIONS.map(([k, n]) => el('option', { value: k }, n)));
  dsel.value = penDoubleAction();
  sec.append(el('div', { class: 'pen-map-row' }, el('span', { class: 'nm' }, 'Toque duplo com a ponta', el('div', { class: 'lbl-sm' }, 'dois toques rápidos no mesmo lugar, com qualquer ferramenta (não deixam marca)')), dsel));
  const list = el('div', {}); sec.append(list);
  const render = () => {
    list.innerHTML = '';
    for (const [act, name, kind] of PEN_ACTIONS) {
      const sigs = Object.entries(S.penMap).filter(([, a]) => a === act).map(([sg]) => sg), dbl = kind === 'duplo';
      const row = el('div', { class: 'pen-map-row' }, el('span', { class: 'nm' }, name, el('div', { class: 'lbl-sm' }, kind === 'clique' ? 'um toque no botão' : dbl ? 'dois toques rápidos no botão (pode ser o mesmo botão de outra ação)' : 'segure o botão enquanto escreve')),
        ...sigs.map((sg) => el('span', { class: 'k' }, sg.endsWith(':2') ? sigLabel(sg.slice(0, -2)) + ' ×2' : sigLabel(sg))),
        el('button', { class: 'btn', onclick: () => {
          const msg = el('p', { style: { fontSize: '16px', textAlign: 'center' } }, 'Aproxime a caneta da tela e aperte o botão agora…');
          const m = openModal({ title: 'Definir: ' + name, body: msg, buttons: [{ label: 'Cancelar', value: false }], onClose: () => PenCapture.stop() });
          PenCapture.start((sg) => { if (dbl) { for (const k of Object.keys(S.penMap)) if (S.penMap[k] === act) delete S.penMap[k]; sg += ':2'; } S.penMap[sg] = act; /* v1.42: dois toques → chave 'sinal:2' */ Store.saveSettings(); $('#modalRoot').lastChild && $('#modalRoot').lastChild.remove(); toast((sg.endsWith(':2') ? sigLabel(sg.slice(0, -2)) + ' ×2' : sigLabel(sg)) + ' → ' + name, 2000); render(); });
          return m;
        } }, 'Definir'),
        sigs.length ? el('button', { class: 'btn ghost', onclick: () => { for (const sg of sigs) delete S.penMap[sg]; Store.saveSettings(); render(); } }, 'Limpar') : null);
      list.append(row);
    }
  };
  render();
  /* v0.51: tamanhos dos atalhos rápidos (hífen, romano, bolinha…) ficam só na telinha do atalho → Ajustes */
  sec.append(el('p', { class: 'muted', style: { marginTop: '10px' } }, 'Tamanho e posição dos atalhos rápidos (hífen, tópico, números, colchete): na telinha do atalho → Ajustes.'));
  return sec;
}

/* v0.35: matéria de uma nota = a pasta-matéria mais próxima acima dela ('_' = cronômetro fora de uma nota) */
function subjectOfNote(id) {
  if (id === '_') return { key: '_', name: 'Fora das notas', color: 'var(--muted)' };
  if (id === '_r') return { key: '_r', name: 'Caderno de erros', color: '#f59e0b' }; /* v1.15 */
  if (id === '_v') return { key: '_v', name: 'Revisão geral', color: '#0ea5e9' }; /* v1.16 */
  if (id.startsWith('f:')) { /* v0.42.1: ajuste manual do relatório gravado direto na matéria */ const ch = Store.folderChain(id.slice(2)) || []; for (let i = ch.length - 1; i >= 0; i--) if (ch[i].subject) return { key: ch[i].id, name: ch[i].name, color: ch[i].color || FOLDER_COLORS[0] }; return { key: '~', name: 'Sem matéria', color: 'var(--muted)' }; }
  const h = Store.heads[id]; if (!h) return { key: '?', name: 'Notas apagadas', color: 'var(--line)' };
  const ch = h.folderId ? Store.folderChain(h.folderId) : [];
  for (let i = ch.length - 1; i >= 0; i--) if (ch[i].subject) return { key: ch[i].id, name: ch[i].name, color: ch[i].color || FOLDER_COLORS[0] };
  return { key: '~', name: 'Sem matéria', color: 'var(--muted)' };
}

/* ===== v0.37 — topo autoral da tela inicial =====
   Data de hoje (título) + frase curta do dia (muda à meia-noite, índice pelo dia do ano). Na tela inicial (raiz, sem busca):
   cartão "Continuar" (última nota de S.recent, miniatura da página onde parou — meta 'views'[id].page — via pageThumb) e painel
   de estudo (anel hoje/meta, sequência de dias na meta, 3 matérias da semana; toque abre StudyReport). Atualiza a cada 60 s. */
const HOME_QUOTES = [
  'Um pouco todo dia vence muito de vez em quando.', 'Escreva para lembrar; revise para entender.', 'Constância é mais forte que intensidade.',
  'O caderno de hoje é a prova de amanhã.', 'Comece pequeno, mas comece agora.', 'Revisar também é estudar.',
  'Uma página bem feita vale mais que dez corridas.', 'Dúvida anotada é dúvida meio resolvida.', 'Foco em uma coisa de cada vez.',
  'O progresso mora nos dias comuns.', 'Entender devagar ainda é entender.', 'Cada traço conta.',
  'Feito é melhor que perfeito — e depois melhora.', 'Pausa também faz parte do estudo.', 'Explique com as suas palavras: aí você aprendeu.',
  'Hoje: menos aba aberta, mais página escrita.', 'Quem revisa não esquece.', 'Disciplina é lembrar o que você quer.',
  'Errar no caderno é barato. Errar na prova é caro.', 'Um Pomodoro de cada vez.', 'Organize a ideia antes de decorar.',
  'Resumo bom cabe numa página.', 'Faça perguntas ao conteúdo.', 'O difícil de hoje é o básico de amanhã.',
  'Sente, abra o caderno, o resto vem.', 'Estudar cansado rende menos: descanse e volte.', 'Menos marca-texto, mais explicação.',
  'Seu eu do futuro agradece esta revisão.', 'Uma matéria por vez, todas no seu tempo.', 'Conhecimento se constrói traço a traço.',
];
const HomeTop = {
  _t: 0,
  render(full) {
    const now = new Date(), h1 = $('#hello'), q = $('#heroQuote'), box = $('#homeCards'); if (!h1) return;
    const d = now.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    h1.textContent = d.charAt(0).toUpperCase() + d.slice(1);
    const doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5); q.textContent = HOME_QUOTES[doy % HOME_QUOTES.length];
    if (!full) { /* v1.84: dentro das pastas, um painel pequeno com a meta do dia (e o plano da matéria, se a pasta é de uma matéria) */
      const L = typeof Library !== 'undefined' ? Library : null; let mini = null; try { mini = L && L.folder && L.view === 'home' && !L.query.trim() ? this.mini(L.folder) : null; } catch (e) { logError(e, 'painel da meta'); }
      box.innerHTML = ''; if (mini) box.append(mini); box.classList.toggle('hidden', !mini); box.classList.toggle('mini', !!mini); return; }
    box.classList.remove('hidden', 'mini');
    box.innerHTML = ''; try { const pl = this.plan(); if (pl) box.append(pl); const c = this.cont(); if (c) box.append(c); const st = this.study(); if (st) box.append(st); } /* v1.89: o plano de hoje vem primeiro */ catch (e) { logError(e, 'tela inicial'); }
    if (!box.children.length) box.classList.add('hidden');
    clearInterval(this._t); this._t = setInterval(() => { if ($('#library') && !$('#library').classList.contains('hidden') && document.visibilityState === 'visible' && !$('#homeCards').classList.contains('hidden')) { const s2 = this.study(), old = $('#homeCards .hc-study'); if (s2 && old) old.replaceWith(s2); this.refreshPlan(); } }, 60000);
  },
  /* v1.15: "Hoje no plano" — o que fazer hoje pelo plano de estudos; tocar num item escolhe a matéria e o modo no cronômetro e começa */
  refreshPlan() { const box = $('#homeCards'); if (!box || box.classList.contains('hidden')) return; try { const s2 = StudyTimer.st && this.study(), os = $('#homeCards .hc-study'); if (s2 && os) os.replaceWith(s2); } catch (e) {} /* v1.62: a meta do dia muda com Encerrar/Adiar */ const p2 = this.plan(), old = $('#homeCards .hc-plan'); if (old && p2) old.replaceWith(p2); else if (old) old.remove(); else if (p2) box.prepend(p2); },
  plan() {
    if (typeof StudyPlan === 'undefined' || typeof StudyTimer === 'undefined' || !StudyTimer.st || !StudyTimer.log) return null;
    const P = StudyPlan, T = StudyTimer, now = Date.now(), items = P.dayItems(now); if (!items) return null;
    const d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime(), st = new Map((P.stats(a, a + 864e5) || []).map((c) => [c.key, c]));
    const sd = (v) => StudyReport.shortDur(v) || '0m', g = new Map();
    for (const x of items) { const k = x.k + ':' + (x.k === 'r' ? '*' : x.f) + (x.dfr ? ':d' : ''), o = g.get(k) || { k: x.k, f: x.k === 'r' || x.f === '*' ? null : x.f, min: 0 }; o.min += x.min; if (x.end) o.end = 1; if (x.def) o.def = x.def; if (x.dfr) o.dfr = x.dfr; g.set(k, o); }
    const base = (o) => { const n = g.get(o.k + ':' + o.f); return n ? n.min * 60000 : 0; }; /* v1.62: o item adiado de ontem conta o que passar da meta normal */
    let tg = 0, td = 0;
    const rows = [...g.values()].map((o) => {
      const gv = o.k === 'v' && !o.f, sb = o.k === 'r' ? RV_SUBJ : gv ? RW_SUBJ : subjectOfNote('f:' + o.f), c = st.get(sb.key) || {}, done0 = o.k === 'q' ? c.q || 0 : o.k === 'v' && !gv ? c.v || 0 : c.e || 0, done = o.dfr ? Math.max(0, done0 - base(o)) : done0, goal = o.min * 60000, hit = reached(done, goal);
      tg += goal; td += Math.min(done, goal);
      const on = T.st.running && (o.k === 'r' ? T.st.q === 'r' : gv ? T.st.q === 'v' : (T.st.subj || null) === o.f && (o.k === 'q' ? T.st.q === true : o.k === 'v' ? T.st.q === 'v' : !T.st.q));
      return el('button', { class: 'hc-pi' + (hit ? ' hit' : '') + (on ? ' on' : '') + (o.k === 'v' ? ' rv' : ''), onclick: (e) => { e.stopPropagation(); if (o.k === 'v' && typeof RevPlan !== 'undefined') return o.f && !gv ? RevPlan.open(o.f, { min: o.min }) : RevPlan.recent(); this.go(o, e.currentTarget); } },
        el('span', { class: 'hc-pk' }, o.k === 'r' ? '🔁' : o.k === 'v' ? '🔄' : o.k === 'q' ? '✍️' : '📖'),
        el('span', { class: 'hc-pn' }, el('b', {}, o.k === 'r' ? 'Caderno de erros' : gv ? 'Revisão geral' : o.k === 'v' ? 'Revisão · ' + sb.name : sb.name, o.dfr ? el('em', { class: 'hc-dfr' }, ' · adiado de ' + (StudyPlan.dk(now - 864e5) === o.dfr ? 'ontem' : StudyPlan.dateOf(o.dfr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }))) : null), el('small', {}, on ? '● agora' : o.def ? `${sd(done)} · resto adiado para amanhã` : o.end ? `${sd(done)} · ${o.k === 'q' ? 'acabaram' : 'encerrado'}` : `${sd(done)} de ${sd(goal)}`)),
        el('i', { class: 'hc-pb' }, el('em', { style: { width: Math.min(100, (done / goal) * 100) + '%', background: o.k === 'q' ? StudyReport.qColor(sb.color) : o.k === 'v' ? RW_SUBJ.color : sb.color } })),
        (() => { if (o.k !== 'v' || typeof Cards === 'undefined' || !Cards.D) return null; const n = Cards.D.list.filter((c) => !c.sus && (gv || c.sb === o.f)).length; if (!n) return null; /* v2.0.3: flashcards no tempo de revisão */
          return el('span', { class: 'hc-pfc', role: 'button', title: 'Revisar com flashcards (liga o cronômetro em revisão)', onclick: (e) => { e.stopPropagation(); Cards.study(gv ? null : o.f, { rev: true }); } }, `🃏 ${Cards.todo(gv ? null : o.f).rev.length + Cards.todo(gv ? null : o.f).nw.length || n}`); })(),
        ...(o.f && 'eqv'.includes(o.k) && !o.dfr ? P.endBtns(now, o.f, o.k, done, goal, o.end, o.def, () => this.refreshPlan()) : []), ...(o.f && 'eqv'.includes(o.k) && o.dfr ? P.dfrBtn(now, o.f, o.k, done, goal) : []), /* v2.14: Acabaram/Encerrar no adiado */ /* v1.59: acabaram as questões; v1.60: encerrar estudo/revisão por hoje; v1.62: adiar */
        o.k === 'v' ? el('span', { class: 'hc-pc hc-play' + (hit ? ' hit' : ''), role: 'button', title: 'Ligar o cronômetro', onclick: (e) => { e.stopPropagation(); this.go(o, e.currentTarget.closest('.hc-pi'), true); } }, hit ? '✓' : '▶') /* v2.0.5: o canto liga o cronômetro; o resto abre o que revisar */
        : el('span', { class: 'hc-pc' }, hit ? '✓' : '▶'));
    });
    const pend = P.pending().length, w = P.week(now); let due = 0; try { if (typeof Tec !== 'undefined') for (const r of Tec.rev().values()) if (!r.out && r.due <= now) due++; } catch (_) {} /* v1.89: questões com revisão vencida */
    let fc = 0; try { if (typeof Cards !== 'undefined' && Cards.D) fc = Cards.dueCount(); } catch (_) {} /* v2.0: flashcards do dia */
    return el('div', { class: 'hc-card hc-plan' },
      el('div', { class: 'hc-ph' }, el('small', {}, '📅 Hoje no plano'), el('b', {}, P.label(w)), tg ? el('span', { class: 'hc-meta' }, `${sd(td)} de ${sd(tg)} · ${rows.filter((r) => r.classList.contains('hit')).length} de ${rows.length} feitos`) : null,
        el('button', { class: 'hc-plink', onclick: () => P.open(() => this.refreshPlan()) }, 'Ver plano')),
      rows.length ? el('div', { class: 'hc-plist' }, ...rows) : el('p', { class: 'hc-meta' }, w && w.name === 'Descanso' ? 'Semana de descanso 😌' : 'Nada planejado para hoje.'),
      pend || due || fc ? el('div', { class: 'hc-foot' }, pend ? el('button', { class: 'hc-prv', onclick: () => P.redoPop() }, `🔁 ${pend} ${pend === 1 ? 'erro' : 'erros'} para refazer`) : null,
        due ? el('button', { class: 'hc-rev', onclick: () => StudyReport.open({ tab: 'rev' }) }, `🔄 ${due} ${due === 1 ? 'questão' : 'questões'} para revisar hoje`) : null,
        fc ? el('button', { class: 'hc-rev hc-fc', onclick: () => Cards.open() }, `🃏 ${fc} ${fc === 1 ? 'flashcard' : 'flashcards'} para hoje`) : null) : null);
  },
  go(o, btn, timerOnly) {
    const T = StudyTimer, cur = () => `${T.st.subj || ''}|${T.st.q}`, was = cur(); T.setSubj(o.f || T.st.subj); T.setQ(o.k === 'r' ? 'r' : o.k === 'v' ? 'v' : o.k === 'q');
    if (!T.idle() && cur() !== was) T.restartView(); /* v1.84: etapa nova → o mostrador recomeça (o tempo de antes continua gravado) */
    if (!T.st.running) T.start();
    toast(`Cronômetro: ${o.k === 'r' ? 'caderno de erros' : !o.f ? 'revisão geral' : subjectOfNote('f:' + o.f).name + (o.k === 'q' ? ' · questões' : o.k === 'v' ? ' · revisão' : ' · estudo')}`, 1600);
    if (o.k === 'v') { this.refreshPlan(); if (timerOnly || typeof RevPlan === 'undefined') return; return o.f ? RevPlan.open(o.f, { min: o.min }) : RevPlan.recent(); } /* v1.85: revisão da matéria → plano de revisão (temas, páginas para reler, questões) */
    this.openFor(o, btn); this.refreshPlan();
  },
  /* v1.59: abre a nota do item do plano — questões → caderno da matéria; caderno de erros → o do TEC (senão a lista);
     estudo/revisão → a última nota aberta da matéria; sem certeza → lista as notas da matéria para escolher */
  notesOf(f) {
    const S = Store.settings, rec = S.recent || [], qb = (Store.folders.find((x) => x.id === f) || {}).qNote, out = [];
    for (const id of Object.keys(Store.heads)) { if (id === qb || id === S.tecErrNote) continue; if (subjectOfNote(id).key === f) out.push(Store.heads[id]); }
    const nm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(), fn = nm((Store.folders.find((x) => x.id === f) || {}).name);
    for (const h of out) h._same = !!fn && nm(h.title) === fn; /* v1.59.1: a nota de estudo tem o mesmo nome da pasta */
    return out.sort((a, b) => (b._same - a._same) || (b.updated || 0) - (a.updated || 0));
  },
  openFor(o, btn) {
    const S = Store.settings, open = (id) => { this._fromPlan = true; return App.openNote(id); }; /* v1.84: ao fechar, a biblioteca volta na pasta da matéria (App.closeNote) */
    if (o.k === 'r') { const eid = typeof Tec !== 'undefined' ? Tec.errBookId() : S.tecErrNote && Store.heads[S.tecErrNote] ? S.tecErrNote : null; if (eid) open(eid); else StudyPlan.redoPop(); return; } /* v1.92: acha o caderno mesmo sem a configuração */
    if (!o.f) return; /* revisão geral: qualquer nota */
    const F = Store.folders.find((x) => x.id === o.f);
    if (o.k === 'q') { const id = typeof Tec !== 'undefined' ? Tec.qbookOf(F) : null; if (id) return open(id); }
    const list = this.notesOf(o.f), rec = S.recent || [];
    if (list.length && list[0]._same) return open(list[0].id); /* v1.59.1: nota com o nome da matéria (não a última aberta: o PDF da aula também é aberto só para consultar) */
    if (list.length === 1) return open(list[0].id);
    if (!list.length) { toast('Nenhuma nota nesta matéria — o cronômetro já está contando.', 2600); return; }
    const box = el('div', { class: 'hc-npick' }, el('small', {}, 'Qual nota abrir?'),
      ...list.slice(0, 8).map((h) => el('button', { class: 'hc-nopt', onclick: () => { closePop(); open(h.id); } }, el('b', {}, h.title || 'Sem título'), el('small', {}, 'editada em ' + new Date(h.updated || h.created || Date.now()).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })))),
      list.length > 8 ? el('button', { class: 'hc-nopt more', onclick: () => { closePop(); Library.openFolder(o.f); } }, `Ver as ${list.length} notas da pasta`) : null,
      el('button', { class: 'hc-nopt skip', onclick: () => closePop() }, 'Só o cronômetro'));
    openPop(btn || $('#homeCards'), box);
  },
  cont() {
    const id = (Store.settings.recent || []).find((x) => Store.heads[x]); if (!id) return null;
    const h = Store.heads[id], sub = typeof subjectOfNote === 'function' ? subjectOfNote(id) : null;
    const img = el('img', { alt: '' }); if (h.thumb) img.src = h.thumb;
    const pg = el('span', { class: 'hc-pg' }, h.pages + (h.pages === 1 ? ' página' : ' páginas'));
    const card = el('button', { class: 'hc-card hc-cont', onclick: () => App.openNote(id) },
      el('div', { class: 'hc-th' }, img),
      el('div', { class: 'hc-info' }, el('small', {}, 'Continuar de onde parei'), el('b', {}, h.title || 'Sem título'),
        el('span', { class: 'hc-meta' }, sub && sub.key !== '?' && sub.name !== 'Sem matéria' ? el('i', { class: 'hc-dot', style: { background: sub.color || 'var(--accent)' } }) : null, sub && sub.name !== 'Sem matéria' ? sub.name + ' · ' : '', pg),
        el('span', { class: 'hc-go' }, 'Continuar →')));
    (async () => { /* miniatura da página onde parou */
      try {
        const views = (await DB.get('meta', 'views')) || {}, v = views[id]; if (!v || !(v.page > 0)) return;
        const n = await Store.getNote(id), p = n && n.pages[v.page]; if (!p) return;
        pg.textContent = `página ${v.page + 1} de ${n.pages.length}`; img.src = await pageThumb(n, p);
      } catch (_) {}
    })();
    return card;
  },
  mini(fid) {
    if (typeof StudyReport === 'undefined' || typeof StudyTimer === 'undefined' || !StudyTimer.st || !StudyTimer.log) return null;
    const R = StudyReport, T = StudyTimer, now = Date.now(), map = R.dayMap(), goal = R.goalMs(), today = R.sum(map[T.dayKey(now)]), frac = goal ? Math.min(1, today / goal) : today > 0 ? 1 : 0, streak = R.streaks(map).cur;
    const r = 15, C = 2 * Math.PI * r, ring = el('span', { class: 'hm-ring' }); ring.innerHTML = `<svg viewBox="0 0 40 40" width="40" height="40"><circle cx="20" cy="20" r="${r}" fill="none" stroke="var(--panel2)" stroke-width="5"/><circle cx="20" cy="20" r="${r}" fill="none" stroke="${frac >= 1 ? 'var(--ok, #16a34a)' : 'var(--accent)'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 20 20)"/></svg>`;
    const sb = subjectOfNote('f:' + fid), chips = [];
    if (sb && Store.folders.some((f) => f.id === sb.key) && typeof StudyPlan !== 'undefined') { const it = StudyPlan.dayItems(now) || [], sd = (v) => R.shortDur(v) || '0m';
      for (const [k, ic] of [['e', '📖'], ['q', '✍️'], ['v', '🔄']]) { const L = it.filter((x) => x.f === sb.key && x.k === k); if (!L.length) continue; const g = L.reduce((a, x) => a + x.min, 0) * 60000, d = StudyPlan.qDone(now, sb.key, k), ok = reached(d, g) || L.some((x) => x.end);
        chips.push(el('span', { class: 'hm-chip' + (ok ? ' ok' : '') }, `${ic} ${sd(d)} / ${sd(g)}${ok ? ' ✓' : ''}`)); } }
    return el('button', { class: 'hc-card hm-mini', title: 'Abrir relatório de estudo', onclick: () => R.open() }, ring,
      el('span', { class: 'hm-txt' }, el('small', {}, 'Hoje'), el('b', {}, goal ? `${T.fmtDur(today)} de ${T.fmtDur(goal)}` : `${T.fmtDur(today)} · descanso`), streak ? el('em', {}, `🔥 ${streak}`) : null),
      chips.length ? el('span', { class: 'hm-plan' }, el('small', {}, sb.name), ...chips) : null);
  },
  study() {
    if (typeof StudyReport === 'undefined' || typeof StudyTimer === 'undefined') return null;
    if (!StudyTimer.st) { clearTimeout(this._w); const upd = () => { const s2 = this.study(), old = $('#homeCards .hc-study'); if (s2 && old) old.replaceWith(s2); this.refreshPlan(); }; if (StudyTimer._initP && !this._wp) { this._wp = 1; StudyTimer._initP.then(() => { this._wp = 0; upd(); }); } else this._w = setTimeout(upd, 1200); /* v1.88: atualiza assim que o cronômetro carrega (antes esperava 1,2 s fixos) */ return el('div', { class: 'hc-card hc-study' }); } /* cronômetro ainda carregando */
    const R = StudyReport, T = StudyTimer, map = R.dayMap(), goal = R.goalMs(), day = (back) => { const x = new Date(); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - back); return T.dayKey(x.getTime()); };
    const today = R.sum(map[day(0)]), frac = goal ? Math.min(1, today / goal) : today > 0 ? 1 : 0;
    const streak = R.streaks(map).cur; /* v0.50: meta de dias úteis/fim de semana e dias de pausa */
    const subj = new Map(); for (let i = 0; i < 7; i++) for (const [nid, ms] of Object.entries(map[day(i)] || {})) { const s = subjectOfNote(nid), o = subj.get(s.key) || { name: s.name, color: s.color, ms: 0 }; o.ms += ms; subj.set(s.key, o); }
    const top = [...subj.values()].sort((a, b) => b.ms - a.ms).slice(0, 3), mx = top.length ? top[0].ms : 1;
    const r = 30, C = 2 * Math.PI * r, ring = el('div', { class: 'hc-ring' }); ring.innerHTML = `<svg viewBox="0 0 72 72" width="72" height="72"><circle cx="36" cy="36" r="${r}" fill="none" stroke="var(--panel2)" stroke-width="8"/><circle cx="36" cy="36" r="${r}" fill="none" stroke="${frac >= 1 ? 'var(--ok, #16a34a)' : 'var(--accent)'}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(C * frac).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/></svg>`;
    ring.append(el('b', {}, Math.round(frac * 100) + '%'));
    return el('button', { class: 'hc-card hc-study', title: 'Abrir relatório de estudo', onclick: () => R.open() }, ring,
      el('div', { class: 'hc-info' }, el('small', {}, 'Estudo de hoje'), el('b', {}, goal ? `${T.fmtDur(today)} de ${T.fmtDur(goal)}` : `${T.fmtDur(today)} · descanso`),
        el('span', { class: 'hc-meta' }, streak ? `🔥 ${streak} ${streak === 1 ? 'dia' : 'dias'} seguidos na meta` : 'Bata a meta hoje para começar a sequência')),
      el('div', { class: 'hc-subj' }, el('small', {}, 'Esta semana'), ...(top.length ? top.map((s) => el('div', { class: 'hc-srow' }, el('span', {}, s.name), el('i', { style: { width: Math.max(6, (s.ms / mx) * 100) + '%', background: s.color || 'var(--accent)' } }), el('em', {}, T.fmtDur(s.ms)))) : [el('span', { class: 'hc-meta' }, 'Nada estudado ainda')])));
  },
};

/* v1.51: pílula "APK" ao lado do "Verificar atualização" (só no app nativo): mostra a versão instalada e, quando o GitHub
   tem um APK mais novo (Release nativo-1.0.N), vira "Instalar APK 1.0.N" em destaque. Toque → baixa o APK (Native.appUpdate). */
const ApkPill = {
  latest: null, _t: 0,
  num(v) { const m = String(v || '').match(/(\d+)\.(\d+)\.(\d+)/); return m ? +m[1] * 1e6 + +m[2] * 1e3 + +m[3] : 0; },
  async check() {
    if (Date.now() - this._t < 10 * 60000) return; this._t = Date.now();
    try { const c = JSON.parse(sessionStorage.getItem('traco-apk') || 'null'); if (c && Date.now() - c.t < 15 * 60000) { this.latest = c.v; this.paint(); return; } } catch (_) {}
    try {
      const r = await fetch('https://api.github.com/repos/vinift/Traco/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
      if (!r.ok) return; const j = await r.json(); const v = String(j.tag_name || '').replace(/^nativo-/, '');
      if (!this.num(v)) return; this.latest = v;
      try { sessionStorage.setItem('traco-apk', JSON.stringify({ v, t: Date.now() })); } catch (_) {}
      this.paint();
    } catch (_) {}
  },
  paint() {
    const b = $('#btnApk'); if (!b) return;
    const on = typeof Native !== 'undefined' && Native.on; b.classList.toggle('hidden', !on); if (!on) return;
    if (!b._wired) { b._wired = 1; b.onclick = () => { Native.appUpdate(); toast('Baixando o APK… abra o download para instalar', 4000); }; }
    const cur = Native.info.ver || '', nw = this.latest && this.num(this.latest) > this.num(cur);
    b.classList.toggle('new', !!nw);
    b.querySelector('.txt').textContent = nw ? 'Instalar APK' : 'APK';
    $('#apkVer').textContent = nw ? this.latest : cur ? cur + (this.latest ? ' ✓' : '') : '';
    b.title = nw ? `Instalar o APK ${this.latest} (instalado: ${cur || '?'})` : 'Baixar o APK do app nativo';
    this.check();
  },
};

/* v1.90.3: painel da restauração do Drive — barra de progresso, quanto já baixou, velocidade, tempo restante, arquivos sendo
   baixados, notas/anexos restaurados, falhas, novas tentativas, espera por internet e espaço livre. Fica por cima de tudo
   (dá para minimizar e continuar usando o app); mantém a tela acesa enquanto roda. Dados em Drive.rp. */
const RestorePanel = {
  el: null, iv: 0, min: false, wl: null,
  async start() {
    this.min = false; this.show();
    if (Drive.restoring) return;
    this.keep(true);
    try { await Drive.restore(() => {}); }
    catch (e) { if (e.needAuth) toast('Conecte o Drive primeiro', 4000); else if (!e.stopped && !(Drive.rp && Drive.rp.err)) { Drive.rp = Drive.rp || {}; Drive.rp.err = e.message; Drive.rp.phase = 'Erro'; } }
    finally { this.keep(false); this.paint(); }
  },
  keep(on) { try { if (typeof Native !== 'undefined' && Native.on && TracoNative.keepScreen) TracoNative.keepScreen(on);
    else if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { this.wl = w; }).catch(() => {}); else if (!on && this.wl) { this.wl.release().catch(() => {}); this.wl = null; } } catch (_) {} },
  show() { if (!this.el) { this.el = el('div', { class: 'rst' }); Progress.stack().append(this.el); } /* v2.7.0: na pilha das janelas de progresso */ clearInterval(this.iv); this.iv = setInterval(() => this.paint(), 500); this.paint(); },
  close() { clearInterval(this.iv); this.iv = 0; if (this.el) this.el.remove(); this.el = null; if (Drive.rp && Drive.rp.settings && !Drive.restoring) { Drive.rp.settings = false; try { Store.saveSettings.flush && Store.saveSettings.flush(); } catch (_) {} setTimeout(() => location.reload(), 400); } }, /* v1.90.5: configurações voltaram → recarrega para valerem em tudo */
  dur(ms) { if (!(ms >= 0) || !isFinite(ms)) return '—'; const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h${String(m).padStart(2, '0')}` : m ? `${m} min ${String(x).padStart(2, '0')} s` : `${x} s`; },
  paint() {
    const r = Drive.rp, E = this.el; if (!E) return; if (!r) { E.innerHTML = ''; return; }
    const run = Drive.restoring, sp = Drive.rpSpeed(), left = Math.max(0, r.totalBytes - r.bytes), eta = run && sp > 2048 ? (left / sp) * 1000 : NaN;
    const cnt = r.total - (r.skip || 0), cdone = r.done - (r.skip || 0);
    const pct = r.phase === 'Concluída' ? 100 : r.totalBytes > 0 ? Math.min(100, (r.bytes / r.totalBytes) * 100) : cnt > 0 ? (cdone / cnt) * 100 : 0;
    const title = run ? 'Restaurando do Drive' : r.phase === 'Concluída' ? 'Restauração concluída ✓' : r.phase === 'Parada' ? 'Restauração parada' : r.phase === 'Erro' ? 'Restauração com erro' : 'Restauração';
    E.classList.toggle('min', this.min); E.classList.toggle('done', !run);
    if (this.min) { E.innerHTML = ''; E.append(el('button', { class: 'rst-pill', onclick: () => { this.min = false; this.paint(); } }, el('i', { style: { width: pct.toFixed(1) + '%' } }), el('span', {}, run ? `Restaurando ${Math.floor(pct)}%` + (sp > 0 ? ` · ${fmtBytes(sp)}/s` : '') + (r.waiting ? ' · sem internet' : '') : title))); return; }
    const kv = (k, v, cls = '') => el('div', { class: 'rst-kv ' + cls }, el('small', {}, k), el('b', {}, v));
    const cur = [...(r.cur ? r.cur.values() : [])].slice(0, 4);
    const status = r.waiting ? el('p', { class: 'rst-warn' }, '📶 Sem internet — esperando a conexão voltar. Nada se perde.') : r.retry ? el('p', { class: 'rst-warn' }, `Conexão instável — tentando de novo (${r.retry}/3)…`) : null;
    E.innerHTML = ''; const nApp = Object.keys(Store.heads).length;
    E.append(...[
      el('div', { class: 'rst-h' }, el('b', {}, title), el('span', { class: 'sp' }), el('button', { class: 'rst-x', title: 'Minimizar', onclick: () => { this.min = true; this.paint(); } }, '–'), !run ? el('button', { class: 'rst-x', title: 'Fechar', onclick: () => this.close() }, '×') : null),
      el('div', { class: 'rst-ph' }, r.phase === 'Miniaturas' && r.th ? `Miniaturas das notas · ${r.th[0]} de ${r.th[1]}` : r.phase),
      el('div', { class: 'rst-bar' }, el('i', { style: { width: pct.toFixed(1) + '%' } })),
      el('div', { class: 'rst-pct' }, el('b', {}, Math.floor(pct) + '%'), el('span', {}, r.totalBytes ? `${fmtBytes(Math.min(r.bytes, r.totalBytes))} de ${fmtBytes(r.totalBytes)}` : '')),
      el('div', { class: 'rst-grid' },
        kv('Arquivos', `${r.done} de ${r.total}`), kv('Velocidade', run && sp > 0 ? fmtBytes(sp) + '/s' : '—'), kv('Falta', run ? (r.waiting ? 'esperando internet' : isNaN(eta) ? 'calculando…' : '~' + this.dur(eta)) : '—'),
        kv('Tempo', this.dur((r.end || Date.now()) - r.t0)), kv('Notas no app', String(nApp)), kv('PDFs e imagens baixados', String(r.blobs)),
        kv('Já estavam no tablet', String(r.skip || 0)), r.moved || r.trashed ? kv('Voltaram à pasta', String(r.moved || 0)) : null, r.trashed ? kv('Apagadas → Lixeira', String(r.trashed)) : null, kv('Falhas', String(r.fail), r.fail ? 'bad' : ''), kv('Novas tentativas', String(r.retries || 0)),
        r.free >= 0 ? kv('Livre no tablet', fmtBytes(r.free)) : null),
      cur.length ? el('div', { class: 'rst-cur' }, el('small', {}, 'Baixando agora'), ...cur.map((f) => el('div', {}, el('span', {}, f.name), el('em', {}, f.size ? fmtBytes(+f.size) : '')))) : null,
      status,
      r.err ? el('p', { class: 'rst-err' }, '⚠️ ' + r.err) : null,
      !run && r.phase === 'Concluída' ? el('p', { class: 'rst-ok' }, `${nApp} ${nApp === 1 ? 'nota' : 'notas'} no app` + (r.notes ? ` (${r.notes} trazida(s) agora)` : '') + `, ${r.blobs} PDF(s)/imagem(ns) baixados agora` + (r.study ? `, ${r.study} sessão(ões) de estudo` : '') + (r.settings ? ', configurações de volta (o app recarrega ao fechar)' : '') + (r.moved ? `, ${r.moved} nota(s) de volta à pasta certa` : '') + (r.trashed ? `, ${r.trashed} nota(s) que estavam apagadas foram para a Lixeira` : '') + (r.fail ? `. ${r.fail} arquivo(s) falharam — toque em "Tentar de novo os que falharam".` : '. Tudo certo.')) : null,
      el('div', { class: 'rst-acts' },
        run ? el('button', { class: 'btn ghost danger', onclick: async () => { if (await confirmBox('Parar a restauração?', 'O que já veio fica salvo. Tocar em "Restaurar do Drive" de novo continua de onde parou.', 'Parar')) Drive.stopRestore(); } }, 'Parar')
          : el('button', { class: 'btn' + (r.fail || r.phase !== 'Concluída' ? ' primary' : ''), onclick: () => this.start() }, r.phase === 'Concluída' && !r.fail ? 'Conferir de novo' : r.phase === 'Concluída' ? 'Tentar de novo os que falharam' : 'Continuar de onde parou'),
        !run ? el('button', { class: 'btn ghost', onclick: () => this.close() }, r.settings ? 'Fechar e recarregar' : 'Fechar') : null),
      run ? el('p', { class: 'rst-tip' }, 'Deixe o app aberto e a tela ligada (ela fica acesa sozinha). Se fechar, tocar em Restaurar de novo continua de onde parou.') : null].filter(Boolean));
  },
};
