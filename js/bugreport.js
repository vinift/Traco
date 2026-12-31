'use strict';
/* ===== v0.54 — Relatório de problema visual =====
   BugRec grava continuamente (leve) os últimos ~40 s do editor: gestos (pinça/rolagem) com os quadros lentos, mudanças de classe do #editor
   (escrevendo, tela cheia), barras visíveis/escondidas, memória de desenho (telas canvas) a cada segundo, tarefas longas, tamanho da janela
   e erros. Ao relatar (⋯ da nota → "Relatar problema visual" ou toque com 4 dedos) congela os últimos 30 s + o estado atual, pede uma frase
   e guarda em meta 'bugReports' (até 20). Lista em Configurações → Avançado → Diagnóstico com Compartilhar (.json) / Copiar / Excluir. */
const BugRec = {
  ev: [], KEEP: 40000, MAX: 900, _fr: null,
  BARS: [['topL', '.ch-topleft'], ['topR', '.ch-topright'], ['title', '.ch-title'], ['rail', '#rail'], ['sub', '#subrail'], ['hbar', '#hbar']],
  push(k, d) {
    const t = Date.now(); this.ev.push(Object.assign({ t, k }, d || {}));
    if (this.ev.length > this.MAX || (this.ev.length && t - this.ev[0].t > this.KEEP)) { const lim = t - this.KEEP; let i = 0; while (i < this.ev.length - 1 && (this.ev[i].t < lim || this.ev.length - i > this.MAX)) i++; this.ev.splice(0, i); }
  },
  /* v1.45.10: memória vista pelo Android (só no app nativo com APK novo): gfx = memória de desenho do app (a que enche e faz as barras
     piscarem), pss = total do app, livre = livre no aparelho, baixa = o sistema diz que está com pouca memória (todos em MB) */
  nmem() { try { if (typeof Native === 'undefined' || !Native.on || !TracoNative.memStat) return {}; const m = JSON.parse(TracoNative.memStat()); return m.t ? { gfx: m.gfx, pss: m.pss, livre: m.livre, baixa: m.baixa ? 1 : 0 } : {}; } catch (_) { return {}; } },
  /* v1.45.10: tela de desenho (canvas) descartada pelo navegador (memória da GPU acabou) — juntadas por 250 ms */
  lostAt(cv, back) { const k = cv.id || String(cv.className || 'canvas').split(' ')[0] || 'canvas', q = this._lq || (this._lq = {}); q[(back ? '+' : '-') + k] = (q[(back ? '+' : '-') + k] || 0) + 1; if (back) this.restoredN++; else this.lostN++; clearTimeout(this._lt); this._lt = setTimeout(() => { this.push('ctx', this._lq); this._lq = null; }, 250); },
  lostN: 0, restoredN: 0,
  edOpen() { return typeof Editor !== 'undefined' && !!Editor.note; },
  canvasMB() {
    const r = {}; let tot = 0;
    for (const c of document.querySelectorAll('canvas')) { if (!c.isConnected || c.width * c.height <= 1) continue; const mb = (c.width * c.height * 4) / 1048576, k = c.id || (c.className || 'canvas').split(' ')[0]; r[k] = (r[k] || 0) + mb; tot += mb; }
    for (const k in r) r[k] = Math.round(r[k] * 10) / 10; return { tot: Math.round(tot * 10) / 10, by: r };
  },
  /* barras: 1 = visível, 0 = escondida (opacidade ~0, display none, visibility hidden ou fora da tela) */
  bars() {
    let s = '';
    for (const [k, sel] of this.BARS) {
      const e = document.querySelector(sel); if (!e) { s += k + ':-,'; continue; }
      const cs = getComputedStyle(e), r = e.getBoundingClientRect(), vis = cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05 && r.width > 0 && r.bottom > 0 && r.top < innerHeight;
      s += k + ':' + (vis ? 1 : 0) + ',';
    }
    return s.slice(0, -1);
  },
  sample() {
    if (document.hidden || !this.edOpen()) return;
    const m = this.canvasMB(), ed = document.getElementById('editor');
    this.push('s', { ...this.nmem(), mb: m.tot, tiles: Editor.tiles ? Editor.tiles.size : null, z: Math.round(Editor.cam.z * 1000) / 1000, bars: this.bars(), cls: ed ? ed.className : '', heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null });
  },
  /* amostra com barra escondida SEM motivo (fora de "escrevendo"/tela cheia; o botão de sair da tela cheia não conta) */
  oddHidden(x) { return !/\b(writing|immersive)\b/.test(x.cls || '') && /:0/.test((x.bars || '').replace(/exit:\S+/, '')); },
  /* quadros durante o gesto (e 1,2 s depois, para pegar a inércia): intervalo máximo e quantos passaram de 50 ms */
  frames(on) {
    if (on) { this._frEnd = 0; if (this._fr) return; const f = this._fr = { n: 0, slow: 0, max: 0, last: performance.now(), t0: performance.now() };
      const loop = (now) => { if (this._fr !== f) return; const d = now - f.last; f.last = now; f.n++; if (d > 50) f.slow++; if (d > f.max) f.max = d; if (this._frEnd && now > this._frEnd) { this.push('fr', { ms: Math.round(now - f.t0), n: f.n, slow: f.slow, max: Math.round(f.max), bars: this.bars() }); this._fr = null; return; } requestAnimationFrame(loop); };
      requestAnimationFrame(loop); }
    else if (this._fr) this._frEnd = performance.now() + 1200;
  },
  init() {
    if (this._init || typeof Editor === 'undefined') return; this._init = true;
    const E = Editor, s0 = E.startGesture, e0 = E.endGesture;
    E.startGesture = function (...a) { const r = s0.apply(this, a); try { BugRec.push('g+', { n: this.gesture ? this.gesture.n : null, z: Math.round(this.cam.z * 1000) / 1000 }); BugRec.frames(true); } catch (_) {} return r; };
    E.endGesture = function (...a) { const g = this.gesture; const r = e0.apply(this, a); try { BugRec.push('g-', { max: g ? g.max : null, moved: g ? !!g.moved : null, z: Math.round(this.cam.z * 1000) / 1000, bars: BugRec.bars() }); BugRec.frames(false); } catch (_) {} return r; };
    const ed = document.getElementById('editor');
    if (ed) { let last = ed.className; new MutationObserver(() => { const c = ed.className; if (c === last) return; const a = new Set(last.split(' ')), b = new Set(c.split(' ')); last = c; BugRec.push('cls', { add: [...b].filter((x) => x && !a.has(x)).join(' '), rem: [...a].filter((x) => x && !b.has(x)).join(' ') }); }).observe(ed, { attributes: true, attributeFilter: ['class'] }); }
    try { new PerformanceObserver((l) => { for (const x of l.getEntries()) if (x.duration >= 80) this.push('long', { ms: Math.round(x.duration) }); }).observe({ type: 'longtask', buffered: false }); } catch (_) {}
    addEventListener('resize', () => this.push('rs', { w: innerWidth, h: innerHeight, vv: window.visualViewport ? [Math.round(visualViewport.width), Math.round(visualViewport.height)] : null }));
    document.addEventListener('visibilitychange', () => this.push('vis', { hidden: document.hidden }));
    addEventListener('error', (e) => this.push('err', { msg: String(e.message || e).slice(0, 200) }));
    addEventListener('unhandledrejection', (e) => this.push('err', { msg: String((e.reason && e.reason.message) || e.reason).slice(0, 200) }));
    setInterval(() => this.sample(), 1000);
    setTimeout(() => this.flush(), 20000); /* v2.38.2 */
    /* v2.38.2: com o bloqueio do lado da mão (S.sideBlock) os dedos daquele lado não entram no gesto do editor e o toque com 4 dedos nunca
       contava 4. Aqui conta os dedos direto do toque: 4 na folha, todos em até 0,3 s, com pelo menos um no lado bloqueado, sem arrastar e
       sem caneta por perto há 1 s (a palma apoiada enquanto escreve não conta). `four` = o editor não desfaz/refaz com os dedos livres. */
    let f = null; const op = { capture: true, passive: true };
    document.addEventListener('touchstart', (e) => {
      const now = performance.now(), n = e.touches.length; if (n === 1) { f = { t: now, ok: 0, p: new Map() }; this.four = 0; } if (!f) return;
      for (const x of e.changedTouches) f.p.set(x.identifier, [x.clientX, x.clientY]);
      if (n < 4 || f.ok || !this.edOpen() || !Store.settings.sideBlock || typeof Palm === 'undefined' || !Palm.sideIds.size || now - f.t > 300 || Editor.penDown || now - Editor.lastPenSeen < 1000) return;
      if ([...e.touches].every((x) => x.target && x.target.closest && x.target.closest('#stage'))) { f.ok = 1; this.four = now; }
    }, op);
    document.addEventListener('touchmove', (e) => { if (f && f.ok) for (const x of e.changedTouches) { const p = f.p.get(x.identifier); if (p && Math.hypot(x.clientX - p[0], x.clientY - p[1]) > 24) { f.ok = 0; return; } } }, op);
    document.addEventListener('touchend', (e) => { if (e.touches.length || !f) return; const g = f; f = null; if (g.ok && performance.now() - g.t < 800) this.capture('4 dedos'); }, op);
    document.addEventListener('touchcancel', () => { f = null; }, op);
  },
  /* v2.40.6: caderno de questões — o que está na tela e de onde veio cada uma, para achar a questão no PDF original sem depender do print */
  questoes() {
    try { const n = Editor.note, T = n && n.tec; if (!T || !T.q || typeof Tec === 'undefined') return undefined; const src = Tec.srcOfQ(T), z = Editor.cam.z, y0 = Editor.cam.y, y1 = y0 + Editor.H / z, out = [];
      n.pages.forEach((p, i) => { const o = Editor.layout[i]; if (!o || !p.pdf || o.y + p.h < y0 || o.y > y1) return; const idx = p.pdf.index;
        let nums = T.roll && T.built ? [Tec.rollNum(n, p)] : Object.keys(T.q).filter((k) => (T.q[k].top || T.q[k].nr || [])[0] === idx);
        for (const k of nums) { const q = k && T.q[k]; if (!q) continue; const S = (T.srcs || [])[src[k] ?? q.src], V = ((T.vis || {})[(q.top || [])[0]] || []).map((v) => [v[1] + 1, Math.round(v[2]), Math.round(v[3])]);
          out.push({ num: k, id: q.id, assunto: q.ass, banca: q.banca, gabarito: (T.gab || {})[k] ?? null, resposta: T.ans && T.ans[k] ? T.ans[k].a : null, noOriginal: q.on || null, pdf: S ? S.name : null, aula: S && S.kind === 'estr' ? S.note : undefined, recortes: V /* [página do PDF original, de, até] */, grupo: q.gid || undefined, tela: [Math.round((o.y - y0) * z), Math.round((o.y + p.h - y0) * z)] }); } });
      return { caderno: n.title, total: Object.keys(T.q).length, naTela: out }; } catch (e) { return { erro: String(e.message || e) }; }
  },
  /* v2.85.2 (relatos de 31/12, "Imagem sumindo"): cada imagem à vista: tamanho do arquivo aberto ('loading' = não abriu; null = nem pediu) e, na escrita nativa,
     a escala enviada ao Android (0 = não foi) e o envio em andamento */
  images() {
    try {
      const E = Editor, v = E.cam, vis = { x: v.x, y: v.y, w: E.W / v.z, h: E.H / v.z }, out = [], nat = E.natInkOn && E.natInkOn();
      E.note.pages.forEach((p, i) => { const o = E.layout[i]; if (!o || out.length > 11) return; for (const e of p.elements) { if (e.type !== 'image' || out.length > 11) continue; const b = elBBox(e); if (!rectsHit({ x: o.x + b.x, y: o.y + b.y, w: b.w, h: b.h }, vis)) continue;
        const bm = ImgCache.map.get(e.blobId) || null, id = oid(e), sp = nat && NatInk.spr.get(id), J = nat && NatInk.jobs && NatInk.jobs.get(id);
        out.push({ pag: i + 1, caixa: [b.x, b.y, b.w, b.h].map(Math.round), arquivo: bm && bm !== 'loading' ? bm.width + 'x' + bm.height : bm, enviada: nat ? (sp ? +sp.S.toFixed(2) : 0) : undefined, enviando: J ? J.i + '/' + J.P.length : undefined, falhas: (nat && NatInk._bad.get(id)) || undefined }); } });
      return out.length ? out : undefined;
    } catch (e) { return { erro: String(e.message || e) }; }
  },
  state() {
    const S = Store.settings, E = typeof Editor !== 'undefined' ? Editor : null, n = E && E.note, m = this.canvasMB(), mm = (q) => { try { return matchMedia(q).matches; } catch (_) { return null; } };
    return {
      versao: App.version, quando: new Date().toISOString(), ua: navigator.userAgent, memAparelho: navigator.deviceMemory || null,
      tela: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio, vv: window.visualViewport ? [Math.round(visualViewport.width), Math.round(visualViewport.height)] : null, modo: mm('(display-mode: fullscreen)') ? 'fullscreen' : mm('(display-mode: standalone)') ? 'standalone' : 'browser', safe: ['--sat', '--sar', '--sab', '--sal'].map((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim()) },
      nota: n ? { paginas: n.pages.length, pagina: E.currentPageIndex ? E.currentPageIndex() + 1 : null, modo: n.mode || 'pages', elementos: n.pages.reduce((a, p) => a + ((p.elements && p.elements.length) || 0), 0), pdf: n.pages.some((p) => !!p.pdf) } : null,
      editor: E && n ? { z: E.cam.z, cam: [Math.round(E.cam.x), Math.round(E.cam.y)], ferramenta: E.tool, classes: document.getElementById('editor').className, blocos: E.tiles ? E.tiles.size : null, dividida: !!(S.split && S.split.id) } : null,
      questoes: E ? this.questoes() : undefined,
      imagens: E && n ? this.images() : undefined, /* v2.85.2: imagens na tela: arquivo carregado? enviada ao Android? */
      memoria: Object.assign(m, { android: this.nmem(), paginaNativa: typeof NatPage !== 'undefined' && NatPage.on() ? Object.assign(NatPage.stat() || {}, { enviados: NatPage.sent, fila: NatPage._sq.length, apagar: NatPage._fq.length, nivelAtual: Editor._curLvl, reserva: Editor._fbLvl, afastado: Editor._ovLvl, completo: !!Editor._curDone }) : undefined, telasPerdidas: this.lostN, telasVoltaram: this.restoredN, canvases: document.querySelectorAll('canvas').length }), nos: document.getElementsByTagName('*').length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, barras: this.bars(),
      config: { zoomQuality: S.zoomQuality || 'eco', barSize: S.barSize, barScale: S.barScale, hideWhileWriting: S.hideWhileWriting !== false, writeHideSec: S.writeHideSec, lowLatency: !!S.lowLatency, palmGuard: S.palmGuard, palmSize: S.palmSize, palmZone: S.palmZone, hand: S.hand, theme: S.theme },
      erros: typeof readErrors === 'function' ? readErrors().slice(-10) : [],
      marcaTexto: typeof PdfText !== 'undefined' && PdfText._last ? PdfText._last : undefined, /* v1.18.1: última marcação grudada na escrita (palavras + traços em volta) */
      entradaAndroid: (() => { try { if (typeof Native === 'undefined' || !Native.on || !TracoNative.inputLog) return undefined; const now = Date.now(); return JSON.parse(TracoNative.inputLog()).map((l) => { const [t, k, x, y] = l.split(','); return [+t - now, k, +x, +y]; }).filter((x) => x[0] > -30000); } catch (_) { return undefined; } })(), /* v1.45.11: [ms antes do relatório, o que, x, y] em px do aparelho */
      tinta: typeof Native !== 'undefined' && Native.on ? Native.inkReport() : undefined, /* v1.2.3: últimos traços da tinta nativa × da página */
    };
  },
  /* dispara: congela os últimos 30 s e o estado, depois pergunta o que aconteceu */
  async capture(src) {
    if (this._open) return; this._open = true; try { await this._capture(src); } finally { this._open = false; }
  },
  async _capture(src) {
    this.sample(); const now = Date.now(), ev = this.ev.filter((x) => x.t >= now - 30000).map((x) => Object.assign({}, x, { t: x.t - now }));
    const rep = { id: uid(), at: now, src, desc: '', estado: this.state(), eventos: ev };
    /* v1.46.1: print da tela no app nativo, tirado ANTES da janela abrir (vai junto para o Drive e no Compartilhar) */
    const shotP = typeof Native !== 'undefined' && Native.on && typeof TracoNative !== 'undefined' && TracoNative.screenshot ? Promise.race([Native.ask('screenshot', 0.5), new Promise((r) => setTimeout(() => r({}), 4000))]).catch(() => ({})) : Promise.resolve({});
    const tr = ev.filter((x) => x.k === 'trim').length, cx = ev.filter((x) => x.k === 'ctx').length;
    const g = ev.filter((x) => x.k === 'fr'), slow = g.reduce((a, x) => a + x.slow, 0), hid = ev.filter((x) => x.k === 's' && this.oddHidden(x)).length;
    const ta = el('textarea', { class: 'br-desc', rows: 3, placeholder: 'O que você viu? (ex.: a barra da direita sumiu ao dar zoom)' });
    /* v2.38.2: o que ele escreve fica guardado enquanto digita (rascunho `draft`) e fechar sem querer (tocar fora, voltar, app fechado)
       não joga mais o texto fora: só "Descartar" apaga. Sem texto, fechar por fora continua descartando (4 dedos sem querer). */
    let dt = 0, q = Promise.resolve(); const draft = () => { rep.desc = ta.value.trim(); q = q.then(() => this.store(Object.assign({}, rep, { draft: 1 }))).catch((e) => logError(e, 'relatório')); };
    ta.addEventListener('input', () => { clearTimeout(dt); dt = setTimeout(draft, 400); });
    const ok = await openModal({ title: 'Relatar problema visual', body: el('div', { class: 'br-new' },
      el('p', {}, `Gravado: últimos 30 s (${ev.length} registros, ${g.length} gesto${g.length === 1 ? '' : 's'}, ${slow} quadro${slow === 1 ? '' : 's'} lento${slow === 1 ? '' : 's'}${hid ? `, barra escondida em ${hid} amostra${hid === 1 ? '' : 's'}` : ''}${tr ? `, ${tr} aviso${tr === 1 ? '' : 's'} de memória do Android` : ''}${cx ? ', telas de desenho perdidas' : ''}) + estado atual.`),
      ta, el('small', {}, 'Fica em Configurações → Avançado → Relatórios de problema, para compartilhar ou copiar.')),
      buttons: [{ label: 'Descartar', value: false }, { label: 'Salvar', cls: 'primary', value: true }] });
    clearTimeout(dt); rep.desc = ta.value.trim();
    if (ok === false || (!ok && !rep.desc)) { await q; await this.drop(rep.id); return; }
    draft(); await q; /* guarda já, sem esperar o print (até 4 s) */
    const sh = await shotP; if (sh && sh.jpg) rep.print = sh.jpg;
    try { await this.store(rep); } catch (e) { logError(e, 'relatório'); toast('Não deu para salvar o relatório. ' + whyMsg(e), 6000); return; }
    if (this.driveOn()) { toast('Relatório salvo. Enviando ao Drive…', 2600); this.toDrive(rep); }
    else toast('Relatório salvo. Fica em Configurações, Avançado', 2600);
  },
  async store(r) { const list = ((await DB.get('meta', 'bugReports')) || []).filter((x) => x.id !== r.id); list.unshift(r); await DB.put('meta', list.slice(0, 20), 'bugReports'); },
  async drop(id) { const list = (await DB.get('meta', 'bugReports')) || []; if (list.some((x) => x.id === id)) await DB.put('meta', list.filter((x) => x.id !== id), 'bugReports'); },
  /* v2.38.2: relatório dos últimos 7 dias que não chegou ao Drive (app fechado enquanto esperava o backup, internet caída) vai sozinho:
     20 s depois de abrir o app e no fim de cada backup (drive.js `_sync`). `_out` = enviando agora. */
  _out: new Set(),
  async flush() {
    if (this._fl || this._open || !this.driveOn() || !navigator.onLine) return; this._fl = true;
    try {
      const lim = Date.now() - 7 * 864e5;
      for (const r of (await DB.get('meta', 'bugReports')) || []) {
        if (r.drive === 'ok' || r.at < lim || this._out.has(r.id)) continue;
        if (r.draft) { delete r.draft; await this.store(r); }
        if (!(await this.toDrive(r, true))) break;
      }
    } catch (e) { logError(e, 'relatório'); } finally { this._fl = false; }
  },
  fname(r) { const d = new Date(r.at), f = (x) => String(x).padStart(2, '0'); return `traco-bug-${d.getFullYear()}-${f(d.getMonth() + 1)}-${f(d.getDate())}-${f(d.getHours())}${f(d.getMinutes())}${f(d.getSeconds())}-${String(r.id).slice(-4)}.json`; },
  /* v1.46.1: envio automático ao Google Drive (S.bugDrive, padrão ligado; só com o backup no Drive conectado) */
  driveOn() { return Store.settings.bugDrive !== false && typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth(); },
  async toDrive(r, quiet) {
    if (this._out.has(r.id)) return false; this._out.add(r.id);
    const { print, drive, draft, ...data } = r;
    try { await Drive.uploadReport(data, print); await this.mark(r.id, 'ok'); if (!quiet) toast('Relatório enviado ao Drive', 1800); return true; }
    catch (e) { logError(e, 'relatório ao Drive'); await this.mark(r.id, 'erro'); if (!quiet) toast('O relatório está salvo, mas não subiu ao Drive. O app tenta de novo sozinho', 5000); return false; }
    finally { this._out.delete(r.id); }
  },
  async mark(id, st) { const list = (await DB.get('meta', 'bugReports')) || []; const x = list.find((y) => y.id === id); if (x) { x.drive = st; await DB.put('meta', list, 'bugReports'); } },
  async share(r) {
    const txt = JSON.stringify(r, null, 1), file = new File([txt], this.fname(r), { type: 'application/json' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Traço — problema visual' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    downloadBlob(file, file.name);
  },
  async copy(r) { const { print, ...rest } = r; const txt = JSON.stringify(rest); /* v1.46.1: sem o print (texto grande demais para colar) */ try { await navigator.clipboard.writeText(txt); toast('Relatório copiado — cole na conversa', 2000); } catch (_) { openModal({ title: 'Relatório', wide: true, body: el('textarea', { style: { width: '100%', height: '300px' } }, txt), buttons: [{ label: 'Fechar', cls: 'primary' }] }); } },
  /* lista para as Configurações */
  listEl() {
    const box = el('div', { class: 'br-list' });
    const render = async () => {
      const list = (await DB.get('meta', 'bugReports')) || []; box.innerHTML = '';
      box.append(el('h4', { class: 'set-sub' }, 'Relatórios de problema visual'));
      box.append(UI.check('Enviar cada relatório ao Google Drive (Traço Notas › Relatórios de problema; precisa do backup no Drive conectado)', Store.settings.bugDrive !== false, (v) => { Store.settings.bugDrive = v; Store.saveSettings(); })); /* v1.46.1 */
      if (!list.length) { box.append(el('p', {}, 'Nenhum ainda. Na nota: ⋯ → "Relatar problema visual" ou toque com 4 dedos na hora em que notar algo.')); return; }
      for (const r of list) {
        const ev = r.eventos || [], slow = ev.filter((x) => x.k === 'fr').reduce((a, x) => a + x.slow, 0);
        box.append(el('div', { class: 'br-row' },
          el('div', { class: 'br-info' }, el('b', {}, new Date(r.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })), el('span', {}, r.desc || '(sem descrição)'), el('small', {}, `${slow} quadros lentos`)),
          el('div', { class: 'br-btns' },
            el('button', { class: 'btn', onclick: () => this.share(r) }, 'Compartilhar'),
            el('button', { class: 'btn', onclick: () => this.copy(r) }, 'Copiar'),
            el('button', { class: 'btn', title: 'Enviar ao Google Drive', onclick: async () => { if (!Drive.configured() || !Drive.hasAuth()) { toast('Conecte o backup no Drive primeiro', 2500); return; } toast('Enviando…', 1200); if (await this.toDrive(r)) render(); } }, r.drive === 'ok' ? 'No Drive' : 'Drive'),
            el('button', { class: 'btn ghost danger', onclick: async () => { const l = ((await DB.get('meta', 'bugReports')) || []).filter((x) => x.id !== r.id); await DB.put('meta', l, 'bugReports'); render(); } }, 'Excluir'))));
      }
    };
    render(); return box;
  },
};
BugRec.init();
/* v1.45.10: avisa quando o navegador descarta uma tela de desenho (contextlost) — liga em toda tela na 1ª vez que alguém pede o contexto */
(function () { try { const P = HTMLCanvasElement.prototype, g = P.getContext; P.getContext = function (t, o) { const c = g.call(this, t, o); if (c && !this._brw) { this._brw = 1; this.addEventListener('contextlost', () => BugRec.lostAt(this)); this.addEventListener('contextrestored', () => BugRec.lostAt(this, true)); } return c; }; } catch (_) {} })();
