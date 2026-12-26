'use strict';
/* ===== Interface do editor: barra de ferramentas, opções, seleção, painéis ===== */
/* (barra de ferramentas e painel ficam em toolbar.js) */

/* ===== Régua e transferidor (ficam "sobre o vidro", fixos na tela) ===== */
const Instruments = {
  ruler: { on: false, x: 0, y: 0, a: 0, len: 1000, h: 76 },
  prot: { on: false, cx: 0, cy: 0, a: 0, R: 170, meas: 60 },
  els: {},
  toggle(k) {
    const o = this[k]; o.on = !o.on;
    if (o.on) {
      const W = Editor.W, H = Editor.H;
      if (k === 'ruler') { o.len = Math.max(W, H) * 1.1; o.x = W / 2 - o.len / 2; o.y = H / 2 - o.h / 2; o.a = 0; }
      else { o.cx = W / 2; o.cy = H / 2 + o.R / 2; o.a = 0; }
    }
    this.sync(); UI.buildToolbar();
  },
  hideAll() { for (const k of Object.keys(this.els)) { this.els[k].remove(); delete this.els[k]; } },
  sync() {
    for (const k of ['ruler', 'prot']) {
      const o = this[k];
      if (!o.on) { if (this.els[k]) { this.els[k].remove(); delete this.els[k]; } continue; }
      if (!this.els[k]) this.els[k] = this.create(k);
      this.place(k);
    }
    this.redraw();
  },
  create(k) {
    const d = el('div', { class: k === 'ruler' ? 'ruler' : 'prot' }); const cv = el('canvas'); d.append(cv);
    d.append(el('span', { class: 'ang' }));
    if (k === 'prot') { const kn = el('div', { class: 'knob' }, '°'); d.append(kn); this.knobDrag(kn); }
    $('#overlay').append(d); this.dragger(d, k); return d;
  },
  place(k) {
    const d = this.els[k]; if (!d) return; const o = this[k];
    if (k === 'ruler') { d.style.width = o.len + 'px'; d.style.height = o.h + 'px'; d.style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.a}deg)`; }
    else { d.style.width = 2 * o.R + 'px'; d.style.height = o.R + 30 + 'px'; d.style.transformOrigin = `${o.R}px ${o.R}px`; d.style.transform = `translate(${o.cx - o.R}px,${o.cy - o.R}px) rotate(${o.a}deg)`; }
    const ang = d.querySelector('.ang'); const deg = ((-o.a % 360) + 360) % 360;
    if (k === 'ruler') { ang.textContent = Math.round(deg) + '°'; ang.style.left = o.len / 2 - 20 + 'px'; ang.style.top = o.h - 26 + 'px'; }
    else {
      ang.textContent = Math.round(o.meas) + '°'; ang.style.left = o.R - 22 + 'px'; ang.style.top = o.R - 46 + 'px';
      const kn = d.querySelector('.knob'), t = o.meas * Math.PI / 180;
      kn.style.left = o.R + (o.R + 14) * Math.cos(t) - 17 + 'px'; kn.style.top = o.R - (o.R + 14) * Math.sin(t) - 17 + 'px';
    }
  },
  redraw() {
    const dpr = Editor.dpr || 1, z = Editor.cam.z, mm = 3.7795 * z;
    if (this.els.ruler) {
      const o = this.ruler, cv = this.els.ruler.querySelector('canvas'); cv.width = o.len * dpr; cv.height = o.h * dpr;
      const c = cv.getContext('2d'); c.scale(dpr, dpr); c.strokeStyle = '#334155'; c.fillStyle = '#334155'; c.lineWidth = 1; c.font = '11px system-ui'; c.textAlign = 'center';
      const step = mm < 3 ? 10 : 1; c.beginPath();
      for (let i = 0, x = 0; x <= o.len; i += step, x = i * mm) {
        const L = i % 10 === 0 ? 18 : i % 5 === 0 ? 12 : 7; c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, L);
        if (i % 10 === 0 && (mm * 10 > 22 || i % 50 === 0)) c.fillText(String(i / 10), x, 31);
      }
      c.stroke(); c.globalAlpha = 0.5; c.beginPath(); c.moveTo(0, o.h - 0.5); c.lineTo(o.len, o.h - 0.5); c.stroke();
      c.globalAlpha = 1; c.textAlign = 'left'; c.fillText('cm', 6, o.h - 10);
    }
    if (this.els.prot) {
      const o = this.prot, R = o.R, cv = this.els.prot.querySelector('canvas'); cv.width = 2 * R * dpr; cv.height = (R + 30) * dpr;
      cv.style.width = 2 * R + 'px'; cv.style.height = R + 30 + 'px';
      const c = cv.getContext('2d'); c.scale(dpr, dpr);
      c.fillStyle = 'rgba(240,244,250,.8)'; c.strokeStyle = 'rgba(60,80,110,.6)'; c.beginPath(); c.moveTo(0, R); c.arc(R, R, R, Math.PI, 0); c.lineTo(2 * R, R + 22); c.lineTo(0, R + 22); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = '#334155'; c.fillStyle = '#334155'; c.font = '10px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.beginPath();
      for (let g = 0; g <= 180; g++) {
        const t = g * Math.PI / 180, L = g % 10 === 0 ? 16 : g % 5 === 0 ? 10 : 5;
        const x1 = R + R * Math.cos(t), y1 = R - R * Math.sin(t), x2 = R + (R - L) * Math.cos(t), y2 = R - (R - L) * Math.sin(t);
        c.moveTo(x1, y1); c.lineTo(x2, y2);
        if (g % 10 === 0) c.fillText(String(g), R + (R - 26) * Math.cos(t), R - (R - 26) * Math.sin(t));
      }
      c.stroke(); c.beginPath(); c.moveTo(R - 8, R); c.lineTo(R + 8, R); c.moveTo(R, R - 8); c.lineTo(R, R + 8); c.stroke();
      const t = o.meas * Math.PI / 180; c.strokeStyle = UI_ACC; c.lineWidth = 1.5; c.beginPath(); c.moveTo(R, R); c.lineTo(R + R * Math.cos(t), R - R * Math.sin(t)); c.stroke();
      c.beginPath(); c.arc(R, R, 30, 0, -t, true); c.stroke();
    }
  },
  dragger(d, k) {
    const P = new Map(); let base = null;
    const start = () => {
      const o = this[k], pts = [...P.values()];
      base = { o: { ...o }, n: pts.length };
      if (pts.length >= 2) { base.mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 }; base.ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x); }
      else base.p = { ...pts[0] };
    };
    const loc = (e) => { const r = Editor.stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    d.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'pen') return; // a caneta desenha encostada na régua
      e.stopPropagation(); d.setPointerCapture(e.pointerId); P.set(e.pointerId, loc(e)); start();
    });
    d.addEventListener('pointermove', (e) => {
      if (!P.has(e.pointerId)) return; e.stopPropagation(); P.set(e.pointerId, loc(e));
      const pts = [...P.values()], o = this[k]; if (pts.length !== base.n) start();
      if (pts.length >= 2) {
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        let a = base.o.a + (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) - base.ang) * 180 / Math.PI;
        const sn = Math.round(a / 15) * 15; if (Math.abs(a - sn) < 1.5) a = sn;
        const rot = (a - base.o.a) * Math.PI / 180;
        // gira em torno do ponto médio inicial e acompanha o deslocamento
        const piv = k === 'ruler' ? { x: base.o.x, y: base.o.y } : { x: base.o.cx, y: base.o.cy };
        const vx = piv.x - base.mid.x, vy = piv.y - base.mid.y;
        const nx = mid.x + vx * Math.cos(rot) - vy * Math.sin(rot), ny = mid.y + vx * Math.sin(rot) + vy * Math.cos(rot);
        o.a = a; if (k === 'ruler') { o.x = nx; o.y = ny; } else { o.cx = nx; o.cy = ny; }
      } else {
        const p = pts[0], dx = p.x - base.p.x, dy = p.y - base.p.y;
        if (k === 'ruler') { o.x = base.o.x + dx; o.y = base.o.y + dy; } else { o.cx = base.o.cx + dx; o.cy = base.o.cy + dy; }
      }
      this.place(k);
    });
    const end = (e) => { if (P.delete(e.pointerId)) { e.stopPropagation(); if (P.size) start(); } };
    d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
  },
  knobDrag(kn) {
    const loc = (e) => { const r = Editor.stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    let on = false;
    kn.addEventListener('pointerdown', (e) => { e.stopPropagation(); kn.setPointerCapture(e.pointerId); on = true; });
    kn.addEventListener('pointermove', (e) => {
      if (!on) return; e.stopPropagation(); const o = this.prot, p = loc(e), a = o.a * Math.PI / 180;
      const dx = p.x - o.cx, dy = p.y - o.cy; const lx = dx * Math.cos(-a) - dy * Math.sin(-a), ly = dx * Math.sin(-a) + dy * Math.cos(-a);
      o.meas = clamp(Math.atan2(-ly, lx) * 180 / Math.PI, 0, 180); this.place('prot'); this.redraw();
    });
    kn.addEventListener('pointerup', (e) => { on = false; e.stopPropagation(); });
  },
  snapFor(p) {
    const r = this.ruler;
    if (r.on) {
      const a = r.a * Math.PI / 180, d = { x: Math.cos(a), y: Math.sin(a) }, n = { x: -Math.sin(a), y: Math.cos(a) };
      const vx = p.x - r.x, vy = p.y - r.y, lx = vx * d.x + vy * d.y, ly = vx * n.x + vy * n.y;
      if (lx > -20 && lx < r.len + 20) {
        if (ly > -30 && ly < r.h / 2) return { type: 'line', ox: r.x, oy: r.y, dx: d.x, dy: d.y };
        if (ly >= r.h / 2 && ly < r.h + 30) return { type: 'line', ox: r.x + n.x * r.h, oy: r.y + n.y * r.h, dx: d.x, dy: d.y };
      }
    }
    const o = this.prot;
    if (o.on) {
      const a = o.a * Math.PI / 180, dx = p.x - o.cx, dy = p.y - o.cy;
      const lx = dx * Math.cos(-a) - dy * Math.sin(-a), ly = dx * Math.sin(-a) + dy * Math.cos(-a), dist = Math.hypot(lx, ly);
      if (ly < 10 && Math.abs(dist - o.R) < 24) return { type: 'arc', cx: o.cx, cy: o.cy, R: o.R };
      if (Math.abs(ly) < 18 && Math.abs(lx) < o.R) return { type: 'line', ox: o.cx, oy: o.cy, dx: Math.cos(a), dy: Math.sin(a) };
    }
    return null;
  },
  project(s, p) {
    if (s.type === 'line') { const t = (p.x - s.ox) * s.dx + (p.y - s.oy) * s.dy; return { x: s.ox + t * s.dx, y: s.oy + t * s.dy }; }
    const dx = p.x - s.cx, dy = p.y - s.cy, L = Math.hypot(dx, dy) || 1; return { x: s.cx + (dx / L) * s.R, y: s.cy + (dy / L) * s.R };
  },
};

/* ===== Editor de modelos de página ===== */
const TPL_TYPES = [['blank', 'Em branco'], ['lines', 'Linhas'], ['grid', 'Grade'], ['dots', 'Pontos']];
function templateEditor(tplIn, size = { w: 1000, h: 4000 * NW_SCALE }) {
  const tpl = { ...DEFAULT_TEMPLATE, ...clone(tplIn) };
  const root = el('div', {});
  // modelos prontos (o primeiro é o padrão das notas novas)
  const nwRow = el('div', { class: 'nw-row' });
  const syncPick = () => $$('button', pick).forEach((b, i) => b.classList.toggle('on', TPL_TYPES[i][0] === tpl.type));
  for (const [k, n] of [['grid', 'Grade padrão'], ['grid7', 'Grade menor'], ['lines', 'Linhas'], ['dots', 'Pontos'], ['blank', 'Em branco']]) {
    nwRow.append(el('button', { type: 'button', class: 'btn', onclick: () => {
      const paper = tpl.paper; Object.assign(tpl, clone(NOTEWISE_TEMPLATES[k])); tpl.paper = paper || '#ffffff';
      if (isDarkPaper(tpl.paper)) tpl.color = '#3a3a3a';
      syncPick(); buildFields(); redraw();
    } }, n));
  }
  // papéis
  const papers = el('div', { class: 'nw-papers' });
  const paintPapers = () => $$('.swatch', papers).forEach((sw) => sw.classList.toggle('sel', sw.dataset.c.toLowerCase() === (tpl.paper || '').toLowerCase()));
  for (const [c, n] of NOTEWISE_PAPERS) {
    const sw = el('div', { class: 'swatch', title: n, style: { background: c }, onclick: () => {
      const wasDark = isDarkPaper(tpl.paper); tpl.paper = c;
      if (isDarkPaper(c) && !wasDark) tpl.color = '#3a3a3a'; else if (!isDarkPaper(c) && wasDark) tpl.color = tpl.nw ? NW_BASE.color : DEFAULT_TEMPLATE.color;
      paintPapers(); buildFields(); redraw();
    } }); sw.dataset.c = c; papers.append(sw);
  }
  // importar de PDF: nota vazia exportada do Notewise (ou qualquer PDF com pauta/grade/pontos)
  const impInfo = el('div', { class: 'lbl-sm', style: { marginTop: '6px' } });
  const imp = el('button', { type: 'button', class: 'btn', onclick: async () => {
    const f = await pickPdf(false, 'application/pdf,.pdf'); if (!f) return;
    imp.disabled = true; impInfo.textContent = 'Lendo o modelo do PDF…';
    try {
      const det = await detectTemplateFromPdf(f);
      for (const k of Object.keys(tpl)) delete tpl[k]; Object.assign(tpl, det);
      impInfo.textContent = '✓ ' + describeCustomTemplate(det) + (Math.abs(det.bh / det.bw - size.h / size.w) > 0.02 ? ' · atenção: a proporção do PDF é diferente desta página' : '');
      syncPick(); paintPapers(); buildFields(); redraw();
    } catch (e) { console.error(e); impInfo.textContent = 'Não consegui ler o PDF: ' + e.message; }
    imp.disabled = false;
  } }, 'Importar de um PDF…');
  root.append(el('div', { class: 'field' }, el('label', {}, 'Modelos prontos'), nwRow),
    el('div', { class: 'field' }, el('label', {}, 'Copiar o modelo de um PDF: exporte uma nota vazia, só com o fundo, e escolha o arquivo aqui'), el('div', {}, imp), impInfo),
    el('div', { class: 'field' }, el('label', {}, 'Cor do papel'), papers));
  setTimeout(paintPapers, 0);
  const pick = el('div', { class: 'tpl-pick' });
  const prev = el('canvas', { class: 'tpl-prev' });
  const fields = el('div', {});
  const redraw = () => { drawTemplatePreview(prev, tpl, size.w, size.h); $$('canvas', pick).forEach((c, i) => drawTemplatePreview(c, { ...tpl, type: TPL_TYPES[i][0], margin: false }, 300, 400)); };
  TPL_TYPES.forEach(([v, n]) => {
    const b = el('button', { type: 'button', class: tpl.type === v ? 'on' : '', onclick: () => { tpl.type = v; $$('button', pick).forEach((x) => x.classList.remove('on')); b.classList.add('on'); buildFields(); redraw(); } }, el('canvas'), n);
    pick.append(b);
  });
  const num = (label, key, min, max, step, unit) => {
    const show = (v) => Math.round(v * 100) / 100;
    const r = el('input', { type: 'range', min, max, step, value: tpl[key] });
    const n = el('input', { type: 'number', min, max, step: 'any', value: show(tpl[key]), style: { width: '80px' } });
    const set = (v) => { v = clamp(+v || min, min, max); tpl[key] = v; r.value = v; n.value = show(v); redraw(); };
    r.addEventListener('input', () => set(r.value)); n.addEventListener('change', () => set(n.value));
    return el('div', { class: 'field' }, el('label', {}, `${label} (${unit})`), el('div', { class: 'grp', style: { display: 'flex', gap: '8px', alignItems: 'center' } }, r, n));
  };
  /* v0.28: cor do modelo pelo seletor do app (grupo atual, paleta e cor personalizada) em vez do seletor do sistema */
  const color = (label, key) => { const b = el('button', { type: 'button', class: 'tpl-color', style: { background: tpl[key] }, title: label }); b.addEventListener('click', () => colorPop(b, tpl[key], (c) => { tpl[key] = c; b.style.background = c; redraw(); })); return el('div', { class: 'field' }, el('label', {}, label), b); };
  function buildFields() {
    fields.innerHTML = '';
    if (tpl.type === 'custom') { // modelo importado: posições fixas; dá para mudar papel e intensidade
      fields.append(el('p', { class: 'lbl-sm', style: { margin: '0 0 10px' } }, describeCustomTemplate(tpl) + '. As linhas ficam exatamente onde estavam no PDF.'));
      fields.append(el('div', { class: 'row' }, num('Intensidade', 'opacity', 0.1, 1, 0.05, '0–1'), color('Cor do papel', 'paper')));
    } else if (tpl.type !== 'blank') {
      fields.append(el('div', { class: 'row' }, num(tpl.type === 'dots' ? 'Distância entre pontos' : 'Espaçamento / densidade', 'spacing', 6, 120, 1, 'px'), num(tpl.type === 'dots' ? 'Tamanho do ponto' : 'Espessura da linha', 'thickness', 0.25, 6, 0.25, 'px')));
      fields.append(el('div', { class: 'row' }, num('Intensidade', 'opacity', 0.1, 1, 0.05, '0–1'), color('Cor da linha', 'color'), color('Cor do papel', 'paper')));
      const ce = el('input', { type: 'checkbox' }); ce.checked = !!tpl.center; ce.addEventListener('change', () => { tpl.center = ce.checked; redraw(); });
      fields.append(el('label', { class: 'chk', style: { margin: '0 0 12px' } }, ce, 'Centralizar na folha'));
      if (tpl.type === 'lines') {
        const m = el('input', { type: 'checkbox' }); m.checked = !!tpl.margin; m.addEventListener('change', () => { tpl.margin = m.checked; redraw(); });
        fields.append(el('div', { class: 'row' }, num('Margem superior', 'top', 0, 300, 2, 'px'), el('div', { class: 'field' }, el('label', {}, 'Margem lateral'), el('label', { class: 'chk' }, m, 'Mostrar linha vermelha')), color('Cor da margem', 'marginColor')));
      }
    } else fields.append(color('Cor do papel', 'paper'));
    // modelos salvos
    const mine = Store.settings.myTemplates;
    const sel = el('select', {}, el('option', { value: '' }, mine.length ? 'Carregar modelo salvo…' : 'Nenhum modelo salvo'), ...mine.map((m, i) => el('option', { value: i }, m.name)));
    sel.addEventListener('change', () => { if (sel.value === '') return; Object.assign(tpl, clone(mine[+sel.value].tpl)); $$('button', pick).forEach((b, i) => b.classList.toggle('on', TPL_TYPES[i][0] === tpl.type)); buildFields(); redraw(); });
    const save = el('button', { type: 'button', class: 'btn', onclick: async () => { const n = await askText('Salvar modelo', '', 'Nome do modelo'); if (n) { mine.push({ name: n, tpl: clone(tpl) }); Store.saveSettings();  buildFields(); } } }, 'Salvar como meu modelo');
    const del = mine.length ? el('button', { type: 'button', class: 'btn ghost', onclick: () => { if (sel.value === '') return toast('Escolha um modelo na lista'); mine.splice(+sel.value, 1); Store.saveSettings(); buildFields(); } }, 'Excluir') : null;
    fields.append(el('div', { class: 'field' }, el('label', {}, 'Meus modelos'), el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, sel, save, del)));
  }
  buildFields();
  root.append(el('div', { class: 'field' }, el('label', {}, 'Modelo'), pick), el('div', { class: 'tpl-layout' }, fields, el('div', {}, el('div', { class: 'lbl-sm', style: { marginBottom: '6px' } }, 'Prévia'), prev)));
  setTimeout(redraw, 30);
  return { el: root, get: () => clone(tpl), setSize: (w, h) => { size = { w, h }; redraw(); }, refresh: () => { syncPick(); paintPapers(); buildFields(); redraw(); } };
}

/* ===== Nova nota ===== */
/* v1.50: escolher PDF — no app nativo com o Drive ligado abre a lista dos PDFs do Drive (sempre atualizada; o seletor do
   Android mostra a lista que o app do Drive guardou da última vez que foi aberto) com busca e "Arquivos do aparelho…".
   Devolve como o pickFile: File (ou null) / lista de File. */
async function pickPdf(multiple = false, accept = 'application/pdf') {
  const dev = () => pickFile(accept, multiple);
  if (!(typeof Drive !== 'undefined' && Drive.canPick() && Drive.cfg.enabled)) return dev();
  const sel = new Map(), list = el('div', { class: 'dp-list' }, el('p', { class: 'tm-hint' }, 'Carregando os PDFs do Drive…'));
  const inp = el('input', { type: 'search', class: 'tp-input dp-q', placeholder: 'Buscar no Drive' });
  const kb = (n) => n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const when = (t) => { const d = new Date(t), h = new Date(); const same = d.toDateString() === h.toDateString(); return same ? 'hoje ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: d.getFullYear() === h.getFullYear() ? undefined : '2-digit' }); };
  let done = null, tok = 0, okBtn = null;
  const paintOk = () => { if (okBtn) { okBtn.textContent = sel.size ? `Importar (${sel.size})` : 'Importar'; okBtn.disabled = !sel.size; } };
  const take = async (fs) => {
    const out = []; toast(fs.length > 1 ? `Baixando ${fs.length} PDFs do Drive…` : 'Baixando do Drive…', 60000);
    try { for (const f of fs) out.push(await Drive.fetchPdf(f)); toast(''); } catch (e) { toast('Não deu para baixar: ' + e.message, 5000); return null; }
    return multiple ? out : out[0];
  };
  const load = async () => {
    const my = ++tok; let fs;
    try { fs = await Drive.listPdfs(inp.value.trim()); } catch (e) { if (my !== tok) return; list.replaceChildren(el('p', { class: 'tm-hint' }, 'Não deu para ler o Drive (' + e.message + '). Use "Arquivos do aparelho".')); return; }
    if (my !== tok) return;
    list.replaceChildren(...(fs.length ? fs.map((f) => {
      const row = el('button', { class: 'dp-it' + (sel.has(f.id) ? ' on' : '') }, el('span', { class: 'dp-ic' }, 'PDF'), el('span', { class: 'dp-nm' }, f.name), el('small', {}, when(f.modifiedTime || f.createdTime) + (f.size ? ' · ' + kb(+f.size) : '')));
      row.onclick = async () => { if (!multiple) { done && done([f]); return; } if (sel.has(f.id)) sel.delete(f.id); else sel.set(f.id, f); row.classList.toggle('on', sel.has(f.id)); paintOk(); };
      return row;
    }) : [el('p', { class: 'tm-hint' }, inp.value.trim() ? 'Nenhum PDF com esse nome.' : 'Nenhum PDF no Drive.')]));
  };
  inp.addEventListener('input', debounce(load, 350));
  const body = el('div', { class: 'dp-body' }, inp, list);
  const picked = new Promise((r) => { done = r; });
  const btns = [{ label: 'Arquivos do aparelho…', value: 'dev' }, { label: 'Cancelar', value: null }];
  if (multiple) btns.push({ label: 'Importar', cls: 'primary', value: 'sel' });
  const modal = openModal({ title: 'Escolher PDF do Drive', body, buttons: btns, wide: true });
  if (multiple) setTimeout(() => { okBtn = body.closest('.modal').querySelector('.btn.primary'); paintOk(); }, 0);
  load();
  const r = await Promise.race([modal, picked.then((fs) => ({ fs }))]);
  if (r && r.fs) { const back = body.closest('.modal-back'); back && back.remove(); return take(r.fs); }
  if (r === 'dev') return dev();
  if (r === 'sel' && sel.size) return take([...sel.values()]);
  return multiple ? [] : null;
}
async function newNoteDialog(folderId) {
  const S = Store.settings;
  const title = el('input', { type: 'text', value: '', placeholder: defaultNoteTitle() });
  let layout = S.layout || 'pages';
  const [w0, h0] = Sheet.def(), te = templateEditor(S.template, { w: Sheet.px(w0), h: Sheet.px(h0) }), pk = Sheet.picker(w0, h0, (a, b) => te.setSize(Sheet.px(a), Sheet.px(b))), sizeRow = Sheet.field(pk); /* v2.59.0 */
  const lay = UI.seg([['pages', 'Páginas'], ['infinite', 'Tela infinita']], layout, (v) => { layout = v; sizeRow.style.display = v === 'pages' ? '' : 'none'; });
  sizeRow.style.display = layout === 'pages' ? '' : 'none';
  const def = el('input', { type: 'checkbox' });
  const body = el('div', {},
    el('div', { class: 'field' }, el('label', {}, 'Título'), title),
    el('div', { class: 'field' }, el('label', {}, 'Formato'), lay),
    sizeRow, te.el,
    el('label', { class: 'chk' }, def, 'Usar estas opções como padrão para novas notas'));
  const ok = await openModal({ title: 'Nova nota', body, wide: true, buttons: [{ label: 'Cancelar', value: false }, { label: 'Criar nota', cls: 'primary', value: true }] });
  if (!ok) return null;
  const tpl = te.get(), [W, H] = pk.get(), w = Sheet.px(W), h = Sheet.px(H);
  if (def.checked) { S.template = tpl; S.layout = layout; S.sheet = [W, H]; Store.saveSettings(); }
  const note = newNote({ title: title.value.trim() || defaultNoteTitle(), folderId, mode: layout, w, h, template: tpl });
  await Store.putNote(note);
  return note;
}

/* ===== Modelo de página ===== */
async function templateModal(pageIdx = null) {
  const n = Editor.note, cur = pageIdx ?? Editor.currentPageIndex(), curPage = n.pages[cur];
  const te = templateEditor(curPage.template || n.template, { w: curPage.w, h: curPage.h }), T0 = JSON.stringify(te.get());
  /* v2.59.0: o tamanho da folha fica junto do modelo */
  let eq = false, def = false, touched = false, join = false; const jn = Sheet.can(n) && n.pages.filter((p) => !p.pdf).length > 1 && pageIdx == null ? Sheet.swRow(...Sheet.JOIN, false, (v) => (join = v)) : null; /* v2.61 */ const ref = Sheet.can(n) ? (curPage.pdf ? Sheet.first(n) : curPage) : null, D0 = ref ? Sheet.dim(ref.w, ref.h) : null, pk = ref ? Sheet.picker(...D0, (a, b) => { if (!touched && jn) { join = true; jn.set(true); } touched = true; if (!curPage.pdf) te.setSize(Sheet.px(a), Sheet.px(b)); }) : null, k = ref ? Sheet.scaleOf(n, ref) : 1;
  const eqRow = k !== 1 ? Sheet.eqRow(`Esta nota veio de uma folha de outra largura: a letra está ${Math.round(Math.abs(1 / k - 1) * 100)}% ${k < 1 ? 'maior' : 'menor'} que nas outras, no mesmo zoom`, false, (v) => (eq = v)) : null, dc = el('input', { type: 'checkbox' }); dc.addEventListener('change', () => (def = dc.checked));
  let scope = pageIdx != null ? 'cur' : 'all';
  const opts = [['all', 'Todas as páginas'], ['cur', `Só a página ${cur + 1}`]];
  const body = el('div', {}, pk ? Sheet.field(pk) : null, jn, eqRow, n.rf ? el('button', { type: 'button', class: 'sz-back td-p', onclick: (ev) => { ev.target.closest('.modal').querySelector('.mf .btn').click(); Reflow.many([n.id], 0, 0, { undo: true }); } }, iconEl('undo'), 'Voltar às folhas de antes') : null, te.el, n.mode === 'pages' ? el('div', { class: 'field' }, el('label', {}, 'Aplicar em'), UI.seg(opts, scope, (v) => { scope = v; if (jn) jn.classList.toggle('hidden', v !== 'all'); })) : null, pk ? el('label', { class: 'chk' }, dc, 'Usar este tamanho nas notas novas') : null);
  const ok = await openModal({ title: 'Folha e modelo', body, wide: true, buttons: [{ label: 'Cancelar', value: false }, { label: 'Aplicar', cls: 'primary', value: true }] });
  if (!ok) return;
  const t = te.get(), u0 = Editor.undoStack.length;
  if (pk) { const [W, H] = pk.get(); if (def) { Store.settings.sheet = [W, H]; Store.saveSettings(); } if (join && scope === 'all') { if (JSON.stringify(t) !== T0) Editor.recTemplate(() => { n.template = t; n.pages.forEach((p) => { if (!p.pdf) p.template = null; }); }); return Reflow.many([n.id], W, H, { eq }); } if (eq || touched) Sheet.live(W, H, { eq, ids: scope === 'all' ? null : new Set([curPage.id]) }); }
  if (JSON.stringify(t) === T0) return; /* só o tamanho mudou: as páginas com modelo próprio continuam com o delas */
  Editor.recTemplate(() => { if (scope === 'all' || n.mode === 'infinite') { n.template = t; n.pages.forEach((p) => { if (!p.pdf) p.template = null; }); } else curPage.template = t; });
  if (Editor.undoStack.length > u0 + 1) { const b = Editor.undoStack.pop(); Editor.undoStack[Editor.undoStack.length - 1].changes.push(...b.changes); } /* tamanho + modelo = um desfazer só */
}

/* ===== Caixa de páginas (estilo Notewise) ===== */
const PageThumbs = new Map();
function pageSig(p, n) { const L = p.elements.length; return [L, p.w, p.h, L ? p.elements[L - 1].id : '', JSON.stringify(p.template || n.template), p.pdf ? p.pdf.index : ''].join('|'); }
async function pageThumb(n, p) {
  const sig = pageSig(p, n), c = PageThumbs.get(p.id); if (c && c.sig === sig) return c.url;
  const cv = await renderPageCanvas(n, p, 1, { maxW: 180 }); const url = cv.toDataURL('image/jpeg', 0.7);
  PageThumbs.set(p.id, { sig, url }); return url;
}
const PageManager = {
  root: null, filter: 'all', selecting: false, selected: new Set(),
  open() {
    const n = Editor.note; if (n.mode === 'infinite') return templateModal();
    Editor.commitText(); this.selecting = false; this.selected.clear();
    this.root = el('div', { class: 'pm-back', onpointerdown: (e) => { if (e.target === this.root) this.close(); } });
    $('#modalRoot').append(this.root); this.render();
  },
  close() { this._tok = null; if (this.root) this.root.remove(); this.root = null; Editor.afterPagesChanged(); },
  render() {
    const n = Editor.note, cur = Editor.currentPageIndex(); const box = el('div', { class: 'pm' });
    const B = (ic, title, fn, cls = '') => { const b = el('button', { class: 'cbtn ' + cls, title, onclick: fn }); b.innerHTML = icon(ic); return b; };
    const filt = el('select', { class: 'pm-filter' }, el('option', { value: 'all' }, 'Todas as páginas'), el('option', { value: 'bm' }, 'Marcadores'));
    filt.value = this.filter; filt.onchange = () => { this.filter = filt.value; this.render(); };
    const head = el('div', { class: 'pm-head' }, iconEl('pages'), filt, el('span', { class: 'sp' }),
      B('grid', 'Modelo de página', () => { this.close(); templateModal(); }),
      B('file', 'Inserir PDF no fim', () => this.insertPdf()), B('imgPage', 'Inserir imagem como página no fim', async () => { if (await ImgPage.insert()) this.render(); }),
      B('plus', 'Nova página no fim', () => { const L = n.pages[n.pages.length - 1]; Editor.recPages(() => n.pages.push(newPage(L.pdf ? 794 : L.w, L.pdf ? 1123 : L.h))); this.render(); }),
      B('checkSq', this.selecting ? 'Sair da seleção' : 'Selecionar páginas', () => { this.selecting = !this.selecting; this.selected.clear(); this.render(); }, this.selecting ? 'soft-on' : ''),
      B('x', 'Fechar', () => this.close()));
    box.append(head);
    if (this.selecting) {
      const nsel = this.selected.size;
      const A = (label, fn, danger) => el('button', { class: 'btn' + (danger ? ' danger' : ''), disabled: !nsel && label !== 'Selecionar todas', onclick: fn }, label);
      box.append(el('div', { class: 'pm-actions' }, el('b', {}, nsel ? `${nsel} selecionada(s)` : 'Toque nas páginas para selecionar'), el('span', { class: 'sp' }),
        A('Selecionar todas', () => { n.pages.forEach((p) => this.selected.add(p.id)); this.render(); }),
        A('Marcar', () => { const all = n.pages.filter((p) => this.selected.has(p.id)); const v = !all.every((p) => p.bookmark); all.forEach((p) => (p.bookmark = v)); Editor.markChanged(); this.render(); }),
        A('Duplicar', () => { const ids = [...this.selected]; Editor.recPages(() => { for (const id of ids) { const i = n.pages.findIndex((p) => p.id === id); const c = clone(n.pages[i]); c.id = uid(); c.elements.forEach((e) => (e.id = uid())); n.pages.splice(i + 1, 0, c); } }); this.selected.clear(); this.render(); }),
        holdAct(A('Excluir', null, true), async () => { /* v2.27: segurar para excluir */
          if (this.selected.size >= n.pages.length) return toast('A nota precisa de pelo menos uma página');
          const k = this.selected.size; Editor.sel = null; Editor.recPages(() => { n.pages = n.pages.filter((p) => !this.selected.has(p.id)); }); this.selected.clear(); this.render(); toast(`${k} página(s) excluída(s) · Desfazer traz de volta`, 2200);
        })));
    }
    const grid = el('div', { class: 'pm-grid' });
    /* v0.56.1: miniaturas sob demanda — antes pedia a de TODAS as páginas de uma vez (PDF grande travava) e refazia tudo a cada toque.
       Agora: as que já estão no cache aparecem na hora; as outras só quando chegam perto da tela (IntersectionObserver), uma por vez,
       e um render() novo cancela a fila do anterior (_tok). A rolagem é mantida entre renders. */
    const oldGrid = this.root.querySelector('.pm-grid'), keepTop = oldGrid ? oldGrid.scrollTop : null, tok = (this._tok = {}), queue = []; let busy = false;
    const pump = async () => { if (busy) return; busy = true;
      while (queue.length && this._tok === tok) { const [pp, im] = queue.shift(); try { const u = await pageThumb(n, pp); if (this._tok === tok) im.src = u; } catch (_) {} await new Promise((r) => setTimeout(r, 0)); }
      busy = false; };
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => { for (const en of es) if (en.isIntersecting) { io.unobserve(en.target); queue.unshift(en.target._q); } pump(); }, { root: grid, rootMargin: '400px 0px' }) : null;
    n.pages.forEach((p, i) => {
      if (this.filter === 'bm' && !p.bookmark) return;
      const img = el('img', { alt: '' });
      const bm = el('button', { class: 'pm-bm' + (p.bookmark ? ' on' : ''), title: p.bookmark ? 'Remover marcador' : 'Marcar página', onclick: (e) => { e.stopPropagation(); p.bookmark = !p.bookmark; Editor.markChanged(); this.render(); } }); bm.innerHTML = icon('bookmark');
      const thumb = el('div', { class: 'pm-thumb' + (i === cur ? ' cur' : '') + (this.selected.has(p.id) ? ' sel' : ''), style: { aspectRatio: `${p.w}/${p.h}` } }, img, bm);
      if (this.selecting) thumb.append(el('span', { class: 'pm-check' }, this.selected.has(p.id) ? '✓' : ''));
      const mb = el('button', { class: 'pm-num', onclick: (e) => { e.stopPropagation(); this.pageMenu(mb, i); } }, String(i + 1), iconEl('down'));
      const card = el('div', { class: 'pm-card' }, thumb, mb); card.dataset.id = p.id;
      this.dragify(card, () => {
        if (this.selecting) { this.selected.has(p.id) ? this.selected.delete(p.id) : this.selected.add(p.id); this.render(); }
        else { const idx = n.pages.indexOf(p); this.close(); Editor.goToPage(idx); }
      });
      grid.append(card);
      const c = PageThumbs.get(p.id); if (c && c.sig === pageSig(p, n)) img.src = c.url; /* já pronta (cache) */
      else if (io) { card._q = [p, img]; io.observe(card); } else { queue.push([p, img]); }
    });
    if (!io) pump();
    if (!grid.childElementCount) grid.append(el('p', { style: { color: 'var(--chmuted)' } }, 'Nenhuma página marcada. Toque no marcador de uma página para encontrá-la aqui depois.'));
    box.append(grid, el('div', { class: 'pm-hint' }, 'Toque para abrir · segure e arraste para mudar a ordem · ▾ para mais opções'));
    this.root.innerHTML = ''; this.root.append(box);
    if (keepTop != null) grid.scrollTop = keepTop; else { const cc = grid.children[cur]; if (cc && this.filter === 'all') cc.scrollIntoView({ block: 'center' }); } /* 1ª vez: abre na página atual */
  },
  dragify(card, tap) { // segurar e arrastar para reordenar
    let t = null, drag = false, sx = 0, sy = 0, id = null;
    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.pm-num,.pm-bm')) return;
      sx = e.clientX; sy = e.clientY; id = e.pointerId; drag = false; card.setPointerCapture(id);
      t = setTimeout(() => { if (this.filter === 'all') { drag = true; card.classList.add('drag'); if (navigator.vibrate) navigator.vibrate(10); } }, 380);
    });
    card.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      if (!drag) { if (Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(t); t = null; } return; }
      card.style.visibility = 'hidden'; const over = document.elementFromPoint(e.clientX, e.clientY); card.style.visibility = '';
      const target = over && over.closest('.pm-card'); if (!target || target === card) return;
      const r = target.getBoundingClientRect(); if (e.clientX < r.left + r.width / 2) target.before(card); else target.after(card); try { card.setPointerCapture(e.pointerId); } catch (_) {} /* mover o nó no DOM solta a captura: sem isso o soltar não chegava */
    });
    const end = (e) => {
      if (e.pointerId !== id) return; clearTimeout(t); id = null;
      if (drag) {
        card.classList.remove('drag'); drag = false; const n = Editor.note;
        const order = $$('.pm-card', card.parentNode).map((c) => n.pages.find((p) => p.id === c.dataset.id)).filter(Boolean);
        if (order.length === n.pages.length) Editor.recPages(() => { n.pages = order; });
        this.render();
      } else if (t !== null || Math.hypot(e.clientX - sx, e.clientY - sy) < 10) tap();
      t = null;
    };
    card.addEventListener('pointerup', end); card.addEventListener('pointercancel', (e) => { clearTimeout(t); id = null; drag = false; card.classList.remove('drag'); });
    /* v0.30.4: a folha agora rola começando em cima das páginas (touch-action pan-y no .pm-card); depois de segurar 380 ms o arrasto
       reordena e o touchmove barra a rolagem nativa */
    card.addEventListener('touchmove', (e) => { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
  },
  pageMenu(anchor, i) {
    const n = Editor.note, p = n.pages[i];
    const blank = () => newPage(p.pdf ? 794 : p.w, p.pdf ? 1123 : p.h, p.pdf ? null : p.template ? clone(p.template) : null);
    menu(anchor, [
      { label: 'Abrir página', icon: 'eye', run: () => { this.close(); Editor.goToPage(i); } },
      { label: 'Nova página antes', icon: 'up', run: () => { Editor.recPages(() => n.pages.splice(i, 0, blank())); this.render(); } },
      { label: 'Nova página depois', icon: 'down', run: () => { Editor.recPages(() => n.pages.splice(i + 1, 0, blank())); this.render(); } },
      { label: 'Duplicar', icon: 'copy', run: () => { const c = clone(p); c.id = uid(); c.elements.forEach((e) => (e.id = uid())); Editor.recPages(() => n.pages.splice(i + 1, 0, c)); this.render(); } },
      { label: 'Mover para o início', icon: 'up', run: () => { Editor.recPages(() => { n.pages.splice(i, 1); n.pages.unshift(p); }); this.render(); } },
      { label: 'Mover para o fim', icon: 'down', run: () => { Editor.recPages(() => { n.pages.splice(i, 1); n.pages.push(p); }); this.render(); } },
      { label: p.bookmark ? 'Remover marcador' : 'Marcar página', icon: 'bookmark', run: () => { p.bookmark = !p.bookmark; Editor.markChanged(); this.render(); } },
      { label: 'Modelo desta página…', icon: 'grid', run: () => { this.close(); templateModal(i); } },
      '-',
      { label: 'Excluir página', icon: 'trash', danger: true, hold: true, run: async () => { /* v2.27: segurar para excluir (Desfazer traz de volta) no lugar da confirmação */
        if (n.pages.length <= 1) return toast('A nota precisa de pelo menos uma página');
        Editor.sel = null; Editor.recPages(() => n.pages.splice(n.pages.indexOf(p), 1)); this.render(); toast('Página excluída · Desfazer traz de volta', 2000);
      } },
    ]);
  },
  async insertPdf() {
    const f = await pickPdf(); if (!f) return;
    try { const pages = await importPdfUI(f, 'Inserindo PDF'); if (!pages) return; Editor.recPages(() => Editor.note.pages.push(...pages)); this.render(); } /* v2.7.0 */
    catch (e) { toast('Erro ao abrir PDF: ' + e.message, 5000); }
  },
};

/* ===== Busca ===== */
const norm = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function snippet(text, q) { const t = text.replace(/\s+/g, ' '), i = norm(t).indexOf(norm(q)); const a = Math.max(0, i - 30); return (a ? '…' : '') + t.slice(a, i + q.length + 50) + (i + q.length + 50 < t.length ? '…' : ''); }
/* a busca dentro da nota fica na folha da esquerda (NavPane, pane.js) */

/* ===== Exportação ===== */
/* v0.24.7: o Android só abre o menu de compartilhar logo depois de um toque; gerar o PDF demora e esse "toque" expirava (compartilhar falhava).
   Agora o PDF fica pronto numa janelinha e o toque em "Compartilhar" abre o menu do sistema na hora */
function sharePdfReady(blob, name, title) {
  const f = new File([blob], name, { type: 'application/pdf' });
  const can = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [f] }));
  if (!can) { downloadBlob(blob, name); return toast('Este aparelho não deixou compartilhar direto: o PDF foi salvo em Downloads', 3500); }
  const doShare = () => { navigator.share({ files: [f], title }).catch((e) => { if (e && e.name !== 'AbortError') { toast('Não deu para compartilhar (' + e.message + '). Salvando o PDF…', 3500); downloadBlob(blob, name); } }); return true; };
  return openModal({ title: 'PDF pronto', body: el('p', {}, `"${name}" (${Math.max(1, Math.round(blob.size / 1024))} KB)`), buttons: [
    { label: 'Salvar', action: () => { downloadBlob(blob, name); return true; } },
    { label: 'Compartilhar', cls: 'primary', action: doShare },
  ] });
}

function defaultNoteTitle(d = new Date()) { const p = (n) => String(n).padStart(2, '0'); return `Nova nota ${p(d.getDate())}/${p(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`; }
