'use strict';
/* ===== Tabelas: células, linhas, colunas, mesclagem — e a escrita acompanha as células ===== */
const Tables = {
  /* ===== v2.6: tabela nova (tv 2). e.cells = {'r,c': {t: célula de título, f: cor, x: removida}} na célula de ORIGEM (canto da
     mesclagem); e.tc = cor das células de título (padrão = tom da borda). As antigas (hRow/hCol/hOff/tParts/hColor/cellFill) viram
     isto em up() — ao abrir a nota (upNote) e, para desenhar, na hora (com cache). */
  _up: new WeakMap(), _inf: new WeakMap(), GRIP: 9,
  up(e) {
    if (!e || e.type !== 'table' || e.tv === 2) return e; let n = this._up.get(e); if (n) return n;
    const R = e.rows, C = e.cols, cells = {}, put = (r, c, o) => { if (r < 0 || c < 0 || r >= R || c >= C) return; const k = r + ',' + c; cells[k] = { ...(cells[k] || {}), ...o }; };
    for (const [k, v] of Object.entries(e.cellFill || {})) { const [r, c] = k.split(',').map(Number); put(r, c, { f: v }); }
    const H = e.hOff || { r: 0, c: 0 }, hr = Math.min(H.r || 0, R - 1), hc = Math.min(H.c || 0, C - 1), P = e.tParts || {}, fo = P.f ? 1 : 0;
    if (e.hRow) for (let c = hc; c < C; c++) put(hr, c, { t: 1 });
    if (e.hCol) for (let r = e.hRow ? hr + 1 : hr; r < R - fo; r++) put(r, hc, { t: 1 });
    if (P.t) put(0, 0, { t: 1 }); if (P.f) put(R - 1, 0, { t: 1 }); if (P.s) put(P.t ? 1 : 0, 0, { t: 1 });
    n = { ...e, tv: 2, cells }; if (e.hColor) n.tc = e.hColor; for (const k of ['hRow', 'hCol', 'hOff', 'tParts', 'hColor', 'cellFill']) delete n[k];
    this._up.set(e, n); return n;
  },
  upNote(note) { let ch = 0; for (const p of (note && note.pages) || []) p.elements.forEach((e, i) => { if (e.type === 'table' && e.tv !== 2) { p.elements[i] = this.up(e); ch++; } }); return ch; },
  /* grade de origens (own[r][c] = chave da célula de origem), blocos (célula ou mesclagem) e removidas */
  info(e) {
    let I = this._inf.get(e); if (I) return I; const R = e.rows, C = e.cols, own = [];
    for (let r = 0; r < R; r++) { const row = []; for (let c = 0; c < C; c++) row.push(r + ',' + c); own.push(row); }
    for (const m of e.merges || []) { const k = m.r + ',' + m.c; for (let r = m.r; r < Math.min(R, m.r + m.rs); r++) for (let c = m.c; c < Math.min(C, m.c + m.cs); c++) own[r][c] = k; }
    const cells = e.cells || {}, gone = new Set(), blocks = new Map();
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const k = own[r][c], b = blocks.get(k); if (!b) blocks.set(k, { k, r, c, r2: r, c2: c }); else { b.r2 = Math.max(b.r2, r); b.c2 = Math.max(b.c2, c); } }
    for (const k of blocks.keys()) if (cells[k] && cells[k].x) gone.add(k);
    I = { own, gone, blocks, cells }; this._inf.set(e, I); return I;
  },
  guide() { const g = Store.settings.tableGuide || {}; return { on: g.on !== false, pos: g.pos ?? 0.68, op: g.op ?? 0.28 }; },
  /* v2.58.0: linhas de escrita da célula. cells[k].ln = altura de cada guia (fração 0–1 da célula); sem ln = uma, na altura das Configurações.
     Em partes iguais quando ele escolhe no botão; onde ele escreveu quando a linha nasce da escrita. gw = quanto a linha da tabela cresceu para caber (volta ao tirar) */
  LMAX: 4,
  lnOf(o) { return o && o.ln && o.ln.length ? o.ln : [this.guide().pos]; },
  gys(I, g, bl) { const y0 = g.ys[bl.r], h = g.ys[bl.r2 + 1] - y0; return this.lnOf(I.cells[bl.k]).map((f) => y0 + h * f); },
  guidePad: (w) => Math.min(8, w * 0.1), /* a guia começa e acaba a esta distância das bordas da célula */
  lineOf(ys, cy) { let i = 0; while (i < ys.length - 1 && cy > ys[i] + 0.3 * (ys[i + 1] - ys[i])) i++; return i; }, /* a letra fica em cima da guia dela */
  evenLn(n) { const p = this.guide().pos; return Array.from({ length: n }, (_, i) => (i + p) / n); },
  /* a linha r da tabela muda de altura sem tirar do lugar as guias das células com mais de uma linha (o espaço novo fica embaixo) */
  growRow(u, r, h) {
    const I = this.info(u), g0 = tableGrid(u), n = this.resizeRow(u, r, h), g1 = tableGrid(n); let cells = null;
    for (const bl of I.blocks.values()) { const o = I.cells[bl.k]; if (!o || !o.ln || r < bl.r || r > bl.r2) continue; const k = (g0.ys[bl.r2 + 1] - g0.ys[bl.r]) / (g1.ys[bl.r2 + 1] - g1.ys[bl.r]); cells = cells || { ...u.cells }; cells[bl.k] = { ...o, ln: o.ln.map((f) => f * k) }; }
    return cells ? { ...n, cells } : n;
  },
  /* desenho: fundos → linhas (célula removida não tem borda própria; embaixo do título a linha é mais grossa) → guia de escrita
     (só na tela, nunca no PDF/imagem: RENDER_PRINT) → botãozinho do canto (tocar seleciona a tabela) */
  draw(ctx, e0, only) {
    const e = this.up(e0), P = this.drawing(e), fade = e.fade && e.fade.c;
    if (only !== 'lines') for (const f of P.fills) { ctx.fillStyle = f.t && fade ? this.titleGrad(ctx, e, f.c) || f.c : f.c; ctx.fillRect(f.x, f.y, f.w, f.h); }
    if (only === 'fills') return;
    const seg = (L) => { const q = new Path2D(); for (const [x1, y1, x2, y2] of L) { q.moveTo(x1, y1); q.lineTo(x2, y2); } return q; };
    ctx.strokeStyle = fade ? Fades.grad(ctx, e.fade, e.x, e.y, e.w, e.h) : P.bc; ctx.lineCap = 'square'; ctx.lineWidth = P.bw; ctx.stroke(seg(P.thin));
    if (P.thick.length) { ctx.lineWidth = P.bw2; ctx.lineCap = 'butt'; ctx.stroke(seg(P.thick)); }
    if (RENDER_PRINT) return;
    if (P.guides.length) { ctx.save(); ctx.globalAlpha = P.gop; ctx.lineWidth = P.gw; ctx.lineCap = 'round'; ctx.stroke(seg(P.guides)); ctx.restore(); }
    if (P.grip) { ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = P.bc; ctx.beginPath(); ctx.roundRect(...P.grip, 2.5); ctx.fill(); ctx.restore(); }
  },
  /* v2.57: tabela em degradê → o título também, no tom claro dele */
  titleGrad(ctx, e, f) { const q = /^rgba\(.*,([\d.]+)\)$/.exec(f); return q && Fades.grad(ctx, { ...e.fade, c: e.fade.c.map((c) => this.tone(c, +q[1])) }, e.x, e.y, e.w, e.h); },
  /* v2.70.0: as peças do desenho (fundos, linhas finas e grossas, guias, botãozinho), uma conta só para a tela (draw) e para o Android (NatInk.table) */
  drawing(e) {
    const g = tableGrid(e), I = this.info(e), R = e.rows, C = e.cols, bw = e.bw || 1, bc = e.bc || '#7c3aed', cl = I.cells, tc = e.tc || this.tone(bc, 0.18), xs = g.xs, ys = g.ys, pres = (k) => k != null && !I.gone.has(k), isT = (k) => pres(k) && cl[k] && cl[k].t;
    const fills = [], thin = [], thick = [], guides = [], add = (L, x1, y1, x2, y2) => { const q = L[L.length - 1]; if (q && (y1 === y2 && q[1] === y1 && q[3] === y1 && q[2] === x1 || x1 === x2 && q[0] === x1 && q[2] === x1 && q[3] === y1)) { q[2] = x2; q[3] = y2; } else L.push([x1, y1, x2, y2]); }; /* trechos seguidos viram um só */
    for (const b of I.blocks.values()) { if (!pres(b.k)) continue; const o = cl[b.k] || {}, f = o.f || (o.t ? tc : e.fill); if (f) fills.push({ x: xs[b.c], y: ys[b.r], w: xs[b.c2 + 1] - xs[b.c], h: ys[b.r2 + 1] - ys[b.r], c: f, t: !!o.t }); }
    for (let i = 0; i <= R; i++) for (let j = 0; j < C; j++) { const a = i > 0 ? I.own[i - 1][j] : null, b = i < R ? I.own[i][j] : null; if (a === b || (!pres(a) && !pres(b))) continue; add(isT(a) && !isT(b) ? thick : thin, xs[j], ys[i], xs[j + 1], ys[i]); }
    for (let j = 0; j <= C; j++) for (let i = 0; i < R; i++) { const a = j > 0 ? I.own[i][j - 1] : null, b = j < C ? I.own[i][j] : null; if (a === b || (!pres(a) && !pres(b))) continue; add(thin, xs[j], ys[i], xs[j], ys[i + 1]); }
    const G = this.guide(); if (G.on && G.op > 0) for (const b of I.blocks.values()) { if (!pres(b.k)) continue; const x0 = xs[b.c], x1 = xs[b.c2 + 1], pad = this.guidePad(x1 - x0); for (const y of this.gys(I, g, b)) guides.push([x0 + pad, y, x1 - pad, y]); }
    const s = this.GRIP; return { fills, thin, thick, guides, bw, bc, bw2: Math.max(bw * 2.2, bw + 1.2), gop: G.op, gw: Math.max(0.6, Math.min(1, bw * 0.5)), grip: e.rot ? null : [e.x - s - 4, e.y - s - 4, s, s] };
  },
  /* v2.6: duplicar linhas/colunas (estrutura: tamanho, título, cor, mesclagens de dentro; sem a escrita) logo depois delas */
  dupRows(e, r1, r2) {
    e = this.up(e); const k = r2 - r1 + 1, res = this.insertRows(e, r2 + 1, k), n = res.n, { rh } = this.dims(e);
    for (let i = 0; i < k; i++) n.rowH[r2 + 1 + i] = rh[r1 + i]; n.h = e.h + rh.slice(r1, r2 + 1).reduce((a, b) => a + b, 0);
    for (const key of Object.keys(n.cells)) { const r = +key.split(',')[0]; if (r > r2 && r <= r2 + k) delete n.cells[key]; }
    for (const [key, v] of Object.entries(e.cells || {})) { const [r, c] = key.split(',').map(Number); if (r >= r1 && r <= r2) n.cells[r + k + ',' + c] = { ...v }; }
    for (const m of e.merges || []) if (m.r >= r1 && m.r + m.rs - 1 <= r2) n.merges.push({ ...m, r: m.r + k });
    return { ...res, tsel: { r1: r2 + 1, r2: r2 + k } };
  },
  dupCols(e, c1, c2) {
    e = this.up(e); const k = c2 - c1 + 1, res = this.insertCols(e, c2 + 1, k), n = res.n, { cw } = this.dims(e);
    for (let i = 0; i < k; i++) n.colW[c2 + 1 + i] = cw[c1 + i]; n.w = e.w + cw.slice(c1, c2 + 1).reduce((a, b) => a + b, 0);
    for (const key of Object.keys(n.cells)) { const c = +key.split(',')[1]; if (c > c2 && c <= c2 + k) delete n.cells[key]; }
    for (const [key, v] of Object.entries(e.cells || {})) { const [r, c] = key.split(',').map(Number); if (c >= c1 && c <= c2) n.cells[r + ',' + (c + k)] = { ...v }; }
    for (const m of e.merges || []) if (m.c >= c1 && m.c + m.cs - 1 <= c2) n.merges.push({ ...m, c: m.c + k });
    return { ...res, tsel: { c1: c2 + 1, c2: c2 + k } };
  },
  /* v2.6: arrastar linhas/colunas selecionadas para outro lugar (to = divisão de destino, 0..rows). A escrita vai junto (relayout). */
  moveLines(e, axis, a1, a2, to) {
    e = this.up(e); const N = axis === 'r' ? e.rows : e.cols, k = a2 - a1 + 1; if (to >= a1 && to <= a2 + 1) return null;
    const cross = (m) => { const s = axis === 'r' ? m.r : m.c, l = axis === 'r' ? m.rs : m.cs, b = s + l - 1; const at = (x) => s < x && b >= x; return l > 1 && (at(a1) || at(a2 + 1) || at(to)); };
    if ((e.merges || []).some(cross)) return { err: 'Tem célula mesclada atravessando: desfaça a mesclagem para mover' };
    const rest = []; for (let i = 0; i < N; i++) if (i < a1 || i > a2) rest.push(i);
    const pos = rest.filter((i) => i < to).length, order = [...rest.slice(0, pos), ...Array.from({ length: k }, (_, i) => a1 + i), ...rest.slice(pos)];
    const map = Array(N); order.forEach((old, ni) => { map[old] = ni; });
    const { cw, rh } = this.dims(e), id = this.ident(axis === 'r' ? e.cols : e.rows);
    const n = axis === 'r' ? this.remap(e, map, id, e.rows, e.cols) : this.remap(e, id, map, e.rows, e.cols);
    if (axis === 'r') { n.rowH = order.map((i) => rh[i]); n.colW = cw; } else { n.colW = order.map((i) => cw[i]); n.rowH = rh; }
    const n1 = map[a1]; return { n, rowMap: axis === 'r' ? map : null, colMap: axis === 'r' ? null : map, tsel: axis === 'r' ? { r1: n1, r2: n1 + k - 1 } : { c1: n1, c2: n1 + k - 1 } };
  },
  /* linha/coluna nova copia "título" (e a cor dele) quando fica entre títulos ou depois do último — ex.: coluna nova numa linha de cabeçalho */
  inherit(e, n, axis, at, count) {
    const I = this.info(this.up(e)), cl = I.cells, N = axis === 'r' ? e.cols : e.rows, L = axis === 'r' ? e.rows : e.cols; if (at < 0 || (!at && L < 2)) return; /* v2.66: na borda de cima/esquerda vale a dupla vizinha (coluna nova à esquerda entra no cabeçalho) */
    const get = (i, j) => { const k = axis === 'r' ? I.own[i][j] : I.own[j][i]; return !I.gone.has(k) && cl[k] && (cl[k].t || cl[k].ln || cl[k].al) ? cl[k] : null; };
    const inM = new Set(); for (const m of n.merges || []) for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) if (r !== m.r || c !== m.c) inM.add(r + ',' + c);
    for (let j = 0; j < N; j++) { const a = get(at ? at - 1 : 0, j), b = at < L ? get(at || 1, j) : a; if (!a || !b) continue;
      for (let q = 0; q < count; q++) { const k = axis === 'r' ? at + q + ',' + j : j + ',' + (at + q); if (!inM.has(k)) { const o = {}; if (a.t && b.t) { o.t = 1; if (a.f) o.f = a.f; } if (a.ln && b.ln) o.ln = a.ln.slice(); /* v2.58 */ if (a.al && a.al === b.al) o.al = a.al; /* v2.73 */ if (o.t || o.ln || o.al) n.cells[k] = o; } } }
  },
  dims(e) {
    const cw0 = e.colW && e.colW.length === e.cols ? e.colW : Array(e.cols).fill(1), rh0 = e.rowH && e.rowH.length === e.rows ? e.rowH : Array(e.rows).fill(1);
    const sw = cw0.reduce((a, b) => a + b, 0) || 1, sh = rh0.reduce((a, b) => a + b, 0) || 1;
    return { cw: cw0.map((v) => (v * e.w) / sw), rh: rh0.map((v) => (v * e.h) / sh) };
  },
  cellAt(e, x, y) {
    if (e.rot) { const c = rawCenter(e); [x, y] = rotPt(x, y, c.x, c.y, -e.rot); }
    const g = tableGrid(e); if (x < g.xs[0] || x > g.xs[e.cols] || y < g.ys[0] || y > g.ys[e.rows]) return null;
    let c = 0, r = 0; while (c < e.cols - 1 && x > g.xs[c + 1]) c++; while (r < e.rows - 1 && y > g.ys[r + 1]) r++;
    return { r, c };
  },
  norm(r1, c1, r2, c2) { return { r1: Math.min(r1, r2), c1: Math.min(c1, c2), r2: Math.max(r1, r2), c2: Math.max(c1, c2) }; },
  expand(e, rg) { // inclui mesclagens que cruzam a seleção
    let { r1, c1, r2, c2 } = rg, changed = true;
    while (changed) {
      changed = false;
      for (const m of e.merges || []) {
        const mr2 = m.r + m.rs - 1, mc2 = m.c + m.cs - 1;
        if (m.r <= r2 && mr2 >= r1 && m.c <= c2 && mc2 >= c1 && (m.r < r1 || mr2 > r2 || m.c < c1 || mc2 > c2)) { r1 = Math.min(r1, m.r); c1 = Math.min(c1, m.c); r2 = Math.max(r2, mr2); c2 = Math.max(c2, mc2); changed = true; }
      }
    }
    return { r1, c1, r2, c2 };
  },
  rect(e, rg) { const g = tableGrid(e); return { x: g.xs[rg.c1], y: g.ys[rg.r1], w: g.xs[rg.c2 + 1] - g.xs[rg.c1], h: g.ys[rg.r2 + 1] - g.ys[rg.r1] }; },
  attached(page, e, exclude = new Set()) { // escrita e itens cujo centro está dentro da tabela
    const out = [];
    for (const x of page.elements) {
      if (x === e || x.type === 'table' || uiTag(x) || exclude.has(x.id)) continue; /* v2.48.1: Certo/Errado marcado, resultado e linha do rascunho do caderno não são da tabela (iam junto ao mover) */
      if (e.noAtt && e.noAtt.includes(x.id)) continue; /* v1.44.2: estava na página antes de a tabela chegar por cima — não é dela */
      const b = elBBox(x); let cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (e.rot) { const c = rawCenter(e); [cx, cy] = rotPt(cx, cy, c.x, c.y, -e.rot); }
      if (cx >= e.x && cx <= e.x + e.w && cy >= e.y && cy <= e.y + e.h) out.push(x);
    }
    return out;
  },
  /* v2.77.1: tabela que chegou por cima (movida, colada, duplicada ou que cresceu): o que já estava ali não é dela (noAtt). mine = o que é dela */
  keepOut(els, n, mine) {
    const keep = []; if (!n.rot) for (const x of els) { if (x.type === 'table' || (mine && mine.has(x.id))) continue; const b = elBBox(x), cx = b.x + b.w / 2, cy = b.y + b.h / 2; if (cx >= n.x && cx <= n.x + n.w && cy >= n.y && cy <= n.y + n.h) keep.push(x.id); }
    n = { ...n }; if (keep.length) n.noAtt = keep.slice(0, 2000); else delete n.noAtt; return n;
  },
  /* v2.73.0: lado da escrita na célula: cells[k].al = 'l' | 'c' | 'r' (sem al = nunca alinhada pelo botão; ao arrastar, vale o centro) */
  inkBox(els) { let x1 = Infinity, x2 = -Infinity; for (const e of els) { const b = Align.box(e); if (!b) continue; x1 = Math.min(x1, b.x); x2 = Math.max(x2, b.x + b.w); } return { x: x1, w: x2 - x1 }; }, /* na horizontal, de tinta a tinta */
  /* a escrita de cada célula (uma por linha de escrita): [{bl, els, x, w}]. O que atravessa a célula (linha comprida, chave) fica de fora */
  groups(e, els) {
    const u = this.up(e), I = this.info(u), g = tableGrid(u), by = new Map(); if (u.rot) return [];
    for (const x of els) { const b = elBBox(x), c = b && this.cellAt(u, b.x + b.w / 2, b.y + b.h / 2); if (!c) continue; const bl = I.blocks.get(I.own[c.r][c.c]); if (Math.max(g.xs[bl.c] - b.x, b.x + b.w - g.xs[bl.c2 + 1]) > Math.max(6, b.w * 0.3)) continue;
      const o = I.cells[bl.k], k = bl.k + (o && o.ln ? '|' + this.lineOf(this.gys(I, g, bl), b.y + b.h / 2) : ''); if (!by.has(k)) by.set(k, { bl, els: [] }); by.get(k).els.push(x); }
    return [...by.values()].map((G) => Object.assign(G, this.inkBox(G.els))).filter((G) => isFinite(G.x));
  },
  INK_PAD: 4,
  /* v2.73.0 (pedido de 29/12/2026: "quero diminuir muito a coluna… a escrita não se move junto"): quanto a escrita anda quando a célula muda de largura.
     Esquerda, centro e direita seguem o lado dela; estreitando, ninguém fica para fora se couber. Sem lado guardado, a que está no meio (com folga dos
     dois lados) conta como centro e passa a guardar. Volta {dx: Map id → deslocamento, cells: lados descobertos} ou null */
  follow(oldE, newE, Io, In, go, gn, rowMap, colMap, els, still) {
    const dx = new Map(), got = new Map(); if (oldE.rot || (!colMap && go.xs.length === gn.xs.length && go.xs.every((x, i) => Math.abs(x - go.xs[0] - gn.xs[i] + gn.xs[0]) < 0.01))) return null;
    for (const G of this.groups(oldE, els)) {
      const bo = G.bl; if (bo.k === still) continue; const to = (m, a, b) => { if (!m) return a; for (let i = a; i <= b; i++) if (m[i] >= 0) return m[i]; return -1; };
      const bn = In.blocks.get((In.own[to(rowMap, bo.r, bo.r2)] || [])[to(colMap, bo.c, bo.c2)]); if (!bn || (!colMap && (bn.c !== bo.c || bn.c2 !== bo.c2))) continue; /* a célula que ficou no lugar desta; juntar ou separar não mexe na escrita */
      const a0 = go.xs[bo.c], a1 = go.xs[bo.c2 + 1], b0 = gn.xs[bn.c], b1 = gn.xs[bn.c2 + 1], W0 = a1 - a0, W1 = b1 - b0; if (Math.abs(W1 - W0) < 0.01) continue;
      const m0 = G.x - a0, m1 = a1 - G.x - G.w; let al = (Io.cells[bo.k] || {}).al; if (!al) { const c = Math.min(m0, m1) > W0 * 0.12 && Math.abs(m0 - m1) <= Math.max(3, W0 * 0.05); if (c) al = 'c'; got.set(bn.k, c && got.get(bn.k) !== false); }
      let x = al === 'c' ? (b0 + b1) / 2 - (a0 + a1) / 2 + G.x : al === 'r' ? b1 - m1 - G.w : b0 + m0;
      if (W1 < W0) { const p = this.INK_PAD; if (G.w <= W1 - 2 * p) x = clamp(x, b0 + p, b1 - p - G.w); else x = al === 'r' ? b1 - Math.min(p, Math.max(0, m1)) - G.w : al === 'c' ? (b0 + b1 - G.w) / 2 : b0 + Math.min(p, Math.max(0, m0)); }
      for (const e of G.els) dx.set(e.id, x - G.x);
    }
    return { dx, cells: [...got].filter((q) => q[1]).map((q) => q[0]) };
  },
  /* menor largura de cada célula para caber a escrita dela: [{c, c2, w}] */
  needs(e, els) {
    const u = this.up(e), cl = this.info(u).cells, g = tableGrid(u), P = this.INK_PAD;
    return this.groups(e, els).map((G) => { const al = (cl[G.bl.k] || {}).al, m = al === 'l' ? G.x - g.xs[G.bl.c] : al === 'r' ? g.xs[G.bl.c2 + 1] - G.x - G.w : P; return { c: G.bl.c, c2: G.bl.c2, w: G.w + P + clamp(m, P, 8) }; }); /* do lado guardado, a margem continua inteira: a coluna de números não desalinha */
  },
  /* Reposiciona a escrita: cada item segue a sua célula (rowMap/colMap: índice antigo → novo, -1 = apagado). still = célula em que ele está escrevendo (a tabela cresceu sozinha): a escrita dela não anda */
  relayout(page, oldE, newE, rowMap, colMap, attached, still) {
    const go = tableGrid(oldE), gn = tableGrid(newE), map = new Map(), removed = [], Io = this.info(this.up(oldE)), In = this.info(this.up(newE)); attached = attached || this.attached(page, oldE);
    const sd = rowMap && rowMap.side, rowsOf = (c) => (sd && c >= sd.c1 && c <= sd.c2 ? sd.map : rowMap); /* v2.77: linha só de um lado */
    const F = this.follow(oldE, newE, Io, In, go, gn, rowMap, colMap, attached, still);
    /* v2.58: célula com mais de uma linha de escrita: mudou de altura, cada linha vai com a guia dela */
    const lnDy = (cell, r, c, cy) => { const bo = Io.blocks.get(Io.own[cell.r][cell.c]), bn = In.blocks.get((In.own[r] || [])[c]); if (!bo || !bn) return 0; const a = Io.cells[bo.k], b = In.cells[bn.k]; if (!a || !b || !a.ln || !b.ln || a.ln.length !== b.ln.length) return 0; const p = this.gys(Io, go, bo), q = this.gys(In, gn, bn), i = this.lineOf(p, cy); return q[i] - gn.ys[bn.r] - (p[i] - go.ys[bo.r]); };
    for (const x of attached) {
      const b = elBBox(x); let cell = this.cellAt(oldE, b.x + b.w / 2, b.y + b.h / 2), mr = null, mc = null; if (!cell) continue;
      { const m = (oldE.merges || []).find((q) => cell.r >= q.r && cell.r < q.r + q.rs && cell.c >= q.c && cell.c < q.c + q.cs); /* v1.44.1: célula mesclada (ex.: título) — toda a escrita dela anda junto, presa ao canto da mesclagem (antes cada letra seguia a coluna de baixo e a frase se partia) */
        if (m) { const left = (map, a, n) => { for (let i = a; i < a + n; i++) if (!map || map[i] >= 0) return map ? map[i] : i; return -1; }, R = left(rowsOf(m.c), m.r, m.rs), C = left(colMap, m.c, m.cs); if (R >= 0 && C >= 0) { cell = { r: m.r, c: m.c }; mr = R; mc = C; } } } /* v2.66: apagou a 1ª coluna da mesclagem → a escrita vai para o canto novo dela (antes sumia) */
      const nr = mr != null ? mr : rowMap ? rowsOf(cell.c)[cell.r] : cell.r, nc = mc != null ? mc : colMap ? colMap[cell.c] : cell.c;
      if (nr < 0 || nc < 0 || nr == null || nc == null) { removed.push(x); continue; }
      const fx = F && F.dx.get(x.id), dx = fx != null ? fx : gn.xs[nc] - go.xs[cell.c], dy = gn.ys[nr] - go.ys[cell.r] + lnDy(cell, nr, nc, b.y + b.h / 2);
      if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) map.set(x.id, transformEl(x, { ox: 0, oy: 0, sx: 1, sy: 1, dx, dy }));
    }
    if (F && F.cells.length) { newE = { ...newE, cells: { ...(newE.cells || {}) } }; for (const k of F.cells) newE.cells[k] = { ...(newE.cells[k] || {}), al: 'c' }; }
    map.set(newE.id, newE);
    return { map, removed };
  },
  remap(e, rowMap, colMap, rows, cols) { // mesclagens e células (título/cor/removida) acompanham as mudanças de índice
    e = this.up(e); const n = { ...e };
    n.merges = []; const org = new Map(); /* v2.66: origem antiga → nova; apagar a 1ª coluna (ou linha) de uma mesclagem não tira mais o título/cor dela */
    for (const m of e.merges || []) {
      const rs = []; for (let r = m.r; r < m.r + m.rs; r++) if (rowMap[r] >= 0) rs.push(rowMap[r]);
      const cs = []; for (let c = m.c; c < m.c + m.cs; c++) if (colMap[c] >= 0) cs.push(colMap[c]);
      if (!rs.length || !cs.length) continue;
      const nm = { r: Math.min(...rs), c: Math.min(...cs), rs: Math.max(...rs) - Math.min(...rs) + 1, cs: Math.max(...cs) - Math.min(...cs) + 1 };
      if (nm.rs * nm.cs > 1) n.merges.push(nm); org.set(m.r + ',' + m.c, nm.r + ',' + nm.c);
    }
    n.cells = {};
    for (const [k, v] of Object.entries(e.cells || {})) { const [r, c] = k.split(',').map(Number); if (org.has(k)) n.cells[org.get(k)] = { ...v }; else if (rowMap[r] >= 0 && colMap[c] >= 0) n.cells[rowMap[r] + ',' + colMap[c]] = { ...v }; }
    n.rows = rows; n.cols = cols; return n;
  },
  /* v1.44: estrutura escolhida no painel antes de inserir — linha de título e de rodapé (uma célula de ponta a ponta), coluna única
     à esquerda (uma célula de cima a baixo) e cores do título/cabeçalho. Tudo vira mesclagem + cor por célula (merges/cellFill),
     que inserir/apagar linhas e colunas já reposicionam. Sem nenhuma peça nova, a tabela sai como antes (hRow/hCol). */
  tone(c, a) { const h = String(c || '#7c3aed').replace('#', ''); const v = (i) => parseInt(h.slice(i, i + 2), 16) || 0; return `rgba(${v(0)},${v(2)},${v(4)},${a})`; },
  /* v2.57.0: trocar a cor da tabela muda também título, rodapé e coluna de destaque (a cor deles ficava gravada pronta em cells[k].f/tc e não acompanhava).
     Cada um mantém a força que tinha (claro continua claro) no tom da cor nova; branco fica branco. Cor escolhida à mão numa célula comum não muda. */
  repaint(e, bc, fade) {
    e = this.up(e); const old = hexToRgba(e.bc || '#7c3aed') || { r: 124, g: 58, b: 237 }, L = (q) => 1 - (0.299 * q.r + 0.587 * q.g + 0.114 * q.b) / 255, m = (f) => /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(f || '');
    const tint = (f) => { const q = m(f); if (q) return this.tone(bc, +q[4]); const h = hexToRgba(f); if (!h) return f; const k = L(h); return k < 0.01 ? f : this.tone(bc, r2(clamp((k / Math.max(0.05, L(old))) * h.a, 0.1, 1))); }, mine = (f) => { const q = m(f); return !!q && +q[1] === old.r && +q[2] === old.g && +q[3] === old.b; };
    const cells = {}; for (const [k, o] of Object.entries(e.cells || {})) cells[k] = o.f && (o.t || mine(o.f)) ? { ...o, f: tint(o.f) } : o;
    const n = { ...e, bc, cells }; if (e.tc) n.tc = tint(e.tc); if (fade) n.fade = fade; else delete n.fade; return n;
  },
  build(st) {
    const plain = { cols: st.cols, rows: st.rows, hRow: st.hRow, hCol: st.hCol, bw: st.bw, bc: st.bc, fill: st.fill }; if (st.colW && st.colW.length === st.cols && !st.tSide) plain.colW = st.colW.slice(); /* v2.66 */
    const T = st.tTitle ? 1 : 0, F = st.tFoot ? 1 : 0, Sd = st.tSide ? 1 : 0;
    if (!T && !F && !Sd) return st.hColor ? { ...plain, hColor: st.hColor } : plain;
    const R = st.rows + T + F, C = st.cols + Sd, hc = st.hColor || this.tone(st.bc, 0.18), tc = st.tColor || this.tone(st.bc, 0.3);
    const merges = [], cf = {};
    if (T) { if (C > 1) merges.push({ r: 0, c: 0, rs: 1, cs: C }); cf['0,0'] = tc; }
    if (F) { if (C > 1) merges.push({ r: R - 1, c: 0, rs: 1, cs: C }); cf[R - 1 + ',0'] = hc; }
    if (Sd) { if (st.rows > 1) merges.push({ r: T, c: 0, rs: st.rows, cs: 1 }); cf[T + ',0'] = hc; }
    /* v1.44.1: cabeçalho continua como hRow/hCol (o painel de edição reconhece) na posição hOff, e as peças ficam em tParts */
    return { ...plain, cols: C, rows: R, merges, cellFill: cf, hOff: { r: T, c: Sd }, tParts: { t: T, f: F, s: Sd }, hColor: st.hColor || null };
  },
  /* v1.44.3: acrescentar/tirar UMA coluna ou linha no fim (contagem dos Ajustes), respeitando as peças: coluna nova entra no fim
     e o título/rodapé de ponta a ponta se estendem; linha nova entra antes do rodapé e a coluna única se estende. A escrita
     acompanha as células (Editor.tableOp → relayout) — antes a contagem só redividia a largura e a escrita ficava parada. */
  addCol(e) { return this.insertCols(this.up(e), e.cols, 1); }, /* v2.6: a coluna nova entra no fim; título de ponta a ponta acompanha (insertCols) */
  delCol(e) { if (e.cols < 2) return null; return this.deleteCols(e, e.cols - 1, e.cols - 1); },
  addRow(e) { const at = e.rows - (this.hasFoot(e) ? 1 : 0), res = this.insertRows(this.up(e), at, 1); for (const m of res.n.merges) if (m.rs > 1 && m.r + m.rs === at) m.rs += 1; return res; }, /* v2.66: com rodapé, a linha nova entra antes dele */ /* coluna única (mesclada de cima a baixo) acompanha */
  delRow(e) { if (e.rows < 2) return null; return this.deleteRows(e, e.rows - 1, e.rows - 1); },
  /* v2.7.1: linha de título numa tabela pronta — uma célula de ponta a ponta EM CIMA, marcada como título (e.cells t). A escrita
     desce junto (tableOp → relayout). hasTitle: a 1ª linha já é uma célula só, de ponta a ponta, de título. */
  hasTitle(e) { const u = this.up(e), I = this.info(u), b = I.blocks.get('0,0'); return !!(b && b.r2 === 0 && b.c2 === u.cols - 1 && I.cells['0,0'] && I.cells['0,0'].t && !I.gone.has('0,0')); },
  addTitle(e) {
    const res = this.insertRows(this.up(e), 0, 1), n = res.n, C = n.cols;
    n.merges = (n.merges || []).filter((m) => m.r !== 0); if (C > 1) n.merges.push({ r: 0, c: 0, rs: 1, cs: C });
    const cs = {}; for (const [k, v] of Object.entries(n.cells || {})) if (!k.startsWith('0,')) cs[k] = v; cs['0,0'] = { t: 1 }; n.cells = cs;
    return { ...res, keepSel: false };
  },
  /* v2.66.0: as outras peças numa tabela pronta (botão Peças). O miolo vai de t0 (abaixo do título) a t1 (acima do rodapé) e começa na coluna c0 (depois da coluna única) */
  hasFoot(e) { const u = this.up(e), I = this.info(u), R = u.rows - 1, b = R > 0 && I.blocks.get(R + ',0'); return !!(b && u.cols > 1 && b.r2 === R && b.c2 === u.cols - 1 && (I.cells[b.k] || {}).t && !I.gone.has(b.k)); },
  sideOf(e) { const u = this.up(e), I = this.info(u), t0 = this.hasTitle(u) ? 1 : 0, t1 = u.rows - 1 - (this.hasFoot(u) ? 1 : 0), b = I.blocks.get(t0 + ',0'); return !!(b && t1 > t0 && u.cols > 1 && b.c2 === 0 && b.r2 === t1 && (I.cells[b.k] || {}).t && !I.gone.has(b.k)); },
  body(e) { const u = this.up(e), I = this.info(u), s = this.sideOf(u) ? 1 : 0, t0 = this.hasTitle(u) && u.rows > 1 ? 1 : 0, t1 = u.rows - 1 - (this.hasFoot(u) ? 1 : 0), set = new Set(), keys = (L) => { set.clear(); for (const [r, c] of L) { const k = I.own[r][c]; if (!I.gone.has(k)) set.add(k); } return [...set]; };
    const row = [], col = []; for (let c = s; c < u.cols; c++) row.push([t0, c]); for (let r = t0; r <= t1; r++) col.push([r, s]); const T = (L) => L.length > 0 && L.every((k) => (I.cells[k] || {}).t), hr = keys(row), all = keys(col), rest = keys(col.slice(1));
    const hRow = T(hr) && (hr.length > 1 || !T(rest)); return { u, I, hr, hc: hRow ? rest : all, all, hRow, hCol: T(hRow ? rest : all) }; },
  /* liga/desliga cabeçalho na 1ª linha ('r') ou na 1ª coluna ('c'): só marca as células, nada muda de lugar */
  setHead(e, ax, on) {
    const B = this.body(e), cells = { ...B.u.cells }, keep = new Set(ax === 'r' ? (B.hCol ? B.all : []) : B.hRow ? B.hr : []);
    for (const k of ax === 'r' ? B.hr : B.all) { if (!on && keep.has(k)) continue; const o = { ...(cells[k] || {}) }; if (on) { o.t = 1; } else { delete o.t; if (o.f && /^rgba\(/.test(o.f)) delete o.f; } if (Object.keys(o).length) cells[k] = o; else delete cells[k]; }
    return { n: { ...B.u, cells }, rowMap: null, colMap: null };
  },
  addFoot(e) {
    const R = e.rows, res = this.insertRows(this.up(e), R, 1), n = res.n; n.merges = (n.merges || []).filter((m) => m.r !== R); if (n.cols > 1) n.merges.push({ r: R, c: 0, rs: 1, cs: n.cols });
    const cs = {}; for (const [k, v] of Object.entries(n.cells || {})) if (!k.startsWith(R + ',')) cs[k] = v; cs[R + ',0'] = { t: 1 }; n.cells = cs; return { ...res, keepSel: false };
  },
  delFoot(e) { const r = this.deleteRows(this.up(e), e.rows - 1, e.rows - 1); return r && { ...r, keepSel: false }; },
  addSide(e) {
    const u = this.up(e), t0 = this.hasTitle(u) ? 1 : 0, t1 = u.rows - 1 - (this.hasFoot(u) ? 1 : 0), res = this.insertCols(u, 0, 1), n = res.n;
    if (t1 > t0) n.merges.push({ r: t0, c: 0, rs: t1 - t0 + 1, cs: 1 }); for (let r = t0; r <= t1; r++) delete n.cells[r + ',0']; n.cells[t0 + ',0'] = { t: 1 }; return { ...res, keepSel: false };
  },
  delSide(e) { const r = this.deleteCols(this.up(e), 0, 0); return r && { ...r, keepSel: false }; },
  inkInCol(page, e, c0) { const u = this.up(e), t = this.hasTitle(u), f = this.hasFoot(u); return this.attached(page, u).some((x) => { const b = elBBox(x), c = this.cellAt(u, b.x + b.w / 2, b.y + b.h / 2); return c && c.c === c0 && !(t && c.r === 0) && !(f && c.r === u.rows - 1); }); },
  delTitle(e) { const r = this.deleteRows(this.up(e), 0, 0); return r && { ...r, keepSel: false }; },
  inkInRow(page, e, row) { const u = this.up(e); return this.attached(page, u).some((x) => { const b = elBBox(x), cell = this.cellAt(u, b.x + b.w / 2, b.y + b.h / 2); return cell && cell.r === row; }); },
  hasInkAt(page, e, k) {
    const c = e.cols - 1, r = e.rows - 1;
    return this.attached(page, e).some((x) => { const b = elBBox(x), cell = this.cellAt(e, b.x + b.w / 2, b.y + b.h / 2); return cell && (k === 'c' ? cell.c === c : cell.r === r); });
  },
  model(st) { return st.model ? (st.models || []).find((m) => m.id === st.model) || null : null; },
  /* v2.66.0: modelos prontos (st.model = id daqui). Só a estrutura: borda e preenchimento são os do painel, a cor é a do grupo. rows não conta a linha
     de título; colW = proporção das colunas; w = largura ao tocar na folha (sem ele, 130 por coluna) */
  /* v2.71.0 ("não sei se gostei muito dos modelos pré-prontos"): os seis primeiros saíram das tabelas que ele já faz (9 em 12 têm título em cima; quase nenhuma é a grade
     pura que enchia a barra); os três últimos, da pesquisa. colW/rowH = proporções; mg = junções e hd = células de cabeçalho além das peças; ln = guias por célula */
  READY: [
    { id: 'it', nm: 'Itens', tt: 'Título, itens e a explicação de cada um', cols: 2, rows: 4, hCol: true, tTitle: true, colW: [1, 2], w: 480 },
    { id: 't2', nm: 'Dois lados', tt: 'Título e dois lados para comparar', cols: 2, rows: 4, hRow: true, tTitle: true, w: 480 },
    { id: 't3', nm: 'Três lados', tt: 'Título e três lados para comparar', cols: 3, rows: 4, hRow: true, tTitle: true, w: 520 },
    { id: 'c4', nm: 'Critérios', tt: 'Comparativo com os critérios em cima', cols: 4, rows: 5, hRow: true, hCol: true, w: 560 },
    { id: 'va', nm: 'Valores', tt: 'Título, descrição e valor (como a DRE)', cols: 2, rows: 5, tTitle: true, colW: [7, 3], w: 420 },
    { id: 'ba', nm: 'Balanço', tt: 'Balanço patrimonial: ativo, passivo e patrimônio líquido', cols: 4, rows: 6, hRow: true, tTitle: true, w: 480, mg: [{ r: 1, c: 0, rs: 1, cs: 2 }, { r: 1, c: 2, rs: 1, cs: 2 }, { r: 3, c: 2, rs: 1, cs: 2 }], hd: ['3,2'] }, null,
    { id: 're', nm: 'Regra', tt: 'Tema, regra e exceção', cols: 3, rows: 5, hRow: true, colW: [2, 3, 3], w: 540 },
    { id: 'dt', nm: 'Datas', tt: 'Linha do tempo: data ou prazo e o que acontece', cols: 2, rows: 5, hCol: true, colW: [1, 3], w: 480 },
    { id: 'cn', nm: 'Cornell', tt: 'Cornell: tema, perguntas, anotações e resumo', cols: 2, rows: 1, tTitle: true, tFoot: true, colW: [3, 7], rowH: [2, 8, 3], ln: { '1,0': 4, '1,1': 4 }, w: 540, h: 325 }],
  ready(st) { return st.model ? this.READY.find((m) => m && m.id === st.model) || null : null; },
  /* as peças de um pronto, no formato do painel (mexer numa peça no painel passa para "Montar" a partir daqui) */
  parts(R) { return { cols: R.cols, rows: R.rows, hRow: !!R.hRow, hCol: !!R.hCol, tTitle: !!R.tTitle, tFoot: !!R.tFoot, tSide: false, tColor: null, hColor: null, colW: R.colW || null }; },
  /* v2.66.0 (pedido de 27/12/2026): cor da tabela nova = a última usada no GRUPO da nota. g.tb = 't1' | 't2' (acompanha se o grupo mudar de cor),
     'fade:<id>' (degradê do grupo), 'fd:#a,#b' (outro degradê) ou a cor. Sem nada guardado: o Título 1. Grupo sem títulos nem cores: a cor antiga do painel */
  roles(n = Editor.note) {
    const g = Store.activeGroup(n), l = Groups.look(g), L = n ? Outline.tList(n) : [], own = l.own || g.id !== 'default', f = (lv, d) => { const x = L.find((y) => y && y.lv === lv && y.c); return x ? x.c : own && this.ink(d) ? d : null; };
    return { g, t1: f(1, l.t1), t2: f(2, l.t2) };
  },
  ink(c) { return !!c && Groups.ctr(c) < 16; }, /* preto (a cor do texto) não conta como cor de título */
  color(n = Editor.note) {
    const { g, t1, t2 } = this.roles(n), k = g.tb, base = t1 || Store.settings.tools.table.bc, fd = (c) => ({ bc: c[0], fade: Fades.lin(c) });
    if (k === 't2' && t2) return { bc: t2 }; if (!k || k === 't1' || k === 't2') return { bc: base };
    if (Fades.isKey(k)) { const L = Groups.pens(g), q = L.includes(k) ? k : L.find((c) => Fades.isKey(c)), f = q && Fades.get(Fades.idOf(q)); return f && f.c.length > 1 ? fd(f.c) : { bc: base }; }
    return k.startsWith('fd:') ? fd(k.slice(3).split(',')) : { bc: k };
  },
  /* c = cor, 'fade:<id>' ou a lista de cores de um degradê */
  /* v2.71.0 (pedido de 28/12/2026: "sugestões de cores para a tabela que se complementassem as cores que to usando na nota para nem sempre usar as mesmas cores de títulos")
     cores em uso na nota, da mais à menos usada, sem preto e cinza; a folha de agora pesa mais (3 para cada lado entram); tons quase iguais contam juntos. [{c, w}] */
  inUse(n = Editor.note) {
    const M = new Map(), add = (c, w) => { if (typeof c !== 'string' || c[0] !== '#') return; c = c.slice(0, 7).toLowerCase(); if (c.length === 7) M.set(c, (M.get(c) || 0) + w); }, { t1, t2 } = this.roles(n), now = Editor.note === n ? Math.max(0, Editor.currentPageIndex()) : 0;
    ((n && n.pages) || []).forEach((p, i) => { const k = i === now ? 4 : Math.abs(i - now) < 4 ? 1 : 0; if (!k) return; /* só as folhas por perto */ for (const e of p.elements) { if (uiTag(e) || e.tool === 'highlighter') continue; const w = e.type === 'table' ? 40 * k : k; if (e.fade && e.fade.c) for (const c of e.fade.c) add(c, w / e.fade.c.length); else add(e.type === 'table' ? e.bc : e.color, w); } });
    let L = [...M].map(([c, w]) => ({ c, w })).filter((x) => { const q = Groups.lab(x.c); return Math.hypot(q[1], q[2]) > 0.045; }).sort((a, b) => b.w - a.w); const tot = L.reduce((a, x) => a + x.w, 0), O = []; for (const x of L) { const y = O.find((o) => Groups.dif(o.c, x.c) < 0.07); if (y) y.w += x.w; else O.push({ ...x }); }
    L = O.sort((a, b) => b.w - a.w).filter((x) => x.w > 0.015 * tot).slice(0, 8); for (const c of [t1, t2]) if (c && Math.hypot(...Groups.lab(c).slice(1)) > 0.045 && !L.some((x) => Groups.dif(x.c, c) < 0.07)) L.push({ c: c.toLowerCase(), w: 0.02 * tot || 1 }); return L;
  },
  /* cores que combinam com elas sem repetir nenhuma: no círculo das cores, vizinha (±40°), em triângulo (±120°) ou do lado oposto (150° a 180°) das mais usadas; boas de ler na
     folha (contraste ≥ Groups.MIN), longe do vermelho de marcar e diferentes entre si. A que ele usar numa tabela passa a contar como em uso, e a lista se renova sozinha */
  hints(n = Editor.note, k = 4) {
    const U = this.inUse(n), lch = (c) => { const [L, a, b] = Groups.lab(c); return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI]; }, base = U.length ? U : [{ c: Groups.from((Store.settings.tools.table || {}).bc || '#1c6b80')[0], w: 1 }], B = base.slice(0, 3).map((x) => ({ ...x, q: lch(x.c) })), tot = B.reduce((a, x) => a + x.w, 0), C0 = clamp(B.reduce((a, x) => a + x.q[1] * x.w, 0) / tot, 0.15, 0.22), out = [];
    const ang = (d) => { d = Math.abs(((d % 360) + 540) % 360 - 180); return Math.max(...[[40, 14, 0.85], [120, 20, 0.95], [165, 24, 1]].map(([m, s, w]) => w * Math.exp(-(((d - m) / s) ** 2)))); }, D = [];
    for (let h = 0; h < 360; h += 12) for (const L of [0.46, 0.56]) { const r = (h * Math.PI) / 180; let c = null; for (let C = C0; C > 0.05; C -= 0.01) { const x = Groups.hex([L, C * Math.cos(r), C * Math.sin(r)]), q = lch(x); if (Math.abs(q[0] - L) < 0.02 && Math.abs(q[1] - C) < 0.015) { c = Groups.fit(x); break; } } /* a mais viva que existe nesse tom */ if (!c || Groups.ctr(c) < Groups.MIN || Groups.dif(c, Groups.RED) < 0.1) continue;
      const near = Math.min(...base.map((x) => Groups.dif(x.c, c))); if (near < 0.11) continue; D.push({ c, s: B.reduce((a, x) => a + ang(h - x.q[2]) * (x.w / tot) ** 0.5, 0) + Math.min(0.25, near) + 4 * lch(c)[1] - (h > 82 && h < 128 ? 0.7 : 0) }); } /* amarelo escuro o bastante para ler vira oliva: só se não houver outra */
    D.sort((a, b) => b.s - a.s); for (const min of [0.13, 0.09]) for (const x of D) { if (out.length >= k) break; if (out.every((c) => Groups.dif(c, x.c) >= min)) out.push(x.c); } return out;
  },
  SUG: 'combinam com a nota',
  /* as mesmas até a nota, a folha ou a quantidade de itens mudar (a barra é refeita a cada toque) */
  ideas() { const n = Editor.note; if (!n) return []; const i = Editor.currentPageIndex(), { t1, t2 } = this.roles(n), k = [n.id, i, t1, t2, ...n.pages.slice(Math.max(0, i - 3), i + 4).map((p) => p.elements.length)].join(); if (!this._id || this._id.k !== k) this._id = { k, L: this.hints(n) }; return this._id.L; },
  setColor(c, n = Editor.note) {
    const { g, t1, t2 } = this.roles(n), lo = (x) => String(x || '').toLowerCase();
    if (Array.isArray(c)) { const k = Groups.pens(g).find((x) => { const f = Fades.isKey(x) && Fades.get(Fades.idOf(x)); return f && lo(f.c.join()) === lo(c.join()); }); g.tb = k || 'fd:' + c.join(); }
    else g.tb = Fades.isKey(c) ? c : lo(c) === lo(t1) ? 't1' : lo(c) === lo(t2) ? 't2' : c;
    Store.saveSettings();
  },
  /* o que a tabela nova vai ser: pronto, modelo salvo ou a estrutura do painel (sem posição), já na cor do grupo */
  spec(st, C = this.color()) {
    const m = this.model(st), R = this.ready(st), t = m ? { ...this.repaint({ ...clone(m.t), type: 'table' }, C.bc), _w: m.w, _h: m.h } : this.up({ type: 'table', ...this.build({ ...st, ...(R ? this.parts(R) : {}), bc: C.bc }) });
    const o = { ...t }; if (C.fade) o.fade = C.fade; if (!R) return o; if (R.w) o._w = R.w; if (R.h) o._h = R.h; if (R.rowH) o.rowH = R.rowH.slice();
    if (R.mg || R.ln || R.hd) { o.cells = { ...o.cells }; const put = (k, v) => { o.cells[k] = { ...(o.cells[k] || {}), ...v }; }; for (const k of R.hd || []) put(k, { t: 1 }); for (const k in R.ln || {}) put(k, { ln: this.evenLn(R.ln[k]) }); if (R.mg) { o.merges = [...(o.merges || []), ...R.mg]; } } return o;
  },
  saveModel(e, name) {
    const st = Store.settings.tools.table, L = (st.models = st.models || []);
    const u = this.up(e), t = { tv: 2, cols: u.cols, rows: u.rows, colW: u.colW ? u.colW.slice() : null, rowH: u.rowH ? u.rowH.slice() : null, merges: clone(u.merges || []), cells: clone(u.cells || {}), tc: u.tc || null, bw: u.bw, bc: u.bc, fill: u.fill || null };
    const m = { id: uid(), name: String(name).slice(0, 40), t, w: e.w, h: e.h }; L.push(m); if (L.length > 20) L.shift(); Store.saveSettings(); return m;
  },
  ident(n) { return Array.from({ length: n }, (_, i) => i); },
  insertRows(e, at, count = 1) {
    const { cw, rh } = this.dims(e), hNew = rh[Math.min(Math.max(at - 1, 0), rh.length - 1)];
    const rowMap = this.ident(e.rows).map((r) => (r >= at ? r + count : r));
    const n = this.remap(e, rowMap, this.ident(e.cols), e.rows + count, e.cols);
    this.inherit(e, n, 'r', at, count); /* v2.6 */
    const nrh = rh.slice(); nrh.splice(at, 0, ...Array(count).fill(hNew));
    n.rowH = nrh; n.colW = cw; n.h = e.h + hNew * count; return { n, rowMap, colMap: null };
  },
  insertCols(e, at, count = 1) {
    const { cw, rh } = this.dims(e), wNew = cw[Math.min(Math.max(at - 1, 0), cw.length - 1)];
    const colMap = this.ident(e.cols).map((c) => (c >= at ? c + count : c));
    const n = this.remap(e, this.ident(e.rows), colMap, e.rows, e.cols + count);
    if (!at) for (const m of n.merges) if (m.c === count && m.cs === e.cols && e.cols > 1) { m.c = 0; m.cs += count; const o = n.cells[m.r + ',' + count]; delete n.cells[m.r + ',' + count]; if (o) n.cells[m.r + ',0'] = o; } /* v2.66: coluna à esquerda da 1ª: título e rodapé continuam de ponta a ponta */
    /* v1.44.3: a mesclagem que atravessa o ponto de inserção já sai do remap cobrindo a coluna nova (mín/máx dos índices); o antigo "+count" aqui a alargava 2× e a escrita caía nas células erradas */
    if (at === e.cols && e.cols > 1) for (const m of n.merges) if (m.c === 0 && m.cs === e.cols) m.cs += count; /* v1.44.3: título/rodapé de ponta a ponta acompanham a coluna nova no fim */
    this.inherit(e, n, 'c', at, count); /* v2.6 */
    const ncw = cw.slice(); ncw.splice(at, 0, ...Array(count).fill(wNew));
    n.colW = ncw; n.rowH = rh; n.w = e.w + wNew * count; return { n, rowMap: null, colMap };
  },
  /* v2.103.0 (pedido de 01/01/2027, demonstração do resultado: "a célula que está selecionada se dividir em duas colunas"): divide a coluna c só nas linhas r1–r2.
     A tabela não muda de tamanho; nas outras linhas a célula continua uma só (fica juntada). A divisão vai no meio, ou depois do que já está escrito; se já houver
     dois escritos com um vão entre eles (nome … valor), vai no vão e nada anda (stay) */
  splitCol(page, e, r1, r2, c) {
    e = this.up(e); const { cw, rh } = this.dims(e), g = tableGrid(e), W = cw[c], x0 = g.xs[c], colMap = this.ident(e.cols).map((i) => (i > c ? i + 1 : i)), old = this.info(e).cells;
    if (W < 28) return { err: 'A célula está estreita demais para dividir' };
    const ink = this.attached(page, e).filter((x) => { const b = elBBox(x), q = this.cellAt(e, b.x + b.w / 2, b.y + b.h / 2); return q && q.c === c && q.r >= r1 && q.r <= r2; });
    let w = W / 2, stay = null;
    if (ink.length) {
      const B = ink.map((x) => elBBox(x)).sort((a, b) => a.x - b.x), min = Math.max(16, rh[r1]); let end = B[0].x + B[0].w, gap = null;
      for (const b of B) { if (b.x - end > min && (!gap || b.x - end > gap[1] - gap[0])) gap = [end, b.x]; end = Math.max(end, b.x + b.w); }
      if (gap) { w = (gap[0] + gap[1]) / 2 - x0; stay = new Set(ink.map((x) => x.id)); } else w = Math.max(w, end - B[0].x + 3 * this.INK_PAD);
      w = clamp(w, W * 0.15, W * 0.85);
    }
    const n = this.remap(e, this.ident(e.rows), colMap, e.rows, e.cols + 1), inR = (r) => r >= r1 && r <= r2, has = new Set(), add = [];
    for (const m of n.merges) { if (m.c > c || m.c + m.cs - 1 < c) continue; for (let r = m.r; r < m.r + m.rs; r++) has.add(r); if (m.c + m.cs - 1 === c) { if (m.c === c && inR(m.r)) add.push({ ...m, c: c + 1 }); else m.cs++; } }
    for (let r = 0; r < e.rows; r++) { if (!has.has(r) && !inR(r)) add.push({ r, c, rs: 1, cs: 2 }); const o = old[r + ',' + c]; if (o && inR(r)) n.cells[r + ',' + (c + 1)] = { ...o }; }
    n.merges.push(...add); n.colW = cw.slice(0, c).concat(w, W - w, cw.slice(c + 1)); n.rowH = rh; return { n, rowMap: null, colMap, stay };
  },
  deleteRows(e, r1, r2) {
    if (r2 - r1 + 1 >= e.rows) return null;
    const { cw, rh } = this.dims(e); let k = 0; const rowMap = this.ident(e.rows).map((r) => (r >= r1 && r <= r2 ? -1 : k++));
    const n = this.remap(e, rowMap, this.ident(e.cols), e.rows - (r2 - r1 + 1), e.cols);
    const del = rh.slice(r1, r2 + 1).reduce((a, b) => a + b, 0); const nrh = rh.filter((_, i) => i < r1 || i > r2);
    n.rowH = nrh; n.colW = cw; n.h = e.h - del; return { n, rowMap, colMap: null };
  },
  deleteCols(e, c1, c2) {
    if (c2 - c1 + 1 >= e.cols) return null;
    const { cw, rh } = this.dims(e); let k = 0; const colMap = this.ident(e.cols).map((c) => (c >= c1 && c <= c2 ? -1 : k++));
    const n = this.remap(e, this.ident(e.rows), colMap, e.rows, e.cols - (c2 - c1 + 1));
    const del = cw.slice(c1, c2 + 1).reduce((a, b) => a + b, 0); const ncw = cw.filter((_, i) => i < c1 || i > c2);
    n.colW = ncw; n.rowH = rh; n.w = e.w - del; return { n, rowMap: null, colMap };
  },
  /* v2.77.0 (pedido de 30/12/2026, balanço com Ativo e Passivo lado a lado: a linha nova "vai junto com o ativo"): linha só de um lado.
     Lado = colunas que as células juntadas mantêm unidas (o cabeçalho "Passivo" em cima de duas colunas), sem contar as que vão de ponta a ponta.
     null = a tabela não tem lados */
  flank(e, c1, c2) {
    const I = this.info(this.up(e)), C = e.cols, B = [...I.blocks.values()].filter((b) => b.c2 > b.c && b.c2 - b.c < C - 1); if (!B.length && C !== 2) return null;
    for (let ch = true; ch; ) { ch = false; for (const b of B) if (b.c <= c2 && b.c2 >= c1 && (b.c < c1 || b.c2 > c2)) { c1 = Math.min(c1, b.c); c2 = Math.max(c2, b.c2); ch = true; } }
    return c2 - c1 >= C - 1 ? null : { c1, c2 };
  },
  /* o que o lado tem: used = linhas com escrita, lim = primeira linha que não anda (a última, onde fica o total, ou a que atravessa os lados) */
  sideInfo(page, e, S, at) {
    const I = this.info(e), inS = (c) => c >= S.c1 && c <= S.c2, used = [new Set(), new Set()], R = e.rows;
    for (const x of this.attached(page, e)) { const b = elBBox(x), q = this.cellAt(e, b.x + b.w / 2, b.y + b.h / 2); if (q) used[inS(q.c) ? 0 : 1].add(q.r); }
    const plain = (r, side) => { if (used[side ? 0 : 1].has(r)) return false; for (let c = 0; c < e.cols; c++) if (inS(c) === side) { const b = I.blocks.get(I.own[r][c]), o = I.cells[b.k]; if (b.r2 > b.r || b.c2 > b.c || (o && (o.t || o.f || o.x))) return false; } return true; };
    const cut = (r) => { if (r <= 0 || r >= R) return true; for (let c = S.c1; c <= S.c2; c++) if (I.own[r][c] === I.own[r - 1][c]) return false; return true; };
    let lim = at; while (lim < R - 1 && ![S.c1, S.c2].some((c) => { const b = I.blocks.get(I.own[lim][c]); return b.c < S.c1 || b.c2 > S.c2; })) lim++;
    return { used: used[0], plain, cut, lim };
  },
  /* células, juntadas e alturas do lado mudam de linha; o outro lado não anda */
  sideShift(e, S, map, used) {
    const inS = (c) => c >= S.c1 && c <= S.c2, n = { ...e, merges: [], cells: {} }, { cw, rh } = this.dims(e), nh = rh.slice();
    for (const m of e.merges || []) { const r = inS(m.c) && m.c + m.cs - 1 <= S.c2 ? map[m.r] : m.r; if (r >= 0) n.merges.push({ ...m, r }); }
    const I = this.info(e); for (const [k, v] of Object.entries(e.cells || {})) { const [r, c] = k.split(',').map(Number), b = I.blocks.get(I.own[r][c]), q = inS(c) && b.c >= S.c1 && b.c2 <= S.c2 ? map[r] : r; if (q >= 0) n.cells[q + ',' + c] = { ...v }; }
    map.forEach((q, r) => { if (q >= 0 && q !== r && used.has(r)) nh[q] = Math.max(nh[q], rh[r]); });
    n.rowH = nh; n.colW = cw; n.h = nh.reduce((a, b) => a + b, 0); return n;
  },
  SIDE_ERR: 'Há uma célula juntada no meio do caminho: separe-a antes',
  /* usa a primeira linha vazia do lado depois do que está escrito abaixo; sem nenhuma, a tabela ganha uma linha antes da última (o total dos dois lados continua junto) */
  insertSide(page, e, at, S) {
    e = this.up(e); let q = this.sideInfo(page, e, S, Math.min(at, e.rows - 1)); if (at > q.lim) return this.insertRows(e, at); if (!q.cut(at)) return { err: this.SIDE_ERR };
    const free = (r) => q.plain(r, true) && q.cut(r); let r0 = at; while (r0 < q.lim && free(r0)) r0++; while (r0 < q.lim && !free(r0)) r0++; /* as vazias coladas no ponto não contam: ele já as pediu */
    let base = null, used = q.used, u = e; if (r0 >= q.lim) { r0 = q.lim; if (!q.cut(r0)) return { err: this.SIDE_ERR }; base = this.insertRows(e, r0); u = base.n; for (let c = S.c1; c <= S.c2; c++) delete u.cells[r0 + ',' + c]; used = new Set([...used].map((r) => base.rowMap[r])); }
    const map = this.ident(u.rows).map((r) => (r < at || r > r0 ? r : r === r0 ? -1 : r + 1)), n = this.sideShift(u, S, map, used), I = this.info(u);
    if (at > 0) for (let c = S.c1; c <= S.c2; c++) { const b = I.blocks.get(I.own[at - 1][c]), o = I.cells[b.k]; if (o && !o.t && b.r === b.r2 && b.c === b.c2 && (o.ln || o.al)) { const v = {}; if (o.ln) v.ln = o.ln.slice(); if (o.al) v.al = o.al; n.cells[at + ',' + c] = v; } } /* como na linha comum: guias e lado de alinhar da de cima */
    const rowMap = base ? base.rowMap : this.ident(e.rows); rowMap.side = { ...S, map: rowMap.map((r) => map[r]) }; return { n, rowMap, colMap: null };
  },
  /* o que está embaixo sobe; a linha que sobrar vazia dos dois lados sai da tabela */
  deleteSide(page, e, r1, r2, S) {
    e = this.up(e); const q = this.sideInfo(page, e, S, r1), k = r2 - r1 + 1; if (r2 >= q.lim) return { err: 'A última linha fica nos dois lados: use Excluir a linha' }; if (!q.cut(r1) || !q.cut(r2 + 1) || !q.cut(q.lim)) return { err: this.SIDE_ERR };
    const map = this.ident(e.rows).map((r) => (r < r1 || r >= q.lim ? r : r <= r2 ? -1 : r - k)); let n = this.sideShift(e, S, map, q.used), rowMap = this.ident(e.rows), side = map;
    for (let r = q.lim - 1; r >= q.lim - k; r--) if (q.plain(r, false)) { const d = this.deleteRows(n, r, r); if (!d) break; n = d.n; const go = (v) => (v < 0 ? -1 : d.rowMap[v]); rowMap = rowMap.map(go); side = side.map(go); }
    rowMap.side = { ...S, map: side }; return { n, rowMap, colMap: null, keepSel: false };
  },
  resizeRow(e, r, h) { const { cw, rh } = this.dims(e); const d = h - rh[r]; const nrh = rh.slice(); nrh[r] = h; return { ...e, rowH: nrh, colW: cw, h: e.h + d }; },
  resizeCol(e, c, w) { const { cw, rh } = this.dims(e); const d = w - cw[c]; const ncw = cw.slice(); ncw[c] = w; return { ...e, colW: ncw, rowH: rh, w: e.w + d }; },
};

/* ===== Editor: ajustes ao mover/redimensionar (diretrizes, objetos, ângulo, proporção) e edição de tabelas ===== */
Object.assign(Editor, {
  guides: null, tsel: null, tPreview: null,
  snapOn(k) { return Store.settings[k] !== false; },
  /* v1.7: escrita em cima do post-it faz parte dele — itens acima dele (na ordem da página) com o centro dentro do papel */
  stickyAtt(page, els, exclude = new Set()) {
    const out = new Set(), sel = new Set(els.filter((s) => s.type === 'text' && s.sticky)); if (!sel.size) return out;
    const inside = (s, x) => { const b = elBBox(x); let cx = b.x + b.w / 2, cy = b.y + b.h / 2; if (s.rot) { const c = rawCenter(s); [cx, cy] = rotPt(cx, cy, c.x, c.y, -s.rot); } return cx >= s.x && cx <= s.x + s.w && cy >= s.y && cy <= s.y + layoutText(s).h; };
    const stack = []; /* post-its já vistos (de baixo para cima): cada item pertence ao post-it MAIS ALTO abaixo dele que o contém */
    for (const x of page.elements) {
      if (x.type === 'text' && x.sticky) { if (!x.folded) stack.push(x); continue; }
      if (!stack.length || exclude.has(x.id) || x.type === 'table' || x.lock || uiTag(x)) continue;
      for (let k = stack.length - 1; k >= 0; k--) if (inside(stack[k], x)) { if (sel.has(stack[k])) out.add(x.id); break; }
    }
    return out;
  },
  /* v1.8: recolher/abrir post-it — recolhido, a escrita dele fica guardada dentro (kids) e some da página; ao abrir volta no lugar (andando com o post-it) */
  foldSticky(page, s) {
    if (!s || !s.sticky || s.folded) return; const att = this.stickyAtt(page, [s]), kids = page.elements.filter((x) => att.has(x.id));
    for (const k of kids) this.recRemove(page, k);
    const cur = page.elements.find((x) => x.id === s.id); this.recReplace(page, cur, { ...cur, folded: true, kids: clone(kids), fx: cur.x, fy: cur.y }); this.opCommit();
    if (this.sel) this.sel = { pageId: page.id, ids: new Set([s.id]) }; UI.buildSelBar(); this.requestRender();
  },
  unfoldSticky(page, s) {
    if (!s || !s.folded) return; const dx = s.x - (s.fx ?? s.x), dy = s.y - (s.fy ?? s.y), { folded, kids, fx, fy, ...n } = s;
    this.recReplace(page, s, n); let i = page.elements.indexOf(n) + 1;
    for (const k of kids || []) this.recAdd(page, dx || dy ? transformEl(k, { ox: 0, oy: 0, sx: 1, sy: 1, dx, dy }) : k, i++);
    this.opCommit(); if (this.sel && this.sel.ids.has(s.id)) UI.buildSelBar(); this.requestRender();
  },
  /* toque (dedo ou caneta) num post-it recolhido: abre */
  tapFolded(page, x, y) { const s = [...page.elements].reverse().find((e) => e.folded && x >= e.x - 4 && x <= e.x + STICKY_FOLD + 4 && y >= e.y - 4 && y <= e.y + STICKY_FOLD + 4); if (!s) return false; this.unfoldSticky(page, s); return true; },
  /* seleção + escrita dos post-its selecionados, na ordem da página */
  selWithAtt(tables) { const page = this.pageById(this.sel.pageId), els = this.selElements(), att = this.stickyAtt(page, els, this.sel.ids); if (tables) for (const e of els) if (e.type === 'table') for (const x of Tables.attached(page, e, this.sel.ids)) att.add(x.id); /* v1.55.0: copiar/duplicar tabela leva a escrita dela */ return att.size ? page.elements.filter((e) => this.sel.ids.has(e.id) || att.has(e.id)) : els; },
  /* prepara a ação de mover/redimensionar: alvos de alinhamento e escrita presa às tabelas */
  prepSel(a) {
    a.prep = true;
    const page = this.pageById(this.sel.pageId), els = this.selElements();
    a.page = page; a.pi = this.pageIdx(page); a.b0 = bboxUnion(els);
    const attached = new Set();
    for (const e of els) if (e.type === 'table') for (const x of Tables.attached(page, e, this.sel.ids)) attached.add(x.id);
    for (const id of this.stickyAtt(page, els, this.sel.ids)) attached.add(id); /* v1.7 */
    a.inkScale = !!(els.length === 1 && els[0].sticky && Store.settings.stickyInkScale); /* v1.8: redimensionar o post-it leva a escrita junto (opção) */
    a.attached = attached;
    const single = els.length === 1 ? els[0] : null; a.el1 = single;
    a.free = !!(single && single.type !== 'stroke' && !(single.type === 'shape' && (single.kind === 'poly' || single.kind === 'path' || single.kind === 'line' || single.kind === 'arrow')) && !single.rot);
    if (a.free) { a.rb = rawBox(single); a.ratio = a.rb.w / Math.max(a.rb.h, 0.01); a.el = single; }
    Align.prep(this, a); /* v2.4.0: alinhamento novo (js/align.js); o antigo (alvos tx/ty, grade, snap1/setGuides) saiu */
  },
  /* v1.78: setinhas da seleção — anda um quadrado da grade (direita/esquerda = coluna; cima/baixo = linha da pauta/grade).
     Sem colunas (pauta) o passo de lado é o da linha; folha lisa = 20 un. Passa para a página vizinha como o mover normal. Um passo do desfazer. */
  nudgeStep(page, axis) {
    const tpl = page.template || this.note.template; let g = null;
    if (tpl && tpl.type !== 'blank') { try { g = this.gridLines(tpl, page, axis) || (axis ? null : this.gridLines(tpl, page, 1)); } catch (_) { g = null; } }
    return g && g.s > 1 ? g.s : 20;
  },
  /* v2.104.0 (pedido de 01/01/2027: as setinhas "é bem útil, só que ele é muito grande… fica meio sujo"): um botão só na barra da seleção. Puxar = a seleção
     segue o dedo de quadradinho em quadradinho, para qualquer lado (um passo no desfazer); um toque mostra ou esconde as setinhas e as alças de esticar desta seleção */
  moveBtn(b) {
    let g = null; b.classList.add('sb-move'); b.onclick = null;
    b.addEventListener('pointerdown', (e) => { if (g || !this.sel || this.readOnly || this.selLocked() || this.action) return; e.preventDefault(); e.stopPropagation(); g = { id: e.pointerId, x: e.clientX, y: e.clientY, ix: 0, iy: 0, a: null }; try { b.setPointerCapture(e.pointerId); } catch (_) {} });
    b.addEventListener('pointermove', (e) => {
      if (!g || e.pointerId !== g.id) return; const X = e.clientX - g.x, Y = e.clientY - g.y; if (!g.a) { if (Math.hypot(X, Y) < 8) return; const a = { kind: 'move', pid: null }; this.prepSel(a); if (!a.b0) { g = null; return; } g.a = this.action = a; g.sx = this.nudgeStep(a.page, 0); g.sy = this.nudgeStep(a.page, 1); this._mvBar = true; b.classList.add('on'); }
      const z = this.cam.z, n = (d, s, o) => { const v = d / clamp(s * z, 16, 44); return Math.abs(v - o) > 0.6 ? Math.round(v) : o; } /* folga: a mão tremendo na divisa não fica indo e voltando */, ix = n(X, g.sx, g.ix), iy = n(Y, g.sy, g.iy); if (ix === g.ix && iy === g.iy && this.selTf) return;
      if (navigator.vibrate && (ix !== g.ix || iy !== g.iy)) try { navigator.vibrate(5); } catch (_) {} g.ix = ix; g.iy = iy; this.selTf = { ox: g.a.b0.x, oy: g.a.b0.y, sx: 1, sy: 1, dx: ix * g.sx, dy: iy * g.sy }; this.requestRender(); });
    const up = (e) => { if (!g || e.pointerId !== g.id) return; const G = g; g = null; this._mvBar = false; b.classList.remove('on');
      if (!G.a) { if (e.type === 'pointerup') { this._padFor = this.selFull() ? null : this.selKey(); this.requestRender(); hint('selMove', 'Puxe este botão para a seleção andar de quadradinho em quadradinho. O toque mostra as setinhas e as alças de esticar', 4200); } return; }
      if (this.action !== G.a) return this.requestRender(); if (e.type === 'pointerup' && (G.ix || G.iy)) { try { this.endMoveSel(); } finally { this.action = null; } } else this.cancelAction(); this.requestRender(); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('click', (e) => e.stopPropagation()); return b;
  },
  nudgeSel(ix, iy) {
    if (!this.sel || this.readOnly || this.selLocked() || this.action) return;
    const a = { kind: 'move' }; this.prepSel(a); if (!a.b0) return;
    const dx = ix * this.nudgeStep(a.page, 0), dy = iy * this.nudgeStep(a.page, 1);
    this.selTf = { ox: a.b0.x, oy: a.b0.y, sx: 1, sy: 1, dx, dy };
    this.action = a; try { this.endMoveSel(); } finally { this.action = null; }
    if (navigator.vibrate) try { navigator.vibrate(5); } catch (_) {}
    this.requestRender();
  },
  gridLines(tpl, page, axis) { // posição das linhas do modelo (para grudar na pauta/grade)
    if (tpl.type === 'custom') return customGridLines(tpl, page, axis);
    const s = +tpl.spacing; if (!s) return null;
    let o = 0;
    if (tpl.center) { const L = axis ? page.h : page.w; const n = Math.floor((L - s) / s + 1e-3); o = (L - n * s) / 2; if (axis && tpl.dy) o = ((o + +tpl.dy) % s + s) % s; }
    else if (axis && tpl.type === 'lines') o = +tpl.top || 0;
    if (!axis && tpl.type === 'lines') return null; // pauta só tem linhas horizontais
    return { o, s };
  },
  drawGuides() { if (this.guides && this.guides.align) Align.draw(this); }, /* v2.4.0 */
  /* mover / redimensionar / girar a seleção, com ajustes */
  moveSel(p) {
    const a = this.action, z = this.cam.z;
    if (!a.prep) this.prepSel(a);
    const b = a.b0;
    if (a.kind === 'move') {
      let dx = (p.x - a.start.x) / z, dy = (p.y - a.start.y) / z;
      /* v0.53.2: trava de eixo (dedo, com ajustes ligados) — arrasto que sai quase reto na horizontal mantém a altura exata (e vice-versa);
         v2.39.0: até 14 px de desvio fica na altura, de 14 a 30 alcança o dedo aos poucos (Align.move) e aí solta de vez. Decide depois de 8 px; a caneta e o 2º dedo (livre) não travam. */
      if (!a.noSnap && !a.penFree && a.axis !== 'free') {
        const ax = Math.abs(dx) * z, ay = Math.abs(dy) * z;
        if (!a.axis && Math.max(ax, ay) >= 8) a.axis = ay <= 0.35 * ax ? 'x' : ax <= 0.35 * ay ? 'y' : 'free';
        if ((a.axis === 'x' && ay > 30) || (a.axis === 'y' && ax > 30)) a.axis = 'free';
      }
      /* v2.39.0: velocidade do dedo (px/ms, suavizada) — no eixo travado só gruda devagar; ou parado */
      { const now = performance.now(), q = a._vp; if (q && now > q.t) { const v = Math.hypot(p.x - q.x, p.y - q.y) / (now - q.t); a._v = (a._v || 0) * 0.6 + v * 0.4; } a._vp = { x: p.x, y: p.y, t: now }; }
      const lock = a.noSnap || a.penFree ? null : a.axis === 'x' ? 1 : a.axis === 'y' ? 0 : null, slow = !!a._idle || (a._v || 0) < 0.35;
      /* dedo parado há 90 ms (tremido de até 1,5 px não conta): confere de novo com a peça já solta do último alvo — "parou perto, encaixa" */
      if (!a._idle && !a.noSnap && !a.penFree && (!a._ia || Math.hypot(p.x - a._ia.x, p.y - a._ia.y) > 1.5)) { a._ia = p; clearTimeout(a._idT); a._idT = setTimeout(() => { if (this.action === a && a.kind === 'move' && !a.noSnap) { a._idle = 1; a._v = 0; this.moveSel(a._lp); a._idle = 0; } }, 90); } a._lp = p;
      ({ dx, dy } = Align.move(this, a, b, dx, dy, { lock, slow, idle: a._idle })); /* v2.4.0 */
      const t1 = a.el1;
      if (t1 && t1.type === 'text' && t1.ruled && !a.noSnap && !a.penFree) { const g = this.ruledFor(a.page); if (g) { const k = Math.round((b.y + dy - g.o) / g.s); dy = g.o + k * g.s - b.y; } } /* texto "alinhar às linhas": sempre sobre a pauta */
      this.ratioLabel = a.noSnap ? 'livre' : null;
      this.selTf = { ox: b.x, oy: b.y, sx: 1, sy: 1, dx, dy };
    } else if (a.kind === 'rotate') {
      const c = { x: a.box.x + a.box.w / 2, y: a.box.y + a.box.h / 2 };
      let ang = Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(a.start.y - c.y, a.start.x - c.x);
      if (this.snapOn('snapAngle') && !a.noSnap && !a.penFree) { const sn = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12); if (Math.abs(ang - sn) < 0.06) ang = sn; } // gruda a cada 15°
      this.selTf = { ox: b.x, oy: b.y, sx: 1, sy: 1, dx: 0, dy: 0, rot: ang, cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
    } else if (a.free && this.selTextOne()) { /* v2.42.0: a mesma regra de quando se digita (textbox.js) */
      const h = a.hh || 'se', b1 = a.tb || (a.tb = elBBox(a.el)), dy = (p.y - a.start.y) / z; let dx = (p.x - a.start.x) / z, rs = null;
      if (h.length === 1) { const R = h === 'e', ed = R ? b1.x + b1.w : b1.x, r = Align.resize(this, a, 0, ed + dx, R ? b1.x : b1.x + b1.w, [b1.y, b1.y + b1.h], ed); dx = r.edge - ed; rs = r.res; }
      const r = txResize(a.el, h, b1, dx, dy, a.fim); if (a.el.ruled && r.k) { this.applyRuled(a.page, r.n, true); r.box = elBBox({ ...r.n }); }
      Align.set(this, a, r.one ? null : rs); a.lp = p; this.ratioLabel = r.k ? 'Letra ' + fmtW(txSize(r.n.size, 1)) : r.one ? 'Uma linha' : null; this.selTf = { ox: 0, oy: 0, sx: 1, sy: 1, dx: 0, dy: 0, free: true, node: r.n, box: r.box };
    } else if (a.free && (a.el.type === 'text' || a.el.type === 'table')) { // texto e tabela: largura e altura livres (o texto reflui, não muda a letra)
      const hh = a.hh || 'se', dX = hh.includes('e') ? 1 : hh.includes('w') ? -1 : 0, dY = hh.includes('s') ? 1 : hh.includes('n') ? -1 : 0;
      const rb = a.rb; let w = Math.max(8 / z, rb.w + dX * (p.x - a.start.x) / z), h = Math.max(8 / z, rb.h + dY * (p.y - a.start.y) / z);
      const ex = dX < 0 ? rb.x + rb.w - w : rb.x + w, ey = dY < 0 ? rb.y + rb.h - h : rb.y + h; /* borda que está andando */
      /* v2.4.0: a borda que anda gruda em bordas/centros visíveis ou deixa o tamanho igual ao de outro objeto */
      const fxE = dX < 0 ? rb.x + rb.w : rb.x, fyE = dY < 0 ? rb.y + rb.h : rb.y; let rsX = null, rsY = null;
      if (dX) { const r = Align.resize(this, a, 0, ex, fxE, [rb.y, rb.y + h], dX < 0 ? rb.x : rb.x + rb.w); w = Math.abs(r.edge - fxE); rsX = r.res; }
      if (dY) { const r = Align.resize(this, a, 1, ey, fyE, [rb.x, rb.x + w], dY < 0 ? rb.y : rb.y + rb.h); h = Math.abs(r.edge - fyE); rsY = r.res; }
      let label = null;
      if (dX && dY && this.snapOn('snapRatio') && !a.noSnap && !a.penFree) {
        for (const [r, lab] of [[1, '1:1'], [a.ratio, 'proporção original']]) { if (Math.abs(w / h - r) / r < 0.06) { h = w / r; label = lab; break; } }
      }
      Align.set(this, a, Align.join(rsX, label ? null : rsY)); this.ratioLabel = a.noSnap ? 'livre' : label;
      const t = { ox: dX < 0 ? rb.x + rb.w : rb.x, oy: dY < 0 ? rb.y + rb.h : rb.y, sx: w / rb.w, sy: h / rb.h, dx: 0, dy: 0, free: true };
      if (a.el.type === 'table' && dX && dY && !a.noSnap) { /* v1.44.2: canto = a tabela inteira na mesma proporção, com a escrita junto (letras e espessuras escalam) */
        const k = Math.max(0.05, (w / rb.w + h / rb.h) / 2), tu = { ox: t.ox, oy: t.oy, sx: k, sy: k, dx: 0, dy: 0 }, map = new Map();
        for (const x of a.page.elements) if (a.attached.has(x.id)) map.set(x.id, transformEl(x, tu));
        map.set(a.el.id, transformEl(a.el, tu)); this.tPreview = { map, removed: [] }; this.selTf = null; this.ratioLabel = null; Align.set(this, a, null);
      }
      else if (a.el.type === 'table') { const n = transformEl(a.el, t); this.tPreview = Tables.relayout(a.page, a.el, n, null, null, a.page.elements.filter((x) => a.attached.has(x.id))); this.selTf = null; }
      else this.selTf = t;
    } else { /* v0.22: cantos mantêm a proporção (ancorados no canto oposto); lados esticam só a largura ou só a altura */
      const hh = a.hh || 'se', dX = hh.includes('e') ? 1 : hh.includes('w') ? -1 : 0, dY = hh.includes('s') ? 1 : hh.includes('n') ? -1 : 0;
      /* v2.39.0: numa forma sozinha a conta é pela geometria, sem a espessura do contorno (que não escala) — antes "mesma altura" e a borda
         grudada ficavam ~1 espessura fora do lugar. m = meia espessura; Align continua vendo a borda de fora */
      const m = a.free && a.el.type === 'shape' ? Math.max(0, Math.min((a.el.width || 0) / 2, (b.w - 1) / 2, (b.h - 1) / 2)) : 0, q = { x: b.x + m, y: b.y + m, w: b.w - 2 * m, h: b.h - 2 * m };
      const bw = Math.max(q.w, 1), bh = Math.max(q.h, 1), fx = (bw + dX * (p.x - a.start.x) / z) / bw, fy = (bh + dY * (p.y - a.start.y) / z) / bh;
      let sx, sy, rs = null;
      if (dX && dY) sx = sy = Math.max(0.05, Math.max(fx, fy));
      else if (dX) { sx = Math.max(0.05, fx); sy = 1; } else { sy = Math.max(0.05, fy); sx = 1; }
      { /* v2.4.0: a borda que anda (ou a borda de lado, no canto) gruda / fica com o tamanho de outro objeto */
        const ax = dX ? 0 : 1, dir = ax ? dY : dX, fixed = ax ? (dY < 0 ? q.y + q.h : q.y) : (dX < 0 ? q.x + q.w : q.x), out = (v) => fixed + dir * (v + m), sz = (ax ? bh : bw) * (ax ? sy : sx);
        const cross = ax ? [b.x, b.x + bw * sx + 2 * m] : [b.y, b.y + bh * sy + 2 * m], raw = out(sz), r = Align.resize(this, a, ax, raw, fixed - dir * m, cross, out(ax ? bh : bw));
        if (Math.abs(r.edge - raw) > 1e-9) { const k = Math.max(0.05, (Math.abs(r.edge - fixed) - m) / (ax ? bh : bw)); if (dX && dY) sx = sy = k; else if (ax) sy = k; else sx = k; } rs = r.res; }
      Align.set(this, a, rs);
      this.selTf = { ox: dX < 0 ? q.x + q.w : q.x, oy: dY < 0 ? q.y + q.h : q.y, sx, sy, dx: 0, dy: 0, free: !!a.free };
      this.ratioLabel = dX && dY ? null : `${Math.round(sx * 100)}% × ${Math.round(sy * 100)}%`;
    }
    this.requestRender();
  },
  /* a prévia estava na camada de cima e vai ser gravada: a camada segura a página, já com o resultado, até o Android mostrar o desenho novo (draw). Todo gesto que
     grava o que estava em prévia passa por aqui */
  holdPage(page, web) { if (page && (web || (typeof NatPage !== 'undefined' && NatPage.on()))) this._mvHold = { pids: new Set([page.id]), t: performance.now() }; },
  endMoveSel() {
    const a = this.action || this._lastAction; if (a && a.lp && this.selTf && this.selTf.box) { a.fim = 1; const A = this.action; this.action = a; this.moveSel(a.lp); this.action = A; } /* solta com a letra num número inteiro */ Align.clear(this); this.ratioLabel = null;
    if (this.tPreview) return this.commitTablePreview();
    const t = this.selTf; this.selTf = null; if (!t) return this.requestRender(); if (t.box && !Today.calm()) this._selAn = { b: t.box, t: performance.now(), id: a.el.id };
    const page = this.pageById(this.sel.pageId), att = (a && a.attached) || new Set();
    /* v2.28.3 (relato de 19/12: rastro/fantasma ao mover a seleção numa nota comum): na escrita nativa (NatInk) o Android recebe a página
       nova depois; a camada de cima continua cobrindo a página (já com os itens no lugar novo) até ele confirmar (draw, _mvHold, máx. 0,9 s) */
    /* v2.47: vale também na tela infinita e na página com PDF, em que os blocos da página web vão um a um para o Android */
    this.holdPage(page);
    const apply = (e) => (t.node ? { ...t.node, id: e.id } : t.rot != null ? rotateEl(txAuto(e), t.rot, t.cx, t.cy) : transformEl(e, t));
    /* v0.58: ao MOVER, se o centro do que foi movido cai em outra página, os itens passam para ela (coordenadas convertidas; um passo do desfazer) */
    const moved = [...this.selElements(), ...(!t.free ? page.elements.filter((x) => att.has(x.id)) : [])], plain = a && a.kind === 'move' && !t.node && t.rot == null && t.sx === 1 && t.sy === 1 && this.note.mode !== 'infinite';
    let dest = -1; const si = this.pageIdx(page);
    if (plain && moved.length) { const bb = bboxUnion(moved.map(apply)), o = this.layout[si]; if (bb) { const d = this.pageIndexAt(o.x + bb.x + bb.w / 2, o.y + bb.y + bb.h / 2); if (d >= 0 && d !== si) dest = d; } }
    if (dest >= 0) {
      const tp = this.note.pages[dest], o1 = this.layout[si], o2 = this.layout[dest], ox = o1.x - o2.x, oy = o1.y - o2.y;
      for (const e of moved) { const n = transformEl(apply(e), { ox: 0, oy: 0, sx: 1, sy: 1, dx: ox, dy: oy }); this.recRemove(page, e); this.recAdd(tp, n); }
      this.sel = { pageId: tp.id, ids: new Set(this.sel.ids) }; if (this._mvHold) this._mvHold.pids.add(tp.id); this.opCommit(); UI.buildSelBar && UI.buildSelBar();  return;
    }
    for (const e of this.selElements()) { let n = apply(e);
      if (e.type === 'table' && !n.rot) { /* v1.44.2: escrita que já estava onde a tabela foi solta não vira "da tabela" (noAtt); a lista guarda só o que ainda está por cima dela */
        n = Tables.keepOut(page.elements, n, new Set([...this.sel.ids, ...att])); }
      this.recReplace(page, e, n); }
    if (!t.free || (a && a.inkScale)) for (const e of page.elements.filter((x) => att.has(x.id))) this.recReplace(page, e, apply(e)); // escrita dentro da tabela vai junto
    this.raiseOverTables(page, this.sel.ids);
    this.opCommit();
  },
  /* v1.44.1: o que foi solto em cima de uma tabela que está ACIMA dele na ordem da página sobe para logo depois dela
     (as células pintadas cobriam a escrita, e ela não andava junto com a tabela). Mesmo passo do desfazer. */
  raiseOverTables(page, ids) {
    for (const id of [...ids]) {
      const els = page.elements, i = els.findIndex((x) => x.id === id), e = els[i]; if (i < 0 || e.type === 'table') continue;
      const b = elBBox(e), cx = b.x + b.w / 2, cy = b.y + b.h / 2; let top = -1;
      for (let j = i + 1; j < els.length; j++) { const T = els[j]; if (T.type === 'table' && !T.rot && cx >= T.x && cx <= T.x + T.w && cy >= T.y && cy <= T.y + T.h) top = j; }
      for (let j = 0; j < els.length; j++) { const T = els[j]; if (T.type === 'table' && T.noAtt && T.noAtt.includes(id) && cx >= T.x && cx <= T.x + T.w && cy >= T.y && cy <= T.y + T.h) this.recReplace(page, T, { ...T, noAtt: T.noAtt.filter((q) => q !== id) }); } /* levado de propósito para dentro: passa a ser da tabela */
      if (top < 0) continue;
      this.recRemove(page, e); this.recAdd(page, e, top); /* depois de tirar, a tabela desceu 1: índice "top" = logo depois dela */
    }
  },
  /* v2.6: a linha cresce quando a escrita passa do fundo da célula (S.tableGrow, padrão ligado). v2.66 (pedido de 27/12/2026): perto do fim da guia a coluna
     alarga; com a tabela na borda da folha, abre outra guia embaixo. Chamado no endDraw; devolve as chaves do que cresceu (ou null). O aumento é um passo
     só dele no desfazer, e desfazer trava aquele crescimento naquela célula (_ng: chave → traço que o causou), até refazer ou apagar o traço */
  _ng: new Map(),
  tableGrow(page, el) {
    const b = elBBox(el); if (!b) return null; const L = page.elements, find = (x) => [...L].reverse().find((e) => e.type === 'table' && !e.rot && !e.lock && x >= e.x && x <= e.x + e.w && b.y >= e.y && b.y <= e.y + e.h), dy = b.y + Math.min(b.h * 0.3, 6);
    let cx = b.x + b.w / 2, t = find(cx); const sx = b.x + Math.min(b.w * 0.1, 3), t0 = find(sx); if (!t && !t0) return null;
    { /* letra ou palavra que começou nesta célula, continuando o que estava escrito, e passou para a do lado (ou para fora da tabela) */
      const u0 = t0 && Tables.up(t0), c0 = u0 && Tables.cellAt(u0, sx, dy), I0 = u0 && Tables.info(u0), b0 = c0 && I0.blocks.get(I0.own[c0.r][c0.c]), c1 = t === t0 && t && Tables.cellAt(u0, cx, dy);
      if (b0 && (!c1 || I0.own[c1.r][c1.c] !== b0.k) && this.cellInk(page, u0, b0, new Set([el.id])).some((e) => { const q = elBBox(e); return q.y < b.y + b.h && q.y + q.h > b.y && b.x - (q.x + q.w) < Math.max(12, b.h) && q.x < b.x; })) { t = t0; cx = sx; } }
    if (!t) return null; let u = Tables.up(t); const cell = Tables.cellAt(u, cx, dy); if (!cell) return null;
    const I = Tables.info(u), bl = I.blocks.get(I.own[cell.r][cell.c]); if (!bl || I.gone.has(bl.k)) return null;
    if (this._tg && this._tg.id === t.id && this._tg.k === bl.k) this._tg.i = Tables.lineOf(Tables.gys(I, tableGrid(u), bl), b.y + b.h / 2);
    if (Store.settings.tableGrow === false) return null; const key = t.id + '|' + bl.k + '|', out = [], now = () => { t = L.find((e) => e.id === t.id); u = Tables.up(t); };
    const apply = (n) => { for (const [id, x] of Tables.relayout(page, u, n, null, null, Tables.attached(page, u, new Set([el.id])), bl.k).map) { const o = L.find((y) => y.id === id); if (o) this.recReplace(page, o, x); } now(); };
    if (!this._ng.has(key + 'r')) {
      { const was = this._ln, x = this.cellNewLine(page, u, bl, el, b); if (x) { this.recReplace(page, t, x); now(); if (this._ln !== was) out.push(key + 'r'); } }
      const g = tableGrid(u), { rh } = Tables.dims(u), over = b.y + b.h - g.ys[bl.r2 + 1]; if (over > Math.max(2, rh[bl.r2] * 0.06)) { apply(Tables.growRow(u, bl.r2, rh[bl.r2] + over + Math.max(4, rh[bl.r2] * 0.15))); out.push(key + 'r'); }
    }
    if (!this._ng.has(key + 'e')) { const R = this.cellEnd(page, u, bl, el, b); if (R) { if (R.w) apply(Tables.resizeCol(u, bl.c2, Tables.dims(u).cw[bl.c2] + R.w)); else { const x = this.linePut(page, u, bl, el, b, R.Y); this.recReplace(page, t, x); this._ln = { id: u.id, k: bl.k, n: R.Y.length, med: R.med, els: [] }; } out.push(key + 'e'); } }
    return out.length ? out : null;
  },
  /* chegou ao fim da guia? {w: quanto alargar a coluna} | {Y: guias, com a nova embaixo} | null. Só conta escrita corrida: número encostado à direita, sublinhado e traço comprido não */
  cellEnd(page, u, bl, el, b) {
    if (uiTag(el)) return null; const g = tableGrid(u), I = Tables.info(u), x1 = g.xs[bl.c], x2 = g.xs[bl.c2 + 1], W = x2 - x1, H = g.ys[bl.r2 + 1] - g.ys[bl.r], Y = Tables.gys(I, g, bl), li = Tables.lineOf(Y, b.y + b.h / 2), B = [b];
    for (const e of this.cellInk(page, u, bl, new Set([el.id]))) { const q = elBBox(e); if (Tables.lineOf(Y, q.y + q.h / 2) === li) B.push(q); }
    const hs = (B.length > 1 ? B.slice(1) : B).map((q) => q.h).filter((h) => h > 3).sort((p, q) => p - q), med = clamp(hs.length ? hs[Math.floor(hs.length / 2)] : 0, 6, Math.max(8, H * 0.8)), right = b.x + b.w, left = Math.min(...B.map((q) => q.x)), m = clamp(med * 1.1, 8, Math.max(8, W * 0.22));
    if (right < x2 - m || right - left < W * 0.5 || (b.w > med * 2.5 && b.h < b.w * 0.12) || (B.length > 1 && b.h > med * 3.2)) return null;
    const room = this.note.mode === 'infinite' ? Infinity : page.w - 2 - u.x - u.w, w = Math.min(right + m + med * 2.5 - x2, room); if (w >= med * 0.9) return { w };
    const n = Y.length; if (li !== n - 1 || n >= Tables.LMAX) return null; const sp = clamp(+((page.template || {}).spacing) || 32, 24, 40);
    return { med, Y: [...Y, Y[n - 1] + (n > 1 ? Y[n - 1] - Y[n - 2] : Math.max(Math.min(sp, H), med * 1.5))] };
  },
  /* v2.57.1: palavra escrita pelo app (sugestão, apagadinha, corretor). A célula é a do começo da palavra (at = {x, y} no corpo dela); null = fora de tabela */
  wordCell(page, at) {
    const t = [...page.elements].reverse().find((e) => e.type === 'table' && !e.rot && !e.lock && at.x >= e.x && at.x <= e.x + e.w && at.y >= e.y && at.y <= e.y + e.h); if (!t) return null;
    const u = Tables.up(t), c = Tables.cellAt(u, at.x, at.y); if (!c) return null; const I = Tables.info(u), bl = I.blocks.get(I.own[c.r][c.c]); if (!bl || I.gone.has(bl.k)) return null; const g = tableGrid(u);
    return { u, bl, x1: g.xs[bl.c], x2: g.xs[bl.c2 + 1], y1: g.ys[bl.r], y2: g.ys[bl.r2 + 1] };
  },
  /* só o que está na mesma célula (abrir lugar para a palavra não empurra a escrita da célula vizinha) */
  sameCell(page, at, els) { const C = this.wordCell(page, at); return !C ? els : els.filter((e) => { const b = elBBox(e), x = b.x + b.w / 2, y = b.y + b.h / 2; return x >= C.x1 && x <= C.x2 && y >= C.y1 && y <= C.y2; }); },
  /* a tabela abre espaço, como faz com a caneta: passou do fundo → a linha cresce; passou do lado → a coluna alarga até a borda da folha. ids = o que fica parado (a palavra e o resto da célula) */
  tableWord(page, ids, at) {
    if (Store.settings.tableGrow === false) return; const set = new Set(ids);
    for (const ax of ['c', 'r']) {
      const C = this.wordCell(page, at), E = page.elements.filter((e) => set.has(e.id)); if (!C || !E.length) return; const { u, bl } = C, b = bboxUnion(E), { cw, rh } = Tables.dims(u); let n = null;
      if (ax === 'c') { const pad = Math.min(10, rh[bl.r] * 0.2), over = Math.min(b.x + b.w + pad - C.x2, page.w - 2 - u.x - u.w); if (b.x + b.w > C.x2 - 1 && over > 0.5) n = Tables.resizeCol(u, bl.c2, cw[bl.c2] + over); }
      else { const over = b.y + b.h - C.y2; if (over > Math.max(2, rh[bl.r2] * 0.06)) n = Tables.growRow(u, bl.r2, rh[bl.r2] + over + Math.max(4, rh[bl.r2] * 0.15)); }
      if (n) for (const [id, x] of Tables.relayout(page, u, n, null, null, Tables.attached(page, u, set), bl.k).map) { const o = page.elements.find((y) => y.id === id); if (o) this.recReplace(page, o, x); }
    }
  },
  /* escrita (caneta) com o centro dentro da célula */
  cellInk(page, u, bl, skip) { const g = tableGrid(u); return Tables.attached(page, u, skip).filter((e) => { if (e.type !== 'stroke' || e.tool === 'highlighter') return false; const b = elBBox(e), x = b.x + b.w / 2, y = b.y + b.h / 2; return x >= g.xs[bl.c] && x <= g.xs[bl.c2 + 1] && y >= g.ys[bl.r] && y <= g.ys[bl.r2 + 1]; }); },
  /* guias novas (Y, na folha) numa célula: a linha da tabela cresce só o que falta para caber a última. Volta a tabela nova */
  linePut(page, u, bl, el, b, Y) {
    const g = tableGrid(u), o = Tables.info(u).cells[bl.k] || {}, y0 = g.ys[bl.r], H = g.ys[bl.r2 + 1] - y0;
    const n = Y.length, gap = Y[n - 1] - Y[n - 2], need = Math.max(b.y + b.h + 3, Y[n - 1] + gap * 0.36) - y0 - H, { rh } = Tables.dims(u), ln = Y.map((y) => (y - y0) / H), c = { ...u, cells: { ...u.cells, [bl.k]: { ...o, ln } } };
    if (need <= 0.5) return c; const x = Tables.growRow(c, bl.r2, rh[bl.r2] + need); x.cells = { ...x.cells, [bl.k]: { ...x.cells[bl.k], gw: r2((o.gw || 0) + need) } };
    for (const [id, q] of Tables.relayout(page, c, x, null, null, Tables.attached(page, u, new Set([el.id]))).map) { if (id === u.id) continue; const p = page.elements.find((e) => e.id === id); if (p) this.recReplace(page, p, q); } return x; 
  },
  /* v2.58.0 (pedido dele: duas escritas numa célula, dividindo o espaço): começou a escrever EMBAIXO do que já está na célula → nasce outra linha de
     escrita, na altura em que ele escreveu; as de cima não saem do lugar. Os primeiros traços acertam a altura (um "p" sozinho enganaria). Volta a tabela nova ou null */
  cellNewLine(page, u, bl, el, b) {
    const g = tableGrid(u), I = Tables.info(u), y0 = g.ys[bl.r], H = g.ys[bl.r2 + 1] - y0, o = I.cells[bl.k] || {}, A = this._ln, put = (Y) => this.linePut(page, u, bl, el, b, Y);
    if (A && A.id === u.id && A.k === bl.k && o.ln && o.ln.length === A.n && A.els.length < 6) { /* linha que acabou de nascer: assenta na base das letras */
      const Y = Tables.gys(I, g, bl), E = A.els.map((id) => page.elements.find((e) => e.id === id)); if (E.some((e) => !e)) { this._ln = null; return null; }
      if (Tables.lineOf(Y, b.y + b.h / 2) === A.n - 1 && b.y < Y[A.n - 1] + A.med) { A.els.push(el.id); const y = Align.baseline([...E, el], b); if (Math.abs(y - Y[A.n - 1]) < 1 || y < Y[A.n - 2] + A.med) return null; Y[A.n - 1] = y; return put(Y); }
    }
    if ((o.ln || [1]).length >= Tables.LMAX || uiTag(el)) return null; const ink = this.cellInk(page, u, bl, new Set([el.id])); if (!ink.length) return null;
    const Y0 = Tables.gys(I, g, bl), last = o.ln ? ink.filter((e) => { const q = elBBox(e); return Tables.lineOf(Y0, q.y + q.h / 2) === Y0.length - 1; }) : ink; if (!last.length) return null;
    const L = OCR.groupLines(last); if (!L.length) return null; const W = L[L.length - 1], hs = W.items.map((q) => q.b.h).sort((p, q) => p - q), med = hs[Math.floor(hs.length / 2)], base = Align.baseline(W.items.map((q) => q.e), { y: W.y1, h: W.h });
    /* outra linha = letra inteira abaixo da base da última; vírgula, cedilha, sublinhado e perna de letra não contam */
    if (med < 5 || b.h < med * 0.7 || b.y < base - med * 0.1 || b.y + b.h < base + med * 1.15 || b.x > W.x2) return null;
    const Y = o.ln ? Y0.slice(0, -1) : L.slice(0, -1).map((q) => Align.baseline(q.items.map((z) => z.e), { y: q.y1, h: q.h })); if (Y.length + 2 > Tables.LMAX) return null;
    this._ln = { id: u.id, k: bl.k, n: Y.length + 2, med, els: [el.id] }; if (this._tg && this._tg.id === u.id && this._tg.k === bl.k) this._tg.i = Y.length + 1; return put([...Y, base, b.y + b.h]);
  },
  /* v2.58.0: botão "Linhas de escrita" — n linhas em cada célula escolhida. Divide a altura em partes iguais; se não couber uma linha de escrita em cada
     parte, a linha da tabela cresce só o que falta. O que já estava escrito vai para as primeiras linhas; as células do lado acompanham a guia delas. */
  cellLines(n) {
    const e0 = this.selTable(), all = !this.tsel, t = this.tsel || { r1: 0, r2: 1e9, c1: 0, c2: 1e9 }; if (!e0) return; /* sem célula escolhida = a tabela toda, menos os títulos */ const page = this.pageById(this.sel.pageId), u = Tables.up(e0), I = Tables.info(u), g = tableGrid(u), { cw, rh } = Tables.dims(u), sp = clamp(+((page.template || {}).spacing) || 32, 24, 40);
    const att = Tables.attached(page, u), B = []; for (const bl of I.blocks.values()) { if (I.gone.has(bl.k)) continue; const o = I.cells[bl.k] || {}, sel = !(bl.r2 < t.r1 || bl.r > t.r2 || bl.c2 < t.c1 || bl.c > t.c2) && !(all && o.t), H = g.ys[bl.r2 + 1] - g.ys[bl.r], Y = Tables.gys(I, g, bl), ink = this.cellInk(page, u, bl), L = Y.map(() => []);
      for (const e of ink) { const q = elBBox(e); L[Tables.lineOf(Y, q.y + q.h / 2)].push(e); }
      let G = L; if (sel && !o.ln && ink.length) { const q = OCR.groupLines(ink).map((x) => x.items.map((z) => z.e)); if (q.length > 1 && q.length <= n) G = q; } /* já havia mais de uma linha escrita ali */
      B.push({ bl, sel, o, H, Y, G, hi: Math.max(0, ...G.map((x) => (x.length ? bboxUnion(x).h : 0))) }); }
    const S = B.filter((x) => x.sel); if (!S.length) return; if (S.some((x) => x.G.slice(n).some((y) => y.length))) { toast('Tem escrita na linha de baixo: apague ou mova antes de tirar a linha', 2600); return false; }
    const nrh = rh.slice(), cells = { ...u.cells }, add = new Map();
    for (const x of S) { const r = x.bl.r2, was = x.o.ln ? x.o.ln.length : 1, need = n > 1 ? n * Math.max(n > was ? Math.min(sp, x.H / was) : 0, x.hi * 1.12) : 0; if (need > x.H + 0.5) add.set(r, Math.max(add.get(r) || 0, need - x.H)); }
    if (!add.size) for (const r of new Set(S.map((x) => x.bl.r2))) { /* menos linhas: devolve o que tinha crescido, se as vizinhas couberem */
      const Q = B.filter((x) => x.bl.r <= r && x.bl.r2 >= r), gw = Math.max(0, ...Q.filter((x) => x.sel && x.o.ln && x.o.ln.length > n).map((x) => (x.o.gw || 0) * (x.o.ln.length - n) / Math.max(1, x.o.ln.length - 1))); if (!gw || Q.some((x) => !x.sel && x.o.ln)) continue;
      const min = Math.max(...Q.map((x) => x.H - Math.max(x.hi * 1.12 * (x.sel ? n : 1), 16))); const d = Math.min(gw, min); if (d > 0.5) add.set(r, -d); }
    for (const [r, d] of add) nrh[r] += d;
    for (const x of S) { const c = { ...x.o }, d = add.get(x.bl.r2) || 0; if (n > 1) { c.ln = Tables.evenLn(n); c.gw = r2(Math.max(0, (x.o.gw || 0) + d)); if (!c.gw) delete c.gw; } else { delete c.ln; delete c.gw; } if (Object.keys(c).length) cells[x.bl.k] = c; else delete cells[x.bl.k]; }
    const N = { ...u, cells, colW: cw, rowH: nrh, h: nrh.reduce((p, q) => p + q, 0) }, J = Tables.info(N), gn = tableGrid(N), pv = Tables.relayout(page, { ...u, cells: {} }, { ...N, cells: {} }, null, null, att); pv.map.set(N.id, N);
    for (const x of B) { const y0 = gn.ys[x.bl.r], y1 = gn.ys[x.bl.r2 + 1], Y = Tables.gys(J, gn, x.bl), top = y0 - g.ys[x.bl.r];
      x.G.forEach((E, i) => { if (!E.length) return; const b = bboxUnion(E), snap = x.sel && (x.G.length > 1 || n > 1 || x.o.ln), at = snap ? Align.baseline(E, b) : x.Y[Math.min(i, x.Y.length - 1)]; if (!snap && Math.abs(x.H - (y1 - y0)) < 0.5) return;
        let dy = Y[Math.min(i, Y.length - 1)] - at - top; if (b.h < y1 - y0 - 4) dy = clamp(dy, y0 + 2 - b.y - top, y1 - 2 - b.y - b.h - top); if (Math.abs(dy) < 0.3) return;
        for (const e of E) pv.map.set(e.id, transformEl(pv.map.get(e.id) || e, { ox: 0, oy: 0, sx: 1, sy: 1, dx: 0, dy })); }); }
    this.tPreview = pv; this.commitTablePreview(); this.requestRender(); return true;
  },
  /* v2.6: a guia da célula onde você escreve fica mais forte; v2.6.1: CONTINUA acesa depois de levantar a caneta, até escrever em
     outro lugar (antes apagava a cada traço e piscava). Guarda tabela + célula e recalcula a posição a cada desenho (a linha pode crescer). */
  tgStart(pi, w) {
    const G = Tables.guide(), page = this.note.pages[pi], l = this.local(pi, w.x, w.y); let tg = null;
    if (G.on) { const t = [...page.elements].reverse().find((e) => e.type === 'table' && !e.rot && l.x >= e.x && l.x <= e.x + e.w && l.y >= e.y && l.y <= e.y + e.h);
      const u = t && Tables.up(t), c = u && Tables.cellAt(u, l.x, l.y); if (c) { const I = Tables.info(u), k = I.own[c.r][c.c]; if (!I.gone.has(k)) tg = { pi, id: t.id, k, i: Tables.lineOf(Tables.gys(I, tableGrid(u), I.blocks.get(k)), l.y) }; } }
    const o = this._tg; if (o && tg && o.pi === tg.pi && o.id === tg.id && o.k === tg.k) return; /* mesma célula: nada muda */
    if (!o && !tg) return; this._tg = tg; this.requestRender();
  },
  drawTgHi(ctx) {
    const T = this._tg, page = this.note && this.note.pages[T.pi], o = this.layout[T.pi], t = page && page.elements.find((e) => e.id === T.id), G = Tables.guide();
    if (!t || !o || !G.on) { this._tg = null; return; }
    const u = Tables.up(t), I = Tables.info(u), bl = I.blocks.get(T.k); if (!bl || I.gone.has(T.k)) { this._tg = null; return; }
    const g = tableGrid(u), x0 = g.xs[bl.c], x1 = g.xs[bl.c2 + 1], pad = Tables.guidePad(x1 - x0), Y = Tables.gys(I, g, bl), y = Y[Math.min(T.i || 0, Y.length - 1)]; /* v2.58: só a linha em que está escrevendo */
    let mx = 0, my = 0; const tf = this.selTf; if (tf && this.sel && this.sel.ids.has(T.id)) { if (tf.node || tf.rot != null || tf.sx !== 1 || tf.sy !== 1) return; mx = tf.dx; my = tf.dy; } /* v2.7.1: a guia acesa anda junto com a tabela (antes ficava no lugar antigo até soltar); redimensionando/girando some */
    if (this.tPreview && this.tPreview.map.has(T.id)) return;
    const a = this.toScreen(x0 + pad + o.x + mx, y + o.y + my), b = this.toScreen(x1 - pad + o.x + mx, y + o.y + my), d = this.dpr;
    ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.strokeStyle = u.bc || '#1c6b80'; ctx.globalAlpha = Math.min(0.9, Math.max(0.45, G.op * 2.4)); ctx.lineWidth = Math.max(1.4, Math.min(2.4, this.cam.z)); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
  },
  /* v2.6.3: botão "Alinhar a escrita" — em cada célula (ou só nas selecionadas, rng = tsel), a escrita vai para o lado escolhido (v2.73: al = 'l' | 'c' | 'r',
     que a célula guarda, com ou sem escrita) e a base das letras (Align.baseline) para a linha guia. Escrita mais alta que ~85% da célula (várias linhas) só centraliza no meio
     da célula. Nunca sai da célula. Um passo no desfazer. Devolve quantas células mudaram. */
  tableAlignInk(rng, al = 'c') {
    const e0 = this.selTable(); if (!e0) return null; const page = this.pageById(this.sel.pageId), u = Tables.up(e0), I = Tables.info(u), g = tableGrid(u), by = new Map();
    for (const x of Tables.attached(page, u)) { if (uiTag(x) || x.lock) continue; const b = elBBox(x); if (!b) continue; const c = Tables.cellAt(u, b.x + b.w / 2, b.y + b.h / 2); if (!c) continue; let k = I.own[c.r][c.c];
      if (I.gone.has(k)) continue; if (I.cells[k] && I.cells[k].ln) k += '|' + Tables.lineOf(Tables.gys(I, g, I.blocks.get(k)), b.y + b.h / 2); /* v2.58: uma linha de cada vez */ if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    let n = 0, set = 0, ch = 0; const cells = { ...u.cells };
    /* coluna (ou linha) escolhida: o título que passa por ela e continua para os lados não vai junto, salvo se só houver ele */
    const hit = (bl) => !rng || !(bl.r2 < rng.r1 || bl.r > rng.r2 || bl.c2 < rng.c1 || bl.c > rng.c2), full = (bl) => !rng || (bl.r >= rng.r1 && bl.r2 <= rng.r2 && bl.c >= rng.c1 && bl.c2 <= rng.c2), some = [...I.blocks.values()].some((bl) => !I.gone.has(bl.k) && full(bl)), mine = some ? full : hit;
    for (const bl of I.blocks.values()) { if (I.gone.has(bl.k) || !mine(bl) || (cells[bl.k] || {}).al === al) continue; ch++; if ((cells[bl.k] || {}).al || al !== 'c') set++; cells[bl.k] = { ...(cells[bl.k] || {}), al }; }
    if (ch) this.recReplace(page, e0, { ...u, cells });
    for (const [kl, els] of by) {
      const [k, li] = kl.split('|'), bl = I.blocks.get(k); if (!mine(bl)) continue;
      const x0 = g.xs[bl.c], x1 = g.xs[bl.c2 + 1], y0 = g.ys[bl.r], y1 = g.ys[bl.r2 + 1], b = bboxUnion(els); if (!b) continue; Object.assign(b, Tables.inkBox(els)); const gp = Tables.guidePad(x1 - x0);
      let dx = al === 'l' ? x0 + gp - b.x : al === 'r' ? x1 - gp - b.x - b.w : (x0 + x1) / 2 - (b.x + b.w / 2), dy = li == null && b.h > (y1 - y0) * 0.85 ? (y0 + y1) / 2 - (b.y + b.h / 2) : Tables.gys(I, g, bl)[+li || 0] - Align.baseline(els, b);
      const pad = 2; if (b.w < x1 - x0 - 2 * pad) dx = clamp(dx, x0 + pad - b.x, x1 - pad - b.x - b.w); if (b.h < y1 - y0 - 2 * pad) dy = clamp(dy, y0 + pad - b.y, y1 - pad - b.y - b.h);
      if (Math.abs(dx) < 0.3 && Math.abs(dy) < 0.3) continue; n++;
      for (const x of els) this.recReplace(page, x, transformEl(x, { ox: 0, oy: 0, sx: 1, sy: 1, dx, dy }));
    }
    if (ch || n) { this.opCommit(); this.requestRender(); } return { n, set };
  },
  SIDES: { l: 'à esquerda', c: 'no centro', r: 'à direita' },
  tableAlignBtn(rng, al) {
    const S = Store.settings; al = al || S.tableAl || 'c'; if (S.tableAl !== al) { S.tableAl = al; Store.saveSettings(); }
    const R = this.tableAlignInk(rng, al), s = this.SIDES[al]; if (!R) return; UI.buildSelBar();
    toast(R.n ? `Escrita ${s} em ${R.n} ${R.n === 1 ? 'célula' : 'células'}` : R.set ? `A escrita destas células fica ${s}` : `A escrita já está ${s}`, 1600);
  },
  commitTablePreview() {
    const pv = this.tPreview; this.tPreview = null; const page = this.pageById(this.sel.pageId); if (!pv || !page) return this.requestRender(); this.holdPage(page); /* v2.71.1 (relato de 28/12: "Pisca a tabela ao redimensionar"): sem a trava, aparecia por um instante o tamanho antigo */
    for (const [id, n] of pv.map) { const old = page.elements.find((x) => x.id === id); if (old) this.recReplace(page, old, n); }
    for (const x of pv.removed) { const old = page.elements.find((y) => y.id === x.id); if (old) this.recRemove(page, old); }
    this.opCommit(); UI.buildSelBar();
  },

  /* ---------- tabela selecionada: alças de linha/coluna, células, redimensionar linhas ---------- */
  /* v0.39: tabela tem dois modos, como a caixa de texto: seleção comum (mover/redimensionar pelas alças) e "editar células"
     (faixas de linhas/colunas, células, cores, mesclar — barra das células). tEdit liga pelo botão da barra ou toque (duplo, com a caneta) na tabela */
  /* v2.6: um modo só (estilo Notewise) — tabela selecionada já mostra as faixas, os "+" e as células (antes: "mover" × "editar células") */
  tableCells() { const e = this.selTable(); return e && !e.lock ? e : null; },
  /* v2.6: botãozinho no canto de cima à esquerda (fora da tabela): toque com dedo ou caneta seleciona a tabela, em qualquer ferramenta */
  tableGripDown(p) {
    if (this.readOnly || !this.note) return false; const w = this.toWorld(p.x, p.y), pi = this.pageIndexAt(w.x, w.y, true); if (pi < 0) return false;
    const page = this.note.pages[pi], l = this.local(pi, w.x, w.y), s = Tables.GRIP, tol = 14 / this.cam.z, canLocked = (Store.settings.tools.lasso || {}).locked;
    const t = [...page.elements].reverse().find((e) => e.type === 'table' && !e.rot && (!e.lock || canLocked) && !uiTag(e) && l.x <= e.x - 1 && l.y <= e.y - 1 && l.x >= e.x - 4 - s - tol && l.y >= e.y - 4 - s - tol);
    if (!t || (this.sel && this.sel.ids.has(t.id))) return false;
    this.sel = { pageId: page.id, ids: new Set([t.id]) }; this.tsel = null; UI.buildSelBar(); this.requestRender(); hint('tgrip', 'Tabela selecionada: toque numa célula para editá-la, use o "+" para crescer e arraste as divisões', 2600); return true;
  },
  selTable() { const els = this.selElements(); return els.length === 1 && els[0].type === 'table' && !els[0].rot ? els[0] : null; },
  tableScreen(e) { const pi = this.pageIdx(this.pageById(this.sel.pageId)), o = this.layout[pi], g = tableGrid(e); return { xs: g.xs.map((x) => this.toScreen(x + o.x, 0).x), ys: g.ys.map((y) => this.toScreen(0, y + o.y).y), o, pi }; },
  tableHit(e, p) {
    const S = this.tableScreen(e), xs = S.xs, ys = S.ys, x0 = xs[0], x1 = xs[xs.length - 1], y0 = ys[0], y1 = ys[ys.length - 1];
    if (Math.hypot(p.x - (x1 + 16), p.y - (y1 + 16)) < 18) return { k: 'tscale' }; /* v2.6: canto de baixo = redimensionar a tabela toda */
    if (Math.hypot(p.x - (x1 + 16), p.y - (y0 - 12)) < 16) return { k: 'taddcol' }; /* v2.6: "+" no fim das faixas */
    if (Math.hypot(p.x - (x0 - 12), p.y - (y1 + 16)) < 16) return { k: 'taddrow' };
    { const a = Math.hypot(p.x - x0, p.y - (y0 - 12)), b = Math.hypot(p.x - (x0 - 12), p.y - y0); if (Math.min(a, b) < 12) return a <= b ? { k: 'tinscol', at: 0 } : { k: 'tinsrow', at: 0 }; } /* v2.66: "+" antes da 1ª coluna e da 1ª linha */
    if (Math.hypot(p.x - (x0 - 32), p.y - (y0 - 32)) < 19) return { k: 'tmove' }; /* v2.66: afastada para caberem os dois "+" */
    for (let j = 1; j < xs.length - 1; j++) if (xs[j] - xs[j - 1] >= 30 && xs[j + 1] - xs[j] >= 30 && Math.hypot(p.x - xs[j], p.y - (y0 - 12)) < 10) return { k: 'tinscol', at: j }; /* v2.6: "+" nas divisões */
    for (let i = 1; i < ys.length - 1; i++) if (ys[i] - ys[i - 1] >= 30 && ys[i + 1] - ys[i] >= 30 && Math.hypot(p.x - (x0 - 12), p.y - ys[i]) < 10) return { k: 'tinsrow', at: i };
    if (Math.abs(p.x - (x0 + x1) / 2) < 26 && Math.abs(p.y - (y1 + 14)) < 16) return { k: 'tallrows' }; /* v1.5: alça de baixo = altura de todas as linhas */
    if (Math.abs(p.y - (y0 + y1) / 2) < 26 && Math.abs(p.x - (x1 + 14)) < 16) return { k: 'tallcols' }; /* alça da direita = largura de todas as colunas */
    if (p.y >= y0 - 22 && p.y < y0 - 2 && p.x >= x0 && p.x <= x1) { let c = 0; while (c < e.cols - 1 && p.x > xs[c + 1]) c++; return { k: 'tcolsel', c }; }
    if (p.x >= x0 - 22 && p.x < x0 - 2 && p.y >= y0 && p.y <= y1) { let r = 0; while (r < e.rows - 1 && p.y > ys[r + 1]) r++; return { k: 'trowsel', r }; }
    if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1) {
      for (let i = 1; i < ys.length; i++) if (Math.abs(p.y - ys[i]) < 9 && !(i === ys.length - 1 && p.x > x1 - 30)) return { k: 'trowsize', r: i - 1 };
      for (let j = 1; j < xs.length; j++) if (Math.abs(p.x - xs[j]) < 9 && !(j === xs.length - 1 && p.y > y1 - 30)) return { k: 'tcolsize', c: j - 1 };
      const w = this.toWorld(p.x, p.y), cell = Tables.cellAt(e, w.x - S.o.x, w.y - S.o.y);
      if (cell) return { k: 'tcell', ...cell };
    }
    return null;
  },
  startTableAct(a) {
    const e = this.selTable(); a.table = e; a.page = this.pageById(this.sel.pageId); a.th0 = a.th;
    const th = a.th;
    if (th.k === 'tinscol' || th.k === 'tinsrow') { a.done = 1; this.tsel = null; if (!th.at && th.k === 'tinscol') this.tableLeft(); else this.tableOp((t) => (th.k === 'tinscol' ? Tables.insertCols(t, th.at) : Tables.insertRows(t, th.at))); return; }
    { const t0 = this.tsel; if (t0 && t0.id === e.id && ((th.k === 'tcolsel' && t0.mode === 'col' && th.c >= t0.c1 && th.c <= t0.c2) || (th.k === 'trowsel' && t0.mode === 'row' && th.r >= t0.r1 && th.r <= t0.r2))) { a.reorder = th.k === 'tcolsel' ? 'c' : 'r'; return; } } /* v2.6: arrastar a faixa já selecionada = mover */
    if (th.k === 'taddcol' || th.k === 'taddrow') { a.done = 1; this.tsel = null; this.tableOp((t) => (th.k === 'taddcol' ? Tables.addCol(t) : Tables.addRow(t))); return; }
    if (th.k === 'tcolsel') { this.tsel = { id: e.id, r1: 0, r2: e.rows - 1, c1: th.c, c2: th.c, a: th.c, mode: 'col' }; UI.buildSelBar(); }
    else if (th.k === 'trowsel') { this.tsel = { id: e.id, c1: 0, c2: e.cols - 1, r1: th.r, r2: th.r, a: th.r, mode: 'row' }; UI.buildSelBar(); }
    else if (th.k === 'tcell') { this.tsel = { id: e.id, ...Tables.expand(e, { r1: th.r, c1: th.c, r2: th.r, c2: th.c }), ar: th.r, ac: th.c, mode: 'cell' }; UI.buildSelBar(); }
    else if (th.k === 'trowsize' || th.k === 'tcolsize' || th.k === 'tallrows' || th.k === 'tallcols') { a.dims = Tables.dims(e); a.att = Tables.attached(a.page, e); if (th.k === 'tcolsize' || th.k === 'tallcols') a.need = Tables.needs(e, a.att); }
    this.requestRender();
  },
  /* v2.73.0: estreitando, a coluna para na largura da escrita; puxando mais 44 px, passa dela (sem salto) */
  inkStop(lim, w0, w) { return w >= lim || w0 < lim - 0.5 ? w : lim - Math.max(0, lim - w - 44 / this.cam.z); },
  moveTableAct(p) {
    const a = this.action, e = a.table, th = a.th, z = this.cam.z; if (a.done) return;
    if (a.reorder) { const S = this.tableScreen(e), L = a.reorder === 'r' ? S.ys : S.xs, v = a.reorder === 'r' ? p.y : p.x; let best = 0; for (let i = 1; i < L.length; i++) if (Math.abs(L[i] - v) < Math.abs(L[best] - v)) best = i;
      const t = this.tsel, inB = a.reorder === 'r' ? best >= t.r1 && best <= t.r2 + 1 : best >= t.c1 && best <= t.c2 + 1; this._tdrop = inB ? null : { ax: a.reorder, i: best }; this.requestRender(); return; }
    if (th.k === 'tcolsel' || th.k === 'trowsel' || th.k === 'tcell') {
      const w = this.toWorld(p.x, p.y), o = this.layout[this.pageIdx(a.page)], cell = Tables.cellAt(e, clamp(w.x - o.x, e.x + 0.1, e.x + e.w - 0.1), clamp(w.y - o.y, e.y + 0.1, e.y + e.h - 0.1));
      if (!cell) return; const t = this.tsel;
      if (t.mode === 'col') Object.assign(t, { c1: Math.min(t.a, cell.c), c2: Math.max(t.a, cell.c) });
      else if (t.mode === 'row') Object.assign(t, { r1: Math.min(t.a, cell.r), r2: Math.max(t.a, cell.r) });
      else Object.assign(t, Tables.expand(e, Tables.norm(t.ar, t.ac, cell.r, cell.c)));
      UI.buildSelBar(); this.requestRender(); return;
    }
    if (th.k === 'tallrows' || th.k === 'tallcols') { /* v1.5: todas as linhas/colunas de uma vez — mantém as proporções ou (S.tableEqual) deixa todas iguais */
      const eq = !!Store.settings.tableEqual, { cw, rh } = a.dims;
      if (th.k === 'tallrows') { const H = Math.max(10 * e.rows, e.h + (p.y - a.start.y) / z), k = H / e.h; this.tPreview = Tables.relayout(a.page, e, { ...e, colW: cw, rowH: rh.map((v) => (eq ? H / e.rows : v * k)), h: H }, null, null, a.att); }
      else { const W = Math.max(14 * e.cols, this.inkStop(Math.max(0, ...a.need.map((q) => { const n = q.c2 - q.c + 1; return eq ? (q.w / n) * e.cols : (q.w / cw.slice(q.c, q.c2 + 1).reduce((s, v) => s + v, 0)) * e.w; })), e.w, e.w + (p.x - a.start.x) / z)), k = W / e.w; this.tPreview = Tables.relayout(a.page, e, { ...e, rowH: rh, colW: cw.map((v) => (eq ? W / e.cols : v * k)), w: W }, null, null, a.att); }
      this.requestRender(); return;
    }
    if (th.k === 'trowsize') { const h = Math.max(10, a.dims.rh[th.r] + (p.y - a.start.y) / z); const n = Tables.resizeRow(e, th.r, h); this.tPreview = Tables.relayout(a.page, e, n, null, null, a.att); }
    if (th.k === 'tcolsize') { const cw = a.dims.cw, w = Math.max(14, this.inkStop(Math.max(0, ...a.need.filter((q) => q.c <= th.c && q.c2 >= th.c).map((q) => q.w - cw.slice(q.c, q.c2 + 1).reduce((s, v) => s + v, 0) + cw[th.c])), cw[th.c], cw[th.c] + (p.x - a.start.x) / z)); const n = Tables.resizeCol(e, th.c, w); this.tPreview = Tables.relayout(a.page, e, n, null, null, a.att); }
    this.requestRender();
  },
  endTableAct() {
    const a = this.action || this._lastAction, dr = this._tdrop; this._tdrop = null; /* endAction já zerou this.action */
    if (a && a.reorder && dr) { const t = this.tsel; this.tableOp((x) => (dr.ax === 'r' ? Tables.moveLines(x, 'r', t.r1, t.r2, dr.i) : Tables.moveLines(x, 'c', t.c1, t.c2, dr.i))); return; }
    if (this.tPreview) this.commitTablePreview(); else this.requestRender();
  },
  /* operações da barra de células */
  tableOp(fn) {
    const e0 = this.selTable(); if (!e0) return; const page = this.pageById(this.sel.pageId), e = Tables.up(e0);
    const res = fn(e); if (res && res.err) return toast(res.err, 2800); if (!res) return toast('A tabela precisa de pelo menos uma linha e uma coluna');
    const mine = Tables.attached(page, e), n = { ...res.n, id: e.id }, pv = Tables.relayout(page, e, n, res.rowMap, res.colMap, res.stay ? mine.filter((x) => !res.stay.has(x.id)) : mine);
    pv.map.set(n.id, Tables.keepOut(page.elements, pv.map.get(n.id), new Set(mine.map((x) => x.id)))); /* v2.77.1: linha ou coluna nova passou por cima do que está em volta */
    this.tPreview = pv; this.commitTablePreview();
    if (res.keepSel === false || !this.tsel) this.tsel = null; else if (res.tsel) this.tsel = { ...this.tsel, ...res.tsel };
    UI.buildSelBar(); this.requestRender();
  },
  /* v2.66: coluna nova à esquerda da 1ª. A tabela cresce para a direita, como nas outras; se não couber na folha e houver lugar à esquerda, cresce para lá (a escrita fica parada) */
  tableLeft(fn = (t) => Tables.insertCols(t, 0, 1), tsel) {
    const page = this.sel && this.pageById(this.sel.pageId), inf = this.note.mode === 'infinite';
    this.tableOp((t) => { const res = fn(t), d = res.n.w - t.w; if (!inf && page && t.x + res.n.w > page.w - 4 && t.x - d >= 4) res.n.x = t.x - d; return tsel ? { ...res, tsel } : res; });
  },
  /* v2.7.1: seleção de células fora da tabela (excluiu linha/coluna, desfez…) → ajusta ao tamanho atual ou some. Antes a barra
     quebrava (I.own[r] indefinido) dentro do desenho e a nota inteira ficava PRETA (relatório de 13/12, 12:05). */
  tselFit(e) {
    const t = this.tsel; if (!t) return null; if (!e || t.id !== e.id) return (this.tsel = null);
    const R = e.rows, C = e.cols; if (t.r1 > R - 1 || t.c1 > C - 1 || t.r1 < 0 || t.c1 < 0) return (this.tsel = null);
    if (t.mode === 'col') { t.r1 = 0; t.r2 = R - 1; } else if (t.mode === 'row') { t.c1 = 0; t.c2 = C - 1; }
    t.r2 = Math.min(Math.max(t.r2, t.r1), R - 1); t.c2 = Math.min(Math.max(t.c2, t.c1), C - 1); return t;
  },
  drawTableOverlay(box) {
    const e = this.selTable(); if (!e) { this.tsel = null; return; }
    this.tselFit(e);
    const ctx = this.ctx, S = this.tableScreen(e), xs = S.xs, ys = S.ys, x0 = xs[0], y0 = ys[0], x1 = xs[xs.length - 1], y1 = ys[ys.length - 1];
    ctx.save();
    // faixas de seleção de colunas (em cima) e linhas (à esquerda)
    ctx.fillStyle = UI_ACCA(.16); ctx.strokeStyle = UI_ACCA(.55); ctx.lineWidth = 1;
    for (let c = 0; c < e.cols; c++) { const on = this.tsel && this.tsel.mode === 'col' && c >= this.tsel.c1 && c <= this.tsel.c2; ctx.fillStyle = on ? UI_ACCA(.55) : UI_ACCA(.16); ctx.fillRect(xs[c] + 1.5, y0 - 18, xs[c + 1] - xs[c] - 3, 12); }
    for (let r = 0; r < e.rows; r++) { const on = this.tsel && this.tsel.mode === 'row' && r >= this.tsel.r1 && r <= this.tsel.r2; ctx.fillStyle = on ? UI_ACCA(.55) : UI_ACCA(.16); ctx.fillRect(x0 - 18, ys[r] + 1.5, 12, ys[r + 1] - ys[r] - 3); }
    // alça de mover
    ctx.fillStyle = UI_ACC; ctx.beginPath(); ctx.arc(x0 - 32, y0 - 32, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff';
    for (const [dx, dy] of [[-4, -4], [0, -4], [4, -4], [-4, 0], [0, 0], [4, 0], [-4, 4], [0, 4], [4, 4]]) { ctx.beginPath(); ctx.arc(x0 - 32 + dx, y0 - 32 + dy, 1.3, 0, Math.PI * 2); ctx.fill(); }
    { /* v1.5: alças de baixo e da direita (todas as linhas / todas as colunas); com "igualar" ligado ficam com um "=" */
      const eq = !!Store.settings.tableEqual, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const pill = (x, y, w, h, vert) => { ctx.fillStyle = UI_ACC; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) / 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
        if (eq) { if (!vert) { ctx.moveTo(x - 2.5, y - 4); ctx.lineTo(x - 2.5, y + 4); ctx.moveTo(x + 2.5, y - 4); ctx.lineTo(x + 2.5, y + 4); } else { ctx.moveTo(x - 4, y - 2.5); ctx.lineTo(x + 4, y - 2.5); ctx.moveTo(x - 4, y + 2.5); ctx.lineTo(x + 4, y + 2.5); } }
        else if (vert) { ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x, y - 6); ctx.lineTo(x + 3, y - 3); ctx.moveTo(x - 3, y + 3); ctx.lineTo(x, y + 6); ctx.lineTo(x + 3, y + 3); }
        else { ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x - 3, y - 3); ctx.lineTo(x - 6, y); ctx.lineTo(x - 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x + 6, y); ctx.lineTo(x + 3, y + 3); }
        ctx.stroke(); };
      pill(mx, y1 + 14, 34, 18, true); pill(x1 + 14, my, 18, 34, false); /* vert = arrasta na vertical */
    }
    { /* v2.6: "+" (coluna no fim / linha no fim), canto de redimensionar e células removidas tracejadas (para achar e restaurar) */
      const plus = (x, y) => { ctx.fillStyle = UI_ACC; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); ctx.stroke(); };
      plus(x1 + 16, y0 - 12); plus(x0 - 12, y1 + 16);
      const mini = (x, y) => { ctx.fillStyle = '#fff'; ctx.strokeStyle = UI_ACC; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 3.5, y); ctx.lineTo(x + 3.5, y); ctx.moveTo(x, y - 3.5); ctx.lineTo(x, y + 3.5); ctx.stroke(); };
      if (!this._tdrop) { mini(xs[0], y0 - 12); mini(x0 - 12, ys[0]); for (let j = 1; j < xs.length - 1; j++) if (xs[j] - xs[j - 1] >= 30 && xs[j + 1] - xs[j] >= 30) mini(xs[j], y0 - 12); for (let i = 1; i < ys.length - 1; i++) if (ys[i] - ys[i - 1] >= 30 && ys[i + 1] - ys[i] >= 30) mini(x0 - 12, ys[i]); }
      if (this._tdrop) { const d = this._tdrop; ctx.strokeStyle = UI_ACC; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); if (d.ax === 'r') { ctx.moveTo(x0 - 20, ys[d.i]); ctx.lineTo(x1 + 8, ys[d.i]); } else { ctx.moveTo(xs[d.i], y0 - 20); ctx.lineTo(xs[d.i], y1 + 8); } ctx.stroke(); }
      ctx.fillStyle = '#fff'; ctx.strokeStyle = UI_ACC; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x1 + 16, y1 + 16, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const I = Tables.info(Tables.up(e)); ctx.setLineDash([4, 4]); ctx.strokeStyle = UI_ACCA(.5); ctx.lineWidth = 1;
      for (const b of I.blocks.values()) if (I.gone.has(b.k)) ctx.strokeRect(xs[b.c] + 2, ys[b.r] + 2, xs[b.c2 + 1] - xs[b.c] - 4, ys[b.r2 + 1] - ys[b.r] - 4);
      ctx.setLineDash([]); }
    // células selecionadas
    if (this.tsel) { const t = this.tsel; ctx.fillStyle = UI_ACCA(.18); ctx.strokeStyle = UI_ACC; ctx.lineWidth = 2; ctx.fillRect(xs[t.c1], ys[t.r1], xs[t.c2 + 1] - xs[t.c1], ys[t.r2 + 1] - ys[t.r1]); ctx.strokeRect(xs[t.c1], ys[t.r1], xs[t.c2 + 1] - xs[t.c1], ys[t.r2 + 1] - ys[t.r1]); }
    ctx.restore();
  },
});
