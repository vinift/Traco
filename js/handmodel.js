'use strict';
/* ===== v2.46: "Minha letra" escolhida sozinha (carregado depois do spellink.js, estende o Spell) =====
   Pedido de 25/12/2026: "queria não ter que apagar as letras erradas". Antes ficavam as 10 últimas amostras de cada letra, boas ou não.
   • harvest: passa pelas notas do aparelho (traços + leitura guardada de cada página) e separa as palavras lidas com certeza em letras: centenas por letra.
   • pick: de cada letra ficam os MODELS exemplares mais bonitos: completos (pingo, acento, cedilha, corte), parecidos com o jeito que ele mais escreve
     (perto do centro do grupo; letra errada ou mal separada fica longe) e de traço limpo. Mais alguns de reserva (H.r): tirou um, entra o próximo.
   • learn (escrita nova) só põe candidatas em H.p; quem vira modelo é o pick. Refeito sozinho a cada 7 dias (autoHand) ou no botão da tela.
   H = meta 'myHand' (vai no backup): g = modelos, r = reservas, p = candidatas novas, no = tiradas à mão (não voltam), mv = versão, mat = quando. */
Object.assign(Spell, {
  MODELS: 6, SPARE: 5, HV: 1,
  UP: /[\u0300\u0301\u0302\u0303\u0308]/,
  small(q) { const b = this.sbox(q); return b.w < 0.75 && b.h < 0.5; },
  sbox(q) { let x1 = 9, x2 = -9, y1 = 9, y2 = -9; for (let i = 0; i < q.length; i += 3) { x1 = Math.min(x1, q[i]); x2 = Math.max(x2, q[i]); y1 = Math.min(y1, q[i + 1]); y2 = Math.max(y2, q[i + 1]); } return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 }; },
  /* tem os sinais que a letra pede (e nenhum a mais)? Quantos traços ela tem não é fixo: quem diz é o jeito dele (rank1) — o "a" dele tem 2 */
  whole(c, S) {
    const d = c.normalize('NFD'), b = d[0], mk = d.slice(1), up = this.UP.test(mk), ced = mk.includes('\u0327'), B = S.map((q) => this.sbox(q)), top = B.filter((q) => q.h < 0.6 && q.w < 0.85 && q.y2 < -0.66), low = B.filter((q) => q.h < 0.6 && q.w < 0.5 && q.y2 > -0.04 && q.y1 > -0.5); if (!B.some((q) => q.h >= 0.35)) return false;
    if (ced) return low.length === 1 && top.length === (up ? 1 : 0); if (up) return top.length === 1 && Math.max(top[0].w, top[0].h) > 0.09;
    if (b === 'i' || b === 'j') return top.length === 1 && Math.max(top[0].w, top[0].h) < 0.22 && B.length === 2; if (/[a-z]/.test(b) && !'tf'.includes(b)) return !top.length; return true;
  },
  /* nuvem da letra inteira: corpo + sinais (o pingo de um ponto só conta) */
  full(S) { const big = S.filter((q) => q.length > 6 && !this.small(q)), o = this.cloud((big.length ? big : S).filter((q) => q.length > 3).map((q) => Array.from(q))); if (!o.length) return null; let x0 = Infinity; for (const q of big.length ? big : S) for (let i = 0; i < q.length; i += 3) x0 = Math.min(x0, q[i]); for (const q of S) if (!big.includes(q)) { const n = q.length / 3; for (const k of [0, 0.33, 0.66, 1]) { const i = Math.round(k * (n - 1)) * 3; o.push(q[i] - x0, q[i + 1]); } } return o; },
  /* tremido: quanto a direção muda, por altura de x percorrida */
  shake(S) { let t = 0, L = 0; for (const q of S) { if (q.length < 15 || this.small(q)) continue; const P = [[q[0], q[1]]]; for (let i = 3; i < q.length; i += 3) { const a = P[P.length - 1]; if (Math.hypot(q[i] - a[0], q[i + 1] - a[1]) >= 0.07) P.push([q[i], q[i + 1]]); } for (let i = 2; i < P.length; i++) { const a = Math.atan2(P[i - 1][1] - P[i - 2][1], P[i - 1][0] - P[i - 2][0]), b = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]); let d = Math.abs(b - a); if (d > Math.PI) d = 2 * Math.PI - d; if (i > 2) t += Math.abs(d - P.d || 0); P.d = d; L++; } } return L ? t / L : 0; },
  /* candidatas de uma letra → as melhores, em ordem */
  async rank1(c, A) {
    const X = []; const seen = new Set(); for (const s of A) { if (!s || seen.has(s.src) || !this.whole(c, s.s)) continue; const f = this.full(s.s); if (!f) continue; seen.add(s.src); X.push({ s, f, j: this.shake(s.s) }); }
    if (!X.length) return []; { const N = {}; for (const x of X) N[x.s.s.length] = (N[x.s.s.length] || 0) + 1; for (let i = X.length - 1; i >= 0; i--) if (N[X[i].s.s.length] < X.length * 0.25) X.splice(i, 1); } /* número de traços fora do costume: letra mal separada */ const M = X.slice(-70), n = M.length, D = Array.from({ length: n }, () => new Float32Array(n)); let t0 = performance.now();
    for (let i = 0; i < n; i++) { for (let k = i + 1; k < n; k++) D[i][k] = D[k][i] = this.cdist(M[i].f, M[k].f, 1); if (performance.now() - t0 > 7) { await this.breathe(); t0 = performance.now(); } }
    const med = (a) => { const b = Array.from(a).sort((p, q) => p - q); return b[b.length >> 1]; }, jm = med(M.map((x) => x.j)) || 0.1;
    M.forEach((x, i) => { const d = Array.from(D[i]).filter((_, k) => k !== i).sort((a, b) => a - b); x.t = d.length ? d.slice(0, Math.max(1, Math.ceil(d.length * 0.6))).reduce((a, b) => a + b, 0) / Math.max(1, Math.ceil(d.length * 0.6)) : 0.05; x.q = x.t + 0.035 * Math.max(0, x.j / jm - 1) + (x.s.xh && x.s.xh < 6 ? 0.012 : 0); });
    const tm = med(M.map((x) => x.t)); if (n < 4) { const F = this.fontGlyph(c) || this.fontGlyph(c.normalize('NFD')[0]), ff = F && this.full(F.s); return M.filter((x) => !ff || this.cdist(x.f, ff, 1) < 0.34).sort((a, b) => a.q - b.q).map((x) => x.s); } /* poucas: confere com a forma padrão da letra */
    return M.filter((x) => x.t <= Math.max(1.6 * tm, 0.05)).sort((a, b) => a.q - b.q).map((x) => x.s);
  },
  /* escolhe os modelos de todas as letras (ou só de `only`) entre as candidatas novas, as de hoje e as da colheita */
  async pick(C = {}, only) {
    const H = this.hand; if (!H) return 0; const no = new Set(H.no || []), R = H.r || {}, P = H.p || {}, keys = only ? [only] : [...new Set([...Object.keys(C), ...Object.keys(H.g), ...Object.keys(P), ...Object.keys(R)])], g = {}, r = {};
    for (const c of keys) { const L = await this.rank1(c, [...(P[c] || []), ...(R[c] || []), ...(H.g[c] || []), ...(C[c] || [])].filter((s) => s && !no.has(s.src))); if (L.length) { g[c] = L.slice(0, this.MODELS); r[c] = L.slice(this.MODELS, this.MODELS + this.SPARE); } await this.breathe(); }
    for (const c of keys) { if (g[c]) { H.g[c] = g[c]; R[c] = r[c]; } else { delete H.g[c]; delete R[c]; } delete P[c]; } H.r = R; H.p = P; H.mv = this.HV; this._tpl = null; this.saveHand(); return keys.length;
  },
  /* espaço entre duas letras: o do par; sem o par, o de cada uma; sem nada, o geral */
  gapOf(a, b) { const H = this.hand || {}, g = H.gap ?? 0.22; if (!/\p{L}/u.test(a) || !/\p{L}/u.test(b)) return Math.max(0.12, g); if (H.gp && H.gp[a + b] != null) return H.gp[a + b]; const l = H.gl && H.gl[a], r = H.gr && H.gr[b]; return l != null && r != null ? clamp(l + r - g, -0.35, 0.5) : l ?? r ?? g; },
  /* tirou um modelo: entra o próximo da reserva */
  fill(c) { const H = this.hand, g = H.g[c] || (H.g[c] = []), r = (H.r && H.r[c]) || []; while (g.length < this.MODELS && r.length) g.push(r.shift()); if (!g.length) delete H.g[c]; this._tpl = null; },
  /* uma palavra separada → amostras por letra */
  cut(w, t, nid, at) {
    const s = this.seg(w, t); if (!s) return null; return s.C.map((k, i) => { const src = k.items.map((o) => o.e.id).sort().join(','), ew = k.items[0].e.width;
      const st = k.items.map(({ e }) => { const p = e.pts, n = p.length / 3, step = Math.max(1, Math.ceil(n / 48)), o = [], pt = (j) => o.push(+((p[j * 3] - k.x1) / s.xh).toFixed(3), +((p[j * 3 + 1] - s.base) / s.xh).toFixed(3), +(p[j * 3 + 2] ?? 0.5).toFixed(2)); for (let j = 0; j < n; j += step) pt(j); if ((n - 1) % step) pt(n - 1); return o; });
      return { c: s.ch[i], s: { src, w: +((k.x2 - k.x1) / s.xh).toFixed(3), s: st, t: at || Date.now(), ...(nid ? { nid } : {}), ...(ew ? { sw: +(ew / s.xh).toFixed(3) } : {}), xh: +s.xh.toFixed(1) } }; }).concat({ xh: s.xh, gaps: s.C.slice(1).map((k, i) => [s.ch[i] + s.ch[i + 1], (k.x1 - s.C[i].x2) / s.xh]) });
  },
  /* uma página (traços + leitura guardada) → candidatas em C */
  async harvestPage(els, ocr, nid, at, C, Q) {
    const S = els.filter((e) => e.type === 'stroke' && e.tool === 'pen' && !e.syn); if (S.length < 30 || !ocr || !ocr.lines) return 0; let n = 0, t0 = performance.now();
    for (const L of OCR.groupLines(S)) { const l = ocr.lines.find((q) => Math.abs(q.x - L.x1) < 3 && Math.abs(q.y - L.y1) < 3 && Math.abs(q.w - (L.x2 - L.x1)) < 4); if (!l) continue; const T = this.toks(l.t); if (l.a && l.a[0] && this.mathTok(l.t)) continue; const W = this.splitN(L, T.length); if (!W) continue;
      for (let i = 0, pv = null; i < W.length; i++) { const t = this.tok(T[i]), before = pv; pv = null; if (!/^\p{L}{2,}$/u.test(t) || !this.known(t)) continue; const w0 = W[i], K = this.inkOf(w0), all = new Set([...K.body, ...K.top, ...K.dot, ...K.ced]), it = w0.items.filter((o) => all.has(o) && !this.isParen(o, w0.xh, w0.items)); if (it.length < 2) continue;
        const R = this.cut(it.length === w0.items.length ? w0 : this.mkWord(it, w0.xh), t, nid, at); if (!R) continue; n++; for (const x of R) if (x.gaps) { for (const [k, g] of x.gaps) (Q.g[k] || (Q.g[k] = [])).push(g); if (before) Q.w.push((w0.x1 - before.x2) / ((before.xh + x.xh) / 2)); if (T[i] === t) pv = { x2: w0.x2, xh: x.xh }; } else { const A = C[x.c] || (C[x.c] = []); if (A.length < 70) A.push(x.s); else if (Math.random() < 0.25) A[(Math.random() * 70) | 0] = x.s; } }
      if (performance.now() - t0 > 7) { await this.breathe(); t0 = performance.now(); } }
    return n;
  },
  /* espaços dele: entre palavras (H.wg) e entre letras, por par (H.gp) e por letra (H.gl depois dela, H.gr antes dela), em alturas do x */
  spaces(Q) {
    const H = this.hand, med = (a) => { const b = a.slice().sort((p, q) => p - q); return +b[(b.length - 1) >> 1].toFixed(3); }, all = Object.values(Q.g).flat(); if (all.length < 80) return; H.gap = med(all); const L = {}, R = {}; H.gp = {}; H.gl = {}; H.gr = {};
    for (const [k, v] of Object.entries(Q.g)) { const [a, b] = [...k]; if (v.length >= 6) H.gp[k] = med(v); (L[a] = L[a] || []).push(...v); (R[b] = R[b] || []).push(...v); } for (const k in L) if (L[k].length >= 8) H.gl[k] = med(L[k]); for (const k in R) if (R[k].length >= 8) H.gr[k] = med(R[k]); if (Q.w.length >= 20) H.wg = clamp(med(Q.w), 0.5, 2.2);
  },
  /* passa pelas notas (as mais novas primeiro) e refaz os modelos */
  async harvest(prog) {
    if (this._hvB || DB.mem) return null; this._hvB = 1; const C = {}, Q = { g: {}, w: [] }; let pages = 0, words = 0;
    try {
      await this.load(); await this._hp; if (!this.words) return null; const H0 = Object.values(Store.heads).filter((h) => h && !Store.folderChain(h.folderId).some((f) => /Testes do Claude/.test(f.name))).sort((a, b) => (b.updated || 0) - (a.updated || 0)); let i = 0;
      for (const h of H0) { if (pages >= 160) break; if (prog) prog(++i / H0.length, pages); let n = null; try { n = await DB.get('notes', h.id); } catch (_) {} if (!n || !n.pages) continue; let k = 0;
        for (const p of n.pages) { if (!p.ocr || !p.ocr.lines || !p.ocr.lines.length || k >= 40 || pages >= 160) continue; let E = null; try { E = await DB.get('pages', h.id + '/' + p.id); } catch (_) {} if (!Array.isArray(E)) continue; const w = await this.harvestPage(E, p.ocr, h.id, h.updated, C, Q); if (w) { pages++; k++; words += w; } await this.calm(1500); } }
      if (words >= 40) { await DB.put('meta', { at: Date.now(), h: this.hand }, 'myHandPrev').catch(() => {}); await this.pick(C); this.spaces(Q); this.hand.n = Math.max(this.hand.n || 0, words); } else await this.pick();
      this.hand.mat = Date.now(); this.saveHand(); return { pages, words, letters: Object.keys(this.hand.g).length };
    } finally { this._hvB = 0; }
  },
  /* sozinho: na 1ª vez e depois a cada 7 dias, com o app parado há 1 min */
  autoHand() { if (this._hvT) return; this._hvT = setTimeout(async () => { try { await this.loadHand(); const H = this.hand; if (H.mv === this.HV && Date.now() - (H.mat || 0) < 7 * 864e5) return; await this.calm(20000); await this.harvest(); } catch (e) { logError(e, 'minha letra: escolher os modelos'); } }, 60000); },
});
