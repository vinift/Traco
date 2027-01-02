'use strict';
/* ===== v1.0: ponte com o app nativo "Traço Nativo" (pasta android/) =====
   No navegador / no app atual (TWA) não existe window.TracoNative: Native.on = false e nada aqui muda o comportamento.
   No app nativo (WebView + partes nativas) a parte web continua vindo do site; o Android cuida de:
   • tinta ao vivo de baixa latência (camada nativa por cima da página, só enquanto a caneta escreve — Native.inkGo/inkClear);
   • login do Drive pela conta do Android (Native.driveToken; o login do site é bloqueado pelo Google dentro de apps);
   • compartilhar/salvar arquivos (navigator.share e downloadBlob trocados aqui), manter a tela acesa (navigator.wakeLock);
   • notificações e alarme do cronômetro (Native.notify/alarm — o alarme toca mesmo com o app fechado);
   • "Abrir com"/"Compartilhar" de PDFs e imagens (Native.inbox). */
const Native = {
  on: !!window.TracoNative,
  info: {},
  _n: 0, _wait: new Map(),
  init() {
    if (!this.on) return;
    try { this.info = JSON.parse(TracoNative.info()) || {}; } catch (_) { this.info = {}; }
    document.documentElement.classList.add('native');
    this.polyfill();
    /* v2.106.1: marca se o app está na tela; no próximo início diz se o Android o fechou na tela ou em segundo plano (TRACO-2) */
    try { this._was = JSON.parse(localStorage.getItem('traco-tela') || 'null'); } catch (_) { this._was = null; }
    const seen = () => { try { localStorage.setItem('traco-tela', JSON.stringify({ h: document.hidden ? 1 : 0, t: Date.now() })); } catch (_) {} };
    seen(); document.addEventListener('visibilitychange', seen);
    setTimeout(() => this.exits(), 1500);
  },
  /* v2.15.5: por que o app fechou da última vez (queda do código, falta de memória, travamento) → vai para os erros do Diagnóstico e dos relatórios */
  EXIT: { 2: 'fechado pelo sistema (sinal)', 3: 'falta de memória', 4: 'queda do app (erro)', 5: 'queda nativa', 6: 'travou (ANR)', 7: 'falha ao iniciar', 9: 'uso excessivo de recursos', 12: 'dependência caiu', 13: 'outro motivo', 14: 'congelado pelo sistema' },
  /* v2.106.1: o Android só entrega cada saída uma vez → lida uma vez por abertura e guardada (exits e fell usam a mesma) */
  _exits() { if (this._ex === undefined) this._ex = TracoNative.lastExit ? JSON.parse(TracoNative.lastExit() || '{}') : null; return this._ex; },
  exitBad(x) { return !!this.EXIT[x.motivo] && !/isolated not needed|SwipeUpClean/i.test(x.desc || ''); }, /* v2.26.2: SwipeUpClean = o usuário fechou o app nos recentes (HyperOS), TRACO-2; v2.23.1: processo auxiliar encerrado pelo Android em segundo plano = normal */
  /* v2.106.1: o app caiu de verdade desde `at`? true/false pelo registro do Android; null = não dá para saber (navegador, Android antigo) */
  fell(at) {
    if (!this.on) return null;
    try { const j = this._exits(); if (!j || !Array.isArray(j.saidas)) return null; return (!!j.crash && parseInt(j.crash, 10) >= at) || j.saidas.some((x) => x.at >= at && this.exitBad(x)); } catch (_) { return null; }
  },
  exits() {
    try { const j = this._exits(); if (!j) return;
      if (j.crash) { const [t, th, ...st] = String(j.crash).split('\n'); const e = new Error((st[0] || 'queda').slice(0, 280)); e.stack = st.slice(0, 6).join('\n'); logError(e, `app nativo fechou (${new Date(+t).toLocaleString('pt-BR')}, linha ${th})`); }
      for (const x of j.saidas || []) {
        if (!this.exitBad(x)) continue;
        const w = this._was, on = w && x.at >= w.t ? (w.h ? 'em segundo plano' : 'na tela') : '', sig = x.motivo === 2 && x.status ? ' ' + x.status : '';
        const er = new Error(`${this.EXIT[x.motivo]}${sig}${x.desc ? ' — ' + x.desc : ''} · memória ${x.pss} MB${on ? ' · app ' + on : ''}`);
        if (on && w.h && (x.motivo === 3 || (x.motivo === 2 && x.status === 9))) er.local = true; /* v2.106.1: o Android liberando memória com o app fora da tela = normal; fica só no registro do tablet (TRACO-2) */
        logError(er, `app nativo fechou (${new Date(x.at).toLocaleString('pt-BR')})`);
      }
    } catch (e) { logError(e, 'lastExit'); }
  },
  /* v1.88: cor do fundo da abertura — o Android guarda e usa na próxima vez que o app abre (sem tela branca) */
  bootBg() { try { if (!TracoNative.bootBg) return; const c = getComputedStyle(document.documentElement).getPropertyValue('--home').trim(); if (/^#[0-9a-f]{6}$/i.test(c)) TracoNative.bootBg(c); } catch (_) {} },
  /* chamada com resposta: o Android responde com Native._cb(id, json) */
  ask(fn, ...args) { return new Promise((res) => { const id = ++this._n; this._wait.set(id, res); if (fn === 'driveAuth' && !args[0]) setTimeout(() => this._cb(id, { error: 'sem resposta do Android' }), 20000); /* renovação silenciosa não pode travar o backup */ try { TracoNative[fn](id, ...args); } catch (e) { this._wait.delete(id); res({ error: e.message }); } }); },
  _cb(id, s) { const w = this._wait.get(id); if (!w) return; this._wait.delete(id); let r; try { r = typeof s === 'string' ? JSON.parse(s) : s; } catch (_) { r = { error: String(s) }; } w(r || {}); },
  /* avisos do Android (notificação tocada, arquivo recebido…) — esperam o app terminar de abrir */
  _ev(type, data) {
    const ready = () => typeof Store !== 'undefined' && Store.settings && typeof StudyTimer !== 'undefined';
    if (!ready()) { setTimeout(() => this._ev(type, data), 400); return; }
    try {
      if (type === 'timer') StudyTimer.onSysAction(data);
      else if (type === 'inbox') this.inbox();
      else if (type === 'btm') Bt.take(data); else if (type === 'bt') Bt.ev(data); /* v2.99.0 */
      else if (type === 'trim' && typeof BugRec !== 'undefined') BugRec.push('trim', { nivel: +data, ...BugRec.nmem() }); /* v1.45.10 */
    } catch (e) { console.warn('nativo', type, e); }
  },

  /* ---- tinta nativa ---- */
  inkOk() { return this.on && !!this.info.ink && !!(Store.settings && Store.settings.nativeInk !== false); },
  /* começa a tinta do traço atual (o Android já guardou os pontos desde que a caneta encostou). Devolve o id ou 0 (= a web desenha). */
  inkGo(ed, a) {
    try {
      const z = ed.cam.z, r = ed.stage.getBoundingClientRect(); let cl = [r.left, r.top, r.right, r.bottom];
      if (!a.inf) { const o = ed.layout[a.pi], pg = ed.note.pages[a.pi]; const x1 = r.left + (o.x - ed.cam.x) * z, y1 = r.top + (o.y - ed.cam.y) * z; cl = [Math.max(cl[0], x1), Math.max(cl[1], y1), Math.min(cl[2], x1 + pg.w * z), Math.min(cl[3], y1 + pg.h * z)]; }
      const S = Store.settings;
      return TracoNative.inkGo(JSON.stringify({ color: a.color, w: a.width * z, pen: a.pen, sens: S.pressureSens ?? 0.6, stab: a.stab ?? 10, dpr: devicePixelRatio || 1, clip: cl, pred: S.inkPredict !== false }) /* v2.15.4: ligada de novo (o usuário gostou; as linhas eram a emenda dos blocos, PageView) */) | 0;
    } catch (e) { console.warn('tinta nativa', e); return 0; }
  },
  /* v1.43.2: no fim do traço, adota os pontos que o Android desenhou (mesmo filtro da web), se o começo bate com o da página.
     O WebView às vezes entrega menos amostras à página e o traço gravado saía diferente da tinta ("mudava de formato"). */
  inkAdopt(ed, a) {
    try {
      if (!a.nat || !TracoNative.inkPts || a.snap || !a.pts.length) return false;
      const j = TracoNative.inkPts(a.nat); if (!j) return false; const o = JSON.parse(j), N = o.pts; if (!N || N.length < 6) return false;
      const z = ed.cam.z, r = ed.stage.getBoundingClientRect(), L = ed.layout[a.pi]; if (!L) return false;
      const lx = (X) => (X - r.left) / z + ed.cam.x - L.x, ly = (Y) => (Y - r.top) / z + ed.cam.y - L.y;
      const P = []; for (let i = 0; i + 2 < N.length; i += 3) P.push(lx(N[i]), ly(N[i + 1]), N[i + 2]);
      if (P.length < a.pts.length * 0.8 || Math.hypot(P[0] - a.pts[0], P[1] - a.pts[1]) * z > 3) return false; /* não é o mesmo traço */
      a.pts = P; if (o.raw) a.raw = { x: lx(o.raw[0]), y: ly(o.raw[1]) };
      return true;
    } catch (e) { console.warn('tinta: pontos do Android', e); return false; }
  },
  /* v1.2.3: diagnóstico — os últimos traços como a página gravou (px CSS da tela) para comparar com os que o Android desenhou */
  inkLog: [],
  inkNote(ed, a, el) {
    try {
      const z = ed.cam.z, r = ed.stage.getBoundingClientRect(), o = ed.layout[a.pi], P = el.pts, out = [];
      for (let i = 0; i < P.length; i += 3) out.push(Math.round((r.left + (o.x + P[i] - ed.cam.x) * z) * 10) / 10, Math.round((r.top + (o.y + P[i + 1] - ed.cam.y) * z) * 10) / 10);
      if (out.length >= 2 && TracoNative.inkEnd) TracoNative.inkEnd(a.nat, out[out.length - 2], out[out.length - 1]); /* v1.2.5: o Android termina a tinta exatamente aqui */
      this.inkLog.push({ id: a.nat, z: Math.round(z * 1000) / 1000, stab: a.stab, pen: a.pen, w: Math.round(a.width * z * 100) / 100, pts: out }); if (this.inkLog.length > 5) this.inkLog.shift();
    } catch (e) { console.warn('tinta: diagnóstico', e); }
  },
  inkReport() {
    let nat = []; try { nat = JSON.parse(TracoNative.inkDebug ? TracoNative.inkDebug() : '[]') || []; } catch (_) { nat = 'sem dados (APK antigo?)'; }
    const cmp = [];
    if (Array.isArray(nat)) for (const w of this.inkLog) {
      const n = nat.find((x) => x.id === w.id); if (!n || !n.pts || n.pts.length < 2) { cmp.push({ id: w.id, nativo: 'não achado' }); continue; }
      const W = w.pts, N = n.pts, near = (x, y, A) => { let b = 1e9, bi = 0; for (let i = 0; i < A.length; i += 2) { const d = Math.hypot(A[i] - x, A[i + 1] - y); if (d < b) { b = d; bi = i; } } return [b, bi]; };
      let sum = 0, mx = 0, sdx = 0, sdy = 0, k = 0; for (let i = 0; i < W.length; i += 2) { const [d, j] = near(W[i], W[i + 1], N); sum += d; mx = Math.max(mx, d); sdx += W[i] - N[j]; sdy += W[i + 1] - N[j + 1]; k++; }
      const r1 = (v) => Math.round(v * 10) / 10;
      cmp.push({ id: w.id, pontosPagina: W.length / 2, pontosNativo: N.length / 2, mediaDist: r1(sum / k), maxDist: r1(mx), desvioMedio: [r1(sdx / k), r1(sdy / k)],
        inicio: [r1(W[0] - N[0]), r1(W[1] - N[1])], fim: [r1(W[W.length - 2] - N[N.length - 2]), r1(W[W.length - 1] - N[N.length - 1])] });
    }
    return { comparacao: cmp, pagina: this.inkLog, nativo: nat };
  },
  /* v2.76.3 (relato "ponto ficando depois de apagar"): traço que não vai ser gravado (rabisco que apagou, toque aceito). Se o traço anterior sai da tela
     com este já começado, o Android copia o começo deste para a camada guardada (InkView.multi), e tirar um traço ainda "terminando" só limpa a camada
     da frente: sobrava o ponto. Dizer onde ele termina põe o traço na camada guardada, e o inkClear de sempre a refaz sem ele */
  inkDrop(ed, a) {
    try {
      const P = a.pts, n = P.length, o = ed.layout[a.pi]; if (!a.nat || n < 3 || !o || !TracoNative.inkEnd) return;
      const z = ed.cam.z, r = ed.stage.getBoundingClientRect(); TracoNative.inkEnd(a.nat, r.left + (o.x + P[n - 3] - ed.cam.x) * z, r.top + (o.y + P[n - 2] - ed.cam.y) * z);
    } catch (e) { console.warn('tinta nativa', e); }
  },
  inkClear(ids) { if (!this.on) return; try { TracoNative.inkClear(Array.isArray(ids) ? ids.join(',') : String(ids)); } catch (_) {} },

  /* ---- arquivos para fora (compartilhar / salvar em Downloads) ---- */
  b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); },
  async put(blob, name) {
    const id = TracoNative.fileBegin(name || 'arquivo', blob.type || 'application/octet-stream'), CH = 3 * 256 * 1024;
    if (blob.size > CH && typeof Pack !== 'undefined' && Pack.ok()) { try { const N = 3 * 64 * 1024; let nx = Pack.b64(blob, 0, N); /* v2.64.0: o worker lê e codifica; a tela só entrega pedaços pequenos ao Android (o próximo já vem vindo) */
      for (let o = 0; o < blob.size; o += N) { const s = await nx; nx = o + N < blob.size ? Pack.b64(blob, o + N, N) : null; if (nx) nx.catch(() => {}); TracoNative.fileChunk(id, s); await new Promise((r) => setTimeout(r, 0)); } return id; } catch (e) { if (Pack.ok()) throw e; return this.put(blob, name); } }
    for (let o = 0; o < blob.size; o += CH) TracoNative.fileChunk(id, this.b64(new Uint8Array(await blob.slice(o, o + CH).arrayBuffer()))), blob.size > CH && await new Promise((r) => setTimeout(r, 0)); /* v2.40.5: entre um pedaço e outro a tela anda */
    return id;
  },
  async share(files, title) { const ids = []; for (const f of files) ids.push(await this.put(f, f.name)); const err = TracoNative.shareFiles(ids.join(','), title || ''); if (err) throw new Error(err); },
  async save(blob, name) { const id = await this.put(blob, name); const err = TracoNative.saveFile(id); if (err) { toast('Não deu para salvar: ' + err, 4000); return false; } toast('Salvo em Downloads: ' + name, 2600); return true; },
  polyfill() {
    const me = this;
    try {
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d) => !!(d && ((d.files && d.files.length) || d.text || d.url)) });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (d = {}) => {
        if (d.files && d.files.length) return me.share(d.files, d.title);
        const err = TracoNative.shareText([d.text, d.url].filter(Boolean).join('\n'), d.title || ''); if (err) throw new Error(err);
      } });
    } catch (e) { console.warn('share', e); }
    try { downloadBlob = (blob, name) => { me.save(blob, name); }; } catch (e) { console.warn('downloadBlob', e); }
    try { /* manter a tela acesa (cronômetro) */
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => {
        TracoNative.keepScreen(true); const s = new EventTarget(); s.released = false;
        s.release = async () => { if (s.released) return; s.released = true; TracoNative.keepScreen(false); s.dispatchEvent(new Event('release')); };
        return s;
      } } });
    } catch (e) { console.warn('wakeLock', e); }
  },

  /* ---- notificações e alarme do cronômetro ---- */
  notifyOk() { try { return this.on && TracoNative.notifyOk(); } catch (_) { return false; } },
  notifyAsk() { try { TracoNative.notifyAsk(); } catch (_) {} },
  notify(tag, title, o = {}) { try { TracoNative.notify(tag, title, o.body || '', JSON.stringify({ silent: !!o.silent, sticky: !!o.requireInteraction, actions: (o.actions || []).map((x) => [x.action, x.title]) })); } catch (e) { console.warn('notificação', e); } },
  notifyClose(tag) { try { TracoNative.notifyCancel(tag); } catch (_) {} },
  /* alarme marcado no Android: toca na hora mesmo com o app fechado (at = 0 desmarca) */
  alarm(at, title, body) { try { if (at > Date.now()) TracoNative.alarmAt(at, title, body || ''); else TracoNative.alarmCancel(); } catch (_) {} },

  /* ---- Drive: chave de acesso pela conta do Android ---- */
  async driveToken(interactive) {
    const r = await this.ask('driveAuth', !!interactive);
    if (r && r.token) return r.token;
    const err = new Error(r && r.error === 'needAuth' ? 'Precisa conectar' : 'Login do Google: ' + ((r && r.error) || 'falhou')); if (r && r.error === 'needAuth') err.needAuth = true; throw err;
  },

  /* ---- PDFs recebidos pelo "Abrir com" / "Compartilhar" ---- */
  async inbox() {
    let list = []; try { list = JSON.parse(TracoNative.inbox()) || []; } catch (_) {} const imgs = []; /* v2.55.1: imagens compartilhadas juntas → uma janela só */
    for (const f of list) {
      try {
        const res = await fetch(new URL('__native/inbox/' + encodeURIComponent(f.id), location.origin + location.pathname.replace(/[^/]*$/, '')));
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const b = await res.blob(); TracoNative.inboxDone(f.id);
        const F = new File([b], f.name || 'documento.pdf', { type: f.mime || b.type || 'application/pdf' }); if (ImgPage.isImg(F)) imgs.push(F); else await PdfOpen.open(F);
      } catch (e) { console.warn('recebido', e); toast('Não deu para abrir o arquivo recebido. ' + whyMsg(e), 4000); try { TracoNative.inboxDone(f.id); } catch (_) {} }
    }
    if (imgs.length) await PdfOpen.open(imgs.length > 1 ? imgs : imgs[0]);
  },
  appUpdate() { try { TracoNative.openExternal('https://github.com/vinift/Traco/releases/latest/download/traco-nativo.apk'); } catch (_) {} },
};
window.Native = Native; /* v1.0.2: o Android chama window.Native._cb/_ev — const global não fica em window (sem isto a resposta do login nunca chegava) */
Native.init();
