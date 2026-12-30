'use strict';
/* ===== Área de trabalho: alternar rapidamente, tela dividida, sumário da nota e marca-texto que gruda no PDF ===== */

/* ---------- Alternar rapidamente (fixadas + recentes) ---------- */
const QuickSwitch = {
  get S() { return Store.settings; },
  pinned() { return (this.S.pinned || []).filter((id) => Store.heads[id] && !Library.hid(Store.heads[id])); },
  recent() { const p = new Set(this.pinned()); return (this.S.recent || []).filter((id) => Store.heads[id] && !p.has(id) && !Library.hid(Store.heads[id])).slice(0, 12); },
  touch(id) { if (Library.hid(Store.heads[id])) return; const r = (this.S.recent || []).filter((x) => x !== id); r.unshift(id); this.S.recent = r.slice(0, 20); Store.saveSettings(); },
  isPinned(id) { return (this.S.pinned || []).includes(id); },
  pin(id, on = !this.isPinned(id)) {
    const p = (this.S.pinned || []).filter((x) => x !== id); if (on) p.push(id); this.S.pinned = p; Store.saveSettings();
    toast(on ? 'Fixada em Alternar rapidamente' : 'Desafixada', 1200);
  },
  forget(id) { this.S.recent = (this.S.recent || []).filter((x) => x !== id); Store.saveSettings(); },
  /* painel lateral. mode 'open' abre a nota no editor; 'split' abre na tela dividida */
  open(anchor, mode = 'open') {
    closePop();
    const root = $('#popRoot'), back = el('div', { class: 'pop-back' }), panel = el('div', { class: 'qs-panel' });
    const out = () => { if (!panel.isConnected) return; closePop(); document.body.append(panel); Motion.away(panel, 'translateX(-70px)', () => panel.remove()); }; /* v2.83.0: sai deslizando; arrastar para a esquerda também fecha */
    back.addEventListener('pointerdown', out); root.append(back, panel); Motion.swipe(panel, { ax: 'x', to: -1, dist: 90, close: out }); if (!Motion.calm()) panel.animate([{ opacity: 0, transform: 'translateX(-60px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: Motion.EASE });
    const render = () => {
      panel.innerHTML = '';
      const close = el('button', { class: 'cbtn qs-x', title: 'Fechar', onclick: out }); close.innerHTML = icon('x');
      panel.append(el('div', { class: 'qs-head' }, el('h3', {}, mode === 'split' ? 'Abrir ao lado' : 'Alternar rapidamente'), close));
      const cur = Editor.note && Editor.note.id;
      const row = (id, pinned) => {
        const h = Store.heads[id], more = el('button', { class: 'cbtn qs-more', title: 'Opções' }); more.innerHTML = icon('more');
        const acts = el('div', { class: 'qs-acts hidden' },
          el('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); this.pin(id); render(); } }, pinned ? 'Desafixar' : 'Fixar'),
          mode === 'split' ? null : el('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); closePop(); SplitView.open(id); } }, 'Abrir ao lado'),
          pinned ? null : el('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); this.forget(id); render(); } }, 'Tirar dos recentes'));
        more.onclick = (e) => { e.stopPropagation(); acts.classList.toggle('hidden'); };
        const item = el('div', { class: 'qs-item' + (id === cur ? ' cur' : ''), 'data-id': id },
          el('div', { class: 'qs-thumb' }, h.thumb ? el('img', { src: h.thumb, alt: '' }) : null),
          el('div', { class: 'qs-title' }, h.title, el('small', {}, `${h.pages || 1} pág.`)),
          pinned ? el('span', { class: 'qs-grip', title: 'Arraste para reordenar', html: '⋮⋮' }) : null, more);
        item.addEventListener('click', () => { closePop(); if (mode === 'split') SplitView.open(id); else if (id !== cur) App.openNote(id); });
        if (pinned) this.dragSort(item, item.querySelector('.qs-grip'));
        return el('div', { class: 'qs-wrap' }, item, acts);
      };
      const P = this.pinned(), R = this.recent();
      panel.append(el('div', { class: 'qs-sec' }, 'Fixadas'));
      const pl = el('div', { class: 'qs-list', id: 'qsPinned' }); P.forEach((id) => pl.append(row(id, true)));
      if (!P.length) pl.append(el('p', { class: 'qs-empty' }, 'Toque em ⋯ numa nota (aqui ou na biblioteca) e escolha "Fixar".'));
      panel.append(pl, el('div', { class: 'qs-sec' }, 'Recentes'));
      const rl = el('div', { class: 'qs-list' }); R.forEach((id) => rl.append(row(id, false)));
      if (!R.length) rl.append(el('p', { class: 'qs-empty' }, 'As notas que você abrir aparecem aqui.'));
      panel.append(rl);
    };
    render();
    openPop._close = null;
  },
  /* reordenar fixadas arrastando a alça ⋮⋮ */
  dragSort(item, grip) {
    if (!grip) return;
    grip.addEventListener('click', (e) => e.stopPropagation());
    grip.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId);
      const wrap = item.parentElement, list = wrap.parentElement; wrap.classList.add('dragging');
      const move = (ev) => {
        const sibs = [...list.children].filter((x) => x !== wrap && x.classList.contains('qs-wrap'));
        const after = sibs.find((x) => { const r = x.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
        if (after) list.insertBefore(wrap, after); else list.append(wrap);
      };
      const up = () => {
        grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); wrap.classList.remove('dragging');
        this.S.pinned = [...list.querySelectorAll('.qs-item')].map((x) => x.dataset.id); Store.saveSettings();
      };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
  },
};

/* v0.25: a tela dividida foi para js/split.js (lado ativo) */

/* ---------- Sumário: marcadores com nome + índice dos PDFs ---------- */
const Outline = {
  /* índice (outline) dos PDFs da nota: [título, nível, página] (a tela do Sumário é a NavPane, pane.js) */
  async pdfRows(n) {
    const rows = [];
    for (const b of new Set(n.pages.filter((p) => p.pdf).map((p) => p.pdf.blobId))) {
      const doc = await PdfCache.doc(b), ol = await doc.getOutline(); if (!ol) continue;
      const walk = async (items, lv) => { for (const it of items) { if (rows.length > 400) return; let pi = -1; try { let d = it.dest; if (typeof d === 'string') d = await doc.getDestination(d); if (Array.isArray(d)) { const ref = d[0]; const idx = typeof ref === 'number' ? ref : await doc.getPageIndex(ref); pi = n.pages.findIndex((p) => p.pdf && p.pdf.blobId === b && p.pdf.index === idx); } } catch (_) { /* item sem destino */ } rows.push([it.title, lv, pi]); if (it.items && it.items.length) await walk(it.items, lv + 1); } };
      await walk(ol, 0);
    }
    return rows;
  },
  /* ===== v1.84: sumário manual — note.toc = [{id, pg (id da página), r: [x, y, w, h], t (texto; vazio = mostra o recorte da escrita), lv}];
     note.tocFold = ids recolhidos. Adicionar: barra da seleção → "Sumário" (addPop).
     v1.86: árvore — níveis 1 a note.tocLvN (2–6, padrão 3; + e − no topo da seção; tirar um nível sobe os itens dele), um item só
     fica 1 nível abaixo do anterior; arrastar pela alça ⠿ (com os filhos): soltar entre dois itens (a distância da esquerda escolhe
     o nível) ou no MEIO de um item = vai para dentro dele. Depois de arrastar, vale a ordem da lista (note.tocMan); antes disso,
     a ordem é a da nota (página, altura). Itens novos entram no lugar pela posição na nota. */
  LVN: ['Título', 'Subtítulo', 'Item', 'Nível 4', 'Nível 5', 'Nível 6'],
  lvName(v) { return this.LVN[v - 1] || 'Nível ' + v; },
  lvN(n) { const m = Math.max(0, ...(n.toc || []).map((x) => x.lv || 1)); return Math.max(1, Math.min(6, n.tocLvN || Math.max(3, m))); },
  items(n) {
    const idx = new Map(n.pages.map((p, i) => [p.id, i])), N = this.lvN(n); const L = (n.toc || []).filter((x) => idx.has(x.pg)).map((x) => ({ ...x, pi: idx.get(x.pg) }));
    if (!n.tocMan) L.sort((a, b) => a.pi - b.pi || a.r[1] - b.r[1] || a.r[0] - b.r[0]);
    let prev = 0; for (const x of L) { x.lv = Math.max(1, Math.min(x.lv || 1, prev + 1, N)); prev = x.lv; } return L;
  },
  /* passa a ordem/níveis mostrados para note.toc (itens de páginas apagadas ficam no fim) e liga a ordem manual */
  mat(n) {
    const L = this.items(n), by = new Map((n.toc || []).map((x) => [x.id, x])), seen = new Set(), out = [];
    for (const x of L) { const o = by.get(x.id); o.lv = x.lv; out.push(o); seen.add(x.id); }
    for (const o of n.toc || []) if (!seen.has(o.id)) out.push(o);
    n.toc = out; n.tocMan = 1; return out;
  },
  sub(L, i) { let j = i + 1; while (j < L.length && L[j].lv > L[i].lv) j++; return j; }, /* fim (exclusivo) do item i com os filhos */
  moveTo(n, id, beforeId, lv) {
    const L = this.mat(n), i = L.findIndex((x) => x.id === id); if (i < 0) return; const part = L.splice(i, this.sub(L, i) - i), d = lv - part[0].lv, N = this.lvN(n);
    for (const x of part) x.lv = Math.max(1, Math.min(N, x.lv + d));
    let k = beforeId ? L.findIndex((x) => x.id === beforeId) : L.length; if (k < 0) k = L.length; L.splice(k, 0, ...part); Editor.markChanged();
  },
  /* muda o nível de um item (os filhos vão junto) */
  setLv(n, id, lv) { const L = this.mat(n), i = L.findIndex((x) => x.id === id); if (i < 0) return; const N = this.lvN(n), max = i ? L[i - 1].lv + 1 : 1; lv = Math.max(1, Math.min(lv, max, N)); const d = lv - L[i].lv, e = this.sub(L, i); for (let k = i; k < e; k++) L[k].lv = Math.max(1, Math.min(N, L[k].lv + d)); Editor.markChanged(); },
  remove(n, id) { const L = this.mat(n), i = L.findIndex((x) => x.id === id); if (i < 0) return; if (L[i].ts) { const o = new Set(n.tocTsOff || []); o.add(L[i].ts); n.tocTsOff = [...o]; } /* v1.92: título removido não volta */ const e = this.sub(L, i); for (let k = i + 1; k < e; k++) L[k].lv = Math.max(1, L[k].lv - 1); L.splice(i, 1); Editor.markChanged(); }, /* os filhos sobem um nível */
  async setLvN(n, v, after) {
    v = Math.max(1, Math.min(6, v)); const cut = (n.toc || []).filter((x) => (x.lv || 1) > v).length;
    if (cut && !(await confirmBox(`Tirar o nível ${v + 1}?`, `${cut} ${cut === 1 ? 'item sobe' : 'itens sobem'} para o nível ${v} (${this.lvName(v).toLowerCase()}).`, 'Tirar nível'))) return;
    this.mat(n); for (const x of n.toc) if ((x.lv || 1) > v) x.lv = v; n.tocLvN = v; Editor.markChanged(); after();
  },
  /* ===== v1.87: atalho rápido ligado a um nível do sumário (S.qkToc = {tipo: nível}) =====
     Cada atalho desse tipo na nota (também os já colocados) vira um item {qg, qk, qlv} com o recorte da linha à direita dele
     (o que você escrever ali aparece no sumário). Fica na posição da nota: com a ordem manual, entra no lugar pela posição.
     Atalho apagado → o item sai; "Remover" no item → não volta (note.tocQkOff). Mudar o nível do tipo muda os itens dele. */
  QK: [['roman', 'IV Romano'], ['num', '1. Número'], ['alpha', 'a) Letra'], ['hyphen', '— Hífen'], ['bullet', '○ Tópico'], ['arrow', '→ Seta'], ['box', '☐ Caixa']],
  qkRect(page, b) {
    let top = b.y + b.h / 2 - b.h * 1.1, h = b.h * 2.2; const tpl = page.template || (Editor.note && Editor.note.template);
    try { const g = tpl && tpl.type !== 'blank' && Editor.gridLines(tpl, page, 1); if (g && g.s) { const k = Math.floor((b.y + b.h / 2 - g.o) / g.s); top = g.o + k * g.s; h = g.s; } } catch (_) {}
    const w = Math.max(60, Math.min(page.w - b.x - 6, 18 * h)); return [Math.round(b.x - 3), Math.round(top), Math.round(w), Math.round(h)];
  },
  syncQk(n) {
    if (!n || n !== Editor.note || n.mode === 'infinite') return false; const M = Store.settings.qkToc || {}, off = new Set(n.tocQkOff || []), have = new Map(); let ch = false;
    for (const x of n.toc || []) if (x.qg) have.set(x.qg, x);
    const seen = new Set(), add = [];
    for (const page of n.pages) { const G = new Map(); for (const e of page.elements) if (e.qk && e.qg && M[e.qk]) { const k = e.grp || e.qg; let g = G.get(k); if (!g) G.set(k, (g = { qk: e.qk, els: [] })); g.els.push(e); }
      for (const [k, g] of G) { seen.add(k); if (off.has(k)) continue; const b = bboxUnion(g.els); if (!b) continue; const r = this.qkRect(page, b), lv = M[g.qk], x = have.get(k);
        if (x) { if (x.pg !== page.id || x.r.join() !== r.join()) { x.pg = page.id; x.r = r; ch = true; } if (x.qlv !== lv) { x.lv = lv; x.qlv = lv; ch = true; } }
        else add.push({ id: uid(), pg: page.id, r, t: '', lv, qg: k, qk: g.qk, qlv: lv }); } }
    const keep = (n.toc || []).filter((x) => !x.qg || (seen.has(x.qg) && M[x.qk] && !off.has(x.qg))); if (n.toc && keep.length !== n.toc.length) { n.toc = keep; ch = true; }
    if (add.length) { n.toc = n.toc || []; ch = true;
      if (!n.tocMan) n.toc.push(...add);
      else { const idx = new Map(n.pages.map((p, i) => [p.id, i])); for (const x of add) { this.mat(n); const pi = idx.get(x.pg), k = n.toc.findIndex((y) => { const yi = idx.get(y.pg); return yi > pi || (yi === pi && y.r[1] > x.r[1]); }); n.toc.splice(k < 0 ? n.toc.length : k, 0, x); } } }
    if (ch) Editor.markChanged(); return ch;
  },
  /* ===== v1.92: TÍTULOS (pedido: "um estilo certo para títulos e subtítulos" — cor + espessura) =====
     S.titleStyles = [{lv: 1|2, c, w}]. Toda linha escrita com a caneta nessa cor e espessura (com os botões T1/T2 da barra ou à mão)
     vira item do Meu sumário no nível do estilo, com o recorte da escrita (como os atalhos). Item = {ts: chave, pg, r, lv}; chave =
     página + 1º traço da linha. "Remover" no item → não volta (note.tocTsOff). Roda ao abrir o sumário e 2 s depois de mexer na nota. */
  /* v2.4: estilos POR NOTA (pedido: "o título 1 e 2 deve ser por nota, uso cores distintas em cada") → note.titleStyles.
     Nota sem os seus herda o estilo global antigo (S.titleStyles) só se já tinha títulos dele no sumário; as outras começam vazias. */
  tList(n, mk) { if (!n) return []; if (Array.isArray(n.titleStyles)) return n.titleStyles; const g = Store.settings.titleStyles, d = typeof Groups !== 'undefined' ? Groups.titles(n) : null, inh = g && g.length && !d && (n.toc || []).some((x) => x.ts) ? clone(g) : d ? clone(d) : []; /* v2.54: sem estilo próprio, a nota usa o do grupo */ if (mk) n.titleStyles = inh; return inh; },
  titleStyles(n) { if (n === undefined) n = typeof Editor !== 'undefined' ? Editor.note : null; const L = this.tList(n), w = n && !Array.isArray(n.titleStyles) && typeof Groups !== 'undefined' ? Groups.was(n) : []; /* v2.54: títulos escritos nas cores antigas do grupo continuam no sumário */ return [...L, ...w].filter((x) => x && x.c && x.w > 0); },
  isTitleStroke(e, st) { return e.type === 'stroke' && e.tool === 'pen' && (e.color || '').toLowerCase() === st.c.toLowerCase() && Math.abs((e.width || 0) - st.w) < 0.051; },
  syncTitles(n) {
    if (!n || n !== Editor.note || n.mode === 'infinite' || typeof OCR === 'undefined') return false; const T = this.titleStyles(n);
    if (!T.length && !(n.toc || []).some((x) => x.ts)) return false;
    const off = new Set(n.tocTsOff || []), have = new Map(), seen = new Set(), add = []; let ch = false;
    for (const x of n.toc || []) if (x.ts) have.set(x.ts, x);
    for (const page of n.pages) for (const st of T) {
      const strokes = page.elements.filter((e) => this.isTitleStroke(e, st)); if (!strokes.length) continue;
      for (const L of OCR.groupLines(strokes)) {
        const els = (L.items || []).map((o) => o.e).filter(Boolean); if (!els.length) continue; els.sort((a, b) => (elBBox(a).x - elBBox(b).x));
        const key = page.id + ':' + els[0].id, b = bboxUnion(els); if (!b) continue; seen.add(key); if (off.has(key)) continue;
        const pad = Math.max(3, b.h * 0.15), r = [Math.round(b.x - pad), Math.round(b.y - pad), Math.round(b.w + 2 * pad), Math.round(b.h + 2 * pad)], x = have.get(key);
        if (x) { if (x.pg !== page.id || x.r.join() !== r.join()) { x.pg = page.id; x.r = r; ch = true; } if (x.tlv !== st.lv) { x.lv = st.lv; x.tlv = st.lv; ch = true; } }
        else add.push({ id: uid(), pg: page.id, r, t: '', lv: st.lv, ts: key, tlv: st.lv });
      }
    }
    const keep = (n.toc || []).filter((x) => !x.ts || (seen.has(x.ts) && !off.has(x.ts))); if (n.toc && keep.length !== n.toc.length) { n.toc = keep; ch = true; }
    if (add.length) { n.toc = n.toc || []; ch = true;
      if (!n.tocMan) { n.toc.push(...add); const idx = new Map(n.pages.map((p, i) => [p.id, i])); n.toc.sort((a, b) => (idx.get(a.pg) - idx.get(b.pg)) || (a.r[1] - b.r[1])); }
      else { const idx = new Map(n.pages.map((p, i) => [p.id, i])); for (const x of add) { this.mat(n); const pi = idx.get(x.pg), k = n.toc.findIndex((y) => { const yi = idx.get(y.pg); return yi > pi || (yi === pi && y.r[1] > x.r[1]); }); n.toc.splice(k < 0 ? n.toc.length : k, 0, x); } } }
    if (ch) Editor.markChanged(); return ch;
  },
  titleLater() { clearTimeout(this._tt); if (!this.titleStyles().length) return; this._tt = setTimeout(() => { try { this.syncTitles(Editor.note); } catch (e) { console.warn('títulos', e); } }, 2000); },
  qkPop(anchor, n, after) {
    const M = Store.settings.qkToc || (Store.settings.qkToc = {}), N = Math.max(3, this.lvN(n)), box = el('div', { class: 'toc-pop' });
    const draw = () => { box.innerHTML = ''; box.append(el('b', {}, 'Atalhos no sumário'), el('small', { class: 'tm-hint' }, 'Cada atalho deste tipo (também os que já estão nas notas) entra no Meu sumário no nível escolhido, com o que você escrever na linha dele.'),
      ...this.QK.map(([k, lab]) => el('div', { class: 'toc-qk' }, el('span', {}, lab), el('div', { class: 'pl-chips' }, el('button', { class: 'tm-chip' + (!M[k] ? ' on' : ''), onclick: () => set(k, 0) }, 'Não'),
        ...Array.from({ length: N }, (_, i) => i + 1).map((v) => el('button', { class: 'tm-chip' + (M[k] === v ? ' on' : ''), onclick: () => set(k, v) }, this.lvName(v))))))); };
    const set = (k, v) => { if (v) M[k] = v; else delete M[k]; Store.saveSettings(); this.syncQk(n); draw(); after && after(); };
    draw(); openPop(anchor, box);
  },
  /* arrastar um item (com os filhos) — alvo: entre linhas (nível pela posição x) ou "dentro" (meio da linha) */
  drag(e, n, L, id, box, after, hov) {
    this._hovL = null; e.preventDefault(); e.stopPropagation(); const hd = e.currentTarget; try { hd.setPointerCapture(e.pointerId); } catch (_) {}
    const i0 = L.findIndex((x) => x.id === id); if (i0 < 0) return; const e0 = this.sub(L, i0), moving = new Set(L.slice(i0, e0).map((x) => x.id)), N = this.lvN(n), lvOf = new Map(L.map((x) => [x.id, x.lv]));
    const rows = [...box.querySelectorAll('.toc-it')], src = rows.filter((r) => moving.has(r.dataset.id)); src.forEach((r) => r.classList.add('toc-src'));
    const srow = src[0], sr = srow.getBoundingClientRect(), ghost = srow.cloneNode(true); ghost.classList.add('toc-ghost'); Object.assign(ghost.style, { width: sr.width + 'px', left: sr.left + 'px', top: sr.top + 'px' }); document.body.append(ghost);
    const line = el('div', { class: 'toc-line' }); box.append(line); line.hidden = true;
    let scr = box.parentElement; while (scr && !(scr.scrollHeight > scr.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(scr).overflowY))) scr = scr.parentElement;
    const dy = e.clientY - sr.top, cand = rows.filter((r) => !moving.has(r.dataset.id)); let tgt = null, lastE = e, raf = 0, into = null;
    const pick = (ev) => {
      ghost.style.top = ev.clientY - dy + 'px'; const br = box.getBoundingClientRect(); if (into) into.classList.remove('toc-into'); into = null; line.hidden = true; tgt = null; if (!cand.length) return;
      let k = cand.findIndex((r) => { const q = r.getBoundingClientRect(); return ev.clientY < q.bottom; }); if (k < 0) k = cand.length;
      const R = cand[k], q = R && R.getBoundingClientRect(), f = R ? (ev.clientY - q.top) / q.height : 1, Rlv = R ? +R.dataset.lv : 0;
      if (R && f > 0.3 && f < 0.7 && Rlv < N) { into = R; R.classList.add('toc-into'); tgt = { into: R.dataset.id, lv: Rlv + 1 }; if (hov) hov(R.dataset.id); return; } /* dentro do item */
      const after = R && f >= 0.7 ? k + 1 : k, prev = cand[after - 1], next = cand[after], pl = prev ? +prev.dataset.lv : 0, nl = next ? +next.dataset.lv : 1;
      const min = Math.min(nl, pl + 1) || 1, max = Math.min(N, pl + 1), want = 1 + Math.floor((ev.clientX - br.left - 22) / 20), lv = Math.max(min, Math.min(max, want));
      const y = prev ? prev.getBoundingClientRect().bottom : next.getBoundingClientRect().top; line.hidden = false; Object.assign(line.style, { top: y - br.top - 1 + 'px', left: 2 + (lv - 1) * 20 + 'px' });
      tgt = { before: next ? next.dataset.id : null, lv }; if (hov) { const h = prev || next; if (h && h.dataset.id !== this._hovL) { this._hovL = h.dataset.id; hov(h.dataset.id); } } /* v1.88: prévia da página onde vai cair */
    };
    const tick = () => { raf = 0; if (!scr) return; const r = scr.getBoundingClientRect(), y = lastE.clientY, v = y < r.top + 44 ? -10 : y > r.bottom - 44 ? 10 : 0; if (v) { scr.scrollTop += v; pick(lastE); raf = requestAnimationFrame(tick); } };
    const mv = (ev) => { if (ev.pointerId !== e.pointerId) return; lastE = ev; pick(ev); if (!raf) raf = requestAnimationFrame(tick); };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return; hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); hd.removeEventListener('pointercancel', up); cancelAnimationFrame(raf);
      ghost.remove(); line.remove(); if (into) into.classList.remove('toc-into'); src.forEach((r) => r.classList.remove('toc-src')); if (!tgt || ev.type === 'pointercancel') return;
      let before = tgt.before; if (tgt.into) { const j = L.findIndex((x) => x.id === tgt.into); let k = this.sub(L, j); while (k < L.length && moving.has(L[k].id)) k++; before = k < L.length ? L[k].id : null; const fd = new Set(n.tocFold || []); if (fd.delete(tgt.into)) n.tocFold = [...fd]; }
      if (before === id) before = L[e0] ? L[e0].id : null; if (!tgt.into && before === (L[e0] && L[e0].id) && tgt.lv === lvOf.get(id)) return; /* não mudou */
      this.moveTo(n, id, before, tgt.lv); after();
    };
    hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up); pick(e);
  },
  editPop(n, id, anchor, after) {
    const x = (n.toc || []).find((y) => y.id === id); if (!x) return; const inp = el('input', { class: 'rp-in toc-in', value: x.t || '', placeholder: 'Texto (vazio = mostra a escrita)' });
    const save = () => { x.t = inp.value.trim(); Editor.markChanged(); after(); };
    const L = this.items(n), i = L.findIndex((y) => y.id === id), cur = L[i] ? L[i].lv : x.lv || 1, max = Math.min(this.lvN(n), i > 0 ? L[i - 1].lv + 1 : 1);
    const set = (v) => { x.t = inp.value.trim(); this.setLv(n, id, v); Store.settings.tocLv = v; Store.saveSettings(); closePop(); after(); };
    const lvs = el('div', { class: 'pl-chips' }, ...Array.from({ length: this.lvN(n) }, (_, k) => k + 1).map((v) => el('button', { class: 'tm-chip' + (cur === v ? ' on' : ''), disabled: v > max, onclick: () => set(v) }, this.lvName(v))));
    const mv = el('div', { class: 'pl-chips' }, el('button', { class: 'tm-chip', disabled: cur <= 1, onclick: () => set(cur - 1) }, '← Subir nível'), el('button', { class: 'tm-chip', disabled: cur >= max, onclick: () => set(cur + 1) }, 'Descer nível →'));
    const box = el('div', { class: 'toc-pop' }, el('b', {}, 'Item do sumário'), inp, lvs, mv, el('small', { class: 'tm-hint' }, 'Os itens de dentro vão junto. Um item só pode ficar um nível abaixo do de cima.'),
      el('div', { class: 'pl-btns' }, el('button', { class: 'btn ghost danger', onclick: () => { if (x.qg) { const o = new Set(n.tocQkOff || []); o.add(x.qg); n.tocQkOff = [...o]; } this.remove(n, id); closePop(); after(); } }, 'Remover'), el('button', { class: 'btn primary', onclick: () => { save(); closePop(); } }, 'Salvar')));
    openPop(anchor, box);
  },
  /* ===== v1.88: Gerenciar sumário — janela grande no centro (⋯ → Gerenciar sumário, ou "⤢ Gerenciar" no Meu sumário):
     renomear digitando, ✍️ ler a escrita do item (OCR, com as outras leituras para escolher), Aa corrigir a ortografia
     (dicionário do OCR + palavras das suas notas e dos PDFs), selecionar vários (subir/descer nível, pôr dentro de um título,
     ler, corrigir, excluir), arrastar pela alça ⠿ e prévia da página à direita (no arrasto, a do lugar onde vai cair). */
  manage(n) {
    n = n || Editor.note; if (!n || n.mode === 'infinite') return; closePop(); this.syncQk(n); try { this.syncTitles(n); } catch (e) { console.warn('títulos', e); }
    const sel = new Set(), alts = new Map(), fold = new Set(n.tocFold || []); let multi = false, foc = null, L = this.items(n), ptk = 0;
    const bar = el('div', { class: 'tg-bar' }), acts = el('div', { class: 'tg-acts hidden' }), list = el('div', { class: 'toc-my tg-list' }), prev = el('div', { class: 'tg-prev' }, el('p', { class: 'qs-empty' }, 'Toque num item para ver a página.'));
    const body = el('div', { class: 'tg-mgr' }, bar, acts, el('div', { class: 'tg-cols' }, list, prev));
    const real = (id) => (n.toc || []).find((y) => y.id === id), reload = () => { L = this.items(n); for (const id of [...sel]) if (!L.some((x) => x.id === id)) sel.delete(id); draw(); };
    const tops = () => { const out = []; let cut = 0; for (const x of L) { if (cut && x.lv > cut) continue; cut = 0; if (sel.has(x.id)) { out.push(x.id); cut = x.lv; } } return out; };
    const busy = (b, on, txt) => { b.disabled = on; if (txt) b.replaceChildren(txt); };
    const showPrev = async (id) => {
      const x = L.find((y) => y.id === id); if (!x) return; const tk = ++ptk, page = n.pages[x.pi]; if (!page) return;
      const W = Math.max(200, prev.clientWidth - 16), d = Math.min(2, devicePixelRatio || 1), H = Math.min(page.h, Math.max(300, page.w * 0.75)), y0 = Math.max(0, Math.min(page.h - H, x.r[1] + x.r[3] / 2 - H / 2)), sc = (W * d) / page.w;
      try { const cv = await renderPageCanvas(n, page, sc, { area: { x: 0, y: y0, w: page.w, h: H } }); if (tk !== ptk) { cv.width = cv.height = 0; return; }
        const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = UI_ACC; c.lineWidth = 2.5 * d; c.setLineDash([]); const p = 5; c.strokeRect((x.r[0] - p) * sc, (x.r[1] - y0 - p) * sc, (x.r[2] + 2 * p) * sc, (x.r[3] + 2 * p) * sc);
        cv.className = 'tg-cv'; prev.innerHTML = ''; prev.append(el('div', { class: 'tg-ph' }, el('b', {}, 'Página ' + (x.pi + 1)), el('button', { class: 'toc-reset', onclick: () => go(x) }, 'Ir para lá ↗')), cv);
      } catch (e) { if (tk === ptk) prev.innerHTML = '<p class="qs-empty">Não deu para mostrar a página.</p>'; }
    };
    const go = (x) => { done(); Editor.flashRects(x.pi, [{ x: x.r[0] - 4, y: x.r[1] - 4, w: x.r[2] + 8, h: x.r[3] + 8 }], true); };
    const setT = (id, t) => { const o = real(id); if (!o) return; o.t = String(t || '').replace(/\s+/g, ' ').trim(); Editor.markChanged(); };
    const readOne = async (x) => { const r = await this.readItem(n, x); if (!r) return false; if (r.t) setT(x.id, r.t); if (r.a.length) alts.set(x.id, r.a); else alts.delete(x.id); return !!r.t; };
    const readMany = async (ids, b) => { if (!navigator.onLine) return toast('Ler a escrita precisa de internet', 2000); const lab = b.textContent; let k = 0, ok = 0;
      for (const id of ids) { const x = L.find((y) => y.id === id); if (!x) continue; busy(b, true, `Lendo ${++k}/${ids.length}…`); try { if (await readOne(x)) ok++; } catch (e) { toast('Não consegui ler: ' + e.message, 3000); break; } }
      busy(b, false, lab); draw(); toast(ok ? `${ok} ${ok === 1 ? 'item lido' : 'itens lidos'} — confira e corrija se precisar` : 'Nada para ler (sem escrita da caneta nesses itens)', 2200); };
    const fixMany = async (ids, b) => { const lab = b.textContent; busy(b, true, 'Corrigindo…'); let all = [];
      try { for (const id of ids) { const o = real(id); if (!o || !o.t) continue; const r = await this.spellFix(o.t, n); if (r.t !== o.t) { setT(id, r.t); all = all.concat(r.fixes); } } } catch (e) { logError(e, 'ortografia'); }
      busy(b, false, lab); draw(); toast(all.length ? 'Corrigido: ' + all.slice(0, 4).map(([a, c]) => `${a} → ${c}`).join(', ') + (all.length > 4 ? ` (+${all.length - 4})` : '') : 'Não achei erros (palavras do dicionário e das suas notas)', 3200); };
    const shift = (dv) => { for (const id of tops()) { const x = this.items(n).find((y) => y.id === id); if (x) this.setLv(n, id, x.lv + dv); } reload(); };
    const into = (anchor) => { const T = tops(), mv = new Set(); { let cut = 0; for (const x of L) { if (cut && x.lv > cut) { mv.add(x.id); continue; } cut = 0; if (sel.has(x.id)) { mv.add(x.id); cut = x.lv; } } }
      const N = this.lvN(n), opts = L.filter((x) => !mv.has(x.id) && x.lv < N);
      if (!opts.length) return toast('Não há título para pôr dentro', 1800);
      const pick = (t) => { closePop(); for (const id of T) { const L2 = this.items(n), j = L2.findIndex((y) => y.id === t.id), i = L2.findIndex((y) => y.id === id); if (j < 0 || i < 0) continue; const part = new Set(L2.slice(i, this.sub(L2, i)).map((y) => y.id)); let k = this.sub(L2, j); while (k < L2.length && part.has(L2[k].id)) k++; this.moveTo(n, id, k < L2.length ? L2[k].id : null, L2[j].lv + 1); } fold.delete(t.id); n.tocFold = [...fold]; reload(); };
      openPop(anchor, el('div', { class: 'toc-pop tg-into' }, el('b', {}, 'Pôr dentro de…'), el('div', { class: 'tg-ilist' }, ...opts.map((t) => { const b = el('button', { class: 'ol-item toc-it lv' + Math.min(t.lv, 3), style: { paddingLeft: 6 + (t.lv - 1) * 16 + 'px' }, onclick: () => pick(t) }); const nm = el('span', { class: 'ol-t' }); if (t.t) nm.textContent = t.t; else { const im = el('img', { class: 'ol-crop', alt: '' }); nm.append(im); AutoToc.crop(n, { pi: t.pi, rect: { x: t.r[0], y: t.r[1], w: t.r[2], h: t.r[3] } }).then((u) => u && (im.src = u)); } b.append(nm, el('span', { class: 'ol-pg' }, String(t.pi + 1))); return b; })))); };
    const del = async () => { const T = tops(); if (!T.length) return; if (!(await confirmBox(`Excluir ${T.length} ${T.length === 1 ? 'item' : 'itens'} do sumário?`, 'Só sai do sumário (a escrita na nota fica). Os itens de dentro sobem um nível.', 'Excluir', true))) return;
      for (const id of T) { const o = real(id); if (o && o.qg) { const s = new Set(n.tocQkOff || []); s.add(o.qg); n.tocQkOff = [...s]; } this.remove(n, id); } sel.clear(); reload(); };
    const drawBar = () => { const N = this.lvN(n); bar.innerHTML = '';
      const mb = el('button', { class: 'tm-chip' + (multi ? ' on' : ''), onclick: () => { multi = !multi; if (!multi) sel.clear(); draw(); } }, multi ? 'Selecionando' : 'Selecionar vários');
      const rb = el('button', { class: 'tm-chip', title: 'Lê a escrita de todos os itens que ainda não têm texto', onclick: () => readMany(L.filter((x) => !x.t).map((x) => x.id), rb) }, iconEl('ocr'), 'Ler as escritas');
      const fb = el('button', { class: 'tm-chip', title: 'Corrige a ortografia de todos os textos', onclick: () => fixMany(L.filter((x) => x.t).map((x) => x.id), fb) }, 'Aa Corrigir todos');
      bar.append(...[mb, rb, fb, el('button', { class: 'tm-chip', onclick: (e) => this.qkPop(e.currentTarget, n, reload) }, 'Atalhos'),
        n.tocMan ? el('button', { class: 'tm-chip', onclick: async () => { if (!(await confirmBox('Voltar à ordem das páginas?', 'O sumário volta a seguir a ordem das páginas da nota. Os níveis ficam como estão.', 'Voltar'))) return; delete n.tocMan; Editor.markChanged(); reload(); } }, '↺ Ordem da nota') : null,
        el('span', { class: 'sp' }), el('span', { class: 'toc-lvc' }, el('small', {}, 'Níveis'), el('button', { class: 'toc-lb', disabled: N <= 1, onclick: () => this.setLvN(n, N - 1, reload) }, '−'), el('b', {}, String(N)), el('button', { class: 'toc-lb', disabled: N >= 6, onclick: () => { n.tocLvN = N + 1; Editor.markChanged(); reload(); } }, '+'))].filter(Boolean));
      acts.classList.toggle('hidden', !multi); acts.innerHTML = ''; if (!multi) return; const c = sel.size, T = c ? tops() : [];
      const ab = (t, fn, dis, cls) => el('button', { class: 'tm-chip' + (cls ? ' ' + cls : ''), disabled: dis || !c, onclick: (e) => fn(e.currentTarget) }, t);
      acts.append(el('b', {}, c ? `${c} ${c === 1 ? 'selecionado' : 'selecionados'}` : 'Toque nos itens para selecionar'), ab('← Subir nível', () => shift(-1)), ab('Descer nível →', () => shift(1)), ab('Pôr dentro de…', (b) => into(b)),
        ab('Ler', (b) => readMany(T, b)), ab('Aa Corrigir', (b) => fixMany(T, b)), ab('Excluir', () => del(), false, 'tg-del'), el('span', { class: 'sp' }),
        el('button', { class: 'tm-chip', onclick: () => { if (sel.size === L.length) sel.clear(); else for (const x of L) sel.add(x.id); draw(); } }, sel.size === L.length ? 'Nenhum' : 'Todos')); };
    const draw = () => { drawBar(); list.innerHTML = '';
      if (!L.length) { list.append(el('p', { class: 'qs-empty' }, 'O sumário está vazio. Selecione palavras na nota (laço ou segurar o dedo) e toque em "Sumário" na barra da seleção, ou ligue um atalho rápido a um nível em Atalhos.')); return; }
      let hide = 99;
      L.forEach((x, i) => {
        if (x.lv > hide) return; hide = 99; const kids = L[i + 1] && L[i + 1].lv > x.lv, shut = kids && fold.has(x.id); if (shut) hide = x.lv;
        const tw = el('button', { class: 'toc-tw' + (kids ? '' : ' none'), onclick: (e) => { e.stopPropagation(); if (!kids) return; shut ? fold.delete(x.id) : fold.add(x.id); n.tocFold = [...fold]; Editor.markChanged(); draw(); } }, kids ? (shut ? '▸' : '▾') : '');
        const ck = multi ? el('span', { class: 'tg-ck' + (sel.has(x.id) ? ' on' : '') }, sel.has(x.id) ? iconEl('check') : '') : null;
        const hd = el('span', { class: 'toc-hd', title: 'Arraste para mudar o lugar ou pôr dentro de outro item' }, '⠿'); hd.addEventListener('pointerdown', (e) => this.drag(e, n, L, x.id, list, reload, (id) => id && showPrev(id))); hd.addEventListener('click', (e) => e.stopPropagation());
        const im = el('img', { class: 'ol-crop tg-crop', alt: '' }); AutoToc.crop(n, { pi: x.pi, rect: { x: x.r[0], y: x.r[1], w: x.r[2], h: x.r[3] } }).then((u) => { if (u) im.src = u; else im.remove(); });
        const inp = el('input', { class: 'rp-in tg-in', value: x.t || '', placeholder: 'Nome (vazio = mostra a escrita)', spellcheck: 'true', lang: 'pt-BR' });
        inp.addEventListener('pointerdown', (e) => e.stopPropagation()); inp.addEventListener('click', (e) => e.stopPropagation());
        inp.addEventListener('change', () => { setT(x.id, inp.value); x.t = real(x.id).t; alts.delete(x.id); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
        const rb = el('button', { class: 'cbtn tg-b', title: 'Ler a escrita (OCR)' }, iconEl('ocr')); rb.onclick = async (e) => { e.stopPropagation(); if (!navigator.onLine) return toast('Ler a escrita precisa de internet', 2000); busy(rb, true, '…'); try { if (!(await readOne(x))) toast('Sem escrita da caneta neste item', 1800); } catch (er) { toast('Não consegui ler: ' + er.message, 3000); } busy(rb, false, iconEl('ocr')); draw(); };
        const fb = el('button', { class: 'cbtn tg-b', title: 'Corrigir a ortografia' }, 'Aa'); fb.onclick = async (e) => { e.stopPropagation(); const v = inp.value.trim(); if (!v) return toast('Leia a escrita ou digite um nome antes', 1800); busy(fb, true, '…'); const r = await this.spellFix(v, n); busy(fb, false, 'Aa'); if (r.t === v) return toast('Não achei erros', 1500); setT(x.id, r.t); inp.value = r.t; x.t = r.t; toast('Corrigido: ' + r.fixes.map(([a, c]) => `${a} → ${c}`).join(', '), 2600); };
        const row = el('div', { class: `ol-item toc-it tg-row lv${Math.min(x.lv, 3)}` + (sel.has(x.id) ? ' sel' : '') + (foc === x.id ? ' foc' : ''), 'data-id': x.id, 'data-lv': x.lv, style: { paddingLeft: 2 + (x.lv - 1) * 20 + 'px' },
          onclick: () => { if (multi) { sel.has(x.id) ? sel.delete(x.id) : sel.add(x.id); } foc = x.id; draw(); showPrev(x.id); } },
          hd, tw, ck, el('span', { class: 'tg-name' }, im, inp), rb, fb, el('button', { class: 'ol-pg tg-pg', title: 'Ir para a página', onclick: (e) => { e.stopPropagation(); go(x); } }, String(x.pi + 1)));
        list.append(row);
        const A = alts.get(x.id); if (A && A.length) list.append(el('div', { class: 'tg-alts', style: { paddingLeft: 48 + (x.lv - 1) * 20 + 'px' } }, el('small', {}, 'Outras leituras:'), ...A.map((a) => el('button', { class: 'tm-chip', onclick: () => { setT(x.id, a); alts.delete(x.id); reload(); } }, a))));
      });
      list.append(el('small', { class: 'toc-tip' }, 'Arraste pela alça ⠿: entre dois itens (mais à direita = nível abaixo) ou no meio de um item para pôr dentro dele. Toque num item para ver a página.'));
    };
    let done = () => {};
    const pr = openModal({ title: 'Gerenciar sumário', body, buttons: [{ label: 'Fechar', cls: 'primary' }] }); const m = body.closest('.modal'); if (m) m.classList.add('tg-modal');
    done = () => { const b = m && m.parentElement; if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); };
    draw(); if (L.length) { foc = L[0].id; draw(); requestAnimationFrame(() => showPrev(foc)); }
    return pr;
  },
  /* escrita da caneta dentro do retângulo do item (sem as peças do atalho) → texto + outras leituras */
  async readItem(n, x) {
    const page = n.pages[x.pi]; if (!page) return null; const [rx, ry, rw, rh] = x.r;
    const S = page.elements.filter((e) => e.type === 'stroke' && e.tool === 'pen' && !e.qg && (() => { const b = elBBox(e); if (!b) return false; const cx = b.x + b.w / 2, cy = b.y + b.h / 2; return cx >= rx - 4 && cx <= rx + rw + 4 && cy >= ry - 2 && cy <= ry + rh + 2; })());
    if (!S.length) return null; const R = await OCR.recognizeLines(S);
    return { t: R.text.replace(/\s+/g, ' ').trim(), a: R.lines.length === 1 && R.lines[0].a ? R.lines[0].a.map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean) : [] };
  },
  /* corrige palavras desconhecidas pela mais parecida (só acento → a acentuada; senão até 1 letra de diferença em palavras curtas
     e 2 nas longas). Preferência: palavras das suas notas e dos PDFs, depois as mais comuns do dicionário. Siglas ficam. */
  async spellFix(text, n) {
    await OCR.loadDict(); if (n) await OCR.addPdfVocab(n); OCR.refreshVocab();
    const strip = (w) => w.normalize('NFD').replace(/[̀-ͯ]/g, ''), sz = OCR.dict.size + OCR.vocab.size;
    if (!this._sp || this._sp.sz !== sz) { const len = new Map(), acc = new Map(); let r = 0;
      const put = (w, rk) => { const s = strip(w); if (s.length < 2) return; const o = { w, s, r: rk }; if (!acc.has(s) || acc.get(s).r > rk) acc.set(s, o); let a = len.get(s.length); if (!a) len.set(s.length, (a = [])); a.push(o); };
      for (const w of OCR.vocab) put(w, -1e6 + r++); r = 0; for (const w of OCR.dict) put(w, r++); this._sp = { sz, len, acc }; }
    const { len, acc } = this._sp, fixes = [];
    const osa = (a, b, lim) => { const m = a.length, k = b.length; if (Math.abs(m - k) > lim) return lim + 1; let p2 = null, p1 = Array.from({ length: k + 1 }, (_, j) => j);
      for (let i = 1; i <= m; i++) { const cur = [i]; let mn = i; for (let j = 1; j <= k; j++) { let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); cur.push(v); if (v < mn) mn = v; } if (mn > lim) return lim + 1; p2 = p1; p1 = cur; }
      return p1[k]; };
    /* plural/feminino de uma palavra conhecida (navegadores, simétrica): devolve a forma com os acentos da palavra base, ou null */
    const morph = (lw) => { const s = strip(lw); for (const [cut, add] of [['s', ''], ['es', ''], ['a', 'o'], ['as', 'o'], ['os', 'o'], ['as', 'a'], ['ns', 'm'], ['oes', 'ao'], ['ais', 'al']]) { if (s.length - cut.length < 3 || !s.endsWith(cut)) continue; const B = acc.get(s.slice(0, s.length - cut.length) + add); if (!B) continue;
        const base = add ? B.w.slice(0, B.w.length - add.length) : B.w, tail = lw.slice(lw.length - cut.length); return cut === 'oes' ? base + 'ões' : base + tail; } return null; };
    const out = String(text).replace(/[\p{L}][\p{L}'-]*/gu, (w) => {
      if (w.length < 3 || OCR.wordScore(w) >= 0) return w; const lw = OCR.normW(w), s = strip(lw), lim = s.length <= 5 ? 1 : 2; let best = acc.get(s) || null, bd = best ? 0 : lim + 1;
      if (!best) { const mf = morph(lw); if (mf) best = { w: mf, r: -2e6 }, bd = 0; }
      if (!best) for (let l = s.length - lim; l <= s.length + lim; l++) for (const c of len.get(l) || []) { const dd = osa(s, c.s, Math.min(lim, bd)); if (dd < bd || (dd === bd && best && c.r < best.r)) { bd = dd; best = c; } }
      if (!best || bd > lim) return w; let f = best.w; if (w.length > 1 && w === w.toUpperCase()) f = f.toUpperCase(); else if (w[0] !== w[0].toLowerCase()) f = f[0].toUpperCase() + f.slice(1);
      if (f !== w) fixes.push([w, f]); return f; });
    return { t: out, fixes };
  },
  /* barra da seleção → "Sumário": texto (caixa de texto selecionada, texto do PDF embaixo, ou ler a escrita) + nível */
  async addPop(anchor) {
    const n = Editor.note, els = Editor.selElements(), page = Editor.sel && Editor.pageById(Editor.sel.pageId); if (!n || !page || !els.length) return;
    let bb = null; for (const e of els) { const b = elBBox(e); if (!b) continue; bb = bb ? { x: Math.min(bb.x, b.x), y: Math.min(bb.y, b.y), x2: Math.max(bb.x2, b.x + b.w), y2: Math.max(bb.y2, b.y + b.h) } : { x: b.x, y: b.y, x2: b.x + b.w, y2: b.y + b.h }; } if (!bb) return;
    const r = [Math.round(bb.x), Math.round(bb.y), Math.round(bb.x2 - bb.x), Math.round(bb.y2 - bb.y)];
    let guess = els.filter((e) => e.type === 'text').map((e) => String(e.text || '').replace(/<[^>]+>/g, ' ')).join(' ').replace(/\s+/g, ' ').trim();
    if (!guess && page.pdf) { try { const lines = await PdfFind.readPage(page.pdf); guess = lines.filter((L) => L[1] + L[2] / 2 >= r[1] && L[1] + L[2] / 2 <= r[1] + r[3]).map((L) => L[0]).join(' ').trim().slice(0, 120); } catch (_) {} }
    const inp = el('input', { class: 'rp-in toc-in', value: guess, placeholder: 'Texto (vazio = mostra a sua escrita)' }); let lv = Store.settings.tocLv || 1;
    const strokes = els.filter((e) => e.type === 'stroke' && e.tool === 'pen');
    const ocr = strokes.length ? el('button', { class: 'btn ghost', onclick: async () => { if (!navigator.onLine) return toast('Ler a escrita precisa de internet', 2000); ocr.disabled = true; ocr.textContent = 'Lendo…'; try { inp.value = (await OCR.recognize(strokes)).replace(/\s+/g, ' ').trim(); } catch (e) { toast('Não consegui ler: ' + e.message, 3000); } ocr.disabled = false; ocr.textContent = 'Ler a escrita'; } }, 'Ler a escrita') : null;
    const N = this.lvN(n); lv = Math.min(lv, N); const lvs = el('div', { class: 'pl-chips' }), paint = () => { lvs.innerHTML = ''; for (let v = 1; v <= N; v++) lvs.append(el('button', { class: 'tm-chip' + (lv === v ? ' on' : ''), onclick: () => { lv = v; paint(); } }, this.lvName(v))); }; paint();
    const add = () => { const it = { id: uid(), pg: page.id, r, t: inp.value.trim(), lv }, T = n.toc = n.toc || [];
      if (n.tocMan) { const pi = n.pages.indexOf(page), L = this.items(n), k = L.findIndex((x) => x.pi > pi || (x.pi === pi && (x.r[1] > r[1] || (x.r[1] === r[1] && x.r[0] > r[0])))); this.mat(n); if (k < 0) n.toc.push(it); else n.toc.splice(n.toc.findIndex((x) => x.id === L[k].id), 0, it); } else T.push(it); /* v1.86: na ordem manual, entra no lugar pela posição na nota */
      Store.settings.tocLv = lv; Store.saveSettings(); Editor.markChanged(); closePop(); toast(`Adicionado ao sumário (${this.lvName(lv).toLowerCase()})`, 1600); };
    openPop(anchor, el('div', { class: 'toc-pop' }, el('b', {}, 'Adicionar ao sumário'), el('div', { class: 'toc-row' }, inp, ocr), lvs, el('small', { class: 'tm-hint' }, 'Sem texto, o sumário mostra a sua escrita. Abra em ⋯ → Sumário.'), el('div', { class: 'pl-btns' }, el('button', { class: 'btn ghost', onclick: () => closePop() }, 'Cancelar'), el('button', { class: 'btn primary', onclick: add }, 'Adicionar'))));
  },
};

/* ---------- Marca-texto que gruda nas linhas do texto do PDF ---------- */
const PdfText = {
  cache: new Map(),
  key(ref) { return ref.blobId + ':' + ref.index; },
  /* começa a ler o texto da página (chamado ao encostar o marca-texto) */
  prefetch(ref) {
    const k = this.key(ref); if (this.cache.has(k)) return;
    const job = (async () => {
      const vl = typeof Tec !== 'undefined' && (await Tec.virtLines(ref)); /* v1.23: caderno montado do TEC — só o texto visível */
      if (vl) { const out = []; for (const [, y, h, segs] of vl) for (const s of segs) out.push({ x: s[1], y, w: s[2], h }); this.cache.set(k, out); return out; }
      const doc = await PdfCache.doc(ref.blobId), pg = await doc.getPage(ref.index + 1), vp = pg.getViewport({ scale: 96 / 72 }), tc = await pg.getTextContent();
      const lib = await PdfCache.loadLib(), out = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const t = lib.Util.transform(vp.transform, it.transform), h = Math.hypot(t[2], t[3]); if (Math.abs(t[1]) > 0.01 * h) continue; // só texto na horizontal
        out.push({ x: t[4], y: t[5] - h * 0.86, w: it.width * vp.scale, h: h * 1.12 });
      }
      this.cache.set(k, out); if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value);
      return out;
    })().catch(() => this.cache.set(k, []));
    this.cache.set(k, job);
  },
  boxes(ref) { const v = this.cache.get(this.key(ref)); return Array.isArray(v) ? v : null; },
  /* devolve as faixas retas (uma por linha de texto) ou null se não der para grudar */
  snap(page, pts) { const B = this.boxes(page.pdf); return B && B.length ? this.snapBoxes(B, pts) : null; },
  /* v1.17: mesma conta para a escrita à mão — caixas = palavras da caneta (Editor.wordsOf), na altura do miolo das letras */
  snapInk(page, pts) {
    if (typeof Editor === 'undefined' || !Editor.wordsOf) return null;
    let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity; for (let i = 0; i < pts.length; i += 3) { x1 = Math.min(x1, pts[i]); x2 = Math.max(x2, pts[i]); y1 = Math.min(y1, pts[i + 1]); y2 = Math.max(y2, pts[i + 1]); }
    if (x2 - x1 < (y2 - y1) * 1.2) return null; /* só traços deitados (circular/riscar na vertical continua livre) */
    const B = Editor.wordsOf(page).filter((w) => w.x2 >= x1 - 40 && w.x1 <= x2 + 40 && w.y2 >= y1 - 40 && w.y1 <= y2 + 40).map((w) => { const h = w.hm * 1.25; return { x: w.x1, w: w.x2 - w.x1, y: w.cy - h / 2, h }; });
    if (!B.length) return null;
    const n = pts.length, close = Math.hypot(pts[0] - pts[n - 3], pts[1] - pts[n - 2]) < (x2 - x1) * 0.3; let len = 0; for (let i = 3; i < n; i += 3) len += Math.hypot(pts[i] - pts[i - 3], pts[i + 1] - pts[i - 2]);
    if (close && len > (x2 - x1) * 2) return null; /* contorno fechado (circulou a palavra): fica como desenhado */
    const out = this.snapBoxes(B, pts); if (!out) return null;
    for (const o of out) for (const w of B) { if (Math.abs(w.y + w.h / 2 - o.y) > w.h * 0.45) continue; /* começa/termina no meio de uma palavra → pega a palavra inteira */
      if (o.x1 > w.x && o.x1 < w.x + w.w) o.x1 = w.x; if (o.x2 > w.x && o.x2 < w.x + w.w) o.x2 = w.x + w.w; }
    /* v1.17.2: pedaços da mesma linha com o centro um pouco diferente (palavras lidas em linhas separadas) viram uma faixa só */
    out.sort((p, q) => p.x1 - q.x1); for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const p = out[i], q = out[j]; if (Math.abs(p.y - q.y) < Math.max(p.h, q.h) * 0.6) { const lp = p.x2 - p.x1, lq = q.x2 - q.x1; p.y = (p.y * lp + q.y * lq) / (lp + lq); p.h = Math.max(p.h, q.h); p.x1 = Math.min(p.x1, q.x1); p.x2 = Math.max(p.x2, q.x2); out.splice(j--, 1); } }
    for (const o of out) o.ink = 1;
    try { this._last = { t: Date.now(), stroke: [Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)], words: B.map((b) => [Math.round(b.x), Math.round(b.y + b.h / 2), Math.round(b.w), Math.round(b.h)]), out: out.map((o) => [Math.round(o.x1), Math.round(o.x2), Math.round(o.y * 10) / 10]), ink: page.elements.filter((e) => e.type === 'stroke' && e.tool === 'pen').map((e) => [elBBox(e), e.color]).filter(([b]) => b.x + b.w >= x1 - 60 && b.x <= x2 + 60 && b.y + b.h >= y1 - 80 && b.y <= y2 + 80).slice(0, 400).map(([b, c]) => [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h), c]) }; } catch (_) {} /* v1.18.1: vai no relatório de problema */ /* v1.17.1: na escrita a espessura é a do marca-texto (só a posição gruda) */
    const cov = out.reduce((s, o) => s + o.x2 - o.x1, 0); return cov >= (x2 - x1) * 0.5 ? out : null; /* a faixa tem de cobrir boa parte do traço */
  },
  snapBoxes(B, pts) {
    const P = []; for (let i = 0; i < pts.length; i += 3) P.push([pts[i], pts[i + 1]]);
    const hit = B.filter((b) => P.some(([x, y]) => x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y - b.h * 0.15 && y <= b.y + b.h * 1.15)); if (!hit.length) return null;
    // agrupa por linha (mesma altura)
    hit.sort((a, b) => a.y - b.y); const lines = [];
    for (const b of hit) { const L = lines.find((l) => Math.abs(l.cy - (b.y + b.h / 2)) < Math.min(l.h, b.h) * 0.45); if (L) { L.items.push(b); L.h = Math.max(L.h, b.h); L.sw += b.w; L.sy += (b.y + b.h / 2) * b.w; L.cy = L.sy / L.sw; } else lines.push({ cy: b.y + b.h / 2, h: b.h, items: [b], sw: b.w, sy: (b.y + b.h / 2) * b.w }); } /* v1.17.4: altura da linha = média das caixas (pela largura); antes ficava a da 1ª caixa, a MAIS ALTA (lista em ordem de y) */
    const out = [];
    for (const L of lines) {
      const band = P.filter(([, y]) => Math.abs(y - L.cy) <= L.h * 0.7); if (band.length < 2 && lines.length > 1) continue;
      const xs = (band.length ? band : P).map((p) => p[0]); let x1 = Math.min(...xs), x2 = Math.max(...xs);
      const tx1 = Math.min(...L.items.map((b) => b.x)), tx2 = Math.max(...L.items.map((b) => b.x + b.w));
      x1 = Math.max(x1, tx1); x2 = Math.min(x2, tx2); if (x2 - x1 < 2) continue;
      if (x1 - tx1 < L.h * 0.8) x1 = tx1; if (tx2 - x2 < L.h * 0.8) x2 = tx2; // perto do começo/fim da linha: completa
      out.push({ x1, x2, y: L.cy, h: L.h });
    }
    return out.length ? out : null;
  },
};

/* ---------- v0.28: busca dentro do PDF importado ----------
   Na 1ª busca, o texto de cada página do PDF é lido (pdf.js getTextContent) e guardado em linhas com a posição de cada pedaço
   (meta 'pdftxt:<blobId>'), então as próximas buscas são instantâneas. Resultado = faixa amarela sobre o trecho na página. */
const normCh = (c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().charAt(0) || ' ';
const PdfFind = {
  idx: new Map(), /* blobId → { pages: {index: [[texto, y, h, [[início, x, w, tamanho], …]], …]}, dirty } */
  async index(blobId) {
    let I = this.idx.get(blobId); if (I) return I;
    I = (await DB.get('meta', 'pdftxt:' + blobId)) || { v: 1, pages: {} }; I.dirty = 0; this.idx.set(blobId, I); return I;
  },
  async save(blobId) { const I = this.idx.get(blobId); if (!I || !I.dirty) return; I.dirty = 0; const { dirty, ...data } = I; try { await DB.put('meta', data, 'pdftxt:' + blobId); } catch (e) { logError(e, 'índice do PDF'); } },
  async readPage(ref) {
    if (typeof Tec !== 'undefined') { const v = await Tec.virtLines(ref); if (v) return v; } /* v1.23: caderno montado do TEC */
    const I = await this.index(ref.blobId); if (I.pages[ref.index]) return I.pages[ref.index];
    const doc = await PdfCache.doc(ref.blobId), pg = await doc.getPage(ref.index + 1), out = await this.pageLines(pg);
    I.pages[ref.index] = out; I.dirty++; if (I.dirty >= 40) this.save(ref.blobId); return out;
  },
  /* v1.23: linhas de texto de uma página do pdf.js (também usado por Tec.build, com PDFs que ainda não são nota) */
  async pageLines(pg) {
    const vp = pg.getViewport({ scale: 96 / 72 }), tc = await pg.getTextContent(), lib = await PdfCache.loadLib();
    const items = [];
    for (const it of tc.items) { if (!it.str || !it.str.trim()) continue; const t = lib.Util.transform(vp.transform, it.transform), h = Math.hypot(t[2], t[3]); if (Math.abs(t[1]) > 0.01 * h) continue; items.push({ s: it.str, x: t[4], y: t[5] - h * 0.86, w: it.width * vp.scale, h: h * 1.12 }); }
    items.sort((a, b) => a.y - b.y || a.x - b.x); const lines = [];
    for (const it of items) { const L = lines.find((l) => Math.abs(l.cy - (it.y + it.h / 2)) < Math.min(l.h, it.h) * 0.5); if (L) { L.its.push(it); L.h = Math.max(L.h, it.h); L.y = Math.min(L.y, it.y); } else lines.push({ cy: it.y + it.h / 2, y: it.y, h: it.h, its: [it] }); }
    const out = lines.map((L) => { L.its.sort((a, b) => a.x - b.x); let t = '', segs = [], end = -Infinity; for (const it of L.its) { if (t && it.x - end > L.h * 0.2 && !t.endsWith(' ')) t += ' '; segs.push([t.length, Math.round(it.x * 10) / 10, Math.round(it.w * 10) / 10, it.s.length]); t += it.s; end = it.x + it.w; } return [t, Math.round(L.y * 10) / 10, Math.round(L.h * 10) / 10, segs]; });
    return out;
  },
  /* v1.88.1: largura de um texto numa fonte comum (só a proporção dentro do pedaço importa) */
  mw(str) { if (!str) return 0; if (!this._mc) { const c = document.createElement('canvas').getContext('2d'); c.font = '100px Arial, Helvetica, sans-serif'; this._mc = c; } return this._mc.measureText(str).width; },
  /* ocorrências de q numa página lida: [{rect, line}] */
  /* v2.18.4: retângulo de [a, b) numa linha lida (mesma conta de posição do findIn) */
  spanRect(L, a, b) { const [t, y, h, segs] = L, at = (i) => { let sg = segs[0]; for (const s of segs) if (s[0] <= i) sg = s; const st = t.slice(sg[0], sg[0] + sg[3]), W = this.mw(st), f = Math.min(1, Math.max(0, W > 0 ? this.mw(st.slice(0, i - sg[0])) / W : (i - sg[0]) / Math.max(1, sg[3]))); return sg[1] + sg[2] * f; };
    const x1 = at(a), x2 = at(b); return { x: x1 - 2, y: y - 1, w: Math.max(6, x2 - x1 + 4), h: h + 2 }; },
  /* v2.18.4: ocorrências que QUEBRAM de linha ("… Com / efeito, …"; também com hífen "autô- / noma"): [{rects, line, at}] — line = as duas linhas juntas */
  findSpan(lines, q) {
    const nq = [...q].map(normCh).join(''), out = []; if (nq.trim().length < 3) return out; const L = lines.slice().sort((a, b) => a[1] - b[1]);
    for (let i = 0; i + 1 < L.length && out.length < 30; i++) {
      const A = L[i], B = L[i + 1]; if (B[1] - A[1] > Math.max(A[2], B[2]) * 2.6 || B[1] <= A[1] + A[2] * 0.5) continue; /* linha seguinte de verdade */
      const t1 = A[0].replace(/\s+$/, ''), hy = /[A-Za-zÀ-ÿ]-$/.test(t1) && /^[a-zà-ÿ]/.test(B[0]), j1 = hy ? t1.slice(0, -1) : t1, o2 = hy ? j1.length : j1.length + 1, line = hy ? j1 + B[0] : j1 + ' ' + B[0];
      const nt = [...line].map(normCh).join(''); let k = nt.indexOf(nq, Math.max(0, j1.length - nq.length));
      while (k >= 0 && k < j1.length && out.length < 30) { const e = k + nq.length; if (e > o2) out.push({ rects: [this.spanRect(A, k, Math.min(j1.length, A[0].length)), this.spanRect(B, 0, e - o2)], line, at: k }); k = nt.indexOf(nq, k + 1); }
    }
    return out;
  },
  findIn(lines, q) {
    const nq = [...q].map(normCh).join(''), out = []; if (!nq.trim()) return out;
    for (const [t, y, h, segs] of lines) {
      const nt = [...t].map(normCh).join(''); let k = nt.indexOf(nq);
      while (k >= 0 && out.length < 30) {
        const at = (i) => { let sg = segs[0]; for (const s of segs) if (s[0] <= i) sg = s; const st = t.slice(sg[0], sg[0] + sg[3]), W = this.mw(st), f = Math.min(1, Math.max(0, W > 0 ? this.mw(st.slice(0, i - sg[0])) / W : (i - sg[0]) / Math.max(1, sg[3]))); return sg[1] + sg[2] * f; }; /* v1.88.1: posição pela LARGURA das letras (antes pela contagem: o destaque saía deslocado) */
        const x1 = at(k), x2 = at(k + nq.length); out.push({ rect: { x: x1 - 2, y: y - 1, w: Math.max(6, x2 - x1 + 4), h: h + 2 }, line: t, at: k, y }); k = nt.indexOf(nq, k + 1);
      }
    }
    return out;
  },
  /* percorre as páginas com PDF da nota; onHit(páginaDaNota, ocorrências) e onProgress(feitas, total) a cada página */
  async search(note, q, onHit, onProgress, token) {
    const todo = note.pages.map((p, i) => [p, i]).filter(([p]) => p.pdf); let done = 0, blobs = new Set();
    for (const [p, i] of todo) {
      if (token.stop) break; blobs.add(p.pdf.blobId);
      let lines; try { lines = await this.readPage(p.pdf); } catch (e) { lines = []; }
      const hits = this.findIn(lines, q); if (hits.length && !token.stop) onHit(i, hits);
      done++; if (onProgress && (done % 10 === 0 || done === todo.length)) onProgress(done, todo.length);
      if (done % 20 === 0) await new Promise((r) => setTimeout(r, 0)); /* deixa a tela respirar */
    }
    for (const b of blobs) this.save(b);
    return todo.length;
  },
};

/* ---------- Tela cheia (sem barras) e barras que somem enquanto você escreve ---------- */
const Focus = {
  on: false,
  ed() { return $('#editor'); },
  toggle(v = !this.on) {
    this.on = v; const e = this.ed(); e.classList.toggle('immersive', v); e.classList.toggle('noglass', Store.settings.glassBars === false); /* v1.36: barras em vidro na tela cheia */ e.classList.remove('peek'); if (typeof StudyTimer !== 'undefined' && StudyTimer.placePP) requestAnimationFrame(() => StudyTimer.placePP());
    // v0.15.1: no app instalado (APK/PWA) a tela já é cheia pelo sistema — mexer na "tela cheia do navegador" fazia a barra de
    // horário/bateria voltar ao sair e bagunçava o layout. Só usa esse recurso quando aberto numa aba comum do Chrome.
    const inTab = window.matchMedia && matchMedia('(display-mode: browser)').matches && !Native.on; /* v1.0: o app nativo já é tela cheia */
    if (inTab) try { if (v && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); else if (!v && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (_) {}
    /* v2.24.1: sem aviso ao entrar/sair (pedido) */
  },
  /* v0.29: escrevendo (barras escondidas), um toque de DEDO no topo — onde ficam as barras — traz tudo de volta na hora */
  initTopTap() {
    if (this._topTap) return; this._topTap = true;
    this.ed().addEventListener('pointerdown', (e) => {
      const ed = this.ed(); if (e.pointerType !== 'touch' || (e.target.closest && e.target.closest('.qu,#tqPin'))) return; /* v2.36: o que fica por cima das barras (atalhos, enunciado preso) recebe o próprio toque */
      const bar = document.querySelector('#editor .ch-topright') || document.querySelector('#editor .ch-topleft'), lim = bar ? bar.getBoundingClientRect().bottom + 14 : 90;
      if (e.clientY > lim) return;
      if (ed.classList.contains('immersive')) { /* v1.36.1: na tela cheia, um toque (sem arrastar) no topo também sai dela — menos no tempo/relógio e no botão do canto */
        if (e.target.closest && e.target.closest('.note-timer,.note-clock,.note-pp')) return;
        this._tt = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; return;
      }
      if (!ed.classList.contains('writing')) return;
      clearTimeout(this._wT); ed.classList.remove('writing'); e.preventDefault(); e.stopPropagation(); this._eat = performance.now();
    }, true);
    this.ed().addEventListener('pointerup', (e) => {
      const t = this._tt; this._tt = null; if (!t || t.id !== e.pointerId || !this.on) return;
      if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10 || performance.now() - t.t > 350) return; /* < 400 ms: antes da seleção de palavra por segurar */
      /* v1.36.5: o pointerup segue para o editor (senão o dedo ficava "preso" na lista de toques e o próximo virava pinça);
         o toque só não vira toque de dedo no editor (_eatTap) nem clique no botão que reaparece (_eat) */
      this.toggle(false); this._eat = this._eatTap = performance.now();
    }, true);
    /* v1.36.4: o clique desse mesmo toque não aciona o botão que acabou de reaparecer (voltar, páginas…) — só o próximo toque */
    addEventListener('click', (e) => { if (this._eat && performance.now() - this._eat < 700) { this._eat = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  },
  restore() {
    this.initTopTap();
    /* v2.24.0: sem botão de tela cheia nem botão de sair; a nota abre sempre com as barras (a tela cheia entra sozinha ao escrever) */
    this.ed().classList.toggle('noglass', Store.settings.glassBars === false); glassTone(); this.on = false; this.ed().classList.remove('immersive', 'writing');
  },
  peek(ms = 4000) { const e = this.ed(); e.classList.add('peek'); clearTimeout(this._pT); this._pT = setTimeout(() => e.classList.remove('peek'), ms); },
  /* caneta encostou: esconde as barras (se a opção estiver ligada); voltam ~1,5 s depois de parar */
  /* v2.24.0 (pedido 17/12): a caneta encostou → entra na tela cheia e FICA; sai só com um toque de dedo no topo, onde ficam as barras (initTopTap).
     Antes: as barras do topo sumiam (.writing) e voltavam sozinhas depois de S.writeHideSec s; tela cheia era um modo à parte (botão/toque duplo). */
  writing() { if (Store.settings.hideWhileWriting === false || this.on || (typeof TecUI !== 'undefined' && TecUI.onUi)) return; /* v2.35.0: a caneta tocando num botão do caderno não é escrever */ this.toggle(true); },
  writingEnd() {},
};
/* v1.77.5: tom do vidro das barras (S.glassTone) — opacidade do fundo das barras */
const GLASS_TONES = [['clear', 'Transparente', 20], ['light', 'Cinza claro', 34], ['mid', 'Médio', 55], ['dark', 'Escuro', 75]];
function glassTone() { const e = document.getElementById('editor'); if (!e || !Store.settings) return; const t = GLASS_TONES.find((x) => x[0] === Store.settings.glassTone) || GLASS_TONES[1]; e.style.setProperty('--glassA', t[2] + '%'); }

/* ===== v1.84: botão de avançar a escrita — semitransparente, na altura do laço, à direita da barra de cores (arrastável; lugar em
   S.advPos, frações da tela). Tocar: a página anda de lado até a 1ª letra da última palavra escrita ficar à esquerda (junto da
   margem das barras). S.autoAdvance: faz sozinho ao levantar a caneta perto da borda direita. Só aparece com a caneta e quando a
   folha é mais larga que a tela (dá para rolar de lado). */
const AdvBtn = {
  el: null,
  make() {
    const b = el('button', { id: 'btnAdvance', class: 'adv-btn hidden', title: 'Avançar a escrita: toque põe a última letra no lugar marcado · puxe para baixo: próximo colchete · para a esquerda: novo tópico · para cima: linha de baixo · numa tabela: a célula daquele lado · segure para os ajustes' }), P = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
    b.innerHTML = `<i class="adv-grip" title="Puxe para mudar o botão de lugar"><i></i><i></i><i></i></i><span class="adv-ic">${P}<path d="M4 4v16"/><path d="M20 12H9"/><path d="M13 7l-5 5 5 5"/></svg>${P}<path d="M7 3v13a3 3 0 0 0 3 3h8"/></svg>${P}<path d="M3 12h4"/><path d="M11 12h10"/></svg>${P}<path d="M4 8h16"/><path d="M4 16h7"/></svg>${P}<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><path d="M12 8v8M8.500 12.500l3.500 3.500 3.500-3.500"/></svg></span><span class="adv-tag" aria-hidden="true"></span>`;
    /* v2.68.0 (pedido de 28/12/2026): os três pontinhos mudam o botão de lugar; o corpo, puxado para baixo, vai ao próximo colchete. Enquanto puxa, o botão
       acompanha o dedo cada vez mais pesado (borracha) e o desenho vira o colchete; passou de PULL, está armado (voltar desarma); ao soltar, volta como mola.
       v2.69.0: para a esquerda = novo tópico; para cima = linha de baixo. Vale o lado que andou mais; já escolhido, só troca com folga (1,3×).
       v2.70.0: com a última escrita numa tabela, os quatro lados vão à célula daquele lado (o.cell); na beirada, não arma e a etiqueta diz por quê */
    const g = b.querySelector('.adv-grip'), tag = b.querySelector('.adv-tag'), css = (k, v) => b.style.setProperty(k, v); let d = null;
    const off = () => { clearTimeout(d && d.h); d = null; b.classList.remove('held', 'drag', 'lift', 'armed', 'nope'); for (const k of ['--dx', '--dy', '--p']) b.style.removeProperty(k); };
    b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (d) return; const o = (d = { id: e.pointerId, x: e.clientX, y: e.clientY, l: b.offsetLeft, t: b.offsetTop, mv: false, held: false, grip: g.contains(e.target) }); if (!o.grip) o.cell = Editor.advCell(); b.classList.toggle('cell', !!o.cell); if (o.grip) b.classList.add('lift'); else o.h = setTimeout(() => { o.held = true; b.classList.add('held'); if (navigator.vibrate) navigator.vibrate(12); }, 420); try { b.setPointerCapture(e.pointerId); } catch (_) {} });
    b.addEventListener('pointermove', (e) => { const o = d; if (!o || o.id !== e.pointerId) return; const dx = e.clientX - o.x, dy = e.clientY - o.y; if (!o.mv && Math.hypot(dx, dy) < (o.grip ? 4 : 10)) return; clearTimeout(o.h); o.held = false; b.classList.remove('held'); o.mv = true; o.dx = dx; b.classList.add('drag');
      if (o.grip) return this.place(o.l + dx, o.t + dy); const W = { down: dy, up: -dy, left: -dx, ...(o.cell ? { right: dx } : {}) }, best = Object.keys(W).reduce((p, q) => (W[q] > W[p] ? q : p)); if (!o.dir || W[o.dir] <= 0 || W[best] > 1.3 * W[o.dir]) { o.dir = best; b.dataset.dir = best; o.nope = !!o.cell && !Editor.cellTo(o.cell, best); tag.textContent = o.cell ? this.CELL[best][o.nope ? 1 : 0] : this.DIR[best][0]; tag.classList.toggle('l', b.offsetLeft + b.offsetWidth + 170 > innerWidth); }
      const v = Math.max(0, W[o.dir]), on = v >= this.PULL && !o.nope, r = this.PULL * (o.nope ? 0.3 : 0.9) * (1 - Math.exp(-v / this.PULL)) * (o.dir === 'down' || o.dir === 'right' ? 1 : -1), hz = o.dir === 'left' || o.dir === 'right'; css('--dy', (hz ? 0 : r).toFixed(1) + 'px'); css('--dx', (hz ? r : 0).toFixed(1) + 'px'); css('--p', Math.min(1, v / this.PULL).toFixed(3)); b.classList.toggle('nope', !!o.nope && v >= this.PULL); if (on !== !!o.on) { o.on = on; b.classList.toggle('armed', on); if (on && navigator.vibrate) navigator.vibrate(10); } });
    b.addEventListener('pointerup', (e) => { e.stopPropagation(); if (!d || d.id !== e.pointerId) return; const o = d; off(); if (o.grip) { if (o.mv) { Store.settings.advPos = { x: b.offsetLeft / innerWidth, y: b.offsetTop / innerHeight }; Store.saveSettings(); } } else if (o.on) o.cell ? Editor.cellMove(o.dir) : Editor[this.DIR[o.dir][1]](); else if (o.mv) { if (!o.cell && o.dx > 30) hint('advGrip', 'Para mudar o botão de lugar, puxe pelos três pontinhos'); } else if (o.held) setTimeout(() => this.menu(), 30); else Editor.advanceWrite(); });
    b.addEventListener('pointercancel', off); b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => e.stopPropagation());
    $('#editor').append(b); this.el = b;
  },
  place(x, y) { const b = this.el; b.style.left = clamp(x, 4, innerWidth - b.offsetWidth - 4) + 'px'; b.style.top = clamp(y, 40, innerHeight - b.offsetHeight - 10) + 'px'; },
  /* v2.67.0 (pedido de 27/12/2026: "o tamanho dele, até o formato, e se adequar ao formato das barras"): S.advLook = { sh, sz (% da largura da barra), al (% de opacidade) }.
     O vidro, o tom e os cantos são os das barras, em qualquer formato; só o Redondo tem o próprio canto */
  PULL: 46, /* px de dedo até armar */
  DIR: { down: ['Próximo colchete', 'nextBracket'], left: ['Novo tópico', 'nextTopic'], up: ['Linha de baixo', 'nextLine'] },
  CELL: { left: ['Célula à esquerda', 'Primeira coluna'], right: ['Célula à direita', 'Última coluna'], up: ['Célula de cima', 'Primeira linha'], down: ['Célula de baixo', 'Última linha'] },
  LOOK: { sh: 'barra', sz: 100, al: 100 },
  SH: [['barra', 'Das barras'], ['redondo', 'Redondo'], ['alto', 'Alto'], ['largo', 'Largo']],
  look() { return { ...this.LOOK, ...(Store.settings.advLook || {}) }; },
  dress() {
    const b = this.el, L = this.look(), k = barScale(), q = L.sz / 100, rw = 58 * k * q, cb = Math.max(24, 44 * k) * q, w = L.sh === 'largo' ? rw * 1.9 : rw, h = rw * (L.sh === 'alto' ? 1.9 : L.sh === 'redondo' ? 1 : 1.24), key = [L.sh, w, h, L.al].join(); if (b._look === key) return; b._look = key;
    Object.assign(b.style, { width: w.toFixed(1) + 'px', height: h.toFixed(1) + 'px', borderRadius: L.sh === 'redondo' ? '50%' : (cb / 3.4 + (rw - cb) / 2).toFixed(1) + 'px', opacity: L.al / 100 }); b.style.setProperty('--ai', (rw * 0.5).toFixed(1) + 'px'); b.style.setProperty('--ag', Math.max(9, rw * 0.24).toFixed(1) + 'px'); /* faixa dos pontinhos */
  },
  /* ajustes: em Configurações › Tela e zoom e ao segurar o botão */
  conf() {
    const box = el('div', { class: 'spl-conf spl-gh' }), S = Store.settings, pct = (v) => v + '%', noop = () => {}, row = (n, d, o) => el('div', { class: 'spl-cr' }, el('span', {}, n, d ? el('small', {}, d) : null), el('div', {}, Conf.ctl({ n, ...o }, noop))), save = () => { Store.saveSettings(); this.sync(); };
    const lk = (k) => ({ get: () => this.look()[k], set: (v) => { S.advLook = { ...(S.advLook || {}), [k]: v }; save(); } }), st = (k, def) => ({ get: () => S[k] ?? def, set: (v) => { S[k] = v; save(); } });
    const draw = () => box.replaceChildren(row('Formato', '', { t: 'sg', o: this.SH, ...lk('sh') }), row('Tamanho', '100% = as barras', { t: 'sl', r: [60, 200, 5], f: pct, ...lk('sz') }), row('Opacidade', '', { t: 'sl', r: [20, 100, 5], f: pct, ...lk('al') }),
      row('Onde a letra para', '50% é o meio da tela', { t: 'sl', r: [0, 60, 5], f: pct, ...st('advTo', 25) }), row('Margem na tabela', 'Onde a guia começa', { t: 'sl', r: [0, 40, 1], f: pct, ...st('advCellX', 12) }), row('Zoom mínimo', 'Abaixo dele, some', { t: 'sl', r: [100, 1000, 50], f: pct, ...st('advMinZ', 500) }), row('Descer no fim da linha', 'Se a letra já está no lugar', { t: 'sw', ...st('advEnd', true) }),
      el('div', { class: 'spl-cr' }, el('button', { class: 'cf-go td-p', onclick: () => { for (const k of ['advLook', 'advTo', 'advMinZ', 'advEnd', 'advCellX', 'advPos']) delete S[k]; save(); draw(); } }, 'Voltar ao padrão'))); draw(); return box;
  },
  menu() {
    const b = this.el, r = b.getBoundingClientRect(), pop = openPop(b, el('div', { class: 'spl-menu spl-look adv-menu' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, 'Botão de avançar'), el('small', {}, 'Puxe para baixo: colchete. Esquerda: novo tópico. Cima: linha de baixo. Na tabela, a célula daquele lado'))), this.conf()));
    const w = pop.offsetWidth, h = pop.offsetHeight, x = r.right + 100 + w < innerWidth ? r.right + 100 : Math.max(8, r.left - w - 12); pop.style.left = x + 'px'; pop.style.top = clamp(r.top - 12, 8, Math.max(8, innerHeight - h - 8)) + 'px'; /* do lado, com folga para o botão crescer à vista */
  },
  defPos() { const sr = $('#subrail'), rr = $('#rail'), la = document.querySelector('#rail [data-tool="lasso"]'), r = (sr && sr.childElementCount && getComputedStyle(sr).display !== 'none' ? sr : rr).getBoundingClientRect(); return [r.right + 10, la ? la.getBoundingClientRect().top : innerHeight / 2]; },
  sync() {
    const S = Store.settings, ed = $('#editor'), on = !!(ed && !ed.classList.contains('hidden') && Editor.note && Editor.note.mode !== 'infinite' && S.advBtn !== false && Editor.tool === 'pen' && Editor.hScrollable() && Editor.cam.z * 100 >= (S.advMinZ ?? 500) - 0.5); /* v2.22.3: só com zoom ≥ S.advMinZ % (padrão 500) */
    if (!on) { if (this.el) this.el.classList.add('hidden'); return; } if (!this.el) this.make(); this.el.classList.remove('hidden'); this.dress();
    const P = S.advPos; if (P) this.place(P.x * innerWidth, P.y * innerHeight); else { const [x, y] = this.defPos(); this.place(x, y); }
  },
  /* "Avançar sozinho": a caneta saiu do traço perto da borda direita (últimos 14% da área de escrita) → avança se não voltar a escrever em 0,5 s */
  afterStroke(page, e) {
    clearTimeout(this._t); if (!Store.settings.autoAdvance || !Editor.hScrollable()) return; const i = Editor.note.pages.indexOf(page), o = Editor.layout[i], b = elBBox(e); if (!o || !b) return;
    const m = Editor.barMargins(), xr = Editor.toScreen(o.x + b.x + b.w, 0).x, edge = Editor.W - m.mR - (Editor.W - m.mL - m.mR) * 0.14; if (xr < edge) return;
    const n0 = Editor.note; this._t = setTimeout(() => { if (Editor.note === n0 && !Editor.action) Editor.advanceWrite(true); }, 500);
  },
};
Object.assign(Editor, {
  /* a 1ª letra da última palavra escrita: volta pelos traços da caneta (ordem em que foram feitos) enquanto estiverem na mesma linha e colados */
  /* v2.69: a última escrita passa a ser esta (ids dos traços): o mais à direita, sem contar pingo e acento */
  inkAt(page, ids) { const S = new Set(ids), A = page.elements.filter((e) => S.has(e.id)).map((e) => ({ e, b: elBBox(e) })); this._inkNew = null; if (!A.length) { this._inkNew = { pg: page.id, ids: S }; return; } const mx = Math.max(...A.map((o) => o.b.h)), B = A.filter((o) => o.b.h > 0.35 * mx).sort((p, q) => q.b.x + q.b.w - p.b.x - p.b.w); this._lastInk = { pg: page.id, id: B[0].e.id }; },
  lastWordLeft() {
    if (this._inkNew) { const n = this._inkNew, p = this.pageById(n.pg); this._inkNew = null; if (p) { this.inkAt(p, n.ids); this._inkNew = null; } }
    const L = this._lastInk, page = L && this.pageById(L.pg); let strokes, idx;
    if (page) { strokes = page.elements.filter((e) => e.type === 'stroke' && e.tool === 'pen'); idx = strokes.findIndex((e) => e.id === L.id); if (idx < 0) idx = strokes.length - 1; /* v2.69: apagada ou desfeita → a última que ficou na folha */ }
    if (!page || idx < 0) return null;
    { const b = elBBox(strokes[idx]), cx = b.x + b.w / 2; let k = idx, h = b.h; if (b.h < 9 && b.w < 9) for (let i = idx - 1; i >= 0 && idx - i < 14; i--) { const c = elBBox(strokes[i]); if (c.h > 1.6 * Math.max(4, h) && cx > c.x - 6 && cx < c.x + c.w + 6 && b.y + b.h > c.y - 1.2 * c.h && b.y < c.y + 1.5 * c.h) { k = i; break; } } idx = k; } /* v2.69: pingo, acento ou ponto por último → a letra dele (a faixa da linha saía da altura do pingo) */
    if (strokes[idx].id !== L.id && !page.elements.some((e) => e.id === L.id)) this._lastInk = { pg: page.id, id: strokes[idx].id };
    const b0 = elBBox(strokes[idx]); let left = b0.x, top = b0.y, bot = b0.y + b0.h, right = b0.x + b0.w;
    for (let i = idx - 1; i >= 0 && idx - i < 80; i--) { const c = elBBox(strokes[i]); if (!c) continue; const h = Math.max(8, bot - top), ov = Math.min(bot, c.y + c.h) - Math.max(top, c.y); if (ov < -0.15 * h) break;
      const gap = left - (c.x + c.w); if (gap > Math.max(5, 0.32 * h)) break; if (c.x > left + 2 * h) break; left = Math.min(left, c.x); right = Math.max(right, c.x + c.w); top = Math.min(top, c.y); bot = Math.max(bot, c.y + c.h); }
    /* v2.6.6: o avançar mede pela ÚLTIMA LETRA DA LINHA (a mais à direita), não pelo último traço feito — corrigir/acentuar uma
       palavra anterior não muda mais onde a página para. Traços da mesma linha = centro dentro da faixa da palavra e altura ≤ 2,5×
       a linha; vai para a direita enquanto o vão for ≤ 3× a altura (não pula para outra coluna). */
    const h = Math.max(8, bot - top), mid = [], cell = this.wordCell(page, { x: (left + right) / 2, y: (top + bot) / 2 }); /* v2.66.1: numa tabela, só a célula (a escrita da célula do lado contava como fim da linha) */
    for (const s of strokes) { const c = elBBox(s); if (!c || c.h > 2.5 * h) continue; const cy = c.y + c.h / 2, cx = c.x + c.w / 2; if (cy < top - 0.15 * h || cy > bot + 0.15 * h || (cell && (cx < cell.x1 || cx > cell.x2))) continue; mid.push(c); }
    mid.sort((a, b) => a.x - b.x); let end = right; for (const c of mid) { if (c.x + c.w <= end) continue; if (c.x > end + 3 * h) break; end = c.x + c.w; }
    let start = left; for (let i = mid.length - 1; i >= 0; i--) { const c = mid[i]; if (c.x >= start) continue; if (c.x + c.w < start - 3 * h) break; start = c.x; }
    return { page, left, right: end, word: right, start, top, bot, cell, strokes };
  },
  /* v2.66.1 (escolha dele, 27/12/2026): acabou a linha (na borda da folha ou da célula não cabe outra palavra) → a de baixo. Devolve { room, x, dy }: quanto sobra à
     direita, onde a linha começa e quanto descer. dy null = não há linha de baixo (célula sem outra guia: ela mesma alarga quando se escreve) */
  lineDown(w) {
    const { page, cell } = w, cy = (w.top + w.bot) / 2, end = cell ? cell.x2 : page.w, near = w.strokes.filter((e) => { if (e.qg) return false; const b = elBBox(e), x = b.x + b.w / 2, y = b.y + b.h / 2; return x > w.start - 1 && x < w.right + 1 && y > w.top - 10 * Math.max(8, w.bot - w.top) && y < w.bot; });
    const G = OCR.groupLines(near).filter((L) => L.items.length > 1), me = G.find((L) => cy > L.y1 && cy < L.y2) || { items: near.filter((e) => { const b = elBBox(e), y = b.y + b.h / 2; return y > w.top && y < w.bot; }).map((e) => ({ e, b: elBBox(e) })) }, xh = me.items.length ? Spell.xhOf(me) : Math.max(4, (w.bot - w.top) / 2);
    const out = { room: (end - w.right) / xh, x: w.start, dy: null }; if (cell) { const Y = Tables.gys(Tables.info(cell.u), tableGrid(cell.u), cell.bl), i = Tables.lineOf(Y, cy); if (i < Y.length - 1) out.dy = Y[i + 1] - Y[i]; return out; }
    /* na folha: a mesma distância da linha de cima (ele pula 2 quadradinhos); sem linha perto, ou com um vão de outra seção, o que cabe na grade */
    const base = (L) => Align.baseline(L.items.map((o) => o.e), { y: L.y1, h: L.y2 - L.y1 }), sp = +((page.template || this.note.template || {}).spacing) || 0; let d = 0;
    if (me.y1 != null) for (const L of G) { if (L === me) continue; const q = base(me) - base(L); if (q > 1.5 * xh && q < 10 * xh && (!d || q < d)) d = q; }
    if (sp && (!d || Math.abs(d / sp - Math.round(d / sp)) < 0.25)) d = sp * clamp(Math.round(d / sp) || 99, 1, Math.max(1, Math.ceil((5 * xh) / sp))); out.dy = d || 2.6 * xh; return out;
  },
  advanceWrite(auto) {
    const w = this.lastWordLeft(); if (!w) { if (!auto) toast('Escreva algo com a caneta primeiro', 1600); return; }
    const i = this.note.pages.indexOf(w.page), o = this.layout[i]; if (!o) return; const m = this.barMargins(), c = this.cam, z = c.z, fr = clamp((Store.settings.advTo ?? 25) / 100, 0, 0.8), A = Math.max(0, this.W - m.mL - m.mR - 18), px = 3 / z; /* v1.87: o FIM da última palavra fica na borda esquerda; v1.88: a S.advTo % da área de escrita (padrão 25 = um quarto) */
    const at = (x, y) => { const s = { ...c }; c.x = x; c.y = y; this.clampCam(); const r = { x: c.x, y: c.y }; c.x = s.x; c.y = s.y; return r; }, go = (T) => this.camTo(T.x, T.y), to = at(o.x + w.right - (m.mL + 18 + fr * A) / z, c.y), D = this._advDn, id = w.page.id + '|' + this._lastInk.id;
    if (auto) { if (to.x > c.x + px) go(to); return; }
    /* v2.67.0 (relato de 27/12: "eu uso ele mais para posicionar onde eu já estou escrevendo"): o toque põe a última letra no lugar marcado, para a direita ou de volta.
       Só com ela JÁ no lugar (ou a folha no fim) e a linha acabada é que desce; tocar de novo sem escrever volta para a palavra */
    this._advDn = null; if (D && D.id === id && Math.hypot(c.x - D.x, c.y - D.y) < 3 * px) return go(at(to.x, D.y0));
    if (Math.abs(to.x - c.x) > 4 * px) return go(to); if (Store.settings.advEnd !== false) { const L = this.lineDown(w); if (L.dy && L.room < 4) { const T = at(o.x + L.x - (m.mL + 18 + 0.04 * A) / z, c.y + L.dy); this._advDn = { id, x: T.x, y: T.y, y0: c.y }; go(T); hint('advDown', 'A linha acabou: desci para a de baixo. Tocar de novo volta'); return; } /* 4 × a altura do x: o espaço e uma palavra curta */ }
    if (Math.abs(to.x - c.x) > px / 3) go(to);
  },
  /* v2.68.0 (pedido de 28/12/2026: "segurar e arrastar para baixo e soltar, ele joga para a linha de baixo lá no próximo colchete"; ele quis o colchete já desenhado):
     acha o colchete (ou o tópico) da linha em que ele escreveu, continua com o mesmo colchete do toque da caneta (bracketChain) e leva a tela até ele.
     Já existe um ali: só leva. Item de várias linhas: o novo desce o que faltar para ficar 2 quadradinhos abaixo da ÚLTIMA linha. */
  /* colchetes (B), atalhos (Q) e escrita (ink) da folha; u = lado do quadradinho */
  brMap(page) {
    const rg = this.ruledFor(page), s = rg && rg.s > 0 ? rg.s : 0, u = s || 28, B = [], Q = [], G = new Map(), ink = [];
    for (const e of page.elements) {
      if (e.qg) { const b = elBBox(e), k = e.qg + '|' + Math.round((b.y + b.h / 2) / (3 * u)); let q = G.get(k); if (!q) { G.set(k, (q = { e, qk: e.qk || '', x: Infinity, x2: -Infinity, y1: Infinity, y2: -Infinity })); Q.push(q); } q.x = Math.min(q.x, b.x); q.x2 = Math.max(q.x2, b.x + b.w); q.y1 = Math.min(q.y1, b.y); q.y2 = Math.max(q.y2, b.y + b.h); continue; }
      if (e.type === 'stroke' && e.tool === 'pen') ink.push({ e, b: elBBox(e) }); if (e.type !== 'shape' && e.type !== 'stroke') continue; const k = Spell.brk(e); if (k && k.tip > 0) B.push({ e, br: 1, x: k.x, x2: k.x + k.tip, y: k.y, top: k.top, k: e.type === 'stroke' ? { x: k.x, y: k.y, tip: k.tip, r: 0, len: k.y - k.top } : null });
    }
    for (const q of Q) q.y = (q.y1 + q.y2) / 2; return { B, Q, ink, u, s };
  },
  bracketOf(w, lax) {
    const { page } = w, { B, Q, ink, u, s } = this.brMap(page), cy = (w.top + w.bot) / 2, near = (y) => Math.abs(y - cy) < 0.6 * u, mid = (o) => o.b.y + o.b.h / 2;
    /* hífen, bolinha ou seta no MEIO da frase não abre tópico */
    const A = [...B, ...Q.filter((q) => !/^(hyphen|bullet|arrow|box)$/.test(q.qk) || !ink.some((o) => Math.abs(mid(o) - q.y) < 0.5 * u && o.b.h > 0.12 * u && o.b.x + o.b.w <= q.x + 2 && o.b.x + o.b.w > q.x - 2.5 * u))];
    let a = A.filter((q) => near(q.y) && q.x2 > w.start - 2.5 * u && q.x < w.left + 1).sort((p, q) => q.x - p.x)[0] || null;
    if (a && a.qk === 'roman') for (let g = 0; g < 9; g++) { const l = A.find((q) => q !== a && q.qk === 'roman' && near(q.y) && q.x < a.x && a.x - q.x2 < 4 * u); if (!l) break; a = l; }
    if (!a) { const f = ink.filter((o) => near(mid(o)) && o.b.x < w.start + 1 && o.b.x > w.start - 1)[0], L = f && f.b; /* hífen feito à mão */
      if (f && L.w >= 3 && L.w <= 1.1 * u && L.h <= Math.max(3 * (f.e.width || 1), 0.3 * L.w) && w.right > L.x + L.w + 0.3 * u) a = { e: f.e, x: L.x, x2: L.x + L.w, y: mid(f) }; }
    if (!a) { /* número ou letra à mão ("2." ou "a)"): o que vem antes do 1º vão, se acabar em ponto ou parêntese */
      const L = ink.filter((o) => near(mid(o)) && o.b.x > w.start - 1 && o.b.x < w.start + 1.6 * u).sort((p, q) => p.b.x - q.b.x), g = []; let x2 = -Infinity; for (const o of L) { if (g.length && o.b.x - x2 > 0.2 * u && g.length > 1) break; g.push(o); x2 = Math.max(x2, o.b.x + o.b.w); }
      const z = g[g.length - 1], hs = Math.max(...g.map((o) => o.b.h)), P = z && z.e.pts, n = P && P.length / 3, bulge = n > 4 && z.b.h > 0.7 * hs && z.b.w < 0.5 * z.b.h && P[(n >> 1) * 3] > Math.max(P[0], P[n * 3 - 3]) + 0.08 * z.b.h;
      if (g.length > 1 && g.length < L.length && x2 - w.start < 1.3 * u && ((z.b.h < 0.35 * hs && z.b.w < 0.35 * hs && mid(z) > Math.max(...g.map((o) => o.b.y + o.b.h)) - 0.3 * hs) || bulge)) a = { e: g[0].e, x: w.start, x2: z.b.x, y: mid(g[0]), hand: 1 }; }
    if (!a) a = A.filter((q) => cy - q.y >= 0.6 * u && cy - q.y < 8 * u && w.start > q.x - 0.2 * u && w.start < q.x2 + 1.6 * u).sort((p, q) => q.y - p.y)[0] || null; /* 2ª, 3ª linha do mesmo item */
    if (!a) return lax ? { B, Q, ink, a, u, s, cy } : null;
    const next = (q) => (q.br ? B.find((b) => b !== q && Math.abs(b.x - q.x) < 3 && Math.abs(b.top - q.y) < 0.35 * u && b.y > q.y + 4) : B.find((b) => b.x > q.x - 0.3 * u && b.x < q.x2 + 0.3 * u && b.top > q.y - 0.1 * u && b.top < q.y + 1.6 * u)); let n = next(a); for (let g = 0; n && n.y < cy + 0.5 * u && g < 40; g++) { a = n; n = next(a); }
    return { B, Q, ink, a, n, u, s, cy, dy: s ? Math.max(0, Math.round((cy - a.y) / s)) * s : Math.max(0, cy - a.y > 0.6 * u ? cy - a.y : 0) };
  },
  /* para onde a tela vai nos gestos do botão: x = o que fica junto da margem; dy = quanto a escrita desce. Tocar depois volta (_advDn) */
  advGo(w, tag, x, dy, e) {
    const o = this.layout[this.note.pages.indexOf(w.page)], m = this.barMargins(), c = this.cam, z = c.z, A = Math.max(0, this.W - m.mL - m.mR - 18), cy = (w.top + w.bot) / 2, ys = (o.y + cy - c.y) * z, s = { ...c }; if (ys < 50 || ys > this.H - 50) dy = o.y + cy + dy - (this.H * 0.5) / z - c.y; /* a linha estava fora da vista: a nova vai para o meio */
    c.x = o.x + x - (m.mL + 18 + 0.04 * A) / z; c.y += dy; this.clampCam(); const T = { x: c.x, y: c.y }; c.x = s.x; c.y = s.y; this._advDn = { id: w.page.id + '|' + this._lastInk.id, x: T.x, y: T.y, y0: c.y, tag, e }; this.camTo(T.x, T.y);
  },
  /* o último gesto foi este, sem escrever nem mexer na tela depois? */
  advSame(w, tag) { const D = this._advDn, c = this.cam; return D && D.tag === tag && D.id === w.page.id + '|' + this._lastInk.id && Math.hypot(c.x - D.x, c.y - D.y) < 9 / c.z && (!D.e || w.page.elements.includes(D.e)) ? D : null; },
  advWord() { const w = this.lastWordLeft(); if (!w) toast('Escreva algo com a caneta primeiro', 1600); return w && this.layout[this.note.pages.indexOf(w.page)] ? w : null; },
  /* v2.70.0 (pedido de 28/12/2026: escrevendo numa tabela, "estilo um joystick… esquerda, célula da esquerda… posicionando sempre no ponto da guia para escrever").
     A célula de agora: a da última escrita ou, sem escrever depois, a que o joystick já alcançou (_advDn.cell). null = a última escrita não é numa tabela */
  advCell() {
    const w = this.lastWordLeft(), i = w ? this.note.pages.indexOf(w.page) : -1; if (!w || !w.cell || !this.layout[i]) return null; const D = this._advDn, id = w.page.id + '|' + this._lastInk.id, g = w.cell, I = Tables.info(g.u);
    if (D && D.cell && D.id === id && D.cell.u === g.u.id) { const bl = I.blocks.get(D.cell.k); if (bl && !I.gone.has(bl.k)) return { w, id, u: g.u, bl, c: D.cell.c, r: D.cell.r, sy: D.cell.sy, y0: D.y0 }; }
    const { bl } = g, Y = Tables.gys(I, tableGrid(g.u), bl), y = Y[Tables.lineOf(Y, (w.top + w.bot) / 2)], sy = (this.layout[i].y + y - this.cam.y) * this.cam.z; return { w, id, u: g.u, bl, c: bl.c, r: bl.r, sy: sy > this.H * 0.2 && sy < this.H * 0.8 ? sy : this.H * 0.45, y0: this.cam.y };
  },
  /* a célula daquele lado (pula peças tiradas; célula mesclada conta uma vez, sem perder a linha e a coluna de antes) */
  cellTo(C, dir) {
    const { u, bl } = C, I = Tables.info(u), [dc, dr] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir]; let c = dc ? (dc > 0 ? bl.c2 + 1 : bl.c - 1) : clamp(C.c, bl.c, bl.c2), r = dr ? (dr > 0 ? bl.r2 + 1 : bl.r - 1) : clamp(C.r, bl.r, bl.r2);
    for (; c >= 0 && r >= 0 && c < u.cols && r < u.rows; c += dc, r += dr) { const n = I.blocks.get(I.own[r][c]); if (n && !I.gone.has(n.k)) return { bl: n, c, r }; } return null;
  },
  /* vai para ela: célula vazia, o começo da guia na margem; com escrita, a última letra no lugar marcado (como no toque). A guia fica sempre na mesma altura da tela */
  cellMove(dir) {
    const C = this.advCell(), n = C && this.cellTo(C, dir); if (!n) return; const { u, w } = C, { bl } = n, I = Tables.info(u), g = tableGrid(u), Y = Tables.gys(I, g, bl), o = this.layout[this.note.pages.indexOf(w.page)], m = this.barMargins(), c = this.cam, z = c.z, A = Math.max(0, this.W - m.mL - m.mR - 18), x1 = g.xs[bl.c], W = g.xs[bl.c2 + 1] - x1;
    let li = 0, end = null; for (const e of this.cellInk(w.page, u, bl)) { const b = elBBox(e), k = Tables.lineOf(Y, b.y + b.h / 2); if (end == null || k > li) { li = k; end = b.x + b.w; } else if (k === li) end = Math.max(end, b.x + b.w); }
    const X = end == null ? o.x + x1 + Tables.guidePad(W) - (m.mL + 18 + clamp((Store.settings.advCellX ?? 12) / 100, 0, 0.6) * A) / z /* v2.70.2 ("gosto de uma margem maior"): era 4% */ : o.x + end - (m.mL + 18 + clamp((Store.settings.advTo ?? 25) / 100, 0, 0.8) * A) / z, s = { ...c };
    c.x = X; c.y = o.y + Y[li] - C.sy / z; this.clampCam(); const T = { x: c.x, y: c.y }; c.x = s.x; c.y = s.y; this._advDn = { id: C.id, x: T.x, y: T.y, y0: C.y0, tag: 'cell', cell: { u: u.id, k: bl.k, c: n.c, r: n.r, sy: C.sy } }; if (Tables.guide().on) this._tg = { pi: this.note.pages.indexOf(w.page), id: u.id, k: bl.k, i: li }; /* a guia dela acende */ this.camTo(T.x, T.y);
  },
  /* v2.70.1 (pedido de 28/12/2026: o colchete "deve vir da cor que está para vir no atalho, não na cor da caneta… e a espessura já deve vir a de escrever depois"):
     cor e espessura do colchete do atalho a que a linha pertence (só nesta nota ou em todas, como no toque). c null = a da caneta; w 0 = não escolhida */
  bracketSty(w) { this.qkSync(); const { F, t } = this.topicOf(w); return this.brSty(t, F.a && F.a.br && F.a.e); },
  /* o mesmo a partir de um colchete tocado (bracketChain) */
  bracketStyAt(page, e) { const M = this.brMap(page), a = M.B.find((b) => b.e === e), t = a && this.topicUp(M, a); return this.brSty(t && t !== a ? { kind: t.qk || (t.hand ? null : 'hyphen'), hand: !!(t.hand && t.e), e: t.e } : null, null); },
  brSty(t, prev) {
    const kind = t && (t.kind || (t.hand && 'num')); if (!kind || !this.QKP[kind]) return prev ? { c: prev.color, w: prev.width } : { c: null, w: 0 }; /* sem tópico em cima: igual ao colchete de antes */
    const s = this.qkStyle(kind), e = t.e || {}; return { c: s.b.c === 'atalho' ? e.color || s.a.c : s.b.c, w: s.b.w === 'atalho' ? e.width || s.a.w || 0 : +s.b.w || 0, follow: s.follow };
  },
  nextBracket() {
    const w = this.advWord(); if (!w || this.advSame(w, 'br')) return;
    const F = this.bracketOf(w); if (!F) { const L = this.lineDown(w); return this.advGo(w, 'br', L.x, L.dy || 0); }
    const sty = this.bracketSty(w); let n = F.n; this._brNew = null; if (!n) { if (F.a.y + F.dy + 2.2 * F.u > w.page.h) return toast('Não cabe outro colchete nesta folha', 1600); const b = elBBox(F.a.e); this.bracketChain(null, { page: w.page, l: { x: b.x + b.w / 2, y: b.y + b.h / 2 }, e: F.a.e, k: F.a.k, box: F.a.hand ? F.a : null, dy: F.dy, sty }); const e = this._brNew, k = e && bracketBottom(e); if (!k) return this.advGo(w, 'br', w.start, 2 * F.u); n = k; this.requestRender(); }
    this.penStyle(sty.c, sty.w); /* a caneta já vem pronta para escrever o item, mesmo com "a caneta acompanha" desligado */ this.advGo(w, 'br', n.x, n.y - F.cy, this._brNew);
  },
  /* v2.69.0 (pedido de 28/12/2026: "arrastar para a esquerda, e levar a linha de baixo para adicionar um novo atalho seguindo o padrão que estava usando"):
     o tópico a que a linha pertence (subindo pelos colchetes) diz o tipo, a coluna e quantas linhas pular. t = {kind (null = número à mão: só leva), x, x2, y} */
  /* sobe do colchete a até o tópico dele (atalho, hífen ou número à mão) */
  topicUp({ B, Q, ink, u }, a) {
    for (let g = 0; a && a.br && g < 60; g++) {
      const up = B.find((b) => b !== a && Math.abs(b.x - a.x) < 3 && Math.abs(b.y - a.top) < 0.35 * u && b.y < a.y - 4); if (up) { a = up; continue; }
      const over = (x, x2, y) => a.x > x - 0.5 * u && a.x < x2 + 0.5 * u && y < a.top + 0.3 * u && a.top - y < 2.2 * u, q = Q.filter((q) => over(q.x, q.x2, q.y)).sort((p, q) => q.y - p.y)[0]; if (q) { a = q; break; }
      const f = ink.map((o) => ({ e: o.e, x: o.b.x, x2: o.b.x + o.b.w, y: o.b.y + o.b.h / 2, b: o.b })).filter((o) => over(o.x, o.x2, o.y) && o.b.w < 1.3 * u).sort((p, q) => q.y - p.y || p.x - q.x)[0]; a = f ? { ...f, hand: !(f.b.w >= 3 && f.b.h <= Math.max(3 * (f.e.width || 1), 0.3 * f.b.w)) } : { x: a.x, x2: a.x, y: a.top, hand: 1 }; } return a;
  },
  topicOf(w) {
    const F = this.bracketOf(w, 1), { Q, ink, u } = F; let a = this.topicUp(F, F.a), t = null;
    if (!a) a = Q.filter((q) => q.y < F.cy && q.x < w.start + u).sort((p, q) => q.y - p.y)[0] || null; if (!a) return { F, t: null };
    if (a.qk === 'roman') for (let g = 0; g < 9; g++) { const l = Q.find((q) => q !== a && q.qk === 'roman' && Math.abs(q.y - a.y) < 0.6 * u && q.x < a.x && a.x - q.x2 < 4 * u); if (!l) break; a = l; }
    t = { e: a.e, hand: !!(a.hand && a.e), qn: (a.e && a.e.qn) || 0, kind: a.qk || (a.hand ? null : 'hyphen'), x: a.x, x2: a.x2, y: a.y, gap: 2 };
    /* quantas linhas ele costuma deixar entre a última escrita e um tópico destes: a do meio dos últimos 5 da folha (medido: em Contabilidade 2, em Constitucional 1 ou 2) */
    const I = ink.map((o) => ({ x: o.b.x, h: o.b.h, y: o.b.y + o.b.h / 2 })).filter((o) => o.h > 0.15 * u), gaps = [];
    for (const q of [t, ...Q.filter((q) => q.qk === t.kind && Math.abs(q.x - t.x) < 0.8 * u && q.y < t.y - 0.6 * u).sort((p, q) => q.y - p.y)]) { if (gaps.length > 4) break; let y = -Infinity; for (const o of I) if (o.x > q.x - 0.3 * u && o.x < q.x + 16 * u && o.y < q.y - 0.6 * u && o.y > y) y = o.y; const g = Math.round((q.y - y) / u); if (g >= 1 && g <= 3) gaps.push(g); }
    if (gaps.length) t.gap = gaps.sort((p, q) => p - q)[gaps.length >> 1]; return { F, t };
  },
  nextTopic() {
    const w = this.advWord(); if (!w || this.advSame(w, 'tp')) return; const { F, t } = this.topicOf(w), { Q, u, s, cy } = F; if (!t) { const L = this.lineDown(w); return this.advGo(w, 'tp', L.x, L.dy || 2 * u); }
    const dy = t.gap * u, y = cy + dy, ex = Q.find((q) => q.y > cy + 0.6 * u && q.y < y + 0.8 * u && Math.abs(q.x - t.x) < 0.7 * u); if (ex) return this.advGo(w, 'tp', ex.x, ex.y - cy); /* já há um tópico ali */
    if (y + 0.6 * u > w.page.h) return toast('Não cabe outro tópico nesta folha', 1600); if (!t.kind) return this.advGo(w, 'tp', t.x, dy); const n0 = new Set(w.page.elements), tpl = w.page.template || this.note.template, cols = tpl && tpl.type !== 'blank' && this.gridLines(tpl, w.page, 0), hw = (t.x2 - t.x) / 2; if (t.qn && this.SEQ[t.kind]) this.setSeqNext(t.kind, t.qn + 1); /* continua a contagem deste tópico, mesmo depois de desfazer */
    this.quickPlace(t.kind, { page: w.page, l: { x: t.x + (cols && cols.s > 0 ? Math.min(0.1 * u, hw) : hw), y: y - (s ? 0.08 * u : 0) } }); this.requestRender();
    this.advGo(w, 'tp', t.x, dy, w.page.elements.find((e) => !n0.has(e)));
  },
  /* v2.69.0 ("arrastar para cima, que só pula uma linha e adequa a tela para a futura escrita"): continua o mesmo item, uma linha abaixo, sem desenhar nada. De novo sem escrever = mais uma */
  nextLine() {
    const w = this.advWord(); if (!w) return; const F = this.bracketOf(w, 1), D = this.advSame(w, 'ln'); if (!D) return this.advGo(w, 'ln', F.a ? Math.min(F.a.x, w.start) : w.start, F.u);
    const c = this.cam, y0 = c.y; c.y += F.u; this.clampCam(); const y = c.y; c.y = y0; this._advDn = { ...D, y }; this.camTo(c.x, y);
  },
  /* leva a câmera até lá; a caneta ou o dedo na tela param no meio */
  camTo(x, y) {
    if (this.stopInertia) this.stopInertia(); const c = this.cam, x0 = c.x, y0 = c.y, z = c.z, n = this.note, tk = (this._camT = {}), t0 = performance.now(), far = Math.hypot(x - x0, y - y0) * z, D = Today.calm() ? 1 : clamp(200 + far * 0.16, 220, 460), soft = Math.abs(y - y0) * z > 3; /* v2.68: longe = mais tempo; mudou de linha = sai e chega devagar */
    const step = (t) => { if (this._camT !== tk || this.note !== n || this.action || this.gesture || c !== this.cam || c.z !== z) return; const k = clamp((t - t0) / D, 0, 1), q = soft ? (k < 0.35 ? (k / 0.35) ** 2 * 0.35 : 1 - (((1 - k) / 0.65) ** 3) * 0.65) : 1 - Math.pow(1 - k, 3); /* v2.66.1: a hora do quadro vem um pouco ANTES do t0; negativa, a folha andava para trás antes de avançar */
      c.x = x0 + (x - x0) * q; c.y = y0 + (y - y0) * q; this.clampCam(); this.requestRender(); if (k < 1) requestAnimationFrame(step); else { this.updateHud && this.updateHud(); this.viewDebounced && this.viewDebounced(); } }; requestAnimationFrame(step);
  },
});

/* v1.92: títulos no sumário — confere 2 s depois de mexer na nota (só se houver estilo de título) */
(() => { if (typeof Editor === 'undefined' || !Editor.markChanged) return; const m0 = Editor.markChanged; Editor.markChanged = function (...a) { const r = m0.apply(this, a); if (typeof Outline !== 'undefined' && Outline.titleLater) Outline.titleLater(); return r; }; })();
