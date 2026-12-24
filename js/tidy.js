'use strict';
/* ===== v2.32.0: arrumar — "Sem pasta" (cópias antigas de notas) e Google Drive =====
   Tidy: compara cada nota fora das pastas com a de mesmo nome que está numa pasta. Só vai para a Lixeira a cópia que não tem nada a mais;
   o que existe só nela aparece com a figura da página e fica para o usuário decidir.
   DriveTidy: lê o que o app enxerga no Drive, descobre de que pasta/nota do app é cada pasta de lá (chave guardada, marca do arquivo, conteúdo
   ou nome) e monta um plano: juntar, mover para o lugar que a pasta tem no app, tirar vazias e repetidas. Nada muda antes do botão. */
const tyNorm = (s) => norm(String(s || '')).replace(/\s+/g, ' ').trim();
const Tidy = {
  /* só pelos cabeçalhos (barato): notas fora das pastas que repetem o nome de outra ou que perderam a pasta */
  loose() { const by = new Map(), L = Shelf.loose().filter((h) => !h.qb), ids = new Set(L.map((h) => h.id)); for (const h of Object.values(Store.heads)) { const k = tyNorm(h.title); by.set(k, (by.get(k) || 0) + 1); } return L.filter((h) => ids.has(h.id) && (by.get(tyNorm(h.title)) > 1 || h.folderId)); },
  where(fid) { return Store.folderChain(fid).map((f) => f.name).join(' › '); },

  /* ---------- comparação ---------- */
  _bs: new Map(), /* imagem: conta o tamanho do arquivo (cada importação guarda a sua cópia, com outro id) */
  async sizes(note) { for (const p of note.pages) for (const e of p.elements || []) if (e.type === 'image' && e.blobId && !this._bs.has(e.blobId)) { const b = await Store.getBlob(e.blobId); this._bs.set(e.blobId, b ? b.size : 0); } },
  sig(e) {
    const b = elBBox(e), n = e.type === 'stroke' ? e.pts.length / 3 : e.pts ? e.pts.length : 0, t = e.type + (e.kind || '') + (e.tool || '');
    let mx = 0, my = 0; if (e.type === 'stroke' && n) { const i = (n >> 1) * 3; mx = e.pts[i] - b.x; my = e.pts[i + 1] - b.y; }
    const tx = e.type === 'text' ? String(e.text || '') : e.type === 'image' ? 'i' + (this._bs.get(e.blobId) || 0) : e.type === 'table' ? JSON.stringify(e, (k, v) => (k === 'id' || k === 'x' || k === 'y' ? undefined : v)) : '';
    return { e, t, x: b.x, y: b.y, w: b.w, h: b.h, n, mx, my, tx };
  },
  async index(note) {
    await this.sizes(note);
    const pages = note.pages.map((p) => this.sigs(p)), shape = new Map(), blobs = new Set();
    for (const L of pages) for (const s of L) { const k = this.shapeKey(s); (shape.get(k) || shape.set(k, []).get(k)).push(s); }
    for (const id of this.blobIds(note)) { const b = await Store.getBlob(id); if (b) blobs.add(b.size); }
    return { pages: pages.map((L) => ({ n: L.length, grid: this.grid(L) })), shape, blobs };
  },
  sigs(p) { return (p.elements || []).map((e) => { try { return this.sig(e); } catch (_) { return null; } }).filter(Boolean); },
  blobIds(note) { const s = new Set(); for (const p of note.pages) if (p.pdf && p.pdf.blobId) s.add(p.pdf.blobId); return s; },
  shapeKey(s) { return s.t + '|' + s.n + (s.tx ? '|' + s.tx : ''); },
  grid(L) { const G = new Map(); for (const s of L) { const k = Math.floor((s.x + s.w / 2) / 6) + ',' + Math.floor((s.y + s.h / 2) / 6); (G.get(k) || G.set(k, []).get(k)).push(s); } return G; },
  /* mesmo lugar da página, com 2,5 un. de folga (importações diferentes arredondam diferente) */
  near(G, s) {
    const cx = Math.floor((s.x + s.w / 2) / 6), cy = Math.floor((s.y + s.h / 2) / 6), d = 2.5;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of G.get(cx + i + ',' + (cy + j)) || []) if (o.t === s.t && o.tx === s.tx && Math.abs(o.x - s.x) <= d && Math.abs(o.y - s.y) <= d && Math.abs(o.w - s.w) <= d && Math.abs(o.h - s.h) <= d) return true;
    return false;
  },
  /* mesma forma em qualquer lugar da nota: escrita que foi movida ou mudou de página */
  same(I, s) { if (s.t.startsWith('stroke') ? s.n < 6 : !s.tx) return false; const d = s.t === 'image' ? 0.5 : 0.08; return (I.shape.get(this.shapeKey(s)) || []).some((o) => Math.abs(o.w - s.w) <= d && Math.abs(o.h - s.h) <= d && Math.abs(o.mx - s.mx) <= 0.2 && Math.abs(o.my - s.my) <= 0.2); },
  /* o que a cópia tem e nenhuma das notas de referência tem → [{ pi, els }] */
  extra(note, refs) {
    const out = [];
    note.pages.forEach((p, pi) => {
      let left = this.sigs(p); if (!left.length) return;
      for (const I of refs) {
        let best = left, order = I.pages.map((x, i) => i).sort((a, b) => Math.abs(a - pi) - Math.abs(b - pi));
        for (const i of order) { const P = I.pages[i]; if (!P.n) continue; const r = left.filter((s) => !this.near(P.grid, s)); if (r.length < best.length) best = r; if (!best.length) break; }
        /* página achada pela metade para menos: coincidência de lugar, não a mesma página */
        left = (best.length <= left.length / 2 ? best : left).filter((s) => !this.same(I, s)); if (!left.length) break;
      }
      if (left.length) out.push({ pi, els: left.map((s) => s.e) });
    });
    return out;
  },

  /* lê as notas e decide: act = 'trash' | 'move' | 'stay' (o usuário pode trocar cada uma) */
  async scan(onProg) {
    const items = [], groups = new Map(), cand = this.loose(), live = new Set(Store.folders.map((f) => f.id)), dead = new Map(); let done = 0;
    for (const h of cand) { const k = tyNorm(h.title); (groups.get(k) || groups.set(k, []).get(k)).push(h); }
    const goods = (k) => Object.values(Store.heads).filter((h) => h.folderId && live.has(h.folderId) && tyNorm(h.title) === k);
    /* pasta que não existe mais → a pasta de hoje onde estão as notas de mesmo nome das suas vizinhas */
    for (const [k, L] of groups) for (const h of L) if (h.folderId && !live.has(h.folderId)) for (const g of goods(k)) { const V = dead.get(h.folderId) || dead.set(h.folderId, new Map()).get(h.folderId); V.set(g.folderId, (V.get(g.folderId) || 0) + 1); }
    const guess = (fid) => { const V = dead.get(fid); return V ? [...V].sort((a, b) => b[1] - a[1])[0][0] : null; };
    for (const [k, L] of groups) {
      const G = goods(k), refs = []; let kept = null;
      for (const g of G) { onProg && onProg(done, cand.length, g.title); const n = await Store.getNote(g.id); if (n) refs.push(await this.index(n)); }
      L.sort((a, b) => b.updated - a.updated);
      for (const h of L) {
        onProg && onProg(done, cand.length, h.title); await new Promise((r) => setTimeout(r, 0));
        const n = await Store.getNote(h.id), it = { h, g: G[0] || null, act: 'trash', why: '', extra: [], dest: guess(h.folderId) }; items.push(it); done++;
        if (!n) { it.why = 'A nota está vazia: só sobrou o nome na lista'; continue; }
        if (!G.length && !kept) { it.act = it.dest ? 'move' : 'stay'; it.why = 'Não existe em nenhuma pasta'; it.solo = true; kept = h; refs.push(await this.index(n)); continue; }
        await this.sizes(n); it.extra = this.extra(n, refs); const pdf = [...this.blobIds(n)]; let odd = false; for (const id of pdf) { const b = await Store.getBlob(id); if (b && !refs.some((I) => I.blobs.has(b.size))) odd = true; }
        it.pdf = odd; if (it.extra.length || odd) { it.act = 'stay'; it.why = this.say(it); it.mine = true; refs.push(await this.index(n)); kept = h; }
        else if (kept && (!G.length || this.extra(n, refs.slice(0, G.length)).length)) { it.solo = !G.length; it.why = 'Igual à outra cópia que fica'; }
      }
      onProg && onProg(done, cand.length, '');
    }
    return items;
  },
  say(it) {
    const n = it.extra.reduce((a, x) => a + x.els.length, 0), P = it.extra.map((x) => x.pi + 1), s = [];
    if (n) s.push(`${n === 1 ? '1 item que a outra não tem' : n + ' itens que a outra não tem'}, na${P.length > 1 ? 's' : ''} pág. ${P.slice(0, 5).join(', ')}${P.length > 5 ? ` e mais ${P.length - 5}` : ''}`);
    if (it.pdf) s.push('o PDF é outro arquivo'); return s.join('; ');
  },

  /* ---------- tela ---------- */
  async open() {
    if (!this.loose().length) return toast('Nenhuma nota repetida fora das pastas', 2500);
    const H = Progress.open('Comparando as notas', { phase: 'Procurando o que só existe nas cópias', unit: 'notas', delay: 0 }); let items;
    try { items = await this.scan((i, n, name) => H.set({ done: i, total: n, info: name ? { Nota: name } : {} })); H.close(); } catch (e) { logError(e, 'Sem pasta'); return H.fail('Não deu para comparar: ' + e.message); }
    this.page(items);
  },
  page(items) {
    const P = tyPage('Notas sem pasta'), rows = new Map(), sum = el('p', {}), go = P.btn('Arrumar', () => this.run(items, P));
    const label = (it) => (it.act === 'trash' ? 'Lixeira' : it.act === 'move' ? 'Guardar em ' + (Store.folders.find((f) => f.id === it.dest) || {}).name : 'Deixar aqui');
    const paint = () => {
      const c = { trash: 0, move: 0, stay: 0 }; for (const it of items) { c[it.act]++; const b = rows.get(it); if (b) { b.className = 'ty-act td-p ' + it.act; b.innerHTML = it.act === 'stay' ? '' : tdSvg(it.act === 'trash' ? 'bin' : 'folder'); b.append(el('span', {}, label(it))); } }
      sum.textContent = [c.trash && `${c.trash} para a Lixeira`, c.move && `${c.move} para as pastas`, c.stay && `${c.stay} ${c.stay === 1 ? 'fica' : 'ficam'} como ${c.stay === 1 ? 'está' : 'estão'}`].filter(Boolean).join(', '); go.disabled = !(c.trash + c.move);
    };
    const pick = (it, b) => menu(b, [
      { label: 'Lixeira (30 dias)', icon: 'trash', run: () => { it.act = 'trash'; paint(); } },
      ...(it.dest ? [{ label: 'Guardar em ' + this.where(it.dest), icon: 'folder', run: () => { it.act = 'move'; paint(); } }] : []),
      { label: 'Guardar em outra pasta…', icon: 'folder', run: async () => { const d = await Library.folderPicker('Guardar em', new Set()); if (d) { it.dest = d; it.act = 'move'; paint(); } } },
      { label: 'Deixar aqui', icon: 'x', run: () => { it.act = 'stay'; paint(); } }]);
    const row = (it) => {
      const b = el('button', { onclick: () => pick(it, b) }), sub = it.g ? `Já está em ${this.where(it.g.folderId)}` + (it.g.pages !== it.h.pages ? `, com ${it.g.pages === 1 ? '1 página' : it.g.pages + ' páginas'}` : '') : '';
      rows.set(it, b); const see = it.extra.length ? el('button', { class: 'ty-see td-p', 'aria-expanded': 'false', onclick: () => this.look(it, box, see) }, 'Ver o que é') : null, box = it.extra.length ? el('div', { class: 'ty-pics hidden' }) : null;
      return el('div', { class: 'ty-it' }, el('div', { class: 'ty-row' }, el('span', { class: 'ty-th' }, it.h.thumb ? el('img', { src: it.h.thumb, alt: '' }) : null),
        el('div', { class: 'ty-tx' }, el('b', {}, it.h.title || 'Sem título'), el('small', {}, `${it.h.pages === 1 ? '1 página' : it.h.pages + ' páginas'}, de ${new Date(it.h.created).toLocaleDateString('pt-BR')}`), it.why ? el('small', { class: it.mine ? 'mine' : '' }, it.why) : null, sub && !it.mine ? el('small', {}, sub) : null, see), b), box);
    };
    const mine = items.filter((x) => x.mine), solo = items.filter((x) => !x.mine && x.solo), same = items.filter((x) => !x.mine && !x.solo);
    P.lead(`${items.length === 1 ? '1 nota está' : items.length + ' notas estão'} fora das pastas.`, 'Comparei cada uma com a nota de mesmo nome que está nas suas pastas. Nada muda antes de você tocar em Arrumar.');
    P.sec('Têm algo que a outra não tem', mine.map(row), 'Ficam aqui até você decidir. Pode ser escrita que você apagou ou mudou depois na nota da pasta.');
    P.sec('Não existem nas pastas', solo.map(row)); P.sec('Cópias sem nada a mais', same.map(row), 'Tudo o que há nelas já está na nota da pasta.');
    P.foot(sum, go); paint(); return P;
  },
  /* figuras das páginas, com o que só existe na cópia marcado */
  async look(it, box, btn) {
    const on = box.classList.toggle('hidden'); btn.setAttribute('aria-expanded', !on); btn.textContent = on ? 'Ver o que é' : 'Esconder'; if (on || box._d) return; box._d = 1;
    const n = await Store.getNote(it.h.id); if (!n) return;
    for (const x of it.extra.slice(0, 8)) {
      const p = n.pages[x.pi], b0 = bboxUnion(x.els), a = n.mode === 'infinite' ? bboxUnion(p.elements) : { x: 0, y: 0, w: p.w, h: p.h }, m = 14;
      const h = Math.min(a.h, Math.max(a.w * 0.5, b0.h + 80)), y = clamp(b0.y - 40, a.y, a.y + a.h - h), area = { x: a.x, y, w: a.w, h };
      const cv = await renderPageCanvas(n, p, 1, { maxW: 900, area }), g = cv.getContext('2d'), k = 900 / area.w; g.setTransform(k, 0, 0, k, -area.x * k, -area.y * k); g.strokeStyle = '#d9480f'; g.lineWidth = 2.5 / k; g.beginPath(); g.roundRect(b0.x - m, b0.y - m, b0.w + 2 * m, b0.h + 2 * m, 10); g.stroke();
      box.append(el('figure', {}, el('img', { src: cv.toDataURL('image/jpeg', 0.8), alt: 'Página ' + (x.pi + 1) }), el('figcaption', {}, 'Página ' + (x.pi + 1)))); cv.width = 0;
    }
    if (it.extra.length > 8) box.append(el('p', {}, `E mais ${it.extra.length - 8} páginas.`));
  },
  async run(items, P) {
    const T = items.filter((x) => x.act === 'trash'), M = items.filter((x) => x.act === 'move' && Store.folders.some((f) => f.id === x.dest)), group = uid(), old = new Map(), H = Progress.open('Arrumando as notas', { unit: 'notas', delay: 600 }); let i = 0;
    const to = async (h, fid) => { const n = await Store.getNote(h.id); if (n) { n.folderId = fid; await Store.putNote(n); } };
    try {
      for (const x of M) { old.set(x.h.id, x.h.folderId || null); await to(x.h, x.dest); H.set({ done: ++i, total: T.length + M.length }); }
      for (const x of T) { await Store.trashNote(x.h.id, group); H.set({ done: ++i, total: T.length + M.length }); }
    } catch (e) { logError(e, 'Sem pasta'); H.fail('Parou no meio: ' + e.message); Library.render(); return; }
    Store.markLib(); Drive.schedule(); H.close(); P.close(); Library.render();
    Today.snack([T.length && `${T.length} na Lixeira`, M.length && `${M.length} nas pastas`].filter(Boolean).join(', '), async () => { await Store.restoreTrash(group); for (const x of M) if (Store.heads[x.h.id]) await to(x.h, old.get(x.h.id)); Library.render(); });
  },
};

/* página inteira das duas arrumações: título, frase, listas e a barra de baixo */
function tyPage(title) {
  const body = el('div', { class: 'ty-body' }), page = el('div', { class: 'settings-page ty-page' }), P = { page, body, close: () => page.remove() };
  page.append(el('header', { class: 'sp-head' }, el('button', { class: 'cbtn round', title: 'Voltar', html: icon('arrowLeft'), onclick: P.close }), el('h1', {}, title)), body);
  P.lead = (a, b) => body.append(el('p', { class: 'ty-lead' }, a), b ? el('p', { class: 'ty-sub' }, b) : '');
  P.btn = (t, fn) => el('button', { class: 'ty-go td-p', onclick: fn }, t);
  P.sec = (t, rows, sub, open = 12) => { if (!rows.length) return; const box = el('div', {}), rest = rows.slice(open); box.append(...rows.slice(0, open)); const more = rest.length ? el('button', { class: 'ty-more td-p', onclick: () => { more.remove(); box.append(...rest); } }, `Mostrar mais ${rest.length}`) : ''; body.append(el('section', {}, el('h2', {}, t, el('small', {}, String(rows.length))), sub ? el('p', { class: 'ty-sub' }, sub) : '', box, more)); };
  P.foot = (sum, ...b) => page.append(el('footer', { class: 'ty-foot' }, sum, ...b));
  document.body.append(page); return P;
}

const DriveTidy = {
  DIR: 'application/vnd.google-apps.folder',
  names: { data: '_arquivos do app (não mexer)', bugs: 'Relatórios de problema', aidir: 'IA' },
  /* tudo o que o app enxerga no Drive, em poucas consultas (antes: uma por pasta) */
  async read() {
    const root = await Drive.ensureFolder(), all = []; let tk = '';
    do { const r = await Drive.api('GET', `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent('trashed=false')}&fields=nextPageToken,files(id,name,mimeType,parents,modifiedTime,createdTime,appProperties)&pageSize=1000${tk ? '&pageToken=' + tk : ''}`); all.push(...r.files); tk = r.nextPageToken || ''; } while (tk);
    const by = new Map(all.map((f) => [f.id, { id: f.id, name: f.name, folder: f.mimeType === this.DIR, pid: (f.parents || [])[0], mod: Date.parse(f.modifiedTime) || 0, ap: f.appProperties || {}, kids: [], parent: null }]));
    const R = by.get(root) || { id: root, name: Drive.FOLDER, folder: true, kids: [], ap: {} }; by.set(root, R); R.root = true;
    for (const n of by.values()) if (n !== R) { const p = by.get(n.pid); if (p && p.folder) { n.parent = p; p.kids.push(n); } }
    const nodes = []; const walk = (n, g) => { for (const k of n.kids) { k.p0 = n; nodes.push(k); if (k.folder && g < 40) walk(k, g + 1); } }; walk(R, 0);
    return { R, nodes, by };
  },
  /* de quem é cada pasta: 'f:<pasta>', 'd:<nota>', 'data', 'bugs', 'aidir' ou nada */
  identify(T) {
    const K = (T.K = new Map()), F = new Map(Store.folders.map((f) => [f.id, f])), H = Store.heads, TR = (Store.trash && Store.trash.notes) || {}, note = (id) => !!(H[id] || TR[id]);
    for (const [k, v] of Object.entries(Store.driveMap)) { const id = typeof v === 'string' ? v : v && v.id; if (id) K.set(id, k); }
    const kids = (pid) => Store.folders.filter((f) => (f.parentId || null) === pid), under = (pid, o = []) => { for (const f of kids(pid)) if (o.length < 5000) { o.push(f); under(f.id, o); } return o; };
    const one = (L) => (L.length === 1 ? L[0] : null), who = (n, fid) => {
      const k = K.get(n.id), a = n.ap;
      if (k && (this.names[k] || (k.startsWith('f:') && F.has(k.slice(2))) || (k.startsWith('d:') && note(k.slice(2))))) return k;
      if (a.traco === 'folder' && F.has(a.folderId)) return 'f:' + a.folderId; if (a.traco === 'notedir' && note(a.noteId)) return 'd:' + a.noteId; if (this.names[a.traco]) return a.traco;
      const ids = new Set(); if (!n.kids.some((c) => c.folder)) for (const c of n.kids) if (!c.folder) { const q = K.get(c.id), id = q && /^[np]:/.test(q) ? q.slice(2) : (c.ap.traco === 'nota' || c.ap.traco === 'pdf') && c.ap.noteId; if (id && note(id)) ids.add(id); }
      if (ids.size === 1) return 'd:' + [...ids][0];
      if (n.parent.root) { const s = Object.keys(this.names).find((x) => this.names[x] === n.name); if (s) return s; }
      if (fid === undefined) return null;
      const files = n.kids.some((c) => !c.folder), sub = n.kids.some((c) => c.folder); /* só arquivos = pasta de nota */
      const asF = () => { if (files && !sub) return null; const f = one(kids(fid).filter((x) => safeName(x.name) === n.name)) || one(under(fid).filter((x) => safeName(x.name) === n.name)); return f && 'f:' + f.id; };
      const asD = () => { if (sub) return null; const L = Object.values(H).filter((x) => safeName(x.title) === n.name), in1 = new Set(under(fid).map((x) => x.id)), h = one(L.filter((x) => (x.folderId || null) === fid)) || one(L.filter((x) => in1.has(x.folderId))); return h && 'd:' + h.id; };
      return files ? asD() || asF() : asF() || asD();
    };
    const walk = (n, fid) => { for (const c of n.kids) if (c.folder) { c.who = who(c, fid) || null; walk(c, c.who && c.who.startsWith('f:') ? c.who.slice(2) : undefined); } }; walk(T.R, null);
    /* arquivo com a marca de uma nota que existe, sem chave guardada: é o backup dela (fica o mais novo) */
    T.mine = new Map(); for (const n of T.nodes) if (!n.folder && !K.has(n.id) && (n.ap.traco === 'nota' || n.ap.traco === 'pdf') && H[n.ap.noteId]) { const k = (n.ap.traco === 'nota' ? 'n:' : 'p:') + n.ap.noteId, o = T.mine.get(k); if (!Drive.entry(k) && (!o || n.mod > o.mod)) T.mine.set(k, n); }
    for (const [k, n] of T.mine) K.set(n.id, k);
    /* a pasta que vale para cada dono: a que o app já usa; senão a que tem mais arquivos em uso; senão a mais nova */
    const G = (T.canon = new Map()), use = (n) => n.kids.reduce((a, c) => a + (c.folder ? use(c) : K.has(c.id) ? 1 : 0), 0), better = (a, b) => (K.get(a.id) === a.who) - (K.get(b.id) === b.who) || use(a) - use(b) || a.mod - b.mod;
    for (const n of T.nodes) if (n.who) { const o = G.get(n.who); if (!o || better(n, o) > 0) G.set(n.who, n); }
    return T;
  },
  async plan() {
    const T = this.identify(await this.read()), { R, nodes, K, canon: G } = T, F = new Map(Store.folders.map((f) => [f.id, f])), H = Store.heads, isK = (n) => K.has(n.id);
    const pl = { mk: [], adopt: [...T.mine], put: [], trash: [], left: [], kept: [], lost: [], up: [], stay: [], n: nodes.length, T }, SK = Drive.cfg.tidyStay || {};
    const keep = (n) => (n.who && G.get(n.who) !== n ? G.get(n.who) : n); /* pasta repetida → a que vale */
    /* lugar das pastas do app (cria a que faltar, só se alguma nota precisar dela) */
    const dir = (fid, g = 0) => { const f = fid && F.get(fid); if (!f || g > 40) return R; const k = 'f:' + fid; let n = G.get(k); if (!n) { n = { id: null, name: safeName(f.name), folder: true, kids: [], ap: {}, who: k, p1: dir(f.parentId, g + 1) }; G.set(k, n); pl.mk.push(n); } return n; };
    for (const n of nodes) {
      const w = n.who || '', key = K.get(n.id) || '', id = key.slice(2);
      if (n.folder && keep(n) !== n) { n.gone = keep(n); n.p1 = n.p0; continue; }
      if (w.startsWith('f:')) n.p1 = dir(F.get(w.slice(2)).parentId); else if (w.startsWith('d:') && H[w.slice(2)]) n.p1 = dir(H[w.slice(2)].folderId);
      else if (this.names[w]) n.p1 = R; else if (!n.folder && /^[np]:/.test(key) && G.has('d:' + id)) n.p1 = G.get('d:' + id); else n.p1 = keep(n.p0);
      if (w && key !== w) pl.adopt.push([w, n]);
      if (/^[fd]:/.test(w)) { const o = w[0] === 'f' ? F.get(w.slice(2)).name : H[w.slice(2)] && H[w.slice(2)].title; if (o && safeName(o) !== n.name) n.to = safeName(o); }
    }
    /* nunca pôr uma pasta dentro dela mesma */
    for (const n of nodes) if (n.folder && !n.gone) { let x = n.p1, g = 0; while (x && x !== R && x !== n && g++ < 60) x = x.p1; if (x === n) n.p1 = R; }
    const now = new Map(), add = (n) => { const L = now.get(n.p1) || now.set(n.p1, []).get(n.p1); L.push(n); }; for (const n of nodes) if (!n.gone) add(n); for (const n of pl.mk) add(n);
    const drop = (n, why) => { if (SK[n.id]) { pl.stay.push(n); return; } n.out = true; pl.trash.push({ n, why, path: this.path(n) }); };
    /* arquivos repetidos na mesma pasta: fica o que o app usa; cópia mais nova do que ele não sai */
    for (const L of now.values()) { const by = new Map(); for (const n of L) if (!n.folder) (by.get(n.name) || by.set(n.name, []).get(n.name)).push(n);
      for (const g of by.values()) if (g.length > 1) { const ks = g.filter(isK), best = ks[0] || g.slice().sort((a, b) => b.mod - a.mod)[0];
        for (const n of g) if (n !== best && !isK(n)) { if (ks.length && !/^arquivo-/.test(n.name) && n.mod > best.mod + 60000) pl.kept.push(this.path(n)); else drop(n, 'Cópia mais antiga'); } } }
    /* arquivos da nota sem chave guardada: passam a ser os do app (o próximo backup atualiza em vez de criar outro) */
    for (const [w, d] of G) if (w.startsWith('d:') && H[w.slice(2)]) for (const n of now.get(d) || []) if (!n.folder && !n.out && !isK(n)) { const id = w.slice(2), k = /\.traco$/.test(n.name) ? 'n:' : /\.pdf$/.test(n.name) ? 'p:' : null; if (k && !Drive.entry(k + id) && !pl.adopt.some((x) => x[0] === k + id)) pl.adopt.push([k + id, n]); }
    for (const n of nodes) if (n.gone) drop(n, 'Pasta repetida');
    /* pastas sem nada dentro e sem dono no app */
    const live = (n) => (now.get(n) || []).filter((c) => !c.out), sweep = (n) => { for (const c of live(n)) if (c.folder) sweep(c); if (n !== R && n.id && !n.who && !isK(n) && !live(n).length) drop(n, 'Pasta vazia'); }; sweep(R);
    const all = (n) => live(n).reduce((a, c) => a.concat(c.folder ? all(c) : [c]), []), any = (n) => isK(n) || live(n).some(any);
    const top = (n) => { for (const c of live(n)) if (c.folder) { if (!c.who && !any(c)) pl.left.push({ n: c, path: this.path(c), files: all(c).length }); else top(c); } }; top(R);
    for (const n of nodes) if (!n.gone && !n.out && (n.p1 !== n.p0 || n.to)) (SK[n.id] ? pl.stay : pl.put).push(n);
    /* o que o app guarda como enviado, mas não está mais no Drive (apagado por lá): confere um a um e envia de novo */
    for (const [id, k] of K) if (!T.by.has(id) && /^[npb]:|^(lib|study|cfg|ink)$/.test(k)) { try { const f = await Drive.api('GET', `https://www.googleapis.com/drive/v3/files/${id}?fields=id,trashed`); if (!f.trashed) continue; } catch (e) { if (e.status !== 404) throw e; } pl.lost.push(k); }
    const lost = new Set(pl.lost), ad = new Map(pl.adopt); for (const h of Object.values(H)) { const k = 'n:' + h.id, a = ad.get(k); if (a ? a.mod < (h.updated || 0) : !Drive.entry(k) || lost.has(k)) pl.up.push(h); }
    return pl;
  },
  path(n, end) { const a = []; for (let x = n, g = 0; x && !x.root && g++ < 50; x = end ? x.p1 : x.p0) a.unshift(end && x.to ? x.to : x.name); return a.join(' › '); },
  /* só guarda no app de quem é cada pasta (depois de restaurar): o backup continua na árvore que já existe, sem criar outra */
  async adopt() {
    const T = this.identify(await this.read()); let i = 0;
    for (const [w, n] of T.canon) if (T.K.get(n.id) !== w) { Store.driveMap[w] = { id: n.id, parent: n.p0.id, name: n.name }; i++; }
    for (const [w, d] of T.canon) if (w.startsWith('d:') && !Drive.entry('p:' + w.slice(2))) { const f = d.kids.filter((c) => !c.folder && /\.pdf$/.test(c.name)).sort((a, b) => b.mod - a.mod)[0]; if (f) { Store.driveMap['p:' + w.slice(2)] = { id: f.id, parent: d.id, name: f.name }; i++; } }
    for (const [k, n] of T.mine) { Store.driveMap[k] = { id: n.id, parent: n.p0.id, name: n.name }; i++; }
    if (i) await Store.saveDriveMap(); return i;
  },
  count(pl) { return pl.mk.length + pl.put.length + pl.trash.length; },
  async run(pl, extra, onProg) {
    const J = { 'Content-Type': 'application/json' }, ex = new Set(extra || []), req = async (m, u, o) => { for (let k = 0; ; k++) try { return await Drive.api(m, u, o); } catch (e) { if (e.status === 404 && /"?trashed/.test((o && o.body) || '')) return null; if (k > 2 || !(e.status === 429 || e.status >= 500 || (e.status === 403 && /rate/i.test(e.message)))) throw e; await sleep(1500 * (k + 1)); } }, U = 'https://www.googleapis.com/drive/v3/files/';
    const job = async () => {
      const M = Store.driveMap, tr = pl.trash.map((x) => x.n).concat(extra || []), all = pl.mk.length + pl.put.length + tr.length; let i = 0; const tick = () => onProg && onProg(++i, all);
      /* v2.32.1: o Google recusa (403) mexer numa pasta que tem, mesmo na lixeira, algo que não foi criado por este app: ela fica, o resto segue */
      const SK = Drive.cfg.tidyStay || (Drive.cfg.tidyStay = {}), mark = async (n) => { if (!this.old(n) || n.name.endsWith(this.OLD)) return; try { await req('PATCH', `${U}${n.id}?fields=id`, { body: JSON.stringify({ name: n.name + this.OLD }), headers: J }); n.name += this.OLD; } catch (_) {} } /* nome diferente do da pasta em uso: ele não apaga a errada */, stay = (n) => { SK[n.id] = 1; if (!pl.stay.includes(n)) pl.stay.push(n); pl.skip = (pl.skip || 0) + 1; }, soft = async (n, fn) => { try { return await fn(); } catch (e) { if (e.status !== 403 || !(e.why === 'appNotAuthorizedToChild' || /all of the children/.test(e.message))) throw e; stay(n); await mark(n); return false; } };
      const deep = (n) => { let d = 0; for (let x = n.p1; x && !x.root && d < 60; x = x.p1) d++; return d; };
      const pool = async (L, fn) => { let k = 0, err = null; await Promise.all([0, 1, 2].map(async () => { while (!err && k < L.length) { const x = L[k++]; try { await fn(x); tick(); } catch (e) { err = e; } } })); if (err) throw err; };
      try {
        for (const n of pl.mk.sort((a, b) => deep(a) - deep(b))) { n.id = (await Drive.createFolder(n.name, n.p1.id, { traco: 'folder', folderId: n.who.slice(2) })).id; M[n.who] = { id: n.id, parent: n.p1.id, name: n.name }; tick(); }
        for (const [k, n] of pl.adopt) M[k] = { id: n.id, parent: n.p0.id, name: n.name };
        const own = new Map(Object.entries(M).map(([k, v]) => [v && v.id, k])), lv = new Map(); for (const n of pl.put) { const d = deep(n); (lv.get(d) || lv.set(d, []).get(d)).push(n); }
        /* de cima para baixo: a pasta de destino já está no lugar quando o conteúdo chega */
        for (const d of [...lv.keys()].sort((a, b) => a - b)) await pool(lv.get(d), async (n) => {
          const mv = n.p1 !== n.p0 ? `addParents=${n.p1.id}&removeParents=${n.p0.id}&` : ''; if ((await soft(n, () => req('PATCH', `${U}${n.id}?${mv}fields=id`, { body: JSON.stringify(n.to ? { name: n.to } : {}), headers: J }))) === false) return;
          const k = own.get(n.id), e = k && M[k]; if (e && typeof e === 'object') { e.parent = n.p1.id; if (n.to) e.name = n.to; delete e.checked; } });
        const tb = { body: JSON.stringify({ trashed: true }), headers: J }, isF = tr.filter((n) => !n.folder), dirs = tr.filter((n) => n.folder); await pool(isF, (n) => req('PATCH', `${U}${n.id}?fields=id`, tb));
        for (const n of dirs.sort((a, b) => this.path(b).split(' › ').length - this.path(a).split(' › ').length)) {
          /* última conferência: se algo entrou nesta pasta depois da análise, ela não sai */
          const r = await req('GET', `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`'${n.id}' in parents and trashed=false`)}&fields=files(id)&pageSize=1000`), own2 = new Set(ex.has(n) ? n.kids.map((c) => c.id) : []);
          const in1 = (r.files || []).filter((f) => !own2.has(f.id)); if (!in1.length) await soft(n, () => req('PATCH', `${U}${n.id}?fields=id`, tb)); else if (in1.every((f) => SK[f.id])) { stay(n); await mark(n); } tick(); }
        const t = Date.now(), D = Store.dirty; for (const k of pl.lost) { delete M[k]; if (k[0] === 'b' && k[1] === ':') D.blobs[k.slice(2)] = 1; else if (k.startsWith('p:')) { if (Store.heads[k.slice(2)]) D.pdfs[k.slice(2)] = t; } else if (k === 'lib') D.lib = t; else if (k === 'study' || k === 'cfg' || k === 'ink') Drive.cfg[k + 'Sig'] = null; }
        for (const h of pl.up) if (Store.heads[h.id]) D.notes[h.id] = t; await Store.saveDirty(); Store.saveSettings();
      } finally { await Store.saveDriveMap(); }
      return i - (pl.skip || 0);
    };
    return navigator.locks ? navigator.locks.request('traco-drive', job) : job(); /* não roda junto com o backup */
  },
  async open() {
    if (!Drive.configured() || !Drive.hasAuth()) return toast('Conecte o Drive primeiro', 3000);
    const H = Progress.open('Olhando o Drive', { phase: 'Lendo as pastas do backup', delay: 0 }); let pl;
    try { pl = await this.plan(); H.close(); } catch (e) { if (!e.needAuth) logError(e, 'arrumar o Drive'); return H.fail(e.needAuth ? 'Conecte o Drive primeiro' : 'Não deu para analisar: ' + e.message); }
    this.page(pl);
  },
  page(pl) {
    const P = tyPage('Arrumar o Drive'), line = (a, b) => el('div', { class: 'ty-ln' }, el('span', {}, a), b ? el('small', {}, b) : null), n = this.count(pl), plural = (k, a, b) => `${k} ${k === 1 ? a : b}`;
    if (!n && !pl.left.length && !pl.up.length) { P.lead('O Drive já está arrumado.', pl.stay.length ? '' : `Olhei ${plural(pl.n, 'item', 'itens')} e não há nada repetido nem fora do lugar.`); this.stayed(P, pl); if (pl.adopt.length) this.run(pl).catch((e) => logError(e, 'arrumar o Drive')); return P; }
    const dup = pl.trash.filter((x) => x.why === 'Pasta repetida'), emp = pl.trash.filter((x) => x.why === 'Pasta vazia'), old = pl.trash.filter((x) => x.why === 'Cópia mais antiga'), mv = pl.put.filter((x) => x.p1 !== x.p0 && this.path(x) !== this.path(x, 1)), nm = pl.put.filter((x) => x.p1 === x.p0);
    P.lead(n ? 'As pastas do Drive vão ficar iguais às do app.' : 'As pastas já estão no lugar.', `Olhei ${plural(pl.n, 'item', 'itens')}. Nada muda antes de você tocar em Arrumar. O que sai vai para a lixeira do Drive e pode ser recuperado por 30 dias.`);
    const lo = Tidy.loose().length; if (lo) P.body.append(el('div', { class: 'ty-hint' }, el('p', { class: 'ty-sub' }, `Antes, confira as notas sem pasta: ${lo === 1 ? 'há 1 repetida' : `há ${lo} repetidas`} que também iria${lo === 1 ? '' : 'm'} para o Drive.`), el('button', { class: 'ty-act td-p', onclick: () => { P.close(); Tidy.open(); } }, 'Conferir repetidas')));
    P.sec('Pastas repetidas, juntadas numa só', dup.map((x) => line(x.path)), 'O que está dentro delas vai para a pasta que o app usa.'); P.sec('Pastas vazias, para a lixeira', emp.map((x) => line(x.path)));
    P.sec('Cópias antigas, para a lixeira', old.map((x) => line(x.path)), 'O app usa outra, mais nova, com o mesmo nome.'); P.sec('Mudam de lugar', mv.map((x) => line(this.path(x), 'Vai para ' + (x.p1.root ? Drive.FOLDER : this.path(x.p1, 1))))); P.sec('Mudam de nome', nm.map((x) => line(this.path(x), 'Passa a ser ' + x.to)));
    P.sec('Pastas novas', pl.mk.map((x) => line(this.path(x, 1)))); P.sec('Notas para enviar de novo', pl.up.map((h) => line(h.title || 'Sem título', Store.folderChain(h.folderId).map((f) => f.name).join(' › ') || 'Sem pasta')), 'O Drive não tem o backup atual delas. O envio começa depois de arrumar.');
    this.stayed(P, pl);
    P.sec('Cópias mais novas do que a do app, ficam como estão', pl.kept.map((x) => line(x)));
    const sel = new Set(), sum = el('p', {}), go = P.btn('Arrumar', () => this.go(pl, [...sel], P)); const paint = () => { const t = emp.length + old.length + sel.size; sum.textContent = [dup.length && plural(dup.length, 'pasta juntada', 'pastas juntadas'), mv.length && plural(mv.length, 'item muda de lugar', 'itens mudam de lugar'), t && `${t} para a lixeira`, pl.up.length && plural(pl.up.length, 'nota para enviar', 'notas para enviar')].filter(Boolean).join(', '); go.disabled = !(n + sel.size + pl.up.length); go.textContent = n + sel.size ? 'Arrumar' : 'Enviar'; };
    P.sec('Sem nota no app', pl.left.map((x) => { const b = el('button', { class: 'ty-ln ty-ck td-p', 'aria-pressed': 'false', onclick: () => { if (!sel.delete(x.n)) sel.add(x.n); b.setAttribute('aria-pressed', sel.has(x.n)); paint(); } }, el('i', { html: tdSvg('check') }), el('span', {}, x.path), el('small', {}, plural(x.files, 'arquivo', 'arquivos'))); return b; }), 'Sobraram de notas que você já apagou ou de versões antigas do app. Ficam como estão, a não ser que você marque.');
    P.foot(sum, go); paint(); return P;
  },
  OLD: ' (antiga, pode apagar)', old(n) { return n.folder && (n.gone || !n.who); },
  /* pastas que o Google não deixa o app mexer: só ele pode, no próprio Drive */
  stayed(P, pl) {
    P.sec('Só você pode apagar', pl.stay.filter((n) => this.old(n)).map((n) => el('div', { class: 'ty-ln ty-op' }, el('span', {}, this.path(n)), el('button', { class: 'ty-act td-p', onclick: () => Drive.openUrl(n.id) }, 'Abrir no Drive'))), 'O Google não deixa o app mexer nestas pastas antigas, porque algo dentro delas veio de outro programa. O app não usa mais nenhuma. Abra, confira se está vazia e apague pelo menu da própria pasta.');
  },
  async go(pl, extra, P) {
    P.close(); const H = Progress.open('Arrumando o Drive', { unit: 'mudanças', phase: 'Juntando pastas e movendo itens', delay: 0 });
    try { const n = await this.run(pl, extra, (i, t) => H.set({ done: i, total: t })), so = pl.stay.filter((x) => this.old(x)).length; H.ok(`Drive arrumado: ${n} ${n === 1 ? 'mudança' : 'mudanças'}` + (so ? `. ${so === 1 ? '1 pasta antiga só você pode apagar' : so + ' pastas antigas só você pode apagar'}` : '')); if (pl.skip && so) { const Q = tyPage('Arrumar o Drive'); Q.lead('Pronto. Falta só uma parte com você.'); this.stayed(Q, pl); } if (pl.up.length || pl.lost.length) Drive.schedule(); }
    catch (e) { logError(e, 'arrumar o Drive'); H.fail('Parou no meio: ' + e.message + '. Toque em "Arrumar o Drive" de novo para continuar'); }
  },
};

/* ===== v2.41.0: PDFs e imagens sem uso (pedido: "limpeza dos PDFs mostrando a lista antes") =====
   Só entra na lista o anexo cujo código não aparece em NENHUM dado do app: todas as notas do banco (as da Lixeira também) e as páginas delas,
   itens copiados, configurações, o resto do meta e o desfazer da nota aberta. Procura o código em qualquer texto, sem depender do nome do campo.
   Erro de leitura = para tudo. Anexo de menos de um dia fica de fora (importação no meio). Antes de apagar, confere de novo. */
const Leftover = {
  SKIP: /^(driveMap|dirty|localBak|driveTok|studyLog|studyLogBak|heads|pdftxt:.*)$/, /* só citam o anexo, não precisam dele (studyLog: histórico de erros; abrir a questão usa o PDF da nota) */
  when(id) { const t = parseInt(String(id).slice(0, -6), 36); return t > 1.6e12 && t < Date.now() + 864e5 ? t : 0; },
  mark(root, left) {
    const seen = new Set(), st = [root], hit = (s) => { if (left.delete(s)) return; if (s.length < 9 || s.startsWith('data:')) return; for (const m of s.match(/[A-Za-z0-9_-]{8,}/g) || []) left.delete(m); };
    while (st.length && left.size) { const x = st.pop(); if (typeof x === 'string') { hit(x); continue; } if (!x || typeof x !== 'object' || ArrayBuffer.isView(x) || x instanceof ArrayBuffer || x instanceof Blob || (typeof Node !== 'undefined' && x instanceof Node) || seen.has(x)) continue; seen.add(x);
      if (x instanceof Map) { for (const [k, v] of x) st.push(k, v); } else if (x instanceof Set) st.push(...x); else if (Array.isArray(x)) { if (typeof x[0] === 'number' && typeof x[x.length - 1] === 'number' && x.length > 40) continue; for (const v of x) st.push(v); } else for (const k in x) { hit(k); st.push(x[k]); } }
  },
  /* devolve {here: [ids no tablet], gone: [ids só no Drive], fresh} */
  async scan(onProg) {
    if (DB.mem) throw new Error('o app está sem acesso aos dados do tablet'); if (Drive.restoring) throw new Error('espere a restauração do Drive terminar'); if (typeof Tec !== 'undefined' && (Tec._mounting || Tec._bg)) throw new Error('um caderno está sendo montado, tente de novo em instantes');
    if (typeof Editor !== 'undefined' && Editor.note) await Editor.saveNow();
    const local = new Set(await DB.keys('blobs')), left = new Set(local); for (const k in Store.driveMap) if (k.startsWith('b:')) left.add(k.slice(2));
    const notes = await DB.keys('notes'), have = new Set(notes), lost = Object.keys(Store.heads).concat(Object.keys(Store.trash.notes)).filter((id) => !have.has(id)); if (lost.length) throw new Error(`não consegui ler ${lost.length === 1 ? '1 nota' : lost.length + ' notas'}, então não dá para saber o que está em uso`);
    const pages = await DB.keys('pages'), meta = (await DB.keys('meta')).filter((k) => !this.SKIP.test(k)), total = notes.length + pages.length; let i = 0;
    for (const id of notes) { this.mark(await DB.get('notes', id), left); onProg && onProg(++i, total); }
    for (let k = 0; k < pages.length; k += 20) { for (const p of await DB.getMany('pages', pages.slice(k, k + 20))) { if (p === undefined) throw new Error('uma página não abriu'); this.mark(p, left); } i = Math.min(total, i + 20); onProg && onProg(i, total); }
    for (const k of meta) this.mark(await DB.get('meta', k), left);
    this.mark([Store.settings, Store.trash], left); if (typeof Editor !== 'undefined') this.mark([Editor.note, Editor.undoStack, Editor.redoStack, Editor.clip, Editor.lastShot], left); if (typeof SplitView !== 'undefined') this.mark({ ...SplitView }, left); if (typeof UI !== 'undefined') this.mark(UI.clips, left);
    const L = [...left], old = L.filter((id) => Date.now() - this.when(id) > 864e5); return { here: old.filter((id) => local.has(id)), gone: old.filter((id) => !local.has(id) && !Store.dirty.deleted[id]), fresh: L.length - old.length };
  },
  async open() {
    const H = Progress.open('Procurando anexos sem uso', { phase: 'Lendo as notas', delay: 300 }); let R, items = [], cloud = [];
    try {
      R = await this.scan((i, n) => H.set({ done: i, total: n }));
      for (const id of R.here) { const b = await Store.getBlob(id); if (b) items.push({ id, size: b.size || 0, pdf: b.type === 'application/pdf', t: this.when(id), on: true }); }
      if (R.gone.length && Drive.configured() && Drive.hasAuth() && navigator.onLine) { H.set({ phase: 'Olhando o Drive' }); try { const ids = new Map(R.gone.map((id) => [Drive.entry('b:' + id).id, id])); cloud = (await Drive.query("appProperties has { key='traco' and value='blob' }")).filter((f) => ids.has(f.id)).map((f) => ({ id: ids.get(f.id), size: +f.size || 0 })); } catch (e) { console.warn('anexos no Drive', e); } }
      H.close();
    } catch (e) { logError(e, 'anexos sem uso'); return H.fail('Não deu para conferir: ' + e.message); }
    this.page(items.sort((a, b) => b.size - a.size), cloud);
  },
  page(items, cloud) {
    const P = tyPage('PDFs e imagens sem uso'), pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, sum = (L) => L.reduce((n, x) => n + x.size, 0), cl = { on: false };
    if (!items.length && !cloud.length) { P.lead('Nada para limpar.', 'Todos os PDFs e imagens guardados estão em uso em alguma nota.'); return P; }
    P.lead(items.length ? `${pl(items.length, 'anexo', 'anexos')} no tablet, ${fmtBytes(sum(items))}, sem nenhuma nota usando.` : 'No tablet está tudo em uso.', 'Conferi todas as notas, a Lixeira e os itens copiados. Nada sai antes de você tocar em Apagar; desmarque o que quiser guardar.');
    const txt = el('p', {}), go = P.btn('Apagar', () => this.run(items.filter((x) => x.on), cl.on ? cloud : [], P)), btns = [];
    const paint = () => { const S = items.filter((x) => x.on); txt.textContent = [S.length && `${pl(S.length, 'anexo', 'anexos')} do tablet, ${fmtBytes(sum(S))}`, cl.on && `${pl(cloud.length, 'arquivo', 'arquivos')} do Drive, ${fmtBytes(sum(cloud))}`].filter(Boolean).join(' e ') || 'Nada marcado'; go.disabled = !(S.length || cl.on); for (const [b, o] of btns) b.setAttribute('aria-pressed', String(!!o.on)); if (all) all.textContent = items.every((x) => x.on) ? 'Desmarcar todos' : 'Marcar todos'; };
    const ck = (o, kids, cls = '') => { const b = el('button', { class: 'ty-ck td-p ' + cls, onclick: () => { o.on = !o.on; paint(); } }, el('i', { html: tdSvg('check') }), ...kids); btns.push([b, o]); return b; };
    const all = items.length > 1 ? el('button', { class: 'ty-see td-p', onclick: () => { const v = !items.every((x) => x.on); for (const x of items) x.on = v; paint(); } }) : null; if (all) P.body.append(el('div', {}, all));
    const io = new IntersectionObserver((E) => { for (const e of E) if (e.isIntersecting) { io.unobserve(e.target); q = q.then(() => P.page.isConnected && e.target._f()).catch(() => {}); } }, { root: P.body, rootMargin: '300px' }); let q = Promise.resolve();
    const row = (it) => {
      const th = el('span', { class: 'ty-th' }), nm = el('b', {}, it.pdf ? 'PDF' : 'Imagem'), sm = el('small', {}, `${fmtBytes(it.size)}${it.t ? ', de ' + new Date(it.t).toLocaleDateString('pt-BR') : ''}`), box = el('div', { class: 'ty-pics hidden' }), see = el('button', { class: 'ty-see td-p', 'aria-expanded': 'false', onclick: () => this.look(it, box, see) }, 'Ver');
      const r = el('div', { class: 'ty-it' }, el('div', { class: 'ty-row' }, ck(it, [th, el('span', { class: 'ty-tx' }, nm, sm)], 'ty-gr'), see), box);
      r._f = async () => { try { const V = await this.pics(it, 1, 160); if (V.src[0]) th.append(el('img', { src: V.src[0], alt: '' })); if (V.name) nm.textContent = V.name; if (V.n) sm.textContent = `${pl(V.n, 'página', 'páginas')}, ` + sm.textContent; } catch (_) { nm.textContent = 'Arquivo que não abre'; } }; io.observe(r); return r;
    };
    P.sec('PDFs', items.filter((x) => x.pdf).map(row)); P.sec('Imagens', items.filter((x) => !x.pdf).map(row));
    if (cloud.length) P.sec('Só no Drive', [ck(cl, [el('span', {}, `${pl(cloud.length, 'arquivo antigo', 'arquivos antigos')}, ${fmtBytes(sum(cloud))}`)], 'ty-ln')], 'O app já tirou estes do tablet, quase sempre PDFs de cadernos que foram refeitos. Como não estão aqui, não dá para mostrar a figura. Vão para a lixeira do Drive, que guarda por 30 dias.');
    P.foot(txt, go); paint(); return P;
  },
  /* figuras das primeiras páginas + nome (título do arquivo ou a linha de letra maior da 1ª página) */
  async pics(it, k, w) {
    const blob = await Store.getBlob(it.id), src = [], out = (cv) => { src.push(cv.toDataURL('image/jpeg', 0.8)); cv.width = 0; }, cvOf = (a, b) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(a)); c.height = Math.max(1, Math.round(b)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); return [c, g]; };
    if (!it.pdf) { const bm = await createImageBitmap(blob), s = Math.min(1, w / bm.width), [c, g] = cvOf(bm.width * s, bm.height * s); g.drawImage(bm, 0, 0, c.width, c.height); bm.close(); out(c); return { src, n: 0, name: '' }; }
    const lib = await PdfCache.loadLib(), task = lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }), doc = await task.promise;
    try {
      let name = ''; for (let i = 1; i <= Math.min(k, doc.numPages); i++) { const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: w / v0.width }), [c, g] = cvOf(vp.width, vp.height); await pg.render({ canvasContext: g, viewport: vp }).promise; out(c);
        if (i === 1) { try { const L = (await PdfFind.pageLines(pg)).filter((l) => l[0].trim().length > 3 && !/^(https?:|www\.)/.test(l[0].trim())), h = Math.max(...L.map((l) => l[2])); name = L.filter((l) => l[2] >= h * 0.95).map((l) => l[0].trim()).join(' ').slice(0, 90); } catch (_) { /* sem texto */ } } }
      return { src, n: doc.numPages, name };
    } finally { task.destroy(); }
  },
  async look(it, box, btn) {
    const off = box.classList.toggle('hidden'); btn.setAttribute('aria-expanded', String(!off)); btn.textContent = off ? 'Ver' : 'Esconder'; if (off || box._d) return; box._d = 1;
    try { const V = await this.pics(it, 4, 800); V.src.forEach((s, i) => box.append(el('figure', {}, el('img', { src: s, alt: 'Página ' + (i + 1) }), it.pdf ? el('figcaption', {}, 'Página ' + (i + 1)) : null))); if (V.n > 4) box.append(el('p', {}, `E mais ${V.n - 4} páginas.`)); } catch (_) { box.append(el('p', {}, 'Não deu para abrir este arquivo.')); }
  },
  async run(items, cloud, P) {
    const n = items.length + cloud.length, dr = Drive.configured();
    if (!(await confirmBox(n === 1 ? 'Apagar 1 anexo' : `Apagar ${n} anexos`, 'No tablet eles saem de vez, junto com a cópia em Documentos.' + (dr ? ' No Drive vão para a lixeira, de onde dá para recuperar por 30 dias.' : ' O Drive está desligado: não haverá como recuperar.'), 'Apagar', true))) return;
    const H = Progress.open('Apagando anexos sem uso', { phase: 'Conferindo de novo', delay: 300 });
    try {
      const R = await this.scan(), ok = new Set([...R.here, ...R.gone]); let size = 0, k = 0, kept = 0;
      for (const x of items) { if (!ok.has(x.id)) { kept++; continue; } await Store.dropBlob(x.id); size += x.size; H.set({ done: ++k, total: items.length, phase: 'Apagando' }); }
      let c = 0; for (const x of cloud) if (ok.has(x.id)) { Store.dirty.deleted[x.id] = Date.now(); c++; } await Store.saveDirty(); if (dr) Drive.schedule(); if (typeof LocalBak !== 'undefined') LocalBak.schedule(3000);
      P.close(); H.ok([k && `${fmtBytes(size)} liberados no tablet`, c && `${c} ${c === 1 ? 'arquivo vai' : 'arquivos vão'} para a lixeira do Drive`, kept && `${kept} ficaram porque voltaram a ser usados`].filter(Boolean).join('. '));
    } catch (e) { logError(e, 'anexos sem uso'); H.fail('Parou: ' + e.message); }
  },
};
