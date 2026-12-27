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
self.onmessage = async (e) => {
  const { i, op, a } = e.data;
  try { await J.open(); self.postMessage({ i, r: await J[op](a) }); } catch (er) { self.postMessage({ i, err: (er && (er.name + ': ' + er.message)) || 'erro' }); }
};
