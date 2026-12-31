'use strict';
/* ===== v2.54.0: cores e títulos por grupo (pedido de 26/12/2026) =====
   Cada grupo de cores (S.presetGroups) pode guardar também o Título 1, o Título 2 e o degradê da disciplina:
     g.ttl = [{lv: 1|2, c, w}]  estilo que TODA nota do grupo usa (a nota só sai dele se tiver note.titleStyles próprio: Outline.tList)
     g.was = [{lv, c, w}]       estilos anteriores do grupo: títulos já escritos com eles continuam no sumário
     g.fd  = id do degradê (S.fades) entre as duas cores; g.cv === false = a capa da pasta não acompanha o Título 1
   Pasta ↔ grupo: f.groupId. S.groupGone[idExcluído] = grupo que ficou no lugar (nota antiga passa a usar o de cima, sem ser alterada).
   Cores: contraste medido na folha branca (WCAG); MIN vale para o T1, o T2 e todo o caminho do degradê (ele também escreve fino com eles). */
const Groups = {
  MIN: 4.5, W1: 2.8, W2: 2.3, RED: '#d10000', PENS: [0.6, 0.9, 1.1, 1.4, 1.7, 2.3, 2.8],
  /* pares que combinam; os 5 primeiros são os mais fáceis de distinguir entre si */
  C: [['Esmeralda e mar', '#047857', '#0369a1'], ['Vinho e laranja', '#881337', '#c2410c'], ['Azul e turquesa', '#1d4ed8', '#0e7490'], ['Magenta e índigo', '#a21caf', '#4f46e5'], ['Ouro e musgo', '#a16207', '#3f6212'],
    ['Petróleo e verde', '#155e75', '#15803d'], ['Violeta e rosa', '#6d28d9', '#db2777'], ['Café e âmbar', '#78350f', '#b45309'], ['Rosa e violeta', '#be185d', '#7c3aed'], ['Índigo e celeste', '#3730a3', '#0369a1'], ['Musgo e ouro', '#3f6212', '#a16207'], ['Turquesa e azul', '#0f766e', '#2563eb'],
    /* v2.97.0 (pedido de 31/12/2026: "as opções são poucas"); a ordem destas só importa para a sugestão automática */
    ['Âmbar e petróleo', '#b45309', '#155e75'], ['Mar e magenta', '#0369a1', '#a21caf'], ['Uva e magenta', '#581c87', '#c026d3'], ['Verde e azul', '#15803d', '#1d4ed8'], ['Marinho e âmbar', '#1e3a8a', '#b45309'], ['Cereja e turquesa', '#9d174d', '#0e7490'],
    ['Azul e violeta', '#1d4ed8', '#7c3aed'], ['Marinho e azul', '#1e3a8a', '#2563eb'], ['Mar e esmeralda', '#0369a1', '#047857'], ['Mar e âmbar', '#0369a1', '#b45309'], ['Azul e rosa', '#1d4ed8', '#be185d'],
    ['Petróleo e âmbar', '#155e75', '#b45309'], ['Turquesa e roxo', '#0f766e', '#7c3aed'], ['Ciano e rosa', '#0e7490', '#be185d'], ['Turquesa e ouro', '#0f766e', '#a16207'], ['Ciano e azul', '#0e7490', '#1d4ed8'],
    ['Floresta e ouro', '#14532d', '#a16207'], ['Verde e violeta', '#166534', '#7c3aed'], ['Esmeralda e vinho', '#047857', '#9f1239'], ['Limão e âmbar', '#4d7c0f', '#b45309'], ['Esmeralda e roxo', '#065f46', '#9333ea'],
    ['Ouro e vinho', '#a16207', '#881337'], ['Ouro e petróleo', '#a16207', '#155e75'], ['Âmbar e azul', '#b45309', '#1d4ed8'], ['Café e verde', '#78350f', '#15803d'], ['Café e turquesa', '#78350f', '#0f766e'],
    ['Âmbar e vinho', '#b45309', '#881337'], ['Âmbar e violeta', '#b45309', '#6d28d9'], ['Tijolo e petróleo', '#9a3412', '#155e75'], ['Vinho e rosa', '#881337', '#db2777'], ['Vinho e ouro', '#881337', '#a16207'], ['Vinho e azul', '#881337', '#1d4ed8'],
    ['Cereja e âmbar', '#9d174d', '#b45309'], ['Rosa e mar', '#be185d', '#0369a1'], ['Cereja e violeta', '#9d174d', '#6d28d9'], ['Magenta e rosa', '#86198f', '#db2777'], ['Magenta e âmbar', '#a21caf', '#b45309'], ['Magenta e turquesa', '#a21caf', '#0f766e'],
    ['Violeta e azul', '#6d28d9', '#2563eb'], ['Violeta e turquesa', '#6d28d9', '#0f766e'], ['Uva e ouro', '#581c87', '#a16207'], ['Índigo e rosa', '#3730a3', '#db2777'], ['Índigo e violeta', '#4338ca', '#9333ea'],
    ['Grafite e azul', '#374151', '#2563eb'], ['Grafite e âmbar', '#374151', '#b45309'], ['Grafite e esmeralda', '#374151', '#047857'], ['Grafite e rosa', '#374151', '#be185d'], ['Ardósia e violeta', '#475569', '#7c3aed']],
  /* famílias do filtro: [nome, cor da bolinha, até que matiz (graus no OKLab)]; cinza = quase sem cor */
  FAM: [['Vinho e laranja', '#c2410c', 44], ['Ouro e café', '#a16207', 110], ['Verde', '#15803d', 168], ['Turquesa', '#0f766e', 228], ['Azul', '#1d4ed8', 274], ['Roxo', '#6d28d9', 314], ['Rosa', '#be185d', 366], ['Cinza', '#475569', 0]],

  /* ---------- contas de cor ---------- */
  rgb(h) { const q = hexToRgba(h) || { r: 0, g: 0, b: 0 }; return [q.r, q.g, q.b]; },
  lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; },
  lum(c) { const [r, g, b] = c.map(this.lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; },
  ctr(h) { return 1.05 / (this.lum(Array.isArray(h) ? h : this.rgb(h)) + 0.05); }, /* contraste com o branco */
  lab(h) { const [r, g, b] = this.rgb(h).map(this.lin), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; },
  hex([L, a, b]) { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3, f = (v) => { v = clamp(v, 0, 1); return Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255).toString(16).padStart(2, '0'); };
    return '#' + f(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) + f(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) + f(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s); },
  lch(h) { const [L, a, b] = this.lab(h); return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI]; },
  /* cor pelo tom (graus), sempre legível na folha e longe do vermelho de marcar */
  tom(L, C, h) { let c; for (let i = 0; i < 5; i++) { const r = ((h + i * 14) * Math.PI) / 180; c = this.fit(this.hex([L, C * Math.cos(r), C * Math.sin(r)])); if (this.dif(c, this.RED) > 0.09) break; } return c; },
  fam(h) { const [, C, a] = this.lch(h); if (C < 0.045) return 7; const x = (((a - 6) % 360) + 360) % 360 + 6; return this.FAM.findIndex((f) => x < f[2]); },
  /* v2.97.0: Títulos 2 que combinam com um Título 1: os pares prontos dele e a volta inteira das cores, na ordem do arco-íris */
  twos(t1) {
    const h0 = this.lch(t1)[2], out = [], put = (c, own) => { if (this.dif(t1, c) >= 0.13 && (own || this.dif(c, this.RED) > 0.09) && out.every((x) => this.dif(x, c) >= 0.05)) out.push(c); };
    for (const x of this.C) if (x[1] === t1.toLowerCase()) put(x[2], true); for (const d of [40, -40, 65, -65, 90, -90, 115, -115, 140, -140, 165, 190]) put(this.tom(0.52, 0.17, h0 + d)); for (const c of ['#374151', '#1e3a8a', '#881337', '#14532d', '#78350f']) put(c);
    return out.sort((a, b) => this.fam(a) - this.fam(b) || this.lch(a)[2] - this.lch(b)[2]);
  },
  /* v2.97.0: estilos de degradê a partir dos dois títulos (o estilo escolhido se refaz quando as cores mudam: set) */
  styles(t1, t2) {
    const [L1, C1, a1] = this.lch(t1), [L2, C2, a2] = this.lch(t2), g1 = C1 < 0.045, H1 = g1 ? a2 : a1, D = ((a2 - H1 + 540) % 360) - 180, s = D < 0 ? -1 : 1, T = (h) => this.tom(0.56, 0.17, h), ton = (t, L, C, h) => [this.tom(Math.max(0.28, L - 0.17), C, h), this.tom(0.62, Math.max(C, C < 0.045 ? C : 0.15), h)];
    return { par: [t1, t2], ton1: ton(t1, L1, C1, a1), ton2: ton(t2, L2, C2, a2), meio: [t1, T(H1 + D / 2), t2], volta: [t1, T(H1 + D / 2 + 180), t2], tres: [t1, t2, T(a2 + s * 60)], viz: [t1, T(H1 - s * 65)], opo: [t1, T(H1 + 180)],
      ouro: [t1, this.dif(t1, '#a16207') < 0.13 ? '#0e7490' : '#a16207'], graf: [t1, g1 ? '#2563eb' : '#374151'], arco: [t1, ...[72, 144, 216, 288].map((d) => T(H1 + d))], arco2: [t1, T(H1 + 40), t2, T(a2 + 40)] };
  },
  /* estilo em que o degradê está: {k, r: invertido} ou null (mexido à mão) */
  styleOf(c, t1, t2) { const j = (x) => x.join().toLowerCase(), S = this.styles(t1, t2); for (const k in S) { if (j(S[k]) === j(c)) return { k }; if (j(S[k].slice().reverse()) === j(c)) return { k, r: 1 }; } return null; },
  dif(a, b) { const x = this.lab(a), y = this.lab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); },
  /* a mesma cor, escura o bastante para ler */
  fit(h, min = this.MIN) { h = h.toLowerCase().slice(0, 7); if (this.ctr(h) >= min) return h; const [L, a, b] = this.lab(h); for (let l = L; l > 0.1; l -= 0.01) { const k = Math.min(1, (l / L) * 1.08), x = this.hex([l, a * k, b * k]); if (this.ctr(x) >= min) return x; } return '#374151'; },
  /* menor contraste do T1, do T2 e do caminho entre eles */
  low(a, b) { const x = this.rgb(a), y = this.rgb(b); let m = 99; for (let i = 0; i <= 12; i++) m = Math.min(m, this.ctr(x.map((v, k) => v + ((y[k] - v) * i) / 12))); return m; },
  /* capa → [T1, T2]: a própria cor (escurecida se precisar) e uma vizinha que se distingue dela */
  from(h) {
    h = (h || FOLDER_COLORS[0]).toLowerCase().slice(0, 7); const k = this.C.find((x) => x[1] === h); if (k) return [k[1], k[2]];
    const t1 = this.fit(h), [L, a, b] = this.lab(t1), c = Math.hypot(a, b); if (c < 0.05) return [t1, this.dif(t1, '#0369a1') >= 0.13 ? '#0369a1' : '#c2410c']; const an = Math.atan2(b, a);
    let best = null; for (const d of [40, -40, 60, -60, 85, -85]) { const r = an + (d * Math.PI) / 180, C2 = Math.max(0.13, c), t2 = this.fit(this.hex([Math.max(0.5, L + 0.03), C2 * Math.cos(r), C2 * Math.sin(r)])), q = this.dif(t1, t2), lo = this.low(t1, t2), red = this.dif(t2, this.RED); if (lo >= this.MIN && red > 0.09 && q >= 0.13) { best = t2; break; } }
    if (!best) best = (this.C.map((x) => x[2]).find((x) => this.dif(t1, x) >= 0.13 && this.low(t1, x) >= this.MIN)); return [t1, best || '#0369a1'];
  },

  /* ---------- grupos ---------- */
  G() { return Store.settings.presetGroups; },
  get(id) { return this.G().find((g) => g.id === id); },
  pens(g) { g.colors = g.colors || {}; return g.colors.pen || (g.colors.pen = []); },
  /* o que o grupo usa hoje: do g.ttl ou, sem ele, pela ordem das cores (preto, T1, T2, degradê: o costume dele) */
  look(g) {
    const P = this.pens(g), T = (g.ttl || []), a = T.find((x) => x.lv === 1), b = T.find((x) => x.lv === 2), key = g.fd && Fades.get(g.fd) ? 'fade:' + g.fd : P.find((c) => Fades.isKey(c) && Fades.get(Fades.idOf(c))), cl = P.filter((c) => !Fades.isKey(c) && this.ctr(c) < 16);
    const t1 = a ? a.c : cl[0] || '#111827', t2 = b ? b.c : cl[1] || t1; return { t1, t2, w1: a ? a.w : this.W1, w2: b ? b.w : this.W2, own: T.length > 0, fd: key ? Fades.idOf(key) : null };
  },
  css(l) { const f = l.fd && Fades.get(l.fd); return f ? `linear-gradient(90deg, ${f.c.join(', ')})` : `linear-gradient(90deg, ${l.t1}, ${l.t2})`; },
  titles(n) { const g = n && Store.activeGroup(n); return g && g.ttl && g.ttl.length ? g.ttl : null; },
  was(n) { const g = n && Store.activeGroup(n); return (g && g.was) || []; },
  linked(g) { return Store.folders.filter((f) => f.groupId === g.id); },
  kids(g) { return this.G().filter((x) => x.parentId === g.id); },
  /* muda T1, T2 e degradê do grupo, trocando as cores no lugar em que estavam na barra */
  set(g, o, base) {
    const l = this.look(g), v = { ...l, ...o }, P = this.pens(g), lo = (x) => String(x).toLowerCase(), i1 = P.findIndex((c) => lo(c) === lo(l.t1)), i2 = P.findIndex((c) => lo(c) === lo(l.t2)), B = base || { ttl: clone(g.ttl || []), was: clone(g.was || []) };
    const put = (i, c, at) => { if (i >= 0) P[i] = c; else P.splice(Math.min(at, P.length), 0, c); }; put(i1, v.t1, 1); if (lo(l.t2) !== lo(l.t1) || i2 < 0) put(i2 === i1 ? -1 : i2, v.t2, 2);
    for (const c of [v.t1, v.t2]) if (!P.some((x) => lo(x) === lo(c))) P.splice(Math.min(2, P.length), 0, c); g.colors.pen = P.filter((c, i) => P.findIndex((x) => lo(x) === lo(c)) === i);
    const Q = g.colors.pen, W = (g.widths = g.widths || {}), wl = (W.pen = W.pen && W.pen.length ? W.pen : this.PENS.slice()); for (const w of [v.w1, v.w2]) if (!wl.some((x) => Math.abs(x - w) < 0.01)) wl.push(w); wl.sort((a, b) => a - b);
    /* degradê: o do grupo muda de cor; se outro grupo usa o mesmo, este ganha um só dele */
    let id = l.fd; const shared = id && this.G().some((x) => x !== g && this.pens(x).includes('fade:' + id)), old = id && Fades.get(id);
    if (!id || shared) { const nid = Fades.create(v.t1); Object.assign(Fades.get(nid), { m: 'len', p: old ? old.p : 60, o: 0 }); const k = Q.indexOf('fade:' + id); if (k >= 0) Q[k] = 'fade:' + nid; else Q.splice(Q.findIndex((c) => lo(c) === lo(v.t2)) + 1, 0, 'fade:' + nid); id = nid; }
    const f = Fades.get(id), ch = lo(v.t1) !== lo(l.t1) || lo(v.t2) !== lo(l.t2), z = old && ch && !o.fc ? this.styleOf(old.c, l.t1, l.t2) : null; if (!old) f.c = [v.t1, v.t2]; else { const has = old.c.some((c) => lo(c) === lo(l.t1)) && old.c.some((c) => lo(c) === lo(l.t2)); f.c = has ? old.c.map((c) => (lo(c) === lo(l.t1) ? v.t1 : lo(c) === lo(l.t2) ? v.t2 : c)) : ch ? [v.t1, v.t2] : old.c.slice(); } /* troca só as cores do grupo: a ordem e as outras cores do degradê dele ficam */ 
    if (o.fc) f.c = o.fc.slice(); else if (z) { f.c = this.styles(v.t1, v.t2)[z.k].slice(); if (z.r) f.c.reverse(); } /* v2.97.0: o estilo escolhido se refaz com as cores novas */ if (o.rev) f.c.reverse(); f.o = 0; g.fd = id;
    g.ttl = [{ lv: 1, c: v.t1, w: v.w1 }, { lv: 2, c: v.t2, w: v.w2 }]; const same = (x, y) => x.lv === y.lv && lo(x.c) === lo(y.c) && Math.abs(x.w - y.w) < 0.01, was = []; for (const x of [...B.was, ...B.ttl]) if (!g.ttl.some((y) => same(x, y)) && !was.some((y) => same(x, y))) was.push(x); if (was.length) g.was = was.slice(-12); else delete g.was;
    if (g.cv !== false && !o.keep) for (const x of this.linked(g)) x.color = v.t1;
    const pen = Store.settings.tools.pen; if (Editor.note && Store.activeGroup(Editor.note) === g) { if (lo(pen.color) === lo(l.t1)) pen.color = v.t1; else if (lo(pen.color) === lo(l.t2)) pen.color = v.t2; }
    return g;
  },
  /* cópia de tudo que esta tela mexe; devolve a função que desfaz */
  snap() {
    const S = Store.settings, o = clone({ g: S.presetGroups, f: S.fades || {}, x: S.groupGone || {} }), F = new Map(Store.folders.map((f) => [f.id, [f.color, f.groupId]])), n = Editor.note, ng = n && n.groupId;
    return () => { S.presetGroups = o.g; S.fades = o.f; S.groupGone = o.x; for (const f of Store.folders) if (F.has(f.id)) { const [c, g] = F.get(f.id); if (c === undefined) delete f.color; else f.color = c; if (g) f.groupId = g; else delete f.groupId; } if (n && Editor.note === n) { if (ng) n.groupId = ng; else delete n.groupId; } this.save(); this._base = new Map(); this.paint(); };
  },
  save() { Store.saveSettings(); Store.saveFolders(); if (typeof Drive !== 'undefined') Drive.schedule(); if (Editor.note) { UI.refresh(); Outline.titleLater(); } else if (!$('#library').classList.contains('hidden')) Library.render(); },

  /* ---------- pastas ↔ grupos ---------- */
  nrm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/ (?:[ivx]+|\d+)$/, ''); },
  match(name) { const n = this.nrm(name), ac = n.split(' ').filter((w) => w.length > 2).map((w) => w[0]).join(''); return n ? this.G().find((g) => { const k = this.nrm(g.name); return k === n || (ac.length > 2 && k === ac); }) : null; },
  /* grupo de cima para a pasta: o da pasta-mãe (pelo vínculo ou pelo nome) */
  above(f) { const c = Store.folderChain(f.parentId); for (let i = c.length - 1; i >= 0; i--) { const g = (c[i].groupId && this.get(c[i].groupId)) || this.match(c[i].name); if (g && g.id !== 'default') return g; } return null; },
  /* disciplinas que ainda não têm grupo: pasta dentro de outra, sem subpastas, sem grupo ligado nem com o mesmo nome (e que não são "Leituras" de uma disciplina) */
  pending() { return Store.folders.filter((f) => { if (f.groupId || !f.parentId || Library.children(f.id).length || Store.folderChain(f.id).some(Library.hidF)) return false; const up = Store.folders.find((x) => x.id === f.parentId); return !!up && !up.parentId && !this.match(f.name); }).sort((a, b) => (a.created || 0) - (b.created || 0)); },
  /* uma combinação para cada pasta, longe das que as vizinhas já usam */
  suggest(L) {
    const used = []; for (const f of Store.folders) { const g = f.groupId && this.get(f.groupId); if (g && g.ttl && L.some((x) => x.parentId === f.parentId)) used.push(g.ttl[0].c); } const out = new Map();
    for (const f of L) { const k = this.C.find((c) => !used.some((u) => this.dif(u, c[1]) < 0.13)) || this.C.reduce((b, c) => { const m = Math.min(...used.map((u) => this.dif(u, c[1]))); return m > b[0] ? [m, c] : b; }, [-1, null])[1]; /* v2.97.0: a mais distante das que já existem */ used.push(k[1]); out.set(f.id, [k[1], k[2]]); } return out;
  },
  make(f, [t1, t2], up) {
    const b = up || this.get('default') || this.G()[0], g = { id: uid(), name: f.name, colors: { pen: ['#000000', t1, t2, this.RED], highlighter: ((b.colors || {}).highlighter || []).slice() }, widths: clone(b.widths || {}) };
    g.widths.pen = [...new Set([...(g.widths.pen || []), ...this.PENS])].sort((x, y) => x - y); if (up) g.parentId = up.id; const G = this.G(), at = up ? G.findIndex((x) => x.parentId === up.id && !this.linked(x).length) : -1; if (at < 0) G.push(g); else G.splice(at, 0, g); /* os novos vêm antes dos antigos */ f.groupId = g.id; g.ttl = [{ lv: 1, c: t1, w: this.W1 }, { lv: 2, c: t2, w: this.W2 }]; return this.set(g, { t1, t2 });
  },
  remove(ids) {
    const S = Store.settings, gone = (S.groupGone = S.groupGone || {}), del = new Set(ids.filter((id) => id !== 'default')), to = (id) => { let g = this.get(id), n = 0; while (g && del.has(g.id) && n++ < 20) g = g.parentId ? this.get(g.parentId) : null; return g ? g.id : null; };
    const F = []; for (const id of del) { const g = this.get(id); if (!g) continue; gone[id] = to(id) || 'default'; for (const c of this.pens(g)) if (Fades.isKey(c)) F.push(c); } for (const g of this.G()) if (!del.has(g.id) && del.has(g.parentId)) { const p = to(g.parentId); if (p) g.parentId = p; else delete g.parentId; }
    for (const f of Store.folders) if (del.has(f.groupId)) delete f.groupId; S.presetGroups = S.presetGroups.filter((g) => !del.has(g.id)); for (const k of F) if (!S.presetGroups.some((g) => this.pens(g).includes(k))) delete Fades.all()[Fades.idOf(k)];
  },
  /* capa trocada na pasta → o grupo só dela acompanha (chamado pelo Library.folderColor); devolve true se mexeu */
  follow(f) { const g = f.groupId && this.get(f.groupId); if (!g || !g.ttl || g.cv === false || this.linked(g).length > 1) return false; const [t1, t2] = this.from(f.color); this.set(g, { t1, t2, keep: true }); return true; },
  /* grupos do período passado: irmãos de grupos já ligados a pastas, sem títulos próprios, com a pasta em OUTRO lugar (ex.: Direito › 2º Período) */
  olds() {
    return this.G().filter((g) => { if (!g.parentId || g.ttl || this.linked(g).length) return false; const P = new Set(this.G().filter((x) => x.parentId === g.parentId && x.ttl).flatMap((x) => this.linked(x)).map((f) => f.parentId)); if (!P.size) return false;
      const F = Store.folders.filter((f) => { const k = this.nrm(f.name), n = this.nrm(g.name), ac = k.split(' ').filter((w) => w.length > 2).map((w) => w[0]).join(''); return k === n || (ac.length > 2 && ac === n); }); return F.length > 0 && !F.some((f) => P.has(f.parentId)); });
  },
  /* atalhos rápidos (marcadores, algarismos…): grupo novo começa com os do anterior, nas cores dele (Editor.qkSync) */
  recolor(o, from, to) { const a = from && this.look(from), b = to && to.ttl && this.look(to); return a && b ? this.swap(o, a, b) : o; },
  swap(o, a, b) { let s = JSON.stringify(o); s = s.replace(/#[0-9a-f]{6}\b/gi, (h) => { const x = h.toLowerCase(); return x === a.t1.toLowerCase() ? b.t1 : x === a.t2.toLowerCase() ? b.t2 : h; }); return JSON.parse(s); },

  /* ---------- tela ---------- */
  page: null, v: 'g', id: null, sel: null, _base: new Map(),
  open({ g, f } = {}) {
    if (this.page) this.page.remove(); this.sel = null; this.fm = null; this._new = false; this._base = new Map(); this.L = this.pending(); if (f && !f.groupId && !this.L.includes(f)) this.L = [f, ...this.L]; this.P = this.suggest(this.L); this.off = new Set();
    if (f && f.groupId) { this.v = 'g'; this.id = f.groupId; } else if (g && !f) { this.v = 'g'; this.id = g; } else if (this.L.length) this.v = 'new'; else { this.v = 'g'; this.id = (this.get(this.id) || this.G()[0]).id; }
    this.nav = el('nav', { class: 'gc-nav np-sc', 'aria-label': 'Grupos' }); this.main = el('section', { class: 'gc-main np-sc' }); this.bar = el('div', { class: 'gc-bar' });
    this.sb = el('button', { class: 'cf-go td-p', onclick: () => { this.sel = this.sel ? null : new Set(); this.paint(); } });
    this.page = el('div', { class: 'settings-page cf-page gc' }, el('header', { class: 'cf-hd' }, Pane.btn('back', 'Voltar', () => this.back(), 'cf-back'), el('h1', {}, 'Cores e títulos'), el('span', { class: 'td-sp' }), this.sb, el('button', { class: 'cf-go td-p gc-add', onclick: () => this.add() }, iconEl('plus'), el('span', {}, 'Novo grupo'))), el('div', { class: 'cf-body gc-body' }, el('div', { class: 'gc-in' }, el('div', { class: 'gc-left' }, this.nav, this.bar), this.main)));
    document.body.append(this.page); this.paint(true);
  },
  back() { if (this.sel) { this.sel = null; return this.paint(); } this.page.remove(); this.page = null; if (Editor.note) UI.refresh(); },
  show(v, id) { this.fm = null; this.v = v; if (id) this.id = id; this.paint(true); },
  act(msg, fn) { const u = this.snap(); fn(); this.save(); this.paint(); if (msg) Today.snack(msg, u); },
  async add() { const n = await askText('Novo grupo', '', 'Nome (ex.: Direito Penal)'); if (!n) return; const g = { id: uid(), name: n, colors: clone((this.get('default') || this.G()[0]).colors || {}), widths: clone((this.get('default') || this.G()[0]).widths || {}) }; this.G().push(g); this.save(); this.show('g', g.id); },

  /* folha com o Título 1, o Título 2 e o degradê, como ficam na nota */
  paper(l, a, b, small) {
    return el('div', { class: 'gc-pap' + (small ? ' sm' : '') }, el('b', { style: { color: l.t1 } }, a), el('strong', { style: { color: l.t2 } }, b), el('p', {}, small ? null : 'Texto em preto e um ', el('span', { style: { backgroundImage: this.css(l) } }, 'destaque em degradê'), small ? null : ' no meio da frase.'));
  },
  dots(l) { return el('span', { class: 'gc-dots' }, el('i', { style: { background: l.t1 } }), el('i', { style: { background: l.t2 } }), el('i', { class: 'f', style: { background: this.css(l) } })); },
  /* capas já em uso nas outras matérias: [[cor, nome]] */
  taken(g) { return Store.folders.filter((f) => f.groupId && (!g || f.groupId !== g.id) && !Store.folderChain(f.id).some(Library.hidF)).map((f) => { const x = this.get(f.groupId); return x && x.ttl ? [this.look(x).t1, f.name] : null; }).filter(Boolean); }, /* pastas ainda sem grupo entram pela cor proposta (newV) */
  /* v2.97.0: filtro por cor em cima e as combinações embaixo; a que outra matéria já usa vai para o fim, com o nome dela */
  combos(cur, pick, cover, g, more = []) {
    const lo = (x) => x.toLowerCase(), box = el('div', {}), tk = [...this.taken(g), ...more], who = (a) => { const t = tk.find((x) => this.dif(x[0], a) < 0.03); return t && t[1]; }, A = cover ? [['Pela capa de hoje', ...this.from(cover), 1], ...this.C] : this.C, F = A.map((x) => this.fam(x[1]));
    const draw = (first) => {
      const k = this.fm == null ? this.fam(cur[0]) : this.fm, L = A.filter((x, i) => k < 0 || F[i] === k || x[3]).map((x) => [x, who(x[1])]).sort((x, y) => !!x[1] - !!y[1]), go = (v) => () => { this.fm = v; draw(); };
      box.replaceChildren(el('div', { class: 'gc-fm', role: 'group', 'aria-label': 'Filtrar por cor' }, el('button', { class: 'td-p tx', 'aria-pressed': String(k < 0), onclick: go(-1) }, `Todas (${this.C.length})`), ...this.FAM.map(([n, c], i) => el('button', { class: 'td-p', title: n, 'aria-label': n, 'aria-pressed': String(k === i), onclick: go(i) }, el('i', { style: { background: c } })))),
        el('div', { class: 'gc-cs' + (first || Today.calm() ? '' : ' in') }, ...L.map(([[n, a, b], w]) => el('button', { class: 'gc-c td-p', 'aria-pressed': String(lo(a) === lo(cur[0]) && lo(b) === lo(cur[1])), 'aria-label': n + (w ? ', em uso em ' + w : ''), onclick: () => pick([a, b]) }, el('i', { style: { background: `linear-gradient(90deg, ${a} 0 34%, ${b} 66% 100%)` } }), w ? el('span', { class: 'us', html: tdSvg('folder') }, el('em', {}, w)) : el('span', {}, n)))));
    }; draw(true); return box;
  },

  paint(fresh) {
    if (!this.page) return; const M = this.main, y = fresh ? 0 : M.scrollTop, ny = this.nav.scrollTop, box = el('div', { class: fresh && !Today.calm() ? 'cf-in-a' : '' }); if (this.v === 'new' && !this.L.length) this.v = 'g'; if (!this.get(this.id)) this.id = this.G()[0].id;
    this.sb.textContent = this.sel ? 'Pronto' : 'Selecionar'; this.list(); this.nav.scrollTop = ny; if (this.v === 'new') this.newV(box); else this.groupV(box, this.get(this.id)); M.replaceChildren(box); M.scrollTop = y; if (fresh || this._id !== this.id) { const c = this.nav.querySelector('[aria-current=page]'), a = c && c.getBoundingClientRect(), b = this.nav.getBoundingClientRect(); if (a && (a.top < b.top || a.bottom > b.bottom)) c.scrollIntoView({ block: 'center' }); } this._id = this.id;
  },
  list() {
    const S = this.sel, N = this.nav; N.innerHTML = '';
    if (this.L.length && !S) N.append(el('button', { class: 'gc-g gc-pend td-p', 'aria-current': this.v === 'new' ? 'page' : 'false', onclick: () => this.show('new') }, el('span', { class: 'gc-n' }, el('b', {}, this.L.length === 1 ? '1 pasta sem cores' : `${this.L.length} pastas sem cores`), el('small', {}, 'Criar com um toque')), iconEl('chevRight')));
    for (const [g, d] of UI.groupTree()) { const on = S && S.has(g.id), fix = S && g.id === 'default';
      N.append(el('button', { class: 'gc-g td-p' + (on ? ' on' : ''), disabled: fix ? true : null, style: { paddingLeft: 14 + d * 20 + 'px' }, 'aria-current': !S && this.v === 'g' && g.id === this.id ? 'page' : 'false', 'aria-pressed': S ? String(!!on) : null, onclick: () => { if (!S) return this.show('g', g.id); on ? S.delete(g.id) : S.add(g.id); this.paint(); } }, S ? el('i', { class: 'gc-ck' }, on ? iconEl('check') : null) : null, el('span', { class: 'gc-n' }, el('b', {}, g.name)), this.dots(this.look(g)))); }
    const B = this.bar; B.innerHTML = ''; B.classList.toggle('on', !!S); if (!S) return; const n = S.size, free = this.olds();
    if (free.length && !free.every((g) => S.has(g.id))) B.append(el('button', { class: 'td-p', onclick: () => { for (const g of free) S.add(g.id); this.paint(); } }, free.length === 1 ? 'Marcar o antigo' : `Marcar os ${free.length} antigos`));
    B.append(el('button', { class: 'td-p bad', disabled: n ? null : true, onclick: () => { const L = [...S]; this.sel = null; this.act(n === 1 ? 'Grupo excluído. A escrita das notas não muda' : `${n} grupos excluídos. A escrita das notas não muda`, () => this.remove(L)); } }, iconEl('trash'), n ? `Excluir ${n}` : 'Excluir'));
  },
  /* pastas novas: uma combinação para cada, tudo de uma vez */
  newV(box) {
    const L = this.L, on = L.filter((f) => !this.off.has(f.id)), up = (f) => this.above(f), u0 = on.length ? up(on[0]) : null, same = u0 && on.every((f) => up(f) === u0);
    box.append(el('h2', { class: 'cf-t' }, L.length === 1 ? 'Uma pasta sem cores' : `${L.length} pastas sem cores`), el('p', { class: 'np-p gc-lead' }, 'Cada pasta ganha o seu grupo. As notas dela já abrem com o Título 1, o Título 2 e o degradê, e a capa fica na cor do Título 1.'));
    for (const f of L) { const p = this.P.get(f.id), l = { t1: p[0], t2: p[1] }, of = this.off.has(f.id);
      const ck = el('button', { class: 'gc-ckb' + (of ? '' : ' on'), role: 'checkbox', 'aria-checked': String(!of), 'aria-label': f.name, onclick: () => { of ? this.off.delete(f.id) : this.off.add(f.id); this.paint(); } }, el('i', { class: 'gc-ck' }, of ? null : iconEl('check')));
      const sw = el('button', { class: 'gc-sw td-p', 'aria-label': `Trocar as cores de ${f.name}`, onclick: (e) => { this.fm = null; openPop(e.currentTarget, el('div', { class: 'pu gc-pu' }, el('h3', {}, f.name), this.combos(p, (c) => { closePop(); this.P.set(f.id, c); this.off.delete(f.id); this.paint(); }, f.color, null, L.filter((x) => x !== f && !this.off.has(x.id)).map((x) => [this.P.get(x.id)[0], x.name])))); } }, this.dots(l), el('span', {}, 'Trocar'));
      box.append(el('div', { class: 'gc-row' + (of ? ' off' : '') }, ck, el('span', { class: 'gc-fi', html: folderSvg(p[0]) }), this.paper(l, f.name, 'Título 2', true), sw)); }
    const n = on.length; box.append(el('div', { class: 'gc-end' }, el('button', { class: 'np-go td-p', disabled: n ? null : true, onclick: () => { this.act(`${n} ${n === 1 ? 'grupo criado' : 'grupos criados'}${same ? ` em ${u0.name}` : ''}`, () => { let g = null; for (const f of on) { const x = this.make(f, this.P.get(f.id), up(f)); g = g || x; } this.L = this.pending(); this.P = this.suggest(this.L); this.off = new Set(); this.v = 'g'; this.id = g.id; this._new = true; }); } }, n === 1 ? 'Criar o grupo' : `Criar ${n} subgrupos`, same ? ` em ${u0.name}` : ''),
      L.length === 1 ? el('button', { class: 'cf-go td-p', onclick: (e) => menu(e.currentTarget, UI.groupTree().map(([g, d]) => ({ label: '\u2003'.repeat(d) + g.name, run: () => this.act(`${L[0].name} usa o grupo ${g.name}`, () => { L[0].groupId = g.id; this.L = this.pending(); this.v = 'g'; this.id = g.id; }) }))) }, 'Usar um grupo que já existe') : null));
  },
  groupV(box, g) {
    const l = this.look(g), F = this.linked(g); if (!this._base.has(g.id)) this._base.set(g.id, { ttl: clone(g.ttl || []), was: clone(g.was || []) }); const base = this._base.get(g.id), up = (o, msg) => this.act(msg || null, () => this.set(g, o, base));
    box.append(el('h2', { class: 'cf-t' }, g.name, el('span', { class: 'td-sp' }), el('button', { class: 'td-more td-p', title: 'Mais opções', 'aria-label': 'Mais opções de ' + g.name, html: tdSvg('dots'), onclick: (e) => menu(e.currentTarget, this.more(g)) })), this.paper(l, g.name, 'Título 2'));
    const od = this._new ? this.olds() : []; if (od.length) box.append(el('div', { class: 'gc-note' }, el('span', {}, `${od.length === 1 ? 'O grupo antigo' : `Os ${od.length} grupos antigos`} (${od.map((x) => x.name).join(', ')}) ${od.length === 1 ? 'continua' : 'continuam'} na lista.`), el('button', { class: 'cf-go td-p', onclick: () => { this._new = false; this.sel = new Set(od.map((x) => x.id)); this.paint(); this.nav.querySelector('.on').scrollIntoView({ block: 'center' }); } }, 'Tirar da lista')));
    if (!l.own) box.append(el('div', { class: 'gc-note' }, el('span', {}, 'Neste grupo o Título 1 e o Título 2 ainda são escolhidos em cada nota.'), el('button', { class: 'cf-go td-p', onclick: () => up({ t1: l.t1, t2: l.t2, w1: l.w1, w2: l.w2 }, `Notas de ${g.name} já abrem com estes títulos`) }, 'Usar estas cores no grupo')));
    const bad = l.own ? [['O Título 1', l.t1], ['O Título 2', l.t2]].filter((x) => this.ctr(x[1]) < 3.9) : []; if (bad.length) box.append(el('div', { class: 'gc-note warn' }, el('span', {}, `${bad.map((x) => x[0]).join(' e ').replace(' e O', ' e o')} ${bad.length > 1 ? 'ficam claros' : 'fica claro'} demais para ler na folha branca.`), el('button', { class: 'cf-go td-p', onclick: () => up({ t1: this.fit(l.t1), t2: this.fit(l.t2) }, 'Cores escurecidas para leitura') }, 'Escurecer')));
    box.append(el('h3', { class: 'cf-h' }, 'Combinações'), this.combos([l.t1, l.t2], ([t1, t2]) => up({ t1, t2 }), F.length === 1 && l.t1.toLowerCase() !== String(F[0].color || '').toLowerCase() ? F[0].color : null, g), el('h3', { class: 'cf-h' }, 'Do seu jeito'));
    const ws = (w) => { const L = [...new Set([...this.pens2(g), w])].filter((x) => x >= 1.4 || x === w).sort((a, b) => a - b); return L.slice(-5).includes(w) ? L.slice(-5) : [w, ...L.slice(-4)]; }, nf = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
    const row = (n, lv) => { const c = lv === 1 ? l.t1 : l.t2, w = lv === 1 ? l.w1 : l.w2, kc = lv === 1 ? 't1' : 't2', kw = lv === 1 ? 'w1' : 'w2', seg = el('div', { class: 'np-seg gc-ws', role: 'group', 'aria-label': 'Espessura do ' + n }, ...ws(w).map((x) => el('button', { class: 'td-p', 'aria-pressed': String(x === w), title: nf(x), onclick: () => up({ [kw]: x }) }, el('i', { style: { height: Math.max(1.5, Math.min(7, x * 1.4)) + 'px', background: c } }))));
      return el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, n)), seg, el('button', { class: 'gc-col td-p', style: { background: c }, title: 'Cor do ' + n, 'aria-label': 'Cor do ' + n, onclick: (e) => colorPop(e.currentTarget, c, (v) => up({ [kc]: v }), [...new Set(this.C.map((x) => x[lv]))]) })); };
    /* v2.97.0: fileiras de cores prontas embaixo de cada título e estilos de degradê; a cor grande à direita continua abrindo a escolha livre */
    const lo = (x) => String(x).toLowerCase(), strip = (L, c, kc, n) => el('div', { class: 'gc-st', role: 'group', 'aria-label': 'Cores do ' + n }, ...(L.some((x) => lo(x) === lo(c)) ? L : [c, ...L]).map((x) => el('button', { class: 'td-p', 'aria-pressed': String(lo(x) === lo(c)), 'aria-label': `${n}: ${x}`, onclick: () => up({ [kc]: x }) }, el('i', { style: { background: x } })))), ones = [...new Set(this.C.map((x) => x[1]))].sort((a, b) => this.fam(a) - this.fam(b) || this.lch(a)[2] - this.lch(b)[2]);
    const f0 = l.fd && Fades.get(l.fd), S = this.styles(l.t1, l.t2), z = f0 ? this.styleOf(f0.c, l.t1, l.t2) : { k: 'par' }, seen = new Set(), fk = Object.keys(S).filter((k) => { const j = S[k].join(); return !seen.has(j) && seen.add(j); });
    const edit = async () => { const u = this.snap(), r = await Fades.edit(l.fd); if (r === 'del') { Fades.purge(l.fd); this.set(g, {}, base); } this.save(); this.paint(); if (JSON.stringify(f0.c) !== j0 || r === 'del') Today.snack('Degradê mudado', u); }, j0 = f0 && JSON.stringify(f0.c);
    box.append(row('Título 1', 1), strip(ones, l.t1, 't1', 'Título 1'), row('Título 2', 2), strip(this.twos(l.t1), l.t2, 't2', 'Título 2'), el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, 'Degradê')), f0 ? el('button', { class: 'cf-go td-p', onclick: edit }, 'Editar') : null, el('button', { class: 'cf-go td-p', onclick: () => up({ rev: true }) }, 'Inverter'), el('i', { class: 'gc-fd', style: { background: this.css(l) } })),
      el('div', { class: 'gc-st fd', role: 'group', 'aria-label': 'Estilos de degradê' }, ...fk.map((k, i) => { const on = !!z && z.k === k, c = on && z.r ? S[k].slice().reverse() : S[k]; return el('button', { class: 'td-p', 'aria-pressed': String(on), 'aria-label': `Degradê ${i + 1}`, onclick: () => up({ fc: c }) }, el('i', { style: { background: `linear-gradient(90deg, ${c.join(', ')})` } })); })));
    if (F.length) box.append(el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, 'Capa na cor do Título 1'), el('small', {}, (F.length === 1 ? 'Pasta ' : 'Pastas ') + F.map((f) => f.name).join(', '))), Conf.sw('Capa na cor do Título 1', () => g.cv !== false, (v) => this.act(null, () => { if (v) { delete g.cv; for (const f of F) f.color = l.t1; } else g.cv = false; }))));
    else if (g.id !== 'default') box.append(el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, 'Pasta'), el('small', {}, 'As notas da pasta ligada abrem com este grupo')), el('button', { class: 'cf-go td-p', onclick: (e) => menu(e.currentTarget, this.free().map((f) => ({ label: Store.folderChain(f.id).map((x) => x.name).join(' › '), run: () => this.act(`${f.name} usa o grupo ${g.name}`, () => { f.groupId = g.id; this.L = this.pending(); }) }))) }, 'Ligar a uma pasta', iconEl('chevRight'))));
    box.append(el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, 'Outras cores e marca-texto')), el('button', { class: 'cf-go td-p', onclick: () => UI.cleanColors('pen', g.id).then(() => this.paint()) }, 'Gerenciar', iconEl('chevRight'))));
  },
  pens2(g) { return ((g.widths || {}).pen || this.PENS).map((x) => Math.round(x * 100) / 100); },
  free() { return Store.folders.filter((f) => !f.groupId && !Store.folderChain(f.id).some(Library.hidF)).sort((a, b) => (b.created || 0) - (a.created || 0)); },
  more(g) {
    const G = this.G(), sib = G.filter((x) => (x.parentId || null) === (g.parentId || null)), i = sib.indexOf(g), mv = (k) => this.act(null, () => { const a = G.indexOf(g), b = G.indexOf(sib[i + k]); [G[a], G[b]] = [G[b], G[a]]; }), inn = new Set([g.id]); let grew = true; while (grew) { grew = false; for (const x of G) if (x.parentId && inn.has(x.parentId) && !inn.has(x.id)) { inn.add(x.id); grew = true; } }
    const F = this.linked(g); return [{ label: 'Renomear', icon: 'rename', run: async () => { const n = await askText('Renomear grupo', g.name); if (n) this.act(null, () => { g.name = n; }); } },
      { label: 'Novo subgrupo aqui dentro', icon: 'plus', run: async () => { const n = await askText('Novo subgrupo', '', 'Nome (ex.: Direito Penal)'); if (n) { const x = { id: uid(), name: n, colors: clone(g.colors || {}), widths: clone(g.widths || {}), parentId: g.id }; x.colors.pen = (x.colors.pen || []).filter((c) => !Fades.isKey(c)); G.push(x); this.save(); this.show('g', x.id); } } },
      g.id !== 'default' ? { label: 'Pôr dentro de outro grupo…', icon: 'layers', run: () => setTimeout(() => menu(this.main.querySelector('.td-more'), [{ label: 'Nenhum (nível principal)', run: () => this.act(null, () => { delete g.parentId; }) }, '-', ...UI.groupTree().filter(([x]) => !inn.has(x.id)).map(([x, d]) => ({ label: '\u2003'.repeat(d) + x.name, run: () => this.act(null, () => { g.parentId = x.id; }) }))]), 0) } : null,
      i > 0 ? { label: 'Subir', icon: 'up', run: () => mv(-1) } : null, i < sib.length - 1 ? { label: 'Descer', icon: 'down', run: () => mv(1) } : null,
      ...F.map((f) => ({ label: `Desligar da pasta ${f.name}`, icon: 'folder', run: () => this.act(`${f.name} desligada do grupo`, () => { delete f.groupId; }) })),
      ...(g.id !== 'default' ? ['-', { label: 'Excluir o grupo', icon: 'trash', danger: true, run: () => this.act('Grupo excluído. A escrita das notas não muda', () => this.remove([g.id])) }] : [])].filter(Boolean);
  },
};
