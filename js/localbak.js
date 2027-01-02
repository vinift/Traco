'use strict';
/* ===== v1.90: cópia automática no tablet (só no app nativo com o APK novo) =====
   Relato de 11/12/2026: o app abriu zerado e a única saída foi baixar ~1000 arquivos do Drive. Agora o app guarda uma 2ª cópia
   FORA do WebView, em Documentos/Traço/Backup (LocalBak.kt), com os mesmos arquivos do backup do Drive:
   nota-<id>.traco (noteFileBlob), arquivo-<id>.pdf|img (anexos), biblioteca.json, estudo.json e configuracoes.json.
   Só grava o que mudou (meta 'localBak': {n: {id: updated}, b: {id: nome}, sig: {…}, at}). Restaurar lê de volta por
   __native/bak/<nome> (sem internet). Depois de reinstalar o app, "Escolher a pasta da cópia…" (seletor do Android). */
const LocalBak = {
  _tch: -1e9, MIN_FREE: 1.5 * 1024 ** 3, st: null, running: false, again: false, _t: 0, last: null,
  ok() { return typeof Native !== 'undefined' && Native.on && typeof TracoNative !== 'undefined' && typeof TracoNative.bakWrite === 'function'; },
  on() { return this.ok() && Store.settings && Store.settings.localBak !== false && !DB.mem && !(typeof Drive !== 'undefined' && Drive.restoring); },
  async state() { if (!this.st) { this.st = (await DB.get('meta', 'localBak')) || {}; this.st.n = this.st.n || {}; this.st.b = this.st.b || {}; this.st.sig = this.st.sig || {}; } return this.st; },
  save() { return DB.put('meta', this.st, 'localBak').catch(() => {}); },
  list() { try { const r = JSON.parse(TracoNative.bakList()); r.files = r.files || []; return r; } catch (e) { return { files: [], src: 'own' }; } },
  /* v2.40.5: o Android grava fora da vez da página (bakWriteA/bakListA/bakDeleteA, APK ≥ 1.0.51); antes a tela esperava o arquivo inteiro ser gravado.
     No APK antigo, arquivo grande espera a nota fechar ou o app sair da tela (wait). `tar` = o que estava rodando, para o relatório de problema. */
  A() { return typeof TracoNative.bakWriteA === 'function'; }, BIG: 1.5 * 1048576,
  wait(size) { return !this.A() && size > this.BIG && typeof Editor !== 'undefined' && !!Editor.note && document.visibilityState === 'visible'; },
  log(o, t0) { if (typeof BugRec !== 'undefined') BugRec.push('tar', { o, ...(t0 ? { ms: Math.round(performance.now() - t0) } : {}) }); },
  async listA() { if (!this.A()) return this.list(); const r = await Native.ask('bakListA'); r.files = r.files || []; return r; },
  async del(name) { try { if (this.A()) await Native.ask('bakDeleteA', name); else TracoNative.bakDelete(name); } catch (_) {} },
  async put(blob, name) { const t0 = performance.now(), id = await Native.put(blob, name), t1 = performance.now(); this.log('gravando ' + name + ' ' + Math.round(blob.size / 1024) + ' KB');
    const err = this.A() ? (await Native.ask('bakWriteA', id, name)).err : TracoNative.bakWrite(id, name); this.log('gravou (envio ' + Math.round(t1 - t0) + ' ms)', t1); if (err) throw new Error(err); },
  /* v2.6.9: nome já ocupado por um arquivo que o app não "possui" (sobra de outra instalação: o Android não deixa ver nem apagar) →
     "Failed to build unique file" ao renomear, e a cópia parava ali para sempre. Tenta "<nome>~2.ext", "~3"… (a restauração tira o ~N). */
  /* v2.28.2 (Sentry TRACO-4, 18/12: estudo.json e estudo~2…~5.json todos ocupados por sobras de reinstalações → a cópia falhava a
     cada rodada): depois do ~5 tenta 3 nomes com número único (~<tempo>); prefer = o nome que esta instalação já usa (nota). */
  async putAs(blob, base, ext, prefer) {
    const busy = (e) => /unique|exists|UNIQUE/i.test(e.message || ''), names = [];
    if (prefer) names.push(prefer); for (let k = 1; k <= 5; k++) names.push(base + (k > 1 ? '~' + k : '') + ext);
    const t = Date.now() % 1e9; for (let i = 0; i < 3; i++) names.push(base + '~' + (t + i) + ext);
    let last = null; for (const name of [...new Set(names)]) { try { await this.put(blob, name); return name; } catch (e) { if (!busy(e)) throw e; last = e; } }
    throw last;
  },
  sigOf(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return s.length + ':' + h; },
  /* v2.12.3: os .json também podem esbarrar num arquivo de mesmo nome que o app não possui (relato de 14/12: configuracoes.json e
     estudo.json falhando a cada cópia) → grava como "<nome>~2.json"… e lembra o nome em st.jn; a restauração pega o mais novo */
  async putPack(key, name, have) { /* v2.64.0: o worker lê, compara e monta; aqui só grava */
    const jn = this.st.jn || (this.st.jn = {}), cur = jn[key] || name, r = await Pack.json(key, have.has(cur) ? this.st.sig[key] : null, { trash: 1 }); if (!r.blob) return 0; await this.keepJson(key, name, cur, r.blob, r.sig); return 1; },
  async keepJson(key, name, cur, blob, sig) {
    let used = cur; try { await this.put(blob, cur); } catch (e) { if (!/unique|exists|UNIQUE/i.test(e.message || '')) throw e; used = await this.putAs(blob, name.replace(/\.json$/, ''), '.json'); }
    this.st.jn[key] = used; this.st.sig[key] = sig; },
  async putJson(key, name, obj) { if (obj.stop && obj.stop()) { this.again = true; return 0; } const js = JSON.stringify(obj.data()), sig = this.sigOf(js), jn = this.st.jn || (this.st.jn = {}), cur = jn[key] || name; if (this.st.sig[key] === sig && obj.have.has(cur)) return 0;
    const blob = new Blob(['{"v":1', obj.log ? ',"log":' + js : js.length > 2 ? ',' + js.slice(1, -1) : '', ',"saved":' + Date.now() + '}'], /* v2.63.1: monta com o texto já pronto (antes lia e escrevia os 12 MB outra vez: 417 ms parado) */ { type: 'application/json' }); await this.keepJson(key, name, cur, blob, sig); return 1; },
  schedule(ms = 90000) { if (!this.on()) return; clearTimeout(this._t); this._t = setTimeout(() => this.run(), ms); },
  busy() { return document.visibilityState === 'visible' && typeof Drive !== 'undefined' && Drive.userBusy && (Drive.userBusy() || (!this.pk() && performance.now() - this._tch < 25000)); }, /* sem o worker (v2.63.1): dedo na tela também adia, porque a montagem segura a tela */
  pk() { return typeof Pack !== 'undefined' && Pack.ok(); }, /* v2.64.0: a montagem dos arquivos sai da linha da tela */
  async run(manual = false, onProg) {
    if (!this.on()) return 0;
    if (this.running) { this.again = true; return 0; }
    if (!manual && this.busy()) { this.schedule(30000); return 0; }
    this.log('cópia no tablet: começo'); this.running = true; let n = 0, bad = 0, err1 = null; const H = manual ? Progress.open('Copiando para o tablet', { unit: 'arquivos', phase: 'Conferindo o que mudou' }) : null; /* v2.7.0 */
    if (H) { const o = onProg; onProg = (i, t) => { H.set({ done: i, total: t, phase: 'Copiando anexos e notas', fail: bad }); o && o(i, t); }; } const fail = (e, what) => { bad++; if (!err1) err1 = new Error(what + ': ' + (e.message || e)); };
    try {
      { const d = await Native.ask('diskStat', false); if (d && d.free >= 0 && d.free < this.MIN_FREE) { this.last = 'pouco espaço livre no tablet (' + fmtBytes(d.free) + ')'; if (H) H.fail('Cópia parada: ' + this.last); return 0; } } /* não enche o tablet: falta de espaço é justamente o que derruba o banco */
      const st = await this.state(), have = new Set((await this.listA()).files.map((f) => f.n));
      /* anexos (PDFs e imagens): não mudam depois de criados — grava uma vez */
      const keys = await DB.keys('blobs'), kset = new Set(keys);
      const todo = keys.filter((id) => !(st.b[id] && have.has(st.b[id])));
      st.nf = st.nf || {}; const nName = (id) => st.nf[id] || 'nota-' + id + '.traco'; /* v2.6.9: nome alternativo (~N) da nota, se o normal estava ocupado */
      const notes = Object.entries(Store.heads).filter(([id, h]) => !(st.n[id] === (h.updated || 0) && have.has(nName(id))));
      const total = todo.length + notes.length, stop = () => !manual && this.busy(); let done = 0;
      for (const id of todo) {
        if (!manual && this.busy()) { this.again = true; break; }
        const blob = await Store.getBlob(id); done++; if (!blob) continue; if (!manual && this.wait(blob.size)) continue;
        try { st.b[id] = await this.putAs(blob, 'arquivo-' + id, blob.type === 'application/pdf' ? '.pdf' : '.img'); n++; await this.save(); } catch (e) { fail(e, 'arquivo-' + id); } /* v2.6.9: um arquivo com erro não para o resto */
        onProg && onProg(done, total);
      }
      for (const id of Object.keys(st.b)) if (!kset.has(id)) { await this.del(st.b[id]); delete st.b[id]; }
      /* notas: só as que mudaram desde a última cópia */
      const keepNote = async (id, blob, up) => { const nm = await this.putAs(blob, 'nota-' + id, '.traco', st.nf[id]); if (nm !== 'nota-' + id + '.traco') st.nf[id] = nm; else delete st.nf[id]; st.n[id] = up; n++; await this.save(); };
      for (const [id, h] of notes) {
        if (!manual && this.busy()) { this.again = true; break; }
        st.sz = st.sz || {}; if (!manual && this.wait(st.sz[id] || 0)) { done++; continue; }
        const open = typeof Editor !== 'undefined' && Editor.note && Editor.note.id === id;
        if (this.pk()) { let r = null; try { r = await Pack.note(id); } catch (e) { if (this.pk()) { fail(e, 'nota ' + ((h && h.title) || id)); done++; continue; } } /* worker não abriu: segue pelo caminho antigo */
          if (r) { done++; if (r.changed) { this.again = true; continue; } if (r.none) continue;
            try { st.sz[id] = r.blob.size; if (!manual && this.wait(r.blob.size)) { await this.save(); continue; } await keepNote(id, r.blob, r.updated); } catch (e) { fail(e, 'nota ' + ((h && h.title) || id)); } onProg && onProg(done, total); continue; } }
        const note = open ? Editor.note : await Store.getNote(id); done++; if (!note) continue;
        try { const nb = await noteFileBlob(note, null, stop); if (!nb) { this.again = true; break; } st.sz[id] = nb.blob.size; if (!manual && this.wait(nb.blob.size)) { await this.save(); continue; } await keepNote(id, nb.blob, h.updated || 0); } catch (e) { fail(e, 'nota ' + ((h && h.title) || id)); }
        onProg && onProg(done, total);
      }
      for (const id of Object.keys(st.n)) if (!Store.heads[id] && !(Store.trash && Store.trash.notes && Store.trash.notes[id])) { await this.del(nName(id)); delete st.n[id]; delete st.nf[id]; } /* apagada de vez (fora da lixeira) */
      /* lista de pastas/notas, histórico de estudo e configurações */
      let pk = this.pk();
      if (pk) try { for (const [k, f] of [['lib', 'biblioteca.json'], ['study', 'estudo.json'], ['set', 'configuracoes.json'], ['ink', 'rascunhos-erros.json']]) { if (stop()) { this.again = true; break; } n += await this.putPack(k, f, have); } }
        catch (e) { if (this.pk()) throw e; pk = false; } /* v2.106.1 (TRACO-A): o worker não abriu (falha de rede ao buscar os arquivos dele) → listas pelo caminho antigo, como já era com as notas; antes a cópia parava aqui */
      if (!pk) {
      if (Store.folders.length || Object.keys(Store.heads).length) {
        const heads = {}; for (const [k, v] of Object.entries(Store.heads)) heads[k] = { ...v, thumb: undefined, texts: undefined };
        n += await this.putJson('lib', 'biblioteca.json', { have, stop, data: () => ({ folders: Store.folders, heads, groups: Store.settings.presetGroups, fades: Store.settings.fades || {}, trash: Store.trash }) });
      }
      const L = await DB.get('meta', 'studyLog'); if (L && (L.sessions || L.days)) n += await this.putJson('study', 'estudo.json', { have, stop, data: () => L, log: 1 });
      if (stop()) this.again = true; else { const P = await Drive.configPack(); n += await this.putJson('set', 'configuracoes.json', { have, stop, data: () => P }); } /* v1.90.5: mesmo pacote do Drive (configurações, itens copiados, páginas, Lixeira) */
      if (stop()) this.again = true; else { const I = await Drive.inkPack(); if (Object.keys(I.ink).length) n += await this.putJson('ink', 'rascunhos-erros.json', { have, stop, data: () => I }); }
      }
      st.at = Date.now(); await this.save(); this.last = bad ? `${bad} ${bad === 1 ? 'arquivo' : 'arquivos'} com erro` : null;
      if (err1) { console.warn('cópia no tablet', err1); logError(err1, 'cópia no tablet'); }
      if (H) { const m = n ? `Cópia no tablet atualizada (${n} ${n === 1 ? 'arquivo' : 'arquivos'})` : 'Cópia no tablet já estava em dia'; if (bad) H.fail(m + `, ${bad} com erro. ${whyMsg(err1)}`); else H.ok(m); }
    } catch (e) { console.warn('cópia no tablet', e); logError(e, 'cópia no tablet'); if (H) H.fail('A cópia no tablet não terminou. ' + whyMsg(e)); }
    finally { this.running = false; if (this.again) { this.again = false; this.schedule(60000); } }
    return n;
  },
  /* restaura da cópia do tablet (sem internet). Mesmas regras do "Restaurar do Drive": nota mais nova substitui; o resto fica. */
  async restore(onProg) {
    const L = this.list(), files = L.files; if (!files.length) throw new Error('nenhuma cópia encontrada no tablet');
    let get = async (name) => { const r = await fetch('__native/bak/' + encodeURIComponent(name), { cache: 'no-store' }); if (!r.ok) throw new Error(name + ': ' + r.status); return r; };
    const names = new Set(files.map((f) => f.n)), out = { notes: 0, blobs: 0, fail: 0, study: 0, settings: false };
    { /* v2.12.3: "<nome>~N.json" (nome alternativo) → vale o mais novo de cada .json, lido pelo nome normal */
      const alt = new Map(); for (const f of files) { const m = /^(.+?)~\d+\.json$/.exec(f.n) || /^(.+)\.json$/.exec(f.n); if (!m) continue; const b = m[1] + '.json', o = alt.get(b); if (!o || (f.t || 0) > (o.t || 0)) alt.set(b, f); }
      const real = new Map([...alt].map(([b, f]) => [b, f.n])), get0 = get; for (const b of real.keys()) names.add(b); get = (name) => get0(real.get(name) || name); }
    const wasFresh = Store.fresh && !Object.keys(Store.heads).length;
    if (names.has('configuracoes.json')) { try { const j = await (await get('configuracoes.json')).json(); if (j) { const full = wasFresh || !!Store.settings.cfgFresh; await Drive.configApply(j, full); out.settings = full; } } catch (e) { console.warn('configurações da cópia', e); } }
    if (names.has('rascunhos-erros.json')) { try { await Drive.inkApply(await (await get('rascunhos-erros.json')).json()); } catch (e) { console.warn('rascunhos da cópia', e); } }
    if (Store.settings.cfgFresh) { delete Store.settings.cfgFresh; Store.saveSettings(); }
    if (names.has('biblioteca.json')) {
      try { const j = await (await get('biblioteca.json')).json();
        for (const f of j.folders || []) if (!Store.folders.find((x) => x.id === f.id)) Store.folders.push(f);
        if (j.groups) for (const g of j.groups) if (!(Store.settings.groupGone || {})[g.id] && !Store.settings.presetGroups.find((x) => x.id === g.id)) Store.settings.presetGroups.push(g);
        if (typeof Drive !== 'undefined') Drive.mergeFades(j);
        await DB.put('meta', Store.folders, 'folders'); Store.saveSettings();
      } catch (e) { console.warn('biblioteca da cópia', e); }
    }
    const blobs = files.filter((f) => /^arquivo-.+\.(pdf|img)$/.test(f.n)), notes = files.filter((f) => /^nota-.+\.traco$/.test(f.n)), total = blobs.length + notes.length; let done = 0;
    const local = new Set(await DB.keys('blobs')), st = await this.state();
    const sniff = (u8) => u8[0] === 0x89 && u8[1] === 0x50 ? 'image/png' : u8[0] === 0xff && u8[1] === 0xd8 ? 'image/jpeg' : u8[0] === 0x52 && u8[8] === 0x57 ? 'image/webp' : u8[0] === 0x47 && u8[1] === 0x49 ? 'image/gif' : 'application/octet-stream';
    for (const f of blobs) {
      const id = f.n.replace(/^arquivo-/, '').replace(/\.(pdf|img)$/, '').replace(/~\d+$/, ''); /* v2.6.9: nome alternativo */
      if (!local.has(id)) { try { const buf = new Uint8Array(await (await get(f.n)).arrayBuffer()); await DB.put('blobs', new Blob([buf], { type: f.n.endsWith('.pdf') ? 'application/pdf' : sniff(buf) }), id); out.blobs++; } catch (e) { console.warn('anexo da cópia', f.n, e); out.fail++; } }
      st.b[id] = f.n; onProg && onProg(++done, total);
    }
    for (const f of notes) {
      try { const remote = await readNoteFile(await get(f.n)), id = remote && remote.id; if (id) { const h = Store.heads[id]; if (!h || (remote.updated || 0) > (h.updated || 0)) { await Store.putNote(remote, { sync: false }); out.notes++; const t = await makeThumb(remote); if (t) await Store.setThumb(id, t); } st.n[id] = remote.updated || 0; } }
      catch (e) { console.warn('nota da cópia', f.n, e); out.fail++; }
      onProg && onProg(++done, total);
    }
    await this.save();
    if (names.has('estudo.json') && typeof Drive !== 'undefined') { try { const j = await (await get('estudo.json')).json(); if (j && j.log) out.study = await Drive.mergeStudy(j.log); } catch (e) { console.warn('estudo da cópia', e); } }
    this.lastRestore = out; return out;
  },
  async restoreAsk(after) {
    const I = this.info(); if (!I.n) { toast('Nenhuma cópia encontrada no tablet. Se você reinstalou o app, toque em "Escolher a pasta da cópia…" e aponte para Documentos › Traço › Backup.', 6000); return false; }
    if (!(await confirmBox('Restaurar da cópia do tablet', `Trazer as notas da cópia guardada no tablet (${I.notes} ${I.notes === 1 ? 'nota' : 'notas'}, ${fmtBytes(I.size)}${I.t ? ', de ' + new Date(I.t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : ''})? Não precisa de internet. Notas mais novas na cópia substituem as daqui; as demais ficam como estão.`, 'Restaurar'))) return false;
    const ok = await this.restoreUI(); if (ok) after && after(); return ok;
  },
  /* v2.7.0: restauração com a janela de progresso padrão */
  async restoreUI() {
    const H = Progress.open('Restaurando do tablet', { unit: 'arquivos', phase: 'Lendo a cópia', tip: 'Não precisa de internet. Pode minimizar e continuar usando o app.' });
    try { const r = await this.restore((i, t) => H.set({ done: i, total: t, phase: 'Trazendo anexos e notas' }));
      const m = `${r.notes} nota(s) restaurada(s) da cópia do tablet` + (r.blobs ? `, ${r.blobs} anexo(s)` : '') + (r.study ? `, ${r.study} sessão(ões) de estudo` : '') + (r.settings ? ', configurações de volta' : '');
      H.set({ fail: r.fail }); if (r.fail) H.fail(m + `; ${r.fail} com erro`); else H.ok(m);
      if (typeof Library !== 'undefined') Library.render(); return true;
    } catch (e) { H.fail('Não deu para restaurar. ' + whyMsg(e)); return false; }
  },
  async pickFolder() { const r = await Native.ask('bakPick'); return !!(r && r.ok); },
  info() { const L = this.list(); let size = 0, notes = 0; for (const f of L.files) { size += f.s || 0; if (/^nota-/.test(f.n)) notes++; } const t = L.files.reduce((m, f) => Math.max(m, f.t || 0), 0); return { n: L.files.length, notes, size, t, src: L.src, tree: L.tree }; },
};
function fmtBytes(b) { if (!(b >= 0)) return '?'; if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + ' KB'; if (b < 1024 ** 3) return (b / 1048576).toFixed(b < 10 * 1048576 ? 1 : 0).replace('.', ',') + ' MB'; return (b / 1024 ** 3).toFixed(2).replace('.', ',') + ' GB'; }
if (typeof importScripts !== 'function') {
  addEventListener('pointerdown', () => { LocalBak._tch = performance.now(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && LocalBak.on()) { clearTimeout(LocalBak._t); LocalBak.run(); } });
  setInterval(() => { if (document.visibilityState === 'visible' && LocalBak.on() && !LocalBak.running) LocalBak.run(); }, 5 * 60000);
  setTimeout(() => LocalBak.schedule(60000), 5000);
}
