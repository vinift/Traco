'use strict';
/* ===== v2.61.0 — Juntar o conteúdo nas folhas (pedido de 26/12/2026: folha maior "mantendo a separação e a posição em relação à grade") =====
   A folha cresce (sheet.js) e o que estava nas folhas de baixo sobe para enchê-la.
   • Bloco = tudo o que se toca na vertical (a seção com o risco da esquerda, o esquema ao lado, a tabela). Bloco nunca é partido.
   • Tudo anda em quadradinhos inteiros (a grade tem a mesma fase no alto de qualquer folha): a escrita fica na linha em que estava.
   • Dentro da mesma folha antiga os espaços não mudam. Na emenda de duas folhas o vão que sobrava vira o espaço que a própria nota usa
     entre blocos daquele tipo (título, seção, item).
   • Onde quebrar: a conta (como a de um editor de texto) pesa folha vazia contra quebra ruim; título, etiqueta e cabeçalho não ficam sozinhos embaixo.
   • Sumário, marcadores, leitura da escrita, lugar de leitura, cartões e "já li" acompanham. PDF, imagem e modelo diferente são barreiras.
   • note.rf guarda por onde cada pedaço passou: "Voltar às folhas de antes" desfaz a qualquer hora, com o que foi escrito depois. */
const Reflow = {
  step(t, w) { return t.type === 'custom' ? ((t.spacing || 0) * w) / t.bw || 1 : t.type === 'blank' ? 1 : Math.max(4, +t.spacing || 32); },
  med(L, q = 0.5) { if (!L.length) return null; const a = L.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; },
  /* blocos de uma página, de cima para baixo: {t, b, x0, x1, hs (altura dos traços da 1ª linha)} */
  blocks(els, s) {
    const L = els.map((e) => ({ e, b: elBBox(e) })).filter((o) => o.b && isFinite(o.b.y)).sort((p, q) => p.b.y - q.b.y), out = []; let c = null;
    for (const o of L) { const y2 = o.b.y + o.b.h; if (!c || o.b.y > c.b + 0.5) out.push((c = { t: o.b.y, b: y2, x0: o.b.x, x1: o.b.x + o.b.w, its: [o] })); else { c.b = Math.max(c.b, y2); c.x0 = Math.min(c.x0, o.b.x); c.x1 = Math.max(c.x1, o.b.x + o.b.w); c.its.push(o); } }
    /* pingos, acentos e apóstrofos soltos em cima da linha são do bloco de baixo */
    for (let i = out.length - 2; i >= 0; i--) { const a = out[i], n = out[i + 1]; if (n.t - a.b < s * 0.22) { n.t = a.t; n.x0 = Math.min(a.x0, n.x0); n.x1 = Math.max(a.x1, n.x1); n.b = Math.max(a.b, n.b); n.its = a.its.concat(n.its); out.splice(i, 1); } }
    for (const k of out) { k.hs = this.med(k.its.filter((o) => o.e.type === 'stroke' && o.e.tool !== 'highlighter' && o.b.y < k.t + s * 1.6 && o.b.h > 1).map((o) => o.b.h), 0.6) || 0; k.n = k.its.length; k.its = null; }
    return out;
  },
  /* o plano: páginas novas e por onde vai cada faixa das antigas. null = nada a juntar. o = {eq} */
  plan(n, W, H, { eq = false } = {}) {
    const src = n.pages.map((p) => { if (p.pdf) return { p }; const o = Sheet.calc(n, p, W, H, eq) || {}, t = o.template || p.template || n.template || {}, k = o.k || 1, w0 = p.w * k, st = Sheet.step(t, w0), s = this.step(t, w0); return { p, own: 1, k, t, s, els: o.elements || p.elements, w: Sheet.fit(w0, Sheet.px(W), st, 0), h: Sheet.fit(p.h * k, Sheet.px(H), st, 0), h0: p.h * k, st }; });
    const out = [], segs = new Map(); let changed = false;
    for (let i = 0; i < src.length;) {
      if (!src[i].own) { out.push({ keep: src[i].p }); segs.set(src[i].p.id, [{ y0: -Infinity, y1: Infinity, to: out.length - 1, dy: 0 }]); i++; continue; }
      const key = (q) => (q.own ? JSON.stringify([q.t.type, q.t.paper, Math.round(q.s * 100), Math.round(q.w), Math.round(q.h)]) : null); let j = i + 1; while (j < src.length && src[j].own && key(src[j]) === key(src[i])) j++;
      const run = src.slice(i, j); if (this.run(run, out, segs)) changed = true; i = j;
    }
    if (!changed) return null; return { pages: out, segs, src };
  },
  run(R, out, segs) {
    const s = R[0].s, H = R[0].h, w = R[0].w, B = []; R.forEach((q, pi) => { q.bl = this.blocks(q.els, s); q.bl.forEach((b, k) => B.push({ ...b, pi, first: k === 0, last: k === q.bl.length - 1 })); });
    const page = (o) => { out.push(o); return out.length - 1; };
    if (B.length === 0 || R.length < 2) { for (const q of R) { const to = page({ from: q.p, w: q.w, h: Math.max(q.h, this.tall(q, q.bl.length ? q.bl[q.bl.length - 1].b : 0)), t: q.t }); segs.set(q.p.id, [{ y0: -Infinity, y1: Infinity, to, dy: 0 }]); } return false; }
    const hm = this.med(B.filter((b) => b.hs).map((b) => b.hs)) || s * 0.5, L0 = this.med(B.map((b) => b.x0), 0.1);
    for (const b of B) { const h = b.b - b.t; b.big = b.hs / hm; b.title = b.big >= 1.45 && h < s * 4; b.lv = clamp((b.x0 - L0) / s, 0, 8); b.kind = b.title ? 't' : b.lv < 0.6 ? 's' : 'i'; b.lone = b.title || (h < s * 2.4 && b.x1 - b.x0 < w * 0.22 && b.n < 40) || (h < s * 0.6 && b.x1 - b.x0 > w * 0.4); b.low = h < s * 2.2; }
    /* espaço que a nota usa antes de cada tipo de bloco (só onde os dois estão na mesma folha) */
    const G = { t: [], s: [], i: [], a: [] }; for (let i = 1; i < B.length; i++) if (B[i].pi === B[i - 1].pi) { const g = B[i].t - B[i - 1].b; if (g < s * 5) { G[B[i].kind].push(g); G.a.push(g); } } const ga = this.med(G.a) ?? s, gap = (b) => (G[b.kind].length >= 3 ? this.med(G[b.kind]) : b.title ? Math.max(ga, s * 1.2) : ga);
    const tops = R.map((q) => q.bl.length && q.bl[0].t).filter((v) => v !== false && v !== 0 && v < s * 4), T = this.med(tops) ?? s, foot = clamp(Math.min(...R.map((q) => (q.bl.length ? q.h0 - q.bl[q.bl.length - 1].b : Infinity))), s * 0.5, s * 1.5), cap = H - foot;
    const snap = (b, y) => Math.round((y - b.t) / s) * s; /* quanto anda, em quadradinhos inteiros */
    const topDy = (b) => { if (b.first && b.t < s * 4) return 0; let d = snap(b, T); while (b.t + d < Math.min(T, s * 0.3)) d += s; return d; };
    const nextDy = (a, d, b) => { if (a.pi === b.pi) return d; const y = a.b + d, g = gap(b); let k = snap(b, y + g); while (b.t + k < y + Math.max(s * 0.35, g - s * 0.6)) k += s; return k; };
    const N = B.length, cost = new Array(N + 1).fill(Infinity), prev = new Array(N + 1).fill(0); cost[0] = 0;
    const brk = (i) => { if (!i || i >= N) return 0; const a = B[i - 1], b = B[i], g = a.pi === b.pi ? b.t - a.b : Infinity; if (a.lone || g < s * 0.35 || (a.low && b.x0 > a.x0 + s * 0.5)) return 4000; return 45 + 30 * Math.min(4, b.lv) - (b.title ? 40 : 0) - (a.pi !== b.pi ? 25 : 0) + (g < ga * 0.8 ? 60 : 0); };
    /* folha que ele deixou pela metade e a seguinte começa com título grande: começo de propósito, continua no alto de uma folha */
    const force = (i) => { if (!i || i >= N) return false; const a = B[i - 1], b = B[i]; return a.pi !== b.pi && b.title && b.big > 1.9 && a.b < R[a.pi].h0 * 0.55; };
    for (let i = 0; i < N; i++) { if (!isFinite(cost[i])) continue; let d = topDy(B[i]);
      for (let j = i; j < N; j++) { if (j > i) { if (force(j)) break; d = nextDy(B[j - 1], d, B[j]); } const y = B[j].b + d; if (y > cap && j > i) break; const c = cost[i] + brk(j + 1) + (j === N - 1 ? 0 : force(j + 1) ? 0 : 900 * Math.pow(Math.max(0, cap - y) / cap, 2)); if (c < cost[j + 1]) { cost[j + 1] = c; prev[j + 1] = i; } } }
    const cuts = []; for (let k = N; k > 0; k = prev[k]) cuts.unshift([prev[k], k]);
    const used = new Set(), at = R.map(() => []); let moved = false;
    cuts.forEach(([i, k]) => { let d = topDy(B[i]); const src = []; for (let j = i; j < k; j++) if (!src.includes(B[j].pi)) src.push(B[j].pi); const own = src.find((q) => !used.has(q)); if (own != null) used.add(own);
      const last = () => { let e = topDy(B[i]); for (let j = i + 1; j < k; j++) e = nextDy(B[j - 1], e, B[j]); return B[k - 1].b + e; }, to = page({ from: own != null ? R[own].p : null, w, h: Math.max(H, this.tall(R[0], last(), H)), t: R[0].t });
      for (let j = i; j < k; j++) { if (j > i) d = nextDy(B[j - 1], d, B[j]); at[B[j].pi].push({ t: B[j].t, b: B[j].b, to, dy: r2(d) }); if (Math.abs(d) > 0.01 || out[to].from !== R[B[j].pi].p) moved = true; } });
    R.forEach((q, pi) => { const A = at[pi]; if (!A.length) { segs.set(q.p.id, [{ y0: -Infinity, y1: Infinity, to: out.length - 1, dy: 0, blank: 1 }]); return; } segs.set(q.p.id, A.map((a, i) => ({ y0: i ? (A[i - 1].b + a.t) / 2 : -Infinity, y1: i < A.length - 1 ? (a.b + A[i + 1].t) / 2 : Infinity, to: a.to, dy: a.dy, t: a.t, b: a.b }))); });
    /* folha em branco no fim continua lá */
    const lastQ = R[R.length - 1]; if (!lastQ.bl.length) { const to = page({ from: lastQ.p, w, h: H, t: lastQ.t }); segs.set(lastQ.p.id, [{ y0: -Infinity, y1: Infinity, to, dy: 0 }]); } else if (cuts.length === R.length && !moved) return false; return moved;
  },
  tall(q, b, H = q.h) { let h = H; if (b > h * 1.02) while (h < b + 4) h += q.st || b + 4 - h; return h; },
  seg(L, y) { for (const g of L) if (y < g.y1) return g; return L[L.length - 1]; },

  /* risco de ponta a ponta (separa aulas e assuntos): acompanha a largura nova da folha. null = não é um */
  edge(e, w0, w1) {
    if (Math.abs(w1 - w0) < 1) return null; const m = w0 * 0.035, end = (a, b) => a <= m && b >= w0 - m, X = (x) => r2(x + (w1 - w0));
    if (e.type === 'shape' && e.kind === 'line') return Math.abs(e.y1 - e.y2) < 6 && end(Math.min(e.x1, e.x2), Math.max(e.x1, e.x2)) ? (e.x1 > e.x2 ? { ...e, x1: X(e.x1) } : { ...e, x2: X(e.x2) }) : null;
    if (e.type !== 'stroke' || e.pts.length < 6) return null; let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity; for (let i = 0; i < e.pts.length; i += 3) { x1 = Math.min(x1, e.pts[i]); x2 = Math.max(x2, e.pts[i]); y1 = Math.min(y1, e.pts[i + 1]); y2 = Math.max(y2, e.pts[i + 1]); }
    if (y2 - y1 > 6 || !end(x1, x2)) return null; const k = (x2 - x1 + w1 - w0) / (x2 - x1); return { ...e, pts: Array.from(e.pts, (v, i) => (i % 3 ? v : r2(x1 + (v - x1) * k))) };
  },

  /* aplica um plano (de ida ou de volta): páginas, sumário, marcadores, leitura. Devolve o mapa (página antiga, altura) → [página nova, quanto andou] */
  apply(n, P) {
    const by = new Map(P.src.map((q) => [q.p.id, q])), T = P.pages.map((o) => (o.keep ? o.keep : { ...(o.from ? this.strip(o.from) : { pdf: null }), id: o.from ? o.from.id : uid(), w: o.w, h: o.h, template: o.t && JSON.stringify(o.t) !== JSON.stringify(n.template) ? o.t : null, elements: [] })), src = new Map(), ocr = T.map(() => ({ L: [], ok: true, v: 99, fix: false, any: false }));
    for (const p of n.pages) {
      const G = P.segs.get(p.id), q = by.get(p.id); if (q && !q.own) continue; if (!G) continue; const k = (q && q.k) || 1;
      for (const e of (q && q.els) || p.elements) { const b = elBBox(e), g = this.seg(G, b.y + b.h / 2); const f = g.dy ? transformEl(e, { ox: 0, oy: 0, sx: 1, sy: 1, dx: 0, dy: g.dy }) : e; T[g.to].elements.push(this.edge(f, p.w * k, T[g.to].w) || f); }
      for (const g of G) { if (g.blank) continue; const o = src.get(g.to) || src.set(g.to, []).get(g.to); if (!o.includes(p.id)) o.push(p.id); }
      if (p.bookmark) { const t = T[G[0].to]; t.bookmark = true; if (p.bmName) t.bmName = t.bmName ? t.bmName + ' · ' + p.bmName : p.bmName; }
      const O = p.ocr; if (O && O.lines) { const fx = O.fix && O.fix.sig === O.sig ? String(O.fix.text).split('\n') : null, one = fx && fx.length === O.lines.length, live = O.sig === OCR.pageSig(p);
        O.lines.forEach((l, i) => { const x = { ...l, x: Math.round(l.x * k), y: Math.round(l.y * k), w: Math.round(l.w * k), h: Math.round(l.h * k) }, g = this.seg(G, x.y + x.h / 2), o = ocr[g.to]; o.any = true; o.v = Math.min(o.v, O.v || 0); if (!live) o.ok = false; if (one) o.fix = true; o.L.push([{ ...x, y: Math.round(x.y + g.dy) }, one ? fx[i] : l.t]); }); if (fx && !one) for (const g of G) ocr[g.to].lost = 1; }
      else if (p.elements.some((e) => e.type === 'stroke' && e.tool === 'pen')) for (const g of G) ocr[g.to].ok = false;
      if (n.toc) for (const t of n.toc) if (t.pg === p.id && t.r && !t._m) { const r = t.r.map((v) => v * k), g = this.seg(G, r[1] + r[3] / 2); t._m = [T[g.to].id, [r[0], r2(r[1] + g.dy), r[2], r[3]]]; }
    }
    if (n.toc) for (const t of n.toc) if (t._m) { t.pg = t._m[0]; t.r = t._m[1]; delete t._m; }
    T.forEach((t, i) => { const o = ocr[i]; if (P.pages[i].keep || !o.any) return; const sig = OCR.pageSig(t); t.ocr = { sig: o.ok ? sig : 'x' + sig, text: o.L.map((l) => l[0].t).join('\n'), lines: o.L.map((l) => l[0]), v: o.v, at: Date.now() }; if (o.fix && !o.lost) t.ocr.fix = { sig: t.ocr.sig, text: o.L.map((l) => l[1]).join('\n') }; });
    const old = n.pages, map = (pid, y) => { const G = P.segs.get(pid), g = G && (y == null ? G[0] : this.seg(G, y)); return g ? [T[g.to], g.dy, g.to] : null; }; n.pages = T; return { map, old, src, T };
  },
  strip(p) { const { elements, ocr, bookmark, bmName, eq, ...o } = p; return o; },
  /* o caminho de volta, pequeno: folhas antigas e as faixas das novas que vieram delas */
  back(P, T) {
    const L = new Map(); for (const [pid, G] of P.segs) { const i = P.src.findIndex((q) => q.p.id === pid); for (const g of G) if (!g.blank && g.t != null) { const k = T[g.to].id; (L.get(k) || L.set(k, []).get(k)).push({ t: g.t + g.dy, b: g.b + g.dy, i, dy: -g.dy }); } }
    const seg = {}; for (const [k, A] of L) { A.sort((p, q) => p.t - q.t); const M = []; for (const a of A) { const m = M[M.length - 1]; if (m && m.i === a.i && m.dy === a.dy) m.b = a.b; else M.push({ ...a }); } seg[k] = M.map((a, i) => [i < M.length - 1 ? r2((a.b + M[i + 1].t) / 2) : null, a.i, a.dy]); }
    return { v: 1, at: Date.now(), pages: P.src.map((q) => ({ id: q.p.id, w: q.own ? q.p.w * q.k : q.p.w, h: q.own ? q.h0 : q.p.h, ...(q.own ? { t: q.k !== 1 || q.p.template ? q.t : null } : { pdf: 1 }), ...(q.p.bookmark ? { bm: 1, nm: q.p.bmName } : {}) })), seg };
  },
  undoPlan(n) {
    const R = n.rf; if (!R) return null; const pages = [], ix = new Map(), segs = new Map(), src = n.pages.map((p) => ({ p, own: p.pdf ? 0 : 1, k: 1 })), live = new Map(n.pages.map((p) => [p.id, p])); let last = -1;
    R.pages.forEach((o, i) => { if (o.pdf) { const p = live.get(o.id); if (!p) return; pages.push({ keep: p }); segs.set(p.id, [{ y0: -Infinity, y1: Infinity, to: pages.length - 1, dy: 0 }]); } else pages.push({ from: { id: o.id, pdf: null }, w: o.w, h: o.h, t: o.t || n.template, bm: o.bm, nm: o.nm }); ix.set(i, pages.length - 1); });
    const more = []; for (const p of n.pages) { const S = R.seg[p.id]; if (segs.has(p.id)) { last = segs.get(p.id)[0].to; continue; } if (S && !p.pdf) { segs.set(p.id, S.map(([y1, i, dy], q) => ({ y0: q ? S[q - 1][0] : -Infinity, y1: y1 ?? Infinity, to: ix.get(i), dy }))); last = ix.get(S[S.length - 1][1]); } else more.push([p, last]); }
    for (const [p] of more) { pages.push({ keep: p }); segs.set(p.id, [{ y0: -Infinity, y1: Infinity, to: pages.length - 1, dy: 0 }]); src.find((q) => q.p === p).own = 0; } /* folha criada depois: fica no fim */
    return { pages, segs, src };
  },

  /* ---------- o que fica fora da nota e aponta para as páginas ---------- */
  async refs(id, R) {
    const S = Store.settings.revRead; if (S) { let ch = 0; const was = {}; for (const p of R.old) { const k = id + ':' + p.id; if (S[k]) { was[p.id] = S[k]; delete S[k]; ch = 1; } } if (ch) { for (const [to, L] of R.src) if (L.every((q) => was[q])) S[id + ':' + R.T[to].id] = Math.min(...L.map((q) => was[q])); Store.saveSettings(); } }
    if (typeof Cards === 'undefined') return; const D = await Cards.load(); let ch = 0; const old = new Map(R.old.map((p) => [p.id, p]));
    for (const c of D.list) if (c.src && c.src.k === 'n' && c.src.n === id && old.has(c.src.p)) { const r = Cards.locate(old.get(c.src.p), c), m = R.map(c.src.p, r ? r.y + r.h / 2 : null); if (m && m[0].id !== c.src.p) { c.src = { ...c.src, p: m[0].id }; ch = 1; } }
    const K = (p) => 'p:' + id + ':' + p, st = new Map(); for (const [pid, p] of old) { const k = K(pid); if (D.src[k] != null) { st.set(pid, { ok: D.src[k] === Cards.pageSig(p), tx: D.tx && D.tx[k] != null ? D.tx[k] : Cards.txKeys(Cards.pageText(p)) }); delete D.src[k]; if (D.tx) delete D.tx[k]; ch = 1; } if (D.sent && D.sent[k]) { delete D.sent[k]; ch = 1; } }
    if (st.size) for (const [to, L] of R.src) { const A = L.map((q) => st.get(q)); if (!A.some(Boolean)) continue; const t = R.T[to], k = K(t.id); D.src[k] = A.every((a) => a && a.ok) ? Cards.pageSig(t) : 'x'; (D.tx = D.tx || {})[k] = [...new Set(A.filter(Boolean).flatMap((a) => a.tx.split(' ')))].filter(Boolean).join(' '); }
    if (ch) await Cards.save();
  },

  /* uma nota, aberta ou guardada. undo = volta às folhas de antes. Devolve [folhas antes, folhas depois] ou null */
  async note(id, W, H, { eq = false, undo = false } = {}) {
    const open = Editor.note && Editor.note.id === id ? Editor.note : null, mem = !open && typeof SplitView !== 'undefined' && SplitView.mem.get(id), n = open || (mem && mem.note) || (await Store.getNote(id)); if (!n || n.mode === 'infinite' || n.tec) return null;
    if (open) { Editor.commitText(); Editor.sel = null; Editor.tsel = null; } const P = undo ? this.undoPlan(n) : this.plan(n, W, H, { eq }); if (!P) return null;
    const g = pageGap(n), tops = (L) => { let y = 0; return L.map((p) => { const o = { y, w: p.w, h: p.h }; y += p.h + g; return o; }); }, T0 = tops(n.pages), R = this.apply(n, P), T1 = tops(n.pages);
    if (undo) { P.pages.forEach((o, i) => { const t = n.pages[i]; if (o.from) { delete t.bookmark; delete t.bmName; } if (o.bm) { t.bookmark = true; if (o.nm) t.bmName = o.nm; } }); delete n.rf; } else n.rf = { ...this.back(P, R.T), to: W + 'x' + H };
    const mv = (v) => { if (!v || v.x == null) return v; let j = v.page ?? T0.findIndex((o, q) => !T0[q + 1] || T0[q + 1].y > v.y + 40); j = clamp(j, 0, T0.length - 1); const y = v.y - T0[j].y, m = R.map(R.old[j].id, clamp(y + 60, 0, T0[j].h)); if (!m) return v; const i = m[2]; return { ...v, page: i, x: v.x + T0[j].w / 2 - T1[i].w / 2, y: T1[i].y + y + m[1] }; };
    if (open) { const c = mv({ ...Editor.cam, page: null }); Editor.undoStack = []; Editor.redoStack = []; Editor.computeLayout(); Editor.cam = { x: c.x, y: c.y, z: c.z }; Editor.clampCam(); Editor.resetTiles(); Editor.updateUndoBtns(); Editor.updateHud(); Editor.requestRender(); await Editor.saveNow(); }
    else { const V = (await DB.get('meta', 'views')) || {}; n.view = mv(n.view); if (V[id]) { V[id] = mv(V[id]); await DB.put('meta', V, 'views'); } await Store.putNote(n); }
    await this.refs(id, R); const th = await makeThumb(n); if (th) await Store.setThumb(id, th); return [R.old.length, n.pages.length];
  },
  async many(ids, W, H, o) {
    const done = [], P = Progress.open(o.undo ? 'Voltando as folhas' : 'Juntando o conteúdo', { unit: 'notas', delay: 400 }); let i = 0, a = 0, b = 0; const size = [];
    try { for (const id of ids) { const r = await this.note(id, W, H, o); if (r) { done.push(id); a += r[0]; b += r[1]; } else if (!o.undo) { const L = await Sheet.noteTo(id, (n) => { n.rfx = W + 'x' + H; return Sheet.diff(n, W, H, { eq: o.eq }); }); /* rfx: nada a juntar neste tamanho */ if (L) size.push([id, L.a]); } P.set({ done: ++i, total: ids.length }); await sleep(0); } } catch (e) { logError(e, 'juntar folhas'); P.fail('Parou no meio: ' + e.message); }
    if (P.st !== 'bad') P.close(); if (!Editor.note) Library.render(); const t = done.length + size.length; if (!t) return;
    if (o.undo) return Today.snack(`${t} ${t === 1 ? 'nota voltou' : 'notas voltaram'} às folhas de antes`, () => this.many(ids, W, H, { eq: o.eq }));
    Today.snack(`${t} ${t === 1 ? 'nota' : 'notas'}: ${a} folhas viraram ${b}`, async () => { await this.many(done, W, H, { undo: true, quiet: 1 }); for (const [id, x] of size) await Sheet.noteTo(id, () => [null, x]); if (!Editor.note) Library.render(); });
  },
};
