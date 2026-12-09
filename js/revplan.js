/* v1.85: plano de revisão por TEMAS.
   Os assuntos do TEC são muito picados ("Equivalências Lógicas", "Tabela Verdade…"): aqui eles são juntados pelo MATERIAL da
   matéria — as notas da pasta-matéria (PDFs das aulas, resumos, escrita lida pelo OCR), menos os cadernos de questões/erros.
   - Índice (build): texto de cada página (PdfFind.readPage, com cache; linhas do OCR), linhas repetidas (cabeçalho/rodapé)
     e páginas de sumário fora; títulos achados pelo tamanho da letra (classe = altura/mediana, arredondada a 0,1, que aparece em
     ≥ 2 páginas; a maior = capítulo; linhas de tabela fora) ou pelo sumário manual da nota (note.toc, nível 1 = capítulo).
   - Busca (match): radicais das palavras do assunto (o que está entre parênteses pesa metade), BM25 por página + título na
     página + linhas com 2 ou mais termos; páginas de "Questões comentadas / Lista / Gabarito" pesam 35%. O capítulo com mais
     pontos (com ≥ 50% do peso do assunto achado) vira o TEMA; as melhores páginas viram "Reler".
   - Ajustes do usuário: S.revMap[matéria][assunto] = {k, n} (mover assunto de tema), S.revDone[matéria|tema] = quando marcou
     "revisei" (vale até errar de novo naquele tema), S.revRead['nota:página'] = página relida (✓). */
const RevPlan = {
  STOP: new Set(('a o e os as de da do das dos em no na nos nas um uma uns umas por para pra com sem sob sobre entre ate que se ou nao ao aos pelo pela pelos pelas ' +
    'seu sua seus suas lhe como mais menos ja tambem quando onde qual quais quem este esta isto esse essa isso aquele aquela ser sao foi tem ter ha ' +
    'inclui incluindo geral gerais outros outras outro outra etc parte ii iii nocoes nocao aspectos demais demais seus').split(' ')),
  nrm(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); },
  stem(w) {
    if (/^\d+$/.test(w)) return w;
    if (w.length > 4) { if (/(oe|ae)s$/.test(w)) w = w.slice(0, -3) + 'ao'; else if (/ais$/.test(w)) w = w.slice(0, -2) + 'l'; else if (/eis$/.test(w)) w = w.slice(0, -3) + 'el'; else if (/ns$/.test(w)) w = w.slice(0, -2) + 'm'; else if (/[rzs]es$/.test(w)) w = w.slice(0, -2); else if (/s$/.test(w)) w = w.slice(0, -1); }
    if (w.length > 5 && /[aeo]$/.test(w)) w = w.slice(0, -1);
    return w.slice(0, 7);
  },
  toks(s) { const out = []; for (const w of this.nrm(s).match(/[a-z0-9]+/g) || []) { if (w.length < 3 || this.STOP.has(w) || /^\d+$/.test(w)) continue; out.push(this.stem(w)); } return out; },
  key(s) { return this.nrm(s).replace(/\d+/g, '#').replace(/\s+/g, ' ').trim(); },
  /* "3 - CONJUNÇÕES COORDENATIVAS" → "Conjunções coordenativas" */
  pretty(t) {
    let s = String(t || '').replace(/\s+/g, ' ').trim().replace(/^(cap[ií]tulo\s+)?\d+(\.\d+)*\s*[-–.)]?\s+/i, '').replace(/[\s:–-]+$/, '');
    const up = (s.match(/[A-ZÀ-Ý]/g) || []).length, lo = (s.match(/[a-zà-ÿ]/g) || []).length; if (up > lo * 2) s = s.toLowerCase();
    return s ? s[0].toUpperCase() + s.slice(1) : String(t || '').trim();
  },
  QZ: /quest(ao|oes)|gabarito|lista de exerc|exercicios|simulado/,

  /* ---------- material da matéria ---------- */
  materialIds(sk) {
    const S = Store.settings, F = Store.folders.find((x) => x.id === sk), qb = F && F.qNote, out = [];
    for (const id of Object.keys(Store.heads)) { const h = Store.heads[id]; if (id === qb || id === S.tecErrNote || h.qb) continue; if (subjectOfNote(id).key === sk) out.push(id); }
    return out;
  },
  _idx: new Map(), /* matéria → {sig, notes, df, N, avg, mc: Map assunto→match} */
  _bld: new Map(), /* matéria → promessa */
  prog: {}, /* matéria → [feitas, total] */
  sig(ids) { return ids.map((id) => id + ':' + (Store.heads[id].updated || 0)).sort().join(','); },
  ready(sk) { const I = this._idx.get(sk); return !!I && I.sig === this.sig(this.materialIds(sk)); },
  /* lê o material (uma vez; depois só refaz se alguma nota mudou — o texto dos PDFs fica guardado pelo PdfFind) */
  build(sk, onProg) {
    if (this.ready(sk)) return Promise.resolve(this._idx.get(sk)); if (this._bld.has(sk)) return this._bld.get(sk);
    const pr = this._build(sk, onProg).finally(() => this._bld.delete(sk)); this._bld.set(sk, pr); return pr;
  },
  async _build(sk, onProg) {
    const ids = this.materialIds(sk), sig = this.sig(ids), metas = [];
    for (const id of ids) { try { const m = await DB.get('notes', id); if (m && !m.tec && !m.bank) metas.push(m); } catch (_) {} }
    const total = metas.reduce((a, m) => a + m.pages.length, 0); let done = 0; this.prog[sk] = [0, total];
    const notes = [], blobs = new Set();
    for (const m of metas) {
      const pages = [];
      for (const p of m.pages) {
        const lines = [];
        if (p.pdf) { blobs.add(p.pdf.blobId); let L = []; try { L = (await PdfFind.readPage(p.pdf)) || []; } catch (_) {}
          for (const [t, y, h, sg] of L) { if (!t || !sg || !sg.length) continue; const x = sg[0][1], last = sg[sg.length - 1]; let tbl = false; for (let i = 1; i < sg.length; i++) if (sg[i][1] - (sg[i - 1][1] + sg[i - 1][2]) > h * 1.5) tbl = true; lines.push({ t, x, y, w: last[1] + last[2] - x, h, pdf: 1, tbl }); } }
        for (const L of (p.ocr && p.ocr.lines) || []) if (L && L.t) lines.push({ t: L.t + (L.a && L.a.length ? ' ' + L.a.join(' ') : ''), x: L.x, y: L.y, w: L.w, h: L.h });
        pages.push({ pid: p.id, lines });
        if (++done % 8 === 0) { this.prog[sk] = [done, total]; onProg && onProg(done, total); await new Promise((r) => setTimeout(r, 0)); }
      }
      const toc = (m.toc || []).filter((x) => x && x.t).map((x) => ({ pi: m.pages.findIndex((p) => p.id === x.pg), y: x.r ? x.r[1] : 0, t: x.t, lv: x.lv || 1 })).filter((x) => x.pi >= 0);
      notes.push(this.docIndex(m.id, m.title || 'Sem título', pages, toc));
    }
    for (const b of blobs) try { await PdfFind.save(b); } catch (_) {}
    const df = new Map(); let N = 0, tl = 0;
    for (const n of notes) for (const P of n.pages) { if (P.toc) continue; N++; tl += P.len; for (const t of P.tf.keys()) df.set(t, (df.get(t) || 0) + 1); }
    const I = { sig, notes, df, N, avg: N ? tl / N : 1, mc: new Map() }; this._idx.set(sk, I); this.prog[sk] = [total, total]; return I;
  },
  /* uma nota → páginas com radicais, capítulos e subtítulos */
  docIndex(id, title, pages, toc) {
    const nP = pages.length, rep = new Map();
    for (const P of pages) for (const k of new Set(P.lines.map((L) => this.key(L.t)))) rep.set(k, (rep.get(k) || 0) + 1);
    const repMin = Math.max(3, nP * 0.2);
    for (const P of pages) { P.lines = P.lines.filter((L) => !(L.pdf && rep.get(this.key(L.t)) >= repMin)); const n = this.nrm; P.toc = P.lines.filter((L) => /(\.{3,}|…)\s*\d{1,3}\s*$/.test(L.t)).length >= 4 || P.lines.some((L) => /^\s*(sumario|indice)\s*$/.test(n.call(this, L.t))); }
    /* títulos pelo tamanho da letra */
    const hs = []; for (const P of pages) if (!P.toc) for (const L of P.lines) if (L.pdf) hs.push([L.h, L.t.length]);
    hs.sort((a, b) => a[0] - b[0]); const tot = hs.reduce((a, x) => a + x[1], 0); let acc = 0, med = 0; for (const x of hs) { acc += x[1]; if (acc >= tot / 2) { med = x[0]; break; } }
    let heads = [];
    if (toc.length >= 2) { const m1 = Math.min(...toc.map((x) => x.lv)); heads = toc.map((x) => ({ pi: x.pi, y: x.y, t: x.t, lv: x.lv === m1 ? 1 : 2 })); }
    else if (med > 0) {
      const cand = [];
      pages.forEach((P, pi) => { if (P.toc || (pi === 0 && nP > 3)) return; for (const L of P.lines) { const t = L.t.trim(); if (!L.pdf || L.tbl || L.h < med * 1.15 || t.length < 3 || t.length > 110 || !/[a-zà-ÿ]{3}/i.test(t) || /[,;]$/.test(t)) continue;
        const c = Math.round((L.h / med) * 10) / 10, pv = cand[cand.length - 1];
        if (pv && pv.pi === pi && pv.c === c && L.y - (pv.y2) < L.h * 0.8) { pv.t += ' ' + t; pv.y2 = L.y + L.h; } else cand.push({ pi, y: L.y, y2: L.y + L.h, t, c }); } });
      const pg = new Map(); for (const x of cand) (pg.get(x.c) || pg.set(x.c, new Set()).get(x.c)).add(x.pi);
      const cls = [...pg.entries()].filter(([, s]) => s.size >= 2).map(([c]) => c).sort((a, b) => b - a);
      if (cls.length) heads = cand.filter((x) => cls.includes(x.c)).map((x) => ({ pi: x.pi, y: x.y, t: x.t, lv: x.c === cls[0] ? 1 : 2 }));
    }
    heads.sort((a, b) => a.pi - b.pi || a.y - b.y);
    const chs = heads.filter((h) => h.lv === 1).map((h) => ({ t: h.t, pi: h.pi, q: this.QZ.test(this.nrm(h.t)), st: new Set(this.toks(h.t)) }));
    let ci = -1, hi = -1, sub = null; const out = [];
    pages.forEach((P, pi) => {
      while (ci + 1 < chs.length && chs[ci + 1].pi <= pi) ci++;
      const hsP = new Set(); while (hi + 1 < heads.length && heads[hi + 1].pi <= pi) { hi++; if (heads[hi].pi === pi) for (const t of this.toks(heads[hi].t)) hsP.add(t); sub = heads[hi].t; }
      const tf = new Map(); let len = 0; if (!P.toc) for (const L of P.lines) for (const t of this.toks(L.t)) { tf.set(t, (tf.get(t) || 0) + 1); len++; }
      out.push({ pid: P.pid, tf, len, hs: hsP, ch: ci, sub, toc: P.toc, q: ci >= 0 && chs[ci].q, lines: P.lines });
    });
    return { id, title, pages: out, chs };
  },

  /* ---------- assunto → páginas e tema ---------- */
  query(ass) {
    const s = String(ass || ''), k = s.indexOf('('), q = new Map();
    for (const t of this.toks(k > 0 ? s.slice(0, k) : s)) q.set(t, 1);
    if (k > 0) for (const t of this.toks(s.slice(k))) if (!q.has(t)) q.set(t, 0.5);
    return q;
  },
  match(I, ass) {
    if (I.mc.has(ass)) return I.mc.get(ass);
    const q = this.query(ass), res = { pages: [], theme: null }; I.mc.set(ass, res); if (!q.size || !I.N) return res;
    const idf = (t) => { const d = I.df.get(t) || 0; return Math.log(1 + (I.N - d + 0.5) / (d + 0.5)); }, Q = [...q].map(([t, w]) => [t, w, idf(t)]), W = Q.reduce((a, [, w, f]) => a + w * f, 0), k1 = 1.2, b = 0.5;
    const pages = [], chs = new Map();
    for (const n of I.notes) n.pages.forEach((P, pi) => {
      if (P.toc || !P.len) return; let s = 0, cov = 0;
      for (const [t, w, f] of Q) { const c = P.tf.get(t) || 0; if (c) { s += (w * f * c * (k1 + 1)) / (c + k1 * (1 - b + (b * P.len) / I.avg)); cov += w * f; } if (P.hs.has(t)) s += 1.5 * w * f; }
      if (!s) return; let nl = 0; if (Q.length > 1) for (const L of P.lines) { let m = 0; const st = new Set(this.toks(L.t)); for (const [t] of Q) if (st.has(t)) m++; if (m >= 2 && ++nl >= 4) break; }
      s *= 1 + 0.15 * nl; if (P.q) s *= 0.35;
      const o = { n, pi, s, cov: W ? cov / W : 0 }; pages.push(o);
      if (P.ch >= 0 && !P.q) { const ck = n.id + '|' + P.ch; let c = chs.get(ck); if (!c) chs.set(ck, (c = { n, ci: P.ch, ps: [], found: new Set(), pc: 0 })); c.ps.push(s); c.pc = Math.max(c.pc, o.cov); for (const [t] of Q) if (P.tf.has(t)) c.found.add(t); }
    });
    let best = null;
    for (const c of chs.values()) { const ch = c.n.chs[c.ci]; for (const t of ch.st) if (q.has(t)) c.found.add(t); c.ps.sort((a, b) => b - a); let sc = c.ps.slice(0, 3).reduce((a, x) => a + x, 0); for (const [t, w, f] of Q) if (ch.st.has(t)) sc += 2 * w * f;
      const cov = W ? Q.reduce((a, [t, w, f]) => a + (c.found.has(t) ? w * f : 0), 0) / W : 0, tc = W ? Q.reduce((a, [t, w, f]) => a + (ch.st.has(t) ? w * f : 0), 0) / W : 0;
      if (cov >= 0.5 && (c.pc >= 0.6 || tc >= 0.3) && (!best || sc > best.sc)) best = { ...c, sc }; } /* os termos juntos numa página, ou no título do capítulo */
    pages.sort((a, b) => b.s - a.s); const top = pages[0];
    if (best) { const ch = best.n.chs[best.ci]; res.theme = { k: best.n.id + '|' + this.key(ch.t), n: this.pretty(ch.t), note: best.n.id, nt: best.n.title }; }
    else if (top && top.cov >= 0.5 && !top.n.chs.length) res.theme = { k: top.n.id + '|*', n: top.n.title, note: top.n.id, nt: top.n.title }; /* nota sem capítulos (resumo à mão): o tema é a nota */
    if (top) res.pages = pages.filter((o) => !o.n.pages[o.pi].q && o.s >= top.s * 0.4 && o.cov >= 0.4).slice(0, 6).map((o) => ({ note: o.n.id, nt: o.n.title, pi: o.pi, pid: o.n.pages[o.pi].pid, s: o.s, sub: o.n.pages[o.pi].sub, q }));
    return res;
  },
  /* linhas da página com os termos (para destacar ao abrir) e um trecho */
  hits(I, pg) {
    const n = I.notes.find((x) => x.id === pg.note), P = n && n.pages[pg.pi]; if (!P) return { rects: [], snip: '' };
    const L = P.lines.map((L) => { let s = 0; const st = new Set(this.toks(L.t)); for (const [t, w] of pg.q) if (st.has(t)) s += w * Math.log(1 + I.N / (1 + (I.df.get(t) || 0))); return [L, s]; }).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { rects: L.map(([l]) => ({ x: l.x - 3, y: l.y - 2, w: l.w + 6, h: l.h + 4 })), snip: L.length ? L.sort((a, b) => a[0].y - b[0].y)[0][0].t.trim().slice(0, 90) : '' };
  },

  /* ---------- temas de uma matéria ---------- */
  /* act = itens de Tec.rev() desta matéria (em revisão). Devolve temas ordenados (os marcados "revisei" vão para o fim). */
  themes(sk, act) {
    const S = Store.settings, I = this.ready(sk) ? this._idx.get(sk) : null, map = (S.revMap || {})[sk] || {}, T = new Map(), byA = new Map();
    for (const x of act) { const a = x.ass || 'Sem assunto'; (byA.get(a) || byA.set(a, []).get(a)).push(x); }
    const qa = (StudyTimer.log.qa || []).filter((x) => x[6] === 'tec' && x[4] && StudyTimer.ansSubj(x).key === sk);
    for (const [a, L] of byA) {
      const m = I ? this.match(I, a) : { pages: [], theme: null }, ov = map[a], au = S.revBy === 'aula'; let th = ov ? { k: ov.k, n: ov.n, note: ov.note || null, nt: ov.nt || '', man: 1 } : m.theme || { k: 'a|' + a, n: a, solo: 1 };
      if (au && !ov && th.note) th = { k: 'n|' + th.note, n: th.nt, note: th.note, nt: '', aula: 1 }; /* visão mais ampla: a aula inteira */
      let o = T.get(th.k); if (!o) T.set(th.k, (o = { ...th, ass: new Map(), items: [], pages: [], due: 0, w: 0 })); o.ass.set(a, L); o.items.push(...L);
      for (const p of m.pages) if (!o.pages.some((y) => y.note === p.note && y.pi === p.pi)) o.pages.push(p);
    }
    const now = Date.now(), done = S.revDone || {};
    for (const o of T.values()) {
      o.items.sort((x, y) => x.due - y.due); o.due = o.items.filter((x) => x.due <= now).length; o.w = o.items.reduce((a, x) => a + (x.st === 'err' ? 2 : 1), 0) + o.due;
      o.pages.sort((a, b) => b.s - a.s); o.pages = o.pages.slice(0, 8);
      let ok = 0, n = 0, last = 0; for (const x of qa) if (o.ass.has(x[4])) { n++; if (x[1] && !x[5]) ok++; else last = Math.max(last, x[0]); } o.rate = n ? ok / n : null; o.nq = n; o.last = last;
      const d = done[sk + '|' + o.k]; o.done = d && d > last ? d : 0;
    }
    return [...T.values()].sort((a, b) => (!!a.done - !!b.done) || b.w - a.w || (a.rate ?? 1) - (b.rate ?? 1));
  },
  setDone(sk, k, on) { const S = Store.settings, D = S.revDone || (S.revDone = {}); if (on) D[sk + '|' + k] = Date.now(); else delete D[sk + '|' + k]; Store.saveSettings(); },
  readKey(p) { return p.note + ':' + p.pid; },
  isRead(p) { return !!(Store.settings.revRead || {})[this.readKey(p)]; },
  toggleRead(p) { const S = Store.settings, R = S.revRead || (S.revRead = {}), k = this.readKey(p); if (R[k]) delete R[k]; else R[k] = Date.now(); const ks = Object.keys(R); if (ks.length > 600) ks.sort((a, b) => R[a] - R[b]).slice(0, ks.length - 600).forEach((x) => delete R[x]); Store.saveSettings(); },
  /* mover um assunto (ou todos de um tema) para outro tema */
  moveAss(sk, ass, th) { const S = Store.settings, M = S.revMap || (S.revMap = {}), m = M[sk] || (M[sk] = {}); for (const a of ass) { if (th) m[a] = { k: th.k, n: th.n, note: th.note || null, nt: th.nt || '' }; else delete m[a]; } Store.saveSettings(); },
  movePop(anchor, sk, ass, cur, list, rerender) {
    const pick = (th) => { closePop(); this.moveAss(sk, ass, th); rerender(); };
    const box = el('div', { class: 'nmenu rt-move' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, ass.length > 1 ? `Juntar o tema "${cur.n}" com…` : `Mover "${ass[0]}" para…`), el('small', {}, 'o tema fica assim até você mudar de novo'))),
      el('div', { class: 'nm-list' }, ...list.filter((t) => t.k !== cur.k).slice(0, 30).map((t) => el('button', { class: 'nm-item', onclick: () => pick(t) }, el('span', {}, t.n, el('small', {}, t.nt || (t.solo ? 'assunto' : ''))))),
        el('button', { class: 'nm-item', onclick: async () => { closePop(); const n = await askText('Nome do tema', '', 'Ex.: Lógica proposicional'); if (n && n.trim()) { this.moveAss(sk, ass, { k: 'u|' + this.key(n), n: n.trim() }); rerender(); } } }, el('span', {}, '＋ Tema novo…')),
        ass.some((a) => ((Store.settings.revMap || {})[sk] || {})[a]) ? el('button', { class: 'nm-item', onclick: () => pick(null) }, el('span', {}, '↺ Voltar ao automático', el('small', {}, 'pelo material'))) : null));
    openPop(anchor, box);
  },
  /* abre a página do material com os trechos marcados */
  async goPage(I, p, leave) {
    const h = this.hits(I, p); if (!Store.heads[p.note]) return toast('Essa nota não existe mais', 2000); leave && leave();
    try { if (!Editor.note || Editor.note.id !== p.note) await App.openNote(p.note); const i = Editor.note.pages.findIndex((x) => x.id === p.pid); if (i < 0) return;
      setTimeout(() => { if (h.rects.length) Editor.flashRects(i, h.rects, true, 'keep'); else Editor.goToPage(i); }, 80); this.backPill(); } catch (e) { logError(e, 'plano de revisão'); }
  },
  /* pílula "‹ Plano de revisão" na nota aberta pelo plano */
  backPill() {
    const ctx = this._ctx; if (!ctx) return; let b = $('#rtBack'); if (b) b.remove();
    b = el('div', { id: 'rtBack', class: 'rt-back' }, el('button', { class: 'rt-bk', onclick: () => { b.remove(); ctx.reopen(); } }, '‹ Plano de revisão'), el('button', { class: 'rt-bx', title: 'Fechar', onclick: () => b.remove() }, '×'));
    $('#editor').append(b);
  },

  /* ---------- tela ---------- */
  /* card de uma matéria: sb = {key, name, color}; act = itens em revisão; o = {qRow, leave, render, open: Set, first} */
  card(sb, act, o) {
    const sk = sb.key, has = sk[0] !== '_' && sk !== '~' && sk !== '?' && this.materialIds(sk).length, rd = this.ready(sk), I = rd ? this._idx.get(sk) : null;
    if (has && !rd && !this._bld.has(sk)) this.build(sk).then(() => o.render()).catch((e) => logError(e, 'material da revisão'));
    const th = this.themes(sk, act), now = Date.now(), pr = this.prog[sk];
    const head = el('div', { class: 'rp-h' }, el('span', {}, el('i', { class: 'sr-dot', style: { background: sb.color } }), ' ', sb.name), el('span', { class: 'rp-hs' }, `${act.length} em revisão · ${th.length} ${th.length === 1 ? 'tema' : 'temas'}`), o.plan && Store.folders.some((f) => f.id === sk) ? el('button', { class: 'btn ghost rt-plan', onclick: () => this.open(sk) }, 'Plano ›') : null);
    const info = has && !rd ? el('p', { class: 'tm-hint rt-load' }, pr && pr[1] ? `Lendo o material da matéria para juntar os assuntos em temas… ${pr[0]} de ${pr[1]} páginas (só demora na 1ª vez)` : 'Lendo o material da matéria…')
      : !has && Store.folders.some((f) => f.id === sk) ? el('p', { class: 'tm-hint' }, 'Sem notas de material nesta matéria: os temas são os próprios assuntos. Ponha os PDFs das aulas ou resumos na pasta da matéria para o app achar as páginas.') : null;
    const rows = th.map((t, i) => {
      const k = sk + '|' + t.k, open = o.open.has(k) || (o.first && i === 0 && !o.open.size), due = t.due, p = t.rate == null ? null : Math.round(t.rate * 100);
      const hdr = el('button', { class: 'rv-ah rt-h', onclick: () => { open ? o.open.delete(k) : o.open.add(k); if (o.first && i === 0 && !o.open.has(k)) o.open.add('_none'); o.render(); } },
        el('span', { class: 'rt-n' }, el('b', {}, t.n), el('small', {}, [t.done ? `✓ revisado em ${new Date(t.done).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : null, t.nt && t.nt !== t.n ? t.nt : null, t.ass.size > 1 || !t.solo ? `${t.ass.size} ${t.ass.size === 1 ? 'assunto' : 'assuntos'}` : null].filter(Boolean).join(' · '))),
        el('span', { class: 'rv-ac' }, el('b', {}, String(t.items.length)), due ? el('small', { class: 'now' }, ` · ${due} hoje`) : null),
        p != null ? el('span', { class: 'rv-ap' + (p < 60 ? ' bad' : p >= 80 ? ' good' : '') }, `${p}%`) : el('span'), el('span', { class: 'rv-ch' }, open ? '▴' : '▾'));
      if (!open) return el('div', { class: 'rv-ass rt' + (t.done ? ' done' : '') }, hdr);
      const pages = t.pages.map((pg) => { const h = this.hits(I, pg), rd2 = this.isRead(pg);
        const ck = el('span', { class: 'rt-ck' + (rd2 ? ' on' : ''), title: 'Marcar como relida', onclick: (e) => { e.stopPropagation(); this.toggleRead(pg); o.render(); } }, rd2 ? '✓' : '');
        return el('button', { class: 'rt-pg' + (rd2 ? ' read' : ''), onclick: () => this.goPage(I, pg, o.leave) }, ck, el('span', { class: 'rt-pt' }, el('b', {}, `${pg.nt} · pág. ${pg.pi + 1}`), pg.sub ? el('small', {}, this.pretty(pg.sub)) : null, h.snip ? el('i', {}, '“' + h.snip + '…”') : null), el('span', { class: 'rt-go' }, 'abrir ›')); });
      const chips = [...t.ass.entries()].sort((a, b) => b[1].length - a[1].length).map(([a, L]) => el('button', { class: 'rt-chip', title: 'Mover para outro tema', onclick: (e) => this.movePop(e.currentTarget, sk, [a], t, th, o.render) }, a, el('b', {}, String(L.length))));
      const body = el('div', { class: 'rt-body' },
        el('div', { class: 'rt-sec' }, '📖 Reler no material', el('small', {}, pages.length ? 'toque para abrir com os trechos marcados · ✓ = já reli' : '')),
        pages.length ? el('div', { class: 'rt-pgs' }, ...pages) : el('p', { class: 'tm-hint' }, has ? (rd ? 'Não achei este tema no material. Use "Mover" num assunto para juntar com um tema que o app achou.' : 'Procurando…') : 'Sem material na pasta da matéria.'),
        el('div', { class: 'rt-sec' }, `✍️ Refazer (${t.items.length})`, el('small', {}, due ? `${due} para hoje` : 'nenhuma vence hoje')),
        el('div', { class: 'rv-ql' }, ...t.items.slice(0, 30).map(o.qRow)),
        el('div', { class: 'rt-sec' }, 'Assuntos do TEC neste tema', el('small', {}, 'toque num assunto para mudar de tema')),
        el('div', { class: 'rt-chips' }, ...chips),
        el('div', { class: 'rt-acts' }, el('button', { class: 'btn' + (t.done ? '' : ' primary'), onclick: () => { this.setDone(sk, t.k, !t.done); o.render(); } }, t.done ? 'Desmarcar revisado' : '✓ Revisei este tema'),
          th.length > 1 ? el('button', { class: 'btn ghost', onclick: (e) => this.movePop(e.currentTarget, sk, [...t.ass.keys()], t, th, o.render) }, 'Juntar com outro tema…') : null));
      return el('div', { class: 'rv-ass rt open' + (t.done ? ' done' : '') }, hdr, body);
    });
    const by = el('div', { class: 'rt-by' }, el('small', {}, 'Juntar por'), UI.seg([['ch', 'Capítulo'], ['aula', 'Aula']], Store.settings.revBy === 'aula' ? 'aula' : 'ch', (v) => { Store.settings.revBy = v; Store.saveSettings(); o.render(); }));
    return el('div', { class: 'rp-card rt-card' }, head, has ? by : null, info, ...rows);
  },
  /* sugestão para o tempo de revisão: temas em ordem até encher os minutos (páginas não relidas ~3 min, questão para hoje ~2 min) */
  suggest(th, min) {
    const out = []; let acc = 0;
    for (const t of th) { if (t.done) continue; const m = Math.max(5, Math.round(t.pages.filter((p) => !this.isRead(p)).length * 3 + Math.max(t.due, Math.min(3, t.items.length)) * 2)); out.push([t, m]); acc += m; if (min && acc >= min) break; if (!min && out.length >= 3) break; }
    return out;
  },
  /* página "Plano de revisão" de uma matéria (do plano de hoje, do cronômetro ou da aba Revisão) */
  open(sk, opt = {}) {
    if (typeof Tec === 'undefined') return; const F = Store.folders.find((x) => x.id === sk); if (!F) return toast('Escolha uma matéria', 1800);
    const sb = subjectOfNote('f:' + sk), openS = new Set(); let page = null;
    const close = () => { if (page) page.remove(); page = null; }, leave = () => { this._ctx = { reopen: () => this.open(sk, opt) }; close(); const R = typeof StudyReport !== 'undefined' && StudyReport._page; if (R) { clearInterval(StudyReport._iv); R.remove(); StudyReport._page = null; } };
    const body = el('div', { class: 'rp-body rt-page' }), back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: () => { this._ctx = null; close(); } }); back.innerHTML = icon('arrowLeft');
    const qRow = (x) => el('button', { class: 'rv-q', onclick: () => { leave(); Tec.openQ(x.note, x.id).then(() => this.backPill()); } },
      el('span', { class: 'rv-st ' + x.st }, x.st === 'err' ? '✗' : '?'), el('span', { class: 'rv-qt' }, el('b', {}, `Questão ${x.num || ''}`), el('small', {}, `${x.ass || ''} · ${(Store.heads[x.note] && Store.heads[x.note].title) || 'nota apagada'}`)),
      el('span', { class: 'rv-due' + (x.due <= Date.now() ? ' now' : '') }, x.due <= Date.now() ? 'hoje' : new Date(x.due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })));
    const render = () => {
      if (!page || !page.isConnected) return; body.innerHTML = '';
      const act = [...Tec.rev().values()].filter((x) => !x.out && x.subj.key === sk);
      if (!act.length) { body.append(el('div', { class: 'rp-card' }, el('p', { class: 'tm-hint' }, `Nenhuma questão de ${sb.name} está em revisão agora. As que você errar ou marcar dúvida nos cadernos aparecem aqui, juntadas por tema, com as páginas do material para reler.`))); return; }
      const th = this.themes(sk, act), sg = this.suggest(th, opt.min || 0);
      if (sg.length) body.append(el('div', { class: 'rp-card rt-sug' }, el('div', { class: 'rp-h' }, opt.min ? `Sugestão para hoje · ${opt.min} min` : 'Por onde começar', el('span', { class: 'rp-hs' }, 'temas onde mais erra, em ordem')),
        el('ol', { class: 'rt-ol' }, ...sg.map(([t, m]) => el('li', {}, el('button', { class: 'rt-sl', onclick: () => { openS.clear(); openS.add(sk + '|' + t.k); render(); requestAnimationFrame(() => { const x = body.querySelector('.rt.open'); if (x) x.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); } }, el('b', {}, t.n), el('small', {}, `~${m} min · ${t.pages.filter((p) => !this.isRead(p)).length} pág. para reler · ${t.due || 0} questões para hoje`)))))));
      body.append(this.card(sb, act, { qRow, leave, render, open: openS, first: true }));
    };
    page = el('div', { class: 'settings-page rp-page' }, el('header', { class: 'sp-head rp-head' }, back, el('h1', {}, 'Plano de revisão'), el('span', { class: 'rt-sub' }, el('i', { class: 'sr-dot', style: { background: sb.color } }), ' ', sb.name)), body);
    document.body.append(page); render();
  },
};

/* a pílula "‹ Plano de revisão" some ao fechar a nota */
(() => { if (typeof Editor === 'undefined' || !Editor.close) return; const c0 = Editor.close; Editor.close = function (...a) { const b = $('#rtBack'); if (b) b.remove(); return c0.apply(this, a); }; })();
