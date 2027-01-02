'use strict';
/* ===== Backup automático no Google Drive (OAuth por redirecionamento + API REST v3) ===== */
const Drive = {
  token: null, exp: 0, state: 'off', msg: '', running: false, again: false,
  SCOPE: 'https://www.googleapis.com/auth/drive.file',
  FOLDER: 'Traço Notas',
  get cfg() { return (Store.settings && Store.settings.drive) || {}; }, /* v0.58.3: voltar ao app antes do Store.init terminar dava "Cannot read properties of null (reading 'drive')" */
  redirectUri() { return location.origin + location.pathname; },
  canUse() { return location.protocol === 'https:' || location.hostname === 'localhost'; },
  native() { return typeof Native !== 'undefined' && Native.on; }, /* v1.0: app nativo — login pela conta do Android, sem Client ID */
  configured() { return !!((this.cfg.clientId || this.native()) && this.cfg.enabled) && !(typeof DB !== 'undefined' && DB.mem); }, /* v1.89.6: sem o banco do aparelho (só memória), nada de backup */
  hasAuth() { return !!(this.cfg.refreshToken || (this.token && Date.now() < this.exp) || (this.native() && this.cfg.enabled && this.cfg.nativeAuth)); },

  setStatus(state, msg = '') {
    this.state = state; this.msg = msg;
    const labels = { off: 'Drive desligado', need: 'Toque para conectar', ok: 'Salvo no Drive', busy: 'Sincronizando…', pending: 'Aguardando envio', err: 'Erro no backup' };
    for (const id of ['libSync', 'edSync']) {
      const p = document.getElementById(id); if (!p) continue;
      if (id === 'libSync' && state !== 'err' && state !== 'need') { this.cloud(p, state, labels[state], msg); continue; } p._sy = null;
      p.className = 'sync-pill ' + ({ ok: 'ok', busy: 'busy', err: 'err', need: 'err' }[state] || '') + (id === 'edSync' ? ' small' : '');
      const pg = state === 'busy' && this.pg && this.pg.total ? this.pg : null, sub = pg && pg.sub != null ? pg.sub : null;
      const pct = pg ? Math.min(100, Math.round(((pg.done + (sub || 0) / 100) / pg.total) * 100)) : 0; // barra: progresso geral
      const step = pg ? `${Math.min(pg.done + 1, pg.total)}/${pg.total}` : '';
      const txt = pg ? (pg.label ? `${step}: ${pg.label}` : `Enviando ${step}`) : labels[state];
      p.innerHTML = icon(state === 'off' ? 'cloudOff' : state === 'ok' ? 'check' : state === 'busy' ? 'refresh' : 'cloud') + `<span class="txt">${esc(txt)}</span>` + (pg ? `<span class="pct">${sub != null ? sub : pct}%</span><i class="sbar"><i style="width:${pct}%"></i></i>` : '');
      p.classList.toggle('prog', !!pg);
      if (state === 'busy') { const ic = p.querySelector('svg'); if (ic) ic.style.animationDelay = -(performance.now() % 1200) + 'ms'; } /* v0.48.1: o ícone é recriado a cada atualização do progresso — continua o giro de onde estava (antes recomeçava e parecia voltar) */
      p.title = (pg ? txt + ` (${pct}%)` + (pg.label ? '\n' + pg.label : '') : labels[state]) + (msg ? ' — ' + msg : '') + (this.cfg.lastSync ? '\nÚltimo backup: ' + new Date(this.cfg.lastSync).toLocaleString('pt-BR') : '');
    }
  },
  /* v2.81.0: na tela inicial, só a nuvem: ✓ salvo, relógio esperando, seta subindo + anel enviando, riscada desligado. Precisa de atenção (erro, conectar) = a pílula com texto.
     O desenho só é refeito quando o estado muda (o anel anda por fora), senão a seta recomeçava a cada passo do envio. */
  CLOUD: 'M17.500 19H9a7 7 0 1 1 6.700-9h1.800a4.500 4.500 0 1 1 0 9Z',
  cloud(p, state, label, msg) {
    const pg = state === 'busy' && this.pg && this.pg.total ? this.pg : null, f = pg ? Math.min(1, (pg.done + (pg.sub || 0) / 100) / pg.total) : 0;
    if (p._sy !== state) { p._sy = state; p.className = 'sync-pill sy ' + state; const in_ = { ok: '<path d="m9.300 14 2 2 3.600-3.800"/>', pending: '<path d="M12 11.300V14l1.800 1.200"/>', busy: '<path class="sy-a" d="M12 16.500v-5M9.800 13.500l2.200-2.200 2.200 2.200"/>' }[state] || '<path d="m3 3 18 18"/>';
      p.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${this.CLOUD}"/>${in_}</svg>` + (state === 'busy' ? '<svg class="sy-r" viewBox="0 0 42 42" aria-hidden="true"><circle class="t" cx="21" cy="21" r="19"/><circle class="p" cx="21" cy="21" r="19" pathLength="100"/></svg>' : ''); }
    const c = p.querySelector('.sy-r .p'); if (c) c.style.strokeDashoffset = 100 - Math.round(f * 100);
    p.title = 'Backup no Google Drive: ' + (pg && pg.label ? `${Math.round(f * 100)}%, ${pg.label}` : label) + (msg ? ', ' + msg : ''); p.setAttribute('aria-label', p.title); p.setAttribute('role', 'button');
  },
  refreshStatus() {
    if (!this.configured()) return this.setStatus('off');
    if (!this.hasAuth()) return this.setStatus('need');
    const d = Store.dirty; const pend = Object.keys(d.notes).length + Object.keys(d.blobs).length + Object.keys(d.deleted).length + (d.lib ? 1 : 0);
    this.setStatus(pend ? 'pending' : 'ok');
  },
  pillMenu(anchor, noteId) {
    if (!this.configured()) return openSettings('drive');
    if (!this.hasAuth()) return this.connect();
    const fid = !noteId && window.Library && Library.folder ? Library.folder : null;
    const where = noteId ? 'Abrir esta nota no Google Drive' : fid ? 'Abrir esta pasta no Google Drive' : 'Abrir "Traço Notas" no Google Drive';
    const st = { ok: 'Tudo salvo no Drive', busy: 'Sincronizando…', pending: 'Alterações aguardando envio', err: 'Erro no último backup', need: 'Precisa conectar' }[this.state] || '';
    menu(anchor, [
      { label: where, icon: 'external', run: () => (noteId ? this.openInDrive(noteId) : this.openFolderInDrive(fid)) },
      { label: 'Fazer backup agora', icon: 'refresh', run: () => this.sync(true) },
      '-',
      { label: st + (this.cfg.lastSync ? ', ' + fmtDate(this.cfg.lastSync) : ''), icon: this.state === 'ok' ? 'check' : 'cloud', run: () => openSettings('drive') },
    ]);
  },
  openUrl(id) { const u = 'https://drive.google.com/drive/folders/' + id; const w = window.open(u, '_blank'); if (!w) location.href = u; },
  openInDrive(noteId) {
    const e = this.entry('d:' + noteId);
    if (e) return this.openUrl(e.id);
    toast('Esta nota ainda não foi enviada ao Drive — fazendo backup agora…', 3000); this.sync(true).then(() => { const e2 = this.entry('d:' + noteId); if (e2) this.openUrl(e2.id); });
  },
  openFolderInDrive(folderId) {
    const e = folderId ? this.entry('f:' + folderId) : null; const id = e ? e.id : this.cfg.folderId;
    if (id) return this.openUrl(id);
    toast('A pasta ainda não está no Drive — fazendo backup agora…', 3000); this.sync(true).then(() => { const e2 = folderId ? this.entry('f:' + folderId) : null; const id2 = e2 ? e2.id : this.cfg.folderId; if (id2) this.openUrl(id2); });
  },

  /* ---- OAuth ---- */
  b64url(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  async connect() {
    if (this.native()) { /* v1.0: conta do Android (o Google bloqueia o login do site dentro de apps) */
      this.lastErr = '';
      try { this.token = await Native.driveToken(true); this.exp = Date.now() + 55 * 60000; this.persistTok(); this.cfg.enabled = true; this.cfg.nativeAuth = true; Store.saveSettings.flush(); this.refreshStatus(); toast('Google Drive conectado ✓'); setTimeout(() => this.sync(true), 500); return true; }
      catch (e) { this.lastErr = e.message; toast(whyMsg(e), 8000); return false; } /* v1.0.1: o erro também aparece nas Configurações */
    }
    if (!this.cfg.clientId) { toast('Informe o Client ID nas configurações'); return openSettings('drive'); }
    if (!this.canUse()) { toast('O Drive só funciona com o app hospedado em https'); return; }
    if (typeof Editor !== 'undefined' && Editor.note) await Editor.saveNow();
    const state = uid() + uid();
    const verifier = this.b64url(crypto.getRandomValues(new Uint8Array(48)));
    const useCode = !!this.cfg.clientSecret;
    await DB.put('meta', { state, verifier, useCode, back: typeof Editor !== 'undefined' && Editor.note ? Editor.note.id : null }, 'oauth');
    const p = new URLSearchParams({ client_id: this.cfg.clientId, redirect_uri: this.redirectUri(), scope: this.SCOPE, state, include_granted_scopes: 'true', response_type: useCode ? 'code' : 'token' });
    if (useCode) {
      const ch = this.b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
      p.set('access_type', 'offline'); p.set('prompt', 'consent'); p.set('code_challenge', ch); p.set('code_challenge_method', 'S256');
    }
    location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p.toString();
  },
  async handleRedirect() { // chamado na inicialização; retorna id de nota para reabrir
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1));
    const state = q.get('state') || h.get('state'); if (!state) return null;
    const saved = await DB.get('meta', 'oauth'); history.replaceState(null, '', this.redirectUri());
    if (!saved || saved.state !== state) { toast('Resposta de login inválida, tente novamente'); return null; }
    await DB.del('meta', 'oauth');
    const err = q.get('error') || h.get('error'); if (err) { toast('Login no Google cancelado: ' + err); return saved.back; }
    try {
      if (h.get('access_token')) { this.token = h.get('access_token'); this.exp = Date.now() + (+h.get('expires_in') - 60) * 1000; this.persistTok(); }
      else if (q.get('code')) {
        const r = await this.tokenReq({ code: q.get('code'), grant_type: 'authorization_code', redirect_uri: this.redirectUri(), code_verifier: saved.verifier });
        if (r.refresh_token) this.cfg.refreshToken = r.refresh_token;
      }
      this.cfg.enabled = true; Store.saveSettings.flush();
      toast('Google Drive conectado ✓'); setTimeout(() => this.sync(true), 500);
    } catch (e) { console.error(e); toast('Não deu para conectar. ' + whyMsg(e), 5000); }
    return saved.back;
  },
  async tokenReq(params) {
    const body = new URLSearchParams({ client_id: this.cfg.clientId, ...(this.cfg.clientSecret ? { client_secret: this.cfg.clientSecret } : {}), ...params });
    const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error_description || j.error || res.status);
    this.token = j.access_token; this.exp = Date.now() + ((j.expires_in || 3600) - 60) * 1000; this.persistTok();
    return j;
  },
  /* a chave de acesso (vale ~1 h) fica guardada no aparelho: o backup em segundo plano e o app reaberto continuam sem pedir login */
  persistTok() { DB.put('meta', { token: this.token, exp: this.exp }, 'driveTok').catch(() => {}); },
  async loadTok() { if (this.token && Date.now() < this.exp) return; try { const t = await DB.get('meta', 'driveTok'); if (t && t.exp > Date.now()) { this.token = t.token; this.exp = t.exp; } } catch (_) {} },
  /* v1.50: ler PDFs do Drive inteiro (botão "Do Drive" ao importar), sempre atualizado — o seletor do Android mostra a lista
     guardada pelo app do Drive. Escopo drive.readonly pedido só aqui (Bridge.driveAuthRead), chave separada da do backup. */
  canPick() { return this.native() && typeof TracoNative !== 'undefined' && typeof TracoNative.driveAuthRead === 'function'; },
  async readToken(fresh) {
    if (!fresh && this._rt && Date.now() < this._rtExp) return this._rt;
    const r = await Native.ask('driveAuthRead', true);
    if (!r || !r.token) throw new Error('Login do Google: ' + ((r && r.error) || 'falhou'));
    this._rt = r.token; this._rtExp = Date.now() + 50 * 60000; return r.token;
  },
  async readFetch(url, retry = true) {
    const tok = await this.readToken();
    const res = await fetch(url, { headers: { Authorization: 'Bearer ' + tok } });
    if (res.status === 401 && retry) { try { await Native.ask('driveForget', tok); } catch (_) {} this._rt = null; return this.readFetch(url, false); }
    if (!res.ok) throw new Error('Drive ' + res.status);
    return res;
  },
  async listPdfs(text) {
    let q = "mimeType = 'application/pdf' and trashed = false";
    if (text) q += " and name contains '" + text.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    const u = 'https://www.googleapis.com/drive/v3/files?' + new URLSearchParams({ q, orderBy: 'modifiedTime desc', pageSize: '60', fields: 'files(id,name,size,modifiedTime,createdTime)', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
    return (await (await this.readFetch(u)).json()).files || [];
  },
  async fetchPdf(f) {
    const b = await (await this.readFetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(f.id) + '?alt=media&supportsAllDrives=true')).blob();
    return new File([b], f.name || 'documento.pdf', { type: 'application/pdf' });
  },
  async getToken() {
    if (this.token && Date.now() < this.exp) return this.token;
    await this.loadTok(); if (this.token && Date.now() < this.exp) return this.token;
    if (this.native() && this.cfg.nativeAuth) { /* v1.0: renova sem tela pela conta do Android */
      try { this.token = await Native.driveToken(false); this.exp = Date.now() + 55 * 60000; this.persistTok(); return this.token; }
      catch (e) { if (e.needAuth) { this.cfg.nativeAuth = false; Store.saveSettings(); } throw e; }
    }
    if (this.cfg.refreshToken) {
      try { await this.tokenReq({ refresh_token: this.cfg.refreshToken, grant_type: 'refresh_token' }); return this.token; }
      catch (e) { if (/invalid_grant/i.test(e.message)) { delete this.cfg.refreshToken; Store.saveSettings(); } throw e; }
    }
    const err = new Error('Precisa conectar'); err.needAuth = true; throw err;
  },
  disconnect() {
    const t = this.cfg.refreshToken || this.token;
    if (t) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t), { method: 'POST' }).catch(() => {});
    delete this.cfg.refreshToken; this.cfg.nativeAuth = false; this.token = null; this.exp = 0; this.cfg.enabled = false; this.cfg.folderId = null; Store.saveSettings();
    this.refreshStatus();
  },

  /* ---- API ---- */
  async api(method, url, { body, headers = {}, raw = false, signal } = {}, retry = true) {
    const tok = await this.getToken();
    let res;
    for (let k = 0; ; k++) { // internet instável: tenta de novo (3×) antes de desistir
      try { res = await fetch(url, { method, body, signal, headers: { Authorization: 'Bearer ' + tok, ...headers } }); break; }
      catch (e) { const safe = method !== 'POST' || /uploadType=resumable/.test(url); if (!safe || k >= 2 || !navigator.onLine) throw e; await sleep(1500 * (k + 1)); } // criar arquivo (POST) não repete: evitaria cópia dupla
    }
    if (res.status === 401 && retry) {
      if (this.native() && tok) { try { await Native.ask('driveForget', tok); } catch (_) {} } /* v1.3.1: senão o Android devolve a mesma chave vencida */
      this.token = null; this.exp = 0; this.persistTok(); return this.api(method, url, { body, headers, raw, signal }, false);
    }
    if (!res.ok) { const t = await res.text(); const e = new Error(`Drive ${res.status}: ${t.slice(0, 200)}`); e.status = res.status; e.why = (t.match(/"reason":\s*"(\w+)"/) || [])[1]; throw e; }
    return raw ? res : res.status === 204 ? null : res.json();
  },
  async ensureFolder() { // pasta raiz "Traço Notas"
    if (this.cfg.folderId) {
      try { const f = await this.api('GET', `https://www.googleapis.com/drive/v3/files/${this.cfg.folderId}?fields=id,trashed`); if (!f.trashed) return this.cfg.folderId; } catch (e) { if (e.status !== 404) throw e; }
    }
    const q = encodeURIComponent(`name='${this.FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
    const l = await this.api('GET', `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&spaces=drive`);
    let id = l.files && l.files[0] && l.files[0].id;
    if (!id) id = (await this.createFolder(this.FOLDER, null, { traco: 'root' })).id;
    this.cfg.folderId = id; Store.saveSettings(); return id;
  },
  createFolder(name, parent, appProperties) {
    return this.api('POST', 'https://www.googleapis.com/drive/v3/files?fields=id', { body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}), appProperties }), headers: { 'Content-Type': 'application/json' } });
  },
  /* v2.32: antes de criar uma pasta, usa a de mesmo nome que já existe naquele lugar (senão um app reinstalado ou restaurado fazia outra
     árvore igual ao lado). Só adota a que não é de outra coisa: nem de outra chave do mapa, nem marcada com outra pasta/nota que existe. */
  /* v2.45 (relato de 25/12: "duplicações novamente no Drive"; pastas vazias repetidas de 22 e 23/12). Brechas fechadas:
     • a própria pasta em uso ficava fora da procura (estava em `used`): um 404 passageiro do Google criava outra;
     • procura que falhou (erro 403/500) criava assim mesmo: agora o envio para e tenta de novo depois;
     • a pasta da nota só valia com a marca dela, que outro app (o do navegador, com a mesma conta) não enxerga: agora vale pelo nome, se for a única. */
  async folderFor(name, parent, props, key) {
    const used = new Set(Object.entries(Store.driveMap).filter(([k]) => k !== key).map(([, v]) => (typeof v === 'string' ? v : v && v.id))), own = key && this.entry(key), F = props.folderId, N = props.noteId, DIR = `mimeType='application/vnd.google-apps.folder'`;
    const one = N && Object.values(Store.heads).filter((h) => { const n = N && Store.heads[N]; return n && safeName(h.title) === name && (h.folderId || null) === (n.folderId || null); }).length <= 1;
    const get = (q, f) => this.api('GET', `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(${f})&orderBy=modifiedTime desc`);
    const r = await get(`name='${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' and ${DIR} and '${parent}' in parents and trashed=false`, 'id,name,appProperties');
    const L = (r.files || []).filter((f) => { const a = f.appProperties || {}; if (used.has(f.id) || f.name !== name) return false; if (own && own.id === f.id) return true; return N ? a.noteId === N || (one && !a.traco) : F ? !a.noteId && (!a.folderId || a.folderId === F || !Store.folders.some((x) => x.id === a.folderId)) : !a.traco || a.traco === props.traco; });
    if (L.length > 1 && !(own && L.some((f) => f.id === own.id))) for (const f of L.slice(0, 6)) f.n = ((await get(`'${f.id}' in parents and trashed=false`, 'id')).files || []).length; /* repetidas: vale a que tem coisas dentro */
    const g = (own && L.find((f) => f.id === own.id)) || L.sort((a, b) => (b.n || 0) - (a.n || 0))[0];
    return g ? { id: g.id } : this.createFolder(name, parent, props);
  },
  /* v2.45: um dono só para o backup. Dois apps com a mesma conta (o Traço Nativo e o antigo, instalado pelo navegador) tinham cada um o seu mapa de pastas e
     mexiam na mesma árvore; o antigo manda em segundo plano mesmo sem ser aberto. O app ABERTO que envia assina a pasta raiz (properties, visíveis a todos os
     apps do projeto); em SEGUNDO PLANO só envia quem assinou por último. */
  async inst() { let id = await DB.get('meta', 'driveInst'); if (!id) { id = uid() + uid(); await DB.put('meta', id, 'driveInst'); } return id; },
  who() { const u = (typeof navigator !== 'undefined' && navigator.userAgent) || '', m = (u.match(/Android [^;]*; ([^;)]+?)(?: Build|\))/) || [])[1]; return (/TracoNativo/.test(u) ? 'Traço Nativo' : /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : 'Navegador') + (/Android/.test(u) ? ' no Android' : /Windows/.test(u) ? ' no Windows' : /Mac OS/.test(u) ? ' no Mac' : '') + (m && m !== 'K' ? ` (${m})` : ''); },
  async mine(sw) {
    const root = await this.ensureFolder(), me = await this.inst(), U = `https://www.googleapis.com/drive/v3/files/${root}`, p = (await this.api('GET', U + '?fields=properties')).properties || {}, t = +p.tracoEm || 0;
    if (p.tracoDono === me) { if (!sw && Date.now() - t > 6 * 3600e3) await this.api('PATCH', U + '?fields=id', { body: JSON.stringify({ properties: { tracoEm: String(Date.now()) } }), headers: { 'Content-Type': 'application/json' } }); return true; }
    if (sw) return !p.tracoDono;
    await this.api('PATCH', U + '?fields=id', { body: JSON.stringify({ properties: { tracoDono: me, tracoEm: String(Date.now()), tracoApp: this.who().slice(0, 60) } }), headers: { 'Content-Type': 'application/json' } });
    if (p.tracoDono) { this.cfg.other = { n: p.tracoApp || 'outro app', t }; Store.saveSettings(); } return true;
  },
  entry(key) { const v = Store.driveMap[key]; return !v ? null : typeof v === 'string' ? { id: v } : v; },
  async setEntry(key, v) { Store.driveMap[key] = v; await Store.saveDriveMap(); },
  async ensureDataFolder() { // arquivos internos (imagens, PDFs originais, índice) ficam fora da vista
    const root = await this.ensureFolder(), e = this.entry('data');
    if (e) { try { const f = await this.api('GET', `https://www.googleapis.com/drive/v3/files/${e.id}?fields=id,trashed`); if (!f.trashed) return e.id; } catch (er) { if (er.status !== 404) throw er; } }
    const f = await this.folderFor('_arquivos do app (não mexer)', root, { traco: 'data' }, 'data');
    await this.setEntry('data', { id: f.id, parent: root }); return f.id;
  },
  async ensureNoteFolder(folderId, depth = 0) { // Traço Notas › pasta › subpasta…
    const root = await this.ensureFolder(); if (!folderId || depth > 20) return root;
    const f = Store.folders.find((x) => x.id === folderId); if (!f) return root;
    const parent = f.parentId ? await this.ensureNoteFolder(f.parentId, depth + 1) : root;
    const name = safeName(f.name), key = 'f:' + folderId, e = this.entry(key);
    if (e) {
      if (e.parent === parent && e.name === name && e.checked && Date.now() - e.checked < 60000) return e.id; // cache curto
      try {
        const g = await this.api('GET', `https://www.googleapis.com/drive/v3/files/${e.id}?fields=id,name,parents,trashed`);
        if (!g.trashed) {
          const cur = (g.parents || [])[0], meta = {}; if (g.name !== name) meta.name = name;
          const mv = cur && cur !== parent ? `?addParents=${parent}&removeParents=${cur}` : '';
          if (meta.name || mv) await this.api('PATCH', `https://www.googleapis.com/drive/v3/files/${e.id}${mv}`, { body: JSON.stringify(meta), headers: { 'Content-Type': 'application/json' } });
          await this.setEntry(key, { id: e.id, parent, name, checked: Date.now() }); return e.id;
        }
      } catch (er) { if (er.status !== 404) throw er; }
    }
    const nf = await this.folderFor(name, parent, { traco: 'folder', folderId }, key);
    await this.setEntry(key, { id: nf.id, parent, name, checked: Date.now() }); return nf.id;
  },
  async ensureNoteDir(note) { // Traço Notas › pasta › título da nota (pasta) › arquivos
    const parent = await this.ensureNoteFolder(note.folderId), name = safeName(note.title), key = 'd:' + note.id, e = this.entry(key);
    if (e) {
      try {
        const g = await this.api('GET', `https://www.googleapis.com/drive/v3/files/${e.id}?fields=id,name,parents,trashed`);
        if (!g.trashed) {
          const cur = (g.parents || [])[0], meta = {}; if (g.name !== name) meta.name = name;
          const mv = cur && cur !== parent ? `?addParents=${parent}&removeParents=${cur}` : '';
          if (meta.name || mv) await this.api('PATCH', `https://www.googleapis.com/drive/v3/files/${e.id}${mv}`, { body: JSON.stringify(meta), headers: { 'Content-Type': 'application/json' } });
          if (mv || meta.name) await this.setEntry(key, { id: e.id, parent, name });
          return e.id;
        }
      } catch (er) { if (er.status !== 404) throw er; }
    }
    const f = await this.folderFor(name, parent, { traco: 'notedir', noteId: note.id }, key);
    await this.setEntry(key, { id: f.id, parent, name }); return f.id;
  },
  /* cria ou atualiza um arquivo; renomeia e move de pasta quando preciso */
  async upsert(key, { name, mime, data, parent, props }) {
    const e = this.entry(key); const b = 'traco' + uid();
    const send = async (method, url, meta) => {
      const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`, data, `\r\n--${b}--`]);
      return this.api(method, url, { body, headers: { 'Content-Type': 'multipart/related; boundary=' + b } });
    };
    if (e) {
      try {
        let oldParent = e.parent;
        if (!oldParent) { const g = await this.api('GET', `https://www.googleapis.com/drive/v3/files/${e.id}?fields=parents`); oldParent = (g.parents || [])[0]; }
        const mv = oldParent && oldParent !== parent ? `&addParents=${parent}&removeParents=${oldParent}` : '';
        const g = await send('PATCH', `https://www.googleapis.com/upload/drive/v3/files/${e.id}?uploadType=multipart&fields=id,trashed${mv}`, { name, appProperties: props });
        if (!g || !g.trashed) { await this.setEntry(key, { id: e.id, parent, name }); return; } /* v2.32: arquivo na lixeira do Drive aceita a gravação sem reclamar e o backup sumiria em 30 dias → cria outro */
      } catch (er) { if (er.status !== 404) throw er; }
    }
    const f = await send('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { name, parents: [parent], mimeType: mime, appProperties: props });
    await this.setEntry(key, { id: f.id, parent, name });
  },
  async uploadResumable(key, name, blob, parent, props) {
    const res = await this.api('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable', {
      raw: true, body: JSON.stringify({ name, parents: [parent], appProperties: props }),
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': blob.type || 'application/octet-stream' },
    });
    const loc = res.headers.get('Location'); if (!loc) throw new Error('Upload sem Location');
    // envio em pedaços de 4 MB: se a internet cair no meio, continua de onde parou em vez de recomeçar (e dar "Failed to fetch")
    const total = blob.size, CH = 4 * 1024 * 1024; let off = 0, j = null, fails = 0;
    const range = (r) => { const g = r.headers.get('Range'); return g ? +g.split('-')[1] + 1 : null; };
    while (!j) {
      const end = Math.min(off + CH, total);
      let r;
      try { r = await fetch(loc, { method: 'PUT', headers: { 'Content-Range': total ? `bytes ${off}-${end - 1}/${total}` : 'bytes */0' }, body: blob.slice(off, end) }); }
      catch (e) {
        if (++fails > 4 || !navigator.onLine) throw e; await sleep(2000 * fails);
        const st = await fetch(loc, { method: 'PUT', headers: { 'Content-Range': `bytes */${total}` } }).catch(() => null); // até onde o Drive recebeu?
        if (st && st.ok) { j = await st.json(); break; }
        if (st && st.status === 308) { const nx = range(st); off = nx ?? 0; }
        continue;
      }
      if (r.ok) { j = await r.json(); break; }
      if (r.status === 308) { const nx = range(r); off = nx ?? end; fails = 0; this.pg && (this.pg.sub = Math.round((off / total) * 100), this.setStatus('busy')); continue; }
      throw new Error('Falha no envio do arquivo: ' + r.status);
    }
    await this.setEntry(key, { id: j.id, parent, name });
  },
  async trash(key) {
    const e = this.entry(key); if (!e) return;
    try { await this.api('PATCH', `https://www.googleapis.com/drive/v3/files/${e.id}`, { body: JSON.stringify({ trashed: true }), headers: { 'Content-Type': 'application/json' } }); } catch (er) { if (er.status !== 404) throw er; }
    delete Store.driveMap[key]; await Store.saveDriveMap();
  },
  async migrateLayout() { // organização antiga (tudo solto na raiz) → nova
    if (this.cfg.layoutV === 3) { // v3 → v4: cada nota ganha a própria pasta
      for (const id of Object.keys(Store.heads)) { Store.dirty.notes[id] = 1; if (this.entry('p:' + id)) Store.dirty.pdfs[id] = Store.dirty.pdfs[id] || 1; }
      await Store.saveDirty(); this.cfg.layoutV = 4; Store.saveSettings(); return;
    }
    if (this.cfg.layoutV === 4) return;
    const root = await this.ensureFolder(), data = await this.ensureDataFolder();
    for (const key of Object.keys(Store.driveMap)) {
      const v = Store.driveMap[key]; if (typeof v !== 'string') continue;
      if (key.startsWith('b:') || key === 'lib') {
        try { await this.api('PATCH', `https://www.googleapis.com/drive/v3/files/${v}?addParents=${data}&removeParents=${root}`, { body: JSON.stringify({ appProperties: key === 'lib' ? { traco: 'lib' } : { traco: 'blob', blobId: key.slice(2) } }), headers: { 'Content-Type': 'application/json' } }); await this.setEntry(key, { id: v, parent: data }); }
        catch (er) { if (er.status === 404) { delete Store.driveMap[key]; } else throw er; }
      }
    }
    for (const id of Object.keys(Store.heads)) { Store.dirty.notes[id] = 1; Store.dirty.pdfs[id] = 1; } // reenvia com nomes legíveis
    Store.dirty.lib = Date.now(); await Store.saveDirty();
    this.cfg.layoutV = 4; Store.saveSettings();
  },

  /* ---- Sincronização ---- */
  schedule: debounce(() => Drive.sync(), 4000),
  /* enquanto você escreve, o backup espera: enviar uma nota grande ou gerar PDF trava a escrita e pode estourar a memória */
  writingAgo() { return typeof Editor !== 'undefined' && Editor.note ? Date.now() - (Editor.lastInput || 0) : Infinity; },
  userBusy() { return this.writingAgo() < 25000; },          // escreveu nos últimos 25 s
  pdfAllowed() { return this.writingAgo() > 180000; },        // PDF só com a nota fechada ou 3 min sem mexer
  /* PDF automático: qualidade do backup (padrão 200 dpi). Se o app fechou gerando o PDF de uma nota (memória do tablet),
     a próxima tentativa usa 120 dpi; se fechar de novo, o PDF dessa nota deixa de ser gerado sozinho (dá para exportar à mão). */
  HEAVY: 'traco-heavy',
  heavyStart(info) { try { localStorage.setItem(this.HEAVY, JSON.stringify({ ...info, at: Date.now(), hidden: typeof document !== 'undefined' && document.hidden ? 1 : 0 })); } catch (_) {} this.heavyWatch(); },
  /* v1.35.2: se o app sai da tela no meio do envio (trocou de app/aba, apagou a tela), o Android pode encerrar ou recarregar a
     página em segundo plano — isso não é travamento. Marca a migalha como "saiu da tela" e o checkCrash não penaliza nem avisa. */
  heavyWatch() {
    if (this._hw || typeof document === 'undefined') return; this._hw = true;
    const mark = (e) => { if (e && e.type === 'visibilitychange' && !document.hidden) return; try { const h = JSON.parse(localStorage.getItem(this.HEAVY) || 'null'); if (h && !h.hidden) { h.hidden = 1; localStorage.setItem(this.HEAVY, JSON.stringify(h)); } } catch (_) {} };
    document.addEventListener('visibilitychange', mark); addEventListener('pagehide', mark); addEventListener('freeze', mark);
  },
  heavyEnd() { try { localStorage.removeItem(this.HEAVY); } catch (_) {} },
  checkCrash() {
    if (this.cfg.pdfCrashV !== 4) { this.cfg.pdfCrash = {}; this.cfg.pdfCrashV = 4; Store.saveSettings(); } /* v2.106.1: de novo, por causa das quedas falsas (TRACO-9) */ // v0.10.1: o PDF ficou leve (de ~500 MB para ~100 MB de memória); religa o PDF automático das notas que tinham falhado
    let h = null; try { h = JSON.parse(localStorage.getItem(this.HEAVY) || 'null'); } catch (_) {} this.heavyEnd();
    if (!h || Date.now() - h.at > 864e5) return;
    if (h.hidden) { console.info('backup interrompido com o app fora da tela (não é travamento):', h.title); return; } /* v1.35.2 */
    if (typeof Native !== 'undefined' && Native.on) setTimeout(() => { if (Native.fell(h.at) === false) { console.info('backup interrompido, mas o Android não registrou queda:', h.title); return; } this.crashed(h); }, 1500); /* v2.106.1 (TRACO-9): fechar nos recentes pode matar a página antes de a marca "saiu da tela" ir para o disco */
    else this.crashed(h);
  },
  crashed(h) {
    logError(`O app fechou enquanto ${h.kind === 'pdf' ? 'gerava o PDF' : 'enviava'} de "${h.title}" (${h.pages} pág.${h.dpi ? ', ' + h.dpi + ' dpi' : ''})`, 'travamento');
    if (h.kind === 'pdf') { const c = (this.cfg.pdfCrash = this.cfg.pdfCrash || {}); c[h.id] = (c[h.id] || 0) + 1; Store.saveSettings(); }
    setTimeout(() => toast(h.kind === 'pdf' && this.cfg.pdfCrash[h.id] >= 2 ? `O PDF automático de "${h.title}" foi desligado: a nota é grande demais para gerar no tablet. Use Exportar PDF quando precisar.` : 'O app fechou durante o backup; vou tentar de um jeito mais leve.', 6000), 1500);
  },
  pdfDpi(id) { const c = (this.cfg.pdfCrash || {})[id] || 0; return c >= 2 ? 0 : c === 1 ? 120 : +this.cfg.pdfDpi || 200; },
  later(ms = 10000) { clearTimeout(this._waitT); this._waitT = setTimeout(() => this.sync(), ms); },
  /* um backup por vez entre o app e o segundo plano (service worker): trava compartilhada */
  /* v0.57: PDF exportado (qualidade escolhida) vai para a pasta da nota no Drive no lugar do PDF do backup (mesma chave 'p:<id>').
     Tira o PDF pendente do backup dessa nota para ele não sobrescrever logo em seguida; na próxima edição o backup gera de novo
     com a qualidade das Configurações (escolha do usuário). Arquivo > 5 MB → envio em partes (uploadResumable cria um novo e o antigo vai para a lixeira). */
  /* v1.46.1: relatório de problema → Traço Notas › Relatórios de problema (json + print jpg). Arquivos novos a cada vez (não entram no driveMap, só a pasta 'bugs').
     Outra conta do Claude com o conector do Google Drive lê esses arquivos; sem ele, os relatórios continuam saindo por Compartilhar/Copiar. */
  /* v2.38.2: numa nova tentativa não repete o arquivo que já subiu (procura pelo bugId) */
  async uploadReport(rep, jpg) {
    if (!this.configured() || !this.hasAuth()) throw new Error('Drive não conectado');
    const job = async () => {
      const root = await this.ensureFolder(); let e = this.entry('bugs'), dir = e && e.id;
      if (dir) { try { const f = await this.api('GET', `https://www.googleapis.com/drive/v3/files/${dir}?fields=id,trashed`); if (f.trashed) dir = null; } catch (er) { if (er.status !== 404) throw er; dir = null; } }
      if (!dir) { dir = (await this.folderFor('Relatórios de problema', root, { traco: 'bugs' }, 'bugs')).id; await this.setEntry('bugs', { id: dir, parent: root }); }
      const create = (name, mime, data) => { const b = 'traco' + uid(), body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [dir], mimeType: mime, appProperties: { traco: 'bug', bugId: rep.id } })}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`, data, `\r\n--${b}--`]); return this.api('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { body, headers: { 'Content-Type': 'multipart/related; boundary=' + b } }); };
      const base = BugRec.fname(rep).replace(/\.json$/, ''), had = (await this.api('GET', 'https://www.googleapis.com/drive/v3/files?' + new URLSearchParams({ q: `appProperties has { key='bugId' and value='${rep.id}' } and trashed=false`, fields: 'files(id,name)' }))).files || [], old = (n) => had.find((x) => x.name === n);
      const f = old(base + '.json') || await create(base + '.json', 'application/json', JSON.stringify(rep, null, 1));
      if (jpg && !old(base + '.jpg')) { const bin = atob(jpg), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await create(base + '.jpg', 'image/jpeg', new Blob([u], { type: 'image/jpeg' })); }
      return f.id;
    };
    return navigator.locks ? navigator.locks.request('traco-drive', job) : job();
  },
  async uploadExportPdf(note, blob) {
    if (!this.configured() || !this.hasAuth()) throw new Error('Drive não conectado');
    const job = async () => {
      const key = 'p:' + note.id, parent = await this.ensureNoteDir(note), name = safeName(note.title) + '.pdf', props = { traco: 'pdf', noteId: note.id };
      if (blob.size <= 5 * 1024 * 1024) await this.upsert(key, { name, mime: 'application/pdf', data: blob, parent, props });
      else {
        const old = this.entry(key); await this.uploadResumable(key, name, blob, parent, props);
        if (old) try { await this.api('PATCH', `https://www.googleapis.com/drive/v3/files/${old.id}`, { body: JSON.stringify({ trashed: true }), headers: { 'Content-Type': 'application/json' } }); } catch (_) {}
      }
      if (Store.dirty && Store.dirty.pdfs && Store.dirty.pdfs[note.id]) { delete Store.dirty.pdfs[note.id]; await Store.saveDirty(); }
    };
    return navigator.locks ? navigator.locks.request('traco-drive', job) : job();
  },
  async sync(manual = false, opts = {}) {
    if (!navigator.locks) return this._sync(manual, opts);
    return navigator.locks.request('traco-drive', { ifAvailable: true }, async (lock) => {
      if (!lock) { if (!opts.sw) this.later(20000); return; } // o segundo plano está enviando agora: tenta depois
      if (!opts.sw) await Store.reloadSyncState(); // pega o que o segundo plano já enviou (evita enviar de novo / duplicar)
      return this._sync(manual, opts);
    });
  },
  /* pede ao Android para terminar o backup mesmo com o app fechado (Background Sync) */
  async requestBgSync() {
    try {
      if (!('serviceWorker' in navigator) || !this.configured()) return;
      const reg = await navigator.serviceWorker.ready;
      if (reg.sync) await reg.sync.register('traco-backup');
      if (reg.periodicSync && !this._periodic) { this._periodic = true; const st = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => null); if (st && st.state === 'granted') await reg.periodicSync.register('traco-backup', { minInterval: 6 * 3600e3 }); }
    } catch (e) { console.warn('bg sync', e); }
  },
  /* v2.64.0: lista montada no worker; devolve falso se não há worker (quem chamou usa o caminho antigo) */
  async packUp(k, sk, name, label, parent, at, key = k) {
    if (typeof Pack === 'undefined' || !Pack.ok()) return false; let r; try { r = await Pack.json(k, this.cfg[sk]); } catch (e) { if (Pack.ok()) throw e; return false; }
    if (r.blob) { at(label); await this.upsert(key, { name, mime: 'application/json', data: r.blob, parent, props: { traco: key } }); this.cfg[sk] = r.sig; } return true;
  },
  async _sync(manual = false, { background = false, noPdf = false, sw = false } = {}) {
    if (!this.configured()) { this.refreshStatus(); return; }
    if (this.restoring) { this.setStatus('pending', 'restaurando — o backup espera'); this.later(60000); return; } /* v1.90.3 */
    if (!navigator.onLine) { this.setStatus('pending', 'sem internet'); return; }
    if (this.running) { this.again = true; return; }
    if (!manual && !background && this.userBusy()) { this.setStatus('pending', 'esperando você parar de escrever'); this.later(); return; }
    this.running = true; this.pg = null; this.setStatus('busy');
    try {
      if (!(await this.mine(sw))) { this.running = false; this.setStatus('ok'); return; } /* v2.45: segundo plano de um app que não é o que está em uso */
      await this.migrateLayout();
      const d = Store.dirty; d.pdfs = d.pdfs || {}; d.folders = d.folders || {};
      // progresso: conta tudo o que vai subir e avança a cada item
      const pg = this.pg = { done: 0, total: Object.keys(d.folders).length + Object.keys(d.blobs).filter((id) => !this.entry('b:' + id)).length + Object.keys(d.notes).length + (this.cfg.pdf === false ? 0 : Object.keys(d.pdfs).length) + Object.keys(d.deleted).length + (d.lib ? 1 : 0), label: '' };
      const at = (label) => { if (typeof BugRec !== 'undefined') BugRec.push('tar', { o: 'Drive: ' + label.replace(/ “.*/, '') }); pg.label = label; pg.sub = null; this.setStatus('busy'); }, done = () => { pg.done = Math.min(pg.total, pg.done + 1); pg.sub = null; this.setStatus('busy'); };
      const subP = (i, t) => { const v = Math.round((i / t) * 100); if (v !== pg.sub) { pg.sub = v; this.setStatus('busy'); } }; // % dentro da nota atual
      this.setStatus('busy');
      /* v2.40.9: só tira a pendência se nada mudou enquanto enviava (antes, editar a nota durante o envio apagava a marca e a última edição não subia) */
      const ok = async (c, id, t0) => { for (const D of new Set([d, Store.dirty])) if (D[c] && D[c][id] === t0) delete D[c][id]; await Store.saveDirty(); };
      const data = await this.ensureDataFolder();
      for (const [id, t0] of Object.entries(d.folders)) { at('Pasta'); if (Store.folders.find((f) => f.id === id)) await this.ensureNoteFolder(id); await ok('folders', id, t0); done(); }
      for (const key of Object.keys(Store.driveMap)) if (key.startsWith('f:') && !Store.folders.find((f) => f.id === key.slice(2))) { /* pasta apagada no app: as notas já foram movidas */ await this.trash(key); }
      for (const [id, t0] of Object.entries(d.blobs)) {
        if (!this.entry('b:' + id)) { at('Imagem/PDF anexado'); const blob = await Store.getBlob(id); if (blob) await this.uploadResumable('b:' + id, 'arquivo-' + id + (blob.type === 'application/pdf' ? '.pdf' : '.img'), blob, data, { traco: 'blob', blobId: id }); }
        const wasNew = pg.label === 'Imagem/PDF anexado'; await ok('blobs', id, t0); if (wasNew) { pg.label = ''; done(); }
      }
      for (const id of Object.keys(d.notes)) {
        if (!manual && !background && this.userBusy()) { this.again = false; this.later(); throw Object.assign(new Error('adiado'), { deferred: true }); } // voltou a escrever: continua depois
        let t0 = d.notes[id];
        if (typeof Pack !== 'undefined' && Pack.ok()) { /* v2.64.0: montada no worker, direto do banco; a tela só envia */
          const h = Store.heads[id]; at('Nota “' + (h ? h.title : '') + '”'); let r = null; try { await Pack.flush(id); t0 = d.notes[id] || t0; r = await Pack.note(id); } catch (e) { if (Pack.ok()) throw e; }
          if (r) { if (r.changed) { this.again = true; continue; } if (r.blob) await this.upsert('n:' + id, { name: safeName(r.title) + '.traco', mime: 'application/gzip', data: r.blob, parent: await this.ensureNoteDir(r), props: { traco: 'nota', noteId: id } }); await ok('notes', id, t0); done(); continue; } }
        const note = typeof Editor !== 'undefined' && Editor.note && Editor.note.id === id ? Editor.note : await Store.getNote(id); at('Nota “' + (note ? note.title : '') + '”'); // nota aberta: usa a da tela (já é a mais nova; ler do banco de novo pesa)
        if (note) { this.heavyStart({ kind: 'note', id, title: note.title, pages: note.pages.length }); const nb = await noteFileBlob(note, subP); this.heavyEnd(); await this.upsert('n:' + id, { name: safeName(note.title) + '.traco', mime: nb.mime, data: nb.blob, parent: await this.ensureNoteDir(note), props: { traco: 'nota', noteId: id } }); }
        await ok('notes', id, t0); done();
      }
      let pdfWait = false;
      for (const id of Object.keys(d.pdfs)) {
        if (this.cfg.pdf === false) { delete d.pdfs[id]; continue; }
        if (noPdf) { pdfWait = !sw; continue; } // segundo plano: PDF fica para quando o app estiver aberto
        if (!manual && !this.pdfAllowed()) { pdfWait = true; continue; } // com nota aberta e em uso: PDF fica para depois (pesa muito)
        const dpi = this.pdfDpi(id), t0 = d.pdfs[id], h0 = Store.heads[id];
        if (dpi && h0 && typeof Pack !== 'undefined' && Pack.ok()) { /* v2.65.0: desenhado no worker, uma página na memória por vez */
          at('PDF “' + h0.title + '”'); this.heavyStart({ kind: 'pdf', id, title: h0.title, pages: h0.pages, dpi }); const r = await Pack.pdf(id, { opts: { dpi } }, subP); this.heavyEnd();
          if (r) { if (r.changed) { pdfWait = true; continue; } if (r.blob) await this.upsert('p:' + id, { name: safeName(r.title) + '.pdf', mime: 'application/pdf', data: r.blob, parent: await this.ensureNoteDir({ id, title: r.title, folderId: r.folderId }), props: { traco: 'pdf', noteId: id } }); await ok('pdfs', id, t0); done(); continue; } }
        const note = typeof Editor !== 'undefined' && Editor.note && Editor.note.id === id ? Editor.note : await Store.getNote(id);
        if (note && dpi) { at('PDF “' + note.title + '”'); let pdf;
          this.heavyStart({ kind: 'pdf', id, title: note.title, pages: note.pages.length, dpi });
          try { pdf = await exportNotePdf(note, subP, { dpi, shouldStop: () => !manual && !this.pdfAllowed() && this.userBusy() }); }
          catch (er) { this.heavyEnd(); if (er.deferred) { pdfWait = true; continue; } throw er; }
          this.heavyEnd(); await this.upsert('p:' + id, { name: safeName(note.title) + '.pdf', mime: 'application/pdf', data: pdf, parent: await this.ensureNoteDir(note), props: { traco: 'pdf', noteId: id } }); }
        await ok('pdfs', id, t0); done();
      }
      for (const id of Object.keys(d.deleted)) { at('Removendo nota apagada'); await this.trash('n:' + id); await this.trash('p:' + id); await this.trash('d:' + id); if (!(await DB.get('blobs', id))) await this.trash('b:' + id); /* v2.41.0: anexo sem uso */ delete d.deleted[id]; await Store.saveDirty(); done(); }
      try { await this.repairFades(manual); } catch (e) { console.warn('degradês', e); }
      if (this.fadesSig() !== this.cfg.fadesSig) d.lib = true; /* v1.11.4: degradê novo/alterado também sobe a lista */
      if (d.lib && !(Store.folders.length || Object.keys(Store.heads).length)) { d.lib = false; await Store.saveDirty(); } /* v1.0.3: app recém-instalado (vazio) não manda uma lista vazia por cima da do backup */
      if (d.lib) {
        const l0 = Store.dirty.lib; at('Lista de pastas e notas'); const pk = typeof Pack !== 'undefined' && Pack.ok() ? await Pack.json('lib').catch(() => null) : null, heads = {}; if (!pk || !pk.blob) for (const [k, v] of Object.entries(Store.heads)) heads[k] = { ...v, thumb: undefined, texts: undefined };
        await this.upsert('lib', { name: 'biblioteca.json', mime: 'application/json', data: pk && pk.blob ? pk.blob : JSON.stringify({ v: 1, folders: Store.folders, heads, groups: Store.settings.presetGroups, fades: Store.settings.fades || {}, saved: Date.now() }), parent: data, props: { traco: 'lib' } });
        this.cfg.fadesSig = this.fadesSig(); if (Store.dirty.lib === l0) Store.dirty.lib = false; if (d !== Store.dirty) d.lib = false; await Store.saveDirty(); done();
      }
      try { /* v1.0.4: histórico de estudo também no backup (estudo.json na pasta de dados), só quando mudou */
        const pk = await this.packUp('study', 'studySig', 'estudo.json', 'Histórico de estudo', data, at), L = pk ? null : await DB.get('meta', 'studyLog');
        if (L && (L.sessions || L.days)) { const js = JSON.stringify(L); let h = 0; for (let i = 0; i < js.length; i++) h = (h * 31 + js.charCodeAt(i)) | 0; const sig = js.length + ':' + h;
          if (sig !== this.cfg.studySig) { at('Histórico de estudo'); await this.upsert('study', { name: 'estudo.json', mime: 'application/json', data: JSON.stringify({ v: 1, log: L, saved: Date.now() }), parent: data, props: { traco: 'study' } }); this.cfg.studySig = sig; } }
      } catch (e) { console.warn('backup do estudo', e); }
      try { /* v1.90.5: configurações e o resto do app (só quando mudou) */
        if (await this.packUp('set', 'cfgSig', 'configuracoes.json', 'Configurações', data, at, 'cfg')) await this.packUp('ink', 'inkSig', 'rascunhos-erros.json', 'Rascunhos das questões erradas', data, at); else {
        const sg = (o) => { const js = JSON.stringify(o); let h = 0; for (let i = 0; i < js.length; i++) h = (h * 31 + js.charCodeAt(i)) | 0; return js.length + ':' + h; };
        const P = await this.configPack(), s1 = sg(P); if (s1 !== this.cfg.cfgSig) { at('Configurações'); await this.upsert('cfg', { name: 'configuracoes.json', mime: 'application/json', data: JSON.stringify({ v: 1, ...P, saved: Date.now() }), parent: data, props: { traco: 'cfg' } }); this.cfg.cfgSig = s1; }
        const I = await this.inkPack(); if (Object.keys(I.ink).length) { const s2 = sg(I); if (s2 !== this.cfg.inkSig) { at('Rascunhos das questões erradas'); await this.upsert('ink', { name: 'rascunhos-erros.json', mime: 'application/json', data: JSON.stringify({ v: 1, ...I, saved: Date.now() }), parent: data, props: { traco: 'ink' } }); this.cfg.inkSig = s2; } } }
      } catch (e) { console.warn('backup das configurações', e); }
      this.cfg.lastSync = Date.now(); if (sw) this.cfg.lastBgSync = this.cfg.lastSync; Store.saveSettings(); this.pg = null;
      this.refreshStatus(); if (manual) toast(pg.total ? `Backup no Drive concluído (${pg.total} ${pg.total === 1 ? 'item' : 'itens'})` : 'Backup no Drive concluído');
      if (pdfWait) { clearTimeout(this._pdfT); this._pdfT = setTimeout(() => this.sync(), 60000); }
    } catch (e) {
      if (e.deferred) { this.setStatus('pending', 'esperando você parar de escrever'); return; }
      console.error(e); logError(e, 'backup Drive');
      if (e.needAuth) this.setStatus('need'); else this.setStatus('err', e.message);
      if (manual && !e.needAuth) toast('O backup não terminou. ' + whyMsg(e), 5000);
    } finally {
      this.running = false; this.pg = null;
      if (this.again) { this.again = false; this.schedule(); }
      if (typeof BugRec !== 'undefined') setTimeout(() => BugRec.flush(), 1500); /* v2.38.2: relatório que ficou para trás */
    }
  },
  async query(q, extra = '') { /* v2.75.0: extra = campos a mais (',sha256Checksum') */
    const out = []; let pageToken = '';
    do {
      const r = await this.api('GET', `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q + ' and trashed=false')}&fields=nextPageToken,files(id,name,parents,appProperties,size,modifiedTime,createdTime${extra})&pageSize=1000${pageToken ? '&pageToken=' + pageToken : ''}`);
      out.push(...r.files); pageToken = r.nextPageToken || '';
    } while (pageToken);
    return out;
  },
  /* "Arrumar o Drive": js/tidy.js (DriveTidy), desde a v2.32.0 */
  /* v1.11.4: os grupos de cores (presetGroups) vão no biblioteca.json com as bolinhas 'fade:<id>', mas a definição dos degradês
     (S.fades) não ia — no app restaurado (Traço Nativo) as bolinhas ficavam cinzas e sem toque. Agora vão juntas, e o app
     procura no Drive as definições que estão faltando. */
  fadeRefs() { const S = Store.settings, out = new Set(); for (const m of JSON.stringify([S.presetGroups, S.colorPresets, S.tools]).matchAll(/"fade:([^"]+)"/g)) out.add(m[1]); return [...out]; },
  missingFades() { const F = Store.settings.fades || {}; return this.fadeRefs().filter((id) => !F[id]); },
  fadesSig() { const F = Store.settings.fades || {}, t = JSON.stringify(Object.keys(F).sort().map((k) => [k, F[k].c, F[k].m, F[k].p, F[k].s])); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return t.length + ':' + h; },
  mergeFades(j) { if (!j || !j.fades) return 0; const F = (Store.settings.fades = Store.settings.fades || {}); let n = 0; for (const [k, v] of Object.entries(j.fades)) if (!F[k] && v && Array.isArray(v.c)) { F[k] = v; n++; } return n; },
  async repairFades(force) {
    if (!this.missingFades().length) return 0;
    if (!force && Date.now() - (this._fadeTry || 0) < 30 * 60000) return 0; this._fadeTry = Date.now();
    let n = 0;
    for (const f of await this.query(`name = 'biblioteca.json'`)) { try { n += this.mergeFades(await this.api('GET', `https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`)); } catch (e) { console.warn('degradês', e); } }
    if (n) { Store.saveSettings(); try { if (typeof UI !== 'undefined' && typeof Editor !== 'undefined' && Editor.note) UI.refresh(); } catch (_) {} }
    return n;
  },
  /* v1.90.5: pedido "volte TUDO que eu tinha no app": além das notas, pastas, anexos e estudo, o backup leva as configurações
     (tema, canetas, atalhos, plugins…, sem chaves de login), a biblioteca de itens copiados ('clips'), a página onde parou em cada
     nota ('views'), a Lixeira ('trash') e os rascunhos de quando errou (meta 'errInk:<qid>' + 'errInkIdx').
     `fresh` = app começou vazio e ainda não restaurou: a restauração prefere o arquivo de um app que NÃO estava zerado. */
  cfgSettings() { const S = clone(Store.settings), D = S.drive || {}; S.drive = { pdf: D.pdf, pdfDpi: D.pdfDpi, auto: D.auto }; delete S.cfgFresh; return S; },
  async configPack() {
    return { settings: this.cfgSettings(), clips: (await DB.get('meta', 'clips')) || [], views: (await DB.get('meta', 'views')) || {}, trash: Store.trash || {}, fresh: !!Store.settings.cfgFresh, cards: (await DB.get('meta', 'cards')) || null, aiLedger: (await DB.get('meta', 'aiLedger')) || null, coach: (await DB.get('meta', 'coach')) || null, aiQuiz: (await DB.get('meta', 'aiQuiz')) || null, aiRes: (await DB.get('meta', 'aiRes')) || null, myHand: (await DB.get('meta', 'myHand')) || null }; /* v2.15: Minha letra */ /* v2.0: flashcards e saldo estimado da IA (a chave da API NÃO vai) */
  },
  async inkPack() {
    const out = {}; for (const k of await DB.keys('meta')) if (typeof k === 'string' && k.startsWith('errInk:')) out[k] = await DB.get('meta', k);
    return { idx: (await DB.get('meta', 'errInkIdx')) || {}, ink: out };
  },
  /* aplica um pacote de configurações: com o app zerado (`full`) as configurações voltam inteiras (a conexão do Drive daqui fica);
     o resto sempre JUNTA (não apaga nada daqui) */
  async configApply(j, full) {
    let n = 0;
    if (full && j.settings) { const cur = Store.settings, D = cur.drive; const S = mergeDeep(clone(DEFAULT_SETTINGS), j.settings); S.drive = { ...D, ...(j.settings.drive || {}), clientId: D.clientId, clientSecret: D.clientSecret, refreshToken: D.refreshToken, enabled: D.enabled, folderId: D.folderId, nativeAuth: D.nativeAuth, lastSync: D.lastSync, layout: D.layout };
      for (const g of cur.presetGroups || []) if (!(S.presetGroups || []).find((x) => x.id === g.id)) (S.presetGroups = S.presetGroups || []).push(g);
      S.fades = { ...(cur.fades || {}), ...(S.fades || {}) }; Store.settings = S; Store.saveSettings(); n++;
      try { if (typeof App !== 'undefined') App.applyTheme(); } catch (_) {} }
    if (Array.isArray(j.clips) && j.clips.length) { const L = (await DB.get('meta', 'clips')) || [], have = new Set(L.map((x) => x.id)); const add = j.clips.filter((x) => x && !have.has(x.id)); if (add.length) { await DB.put('meta', L.concat(add), 'clips'); n++; } }
    if (j.views) { const V = (await DB.get('meta', 'views')) || {}; let ch = 0; for (const [k, v] of Object.entries(j.views)) if (!V[k]) { V[k] = v; ch++; } if (ch) { await DB.put('meta', V, 'views'); n++; } }
    if (j.trash && (j.trash.notes || j.trash.folders)) { const T = Store.trash; let ch = 0; for (const k of ['notes', 'folders']) for (const [id, v] of Object.entries(j.trash[k] || {})) if (!T[k][id] && !(k === 'notes' ? Store.heads[id] : Store.folders.some((f) => f.id === id))) { T[k][id] = v; ch++; } if (ch) { await Store.saveTrash(); n++; } }
    if (j.cards && Array.isArray(j.cards.list)) { /* v2.0: junta os cartões pelo id (o mais alterado vence) e o que já foi enviado à IA */
      const C = (await DB.get('meta', 'cards')) || { v: 1, list: [], src: {}, batch: null, day: null }, by = new Map(C.list.map((c) => [c.id, c])); let ch = 0;
      for (const c of j.cards.list) { const o = by.get(c.id); if (!o) { C.list.push(c); ch++; } else if ((c.u || 0) > (o.u || 0)) { Object.assign(o, c); ch++; } }
      for (const [k, v] of Object.entries(j.cards.src || {})) if (C.src[k] == null) { C.src[k] = v; ch++; } C.tx = C.tx || {}; for (const [k, v] of Object.entries(j.cards.tx || {})) if (C.tx[k] == null) { C.tx[k] = v; ch++; } /* v2.5 */ C.log = C.log || {}; for (const [k, v] of Object.entries(j.cards.log || {})) if (Array.isArray(v) && (!C.log[k] || C.log[k][0] < v[0])) { C.log[k] = v; ch++; } /* v2.33.0: lembrados por dia */
      if (ch) { await DB.put('meta', C, 'cards'); if (typeof Cards !== 'undefined') Cards.D = null; n++; } }
    if (j.aiLedger && !(await DB.get('meta', 'aiLedger'))) { await DB.put('meta', j.aiLedger, 'aiLedger'); n++; }
    if (j.coach && j.coach.at) { const c = await DB.get('meta', 'coach'); if (!c || (c.at || 0) < j.coach.at) { await DB.put('meta', j.coach, 'coach'); n++; } } /* v2.1: orientação da IA */
    if (j.myHand && j.myHand.g) { /* v2.15.2: Minha letra — junta as amostras do backup com as daqui (sem repetir), até 8 por letra */
      const c = (await DB.get('meta', 'myHand')) || { v: 1, g: {}, gap: j.myHand.gap ?? 0.22, n: 0 }; let add = 0; c.g = c.g || {};
      if (j.myHand.mv && !c.mv) { for (const k of ['gap', 'gp', 'gl', 'gr', 'wg', 'r', 'mv', 'mat', 'no']) if (j.myHand[k] !== undefined) c[k] = j.myHand[k]; c.g = {}; } /* v2.46: modelos já escolhidos no backup valem mais do que as amostras soltas daqui */
      for (const [ch, L] of Object.entries(j.myHand.g)) { if (c.mv && c.g[ch] && c.g[ch].length) continue; /* aqui já há modelos desta letra */ const A = c.g[ch] || (c.g[ch] = []); for (const s of L || []) if (s && !A.some((x) => x.src === s.src)) { A.push(s); add++; } A.sort((a, b) => (a.t || 0) - (b.t || 0)); while (A.length > 8) A.shift(); }
      if (add) { c.n = Math.max(c.n || 0, j.myHand.n || 0); if (!(c.n > 0)) c.n = add; await DB.put('meta', c, 'myHand'); if (typeof Spell !== 'undefined') { Spell.hand = null; Spell._hp = null; } n++; } }
    if (Array.isArray(j.settings && j.settings.spellWords) && j.settings.spellWords.length) { const S = Store.settings, u = [...new Set([...(S.spellWords || []), ...j.settings.spellWords])]; if (u.length !== (S.spellWords || []).length) { S.spellWords = u.slice(-3000); Store.saveSettings(); n++; } } /* v2.15.2: palavras do dicionário */
    for (const k of ['aiQuiz', 'aiRes']) if (j[k]) { const c = await DB.get('meta', k); if (!c) { await DB.put('meta', j[k], k); n++; } } /* v2.3 */
    return n;
  },
  async inkApply(j) {
    let n = 0; const idx = (await DB.get('meta', 'errInkIdx')) || {};
    for (const [k, v] of Object.entries(j.ink || {})) { if ((await DB.get('meta', k)) == null) { await DB.put('meta', v, k); n++; } }
    for (const [q, t] of Object.entries(j.idx || {})) if (!idx[q]) idx[q] = t; await DB.put('meta', idx, 'errInkIdx');
    return n;
  },
  /* junta um histórico de estudo salvo (Drive ou cópia do tablet) com o daqui — sessões pelo id; devolve quantas sessões entraram */
  async mergeStudy(R) {
    let study = 0; const T = typeof StudyTimer !== 'undefined' ? StudyTimer : null, L = (T && T.log) || (await DB.get('meta', 'studyLog')) || {};
    if (R.sessions) { const have = new Set((L.sessions || []).map((x) => x.id)); const add = R.sessions.filter((x) => !have.has(x.id)); study += add.length; L.sessions = (L.sessions || []).concat(add).sort((a, b) => a.s - b.s); if (!L.v) L.v = 2; }
    for (const k of ['days', 'away']) if (R[k]) { L[k] = L[k] || {}; for (const [d, v] of Object.entries(R[k])) { if (v && typeof v === 'object') { const o = L[k][d] || (L[k][d] = {}); for (const [kk, ms] of Object.entries(v)) o[kk] = Math.max(o[kk] || 0, ms); } else L[k][d] = Math.max(L[k][d] || 0, v || 0); } }
    if (R.titles) L.titles = { ...R.titles, ...(L.titles || {}) };
    if (R.rv) { L.rv = { ...R.rv, ...(L.rv || {}) }; if (R.rr) L.rr = { ...R.rr, ...(L.rr || {}) }; if (R.rvFrom) L.rvFrom = Math.min(R.rvFrom, L.rvFrom || Infinity); } /* v2.50 */
    if (R.plan && !L.plan) L.plan = R.plan; /* v1.14: plano de estudos */
    if (R.errs) { const have = new Map((L.errs || []).map((x) => [x.id, x])); for (const x of R.errs) { const h = have.get(x.id); if (h) h.done = h.done || x.done; else (L.errs = L.errs || []).push(x); } }
    if (R.qa) { const have = new Set((L.qa || []).map((x) => x[0] + ':' + x[1])); L.qa = (L.qa || []).concat(R.qa.filter((x) => !have.has(x[0] + ':' + x[1]))).sort((a, b) => a[0] - b[0]); } /* v1.13: respostas ✓/✗ */
    if (T) { T.log = L; T.cleanSess(); } await DB.put('meta', L, 'studyLog'); /* v1.10: tira o tempo repetido que a junção trouxe */
    return study;
  },
  /* v1.90.1: relato "saí de casa e a restauração parou": um download pendurado (internet caiu) esperava para sempre.
     Agora cada arquivo tem tempo-limite (1 min + ~50 KB/s do tamanho), 4 tentativas e, sem internet, espera ela voltar. */
  /* v1.90.3: progresso da restauração (painel RestorePanel em library.js): fase, arquivos, bytes, velocidade, arquivo atual,
     falhas, espera por internet/novas tentativas. `rp` = estado; `rpStop` = o usuário tocou em Parar. */
  rp: null, rpStop: false, _rpAcs: new Set(), restoring: false,
  rpBytes(n) { const r = this.rp; if (!r) return; r.bytes += n; const now = Date.now(); r.samp.push([now, r.bytes]); while (r.samp.length > 2 && now - r.samp[0][0] > 8000) r.samp.shift(); },
  rpSpeed() { const r = this.rp; if (!r || r.samp.length < 2) return 0; const [t0, b0] = r.samp[0], [t1, b1] = r.samp[r.samp.length - 1]; return t1 > t0 ? (b1 - b0) / ((t1 - t0) / 1000) : 0; },
  stopRestore() { this.rpStop = true; for (const ac of this._rpAcs) try { ac.abort(); } catch (_) {} },
  /* v1.90.1: cada arquivo com tempo-limite (1 min + ~50 KB/s do tamanho), 4 tentativas e, sem internet, espera ela voltar */
  async download(f, kind) {
    const lim = 60000 + Math.round((+f.size || 5e6) / 50), r = this.rp;
    for (let k = 0; ; k++) {
      if (this.rpStop) throw Object.assign(new Error('restauração parada'), { stopped: true });
      if (!navigator.onLine) { if (r) r.waiting = true; else toast('Sem internet — a restauração continua quando a conexão voltar', 4000);
        await new Promise((res) => { const t = setInterval(() => { if (navigator.onLine || this.rpStop) { clearInterval(t); res(); } }, 2000); window.addEventListener('online', () => { clearInterval(t); res(); }, { once: true }); });
        if (r) r.waiting = false; if (this.rpStop) throw Object.assign(new Error('restauração parada'), { stopped: true }); }
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), lim); this._rpAcs.add(ac); let got = 0;
      try {
        const res = await this.api('GET', `https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`, { raw: true, signal: ac.signal });
        const type = res.headers.get('content-type') || '', rd = res.body && res.body.getReader ? res.body.getReader() : null; let blob;
        if (rd) { const parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; this.rpBytes(value.length); } blob = new Blob(parts, { type }); }
        else { blob = await res.blob(); got = blob.size; this.rpBytes(blob.size); }
        if (r) r.retry = 0;
        return kind === 'json' ? JSON.parse(await blob.text()) : kind === 'blob' ? blob : new Response(blob);
      } catch (e) {
        if (r && got) { r.bytes -= got; r.samp = []; } /* o pedaço baixado não conta: vai baixar de novo */
        if (this.rpStop) throw Object.assign(new Error('restauração parada'), { stopped: true });
        if (k >= 3 || (e.status && e.status !== 429 && e.status < 500)) throw e;
        if (r) { r.retry = k + 1; r.retries++; } for (let w = 0; w < 2000 * (k + 1) && !this.rpStop; w += 250) await sleep(250); /* Parar não espera a pausa */
      } finally { clearTimeout(t); this._rpAcs.delete(ac); }
    }
  },
  async restore(onProgress) {
    if (typeof DB !== 'undefined' && DB.mem) throw new Error('o app está sem acesso aos dados do tablet (nada ficaria salvo). Feche o app por completo, abra de novo e tente outra vez.');
    if (this.restoring) throw new Error('a restauração já está rodando');
    this.rpStop = false; this.restoring = true; /* v1.90.3: o backup automático e a cópia no tablet esperam a restauração acabar */
    const r = this.rp = { phase: 'Procurando o backup no Drive', t0: Date.now(), done: 0, total: 0, bytes: 0, totalBytes: 0, samp: [], name: '', size: 0, notes: 0, blobs: 0, fail: 0, skip: 0, retry: 0, retries: 0, waiting: false, end: 0, err: '' };
    const tick = () => { onProgress && onProgress(r.done, r.total, r); };
    try {
      const root = await this.ensureFolder();
      const prop = (v) => `appProperties has { key='traco' and value='${v}' }`;
      /* v1.0.3: além das marcas (appProperties — podem ser invisíveis para outro cliente do mesmo projeto, ex.: o app nativo), procura também pelo NOME dos arquivos */
      const uniq = (...ls) => { const m = new Map(); for (const l of ls) for (const f of l) m.set(f.id, f); return [...m.values()]; };
      const [libsP, blobsP, notesP, legacy, libsN, blobsN, notesN] = await Promise.all([this.query(prop('lib')), this.query(prop('blob')), this.query(prop('nota')), this.query(`'${root}' in parents and name contains 'nota-'`),
        this.query(`name = 'biblioteca.json'`), this.query(`name contains 'arquivo-'`), this.query(`mimeType = 'application/gzip' or mimeType = 'application/json'`)]);
      const blobs = uniq(blobsP, blobsN.filter((f) => /^arquivo-.+\.(pdf|img)$/.test(f.name))), notes = uniq(notesP, notesN.filter((f) => /\.traco$/.test(f.name)));
      let lib = null, best = -1;
      const noteFiles = notes.concat(legacy.filter((f) => /^nota-.+\.json$/.test(f.name))), localBlobs = new Set(await DB.keys('blobs'));
      const blobId = (f) => (f.appProperties && f.appProperties.blobId) || f.name.replace(/^arquivo-/, '').replace(/\.(pdf|img)$/, '');
      /* v1.90.3: nota já restaurada deste MESMO arquivo (rmt = modifiedTime guardado) não é baixada de novo — tocar em Restaurar outra vez continua de onde parou */
      const byFile = new Map(); for (const [k, v] of Object.entries(Store.driveMap)) if (k.startsWith('n:') && v && v.id) byFile.set(v.id, k.slice(2));
      const noteSkip = (f) => { const id = byFile.get(f.id), e = id && this.entry('n:' + id); return !!(id && Store.heads[id] && e && e.rmt && e.rmt === f.modifiedTime); };
      const nTodo = noteFiles.filter((f) => !noteSkip(f)), bTodo = blobs.filter((f) => !localBlobs.has(blobId(f)));
      r.total = noteFiles.length + blobs.length; r.skip = (noteFiles.length - nTodo.length) + (blobs.length - bTodo.length); r.done = r.skip;
      r.totalBytes = nTodo.concat(bTodo).reduce((a, f) => a + (+f.size || 0), 0); r.nNotes = noteFiles.length; r.nBlobs = blobs.length; tick();
      /* v1.90.3: espaço — sem lugar para os arquivos a restauração falharia arquivo por arquivo (e a falta de espaço pode ter sido a causa do app ter esvaziado) */
      try { let free = -1; if (this.native() && typeof TracoNative !== 'undefined' && TracoNative.diskStat) { const d = await Native.ask('diskStat', false); if (d && d.free >= 0) free = d.free; }
        else if (navigator.storage && navigator.storage.estimate) { const est = await navigator.storage.estimate(); if (est.quota) free = est.quota - est.usage; }
        r.free = free; if (free >= 0 && free < r.totalBytes * 3 + 300 * 1048576) throw Object.assign(new Error(`pouco espaço livre no tablet (${fmtBytes(free)}) para restaurar ${fmtBytes(r.totalBytes)} (os arquivos ocupam mais depois de descompactados). Libere espaço e tente de novo.`), { space: true }); }
      catch (e) { if (e.space) throw e; }
      r.phase = 'Lista de pastas e notas'; tick();
      /* v1.90.4: depois de um app zerado existem 2+ listas (a de antes, e a que o app novo criou numa pasta nova). Quem decide quais notas
         existiam é a lista MAIS ANTIGA com notas (a do uso normal) — a nova pode ter recebido notas apagadas que a restauração trouxe de volta.
         Pastas: junção de todas (a mais antiga primeiro). */
      const libs = [];
      for (const f of uniq(libsP, libsN)) { try { const j = await this.download(f, 'json'); this.mergeFades(j); libs.push({ f, j }); } catch (e) { if (e.stopped) throw e; console.warn('biblioteca', e); } }
      libs.sort((a, b) => String(a.f.createdTime || '9').localeCompare(String(b.f.createdTime || '9')));
      lib = libs.find((x) => Object.keys(x.j.heads || {}).length) || libs[0] || null; best = lib ? Object.keys(lib.j.heads || {}).length : -1; r.libs = libs.length;
      for (const x of libs) {
        for (const f of x.j.folders || []) if (!Store.folders.find((y) => y.id === f.id)) Store.folders.push(f);
        if (x.j.groups) for (const g of x.j.groups) if (!(Store.settings.groupGone || {})[g.id] && !Store.settings.presetGroups.find((y) => y.id === g.id)) Store.settings.presetGroups.push(g);
      }
      if (libs.length) { await DB.put('meta', Store.folders, 'folders'); Store.saveSettings(); }
      /* v1.90.4: relato (print): cadernos voltaram fora das pastas e notas apagadas voltaram. O Drive guarda o .traco de TODA nota que já
         existiu (as da Lixeira também); a lista do backup (biblioteca.json → heads) diz quais existiam e em qual pasta. Nota fora da lista
         e não mexida depois do backup → Lixeira do app (recuperável); nota da lista → a pasta da lista. */
      const LH = lib && lib.j && lib.j.heads && Object.keys(lib.j.heads).length ? lib.j.heads : null;
      const saved = LH ? (lib.j.saved || Math.max(0, ...Object.values(LH).map((h) => h.updated || 0))) : 0;
      const hasF = (fid) => !fid || Store.folders.some((x) => x.id === fid); r.moved = 0; r.trashed = 0;
      /* v1.90.3: vários downloads ao mesmo tempo (notas 2, anexos 4); disco cheio para tudo com aviso; Parar interrompe todos */
      r.cur = new Map(); const fatal = (e) => e && (e.stopped || e.space || e.name === 'QuotaExceededError' || /quota|space|espaço/i.test(e.message || ''));
      const pool = async (items, n, fn) => { let i = 0, err = null;
        await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (!err && i < items.length) { if (this.rpStop) { err = err || Object.assign(new Error('restauração parada'), { stopped: true }); break; } const f = items[i++]; r.cur.set(f.id, f); tick();
          try { await fn(f); } catch (e) { if (fatal(e)) { err = err || (e.stopped ? e : Object.assign(new Error('o tablet ficou sem espaço para gravar os arquivos. Libere espaço e toque em Restaurar de novo (continua de onde parou).'), { space: true })); this.stopRestore(); } else { console.warn('restaurar', f.name, e); r.fail++; } }
          finally { r.cur.delete(f.id); r.done++; tick(); } } }));
        if (err) throw err; };
      const restored = [];
      r.phase = 'Notas';
      await pool(nTodo, 2, async (f) => {
        const remote = await readNoteFile(await this.download(f)), id = remote && remote.id; if (!id) return;
        const local = Store.heads[id];
        const Lh = LH && LH[id]; if (Lh && hasF(Lh.folderId)) remote.folderId = Lh.folderId || null; /* a pasta da lista do backup vale */
        if (!local || (remote.updated || 0) > (local.updated || 0)) { await Store.putNote(remote, { sync: false }); r.notes++; restored.push(id);
          if (LH && !Lh && (remote.updated || 0) <= saved) { await Store.trashNote(id, 'restaurar'); r.trashed++; } }
        const e0 = this.entry('n:' + id) || { id: f.id, parent: (f.parents || [])[0] }; if (e0.id === f.id) e0.rmt = f.modifiedTime; Store.driveMap['n:' + id] = e0; /* só depois de gravada: se parar no meio, esta nota é baixada de novo */
        if (r.notes && r.notes % 5 === 0 && typeof Library !== 'undefined') try { Library.render(); } catch (_) {} /* as notas já aparecem enquanto o resto baixa */
        if (r.done % 10 === 0) await Store.saveDriveMap();
      });
      await Store.saveDriveMap();
      /* v1.90.4: arruma também o que veio nas restaurações anteriores: pasta da lista; fora da lista → Lixeira. Só nota não editada depois do backup. */
      if (LH) { r.phase = 'Arrumando pastas'; r.cur.clear(); tick();
        for (const [id, h] of Object.entries({ ...Store.heads })) {
          if (this.rpStop) break; const L = LH[id];
          if (!L) { if ((h.updated || 0) <= saved) { try { await Store.trashNote(id, 'restaurar'); r.trashed++; } catch (e) { console.warn('lixeira', id, e); } } continue; }
          const want = L.folderId || null; if ((h.folderId || null) === want || !hasF(want) || (h.updated || 0) > Math.max(L.updated || 0, saved)) continue;
          try { const n = await Store.getNote(id); if (n) { n.folderId = want; await Store.putNote(n, { sync: false }); r.moved++; } } catch (e) { console.warn('mover', id, e); }
        } tick(); }
      if (typeof Library !== 'undefined') try { Library.render(); } catch (_) {}
      /* v1.90.1: anexos (PDFs/imagens) DEPOIS das notas; anexo que falhar não para o resto */
      r.phase = 'PDFs e imagens';
      for (const f of blobs) { const id = blobId(f); if (!this.entry('b:' + id)) Store.driveMap['b:' + id] = { id: f.id, parent: (f.parents || [])[0] }; }
      await pool(bTodo, 4, async (f) => { let b = await this.download(f, 'blob'); if (f.appProperties && f.appProperties.ext && typeof PdfExt !== 'undefined') try { b = (await PdfExt.flat(b)) || b; } catch (e) { console.warn('PDF de fora', e); } /* v2.75.0 */ await DB.put('blobs', b, blobId(f)); r.blobs++; if (r.done % 25 === 0) await Store.saveDriveMap(); });
      await Store.saveDriveMap();
      /* miniaturas no fim (com os PDFs já baixados); notas sem miniatura ganham uma */
      r.phase = 'Miniaturas'; r.cur.clear(); const thumbs = [...new Set(restored.concat(Object.keys(Store.heads).filter((id) => !Store.heads[id].thumb)))]; r.th = [0, thumbs.length];
      for (const id of thumbs) { if (this.rpStop) break; try { const nt = await Store.getNote(id); r.name = (nt && nt.title) || ''; tick(); const th = nt && await makeThumb(nt); if (th) await Store.setThumb(id, th); } catch (_) {} r.th[0]++; tick(); }
      if (typeof Library !== 'undefined') try { Library.render(); } catch (_) {}
      r.phase = 'Histórico de estudo'; r.name = 'estudo.json'; tick();
      let study = 0; /* v1.0.4: histórico de estudo — junta as sessões (pelo id) com as daqui */
      try {
        for (const f of uniq(await this.query(prop('study')), await this.query(`name = 'estudo.json'`))) {
          const R = (await this.download(f, 'json')).log; if (!R) continue;
          study += await this.mergeStudy(R);
        }
      } catch (e) { if (e.stopped) throw e; console.warn('restaurar estudo', e); }
      /* v1.90.5: configurações (as de um app que não estava zerado, a mais recente) e rascunhos de quando errou */
      r.phase = 'Configurações'; r.name = 'configuracoes.json'; tick();
      try {
        const cf = []; for (const f of uniq(await this.query(prop('cfg')), await this.query(`name = 'configuracoes.json'`))) { try { cf.push(await this.download(f, 'json')); } catch (e) { if (e.stopped) throw e; } }
        cf.sort((a, b) => (!!a.fresh - !!b.fresh) || (b.saved || 0) - (a.saved || 0));
        if (cf[0]) { const full = !!Store.settings.cfgFresh || !!Store.fresh; await this.configApply(cf[0], full); r.settings = full; }
        for (const f of uniq(await this.query(prop('ink')), await this.query(`name = 'rascunhos-erros.json'`))) { try { r.ink = (r.ink || 0) + await this.inkApply(await this.download(f, 'json')); } catch (e) { if (e.stopped) throw e; } }
      } catch (e) { if (e.stopped) throw e; console.warn('restaurar configurações', e); }
      if (!r.fail && !this.rpStop && Store.settings.cfgFresh) { delete Store.settings.cfgFresh; Store.saveSettings(); }
      if (!r.fail && !this.rpStop && typeof DriveTidy !== 'undefined') try { r.phase = 'Reconhecendo as pastas do Drive'; r.name = ''; tick(); await DriveTidy.adopt(); } catch (e) { if (e.stopped) throw e; console.warn('pastas do Drive', e); } /* v2.32: o backup continua nas mesmas pastas */
      r.study = study; r.phase = 'Concluída'; r.name = ''; r.end = Date.now(); tick();
      this.lastRestore = { notes: noteFiles.length, blobs: blobs.length, fail: r.fail, lib: best, study }; /* v1.0.3: resumo para a mensagem */
      return r.notes;
    } catch (e) {
      await Store.saveDriveMap().catch(() => {});
      r.end = Date.now(); r.phase = e.stopped ? 'Parada' : 'Erro'; r.err = e.stopped ? '' : e.message; tick();
      if (typeof Library !== 'undefined') try { Library.render(); } catch (_) {}
      throw e;
    } finally { this.restoring = false; if (r.cur) r.cur.clear();
      if (r.phase === 'Concluída' && this.configured()) { try { Store.dirty.lib = Date.now(); Store.saveDirty(); this.cfg.cfgSig = null; Store.saveSettings(); } catch (_) {} setTimeout(() => this.sync(), 1500); } /* v1.92: backup em dia logo depois de restaurar (lista + configurações) */
    }
  },
};
if (typeof importScripts !== 'function') { // só no app (no service worker este arquivo é usado sem tela)
  window.addEventListener('online', () => Drive.schedule());
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') {
      if (!Drive.configured()) return;
      Drive.requestBgSync(); // se o app for pausado no meio, o Android termina o envio depois
      if (Drive.hasAuth()) { Drive.schedule.cancel(); Drive.sync(false, { background: true }); } // saindo do app: salva as notas (PDF continua esperando)
    } else { const before = Drive.cfg.lastBgSync; await Store.reloadSyncState(); Drive.refreshStatus(); if (Drive.cfg.lastBgSync && Drive.cfg.lastBgSync !== before) toast('Backup concluído em segundo plano ✓', 2200); }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', async (e) => { if (e.data && e.data.type === 'traco-synced') { await Store.reloadSyncState(); Drive.refreshStatus(); } });
  setInterval(() => { if (Drive.configured() && Drive.state !== 'busy' && Drive.state !== 'ok' && Drive.hasAuth()) Drive.sync(); }, 120000);
}

/* arquivo .traco da nota: JSON montado página por página (sem um texto gigante na memória) e compactado (gzip, ~4× menor) */
async function noteFileBlob(note, onProgress, stop) { /* stop() = true → desiste no meio (devolve null) */
  const { pages, ...rest } = note, head = JSON.stringify({ ...rest, pages: [] }, ptsJSON) /* v1.84: traços guardados fora das páginas (T.gink, tecOut) */, k = head.lastIndexOf('"pages":[]');
  const chunks = (function* () { yield head.slice(0, k) + '"pages":['; for (let i = 0; i < pages.length; i++) { onProgress && onProgress(i + 1, pages.length); yield (i ? ',' : '') + JSON.stringify(pages[i], ptsJSON); } yield ']' + head.slice(k + 10); })();
  const pause = () => new Promise((r) => setTimeout(r, 0)); // entre uma página e outra: a tela não trava
  if (typeof CompressionStream === 'undefined') { const parts = []; for (const c of chunks) { parts.push(c); await pause(); } return { blob: new Blob(parts, { type: 'application/json' }), mime: 'application/json' }; }
  const cs = new CompressionStream('gzip'), out = new Response(cs.readable).blob(), w = cs.writable.getWriter(), enc = new TextEncoder();
  for (const c of chunks) for (let o = 0; o < c.length; o += 262144) { if (stop && stop()) { out.catch(() => {}); w.abort().catch(() => {}); return null; } await w.write(enc.encode(c.slice(o, o + 262144))); await pause(); } // pedaços pequenos: compactar não segura a tela
  await w.close();
  return { blob: await out, mime: 'application/gzip' };
}
async function readNoteFile(res) { // aceita o formato antigo (JSON puro) e o novo (compactado)
  const buf = new Uint8Array(await res.arrayBuffer());
  const text = buf[0] === 0x1f && buf[1] === 0x8b ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(buf);
  return JSON.parse(text);
}
