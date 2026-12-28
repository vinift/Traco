'use strict';
/* ===== v0.38 — cores em degradê ("fading") =====
   Um degradê fica na lista de cores da caneta como uma bolinha comum ('fade:<id>' em UI.colorList('pen')); a definição mora em
   S.fades[id] = { c: [cores], m: 'len' | 'stroke', p: comprimento de cada troca (px da página, modo 'len'), s: traços por troca
   (modo 'stroke'), o: posição atual no degradê (modo 'len'), n: contador de traços (modo 'stroke') }.
   Selecionar: st.fade = id e st.color = st.fadeBase = 1ª cor (o resto do app continua vendo uma cor normal). Qualquer outra cor
   escolhida muda st.color e o degradê deixa de valer (Fades.active confere st.color === st.fadeBase).
   - 'len' (dentro do traço): o traço guarda e.fade = {c, p, o} e é desenhado em pedaços com a cor do comprimento acumulado
     (drawElement → Fades.draw); o próximo traço continua de onde o anterior parou (o += comprimento), então letras seguidas
     vão mudando de cor. Volta ao início no fim da lista (cíclico).
   - 'stroke' (uma cor por traço/letra): cada traço sai de uma cor sólida, andando 1/s do caminho entre duas cores. */
const Fades = {
  all() { const S = Store.settings; return S.fades || (S.fades = {}); },
  get(id) { return this.all()[id]; },
  isKey(c) { return typeof c === 'string' && c.startsWith('fade:'); },
  idOf(c) { return String(c).slice(5); },
  rgba(h) {
    h = String(h || '#000').replace('#', '');
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    const v = (i) => parseInt(h.slice(i, i + 2), 16) || 0; return [v(0), v(2), v(4), h.length >= 8 ? v(6) / 255 : 1];
  },
  /* cor no ponto t do ciclo (t = 0 → 1ª cor, 1 → 2ª, …; cíclico) */
  mix(c, t) {
    const n = c.length; if (n < 2) return c[0] || '#000000';
    const fl = Math.floor(t), f = t - fl; let i = fl % n; if (i < 0) i += n;
    const A = this.rgba(c[i]), B = this.rgba(c[(i + 1) % n]), hx = (x) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0');
    const a = A[3] + (B[3] - A[3]) * f;
    return '#' + hx(A[0] + (B[0] - A[0]) * f) + hx(A[1] + (B[1] - A[1]) * f) + hx(A[2] + (B[2] - A[2]) * f) + (a < 0.995 ? hx(a * 255) : '');
  },
  css(f) { return f && f.c && f.c.length ? `linear-gradient(135deg, ${f.c.join(', ')})` : '#888'; },
  active(st) { const f = st && st.fade && this.get(st.fade); return f && st.color === st.fadeBase ? f : null; },
  select(st, id) { const f = this.get(id); if (!f) return; st.fade = id; st.color = st.fadeBase = f.c[0]; },
  /* startDraw: prepara a cor do traço */
  begin(a, st) {
    if (a.tool !== 'pen') return; const f = this.active(st); if (!f) return;
    if (f.m === 'stroke') { a.color = this.mix(f.c, (f.n || 0) / Math.max(1, f.s || 3)); f.n = ((f.n || 0) + 1) % (Math.max(1, f.s || 3) * f.c.length); Store.saveSettings(); return; }
    a.fade = { c: f.c.slice(), p: Math.max(10, f.p || 200), o: f.o || 0 }; a.fadeDef = f; a.color = this.mix(a.fade.c, a.fade.o / a.fade.p); a.inc = false;
  },
  /* v2.70.1 (pedido de 28/12/2026: a palavra da sugestão vinha sem o degradê): o degradê de uma palavra escrita, para o app continuar (ou refazer) a palavra nele.
     items = [{e, b}]; ini = desde o começo dela (palavra trocada), senão de onde ela parou. Devolve {c, p, o} (dentro do traço) | {c, s, n} (uma cor por traço) | null */
  ofWord(items, ini) {
    if (!items.length) return null; const e = items.reduce((p, q) => ((ini ? q.b.x < p.b.x : q.b.x + q.b.w > p.b.x + p.b.w) ? q : p)).e, st = Store.settings.tools && Store.settings.tools.pen, A = this.active(st), f = e.fade;
    if (f && f.c && f.p > 0) return { c: f.c, p: f.p, o: ini ? f.o || 0 : A && A.m !== 'stroke' && Math.max(10, A.p || 200) === f.p && A.c.join() === f.c.join() ? A.o || 0 : (f.o || 0) + this.len(e.pts) }; /* a caneta ainda está nele: a posição dela já é a do próximo traço */
    if (f || !A || A.m !== 'stroke') return null; const s = Math.max(1, A.s || 3), N = s * A.c.length, C = new Set(items.map((o) => o.e.color)); for (let i = 0; i < N; i++) { const n = ini ? i : ((A.n || 0) - 1 - i + 2 * N) % N; if (this.mix(A.c, n / s) === e.color && (C.size > 1 || items.length === 1)) return { c: A.c, s, n: ini ? n : A.n || 0 }; } return null;
  },
  /* põe o próximo pedaço do degradê (fd) no traço feito pelo app e anda fd */
  step(fd, e) { if (fd.s) { e.color = this.mix(fd.c, fd.n / fd.s); fd.n = (fd.n + 1) % (fd.s * fd.c.length); return; } const o = fd.o % (fd.p * fd.c.length); e.fade = { c: fd.c.slice(), p: fd.p, o: Math.round(o * 10) / 10 }; e.color = this.mix(fd.c, o / fd.p); fd.o = o + this.len(e.pts); },
  /* a caneta continua de onde a palavra do app parou, se ainda estiver neste degradê */
  resume(fd) { const A = fd && this.active(Store.settings.tools && Store.settings.tools.pen); if (!A || A.c.join() !== fd.c.join()) return; if (fd.s && A.m === 'stroke') A.n = fd.n; else if (!fd.s && A.m !== 'stroke') A.o = fd.o % (fd.p * fd.c.length); else return; Store.saveSettings(); },
  /* o degradê de vários traços da esquerda para a direita, como um só (a palavra apagadinha é pintada de uma vez) */
  across(ctx, els, box) { const g = ctx.createLinearGradient(box.x, 0, box.x + Math.max(1, box.w), 0); for (const e of els) { const b = elBBox(e), f = e.fade; for (const k of f ? [0, 0.5, 1] : [0.5]) g.addColorStop(clamp((b.x + b.w * k - box.x) / Math.max(1, box.w), 0, 1), f ? this.mix(f.c, (f.o + this.len(e.pts) * k) / f.p) : e.color); } return g; },
  len(P) { let l = 0; for (let i = 3; i < P.length; i += 3) l += Math.hypot(P[i] - P[i - 3], P[i + 1] - P[i - 2]); return l; },
  /* endDraw: grava o degradê no traço e avança a posição para o próximo traço */
  end(a, el) {
    if (!a.fade) return; el.fade = { c: a.fade.c, p: a.fade.p, o: Math.round(a.fade.o * 10) / 10 };
    const cyc = a.fade.p * a.fade.c.length; a.fadeDef.o = (a.fade.o + this.len(el.pts)) % cyc; Store.saveSettings();
  },
  /* desenha um traço da caneta com degradê. v1.42.12: o contorno (curva suavizada + espessura) é calculado UMA vez para o traço
     inteiro e cortado em pedaços de 1/64 da troca, cada um com a sua cor — antes eram pedaços de 1/12, cada um refeito como um
     traço à parte (a curva e as pontas mudavam nas emendas e a troca de cor aparecia em degraus). */
  _geo: new WeakMap(),
  geo(e) {
    let g = this._geo.get(e); if (g && g.pts === e.pts) return g;
    const P = inkPts(e), kind = penKind(e), r = penRadii(P, e.width, kind), q = Array.from(P); for (let i = 0; i < r.length; i++) q[i * 3 + 2] = r[i];
    const sp = splinePts(q), n = sp.length / 3, d = new Float32Array(n); let same = true;
    for (let i = 1; i < n; i++) { d[i] = d[i - 1] + Math.hypot(sp[i * 3] - sp[i * 3 - 3], sp[i * 3 + 1] - sp[i * 3 - 2]); if (Math.abs(sp[i * 3 + 2] - sp[2]) > 1e-6) same = false; }
    g = { pts: e.pts, sp, d, n, same, k: 1 }; const L = this.len(P); if (L > 0.01 && d[n - 1] > 0.01) g.k = d[n - 1] / L; /* v1.42.14: ponto (comprimento 0) dava 0/0 → cor NaN → preto */ this._geo.set(e, g); return g;
  },
  draw(ctx, e) {
    const f = e.fade, o = f.o || 0, kind = penKind(e);
    if (kind === 'fine' || kind === 'calli') return this.drawOld(ctx, e);
    const g = this.geo(e), { sp, d, n } = g, band = Math.max(0.4, f.p / 64);
    ctx.globalAlpha = e.opacity ?? 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const piece = (s, t) => { /* pontos s..t da curva, cor no meio do pedaço (distância medida no traço original) */
      ctx.fillStyle = ctx.strokeStyle = this.mix(f.c, (o + (d[s] + d[t]) / 2 / g.k) / f.p);
      if (g.same) { const p = new Path2D(); p.moveTo(sp[s * 3], sp[s * 3 + 1]); for (let i = s + 1; i <= t; i++) p.lineTo(sp[i * 3], sp[i * 3 + 1]); if (d[t] - d[s] < 0.01) p.lineTo(sp[s * 3] + 0.01, sp[s * 3 + 1]); /* ponto: traço de tamanho zero o navegador ignora */ ctx.lineWidth = sp[2] * 2; ctx.stroke(p); }
      else { const q = sp.slice(s * 3, (t + 1) * 3), rr = []; for (let i = 2; i < q.length; i += 3) rr.push(q[i]); ctx.fill(buildRadiiPath(q, rr), 'nonzero'); }
    };
    let start = 0, cur = Math.floor((o + 0) / band);
    for (let i = 1; i < n; i++) { const b = Math.floor((o + d[i] / g.k) / band); if (b !== cur) { piece(start, i); start = i; cur = b; } }
    if (start < n - 1 || n === 1) piece(start, n - 1);
  },
  /* v1.42.15: formas (reta, retângulo, círculo, linha com cantos, seta…) feitas com a caneta em degradê também levam o degradê.
     Contorno da forma em pontos (na ordem do desenho), adensado a cada ~2 un., cortado em pedaços de p/64 como o traço. */
  shapeOutline(e) {
    const g = shapeGeom(e), cx = (g.x1 + g.x2) / 2, cy = (g.y1 + g.y2) / 2; let q;
    switch (e.kind) {
      case 'line': case 'arrow': q = [[e.x1, e.y1], [e.x2, e.y2]]; break;
      case 'rect': q = [[g.x1, g.y1], [g.x2, g.y1], [g.x2, g.y2], [g.x1, g.y2], [g.x1, g.y1]]; break;
      case 'ellipse': { q = []; const N = 96; for (let i = 0; i <= N; i++) { const t = -Math.PI / 2 + (i / N) * Math.PI * 2; q.push([cx + (g.w / 2) * Math.cos(t), cy + (g.h / 2) * Math.sin(t)]); } break; }
      case 'triangle': q = [[cx, g.y1], [g.x2, g.y2], [g.x1, g.y2], [cx, g.y1]]; break;
      case 'diamond': q = [[cx, g.y1], [g.x2, cy], [cx, g.y2], [g.x1, cy], [cx, g.y1]]; break;
      case 'path': q = pathSamples(e).map((v) => [v[0], v[1]]); break;
      case 'poly': { q = []; for (let i = 0; i < e.pts.length; i += 2) q.push([e.pts[i], e.pts[i + 1]]); if (e.closed && q.length) q.push(q[0]); break; }
      default: return null;
    }
    const out = [q[0]]; /* adensa: pedaços de cor também no meio de lados longos */
    for (let i = 1; i < q.length; i++) { const [x0, y0] = q[i - 1], [x1, y1] = q[i], m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2)); for (let j = 1; j <= m; j++) out.push([x0 + (x1 - x0) * j / m, y0 + (y1 - y0) * j / m]); }
    return out;
  },
  shapeLen(e) { const q = this.shapeOutline(e); let l = 0; if (q) for (let i = 1; i < q.length; i++) l += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return l; },
  drawShape(ctx, e) { /* chamado por drawElement depois do preenchimento; ctx já com globalAlpha/rot */
    const f = e.fade, o = f.o || 0, q = this.shapeOutline(e); if (!q || !q.length) return false;
    const n = q.length, d = new Float32Array(n); for (let i = 1; i < n; i++) d[i] = d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    const band = Math.max(0.4, f.p / 64), dash = e.dash && e.dash !== 'solid' ? dashPattern(e.dash, e.width) : null;
    ctx.lineWidth = e.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const piece = (s, t) => {
      ctx.strokeStyle = this.mix(f.c, (o + (d[s] + d[t]) / 2) / f.p); const p = new Path2D(); p.moveTo(q[s][0], q[s][1]); for (let i = s + 1; i <= t; i++) p.lineTo(q[i][0], q[i][1]);
      if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = d[s]; } ctx.stroke(p);
    };
    let start = 0, cur = Math.floor(o / band);
    for (let i = 1; i < n; i++) { const b = Math.floor((o + d[i]) / band); if (b !== cur) { piece(start, i); start = i; cur = b; } }
    if (start < n - 1) piece(start, n - 1);
    if (e.kind === 'arrow') { ctx.setLineDash([]); ctx.strokeStyle = this.mix(f.c, (o + d[n - 1]) / f.p); const a = Math.atan2(e.y2 - e.y1, e.x2 - e.x1), L = arrowHeadLen(e), h = new Path2D();
      h.moveTo(e.x2 - L * Math.cos(a - 0.45), e.y2 - L * Math.sin(a - 0.45)); h.lineTo(e.x2, e.y2); h.lineTo(e.x2 - L * Math.cos(a + 0.45), e.y2 - L * Math.sin(a + 0.45)); ctx.stroke(h); }
    return true;
  },
  /* endDraw de forma: grava o degradê e avança a posição pelo comprimento do contorno */
  endShape(a, sh) {
    if (!a.fade || sh.type !== 'shape') return sh; sh = { ...sh, fade: { c: a.fade.c, p: a.fade.p, o: Math.round(a.fade.o * 10) / 10 } };
    const cyc = a.fade.p * a.fade.c.length; a.fadeDef.o = (a.fade.o + this.shapeLen(sh)) % cyc; Store.saveSettings(); return sh;
  },
  /* caneta fina/caligrafia: pedaços como antes (agora de 1/48 da troca) */
  drawOld(ctx, e) {
    const P = e.pts, n = P.length / 3, f = e.fade, band = Math.max(0.75, f.p / 48);
    const { fade, rot, ...base } = e;
    const seg = (s, t, d) => drawElement(ctx, { ...base, color: this.mix(f.c, d / f.p), pts: P.slice(s * 3, (t + 1) * 3) });
    let d = f.o || 0, start = 0, cur = Math.floor(d / band);
    for (let i = 1; i < n; i++) {
      d += Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2]);
      const b = Math.floor(d / band); if (b !== cur) { seg(start, i, (cur + 0.5) * band); start = i; cur = b; }
    }
    if (start < n - 1 || n === 1) seg(start, n - 1, (cur + 0.5) * band);
  },
  /* ===== v2.43.0: degradê ATRAVESSANDO o item (molduras, textos, tabelas e formas fechadas): fade = { c, lin: 1, a } — a = direção em graus
     (0 = para o lado, 45 = diagonal, 90 = para baixo). Calculado pela caixa na hora de desenhar: acompanha mover, girar e redimensionar. ===== */
  DIRS: [[0, 'Lado'], [45, 'Diagonal'], [90, 'Para baixo']],
  READY: [['#0f5f73', '#2dd4bf'], ['#1d4ed8', '#22d3ee'], ['#15803d', '#a3e635'], ['#b91c1c', '#f59e0b'], ['#be185d', '#fb923c'], ['#111827', '#64748b']],
  lin(c, a = 45) { return { c: c.slice(), lin: 1, a }; },
  /* a cor do mesmo degradê num ponto (para quem não sabe desenhar degradê) */
  at(f, x, y, w, h) {
    const r = ((f.a || 0) * Math.PI) / 180, dx = Math.cos(r), dy = Math.sin(r), k = Math.max(0.5, (Math.abs(w * dx) + Math.abs(h * dy)) / 2), cx = x + w / 2, cy = y + h / 2, C = f.c.map((c) => { const v = NatInk.argb(c); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }), n = C.length - 1;
    return (px, py) => { const t = clamp(((px - cx) * dx + (py - cy) * dy) / (2 * k) + 0.5, 0, 1) * n, i = Math.min(n - 1, Math.floor(t)), u = t - i; return '#' + C[i].map((v, q) => Math.round(v + (C[i + 1][q] - v) * u).toString(16).padStart(2, '0')).join(''); };
  },
  grad(ctx, f, x, y, w, h) { /* mesma conta do linear-gradient do CSS: a caixa de digitar fica igual à folha */
    const r = (f.a || 0) * Math.PI / 180, dx = Math.cos(r), dy = Math.sin(r), k = Math.max(0.5, (Math.abs(w * dx) + Math.abs(h * dy)) / 2), cx = x + w / 2, cy = y + h / 2;
    const g = ctx.createLinearGradient(cx - dx * k, cy - dy * k, cx + dx * k, cy + dy * k); f.c.forEach((c, i) => g.addColorStop(f.c.length > 1 ? i / (f.c.length - 1) : 0, c)); return g;
  },
  cssLin(f) { return `linear-gradient(${(f.a || 0) + 90}deg, ${f.c.join(', ')})`; },
  shapeGrad(ctx, e) { const b = e.kind === 'poly' || e.kind === 'path' ? elBBox(e) : rawBox(e); return this.grad(ctx, e.fade, b.x, b.y, b.w, b.h); },
  closed(e) { return e.type === 'shape' && (['rect', 'ellipse', 'triangle', 'diamond'].includes(e.kind) || (e.kind === 'poly' && !!e.closed)); },
  /* id do degradê com estas cores (cria se não houver) */
  ensure(c) { const h = this.idFor(c); if (h) return h; const id = this.create(); Object.assign(this.get(id), { c: c.slice(), p: 60 }); return id; },
  /* v2.57.0 (pedido dele): aba Degradê nos mesmos cartões da Paleta: Grupo atual, Recentes, Outros grupos e Sugestões. cur() = fade do item ou null;
     pick(fade | null) aplica. Tocar no que já está em uso abre a edição das cores. o: len = oferece "Contorno" (as cores correm pela linha);
     dirs = direção; a = direção inicial; close = fecha ao escolher. card(título, bolinhas, classe) vem do colorPop */
  picker(cur, pick, { len = false, dirs = true, a = 45, close = false } = {}, card) {
    const box = el('div', { class: 'fd-pick' }), key = (c) => c.join().toLowerCase(), dir = () => { const f = cur(); return f ? (f.lin ? f.a || 0 : f.o != null && !close ? 'len' : a) : a; };
    const go = (c, d = dir()) => { pushRecentFade(c); if (close) closePop(); pick(d === 'len' ? { c: c.slice(), p: Math.max(10, (this.get(this.idFor(c)) || {}).p || 200), o: 0 } : this.lin(c, d)); if (!close) draw(); };
    const edit = async (id, isNew) => { const T = Editor.textEl, d = dir(); closePop(); if (T) Editor._rtHold = true; const r = await this.edit(id); if (T) Editor._rtHold = false; if (r === 'del') { if (isNew) delete this.all()[id]; else this.purge(id); } else { const c = this.get(id).c; pushRecentFade(c); pick(d === 'len' ? { c: c.slice(), p: Math.max(10, this.get(id).p || 200), o: 0 } : this.lin(c, d)); } Store.saveSettings(); };
    const own = (c) => { const id = this.idFor(c); if (id) return edit(id); const n = this.create(); this.get(n).c = c.slice(); edit(n, true); }; /* sugestão: editar cria um seu */
    const dot = (c, k) => { const on = key(c) === k; return el('button', { class: 'cdot cpk-fade' + (on ? ' sel' : ''), style: { background: this.css({ c }) }, title: on ? 'Mudar as cores deste degradê' : 'Degradê', 'aria-label': on ? 'Mudar as cores deste degradê' : 'Degradê ' + c.join(' '), 'aria-pressed': String(on), onclick: () => (on ? own(c) : go(c)) }); };
    const draw = () => {
      const sc = box.parentNode, y = sc ? sc.scrollTop : 0, f = cur(), k = f ? key(f.c) : '', seen = new Set(), uniq = (L) => L.filter((c) => c && c.length > 1 && !seen.has(key(c)) && seen.add(key(c))), all = this.all();
      const G = uniq((UI.colorList ? UI.colorList('pen') : []).filter((c) => this.isKey(c)).map((c) => (all[this.idOf(c)] || {}).c)), mine = new Set(seen); let gn = ''; try { gn = UI.group().name; } catch (_) { /* sem grupo */ }
      const R = recentFades(), O = uniq(Object.values(all).map((x) => x && x.c)), S = [...this.READY, ...(typeof Groups !== 'undefined' ? Groups.C.map((x) => [x[1], x[2]]) : [])].filter((c) => !mine.has(key(c)) && !O.some((x) => key(x) === key(c)));
      const top = el('div', { class: 'fd-top' }, el('button', { class: 'fd-b' + (f ? '' : ' on'), 'aria-pressed': String(!f), onclick: () => { if (close) closePop(); pick(null); if (!close) draw(); } }, el('i', { class: 'fr-c fr-none' }), 'Sem degradê'), el('button', { class: 'fd-b', onclick: () => edit(this.create(), true) }, iconEl('plus'), 'Novo'), f ? el('button', { class: 'fd-b', onclick: () => own(f.c) }, iconEl('pen'), 'Editar') : null);
      box.replaceChildren(...[top, f && dirs ? UI.seg([...this.DIRS, ...(len ? [['len', 'Contorno']] : [])], dir(), (d) => { pick(d === 'len' ? { c: f.c.slice(), p: 200, o: 0 } : this.lin(f.c, d)); draw(); }) : null,
        G.length ? card(['Grupo atual', gn], G.map((c) => dot(c, k)), 'grp') : null, R.length ? card(['Recentes'], R.map((c) => dot(c, k)), 'rec') : null,
        f && !seen.has(k) && !R.some((c) => key(c) === k) && !S.some((c) => key(c) === k) ? card(['Deste item'], [dot(f.c, k)], '') : null, S.length ? card(['Sugestões'], S.map((c) => dot(c, k)), '') : null, O.length ? card(['Outros grupos'], O.map((c) => dot(c, k)), '') : null].filter(Boolean)); if (sc) sc.scrollTop = y;
    };
    box.addEventListener('mousedown', (ev) => ev.preventDefault()); draw(); return box;
  },
  idFor(c) { const k = c.join().toLowerCase(), f = Object.entries(this.all()).find(([, x]) => x && x.c && x.c.join().toLowerCase() === k); return f ? f[0] : null; },
  /* aba "Degradê" da janela de cor para os itens selecionados (v2.54: antes também havia um botão próprio na barra); null = nada aqui aceita degradê */
  selOpts() {
    const E = Editor.selElements().filter((e) => Editor.fadeable(e)); if (!E.length) return null;
    return { cur: () => (Editor.selElements().find((e) => Editor.fadeable(e) && e.fade) || {}).fade || null, pick: (f) => Editor.fadeTo(f), o: { len: E.some((e) => this.closed(e)), dirs: E.some((e) => e.type === 'text' || e.type === 'table' || this.closed(e)), a: E[0].type === 'text' ? 0 : 45 } };
  },
  /* janela de configurar um degradê */
  async edit(id, onChange) {
    const f = this.get(id); if (!f) return;
    const prev = el('canvas', { class: 'fd-prev', width: 760, height: 120 });
    const paintPrev = () => {
      const g = prev.getContext('2d'); g.clearRect(0, 0, 760, 120); g.save(); g.scale(2, 2);
      if (f.m === 'stroke') { let k = 0; for (let x = 20; x < 360; x += 34, k++) { g.fillStyle = this.mix(f.c, k / Math.max(1, f.s || 3)); g.beginPath(); g.arc(x, 30, 11, 0, Math.PI * 2); g.fill(); } }
      else { const pts = []; for (let x = 12; x <= 368; x += 2) pts.push(x, 30 + Math.sin(x / 18) * 14, 0.5); drawElement(g, { type: 'stroke', tool: 'pen', pen: 'ball', width: 5, color: f.c[0], pts, fade: { c: f.c, p: Math.max(10, f.p || 200), o: 0 } }); }
      g.restore();
    };
    const chips = el('div', { class: 'fd-chips' });
    const paintChips = () => {
      chips.innerHTML = '';
      f.c.forEach((c, i) => {
        const b = el('button', { class: 'fd-chip', style: { background: c }, title: 'Trocar esta cor', onclick: () => colorPop(b, c, (nc) => { f.c[i] = nc; changed(); }, PALETTE, { alpha: true }) });
        if (f.c.length > 2) b.append(el('span', { class: 'xbadge', onclick: (ev) => { ev.stopPropagation(); f.c.splice(i, 1); changed(); } }, '×'));
        chips.append(b);
      });
      if (f.c.length < 8) { const add = el('button', { class: 'cbtn addb fd-add', title: 'Adicionar cor' }); add.innerHTML = icon('plus'); add.onclick = () => colorPop(add, f.c[f.c.length - 1], (nc) => { f.c.push(nc); changed(); }, PALETTE, { alpha: true }); chips.append(add); }
    };
    const speed = el('div', {});
    const paintSpeed = () => {
      speed.innerHTML = '';
      speed.append(f.m === 'stroke'
        ? UI.slider('Traços para trocar de cor', 1, 12, 1, f.s || 3, (v) => { f.s = v; f.n = 0; changed(true); }, (v) => (v === 1 ? '1 (a cada traço)' : String(v)))
        : UI.slider('Tamanho de cada troca', 20, 800, 10, f.p || 200, (v) => { f.p = v; changed(true); }, (v) => (v < 120 ? v + ' · rápido' : v > 400 ? v + ' · lento' : String(v))));
    };
    const changed = (keepChips) => { if (!keepChips) paintChips(); paintPrev(); Store.saveSettings(); onChange && onChange(); };
    const mode = UI.seg([['len', 'Dentro do traço'], ['stroke', 'Uma cor por traço/letra']], f.m || 'len', (v) => { f.m = v; paintSpeed(); changed(true); });
    const body = el('div', { class: 'fd-edit' }, prev, el('p', { class: 'lbl-sm' }, 'Cores (na ordem em que vão aparecer; depois da última volta para a primeira):'), chips,
      el('p', { class: 'lbl-sm' }, 'Como alternar:'), mode, speed,
      el('p', { class: 'lbl-sm muted' }, '"Dentro do traço": a cor muda aos poucos enquanto você escreve e continua no traço seguinte. "Uma cor por traço/letra": cada traço sai de uma cor, mudando aos poucos de um para o outro.'));
    paintChips(); paintSpeed(); paintPrev();
    const r = await openModal({ title: 'Cor em degradê', body, buttons: [{ label: 'Excluir', cls: 'ghost danger', value: 'del' }, { label: 'Pronto', cls: 'primary', value: true }] });
    if (r === 'del') return 'del';
    return true;
  },
  /* v1.11.4: excluir tira a bolinha de TODAS as listas (outros grupos ficavam com uma bolinha cinza) */
  purge(id) {
    const key = 'fade:' + id, S = Store.settings;
    const walk = (o) => { if (Array.isArray(o)) { for (let i = o.length - 1; i >= 0; i--) if (o[i] === key) o.splice(i, 1); else walk(o[i]); } else if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k]); };
    walk(S.presetGroups); walk(S.colorPresets); delete this.all()[id];
  },
  create(firstColor) {
    let id = 'f' + uid().slice(0, 8); while (this.all()[id]) id = 'f' + uid(); /* v2.54: vários no mesmo instante tinham o mesmo id */
    this.all()[id] = { c: [firstColor && !this.isKey(firstColor) ? firstColor : '#7c3aed', '#e11d48', '#2563eb'], m: 'len', p: 200, s: 3, o: 0, n: 0 };
    return id;
  },
};
