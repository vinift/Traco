/* v2.4.0 — Alinhamento novo, estilo Canva (pedido de 11/12/2026: "retire o antigo e vamos fazer de novo").
   Substitui o snap1/setGuides/drawGuides antigos (rosa tracejado, linha atravessando a página, meio da página em verde).
   - Visual: linha fina contínua no azul do app (UI_ACC), só entre o objeto movido e o objeto em que alinhou; o objeto de
     referência ganha um contorno leve; meio da página = linha da página inteira, mesma cor, um pouco mais forte.
   - Alvos: bordas e centros dos objetos VISÍVEIS na tela (formas, imagens, textos, post-its, tabelas; escrita à mão não),
     bordas e meio da página. Atração de 6 px de tela em qualquer zoom; segura até 9 px (não fica pulando).
   - Espaçamento igual (S.alignGap) e tamanho igual ao redimensionar (S.alignSize), com réguas/etiquetas.
   - Pauta/grade do modelo só com S.alignGrid (padrão desligado).
   - Seleção só de escrita à mão: só o meio da página (como na v1.77, a escrita não gruda em objetos).
   Aparece e some com um esmaecer de ~100 ms. Dois dedos ou caneta = livre (a.noSnap / a.penFree), como antes. */
const Align = {
  TOL: 6, HOLD: 9,
  opt(k) { const S = Store.settings; return k === 'alignGrid' ? !!S.alignGrid : S[k] !== false; }, /* snapTable (v2.6.2): escrita centraliza na célula da tabela, padrão ligado */
  /* prepara os alvos no início do gesto (prepSel) */
  prep(E, a) {
    const page = a.page, z = E.cam.z, o = E.layout && E.layout[a.pi] || { x: 0, y: 0 }, inf = E.note.mode === 'infinite';
    const vis = { x: E.cam.x - o.x, y: E.cam.y - o.y, w: E.W / z, h: E.H / z }, m = 0.15;
    const view = { x: vis.x - vis.w * m, y: vis.y - vis.h * m, w: vis.w * (1 + 2 * m), h: vis.h * (1 + 2 * m) };
    const els = E.selElements(), lite = els.every((e) => e.type === 'stroke' && !this.isLine(e));
    const objs = [];
    if (!lite && this.opt('snapObjects')) for (const x of page.elements) {
      if (E.sel.ids.has(x.id) || (a.attached && a.attached.has(x.id)) || (x.type === 'stroke' && !this.isLine(x))) continue;
      if (typeof Tec !== 'undefined' && Tec.uiTag && Tec.uiTag(x)) continue;
      const b = elBBox(x); if (!b || !rectsHit(b, view)) continue; objs.push(this.box(x) || b);
    }
    let grid = null;
    if (!lite && this.opt('alignGrid') && !inf) { const tpl = page.template || E.note.template; if (tpl && tpl.type !== 'blank') { try { grid = [E.gridLines(tpl, page, 0), E.gridLines(tpl, page, 1)]; } catch (_) {} } }
    /* v2.4.1: itens de DENTRO da seleção (formas, textos, imagens) também alinham com as bordas/centros deles — ex.: a linha de um "T" com a linha do outro */
    const inner = lite || els.length < 2 ? [] : els.filter((e) => e.type !== 'stroke' || this.isLine(e)).map((e) => this.box(e)).filter(Boolean).slice(0, 16);
    /* v2.6.2: células das tabelas visíveis — a escrita (e qualquer seleção sem tabela) centraliza na célula e assenta na linha guia */
    const cells = [];
    if (typeof Tables !== 'undefined' && this.opt('snapTable') && !els.some((e) => e.type === 'table')) { const G = Tables.guide();
      for (const t of page.elements) { if (t.type !== 'table' || t.rot) continue; const tb = elBBox(t); if (!tb || !rectsHit(tb, view)) continue;
        const u = Tables.up(t), I = Tables.info(u), g = tableGrid(u);
        for (const bl of I.blocks.values()) { if (I.gone.has(bl.k)) continue; const x0 = g.xs[bl.c], x1 = g.xs[bl.c2 + 1], y0 = g.ys[bl.r], y1 = g.ys[bl.r2 + 1]; cells.push({ x0, x1, y0, y1, cx: (x0 + x1) / 2, gy: y0 + (y1 - y0) * G.pos }); } } }
    const b0 = a.b0 || bboxUnion(els);
    /* v2.16: caixa da seleção para alinhar = contorno das LETRAS nas caixas de texto (não a caixa com o espaço da linha) */
    let tb = null; if (b0 && els.some((e) => e.type === 'text')) { let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity; for (const e of els) { const q = this.box(e); if (!q) continue; x1 = Math.min(x1, q.x); y1 = Math.min(y1, q.y); x2 = Math.max(x2, q.x + q.w); y2 = Math.max(y2, q.y + q.h); } if (isFinite(x1)) tb = { ox: x1 - b0.x, oy: y1 - b0.y, w: x2 - x1, h: y2 - y1 }; }
    /* v2.16.2: linha de base da escrita vizinha (alvo leve) e da escrita selecionada */
    const wb = []; let sbOff = null;
    if (!lite && this.opt('snapObjects') && typeof OCR !== 'undefined') { try {
      const ink = page.elements.filter((x) => x.type === 'stroke' && x.tool === 'pen' && !E.sel.ids.has(x.id) && !this.isLine(x) && !(typeof Tec !== 'undefined' && Tec.uiTag && Tec.uiTag(x)) && rectsHit(elBBox(x), view));
      if (ink.length <= 1500) for (const L of OCR.groupLines(ink).slice(0, 80)) { if (L.items.length < 2) continue; wb.push({ y: this.baseline(L.items.map((o) => o.e), { y: L.y1, h: L.h }), x1: L.x1, x2: L.x2 }); } /* mesma conta da escrita selecionada */
      const mine = els.filter((e) => e.type === 'stroke' && e.tool === 'pen' && !this.isLine(e)); if (mine.length >= 2 && b0) sbOff = this.baseline(mine, b0) - b0.y; } catch (_) {} }
    a.al = { objs, inner, lite, inf, pw: page.w, ph: page.h, grid, hold: [null, null], cells, tb, wb, sbOff, bOff: cells.length && b0 ? this.baseline(els, b0) - b0.y : 0 };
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
  /* --- um eixo: ax 0 = x, 1 = y. B = caixa {x,y,w,h}; devolve {d, at, kind, refs, gap} ou null --- */
  pos(b, ax) { return ax ? [b.y, b.y + b.h / 2, b.y + b.h] : [b.x, b.x + b.w / 2, b.x + b.w]; },
  axisSnap(E, a, B, ax, allow, inner, strict) {
    const A = a.al, z = E.cam.z, tol = (strict ? 3 : this.TOL) / z, hold = this.HOLD / z, P = this.pos(B, ax);
    /* v2.16: linha fina (no eixo da espessura) só alinha pelo CENTRO, e o centro dela tem preferência — as bordas de cima/baixo de uma
       linha de 2 px não servem de referência (pedido de 15/12) */
    const thin = (b) => (ax ? b.h : b.w) <= Math.max(6, 0.12 * Math.max(b.w, b.h)), Bt = thin(B), cb = 1.5 / z;
    let vals = allow || [0, 1, 2]; if (Bt && vals.includes(1)) vals = [1];
    let best = null; const take = (d, at, kind, extra, pen = 0) => { const held = A.hold[ax] && Math.abs(A.hold[ax] - at) < 1e-6, lim = held ? hold : tol, sc = Math.abs(d) + pen; if (Math.abs(d) <= lim && (!best || sc < best.sc - 1e-9)) best = { d, at, kind, sc, ...extra }; }, xp = 2.5 / z; /* v2.4.1: topo↔topo, centro↔centro, base↔base têm preferência (linhas finas: não gruda topo na base) */
    if (!strict && !A.inf && this.opt('snapPage')) {
      const L = ax ? A.ph : A.pw; take(L / 2 - P[1], L / 2, 'pc', { vi: 1 });
      if (!A.lite) for (const vi of vals) for (const t of [0, L]) take(t - P[vi], t, 'pe', { vi });
    }
    const IN = (inner || []).map((ib) => this.pos(ib, ax));
    const INt = (inner || []).map((ib) => thin(ib));
    for (const ob of A.objs) { const Q = this.pos(ob, ax), ot = thin(ob), ks = ot ? [1] : [0, 1, 2];
      for (const vi of vals) for (const k of ks) if (!strict || k === vi) take(Q[k] - P[vi], Q[k], 'o', { vi }, (k === vi || ot || Bt ? 0 : xp) - (k === 1 && vi === 1 && (ot || Bt) ? cb : 0));
      IN.forEach((IP, n) => { const js = INt[n] ? [1] : [0, 1, 2]; for (const j of js) for (const k of ks) if (!strict || k === j) take(Q[k] - IP[j], Q[k], 'o', { vi: -1, inr: 1 }, (k === j || ot || INt[n] ? 0 : xp) - (k === 1 && j === 1 && (ot || INt[n]) ? cb : 0)); }); }
    if (ax && !strict && A.sbCur != null && A.wb) for (const L of A.wb) take(L.y - A.sbCur, L.y, 'wb', { vi: -2, L }, 1.5 / z); /* v2.16.2: escrita na mesma linha de base (mais fraco que as formas) */
    if (!strict && A.grid && A.grid[ax] && A.grid[ax].s) { const g = A.grid[ax]; for (const vi of vals) { const t = g.o + Math.round((P[vi] - g.o) / g.s) * g.s; take(t - P[vi], t, 'g', { vi }); } }
    return best;
  },
  /* espaçamento igual no eixo ax (só ao mover): vizinhos que se sobrepõem no outro eixo */
  gapSnap(E, a, B, ax) {
    const A = a.al; if (A.lite || !this.opt('alignGap')) return null;
    const z = E.cam.z, tol = this.TOL / z, s0 = ax ? B.y : B.x, s1 = s0 + (ax ? B.h : B.w), o0 = ax ? B.x : B.y, o1 = o0 + (ax ? B.w : B.h);
    const row = A.objs.filter((b) => { const p0 = ax ? b.x : b.y, p1 = p0 + (ax ? b.w : b.h); return p1 > o0 && p0 < o1; }).map((b) => { const p0 = ax ? b.y : b.x; return { b, a0: p0, a1: p0 + (ax ? b.h : b.w) }; });
    if (!row.length) return null;
    const left = row.filter((r) => r.a1 <= s0 + tol).sort((p, q) => q.a1 - p.a1), right = row.filter((r) => r.a0 >= s1 - tol).sort((p, q) => p.a0 - q.a0);
    const L = left[0], R = right[0], size = s1 - s0; let best = null;
    const take = (n0, refs, gap) => { const d = n0 - s0; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, gap, refs }; };
    if (L && R) { const g = (R.a0 - L.a1 - size) / 2; if (g > 0) take(L.a1 + g, [[L.a1, L.a1 + g], [L.a1 + g + size, R.a0]], g); }
    if (L) { const LL = row.filter((r) => r !== L && r.a1 <= L.a0 + 1e-6).sort((p, q) => q.a1 - p.a1)[0]; if (LL) { const g = L.a0 - LL.a1; if (g > 0) take(L.a1 + g, [[LL.a1, L.a0], [L.a1, L.a1 + g]], g); } }
    if (R) { const RR = row.filter((r) => r !== R && r.a0 >= R.a1 - 1e-6).sort((p, q) => p.a0 - q.a0)[0]; if (RR) { const g = RR.a0 - R.a1; if (g > 0) take(R.a0 - g - size, [[R.a0 - g, R.a0], [R.a1, RR.a0]], g); } }
    if (best) best.cross = (Math.max(o0, ...row.map((r) => ax ? r.b.x : r.b.y)) + Math.min(o1, ...row.map((r) => (ax ? r.b.x + r.b.w : r.b.y + r.b.h)))) / 2;
    return best;
  },
  /* MOVER: b = caixa original da seleção, dx/dy = deslocamento bruto; nearX/nearY = ainda não andou 14 px no eixo */
  move(E, a, b, dx, dy, nearX, nearY) {
    if (!a.al || this.free(a)) { this.set(E, a, null); return { dx, dy }; }
    const res = { lines: [], refs: [], gaps: [], pc: [null, null] };
    for (const ax of [0, 1]) {
      const near = ax ? nearY : nearX; a.al.sbCur = a.al.sbOff == null ? null : b.y + dy + a.al.sbOff;
      const T = a.al.tb, B = T ? { x: b.x + T.ox + dx, y: b.y + T.oy + dy, w: T.w, h: T.h } : { x: b.x + dx, y: b.y + dy, w: b.w, h: b.h };
      const inner = (a.al.inner || []).map((ib) => ({ x: ib.x + dx, y: ib.y + dy, w: ib.w, h: ib.h })), s = this.axisSnap(E, a, B, ax, null, inner, near), g = near ? null : this.gapSnap(E, a, B, ax);
      /* v2.16.2: nos primeiros 14 px (ajuste fino) só gruda no EXATO de outra forma: topo↔topo, centro↔centro, base↔base, até 3 px de tela (vídeo de 15/12: empurrões pequenos nunca alinhavam) */
      if (near && !s) { a.al.hold[ax] = null; continue; }
      let pick = s && (!g || Math.abs(s.d) <= Math.abs(g.d) + 0.5 / E.cam.z) ? s : g;
      if (!near) { /* v2.6.2: célula da tabela sob o centro da seleção — x: meio da célula; y: base da escrita na linha guia (ímã um pouco maior: 10 px, segura 14) */
        const A = a.al, cx = B.x + B.w / 2, cy = B.y + B.h / 2, c = A.cells.find((q) => cx >= q.x0 && cx <= q.x1 && cy >= q.y0 && cy <= q.y1);
        if (c) { const at = ax ? c.gy : c.cx, d = at - (ax ? B.y + A.bOff : cx), held = A.hold[ax] != null && Math.abs(A.hold[ax] - at) < 1e-6, z = E.cam.z;
          if (Math.abs(d) <= (held ? 14 : 10) / z && (!pick || Math.abs(d) <= Math.abs(pick.d) + 1 / z)) pick = { d, at, kind: 'cell', c }; } }
      if (!pick) { a.al.hold[ax] = null; continue; }
      if (pick.kind === 'cell') { if (ax) dy += pick.d; else dx += pick.d; a.al.hold[ax] = pick.at; const c = pick.c; res.lines.push(ax ? [c.x0 + 4, c.gy, c.x1 - 4, c.gy] : [c.cx, c.y0 + 4, c.cx, c.y1 - 4]); continue; }
      if (ax) dy += pick.d; else dx += pick.d;
      a.al.hold[ax] = pick === s ? s.at : null;
      const NB = { x: b.x + dx, y: b.y + dy, w: b.w, h: b.h };
      if (pick === s) this.lineFor(a, res, NB, ax, s); else res.gaps.push({ ax, cross: g.cross, segs: g.refs, gap: g.gap });
    }
    this.set(E, a, res); return { dx, dy };
  },
  /* REDIMENSIONAR: a borda que anda (valor `edge` no eixo ax) gruda em bordas/centros; ou o tamanho fica igual ao de outro objeto */
  resize(E, a, ax, edge, fixed, cross) {
    if (!a.al || this.free(a)) return { edge, res: null };
    const A = a.al, z = E.cam.z, tol = this.TOL / z, res = { lines: [], refs: [], gaps: [], sizes: [], pc: [null, null] };
    const B = ax ? { x: cross[0], w: cross[1] - cross[0], y: edge, h: 0 } : { y: cross[0], h: cross[1] - cross[0], x: edge, w: 0 };
    const s = this.axisSnap(E, a, B, ax, [0]); let best = s ? { d: s.d, s } : null;
    if (this.opt('alignSize') && !A.lite) { const sz = Math.abs(edge - fixed), dir = Math.sign(edge - fixed) || 1;
      for (const ob of A.objs) { const os = ax ? ob.h : ob.w, d = (os - sz) * dir; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, size: ob, os }; } }
    if (!best) return { edge, res: null };
    const ne = edge + best.d;
    if (best.s) { const NB = ax ? { x: cross[0], w: cross[1] - cross[0], y: Math.min(ne, fixed), h: Math.abs(ne - fixed) } : { y: cross[0], h: cross[1] - cross[0], x: Math.min(ne, fixed), w: Math.abs(ne - fixed) }; this.lineFor(a, res, NB, ax, best.s); }
    else { const mine = ax ? { x: cross[0], w: cross[1] - cross[0], y: Math.min(ne, fixed), h: Math.abs(ne - fixed) } : { y: cross[0], h: cross[1] - cross[0], x: Math.min(ne, fixed), w: Math.abs(ne - fixed) };
      res.sizes.push({ ax, boxes: [mine, best.size], lab: ax ? 'mesma altura' : 'mesma largura' }); res.refs.push(best.size); }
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
