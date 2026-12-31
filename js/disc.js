'use strict';
/* ===== v2.82.0: setores das Pastas e disciplinas da faculdade (desenho B, escolhido por ele em 30/12/2026) =====
   • Setor: a aba Pastas mostra um por vez (S.shfSec): Concurso, Faculdade ou Outros. O setor é da pasta principal: f.sec, ou deduzido
     (tem matéria dentro = concurso; tem disciplina = faculdade; senão, outros). Com uma pasta principal só no setor, o conteúdo dela aparece direto.
   • Disciplina (f.disc = 1): terceiro tipo de pasta. Fica FORA do plano, da meta, da revisão e dos cartões (nada disso olha para ela: não é f.subject).
     f.kept = 1: guardada (a disciplina ou a pasta do período): vira uma linha no fim, nada é movido nem apagado.
   • Divisões: Leituras, Slides do professor e Programa são subpastas de verdade (f.div = l|s|p, ou reconhecidas pelo nome), criadas só quando recebem o
     primeiro PDF. Assim o Drive e o PdfCraft do notebook já as copiam sem saber de nada.
   • Tempo: sessões de notas de disciplina não contam na meta; Report mostra à parte (Disc.time). */
const Disc = {
  SEC: [['c', 'Concurso'], ['f', 'Faculdade'], ['o', 'Outros']],
  DIV: { l: ['Leituras', 'Leitura', /^leituras?$/], s: ['Slides do professor', 'Slides', /^slides?( d[oa]s? prof.*)?$/], p: ['Programa', 'Programa', /^(programa|plano de ensino|ementa)s?$/] },
  CAP: '<path d="M2.500 9.500 12 5l9.500 4.500L12 14zM6.500 11.500V16c1.600 1.500 3.500 2.200 5.500 2.200s3.900-.7 5.500-2.200v-4.500M21.500 9.500V15"/>',
  BOX: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16v11H4zM3 4.500h18V8H3zM10 12h4"/></svg>',
  nm(s) { return norm(String(s || '')).trim(); },
  get(id) { return Store.folders.find((f) => f.id === id) || null; },
  save() { Store.saveFolders(); Drive.schedule(); },
  /* ---------- quem é quem ---------- */
  sec(f) { return f.sec || (f.subject || Library.descendants(f.id).some((x) => x.subject) ? 'c' : f.disc || Library.descendants(f.id).some((x) => x.disc) ? 'f' : 'o'); },
  tops(k) { return Shelf.kids(null).filter((f) => this.sec(f) === k); },
  cur() { const s = Store.settings.shfSec; if (s === 'c' || s === 'f' || s === 'o') return s; return this.tops('c').length ? 'c' : 'o'; },
  /* pasta principal única do setor à vista: é nela que "Novo" cria */
  solo() { const k = this.cur(); if (k === 'o') return null; const t = this.tops(k); return t.length === 1 ? t[0] : null; },
  base() { const L = Library; return L.folder || (!L.atRoot && L.view === 'home' && !Today.on() ? (this.solo() || {}).id : null) || null; },
  chain(id) { const c = (id && Store.folderChain(id)) || []; for (let i = c.length - 1; i >= 0; i--) if (c[i].disc) return c[i]; return null; },
  ofNote(id) { const h = Store.heads[id]; return h ? this.chain(h.folderId) : null; },
  div(f) { if (!f) return null; if (f.div) return f.div; const p = this.get(f.parentId); if (!p || !p.disc) return null; const n = this.nm(f.name); return Object.keys(this.DIV).find((k) => this.DIV[k][2].test(n)) || null; },
  sub(c, k) { return Library.children(c.id).find((f) => this.div(f) === k) || null; },
  /* a subpasta da divisão; nasce no primeiro uso */
  async need(c, k) { let f = this.sub(c, k); if (f) return f; f = { id: uid(), name: this.DIV[k][0], parentId: c.id, color: '#626262', created: Date.now(), div: k }; Store.folders.push(f); await Store.saveFolders(); Drive.schedule(); return f; },
  /* nome do período das ativas: o que ele deu, ou o seguinte ao maior guardado ("2º Período" → "3º período") */
  per(t) { if (t.per) return t.per; const n = Math.max(0, ...Library.children(t.id).filter((f) => f.kept).map((f) => +(/(\d+)\s*[ºªoa°.]?\s*(per|sem)/i.exec(f.name) || [])[1] || 0)); return n ? `${n + 1}º período` : 'Disciplinas'; },

  /* ---------- mudar ---------- */
  async undoable(msg, fn) { const old = new Map(Store.folders.map((f) => [f.id, clone(f)])), L = Library; await fn(); const made = new Set(Store.folders.filter((f) => !old.has(f.id)).map((f) => f.id)); this.save(); L.render(); Today.snack(msg, () => { for (const f of Store.folders) { const o = old.get(f.id); if (!o) continue; for (const k of ['sec', 'disc', 'kept', 'per', 'parentId', 'subject', 'div']) if (o[k] === undefined) delete f[k]; else f[k] = o[k]; } Store.folders = Store.folders.filter((f) => !made.has(f.id) || Object.values(Store.heads).some((h) => h.folderId === f.id)); /* só a pasta criada por esta ação */ this.save(); L.render(); }); },
  mark(f, on) { return this.undoable(on ? `"${f.name}" agora é uma disciplina` : `"${f.name}" voltou a ser pasta comum`, () => { if (on) { f.disc = 1; delete f.subject; } else { delete f.disc; delete f.kept; } }); },
  keep(f, on) { return this.undoable(on ? `"${f.name}" guardada` : `"${f.name}" de volta às ativas`, () => { if (on) f.kept = 1; else delete f.kept; }); },
  /* uma pasta comum vira o setor da faculdade: período (só tem pastas) = guardado, com as disciplinas dentro; o resto = disciplinas ativas */
  setup(t) {
    const has = (f) => Object.values(Store.heads).some((h) => h.folderId === f.id), isDiv = (f) => Object.values(this.DIV).some((d) => d[2].test(this.nm(f.name)));
    return this.undoable(`${t.name} agora é a faculdade`, () => { t.sec = 'f'; for (const f of Library.children(t.id)) { if (f.subject || isDiv(f)) continue; const kids = Library.children(f.id).filter((x) => !isDiv(x)); if (/per[ií]odo|semestre/i.test(f.name) || (kids.length && !has(f))) { f.kept = 1; for (const x of kids) if (!x.subject) x.disc = 1; } else f.disc = 1; } });
  },
  /* fim do período: as ativas vão juntas para uma pasta com o nome dele */
  async endPer(t) {
    const act = Library.children(t.id).filter((f) => f.disc && !f.kept); if (!act.length) return toast('Nenhuma disciplina ativa', 2000); const n = await askText('Guardar o período', this.per(t) === 'Disciplinas' ? '' : this.per(t), `As ${act.length} disciplinas ativas vão para uma pasta com este nome, com tudo dentro`); if (!n) return;
    return this.undoable(`${n}: ${act.length} disciplinas guardadas`, () => { const p = { id: uid(), name: n, parentId: t.id, color: '#626262', created: Date.now(), kept: 1 }; Store.folders.push(p); for (const f of act) f.parentId = p.id; delete t.per; });
  },
  async namePer(t) { const n = await askText('Nome do período', this.per(t), 'Aparece em cima das disciplinas ativas'); if (!n) return; t.per = n; this.save(); Library.render(); },
  /* itens para o menu "Mais" da pasta e o ⋮ do setor */
  menuOf(f) {
    const p = this.get(f.parentId); if (!p) return [{ label: 'Mudar de setor…', icon: 'layers', run: () => this.move(f) }]; const O = [];
    if (f.disc) O.push({ label: f.kept ? 'Trazer de volta às ativas' : 'Guardar disciplina', icon: 'undo', run: () => this.keep(f, !f.kept) }, { label: 'Deixar de ser disciplina', icon: 'folder', run: () => this.mark(f, false) });
    else if (!f.subject && !this.div(f)) { O.push({ label: 'Marcar como disciplina', icon: 'cap', run: () => this.mark(f, true) }); if (this.sec(Store.folderChain(f.id)[0]) === 'f') O.push({ label: f.kept ? 'Não deixar guardada' : 'Guardar (vai para o fim)', icon: 'undo', run: () => this.keep(f, !f.kept) }); }
    return O;
  },
  move(f) { const a = $('#shfMore'); menu(a, this.SEC.map(([k, n]) => ({ label: (this.sec(f) === k ? '✓ ' : '') + n, run: () => (k === 'f' && !Library.descendants(f.id).some((x) => x.disc) ? this.setup(f) : this.undoable(`${f.name} em ${n}`, () => { f.sec = k; })).then(() => this.go(k)) }))); },
  soloMenu() {
    const t = this.solo(); if (!t || Library.folder) return []; const act = Library.children(t.id).some((f) => f.disc && !f.kept);
    return [...(this.sec(t) === 'f' ? [...(act ? [{ label: `Guardar o ${this.per(t) === 'Disciplinas' ? 'período' : this.per(t)}…`, icon: 'undo', run: () => this.endPer(t) }] : []), { label: 'Nome do período…', icon: 'pen', run: () => this.namePer(t) }] : []), { label: `Opções de ${t.name}…`, icon: 'folder', run: () => Library.folderMenu($('#shfMore'), t) }, '-'];
  },

  /* ---------- seletor de setor (ao lado do título) ---------- */
  go(k) { const a = this.cur(); Store.settings.shfSec = k; Store.saveSettings(); const L = Library; L.folder = null; L.atRoot = false; L.view = 'home'; const i = this.SEC.findIndex((x) => x[0] === a), j = this.SEC.findIndex((x) => x[0] === k); this._dir = Math.sign(j - i); L.selecting = false; L.selected.clear(); L.render(); },
  bar(on) {
    let b = $('#shfSec'); if (!b) { b = el('div', { id: 'shfSec', class: 'np-seg dsc-sec', role: 'group', 'aria-label': 'Setor' }, ...this.SEC.map(([k, n]) => el('button', { class: 'td-p', 'data-k2': k, onclick: () => { if (this.cur() !== k) this.go(k); } }, n))); $('#shfH').after(b); }
    b.classList.toggle('hidden', !on); if (on) for (const x of b.children) x.setAttribute('aria-pressed', String(x.dataset.k2 === this.cur()));
  },
  sector(B) {
    const k = this.cur(), T = this.tops(k);
    if (k === 'o') Shelf.table(B, T, true); else if (T.length === 1) this.inside(B, T[0], k); else if (T.length) Shelf.table(B, T, false); else this.none(B, k);
    if (T.length || k === 'o') this.recent(B, k); if (T.length === 1 && k === 'f') this.stored(B, T[0]);
    if (this._dir && !Today.calm()) B.animate([{ opacity: 0, transform: `translateX(${28 * this._dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' }); this._dir = 0;
  },
  none(B, k) {
    if (k === 'c') return void B.append(el('p', { class: 'shf-none' }, 'Nenhuma pasta com matérias. Segure uma pasta, Mais, "Marcar como matéria".'));
    const C = this.tops('o').filter((f) => Library.children(f.id).length || Object.values(Store.heads).some((h) => h.folderId === f.id)); B.append(el('div', { class: 'dsc-set' }, el('h2', {}, 'Qual pasta é a da faculdade?'), el('p', { class: 'shf-info' }, 'As pastas de dentro viram disciplinas, com Leituras, Slides e Programa. Um período antigo fica guardado no fim. Nada é apagado, e dá para desfazer.'), C.length ? el('div', { class: 'shf-grid' }, ...C.map((f) => { const b = Shelf.tile(Shelf.fth(f.color), f.name, []); b.onclick = () => this.setup(f); return b; })) : el('p', { class: 'shf-none' }, 'Crie primeiro a pasta do curso em Outros.')));
  },
  /* o conteúdo da pasta principal, direto na tela (também ao abri-la pelo Hoje) */
  inside(B, t, k) {
    const F = Shelf.kids(t), ns = Shelf.notes(t), G = (L) => B.append(Shelf.grid(L)); let H = el('button', { class: 'dsc-h td-p', title: `Segure para as opções de ${t.name}` }, k === 'f' ? this.per(t) : t.name, k === 'f' ? el('small', {}, t.name) : null); Shelf.hold(H, 'f:' + t.id, () => (k === 'f' ? this.namePer(t) : 0)); B.append(H);
    const a = k === 'f' ? F.filter((f) => f.disc && !f.kept) : F, r = k === 'f' ? F.filter((f) => !f.disc && !f.kept) : []; if (a.length) G(a.map((f) => Shelf.folder(f))); if (r.length || ns.length) G([...r.map((f) => Shelf.folder(f)), ...ns.map((h) => Shelf.note(h, {}))]);
    if (!a.length && !r.length && !ns.length) B.append(el('p', { class: 'shf-none' }, k === 'f' ? 'Nenhuma disciplina ativa. Toque em Novo para criar a primeira.' : 'Nada aqui ainda.'));
  },
  stored(B, t) { const L = Shelf.kids(t).filter((f) => f.kept); if (!L.length) return; B.append(el('h2', {}, 'Guardados'), el('div', { class: 'dsc-ks' }, ...L.map((f) => { const n = Library.children(f.id).filter((x) => x.disc).length, b = el('button', { class: 'dsc-k td-p' }, el('span', { html: this.BOX }), el('b', {}, f.name), el('small', {}, f.disc ? this.meta(f) : n === 1 ? '1 disciplina' : `${n} disciplinas`), iconEl('chevRight')); Shelf.hold(b, 'f:' + f.id, () => Shelf.open(f.id)); return b; }))); },
  recent(B, k) { const sec = (h) => { const c = h.folderId ? Store.folderChain(h.folderId)[0] : null; return c ? this.sec(c) : 'o'; }; Shelf.recent(B, (h) => sec(h) === k); },

  /* ---------- a disciplina ---------- */
  th(c) { const n = el('span', { class: 'shf-th dsc-th', html: `<svg viewBox="0 0 24 24" aria-hidden="true">${this.CAP}</svg>` }); n.style.setProperty('--dc', c || FOLDER_COLORS[0]); return n; },
  count(f, k) { const d = this.sub(f, k); return d ? Shelf.count(d.id) : 0; },
  meta(f) { const P = (n, a, b) => (n ? `${n} ${n === 1 ? a : b}` : ''), H = Object.values(Store.heads), own = H.filter((h) => h.folderId === f.id && !h.hasPdf).length; return [own ? (own === 1 ? 'caderno' : `${own} cadernos`) : '', P(this.count(f, 'l'), 'leitura', 'leituras'), P(this.count(f, 's'), 'slide', 'slides')].filter(Boolean).join(', ') || 'vazia'; },
  tile(f) { const b = Shelf.tile(this.th(f.color), f.name, [this.meta(f)]); Shelf.hold(b, 'f:' + f.id, () => Shelf.open(f.id)); return b; },
  row(h, x) {
    const S = Shelf, rd = Leitura.say(h), s = el('small', {}, rd || (h.pages === 1 ? '1 página' : `${h.pages} páginas`)), b = el('button', { class: 'dsc-r td-p' }, el('span', { class: 'shf-th no' }, h.thumb ? el('img', { src: h.thumb, alt: '', draggable: 'false' }) : null, el('span', { class: 'shf-ck', html: tdSvg('check') })), el('span', { class: 'dsc-n' }, el('b', {}, h.title || 'Sem título'), s)); S.hold(b, 'n:' + h.id, () => App.openNote(h.id));
    if (!rd && this._vw && this._vw[h.id] && this._vw[h.id].page > 0 && h.pages > 1) s.textContent = `página ${Math.min(h.pages, this._vw[h.id].page + 1)} de ${h.pages}`; return x ? el('div', { class: 'dsc-rx' }, b, x) : b;
  },
  page(B, c) {
    const S = Shelf, all = S.notes(c), cad = all.filter((h) => !h.hasPdf), solt = all.filter((h) => h.hasPdf), F = S.kids(c).filter((f) => !this.div(f)), add = (k) => el('button', { class: 'dsc-add td-p', 'aria-label': `Adicionar em ${this.DIV[k][0]}`, onclick: () => this.add(c, k) }, iconEl('plus'), 'Adicionar');
    const left = el('div', { class: 'dsc-c' }, el('h2', {}, cad.length > 1 ? 'Cadernos' : 'Caderno')); cad.forEach((h, i) => { if (i) return void left.append(this.row(h)); const b = S.note(h, {}); b.classList.add('dsc-big'); left.append(b); }); if (!cad.length) left.append(el('button', { class: 'dsc-new td-p', onclick: () => this.book(c) }, iconEl('plus'), 'Criar caderno'));
    const right = el('div', { class: 'dsc-d' }); for (const k of Object.keys(this.DIV)) { const d = this.sub(c, k), ns = d ? S.notes(d) : [], fs = d ? S.kids(d) : [], n = d ? S.count(d.id) : 0;
      if (!ns.length && !fs.length) { right.append(el('div', { class: 'dsc-e' }, el('b', {}, this.DIV[k][0]), el('span', {}, k === 'l' ? 'nenhuma ainda' : 'nenhum ainda'), add(k))); continue; }
      right.append(el('section', { class: 'dsc-s' }, el('header', {}, el('h2', {}, d.name), el('small', {}, String(n)), add(k)), ...ns.map((h) => this.row(h)), fs.length ? S.grid(fs.map((f) => S.folder(f))) : null)); }
    if (solt.length) right.append(el('section', { class: 'dsc-s' }, el('header', {}, el('h2', {}, 'Fora das divisões'), el('small', {}, String(solt.length))), ...solt.map((h) => this.row(h, el('button', { class: 'dsc-add td-p', onclick: (e) => menu(e.currentTarget, Object.keys(this.DIV).map((k) => ({ label: this.DIV[k][1], run: () => this.put(h, c, k) }))) }, 'Guardar em…')))));
    B.append(el('div', { class: 'dsc-p' }, left, right)); if (F.length) B.append(S.grid(F.map((f) => S.folder(f))));
    if (!this._vw || this._vt !== (Store.settings.recent || [])[0]) DB.get('meta', 'views').then((v) => { this._vw = v || {}; this._vt = (Store.settings.recent || [])[0]; if (Library.folder === c.id && !Library.selecting && !Today.on()) Library.render(); }).catch(() => {});
  },
  async book(c) { const n = newNote({ title: c.name, folderId: c.id }); await Store.putNote(n); App.openNote(n.id); },
  async put(h, c, k) { const from = h.folderId, d = await this.need(c, k), mv = async (to) => { const n = await Store.getNote(h.id); if (!n) return; n.folderId = to; await Store.putNote(n); Drive.schedule(); Library.render(); }; await mv(d.id); Today.snack(`Guardado em ${d.name}`, () => mv(from)); },
  async add(c, k) {
    const f = await pickPdf(); if (!f) return; try { const pages = await importPdfUI(f); if (!pages) return; const d = await this.need(c, k), n = newNote({ title: f.name.replace(/\.pdf$/i, ''), folderId: d.id, mode: 'pages', template: { ...Store.settings.template, type: 'blank' } }); n.pages = pages; await Store.putNote(n); try { const t = await Pack.thumb(n); if (t) await Store.setThumb(n.id, t); } catch (_) { /* a miniatura sai ao abrir */ } Drive.schedule(); Library.render(); Today.snack(`Adicionado em ${d.name}`, () => Store.trashNote(n.id).then(() => Library.render())); }
    catch (e) { logError(e, 'adicionar na disciplina'); toast('Não deu para abrir o PDF. ' + whyMsg(e), 5000); }
  },
  /* ---------- importar: a divisão com um toque ---------- */
  guess(name, wide) { const n = this.nm(name).replace(/[_+.-]+/g, ' '); return /\b(programa|plano de (ensino|curso)|ementa|cronograma)\b/.test(n) ? 'p' : wide || /\b(slides?|apresentacao|ppt)\b/.test(n) ? 's' : 'l'; },
  /* página deitada = apresentação */
  async wide(file) { try { if (file.size > 80e6) return false; const lib = await PdfCache.loadLib(), doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, v = (await doc.getPage(Math.min(2, doc.numPages))).getViewport({ scale: 1 }); doc.destroy && doc.destroy(); return v.width > v.height * 1.15; } catch (_) { return false; } },

  /* ---------- tempo, à parte da meta ---------- */
  time(a, b) { const m = new Map(); for (const x of StudyTimer.allSess()) { if (x.r || x.v || x.s >= b || x.e <= a) continue; const f = x.f ? this.chain(x.f) : x.n && this.ofNote(x.n); if (!f) continue; m.set(f.id, (m.get(f.id) || 0) + Math.min(x.e, b) - Math.max(x.s, a)); } return [...m].map(([id, ms]) => ({ f: this.get(id), ms })).filter((x) => x.ms >= 30000).sort((p, q) => q.ms - p.ms); },
  report() {
    const N = Report.nav, L = N.fut ? [] : this.time(N.a, N.b); if (!L.length) return null; const sum = L.reduce((n, x) => n + x.ms, 0);
    return el('section', { class: 'dsc-rp' }, el('header', {}, el('h3', {}, 'Faculdade'), el('b', {}, Report.fm(sum)), el('small', {}, 'à parte da meta')), ...L.map((x) => el('div', {}, el('i', { class: 'td-dot', style: { background: x.f.color } }), el('span', {}, x.f.name), el('b', {}, Report.fm(x.ms)))));
  },
};
Object.assign(ICONS, { cap: Disc.CAP });
