'use strict';
/* ===== v2.55.0: imagem como nota, no estilo dos PDFs (pedido de 26/12/2026) =====
   A imagem vira uma página de PDF (ImgPage.toPdf → importPdfFile): escrever, zoom, exportar, miniatura e backup são os mesmos do PDF.
   page.pdf.img = 1 só muda o nome na lista ("Imagem" em vez de "PDF").
   • JPEG comum entra com os bytes originais (sem perder qualidade); girado pela câmera (EXIF), CMYK, com perfil de cor diferente ou acima de MAXPX é regravado.
   • PNG/WebP e outros: sem perda (Flate) se couber em LOSSLESS; senão JPEG 95%. Transparência vira branco.
   • Folha na largura do A4 (em pé 794, deitada 1123) e altura na proporção. Muito comprida (altura > TALL × largura): várias páginas, cortadas numa faixa lisa. */
const ImgPage = {
  MAXPX: 12.6e6, LOSSLESS: 5e6, TALL: 3, CUT: 1.75,
  isImg(f) { return !!f && (/^image\//i.test(f.type || '') || (!f.type && /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|svg)$/i.test(f.name || ''))); },
  /* nome da nota: o do arquivo; nome automático de câmera ou print → "Imagem 26/12/26" */
  title(f) { const n = String(f.name || '').replace(/\.[a-z0-9]{2,5}$/i, '').trim(); return !n || /^whatsapp (image|imagem)/i.test(n) || /^(img|images?|imagem|screenshot|captura|print|pxl|dsc|dcim|photo|foto|whatsapp image|signal|telegram)?[\s_\-]*[\d_\-\s.:()]*(wa\d+)?$/i.test(n) || /^(screenshot|captura)[_\s\-]/i.test(n) || /^[0-9a-f\-]{16,}$/i.test(n) ? 'Imagem ' + new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : n; },

  /* o que interessa de um JPEG: tamanho, canais, giro da câmera e perfil de cor; null = não é um JPEG que dê para usar direto */
  jpeg(b) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return null; const o = { or: 1, icc: true }, u16 = (i) => (b[i] << 8) | b[i + 1]; let i = 2;
    while (i + 4 < b.length) {
      if (b[i] !== 0xff) return null; const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m === 0xda) break; const n = u16(i + 2), p = i + 4;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { if (m > 0xc2 || b[p] !== 8) return null; o.h = u16(p + 1); o.w = u16(p + 3); o.n = b[p + 5]; }
      const tx = (a, k) => String.fromCharCode(...b.subarray(a, a + k));
      if (m === 0xe1 && tx(p, 4) === 'Exif') { const t = p + 6, le = b[t] === 0x49, r2 = (x) => (le ? b[x] | (b[x + 1] << 8) : u16(x)), r4 = (x) => (le ? r2(x) + r2(x + 2) * 65536 : r2(x) * 65536 + r2(x + 2)), d = t + r4(t + 4), c = r2(d); for (let k = 0; k < c && k < 200; k++) if (r2(d + 2 + k * 12) === 0x112) o.or = r2(d + 2 + k * 12 + 8); }
      if (m === 0xe2 && tx(p, 11) === 'ICC_PROFILE') o.icc = /s\0?R\0?G\0?B/.test(tx(p, Math.min(n - 2, 4000)));
      i += 2 + n;
    }
    return o.w && o.h ? o : null;
  },
  async bmp(file) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (_) { /* SVG e alguns GIF: pelo <img> */ }
    const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); if (!im.naturalWidth) { im.width = 1600; im.height = 1200; } return im; }
    catch (_) { throw new Error(/hei[cf]/i.test(file.type + file.name) ? 'fotos HEIC não abrem aqui. Salve ou envie como JPG' : 'o arquivo não é uma imagem que dê para abrir'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  },
  async zip(cv, y, h) { /* RGB sem perda; null = o aparelho não comprime ou ficou grande demais */
    if (typeof CompressionStream === 'undefined') return null; const w = cv.width, d = cv.getContext('2d').getImageData(0, y, w, h).data, o = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < d.length; i += 4) { o[j++] = d[i]; o[j++] = d[i + 1]; o[j++] = d[i + 2]; }
    const r = new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); return r.length <= this.LOSSLESS ? r : null;
  },
  async jpg(cv, y, h, q) { let c = cv; if (y || h !== cv.height) { c = document.createElement('canvas'); c.width = cv.width; c.height = h; c.getContext('2d').drawImage(cv, 0, -y); } const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (!b) throw new Error('imagem grande demais para a memória'); return new Uint8Array(await b.arrayBuffer()); },
  /* onde cortar uma imagem comprida: a linha mais lisa perto do ponto ideal, para não partir uma linha de texto */
  cuts(cv) {
    const w = cv.width, H = cv.height, step = Math.round(w * this.CUT), out = [0]; if (H <= w * this.TALL) return [0, H]; const x = cv.getContext('2d');
    while (H - out[out.length - 1] > step * 1.35) { const at = out[out.length - 1] + step, r = Math.round(step * 0.22), y0 = at - r, n = Math.min(2 * r, H - y0), d = x.getImageData(0, y0, w, n).data, sx = Math.max(1, Math.floor(w / 300)); let best = 1e12, by = at, run = 0;
      for (let y = 0; y < n; y++) { let s = 0, p = -1; for (let i = 0; i < w; i += sx) { const k = (y * w + i) * 4, v = d[k] + d[k + 1] + d[k + 2]; if (p >= 0) s += Math.abs(v - p); p = v; } run = s < w / sx * 2 ? run + 1 : 0; const c = s - Math.min(run, 12) * 40 + Math.abs(y - r) * 0.15; if (c < best) { best = c; by = y0 + y - (run > 2 ? Math.floor(Math.min(run, 12) / 2) : 0); } }
      out.push(by); }
    out.push(H); return out;
  },
  /* uma imagem → páginas {d: bytes, f: filtro, n: canais, w, h} */
  async parts(file) {
    const b = new Uint8Array(await file.arrayBuffer()), J = this.jpeg(b); if (J && J.or === 1 && J.icc && (J.n === 3 || J.n === 1) && J.w * J.h <= this.MAXPX && J.h <= J.w * this.TALL) return [{ d: b, f: 'DCTDecode', n: J.n, w: J.w, h: J.h }];
    const im = await this.bmp(file), w0 = im.naturalWidth || im.width, h0 = im.naturalHeight || im.height, tall = h0 > w0 * this.TALL, k = Math.min(1, Math.sqrt((this.MAXPX * (tall ? 2 : 1)) / (w0 * h0)), 16000 / Math.max(w0, h0)), cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w0 * k)); cv.height = Math.max(1, Math.round(h0 * k)); const x = cv.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, cv.width, cv.height); if (im.close) im.close();
    const C = this.cuts(cv), out = []; for (let i = 1; i < C.length; i++) { const y = C[i - 1], h = C[i] - y, z = J ? null : await this.zip(cv, y, h); out.push({ d: z || (await this.jpg(cv, y, h, 0.95)), f: z ? 'FlateDecode' : 'DCTDecode', n: 3, w: cv.width, h, col: C.length > 2 }); } cv.width = cv.height = 0; return out;
  },
  async toPdf(files, onProg) { const L = []; for (const [i, f] of files.entries()) { try { L.push(...(await this.parts(f))); } catch (e) { throw new Error((files.length > 1 ? (f.name || 'imagem') + ': ' : '') + e.message); } if (onProg) onProg(i + 1, files.length); }
    const pg = L.map((p) => { const W = p.w > p.h && !p.col ? 1123 : 794; return { ...p, W: W * 0.75, H: (W * 0.75 * p.h) / p.w }; }); return new File([pdfOfImages(pg)], (files[0].name || 'imagem').replace(/\.[a-z0-9]+$/i, '') + '.pdf', { type: 'application/pdf' }); },
  /* páginas prontas para uma nota (ou null, com o erro na janela) */
  async pages(files, title = 'Importando imagem') {
    const H = Progress.open(title, { unit: files.length > 1 ? 'imagens' : '', phase: files.length > 1 ? '' : files[0].name || '', mini: true });
    try { const P = await importPdfFile(await this.toPdf(files, (i, t) => H.set({ done: i, total: t }))); for (const p of P) p.pdf.img = 1; files.length > 1 ? H.ok(`${files.length} imagens`) : H.close(); return P; } catch (e) { console.error(e); H.fail('Não deu para importar: ' + e.message); return null; }
  },
  async note(files, folderId, title) { const P = await this.pages(files); if (!P) return null; const n = newNote({ title: title || this.title(files[0]), folderId, mode: 'pages', template: { ...Store.settings.template, type: 'blank' } }); n.pages = P; await Store.putNote(n); try { await Store.setThumb(n.id, await pageThumb(n, n.pages[0])); } catch (e) { console.warn('miniatura', e); } return n; },
  /* Novo › Importar imagem. Várias: uma nota só, com uma página para cada, ou uma nota para cada */
  async pick(folderId) {
    const L = (await pickFile('image/*', true)) || []; if (!L.length) return; let one = true;
    if (L.length > 1) { const r = await openModal({ title: `${L.length} imagens`, body: el('p', {}, 'Juntar numa nota só, com uma página para cada imagem, ou fazer uma nota para cada?'), buttons: [{ label: 'Cancelar', value: null }, { label: 'Uma nota para cada', value: 'n' }, { label: 'Uma nota só', cls: 'primary', value: '1' }] }); if (!r) return; one = r === '1'; }
    if (one) { const n = await this.note(L, folderId); if (n) App.openNote(n.id); return; }
    for (const f of L) if (!(await this.note([f], folderId))) break; Library.render();
  },
  /* na nota aberta: entram como páginas no fim */
  async insert() { const L = (await pickFile('image/*', true)) || []; if (!L.length) return false; const P = await this.pages(L, 'Inserindo imagem'); if (!P) return false; Editor.recPages(() => Editor.note.pages.push(...P)); return true; },
};
/* PDF mínimo com uma imagem por página: [{d, f, n, w, h, W, H}] (W, H em pontos) */
function pdfOfImages(L) {
  const enc = new TextEncoder(), out = [], at = []; let off = 0; const push = (d) => { const b = typeof d === 'string' ? enc.encode(d) : d; out.push(b); off += b.length; }, obj = (i, s) => { at[i] = off; push(`${i} 0 obj\n${s}`); };
  push('%PDF-1.4\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'); obj(2, `<< /Type /Pages /Kids [${L.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${L.length} >>\nendobj\n`);
  L.forEach((p, i) => { const k = 3 + i * 3, W = p.W.toFixed(2), H = p.H.toFixed(2), c = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(k, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${k + 2} 0 R >> >> /Contents ${k + 1} 0 R >>\nendobj\n`); obj(k + 1, `<< /Length ${c.length} >>\nstream\n${c}\nendstream\nendobj\n`);
    obj(k + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /${p.n === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /${p.f} /Length ${p.d.length} >>\nstream\n`); push(p.d); push('\nendstream\nendobj\n'); });
  const n = 3 + L.length * 3, x = off; push(`xref\n0 ${n}\n0000000000 65535 f \n` + at.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`); return new Blob(out, { type: 'application/pdf' });
}
