'use strict';
/* ===== Inicialização e navegação ===== */
/* liga eventos sem quebrar o app se um botão não existir (ex.: arquivos de versões diferentes em cache) */
function on(ids, fn) { for (const id of ids) { const n = document.getElementById(id); if (n) n.onclick = fn; else console.warn('Botão ausente: #' + id); } }
const App = {
  version: '2.29.0',
  async init() {
    hydrateIcons();
    let wasUsed = false; try { wasUsed = !!(localStorage.getItem('traco-lib-place') || localStorage.getItem('traco-theme')); } catch (_) {} /* lido ANTES do 1º render (que grava o lugar) */
    await Store.init();
    setTimeout(() => this.storageCheck(wasUsed), 1200); /* v1.89.6 */
    if (Store.settings.ai) { delete Store.settings.ai; Store.saveSettings(); } /* v1.6.1: a IA (v1.6.0) saiu — apaga a chave de API guardada */
    { const M = Store.settings.penMap || {}; let ch = false; for (const k in M) if (M[k] === 'bullet') { M[k] = 'hyphenDirect'; ch = true; } if (ch) Store.saveSettings(); } /* v0.47.1: o botão "só tópico" virou hífen direto */
    Store.purgeOldTrash().catch((e) => console.warn('lixeira', e)); // apaga de vez o que está na lixeira há mais de 30 dias
    this.applyTheme();
    StableVH.init(); SafeArea.init(); SystemBar.init(); Editor.init(); Editor.initScroll(); Nav.init(); Palm.init(); ZoomGuard.init(); NoteClock.start(); const tmr = StudyTimer._initP = StudyTimer.init().catch((e) => console.warn('cronômetro', e));
    Plugins.init();
    setTimeout(() => Fonts.prewarm(), 4000); // baixa as fontes para funcionarem sem internet
    this.wire();
    try { Drive.checkCrash(); } catch (e) { console.warn(e); } // o app fechou sozinho na última vez? registra e deixa o backup mais leve
    const back = await Drive.handleRedirect();
    await Drive.loadTok(); // login de até 1 h atrás continua valendo
    Drive.refreshStatus();
    await Promise.race([tmr, new Promise((r) => setTimeout(r, 700))]); /* v1.88: os cartões da tela inicial (estudo, plano) já entram no 1º desenho, sem empurrar as pastas depois */
    this.restorePlace(); Library.show(); PdfOpen.init();
    setTimeout(() => { try { Cards.boot().then(() => HomeTop.refreshPlan && HomeTop.refreshPlan()); } catch (e) { console.warn('cartões', e); } }, 1200); /* v2.0: flashcards (lote pendente + contagem da tela inicial) */
    setTimeout(async () => { /* v1.34: cadernos de questões/erros criados antes das capas ganham os dados da capa no índice */
      try { const ids = [...Store.folders.map((f) => f.qNote), Store.settings.tecErrNote].filter((id) => id && Store.heads[id] && Store.heads[id].qb === undefined); for (const id of ids) { const n = await Store.getNote(id); if (n) await Store.putNote(n, { sync: false }); } if (ids.length) Library.render(); } catch (e) { console.warn('capas', e); }
    }, 1500);
    const op = back && Store.heads[back] ? this.openNote(back) : this.reopenLast();
    { const show = () => requestAnimationFrame(() => document.documentElement.classList.remove('booting')); /* v1.88: aparece de uma vez (com a nota reaberta, sem passar pela biblioteca) */
      if (op && op.then) Promise.race([op, new Promise((r) => setTimeout(r, 1500))]).then(show, show); else show(); }
    SplitView.restore();
    if (Drive.configured() && Drive.hasAuth()) Drive.schedule();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      const hadController = !!navigator.serviceWorker.controller; let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', async () => { // versão nova instalada: recarrega uma vez
        if (!hadController || reloaded || App._updGo) return; if (typeof Drive !== 'undefined' && Drive.restoring) return; /* v1.90.3: não interrompe a restauração (a versão nova entra na próxima abertura) */ reloaded = true; /* v0.43.1: a verificação manual já recarrega (antes recarregava 2×) */
        if (Editor.note) await Editor.saveNow(); App.keepPlace(); location.reload();
      });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch((e) => console.warn('SW', e));
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  },
  /* v1.89.6: o banco não abriu → avisa (os dados NÃO foram apagados; reabrir costuma resolver). Abriu vazio num aparelho que já
     tinha sido usado → oferece restaurar do Drive. */
  async storageCheck(wasUsed) {
    try {
      if (DB.failErr) {
        if (typeof BugRec !== 'undefined' && BugRec.push) try { BugRec.push('dbfail', String(DB.failErr && (DB.failErr.name + ': ' + DB.failErr.message))); } catch (_) {}
        const ok = await confirmBox('Não consegui abrir suas notas', `O app não conseguiu ler os dados salvos neste tablet (${(DB.failErr && (DB.failErr.message || DB.failErr.name)) || 'erro'}). Eles NÃO foram apagados: nada do que aparece agora (vazio) é salvo, e o backup no Drive fica parado. Feche o app por completo (tire-o da lista de apps recentes) e abra de novo. Se continuar, veja se o armazenamento do tablet está cheio.`, 'Tentar de novo');
        if (ok) location.reload();
        return;
      }
      const lb = typeof LocalBak !== 'undefined' && LocalBak.ok() ? LocalBak.info() : null;
      if (Store.fresh && !Object.keys(Store.heads).length && !Store.folders.length && lb && lb.notes) { /* v1.90: há cópia no tablet → restaura dela, sem internet */
        const ok = await confirmBox('O app abriu vazio', `Achei uma cópia das suas notas no próprio tablet (${lb.notes} ${lb.notes === 1 ? 'nota' : 'notas'}, ${fmtBytes(lb.size)}). Quer trazer tudo de volta agora? Não precisa de internet.`, 'Restaurar do tablet');
        if (ok) await LocalBak.restoreUI(); /* v2.7.0: janela de progresso */
        return;
      }
      if (Store.fresh && wasUsed && !Object.keys(Store.heads).length && !Store.folders.length) {
        const ok = await confirmBox('O app abriu vazio', 'Não achei notas neste tablet, mas ele já tinha sido usado antes. Se você tem backup no Google Drive, conecte o Drive e toque em "Restaurar do Drive" para trazer tudo de volta.', 'Abrir o backup');
        if (ok) openSettings('drive');
      }
    } catch (e) { console.warn('storageCheck', e); }
  },
  /* voltou para o app (o Android pode ter fechado a página em segundo plano): reabre a nota em que você estava.
     Se a última tentativa de reabrir derrubou o app, não tenta de novo (evita ficar preso). */
  reopenLast() {
    let id = null, tried = null; try { id = localStorage.getItem('traco-last-note'); tried = localStorage.getItem('traco-reopen-try'); } catch (_) {}
    if (tried) { try { localStorage.removeItem('traco-reopen-try'); localStorage.removeItem('traco-last-note'); } catch (_) {} logError('A nota "' + ((Store.heads[tried] || {}).title || tried) + '" não pôde ser reaberta automaticamente', 'reabrir'); return; }
    if (!id || !Store.heads[id]) return;
    try { localStorage.setItem('traco-reopen-try', id); } catch (_) {}
    /* v2.23.1: saiu do app antes dos 8 s → a nota não derrubou nada (o Android fechar o app em segundo plano dava alarme falso "não pôde ser reaberta") */
    const off = () => { if (document.visibilityState !== 'hidden') return; try { localStorage.removeItem('traco-reopen-try'); } catch (_) {} document.removeEventListener('visibilitychange', off); };
    document.addEventListener('visibilitychange', off);
    return this.openNote(id).finally(() => setTimeout(() => { try { localStorage.removeItem('traco-reopen-try'); } catch (_) {} }, 8000));
  },
  /* v0.24.7: lembra a pasta/visão da biblioteca antes de recarregar (atualização) e volta para ela depois */
  keepPlace() { try { sessionStorage.setItem('traco-lib-place', JSON.stringify({ folder: Library.folder, view: Library.view, today: Library.today })); } catch (_) {} },
  restorePlace() {
    let p = null; try { p = JSON.parse(sessionStorage.getItem('traco-lib-place') || localStorage.getItem('traco-lib-place') || 'null'); sessionStorage.removeItem('traco-lib-place'); } catch (_) {} /* v0.29: também depois que o Android fecha o app */
    if (!p) return; Library.view = p.view && p.view !== 'recent' ? p.view : 'home';
    Library.folder = p.folder && Store.folderChain(p.folder).length ? p.folder : null; Library.today = p.today !== false && !Library.folder && Library.view === 'home';
  },
  /* v1.89: confere em silêncio se há versão nova (ao abrir e a cada 10 min) — a pílula só fica em destaque quando há */
  async peekUpdate() {
    if (!navigator.onLine || Date.now() - (this._peekT || 0) < 10 * 60000) return; this._peekT = Date.now();
    try { const r = await fetch('js/app.js?check=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const m = (await r.text()).match(/version:\s*'([^']+)'/), v = m && m[1];
      const b = $('#btnUpdate'); if (!b || !v) return; const nw = cmpVersion(v, this.version) > 0; b.classList.toggle('has-upd', nw);
      const t = b.querySelector('.txt'); if (t) t.textContent = nw ? 'Atualizar' : 'Verificar atualização'; const u = $('#updVer'); if (u) u.textContent = 'v' + (nw ? v : this.version);
    } catch (_) {}
  },
  /* procura uma versão nova no GitHub; se houver, salva a nota, atualiza e reinicia */
  async checkUpdate(btn) {
    if (!navigator.onLine) return toast('Sem internet para verificar');
    if (typeof Drive !== 'undefined' && Drive.restoring) return toast('Espere a restauração do Drive terminar para atualizar', 3500); /* v1.90.3 */
    btn && btn.classList.add('spin');
    try {
      const r = await fetch('js/app.js?check=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const m = (await r.text()).match(/version:\s*'([^']+)'/), remote = m && m[1];
      if (!remote) throw new Error('versão não encontrada');
      if (cmpVersion(remote, this.version) <= 0) { toast(`Você já está na versão mais recente (${this.version})`, 2600); return; }
      toast(`Atualizando para a versão ${remote}…`, 4000); this._updGo = true;
      if (Editor.note) { await Editor.saveNow(); await Editor.saveView(); } /* reabre na mesma nota e página (reopenLast + meta 'views') */
      /* v0.43.1: espera o service worker novo assumir ANTES de recarregar — senão a página nova abria na versão velha e recarregava de novo (piscava 2×) */
      const reg = 'serviceWorker' in navigator && (await navigator.serviceWorker.getRegistration());
      if (reg) { try { await reg.update(); const w = reg.installing || reg.waiting; if (w) await new Promise((res) => { const t = setTimeout(res, 10000); const chk = () => { if (w.state === 'activated' || w.state === 'redundant') { clearTimeout(t); res(); } }; w.addEventListener('statechange', chk); chk(); }); } catch (_) {} }
      this.keepPlace(); location.replace(location.pathname + '?atualizar=' + Date.now());
    } catch (e) { toast('Não consegui verificar: ' + e.message, 3000); }
    finally { btn && btn.classList.remove('spin'); }
  },
  applyTheme() { const t = Store.settings.theme; if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t; try { localStorage.setItem('traco-theme', t || 'auto'); } catch (_) {} if (typeof Native !== 'undefined' && Native.on && Native.bootBg) Native.bootBg(); },
  async openNote(id, focus) {
    if (typeof Tec !== 'undefined' && Tec._bg && Tec._bg.id === id) await Tec._bg.p; /* v2.28.0: o caderno está sendo refeito: espera */
    if (this._busy) return; this._busy = true;
    try {
      if (Editor.note && Editor.note.id !== id) await Editor.close(); // trocar de nota direto: fecha a anterior direito
      { const sp = $$('body > .settings-page'); if (sp.length) { this._held = (this._held || []).concat(sp); for (const x of sp) x.remove(); } } /* v2.5.2: telas abertas (aba IA, flashcards, revisão, relatório…) ficam guardadas e voltam ao fechar a nota */
      const lib = $('#library'), hold = !lib.classList.contains('hidden'); /* v2.18.5: a tela inicial fica na frente até a nota estar desenhada (antes: tela preta, folha vazia e o PDF aos pedaços) */
      if (hold) lib.classList.add('lib-hold'); else lib.classList.add('hidden'); $('#editor').classList.remove('hidden');
      await new Promise((r) => requestAnimationFrame(r));
      if (!(await Editor.open(id))) { lib.classList.remove('lib-hold'); Library.show(); return this.unhold(); }
      Nav.push('note'); QuickSwitch.touch(id); SplitView.visible(true);
      if (typeof Tec !== 'undefined') Tec.check(Editor.note); /* v1.21: reconhece caderno do TEC Concursos */
      try { if (typeof Tables !== 'undefined' && Tables.upNote(Editor.note)) { Editor.markChanged(); Editor.requestRender(); } } catch (e) { logError(e, 'tabelas antigas'); } /* v2.6: tabelas antigas → formato novo */
      try { localStorage.setItem('traco-last-note', id); } catch (_) {} // ao voltar para o app, reabre aqui
      if (focus) setTimeout(() => Editor.focusElement(focus[0], focus[1]), 60);
      if (hold) { await Editor.whenShown(2500); lib.classList.add('hidden'); }
    } catch (e) { logError(e, 'abrir nota'); toast('Erro ao abrir a nota: ' + e.message, 4000); Editor.note = null; Library.show(); this.unhold(); }
    finally { this._busy = false; $('#library').classList.remove('lib-hold'); }
  },
  unhold() { const H = this._held; this._held = null; if (!H) return; for (const x of H) document.body.append(x); try { if (typeof Cards !== 'undefined') Cards.refresh(); } catch (_) {} },
  async closeNote() {
    if (this._busy) return; this._busy = true;
    try { localStorage.removeItem('traco-last-note'); } catch (_) {}
    const nid = Editor.note && Editor.note.id, fromPlan = typeof HomeTop !== 'undefined' && HomeTop._fromPlan; if (typeof HomeTop !== 'undefined') HomeTop._fromPlan = false;
    try { await Editor.close(); } catch (e) { logError(e, 'fechar nota'); }
    finally { this._busy = false;
      if (fromPlan && nid && Store.heads[nid]) { const sb = subjectOfNote(nid), fid = sb && !'_~?'.includes(sb.key[0]) && Store.folders.some((f) => f.id === sb.key) ? sb.key : Store.heads[nid].folderId; if (fid) { Library._ft = Library.today ? fid : null; Library.today = false; Library.folder = fid; Library.view = 'home'; Library.query = ''; const ls = $('#libSearch'); if (ls) ls.value = ''; } } /* v1.84: nota aberta pelo plano da tela inicial → volta na pasta da matéria */
      Library.show(); if (typeof Tec !== 'undefined') Tec.bankBar(null); /* v1.26 */ this.unhold(); }
  },
  wire() {
    on(['btnNewNote2'], async () => { const n = await newNoteDialog(Library.folder); if (n) this.openNote(n.id); });
    on(['btnSettings'], () => openSettings());
    on(['btnLibTimer'], (e) => StudyTimer.st && StudyTimer.open(e.currentTarget)); /* v2.29: cronômetro parado = só o relógio no topo; abas em Today.wire */
    /* v0.38.1: botões "Recentes" e "Estudo" saíram da barra lateral (Notas recentes + cartão Estudo de hoje) */
    on(['btnEdSettings'], (e) => NoteMenu.open(e.currentTarget));
    on(['btnUpdate'], (e) => this.checkUpdate(e.currentTarget));
    $('#libSearch').addEventListener('input', (e) => { Library.query = e.target.value; Library.render(); });
    on(['libSync'], (e) => Drive.pillMenu(e.currentTarget, null));
    on(['edSync'], (e) => Drive.pillMenu(e.currentTarget, Editor.note && Editor.note.id));
    on(['btnFab'], (e) => Library.fabMenu(e.currentTarget));
    on(['btnSort'], (e) => {
      const S = Store.settings, so = S.libSort || { by: 'name', dir: 1 };
      const set = (by, dir) => { S.libSort = { by, dir }; Store.saveSettings(); Library.render(); };
      menu(e.currentTarget, [
        { label: (so.by === 'name' ? '✓ ' : '') + 'Nome', icon: 'text', run: () => set('name', so.by === 'name' ? -so.dir : 1) },
        { label: (so.by === 'date' ? '✓ ' : '') + 'Data de modificação', icon: 'clock', run: () => set('date', so.by === 'date' ? -so.dir : 1) },
      ]);
    });
    on(['btnView'], () => { const S = Store.settings; S.libView = S.libView === 'list' ? 'grid' : 'list'; Store.saveSettings(); Library.render(); });
    on(['btnSelect'], () => { Library.selecting = !Library.selecting; Library.selected.clear(); Library.render(); });
    on(['btnSide', 'btnSide2'], () => { const S = Store.settings; S.sideClosed = !S.sideClosed; Store.saveSettings(); Library.render(); });
    $$('.side-item[data-view]').forEach((b) => (b.onclick = () => { Library.view = b.dataset.view; Library.folder = null; Library.query = ''; $('#libSearch').value = ''; Library.render(); if (innerWidth < 800) { Store.settings.sideClosed = true; Library.render(); } }));
    on(['btnBack'], () => this.closeNote());
    on(['btnPages'], () => pagesPanel());
    on(['btnAddPage'], () => { if (Editor.note.mode === 'infinite') return toast('Notas em tela infinita não têm páginas'); Editor.addPage(Editor.currentPageIndex()); toast('Página adicionada', 1200); });
    on(['btnExport'], () => ExportPanel.open(Editor.note));
    on(['btnSearch'], (e) => noteSearchPop(e.currentTarget));
        on(['btnBookmark'], () => Editor.toggleBookmark());
    on(['btnOutline'], (e) => Outline.open(e.currentTarget));
    on(['btnQuick'], (e) => QuickSwitch.open(e.currentTarget));
    on(['btnSplit'], (e) => (SplitView.note ? SplitView.close() : QuickSwitch.open(e.currentTarget, 'split')));
    on(['btnRead'], () => Editor.setReadOnly(!Editor.readOnly));
    $('#noteTitle').addEventListener('change', () => Editor.markChanged());
    on(['hudZoom'], (e) => menu(e.currentTarget, [
      { label: 'Ajustar à largura', icon: 'fit', run: () => Editor.fitWidth() },
      { label: 'Página inteira', icon: 'pages', run: () => Editor.fitPage() },
      '-',
      ...ZOOM_STEPS.filter((z) => { const [a, b] = Editor.zoomLimits(); return z >= a - 1e-6 && z <= b + 1e-6; }).map((z) => ({ label: (Math.abs(Editor.cam.z - z) < 0.005 ? '✓ ' : '') + Math.round(z * 100) + '%', icon: 'search', run: () => Editor.zoomTo(z) })),
    ]));
    on(['hudPage'], (e) => GoPage.open(e.currentTarget)); /* v0.48: ir para página rápido (o painel de páginas fica em "Todas as páginas…") */
    window.addEventListener('pagehide', () => { if (Editor.note) Editor.saveNow(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Editor.note) Editor.saveNow(); });
  },
};
/* v2.12.1: abriu com um arquivo faltando/quebrado (ex.: atualizou no meio da publicação do site → "Plugins is not defined"): apaga a
   cópia offline dos arquivos do app (só os caches 'traco-v…'; PDFs recentes, recebidos e fontes ficam) e busca tudo de novo — 1 vez
   sozinho; se repetir, mostra o erro com o botão "Buscar de novo" */
App.refetch = async () => { try { for (const k of await caches.keys()) if (/^traco-v/.test(k)) await caches.delete(k); } catch (e) { /* sem cache */ } location.replace(location.pathname + '?r=' + Date.now()); };
App.init().catch((e) => {
  console.error(e); let auto = false; try { auto = e instanceof ReferenceError && !sessionStorage.getItem('traco-refetch'); if (auto) sessionStorage.setItem('traco-refetch', '1'); } catch (er) { /* sem sessionStorage */ }
  if (auto) { location.replace(location.pathname + '?r=' + Date.now()); return; } /* 1ª vez: só recarrega (o sw da v2.12.2 usa a cópia guardada se o servidor falhar) */
  document.body.innerHTML = '<div style="padding:20px;font:16px system-ui;color:#ddd"><p>Erro ao iniciar: ' + String(e && e.message || e).replace(/</g, '&lt;') + '</p><p style="opacity:.8">Suas notas continuam guardadas no aparelho. Se o app foi atualizado agora, um arquivo pode ter chegado incompleto.</p><button id="bootRetry" style="margin-top:8px;padding:10px 18px;border-radius:999px;border:0;background:#1c6b80;color:#fff;font-size:16px">Buscar os arquivos de novo</button></div>';
  const b = document.getElementById('bootRetry'); if (b) b.onclick = () => { try { sessionStorage.removeItem('traco-refetch'); } catch (er) { /* */ } App.refetch(); };
});
setTimeout(() => { try { sessionStorage.removeItem('traco-refetch'); } catch (e) { /* */ } }, 15000); /* abriu bem: libera nova tentativa automática numa próxima falha */
