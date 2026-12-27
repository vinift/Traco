'use strict';
/* ===== v2.64.0 — montagem dos arquivos do backup fora da linha da tela =====
   Relatos de 23/12 ("trava quando fico sem mexer") e 27/12 ("tela travando"): transformar a nota em texto, compactar e codificar para o Android
   era feito na mesma linha que desenha a tela. Aqui roda num Web Worker: lê a nota DIRETO do banco, uma página por vez, e devolve o arquivo pronto
   (Blob = só uma referência, não copia). Usa o mesmo código do app (util, store, drive), como o service worker faz. Cliente: js/pack.js. */
self.window = self;
self.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ getContext: () => ({}) }), visibilityState: 'hidden' };
{ const v = self.location.search; importScripts('util.js' + v, 'store.js' + v, 'drive.js' + v); }
/* traço (Float32Array) → números com 2 casas. Com toJSON não é preciso passar uma função ao JSON.stringify, que era chamada para CADA número */
Float32Array.prototype.toJSON = function () { const n = this.length, o = new Array(n); for (let i = 0; i < n; i++) o[i] = Math.round(this[i] * 100) / 100; return o; };

const enc = new TextEncoder(), STEP = 262144;
const J = {
  async open() { if (!DB.db) { await DB._open(); } },
  /* a nota lida do banco, página por página. Mudou no meio (outra gravação)? devolve { changed } e quem pediu tenta depois */
  async note({ id }) {
    const m = await DB.get('notes', id); if (!m) return { none: 1 };
    const { pages, split, ...rest } = m, info = { id, title: m.title, folderId: m.folderId || null, updated: m.updated || 0, pages: pages.length };
    const head = JSON.stringify({ ...rest, pages: [] }), k = head.lastIndexOf('"pages":[]');
    const cs = new CompressionStream('gzip'), out = new Response(cs.readable).blob(), w = cs.writable.getWriter();
    const put = async (s) => { for (let o = 0; o < s.length; o += STEP) await w.write(enc.encode(s.slice(o, o + STEP))); };
    try {
      await put(head.slice(0, k) + '"pages":[');
      for (let i = 0; i < pages.length; i++) {
        const p = split ? { ...pages[i], elements: (await DB.get('pages', id + '/' + pages[i].id)) || [] } : pages[i];
        await put((i ? ',' : '') + JSON.stringify(p));
      }
      await put(']' + head.slice(k + 10)); await w.close();
    } catch (e) { out.catch(() => {}); w.abort().catch(() => {}); throw e; }
    const blob = await out, m2 = await DB.get('notes', id); if (!m2 || (m2.updated || 0) !== info.updated) return { changed: 1 };
    return { ...info, blob: new Blob([blob], { type: 'application/gzip' }) };
  },
  /* listas e configurações: k = 'lib' | 'study' | 'set' | 'ink'. sig = assinatura do que já foi copiado: igual → { same } e nada é montado */
  async json({ k, sig, trash }) {
    const get = (x) => DB.get('meta', x), lixo = async () => mergeDeep({ notes: {}, folders: {} }, (await get('trash')) || {}); /* igual ao Store.init */ let d;
    if (k === 'study') { d = await get('studyLog'); if (!d || !(d.sessions || d.days)) return { none: 1 }; }
    else if (k === 'ink') { d = await Drive.inkPack(); if (!Object.keys(d.ink).length) return { none: 1 }; }
    else {
      const S = await get('settings'); if (!S) return { none: 1 };
      if (k === 'set') { Store.settings = S; Store.trash = await lixo(); d = await Drive.configPack(); }
      else { const heads = {}, H = (await get('heads')) || {}, folders = (await get('folders')) || []; if (!folders.length && !Object.keys(H).length) return { none: 1 };
        for (const x in H) heads[x] = { ...H[x], thumb: undefined, texts: undefined };
        d = { folders, heads, groups: S.presetGroups, fades: S.fades || {}, ...(trash ? { trash: await lixo() } : {}) }; }
    }
    const js = JSON.stringify(d); let h = 0; for (let i = 0; i < js.length; i++) h = (h * 31 + js.charCodeAt(i)) | 0; const s = js.length + ':' + h; if (s === sig) return { same: 1, sig: s };
    return { sig: s, blob: new Blob(['{"v":1', k === 'study' ? ',"log":' + js : js.length > 2 ? ',' + js.slice(1, -1) : '', ',"saved":' + Date.now() + '}'], { type: 'application/json' }) };
  },
  /* pedaço do arquivo já em base64, do jeito que a ponte do Android recebe */
  async b64({ blob, o, n }) { const u = new Uint8Array(await blob.slice(o, o + n).arrayBuffer()); if (u.toBase64) return { s: u.toBase64() }; let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return { s: btoa(s) }; },
};
/* ---------- v2.65.0: desenho (PDF do Drive, exportar, miniatura) ----------
   O mesmo código de desenho da tela (geom, render, richtext, fade, tables, tecui, tec), carregado só na primeira vez, sobre OffscreenCanvas.
   O que o worker não tem é imitado aqui: document (tela de desenho, fontes) e Editor/Plugins vazios. Algo que ele não saiba fazer igual (fonte que não
   baixou, tipo de item de um plugin) = erro `NA`, e quem pediu desenha pelo caminho antigo. */
const NA = (m) => Object.assign(new Error('NA ' + m), { name: 'NA' });
const Draw = {
  on: false, bad: null,
  init() {
    if (this.on) return; const root = new URL('../', self.location.href).href, v = self.location.search, d = self.document;
    d.baseURI = root; d.fonts = self.fonts; d.getElementById = () => ({ addEventListener() {}, classList: { toggle() {}, add() {}, remove() {} }, style: {} });
    d.createElement = (t) => { if (t !== 'canvas') return { style: {}, setAttribute() {}, append() {}, getContext: () => null };
      const c = new OffscreenCanvas(1, 1), g = c.getContext.bind(c); c.getContext = (k, o) => g(k, { willReadFrequently: true, ...o }); /* memória comum, não da GPU: as folhas são lidas de volta inteiras */
      c.toBlob = (cb, type, quality) => c.convertToBlob({ type, quality }).then(cb, () => cb(null)); c.style = {}; return c; };
    self.Editor = { note: null, requestRender() {} }; self.Plugins = { renderers: {} };
    for (const f of ['geom', 'render', 'richtext', 'fade', 'tables', 'pdf', 'tec', 'tecui']) { try { importScripts(f + '.js' + v); } catch (e) { if (!/^(tec|tecui)$/.test(f)) throw e; } } /* os dois últimos ligam botões da tela no fim do arquivo: aqui só interessam as funções, já definidas */
    if (typeof exportNotePdf !== 'function' || typeof drawElement !== 'function' || typeof TecUI === 'undefined' || typeof Tec === 'undefined') throw NA('desenho');
    Fonts.link = (k) => (Fonts.ready[k] = Fonts.ready[k] || this.font(k)); PathLRU.max = Math.min(PathLRU.max, 4e5); this.on = true;
  },
  /* fonte do Google: no worker não há <link>; lê o CSS e registra cada arquivo */
  async font(k) {
    const f = FONT_MAP[k]; if (!f || !f[4]) return;
    try { const r = await fetch('https://fonts.googleapis.com/css2?family=' + f[4] + '&display=swap'); if (!r.ok) throw new Error(r.status); const css = await r.text(); let n = 0;
      for (const m of css.matchAll(/@font-face\s*{([^}]+)}/g)) { const g = (x) => ((m[1].match(new RegExp(x + ':\\s*([^;]+)')) || [])[1] || '').trim(); self.fonts.add(new FontFace(g('font-family').replace(/["']/g, ''), g('src'), { weight: g('font-weight') || '400', style: g('font-style') || 'normal', ...(g('unicode-range') ? { unicodeRange: g('unicode-range') } : {}) })); n++; }
      if (!n) throw new Error('vazio');
    } catch (e) { delete Fonts.ready[k]; this.bad = k; }
  },
  /* os traços de uma página, do banco; confere se tudo ali o worker sabe desenhar */
  async els(m, p) {
    if (m.split) p.elements = (await DB.get('pages', m.id + '/' + p.id)) || []; const F = new Set();
    for (const e of p.elements) { toPts32(e); if (e.type === 'text') { if (e.tw) F.add('inter'); else for (const r of rtRuns(e)) if (r.st.f && r.st.f !== 'sys') F.add(r.st.f); } else if (!['stroke', 'shape', 'image', 'table'].includes(e.type)) throw NA(e.type); }
    this.bad = null; for (const k of F) await Fonts.link(k); if (F.has('inter')) await Promise.all(['500', '600', '700'].map((w) => self.fonts.load(w + ' 14px Inter', 'Aá'))).catch(() => {}); if (this.bad) throw NA('fonte ' + this.bad);
  },
  async head(id) { this.init(); const m = await DB.get('notes', id); if (!m) return null; const n = { ...m, pages: m.pages.map((p) => ({ ...p })) }; return n; },
  free() { PathLRU.clear(); ImgCache.clear(); PdfCache.bmps.clear(); clearTimeout(this._t); this._t = setTimeout(() => { for (const p of PdfCache.docs.values()) p.then((d) => d && d.destroy && d.destroy()).catch(() => {}); PdfCache.docs.clear(); }, 3000); },
};
Object.assign(J, {
  /* PDF da nota (idx = só estas páginas); uma página na memória por vez */
  async pdf({ id, idx, opts }, say) {
    const n = await Draw.head(id); if (!n) return { none: 1 }; if (!self.PDFLib) importScripts('../vendor/pdf-lib.min.js'); const up = n.updated || 0; if (idx) n.pages = idx.map((i) => n.pages[i]);
    try {
      const blob = await exportNotePdf(n, say, { ...opts, load: async (p, on) => { if (on) { await Draw.els(n, p); return; } if (n.split) p.elements = []; PathLRU.clear(); ImgCache.clear(); } });
      const m2 = await DB.get('notes', id); if (!m2 || (m2.updated || 0) !== up) return { changed: 1, blob }; return { blob, title: n.title, folderId: n.folderId || null, updated: up };
    } finally { Draw.free(); }
  },
  /* uma página como imagem: {scale} ou {maxW} */
  async img({ id, i, scale, maxW, type = 'image/png', q }) {
    const n = await Draw.head(id), p = n && n.pages[i]; if (!p) return { none: 1 };
    try { await Draw.els(n, p); const cv = await renderPageCanvas(n, p, scale || 1, maxW ? { maxW } : {}), blob = await cv.convertToBlob({ type, quality: q }); cv.width = cv.height = 1; return { blob }; } finally { Draw.free(); }
  },
  async thumb({ id }) { const r = await J.img({ id, i: 0, maxW: 260, type: 'image/jpeg', q: 0.72 }); return r.blob ? { url: 'data:image/jpeg;base64,' + (await J.b64({ blob: r.blob, o: 0, n: r.blob.size })).s } : r; },
});
self.onmessage = async (e) => {
  const { i, op, a } = e.data;
  try { await J.open(); self.postMessage({ i, r: await J[op](a, (n, t) => self.postMessage({ i, pg: [n, t] })) }); } catch (er) { self.postMessage({ i, err: (er && (er.name + ': ' + er.message)) || 'erro' }); }
};
