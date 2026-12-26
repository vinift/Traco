'use strict';
/* ===== v2.59.0 — Folha: tamanho das páginas (pedido de 26/12/2026: "um pouco maior, o comprimento e a largura, mantendo o zoom da mesma forma") =====
   Medida mostrada = a da folha padrão, 3480 × 4000 (1 quadradinho = 100); no app a largura padrão são 1000 unidades (NW_SCALE).
   • A letra não muda de tamanho: unidade, grade e espessura são as mesmas em qualquer folha, e a nota abre sempre no zoom da folha padrão
     (Editor.homeZ), não no que encaixa a folha na tela.
   • Folha pronta cresce para a DIREITA e para BAIXO, em quadradinhos inteiros: nada escrito sai do lugar e a grade continua encaixada.
   • Diminuir nunca corta escrita: a folha fica do menor tamanho que ainda cabe.
   • Nota que veio do Notewise em outra largura (ex.: A4, 2480) foi esticada para 1000 na importação e a letra ficou maior no mesmo zoom:
     scaleOf acha quanto, pela distância da grade, e `eq` iguala.
   Ficam de fora: PDF, imagem como página, caderno de questões (n.tec) e tela infinita. */
const Sheet = {
  P: [['Padrão', 3480, 4000], ['Alta', 3480, 4900], ['Larga', 4080, 4000], ['Grande', 4080, 5800], ['Extra', 4480, 6300], ['Deitada', 4980, 3500]],
  MIN: [1000, 1000], MAX: [7000, 9000],
  px(u) { return u * NW_SCALE; },
  def() { const s = Store.settings.sheet; return Array.isArray(s) && s[0] > 0 && s[1] > 0 ? [s[0], s[1]] : [3480, 4000]; },
  defPx() { return this.def().map((v) => this.px(v)); },
  /* medida redonda de uma página: a folha pronta mais perto (1,2%), senão o quadradinho inteiro (0,3%), senão de 10 em 10 */
  dim(w, h) {
    const W = w / NW_SCALE, H = h / NW_SCALE, near = (a, b, t = 0.012) => Math.abs(a - b) / b < t, p = this.P.find((x) => near(W, x[1]) && near(H, x[2])); if (p) return [p[1], p[2]];
    return [[W, 80], [H, 0]].map(([v, o]) => { const r = Math.round((v - o) / 100) * 100 + o; return near(v, r, 0.003) ? r : Math.round(v / 10) * 10; });
  },
  label(w, h) { const [a, b] = this.dim(w, h); return `${a} × ${b}`; },
  can(n) { return !!n && n.mode !== 'infinite' && !n.tec && n.pages.some((p) => !p.pdf); },
  first(n) { return n.pages.find((p) => !p.pdf); },
  /* quanto multiplicar para a letra ficar do tamanho das outras notas (1 = já está) */
  scaleOf(n, p) {
    const t = p.template || n.template || {}, u = { 6: 100, 7: 80 }[t.nwDensity]; if (!n.importedFrom || !t.nw || !u || !(t.spacing > 0) || p.pdf || Math.abs(p.w - 1000) > 1) return 1;
    const k = this.px(u) / t.spacing; return Math.abs(k - 1) < 0.03 || k < 0.3 || k > 3 ? 1 : k;
  },
  /* medida nova num eixo: anda em passos de um quadradinho (s) a partir da de agora; `end` = até onde vai a escrita */
  fit(old, to, s, end) { let v = s ? old + Math.round((to - old) / s) * s : to; if (v < old && end > to * 1.02) while (v < end + 4) v += s || end + 4 - v; return Math.abs(v - old) < 0.01 ? old : v; },
  step(t, w) { return t.type === 'custom' ? ((t.spacing || 0) * w) / t.bw : t.center && t.type !== 'blank' ? Math.max(4, +t.spacing || 32) : 0; },
  /* como a página fica (não muda nada aqui) ou null se já está assim. W, H na medida da folha padrão */
  calc(n, p, W, H, eq) {
    if (p.pdf) return null; const k = eq ? this.scaleOf(n, p) : 1, t0 = p.template || n.template || {}; let t = t0, els = p.elements, w = p.w, h = p.h;
    if (k !== 1) {
      const f = { ox: 0, oy: 0, sx: k, sy: k, dx: 0, dy: 0 }; els = els.map((e) => { const x = transformEl(e, f); if (e.frame) x.frame = { ...e.frame, w: (e.frame.w || 0) * k, r: (e.frame.r || 0) * k, pad: (e.frame.pad || 0) * k }; return x; });
      w *= k; h *= k; t = { ...t0, spacing: t0.spacing * k, thickness: (t0.thickness || 1) * k }; if (t0.dy) t.dy = t0.dy * k;
    }
    const cus = t.type === 'custom', s = this.step(t, w), b = els.length ? bboxUnion(els) : null;
    const nw = this.fit(w, this.px(W), s, b ? b.x + b.w : 0), nh = this.fit(h, this.px(H), s, b ? b.y + b.h : 0);
    if (k === 1 && nw === w && nh === h) return null; if (cus && (nw !== w || nh !== h)) t = this.growCustom(t, w, h, nw, nh);
    const o = { id: p.id, w: nw, h: nh, k }; if (t !== t0) o.template = t; if (k !== 1) { o.elements = els; if (p.ocr) { const z = (v) => Math.round(v * k); o.ocr = { ...p.ocr, lines: (p.ocr.lines || []).map((l) => ({ ...l, x: z(l.x), y: z(l.y), w: z(l.w), h: z(l.h) })) }; } } return o;
  },
  /* modelo importado de PDF tem as linhas em posições fixas: continuam onde estão e as que faltam entram no mesmo espaçamento */
  growCustom(t, w0, h0, w1, h1) {
    const k = w0 / t.bw, B0 = [t.bw, h0 / k], B1 = [w1 / k, h1 / k], s = t.spacing || 30, n = { ...t, bw: B1[0], bh: B1[1] };
    const more = (L, get, mk, ax) => { if (L.length < 3) return L; const last = L[L.length - 1], v0 = get(last), mg = Math.max(0, B0[ax] - v0), out = L.filter((x) => get(x) <= B1[ax] - Math.min(mg, s) * 0.5); for (let v = v0 + s; v <= B1[ax] - mg + 0.5; v += s) out.push(mk(last, v)); return out; };
    const ext = (v, ax) => (v > B0[ax] * 0.9 ? v + B1[ax] - B0[ax] : Math.min(v, B1[ax]));
    if (t.hl) n.hl = more(t.hl, (l) => l.y, (l, v) => ({ ...l, y: v }), 1).map((l) => ({ ...l, x2: ext(l.x2, 0) })); if (t.vl) n.vl = more(t.vl, (l) => l.x, (l, v) => ({ ...l, x: v }), 0).map((l) => ({ ...l, y2: ext(l.y2, 1) }));
    if (t.dots) n.dots = { ...t.dots, xs: more(t.dots.xs, (v) => v, (_, v) => v, 0), ys: more(t.dots.ys, (v) => v, (_, v) => v, 1) }; return n;
  },
  KEYS: ['w', 'h', 'template', 'elements', 'ocr'],
  /* o que muda e como estava (para desfazer): [[antes…], [depois…]], só com as chaves que mudam */
  diff(n, W, H, { ids = null, eq = false } = {}) {
    const b = []; for (const p of n.pages) { if (ids && !ids.has(p.id)) continue; const o = this.calc(n, p, W, H, eq); if (!o) continue; b.push(o); } return [this.before(n, b), b];
  },
  before(n, L) { return L.map((o) => { const p = n.pages.find((x) => x.id === o.id) || {}, was = { id: o.id, k: 1 / o.k }; for (const x of this.KEYS) if (x in o) was[x] = p[x] === undefined ? null : p[x]; return was; }); },
  /* escreve os valores nas páginas e no sumário */
  write(n, L) {
    for (const o of L) { const p = n.pages.find((x) => x.id === o.id); if (!p) continue; for (const x of this.KEYS) if (x in o) { if (o[x] === null && x !== 'template') delete p[x]; else p[x] = o[x]; }
      if (o.k !== 1 && n.toc) for (const t of n.toc) if (t.pg === p.id && t.r) t.r = t.r.map((v) => v * o.k); }
  },
  /* nota aberta: a página da tela fica parada no lugar e o zoom não muda */
  put(L) {
    const E = Editor, n = E.note, i = Math.max(0, E.currentPageIndex()), o = E.layout[i], x = E.cam.x - o.x, y = E.cam.y - o.y, m = L.find((q) => n.pages[i] && q.id === n.pages[i].id), k = m ? m.k : 1;
    E.sel = null; this.write(n, L); E.computeLayout(); const q = E.layout[i]; E.cam.x = q.x + x * k; E.cam.y = q.y + y * k; E.clampCam(); E.requestRender(); if (typeof PageManager !== 'undefined' && PageManager.root) PageManager.render();
  },
  live(W, H, o) { const [a, b] = this.diff(Editor.note, W, H, o); if (!b.length) return 0; Editor.opBegin(); this.put(b); Editor.curOp.changes.push({ k: 'size', a, b }); Editor.opCommit(); return b.length; },

  /* ---------- escolher o tamanho (nota nova, folha e modelo, configurações, notas que já existem) ---------- */
  picker(W, H, on) {
    const root = el('div', { class: 'sz' }), cards = el('div', { class: 'sz-cards' }), info = el('p', { class: 'sz-info', role: 'status' }), F = 62 / 5800, set = (a, b) => { W = clamp(Math.round(a / 10) * 10, this.MIN[0], this.MAX[0]); H = clamp(Math.round(b / 10) * 10, this.MIN[1], this.MAX[1]); paint(); on && on(W, H); };
    const st = (name, get, put) => { const i = el('input', { type: 'number', inputmode: 'numeric', step: 100, 'aria-label': name }); i.addEventListener('change', () => put(+i.value || get())); const b = (ic, d, t) => el('button', { type: 'button', class: 'sz-pm', title: t, 'aria-label': t, onclick: () => put(get() + d * 100) }, iconEl(ic)); return { i, el: el('div', { class: 'sz-st' }, el('span', {}, name), b('minus', -1, name + ': um quadradinho a menos'), i, b('plus', 1, name + ': um quadradinho a mais')) }; };
    const sw = st('Largura', () => W, (v) => set(v, H)), sh = st('Altura', () => H, (v) => set(W, v));
    const paint = () => {
      const cus = !this.P.some((p) => p[1] === W && p[2] === H); sw.i.value = W; sh.i.value = H;
      cards.replaceChildren(...[...this.P, ...(cus ? [['Sua medida', W, H]] : [])].map(([n, w, h]) => el('button', { type: 'button', class: 'sz-c' + (w === W && h === H ? ' on' : ''), 'aria-pressed': String(w === W && h === H), onclick: () => set(w, h) }, el('span', { class: 'sz-pg' }, el('i', { style: { width: Math.min(70, w * F) + 'px', height: Math.min(70, h * F) + 'px' } })), el('b', {}, n), el('small', {}, `${w} × ${h}`))));
      const r = Math.max(W, H) / Math.min(W, H), a4 = Math.abs(r / Math.SQRT2 - 1) < 0.02, out = Math.round((1 - 3480 / W) * 100);
      info.textContent = 'A letra fica do mesmo tamanho. ' + (out > 1 ? `No zoom de sempre, ${out}% da largura passa da tela: role para o lado para chegar lá. ` : 'Cabe na largura da tela no zoom de sempre. ') + (a4 ? 'Impresso, enche uma folha A4.' : r < Math.SQRT2 ? (W > H ? 'Impresso em A4 deitado, sobra margem em cima e embaixo.' : 'Impresso em A4, sobra margem em cima e embaixo.') : 'Impresso em A4, sobra margem dos lados.');
      if (W > H && !a4 && r > Math.SQRT2) info.textContent = info.textContent.replace('sobra margem dos lados', 'deitado, sobra margem em cima e embaixo'); if (W > H && !a4 && r < Math.SQRT2) info.textContent = info.textContent.replace('sobra margem em cima e embaixo', 'sobra margem dos lados');
    };
    root.append(cards, el('div', { class: 'sz-row' }, sw.el, sh.el), info); paint(); return { el: root, get: () => [W, H], set };
  },
  field(pk, label = 'Tamanho da folha') { return el('div', { class: 'field' }, el('label', {}, label), pk.el); },
  eqRow(txt, val, on) { const i = el('input', { type: 'checkbox' }); i.checked = val; i.addEventListener('change', () => on(i.checked)); return el('label', { class: 'sz-eq' }, el('span', {}, el('b', {}, 'Igualar o tamanho da letra'), el('small', {}, txt)), el('span', { class: 'switch' }, i, el('span'))); },

  swRow(name, txt, val, on) { const i = el('input', { type: 'checkbox' }); i.checked = val; i.addEventListener('change', () => on(i.checked)); return Object.assign(el('label', { class: 'sz-eq' }, el('span', {}, el('b', {}, name), el('small', {}, txt)), el('span', { class: 'switch' }, i, el('span'))), { set: (v) => { i.checked = v; } }); },
  JOIN: ['Juntar o conteúdo nas folhas', 'O que está nas folhas de baixo sobe para encher a folha. Nenhuma seção é partida e cada linha continua na mesma linha da grade'], /* v2.61 (reflow.js) */

  /* ---------- notas que já existem: escolher a pasta e o tamanho, ver quantas mudam, aplicar (com desfazer) ---------- */
  inFolder(fid) { if (!fid) return null; const S = new Set([fid]); for (let ch = 1; ch;) { ch = 0; for (const f of Store.folders) if (f.parentId && S.has(f.parentId) && !S.has(f.id)) { S.add(f.id); ch = 1; } } return S; },
  async bulk(folder = null) {
    let eq = true, join = true, [W, H] = this.def(), tok = 0, R = null; const S0 = el('select', {}, el('option', { value: '' }, 'Todas as notas'), ...Library.folderTreeOptions().map(([id, n]) => el('option', { value: id }, n))), sum = el('p', { class: 'sz-sum', role: 'status' }, 'Contando…'), eqBox = el('div', {}), bkBox = el('div', {}), jnRow = this.swRow(...this.JOIN, true, (v) => { join = v; look(); }); S0.value = folder || '';
    const metas = new Map(), look = async () => {
      const my = ++tok, set = this.inFolder(S0.value), out = { ids: [], pages: 0, same: 0, eq: 0, skip: 0, back: [] };
      for (const h of Object.values(Store.heads)) { if (set && !set.has(h.folderId)) continue; if (h.qb || h.mode === 'infinite') { out.skip++; continue; }
        if (!metas.has(h.id)) { const n = await DB.get('notes', h.id); metas.set(h.id, n ? { mode: n.mode, tec: n.tec ? 1 : 0, importedFrom: n.importedFrom, rf: n.rf ? 1 : 0, to: (n.rf && n.rf.to) || n.rfx, template: n.template, pages: n.pages.map((p) => ({ pdf: p.pdf ? 1 : 0, w: p.w, h: p.h, template: p.template })) } : null); if (my !== tok) return; }
        const n = metas.get(h.id); if (!this.can(n)) { out.skip++; continue; } const k = n.pages.some((p) => this.scaleOf(n, p) !== 1); if (k) out.eq++; if (n.rf) out.back.push(h.id);
        const c = n.pages.filter((p) => !p.pdf && ((eq && this.scaleOf(n, p) !== 1) || ((s) => this.fit(p.w, this.px(W), s, 0) !== p.w || this.fit(p.h, this.px(H), s, 0) !== p.h)(this.step(p.template || n.template || {}, p.w)))).length, own = n.pages.filter((p) => !p.pdf).length, jn = join && own > 1 && n.to !== W + 'x' + H; if (c || jn) { out.ids.push(h.id); out.pages += jn ? own : c; } else out.same++; }
      R = out; const q = (n, a, b) => `${n} ${n === 1 ? a : b}`; sum.replaceChildren(el('b', {}, out.ids.length ? `${q(out.ids.length, 'nota muda', 'notas mudam')}, ${q(out.pages, 'folha', 'folhas')}` : 'Nenhuma nota para mudar'), el('span', {}, [out.same ? q(out.same, 'já está assim', 'já estão assim') : '', out.skip ? q(out.skip, 'fica de fora', 'ficam de fora') + ' (cadernos de questões, PDFs, imagens e tela infinita)' : ''].filter(Boolean).join('. ')));
      bkBox.replaceChildren(...(out.back.length ? [el('button', { type: 'button', class: 'sz-back td-p', onclick: () => { const m = body.closest('.modal-back'); [...m.querySelectorAll('.mf .btn')][0].click(); Reflow.many(out.back, W, H, { undo: true, eq }); } }, iconEl('undo'), `${q(out.back.length, 'nota pode voltar', 'notas podem voltar')} às folhas de antes`)] : []));
      eqBox.replaceChildren(...(out.eq ? [this.eqRow(`${q(out.eq, 'nota veio', 'notas vieram')} de uma folha de outra largura e a letra está maior ou menor que nas outras`, eq, (v) => { eq = v; look(); })] : [])); if (btn()) btn().disabled = !out.ids.length;
    };
    const pk = this.picker(W, H, (a, b) => { W = a; H = b; look(); }), body = el('div', {}, el('p', { class: 'sz-lead' }, 'A folha cresce para a direita e para baixo, e nada escrito é cortado. Experimente numa pasta antes de mudar tudo.'), el('div', { class: 'field' }, el('label', {}, 'Onde'), S0), this.field(pk), jnRow, eqBox, sum, bkBox), btn = () => { const m = body.closest('.modal'); return m && m.querySelector('.btn.primary'); };
    S0.addEventListener('change', look); const P = openModal({ title: 'Folha das notas que já existem', body, wide: true, buttons: [{ label: 'Cancelar', value: false }, { label: 'Mudar', cls: 'primary', value: true }] }); look(); if (!(await P) || !R || !R.ids.length) return; if (join) return Reflow.many(R.ids, W, H, { eq }); await this.runBulk(R.ids, W, H, eq);
  },
  async runBulk(ids, W, H, eq) {
    const old = [], H0 = Progress.open('Mudando as folhas', { unit: 'notas', delay: 400 }); let i = 0, big = 0;
    try { for (const id of ids) { const L = await this.noteTo(id, (n) => this.diff(n, W, H, { eq })); if (L) { old.push([id, L.a]); big += L.b.filter((o) => o.w > this.px(W) * 1.02 + 30 || o.h > this.px(H) * 1.02 + 30).length; } H0.set({ done: ++i, total: ids.length }); } } catch (e) { logError(e, 'tamanho da folha'); H0.fail('Parou no meio: ' + e.message); }
    if (H0.st !== 'bad') H0.close(); Library.render(); if (!old.length) return;
    Today.snack(`${old.length} ${old.length === 1 ? 'nota mudou' : 'notas mudaram'} de folha` + (big ? `; ${big} ${big === 1 ? 'folha ficou maior' : 'folhas ficaram maiores'} para não cortar a escrita` : ''), async () => { for (const [id, a] of old) await this.noteTo(id, () => [null, a]); Library.render(); });
  },
  /* muda uma nota guardada (ou a que está aberta), com o lugar de leitura junto. `updated` não muda: a ordem de "Abertas por último" fica igual */
  async noteTo(id, get) {
    const open = Editor.note && Editor.note.id === id ? Editor.note : null, mem = !open && typeof SplitView !== 'undefined' && SplitView.mem.get(id), n = open || (mem && mem.note) || (await Store.getNote(id)); if (!n) return null;
    const b = get(n)[1]; if (!b.length) return null; const a = this.before(n, b); if (open) { Editor.opBegin(); this.put(b); Editor.curOp.changes.push({ k: 'size', a, b }); Editor.opCommit(); return { a, b }; }
    const g = pageGap(n), tops = () => { let y = 0; return n.pages.map((p) => { const o = { y, w: p.w }; y += p.h + g; return o; }); }, T0 = tops(); this.write(n, b); const T1 = tops(), V = (await DB.get('meta', 'views')) || {}, by = new Map(b.map((o) => [o.id, o.k]));
    const mv = (v) => { if (!v || v.x == null) return v; let j = v.page ?? T0.findIndex((o, q) => !T0[q + 1] || T0[q + 1].y > v.y + 40); j = clamp(j, 0, T0.length - 1); const k = by.get(n.pages[j].id) || 1; return { ...v, x: -T1[j].w / 2 + (v.x + T0[j].w / 2) * k, y: T1[j].y + (v.y - T0[j].y) * k }; };
    n.view = mv(n.view); if (V[id]) { V[id] = mv(V[id]); await DB.put('meta', V, 'views'); } await Store.putNote(n); const th = await makeThumb(n); if (th) await Store.setThumb(id, th); return { a, b };
  },
};
