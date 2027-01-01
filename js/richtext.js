'use strict';
/* ===== Texto rico: fontes, trechos formatados, layout no canvas e edição ===== */
/* [chave, nome, família CSS, grupo, especificação do Google Fonts (null = fonte do sistema)] */
const FONTS = [
  ['sys', 'Sistema', 'system-ui,-apple-system,Roboto,sans-serif', 'Clássicas', null],
  ['inter', 'Inter', '"Inter",system-ui,sans-serif', 'Clássicas', 'Inter:wght@400;700'],
  ['lora', 'Lora', '"Lora",Georgia,serif', 'Clássicas', 'Lora:ital,wght@0,400;0,700;1,400;1,700'],
  ['merri', 'Merriweather', '"Merriweather",Georgia,serif', 'Clássicas', 'Merriweather:ital,wght@0,400;0,700;1,400;1,700'],
  ['mono', 'Roboto Mono', '"Roboto Mono",ui-monospace,monospace', 'Clássicas', 'Roboto+Mono:ital,wght@0,400;0,700;1,400;1,700'],
  ['caveat', 'Caveat', '"Caveat",cursive', 'Manuscritas', 'Caveat:wght@400;700'],
  ['patrick', 'Patrick Hand', '"Patrick Hand",cursive', 'Manuscritas', 'Patrick+Hand'],
  ['dancing', 'Dancing Script', '"Dancing Script",cursive', 'Cursivas', 'Dancing+Script:wght@400;700'],
  ['vibes', 'Great Vibes', '"Great Vibes",cursive', 'Cursivas', 'Great+Vibes'],
  ['bebas', 'Bebas Neue', '"Bebas Neue",Impact,sans-serif', 'Títulos', 'Bebas+Neue'],
  ['playfair', 'Playfair Display', '"Playfair Display",Georgia,serif', 'Títulos', 'Playfair+Display:ital,wght@0,400;0,700;1,400;1,700'],
];
const FONT_MAP = Object.fromEntries(FONTS.map((f) => [f[0], f]));

/* Carrega as fontes do Google Fonts sob demanda; o service worker guarda os arquivos para uso offline */
const Fonts = {
  ver: 0, ready: {}, state: {},
  css(k) { return (FONT_MAP[k] || FONT_MAP.sys)[2]; },
  keyFromFamily(fam) {
    const first = String(fam || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase();
    const f = FONTS.find((x) => x[2].split(',')[0].replace(/"/g, '').toLowerCase() === first);
    return f ? f[0] : 'sys';
  },
  link(k) {
    if (this.ready[k]) return this.ready[k];
    const f = FONT_MAP[k]; if (!f || !f[4]) return (this.ready[k] = Promise.resolve());
    this.ready[k] = new Promise((res) => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + f[4] + '&display=swap';
      l.onload = res; l.onerror = res; document.head.append(l); setTimeout(res, 6000);
    });
    return this.ready[k];
  },
  /* garante a fonte de uma string de fonte do canvas; ao terminar, redesenha */
  need(font, k) {
    if (!k || k === 'sys' || this.state[font]) return;
    this.state[font] = 'loading';
    this.link(k).then(() => document.fonts.load(font, 'AaÇçãé')).then((l) => {
      this.state[font] = 'ok';
      if (l && l.length) { this.ver++; _mw.clear(); /* v1.11: larguras medidas com a fonte de reserva ficavam guardadas */ if (typeof Editor !== 'undefined' && Editor.note) Editor.requestRender(); }
    }).catch(() => { this.state[font] = 'fail'; });
  },
  async ensure(els) { // antes de exportar/miniatura: espera as fontes usadas (até 3 s)
    const ps = [];
    for (const e of els) if (e.type === 'text') for (const r of rtRuns(e)) { if (r.st.f && r.st.f !== 'sys') { const f = rtFont(r.st, e.size); ps.push(this.link(r.st.f).then(() => document.fonts.load(f, r.t.slice(0, 20) || 'A'))); } }
    if (ps.length) { await Promise.race([Promise.allSettled(ps), new Promise((r) => setTimeout(r, 3000))]); this.ver++; _mw.clear(); }
  },
  prewarm() { // com internet, baixa todas as fontes uma vez para funcionarem offline depois
    if (!navigator.onLine) return;
    for (const f of FONTS) if (f[4]) for (const v of ['400 20px ', '700 20px ', 'italic 400 20px ']) this.need(v + f[2], f[0]);
  },
};

/* ---------- trechos ---------- */
const RT_KEYS = ['b', 'i', 'u', 's', 'f', 'c', 'hl'];
function rtDefault(e) { return { b: !!e.bold, i: false, u: false, s: false, f: e.font || 'sys', c: (e.color || '#111827').toLowerCase(), hl: null }; }
function rtSame(a, b) { return RT_KEYS.every((k) => (a[k] || null) === (b[k] || null)); }
function rtRuns(e) {
  const d = rtDefault(e), text = e.text || '';
  if (!e.spans || !e.spans.length) return [{ t: text, st: d }];
  const out = []; let p = 0;
  for (const s of e.spans) {
    const t = text.slice(p, p + s.n); p += s.n; if (!t) continue;
    const st = { ...d }; for (const k of RT_KEYS) if (s[k] !== undefined) st[k] = s[k];
    out.push({ t, st });
  }
  if (p < text.length) out.push({ t: text.slice(p), st: d });
  return out;
}
function rtCompress(e, runs) { // runs completos → e.spans só com o que difere do padrão da caixa
  const d = rtDefault(e), spans = []; let any = false;
  for (const r of runs) {
    const s = { n: r.t.length };
    for (const k of RT_KEYS) if ((r.st[k] || null) !== (d[k] || null) && !(k === 'c' && String(r.st.c).toLowerCase() === d.c)) { s[k] = r.st[k] || (k === 'hl' ? null : false); any = true; }
    const last = spans[spans.length - 1];
    if (last && RT_KEYS.every((k) => last[k] === s[k])) last.n += s.n; else spans.push(s);
  }
  return any ? spans : undefined;
}
function rtFont(st, size) { return `${st.i ? 'italic ' : ''}${st.b ? 700 : 400} ${size}px ${Fonts.css(st.f)}`; }
function textFont(e) { return rtFont({ ...rtDefault(e), b: !!e.bold }, e.size); }

/* ---------- layout (mesmo modelo de linha do CSS, para o editor e o canvas coincidirem) ---------- */
const LIST_RE = /^(• |☐ |☑ |\d{1,3}[.)] )/;
const _mw = new Map();
function rtMeasure(font, t) {
  const k = font + '\u0001' + t; let w = _mw.get(k); if (w !== undefined) return w;
  measureCtx.font = font; w = measureCtx.measureText(t).width; if (_mw.size > 6000) _mw.clear(); _mw.set(k, w); return w;
}
function rtLineHeight(e) { if (e.ruled) { const s = e.ruled; return s * Math.max(1, Math.ceil((e.size * 1.15) / s - 0.05)); } return e.size * (e.lh || 1.3); }
function rtMetrics(e) {
  const d = rtDefault(e), f = rtFont({ ...d, b: false, i: false }, e.size); Fonts.need(f, d.f);
  measureCtx.font = f; const m = measureCtx.measureText('Hg');
  const A = m.fontBoundingBoxAscent ?? e.size * 0.92, D = m.fontBoundingBoxDescent ?? e.size * 0.24;
  const LH = rtLineHeight(e), normal = (LH - (A + D)) / 2 + A;
  const base = e.ruled ? LH - Math.max(0.5, e.ruled * 0.05) : normal;
  return { A, D, LH, base, shift: base - normal, rootFont: f };
}
/* v2.42.0: caixa antiga de largura fixa (texto à esquerda, sem moldura, fundo nem giro): mostra e toca só onde há escrita (txW) e, ao mexer nela, passa a
   abraçar o texto quebrando no mesmo lugar (txAuto) */
const txLoose = (e) => !e.auto && !e.sticky && !e.rot && !e.frame && !e.bg && !e.pbox && (e.align || 'left') === 'left';
const txW = (e, L) => (e.auto ? L.w : txLoose(e) && L.maxLineW > 0 ? Math.min(e.w, Math.max(8, L.maxLineW)) : e.w);
const txAuto = (e) => { if (e.type !== 'text' || !txLoose(e)) return e; const n = { ...e, auto: true, maxW: e.w }; n.w = Math.max(8, Math.ceil(layoutText({ ...n }).w * 10) / 10); return n; };
function layoutText(e) {
  let L = _textCache.get(e); if (L && L.ver === Fonts.ver) return L;
  const pad = e.sticky ? STICKY_PAD : 0, size = e.size, M = rtMetrics(e), LH = M.LH;
  const avail = Math.max(8, (e.auto ? e.maxW || 600 : e.w) - 2 * pad);
  const paras = [[]];
  for (const r of rtRuns(e)) r.t.split('\n').forEach((t, k) => { if (k) paras.push([]); if (t) paras[paras.length - 1].push({ t, st: r.st }); });
  const lines = [], checks = []; let maxW = 0, off = 0;
  paras.forEach((pr) => {
    const ptext = pr.map((x) => x.t).join(''), m = ptext.match(LIST_RE);
    const indent = m ? rtMeasure(M.rootFont, m[1]) : 0;
    const toks = [];
    for (const r of pr) {
      const f = rtFont(r.st, size); Fonts.need(f, r.st.f);
      for (const t of r.t.split(/(\s+)/)) if (t) toks.push({ t, st: r.st, f, w: rtMeasure(f, t), sp: /^\s/.test(t) });
    }
    /* v2.42.0: pedaços colados (metade da palavra em negrito) são UMA palavra: `gw` = largura dela inteira, `mid` = não é o começo. Antes a folha partia a palavra na troca de estilo e a caixa de digitar não */
    for (let i = 0; i < toks.length; i++) { if (toks[i].sp) continue; let j = i, w = 0; while (j < toks.length && !toks[j].sp) w += toks[j++].w; for (let k = i; k < j; k++) { toks[k].gw = w; toks[k].mid = k > i; } i = j - 1; }
    let line = { items: [], x: 0, indent: 0, first: true };
    const flush = (last) => {
      let w = line.x; for (let i = line.items.length - 1; i >= 0 && line.items[i].sp; i--) w -= line.items[i].w;
      line.w = Math.max(0, w); line.last = last; lines.push(line); maxW = Math.max(maxW, line.indent + line.w);
      line = { items: [], x: 0, indent, first: false };
    };
    for (let tok of toks) {
      const lim = avail - line.indent;
      if (!tok.sp && !(tok.mid && tok.gw <= lim + 0.5) && line.x + (tok.mid ? tok.w : tok.gw) > lim + 0.5 && line.items.some((it) => !it.sp)) flush(false);
      if (!tok.sp && tok.w > avail - line.indent + 0.5 && line.x === 0) { // palavra maior que a caixa: quebra por letra
        let cur = '';
        for (const ch of tok.t) { if (cur && rtMeasure(tok.f, cur + ch) > avail - line.indent) { line.items.push({ ...tok, t: cur, w: rtMeasure(tok.f, cur), x: 0 }); line.x = rtMeasure(tok.f, cur); flush(false); cur = ch; } else cur += ch; }
        tok = { ...tok, t: cur, w: rtMeasure(tok.f, cur) };
      }
      line.items.push({ ...tok, x: line.x }); line.x += tok.w;
    }
    flush(true);
    if (m && (m[1] === '☐ ' || m[1] === '☑ ')) checks.push({ li: lines.length - 0, ci: off, on: m[1] === '☑ ' });
    off += ptext.length + 1;
  });
  // posição de cada caixa de seleção (primeira linha do parágrafo)
  let ci = 0;
  for (let i = 0, para = 0; i < lines.length; i++) { if (lines[i].first) { lines[i].para = para++; } }
  const boxW = e.auto ? maxW : avail, align = e.align || 'left';
  lines.forEach((ln, i) => {
    ln.base = i * LH + M.base; const lim = boxW - ln.indent;
    let dx = ln.indent;
    if (align === 'center') dx += (lim - ln.w) / 2; else if (align === 'right') dx += lim - ln.w;
    let extra = 0, nsp = 0;
    if (align === 'justify' && !ln.last && !e.auto) { let end = ln.items.length; while (end > 0 && ln.items[end - 1].sp) end--; for (let k = 0; k < end; k++) if (ln.items[k].sp) nsp++; if (nsp) extra = (lim - ln.w) / nsp; }
    let acc = 0; ln.items.forEach((it) => { it.x += dx + acc; if (it.sp && extra) { it.w += extra; acc += extra; } });
  });
  for (const c of checks) { // a 1ª linha do parágrafo de cada caixinha
    while (ci < lines.length && !(lines[ci].first && lines[ci].items.length && lines[ci].items[0].t[0] === (c.on ? '☑' : '☐'))) ci++;
    const ln = lines[ci]; if (!ln) break; const it = ln.items[0];
    c.x = it.x; c.y = ln.base - M.A; c.w = rtMeasure(it.f, it.t[0]); c.h = M.A + M.D; ci++;
  }
  const th = Math.max(1, lines.length) * LH;
  L = { lines, lh: LH, A: M.A, D: M.D, shift: M.shift, base: M.base, checks, ver: Fonts.ver, w: (e.auto ? maxW : avail) + 2 * pad, maxLineW: maxW, h: e.sticky ? Math.max(e.minH || e.w, th + 2 * pad) : th };
  _textCache.set(e, L); return L;
}
function drawRichText(ctx, e, L, ox, oy) {
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const th = Math.max(0.6, e.size / 15), c0 = (e.color || '#111827').toLowerCase();
  const G = e.fade && e.fade.c ? Fades.grad(ctx, e.fade, ox, oy, e.sticky ? e.w - 2 * STICKY_PAD : txW(e, L), L.lines.length * L.lh) : null; /* v2.43.0: degradê no texto; trecho com cor própria mantém a dele */
  for (const ln of L.lines) {
    const by = oy + ln.base;
    for (const it of ln.items) {
      const x = ox + it.x, col = G && (!it.st.c || it.st.c.toLowerCase() === c0) ? G : it.st.c || e.color;
      if (it.st.hl) { ctx.fillStyle = it.st.hl; ctx.fillRect(x, by - L.A, it.w + 0.4, L.A + L.D); }
      if (!it.sp) { ctx.font = it.f; ctx.fillStyle = col; ctx.fillText(it.t, x, by); }
      if (it.st.u) { ctx.fillStyle = col; ctx.fillRect(x, by + e.size * 0.13, it.w, th); }
      if (it.st.s) { ctx.fillStyle = col; ctx.fillRect(x, by - e.size * 0.3, it.w, th); }
    }
  }
}
/* toque numa caixinha ☐/☑ (coordenadas locais da página) → índice do caractere ou -1 */
function rtCheckAt(e, x, y) {
  if (e.type !== 'text' || e.lock) return -1; const L = layoutText(e), pad = e.sticky ? STICKY_PAD : 0;
  const ox = e.x + pad, oy = e.y + pad;
  for (const c of L.checks) if (c.w && x >= ox + c.x - 4 && x <= ox + c.x + c.w + 4 && y >= oy + c.y - 4 && y <= oy + c.y + c.h + 4) return c.ci;
  return -1;
}

/* ---------- DOM ⇄ trechos (editor contenteditable) ---------- */
function rtEsc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function rtSpanCss(st, d) {
  const c = [];
  if (st.b !== d.b) c.push('font-weight:' + (st.b ? 700 : 400));
  if (st.i) c.push('font-style:italic');
  if (st.u || st.s) c.push('text-decoration-line:' + [st.u && 'underline', st.s && 'line-through'].filter(Boolean).join(' '));
  if (st.f !== d.f) c.push('font-family:' + Fonts.css(st.f).replace(/"/g, "'"));
  if (st.c && st.c.toLowerCase() !== d.c) c.push('color:' + st.c);
  if (st.hl) c.push('background-color:' + st.hl);
  return c.join(';');
}
function rtToHtml(e) {
  const d = rtDefault(e), paras = [[]];
  for (const r of rtRuns(e)) r.t.split('\n').forEach((t, k) => { if (k) paras.push([]); if (t) paras[paras.length - 1].push({ t, st: r.st }); });
  return paras.map((p) => '<div>' + (p.length ? p.map((r) => { const css = rtSpanCss(r.st, d); return css ? `<span style="${css}">${rtEsc(r.t)}</span>` : rtEsc(r.t); }).join('') : '<br>') + '</div>').join('');
}
function rtHex(c) {
  const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return String(c).toLowerCase();
  const [r, g, b, a] = m[1].split(',').map((x) => parseFloat(x)); if (a === 0) return null;
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
function rtFromDom(root, e) {
  const d = rtDefault(e), runs = []; let text = '';
  const add = (t, st) => { if (!t) return; text += t; const last = runs[runs.length - 1]; if (last && rtSame(last.st, st)) last.t += t; else runs.push({ t, st }); };
  const styleOf = (node) => {
    const elx = node.nodeType === 1 ? node : node.parentElement; const cs = getComputedStyle(elx);
    const dec = new Set(); let hl = null;
    for (let p = elx; p; p = p.parentElement) {
      const c = getComputedStyle(p); (c.textDecorationLine || '').split(' ').forEach((x) => dec.add(x));
      if (p === root) break;
      if (!hl) { const bg = rtHex(c.backgroundColor); if (bg) hl = bg; }
    }
    return { b: +cs.fontWeight >= 600, i: /italic|oblique/.test(cs.fontStyle), u: dec.has('underline'), s: dec.has('line-through'), f: Fonts.keyFromFamily(cs.fontFamily), c: rtHex(cs.color) || d.c, hl };
  };
  const BLOCK = /^(DIV|P|LI|UL|OL|H\d|BLOCKQUOTE|PRE)$/;
  const walk = (node) => {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) add(ch.data.replace(/ /g, ' ').replace(/​/g, ''), styleOf(ch));
      else if (ch.nodeName === 'BR') { if (!(ch === ch.parentNode.lastChild && ch.parentNode !== root)) add('\n', runs.length ? runs[runs.length - 1].st : d); }
      else if (ch.nodeType === 1) {
        if (BLOCK.test(ch.nodeName) && text.length && !text.endsWith('\n')) add('\n', runs.length ? runs[runs.length - 1].st : d);
        walk(ch);
      }
    }
  };
  walk(root);
  // tira espaços e quebras do fim
  while (runs.length) { const r = runs[runs.length - 1], t = r.t.replace(/[\s\n]+$/, ''); if (t === r.t) break; text = text.slice(0, text.length - (r.t.length - t.length)); if (t) { r.t = t; break; } runs.pop(); }
  return { text, spans: rtCompress(e, runs) };
}

/* a caixa de texto (abrir, digitar, redimensionar, barra) fica em textbox.js */
const TB_ICONS = {
  alignL: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', alignC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  alignR: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>', alignJ: '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
  listB: '<circle cx="5" cy="7" r="1.3"/><circle cx="5" cy="12" r="1.3"/><circle cx="5" cy="17" r="1.3"/><path d="M9 7h11M9 12h11M9 17h11"/>',
  listC: '<rect x="3" y="4.5" width="5" height="5" rx="1"/><path d="m3.8 15.8 1.6 1.6 2.8-3"/><path d="M11 7h9M11 16h9"/>',
  listN: '<path d="M4 5h1.5v4M4 9h3M4 14.2c.3-.8 2.6-.9 2.6.4 0 1-2.6 1.6-2.6 3h2.8"/><path d="M10 7h10M10 16h10"/>',
  ruled: '<path d="M3 15h18M3 21h18" opacity=".5"/><path d="m6 15 4-11 4 11M7.5 11h5"/><path d="M17 4v11" opacity=".5"/>',
  hl: '<path d="m9 11 6-6 4 4-6 6"/><path d="m9 11-3 3 4 4 3-3"/><path d="M4 21h8" stroke-width="3" opacity=".55"/>',
};
function tbIcon(k) { return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TB_ICONS[k]}</svg>`; }

/* ===== Toques: dedo seleciona objetos, toque duplo edita texto, caixinhas ☐ ===== */
Object.assign(Editor, {
  toggleCheck(page, e, ci) {
    const ch = e.text[ci], n = { ...e, text: e.text.slice(0, ci) + (ch === '☐' ? '☑' : '☐') + e.text.slice(ci + 1) };
    this.recReplace(page, e, n); this.opCommit(); if (navigator.vibrate) navigator.vibrate(8);
  },
  hitAt(p, noTable, finger) { // página e item (não-traço) sob um ponto da tela (v1.4.1: noTable = pula tabelas)
    const w = this.toWorld(p.x, p.y), pi = this.pageIndexAt(w.x, w.y, true); if (pi < 0) return {};
    const page = this.note.pages[pi], l = this.local(pi, w.x, w.y), tol = 10 / this.cam.z;
    const canLocked = (Store.settings.tools.lasso || {}).locked;
    const els = [...page.elements].reverse().filter((e) => e.type !== 'stroke' && (!e.lock || canLocked) && !(noTable && e.type === 'table') && !uiTag(e)); /* v2.18.3: peças do app (linha pontilhada de dividir, pílulas) nunca são selecionadas */
    /* v1.87: com o dedo, forma só pela LINHA (com folga de 18 px de tela) — a palma apoiada dentro de um retângulo não o seleciona mais */
    const ftol = 18 / this.cam.z, hitF = (e) => (finger && e.type === 'shape' ? hitElement({ ...e, fill: null }, l.x, l.y, ftol) : hitElement(e, l.x, l.y, tol));
    let hit = els.find(hitF);
    if (!hit) hit = els.find((e) => { if ((finger && e.type === 'shape') || e.type === 'table') return false; /* v2.6: dentro da tabela não pega a tabela */ const b = elBBox(e); return l.x >= b.x && l.x <= b.x + b.w && l.y >= b.y && l.y <= b.y + b.h; });
    return { page, l, hit };
  },
  checkAt(page, l) { for (const e of [...page.elements].reverse()) { const ci = rtCheckAt(e, l.x, l.y); if (ci >= 0) return { e, ci }; } return null; },
  fingerTap(p) {
    if (this.crop) return this.applyCrop(); // recorte na página: tocar fora da imagem aplica
    if (this.textEl) return this.commitText();
    const { page, l, hit } = this.hitAt(p, true, true); /* v2.6: o dedo nunca seleciona tabela (laço ou botãozinho do canto) */
    if (!page) { this.sel = null; return this.requestRender(); }
    if (typeof Spell !== 'undefined' && Spell.tap(page, l.x, l.y, false)) return; /* v2.15: sugestões do corretor */
    if (this.tapFolded(page, l.x, l.y)) { this.sel = null; return; } /* v1.8 */
    if (this.note && this.note.tec && typeof Tec !== 'undefined' && Tec.tap(this.note, page, l.x, l.y)) { this.sel = null; return; } /* v1.25: responder/dúvida/limpar com o dedo também */
    const ck = this.checkAt(page, l); if (ck) return this.toggleCheck(page, ck.e, ck.ci);
    const now = performance.now();
    if (!hit) { /* v2.24.1: toque duplo numa área vazia ENTRA na tela cheia (só entra; sai pelo topo, Focus.initTopTap) */
      const e0 = this._emptyTap; this._emptyTap = { t: now, x: p.x, y: p.y };
      if (e0 && now - e0.t < 380 && Math.hypot(p.x - e0.x, p.y - e0.y) < 40) { this._emptyTap = null; if (!Focus.on) Focus.toggle(true); return; }
    }
    // texto: 1º toque seleciona; tocar de novo no texto já selecionado abre a edição (sem pressa)
    if (hit && hit.type === 'text' && !hit.lock && ((this.sel && this.sel.ids.size === 1 && this.sel.ids.has(hit.id)) || (this._lastTap && this._lastTap.id === hit.id && now - this._lastTap.t < 450))) { this._lastTap = null; this.sel = null; return this.openTextEditor(page, hit, false); }
    // ferramenta de texto/post-it: toque com o dedo num espaço vazio cria uma caixa nova
    if (!hit && (this.tool === 'text' || this.tool === 'sticky')) { this._emptyTap = null; this.sel = null; return this.textAt(this.toWorld(p.x, p.y)); }
    this._lastTap = hit ? { id: hit.id, t: now } : null; this.tsel = null;
    this.sel = hit ? { pageId: page.id, ids: new Set([hit.id]) } : null; this.expandGroups(); // seleciona e continua na ferramenta atual
    this.requestRender();
  },
  tapOnSel(a, p) { // toque (sem arrastar) sobre a seleção: toque duplo num texto abre a edição; caixinha ☐ alterna
    const { page, l } = this.hitAt(p); if (!page) return;
    const ck = this.checkAt(page, l); if (ck && this.sel.ids.has(ck.e.id)) return this.toggleCheck(page, ck.e, ck.ci);
    const els = this.selElements(), now = performance.now();
    if (els.length === 1 && els[0].type === 'text' && !els[0].lock && (a.ptype === 'touch' || (this._lastTap && this._lastTap.id === els[0].id && now - this._lastTap.t < 450))) { this._lastTap = null; const e = els[0]; this.sel = null; return this.openTextEditor(page, e, false); }
    if (els.length === 1) this._lastTap = { id: els[0].id, t: now };
  },
  /* v2.103.4 (pedido de 01/01/2027: "fazer a mesma coisa ao clicar num tópico ou colchete… também aparece esse pontinho"): a caneta encostou em algo que
     responde ao toque? Só olha, não faz nada: a tinta espera (a.gh, ver Spell.tapArm) e, ao levantar, o penTap decide como sempre; se ele não quiser o
     toque, o ponto entra normal. L = quanto pode escorregar: em cima do desenho, 8 px; perto dele, 4 (ali pode ser um ponto ou uma vírgula dele) */
  tapHint(page, x, y) {
    if (!page) return null; const z = this.cam.z, H = (px) => ({ hold: 1, L: px / z }); let near = null;
    for (let i = page.elements.length - 1; i >= 0; i--) { const e = page.elements[i]; if (e.lock || !(e.qg || (e.type === 'shape' && e.kind === 'path')) || !hitElement(e, x, y, 8 / z) || !(e.qg || bracketBottom(e))) continue; if (hitElement(e, x, y, 3 / z)) return H(8); near = H(4); }
    if (near) return near; if (page.elements.some((e) => e.folded && x >= e.x - 4 && x <= e.x + STICKY_FOLD + 4 && y >= e.y - 4 && y <= e.y + STICKY_FOLD + 4) || this.checkAt(page, { x, y })) return H(8);
    if (typeof Spell !== 'undefined' && Spell.markAt(page, x, y, true)) return H(4);
    return this.note.tec && typeof Tec !== 'undefined' && Tec.hot(this.note, page, x, y) ? H(4) : null;
  },
  /* toque curto da caneta: alterna ☐, ou toque duplo num texto abre a edição (o pontinho só entra se não for toque duplo) */
  penTap(a, page) {
    if (a.tool !== 'pen' || a.shape || a.snap) return false;
    const b = bboxUnion([{ type: 'stroke', tool: 'pen', width: 0, pts: a.pts }]), x = a.pts[0], y = a.pts[1];
    if (!b || (!a.tapOk && Math.max(b.w, b.h) * this.cam.z > 4)) return false; /* tapOk: Spell.tapDone já conferiu o tamanho */
    if (typeof Spell !== 'undefined' && Spell.tap(page, x, y, true)) return true; /* v2.15: aceitar o completar palavra / sugestões do corretor */
    if (this.tapFolded(page, x, y)) return true; /* v1.8: toque da caneta abre o post-it recolhido (sem deixar ponto) */
    if (this.note && this.note.tec && typeof Tec !== 'undefined' && Tec.tap(this.note, page, x, y)) return true; /* v1.21: Certo/Errado do caderno do TEC */
    if (this.bracketChain(null, { page, l: { x, y } })) { if (navigator.vibrate) navigator.vibrate(12); this.requestRender(); return true; } /* v1.64: um toque da caneta no colchete ou no atalho rápido → colchete embaixo (antes só toque duplo) */
    const ck = this.checkAt(page, { x, y }); if (ck) { this.toggleCheck(page, ck.e, ck.ci); return true; }
    const hit = [...page.elements].reverse().find((e) => e.type === 'text' && !e.lock && hitElement(e, x, y, 2)); if (!hit) return false;
    const now = performance.now(), last = this._penDot;
    if (last && last.id === hit.id && now - last.t < 450) { clearTimeout(last.timer); this._penDot = null; this.openTextEditor(page, hit, false); return true; }
    this.flushPenDot();
    const dot = { id: uid(), type: 'stroke', tool: 'pen', color: a.color, width: a.width, pts: a.pts.map((v, i) => (i % 3 === 2 ? v : r2(v))), pen: a.pen };
    this._penDot = { id: hit.id, t: now, page, dot, timer: setTimeout(() => this.flushPenDot(), 460) };
    return true;
  },
  flushPenDot() { const d = this._penDot; if (!d) return; this._penDot = null; clearTimeout(d.timer); if (this.note && this.note.pages.includes(d.page)) { this.recAdd(d.page, d.dot); this.opCommit(); } },

  /* ===== Conta-gotas: copia o estilo do item selecionado para a ferramenta ===== */
  pickStyle() {
    const e = this.selElements()[0]; if (!e) return;
    const S = Store.settings, T = S.tools, src = e.type === 'stroke' ? e.tool : e.type === 'shape' ? 'shape' : e.type === 'text' ? (e.sticky ? 'sticky' : 'text') : null;
    if (!src) return toast('Esse item não tem estilo para copiar');
    let tool = ['pen', 'highlighter', 'shape', 'text', 'sticky'].includes(this.tool) ? this.tool : src;
    const t = T[tool], color = e.color;
    if (color) { t.color = color; t.fade = null; if (e.fade && e.fade.c) { const f = Object.entries(Fades.all()).find(([, x]) => x && x.c && x.c.join() === e.fade.c.join()); if (f) Fades.select(t, f[0]); } }
    if (tool === src) { // mesma ferramenta: copia tudo
      if (src === 'pen') Object.assign(t, { width: e.width, type: e.pen || 'natural', nib: e.nib ?? t.nib, dash: e.dash || 'solid' });
      if (src === 'highlighter') Object.assign(t, { width: e.width, opacity: e.opacity ?? t.opacity });
      if (src === 'shape') Object.assign(t, { width: e.width, dash: e.dash || 'solid', fill: !!e.fill, fillColor: e.fill || t.fillColor });
      if (src === 'text') Object.assign(t, { size: e.size, font: e.font || 'sys', bold: !!e.bold, align: e.align || 'left' });
      if (src === 'sticky') Object.assign(t, { bg: e.bg, size: e.size });
    } else if (e.width && ['pen', 'highlighter', 'shape'].includes(tool)) t.width = tool === 'highlighter' ? Math.max(t.width, e.width) : e.width;
    UI.save(); this.sel = null; UI.setTool(tool, true); UI.refresh(); this.requestRender();
    toast('Estilo copiado para: ' + (TOOLS.find((x) => x.id === tool) || { name: tool }).name, 1600);
  },
});
