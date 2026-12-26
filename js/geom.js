'use strict';
/* ===== Geometria, traços e elementos ===== */
const _bboxCache = new WeakMap();
/* caminhos de desenho (Path2D) guardados com limite: numa nota de 36 mil traços eles chegavam a ~500 MB de memória
   e derrubavam o app. Os blocos já guardam a imagem pronta, então basta manter os caminhos usados por último. */
const PathLRU = {
  map: new Map(), cost: 0, max: 1600000, // ~1,6 milhão de números de pontos (≈ 3–4 mil traços longos)
  get(e) { const v = this.map.get(e); if (!v) return null; this.map.delete(e); this.map.set(e, v); return v.p; },
  set(e, p) { const c = (e.pts ? e.pts.length : 60) + 40; this.map.set(e, { p, c }); this.cost += c; if (this.cost > this.max) this.trim(); },
  trim() { for (const [k, v] of this.map) { if (this.cost <= this.max * 0.8) break; this.map.delete(k); this.cost -= v.c; } },
  clear() { this.map.clear(); this.cost = 0; },
};
const _pathCache = PathLRU;
const _textCache = new WeakMap();
const measureCtx = document.createElement('canvas').getContext('2d');

function penRadius(w, p) { return (w / 2) * (0.35 + 1.3 * clamp(p, 0, 1)); }

/* Contorno do traço da caneta: cadeia de "cápsulas" (círculos + trapézios tangentes) com mesma orientação */
function addCapsule(path, x1, y1, r1, x2, y2, r2) {
  const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
  if (d < Math.abs(r1 - r2) || d < 0.01) return;
  const th = Math.atan2(dy, dx), al = Math.acos(clamp((r1 - r2) / d, -1, 1));
  const a1 = th + al, a2 = th - al;
  const P = [
    [x1 + r1 * Math.cos(a1), y1 + r1 * Math.sin(a1)], [x2 + r2 * Math.cos(a1), y2 + r2 * Math.sin(a1)],
    [x2 + r2 * Math.cos(a2), y2 + r2 * Math.sin(a2)], [x1 + r1 * Math.cos(a2), y1 + r1 * Math.sin(a2)],
  ];
  let area = 0; for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) P.reverse();
  path.moveTo(P[0][0], P[0][1]); for (let i = 1; i < 4; i++) path.lineTo(P[i][0], P[i][1]); path.closePath();
}
function addCircle(path, x, y, r) { path.moveTo(x + r, y); path.arc(x, y, r, 0, Math.PI * 2, false); path.closePath(); }

/* ---------- Estabilização ---------- */
// nível 0–10 por tipo de caneta (esferográfica mais firme por padrão) e um para o marca-texto
/* v0.37.1: escala 0–20 (11–20 = estabilização forte, para círculos e retas); padrão 10 em todas as canetas */
const STAB_MAX = 20, STAB_DEFAULT = {};
function stabLevel(tool, pen) {
  const S = Store.settings, old = S.stabilizer != null ? Math.round(S.stabilizer * 10) : 10;
  if (tool === 'highlighter') return clamp(S.stabHl ?? old, 0, STAB_MAX);
  const v = (S.stabPen || {})[pen]; return clamp(v ?? STAB_DEFAULT[pen] ?? old, 0, STAB_MAX);
}
function smoothStroke(pts, s) { // passadas de média [1/4 1/2 1/4] em x e y, mantendo início e fim
  const n = pts.length / 3, passes = Math.round(clamp(s, 0, 1) * 4); if (n < 4 || !passes) return pts;
  for (let k = 0; k < passes; k++) {
    let px = pts[0], py = pts[1];
    for (let i = 1; i < n - 1; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1];
      pts[i * 3] = px * 0.25 + x * 0.5 + pts[(i + 1) * 3] * 0.25; pts[i * 3 + 1] = py * 0.25 + y * 0.5 + pts[(i + 1) * 3 + 1] * 0.25;
      px = x; py = y;
    }
  }
  return pts;
}
function splinePts(pts) { // Catmull-Rom: insere pontos nas curvas para o contorno não ficar quebrado
  const n = pts.length / 3; if (n < 3) return pts;
  const out = [];
  for (let i = 0; i < n - 1; i++) {
    const i0 = Math.max(0, i - 1), i2 = i + 1, i3 = Math.min(n - 1, i + 2);
    const x0 = pts[i0 * 3], y0 = pts[i0 * 3 + 1], x1 = pts[i * 3], y1 = pts[i * 3 + 1], p1 = pts[i * 3 + 2], x2 = pts[i2 * 3], y2 = pts[i2 * 3 + 1], p2 = pts[i2 * 3 + 2], x3 = pts[i3 * 3], y3 = pts[i3 * 3 + 1];
    out.push(x1, y1, p1);
    const segs = Math.min(8, Math.floor(Math.hypot(x2 - x1, y2 - y1) / 1.2));
    for (let j = 1; j < segs; j++) {
      const t = j / segs, t2 = t * t, t3 = t2 * t;
      const cx = 0.5 * (2 * x1 + (-x0 + x2) * t + (2 * x0 - 5 * x1 + 4 * x2 - x3) * t2 + (-x0 + 3 * x1 - 3 * x2 + x3) * t3);
      const cy = 0.5 * (2 * y1 + (-y0 + y2) * t + (2 * y0 - 5 * y1 + 4 * y2 - y3) * t2 + (-y0 + 3 * y1 - 3 * y2 + y3) * t3);
      out.push(cx, cy, p1 + (p2 - p1) * t);
    }
  }
  out.push(pts[(n - 1) * 3], pts[(n - 1) * 3 + 1], pts[(n - 1) * 3 + 2]);
  return out;
}
/* ---------- Tipos de caneta ---------- */
const PEN_TYPES = [
  ['ball', 'Esferográfica', 'Espessura constante, não reage à pressão'],
  ['natural', 'Natural', 'Engrossa conforme a pressão da caneta'],
  ['fountain', 'Caneta-tinteiro', 'Afina nas pontas e nos movimentos rápidos'],
  ['calli', 'Caligrafia', 'Pena chanfrada: grossa ou fina conforme a direção'],
  ['brush', 'Pincel', 'Variação forte com a pressão, para lettering'],
  ['fine', 'Marcador fino', 'Espessura constante e pontas retas'],
];
function penKind(e) { return e.pen || 'natural'; } // traços antigos: comportamento natural (pressão)
function penRadii(pts, w, kind) {
  const n = pts.length / 3, r = new Array(n);
  if (kind === 'ball') { r.fill(w / 2); return r; }
  if (kind === 'natural') { for (let i = 0; i < n; i++) r[i] = penRadius(w, pts[i * 3 + 2]); return r; }
  const taperN = kind === 'brush' ? 9 : 6, tmin = kind === 'brush' ? 0.18 : 0.3;
  let sf = 1;
  for (let i = 0; i < n; i++) {
    const p = clamp(pts[i * 3 + 2], 0, 1);
    let base;
    if (kind === 'brush') base = (w / 2) * (0.1 + 1.55 * Math.pow(p, 1.3));
    else { // tinteiro: pressão moderada + velocidade (distância entre amostras)
      const d = i ? Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 1] - pts[i * 3 - 2]) : 0;
      const target = clamp(1.25 - 0.3 * (d / Math.max(w, 0.5)), 0.5, 1.2); sf += (target - sf) * 0.35;
      base = (w / 2) * (0.55 + 0.75 * p) * sf;
    }
    const t = Math.min(i, n - 1 - i), taper = n > 3 ? tmin + (1 - tmin) * Math.min(1, t / taperN) : 1;
    r[i] = Math.min(base * taper, (w / 2) * 1.65);
  }
  return r;
}
function buildRadiiPath(pts, r, path = new Path2D(), from = 0) {
  const n = pts.length / 3; if (!n) return path;
  let px = pts[from * 3], py = pts[from * 3 + 1], pr = r[from];
  if (from === 0) addCircle(path, px, py, pr);
  for (let i = from + 1; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1]; addCircle(path, x, y, r[i]); addCapsule(path, px, py, pr, x, y, r[i]); px = x; py = y; pr = r[i]; }
  return path;
}
/* caligrafia: a pena é um segmento inclinado (ângulo nib) arrastado ao longo do traço */
function buildCalliPath(pts, w, nibDeg = 45, path = new Path2D()) {
  const n = pts.length / 3; if (!n) return path;
  const a = -nibDeg * Math.PI / 180, cx = Math.cos(a), cy = Math.sin(a), hair = Math.max(0.25, w * 0.06);
  const half = (i) => (w / 2) * (0.8 + 0.5 * clamp(pts[i * 3 + 2], 0, 1));
  const quad = (P) => { let ar = 0; for (let k = 0; k < 4; k++) { const u = P[k], v = P[(k + 1) % 4]; ar += u[0] * v[1] - v[0] * u[1]; } if (Math.abs(ar) < 1e-6) return; if (ar < 0) P.reverse(); path.moveTo(P[0][0], P[0][1]); for (let k = 1; k < 4; k++) path.lineTo(P[k][0], P[k][1]); path.closePath(); };
  let x0 = pts[0], y0 = pts[1], h0 = half(0);
  quad([[x0 - cx * h0 - cy * hair, y0 - cy * h0 + cx * hair], [x0 + cx * h0 - cy * hair, y0 + cy * h0 + cx * hair], [x0 + cx * h0 + cy * hair, y0 + cy * h0 - cx * hair], [x0 - cx * h0 + cy * hair, y0 - cy * h0 - cx * hair]]);
  for (let i = 1; i < n; i++) {
    const x = pts[i * 3], y = pts[i * 3 + 1], h = half(i);
    quad([[x0 - cx * h0, y0 - cy * h0], [x0 + cx * h0, y0 + cy * h0], [x + cx * h, y + cy * h], [x - cx * h, y - cy * h]]);
    addCapsule(path, x0, y0, hair, x, y, hair); // traço fino mínimo quando o movimento é paralelo à pena
    x0 = x; y0 = y; h0 = h;
  }
  return path;
}
/* contorno (para preencher) ou linha (para o marcador fino) de um traço de caneta */
function penStrokePath(pts, w, kind, nib) {
  if (kind === 'fine') return buildPolyPath(pts);
  if (kind === 'calli') return buildCalliPath(splinePts(pts), w, nib ?? 45);
  const r = penRadii(pts, w, kind), q = pts.slice(); for (let i = 0; i < r.length; i++) q[i * 3 + 2] = r[i]; // raio calculado nos pontos reais (velocidade)
  let same = r.length > 0; for (let i = 1; i < r.length && same; i++) if (Math.abs(r[i] - r[0]) > 1e-6) same = false;
  const sp = splinePts(q);
  if (same) { // espessura constante (esferográfica, ou pressão igual — como as notas do Notewise): o contorno de círculos + cápsulas
    // é exatamente uma linha com pontas e juntas redondas. Desenhar assim dá o mesmo traço com uma fração da memória e do tempo.
    const path = new Path2D(), n = sp.length / 3; path.moveTo(sp[0], sp[1]);
    let moved = 0; for (let i = 1; i < n; i++) { path.lineTo(sp[i * 3], sp[i * 3 + 1]); moved += Math.abs(sp[i * 3] - sp[i * 3 - 3]) + Math.abs(sp[i * 3 + 1] - sp[i * 3 - 2]); }
    if (moved < 0.01) path.lineTo(sp[0] + 0.01, sp[1]); // ponto (pingo do i, dois-pontos): o navegador ignora traço de tamanho zero
    path.strokeW = r[0] * 2; return path;
  }
  const rr = []; for (let i = 2; i < sp.length; i += 3) rr.push(sp[i]);
  return buildRadiiPath(sp, rr);
}
function buildPolyPath(pts, path = new Path2D()) {
  const n = pts.length / 3; if (!n) return path;
  path.moveTo(pts[0], pts[1]);
  if (n === 1) { path.lineTo(pts[0] + 0.01, pts[1]); return path; }
  for (let i = 1; i < n - 1; i++) {
    const x = pts[i * 3], y = pts[i * 3 + 1], nx = pts[(i + 1) * 3], ny = pts[(i + 1) * 3 + 1];
    path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  path.lineTo(pts[(n - 1) * 3], pts[(n - 1) * 3 + 1]);
  let same = true; for (let i = 3; i < pts.length && same; i += 3) if (Math.abs(pts[i] - pts[0]) + Math.abs(pts[i + 1] - pts[1]) > 0.005) same = false;
  if (same) path.lineTo(pts[0] + 0.01, pts[1]); // todos os pontos no mesmo lugar: vira um pontinho visível
  return path;
}
function shapeGeom(e) {
  const x1 = Math.min(e.x1, e.x2), x2 = Math.max(e.x1, e.x2), y1 = Math.min(e.y1, e.y2), y2 = Math.max(e.y1, e.y2);
  return { x1, y1, x2, y2, w: x2 - x1, h: y2 - y1 };
}
function buildShapePath(e) {
  const p = new Path2D();
  const g = shapeGeom(e);
  switch (e.kind) {
    case 'line': p.moveTo(e.x1, e.y1); p.lineTo(e.x2, e.y2); break;
    case 'arrow': {
      p.moveTo(e.x1, e.y1); p.lineTo(e.x2, e.y2);
      const a = Math.atan2(e.y2 - e.y1, e.x2 - e.x1), L = arrowHeadLen(e);
      p.moveTo(e.x2 - L * Math.cos(a - 0.45), e.y2 - L * Math.sin(a - 0.45)); p.lineTo(e.x2, e.y2);
      p.lineTo(e.x2 - L * Math.cos(a + 0.45), e.y2 - L * Math.sin(a + 0.45)); break;
    }
    case 'rect': p.rect(g.x1, g.y1, g.w, g.h); break;
    case 'ellipse': p.ellipse((g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2, g.w / 2, g.h / 2, 0, 0, Math.PI * 2); break;
    case 'triangle': p.moveTo((g.x1 + g.x2) / 2, g.y1); p.lineTo(g.x2, g.y2); p.lineTo(g.x1, g.y2); p.closePath(); break;
    case 'diamond': p.moveTo((g.x1 + g.x2) / 2, g.y1); p.lineTo(g.x2, (g.y1 + g.y2) / 2); p.lineTo((g.x1 + g.x2) / 2, g.y2); p.lineTo(g.x1, (g.y1 + g.y2) / 2); p.closePath(); break;
    case 'path': { const q = pathSamples(e); p.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) p.lineTo(q[i][0], q[i][1]); break; }
    case 'poly': { const q = e.pts; p.moveTo(q[0], q[1]); for (let i = 2; i < q.length; i += 2) p.lineTo(q[i], q[i + 1]); if (e.closed) p.closePath();
      if (e.holes) for (const h of e.holes) { p.moveTo(h[0], h[1]); for (let i = 2; i < h.length; i += 2) p.lineTo(h[i], h[i + 1]); p.closePath(); } /* v2.25.3: buracos da lata de tinta (preencher com 'evenodd') */
      break; }
  }
  return p;
}
/* v2.61.2 (relato: "Letras redondas ficando com traços quadrados"): a letra que o app escreve (syn) vem dos modelos da Minha letra, guardados com poucos
   pontos (até 48 por traço), e entre pontos a menos de 2,4 unidades o splinePts não arredonda: com zoom viravam quinas. inkPts devolve os MESMOS pontos com
   outros no meio das curvas (um a cada ~5° de giro). Vale também para os sinais do atalho rápido (qg: números, letras, parêntese), feitos de arcos com poucos pontos. Só no desenho: a nota não muda, e o que já estava escrito também sai redondo. Bico de verdade (> 55°)
   continua bico. Tinteiro e pincel ficam de fora (a espessura deles depende do nº de pontos). Todo desenho de caneta usa inkPts(e), não e.pts */
const _inkCache = new WeakMap();
function inkPts(e) {
  const p = e.pts; if (!(e.syn || e.qg) || !p || p.length < 9 || e.pen === 'fountain' || e.pen === 'brush') return p; let q = _inkCache.get(p); if (!q) _inkCache.set(p, (q = roundPts(p))); return q;
}
function roundPts(p) {
  const P = []; for (let i = 0; i < p.length; i += 3) if (!P.length || Math.hypot(p[i] - P[P.length - 1][0], p[i + 1] - P[P.length - 1][1]) > 0.02) P.push([p[i], p[i + 1], p[i + 2]]);
  const n = P.length, m = n - 1; if (n < 3) return p; const D = [], L = [], T = [], G = []; /* D = direção e L = tamanho de cada pedaço; T = direção da curva no ponto [chegando, saindo]; G = giro no ponto */
  for (let i = 0; i < m; i++) { const x = P[i + 1][0] - P[i][0], y = P[i + 1][1] - P[i][1], l = Math.hypot(x, y); D.push([x / l, y / l]); L.push(l); }
  const unit = (x, y, d) => { const l = Math.hypot(x, y); return l > 1e-6 ? [x / l, y / l] : d; };
  for (let i = 1; i < m; i++) { const a = D[i - 1], b = D[i], g = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])); G[i] = g; if (g > 0.96) T[i] = [a, b]; else if (g < 0.35 && Math.max(L[i], L[i - 1]) > 4 * Math.min(L[i], L[i - 1])) { const t = L[i] > L[i - 1] ? b : a; T[i] = [t, t]; /* haste reta colada num arco: continua reta */ } else { const t = unit(a[0] * L[i] + b[0] * L[i - 1], a[1] * L[i] + b[1] * L[i - 1], b); T[i] = [t, t]; } } /* pedaço curto pesa mais: é o que melhor diz a direção ali */
  const end = (d, t) => { const k = 2 * (d[0] * t[0] + d[1] * t[1]); return unit(k * d[0] - t[0], k * d[1] - t[1], d); }; /* nas pontas a curva segue com o mesmo giro */
  T[0] = [D[0], G[1] > 0.96 ? D[0] : end(D[0], T[1][0])]; T[m] = [G[m - 1] > 0.96 ? D[m - 1] : end(D[m - 1], T[m - 1][1]), D[m - 1]]; const o = [];
  for (let i = 0; i < m; i++) {
    const A = P[i], B = P[i + 1], u = T[i][1], v = T[i + 1][0], l = L[i], ang = Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])), k = Math.max(Math.min(10, Math.ceil(ang / 0.085), Math.ceil(l / 0.05)), Math.ceil(l / 2.3), Math.min(40, Math.ceil(Math.sqrt((l * ang) / 0.016)))); /* l / 2.3: reta comprida também ganha pontos, senão o splinePts a entortava perto do canto (4, 5, 7, z, v) */ o.push(A[0], A[1], A[2]);
    for (let j = 1; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = (t3 - 2 * t2 + t) * l, c = 3 * t2 - 2 * t3, d = (t3 - t2) * l; o.push(a * A[0] + b * u[0] + c * B[0] + d * v[0], a * A[1] + b * u[1] + c * B[1] + d * v[1], A[2] + (B[2] - A[2]) * t); }
  }
  o.push(P[m][0], P[m][1], P[m][2]); return o;
}
function elPath(e) {
  let p = _pathCache.get(e); if (p) return p;
  if (e.type === 'stroke') p = e.tool === 'pen' ? penStrokePath(inkPts(e), e.width, penKind(e), e.nib) : buildPolyPath(e.pts);
  else if (e.type === 'shape') p = buildShapePath(e);
  _pathCache.set(e, p); return p;
}
const STICKY_PAD = 16; // textFont e layoutText ficam em richtext.js
function elBBox(e) {
  let b = _bboxCache.get(e); if (b) return b;
  if (e.type === 'stroke') {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (let i = 0; i < e.pts.length; i += 3) { const x = e.pts[i], y = e.pts[i + 1]; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
    const m = e.tool === 'pen' ? penRadius(e.width, 1) : e.width / 2;
    b = { x: x1 - m, y: y1 - m, w: x2 - x1 + 2 * m, h: y2 - y1 + 2 * m };
  } else if (e.type === 'shape') {
    let x1, y1, x2, y2;
    if (e.kind === 'poly' || e.kind === 'path') { x1 = y1 = Infinity; x2 = y2 = -Infinity; if (e.sm) for (const [x, y] of pathSamples(e)) { x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); } /* v2.60: a curva passa um pouco dos nós */ else for (let i = 0; i < e.pts.length; i += 2) { x1 = Math.min(x1, e.pts[i]); x2 = Math.max(x2, e.pts[i]); y1 = Math.min(y1, e.pts[i + 1]); y2 = Math.max(y2, e.pts[i + 1]); } }
    else { const g = shapeGeom(e); x1 = g.x1; y1 = g.y1; x2 = g.x2; y2 = g.y2; }
    const m = e.width / 2 + (e.kind === 'arrow' ? e.width * 4 : 0);
    b = { x: x1 - m, y: y1 - m, w: x2 - x1 + 2 * m, h: y2 - y1 + 2 * m };
  } else if (e.type === 'text' && e.folded) b = { x: e.x, y: e.y, w: STICKY_FOLD, h: STICKY_FOLD }; /* v1.8: post-it recolhido = símbolo */
  else if (e.type === 'text') { const L = layoutText(e); b = { x: e.x, y: e.y, w: txW(e, L), h: L.h }; if (e.frame && !e.sticky) { const m = (e.frame.pad ?? 8) + (e.frame.w || 0) / 2 + 1; b = { x: b.x - m, y: b.y - m, w: b.w + 2 * m, h: b.h + 2 * m }; } }
  else if (e.type === 'image') b = { x: e.x, y: e.y, w: e.w, h: e.h };
  else if (e.type === 'table') { const m = (e.bw || 1) / 2; b = { x: e.x - m, y: e.y - m, w: e.w + 2 * m, h: e.h + 2 * m }; }
  else if (e.bbox) b = e.bbox; else b = { x: e.x || 0, y: e.y || 0, w: e.w || 10, h: e.h || 10 };
  if (e.rot && hasRot(e)) { // caixa envolvente da versão girada
    const c = rawCenter(e); let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const [px, py] of [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]]) { const q = rotPt(px, py, c.x, c.y, e.rot); x1 = Math.min(x1, q[0]); x2 = Math.max(x2, q[0]); y1 = Math.min(y1, q[1]); y2 = Math.max(y2, q[1]); }
    b = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  if (e.pbox && b) { const [px, py, pw, ph] = e.pbox, x1 = Math.min(b.x, px), y1 = Math.min(b.y, py); b = { x: x1, y: y1, w: Math.max(b.x + b.w, px + pw) - x1, h: Math.max(b.y + b.h, py + ph) - y1 }; } /* v1.29.1: o fundo do botão do TEC entra na caixa — senão a parte fora do texto não era pintada nos blocos da tela */
  _bboxCache.set(e, b); return b;
}
function bboxUnion(list) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const e of list) { const b = elBBox(e); x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.w); y2 = Math.max(y2, b.y + b.h); }
  return isFinite(x1) ? { x: x1, y: y1, w: x2 - x1, h: y2 - y1 } : null;
}
const rectsHit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
/* Pontos de amostra do contorno de uma forma (para borracha e laço) */
function shapeSamples(e) {
  const out = shapeSamplesRaw(e);
  if (!e.rot || !hasRot(e)) return out;
  const c = rawCenter(e); return out.map(([x, y]) => rotPt(x, y, c.x, c.y, e.rot));
}
function shapeSamplesRaw(e) {
  const out = [];
  if (e.kind === 'path') return pathSamples(e);
  if (e.kind === 'poly') { for (let i = 0; i < e.pts.length; i += 2) out.push([e.pts[i], e.pts[i + 1]]); if (e.closed) out.push([e.pts[0], e.pts[1]]); return out; }
  if (e.kind === 'line' || e.kind === 'arrow') { for (let t = 0; t <= 1; t += 0.05) out.push([e.x1 + (e.x2 - e.x1) * t, e.y1 + (e.y2 - e.y1) * t]); return out; }
  const g = shapeGeom(e), cx = (g.x1 + g.x2) / 2, cy = (g.y1 + g.y2) / 2;
  if (e.kind === 'ellipse') { for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 24) out.push([cx + (g.w / 2) * Math.cos(a), cy + (g.h / 2) * Math.sin(a)]); return out; }
  let poly;
  if (e.kind === 'rect') poly = [[g.x1, g.y1], [g.x2, g.y1], [g.x2, g.y2], [g.x1, g.y2]];
  else if (e.kind === 'triangle') poly = [[cx, g.y1], [g.x2, g.y2], [g.x1, g.y2]];
  else poly = [[cx, g.y1], [g.x2, cy], [cx, g.y2], [g.x1, cy]];
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; for (let t = 0; t < 1; t += 0.1) out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  out.push(poly[0]); return out;
}
/* Distância de um ponto até o elemento (0 = dentro) */
function hitElement(e, x, y, tol) {
  const b = elBBox(e);
  if (x < b.x - tol || x > b.x + b.w + tol || y < b.y - tol || y > b.y + b.h + tol) return false;
  let ux = x, uy = y; // ponto no referencial sem rotação
  if (e.rot && hasRot(e)) { const c = rawCenter(e); [ux, uy] = rotPt(x, y, c.x, c.y, -e.rot); }
  if (e.type === 'stroke') {
    const p = e.pts, n = p.length / 3, wr = (e.tool === 'pen' ? penRadius(e.width, 0.6) : e.width / 2) + tol;
    if (n === 1) return Math.hypot(x - p[0], y - p[1]) <= wr;
    for (let i = 1; i < n; i++) if (distSeg(x, y, p[(i - 1) * 3], p[(i - 1) * 3 + 1], p[i * 3], p[i * 3 + 1]) <= wr) return true;
    return false;
  }
  if (e.type === 'shape') {
    if (e.fill && e.kind !== 'line' && e.kind !== 'arrow') { measureCtx.setTransform(1, 0, 0, 1, 0, 0); if (measureCtx.isPointInPath(elPath(e), ux, uy, e.holes ? 'evenodd' : 'nonzero')) return true; }
    const s = shapeSamples(e), wr = e.width / 2 + tol;
    for (let i = 1; i < s.length; i++) if (distSeg(x, y, s[i - 1][0], s[i - 1][1], s[i][0], s[i][1]) <= wr) return true;
    return false;
  }
  if (e.type === 'table') { // tabela: só as linhas contam (escrever dentro das células não "acerta" a tabela)
    const g = tableGrid(e), t = tol + (e.bw || 1) / 2 + 2;
    if (ux < e.x - t || ux > e.x + e.w + t || uy < e.y - t || uy > e.y + e.h + t) return false;
    return g.xs.some((gx) => Math.abs(ux - gx) <= t) || g.ys.some((gy) => Math.abs(uy - gy) <= t);
  }
  const rb = rawBox(e); // texto e imagem: dentro da caixa
  return ux >= rb.x - tol && ux <= rb.x + rb.w + tol && uy >= rb.y - tol && uy <= rb.y + rb.h + tol;
}
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function elInLasso(e, poly) {
  const anyIn = (pts) => pts.some(([x, y]) => pointInPoly(x, y, poly));
  if (e.type === 'stroke' && e.tool !== 'highlighter') { // escrita: precisa estar (pelo menos metade) dentro, para não pegar letras vizinhas
    const pts = []; for (let i = 0; i < e.pts.length; i += 3) pts.push([e.pts[i], e.pts[i + 1]]);
    const step = Math.max(1, Math.floor(pts.length / 40)); let inn = 0, tot = 0;
    for (let i = 0; i < pts.length; i += step) { tot++; if (pointInPoly(pts[i][0], pts[i][1], poly)) inn++; }
    return inn / tot >= 0.5;
  }
  // os demais itens entram inteiros quando o laço pega um pedaço deles
  if (e.type === 'stroke') { // marca-texto: amostra ao longo de cada segmento
    const pts = [], q = e.pts, gap = Math.max(2, (e.width || 4) / 2);
    for (let i = 0; i < q.length; i += 3) { pts.push([q[i], q[i + 1]]); if (i + 3 < q.length) { const dx = q[i + 3] - q[i], dy = q[i + 4] - q[i + 1], n = Math.min(60, Math.floor(Math.hypot(dx, dy) / gap)); for (let k = 1; k < n; k++) pts.push([q[i] + (dx * k) / n, q[i + 1] + (dy * k) / n]); } }
    return anyIn(pts);
  }
  if (e.type === 'shape') {
    const sp = shapeSamples(e), dense = []; // contorno com pontos a cada ~4 unidades
    for (let i = 0; i < sp.length; i++) { dense.push(sp[i]); const nx = sp[i + 1]; if (nx) { const dx = nx[0] - sp[i][0], dy = nx[1] - sp[i][1], n = Math.min(40, Math.floor(Math.hypot(dx, dy) / 4)); for (let k = 1; k < n; k++) dense.push([sp[i][0] + (dx * k) / n, sp[i][1] + (dy * k) / n]); } }
    if (anyIn(dense)) return true;
    /* v0.25.1: o traço do laço que só passa por cima da forma (cruza a linha) também a seleciona */
    const X = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
    for (let i = 1; i < poly.length; i++) for (let j = 1; j < sp.length; j++) if (X(poly[i - 1], poly[i], sp[j - 1], sp[j])) return true;
    if (!e.fill || ['line', 'arrow'].includes(e.kind) || (e.kind === 'poly' && !e.closed) || e.kind === 'path') return false;
  }
  // caixas (texto, post-it, imagem, tabela, forma preenchida): contorno ou interior tocado pelo laço
  const b = elBBox(e), pts = [];
  const N = 8; for (let i = 0; i <= N; i++) { const u = i / N; pts.push([b.x + u * b.w, b.y], [b.x + u * b.w, b.y + b.h], [b.x, b.y + u * b.h], [b.x + b.w, b.y + u * b.h]); }
  if ((e.type === 'text' && !(e.sticky && !e.folded)) || e.type === 'shape') for (let i = 1; i < 6; i++) for (let j = 1; j < 4; j++) pts.push([b.x + (b.w * i) / 6, b.y + (b.h * j) / 4]); // texto: também o miolo
  return anyIn(pts); // v1.8: post-it aberto também (o laço na escrita dentro dele não pega o post-it) — tabela/imagem: o laço precisa pegar a borda (escrever dentro da tabela não seleciona a tabela)
}
/* Transformações — sempre retornam um novo objeto (invalida caches) */
/* v1.75: tamanho da ponta da seta (e.hl = definido pelo atalho; senão o automático de antes) */
function arrowHeadLen(e) { return e.hl > 0 ? e.hl : Math.max(10, e.width * 4.5); }
function transformEl(e, f) { // f: {sx, sy, ox, oy, dx, dy}  x' = ox + (x-ox)*sx + dx
  const X = (x) => f.ox + (x - f.ox) * f.sx + f.dx, Y = (y) => f.oy + (y - f.oy) * f.sy + f.dy;
  const s = f.free ? 1 : Math.sqrt(Math.abs(f.sx * f.sy)); // redimensionar livre não engrossa linhas nem letras
  const n = { ...e };
  if (e.type === 'stroke') { const p = new Array(e.pts.length); for (let i = 0; i < p.length; i += 3) { p[i] = r2(X(e.pts[i])); p[i + 1] = r2(Y(e.pts[i + 1])); p[i + 2] = e.pts[i + 2]; } n.pts = p; if (s !== 1) n.width = e.width * s; }
  else if (e.type === 'shape') {
    if (e.kind === 'poly' && e.br && f.sx > 0 && f.sy > 0) { /* v0.25: colchete continua ajustável depois de mover/redimensionar */
      const b = e.br, A = b.v ? Y : X, C = b.v ? X : Y, kc = b.v ? f.sx : f.sy, kr = Math.min(f.sx, f.sy);
      n.br = { ...b, sx: r2(C(b.sx)), top: r2(A(b.top)), bot: r2(A(b.bot)), hT: r2(b.hT * kc), hB: r2(b.hB * kc), rT: r2(b.rT * kr), rB: r2(b.rB * kr) };
      const g = bracketShape(n.br); n.pts = g.pts; n.br = g.br;
    }
    else if (e.kind === 'poly' || e.kind === 'path') { n.pts = e.pts.map((v, i) => r2(i % 2 ? Y(v) : X(v))); if (e.holes) n.holes = e.holes.map((h) => h.map((v, i) => r2(i % 2 ? Y(v) : X(v)))); delete n.br; if (e.rr && s !== 1) n.rr = e.rr.map((r) => r2(r * Math.sqrt(Math.abs(f.sx * f.sy)))); }
    else { n.x1 = X(e.x1); n.y1 = Y(e.y1); n.x2 = X(e.x2); n.y2 = Y(e.y2); }
    if (s !== 1) { n.width = e.width * s; if (e.hl) n.hl = e.hl * s; }
  } else if (e.type === 'text') {
    const bw = e.auto ? layoutText(e).w : e.w;
    n.x = X(e.x); n.y = Y(e.y); n.w = Math.max(20, bw * f.sx);
    if (e.pbox) { const [bx, by, bw2, bh] = e.pbox; n.pbox = [r2(X(bx)), r2(Y(by)), r2(bw2 * Math.abs(f.sx)), r2(bh * Math.abs(f.sy))]; } /* v1.38.3: o fundo do botão (pbox) anda junto com o texto */
    if (e.auto) { if (f.free) delete n.auto; else n.maxW = (e.maxW || 600) * f.sx; } // largura ajustada à mão: a caixa passa a quebrar linhas nela
    if (f.free) { if (e.sticky) n.minH = Math.max(40, (e.minH || e.w) * f.sy); }
    else if (f.sx !== 1 || f.sy !== 1) { n.size = Math.max(4, e.size * f.sy); if (e.minH) n.minH = e.minH * f.sy; }
  }
  else if (e.type === 'image') { n.x = X(e.x); n.y = Y(e.y); n.w = e.w * f.sx; n.h = e.h * f.sy; }
  else if (e.type === 'table') { n.x = X(e.x); n.y = Y(e.y); n.w = e.w * f.sx; n.h = e.h * f.sy; if (s !== 1) n.bw = (e.bw || 1) * s; if (e.colW) n.colW = e.colW.map((v) => v * f.sx); if (e.rowH) n.rowH = e.rowH.map((v) => v * f.sy); }
  else { if (n.x != null) { n.x = X(e.x); n.y = Y(e.y); } }
  return n;
}
const r2 = (v) => Math.round(v * 100) / 100;

/* Borracha por área: divide traços removendo pontos dentro do raio */
function eraseFromStroke(e, x, y, r) {
  const p = e.pts, n = p.length / 3, wr = r + (e.tool === 'pen' ? penRadius(e.width, 0.5) : e.width / 2) * 0.6;
  const segs = []; let cur = []; let touched = false;
  for (let i = 0; i < n; i++) {
    const px = p[i * 3], py = p[i * 3 + 1];
    if (Math.hypot(px - x, py - y) <= wr) { touched = true; if (cur.length) { segs.push(cur); cur = []; } }
    else cur.push(px, py, p[i * 3 + 2]);
  }
  if (cur.length) segs.push(cur);
  if (!touched) return null;
  return segs.filter((s) => s.length >= 3).map((s) => ({ ...e, id: uid(), pts: s }));
}

/* ===== Reconhecimento de formas (segurar a caneta parada no fim do traço) ===== */
function rdp(points, eps) {
  if (points.length < 3) return points;
  let dmax = 0, idx = 0; const a = points[0], b = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) { const d = distSeg(points[i][0], points[i][1], a[0], a[1], b[0], b[1]); if (d > dmax) { dmax = d; idx = i; } }
  if (dmax > eps) { const l = rdp(points.slice(0, idx + 1), eps), r = rdp(points.slice(idx), eps); return l.slice(0, -1).concat(r); }
  return [a, b];
}
/* v0.24.10: colchete de anotação — linha reta (vertical ou horizontal) com uma ou as duas pontas curvando para o MESMO lado
   (como "[", "└", "⌐"). Vira uma versão limpa: reta + curvas redondas (quarto de círculo) + rabinho do tamanho que você fez. */
/* v0.25: o colchete guarda os parâmetros (br) para poder ser ajustado depois — segurando a caneta ou no modo "editar pontos".
   br (como se fosse vertical; v = false troca x↔y): sx = posição da reta, top/bot = pontas no eixo, hT/hB = rabinhos (0 = sem gancho,
   sinal = lado), rT/rB = raio das curvas, rev = pontos de baixo para cima (a ordem em que foi desenhado) */
function bracketFix(br) {
  const b = { ...br }; if (b.bot < b.top + 8) b.bot = b.top + 8; const L = b.bot - b.top;
  b.rT = b.hT ? clamp(b.rT || Math.abs(b.hT) * 0.6, 1, Math.min(Math.abs(b.hT), L * 0.45)) : 0;
  b.rB = b.hB ? clamp(b.rB || Math.abs(b.hB) * 0.6, 1, Math.min(Math.abs(b.hB), L * 0.45)) : 0;
  return b;
}
function bracketShape(br0) {
  const br = bracketFix(br0), { v: vert, sx, top, bot, hT, hB, rT, rB } = br, out = [];
  const push = (x, y) => { const q = vert ? [x, y] : [y, x]; out.push(r2(q[0]), r2(q[1])); };
  if (hT) { const sg = Math.sign(hT), r = rT, cx = sx + sg * r, cy = top + r;
    if (Math.abs(hT) > r + 0.5) push(sx + hT, top);
    for (let k = 0; k <= 8; k++) { const t = (k / 8) * Math.PI / 2; push(cx - sg * r * Math.sin(t), cy - r * Math.cos(t)); }
  } else push(sx, top);
  if (hB) { const sg = Math.sign(hB), r = rB, cx = sx + sg * r, cy = bot - r;
    for (let k = 0; k <= 8; k++) { const t = (k / 8) * Math.PI / 2; push(cx - sg * r * Math.cos(t), cy + r * Math.sin(t)); }
    if (Math.abs(hB) > r + 0.5) push(sx + hB, bot);
  } else push(sx, bot);
  if (br.rev) { const rev = []; for (let i = out.length - 2; i >= 0; i -= 2) rev.push(out[i], out[i + 1]); return { kind: 'poly', pts: rev, closed: false, br }; }
  return { kind: 'poly', pts: out, closed: false, br };
}
/* ===== v0.25.1: "linha com cantos" (shape kind 'path') =====
   pts = vértices [x, y, …] (aberta); rr[i] = arredondamento do canto i (pontas e cantos vivos = 0). O desenho é feito com arcos tangentes
   (como arcTo): colchete = 4 vértices com cantos pouco arredondados, arco "(" = 3 vértices bem arredondados. O raio é limitado pelo
   comprimento dos lados (lado de ponta inteiro, lado entre dois cantos pela metade) para nunca virar laço. */
function pathCorner(e, i) {
  const P = e.pts, n = P.length / 2, bx = P[i * 2], by = P[i * 2 + 1];
  let ux = P[i * 2 - 2] - bx, uy = P[i * 2 - 1] - by, vx = P[i * 2 + 2] - bx, vy = P[i * 2 + 3] - by; const L1 = Math.hypot(ux, uy), L2 = Math.hypot(vx, vy);
  if (L1 < 1e-6 || L2 < 1e-6) return null; ux /= L1; uy /= L1; vx /= L2; vy /= L2;
  const th = Math.acos(clamp(ux * vx + uy * vy, -1, 1)); if (th > Math.PI - 0.02 || th < 0.02) return null; /* reto (ou dobra de 180°): sem curva */
  /* o lado pode ser usado inteiro se o vizinho é ponta ou canto vivo; se o vizinho também é arredondado, cada um usa metade */
  const share = (j) => (j === 0 || j === n - 1 || !(e.rr && e.rr[j] > 0) ? 1 : 0.5);
  const tn = Math.tan(th / 2), tmax = Math.min(L1 * share(i - 1), L2 * share(i + 1));
  const r = Math.min(Math.max(0, (e.rr && e.rr[i]) || 0), tmax * tn); if (r < 0.05) return { r: 0, bx, by, ux, uy, vx, vy, th };
  const t = r / tn, bl = Math.hypot(ux + vx, uy + vy) || 1, bxs = (ux + vx) / bl, bys = (uy + vy) / bl, dc = r / Math.sin(th / 2);
  return { r, t, th, bx, by, ux, uy, vx, vy, bisx: bxs, bisy: bys, cx: bx + bxs * dc, cy: by + bys * dc, rmax: tmax * tn };
}
/* ===== v2.60.0: curva fluida (path com sm: 1) =====
   Relato: "as curvas não ficam fluidas, ficam quebradas em várias retinhas". pts = poucos nós; a linha é uma spline cúbica natural que passa por
   todos (curvatura contínua, sem emenda visível). Sem rr. Serve para S, onda, espiral, seta curva: o que não é arco nem reta com cantos. */
function splineSolve(T, Y) { /* segunda derivada em cada nó; nas pontas a curva segue com a curvatura do nó vizinho (não endireita no fim do traço) */
  const n = T.length, M = new Array(n).fill(0); if (n < 3) return M; const c = new Array(n).fill(0), d = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], b = 2 * (h0 + h1) + (i === 1 ? h0 : 0) + (i === n - 2 ? h1 : 0) - h0 * c[i - 1], r = 6 * ((Y[i + 1] - Y[i]) / h1 - (Y[i] - Y[i - 1]) / h0); c[i] = i === n - 2 ? 0 : h1 / b; d[i] = (r - h0 * d[i - 1]) / b; }
  for (let i = n - 2; i > 0; i--) M[i] = d[i] - c[i] * M[i + 1]; M[0] = M[1]; M[n - 1] = M[n - 2]; return M;
}
function splineAt(T, Y, M, i, t) { const h = T[i + 1] - T[i], a = (T[i + 1] - t) / h, b = (t - T[i]) / h; return a * Y[i] + b * Y[i + 1] + ((a * a * a - a) * M[i] + (b * b * b - b) * M[i + 1]) * h * h / 6; }
/* cs = nós que são quina viva (bico da chave "{", ponta do coração): cada trecho entre eles é uma curva própria */
function smoothSamples(P, cs, fine = 0.08) {
  const n0 = P.length / 2, cut = [0, ...(cs || []).filter((k) => k > 0 && k < n0 - 1), n0 - 1], out = [[P[0], P[1]]];
  for (let c = 1; c < cut.length; c++) {
    const X = [], Y = [], T = []; for (let i = cut[c - 1]; i <= cut[c]; i++) { const k = X.length, x = P[i * 2], y = P[i * 2 + 1], d = k ? Math.hypot(x - X[k - 1], y - Y[k - 1]) : 0; if (k && d < 0.01) continue; T.push(k ? T[k - 1] + d : 0); X.push(x); Y.push(y); }
    const n = X.length; if (n < 2) continue; if (n === 2) { out.push([X[1], Y[1]]); continue; } const A = splineSolve(T, X), B = splineSolve(T, Y);
    for (let i = 0; i < n - 1; i++) { /* passos pela curvatura: desvio de no máximo ~0,01 da folha, liso em qualquer zoom */
      const h = T[i + 1] - T[i], q = Math.max(Math.hypot(A[i], B[i]), Math.hypot(A[i + 1], B[i + 1])), k = clamp(Math.ceil(h * Math.sqrt(q / fine)), 2, 160);
      for (let j = 1; j <= k; j++) { const t = T[i] + (h * j) / k; out.push(j === k ? [X[i + 1], Y[i + 1]] : [splineAt(T, X, A, i, t), splineAt(T, Y, B, i, t)]); }
    }
  }
  return out;
}
/* distância do traço (Q, pontos a distâncias iguais) à linha S; procura só perto da mesma altura do caminho (as duas correm juntas) */
function polyErr(Q, S) {
  const n = S.length, cum = new Float64Array(n); for (let j = 1; j < n; j++) cum[j] = cum[j - 1] + Math.hypot(S[j][0] - S[j - 1][0], S[j][1] - S[j - 1][1]); const L = cum[n - 1] || 1, w = L * 0.09; let mx = 0, s2 = 0, a = 1;
  for (let i = 0; i < Q.length; i++) { const x = Q[i][0], y = Q[i][1], at = (L * i) / (Q.length - 1); while (a < n - 1 && cum[a] < at - w) a++; let d = Infinity;
    for (let j = a; j < n; j++) { const ax = S[j - 1][0], ay = S[j - 1][1], dx = S[j][0] - ax, dy = S[j][1] - ay, l = dx * dx + dy * dy; let t = l ? ((x - ax) * dx + (y - ay) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - ax - t * dx, ey = y - ay - t * dy, q = ex * ex + ey * ey; if (q < d) d = q; if (cum[j] > at + w) break; }
    s2 += d; if (d > mx) mx = d; }
  return { max: Math.sqrt(mx), rms: Math.sqrt(s2 / Q.length) };
}
/* traço em m pontos a distâncias iguais, sem o amontoado de quando a caneta fica parada no fim */
function resampleInk(P0, z, m) {
  const P = [P0[0]], E = P0[P0.length - 1]; let n = P0.length - 1; while (n > 1 && Math.hypot(P0[n - 1][0] - E[0], P0[n - 1][1] - E[1]) < 2.5 / z) n--;
  for (let i = 1; i < n; i++) { const q = P[P.length - 1]; if (Math.hypot(P0[i][0] - q[0], P0[i][1] - q[1]) > 0.3 / z) P.push(P0[i]); } P.push(E); if (P.length < 4) return null;
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S[S.length - 1], Q = [];
  for (let i = 0, k = 0; i < m; i++) { const s = (L * i) / (m - 1); while (k < P.length - 2 && S[k + 1] < s) k++; const f = clamp((s - S[k]) / (S[k + 1] - S[k] || 1), 0, 1); Q.push([P[k][0] + (P[k + 1][0] - P[k][0]) * f, P[k][1] + (P[k + 1][1] - P[k][1]) * f]); }
  Q.len = L; return Q;
}
/* quinas vivas: a virada continua grande mesmo olhando de bem perto (numa curva ela diminui junto com a janela) */
function inkCorners(Q, z) {
  const m = Q.length, st = Q.len / (m - 1), w = Math.max(3, Math.round(Math.max(9 / z, Q.len * 0.05) / st)), h = Math.max(2, Math.round(w / 2)), C = [];
  const turn = (i, k) => { const a = Q[Math.max(0, i - k)], b = Q[i], c = Q[Math.min(m - 1, i + k)]; let d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d); };
  for (let i = w; i < m - w; i++) { const t = turn(i, w); if (t < 0.85 || turn(i, h) < Math.max(0.75, t * 0.72)) continue; const l = C[C.length - 1]; if (l && i - l.i < w * 1.2) { if (t > l.t) { l.i = i; l.t = t; } } else C.push({ i, t }); }
  return C.map((c) => c.i);
}
/* um trecho sem quina → curva com o MENOR número de nós que acompanha o traço. Mínimos quadrados: o tremido da mão some e sobra o gesto */
function fitSpline(Q, tight, loose) {
  const m = Q.length, A = Q[0], B = Q[m - 1]; let dev = 0; for (const q of Q) dev = Math.max(dev, distSeg(q[0], q[1], A[0], A[1], B[0], B[1])); if (dev <= tight * 0.8 || m < 4) return { pts: [...A, ...B], max: dev };
/* nós mais juntos onde a curva vira mais: W = caminho andado, metade por distância e metade por virada */
  const V = Q.map((_, i) => { const w = Math.min(4, i, m - 1 - i); if (w < 1) return 0; let d = Math.atan2(Q[i + w][1] - Q[i][1], Q[i + w][0] - Q[i][0]) - Math.atan2(Q[i][1] - Q[i - w][1], Q[i][0] - Q[i - w][0]); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d / w; });
  let turn = 0; const vs = V.map((_, i) => { let a = 0, c = 0; for (let q = Math.max(0, i - 3); q <= Math.min(m - 1, i + 3); q++) { a += V[q]; c++; } a = Math.abs(a / c); turn += a; return a; }), W = [0]; for (let i = 1; i < m; i++) W.push(W[i - 1] + 1 / (m - 1) + (0.5 * (vs[i] + vs[i - 1])) / Math.max(1.5, turn)); const at = (f) => { const t = f * W[m - 1]; let i = 1; while (i < m - 1 && W[i] < t) i++; return (i - 1 + clamp((t - W[i - 1]) / (W[i] - W[i - 1] || 1), 0, 1)) / (m - 1); };
  let best = null; for (let n = clamp(Math.ceil(turn / 2) + 1, 3, 12); n <= Math.min(18, m - 1); n++) {
    let T = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1 : at(i / (n - 1)))), U = Q.map((_, i) => i / (m - 1)), top = null;
    for (let it = 0; it < 7; it++) {
      const C = T.map((_, j) => { const y = T.map((__, i) => (i === j ? 1 : 0)), M = splineSolve(T, y); let a = 0; return U.map((t) => { while (a < n - 2 && t > T[a + 1]) a++; return splineAt(T, y, M, a, t); }); });
      const G = Array.from({ length: n }, () => new Array(n + 2).fill(0)); for (let i = 0; i < m; i++) { const w = i === 0 || i === m - 1 ? 500 : 1; for (let a = 0; a < n; a++) { const ca = C[a][i] * w; for (let b = 0; b < n; b++) G[a][b] += ca * C[b][i]; G[a][n] += ca * Q[i][0]; G[a][n + 1] += ca * Q[i][1]; } }
      let bad = false; for (let a = 0; a < n; a++) { let p = a; for (let r = a + 1; r < n; r++) if (Math.abs(G[r][a]) > Math.abs(G[p][a])) p = r; [G[a], G[p]] = [G[p], G[a]]; if (Math.abs(G[a][a]) < 1e-9) { bad = true; break; } for (let r = 0; r < n; r++) if (r !== a) { const f = G[r][a] / G[a][a]; for (let k = a; k < n + 2; k++) G[r][k] -= f * G[a][k]; } } if (bad) break;
      const X = G.map((g, a) => [g[n] / g[a], g[n + 1] / g[a]]); X[0] = A.slice(); X[n - 1] = B.slice();
      /* o desenho mede os nós pela distância entre eles: a próxima volta usa a mesma régua, e cada ponto do traço vai para o lugar mais perto da curva. Fica a melhor volta */
      const D = [0]; for (let a = 1; a < n; a++) D.push(D[a - 1] + Math.max(1e-6, Math.hypot(X[a][0] - X[a - 1][0], X[a][1] - X[a - 1][1]))); T = D.map((d) => d / D[n - 1]);
      const xs = X.map((p) => p[0]), ys = X.map((p) => p[1]), Mx = splineSolve(T, xs), My = splineSolve(T, ys), K = 180, R = []; for (let q = 0, a = 0; q <= K; q++) { const t = q / K; while (a < n - 2 && t > T[a + 1]) a++; R.push([splineAt(T, xs, Mx, a, t), splineAt(T, ys, My, a, t)]); }
      let k = 0, mx = 0; U = Q.map((p, i) => { if (!i) return 0; if (i === m - 1) return 1; let bd = Infinity, b = k; for (let q = k; q <= Math.min(K, k + 14); q++) { const d = (R[q][0] - p[0]) ** 2 + (R[q][1] - p[1]) ** 2; if (d < bd) { bd = d; b = q; } } k = b; if (bd > mx) mx = bd; return b / K; });
      if (!top || mx < top.mx) top = { X, mx }; else if (it > 2 && mx > top.mx * 1.5) break;
    }
    if (!top) continue; const pts = top.X.flat().map(r2), e = polyErr(Q, smoothSamples(pts, null, tight * 0.8)); if (e.max <= tight) return { pts, max: e.max }; if (e.max <= loose && (!best || e.max < best.max * 0.75)) best = { pts, max: e.max };
  }
  return best;
}
/* o traço inteiro: quinas vivas separam os trechos; cada um vira reta ou curva. null = não cabe (fica a tinta como está) */
function fitSmooth(Q, diag, z) {
  const fl = clamp(typeof Store !== 'undefined' && Store.settings ? Store.settings.curveFluid ?? 5 : 5, 0, 10), k = Math.pow(2, (fl - 5) / 5), tight = k * Math.max(1.3 / z, Math.min(diag * 0.01, 3.5 / z)), loose = Math.max(2.4 / z, Math.min(diag * 0.022, 10 / z)) * Math.max(1, k);
  const I = [0, ...inkCorners(Q, z), Q.length - 1]; if (I.length > 8) return null; const pts = Q[0].map(r2), cs = [];
  for (let c = 1; c < I.length; c++) { const f = fitSpline(Q.slice(I[c - 1], I[c] + 1), tight, loose); if (!f) return null; pts.push(...f.pts.slice(2).map(r2)); if (c < I.length - 1) cs.push(pts.length / 2 - 1); }
  const n = pts.length / 2; if (n > 26) return null; return { kind: 'path', pts, sm: 1, ...(cs.length ? { cs } : {}) };
}
/* reta com cantos (cotovelo, L, degrau): das medidas grossa à fina fica a que melhor acompanha o traço; o raio de cada canto é acertado nele */
function fitCorners(Q, diag, z) {
  let best = null; const seen = new Set();
  for (const f of [0.06, 0.045, 0.032, 0.022, 0.014]) { const c = fitPath(Q, diag, z, [f], 6); if (!c) continue; const k = c.pts.map((v) => Math.round((v * z) / 3)).join(); if (seen.has(k)) continue; seen.add(k);
    if (straightPart(c) < 0.25) continue; let e = polyErr(Q, pathSamples(c)); for (let i = 1; i < c.rr.length - 1; i++) { const q = pathCorner(c, i), mx = q && q.rmax ? q.rmax : diag / 2; for (const r of [0, 0.08, 0.16, 0.28, 0.45, 0.7, 1].map((x) => x * mx)) { const t = { kind: 'path', pts: c.pts, rr: c.rr.map((v, j) => (j === i ? r2(r) : v)) }, g = polyErr(Q, pathSamples(t)); if (g.rms < e.rms - 1e-6) { e = g; c.rr = t.rr; } } }
    const s = (e.rms + 0.25 / z) * (1 + 0.16 * c.rr.length); if (!best || s < best.s) best = { c, e, s }; }
  return best;
}
/* retas de verdade: parte do comprimento (0–1) em lados que sozinhos têm ≥ 16% da linha (7% com até 2 cantos: o meio de um cotovelo é curto). Uma curva imitada com muitos cantos só tem lados curtos */
function straightPart(e) { const n = e.pts.length / 2, D = []; let all = 0; const cut = new Array(n).fill(0); for (let i = 1; i < n - 1; i++) { const c = pathCorner(e, i); if (c && c.r) { cut[i] = c.t; all += c.r * (Math.PI - c.th); } } for (let i = 1; i < n; i++) { const d = Math.max(0, Math.hypot(e.pts[i * 2] - e.pts[i * 2 - 2], e.pts[i * 2 + 1] - e.pts[i * 2 - 1]) - cut[i] - cut[i - 1]); D.push(d); all += d; } return all ? D.filter((d) => d >= all * (n <= 4 ? 0.07 : 0.16)).reduce((a, d) => a + d, 0) / all : 1; }
/* traço aberto que não é colchete: arco de círculo, retas com cantos ou curva fluida — vence o que acompanha melhor o traço; empate = o mais simples */
function openShape(P, diag, z, old) {
  const Q = resampleInk(P, z, 90); if (!Q) return old; const arc = fitArc(P, diag, z), sm = fitSmooth(Q, diag, z), es = sm ? polyErr(Q, pathSamples(sm)) : null;
  if (arc && (!es || polyErr(Q, pathSamples(arc)).rms <= es.rms * 2 + 1.2 / z)) return arc;
  const co = fitCorners(Q, diag, z); if (!sm) return co && co.e.max <= Math.max(4 / z, diag * 0.03) ? co.c : null; if (!co) return sm;
  const V = co.c.rr.length; /* cada canto a mais tem de se justificar: imitar uma curva com muitas retinhas não vale */
  return straightPart(co.c) >= (V <= 4 ? 0.66 : 0.72) && co.e.rms <= es.rms * (V <= 4 ? 1.5 : V === 5 ? 1.15 : 1) + 0.3 / z ? co.c : sm;
}
/* a ponta (ou as duas) anda e o resto da curva acompanha aos poucos, sem quina */
function bendSmooth(P, d0, d1) { const n = P.length / 2; return P.map((v, i) => { const t = (i >> 1) / (n - 1), a = i % 2; return r2(v + d0[a] * (1 - t) * (1 - t) + d1[a] * t * t); }); }
const _pathSmpCache = new WeakMap();
function pathSamples(e) {
  let out = _pathSmpCache.get(e); if (out) return out;
  if (e.sm) { out = smoothSamples(e.pts, e.cs); _pathSmpCache.set(e, out); return out; }
  const P = e.pts, n = P.length / 2; out = [[P[0], P[1]]];
  for (let i = 1; i < n - 1; i++) {
    const c = pathCorner(e, i); if (!c || !c.r) { out.push([P[i * 2], P[i * 2 + 1]]); continue; }
    const a1 = Math.atan2(c.by + c.uy * c.t - c.cy, c.bx + c.ux * c.t - c.cx), a2 = Math.atan2(c.by + c.vy * c.t - c.cy, c.bx + c.vx * c.t - c.cx);
    let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const k = clamp(Math.ceil(Math.abs(d) * Math.sqrt(c.r / 0.08)), 4, 160); /* v2.60: desvio de ~0,01 da folha (antes até 24 pedaços: curva grande ficava facetada com zoom) */
    for (let j = 0; j <= k; j++) { const a = a1 + (d * j) / k; out.push([c.cx + c.r * Math.cos(a), c.cy + c.r * Math.sin(a)]); }
  }
  out.push([P[n * 2 - 2], P[n * 2 - 1]]); _pathSmpCache.set(e, out); return out;
}
/* meio da curva do canto (onde fica o losango de curvatura) e o raio que corresponde a um ponto arrastado */
function pathCurveHandle(e, i) {
  const c = pathCorner(e, i); if (!c) return null; const k = 1 / Math.sin(c.th / 2) - 1, rr = c.r || 0;
  const d = Math.max(rr * k, 6); return { x: c.bx + (c.bisx ?? (c.ux + c.vx) / (Math.hypot(c.ux + c.vx, c.uy + c.vy) || 1)) * d, y: c.by + (c.bisy ?? (c.uy + c.vy) / (Math.hypot(c.ux + c.vx, c.uy + c.vy) || 1)) * d, k, c };
}
function pathRadiusFrom(e, i, x, y) {
  const h = pathCurveHandle(e, i); if (!h) return 0; const c = h.c, bl = Math.hypot(c.ux + c.vx, c.uy + c.vy) || 1;
  const d = ((x - c.bx) * (c.ux + c.vx) + (y - c.by) * (c.uy + c.vy)) / bl; return Math.max(0, d / h.k);
}
/* traço aberto → linha com cantos: simplifica (RDP), acha os cantos "de verdade" cruzando retas ajustadas a cada lado e mede o
   arredondamento pelo quanto o traço passa por dentro do canto. Só aceita se o resultado acompanha bem o traço (protege a escrita). */
/* v0.28.1: colchete de anotação ("[", "]", "└", "┌") reconhecido como linha com cantos → segue um padrão: a reta comprida fica
   exatamente VERTICAL e as pontas exatamente HORIZONTAIS (comprimentos e arredondamento como desenhados). Só para esse formato:
   reta mais longa perto da vertical (até ~25°), pontas curtas perto da horizontal e viradas para o mesmo lado. O resto fica como desenhado. */
function snapBracketPath(e) {
  if (!e || e.kind !== 'path') return e;
  const n = e.pts.length / 2; if (n !== 3 && n !== 4) return e;
  const V = []; for (let i = 0; i < n; i++) V.push([e.pts[i * 2], e.pts[i * 2 + 1]]);
  const seg = (i) => [V[i + 1][0] - V[i][0], V[i + 1][1] - V[i][1]], len = (i) => Math.hypot(...seg(i));
  const si = n === 4 ? 1 : len(0) >= len(1) ? 0 : 1, sL = len(si), [sdx, sdy] = seg(si);
  if (Math.abs(sdx) > Math.abs(sdy) * Math.tan(25 * Math.PI / 180)) return e; // a reta precisa estar perto da vertical
  const tails = []; for (let i = 0; i < n - 1; i++) if (i !== si) tails.push(i);
  for (const i of tails) { const [dx, dy] = seg(i), c = Math.abs((dx * sdx + dy * sdy) / (len(i) * sL || 1)); if (len(i) > sL * (n === 3 ? 1 : 0.75) || c > Math.cos(50 * Math.PI / 180)) return e; } // pontas curtas e quase perpendiculares à reta
  const side = (i) => (i === 0 ? Math.sign(V[0][0] - V[1][0]) : Math.sign(V[n - 1][0] - V[n - 2][0]));
  if (tails.length === 2 && side(tails[0]) !== side(tails[1])) return e; // "Z"/"S": não é colchete
  const sx = (V[si][0] + V[si + 1][0]) / 2, W = V.map((v) => v.slice());
  W[si][0] = sx; W[si + 1][0] = sx;
  for (const i of tails) {
    if (i === 0) W[0] = [sx + side(0) * len(0), W[1][1]];
    else W[n - 1] = [sx + side(i) * len(i), W[n - 2][1]];
  }
  const pts = []; for (const v of W) pts.push(r2(v[0]), r2(v[1]));
  return evenBracket({ ...e, pts, bk: 1 });
}
/* v1.53.0: colchete com DOIS cantos ("[", "]"): o 2º canto copia o arredondamento do 1º (o canto feito primeiro, na ordem do traço).
   O comprimento das pontas fica como desenhado. */
function evenBracket(e) {
  if (!e || !e.rr || e.pts.length !== 8) return e;
  const rr = e.rr.slice(); rr[2] = rr[1]; return { ...e, rr };
}
/* v0.31: colchete com a curva grande saía com DOIS cantos (4 vértices) e aí não alinhava. bracketFit junta cantos vizinhos que
   juntos viram ~90° (lado do meio curto) num canto só, no cruzamento das retas de fora, com o raio medido no traço; tira um
   ganchinho curto na ponta (caneta pousando). Só vale se o resultado for um colchete (snapBracketPath alinha) — senão fica como estava. */
function mergeBracketCorners(e, P, z) {
  let V = []; for (let i = 0; i < e.pts.length; i += 2) V.push([e.pts[i], e.pts[i + 1]]);
  const L = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const cross = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], q = [d[0] - c[0], d[1] - c[1]], den = r[0] * q[1] - r[1] * q[0]; if (Math.abs(den) < 1e-6) return null; const t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den; return [a[0] + r[0] * t, a[1] + r[1] * t]; };
  let changed = false;
  for (let guard = 0; guard < 4 && V.length > 3; guard++) {
    const segs = V.slice(1).map((v, i) => L(V[i], v)), big = Math.max(...segs);
    /* ganchinho na ponta: lado da ponta bem curto */
    if (segs[0] < Math.max(7 / z, big * 0.1)) { V.shift(); changed = true; continue; }
    if (segs[segs.length - 1] < Math.max(7 / z, big * 0.1)) { V.pop(); changed = true; continue; }
    let done = false;
    for (let i = 1; i < V.length - 2 && !done; i++) { /* cantos i e i+1, lado do meio i→i+1 */
      const mid = segs[i], a = segs[i - 1], b = segs[i + 1]; if (mid > Math.min(a, b) || mid > 0.45 * big) continue;
      const u = [V[i][0] - V[i - 1][0], V[i][1] - V[i - 1][1]], w = [V[i + 2][0] - V[i + 1][0], V[i + 2][1] - V[i + 1][1]];
      const turn = Math.acos(clamp((u[0] * w[0] + u[1] * w[1]) / ((Math.hypot(...u) * Math.hypot(...w)) || 1), -1, 1)) * 180 / Math.PI;
      if (turn < 55 || turn > 125) continue;
      const q = cross(V[i - 1], V[i], V[i + 1], V[i + 2]); if (!q || L(q, V[i]) > mid * 2 + 4 / z) continue;
      V.splice(i, 2, q); changed = true; done = true;
    }
    if (!done) break;
  }
  if (!changed || V.length < 3 || V.length > 4) return null;
  const pts = []; for (const v of V) pts.push(r2(v[0]), r2(v[1]));
  const out = { kind: 'path', pts, rr: V.map(() => 0) };
  for (let s = 1; s < V.length - 1; s++) { const c = pathCorner(out, s); if (!c) continue; let dmin = Infinity; for (const p of P) dmin = Math.min(dmin, Math.hypot(p[0] - c.bx, p[1] - c.by)); const r = dmin / (1 / Math.sin(c.th / 2) - 1); out.rr[s] = r * z < 1.5 ? 0 : r2(r); }
  return out;
}
function bracketFit(P, diag, z) {
  const pth = fitPath(P, diag, z); if (!pth) return null;
  const br = snapBracketPath(pth); if (br !== pth) return br;
  const m = mergeBracketCorners(pth, P, z), br2 = m && snapBracketPath(m); if (br2 && br2 !== m) return br2;
  return pth;
}
function fitPath(P, diag, z, F = [0.06, 0.045, 0.032, 0.022], maxV = 0) { /* maxV: só a 1ª estimativa (fitCorners acerta os raios e mede de novo) */
  const fitLine = (a, b) => { /* reta pelos pontos do meio do lado (sem as curvas das pontas) */
    const n = b - a, i0 = a + Math.floor(n * 0.2), i1 = b - Math.floor(n * 0.2); if (i1 - i0 < 2) return null;
    let mx = 0, my = 0, c = 0; for (let i = i0; i <= i1; i++) { mx += P[i][0]; my += P[i][1]; c++; } mx /= c; my /= c;
    let sxx = 0, syy = 0, sxy = 0; for (let i = i0; i <= i1; i++) { const dx = P[i][0] - mx, dy = P[i][1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy); return { x: mx, y: my, dx: Math.cos(ang), dy: Math.sin(ang) };
  };
  const cross = (L1, L2) => { const den = L1.dx * L2.dy - L1.dy * L2.dx; if (Math.abs(den) < 0.08) return null; const t = ((L2.x - L1.x) * L2.dy - (L2.y - L1.y) * L2.dx) / den; return [L1.x + L1.dx * t, L1.y + L1.dy * t]; };
  const proj = (L, q) => { const t = (q[0] - L.x) * L.dx + (q[1] - L.y) * L.dy; return [L.x + L.dx * t, L.y + L.dy * t]; };
  const tol = Math.max(2.5 / z, diag * 0.045);
  for (const f of F) {
    const eps = Math.max(1.5 / z, diag * f), idx = rdpIdx(P, eps); if (idx.length < 3 || idx.length > 7) continue;
    const lines = []; for (let s = 0; s < idx.length - 1; s++) lines.push(fitLine(idx[s], idx[s + 1]));
    const V = idx.map((k) => P[k].slice());
    for (let s = 1; s < idx.length - 1; s++) { const A = lines[s - 1], B = lines[s]; if (A && B && Math.abs(A.dx * B.dy - A.dy * B.dx) < 0.3) { idx.splice(s, 1); V.splice(s, 1); lines.splice(s - 1, 2, fitLine(idx[s - 1], idx[s])); s--; } } /* canto quase reto (< ~17°): some */
    if (idx.length < 3) continue;
    for (let s = 1; s < idx.length - 1; s++) { const A = lines[s - 1], B = lines[s]; const q = A && B && cross(A, B); if (q && Math.hypot(q[0] - V[s][0], q[1] - V[s][1]) < diag * 0.4) V[s] = q; }
    if (lines[0]) V[0] = proj(lines[0], V[0]); const ln = lines[lines.length - 1]; if (ln) V[V.length - 1] = proj(ln, V[V.length - 1]);
    const pts = []; for (const v of V) pts.push(r2(v[0]), r2(v[1]));
    const e = { kind: 'path', pts, rr: V.map(() => 0) };
    for (let s = 1; s < V.length - 1; s++) { /* raio: distância do canto até o traço = r·(1/sen(θ/2) − 1) */
      const c = pathCorner(e, s); if (!c) continue; let dmin = Infinity; for (const p of P) dmin = Math.min(dmin, Math.hypot(p[0] - c.bx, p[1] - c.by));
      const r = dmin / (1 / Math.sin(c.th / 2) - 1); e.rr[s] = r * z < 1.5 ? 0 : r2(r);
    }
    const S = pathSamples(e); let err = 0;
    for (let i = 0; i < P.length; i += 2) { let d = Infinity; for (let j = 1; j < S.length; j++) d = Math.min(d, distSeg(P[i][0], P[i][1], S[j - 1][0], S[j - 1][1], S[j][0], S[j][1])); err = Math.max(err, d); }
    if (maxV ? V.length <= maxV && err <= tol * 2.5 : err <= tol) return { kind: 'path', pts, rr: e.rr };
  }
  return null;
}
/* curva que é um pedaço de círculo → arco exato: pontas + cantos nas tangentes (cada pedaço até ~100°) com raio = do círculo */
function fitArc(P, diag, z) {
  const n = P.length; if (n < 6) return null; let len = 0; const cum = [0]; for (let i = 1; i < n; i++) { len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); cum.push(len); }
  const A = P[0], C = P[n - 1], B = P[cum.findIndex((c) => c >= len / 2)];
  const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1])); if (Math.abs(d) < 1e-6) return null;
  const a2 = A[0] ** 2 + A[1] ** 2, b2 = B[0] ** 2 + B[1] ** 2, c2 = C[0] ** 2 + C[1] ** 2;
  const cx = (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d, cy = (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d, R = Math.hypot(A[0] - cx, A[1] - cy);
  if (R > diag * 4) return null; /* quase reta */
  const tol = Math.max(2.2 / z, diag * 0.035); for (const p of P) if (Math.abs(Math.hypot(p[0] - cx, p[1] - cy) - R) > tol) return null;
  const ang = (p) => Math.atan2(p[1] - cy, p[0] - cx);
  let sw = 0; for (let i = 1; i < n; i++) { let da = ang(P[i]) - ang(P[i - 1]); while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; sw += da; }
  if (Math.abs(sw) < 0.45 || Math.abs(sw) > 5.6) return null;
  const k = Math.ceil(Math.abs(sw) / 1.75), a0 = ang(A), h = sw / (2 * k), pts = [], rr = [];
  for (let j = 0; j <= k; j++) { const b = a0 + (sw * j) / k; pts.push(r2(cx + R * Math.cos(b)), r2(cy + R * Math.sin(b))); rr.push(0); if (j < k) { const m = b + h, q = R / Math.cos(h); pts.push(r2(cx + q * Math.cos(m)), r2(cy + q * Math.sin(m))); rr.push(r2(R)); } }
  return { kind: 'path', pts, rr, arc: 1 };
}
function rdpIdx(P, eps) { /* RDP devolvendo os índices */
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const st = [[0, P.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let dm = 0, im = -1; for (let i = a + 1; i < b; i++) { const d = distSeg(P[i][0], P[i][1], P[a][0], P[a][1], P[b][0], P[b][1]); if (d > dm) { dm = d; im = i; } } if (dm > eps && im > 0) { keep[im] = 1; st.push([a, im], [im, b]); } }
  const out = []; for (let i = 0; i < P.length; i++) if (keep[i]) out.push(i); return out;
}
/* v0.40: canto de baixo de um colchete ("└", "[", "┘"…): vértice interno com um vizinho EM CIMA (reta quase vertical) e o outro
   ao lado (ponta quase horizontal). Devolve o mais baixo: { x, y, r (raio do canto), tip (ponta, com sinal), len (comprimento da reta) } */
function bracketBottom(e) {
  if (!e || e.kind !== 'path' || !e.pts || e.pts.length < 6) return null;
  const P = e.pts, n = P.length / 2; let best = null;
  for (let i = 1; i < n - 1; i++) {
    const x = P[i * 2], y = P[i * 2 + 1];
    for (const [a, c] of [[i - 1, i + 1], [i + 1, i - 1]]) {
      const vx = P[a * 2] - x, vy = P[a * 2 + 1] - y, hx = P[c * 2] - x, hy = P[c * 2 + 1] - y;
      if (vy < 0 && Math.abs(vx) <= Math.abs(vy) * 0.25 && Math.abs(hy) <= Math.abs(hx) * 0.35 && Math.abs(hx) > 1) {
        if (!best || y > best.y) best = { x, y, r: (e.rr && e.rr[i]) || 0, tip: hx, len: -vy };
      }
    }
  }
  return best;
}
/* v0.41.3: reconhecedor próprio de colchete ("[", "]", "└", "┌"…), antes do genérico — o `fitPath` desistia quando a curva era
   grande (quase do tamanho da ponta) ou a reta tinha "barriga", e aí saía uma linha curva (arco) só depois de 0,6 s.
   Regras: forma alta (h ≥ 1,5·w); o miolo (40% do meio da altura) é quase reto e quase vertical (≤ 25°); pontas do traço no
   topo/fundo, uma ou duas com gancho para o MESMO lado; a parte de fora de cada gancho é quase horizontal (espalha pouco na
   vertical — é o que separa do parêntese "("). Resultado: reta vertical, pontas horizontais, raio medido no traço. */
function quickBracket(P, z) {
  const n = P.length; if (n < 8) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity; for (const [x, y] of P) { x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); }
  const w = x2 - x1, h = y2 - y1; if (h * z < 30 || h < w * 1.5) return null;
  const mid = P.filter(([, y]) => y > y1 + h * 0.3 && y < y2 - h * 0.3); if (mid.length < 3) return null;
  let sy = 0, sx = 0, syy = 0, sxy = 0; for (const [x, y] of mid) { sy += y; sx += x; syy += y * y; sxy += x * y; }
  const m = mid.length, den = m * syy - sy * sy; if (!den) return null;
  const bS = (m * sxy - sx * sy) / den, aS = (sx - bS * sy) / m; if (Math.abs(bS) > 0.47) return null;
  const X = (y) => aS + bS * y; let res = 0; for (const [x, y] of mid) res = Math.max(res, Math.abs(x - X(y))); if (res > Math.max(3 / z, h * 0.035)) return null;
  const minHook = Math.max(5 / z, h * 0.06), ends = [P[0], P[n - 1]].map((q, k) => ({ q, k, dx: q[0] - X(q[1]), top: q[1] < y1 + h * 0.5 }));
  for (const e of ends) { e.hook = Math.abs(e.dx) >= minHook; if (Math.abs(e.q[1] - (e.top ? y1 : y2)) > h * 0.3) return null; }
  const hooks = ends.filter((e) => e.hook); if (!hooks.length || ends[0].top === ends[1].top) return null;
  if (hooks.length === 2 && Math.sign(hooks[0].dx) !== Math.sign(hooks[1].dx)) return null;
  const sxm = X((y1 + y2) / 2), top = ends.find((e) => e.top), bot = ends.find((e) => !e.top);
  for (const e of hooks) { /* parte de fora do gancho quase horizontal */
    const near = (q) => (e.top ? q[1] < y1 + h * 0.4 : q[1] > y2 - h * 0.4), out = P.filter((q) => near(q) && Math.sign(q[0] - sxm) === Math.sign(e.dx) && Math.abs(q[0] - sxm) >= Math.abs(e.dx) * 0.6);
    if (out.length < 2) return null; let a = Infinity, b2 = -Infinity, ys = []; for (const q of out) { a = Math.min(a, q[1]); b2 = Math.max(b2, q[1]); ys.push(q[1]); }
    if (b2 - a > Math.max(4 / z, Math.abs(e.dx) * 0.12)) return null;
    ys.sort((u, v) => u - v); e.y = ys[ys.length >> 1]; e.tip = e.q[0] - sxm;
  }
  const yT = top.hook ? top.y : y1, yB = bot.hook ? bot.y : y2; if (yB - yT < h * 0.6) return null;
  const rOf = (cy, tip) => { let d = Infinity; for (const q of P) d = Math.min(d, Math.hypot(q[0] - sxm, q[1] - cy)); return clamp(d / (Math.SQRT2 - 1), 0, Math.min(Math.abs(tip) * 0.95, (yB - yT) * 0.45)); };
  const V = [], RR = [];
  if (top.hook) { V.push([sxm + top.tip, yT], [sxm, yT]); RR.push(0, rOf(yT, top.tip)); } else { V.push([sxm, yT]); RR.push(0); }
  if (bot.hook) { V.push([sxm, yB], [sxm + bot.tip, yB]); RR.push(rOf(yB, bot.tip), 0); } else { V.push([sxm, yB]); RR.push(0); }
  if (ends[0] === bot) { V.reverse(); RR.reverse(); }
  const out = { kind: 'path', pts: V.flat().map(r2), rr: RR.map((r) => (r * z < 1.5 ? 0 : r2(r))), bk: 1 };
  const S = pathSamples(out); let err = 0; for (let i = 0; i < n; i += 2) { let d = Infinity; for (let j = 1; j < S.length; j++) d = Math.min(d, distSeg(P[i][0], P[i][1], S[j - 1][0], S[j - 1][1], S[j][0], S[j][1])); err = Math.max(err, d); }
  return err <= Math.max(6 / z, h * 0.09) ? evenBracket(out) : null;
}
function recognizeShape(flat, z = 1, onlyBk = false) { /* onlyBk: só interessa se é colchete (tentativa cedo) */
  const P = []; for (let i = 0; i < flat.length; i += 3) P.push([flat[i], flat[i + 1]]);
  if (P.length < 3) return null;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, len = 0;
  P.forEach((p, i) => { x1 = Math.min(x1, p[0]); x2 = Math.max(x2, p[0]); y1 = Math.min(y1, p[1]); y2 = Math.max(y2, p[1]); if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); });
  const diag = Math.hypot(x2 - x1, y2 - y1); if (diag * z < 10) return null; /* v0.25.1: mínimo de ~10 px de TELA (antes 12 da folha): linhas curtinhas também viram reta */
  if (diag * z >= 30) { const qb = quickBracket(P, z); if (qb) return qb; } /* v0.41.3 */
  const a = P[0], b = P[P.length - 1], chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (chord / len > 0.9) {
    let dev = 0; for (const p of P) dev = Math.max(dev, distSeg(p[0], p[1], a[0], a[1], b[0], b[1]));
    if (dev >= 5 / z && diag * z >= 18) { const br = bracketFit(P, diag, z); if (br && br.bk) return br; } /* v0.28.1: reta comprida com um ganchinho numa ponta ("└") é colchete, não linha */
    const soft = dev < Math.max(chord * 0.1, 2 / z) && dev >= Math.max(chord * 0.065, 6 / z) && !onlyBk ? openShape(P, diag, z, null) : null; /* v2.60: quase reta só deixa de ser reta se for curva ou degrau claro */
    if (soft && (soft.sm || soft.arc || soft.pts.length >= 8)) return soft;
    if (dev < Math.max(chord * 0.1, 2 / z)) return { kind: 'line', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }; /* linha curta: tremido de até 2 px de tela */
  }
  if (chord > diag * 0.3) { if (diag * z < 18) return null; const br = bracketFit(P, diag, z), bk = br && br.bk; if (onlyBk && !bk) return null; const o = openShape(P, diag, z, bk ? null : br); return bk && !(o && (o.sm || o.arc)) ? br : o; } /* v2.60: curva larga não vira colchete */ /* v0.25.1: aberto → linha com cantos/curva (colchete, arco, "L"…); v0.28.1: colchete alinhado na vertical */
  const simp = rdp(P, diag * 0.06);
  const corners = simp.length - 1; // primeiro == ~último
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = (x2 - x1) / 2, ry = (y2 - y1) / 2;
  let eErr = 0; for (const p of P) { const d = Math.hypot((p[0] - cx) / (rx || 1), (p[1] - cy) / (ry || 1)); eErr += Math.abs(d - 1); } eErr /= P.length;
  if (corners === 3) { const q = simp.slice(0, 3), Q = resampleInk(P, z, 90), T = q.concat([q[0]]); let d2 = 0; if (Q) for (const p of Q) { let d = Infinity; for (let i = 0; i < 3; i++) d = Math.min(d, distSeg(p[0], p[1], T[i][0], T[i][1], T[i + 1][0], T[i + 1][1])); d2 += d * d; } if (!Q || Math.sqrt(d2 / Q.length) <= Math.max(3 / z, diag * 0.042)) return snapTriangle(q); } /* v2.60: gota e feijão não viram triângulo */
  if (corners === 4 && eErr > 0.08) {
    // retângulo alinhado se os lados forem quase horizontais/verticais
    let aligned = true;
    for (let i = 0; i < 4; i++) { const p = simp[i], q = simp[i + 1]; const ang = Math.abs(Math.atan2(q[1] - p[1], q[0] - p[0])) % (Math.PI / 2); if (Math.min(ang, Math.PI / 2 - ang) > 0.25) aligned = false; }
    if (aligned) return snapBox({ kind: 'rect', x1, y1, x2, y2 });
    { /* v2.3.15: retângulo desenhado inclinado (até 25°, cantos perto de 90°) → retângulo RETO pelo centro e pelas médias dos lados.
         Antes virava polígono inclinado, e esticar a altura deixava ele torto (pedido de 11/12/2026). */
      const Q = simp.slice(0, 4), ang = [], len = []; let ok = true;
      for (let i = 0; i < 4; i++) { const p = Q[i], q = Q[(i + 1) % 4]; const t = Math.atan2(q[1] - p[1], q[0] - p[0]); ang.push(t); len.push(Math.hypot(q[0] - p[0], q[1] - p[1])); const m = Math.abs(t) % (Math.PI / 2); if (Math.min(m, Math.PI / 2 - m) > 0.44) ok = false; }
      for (let i = 0; i < 4 && ok; i++) { let d = Math.abs(ang[(i + 1) % 4] - ang[i]) % Math.PI; if (Math.abs(d - Math.PI / 2) > 0.27) ok = false; }
      if (ok) { const hz = (t) => { const m = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); return m < Math.PI / 4 || m > (3 * Math.PI) / 4; };
        let w = 0, h = 0, nw = 0, nh = 0, qx = 0, qy = 0; for (let i = 0; i < 4; i++) { if (hz(ang[i])) { w += len[i]; nw++; } else { h += len[i]; nh++; } qx += Q[i][0] / 4; qy += Q[i][1] / 4; }
        if (nw === 2 && nh === 2) { w /= 2; h /= 2; return snapBox({ kind: 'rect', x1: qx - w / 2, y1: qy - h / 2, x2: qx + w / 2, y2: qy + h / 2 }); } }
    }
    // losango: cantos perto do meio de cada lado da caixa
    const mids = [[cx, y1], [x2, cy], [cx, y2], [x1, cy]], tolD = diag * 0.12;
    if (simp.slice(0, 4).every((p) => mids.some((m) => Math.hypot(p[0] - m[0], p[1] - m[1]) < tolD))) return snapBox({ kind: 'diamond', x1, y1, x2, y2 });
    const pts = []; for (let i = 0; i < 4; i++) pts.push(r2(simp[i][0]), r2(simp[i][1]));
    return { kind: 'poly', pts, closed: true };
  }
  if (eErr < 0.2) return snapBox({ kind: 'ellipse', x1, y1, x2, y2 });
  return null;
}

/* ===== Rabiscar para apagar ===== */
// Rabisco = vai e volta várias vezes sobre a MESMA região, cruzando quase toda a largura (ou altura) a cada passada.
// A letra cursiva avança para a direita, então as passadas não se sobrepõem — isso evita apagar por engano.
/* rabisco de apagar (zigue-zague por cima). v0.24.3: medidas em pixels de TELA (z = zoom) — antes eram fixas na folha e rabiscos
   pequenos (para apagar um acento, um ponto, uma letra) não contavam; passada longa = 40% do tamanho (antes 50%) */
function isScribble(flat, z = 1) {
  const n = flat.length / 3; if (n < 8) return false;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, len = 0;
  for (let i = 0; i < n; i++) { const x = flat[i * 3], y = flat[i * 3 + 1]; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); if (i) len += Math.hypot(x - flat[i * 3 - 3], y - flat[i * 3 - 2]); }
  const w = x2 - x1, h = y2 - y1, px = 1 / z; if (w + h < 9 * px) return false; // menor que ~9 px de tela: é um ponto/tique
  const passes = (axis, minFrac = 0.4) => { // passadas longas ao longo de um eixo (com histerese para ignorar tremidas)
    const ext = axis ? h : w; if (ext < 3 * px) return { n: 0, drift: Infinity };
    const thr = Math.max(ext * 0.12, 1.2 * px); let dir = 0, ex = flat[axis], exC = flat[1 - axis]; const turns = [[ex, exC]];
    for (let i = 1; i < n; i++) {
      const v = flat[i * 3 + axis], c = flat[i * 3 + 1 - axis];
      if (!dir) { if (Math.abs(v - ex) > thr) { dir = Math.sign(v - ex); ex = v; exC = c; } continue; }
      if ((v - ex) * dir > 0) { ex = v; exC = c; } else if (Math.abs(v - ex) > thr) { turns.push([ex, exC]); dir = -dir; ex = v; exC = c; }
    }
    turns.push([ex, exC]);
    const long = []; for (let k = 1; k < turns.length; k++) { const L = Math.abs(turns[k][0] - turns[k - 1][0]); if (L >= ext * minFrac) long.push(Math.abs(turns[k][1] - turns[k - 1][1])); }
    return { n: long.length, drift: long.length ? long.reduce((s2, d) => s2 + d, 0) / long.length : Infinity, maxDrift: long.length ? Math.max(...long) : Infinity };
  };
  const H = passes(0), V = passes(1);
  const okH = H.n >= 4 && H.drift < Math.max(10 * px, h * 0.5);           // vai-e-volta horizontal
  const okV = V.n >= 4 && V.drift < Math.max(10 * px, w * 0.3) && w / Math.max(h, 1e-6) < 2.2; // vai-e-volta vertical, compacto
  if ((okH || okV) && len > 2.4 * (w + h)) return 2; // rabisco "forte": 4 idas e voltas
  /* v0.24.4: rabisco "leve" — 3 idas e voltas (ou voltinhas/caracóis), mais curto. Só apaga o que ficar BEM coberto (ver scribbleTargets),
     e se não houver nada embaixo vira tinta normal: por isso pode ser bem menos exigente */
  /* v0.24.5: em QUALQUER direção (vertical, diagonal ou horizontal): mede na direção principal do rabisco e na perpendicular.
     As passadas precisam ficar juntinhas (deslocamento ≤ 40% do comprimento da passada): isso deixa de fora as barrigas do "B", o "z" e as corcovas largas */
  let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += flat[i * 3]; my += flat[i * 3 + 1]; } mx /= n; my /= n;
  let sxx = 0, syy = 0, sxy = 0; for (let i = 0; i < n; i++) { const dx = flat[i * 3] - mx, dy = flat[i * 3 + 1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  for (const ang of [th, th + Math.PI / 2, 0, Math.PI / 2]) {
    const c = Math.cos(-ang), si = Math.sin(-ang), R = new Array(n * 3); let a1 = Infinity, a2 = -Infinity, b1 = Infinity, b2 = -Infinity;
    for (let i = 0; i < n; i++) { const dx = flat[i * 3] - mx, dy = flat[i * 3 + 1] - my, u = dx * c - dy * si, v = dx * si + dy * c; R[i * 3] = u; R[i * 3 + 1] = v; a1 = Math.min(a1, u); a2 = Math.max(a2, u); b1 = Math.min(b1, v); b2 = Math.max(b2, v); }
    const W = a2 - a1, Hh = b2 - b1, L = lightPasses(R, n, W, px);
    if (!L.n || L.ratio > 0.4 || Hh > 1.2 * L.plen) continue; // compacto: as corcovas de "m"/"nn" se espalham para o lado
    const ok = L.n >= 4 || (L.n === 3 && L.ratio <= 0.28 && L.maxDrift < Math.max(4 * px, Hh * 0.75));
    if (ok && len > 1.2 * (W + Hh)) return 1;
  }
  /* v1.36.6: zigue-zague (ou laçadas) que ANDA para o lado por cima de uma linha de texto — mais largo que alto, então as regras de cima
     (vai-e-volta no mesmo lugar) não pegavam. Idas e voltas verticais que cobrem a altura, cada uma andando no máximo ~2 alturas para o lado.
     Parece também "mmm"/"www" escritos: por isso volta 3, e scribbleTargets só apaga o que ficou bem coberto e cruzado várias vezes
     (escrita nova num lugar vazio continua tinta) */
  const T = passes(1, 0.6);
  if (h >= 12 * px && w > 1.2 * h && T.n >= 4 && T.drift <= 2 * h && T.n * T.drift >= 0.5 * w && len > 0.75 * T.n * h) return 3;
  return 0;
}
// Apaga tudo o que estiver majoritariamente dentro da área do rabisco, mesmo sem encostar
function someInside(e, hull) {
  if (e.type === 'stroke' && e.pts) { for (let i = 0; i < e.pts.length; i += 3) if (pointInPoly(e.pts[i], e.pts[i + 1], hull)) return true; return false; }
  const b = elBBox(e); return [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h], [b.x + b.w / 2, b.y + b.h / 2]].some(([x, y]) => pointInPoly(x, y, hull));
}
/* passadas ao longo do eixo x de pontos já girados: quantas, deslocamento médio/máximo entre elas e comprimento médio */
function lightPasses(R, n, ext, px) {
  if (ext < 3 * px) return { n: 0 };
  const thr = Math.max(ext * 0.12, 1.2 * px); let dir = 0, ex = R[0], exC = R[1]; const turns = [[ex, exC]];
  for (let i = 1; i < n; i++) { const v = R[i * 3], c = R[i * 3 + 1]; if (!dir) { if (Math.abs(v - ex) > thr) { dir = Math.sign(v - ex); ex = v; exC = c; } continue; } if ((v - ex) * dir > 0) { ex = v; exC = c; } else if (Math.abs(v - ex) > thr) { turns.push([ex, exC]); dir = -dir; ex = v; exC = c; } }
  turns.push([ex, exC]);
  const dr = [], ln = []; for (let k = 1; k < turns.length; k++) { const L = Math.abs(turns[k][0] - turns[k - 1][0]); if (L >= ext * 0.35) { dr.push(Math.abs(turns[k][1] - turns[k - 1][1])); ln.push(L); } }
  if (!dr.length) return { n: 0 };
  const md = dr.reduce((a, b) => a + b, 0) / dr.length, ml = ln.reduce((a, b) => a + b, 0) / ln.length;
  return { n: dr.length, maxDrift: Math.max(...dr), ratio: md / ml, plen: ml };
}
/* fração do item que fica dentro da área do rabisco (traços: pelos pontos; outros: cantos e centro da caixa) */
function coverIn(e, hull) {
  if (e.type === 'stroke' && e.pts) { const n = e.pts.length / 3, st = Math.max(1, Math.floor(n / 60)); let a = 0, t = 0; for (let i = 0; i < n; i += st) { t++; if (pointInPoly(e.pts[i * 3], e.pts[i * 3 + 1], hull)) a++; } return t ? a / t : 0; }
  const b = elBBox(e); return [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h], [b.x + b.w / 2, b.y + b.h / 2]].filter(([x, y]) => pointInPoly(x, y, hull)).length / 5;
}
function scribbleTargets(elements, flat, z = 1, strength = 2) {
  const P = []; for (let i = 0; i < flat.length; i += 3) P.push([flat[i], flat[i + 1]]);
  const hull = convexHull(P); if (hull.length < 3) return [];
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity; for (const [x, y] of hull) { x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); }
  const tol = Math.max(0.8, 1.5 / z), sb = { x: x1 - tol, y: y1 - tol, w: x2 - x1 + 2 * tol, h: y2 - y1 + 2 * tol }; /* margem de ~1,5 px de tela: não pega o vizinho (ex.: a haste do "i" ao apagar o pingo) */
  const out = [], step = Math.max(1, Math.floor(P.length / 120)), soft = []; /* v2.39.0: `soft` = forma preenchida riscada só no miolo: apaga apenas se não havia escrita em cima */
  for (const e of elements) {
    const b = elBBox(e); if (!rectsHit(b, sb)) continue;
    if (e.type === 'image' || e.type === 'table' || e.type === 'text' || e.lock || e.bucket) continue; // imagens, tabelas, caixas de texto (v0.34.5), bloqueados e tinta do balde (v2.39.0) ficam
    /* coisa pequena (ponto, acento, letra) com a caixa toda dentro da área do rabisco: apaga */
    if (b.x >= sb.x && b.y >= sb.y && b.x + b.w <= sb.x + sb.w && b.y + b.h <= sb.y + sb.h && (b.w + b.h) < (sb.w + sb.h) * 1.2) { out.push(e); continue; }
    if (strength === 3) { if (e.type === 'stroke' && e.pts && coverIn(e, hull) >= 0.5 && b.h <= 1.4 * (y2 - y1)) out.push(e); continue; } // zigue-zague andando: traços bem cobertos e não muito mais altos que ele
    if (strength < 2) { if (coverIn(e, hull) >= 0.35) out.push(e); continue; } // rabisco leve: só o que ficou bem coberto
    let hits = 0; for (let i = 0; i < P.length && hits < 3; i += step) if (hitElement(e, P[i][0], P[i][1], tol)) hits++;
    /* encostar pela borda não basta: o item precisa ter algum ponto DENTRO da área do rabisco (riscar parte de uma palavra apaga; raspar no vizinho não) */
    if (hits >= 3 && !someInside(e, hull)) hits = 0;
    if (e.type === 'shape' && e.fill) { const o = { ...e, fill: null }; let q = elInLasso(o, hull) ? 3 : 0; for (let i = 0; i < P.length && q < 3; i += step) if (hitElement(o, P[i][0], P[i][1], tol)) q++; if (q < 3) { if (hits >= 3 || elInLasso(e, hull)) soft.push(e); continue; } }
    if (hits >= 3 || elInLasso(e, hull)) out.push(e);
  }
  if (!out.length) out.push(...soft);
  if (strength === 3 && out.length) { /* o zigue-zague tem de cruzar a escrita de verdade: vários pontos dele em cima da tinta apagada */
    const t2 = Math.max(1.5, 4 / z); let hit = 0; for (let i = 0; i < P.length; i++) if (out.some((e) => hitElement(e, P[i][0], P[i][1], t2))) { hit++; i += 3; }
    if (hit < 6) return [];
  }
  return out;
}

/* v2.41.1 (relato: "rabiscar para apagar falhando"): 2ª chance pelo que o traço CRUZA, não pelo formato. Vai e volta 3+ vezes em alguma direção e
   passa por cima do mesmo traço várias vezes → rabisco. Escrita normal não faz isso (0 em 26.887 traços reais). Só apaga traços bem cobertos */
function scribbleCross(elements, flat, z = 1) {
  const n = flat.length / 3; if (n < 8) return [];
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity, len = 0; for (let i = 0; i < n; i++) { const x = flat[i * 3], y = flat[i * 3 + 1]; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); if (i) len += Math.hypot(x - flat[i * 3 - 3], y - flat[i * 3 - 2]); }
  if (x2 - x1 + y2 - y1 < 12 / z || len < 1.5 * Math.hypot(x2 - x1, y2 - y1)) return [];
  let best = 0; for (let k = 0; k < 6 && best < 4; k++) { const c = Math.cos(k * Math.PI / 6), si = Math.sin(k * Math.PI / 6), R = new Array(n * 3); let a = Infinity, b = -Infinity; for (let i = 0; i < n; i++) { const u = flat[i * 3] * c + flat[i * 3 + 1] * si; R[i * 3] = u; R[i * 3 + 1] = flat[i * 3 + 1] * c - flat[i * 3] * si; a = Math.min(a, u); b = Math.max(b, u); } best = Math.max(best, lightPasses(R, n, b - a, 1 / z).n); }
  if (best < 3) return [];
  const P = [], D = [0], gap = 0.3 * Math.hypot(x2 - x1, y2 - y1); for (let i = 0; i < n; i++) { P.push([flat[i * 3], flat[i * 3 + 1]]); if (i) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); } const hull = convexHull(P); if (hull.length < 3) return [];
  const sd = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), out = []; let strong = 0, tot = 0;
  for (const e of elements) {
    if (e.type !== 'stroke' || !e.pts || e.lock) continue; const b = elBBox(e); if (b.x > x2 || b.x + b.w < x1 || b.y > y2 || b.y + b.h < y1) continue; const cov = coverIn(e, hull); if (cov < 0.2) continue;
    const E = e.pts, m = E.length / 3, st = Math.max(1, Math.floor(m / 40)); let x = 0, last = -Infinity; /* cruzamentos de passadas diferentes: raspar no mesmo lugar conta uma vez (a perna do "g" encostando na bolinha) */
    for (let i = 1; i < n; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i]; if (D[i] - last < gap || Math.max(ax, bx) < b.x || Math.min(ax, bx) > b.x + b.w || Math.max(ay, by) < b.y || Math.min(ay, by) > b.y + b.h) continue;
      for (let j = 0; j < m - 1; j += st) { const q = Math.min(m - 1, j + st), cx = E[j * 3], cy = E[j * 3 + 1], dx = E[q * 3], dy = E[q * 3 + 1]; if (sd(ax, ay, bx, by, cx, cy) * sd(ax, ay, bx, by, dx, dy) <= 0 && sd(cx, cy, dx, dy, ax, ay) * sd(cx, cy, dx, dy, bx, by) <= 0) { x++; last = D[i]; break; } } }
    tot += cov >= 0.5 ? x : 0; if (x >= 3) strong++; if (x >= 3 || (x >= 2 && cov >= 0.4) || (x && cov > 0.7) || cov > 0.95) out.push(e);
  }
  return strong || tot >= 5 ? out : [];
}

/* ===== Rotação ===== */
function rotPt(x, y, cx, cy, a) { const c = Math.cos(a), s = Math.sin(a), dx = x - cx, dy = y - cy; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }
function hasRot(e) { return e.type === 'image' || e.type === 'text' || e.type === 'table' || (e.type === 'shape' && e.kind !== 'line' && e.kind !== 'arrow' && e.kind !== 'poly' && e.kind !== 'path'); }
function rawBox(e) {
  if (e.type === 'text' && e.folded) return { x: e.x, y: e.y, w: STICKY_FOLD, h: STICKY_FOLD };
  if (e.type === 'text') { const L = layoutText(e); return { x: e.x, y: e.y, w: e.auto ? L.w : e.w, h: L.h }; }
  if (e.type === 'image' || e.type === 'table') return { x: e.x, y: e.y, w: e.w, h: e.h };
  const g = shapeGeom(e); return { x: g.x1, y: g.y1, w: g.w, h: g.h };
}
function rawCenter(e) { const b = rawBox(e); return { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
function rotateEl(e, ang, cx, cy) {
  const R = (x, y) => rotPt(x, y, cx, cy, ang), n = { ...e };
  if (e.type === 'stroke') { const p = e.pts.slice(); for (let i = 0; i < p.length; i += 3) { const q = R(p[i], p[i + 1]); p[i] = r2(q[0]); p[i + 1] = r2(q[1]); } n.pts = p; return n; }
  if (e.type === 'shape' && (e.kind === 'poly' || e.kind === 'path')) { delete n.br; const p = e.pts.slice(); for (let i = 0; i < p.length; i += 2) { const q = R(p[i], p[i + 1]); p[i] = r2(q[0]); p[i + 1] = r2(q[1]); } if (e.holes) n.holes = e.holes.map((h) => { const o = h.slice(); for (let i = 0; i < o.length; i += 2) { const q = R(o[i], o[i + 1]); o[i] = r2(q[0]); o[i + 1] = r2(q[1]); } return o; }); n.pts = p; return n; }
  if (e.type === 'shape' && (e.kind === 'line' || e.kind === 'arrow')) { const a = R(e.x1, e.y1), b = R(e.x2, e.y2); n.x1 = a[0]; n.y1 = a[1]; n.x2 = b[0]; n.y2 = b[1]; return n; }
  if (hasRot(e)) {
    const c = rawCenter(e), q = R(c.x, c.y), dx = q[0] - c.x, dy = q[1] - c.y;
    if (e.type === 'shape') { n.x1 = e.x1 + dx; n.x2 = e.x2 + dx; n.y1 = e.y1 + dy; n.y2 = e.y2 + dy; } else { n.x = e.x + dx; n.y = e.y + dy; }
    n.rot = ((e.rot || 0) + ang) % (Math.PI * 2); if (Math.abs(n.rot) < 1e-4) delete n.rot;
  }
  return n;
}
/* v2.56.0: espelhar (pedido dele) em torno da reta x = c (v falso: troca os lados) ou y = c (v: troca cima e baixo). Não muda espessura nem tamanho.
   Texto, post-it e tabela não viram do avesso: só vão para o lugar espelhado. Imagem guarda e.mx/e.my (virada no desenho; o arquivo não muda). */
function mirrorEl(e, v, c) {
  const n = { ...e }, X = (x) => (v ? x : 2 * c - x), Y = (y) => (v ? 2 * c - y : y), pts = (p, k) => { const o = p.slice(); for (let i = 0; i < o.length; i += k) { o[i] = r2(X(o[i])); o[i + 1] = r2(Y(o[i + 1])); } return o; };
  const lin = (a) => { a = ((a % 360) + 360) % 360; n.fade = { ...e.fade, a: a % 180, c: a >= 180 ? e.fade.c.slice().reverse() : e.fade.c.slice() }; }, fa = e.type === 'shape' && e.fade && e.fade.lin ? (v ? -(e.fade.a || 0) : 180 - (e.fade.a || 0)) : null; if (fa != null) lin(fa); /* o degradê vira junto (meia-volta = cores ao contrário) */
  if (e.type === 'stroke') { n.pts = pts(e.pts, 3); if (penKind(e) === 'calli') n.nib = 180 - (e.nib ?? 45); return n; }
  if (e.type === 'shape' && (e.kind === 'poly' || e.kind === 'path')) {
    if (e.br) { const b = e.br, axis = !!b.v === v; /* colchete ajustável: virar no sentido da reta troca as pontas; no outro, os rabinhos mudam de lado */
      const g = bracketShape(axis ? { ...b, top: 2 * c - b.bot, bot: 2 * c - b.top, hT: b.hB, hB: b.hT, rT: b.rB, rB: b.rT, rev: !b.rev } : { ...b, sx: 2 * c - b.sx, hT: -b.hT, hB: -b.hB }); n.pts = g.pts; n.br = g.br; return n; }
    n.pts = pts(e.pts, 2); if (e.holes) n.holes = e.holes.map((h) => pts(h, 2)); return n;
  }
  if (e.type === 'shape' && (e.kind === 'line' || e.kind === 'arrow')) { n.x1 = r2(X(e.x1)); n.x2 = r2(X(e.x2)); n.y1 = r2(Y(e.y1)); n.y2 = r2(Y(e.y2)); return n; }
  const b = hasRot(e) ? rawBox(e) : elBBox(e), dx = v ? 0 : 2 * c - 2 * b.x - b.w, dy = v ? 2 * c - 2 * b.y - b.h : 0;
  if (e.type === 'shape') { n.x1 = e.x1 + dx; n.x2 = e.x2 + dx; n.y1 = e.y1 + dy; n.y2 = e.y2 + dy; } else if (n.x != null) { n.x = e.x + dx; n.y = e.y + dy; if (e.pbox) n.pbox = [e.pbox[0] + dx, e.pbox[1] + dy, e.pbox[2], e.pbox[3]]; }
  if (e.type !== 'shape' && e.type !== 'image') return n;
  /* giro: o espelho inverte o sentido; o triângulo (igual dos dois lados) de cabeça para baixo = meia-volta */
  const tri = v && e.kind === 'triangle'; let r = -(e.rot || 0) + (tri ? Math.PI : 0); if (tri && fa != null) lin(fa + 180); r = Math.atan2(Math.sin(r), Math.cos(r)); if (Math.abs(r) < 1e-4) delete n.rot; else n.rot = r;
  if (e.type === 'image') { const k = v ? 'my' : 'mx'; if (e[k]) delete n[k]; else n[k] = 1; }
  return n;
}
/* espelhar muda alguma coisa que se veja? (retângulo reto, por exemplo, fica igual) */
const mirrorable = (e) => e.type === 'stroke' || e.type === 'image' || (e.type === 'shape' && (!['rect', 'ellipse', 'diamond'].includes(e.kind) || !!e.rot || !!(e.fade && e.fade.lin)));
/* Tipos de linha */
const LINE_TYPES = [['solid', 'Sólida'], ['dot', 'Pontilhada'], ['long', 'Traço longo'], ['short', 'Traço curto'], ['dashdot', 'Ponto e traço'], ['mixed', 'Traços mistos']];
function dashPattern(dash, w) {
  const u = Math.max(w, 1.5);
  switch (dash) {
    case 'dot': return [0.001, u * 2.4];
    case 'long': return [u * 7, u * 3];
    case 'short': return [u * 2.5, u * 2.5];
    case 'dashdot': return [u * 6, u * 2.5, 0.001, u * 2.5];
    case 'mixed': return [u * 7, u * 2.5, u * 2.5, u * 2.5];
    default: return [];
  }
}
/* Envoltória convexa (para a área do rabisco) */
function convexHull(P) {
  const pts = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (pts.length < 3) return pts;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/* ===== Formas padrão: quadrado, círculo, triângulos ===== */
function snapBox(sh, tol = 0.15) { // quase quadrado/círculo → exato (mantém o centro)
  const w = Math.abs(sh.x2 - sh.x1), h = Math.abs(sh.y2 - sh.y1); if (!w || !h) return sh;
  let tw = w, th = h;
  if (sh.kind === 'triangle') { const eq = w * 0.866; if (Math.abs(h - eq) / eq < tol) th = eq; } // equilátero
  else if (Math.abs(w - h) / Math.max(w, h) < tol) tw = th = (w + h) / 2;
  if (tw === w && th === h) return sh;
  const cx = (sh.x1 + sh.x2) / 2, cy = (sh.y1 + sh.y2) / 2;
  return { ...sh, x1: cx - tw / 2, x2: cx + tw / 2, y1: cy - th / 2, y2: cy + th / 2 };
}
function snapTriangle(P) {
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys), w = x2 - x1, h = y2 - y1, tol = 0.14;
  const near = (a, b, size) => Math.abs(a - b) < size * tol;
  // isósceles/equilátero com a base embaixo: dois pontos com o mesmo y perto do fundo e o terceiro no meio, em cima
  const bottom = P.filter((p) => near(p[1], y2, h)), top = P.filter((p) => near(p[1], y1, h));
  if (bottom.length === 2 && top.length === 1 && near(top[0][0], (x1 + x2) / 2, w)) return snapBox({ kind: 'triangle', x1, y1, x2, y2 });
  // triângulo retângulo com os catetos na horizontal e na vertical
  for (const c of P) {
    const others = P.filter((p) => p !== c);
    const v = others.find((p) => near(p[0], c[0], w || 1)), hz = others.find((p) => p !== v && near(p[1], c[1], h || 1));
    if (v && hz) { const pts = [c[0], c[1], c[0], v[1], hz[0], c[1]].map(r2); return { kind: 'poly', pts, closed: true }; }
  }
  const pts = []; for (const p of P) pts.push(r2(p[0]), r2(p[1]));
  return { kind: 'poly', pts, closed: true };
}
/* ===== Tabela ===== */
function tableGrid(e) {
  const cw = e.colW && e.colW.length === e.cols ? e.colW : Array(e.cols).fill(1), rh = e.rowH && e.rowH.length === e.rows ? e.rowH : Array(e.rows).fill(1);
  const sw = cw.reduce((a, b) => a + b, 0), sh = rh.reduce((a, b) => a + b, 0);
  const xs = [e.x], ys = [e.y]; let acc = 0; for (const c of cw) { acc += c; xs.push(e.x + (e.w * acc) / sw); } acc = 0; for (const r of rh) { acc += r; ys.push(e.y + (e.h * acc) / sh); }
  return { xs, ys };
}

/* ===== v0.31: formas do "segurar" se conectam às que já estão na página =====
   • colchete (bk): se há uma reta vertical perto (outro colchete, linha vertical) até ~22 px de tela para o lado e não muito
     longe em altura, a reta do colchete vai para o MESMO x; depois, a ponta da reta gruda num ponto que esteja a até ~14 px
     (ex.: no canto de baixo do colchete de cima) — só muda a altura, a reta continua vertical.
   • linha, linha com cantos, polígono aberto: cada ponta gruda no ponto (ponta/vértice/canto) mais perto até ~14 px de tela;
     sem ponto, gruda em cima da linha mais perto até ~10 px.
   Devolve uma forma nova (ou a mesma se nada mudou). */
function shapeSnapTargets(els, skipId) {
  const pts = [], segs = [];
  for (const o of els) {
    if (o.type !== 'shape' || o.id === skipId) continue;
    if (o.kind === 'line' || o.kind === 'arrow') { pts.push([o.x1, o.y1, o], [o.x2, o.y2, o]); segs.push([o.x1, o.y1, o.x2, o.y2, o]); }
    else if ((o.kind === 'path' || o.kind === 'poly') && o.pts) { const n = o.pts.length / 2; for (let i = 0; i < n; i++) { pts.push([o.pts[i * 2], o.pts[i * 2 + 1], o]); if (i) segs.push([o.pts[i * 2 - 2], o.pts[i * 2 - 1], o.pts[i * 2], o.pts[i * 2 + 1], o]); } if (o.closed && n > 2) segs.push([o.pts[n * 2 - 2], o.pts[n * 2 - 1], o.pts[0], o.pts[1]]); }
    else if (o.kind === 'rect' || o.kind === 'diamond') { const c = o.kind === 'rect' ? [[o.x1, o.y1], [o.x2, o.y1], [o.x2, o.y2], [o.x1, o.y2]] : [[(o.x1 + o.x2) / 2, o.y1], [o.x2, (o.y1 + o.y2) / 2], [(o.x1 + o.x2) / 2, o.y2], [o.x1, (o.y1 + o.y2) / 2]]; pts.push(...c); for (let i = 0; i < 4; i++) segs.push([...c[i], ...c[(i + 1) % 4]]); }
  }
  return { pts, segs };
}
function connectShape(sh, els, z) {
  if (!sh || sh.type !== 'shape') return sh;
  const T = shapeSnapTargets(els, sh.id); if (!T.pts.length && !T.segs.length) return sh;
  const tolP = 14 / z, tolS = 10 / z;
  const nearPt = (x, y, filt) => { let best = null, bd = tolP; for (const p of T.pts) { if (filt && !filt(p)) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p; } } return best; };
  const nearSeg = (x, y) => { let best = null, bd = tolS; for (const s of T.segs) { const dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy; if (!l2) continue; const t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / l2, 0, 1), q = [s[0] + dx * t, s[1] + dy * t], d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = q; } } return best; };
  const nearPtR = (x, y, tol, filt) => { let best = null, bd = tol; for (const p of T.pts) { if (filt && !filt(p)) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = p; } } return best; };
  const snapEnd = (x, y) => nearPt(x, y) || nearSeg(x, y);
  if (sh.kind === 'line' || sh.kind === 'arrow') {
    const a = snapEnd(sh.x1, sh.y1), b = snapEnd(sh.x2, sh.y2); if (!a && !b) return sh;
    return { ...sh, ...(a ? { x1: r2(a[0]), y1: r2(a[1]) } : {}), ...(b ? { x2: r2(b[0]), y2: r2(b[1]) } : {}) };
  }
  if (!(sh.kind === 'path' || (sh.kind === 'poly' && !sh.closed)) || !sh.pts) return sh;
  const P = sh.pts.slice(), n = P.length / 2; let changed = false;
  if (sh.bk) {
    /* reta do colchete: o lado vertical mais comprido */
    let si = -1, sl = 0; for (let i = 0; i < n - 1; i++) if (Math.abs(P[i * 2] - P[i * 2 + 2]) < 0.01) { const l = Math.abs(P[i * 2 + 3] - P[i * 2 + 1]); if (l > sl) { sl = l; si = i; } }
    if (si < 0) return sh;
    const sx = P[si * 2], ya = Math.min(P[si * 2 + 1], P[si * 2 + 3]), yb = Math.max(P[si * 2 + 1], P[si * 2 + 3]);
    let best = null, bd = 22 / z, src = null;
    for (const s of T.segs) {
      if (Math.abs(s[0] - s[2]) > 0.6 || Math.abs(s[3] - s[1]) < 8 / z) continue; /* só retas verticais */
      const dx = Math.abs(s[0] - sx), gap = Math.max(0, Math.max(ya, Math.min(s[1], s[3])) - Math.min(yb, Math.max(s[1], s[3])));
      if (dx < bd && gap <= Math.max(sl * 2, 220 / z)) { bd = dx; best = s[0]; src = s[4]; }
    }
    if (best !== null && best !== sx) { const dx = best - sx; for (let i = 0; i < n; i++) P[i * 2] = r2(P[i * 2] + dx); changed = true; }
    for (const k of [0, n - 1]) {
      const nb = k === 0 ? 1 : n - 2, onSpine = Math.abs(P[k * 2] - P[nb * 2]) < 0.01;
      if (onSpine) { const q = nearPtR(P[k * 2], P[k * 2 + 1], 34 / z, (p) => Math.abs(p[0] - P[k * 2]) < 1.5 / z) || nearPt(P[k * 2], P[k * 2 + 1]); if (q && q[2] && !src) src = q[2]; /* v0.34.1: continuar um colchete — a ponta da reta gruda no canto/ponta do outro na mesma vertical até ~34 px */ if (q) {
        const dx = q[0] - P[k * 2]; if (dx) for (let i = 0; i < n; i++) P[i * 2] = r2(P[i * 2] + dx);
        /* canto arredondado do outro: a reta nova começa onde a curva dele sai da vertical — fica uma reta só, sem vão (como no caderno) */
        let r = 0; const o = q[2]; if (o && o.kind === 'path' && o.rr && o.pts) for (let j = 1; j < o.pts.length / 2 - 1; j++) if (o.pts[j * 2] === q[0] && o.pts[j * 2 + 1] === q[1]) r = o.rr[j] || 0;
        const dir = Math.sign(P[nb * 2 + 1] - P[k * 2 + 1]) || 1; P[k * 2 + 1] = r2(q[1] - dir * r); changed = true;
      } } /* ponto fora do eixo: o colchete inteiro anda de lado (continua vertical) */
      else { const q = nearPt(P[k * 2], P[k * 2 + 1], (p) => Math.abs(p[1] - P[k * 2 + 1]) < 6 / z); if (q) { P[k * 2] = r2(q[0]); changed = true; } }
    }
    if (src && src.kind === 'path' && src.pts && src.pts.length >= 6) { const st = bracketStyleOf(src); if (st) { const out = { ...sh, pts: P, _srcStyle: st }; return out; } } /* conectou noutro colchete: o editor copia o formato dele */
  } else {
    for (const k of [0, n - 1]) { const q = snapEnd(P[k * 2], P[k * 2 + 1]); if (q) { P[k * 2] = r2(q[0]); P[k * 2 + 1] = r2(q[1]); changed = true; } }
  }
  return changed ? { ...sh, pts: P } : sh;
}

/* v0.31: colchetes parecidos — o arredondamento e o comprimento da ponta seguem o último colchete feito quando estão perto
   dele (raio 0,5–2×, ponta 0,6–1,6×); muito diferente = de propósito, fica como desenhado e vira o novo padrão. */
function bracketParts(sh) {
  const P = sh.pts, n = P.length / 2, tails = [], radii = [];
  for (const k of [0, n - 1]) { const nb = k === 0 ? 1 : n - 2; if (Math.abs(P[k * 2 + 1] - P[nb * 2 + 1]) < 0.01 && Math.abs(P[k * 2] - P[nb * 2]) > 0.01) tails.push({ k, nb, len: Math.abs(P[k * 2] - P[nb * 2]), side: Math.sign(P[k * 2] - P[nb * 2]) }); }
  for (let i = 1; i < n - 1; i++) if (sh.rr && sh.rr[i] > 0) radii.push(i);
  return { tails, radii };
}
function applyBracketStyle(sh, st) {
  if (!sh || !sh.bk || !st) return sh; const P = sh.pts.slice(), rr = (sh.rr || []).slice(), { tails, radii } = bracketParts(sh);
  if (st.t > 0) for (const t of tails) if (st.force || (t.len >= st.t * 0.6 && t.len <= st.t * 1.6)) P[t.k * 2] = r2(P[t.nb * 2] + t.side * st.t);
  if (st.r > 0) for (let i = 1; i < P.length / 2 - 1; i++) if (st.force ? true : radii.includes(i) && rr[i] >= st.r * 0.5 && rr[i] <= st.r * 2) rr[i] = st.r; /* force: copia do colchete conectado */
  return { ...sh, pts: P, rr };
}
function bracketStyleOf(sh) {
  const { tails, radii } = bracketParts(sh); if (!tails.length) return null;
  return { t: r2(tails.reduce((s, t) => s + t.len, 0) / tails.length), r: radii.length ? r2(radii.reduce((s, i) => s + sh.rr[i], 0) / radii.length) : 0 };
}
