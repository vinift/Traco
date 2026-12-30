'use strict';
/* ===== v2.35.0 — visual dos cadernos de questões e de erros (protótipos W e Y) =====
   • Cartão: UM elemento por folha (tqs = número, tw = peças) pintado por cima do PDF em drawElement: estrelas, ⋮, abas dos itens do grupo,
     Termos, Dúvida, Rascunho, resultado, Comentário, Refazer, motivos da dúvida, linha de dividir e o alto do caderno de erros.
     As mesmas peças servem para pintar (paint) e para o toque (tap): peça com `a` é tocável.
   • Resposta: UM elemento (tq + tqa + tw) por cima dos botões do PDF (ansEl). É ele que entra no desfazer (Tec.reconcile).
   • Faixa do resultado: mora em page.xc (ansH = resultado + motivos), antes do comentário; Tec.rollSet cuida da altura.
   • Fora da página (DOM): pílula "2 de 60" com a barra (hud), painel Questões/Resumo/Montar (open), enunciado preso (pin),
     segurar Certo/Errado = responder com dúvida (hold) e o efeito do acerto/erro (fx). */
const TecUI = {
  F: 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif', BH: 37.3,
  C: { ink: '#1f2933', sub: '#5c6b73', teal: '#1c6b80', pale: '#e2eff2', btn: '#eef1f2', hair: '#dfe5e8', ok: '#187345', okp: '#dff2e7', no: '#b3261e', warn: '#7a5200', warnp: '#fdf0cf', star: '#b8860b', off: '#c3ccd0', dim: '#8b979d' },
  /* desenhos em traço (24×24); os que também aparecem em botões do app vão para ICONS no fim do arquivo */
  I: {
    check: 'M20 6 9 17l-5-5', x: 'M18 6 6 18M6 6l12 12', ask: 'M7 8a5 4.700 0 1 1 7.700 4c-1.800 1.100-2.700 1.900-2.700 3.700M12 20.300h.01', word: 'M3.5 17 8 6l4.500 11M5 13.500h6M20 10v7M20 13.500a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM3.500 21h17',
    draft: 'M5 4h14v16H5zM8 10c1.300-2 2.600-2 3.300 0s2 2 3.300 0M8 15h7', talk: 'M4 5h16v11H11l-5 4v-4H4z', loop: 'M5 8a8 8 0 1 1-1 6M4.500 3.500V8H9', hist: 'M10.500 20H6V4h8l4 4v3.500M14 4v4h4M20.500 17H13M16 14l-3 3 3 3',
    split: 'M4 12h2.500M10.800 12h2.500M17.500 12H20M12 8V3M9.500 5.500 12 3l2.500 2.500M12 16v5M9.500 18.500 12 21l2.500-2.500', pin: 'M9 3h6M10 3v6l-3 4h10l-3-4V3M12 13v8', books: 'M5 4v16M9.500 4v16M14 5l5 14.500', next: 'M9 6l6 6-6 6', ext: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  },
  _p: new Map(), path(k) { let p = this._p.get(k); if (!p) this._p.set(k, (p = new Path2D(this.I[k]))); return p; },
  _w: new Map(), mw(t, s, b = 600) { const k = b + '|' + s + '|' + t; let v = this._w.get(k); if (v == null) { const c = this._cx || (this._cx = document.createElement('canvas').getContext('2d')); c.font = `${b} ${s}px ${this.F}`; v = c.measureText(t).width; if (this._w.size > 900) this._w.clear(); this._w.set(k, v); } return v; },
  fit(t, s, b, w) { t = String(t); if (this.mw(t, s, b) <= w) return t; while (t.length > 2 && this.mw(t + '…', s, b) > w) t = t.slice(0, -1); return t.trimEnd() + '…'; },
  on(T) { return !!(T && T.built && T.roll); },
  ok(note, page) { return this.on(note && note.tec) && Tec.rollPage(note, page); },

  /* ---------- pintar ---------- */
  paint(ctx, e) {
    if (typeof RENDER_PRINT !== 'undefined' && RENDER_PRINT && e.tqs != null) return; /* exportar, miniatura e "Como fiz antes": só a questão, a resposta e a escrita */
    ctx.save(); ctx.translate(e.x, e.y); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineCap = ctx.lineJoin = 'round'; for (const p of e.tw) this.part(ctx, p); ctx.restore();
  },
  ic(ctx, k, x, y, s, col, lw = 1.9) { ctx.save(); ctx.translate(x, y); ctx.scale(s / 24, s / 24); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(this.path(k)); ctx.restore(); },
  txt(ctx, t, x, y, s, col, b = 600) { ctx.font = `${b} ${s}px ${this.F}`; ctx.fillStyle = col;
    /* v2.40.3: em texto reto o navegador encaixa a linha de base no pixel inteiro — a cada nível de zoom a escrita pulava ~1 px dentro do botão. Um giro de 0,03° (nem 0,1 px numa palavra) desliga o encaixe */
    ctx.save(); ctx.translate(x, y + s * 0.04); ctx.rotate(5e-4); ctx.fillText(t, 0, 0); ctx.restore(); },
  rrect(ctx, x, y, w, h, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); },
  part(ctx, p) {
    const C = this.C, cy = p.y + p.h / 2, col = C[p.c] || p.c || C.sub;
    if (p.s === 'st') { /* estrelas */ for (let i = 0; i < 3; i++) { const on = i < p.n, x = p.x + 6 + i * 13.5; ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 2.5 : 5.7, a = -Math.PI / 2 + (k * Math.PI) / 5; ctx.lineTo(x + 5.5 + r * Math.cos(a), cy + r * Math.sin(a)); } ctx.closePath(); if (on) { ctx.fillStyle = C.star; ctx.fill(); } else { ctx.strokeStyle = C.off; ctx.lineWidth = 0.9; ctx.stroke(); } } return; }
    if (p.s === 'mo') { ctx.fillStyle = C.sub; for (const d of [-5, 0, 5]) { ctx.beginPath(); ctx.arc(p.x + p.w / 2, cy + d, 1.35, 0, 7); ctx.fill(); } return; }
    if (p.s === 'dv') { ctx.strokeStyle = '#6fa3b0'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(p.x, cy); ctx.lineTo(p.x + p.w, cy); ctx.stroke(); ctx.setLineDash([]); this.txt(ctx, 'Em cima: todos os itens', 12, cy - 9, 9.5, '#4a7682', 500); this.txt(ctx, 'Embaixo: só este item', 12, cy + 10, 9.5, '#4a7682', 500); return; }
    if (p.s === 'dh') { this.rrect(ctx, p.x + 6, cy - 8, p.w - 12, 16, 8, '#cfe3e8'); ctx.strokeStyle = C.teal; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x + p.w / 2 - 7, cy - 2); ctx.lineTo(p.x + p.w / 2 + 7, cy - 2); ctx.moveTo(p.x + p.w / 2 - 7, cy + 2); ctx.lineTo(p.x + p.w / 2 + 7, cy + 2); ctx.stroke(); return; }
    if (p.s === 'pb') { this.rrect(ctx, p.x, p.y, p.w, p.h, p.h / 2, C.hair); if (p.f > 0) this.rrect(ctx, p.x, p.y, Math.max(p.h, p.w * p.f), p.h, p.h / 2, C.teal); return; }
    if (p.s === 'mb') return this.rrect(ctx, p.x, p.y, p.w, p.h, p.w / 2, p.c); /* faixa da matéria */
    if (p.wh) this.rrect(ctx, p.x - 1.5, p.y - 1.5, p.w + 3, p.h + 3, 0, '#fff');
    if (p.b) { const n = p.in || 0; this.rrect(ctx, p.x, p.y + n, p.w, p.h - 2 * n, p.r != null ? p.r : 12, C[p.b] || p.b); } /* in = o fundo é menor que a área de toque */
    const s = p.z || 11.5, wt = p.wt || 600, tw = p.t ? this.mw(p.t, s, wt) : 0, iz = p.i ? p.iz || 15 : 0, g = p.i && p.t ? 6 : 0; let x = p.l ? p.x : p.x + (p.w - tw - iz - g) / 2;
    if (p.i && !p.ir) { this.ic(ctx, p.i, x, cy - iz / 2, iz, col, p.lw); x += iz + g; }
    if (p.t) { this.txt(ctx, p.t, x, cy, s, col, wt); x += tw + g; }
    if (p.i && p.ir) this.ic(ctx, p.i, x, cy - iz / 2, iz, col, p.lw);
  },

  /* ---------- resposta por cima dos botões do PDF ---------- */
  /* botões de resposta antes de responder: os mesmos do PDF, pintados pelo app (mesma letra de depois de responder e sem pular no zoom) */
  idle(q, page) { const hit = (r) => page.elements.some((e) => { if (Tec.isTag(e)) return false; const b = elBBox(e); return !!b && rectsHit(b, { x: r[1], y: r[2], w: r[3], h: r[4] }); }); /* escrita em cima do botão: fica o do PDF (o cartão é o último da folha e a cobriria) */
    return this.btns(q).filter(([, r]) => !hit(r)).map(([, r, t]) => ({ s: 'an', x: r[1], y: r[2], w: r[3], h: r[4], r: r[4] / 2, wh: 1, z: 14.2, t, c: 'ink', b: 'btn' })); },
  btns(q) { return q.alts ? Object.entries(q.alts).map(([L, r]) => [L, r, L]) : q.c && q.e ? [['C', q.c, 'Certo'], ['E', q.e, 'Errado']] : []; },
  ansEl(note, num, tqa) {
    const T = note.tec, q = T.q[num], g = T.gab[num], B = this.btns(q), x0 = Math.min(...B.map((b) => b[1][1])), y0 = Math.min(...B.map((b) => b[1][2])), x1 = Math.max(...B.map((b) => b[1][1] + b[1][3])), y1 = Math.max(...B.map((b) => b[1][2] + b[1][4]));
    const tw = B.map(([L, r, t]) => { const me = L === tqa.a, gd = tqa.ok === false && L === g, sm = r[3] < 60; return { x: r[1] - x0, y: r[2] - y0, w: r[3], h: r[4], r: r[4] / 2, wh: 1, z: 14.2, t, iz: sm ? 11 : 13, lw: 2.6, ...(me ? { b: tqa.ok == null ? 'teal' : tqa.ok ? 'ok' : 'no', c: '#ffffff', ...(tqa.ok == null ? {} : { i: tqa.ok ? 'check' : 'x' }) } : gd ? { b: 'okp', c: 'ok', i: 'check' } : { c: 'dim', b: '#ffffff' }) }; });
    return { id: uid(), type: 'text', text: '', size: 1, auto: true, w: 1, x: x0, y: y0, color: '#000', pbox: [x0, y0, x1 - x0, y1 - y0], tq: num, tqa, tw };
  },

  /* ---------- cartão ---------- */
  numAt(note, page) { return Tec.rollNum(note, page); },
  ansH(note, page, num) { const T = note.tec, q = T.q[num]; if (!q) return 0; let h = 0; if (T.ans[num]) h += 38; if (T.d[num]) h += this.chips(note, page, num).h; return h; },
  WHY: [['Não lembro', 'Não lembro'], ['Chutei', 'Chutei'], ['Fiquei entre duas', 'Fiquei entre duas'], ['Não entendi', 'Não entendi o enunciado']],
  why(note, page, num) { for (const e of page.elements) if (e.tqd != null && String(e.tqd) === String(num)) return e.why || null; const w = note.tec.gw && note.tec.q[num] && note.tec.q[num].gid ? note.tec.gw[num] : null; return w || null; },
  chips(note, page, num) {
    const X = this.X(note, page), cur = this.why(note, page, num), L = this.WHY.slice(), P = []; if (cur && !L.some((w) => w[1] === cur)) L.push([this.fit(cur, 11, 600, 190), cur]);
    const t = 'Por que a dúvida?'; let x = X.l, y = 0; P.push({ s: 't', l: 1, t, c: 'warn', x, y, w: this.mw(t, 11, 700), h: 34, z: 11, wt: 700 }); x += this.mw(t, 11, 700) + 10;
    for (const [lab, v] of [...L, ['Outro', null]]) { const w = this.mw(lab, 11, 600) + 22; if (x + w > X.r) { x = X.l; y += 39; } P.push({ a: v ? 'why' : 'whyo', v, t: lab, x, y, w, h: 34, r: 17, z: 11, b: v && v === cur ? '#f7dc93' : 'btn', c: v && v === cur ? 'warn' : 'sub' }); x += w + 5; }
    return { P, h: y + 40 };
  },
  X(note, page) { const m = note.tec.mx || 30, w = page.pdfW || page.w; return { l: m, r: w - m, w }; },
  volta(note, q, A) { /* o que acontece com a questão depois desta resposta (mesma regra do Tec.rev) */
    if (A.ok == null) return ['Sem gabarito', 'sub', 'anulada ou desatualizada']; const g = note.tec.gab[A.n];
    if (note.bank) return !A.ok ? ['Volta em 3 dias', 'no'] : A.d ? ['Acertou', 'ok', 'volta em 7 dias'] : ['Saiu do caderno de erros', 'ok'];
    return !A.ok ? [`Gabarito: ${q.md === 'ae' ? 'letra ' + g : g === 'C' ? 'Certo' : 'Errado'}`, 'no', 'volta em 3 dias'] : A.d ? ['Acertou', 'ok', 'com dúvida, volta em 7 dias'] : ['Acertou', 'ok'];
  },
  /* v2.78.0: cor da matéria no caderno de erros — a da capa da pasta-matéria; se duas matérias do caderno têm cores parecidas, a segunda recebe
     outra, para nunca se confundirem. Devolve {name, bar, tx} (tx = a mesma cor, escura o bastante para ler). */
  mats(note) {
    const T = note.tec, B = note.bank, sig = Store.folders.map((f) => (f.subject ? f.id + f.name + f.color : '')).join() + JSON.stringify(Store.settings.revSubj || 0); if (this._mt && this._mt.T === T && this._mt.sig === sig) return this._mt;
    const V = RevPlan.votes(), M = new Map(), S = new Map(), R = Tec.rev(), of = (mat) => { const b = RevPlan.matSubj(mat, V); return b ? { k: b.key, name: b.name, c: b.color } : { k: 'm:' + RevPlan.nm(mat), name: mat, c: '#4b5563' }; };
    const add = (o) => { if (!S.has(o.k)) S.set(o.k, o); return o.k; }, Q = new Map(); for (const m of Object.keys(B.all || {})) if (m && m !== '—') M.set(m, add(of(m)));
    for (const [n, q] of Object.entries(T.q)) { const x = R.get(q.id), b = x && x.subj; if (RevPlan.real(b)) Q.set(n, add({ k: b.key, name: b.name, c: b.color })); else if (q.mat) { if (!M.has(q.mat)) M.set(q.mat, add(of(q.mat))); Q.set(n, M.get(q.mat)); } }
    const used = [], ix = new Map(Store.folders.map((f, i) => [f.id, i])), at = (k) => ix.get(k) ?? 1e6, far = (c) => used.every((u) => Groups.dif(u, c) >= 0.1);
    for (const o of [...S.values()].sort((a, b) => at(a.k) - at(b.k) || (a.k < b.k ? -1 : 1))) { let c = /^#[0-9a-f]{6}/i.test(o.c || '') ? o.c.slice(0, 7) : FOLDER_COLORS[0]; if (!far(c)) c = [...FOLDER_COLORS, ...Groups.C.map((x) => x[1])].find(far) || c; used.push(c); o.bar = c; o.tx = Groups.fit(c); }
    return (this._mt = { T, sig, of: (n) => S.get(Q.get(String(n))) || null });
  },
  card(note, page) {
    const T = note.tec, num = this.numAt(note, page), q = num && T.q[num], P = [], X = this.X(note, page), add = (o) => { P.push(o); return o; };
    if (T.bh && page.pdf.index === 0 && note.bank) this.head(note, X, add);
    if (!q || page.elements.some((e) => e.tqh != null && String(e.tqh) === String(num))) return P.length ? this.wrap(P, page, num || '0') : null;
    const A = T.ans[num], d = !!T.d[num], B = this.btns(q), g = q.gid && T.gbx && T.gbx[q.gid], H = 35;
    /* alto: estrelas e ⋮ */
    const hy = q.hy != null ? q.hy : q.nr ? q.nr[2] + q.nr[4] / 2 : 40; add({ a: 'more', s: 'mo', x: X.r - 24, y: hy - H / 2, w: 34, h: H });
    if (typeof PFoco !== 'undefined' && PFoco.on()) { const f = PFoco.of(q); if (f.off) { const w = this.mw('Fora do foco', 10, 500); add({ a: 'pf', x: X.r - 32 - w - 8, y: hy - H / 2, w: w + 8, h: H, t: 'Fora do foco', z: 10, wt: 500, c: 'dim' }); } else add({ a: 'pf', s: 'st', n: f.st, x: X.r - 82, y: hy - H / 2, w: 50, h: H }); }
    if (note.bank) { const m = this.mats(note).of(num), x = q.nr ? q.nr[1] + q.nr[3] + 13.3 : X.l; if (m) { add({ s: 'mb', x: X.l - 17, y: hy - 14, w: 5, h: page.h - hy + 4, c: m.bar }); add({ s: 't', l: 1, t: this.fit(m.name, 11, 700, X.r - x - 40), z: 11, wt: 700, c: m.tx, x, y: hy - 30, w: 10, h: 14 }); } }
    /* v2.79.0: como fiz antes, à mão antes de responder (depois, fica na linha do resultado). Assunto comprido demais: só no ⋮ */
    if (!A && this.hasOld(note, q)) { const x = Math.min(...P.filter((o) => o.a === 'pf' || o.a === 'more').map((o) => o.x)) - 36, tx = q.nr ? q.nr[1] + q.nr[3] + 13.3 : X.l; if (tx + this.mw(q.ass || q.mat || '', 12.7, 700) + 8 < x) add({ a: 'old', i: 'hist', x, y: hy - H / 2, w: 34, h: H, c: 'teal' }); }
    /* abas dos itens (enunciado igual) */
    if (g) { const per = g.per || 12, M = Tec.seen(), y0 = g.ty != null ? g.ty : g.box[2] + 2, N = g.items.length, left = g.items.filter((n) => !T.ans[n]).length;
      /* v2.80.0: os itens ficam num trilho só (parecem abas, não números soltos) e o texto ao lado diz quantos são e quantos faltam */
      for (let k = 0; k * per < N; k++) add({ x: X.l, y: y0 + k * 48 + 5, w: Math.min(per, N - k * per) * 47 + 2, h: 31, r: 15.5, b: 'btn' });
      { const x = X.l + Math.min(per, N) * 47 + 14, t = (!left ? [`${N} itens feitos`] : left === N ? [`${N} itens neste enunciado`, `${N} itens`] : [`${left === 1 ? 'Falta' : 'Faltam'} ${left} de ${N} itens`, `${left === 1 ? 'Falta' : 'Faltam'} ${left}`]).find((v) => x + this.mw(v, 11.5, 600) < X.r); if (t) add({ s: 't', l: 1, t, z: 11.5, wt: 600, c: left ? 'teal' : 'ok', x, y: y0 + 3, w: 10, h: H }); }
      g.items.forEach((n, i) => { const a = T.ans[n], me = n === num, sn = !a && M.get(T.q[n].id), was = sn && sn.n !== note.id, ic = a ? (a.ok === false ? 'x' : a.ok ? (a.d ? 'ask' : 'check') : null) : T.d[n] ? 'ask' : was ? 'hist' : null, col = a ? (a.ok === false ? 'no' : a.ok ? (a.d ? 'warn' : 'ok') : 'sub') : T.d[n] ? 'warn' : me ? 'teal' : 'sub'; add({ a: 'tab', v: n, x: X.l + 3 + (i % per) * 47, y: y0 + Math.floor(i / per) * 48 + 3, w: 43, h: H, in: 5, r: 12.5, t: n, z: 11.5, wt: me ? 700 : 600, c: col, b: me ? '#ffffff' : null, i: ic, ir: 1, iz: 9.5, lw: 2.6 }); /* v2.40.4: item menor e mais leve que o número da questão (o grupo manda) */ }); }
    /* linha dos botões */
    const by = q.rw != null ? q.rw + this.BH / 2 : B.length ? (Math.min(...B.map((b) => b[1][2])) + Math.max(...B.map((b) => b[1][2] + b[1][4]))) / 2 : page.pdfH - 22, inked = !page.xs && Tec.rollInk(page).length > 0; let xr = X.r;
    const btn = (a, i, t, on, col = 'teal', bg = 'pale') => { const w = t ? 20 + 15 + 6 + this.mw(t, 11.5, 600) : H; xr -= w; add({ a, i, t, x: xr, y: by - H / 2, w, h: H, c: on ? col : 'sub', b: on ? bg : null }); xr -= 4; };
    btn('sp', 'draft', inked ? 'Rascunho guardado' : 'Rascunho', page.xs || inked, 'teal', page.xs ? 'pale' : null); btn('dbt', 'ask', 'Dúvida', d, 'warn', 'warnp'); if (q.qt && q.qt.length) btn('find', 'word', '', Tec.termsOn(page)); if (page.xs) btn('pin', 'pin', '', Store.settings.tecPin !== false); /* v2.40.3: fixar o enunciado (só com o rascunho aberto, onde ele age) */
    if (!A) for (const p of this.idle(q, page)) add(p);
    { /* v2.43.1: a aula trouxe só o enunciado */
      if (q.nx) { const x = B.length ? Math.max(...B.map((b) => b[1][1] + b[1][3])) + 14 : X.l, up = T.rep && T.rep[num] && !A ? 8 : 0, t = ['O texto não veio no PDF da aula', 'Sem o texto na aula', 'Sem o texto'].find((v) => x + this.mw(v, 10.5, 500) < xr - 6); if (t) add({ s: 't', l: 1, t, z: 10.5, wt: 500, c: 'sub', x, y: by - H / 2 - up, w: 10, h: H }); } }
    { const s = T.rep && T.rep[num]; if (s && !A) { const t = `Já feita em ${new Date(s.t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${s.ok ? (s.d ? 'certa com dúvida' : 'certa') : 'errada'}`, x = B.length ? Math.max(...B.map((b) => b[1][1] + b[1][3])) + 14 : X.l; if (x + this.mw(t, 10.5, 500) < xr - 6) add({ s: 't', l: 1, t, z: 10.5, wt: 500, c: s.ok ? 'sub' : 'no', x, y: by - H / 2 + (q.nx ? 8 : 0), w: 10, h: H }); } }
    /* resultado */
    let y = page.pdfH - 8;
    if (A) { const [t, col, sub] = this.volta(note, q, { ...A, n: num }); let x = X.l; add({ s: 't', l: 1, t, z: 12, wt: 700, c: col, x, y, w: 10, h: H }); x += this.mw(t, 12, 700) + 10; if (sub) { add({ s: 't', l: 1, t: sub, z: 11.5, wt: 500, x, y, w: 10, h: H }); x += this.mw(sub, 11.5, 500) + 10; }
      const lk = (a, i, t2, on) => { const w = t2 ? 20 + 15 + 6 + this.mw(t2, 11.5, 600) : H; add({ a, i, t: t2, x, y, w, h: H, c: a === 'redo' ? 'sub' : 'teal', b: on ? 'pale' : null }); x += w + 2; };
      if (q.cm) lk('cm', 'talk', 'Comentário', page.elements.some((e) => String(e.tqk) === String(num))); else if (!q.est && /^\d+$/.test(q.id)) { /* v2.77.2: o PDF do TEC não traz comentário; o botão abre a questão lá */ lk('tec', 'ext', 'Comentário no TEC'); } if (this.hasOld(note, q)) lk('old', 'hist', 'Como fiz antes'); lk('redo', 'loop', '');
      if (g) { const v = this.gNext(T, g, num), left = g.items.filter((n) => !T.ans[n]).length; if (v) { const t = ['Próximo item' + (left > 1 ? `, faltam ${left}` : ', falta 1'), 'Próximo item', v].find((q2) => X.r - this.mw(q2, 11.5, 600) - 45 > x + 6) || v, w = this.mw(t, 11.5, 600) + 45; add({ a: 'nxi', v, i: 'next', ir: 1, iz: 13, lw: 2.4, t, x: X.r - w, y, w, h: H, r: H / 2, c: '#ffffff', b: 'teal' }); } } /* v2.80.0: não pular os outros itens do enunciado */
      y += 38; }
    if (d) for (const p of this.chips(note, page, num).P) add({ ...p, y: p.y + y + 1 });
    /* rascunho do grupo: dividir */
    if (g && page.xs) { const r0 = page.pdfH + (page.xc || 0), sh = +((T.gsh || {})[q.gid]) || 0, t = sh ? 'Tirar a divisão' : 'Dividir', w = 26 + 15 + 6 + this.mw(t, 11.5, 600); add({ a: 'div', i: 'split', t, x: X.w - w - 10, y: r0 + 8, w, h: H, r: H / 2, b: 'btn', c: 'sub' }); if (sh) { add({ s: 'dv', x: 0, y: r0 + sh - 1, w: X.w, h: 2 }); add({ a: 'divh', s: 'dh', x: X.w / 2 - 28, y: r0 + sh - 17, w: 56, h: 34 }); } }
    return this.wrap(P, page, num);
  },
  /* o próximo item sem resposta do mesmo enunciado (depois deste; no fim, volta ao começo) */
  gNext(T, g, num) { const k = g.items.indexOf(num); return [...g.items.slice(k + 1), ...g.items.slice(0, Math.max(0, k))].find((n) => !T.ans[n]) || null; },
  /* troca de item sem perder o lugar: se as abas ficaram fora da tela (comentário fechado, enunciado comprido), elas voltam para o alto */
  async goItem(note, page, gid, v) {
    await Tec.gSwitch(note, gid, v); if (Editor.note !== note) return; const g = note.tec.gbx[gid], o = Editor.layout[note.pages.indexOf(page)], c = Editor.cam; if (!g || !o) return;
    const ty = o.y + (g.ty != null ? g.ty : g.box[2]), top = this.topBar() + 10, sy = (ty - c.y) * c.z; if (sy >= top - 6 && sy < Editor.H * 0.55) return; Editor.stopInertia && Editor.stopInertia(); c.y = ty - top / c.z; Editor.clampCam(); Editor.requestRender(); this.view(true); Editor.viewDebounced && Editor.viewDebounced();
  },
  wrap(tw, page, num) { for (const p of tw) for (const k of ['x', 'y', 'w', 'h']) p[k] = Math.round(p[k] * 10) / 10; return { id: uid(), type: 'text', text: '', size: 1, auto: true, w: 1, x: 0, y: 0, color: '#000', pbox: [0, 0, page.pdfW || page.w, page.h], tqs: num, act: 'card', tw }; },
  /* alto do caderno de erros */
  head(note, X, add) {
    const T = note.tec, B = note.bank, ns = Object.keys(T.q), n = ns.length, k = ns.filter((m) => T.ans[m]).length, left = n - k, big = String(left), w = this.mw(big, 50, 800), x = X.l + w + 16, min = Math.max(1, Math.round((left * Tec.errPace()) / 60000)), one = left === 1;
    add({ s: 't', l: 1, t: big, z: 50, wt: 800, c: 'teal', x: X.l, y: 54, w, h: 52 });
    add({ s: 't', l: 1, t: this.fit(!left ? 'Tudo refeito' : B.ass ? `para refazer: ${B.ass}` : B.st === 'everwrong' ? (one ? 'questão que você já errou' : 'questões que você já errou') : one ? 'questão para hoje' : 'questões para hoje', 19, 700, 330), z: 19, wt: 700, c: 'ink', x, y: 54, w: 10, h: 22 });
    add({ s: 't', l: 1, t: left ? `Uns ${min} ${min === 1 ? 'minuto' : 'minutos'} no seu ritmo` : 'Atualize amanhã, ou veja se há mais em Matérias', z: 11.5, wt: 500, x, y: 77, w: 10, h: 16 }); add({ s: 'pb', x, y: 100, w: 300, h: 4.5, f: n ? k / n : 0 });
    const t = this.fit(B.mats && B.mats.length ? B.mats.join(', ') : 'Todas as matérias', 11.5, 600, 150), bw = 41 + this.mw(t, 11.5, 600); add({ a: 'mats', i: 'books', t, x: X.r - bw, y: 57, w: bw, h: 35, b: 'pale', c: 'teal' });
  },
  same(a, b) { return !!a && !!b && a.x === b.x && a.y === b.y /* v2.48.1: cartão que andou junto com uma tabela volta ao lugar */ && a.pbox[0] === b.pbox[0] && a.pbox[1] === b.pbox[1] && a.pbox[3] === b.pbox[3] && String(a.tqs) === String(b.tqs) && JSON.stringify(a.tw) === JSON.stringify(b.tw); },

  /* ---------- toque ---------- */
  hit(page, x, y) { const c = page.elements.find((e) => e.tqs != null && e.tw); if (!c) return null; const p = c.tw.find((o) => o.a && x >= o.x - 3 && x <= o.x + o.w + 3 && y >= o.y - 2 && y <= o.y + o.h + 2); return p ? { p, num: String(c.tqs) } : null; },
  tap(note, page, x, y) {
    const h = this.hit(page, x, y); if (!h) return false; const { p, num } = h, T = note.tec, q = T.q[num]; if (p.a === 'mats') { this.open('m'); return true; } if (!q) return true;
    const a = p.a; try { navigator.vibrate && navigator.vibrate(6); } catch (_) {}
    if (a === 'pf') PFoco.explain(q); else if (a === 'more') this.more(note, page, num, p); else if (a === 'tab') { if (p.v !== num) Tec.gSwitch(note, String(q.gid), p.v); } else if (a === 'nxi') this.goItem(note, page, String(q.gid), p.v);
    else if (a === 'sp') Tec.spToggle(note, page); else if (a === 'dbt') Tec.doubt(note, page, num); else if (a === 'find') { if (Tec.termsOn(page)) Editor.flashRects(null); else Tec.findTerms(note, page, num); }
    else if (a === 'cm') Estr.toggleCm(note, num); else if (a === 'tec') window.open(Tec.url(q.id), '_blank'); else if (a === 'old') Tec.oldInk(note, num); else if (a === 'redo') this.redo(note, page, num);
    else if (a === 'pin') this.setPin(Store.settings.tecPin === false);
    else if (a === 'why') { Tec.setWhy(note, num, this.why(note, page, num) === p.v ? null : p.v); Tec.cardSync(note, page); }
    else if (a === 'whyo') askText('Por que a dúvida?', '', 'Só para esta questão').then((t) => { if (!t || Editor.note !== note) return; Tec.setWhy(note, num, t); Tec.cardSync(note, page); });
    else if (a === 'div') { const G = T.gsh || (T.gsh = {}), k = String(q.gid), old = G[k]; if (old) { delete G[k]; Today.snack('Divisão tirada', () => { G[k] = old; if (Editor.note === note) Tec.rollSet(note, page, 0, page.xs || 0); }); } else { G[k] = Math.round(Math.min(160, (page.xs || 320) / 2)); hint('tecdiv', 'O que você escrever em cima da linha aparece em todos os itens. Arraste a alça para mudar o lugar.'); } Tec.rollSet(note, page, 0, page.xs || 0); }
    return true;
  },
  redo(note, page, num) { const at = Editor.undoStack.length; Tec.clear(note, page, num, true); Today.snack(`Questão ${num} limpa para refazer`, () => { if (Editor.note === note && Editor.undoStack.length === at + 1) Editor.undo(); }); this.view(true); },
  /* retângulo da página → tela */
  rect(page, x, y, w, h) { const i = Editor.note ? Editor.note.pages.indexOf(page) : -1, o = Editor.layout && Editor.layout[i]; if (!o) return null; const st = Editor.stage.getBoundingClientRect(), a = Editor.toScreen(x + o.x, y + o.y), z = Editor.cam.z; return { x: st.left + a.x, y: st.top + a.y, w: w * z, h: h * z }; },
  anchor(page, p) { let n = document.getElementById('tqAnc'); if (!n) { n = el('div', { id: 'tqAnc' }); document.body.append(n); } const r = this.rect(page, p.x, p.y, p.w, p.h); if (r) Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); return n; },
  /* v2.40.3: fixar/soltar o enunciado (vale para todas as questões); o alfinete dos cartões com rascunho aberto acompanha */
  setPin(v, quiet) {
    const note = Editor.note, S = Store.settings; S.tecPin = v; Store.saveSettings(); if (note && this.on(note.tec)) Tec.rollSync(note); this.view(true); Editor.requestRender();
    if (!quiet) Today.snack(v ? 'Enunciado fixado no alto quando você descer no rascunho' : 'Enunciado solto', () => this.setPin(!v, true));
  },
  hasOld(note, q) { return !!(note.bank && Tec._oink && Tec._oink.has(q.id)); },
  more(note, page, num, p) {
    const q = note.tec.q[num];
    menu(this.anchor(page, p), [
      this.hasOld(note, q) ? { label: 'Como fiz antes', icon: 'oldInk', run: () => Tec.oldInk(note, num) } : null,
      q.est ? null : { label: `Abrir no TEC, questão ${q.id}`, icon: 'external', run: () => window.open(Tec.url(q.id), '_blank') },
      { label: 'Remover, foi anulada', icon: 'trash', run: () => Tec.dropQ(note, num) },
    ].filter(Boolean));
  },

  /* ---------- segurar = com dúvida; efeito da resposta; arrastar a divisão ---------- */
  btnAt(cx, cy) {
    const note = Editor.note; if (!note || Editor.readOnly || !this.on(note.tec)) return null; const st = Editor.stage.getBoundingClientRect(), w = Editor.toWorld(cx - st.left, cy - st.top), L = Editor.layout || [];
    const i = L.findIndex((o, k) => note.pages[k] && w.y >= o.y && w.y < o.y + note.pages[k].h && w.x >= o.x && w.x <= o.x + note.pages[k].w); if (i < 0) return null; const page = note.pages[i], x = w.x - L[i].x, y = w.y - L[i].y; if (!this.ok(note, page)) return null;
    const h = this.hit(page, x, y); if (h) return h.p.a === 'divh' ? { note, page, div: h.num } : { ui: 1 }; const num = this.numAt(note, page), q = num && note.tec.q[num]; if (!q || note.tec.ans[num] || page.elements.some((e) => e.tqh != null)) return null;
    for (const [v, r] of this.btns(q)) if (x >= r[1] && x <= r[1] + r[3] && y >= r[2] && y <= r[2] + r[4]) return { note, page, num, v, r }; return null;
  },
  down(e) {
    this.onUi = false; if (!Editor.note || !Editor.note.tec || (e.pointerType === 'mouse' && e.button)) return; if (this._h) { this.holdEnd(); if (e.pointerType === 'touch') return; } const b = this.btnAt(e.clientX, e.clientY); this.onUi = !!b; if (!b || b.ui) return;
    if (b.div) { e.stopImmediatePropagation(); e.preventDefault(); return this.dragDiv(b, e); }
    const id = e.pointerId, r = this.rect(b.page, b.r[1], b.r[2], b.r[3], b.r[4]); if (!r) return; /* v2.79.1: nada aparece nos primeiros HOLD0 ms (toque comum); depois o amarelo enche até HOLD */
    const h = (this._h = { id, b, touch: e.pointerType === 'touch', t0: performance.now(), x: e.clientX, y: e.clientY }); h.s = setTimeout(() => { const n = (h.n = el('div', { class: 'tq-hold' }, el('i', { style: { animationDuration: this.HOLD - this.HOLD0 + 'ms' } }))); Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); document.body.append(n); }, this.HOLD0); if (e.pointerType === 'touch') setTimeout(() => { if (this._h === h && Editor.gesture) clearTimeout(Editor.gesture.holdT); }, 0); /* o dedo parado aqui não seleciona a palavra */
    h.t = setTimeout(() => { this.holdEnd(); if (Editor.note !== b.note || b.note.tec.ans[b.num]) return; if (e.pointerType === 'touch') { const g = Editor.gesture; if (!g || g.moved || g.max > 1) return; clearTimeout(g.holdT); Editor.gesture = null; } else Editor.cancelAction();
      if (!b.note.tec.d[b.num]) { b.note.tec.d[b.num] = 1; Tec.recAdd(b.page, Tec.dMark(b.note, b.num)); } Tec.answer(b.note, b.page, b.num, b.v); try { navigator.vibrate && navigator.vibrate(24); } catch (_) {} }, this.HOLD);
  },
  HOLD0: 320, HOLD: 750,
  holdEnd() { const h = this._h; if (!h) return; this._h = null; clearTimeout(h.t); clearTimeout(h.s); if (h.n) h.n.remove(); },
  /* v2.79.1: soltou antes de completar = toque comum. O editor só aceita toque do dedo até 350 ms; daí até HOLD o botão não respondia nada */
  holdUp() {
    const h = this._h, g = Editor.gesture; this.holdEnd(); if (!h || !h.touch || performance.now() - h.t0 < 300 || !g || g.moved || g.max > 1) return; const { note, page, num, v } = h.b;
    setTimeout(() => { if (Editor.note === note && !note.tec.ans[num] && this.numAt(note, page) === num) Tec.answer(note, page, num, v); }, 0);
  },
  fx(note, page, num, v, ok) {
    const b = this.btns(note.tec.q[num]).find((x) => x[0] === v), r = b && this.rect(page, b[1][1], b[1][2], b[1][3], b[1][4]); if (!r || Today.calm() || this.P) return; /* respondida pelo enunciado preso: o próprio botão de lá muda */
    const n = el('div', { class: 'tq-fx ' + (ok === false ? 'no' : 'ok') }); Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', fontSize: 14.2 * Editor.cam.z + 'px' }); if (ok === false) n.append(iconEl('x'), b[2]); document.body.append(n); setTimeout(() => n.remove(), 460);
  },
  dragDiv({ note, page, div }, e0) {
    const T = note.tec, gid = String(T.q[div].gid), r0 = page.pdfH + (page.xc || 0), id = e0.pointerId, y0 = e0.clientY, s0 = T.gsh[gid]; let s = s0; const n = el('div', { class: 'tq-divl' }), put = () => { const r = this.rect(page, 0, r0 + s, page.pdfW || page.w, 0); if (r) Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px' }); }; put(); document.body.append(n);
    const mv = (e) => { if (e.pointerId !== id) return; e.stopImmediatePropagation(); s = Math.round(clamp(s0 + (e.clientY - y0) / Editor.cam.z, 40, (page.xs || 300) - 50)); put(); }, up = (e) => { if (e.pointerId !== id) return; e.stopImmediatePropagation(); for (const [k, f] of L) window.removeEventListener(k, f, true); n.remove(); if (Editor.note === note && s !== s0) { T.gsh[gid] = s; Tec.rollSet(note, page, 0, page.xs || 0); } };
    const L = [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]; for (const [k, f] of L) window.addEventListener(k, f, true);
  },

  /* ---------- pílula "2 de 60" ---------- */
  nums(T) { return Object.keys(T.q).sort((a, b) => a - b); },
  st(T, n) { const A = T.ans[n]; return A ? (A.ok === false ? 'no' : A.ok == null ? 'nil' : A.d ? 'dv' : 'ok') : T.d[n] ? 'dv0' : ''; },
  mount(note) {
    for (const id of ['tqHud', 'tqPin']) { const n = document.getElementById(id); if (n) n.remove(); } this.holdEnd(); this.H = this.P = null; this._cur = null; this._at = null;
    if (!note || !this.on(note.tec) || !Object.keys(note.tec.q).length) return; const b = (ic, t, d) => el('button', { class: 'tqh-b', title: t, 'aria-label': t, onclick: () => this.step(d) }, iconEl(ic));
    const tx = el('b'), sg = el('span', { class: 'tqh-s' }), mid = el('button', { class: 'tqh-m', 'aria-label': 'Questões do caderno', onclick: () => this.open() }, tx, sg), n = el('div', { id: 'tqHud', class: 'chrome tq-hud' }, b('chevLeft', 'Questão anterior', -1), mid, b('chevRight', 'Próxima questão', 1));
    for (const ev of ['pointerdown', 'wheel']) n.addEventListener(ev, (e) => e.stopPropagation()); $('#editor').append(n); this.H = { n, tx, sg, note }; this.view(true);
  },
  /* página da questão que está na tela (a que passa pelos 40% do alto) */
  curPage() {
    const n = Editor.note, L = Editor.layout; if (!n || !L || !L.length) return -1; const c = Editor.cam; if (this._at && Math.abs(this._at.y - c.y) * c.z < 3 && n.pages[this._at.i]) return this._at.i;
    const y = c.y + (Editor.H * 0.4) / c.z; let r = 0; for (let i = 0; i < L.length; i++) { if (L[i].y <= y) r = i; else break; } return r;
  },
  view(now) {
    if (!this.H) return; if (!now && performance.now() - (this._vt || 0) < 110) { if (!this._vo) this._vo = setTimeout(() => { this._vo = 0; this.view(true); }, 120); return; } this._vt = performance.now();
    const note = this.H.note, T = note.tec; if (Editor.note !== note) return; const i = this.curPage(), page = note.pages[i]; if (page && this.ok(note, page)) this._cur = this.numAt(note, page) || this._cur; const L = this.nums(T), cur = this._cur && T.q[this._cur] ? this._cur : L[0], k = Math.max(0, L.indexOf(cur));
    const lab = `${k + 1} de ${L.length}`; if (this.H.tx.textContent !== lab) this.H.tx.textContent = lab;
    const G = Math.min(24, L.length), S = Array.from({ length: G }, (_, g) => { const a = Math.floor((g * L.length) / G), z = Math.floor(((g + 1) * L.length) / G), m = L.slice(a, z).map((n) => this.st(T, n)), cls = m.length === 1 ? m[0] : m.includes('no') ? 'no' : m.some((x) => x === 'dv' || x === 'dv0') ? 'dv' : m.every((x) => x === 'ok') ? 'ok' : m.includes('ok') ? 'pt' : ''; return cls + (k >= a && k < z ? ' on' : ''); }), sig = S.join('|');
    if (sig !== this.H.sig) { this.H.sig = sig; this.H.sg.innerHTML = S.map((c) => `<i class="${c}"></i>`).join(''); } this.place(); this.pinView(page, cur);
  },
  /* não fica em cima da barra de espessuras */
  place() {
    const h = document.getElementById('hbar'), n = this.H.n, now = performance.now(); if (this._pt && now - this._pt < 400) return; this._pt = now; const w = n.offsetWidth; if (!w) return; let bt = 14; const st = Editor.stage.getBoundingClientRect();
    for (const x of [h, document.getElementById('rail'), document.getElementById('subrail')]) { if (!x || !x.children.length) continue; const r = x.getBoundingClientRect(); if (!r.width || r.bottom < st.bottom - 130 || r.top < st.top + st.height * 0.5) continue; if (r.right > st.right - w - 20) bt = Math.max(bt, Math.round(st.bottom - r.top + 10)); }
    if (this._bt !== bt || !n.style.bottom) { this._bt = bt; n.style.bottom = `calc(${bt}px + var(--sab,0px))`; }
  },
  step(d) { const T = this.H.note.tec, L = this.nums(T), k = L.indexOf(this._cur || L[0]) + d; if (k < 0 || k >= L.length) return; this.go(L[k]); },
  /* vai até a questão, com a folha deslizando se for perto */
  async go(num) {
    const note = Editor.note, T = note && note.tec, q = T && T.q[num]; if (!q) return; Editor.stopInertia && Editor.stopInertia(); if (q.gid) { if (Tec.gCur(T, String(q.gid)) !== num) await Tec.gSwitch(note, String(q.gid), num); }
    if (Editor.note !== note) return; const r = q.top || q.nr, i = note.pages.findIndex((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === r[0]), o = Editor.layout[i]; if (!o) return; const c = Editor.cam, a = c.y; c.y = o.y + (r[1] || 0) - 58 / c.z; Editor.clampCam(); const b = c.y; this._cur = num; this._at = { i, y: b };
    const t0 = performance.now(), D = 260, tk = (this._go = {}); if (!Today.calm() && Math.abs(b - a) * c.z < Editor.H * 2.2 && Math.abs(b - a) > 1) { c.y = a; const f = (t) => { if (this._go !== tk || Editor.note !== note || Editor.action || Editor.gesture) return; const u = Math.min(1, Math.max(0, (t - t0) / D)); c.y = a + (b - a) * (1 - Math.pow(1 - u, 3)); Editor.requestRender(); if (u < 1) requestAnimationFrame(f); else { this.view(true); Editor.viewDebounced && Editor.viewDebounced(); } }; requestAnimationFrame(f); } else Editor.requestRender();
    this.view(true); Editor.viewDebounced && Editor.viewDebounced();
  },

  /* ---------- enunciado preso no alto enquanto escreve no rascunho ---------- */
  pinView(page, num) {
    const note = Editor.note, T = note.tec, q = page && T.q[num], z = Editor.cam.z, o = q && Editor.layout[note.pages.indexOf(page)]; let on = !!(q && page.xs && q.st && Store.settings.tecPin !== false && !Pane.cur && !Editor.crop && this.numAt(note, page) === num);
    if (on) { const top = this.topBar(), g = q.gid && T.gbx[q.gid], it = g && g.it && (g.it[g.items.indexOf(num)] || g.it[0]), end = it ? it[1] : q.st[1], ye = (o.y + end - Editor.cam.y) * z, yb = (o.y + page.h - Editor.cam.y) * z; on = (o.y + q.st[0] - Editor.cam.y) * z < top && ye < top + 104 && yb > Editor.H * 0.42; } /* o que sobrou do enunciado cabe debaixo do próprio cartão */
    if (!on) { if (this.P && this.P.n.parentNode && !this.P.out) { const n = this.P.n; this.P = null; n.classList.add('out'); setTimeout(() => n.remove(), 180); } return; }
    const A = T.ans[num], key = `${page.id}|${num}|${page.pdf.alt ?? ''}|${A ? A.a + A.ok + A.d : ''}|${Math.round(this.pinBox().w)}`; if (this.P && this.P.key === key) { this.pinPlace(); return; } this.pinMake(note, page, num, key);
  },
  topBar() { const e = $('#editor'); if (e.classList.contains('immersive')) return 12; const t = $('.ch-topleft'), r = t && t.getBoundingClientRect(), st = Editor.stage.getBoundingClientRect(); return r && r.height ? r.bottom - st.top + 8 : 12; },
  pinBox() { const st = Editor.stage.getBoundingClientRect(); let a = 12, b = st.width - 12; for (const id of ['rail', 'subrail']) { const n = document.getElementById(id), r = n && n.children.length ? n.getBoundingClientRect() : null; if (!r || !r.width || r.height < r.width || getComputedStyle(n).opacity === '0') continue; if (r.left + r.width / 2 < st.left + st.width / 2) a = Math.max(a, r.right - st.left + 10); else b = Math.min(b, r.left - st.left - 10); } const w = Math.min(1040, b - a); return { l: a + (b - a - w) / 2, w }; },
  pinPlace() { const P = this.P, b = this.pinBox(), t = this.topBar(); if (!P) return; const k = [b.l, t].map(Math.round).join(); if (P.k === k) return; P.k = k; P.n.style.left = b.l + 'px'; P.n.style.top = t + 'px'; },
  async pinMake(note, page, num, key) {
    const T = note.tec, q = T.q[num], S = Store.settings, A = T.ans[num], was = this.P, b = this.pinBox(), bs = this.btns(q), g = q.gid && T.gbx[q.gid], it = g && g.it && (g.it[g.items.indexOf(num)] || g.it[0]);
    const cv = el('canvas'), sc = el('div', { class: 'tqp-sc' }, cv), P = { key, page, num, full: was && was.num === num ? was.full : false }, old = was && was.n; let bmp = null; this.P = P;
    const pick = (v) => el('button', { class: 'tqp-a' + (A ? (A.a === v[0] ? (A.ok === false ? ' no' : ' ok') : A.ok === false && T.gab[num] === v[0] ? ' gd' : ' dim') : ''), disabled: !!A, onclick: () => Tec.answer(note, page, num, v[0]) }, v[2]);
    const fold = el('button', { class: 'tqp-b', title: 'Mostrar tudo', 'aria-label': 'Mostrar tudo', onclick: () => { P.full = !P.full; size(true); } }, iconEl('chevDown')), un = el('button', { class: 'tqp-b x', title: 'Soltar o enunciado', 'aria-label': 'Soltar o enunciado', onclick: () => this.setPin(false) }, iconEl('x')), gr = el('div', { class: 'tqp-g' }, el('i'));
    const side = el('div', { class: 'tqp-s' }, bs.length === 2 ? [el('div', {}, pick(bs[0]), un), el('div', {}, pick(bs[1]), fold)] : [el('div', {}, fold, un)]);
    const n = (P.n = el('div', { id: 'tqPin', class: old ? '' : 'in' }, el('span', { class: 'tqp-n' }, num), sc, side, gr)); n.style.width = b.w + 'px'; for (const ev of ['pointerdown', 'wheel', 'touchstart']) n.addEventListener(ev, (e) => e.stopPropagation());
    if (old) old.remove(); $('#editor').append(n); this.pinPlace();
    const size = (an) => { const full = sc.scrollHeight, max = Editor.H * 0.6, h = P.full ? Math.min(full, max) : Math.min(full, clamp(+S.tecPinH || 92, 56, max)); sc.style.transition = an ? 'height .22s cubic-bezier(.2,.8,.2,1)' : 'none'; sc.style.height = h + 'px'; n.classList.toggle('all', h >= full - 2); n.classList.toggle('up', P.full); fold.style.visibility = full <= (+S.tecPinH || 92) + 2 ? 'hidden' : ''; };
    gr.addEventListener('pointerdown', (e) => { e.preventDefault(); const y0 = e.clientY, h0 = sc.offsetHeight; try { gr.setPointerCapture(e.pointerId); } catch (_) {} sc.style.transition = 'none'; const mv = (v) => { sc.style.height = clamp(h0 + v.clientY - y0, 48, Math.min(sc.scrollHeight, Editor.H * 0.6)) + 'px'; }, up = () => { gr.removeEventListener('pointermove', mv); P.full = false; S.tecPinH = sc.offsetHeight; Store.saveSettings(); size(); }; gr.addEventListener('pointermove', mv); gr.addEventListener('pointerup', up, { once: true }); gr.addEventListener('pointercancel', up, { once: true }); });
    /* recorte do próprio PDF: enunciado comum + item da vez */
    const seg = [[q.st[0], q.st[1]], ...(it ? [[it[0], it[1]]] : [])], x0 = (T.mx || 30) - 3, W = (T.cw || page.w - 2 * x0) + 6, cw = Math.max(200, sc.clientWidth), s = Math.min(1.25, cw / W), d = Math.min(2.5, devicePixelRatio || 1), tot = seg.reduce((a, r) => a + r[1] - r[0], 0); cv.style.width = W * s + 'px'; cv.style.height = tot * s + 'px'; size();
    try { bmp = await PdfCache.render(pdfRef(page), PdfCache.bucket(s * d)); } catch (e) { logError(e, 'enunciado preso'); } if (!bmp || !n.isConnected) return; const f = bmp.width / (page.pdfW || page.w); cv.width = Math.round(W * s * d); cv.height = Math.round(tot * s * d); const c = cv.getContext('2d'); let y = 0; for (const [a, z] of seg) { c.drawImage(bmp, x0 * f, a * f, W * f, (z - a) * f, 0, y * s * d, W * s * d, (z - a) * s * d); y += z - a; }
  },

  /* ---------- rascunho cresce sozinho ---------- */
  grow() {
    const note = Editor.note; if (!note || !this.on(note.tec)) return; clearTimeout(this._gt); this._gt = setTimeout(() => { if (Editor.note !== note || !Editor.undoStack.length) return; if (Editor.action) return this.grow(); const op = Editor.undoStack[Editor.undoStack.length - 1], c = op.changes.find((x) => x.k === 'add' && x.el && !Tec.isTag(x.el)), page = c && note.pages.find((p) => p.id === c.p); if (!page || !page.xs || !this.ok(note, page)) return;
      const b = elBBox(c.el); if (b && b.y + b.h > page.h - 90) Tec.rollSet(note, page, 0, page.xs + 260); }, 350);
  },

  /* ---------- painel: Questões, Resumo, Montar / Matérias ---------- */
  open(tab) {
    const note = Editor.note; if (!note || !note.tec) return; Editor.commitText(); Tec.reconcile(note); this.note = note; const has = Object.keys(note.tec.q).length; this.tab = !has ? 'm' : tab || 'q'; this.flt = 'all'; this.M = null; this.box = Pane.open('r', 'Questões do caderno', { onClose: () => { this.box = null; setTimeout(() => this.view(true), 0); } }); this.box.classList.add('tq-pn'); this.render();
  },
  render() {
    const s = this.box, n = this.note; if (!s || !s.isConnected) return; const has = Object.keys(n.tec.q).length, bank = !!n.bank; s.innerHTML = '';
    const tabs = (has ? [['q', 'Questões'], ['r', 'Resumo'], ['m', bank ? 'Matérias' : 'Montar']] : [['m', 'Montar']]).map(([k, t]) => el('button', { class: 'np-tab', 'aria-current': this.tab === k ? 'page' : 'false', onclick: () => { if (this.tab !== k) { this.tab = k; this.render(); } } }, t));
    const body = el('div', { class: 'tq-body np-sc' }), foot = el('div', { class: 'tq-foot' }); s.append(el('div', { class: 'np-top' }, ...tabs, el('span', { class: 'td-sp' }), Pane.btn('x', 'Fechar', () => Pane.close())), body, foot);
    if (this.tab === 'q') this.tabQ(body, foot); else if (this.tab === 'r') this.tabR(body, foot); else if (bank) this.tabB(body, foot); else this.tabM(body, foot);
  },
  seg(L, cur, fn) { return el('div', { class: 'np-seg' }, ...L.map(([k, t]) => el('button', { 'aria-pressed': String(cur === k), onclick: () => fn(k) }, t))); },
  hid(k) { const T = this.note.tec, R = (T.rep || {})[k]; return R && R.ok && !R.d && !(T.shown && T.shown[k]) && Store.settings.tecHideOk !== false; },
  tabQ(b, f) {
    const T = this.note.tec, L = this.nums(T), F = { all: () => true, new: (n) => !T.ans[n], no: (n) => T.ans[n] && T.ans[n].ok === false, dv: (n) => T.d[n] || (T.ans[n] && T.ans[n].d) }, C = { ok: 'check', no: 'x', dv: 'ask', dv0: 'ask' }, V = L.filter(F[this.flt]);
    b.append(this.seg([['all', 'Todas'], ['new', 'Não feitas'], ['no', 'Erradas'], ['dv', 'Com dúvida']], this.flt, (k) => { this.flt = k; this.render(); }));
    { const k = Tec.fstLeft(T).length; if (k) b.append(el('p', { class: 'np-p' }, `Na frente: ${T.fst.name}, ${k === 1 ? 'falta 1' : `faltam ${k}`}.`)); } /* v2.76.0 */
    b.append(V.length ? el('div', { class: 'tq-grid' }, ...V.map((n) => { const st = this.st(T, n); return el('button', { class: `tq-q ${st}${n === this._cur ? ' cur' : ''}`, 'aria-label': 'Questão ' + n, onclick: () => { Pane.close(); this.go(n); } }, n, C[st] ? iconEl(C[st]) : null); })) : el('p', { class: 'np-p' }, this.flt === 'new' ? 'Você já respondeu todas.' : this.flt === 'no' ? 'Nenhuma errada até aqui.' : 'Nenhuma com dúvida.'));
    const k0 = L.indexOf(this._cur), nx = [...L.slice(k0 < 0 ? 0 : k0), ...L].find((n) => !T.ans[n] && !this.hid(n)); if (nx) f.append(el('button', { class: 'np-go td-p tq-soft', onclick: () => { Pane.close(); this.go(nx); } }, `Ir para a ${nx}, a próxima sem resposta`));
  },
  tabR(b, f) {
    const n = this.note, T = n.tec, L = this.nums(T), A = L.filter((k) => T.ans[k]), ok = A.filter((k) => T.ans[k].ok === true).length, no = A.filter((k) => T.ans[k].ok === false).length, dv = A.filter((k) => T.ans[k].d).length, S = Store.settings, tot = ok + no, by = new Map();
    for (const k of A) { if (T.ans[k].ok == null) continue; const a = T.q[k].ass || T.q[k].mat || 'Sem assunto', o = by.get(a) || { ok: 0, n: 0 }; o.n++; if (T.ans[k].ok) o.ok++; by.set(a, o); }
    b.append(el('div', { class: 'tq-big' }, el('b', {}, tot ? Math.round((ok / tot) * 100) + '%' : '0'), el('div', {}, el('strong', {}, tot ? 'de acertos' : 'respondidas'), el('span', {}, `${A.length} de ${L.length} feitas`))),
      el('p', { class: 'np-p' }, tot ? [`${ok} ${ok === 1 ? 'certa' : 'certas'}`, `${no} ${no === 1 ? 'errada' : 'erradas'}`, dv ? `${dv} com dúvida` : ''].filter(Boolean).join(', ') : 'Toque em Certo ou Errado para responder. Segurar o botão responde com dúvida.'));
    const rows = [...by.entries()].sort((x, y) => x[1].ok / x[1].n - y[1].ok / y[1].n || y[1].n - x[1].n); if (rows.length) b.append(el('h3', { class: 'tq-h' }, 'Por assunto'), ...rows.map(([a, o]) => el('div', { class: 'tq-as' }, el('span', {}, a), el('em', {}, `${o.ok} de ${o.n}`), el('i', {}, el('i', { style: { width: (o.ok / o.n) * 100 + '%' } })))));
    if (!n.bank) { const rep = Object.keys(T.rep || {}).length; b.append(this.sw('Esconder as que já acertei', rep ? `${rep} ${rep === 1 ? 'desta já apareceu' : 'destas já apareceram'} em outro caderno` : 'Quando elas vierem de outro caderno', () => S.tecHideOk !== false, (v) => { S.tecHideOk = v; Store.saveSettings(); })); }
    if (n.pages.some((p) => p.elements.some((e) => e.tqh))) f.append(el('button', { class: 'np-go td-p tq-soft', onclick: () => { Tec.showHidden(n); Pane.close(); } }, 'Mostrar as escondidas'));
  },
  sw(t, sub, get, set) { return el('div', { class: 'tq-sw' }, el('div', {}, el('b', {}, t), sub ? el('small', {}, sub) : null), Conf.sw(t, get, set)); },
  opt(on, t, k, fn) { return el('button', { class: 'tq-opt' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick: fn }, el('span', {}, t), k != null ? el('em', {}, String(k)) : null); },
  tabM(b, f) {
    const n = this.note, T = n.tec, has = Object.keys(T.q).length, pf = typeof PFoco !== 'undefined' && PFoco.on(), built = !!T.built, M = this.M || (this.M = { f: built ? 'keep' : 'new', ord: Tec.ordOf(T), grp: Tec.grpOf(T), foc: false, fst: !!T.fst });
    if (has) {
      const Q = Object.values(T.q).filter((q) => !(M.foc && PFoco.of(q).off)), seen = Tec.seen(), nN = Q.filter((q) => !seen.get(q.id)).length, nW = Q.filter((q) => { const s = seen.get(q.id); return s && (!s.ok || s.d); }).length, off = pf ? Object.values(T.q).filter((q) => PFoco.of(q).off).length : 0, set = (k, v) => { M[k] = v; this.render(); }, num = { keep: Q.length, new: nN, newwrong: nN + nW, all: Q.length }[M.f];
      const O = (k, t, c) => this.opt(M.f === k, t, c, () => set('f', k)); b.append(el('div', { class: 'tq-opts' }, built ? O('keep', 'As de agora, com as respostas', Q.length) : null, O('new', 'As que não fiz', nN), O('newwrong', 'Não fiz e errei', nN + nW), O('all', 'Todas de novo', Q.length)));
      if (M.f === 'newwrong' || M.f === 'all') b.append(el('p', { class: 'np-p' }, 'As que você já respondeu voltam limpas. O histórico continua.'));
      b.append(el('h3', { class: 'tq-h' }, 'Ordem'), this.seg([['mix', 'Misturada'], ['seq', 'Do TEC'], ...(pf ? [['prio', 'Importantes antes']] : [])], M.ord, (k) => set('ord', k)));
      if (pf && off) b.append(this.sw('Só o que cai na prova', `Tira ${off} fora do foco da PF`, () => M.foc, (v) => set('foc', v))); if (built) b.append(this.sw('Juntar enunciados iguais', 'Um enunciado, vários itens', () => M.grp, (v) => set('grp', v)));
      if (T.fst) b.append(this.sw('Aula na frente', T.fst.name, () => M.fst, (v) => set('fst', v))); /* v2.76.0 */
      const same = M.f === 'keep' && M.ord === Tec.ordOf(T) && M.grp === Tec.grpOf(T) && !(M.foc && off) && M.fst === !!T.fst, go = el('button', { class: 'np-go td-p', disabled: !num || same, onclick: () => { Pane.close(true); this.mountQ(n, { ...M }); } }, M.f === 'keep' ? 'Aplicar' : `Montar com ${num} ${num === 1 ? 'questão' : 'questões'}`); f.append(go);
    } else b.append(el('p', { class: 'np-p' }, 'Este caderno ainda está vazio. Junte as questões de um PDF do TEC ou da lista do fim das aulas.'));
    const run = (fn) => () => { Pane.close(true); setTimeout(fn, 0); }; if (built) b.append(el('div', { class: 'np-links tq-links' }, el('button', { class: 'td-p', onclick: run(() => Tec.addFlow(n)) }, iconEl('filePlus'), 'Adicionar do TEC'), typeof Estr !== 'undefined' ? el('button', { class: 'td-p', onclick: run(() => Estr.pick(n)) }, iconEl('importQ'), 'Trazer das aulas') : null));
  },
  /* monta de novo: "as de agora" guarda números, respostas e escrita; os outros filtros refazem pelos PDFs */
  async mountQ(note, M) {
    const T = note.tec; if (Tec._mounting) return; const ids = Object.values(T.q).filter((q) => !(M.foc && PFoco.of(q).off)).map((q) => q.id), same = M.ord === Tec.ordOf(T);
    if (M.f === 'keep') { const g = M.grp !== Tec.grpOf(T); let keep = null; if (same && !g && M.fst === !!T.fst) { keep = {}; Tec.reconcile(note); this.nums(T).filter((n) => ids.includes(T.q[n].id)).forEach((n, i) => { keep[T.q[n].id] = i + 1; }); } return Tec._reorder(note, M.ord, false, null, false, { group: M.grp, only: new Set(ids), keep, ...(M.fst ? {} : { first: null }), msg: 'Montando o caderno…', done: (R) => `${R.n} questões no caderno` }); }
    const srcs = T.srcs || [{ name: note.title, blobId: T.blob }], keep = {}; if (T.built) for (const [n, q] of Object.entries(T.q)) keep[q.id] = +n; Tec._mounting = true; Tec._H = Progress.open('Montando o caderno', { mini: true, unit: 'passos', phase: 'Lendo as questões' });
    try { const r = await Tec.remount(note, srcs, { filter: M.f, first: M.fst ? T.fst : null, focus: M.foc, group: M.grp, order: M.ord, keep: M.f === 'all' || !T.built || !same || M.ord === 'prio' ? null : keep, skip: note.tecDrop && note.tecDrop.length ? new Set(note.tecDrop) : null }); if (r.empty) { Tec._H.close(); toast('Nenhuma questão nesse filtro', 3000); } else Tec._H.ok(`${r.R.n} questões no caderno`); }
    catch (e) { logError(e, 'reorganizar caderno'); Tec._H.fail('Não deu para montar: ' + e.message); } finally { Tec._mounting = false; Tec._H = null; }
  },
  tabB(b, f) {
    const n = this.note, B = n.bank, all = B.all || {}, L = Object.keys(all).sort((x, y) => x.localeCompare(y)), M = this.M || (this.M = { st: B.st === 'everwrong' ? 'everwrong' : 'redo', sel: new Set(B.mats || []) }), tg = (k) => { if (k == null) M.sel.clear(); else if (!M.sel.delete(k)) M.sel.add(k); this.render(); }, q = Tec.errQuota();
    b.append(this.seg([['redo', 'Para hoje'], ['everwrong', 'Todas que já errei']], M.st, (k) => { M.st = k; this.render(); }), el('div', { class: 'tq-opts' }, this.opt(!M.sel.size, 'Todas as matérias', L.reduce((s, k) => s + all[k], 0), () => tg(null)), ...L.map((k) => this.opt(M.sel.has(k), k, all[k], () => tg(k)))),
      el('p', { class: 'np-p' }, M.st === 'redo' ? `Cabem ${q} no tempo de hoje (${Tec.errMin()} min). O resto fica para os próximos dias, as mais antigas primeiro.` : 'Vêm todas de uma vez, sem olhar o tempo do dia.'), el('p', { class: 'np-p' }, 'Errou, volta em 3 dias. Acertou com dúvida, em 7. Acertou sem dúvida, sai.'));
    f.append(el('button', { class: 'np-go td-p', onclick: () => { Pane.close(true); Tec.bankMount(n, [...M.sel], M.st); } }, B.st === M.st && [...M.sel].join() === (B.mats || []).join() && !B.ass ? 'Atualizar o caderno' : 'Montar'));
  },
  init() {
    Object.assign(ICONS, { ask: `<path d="${this.I.ask}"/>`, pin: `<path d="${this.I.pin}"/>`, oldInk: `<path d="${this.I.hist}"/>` });
    { const f = Editor.updateHud; Editor.updateHud = function (...a) { const r = f.apply(this, a); TecUI.view(); return r; }; } { const f = Editor.endAction; Editor.endAction = function (...a) { const r = f.apply(this, a); TecUI.grow(); return r; }; }
    const st = document.getElementById('stage'); st.addEventListener('pointerdown', (e) => this.down(e), true); const end = (e) => { const h = this._h; if (h && h.id === e.pointerId) { if (e.type === 'pointerup') this.holdUp(); else this.holdEnd(); } }; window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true); window.addEventListener('pointermove', (e) => { const h = this._h; if (h && h.id === e.pointerId && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 9) this.holdEnd(); }, true);
    window.addEventListener('resize', () => { this._pt = 0; this.view(); });
  },
};
TecUI.init();
