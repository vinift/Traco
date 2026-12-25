'use strict';
/* ===== v2.47: ímã das linhas retas (pedido de 25/12/2026: "travam em 15°; quero qualquer ângulo, com preferência pelos bons, e que se ajustem às linhas
   já feitas") =====
   Vale para a reta de segurar a caneta, "Sempre linhas retas", linha e seta da ferramenta de formas, ponta de linha editada e marca-texto reto (só ângulo).
   • Antes (snapAngle): grudava a até 8° de cada múltiplo de 15°, e entre dois deles o mais longe é 7,5°: nunca ficava livre.
   • mag(): o ímã é contínuo. Até T a ponta fica no alvo; de T a T + C ela alcança a caneta; depois, livre. Todo ângulo é alcançável e nada pula.
   • Ângulos: ANG (peso = força). Direções das linhas perto também puxam (paralela e perpendicular).
   • Pontas: ponta de outra linha; parar EM CIMA de outra linha sem perder o ângulo; começar e acabar junto com as paralelas.
   Medidas em px de tela, no alto: é ali que se deixa mais forte ou mais fraco. Ajustes: S.angleSnap (ângulos) e S.shapeConnect (outras linhas). */
const LineSnap = {
  ANG: [[0, 1.25], [90, 1.25], [45, 0.9], [135, 0.9], [30, 0.7], [60, 0.7], [120, 0.7], [150, 0.7]], REF: 0.9,
  DEG: 3.2, TMIN: 5, TMAX: 22, /* folga do ângulo na ponta: 3,2° da linha, entre 5 e 22 px */
  PT: { T: 11, C: 8 }, ON: { T: 8, C: 6 }, END: { T: 6, C: 5 }, START: 12, NEAR: 260,
  mag(d, T, C) { const a = Math.abs(d); return a <= T ? 0 : a < T + C ? (Math.sign(d) * (a - T) * (T + C)) / C : d; },
  /* linhas da página que servem de referência (montado 1× por gesto) */
  prep(E, pi, { skip, only } = {}) {
    const S = Store.settings, L = { z: E.cam.z, ang: S.angleSnap !== false, pts: !only && S.shapeConnect !== false, P: [], G: [], R: null, k: '', on: false, g: null }, page = E.note && E.note.pages[pi]; if (!L.pts || !page) return L;
    const els = page.elements.filter((e) => e.id !== skip && !uiTag(e) && !e.bucket), T = shapeSnapTargets(els, skip); for (const p of T.pts) L.P.push([p[0], p[1]]); for (const s of T.segs) L.G.push([s[0], s[1], s[2], s[3]]);
    for (const e of els) if (e.type === 'stroke') { const s = this.straight(e); if (s) { L.G.push(s); L.P.push([s[0], s[1]], [s[2], s[3]]); } } else if (e.type === 'table') { const x = e.x + e.w, y = e.y + e.h; L.G.push([e.x, e.y, x, e.y], [x, e.y, x, y], [e.x, y, x, y], [e.x, e.y, e.x, y]); L.P.push([e.x, e.y], [x, e.y], [x, y], [e.x, y]); }
    return L;
  },
  /* traço de caneta que é uma reta (≥ 60 un.; perna de letra fica de fora) */
  straight(e) {
    if (e.tool === 'highlighter' || e.syn || !e.pts || e.pts.length < 6) return null; const p = e.pts, n = p.length, x1 = p[0], y1 = p[1], dx = p[n - 3] - x1, dy = p[n - 2] - y1, l = Math.hypot(dx, dy); if (l < 60) return null;
    const tol = Math.max(2, l * 0.02); for (let i = 3; i < n; i += 3) if (Math.abs((p[i] - x1) * dy - (p[i + 1] - y1) * dx) / l > tol) return null; return [x1, y1, p[n - 3], p[n - 2]];
  },
  /* começo da linha: gruda numa ponta ou em cima de uma linha */
  start(L, x, y) {
    L.on = false; if (!L.pts) return [x, y]; let b = null, bd = this.START / L.z; for (const p of L.P) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = p; } }
    if (!b) { bd = this.ON.T / L.z; for (const s of L.G) { const q = this.foot(s, x, y), d = Math.hypot(q[0] - x, q[1] - y); if (q[2] >= 0 && q[2] <= 1 && d < bd) { bd = d; b = q; } } } if (b) L.on = true; return b ? [b[0], b[1]] : [x, y];
  },
  foot(s, x, y) { const dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy || 1, t = ((x - s[0]) * dx + (y - s[1]) * dy) / l2; return [s[0] + dx * t, s[1] + dy * t, t]; },
  /* diferença entre duas direções de reta (−90°…90°) */
  turn(a, b) { let d = (a - b) % Math.PI; if (d > Math.PI / 2) d -= Math.PI; if (d < -Math.PI / 2) d += Math.PI; return d; },
  /* a ponta pedida (px, py) com o começo (sx, sy) → {x1, y1, x2, y2}; L.g = o que desenhar */
  tip(L, sx, sy, px, py) {
    const z = L.z, dx = px - sx, dy = py - sy, len = Math.hypot(dx, dy), out = { x1: sx, y1: sy, x2: px, y2: py }; L.g = null; if (len * z < 8) return out; const a = Math.atan2(dy, dx), T0 = clamp(len * z * Math.tan((this.DEG * Math.PI) / 180), this.TMIN, this.TMAX); let m = null;
    /* 1) direção */
    if (L.ang || L.pts) {
      const put = (t, w, key, ref) => { const d = this.turn(a, t), off = len * Math.sin(d) * z, T = T0 * w, C = T * 0.9; if (Math.abs(off) >= T + C) return; const r = Math.abs(off) / (T + C) - (L.k === key ? 0.12 : 0) - (ref ? 0 : 0.02); if (!m || r < m.r) m = { t, d, off, T, C, r, key, ref }; };
      if (L.ang) for (const [g, w] of this.ANG) put((g * Math.PI) / 180, w, 'a' + g);
      if (L.pts) for (const s of this.refs(L, sx, sy)) { const t = s[4]; if (L.ang && this.ANG.some(([g]) => Math.abs(this.turn(t, (g * Math.PI) / 180)) < 0.021)) continue; put(t, this.REF, 'p' + s[5], s); put(t + Math.PI / 2, this.REF, 'q' + s[5], s); }
    }
    const exact = !!m && Math.abs(m.off) <= m.T; let ux = dx / len, uy = dy / len, s0 = len, X = px, Y = py;
    if (m) { ux = Math.cos(m.t); uy = Math.sin(m.t); if (ux * dx + uy * dy < 0) { ux = -ux; uy = -uy; } s0 = dx * ux + dy * uy; const o = (dx * -uy + dy * ux) * z, q = this.mag(o, m.T, m.C) / z; X = sx + ux * s0 - uy * q; Y = sy + uy * s0 + ux * q; if (!exact) { const l = Math.hypot(X - sx, Y - sy) || 1; ux = (X - sx) / l; uy = (Y - sy) / l; s0 = l; } }
    const G = { ref: exact && m.ref ? m.ref : null, deg: null, pt: null, al: null }; let key = exact ? m.key : '';
    if (exact && !m.ref) { const g = +m.key.slice(1); G.deg = g % 90 ? Math.min(g, 180 - g) : null; }
    if (L.pts) {
      /* 2) ponta de outra linha: ganha do ângulo quando a caneta está mais perto dela */
      let b = null, bd = this.PT.T + this.PT.C; for (const p of L.P) { if (Math.hypot(p[0] - sx, p[1] - sy) * z < 10) continue; const d = Math.hypot(p[0] - px, p[1] - py) * z; if (d < bd) { bd = d; b = p; } }
      if (b) { const side = Math.abs((b[0] - sx) * -uy + (b[1] - sy) * ux) * z, free = Math.hypot(X - px, Y - py) * z; if (bd <= this.PT.T && (!exact || side < 1.5 || bd < free + 3)) { L.k = 'P'; L.g = { ...G, ref: null, deg: null, pt: b }; return { ...out, x2: b[0], y2: b[1] }; } if (!exact && bd > this.PT.T) { const f = this.mag(bd, this.PT.T, this.PT.C) / bd; X = b[0] + (px - b[0]) * f; Y = b[1] + (py - b[1]) * f; L.k = key; L.g = G; return { ...out, x2: X, y2: Y }; } }
      /* 3) ao longo da linha: parar em cima de outra; com direção exata, acabar junto com uma paralela */
      let c = null; const at = (s, q, mk) => { const d = Math.abs(s - s0) * z; if (s * z > 12 && d < q.T + q.C && (!c || d + mk.pen < c.d + c.pen)) c = { s, d, q, ...mk }; };
      for (const s of L.G) { const ex = s[2] - s[0], ey = s[3] - s[1], el = Math.hypot(ex, ey), den = ux * ey - uy * ex; if (!el || Math.abs(den) / el < 0.2) continue; const wx = s[0] - sx, wy = s[1] - sy, k = (wx * ey - wy * ex) / den, t = (wx * uy - wy * ux) / den, over = 4 / z / el; if (t >= -over && t <= 1 + over) at(k, this.ON, { pen: 0, seg: s }); }
      if (exact) for (const r of this.refs(L, sx, sy)) if (Math.abs(this.turn(r[4], m.t)) < 0.03) for (const e of [[r[0], r[1]], [r[2], r[3]]]) at((e[0] - sx) * ux + (e[1] - sy) * uy, this.END, { pen: 2, end: e });
      if (c) { const d = this.mag((s0 - c.s) * z, c.q.T, c.q.C) / z, s = c.s + d; X += ux * (s - s0); Y += uy * (s - s0); if (!d) { if (c.seg) { G.pt = [X, Y]; G.seg = c.seg; } else G.al = c.end; } }
      /* começo alinhado com o das paralelas (só se ele não está preso em nada) */
      if (exact && !L.on) { let b1 = null, d1 = this.END.T / z; for (const r of this.refs(L, sx, sy)) if (Math.abs(this.turn(r[4], m.t)) < 0.03) for (const e of [[r[0], r[1]], [r[2], r[3]]]) { const k = (e[0] - sx) * ux + (e[1] - sy) * uy; if (Math.abs(k) < d1) { d1 = Math.abs(k); b1 = [k, e]; } } if (b1) { out.x1 = sx + ux * b1[0]; out.y1 = sy + uy * b1[0]; G.al1 = b1[1]; } }
    }
    L.k = key; L.g = G; return { ...out, x2: X, y2: Y };
  },
  /* linhas mais perto do começo (até 12), com a direção de cada uma */
  refs(L, sx, sy) {
    if (L.R && L.rx === sx && L.ry === sy) return L.R; L.rx = sx; L.ry = sy; const z = L.z;
    return (L.R = L.G.map((s, i) => { const l = Math.hypot(s[2] - s[0], s[3] - s[1]), q = this.foot(s, sx, sy), t = clamp(q[2], 0, 1), d = Math.hypot(s[0] + (s[2] - s[0]) * t - sx, s[1] + (s[3] - s[1]) * t - sy); return [...s, Math.atan2(s[3] - s[1], s[2] - s[0]), i, l, d]; }).filter((s) => s[6] * z >= 36 && s[7] * z <= this.NEAR).sort((a, b) => a[7] - b[7]).slice(0, 12));
  },
  /* o que ele grudou: a linha de referência acesa, uma bolinha na ponta, o tracejado do alinhamento e o ângulo */
  draw(c, L, sh) {
    const g = L && L.g; if (!g || !sh) return; const px = 1 / L.z; c.save(); c.lineCap = 'round'; c.globalAlpha = 1;
    for (const s of [g.ref, g.seg]) if (s) { c.strokeStyle = UI_ACCA(0.55); c.lineWidth = 2 * px; c.setLineDash([]); c.beginPath(); c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); c.stroke(); }
    c.strokeStyle = UI_ACCA(0.8); c.lineWidth = 1.2 * px; c.setLineDash([4 * px, 4 * px]); for (const [e, x, y] of [[g.al, sh.x2, sh.y2], [g.al1, sh.x1, sh.y1]]) if (e) { c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(x, y); c.stroke(); } c.setLineDash([]);
    if (g.pt) { c.fillStyle = UI_ACCA(0.9); c.beginPath(); c.arc(g.pt[0], g.pt[1], 4.5 * px, 0, 7); c.fill(); }
    if (g.deg) { const dx = sh.x2 - sh.x1, dy = sh.y2 - sh.y1, l = Math.hypot(dx, dy) || 1; Align.pill(c, px, g.deg + '°', sh.x2 + (dx / l) * 26 * px, sh.y2 + (dy / l) * 26 * px, 'c'); } c.restore();
  },
};
