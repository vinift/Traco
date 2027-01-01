'use strict';
/* ===== v2.105.0 — Peças de um recorte (pedido de 01/01/2027: no PDF "está disposta de uma forma… o que está lado a lado ficar em cima e embaixo") =====
   Uma imagem com partes separadas por espaço em branco ganha um botão na barra da seleção. Cada toque: outro arranjo (lado a lado ↔ em cima e embaixo) →
   peças soltas → como no PDF. Escolhas dele: botão (o app não decide sozinho) e só imagem (não vira texto).
   • Cada peça é a MESMA foto com outra moldura (e.crop): nada perde qualidade, nada é gravado de novo. e.pz = {g: conjunto, i: peça, n, c: moldura de antes}.
   • find acha as peças numa cópia pequena: fundo = a cor mais comum na beirada. Faixas de linhas que têm um corredor branco em comum viram colunas; sem
     colunas, os blocos separados por um vão maior que o das linhas. Ligado por seta, linha ou moldura = uma peça só. */
const Pecas = {
  C: new Map(), /* blob|moldura → peças [{x, y, w, h}] em frações da foto, ou null */
  key(e) { const c = e.crop; return e.blobId + (c ? '|' + [c.x, c.y, c.w, c.h].map((v) => v.toFixed(4)).join() : ''); },
  ok(e) { return !!(e && e.type === 'image' && e.blobId && !e.rot && !e.mx && !e.my && !e.lock); },
  /* ---------- achar as peças ---------- */
  scan(bmp, c) {
    const bw = bmp.width * c.w, bh = bmp.height * c.h, k = Math.min(1, 900 / Math.max(bw, bh)), W = Math.max(1, Math.round(bw * k)), H = Math.max(1, Math.round(bh * k)); if (W < 40 || H < 20) return null;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(bmp, bmp.width * c.x, bmp.height * c.y, bw, bh, 0, 0, W, H); const D = x.getImageData(0, 0, W, H).data; cv.width = cv.height = 0;
    const N = new Map(); let tot = 0; const see = (i) => { const q = ((D[i] >> 4) << 8) | ((D[i + 1] >> 4) << 4) | (D[i + 2] >> 4); N.set(q, (N.get(q) || 0) + 1); tot++; }; for (let i = 0; i < W; i++) { see(i * 4); see(((H - 1) * W + i) * 4); } for (let j = 0; j < H; j++) { see(j * W * 4); see((j * W + W - 1) * 4); }
    const [bg, bn] = [...N].sort((a, b) => b[1] - a[1])[0]; if (bn < 0.5 * tot) return null; /* foto: sem fundo liso */ const R = ((bg >> 8) & 15) * 16 + 8, G = ((bg >> 4) & 15) * 16 + 8, B = (bg & 15) * 16 + 8, M = new Uint8Array(W * H); for (let i = 0, p = 0; i < M.length; i++, p += 4) M[i] = Math.abs(D[p] - R) + Math.abs(D[p + 1] - G) + Math.abs(D[p + 2] - B) > 60 ? 1 : 0;
    return { M, W, H };
  },
  /* trechos cheios de um vetor de contagem */
  runs(A) { const L = []; let s = -1; for (let i = 0; i <= A.length; i++) { if (i < A.length && A[i]) { if (s < 0) s = i; } else if (s >= 0) { L.push([s, i]); s = -1; } } return L; },
  med(L) { const a = L.slice().sort((p, q) => p - q); return a.length ? a[a.length >> 1] : 0; },
  split({ M, W, H }) {
    const rows = new Uint32Array(H); for (let j = 0, i = 0; j < H; j++) for (let x = 0; x < W; x++, i++) rows[j] += M[i]; const L = this.runs(rows); if (!L.length) return null;
    const cols = (y1, y2) => { const A = new Uint8Array(W); for (let j = y1; j < y2; j++) for (let x = 0, i = j * W; x < W; x++, i++) if (M[i]) A[x] = 1; return A; }, box = (x1, x2, y1, y2) => { let a = x2, b = x1, c = y2, d = y1; for (let j = y1; j < y2; j++) for (let x = x1, i = j * W + x1; x < x2; x++, i++) if (M[i]) { if (x < a) a = x; if (x + 1 > b) b = x + 1; if (j < c) c = j; if (j + 1 > d) d = j + 1; } return b > a ? { x1: a, x2: b, y1: c, y2: d } : null; };
    const lh = this.med(L.map(([a, b]) => b - a).filter((h) => h > 3)) || 8, tall = (i) => L[i][1] - L[i][0] > 0.07 * W /* quadro ou figura, não linha de texto */, TF = Math.max(0.018 * W, 6), TT = Math.max(0.02 * W, 6, Math.min(1.1 * lh, 0.045 * W)); let T = TT; const minW = Math.max(0.08 * W, 1.5 * TT);
    const K = L.map(([a, b]) => cols(a, b)), gut = (A) => { const r = this.runs(A), g = []; for (let i = 1; i < r.length; i++) if (r[i][0] - r[i - 1][1] >= T) g.push([r[i - 1][1], r[i][0]]); return g; };
    /* corredores de uma faixa, sem deixar coluna fininha (marcador, número) sozinha */
    const good = (A) => { const r = this.runs(A); if (!r.length) return []; let g = gut(A), x0 = r[0][0]; const xe = r[r.length - 1][1]; g = g.filter((q) => { if (q[0] - x0 < minW) return false; x0 = q[1]; return true; }); while (g.length && xe - g[g.length - 1][1] < minW) g.pop(); return g; };
    const P = [], plain = []; let col = false; const flush = () => { if (plain.length) { const b = box(0, W, L[plain[0]][0], L[plain[plain.length - 1]][1]); if (b) P.push({ ...b, rows: plain.slice() }); plain.length = 0; } };
    for (let i = 0; i < L.length;) {
      T = TT; for (let j = i; j < L.length; j++) if (tall(j)) { T = TF; break; } const sides = (j, g) => g.some(([a, b]) => K[j].some((v, x) => v && x < a) && K[j].some((v, x) => v && x >= b));
      /* lado a lado de verdade: alguma altura com os dois lados. Só linhas de texto: as colunas têm de ter largura parecida (conta e valor de um lançamento não se separam) */
      const fair = (g, U, a, z) => { g = g.filter((q) => { for (let j = a; j <= z; j++) if (sides(j, [q])) return true; return false; }); if (!g.length) return g; for (let j = a; j <= z; j++) if (tall(j)) return g; if (z - a < 1) return []; const r = this.runs(U), x1 = r[0][0], x2 = r[r.length - 1][1], w = [x1, ...g.flat(), x2], c = []; for (let k = 0; k < w.length; k += 2) c.push(w[k + 1] - w[k]); const lo = Math.min(...c); return lo >= 0.36 * (x2 - x1) || (c.length > 2 && lo >= 0.6 * Math.max(...c)) ? g : []; };
      let U = new Uint8Array(W), end = -1, G = null; for (let j = i; j < L.length; j++) { if (j > i && G && tall(j - 1) && tall(j) && L[j][0] - L[j - 1][1] >= 0.02 * H && sides(j, G) && sides(j - 1, G)) break; /* grade de quadros: cada linha é lida da esquerda para a direita */ for (let x = 0; x < W; x++) U[x] |= K[j][x]; const g = fair(good(U), U, i, j); if (g.length) { end = j; G = g; } else if (j > i && !gut(U).length && this.runs(U).length === 1 && U.filter(Boolean).length > 0.6 * W) break; }
      const both = end >= 0 && sides(i, G), gp = (k) => L[k + 1][0] - L[k][1];
      if (end < 0 || (!both && !tall(i) && tall(i + 1)) || (!both && plain.length && plain[plain.length - 1] === i - 1 && gp(i - 1) <= gp(i) * 1.15)) { plain.push(i); i++; continue; } /* fim de parágrafo não entra na coluna de baixo */
      flush(); col = true; const e = [0, ...G.map(([a, b]) => Math.round((a + b) / 2)), W]; for (let k = 0; k + 1 < e.length; k++) { const b = box(e[k], e[k + 1], L[i][0], L[end][1]); if (b) P.push(b); } i = end + 1;
    }
    flush(); if (col) return P.length > 1 && P.length <= 12 ? { P, col } : null;
    /* sem colunas: blocos um embaixo do outro */
    const g = []; for (let i = 1; i < L.length; i++) g.push(L[i][0] - L[i - 1][1]); const mg = this.med(g), TV = Math.max(0.02 * H, 5, Math.min(1.2 * lh, 0.045 * H)), big = tall, Q = []; let s = 0;
    for (let i = 1; i <= L.length; i++) if (i === L.length || (g[i - 1] >= TV && (g[i - 1] >= 1.6 * mg || big(i) || big(i - 1)))) { const b = box(0, W, L[s][0], L[i - 1][1]); if (b) Q.push(b); s = i; }
    return Q.length > 1 && Q.length <= 12 ? { P: Q, col } : null;
  },
  async find(e) {
    const k = this.key(e); if (this.C.has(k)) return this.C.get(k); let out = null; const bmp = await ImgCache.load(e.blobId);
    if (bmp) { const c = e.crop || { x: 0, y: 0, w: 1, h: 1 }, s = this.scan(bmp, c), r = s && this.split(s); if (r) { const f = (v, n) => clamp(v / n, 0, 1), m = 2; out = { col: r.col, P: r.P.map((b) => { const x = f(b.x1 - m, s.W), y = f(b.y1 - m, s.H); return { x: c.x + x * c.w, y: c.y + y * c.h, w: (f(b.x2 + m, s.W) - x) * c.w, h: (f(b.y2 + m, s.H) - y) * c.h }; }) }; } }
    if (bmp) { if (this.C.size > 60) this.C.clear(); this.C.set(k, out); } return out;
  },
  /* ---------- o botão ---------- */
  /* o que está selecionado: {e} uma imagem inteira; {g, L} um conjunto de peças (ou uma peça só: traz as outras da folha) */
  cur() {
    const E = Editor; if (!E.sel || E.readOnly) return null; const L = E.selElements(), a = L[0]; if (!a || L.some((e) => !this.ok(e))) return null; if (!a.pz) return L.length === 1 ? { e: a } : null; if (L.some((e) => !e.pz || e.pz.g !== a.pz.g)) return null;
    const page = E.pageById(E.sel.pageId), by = new Map(L.map((e) => [e.pz.i, e])); if (by.size !== L.length) return null; if (by.size < a.pz.n) for (const e of page.elements) if (e.pz && e.pz.g === a.pz.g && this.ok(e)) { const o = by.get(e.pz.i); if (L.includes(o)) continue; if (!o || Math.hypot(e.x - a.x, e.y - a.y) < Math.hypot(o.x - a.x, o.y - a.y)) by.set(e.pz.i, e); }
    return { g: a.pz.g, a, L: [...by.values()].sort((p, q) => p.pz.i - q.pz.i) };
  },
  /* chamado ao montar a barra: o botão só aparece se houver peças */
  bar(B) {
    const c = this.cur(); if (!c) return; const E = Editor, put = (f) => { const loose = c.L && !c.L[0].grp; B('pieces', c.e ? (f.col ? 'Em cima e embaixo (estava lado a lado no PDF)' : 'Lado a lado (estava um embaixo do outro)') : loose ? 'Juntar as peças como no PDF' : 'Soltar as peças, para arrastar uma a uma', () => this.next()); };
    if (c.g) return put(null); const k = this.key(c.e); if (this.C.has(k)) { const f = this.C.get(k); if (f) put(f); return; } const id = c.e.id; this.find(c.e).then((f) => { if (f && E.sel && E.sel.ids.size === 1 && E.sel.ids.has(id) && !E.action && !E.crop) { UI.buildSelBar(); E.requestRender(); } }).catch((x) => logError(x, 'peças do recorte'));
  },
  async next() {
    const c = this.cur(), E = Editor; if (!c) return; const page = E.pageById(E.sel.pageId);
    if (c.e) { const f = await this.find(c.e); if (!f || !page.elements.includes(c.e)) return; return this.lay(page, c.e, f); }
    if (c.L[0].grp) { E.holdPage(page); for (const e of c.L) { const n = { ...e }; delete n.grp; E.recReplace(page, e, n); } E.opCommit(); E.sel = null; E.requestRender(); return hint('pzLoose', 'Peças soltas: toque numa e arraste. O mesmo botão junta de novo', 4200); }
    this.back(page, c);
  },
  /* escala: quanto vale na folha a largura da foto inteira */
  full(e) { const c = e.crop || { w: 1, h: 1 }; return [e.w / c.w, e.h / c.h]; },
  lay(page, e, f) {
    const E = Editor, inf = E.note.mode === 'infinite', [fw, fh] = this.full(e), S = f.P.map((p) => ({ p, w: p.w * fw, h: p.h * fh })), gap = clamp(0.035 * e.w, 8, 20), stack = f.col, sum = (k) => S.reduce((a, s) => a + s[k], 0) + gap * (S.length - 1), max = (k) => Math.max(...S.map((s) => s[k])), W = stack ? max('w') : sum('w'), H = stack ? sum('h') : max('h');
    const k = inf ? 1 : Math.min(1, (page.w - 8) / W, (page.h - 8) / H); let x = inf ? e.x : clamp(e.x, 4, Math.max(4, page.w - 4 - W * k)), y = inf ? e.y : clamp(e.y, 4, Math.max(4, page.h - 4 - H * k)); const g = uid(), gr = uid(), ids = [], at = page.elements.indexOf(e), base = { ...e }; delete base.crop; delete base.grp;
    E.holdPage(page); E.recRemove(page, e); S.forEach((s, i) => { const n = { ...base, id: uid(), x, y, w: s.w * k, h: s.h * k, crop: s.p, grp: gr, pz: { g, i, n: S.length, c: e.crop || null } }; if (stack) y += n.h + gap * k; else x += n.w + gap * k; E.recAdd(page, n, at + i); ids.push(n.id); }); this.done(page, ids);
  },
  /* de volta a uma imagem só, como no PDF, no lugar e no tamanho em que as peças estão */
  back(page, c) {
    const E = Editor, a = c.a, [fw, fh] = this.full(a), b = bboxUnion(c.L), m = a.pz.c || { x: 0, y: 0, w: 1, h: 1 }, one = c.L.length === 1 ? a : null, w = m.w * fw, h = m.h * fh, inf = E.note.mode === 'infinite'; let x = one ? a.x : b.x, y = one ? a.y : b.y; if (!inf) { x = clamp(x, 0, Math.max(0, page.w - w)); y = clamp(y, 0, Math.max(0, page.h - h)); }
    const n = { ...a, id: uid(), x, y, w, h }; delete n.pz; delete n.grp; if (a.pz.c) n.crop = { ...a.pz.c }; else delete n.crop; const at = Math.min(...c.L.map((e) => page.elements.indexOf(e))); E.holdPage(page); for (const e of c.L) E.recRemove(page, e); E.recAdd(page, n, Math.min(at, page.elements.length)); this.done(page, [n.id]);
  },
  done(page, ids) { const E = Editor; E.opCommit(); E.sel = { pageId: page.id, ids: new Set(ids) }; UI.buildSelBar(); E.requestRender(); },
};
