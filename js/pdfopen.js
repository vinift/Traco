'use strict';
/* ===== v0.29 — qualidade do PDF e abrir PDFs de fora =====
   • PdfOpen: o Traço como app para abrir PDFs — "Abrir com" (manifest file_handlers + launchQueue) e "Compartilhar para"
     (manifest share_target → o service worker guarda o arquivo no cache 'traco-inbox' e abre ./?recebido=1).
     Abre a página "Abrir PDF": nota nova (nome + pasta, com criar pasta) ou inserir no fim de uma nota existente. */

const PDF_QUALITIES = [
  { k: 'leve', name: 'Leve', desc: 'Arquivo pequeno, bom para mandar no WhatsApp (150 dpi)', opts: { dpi: 150, jpegQ: 0.85, maxPx: 3000 } },
  { k: 'normal', name: 'Normal', desc: 'Nítido na tela e no papel (300 dpi)', opts: { dpi: 300, jpegQ: 0.93, maxPx: 6000 } },
  { k: 'alta', name: 'Alta', desc: 'Mais detalhe nos traços finos (400 dpi, quase sem perda)', opts: { dpi: 400, jpegQ: 0.97, maxPx: 7000 } },
  { k: 'max', name: 'Máxima', desc: 'Impressão: imagem sem perda (450 dpi, PNG) — arquivo grande e mais lento', opts: { dpi: 450, png: true, maxPx: 7000 } },
  { k: 'ultra', name: 'Ultra', desc: 'O mais nítido: 600 dpi sem perda (PNG, desenhado em faixas) — arquivo muito grande e bem mais lento', opts: { dpi: 600, png: true, maxPx: 9000 } }, /* v0.57 */
];

const PdfOpen = {
  init() {
    /* "Abrir com Traço" (Android/Chrome entrega o arquivo pela launchQueue) */
    if ('launchQueue' in window) launchQueue.setConsumer(async (p) => { for (const h of (p && p.files) || []) { try { const f = await h.getFile(); if (f) await this.open(f); } catch (e) { console.warn('abrir arquivo', e); } } });
    /* "Compartilhar para Traço": o service worker guardou o arquivo no cache */
    if (/[?&]recebido=/.test(location.search)) { history.replaceState(null, '', location.pathname); setTimeout(() => this.inbox(), 300); }
  },
  async inbox() {
    try {
      const c = await caches.open('traco-inbox'), keys = await c.keys();
      for (const r of keys) { const res = await c.match(r); await c.delete(r); if (!res) continue; const b = await res.blob(), name = decodeURIComponent(res.headers.get('x-name') || 'documento.pdf'); await this.open(new File([b], name, { type: b.type || 'application/pdf' })); }
    } catch (e) { console.warn('caixa de entrada', e); toast('Não deu para abrir o arquivo recebido. ' + whyMsg(e), 4000); }
  },
  /* página "Abrir PDF": escolher o caminho */
  async open(file) { /* v2.55.1: lista = várias imagens recebidas de uma vez */
    const files = Array.isArray(file) ? file : [file], many = files.length > 1; file = files[0]; let each = false;
    const img = ImgPage.isImg(file); /* v2.55: imagem recebida segue o mesmo caminho */ if (!img && !/pdf/i.test(file.type) && !/\.pdf$/i.test(file.name)) return toast('O Traço abre PDF e imagem', 2600);
    const title0 = img ? ImgPage.title(file) : file.name.replace(/\.pdf$/i, '');
    let mode = 'new', folder = Disc.base(), target = null, q = '', div = null, wide = false; /* div = divisão da disciplina; null = a sugerida */ const dc = () => (mode === 'new' && !img ? Disc.chain(folder) : null), dv = () => div || Disc.div(Store.folders.find((f) => f.id === folder)) || Disc.guess(file.name, wide);
    const box = el('div', { class: 'po' });
    const render = () => {
      box.innerHTML = '';
      const tab = (k, n) => el('button', { class: 'po-tab' + (mode === k ? ' on' : ''), onclick: () => { mode = k; render(); } }, n);
      box.append(el('div', { class: 'po-file' }, iconEl('file'), el('span', {}, many ? `${files.length} imagens` : file.name), el('small', {}, Math.max(1, Math.round(files.reduce((n, f) => n + f.size, 0) / 1024)) + ' KB')), el('div', { class: 'po-tabs' }, tab('new', 'Nota nova'), tab('add', 'Inserir em nota existente')));
      if (mode === 'new') {
        const name = el('input', { class: 'po-name', value: box._name ?? title0, oninput: () => { box._name = name.value; } });
        const tree = el('div', { class: 'po-list' });
        const row = (id, label, depth) => el('button', { class: 'po-row' + (folder === id ? ' on' : ''), style: { paddingLeft: 10 + depth * 18 + 'px' }, onclick: () => { folder = id; div = null; render(); } }, iconEl(id ? 'folder' : 'home'), el('span', {}, label));
        tree.append(row(null, 'Início (sem pasta)', 0));
        const walk = (pid, d) => { for (const f of Store.folders.filter((x) => (x.parentId || null) === pid && !x.deleted && !Library.hidF(x)).sort((a, b) => a.name.localeCompare(b.name))) { tree.append(row(f.id, f.name, d)); walk(f.id, d + 1); } };
        walk(null, 1);
        const addF = el('button', { class: 'btn ghost', onclick: async () => { const n = await askText('Nova pasta' + (folder ? ' dentro de "' + ((Store.folders.find((f) => f.id === folder) || {}).name || '') + '"' : ''), ''); if (!n) return; const f = { id: uid(), name: n, parentId: folder, color: FOLDER_COLORS[Store.folders.length % FOLDER_COLORS.length], created: Date.now() }; Store.folders.push(f); await Store.saveFolders(); Drive.schedule(); folder = f.id; render(); } }, '+ Nova pasta aqui');
        if (many) box.append(UI.seg([[false, 'Uma nota só'], [true, 'Uma nota para cada']], each, (v) => { each = v; render(); }));
        if (!each) box.append(el('label', { class: 'lbl-sm' }, 'Nome da nota'), name); /* uma para cada: o nome é o da imagem */
        const d = dc(); if (d) box.append(el('label', { class: 'lbl-sm' }, `Guardar em ${d.name}`), UI.seg([...Object.entries(Disc.DIV).map(([k, x]) => [k, x[1]]), ['-', 'Solto']], dv(), (v) => { div = v; })); /* v2.82.0 */
        box.append( el('label', { class: 'lbl-sm' }, 'Pasta'), tree, addF);
      } else {
        const s = el('input', { class: 'po-name', placeholder: 'Buscar nota…', value: q, oninput: () => { q = s.value; fill(); } });
        const list = el('div', { class: 'po-list' });
        const fill = () => {
          list.innerHTML = ''; const nq = q.trim().toLowerCase();
          const heads = Object.values(Store.heads).filter((h) => !h.deleted && !Library.hid(h) && h.mode !== 'infinite' && (!nq || (h.title || '').toLowerCase().includes(nq))).sort((a, b) => b.updated - a.updated).slice(0, 80);
          for (const h of heads) { const fname = h.folderId ? (Store.folders.find((f) => f.id === h.folderId) || {}).name : ''; const b = el('button', { class: 'po-row' + (target === h.id ? ' on' : '') }, iconEl('file'), el('span', {}, h.title || 'Sem título'), el('small', {}, (fname ? fname + ', ' : '') + (h.pages || 0) + ' pág.')); b.onclick = () => { target = h.id; [...list.children].forEach((x) => x.classList.toggle('on', x === b)); }; list.append(b); }
          if (!heads.length) list.append(el('p', { class: 'lbl-sm' }, 'Nenhuma nota encontrada.'));
        };
        fill(); box.append(s, list, el('p', { class: 'lbl-sm' }, (many ? 'As imagens entram' : img ? 'A imagem entra' : 'As páginas do PDF entram') + ' no fim da nota escolhida (dá para desfazer).'));
      }
    };
    render(); if (!img && Store.folders.some((f) => f.disc)) Disc.wide(file).then((w) => { if (w && !div) { wide = true; if (box.isConnected && dc()) render(); } });
    const ok = await openModal({ title: many ? 'Abrir imagens no Traço' : img ? 'Abrir imagem no Traço' : 'Abrir PDF no Traço', body: box, wide: true, buttons: [{ label: 'Cancelar', value: false }, { label: 'Abrir', cls: 'primary', action: () => { if (mode === 'add' && !target) { toast('Escolha a nota', 1500); return false; } return true; } }] });
    if (!ok) return; const D = dc(), dk = D ? dv() : null;
    try {
      if (mode === 'new' && each) { for (const f of files) if (!(await ImgPage.note([f], folder))) break; Library.folder = folder; Library.atRoot = !folder; Library.view = 'home'; Library.today = false; if (Editor.note) toast(`${files.length} notas criadas em ${folder ? (Store.folders.find((x) => x.id === folder) || {}).name : 'Sem pasta'}`, 3000); else Library.render(); return; }
      const pages = img ? await ImgPage.pages(files) : await importPdfUI(file); if (!pages) return; /* v2.7.0 */
      if (mode === 'new') {
        if (D) folder = dk === '-' ? D.id : (await Disc.need(D, dk)).id;
        const note = newNote({ title: (box._name ?? title0).trim() || title0, folderId: folder, mode: 'pages', template: { ...Store.settings.template, type: 'blank' } });
        note.pages = pages; await Store.putNote(note);
        Library.folder = folder; Library.atRoot = !folder; Library.view = 'home'; await App.openNote(note.id);
      } else {
        let first;
        if (Editor.note && Editor.note.id === target) { first = Editor.note.pages.length; Editor.recPages(() => Editor.note.pages.push(...pages)); Editor.afterPagesChanged(); }
        else { const n = await Store.getNote(target); if (!n) throw new Error('nota não encontrada'); first = n.pages.length; n.pages.push(...pages); n.updated = Date.now(); await Store.putNote(n); await App.openNote(target); }
        setTimeout(() => Editor.goToPage(first), 120);
      }
    } catch (e) { console.error(e); toast('Não deu para abrir o arquivo. ' + whyMsg(e), 5000); }
  },
};
