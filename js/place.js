'use strict';
/* ===== v2.62: o lugar da escrita (as sugestões entendem a organização da folha) =====
   Pedido de 26/12/2026: interpretar os atalhos, os colchetes, as barras ("caixa/banco") e as tabelas para saber como ele escreve em cada parte.
   Medido nas notas dele (1.960 linhas): tópico = substantivo em ~4 palavras, quase sem verbo; depois do colchete o tópico é o sujeito oculto ("Livro diário" →
   "Registra…", "Auditorias" → "Realizadas…"); célula = substantivo em 90%; barra = duas palavras da mesma classe, muitas vezes opostas (fungível / infungível).
   Regra de forma da palavra escrita à mão (verbo aqui, substantivo ali, concordar com o tópico) NÃO melhorou nada por cima do modelo (1 ou 2 casos em 422).
   O que melhorou foi o modelo LER a estrutura: em vez das linhas soltas, "Livro diário: Registra…; É o primeiro…. Livro razão: " — e os tópicos anteriores
   dele viram exemplo do jeito dele (844 palavras, antes × depois: destacada 50 melhoram e 20 pioram; entre as 3, 50 × 10). Mudou o formato? Meça de novo.
   • lugar: colchete (atalho ou feito à mão) → o tópico de cima; atalho ou marca à mão → tópico; célula → cabeçalhos e colunas. Só geometria, nada é gravado.
   • barra: o leitor quase nunca devolve "/" (vem "I", "(", "|" ou nada): é reconhecida pelo traço (50 de 50 nas notas dele). */
Object.assign(Spell, {
  /* ---------- a barra "/" ---------- */
  /* traços da linha que são barra: um traço só, reto, alto, subindo para a direita, com vão dos dois lados. solta = o leitor já viu uma "/" (aceita mais colada) */
  barsOf(L, solta) {
    if (L.items.length < 3) return []; /* caixas sem a espessura da caneta (o elBBox soma) */
    const I = L.items.map((o) => { const m = penRadius(o.e.width || 1, 1), b = o.b; return { o, x1: b.x + m, x2: b.x + b.w - m, h: Math.max(0.1, b.h - 2 * m) }; }), H = I.map((q) => q.h).filter((h) => h > 3).sort((p, q) => p - q), xh = H[(H.length - 1) >> 1] || 8, R = [];
    for (const q of I) {
      const P = q.o.e.pts, n = P.length / 3; if (n < 2 || q.h < (solta ? 1.15 : 1.75) * xh) continue; const dx = P[n * 3 - 3] - P[0], dy = P[n * 3 - 2] - P[1], len = Math.hypot(dx, dy), k = -dx / (dy || 1e-6); if (k < 0.12 || k > 0.6 || len < 0.9 * q.h) continue;
      let d = 0; for (let i = 0; i < n; i++) d = Math.max(d, Math.abs((P[i * 3] - P[0]) * dy - (P[i * 3 + 1] - P[1]) * dx) / len); if (d > 0.07 * len) continue;
      const cx = (q.x1 + q.x2) / 2; let l = -Infinity, r = Infinity; for (const z of I) if (z !== q) { if ((z.x1 + z.x2) / 2 < cx) l = Math.max(l, z.x2); else r = Math.min(r, z.x1); }
      const m = solta ? -0.1 : 0.18; if (l === -Infinity || r === Infinity || (q.x1 - l) / xh < m || (r - q.x2) / xh < m) continue; R.push(q.o);
    } return R;
  },
  mkLine(items) { const B = items.map((o) => o.b), y1 = Math.min(...B.map((b) => b.y)), y2 = Math.max(...B.map((b) => b.y + b.h)); return { items, x1: Math.min(...B.map((b) => b.x)), x2: Math.max(...B.map((b) => b.x + b.w)), y1, y2, h: y2 - y1, tail: items[items.length - 1] }; },
  /* a linha em pedaços, sem as barras; null = não tem */
  barCut(L, solta) {
    const S = this.barsOf(L, solta).sort((a, b) => a.b.x - b.b.x); if (!S.length) return null; const X = S.map((o) => o.b.x + o.b.w / 2), P = S.map(() => []); P.push([]);
    for (const o of L.items) if (!S.includes(o)) { const c = o.b.x + o.b.w / 2; let i = 0; while (i < X.length && c > X[i]) i++; P[i].push(o); } return P.every((p) => p.length) ? P.map((p) => this.mkLine(p)) : null;
  },
  /* cada pedaço é lido sozinho (o de antes da barra já está na memória: não gasta outra leitura) e a linha volta inteira: "caixa/" + "banco" */
  async lineWords(L, page) {
    let P = this.barCut(L); if (!P) { const r = await this.lineWords1(L, page); if (!/\p{L}["”)]?\s?\/\s?["“(]?\p{L}/u.test(r.c[0] || '') || !(P = this.barCut(L, true))) return r; }
    const Q = await Promise.all(P.map((p) => this.lineWords1(p, page))); if (Q.some((r) => !r.W.length)) return this.lineWords1(L, page);
    const W = [], T0 = [], mx = []; Q.forEach((r, i) => { const z = r.W[r.W.length - 1]; r.W.forEach((w) => { w.last = false; W.push(w); }); T0.push(...r.T0); mx.push(...r.mx); if (i < Q.length - 1) { z.bar = 1; z.raw = String(z.raw || '').replace(/[/|]+$/, '') + '/'; T0[T0.length - 1] = z.raw; } }); W[W.length - 1].last = true;
    return { c: [Q.map((r) => r.c[0] || '').join(' / ')], W, mx, T0 };
  },
  AB: { c: 'com', p: 'para', s: 'sem' },
  /* "caixa/" → caixa; "p/" → para (a palavra de antes, para os pares) */
  prevOf(w) { if (!w) return ''; const t = this.norm(w.t); return (w.bar && this.AB[t]) || t; },
  /* depois da barra, o contrário da palavra de antes: fungível / infungível, móveis / imóveis, legal / ilegal */
  oppo(p) {
    p = this.norm(p); if (p.length < 4 || !this.words) return []; const V = /[aiáí]ve(l|is)$/.test(p); if (V) p = p.replace(/a(ve(?:l|is))$/, 'á$1').replace(/i(ve(?:l|is))$/, 'í$1'); else if (!this.known(p)) { const a = this.accForms(p)[0]; p = (a && (a.w || a)) || p; } /* o leitor come acento: fungiveis */
    const R = [/^[pb]/.test(p) ? 'im' + p : /^m/.test(p) ? 'i' + p : /^r/.test(p) ? 'ir' + p : /^l/.test(p) ? 'i' + p : 'in' + p]; if (/^m/.test(p)) R.push('im' + p); if (/^[rs]/.test(p)) R.push('in' + p); for (const x of ['des', 'anti', 'extra']) if ((this.rank.get(x + p) ?? 1e9) < 60000) R.push(x + p);
    for (const x of ['in', 'im', 'ir', 'i', 'des']) if (p.startsWith(x) && p.length > x.length + 3) R.push(p.slice(x.length)); return R.filter((x, i) => this.known(x) || (V && !i)); /* infungíveis não está no dicionário, mas -ível/-ável aceita o "in" */
  },
  /* o texto como o modelo entende: "D-Caixa" → "D - Caixa", "caixa/banco" → "caixa ou banco", "p/ venda" → "para venda" */
  say(t) { return this.ledX(t).replace(/(^|[\s("“])([cps])\s?\/\s?(?=["“(]?\p{L}{2})/giu, (_, a, b) => a + this.AB[b.toLowerCase()] + ' ').replace(/(\p{L}{2}["”)]?)\s?\/\s?(?=["“(]?\p{L}{2})/gu, '$1 ou '); },

  /* ---------- a linha, separada do que não é dela: outra célula, outro bloco ao lado ---------- */
  tabs(page) { const T = []; for (const e of page.elements) if (e.type === 'table' && !e.rot && !e.lock) T.unshift(e); return T; },
  cellKey(T, b) { const x = b.x + b.w / 2, y = b.y + b.h / 2; for (const t of T) { if (x < t.x || x > t.x + t.w || y < t.y || y > t.y + t.h) continue; const u = Tables.up(t), c = Tables.cellAt(u, x, y); if (!c) return ''; const I = Tables.info(u), k = I.own[c.r][c.c]; return I.gone.has(k) ? '' : t.id + ':' + k; } return ''; },
  /* coisas que não são letra e separam: atalho, colchete, seta, linha */
  walls(page) { const R = [], G = new Map(); for (const e of page.elements) { if (uiTag(e) || (e.type !== 'shape' && !e.qg && !(e.type === 'stroke' && this.brk(e)))) continue; const b = elBBox(e), g = e.qg && G.get(e.qg); if (g) { const x2 = Math.max(g.x + g.w, b.x + b.w), y2 = Math.max(g.y + g.h, b.y + b.h); g.x = Math.min(g.x, b.x); g.y = Math.min(g.y, b.y); g.w = x2 - g.x; g.h = y2 - g.y; } else { const q = { x: b.x, y: b.y, w: b.w, h: b.h, k: e.qk || '' }; if (e.qg) G.set(e.qg, q); R.push(q); } } return R; },
  segs(page, L, WL, T0) {
    const T = (T0 || this.tabs(page)).filter((b) => b.x < L.x2 && b.x + b.w > L.x1 && b.y < L.y2 && b.y + b.h > L.y1), tab = T.length > 0, xh = this.xhOf(L), S = []; let cur = null, key = '';
    for (const r of this.runs(L)) { const g = cur ? r.x1 - cur.x2 : 0;
      if (tab) for (const o of r.items) o._k = this.cellKey(T, o.b); const k = tab ? r.items[0]._k : ''; if (tab && r.items.some((o) => o._k !== k)) { for (const o of r.items) { let q = S.find((s) => s.k === o._k); if (!q) S.push((q = { k: o._k, items: [], x2: -Infinity })); q.items.push(o); q.x2 = Math.max(q.x2, o.b.x + o.b.w); } cur = S[S.length - 1]; key = cur.k; continue; } /* traços de células vizinhas que se encostam */
      const cut = !cur || k !== key || (!k && (g > 7 * xh || (g > 1.2 * xh && WL.some((w) => w.x > cur.x2 - 2 && w.x + w.w < r.x1 + 2 && Math.min(w.y + w.h, L.y2) - Math.max(w.y, L.y1) > 0.3 * Math.min(w.h, L.h || L.y2 - L.y1)))));
      if (cut) { S.push((cur = { k, items: [], x2: -Infinity })); key = k; } cur.items.push(...r.items); cur.x2 = Math.max(cur.x2, r.x2); }
    return S.length < 2 ? [L] : S.map((s) => this.mkLine(s.items));
  },
  /* linha guardada (leitura da página) que junta duas células ou dois blocos → uma por pedaço */
  _pc: new WeakMap(),
  /* K = {T: tabelas, WL: separadores, pens(): traços pela altura}, feito uma vez por página (pageLines) */
  pieces(page, o, K) {
    const y1 = o.y - 2, y2 = o.y + o.h + 2, near = (b) => b.x < o.x + o.w && b.x + b.w > o.x && b.y < y2 && b.y + b.h > y1, sig = K.T.filter(near).map((e) => [e.x, e.y, e.w, e.h, e.cols, e.rows]).join() + '|' + K.WL.filter(near).length, c = this._pc.get(o); if (c && c.sig === sig) return c.R; let R = [o];
    const A = K.pens(), it = []; let lo = 0, hi = A.length; while (lo < hi) { const m = (lo + hi) >> 1; if (A[m].y < y1) lo = m + 1; else hi = m; } for (; lo < A.length && A[lo].y <= y2; lo++) { const q = A[lo]; if (q.x > o.x - 2 && q.x < o.x + o.w + 2) it.push({ e: q.e, b: elBBox(q.e) }); }
    if (it.length > 1 && Math.max(...it.map((q) => q.b.x + q.b.w)) - Math.min(...it.map((q) => q.b.x)) > 0.6 * o.w) { /* senão a leitura é de antes de a escrita mudar de lugar */ const L = this.mkLine(it), S = this.segs(page, L, K.WL, K.T), T0 = this.toks(o.t); if (S.length > 1) { const W = this.splitN(L, T0.length); if (W) R = S.map((s) => ({ x: s.x1, y: s.y1, w: s.x2 - s.x1, h: s.h, t: W.map((w, i) => { const m = (w.x1 + w.x2) / 2; return m >= s.x1 - 1 && m <= s.x2 + 1 ? T0[i] : ''; }).filter(Boolean).join(' ') })).filter((s) => s.t); } }
    this._pc.set(o, { sig, R }); return R;
  },

  /* ---------- colchetes ---------- */
  _bk: new WeakMap(),
  /* {x, y: canto de baixo; tip: ponta; top} do colchete, forma ou traço à mão ("└"); null = não é */
  brk(e) {
    let r = this._bk.get(e); if (r !== undefined) return r; r = null;
    if (e.type === 'shape') { const b = bracketBottom(e); if (b && b.tip > 1 && b.len > 1.2 * b.tip) r = { x: b.x, y: b.y, tip: b.tip, top: b.y - b.len }; }
    else if (e.type === 'stroke' && e.tool === 'pen' && !e.qg) { const b = elBBox(e), P = e.pts, n = P.length / 3;
      if (n > 4 && b.h > 20 && b.w > 3 && b.w < 0.6 * b.h && P[1] < b.y + 0.15 * b.h && P[n * 3 - 2] > b.y + 0.8 * b.h && P[n * 3 - 3] > b.x + 0.75 * b.w) { let k = 0; for (let i = 0; i < n; i++) if (P[i * 3 + 1] < b.y + 0.75 * b.h && Math.abs(P[i * 3] - P[0]) > Math.max(2.5, 0.12 * b.h)) k++; if (k <= 0.05 * n) r = { x: P[0], y: b.y + b.h, tip: b.w, top: b.y }; } }
    this._bk.set(e, r); return r;
  },

  /* ---------- a folha como texto ---------- */
  MARK: /^\s*(?:[-–—•·°*→>]+\s*(?=[\p{L}\d"“(])|\d{1,2}\s?[.)-]\s*(?=\p{L})|[a-zA-Z](?:\)\s*|\.\s+)(?=\p{L})|[ivxIVX]{1,5}[.)-]\s*|[oO]\s+(?=\p{Lu}))/u,
  /* o texto da linha sem a marca do tópico e sem a pontuação do fim; q = a marca é um atalho (o leitor devolve "al", "ll", "1" antes do texto) */
  lineTxt(t, q) { let s = String(t || '').trim(); if (!/^[DC]\s*[-–—]/.test(s)) { const m = s.replace(this.MARK, ''); s = q && m === s ? s.replace(/^[^\s]{1,3}\s+(?=\p{Lu})/u, '') : m; } return this.say(s).replace(/[\s:;.,–—-]+$/u, '').trim(); },
  /* linhas da página acima de y (e as da mesma altura, à esquerda) com o lugar de cada uma: k = 'c' depois do colchete (p = o tópico), 't' tópico, 'x' célula, 'f' solta */
  layout(page, y, x) {
    const WL = this.walls(page), T = this.tabs(page), L = this.pageLines(page, WL, T).filter((o) => { const c = o.y + o.h / 2; return c < y || (x != null && o.x + o.w < x && Math.abs(c - y) < 0.8 * o.h + 4); }), B = []; for (const e of page.elements) if (e.type === 'shape' || e.type === 'stroke') { const b = this.brk(e); if (b) B.push(b); }
    /* na mesma altura, o que está mais longe da coluna de agora vem antes (anotação ao lado não fica entre a linha de cima e esta) */
    const N = L.map((o) => ({ ...o, cy: o.y + o.h / 2 })).sort((a, b) => a.cy - b.cy); if (x != null) for (let i = 0; i < N.length;) { let j = i + 1; while (j < N.length && N[j].cy - N[i].cy < 0.5 * Math.min(N[i].h, N[j].h)) j++; if (j - i > 1) N.splice(i, j - i, ...N.slice(i, j).sort((a, b) => Math.abs(b.x - x) - Math.abs(a.x - x))); i = j; }
    N.forEach((l, i) => this.placeLine(l, N.slice(0, i), B, WL, T)); return { N, B, WL, T };
  },
  /* o lugar da linha l entre as de cima (A) */
  placeLine(l, A, B, WL, T) {
    l.x0 = l.x; l.cell = this.cellKey(T, l); if (l.cell) { l.k = 'x'; return l; } const h = clamp(l.h, 20, 40);
    l.q = WL.find((w) => w.k && Math.abs(w.y + w.h / 2 - l.cy) < 0.7 * h && w.x + w.w < l.x + Math.min(l.w, 1.5 * h) && w.x + w.w > l.x - 2 * h); if (l.q) for (const w of WL) if (w.k && w.x < l.x0 && w.x > l.x - 12 * h && w.x < l.x && Math.abs(w.y + w.h / 2 - l.cy) < 0.7 * h) l.x0 = w.x; /* x0 = o começo do tópico, com as marcas ("XXXVII e LIII – Princípio…") */ if (l.q || this.MARK.test(l.t || '')) { l.k = 't'; return l; }
    let c = null; for (const b of B) { const d = Math.abs(l.cy - b.y); if (d < 0.85 * h && l.x > b.x - 0.2 * h && l.x < b.x + b.tip + 1.6 * h && (!c || d < Math.abs(l.cy - c.y))) c = b; }
    if (c) { for (let g = 0; g < 40; g++) { const u = B.find((b) => b !== c && Math.abs(b.x - c.x) < 3 && Math.abs(b.y - c.top) < 8 && b.y < c.y - 4); if (!u) break; c = u; } /* colchetes encadeados: sobe até o primeiro */
      for (const m of A) if (m.k !== 'x' && m.cy < c.top + 4 && m.x0 - 1.6 * h < c.x && m.x + m.w > c.x && c.top - m.y - m.h < 2 * h && (!l.p || m.cy > l.p.cy)) l.p = m; if (l.p) { l.k = 'c'; return l; } }
    /* sem colchete: recuada logo abaixo de um tópico, ou alinhada com a de cima que já é dele */
    for (let j = A.length - 1; j >= 0; j--) { const m = A[j]; if (m.k === 'x' || m.cy > l.cy - 0.7 * h || Math.min(Math.abs(m.x - l.x), Math.abs(m.x0 - l.x)) > 2.2 * h) continue; if (l.cy - m.cy > 4 * h) break; if (m.k === 't' && l.x > m.x0 + 4) l.p = m; else if (m.k === 'c' && Math.abs(l.x - m.x) < 0.7 * h) l.p = m.p; break; }
    l.k = l.p ? 'c' : 'f'; return l;
  },
  /* "Livro diário: Registra todos os fatos; É o primeiro livro. Livro razão: …": cada tópico com os itens dele juntos (mesmo com outro bloco ao lado), e o
     bloco da linha de agora (me) por último, aberto */
  serial(N, me) {
    const S = new Set(N), Kd = new Map(), top = []; for (const l of N) if (l.k === 'c' && S.has(l.p)) Kd.has(l.p) ? Kd.get(l.p).push(l) : Kd.set(l.p, [l]); else top.push(l);
    const op = me && me.p, path = new Set(); for (let q = op; q && S.has(q) && !path.has(q); q = q.k === 'c' ? q.p : null) path.add(q); const last = (A) => { const i = A.findIndex((l) => path.has(l)); return i < 0 || i === A.length - 1 ? A : [...A.slice(0, i), ...A.slice(i + 1), A[i]]; };
    const put = (l, end) => { const t = this.lineTxt(l.t, l.q), K = Kd.get(l); if (!K && l !== op) return t ? t + (/:\s*$/.test(l.t) ? ': ' : end) : ''; /* "… de 3 tipos:" abre a lista de baixo */ const o = (t ? t + ': ' : '') + last(K || []).map((k) => put(k, '; ')).join(''); return path.has(l) ? o : o.replace(/; $/, end); };
    return last(top).map((l) => put(l, '. ')).join('') + (op && !S.has(op) ? this.lineTxt(op.t, op.q) + ': ' : '');
  },
  /* tabela: título; as outras colunas ("Regime de caixa: Receitas…; Despesas…."); por último a coluna (ou a linha, se a 1ª coluna é cabeçalho) de agora */
  tableTxt(page, C, N) {
    const { u, bl } = C, I = Tables.info(u), X = new Map(); for (const l of N) if (l.cell && l.cell.startsWith(u.id + ':')) { const k = l.cell.slice(u.id.length + 1), t = this.lineTxt(l.t); if (t && !/^[\d.,%\s]+$/.test(t)) X.set(k, X.has(k) ? X.get(k) + ' ' + t : t); }
    const at = (r, c) => (r >= 0 && c >= 0 && r < u.rows && c < u.cols ? I.blocks.get(I.own[r][c]) : null), txt = (b) => (b && X.get(b.k)) || '', hd = (b) => !!(b && I.cells[b.k] && (I.cells[b.k].t || I.cells[b.k].f)); let H = 0; while (H < u.rows && hd(at(H, u.cols - 1))) H++;
    const tt = at(0, 0), full = tt && tt.c2 === u.cols - 1, side = u.cols > 1 && H < u.rows && hd(at(u.rows - 1, 0)) && !hd(at(u.rows - 1, 1)), T = full && bl !== tt ? txt(tt) : '', r0 = full ? tt.r2 + 1 : 0;
    const head = (c) => { const o = []; for (let r = r0; r < H; r++) { const b = at(r, c), t = txt(b); if (b !== bl && t && !o.includes(t)) o.push(t); } return o.join(', '); }, col = (c, to) => { const o = [], S = new Set(); for (let r = H; r < to; r++) { const b = at(r, c); if (!b || S.has(b.k) || b === bl) continue; S.add(b.k); const t = txt(b); if (t) o.push(t); } return o; };
    let s = T ? T + '. ' : ''; if (bl.r < H) { if (bl.r > r0) s += head(bl.c) ? head(bl.c) + ': ' : ''; for (let c = 0; c < bl.c; c++) { const b = at(bl.r, c); if (b && b.c === c && txt(b)) s += txt(b) + '; '; } return s; }
    if (side && bl.c > 0) { const h = head(bl.c); if (h) s += h + '. '; for (let r = H; r < bl.r; r++) { const a = txt(at(r, 0)), t = txt(at(r, bl.c)); if (a && t) s += a + ': ' + t + '. '; } const a = txt(at(bl.r, 0)); return s.slice(-700) + (a ? a + ': ' : ''); }
    for (let c = 0; c < u.cols; c++) { if (c >= bl.c && c <= bl.c2) continue; const a = col(c, u.rows), h = head(c); if (a.length && !(side && c === 0)) s += ((h ? h + ': ' : '') + a.join('; ')).slice(0, 320) + '. '; } const h = head(bl.c), a = col(bl.c, bl.r); return s + (h ? h + ': ' : '') + a.slice(-8).map((t) => t + '; ').join('');
  },

  /* ---------- o texto antes da palavra ---------- */
  /* letras do que vem antes: parte de ~1.100 e só recomeça ao passar de 1.450 (o modelo lê ~1.600). Com o começo parado, o que ele já leu não é refeito a cada
     palavra. Medido: ~24 linhas, com a página anterior, acertam mais que 14 (destacada: 44 melhoram e 17 pioram em 844) */
  CTX: [1100, 1450],
  _pv: null,
  /* as linhas da página anterior, com o lugar de cada uma (só muda se ela mudar) */
  prevPage(page) {
    const nt = Editor.note, i = nt ? nt.pages.indexOf(page) : -1, p = i > 0 ? nt.pages[i - 1] : null; if (!p) return []; const c = this._pv; if (c && c.id === p.id && c.n === p.elements.length && c.o === p.ocr) return c.N;
    const N = this.layout(p, Infinity).N.filter((l) => l.k !== 'x').slice(-30); for (const l of N) l.pg = 1; this._pv = { id: p.id, n: p.elements.length, o: p.ocr, N }; return N;
  },
  /* L = a linha de agora ({x1, x2, y1, y2}); t = o começo dela, já lido (diz se ela tem marca de tópico) */
  before(page, L, t) {
    const { N, B, WL, T } = this.layout(page, L.y1 + 0.15 * (L.y2 - L.y1), L.x1), nt = Editor.note, me = this.placeLine({ x: L.x1, y: L.y1, w: L.x2 - L.x1, h: L.y2 - L.y1, cy: (L.y1 + L.y2) / 2, t: t || '' }, N, B, WL, T);
    const C = me.cell && Editor.wordCell(page, { x: (L.x1 + L.x2) / 2, y: (L.y1 + L.y2) / 2 }), [lo, hi] = C ? [450, 750] : this.CTX, M = C ? N.filter((l) => l.k !== 'x' && l.cy < C.u.y) : N, len = (A) => A.reduce((a, l) => a + Math.min(l.t.length, 200) + 2, 0);
    let A = len(M) < hi ? this.prevPage(page).concat(M) : M; const k = this._anc; let i = k && k.p === page.id && !k.c === !C ? A.findIndex((l) => !!l.pg === k.pg && l.y >= k.y - 1) : -1;
    if (i < 0 || len(A.slice(i)) > hi || (i > 0 && len(A.slice(i)) < Math.min(300, len(A)))) { let q = 0; i = A.length; while (i > 0 && q + A[i - 1].t.length < lo) q += A[--i].t.length + 2; } this._anc = { p: page.id, c: !!C, pg: !!(A[i] && A[i].pg), y: A[i] ? A[i].y : 0 };
    const tt = nt && /\p{L}{2}/u.test(nt.title || '') && !/^(nota|sem t|p[aá]gina)/i.test(nt.title) ? nt.title.trim() + '. ' : ''; this._me = me; return tt + this.serial(A.slice(i), C ? null : me) + (C ? this.tableTxt(page, C, N) : '');
  },
  above(page, L, t) { try { return this.before(page, L, t).replace(/\s+/g, ' ').trim(); } catch (e) { logError(e, 'lugar da escrita'); this._me = null; return ''; } },
  ctxOf(page, L, W, wi) {
    const raw = W.slice(0, wi).map((w) => w.raw || w.t).join(' '), w = W[wi], b = this.above(page, L, raw + ' ' + ((w && w.raw) || '')), q = this._me && this._me.q;
    let s = this.say(raw + ' xx'); if (wi && this._me && this._me.k === 't' && !/^[DC]\s*-/.test(s)) s = s.replace(q ? /^[-–—•·°*→]+\s*/u : this.MARK, ''); s = s.slice(0, -2).trim() + ' ' + ((/^["“(]+/.exec((w && w.raw) || '') || [''])[0]);
    return (b + ' ' + s).replace(/\s+/g, ' ').trim();
  },
});
