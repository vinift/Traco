'use strict';
/* ===== v2.104.0 — Mover e arrumar tópicos (pedido de 01/01/2027: "inverti a ordem de amostragem com censo… fazer isso rápido, sem perder o alinhamento com a grade") =====
   Tópico = um atalho no começo da linha (hífen, bolinha, número…) ou um hífen à mão, com tudo o que vem embaixo dele até o próximo da mesma coluna.
   • Segurar o dedo no hífen pega o tópico inteiro; arrastar mostra a linha de onde ele entra; soltar refaz a ordem (um passo no desfazer).
   • Botão "Arrumar tópicos" (laço e seleção do tópico): todos na mesma coluna e altura da grade, com o mesmo espaço entre eles.
   • O espaço é o que ELE usa (std): o mais comum entre os tópicos que estão na grade, nesta folha e nas duas de cada lado. Tópico fora do lugar não vota.
   • Tudo é conta sobre listas de elementos (F = {page, els}); só o commit mexe na nota. Folga = linhas vazias entre a última linha de um e o hífen do outro.
   • O que fica parado: imagem ao lado (sempre, com o que está escrito nela; pedido de 01/01/2027: "prefiro que seja só um tópico mesmo"), esquema e tabela
     ao lado, título de seção, itens bloqueados e as peças do app. Imagem embaixo do texto, na coluna do tópico, é do tópico.
   • Número, letra e romano do atalho ficam no lugar (1, 2, 3 continuam em ordem); quem troca é o conteúdo. */
const Topics = {
  SEQ: { num: 1, alpha: 1, roman: 1 },
  md: (a, s) => ((a % s) + s) % s,
  ok() { const E = Editor; return !!(E.note && E.note.mode !== 'infinite' && !E.note.tec && !E.readOnly); },
  /* o valor mais votado de L = [[valor, peso]]; empate = o maior peso de better() */
  mode(L, tol, better) { let best = null; for (const [v] of L) { let n = 0, s = 0; for (const [q, w] of L) if (Math.abs(q - v) <= tol) { n += w; s += q * w; } const o = { v: s / n, n, k: better ? better(s / n) : 0 }; if (!best || o.n > best.n + 1e-6 || (Math.abs(o.n - best.n) < 1e-6 && o.k > best.k)) best = o; } return best ? best.v : null; },

  /* ---------- ler a folha ---------- */
  /* F = {page, els}: os tópicos, as caixas dos elementos e os colchetes */
  read(F) {
    const E = Editor, fp = { ...F.page, elements: F.els.filter((e) => !uiTag(e)) }, M = E.brMap(fp), u = M.u, tpl = F.page.template || E.note.template, cols = tpl && tpl.type !== 'blank' ? E.gridLines(tpl, F.page, 0) : null;
    const its = fp.elements.map((e) => { const b = elBBox(e); return { e, x: b.x, y: b.y, x2: b.x + b.w, y2: b.y + b.h, w: b.w, h: b.h, cy: b.y + b.h / 2 }; }).filter((o) => isFinite(o.x) && isFinite(o.y)), ink = its.filter((o) => o.e.type === 'stroke' && o.e.tool === 'pen' && !o.e.qg);
    const row = (o, y) => Math.abs(o.cy - y) < 0.5 * u, H = [];
    for (const q of M.Q) { if (ink.some((o) => row(o, q.y) && o.h > 0.12 * u && o.x2 <= q.x + 2 && o.x2 > q.x - 2.5 * u)) continue; /* no meio da frase */
      const L = its.filter((o) => o.e.qg === q.e.qg && o.cy > q.y1 - 0.5 * u && o.cy < q.y2 + 0.5 * u); if (L.some((o) => o.e.lock)) continue;
      const x = Math.min(...L.map((o) => o.x)), x2 = Math.max(...L.map((o) => o.x2)), y = (Math.min(...L.map((o) => o.y)) + Math.max(...L.map((o) => o.y2))) / 2; if (H.some((h) => h.e.qg === q.e.qg && Math.abs(h.y - y) < 0.6 * u)) continue; /* as peças de um número podem vir em dois grupos */ H.push({ e: L[0].e, hi: L, x, x2, y, kind: q.qk || 'hyphen' }); }
    for (const o of ink) { /* hífen à mão: risco curto e deitado, texto logo depois, nada antes, e um colchete embaixo ou um atalho na mesma coluna */
      if (o.w < 3 || o.w > 1.1 * u || o.h > Math.max(3 * (o.e.width || 1), 0.3 * o.w) || H.some((h) => Math.abs(h.y - o.cy) < 0.6 * u && Math.abs(h.x - o.x) < u)) continue;
      if (ink.some((q) => q !== o && row(q, o.cy) && q.x < o.x + 1 && q.x2 > o.x - 2.5 * u) || !ink.some((q) => row(q, o.cy) && q.x > o.x2 + 0.1 * u && q.x < o.x2 + 1.6 * u)) continue;
      if (ink.some((q) => q !== o && q.x2 > o.x - 1 && q.x < o.x2 + 1 && q.y < o.cy + 0.35 * u && q.y2 > o.cy - 0.35 * u)) continue; /* risco de cima do T, corte de letra */
      if (M.B.some((b) => b.x > o.x - 0.3 * u && b.x < o.x2 + 0.3 * u && b.top > o.cy - 0.1 * u && b.top < o.cy + 1.6 * u) || H.some((h) => !h.hand && Math.abs(h.x - o.x) < 0.5 * u)) H.push({ e: o.e, hi: [o], x: o.x, x2: o.x2, y: o.cy, kind: 'hyphen', hand: 1 }); }
    for (const b of M.B) { /* v2.104.1: número, letra, bolinha ou seta feitos à mão, com um colchete pendurado embaixo: o que começa a linha, até o 1º vão */
      if (H.some((h) => b.x > h.x - 0.5 * u && b.x < h.x2 + 0.5 * u && h.y < b.top + 0.3 * u && b.top - h.y < 1.7 * u) || M.B.some((q) => q !== b && Math.abs(q.x - b.x) < 3 && Math.abs(q.y - b.top) < 0.35 * u && q.y < b.y - 4)) continue;
      const near = ink.filter((o) => o.x < b.x + 0.7 * u && o.x2 > b.x - 0.9 * u && o.cy < b.top + 0.15 * u && o.cy > b.top - 1.6 * u && o.h < 1.4 * u && o.w < 1.3 * u && !M.B.some((q) => q.e === o.e)); if (!near.length) continue; const y0 = near.sort((p, q) => q.h - p.h)[0].cy, L = ink.filter((o) => row(o, y0) && o.x > b.x - 1.2 * u && o.x < b.x + 3 * u).sort((p, q) => p.x - q.x), g = []; let x2 = -Infinity, gap = 0;
      for (const o of L) { if (g.length && o.x - x2 > 0.25 * u) { gap = 1; break; } g.push(o); x2 = Math.max(x2, o.x2); } if (!gap || !g.length || x2 - g[0].x > 1.4 * u || g.some((o) => o.e.lock) || ink.some((o) => row(o, y0) && o.x2 <= g[0].x + 1 && o.x2 > g[0].x - 2.5 * u)) continue;
      const big = g.slice().sort((p, q) => q.h - p.h)[0]; H.push({ e: big.e, hi: g, x: g[0].x, x2, y: big.cy, kind: 'hyphen', mark: 1, hand: 1 }); }
    H.sort((a, b) => a.y - b.y || a.x - b.x); const G = E.ruledFor(F.page); return { F, M, H, its, ink, u, G: G && G.s > 0 ? G : null, cols: cols && cols.s > 0 ? cols : null };
  },
  /* a fila do tópico h: os vizinhos da mesma coluna, sem nada de fora no meio. Cada bloco: {h, main, side, last (linhas até a última), y, els} */
  run(R, h) {
    const { u, H } = R, same = (q) => Math.abs(q.x - h.x) < 0.7 * u, up = (q) => q.x < h.x - 0.69 * u && q.x > h.x - 6 * u; let i = H.indexOf(h); const L = [];
    const col = H.filter((q) => same(q) || up(q)), seg = []; let cur = []; for (const q of col) { if (same(q)) cur.push(q); else { if (cur.length) seg.push(cur); cur = []; seg.push(q); } } if (cur.length) seg.push(cur);
    const S = seg.find((s) => Array.isArray(s) && s.includes(h)), nx = seg[seg.indexOf(S) + 1]; const out = []; let k = []; /* corta a fila onde um bloco termina em coisa de fora */
    S.forEach((q, j) => { const b = this.block(R, q, S[j + 1] || nx || null); k.push(b); if (b.cut || (S[j + 1] && (S[j + 1].y - q.y) / u - b.last > 5.5)) { /* vão grande: outra parte da folha */ out.push(k); k = []; } }); if (k.length) out.push(k);
    const B = out.find((a) => a.some((b) => b.h === h)), mine = new Set(B.flatMap((b) => b.main.map((o) => o.e))); this.sides(R, B, mine);
    const par = R.M.B.filter((b) => b.x < h.x - 0.3 * u && b.x > h.x - 6 * u && !mine.has(b.e) && b.y > B[0].y - 0.6 * u && b.top < B[B.length - 1].y + B[B.length - 1].last * u + u); /* colchetes do tópico de cima, que apontam para estes */
    const A = { R, B, u, x: h.x, par, seq: B.length > 1 && B.every((b) => this.SEQ[b.h.kind] && b.h.kind === h.kind && !b.h.hand) }; B.forEach((b) => (b.run = A)); return A;
  },
  /* imagens ao lado da coluna de h e o que está em cima delas: nunca andam */
  pins(R, x) {
    const C = R.pin || (R.pin = new Map()), k = Math.round(x); if (C.has(k)) return C.get(k); const I = R.its.filter((o) => o.e.type === 'image' && o.x > x + 3 * R.u), S = new Set(I.map((o) => o.e));
    if (I.length) for (const o of R.its) if (!S.has(o.e) && I.some((i) => o.x > i.x - 2 && o.x2 < i.x2 + 2 && o.y > i.y - 2 && o.y2 < i.y2 + 2)) S.add(o.e); C.set(k, S); return S;
  },
  /* o que é do tópico h, até o próximo (nx) */
  block(R, h, nx) {
    const { u, its, M } = R, END = nx ? nx.y - 0.5 * u : Infinity, xl = h.x - 0.5 * u, hs = new Set(h.hi.map((o) => o.e)), pin = this.pins(R, h.x), T = Editor.qkTitles ? Editor.qkTitles() : {};
    const inY = (o) => { let c = o.cy; if (o.h < 0.5 * u && o.e.type === 'stroke') { /* acento, cedilha, vírgula e pingo vão com a letra mais perto */
      for (const y of [h.y, nx && nx.y]) if (y != null && c > y - 1.05 * u && c < y - 0.35 * u) { let d = Infinity, n = null; for (const q of its) { if (q === o || q.h < 0.3 * u || q.h > 1.6 * u || q.e.type !== 'stroke' || q.x > o.x2 + 0.5 * u || q.x2 < o.x - 0.5 * u) continue; const v = Math.max(0, q.y - o.y2, o.y - q.y2) + Math.max(0, q.x - o.x2, o.x - q.x2); if (v < d) { d = v; n = q; } } if (n && d < 0.6 * u) c = n.cy; } } return c >= h.y - 0.5 * u && c < END; };
    const C = its.filter((o) => !pin.has(o.e) && inY(o) && o.x2 > xl && !(o.x < xl && o.h > 1.6 * u)), rows = new Map(), tall = []; for (const o of C) { if (o.h > 1.7 * u || o.e.type === 'image' || o.e.type === 'table' || o.e.type === 'text') tall.push(o); else { const r = Math.round((o.cy - h.y) / u); (rows.get(r) || rows.set(r, []).get(r)).push(o); } }
    const main = [...h.hi], colr = (L) => { const m = new Map(); for (const o of L) if (o.e.type === 'stroke') m.set(o.e.color, (m.get(o.e.color) || 0) + o.w); return [...m].sort((a, b) => b[1] - a[1]).map((a) => String(a[0]).toLowerCase())[0]; }; let last = 0, cut = null, c0 = null;
    const par = M.B.filter((b) => b.x < h.x - 0.3 * u && b.x > h.x - 6 * u), low = (o) => Math.ceil((o.y2 - h.y) / u - 0.45);
    const grab = (r) => { for (const o of tall) { const s0 = Math.round((o.y - h.y) / u); if (o.done || o.x > h.x + 8 * u || s0 > r || s0 - last > 5) continue; o.done = 1; main.push(o); if (!Spell.brk(o.e)) last = Math.max(last, low(o)); else last = Math.max(last, Math.round((Spell.brk(o.e).y - h.y) / u)); } }; for (const o of tall) o.done = 0; grab(0);
    for (const r of [...rows.keys()].sort((a, b) => a - b)) {
      const L = rows.get(r).sort((a, b) => a.x - b.x); grab(r); let x2 = -Infinity; const sg = []; for (const o of L) { if (o.x - x2 > 3 * u || !sg.length) sg.push([]); sg[sg.length - 1].push(o); x2 = Math.max(x2, o.x2); }
      const f = sg[0], fx = Math.min(...f.map((o) => o.x)), y = h.y + r * u; if (fx > h.x + 9 * u && r > 0) continue; /* só coisa ao lado nesta altura */
      if (r > 0 && (fx < xl || r - last > 5 || par.some((b) => Math.abs(b.y - y) < 0.5 * u) || (c0 && T.t1 && colr(f) === String(T.t1).toLowerCase() && c0 !== colr(f) && !M.B.some((b) => Math.abs(b.y - y) < 0.5 * u && b.x > xl)))) { cut = Math.min(...f.map((o) => o.y)); break; } /* título de seção, item do tópico de cima ou texto depois de um vão grande */
      for (const o of f) main.push(o); if (r === 0) c0 = colr(f.filter((o) => !hs.has(o.e))); last = Math.max(last, ...f.filter((o) => o.h > 0.15 * u || o.w > 0.3 * u).map(() => r), 0);
    }
    if (cut == null) for (const o of tall.sort((a, b) => a.y - b.y)) grab(Math.round((o.y - h.y) / u));
    return { h, y: h.y, last, cut: cut != null, main: [...new Set(main)].filter((o) => !o.e.lock), side: [], end: cut != null ? cut : END };
  },
  /* anotação escrita mais à direita, na altura do tópico: vai junto. Esquema, tabela e imagem ao lado ficam */
  sides(R, B, mine) {
    const { u, its, H } = R, pin = this.pins(R, B[0].h.x), a = B[0], z = B[B.length - 1], y1 = a.y - u, y2 = Math.min(z.end, z.y + (z.last + 3) * u), L = its.filter((o) => !mine.has(o.e) && !pin.has(o.e) && o.x > a.h.x + 3 * u), P = L.map((_, i) => i), f = (i) => (P[i] === i ? i : (P[i] = f(P[i]))), g = 0.8 * u;
    L.sort((p, q) => p.y - q.y); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j].y < L[i].y2 + g; j++) if (L[j].x < L[i].x2 + g && L[j].x2 > L[i].x - g) P[f(j)] = f(i);
    const C = new Map(); L.forEach((o, i) => { const k = f(i), c = C.get(k) || C.set(k, { y: Infinity, y2: -Infinity, L: [] }).get(k); c.L.push(o); c.y = Math.min(c.y, o.y); c.y2 = Math.max(c.y2, o.y2); });
    const hd = new Set(H.flatMap((h) => h.hi.map((o) => o.e))); for (const c of C.values()) { if (c.y2 < y1 || c.y > y2 || c.y2 - c.y > 1.7 * u || c.L.some((o) => o.e.type === 'image' || o.e.type === 'table') || c.L.some((o) => hd.has(o.e) || o.e.lock)) continue;
      B.forEach((b, i) => { const n = B[i + 1], e = n ? n.y - 0.3 * u : z.end === Infinity ? b.y + (b.last + 1.2) * u : Math.min(z.end, b.y + (b.last + 1.2) * u); if (c.y > b.y - 0.9 * u && c.y2 < e) { b.side.push(...c.L); b.last = Math.max(b.last, Math.ceil((c.y2 - b.y) / u - 0.45)); } }); }
  },
  els(b) { return [...b.main, ...b.side].map((o) => o.e); },

  /* ---------- o padrão dele: espaço, coluna e altura na grade ---------- */
  std(pi, h0, fresh) {
    const P = Editor.note.pages, out = { gap: null, x: null, fy: null, u: 0 }, W = (d) => (d === 0 ? 1.5 : 1), T = []; for (let j = Math.max(0, pi - 2); j <= Math.min(P.length - 1, pi + 2); j++) { const R = fresh && j === pi ? fresh : this.read({ page: P[j], els: P[j].elements }); T.push({ R, w: W(Math.abs(j - pi)) }); }
    const R0 = T.find((t) => t.R.F.page === P[pi]).R, u = (out.u = R0.u), same = (h) => Math.abs(h.x - h0.x) < 0.7 * u, ax = (h) => (this.SEQ[h.kind] ? h.x : (h.x + h.x2) / 2), typ = (h) => (this.SEQ[h.kind] ? 'n' : 'c');
    const V = T.filter((t) => Math.abs(t.R.u - u) < 0.01).flatMap((t) => t.R.H.filter(same).map((h) => ({ h, w: t.w * (h.hand ? 0.3 : 1), R: t.R }))); const C = R0.cols, G = R0.G;
    out.ax = {}; for (const k of ['n', 'c']) { const L = V.filter((v) => typ(v.h) === k); if (L.length) out.ax[k] = this.mode(L.map((v) => [ax(v.h), v.w]), 0.04 * u, (x) => (C ? -Math.abs(this.md(x - C.o, C.s) - C.s / 2) : 0)); }
    if (G) out.fy = this.mode(V.map((v) => [this.md(v.h.y - v.R.G.o, u), v.w]), 0.04 * u, (y) => -Math.abs(y - 0.6 * u));
    const on = (v) => (out.fy == null || Math.abs(this.md(v.h.y - v.R.G.o - out.fy + u / 2, u) - u / 2) < 0.16 * u) && Math.abs(ax(v.h) - out.ax[typ(v.h)]) < 0.16 * u, all = [], good = [], seen = new Set();
    for (const v of V) { if (seen.has(v.h)) continue; const A = this.run(v.R, v.h), w = v.R === R0 ? 1.5 : 1; A.B.forEach((b) => seen.add(b.h)); A.B.forEach((b, i) => { const n = A.B[i + 1]; if (!n) return; const g = Math.round((n.y - b.y) / u) - b.last - 1; if (g < 0 || g > 4) return; all.push([g, w]); if (on({ h: b.h, R: v.R }) && on({ h: n.h, R: v.R })) good.push([g, w]); }); }
    out.gap = this.mode(good.length ? good : all, 0, (g) => g); if (out.gap == null) out.gap = 1; out.gap = Math.round(out.gap); out.pos = ax; out.typ = typ; return out;
  },
  /* onde o hífen de h deve ficar perto de (x, y): na coluna e na altura da grade que ele usa. À mão, desvio pequeno é da letra dele: não mexe */
  snap(R, D, h, y) { const k = D.typ(h), X = D.ax[k]; let dx = X == null ? 0 : X - D.pos(h); if (h.hand && Math.abs(dx) < (h.mark ? 0.35 : 0.2) * D.u) dx = 0; if (!R.G || D.fy == null) return { dx, y }; const f = R.G.o + D.fy; let Y = f + Math.round((y - f) / D.u) * D.u; if (h.hand) { const w = this.md(h.y - f + D.u / 2, D.u) - D.u / 2; if (Math.abs(w) < (h.mark ? 0.3 : 0.2) * D.u) { Y = f + w + Math.round((y - f - w) / D.u) * D.u; } } /* à mão: anda linhas inteiras e guarda a altura que ele deu */ return { dx, y: Y }; },

  /* ---------- refazer a fila ---------- */
  /* A = fila; order = blocos na ordem nova (podem vir de outra folha: b.from). gap = null: só as emendas novas usam o padrão. Devolve a lista nova ou {full} */
  lay(A, order, D, gap) {
    const { R, B, u } = A, F = R.F, mv = new Map(), old = B.map((b) => b.y), slots = [], z = B[B.length - 1], oldEnd = z.y + z.last * u, std = gap == null ? D.gap : gap, put = (o, dx, dy) => mv.set(o.e, [dx, dy]);
    let y = 0, prev = null; order.forEach((b, i) => {
      const was = prev && B.indexOf(prev) >= 0 && B.indexOf(b) === B.indexOf(prev) + 1, n = prev && y + (b.y - prev.y); let s;
      if (!prev) s = gap == null && b === B[0] ? { dx: 0, y: b.y } : this.snap(R, D, b.h, B[0].y); else if (gap == null && was) s = { dx: 0, y: n }; else s = this.snap(R, D, b.h, y + (prev.last + 1 + std) * u);
      if (gap == null && !was && prev && s.y - y < (prev.last + 0.6) * u) s.y += u; slots.push({ b, y: s.y, dx: s.dx }); y = s.y; prev = b; });
    const same = order.every((b) => B.includes(b)) && order.length === B.length, L = slots[slots.length - 1], end = L ? L.y + L.b.last * u : old[0], dl = L ? Math.round((end - oldEnd) / u) * u : 0;
    slots.forEach((s, i) => { const hs = new Set(s.b.h.hi.map((o) => o.e)), dy = s.y - s.b.y; for (const o of [...s.b.main, ...s.b.side]) if (!(A.seq && same && hs.has(o.e))) put(o, s.dx, dy);
      if (A.seq && same) { const q = B[i], sn = this.snap(R, D, q.h, s.y); for (const o of q.h.hi) put(o, sn.dx, s.y - q.y); } });
    const pin = this.pins(R, A.x), own = new Set([...B, ...order].flatMap((b) => this.els(b))), bot = Math.max(oldEnd + 0.6 * u, ...B.flatMap((b) => b.main.map((o) => o.y2)));
    if (Math.abs(dl) > 0.5) for (const o of R.its) if (!own.has(o.e) && !pin.has(o.e) && !o.e.lock && o.y >= bot - 0.3 * u && !A.par.some((p) => p.e === o.e)) put(o, 0, dl); /* o que vem depois acompanha */
    const rep = new Map(); if (Math.abs(dl) > 0.01 || same) { const f = (v) => { for (let i = 0; i < old.length; i++) if (slots[i] && Math.abs(v - old[i]) < 0.6 * u) return v - old[i] + slots[i].y; return v > oldEnd ? v + dl : v; }; for (const b of A.par) { const t = f(b.top), q = f(b.y); if (Math.abs(t - b.top) > 0.01 || Math.abs(q - b.y) > 0.01) rep.set(b.e, this.stretch(b, t, q)); } }
    const gone = new Set(B.filter((b) => !order.includes(b)).flatMap((b) => this.els(b))), out = []; let max = 0;
    const go = (e, m) => { const n = rep.get(e) || (m && (Math.abs(m[0]) > 0.005 || Math.abs(m[1]) > 0.005) ? transformEl(clone(e), { ox: 0, oy: 0, sx: 1, sy: 1, dx: m[0], dy: m[1] }) : e); if (n !== e) { const b = elBBox(n); max = Math.max(max, b.y + b.h); } return n; };
    for (const e of F.els) if (!gone.has(e)) out.push(go(e, mv.get(e))); const have = new Set(F.els); for (const b of order) for (const e of this.els(b)) if (!have.has(e)) out.push(go(e, mv.get(e)));
    return max > F.page.h - 1 ? { full: 1 } : { page: F.page, els: out };
  },
  /* colchete do tópico de cima: topo e canto novos, sem mudar a ponta nem a curva */
  stretch(b, top, y) {
    const e = b.e, mid = (b.top + b.y) / 2, k = (v) => (v < mid ? v - b.top + top : v - b.y + y); if (e.type === 'shape' && !e.rot) return { ...e, pts: e.pts.map((v, i) => (i % 2 ? r2(k(v)) : v)) };
    const s = (y - top) / (b.y - b.top || 1); return e.type === 'stroke' ? { ...e, pts: Array.from(e.pts, (v, i) => (i % 3 === 1 ? r2(top + (v - b.top) * s) : v)) } : e;
  },
  /* grava as listas novas: um passo no desfazer */
  commit(L) {
    const E = Editor, was = new Map(); let n = 0; for (const F of L) for (const e of F.page.elements) was.set(e.id, F.page);
    for (const F of L) { const keep = new Set(F.els.map((e) => e.id)); for (const e of F.page.elements.slice()) if (!keep.has(e.id)) { E.recRemove(F.page, e); n++; } }
    for (const F of L) { const M = new Map(F.page.elements.map((e) => [e.id, e])); for (const e of F.els) { const o = M.get(e.id); if (!o) { E.recAdd(F.page, e); n++; } else if (o !== e) { E.recReplace(F.page, o, e); n++; } } }
    E.opCommit(); if (n) Spell.barCheck && Spell.barCheck(); return n;
  },

  /* ---------- segurar e arrastar ---------- */
  /* o tópico está selecionado (segurou e soltou) e o dedo encostou nele: arrastar já move pela grade */
  again(p) { const E = Editor, pi = this._sel && E.sel === this._sel ? E.note.pages.findIndex((q) => q.id === E.sel.pageId) : -1; if (pi < 0) return false; const w = E.toWorld(p.x, p.y); E.startGesture(); const g = E.gesture; clearTimeout(g.holdT); if (this.start(g, pi, E.note.pages[pi], E.local(pi, w.x, w.y), this._hid)) return true; E.gesture = null; return false; },
  headAt(page, l) {
    const z = Editor.cam.z, els = page.elements; if (!els.some((e) => (e.qg || (e.type === 'stroke' && e.tool === 'pen')) && Math.abs(elBBox(e).y - l.y) < 60 && Math.abs(elBBox(e).x - l.x) < 60)) return null;
    const R = this.read({ page, els }); let best = null, bd = Infinity;
    for (const h of R.H) { const t = R.ink.filter((o) => Math.abs(o.cy - h.y) < 0.6 * R.u && o.x > h.x2 + 1 && o.x < h.x2 + 2 * R.u), r = Math.min(h.x2 + 18 / z, ...t.map((o) => (o.x + h.x2) / 2 + 1 / z)), my = Math.max(0.45 * R.u, 14 / z); if (l.x < h.x - 22 / z || l.x > r || Math.abs(l.y - h.y) > my) continue; const d = Math.hypot(l.x - (h.x + h.x2) / 2, l.y - h.y); if (d < bd) { bd = d; best = h; } } return best && { R, h: best };
  },
  /* dedo parado 0,4 s (Editor.wordSelStart) ou de novo em cima do tópico já pego */
  start(g, pi, page, l, id) {
    if (!this.ok()) return false; let q; if (id) { const R = this.read({ page, els: page.elements }), h = R.H.find((o) => o.e.id === id); q = h && { R, h }; } else q = this.headAt(page, l); if (!q) return false; const E = Editor, A = this.run(q.R, q.h), b = A.B.find((o) => o.h === q.h); if (!b || !b.main.length) return false;
    const ids = new Set(this.els(b).map((e) => e.id)), bb = bboxUnion(this.els(b)); g.held = true; g.tp = { pi, page, A, b, bb, D: this.std(pi, q.h, q.R), p0: { ...g.p0 }, w0: E.toWorld(g.p0.x, g.p0.y), p: { ...g.p0 }, mv: false, to: null }; E._wordSel = false; E.sel = { pageId: page.id, ids }; this._sel = E.sel; this._hid = q.h.e.id; E._wordSelRef = null;
    if (navigator.vibrate) navigator.vibrate(15); E.requestRender(); return true;
  },
  move(g, p) {
    const t = g.tp, E = Editor; t.p = { x: p.x, y: p.y }; if (!t.mv) { if (Math.hypot(p.x - t.p0.x, p.y - t.p0.y) < 8) return; t.mv = true; t.img = this.shot(t); t.hold = E.sel; E.sel = null; $('#selBar').classList.add('hidden'); this.edge(g); }
    this.aim(t); E.requestRender();
  },
  /* perto da borda de cima ou de baixo a folha anda sozinha */
  edge(g) { const step = () => { const E = Editor; if (E.gesture !== g || !g.tp) return; const t = g.tp, m = 70, v = t.p.y < m ? t.p.y - m : t.p.y > E.H - m ? t.p.y - E.H + m : 0; if (v) { E.cam.y += (clamp(v, -m, m) * 0.16) / E.cam.z; E.clampCam(); this.aim(t); E.requestRender(); } requestAnimationFrame(step); }; requestAnimationFrame(step); },
  /* o tópico vira uma figura só, para andar leve com o dedo */
  shot(t) {
    const E = Editor, k = Math.min(E.cam.z * E.dpr, 3000 / Math.max(t.bb.w + 8, t.bb.h + 8)), c = document.createElement('canvas'); c.width = Math.ceil((t.bb.w + 8) * k); c.height = Math.ceil((t.bb.h + 8) * k); const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, (4 - t.bb.x) * k, (4 - t.bb.y) * k);
    for (const e of this.els(t.b)) { try { drawElement(x, e); } catch (_) {} } return c;
  },
  /* filas em que ele pode entrar nesta folha: mesma coluna; preso a um colchete de cima, só a dele */
  spots(t, pi) {
    const C = t.cache || (t.cache = new Map()); if (C.has(pi)) return C.get(pi); const page = Editor.note.pages[pi], out = [], add = (A) => A.B.forEach((b, i) => { const p = A.B[i - 1]; out.push({ A, i, pi, y: p ? (p.y + p.last * A.u + b.y) / 2 : b.y - 0.9 * A.u }); if (i === A.B.length - 1) out.push({ A, i: i + 1, pi, y: b.y + (b.last + 1) * A.u }); });
    if (!page || page.pdf) { C.set(pi, out); return out; } if (pi === t.pi) add(t.A); if (!t.A.par.length) { const R = pi === t.pi ? t.A.R : this.read({ page, els: page.elements }), seen = new Set(pi === t.pi ? t.A.B.map((b) => b.h) : []); if (Math.abs(R.u - t.A.u) < 0.01) for (const h of R.H) { if (seen.has(h) || Math.abs(h.x - t.b.h.x) > 0.7 * R.u) continue; const A = this.run(R, h); A.B.forEach((b) => seen.add(b.h)); if (!A.par.length) add(A); } } C.set(pi, out); return out;
  },
  aim(t) {
    const E = Editor, w = E.toWorld(t.p.x, t.p.y), pi = E.pageIndexAt(w.x, w.y, true), L = pi >= 0 ? this.spots(t, pi) : []; if (!L.length) { t.to = null; return; } const y = E.local(pi, w.x, w.y).y; let b = null; for (const s of L) if (!b || Math.abs(s.y - y) < Math.abs(b.y - y)) b = s;
    const k = t.A.B.indexOf(t.b), idle = b.A === t.A && (b.i === k || b.i === k + 1), old = t.to; t.to = { ...b, idle }; if (old && (old.A !== b.A || old.i !== b.i) && !idle && navigator.vibrate) navigator.vibrate(6);
  },
  draw(ctx) {
    const g = Editor.gesture, t = g && g.tp; if (!t || !t.mv) return; const E = Editor, z = E.cam.z, d = E.dpr, o = E.layout[t.pi], a = E.toScreen(o.x + t.bb.x, o.y + t.bb.y); ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = 'rgba(127,140,145,.16)'; ctx.beginPath(); ctx.roundRect(a.x - 8, a.y - 6, t.bb.w * z + 16, t.bb.h * z + 12, 10); ctx.fill(); /* de onde ele saiu */
    if (t.to && !t.to.idle) { const q = E.layout[t.to.pi], x = t.A.x - 0.5 * t.A.u, s = E.toScreen(q.x + x, q.y + t.to.y), W = Math.max(220, Math.min(t.bb.w * z + 30, 620)); ctx.strokeStyle = ctx.fillStyle = UI_ACC; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + W, s.y); ctx.stroke(); ctx.beginPath(); ctx.arc(s.x, s.y, 5.5, 0, 7); ctx.fill(); }
    const X = a.x + t.p.x - t.p0.x, w = E.toWorld(t.p.x, t.p.y), Y = E.toScreen(0, o.y + t.bb.y + w.y - t.w0.y).y, paper = (t.page.template || E.note.template || {}).paper || '#ffffff';
    ctx.globalAlpha = 0.93; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4; ctx.fillStyle = paper; ctx.beginPath(); ctx.roundRect(X - 8, Y - 6, t.bb.w * z + 16, t.bb.h * z + 12, 10); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.drawImage(t.img, X - 4 * z, Y - 4 * z, (t.bb.w + 8) * z, (t.bb.h + 8) * z); ctx.restore();
  },
  end(g) {
    const t = g.tp, E = Editor; g.tp = null; if (!t.mv) { UI.buildSelBar(); E.requestRender(); hint('tpHold', 'Tópico inteiro selecionado. Segure no hífen e arraste para mudar de lugar', 3600); return; }
    this._sel = null; const s = t.to; if (!s || s.idle || !E.note || !E.note.pages.includes(t.page)) return E.requestRender(); const r = this.place(t, s); if (r.full) toast('Não cabe nessa folha', 1800); E.requestRender();
  },
  cancel(g) { if (!g || !g.tp) return; g.tp = null; this._sel = null; Editor.requestRender(); },
  /* tira do lugar e põe no outro: mesma fila, outra fila da folha ou outra folha */
  place(t, s) {
    const { A, b, D } = t; if (s.A === A) { const o = A.B.slice(), k = o.indexOf(b); o.splice(k, 1); o.splice(s.i > k ? s.i - 1 : s.i, 0, b); const r = this.lay(A, o, D, null); if (r.full) return r; this.commit([r]); return r; }
    const a = this.lay(A, A.B.filter((q) => q !== b), D, null); if (a.full) return a; let A2 = s.A, i = s.i; if (s.pi === t.pi) { const R = this.read(a), id = s.A.B[0].h.e.id, h = R.H.find((q) => q.e.id === id); if (!h) return { full: 1 }; A2 = this.run(R, h); if (A2.B.length !== s.A.B.length) { const ref = s.A.B[Math.min(i, s.A.B.length - 1)].h.e.id, j = A2.B.findIndex((q) => q.h.e.id === ref); if (j < 0) return { full: 1 }; i = i < s.A.B.length ? j : j + 1; } }
    const o = A2.B.slice(); o.splice(i, 0, b); const r = this.lay(A2, o, D, null); if (r.full) return r; this.commit(s.pi === t.pi ? [r] : [a, r]); return r;
  },

  /* ---------- botão Arrumar tópicos ---------- */
  /* as filas de fora (sem colchete de outro tópico apontando para elas), de cima para baixo */
  tidyPage(pi, gap) {
    const page = Editor.note.pages[pi]; let F = { page, els: page.elements }, D = null, n = 0; const done = new Set();
    for (let k = 0; k < 40; k++) { const R = this.read(F), h = R.H.find((q) => !done.has(q.e.id)); if (!h) break; const A = this.run(R, h); A.B.forEach((b) => done.add(b.h.e.id)); if (A.par.length || R.H.some((q) => q.x < h.x - 0.69 * R.u && q.x > h.x - 6 * R.u && q.y < h.y && this.run(R, q).B.some((b) => b.h === q && b.main.some((o) => o.e === h.e)))) continue;
      const d = this.std(pi, h, R); if (!D) D = d; const r = this.lay(A, A.B, d, gap == null ? D.gap : gap); if (r.full) return { full: 1, gap: gap == null ? D.gap : gap }; n += A.B.length; F = r; }
    return n ? { F, n, gap: gap == null ? D.gap : gap } : null;
  },
  async tidy() {
    const E = Editor; if (!this.ok()) return toast('Aqui não há tópicos para arrumar', 1800); const S = E.sel && E.sel === this._sel ? E.note.pages.findIndex((p) => p.id === E.sel.pageId) : -1, pi = S >= 0 ? S : this.pageInView(); E.sel = null; const base = E.undoStack.length;
    const go = (gap) => { while (E.undoStack.length > base && E.undoStack[E.undoStack.length - 1].tpTidy) { E.undo(); E.redoStack.pop(); } const r = this.tidyPage(pi, gap); if (!r || r.full) return r; const c = this.commit([r.F]); if (c) E.undoStack[E.undoStack.length - 1].tpTidy = 1; E.requestRender(); return { ...r, c }; };
    const r = go(null); if (!r) return toast('Não achei tópicos nesta folha', 1800); this.pill(r, go);
  },
  pageInView() { const E = Editor, w = E.toWorld(E.W / 2, E.H * 0.45); return Math.max(0, E.pageIndexAt(w.x, w.y, true)); },
  /* barrinha: quantas linhas vazias entre os tópicos. Fecha no ✕, ao escrever, num toque na folha (rolar não fecha, para dar para conferir), ao trocar de ferramenta ou de nota, ou depois de 8 s */
  pill(r, go) {
    this.unpill(); const E = Editor, nt = E.note, top = () => E.undoStack[E.undoStack.length - 1]; let cur = r.gap, mark = top(); const d = el('div', { id: 'tpPill', class: 'msel-bar tp-pill' }), T = el('span', {}), B = [0, 1, 2, 3].map((n) => el('button', { class: 'cbtn', title: n === 1 ? '1 linha vazia entre os tópicos' : `${n} linhas vazias entre os tópicos`, onclick: () => { if (E.note !== nt || top() !== mark) return this.unpill(); const q = go(n); if (!q || q.full) { toast(`Com ${n} ${n === 1 ? 'linha' : 'linhas'} não cabe nesta folha`, 2000); go(cur); } else cur = n; mark = top(); set(); arm(); } }, String(n)));
    const set = () => { T.textContent = r.full ? 'Não coube com este espaço' : 'Linhas entre tópicos'; B.forEach((b, n) => b.classList.toggle('on', n === cur && !r.full)); r.full = 0; }, arm = () => { clearTimeout(this._pt); this._pt = setTimeout(() => this.unpill(), 8000); };
    d.append(T, ...B, el('button', { class: 'cbtn', title: 'Voltar como estava', onclick: () => { if (E.note === nt && top() === mark && mark && mark.tpTidy) E.undo(); this.unpill(); } }, 'Desfazer'), el('button', { class: 'cbtn tp-x', title: 'Fechar', 'aria-label': 'Fechar', onclick: () => this.unpill() }, '✕')); $('#editor').append(d); set(); arm();
    let p0 = null; const st = E.stage, dn = (e) => { if (e.pointerType === 'pen') return this.unpill(); p0 = { id: e.pointerId, x: e.clientX, y: e.clientY }; }, up = (e) => { if (p0 && e.pointerId === p0.id && Math.hypot(e.clientX - p0.x, e.clientY - p0.y) < 10) this.unpill(); p0 = null; };
    st.addEventListener('pointerdown', dn, true); st.addEventListener('pointerup', up, true); this._poff = () => { st.removeEventListener('pointerdown', dn, true); st.removeEventListener('pointerup', up, true); };
  },
  unpill() { clearTimeout(this._pt); if (this._poff) { this._poff(); this._poff = null; } const d = document.getElementById('tpPill'); if (d) d.remove(); },
};
