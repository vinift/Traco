'use strict';
/* ===== v0.30 — tela de exportar (estilo Notewise), PDFs recentes e menu "⋯" da nota =====
   • ExportPanel.open(note, {sel, back}): folha de exportar (PDF ou imagens, páginas, PDF_QUALITIES de pdfopen.js, gerados há pouco).
   • RecentPdfs: os últimos PDFs gerados ficam no cache 'traco-recent-pdf' (não vão para o Drive), até 8 arquivos / 80 MB.
   • O menu da nota (NoteMenu) e as folhas ficam em pane.js. */

const RecentPdfs = {
  C: 'traco-recent-pdf', MAX: 8, MAXB: 80 * 1024 * 1024,
  async list() {
    try { const c = await caches.open(this.C), out = []; for (const r of await c.keys()) { const res = await c.match(r); if (!res) continue; out.push({ key: r.url, name: decodeURIComponent(res.headers.get('x-name') || 'nota.pdf'), at: +res.headers.get('x-at') || 0, size: +res.headers.get('content-length') || +res.headers.get('x-size') || 0, note: res.headers.get('x-note') || '', type: res.headers.get('content-type') || 'application/pdf' }); } return out.sort((a, b) => b.at - a.at); }
    catch (_) { return []; }
  },
  async add(blob, name, noteId) {
    try {
      const c = await caches.open(this.C), at = Date.now();
      await c.put('./recent/' + at, new Response(blob, { headers: { 'content-type': blob.type || 'application/pdf', 'x-name': encodeURIComponent(name), 'x-at': String(at), 'x-size': String(blob.size), 'x-note': noteId || '' } }));
      const all = await this.list(); let tot = 0;
      for (const [i, f] of all.entries()) { tot += f.size; if (i >= this.MAX || tot > this.MAXB) await c.delete(f.key); }
    } catch (e) { console.warn('recentes', e); }
  },
  async file(f) { const res = await (await caches.open(this.C)).match(f.key); if (!res) return null; const b = await res.blob(); return new File([b], f.name, { type: f.type }); },
  async remove(f) { try { await (await caches.open(this.C)).delete(f.key); } catch (_) {} },
};

/* "2-5, 8" → conjunto de índices (0 a n-1) */
function parsePageRange(txt, n) {
  const out = new Set(); for (const part of String(txt).split(/[,;\s]+/)) { if (!part) continue; const m = part.match(/^(\d+)(?:-(\d+))?$/); if (!m) continue; let a = +m[1], b = m[2] ? +m[2] : a; if (a > b) [a, b] = [b, a]; for (let i = Math.max(1, a); i <= Math.min(n, b); i++) out.add(i - 1); } return out;
}
function rangeText(sel, n) { const a = [...sel].sort((x, y) => x - y), parts = []; for (let i = 0; i < a.length; i++) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; parts.push(i === j ? String(a[i] + 1) : a[i] + 1 + '-' + (a[j] + 1)); i = j; } return parts.join(', '); }
function fmtSize(b) { return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }
function fmtWhen(t) { const d = Date.now() - t; if (d < 60000) return 'agora'; if (d < 3600000) return Math.round(d / 60000) + ' min atrás'; if (d < 86400000) return Math.round(d / 3600000) + ' h atrás'; return new Date(t).toLocaleDateString('pt-BR'); }

/* v2.34.0: Exportar numa folha da direita (Pane, js/pane.js): formato, páginas, qualidade e pronto. Vale para a nota aberta e para as das Pastas.
   sel = páginas já escolhidas (vindas da folha de Páginas); back = o que o "voltar" reabre (menu da nota). */
const ExportPanel = {
  async open(note, { sel: pre = null, back = null } = {}) {
    if (!note) return;
    if (Editor.note && Editor.note.id === note.id) { try { await Editor.saveNow(); } catch (_) { /* segue com a nota da memória */ } note = Editor.note; }
    const S = Store.settings, n = note.pages.length, cur = Editor.note === note ? Editor.currentPageIndex() : -1, inf = note.mode === 'infinite', all = () => new Set(note.pages.map((_, i) => i)), marks = new Set(note.pages.map((p, i) => (p.bookmark ? i : -1)).filter((i) => i >= 0));
    let scope = pre && pre.size ? 'sel' : 'all', sel = pre && pre.size ? new Set(pre) : all(), fmt = S.exportFmt || 'pdf', q = Math.max(0, PDF_QUALITIES.findIndex((x) => x.k === (S.pdfQuality || 'normal')));
    const box = Pane.open('r', 'Exportar'), seg = (L, val, on) => { const g = el('div', { class: 'np-seg', role: 'group' }); for (const [k, t] of L) { const b = el('button', { class: 'td-p', 'data-k': k, 'aria-pressed': String(k === val()), onclick: () => { on(k); [...g.children].forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.k === val()))); paint(); } }, t); g.append(b); } return g; };
    const range = el('input', { class: 'np-in', placeholder: `Ex.: 2-5, 8 (de 1 a ${n})`, 'aria-label': 'Intervalo de páginas', inputmode: 'text', oninput: () => { sel = parsePageRange(range.value, n); paint(); } });
    const pick = (k) => { scope = k; sel = k === 'all' ? all() : k === 'cur' ? new Set([cur]) : k === 'mk' ? new Set(marks) : k === 'sel' ? new Set(pre) : parsePageRange(range.value, n); range.classList.toggle('hidden', k !== 'rng'); if (k === 'rng') setTimeout(() => range.focus(), 30); };
    const qn = el('span', {}), qd = el('p', { class: 'np-p' }), Q = PDF_QUALITIES.length - 1, qt = Pane.track('Qualidade', q / Q, (f) => { q = Math.round(f * Q); qt.set(q / Q); paint(); }), qw = el('div', {}, el('div', { class: 'np-lb' }, el('b', {}, 'Qualidade'), qn), el('div', { class: 'np-qt' }, qt), qd);
    /* enviar o PDF (nota inteira) para a pasta da nota no Drive, no lugar do PDF do backup (v0.57) */
    const canDrive = typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth(), drv = canDrive ? Conf.sw('Mandar também para o Drive', () => !!S.exportDrive, (v) => { S.exportDrive = v; Store.saveSettings(); }) : null;
    const drvRow = canDrive ? el('div', { class: 'np-drv' }, el('div', {}, el('b', {}, 'Mandar também para o Drive'), el('small', {}, 'No lugar do PDF do backup desta nota')), drv) : null;
    const share = el('button', { class: 'np-go td-p', onclick: () => run('share') }, 'Compartilhar'), save = el('button', { class: 'np-lk td-p', onclick: () => run('save') }, 'Salvar no tablet'), rec = el('div', { class: 'np-rec' });
    const paint = () => { qn.textContent = PDF_QUALITIES[q].name; qd.textContent = PDF_QUALITIES[q].desc; qw.classList.toggle('hidden', fmt !== 'pdf'); if (drvRow) drvRow.classList.toggle('hidden', fmt !== 'pdf' || sel.size !== n); share.disabled = save.disabled = !sel.size; };
    const scopes = [['all', inf ? 'A nota' : 'Todas'], !inf && cur >= 0 && n > 1 ? ['cur', 'Esta'] : null, marks.size && marks.size < n ? ['mk', `Marcadas (${marks.size})`] : null, pre && pre.size ? ['sel', `Escolhidas (${pre.size})`] : null, !inf && n > 1 ? ['rng', 'Intervalo'] : null].filter(Boolean);
    range.classList.add('hidden');
    box.append(el('div', { class: 'np-h np-hx' }, back ? Pane.btn('back', 'Voltar às opções', () => back()) : null, el('h2', {}, 'Exportar'), Pane.btn('x', 'Fechar', () => Pane.close())),
      el('div', { class: 'np-ml np-sc np-x' }, Editor.note === note ? null : el('p', { class: 'np-p' }, note.title || 'Nota'),
        el('h3', {}, 'Formato'), seg([['pdf', 'PDF'], ['img', 'Imagens']], () => fmt, (k) => { fmt = k; }),
        el('h3', {}, 'Páginas'), seg(scopes, () => scope, pick), range, qw, drvRow, el('div', { class: 'np-end' }, share, save), rec));
    paint(); if (back) Pane.cur.back = () => { back(); return true; };
    const run = (act) => { if (!sel.size) return; S.exportFmt = fmt; S.pdfQuality = PDF_QUALITIES[q].k; Store.saveSettings(); Pane.close(); this.make(note, sel, fmt, PDF_QUALITIES[q], act, !!(canDrive && S.exportDrive && fmt === 'pdf' && sel.size === n)); };
    /* gerados há pouco: compartilhar ou salvar de novo */
    const L = await RecentPdfs.list(); if (!L.length || !rec.isConnected) return; rec.append(el('h3', {}, 'Gerados há pouco'));
    for (const f of L.slice(0, 5)) {
      let file = null; RecentPdfs.file(f).then((x) => (file = x));
      rec.append(el('div', { class: 'np-ri' }, el('div', {}, el('b', {}, f.name), el('small', {}, fmtWhen(f.at) + ', ' + fmtSize(f.size))),
        Pane.btn('download', 'Salvar de novo', () => { if (file) { downloadBlob(file, f.name); toast('Salvo em Downloads', 1500); } }),
        Pane.btn('external', 'Compartilhar de novo', () => { if (!file) return toast('Carregando…', 800); const fl = { files: [file], title: f.name }; if (navigator.canShare && navigator.canShare(fl)) navigator.share(fl).catch((e) => e && e.name !== 'AbortError' && toast('Não deu para compartilhar: ' + e.message, 3000)); else downloadBlob(file, f.name); })));
    }
  },
  async make(note, sel, fmt, Q, act, toDrive) {
    const n = note.pages.length, idx = [...sel].sort((a, b) => a - b), sub = idx.length === n ? note : { ...note, pages: idx.map((i) => note.pages[i]) };
    const base = safeName(note.title) + (idx.length === n ? '' : ' (pág. ' + rangeText(sel, n) + ')');
    const H = Progress.open(fmt === 'pdf' ? 'Gerando PDF' : 'Gerando imagens', { unit: 'páginas', phase: base }); /* v2.7.0 */
    try {
      if (fmt === 'pdf') {
        const say = (i, t) => H.set({ done: i, total: t }), pk = typeof Pack !== 'undefined' ? await Pack.pdf(note.id, { idx: idx.length === n ? null : idx, opts: Q.opts }, say) : null, blob = (pk && pk.blob) || await exportNotePdf(sub, say, Q.opts); /* v2.65.0: no worker, a tela segue livre */
        const name = base + '.pdf'; await RecentPdfs.add(blob, name, note.id); H.ok(`${name} · ${fmtSize(blob.size)}`);
        if (toDrive) { const HD = Progress.open('Enviando o PDF para o Drive', { phase: name }); HD.set({ info: { Tamanho: fmtSize(blob.size) } }); Drive.uploadExportPdf(note, blob).then(() => HD.ok('PDF no Drive atualizado')).catch((e) => HD.fail('Drive: ' + (e.needAuth ? 'conecte o Drive' : e.message))); }
        if (act === 'share') return sharePdfReady(blob, name, note.title);
        downloadBlob(blob, name); toast('PDF salvo em Downloads (também fica em "Gerados recentemente")', 2600);
      } else {
        const files = [];
        for (const [k, i] of idx.entries()) { H.set({ done: k, total: idx.length, cur: 'Página ' + (i + 1) }); let b = typeof Pack !== 'undefined' ? await Pack.img(note.id, i, { scale: 2 }) : null; if (!b) { const cv = await renderPageCanvas(note, note.pages[i], 2); b = await new Promise((r) => cv.toBlob(r, 'image/png')); cv.width = cv.height = 0; } files.push(new File([b], base + ' - página ' + (i + 1) + '.png', { type: 'image/png' })); }
        H.ok(files.length + ' imagem(ns) prontas'); if (act === 'share') return shareFilesReady(files, note.title);
        for (const f of files) downloadBlob(f, f.name); toast(files.length + ' imagem(ns) salvas em Downloads', 2200);
      }
    } catch (e) { console.error(e); H.fail('Erro ao exportar: ' + e.message); }
  },
};
/* várias imagens: a janela "pronto" garante o toque recente que o Android exige para compartilhar */
function shareFilesReady(files, title) {
  const can = !!(navigator.share && navigator.canShare && navigator.canShare({ files }));
  if (!can) { for (const f of files) downloadBlob(f, f.name); return toast('Este aparelho não deixou compartilhar direto: salvei em Downloads', 3500); }
  return openModal({ title: 'Imagens prontas', body: el('p', {}, files.length + (files.length === 1 ? ' imagem' : ' imagens')), buttons: [
    { label: 'Salvar', action: () => { for (const f of files) downloadBlob(f, f.name); return true; } },
    { label: 'Compartilhar', cls: 'primary', action: () => { navigator.share({ files, title }).catch((e) => e && e.name !== 'AbortError' && toast('Não deu para compartilhar: ' + e.message, 3000)); return true; } },
  ] });
}

function noteDetails(note) {
  const dt = (t) => (t ? new Date(t).toLocaleString('pt-BR') : '—'); let els = 0; for (const p of note.pages) els += p.elements.length;
  const row = (a, b) => el('div', { class: 'nm-det' }, el('span', {}, a), el('b', {}, b));
  openModal({ title: 'Detalhes', body: el('div', {}, row('Título', note.title || '—'), row('Páginas', String(note.pages.length)), row('Itens (traços, textos…)', String(els)), row('PDFs importados', String(new Set(note.pages.filter((p) => p.pdf).map((p) => p.pdf.blobId)).size)), row('Criada', dt(note.created)), row('Modificada', dt(note.updated))), buttons: [{ label: 'Fechar', cls: 'primary', value: true }] });
}

/* ===== v0.48: ir para página rápido =====
   Toque no contador "1 / N" do topo (ou ⋯ → Vá para página, ou botão da caneta 'gotoPage'): teclado numérico grande.
   Vai sozinho quando o número digitado não pode mais crescer (ex.: "5" numa nota de 12 páginas); senão toque em Ir (ou Enter).
   Também: primeira / anterior / próxima / última, páginas marcadas e "Todas as páginas" (o painel de antes). */
const GoPage = {
  open(anchor, after) {
    const note = Editor.note; if (!note || note.mode === 'infinite') return toast('Notas em tela infinita não têm páginas', 1600);
    const N = note.pages.length, cur = Editor.currentPageIndex() + 1; let typed = '';
    const box = el('div', { class: 'gp-pop' }), disp = el('div', { class: 'gp-disp' }), hint = el('small', { class: 'gp-hint' });
    const close = () => { removeEventListener('keydown', onKey, true); closePop(); };
    const go = (k) => { k = clamp(k, 1, N); close(); Editor.goToPage(k - 1); if (after) after(); };
    const show = () => { disp.textContent = typed || String(cur); disp.classList.toggle('ph', !typed); const k = +typed; hint.textContent = typed ? (k >= 1 && k <= N ? (k * 10 <= N ? 'toque em Ir ou continue digitando' : '') : 'não existe (1–' + N + ')') : 'digite o número · ' + N + (N === 1 ? ' página' : ' páginas'); };
    const digit = (d) => { if (typed.length >= String(N).length && typed) return; typed = (typed + d).replace(/^0+/, ''); show(); const k = +typed; if (k >= 1 && k <= N && k * 10 > N) setTimeout(() => go(k), 120); };
    const back = () => { typed = typed.slice(0, -1); show(); };
    const ok = () => { const k = +typed; if (k >= 1 && k <= N) go(k); else if (!typed) close(); };
    const key = (lb, fn, cls = '') => el('button', { class: 'gp-key ' + cls, onclick: fn }, lb);
    const pad = el('div', { class: 'gp-pad' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => key(String(d), () => digit(String(d)))), key(iconEl('bksp'), back, 'gp-fn'), key('0', () => digit('0')), key('Ir', ok, 'gp-ok'));
    const nav = el('div', { class: 'gp-nav' }, key('⇤', () => go(1), 'gp-fn'), key('‹', () => go(cur - 1), 'gp-fn'), key('›', () => go(cur + 1), 'gp-fn'), key('⇥', () => go(N), 'gp-fn'));
    nav.children[0].title = 'Primeira'; nav.children[1].title = 'Anterior'; nav.children[2].title = 'Próxima'; nav.children[3].title = 'Última';
    const marks = note.pages.map((p, i) => (p.bookmark ? i + 1 : 0)).filter(Boolean);
    box.append(...[el('div', { class: 'gp-head' }, el('b', {}, 'Ir para a página'), el('span', {}, 'atual: ' + cur + ' de ' + N)), disp, hint, pad, nav,
      marks.length ? el('div', { class: 'gp-marks' }, el('small', {}, 'Marcadas'), ...marks.slice(0, 24).map((k) => el('button', { class: 'gp-mark' + (k === cur ? ' on' : ''), onclick: () => go(k) }, String(k)))) : null,
      el('button', { class: 'btn ghost gp-all', onclick: () => { close(); pagesPanel(); } }, 'Todas as páginas…')].filter(Boolean));
    const onKey = (e) => { if (!box.isConnected) return removeEventListener('keydown', onKey, true); if (/^[0-9]$/.test(e.key)) digit(e.key); else if (e.key === 'Backspace') back(); else if (e.key === 'Enter') ok(); else if (e.key === 'Escape') close(); else return; e.preventDefault(); e.stopPropagation(); };
    addEventListener('keydown', onKey, true);
    let a = anchor || $('#hudPage'); const r = a && a.getBoundingClientRect(); if (!r || !r.width) a = { getBoundingClientRect: () => ({ left: innerWidth / 2 - 1, right: innerWidth / 2 + 1, top: 60, bottom: 62, width: 2, height: 2 }) }; /* escondido (escrevendo/tela cheia): abre no alto, no meio */
    show(); openPop(a, box);
  },
};
