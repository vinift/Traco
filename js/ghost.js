'use strict';
/* ===== v2.49: a palavra apagadinha na folha (carregado depois do lm.js, estende o Spell) =====
   Pedido de 25/12/2026: "voltar com aquela forma de completar a palavra com opacidade baixa e clicar em cima, com a caneta ou dedo". Existiu da v2.15 à
   v2.22 e saiu porque errava muito; agora quem escolhe é o modelo de português. S.sugIn: 'ambos' (padrão) | 'barra' | 'folha'; ajustes em S.gh (GH = padrões).
   • É só um desenho por cima da folha (Editor.draw → Spell.draw → ghDraw): não entra na nota, no PDF nem no backup até ser tocado.
   • ghMk escolhe, entre as mesmas 3 opções da barra (sbar.C), a que tem mais chance e cabe: o FINAL da palavra (o que falta depois do que está escrito) ou,
     com S.gh.next, a próxima. Se a opção também corrige uma letra, aparece o final e o toque reescreve a palavra inteira (escolha dele).
   • A chance (o.p, Spell.chance) conta também "a palavra já acabou aqui". Limites em SURE, medidos com 440 frases (HISTORICO v2.49.0). Mudou peso da
     sugestão? Meça de novo.
   • Os traços mostrados são os MESMOS que entram ao tocar (sbar.g.sy, usado no accept): nada muda de lugar.
   • Some na hora em que a caneta começa a escrever (ghPen), ao mover ou apagar a palavra, e sozinha depois de S.gh.off segundos. */
Object.assign(Spell, {
  GH: { sure: 'media', min: 2, rest: 2, next: 'depois', off: 6, by: 'ambos', col: 'caneta', al: 20 },
  /* p = chance mínima do final da palavra; n = da próxima palavra */
  SURE: { alta: { p: 0.8, n: 0.4 }, media: { p: 0.5, n: 0.2 }, baixa: { p: 0.2, n: 0.08 } },
  ghCfg() { return { ...this.GH, ...(this.S.gh || {}) }; },
  inBar() { return this.compOn() && this.S.sugIn !== 'folha'; },
  inPage() { return this.compOn() && this.S.sugIn !== 'barra'; },
  /* o que falta escrever de `w` depois do que está na folha (r0). Quando corrige, acha até onde r0 vai dentro da palavra ("infro" → "infor|mação") */
  tailOf(r0, o) {
    if (o.k === 'add') return o.w.slice(r0.length); const a = this.norm(r0), n = a.length; let bj = 0, bd = Infinity;
    for (const j of [n, n - 1, n + 1, n - 2, n + 2]) { if (j < 1 || j > o.w.length) continue; const d = this.dist(a, this.norm(o.w.slice(0, j)), 3); if (d < bd) { bd = d; bj = j; } } return bd < 3 ? o.w.slice(bj) : '';
  },
  /* monta a palavra apagadinha das sugestões S (chamado no fim do showStrip). S.aft = veio logo depois de um toque que completou */
  ghMk(S) {
    S.g = null; if (!this.inPage()) return; const c = this.ghCfg(), T = this.SURE[c.sure] || this.SURE.media, pg = this.page(S.pg); if (!pg) return; let b = null;
    S.C.forEach((o, k) => {
      let t, p; if (o.k === 'next') { if (c.next === 'nunca' || (c.next !== 'sempre' && !S.aft)) return; p = S.aft ? o.q || 0 : o.p || 0; if (p < T.n) return; t = o.w; }
      else { p = o.p || 0; if (p < T.p || [...S.r0].length < c.min) return; t = this.tailOf(S.r0, o); if ([...t].length < c.rest) return; }
      if (!b || p > b.p) b = { k, o, t, p };
    }); if (!b) return;
    const nx = b.o.k === 'next', sy = this.synth(b.t, { x: nx ? S.x2 + S.wg : S.x2, ...(nx ? {} : { after: S.r0.slice(-1), cap: S.est.cap }), base: S.est.base, xh: S.est.xh, ...S.st, ...S.fit }); if (!sy.els.length || sy.x2 > pg.w - 2) return; /* não cabe na folha */
    const y1 = S.est.base - 2.2 * S.est.xh, y2 = S.est.base + 1.2 * S.est.xh, own = new Set(S.w.ids), B = bboxUnion(sy.els);
    if (this.pens(pg).some((e) => { if (own.has(e.id)) return false; const q = elBBox(e), cy = q.y + q.h / 2; return cy > y1 && cy < y2 && q.x + q.w > S.x2 + 0.5 && q.x < sy.x2 + 0.3 * S.est.xh; })) return; /* já tem escrita ali: fica só na barra */
    S.g = { k: b.k, nx, sy, box: B, on: 1, t: performance.now(), px: null }; this.ghClock(S);
  },
  ghClock(S) { clearTimeout(this._ghT); const s = this.ghCfg().off; if (s > 0) this._ghT = setTimeout(() => { if (this.sbar === S && S.g && S.g.on) { S.g.on = 0; S.g.gone = 1; S.g.t = performance.now(); Editor.requestRender(); } }, s * 1000); },
  /* some já (a caneta começou a escrever, a palavra foi movida…) */
  ghOff() { const g = this.sbar && this.sbar.g; if (!g || (!g.on && !g.t)) return; g.on = 0; g.t = 0; Editor.requestRender(); },
  /* volta a mostrar (foi só um pontinho em outro lugar) */
  ghBack() { const S = this.sbar, g = S && S.g; if (!g || g.on || g.gone) return; g.on = 1; g.t = performance.now(); this.ghClock(S); Editor.requestRender(); },
  /* mudou um ajuste: refaz com as sugestões que estão valendo */
  ghSync() { const S = this.sbar; if (S && !S.old) this.ghMk(S); else if (S) S.g = null; Editor.requestRender(); },
  /* 0 a 1: quanto está aparecendo (entra em 180 ms, sai em 260 ms) */
  ghVis() {
    const S = this.sbar, g = S && S.g, E = Editor; if (!g || S.old || !E.note || E.tool !== 'pen' || E.sel || E.textEl || E.readOnly || !this.inPage()) return 0; const d = performance.now() - g.t;
    return g.on ? Math.min(1, d / 180) : g.t && d < 260 ? 1 - d / 260 : 0;
  },
  ghCol(S, pg) {
    if (this.ghCfg().col !== 'petroleo') return S.st.color; const t = pg.template || Editor.note.template || {}, k = pg.pdf ? '#ffffff' : t.paper || '#ffffff'; return this.onCol(k) === '#ffffff' ? '#7fc4d4' : '#1c6b80'; /* folha escura: o petróleo claro */
  },
  /* um caminho só para todos os traços: com a transparência, onde um cruza o outro não escurece */
  ghPath(g) { if (g.px) return g.px; const F = new Path2D(), K = new Path2D(); let w = 0, f = 0; for (const e of g.sy.els) { const p = elPath(e), sw = e.pen === 'fine' ? e.width : p.strokeW; if (sw) { K.addPath(p); w = sw; } else { F.addPath(p); f = 1; } } return (g.px = { F: f ? F : null, K: w ? K : null, w }); },
  ghPaint(ctx, g, col, al) { const P = this.ghPath(g); ctx.save(); ctx.globalAlpha = al; ctx.fillStyle = ctx.strokeStyle = col; if (P.F) ctx.fill(P.F, 'nonzero'); if (P.K) { ctx.lineWidth = P.w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.stroke(P.K); } ctx.restore(); },
  ghDraw(ctx) {
    const v = this.ghVis(); if (!v) return; const S = this.sbar, E = Editor, pi = E.note.pages.findIndex((p) => p.id === S.pg); if (pi < 0 || !E.layout[pi]) return;
    ctx.save(); E.pageTf(ctx, pi); this.ghPaint(ctx, S.g, S.st.fd && this.ghCfg().col !== 'petroleo' ? Fades.across(ctx, S.g.sy.els, S.g.box) : this.ghCol(S, E.note.pages[pi]), (v * this.ghCfg().al) / 100); ctx.restore(); if (v < 1) E.requestRender();
  },
  /* quanto a caneta pode escorregar num toque (unidades da página); mais do que isso é escrita */
  tapMax() { const S = this.sbar; return S ? clamp(0.45 * S.est.xh * Editor.cam.z, 6, 14) / Editor.cam.z : 0; },
  /* a caneta está andando (Editor.moveAction) num traço que começou fora da palavra: sai da frente na hora */
  ghPen(a) { const g = this.sbar && this.sbar.g; if (a.gh || !g || !g.on || a.pts.length < 6) return; const n = a.pts.length, L = this.tapMax(); if (Math.hypot(a.pts[n - 3] - a.pts[0], a.pts[n - 2] - a.pts[1]) > L) this.ghOff(); },
  /* (x, y) está em cima da palavra apagadinha? O cantinho de baixo, colado na última letra, é do ponto final e da vírgula. Acabou de sumir sozinha
     (S.gh.off): ainda vale por um instante, a caneta já estava descendo */
  ghHit(page, x, y, pen) {
    const S = this.sbar, g = S && S.g; if (!g || S.pg !== page.id || !(this.ghVis() || (g.gone && !S.old && this.inPage() && performance.now() - g.t < 900))) return null; const by = this.ghCfg().by; if ((pen && by === 'dedo') || (!pen && by === 'caneta')) return null;
    const h = S.est.xh, z = Editor.cam.z, b = S.est.base, m = (pen ? 6 : 14) / z, x1 = g.box.x - (g.nx ? 0.3 * h : 0), x2 = g.box.x + g.box.w + Math.max(0.3 * h, m), y1 = b - Math.max(1.5 * h, h + m), y2 = Math.max(b + Math.max(0.7 * h, m), g.box.y + g.box.h);
    if (x < x1 || x > x2 || y > y2 || y < (x > S.x2 + 0.5 * h ? Math.min(y1, g.box.y - m) : y1)) return null; /* letra alta (b, l, t): até o topo dela, menos em cima da última letra escrita (pingo e acento) */
    if (pen && !g.nx && x < S.x2 + 0.4 * h && y > b - 0.25 * h) return null;
    return { S, g, k: g.k, box: { x1, x2, y1: Math.min(y1, g.box.y - m), y2 } };
  },
  ghTake(page, H) { const now = performance.now(); this._ghE = { t: now, pg: page.id, ...H.box }; Editor._ghAt = now; this.accept(H.k); },
  /* toque do dedo em cima: completa */
  ghTap(page, x, y) { const H = this.ghHit(page, x, y, false); if (!H) return false; this.ghTake(page, H); return true; },

  /* ---------- toque da caneta numa sugestão (v2.103.3, relato de 01/01/2027: "clico com a caneta e acaba virando um pontinho") ----------
     Quem decide é onde a caneta ENCOSTOU (tapArm, no startDraw): enquanto ela não anda mais que tapMax a tinta espera (a.gh), e ao levantar entra a palavra
     (tapDone). Andou mais: é escrita, e a tinta sai desde o começo (tapMove). Assim o ponto não aparece nem fica na folha. */
  tapArm(page, a, e) {
    const now = performance.now(), E = this._ghE, x = a.pts[0], y = a.pts[1]; if (!page) return null;
    if (E && now - E.t < 450 && E.pg === page.id && x > E.x1 && x < E.x2 && y > E.y1 && y < E.y2) return { eat: 1, L: 6 / Editor.cam.z }; /* 2º toque sem querer: não vira ponto em cima da palavra */
    const H = this.ghHit(page, x, y, true) || this.barHit(page, x, y, e); if (H) H.L = this.tapMax(); return H;
  },
  /* logo depois de um traço a caneta escreve através da barra (.wr): se ela pousou numa palavra da barra longe do que acabou de escrever, é toque na palavra */
  barHit(page, x, y, e) {
    const d = this._bar, S = this.sbar; if (!d || !S || !d.classList.contains('wr') || d.classList.contains('idle')) return null;
    const c = [...d.querySelectorAll('.spl-chip')].find((b) => { const q = b.getBoundingClientRect(); return e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom; }), o = c && S.C[c._k]; if (!o || o.w !== c.title) return null;
    const pg = this.page(S.pg), l = pg === page && pg.elements.find((q) => q.id === this._lastId), b = l && elBBox(l), m = 3 * S.est.xh; if (b && x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.h + m) return null;
    return { S, k: c._k, w: o.w };
  },
  tapMove(a) { if (!a.raw || Math.hypot(a.raw.x - a.pts[0], a.raw.y - a.pts[1]) <= a.gh.L) return; a.gh = null; this.ghOff(); Editor.inkNative(a); },
  tapDone(a, page) {
    const H = a.gh; a.gh = null; if (a.raw && Math.hypot(a.raw.x - a.pts[0], a.raw.y - a.pts[1]) > H.L) { this.ghOff(); return false; } /* risco tão rápido que só chegaram o começo e o fim */
    if (H.hold) { a.tapOk = 1; if (a.straight) a.shape = null; return false; } /* colchete, atalho, caixinha… (Editor.tapHint): quem trata é o penTap */ if (H.eat) return true; if (this.sbar !== H.S) return false; /* as sugestões mudaram com a caneta encostada */
    if (H.g) this.ghTake(page, H); else { Editor._ghAt = performance.now(); this.accept(H.k); } return true;
  },

  /* ---------- a palavra aceita não pisca (v2.104.3, relato de 01/01/2027) ----------
     A apagadinha some no toque e a palavra só aparece quando os blocos (no app nativo, o Android) mostram a folha nova: sobravam quadros sem nada. Agora a
     camada de cima já mostra a palavra pronta e só sai quando ela está na tela por baixo (Editor.draw → landed). Trocou ou empurrou escrita: a folha toda
     fica segura por cima (holdPage, a mesma trava do mover), para a antiga e a nova não aparecerem juntas */
  _land: null,
  land(page, op) {
    if (!op) return; if (op.changes.some((c) => c.k !== 'add')) return Editor.holdPage(page, true);
    const L = (this._land = { pg: page.id, els: op.changes.map((c) => c.el), t: performance.now() }); setTimeout(() => { if (this._land === L) { this._land = null; Editor.requestRender(); } }, 1500);
  },
  landDraw(ctx) {
    const L = this._land, E = Editor; if (!L || !E.note) return; const pi = E.note.pages.findIndex((p) => p.id === L.pg), pg = E.note.pages[pi]; if (!pg || !E.layout[pi]) { this._land = null; return; }
    ctx.save(); E.pageTf(ctx, pi); const on = new Set(pg.elements); for (const e of L.els) if (on.has(e)) drawElement(ctx, e); ctx.restore();
  },
  landed() {
    const L = this._land; if (!L || L.f) return; L.f = 1; const go = () => requestAnimationFrame(() => { if (this._land === L) { this._land = null; Editor.requestRender(); } });
    if (typeof NatPage !== 'undefined' && NatPage.on()) NatPage.fence().then(go, go); else requestAnimationFrame(go);
  },

  /* ---------- ajustes: Configurações › Leitura da escrita e ao segurar o botão das sugestões ---------- */
  IN: [['barra', 'Na barra'], ['folha', 'Na folha'], ['ambos', 'Nas duas']],
  setIn(v) { this.S.sugIn = v; Store.saveSettings(); this.barSync(); this.ghSync(); },
  /* prévia na letra dele */
  ghDemo() {
    const c = this.ghCfg(), W = 300, H = 92, cv = el('canvas', { width: W * 2, height: H * 2, class: 'spl-gdemo', style: { width: W + 'px', height: H + 'px' }, 'aria-hidden': 'true' }), x = cv.getContext('2d'); x.scale(2, 2); if (!this.hand) { this.loadHand().then(() => { if (cv.isConnected) cv.replaceWith(this.ghDemo()); }); return cv; }
    const st = ((Store.settings.tools || {}).pen) || {}, col = /^#[0-9a-f]{6}/i.test(st.color || '') && this.onCol(st.color) === '#ffffff' ? st.color.slice(0, 7) : '#22262b', o = { base: 55, xh: 17, width: 1.7, color: col }, a = this.synth('inform', { x: 62, ...o }), b = this.synth('ação', { x: a.x2, after: 'm', ...o });
    this.ghPaint(x, { sy: a }, col, 1); this.ghPaint(x, { sy: b }, c.col === 'petroleo' ? '#1c6b80' : col, c.al / 100); return cv;
  },
  /* curto = na janelinha do botão: só o principal, com "Mais ajustes" */
  ghConf(curto) {
    const box = el('div', { class: 'spl-conf spl-gh' }), draw = () => {
      const pv = el('div', { class: 'spl-prev' }), demo = () => pv.replaceChildren(this.ghDemo()), get = (k) => () => this.ghCfg()[k], set = (k) => (v) => { this.S.gh = { ...(this.S.gh || {}), [k]: v }; Store.saveSettings(); this.ghSync(); demo(); }, noop = () => {}, mais = (v) => (v > 1 ? v + ' ou mais' : 'qualquer');
      const row = (n, d, o) => el('div', { class: 'spl-cr' }, el('span', {}, n, d ? el('small', {}, d) : null), el('div', {}, Conf.ctl({ n, ...o }, noop))), sg = (n, k, o, d) => row(n, d, { t: 'sg', o, get: get(k), set: set(k) }), sl = (n, k, r, f, d) => row(n, d, { t: 'sl', r, f, get: get(k), set: set(k) });
      const A = [sl('Opacidade', 'al', [8, 60, 2], (v) => v + '%'), sg('Certeza', 'sure', [['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa']], 'Alta erra menos'),
        row('Espera', 'Também na barra', { t: 'sl', r: [0.1, 3, 0.05], f: (v) => String(Math.round(v * 100) / 100).replace('.', ',') + ' s', get: () => this.S.completeWait ?? 1, set: (v) => { this.S.completeWait = v; Store.saveSettings(); } })];
      const B = [sl('Letras já escritas', 'min', [1, 6, 1], mais, 'Para aparecer'), sl('Letras que faltam', 'rest', [1, 5, 1], mais, 'Para valer o toque'), sl('Some sozinha', 'off', [0, 30, 1], (v) => (v ? v + ' s' : 'não'), 'Se você não tocar'),
        sg('Próxima palavra', 'next', [['nunca', 'Nunca'], ['depois', 'Ao completar'], ['sempre', 'Sempre']]), sg('Tocar com', 'by', [['ambos', 'Os dois'], ['caneta', 'Caneta'], ['dedo', 'Dedo']]), sg('Cor', 'col', [['caneta', 'Da caneta'], ['petroleo', 'Petróleo']]),
        el('div', { class: 'spl-cr' }, el('button', { class: 'cf-go td-p', onclick: () => { delete this.S.gh; Store.saveSettings(); this.ghSync(); draw(); } }, 'Voltar ao padrão'))];
      demo(); box.replaceChildren(pv, ...A, ...(curto ? [el('div', { class: 'spl-cr' }, el('button', { class: 'cf-go td-p', onclick: () => { curto = false; draw(); } }, 'Mais ajustes'))] : B));
    }; draw(); return box;
  },
});
