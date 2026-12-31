'use strict';
/* ===== v2.89.0 — onde parei em cada aula, no Traço e no Leitor de estudos (pedido de 31/12/2026) =====
   Um arquivo pequeno no Drive (leitura.json, na pasta de dados, props traco:'read'), lido e escrito pelos dois; quem o cria é o Traço (escopo drive.file).
   {v:1, a:{<blobId>: {p: página do PDF (1…), t: quando (s), s: 't' Traço | 'l' Leitor, l: [[de,até]] páginas lidas, ini, fim: 'AAAA-MM-DD', r: {p, t: recado}}}}
   Fora do `a` (v2.93.0): d = trecho de hoje, combinado entre os dois: {k: 'AAAA-MM-DD', f: {<nome da pasta>: {b: blobId, a: página inicial, z: final, m: minutos do plano, t}}};
   vale o de quem abriu primeiro no dia (t menor). r = {<nome da pasta>: páginas por hora}, só o Traço escreve.
   Juntar: vale o `t` mais novo; `l` soma; `ini` fica com o menor. A mesma conta está em ~/leitor-estudos/leitura.py (docs/leitor.md): mudou aqui, mude lá.
   m = o arquivo na memória; nb = nota → blobId (só no aparelho). */
const Leitura = {
  m: {}, nb: {}, g: {}, seen: '', dirty: false, ok: false, busy: false, at: 0,
  async init() {
    const d = (await DB.get('meta', 'leitura')) || {}; this.m = d.a || {}; this.nb = d.nb || {}; this.g = d.g || {}; this.seen = d.seen || ''; this.dirty = !!d.dirty; this.ok = true;
    /* todas as aberturas passam por App.openNote; com lugar pedido (busca, questão) não mexe */
    const o = App.openNote; App.openNote = async function (id, at, ...a) { const v = at ? null : ((await DB.get('meta', 'views').catch(() => null)) || {})[id], r = await o.call(this, id, at, ...a); if (!at) Leitura.jump(id, v && v.at); return r; };
    setTimeout(() => this.index(), 6000); setInterval(() => this.tick(), 5000); setTimeout(() => this.sync(), 12000); setInterval(() => { if (!document.hidden) this.sync(); }, 180000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.dirty) this.sync(true); } else setTimeout(() => this.sync(), 3000); });
  },
  save() { return DB.put('meta', { a: this.m, nb: this.nb, g: this.g, seen: this.seen, dirty: this.dirty }, 'leitura').catch((e) => console.warn('leitura', e)); },
  /* o PDF de cada nota que é aula ou leitura (só o cabeçalho da nota; uma vez) */
  blob(n) { if (!n || n.tec) return null; const c = {}; for (const p of n.pages || []) if (p.pdf && p.pdf.blobId && !p.pdf.img) c[p.pdf.blobId] = (c[p.pdf.blobId] || 0) + 1; const b = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; return b ? b[0] : null; },
  async index() {
    let k = 0; for (const h of Object.values(Store.heads)) { if (!h.hasPdf || h.qb || h.img || h.id in this.nb) continue; if (Editor.note) return setTimeout(() => this.index(), 60000); const b = this.blob(await DB.get('notes', h.id)); this.nb[h.id] = b || 0; if (++k % 10 === 0) await sleep(30); }
    for (const id in this.nb) if (!Store.heads[id]) delete this.nb[id]; if (k) { await this.save(); if (!Editor.note && !Library.selecting && !Today.on()) Library.render(); }
  },
  of(id) { const b = this.nb[id]; return (b && this.m[b]) || null; },
  /* texto da linha da aula; null = ainda não abriu */
  say(h) { const e = this.of(h.id); if (!e) return null; if (e.fim) return 'lida'; return e.p > 1 ? `parou na ${Math.min(e.p, h.pages)} de ${h.pages}` : null; },
  join(a, b) {
    if (!a) return b; if (!b) return a; const n = (b.t || 0) > (a.t || 0) ? b : a, o = n === a ? b : a, r = { ...o, ...n }, L = [...(a.l || []), ...(b.l || [])].map((x) => [...x]).sort((x, y) => x[0] - y[0]), l = [];
    for (const x of L) { const z = l[l.length - 1]; if (z && x[0] <= z[1] + 1) z[1] = Math.max(z[1], x[1]); else l.push(x); } if (l.length) r.l = l; const i = [a.ini, b.ini].filter(Boolean).sort()[0]; if (i) r.ini = i; if (!('fim' in n)) delete r.fim; if (!('r' in n)) delete r.r; return r;
  },
  joinDay(a, b) { if (!a || !b) return a || b; if (a.k !== b.k) return a.k > b.k ? a : b; const f = { ...a.f }; for (const n in b.f) if (!f[n] || (b.f[n].t || 0) < (f[n].t || 0)) f[n] = b.f[n]; return { k: a.k, f }; },
  /* v2.94.0: o = {<nome da pasta>: [números das aulas que faltam, na ordem de leitura]}, só o Traço escreve */
  orders() { const o = {}; for (const [id, v] of Object.entries(Store.settings.ordA || {})) { const f = Store.folders.find((x) => x.id === id); if (f && Array.isArray(v) && v.length) o[f.name] = v; } return o; },
  rates() { const o = {}; for (const [id, v] of Object.entries(Store.settings.pgh || {})) { const f = Store.folders.find((x) => x.id === id); if (f) o[f.name] = v; } return o; },
  day(t) { const d = new Date(t), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; },
  /* página parada por 10 s na tela = é onde ele está */
  _p: null,
  tick() {
    const n = Editor.note; if (!this.ok || document.hidden || !n || n.tec) { this._p = null; return; } const pg = n.pages[Editor.currentPageIndex()], q = pg && pg.pdf && !pg.pdf.img ? pg.pdf : null; if (!q) { this._p = null; return; }
    const k = q.blobId + '|' + q.index, now = Date.now(); if (!this._p || this._p.k !== k) { this._p = { k, t: now }; return; } if (now - this._p.t < 10000 || this._p.ok) return; this._p.ok = 1;
    const e = this.m[q.blobId], p = q.index + 1; if (e && e.p === p && e.s === 't') return; this.m[q.blobId] = { ...(e || {}), p, t: Math.round(now / 1000), s: 't' }; if (e && e.r && p > e.r.p) delete this.m[q.blobId].r; /* passou do recado: resolvido */ if (!this.m[q.blobId].ini) this.m[q.blobId].ini = this.day(now); this.nb[n.id] = this.blob(n) || 0; this.dirty = true; this.save(); clearTimeout(this._s); this._s = setTimeout(() => this.sync(true), 25000);
  },
  /* abriu a aula e a última leitura foi no computador: continua dela */
  async jump(id, was) {
    const e = this.of(id), n = Editor.note; if (!e || e.s === 't' || !n || n.id !== id || e.t * 1000 <= (was || 0)) return; const b = this.nb[id], i = n.pages.findIndex((p) => p.pdf && p.pdf.blobId === b && p.pdf.index === e.p - 1); if (i < 0 || i === Editor.currentPageIndex()) return;
    Editor.goToPage(i); toast(e.r && e.r.t ? `Página ${e.p}, onde você parou no computador: ${e.r.t}` : `Página ${e.p}, onde você parou no computador`, 3500);
  },
  async sync(now) {
    if (!this.ok || this.busy || typeof PdfExt === 'undefined' || !PdfExt.on() || (!now && (Date.now() - this.at < 60000 || Drive.userBusy()))) return; this.busy = true; this.at = Date.now();
    try {
      const f = (await Drive.query(`appProperties has { key='traco' and value='read' }`)).sort((a, b) => Date.parse(a.createdTime) - Date.parse(b.createdTime))[0]; let R = null, J = {}, ch = false;
      if (f) { if (!Drive.entry('read')) await Drive.setEntry('read', { id: f.id, parent: (f.parents || [])[0] }); if (f.modifiedTime === this.seen && !this.dirty) return; J = (await Drive.api('GET', `https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`)) || {}; R = J.a || {};
        for (const k in R) { const j = this.join(this.m[k], R[k]); if (JSON.stringify(j) !== JSON.stringify(this.m[k])) { this.m[k] = j; ch = true; } } }
      const d = this.joinDay(this.g.d, J.d), rt = this.rates(), rr = Object.keys(rt).length ? rt : J.r, od = this.orders(), oo = Store.settings.ordA ? od : J.o, X = JSON.stringify, h = this.g.h && !(J.h && J.h.t > this.g.h.t) ? this.g.h : J.h; if (J.v && J.v.u) this.g.v = J.v; /* v2.96.0: endereço da ligação direta (vivo.js), escrito pelo Leitor; h = o dia pronto, escrito aqui. Gravar daqui mantém o v do Leitor: antes ia 1 por cima e o tablet perdia o endereço até ele escrever de novo */ if (X(d) !== X(this.g.d)) { this.g.d = d; ch = true; } /* v2.93.0 */
      const up = !R || Object.keys(this.m).some((k) => { const r = R[k]; return !r || (this.m[k].t || 0) > (r.t || 0) || JSON.stringify(this.m[k].l || []) !== JSON.stringify(r.l || []); }) || X(d) !== X(J.d) || X(rr) !== X(J.r) || X(oo) !== X(J.o) || X(h && h.l) !== X(J.h && J.h.l);
      if (up) await Drive.upsert('read', { name: 'leitura.json', mime: 'application/json', data: X({ ...J, v: this.g.v || 1, a: this.m, ...(d ? { d } : {}), ...(rr ? { r: rr } : {}), ...(oo ? { o: oo } : {}), ...(h ? { h } : {}) }), parent: await Drive.ensureDataFolder(), props: { traco: 'read' } });
      this.seen = up ? '' : f.modifiedTime; this.dirty = false; await this.save(); if (ch && !Editor.note && !Library.selecting) { if (Today.on()) Today.refresh(); else Library.render(); }
    } catch (e) { console.warn('leitura', e); } finally { this.busy = false; }
  },
};
