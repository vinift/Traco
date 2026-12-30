/* v2.4.0 — Alinhamento novo, estilo Canva (pedido de 11/12/2026: "retire o antigo e vamos fazer de novo").
   Substitui o snap1/setGuides/drawGuides antigos (rosa tracejado, linha atravessando a página, meio da página em verde).
   - Visual: linha fina contínua no azul do app (UI_ACC), só entre o objeto movido e o objeto em que alinhou; o objeto de
     referência ganha um contorno leve; meio da página = linha da página inteira, mesma cor, um pouco mais forte.
   - Alvos: bordas e centros dos objetos VISÍVEIS na tela (formas, imagens, textos, post-its, tabelas; escrita à mão não),
     bordas e meio da página.
   - Ímã (v2.39.0, ver `pull`): gruda a 10 px de tela, segura até 14 e depois a peça alcança o dedo aos poucos (18 px), sem pulo.
     Um alvo por eixo fica "preso" (`a.al.eng`): outro só toma o lugar se estiver bem mais perto. Medidas em px de tela, em qualquer zoom.
   - Espaçamento igual (S.alignGap) e tamanho igual ao redimensionar (S.alignSize), com réguas/etiquetas.
   - Pauta/grade do modelo só com S.alignGrid (padrão desligado).
   - Seleção só de escrita à mão: só o meio da página (como na v1.77, a escrita não gruda em objetos).
   Aparece e some com um esmaecer de ~100 ms. Dois dedos ou caneta = livre (a.noSnap / a.penFree), como antes. */
const Align = {
  /* T = gruda, H = segura, C = faixa em que a peça alcança o dedo depois de soltar (px de tela). Ideia do "Oh Snap" (Fernquist e outros, 2011:
     alinhamento para toque) + as medidas do Excalidraw/tldraw (8 px com mouse; o dedo é menos preciso) */
  FULL: { T: 10, H: 14, C: 18 }, /* arrasto normal */
  NEAR: { T: 7, H: 10, C: 14 },  /* a menos de 14 px de onde começou (ajuste fino), indo na direção do alvo */
  START: { T: 5, H: 5, C: 9 },   /* já começou alinhado com esse alvo: solta fácil para ajustes de poucos px */
  INK: { T: 8, H: 12, C: 14 },   /* só escrita à mão (meio da página) */
  CELL: { T: 12, H: 14, C: 18 }, /* célula da tabela */
  opt(k) { const S = Store.settings; return k === 'alignGrid' ? !!S.alignGrid : S[k] !== false; }, /* snapTable (v2.6.2): escrita centraliza na célula da tabela, padrão ligado */
  /* prepara os alvos no início do gesto (prepSel) */
  prep(E, a) {
    const page = a.page, z = E.cam.z, o = E.layout && E.layout[a.pi] || { x: 0, y: 0 }, inf = E.note.mode === 'infinite';
    const vis = { x: E.cam.x - o.x, y: E.cam.y - o.y, w: E.W / z, h: E.H / z }, m = 0.15;
    const view = { x: vis.x - vis.w * m, y: vis.y - vis.h * m, w: vis.w * (1 + 2 * m), h: vis.h * (1 + 2 * m) };
    const els = E.selElements(), lite = els.every((e) => e.type === 'stroke' && !this.isLine(e));
    const objs = [];
    if (!lite && this.opt('snapObjects')) for (const x of page.elements) {
      if (x.bucket || E.sel.ids.has(x.id) || (a.attached && a.attached.has(x.id)) || (x.type === 'stroke' && !this.isLine(x))) continue;
      if (uiTag(x)) continue;
      const b = elBBox(x); if (!b || !rectsHit(b, view)) continue; objs.push(this.box(x) || b);
    }
    let grid = null;
    if (!lite && this.opt('alignGrid') && !inf) { const tpl = page.template || E.note.template; if (tpl && tpl.type !== 'blank') { try { grid = [E.gridLines(tpl, page, 0), E.gridLines(tpl, page, 1)]; } catch (_) {} } }
    /* v2.4.1: itens de DENTRO da seleção (formas, textos, imagens) também alinham com as bordas/centros deles — ex.: a linha de um "T" com a linha do outro */
    const inner = lite || els.length < 2 ? [] : els.filter((e) => !e.bucket && (e.type !== 'stroke' || this.isLine(e))).map((e) => this.box(e)).filter(Boolean).slice(0, 16);
    /* v2.6.2: células das tabelas visíveis — a escrita (e qualquer seleção sem tabela) centraliza na célula e assenta na linha guia */
    const cells = [];
    if (typeof Tables !== 'undefined' && this.opt('snapTable') && !els.some((e) => e.type === 'table')) {
      for (const t of page.elements) { if (t.type !== 'table' || t.rot) continue; const tb = elBBox(t); if (!tb || !rectsHit(tb, view)) continue;
        const u = Tables.up(t), I = Tables.info(u), g = tableGrid(u);
        for (const bl of I.blocks.values()) { if (I.gone.has(bl.k)) continue; const x0 = g.xs[bl.c], x1 = g.xs[bl.c2 + 1], y0 = g.ys[bl.r], y1 = g.ys[bl.r2 + 1], al = (I.cells[bl.k] || {}).al, gp = Tables.guidePad(x1 - x0), cx = al === 'l' ? x0 + gp : al === 'r' ? x1 - gp : (x0 + x1) / 2; /* v2.73: gruda no lado que a célula guarda */ Tables.gys(I, g, bl).forEach((gy, i, Y) => cells.push({ x0, x1, y0: i ? Y[i - 1] + 0.3 * (gy - Y[i - 1]) : y0, y1: i < Y.length - 1 ? gy + 0.3 * (Y[i + 1] - gy) : y1, cx, al, gy })); /* v2.58: uma faixa por linha de escrita */ } } }
    const b0 = a.b0 || bboxUnion(els);
    /* v2.16: caixa da seleção para alinhar = contorno das LETRAS nas caixas de texto (não a caixa com o espaço da linha) */
    let tb = null; if (b0 && els.some((e) => e.type === 'text')) { let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity; for (const e of els) { const q = this.box(e); if (!q) continue; x1 = Math.min(x1, q.x); y1 = Math.min(y1, q.y); x2 = Math.max(x2, q.x + q.w); y2 = Math.max(y2, q.y + q.h); } if (isFinite(x1)) tb = { ox: x1 - b0.x, oy: y1 - b0.y, w: x2 - x1, h: y2 - y1 }; }
    /* v2.16.2: linha de base da escrita vizinha (alvo leve) e da escrita selecionada */
    const wb = []; let sbOff = null;
    if (!lite && this.opt('snapObjects') && typeof OCR !== 'undefined') { try {
      const ink = page.elements.filter((x) => x.type === 'stroke' && x.tool === 'pen' && !E.sel.ids.has(x.id) && !this.isLine(x) && !uiTag(x) && rectsHit(elBBox(x), view));
      if (ink.length <= 1500) for (const L of OCR.groupLines(ink).slice(0, 80)) { if (L.items.length < 2) continue; wb.push({ y: this.baseline(L.items.map((o) => o.e), { y: L.y1, h: L.h }), x1: L.x1, x2: L.x2 }); } /* mesma conta da escrita selecionada */
      const mine = els.filter((e) => e.type === 'stroke' && e.tool === 'pen' && !this.isLine(e)); if (mine.length >= 2 && b0) sbOff = this.baseline(mine, b0) - b0.y; } catch (_) {} }
    a.al = { objs, inner, lite, inf, pw: page.w, ph: page.h, grid, eng: {}, em: {}, far: [false, false], cells, tb, wb, sbOff, bOff: cells.length && b0 ? this.baseline(els, b0) - b0.y : 0 };
  },
  /* v2.16: caixa de alinhamento de um item. Caixa de texto comum (sem moldura, post-it ou giro): do topo da letra mais alta até a LINHA DE
     BASE da última linha (as pernas do p/g não contam — a palavra assenta na linha), e da 1ª à última tinta na horizontal. Antes: a caixa
     inteira, com o espaço reservado da linha em cima e embaixo (print de 15/12: "Empréstimos" não encostava na linha do razonete). */
  box(e) {
    if (!e || e.type !== 'text' || e.sticky || e.folded || e.frame || e.rot || typeof layoutText !== 'function' || typeof measureCtx === 'undefined') return e ? elBBox(e) : null;
    try { const L = layoutText(e); let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      for (const ln of L.lines) for (const it of ln.items) { if (it.sp || !it.t.trim()) continue; measureCtx.font = it.f; const m = measureCtx.measureText(it.t);
        x1 = Math.min(x1, e.x + it.x - (m.actualBoundingBoxLeft || 0)); x2 = Math.max(x2, e.x + it.x + (m.actualBoundingBoxRight ?? it.w)); y1 = Math.min(y1, e.y + ln.base - (m.actualBoundingBoxAscent ?? L.A)); y2 = Math.max(y2, e.y + ln.base); }
      return isFinite(x1) && y2 > y1 ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : elBBox(e); } catch (_) { return elBBox(e); }
  },
  /* v2.4.2: traço da caneta RETO (linha endireitada: fino e comprido na horizontal ou vertical) conta como objeto — alinha e serve de referência */
  isLine(e) {
    if (!e || e.type !== 'stroke' || e.tool === 'highlighter') return false;
    if (e._al !== undefined && e._alN === e.pts) return e._al; const b = elBBox(e); let v = false;
    if (b) { const lo = Math.min(b.w, b.h), hi = Math.max(b.w, b.h), w = +e.width || 2; v = hi >= 24 && lo <= Math.max(6, 4 * w) && lo <= hi * 0.12; }
    try { Object.defineProperty(e, '_al', { value: v, writable: true, configurable: true, enumerable: false }); Object.defineProperty(e, '_alN', { value: e.pts, writable: true, configurable: true, enumerable: false }); } catch (_) {}
    return v;
  },
  /* v2.6.2: linha de base da escrita = mediana (pesada pelo comprimento) do ponto mais baixo de cada traço — pingos e acentos pesam pouco,
     pernas do g/p são poucas. Sem traços: o fundo da caixa. */
  baseline(els, b0) {
    const L = [];
    for (const e of els) { if (e.type !== 'stroke' || !e.pts || this.isLine(e)) continue; const P = e.pts; let my = -Infinity, len = 0; for (let i = 0; i + 2 < P.length; i += 3) { if (P[i + 1] > my) my = P[i + 1]; if (i >= 3) len += Math.hypot(P[i] - P[i - 3], P[i + 1] - P[i - 2]); } if (my > -Infinity) L.push([my, len + 0.5]); }
    if (!L.length) return b0.y + b0.h;
    L.sort((p, q) => p[0] - q[0]); const tot = L.reduce((t, x) => t + x[1], 0); let acc = 0; for (const [y, w] of L) { acc += w; if (acc >= tot / 2) return y; } return L[L.length - 1][0];
  },
  free(a) { return !!(a && (a.noSnap || a.penFree)); },
  /* --- um eixo: ax 0 = x, 1 = y. B = caixa {x,y,w,h} --- */
  pos(b, ax) { return ax ? [b.y, b.y + b.h / 2, b.y + b.h] : [b.x, b.x + b.w / 2, b.x + b.w]; },
  /* linha fina no eixo da espessura (v2.16): só o centro serve de referência — as bordas de cima/baixo de uma linha de 2 px não (pedido de 15/12) */
  thin(b, ax) { return (ax ? b.h : b.w) <= Math.max(6, 0.12 * Math.max(b.w, b.h)); },
  /* posições dos alvos de um eixo, sem repetir (montado 1× por gesto): [valor, 0 topo/1 centro/2 base, linha fina?] */
  marks(A, ax) {
    if (A['tg' + ax]) return A['tg' + ax]; const M = new Map();
    for (const ob of A.objs) { const Q = this.pos(ob, ax), ot = this.thin(ob, ax); for (const k of ot ? [1] : [0, 1, 2]) M.set(Q[k].toFixed(2) + k + ot, [Q[k], k, ot]); }
    return (A['tg' + ax] = [...M.values()]);
  },
  /* v2.39.0: alvos a até `lim` da posição CRUA (a do dedo): {d = quanto falta, at, kind, key, pen, …}. `strict` = só topo↔topo, centro↔centro,
     base↔base (e linhas finas), sem bordas da página nem grade */
  cands(E, a, B, ax, lim, { vals: allow, inner, strict } = {}) {
    const A = a.al, z = E.cam.z, P = this.pos(B, ax), out = [];
    const Bt = this.thin(B, ax), cb = 1.5 / z; /* cb: o centro de linha fina tem preferência */
    let vals = allow || [0, 1, 2]; if (Bt && vals.includes(1)) vals = [1];
    const put = (d, at, kind, id, extra, pen = 0) => { if (Math.abs(d) <= lim) out.push({ d, at, kind, key: kind + id + '@' + at.toFixed(2), pen, ...extra }); }, xp = 2.5 / z; /* v2.4.1: topo↔topo, centro↔centro, base↔base têm preferência */
    if (!A.inf && this.opt('snapPage') && !(strict && A.lite)) {
      const L = ax ? A.ph : A.pw; put(L / 2 - P[1], L / 2, 'pc', 1, { vi: 1 });
      if (!A.lite && !strict) for (const vi of vals) for (const t of [0, L]) put(t - P[vi], t, 'pe', vi, { vi });
    }
    const near = this.marks(A, ax), sc = (P, th, id, ex) => { /* P = posições da peça; th = ela é linha fina */
      for (const vi of th ? [1] : [0, 1, 2]) { if (!ex.inr && !vals.includes(vi)) continue; for (const [q, k, ot] of near) { const d = q - P[vi]; if (d > lim || d < -lim) continue; const fine = ot || th || Bt && !ex.inr; if (!strict || k === vi || fine) put(d, q, 'o', id + vi, { ...ex, vi: ex.inr ? -1 : vi }, (k === vi || fine ? 0 : xp) - (k === 1 && vi === 1 && fine ? cb : 0)); } } };
    sc(P, Bt && !allow, '', {}); (inner || []).forEach((ib, n) => sc(this.pos(ib, ax), this.thin(ib, ax), 'i' + n + '.', { inr: 1 }));
    if (ax && !strict && A.sbCur != null && A.wb) for (const L of A.wb) put(L.y - A.sbCur, L.y, 'wb', 0, { vi: -2, L }, 1.5 / z); /* v2.16.2: escrita na mesma linha de base (mais fraco que as formas) */
    if (!strict && A.grid && A.grid[ax] && A.grid[ax].s) { const g = A.grid[ax], q = g.s * z, m = { T: Math.min(6, q * 0.2), H: Math.min(9, q * 0.3), C: Math.min(9, q * 0.2) }; for (const vi of vals) { const t = g.o + Math.round((P[vi] - g.o) / g.s) * g.s; put(t - P[vi], t, 'g', vi, { vi, m }, 1 / z); } }
    return out;
  },
  /* v2.39.0: o ímã de um eixo. `L` = alvos (cands), `slot` = nome do eixo no gesto, `m` = {T, H, C} (função do alvo ou objeto), `dist(c)` = distância
     que vale para grudar. Devolve {d = correção sobre a posição do dedo, on = alvo quando está EXATO nele}.
     Preso num alvo: até H fica nele; de H a H + C a peça anda mais rápido que o dedo até alcançá-lo (sem pulo, e dá para parar a poucos px do
     alvo); voltando o dedo, volta para o alvo pelo mesmo caminho. As medidas ficam as de quando grudou (`a.al.em`), senão a peça pularia
     no meio. `lock` = eixo travado: segura pelo menos 14 px. */
  pull(a, slot, L, z, m, dist, lock) {
    const A = a.al, M = (c) => c.m || m(c), px = (c) => Math.abs(c.d) * z, ds = dist || px, was = A.eng[slot];
    let cur = (was && L.find((c) => c.key === was)) || null, em = A.em[slot]; if (cur && lock && em.H < 14) em = { ...em, H: 14, C: 16 }; if (cur && px(cur) >= em.H + em.C) cur = null;
    /* alcançando o dedo (H…H + C): correção da peça agora; outro alvo só a puxa quando ela também está perto dele
       (sem salto grande no meio do movimento) ou quando o dedo para (`A.idle`) */
    const ramp = (c, q) => c.d - Math.sign(c.d) * (px(c) - q.H) * (q.H + q.C) / q.C / z, dr = cur && px(cur) > em.H ? ramp(cur, em) : null;
    let best = null, bs = 0; for (const c of L) { if (dr != null && !A.idle && ds(c) > 2 && Math.abs(c.d - dr) * z > M(c).T) continue; if (c === cur || ds(c) > M(c).T || px(c) > M(c).H) continue; const sc = Math.max(0, ds(c) + c.pen * z); if (!best || sc < bs - 1e-6) { best = c; bs = sc; } }
    if (cur && best && !(px(cur) > em.H ? ds(best) < px(cur) : ds(best) < px(cur) * (A.idle ? 0.6 : 0.25) && px(cur) - ds(best) >= 1.5)) best = null; /* preso num alvo, só troca se o outro estiver quase embaixo do dedo (com o dedo parado, se estiver mais perto): não treme entre dois vizinhos */
    const c = best || cur; A.eng[slot] = c ? c.key : null; if (!c) return { d: 0, on: null }; if (best) em = A.em[slot] = M(best);
    return px(c) <= em.H ? { d: c.d, on: c } : { d: ramp(c, em), on: null };
  },
  /* espaçamento igual no eixo ax (só ao mover): vizinhos que se sobrepõem no outro eixo */
  gaps(E, a, B, ax, lim) {
    const A = a.al; if (A.lite || !this.opt('alignGap')) return [];
    const z = E.cam.z, tol = lim, out = [], s0 = ax ? B.y : B.x, s1 = s0 + (ax ? B.h : B.w), o0 = ax ? B.x : B.y, o1 = o0 + (ax ? B.w : B.h);
    const row = A.objs.filter((b) => { const p0 = ax ? b.x : b.y, p1 = p0 + (ax ? b.w : b.h); return p1 > o0 && p0 < o1; }).map((b) => { const p0 = ax ? b.y : b.x; return { b, a0: p0, a1: p0 + (ax ? b.h : b.w) }; });
    if (!row.length) return out;
    const left = row.filter((r) => r.a1 <= s0 + tol).sort((p, q) => q.a1 - p.a1), right = row.filter((r) => r.a0 >= s1 - tol).sort((p, q) => p.a0 - q.a0);
    const L = left[0], R = right[0], size = s1 - s0; if (!L && !R) return out;
    const cross = (Math.max(o0, ...row.map((r) => ax ? r.b.x : r.b.y)) + Math.min(o1, ...row.map((r) => (ax ? r.b.x + r.b.w : r.b.y + r.b.h)))) / 2;
    const take = (n0, refs, gap) => { const d = n0 - s0; if (Math.abs(d) <= lim) out.push({ d, at: n0, kind: 'gap', key: 'gap@' + n0.toFixed(1), pen: 0.5 / z, gap, refs, cross }); };
    if (L && R) { const g = (R.a0 - L.a1 - size) / 2; if (g > 0) take(L.a1 + g, [[L.a1, L.a1 + g], [L.a1 + g + size, R.a0]], g); }
    if (L) { const LL = row.filter((r) => r !== L && r.a1 <= L.a0 + 1e-6).sort((p, q) => q.a1 - p.a1)[0]; if (LL) { const g = L.a0 - LL.a1; if (g > 0) take(L.a1 + g, [[LL.a1, L.a0], [L.a1, L.a1 + g]], g); } }
    if (R) { const RR = row.filter((r) => r !== R && r.a0 >= R.a1 - 1e-6).sort((p, q) => p.a0 - q.a0)[0]; if (RR) { const g = RR.a0 - R.a1; if (g > 0) take(R.a0 - g - size, [[R.a0 - g, R.a0], [R.a1, RR.a0]], g); } }
    return out;
  },
  /* MOVER: b = caixa original da seleção, dx/dy = deslocamento CRU do dedo; o.lock = eixo travado (0 = x, 1 = y, null) pelo arrasto reto de
     tables.js; o.slow = dedo devagar ou parado. v2.39.0: eixo travado não é mais surdo — a peça mantém a altura (ou a coluna) enquanto o dedo
     desvia até 14 px, mas gruda se houver alvo perto dali quando o dedo vai devagar (antes, alvo de 4 a 19 px de lado nunca era alcançado) */
  move(E, a, b, dx, dy, o = {}) {
    if (!a.al || this.free(a)) { if (a.al) a.al.eng = {}; this.set(E, a, null); return { dx, dy }; }
    const A = a.al, z = E.cam.z, raw = [dx, dy], D = [dx, dy], res = { lines: [], refs: [], gaps: [], pc: [null, null] }, T = A.tb;
    for (const ax of [0, 1]) if (Math.abs(raw[ax]) * z >= 14) A.far[ax] = true; /* saiu do lugar: voltar para perto do começo já não é "ajuste fino" */
    A.idle = !!o.idle; A.sbCur = A.sbOff == null ? null : b.y + dy + A.sbOff;
    for (const ax of [0, 1]) {
      const r = raw[ax], lock = o.lock === ax, near = !A.far[ax], strict = near || lock, went = A.far[1 - ax], lim = 32 / z;
      const B = T ? { x: b.x + T.ox + D[0], y: b.y + T.oy + D[1], w: T.w, h: T.h } : { x: b.x + D[0], y: b.y + D[1], w: b.w, h: b.h };
      const inner = A.inner.map((ib) => ({ x: ib.x + D[0], y: ib.y + D[1], w: ib.w, h: ib.h })), L = this.cands(E, a, B, ax, lim, { inner, strict });
      if (!strict) L.push(...this.gaps(E, a, B, ax, lim));
      if (!strict || (went && (o.slow || String(A.eng[ax]).startsWith('cell')))) { /* descer reto para dentro da célula também centraliza (devagar) */
        /* v2.6.2: célula da tabela sob o centro da seleção — x: meio da célula; y: base da escrita na linha guia */
        const cx = B.x + B.w / 2, cy = B.y + B.h / 2, c = A.cells.find((q) => cx >= q.x0 && cx <= q.x1 && cy >= q.y0 && cy <= q.y1);
        if (c) { const at = ax ? c.gy : c.cx, d = at - (ax ? B.y + A.bOff : c.al === 'l' ? B.x : c.al === 'r' ? B.x + B.w : cx); if (Math.abs(d) <= lim) L.push({ d, at, kind: 'cell', key: 'cell@' + at.toFixed(2), pen: -1 / z, m: this.CELL, c }); } }
      /* t0 = distância do alvo ao lugar de onde a peça saiu (no eixo travado é onde ela está) */
      const t0 = (c) => (c.d + r) * z;
      const m = (c) => near && Math.abs(t0(c)) < 0.5 ? this.START : A.lite ? this.INK : !strict ? this.FULL
        : went ? { T: o.slow ? 8 : -1, H: 14, C: 18 } /* andando para o lado: só gruda na altura quando o dedo desacelera (não sobe e desce por cima de cada peça) */
        : { ...this.NEAR, T: Math.abs(r) * z >= 1 && Math.sign(r) === Math.sign(t0(c)) ? this.NEAR.T : 3 }; /* indo na direção do alvo; senão só o quase exato */
      const p = this.pull(a, ax, L, z, m, lock || (near && went) ? (c) => Math.min(Math.abs(c.d) * z, Math.abs(t0(c))) : null, lock);
      if (!A.eng[ax] && lock) { const f = Math.abs(r) * z; D[ax] = f <= 14 ? 0 : Math.sign(r) * Math.min(f, (f - 14) * 30 / 16) / z; continue; } /* altura mantida até 14 px; daí a 30 alcança o dedo (tables.js destrava) */
      D[ax] = r + p.d; const s = p.on; if (!s) continue;
      if (s.kind === 'cell') { const c = s.c; res.lines.push(ax ? [c.x0 + 4, c.gy, c.x1 - 4, c.gy] : [c.cx, c.y0 + 4, c.cx, c.y1 - 4]); continue; }
      if (s.kind === 'gap') { res.gaps.push({ ax, cross: s.cross, segs: s.refs, gap: s.gap }); continue; }
      this.lineFor(a, res, { x: b.x + D[0], y: b.y + D[1], w: b.w, h: b.h }, ax, s);
    }
    this.set(E, a, res); return { dx: D[0], dy: D[1] };
  },
  /* REDIMENSIONAR: a borda que anda (valor `edge` no eixo ax; `start` = onde ela estava) gruda em bordas/centros; ou o tamanho fica igual ao de outro objeto */
  resize(E, a, ax, edge, fixed, cross, start = edge) {
    if (!a.al || this.free(a)) { if (a.al) a.al.eng = {}; return { edge, res: null }; }
    const A = a.al, z = E.cam.z, lim = 32 / z, res = { lines: [], refs: [], gaps: [], sizes: [], pc: [null, null] };
    if (Math.abs(edge - start) * z >= 14) A.far[ax] = true;
    const B = ax ? { x: cross[0], w: cross[1] - cross[0], y: edge, h: 0 } : { y: cross[0], h: cross[1] - cross[0], x: edge, w: 0 };
    const L = this.cands(E, a, B, ax, lim, { vals: [0] });
    if (this.opt('alignSize') && !A.lite) { const sz = Math.abs(edge - fixed), dir = Math.sign(edge - fixed) || 1;
      for (const ob of A.objs) { const os = ax ? ob.h : ob.w, d = (os - sz) * dir; if (Math.abs(d) <= lim) L.push({ d, at: os, kind: 'size', key: 'size@' + os.toFixed(2), pen: 0.5 / z, size: ob }); } }
    const p = this.pull(a, 'r' + ax, L, z, (c) => (!A.far[ax] && Math.abs(c.d + edge - start) * z < 0.5 ? this.START : A.far[ax] ? this.FULL : this.NEAR)), s = p.on, ne = edge + p.d;
    if (!s) return { edge: ne, res: null };
    const mine = ax ? { x: cross[0], w: cross[1] - cross[0], y: Math.min(ne, fixed), h: Math.abs(ne - fixed) } : { y: cross[0], h: cross[1] - cross[0], x: Math.min(ne, fixed), w: Math.abs(ne - fixed) };
    if (s.size) { res.sizes.push({ ax, boxes: [mine, s.size], lab: ax ? 'mesma altura' : 'mesma largura' }); res.refs.push(s.size); } else this.lineFor(a, res, mine, ax, s);
    return { edge: ne, res };
  },
  join(p, q) { if (!p) return q; if (!q) return p; return { lines: [...p.lines, ...q.lines], refs: [...p.refs, ...q.refs], gaps: [], sizes: [...(p.sizes || []), ...(q.sizes || [])], pc: [p.pc[0] ?? q.pc[0], p.pc[1] ?? q.pc[1]] }; },
  /* linha-guia do alinhamento s no eixo ax para a caixa NB */
  lineFor(a, res, NB, ax, s) {
    const A = a.al;
    if (s.kind === 'pc' || s.kind === 'pe') { res.lines.push(ax ? [0, s.at, A.pw, s.at, s.kind === 'pc'] : [s.at, 0, s.at, A.ph, s.kind === 'pc']); if (s.kind === 'pc') res.pc[ax] = s.at; return; }
    if (s.kind === 'wb') { res.lines.push([Math.min(NB.x, s.L.x1), s.at, Math.max(NB.x + NB.w, s.L.x2), s.at]); return; }
    const hit = A.objs.filter((ob) => this.pos(ob, ax).some((v) => Math.abs(v - s.at) < 0.5));
    let c0 = ax ? NB.x : NB.y, c1 = c0 + (ax ? NB.w : NB.h);
    for (const ob of hit) { c0 = Math.min(c0, ax ? ob.x : ob.y); c1 = Math.max(c1, ax ? ob.x + ob.w : ob.y + ob.h); res.refs.push(ob); }
    res.lines.push(ax ? [c0, s.at, c1, s.at] : [s.at, c0, s.at, c1]);
  },
  /* guarda as guias do quadro (com esmaecer) */
  set(E, a, res) {
    const has = res && (res.lines.length || res.gaps.length || (res.sizes && res.sizes.length));
    const now = performance.now();
    if (has) { const key = JSON.stringify([res.lines, res.gaps.map((g) => g.segs), (res.sizes || []).length]); if (!this.cur || this.cur.key !== key) { const keep = this.cur && this.cur.a >= 1; this.cur = { ...res, pi: a.pi, key, t: keep ? now - 100 : now, a: keep ? 1 : 0 }; } else Object.assign(this.cur, res); this.out = null; }
    else if (this.cur) { this.out = { ...this.cur, t: now }; this.cur = null; }
    E.guides = this.cur || this.out ? { align: 1 } : null;
  },
  clear(E) { if (this.cur) { this.out = { ...this.cur, t: performance.now() }; this.cur = null; } E.guides = this.out ? { align: 1 } : null; if (this.out) E.requestRender(); },
  /* desenho (chamado pelo Editor.drawGuides no quadro) */
  draw(E) {
    const now = performance.now(); let g = this.cur, al = 1;
    if (g) { al = Math.min(1, (now - g.t) / 100); g.a = al; if (al < 1) E.requestRender(); }
    else if (this.out) { g = this.out; al = 1 - (now - g.t) / 120; if (al <= 0) { this.out = null; E.guides = null; return; } E.requestRender(); }
    if (!g || !E.note || !E.note.pages[g.pi]) return;
    const ctx = E.ctx, z = E.cam.z, px = 1 / z; E.pageTf(ctx, g.pi); ctx.save(); ctx.globalAlpha = al; ctx.setLineDash([]); ctx.lineCap = 'round';
    /* contorno leve dos objetos de referência */
    ctx.strokeStyle = UI_ACCA(0.45); ctx.lineWidth = px; const pd = 2 * px;
    for (const r of g.refs || []) ctx.strokeRect(r.x - pd, r.y - pd, r.w + 2 * pd, r.h + 2 * pd);
    /* linhas */
    ctx.strokeStyle = UI_ACC;
    for (const [x1, y1, x2, y2, mid] of g.lines || []) { const ext = mid ? 0 : 8 * px, hz = y1 === y2; ctx.lineWidth = (mid ? 1.5 : 1) * px; ctx.beginPath(); if (hz) { ctx.moveTo(x1 - ext, y1); ctx.lineTo(x2 + ext, y2); } else { ctx.moveTo(x1, y1 - ext); ctx.lineTo(x2, y2 + ext); } ctx.stroke(); }
    if (g.pc && g.pc[0] != null && g.pc[1] != null) { ctx.fillStyle = UI_ACC; ctx.beginPath(); ctx.arc(g.pc[0], g.pc[1], 3.5 * px, 0, Math.PI * 2); ctx.fill(); }
    /* espaçamento igual: réguas com pontas e a medida */
    for (const gp of g.gaps || []) for (const [s0, s1] of gp.segs) {
      ctx.lineWidth = px; ctx.beginPath(); const c = gp.cross, t = 4 * px;
      if (gp.ax) { ctx.moveTo(c, s0); ctx.lineTo(c, s1); ctx.moveTo(c - t, s0); ctx.lineTo(c + t, s0); ctx.moveTo(c - t, s1); ctx.lineTo(c + t, s1); }
      else { ctx.moveTo(s0, c); ctx.lineTo(s1, c); ctx.moveTo(s0, c - t); ctx.lineTo(s0, c + t); ctx.moveTo(s1, c - t); ctx.lineTo(s1, c + t); }
      ctx.stroke(); this.pill(ctx, px, String(Math.round(gp.gap)), gp.ax ? c + 8 * px : (s0 + s1) / 2, gp.ax ? (s0 + s1) / 2 : c - 12 * px, gp.ax ? 'l' : 'c');
    }
    for (const sz of g.sizes || []) for (const b of sz.boxes) { const cx = b.x + b.w / 2, cy = b.y + b.h / 2; this.pill(ctx, px, sz.lab, sz.ax ? b.x + b.w + 8 * px : cx, sz.ax ? cy : b.y + b.h + 12 * px, sz.ax ? 'l' : 'c'); }
    ctx.restore();
  },
  pill(ctx, px, txt, x, y, al) {
    ctx.font = `600 ${11 * px}px system-ui, sans-serif`; const tw = ctx.measureText(txt).width, pd = 5 * px, h = 16 * px, w = tw + 2 * pd, x0 = al === 'l' ? x : x - w / 2, y0 = y - h / 2;
    ctx.fillStyle = UI_ACC; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, w, h, 8 * px); else ctx.rect(x0, y0, w, h); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(txt, x0 + pd, y0 + h / 2);
  },
};
