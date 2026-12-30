'use strict';
/* ===== v2.34.0 — folhas da nota (protótipo U) =====
   Pane = folha que entra pela esquerda ou pela direita por cima da nota (a nota continua à vista; tocar fora fecha).
   • NavPane  : Páginas, Sumário e Busca na folha da esquerda. Segurar uma página seleciona (Duplicar, Mover, Exportar, Apagar).
                O gerenciador em tela cheia (PageManager: arrastar para mudar a ordem, inserir PDF) fica no ⋮.
   • NoteMenu : menu da nota na folha da direita, com o zoom em controle deslizante.
   • ExportPanel.view: Exportar na mesma folha (também aberto pelas Pastas). O que gera o arquivo está em notemenu.js. */
const Pane = {
  cur: null,
  open(side, name, { onClose, w } = {}) {
    this.close(true); closePop();
    const sheet = el('section', { class: `np-sheet np-${side}`, 'aria-label': name }), root = el('div', { class: 'np' }, el('div', { class: 'np-veil', onpointerdown: (e) => { e.preventDefault(); this.close(); } }), sheet);
    if (w) sheet.style.width = w + 'px'; document.body.append(root); this.cur = { root, sheet, side, onClose }; this.swipe(this.cur); return sheet;
  },
  /* v2.72.0: para a folha onde ela está (abrindo, voltando ou no dedo) e diz onde: fechar no meio da abertura sumia num quadro só */
  freeze(s) { const c = getComputedStyle(s), t = c.transform, o = c.opacity; s.style.transition = s.style.animation = 'none'; s.style.transform = t; s.style.opacity = o; void s.offsetWidth; return t === 'none' ? 0 : new DOMMatrix(t).m41; },
  /* v2.72.0: arrastar a folha para o lado de onde veio fecha (soltar antes de ~90 px volta). Segurar primeiro continua sendo do conteúdo (escolher
     página, excluir nota); na vertical, a rolagem é do navegador (touch-action: pan-y no CSS) */
  swipe(c) {
    const s = c.sheet, d = c.side === 'l' ? -1 : 1; let g = null;
    s.addEventListener('pointerdown', (e) => { if (g && g.on) return; g = e.button > 0 || e.target.closest('input,textarea,[role=slider],.toc-hd') ? null : { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    s.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id || this.cur !== c) return; const dx = (e.clientX - g.x) * d, dy = Math.abs(e.clientY - g.y);
      if (!g.on) {
        if (Math.max(Math.abs(dx), dy) < 10) return; if (dx < 10 || dx < dy * 1.3 || e.timeStamp - g.t > 350) { g = null; return; }
        g.on = 1; g.z = uiScale() || 1; g.b = this.freeze(s) * d; g.h = [[g.b - dx / g.z, g.t]]; g.x = e.clientX; try { s.setPointerCapture(g.id); } catch (_) { /* sem captura */ } s.style.opacity = ''; s.classList.add('drag');
      }
      g.p = Math.max(0, g.b + ((e.clientX - g.x) * d) / g.z); s.style.transform = `translateX(${g.p * d}px)`; g.h.push([g.p, e.timeStamp]); if (g.h.length > 5) g.h.shift();
    });
    const up = (e) => {
      if (!g || e.pointerId !== g.id) return; const q = g; g = null; if (!q.on) return; s.classList.remove('drag'); if (this.cur !== c) return;
      const a = q.h[0], n = q.h[q.h.length - 1], v = e.timeStamp - n[1] > 120 ? 0 : (n[0] - a[0]) / Math.max(1, n[1] - a[1]); /* px/ms; parou antes de soltar = 0 */
      if (e.type === 'pointerup' && v > -0.1 && (q.p > 90 || (v > 0.35 && q.p > 20))) return this.close(false, (s.offsetWidth + 24) * d);
      s.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; s.style.transform = 'none';
    };
    s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
  },
  close(now, to) {
    const c = this.cur; if (!c) return false; this.cur = null; const a = document.activeElement; if (a && c.sheet.contains(a)) a.blur();
    if (c.onClose) c.onClose(); if (now) c.root.remove(); else { const st = c.sheet.style; this.freeze(c.sheet); c.root.classList.add('out'); st.transition = st.opacity = ''; st.transform = to ? `translateX(${to}px)` : ''; setTimeout(() => c.root.remove(), 230); } return true;
  },
  /* "voltar" do Android: primeiro desfaz o que está aberto dentro da folha */
  back() { const c = this.cur; if (!c) return false; if (c.back && c.back()) return true; return this.close(); },
  btn(ic, title, fn, cls = '') { return el('button', { class: 'np-ib td-p ' + cls, title, 'aria-label': title, onclick: fn }, iconEl(ic)); },
  act(ic, name, fn, on) { return el('button', { class: 'np-act td-p' + (on ? ' on' : ''), onclick: fn }, iconEl(ic), el('span', {}, name)); },
  /* controle deslizante grande: arrasta em qualquer ponto da faixa; f vai de 0 a 1 */
  track(label, f0, on, end) {
    const fill = el('i'), knob = el('b'), t = el('div', { class: 'np-tr', role: 'slider', 'aria-label': label }, el('span', {}, fill, knob));
    t.set = (f) => { f = clamp(f, 0, 1); fill.style.width = knob.style.left = f * 100 + '%'; t.setAttribute('aria-valuenow', Math.round(f * 100)); };
    let id = null; const mv = (e) => { const r = t.getBoundingClientRect(), p = 14 * (r.width / (t.offsetWidth || r.width)); on(clamp((e.clientX - r.left - p) / Math.max(1, r.width - 2 * p), 0, 1)); };
    t.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { t.setPointerCapture(id); } catch (_) { /* sem captura */ } t.classList.add('on'); mv(e); });
    t.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); });
    const up = (e) => { if (e.pointerId !== id) return; id = null; t.classList.remove('on'); if (end) end(); }; t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
    t.set(f0); return t;
  },
};

/* ===================== Páginas, Sumário, Busca ===================== */
const NavPane = {
  TABS: [['p', 'Páginas'], ['s', 'Sumário'], ['b', 'Busca']], tab: 'p', q: '', qn: null,
  open(tab = 'p') {
    const n = Editor.note; if (!n) return; if (n.mode === 'infinite') tab = 'b'; Editor.commitText();
    if (this.qn !== n.id) { this.qn = n.id; this.q = ''; } this.n = n; this.sel = null; this.mv = false; this.hit = null;
    this.box = Pane.open('l', 'Páginas, sumário e busca', { onClose: () => this.done() }); Pane.cur.back = () => { if (!this.sel) return false; this.pick(null); return true; };
    this.tab = tab; this._hot = performance.now() + 320; this.render();
  },
  done() { this.stop(); this.box = null; this._tok = null; if (Editor.paneL) { Editor.paneL = 0; if (Editor.note) { Editor.clampCam(); Editor.requestRender(); } } },
  stop() { if (this.ptok) this.ptok.stop = true; this.ptok = null; clearTimeout(this.pT); },
  live() { return this.box && this.box.isConnected && Editor.note === this.n; },
  render() {
    if (!this.live()) return; this.stop(); this.box.innerHTML = '';
    this.top = el('div', { class: 'np-top' }); this.box.append(this.top); this.head();
    if (this.tab === 'p') this.pages(); else if (this.tab === 's') this.toc(); else this.search();
  },
  /* topo: as três abas; escolhendo páginas, quantas são, "Todas" e o x que sai da escolha */
  head() {
    const n = this.n, inf = n.mode === 'infinite', s = this.sel; this.top.innerHTML = ''; this.top.classList.toggle('pk', !!s);
    if (s) { const k = s.size, all = k === n.pages.length; this.top.append(el('b', { class: 'np-cnt', 'aria-live': 'polite' }, !k ? 'Toque nas páginas' : k === 1 ? '1 página' : k + ' páginas'), el('span', { class: 'td-sp' }), el('button', { class: 'np-goto td-p', onclick: () => this.pick(all ? new Set() : new Set(n.pages.map((p) => p.id))) }, all ? 'Nenhuma' : 'Todas'), Pane.btn('x', 'Sair da seleção', () => this.pick(null))); return; }
    const tabs = (inf ? this.TABS.slice(2) : this.TABS).map(([k, t]) => el('button', { class: 'np-tab', 'data-k': k, 'aria-current': this.tab === k ? 'page' : 'false', onclick: () => { if (this.tab === k) return; this.sel = null; this.mv = false; this.tab = k; this.render(); } }, t));
    this.top.append(...[...tabs, el('span', { class: 'td-sp' }), this.tab === 'b' ? null : Pane.btn('more', 'Mais opções', (e) => this.more(e.currentTarget)), Pane.btn('x', 'Fechar', () => Pane.close())].filter(Boolean));
  },
  /* vai até um trecho; se ele cairia embaixo da folha, a página chega para o lado até a folha fechar */
  goRect(i, rects, keep) {
    Editor.paneL = 0; if (!rects || !rects.length) { Editor.goToPage(i); return this.now(); }
    Editor.flashRects(i, rects, true, keep ? 'keep' : false);
    const st = Editor.stage.getBoundingClientRect(), R = this.box.getBoundingClientRect().right + 20 - st.left, o = Editor.layout[i], z = Editor.cam.z, r = rects[0];
    if (o && this.n.mode !== 'infinite' && (o.x + r.x - Editor.cam.x) * z < R) { Editor.paneL = R; Editor.cam.x = o.x + r.x - (R + 16) / z; Editor.clampCam(); Editor.requestRender(); }
    this.now();
  },
  /* marca de novo a página/linha em que a nota está */
  now() {
    if (!this.live()) return; const c = Editor.currentPageIndex();
    if (this.tab === 'p') this.box.querySelectorAll('.np-pg').forEach((x) => x.classList.toggle('cur', +x.dataset.i === c));
    else if (this.tab === 's') { let last = null; const L = [...this.box.querySelectorAll('.np-row[data-main]')]; for (const x of L) { x.classList.remove('cur'); if (+x.dataset.pi <= c) last = x; } if (last) last.classList.add('cur'); }
  },
  more(a) {
    const n = this.n, close = () => Pane.close(true);
    if (this.tab === 's') return menu(a, [
      { label: 'Gerenciar sumário', icon: 'listEdit', run: () => { close(); Outline.manage(n); } },
      { label: 'Ligar um atalho rápido a um nível', icon: 'tune', run: () => Outline.qkPop(a, n, () => this.render()) },
      n.tocMan ? { label: 'Voltar à ordem das páginas', icon: 'refresh', run: () => { delete n.tocMan; Editor.markChanged(); this.render(); } } : null,
    ].filter(Boolean));
    menu(a, [
      { label: 'Ver em tela cheia e mudar a ordem', icon: 'pages', run: () => { close(); PageManager.open(); } },
      { label: 'Inserir PDF no fim', icon: 'file', run: async () => { await PageManager.insertPdf(); Editor.afterPagesChanged(); this.render(); } },
      { label: 'Inserir imagem como página', icon: 'imgPage', run: async () => { if (await ImgPage.insert()) { Editor.afterPagesChanged(); this.render(); } } },
      { label: 'Folha e modelo', icon: 'pageTpl', run: () => { close(); templateModal(); } },
    ].filter(Boolean));
  },

  /* ---------- Páginas ---------- */
  pages() {
    const n = this.n, cur = Editor.currentPageIndex(), grid = el('div', { class: 'np-grid np-sc' }), tok = (this._tok = {}), queue = []; let busy = false;
    /* miniaturas aos poucos: as do cache na hora, as outras só quando chegam perto da tela */
    const pump = async () => { if (busy) return; busy = true; const w = this._hot - performance.now(); if (w > 0) await new Promise((r) => setTimeout(r, w)); /* desenhar miniaturas só depois de a folha entrar */ while (queue.length && this._tok === tok) { const [p, im] = queue.shift(); try { const u = await pageThumb(n, p); if (this._tok === tok) im.src = u; } catch (_) { /* fica em branco */ } await new Promise((r) => setTimeout(r, 0)); } busy = false; };
    const io = new IntersectionObserver((es) => { for (const en of es) if (en.isIntersecting) { io.unobserve(en.target); queue.unshift(en.target._q); } pump(); }, { root: grid, rootMargin: '300px 0px' });
    const row = el('div', { class: 'np-r2' }, el('button', { class: 'np-goto td-p', onclick: () => this.pick(new Set()) }, 'Selecionar')); this.box.append(row);
    if (n.pages.length > 12) { const g = el('button', { class: 'np-goto td-p', onclick: () => GoPage.open(g, () => { this.now(); const c = grid.querySelector('.cur'); if (c) c.scrollIntoView({ block: 'center' }); }) }, `Ir para a página… (1 a ${n.pages.length})`); row.prepend(g); }
    n.pages.forEach((p, i) => {
      const img = el('img', { alt: '', draggable: 'false' }), b = el('button', { class: 'np-pg' + (i === cur ? ' cur' : ''), 'data-i': i, 'data-id': p.id, 'aria-label': `Página ${i + 1}` }, el('span', { class: 'np-th', style: { aspectRatio: String(clamp(p.w / p.h, 0.6, 1.4)) } }, img, p.bookmark ? el('i', { class: 'np-bm' }) : null, el('i', { class: 'np-ck' }, iconEl('check'))), el('small', {}, String(i + 1)));
      let t = 0, held = false; const off = () => { clearTimeout(t); t = 0; }, hold = () => { off(); held = true; if (navigator.vibrate) navigator.vibrate(12); const s = new Set(this.sel || []); s.add(p.id); this.pick(s); };
      b.addEventListener('pointerdown', () => { off(); held = false; if (!this.mv) t = setTimeout(hold, 380); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, off); b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (t) hold(); }); /* v2.37.2: o toque longo do Android (~400 ms) chega como contextmenu: vale como segurar (antes cancelava a espera de 420 ms) */
      b.addEventListener('click', () => { if (held) { held = false; return; } this.tap(p, i); });
      grid.append(b); const c = PageThumbs.get(p.id); if (c && c.sig === pageSig(p, n)) img.src = c.url; else { b._q = [p, img]; io.observe(b); }
    });
    grid.append(el('button', { class: 'np-new td-p', onclick: () => { const i = Editor.currentPageIndex(); Editor.addPage(i); this.render(); Today.snack(`Página nova depois da ${i + 1}`, () => { Editor.undo(); this.render(); }); } }, iconEl('plus'), 'Nova página'));
    this.grid = grid; this.bar = el('div', { class: 'np-bar' }); this.box.append(grid, this.bar); this.pick(this.sel); const c = grid.children[cur]; if (c) grid.scrollTop = Math.max(0, c.offsetTop - 160);
  },
  /* s = páginas escolhidas (vazio = escolhendo, nenhuma ainda); null = sai da escolha */
  pick(s) {
    const n = this.n; this.sel = s || null; if (!s || !s.size) this.mv = false; if (!this.grid || this.tab !== 'p') return; this.head();
    this.grid.classList.toggle('picking', !!s); this.grid.classList.toggle('moving', this.mv); this.grid.querySelectorAll('.np-pg').forEach((x) => x.classList.toggle('sel', !!s && s.has(x.dataset.id)));
    this.bar.classList.toggle('on', !!s && s.size > 0); this.bar.classList.toggle('mv', this.mv); if (!s || !s.size) return; const k = s.size, ids = () => n.pages.filter((p) => s.has(p.id)); this.bar.innerHTML = '';
    const after = (msg) => { this.sel = null; Editor.afterPagesChanged(); this.render(); Today.snack(msg, () => { Editor.undo(); this.render(); }); };
    if (this.mv) { this.bar.append(el('b', {}, 'Toque na página que fica antes'), Pane.act('up', 'No início', () => this.moveTo(null, after)), Pane.act('x', 'Cancelar', () => { this.mv = false; this.pick(this.sel); })); return; }
    const L = ids(), mk = L.every((p) => p.bookmark);
    this.bar.append(...[Pane.act('copy', 'Duplicar', () => { Editor.recPages(() => { for (const p of ids()) { const c = clone(p); c.id = uid(); c.elements.forEach((e) => (e.id = uid())); n.pages.splice(n.pages.indexOf(p) + 1, 0, c); } }); after(k === 1 ? 'Página duplicada' : `${k} páginas duplicadas`); }),
      k < n.pages.length ? Pane.act('move', 'Mover', () => { this.mv = true; this.pick(this.sel); }) : null,
      Pane.act('bookmark', mk ? 'Desmarcar' : 'Marcar', () => { L.forEach((p) => (p.bookmark = !mk)); Editor.markChanged(); Editor.updateHud(); this.sel = null; this.render(); }),
      Pane.act('external', 'Exportar', () => { const L = new Set(n.pages.map((p, i) => (s.has(p.id) ? i : -1)).filter((i) => i >= 0)); ExportPanel.open(n, { sel: L }); }),
      Pane.act('trash', 'Apagar', () => { if (k >= n.pages.length) return toast('A nota precisa de pelo menos uma página'); Editor.sel = null; Editor.recPages(() => { n.pages = n.pages.filter((p) => !s.has(p.id)); }); after(k === 1 ? 'Página apagada' : `${k} páginas apagadas`); })].filter(Boolean));
  },
  moveTo(p, after) { const n = this.n, L = n.pages.filter((x) => this.sel.has(x.id)), k = L.length; Editor.recPages(() => { const rest = n.pages.filter((x) => !this.sel.has(x.id)); rest.splice(p ? rest.indexOf(p) + 1 : 0, 0, ...L); n.pages = rest; }); this.mv = false; after(k === 1 ? 'Página movida' : `${k} páginas movidas`); },
  tap(p, i) {
    if (this.mv) { if (this.sel.has(p.id)) return; return this.moveTo(p, (msg) => { this.sel = null; Editor.afterPagesChanged(); this.render(); Today.snack(msg, () => { Editor.undo(); this.render(); }); }); }
    if (!this.sel) { Editor.paneL = 0; Editor.goToPage(i); return this.now(); }
    const s = new Set(this.sel); s.has(p.id) ? s.delete(p.id) : s.add(p.id); this.pick(s);
  },

  /* ---------- Sumário: o seu, as páginas marcadas, o índice do PDF e os títulos achados sozinhos ---------- */
  row(t, pi, lv, go, o = {}) {
    const b = el('div', { class: 'np-row' + (lv ? '' : ' l0') + (pi < 0 ? ' off' : ''), role: 'button', tabindex: '0', style: { paddingLeft: 14 + Math.min(lv, 5) * 22 + 'px' }, onclick: () => pi >= 0 && go() }, o.pre || null, el('span', { class: 'np-t' }, t), o.post || null, el('span', { class: 'np-n' }, pi >= 0 ? String(pi + 1) : ''));
    b.dataset.pi = pi < 0 ? 1e9 : pi; if (o.main) b.dataset.main = 1; return b;
  },
  crop(pi, rect) { const im = el('img', { class: 'ol-crop', alt: '' }); AutoToc.crop(this.n, { pi, rect }).then((u) => u && (im.src = u)); return im; },
  hold(b, fn) { let t = 0; b.addEventListener('pointerdown', () => { clearTimeout(t); t = setTimeout(() => { b._held = true; fn(); }, 450); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => clearTimeout(t)); b.addEventListener('click', (e) => { if (b._held) { b._held = false; e.stopImmediatePropagation(); } }, true); },
  toc() {
    const n = this.n, box = el('div', { class: 'np-list np-sc' }), sec = (t) => el('h2', {}, t); this.box.append(box);
    Outline.syncQk(n); try { Outline.syncTitles(n); } catch (e) { console.warn('títulos', e); }
    const L = Outline.items(n), fold = new Set(n.tocFold || []); let hide = 99, some = false;
    L.forEach((x, i) => {
      if (x.lv > hide) return; hide = 99; some = true; const kids = L[i + 1] && L[i + 1].lv > x.lv, shut = kids && fold.has(x.id), rc = { x: x.r[0], y: x.r[1], w: x.r[2], h: x.r[3] }; if (shut) hide = x.lv;
      const tw = kids ? el('button', { class: 'np-fold' + (shut ? '' : ' open'), title: shut ? 'Abrir' : 'Recolher', onclick: (e) => { e.stopPropagation(); shut ? fold.delete(x.id) : fold.add(x.id); n.tocFold = [...fold]; Editor.markChanged(); const y = box.scrollTop; this.render(); const b2 = this.box.querySelector('.np-list'); if (b2) b2.scrollTop = y; } }, iconEl('chevRight')) : null;
      const b = this.row(x.t || this.crop(x.pi, rc), x.pi, x.lv - 1, () => this.goRect(x.pi, [{ x: rc.x - 4, y: rc.y - 4, w: rc.w + 8, h: rc.h + 8 }]), { post: tw, main: 1 }); this.hold(b, () => Outline.editPop(n, x.id, b, () => this.render())); box.append(b);
    });
    const mk = n.pages.map((p, i) => [p, i]).filter(([p]) => p.bookmark);
    if (mk.length) { box.append(sec('Marcadas')); for (const [p, i] of mk) { const b = this.row(p.bmName || `Página ${i + 1}`, i, 0, () => { Editor.paneL = 0; Editor.goToPage(i); this.now(); }, { pre: iconEl('bookmark') }); b.classList.add('mk'); this.hold(b, () => this.mark(p, i, b)); box.append(b); } }
    const pdfBox = el('div', {}), autoBox = el('div', {}); box.append(pdfBox, autoBox);
    const none = () => { if (!box.querySelector('.np-row')) box.append(el('p', { class: 'np-p' }, 'Ainda sem sumário. Selecione um título com o laço e toque em "Sumário", ou escreva com T1 e T2 da barra de baixo.')); };
    setTimeout(async () => { /* a folha abre na hora; estes entram logo depois */
      let au = { items: [] }; try { if (typeof AutoToc !== 'undefined') au = AutoToc.compute(n); } catch (e) { logError(e, 'tópicos'); }
      if (!box.isConnected) return; if (au.items.length) { autoBox.append(sec('Títulos encontrados')); for (const it of au.items.slice(0, 300)) autoBox.append(this.row(it.text || this.crop(it.pi, it.rect), it.pi, it.level, () => this.goRect(it.pi, [it.rect]), { main: !some })); }
      this.now(); if (n.pages.some((p) => p.pdf)) { const w = el('p', { class: 'np-p' }, 'Lendo o índice do PDF…'); pdfBox.append(w); let R = []; try { R = await Outline.pdfRows(n); } catch (e) { logError(e, 'sumário'); } w.remove(); if (!box.isConnected) return;
        if (R.length) { pdfBox.append(sec('Índice do PDF')); for (const [t, lv, pi] of R) pdfBox.append(this.row(t, pi, lv, () => { Editor.paneL = 0; Editor.goToPage(pi); this.now(); }, { main: !some })); } }
      this.now(); none(); const c = box.querySelector('.np-row.cur'); if (c && c.offsetTop > box.clientHeight) c.scrollIntoView({ block: 'center' });
    }, 30);
    this.now();
  },
  mark(p, i, a) {
    menu(a, [{ label: 'Dar um nome', icon: 'pen', run: async () => { const t = await askText('Nome do marcador', p.bmName || '', `Página ${i + 1}`); if (t !== undefined && t !== false) { p.bmName = t; Editor.markChanged(); this.render(); } } },
      { label: 'Tirar o marcador', icon: 'x', run: () => { const nm = p.bmName; p.bookmark = false; delete p.bmName; Editor.markChanged(); Editor.updateHud(); this.render(); Today.snack('Marcador tirado', () => { p.bookmark = true; if (nm) p.bmName = nm; Editor.markChanged(); Editor.updateHud(); this.render(); }); } }]);
  },

  /* ---------- Busca: escrita à mão, textos e PDF ---------- */
  search() {
    const n = this.n, inf = n.mode === 'infinite', inp = el('input', { class: 'np-in', type: 'search', value: this.q, placeholder: 'Buscar nesta nota', 'aria-label': 'Buscar nesta nota', enterkeyhint: 'search' }), info = el('p', { class: 'np-p' }), list = el('div', {}), pdf = el('div', {});
    const hl = (t, q) => { const i = norm(t).indexOf(norm(q)); return i < 0 ? [t] : [t.slice(0, i), el('b', {}, t.slice(i, i + q.length)), t.slice(i + q.length)]; };
    const put = (host, t, q, i, rects, extra) => { const b = el('button', { class: 'np-res', onclick: () => { inp.blur(); this.box.querySelectorAll('.np-res.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); this.goRect(i, rects, true); } }, el('span', {}, ...hl(snippet(t, q), q)), el('small', {}, (inf ? 'nesta nota' : `página ${i + 1}`) + (extra || ''))); host.append(b); };
    /* posição aproximada da palavra dentro da linha escrita (proporcional às letras) */
    const lineRects = (L, q) => { const t = norm(L.t), qq = norm(q), out = []; let k = t.indexOf(qq); while (k >= 0 && out.length < 6) { const a = k / Math.max(1, t.length), b = (k + qq.length) / Math.max(1, t.length); out.push({ x: L.x + L.w * a - 4, y: L.y - 3, w: Math.max(14, L.w * (b - a) + 8), h: L.h + 6 }); k = t.indexOf(qq, k + 1); } return out; };
    let k = 0, kp = 0, reading = ''; const hasPdf = n.pages.some((p) => p.pdf), say = (q) => { const t = k + kp; info.textContent = !q ? (hasPdf ? 'Procura no que você escreveu, nos textos e no PDF' : 'Procura no que você escreveu à mão e nos textos') : reading ? `${t ? t + (t === 1 ? ' trecho' : ' trechos') + ' até agora. ' : ''}${reading}` : t ? `${t === 1 ? '1 trecho' : t + ' trechos'} nesta nota` : OCR.enabled() ? 'Nada encontrado. A escrita é lida alguns segundos depois que você para de escrever.' : 'Nada encontrado. A leitura da escrita à mão está desligada nas configurações.'; };
    const run = () => {
      this.stop(); this.q = inp.value; const q = inp.value.trim(); list.innerHTML = pdf.innerHTML = ''; k = kp = 0; reading = ''; if (!q) { Editor.flashRects(null); return say(''); } const all = [];
      n.pages.forEach((p, i) => p.elements.forEach((e) => { if (e.type !== 'text' || k > 80 || !norm(e.text).includes(norm(q))) return; k++; const r = elBBox(e), rc = { x: r.x - 4, y: r.y - 4, w: r.w + 8, h: r.h + 8 }; all.push([i, rc]); put(list, e.text, q, i, [rc]); }));
      n.pages.forEach((p, i) => { const O = p.ocr; if (!O || !O.text || k > 80) return; const has = (t) => norm(t).includes(norm(q)), L = (O.lines || []).filter((x) => has(x.t) || (x.a || []).some(has)); /* as outras leituras também valem */
        if (!L.length) { if (has(O.text)) { k++; put(list, O.text, q, i, null); } return; }
        for (const x of L) { if (k++ > 80) break; const t = has(x.t) ? x.t : (x.a || []).find(has) || x.t, rs = lineRects({ ...x, t }, q); rs.forEach((r) => all.push([i, r])); put(list, t, q, i, rs); } });
      if (all.length) Editor.flashRects(all, null, false, true); say(q);
      if (hasPdf && q.length > 1) { reading = 'Procurando no PDF…'; say(q); this.pT = setTimeout(() => { const t = (this.ptok = { stop: false });
        PdfFind.search(n, q, (i, hits) => { if (t.stop) return; const rs = hits.map((h) => h.rect); for (const h of hits) { if (kp++ >= 200) return; put(pdf, h.line, q, i, [h.rect, ...rs.filter((r) => r !== h.rect)], ', no PDF'); } }, (d, tot) => { if (t.stop) return; reading = d < tot ? `Lendo o PDF: ${d} de ${tot} páginas` : ''; say(q); }, t).then(() => { if (!t.stop) { reading = ''; say(q); } }).catch((e) => { logError(e, 'busca no PDF'); reading = 'Não consegui ler o texto do PDF.'; say(q); }); }, 300); }
    };
    inp.addEventListener('input', run); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = list.firstChild || pdf.firstChild; if (b) b.click(); } });
    this.box.append(inp, info, el('div', { class: 'np-list np-sc' }, list, pdf)); if (this.q) run(); else { say(''); setTimeout(() => inp.isConnected && inp.focus(), 260); }
  },
};
function pagesPanel() { if (Editor.note && Editor.note.mode === 'infinite') return templateModal(); NavPane.open('p'); }

/* ===================== menu da nota (folha da direita) ===================== */
const NoteMenu = {
  open() {
    const n = Editor.note; if (!n) return; Editor.commitText(); const s = Pane.open('r', 'Opções da nota'); this.box = s; this.render();
  },
  render() {
    const n = Editor.note, s = this.box; if (!n || !s || !s.isConnected) return; s.innerHTML = ''; const inf = n.mode === 'infinite', folder = n.folderId ? (Store.folders.find((f) => f.id === n.folderId) || {}).name : '', anchor = $('#btnEdSettings');
    const go = (fn) => () => { Pane.close(true); setTimeout(fn, 0); }, pg = n.pages[Editor.currentPageIndex()] || {}, P = n.pages.length;
    const row = (ic, name, fn, val, cls = '') => el('button', { class: 'np-mi ' + cls, onclick: fn }, iconEl(ic), el('span', {}, name), val ? el('small', {}, val) : null);
    /* zoom: escala logarítmica entre os limites da pinça */
    const [a, b] = Editor.zoomLimits(), la = Math.log(a), lb = Math.log(b), zt = el('span', {}, ''), frac = () => (Math.log(clamp(Editor.cam.z, a, b)) - la) / (lb - la); let raf = 0, want = 0;
    const show = () => { zt.textContent = Math.round(Editor.cam.z * 100) + '%'; tr.set(frac()); }, set = (z) => { want = clamp(z, a, b); if (!raf) raf = requestAnimationFrame(() => { raf = 0; Editor.zoomTo(want); show(); }); };
    const tr = Pane.track('Zoom', frac(), (f) => { const z = Math.exp(la + f * (lb - la)), st = z < 2 ? 0.05 : z < 5 ? 0.1 : 0.5; set(Math.round(z / st) * st); }), step = (d) => { const z = Editor.cam.z, st = z + d * 0.01 < 2 ? 0.1 : z < 5 ? 0.25 : 1; set((d > 0 ? Math.floor(z / st + 1.001) : Math.ceil(z / st - 1.001)) * st); }; show();
    const T = n.tec, built = T && T.built && !n.bank, tpl = pg.template || n.template || {}, srcs = built ? T.srcs || [] : [], cards = !T && typeof Cards !== 'undefined';
    const rows = [
      cards ? row('sparkle', 'Gerar flashcards', go(() => AIHub.ask('fc', [n.id]))) : null,
      row('pageTpl', 'Folha e modelo', go(() => templateModal()), pg.pdf ? 'PDF' : [(TPL_TYPES.find((x) => x[0] === tpl.type) || [])[1], Sheet.can(n) ? Sheet.label(pg.w, pg.h) : ''].filter(Boolean).join(', ')),
      row('eye', 'Modo leitura', () => { Pane.close(); Editor.setReadOnly(!Editor.readOnly); }, Editor.readOnly ? 'Ligado' : ''),
      inf ? row('home', 'Voltar ao centro', () => { Pane.close(); Editor.goHome(); }) : null,
      T ? row('checklist', 'Questões do caderno', go(() => TecUI.open()), `${Object.keys(T.ans).length} de ${Object.keys(T.q).length}`) : null,
      built && srcs.length > 1 ? row('fileMinus', 'Remover PDF adicionado', go(() => Tec.removePdfFlow(n))) : null,
      built && Object.keys(T.q || {}).length > 1 ? row('filterX', 'Remover questões por assunto', go(() => Tec.removeAssFlow(n))) : null,
      !T && n.pages.some((p) => p.pdf) && typeof Estr !== 'undefined' && Estr.subjOf(n.id) ? row('sendQ', 'Questões desta aula', go(() => Estr.fromLesson(n))) : null,
      n.pages.some((p) => p.pdf) && !(T && T.built && !n.pages.some((p) => p.pdfW && p.pdfW < p.w)) ? row('sideDraft', 'Rascunho ao lado', go(() => Tec.scratchPop(anchor)), (() => { const p = n.pages.find((x) => x.pdf); return p.pdfW && p.pdfW < p.w ? Math.round(((p.w - p.pdfW) / p.pdfW) * 100) + '%' : ''; })()) : null,
      row('info', 'Detalhes', go(() => noteDetails(n))),
      row('settings', 'Configurações', go(() => openSettings())),
      row('refresh', App.newV ? 'Atualizar agora' : 'Verificar atualização', (e) => App.checkUpdate(e.currentTarget), 'v' + (App.newV || App.version), App.newV ? 'upd' : ''), /* v2.81.0: volta na mesma página */
      typeof BugRec !== 'undefined' ? row('bug', 'Relatar problema', go(() => BugRec.capture('menu'))) : null,
      holdAct(row('trash', 'Excluir nota', () => {}, 'segure', 'danger'), async () => { Pane.close(true); const id = n.id; await App.closeNote(); await Store.trashNote(id); Library.render(); toast('Nota na Lixeira', 2000); }),
    ];
    s.append(el('div', { class: 'np-h' }, el('div', {}, el('h2', {}, n.title || 'Nota'), el('p', {}, (inf ? 'Tela infinita' : P + (P === 1 ? ' página' : ' páginas')) + (folder ? ', em ' + folder : ''))), Pane.btn('x', 'Fechar', () => Pane.close())),
      el('div', { class: 'np-acts' },
        Pane.act('external', 'Exportar', () => ExportPanel.open(n, { back: () => this.open() })),
        inf ? null : Pane.act('bookmark', pg.bookmark ? 'Marcada' : 'Marcar', () => { const on = pg.bookmark, nm = pg.bmName; Editor.toggleBookmark(); this.render(); Today.snack(on ? 'Marcador tirado' : 'Página marcada', () => { pg.bookmark = on; if (nm) pg.bmName = nm; Editor.markChanged(); Editor.updateHud(); this.render(); }); }, pg.bookmark),
        Pane.act('folder', 'Mover', go(async () => { const d = await Library.folderPicker('Mover nota', new Set(), n.folderId); if (d === undefined) return; n.folderId = d; Editor.markChanged(); })),
        Pane.act('rename', 'Renomear', go(async () => { const t = await askText('Renomear nota', n.title); if (t) { n.title = t; $('#noteTitle').value = t; Editor.markChanged(); } }))),
      el('div', { class: 'np-lb' }, el('b', {}, 'Zoom'), zt), el('div', { class: 'np-zoom' }, Pane.btn('minus', 'Diminuir o zoom', () => step(-1)), tr, Pane.btn('plus', 'Aumentar o zoom', () => step(1))),
      el('div', { class: 'np-links' }, el('button', { class: 'td-p', onclick: () => { Editor.fitWidth(); show(); } }, iconEl('fit'), 'Largura'), inf ? null : el('button', { class: 'td-p', onclick: () => { Editor.fitPage(); show(); } }, iconEl('pageFit'), 'Página inteira')),
      el('div', { class: 'np-ml np-sc' }, ...rows.filter(Boolean)));
  },
};
