'use strict';
/* ===== v2.98.0 — recorte do Leitor de estudos no caderno (pedido de 31/12/2026: tirava print da aula para colar na nota) =====
   No computador ele arrasta uma caixa em volta do exemplo (botão "Recortar para o caderno"); a imagem chega pela ligação direta (vivo.js, mensagem
   {y:'img', i: id, b: base64, t: tipo, w, h, fr: largura do recorte ÷ largura da página, n: aula, p: página}) e vira uma miniatura no alto da nota aberta.
   Tocar nela e depois na folha põe ali (caneta ou dedo; rolar e dar zoom continuam valendo no meio); arrastar a miniatura até o lugar também.
   L = os que ainda não foram postos (meta 'recortes'): sobrevivem a fechar e atualizar o app. ok = ids já recebidos (o Leitor reenvia até ter a resposta). */
const Recorte = {
  L: [], ok: [], arm: null, el: null, MAX: 4,
  async init() {
    const d = (await DB.get('meta', 'recortes')) || {}; this.L = d.L || []; this.ok = d.ok || [];
    const f = Editor.fingerTap; Editor.fingerTap = function (p, ...a) { if (Recorte.arm) return Recorte.put(p); return f.call(this, p, ...a); };
    const o = App.openNote; App.openNote = async function (...a) { const r = await o.apply(this, a); Recorte.paint(); return r; };
    const c = App.closeNote; App.closeNote = async function (...a) { Recorte.pick(null); const r = await c.apply(this, a); Recorte.paint(); return r; };
    this.paint();
  },
  save() { return DB.put('meta', { L: this.L, ok: this.ok }, 'recortes').catch((e) => logError(e, 'guardar recorte')); },
  async got(o) {
    if (!/^[\w-]{4,40}$/.test(o.i || '') || !(o.w > 0) || !(o.h > 0)) return; const isNew = !this.ok.includes(o.i);
    if (isNew) { this.L.push({ i: o.i, b: new Blob([Uint8Array.from(atob(o.b), (c) => c.charCodeAt(0))], { type: o.t === 'image/jpeg' ? o.t : 'image/png' }), w: o.w, h: o.h, fr: clamp(+o.fr || 0.5, 0.05, 1), n: String(o.n || '').slice(0, 120), p: +o.p || 0 }); this.ok = [...this.ok, o.i].slice(-60); await this.save(); this.paint(o.i); }
    Vivo.send({ y: 'img', ok: o.i }); /* só depois de guardado */
    if (isNew && !Editor.note) toast('Recorte do Leitor guardado: abra o caderno para colocar', 3000);
  },
  /* ---------- miniaturas ---------- */
  paint(fresh) {
    if (this.arm && !this.L.includes(this.arm)) this.arm = null; if (this.el) { for (const u of this.urls) URL.revokeObjectURL(u); this.el.remove(); this.el = null; } this.stage(); if (!Editor.note || !this.L.length) return; this.urls = [];
    const more = this.L.length - this.MAX, box = (this.el = el('div', { class: 'rcp', role: 'group', 'aria-label': 'Recortes do Leitor' }));
    for (const x of this.L.slice(-this.MAX).reverse()) { const u = URL.createObjectURL(x.b); this.urls.push(u); const nm = `Recorte${x.n ? ' de ' + x.n : ''}${x.p ? ', página ' + x.p : ''}`;
      const b = el('button', { class: 'rcp-t', 'aria-label': nm, 'aria-pressed': String(this.arm === x) }, el('img', { src: u, alt: '', draggable: false })); this.wire(b, x, u);
      box.append(el('div', { class: 'rcp-i' + (fresh === x.i && !Today.calm() ? ' in' : '') }, b, el('button', { class: 'rcp-x', title: 'Descartar', 'aria-label': 'Descartar ' + nm, onclick: () => this.drop(x) }, iconEl('x')))); }
    if (more > 0) box.append(el('span', { class: 'rcp-n' }, `mais ${more}`)); $('#editor').append(box);
  },
  stage() { if (Editor.stage) Editor.stage.classList.toggle('rcp-on', !!this.arm); },
  pick(x) { if (this.arm === x) return; this.arm = x; if (this.el) { const V = this.L.slice(-this.MAX).reverse(); this.el.querySelectorAll('.rcp-t').forEach((b, i) => b.setAttribute('aria-pressed', String(V[i] === x))); } this.stage(); if (x) hint('rcp', 'Toque na folha, onde o recorte entra', 3200); },
  drop(x) { const i = this.L.indexOf(x); if (i < 0) return; this.L.splice(i, 1); this.save(); this.paint(); Today.snack('Recorte descartado', () => { this.L.splice(i, 0, x); this.save(); this.paint(); }); },
  /* tocar = escolher; arrastar = levar até a folha. A mão apoiada logo depois da caneta não conta */
  wire(b, x, u) {
    let s = null, g = null; const end = () => { if (g) g.remove(); s = g = null; b.classList.remove('go'); };
    b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && (Palm.pen.down || performance.now() - Palm.pen.t < 500)) return; e.preventDefault(); s = { x: e.clientX, y: e.clientY }; try { b.setPointerCapture(e.pointerId); } catch (_) {} });
    b.addEventListener('pointermove', (e) => { if (!s) return; if (!g) { if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 12) return; const r = b.getBoundingClientRect(); g = el('img', { class: 'rcp-g', src: u, alt: '', style: { width: r.width + 'px' } }); document.body.append(g); b.classList.add('go'); } g.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`; });
    b.addEventListener('pointercancel', end);
    b.addEventListener('pointerup', (e) => {
      if (!s) return; const drag = !!g; end(); if (!drag) return this.pick(this.arm === x ? null : x); const r = this.el.getBoundingClientRect(), t = Editor.stage.getBoundingClientRect();
      if ((e.clientX > r.left - 8 && e.clientY < r.bottom + 8) || e.clientX < t.left || e.clientX > t.right || e.clientY < t.top || e.clientY > t.bottom) return; /* soltou de volta */ this.arm = x; this.put({ x: e.clientX - t.left, y: e.clientY - t.top }); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.pick(this.arm === x ? null : x); } });
  },
  /* ---------- na folha ---------- */
  async put(p) {
    const x = this.arm, E = Editor, n = E.note; if (!x || !n) return; this.pick(null);
    try {
      const w0 = E.toWorld(p.x, p.y); let pi = E.pageIndexAt(w0.x, w0.y, true); if (pi < 0) pi = E.currentPageIndex(); const l = E.local(pi, w0.x, w0.y), page = n.pages[pi], inf = n.mode === 'infinite';
      const bmp = await createImageBitmap(x.b), id = await Store.putBlob(x.b); if (E.note !== n || !n.pages.includes(page)) return; ImgCache.map.set(id, bmp);
      /* tamanho: o recorte ocupa da tela uma parte parecida com a que ocupava na página da aula */
      const vw = Math.min(E.W / E.cam.z, inf ? Infinity : page.w), vh = Math.min(E.H / E.cam.z, inf ? Infinity : page.h); let w = vw * clamp(x.fr * 0.7, 0.16, 0.7), h = (w * x.h) / x.w; if (h > vh * 0.7) { w *= (vh * 0.7) / h; h = vh * 0.7; }
      let X = l.x - w / 2, Y = l.y - h / 2; if (!inf) { X = clamp(X, 0, Math.max(0, page.w - w)); Y = clamp(Y, 0, Math.max(0, page.h - h)); }
      const e = { id: uid(), type: 'image', x: X, y: Y, w, h, blobId: id }; E.recAdd(page, e); E.opCommit(); this.L = this.L.filter((y) => y !== x); this.save(); this.paint();
      UI.setTool('lasso', true); E.sel = { pageId: page.id, ids: new Set([e.id]) }; E.requestRender();
    } catch (e) { logError(e, 'recorte do Leitor'); toast('Não deu para pôr o recorte. ' + whyMsg(e), 4000); }
  },
};
