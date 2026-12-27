'use strict';
/* ===== Reconhecimento de escrita à mão (lê os traços da caneta, não uma imagem) ===== */
const OCR = {
  URLS: ['https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8',
    'https://www.google.com/inputtools/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8'],
  get lang() { return (Store.settings.ocr && Store.settings.ocr.lang) || 'pt_BR'; },
  enabled() { return !(Store.settings.ocr && Store.settings.ocr.enabled === false); },

  /* Agrupa traços em linhas de escrita (pela sobreposição vertical) */
  groupLines(strokes) {
    const items = strokes.filter((e) => e.type === 'stroke' && e.tool === 'pen').map((e) => ({ e, b: elBBox(e) })).filter((o) => o.b.w + o.b.h > 0.5);
    if (!items.length) return [];
    const hs = items.map((o) => o.b.h).sort((a, b) => a - b), med = hs[Math.floor(hs.length / 2)] || 20;
    // encadeia da esquerda para a direita: cada traço entra na linha cujo último traço está perto (segue linhas inclinadas)
    items.sort((a, b) => a.b.x - b.b.x);
    const lines = [], gapX = med * 4;
    for (const o of items) {
      const cy = o.b.y + o.b.h / 2; let best = null, bd = Infinity;
      for (const L of lines) {
        const last = L.tail, ly = last.b.y + last.b.h / 2, dx = o.b.x - (last.b.x + last.b.w);
        if (dx > gapX) continue;
        const dy = Math.abs(cy - ly), lim = Math.max(med * 0.8, Math.min(o.b.h, last.b.h) * 0.7);
        if (dy < lim && dy + Math.max(0, dx) * 0.05 < bd) { best = L; bd = dy + Math.max(0, dx) * 0.05; }
      }
      if (best) { best.items.push(o); if (o.b.x + o.b.w >= best.tail.b.x + best.tail.b.w) best.tail = o; best.y1 = Math.min(best.y1, o.b.y); best.y2 = Math.max(best.y2, o.b.y + o.b.h); best.h = best.y2 - best.y1; }
      else lines.push({ items: [o], tail: o, y1: o.b.y, y2: o.b.y + o.b.h, h: o.b.h });
    }
    // junta pedaços da mesma linha separados por espaços largos entre palavras
    lines.forEach((L) => { L.x1 = Math.min(...L.items.map((o) => o.b.x)); L.x2 = Math.max(...L.items.map((o) => o.b.x + o.b.w)); L.tailY = L.tail.b.y + L.tail.b.h / 2; });
    let merged = true;
    while (merged) {
      merged = false; lines.sort((a, b) => a.x1 - b.x1);
      for (let i = 0; i < lines.length; i++) {
        const A = lines[i]; if (A.dead) continue;
        for (let j = i + 1; j < lines.length; j++) {
          const B = lines[j]; if (B.dead) continue;
          const gap = B.x1 - A.x2; if (gap > med * 22) continue;
          const ov = Math.min(A.y2, B.y2) - Math.max(A.y1, B.y1), mh = Math.min(A.h, B.h);
          let same;
          if (gap < 0) same = ov >= mh * 0.5 && Math.abs((A.y1 + A.y2) / 2 - (B.y1 + B.y2) / 2) < Math.max(med, mh * 0.6); // intercalados
          else { const headY = B.items[0].b.y + B.items[0].b.h / 2; same = ov >= mh * 0.45 && Math.abs(headY - A.tailY) < Math.max(med, mh * 0.6); }
          if (same) {
            A.items.push(...B.items); A.x2 = Math.max(A.x2, B.x2); A.y1 = Math.min(A.y1, B.y1); A.y2 = Math.max(A.y2, B.y2); A.h = A.y2 - A.y1;
            if (B.x2 >= A.x2 - 0.5) { A.tail = B.tail; A.tailY = B.tailY; } B.dead = true; merged = true;
          }
        }
      }
      for (let k = lines.length - 1; k >= 0; k--) if (lines[k].dead) lines.splice(k, 1);
    }
    for (let k = lines.length - 1; k >= 0; k--) if (lines[k].dead) lines.splice(k, 1);
    // pingos, acentos e til soltos vão para a linha mais próxima
    for (let k = lines.length - 1; k >= 0; k--) {
      const T = lines[k]; if (T.items.length > 2 || T.h > med * 0.9) continue;
      let best = null, bd = Infinity; const cx = (T.x1 + T.x2) / 2, cy = (T.y1 + T.y2) / 2;
      for (const L of lines) { if (L === T || L.items.length < 3 || cx < L.x1 - med || cx > L.x2 + med) continue; const d = cy < L.y1 ? L.y1 - cy : cy > L.y2 ? cy - L.y2 : 0; if (d < med * 1.6 && d < bd) { bd = d; best = L; } }
      if (best) { best.items.push(...T.items); best.y1 = Math.min(best.y1, T.y1); best.y2 = Math.max(best.y2, T.y2); best.h = best.y2 - best.y1; lines.splice(k, 1); }
    }
    for (const L of lines) { L.items.sort((a, b) => a.b.x - b.b.x); L.x1 = Math.min(...L.items.map((o) => o.b.x)); L.x2 = Math.max(...L.items.map((o) => o.b.x + o.b.w)); }
    return lines.sort((a, b) => a.y1 - b.y1);
  },
  /* Reconhece uma linha (pode ter várias palavras) */
  /* v2.21: modelo de português do ML Kit no tablet? (baixa sozinho na 1ª vez, só no Wi-Fi; S.recLocal = false desliga) */
  local: { st: 0, p: null, dl: 0 },
  localOn() { return typeof Native !== 'undefined' && Native.on && !!(Native.info && Native.info.rec) && Store.settings.recLocal !== false; },
  localReady() {
    const L = this.local; if (!this.localOn()) return Promise.resolve(false); if (L.st === 1) return Promise.resolve(true); if (L.p) return L.p;
    L.p = Native.ask('recModel', false, true).then((r) => { if (r && r.ok) { L.st = 1; return true; }
      if (!L.dl) { L.dl = 1; Native.ask('recModel', true, true).then((r2) => { if (r2 && r2.ok) { L.st = 1; if (r2.baixou && typeof toast === 'function') toast('Leitura da escrita no aparelho pronta (funciona sem internet)', 2600); } else L.dl = 0; }); }
      return false; }).catch(() => false).finally(() => { L.p = null; });
    return L.p;
  },
  async recognizeLine(L, order, pre = '', all = false) {
    /* v0.32.1: (1) escala — a escrita é pequena na folha (letra ~17 unidades) e as coordenadas iam arredondadas: a forma das
       letras se perdia; agora a linha é ampliada para ~150 de altura antes de arredondar. (2) ordem — os traços iam da esquerda
       para a direita; agora vão na ORDEM EM QUE FORAM ESCRITOS (pingo do i, corte do t e acentos no fim da palavra, como o
       reconhecedor espera). (3) tempo proporcional ao caminho da caneta. (4) contexto — o fim da linha anterior vai em pre_context. */
    const k = clamp(150 / Math.max(1, L.h), 1, 10), ox = L.x1, oy = L.y1; let t = 0; const ink = [];
    const items = order ? L.items.slice().sort((a, b) => (order.get(a.e) ?? 0) - (order.get(b.e) ?? 0)) : L.items;
    for (const { e } of items) {
      const xs = [], ys = [], ts = [], p = e.pts, step = Math.max(1, Math.floor(p.length / 3 / 160)); // no máx. ~160 pontos por traço
      let px = null, py = null;
      for (let i = 0; i < p.length; i += 3 * step) { const x = (p[i] - ox) * k, y = (p[i + 1] - oy) * k; if (px !== null) t += Math.max(4, Math.round(Math.hypot(x - px, y - py) * 0.6)); xs.push(Math.round(x)); ys.push(Math.round(y)); ts.push(t); px = x; py = y; }
      t += 180; if (xs.length) ink.push([xs, ys, ts]);
    }
    const req = { writing_guide: { writing_area_width: Math.round((L.x2 - L.x1) * k) + 10, writing_area_height: Math.round(L.h * k) + 10 }, ink, language: this.lang, max_num_results: 5, max_completions: 0 };
    if (pre) req.pre_context = pre.slice(-40);
    /* v2.21: no Traço Nativo, com o modelo de português no tablet (ML Kit Digital Ink), a leitura é feita no aparelho: sem internet, mais
       rápida, com a área de escrita e o texto anterior (até 20 letras). Sem o modelo (ainda baixando) continua pelo Google, como antes. */
    if (await this.localReady()) {
      try { const r = await Native.ask('recInk', JSON.stringify({ s: ink, w: req.writing_guide.writing_area_width, h: req.writing_guide.writing_area_height, pre: (pre || '').slice(-20) }));
        if (r && r.ok && r.c && r.c.length) { const c = r.c.map((x) => String(x[0] || '')); c.scores = r.c.map((x) => x[1]); c.local = 1; return all ? c : c[0] || ''; } } catch (_) {}
    }
    const body = JSON.stringify({ options: 'enable_pre_space', requests: [req] });
    let lastErr;
    for (const url of this.URLS) {
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        if (j[0] !== 'SUCCESS') throw new Error(String(j[0]));
        const c = (j[1] && j[1][0] && j[1][0][1]) || []; return all ? c : c[0] || '';
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Falha no reconhecimento');
  },
  async recognize(strokes) { return (await this.recognizeLines(strokes)).text; },
  /* texto + posição de cada linha (a busca usa para destacar onde a palavra está escrita) */
  async recognizeLines(strokes) {
    const groups = this.groupLines(strokes), lines = [];
    const order = new Map(); strokes.forEach((e, i) => order.set(e, i)); let pre = ''; await this.loadDict();
    for (const L of groups) { const cands = await this.recognizeLine(L, order, pre, true), pick = this.pickCandidate(cands), t = pick.t; if (t.trim()) pre = t; if (t.trim()) lines.push({ ...(pick.alts.length ? { a: pick.alts } : {}), t, x: Math.round(L.x1), y: Math.round(L.y1), w: Math.round(L.x2 - L.x1), h: Math.round(L.h) }); }
    return { text: lines.map((l) => l.t).join('\n'), lines };
  },
  OCR_V: 4, // v4 (v0.32.2): escolhe entre sugestões e guarda alternativas; v2 guarda as linhas com posição; v3 (v0.32.1) lê com mais precisão — páginas lidas antes são relidas aos poucos

  /* ---- v0.32.2: sugestões — o reconhecedor devolve até 5 leituras; fica a que tem palavras que existem.
     Conhecidas: dicionário de português (vendor/palavras-pt.txt, 40 mil) e de inglês (vendor/palavras-en.txt, 25 mil: há
     conceitos em inglês) e o vocabulário das suas notas (textos digitados, leituras anteriores e texto dos PDFs) — termos técnicos.
     Regra BRANDA: a ordem do Google pesa (−0,45 por posição) e palavra desconhecida só tira 0,9; então uma alternativa só ganha
     quando a 1ª tem palavras claramente inexistentes e a outra não. As outras leituras ficam em line.a e também valem na busca. */
  dict: null, _dictP: null, vocab: new Set(), _vocabAt: 0,
  normW(w) { return w.toLowerCase().normalize('NFC'); },
  loadDict() {
    if (this.dict) return this.dict;
    if (!this._dictP) this._dictP = Promise.all(['vendor/palavras-pt.txt', 'vendor/palavras-en.txt'].map((u) => fetch(u).then((r) => (r.ok ? r.text() : '')).catch(() => '')))
      .then(([pt, en]) => { const d = new Set(); for (const w of pt.split('\n')) if (w) d.add(w); for (const w of en.split('\n')) if (w) d.add(w); this.dict = d; return d; });
    this.refreshVocab(); return this._dictP;
  },
  addVocab(text) { for (const w of String(text || '').match(/[\p{L}][\p{L}'-]*/gu) || []) if (w.length > 2) this.vocab.add(this.normW(w)); },
  refreshVocab() {
    if (Date.now() - this._vocabAt < 60000) return; this._vocabAt = Date.now();
    try { for (const h of Object.values(Store.heads || {})) { this.addVocab(h.title); for (const t of h.texts || []) this.addVocab(t[2]); } } catch (_) {}
  },
  async addPdfVocab(note) { /* texto dos PDFs da nota (se a busca já leu) */
    try { for (const b of new Set(note.pages.filter((p) => p.pdf).map((p) => p.pdf.blobId))) { const I = await DB.get('meta', 'pdftxt:' + b); if (I && I.pages) for (const ls of Object.values(I.pages)) for (const l of ls || []) this.addVocab(l[0]); } } catch (_) {}
  },
  wordScore(w) {
    const n = this.normW(w); if (/^[\d.,:;%º°ª/()+\-]+$/.test(n)) return 0.3; /* números, datas, artigos (5º, 3/4) */
    if (this.vocab.has(n) || (this.dict && this.dict.has(n))) return 1;
    if (n.length <= 2) return -0.4; /* sigla curta / letra solta: pouco peso */
    if (/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9][A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9/.\-]{1,11}$/.test(w)) return 0; /* sigla (TCP, IP, CF, TCP/IP, IPv4) */
    return -0.9;
  },
  pickCandidate(cands) {
    cands = (cands || []).filter((c) => typeof c === 'string');
    if (!cands.length) return { t: '', alts: [] };
    let best = 0, bs = -Infinity;
    cands.forEach((c, i) => { const ws = c.match(/[\p{L}\d][\p{L}\d'ºª./-]*/gu) || []; let sc = 0; for (const w of ws) sc += this.wordScore(w); sc = ws.length ? sc / Math.sqrt(ws.length) : -1; sc -= 0.45 * i; if (sc > bs + 1e-9) { bs = sc; best = i; } });
    const t = cands[best], alts = [...new Set(cands.filter((c, i) => i !== best && c.trim() && c !== t))].slice(0, 3);
    return { t, alts };
  },
  /* ---- Índice para a busca: lê as páginas em segundo plano ---- */
  queue: [], busy: false,
  pageSig(p) { let n = 0, L = 0, z = ''; for (const e of p.elements) if (e.type === 'stroke' && e.tool === 'pen') { n++; z = e.id; L += String(z).length; } return n + ':' + (n ? L + n - 1 : 0) + ':' + z; }, /* quantos, tamanho dos ids juntos com vírgula e o último */
  scheduleNote(note) {
    if (!this.enabled() || !navigator.onLine || !note) return;
    for (const p of note.pages) {
      const sig = this.pageSig(p);
      if (sig.startsWith('0:')) continue;
      if ((!p.ocr || p.ocr.sig !== sig || p.ocr.v !== this.OCR_V) && !this.queue.some((q) => q.pageId === p.id)) this.queue.push({ noteId: note.id, pageId: p.id });
    }
    this.run();
  },
  async live(noteId) { return Editor.note && Editor.note.id === noteId ? Editor.note : Store.getNote(noteId); }, // sempre a cópia mais nova
  /* v2.65.0: nota fechada → lê do banco só o cabeçalho e a página pedida (antes a nota inteira, duas vezes por página lida) */
  async livePage(q) {
    const open = Editor.note && Editor.note.id === q.noteId ? Editor.note : null, m = open || (DB.mem ? null : await DB.get('notes', q.noteId)); if (!m || (!open && !m.split)) { const n = await this.live(q.noteId); return n && { note: n, page: n.pages.find((p) => p.id === q.pageId) }; }
    const p = m.pages.find((x) => x.id === q.pageId); if (!p || open) return { note: m, page: p }; const E = (await DB.get('pages', q.noteId + '/' + q.pageId)) || []; for (const e of E) toPts32(e); return { note: m, page: { ...p, elements: E }, lite: 1 };
  },
  /* grava só a leitura da página no cabeçalho da nota fechada, numa transação (o que outro gravou nesse meio-tempo fica) */
  async keepLite(id, pid, ocr) {
    let at = -1; await DB._run(['notes'], 'readwrite', (t) => { const s = t.objectStore('notes'), r = s.get(id); r.onsuccess = () => { const m = r.result; if (!m) return; at = m.pages.findIndex((p) => p.id === pid); if (at < 0) return; m.pages[at].ocr = ocr; s.put(m); }; }); const h = Store.heads[id]; if (at < 0 || !h) return;
    const al = (ocr.lines || []).some((L) => L.a) ? '\n' + ocr.lines.map((L) => (L.a || []).join(' ')).join(' ') : '', T = (h.texts || []).filter((x) => !(x[0] === at && x[1] === '')); if (ocr.text) T.push([at, '', (ocr.text + al).slice(0, 1500)]); h.texts = T.sort((a, b) => a[0] - b[0]).slice(0, 300);
    await Store.saveHeads(); const n = Date.now(); Store.dirty.notes[id] = n; Store.dirty.lib = n; await Store.saveDirty(); Drive.schedule(); /* a leitura não muda o PDF: não manda refazer */
  },
  async run() {
    if (this.busy) return; this.busy = true; this.lastError = null;
    try {
      while (this.queue.length) {
        const q = this.queue.shift();
        if (Editor.note && Editor.note.id === q.noteId && Editor.action) { this.queue.push(q); await sleep(1500); continue; }
        let v = await this.livePage(q), note = v && v.note, page = v && v.page; if (!page) continue;
        const sig = this.pageSig(page); if (page.ocr && page.ocr.sig === sig && page.ocr.v === this.OCR_V) continue;
        let r; await this.addPdfVocab(note);
        try { r = await this.recognizeLines(page.elements); } catch (e) { console.warn('OCR', e); this.lastError = e.message; this.queue = []; break; }
        v = await this.livePage(q); note = v && v.note; page = v && v.page; if (!page || this.pageSig(page) !== sig) continue;
        page.ocr = { sig, text: r.text, lines: r.lines, v: this.OCR_V, at: Date.now() };
        if (Editor.note === note) Editor.saveDebounced(); else if (v.lite) { if (Store.heads[note.id]) await this.keepLite(note.id, q.pageId, page.ocr); } else if (Store.heads[note.id]) await Store.putNote(note); /* v0.30: nota que foi para a Lixeira não volta */
        await sleep(400);
      }
    } finally { this.busy = false; }
  },
  async indexAll(onProgress) {
    const ids = Object.keys(Store.heads); let k = 0;
    for (const id of ids) {
      const note = await this.live(id); if (!note) continue;
      this.scheduleNote(note); while (this.busy || this.queue.length) await sleep(300);
      if (this.lastError) throw new Error(this.lastError);
      onProgress && onProgress(++k, ids.length);
    }
  },
};

/* ===== Endireitar a escrita (alinhar na horizontal) ===== */
function straightenSelection() {
  const els = Editor.selElements(), page = Editor.pageById(Editor.sel.pageId);
  const lines = OCR.groupLines(els); if (!lines.length) return toast('Selecione escrita feita com a caneta');
  let changed = 0;
  for (const L of lines) {
    // inclinação pela regressão linear dos pontos da linha
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const { e } of L.items) for (let i = 0; i < e.pts.length; i += 3) { const x = e.pts[i], y = e.pts[i + 1]; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
    const den = n * sxx - sx * sx; if (!den) continue;
    const slope = (n * sxy - sx * sy) / den, ang = Math.atan(slope);
    if (Math.abs(ang) < 0.004 || Math.abs(ang) > 0.6) continue;
    const cx = (L.x1 + L.x2) / 2, cy = (L.y1 + L.y2) / 2;
    for (const { e } of L.items) { const cur = page.elements.find((x) => x.id === e.id); if (cur) { Editor.recReplace(page, cur, rotateEl(cur, -ang, cx, cy)); changed++; } }
  }
  Editor.opCommit();
  toast(changed ? `Escrita alinhada (${lines.length} linha${lines.length > 1 ? 's' : ''})` : 'A escrita já está reta', 1600);
}

/* ===== Reconhecer texto da seleção: copiar ou converter em caixa de texto ===== */
async function recognizeSelection() {
  const els = Editor.selElements(), page = Editor.pageById(Editor.sel.pageId);
  const strokes = els.filter((e) => e.type === 'stroke' && e.tool === 'pen');
  if (!strokes.length) return toast('Selecione escrita feita com a caneta');
  if (!navigator.onLine) return toast('O reconhecimento precisa de internet');
  const H = Progress.open('Reconhecendo escrita', { phase: strokes.length + ' traço(s) da seleção' }); /* v2.7.0 */
  let text;
  try { text = await OCR.recognize(strokes); } catch (e) { return H.fail('Não foi possível reconhecer: ' + e.message); }
  H.close();
  const ta = el('textarea', { style: { width: '100%', height: '160px', fontSize: '16px', fontFamily: 'inherit' } }); ta.value = text;
  const del = el('input', { type: 'checkbox' }); del.checked = true;
  const body = el('div', {}, el('div', { class: 'field' }, el('label', {}, 'Texto reconhecido (você pode corrigir antes de usar)'), ta),
    el('label', { class: 'chk' }, del, 'Ao converter, apagar a escrita à mão original'));
  const copy = async () => {
    try { await navigator.clipboard.writeText(ta.value); toast('Texto copiado'); }
    catch (_) { ta.focus(); ta.select(); try { document.execCommand('copy'); toast('Texto copiado'); } catch (__) { toast('Selecione o texto e use Copiar do teclado'); } }
    return false;
  };
  const res = await openModal({ title: 'Texto da escrita', body, wide: true, buttons: [{ label: 'Fechar', value: null }, { label: 'Copiar', action: copy }, { label: 'Converter em texto', cls: 'primary', value: 'convert' }] });
  if (res !== 'convert' || !ta.value.trim()) return;
  const b = bboxUnion(strokes), lines = OCR.groupLines(strokes);
  const lh = lines.length ? lines.reduce((s, L) => s + L.h, 0) / lines.length : 24;
  const size = clamp(Math.round(lh * 0.62), 10, 72);
  const tel = { id: uid(), type: 'text', x: b.x, y: b.y, auto: true, maxW: Math.max(b.w, 80), text: ta.value.trim(), size, color: strokes[0].color, bold: false };
  if (del.checked) for (const e of strokes) Editor.recRemove(page, e);
  Editor.recAdd(page, tel); Editor.opCommit();
  Editor.sel = { pageId: page.id, ids: new Set([tel.id]) }; Editor.requestRender();
}
