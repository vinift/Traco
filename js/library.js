'use strict';
/* ===== Biblioteca de notas e pastas ===== */
const FOLDER_COLORS = ['#7c3aed', '#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#0891b2', '#db2777', '#92400e', '#65a30d', '#4b5563', '#0f766e', '#9333ea'];
const folderSvg = (c) => `<svg viewBox="0 0 52 42" aria-hidden="true"><path d="M4 0h14a4 4 0 0 1 3 1.4L25 6h23a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V4a4 4 0 0 1 4-4z" style="fill:color-mix(in srgb,${c} 80%,#000)"/><path d="M0 14a4 4 0 0 1 4-4h44a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill="${c}"/></svg>`;
/* v2.38: desenho grande da capa dos cadernos (lápis = questões, volta = erros) */
const qbSvg = (k) => `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="${k === 'redo' ? 'M54 30a24 24 0 1 1-7-17M54 5v15H39' : 'M5 56l4-15L44 5a7 7 0 0 1 10 10L19 51zM37 12l10 10'}"/></svg>`;
const Library = {
  folder: null, atRoot: false, query: '', view: 'home', today: true, selecting: false, selected: new Set(),
  show() {
    $('#editor').classList.add('hidden'); $('#library').classList.remove('hidden'); if (typeof SplitView !== 'undefined') SplitView.visible(false); this.render(); Drive.refreshStatus();
  },
  get S() { return Store.settings; },
  /* v2.38.1: a pasta "Testes do Claude" (ou qualquer uma com f.hid) existe, entra no backup e abre por código (App.openNote, Library.openFolder), mas não aparece em lugar nenhum do app */
  hidF: (f) => !!f && (f.hid === 1 || /^[^\p{L}\p{N}]*testes do claude\s*$/iu.test(f.name || '')),
  hid(h) { return !!h && !!h.folderId && Store.folderChain(h.folderId).some(this.hidF); },
  children(fid) { return Store.folders.filter((f) => (f.parentId || null) === (fid || null) && !this.hidF(f)); },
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
    let { by, dir } = this.S.libSort || { by: 'name', dir: 1 }; if (by === 'man') { by = 'name'; dir = 1; } /* v2.54: "Minha ordem" vale para as pastas; notas pelo nome */
    return list.sort((a, b) => (by === 'name' ? getName(a).localeCompare(getName(b), 'pt-BR', { numeric: true, sensitivity: 'base' }) : getDate(b) - getDate(a)) * (by === 'name' ? dir : dir));
  },
  render() {
    try { localStorage.setItem('traco-lib-place', JSON.stringify({ folder: this.folder, view: this.view, today: this.today, t: Date.now() })); } catch (_) {} /* v0.29: lembra a pasta/visão sempre (o app volta para ela ao reabrir) */
    const q = this.query.trim() || (Seek.on() ? Seek.ALL : ''), on = this.today && this.view === 'home' && !this.folder && !q;
    const uv = $('#updVer'); if (uv && !$('#btnUpdate.has-upd')) uv.textContent = 'v' + App.version; ApkPill.paint(); App.peekUpdate(); /* v1.89 */
    const rel = this.view === 'rel' && !q, ia = this.view === 'ia' && !q; if (on || rel || ia) Shelf.leave(); Today.render(on, rel, ia); if (rel) Report.render(); else if (ia) AIHub.render(); else if (!on) Shelf.render(q); /* v2.31: aba Relatório (js/report.js) */ /* v2.29: aba Hoje (js/today.js); v2.30: aba Pastas (js/shelf.js) */
  },
  /* v1.34: capa dos cadernos — padrão nos cadernos de questões (cor da pasta-matéria) e no caderno de erros; qualquer nota pode
     ter capa (⋯ → Capa…): note.cover = {page: true} (volta à miniatura) | {color: null|hex, icon}. Dados no head (Store.putNote). */
  coverInfo(h) {
    const C = h && h.cover; if (!h || (C && C.page) || (!h.qb && !C)) return null;
    const chain = Store.folderChain(h.folderId), sub = [...chain].reverse().find((f) => f.subject) || chain[chain.length - 1];
    const def = h.qb && h.qb.bank ? '#f0a53a' : (sub && sub.color) || FOLDER_COLORS[0];
    const name = h.qb ? (h.qb.bank ? 'Caderno de erros' : h.title.replace(/^Questões — /, '')) : h.title;
    const sub2 = h.qb ? (h.qb.bank ? `${h.qb.n} para refazer` : h.qb.n ? `${h.qb.n} questões` : 'vazio') : '';
    return { color: (C && C.color) || def, def, icon: (C && C.icon && (!h.qb || C.v === 2) && C.icon) || null, /* v2.38: caderno de questões/erros usa o desenho do app; emoji só se escolhido em Capa a partir desta versão (v: 2) */ svg: h.qb ? (h.qb.bank ? 'redo' : 'pen') : 'book', name, sub: sub2 };
  },
  coverEl(h, small) {
    const I = this.coverInfo(h); if (!I) return null;
    const dw = h.qb && !I.icon, d = el('div', { class: 'qcover' + (small ? ' sm' : '') + (dw ? ' dw' : '') }, dw ? null : el('span', { class: 'qc-spine' }), I.icon ? el('span', { class: 'qc-ico' }, I.icon) : el('span', { class: 'qc-ico', html: dw ? qbSvg(I.svg) : tdSvg(I.svg) }), small ? null : el('span', { class: 'qc-name' }, I.name), small || !I.sub ? null : el('span', { class: 'qc-n' }, I.sub));
    d.style.setProperty('--c', I.color); const m = /^#(..)(..)(..)$/.exec(I.color); if (m && (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 165) d.classList.add('lt'); /* cor clara: desenho escuro */ return d;
  },
  async coverDialog(h) {
    const note = await Store.getNote(h.id); if (!note) return; const base = this.coverInfo({ ...h, cover: null }) || this.coverInfo({ ...h, cover: {} });
    let cur = { ...(note.cover || (h.qb ? {} : { page: true })) }; if (h.qb && cur.v !== 2) cur.icon = null;
    const ICONS = ['✍️', '📕', '📘', '📗', '📙', '📓', '🧠', '⚖️', '💻', '🔢', '📊', '🗣️', '🧮', '🌎', '🧪', '📜', '💡', '⭐'];
    const prev = el('div', { class: 'nthumb cv-prev' }), body = el('div', { class: 'cv-dlg' });
    const paint = () => {
      prev.innerHTML = ''; const cv = this.coverEl({ ...h, cover: cur.page ? { page: true } : { color: cur.color || null, icon: cur.icon || null, v: 2 } }); prev.classList.toggle('has-cover', !!cv); prev.append(cv || (h.thumb ? el('img', { src: h.thumb, alt: '' }) : ''));
      kind.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === (cur.page ? 0 : 1))); opts.classList.toggle('hidden', !!cur.page);
      cols.querySelectorAll('.cv-c').forEach((b) => b.classList.toggle('on', (b.dataset.c || null) === (cur.color || null))); icons.querySelectorAll('.cv-i').forEach((b) => b.classList.toggle('on', b.textContent === (cur.icon || '')));
    };
    const kind = el('div', { class: 'seg' }, el('button', { onclick: () => { cur = { page: true }; paint(); } }, 'Página'), el('button', { onclick: () => { if (cur.page) cur = {}; paint(); } }, 'Capa'));
    const cols = el('div', { class: 'cv-row' }, el('button', { class: 'cv-c def', title: 'Cor da pasta', style: { background: base ? base.def : FOLDER_COLORS[0] }, onclick: () => { cur.color = null; paint(); } }, 'pasta'),
      ...FOLDER_COLORS.map((c) => { const b = el('button', { class: 'cv-c', style: { background: c }, onclick: () => { cur.color = c; paint(); } }); b.dataset.c = c; return b; }));
    const icons = el('div', { class: 'cv-row' }, el('button', { class: 'cv-i', title: 'Ícone padrão', html: tdSvg(base ? base.svg : 'book'), onclick: () => { cur.icon = null; paint(); } }), ...ICONS.map((ic) => el('button', { class: 'cv-i', onclick: () => { cur.icon = ic; paint(); } }, ic)));
    const opts = el('div', { class: 'cv-opts' }, el('small', {}, 'Cor'), cols, el('small', {}, 'Ícone'), icons);
    body.append(el('div', { class: 'cv-top' }, prev, kind), opts); paint();
    const ok = await openModal({ title: 'Capa — ' + h.title, body, buttons: [{ label: 'Cancelar', value: false }, { label: 'Salvar', cls: 'primary', value: true }] });
    if (!ok) return; note.cover = cur.page && !h.qb ? null : cur.page ? { page: true } : { color: cur.color || null, icon: cur.icon || null, v: 2 }; await Store.putNote(note); this.render();
  },
  openFolder(id) { this._ft = this.today && Today.on() ? id : null; this.today = false; /* v2.29: pasta aberta pelo Hoje → o voltar retorna ao Hoje */ this.folder = id; this.atRoot = false; this.view = 'home'; this.query = ''; $('#libSearch').value = ''; $('.lib-top .search').classList.remove('open'); this.selecting = false; this.selected.clear(); this.render(); },
  /* ---- seleção múltipla ---- */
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
    const k1 = notes[0] && notes[0].slice(2), n = notes.length + folders.length, txt = n > 1 ? `${n} itens foram para a Lixeira` : `"${folders[0] ? folders[0].name : (Store.trash.notes[k1] || { head: {} }).head.title || 'Sem título'}" foi para a Lixeira`;
    this.selecting = false; this.selected.clear(); this.render();
    if (folders.length && mode !== 'all') toast(txt + ' (30 dias para restaurar)', 2600); /* "Só a pasta": o conteúdo já subiu; desfazer só a pasta confundiria */
    else Today.snack(txt, async () => { await Store.restoreTrash(group); Drive.schedule(); this.render(); });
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
  /* ---------- Lixeira (a tela é a Shelf.trash): o que foi excluído junto volta junto ---------- */
  trashGroups() {
    const T = Store.trash, groups = {}, out = [], G = (x) => (groups[x.group] = groups[x.group] || { folders: [], notes: [], at: x.at });
    for (const [id, x] of Object.entries(T.folders)) G(x).folders.push({ id, ...x }); for (const [id, x] of Object.entries(T.notes)) G(x).notes.push({ id, ...x });
    for (const [g, it] of Object.entries(groups).sort((a, b) => b[1].at - a[1].at)) {
      const inF = new Set(it.folders.map((f) => f.id)), nN = it.notes.length, nS = it.folders.length - 1;
      for (const f of it.folders) if (!inF.has(f.folder.parentId) && !this.hidF(f.folder)) out.push({ g, at: f.at, folder: f.folder, name: f.folder.name, sub: [nN ? `${nN} nota(s)` : 'pasta vazia', nS > 0 ? `${nS} subpasta(s)` : null].filter(Boolean).join(', ') });
      for (const n of it.notes) if (!inF.has(n.head.folderId) && !this.hid(n.head)) out.push({ g, at: n.at, head: n.head, name: n.head.title, sub: n.head.pages === 1 ? '1 página' : `${n.head.pages} páginas` });
    }
    return out;
  },
  trashMenu(anchor, x) {
    menu(anchor, [
      { label: 'Restaurar', icon: 'undo', run: async () => { const r = await Store.restoreTrash(x.g); const sn = $('#tdSnack'); if (sn) sn.classList.remove('on'); toast(`Restaurado: ${r.notes} nota(s)` + (r.folders ? ` e ${r.folders} pasta(s)` : ''), 2000); this.render(); } },
      { label: 'Excluir de vez', icon: 'trash', danger: true, run: async () => { if (!(await confirmBox('Excluir de vez', `Apagar de vez "${x.name}"? Não dá para desfazer.`, 'Excluir', true))) return; await Store.purgeTrash((y) => y.group === x.g); this.render(); } },
    ]);
  },
  async emptyTrash() { if (!(await confirmBox('Esvaziar lixeira', 'Apagar de vez tudo o que está na Lixeira? Não dá para desfazer (no Drive, os arquivos vão para a lixeira do Drive).', 'Esvaziar', true))) return; const n = await Store.purgeTrash(); toast(`${n} item(ns) apagados de vez`); this.render(); },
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
  async renameFolder(f) { const n = await askText('Renomear pasta', f.name); if (n) { f.name = n; await Store.saveFolders(); Drive.schedule(); this.render(); } },
  async renameNote(h) { const t = await askText('Renomear nota', h.title); if (t) { const n = await Store.getNote(h.id); n.title = t; n.updated = Date.now(); await Store.putNote(n); this.render(); } },
  folderColor(anchor, f) { colorPop(anchor, f.color || FOLDER_COLORS[0], async (c) => { const u = Groups.snap(); f.color = c; const g = Groups.follow(f); Shelf.done(); if (g) Store.saveSettings(); await Store.saveFolders(); this.render(); if (g) Today.snack('Títulos e degradê acompanharam a capa', u); }, FOLDER_COLORS.concat(['#111827', '#a16207', '#be185d', '#1d4ed8', '#15803d', '#b91c1c'])); },
  /* v2.30: "Mais" da barra de seleção (Renomear, Cor, Mover e Excluir ficam na própria barra) */
  folderMenu(anchor, f) {
    menu(anchor, [
      { label: 'Colocar em primeiro', icon: 'front', run: async () => { f.ord = Math.min(0, ...this.children(f.parentId).map((x) => x.ord || 0)) - 1; await Store.saveFolders(); Drive.schedule(); this.render(); } },
      ...(f.subject && typeof Tec !== 'undefined' ? [{ label: 'Adicionar questões (PDF)', icon: 'plus', run: () => Tec.addToSubject(f) }] : []),
      ...(f.subject && typeof Estr !== 'undefined' ? [{ label: 'Trazer questões das aulas…', icon: 'pages', run: () => this.questAula(f) }] : []),
      ...Disc.menuOf(f),
      { label: 'Nova pasta dentro', icon: 'folder', run: () => this.newFolder(f.id) },
      { label: 'Nova matéria dentro', icon: 'timer', run: () => this.newFolder(f.id, true) },
      f.subject ? { label: 'Deixar de ser matéria', icon: 'timer', run: () => { this.setSubject([f], false);  } } : { label: 'Marcar como matéria', icon: 'timer', run: () => { this.setSubject([f], true); hint('subject', `"${f.name}" agora é uma matéria: o tempo de estudo das notas dela conta separado`, 2600); } },
      ...(this.children(f.id).length ? [{ label: 'Transformar as subpastas em matérias', icon: 'timer', run: async () => { const kids = this.children(f.id); if (!(await confirmBox('Subpastas viram matérias', `As ${kids.length} pastas dentro de "${f.name}" (${kids.slice(0, 5).map((k) => k.name).join(', ')}${kids.length > 5 ? '…' : ''}) passam a contar tempo de estudo separado.`, 'Transformar'))) return; this.setSubject(kids, true);  } }] : []),
      { label: 'Cores e títulos…', icon: 'duo', run: () => Groups.open({ f }) },
      { label: 'Tamanho das folhas…', icon: 'pageTpl', run: () => Sheet.bulk(f.id) },
    ].map((x) => ({ ...x, run: () => { Shelf.done(); x.run(); } })));
  },
  noteMenu(anchor, h) {
    menu(anchor, [
      { label: QuickSwitch.isPinned(h.id) ? 'Desafixar de Alternar rapidamente' : 'Fixar em Alternar rapidamente', icon: 'layers', run: () => QuickSwitch.pin(h.id) },
      { label: 'Duplicar', icon: 'copy', run: async () => { const n = await Store.getNote(h.id); const c = clone(n); c.id = uid(); c.title = n.title + ' (cópia)'; c.created = c.updated = Date.now(); await Store.putNote(c); await Store.setThumb(c.id, h.thumb); this.render(); } },
      { label: 'Exportar…', icon: 'download', run: async () => ExportPanel.open(await Store.getNote(h.id)) },
      { label: 'Abrir no Google Drive', icon: 'external', run: () => Drive.openInDrive(h.id) },
    ].map((x) => ({ ...x, run: () => { Shelf.done(); x.run(); } })));
  },
  async newFolder(parentId = this.folder, subject = false) {
    const disc = subject === 'disc'; if (disc) subject = false; const n = await askText(disc ? 'Nova disciplina' : subject ? 'Nova matéria' : 'Nova pasta', '', disc ? 'Nome da disciplina (ex.: Direito Penal I). Já vem com Leituras, Slides e Programa' : subject ? 'Nome da matéria (ex.: Direito Penal I) — o tempo de estudo das notas dela soma separado' : 'Nome da pasta (ex.: Direito Penal I)'); if (!n) return;
    const color = FOLDER_COLORS[Store.folders.length % FOLDER_COLORS.length];
    const f = { id: uid(), name: n, parentId: parentId || null, color, created: Date.now(), ...(subject ? { subject: true } : {}), ...(disc ? { disc: 1 } : {}) }; Store.folders.push(f); await Store.saveFolders(); Drive.schedule();
    if (subject && typeof Tec !== 'undefined') await Tec.qbook(f); /* v1.32: a matéria já nasce com o caderno de questões */
    if (!parentId) { this.folder = null; this.atRoot = false; this.view = 'home'; this.S.shfSec = Disc.sec(f); Store.saveSettings(); } this.render(); /* v2.38: pasta principal nova aparece na mesa */
  },
  /* v0.35: pasta-matéria (f.subject) — o tempo de estudo das notas dela e das subpastas soma para ela */
  async setSubject(list, on) { for (const f of list) { if (on) { f.subject = true; delete f.disc; } else delete f.subject; } await Store.saveFolders(); Drive.schedule();
    if (on && typeof Tec !== 'undefined') for (const f of list) await Tec.qbook(f); /* v1.32: caderno "Questões — <matéria>" (não recria se já existe) */
    this.render(); },
  /* v1.32/v1.81: questões da matéria aberta */
  questMenu(anchor) {
    const f = Store.folders.find((x) => x.id === this.folder); if (!f) return;
    menu(anchor, [{ label: 'Do TEC (PDF)', icon: 'file', run: () => Tec.addToSubject(f) }, ...(typeof Estr !== 'undefined' ? [{ label: 'Das aulas (PDF)', icon: 'pages', run: () => this.questAula(f) }] : [])]);
  },
  async questAula(f) { try { const id = await Tec.qbook(f); this.render(); const n = await Store.getNote(id); if (n) await Estr.pick(n, f); } catch (e) { logError(e, 'questões das aulas'); } },
  fabMenu(anchor) {
    const at = Disc.base(), f = Store.folders.find((x) => x.id === at), em = f ? ` em ${f.name}` : '', fac = f && Disc.sec(Store.folderChain(at)[0]) === 'f', dc = f && f.disc; /* v2.82.0 */
    menu(anchor, [
      { label: 'Nova nota', icon: 'pen', run: async () => { const n = await newNoteDialog(at); if (n) App.openNote(n.id); } },
      { label: 'Nova pasta' + em, icon: 'folder', run: () => this.newFolder(at) },
      dc ? null : fac ? { label: 'Nova disciplina' + em, icon: 'cap', run: () => this.newFolder(at, 'disc') } : { label: 'Nova matéria' + em, icon: 'timer', run: () => this.newFolder(at, true) },
      ...(f ? [{ label: 'Nova pasta principal', icon: 'folder', run: () => this.newFolder(null) }] : []),
      '-',
      { label: 'Importar PDF', icon: 'file', run: () => this.importPdf() },
      { label: 'Importar imagem', icon: 'imgPage', run: () => ImgPage.pick(at) }, /* v2.55 */
      { label: 'Caderno de erros (questões do TEC)', icon: 'layers', run: () => Tec.bankCreate() }, /* v1.26; v1.27: caderno de erros */
      { label: 'Restaurar cópia do Traço (.json)', icon: 'download', run: () => importAll() },
    ].filter(Boolean));
  },

  async importPdf() {
    const f = await pickPdf(); if (!f) return; const at = Disc.base(); if (Disc.chain(at)) return PdfOpen.open(f); /* v2.82.0: na disciplina, escolhe a divisão */
    try {
      const pages = await importPdfUI(f); if (!pages) return; /* v2.7.0 */
      const note = newNote({ title: f.name.replace(/\.pdf$/i, ''), folderId: at, mode: 'pages', template: { ...Store.settings.template, type: 'blank' } });
      note.pages = pages; await Store.putNote(note);
      App.openNote(note.id);
    } catch (e) { console.error(e); toast('Não deu para abrir o PDF. ' + whyMsg(e), 5000); }
  },
};

/* ===== Configurações ===== */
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
  } catch (e) { toast('Não deu para importar. ' + whyMsg(e), 5000); }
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
/* v0.35: matéria de uma nota = a pasta-matéria mais próxima acima dela ('_' = cronômetro fora de uma nota) */
function subjectOfNote(id) {
  if (id === '_') return { key: '_', name: 'Fora das notas', color: 'var(--muted)' };
  if (id === '_r') return { key: '_r', name: 'Caderno de erros', color: '#f59e0b' }; /* v1.15 */
  if (id === '_v') return { key: '_v', name: 'Revisão geral', color: '#0ea5e9' }; /* v1.16 */
  if (id.startsWith('f:')) { /* v0.42.1: ajuste manual do relatório gravado direto na matéria */ const ch = Store.folderChain(id.slice(2)) || []; for (let i = ch.length - 1; i >= 0; i--) if (ch[i].subject) return { key: ch[i].id, name: ch[i].name, color: ch[i].color || FOLDER_COLORS[0] }; const d = typeof Disc !== 'undefined' && Disc.chain(id.slice(2)); return d ? { key: '~', name: d.name, color: d.color || FOLDER_COLORS[0], disc: d.id } : { key: '~', name: 'Sem matéria', color: 'var(--muted)' }; }
  const h = Store.heads[id]; if (!h) return { key: '?', name: 'Notas apagadas', color: 'var(--line)' };
  const ch = h.folderId ? Store.folderChain(h.folderId) : [];
  for (let i = ch.length - 1; i >= 0; i--) if (ch[i].subject) return { key: ch[i].id, name: ch[i].name, color: ch[i].color || FOLDER_COLORS[0] };
  const dc = typeof Disc !== 'undefined' && Disc.chain(h.folderId); if (dc) return { key: '~', name: dc.name, color: dc.color || FOLDER_COLORS[0], disc: dc.id }; /* v2.82.0: disciplina tem nome, mas segue fora da meta */
  return { key: '~', name: 'Sem matéria', color: 'var(--muted)' };
}

/* ===== Ações do plano na tela inicial (a tela em si é o Today, js/today.js) ===== */
const HomeTop = {
  refreshPlan() { Today.refresh(); },
  go(o, btn, timerOnly) {
    const T = StudyTimer, cur = () => `${T.st.subj || ''}|${T.st.q}`, was = cur(); if (o.k === 'r' || o.k === 'v') T.review(o.k, o.f); else { T.setSubj(o.f || T.st.subj); T.setQ(o.k === 'q'); }
    if (!T.idle() && cur() !== was) T.restartView(); /* v1.84: etapa nova → o mostrador recomeça (o tempo de antes continua gravado) */
    if (!T.st.running) T.start();
    toast(`Cronômetro: ${o.k === 'r' ? 'caderno de erros' : !o.f ? 'revisão geral' : subjectOfNote('f:' + o.f).name + (o.k === 'q' ? ', questões' : o.k === 'v' ? ', revisão' : ', estudo')}`, 1600);
    if (o.k === 'v') { this.refreshPlan(); if (timerOnly || typeof RevPlan === 'undefined') return; return RevPlan.recent(); } /* v1.85: revisão da matéria → plano de revisão (temas, páginas para reler, questões) */
    this.openFor(o, btn); this.refreshPlan();
  },
  /* v1.59: abre a nota do item do plano — questões → caderno da matéria; caderno de erros → o do TEC (senão a lista);
     estudo/revisão → a última nota aberta da matéria; sem certeza → lista as notas da matéria para escolher */
  notesOf(f) {
    const S = Store.settings, qb = (Store.folders.find((x) => x.id === f) || {}).qNote, out = [];
    for (const id of Object.keys(Store.heads)) { if (id === qb || id === S.tecErrNote) continue; if (subjectOfNote(id).key === f) out.push(Store.heads[id]); }
    const nm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(), fn = nm((Store.folders.find((x) => x.id === f) || {}).name);
    for (const h of out) h._same = !!fn && nm(h.title) === fn; /* v1.59.1: a nota de estudo tem o mesmo nome da pasta */
    return out.sort((a, b) => (b._same - a._same) || (b.updated || 0) - (a.updated || 0));
  },
  async openFor(o, btn) {
    const S = Store.settings, open = (id) => { this._fromPlan = !o.stay; /* v2.31: aberto pelo Relatório, volta para ele */ return App.openNote(id); }; /* v1.84: ao fechar, a biblioteca volta na pasta da matéria (App.closeNote) */
    if (o.k === 'r') { const eid = typeof Tec !== 'undefined' ? Tec.errBookId() : S.tecErrNote && Store.heads[S.tecErrNote] ? S.tecErrNote : null; if (eid) open(eid); else StudyPlan.redoPop(); return; } /* v1.92: acha o caderno mesmo sem a configuração */
    if (!o.f) return; /* revisão geral: qualquer nota */
    const F = Store.folders.find((x) => x.id === o.f);
    if (o.k === 'q') { if (typeof Guia !== 'undefined') await Guia.before(o.f); /* v2.92.0 */ const id = typeof Tec !== 'undefined' ? Tec.qbookOf(F) : null; if (id) return open(id); }
    if (o.k === 'e' && typeof Tec !== 'undefined') { const id = await Tec.estOf(o.f); if (id) return open(id); } /* v2.76.2 */
    const list = this.notesOf(o.f);
    if (list.length && list[0]._same) return open(list[0].id); /* v1.59.1: nota com o nome da matéria (não a última aberta: o PDF da aula também é aberto só para consultar) */
    if (list.length === 1) return open(list[0].id);
    if (!list.length) { toast('Nenhuma nota nesta matéria — o cronômetro já está contando.', 2600); return; }
    const box = el('div', { class: 'hc-npick' }, el('small', {}, 'Qual nota abrir?'),
      ...list.slice(0, 8).map((h) => el('button', { class: 'hc-nopt', onclick: () => { closePop(); open(h.id); } }, el('b', {}, h.title || 'Sem título'), el('small', {}, 'editada em ' + new Date(h.updated || h.created || Date.now()).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })))),
      list.length > 8 ? el('button', { class: 'hc-nopt more', onclick: () => { closePop(); Library.openFolder(o.f); } }, `Ver as ${list.length} notas da pasta`) : null,
      el('button', { class: 'hc-nopt skip', onclick: () => closePop() }, 'Só o cronômetro'));
    openPop(btn || $('#today .td-list'), box);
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
    if (this.min) { E.innerHTML = ''; E.append(el('button', { class: 'rst-pill', onclick: () => { this.min = false; this.paint(); } }, el('i', { style: { width: pct.toFixed(1) + '%' } }), el('span', {}, run ? `Restaurando ${Math.floor(pct)}%` + (sp > 0 ? `, ${fmtBytes(sp)}/s` : '') + (r.waiting ? ', sem internet' : '') : title))); return; }
    const kv = (k, v, cls = '') => el('div', { class: 'rst-kv ' + cls }, el('small', {}, k), el('b', {}, v));
    const cur = [...(r.cur ? r.cur.values() : [])].slice(0, 4);
    const status = r.waiting ? el('p', { class: 'rst-warn' }, 'Sem internet: esperando a conexão voltar. Nada se perde.') : r.retry ? el('p', { class: 'rst-warn' }, `Conexão instável: tentando de novo (${r.retry}/3)…`) : null;
    E.innerHTML = ''; const nApp = Object.keys(Store.heads).length;
    E.append(...[
      el('div', { class: 'rst-h' }, el('b', {}, title), el('span', { class: 'sp' }), el('button', { class: 'rst-x', title: 'Minimizar', onclick: () => { this.min = true; this.paint(); } }, '–'), !run ? el('button', { class: 'rst-x', title: 'Fechar', onclick: () => this.close() }, '×') : null),
      el('div', { class: 'rst-ph' }, r.phase === 'Miniaturas' && r.th ? `Miniaturas das notas, ${r.th[0]} de ${r.th[1]}` : r.phase),
      el('div', { class: 'rst-bar' }, el('i', { style: { width: pct.toFixed(1) + '%' } })),
      el('div', { class: 'rst-pct' }, el('b', {}, Math.floor(pct) + '%'), el('span', {}, r.totalBytes ? `${fmtBytes(Math.min(r.bytes, r.totalBytes))} de ${fmtBytes(r.totalBytes)}` : '')),
      el('div', { class: 'rst-grid' },
        kv('Arquivos', `${r.done} de ${r.total}`), kv('Velocidade', run && sp > 0 ? fmtBytes(sp) + '/s' : '—'), kv('Falta', run ? (r.waiting ? 'esperando internet' : isNaN(eta) ? 'calculando…' : '~' + this.dur(eta)) : '—'),
        kv('Tempo', this.dur((r.end || Date.now()) - r.t0)), kv('Notas no app', String(nApp)), kv('PDFs e imagens baixados', String(r.blobs)),
        kv('Já estavam no tablet', String(r.skip || 0)), r.moved || r.trashed ? kv('Voltaram à pasta', String(r.moved || 0)) : null, r.trashed ? kv('Apagadas → Lixeira', String(r.trashed)) : null, kv('Falhas', String(r.fail), r.fail ? 'bad' : ''), kv('Novas tentativas', String(r.retries || 0)),
        r.free >= 0 ? kv('Livre no tablet', fmtBytes(r.free)) : null),
      cur.length ? el('div', { class: 'rst-cur' }, el('small', {}, 'Baixando agora'), ...cur.map((f) => el('div', {}, el('span', {}, f.name), el('em', {}, f.size ? fmtBytes(+f.size) : '')))) : null,
      status,
      r.err ? el('p', { class: 'rst-err' }, r.err) : null,
      !run && r.phase === 'Concluída' ? el('p', { class: 'rst-ok' }, `${nApp} ${nApp === 1 ? 'nota' : 'notas'} no app` + (r.notes ? ` (${r.notes} trazida(s) agora)` : '') + `, ${r.blobs} PDF(s)/imagem(ns) baixados agora` + (r.study ? `, ${r.study} sessão(ões) de estudo` : '') + (r.settings ? ', configurações de volta (o app recarrega ao fechar)' : '') + (r.moved ? `, ${r.moved} nota(s) de volta à pasta certa` : '') + (r.trashed ? `, ${r.trashed} nota(s) que estavam apagadas foram para a Lixeira` : '') + (r.fail ? `. ${r.fail} arquivo(s) falharam — toque em "Tentar de novo os que falharam".` : '. Tudo certo.')) : null,
      el('div', { class: 'rst-acts' },
        run ? el('button', { class: 'btn ghost danger', onclick: async () => { if (await confirmBox('Parar a restauração?', 'O que já veio fica salvo. Tocar em "Restaurar do Drive" de novo continua de onde parou.', 'Parar')) Drive.stopRestore(); } }, 'Parar')
          : el('button', { class: 'btn' + (r.fail || r.phase !== 'Concluída' ? ' primary' : ''), onclick: () => this.start() }, r.phase === 'Concluída' && !r.fail ? 'Conferir de novo' : r.phase === 'Concluída' ? 'Tentar de novo os que falharam' : 'Continuar de onde parou'),
        !run ? el('button', { class: 'btn ghost', onclick: () => this.close() }, r.settings ? 'Fechar e recarregar' : 'Fechar') : null),
      run ? el('p', { class: 'rst-tip' }, 'Deixe o app aberto e a tela ligada (ela fica acesa sozinha). Se fechar, tocar em Restaurar de novo continua de onde parou.') : null].filter(Boolean));
  },
};
