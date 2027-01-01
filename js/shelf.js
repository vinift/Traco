'use strict';
/* ===== v2.38.0: aba "Pastas" = pastas abertas na mesa (protótipo B do quadro novo, escolhido pelo usuário em 23/12/2026) =====
   A mesa (Library.folder nulo): cada pasta principal é uma pasta grande já aberta (.shf-pn: aba com o nome + folha), com as pastas e as
   notas soltas dela dentro; embaixo, "Abertas por último". Tocar na aba ou numa pasta entra nela; a seta volta um nível.
   As notas sem pasta são mais uma pasta aberta ("Sem pasta"; por dentro = Library.atRoot). Não há mais nomes em cima nem pastas-irmãs.
   Segurar uma nota ou pasta → seleção (Library.selecting/selected) com a barra #shfSel. As ações (menus, mover, lixeira) são da Library. */
const Shelf = {
  _sc: {}, _key: null, _deep: 0, _at: null,
  /* pastas de um nível na ordem dos nomes de cima: "Colocar em primeiro" (f.ord), depois as que têm matéria, depois o nome */
  order(list) {
    const L = Library, sj = new Map(list.map((f) => [f.id, f.subject || L.descendants(f.id).some((x) => x.subject) ? 0 : 1]));
    const nm = (f) => f.name.replace(/^[^\p{L}\p{N}]+/u, '') || f.name; /* emoji na frente não conta */
    const man = Mesa.man() || !!Mesa.page, o = (f) => (man ? f.ord || 0 : Math.min(0, f.ord || 0)); /* v2.54: na ordem por nome só vale o "Colocar em primeiro" (negativo); a ordem arrastada (1, 2, 3…) é da "Minha ordem" */
    return list.sort((a, b) => o(a) - o(b) || sj.get(a.id) - sj.get(b.id) || nm(a).localeCompare(nm(b), 'pt-BR', { numeric: true, sensitivity: 'base' }));
  },
  loose() { const ids = new Set(Store.folders.map((f) => f.id)); return Object.values(Store.heads).filter((h) => !h.folderId || !ids.has(h.folderId)); },
  place() { const L = Library; if (L.folder && !Store.folders.some((f) => f.id === L.folder)) L.folder = null; if (L.folder || !this.loose().length) L.atRoot = false; },
  /* um nível acima: pasta → a de cima → a mesa. false = já está na mesa */
  up() { const L = Library; if (!L.folder && !L.atRoot) return false; const f = Store.folders.find((x) => x.id === L.folder); L.folder = (f && f.parentId) || null; const p = L.folder && Disc.get(L.folder), k = p && !p.parentId && Disc.sec(p); if (k && k !== 'o' && L._ft !== p.id && Disc.tops(k).length === 1) { L.folder = null; L.S.shfSec = k; Store.saveSettings(); } /* v2.82.0: a pasta principal do setor é o próprio setor */ L.atRoot = false; L.render(); return true; },
  leave() { this._key = null; this.save(); },
  save() { const s = $('.lib-scroll'); if (s && this._key) this._sc[this._key] = s.scrollTop; },
  back() { const L = Library; if (Seek.on()) return Seek.close(); if (L.query) { L.query = ''; $('#libSearch').value = ''; $('.lib-top .search').classList.remove('open'); } else if (L.view !== 'home') L.view = 'home'; else return this.up(); L.render(); },

  render(q) {
    this.wire(); const L = Library, home = L.view === 'home' && !q; if (home) this.place();
    const chain = home && L.folder ? Store.folderChain(L.folder) : [], c = chain[chain.length - 1] || null, table = home && !c && !L.atRoot, key = q ? '?' : home ? (c ? c.id : table ? '/' + Disc.cur() : '~') : L.view, deep = table ? 0 : c ? chain.length : 1;
    /* entrar = a folha cresce a partir do que foi tocado; voltar = recua, na mesma altura da rolagem */
    const was = this._key, sc = $('.lib-scroll'), top = sc.scrollTop, dir = was && was !== key && !(table && was[0] === '/') ? (deep < this._deep ? -1 : 1) : 0; if (dir) this.save();
    this.head(home, table, chain, c); this.tools(home, c, q);
    const B = $('#shfBody'); B.innerHTML = '';
    if (q) this.found(B, q); else if (L.view === 'trash') this.trash(B); else if (L.view === 'marked') this.marked(B); else if (table) Disc.sector(B); else this.fill(B, c);
    this._key = key; this._deep = deep; sc.scrollTop = was === key ? top : dir < 0 || !was ? this._sc[key] || 0 : 0;
    if (dir && !Today.calm()) { const r = sc.getBoundingClientRect(), p = this._at || [r.left + r.width / 2, r.top + r.height / 3], z = uiScale(); B.style.transformOrigin = `${(p[0] - r.left) / z}px ${(p[1] - r.top) / z + sc.scrollTop}px`; B.classList.remove('fw', 'bk'); void B.offsetWidth; B.classList.add(dir > 0 ? 'fw' : 'bk'); }
    this._at = null; this.paint();
  },

  /* ---------- cabeçalho ---------- */
  wire() {
    const h = $('#shfTools'); if (!h || h._w) return; h._w = 1; const L = Library;
    const B = (id, ic, txt, fn, cls) => { const b = el('button', { id, class: 'shf-btn td-p ' + (cls || ''), title: txt, onclick: (e) => fn(e.currentTarget) }); b.innerHTML = tdSvg(ic) + `<span>${txt}</span>`; return b; };
    h.append(B('shfQ', 'pen', 'Questões', (b) => L.questMenu(b)), B('shfNew', 'plus', 'Novo', (b) => L.fabMenu(b), 'new'), B('shfEmpty', 'bin', 'Esvaziar', () => L.emptyTrash()),
      el('button', { id: 'shfMore', class: 'td-more td-p', title: 'Mais opções', html: tdSvg('dots'), onclick: (e) => this.more(e.currentTarget) }));
    $('#shfBack').onclick = () => this.back(); $('#shfBack').innerHTML = tdSvg('back'); let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (this._key && this._key[0] === '/') Library.render(); }, 180); }); /* girou ou dividiu a tela: refaz a mesa */
  },
  head(home, table, chain, c) {
    const L = Library, up = chain[chain.length - 2]; $('#shfBack').classList.toggle('hidden', table); $('#shfH').textContent = c ? c.name : table ? 'Pastas' : home ? 'Sem pasta' : L.query.trim() ? 'Resultados da busca' : Seek.on() ? 'Buscar' : L.view === 'trash' ? 'Lixeira' : 'Com marcadores';
    const i = $('#shfIc'); i.classList.toggle('hidden', !c); i.innerHTML = ''; if (c && c.disc) i.append(Disc.th(c.color)); else if (c) i.innerHTML = folderSvg(c.color || FOLDER_COLORS[0]); $('#shfIn').textContent = up ? 'em ' + up.name + (c.disc && !c.kept && !up.parentId && Disc.per(up) !== 'Disciplinas' ? ', ' + Disc.per(up) : '') : ''; Disc.bar(table);
  },
  cur(b, on) { b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }, /* também usado nos nomes do Relatório e da IA */
  open(id) { if (Library.folder !== id) Library.openFolder(id); },
  tools(home, c, q) {
    const L = Library, tr = !home && !q && L.view === 'trash'; $('#shfQ').classList.toggle('hidden', !(c && c.subject)); $('#shfNew').classList.toggle('hidden', !home);
    $('#shfEmpty').classList.toggle('hidden', !(tr && L.trashGroups().length)); $('#shfMore').classList.toggle('hidden', tr);
  },
  more(b) {
    const L = Library, S = Store.settings, so = S.libSort || { by: 'name', dir: 1 }, n = L.trashGroups().length, set = (by, dir) => { S.libSort = { by, dir }; Store.saveSettings(); L.render(); };
    const go = (v) => { L.query = ''; $('#libSearch').value = ''; L.selecting = false; L.selected.clear(); L.view = v; L.render(); }, a = (by) => (so.by === by ? (so.dir > 0 ? '✓ ' : '✓ (invertida) ') : '');
    const so1 = L.folder ? null : Disc.solo(), at = L.folder || (so1 && so1.id) || null;
    menu(b, [...(L.view === 'home' && !L.atRoot ? Disc.soloMenu() : []), ...(L.view === 'home' && !L.atRoot && (!at || L.children(at).length > 1) ? [{ label: a('man') + (at ? 'Arrumar as pastas à mão' : 'Arrumar a mesa à mão'), icon: 'mesa', run: () => Mesa.open(at) }] : []), ...(so.by !== 'man' && S.mesa ? [{ label: 'Voltar à minha ordem', icon: 'undo', run: () => { S.libSort = { by: 'man', dir: 1 }; Store.saveSettings(); L.render(); } }] : []), { label: a('name') + 'Ordenar por nome', icon: 'text', run: () => set('name', so.by === 'name' ? -so.dir : 1) }, { label: a('date') + 'Ordenar por data', icon: 'clock', run: () => set('date', so.by === 'date' ? -so.dir : 1) }, '-',
      ...(L.view === 'home' ? [{ label: 'Cores e títulos…', icon: 'duo', run: () => { const f = L.folder && Store.folders.find((x) => x.id === L.folder); Groups.open(f && f.parentId && f.groupId ? { f } : {}); } }] : []),
      { label: 'Selecionar', icon: 'checkSq', run: () => { L.selecting = true; L.selected.clear(); this.paint(); } }, '-',
      { label: 'Com marcadores', icon: 'bookmark', run: () => go('marked') }, { label: 'Lixeira' + (n ? ` (${n})` : ''), icon: 'trash', run: () => go('trash') }]);
  },

  /* ---------- conteúdo ---------- */
  kids(c) { const L = Library, so = L.S.libSort || { by: 'name', dir: 1 }, k = L.children(c ? c.id : null); return so.by === 'man' || (so.by === 'name' && so.dir > 0) ? this.order(k) : L.sortItems(k, (x) => x.name, (x) => L.folderStats(x).latest); },
  notes(c) { return Library.sortItems(c ? Object.values(Store.heads).filter((h) => h.folderId === c.id) : this.loose(), (x) => x.title, (x) => x.updated); },
  /* a mesa: duas colunas (a larga e a estreita); cada pasta vai para a coluna mais baixa, na ordem de sempre */
  table(B, list, solto) {
    const L = Library, W = B.clientWidth - 2 * parseFloat(getComputedStyle(B).paddingLeft), CELL = 146, two = W >= 960, tops = list.map((f) => ({ f, fs: this.kids(f), ns: this.notes(f) })), lo = solto ? this.loose() : []; if (lo.length) tops.push({ f: null, fs: [], ns: this.notes(null) });
    if (!tops.length) return void B.append(el('p', { class: 'shf-none' }, 'Nada aqui ainda. Toque em Novo para criar a primeira pasta ou nota.'));
    const side = two && tops.length > 1 ? 340 : 0, C = [{ w: side ? W - side - 20 : W, h: 0, max: 4 }, ...(side ? [{ w: side, h: 0, max: 2 }] : [])].map((c) => ({ ...c, n: c.w === side ? 2 : Math.max(2, Math.floor((c.w - 44 + 16) / (CELL + 16))), el: el('div', { class: 'shf-col' }) }));
    /* v2.54: arrumada à mão (Mesa) → colunas, larguras e ordem dele; senão, a coluna mais baixa */
    const hand = Mesa.cols(tops.map((t) => Mesa.key(t.f)), W), home = new Map(); if (hand) { C.splice(0, C.length, ...hand.map((h) => ({ w: h.w, h: 0, max: 4, n: Math.max(2, Math.floor((h.w - 44 + 16) / (CELL + 16))), el: el('div', { class: 'shf-col' }) }))); hand.forEach((h, i) => h.ks.forEach((k, j) => home.set(k, [i, j]))); tops.sort((a, b) => home.get(Mesa.key(a.f))[1] - home.get(Mesa.key(b.f))[1]); } const auto = C.map(() => []);
    for (const t of tops) {
      const c = hand ? C[home.get(Mesa.key(t.f))[0]] : C.reduce((a, b) => (b.h < a.h ? b : a)); auto[C.indexOf(c)].push(Mesa.key(t.f)); const all = t.fs.length + t.ns.length, room = Math.max(c.n * (t.f ? c.max : 1), t.fs.length + 1), cut = all > room, ns = cut ? [...t.ns].sort((a, b) => b.updated - a.updated).slice(0, room - 1 - t.fs.length) : t.ns; /* não coube tudo: ficam as mexidas por último */
      const open = () => { if (t.f) return this.open(t.f.id); if (L.selecting) return; L.atRoot = true; L.render(); }, tab = el('button', { class: 'shf-pt td-p', title: 'Abrir ' + (t.f ? t.f.name : 'Sem pasta') }, el('i', { class: 'td-dot' }), el('span', {}, t.f ? t.f.name : 'Sem pasta')); if (t.f) this.hold(tab, 'f:' + t.f.id, open); else tab.onclick = open;
      const items = [...t.fs.map((f) => this.folder(f)), ...ns.map((h) => this.note(h, {}))]; if (cut) { const n = all - t.fs.length - ns.length, m = el('button', { class: 'shf-it shf-mo td-p', 'aria-label': `Ver mais ${n} notas` }, el('span', { class: 'shf-th no' }, '+' + n), el('b', {}, 'Ver todas')); m.onclick = open; items.push(m); }
      const pn = el('section', { class: 'shf-pn', 'aria-label': t.f ? t.f.name : 'Sem pasta' }, tab, el('div', { class: 'shf-pb' }, ...(items.length ? items : [el('p', { class: 'shf-info' }, 'Vazia')]))); pn.style.setProperty('--n', c.n); pn.style.setProperty('--c', t.f ? t.f.color || FOLDER_COLORS[0] : '#8a8378'); c.el.append(pn); c.h += 90 + 150 * Math.ceil(Math.max(1, items.length) / c.n);
    }
    if (!hand) this._auto = auto; if (hand) for (const c of C) c.el.style.cssText = `flex:${c.w} 1 0`; B.append(el('div', { class: 'shf-tb' + (hand ? (C.length > 1 ? ' hand' : '') : side ? ' two' : '') }, ...C.filter((c) => c.el.childElementCount).map((c) => c.el)));
  },
  recent(B, ok) {
    const L = Library, rec = (L.S.recent || []).map((id) => Store.heads[id]).filter((h) => h && !L.hid(h) && ok(h)).slice(0, 10); if (rec.length) B.append(el('h2', {}, 'Abertas por último'), el('div', { class: 'shf-rc' }, ...rec.map((h) => { const b = this.note(h, { rec: 1 }), t = el('span', { class: 'shf-rt' }, ...[...b.children].slice(1)); b.append(t); return b; })));
  },
  fill(B, c) {
    if (c && c.disc) return Disc.page(B, c); if (c && !c.parentId && Disc.sec(c) === 'f') { Disc.inside(B, c, 'f'); return Disc.stored(B, c); }
    if (c && c.subject) return this.subject(B, c);
    const fs = c ? this.kids(c) : [], ns = this.notes(c);
    if (!c) { const n = Tidy.loose().length; if (n) B.append(el('div', { class: 'shf-tidy' }, el('p', { class: 'shf-info' }, n === 1 ? '1 nota daqui parece cópia de outra ou perdeu a pasta.' : `${n} notas daqui parecem cópias de outras ou perderam a pasta.`), el('button', { class: 'shf-btn td-p', onclick: () => Tidy.open(), html: tdSvg('cards') + '<span>Conferir repetidas</span>' }))); } /* v2.32 */
    if (fs.length) B.append(this.grid(fs.map((f) => this.folder(f)))); if (ns.length) B.append(this.grid(ns.map((h) => this.note(h, { c }))));
    if (!fs.length && !ns.length) B.append(el('p', { class: 'shf-none' }, 'Nada aqui ainda. Toque em Novo para criar a primeira nota.'));
  },
  found(B, q) {
    if (q === Seek.ALL) return Seek.start(B);
    const L = Library, nq = norm(q), hits = {}, fs = L.sortItems(Store.folders.filter((f) => norm(f.name).includes(nq) && !Store.folderChain(f.id).some(L.hidF)), (x) => x.name, (x) => L.folderStats(x).latest);
    const ns = L.sortItems(Object.values(Store.heads).filter((h) => { if (L.hid(h)) return false; if (norm(h.title).includes(nq)) return true; const t = (h.texts || []).find((x) => norm(x[2]).includes(nq)); if (t) hits[h.id] = t; return !!t; }), (x) => x.title, (x) => x.updated);
    if (fs.length) B.append(this.grid(fs.map((f) => this.folder(f)))); if (ns.length) B.append(this.grid(ns.map((h) => this.note(h, { where: 1, hit: hits[h.id], q }))));
    if (!fs.length && !ns.length) B.append(el('p', { class: 'shf-none' }, `Nada encontrado para "${q}".`));
  },
  /* ---------- v2.87.0: a matéria do concurso, separada (pedido de 31/12: "o que é aula, o que é nota, que no caso é o caderno que tem o mesmo nome da matéria"; desenho A,
     escolhido por imagem, na mesma forma da disciplina). Só a tela: nenhuma nota muda de pasta. O número segue a regra do Leitor de estudos (docs/leitor.md) ---------- */
  /* número da aula pelo título ("05 Contabilidade", "Aula 05: …", "curso-1234-aula-05-…"); data, "20 questões…" e lista não são aula */
  num(t) { t = String(t || '').trim(); if (/^aula\s+extra\b/i.test(t)) return 'EX'; /* v2.88.1: aula extra, sem número: depois das outras */ if (/^\d{1,2}\s*[-/_.]\s*\d{1,2}\s*[-/_.]\s*\d/.test(t) || /^\d{1,2}\s*(quest|exerc|quiz|simulad|de\s)/i.test(t)) return null; const m = t.match(/^(?:aula[\s_-]*)?(\d{1,2})(?!\d)/i) || t.match(/\baula[\s_-]*(\d{1,2})(?!\d)/i); return m ? m[1].padStart(2, '0') : null; },
  /* mesmo nome, com folga para erro de digitação ("Consitucional", "Racicínio") */
  alike(a, b) {
    const k = (s) => Disc.nm(s).replace(/[^a-z0-9]/g, ''); a = k(a); b = k(b); if (a === b) return true; if (!a || !b || Math.abs(a.length - b.length) > 2 || b.length < 6) return false;
    let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length] <= 2;
  },
  /* o nome da aula sem o número; vazio quando só repete a matéria */
  name(t, c) { const r = /^curso-\d+/i.test(t) ? '' : String(t).replace(/^\s*(?:aula\s+extra\b|(?:aula[\s_-]*)?\d{1,2})\s*[:.\-–—_]*\s*/i, '').replace(/[\s(–—-]*\b(?:simplif[a-zà-ú]*|s[óo]\s+(?:de\s+)?quest[a-zõ]*)\.?\)?\s*$/i, '').trim(); return this.alike(r, c.name) ? '' : r; },
  parts(c) {
    const o = { cad: [], qs: [], au: [], mat: [], av: [] }; for (const h of this.notes(c)) { const pdf = h.hasPdf && !h.img; (h.qb ? o.qs : pdf ? (this.num(h.title) ? o.au : o.mat) : !h.hasPdf && this.alike(h.title, c.name) ? o.cad : o.av).push(h); }
    o.au = o.au.map((h, i) => [h, i]).sort((a, b) => this.num(a[0].title).localeCompare(this.num(b[0].title)) || String(a[0].title).localeCompare(String(b[0].title), 'pt', { numeric: true }) || a[1] - b[1]).map((x) => x[0]); return o;
  },
  subject(B, c) {
    const P = this.parts(c), fs = this.kids(c), pg = (n) => (n === 1 ? '1 página' : `${n} páginas`);
    const sec = (n, L, x) => (L.length ? el('section', { class: 'dsc-s' }, el('header', {}, el('h2', {}, n), el('small', {}, String(L.length))), x) : null);
    /* v2.87.1 (pedido de 31/12: as simplificadas são "só para eu ler"; escolheu uma linha por aula, com a completa junto só para as questões) */
    const full = new Map(); for (const h of P.au) if (Estr.simp(h.title)) { const x = Estr.fullOf(h); if (!x || full.has(x) || [...full.values()].includes(x)) continue; if (Estr.short(h)) full.set(h, x); else full.set(x, h); } /* v2.102.0: à frente, a que o plano manda ler */ const oq = P.au.filter((h) => Estr.onlyQ(h.title)), au = P.au.filter((h) => ![...full.values()].includes(h) && !oq.includes(h));
    const row = (h) => { const k = P.au.includes(h) ? this.num(h.title) : null, sm = k && Estr.simp(h.title) ? 'simplificada, ' : '', nm = k ? this.name(h.title, c) : h.title || 'Sem título', b = el('button', { class: 'sbj-a td-p' }, el('span', { class: 'sbj-n' }, k || iconEl('file'), el('span', { class: 'shf-ck', html: tdSvg('check') })), el('span', { class: 'dsc-n' }, el('b', {}, nm || (k === 'EX' ? 'Aula extra' : 'Aula ' + k)), el('small', {}, full.has(h) && sm ? 'simplificada' + (Leitura.say(h) ? ', ' + Leitura.say(h) : '') : (k && nm ? (k === 'EX' ? 'Aula extra, ' : `Aula ${k}, `) : '') + sm + ((k && Leitura.say(h)) || pg(h.pages))))); this.hold(b, 'n:' + h.id, () => App.openNote(h.id));
      const x = full.get(h); if (!x) return b; const q = el('button', { class: 'dsc-add sbj-f td-p', 'aria-label': `Aula ${k} ${Estr.simp(x.title) ? 'simplificada' : 'completa'}`, title: Estr.simp(x.title) ? 'A versão simplificada, para rever rápido' : 'A aula completa, de onde vêm as questões' }, Estr.simp(x.title) ? 'Simplificada' : 'Completa', el('span', { class: 'shf-ck', html: tdSvg('check') })); this.hold(q, 'n:' + x.id, () => App.openNote(x.id)); return el('div', { class: 'sbj-p' }, b, q); };
    const list = (L) => el('div', { class: 'sbj-g' }, ...L.map(row)), left = el('div', { class: 'dsc-c' }, el('h2', {}, P.cad.length > 1 ? 'Cadernos' : 'Caderno'));
    for (const h of P.cad) { const b = this.note(h, { c }); b.classList.add('dsc-big'); left.append(b); } if (!P.cad.length) left.append(el('button', { class: 'dsc-new td-p', onclick: () => Disc.book(c) }, iconEl('plus'), 'Criar caderno')); for (const h of P.qs) { const b = this.note(h, { c }); b.classList.add('sbj-q'); left.append(b); }
    /* v2.88.0: aula só de questões, para o final: diz quantas aulas faltam entrar no caderno e, sem nenhuma, oferece trazer */
    const last = (h) => { const b = row(h), s = b.querySelector('small'), q = el('button', { class: 'dsc-add sbj-f td-p hidden', onclick: () => Estr.fromLesson(h) }, 'Trazer'); s.textContent = `${pg(h.pages)}, para o final`; if (Library.selecting) return b;
      Estr.left(c).then((x) => { if (x.has.has(h.id)) s.textContent = `${pg(h.pages)}, já no caderno`; else if (x.n) s.textContent = `Para o final: ${x.n === 1 ? 'falta 1 aula' : `faltam ${x.n} aulas`}`; else { s.textContent = 'Já pode trazer'; q.classList.remove('hidden'); } }).catch(() => {}); return el('div', { class: 'sbj-p' }, b, q); };
    const right = el('div', { class: 'dsc-d' }, sec('Aulas', au, list(au)) || el('p', { class: 'shf-none' }, 'Nenhuma aula ainda. Um PDF com o número no começo do nome, como "05 Contabilidade", aparece aqui.'), sec('Só de questões', oq, el('div', { class: 'sbj-g' }, ...oq.map(last))), sec('Outros materiais', P.mat, list(P.mat)), sec('Notas avulsas', P.av, this.grid(P.av.map((h) => this.note(h, { c })))), sec('Pastas', fs, this.grid(fs.map((f) => this.folder(f)))));
    const w = el('div', { class: 'dsc-p' }, left, right); w.style.setProperty('--c', c.color || FOLDER_COLORS[0]); B.append(w);
  },
  marked(B) { const L = Library, ns = L.sortItems(Object.values(Store.heads).filter((h) => h.bm && !L.hid(h)), (x) => x.title, (x) => x.updated); if (ns.length) B.append(this.grid(ns.map((h) => this.note(h, { where: 1, bm: 1 })))); else B.append(el('p', { class: 'shf-none' }, 'Nenhuma nota com página marcada.')); },
  trash(B) {
    const L = Library, list = L.trashGroups(), days = (at) => Math.max(0, Math.ceil((at + Store.TRASH_DAYS * 864e5 - Date.now()) / 864e5)); if (!list.length) return void B.append(el('p', { class: 'shf-none' }, 'A Lixeira está vazia.'));
    B.append(el('p', { class: 'shf-info' }, `O que você exclui fica aqui por ${Store.TRASH_DAYS} dias. Toque num item para restaurar.`), this.grid(list.map((x) => {
      const d = days(x.at), b = this.tile(x.folder ? this.fth(x.folder.color) : this.nth(x.head), x.name, [x.sub, d === 1 ? 'some amanhã' : `some em ${d} dias`]); b.classList.add('tr'); b.onclick = () => L.trashMenu(b, x); return b; })));
  },
  grid(items, cls) { return el('div', { class: 'shf-grid ' + (cls || '') }, ...items); },
  tile(th, name, meta) { th.append(el('span', { class: 'shf-ck', html: tdSvg('check') })); return el('button', { class: 'shf-it td-p' }, th, el('b', {}, name || 'Sem título'), ...(meta || []).filter(Boolean).map((m) => el('small', {}, m))); },
  fth(color) { return el('span', { class: 'shf-th fo', html: folderSvg(color || FOLDER_COLORS[0]) }); },
  nth(h) { const cv = Library.coverEl(h, true); return el('span', { class: 'shf-th no' }, cv || (h.thumb ? el('img', { src: h.thumb, alt: '', draggable: 'false' }) : null)); },
  /* notas de todas as pastas, com as de dentro (uma passada só por desenho) */
  count(id) { if (!this._ct) { const m = (this._ct = new Map()), up = new Map(Store.folders.map((f) => [f.id, f.parentId])); for (const h of Object.values(Store.heads)) for (let k = h.folderId, g = 0; k && up.has(k) && g++ < 50; k = up.get(k)) m.set(k, (m.get(k) || 0) + 1); queueMicrotask(() => (this._ct = null)); } return this._ct.get(id) || 0; },
  folder(f) { if (f.disc) return Disc.tile(f); const k = Library.children(f.id).length, n = this.count(f.id), b = this.tile(this.fth(f.color), f.name, [[k ? (k === 1 ? '1 pasta' : k + ' pastas') : '', n ? (n === 1 ? '1 nota' : n + ' notas') : k ? '' : 'vazia'].filter(Boolean).join(', ')]); this.hold(b, 'f:' + f.id, () => this.open(f.id)); return b; },
  note(h, o) {
    const Q = h.qb, inS = o.c && o.c.subject, pg = h.mode === 'infinite' ? 'Tela infinita' : h.img ? (h.pages === 1 ? 'Imagem' : `Imagem, ${h.pages} pág.`) : h.hasPdf ? `PDF, ${h.pages} pág.` : h.pages === 1 ? '1 página' : `${h.pages} páginas`;
    const info = Q ? (Q.bank ? `${Q.n} para refazer` : Q.n ? `${Q.n} questões` : 'vazio') : o.bm ? `${h.bm} marcador${h.bm > 1 ? 'es' : ''}` : pg;
    const b = this.tile(this.nth(h), Q && !Q.bank && inS && /^Questões — /.test(h.title) ? 'Questões' : h.title, [o.where ? Store.folderChain(h.folderId).map((f) => f.name).join(' › ') || 'Sem pasta' : null, info]);
    if (o.hit) b.append(el('span', { class: 'shf-hit' }, el('b', {}, 'Pág. ' + (o.hit[0] + 1) + ': '), snippet(o.hit[2], o.q)));
    this.hold(b, (o.rec ? 'r:' : 'n:') + h.id, () => { if (o.q) Seek.keep(o.q); return App.openNote(h.id, o.hit ? [o.hit[0], o.hit[1]] : null); }); return b;
  },

  /* ---------- seleção: segurar 0,45 s começa; depois cada toque soma ou tira ---------- */
  hold(b, k, open) {
    let t = 0, x = 0, y = 0, held = false; const stop = () => { clearTimeout(t); t = 0; }; b.dataset.k = k = k.replace(/^r:/, 'n:');
    b.addEventListener('pointerdown', (e) => { stop(); held = false; if (e.button > 0) return; x = e.clientX; y = e.clientY; t = setTimeout(() => { t = 0; held = true; try { navigator.vibrate && navigator.vibrate(12); } catch (_) {} Library.selecting = true; this.toggle(k); }, 450); });
    b.addEventListener('pointermove', (e) => { if (t && Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); }); for (const n of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(n, stop);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { this._at = e.clientX || e.clientY ? [e.clientX, e.clientY] : null; if (held) { held = false; return; } if (Library.selecting) this.toggle(k); else open(); });
  },
  toggle(k) { const s = Library.selected; if (!s.delete(k)) s.add(k); this.paint(); },
  done() { Library.selecting = false; Library.selected.clear(); this.paint(); },
  paint() {
    const L = Library, bar = $('#shfSel'), on = L.selecting && !Today.on(); $('#shelf').classList.toggle('sel', on); for (const n of $$('#shelf [data-k]')) { const s = on && L.selected.has(n.dataset.k); n.classList.toggle('sl', s); if (on) n.setAttribute('aria-pressed', s); else n.removeAttribute('aria-pressed'); }
    bar.classList.toggle('on', on); if (!on) return; /* saindo: o conteúdo fica até a barra descer */
    const ids = [...L.selected], one = ids.length === 1 ? ids[0] : null, f = one && one[0] === 'f' ? Store.folders.find((x) => x.id === one.slice(2)) : null, h = one && one[0] === 'n' ? Store.heads[one.slice(2)] : null;
    const A = (ic, txt, fn, keep) => { const b = el('button', { class: 'td-p', title: txt, onclick: () => { if (!keep) this.done(); fn(b); } }); b.innerHTML = icon(ic) + `<span>${txt}</span>`; return b; };
    bar.innerHTML = ''; bar.append(el('b', {}, !ids.length ? 'Toque para escolher' : one ? '1 selecionado' : ids.length + ' selecionados'));
    if (ids.length) bar.append(A('move', 'Mover', () => L.moveSelected(), 1));
    if (f) bar.append(...(L.children(f.parentId).length > 1 ? [A('mesa', 'Posição', () => Mesa.open(f.parentId && Store.folders.some((x) => x.id === f.parentId && x.parentId) ? f.parentId : null))] : []), A('pen', 'Renomear', () => L.renameFolder(f)), A('palette', 'Cor', (b) => L.folderColor(b, f), 1), A('more', 'Mais', (b) => L.folderMenu(b, f, true), 1));
    if (h) bar.append(A('pen', 'Renomear', () => L.renameNote(h)), A('palette', 'Capa', () => L.coverDialog(h)), A('sidebar', 'Ao lado', () => SplitView.openFromLibrary(h.id)), A('more', 'Mais', (b) => L.noteMenu(b, h, true), 1));
    if (ids.length) bar.append(A('trash', 'Excluir', () => L.deleteSelected(), 1));
    bar.append(el('button', { class: 'shf-x td-p', title: 'Sair da seleção', html: tdSvg('x'), onclick: () => this.done() }));
  },
};
