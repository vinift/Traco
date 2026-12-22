/* ===== v1.21: cadernos do TEC Concursos =====
   O PDF impresso do TEC ("Caderno …", tecconcursos.com.br) tem texto de verdade: para cada questão o link
   (www.tecconcursos.com.br/questoes/<id>), a banca/órgão/ano, "Matéria - Assunto", o número "10)" e as palavras
   "Certo"/"Errado"; no fim, o "Gabarito" (10) Certo 11) Errado …). Ao abrir a nota, Tec.check reconhece o caderno,
   lê tudo (PdfFind.readPage, com cache) e guarda em note.tec:
     {v, blob, gab: {num: 'C'|'E'|letra|'X'}, q: {num: {id, banca, mat, ass, c/e/nr: [pdfIndex, x, y, w, h]}}, ans: {num: {a, ok, d, t}}, d: {num: 1}}
   Tocar com a caneta em Certo/Errado responde e corrige na hora (elipse verde/vermelha; errou → a certa em verde tracejado);
   tocar no número marca dúvida (elipse laranja). Cada resposta vai para log.qa (com o assunto) e o erro (ou acerto com dúvida)
   vai sozinho para o caderno de erros. As marcas são elementos da página com e.tq / e.tqd = número (desfazer tira a marca e a
   resposta é esquecida no próximo toque). */
const Tec = {
  _no: new Set(), _busy: new Set(),
  url(id) { return 'https://www.tecconcursos.com.br/questoes/' + id; },
  /* reconhece (uma vez por nota) — barato: lê a 1ª e a última página com PDF */
  async check(note) {
    if (!note || this._no.has(note.id) || this._busy.has(note.id)) return;
    this.bankBar(note); /* v1.26; v1.81.2: também liga o botão Reorganizar */
    if (note.bank && note.bank.st !== 'everwrong' && note.bank.day !== StudyTimer.dayKey(Date.now())) { let k = 0; const go = () => { if (Editor.note !== note || note.bank.day === StudyTimer.dayKey(Date.now())) return; if (this._mounting || this._bg) { if (++k < 40) setTimeout(go, 500); return; } this.bankMount(note, note.bank.mats, 'redo'); }; setTimeout(go, 400); } /* v2.28.0: 1º acesso do dia → a cota de hoje */
    if (note.tec) { this.reg(note); try { this.upDoubt(note); this.gSyncAll(note); this.redrawMarks(note); if (note.tec.roll) { if (!note.tec.rf1) { const k = this.fixRollInk(note); if (Editor.note === note) { Editor.markChanged(); if (k) Editor.requestRender(); } } if (note.bank) this.loadOink().then(() => { if (Editor.note === note) this.rollSync(note); }); else this.rollSync(note); } } catch (e) { logError(e, 'dúvidas antigas'); } this.reconcile(note); if (this.needsRebuild(note.tec)) setTimeout(() => this.rebuild(note).catch((e) => logError(e, 'cabeçalho')), 300); if (!(note.tec.v >= 2)) await this.upgrade(note); if (!note.bank) this.repeats(note); return; } /* v1.27: no caderno de erros tudo já foi feito — sem etiquetas */ if (note.tec !== undefined) return;
    const P = note.pages.filter((p) => p.pdf); if (!P.length) return;
    this._busy.add(note.id);
    try {
      const first = await PdfFind.readPage(P[0].pdf), last = await PdfFind.readPage(P[P.length - 1].pdf), txt = (L) => L.map((l) => l[0]).join('\n');
      if (!/tecconcursos\.com\.br/i.test(txt(first)) || !/^\s*Gabarito\s*$/m.test(txt(last))) { this._no.add(note.id); return; }
      const T = await this.scan(note); if (!T || !Object.keys(T.q).length) { this._no.add(note.id); return; }
      if (Editor.note !== note) return; /* fechou no meio: tenta de novo na próxima vez */
      note.tec = T; this.cover(note); Editor.markChanged(); Editor.requestRender();
      const n = Object.keys(T.q).length, ce = Object.values(T.q).filter((q) => q.c && q.e).length, r = this.repeats(note, true);
      toast(`📝 Caderno do TEC: ${n} questões${ce < n ? ` (${ce} de Certo/Errado)` : ''}.${r ? ` ${r}` : ''} Toque em Certo ou Errado com a caneta para responder; no número da questão para marcar dúvida.`, r ? 8000 : 6500);
    } catch (e) { logError(e, 'caderno do TEC'); this._no.add(note.id); }
    finally { this._busy.delete(note.id); }
  },
  /* lê todas as páginas e monta as questões + gabarito */
  async scan(note) {
    const P = note.pages.filter((p) => p.pdf), blob = P[0].pdf.blobId, pages = [];
    for (const p of P) { if (p.pdf.blobId !== blob) continue; let lines; try { lines = await PdfFind.readPage(p.pdf); } catch (e) { lines = []; } pages.push({ pg: p.pdf.index, lines }); }
    const R = this.parse(pages);
    return { v: 2, blob, gab: R.gab, q: R.q, ans: {}, d: {}, gb: R.gb };
  },
  /* v1.23: lê as linhas ([{pg, lines}] na ordem) → {q, gab, gb, pm: {pg: {hb, ft}}} — hb = fim do cabeçalho da página
     (data/hora), ft = começo do rodapé (link do caderno); cada questão tem top (linha do link), nr (número) e end (última linha) */
  parse(pages, txt) {
    const q = {}, gab = {}, pm = {}; let cur = null, inGab = false, gabBox = null;
    const rect = (pg, L, k0 = 0, k1) => { const [t, y, h, segs] = L, at = (i) => { let sg = segs[0]; for (const s of segs) if (s[0] <= i) sg = s; const f = Math.min(1, Math.max(0, (i - sg[0]) / Math.max(1, sg[3]))); return sg[1] + sg[2] * f; }; const x1 = at(k0), x2 = at(k1 == null ? t.length : k1); return [pg, Math.round(x1 * 10) / 10, Math.round(y * 10) / 10, Math.round((x2 - x1) * 10) / 10, Math.round(h * 10) / 10]; };
    const finish = () => {
      if (cur && cur.num) { const hd = cur.hdr.filter(Boolean), bi = Math.max(0, hd.findIndex((t) => /\/\d{4}$/.test(t))), banca = hd.slice(0, bi + 1).join(' '), ms = hd.slice(bi + 1).join(' '), k = ms.indexOf(' - '); /* v1.26: a banca pode quebrar em 2 linhas — termina na que acaba com o ano */
        q[cur.num] = { id: cur.id, banca, mat: k > 0 ? ms.slice(0, k).trim() : ms.trim(), ass: k > 0 ? ms.slice(k + 3).trim() : '', c: cur.c || null, e: cur.e || null, nr: cur.nr || null, top: cur.top, end: cur.end }; if (cur.ln) q[cur.num].ln = cur.ln; }
      cur = null;
    };
    for (const { pg, lines } of pages) {
      const M = pm[pg] = { hb: 0, ft: Infinity };
      for (const L of lines) {
        const t = L[0].trim(); if (!t) continue;
        if (/^\d{2}\/\d{2}\/\d{4},\s*\d{1,2}:\d{2}/.test(t)) { M.hb = Math.max(M.hb, L[1] + L[2]); continue; }
        if (/^https?:\/\/www\.tecconcursos\.com\.br\/questoes\/cadernos/.test(t)) { M.ft = Math.min(M.ft, L[1]); continue; }
        if (inGab) { let hit = 0; for (const m of t.matchAll(/(\d+)\)\s*(Certo|Errado|Anulada|Desatualizada|[A-E])\b/g)) { gab[m[1]] = /^(Anulada|Desatualizada)$/.test(m[2]) ? 'X' : m[2][0]; hit++; }
          if (hit && pg === gabBox.pg) { const sg = L[3][L[3].length - 1]; gabBox.y2 = Math.max(gabBox.y2, L[1] + L[2]); gabBox.x1 = Math.min(gabBox.x1, L[3][0][1]); gabBox.x2 = Math.max(gabBox.x2, sg[1] + sg[2]); } continue; }
        if (/^Gabarito$/.test(t)) { finish(); inGab = true; gabBox = { pg, x1: L[3][0][1], y1: L[1], x2: L[3][0][1] + 200, y2: L[1] + L[2] }; continue; }
        const m = t.match(/^www\.tecconcursos\.com\.br\/questoes\/(\d+)/); if (m) { finish(); cur = { id: m[1], hdr: [], top: [pg, Math.round(L[1] * 10) / 10] }; continue; }
        if (!cur) continue;
        if (cur.num) cur.end = [pg, Math.round((L[1] + L[2]) * 10) / 10];
        if (!cur.num) { const n = t.match(/^(\d+)\)\s?/); if (n && cur.hdr.length >= 2) { cur.num = n[1]; cur.nr = rect(pg, L, 0, n[1].length + 1); cur.end = [pg, Math.round((L[1] + L[2]) * 10) / 10]; if (txt) cur.ln = [[pg, L[1], L[2], t.slice(n[0].length)]]; } else if (cur.hdr.length < 4) cur.hdr.push(t); continue; }
        if (t === 'Certo' && !cur.c) cur.c = rect(pg, L); else if (t === 'Errado' && !cur.e) { cur.e = rect(pg, L); if (cur.c) finish(); }
        else if (txt && cur.ln && !cur.c) cur.ln.push([pg, L[1], L[2], t]); /* v1.68: linhas do enunciado (para achar enunciados iguais) */
      }
    }
    finish();
    return { q, gab, pm, gb: gabBox ? [gabBox.pg, gabBox.x1 - 8, gabBox.y1 - 6, gabBox.x2 - gabBox.x1 + 16, gabBox.y2 - gabBox.y1 + 12] : null };
  },
  /* página da nota que mostra a página `idx` do PDF do caderno */
  pageOf(note, idx) { const T = note.tec; return note.pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === idx) || null; },
  /* esconde o gabarito do PDF atrás de um bloco (dá para apagar o bloco se quiser ver) */
  cover(note) {
    const T = note.tec, g = T.gb, page = g && this.pageOf(note, g[0]); if (!page) return;
    const els = [{ id: uid(), type: 'shape', kind: 'rect', x1: g[1], y1: g[2], x2: g[1] + g[3], y2: g[2] + g[4], color: '#94a3b8', width: 1, fill: '#e2e8f0', tqg: 1 },
      { id: uid(), type: 'text', x: g[1] + 14, y: g[2] + 12, w: Math.max(200, g[3] - 28), text: 'Gabarito guardado pelo Traço — ele corrige cada questão quando você toca em Certo ou Errado. (Apague este bloco para ver o gabarito.)', size: 15, color: '#475569', bold: false, tqg: 1 }];
    for (const e of els) Editor.recAdd(page, e); Editor.opCommit();
  },
  near(r, x, y, pad) { return r && x >= r[1] - pad && x <= r[1] + r[3] + pad && y >= r[2] - pad * 0.6 && y <= r[2] + r[4] + pad * 0.6; },
  /* toque da caneta (Editor.penTap) — true = tratado (não vira ponto) */
  tap(note, page, x, y) {
    const T = note && note.tec; if (!T || !page.pdf || page.pdf.blobId !== T.blob) return false;
    { const A = this._divArm; if (A && A.note === note && A.page === page && Date.now() - A.t < 30000) { const rs = page.pdfH + (page.xc || 0); this._divArm = null;
        if (page.xs && y > rs + 8 && y < page.h - 8) { (T.gsh || (T.gsh = {}))[A.gid] = Math.round(y - rs); this.rollSet(note, page, page.xc || 0, page.xs || 0); Editor.markChanged(); return true; } } else if (A) this._divArm = null; } /* v1.92: linha pontilhada do rascunho dos itens agrupados */
    if (T.roll && this.rollTap(note, page, x, y)) return true; /* v1.84: rascunho embaixo */
    const idx = page.pdf.index, pad = Math.max(3, 7 / Editor.cam.z);
    const hid = page.elements.find((e) => e.tqh && e.type === 'shape' && x >= e.x1 && x <= e.x2 && y >= e.y1 && y <= e.y2); /* v1.22: faixa "já acertada" → mostra a questão */
    const cx = page.elements.find((e) => e.tqx != null && (() => { const b = elBBox(e); return b && x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8; })()); /* v1.24: "↺ limpar" (v1.25: área maior) */
    const tn = page.elements.find((e) => e.tqn != null && (() => { const b = elBBox(e); return b && x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; })()); /* v1.40.1: nota da dúvida */
    if (tn) { this.toggleNote(note, page, tn); return true; }
    const ck = typeof Estr !== 'undefined' && page.elements.find((e) => (e.tqc != null || e.tqk != null) && (() => { const b = elBBox(e); return b && x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; })()); /* v1.79: comentário do professor */
    if (ck) { Estr.toggleCm(note, String(ck.tqc != null ? ck.tqc : ck.tqk)); return true; }
    if (T.gbx) for (const [gid, B] of Object.entries(T.gbx)) { if (!B.nav || B.box[0] !== idx) continue; const i = B.items.indexOf(this.gCur(T, gid)), hit = (r) => r && x >= r[0] - 5 && x <= r[0] + r[2] + 5 && y >= r[1] - 5 && y <= r[1] + r[3] + 5; /* v1.70.1: setas e "TEC nº" desenhados no PDF */
      if (hit(B.nav.prev)) { if (i > 0) this.gSwitch(note, gid, B.items[i - 1]); return true; } if (hit(B.nav.next)) { if (i < B.items.length - 1) this.gSwitch(note, gid, B.items[i + 1]); return true; } if (hit(B.nav.tec)) { window.open(this.url(T.q[B.items[i]].id), '_blank'); return true; } }
    const gbt = T.gbx && page.elements.find((e) => e.tqb != null && e.act && (() => { const b = elBBox(e); return b && x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 4 && y <= b.y + b.h + 4; })()); /* v1.69.2: setas, etiquetas e "TEC nº" do quadro do grupo */
    if (gbt) { if (gbt.act.tec) window.open(this.url(gbt.act.tec), '_blank'); else if (gbt.act.go != null) this.gSwitch(note, String(gbt.tqb), String(gbt.act.go)); return true; }
    if (cx) { const num = String(cx.tqx); this.clear(note, page, num, true); toast(`Questão ${num} limpa — como se nunca tivesse sido feita`, 2200); return true; }
    if (hid) { const num = String(hid.tqh); for (const e of this.marks(page, num, 'tqh')) Editor.recRemove(page, e); Editor.opCommit(); (T.shown || (T.shown = {}))[num] = 1; Editor.markChanged(); return true; }
    const HID = this.gHidden(T);
    for (const [num, q] of Object.entries(T.q)) {
      if (HID.has(num)) continue;
      if (q.hd && !q.est && q.hd[0] === idx && x >= q.hd[1] + q.hd[3] - 110 && x <= q.hd[1] + q.hd[3] && y >= q.hd[2] && y <= q.hd[2] + q.hd[4]) { window.open(this.url(q.id), '_blank'); return true; } /* v1.23: "abrir no TEC" da faixa */
      if (q.c && q.c[0] === idx && this.near(q.c, x, y, pad)) { this.answer(note, page, num, 'C'); return true; }
      if (q.e && q.e[0] === idx && this.near(q.e, x, y, pad)) { this.answer(note, page, num, 'E'); return true; }
      if (q.alts) for (const [L, r] of Object.entries(q.alts)) if (r[0] === idx && this.near(r, x, y, pad)) { this.answer(note, page, num, L); return true; } /* v1.79: A–E */
      if (q.nr && q.nr[0] === idx && this.near(q.nr, x, y, pad)) { this.doubt(note, page, num); return true; }
    }
    return false;
  },
  ring(r, color, num, extra = {}) { const px = 7, py = 3; return { id: uid(), type: 'shape', kind: 'ellipse', x1: r[1] - px, y1: r[2] - py, x2: r[1] + r[3] + px, y2: r[2] + r[4] + py, color, width: 2, fill: null, ...extra }; },
  /* v1.23: etiqueta em pílula (texto com fundo e moldura arredondados, como as pílulas do app) */
  PILL: { ok: ['#dcfce7', '#15803d', '#86efac'], no: ['#fee2e2', '#b91c1c', '#fca5a5'], warn: ['#ffedd5', '#c2410c', '#fdba74'], gray: ['#f1f5f9', '#64748b', '#e2e8f0'], amber: ['#fff8e7', '#b45309', '#f5b544'] },
  /* v1.25: pílulas menores (o usuário achou a correção grande e "suja") — 10,5 px e folga 3 */
  pill(x, y, text, kind, extra = {}) { const [bg, fg, bd] = this.PILL[kind] || this.PILL.gray; return { id: uid(), type: 'text', x, y, w: 300, auto: true, text, size: 10.5, color: fg, bold: true, bg, frame: { color: bd, w: 0.8, r: 7, pad: 3 }, ...extra }; },
  marks(page, num, key = 'tq') { return page.elements.filter((e) => String(e[key]) === String(num)); },
  subjFor(note) { const sb = subjectOfNote(note.id), st = typeof StudyTimer !== 'undefined' && StudyTimer.st; return /^[_~?]/.test(sb.key) && st && st.subj ? st.subj : null; },
  async answer(note, page, num, v) {
    const T = note.tec, q = T.q[num], A = T.ans[num];
    if (A) {
      const had = this.marks(page, num).length; /* sem marcas = o desfazer tirou: esquece a resposta antiga e responde de novo */
      if (had && !(await confirmBox('Apagar resposta', `Apagar a resposta da questão ${num} (e o registro dela no relatório)?`, 'Apagar', true))) return;
      this.clear(note, page, num); if (had && A.a === v) return; /* tocou de novo na mesma: só apagou */
    }
    const g = T.gab[num], d = !!T.d[num], ok = q.md === 'ae' ? (/^[A-E]$/.test(g || '') ? g === v : null) : g === 'C' || g === 'E' ? g === v : null, t = Date.now();
    /* dados primeiro: a resposta, o registro (log.qa) e o erro anotado ficam também no círculo (e.tqa) — assim o desfazer/refazer
       do editor mantém tudo em sincronia (Tec.reconcile) */
    let x = null, er = null;
    if (ok != null && typeof StudyTimer !== 'undefined' && StudyTimer.log) {
      const L = StudyTimer.log, QA = L.qa || (L.qa = []); x = [t, ok ? 1 : 0, note.id, this.subjFor(note), q.ass || q.mat || null, d ? 1 : 0, 'tec', num, q.id]; this._seen = null; QA.push(x); if (QA.length > 30000) QA.splice(0, QA.length - 30000);
      if (!ok || d) er = this.addErr(note, num, x);
      StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true);
    }
    T.ans[num] = { a: v, ok, d: d ? 1 : 0, t }; Editor.markChanged();
    if (note.bank && ok != null && typeof StudyTimer !== 'undefined' && StudyTimer.log) { for (const y of StudyTimer.log.errs || []) if (y.tec && y.tec.id === q.id && !y.done && y.t !== t) { if (ok && !d) { y.done = true; y.doneAt = t; } else { y.miss = (y.miss || 0) + 1; y.tryAt = t; } } StudyTimer.saveLog(); } /* v1.27: refez no caderno de erros → acertou sai da lista de refazer */
    /* v1.23: seleção e correção separadas — a sua resposta é sempre um círculo roxo; o resultado vem numa pílula ao lado.
       v1.24: + pílula "↺ limpar" (tqx). A etiqueta "já feita" (tqr) sai: a resposta nova substitui. */
    for (const e of this.marks(page, num, 'tqr')) Editor.recRemove(page, e);
    const tqa = { a: v, ok, d: d ? 1 : 0, t, x, er }, els = this.ansEls(note, num, tqa);
    for (const el2 of els) this.recAdd(page, el2); Editor.opCommit();
    try { navigator.vibrate && navigator.vibrate(ok === false ? [18, 50, 18] : 8); } catch (_) {}
    if (T.roll && (ok === false || (ok && d))) setTimeout(() => this.snapInk(note, page, num), 60); /* v1.84 */
    if (q.est && q.cm && typeof Estr !== 'undefined' && Estr.prepCm) setTimeout(() => Estr.prepCm(note, num), 400); /* v1.84: comentário pronto antes do toque */
    if (ok == null) toast(`Questão ${num} sem gabarito (anulada ou desatualizada)`, 2200); else if (!ok) toast(`✗ Questão ${num}: gabarito ${q.md === 'ae' ? 'letra ' + g : g === 'C' ? 'Certo' : 'Errado'} — foi para o caderno de erros`, 2400); else if (d) toast('✓ Acertou, mas com dúvida — foi para a revisão', 1800);
  },
  recAdd(page, e) { Editor.recAdd(page, e); },
  /* v1.88: pílula 💬 com o comentário aberto = âmbar cheio, letra branca e ▴ (fechado = clarinha, como antes) */
  CM_ON: { text: '💬 Comentário  ▴', bg: '#f59e0b', color: '#ffffff', fc: '#d97706' },
  cmLook(on, e) { const [bg, fg, bd] = this.PILL.amber, L = on ? this.CM_ON : { text: '💬 Comentário', bg, color: fg, fc: bd }; return { text: L.text, bg: L.bg, color: L.color, frame: { ...((e && e.frame) || { w: 0.8, r: 7, pad: 3 }), color: L.fc } }; },
  /* marcas de uma resposta: seleção (botão roxo ou círculo) + pílula da correção + "↺" (tqa = {a, ok, d, t, x, er}) */
  ansEls(note, num, tqa) {
    const T = note.tec, q = T.q[num], g = T.gab[num], v = tqa.a, ok = tqa.ok;
    const c = q.c, e2 = q.e, RS = q.alts ? Object.values(q.alts) : [c, e2], gl = q.md === 'ae' ? g : g === 'C' ? 'Certo' : 'Errado', lab = ok == null ? 'sem gabarito' : ok ? '✓' : `✗ ${gl}`, top0 = Math.min(...RS.map((r) => r[2])), bot0 = Math.max(...RS.map((r) => r[2] + r[4])), px = Math.max(...RS.map((r) => r[1] + r[3])) + (q.btn || q.alts ? 10 : 16), py = top0 + (bot0 - top0) / 2 - 7; /* v1.25: só ✓ / ✗ + o gabarito; v1.79: A–E */
    const R0 = q.alts ? q.alts[v] || RS[0] : v === 'C' ? c : e2;
    const sel = q.btn || q.alts ? (() => { const lab2 = q.alts ? v : v === 'C' ? 'Certo' : 'Errado', base = { type: 'text', text: lab2, size: 12, bold: true, auto: true, w: 200, x: 0, y: 0 }, L = layoutText(base); return { ...base, id: uid(), x: R0[1] + (R0[3] - L.w) / 2, y: R0[2] + (R0[4] - L.h) / 2, color: '#ffffff', bg: UI_ACC, pbox: [R0[1], R0[2], R0[3], R0[4]], tq: num, tqa }; })() : this.ring(R0, UI_ACC, num, { tq: num, width: 2.2, tqa }); /* v1.27: botão vira roxo cheio */
    const out = [sel, this.pill(px, py, lab, ok == null ? 'gray' : ok ? 'ok' : 'no', { tq: num }), this.pill(px + this.pillW(lab) + 8, py, '↺', 'gray', { tq: num, tqx: num })];
    if (q.cm) { const on = typeof Estr !== 'undefined' && Estr.cmEls(note, num).length > 0; out.push(this.pill(px + this.pillW(lab) + this.pillW('↺') + 16, py, on ? this.CM_ON.text : '💬 Comentário', 'amber', { tq: num, tqc: num, ...(on ? this.cmLook(true) : {}) })); } /* v1.79: comentário do professor (aula do Estratégia) */
    return out;
  },
  /* ===== v1.69.2: página do grupo (enunciado igual) — T.gbx = {gid: {items: [nums], box: [pg, x, y, w, h]}}, T.gcur = {gid: num da vez}.
     Os itens dividem o mesmo Certo/Errado e o mesmo número (q.nr): só as marcas do item da vez ficam na página; as dos outros
     ficam nos dados (T.ans/T.d) e voltam ao trocar. T.gq/T.gw guardam o tqa e o motivo da dúvida de quem saiu da tela. */
  gCur(T, gid) { const B = T.gbx && T.gbx[gid]; return B ? String((T.gcur && T.gcur[gid] && B.items.includes(String(T.gcur[gid])) ? T.gcur[gid] : B.items[0])) : null; },
  gHidden(T) { const H = new Set(); if (!T || !T.gbx) return H; for (const [gid, B] of Object.entries(T.gbx)) { const c = this.gCur(T, gid); for (const n of B.items) if (n !== c) H.add(n); } return H; },
  gboxEls(note, gid) { /* v1.70.1: o resto do quadro (número, setas, texto do item) é o PDF; aqui só as etiquetas dos itens */
    const T = note.tec, B = T.gbx[gid], cur = this.gCur(T, gid), [, x, y, w, h] = B.box, ACC = UI_ACC, els = []; let xr = x + w - 12; const cy = y + h - 12 - 20;
    const M = this.seen();
    for (const n of [...B.items].reverse()) { const A = T.ans[n], sw = !A && M.get(T.q[n].id), was = sw && sw.n !== note.id, lab = n + (A ? (A.ok === false ? ' ✗' : A.ok ? ' ✓' : ' •') : was ? ' ↺' : ''), kind = A ? (A.ok === false ? 'no' : A.ok ? 'ok' : 'gray') : was ? 'warn' : 'gray', SZ = 13, pw = this.pillW(lab, SZ) + 2; /* v2.4.4: etiquetas dos itens maiores (antes 10,5) */ /* ↺ = já feita em outro caderno */
      xr -= pw; const pl = this.pill(xr, cy, lab, kind, { tqb: gid, act: { go: n }, lock: true, size: SZ }); pl.frame = n === cur ? { color: ACC, w: 1.6, r: 9, pad: 4 } : { ...pl.frame, r: 9, pad: 4 }; els.push(pl); xr -= 9; }
    return els;
  },
  /* tira do fim as páginas dos outros itens dos grupos (ficam só no PDF, mostradas por page.pdf.alt) */
  trimVar(pages, T2) { const vs = Object.values((T2 && T2.gbx) || {}).flatMap((B) => (B.var || []).slice(1)); if (vs.length) pages.length = Math.min(pages.length, Math.min(...vs)); if (T2 && T2.roll) for (const p of pages) p.pdfH = p.h; /* v1.84: altura do PDF (o resto da folha = comentário + rascunho) */ return pages; },
  /* põe na página o quadro do item da vez e só as marcas dele (direct = nota fora do editor, sem desfazer) */
  gSync(note, gid, direct, force) {
    const T = note.tec, B = T.gbx && T.gbx[gid]; if (!B) return 0; const pg = note.pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === B.box[0]); if (!pg) return 0;
    const cur = this.gCur(T, gid);
    if (T.roll && pg.pdfH) { const gon = T.gon || (T.gon = {}), was = gon[gid] != null && B.items.includes(String(gon[gid])) ? String(gon[gid]) : cur; /* v1.84: escrita do quadro e do rascunho é de cada item */
      if (was !== cur) { const top = B.box[2] - 2, gi = T.gink || (T.gink = {}), gx = T.gxs || (T.gxs = {}), rs = pg.pdfH + (pg.xc || 0), sh = pg.xs ? +((T.gsh || {})[gid]) || 0 : 0; /* v1.92: faixa compartilhada do rascunho (acima da linha pontilhada) fica para todos */
        const mine = pg.elements.filter((e) => !this.isTag(e) && (() => { const b = elBBox(e); if (!b) return false; const cy = b.y + b.h / 2; return cy >= top && !(sh && cy >= rs && cy < rs + sh); })());
        const open0 = pg.xs || 0; gi[was] = mine; gx[was] = open0; if (!mine.length) delete gi[was]; if (!gx[was]) delete gx[was]; const back = gi[cur] || []; delete gi[cur]; for (const e of back) toPts32(e);
        let xs = gx[cur] || 0; delete gx[cur]; if (!xs && open0) xs = open0; /* v1.92: com o rascunho aberto, o próximo item abre com ele aberto (antes fechava se o item nunca tinha tido rascunho) */ if (xs && sh) xs = Math.max(xs, sh + 120); gon[gid] = cur;
        this.rollSet(note, pg, 0, xs, back, mine, direct); force = true; } else gon[gid] = cur; }
    const want = this.gboxEls(note, gid), have = pg.elements.filter((e) => e.tqb != null && String(e.tqb) === gid);
    if (B.var) { const alt = B.var[B.items.indexOf(cur)], a0 = alt != null && alt !== pg.pdf.index ? alt : null; if ((pg.pdf.alt ?? null) !== a0) { const { alt: _x, ...rest } = pg.pdf; pg.pdf = a0 != null ? { ...rest, alt: a0 } : rest; force = true; if (!direct) { Editor.markChanged(); Editor.requestRender(); } } } /* v1.70.1: a página mostra o PDF do item da vez */
    const sig = (L) => L.map((e) => `${e.text}:${Math.round(e.x)}:${Math.round(e.y)}:${e.color}:${e.frame ? 1 : 0}`).sort().join('|');
    if (!force && sig(have) === sig(want)) return 0;
    const ops = [], gq = (T.gq = T.gq || {}), gw = (T.gw = T.gw || {});
    for (const e of have) ops.push(['rm', e]);
    for (const e of pg.elements) { const n = e.tq != null ? String(e.tq) : e.tqd != null ? String(e.tqd) : null; if (n == null || !B.items.includes(n)) continue; if (e.tqa) gq[n] = e.tqa; if (e.tqd != null) { if (e.why) gw[n] = e.why; else delete gw[n]; } ops.push(['rm', e]); }
    for (const e of want) ops.push(['add', e]);
    const A = T.ans[cur]; if (A) for (const e of this.ansEls(note, cur, gq[cur] && gq[cur].t === A.t ? gq[cur] : { a: A.a, ok: A.ok, d: A.d || 0, t: A.t, x: null, er: null })) ops.push(['add', e]);
    if (T.d[cur]) ops.push(['add', this.dMark(note, cur, gw[cur])]);
    for (const [k, e] of ops) { if (direct) { if (k === 'rm') { const i = pg.elements.indexOf(e); if (i >= 0) pg.elements.splice(i, 1); } else pg.elements.push(e); } else if (k === 'rm') Editor.recRemove(pg, e); else Editor.recAdd(pg, e); }
    if (!direct) { const op = Editor.curOp; Editor.opCommit(); const Us = Editor.undoStack; if (op && Us[Us.length - 1] === op) Us.pop(); Editor.markChanged(); Editor.requestRender(); }
    return 1;
  },
  gSyncAll(note, direct) { const T = note.tec; if (!T || !T.gbx) return; for (const gid of Object.keys(T.gbx)) this.gSync(note, gid, direct); },
  /* v1.88: a página do PDF do item novo fica pronta ANTES da troca — senão os blocos saíam sem o PDF e eram refeitos um a um
     quando ele chegava (os "quadrados" ao trocar de item do grupo) */
  async gSwitch(note, gid, n) { const T = note.tec; if (!T.gbx || !T.gbx[gid] || this.gCur(T, gid) === String(n)) return;
    { const B = T.gbx[gid], pg = note.pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === B.box[0]), alt = B.var && B.var[B.items.indexOf(String(n))];
      if (pg && alt != null && Editor.note === note && typeof PdfCache !== 'undefined') { const tk = this._gsw = (this._gsw || 0) + 1, ref = { blobId: pg.pdf.blobId, index: alt }, d = Editor.dpr || devicePixelRatio || 1;
        const pv = (Editor.ultraQ && Editor.ultraQ() ? Math.min(1.6, 1440 / Math.max(pg.w, pg.h)) : Math.min(1.2, 960 / Math.max(pg.w, pg.h)));
        try { await Promise.race([Promise.all([PdfCache.render(ref, PdfCache.bucket(Editor.cam.z * d)), PdfCache.render(ref, PdfCache.bucket(pv))]), new Promise((r) => setTimeout(r, 1500))]); } catch (_) {}
        if (tk !== this._gsw || Editor.note !== note || this.gCur(T, gid) === String(n)) return; } }
    if (Editor.note === note && typeof NatPage !== 'undefined') NatPage.holdSwap(); /* v1.84.1: troca de item de uma vez */ { const o = this.gCur(T, gid); if (o && T.q[o] && T.q[o].est && typeof Estr !== 'undefined') try { Estr.closeCm(note, o); } catch (_) {} } /* v1.82: o comentário do item que sai fecha */ (T.gcur = T.gcur || {})[gid] = String(n); Editor.markChanged(); this.gSync(note, gid, false, true); },
  /* v1.38.4: refaz as marcas (resposta e dúvida) dos cadernos montados a partir dos dados (T.ans/T.d), na página e no lugar certos.
     Remontagens antigas espalharam marcas para outras questões (o pbox velho entrava na caixa do item e mudava a "dona" no inkPack).
     Só mexe nas questões cujas marcas não batem com o esperado. direct = nota fora do editor (mexe nas listas sem desfazer). */
  redrawMarks(note, direct) {
    const T = note.tec; if (!T || !T.built || !T.q) return 0;
    const pageOf = (r) => r && note.pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === r[0]);
    const have = {}, want = {}, add = (M, k, p, e) => (M[k] = M[k] || []).push({ p, e }), HID = this.gHidden(T);
    for (const p of note.pages) for (const e of p.elements) { if (e.tq != null) add(have, String(e.tq), p, e); else if (e.tqd != null) add(have, String(e.tqd), p, e); }
    for (const [num, A] of Object.entries(T.ans || {})) { const q = T.q[num]; if (!q || (!(q.c && q.e) && !q.alts) || HID.has(num)) continue; const pg = pageOf(q.alts ? q.alts[A.a] : A.a === 'C' ? q.c : q.e); if (!pg) continue;
      const old = (have[num] || []).find((o) => o.e.tqa); const tqa = old ? { ...old.e.tqa, ok: A.ok, x: old.e.tqa.x || A._x || null, er: old.e.tqa.er || A._er || null } : { a: A.a, ok: A.ok, d: A.d || 0, t: A.t, x: A._x || null, er: A._er || null };
      for (const e of this.ansEls(note, num, tqa)) add(want, num, pg, e); }
    for (const num of Object.keys(T.d || {})) { const q = T.q[num]; if (!q || !q.nr || HID.has(num)) continue; const pg = pageOf(q.nr); if (!pg) continue; const old = (have[num] || []).find((o) => o.e.tqd != null); add(want, num, pg, this.dMark(note, num, old && old.e.why)); }
    const sig = (L) => (L || []).map((o) => `${o.p.id}:${o.e.tqd != null ? 'd' : ''}${o.e.type}:${o.e.text || ''}:${o.e.bg || ''}:${o.e.color || ''}:${Math.round(o.e.x ?? o.e.x1)}:${Math.round(o.e.y ?? o.e.y1)}`).sort().join('|');
    let n = 0; const ops = [];
    for (const num of new Set([...Object.keys(have), ...Object.keys(want)])) { if (sig(have[num]) === sig(want[num])) continue; n++; for (const o of have[num] || []) ops.push(['rm', o.p, o.e]); for (const o of want[num] || []) ops.push(['add', o.p, o.e]); }
    if (!n) return 0;
    for (const p of note.pages) for (const e of p.elements) if (e.tqr != null || e.tqh != null) ops.push(['rm', p, e]); /* etiquetas "já feita" e faixas: refeitas pelo repeats() */
    T.rep = {};
    for (const [k, p, e] of ops) { if (direct) { if (k === 'rm') { const i = p.elements.indexOf(e); if (i >= 0) p.elements.splice(i, 1); } else p.elements.push(e); } else if (k === 'rm') Editor.recRemove(p, e); else Editor.recAdd(p, e); }
    if (!direct) { const op = Editor.curOp; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); Editor.markChanged(); }
    return n;
  },
  addErr(note, num, x) {
    const L = StudyTimer.log, E = L.errs || (L.errs = []), q = note.tec.q[num], sb = StudyTimer.ansSubj(x);
    const er = { id: uid(), t: x[0], f: sb.key, n: note.id, aula: null, q: num, txt: q.ass || q.mat || 'TEC', tec: { id: q.id, num, blob: note.tec.blob, pg: (q.c || q.nr || [0])[0] }, duv: x[1] ? 1 : 0, done: false }; { const w = this.whyOf(note, num); if (w) er.why = w; } E.push(er); if (E.length > 5000) E.splice(0, E.length - 5000); return er;
  },
  /* tira a resposta: marcas da página, o registro em log.qa e a anotação no caderno de erros */
  clear(note, page, num, full) {
    const T = note.tec, A = T.ans[num]; if (!A && !full) return; const ms = [...this.marks(page, num), ...(full ? this.marks(page, num, 'tqd') : [])];
    if (ms.length) { for (const e of ms) Editor.recRemove(page, e); Editor.opCommit(); }
    if (full) delete T.d[num];
    if (typeof Estr !== 'undefined') Estr.closeCm(note, num);
    this.forget(note, num, A); Editor.requestRender();
  },
  /* tira a resposta dos dados (sem mexer nas marcas): T.ans, log.qa e o caderno de erros */
  forget(note, num, A) {
    const T = note.tec; delete T.ans[num]; Editor.markChanged(); this._seen = null; if (!A || typeof StudyTimer === 'undefined' || !StudyTimer.log) return;
    const L = StudyTimer.log; if (L.qa) L.qa = L.qa.filter((x) => !(x[0] === A.t && x[6] === 'tec')); if (L.errs) L.errs = L.errs.filter((x) => !(x.t === A.t && x.tec)); StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true);
  },
  /* v1.24: deixa os dados iguais às marcas da página — o desfazer tira o círculo → a resposta some do relatório e do caderno de
     erros; o refazer devolve o círculo (com e.tqa) → volta tudo. Chamado depois de desfazer/refazer, ao abrir e no resumo. */
  reconcile(note) {
    const T = note && note.tec; if (!T) return; const seen = new Map();
    const dv = new Set(); for (const p of note.pages) for (const e of p.elements) { if (e.tqa && e.tq != null) seen.set(String(e.tq), e.tqa); if (e.tqd != null) dv.add(String(e.tqd)); }
    let ch = 0; const HID = this.gHidden(T); for (const k of Object.keys(T.d)) if (!dv.has(k) && !HID.has(k)) { delete T.d[k]; ch++; } for (const k of dv) if (!T.d[k]) { T.d[k] = 1; ch++; } /* dúvida = marca laranja */
    for (const num of Object.keys(T.ans)) { if (HID.has(num)) continue; const r = seen.get(num); if (!r || r.t !== T.ans[num].t) { if (r) continue; this.forget(note, num, T.ans[num]); ch++; } }
    for (const [num, r] of seen) if (!T.ans[num]) { T.ans[num] = { a: r.a, ok: r.ok, d: r.d, t: r.t }; ch++;
      if (typeof StudyTimer !== 'undefined' && StudyTimer.log) { const L = StudyTimer.log; if (r.x && !(L.qa || []).some((y) => y[0] === r.t && y[6] === 'tec')) (L.qa = L.qa || []).push(r.x); if (r.er && !(L.errs || []).some((y) => y.id === r.er.id)) (L.errs = L.errs || []).push(r.er); StudyTimer.saveLog(); } }
    if (ch) { this._seen = null; Editor.markChanged(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); }
  },
  pillW(t, sz) { try { return layoutText(this.pill(0, 0, t, 'gray', sz ? { size: sz } : {})).w + 6; } catch (_) { return [...t].length * 6.2 * (sz ? sz / 10.5 : 1); } },
  /* dúvida: elipse laranja no número; vale para a resposta já dada também (acerto com dúvida vai para a revisão) */
  doubt(note, page, num) {
    const T = note.tec, q = T.q[num], on = !T.d[num], ms = this.marks(page, num, 'tqd');
    if (on) { T.d[num] = 1; Editor.recAdd(page, this.dMark(note, num)); } else { delete T.d[num]; for (const e of ms) Editor.recRemove(page, e); }
    Editor.opCommit(); Editor.markChanged();
    const A = T.ans[num];
    if (A && A.ok != null && typeof StudyTimer !== 'undefined' && StudyTimer.log) {
      A.d = on ? 1 : 0; const L = StudyTimer.log, x = (L.qa || []).find((y) => y[0] === A.t && y[6] === 'tec'); if (x) x[5] = A.d;
      if (A.ok) { if (on && x) this.addErr(note, num, x); else if (!on && L.errs) L.errs = L.errs.filter((y) => !(y.t === A.t && y.tec)); }
      const ring = this.marks(page, num).find((e) => e.tqa); if (ring) { ring.tqa.d = A.d; ring.tqa.er = (L.errs || []).find((y) => y.t === A.t && y.tec) || null; } /* v1.24: o círculo guarda o estado atual */
      StudyTimer.saveLog();
    }
    if (on) this.whyPop(note, page, num);
    if (on && A && A.ok && T.roll) setTimeout(() => this.snapInk(note, page, num), 60);
  },
  /* v1.38: dúvida = o número da questão fica AMARELO (selo por cima, do tamanho do número) em vez da elipse laranja; guarda o motivo em `why` */
  dMark(note, num, why) {
    const q = note.tec.q[num], r = q.nr, built = !!note.tec.built, lab = built ? String(num) : `${num})`;
    const base = { type: 'text', text: lab, size: Math.max(8, Math.min(16, r[4] * (built ? 0.62 : 0.8))), bold: true, auto: true, w: 200, x: 0, y: 0 }, L = layoutText(base);
    const pb = built ? [r[1] - 0.6, r[2] - 0.6, r[3] + 1.2, r[4] + 1.2] : [r[1] - 3, r[2] - 1.5, Math.max(r[3], L.w) + 6, r[4] + 3];
    return { ...base, id: uid(), x: pb[0] + (pb[2] - L.w) / 2, y: pb[1] + (pb[3] - L.h) / 2, color: '#3b2600', bg: '#fbbf24', pbox: pb, tqd: num, ...(why ? { why } : {}) };
  },
  whyOf(note, num) { for (const p of note.pages) for (const e of p.elements) if (e.tqd != null && String(e.tqd) === String(num)) return e.why || null; return null; },
  WHY: ['Não tenho certeza', 'Não lembro', 'Chutei', 'Fiquei entre duas', 'Não entendi o enunciado'],
  whyList() { return this.WHY.slice(); }, /* v1.38.1: só as fixas (o S.tecWhy da v1.38.0 é ignorado) */
  /* grava o motivo na marca e nos registros do caderno de erros desta questão */
  setWhy(note, num, why) {
    const T = note.tec, q = T.q[num]; let m = null;
    for (const p of note.pages) for (const e of p.elements) if (e.tqd != null && String(e.tqd) === String(num)) m = e;
    if (!m) return; if (why) m.why = why; else delete m.why; Editor.markChanged();
    const A = T.ans[num], L = typeof StudyTimer !== 'undefined' && StudyTimer.log;
    if (L && A) { for (const y of L.errs || []) if (y.tec && y.tec.id === q.id && y.t === A.t) { if (why) y.why = why; else delete y.why; } StudyTimer.saveLog(); }
  },
  /* telinha "por que a dúvida?" ao lado do número (toques rápidos; "Outro…" escreve e guarda na lista) */
  whyPop(note, page, num) {
    try {
      const q = note.tec.q[num], r = q.nr, pi = note.pages.indexOf(page), o = Editor.layout && Editor.layout[pi]; if (!o) return;
      const st = $('#stage').getBoundingClientRect(), a = Editor.toScreen(r[1] + o.x, r[2] + o.y), b = Editor.toScreen(r[1] + r[3] + o.x, r[2] + r[4] + o.y);
      const anc = el('div', { class: 'tq-why-anchor', style: { position: 'fixed', left: st.left + a.x + 'px', top: st.top + a.y + 'px', width: Math.max(4, b.x - a.x) + 'px', height: Math.max(4, b.y - a.y) + 'px', pointerEvents: 'none' } });
      document.body.append(anc);
      const cur = this.whyOf(note, num), pick = (w) => { this.setWhy(note, num, w); closePop(); };
      const chip = (w) => el('button', { class: 'tq-why-chip' + (w === cur ? ' on' : ''), onclick: () => pick(w === cur ? null : w) }, w);
      const other = el('button', { class: 'tq-why-chip add', onclick: async () => { closePop(); const t = await askText('Por que a dúvida?', cur && !this.whyList().includes(cur) ? cur : '', 'Só para esta questão'); if (!t) return; this.setWhy(note, num, t); /* v1.38.1: o texto livre não vira opção rápida */ } }, '+ Outro…');
      const box = el('div', { class: 'tq-why' }, el('div', { class: 'tq-why-h' }, `🤔 Questão ${num} — por que a dúvida?`), el('div', { class: 'tq-why-list' }, ...this.whyList().map(chip), ...(cur && !this.whyList().includes(cur) ? [chip(cur)] : []), other),
        note.tec.built ? el('button', { class: 'tq-why-drop', onclick: () => { closePop(); setTimeout(() => this.dropQ(note, num), 0); } }, '🗑 Remover questão (anulada)') : null); /* v1.58.1 */
      openPop(anc, box, { onClose: () => anc.remove() });
    } catch (e) { logError(e, 'motivo da dúvida'); }
  },
  /* v1.38: cadernos antigos — a elipse laranja da dúvida vira o selo amarelo (sem passo no desfazer) */
  upDoubt(note) {
    const T = note.tec; if (!T || !T.q) return; let n = 0;
    for (const p of note.pages) { const els = p.elements; for (let i = 0; i < els.length; i++) { const e = els[i]; if (e.tqd == null || e.type !== 'shape' || !T.q[e.tqd]) continue; const m = this.dMark(note, String(e.tqd)); m.id = e.id; Editor.recReplace(p, e, m); n++; } }
    if (n) { const op = Editor.curOp; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); }
  },
  /* v1.22: questões do TEC já respondidas, em qualquer caderno — id do TEC → última resposta {t, ok, d, n (nota)}.
     Lê log.qa (qa[8] = id do TEC, a partir da v1.22); para respostas da v1.21 (sem id), procura o id na nota quando ela é a aberta. */
  /* v1.84: revisão espaçada — por questão que já foi errada ou respondida com dúvida: errou/dúvida → volta em 1 dia; acertou sem
     dúvida → 3, depois 7, depois 15 dias, depois sai (out). Resposta certa antes do dia marcado não avança. Lido de log.qa. */
  REV: [3, 7, 15], /* sem uso desde a v2.25.0 (FSRS no rev()); v2.13.0: sem a volta no dia seguinte (pedido de 14/12: "pule essa etapa, já para o dia 3") */
  rev() {
    const QA = (typeof StudyTimer !== 'undefined' && StudyTimer.log && StudyTimer.log.qa) || [], day = StudyTimer.dayKey(Date.now()); const EL = (StudyTimer.log && StudyTimer.log.errs) || [], ek = EL.length + ':' + EL.filter((e) => e.done).length + ':' + EL.reduce((n, e) => n + (e.miss || 0), 0); if (this._rev && this._rev.len === QA.length && this._rev.day === day && this._rev.ek === ek) return this._rev.m;
    const H = new Map(); for (const x of QA) { if (x[6] !== 'tec' || !x[8]) continue; let o = H.get(x[8]); if (!o) H.set(x[8], (o = [])); o.push(x); }
    const EI = new Map(); for (const e of (StudyTimer.log && StudyTimer.log.errs) || []) if (e.tec && e.tec.id) { const o = EI.get(e.tec.id); if (!o || o.t <= e.t) EI.set(e.tec.id, e); } /* v2.28.0: ✓ manual */
    const ds = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }, add = (t, n) => { const d = new Date(ds(t)); d.setDate(d.getDate() + n); return d.getTime(); }, m = new Map();
    for (const [id, L] of H) {
      /* v2.13.0 (pedido de 14/12, "estou fazendo as mesmas coisas muito repetitivamente"): começa no último ERRO (sem erro: na 1ª
         dúvida); acerto com dúvida volta UMA etapa (antes zerava); acerto sem dúvida avança mesmo antes da data, se for noutro dia
         que a última resposta que contou (antes só contava depois de vencer) */
      L.sort((a, b) => a[0] - b[0]); let lb = -1; for (let i = 0; i < L.length; i++) if (!L[i][1]) lb = i; if (lb < 0) lb = L.findIndex((x) => x[5]); if (lb < 0) continue;
      /* v2.28.0 (pedido de 18/12: "não quero ficar repetindo os erros que já acertei depois"): sai do FSRS. A partir do último erro
         (sem erro: da 1ª dúvida), dia a dia (a pior resposta do dia): errou → volta em 3 dias; acertou com dúvida → volta em 7;
         acertou sem dúvida num dia DEPOIS do erro → sai de vez (out). Dúvida depois de ter saído → volta (7 dias). ✓ manual no
         "Refazer erros" (errs[].done depois do erro) também tira. Foco (PFoco) não muda mais a regra. */
      const B = L[lb], dB = ds(B[0]); let due = add(B[0], B[1] ? 7 : 3), out = false, s = 0;
      const days = []; for (const x of L) { if (x[0] < B[0]) continue; const d = ds(x[0]), g = !x[1] ? 1 : x[5] ? 2 : 3, o = days[days.length - 1]; if (o && o.d === d) o.g = Math.min(o.g, g); else days.push({ d, g }); }
      for (const D of days) { if (D.d <= dB) continue; if (D.g === 1) { due = add(D.d, 3); out = false; } else if (D.g === 2) { due = add(D.d, 7); out = false; } else { out = true; s++; } }
      { const e = EI.get(id); if (e && e.done && (e.doneAt || e.t) >= B[0] && !days.some((D) => D.d > ds(e.doneAt || e.t) && D.g < 3)) out = true; if (e && !e.done && e.tryAt && e.tryAt >= B[0] && !out) due = Math.max(due, add(e.tryAt, 3)); } /* ✗ manual = errou de novo → 3 dias */
      const last = L[L.length - 1]; m.set(id, { id, st: B[1] ? 'duv' : 'err', s, due, out, nE: L.filter((x) => !x[1]).length, nD: L.filter((x) => x[1] && x[5]).length, n: L.length, t: last[0], note: last[2], num: last[7], ass: last[4] || B[4] || '', subj: typeof RevPlan !== 'undefined' ? RevPlan.subjFor(id, L) : StudyTimer.ansSubj(last), fixed: s > 0 }); /* v1.86: matéria também pelo caderno / matéria do TEC */
    }
    this._rev = { len: QA.length, day, ek, m }; return m;
  },
  revDue(id) { const R = this.rev().get(id); return !!R && !R.out && R.due <= Date.now(); },
  /* v2.28.0: cota do caderno de erros pelo tempo do plano ("o quanto tenho que revisar deve condizer com o tempo").
     errPace = tempo no cronômetro em "erros" ÷ questões respondidas dentro desses trechos (últimos 21 dias; com menos de 8, 5 min).
     errQuota = (minutos de erros do plano hoje − o que já fez) ÷ ritmo; sem item de erros no plano, conta 30 min.
     errDue = pendentes vencidas, as mais antigas primeiro. */
  errPace() {
    const now = Date.now(); if (this._pace && now - this._pace.t < 6e5) return this._pace.v; const a = now - 21 * 864e5, iv = []; let ms = 0, n = 0;
    try { for (const [x, d] of StudyReport.within(a, now)) if (x.r) { ms += d; iv.push([x.s, x.e]); } } catch (_) {}
    if (iv.length) for (const x of (StudyTimer.log && StudyTimer.log.qa) || []) if (x[0] >= a && x[6] === 'tec' && iv.some((r) => x[0] >= r[0] && x[0] <= r[1])) n++;
    const v = n >= 8 && ms > 0 ? clamp(ms / n, 90e3, 15 * 60e3) : 5 * 60e3; this._pace = { t: now, v }; return v;
  },
  errMin(t = Date.now()) { let min = 30; try { const it = typeof StudyPlan !== 'undefined' && StudyPlan.dayItems0(t); const r = it ? it.filter((x) => x.k === 'r') : []; if (r.length) min = r.reduce((s, x) => s + x.min, 0); } catch (_) {} return min; },
  errQuota() { const now = Date.now(); let done = 0; try { done = StudyPlan.rDone(now); } catch (_) {} return Math.max(0, Math.round((this.errMin(now) * 60000 - done) / this.errPace())); }, /* v2.28.1: arredonda (ceil dava "1 erro para hoje" com segundos sobrando de um tempo já cumprido) */
  /* cap para o build: a cota; cota já cumprida e ainda há pendentes → 5 a mais (Atualizar é um pedido explícito) */
  errCap() { const q = this.errQuota(); return { cap: q > 0 ? q : 5, extra: q <= 0 }; },
  errMsg(n, c) { return c.extra ? `📕 Tempo de erros de hoje já cumprido: vieram ${n} a mais` : `📕 ${n} ${n === 1 ? 'questão' : 'questões'} para hoje (~${Math.round((n * this.errPace()) / 60000)} min)`; },
  errDue() { const now = Date.now(); return [...this.rev().values()].filter((x) => !x.out && x.due <= now).sort((a, b) => a.due - b.due); },
  /* abre a nota na questão (pelo id; o caderno pode ter sido remontado) */
  async openQ(noteId, qid) {
    if (!Store.heads[noteId]) return toast('A nota dessa questão não existe mais', 2200); if (!Editor.note || Editor.note.id !== noteId) { closePop(); await App.openNote(noteId); }
    const T = Editor.note && Editor.note.tec; if (!T) return; const num = Object.keys(T.q).find((k) => T.q[k].id === qid); if (!num) return toast('Essa questão não está mais nesse caderno', 2500); this.goTo(noteId, T.q[num], T.blob);
  },
  seen() {
    const QA = (typeof StudyTimer !== 'undefined' && StudyTimer.log && StudyTimer.log.qa) || []; if (this._seen && this._seen.len === QA.length) return this._seen.m;
    const m = new Map(); for (const x of QA) { if (x[6] !== 'tec' || !x[8]) continue; const o = m.get(x[8]); if (!o || o.t < x[0]) m.set(x[8], { t: x[0], ok: x[1], d: x[5] ? 1 : 0, n: x[2] }); }
    this._seen = { len: QA.length, m }; return m;
  },
  /* v1.21 → v1.22: lê de novo para guardar o topo de cada questão (top) e põe o id do TEC nas respostas já dadas */
  async upgrade(note) {
    try { const T2 = await this.scan(note), T = note.tec; for (const [k, q] of Object.entries(T.q)) if (T2.q[k]) q.top = T2.q[k].top; T.v = 2;
      const QA = (StudyTimer.log && StudyTimer.log.qa) || []; for (const x of QA) if (x[6] === 'tec' && x[2] === note.id && !x[8] && T.q[x[7]]) x[8] = T.q[x[7]].id; this._seen = null; StudyTimer.saveLog(); Editor.markChanged();
    } catch (e) { logError(e, 'caderno do TEC'); }
  },
  /* v1.22: repetidas — questões deste caderno que já foram respondidas em OUTRO caderno: etiqueta "já feita em …" ao lado de
     Certo/Errado; as acertadas sem dúvida ficam atrás de uma faixa (S.tecHideOk, padrão ligado; tocar mostra). Uma vez por
     questão (T.rep). Devolve o texto do aviso (ou '') quando `say`. */
  repeats(note, say) {
    const T = note.tec; if (!T || Editor.note !== note) return ''; const M = this.seen(); if (!M.size) return '';
    const R = T.rep || (T.rep = {}), hide = Store.settings.tecHideOk !== false, fd = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    let n = 0, nok = 0, nno = 0, nh = 0; const touched = new Set();
    for (const [num, q] of Object.entries(T.q)) {
      if (q.gid) continue; /* v1.69.2: itens de grupo não ganham etiqueta "já feita" (dividem o quadro) */
      const s = M.get(q.id); if (!s || (s.n === note.id && !note.bank)) continue; /* v1.26: no caderno de respostas, o que foi feito em montagens anteriores também conta */ n++; if (s.ok) nok++; else nno++;
      if (R[num] || T.ans[num] || !q.c || !q.e) continue; R[num] = { t: s.t, ok: s.ok, d: s.d };
      const page = this.pageOf(note, q.e[0]); if (!page) continue; touched.add(page);
      if (hide && s.ok && !s.d && q.top && q.top[0] === q.e[0] && !(T.shown && T.shown[num])) {
        const pw = page.pdfW || page.w, x1 = Math.max(4, q.nr ? q.nr[1] - 10 : 20), y1 = q.top[1] - 6, y2 = q.e[2] + q.e[4] + 6;
        Editor.recAdd(page, { id: uid(), type: 'shape', kind: 'rect', x1, y1, x2: pw - x1, y2, color: '#c7e0e6', width: 1, fill: '#f5fafb', tqh: num });
        Editor.recAdd(page, { id: uid(), type: 'text', x: x1 + 12, y: (y1 + y2) / 2 - 10, w: pw - 2 * x1 - 24, text: `✓ Questão ${num} já acertada em ${fd(s.t)} — toque para mostrar`, size: 13, color: '#155e70', bold: false, tqh: num });
        nh++;
      } else {
        const c = q.c, txt = `já feita ${fd(s.t)} · ${s.ok ? (s.d ? 'certa c/ dúvida' : 'certa') : 'errada'}`;
        Editor.recAdd(page, this.pill(c[1] + Math.max(c[3], q.e[3]) + 16, c[2] + (q.e[2] + q.e[4] - c[2]) / 2 - 7, txt, s.ok ? (s.d ? 'warn' : 'ok') : 'no', { tqr: num }));
      }
    }
    if (touched.size) { Editor.opCommit(); Editor.markChanged(); Editor.requestRender(); }
    if (!say || !n) return '';
    const pl = (k, a, b) => `${k} ${k === 1 ? a : b}`;
    return `${n} de ${Object.keys(T.q).length} você já fez em outros cadernos (${pl(nok, 'certa', 'certas')}, ${pl(nno, 'errada', 'erradas')})${nh ? ` — ${pl(nh, 'acertada ficou escondida', 'acertadas ficaram escondidas')}` : ''}.`;
  },
  /* mostra todas as acertadas escondidas deste caderno */
  showHidden(note) {
    const T = note.tec; let n = 0; for (const p of note.pages) { const hs = p.elements.filter((e) => e.tqh); for (const e of hs) { Editor.recRemove(p, e); (T.shown || (T.shown = {}))[e.tqh] = 1; n++; } }
    if (n) { Editor.opCommit(); Editor.markChanged(); Editor.requestRender(); } return n / 2;
  },
  /* resumo (menu ⋯ da nota) */
  summary(note) {
    this.reconcile(note);
    const T = note.tec, all = Object.keys(T.q).filter((k) => T.q[k].c && T.q[k].e), A = T.ans, done = all.filter((k) => A[k]);
    const ok = done.filter((k) => A[k].ok === true).length, no = done.filter((k) => A[k].ok === false).length, dv = done.filter((k) => A[k].d).length;
    const R = T.rep || {}, hid = (k) => R[k] && R[k].ok && !R[k].d && !(T.shown && T.shown[k]) && Store.settings.tecHideOk !== false, next = all.map((k) => [k, T.q[k]]).find(([k]) => !A[k] && !hid(k));
    const rep = Object.keys(R).length, hcb = el('input', { type: 'checkbox' }); hcb.checked = Store.settings.tecHideOk !== false; hcb.onchange = () => { Store.settings.tecHideOk = hcb.checked; Store.saveSettings(); };
    const by = new Map(); for (const k of done) { const a = T.q[k].ass || T.q[k].mat || '—', o = by.get(a) || { ok: 0, n: 0 }; if (A[k].ok != null) { o.n++; if (A[k].ok) o.ok++; } by.set(a, o); }
    const rows = [...by.entries()].filter(([, o]) => o.n).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n);
    const body = el('div', { class: 'tec-sum' },
      rep ? el('p', { class: 'tm-hint' }, `↺ ${rep} ${rep === 1 ? 'questão já feita' : 'questões já feitas'} em outros cadernos.`) : null,
      el('label', { class: 'cpk-allg' }, hcb, el('span', {}, 'Esconder as repetidas que já acertei (nos próximos cadernos)')),
      el('div', { class: 'rp-tiles' }, ...[['Respondidas', `${done.length} de ${all.length}`], ['Acertos', ok + no ? Math.round((ok / (ok + no)) * 100) + '%' : '—', `✓ ${ok} · ✗ ${no}`], ['Com dúvida', String(dv)]].map(([l, v, s]) => el('div', { class: 'rp-tile' }, el('small', {}, l), el('b', {}, v), s ? el('span', {}, s) : null))),
      rows.length ? el('div', { class: 'tec-ass' }, el('div', { class: 'rp-h' }, 'Por assunto (piores primeiro)'), ...rows.map(([a, o]) => el('div', { class: 'tec-arow' }, el('span', {}, a), el('b', { class: o.ok / o.n < 0.6 ? 'bad' : o.ok / o.n >= 0.8 ? 'good' : '' }, `${o.ok}/${o.n}`)))) : el('p', { class: 'tm-hint' }, 'Toque em Certo ou Errado com a caneta para responder. Tocar no número da questão marca dúvida.'));
    openModal({ title: '📝 Caderno do TEC', body, buttons: [
      ...(note.pages.some((p) => p.elements.some((e) => e.tqh)) ? [{ label: 'Mostrar as acertadas escondidas', action: () => { const n = this.showHidden(note); toast(`${n} questões mostradas`, 1500); return true; } }] : []),
      ...(next ? [{ label: `Ir para a ${next[0]}`, cls: 'primary', action: () => { this.goTo(note.id, next[1], note.tec.blob); return true; } }] : []),
      { label: 'Fechar', action: () => true }] });
  },
  /* ===== v1.23: montar um caderno novo a partir de PDFs do TEC =====
     srcs = [{name, blobId}] (PDFs guardados como blob). Junta as questões, tira repetidas (id do TEC), embaralha (ou mantém a
     ordem de `keep` = {id: número}), aplica o filtro ('all' | 'new' = nunca respondidas | 'newwrong' = nunca respondidas ou a
     última resposta errada/com dúvida) e gera um PDF: cada questão recortada do original (embedPage, continua vetor) com uma
     faixa de cabeçalho própria (número · assunto · banca) e o número novo por cima do antigo. Devolve {bytes, tec} — tec já
     com os retângulos no PDF novo (não precisa reconhecer de novo). */
  async build(srcs, { filter = 'all', keep = null, mats = null, skip = null, only = null, cap = null, order = 'mix', sp = 'none', notes = null, group = true, regroup = false, focus = false } = {}, onStep = () => {}) {
    const lib = await PdfCache.loadLib(), PL = await loadPdfLib(), out = await PL.PDFDocument.create(), seen = this.seen();
    const font = await out.embedFont(PL.StandardFonts.Helvetica), bold = await out.embedFont(PL.StandardFonts.HelveticaBold);
    const items = [], byId = new Set();
    for (let si = 0; si < srcs.length; si++) {
      const S0 = srcs[si], blob = await Store.getBlob(S0.blobId); if (!blob) throw new Error(`o PDF "${S0.name}" não está mais no aparelho`);
      const buf = await blob.arrayBuffer(), est = S0.kind === 'estr' && typeof Estr !== 'undefined'; let R;
      if (est) { R = await Estr.read(S0, (m) => { const r = /(\d+)\s*de\s*(\d+)/.exec(m || ''); onStep(m, (0.5 * (si + (r ? +r[1] / +r[2] : 0))) / srcs.length); }); if (!Object.keys(R.q).length) throw new Error(`não achei a lista de questões na aula "${S0.name}"`); } /* v1.79: aula do Estratégia (texto lido com cache) */
      else { const doc = await lib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise, pages = [];
        for (let i = 0; i < doc.numPages; i++) { onStep(`Lendo ${S0.name}: página ${i + 1} de ${doc.numPages}`, (0.5 * (si + (i + 1) / doc.numPages)) / srcs.length); /* v2.18.2: fração da tarefa inteira (ler = 0–50%) */ pages.push({ pg: i, lines: await PdfFind.pageLines(await doc.getPage(i + 1)) }); }
        R = this.parse(pages, true); doc.destroy && doc.destroy(); if (!Object.keys(R.q).length) throw new Error(`"${S0.name}" não parece um caderno impresso do TEC (precisa do cabeçalho "Com matéria e assunto")`); }
      const pdl = await PL.PDFDocument.load(buf, { ignoreEncryption: true });
      for (const [num, q] of Object.entries(R.q)) { if (byId.has(q.id)) continue; byId.add(q.id); items.push({ q, num, g: R.gab[num] || null, R, pdl, si, sname: S0.name }); }
    }
    /* v1.79: a mesma questão em outra aula ou num PDF do TEC (mesmo fim de enunciado) entra uma vez só — a do TEC tem preferência */
    if (typeof Estr !== 'undefined' && items.some((it) => it.q.est)) { const kOf = (it) => Estr.key((it.q.ln || []).map((l) => (typeof l === 'string' ? l : l[3]))), K = new Set();
      for (const it of items) if (!it.q.est) { const k = kOf(it); if (k) K.add(k); }
      for (let i = items.length - 1; i >= 0; i--) if (items[i].q.est) { const k = kOf(items[i]); if (k && K.has(k)) items.splice(i, 1); } }
    /* v1.27: 'redo' = última resposta errada ou com dúvida (caderno de erros); 'everwrong' = já errou alguma vez */
    const ever = new Set(); if (filter === 'everwrong') for (const x of (StudyTimer.log && StudyTimer.log.qa) || []) if (x[6] === 'tec' && x[8] && !x[1]) ever.add(x[8]);
    const stOk = ({ q }) => { const s = seen.get(q.id); return filter === 'new' ? !s : filter === 'newwrong' ? !s || !s.ok || s.d : filter === 'redo' ? this.revDue(q.id) /* v1.84: revisão espaçada */ : filter === 'everwrong' ? ever.has(q.id) || (!!s && !!s.d) : true; };
    const matCount = {}; for (const it of items) if (stOk(it)) matCount[it.q.mat || '—'] = (matCount[it.q.mat || '—'] || 0) + 1; /* v1.26: matérias (para os chips do caderno de erros), já com o filtro de situação */
    let list = items.filter((it) => { if (skip && skip.has(it.q.id)) return false; if (focus && typeof PFoco !== 'undefined' && PFoco.of(it.q).off) return false; /* v2.10.1 */ if (only && !only.has(it.q.id)) return false; if (mats && mats.length && !mats.includes(it.q.mat || '—')) return false; return stOk(it); });
    if (cap != null && filter === 'redo' && list.length > cap) { const RV = this.rev(), du = (it) => (RV.get(it.q.id) || {}).due || 0; list = list.sort((a, b) => du(a) - du(b)).slice(0, Math.max(0, cap)); } /* v2.28.0: cota do dia, as mais antigas primeiro */
    if (keep) list.sort((a, b) => (keep[a.q.id] || 1e9) - (keep[b.q.id] || 1e9)); else if (order === 'prio' && typeof PFoco !== 'undefined') list = PFoco.order(list); /* v2.10.0: mais estrelas primeiro, fora do foco no fim */ else if (order === 'seq') list.sort((a, b) => a.si - b.si || +a.num - +b.num); /* v1.37: em ordem = a ordem dos PDFs (os novos no fim) e a de dentro de cada um */ else for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    if (!keep && order !== 'seq' && order !== 'prio') this.spreadHi(list); /* v1.49: PF/PRF espalhadas pelo caderno */
    /* v1.68: questões com o MESMO enunciado (só muda o item final) ficam em sequência; as seguintes mostram só o item */
    const SG = group ? this.stemGroups(list) : new Map(); if (SG.size && !keep) list = this.groupOrder(list, SG);
    else if (SG.size && regroup) { const L2 = this.groupOrder(list, SG); if (L2.some((it, i) => it !== list[i])) { list = L2; keep = Object.fromEntries(list.map((it, i) => [it.q.id, i + 1])); } } /* v1.82: atualização com grupos novos — junta os itens e renumera na ordem de agora */
    const gOf = (k) => (k >= 0 && k < list.length ? SG.get(list[k]) : null) || null;
    if (!list.length) return { matCount, n: 0, empty: true };
    const ansi = (t) => String(t || '').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
    const fit = (t, f, sz, w) => { t = ansi(t); if (f.widthOfTextAtSize(t, sz) <= w) return t; while (t.length > 3 && f.widthOfTextAtSize(t + '...', sz) > w) t = t.slice(0, -1); return t + '...'; };
    const roll = true, K = 0.75, M = 22, HB = 24, GAP = 14, TOP = roll ? 6 : 24; /* v1.84: rolo contínuo — uma folha por questão, da altura do cartão */
    /* largura útil: a do original (margem esquerda do número espelhada) */
    const lxOf = (q) => (q.est ? q.x : q.nr[1]), wOf = new Map(), cwPt = Math.max(...list.map((it) => { /* v2.10.2: largura pela MAIOR entre as origens (antes só a 1ª questão: com a prioridade, uma aula do Estratégia na frente cortava o fim das linhas do TEC) */ const k = it.pdl, lf = Math.max(8, lxOf(it.q) - 8), ky = lf; let m = wOf.get(k); if (!m) wOf.set(k, (m = new Map())); if (!m.has(ky)) m.set(ky, it.pdl.getPage((it.q.pre || it.q.nr || it.q.top)[0]).getSize().width - 2 * lf * K); return m.get(ky); }), ...list.map((it) => (it.q.est && it.q.rx ? Math.ceil((it.q.rx - it.q.x + 18) * K) : 0))) /* v1.80.2: a aula do Estratégia não perde o fim das linhas */, W = cwPt + 2 * M, H0 = Math.round(W * 1.414); let H = H0;
    /* v1.39: rascunho embaixo de cada questão — espaço quadriculado fixo (pt) logo depois do cartão */
    const spPt = this.SPACE[sp] || 0;
    /* v1.79: só as páginas usadas de cada PDF entram (a aula do Estratégia tem 100–200 páginas; embutir todas pesava o caderno) */
    const need = new Map(); for (const it of list) { const a0 = it.q.est ? Math.min(...[it.q.pre, it.q.top, it.q.nr].filter(Boolean).map((v) => v[0])) : (it.q.pre || it.q.nr)[0], z0 = (it.q.e || it.q.end || it.q.nr)[0], S = need.get(it.pdl) || need.set(it.pdl, new Set()).get(it.pdl); for (let p = a0; p <= z0; p++) S.add(p); }
    const embOf = async (pdl, pg) => { let C = embC.get(pdl); if (!C) { const L = [...(need.get(pdl) || [])].sort((a, b) => a - b); for (const p of L) this.pruneRes(PL, pdl.getPage(p)); const E2 = await out.embedPages(L.map((p) => pdl.getPage(p))); C = new Map(L.map((p, i) => [p, E2[i]])); embC.set(pdl, C); } if (!C.has(pg)) C.set(pg, (await out.embedPages([pdl.getPage(pg)]))[0]); return C.get(pg); };
    let page = null, pgN = -1, y = 0; const embC = new Map(), vis = {}, tq = {}, gab = {}, newPage = (h) => { H = h ? Math.ceil(h) : H0; page = out.addPage([W, H]); pgN++; y = TOP; };
    const RR = (x0, y0, w, h, r) => `M ${x0 + r} ${y0} H ${x0 + w - r} Q ${x0 + w} ${y0} ${x0 + w} ${y0 + r} V ${y0 + h - r} Q ${x0 + w} ${y0 + h} ${x0 + w - r} ${y0 + h} H ${x0 + r} Q ${x0} ${y0 + h} ${x0} ${y0 + h - r} V ${y0 + r} Q ${x0} ${y0} ${x0 + r} ${y0} Z`;
    const U = (v) => Math.round((v / K) * 10) / 10;
    /* v1.69.2: página do grupo — enunciado (recorte do PDF) no topo, um quadro com o item da vez (texto do app, setas ‹ ›, Certo/Errado
       no PDF, iguais para todos os itens) e o rascunho no resto da página. Devolve o índice depois do grupo. */
    /* v1.82: aula do Estratégia — na troca de página o recorte vai até o último texto da página e recomeça no 1º da seguinte
       (antes ia até o rodapé e começava logo abaixo da onda do cabeçalho: vão grande no meio do texto). Só se o vão for pequeno
       (≤ 80 un.): uma figura maior no fim/começo da página não é cortada. */
    const tight = (q, PH, pm) => ({ ft: (pg) => { const f = Math.min(PH(pg), pm(pg).ft) - 4, b = q.est && q.br && q.br[pg], t = b ? b[1] + 3 : 0; return b && pg >= (q.top || q.nr)[0] && t < f && f - t <= 80 ? t : f; },
      hb: (pg) => { const h = pm(pg).hb + 4, b = q.est && q.br && q.br[pg], t = b ? b[0] - 3 : 0; return b && pg > (q.top || q.nr)[0] && t > h && t - h <= 80 ? t : h; } });
    /* v1.82: começo da questão — o comando "Julgue o item…" que vem antes do número (aula do Estratégia) também entra */
    const startOf = (q) => (q.pre ? [q.pre[0], 0, q.pre[1]] : q.est && q.top && (q.top[0] < q.nr[0] || (q.top[0] === q.nr[0] && q.top[1] < q.nr[2] - 1)) ? [q.top[0], 0, q.top[1]] : q.sk ? [q.sk[0], 0, q.sk[1] + 3] : q.nr); /* v1.84: q.sk = pula a linha só com a banca */
    /* onde começa o item de cada questão do grupo ([página, y] do topo da linha) */
    const cutOf = (gr, it) => { const q = it.q; if (gr.pre) { const t = q.top && (q.top[0] > gr.z[0] || (q.top[0] === gr.z[0] && q.top[1] > gr.z[1] + 1)) ? q.top : [q.nr[0], q.nr[2]]; return [t[0], t[1], t[1] - 3]; } const l = (q.est ? q.lp : q.ln)[gr.p], pl = q.est && q.lp[gr.p - 1]; return [l[0], l[1], pl && pl[0] === l[0] ? Math.max(l[1] - 3, pl[1] + pl[2] + 0.3) : l[1] - 3]; }; /* 3º valor: topo do recorte (na aula, sem as pernas das letras da linha de cima) */
    const grpJobs = [];
    const grpPage = async (k) => {
      const gr = gOf(k), mem = []; let j = k; while (j < list.length && gOf(j) === gr) mem.push(list[j++]);
      const nums = mem.map((it, i) => (keep ? String(keep[it.q.id] || k + i + 1) : String(k + i + 1)));
      const f0 = mem[0], q0 = f0.q; onStep(`Montando a questão ${k + 1} de ${list.length}`, 0.5 + (0.5 * k) / list.length);
      const helpers = (it) => { const PH = (pg) => it.pdl.getPage(pg).getSize().height / K, pmq = (pg) => it.R.pm[pg] || { hb: 0, ft: PH(pg) }; return tight(it.q, PH, pmq); };
      const span = (it, a0, ay, z0, zy) => { const { ft, hb } = helpers(it), P = []; if (a0 === z0) P.push([a0, ay, zy]); else { P.push([a0, ay, ft(a0)]); for (let pg = a0 + 1; pg < z0; pg++) P.push([pg, hb(pg), ft(pg)]); P.push([z0, hb(z0), zy]); } return it.q.est ? P.filter(([, u, v]) => v - u > 0.5) : P; };
      const cutL = gr.pre ? gr.z : cutOf(gr, f0), a = gr.pre ? [q0.pre[0], 0, q0.pre[1]] : startOf(q0), y0 = a[2] - 6, stemP = span(f0, a[0], y0, cutL[0], cutL[1] - (gr.pre ? 4 : 1));
      const itP = mem.map((it) => { const q = it.q, cl = cutOf(gr, it), z = q.c || q.e; return span(it, cl[0], cl[2], z ? z[0] : q.end[0], z ? z[2] - 2 : q.end[1] + (q.est ? 4 : 0)); });
      const hOf = (P) => P.reduce((s0, [, u, v]) => s0 + (v - u) * K, 0), stemH = hOf(stemP), itH = Math.max(...itP.map(hOf));
      const HBq = 44, cardH = HBq + 8 + stemH + 8, HDR = 26, bh = 15, boxH = HDR + 6 + itH + 8 + bh + 12;
      if (!roll && cardH + 6 + boxH + 110 > H0 - 24 - TOP) return null; /* não cabe numa página: fica com os cartões da v1.68 */
      const gH = roll ? TOP + cardH + 6 + boxH + 8 + 22 : 0; /* v1.84: + linha do "Rascunho" embaixo do quadro */ if (roll) newPage(gH); else if (!page || y > TOP) newPage();
      const cx = M - 8, cw = cwPt + 16, ACC = PL.rgb(0.11, 0.42, 0.502), GR = PL.rgb(0.78, 0.8, 0.85), pf = this.isPF(q0.banca), GOLD = PL.rgb(0.79, 0.6, 0.11), NAVY = PL.rgb(0.07, 0.19, 0.42), gid = nums[0];
      const clip = async (it, P, yy, cover) => { const left = Math.max(8, lxOf(it.q) - 8); for (const [pg, u, v] of P) { const sp0 = it.pdl.getPage(pg), Hs = sp0.getSize().height, emb = await embOf(it.pdl, pg), hp = (v - u) * K, by = H - yy - hp;
        page.pushOperators(PL.pushGraphicsState(), PL.rectangle(M, by, cwPt, hp), PL.clip(), PL.endPath()); page.drawPage(emb, { x: M - left * K, y: by - (Hs - v * K) }); page.pushOperators(PL.popGraphicsState());
        if (cover && pg === cover[0] && cover[2] >= u && cover[2] <= v) page.drawRectangle({ x: (M / K + cover[1] - left) * K - 1, y: H - (yy / K + cover[2] - u + cover[4]) * K, width: cover[3] * K + (it.q.est ? 0.8 : 3), height: cover[4] * K, color: PL.rgb(1, 1, 1) });
        (vis[pgN] = vis[pgN] || []).push([it.si, pg, u, v, left, U(yy)]); yy += hp; } };
      /* uma página por item (o 1º no lugar; os outros no fim do PDF, trocados pelas setas): enunciado igual, quadro com o recorte do item */
      const draw = async (i) => {
        const yTop = TOP, hdY = yTop + 5, it = mem[i];
        page.drawSvgPath(RR(0, 0, cw, cardH, 10), { x: cx, y: H - yTop, color: PL.rgb(1, 1, 1), borderColor: pf ? GOLD : PL.rgb(0.88, 0.89, 0.92), borderWidth: pf ? 1.6 : 0.8 });
        page.drawSvgPath(RR(0, 0, cw - 10, HBq - 2, 7), { x: cx + 5, y: H - hdY, color: pf ? PL.rgb(0.996, 0.957, 0.85) : PL.rgb(0.914, 0.945, 0.953) });
        page.drawText(fit(mem.length === 1 ? `Enunciado comum  ·  questão ${nums[0]}` : `${mem.length} itens com o mesmo enunciado  ·  questões ${nums[0]} a ${nums[nums.length - 1]}`, bold, 9, cw - 30), { x: cx + 14, y: H - hdY - 13, size: 9, font: bold, color: pf ? NAVY : ACC });
        page.drawText(fit(q0.ass || q0.mat || '', font, 8.5, cw - 30), { x: cx + 14, y: H - hdY - 25, size: 8.5, font, color: PL.rgb(0.22, 0.25, 0.31) });
        page.drawText(fit((pf ? pf + '  ·  ' : '') + this.bancaShort(q0.banca), pf ? bold : font, 8, cw - 30), { x: cx + 14, y: H - hdY - 36, size: 8, font: pf ? bold : font, color: pf ? NAVY : PL.rgb(0.42, 0.45, 0.5) });
        await clip(f0, stemP, yTop + HBq + 8, q0.nr);
        const by0 = yTop + cardH + 6, rowY = by0 + boxH - 12 - bh;
        page.drawSvgPath(RR(0, 0, cw, boxH, 12), { x: cx, y: H - by0, color: PL.rgb(1, 1, 1), borderColor: PL.rgb(0.612, 0.776, 0.816), borderWidth: 1.1 });
        page.drawSvgPath(RR(0, 0, cw - 8, HDR - 4, 9), { x: cx + 4, y: H - by0 - 4, color: PL.rgb(0.937, 0.961, 0.965) });
        const n = nums[i], nW = bold.widthOfTextAtSize(n, 9) + 14, bxN = cx + 10, byN = by0 + 7.5; page.drawSvgPath(RR(0, 0, Math.max(26, nW), 15, 7.5), { x: bxN, y: H - byN, color: pf ? NAVY : ACC }); page.drawText(n, { x: bxN + (Math.max(26, nW) - nW) / 2 + 7, y: H - byN - 11.4, size: 9, font: bold, color: PL.rgb(1, 1, 1) });
        const arw = (x0, dir, on) => { page.drawSvgPath(RR(0, 0, 24, 15, 7.5), { x: x0, y: H - byN, color: on ? PL.rgb(0.863, 0.925, 0.937) : PL.rgb(0.96, 0.96, 0.97) }); page.drawSvgPath(dir < 0 ? 'M 14 3.5 L 9 7.5 L 14 11.5' : 'M 10 3.5 L 15 7.5 L 10 11.5', { x: x0, y: H - byN, borderColor: on ? ACC : GR, borderWidth: 1.6 }); return [U(x0), U(byN), U(24), U(15)]; };
        const xA = bxN + Math.max(26, nW) + 10, prev = arw(xA, -1, i > 0), next = arw(xA + 30, 1, i < mem.length - 1);
        page.drawText(`item ${i + 1} de ${mem.length}`, { x: xA + 64, y: H - byN - 11, size: 8.5, font, color: PL.rgb(0.42, 0.45, 0.5) });
        const tecT = it.q.est ? 'Estratégia' : `TEC nº ${it.num}  >`, tw = bold.widthOfTextAtSize(tecT, 8), tx = cx + cw - 14 - tw; page.drawText(tecT, { x: tx, y: H - byN - 10.8, size: 8, font: bold, color: ACC });
        await clip(it, itP[i], by0 + HDR + 6, it.q.est ? it.q.nr : null); /* v1.82: na aula o item pode começar na linha do número: some como nos cartões */
        const mk = (lab, x0) => { const w0 = bold.widthOfTextAtSize(lab, 9) + 22; page.drawSvgPath(RR(0, 0, w0, bh, 7.5), { x: x0, y: H - rowY, color: PL.rgb(1, 1, 1), borderColor: GR, borderWidth: 0.9 }); page.drawText(lab, { x: x0 + 11, y: H - rowY - bh + 4.4, size: 9, font: bold, color: PL.rgb(0.2, 0.24, 0.3) }); return [pgN, U(x0), U(rowY), U(w0), U(bh), 1]; };
        const cB = mk('Certo', cx + 12), eB = mk('Errado', cB[1] * K + cB[3] * K + 8), s0 = by0 + boxH + 8, gh = H - 24 - s0;
        if (!roll) this.drawSpace(page, PL, RR, cx, s0, cw, gh, H, font);
        return { cB, eB, nr: [pgN, U(bxN), U(byN), U(Math.max(26, nW)), U(15)], prev, next, tec: it.q.est ? null : [U(tx - 4), U(byN), U(tw + 8), U(15)], box: [pgN, U(cx), U(by0), U(cw), U(boxH)], sp: roll ? null : [pgN, U(s0), U(gh)], top: [pgN, U(yTop)] };
      };
      const G = await draw(0);
      mem.forEach((it, i) => { const n = nums[i]; tq[n] = { bot: G.box[2] + G.box[4], id: it.q.id, banca: it.q.banca, mat: it.q.mat, ass: it.q.ass, c: G.cB, e: G.eB, btn: 1, nr: G.nr, top: G.top, hd: null, on: it.num, gid }; { const qt = Tec.qTerms(it.q.ln); if (qt) tq[n].qt = qt; } if (it.q.est) { Object.assign(tq[n], { est: 1, md: it.q.md, src: it.si }); if (it.q.cm) { tq[n].cm = it.q.cm; tq[n].cl = it.q.cl; } } gab[n] = it.g; });
      if (G.sp) tq[gid].sp = G.sp; GB[gid] = { items: nums, box: G.box, nav: { prev: G.prev, next: G.next, tec: G.tec }, var: [G.box[0]] };
      grpJobs.push({ gid, draw, m: mem.length, h: gH });
      y = H; return j;
    };
    const GB = {};
    for (let k = 0; k < list.length; k++) {
      if (gOf(k)) { const r = await grpPage(k); if (r) { k = r - 1; continue; } } /* v1.69.2: página do grupo (v1.70.1: PDF, uma página por item) */
      const { q, num, g, R, pdl } = list[k], n = keep ? String(keep[q.id] || k + 1) : String(k + 1); if (k % 10 === 0) onStep(`Montando a questão ${k + 1} de ${list.length}`, 0.5 + (0.5 * k) / list.length); /* montar = 50–100% */
      const PH = (pg) => pdl.getPage(pg).getSize().height / K, pm = (pg) => R.pm[pg] || { hb: 0, ft: PH(pg) }, { ft: ftOf, hb: hbOf } = tight(q, PH, pm);
      const gr = gOf(k), gIn = !!gr && gOf(k - 1) === gr, gLast = !!gr && gOf(k + 1) !== gr, cutL = gIn ? cutOf(gr, list[k]) : null; /* v1.68: no meio do grupo, o recorte começa no item */
      if (gr && !gIn) gr.n0 = keep ? String(keep[q.id] || k + 1) : String(k + 1);
      const a = cutL ? [cutL[0], 0, cutL[2] + 6] : startOf(q), z = q.e || q.end || a, y0 = a[2] - 6, y1 = (q.e ? z[2] + z[4] : z[1]) + 7, parts = [];
      if (a[0] === z[0]) parts.push([a[0], y0, y1]); else { parts.push([a[0], y0, ftOf(a[0])]); for (let pg = a[0] + 1; pg < z[0]; pg++) parts.push([pg, hbOf(pg), ftOf(pg)]); parts.push([z[0], hbOf(z[0]), y1]); } if (q.est) for (let i = parts.length - 1; i >= 0; i--) if (parts.length > 1 && parts[i][2] - parts[i][1] <= 0.5) parts.splice(i, 1); /* v1.82: pedaço vazio (sobra da troca de página) */
      /* v1.40: nota da dúvida (caderno de erros) — caixa âmbar arredondada entre o cabeçalho e o enunciado, cresce com o texto */
      const nt = notes && notes[q.id], noteH = nt ? 17 : 0; /* v1.40.1: só uma faixa para a pílula recolhida (ela é item do app, abre por cima) */
      /* v1.45.3: cabeçalho em até 3 linhas (assunto em 1–2 linhas + banca inteira), nada cortado; PF em destaque */
      const pf = this.isPF(q.banca), bs = this.bancaShort(q.banca), tecT = q.est ? 'Estratégia' : `TEC nº ${num}  >`, tecW = font.widthOfTextAtSize(tecT, 8), nW0 = bold.widthOfTextAtSize(String(keep ? (keep[q.id] || k + 1) : k + 1), 9) + 14;
      const txW = cwPt + 16 - nW0 - tecW - 50, wrap = (t, f, sz, w, max) => { const ws = ansi(t).split(/\s+/).filter(Boolean), L = []; let cur = ''; for (const wd of ws) { const tt = cur ? cur + ' ' + wd : wd; if (f.widthOfTextAtSize(tt, sz) <= w || !cur) cur = tt; else { L.push(cur); cur = wd; } } if (cur) L.push(cur); if (L.length > max) { const keepL = L.slice(0, max - 1); keepL.push(fit(L.slice(max - 1).join(' '), f, sz, w)); return keepL; } return L.map((l) => fit(l, f, sz, w)); };
      const assL = wrap((gIn ? `^ Mesmo enunciado da ${gr.n0}  ·  ` : '') + (q.ass || q.mat || ''), font, 8.5, txW, 2), bsL = wrap((pf ? pf + '  ·  ' : '') + bs, font, 8, txW + tecW + 20, 2), HBq = 10 + assL.length * 11 + bsL.length * 10;
      const left = Math.max(8, lxOf(q) - 8), ROW = q.est && q.md ? 27 : 0, hTot = HBq + 6 + noteH + (noteH ? 6 : 0) + ROW + parts.reduce((s, [, u, v]) => s + (v - u) * K, 0);
      const gSp = roll ? 0 : gr ? (gLast ? this.groupSpace(spPt, gr.m.length) : 0) : spPt; if (roll) newPage(TOP + HBq + 10 + (noteH ? noteH + 6 : 0) + ROW + parts.reduce((s2, [, u, v]) => s2 + (v - u) * K, 0) + 8 + 6); else if (!page || (y + hTot + 18 + (gSp ? Math.min(gSp, H * 0.4) + 6 : 0) > H - 24 && y > TOP)) newPage();
      /* v1.23: cartão no estilo do app — borda suave arredondada, cabeçalho em pílula lilás, número em etiqueta roxa
         (tocar nela = dúvida), assunto · banca e "abrir no TEC ›" em roxo */
      const yTop = y, cx = M - 8, cw = cwPt + 16, hdY = yTop + 5, hdH = HBq - 2, ACC = PL.rgb(0.11, 0.42, 0.502);
      const rr = (x0, y0, w, h, r) => `M ${x0 + r} ${y0} H ${x0 + w - r} Q ${x0 + w} ${y0} ${x0 + w} ${y0 + r} V ${y0 + h - r} Q ${x0 + w} ${y0 + h} ${x0 + w - r} ${y0 + h} H ${x0 + r} Q ${x0} ${y0 + h} ${x0} ${y0 + h - r} V ${y0 + r} Q ${x0} ${y0} ${x0 + r} ${y0} Z`;
      const cardH = HBq + 10 + (noteH ? noteH + 6 : 0) + ROW + parts.reduce((s2, [, u, v]) => s2 + (v - u) * K, 0) + 8;
      const GOLD = PL.rgb(0.79, 0.6, 0.11), NAVY = PL.rgb(0.07, 0.19, 0.42);
      page.drawSvgPath(rr(0, 0, cw, cardH, 10), { x: cx, y: H - yTop, color: PL.rgb(1, 1, 1), borderColor: pf ? GOLD : PL.rgb(0.88, 0.89, 0.92), borderWidth: pf ? 1.6 : 0.8 });
      page.drawSvgPath(rr(0, 0, cw - 10, hdH, 7), { x: cx + 5, y: H - hdY, color: pf ? PL.rgb(0.996, 0.957, 0.85) : PL.rgb(0.914, 0.945, 0.953) });
      const nT = n, nW = bold.widthOfTextAtSize(nT, 9), bW = nW + 14, bx = cx + 10, by = hdY + 3.5, bH = 15;
      page.drawSvgPath(rr(0, 0, bW, bH, bH / 2), { x: bx, y: H - by, color: pf ? NAVY : ACC });
      page.drawText(nT, { x: bx + 7, y: H - by - bH + 3.6, size: 9, font: bold, color: PL.rgb(1, 1, 1) });
      let ly = hdY + 11.5; for (const l of assL) { page.drawText(l, { x: bx + bW + 9, y: H - ly, size: 8.5, font, color: PL.rgb(0.22, 0.25, 0.31) }); ly += 11; }
      for (let i = 0; i < bsL.length; i++) { let l = bsL[i], x0 = bx + bW + 9; if (pf && i === 0 && l.startsWith(pf + ' · ')) { const tw = bold.widthOfTextAtSize(pf, 7.5) + 10; page.drawSvgPath(rr(0, 0, tw, 10.5, 5.25), { x: x0, y: H - (ly - 8.2), color: NAVY }); page.drawText(pf, { x: x0 + 5, y: H - ly + 0.4, size: 7.5, font: bold, color: PL.rgb(1, 0.85, 0.35) }); x0 += tw + 5; l = l.slice(pf.length + 3); }
        page.drawText(l, { x: x0, y: H - ly, size: 8, font: pf ? bold : font, color: pf ? NAVY : PL.rgb(0.42, 0.45, 0.5) }); ly += 10; }
      page.drawText(tecT, { x: cx + cw - 14 - tecW, y: H - hdY - 11.5, size: 8, font: bold, color: ACC });
      const badge = [pgN, Math.round(bx / K * 10) / 10, Math.round(by / K * 10) / 10, Math.round(bW / K * 10) / 10, Math.round(bH / K * 10) / 10];
      y += HBq + 10;
      let ntAt = null; if (nt) { ntAt = [pgN, Math.round(M / K * 10) / 10, Math.round(y / K * 10) / 10]; y += noteH + 6; }
      const map = {}, put = (r) => { if (!r) return null; const P = map[r[0]]; if (!P) return null; for (const [u, v, yy] of P) if (r[2] >= u - 2 && r[2] <= v + 2) return [pgN, Math.round((M / K + r[1] - left) * 10) / 10, Math.round((yy / K + r[2] - u) * 10) / 10, r[3], r[4]]; return null; };
      for (const [pg, u, v] of parts) {
        /* a página de origem é embutida UMA vez (cache por documento) e só o recorte aparece (clip) — embutir por recorte repetia a página inteira (30 MB) */
        const sp = pdl.getPage(pg), Hs = sp.getSize().height, emb = await embOf(pdl, pg), hp = (v - u) * K, by = H - y - hp;
        page.pushOperators(PL.pushGraphicsState(), PL.rectangle(M, by, cwPt, hp), PL.clip(), PL.endPath());
        page.drawPage(emb, { x: M - left * K, y: by - (Hs - v * K) });
        page.pushOperators(PL.popGraphicsState());
        (map[pg] = map[pg] || []).push([u, v, y]); (vis[pgN] = vis[pgN] || []).push([list[k].si, pg, u, v, left, Math.round(y / K * 10) / 10]); y += (v - u) * K;
      }
      const onr = put(q.nr); if (onr) { const [, x, yy, w, h] = onr; page.drawRectangle({ x: x * K - 1, y: H - (yy + h) * K, width: q.est ? w * K + 0.8 : w * K + 3 /* v1.80.2: no Estratégia o "(" da banca vem colado no número */, height: h * K, color: PL.rgb(1, 1, 1) }); } /* o número antigo some: o novo está na etiqueta */
      const nr = badge;
      /* v1.27: Certo/Errado viram dois botões lado a lado (pílulas brancas com borda); c/e passam a ser os retângulos dos botões */
      let cB = put(q.c), eB = put(q.e), alts = null;
      if (ROW) { /* v1.79: aula do Estratégia — a lista não tem Certo/Errado: botões desenhados embaixo do recorte */
        const bh = 15, by0 = y + 6, mk = (lab, bx, minW = 0) => { const tw = bold.widthOfTextAtSize(lab, 9), bw = Math.max(minW, tw + 22); page.drawSvgPath(rr(0, 0, bw, bh, 7.5), { x: bx, y: H - by0, color: PL.rgb(1, 1, 1), borderColor: PL.rgb(0.78, 0.8, 0.85), borderWidth: 0.9 }); page.drawText(lab, { x: bx + (bw - tw) / 2, y: H - by0 - bh + 4.4, size: 9, font: bold, color: PL.rgb(0.2, 0.24, 0.3) }); return [pgN, Math.round(bx / K * 10) / 10, Math.round(by0 / K * 10) / 10, Math.round(bw / K * 10) / 10, Math.round(bh / K * 10) / 10, 1]; };
        if (q.md === 'ae') { alts = {}; let bx = M; for (const L of q.al || ['A', 'B', 'C', 'D', 'E']) { alts[L] = mk(L, bx, 30); bx += 38; } }
        else { cB = mk('Certo', M); eB = mk('Errado', cB[1] * K + cB[3] * K + 8); }
        y += ROW; }
      if (!ROW && cB && eB && cB[0] === eB[0]) {
        const x0 = cB[1], y0 = cB[2], hh = eB[2] + eB[4] - y0; page.drawRectangle({ x: x0 * K - 2, y: H - (y0 + hh) * K - 1, width: Math.max(cB[3], eB[3]) * K + 4, height: hh * K + 2, color: PL.rgb(1, 1, 1) });
        const bh = 15, by0 = (y0 + hh / 2) * K - bh / 2, mk = (lab, bx) => { const tw = bold.widthOfTextAtSize(lab, 9), bw = tw + 22; page.drawSvgPath(rr(0, 0, bw, bh, 7.5), { x: bx, y: H - by0, color: PL.rgb(1, 1, 1), borderColor: PL.rgb(0.78, 0.8, 0.85), borderWidth: 0.9 }); page.drawText(lab, { x: bx + 11, y: H - by0 - bh + 4.4, size: 9, font: bold, color: PL.rgb(0.2, 0.24, 0.3) }); return [pgN, Math.round(bx / K * 10) / 10, Math.round(by0 / K * 10) / 10, Math.round(bw / K * 10) / 10, Math.round(bh / K * 10) / 10]; };
        cB = mk('Certo', x0 * K - 2); eB = mk('Errado', cB[1] * K + cB[3] * K + 8); cB.push(1); eB.push(1);
      }
      tq[n] = { bot: Math.round((yTop + cardH) / K * 10) / 10, id: q.id, banca: q.banca, mat: q.mat, ass: q.ass, c: cB, e: eB, btn: cB && cB[5] ? 1 : 0, nr, top: [pgN, Math.round(yTop / K * 10) / 10], hd: [pgN, (cx + 5) / K, hdY / K, (cw - 10) / K, hdH / K], on: num }; { const qt = Tec.qTerms(q.ln); if (qt) tq[n].qt = qt; } if (ntAt) { tq[n].why = nt; tq[n].nt = ntAt; tq[n].nw = Math.round(cwPt / K); } if (gr) tq[n].g = gr.n0; if (q.est) { Object.assign(tq[n], { est: 1, md: q.md, src: list[k].si }); if (alts) tq[n].alts = alts; if (q.cm) { tq[n].cm = q.cm; tq[n].cl = q.cl; } } if (Tec._dbg) tq[n]._d = { parts, src: [q.nr, q.c, q.e], map: JSON.parse(JSON.stringify(map)) };
      gab[n] = g; y = yTop + cardH + (gr && !gLast ? 4 : GAP); /* v1.68: itens do mesmo enunciado colados */
      if (gSp) { let s0 = yTop + cardH + 6; if (gr && H - 24 - s0 < Math.min(gSp, H - 48 - TOP) * 0.6) { newPage(); s0 = TOP; } const gh = Math.min(gSp, H - 24 - s0); if (gh >= 40) { this.drawSpace(page, PL, rr, cx, s0, cw, gh, H, font); tq[n].sp = [pgN, Math.round(s0 / K * 10) / 10, Math.round(gh / K * 10) / 10]; y = s0 + gh + GAP; } }
    }
    for (const J of grpJobs) for (let i = 1; i < J.m; i++) { newPage(J.h); const g2 = await J.draw(i); GB[J.gid].var[i] = g2.box[0]; } /* v1.70.1: páginas dos outros itens no fim (a nota não as mostra) */
    return { matCount, bytes: await out.save(), groups: Object.keys(GB).length, tec: { v: 3, roll: roll ? 1 : 0, rf1: 1, hv: this.HV, ev: this.EV, sp, grp: !!group, gbx: GB, gv: 2, built: 1, gab, q: tq, ans: {}, d: {}, gb: null, vis, mx: M / K, cw: Math.round(cwPt / K * 10) / 10, srcs: srcs.map((x) => { const o = { name: x.name, blobId: x.blobId }; if (x.at) o.at = x.at; if (x.kind) { o.kind = x.kind; if (x.mat) o.mat = x.mat; if (x.note) o.note = x.note; } return o; }) }, total: items.length, n: list.length };
  },
  /* v1.79: PDFs (como as aulas do Estratégia) em que TODAS as páginas apontam para um único dicionário de recursos: embutir uma página
     levava junto as imagens e fontes do PDF inteiro (13 páginas = 11 MB). Aqui a página ganha recursos próprios só com os XObject/Font
     que o conteúdo dela usa. */
  pruneRes(PL, page) {
    try {
      const node = page.node, ctx = node.context, R = node.Resources(); if (!R) return; let src = '';
      const C = node.Contents(), arr = C instanceof PL.PDFArray ? C.asArray() : [C];
      for (const r of arr) { const st = r instanceof PL.PDFRef ? ctx.lookup(r) : r; if (!st) continue; let bytes; try { bytes = st instanceof PL.PDFRawStream ? PL.decodePDFRawStream(st).decode() : st.getContents(); } catch (_) { return; } let t = ''; for (let i = 0; i < bytes.length; i += 8192) t += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); src += t + '\n'; }
      const used = new Set(); for (const m of src.matchAll(/\/([^\s\/\[\]()<>{}%]+)\s*(?:\d+(?:\.\d+)?\s+)?(Do|Tf)\b/g)) used.add(m[1]);
      const nr = ctx.obj({}); for (const [k, v] of R.entries()) nr.set(k, v);
      for (const key of ['XObject', 'Font']) { const D = R.lookup(PL.PDFName.of(key)); if (!(D instanceof PL.PDFDict)) continue; const nd = ctx.obj({}); for (const [k, v] of D.entries()) if (used.has(k.decodeText ? k.decodeText() : String(k).slice(1))) nd.set(k, v); nr.set(PL.PDFName.of(key), nd); }
      node.set(PL.PDFName.of('Resources'), nr);
    } catch (e) { console.warn('pruneRes', e); }
  },
  /* v1.40: nota da dúvida no caderno de erros. Texto = o motivo escolhido ou escrito no "Outro…" (StudyTimer.log.errs[].why, o mais recente por questão) */
  /* v1.40: texto da dúvida por questão = o motivo escolhido ou escrito no "Outro…" (StudyTimer.log.errs[].why, o mais recente por id do TEC) */
  noteMap() { const m = {}, t = {}; for (const x of (StudyTimer.log && StudyTimer.log.errs) || []) { const id = x.tec && x.tec.id; if (!id || !x.why) continue; if (!(t[id] >= x.t)) { t[id] = x.t; m[id] = x.why; } } return m; },
  /* v1.40.1: nota recolhível — pílula "🤔 Sua dúvida ▾" (tqn, open 0); tocar abre a caixa com o texto por cima do enunciado (open 1); tocar de novo fecha */
  noteEl(q, num, open) {
    const [, x, y] = q.nt;
    if (!open) return this.pill(x, y, '🤔 Sua dúvida  ▾', 'amber', { tqn: num, open: 0 });
    return { id: uid(), type: 'text', x: x + 7, y: y + 4, w: (q.nw || 500) - 14, text: '🤔 Sua dúvida:  ' + q.why + '   ▴', size: 11, color: '#3b2600', bg: '#fff8e7', frame: { color: '#f5b544', w: 0.9, r: 9, pad: 7 }, tqn: num, open: 1 };
  },
  noteEls(T, pages) {
    for (const [num, q] of Object.entries(T.q)) { if (!q.why || !q.nt) continue; const pg = pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === q.nt[0]); if (pg) pg.elements.push(this.noteEl(q, num, false)); }
  },
  toggleNote(note, page, e) {
    const q = note.tec.q[e.tqn]; if (!q || !q.nt) return; const m = this.noteEl(q, String(e.tqn), !e.open); m.id = e.id;
    Editor.recReplace(page, e, m); const op = Editor.curOp; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); Editor.markChanged();
  },
  /* v1.39: tamanhos do rascunho embaixo (pt do PDF; página ~842 pt de altura) */
  SPACE: { none: 0, s: 110, m: 200, l: 320 },
  SPACE_LAB: { none: 'Sem', s: 'Pequeno', m: 'Médio', l: 'Grande' },
  spOf(T) { return (T && T.sp) || 'none'; }, /* v1.39.1: padrão sem rascunho; cada caderno guarda o seu (T.sp) */
  /* quadriculado claro com borda arredondada tracejada; quadrados de 14 pt */
  drawSpace(page, PL, rr, x, y0, w, h, H, font) {
    const C = PL.rgb(0.91, 0.92, 0.95), st = 14, x1 = x + w;
    for (let yy = y0 + st; yy < y0 + h - 2; yy += st) page.drawLine({ start: { x: x + 1, y: H - yy }, end: { x: x1 - 1, y: H - yy }, thickness: 0.5, color: C });
    for (let xx = x + st; xx < x1 - 2; xx += st) page.drawLine({ start: { x: xx, y: H - y0 - 1 }, end: { x: xx, y: H - y0 - h + 1 }, thickness: 0.5, color: C });
    page.drawSvgPath(rr(0, 0, w, h, 8), { x, y: H - y0, borderColor: PL.rgb(0.8, 0.82, 0.88), borderWidth: 0.7, borderDashArray: [3, 2.5] });
    page.drawText('rascunho', { x: x + 6, y: H - y0 - 9, size: 6.5, font, color: PL.rgb(0.66, 0.68, 0.74) });
  },
  /* ⋯ → "Rascunho embaixo": muda o tamanho e remonta ESTE caderno (mesmos números, respostas e escrita) */
  spacePop(anchor) {
    const note = Editor.note, T = note && note.tec; if (!T || !T.built) return; const cur = T.q && Object.keys(T.q).length ? this.spOf(T) : (T.sp || this.spOf(T));
    const box = el('div', { class: 'nmenu tec-scr' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, 'Rascunho embaixo'), el('small', {}, 'espaço quadriculado logo abaixo de cada questão, do mesmo tamanho em todas'))),
      el('div', { class: 'pl-chips' }, ...Object.keys(this.SPACE).map((k) => el('button', { class: 'tm-chip' + (k === cur ? ' on' : ''), onclick: () => { closePop(); this.setSpace(note, k); } }, this.SPACE_LAB[k]))));
    openPop(anchor, box);
  },
  async setSpace(note, k) {
    const T = note && note.tec; if (!T || !T.built || this._mounting) return;     const old = this.spOf(T); if (old === k) return;
    if (!Object.keys(T.q).length || T.roll) { T.sp = k; Editor.markChanged(); if (T.roll) toast(`Rascunho ao abrir: ${this.SPACE_LAB[k] === 'Sem' ? 'médio' : this.SPACE_LAB[k].toLowerCase()}`, 1600); return; } /* v1.84: no rolo, é só o tamanho ao abrir */
    if (this.SPACE[k] < this.SPACE[old] && note.pages.some((p) => p.elements.some((e) => !this.isTag(e))) && !(await confirmBox('Diminuir o rascunho', 'Se algum rascunho for maior que o espaço novo, ele vai ficar por cima da questão seguinte. Continuar?', 'Diminuir'))) return;
    return this._reorder(note, this.ordOf(T), true, k);
  },
  /* cria a nota com o PDF montado (pasta: a pasta-matéria com o nome da matéria, senão a pasta aberta) */
  async makeNote(R, title, folderId) {
    const file = new File([R.bytes], (title || 'caderno') + '.pdf', { type: 'application/pdf' }), pages = this.trimVar(await importPdfFile(file), R.tec);
    if (typeof NatPdf !== 'undefined' && NatPdf.on() && pages[0] && pages[0].pdf) await NatPdf.push(pages[0].pdf.blobId); /* v2.19: já abre com o PDF nativo */
    const note = newNote({ title, folderId, mode: 'pages', template: { ...Store.settings.template, type: 'blank' } });
    note.pages = pages; note.tec = { ...R.tec, blob: pages[0].pdf.blobId }; this.reg(note); await Store.putNote(note); return note;
  },
  /* v1.23: o PDF montado guarda, fora dos recortes, o texto invisível das páginas de origem — a busca e o marca-texto leem
     o texto pelos recortes (vis: página nova → [origem, página, y0, y1, esquerda, y na página nova]) direto dos PDFs de origem */
  _virt: new Map(),
  reg(note) { const T = note && note.tec; if (T && T.built && T.vis && T.srcs) this._virt.set(T.blob, T); },
  async virtLines(ref) {
    const T = this._virt.get(ref.blobId); if (!T) return null; const out = (T.rt && T.rt[ref.index] || []).map((L) => L.slice()); /* cadernos montados na v1.30.0 (texto refeito, desfeito na v1.30.1) continuam com busca */
    for (const [si, pg, u, v, left, yy] of T.vis[ref.index] || []) { const S0 = T.srcs[si]; if (!S0) continue; let L; try { L = await PdfFind.readPage({ blobId: S0.blobId, index: pg }); } catch (e) { continue; }
      for (const [t, y, h, segs] of L) if (y >= u - 1 && y + h <= v + 1) { let S = segs.map(([st, x, w, n]) => [st, Math.round((x - left + T.mx) * 10) / 10, w, n]);
        if (T.cw) { /* v1.84: só o que está dentro do recorte (PDF do TEC em 2 colunas: a outra coluna não entra na busca) */ const k = S.filter(([, x, w]) => x + w > T.mx - 2 && x < T.mx + T.cw + 2); if (!k.length) continue; if (k.length < S.length) { let tt = ''; S = k.map(([st, x, w, n]) => { if (tt && !tt.endsWith(' ')) tt += ' '; const o = [tt.length, x, w, n]; tt += t.substr(st, n); return o; }); out.push([tt, Math.round((y - u + yy) * 10) / 10, h, S]); continue; } }
        out.push([t, Math.round((y - u + yy) * 10) / 10, h, S]); } }
    return out.sort((a, b) => a[1] - b[1]);
  },
  /* biblioteca → "Importar questões do TEC": escolhe 1 ou mais PDFs */
  /* ⋯ da nota → "Reorganizar questões": monta OUTRO caderno com um filtro, a partir dos mesmos PDFs (o atual não muda) */
  /* v1.35: ⋯ → "Reorganizar questões" remonta ESTE caderno (antes criava outro) */
  reorgPop(note, anchor) {
    const T = note.tec, S = Store.settings, srcs = T.srcs || [{ name: note.title, blobId: T.blob }], keep = {}; if (T.built) for (const [n, q] of Object.entries(T.q)) keep[q.id] = +n;
    const pfOn = typeof PFoco !== 'undefined' && PFoco.on(), prio = () => pfOn && !!S.reorgPrio, foc = () => pfOn && !!S.reorgFocus; /* v2.10.1: caixas que valem junto com a opção escolhida (lembradas) */
    const go = async (filter, lab0) => {
      closePop(); if (this._mounting) return; const P = prio(), F = foc(), lab = lab0 + (P ? ' · prioridade' : '') + (F ? ' · sem as fora do foco' : '');
      if (!(await confirmBox('Reorganizar este caderno', (filter === 'new' ? 'As questões que você já fez saem deste caderno (continuam no histórico e no caderno de erros). O que você escreveu nas que ficam vai junto com elas.' : 'As que você já respondeu aqui voltam limpas, para fazer de novo (o histórico continua). O que você escreveu nas não respondidas vai junto com elas.')
        + (P ? ' As mais importantes (★★★) vêm primeiro.' : '') + (F ? ' As fora do foco ficam de fora (voltam se você reorganizar sem marcar essa caixa).' : ''), 'Reorganizar'))) return;
      this._mounting = true;
      this._H = Progress.open('Reorganizando o caderno', { unit: 'passos', phase: lab }); /* v2.7.0 */
      try { const r = await this.remount(note, srcs, { filter, focus: F, order: P ? 'prio' : filter === 'all' || this.ordOf(T) === 'prio' ? 'mix' : undefined, keep: filter === 'all' || !T.built || P ? null : keep, skip: note.tecDrop && note.tecDrop.length ? new Set(note.tecDrop) : null });
        if (r.empty) { this._H.close(); toast('Nenhuma questão nesse filtro — você já fez todas 🎉', 3000); } else this._H.ok(`${r.R.n} questões no caderno (${lab})`);
      } catch (e) { logError(e, 'reorganizar caderno'); this._H.fail('Não deu para reorganizar: ' + e.message); }
      finally { this._mounting = false; this._H = null; }
    };
    const M = this.seen(), b = (lab, sub, fn) => { const x = el('button', { class: 'nm-item', onclick: fn }); x.append(iconEl('refresh'), el('span', {}, lab, el('small', {}, sub))); return x; }, list = el('div', { class: 'nm-list' });
    const paint = () => {
      const Q = Object.values(T.q).filter((q) => !foc() || !PFoco.of(q).off), ids = Q.map((q) => q.id), nNew = ids.filter((id) => !M.get(id)).length, nWrong = ids.filter((id) => { const s = M.get(id); return s && (!s.ok || s.d); }).length, off = pfOn ? Object.values(T.q).filter((q) => PFoco.of(q).off).length : 0;
      const box = (k, t, sub) => { const cb = el('input', { type: 'checkbox' }); cb.checked = !!S[k]; cb.onchange = () => { S[k] = cb.checked; Store.saveSettings(); paint(); }; return el('label', { class: 'nm-chk' }, cb, el('span', {}, t, el('small', {}, sub))); };
      list.innerHTML = '';
      if (pfOn) list.append(el('div', { class: 'nm-chks' }, box('reorgPrio', 'Mais importantes primeiro', '★★★ no começo, fora do foco no fim'), box('reorgFocus', 'Tirar as fora do foco', off ? `${off} deste caderno saem` : 'nenhuma fora do foco aqui')));
      list.append(b('Só as que não fiz', `${nNew} questões`, () => go('new', 'só as não feitas')), b('As que não fiz + as que errei', `${nNew + nWrong} questões (erradas ou com dúvida: ${nWrong})`, () => go('newwrong', 'não feitas e erradas')), b(prio() ? 'Todas' : 'Todas, embaralhadas de novo', foc() ? `${ids.length} questões deste caderno (+ as das aulas/PDFs que estiverem no foco)` : `${Object.keys(T.q).length} questões`, () => go('all', prio() ? 'todas' : 'embaralhadas')));
    };
    paint();
    openPop(anchor, el('div', { class: 'nmenu' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, 'Reorganizar questões'), el('small', {}, 'remonta este caderno'))), list));
  },
  /* ===== v1.26: caderno de respostas (nota "inteligente") =====
     note.bank = {mats: [matérias] | null (todas), st: 'all'|'new'|'newwrong', all: {matéria: nº}, ink: {idTEC: [elementos com y
     relativo ao topo do cartão]}}. Junta as questões de TODOS os cadernos do TEC (notas com note.tec, menos outros cadernos de
     respostas) e se remonta na MESMA nota quando o filtro muda; o que foi escrito em cada cartão é guardado por questão e volta
     com ela. As respostas ficam no histórico (log.qa): uma questão já feita aparece com a etiqueta "já feita" (ou escondida, se
     acertada sem dúvida). */
  async bankSources() {
    const out = [], seenB = new Set();
    out.drop = new Set();
    for (const id of Object.keys(Store.heads)) { let n; try { n = await DB.get('notes', id); } catch (_) { n = null; } for (const d of (n && n.tecDrop) || []) out.drop.add(d); const T = n && n.tec; if (!T || n.bank) continue;
      for (const s0 of T.built ? T.srcs || [] : [{ name: n.title, blobId: T.blob }]) if (s0 && s0.blobId && !seenB.has(s0.blobId)) { seenB.add(s0.blobId); out.push(s0.kind ? { name: s0.name, blobId: s0.blobId, kind: s0.kind, mat: s0.mat } : { name: s0.name, blobId: s0.blobId }); } }
    return out;
  },
  TAGS: ['tq', 'tqd', 'tqr', 'tqh', 'tqx', 'tqg', 'tqn', 'tqc', 'tqk', 'tqs'],
  isTag(e) { return e.tqb != null || this.TAGS.some((k) => e[k] != null); },
  /* v1.28: um caderno de erros fixo (S.tecErrNote) — o + da biblioteca abre o mesmo; na 1ª vez pergunta a pasta. Um caderno
     criado nas versões 1.26/1.27 (note.bank) é adotado. */
  /* v1.92: id do caderno de erros sem ler as notas — S.tecErrNote ou a nota com qb.bank no índice (depois de restaurar, a configuração
     podia faltar e a meta do caderno de erros só mostrava a lista) */
  errBookId() { const S = Store.settings, id = S.tecErrNote; if (id && Store.heads[id]) return id; for (const [k, h] of Object.entries(Store.heads)) if (h && h.qb && h.qb.bank) { S.tecErrNote = k; Store.saveSettings(); return k; } return null; },
  async bankFind() {
    const S = Store.settings, id = S.tecErrNote; if (id && Store.heads[id]) return id;
    for (const k of Object.keys(Store.heads)) { let n; try { n = await DB.get('notes', k); } catch (_) { n = null; } if (n && n.bank) { S.tecErrNote = k; Store.saveSettings(); return k; } }
    return null;
  },
  /* v2.31.0: "Refazer erros" de um assunto (Relatório): o mesmo caderno de erros, montado só com aquelas questões (pick = {name, ids: Set}), sem a cota
     do dia (foi um pedido direto). "Atualizar" ou o 1º acesso do dia seguinte voltam ao normal. */
  async bankTopic(name, ids) {
    const pick = { name, ids: new Set(ids) }, have = await this.bankFind(); if (!have) return this.bankCreate(pick);
    await App.openNote(have); const n = Editor.note; if (n && n.id === have && n.bank) return this.bankMount(n, null, 'redo', pick);
  },
  async bankCreate(pick) {
    const have = await this.bankFind(); if (have) { App.openNote(have); return; }
    const folder = typeof Library !== 'undefined' ? await Library.folderPicker('Onde fica o caderno de erros?', new Set(), Library.folder) : null; if (folder === undefined) return;
    let H = null; try {
      H = Progress.open('Montando o caderno de erros', { unit: 'passos', phase: 'Juntando os cadernos do TEC' }); /* v2.7.0 */ const srcs = await this.bankSources(); if (!srcs.length) { H.close(); toast('Nenhum caderno do TEC ainda — importe ou abra um PDF do TEC primeiro', 4000); return; }
      const EC = this.errCap(), R = await this.build(srcs, { filter: pick ? 'all' : 'redo', only: pick ? pick.ids : null, cap: pick ? null : EC.cap, skip: srcs.drop, notes: this.noteMap(), order: this.bankOrd() }, this.prog(H).step); if (R.empty) { H.close(); toast('Nenhum erro para refazer nos cadernos do TEC 🎉', 3500); return; }
      const note = await this.makeNote(R, 'Caderno de erros', folder); this.noteEls(note.tec, note.pages);
      note.bank = { mats: null, st: 'redo', all: pick ? {} : R.matCount, ink: {}, day: StudyTimer.dayKey(Date.now()), ...(pick ? { ass: pick.name } : {}) }; await Store.putNote(note); Store.settings.tecErrNote = note.id; Store.saveSettings(); H.ok(pick ? `📕 ${pick.name}: ${R.n} para refazer` : this.errMsg(R.n, EC));
      if (typeof Library !== 'undefined') Library.render(); App.openNote(note.id);
    } catch (e) { logError(e, 'caderno de respostas'); if (H) H.fail('Não deu para montar: ' + e.message); else toast('Não deu para montar: ' + e.message, 6000); }
  },
  /* remonta com o filtro: guarda a escrita por questão, gera o PDF novo, põe a escrita de volta e reabre a nota */
  async bankMount(note, mats, st, pick) {
    if (this._mounting) return; this._mounting = true; let H = null; if (note.bank && st === 'redo') note.bank.day = StudyTimer.dayKey(Date.now()); /* v2.28.0: virada do dia */
    try {
      this.reconcile(note); const T = note.tec, B = note.bank, ink = {};
      /* v1.31.2: sem spoiler — o caderno de erros não traz escrita antiga (nem da origem nem de tentativa anterior aqui); só
         fica a escrita das questões ainda NÃO respondidas nesta montagem (rascunho em andamento ao tocar em Atualizar) */
      const answered = new Set(Object.keys(T.ans).map((n) => T.q[n] && T.q[n].id).filter(Boolean)), pk = this.inkPack(note), loose = pk.loose;
      for (const [id, els] of Object.entries(pk.byId)) if (!answered.has(id)) ink[id] = els;
      H = Progress.open('Montando o caderno de erros', { unit: 'passos', phase: 'Juntando os cadernos do TEC' }); const srcs = await this.bankSources(); /* v2.7.0 */
      const EC = st === 'redo' ? this.errCap() : { cap: null }, HP = this.prog(H), R = await this.build(srcs, { filter: pick ? 'all' : st, only: pick ? pick.ids : null, cap: pick ? null : EC.cap, mats, skip: srcs.drop, sp: this.spOf(T), notes: this.noteMap(), order: this.bankOrd() }, HP.step);
      if (R.empty) { if (!pick) B.all = R.matCount; await Store.putNote(note); H.close(); toast('Nenhuma questão nesse filtro 🎉', 3500); return; }
      const oldBlob = T.blob, file = new File([R.bytes], 'caderno.pdf', { type: 'application/pdf' }), pages = this.trimVar(await importPdfFile(file, HP.pdf), R.tec);
      const T2 = { ...R.tec, blob: pages[0].pdf.blobId };
      try { this.inkRemap(T, T2, ink, pages); } catch (e) { logError(e, 'escrita do grupo'); }
      this.inkPlace(pages, T2, ink); this.rollPost(T2, pages); this.keepScratch(note.pages, pages); this.fitScratch(pages); this.noteEls(T2, pages);
      if (loose.length && pages[0]) pages[0].elements.push(...loose);
      if (typeof NatPdf !== 'undefined' && NatPdf.on() && pages[0] && pages[0].pdf) { H.set({ phase: 'Preparando o PDF nativo' }); await NatPdf.push(pages[0].pdf.blobId); } /* v2.19 */ await Editor.close();
      note.pages = pages; note.tec = T2; note.bank = { mats: mats && mats.length ? mats : null, st, all: pick ? B.all || {} : R.matCount, ink: {}, day: StudyTimer.dayKey(Date.now()), ...(pick ? { ass: pick.name } : {}) }; this.reg(note);
      await Store.putNote(note); try { await DB.del('blobs', oldBlob); } catch (_) {} if (typeof NatPdf !== 'undefined') NatPdf.drop(oldBlob);
      App._busy = false; await App.openNote(note.id); H.ok(pick ? `📕 ${pick.name}: ${R.n} para refazer` : st === 'redo' ? this.errMsg(R.n, EC) : `📕 ${R.n} questões no caderno de erros`);
    } catch (e) { logError(e, 'remontar caderno de respostas'); if (H) H.fail('Não deu para remontar: ' + e.message); else toast('Não deu para remontar: ' + e.message, 6000); }
    finally { this._mounting = false; }
  },
  /* barra do caderno de respostas: pílula no alto ("📚 Informática · não feitas · 120 ▾") → janela com os filtros */
  bankBar(note) {
    { const b = document.getElementById('btnReorg'); if (b) { const on = !!(note && note.tec && !note.bank); b.classList.toggle('gone', !on); b.onclick = on ? () => this.reorgPop(note, b) : null; } } /* v1.81.2: Reorganizar no topo do caderno */
    let bar = document.getElementById('tecBank'), rf = document.getElementById('tecBankRf'); if (!note || !note.bank) { if (bar) bar.remove(); if (rf) rf.remove(); return; }
    if (!rf) { rf = el('button', { id: 'tecBankRf', class: 'tec-bank-rf', title: 'Atualizar: tira as que você já respondeu (voltam no dia da revisão) e traz as que venceram hoje' }); rf.innerHTML = icon('refresh') + '<span>Atualizar</span>'; $('#editor').append(rf); }
    rf.onclick = () => this.bankMount(note, note.bank.mats, note.bank.st === 'everwrong' ? 'everwrong' : 'redo'); /* v1.28 */
    const B = note.bank, ST = { all: 'todas', new: 'não feitas', newwrong: 'não feitas + erradas', redo: 'para refazer', everwrong: 'todas que já errei' }, n = Object.keys(note.tec.q).length;
    if (!bar) { bar = el('button', { id: 'tecBank', class: 'tec-bank' }); $('#editor').append(bar); }
    bar.textContent = `📕 ${B.ass ? B.ass : B.mats ? B.mats.join(' + ') : 'Todas as matérias'} · ${ST[B.st] || 'todas'} · ${n} ▾`;
    bar.onclick = () => this.bankPop(note, bar);
  },
  bankPop(note, anchor) {
    const B = note.bank, all = B.all || {}, names = Object.keys(all).sort((a, b) => a.localeCompare(b)), sel = new Set(B.mats || []); let st = B.st === 'everwrong' ? 'everwrong' : 'redo';
    const box = el('div', { class: 'tec-bpop' }), paint = () => {
      box.innerHTML = '';
      const chip = (lab, on, fn, sub) => el('button', { class: 'tm-chip' + (on ? ' on' : ''), onclick: () => { fn(); paint(); } }, lab, sub != null ? el('small', {}, ' ' + sub) : null);
      box.append(el('div', { class: 'er-head' }, el('b', {}, '📕 Caderno de erros'), el('small', {}, 'as questões que você errou ou acertou com dúvida, de todos os cadernos do TEC')),
        el('div', { class: 'tm-hint' }, 'Matérias'),
        el('div', { class: 'pl-chips' }, chip('Todas', !sel.size, () => sel.clear(), names.reduce((s, k) => s + all[k], 0)), ...names.map((k) => chip(k, sel.has(k), () => (sel.has(k) ? sel.delete(k) : sel.add(k)), all[k]))),
        el('div', { class: 'tm-hint' }, 'Situação'),
        el('div', { class: 'pl-chips' }, ...[['redo', 'Para hoje (cabe no tempo)'], ['everwrong', 'Todas que já errei']].map(([k, l]) => chip(l, st === k, () => { st = k; }))),
        (() => { const R = [...this.rev().values()].filter((x) => !x.out), now = Date.now(), tm = new Date(); tm.setHours(24, 0, 0, 0); const today = R.filter((x) => x.due <= now).length, tom = R.filter((x) => x.due > now && x.due <= tm.getTime()).length;
          const q = this.errQuota(); return el('small', { class: 'tm-hint' }, `Errou → volta em 3 dias · acertou com dúvida → em 7 · acertou → sai de vez. Hoje cabem ${q} no seu tempo de erros (${this.errMin()} min, ~${Math.round(this.errPace() / 60000)} min por questão)${today > q ? '; o resto fica para os próximos dias, as mais antigas primeiro' : ''}.`); })(),
        el('div', { class: 'pl-btns' }, el('button', { class: 'btn ghost', onclick: () => closePop() }, 'Cancelar'), el('button', { class: 'btn primary', onclick: () => { closePop(); this.bankMount(note, [...sel], st); } }, 'Montar (embaralhado)')),
        el('small', { class: 'tm-hint' }, 'O que você escreveu em cada questão fica guardado e volta quando ela aparecer de novo.'));
    };
    paint(); openPop(anchor, box);
  },
  /* do caderno de erros: abre a nota na questão */
  async goErr(x) { if (!Store.heads[x.n]) return toast('A nota deste caderno não existe mais', 2000); if (!Editor.note || Editor.note.id !== x.n) await App.openNote(x.n); const T = Editor.note && Editor.note.tec; if (!T) return;
    let num = x.tec.num; if (x.tec.id && (!T.q[num] || T.q[num].id !== x.tec.id)) { num = Object.keys(T.q).find((k) => T.q[k].id === x.tec.id); if (!num) return toast('Essa questão já saiu deste caderno (foi respondida antes de adicionar questões) — use o botão TEC', 3500); } /* v1.31: o caderno pode ter sido remontado */
    this.goTo(x.n, T.q[num], T.blob); },
  /* v1.31.1: escrita por questão ("margem separada por questão") — cada questão é dona de tudo que está entre o topo dela e o
     topo da próxima (cartão, vão entre cartões e margem de rascunho; páginas seguintes sem cartão = continuação). Guardado
     com y relativo ao topo do cartão (somando as alturas das páginas do meio); x fica igual (mesma largura do caderno). */
  inkPack(note, tags) {
    const T = note.tec, cards = Object.values(T.q).filter((q) => q.top).sort((a, b) => a.top[0] - b.top[0] || a.top[1] - b.top[1]), byId = {}, loose = [];
    const pgOf = (idx) => note.pages.findIndex((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === idx);
    const cp = cards.map((q) => ({ q, pi: pgOf(q.top[0]) }));
    const take = (p, pi, e, fq) => { if (e.tqs != null || e.tqn != null || e.tqk != null || e.tqb != null || (this.isTag(e) && !(tags && e.tqg == null && e.tqs == null))) return; const b = elBBox(e); if (!b) return; const cy = b.y + b.h / 2;
      let own = fq ? { q: fq, pi } : null; if (!own) { for (const c of cp) { if (c.pi < 0) continue; if (c.pi < pi || (c.pi === pi && c.q.top[1] <= cy + 0.5)) own = c; else break; }
        if (!own) { loose.push(e); return; }
        if (own.q.gid) { const cur = T.q[this.gCur(T, String(own.q.gid))]; if (cur && cur.top && cur.top[0] === own.q.top[0]) own = { q: cur, pi: own.pi }; } } /* v1.79: na página do grupo, a escrita é do item que está na tela (não do último da lista) */
      let off = 0; for (let k = own.pi; k < pi; k++) off += note.pages[k].h;
      if (p.pdfH && p.xc && b.y >= p.pdfH + p.xc - 1) off -= p.xc; /* v1.84: rascunho embaixo do comentário aberto */
      const ne = transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: off - own.q.top[1] }); ne._ow = own.q.id; Object.defineProperty(ne, '_ab', { value: { pi: p.pdf ? p.pdf.index : null, dy: off - own.q.top[1] }, enumerable: false, configurable: true }); /* v1.69.2: onde estava (para o inkRemap) */
      if (!T.roll && own.q.gid) { const G = T.q[own.q.gid], sp = G && G.sp; if (sp && p.pdf && p.pdf.index === sp[0] && b.y >= sp[1] - 2) Object.defineProperty(ne, '_sr', { value: b.y - sp[1], enumerable: false, configurable: true }); } /* v1.84.1: estava no rascunho da página do grupo — no rolo vai para a mesma distância do rascunho novo */
      (byId[own.q.id] = byId[own.q.id] || []).push(ne); };
    note.pages.forEach((p, pi) => { for (const e of p.elements) take(p, pi, e); });
    for (const [n, els] of Object.entries(T.gink || {})) { const q = T.q[n], B = q && q.gid && T.gbx && T.gbx[q.gid], pi = B ? pgOf(B.box[0]) : -1; if (pi < 0) continue; for (const e of els) { toPts32(e); take(note.pages[pi], pi, e, q); } } /* v1.84: escrita guardada dos itens que não estão na tela */
    return { byId, loose };
  },
  /* v1.69.2: escrita de questões em grupo (antes ou depois) segue o TRECHO do PDF de origem em que estava (vis: [si, pg, u, v, left, y]),
     não o topo do cartão — o enunciado muda de lugar na página do grupo. Sem trecho (margem, cabeçalho, rascunho): anda junto com o
     traço mapeado mais perto da mesma questão/grupo; sem nenhum, fica na regra antiga (topo). Coloca direto em `pages`. */
  inkRemap(T, T2, byId, pages) {
    const sb = (Tx, si) => (Tx.srcs && Tx.srcs[si] ? Tx.srcs[si].blobId : String(si));
    const fwd = (pi, cy) => { for (const v of (T.vis || {})[pi] || []) { const h = v[3] - v[2]; if (cy >= v[5] - 1 && cy <= v[5] + h + 1) return { b: sb(T, v[0]), pg: v[1], sy: v[2] + (cy - v[5]) }; } return null; };
    const back = (s0) => { for (const [pi, L] of Object.entries(T2.vis || {})) for (const v of L) if (sb(T2, v[0]) === s0.b && v[1] === s0.pg && s0.sy >= v[2] - 0.5 && s0.sy <= v[3] + 0.5) return { pi: +pi, cy: v[5] + (s0.sy - v[2]) }; return null; };
    const oldQ = {}, newQ = {}; for (const q of Object.values(T.q || {})) oldQ[q.id] = q; for (const q of Object.values(T2.q || {})) newQ[q.id] = q;
    const gk = (id) => { const q = oldQ[id]; return q && (q.g || q.gid) ? 'g' + (q.g || q.gid) : 'q' + id; };
    const pageAt = (pi) => pages.find((p) => p.pdf && p.pdf.index === pi); let n = 0; const left = [];
    const done = new Map(); /* grupo antigo → [{pi, cy, tpi, dy}] */
    /* v1.79: a página do grupo é uma só para todos os itens — se o "dono" da escrita saiu (anulada/removida), ela fica com um irmão que continua */
    for (const id of Object.keys(byId)) { const o = oldQ[id]; if (newQ[id] || !o || !(o.g || o.gid) || !byId[id].length) continue; const g = o.g || o.gid, sib = Object.values(T.q).find((q) => (q.g || q.gid) === g && newQ[q.id]); if (sib) { (byId[sib.id] = byId[sib.id] || []).push(...byId[id]); byId[id] = []; } }
    /* v1.79: escrita no quadro do item ou no rascunho da página do grupo não tem "trecho" certo (o quadro mostra o item da vez) —
       vai junto com os botões Certo/Errado da questão no lugar novo (mesma distância), em vez de seguir o traço mais perto */
    const boxOf = (q) => { const g = q && (q.gid || q.g), B = g && T.gbx && T.gbx[g]; return B ? B.box : null; };
    const anchor = (o, nq, ab, cyA, e) => { if (!o.c || !nq.c) return false; const pi0 = pages.findIndex((p) => p.pdf && p.pdf.index === nq.c[0]); if (pi0 < 0) return false;
      let k = pi0, yy = nq.c[2] + (cyA - o.c[2]);
      if (T2.roll && e._sr != null && pages[pi0].pdfH) yy = pages[pi0].pdfH + e._sr + elBBox(e).h / 2; /* v1.84.1: escrita do rascunho antigo mantém a distância até o rascunho novo (no rolo ele começa depois da linha do "Rascunho") */
      while (!T2.roll && pages[k + 1] && yy > pages[k].h - 8) { yy -= pages[k].h; k++; } yy = Math.max(8, yy);
      pages[k].elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: yy - cyA - ab.dy })); n++; return true; };
    /* início do recorte (1ª faixa do PDF de origem) do cartão: o enunciado é o mesmo texto, então a distância até ele se mantém */
    const v0 = (Tx, pi, y0) => { let best = null; for (const v of (Tx.vis || {})[pi] || []) if (v[5] >= y0 - 0.5 && (!best || v[5] < best[5])) best = v; return best ? best[5] : null; };
    const stemAnchor = (o, nq, ab, cyA, e) => { const a0 = v0(T, ab.pi, o.top[1]), a1 = nq.top && v0(T2, nq.top[0], nq.top[1]), pg = nq.top && pageAt(nq.top[0]); if (a0 == null || a1 == null || !pg) return false;
      pg.elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: a1 + (cyA - a0) - cyA - ab.dy })); n++; return true; };
    for (const [id, els] of Object.entries(byId)) {
      const o = oldQ[id], nq = newQ[id]; if (!o || !nq || !((o.g || o.gid) || nq.gid)) continue;
      const keep2 = [];
      for (const e of els) { const ab = e._ab, b = ab && ab.pi != null && elBBox(e); if (!b) { keep2.push(e); continue; } const cyA0 = b.y + b.h / 2 - ab.dy, bx = boxOf(o);
        if (bx && ab.pi === bx[0] && cyA0 >= bx[2] - 2 && anchor(o, nq, ab, cyA0, e)) continue;
        if (!bx && o.c && ab.pi === o.c[0] && cyA0 >= o.c[2] - 2 && anchor(o, nq, ab, cyA0, e)) continue; /* abaixo dos botões (rascunho) de um cartão comum que entra num grupo */
        if (bx && ab.pi === bx[0] && cyA0 < bx[2] && !(() => { const s1 = fwd(ab.pi, cyA0); return s1 && back(s1); })() && stemAnchor(o, nq, ab, cyA0, e)) continue; /* enunciado que veio de outro trecho (o item de cima saiu) */
        const cyA = cyA0, s0 = fwd(ab.pi, cyA), t = s0 && back(s0), pg = t && pageAt(t.pi);
        if (pg) { pg.elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: t.cy - cyA - ab.dy })); (done.get(gk(id)) || done.set(gk(id), []).get(gk(id))).push({ pi: ab.pi, cy: cyA, tpi: t.pi, d: t.cy - cyA }); n++; }
        else left.push({ id, e, ab, cyA }); }
      byId[id] = keep2;
    }
    for (const x of left) { const M = done.get(gk(x.id)) || []; let best = null; for (const m of M) { const dd = (m.pi === x.ab.pi ? 0 : 1e5) + Math.abs(m.cy - x.cyA); if (!best || dd < best.dd) best = { ...m, dd }; }
      const pg = best && pageAt(best.tpi); if (pg) { pg.elements.push(transformEl(x.e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: best.d - x.ab.dy })); n++; } else byId[x.id].push(x.e); }
    return n;
  },
  /* põe a escrita guardada (y relativo) no cartão novo; se passar do fim da página, continua na(s) seguinte(s) */
  inkPlace(pages, T2, byId) {
    for (const q of Object.values(T2.q)) { const els = byId[q.id]; if (!els || !q.top) continue; let pi = q.top[0]; if (!pages[pi]) continue;
      if (T2.roll) { for (const e of els) pages[pi].elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: q.top[1] })); continue; } /* v1.84: tudo na folha da questão (o rascunho abre embaixo) */ /* v1.84: tudo na folha da questão (o rascunho abre embaixo) */
      for (const e of els) { let k = pi, y = q.top[1]; const b = elBBox(e); let cy = b ? b.y + b.h / 2 + y : y; while (pages[k + 1] && cy > pages[k].h) { cy -= pages[k].h; y -= pages[k].h; k++; } pages[k].elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: y })); } }
  },
  /* v1.31.1: y (unidades da página) dos topos das questões de uma página — linhas que separam a margem por questão */
  marginTops(note, page) { const n = note || (typeof Editor !== 'undefined' && Editor.note), T = n && n.tec; if (!T || !page.pdf || page.pdf.blobId !== T.blob) return null;
    if (!T._mt || T._mt.n !== Object.keys(T.q).length) { const m = {}; for (const q of Object.values(T.q)) if (q.top) (m[q.top[0]] = m[q.top[0]] || []).push(q.top[1] - 2); Object.defineProperty(T, '_mt', { value: { n: Object.keys(T.q).length, m }, configurable: true, writable: true }); }
    return T._mt.m[page.pdf.index] || null; },
  /* mantém a largura da margem de rascunho do caderno antigo nas páginas novas */
  keepScratch(oldPages, pages) { const P = oldPages.find((p) => p.pdf && p.pdfW && p.pdfW < p.w); if (!P) return; const k = P.w / P.pdfW; for (const p of pages) { if (!p.pdf) continue; p.pdfW = p.w; p.w = Math.round(p.w * k); } },
  /* escrita que veio de uma margem e ficou fora da página → liga/aumenta o rascunho ao lado (40/60/80/100%) para ela aparecer */
  fitScratch(pages) {
    let need = 0; for (const p of pages) { if (!p.pdf) continue; const w0 = p.pdfW || p.w; for (const e of p.elements) { const b = elBBox(e); if (b && b.x + b.w > w0) need = Math.max(need, (b.x + b.w + 12 - w0) / w0); } }
    if (!need) return; const k = [0.4, 0.6, 0.8, 1, 1.5].find((v) => v >= need) || 1.5;
    for (const p of pages) { if (!p.pdf) continue; const w0 = p.pdfW || p.w; if (p.pdfW && p.w >= Math.round(w0 * (1 + k))) continue; p.pdfW = w0; p.w = Math.round(w0 * (1 + k)); }
  },
  /* v1.32: caderno de questões da matéria — criado junto com a pasta-matéria (f.qNote), vazio até o 1º PDF */
  qbookOf(f) { return f && f.qNote && Store.heads[f.qNote] ? f.qNote : null; },
  async qbook(f) {
    const id = this.qbookOf(f); if (id) return id;
    const note = newNote({ title: `Questões — ${f.name}`, folderId: f.id, mode: 'pages', template: { ...Store.settings.template, type: 'blank' } });
    const pg = note.pages[0]; if (pg) pg.elements.push({ id: uid(), type: 'text', x: 60, y: 80, w: Math.max(300, (pg.w || 794) - 120), text: `Caderno de questões de ${f.name}.\n\nPara pôr questões: ⋯ (em cima, à direita) → "Adicionar questões (PDF)", ou o botão "Adicionar questões" dentro da pasta da matéria. Pode escolher vários PDFs do TEC de uma vez; a cada vez, as que você já respondeu saem e as novas entram embaralhadas.`, size: 18, color: '#475569', tqg: 1 });
    note.tec = { v: 3, built: 1, gab: {}, q: {}, ans: {}, d: {}, gb: null, vis: {}, srcs: [], blob: null };
    await Store.putNote(note); f.qNote = note.id; await Store.saveFolders(); if (typeof Drive !== 'undefined') Drive.schedule(); return note.id;
  },
  /* botão "Adicionar questões" (dentro da pasta-matéria / ⋯ da pasta) */
  async addToSubject(f) {
    try { const id = await this.qbook(f); if (typeof Library !== 'undefined' && Editor && !Editor.note) Library.render(); /* v1.37.1: o caderno aparece na pasta já agora */ const note = await Store.getNote(id); if (note) await this.addFlow(note); } catch (e) { logError(e, 'adicionar questões'); toast('Não deu para abrir o caderno de questões: ' + e.message, 5000); }
  },
  /* v1.33: janela antes de escolher os PDFs — mostra até onde você imprimiu da última vez e pergunta até onde vai o de agora */
  async askTopic(note) {
    const L = (note.tec && note.tec.topics) || [], last = L[L.length - 1], fd = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const inp = el('input', { type: 'text', placeholder: 'ex.: Pronomes demonstrativos (opcional)' });
    const body = el('div', { class: 'tec-topic' },
      last ? el('div', { class: 'tt-last' }, el('small', {}, 'Da última vez você parou em'), el('b', {}, last.txt), el('span', {}, `${fd(last.t)}${last.n != null ? ` · ${last.n} questões novas` : ''}`)) : el('p', { class: 'lbl-sm' }, 'Ainda não há tópico anotado neste caderno.'),
      L.length > 1 ? el('div', { class: 'tt-hist' }, el('small', {}, 'Antes:'), ...L.slice(-5, -1).reverse().map((x) => el('div', {}, `${fd(x.t)} · ${x.txt}`))) : null,
      el('div', { class: 'field' }, el('label', {}, 'Até qual tópico vai o PDF de agora?'), inp),
      el('p', { class: 'lbl-sm' }, 'Fica guardado neste caderno para você saber de onde continuar no TEC na próxima vez.'));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') body.closest('.modal').querySelector('.btn.primary').click(); });
    const r = await openModal({ title: `Adicionar questões — ${note.title.replace(/^Questões — /, '')}`, body, focus: true, buttons: [{ label: 'Cancelar' }, { label: 'Escolher PDFs', cls: 'primary', action: () => ({ txt: inp.value.trim() }) }] });
    return r && typeof r === 'object' ? r.txt : null;
  },
  /* v1.31: ⋯ → "Adicionar questões (PDF)": junta PDFs novos ao caderno montado (um caderno por matéria que vai crescendo).
     As já respondidas NESTA nota saem; as que faltam + as novas são embaralhadas (sem repetidas, por id); a escrita de cada
     questão que continua volta para o cartão dela (mesmo esquema do bankMount); os PDFs de origem viram T.srcs. */
  /* v1.35: remonta o caderno NA MESMA nota (usado por "Adicionar questões" e "Reorganizar"). Respondidas nesta nota: a escrita
     vai para note.tecOut e, se voltarem pelo filtro, voltam limpas (ans zerado); as não respondidas levam a escrita junto. */
  async remount(note, srcs, bopts, after) {
    const T = note.tec; this.reconcile(note);
    const done = new Set(Object.keys(T.ans).map((n) => T.q[n] && T.q[n].id).filter(Boolean)), oldIds = new Set(Object.values(T.q).map((q) => q.id));
    const { byId: ink, loose } = this.inkPack(note), out = { ...(note.tecOut || {}) };
    for (const id of done) if (ink[id]) { out[id] = ink[id]; delete ink[id]; } /* v1.31.1: a escrita das que saem vai junto com elas */
    const P = this.prog(this._H), R = await this.build(srcs, { sp: this.spOf(T), group: this.grpOf(T), ...bopts }, (m, f) => (this._H ? P.step(m, f) : toast(m, 60000))); /* v2.7.0: janela de quem chamou; v2.18.2: barra da tarefa inteira */
    if (!R || R.empty) return { empty: true };
    const novas = Object.values(R.tec.q).filter((q) => !oldIds.has(q.id)).length;
    const oldBlob = T.blob, file = new File([R.bytes], 'caderno.pdf', { type: 'application/pdf' }), pages = this.trimVar(await importPdfFile(file, P.pdf), R.tec);
    const T2 = { ...R.tec, blob: pages[0].pdf.blobId, topics: (T.topics || []).slice(), ord: bopts.order || T.ord }; if (after) after(T2, novas);
    try { this.inkRemap(T, T2, ink, pages); } catch (e) { logError(e, 'escrita do grupo'); }
    this.inkPlace(pages, T2, ink); this.rollPost(T2, pages); this.keepScratch(note.pages, pages); this.fitScratch(pages);
    if (loose.length && pages[0]) pages[0].elements.push(...loose);
    if (typeof NatPdf !== 'undefined' && NatPdf.on() && pages[0] && pages[0].pdf) { if (this._H) this._H.set({ phase: 'Preparando o PDF nativo' }); await NatPdf.push(pages[0].pdf.blobId); } /* v2.19: o caderno remontado já abre com o PDF nativo */
    const open = !!Editor.note && Editor.note.id === note.id; if (open) await Editor.close(); /* v2.28.0: ao sair do caderno ele é refeito fechado */
    note.pages = pages; note.tec = T2; note.tecOut = out; this.reg(note);
    await Store.putNote(note); if (oldBlob && !srcs.some((x) => x.blobId === oldBlob)) { try { await DB.del('blobs', oldBlob); } catch (_) {} if (typeof NatPdf !== 'undefined') NatPdf.drop(oldBlob); }
    if (open) { App._busy = false; await App.openNote(note.id); }
    return { R, novas, done };
  },
  /* v2.28.0 (pedido de 18/12: "quando saio de um caderno ele já se refaz com o que eu ainda não fiz"): ao fechar um caderno MONTADO
     do TEC (T.built) com questões respondidas, ele é remontado em segundo plano só com as não respondidas, na mesma ordem e com a
     escrita delas (a das respondidas vai para tecOut, como no Reorganizar). Tudo respondido: fica como está. Abrir a mesma nota
     enquanto refaz espera terminar (App.openNote olha Tec._bg). */
  leave(note) {
    const T = note && note.tec; if (!T || !T.built || this._mounting || this._bg) return; const ns = Object.keys(T.q);
    const left = ns.filter((n) => !T.ans[n]).sort((a, b) => +a - +b); if (left.length === ns.length || !left.length) return;
    let fin; this._bg = { id: note.id, p: new Promise((r) => (fin = r)) };
    setTimeout(async () => { try { await this.autoTrim(note, left); } catch (e) { logError(e, 'refazer caderno ao sair'); } finally { this._bg = null; fin(); } }, 250);
  },
  async autoTrim(note, left) {
    const T = note.tec, only = new Set(left.map((n) => T.q[n].id)), keep = {}; left.forEach((n, i) => { keep[T.q[n].id] = i + 1; }); const gone = Object.keys(T.q).length - left.length;
    const srcs = note.bank ? await this.bankSources() : T.srcs || [{ name: note.title, blobId: T.blob }];
    this._mounting = true; this._H = Progress.open('Refazendo o caderno', { unit: 'passos', phase: `${note.title}: tirando as ${gone} respondidas` });
    try { const r = await this.remount(note, srcs, { only, keep, skip: srcs.drop || (note.tecDrop && note.tecDrop.length ? new Set(note.tecDrop) : null), notes: note.bank ? this.noteMap() : null });
      if (r.empty) this._H.close(); else this._H.ok(`${note.title}: ${gone} respondidas saíram · ${r.R.n} para fazer`); if (typeof Library !== 'undefined' && !Editor.note) Library.render(); }
    catch (e) { logError(e, 'refazer caderno'); this._H.fail('Não deu para refazer o caderno: ' + e.message); }
    finally { this._mounting = false; this._H = null; }
  },
  /* v1.37: ordem do caderno (interruptor no ⋯): 'seq' = como o TEC imprimiu (PDFs na ordem em que entraram), 'mix' = embaralhado.
     Sem T.ord: caderno com questões = 'mix' (era assim até a v1.36), vazio = 'seq'. Vale para o "Adicionar questões" também. */
  ordOf(T) { return (T && T.ord) || 'mix'; },
  /* v2.18.2: barra da tarefa INTEIRA (antes cada etapa — ler página x de y, montar questão x de y — recomeçava do 0%): o build manda
     a fração geral (0–1); ela vai para 0–85% e a abertura do caderno montado (importPdfFile) para 85–100% */
  prog(H) { const set = (m, f) => { if (!H) return; const x = { phase: m, total: 0 }; if (f != null) x.frac = Math.max(H.d.frac || 0, f); H.set(x); };
    return { step: (m, f) => set(m, f != null ? f * 0.85 : null), pdf: (i, t) => set(`Abrindo o caderno: página ${i} de ${t}`, 0.85 + (0.15 * i) / Math.max(1, t)) }; },
  /* v2.10.0: tira do caderno as questões fora do foco, mantendo números, respostas e escrita das que ficam (como "remover questões",
     mas sem note.tecDrop: voltam no "Reorganizar → Todas") */
  async focusOut(note) {
    const T = note.tec; if (!T || !T.built || this._mounting) return; const ns = Object.keys(T.q).sort((a, b) => +a - +b), gone = ns.filter((n) => PFoco.of(T.q[n]).off);
    if (!gone.length || gone.length === ns.length) return toast(gone.length ? 'Todas as questões deste caderno estão fora do foco' : 'Nenhuma fora do foco', 2500);
    if (!(await confirmBox('Tirar as fora do foco', `${gone.length} de ${ns.length} questões saem deste caderno (antigas, de matéria que não cai ou de outro formato). As respostas e o que você escreveu nas que ficam continuam. Elas voltam em "Reorganizar → Todas".`, 'Tirar'))) return;
    const G = new Set(gone), order = ns.filter((n) => !G.has(n)), only = new Set(order.map((n) => T.q[n].id)), keep = {}; order.forEach((n, i) => { keep[T.q[n].id] = i + 1; });
    await this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { only, keep, msg: 'Tirando as fora do foco…', fail: 'Não deu para tirar: ', after: () => {}, done: (R) => `${gone.length} fora do foco saíram · ${R.n} no caderno` });
  },
  bankOrd() { return typeof PFoco !== 'undefined' && PFoco.on() ? 'prio' : 'mix'; }, /* v2.10.0: caderno de erros com as mais importantes primeiro */ /* v1.81: caderno novo já vem embaralhado */
  /* troca a ordem SEM perder nada: mesmas questões (only), respostas, dúvidas, marcas e escrita vão junto (números trocados) */
  async setOrder(note, ord) {
    const T = note && note.tec; if (!T || !T.built || this._mounting || this.ordOf(T) === ord) return;
    if (!Object.keys(T.q).length) { T.ord = ord; Editor.markChanged(); return; }
    return this._reorder(note, ord, false);
  },
  /* v1.38.2: cabeçalho "banca · órgão ano · cargo (área)". Ex.: "CEBRASPE (CESPE) - PCF/PF/Área 1/2018" → "CEBRASPE · PF 2018 · PCF (Área 1)".
     Antes só as 2 últimas partes ("Área 1/2018") — o órgão e o cargo sumiam. Áreas genéricas ("Sem Área", "Qualquer Área de Formação") saem. */
  /* v1.45.3: versão do cabeçalho (cadernos mais antigos são remontados uma vez, mesmos números) */
  HV: 7, /* v2.4.2: enunciado comum da aula cortado no 1º item da aula (refaz os cadernos uma vez) */ /* v1.84: rolo contínuo (todos os cadernos montados são refeitos uma vez); v1.89.5: cores do app (petróleo) — refeitos de novo uma vez */
  /* v1.45.3: questão da Polícia Federal (carreira do usuário) — destaque no cabeçalho */
  /* v1.45.4: devolve 'PF' | 'PRF' | '' (PRF também em destaque, a pedido) */
  /* v1.49: embaralhado com as questões em destaque (PF/PRF) espalhadas por igual: cada uma cai numa faixa do caderno (faixas de N/m),
     num ponto ao acaso dentro dela — nunca todas juntas no começo ou no fim */
  spreadHi(list) {
    const hi = [], lo = []; for (const x of list) (this.isPF(x.q && x.q.banca) ? hi : lo).push(x);
    const N = list.length, m = hi.length; if (!m || !lo.length) return list;
    const st = N / m, pos = hi.map((_, i) => Math.min(N - 1, Math.floor(i * st + Math.random() * st)));
    let h = 0, l = 0; for (let k = 0; k < N; k++) list[k] = h < m && (pos[h] <= k || l >= lo.length) ? hi[h++] : lo[l++];
    return list;
  },
  /* v1.68: enunciados iguais — mesmas linhas do começo (sem acento/maiúsculas), ≥ 40 letras em comum; v1.69.1: SÓ da mesma prova e cargo
     (examKey; antes provas diferentes com ≥ 2 linhas iguais também juntavam). Cada uma
     com pelo menos 1 linha própria (o item). Devolve Map item → grupo {m: [itens], p: nº de linhas em comum}; só grupos com 2+ */
  /* v1.69.1: só junta itens da MESMA prova e do MESMO cargo — a banca do TEC ("CEBRASPE (CESPE) - Cargo/Órgão/Área/Ano") inteira, sem espaços extras/maiúsculas */
  examKey(q) { return String((q && q.banca) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim() || null; },
  stemGroups(list) {
    const nz = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    /* v1.82: aulas do Estratégia também — só Certo/Errado (o quadro do grupo não tem A–E) e com a posição de cada linha (lp) */
    const ceOk = (q) => !q.est || (q.md === 'ce' && !q.alts && Array.isArray(q.lp) && q.lp.length === (q.ln || []).length);
    const L = new Map(); for (const it of list) { if (!ceOk(it.q)) continue; const ln = (it.q.ln || []).map((l) => nz(it.q.est ? l : l[3])); if (ln.length >= 2) L.set(it, ln); }
    const pre = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; }, chars = (a, p) => a.slice(0, p).reduce((s, t) => s + t.length, 0);
    const by = new Map(); for (const [it, ln] of L) { const k = ln[0]; (by.get(k) || by.set(k, []).get(k)).push(it); }
    const out = new Map();
    for (const its of by.values()) {
      if (its.length < 2) continue; const G = [];
      for (const it of its) { const a = L.get(it); let hit = null;
        for (const g of G) { const p = pre(L.get(g.m[0]), a); if (!g.m[0].q.est === !it.q.est && this.examKey(g.m[0].q) === this.examKey(it.q) && p < a.length && p < L.get(g.m[0]).length && p >= 2 && chars(a, p) >= 40) { hit = g; g.p = Math.min(g.p, p); break; } }
        if (hit) hit.m.push(it); else G.push({ m: [it], p: Infinity }); }
      for (const g of G) if (g.m.length > 1) for (const it of g.m) out.set(it, g);
    }
    /* v1.82: aula do Estratégia — "Texto para as próximas questões" / "julgue os itens a seguir": o mesmo texto (q.pre) da mesma
       aula e da mesma prova vira um grupo; o enunciado é o texto até o 1º número, cada item começa no número dele */
    const P = new Map(); for (const it of list) { const q = it.q; if (!q.est || !q.pre || out.has(it) || !ceOk(q)) continue; const k = it.si + '|' + q.pre.join(',') + '|' + this.examKey(q); (P.get(k) || P.set(k, []).get(k)).push(it); }
    for (const m of P.values()) { let z = null, nSrc = 0; const lt = (v) => !z || v[0] < z[0] || (v[0] === z[0] && v[1] < z[1]);
      for (const it of m) { const v = [it.q.nr[0], it.q.nr[2]]; if (lt(v)) z = v; }
      /* v2.4.2: o enunciado comum vai só até o 1º item DA AULA (não do caderno) — antes, sem o 1º item no caderno, o texto dele entrava no enunciado.
         Também com um item só (os outros não estão no caderno): o enunciado comum sai separado do item. */
      { const q0 = m[0].q, R0 = m[0].R, pk = q0.pre.join(','), ek = this.examKey(q0); if (R0 && R0.q) for (const q2 of Object.values(R0.q)) if (q2.pre && q2.nr && q2.pre.join(',') === pk && this.examKey(q2) === ek) { nSrc++; const v = [q2.nr[0], q2.nr[2]]; if (lt(v)) z = v; } }
      if (m.length < 2 && nSrc < 2) continue;
      const p0 = m[0].q.pre; if (z[0] < p0[0] || (z[0] === p0[0] && z[1] - p0[1] < 12)) continue; /* sem texto entre o começo e o 1º número */
      const g = { m, pre: 1, p: 0, z }; for (const it of m) out.set(it, g); }
    return out;
  },
  /* junta os do mesmo grupo no lugar do primeiro (embaralhado: o grupo cai num ponto ao acaso; em ordem: onde estava o 1º) */
  groupOrder(list, SG) {
    const res = [], seen = new Set(), mem = new Map(); for (const it of list) { const g = SG.get(it); if (g) (mem.get(g) || mem.set(g, []).get(g)).push(it); }
    for (const it of list) { if (seen.has(it)) continue; const g = SG.get(it); for (const x of g ? mem.get(g) : [it]) { res.push(x); seen.add(x); } }
    for (const [g, m] of mem) g.m = m; return res;
  },
  /* um rascunho só por grupo, depois do último item: maior (médio se o caderno não tem rascunho) e crescendo com o nº de itens */
  groupSpace(spPt, m) { return Math.round(Math.max(spPt, this.SPACE.m) * (1 + 0.5 * (m - 1))); },
  grpOf(T) { return T && T.grp != null ? !!T.grp : !Object.keys((T && T.q) || {}).length; },
  async setGroup(note, on) {
    const T = note && note.tec; if (!T || !T.built || this._mounting || this.grpOf(T) === on) return;
    if (!Object.keys(T.q).length) { T.grp = on; Editor.markChanged(); return; }
    if (!on && note.pages.some((p) => p.elements.some((e) => !this.isTag(e))) && !(await confirmBox('Separar os enunciados', 'Sem os grupos, o rascunho grande some: o que você escreveu nele pode ficar por cima da questão seguinte. Continuar?', 'Separar'))) return;
    return this._reorder(note, this.ordOf(T), false, null, false, { group: on, msg: on ? 'Juntando os enunciados iguais…' : 'Separando os enunciados…', done: (R) => (on ? (R.groups ? `${R.groups} ${R.groups === 1 ? 'grupo' : 'grupos'} de enunciados iguais` : 'Nenhum enunciado repetido neste caderno') : 'Enunciados separados') });
  },
  isPF(s) { s = String(s || ''); const i = s.indexOf(' - '), segs = (i > 0 ? s.slice(i + 3) : s).split('/').map((x) => x.trim());
    if (segs.some((x) => /^(PRF|DPRF|Pol[ií]cia Rodovi[aá]ria Federal.*)$/i.test(x)) || /pol[ií]cia rodovi[aá]ria federal|\(PRF\)|\bDPRF\b/i.test(s)) return 'PRF';
    if (segs.some((x) => /^(PF|DPF|DPF\s.*|Pol[ií]cia Federal.*)$/i.test(x)) || /pol[ií]cia federal|\(PF\)|\bDPF\b/i.test(s)) return 'PF'; return ''; },
  bancaShort(s) {
    s = String(s || '').trim(); const i = s.indexOf(' - '), org0 = (i > 0 ? s.slice(0, i) : s).replace(/\s*\([^)]*\)/g, '').trim();
    const segs = (i > 0 ? s.slice(i + 3) : '').split('/').map((x) => x.replace(/["“”]/g, '').trim()).filter(Boolean); if (!segs.length) return org0;
    const year = /^\d{4}$/.test(segs[segs.length - 1]) ? segs.pop() : '', cargo = (segs.shift() || '').replace(/\s*\([^)]*\)\s*$/, '').trim(), org = segs.shift() || '';
    const area = segs.filter((a) => !/^(sem área|sem especialidade|qualquer área de formação|qualquer área)$/i.test(a)).join(' / ');
    return [org0, [org, year].filter(Boolean).join(' '), cargo + (area ? ` (${area})` : '')].filter(Boolean).join(' · ');
  },
  /* cadernos montados antes da v1.38.2: refaz o PDF uma vez com o cabeçalho novo, mesmos números, respostas e escrita */
  /* v1.69.2: cadernos agrupados na v1.68 (cartões) viram páginas de grupo */
  EV: 7, /* v2.10.2: largura do cartão pela maior origem (TEC misturado com aula cortava o fim das linhas; remonta uma vez) */ /* v2.9.1: caso "julgue o próximo item" com vão maior passa para a questão seguinte (remonta os cadernos com aula) */ /* v1.82: enunciados iguais das aulas agrupados, comando antes do número e sem vão na troca de página */ /* v1.81.2: de novo (aula com alternativas "C) Certo / E) Errado" virava A–E sem gabarito); */ /* v1.80.2: cadernos com aula do Estratégia refeitos uma vez (rodapé/corujinha e fim das linhas cortados); v1.81.1: de novo (questão de banca com minúsculas grudada na anterior) */
  needsRebuild(T) { return !!(T && T.built && ((T.hv || 1) < this.HV || ((T.ev || 1) < this.EV && (T.srcs || []).some((x) => x.kind === 'estr') && Object.keys(T.q || {}).length) || (T.grp && (!T.gbx || T.gv !== 2) && Object.keys(T.q || {}).length))); },
  async rebuild(note) {
    const T = note && note.tec; if (!T || this._mounting || !this.needsRebuild(T)) return;
    if (!Object.keys(T.q).length) { T.hv = this.HV; T.sp = this.spOf(T); Editor.markChanged(); return; }
    return this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { post: (n) => this.fixCe(n), regroup: true });
  },
  /* v1.81.2: questão da aula que virou Certo/Errado — a resposta dada como "C"/"E" (antes "sem gabarito") ganha a correção e entra no relatório; letra sem sentido sai */
  fixCe(note) {
    const T = note.tec; if (!T || !T.ans) return; let ch = 0;
    for (const [num, A] of Object.entries(T.ans)) {
      const q = T.q[num]; if (!q || !q.est || q.md !== 'ce' || A.ok != null) continue;
      if (!/^[CE]$/.test(A.a)) { delete T.ans[num]; ch++; continue; }
      const g = T.gab[num]; if (g !== 'C' && g !== 'E') continue;
      A.ok = A.a === g; ch++;
      if (typeof StudyTimer !== 'undefined' && StudyTimer.log) { const Lg = StudyTimer.log, QA = Lg.qa || (Lg.qa = []), x = [A.t || Date.now(), A.ok ? 1 : 0, note.id, this.subjFor(note), q.ass || q.mat || null, A.d ? 1 : 0, 'tec', num, q.id]; QA.push(x); this._seen = null;
        Object.defineProperty(A, '_x', { value: x, configurable: true }); if (!A.ok || A.d) Object.defineProperty(A, '_er', { value: this.addErr(note, num, x), configurable: true }); }
    }
    if (ch && typeof StudyTimer !== 'undefined' && StudyTimer.log) StudyTimer.saveLog();
  },
  async _reorder(note, ord, keepNums, sp, dropSide, opt = {}) {
    const T = note.tec; let H = null;
    this._mounting = true;
    try {
      this.reconcile(note);
      const idOf = {}; for (const [n, q] of Object.entries(T.q)) idOf[n] = q.id;
      const { byId: ink, loose } = this.inkPack(note, true), srcs = opt.srcs || T.srcs || [{ name: note.title, blobId: T.blob }];
      const keep = opt.keep ? opt.keep : keepNums ? Object.fromEntries(Object.entries(idOf).map(([n, id]) => [id, +n])) : null;
      H = Progress.open((opt.msg || (keepNums ? (sp && sp !== T.sp && T.sp ? 'Mudando o rascunho embaixo…' : 'Atualizando o caderno…') : ord === 'seq' ? 'Pondo as questões em ordem…' : 'Embaralhando as questões…')).replace(/…$/, ''), { unit: 'passos' }); /* v2.7.0 */
      const HP = this.prog(H), R = await this.build(srcs, { regroup: !!opt.regroup, order: ord, only: opt.only || new Set(Object.values(idOf)), keep, sp: sp || this.spOf(T), group: opt.group != null ? opt.group : this.grpOf(T), notes: note.bank ? this.noteMap() : null }, HP.step);
      if (!R || R.empty) { H.close(); if (opt.after) toast('Não sobraria nenhuma questão no caderno', 4000); return; }
      const numOf = {}; for (const [n, q] of Object.entries(R.tec.q)) numOf[q.id] = n;
      const map = (k) => (idOf[k] != null && numOf[idOf[k]] != null ? numOf[idOf[k]] : null), remap = (o) => { const r = {}; for (const [k, v] of Object.entries(o || {})) { const n = map(k); if (n != null) r[n] = v; } return r; };
      for (const els of Object.values(ink)) for (const e of els) for (const k of this.TAGS) if (k !== 'tqg' && e[k] != null) { const n = map(String(e[k])); if (n != null) e[k] = typeof e[k] === 'number' ? +n : n; }
      const oldBlob = T.blob, pages = this.trimVar(await importPdfFile(new File([R.bytes], 'caderno.pdf', { type: 'application/pdf' }), HP.pdf), R.tec);
      const T2 = { ...R.tec, blob: pages[0].pdf.blobId, topics: (T.topics || []).slice(), ord, ans: remap(T.ans), d: remap(T.d), rep: remap(T.rep), shown: remap(T.shown), gq: remap(T.gq), gw: remap(T.gw) }; { const oc = Object.values(T.gcur || {}).map((v) => map(String(v))).filter((v) => v != null).map(String), gc = {}; for (const [g, B] of Object.entries(T2.gbx || {})) { const c = B.items.find((n) => oc.includes(n)); if (c) gc[g] = c; } T2.gcur = gc; } if (opt.after) opt.after(T2);
      const side = note.pages.some((p) => p.pdfW && p.elements.some((e) => { if (this.isTag(e)) return false; const b = elBBox(e); return b && b.x + b.w > p.pdfW + 2; }));
      try { this.inkRemap(T, T2, ink, pages); } catch (e) { logError(e, 'escrita do grupo'); }
      this.inkPlace(pages, T2, ink); this.rollPost(T2, pages); if (!dropSide || side) this.keepScratch(note.pages, pages); this.noteEls(T2, pages);
      if (loose.length && pages[0]) pages[0].elements.push(...loose);
      if (typeof NatPdf !== 'undefined' && NatPdf.on() && pages[0] && pages[0].pdf) { H.set({ phase: 'Preparando o PDF nativo' }); await NatPdf.push(pages[0].pdf.blobId); } /* v2.19 */ await Editor.close();
      note.pages = pages; note.tec = T2; this.reg(note); if (opt.post) { try { opt.post(note); } catch (e) { logError(e, 'respostas'); } } try { this.redrawMarks(note, true); } catch (e) { logError(e, 'marcas'); }
      await Store.putNote(note); if (oldBlob && !srcs.some((x) => x.blobId === oldBlob)) { try { await DB.del('blobs', oldBlob); } catch (_) {} if (typeof NatPdf !== 'undefined') NatPdf.drop(oldBlob); }
      App._busy = false; await App.openNote(note.id);
      H.ok(opt.done ? opt.done(R) : keepNums ? '' : ord === 'seq' ? 'Questões em ordem' : 'Questões embaralhadas');
    } catch (e) { logError(e, 'ordem do caderno'); if (keepNums) { T.hv = this.HV; T.ev = this.EV; T.sp = T.sp || 'none'; Editor.markChanged(); if (H) H.close(); } else if (H) H.fail((opt.fail || 'Não deu para mudar a ordem: ') + e.message); else toast((opt.fail || 'Não deu para mudar a ordem: ') + e.message, 6000); }
    finally { this._mounting = false; }
  },
  /* v1.58: de qual PDF de origem (índice em T.srcs) veio cada questão — pelo 1º pedaço do cartão em T.vis ([si, pg, u, v, left, y]) */
  srcOfQ(T) {
    const out = {}; for (const [n, q] of Object.entries(T.q || {})) { const p = q.top && q.top[0], yt = q.top ? q.top[1] - 0.5 : 0, V = (T.vis || {})[p] || [];
      let best = null; for (const v of V) if (v[5] >= yt && (!best || v[5] < best[5])) best = v; out[n] = best ? best[0] : null; }
    return out;
  },
  /* o blob ainda é usado por outra nota (fonte de outro caderno, PDF reconhecido ou página)? */
  async blobUsed(blobId, exceptId) {
    for (const id of Object.keys(Store.heads)) { if (id === exceptId) continue; let n; try { n = await DB.get('notes', id); } catch (_) { n = null; } const T = n && n.tec; if (!n) continue;
      if (T && (T.blob === blobId || (T.srcs || []).some((x) => x.blobId === blobId))) return true; if (JSON.stringify(n).includes(blobId)) return true; }
    return false;
  },
  /* v1.58: ⋯ → "Remover PDF adicionado…": tira do caderno as questões de um PDF de origem (o último adicionado vem marcado).
     Respostas e escrita das outras questões ficam; o histórico (log.qa) não muda; a anotação "parou em" daquela adição sai. */
  async removePdfFlow(note) {
    const T = note && note.tec; if (!T || !T.built || note.bank || this._mounting) return;
    const srcs = T.srcs || []; if (!srcs.length) return toast('Este caderno ainda não tem PDFs', 2500);
    if (srcs.length === 1) return toast('Este caderno só tem um PDF — para tirar tudo, exclua a nota', 3500);
    this.reconcile(note); const si = this.srcOfQ(T), cnt = srcs.map(() => 0), ans = srcs.map(() => 0);
    for (const [n, i] of Object.entries(si)) if (i != null && cnt[i] != null) { cnt[i]++; if (T.ans[n]) ans[i]++; }
    const lastAt = Math.max(0, ...srcs.map((x) => x.at || 0)), sel = new Set(srcs.map((x, i) => (lastAt ? x.at === lastAt : i === srcs.length - 1) ? i : -1).filter((i) => i >= 0));
    const fd = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), L = T.topics || [], lastT = L[L.length - 1];
    const list = el('div', { class: 'rp-list' }), info = el('p', { class: 'lbl-sm' }), topCb = el('input', { type: 'checkbox', checked: true }), topRow = el('label', { class: 'check' }, topCb, ` Apagar também a anotação "parou em: ${lastT ? lastT.txt : ''}"`);
    let ok = null;
    const paint = () => { list.innerHTML = '';
      srcs.forEach((x, i) => { const cb = el('input', { type: 'checkbox', checked: sel.has(i), onchange: () => { cb.checked ? sel.add(i) : sel.delete(i); paint(); } });
        list.append(el('label', { class: 'check rm-src' }, cb, el('span', {}, el('b', {}, x.name), el('small', {}, `${cnt[i]} questões neste caderno${ans[i] ? ` · ${ans[i]} respondidas` : ''}${x.at ? ` · adicionado em ${fd(x.at)}` : ''}${i === srcs.length - 1 ? ' · o último' : ''}`)))); });
      const n = [...sel].reduce((a, i) => a + cnt[i], 0), a = [...sel].reduce((s2, i) => s2 + ans[i], 0), all = sel.size === srcs.length;
      info.textContent = all ? 'Deixe pelo menos um PDF (para tirar tudo, exclua a nota).' : !sel.size ? 'Marque o PDF que vai sair.' : `Saem ${n} questões${a ? ` (${a} já respondidas aqui — o histórico e o caderno de erros continuam)` : ''}. As outras ficam com as respostas e o que você escreveu.`;
      topRow.style.display = lastT && sel.has(srcs.length - 1) && !lastAt ? '' : 'none';
      if (ok) ok.disabled = all || !sel.size; };
    const body = el('div', { class: 'rm-pop' }, el('p', { class: 'lbl-sm' }, 'Quais PDFs saem deste caderno?'), list, info, topRow); paint();
    setTimeout(() => { const m = body.closest('.modal'); ok = m && m.querySelector('.btn.primary'); paint(); }, 0);
    const r = await openModal({ title: 'Remover PDF do caderno', body, buttons: [{ label: 'Cancelar' }, { label: 'Remover', cls: 'primary', action: () => (sel.size && sel.size < srcs.length ? 'ok' : false) }] });
    if (r !== 'ok') return;
    const rm = new Set(sel), keepSrcs = srcs.filter((_, i) => !rm.has(i)), gone = srcs.filter((_, i) => rm.has(i)), goneAt = new Set(gone.map((x) => x.at).filter(Boolean));
    const order = Object.keys(T.q).sort((a, b) => +a - +b).filter((n) => !rm.has(si[n])), only = new Set(order.map((n) => T.q[n].id)), keep = {}; order.forEach((n, i) => { keep[T.q[n].id] = i + 1; });
    const dropTop = !lastAt && topCb.checked && rm.has(srcs.length - 1);
    await this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { srcs: keepSrcs, only, keep, msg: 'Tirando as questões do PDF…', fail: 'Não deu para remover: ',
      after: (T2) => { T2.topics = (T.topics || []).filter((x) => !goneAt.has(x.t)); if (dropTop) T2.topics.pop(); }, done: (R) => `🗑 ${gone.length > 1 ? gone.length + ' PDFs removidos' : 'PDF removido'} · ${R.n} questões no caderno` });
    if (note.tec && note.tec.srcs && note.tec.srcs.length === keepSrcs.length) for (const x of gone) { try { if (!(await this.blobUsed(x.blobId, note.id))) await DB.del('blobs', x.blobId); } catch (_) {} }
  },
  /* v1.67: ⋯ → "Remover questões por assunto…": lista matéria · assunto do caderno com a contagem; os marcados saem (ids em
     note.tecDrop — não voltam no "Adicionar questões", no "Reorganizar" nem no caderno de erros), números refeitos em sequência.
     O histórico (log.qa/errs) só é limpo se a caixa for marcada. */
  async removeAssFlow(note) {
    const T = note && note.tec; if (!T || !T.built || note.bank || this._mounting) return;
    this.reconcile(note); const G = new Map();
    for (const [n, q] of Object.entries(T.q || {})) { const mat = (q.mat || '').trim() || 'Sem matéria', ass = (q.ass || '').trim() || 'Sem assunto', k = mat + '\u0001' + ass;
      if (!G.has(k)) G.set(k, { mat, ass, ns: [], ans: 0 }); const g = G.get(k); g.ns.push(n); if (T.ans[n]) g.ans++; }
    const total = Object.keys(T.q || {}).length; if (!total) return toast('Este caderno ainda não tem questões', 2500);
    if (G.size < 2) return toast('Todas as questões deste caderno são do mesmo assunto — para tirar tudo, exclua a nota', 3500);
    const groups = [...G.values()].sort((a, b) => a.mat.localeCompare(b.mat, 'pt') || a.ass.localeCompare(b.ass, 'pt')), sel = new Set();
    const list = el('div', { class: 'rp-list' }), info = el('p', { class: 'lbl-sm' }), hCb = el('input', { type: 'checkbox' }), hRow = el('label', { class: 'check' }, hCb, ' Tirar também as respostas delas das estatísticas e do caderno de erros');
    let ok = null;
    const paint = () => { list.innerHTML = ''; let lastMat = null;
      for (const g of groups) { if (g.mat !== lastMat) { lastMat = g.mat; list.append(el('div', { class: 'rm-mat' }, g.mat)); }
        const cb = el('input', { type: 'checkbox', checked: sel.has(g), onchange: () => { cb.checked ? sel.add(g) : sel.delete(g); paint(); } });
        list.append(el('label', { class: 'check rm-src' }, cb, el('span', {}, el('b', { class: 'rm-wrap' }, g.ass), el('small', {}, `${g.ns.length} ${g.ns.length === 1 ? 'questão' : 'questões'}${g.ans ? ` · ${g.ans} respondida${g.ans > 1 ? 's' : ''}` : ''} · nº ${g.ns.slice(0, 6).join(', ')}${g.ns.length > 6 ? '…' : ''}`)))); }
      const n = [...sel].reduce((a, g) => a + g.ns.length, 0), a = [...sel].reduce((s2, g) => s2 + g.ans, 0), all = n >= total;
      info.textContent = all ? 'Deixe pelo menos uma questão (para tirar tudo, exclua a nota).' : !sel.size ? 'Marque os assuntos que vão sair.' : `Saem ${n} questões; ficam ${total - n}, renumeradas, com as respostas e o que você escreveu.`;
      hRow.style.display = a && !all ? '' : 'none'; if (ok) ok.disabled = all || !sel.size; };
    const body = el('div', { class: 'rm-pop' }, el('p', { class: 'lbl-sm' }, 'Marque os assuntos que não são deste caderno. Eles saem e não voltam ao adicionar PDFs.'), list, info, hRow); paint();
    setTimeout(() => { const m = body.closest('.modal'); ok = m && m.querySelector('.btn.primary'); paint(); }, 0);
    const r = await openModal({ title: 'Remover questões por assunto', body, buttons: [{ label: 'Cancelar' }, { label: 'Remover', cls: 'primary', action: () => { const n = [...sel].reduce((a, g) => a + g.ns.length, 0); return n && n < total ? 'ok' : false; } }] });
    if (r !== 'ok') return;
    const gone = new Set(); for (const g of sel) for (const n of g.ns) gone.add(T.q[n].id);
    const order = Object.keys(T.q).sort((a, b) => +a - +b).filter((n) => !gone.has(T.q[n].id)), only = new Set(order.map((n) => T.q[n].id)), keep = {}; order.forEach((n, i) => { keep[T.q[n].id] = i + 1; });
    note.tecDrop = [...new Set([...(note.tecDrop || []), ...gone])]; const hist = hCb.checked;
    await this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { only, keep, msg: 'Tirando as questões…', fail: 'Não deu para remover: ', after: () => {}, done: (R) => `🗑 ${gone.size} questões removidas · ${R.n} no caderno` });
    if (hist && typeof StudyTimer !== 'undefined' && StudyTimer.log) { const left = new Set(Object.values((note.tec && note.tec.q) || {}).map((x) => x.id)), out = new Set([...gone].filter((id) => !left.has(id))), L = StudyTimer.log;
      if (out.size) { if (L.qa) L.qa = L.qa.filter((x) => !(x[6] === 'tec' && out.has(x[8]))); if (L.errs) L.errs = L.errs.filter((x) => !(x.tec && out.has(x.tec.id)));
        this._seen = null; StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); } }
  },
  /* v1.58.1: remover uma questão anulada — botão na telinha da dúvida (tocar no número). O id vai para note.tecDrop: não volta no
     "Adicionar questões", no "Reorganizar" nem no caderno de erros; respostas/erros dela saem do histórico; os números são refeitos */
  async dropQ(note, num) {
    const T = note && note.tec, q = T && T.q[num]; if (!q || !T.built || this._mounting) return;
    if (Object.keys(T.q).length < 2) return toast('É a única questão do caderno — para tirar, exclua a nota', 3500);
    if (!(await confirmBox(`Remover a questão ${num}?`, 'Ela sai deste caderno e não volta quando você adicionar PDFs, reorganizar ou atualizar o caderno de erros. Se você já respondeu, a resposta sai das estatísticas e do caderno de erros. As outras questões são renumeradas.', 'Remover'))) return;
    const id = q.id, order = Object.keys(T.q).sort((a, b) => +a - +b).filter((n) => T.q[n].id !== id), only = new Set(order.map((n) => T.q[n].id)), keep = {}; order.forEach((n, i) => { keep[T.q[n].id] = i + 1; });
    note.tecDrop = [...new Set([...(note.tecDrop || []), id])];
    await this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { only, keep, msg: 'Tirando a questão…', fail: 'Não deu para remover: ', after: () => {}, done: (R) => `🗑 Questão removida · ${R.n} no caderno` });
    /* depois da remontagem (o reconcile do _reorder devolveria a resposta a partir da marca): tira do histórico */
    if (!Object.values((note.tec && note.tec.q) || {}).some((x) => x.id === id) && typeof StudyTimer !== 'undefined' && StudyTimer.log) { const L = StudyTimer.log;
      if (L.qa) L.qa = L.qa.filter((x) => !(x[6] === 'tec' && x[8] === id)); if (L.errs) L.errs = L.errs.filter((x) => !(x.tec && x.tec.id === id));
      this._seen = null; StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); }
  },
  async addFlow(note) {
    const T = note && note.tec; if (!T || !T.built || this._mounting) return;
    const topic = await this.askTopic(note); if (topic == null) return; /* v1.33: até onde vai este PDF (fica guardado) */
    const files = await pickPdf(true); if (!files || !files.length) return;
    this._mounting = true;
    try {
      this._H = Progress.open('Adicionando questões', { unit: 'passos', phase: 'Lendo os PDFs' }); const add = [], at = Date.now(); /* v2.7.0 */
      for (const f of files) add.push({ name: f.name.replace(/\.pdf$/i, ''), at, blobId: await Store.putBlob(new Blob([await f.arrayBuffer()], { type: 'application/pdf' })) });
      const done = new Set([...Object.keys(T.ans).map((n) => T.q[n] && T.q[n].id).filter(Boolean), ...(note.tecDrop || [])]);
      const r = await this.remount(note, [...(T.srcs || [{ name: note.title, blobId: T.blob }]), ...add], { skip: done, order: this.ordOf(T) }, (T2, novas) => { if (topic) T2.topics = [...T2.topics, { t: at, txt: topic, n: novas }].slice(-30); });
      if (r.empty) { this._H.close(); toast('Nenhuma questão para o caderno: as dos PDFs novos já estão nele ou já foram respondidas', 4000); return; }
      this._H.ok(`➕ ${r.novas} questões novas · ${r.R.n} no caderno${this.ordOf(T) === 'seq' ? ', em ordem' : ', embaralhadas'}${r.done.size ? ` (as ${r.done.size} já respondidas saíram)` : ''}`);
    } catch (e) { logError(e, 'adicionar questões'); if (this._H) this._H.fail('Não deu para adicionar: ' + e.message); else toast('Não deu para adicionar: ' + e.message, 6000); }
    finally { this._mounting = false; this._H = null; }
  },
  /* vai até a questão (abre a nota se precisar) e pisca o retângulo */
  async goTo(noteId, q, blob) {
    const r = q && (q.nr || q.c); if (!r) return;
    if (!Editor.note || Editor.note.id !== noteId) { closePop(); await App.openNote(noteId); }
    const note = Editor.note; if (!note || note.id !== noteId) return;
    if (q.gid && note.tec) { const num = Object.keys(note.tec.q).find((k) => note.tec.q[k].id === q.id); if (num) this.gSwitch(note, String(q.gid), num); } /* v1.69.2 */
    const pi = note.pages.findIndex((p) => p.pdf && p.pdf.blobId === blob && p.pdf.index === r[0]); if (pi < 0) return;
    const p = note.pages[pi], pw = p.pdfW || p.w, b = q.e && q.e[0] === r[0] ? q.e : r, y1 = r[2] - 48, y2 = b[2] + b[4] + 6;
    Editor.flashRects(pi, [{ x: r[1] - 10, y: y1, w: pw - 2 * (r[1] - 10), h: y2 - y1 }], true);
  },
  /* v1.21: margem de rascunho à direita das páginas do PDF (menu ⋯) — page.pdfW guarda a largura original */
  scratchPop(anchor) {
    const note = Editor.note; if (!note) return; const P = note.pages.filter((p) => p.pdf); if (!P.length) return;
    const cur = P[0].pdfW && P[0].pdfW < P[0].w ? Math.round(((P[0].w - P[0].pdfW) / P[0].pdfW) * 100) : 0;
    const set = (k) => {
      closePop(); const lost = k ? 0 : P.reduce((s, p) => s + (p.pdfW ? p.elements.filter((e) => { const b = elBBox(e); return b && b.x > p.pdfW; }).length : 0), 0);
      const go = () => { for (const p of P) { const w0 = p.pdfW || p.w; if (k) { p.pdfW = w0; p.w = Math.round(w0 * (1 + k / 100)); } else { p.w = w0; delete p.pdfW; } } Editor.computeLayout(); Editor.clampCam(); };
      if (lost) confirmBox('Tirar o rascunho', `${lost} ${lost === 1 ? 'item escrito' : 'itens escritos'} na margem vão ficar escondidos (voltam se você ligar o rascunho de novo). Continuar?`, 'Tirar').then((y) => { if (y) { go(); Editor.markChanged(); Editor.requestRender(); } });
      else { go(); Editor.markChanged(); Editor.requestRender(); toast(k ? `Rascunho ao lado: ${k}% da largura da página` : 'Rascunho tirado', 1600); }
    };
    const box = el('div', { class: 'nmenu tec-scr' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, 'Rascunho ao lado'), el('small', {}, 'faixa em branco à direita de cada página do PDF, com a grade da nota'))),
      el('div', { class: 'pl-chips' }, ...[[0, 'Sem'], [40, '40%'], [60, '60%'], [80, '80%'], [100, '100%']].map(([k, l]) => el('button', { class: 'tm-chip' + (k === cur ? ' on' : ''), onclick: () => set(k) }, l))));
    openPop(anchor, box);
  },
  /* ===== v1.84: rolo contínuo — cada questão é uma folha da altura do cartão (page.pdfH), coladas umas nas outras (pageGap 0).
     Embaixo do PDF a folha cresce: page.xc = altura do comentário do professor (imagens tqk), page.xs = altura do rascunho.
     Pílulas do app (tqs, não selecionáveis): "✏️ Rascunho ▾/▴" na linha do Certo/Errado, "＋ espaço" no pé do rascunho e,
     no caderno de erros, "🕘 Anterior" (rascunho guardado quando errou/ficou com dúvida). No grupo, a escrita do quadro do item
     e do rascunho é de cada item (T.gink/T.gxs; T.gon = item cuja escrita está na folha). */
  SPH: { none: 420, s: 300, m: 420, l: 620 },
  spH(T) { return this.SPH[this.spOf(T)] || 420; },
  /* v1.84.1: cadernos que viraram rolo na v1.84.0 — a escrita do rascunho da página do grupo subiu ~1 linha (ficou presa à linha do
     Certo/Errado, e no rolo o rascunho começa 22 pt mais abaixo). Desce só a escrita que já existia na remontagem (id mais antigo que o
     PDF novo) e só onde há escrita no vão entre o quadro e o rascunho (sinal de que veio deslocada). Uma vez por caderno (T.rf1). */
  idTime(id) { if (typeof id !== 'string' || id.length < 12) return 0; const t = parseInt(id.slice(0, -6), 36); return t > 1.5e12 && t < Date.now() + 864e5 ? t : 0; },
  fixRollInk(note) {
    const T = note.tec; if (!T || !T.roll || T.rf1) return 0; T.rf1 = 1; const bt = this.idTime(T.blob); if (!bt) return 0;
    const DY = 22 / 0.75; let n = 0;
    for (const B of Object.values(T.gbx || {})) {
      const pg = note.pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === B.box[0]); if (!pg || !pg.pdfH) continue;
      const bot = B.box[2] + B.box[4], old = (e) => { if (this.isTag(e) || e.tqs != null) return false; const t = this.idTime(e.id); if (!t || t >= bt) return false; const b = elBBox(e); return !!b && b.y >= bot - 19.5; };
      const REL = 1796850747000; /* publicação da v1.84.0: escrita de antes dela foi feita no leiaute antigo, então veio deslocada */
      const fix = (arr) => { const L = arr.filter(old), y0 = pg.pdfH + (arr === pg.elements ? pg.xc || 0 : 0); if (!L.length || !(L.some((e) => this.idTime(e.id) < REL) || L.some((e) => elBBox(e).y < y0 + 8))) return; for (const e of L) { const i = arr.indexOf(e); if (i >= 0) { arr[i] = transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: DY }); n++; } } };
      fix(pg.elements); for (const [k, els] of Object.entries(T.gink || {})) if (B.items.includes(k)) fix(els);
    }
    return n;
  },
  rollPage(note, page) { const T = note && note.tec; return !!(T && T.roll && page && page.pdf && page.pdf.blobId === T.blob && page.pdfH); },
  rollNum(note, page) { const T = note.tec, idx = page.pdf.index; for (const [gid, B] of Object.entries(T.gbx || {})) if (B.box[0] === idx) return this.gCur(T, gid); for (const [n, q] of Object.entries(T.q)) if (q.top && q.top[0] === idx && !q.gid) return n; return null; },
  rollInk(page) { const y0 = page.pdfH + (page.xc || 0) - 1; return page.elements.filter((e) => !this.isTag(e) && (() => { const b = elBBox(e); return b && b.y >= y0; })()); },
  rollPills(note, page, inked) {
    const num = this.rollNum(note, page), q = num && note.tec.q[num]; if (!q) return [];
    const RS = q.alts ? Object.values(q.alts) : q.c && q.e ? [q.c, q.e] : [], pw = page.pdfW || page.w, T0roll = (n) => !!(n.tec && n.tec.roll); /* sem a linha do Certo/Errado: no pé do cartão */
    const gB = q.gid && note.tec.gbx && note.tec.gbx[q.gid], y = gB ? gB.box[2] + gB.box[4] + 5 : RS.length ? (Math.min(...RS.map((r) => r[2])) + Math.max(...RS.map((r) => r[2] + r[4]))) / 2 - 7 : page.pdfH - 20;
    const lab = page.xs ? '✏️ Rascunho  ▴' : inked ? '✏️ Rascunho (escrito)  ▾' : '✏️ Rascunho  ▾';
    let x = pw - 30 - this.pillW(lab), yy = y, gRow = false;
    { /* v2.4.2: item de grupo — a pílula fica DENTRO do quadro, na linha do Certo/Errado, logo depois do último botão (o canto direito tem os números dos itens); antes ficava embaixo do quadro */
      const RP = RS.filter((r) => r && r.length >= 5); /* cada item do grupo é desenhado igual na página dele: a altura do Certo/Errado vale para a página do grupo */ if (gB && RP.length) { yy = (Math.min(...RP.map((r) => r[2])) + Math.max(...RP.map((r) => r[2] + r[4]))) / 2 - 7; x = Math.max(...RP.map((r) => r[1] + r[3])) + (q.btn || q.alts ? 10 : 16); /* v2.4.5: depois do lugar das pílulas da resposta (✓/✗ gabarito, ↺, 💬 Comentário) — antes ficava em cima delas */
        const W = (t) => this.pillW(t); x += Math.max(W(q.alts ? '✗ E' : '✗ Errado'), W('sem gabarito')) + 8 + W('↺') + 8 + (q.cm ? W(this.CM_ON.text) + 8 : 0) + 8; gRow = true; } }
    const out = [this.pill(x, yy, lab, page.xs || inked ? 'amber' : 'gray', { tqs: num, act: 'sp' })];
    if (page.xs) { const m = '＋ espaço'; out.push(this.pill(pw - 30 - this.pillW(m), page.h - 30, m, 'gray', { tqs: num, act: 'more' })); }
    let xl = x, xr = x + this.pillW(lab) + 8; const nx = (o) => { if (gRow) { const v = xr; xr += this.pillW(o) + 8; return v; } xl -= 8 + this.pillW(o); return xl; }; /* v2.4.2: no grupo, as outras pílulas vão para a direita */ if (note.bank && this._oink && this._oink.has(q.id)) { const o = '🕘 Anterior'; out.push(this.pill(nx(o), yy, o, 'warn', { tqs: num, act: 'old' })); }
    if (q.gid && page.xs && T0roll(note)) { const sh = +((note.tec.gsh || {})[q.gid]) || 0, o = sh ? '┄ Tirar linha' : '┄ Dividir'; out.push(this.pill(nx(o), yy, o, sh ? 'amber' : 'gray', { tqs: num, act: 'div' })); /* v1.92: linha que separa o que vai para os outros itens */
      if (sh) { const ly = page.pdfH + (page.xc || 0) + sh, x1 = 24, x2 = pw - 24;
        out.push({ id: uid(), type: 'shape', kind: 'line', x1, y1: ly, x2, y2: ly, color: '#64748b', width: 1.4, dash: 'dot', fill: null, tqs: num, act: 'divl' },
          { id: uid(), type: 'text', x: x1, y: ly - 20, w: 360, auto: true, text: '↑ vai para todos os itens do grupo', size: 10, color: '#64748b', bold: false, tqs: num, act: 'divt' },
          { id: uid(), type: 'text', x: x1, y: ly + 5, w: 360, auto: true, text: '↓ só deste item', size: 10, color: '#64748b', bold: false, tqs: num, act: 'divt' }); } }
    if (typeof PFoco !== 'undefined' && PFoco.on()) { const f = PFoco.of(q), o = PFoco.label(f); out.push(this.pill(nx(o), yy, o, f.off ? 'gray' : f.st === 3 ? 'ok' : f.st === 2 ? 'amber' : 'gray', { tqs: num, act: 'pf' })); } /* v2.10.0: prioridade para o concurso (tocar = motivos) */
    if (q.qt && q.qt.length) { const on = this.termsOn(page), o = '🔎 Termos'; out.push(this.pill(nx(o), yy, o, 'gray', { tqs: num, act: 'find', ...(on ? this.LIT : {}) })); } /* v1.88.1: aceso com as marcas na tela; v1.88.2: azul, sem ▴ */
    return out;
  },
  /* muda o tamanho do comentário/rascunho de uma folha: o que está no rascunho anda junto; sem passo no desfazer */
  rollSet(note, page, xc, xs, adds = [], rms = [], direct) {
    const P0 = page.pdfH, oc = page.xc || 0, dy = xc - oc, open = !direct && typeof Editor !== 'undefined' && Editor.note === note, ops = [], R = new Set(rms);
    if (!this._rsync && typeof Editor !== 'undefined' && Editor.note === note && typeof NatPage !== 'undefined') NatPage.holdSwap(); /* v1.84.1: no app nativo, a folha muda de uma vez */
    const inked = page.elements.some((e) => !R.has(e) && !this.isTag(e) && (() => { const b = elBBox(e); return b && b.y >= P0 + oc - 1; })()) || adds.some((e) => !this.isTag(e) && (() => { const b = elBBox(e); return b && b.y >= P0 - 1; })());
    for (const e of rms) ops.push(['rm', e]);
    for (const e of page.elements) { if (R.has(e)) continue; if (e.tqs != null) { ops.push(['rm', e]); continue; } if (dy && e.tqk == null) { const b = elBBox(e); if (b && b.y >= P0 + oc - 1) ops.push(['rep', e, transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy })]); } }
    page.xc = xc; page.xs = xs; page.h = Math.round((P0 + xc + xs) * 10) / 10; if (!xc) delete page.xc; if (!xs) delete page.xs;
    for (const e of adds) ops.push(['add', e]); for (const e of this.rollPills(note, page, inked)) ops.push(['add', e]);
    for (const [k, e, n] of ops) { if (open) { if (k === 'rm') Editor.recRemove(page, e); else if (k === 'add') Editor.recAdd(page, e); else Editor.recReplace(page, e, n); } else { const i = page.elements.indexOf(e); if (k === 'rm') { if (i >= 0) page.elements.splice(i, 1); } else if (k === 'add') page.elements.push(e); else if (i >= 0) page.elements[i] = n; } }
    if (open) { const op = Editor.curOp; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); Editor.computeLayout(); Editor.clampCam(); Editor.markChanged(); Editor.requestRender(); }
  },
  /* pílulas certas em todas as folhas (ao abrir o caderno) */
  rollSync(note, direct) {
    const T = note && note.tec; if (!T || !T.roll) return; this._rsync = true; try { this.rollSync0(note, T, direct); } finally { this._rsync = false; }
  },
  rollSync0(note, T, direct) { const sig = (L) => L.map((e) => `${e.text}:${Math.round(e.x)}:${Math.round(e.y)}:${e.tqs}`).sort().join('|');
    for (const p of note.pages) { if (!this.rollPage(note, p)) continue; const want = this.rollPills(note, p, this.rollInk(p).length > 0), have = p.elements.filter((e) => e.tqs != null); if (sig(want) !== sig(have)) this.rollSet(note, p, p.xc || 0, p.xs || 0, [], [], direct); }
  },
  spToggle(note, page) {
    if (page.xs) return this.rollSet(note, page, page.xc || 0, 0);
    const y0 = page.pdfH + (page.xc || 0); let ext = 0; for (const e of this.rollInk(page)) { const b = elBBox(e); ext = Math.max(ext, b.y + b.h - y0); }
    this.rollSet(note, page, page.xc || 0, Math.max(this.spH(note.tec), ext ? ext + 60 : 0)); hint('rollsp', 'Rascunho aberto embaixo da questão. Toque em "Rascunho ▴" para recolher (o que você escreveu fica guardado) e em "＋ espaço" para aumentar.');
  },
  rollTap(note, page, x, y) {
    const sp = page.elements.find((e) => e.tqs != null && e.act !== 'divl' && e.act !== 'divt' && (() => { const b = elBBox(e); return b && x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; })()); if (!sp) return false;
    if (sp.act === 'div') { const q = note.tec.q[String(sp.tqs)], gid = q && q.gid, G = note.tec.gsh || (note.tec.gsh = {}); if (!gid) return true;
      if (G[gid]) { delete G[gid]; this._divArm = null; this.rollSet(note, page, page.xc || 0, page.xs || 0); }
      else { this._divArm = { note, page, gid, t: Date.now() }; toast('Toque com a caneta no rascunho onde quer a linha: o que ficar acima vai para todos os itens do grupo; abaixo, só deste item.', 5000); }
      return true; }
    if (sp.act === 'pf') { const q = note.tec.q[String(sp.tqs)]; if (q && typeof PFoco !== 'undefined') PFoco.explain(q); return true; } /* v2.10.0: motivos das estrelas */
    if (sp.act === 'find') { if (this.termsOn(page)) Editor.flashRects(null); else this.findTerms(note, page, String(sp.tqs)); } else if (sp.act === 'old') this.oldInk(note, String(sp.tqs)); else if (sp.act === 'more') this.rollSet(note, page, page.xc || 0, (page.xs || 0) + 320); else this.spToggle(note, page);
    return true;
  },
  /* depois de remontar: rascunho aberto onde há escrita embaixo do cartão; escrita dos itens de grupo que não estão na tela vai para T.gink */
  rollPost(T2, pages) {
    if (!T2.roll) { for (const p of pages) for (const e of p.elements) delete e._ow; return; }
    const ext = (p, els) => { let m = 0; for (const e of els) { if (this.isTag(e)) continue; const b = elBBox(e); if (b) m = Math.max(m, b.y + b.h - p.pdfH); } return m > 2 ? Math.max(this.spH(T2), m + 60) : 0; };
    const idNum = {}; for (const [n, q] of Object.entries(T2.q)) idNum[q.id] = n;
    for (const [gid, B] of Object.entries(T2.gbx || {})) { const pg = pages.find((p) => p.pdf && p.pdf.index === B.box[0]); if (!pg) continue; const cur = this.gCur(T2, gid), top = B.box[2] - 2; (T2.gon = T2.gon || {})[gid] = cur;
      for (const e of [...pg.elements]) { const n = e._ow && idNum[e._ow]; if (!n || n === cur || !B.items.includes(n)) continue; const b = elBBox(e); if (!b || b.y + b.h / 2 < top) continue; pg.elements.splice(pg.elements.indexOf(e), 1); ((T2.gink = T2.gink || {})[n] = T2.gink[n] || []).push(e); }
      for (const [n, els] of Object.entries(T2.gink || {})) if (B.items.includes(n)) { const v = ext(pg, els); if (v) (T2.gxs = T2.gxs || {})[n] = v; } }
    for (const p of pages) { for (const e of p.elements) delete e._ow; if (!p.pdfH) continue; const v = ext(p, p.elements); if (v) { p.xs = v; p.h = Math.round((p.pdfH + v) * 10) / 10; } }
    for (const els of Object.values(T2.gink || {})) for (const e of els) delete e._ow;
  },
  /* v1.84: guarda uma imagem da folha (questão + rascunho) quando a resposta é errada ou com dúvida — o caderno de erros mostra em "🕘 Anterior" */
  async snapInk(note, page, num) {
    try {
      const q = note.tec.q[num]; if (!q || !page.elements.some((e) => !this.isTag(e))) return;
      const cv = await renderPageCanvas(note, page, Math.min(1.3, 1000 / page.w)), blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.8)); if (!blob) return;
      const k = 'errInk:' + q.id, L = (await DB.get('meta', k)) || []; L.push({ t: Date.now(), n: note.title, b: blob }); while (L.length > 3) L.shift(); await DB.put('meta', L, k);
      const idx = (await DB.get('meta', 'errInkIdx')) || {}; idx[q.id] = Date.now(); await DB.put('meta', idx, 'errInkIdx'); (this._oink = this._oink || new Set()).add(q.id);
    } catch (e) { logError(e, 'guardar rascunho'); }
  },
  /* v1.84: termos citados entre aspas no enunciado ("A expressão “bem como”…") — guardados na montagem (tq.qt); "🔎 Termos" marca onde eles aparecem no texto */
  qTerms(ln) {
    if (!ln || !ln.length) return null; let t = ln.map((l) => (typeof l === 'string' ? l : l[3] || '')).join(' ').replace(/\s+/g, ' '), out = [], seen = new Set();
    { const m = [...t.matchAll(/julgue[^.:]{0,30}\bite(?:m|ns)\b/gi)].pop(); if (m) t = t.slice(m.index); } /* v2.18.4: só o item (depois de "Julgue o item…"), não as citações do texto */
    const add = (s) => { s = s.replace(/^[\s.,;:]+|[\s.,;:]+$/g, ''); const k = s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); if (s.length < 2 || /^[\d\s.,()-]+$/.test(s) || seen.has(k) || out.length >= 8) return; seen.add(k); out.push(s); };
    for (const re of [/[“"]([^”"“]{1,90})[”"]/g, /‘([^’‘]{1,70})’/g, /(?:^|[\s(])'([^']{1,60})'(?=[\s.,;:)?!]|$)/g]) { let m; while ((m = re.exec(t))) add(m[1]); }
    return out.length ? out : null;
  },
  /* v1.88.1: 🔎 Termos liga/desliga — aceso enquanto as marcas dele estão na folha; v1.88.2: azul (o âmbar fica só no 💬) e sem ▴ */
  LIT: { bg: '#dbeafe', color: '#1d4ed8', frame: { color: '#3b82f6', w: 0.8, r: 7, pad: 3 } },
  termsOn(page) { const f = typeof Editor !== 'undefined' && Editor.flash; return !!(f && f.terms && page && f.terms.pg === page.id); },
  termsPill(note, pgId) {
    if (!note || Editor.note !== note) return; const page = note.pages.find((p) => p.id === pgId); if (!page) return; const e = page.elements.find((x) => x.tqs != null && x.act === 'find'); if (!e) return;
    const on = this.termsOn(page), [bg, fg, bd] = this.PILL.gray, lab = '🔎 Termos'; if (e.text === lab && e.bg === (on ? this.LIT.bg : bg)) return;
    const n2 = { ...e, text: lab, ...(on ? this.LIT : { bg, color: fg, frame: { ...e.frame, color: bd } }), x: e.x + this.pillW(e.text) - this.pillW(lab) };
    Editor.recReplace(page, e, n2); const op = Editor.curOp; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); Editor.markChanged(); Editor.requestRender();
  },
  async findTerms(note, page, num) {
    const q = note.tec.q[num], pi = note.pages.indexOf(page); if (!q || !q.qt || pi < 0) return; let lines = [];
    try { lines = (await PdfFind.readPage(page.pdf)) || []; } catch (e) { return toast('Não consegui ler o texto desta folha', 2200); }
    lines = lines.filter((L) => L[1] < page.pdfH);
    const nrm = (s) => [...s].map(normCh).join(''), QO = '“"‘\'', QC = '”"’\'', isL = (c) => /[a-z0-9]/.test(c || ' ');
    const hitsOf = (piece) => PdfFind.findIn(lines, piece).filter((h) => { const nt = nrm(h.line), np = nrm(piece); return !isL(nt[h.at - 1]) && !isL(nt[h.at + np.length]); });
    const self = (h, piece) => { const b = h.line.slice(0, h.at).trimEnd(), a = h.line.slice(h.at + piece.length).trimStart(); return QO.includes(b.slice(-1)) || QC.includes(a.charAt(0)); };
    const rects = [], miss = []; let jy = -1; for (const L of lines) if (/julgue[^.:]{0,30}\bite(?:m|ns)\b/i.test(L[0])) jy = Math.max(jy, L[1]); /* v2.18.4: onde começa o item */
    const qtl = jy < 0 ? q.qt : q.qt.filter((term) => { const H = hitsOf(term.split(/\s*(?:\.\.\.|…)\s*/)[0].trim()); return !H.length || !H.some((h) => self(h, term)) || H.some((h) => self(h, term) && h.y >= jy); }); /* termo entre aspas só no texto (citação) = não é do item: sai (cadernos montados antes) */
    for (const term of qtl.length ? qtl : q.qt) {
      const parts = term.split(/\s*(?:\(\s*(?:\.\.\.|…)\s*\)|\[\s*(?:\.\.\.|…)\s*\]|\.\.\.|…)\s*/).filter((s) => s.trim().length >= 2); let got = 0;
      for (const piece of parts) {
        const w = piece.trim().split(/\s+/), tries = [piece.trim()]; if (w.length > 3) tries.push(w.slice(0, 3).join(' '), w.slice(-3).join(' '));
        for (const tr of tries) { const H = hitsOf(tr); const S = PdfFind.findSpan(lines, tr).filter((h) => { const nt = nrm(h.line), np = nrm(tr); return !isL(nt[h.at - 1]) && !isL(nt[h.at + np.length]) && !self(h, tr); }); /* v2.18.4: termo que quebra de linha no texto */ if (!H.length && !S.length) continue; let keep = H.filter((h) => !self(h, tr)); if (!keep.length && !S.length) keep = H; /* só entre aspas: o próprio texto cita o trecho (ou o texto não está nesta folha) */ for (const h of keep) rects.push(h.rect); for (const h of S) rects.push(...h.rects); got += keep.length + S.length; if (keep.length || S.length) break; }
      }
      if (!got) miss.push(term);
    }
    if (rects.length) { Editor.flashRects(pi, rects, false, 'terms'); Editor.flash.terms = { pg: page.id, num }; this.termsPill(note, page.id); hint('tecterms', 'Os trechos citados entre aspas ficam marcados em amarelo no texto. Toque em 🔎 Termos de novo para tirar.'); } /* v1.88.1: liga/desliga como o 💬 */
    if (miss.length) toast(`Não achei no texto desta folha: ${miss.map((s) => `“${s}”`).join(', ')}`, 3200);
  },
  async loadOink() { try { this._oink = new Set(Object.keys((await DB.get('meta', 'errInkIdx')) || {})); } catch (_) { this._oink = new Set(); } },
  async oldInk(note, num) {
    const q = note.tec.q[num]; if (!q) return; let L = []; try { L = (await DB.get('meta', 'errInk:' + q.id)) || []; } catch (_) {}
    if (!L.length) return toast('Nenhum rascunho guardado desta questão', 2000);
    const fd = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), urls = [];
    const body = el('div', { class: 'tec-oink' }, ...[...L].reverse().map((x) => { const u = URL.createObjectURL(x.b); urls.push(u); return el('figure', {}, el('figcaption', {}, `${fd(x.t)}${x.n ? ' · ' + x.n : ''}`), el('img', { src: u, alt: 'rascunho' })); }));
    await openModal({ title: `🕘 Questão ${num} — como você fez antes`, body, buttons: [{ label: 'Fechar', cls: 'primary' }] }); for (const u of urls) URL.revokeObjectURL(u);
  },
};

/* v1.24: desfazer/refazer no editor → as respostas do TEC acompanham as marcas (Tec.reconcile) */
(() => { for (const k of ['undo', 'redo']) { const f = Editor[k]; if (typeof f !== 'function') continue; Editor[k] = function (...a) { const r = f.apply(this, a); try { if (this.note && this.note.tec) Tec.reconcile(this.note); } catch (e) { console.warn(e); } return r; }; } })();
/* v2.28.0: sair de um caderno montado → refaz só com as não respondidas (Tec.leave) */
(() => { const f = Editor.close; if (typeof f !== 'function') return; Editor.close = async function (...a) { const n = this.note; const r = await f.apply(this, a); try { if (n && n.tec && n.tec.built && !Tec._mounting) Tec.leave(n); } catch (e) { logError(e, 'refazer caderno'); } return r; }; })();
