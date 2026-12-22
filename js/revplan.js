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
  /* ---------- v1.86: de onde veio cada questão (matéria do TEC, caderno, folha) ---------- */
  _qi: null, /* {sig, m: Map qid → {mat, note, num, blob, pi, pw, ph, r:[y1,y2], ref}} */
  _qiP: null,
  qiSig() { const QA = (StudyTimer.log && StudyTimer.log.qa) || [], ids = new Set(); for (const x of QA) if (x[6] === 'tec' && x[8] && x[2]) ids.add(x[2]); return [...ids].filter((id) => Store.heads[id]).map((id) => id + ':' + (Store.heads[id].updated || 0)).sort().join(','); },
  qiReady() { return !!this._qi && this._qi.sig === this.qiSig(); },
  /* lê só os metadados (sem os itens) das notas onde há respostas do TEC; ao terminar, a revisão é recalculada */
  loadQ() {
    if (this.qiReady()) return Promise.resolve(false); if (this._qiP) return this._qiP;
    this._qiP = (async () => {
      const sig = this.qiSig(), m = new Map();
      for (const k of sig ? sig.split(',') : []) { const id = k.slice(0, k.lastIndexOf(':')); let n = null; try { n = await DB.get('notes', id); } catch (_) {} const T = n && n.tec; if (!T || !T.q) continue;
        for (const [num, q] of Object.entries(T.q)) { if (!q || !q.id) continue; const r = q.nr || q.c; let pi = -1, pw = 0, ph = 0, y1 = 0, y2 = 0;
          if (r) { pi = n.pages.findIndex((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === r[0]); if (pi >= 0) { const P = n.pages[pi], b = q.e && q.e[0] === r[0] ? q.e : r; pw = P.pdfW && P.pdfW < P.w ? P.pdfW : P.w; ph = P.pdfH && P.pdfH < P.h ? P.pdfH : P.h; y1 = Math.max(0, r[2] - 48); y2 = Math.min(ph, b[2] + b[4] + 6); if (T.roll) { y1 = 0; y2 = ph; } } }
          const o = { mat: q.mat || '', ass: q.ass || '', banca: q.banca || '', ce: !!((q.c && q.e) || q.md === 'ce'), md: q.md, alts: q.alts ? 1 : 0, note: id, num, pi, pw, ph, r: [y1, y2], ref: pi >= 0 ? n.pages[pi].pdf : null, roll: !!T.roll }; /* v2.10.0: banca/formato para o foco (PFoco.ofId) */
          const old = m.get(q.id); if (!old || (!old.ref && o.ref) || (o.ref && old.note !== id && n.tec.built && !old.mat)) m.set(q.id, o); else { if (!old.mat && o.mat) old.mat = o.mat; if (!old.banca && o.banca) Object.assign(old, { banca: o.banca, ce: o.ce, md: o.md, alts: o.alts }); } }
        await new Promise((r) => setTimeout(r, 0)); }
      this._qi = { sig, m }; if (typeof Tec !== 'undefined') Tec._rev = null; return true;
    })().finally(() => { this._qiP = null; });
    return this._qiP;
  },
  qi(id) { return this._qi ? this._qi.m.get(id) : null; },
  real(sb) { return !!sb && !['~', '?', '_', '_r', '_v'].includes(sb.key); },
  subjOf(fid) { const f = Store.folders.find((x) => x.id === fid); return f && f.subject ? subjectOfNote('f:' + fid) : null; },
  /* matéria do TEC → pasta-matéria: escolhida por você (S.revSubj) › onde você mais respondeu questões dessa matéria › nome parecido */
  matSubj(mat, votes) {
    const k = this.nm(mat); if (!k) return null; const man = (Store.settings.revSubj || {})[k]; if (man) { const sb = this.subjOf(man); if (sb) return sb; }
    const v = votes && votes.get(k); if (v) { let b = null; for (const [f, c] of v) if (!b || c > b[1]) b = [f, c]; const sb = b && this.subjOf(b[0]); if (sb) return sb; }
    const F = Store.folders.filter((f) => f.subject), toks = (x) => new Set(this.toks(x)), A = toks(mat); if (!A.size || !F.length) return null;
    const df = new Map(); for (const f of F) for (const t of toks(f.name)) df.set(t, (df.get(t) || 0) + 1); const idf = (t) => Math.log(1 + F.length / (df.get(t) || 1));
    let best = null, sec = 0; for (const f of F) { const B = toks(f.name); if (!B.size) continue; let i = 0, a = 0, b = 0; for (const t of A) a += idf(t); for (const t of B) { b += idf(t); if (A.has(t) || [...A].some((u) => Math.min(u.length, t.length) >= 4 && (u.startsWith(t) || t.startsWith(u)))) i += idf(t); } /* "Info" ↔ "Informática" */ const sc = i / a >= 0.34 ? i / b : 0; /* o nome da pasta quase todo na matéria do TEC ("Português" ← "Língua Portuguesa"; "Direito Administrativo" ↛ "Direito Constitucional") */ if (!best || sc > best[1]) { sec = best ? best[1] : 0; best = [f, sc]; } else if (sc > sec) sec = sc; }
    return best && best[1] >= 0.75 && best[1] > sec + 0.1 ? subjectOfNote('f:' + best[0].id) : null;
  },
  /* votos: matéria do TEC → pasta-matéria, pelas respostas dadas em cadernos que estão numa matéria */
  votes() {
    const QA = (StudyTimer.log && StudyTimer.log.qa) || []; if (this._vt && this._vt.len === QA.length && this._vt.qi === this._qi) return this._vt.v; const v = new Map();
    for (const x of QA) { if (x[6] !== 'tec' || !x[8]) continue; const i = this.qi(x[8]); if (!i || !i.mat) continue; const sb = StudyTimer.ansSubj(x); if (!this.real(sb)) continue; const k = this.nm(i.mat); let o = v.get(k); if (!o) v.set(k, (o = new Map())); o.set(sb.key, (o.get(sb.key) || 0) + 1); }
    this._vt = { len: QA.length, qi: this._qi, v }; return v;
  },
  /* matéria de uma questão em revisão (L = respostas dela, a última no fim) */
  subjFor(id, L) {
    for (let i = L.length - 1; i >= 0; i--) { const sb = StudyTimer.ansSubj(L[i]); if (this.real(sb)) return sb; }
    for (let i = L.length - 1; i >= 0; i--) { const f = Store.folders.find((x) => x.qNote === L[i][2] && x.subject); if (f) return subjectOfNote('f:' + f.id); }
    const q = this.qi(id); if (q && q.mat) { const sb = this.matSubj(q.mat, this.votes()); if (sb) return sb; }
    return StudyTimer.ansSubj(L[L.length - 1]);
  },
  setMatSubj(mat, fid) { const S = Store.settings, M = S.revSubj || (S.revSubj = {}); if (fid) M[this.nm(mat)] = fid; else delete M[this.nm(mat)]; Store.saveSettings(); if (typeof Tec !== 'undefined') Tec._rev = null; },
  /* card "Sem matéria": matérias do TEC dessas questões, cada uma com "Atribuir à matéria…" */
  assignBox(act, rerender) {
    const by = new Map(); for (const x of act) { const q = this.qi(x.id), k = (q && q.mat) || ''; (by.get(k) || by.set(k, []).get(k)).push(x); }
    const F = Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    const pop = (anchor, mat) => openPop(anchor, el('div', { class: 'nmenu rt-move' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, `"${mat}" é de qual matéria?`), el('small', {}, 'vale para todas as questões dessa matéria do TEC'))),
      el('div', { class: 'nm-list' }, ...F.map((f) => el('button', { class: 'nm-item', onclick: () => { closePop(); this.setMatSubj(mat, f.id); rerender(); } }, el('span', {}, el('i', { class: 'sr-dot', style: { background: f.color || FOLDER_COLORS[0] } }), ' ', f.name))),
        F.length ? null : el('p', { class: 'tm-hint' }, 'Nenhuma pasta marcada como matéria.'))));
    const rows = [...by.entries()].sort((a, b) => b[1].length - a[1].length).map(([mat, L]) => el('div', { class: 'rt-asg' }, el('span', {}, el('b', {}, mat || 'Matéria não informada'), el('small', {}, ` ${L.length} ${L.length === 1 ? 'questão' : 'questões'}`)),
      mat ? el('button', { class: 'btn', onclick: (e) => pop(e.currentTarget, mat) }, 'Atribuir à matéria…') : el('small', {}, 'abra o caderno e mova a nota para a pasta da matéria')));
    return el('div', { class: 'rt-asgbox' }, el('p', { class: 'tm-hint' }, this.qiReady() ? 'Estas questões estão em cadernos fora das pastas de matéria. Diga de qual matéria é cada matéria do TEC (uma vez só):' : 'Procurando a matéria dessas questões…'), ...rows);
  },
  /* motivo da dúvida (caderno de erros antigo guarda o "porquê") */
  whyOf(id) { const E = (StudyTimer.log && StudyTimer.log.errs) || []; for (let i = E.length - 1; i >= 0; i--) { const y = E[i]; if (y.tec && y.tec.id === id && y.why) return y.why; } return ''; },
  /* recorte da questão no caderno (só o PDF) */
  async qImg(id, maxW) {
    const q = this.qi(id); if (!q || !q.ref || !(q.r[1] > q.r[0])) return null; const cv = await PdfCache.render(q.ref.alt != null ? { blobId: q.ref.blobId, index: q.ref.alt } : q.ref, 2);
    const fy = cv.height / q.ph, sy = q.r[0] * fy, sh = (q.r[1] - q.r[0]) * fy, k = Math.min(1, maxW / cv.width), o = document.createElement('canvas');
    o.width = Math.round(cv.width * k); o.height = Math.max(1, Math.round(sh * k)); o.getContext('2d').drawImage(cv, 0, sy, cv.width, sh, 0, 0, o.width, o.height); return o;
  },
  /* texto da questão (enunciado), lido do PDF do caderno → radicais */
  _qt: new Map(),
  async qToks(id) {
    if (this._qt.has(id)) return this._qt.get(id); const q = this.qi(id); let out = [];
    if (q && q.ref) { try { const L = (await PdfFind.readPage(q.ref)) || []; const t = L.filter((l) => l[1] + l[2] / 2 >= q.r[0] && l[1] + l[2] / 2 <= q.r[1]).map((l) => l[0]).join(' '); out = this.toks(t.replace(/\b(certo|errado|gabarito|quest[aã]o|banca|ano|[oó]rg[aã]o|cargo|prova)\b/gi, ' ')); } catch (_) {} }
    this._qt.set(id, out); return out;
  },
  async loadToks(items) { let n = 0; for (const x of items) if (!this._qt.has(x.id)) { await this.qToks(x.id); n++; } return n; },

  /* v1.86: o material é só o SEU caderno da matéria — a nota com o nome da matéria (na pasta dela); sem nome igual, as notas
     cujo título contém o nome da matéria */
  nm(s) { return this.nrm(s).replace(/[^a-z0-9]+/g, ' ').trim(); },
  materialIds(sk) {
    const S = Store.settings, F = Store.folders.find((x) => x.id === sk); if (!F) return []; const qb = F.qNote, fn = this.nm(F.name), same = [], part = [];
    for (const id of Object.keys(Store.heads)) { const h = Store.heads[id]; if (id === qb || id === S.tecErrNote || h.qb || subjectOfNote(id).key !== sk) continue; const t = this.nm(h.title); if (!fn) continue; if (t === fn) same.push(id); else if ((' ' + t + ' ').includes(' ' + fn + ' ')) part.push(id); }
    return same.length ? same : part;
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
    for (const id of ids) { try { const m = await Store.getNote(id); if (m && !m.tec && !m.bank) metas.push(m); } catch (_) {} } /* nota inteira: também as caixas de texto */
    const total = metas.reduce((a, m) => a + m.pages.length, 0); let done = 0; this.prog[sk] = [0, total];
    const notes = [], blobs = new Set();
    for (const m of metas) {
      const pages = [];
      for (const p of m.pages) {
        const lines = [];
        if (p.pdf) { blobs.add(p.pdf.blobId); let L = []; try { L = (await PdfFind.readPage(p.pdf)) || []; } catch (_) {}
          for (const [t, y, h, sg] of L) { if (!t || !sg || !sg.length) continue; const x = sg[0][1], last = sg[sg.length - 1]; let tbl = false; for (let i = 1; i < sg.length; i++) if (sg[i][1] - (sg[i - 1][1] + sg[i - 1][2]) > h * 1.5) tbl = true; lines.push({ t, x, y, w: last[1] + last[2] - x, h, pdf: 1, tbl }); } }
        for (const L of (p.ocr && p.ocr.lines) || []) if (L && L.t) lines.push({ t: L.t + (L.a && L.a.length ? ' ' + L.a.join(' ') : ''), x: L.x, y: L.y, w: L.w, h: L.h, ocr: 1 });
        for (const e of p.elements || []) if (e.type === 'text' && e.text) { const t = String(e.text).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim(); if (t) lines.push({ t, x: e.x, y: e.y, w: e.w || 200, h: e.h || 24 }); }
        pages.push({ pid: p.id, lines });
        if (++done % 8 === 0) { this.prog[sk] = [done, total]; onProg && onProg(done, total); await new Promise((r) => setTimeout(r, 0)); }
      }
      /* Meu sumário: título escrito ou, sem texto, o que o OCR leu dentro do recorte */
      const tocT = (x) => { if (x.t) return x.t; const pg = m.pages.find((p) => p.id === x.pg), r = x.r; if (!pg || !r) return ''; return ((pg.ocr && pg.ocr.lines) || []).filter((L) => L.y + L.h / 2 >= r[1] - 4 && L.y + L.h / 2 <= r[1] + r[3] + 4).map((L) => L.t).join(' ').trim(); };
      const toc = (typeof Outline !== 'undefined' && Outline.items ? Outline.items(m) : m.toc || []).map((x) => ({ pi: m.pages.findIndex((p) => p.id === x.pg), y: x.r ? x.r[1] : 0, t: tocT(x), lv: x.lv || 1 })).filter((x) => x.pi >= 0 && x.t);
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
    /* v1.86: caderno sem "Meu sumário" nem títulos: cada assunto é um tema (antes a nota inteira virava um tema só) */
    if (top) res.pages = pages.filter((o) => !o.n.pages[o.pi].q && o.s >= top.s * 0.6 && o.cov >= 0.5).slice(0, 4).map((o) => ({ note: o.n.id, nt: o.n.title, pi: o.pi, pid: o.n.pages[o.pi].pid, s: o.s, sub: o.n.pages[o.pi].sub, q }));
    return res;
  },
  /* v1.86: páginas do caderno para um tema = termos dos assuntos (peso 1) + palavras mais raras dos enunciados das questões erradas (peso 0,5) */
  rank(I, ass, items) {
    const q = new Map(); for (const a of ass) for (const [t, w] of this.query(a)) q.set(t, Math.max(q.get(t) || 0, w));
    const idf = (t) => { const d = I.df.get(t) || 0; return d ? Math.log(1 + (I.N - d + 0.5) / (d + 0.5)) : 0; }, cnt = new Map();
    for (const x of items) for (const t of new Set(this._qt.get(x.id) || [])) if (!q.has(t) && I.df.has(t)) cnt.set(t, (cnt.get(t) || 0) + 1);
    const st = [...cnt].filter(([t]) => (I.df.get(t) || 0) <= Math.max(2, I.N * 0.25)).sort((a, b) => b[1] * idf(b[0]) - a[1] * idf(a[0])).slice(0, 14); for (const [t] of st) q.set(t, 0.5);
    if (!q.size || !I.N) return []; const Q = [...q].map(([t, w]) => [t, w, idf(t)]), Wa = Q.reduce((a, [, w, f]) => a + (w === 1 ? f : 0), 0), k1 = 1.2, b = 0.5, out = [];
    for (const n of I.notes) n.pages.forEach((P, pi) => {
      if (P.toc || !P.len || P.q) return; let s = 0, ca = 0, cs = 0;
      for (const [t, w, f] of Q) { const c = P.tf.get(t) || 0; if (c) { s += (w * f * c * (k1 + 1)) / (c + k1 * (1 - b + (b * P.len) / I.avg)); if (w === 1) ca += f; else cs++; } if (P.hs.has(t)) s += 1.5 * w * f; }
      if (s && ((Wa && ca / Wa >= 0.5) || cs >= 3)) out.push({ note: n.id, nt: n.title, pi, pid: P.pid, s, sub: P.sub, q });
    });
    out.sort((a, b) => b.s - a.s); return out.length ? out.filter((o) => o.s >= out[0].s * 0.6).slice(0, 4) : [];
  },
  /* linhas da página com os termos (para destacar ao abrir) e um trecho */
  hits(I, pg) {
    const n = I.notes.find((x) => x.id === pg.note), P = n && n.pages[pg.pi]; if (!P) return { rects: [], snip: '' };
    const L = P.lines.map((L) => { let s = 0; const st = new Set(this.toks(L.t)); for (const [t, w] of pg.q) if (st.has(t)) s += w * Math.log(1 + I.N / (1 + (I.df.get(t) || 0))); return [L, s]; }).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { rects: L.map(([l]) => ({ x: l.x - 3, y: l.y - 2, w: l.w + 6, h: l.h + 4 })), snip: L.length ? L[0][0].t.trim().slice(0, 90) : '' /* v1.86: o trecho com mais termos */ };
  },

  /* ---------- temas de uma matéria ---------- */
  /* act = itens de Tec.rev() desta matéria (em revisão). Devolve temas ordenados (os marcados "revisei" vão para o fim). */
  /* v1.89.3: "assunto" que é só o nome da aula (Estratégia: "02 Lingua portuguesa", "Aula 01: …") ou um número romano solto ("LXXIX") — vão juntos para um tema só */
  lessonAss(a) { const s = String(a || '').trim(); return /^\d{1,3}\s*[-–.:]?\s+\S/.test(s) || /^aula\s*\d+/i.test(s) || (s.length < 9 && /^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s) && s !== ''); },
  PRIOR_OK: 0.75, PRIOR_N: 4, FEW: 5, /* v1.89.4: média de acerto suposta e quantas questões ela "vale"; com menos de FEW questões a % fica neutra */
  themes(sk, act) {
    const S = Store.settings, I = this.ready(sk) ? this._idx.get(sk) : null, map = (S.revMap || {})[sk] || {}, T = new Map(), byA = new Map();
    for (const x of act) { const a = x.ass || 'Sem assunto'; (byA.get(a) || byA.set(a, []).get(a)).push(x); }
    const qa = (StudyTimer.log.qa || []).filter((x) => x[6] === 'tec' && x[4] && StudyTimer.ansSubj(x).key === sk);
    for (const [a, L] of byA) {
      const m = I ? this.match(I, a) : { pages: [], theme: null }, ov = map[a], au = false; /* v1.86: material = só o caderno da matéria → "por aula" não se aplica */ let th = ov ? { k: ov.k, n: ov.n, note: ov.note || null, nt: ov.nt || '', man: 1 } : this.lessonAss(a) ? { k: 'aulas', n: 'Questões das aulas (sem assunto)', aulas: 1 } : m.theme || { k: 'a|' + a, n: a, solo: 1 };
      if (au && !ov && th.note) th = { k: 'n|' + th.note, n: th.nt, note: th.note, nt: '', aula: 1 }; /* visão mais ampla: a aula inteira */
      let o = T.get(th.k); if (!o) T.set(th.k, (o = { ...th, ass: new Map(), items: [], pages: [], due: 0, w: 0 })); o.ass.set(a, L); o.items.push(...L);
    }
    if (I) for (const o of T.values()) o.pages = this.rank(I, [...o.ass.keys()], o.items);
    const now = Date.now(), done = S.revDone || {};
    for (const o of T.values()) {
      o.items.sort((x, y) => x.due - y.due); o.due = o.items.filter((x) => x.due <= now).length; o.w = o.items.reduce((a, x) => a + (x.st === 'err' ? 2 : 1), 0) + o.due;
            let ok = 0, n = 0, last = 0; for (const x of qa) if (o.ass.has(x[4])) { n++; if (x[1] && !x[5]) ok++; else last = Math.max(last, x[0]); } o.rate = n ? ok / n : null; o.nq = n; o.ok = ok; o.last = last;
      /* v1.89.4: importância = taxa de erro "suavizada" (poucas questões puxam para a média: 1 de 2 não vira 50%) × quantas estão em revisão */
      o.rs = (ok + this.PRIOR_OK * this.PRIOR_N) / (n + this.PRIOR_N); o.score = (1 - o.rs) * Math.log2(1 + o.items.length) * (o.due ? 1 : 0.7);
      const d = done[sk + '|' + o.k]; o.done = d && d > last ? d : 0;
    }
    return [...T.values()].sort((a, b) => (!!a.done - !!b.done) || b.score - a.score || b.w - a.w);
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
  /* v2.0.5: "revisar as matérias que vi ontem e hoje": matérias com tempo de estudo (sessões) ou questões respondidas desde ontem 0h.
     Junta, por matéria, as questões erradas/com dúvida (Tec.rev, vencidas primeiro) e os flashcards; "Começar" = flashcards dessas matérias
     (revisão, até 30 cartões: vencidos + os próximos) e depois as questões pela lista. */
  recentSubjs() {
    const d = new Date(); d.setHours(0, 0, 0, 0); const a = d.getTime() - 864e5, now = Date.now(), m = new Map();
    const add = (sb, ms) => { if (!this.real(sb)) return; const o = m.get(sb.key) || { sb, ms: 0, q: 0 }; o.ms += ms; m.set(sb.key, o); };
    try { for (const [x, v] of StudyReport.within(a, now)) add(StudyReport.subj(x), v); } catch (_) {}
    try { for (const r of Tec.rev().values()) if (r.t >= a) { add(r.subj, 0); m.get(r.subj && r.subj.key) && m.get(r.subj.key).q++; } } catch (_) {}
    return [...m.values()].sort((x, y) => y.ms - x.ms);
  },
  async recent() {
    if (typeof Tec === 'undefined') return; if (typeof Cards !== 'undefined') await Cards.load();
    if (!this.qiReady()) { try { await this.loadQ(); } catch (_) {} }
    let page = null; const close = () => { if (page) page.remove(); page = null; }, body = el('div', { class: 'rp-body rt-page rcv' });
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: close }); back.innerHTML = icon('arrowLeft');
    const S = this.recentSubjs(), keys = S.map((o) => o.sb.key), now = Date.now(), R = [...Tec.rev().values()].filter((x) => !x.out && x.subj && keys.includes(x.subj.key));
    const cardsOf = (k) => (typeof Cards !== 'undefined' && Cards.D ? Cards.D.list.filter((c) => !c.sus && c.sb === k) : []);
        /* v2.28.1 (pedido de 18/12: "por que ainda tem um monte de questões para refazer na revisão?"): revisão = flashcards + reler
       (v2.28.0). Esta tela não lista mais as questões: por matéria, até 3 temas em que mais errou (RevPlan.themes) com as 2 melhores
       páginas do caderno para reler e "✓ Reli"; as questões erradas ficam no tempo de erros (só a contagem aparece). */
    const render = () => {
      body.innerHTML = '';
      if (!S.length) return body.append(el('p', { class: 'tm-hint rp-empty' }, 'Nenhuma matéria estudada ontem nem hoje (com tempo no cronômetro ou questões respondidas).'));
      body.append(el('div', { class: 'rp-fcb' }, el('div', {}, el('b', {}, `${S.length} ${S.length === 1 ? 'matéria' : 'matérias'} de ontem e hoje`), el('small', {}, 'Releia os temas em que você mais errou. Os flashcards ficam em Cartões, na tela Hoje; as questões erradas, no tempo de erros (📕 caderno de erros).'))));
      for (const o of S) {
        const sk = o.sb.key, act = R.filter((x) => x.subj.key === sk), has = this.real(o.sb) && this.materialIds(sk).length > 0, rd = has && this.ready(sk), I = rd ? this._idx.get(sk) : null;
        if (has && !rd && !this._bld.has(sk)) this.build(sk).then(() => page && render()).catch((e) => logError(e, 'material da revisão'));
        const th = act.length && this.real(o.sb) ? this.themes(sk, act).filter((t) => !t.done).slice(0, 3) : [];
        const tRow = (t) => { const nE = t.items.filter((x) => x.st === 'err').length, nD = t.items.length - nE, p = t.rate == null || t.nq < this.FEW ? null : Math.round(t.rate * 100);
          const pgs = (t.pages || []).slice(0, 2).map((pg) => el('button', { class: 'rt-pg' + (this.isRead(pg) ? ' read' : ''), onclick: () => this.goPage(I, pg, () => {}) }, el('span', { class: 'rt-pt' }, el('b', {}, `${pg.nt} · pág. ${pg.pi + 1}`), pg.sub ? el('small', {}, this.pretty(pg.sub)) : null), el('span', { class: 'rt-go' }, 'reler ›')));
          return el('div', { class: 'rv-ass rt rt-tile open rcv-t' }, el('div', { class: 'rt-h2' }, el('span', { class: 'rt-n2' }, el('b', {}, t.n), el('small', {}, [nE ? `${nE} ${nE === 1 ? 'errada' : 'erradas'}` : null, nD ? `${nD} ${nD === 1 ? 'dúvida' : 'dúvidas'}` : null, p != null ? `acerto ${p}%` : null].filter(Boolean).join(' · '))),
              el('button', { class: 'btn ghost', onclick: () => { this.setDone(sk, t.k, true); render(); } }, '✓ Reli')),
            pgs.length ? el('div', { class: 'rt-pgs' }, ...pgs) : el('p', { class: 'tm-hint' }, !has ? 'Sem o caderno da matéria para achar o que reler.' : rd ? 'Não achei este tema no seu caderno.' : 'Procurando no seu caderno…')); };
        body.append(el('div', { class: 'rp-card rcv-s' }, el('div', { class: 'rcv-h' }, el('i', { class: 'sr-dot', style: { background: o.sb.color } }), el('b', {}, o.sb.name), el('small', {}, o.ms ? StudyReport.shortDur(o.ms) + ' estudados' : 'questões respondidas'),
            el('button', { class: 'btn ghost', onclick: () => { this.open(sk); } }, '🧭 O que revisar')),
          th.length ? el('div', { class: 'rt-grid' }, ...th.map(tRow)) : el('p', { class: 'tm-hint' }, act.length ? 'Temas desta matéria já relidos ✓' : 'Nenhum erro nesta matéria: só os flashcards.'),
          act.length ? el('small', { class: 'tm-hint' }, `${act.length} ${act.length === 1 ? 'questão errada fica' : 'questões erradas ficam'} no tempo de erros.`) : null));
      }
    };
    render();
    page = el('div', { class: 'settings-page rp-page' }, el('header', { class: 'sp-head rp-head' }, back, el('h1', {}, 'Revisão de ontem e hoje'), typeof Coach !== 'undefined' ? el('span', { style: { marginLeft: 'auto' } }, Coach.button()) : null), body);
    document.body.append(page);
  },
  backPill() {
    const ctx = this._ctx; if (!ctx || (typeof App !== 'undefined' && App._held && App._held.length)) return; let b = $('#rtBack'); /* v2.5.2: com a tela guardada, o voltar já leva de volta */ if (b) b.remove();
    b = el('div', { id: 'rtBack', class: 'rt-back' }, el('button', { class: 'rt-bk', onclick: () => { b.remove(); ctx.reopen(); } }, '‹ Plano de revisão'), el('button', { class: 'rt-bx', title: 'Fechar', onclick: () => b.remove() }, '×'));
    $('#editor').append(b);
  },

  /* ---------- tela ---------- */
  /* card de uma matéria: sb = {key, name, color}; act = itens em revisão; o = {qRow, leave, render, open: Set, first} */
  card(sb, act, o) {
    const sk = sb.key, has = sk[0] !== '_' && sk !== '~' && sk !== '?' && this.materialIds(sk).length, rd = this.ready(sk), I = rd ? this._idx.get(sk) : null;
    if (has && !rd && !this._bld.has(sk)) this.build(sk).then(() => o.render()).catch((e) => logError(e, 'material da revisão'));
    if (!this.qiReady()) this.loadQ().then((ch) => ch && o.render()).catch((e) => logError(e, 'revisão: questões'));
    else if (rd && act.some((x) => !this._qt.has(x.id)) && !this._ldT) { this._ldT = 1; this.loadToks(act).then((n) => { this._ldT = 0; if (n) o.render(); }).catch(() => { this._ldT = 0; }); }
    if (!this.real(sb) && sk !== '_r' && sk !== '_v') return el('div', { class: 'rp-card rt-card' }, el('div', { class: 'rp-h' }, el('span', {}, el('i', { class: 'sr-dot', style: { background: sb.color } }), ' ', sb.name), el('span', { class: 'rp-hs' }, `${act.length} em revisão`)), this.assignBox(act, o.render), el('div', { class: 'rv-ql' }, ...act.slice(0, 30).map(o.qRow)));
    const th = this.themes(sk, act), now = Date.now(), pr = this.prog[sk];
    const head = el('div', { class: 'rp-h' }, el('span', {}, el('i', { class: 'sr-dot', style: { background: sb.color } }), ' ', sb.name), el('span', { class: 'rp-hs' }, (() => { const d = act.filter((x) => x.due <= now).length; return `${d ? d + ' para hoje · ' : ''}${act.length} em revisão · ${th.length} ${th.length === 1 ? 'tema' : 'temas'}`; })()), o.plan && Store.folders.some((f) => f.id === sk) ? el('button', { class: 'btn ghost rt-plan', onclick: () => this.open(sk) }, 'Plano ›') : null);
    const cad = has ? this.materialIds(sk).map((id) => Store.heads[id].title).join(', ') : '';
    const info = has && !rd ? el('p', { class: 'tm-hint rt-load' }, pr && pr[1] ? `Lendo o seu caderno (${cad})… ${pr[0]} de ${pr[1]} páginas (só demora na 1ª vez)` : 'Lendo o seu caderno…')
      : !has && Store.folders.some((f) => f.id === sk) ? el('p', { class: 'tm-hint' }, `Não achei o seu caderno de ${sb.name}: crie (ou renomeie) na pasta da matéria uma nota chamada "${sb.name}". O app procura nela (escrita lida pelo OCR, caixas de texto e PDF) onde está explicado o que você errou.`)
      : has && rd ? el('p', { class: 'tm-hint rt-cad' }, `📖 Páginas para reler procuradas em: ${cad}${o.first && !(I && I.notes.some((n) => n.chs.length)) ? ' · dica: com o "Meu sumário" preenchido, os assuntos se juntam pelos seus títulos' : ''}`) : null;
    const LIM = 6, allK = sk + '|*', cut = !o.first && th.length > LIM + 1 && !o.open.has(allK) && !th.slice(LIM).some((t) => o.open.has(sk + '|' + t.k)); /* v1.89.3: no relatório, 6 temas por matéria e "ver mais" */
    const rows = (cut ? th.slice(0, LIM) : th).map((t, i) => {
      const k = sk + '|' + t.k, open = o.open.has(k) || (o.first && i === 0 && !o.open.size), due = t.due, p = t.rate == null ? null : Math.round(t.rate * 100);
      /* v1.89.2: tema em cartão — nome em até 2 linhas, números com legenda ao lado do nome e barra de acerto (antes: números soltos na ponta direita) */
      const nE = t.items.filter((x) => x.st === 'err').length, nD = t.items.length - nE, sub = [t.done ? `✓ revisado em ${new Date(t.done).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : null, t.nt && t.nt !== t.n && t.nt !== sb.name ? t.nt : null, t.aulas ? [...t.ass.keys()].slice(0, 3).join(' · ') + (t.ass.size > 3 ? ` +${t.ass.size - 3}` : '') : t.ass.size > 1 || !t.solo ? `${t.ass.size} ${t.ass.size === 1 ? 'assunto' : 'assuntos'}` : null].filter(Boolean).join(' · ');
      const few = p != null && t.nq < this.FEW, lvl = p == null || few ? ' few' : p < 60 ? ' bad' : p >= 80 ? ' good' : ' mid';
      const hdr = el('button', { class: 'rt-h2' + (due && !t.done ? ' due' : ''), onclick: () => { open ? o.open.delete(k) : o.open.add(k); if (o.first && i === 0 && !o.open.has(k)) o.open.add('_none'); o.render(); } },
        el('span', { class: 'rt-n2' }, el('b', {}, t.n), sub ? el('small', {}, sub) : null),
        el('span', { class: 'rt-st2' },
          due && !t.done ? el('span', { class: 'rt-chip2 now' }, `${due} para hoje`) : el('span', { class: 'rt-chip2 ok' }, t.done ? 'revisado' : 'em dia'),
          el('span', { class: 'rt-chip2' }, [nE ? `${nE} ${nE === 1 ? 'errada' : 'erradas'}` : null, nD ? `${nD} ${nD === 1 ? 'dúvida' : 'dúvidas'}` : null].filter(Boolean).join(' · ') || `${t.items.length} questões`),
          p != null ? el('span', { class: 'rt-acc' + lvl, title: few ? `só ${t.nq} ${t.nq === 1 ? 'questão feita' : 'questões feitas'} neste tema: ainda pouco para dizer se vai bem ou mal` : `acertou ${t.ok} de ${t.nq} questões deste tema` }, el('small', {}, 'acerto'), el('i', {}, el('em', { style: { width: Math.max(4, p) + '%' } })), el('b', {}, few ? `${t.ok} de ${t.nq}` : p + '%'), el('small', { class: 'rt-accn' }, few ? 'poucas questões' : `${t.ok}/${t.nq}`)) : null),
        el('span', { class: 'rv-ch' }, open ? '▴' : '▾'));
      if (!open) return el('div', { class: 'rv-ass rt rt-tile' + (t.done ? ' done' : '') }, hdr);
      const pages = t.pages.map((pg) => { const h = this.hits(I, pg), rd2 = this.isRead(pg);
        const ck = el('span', { class: 'rt-ck' + (rd2 ? ' on' : ''), title: 'Marcar como relida', onclick: (e) => { e.stopPropagation(); this.toggleRead(pg); o.render(); } }, rd2 ? '✓' : '');
        return el('button', { class: 'rt-pg' + (rd2 ? ' read' : ''), onclick: () => this.goPage(I, pg, o.leave) }, ck, el('span', { class: 'rt-pt' }, el('b', {}, `${pg.nt} · pág. ${pg.pi + 1}`), pg.sub ? el('small', {}, this.pretty(pg.sub)) : null, h.snip ? el('i', {}, '“' + h.snip + '…”') : null), el('span', { class: 'rt-go' }, 'abrir ›')); });
      const chips = [...t.ass.entries()].sort((a, b) => b[1].length - a[1].length).map(([a, L]) => el('button', { class: 'rt-chip', title: 'Mover para outro tema', onclick: (e) => this.movePop(e.currentTarget, sk, [a], t, th, o.render) }, a, el('b', {}, String(L.length))));
      const body = el('div', { class: 'rt-body' },
        el('div', { class: 'rt-sec' }, '📖 No seu caderno', el('small', {}, pages.length ? 'onde o assunto e o texto das questões aparecem · toque para abrir com os trechos marcados · ✓ = já reli' : '')),
        pages.length ? el('div', { class: 'rt-pgs' }, ...pages) : el('p', { class: 'tm-hint' }, has ? (rd ? 'Não achei este assunto no seu caderno (a escrita precisa ter sido lida pelo OCR). Vale anotar o que errou nele.' : 'Procurando…') : 'Sem o caderno da matéria.'),
        el('div', { class: 'rt-sec' }, `✍️ Questões que você errou (${t.items.length})`, el('small', {}, 'refazer fica no tempo de erros')), /* v2.28.1 */
        el('div', { class: 'rv-ql' }, ...t.items.slice(0, 30).map(o.qRow)),
        el('div', { class: 'rt-sec' }, 'Assuntos do TEC neste tema', el('small', {}, 'toque num assunto para mudar de tema')),
        el('div', { class: 'rt-chips' }, ...chips),
        el('div', { class: 'rt-acts' }, el('button', { class: 'btn' + (t.done ? '' : ' primary'), onclick: () => { this.setDone(sk, t.k, !t.done); o.render(); } }, t.done ? 'Desmarcar revisado' : '✓ Revisei este tema'),
          th.length > 1 ? el('button', { class: 'btn ghost', onclick: (e) => this.movePop(e.currentTarget, sk, [...t.ass.keys()], t, th, o.render) }, 'Juntar com outro tema…') : null));
      return el('div', { class: 'rv-ass rt rt-tile open' + (t.done ? ' done' : '') }, hdr, body);
    });
    const more = cut ? el('button', { class: 'rt-more', onclick: () => { o.open.add(allK); o.render(); } }, `Ver mais ${th.length - LIM} temas`, el('small', {}, ` · ${th.slice(LIM).reduce((a, t) => a + t.due, 0)} para hoje`)) : null;
    return el('div', { class: 'rp-card rt-card', 'data-sk': sk }, head, info, el('div', { class: 'rt-grid' }, ...rows), more);
  },
  /* ---------- v1.86: filtro e dúvidas com a questão à vista ---------- */
  filtSeg(cur, act, on) { const nE = act.filter((x) => x.st === 'err').length, nD = act.length - nE; return el('div', { class: 'rt-filt' }, UI.seg([['all', `Todas · ${act.length}`], ['err', `✗ Erradas · ${nE}`], ['duv', `? Dúvidas · ${nD}`]], cur, on)); },
  /* cartão de uma questão: assunto, caderno, motivo, recorte da questão (carregado quando aparece) e abrir */
  qCard(x, o) {
    const q = this.qi(x.id), why = this.whyOf(x.id), now = Date.now(), img = el('div', { class: 'rt-qimg' }, el('small', {}, this.qiReady() ? (q && q.ref ? 'carregando a questão…' : 'questão não encontrada no caderno') : 'procurando…'));
    const load = () => { this.qImg(x.id, 1100).then((cv) => { img.innerHTML = ''; if (cv) img.append(cv); else img.append(el('small', {}, 'sem imagem desta questão')); }).catch(() => { img.innerHTML = ''; img.append(el('small', {}, 'não consegui mostrar a questão')); }); };
    if (q && q.ref) { if (typeof IntersectionObserver !== 'undefined') { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '300px' }); requestAnimationFrame(() => io.observe(img)); } else load(); }
    const fd = x.out ? 'resolvida ✓' : x.due <= now ? 'para hoje' : 'volta ' + new Date(x.due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    return el('div', { class: 'rt-qc ' + x.st },
      el('div', { class: 'rt-qh' }, el('span', { class: 'rv-st ' + x.st }, x.st === 'err' ? '✗' : '?'), el('span', { class: 'rv-qt' }, el('b', {}, `${x.ass || (q && q.ass) || 'Questão'}`), el('small', {}, [`questão ${x.num || ''}`, (Store.heads[x.note] && Store.heads[x.note].title) || 'nota apagada', x.nD ? `dúvida ${x.nD}×` : null, x.nE ? `errou ${x.nE}×` : null].filter(Boolean).join(' · '))), el('span', { class: 'rv-due' + (x.due <= now && !x.out ? ' now' : '') }, fd)),
      why ? el('div', { class: 'rt-why' }, '💭 ', why) : null, img,
      el('div', { class: 'rt-acts' }, el('button', { class: 'btn primary', onclick: () => { o.leave(); Tec.openQ(x.note, x.id).then(() => this.backPill()); } }, 'Abrir no caderno ›')));
  },
  doubts(items, o) {
    if (!this.qiReady()) this.loadQ().then((ch) => ch && o.render()).catch(() => {});
    const L = [...items].sort((a, b) => b.t - a.t), by = new Map(); for (const x of L) { const k = x.subj.key; (by.get(k) || by.set(k, { sb: x.subj, L: [] }).get(k)).L.push(x); }
    if (!L.length) return [el('div', { class: 'rp-card' }, el('p', { class: 'tm-hint' }, 'Nenhuma questão aqui agora.'))];
    return [...by.values()].map((g) => el('div', { class: 'rp-card rt-card' }, el('div', { class: 'rp-h' }, el('span', {}, el('i', { class: 'sr-dot', style: { background: g.sb.color } }), ' ', g.sb.name), el('span', { class: 'rp-hs' }, `${g.L.length}`)),
      !this.real(g.sb) ? this.assignBox(g.L, o.render) : null, ...g.L.slice(0, 40).map((x) => this.qCard(x, o))));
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
    const close = () => { if (page) page.remove(); page = null; }, leave = () => {}; /* v2.5.2: a tela fica guardada enquanto a nota está aberta (App.openNote) e volta ao fechar a nota */
    const body = el('div', { class: 'rp-body rt-page' }), back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: () => { this._ctx = null; close(); } }); back.innerHTML = icon('arrowLeft');
    const qRow = (x) => el('button', { class: 'rv-q', onclick: () => { leave(); Tec.openQ(x.note, x.id).then(() => this.backPill()); } },
      el('span', { class: 'rv-st ' + x.st }, x.st === 'err' ? '✗' : '?'), el('span', { class: 'rv-qt' }, el('b', {}, `Questão ${x.num || ''}`), el('small', {}, `${x.ass || ''} · ${(Store.heads[x.note] && Store.heads[x.note].title) || 'nota apagada'}`)),
      el('span', { class: 'rv-due' + (x.due <= Date.now() ? ' now' : '') }, x.due <= Date.now() ? 'hoje' : new Date(x.due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })));
    const render = () => {
      if (!page || !page.isConnected) return; body.innerHTML = '';
      const all = [...Tec.rev().values()].filter((x) => !x.out && x.subj.key === sk), f = this._pf || 'all', act = f === 'all' ? all : all.filter((x) => x.st === f);
      if (!this.qiReady()) this.loadQ().then((ch) => ch && render()).catch(() => {});
      if (all.length) body.append(this.filtSeg(f, all, (v) => { this._pf = v; render(); }));
      if (f === 'duv') { body.append(...this.doubts(act, { leave, render })); return; }
      if (!act.length) { body.append(el('div', { class: 'rp-card' }, el('p', { class: 'tm-hint' }, `Nenhuma questão de ${sb.name} está em revisão agora. As que você errar ou marcar dúvida nos cadernos aparecem aqui, juntadas por tema, com as páginas do material para reler.`))); return; }
      const th = this.themes(sk, act), sg = this.suggest(th, opt.min || 0);
      if (sg.length) body.append(el('div', { class: 'rp-card rt-sug' }, el('div', { class: 'rp-h' }, opt.min ? `Sugestão para hoje · ${opt.min} min` : 'Por onde começar', el('span', { class: 'rp-hs' }, 'temas onde mais erra, em ordem')),
        el('ol', { class: 'rt-ol' }, ...sg.map(([t, m]) => el('li', {}, el('button', { class: 'rt-sl', onclick: () => { openS.clear(); openS.add(sk + '|' + t.k); render(); requestAnimationFrame(() => { const x = body.querySelector('.rt.open'); if (x) x.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); } }, el('b', {}, t.n), el('small', {}, `~${m} min · ${t.pages.filter((p) => !this.isRead(p)).length} pág. para reler · ${t.due || 0} questões para hoje`)))))));
      body.append(this.card(sb, act, { qRow, leave, render, open: openS, first: true }));
    };
    page = el('div', { class: 'settings-page rp-page' }, el('header', { class: 'sp-head rp-head' }, back, el('h1', {}, 'Plano de revisão'), el('span', { class: 'rt-sub' }, el('i', { class: 'sr-dot', style: { background: sb.color } }), ' ', sb.name)), body); /* v2.17: botão de flashcards saiu (fica no painel inicial) */
    document.body.append(page); render();
  },
};

/* a pílula "‹ Plano de revisão" some ao fechar a nota */
(() => { if (typeof Editor === 'undefined' || !Editor.close) return; const c0 = Editor.close; Editor.close = function (...a) { const b = $('#rtBack'); if (b) b.remove(); return c0.apply(this, a); }; })();
