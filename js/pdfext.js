'use strict';
/* ===== v2.75.0 — PDF da aula marcado fora do Traço =====
   Pedido: passar marca-texto ou deixar um recado num PDF de aula no computador (PdfCraft, sobre o arquivo do Drive) e ver no app.
   O PDF importado mora no Drive como arquivo-<blobId>.pdf e era enviado uma vez só. Aqui o app pergunta ao Drive quais mudaram
   (modifiedTime > cfg.extT; confirma pelo sha256Checksum), baixa e troca SÓ o anexo em 'blobs'. A nota (traços, textos) não é tocada.
   • PdfRenderer do Android não desenha anotações: flat() as incorpora na página da cópia local. No Drive elas continuam editáveis.
   • Só aceita o arquivo se páginas e tamanhos forem os mesmos (senão a escrita da nota ficaria fora do lugar).
   • Nota aberta com esse PDF: espera fechar. O arquivo no Drive ganha appProperties.ext = '1' (a restauração também passa pelo flat). */
const PdfExt = {
  busy: false, last: 0, told: new Set(),
  on() { return typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth() && navigator.onLine && !Drive.restoring && !Drive.running; },
  async sha(blob) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join(''); },
  open(id) { return typeof Editor !== 'undefined' && (this.uses(Editor.note, id) || (typeof Split !== 'undefined' && this.uses(Split.note, id))); }, /* aberta em qualquer lado da tela dividida */
  uses(note, id) { return !!note && (note.pages || []).some((p) => p.pdf && p.pdf.blobId === id); },

  async check(force) {
    if (this.busy || !this.on() || (!force && (Date.now() - this.last < 60000 || Drive.userBusy()))) return 0;
    this.busy = true; this.last = Date.now(); let n = 0;
    try {
      const since = Drive.cfg.extT || 0; let top = since, hold = false;
      const L = await Drive.query(`appProperties has { key='traco' and value='blob' } and mimeType='application/pdf'` + (since ? ` and modifiedTime > '${new Date(since).toISOString()}'` : ''), ',sha256Checksum');
      for (const f of L) {
        const t = Date.parse(f.modifiedTime) || 0, id = f.appProperties && f.appProperties.blobId; let ok = true;
        /* 1ª vez: arquivo que nunca mudou depois de enviado não precisa ser conferido */
        if (id && f.sha256Checksum && (since || t - Date.parse(f.createdTime) > 10000)) try { const r = await this.one(f, id); if (r === 'wait') ok = false; else if (r) n++; } catch (e) { ok = false; console.warn('PDF de fora', e); if (typeof logError === 'function') logError(e, 'PDF de fora'); }
        if (ok) top = Math.max(top, t); else hold = true;
      }
      if (!hold && top !== since) { Drive.cfg.extT = top; Store.saveSettings(); } /* algum ficou para depois: pergunta de novo a partir do mesmo ponto (os já feitos saem pelo sha) */
      if (n) { toast(n > 1 ? `${n} PDFs de aula atualizados com as marcações de fora` : 'PDF da aula atualizado com as marcações de fora', 3500); Drive.schedule(); }
    } catch (e) { console.warn('PDF de fora', e); } finally { this.busy = false; }
    return n;
  },
  async one(f, id) {
    const key = 'b:' + id, e = Drive.entry(key) || { id: f.id, parent: (f.parents || [])[0] }, sha = f.sha256Checksum;
    if (e.sha === sha) return false;
    const old = await Store.getBlob(id); if (!old) return false;
    if (!e.sha && (await this.sha(old)) === sha) { await Drive.setEntry(key, { ...e, sha }); return false; }
    if (this.open(id)) { if (!this.told.has(sha)) { this.told.add(sha); toast('O PDF desta aula mudou no computador. Feche e abra a nota para ver.', 5000); } return 'wait'; }
    const raw = await Drive.download(f, 'blob'); if ((await this.sha(raw)) !== sha) return 'wait'; /* mudou de novo no meio */
    let nb = null; try { nb = await this.flat(raw, old); } catch (er) { console.warn('PDF de fora: não abriu', er); }
    if (!nb) { await Drive.setEntry(key, { ...e, sha }); toast(`O PDF "${await this.title(id)}" mudou de páginas fora do Traço. A nota ficou com o PDF de antes.`, 7000); return false; }
    if (this.open(id)) return 'wait'; /* abriu a nota enquanto baixava */
    await DB.put('blobs', nb, id); await Drive.setEntry(key, { ...e, sha }); await this.refresh(id);
    try { await Drive.api('PATCH', `https://www.googleapis.com/drive/v3/files/${f.id}?fields=id`, { body: JSON.stringify({ appProperties: { ext: '1' } }), headers: { 'Content-Type': 'application/json' } }); } catch (er) { console.warn('PDF de fora: marca', er); }
    return true;
  },
  async notesOf(id) { const out = []; for (const k of Object.keys(Store.heads)) { const n = await DB.get('notes', k); if (this.uses(n, id)) out.push(k); } return out; }, /* só os metadados */
  async title(id) { const k = (await this.notesOf(id))[0]; return (k && Store.heads[k] && Store.heads[k].title) || 'sem nota'; },
  /* esquece tudo o que foi feito com o arquivo antigo */
  async refresh(id) {
    const d = PdfCache.docs.get(id); PdfCache.docs.delete(id); if (d) d.then((x) => x && x.destroy && x.destroy()).catch(() => {});
    for (const k of [...PdfCache.bmps.keys()]) if (k.startsWith(id + ':')) PdfCache.bmps.delete(k);
    if (typeof NatPdf !== 'undefined' && NatPdf.on()) { NatPdf.list(); NatPdf.drop(id); NatPdf.push(id); }
    if (typeof LocalBak !== 'undefined' && LocalBak.st && LocalBak.st.b && LocalBak.st.b[id]) { delete LocalBak.st.b[id]; try { await LocalBak.save(); } catch (_) {} } /* a cópia no tablet grava o novo */
    for (const k of await this.notesOf(id)) Store.dirty.pdfs[k] = Date.now(); await Store.saveDirty(); /* o PDF da nota no Drive sai de novo, já com as marcações */
  },

  /* devolve o PDF com as anotações incorporadas nas páginas; null se as páginas não batem com as do antigo */
  async flat(raw, old) {
    const L = await loadPdfLib(), open = async (b) => L.PDFDocument.load(new Uint8Array(await b.arrayBuffer()), { ignoreEncryption: true, updateMetadata: false });
    const doc = await open(raw), P = doc.getPages();
    if (old) { const Q = (await open(old)).getPages(), box = (p) => { const c = p.getCropBox(); return [c.x, c.y, c.width, c.height, p.getRotation().angle % 360]; }; if (Q.length !== P.length || Q.some((q, i) => { const a = box(q), b = box(P[i]); return a.some((v, j) => Math.abs(v - b[j]) > 1); })) return null; }
    if (doc.isEncrypted) return raw; /* o pdf-lib não regrava PDF protegido: fica como veio (a página da web mostra as anotações) */
    let n = 0, font = null; const N = L.PDFName.of.bind(L.PDFName), ctx = doc.context, nums = (a) => a.asArray().map((x) => ctx.lookup(x, L.PDFNumber).asNumber());
    for (const pg of P) {
      const A = pg.node.Annots(); if (!A) continue; const keep = [], ops = [], notes = [];
      for (let i = 0; i < A.size(); i++) {
        const ref = A.get(i); let used = false;
        try {
          const a = ctx.lookup(ref, L.PDFDict), st = String(a.get(N('Subtype'))), fl = a.lookup(N('F')), F = fl ? fl.asNumber() : 0;
          if (!['/Link', '/Widget', '/Popup'].includes(st) && !(F & 34)) { /* 2 = escondida, 32 = não mostrar */
            const ap = a.lookup(N('AP')); let v = ap && ap.lookup(N('N')), r = ap && ap.get(N('N'));
            if (v && !(v instanceof L.PDFStream) && v.get) { const s = a.get(N('AS')); r = s && v.get(s); v = s && v.lookup(s); }
            if (v instanceof L.PDFStream) {
              const R = nums(a.lookup(N('Rect'))), B = nums(v.dict.lookup(N('BBox'))), m0 = v.dict.lookup(N('Matrix')), M = m0 ? nums(m0) : [1, 0, 0, 1, 0, 0];
              const X = [], Y = []; for (const [x, y] of [[B[0], B[1]], [B[2], B[1]], [B[0], B[3]], [B[2], B[3]]]) { X.push(M[0] * x + M[2] * y + M[4]); Y.push(M[1] * x + M[3] * y + M[5]); }
              const x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(...X) - x0, h = Math.max(...Y) - y0, rx = Math.min(R[0], R[2]), ry = Math.min(R[1], R[3]), sx = w ? Math.abs(R[2] - R[0]) / w : 1, sy = h ? Math.abs(R[3] - R[1]) / h : 1;
              if (!(r instanceof L.PDFRef)) r = ctx.register(v);
              ops.push(L.pushGraphicsState(), L.concatTransformationMatrix(sx, 0, 0, sy, rx - x0 * sx, ry - y0 * sy), L.drawObject(pg.node.newXObject('TrExt', r)), L.popGraphicsState()); used = true;
              const c = a.lookup(N('Contents')); if (st === '/Text' && c && c.decodeText) notes.push([Math.max(R[0], R[2]), Math.max(R[1], R[3]), c.decodeText()]);
            }
          }
        } catch (e) { console.warn('anotação', e); }
        if (used) n++; else keep.push(ref);
      }
      if (!ops.length) continue;
      pg.pushOperators(...ops); pg.node.set(N('Annots'), ctx.obj(keep));
      for (const [x, y, s] of notes) { /* recado (ícone): no app não há como tocar para ler, então o texto fica ao lado */
        if (!s.trim()) continue; font = font || await doc.embedFont(L.StandardFonts.Helvetica); this.memo(L, pg, font, x + 3, y, s);
      }
    }
    return n ? new Blob([await doc.save()], { type: 'application/pdf' }) : raw.type === 'application/pdf' ? raw : new Blob([raw], { type: 'application/pdf' });
  },
  memo(L, pg, font, x, y, s) {
    const ok = new Set(font.getCharacterSet()), t = [...s.normalize('NFC')].map((c) => (c === '\n' ? c : ok.has(c.codePointAt(0)) ? c : ' ')).join(''), Z = 9, W = 150, C = pg.getCropBox(), rows = [];
    for (const par of t.split('\n')) { let l = ''; for (const w of par.split(/\s+/)) { const k = l ? l + ' ' + w : w; if (l && font.widthOfTextAtSize(k, Z) > W) { rows.push(l); l = w; } else l = k; } rows.push(l); }
    const R = rows.slice(0, 12), w = Math.min(W, Math.max(...R.map((r) => font.widthOfTextAtSize(r, Z)))) + 8, h = R.length * Z * 1.25 + 6;
    if (x + w > C.x + C.width) x = Math.max(C.x, x - w - 26); y = Math.min(C.y + C.height, Math.max(C.y + h, y)); /* sem espaço à direita: do outro lado do ícone */
    pg.drawRectangle({ x, y: y - h, width: w, height: h, color: L.rgb(1, 0.96, 0.7), borderColor: L.rgb(0.85, 0.7, 0.2), borderWidth: 0.6 });
    R.forEach((r, i) => pg.drawText(r, { x: x + 4, y: y - 3 - Z - i * Z * 1.25 + 1.5, size: Z, font, maxWidth: W + 40, color: L.rgb(0.15, 0.15, 0.15) }));
  },
};
if (typeof importScripts !== 'function') {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => PdfExt.check(), 2500); });
  setTimeout(() => PdfExt.check(true), 9000);
  setInterval(() => { if (!document.hidden) PdfExt.check(); }, 180000);
}
