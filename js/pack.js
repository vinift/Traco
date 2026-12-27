'use strict';
/* ===== v2.64.0 — Pack: pede ao js/pack-worker.js os arquivos do backup (nota compactada, listas, pedaços em base64) =====
   A tela só recebe o arquivo pronto. Sem Worker (service worker, banco só na memória, falha ao iniciar) `ok()` é falso e quem chama usa o caminho antigo. */
const Pack = {
  w: null, n: 0, wait: new Map(), bad: false, _t: 0,
  ok() { return !this.bad && typeof Worker === 'function' && typeof CompressionStream !== 'undefined' && !DB.mem; },
  start() {
    const v = ((document.querySelector('script[src*="js/pack.js"]') || {}).src || '').split('?')[1] || '';
    const w = this.w = new Worker('js/pack-worker.js' + (v ? '?' + v : ''));
    w.onmessage = (e) => { const { i, r, err, pg } = e.data, p = this.wait.get(i); if (!p) return; if (pg) return p[2] && p[2](pg[0], pg[1]); this.wait.delete(i); this.rest(); if (err) p[1](new Error(err)); else p[0](r); };
    w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); this.bad = true; console.warn('pack', e.message); this.stop(new Error('worker: ' + (e.message || 'não abriu'))); }; /* não abriu: volta ao caminho antigo até recarregar */
  },
  stop(err) { clearTimeout(this._t); if (this.w) this.w.terminate(); this.w = null; const L = [...this.wait.values()]; this.wait.clear(); for (const p of L) p[1](err || new Error('parado')); },
  rest() { clearTimeout(this._t); if (!this.wait.size) this._t = setTimeout(() => { if (!this.wait.size) this.stop(); }, 20000); }, /* parado 20 s: fecha e devolve a memória */
  ask(op, a, say) { if (!this.w) this.start(); clearTimeout(this._t); return new Promise((res, rej) => { const i = ++this.n; this.wait.set(i, [res, rej, say]); this.w.postMessage({ i, op, a }); }); },
  /* a nota aberta com algo ainda não gravado vai para o banco antes (o worker lê do banco). Só nesse caso: gravar marca a nota como alterada */
  async flush(id) { if (typeof Editor === 'undefined' || !Editor.note || Editor.note.id !== id) return; const h = Store.heads[id]; if (!h || h.updated !== Editor.note.updated) await Editor.saveNow(); },
  async note(id) { await this.flush(id); return this.ask('note', { id }); },
  /* v2.65.0: desenho no worker. Devolvem null quando ele não consegue fazer igual (ou não há worker): quem chamou desenha pelo caminho antigo */
  async draw(op, a, say) { if (!this.ok() || typeof OffscreenCanvas === 'undefined' || this.noDraw) return null; await this.flush(a.id); try { return await this.ask(op, a, say); } catch (e) { if (!/^(NA|Error: NA)/.test(e.message)) { console.warn('desenho no worker', e.message); if ((this._dn = (this._dn || 0) + 1) >= 3) this.noDraw = true; } return null; } },
  async pdf(id, o = {}, say) { return this.draw('pdf', { id, ...o }, say); },
  async img(id, i, o) { const r = await this.draw('img', { id, i, ...o }); return r && r.blob; },
  async thumb(note) { const r = await this.draw('thumb', { id: note.id }); return r && r.url ? r.url : makeThumb(note); },
  json(k, sig, o = {}) { return this.ask('json', { k, sig, ...o }); },
  b64(blob, o, n) { return this.ask('b64', { blob, o, n }).then((r) => r.s); },
};
