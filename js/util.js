'use strict';
/* ===== Utilidades gerais ===== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clone = (o) => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function debounce(fn, ms) {
  let t; const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.flush = (...a) => { clearTimeout(t); fn(...a); }; d.cancel = () => clearTimeout(t);
  return d;
}
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
function fmtDate(ts) {
  const d = new Date(ts), now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay ? 'Hoje, ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}
function blobToDataURL(b) { return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
function dataURLToBlob(u) {
  const [h, d] = u.split(','); const mime = h.match(/:(.*?);/)[1]; const bin = atob(d);
  const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime });
}
function downloadBlob(blob, name) {
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
function pickFile(accept, multiple = false) {
  return new Promise((res) => {
    const inp = $('#filePick'); inp.value = ''; inp.accept = accept; inp.multiple = multiple;
    inp.onchange = () => res(multiple ? Array.from(inp.files) : inp.files[0] || null);
    inp.oncancel = () => res(multiple ? [] : null); /* v1.37.1: cancelar o seletor não deixa quem pediu esperando */
    inp.click();
  });
}
function safeName(s) { return (s || 'nota').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80); }

/* ===== Ícones (traço, 24x24) ===== */
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9L9.6 3.9A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  imgPage: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6"/><path d="m7 18 3.500-4 2.500 2.500 1.500-1.500L17 18Z"/><circle cx="8.800" cy="10.500" r="1.100"/>', /* imagem que vira página */
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  bksp: '<path d="M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7Z"/><path d="m12.5 9.5 5 5M17.5 9.5l-5 5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  sideBlock: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M12 4v16"/><path d="M12 9l5-5M12 14l9-9M12 19l9-9M16 20l5-5"/>',
  suggest: '<rect x="2.5" y="8" width="19" height="8" rx="4"/><path d="M8.6 8v8M15.4 8v8"/>',
  spell: '<path d="M3 15.5 6.5 5l3.5 10.5M4.3 11.8h4.4"/><path d="M12.5 5v10.5M12.5 11c.6-1.1 1.6-1.6 2.6-1.6 1.6 0 2.8 1.3 2.8 3s-1.2 3-2.8 3c-1 0-2-.5-2.6-1.6"/><path d="M13.5 20.2l2.2 2 4.8-5"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
  mesa: '<rect x="3" y="3" width="10.500" height="18" rx="2"/><rect x="16.500" y="3" width="4.500" height="7.500" rx="1.5"/><rect x="16.500" y="13.500" width="4.500" height="7.500" rx="1.5"/>', /* arrumar a mesa */
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  pen: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/><path d="m15 5 3 3"/>',
  highlighter: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
  eraser: '<path d="m7 21-4.3-4.3a2.4 2.4 0 0 1 0-3.4l9.6-9.6a2.4 2.4 0 0 1 3.4 0l5.6 5.6a2.4 2.4 0 0 1 0 3.4L13 21"/><path d="M22 21H7M5 11l9 9"/>',
  lasso: '<path d="M7 22a5 5 0 0 1-2-4"/><path d="M3.3 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8-4.5 8-10 8a12 12 0 0 1-5-1"/><circle cx="5" cy="16" r="2"/>',
  shapes: '<rect x="3" y="3" width="8" height="8" rx="1"/><circle cx="17" cy="17" r="4"/><path d="M17 3l4 7h-8z"/>',
  text: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  ruler: '<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2M11.5 9.5l2-2M8.5 6.5l2-2M17.5 15.5l2-2"/>',
  protractor: '<path d="M2 19h20"/><path d="M4 19a8 8 0 0 1 16 0"/><path d="M12 19l4-6"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
  fromNote: '<path d="M4 18c3-8 5-12 7-12s-2 12 1 12 3-6 5-6 0 5 3 5"/>',
  eyedrop: '<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',
  edit: '<path d="M12 20h9"/><path d="M16.4 3.6a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.2"/>',
  camera: '<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/>',
  lassoRect: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5" stroke-dasharray="3 2.6"/>',
  lassoFree: '<path d="M12 4c5 0 9 2.6 9 6s-4 6-9 6c-1.4 0-2.8-.2-4-.6" stroke-dasharray="3 2.6"/><path d="M5.2 13.6C3.8 12.6 3 11.4 3 10c0-3.4 4-6 9-6" stroke-dasharray="3 2.6"/><circle cx="6" cy="17" r="2"/><path d="M6 19c0 1.5-1 2.5-2 3"/>',
  paste: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 0 1 1.6-1.7h2A5.6 5.6 0 0 0 22 11c0-5-4.5-9-10-9Z"/>',
  more: '<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/>',
  cloudOff: '<path d="m2 2 20 20"/><path d="M5.8 5.8A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.3-.2M21.5 15.5A4.5 4.5 0 0 0 17.5 10h-1.8A7 7 0 0 0 10 5.1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  /* v2.18: ícones próprios (antes repetiam o lápis da caneta) */
  listEdit: '<path d="M4 6h10"/><path d="M4 12h7"/><path d="M4 18h6"/><circle cx="17.5" cy="15.5" r="4.5"/><path d="M15.5 15.5h4"/>',
  rename: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M19 4v16"/><path d="M17 4h4"/><path d="M17 20h4"/><path d="M7 12h5"/>',
  shapeFill: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 13h18v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" fill="currentColor" stroke="none" opacity=".55"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  checklist: '<path d="m3 6 2 2 3-3"/><path d="m3 13 2 2 3-3"/><path d="M11 6h10"/><path d="M11 13h10"/><path d="M11 19h10"/><path d="M4 19h2"/>',
  importQ: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M12 11v6"/><path d="m9 14 3 3 3-3"/>',
  sendQ: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M12 17v-6"/><path d="m9 14 3-3 3 3"/>',
  filePlus: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M12 11v6"/><path d="M9 14h6"/>',
  fileMinus: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 14h6"/>',
  filterX: '<path d="M3 4h18l-7 8.5V19l-4 2v-8.5Z"/><path d="m16 16 5 5"/><path d="m21 16-5 5"/>',
  listPlus: '<path d="M4 6h12"/><path d="M4 12h12"/><path d="M4 18h7"/><path d="M18 15v6"/><path d="M15 18h6"/>',
  dup: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/><path d="M14.5 11.5v6"/><path d="M11.5 14.5h6"/>',
  bug: '<rect x="8" y="7" width="8" height="12" rx="4"/><path d="M12 7V4"/><path d="M8 11H4"/><path d="M16 11h4"/><path d="M8 15H4"/><path d="M16 15h4"/><path d="m9 5-1.5-1.5"/><path d="m15 5 1.5-1.5"/>',
  noColor: '<circle cx="12" cy="12" r="8"/><path d="m6.5 17.5 11-11"/>',
  sideDraft: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16" stroke-dasharray="2 2"/><path d="M15 9h3"/><path d="M15 12.5h3"/><path d="M15 16h2"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  plug: '<path d="M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  front: '<path d="M12 11V2M8 6l4-4 4 4"/><path d="m3 14 9 4 9-4"/><path d="m3 18.5 9 4 9-4"/>', /* v1.5: camadas com seta para cima (antes parecia o copiar) */
  toBack: '<path d="M12 2v9M8 7l4 4 4-4"/><path d="m3 14 9 4 9-4"/><path d="m3 18.5 9 4 9-4"/>', /* v1.76: enviar para trás */
  pieces: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" stroke-dasharray="2.2 2"/><path d="M17.25 13.5v2.2a2 2 0 0 1-2 2h-1.6M15.6 15.6l-2.1 2.1 2.1 2.1"/>', /* v2.105.0: peças do recorte: a da direita vai para baixo */
  topicsFix: '<path d="M3 5h2M8 5h6M3 12h2M8 12h6M3 19h2M8 19h6"/><path d="M19 5v14M16.8 7.2 19 5l2.2 2.2M16.8 16.8 19 19l2.2-2.2"/>', /* v2.104.0: arrumar tópicos */
  spaceIns: '<path d="M3 4h18M3 20h18"/><path d="M12 8v8M9 13l3 3 3-3"/>', /* v1.76: abrir espaço */
  cellTitle: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="3" y="3" width="18" height="6" fill="currentColor" opacity=".35"/><path d="M3 9.5h18" stroke-width="3"/><path d="M3 15h18M9 9v12M15 9v12"/>', /* v2.6: célula de título */
  cellLines: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 10.5c1.2-2.4 2-2.4 2.6 0 .8-2.4 1.8-2.4 2.6 0M7 17c1.2-2.4 2-2.4 2.6 0 .8-2.4 1.8-2.4 2.6 0 .8-2.4 1.8-2.4 2.6 0"/>', /* v2.58: duas escritas na célula */
  tRow: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18"/><path d="M3 9h18v6H3z" fill="currentColor" stroke="none" opacity=".45"/>',
  tParts: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/><path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4H3zM3 9h6v12H5a2 2 0 0 1-2-2z" fill="currentColor" stroke="none" opacity=".45"/>', /* v2.66: peças da tabela (cabeçalhos) */
  tCol: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/><path d="M9 3h6v18H9z" fill="currentColor" stroke="none" opacity=".45"/>',
  cellDel: '<path d="M3 3h18v18H3z" stroke-dasharray="3 3"/><path d="M9 9l6 6M15 9l-6 6"/>', /* v2.6: remover célula */
  /* v1.5: editar células (célula marcada) */
  tableSet: '<rect x="2" y="3" width="14" height="12" rx="1.5"/><path d="M2 7h14M2 11h14M7 3v12M11.5 3v12"/><circle cx="18.5" cy="18.5" r="2.2"/><path d="M18.5 14.5v1.3M18.5 21.2v1.3M14.5 18.5h1.3M21.2 18.5h1.3M15.7 15.7l.9.9M20.4 20.4l.9.9M15.7 21.3l.9-.9M20.4 16.6l.9-.9"/>', /* v1.5: ajustes da tabela (tabela + engrenagem) */
  line: '<path d="M5 19 19 5"/>',
  arrow: '<path d="M5 19 19 5M9 5h10v10"/>',
  rect: '<rect x="4" y="5" width="16" height="14" rx="1"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
  triangle: '<path d="M12 4 21 20H3Z"/>',
  diamond: '<path d="M12 3 21 12 12 21 3 12Z"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1Z"/>',
  fit: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  bold: '<path d="M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z"/>',
  move: '<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  group: '<rect x="3" y="3" width="18" height="18" rx="3" stroke-dasharray="3 2.5"/><rect x="6.5" y="6.5" width="6" height="6" rx="1"/><rect x="11.5" y="11.5" width="6" height="6" rx="1"/>',
  ungroup: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/><path d="M14 4h6v6M4 14v6h6" stroke-dasharray="2 2"/>',
  arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  pages: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  addPage: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
  chevLeft: '<path d="m15 18-6-6 6-6"/>',
  chevDown: '<path d="m6 9 6 6 6-6"/>', /* v2.34.0 */
  pageFit: '<rect x="7" y="5" width="10" height="14" rx="1.5"/><path d="M3 7V4a1 1 0 0 1 1-1M20 3a1 1 0 0 1 1 1v3M21 17v3a1 1 0 0 1-1 1M4 21a1 1 0 0 1-1-1v-3"/>',
  pageTpl: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.500 8.500h7M8.500 12h7M8.500 15.500h7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.800h.01"/>',
  toZero: '<path d="M6 5v14M19 5.500 9.500 12l9.500 6.500z"/>',
  chevRight: '<path d="m9 18 6-6-6-6"/>',
  tune: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  minus: '<path d="M5 12h14"/>',
  scribble: '<path d="M3 17c2-6 4-6 5 0s3 6 4 0 3-6 4 0 3 6 5 0"/>',
  sticky: '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V5a2 2 0 0 0-2-2h-3"/><path d="M14 21v-5a2 2 0 0 1 2-2h5"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  duo: '<circle cx="9" cy="9" r="6"/><circle cx="15" cy="15" r="6"/>', /* cores e títulos do grupo */
  layers: '<path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  checkSq: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>',
  up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  ocr: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 16l2.5-8L13 16M9 13h3M15 9h3M15 13h3"/>',
  align: '<path d="M3 6c4-2 8 2 12 0M3 12h18M3 18h14"/><path d="m18 4 3 2-3 2"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 4v16M15 4v16"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12h6v10"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sparkle: '<path d="M12 3.5l1.6 4.4 4.4 1.6-4.4 1.6L12 15.5l-1.6-4.4L6 9.5l4.4-1.6z"/><path d="M18.5 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/><path d="M5.5 15.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>',
  fade: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 3v18" stroke-width="5"/><path d="M13 3v18" stroke-width="2.6"/><path d="M17.2 3v18" stroke-width="1.1"/>',
  frame: '<rect x="3" y="3" width="18" height="18" rx="4"/><rect x="7.5" y="7.5" width="9" height="9" rx="1.5"/>',
  mirror: '<path d="M12 3v18" stroke-dasharray="2.200 3"/><path d="M8.500 6.500v11H3Z"/><path d="M15.500 6.500v11H21Z" fill="currentColor"/>', mirrorV: '<path d="M3 12h18" stroke-dasharray="2.200 3"/><path d="M6.500 8.500h11V3Z"/><path d="M6.500 15.500h11V21Z" fill="currentColor"/>', /* espelhar: lados; cima e baixo */
  nodes: '<path d="M5 18L9 6l10 4-4 9z"/><rect x="3" y="16" width="4" height="4" rx="1" fill="currentColor"/><rect x="7" y="4" width="4" height="4" rx="1" fill="currentColor"/><rect x="17" y="8" width="4" height="4" rx="1" fill="currentColor"/><rect x="13" y="17" width="4" height="4" rx="1" fill="currentColor"/>',
  lockSide: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><rect x="14.5" y="11.5" width="5" height="4" rx="1"/><path d="M15.5 11.5v-1.2a1.5 1.5 0 0 1 3 0v1.2"/>',
  swapSides: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.6M9.5 2.5h5M12 2.5V6M18.4 6.6l1.3-1.3"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  fill: '<path d="M19 11 11 3 3.5 10.5a2 2 0 0 0 0 2.8l5.2 5.2a2 2 0 0 0 2.8 0Z"/><path d="M5 2l3 3"/><path d="M2 13h17"/><path d="M21 16.5s1.5 2 1.5 3a1.5 1.5 0 0 1-3 0c0-1 1.5-3 1.5-3Z"/>', /* v1.84: balde (preenchimento) */
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  library: '<path d="m16 6 4 14M12 6v14M8 8v12M4 4v16"/>',
  rowAbove: '<rect x="3" y="11" width="18" height="9" rx="1.5"/><path d="M12 2.5v6M9 5.5h6"/>',
  rowBelow: '<rect x="3" y="4" width="18" height="9" rx="1.5"/><path d="M12 15.5v6M9 18.5h6"/>',
  cellCut: '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><path d="M12 2.5v3M12 9v2M12 13v2M12 18.5v3"/>', /* v2.103: dividir a célula */
  sideAbove: '<rect x="12" y="11" width="9" height="9" rx="1.5"/><path d="M16.5 2.5v6M13.5 5.5h6"/><path d="M8.5 4H4.5A1.5 1.5 0 0 0 3 5.5v13A1.5 1.5 0 0 0 4.5 20h4" stroke-dasharray="2 2.4"/>', /* v2.77: só um lado da tabela */
  sideBelow: '<rect x="12" y="4" width="9" height="9" rx="1.5"/><path d="M16.5 15.5v6M13.5 18.5h6"/><path d="M8.5 4H4.5A1.5 1.5 0 0 0 3 5.5v13A1.5 1.5 0 0 0 4.5 20h4" stroke-dasharray="2 2.4"/>',
  sideDel: '<rect x="12" y="4" width="9" height="16" rx="1.5"/><path d="M14.6 9.9l3.8 4.2M18.4 9.9l-3.8 4.2"/><path d="M8.5 4H4.5A1.5 1.5 0 0 0 3 5.5v13A1.5 1.5 0 0 0 4.5 20h4" stroke-dasharray="2 2.4"/>',
  colLeft: '<rect x="11" y="3" width="9" height="18" rx="1.5"/><path d="M2.5 12h6M5.5 9v6"/>',
  colRight: '<rect x="4" y="3" width="9" height="18" rx="1.5"/><path d="M15.5 12h6M18.5 9v6"/>',
  merge: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6.5 12h11M9.5 9.5 7 12l2.5 2.5M14.5 9.5 17 12l-2.5 2.5"/>',
  split: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M8 10l-2 2 2 2M16 10l2 2-2 2"/>',
  delRow: '<rect x="3" y="7" width="18" height="10" rx="1.5"/><path d="M9 12h6"/>',
  delCol: '<rect x="7" y="3" width="10" height="18" rx="1.5"/><path d="M10 9.5l4 5M14 9.5l-4 5"/>',
  distribute: '<path d="M4 4h16M4 20h16"/><rect x="6" y="8" width="12" height="8" rx="1.5"/>',
  fillCell: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18"/><rect x="3.8" y="3.8" width="7.4" height="7.4" fill="currentColor" stroke="none"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  unfull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  calDate: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17.2h2"/>',
  stamp: '<path d="M9.5 3.5h5l-.8 6.5h-3.4z"/><path d="M5 13.5c0-1.9 1.6-3.5 3.5-3.5h7c1.9 0 3.5 1.6 3.5 3.5V16H5z"/><path d="M4 19.5h16"/>',
  laser: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
};
function icon(name) {
  const s = ICONS[name] || ICONS.star;
  return `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${s}</svg>`;
}
function iconEl(name) { const t = document.createElement('template'); t.innerHTML = icon(name); return t.content.firstChild; }
function hydrateIcons(root = document) { $$('[data-icon]', root).forEach((s) => { if (!s.firstChild) s.innerHTML = icon(s.dataset.icon); }); }

/* ===== Registro de erros (Configurações → Diagnóstico): ajuda a achar travamentos ===== */
const ERRLOG_KEY = 'traco-errlog';
function logError(e, where = '') {
  try { if (e && typeof e === 'object') e._lg = 1; } catch (_) {}
  try {
    const msg = (e && (e.message || e.reason && e.reason.message)) || String(e), stack = ((e && e.stack) || '').split('\n').slice(0, 4).join(' | ');
    const arr = JSON.parse(localStorage.getItem(ERRLOG_KEY) || '[]');
    const last = arr[arr.length - 1];
    if (last && last.msg === msg && last.where === where) { last.n = (last.n || 1) + 1; last.at = Date.now(); }
    else { arr.push({ at: Date.now(), where, msg: msg.slice(0, 300), stack: stack.slice(0, 600), v: typeof App !== 'undefined' ? App.version : '' }); ErrSend.push(e, msg, where); } /* v2.23: também ao Sentry (só a 1ª de cada seguida) */
    localStorage.setItem(ERRLOG_KEY, JSON.stringify(arr.slice(-40)));
  } catch (_) {}
  console.error(where, e);
}
/* v2.84.1: a falha em português, com o que fazer, para depois de "Não deu para…". Mensagem escrita por nós passa como está; a do navegador
   nunca aparece: vira uma frase, e o detalhe vai para o registro de erros. */
function whyMsg(e) {
  const m = String((e && e.message) || e || '').trim(), n = (e && e.name) || '', has = (r) => r.test(m) || r.test(n);
  if (has(/failed to fetch|networkerror|network ?error|load failed|timed? ?out|tempo esgotado/i)) return navigator.onLine === false ? 'Você está sem internet.' : 'A internet falhou. Tente de novo.';
  if (has(/quota|no space|enospc/i)) return 'O tablet está sem espaço. Libere espaço e tente de novo.';
  if ((e && e.needAuth) || has(/invalid_grant|drive não conectado|precisa conectar|^drive 401/i)) return 'Conecte o Google Drive de novo em Configurações.';
  if (has(/^drive \d|^falha no envio|^upload sem/i)) return 'O Google Drive não respondeu. Tente daqui a pouco.';
  if (has(/passwordexception|no password|incorrect password/i)) return 'O PDF tem senha. Tire a senha e tente de novo.';
  if (has(/invalidpdf|missingpdf|invalid pdf/i)) return 'O PDF está com defeito ou incompleto.';
  if (n === 'SyntaxError') return 'O conteúdo não está no formato certo.';
  if (n === 'Error' && /[ãõáéíóúâêôç]|\b(não|sem|para|nada|nota|arquivo)\b/i.test(m) && !/\b(undefined|null|cannot|is not|failed|function)\b/i.test(m)) return m[0].toUpperCase() + m.slice(1) + (/[.!?…]$/.test(m) ? '' : '.');
  if (!(e && e._lg)) logError(e, 'aviso'); return 'Tente de novo.'; /* nunca "feche o app": a nota pode estar por salvar */
}
/* v2.23.0: erros do app → Sentry (projeto "traco"), sem o pacote do Sentry (ele embrulha fetch/timers/eventos — risco para a caneta).
   Vai só o erro (mensagem, onde, pilha), versão, app web/nativo e aparelho: nada das notas. Fila em localStorage quando sem internet.
   Desliga em Configurações → Diagnóstico (S.sentry). Até 25 erros por abertura do app. A DSN é pública por natureza (chave de envio). */
const ErrSend = {
  DSN: { key: '6ad7aded055547f00190a2eb2400be31', url: 'https://o4512618772889600.ingest.us.sentry.io/api/4512618825056256/envelope/' },
  QK: 'traco-sentry-q', n: 0, t: 0,
  on() { try { return typeof Store === 'undefined' || !Store.settings || Store.settings.sentry !== false; } catch (_) { return true; } },
  frames(st) { /* pilha do Chrome → quadros do Sentry (o mais antigo primeiro) */
    const out = [];
    for (const ln of String(st || '').split('\n')) { const m = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/.exec(ln); if (!m) continue;
      const u = m[2].replace(/\?.*$/, ''); out.push({ function: m[1] || '?', filename: u.replace(/^.*?\/Traco\//, '').replace(/^https?:\/\/[^/]+\//, ''), abs_path: u, lineno: +m[3], colno: +m[4], in_app: !/vendor\//.test(u) }); }
    return out.reverse().slice(-30);
  },
  push(e, msg, where) {
    try { if (this.n >= 25 || !this.on()) return; if (e && (e.needAuth || e.local)) return; /* v2.106.1: conta do Google a reconectar (TRACO-7; a tela já avisa) e fechamento normal em segundo plano (TRACO-2) */ if (/^(Failed to fetch|NetworkError when attempting to fetch|Load failed|network error)/i.test(String(msg || (e && e.message) || ''))) return; /* v2.26.2: internet que caiu não é defeito do app (TRACO-3); continua no registro local */ this.n++;
      const N = typeof Native !== 'undefined' && Native.on, I = (N && Native.info) || {};
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
      const ev = { event_id: id, timestamp: Date.now() / 1000, platform: 'javascript', level: 'error', logger: where || 'erro',
        release: 'traco@' + (typeof App !== 'undefined' ? App.version : '?'), environment: N ? 'nativo' : 'web',
        tags: { onde: String(where || '').replace(/\(.*\)/, '').trim().slice(0, 190) || 'erro', apk: N ? String(I.ver || '?') : 'web', nota_aberta: typeof Editor !== 'undefined' && !!Editor.note },
        contexts: { device: { screen_resolution: `${screen.width}x${screen.height}`, memory_size: navigator.deviceMemory ? navigator.deviceMemory * 2 ** 30 : undefined }, os: N ? { name: 'Android', version: String(I.sdk || '') } : undefined },
        exception: { values: [{ type: (e && e.name) || 'Erro', value: String(msg).slice(0, 500), stacktrace: { frames: this.frames(e && e.stack) } }] } };
      if (!ev.exception.values[0].stacktrace.frames.length) delete ev.exception.values[0].stacktrace;
      const q = this.q(); q.push(ev); this.save(q.slice(-30)); this.later(4000);
    } catch (_) {}
  },
  q() { try { return JSON.parse(localStorage.getItem(this.QK) || '[]'); } catch (_) { return []; } },
  save(q) { try { if (q.length) localStorage.setItem(this.QK, JSON.stringify(q)); else localStorage.removeItem(this.QK); } catch (_) {} },
  later(ms) { clearTimeout(this.t); this.t = setTimeout(() => this.flush(), ms); },
  async flush() {
    if (!this.on()) return this.save([]); if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    let q = this.q(); if (!q.length) return;
    for (const ev of q.slice()) {
      const body = JSON.stringify({ event_id: ev.event_id, sent_at: new Date().toISOString() }) + '\n' + JSON.stringify({ type: 'event' }) + '\n' + JSON.stringify(ev);
      try { const r = await fetch(this.DSN.url + '?sentry_key=' + this.DSN.key + '&sentry_version=7', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } });
        if (r.status === 429 || r.status >= 500) break; } catch (_) { break; } /* sem rede: tenta depois */
      q = q.filter((x) => x.event_id !== ev.event_id); this.save(q);
    }
  },
};
if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('online', () => ErrSend.later(2000)); setTimeout(() => ErrSend.flush(), 15000); }
function readErrors() { try { return JSON.parse(localStorage.getItem(ERRLOG_KEY) || '[]'); } catch (_) { return []; } }
window.addEventListener('error', (ev) => { if (ev.error || ev.message) logError(ev.error || ev.message, 'erro'); });
window.addEventListener('unhandledrejection', (ev) => logError(ev.reason || 'rejeição', 'promessa'));

function esc(t) { return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
/* pontos dos traços guardados como Float32Array: metade da memória e abrir/salvar muito mais rápido.
   No JSON (Drive, cópia local) voltam a ser listas normais com 2 casas. */
function toPts32(e) { if (e && e.pts && Array.isArray(e.pts)) { e.pts = Float32Array.from(e.pts); return true; } return false; }
function ptsJSON(k, v) { return v instanceof Float32Array ? Array.from(v, (x) => Math.round(x * 100) / 100) : v; }
function cmpVersion(a, b) { const A = String(a).split('.').map(Number), B = String(b).split('.').map(Number); for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return Math.sign(d); } return 0; }

/* ===== Toast ===== */
let toastT;
/* v1.36.3: dica de uso — aparece só na 1ª vez (S.hintsSeen[chave]); erros e avisos com consequência continuam com toast() */
function hint(key, msg, ms = 3200) {
  const S = typeof Store !== 'undefined' && Store.settings; if (!S) return;
  const h = S.hintsSeen || (S.hintsSeen = {}); if (!S.hintsInit) { S.hintsInit = 1; for (const k of ['full', 'editx', 'shot', 'eyedrop', 'vedit', 'tcells', 'hyphen', 'sticky', 'subject']) h[k] = 1; } /* quem já usa o app já viu estas dicas */ if (h[key]) return; h[key] = 1; Store.saveSettings(); toast(msg, ms);
}
function toast(msg, ms = 1600) {
  const t = $('#toast'); if (!t) return; if (!msg) { clearTimeout(toastT); t.classList.add('hidden'); return; } t.textContent = msg;
  if (ms <= 2500) ms = Math.min(ms, 1600); /* v1.35.3: avisos simples somem rápido; longos (erros, progresso) ficam como pedidos */
  if (!t.onclick) t.onclick = () => { clearTimeout(toastT); t.classList.add('hidden'); }; /* tocar fecha */
  if (t.classList.contains('hidden')) { t.classList.remove('hidden', 'tin'); void t.offsetWidth; t.classList.add('tin'); }
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms);
}

/* ===== Modais ===== */
/* v2.37.0: saída curta (0,14 s): a janela sai do #modalRoot/#popRoot na hora (quem pergunta "tem janela aberta?" não a vê mais) e some no body */
function bye(n, cls) {
  if (!n.isConnected || typeof Today === 'undefined' || Today.calm()) return n.remove();
  const mb = n.querySelector('.mb') || n, y = mb.scrollTop; n.className = cls; document.body.append(n); mb.scrollTop = y; setTimeout(() => n.remove(), 140);
}
/* v2.72.0: página inteira (.settings-page) que entra e sai com movimento curto. Entrando, só o conteúdo anda (o fundo já cobre a tela); saindo, deixa
   de ser .settings-page na hora (o Voltar e o SpCover não a veem mais) e apaga por cima do que estava embaixo */
function pageIn(p) { if (typeof Today === 'undefined' || Today.calm()) return; p.classList.add('sp-in'); setTimeout(() => p.classList.remove('sp-in'), 260); }
function pageOut(p) { if (!p.isConnected || typeof Today === 'undefined' || Today.calm()) return p.remove(); p.classList.replace('settings-page', 'sp-bye'); p.inert = true; SpCover.upd(); setTimeout(() => p.remove(), 150); }
function openModal({ title, body, buttons = [], wide = false, onClose, focus = false }) {
  return new Promise((resolve) => {
    const back = el('div', { class: 'modal-back' });
    const m = el('div', { class: 'modal' + (wide ? ' wide' : '') });
    const mb = el('div', { class: 'mb' }); if (body) mb.append(body);
    const mf = el('div', { class: 'mf' });
    const close = (v) => { bye(back, 'modal-out'); onClose && onClose(v); resolve(v); };
    for (const b of buttons) {
      mf.append(el('button', { class: 'btn ' + (b.cls || ''), onclick: async () => {
        if (b.action) { const r = await b.action(); if (r === false) return; close(r === undefined ? b.value : r); }
        else close(b.value);
      } }, b.label));
    }
    m.append(el('h2', {}, title), mb); if (buttons.length) m.append(mf);
    back.append(m);
    back.addEventListener('pointerdown', (e) => { if (e.target === back) close(undefined); });
    $('#modalRoot').append(back);
    if (typeof Motion !== 'undefined') { const h = m.firstElementChild; Motion.swipe(m, { ax: 'y', to: 1, ok: (e) => h.contains(e.target) || e.target === m, close: () => { m.classList.add('swp'); close(undefined); } }); } /* v2.83.0: puxar pelo título para baixo = tocar fora */
    if (focus) { const f = m.querySelector('input,select,textarea'); if (f) setTimeout(() => f.focus(), 50); }
  });
}
async function askText(title, value = '', label = '') {
  const inp = el('input', { type: 'text', value });
  const body = el('div', { class: 'field' }, label ? el('label', {}, label) : null, inp);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') body.closest('.modal').querySelector('.btn.primary').click(); });
  return openModal({ title, body, focus: true, buttons: [{ label: 'Cancelar' }, { label: 'OK', cls: 'primary', action: () => inp.value.trim() || false }] });
}
function confirmBox(title, msg, okLabel = 'Confirmar', danger = false) {
  return openModal({ title, body: el('p', {}, msg), buttons: [{ label: 'Cancelar', value: false }, { label: okLabel, cls: danger ? 'primary danger-bg' : 'primary', value: true }] });
}
/* ===== Popover ===== */
function openPop(anchor, content, { onClose } = {}) {
  const r = anchor.getBoundingClientRect(); closePop(); /* v2.57: mede antes de fechar — o botão pode estar na janelinha que fecha (abria no canto da tela) */
  const back = el('div', { class: 'pop-back' });
  const pop = el('div', { class: 'pop' }, content);
  const root = $('#popRoot'); root.append(back, pop);
  if (pop.offsetHeight > innerHeight - 16) pop.classList.add('tall'); /* v2.54: mais alto que a tela → rola por dentro (antes os botões de baixo ficavam fora) */
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = r.left + r.width / 2 - pw / 2, y = r.bottom + 8;
  if (anchor.closest && anchor.closest('#subrail,#rail')) { x = r.right + 12; y = clamp(r.top - 12, 8, innerHeight - ph - 8); } // barras laterais: abre à direita
  else if (y + ph > innerHeight - 8) y = Math.max(8, r.top - ph - 8);
  pop.style.left = clamp(x, 8, innerWidth - pw - 8) + 'px'; pop.style.top = y + 'px';
  { const px = parseFloat(pop.style.left), ox = clamp(r.left + r.width / 2 - px, 0, pw), oy = clamp((y >= r.bottom - 1 ? r.bottom : y + ph <= r.top + 1 ? r.top : r.top + r.height / 2) - y, 0, ph); pop.style.transformOrigin = `${Math.round(ox)}px ${Math.round(oy)}px`; } /* v2.27: abre crescendo a partir do botão que o chamou */
  back.addEventListener('pointerdown', () => closePop());
  openPop._close = onClose;
  return pop;
}
function closePop() { const root = $('#popRoot'); if (root.firstChild) { const m = root.querySelector('.pop'); if (m && !m.querySelector('canvas,input:focus')) bye(m, 'pop pop-out'); root.innerHTML = ''; const c = openPop._close; openPop._close = null; c && c(); } }
function menu(anchor, items) {
  const m = el('div', { class: 'menu' });
  for (const it of items) {
    if (it === '-') { m.append(el('hr')); continue; }
    const b = el('button', { class: it.danger ? 'danger' : '', onclick: () => { closePop(); it.run(); } }, it.svg ? el('span', { class: 'mn-sv', html: it.svg }) : it.icon ? iconEl(it.icon) : null, it.label);
    if (it.hold) holdAct(b, () => { closePop(); it.run(); });
    m.append(b);
  }
  openPop(anchor, m);
}
/* v2.27: "segurar para excluir": o botão se enche enquanto o dedo/caneta segura; completou → executa (sem caixa de confirmação).
   Soltou antes → mostra "Segure para excluir" por um instante. O toque simples não faz nada (o clique é barrado aqui). */
function holdAct(b, done, tip = 'Segure para excluir', ms = 650) {
  let t = 0, tt = 0;
  b.classList.add('hold'); b.dataset.tip = tip;
  const stop = () => { if (!t) return false; clearTimeout(t); t = 0; b.classList.remove('holding'); return true; };
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || b.disabled) return; stop(); b.classList.remove('tip'); clearTimeout(tt);
    void b.offsetWidth; b.classList.add('holding');
    t = setTimeout(() => { t = 0; b.classList.remove('holding'); try { navigator.vibrate && navigator.vibrate(12); } catch (_) {} done(); }, ms);
  });
  b.addEventListener('pointerup', () => { if (stop()) { b.classList.add('tip'); clearTimeout(tt); tt = setTimeout(() => b.classList.remove('tip'), 1400); } });
  for (const k of ['pointerleave', 'pointercancel']) b.addEventListener(k, stop);
  return b;
}
/* v2.27: pílula deslizante nos seletores .seg — o destaque desliza da opção antiga até a tocada (vale para todos os .seg, sem mexer em cada um) */
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest && e.target.closest('.seg > button'); if (!b) return;
  const s = b.parentElement, old = s.querySelector(':scope > button.on'); if (!old || old === b) return;
  const r0 = old.getBoundingClientRect(), cs = getComputedStyle(old), bg = cs.backgroundColor, rad = cs.borderRadius;
  setTimeout(() => {
    const nb = s.isConnected && s.querySelector(':scope > button.on'); if (!nb || nb === old || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r1 = nb.getBoundingClientRect(), rs = s.getBoundingClientRect(); if (!r1.width || !r0.width) return;
    const x0 = r0.left - rs.left - s.clientLeft + s.scrollLeft, y0 = r0.top - rs.top - s.clientTop, x1 = r1.left - rs.left - s.clientLeft + s.scrollLeft, y1 = r1.top - rs.top - s.clientTop;
    s.querySelectorAll(':scope > .seg-pill').forEach((p) => p.remove());
    const p = el('i', { class: 'seg-pill', style: { left: x1 + 'px', top: y1 + 'px', width: r1.width + 'px', height: r1.height + 'px', background: bg, borderRadius: rad, transform: `translate(${x0 - x1}px,${y0 - y1}px) scaleX(${r0.width / r1.width})` } });
    s.classList.add('seg-gl'); s.append(p); void p.offsetWidth; p.style.transform = 'none';
    const end = () => { p.remove(); if (!s.querySelector(':scope > .seg-pill')) s.classList.remove('seg-gl'); };
    p.addEventListener('transitionend', end, { once: true }); setTimeout(end, 500);
  }, 0);
}, true);
/* v2.27: interruptor elástico — a bolinha se estica no meio da troca */
document.addEventListener('change', (e) => {
  const sp = e.target && e.target.matches && e.target.matches('.switch input') && e.target.nextElementSibling; if (!sp) return;
  sp.classList.remove('sw-go'); void sp.offsetWidth; sp.classList.add('sw-go'); setTimeout(() => sp.classList.remove('sw-go'), 400);
}, true);
/* v1.89: cor de destaque do app (azul-petróleo) para o que é desenhado em canvas por cima da folha: laço, alças, régua, tabela em edição */
const UI_ACC = '#1c6b80', UI_ACCA = (a) => `rgba(28,107,128,${a})`;
const PALETTE = ['#111827', '#4b5563', '#9ca3af', '#ffffff', '#dc2626', '#ea580c', '#d97706', '#facc15', '#16a34a', '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#c026d3', '#db2777', '#92400e', '#065f46'];
const HL_PALETTE = ['#fde047', '#fdba74', '#f9a8d4', '#86efac', '#7dd3fc', '#c4b5fd', '#fca5a5', '#d4d4d8'];
/* colorPop fica em colorpicker.js */

/* ===== v2.7.0: janela de progresso padrão (mesmo visual da restauração do Drive, RestorePanel): título, etapa, barra com %,
   "x de y", tempo, quanto falta, velocidade, item atual, falhas, Parar, Minimizar (vira pílula) e Fechar. Várias tarefas ao mesmo
   tempo ficam empilhadas no canto (#prgStack). Só aparece se a tarefa passar de 1 s (opts.delay); terminou sem erro → mostra o
   resumo e fecha sozinha em 5 s (ok); com erro (fail) fica até fechar. Antes da janela aparecer, ok(msg) vira um toast comum.
   const h = Progress.open('Gerando PDF', { stop?: fn, unit?: 'páginas', steps?: [[k, rótulo]], tip?, delay?, mini? });
   mini (v2.40.7, pedido: "fazer um caderno é rápido, só uma barrinha"): pílula fina sob o título, sem tocar; ok = resultado por 2,6 s; erro = janela completa.
   h.set({ phase, done, total, frac, bytes, totalBytes, cur, fail, info: {rótulo: valor} }); h.step(k, 'run'|'ok'|'bad'|'', sub);
   h.ok(resumo); h.fail(msg); h.close(); h.say('Lendo: página 3 de 10'); h.ask([[valor, rótulo, primary?]]) → Promise (botões na janela); h.stopped. */
/* dedos dentro de uma área (a palma apoiada fora dela não conta) */
const touchIn = (e, box) => { let n = 0; for (const t of e.touches) if (box.contains(t.target)) n++; return n; };
/* fim do toque ouvido no próprio alvo (vale mesmo se ele sair da tela): fn(e, dedos que restam na área). Chame a cada touchstart: dois dedos podem cair em elementos diferentes, e o fim de cada um só chega no dele */
const touchOff = (t, box, fn) => { const K = ['touchend', 'touchcancel'], h = (e) => { const n = touchIn(e, box); if (!e.targetTouches.length) for (const k of K) t.removeEventListener(k, h); fn(e, n); }; for (const k of K) t.addEventListener(k, h, { passive: true }); };
const Progress = {
  list: new Set(),
  stack() { let s = document.getElementById('prgStack'); if (!s) { s = el('div', { id: 'prgStack' }); document.body.append(s); } return s; },
  mini(h) { let s = document.getElementById('prgMini'); if (!s) { s = el('div', { id: 'prgMini' }); document.body.append(s); } h.el = el('div', { class: 'prgm', role: 'status' }, el('b', {}), el('span', {}, el('i'))); s.append(h.el); this.list.add(h); h.paint(); },
  miniPaint(h) {
    const E = h.el, b = E.querySelector('b'), bar = E.querySelector('span'), f = h.frac(), ok = h.st === 'ok', t = ok ? h.msg : h.title; if (b.textContent !== t) b.textContent = t;
    if (ok) { if (bar) { bar.remove(); E.prepend(iconEl('check')); E.classList.add('ok'); } } else if (bar) { bar.classList.toggle('ind', f == null); bar.firstChild.style.transform = f == null ? '' : `scaleX(${f.toFixed(3)})`; }
  },
  dur(ms) { if (!(ms >= 0) || !isFinite(ms)) return '—'; const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h${String(m).padStart(2, '0')}` : m ? `${m} min ${String(x).padStart(2, '0')} s` : `${x} s`; },
  open(title, opts = {}) {
    const P = this, h = { title, o: opts, t0: Date.now(), d: { phase: opts.phase || '', done: 0, total: 0, fail: 0 }, st: 'run', min: false, el: null, stopped: false, samp: [], steps: null, acts: null };
    if (opts.steps) { h.steps = new Map(opts.steps.map(([k, t]) => [k, { t, s: '', sub: '' }])); }
    const show = () => { if (h.el || h.st === 'gone') return; if (h.o.mini && h.st !== 'bad') { P.mini(h); return; } h.el = el('div', { class: 'rst prg' }); P.stack().append(h.el); P.list.add(h); h.paint(); h.iv = setInterval(() => h.paint(), 500); };
    h.tShow = setTimeout(show, opts.delay ?? 1000);
    h.frac = () => { const d = h.d; if (h.st === 'ok') return 1; if (d.frac != null) return clamp(d.frac, 0, 1); if (d.totalBytes > 0) return clamp((d.bytes || 0) / d.totalBytes, 0, 1); if (d.total > 0) return clamp(d.done / d.total, 0, 1); return null; };
    h.set = (x) => { Object.assign(h.d, x); const f = h.frac(); if (f != null) { const now = Date.now(); h.samp.push([now, f, h.d.bytes || 0]); while (h.samp.length > 2 && now - h.samp[0][0] > 8000) h.samp.shift(); } if (h.el && !h._raf) h._raf = requestAnimationFrame(() => { h._raf = 0; h.paint(); }); return h; };
    h.step = (k, s, sub) => { const r = h.steps && h.steps.get(k); if (!r) return h; r.s = s; if (sub != null) r.sub = sub; if (s === 'run') h.d.phase = r.t; return h.set({}); };
    h.end = (st, msg) => { if (h.st === 'gone') return; clearTimeout(h.tShow); h.st = st; h.msg = msg; h.d.end = Date.now(); if (st === 'ok' && h.d.total) h.d.done = h.d.total; if (!h.el && st === 'ok') { if (msg) toast(msg, 2600); h.gone(); return; } if (h.o.mini && h.el) { if (st === 'ok') { if (!msg) return h.gone(); h.paint(); h.tClose = setTimeout(() => { if (h.el) h.el.classList.add('out'); setTimeout(() => h.gone(), 200); }, 2600); return; } h.el.remove(); h.el = null; h.o.mini = false; } if (!h.el) { h.o.mini = false; /* v2.55: erro antes de a pílula aparecer: a janela completa */ show(); } h.min = h.min && st === 'ok'; h.paint(); if (st === 'ok') h.tClose = setTimeout(() => h.close(), 5000); };
    h.ok = (msg) => h.end('ok', msg); h.fail = (msg) => h.end('bad', msg);
    h.say = (m) => { const r = /(\d+)\s*(?:de|\/)\s*(\d+)/.exec(m || ''); return h.set(r ? { phase: m, done: +r[1], total: +r[2] } : { phase: m }); }; /* texto "… 3 de 10" → etapa + contagem */
    h.gone = () => { h.st = 'gone'; clearTimeout(h.tShow); clearTimeout(h.tClose); clearInterval(h.iv); if (h.el) h.el.remove(); h.el = null; P.list.delete(h); if (h.waitRes) { const r = h.waitRes; h.waitRes = null; r(null); } };
    h.close = () => h.gone();
    h.ask = (btns) => new Promise((res) => { h.waitRes = res; h.acts = btns; h.min = false; if (!h.el) { clearTimeout(h.tShow); show(); } h.paint(); }).then((v) => { h.acts = null; h.paint(); return v; });
    h.paint = () => {
      if (h.o.mini && h.el) return P.miniPaint(h);
      const E = h.el; if (!E) return; const d = h.d, f = h.frac(), run = h.st === 'run', now = d.end || Date.now();
      let rate = 0, brate = 0; if (h.samp.length > 1) { const a = h.samp[0], b = h.samp[h.samp.length - 1], dt = (b[0] - a[0]) / 1000; if (dt > 0.5) { rate = (b[1] - a[1]) / dt; brate = (b[2] - a[2]) / dt; } }
      const eta = run && f != null && rate > 0 && f > 0.02 ? ((1 - f) / rate) * 1000 : NaN;
      const title = h.st === 'ok' ? h.title + ' ✓' : h.st === 'bad' ? h.title + ' — erro' : h.stopped ? h.title + ' — parando…' : h.title;
      E.classList.toggle('min', h.min); E.classList.toggle('done', h.st === 'ok'); E.classList.toggle('bad', h.st === 'bad'); E.innerHTML = '';
      const pctTxt = f == null ? '' : Math.floor(f * 100) + '%';
      if (h.min) { E.append(el('button', { class: 'rst-pill', onclick: () => { h.min = false; h.paint(); } }, el('i', { style: { width: ((f ?? 0) * 100).toFixed(1) + '%' } }), el('span', {}, run ? `${h.title}${pctTxt ? ' ' + pctTxt : '…'}` + (d.total ? `, ${d.done} de ${d.total}` : '') : title))); return; }
      const kv = (k, v, cls = '') => el('div', { class: 'rst-kv ' + cls }, el('small', {}, k), el('b', {}, v));
      const unit = h.o.unit || 'itens', info = Object.entries(d.info || {}).map(([k, v]) => kv(k, String(v)));
      const grid = [d.total ? kv(unit[0].toUpperCase() + unit.slice(1), `${Math.min(d.done, d.total)} de ${d.total}`) : null, kv('Tempo', P.dur(now - h.t0)), kv('Falta', run ? (isNaN(eta) ? (f == null ? '—' : 'calculando…') : '~' + P.dur(eta)) : '—'),
        d.totalBytes || d.bytes ? kv('Velocidade', run && brate > 0 ? fmtBytes(brate) + '/s' : '—') : null, d.fail ? kv('Falhas', String(d.fail), 'bad') : null, ...info].filter(Boolean);
      E.append(...[
        el('div', { class: 'rst-h' }, el('b', {}, title), el('span', { class: 'sp' }), el('button', { class: 'rst-x', title: 'Minimizar', onclick: () => { h.min = true; h.paint(); } }, '–'), !run || h.o.closable ? el('button', { class: 'rst-x', title: 'Fechar', onclick: () => h.close() }, '×') : null),
        d.phase ? el('div', { class: 'rst-ph' }, d.phase) : null,
        h.steps ? el('div', { class: 'prg-steps' }, ...[...h.steps.values()].map((r) => el('div', { class: 'prg-step ' + r.s }, el('span', {}, r.s === 'ok' ? iconEl('check') : r.s === 'bad' ? iconEl('x') : el('i', {})), el('div', {}, el('b', {}, r.t), r.sub ? el('small', {}, r.sub) : null)))) : null,
        el('div', { class: 'rst-bar' + (f == null && run ? ' ind' : '') }, el('i', { style: { width: ((f ?? (run ? 0.3 : 1)) * 100).toFixed(1) + '%' } })),
        el('div', { class: 'rst-pct' }, el('b', {}, pctTxt || (run ? '…' : '')), el('span', {}, d.totalBytes ? `${fmtBytes(Math.min(d.bytes || 0, d.totalBytes))} de ${fmtBytes(d.totalBytes)}` : '')),
        grid.length ? el('div', { class: 'rst-grid' }, ...grid) : null,
        d.cur ? el('div', { class: 'rst-cur' }, el('small', {}, 'Agora'), el('div', {}, el('span', {}, d.cur))) : null,
        h.st === 'bad' && h.msg ? el('p', { class: 'rst-err' }, h.msg) : null,
        h.st === 'ok' && h.msg ? el('p', { class: 'rst-ok' }, h.msg) : null,
        h.acts ? el('div', { class: 'rst-acts' }, ...h.acts.map(([v, t, pr]) => el('button', { class: 'btn' + (pr ? ' primary' : ' ghost'), onclick: () => { const r = h.waitRes; h.waitRes = null; r && r(v); } }, t))) : null,
        run && h.o.stop && !h.stopped && !h.acts ? el('div', { class: 'rst-acts' }, el('button', { class: 'btn ghost danger', onclick: () => { h.stopped = true; try { h.o.stop(); } catch (_) {} h.paint(); } }, h.o.stopLabel || 'Parar')) : null,
        !run ? el('div', { class: 'rst-acts' }, el('button', { class: 'btn ghost', onclick: () => h.close() }, 'Fechar')) : null,
        run && h.o.tip ? el('p', { class: 'rst-tip' }, h.o.tip) : null].filter(Boolean));
    };
    return h;
  },
  /* atalho: roda fn(h) dentro de uma janela; erro → h.fail; o resumo do ok vem do retorno de fn se for texto */
  async run(title, opts, fn) { const h = this.open(title, opts); try { const r = await fn(h); if (h.st === 'run') h.ok(typeof r === 'string' ? r : opts.okMsg || ''); return r; } catch (e) { if (h.st === 'run') h.fail(whyMsg(e)); throw e; } },
};

/* ===== v2.25.0: FSRS-6 (Free Spaced Repetition Scheduler, o do Anki; conta do ts-fsrs 5.4, open-spaced-repetition, pesos padrão).
   Estado {s: estabilidade em dias, d: dificuldade 1–10}; nota 1 errei | 2 difícil | 3 bom | 4 fácil; t = dias corridos desde a última
   revisão (0 = mesmo dia). ivl(s, ret) = dias até a chance de lembrar cair a `ret` (0,9 padrão). Usado pelos flashcards (Cards.next) e
   pela revisão das questões (Tec.rev). */
const FSRS = {
  W: [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542],
  dec() { const d = -this.W[20]; return { d, f: Math.exp(Math.log(0.9) / d) - 1 }; },
  R(t, s) { const { d, f } = this.dec(); return Math.pow(1 + f * t / s, d); }, /* chance de lembrar depois de t dias */
  ivl(s, ret = 0.9) { const { d, f } = this.dec(); return Math.min(36500, Math.max(1, Math.round(s / f * (Math.pow(ret, 1 / d) - 1)))); },
  d0(g) { return this.W[4] - Math.exp((g - 1) * this.W[5]) + 1; },
  init(g) { return { s: Math.max(this.W[g - 1], 0.1), d: clamp(this.d0(g), 1, 10) }; },
  /* próximo estado depois de responder g com t dias desde a última vez */
  step(st, g, t) {
    if (!st || !st.s) return this.init(g);
    const W = this.W, s = st.s, d = st.d, cl = (x) => clamp(x, 0.001, 36500); let ns;
    if (t <= 0) { const k = Math.pow(s, -W[19]) * Math.exp(W[17] * (g - 3 + W[18])); ns = cl(s * (g >= 2 ? Math.max(k, 1) : k)); }
    else { const r = this.R(t, s);
      if (g === 1) ns = clamp(s / Math.exp(W[17] * W[18]), 0.001, cl(W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14])));
      else ns = cl(s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1))); }
    const nd = d + (-W[6] * (g - 3)) * (10 - d) / 9;
    return { s: ns, d: clamp(W[7] * this.d0(4) + (1 - W[7]) * nd, 1, 10) };
  },
};
