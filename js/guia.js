'use strict';
/* ===== v2.91.0 — o que ler hoje, e plano pronto (pedido de 31/12/2026: "você me falando quando, o que e quanto estudar") =====
   1. Linha embaixo do nome da matéria no Hoje: "Aula 11, p. 41 a 58". Aula = a mais adiantada que ele já abriu (Leitura) ou a seguinte, se acabou;
      páginas = as de teoria (fora os bancos de questões), do lugar em que parou, no ritmo dele (S.pgh[pasta] = páginas por hora, vem no plano pronto; sem ritmo, só onde parou).
      O trecho do dia não anda enquanto ele lê (D.f). NADA é pulado: a ideia de passar assunto pelo teste foi medida e descartada (docs/leitor.md).
   2. Plano pronto: {"traco_ia":"agenda", nome, de, ate, dias: {"1": [["Informática","e",60], …]}, ritmo: {"Informática": 35}} colado em Colar resposta; prévia, Usar e Desfazer.
   T = nota → {n: páginas do PDF, s: [[de,até]] teoria}, lido uma vez em segundo plano. */
const Guia = {
  T: {}, D: {}, ok: false, _q: 0,
  async init() { const m = (await DB.get('meta', 'guia')) || {}; this.T = m.T || {}; this.D = m.D || {}; this.ok = true; if (Today.on()) Today.refresh(); },
  save() { return DB.put('meta', { T: this.T, D: this.D }, 'guia').catch((e) => console.warn('guia', e)); },
  /* aulas de leitura da matéria, em ordem; com simplificada e completa do mesmo número, a simplificada */
  list(f) { const by = new Map(); for (const h of Estr.lessons({ id: f })) { const k = h.folderId === f && !Estr.onlyQ(h.title) && Shelf.num(h.title); if (k && (!by.has(k) || Estr.simp(h.title))) by.set(k, h); } return [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([k, h]) => ({ k, h })); },
  segs(h) { const t = this.T[h.id]; return t && t.n === h.pages ? t.s : null; },
  done(h) { const e = Leitura.of(h.id), s = this.segs(h); return !!e && (!!e.fim || (s && s.length ? e.p >= s[s.length - 1][1] : e.p >= h.pages)); },
  /* aula de agora e a página em que ele está */
  at(f) {
    const L = this.list(f); let i = -1; L.forEach((x, j) => { const e = Leitura.of(x.h.id); if (e && (e.fim || e.p > 2)) i = j; }); if (i < 0) i = 0; while (L[i] && this.done(L[i].h)) i++;
    const x = L[i]; if (!x) return null; const e = Leitura.of(x.h.id); return { ...x, p: (e && e.p) || 1 };
  },
  /* n páginas de teoria a partir de p: [de, até] */
  span(s, p, n) { let a = 0, b = 0; for (const [x, y] of s) { if (y < p) continue; const i = Math.max(x, p); if (!a) a = i; const j = Math.min(y, i + n - 1); b = j; n -= j - i + 1; if (n <= 0) break; } return a ? [a, b] : null; },
  today(f, min) {
    if (!this.ok || typeof Leitura === 'undefined' || !Leitura.ok) return null; const k = StudyTimer.dayKey(Date.now()); if (this.D.k !== k) this.D = { k, f: {} };
    const now = this.at(f); if (!now) return null; let d = this.D.f[f]; if (!d || !Store.heads[d.h] || (d.h !== now.h.id && !this.done(Store.heads[d.h]))) { d = this.D.f[f] = { h: now.h.id, p: now.p }; this.save(); }
    const h = Store.heads[d.h], s = this.segs(h), r = +(Store.settings.pgh || {})[f] || 0; if (r && !s) this.want(h); const g = r && s && s.length ? this.span(s, Math.min(d.p, s[s.length - 1][1]), Math.max(1, Math.round((r * min) / 60))) : [d.p, d.p]; if (!g) return null;
    const n = Shelf.num(h.title), nm = n === 'EX' ? 'Aula extra' : 'Aula ' + n; return { h, a: g[0], b: g[1], ok: this.done(h) || (r && s && now.h.id === d.h && now.p > g[1]), t: r && s ? (g[1] > g[0] ? `${nm}, p. ${g[0]} a ${g[1]}` : `${nm}, p. ${g[0]}`) : g[0] > 2 ? `${nm}, da p. ${g[0]}` : nm };
  },
  async open(g) { const e = Leitura.of(g.h.id); await App.openNote(g.h.id); const p = e && e.p >= g.a && e.p <= g.b ? e.p : g.a, n = Editor.note; if (!n || n.id !== g.h.id) return; const i = n.pages.findIndex((x) => x.pdf && x.pdf.index === p - 1); if (i >= 0 && i !== Editor.currentPageIndex()) Editor.goToPage(i); },
  /* onde está a teoria: lê os títulos em segundo plano, com o app parado e nenhuma nota aberta */
  want(h) { this._w = this._w || new Set(); if (this._w.has(h.id)) return; this._w.add(h.id); this._q = Promise.resolve(this._q).then(() => this.scan(h)).catch((e) => console.warn('guia', e)); },
  async scan(h) {
    const idle = async () => { while (Editor.note || document.hidden || StudyTimer.st.running) await new Promise((r) => setTimeout(r, 5000)); }; await new Promise((r) => setTimeout(r, 1500)); await idle(); const b = Leitura.nb[h.id] || (await Estr.blobOf(h.id)); if (!b) return;
    const doc = await PdfCache.doc(b), P = [];
    for (let i = 0; i < doc.numPages; i++) { if (i % 8 === 7) { await new Promise((r) => setTimeout(r, 30)); await idle(); } let L = []; try { L = await PdfFind.readPage({ blobId: b, index: i }); } catch (_) {} P.push(L); }
    const s = this.theory(P);
    try { await PdfFind.save(b); } catch (_) {} this.T[h.id] = { n: h.pages, s }; for (const id in this.T) if (!Store.heads[id]) delete this.T[id]; await this.save(); if (Today.on()) Today.refresh();
  },

  /* trechos de teoria: até o título de questões; depois do gabarito, o próximo título grande abre teoria de novo */
  theory(P) {
    const s = []; let k = null; P.forEach((L, i) => { let th = !k, n = 0; for (const l of L) { const t = String(l[0]).trim(); if (!t) continue; n++; if (!Estr.isHdr(l) || (i && i < 5 && !k)) continue; /* índice */ const q = Estr.kind(t); if (q) { if (!k && n < 8) th = false; k = q; } else if (k === 'gab' && /[A-Za-zÀ-ú]{2}/.test(t)) { k = null; th = true; } }
      if (th) { const z = s[s.length - 1]; if (z && z[1] === i) z[1] = i + 1; else s.push([i + 1, i + 1]); } }); return s;
  },

  /* ---------- plano pronto ---------- */
  K: { e: ['book', 'Estudo'], q: ['pen', 'Questões'], v: ['hist', 'Revisão'], r: ['redo', 'Erros'] },
  mat(n) { if (n === '*' || /^(revis|geral|erros)/i.test(n)) return '*'; const N = (s) => String(s).normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase(), L = Store.folders.filter((f) => !f.trashed), c = L.filter((f) => N(f.name) === N(n)), z = c.length ? c : L.filter((f) => Shelf.alike(f.name, n)); return (z.find((f) => f.subject) || z.find((f) => f.parentId) || z[0] || {}).id || null; },
  read(j) {
    const day = /^\d{4}-\d{2}-\d{2}$/; if (!day.test(j.de || '') || !day.test(j.ate || '') || j.ate < j.de || !j.dias) throw new Error('o plano veio sem datas ou sem dias'); const miss = new Set(), days = {}; let tot = 0;
    for (let d = 0; d < 7; d++) days[d] = (j.dias[d] || []).map(([m, k, min]) => { const f = k === 'r' ? '*' : this.mat(m); if (!f) miss.add(m); if (!this.K[k] || !(+min > 0)) throw new Error('item do plano fora do formato'); tot += +min; return { id: uid(), f, k, min: Math.min(600, Math.round(+min)) }; });
    if (miss.size) throw new Error(`não achei a pasta de ${[...miss].join(', ')}`); if (!tot) throw new Error('o plano veio vazio'); const pgh = {}; for (const [m, v] of Object.entries(j.ritmo || {})) { const f = this.mat(m); if (f && f !== '*' && +v > 0) pgh[f] = Math.min(200, +v); } return { nome: String(j.nome || 'Plano pronto').slice(0, 40), de: j.de, ate: j.ate, days, pgh, tot };
  },
  use(A) {
    const P = StudyPlan.ensure(), S = Store.settings, old = clone({ plans: P.plans, cycle: P.cycle, weeks: P.weeks || {}, periods: P.periods || [] }), pg = clone(S.pgh || {}), subj = []; 
    P.plans = P.plans.filter((x) => !(x.ag && x.name === A.nome)); const keep = new Set(P.plans.map((x) => x.id)), p = { id: uid(), name: A.nome, days: A.days, ag: 1 }; P.plans.push(p);
    P.periods = [{ id: uid(), name: A.nome, from: A.de, to: A.ate, plan: p.id }, ...(P.periods || []).filter((x) => keep.has(x.plan))]; /* na frente: vale mais que as férias em volta (periodAt e plano.py do Leitor pegam o primeiro) */
    for (const L of Object.values(A.days)) for (const x of L) { const f = Store.folders.find((y) => y.id === x.f); if (f && !f.subject) { f.subject = true; subj.push(f); } } if (subj.length) Store.saveFolders(); if (Object.keys(A.pgh).length) { S.pgh = { ...pg, ...A.pgh }; Store.saveSettings(); }
    StudyPlan.save(); if (Today.on()) Today.refresh(); return () => { Object.assign(P, old); for (const f of subj) f.subject = false; if (subj.length) Store.saveFolders(); S.pgh = pg; Store.saveSettings(); StudyPlan.save(); if (Today.on()) Today.refresh(); };
  },
  /* prévia: um dia por linha */
  async show(j) {
    const A = this.read(j), D = (k) => new Date(k + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }), sum = (L) => L.reduce((n, x) => n + x.min, 0);
    const row = (d) => { const L = A.days[d]; return el('div', { class: 'gui-d' }, el('b', {}, PU_DN[d]), el('span', {}, ...(L.length ? [...L.reduce((m, x) => { const k = x.k === 'r' ? 'r' : x.f; (m.get(k) || m.set(k, []).get(k)).push(x); return m; }, new Map()).values()].map((G) => { const x = G[0], f = Store.folders.find((y) => y.id === x.f), s = el('i', {}, el('span', {}, f ? f.name : this.K[x.k][1]), ...G.map((y) => el('span', { class: 'gui-m', title: this.K[y.k][1], 'aria-label': `${this.K[y.k][1]} ${y.min} min`, html: tdSvg(this.K[y.k][0]) + y.min }))); s.style.setProperty('--c', x.k === 'r' ? RV_SUBJ.color : f ? f.color : RW_SUBJ.color); return s; }) : [el('em', {}, 'Descanso')])), el('small', {}, L.length ? Today.dur(sum(L) * 60000) : '')); };
    const r = await openModal({ title: A.nome, body: el('div', { class: 'gui' }, el('p', { class: 'muted' }, `De ${D(A.de)} a ${D(A.ate)}. Depois, volta o plano de antes.`), ...[1, 2, 3, 4, 5, 6, 0].map(row)), buttons: [{ label: 'Agora não' }, { label: 'Usar', cls: 'primary', action: () => 'ok' }] });
    if (r === 'ok') { const u = this.use(A); Today.snack(`${A.nome}: plano em uso`, u); } return r;
  },
};
