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
    TecUI.mount(note); /* v2.35.0: pílula "2 de 60" (antes: barra do caderno de erros e botão Reorganizar) */
    if (note.bank && note.bank.st !== 'everwrong' && note.bank.day !== StudyTimer.dayKey(Date.now())) { let k = 0; const go = () => { if (Editor.note !== note || note.bank.day === StudyTimer.dayKey(Date.now())) return; if (this._mounting || this._bg) { if (++k < 40) setTimeout(go, 500); return; } this.bankMount(note, note.bank.mats, 'redo'); }; setTimeout(go, 400); } /* v2.28.0: 1º acesso do dia → a cota de hoje */
    if (note.tec) { this.reg(note); try { this.upDoubt(note); if (!(this._mounting && this._gkeep)) this.gFirst(note.tec); this.gSyncAll(note); this.redrawMarks(note); if (note.tec.roll) { if (!note.tec.rf1) { const k = this.fixRollInk(note); if (Editor.note === note) { Editor.markChanged(); if (k) Editor.requestRender(); } } if (note.bank) this.loadOink().then(() => { if (Editor.note === note) this.rollSync(note); }); else this.rollSync(note); } } catch (e) { logError(e, 'dúvidas antigas'); } this.reconcile(note); if (this.needsRebuild(note.tec)) setTimeout(() => this.rebuild(note).catch((e) => logError(e, 'cabeçalho')), 300); if (!(note.tec.v >= 2)) await this.upgrade(note); if (!note.bank) { this.repeats(note); if (note.tec.roll) this.rollSync(note); } TecUI.view(true); return; } /* v1.27: no caderno de erros tudo já foi feito — sem etiquetas */ if (note.tec !== undefined) return;
    const P = note.pages.filter((p) => p.pdf); if (!P.length) return;
    this._busy.add(note.id);
    try {
      const first = await PdfFind.readPage(P[0].pdf), last = await PdfFind.readPage(P[P.length - 1].pdf), txt = (L) => L.map((l) => l[0]).join('\n');
      if (!/tecconcursos\.com\.br/i.test(txt(first)) || !/^\s*Gabarito\s*$/m.test(txt(last))) { this._no.add(note.id); return; }
      const T = await this.scan(note); if (!T || !Object.keys(T.q).length) { this._no.add(note.id); return; }
      if (Editor.note !== note) return; /* fechou no meio: tenta de novo na próxima vez */
      note.tec = T; this.cover(note); Editor.markChanged(); Editor.requestRender();
      const n = Object.keys(T.q).length, ce = Object.values(T.q).filter((q) => q.c && q.e).length, r = this.repeats(note, true);
      toast(`Caderno do TEC: ${n} questões${ce < n ? ` (${ce} de Certo/Errado)` : ''}.${r ? ` ${r}` : ''} Toque em Certo ou Errado com a caneta para responder; no número da questão para marcar dúvida.`, r ? 8000 : 6500);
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
  /* v2.103.4: tem botão ou alternativa neste ponto? Só olha (Editor.tapHint): a tinta espera para não mostrar um pontinho */
  hot(note, page, x, y) {
    const T = note && note.tec; if (!T || !page.pdf || page.pdf.blobId !== T.blob) return false; if (T.roll && T.built && TecUI.hit(page, x, y)) return true;
    const idx = page.pdf.index, pad = Math.max(3, 7 / Editor.cam.z), on = (r) => r && r[0] === idx && this.near(r, x, y, pad);
    return Object.values(T.q).some((q) => on(q.c) || on(q.e) || on(q.nr) || (q.alts && Object.values(q.alts).some(on)));
  },
  /* toque da caneta (Editor.penTap) — true = tratado (não vira ponto) */
  tap(note, page, x, y) {
    const T = note && note.tec; if (!T || !page.pdf || page.pdf.blobId !== T.blob) return false;
    if (T.roll && T.built && TecUI.tap(note, page, x, y)) return true; /* v2.35.0: peças do cartão (tecui.js) */
    const idx = page.pdf.index, pad = Math.max(3, 7 / Editor.cam.z);
    const hid = page.elements.find((e) => e.tqh && e.type === 'shape' && x >= e.x1 && x <= e.x2 && y >= e.y1 && y <= e.y2); /* v1.22: faixa "já acertada" → mostra a questão */
    const cx = page.elements.find((e) => e.tqx != null && (() => { const b = elBBox(e); return b && x >= b.x - 8 && x <= b.x + b.w + 8 && y >= b.y - 8 && y <= b.y + b.h + 8; })()); /* v1.24: "↺ limpar" (v1.25: área maior) */
    const tn = page.elements.find((e) => e.tqn != null && (() => { const b = elBBox(e); return b && x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; })()); /* v1.40.1: nota da dúvida */
    if (tn) { this.toggleNote(note, page, tn); return true; }
    const ck = typeof Estr !== 'undefined' && page.elements.find((e) => (e.tqc != null || e.tqk != null) && (() => { const b = elBBox(e); return b && x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6; })()); /* v1.79: comentário do professor */
    if (ck) { Estr.toggleCm(note, String(ck.tqc != null ? ck.tqc : ck.tqk)); return true; }
    if (cx) { const num = String(cx.tqx); this.clear(note, page, num, true); toast(`Questão ${num} limpa — como se nunca tivesse sido feita`, 2200); return true; }
    if (hid) { const num = String(hid.tqh); for (const e of this.marks(page, num, 'tqh')) Editor.recRemove(page, e); Editor.opCommit(); (T.shown || (T.shown = {}))[num] = 1; Editor.markChanged(); this.cardSync(note, page); return true; }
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
  subjFor(note) { const sb = subjectOfNote(note.id), st = typeof StudyTimer !== 'undefined' && StudyTimer.st; return /^[_~?]/.test(sb.key) && st && st.subj && st.subj !== '~' ? st.subj : null; },
  async answer(note, page, num, v) {
    const T = note.tec, q = T.q[num], A = T.ans[num];
    if (A) {
      const had = this.marks(page, num).length; if (had && T.roll && T.built) { hint('tecredo', 'Para responder de novo, toque na seta ao lado do resultado.'); return; } /* v2.35.0: refazer é um botão */ /* sem marcas = o desfazer tirou: esquece a resposta antiga e responde de novo */
      if (had && !(await confirmBox('Apagar resposta', `Apagar a resposta da questão ${num} (e o registro dela no relatório)?`, 'Apagar', true))) return;
      this.clear(note, page, num); if (had && A.a === v) return; /* tocou de novo na mesma: só apagou */
    }
    const g = T.gab[num], d = !!T.d[num], ok = q.md === 'ae' ? (/^[A-E]$/.test(g || '') ? g === v : null) : g === 'C' || g === 'E' ? g === v : null, t = Date.now();
    /* dados primeiro: a resposta, o registro (log.qa) e o erro anotado ficam também no círculo (e.tqa) — assim o desfazer/refazer
       do editor mantém tudo em sincronia (Tec.reconcile) */
    let x = null, er = null;
    if (ok != null && typeof StudyTimer !== 'undefined' && StudyTimer.log) {
      const L = StudyTimer.log, QA = L.qa || (L.qa = []); x = [t, ok ? 1 : 0, note.id, this.subjFor(note), q.ass || q.mat || null, d ? 1 : 0, 'tec', num, q.id]; this._seen = this._rev = null; QA.push(x); if (QA.length > 30000) QA.splice(0, QA.length - 30000);
      if (!ok || d) er = this.addErr(note, num, x);
      StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true);
    }
    T.ans[num] = { a: v, ok, d: d ? 1 : 0, t }; Editor.markChanged();
    if (note.bank && ok != null && typeof StudyTimer !== 'undefined' && StudyTimer.log) { for (const y of StudyTimer.log.errs || []) if (y.tec && y.tec.id === q.id && !y.done && y.t !== t) { if (ok && !d) { y.done = true; y.doneAt = t; } else { y.miss = (y.miss || 0) + 1; y.tryAt = t; } } StudyTimer.saveLog(); } /* v1.27: refez no caderno de erros → acertou sai da lista de refazer */
    /* v1.23: seleção e correção separadas — a sua resposta é sempre um círculo roxo; o resultado vem numa pílula ao lado.
       v1.24: + pílula "↺ limpar" (tqx). A etiqueta "já feita" (tqr) sai: a resposta nova substitui. */
    for (const e of this.marks(page, num, 'tqr')) Editor.recRemove(page, e);
    const tqa = { a: v, ok, d: d ? 1 : 0, t, x, er }, els = this.ansEls(note, num, tqa);
    for (const el2 of els) this.recAdd(page, el2); Editor.opCommit(); const ui = T.roll && T.built; if (ui) { TecUI.fx(note, page, num, v, ok); this.cardSync(note, page); }
    try { navigator.vibrate && navigator.vibrate(ok === false ? [18, 50, 18] : 8); } catch (_) {}
    if (T.roll && (ok === false || (ok && d))) setTimeout(() => this.snapInk(note, page, num), 60); /* v1.84 */
    if (q.est && q.cm && typeof Estr !== 'undefined' && Estr.prepCm) setTimeout(() => Estr.prepCm(note, num), 400); /* v1.84: comentário pronto antes do toque */
    if (T.fst && T.fst.ids.includes(q.id) && !this.fstLeft(T).length) toast(`Acabaram as questões de ${T.fst.name}. As próximas são do resto do caderno.`, 4500); /* v2.76.0 */
    if (ui) return; /* o resultado aparece embaixo dos botões */
    if (ok == null) toast(`Questão ${num} sem gabarito (anulada ou desatualizada)`, 2200); else if (!ok) toast(`✗ Questão ${num}: gabarito ${q.md === 'ae' ? 'letra ' + g : g === 'C' ? 'Certo' : 'Errado'} — foi para o caderno de erros`, 2400); else if (d) toast('✓ Acertou, mas com dúvida — foi para a revisão', 1800);
  },
  recAdd(page, e) { Editor.recAdd(page, e); },
  /* marcas de uma resposta: seleção (botão roxo ou círculo) + pílula da correção + "↺" (tqa = {a, ok, d, t, x, er}) */
  ansEls(note, num, tqa) {
    const T = note.tec, q = T.q[num], g = T.gab[num], v = tqa.a, ok = tqa.ok; if (T.roll && T.built) return [TecUI.ansEl(note, num, tqa)]; /* v2.35.0; abaixo: só o PDF do TEC aberto direto (sem montar) */
    const c = q.c, e2 = q.e, RS = q.alts ? Object.values(q.alts) : [c, e2], gl = q.md === 'ae' ? g : g === 'C' ? 'Certo' : 'Errado', lab = ok == null ? 'sem gabarito' : ok ? '✓' : `✗ ${gl}`, top0 = Math.min(...RS.map((r) => r[2])), bot0 = Math.max(...RS.map((r) => r[2] + r[4])), px = Math.max(...RS.map((r) => r[1] + r[3])) + (q.btn || q.alts ? 10 : 16), py = top0 + (bot0 - top0) / 2 - 7; /* v1.25: só ✓ / ✗ + o gabarito; v1.79: A–E */
    const R0 = q.alts ? q.alts[v] || RS[0] : v === 'C' ? c : e2;
    const sel = q.btn || q.alts ? (() => { const lab2 = q.alts ? v : v === 'C' ? 'Certo' : 'Errado', base = { type: 'text', text: lab2, size: 12, bold: true, auto: true, w: 200, x: 0, y: 0 }, L = layoutText(base); return { ...base, id: uid(), x: R0[1] + (R0[3] - L.w) / 2, y: R0[2] + (R0[4] - L.h) / 2, color: '#ffffff', bg: UI_ACC, pbox: [R0[1], R0[2], R0[3], R0[4]], tq: num, tqa }; })() : this.ring(R0, UI_ACC, num, { tq: num, width: 2.2, tqa }); /* v1.27: botão vira roxo cheio */
    const out = [sel, this.pill(px, py, lab, ok == null ? 'gray' : ok ? 'ok' : 'no', { tq: num }), this.pill(px + this.pillW(lab) + 8, py, '↺', 'gray', { tq: num, tqx: num })];
    return out;
  },
  /* ===== v1.69.2: página do grupo (enunciado igual) — T.gbx = {gid: {items: [nums], box: [pg, x, y, w, h]}}, T.gcur = {gid: num da vez}.
     Os itens dividem o mesmo Certo/Errado e o mesmo número (q.nr): só as marcas do item da vez ficam na página; as dos outros
     ficam nos dados (T.ans/T.d) e voltam ao trocar. T.gq/T.gw guardam o tqa e o motivo da dúvida de quem saiu da tela. */
  gCur(T, gid) { const B = T.gbx && T.gbx[gid]; return B ? String((T.gcur && T.gcur[gid] && B.items.includes(String(T.gcur[gid])) ? T.gcur[gid] : B.items[0])) : null; },
  /* v2.48.1 (pedido de 25/12): ao abrir o caderno, cada grupo começa no 1º item por fazer (todos feitos: no 1º), não no último que ficou na tela */
  gFirst(T) { if (!T || !T.gbx) return; const gc = {}; for (const [gid, B] of Object.entries(T.gbx)) { const n = B.items.find((k) => !(T.ans || {})[k]); if (n != null && n !== B.items[0]) gc[gid] = String(n); } T.gcur = gc; },
  gHidden(T) { const H = new Set(); if (!T || !T.gbx) return H; for (const [gid, B] of Object.entries(T.gbx)) { const c = this.gCur(T, gid); for (const n of B.items) if (n !== c) H.add(n); } return H; },
  /* tira do fim as páginas dos outros itens dos grupos (ficam só no PDF, mostradas por page.pdf.alt) */
  trimVar(pages, T2) { const vs = Object.values((T2 && T2.gbx) || {}).flatMap((B) => (B.var || []).slice(1)); if (vs.length) pages.length = Math.min(pages.length, Math.min(...vs)); if (T2 && T2.roll) for (const p of pages) p.pdfH = p.h; /* v1.84: altura do PDF (o resto da folha = comentário + rascunho) */ return pages; },
  /* põe na página o quadro do item da vez e só as marcas dele (direct = nota fora do editor, sem desfazer) */
  gSync(note, gid, direct, force) {
    const T = note.tec, B = T.gbx && T.gbx[gid]; if (!B) return 0; const pg = note.pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === B.box[0]); if (!pg) return 0;
    const cur = this.gCur(T, gid);
    if (T.roll && pg.pdfH) { const gon = T.gon || (T.gon = {}), was = gon[gid] != null && B.items.includes(String(gon[gid])) ? String(gon[gid]) : cur; /* v1.84: escrita do quadro e do rascunho é de cada item */
      if (was !== cur) { const top = B.box[2] - 2, gi = T.gink || (T.gink = {}), gx = T.gxs || (T.gxs = {}), rs = pg.pdfH + (pg.xc || 0), sh = pg.xs ? +((T.gsh || {})[gid]) || 0 : 0; /* v1.92: faixa compartilhada do rascunho (acima da linha pontilhada) fica para todos */
        const mine = pg.elements.filter((e) => !this.isTag(e) && (() => { const b = elBBox(e); if (!b) return false; const cy = b.y + b.h / 2; return cy >= top && !(sh && cy >= rs && cy < rs + sh); })());
        const ox = pg.xc || 0, open0 = pg.xs || 0; gi[was] = mine.map((e) => { const b = ox ? elBBox(e) : null; return b && b.y >= rs - 1 ? transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: -ox }) : e; }); /* v2.35.0: guardada como se a folha não tivesse resultado nem comentário (o rollSet devolve no lugar) */ gx[was] = open0; if (!mine.length) delete gi[was]; if (!gx[was]) delete gx[was]; const back = gi[cur] || []; delete gi[cur]; for (const e of back) toPts32(e);
        let xs = gx[cur] || 0; delete gx[cur]; if (!xs && open0) xs = open0; /* v1.92: com o rascunho aberto, o próximo item abre com ele aberto (antes fechava se o item nunca tinha tido rascunho) */ if (xs && sh) xs = Math.max(xs, sh + 120); gon[gid] = cur;
        this.rollSet(note, pg, 0, xs, back, mine, direct); force = true; } else gon[gid] = cur; }
    const have = pg.elements.filter((e) => e.tqb != null && String(e.tqb) === gid);
    if (B.var) { const alt = B.var[B.items.indexOf(cur)], a0 = alt != null && alt !== pg.pdf.index ? alt : null; if ((pg.pdf.alt ?? null) !== a0) { const { alt: _x, ...rest } = pg.pdf; pg.pdf = a0 != null ? { ...rest, alt: a0 } : rest; force = true; if (!direct) { Editor.markChanged(); Editor.requestRender(); } } } /* v1.70.1: a página mostra o PDF do item da vez */
    if (!force && !have.length) return 0;
    const ops = [], gq = (T.gq = T.gq || {}), gw = (T.gw = T.gw || {});
    for (const e of have) ops.push(['rm', e]);
    for (const e of pg.elements) { const n = e.tq != null ? String(e.tq) : e.tqd != null ? String(e.tqd) : null; if (n == null || !B.items.includes(n)) continue; if (e.tqa) gq[n] = e.tqa; if (e.tqd != null) { if (e.why) gw[n] = e.why; else delete gw[n]; } ops.push(['rm', e]); }
    const A = T.ans[cur]; if (A) for (const e of this.ansEls(note, cur, gq[cur] && gq[cur].t === A.t ? gq[cur] : { a: A.a, ok: A.ok, d: A.d || 0, t: A.t, x: null, er: null })) ops.push(['add', e]);
    if (T.d[cur]) ops.push(['add', this.dMark(note, cur, gw[cur])]);
    for (const [k, e] of ops) { if (direct) { if (k === 'rm') { const i = pg.elements.indexOf(e); if (i >= 0) pg.elements.splice(i, 1); } else pg.elements.push(e); } else if (k === 'rm') Editor.recRemove(pg, e); else Editor.recAdd(pg, e); }
    if (!direct) { const op = Editor.curOp; Editor.opCommit(); const Us = Editor.undoStack; if (op && Us[Us.length - 1] === op) Us.pop(); Editor.markChanged(); Editor.requestRender(); }
    if (T.roll) this.cardSync(note, pg, direct); return 1;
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
    if (Editor.note === note && typeof NatPage !== 'undefined') NatPage.holdSwap(); /* v1.84.1: troca de item de uma vez */ { const o = this.gCur(T, gid); if (o && T.q[o] && T.q[o].est && typeof Estr !== 'undefined') try { Estr.closeCm(note, o); } catch (_) {} } /* v1.82: o comentário do item que sai fecha */ (T.gcur = T.gcur || {})[gid] = String(n); Editor.markChanged(); this.gSync(note, gid, false, true); TecUI.view(true); },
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
    const sig = (L) => (L || []).map((o) => `${o.p.id}:${o.e.tqd != null ? 'd' : ''}${o.e.type}:${o.e.text || ''}:${o.e.bg || ''}:${o.e.color || ''}:${o.e.tw ? JSON.stringify(o.e.tw) : ''}:${Math.round(o.e.x ?? o.e.x1)}:${Math.round(o.e.y ?? o.e.y1)}`).sort().join('|');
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
    this.forget(note, num, A); if (T.roll) this.cardSync(note, page); Editor.requestRender();
  },
  /* tira a resposta dos dados (sem mexer nas marcas): T.ans, log.qa e o caderno de erros */
  forget(note, num, A) {
    const T = note.tec; delete T.ans[num]; Editor.markChanged(); this._seen = this._rev = null; if (!A || typeof StudyTimer === 'undefined' || !StudyTimer.log) return;
    const L = StudyTimer.log; if (L.qa) L.qa = L.qa.filter((x) => !(x[0] === A.t && x[6] === 'tec')); if (L.errs) L.errs = L.errs.filter((x) => !(x.t === A.t && x.tec)); StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true);
  },
  /* v1.24: deixa os dados iguais às marcas da página — o desfazer tira o círculo → a resposta some do relatório e do caderno de
     erros; o refazer devolve o círculo (com e.tqa) → volta tudo. Chamado depois de desfazer/refazer, ao abrir e no resumo. */
  reconcile(note) {
    const T = note && note.tec; if (!T) return; const seen = new Map();
    const dv = new Set(); for (const p of note.pages) for (const e of p.elements) { if (e.tqa && e.tq != null) seen.set(String(e.tq), e.tqa); if (e.tqd != null) dv.add(String(e.tqd)); }
    let ch = 0; const HID = this.gHidden(T); for (const k of Object.keys(T.d)) if (!dv.has(k) && !HID.has(k)) { delete T.d[k]; ch++; } for (const k of dv) if (!T.d[k]) { T.d[k] = 1; ch++; } /* dúvida = marca laranja */
    for (const num of Object.keys(T.ans)) { if (HID.has(num)) continue; const r = seen.get(num); if (!r || r.t !== T.ans[num].t) { if (r) continue; this.forget(note, num, T.ans[num]); if (T.roll && typeof Estr !== 'undefined') Estr.closeCm(note, num); /* v2.79.0: desfez a resposta → o comentário dela fecha */ ch++; } }
    for (const [num, r] of seen) if (!T.ans[num]) { T.ans[num] = { a: r.a, ok: r.ok, d: r.d, t: r.t }; ch++;
      if (typeof StudyTimer !== 'undefined' && StudyTimer.log) { const L = StudyTimer.log; if (r.x && !(L.qa || []).some((y) => y[0] === r.t && y[6] === 'tec')) (L.qa = L.qa || []).push(r.x); if (r.er && !(L.errs || []).some((y) => y.id === r.er.id)) (L.errs = L.errs || []).push(r.er); StudyTimer.saveLog(); } }
    if (ch) { this._seen = this._rev = null; Editor.markChanged(); if (T.roll && Editor.note === note) { this.rollSync(note); TecUI.view(true); } if (typeof QuizPad !== 'undefined') QuizPad.sync(true); }
  },
  pillW(t, sz) { try { return layoutText(this.pill(0, 0, t, 'gray', sz ? { size: sz } : {})).w + 6; } catch (_) { return [...t].length * 6.2 * (sz ? sz / 10.5 : 1); } },
  /* dúvida: elipse laranja no número; vale para a resposta já dada também (acerto com dúvida vai para a revisão) */
  doubt(note, page, num) {
    const T = note.tec, on = !T.d[num], ms = this.marks(page, num, 'tqd');
    if (on) { T.d[num] = 1; Editor.recAdd(page, this.dMark(note, num)); } else { delete T.d[num]; for (const e of ms) Editor.recRemove(page, e); }
    Editor.opCommit(); Editor.markChanged();
    const A = T.ans[num];
    if (A && A.ok != null && typeof StudyTimer !== 'undefined' && StudyTimer.log) {
      A.d = on ? 1 : 0; const L = StudyTimer.log, x = (L.qa || []).find((y) => y[0] === A.t && y[6] === 'tec'); if (x) x[5] = A.d; this._seen = this._rev = null; /* v2.40.9: a dúvida entra na revisão na hora */
      if (A.ok) { if (on && x) this.addErr(note, num, x); else if (!on && L.errs) L.errs = L.errs.filter((y) => !(y.t === A.t && y.tec)); }
      const ring = this.marks(page, num).find((e) => e.tqa); if (ring) { ring.tqa.d = A.d; ring.tqa.er = (L.errs || []).find((y) => y.t === A.t && y.tec) || null; } /* v1.24: o círculo guarda o estado atual */
      StudyTimer.saveLog();
    }
    if (T.roll && T.built) this.cardSync(note, page); else if (on) this.whyPop(note, page, num); /* v2.35.0: os motivos aparecem embaixo da questão */
    if (on && A && A.ok && T.roll) setTimeout(() => this.snapInk(note, page, num), 60);
  },
  /* v1.38: dúvida = o número da questão fica AMARELO (selo por cima, do tamanho do número) em vez da elipse laranja; guarda o motivo em `why` */
  dMark(note, num, why) {
    const q = note.tec.q[num], r = q.nr, built = !!note.tec.built, B = q.gid && note.tec.gbx && note.tec.gbx[q.gid], lab = B ? `${B.items[0]} a ${B.items[B.items.length - 1]}` : built ? String(num) : `${num})`; /* o número da pastilha do PDF ("4 a 6" no grupo) */
    const base = { type: 'text', text: lab, size: built ? 14 : Math.max(8, Math.min(16, r[4] * 0.8)), bold: true, auto: true, w: 200, x: 0, y: 0 }, L = layoutText(base);
    const pb = built ? [r[1] - 0.6, r[2] - 0.6, r[3] + 1.2, r[4] + 1.2] : [r[1] - 3, r[2] - 1.5, Math.max(r[3], L.w) + 6, r[4] + 3];
    return { ...base, id: uid(), x: pb[0] + (pb[2] - L.w) / 2, y: pb[1] + (pb[3] - L.h) / 2, color: built ? '#7a5200' : '#3b2600', bg: built ? '#f7dc93' : '#fbbf24', pbox: pb, tqd: num, ...(why ? { why } : {}) };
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
      const box = el('div', { class: 'tq-why' }, el('div', { class: 'tq-why-h' }, `Questão ${num}: por que a dúvida?`), el('div', { class: 'tq-why-list' }, ...this.whyList().map(chip), ...(cur && !this.whyList().includes(cur) ? [chip(cur)] : []), other),
null);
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
     errQuota = (minutos de erros do plano hoje − o que já fez) ÷ ritmo; sem item de erros no plano, conta 30 min. */
  errPace() {
    const now = Date.now(); if (this._pace && now - this._pace.t < 6e5) return this._pace.v; const a = now - 21 * 864e5, iv = []; let ms = 0, n = 0;
    try { for (const [x, d] of StudyReport.within(a, now)) if (x.r) { ms += d; iv.push([x.s, x.e]); } } catch (_) {}
    if (iv.length) for (const x of (StudyTimer.log && StudyTimer.log.qa) || []) if (x[0] >= a && x[6] === 'tec' && iv.some((r) => x[0] >= r[0] && x[0] <= r[1])) n++;
    const v = n >= 8 && ms > 0 ? clamp(ms / n, 30e3, 15 * 60e3) : 5 * 60e3; this._pace = { t: now, v }; return v;
  },
  errMin(t = Date.now()) { const r0 = this.rv(t); if (r0) return Math.round(r0.e); let min = 30; try { const it = typeof StudyPlan !== 'undefined' && StudyPlan.dayItems0(t); const r = it ? it.filter((x) => x.k === 'r') : []; if (r.length) min = r.reduce((s, x) => s + x.min, 0); } catch (_) {} return min; },
  rv(t = Date.now()) { return typeof RevDay !== 'undefined' && StudyPlan.dk(t) === StudyPlan.dk(Date.now()) ? RevDay.today() : null; }, /* v2.50: a divisão da revisão de hoje */
  errQuota() { { const r = this.rv(); if (r) { const p = RevDay.part(r, 'e'); return p.hit ? 0 : Math.max(0, p.of - p.n); } } const now = Date.now(); let done = 0; try { done = StudyPlan.rDone(now); } catch (_) {} return Math.max(0, Math.round((this.errMin(now) * 60000 - done) / this.errPace())); }, /* v2.28.1: arredonda (ceil dava "1 erro para hoje" com segundos sobrando de um tempo já cumprido) */
  /* cap para o build: a cota; cota já cumprida e ainda há pendentes → 5 a mais (Atualizar é um pedido explícito) */
  errCap() { const q = this.errQuota(); return { cap: q > 0 ? q : 5, extra: q <= 0 }; },
  errMsg(n, c) { return c.extra ? `Tempo de erros de hoje já cumprido: vieram ${n} a mais` : `${n} ${n === 1 ? 'questão' : 'questões'} para hoje (~${Math.round((n * this.errPace()) / 60000)} min)`; },
  /* abre a nota na questão (pelo id; o caderno pode ter sido remontado) */
  async openQ(noteId, qid) {
    if (!Store.heads[noteId]) return toast('A nota dessa questão não existe mais', 2200); if (!Editor.note || Editor.note.id !== noteId) { closePop(); await App.openNote(noteId); Editor.peek(); }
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
      const QA = (StudyTimer.log && StudyTimer.log.qa) || []; for (const x of QA) if (x[6] === 'tec' && x[2] === note.id && !x[8] && T.q[x[7]]) x[8] = T.q[x[7]].id; this._seen = this._rev = null; StudyTimer.saveLog(); Editor.markChanged();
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
        const pw = page.pdfW || page.w, x1 = Math.max(4, q.nr ? q.nr[1] - 10 : 20), ui = T.roll && T.built, y1 = q.top[1] + (ui ? 6 : -6), y2 = q.e[2] + q.e[4] + 6;
        Editor.recAdd(page, { id: uid(), type: 'shape', kind: 'rect', x1, y1, x2: pw - x1, y2, color: ui ? '#ffffff' : '#c7e0e6', width: 1, fill: ui ? '#ffffff' : '#f5fafb', tqh: num });
        Editor.recAdd(page, { id: uid(), type: 'text', x: ui ? T.mx || 35 : x1 + 12, y: (y1 + y2) / 2 - 10, w: pw - 2 * x1 - 24, text: `Questão ${num}, já acertada em ${fd(s.t)}. Toque para mostrar.`, size: 13, color: ui ? '#5c6b73' : '#155e70', bold: false, tqh: num });
        nh++;
      } else {
        if (T.roll && T.built) continue; /* v2.35.0: o cartão escreve "Já feita em…" */ const c = q.c, txt = `já feita ${fd(s.t)} · ${s.ok ? (s.d ? 'certa c/ dúvida' : 'certa') : 'errada'}`;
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
    if (n) { Editor.opCommit(); Editor.markChanged(); this.rollSync(note); Editor.requestRender(); } return n / 2;
  },
  /* ===== v1.23: montar um caderno novo a partir de PDFs do TEC =====
     srcs = [{name, blobId}] (PDFs guardados como blob). Junta as questões, tira repetidas (id do TEC), embaralha (ou mantém a
     ordem de `keep` = {id: número}), aplica o filtro ('all' | 'new' = nunca respondidas | 'newwrong' = nunca respondidas ou a
     última resposta errada/com dúvida) e gera um PDF: cada questão recortada do original (embedPage, continua vetor) com uma
     faixa de cabeçalho própria (número · assunto · banca) e o número novo por cima do antigo. Devolve {bytes, tec} — tec já
     com os retângulos no PDF novo (não precisa reconhecer de novo). */
  async build(srcs, { filter = 'all', keep = null, mats = null, skip = null, only = null, cap = null, order = 'mix', sp = 'none', notes = null, group = true, regroup = false, focus = false, bank = false, ex = null, pref = null, fresh = null, cur = null, hand = null, first = null, hold = 0, wt = null } = {}, onStep = () => {}) {
    const lib = await PdfCache.loadLib(), PL = await loadPdfLib(), out = await PL.PDFDocument.create(), seen = this.seen();
    const font = await out.embedFont(PL.StandardFonts.Helvetica), bold = await out.embedFont(PL.StandardFonts.HelveticaBold);
    const items = [], byId = new Set(), FA = [], addQ = new Set(); /* addQ = ids lidos nos PDFs que chegam agora (si >= hold): é deles que saem os números do aviso */ /* FA = ids da aula posta na frente, na ordem dela */
    for (let si = 0; si < srcs.length; si++) {
      const S0 = srcs[si], blob = await Store.getBlob(S0.blobId); if (!blob) throw new Error(`o PDF "${S0.name}" não está mais no aparelho`);
      const buf = await blob.arrayBuffer(), est = S0.kind === 'estr' && typeof Estr !== 'undefined'; let R;
      if (est) { R = await Estr.read(S0, (m) => { const r = /(\d+)\s*de\s*(\d+)/.exec(m || ''); onStep(m, (0.5 * (si + (r ? +r[1] / +r[2] : 0))) / srcs.length); }); if (!Object.keys(R.q).length) throw new Error(`não achei a lista de questões na aula "${S0.name}"`); } /* v1.79: aula do Estratégia (texto lido com cache) */
      else { const doc = await lib.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise, pages = [];
        for (let i = 0; i < doc.numPages; i++) { onStep(`Lendo ${S0.name}: página ${i + 1} de ${doc.numPages}`, (0.5 * (si + (i + 1) / doc.numPages)) / srcs.length); /* v2.18.2: fração da tarefa inteira (ler = 0–50%) */ pages.push({ pg: i, lines: await PdfFind.pageLines(await doc.getPage(i + 1)) }); }
        R = this.parse(pages, true); doc.destroy && doc.destroy(); if (!Object.keys(R.q).length) throw new Error(`"${S0.name}" não parece um caderno impresso do TEC (precisa do cabeçalho "Com matéria e assunto")`); }
      const pdl = await PL.PDFDocument.load(buf, { ignoreEncryption: true });
      for (const [num, q] of Object.entries(R.q)) {
        if (hold && si >= hold) addQ.add(q.id);
        if (first && est && S0.note === first.note) FA.push(q.id);
        /* v2.76.0: hold = nº de PDFs que já estavam; o que é deles e não está no caderno (tirado pelo foco, pelo filtro…) não volta ao trazer outra aula ou PDF */
        if (si < hold && cur && !cur.has(q.id) && !seen.has(q.id) && !(skip && skip.has(q.id)) && !(ex && ex.some((x) => x.q.id === q.id)) && !(wt && wt.includes(q.id))) continue; /* wt = T.wt: as que só esperavam a leitura, essas voltam (v2.101.0) */
        if (byId.has(q.id)) continue; byId.add(q.id); items.push({ q, num, g: R.gab[num] || null, R, pdl, si, sname: S0.name }); }
    }
    /* v2.40.0: a mesma questão entra uma vez só (Estr.twins; antes só com o fim do enunciado idêntico). Fora do caderno de erros: se uma
       das gêmeas já foi respondida, só ela conta; se foi tirada (skip) ou feita à mão na aula (ex), saem todas; senão fica a que já está
       no caderno (only), a que tem escrita (pref) ou a do TEC. `twOut` = as que saíram por skip/ex (vão para note.tecDrop). */
    const TW = typeof Estr !== 'undefined' ? Estr.twins([...items.map((it) => ({ q: it.q, g: it.g })), ...(ex || [])]) : new Map(), twDrop = new Set(), twOut = new Set();
    if (TW.size && !bank) { const byQ = new Map(items.map((it) => [it.q.id, it])), exI = new Set((ex || []).map((x) => x.q.id));
      for (const ids of new Set(TW.values())) { const M = ids.filter((id) => byQ.has(id)); if (!M.length) continue; const S = M.filter((id) => seen.has(id)).sort((a, b) => seen.get(b).t - seen.get(a).t);
        const byX = ids.some((id) => exI.has(id)), byS = ids.some((id) => skip && skip.has(id)), sk = (id) => !!skip && skip.has(id);
        if (!S.length && (byX || byS)) { for (const id of M) if (!exI.has(id) && !sk(id) && (byX || !(cur && cur.has(id)))) { twDrop.add(id); twOut.add(id); } if (!byX) { const C = M.filter((id) => !twDrop.has(id) && !sk(id)); for (const id of C.slice(1)) twDrop.add(id); } continue; } /* cur = já no caderno: só sai se foi feita na aula */
        const inn = (id) => (only && only.has(id) ? 4 : 0) + (pref && pref.has(id) ? 2 : 0) + (byQ.get(id).q.est ? 0 : 1), rep = (S.length ? S.find((id) => only && only.has(id)) || S[0] : [...M].sort((a, b) => inn(b) - inn(a))[0]);
        for (const id of M) if (id !== rep) twDrop.add(id); } }
    /* v1.27: 'redo' = última resposta errada ou com dúvida (caderno de erros); 'everwrong' = já errou alguma vez */
    const ever = new Set(); if (filter === 'everwrong') for (const x of (StudyTimer.log && StudyTimer.log.qa) || []) if (x[6] === 'tec' && x[8] && !x[1]) ever.add(x[8]);
    const stOk = ({ q }) => { const s = seen.get(q.id); return filter === 'new' ? !s : filter === 'newwrong' ? !s || !s.ok || s.d : filter === 'redo' ? this.revDue(q.id) /* v1.84: revisão espaçada */ : filter === 'everwrong' ? ever.has(q.id) || (!!s && !!s.d) : true; };
    const matCount = {}; for (const it of items) if (stOk(it)) matCount[it.q.mat || '—'] = (matCount[it.q.mat || '—'] || 0) + 1; /* v1.26: matérias (para os chips do caderno de erros), já com o filtro de situação */
    /* fresh = ids respondidos NESTE caderno: as já respondidas antes, que voltaram ao importar um PDF (até a v2.39), saem */
    /* v2.40.1: hand = ids respondidos aqui; as da própria aula feitas à mão no PDF dela (ex) saem também e não voltam */
    if (hand) { const E = new Set((ex || []).map((x) => x.q.id)); for (const it of items) if (E.has(it.q.id) && !hand.has(it.q.id)) { twDrop.add(it.q.id); twOut.add(it.q.id); } }
    if (fresh) for (const it of items) if (seen.has(it.q.id) && !fresh.has(it.q.id)) twDrop.add(it.q.id);
    let list = items.filter((it) => { if (twDrop.has(it.q.id) || (skip && skip.has(it.q.id))) return false; if (focus && typeof PFoco !== 'undefined' && PFoco.of(it.q).off) return false; /* v2.10.1 */ if (only && !only.has(it.q.id)) return false; if (mats && mats.length && !mats.includes(it.q.mat || '—')) return false; return stOk(it); });
    /* v2.101.0: as que cobram o que ele ainda não leu esperam (Guia.wait). Nunca sai a respondida, a que tem escrita nem a trazida à mão */
    let held = 0; const WT = new Set(wt || []); if (!bank && typeof Guia !== 'undefined') { const W = Guia.wait(srcs); if (W.size) { const n0 = list.length; list = list.filter((it) => !W.has(it.q.id) || seen.has(it.q.id) || (pref && pref.has(it.q.id)) || !WT.add(it.q.id)); held = n0 - list.length; } for (const it of list) WT.delete(it.q.id); }
    if (TW.size && bank) { const G = new Set(); list = list.filter((it) => { const g = TW.get(it.q.id); if (!g) return true; if (G.has(g)) return false; G.add(g); return true; }); } /* v2.40.0: no caderno de erros, uma de cada */
    if (cap != null && filter === 'redo' && list.length > cap) { const RV = this.rev(), du = (it) => (RV.get(it.q.id) || {}).due || 0; list = list.sort((a, b) => du(a) - du(b)).slice(0, Math.max(0, cap)); } /* v2.28.0: cota do dia, as mais antigas primeiro */
    if (keep) list.sort((a, b) => (keep[a.q.id] || 1e9) - (keep[b.q.id] || 1e9)); else if (order === 'prio' && typeof PFoco !== 'undefined') list = PFoco.order(list); /* v2.10.0: mais estrelas primeiro, fora do foco no fim */ else if (order === 'seq') list.sort((a, b) => a.si - b.si || +a.num - +b.num); /* v1.37: em ordem = a ordem dos PDFs (os novos no fim) e a de dentro de cada um */ else for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    const twIn = [...twDrop].filter((id) => (only ? only.has(id) : keep && keep[id])); if (keep && (twIn.length || held)) keep = Object.fromEntries(list.map((it, i) => [it.q.id, i + 1])); /* saíram repetidas: números em sequência */
    if (!keep && order !== 'seq' && order !== 'prio') this.spreadHi(list); /* v1.49: PF/PRF espalhadas pelo caderno */
    /* v2.76.0: "Fazer agora" — as questões de uma aula vêm antes das outras, na ordem da aula (first = {note, name, ids}). A gêmea do TEC conta como da aula. */
    let fst = null; if (first && !bank) { const pos = new Map(); FA.forEach((a, i) => { for (const id of [a, ...(TW.get(a) || [])]) if (!pos.has(id)) pos.set(id, i); }); const F = new Set([...(first.ids || []), ...pos.keys()]);
      const A = list.filter((it) => F.has(it.q.id)); fst = A.length ? { note: first.note, name: first.name, ids: A.map((it) => it.q.id) } : null; if (!keep && fst) list = [...A.sort((a, b) => (pos.get(a.q.id) ?? 1e9) - (pos.get(b.q.id) ?? 1e9)), ...list.filter((it) => !F.has(it.q.id))]; }
    /* v1.68: questões com o MESMO enunciado (só muda o item final) ficam em sequência; as seguintes mostram só o item */
    const SG = group ? this.stemGroups(list) : new Map(); if (SG.size && !keep) list = this.groupOrder(list, SG);
    else if (SG.size && regroup) { const L2 = this.groupOrder(list, SG); if (L2.some((it, i) => it !== list[i])) { list = L2; keep = Object.fromEntries(list.map((it, i) => [it.q.id, i + 1])); } } /* v1.82: atualização com grupos novos — junta os itens e renumera na ordem de agora */
    const gOf = (k) => (k >= 0 && k < list.length ? SG.get(list[k]) : null) || null;
    if (!list.length) return { matCount, n: 0, empty: true, added: addQ.size, held };
    const ansi = (t) => String(t || '').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
    const fit = (t, f, sz, w) => { t = ansi(t); if (f.widthOfTextAtSize(t, sz) <= w) return t; while (t.length > 3 && f.widthOfTextAtSize(t + '...', sz) > w) t = t.slice(0, -1); return t + '...'; };
    const roll = true, K = 0.75, M = 26, TOP = roll ? 6 : 24; /* v1.84: rolo contínuo — uma folha por questão, da altura do cartão */
    /* v2.35.0: folha contínua (protótipo W) — sem caixa: linha fina entre as questões, número em pastilha, assunto em negrito, fonte embaixo,
       botões altos. As partes vivas (estrelas, ⋮, Dúvida, Rascunho, resultado…) são o cartão da TecUI por cima. HDB = altura do cabeçalho
       do caderno de erros na 1ª folha. */
    const HDB = bank ? 100 : 0, BH = 28, BW = 74, INK = PL.rgb(0.12, 0.16, 0.2), SUB = PL.rgb(0.36, 0.42, 0.45), TEAL = PL.rgb(0.11, 0.42, 0.502), PALE = PL.rgb(0.886, 0.937, 0.949), BTN = PL.rgb(0.933, 0.945, 0.949), HAIR = PL.rgb(0.875, 0.898, 0.91), t0 = (k) => TOP + (k === 0 ? HDB : 0);
    const when = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), RVB = bank ? this.rev() : null, lastErr = new Map(); if (bank) for (const x of (StudyTimer.log && StudyTimer.log.qa) || []) if (x[6] === 'tec' && x[8] && !x[1]) lastErr.set(x[8], Math.max(lastErr.get(x[8]) || 0, x[0]));
    const srcTxt = (q) => { const L = this.bancaShort(q.banca).split(' · '); if (!bank) return L.join(', '); const r = RVB.get(q.id), e = lastErr.get(q.id), o = L[1] || L[0]; return o + (e ? `, errada em ${when(e)}${r && r.nE > 1 ? `, ${r.nE} vezes` : ''}` : r ? `, certa com dúvida em ${when(r.t)}` : ''); };
    /* cabeçalho da questão: devolve a altura e, se `at` != null, desenha a partir dali */
    const head = (lab, q, at) => {
      const nW = bold.widthOfTextAtSize(lab, 10.5), bW = Math.max(22, nW + 13), tx = M + bW + 10, txW = cwPt - bW - 10 - 82;
      const cut = (t, f, sz, w, max) => { const L = []; let c = ''; for (const wd of ansi(t).split(/\s+/).filter(Boolean)) { const tt = c ? c + ' ' + wd : wd; if (!c || f.widthOfTextAtSize(tt, sz) <= w) c = tt; else { L.push(c); c = wd; } } if (c) L.push(c); if (L.length > max) L.splice(max - 1, L.length, fit(L.slice(max - 1).join(' '), f, sz, w)); return L.map((l) => fit(l, f, sz, w)); };
      const A = cut(q.ass || q.mat || '', bold, 9.5, txW, 2), B = cut(srcTxt(q), font, 8.5, txW, 2), h = 14 + Math.max(24, A.length * 12 + B.length * 11.5) + 9; if (at == null) return { h };
      const by = at + 14, H1 = H; page.drawSvgPath(RR(0, 0, bW, 22, 11), { x: M, y: H1 - by, color: PALE }); page.drawText(lab, { x: M + (bW - nW) / 2, y: H1 - by - 14.8, size: 10.5, font: bold, color: TEAL });
      let ly = by + 8.6; for (const l of A) { page.drawText(l, { x: tx, y: H1 - ly, size: 9.5, font: bold, color: INK }); ly += 12; } for (const l of B) { page.drawText(l, { x: tx, y: H1 - ly + 0.2, size: 8.5, font, color: SUB }); ly += 11.5; }
      return { h, nr: [pgN, U(M), U(by), U(bW), 29.3], hy: U(by + 11) };
    };
    const hair = (at) => { if (pgN > 0) page.drawLine({ start: { x: M, y: H - at }, end: { x: M + cwPt, y: H - at }, thickness: 0.7, color: HAIR }); };
    /* botão de resposta (pílula cinza); a TecUI pinta por cima a mesma pílula já com a resposta */
    const pillB = (lab, x0, y0, w = BW) => { const tw = bold.widthOfTextAtSize(lab, 11); page.drawSvgPath(RR(0, 0, w, BH, BH / 2), { x: x0, y: H - y0, color: BTN }); page.drawText(lab, { x: x0 + (w - tw) / 2, y: H - y0 - BH / 2 - 3.9, size: 11, font: bold, color: INK }); return [pgN, U(x0), U(y0), U(w), U(BH), 1]; };
    /* largura útil: a do original (margem esquerda do número espelhada) */
    const lxOf = (q) => (q.est ? q.x : q.nr[1]), wOf = new Map(), cwPt = Math.max(...list.map((it) => { /* v2.10.2: largura pela MAIOR entre as origens (antes só a 1ª questão: com a prioridade, uma aula do Estratégia na frente cortava o fim das linhas do TEC) */ const k = it.pdl, lf = Math.max(8, lxOf(it.q) - 8), ky = lf; let m = wOf.get(k); if (!m) wOf.set(k, (m = new Map())); if (!m.has(ky)) m.set(ky, it.pdl.getPage((it.q.pre || it.q.nr || it.q.top)[0]).getSize().width - 2 * lf * K); return m.get(ky); }), ...list.map((it) => (it.q.est && it.q.rx ? Math.ceil((it.q.rx - it.q.x + 18) * K) : 0))) /* v1.80.2: a aula do Estratégia não perde o fim das linhas */, W = cwPt + 2 * M, H0 = Math.round(W * 1.414); let H = H0;
    /* v1.39: rascunho embaixo de cada questão — espaço quadriculado fixo (pt) logo depois do cartão */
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
      /* v2.35.0: cabeçalho, enunciado comum, abas dos itens (TecUI), item da vez, botões — sem quadro */
      const lab = nums.length === 1 ? nums[0] : `${nums[0]} a ${nums[nums.length - 1]}`, tTop = t0(k), hH = head(lab, q0).h, per = Math.max(1, Math.floor(cwPt / 43)), rows = Math.ceil(nums.length / per), TBH = rows * 36 + 6;
      const gH = tTop + hH + stemH + 8 + TBH + itH + 10 + BH + 14; newPage(gH); const gid = nums[0];
      const clip = async (it, P, yy, cover) => { const left = Math.max(8, lxOf(it.q) - 8); for (const [pg, u, v] of P) { const sp0 = it.pdl.getPage(pg), Hs = sp0.getSize().height, emb = await embOf(it.pdl, pg), hp = (v - u) * K, by = H - yy - hp;
        page.pushOperators(PL.pushGraphicsState(), PL.rectangle(M, by, cwPt, hp), PL.clip(), PL.endPath()); page.drawPage(emb, { x: M - left * K, y: by - (Hs - v * K) }); page.pushOperators(PL.popGraphicsState());
        if (cover && pg === cover[0] && cover[2] >= u && cover[2] <= v) page.drawRectangle({ x: (M / K + cover[1] - left) * K - 1, y: H - (yy / K + cover[2] - u + cover[4]) * K, width: cover[3] * K + (it.q.est ? 0.8 : 3), height: cover[4] * K, color: PL.rgb(1, 1, 1) });
        (vis[pgN] = vis[pgN] || []).push([it.si, pg, u, v, left, U(yy)]); yy += hp; } };
      /* uma página por item (o 1º no lugar; os outros no fim do PDF, trocados pelas abas): enunciado igual, recorte do item */
      const draw = async (i) => {
        const it = mem[i]; if (k > 0) hair(TOP); const hd = head(lab, q0, tTop), sy = tTop + hH; await clip(f0, stemP, sy, q0.nr);
        const by0 = sy + stemH + 8, iy = by0 + TBH; await clip(it, itP[i], iy, it.q.est ? it.q.nr : null); /* v1.82: na aula o item pode começar na linha do número: some como nos cartões */
        const rowY = iy + itH + 10, cB = pillB('Certo', M, rowY), eB = pillB('Errado', M + BW + 8, rowY);
        return { cB, eB, rw: U(rowY), nr: hd.nr, hy: hd.hy, box: [pgN, U(M - 8), U(by0), U(cwPt + 16), U(gH - by0)], ty: U(by0), per, top: [pgN, U(tTop)], st: [U(sy), U(sy + stemH)], it: [U(iy), U(iy + hOf(itP[i]))] };
      };
      const G = await draw(0);
      mem.forEach((it, i) => { const n = nums[i]; tq[n] = { bot: G.box[2] + G.box[4], id: it.q.id, banca: it.q.banca, mat: it.q.mat, ass: it.q.ass, c: G.cB, e: G.eB, btn: 1, nr: G.nr, hy: G.hy, top: G.top, hd: null, on: it.num, gid, rw: G.rw, st: G.st }; { const qt = Tec.qTerms(it.q.ln); if (qt) tq[n].qt = qt; } if (it.q.est) { Object.assign(tq[n], { est: 1, md: it.q.md, src: it.si }); if (Estr.noText(it.q)) tq[n].nx = 1; if (it.q.cm) { tq[n].cm = it.q.cm; tq[n].cl = it.q.cl; } } gab[n] = it.g; });
      GB[gid] = { items: nums, box: G.box, ty: G.ty, per: G.per, st: G.st, it: [G.it], var: [G.box[0]] };
      grpJobs.push({ gid, draw, m: mem.length, h: gH });
      y = H; return j;
    };
    const GB = {};
    for (let k = 0; k < list.length; k++) {
      if (gOf(k)) { const r = await grpPage(k); if (r) { k = r - 1; continue; } } /* v1.69.2: página do grupo (v1.70.1: PDF, uma página por item) */
      const { q, num, g, R, pdl } = list[k], n = keep ? String(keep[q.id] || k + 1) : String(k + 1); if (k % 10 === 0) onStep(`Montando a questão ${k + 1} de ${list.length}`, 0.5 + (0.5 * k) / list.length); /* montar = 50–100% */
      const PH = (pg) => pdl.getPage(pg).getSize().height / K, pm = (pg) => R.pm[pg] || { hb: 0, ft: PH(pg) }, { ft: ftOf, hb: hbOf } = tight(q, PH, pm);
      const gr = gOf(k), gIn = !!gr && gOf(k - 1) === gr, cutL = gIn ? cutOf(gr, list[k]) : null; /* v1.68: no meio do grupo, o recorte começa no item */
      if (gr && !gIn) gr.n0 = keep ? String(keep[q.id] || k + 1) : String(k + 1);
      const a = cutL ? [cutL[0], 0, cutL[2] + 6] : startOf(q), z = q.e || q.end || a, y0 = a[2] - 6, y1 = (q.e ? z[2] + z[4] : z[1]) + 7, parts = [];
      if (a[0] === z[0]) parts.push([a[0], y0, y1]); else { parts.push([a[0], y0, ftOf(a[0])]); for (let pg = a[0] + 1; pg < z[0]; pg++) parts.push([pg, hbOf(pg), ftOf(pg)]); parts.push([z[0], hbOf(z[0]), y1]); } if (q.est) for (let i = parts.length - 1; i >= 0; i--) if (parts.length > 1 && parts[i][2] - parts[i][1] <= 0.5) parts.splice(i, 1); /* v1.82: pedaço vazio (sobra da troca de página) */
      /* v1.40: nota da dúvida (caderno de erros) — caixa âmbar arredondada entre o cabeçalho e o enunciado, cresce com o texto */
      const nt = notes && notes[q.id], noteH = nt ? 22 : 0; /* v1.40.1: só uma faixa para a pílula recolhida (ela é item do app, abre por cima) */
      const left = Math.max(8, lxOf(q) - 8), ROW = q.est ? BH + 10 : 0, yTop = t0(k), hH = head(n, q).h, stemH = parts.reduce((s2, [, u, v]) => s2 + (v - u) * K, 0);
      const cardH = hH + (noteH ? noteH + 8 : 0) + stemH + ROW + 14; newPage(yTop + cardH); hair(TOP); const hd = head(n, q, yTop), badge = hd.nr;
      y = yTop + hH; let ntAt = null; if (nt) { ntAt = [pgN, U(M), U(y)]; y += noteH + 8; } const sy0 = y;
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
      let cB = put(q.c), eB = put(q.e), alts = null, yQ = y, rw = null; /* yQ = fim do enunciado; rw = topo da linha dos botões */
      if (ROW) { /* v1.79: aula do Estratégia — a lista não tem Certo/Errado: botões desenhados embaixo do recorte */
        const by0 = y + 6;
        if (q.md === 'ae') { alts = {}; let bx = M; for (const L of q.al || ['A', 'B', 'C', 'D', 'E']) { alts[L] = pillB(L, bx, by0, 38); bx += 46; } }
        else if (q.md) { cB = pillB('Certo', M, by0); eB = pillB('Errado', M + BW + 8, by0); }
        rw = by0; y += ROW; }
      if (!ROW && cB && eB && cB[0] === eB[0]) {
        const x0 = cB[1], y0 = cB[2], hh = eB[2] + eB[4] - y0; page.drawRectangle({ x: x0 * K - 2, y: H - (y0 + hh) * K - 1, width: Math.max(cB[3], eB[3]) * K + 4, height: hh * K + 2, color: PL.rgb(1, 1, 1) });
        const by0 = Math.max(y0 * K, (y0 + hh / 2) * K - BH / 2 + 2); yQ = y0 * K; rw = by0; cB = pillB('Certo', M, by0); eB = pillB('Errado', M + BW + 8, by0);
      }
      tq[n] = { bot: Math.round((yTop + cardH) / K * 10) / 10, id: q.id, banca: q.banca, mat: q.mat, ass: q.ass, c: cB, e: eB, btn: cB && cB[5] ? 1 : 0, nr, top: [pgN, Math.round(yTop / K * 10) / 10], hd: null, hy: hd.hy, st: [U(sy0), U(yQ)], on: num }; if (rw != null) tq[n].rw = U(rw); { const qt = Tec.qTerms(q.ln); if (qt) tq[n].qt = qt; } if (ntAt) { tq[n].why = nt; tq[n].nt = ntAt; tq[n].nw = Math.round(cwPt / K); } if (gr) tq[n].g = gr.n0; if (q.est) { Object.assign(tq[n], { est: 1, md: q.md, src: list[k].si }); if (Estr.noText(q)) tq[n].nx = 1; /* v2.43.1: o texto não veio na aula */ if (alts) tq[n].alts = alts; if (q.cm) { tq[n].cm = q.cm; tq[n].cl = q.cl; } } if (Tec._dbg) tq[n]._d = { parts, src: [q.nr, q.c, q.e], map: JSON.parse(JSON.stringify(map)) };
      gab[n] = g;
    }
    for (const J of grpJobs) for (let i = 1; i < J.m; i++) { newPage(J.h); const g2 = await J.draw(i); GB[J.gid].var[i] = g2.box[0]; GB[J.gid].it[i] = g2.it; } /* v1.70.1: páginas dos outros itens no fim (a nota não as mostra) */
    return { matCount, held, bytes: await out.save(), groups: Object.keys(GB).length, tec: { ...(WT.size ? { wt: [...WT] } : {}), v: 3, roll: roll ? 1 : 0, rf1: 1, bh: HDB ? U(HDB) : 0, hv: this.HV, ev: this.EV, dv: this.DV, sp, grp: !!group, gbx: GB, gv: 2, built: 1, gab, q: tq, ans: {}, d: {}, gb: null, vis, mx: M / K, cw: Math.round(cwPt / K * 10) / 10, srcs: srcs.map((x) => { const o = { name: x.name, blobId: x.blobId }; if (x.at) o.at = x.at; if (x.kind) { o.kind = x.kind; if (x.mat) o.mat = x.mat; if (x.note) o.note = x.note; } return o; }) }, total: items.length, n: list.length, added: addQ.size, twIn, twOut: [...twOut], fst };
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
    if (!open) return this.pill(x, y, 'Sua dúvida  ▾', 'amber', { tqn: num, open: 0 });
    return { id: uid(), type: 'text', x: x + 7, y: y + 4, w: (q.nw || 500) - 14, text: 'Sua dúvida:  ' + q.why + '   ▴', size: 11, color: '#7a5200', bg: '#fdf3da', frame: { color: '#f0d9a0', w: 0.8, r: 9, pad: 7 }, tqn: num, open: 1 };
  },
  noteEls(T, pages) {
    for (const [num, q] of Object.entries(T.q)) { if (!q.why || !q.nt) continue; const pg = pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === q.nt[0]); if (pg) pg.elements.push(this.noteEl(q, num, false)); }
  },
  toggleNote(note, page, e) {
    const q = note.tec.q[e.tqn]; if (!q || !q.nt) return; const m = this.noteEl(q, String(e.tqn), !e.open); m.id = e.id;
    Editor.recReplace(page, e, m); const op = Editor.curOp; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); Editor.markChanged();
  },
  /* v1.39: tamanhos do rascunho embaixo (pt do PDF; página ~842 pt de altura) */
  spOf(T) { return (T && T.sp) || 'none'; }, /* v1.39.1: padrão sem rascunho; cada caderno guarda o seu (T.sp) */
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
      H = Progress.open('Montando o caderno de erros', { mini: true, unit: 'passos', phase: 'Juntando os cadernos do TEC' }); /* v2.7.0 */ const srcs = await this.bankSources(); if (!srcs.length) { H.close(); toast('Nenhum caderno do TEC ainda — importe ou abra um PDF do TEC primeiro', 4000); return; }
      const EC = this.errCap(), R = await this.build(srcs, { filter: pick ? 'all' : 'redo', only: pick ? pick.ids : null, cap: pick ? null : EC.cap, skip: srcs.drop, notes: this.noteMap(), order: this.bankOrd(), bank: true }, this.prog(H).step); if (R.empty) { H.close(); toast('Nenhum erro para refazer nos cadernos do TEC', 3500); return; }
      const note = await this.makeNote(R, 'Caderno de erros', folder); this.noteEls(note.tec, note.pages);
      note.bank = { mats: null, st: 'redo', all: pick ? {} : R.matCount, ink: {}, day: StudyTimer.dayKey(Date.now()), ...(pick ? { ass: pick.name } : {}) }; await Store.putNote(note); Store.settings.tecErrNote = note.id; Store.saveSettings(); H.ok(pick ? `${pick.name}: ${R.n} para refazer` : this.errMsg(R.n, EC));
      if (typeof Library !== 'undefined') Library.render(); App.openNote(note.id);
    } catch (e) { logError(e, 'caderno de respostas'); if (H) H.fail('Não deu para montar. ' + whyMsg(e)); else toast('Não deu para montar. ' + whyMsg(e), 6000); }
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
      H = Progress.open('Montando o caderno de erros', { mini: true, unit: 'passos', phase: 'Juntando os cadernos do TEC' }); const srcs = await this.bankSources(); /* v2.7.0 */
      const EC = st === 'redo' ? this.errCap() : { cap: null }, HP = this.prog(H), R = await this.build(srcs, { filter: pick ? 'all' : st, only: pick ? pick.ids : null, cap: pick ? null : EC.cap, mats, skip: srcs.drop, sp: this.spOf(T), notes: this.noteMap(), order: this.bankOrd(), bank: true }, HP.step);
      if (R.empty) { if (!pick) B.all = R.matCount; await Store.putNote(note); H.close(); toast('Nenhuma questão nesse filtro', 3500); return; }
      const oldBlob = T.blob, file = new File([R.bytes], 'caderno.pdf', { type: 'application/pdf' }), pages = this.trimVar(await importPdfFile(file, HP.pdf), R.tec);
      const T2 = { ...R.tec, blob: pages[0].pdf.blobId };
      try { this.inkRemap(T, T2, ink, pages); } catch (e) { logError(e, 'escrita do grupo'); }
      this.inkPlace(pages, T2, ink, T); this.rollPost(T2, pages, T); this.keepScratch(note.pages, pages); this.fitScratch(pages); this.noteEls(T2, pages);
      if (loose.length && pages[0]) pages[0].elements.push(...loose);
      if (typeof NatPdf !== 'undefined' && NatPdf.on() && pages[0] && pages[0].pdf) { H.set({ phase: 'Preparando o PDF nativo' }); await NatPdf.push(pages[0].pdf.blobId); } /* v2.19 */ await Editor.close();
      note.pages = pages; note.tec = T2; note.bank = { mats: mats && mats.length ? mats : null, st, all: pick ? B.all || {} : R.matCount, ink: {}, day: StudyTimer.dayKey(Date.now()), ...(pick ? { ass: pick.name } : {}) }; this.reg(note);
      await Store.putNote(note); this.dropOld(oldBlob, note.id);
      App._busy = false; await App.openNote(note.id); H.ok(pick ? `${pick.name}: ${R.n} para refazer` : st === 'redo' ? this.errMsg(R.n, EC) : `${R.n} questões no caderno de erros`);
    } catch (e) { logError(e, 'remontar caderno de respostas'); if (H) H.fail('Não deu para remontar. ' + whyMsg(e)); else toast('Não deu para remontar. ' + whyMsg(e), 6000); }
    finally { this._mounting = false; }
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
      if (!fq && p.pdfH && p.xc && b.y >= p.pdfH + p.xc - 1) off -= p.xc; /* fq = escrita guardada: já sem a faixa do resultado (v2.35.0) */ /* v1.84: rascunho embaixo do comentário aberto */
      const ne = transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy: off - own.q.top[1] }); ne._ow = own.q.id; Object.defineProperty(ne, '_ab', { value: { pi: p.pdf ? p.pdf.index : null, dy: off - own.q.top[1] }, enumerable: false, configurable: true }); /* v1.69.2: onde estava (para o inkRemap) */
      if (!T.roll && own.q.gid) { const G = T.q[own.q.gid], sp = G && G.sp; if (sp && p.pdf && p.pdf.index === sp[0] && b.y >= sp[1] - 2) Object.defineProperty(ne, '_sr', { value: b.y - sp[1], enumerable: false, configurable: true }); } /* v1.84.1: estava no rascunho da página do grupo — no rolo vai para a mesma distância do rascunho novo */
      if (T.roll && p.pdfH && b.y >= p.pdfH + (fq ? 0 : p.xc || 0) - 1) Object.defineProperty(ne, '_sr', { value: b.y - p.pdfH - (fq ? 0 : p.xc || 0), enumerable: false, configurable: true }); /* v2.35.0: distância até o começo do rascunho (não depende da altura da questão) */
      (byId[own.q.id] = byId[own.q.id] || []).push(ne); };
    note.pages.forEach((p, pi) => { for (const e of p.elements) take(p, pi, e); });
    for (const [n, els] of Object.entries(T.gink || {})) { const q = T.q[n], B = q && q.gid && T.gbx && T.gbx[q.gid], pi = B ? pgOf(B.box[0]) : -1; if (pi < 0) continue; for (const e of els) { toPts32(e); take(note.pages[pi], pi, e, q); } } /* v1.84: escrita guardada dos itens que não estão na tela */
    return { byId, loose };
  },
  /* v1.69.2: escrita de questões em grupo (antes ou depois) segue o TRECHO do PDF de origem em que estava (vis: [si, pg, u, v, left, y]),
     não o topo do cartão — o enunciado muda de lugar na página do grupo. Sem trecho (margem, cabeçalho, rascunho): anda junto com o
     traço mapeado mais perto da mesma questão/grupo; sem nenhum, fica na regra antiga (topo). Coloca direto em `pages`. */
  inkRemap(T, T2, byId, pages) {
    const mdx = this.mxDx(T, T2), X = (e) => (e._sr != null ? 0 : mdx); /* v2.35.0: a margem mudou, o risco segue a palavra */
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
      pages[k].elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: X(e), dy: yy - cyA - ab.dy })); n++; return true; };
    /* início do recorte (1ª faixa do PDF de origem) do cartão: o enunciado é o mesmo texto, então a distância até ele se mantém */
    const v0 = (Tx, pi, y0) => { let best = null; for (const v of (Tx.vis || {})[pi] || []) if (v[5] >= y0 - 0.5 && (!best || v[5] < best[5])) best = v; return best ? best[5] : null; };
    const stemAnchor = (o, nq, ab, cyA, e) => { const a0 = v0(T, ab.pi, o.top[1]), a1 = nq.top && v0(T2, nq.top[0], nq.top[1]), pg = nq.top && pageAt(nq.top[0]); if (a0 == null || a1 == null || !pg) return false;
      pg.elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: X(e), dy: a1 + (cyA - a0) - cyA - ab.dy })); n++; return true; };
    for (const [id, els] of Object.entries(byId)) {
      const o = oldQ[id], nq = newQ[id]; if (!o || !nq || !((o.g || o.gid) || nq.gid)) continue;
      const keep2 = [];
      for (const e of els) { const ab = e._ab, b = ab && ab.pi != null && elBBox(e); if (!b) { keep2.push(e); continue; } const cyA0 = b.y + b.h / 2 - ab.dy, bx = boxOf(o);
        if (bx && ab.pi === bx[0] && cyA0 >= bx[2] - 2 && anchor(o, nq, ab, cyA0, e)) continue;
        if (!bx && o.c && ab.pi === o.c[0] && cyA0 >= o.c[2] - 2 && anchor(o, nq, ab, cyA0, e)) continue; /* abaixo dos botões (rascunho) de um cartão comum que entra num grupo */
        if (bx && ab.pi === bx[0] && cyA0 < bx[2] && !(() => { const s1 = fwd(ab.pi, cyA0); return s1 && back(s1); })() && stemAnchor(o, nq, ab, cyA0, e)) continue; /* enunciado que veio de outro trecho (o item de cima saiu) */
        const cyA = cyA0, s0 = fwd(ab.pi, cyA), t = s0 && back(s0), pg = t && pageAt(t.pi);
        if (pg) { pg.elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: X(e), dy: t.cy - cyA - ab.dy })); (done.get(gk(id)) || done.set(gk(id), []).get(gk(id))).push({ pi: ab.pi, cy: cyA, tpi: t.pi, d: t.cy - cyA }); n++; }
        else left.push({ id, e, ab, cyA }); }
      byId[id] = keep2;
    }
    for (const x of left) { const M = done.get(gk(x.id)) || []; let best = null; for (const m of M) { const dd = (m.pi === x.ab.pi ? 0 : 1e5) + Math.abs(m.cy - x.cyA); if (!best || dd < best.dd) best = { ...m, dd }; }
      const pg = best && pageAt(best.tpi); if (pg) { pg.elements.push(transformEl(x.e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: X(x.e), dy: best.d - x.ab.dy })); n++; } else byId[x.id].push(x.e); }
    return n;
  },
  /* põe a escrita guardada (y relativo) no cartão novo; se passar do fim da página, continua na(s) seguinte(s) */
  mxDx(T, T2) { return T && T.built && T2 && T2.mx && T.q && Object.keys(T.q).length ? T2.mx - (T.mx || 88 / 3) : 0; },
  inkPlace(pages, T2, byId, T) {
    const old = {}, mdx = this.mxDx(T, T2), v0 = (Tx, q) => { let y = null; for (const v of (Tx.vis || {})[q.top[0]] || []) if (v[5] >= q.top[1] - 0.5 && (y == null || v[5] < y)) y = v[5]; return y == null ? null : y - q.top[1]; }; if (T) for (const q of Object.values(T.q || {})) old[q.id] = q;
    for (const q of Object.values(T2.q)) { const els = byId[q.id]; if (!els || !q.top) continue; let pi = q.top[0]; if (!pages[pi]) continue;
      if (T2.roll) { /* v1.84: tudo na folha da questão. v2.35.0: o risco no enunciado e nos botões fica em cima do mesmo lugar, mesmo que o desenho da questão tenha mudado */
        const o = old[q.id], P = pages[pi], a0 = o && o.top ? v0(T, o) : null, a1 = v0(T2, q), ds = a0 != null && a1 != null ? a1 - a0 : 0, oc = o && o.c && !o.gid ? o.c[2] - o.top[1] : null, dc = oc != null && q.c && !q.gid ? q.c[2] - q.top[1] - oc : ds;
        for (const e of els) { const b = elBBox(e), sr = e._sr != null && P.pdfH && b; P.elements.push(transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: sr || !o ? 0 : mdx, dy: sr ? P.pdfH + e._sr - b.y : q.top[1] + (b && oc != null && b.y + b.h / 2 >= oc - 2 ? dc : ds) })); } continue; }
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
    try { const id = await this.qbook(f); if (typeof Library !== 'undefined' && Editor && !Editor.note) Library.render(); /* v1.37.1: o caderno aparece na pasta já agora */ const note = await Store.getNote(id); if (note) await this.addFlow(note); } catch (e) { logError(e, 'adicionar questões'); toast('Não deu para abrir o caderno de questões. ' + whyMsg(e), 5000); }
  },
  /* v1.33: janela antes de escolher os PDFs — mostra até onde você imprimiu da última vez e pergunta até onde vai o de agora */
  async askTopic(note) {
    const L = (note.tec && note.tec.topics) || [], last = L[L.length - 1], fd = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const inp = el('input', { type: 'text', placeholder: 'ex.: Pronomes demonstrativos (opcional)' });
    const body = el('div', { class: 'tec-topic' },
      last ? el('div', { class: 'tt-last' }, el('small', {}, 'Da última vez você parou em'), el('b', {}, last.txt), el('span', {}, `${fd(last.t)}${last.n != null ? `, ${last.n} questões novas` : ''}`)) : el('p', { class: 'lbl-sm' }, 'Ainda não há tópico anotado neste caderno.'),
      L.length > 1 ? el('div', { class: 'tt-hist' }, el('small', {}, 'Antes:'), ...L.slice(-5, -1).reverse().map((x) => el('div', {}, `${fd(x.t)}: ${x.txt}`))) : null,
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
  /* v2.40.0: repetidas que saíram — a escrita delas fica guardada (tecOut) e as feitas na aula/tiradas não voltam (tecDrop) */
  twKeep(note, R, ink, out) { const has = new Set(Object.values(R.tec.q).map((q) => q.id)); for (const id of R.twIn || []) if (ink[id] && !has.has(id)) { out[id] = ink[id]; delete ink[id]; } if (R.twOut && R.twOut.length) note.tecDrop = [...new Set([...(note.tecDrop || []), ...R.twOut])]; },
  async remount(note, srcs, bopts, after) {
    const T = note.tec; this.reconcile(note);
    const done = new Set(Object.keys(T.ans).map((n) => T.q[n] && T.q[n].id).filter(Boolean)), oldIds = new Set(Object.values(T.q).map((q) => q.id));
    const { byId: ink, loose } = this.inkPack(note), out = { ...(note.tecOut || {}) };
    for (const id of done) if (ink[id]) { out[id] = ink[id]; delete ink[id]; } /* v1.31.1: a escrita das que saem vai junto com elas */
    if (bopts.ex === undefined && !note.bank && (T.dv || 0) < this.DV && typeof Estr !== 'undefined') bopts = { ...bopts, ex: await Estr.doneAll(note, (m) => this._H && this._H.set({ phase: m, total: 0 })) };
    if (!note.bank && bopts.ex && bopts.hand === undefined && this.lateHand(T)) bopts = { ...bopts, hand: done };
    const P = this.prog(this._H), R = await this.build(srcs, { sp: this.spOf(T), group: this.grpOf(T), bank: !!note.bank, pref: new Set(Object.keys(ink)), cur: oldIds, first: T.fst, wt: T.wt, ...bopts }, (m, f) => (this._H ? P.step(m, f) : toast(m, 60000))); /* v2.7.0: janela de quem chamou; v2.18.2: barra da tarefa inteira */
    if (!R || R.empty) return { empty: true, rep: (R && R.added) || 0 };
    const novas = Object.values(R.tec.q).filter((q) => !oldIds.has(q.id)).length; this.twKeep(note, R, ink, out);
    const oldBlob = T.blob, file = new File([R.bytes], 'caderno.pdf', { type: 'application/pdf' }), pages = this.trimVar(await importPdfFile(file, P.pdf), R.tec);
    const T2 = { ...R.tec, blob: pages[0].pdf.blobId, topics: (T.topics || []).slice(), ord: bopts.order || T.ord }; if (T.hd) T2.hd = 1; if (R.fst) T2.fst = R.fst; if (after) after(T2, novas);
    try { this.inkRemap(T, T2, ink, pages); } catch (e) { logError(e, 'escrita do grupo'); }
    this.inkPlace(pages, T2, ink, T); this.rollPost(T2, pages, T); this.keepScratch(note.pages, pages); this.fitScratch(pages);
    if (loose.length && pages[0]) pages[0].elements.push(...loose);
    if (typeof NatPdf !== 'undefined' && NatPdf.on() && pages[0] && pages[0].pdf) { if (this._H) this._H.set({ phase: 'Preparando o PDF nativo' }); await NatPdf.push(pages[0].pdf.blobId); } /* v2.19: o caderno remontado já abre com o PDF nativo */
    const open = !!Editor.note && Editor.note.id === note.id; if (open) await Editor.close(); /* v2.28.0: ao sair do caderno ele é refeito fechado */
    note.pages = pages; note.tec = T2; note.tecOut = out; this.reg(note);
    await Store.putNote(note); if (oldBlob && !srcs.some((x) => x.blobId === oldBlob)) this.dropOld(oldBlob, note.id);
    if (open) { App._busy = false; await App.openNote(note.id); }
    return { R, novas, done, rep: Math.max(0, R.added - novas) }; /* rep = dos PDFs que chegaram agora, quantas não entraram (já no caderno, respondidas, tiradas ou iguais) */
  },
  /* v2.28.0 (pedido de 18/12: "quando saio de um caderno ele já se refaz com o que eu ainda não fiz"): ao fechar um caderno MONTADO
     do TEC (T.built) com questões respondidas, ele é remontado em segundo plano só com as não respondidas, na mesma ordem e com a
     escrita delas (a das respondidas vai para tecOut, como no Reorganizar). Tudo respondido: fica como está. Abrir a mesma nota
     enquanto refaz espera terminar (App.openNote olha Tec._bg). */
  /* v2.76.2 (pedido de 30/12/2026, caso único, sem tela): S.estNote = {pasta-matéria: {n: caderno, to: pasta escondida}} — o "Estudar" da matéria abre esse
     caderno enquanto houver questão por fazer; acabou, ele vai para a pasta escondida (f.hid, dentro da matéria: respostas e erros continuam dela) e o
     Estudar volta à nota. Gravado por código: receita em docs/ponte.md. */
  async estOf(f) {
    const x = (Store.settings.estNote || {})[f]; if (!x) return null; const n = !Store.heads[x.n] ? null : Editor.note && Editor.note.id === x.n ? Editor.note : await DB.get('notes', x.n);
    if (n && n.tec && Object.keys(n.tec.q).some((k) => !n.tec.ans[k])) return x.n; await this.estEnd(x.n); return null;
  },
  async estEnd(id) {
    const S = Store.settings, f = Object.keys(S.estNote || {}).find((k) => S.estNote[k].n === id); if (!f) return; const { to } = S.estNote[f];
    const n = Store.heads[id] && Store.folders.some((x) => x.id === to) && !(Editor.note && Editor.note.id === id) ? await Store.getNote(id) : null; if (n) { n.folderId = to; await Store.putNote(n); }
    delete S.estNote[f]; if (!Object.keys(S.estNote).length) delete S.estNote; Store.saveSettings(); if (!n) return;
    if (typeof Library !== 'undefined' && !Editor.note) Library.render(); toast(`Acabou "${n.title}". O Estudar volta a abrir a nota da matéria.`, 5000);
  },
  leave(note) {
    const T = note && note.tec; if (!T || !T.built || this._mounting || this._bg) return; const ns = Object.keys(T.q);
    const left = ns.filter((n) => !T.ans[n]).sort((a, b) => +a - +b); if (ns.length && !left.length) this.estEnd(note.id).catch((e) => logError(e, 'fim do caderno de estudo')); if (left.length === ns.length || !left.length) return;
    let fin; this._bg = { id: note.id, p: new Promise((r) => (fin = r)) };
    setTimeout(async () => { try { await this.autoTrim(note, left); } catch (e) { logError(e, 'refazer caderno ao sair'); } finally { this._bg = null; fin(); } }, 250);
  },
  /* v2.40.6: caderno refeito ao sair abre na 1ª questão por fazer (antes voltava na altura em que estava, já com outras questões ali) */
  async viewTop(id) { const V = (await DB.get('meta', 'views')) || {}, v = V[id]; if (!v || (Editor.note && Editor.note.id === id)) return; V[id] = { ...v, y: -58 / (v.z || 1), page: 0, at: Date.now() }; await DB.put('meta', V, 'views'); if (typeof Today !== 'undefined' && Today.E && Today.E.bot) Today.E.bot._ck = null; /* cartão "Continuar de onde parei" */ },
  async autoTrim(note, left) {
    const T = note.tec, only = new Set(left.map((n) => T.q[n].id)), keep = {}; left.forEach((n, i) => { keep[T.q[n].id] = i + 1; }); const gone = Object.keys(T.q).length - left.length;
    const srcs = note.bank ? await this.bankSources() : T.srcs || [{ name: note.title, blobId: T.blob }];
    this._mounting = true; this._H = Progress.open('Refazendo o caderno', { mini: true, unit: 'passos', phase: `${note.title}: tirando as ${gone} respondidas` });
    try { const r = await this.remount(note, srcs, { only, keep, skip: srcs.drop || (note.tecDrop && note.tecDrop.length ? new Set(note.tecDrop) : null), notes: note.bank ? this.noteMap() : null });
      if (r.empty) this._H.close(); else this._H.ok(`${gone} ${gone === 1 ? 'respondida saiu' : 'respondidas saíram'}, ${r.R.n} para fazer`); if (!r.empty) await this.viewTop(note.id); if (typeof Library !== 'undefined' && !Editor.note) Library.render(); }
    catch (e) { logError(e, 'refazer caderno'); this._H.fail('Não deu para refazer o caderno. ' + whyMsg(e)); }
    finally { this._mounting = false; this._H = null; }
  },
  /* v1.37: ordem do caderno (interruptor no ⋯): 'seq' = como o TEC imprimiu (PDFs na ordem em que entraram), 'mix' = embaralhado.
     Sem T.ord: caderno com questões = 'mix' (era assim até a v1.36), vazio = 'seq'. Vale para o "Adicionar questões" também. */
  ordOf(T) { return (T && T.ord) || 'mix'; },
  /* v2.18.2: barra da tarefa INTEIRA (antes cada etapa — ler página x de y, montar questão x de y — recomeçava do 0%): o build manda
     a fração geral (0–1); ela vai para 0–85% e a abertura do caderno montado (importPdfFile) para 85–100% */
  prog(H) { const set = (m, f) => { if (!H) return; const x = { phase: m, total: 0 }; if (f != null) x.frac = Math.max(H.d.frac || 0, f); H.set(x); };
    return { step: (m, f) => set(m, f != null ? f * 0.85 : null), pdf: (i, t) => set(`Abrindo o caderno: página ${i} de ${t}`, 0.85 + (0.15 * i) / Math.max(1, t)) }; },
  bankOrd() { return typeof PFoco !== 'undefined' && PFoco.on() ? 'prio' : 'mix'; }, /* v2.10.0: caderno de erros com as mais importantes primeiro */ /* v1.81: caderno novo já vem embaralhado */
  /* v1.38.2: cabeçalho "banca · órgão ano · cargo (área)". Ex.: "CEBRASPE (CESPE) - PCF/PF/Área 1/2018" → "CEBRASPE · PF 2018 · PCF (Área 1)".
     Antes só as 2 últimas partes ("Área 1/2018") — o órgão e o cargo sumiam. Áreas genéricas ("Sem Área", "Qualquer Área de Formação") saem. */
  /* v1.45.3: versão do cabeçalho (cadernos mais antigos são remontados uma vez, mesmos números) */
  HV: 8, /* v2.35.0: folha contínua sem caixas (refaz os cadernos uma vez) */ /* v2.4.2: enunciado comum da aula cortado no 1º item da aula (refaz os cadernos uma vez) */ /* v1.84: rolo contínuo (todos os cadernos montados são refeitos uma vez); v1.89.5: cores do app (petróleo) — refeitos de novo uma vez */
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
  grpOf(T) { return T && T.grp != null ? !!T.grp : !Object.keys((T && T.q) || {}).length; },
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
  EV: 12, /* v2.101.2: caso de vários parágrafos colado na questão de cima e figura que ia para a seguinte (remonta os cadernos com aula uma vez) */ /* v2.76.0: item que ia para a questão seguinte, gabarito e comentário que faltavam nas aulas */ /* v2.48.1: textos das aulas de lógica que ficavam fora da questão (só remonta caderno com questão de aula dessa matéria) */ /* v2.43.1: marca as questões de Português sem o texto (só remonta caderno que tem alguma) */ /* v2.40.6: questão que a lista da aula trouxe incompleta sai da comentada (remonta os cadernos com aula uma vez) */ /* v2.10.2: largura do cartão pela maior origem (TEC misturado com aula cortava o fim das linhas; remonta uma vez) */ /* v2.9.1: caso "julgue o próximo item" com vão maior passa para a questão seguinte (remonta os cadernos com aula) */ /* v1.82: enunciados iguais das aulas agrupados, comando antes do número e sem vão na troca de página */ /* v1.81.2: de novo (aula com alternativas "C) Certo / E) Errado" virava A–E sem gabarito); */ /* v1.80.2: cadernos com aula do Estratégia refeitos uma vez (rodapé/corujinha e fim das linhas cortados); v1.81.1: de novo (questão de banca com minúsculas grudada na anterior) */
  DV: 1, /* v2.40.0: conferência de repetidas (uma vez por caderno; ver Estr.twins) */
  /* v2.40.2: as da própria aula feitas à mão no PDF dela saem do caderno, uma vez por caderno (T.hd; trazidas de propósito com "Trazer também as que já fiz" ficam: Estr.add marca T.hd); T.bh = caderno de erros */
  handOf(T) { return !!T && !T.hd && !T.bh && Object.keys(T.q || {}).length > 1 && (T.srcs || []).some((x) => x.kind === 'estr'); },
  /* v2.76.0: até a v2.75 a lista sem casar com a comentada escondia a escrita feita lá (4 de RL 05 dele ficaram no caderno já feitas): confere de novo, uma vez */
  lateHand(T) { return !!T && !T.bh && (T.ev || 1) < 11 && Object.values(T.q || {}).some((q) => q.est); },
  needsRebuild(T) { return !!(T && T.built && (this.handOf(T) || ((T.dv || 0) < this.DV && Object.keys(T.q || {}).length > 1) || (T.hv || 1) < this.HV || ((T.ev || 1) < this.EV && (T.srcs || []).some((x) => x.kind === 'estr') && Object.values(T.q || {}).some((q) => (T.ev || 1) < 8 || q.est)) || (T.grp && (!T.gbx || T.gv !== 2) && Object.keys(T.q || {}).length))); },
  async rebuild(note) {
    const T = note && note.tec; if (!T || this._mounting || !this.needsRebuild(T)) return;
    const hd = !note.bank && (this.handOf(T) || this.lateHand(T)), dv = (T.dv || 0) < this.DV; if (note.bank && !T.hd && this.handOf(T)) T.hd = 1; if (dv && note.bank) { T.dv = this.DV; Editor.markChanged(); if (!this.needsRebuild(T)) return; }
    if ((T.ev || 1) < 12 && typeof Estr !== 'undefined') Estr.rename(note);
    if (!Object.keys(T.q).length) { T.hv = this.HV; T.sp = this.spOf(T); Editor.markChanged(); return; }
    return this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { post: (n) => this.fixCe(n), regroup: true, tw: dv && !note.bank, hd, ...((dv && !note.bank) || hd ? { msg: 'Conferindo questões repetidas…', done: (R) => (R.twIn.length ? this.twMsg(R.twIn.length) + `, ${R.n} no caderno` : 'Nenhuma questão repetida') } : {}) });
  },
  /* v1.81.2: questão da aula que virou Certo/Errado — a resposta dada como "C"/"E" (antes "sem gabarito") ganha a correção e entra no relatório; letra sem sentido sai */
  fixCe(note) {
    const T = note.tec; if (!T || !T.ans) return; let ch = 0;
    for (const [num, A] of Object.entries(T.ans)) {
      const q = T.q[num]; if (!q || !q.est || q.md !== 'ce' || A.ok != null) continue;
      if (!/^[CE]$/.test(A.a)) { delete T.ans[num]; ch++; continue; }
      const g = T.gab[num]; if (g !== 'C' && g !== 'E') continue;
      A.ok = A.a === g; ch++;
      if (typeof StudyTimer !== 'undefined' && StudyTimer.log) { const Lg = StudyTimer.log, QA = Lg.qa || (Lg.qa = []), x = [A.t || Date.now(), A.ok ? 1 : 0, note.id, this.subjFor(note), q.ass || q.mat || null, A.d ? 1 : 0, 'tec', num, q.id]; QA.push(x); this._seen = this._rev = null;
        Object.defineProperty(A, '_x', { value: x, configurable: true }); if (!A.ok || A.d) Object.defineProperty(A, '_er', { value: this.addErr(note, num, x), configurable: true }); }
    }
    if (ch && typeof StudyTimer !== 'undefined' && StudyTimer.log) StudyTimer.saveLog();
  },
  /* v2.76.0: questões da aula posta na frente que faltam (números, em ordem) */
  fstLeft(T) { if (!T || !T.fst) return []; const F = new Set(T.fst.ids); return Object.keys(T.q).filter((n) => F.has(T.q[n].id) && !T.ans[n]).sort((a, b) => a - b); },
  /* v2.84.2: aviso de quem acabou de trazer questões. Só fala dos PDFs de agora (antes contava tudo que ele já respondeu na vida: relato de 30/12/2026) */
  addMsg(r, hand = 0) {
    const n = (k, a, b) => `${k} ${k === 1 ? a : b}`, h = Math.min(hand, r.rep), t = r.rep - h, out = [t ? n(t, 'repetida', 'repetidas') : '', h ? n(h, 'já feita na aula', 'já feitas na aula') : ''].filter(Boolean).join(' e ');
    return (!r.novas ? 'Nenhuma questão nova' : n(r.novas, 'questão nova', 'questões novas')) + (out ? `. ${out[0].toUpperCase() + out.slice(1)} ${r.rep === 1 ? 'ficou' : 'ficaram'} de fora` : '') + (r.empty ? '' : `. O caderno tem ${r.R.n}`);
  },
  twMsg(n) { return n === 1 ? '1 repetida saiu' : `${n} repetidas saíram`; },
  async _reorder(note, ord, keepNums, sp, dropSide, opt = {}) {
    const T = note.tec; let H = null;
    this._mounting = true; this._gkeep = keepNums; /* mesmos números: o item que está na tela continua */
    try {
      this.reconcile(note);
      const idOf = {}; for (const [n, q] of Object.entries(T.q)) idOf[n] = q.id;
      const { byId: ink, loose } = this.inkPack(note, true), srcs = opt.srcs || T.srcs || [{ name: note.title, blobId: T.blob }];
      const keep = opt.keep ? opt.keep : keepNums ? Object.fromEntries(Object.entries(idOf).map(([n, id]) => [id, +n])) : null;
      H = Progress.open((opt.msg || (keepNums ? (sp && sp !== T.sp && T.sp ? 'Mudando o rascunho embaixo…' : 'Atualizando o caderno…') : ord === 'seq' ? 'Pondo as questões em ordem…' : 'Embaralhando as questões…')).replace(/…$/, ''), { mini: true, unit: 'passos' }); /* v2.7.0 */
      const HP = this.prog(H), ex = (opt.tw || opt.hd) && typeof Estr !== 'undefined' ? await Estr.doneAll(note, (m) => H.set({ phase: m, total: 0 })) : null, R = await this.build(srcs, { ex, hand: opt.hd ? new Set(Object.keys(T.ans).map((n) => idOf[n])) : null, fresh: opt.tw ? new Set(Object.keys(T.ans).map((n) => idOf[n])) : null, pref: new Set(Object.keys(ink)), cur: new Set(Object.values(idOf)), regroup: !!opt.regroup, order: ord, only: opt.only || new Set(Object.values(idOf)), keep, sp: sp || this.spOf(T), group: opt.group != null ? opt.group : this.grpOf(T), notes: note.bank ? this.noteMap() : null, bank: !!note.bank, first: opt.first === undefined ? T.fst : opt.first, wt: T.wt }, HP.step);
      if (!R || R.empty) { T.dv = this.DV; T.hd = 1; H.close(); if (opt.after) toast('Não sobraria nenhuma questão no caderno', 4000); return; }
      const numOf = {}, outK = { ...(note.tecOut || {}) }; for (const [n, q] of Object.entries(R.tec.q)) numOf[q.id] = n; this.twKeep(note, R, ink, outK); if (!opt.only) for (const id of Object.keys(ink)) if (numOf[id] == null) { outK[id] = ink[id]; delete ink[id]; } /* v2.48.1: cartão que não existe mais (texto lido como questão): a escrita dele fica guardada, não some */ note.tecOut = outK;
      const map = (k) => (idOf[k] != null && numOf[idOf[k]] != null ? numOf[idOf[k]] : null), remap = (o) => { const r = {}; for (const [k, v] of Object.entries(o || {})) { const n = map(k); if (n != null) r[n] = v; } return r; };
      for (const els of Object.values(ink)) for (const e of els) for (const k of this.TAGS) if (k !== 'tqg' && e[k] != null) { const n = map(String(e[k])); if (n != null) e[k] = typeof e[k] === 'number' ? +n : n; }
      const oldBlob = T.blob, pages = this.trimVar(await importPdfFile(new File([R.bytes], 'caderno.pdf', { type: 'application/pdf' }), HP.pdf), R.tec);
      const T2 = { ...R.tec, blob: pages[0].pdf.blobId, topics: (T.topics || []).slice(), ord, ans: remap(T.ans), d: remap(T.d), rep: remap(T.rep), shown: remap(T.shown), gq: remap(T.gq), gw: remap(T.gw) }; { const oc = Object.values(T.gcur || {}).map((v) => map(String(v))).filter((v) => v != null).map(String), gc = {}; for (const [g, B] of Object.entries(T2.gbx || {})) { const c = B.items.find((n) => oc.includes(n)); if (c) gc[g] = c; } T2.gcur = gc; } if (opt.hd || T.hd) T2.hd = 1; if (R.fst) T2.fst = R.fst; if (opt.after) opt.after(T2);
      const side = note.pages.some((p) => p.pdfW && p.elements.some((e) => { if (this.isTag(e)) return false; const b = elBBox(e); return b && b.x + b.w > p.pdfW + 2; }));
      try { this.inkRemap(T, T2, ink, pages); } catch (e) { logError(e, 'escrita do grupo'); }
      this.inkPlace(pages, T2, ink, T); this.rollPost(T2, pages, T); if (!dropSide || side) this.keepScratch(note.pages, pages); this.noteEls(T2, pages);
      if (loose.length && pages[0]) pages[0].elements.push(...loose);
      if (typeof NatPdf !== 'undefined' && NatPdf.on() && pages[0] && pages[0].pdf) { H.set({ phase: 'Preparando o PDF nativo' }); await NatPdf.push(pages[0].pdf.blobId); } /* v2.19 */ await Editor.close();
      note.pages = pages; note.tec = T2; this.reg(note); if (opt.post) { try { opt.post(note); } catch (e) { logError(e, 'respostas'); } } try { this.redrawMarks(note, true); } catch (e) { logError(e, 'marcas'); }
      await Store.putNote(note); if (oldBlob && !srcs.some((x) => x.blobId === oldBlob)) this.dropOld(oldBlob, note.id);
      App._busy = false; await App.openNote(note.id);
      H.ok(opt.done ? opt.done(R) : keepNums ? '' : ord === 'seq' ? 'Questões em ordem' : 'Questões embaralhadas');
    } catch (e) { logError(e, 'ordem do caderno'); if (keepNums) { T.hv = this.HV; T.ev = this.EV; T.dv = this.DV; T.hd = 1; T.sp = T.sp || 'none'; Editor.markChanged(); if (H) H.close(); } else if (H) H.fail((opt.fail || 'Não deu para mudar a ordem. ') + whyMsg(e)); else toast((opt.fail || 'Não deu para mudar a ordem. ') + whyMsg(e), 6000); }
    finally { this._mounting = false; }
  },
  /* v1.58: de qual PDF de origem (índice em T.srcs) veio cada questão — pelo 1º pedaço do cartão em T.vis ([si, pg, u, v, left, y]) */
  srcOfQ(T) {
    const out = {}; for (const [n, q] of Object.entries(T.q || {})) { const p = q.top && q.top[0], yt = q.top ? q.top[1] - 0.5 : 0, V = (T.vis || {})[p] || [];
      let best = null; for (const v of V) if (v[5] >= yt && (!best || v[5] < best[5])) best = v; out[n] = best ? best[0] : null; }
    return out;
  },
  /* o blob ainda é usado por outra nota (fonte de outro caderno, PDF reconhecido ou página)? */
  /* PDF antigo do caderno refeito: sai se nenhuma outra nota usa (uma cópia da nota divide o mesmo PDF) */
  async dropOld(blobId, noteId) { try { if (blobId && !(await this.blobUsed(blobId, noteId))) await Store.dropBlob(blobId); } catch (e) { console.warn('PDF antigo', e); } },
  async blobUsed(blobId, exceptId) {
    for (const id of [...Object.keys(Store.heads), ...Object.keys((Store.trash && Store.trash.notes) || {})]) { if (id === exceptId) continue; let n; try { n = await DB.get('notes', id); } catch (_) { n = null; } const T = n && n.tec; if (!n) continue;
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
        list.append(el('label', { class: 'check rm-src' }, cb, el('span', {}, el('b', {}, x.name), el('small', {}, `${cnt[i]} questões${ans[i] ? `, ${ans[i]} respondidas` : ''}${i === srcs.length - 1 ? ' (o último)' : ''}`)))); });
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
    await this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { srcs: keepSrcs, only, keep, msg: 'Tirando as questões do PDF…', fail: 'Não deu para remover. ',
      after: (T2) => { T2.topics = (T.topics || []).filter((x) => !goneAt.has(x.t)); if (dropTop) T2.topics.pop(); }, done: (R) => `${gone.length > 1 ? gone.length + ' PDFs removidos' : 'PDF removido'}, ${R.n} questões no caderno` });
    if (note.tec && note.tec.srcs && note.tec.srcs.length === keepSrcs.length) for (const x of gone) { await this.dropOld(x.blobId, note.id); }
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
        list.append(el('label', { class: 'check rm-src' }, cb, el('span', {}, el('b', { class: 'rm-wrap' }, g.ass), el('small', {}, `${g.ns.length} ${g.ns.length === 1 ? 'questão' : 'questões'}${g.ans ? `, ${g.ans} respondida${g.ans > 1 ? 's' : ''}` : ''}`)))); }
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
    await this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { only, keep, msg: 'Tirando as questões…', fail: 'Não deu para remover. ', after: () => {}, done: (R) => `${gone.size} questões removidas, ${R.n} no caderno` });
    if (hist && typeof StudyTimer !== 'undefined' && StudyTimer.log) { const left = new Set(Object.values((note.tec && note.tec.q) || {}).map((x) => x.id)), out = new Set([...gone].filter((id) => !left.has(id))), L = StudyTimer.log;
      if (out.size) { if (L.qa) L.qa = L.qa.filter((x) => !(x[6] === 'tec' && out.has(x[8]))); if (L.errs) L.errs = L.errs.filter((x) => !(x.tec && out.has(x.tec.id)));
        this._seen = this._rev = null; StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); } }
  },
  /* v1.58.1: remover uma questão anulada — botão na telinha da dúvida (tocar no número). O id vai para note.tecDrop: não volta no
     "Adicionar questões", no "Reorganizar" nem no caderno de erros; respostas/erros dela saem do histórico; os números são refeitos */
  async dropQ(note, num) {
    const T = note && note.tec, q = T && T.q[num]; if (!q || !T.built || this._mounting) return;
    if (Object.keys(T.q).length < 2) return toast('É a única questão do caderno — para tirar, exclua a nota', 3500);
    if (!(await confirmBox(`Remover a questão ${num}?`, 'Ela sai deste caderno e não volta quando você adicionar PDFs, reorganizar ou atualizar o caderno de erros. Se você já respondeu, a resposta sai das estatísticas e do caderno de erros. As outras questões são renumeradas.', 'Remover'))) return;
    const id = q.id, order = Object.keys(T.q).sort((a, b) => +a - +b).filter((n) => T.q[n].id !== id), only = new Set(order.map((n) => T.q[n].id)), keep = {}; order.forEach((n, i) => { keep[T.q[n].id] = i + 1; });
    note.tecDrop = [...new Set([...(note.tecDrop || []), id])];
    await this._reorder(note, this.ordOf(T), true, this.spOf(T), false, { only, keep, msg: 'Tirando a questão…', fail: 'Não deu para remover. ', after: () => {}, done: (R) => `Questão removida, ${R.n} no caderno` });
    /* depois da remontagem (o reconcile do _reorder devolveria a resposta a partir da marca): tira do histórico */
    if (!Object.values((note.tec && note.tec.q) || {}).some((x) => x.id === id) && typeof StudyTimer !== 'undefined' && StudyTimer.log) { const L = StudyTimer.log;
      if (L.qa) L.qa = L.qa.filter((x) => !(x[6] === 'tec' && x[8] === id)); if (L.errs) L.errs = L.errs.filter((x) => !(x.tec && x.tec.id === id));
      this._seen = this._rev = null; StudyTimer.saveLog(); if (typeof QuizPad !== 'undefined') QuizPad.sync(true); }
  },
  async addFlow(note) {
    const T = note && note.tec; if (!T || !T.built || this._mounting) return;
    const topic = await this.askTopic(note); if (topic == null) return; /* v1.33: até onde vai este PDF (fica guardado) */
    const files = await pickPdf(true); if (!files || !files.length) return;
    this._mounting = true;
    try {
      this._H = Progress.open('Adicionando questões', { mini: true, unit: 'passos', phase: 'Lendo os PDFs' }); const add = [], at = Date.now(); /* v2.7.0 */
      for (const f of files) add.push({ name: f.name.replace(/\.pdf$/i, ''), at, blobId: await Store.putBlob(new Blob([await f.arrayBuffer()], { type: 'application/pdf' })) });
      const done = new Set([...Object.keys(T.ans).map((n) => T.q[n] && T.q[n].id).filter(Boolean), ...(note.tecDrop || [])]), have = new Set(Object.values(T.q || {}).map((q) => q.id)), ex = typeof Estr !== 'undefined' ? await Estr.doneAll(note, (m) => this._H.set({ phase: m, total: 0 })) : null;
      /* v2.40.0: as respondidas saem do caderno ao fechar (v2.28), então T.ans não basta — sem isto, cada PDF novo trazia de volta tudo que já tinha sido respondido (e as feitas à mão na aula) */
      for (const id of [...this.seen().keys(), ...(ex || []).map((x) => x.q.id)]) if (!have.has(id)) done.add(id);
      const r = await this.remount(note, [...(T.srcs || [{ name: note.title, blobId: T.blob }]), ...add], { skip: done, hold: (T.srcs || [0]).length, order: this.ordOf(T), ex }, (T2, novas) => { if (topic) T2.topics = [...T2.topics, { t: at, txt: topic, n: novas }].slice(-30); });
      if (r.empty) { this._H.close(); toast(this.addMsg(r), 4000); return; }
      this._H.ok(this.addMsg(r));
    } catch (e) { logError(e, 'adicionar questões'); if (this._H) this._H.fail('Não deu para adicionar. ' + whyMsg(e)); else toast('Não deu para adicionar. ' + whyMsg(e), 6000); }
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
     As peças do app (tqs) são desenhadas num cartão só por folha (js/tecui.js). No grupo, a escrita do quadro do item
     e do rascunho é de cada item (T.gink/T.gxs; T.gon = item cuja escrita está na folha). */
  SPH: { none: 320, s: 300, m: 420, l: 620 }, /* v2.35.0: abre menor e cresce sozinho (TecUI.grow) */
  spH(T) { return this.SPH[this.spOf(T)] || 320; },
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
  /* muda a altura da faixa do resultado/comentário (xc) e do rascunho (xs) de uma folha: o que está no rascunho anda junto; sem passo no
     desfazer. v2.35.0: xc é sempre calculado aqui (TecUI.ansH + imagens do comentário); `adds` de escrita vêm como se xc fosse 0. */
  rollSet(note, page, _xc, xs, adds = [], rms = [], direct) {
    const P0 = page.pdfH, oc = page.xc || 0, h0 = page.h, open = !direct && typeof Editor !== 'undefined' && Editor.note === note, R = new Set(rms), num = this.rollNum(note, page), ah = num ? TecUI.ansH(note, page, num) : 0;
    if (open && !this._rsync && typeof NatPage !== 'undefined') NatPage.holdSwap(); /* v1.84.1: no app nativo, a folha muda de uma vez */
    const rm = (e) => { if (open) Editor.recRemove(page, e); else { const i = page.elements.indexOf(e); if (i >= 0) page.elements.splice(i, 1); } }, add = (e) => { if (open) Editor.recAdd(page, e); else page.elements.push(e); }, rep = (e, n) => { if (open) Editor.recReplace(page, e, n); else { const i = page.elements.indexOf(e); if (i >= 0) page.elements[i] = n; } }, mv = (e, dy) => transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy });
    /* comentário: imagens empilhadas logo depois da faixa do resultado */
    let y = P0 + ah + 4, k = 0; for (const e of page.elements.filter((x) => x.tqk != null && !R.has(x))) { if (Math.abs(e.y - y) > 0.01) rep(e, { ...e, y }); y += e.h; k++; } for (const e of adds) if (e.tqk != null) { e.y = y; y += e.h; k++; }
    const xc = Math.round((ah + (k ? y - P0 - ah + 8 : 0)) * 10) / 10, dy = xc - oc;
    for (const e of rms) rm(e);
    if (Math.abs(dy) > 0.01) for (const e of page.elements.slice()) { if (e.tqs != null || e.tqk != null) continue; const b = elBBox(e); if (b && b.y >= P0 + oc - 1) rep(e, mv(e, dy)); }
    if (open && Math.abs(dy) > 0.01) this.histShift(page.id, P0 + oc - 1, dy);
    for (const e of adds) { const b = e.tqk == null && xc ? elBBox(e) : null; add(b && b.y >= P0 - 1 ? mv(e, xc) : e); }
    page.xc = xc; page.xs = xs; page.h = Math.round((P0 + xc + xs) * 10) / 10; if (!xc) delete page.xc; if (!xs) delete page.xs;
    for (const e of page.elements.filter((x) => x.tqs != null)) rm(e); const c = TecUI.on(note.tec) ? TecUI.card(note, page) : null; if (c) add(c);
    if (open && !this._rsync) { const o = Editor.layout && Editor.layout[note.pages.indexOf(page)], cy = Editor.cam.y; /* mudou acima do que está na tela: a tela não pula */
      if (o) { if (cy >= o.y + h0 - 1) Editor.cam.y += page.h - h0; else if (cy >= o.y + P0 + oc - 1) Editor.cam.y += dy; } this.rollDone(); }
  },
  /* v2.79.0: o que está guardado no desfazer/refazer anda junto com a folha. Antes ficava com a posição de quando foi escrito: abrir ou fechar o
     comentário (ou responder) e depois refazer, ou desfazer um apagado, punha o traço em cima do comentário */
  histShift(pid, y0, dy) {
    const M = new Map(), sh = (e) => { if (!e || this.isTag(e)) return e; let n = M.get(e); if (!n) { const b = elBBox(e); M.set(e, (n = b && b.y >= y0 ? transformEl(e, { sx: 1, sy: 1, ox: 0, oy: 0, dx: 0, dy }) : e)); } return n; };
    for (const op of [...Editor.undoStack, ...Editor.redoStack]) for (const c of op.changes) if (c.p === pid) { if (c.el) c.el = sh(c.el); if (c.old) c.old = sh(c.old); }
  },
  rollDone() { const op = Editor.curOp, R = Editor.redoStack; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); Editor.redoStack = R; Editor.updateUndoBtns && Editor.updateUndoBtns(); /* não conta como ação nem apaga o refazer */ Editor.computeLayout(); Editor.clampCam(); Editor.markChanged(); Editor.requestRender(); },
  /* cartão certo numa folha (e no alto do caderno de erros, que conta as feitas) */
  cardSync(note, page, direct) {
    const T = note && note.tec; if (!T || !T.roll) return; if (page) this.cardFix(note, page, direct); if (T.bh && note.bank && note.pages[0] !== page) this.cardFix(note, note.pages[0], direct); if (Editor.note === note) TecUI.view(true);
  },
  cardFix(note, p, direct) {
    if (!this.rollPage(note, p)) return 0; const have = p.elements.filter((e) => e.tqs != null), num = this.rollNum(note, p), ah = num ? TecUI.ansH(note, p, num) : 0, L = p.elements.filter((e) => e.tqk != null), xc = ah + (L.length ? L.reduce((s, e) => s + e.h, 0) + 12 : 0);
    if (Math.abs(xc - (p.xc || 0)) < 0.2 && have.length < 2) { const w = TecUI.on(note.tec) ? TecUI.card(note, p) : null; if (w ? TecUI.same(have[0], w) : !have.length) return 0; } this.rollSet(note, p, 0, p.xs || 0, [], [], direct); return 1;
  },
  /* cartões certos em todas as folhas (ao abrir o caderno, depois de desfazer) */
  rollSync(note, direct) {
    const T = note && note.tec; if (!T || !T.roll) return; let n = 0; this._rsync = true; try { for (const p of note.pages) n += this.cardFix(note, p, direct); } finally { this._rsync = false; } if (n && !direct && Editor.note === note) this.rollDone();
  },
  spToggle(note, page) {
    if (page.xs) { this.rollSet(note, page, 0, 0); return TecUI.view(true); }
    const y0 = page.pdfH + (page.xc || 0); let ext = 0; for (const e of this.rollInk(page)) { const b = elBBox(e); ext = Math.max(ext, b.y + b.h - y0); }
    this.rollSet(note, page, 0, Math.max(this.spH(note.tec), ext ? ext + 60 : 0)); hint('rollsp2', 'O rascunho cresce sozinho enquanto você escreve. Se o enunciado sair da tela, ele fica preso no alto.');
  },
  /* depois de remontar: rascunho aberto onde há escrita embaixo do cartão; escrita dos itens de grupo que não estão na tela vai para T.gink */
  rollPost(T2, pages, T) {
    if (T && T2.gbx) { const nw = {}; for (const [n, q] of Object.entries(T2.q)) nw[q.id] = [n, q.gid]; for (const [g, B] of Object.entries(T.gbx || {})) { const cur = T.q[this.gCur(T, g)], c = cur && nw[cur.id], f = c && c[1] ? c : (B.items.map((n) => T.q[n] && nw[T.q[n].id]).find((x) => x && x[1])); if (!f) continue; if (c && c[1] && (T.gcur || {})[g]) (T2.gcur = T2.gcur || {})[c[1]] = c[0]; /* v2.48.1: só o escolhido por ele, não o 1º de antes */ const sh = +((T.gsh || {})[g]) || 0; if (sh) (T2.gsh = T2.gsh || {})[f[1]] = sh; } } /* v2.35.0: a divisão do rascunho e o item que estava na tela continuam */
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
  termsOn(page) { const f = typeof Editor !== 'undefined' && Editor.flash; return !!(f && f.terms && page && f.terms.pg === page.id); },
  termsPill(note, pgId) { const p = note && Editor.note === note && note.pages.find((x) => x.id === pgId); if (p) this.cardSync(note, p); },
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
    if (rects.length) { Editor.flashRects(pi, rects, false, 'terms'); Editor.flash.terms = { pg: page.id, num }; this.termsPill(note, page.id); hint('tecterms', 'Os trechos citados entre aspas ficam marcados em amarelo no texto. Toque em Termos de novo para tirar.'); } /* v1.88.1: liga/desliga como o 💬 */
    if (miss.length) toast(`Não achei no texto desta folha: ${miss.map((s) => `“${s}”`).join(', ')}`, 3200);
  },
  async loadOink() { try { this._oink = new Set(Object.keys((await DB.get('meta', 'errInkIdx')) || {})); } catch (_) { this._oink = new Set(); } },
  async oldInk(note, num) {
    const q = note.tec.q[num]; if (!q) return; let L = []; try { L = (await DB.get('meta', 'errInk:' + q.id)) || []; } catch (_) {}
    if (!L.length) return toast('Nenhum rascunho guardado desta questão', 2000);
    const fd = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }), urls = [];
    const body = el('div', { class: 'tec-oink' }, ...[...L].reverse().map((x) => { const u = URL.createObjectURL(x.b); urls.push(u); return el('figure', {}, el('figcaption', {}, `${fd(x.t)}${x.n ? ', ' + x.n : ''}`), el('img', { src: u, alt: 'rascunho' })); }));
    await openModal({ title: `Questão ${num}, como você fez antes`, body, buttons: [{ label: 'Fechar', cls: 'primary' }] }); for (const u of urls) URL.revokeObjectURL(u);
  },
};

/* v1.24: desfazer/refazer no editor → as respostas do TEC acompanham as marcas (Tec.reconcile) */
(() => { for (const k of ['undo', 'redo']) { const f = Editor[k]; if (typeof f !== 'function') continue; Editor[k] = function (...a) { const r = f.apply(this, a); try { if (this.note && this.note.tec) Tec.reconcile(this.note); } catch (e) { console.warn(e); } return r; }; } })();
/* v2.28.0: sair de um caderno montado → refaz só com as não respondidas (Tec.leave) */
(() => { const f = Editor.close; if (typeof f !== 'function') return; Editor.close = async function (...a) { const n = this.note; const r = await f.apply(this, a); try { if (n && n.tec && n.tec.built && !Tec._mounting) Tec.leave(n); } catch (e) { logError(e, 'refazer caderno'); } return r; }; })();
