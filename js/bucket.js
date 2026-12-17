'use strict';
/* ===== v2.18 — Lata de tinta (ferramenta 'fill'): tocar dentro de uma área fechada por linhas/formas preenche a área =====
   Como funciona: desenha as linhas da página (traços da caneta e contornos das formas, engrossados um pouco para fechar frestas)
   numa tela invisível em volta do toque, faz o "flood fill" a partir do ponto tocado, alarga a mancha para entrar embaixo das
   linhas, tapa os buracos (escrita dentro da área) e contorna a borda de fora → forma `poly` fechada com preenchimento
   transparente (`fill` + `fillA`, sem contorno, `bucket: 1`), posta ATRÁS de tudo na página (as linhas e a escrita ficam por cima).
   Marca-texto, imagens, texto, tabelas e outros preenchimentos não contam como parede. */
const Bucket = {
  GAP: 1.6, /* frestas até ~3 unidades da página fecham */
  HOLE_A: 500, HOLE_D: 18, /* v2.25.2: buraco com ≥ 500 un.² vazias e ≥ 18 un. nos dois lados = forma dentro da área, não é tapado (miolo de letra é bem menor) */
  walls(page, skip) {
    const out = [];
    for (const e of page.elements) {
      if (e === skip || e.bucket || e.hidden) continue;
      if (e.type === 'stroke' && e.tool === 'pen') out.push({ ...e, color: '#000', opacity: 1, fade: null, dash: null, width: (e.width || 1) + this.GAP });
      else if (e.type === 'shape') out.push({ ...e, fill: null, color: '#000', opacity: 1, fade: null, dash: null, width: Math.max(0.6, e.width || 0) + this.GAP });
    }
    return out;
  },
  /* devolve {pts} (coordenadas da página) ou {err} */
  /* v2.18.1: duas passadas — a 1ª (grossa, ±1400 un.) acha a área; a 2ª refaz só na caixa dela com resolução alta (até 12 px por
     unidade, ~6 M pixels), senão no zoom alto a borda ficava serrilhada e com frestas brancas junto às linhas (print de 16/12, 750%) */
  region(page, lx, ly, inf) {
    const c = this.region0(page, lx, ly, inf, null, true); if (c.err || !c.pts) return c; /* v2.25.2: a 1ª passada só acha a caixa (sem buracos) */
    const full = () => this.region0(page, lx, ly, inf);
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity; for (let i = 0; i < c.pts.length; i += 2) { bx0 = Math.min(bx0, c.pts[i]); bx1 = Math.max(bx1, c.pts[i]); by0 = Math.min(by0, c.pts[i + 1]); by1 = Math.max(by1, c.pts[i + 1]); }
    const M = 12 + 3 / c.s; let x0 = bx0 - M, y0 = by0 - M, x1 = bx1 + M, y1 = by1 + M;
    if (!inf) { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(page.w, x1); y1 = Math.min(page.h, y1); }
    const s2 = Math.min(12, Math.sqrt(6e6 / Math.max(1, (x1 - x0) * (y1 - y0))));
    if (s2 < c.s * 1.3) return full();
    const f = this.region0(page, lx, ly, inf, { x0, y0, x1, y1, s: s2 });
    return f.err ? full() : f;
  },
  region0(page, lx, ly, inf, box, noHoles) {
    const R = 1400; let x0 = lx - R, y0 = ly - R, x1 = lx + R, y1 = ly + R;
    if (!inf) { x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(page.w, x1); y1 = Math.min(page.h, y1); }
    if (box) ({ x0, y0, x1, y1 } = box);
    const s = box ? box.s : Math.min(2, 1800 / Math.max(x1 - x0, y1 - y0)), W = Math.max(4, Math.ceil((x1 - x0) * s)), H = Math.max(4, Math.ceil((y1 - y0) * s));
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    for (const e of this.walls(page)) { try { ctx.save(); drawElement(ctx, e); ctx.restore(); } catch (_) { ctx.restore(); } }
    const A = ctx.getImageData(0, 0, W, H).data, N = W * H, wall = new Uint8Array(N);
    for (let i = 0; i < N; i++) wall[i] = A[i * 4 + 3] > 60 ? 1 : 0;
    const sx = Math.floor((lx - x0) * s), sy = Math.floor((ly - y0) * s);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) return { err: 'fora' };
    if (wall[sy * W + sx]) return { err: 'linha' };
    /* flood fill (pilha de pixels) */
    const m = new Uint8Array(N), st = [sy * W + sx]; m[st[0]] = 1; let n = 0, open = false;
    while (st.length) { const i = st.pop(), x = i % W, y = (i - x) / W; n++;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { open = true; break; }
      const nb = [i - 1, i + 1, i - W, i + W]; for (const j of nb) if (!m[j] && !wall[j]) { m[j] = 1; st.push(j); } }
    if (open) return { err: 'aberta' };
    if (n < 12) return { err: 'pequena' };
    /* alarga para baixo das linhas (metade da fresta + 1 px), só sobre parede */
    const d = Math.max(1, Math.round((this.GAP / 2 + 0.6) * s + 1)); /* v2.18.1: entra um pouco mais embaixo da linha (sem fresta branca) */
    { let fr = []; for (let i = 0; i < N; i++) if (m[i] === 1) { const x = i % W; if ((x > 0 && wall[i - 1]) || (x < W - 1 && wall[i + 1]) || (i >= W && wall[i - W]) || (i < N - W && wall[i + W])) fr.push(i); }
      for (let k = 0; k < d && fr.length; k++) { const nx = []; for (const i of fr) { const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !m[j] && wall[j]) { m[j] = 1; nx.push(j); } } fr = nx; } } /* em camadas, só a partir da borda */
    /* tapa os buracos: tudo que não é alcançável da borda por fora da mancha */
    const out = new Uint8Array(N), q = []; const push = (i) => { if (!out[i] && !m[i]) { out[i] = 1; q.push(i); } };
    for (let x = 0; x < W; x++) { push(x); push(N - W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (q.length) { const i = q.pop(), x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W); }
    /* v2.25.2: buraco = pedaço cercado pela mancha. Pequeno (miolo de letra escrita dentro da área) é tapado como antes; grande e
       com espaço vazio dentro (círculo/forma desenhado dentro da área, print de 17/12) fica DE FORA do preenchimento */
    const holes = [], lab = new Int32Array(N), a2 = s * s, Q = new Int32Array(N);
    if (!noHoles) for (let i0 = 0; i0 < N; i0++) { if (out[i0] || m[i0] || lab[i0]) continue;
      const id = holes.length + 1; let qn = 1; Q[0] = i0; lab[i0] = id; let free = 0, hx0 = W, hy0 = H, hx1 = 0, hy1 = 0;
      const add = (j) => { if (!out[j] && !m[j] && !lab[j]) { lab[j] = id; Q[qn++] = j; } };
      for (let k = 0; k < qn; k++) { const i = Q[k], x = i % W, y = (i - x) / W; if (!wall[i]) free++; if (x < hx0) hx0 = x; if (x > hx1) hx1 = x; if (y < hy0) hy0 = y; if (y > hy1) hy1 = y;
        if (x > 0) add(i - 1); if (x < W - 1) add(i + 1); if (i >= W) add(i - W); if (i < N - W) add(i + W); }
      const big = free / a2 >= this.HOLE_A && Math.min(hx1 - hx0 + 1, hy1 - hy0 + 1) / s >= this.HOLE_D; holes.push({ id, comp: big ? Q.slice(0, qn) : null, big }); }
    for (let i = 0; i < N; i++) m[i] = out[i] ? 0 : 1;
    const keep = holes.filter((h) => h.big); for (const h of keep) for (const i of h.comp) m[i] = 0;
    /* contorno de fora (Moore) */
    const P = this.trace(m, W, H, 1); if (!P || P.length < 4) return { err: 'pequena' };
    const ep = Math.max(0.7, 0.12 * s); /* ~0,12 unidade da página */
    let simp = this.simplify(P, ep);
    /* v2.25.3: cada buraco grande vira um contorno em `holes` (preenchido par-ímpar). O corte de largura zero da v2.25.2 deixava um fio branco no desenho do Android (print 17/12) */
    const toPg = (L) => { const o = []; for (const [x, y] of L) o.push(Math.round((x0 + (x + 0.5) / s) * 100) / 100, Math.round((y0 + (y + 0.5) / s) * 100) / 100); return o; };
    const hl = []; for (const h of keep) { const hm = new Uint8Array(N); for (const i of h.comp) hm[i] = 1; const HP = this.trace(hm, W, H, 1); if (HP && HP.length >= 4) hl.push(toPg(this.simplify(HP, ep))); }
    return { pts: toPg(simp), s, holes: hl };
  },
  /* contorno (Moore) da região marcada com v na máscara; devolve [[x, y]] em pixels */
  trace(m, W, H, v) {
    const N = W * H; let st0 = -1; for (let i = 0; i < N; i++) if (m[i] === v) { st0 = i; break; } if (st0 < 0) return null;
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], dirOf = (dx, dy) => D.findIndex((q) => q[0] === dx && q[1] === dy);
    const ins = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x] === v;
    let cx = st0 % W, cy = (st0 - cx) / W, b = 4; const P = [[cx, cy]], sX = cx, sY = cy; let first = null, guard = 4 * N + 16;
    while (guard-- > 0) { let found = -1; for (let k = 1; k <= 8; k++) { const nd = (b + k) % 8; if (ins(cx + D[nd][0], cy + D[nd][1])) { found = nd; break; } }
      if (found < 0) break; /* pixel isolado */
      const px = cx + D[(found + 7) % 8][0], py = cy + D[(found + 7) % 8][1], nx = cx + D[found][0], ny = cy + D[found][1];
      b = dirOf(px - nx, py - ny); if (b < 0) b = (found + 4) % 8;
      if (cx === sX && cy === sY) { if (first && first[0] === nx && first[1] === ny) break; if (!first) first = [nx, ny]; }
      cx = nx; cy = ny; P.push([cx, cy]); }
    if (P.length > 1 && P[P.length - 1][0] === P[0][0] && P[P.length - 1][1] === P[0][1]) P.pop();
    return P;
  },
  simplify(P, ep) { /* laço fechado: simplifica em duas metades */
    let far = 0, fd = -1; for (let i = 1; i < P.length; i++) { const d = (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
    return this.rdp(P.slice(0, far + 1), ep).concat(this.rdp(P.slice(far).concat([P[0]]), ep).slice(1, -1));
  },
  rdp(P, eps) {
    if (P.length < 3) return P; const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
    while (st.length) { const [a, b] = st.pop(); const [ax, ay] = P[a], [bx, by] = P[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1; let mi = -1, md = eps;
      for (let i = a + 1; i < b; i++) { const d = Math.abs((P[i][0] - ax) * dy - (P[i][1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
      if (mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
    return P.filter((_, i) => keep[i]);
  },
};
Object.assign(Editor, {
  fillAt(w) {
    if (!this.note || this.readOnly) return; const inf = this.note.mode === 'infinite';
    const pi = this.pageIndexAt(w.x, w.y, inf); if (pi < 0) return; const page = this.note.pages[pi], l = this.local(pi, w.x, w.y);
    const st = Store.settings.tools.fill || (Store.settings.tools.fill = { color: '#93c5fd', opacity: 0.45 });
    let r; try { r = Bucket.region(page, l.x, l.y, inf); } catch (e) { console.warn('lata de tinta', e); return toast('Não deu para preencher aqui', 1800); }
    if (r.err) return toast({ aberta: 'A área não está fechada: feche a abertura nas linhas e toque de novo', linha: 'Toque dentro da área, não em cima da linha', pequena: 'Área pequena demais', fora: 'Toque dentro da página' }[r.err] || 'Não deu para preencher', 2200);
    const el = { id: uid(), type: 'shape', kind: 'poly', closed: true, pts: r.pts, color: st.color, width: 0, fill: st.color, fillA: st.opacity ?? 0.45, bucket: 1 };
    if (r.holes && r.holes.length) el.holes = r.holes; /* v2.25.3: formas fechadas dentro da área ficam sem tinta */
    this.recAdd(page, el, 0); this.opCommit(); this._lastFill = { page, el };
  },
  /* v2.25.3: logo depois de pintar, tocar noutra cor da lata troca a cor dessa área (vale enquanto a pintura for a última ação: desfazer volta a cor) */
  recolorLastFill(c) {
    const L = this._lastFill, op = this.undoStack && this.undoStack[this.undoStack.length - 1];
    if (!L || this.tool !== 'fill' || !op || !op.changes.some((x) => x.el === L.el) || !L.page.elements.includes(L.el)) { this._lastFill = null; return false; }
    if ((L.el.fill || '').toLowerCase() === (c || '').toLowerCase()) return true;
    const n = { ...L.el, color: c, fill: c }; this.recReplace(L.page, L.el, n); this.opCommit(); this._lastFill = { page: L.page, el: n }; return true;
  },
});
