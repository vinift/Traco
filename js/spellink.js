'use strict';
/* ===== v2.45: o corretor confere os TRAÇOS antes de marcar (carregado logo depois do spell.js, estende o Spell) =====
   Medido em 25/12/2026 com a escrita dele (798 palavras: traços + leitura + texto certo): 8% das palavras ganhavam ondinha e quase todas
   estavam certas. Ele escreve o acento, o ç e o pingo; quem perde é a leitura. Por isso, antes de marcar:
   • inkOf: separa corpo das letras, sinais de cima (acento/til), cedilha e pingos de uma palavra, na escala da altura do x.
   • marksOk: os acentos/ç da palavra candidata existem nos traços, no lugar certo? (1 = sim, 0 = falta: erro dele, −1 = não dá para saber)
   • fit: quanto os traços parecem com um texto, letra a letra, contra as amostras da "Minha letra" (programação dinâmica: cada letra usa 1 a 3 traços).
   • repair: a leitura não existe no dicionário, mas uma palavra parecida existe E os traços combinam com ela → a leitura errou, a palavra está certa.
   • isParen/mathAt: parêntese fora da leitura; fórmula (n(C∪D) = …, p → q) não é português.
   • dotFix: i e j sem pingo vão para o reconhecedor com pingo. */
Object.assign(Spell, {
  /* ---------- parêntese: arco para UM lado só, alto, sem nada cruzando. Dele: curvatura ≥ 0,048 da altura; o "l" ≤ 0,028. Não desce abaixo da linha. */
  arcOf(o) {
    const p = o.e.pts, n = p.length / 3; if (n < 6) return null; const up = p[1] > p[n * 3 - 2], at = (i) => (up ? n - 1 - i : i) * 3, a = at(0), z = at(n - 1), dx = p[z] - p[a], dy = p[z + 1] - p[a + 1], L = Math.hypot(dx, dy) || 1; let l = 0, r = 0, len = 0;
    for (let i = 0; i < n; i++) { const k = at(i), v = ((p[k] - p[a]) * dy - (p[k + 1] - p[a + 1]) * dx) / L; if (v > r) r = v; if (-v > l) l = -v; if (i) { const q = at(i - 1); len += Math.hypot(p[k] - p[q], p[k + 1] - p[q + 1]); } }
    return { l: l / o.b.h, r: r / o.b.h, st: L / (len || 1), inc: Math.abs(dx) / o.b.h };
  },
  /* devolve '(' , ')' ou '' */
  isParen(o, xh, items) {
    const b = o.b; if (b.h < 1.25 * xh || b.w > 0.42 * b.h) return ''; const f = this.arcOf(o); if (!f || f.st < 0.87 || f.inc > 0.3) return '';
    const s = f.l >= 0.04 && f.r < 0.02 ? '(' : f.r >= 0.04 && f.l < 0.02 ? ')' : ''; if (!s) return '';
    if (items) { const B = items.filter((q) => q !== o && q.b.h >= 0.6 * xh && q.b.h <= 1.4 * xh).map((q) => q.b.y + q.b.h).sort((p, q) => p - q); if (B.length && b.y > B[B.length >> 1] - 1.22 * xh) return ''; } /* o topo do parêntese passa bem acima das letras baixas; o do j não (um j de gancho simples virava ")" e sumia da leitura) */
    const cx = b.x + b.w / 2; if (items && items.some((q) => q !== o && q.b.x < cx && q.b.x + q.b.w > cx && q.b.y < b.y + b.h && q.b.y + q.b.h > b.y)) return ''; return s;
  },
  noParens(L) {
    const xh = this.xhOf(L), P = []; const it = L.items.filter((o) => { const s = this.isParen(o, xh, L.items); if (s) P.push({ s, b: o.b }); return !s; }); if (!P.length) return L; if (!it.length) return { ...L, par: P };
    const B = it.map((o) => o.b), y1 = Math.min(...B.map((b) => b.y)), y2 = Math.max(...B.map((b) => b.y + b.h)); return { ...L, items: it, par: P, x1: Math.min(...B.map((b) => b.x)), x2: Math.max(...B.map((b) => b.x + b.w)), y1, y2, h: y2 - y1 };
  },

  /* ---------- fórmula: lugares (x) da linha com sinal de matemática/lógica ---------- */
  mathMarks(L, T) {
    const xh = this.xhOf(L), X = [], F = L.items.filter((o) => o.b.w >= 0.16 * xh && o.b.w <= 1.3 * xh && o.b.h <= Math.max(0.34 * xh, 0.55 * o.b.w) && o.b.h < 0.6 * xh).sort((a, b) => a.b.x - b.b.x);
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length && F[j].b.x < F[i].b.x + F[i].b.w; j++) { const a = F[i].b, b = F[j].b, ov = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), dy = Math.abs(a.y + a.h / 2 - b.y - b.h / 2);
      if (ov > 0.55 * Math.min(a.w, b.w) && Math.max(a.w, b.w) < 2.2 * Math.min(a.w, b.w) && dy > 0.1 * xh && dy < 0.75 * xh && Math.max(a.y + a.h, b.y + b.h) > (L.y1 + L.y2) / 2 - 0.3 * xh) { const x = (a.x + a.w / 2 + b.x + b.w / 2) / 2; if (!L.items.some((o) => o !== F[i] && o !== F[j] && o.b.h > 0.6 * xh && o.b.x < x && o.b.x + o.b.w > x)) X.push(x); } } /* "=" e "≡": traços deitados um em cima do outro */
    for (const p of L.par || []) if (p.s === '(') { let g = Infinity; for (const o of L.items) { const d = p.b.x - (o.b.x + o.b.w); if (o.b.h > 0.35 * xh && d > -0.35 * xh && d < g) g = d; } if (g < 0.42 * xh) X.push(p.b.x); } /* letra colada no "(": n(A), B(x). Em texto há um espaço antes */
    return X;
  },
  mathTok(t) { return /[=+{}<>|≡~^*√∪∩∧∨→↔∀∃⊂∈%$#@_\\]/.test(t) || (/\d/.test(t) && /\p{L}/u.test(t)) || /\p{Ll}\p{Lu}/u.test(this.tok(t)); },

  /* ---------- os traços de uma palavra, na escala da altura do x ---------- */
  inkOf(w) {
    if (w._ink) return w._ink; const I = w.items, H = I.map((o) => o.b.h).sort((a, b) => a - b), mx = H[H.length - 1] || 1; let xh = w.xh;
    { const m = H.filter((h) => h >= 0.6 * xh && h <= 1.4 * xh); if (m.length) xh = m[m.length >> 1]; else xh = Math.min(xh, mx); }
    const B = I.filter((o) => o.b.h >= 0.6 * xh && o.b.h <= 1.4 * xh).map((o) => o.b.y + o.b.h).sort((a, b) => a - b), A = I.filter((o) => o.b.h > 1.4 * xh).map((o) => o.b.y + o.b.h).sort((a, b) => a - b); const base = B.length ? B[B.length >> 1] : A.length ? A[0] : w.y2;
    const body = [], top = [], dot = [], ced = [], big = I.filter((o) => o.b.h >= 0.5 * xh);
    for (const o of I) { const b = o.b, cx = b.x + b.w / 2, cy = b.y + b.h / 2, pad = penRadius(o.e.width, 1), d = Math.max(b.w, b.h) - 2 * pad, bt = b.y + b.h - pad, alto = bt < base - 0.74 * xh && b.h < 0.88 * xh; if (!alto && b.h >= 0.62 * xh) { body.push(o); continue; }
      const bar = d > 0.1 * xh && b.h < 0.8 * b.w && big.some((q) => q.b.h > 1.05 * xh && b.x < q.b.x + q.b.w * 0.85 && b.x + b.w > q.b.x + q.b.w * 0.15 && cy > q.b.y + 0.12 * q.b.h && cy < q.b.y + 0.8 * q.b.h) || (b.w > 0.55 * xh && b.h < 0.45 * b.w && I.some((q) => { const c = q.b.x + q.b.w / 2; return q !== o && q.b.h > 1.2 * xh && c > b.x + 0.15 * b.w && c < b.x + 0.85 * b.w && Math.abs(cy - q.b.y) < 0.3 * xh; })); /* corte do t e do f; teto do T */
      if (bar || b.w > 1.1 * xh) body.push(o);
      else if (b.y > base - 0.45 * xh && bt > base - 0.04 * xh && b.w < 0.5 * xh && b.h > 0.75 * b.w) ced.push(o); /* dele: um tracinho curto encostado embaixo do c */
      else if (alto || cy < base - 0.95 * xh) (d < 0.1 * xh ? dot : top).push(o);
      else if (d < 0.14 * xh) { if (cy < base - 0.62 * xh) dot.push(o); } /* ponto final, dois-pontos: ficam fora */
      else if (b.h < 0.3 * xh && b.w > 1.3 * b.h && !big.some((q) => q.b.x < cx && q.b.x + q.b.w > cx)) continue; /* hífen */
      else body.push(o); }
    return (w._ink = { xh, base, body, top, dot, ced });
  },
  /* os sinais (acento, til, cedilha) do texto t estão nos traços? 1 = todos no lugar; 0 = falta algum; −1 = há sinal, mas não no lugar esperado */
  marksOk(w, t) {
    const K = this.inkOf(w), C = [...t.normalize('NFC').toLowerCase()].filter((c) => /[\p{L}\d]/u.test(c)), f = this.fit(w, t), n = C.length; let at = f.at; if (!at) { const x1 = Math.min(...w.items.map((o) => o.b.x)), W = w.x2 - x1; at = C.map((_, i) => x1 + ((i + 0.5) / n) * W); }
    const free = (L) => L.map((o) => ({ x: o.b.x + o.b.w / 2, o })), U = free(K.top), D = free(K.dot), Z = free(K.ced); let ok = 1; const tol = (f.at ? 0.62 : 1.1) * K.xh, take = (L, x) => { let k = -1, d = tol; L.forEach((q, i) => { const v = Math.abs(q.x - x); if (v < d) { d = v; k = i; } }); return k >= 0 ? L.splice(k, 1)[0] : null; };
    const need = []; C.forEach((c, i) => { const m = c.normalize('NFD').slice(1); if (!m) return; if (m.includes('\u0327')) need.push(['z', at[i], i]); else need.push([m === '\u0301' && 'ij'.includes(c.normalize('NFD')[0]) ? 'i' : 'u', at[i], i]); }); C.forEach((c, i) => { if (c === 'i' || c === 'j') take(D, at[i]); }); /* cada pingo com o seu i/j */
    for (const [k, x] of need) { if (k === 'z') { if (!take(Z, x)) ok = Z.length ? Math.min(ok, -1) : ok === -1 ? -1 : 0; } else if (!take(U, x)) { if (take(D, x)) { if (k === 'i') ok = -1; } else ok = U.length ? -1 : ok === -1 ? -1 : 0; } }
    if (ok === 1) { const lo = at[0] - 0.7 * K.xh, hi = at[n - 1] + 0.7 * K.xh; if (U.some((q) => q.x > lo && q.x < hi)) ok = need.some((q) => q[0] !== 'z') ? -1 : -2; } /* sobrou acento nos traços: −2 = o texto não tem nenhum */
    return ok;
  },
  /* corpo de uma letra → 18 pontos (x da esquerda, y da linha de base, em alturas do x) */
  cloud(S) { let tot = 0; const L = S.map((s) => { let n = 0; for (let i = 3; i < s.length; i += 3) n += Math.hypot(s[i] - s[i - 3], s[i + 1] - s[i - 2]); tot += n; return n; }), out = [], N = 18; if (!tot) return out;
    S.forEach((s, k) => { const m = Math.max(2, Math.round((L[k] / tot) * N)); let d = 0, i = 3, acc = 0; for (let j = 0; j < m; j++) { const g = (L[k] * j) / (m - 1); while (i < s.length - 3 && acc + (d = Math.hypot(s[i] - s[i - 3], s[i + 1] - s[i - 2])) < g) { acc += d; i += 3; } d = Math.hypot(s[i] - s[i - 3], s[i + 1] - s[i - 2]) || 1; const u = clamp((g - acc) / d, 0, 1); out.push(s[i - 3] + (s[i] - s[i - 3]) * u, s[i - 2] + (s[i + 1] - s[i - 2]) * u); } });
    let x0 = Infinity; for (let i = 0; i < out.length; i += 2) x0 = Math.min(x0, out[i]); for (let i = 0; i < out.length; i += 2) out[i] -= x0; return out; },
  /* distância entre duas letras (média do ponto mais perto, o pior dos dois lados); para assim que passa de lim */
  cdist(a, b, lim) {
    for (let s = 0; s < 2; s++) { const p = s ? b : a, q = s ? a : b, n = p.length, L = (lim * n) / 2; let t = 0; for (let i = 0; i < n; i += 2) { const px = p[i], py = p[i + 1]; let m = 1e9; for (let j = 0; j < q.length; j += 2) { const x = px - q[j], y = py - q[j + 1], d = x * x + y * y; if (d < m) m = d; } t += Math.sqrt(m); if (t >= L) return lim; } if (s) lim = Math.max(this._d1, t / (n / 2)); else this._d1 = t / (n / 2); }
    return lim;
  },
  /* caixa da nuvem: topo, base e largura */
  cbox(c) { let y1 = 9, y2 = -9, x2 = 0; for (let i = 0; i < c.length; i += 2) { if (c[i] > x2) x2 = c[i]; if (c[i + 1] < y1) y1 = c[i + 1]; if (c[i + 1] > y2) y2 = c[i + 1]; } return [y1, y2, x2]; },
  /* amostras do corpo da letra (sem acento, pingo nem cedilha), das "Minha letra"; á, ã, ç… contam para a letra base */
  tpl(c) {
    const H = this.hand; if (!H) return []; if (!this._tpl || this._tplN !== H.n || this._tplH !== H) { this._tpl = new Map(); this._tplN = H.n; this._tplH = H; }
    let T = this._tpl.get(c); if (T) return T; T = []; for (const k of Object.keys(H.g)) if (this.strip(k) === c) for (const s of [...H.g[k], ...((H.r && H.r[k]) || []), ...((H.p && H.p[k]) || []).slice(-6)]) { const S = s.s.filter((q) => { let y1 = Infinity, y2 = -Infinity, x1 = Infinity, x2 = -Infinity; for (let i = 0; i < q.length; i += 3) { x1 = Math.min(x1, q[i]); x2 = Math.max(x2, q[i]); y1 = Math.min(y1, q[i + 1]); y2 = Math.max(y2, q[i + 1]); } const h = y2 - y1, w = x2 - x1, cy = (y1 + y2) / 2; return h >= 0.35 || ('tfTFEAHGQ'.includes(c) && w > 0.08) || (cy > -0.6 && cy < -0.05 && w > 0.2); }); const C = this.cloud(S.map((q) => q.map((v, i) => v))); if (C.length) { C.bx = this.cbox(C); T.push(C); } }
    this._tpl.set(c, T); return T;
  },
  /* custo médio por letra de os traços serem o texto t (menor = mais parecido; Infinity = não dá). cs = custo de cada letra */
  fit(w, t) {
    const K = this.inkOf(w), ch = [...this.strip(t)].filter((c) => /[\p{L}\d]/u.test(c)), n = ch.length, S = K.body.slice().sort((a, b) => a.b.x + a.b.w / 2 - b.b.x - b.b.w / 2), m = S.length; if (!n || !m || m > n * 3 || n > m || n > 24) return { c: Infinity };
    const M = (w._cl = w._cl || new Map()), cl = (i, k) => { const id = i * 4 + k; let c = M.get(id); if (!c) { c = this.cloud(S.slice(i, i + k).map(({ e }) => { const p = e.pts, o = [], st = Math.max(1, Math.floor(p.length / 3 / 60)) * 3; for (let j = 0; j < p.length; j += st) o.push(p[j] / K.xh, (p[j + 1] - K.base) / K.xh, 0); if (o.length === 3) o.push(o[0] + 0.02, o[1], 0); return o; })); if (c.length) c.bx = this.cbox(c); M.set(id, c); } return c; };
    const LC = (w._lc = w._lc || new Map()), cost = (i, k, c) => { const id = c + i + ':' + k; let v = LC.get(id); if (v == null) { const T = this.tpl(c); v = T.length ? 0.6 : 0.3; const C = cl(i, k); if (T.length && C.length) for (const q of T) { if ((Math.abs(C.bx[0] - q.bx[0]) + Math.abs(C.bx[1] - q.bx[1]) + Math.abs(C.bx[2] - q.bx[2])) * 0.2 >= v) continue; v = Math.min(v, this.cdist(C, q, v)); } LC.set(id, v); } return v; };
    let D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity)), P = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)); D[0][0] = 0;
    for (let a = 1; a <= n; a++) for (let i = a; i <= m - (n - a); i++) for (let k = 1; k <= 3 && k <= i; k++) { if (D[a - 1][i - k] === Infinity) continue; const v = D[a - 1][i - k] + cost(i - k, k, ch[a - 1]) + (k === 3 ? 0.05 : 0); if (v < D[a][i]) { D[a][i] = v; P[a][i] = k; } }
    if (D[n][m] === Infinity) return { c: Infinity }; const cs = [], at = []; for (let a = n, i = m; a; a--) { const k = P[a][i]; cs.unshift(cost(i - k, k, ch[a - 1])); const G = S.slice(i - k, i); at.unshift((Math.min(...G.map((o) => o.b.x)) + Math.max(...G.map((o) => o.b.x + o.b.w))) / 2); i -= k; }
    return { c: D[n][m] / n, mx: Math.max(...cs), cs, at, ch };
  },

  /* ---------- i e j sem pingo: o reconhecedor lia "l", "1" ou "r". Vão com um pingo de mentira, só para a leitura ---------- */
  dotFix(L) {
    const xh = this.xhOf(L), I = L.items, H = I.map((o) => o.b).filter((b) => b.h >= 0.6 * xh && b.h <= 1.4 * xh).map((b) => b.y + b.h).sort((a, b) => a - b); if (!H.length) return L; const base = H[H.length >> 1], add = [];
    for (const o of I) { const b = o.b, p = o.e.pts, n = p.length / 3; if (n < 4 || b.w > 0.95 * xh) continue; const top = b.y, bot = b.y + b.h; if (top > base - 0.5 * xh || top < base - 1.25 * xh) continue;
      const dn = p[1] < p[n * 3 - 2] || p[1] < top + 0.3 * b.h, tx = dn ? p[0] : p[n * 3 - 3], ty = dn ? p[1] : p[n * 3 - 2]; if (ty > top + 0.25 * b.h) continue;
      const f = this.arcOf(o), isI = Math.abs(bot - base) < 0.3 * xh && b.w < 0.42 * xh && f && f.st > 0.93, isJ = !isI && bot > base + 0.35 * xh && b.w > 0.3 * xh && f && f.st < 0.97 && tx > b.x + 0.25 * b.w; /* j: desce, faz a volta para a esquerda e às vezes sobe (o dele é um laço) */ if (!isI && !isJ) continue;
      if (I.some((q) => { if (q === o) return false; const cy = q.b.y + q.b.h / 2, near = q.b.x < tx + 0.42 * xh && q.b.x + q.b.w > tx - 0.42 * xh; if (q.b.h >= 0.5 * xh) return q.b.x < tx + 0.02 * xh && q.b.x + q.b.w > tx - (isJ ? 0.06 : 0.02) * xh && q.b.y < bot && q.b.y + q.b.h > top - 0.2 * xh; /* a perna do g começa encostada na bolinha dele */ return near && cy < top + 0.25 * xh && cy > top - 1.1 * xh && !(q.b.w > 0.3 * xh && I.some((z) => z !== o && z.b.h > 1.2 * xh && z.b.x + z.b.w / 2 > q.b.x && z.b.x + z.b.w / 2 < q.b.x + q.b.w)); /* o corte do t não é pingo */ })) continue; /* já tem pingo/acento, ou é a haste de outra letra */
      const x = tx + 0.04 * xh, y = top - 0.32 * xh, r = 0.03 * xh, e = { id: 'pingo:' + o.e.id, type: 'stroke', tool: 'pen', width: o.e.width, pts: [x - r, y, 0.5, x + r, y + r, 0.5, x, y + 2 * r, 0.5] }; add.push([o, { e, b: { x: x - r, y, w: 2 * r, h: 2 * r } }]); }
    if (!add.length) return L; const items = []; for (const o of I) { items.push(o); const a = add.find((q) => q[0] === o); if (a) items.push(a[1]); } const y1 = Math.min(L.y1, ...add.map((a) => a[1].b.y)); return { ...L, items, y1, h: L.y2 - y1, pingo: new Map(add.map(([o, q]) => [q.e, o.e])) };
  },

  /* sugestões: as 12 melhores ganham ou perdem até 3 pontos conforme os traços parecem com o começo delas ("sufest" escrito com g → sugestão) */
  inkRank(out, r0, w) {
    const n0 = [...this.norm(r0)].length, F0 = this.fit(w, r0), base = F0.c === Infinity ? 0.12 * n0 : F0.c * n0; let k = 0;
    for (const o of out) { if (o.k === 'next') continue; if (k++ >= 12) break; const cs = [...o.w]; let best = Infinity, bp = ''; for (const n of [n0, n0 - 1, n0 + 1]) { if (n < 1 || n > cs.length) continue; const p = cs.slice(0, n).join(''), f = this.fit(w, p); if (f.c === Infinity) continue; const v = f.c * n + (n === n0 ? 0 : 0.03); if (v < best) { best = v; bp = p; } }
      if (best === Infinity) { if (F0.c < 0.09 && o.k !== 'add') o.s -= 1.5; continue; } o.s += clamp((base - best) * 9, -3, 3); if (this.marksOk(w, bp) === 1 && /[\u0300-\u036f]/.test(bp.normalize('NFD'))) o.s += 0.8; }
    out.sort((a, b) => b.s - a.s);
  },

  /* ---------- palavras que nunca são marcadas (escolha dele, 25/12): nomes próprios e termos técnicos/estrangeiros ---------- */
  TECH: new Set(('malware malwares spyware spywares ransomware adware rootkit rootkits keylogger keyloggers screenlogger trojan trojans worm worms botnet botnets phishing pharming spoofing sniffing sniffer sniffers hoax spam spams backdoor backdoors exploit exploits firewall firewalls proxy proxies gateway gateways switch switches router hub hubs bridge ethernet wireless wifi token tokens cache cookie cookies plugin plugins software softwares hardware hardwares firmware kernel shell script scripts login logins logout logoff backup backups cluster clusters datacenter cloud streaming big data mining warehouse machine learning deep hash hashes hashing blockchain bitcoin ' +
    'http https html css xml json sql dns dhcp smtp imap pop ftp sftp ssh telnet tcp udp ipv icmp nat vpn lan wan man pan wlan vlan osi iso ieee ascii unicode utf ram rom bios uefi raid ssd hdd usb cpu gpu ntfs fat ext linux unix ubuntu debian windows android chrome firefox excel word writer calc impress powerpoint outlook thunderbird onedrive dropbox ' +
    'habeas corpus data mandamus erga omnes inter partes ex nunc tunc ab initio ad hoc hominem quo libitum nutum judicia lato stricto sensu ratio decidendi obiter dictum bis in idem in dubio pro reo societate loco parentis periculum mora libertatis fumus boni iuris juris delicti comissi iter criminis animus necandi furandi modus operandi vacatio legis lex mitior gravior posterior specialis pacta sunt servanda rebus sic stantibus res nullius derelicta judicata iudicata sine qua non sui generis caput venia data maxima amicus curiae jus cogens puniendi solis sanguinis status quo ultima prima facie quorum quantum versus vide apud et al ibidem idem passim sic onus probandi actio nata aberratio ictus causae mortis causa intra ultra petita extra vires affectio societatis exequatur interna corporis notitia persecutio propter rem ope legis vexata quaestio nomen ' +
    'contrapositiva contrapositivas contranominal bicondicional bicondicionais disjuntiva disjuntivas silogismo quantificador quantificadores proposicional proposicionais razonete razonetes azienda aziendas aziendal aziendais goodwill impairment ebitda swap hedge leasing factoring spread rating input output ranking know how compliance accountability stakeholder stakeholders feedback marketing merchandising bullying cyberbullying hacker hackers cracker crackers deepfake').split(' ')),
  foreign(n) { if (this.TECH.has(n) || this.en.has(n)) return true; return /[kwy]/.test(n) || /(sh|th|ph|gh|oo|ee|pp|tt|ff|ll|bb|dd|gg|zz|nn|mm|cc)/.test(n) || /[bcdfgjkpqtvx]$/.test(n); }, /* o português não tem dobra além de rr/ss nem termina nessas letras */
  /* raw = pedaço como foi lido; i = lugar na linha; R = todos os pedaços */
  isName(raw, i, R) { return /^["“(]?\p{Lu}\p{Ll}/u.test(raw) && i > 0 && !/^[-–—•o*°0-9.)]+$/.test(R[i - 1]) && !/[.:!?…"“”)]$/.test(R[i - 1]); },
  /* ignoradas NESTA nota (S.spellIgn = {nota: [palavras]}; as notas mais antigas saem depois de 60) */
  ignored(n) { const id = typeof Editor !== 'undefined' && Editor.note && Editor.note.id, L = id && this.S.spellIgn && this.S.spellIgn[id]; return !!(L && L.includes(n)); },
  ignore(w) { const n = this.norm(w), id = Editor.note && Editor.note.id; if (!id || !n) return; const G = (this.S.spellIgn = this.S.spellIgn || {}), L = (G[id] || []).filter((x) => x !== n); L.push(n); delete G[id]; G[id] = L.slice(-300); const k = Object.keys(G); if (k.length > 60) delete G[k[0]]; Store.saveSettings();
    for (const p of Editor.note.pages) { const M = this.marks.get(p.id); if (M) for (let i = M.length - 1; i >= 0; i--) if (this.norm(M[i].word) === n) M.splice(i, 1); } Editor.requestRender(); },

  /* ---------- flexões do dicionário (2,3 milhões de formas do VERO num filtro de Bloom de 3 MB): "extrínsecas", "adverbiais", "escriturado" ---------- */
  forms: null,
  loadForms() { return fetch('vendor/formas-ptbr.bin').then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (!b || b.byteLength < 100) return; const d = new DataView(b); if (d.getUint32(0, false) !== 0x54424631) return; this.forms = { m: d.getUint32(4, true), k: d.getUint32(8, true), b: new Uint8Array(b, 12) }; }).catch(() => {}); },
  inForms(w) {
    const F = this.forms; if (!F || w.length < 4 || w.length > 22) return false; let a = 0x811c9dc5, b = 5381; for (let i = 0; i < w.length; i++) { const c = w.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b, 33) ^ c; }
    a ^= a >>> 15; a = Math.imul(a, 0x2c1b3c6d); a ^= a >>> 12; b ^= b >>> 13; b = Math.imul(b, 0x5bd1e995); b ^= b >>> 15; a >>>= 0; b = (b | 1) >>> 0;
    for (let i = 0; i < F.k; i++) { const p = (a + i * b) % F.m; if (!(F.b[p >>> 3] & (1 << (p & 7)))) return false; } return true;
  },
  /* a palavra lida sem acento/ç é a forma sem sinal de uma flexão rara? ("extrinsecas" → extrínsecas) */
  accForms(n) {
    const V = { a: 'áâã', e: 'éê', i: 'í', o: 'óôõ', u: 'ú', c: 'ç' }, out = new Set(), b = [n], rel = (x) => [x + 's', x.replace(/s$/, ''), x.replace(/o(s?)$/, 'a$1'), x.replace(/a(s?)$/, 'o$1')].some((y) => y !== x && (this.rank.has(y) || this.inForms(y))), ok = (x) => this.rank.has(x) || (this.inForms(x) && rel(x)); /* rel: o filtro erra 1 em 200; uma flexão irmã confirma */ for (const [p, q] of [['cao', 'ção'], ['coes', 'ções'], ['oes', 'ões'], ['ao', 'ão']]) if (n.endsWith(p)) b.push(n.slice(0, -p.length) + q);
    for (const s of b) { if (s !== n && ok(s)) out.add(s); for (let i = 0; i < s.length; i++) for (const v of V[s[i]] || '') { const x = s.slice(0, i) + v + s.slice(i + 1); if (ok(x)) out.add(x); } } return [...out];
  },

  /* a conta é pesada para o tablet (~0,1 s por palavra em dúvida): só anda com a caneta fora da folha */
  async calm(max = 4000) { const t = performance.now(); while (performance.now() - t < max && (Editor.action || performance.now() - (this._penAt || 0) < 350)) await sleep(60); },
  async breathe() { const t = performance.now(); do await sleep(0); while (Editor.action && performance.now() - t < 1500); },
  /* ---------- a decisão ----------
     T = leituras da palavra (T[0] não existe no dicionário). Devolve {ok: palavra} = a leitura errou e os traços são desta palavra;
     {sug: [...]} = erro claro dele; null = dúvida (escolha dele em 25/12: "na dúvida, não marcar"). */
  handOk(t) { const L = [...new Set([...this.strip(this.norm(t))].filter((c) => /\p{L}/u.test(c)))]; return L.length > 0 && L.filter((c) => this.tpl(c).length >= 2).length >= L.length * 0.85; },
  async verdict(w, T, prev, first) {
    const t = T[0], nt = this.norm(t), cap = /^\p{Lu}/u.test(t), n = [...nt].length, ac = this.accentOf(nt), alt = T.slice(1).filter((a) => this.checkable(a) && this.known(a) && Math.abs(a.length - n) <= 3).map((a) => this.norm(a)), pw = this.byPhon(t);
    const C = [...new Set([...(ac ? [ac] : []), ...alt, ...(pw && pw !== nt ? [pw] : []), ...this.accForms(nt), ...(await this.suggestA(T.slice(0, 3), 2, 8))])].filter((x) => x !== nt).slice(0, 18); if (!C.length) return null;
    const hand = this.handOk(t), ft = this.fit(w, t), Ft = ft.c * n, E = new Map(), ph = this.phon(t); let t0 = performance.now(); /* comparação só pelo corpo das letras: maiúscula escrita como maiúscula */
    for (const x of C) { const X = cap ? x[0].toUpperCase() + x.slice(1) : x, same = this.strip(x) === this.strip(nt), f = same ? ft : this.fit(w, X); E.set(x, { f, m: this.marksOk(w, X), F: f.c * [...x].length, same }); if (performance.now() - t0 > 7) { await this.breathe(); t0 = performance.now(); } }
    /* a leitura errou? Os traços têm de servir para a palavra x. Mais exigente quando a leitura também explica a folha: falta só o acento (tambem ×
       "tombem"), troca de grafia de mesmo som (analize/analise) ou palavra que o reconhecedor nem cogitou */
    const falta = C.some((x) => E.get(x).same && E.get(x).m === 0); let k0 = null;
    for (const x of C) { const e = E.get(x); if (e.m !== 1) continue; if (hand) { const lim = e.same ? 0.05 : falta ? -0.08 : this.phon(x) === ph ? -0.03 : alt.includes(x) ? 0.05 : -0.01; if (!(e.f.c <= 0.1 && e.f.mx <= 0.3 && e.F <= Ft + lim)) continue; } else if (!e.same) continue;
      if (!k0 || e.F < k0.F - 0.02 || (Math.abs(e.F - k0.F) <= 0.02 && this.lmScore(x, prev) > this.lmScore(k0.x, prev))) k0 = { x, F: e.F }; }
    if (k0) return { ok: k0.x };
    if (hand && !(ft.c <= 0.085 && ft.mx <= 0.26)) return null; /* os traços não são bem o que foi lido: não dá para confiar na leitura */
    if (this.foreign(nt) || /-/.test(nt)) return null; const cost = (x) => this.dist(nt, x, 2), mis = (x) => E.get(x).same && E.get(x).m === 0; /* mis = falta o acento ou o ç na folha */
    const S = C.map((x) => [x, this.lmScore(x, prev) - 1.6 * cost(x) + (mis(x) ? 4 : 0) + (this.phon(x) === ph ? 2.5 : 0) + (alt.includes(x) ? 0.8 : 0)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]), r0 = S[0], e0 = E.get(r0);
    if (e0.same) { if (e0.m !== 0) return null; } /* mesmas letras: só é erro se o sinal falta mesmo */
    else { if (first && cap) return null; const c = cost(r0), sm = this.phon(r0) === ph; if (!sm && !(hand && n >= 5 && (c <= 1 || (n >= 7 && alt.includes(r0))))) return null; if (hand && e0.F < Ft + (sm ? 0.04 : 0.1)) return null; if (!hand && alt.includes(r0)) return null; } /* os traços não podem servir também para a correção */
    return { sug: S.filter((x) => cost(x) <= 2).slice(0, 4).map((x) => (cap ? x[0].toUpperCase() + x.slice(1) : x)) };
  },
});
