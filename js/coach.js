'use strict';
/* ===== v2.1 — Drive como ponte dos pedidos de IA =====
   AIFiles: pasta "Traço Notas › IA" com arquivos FIXOS, reescritos no lugar (pedido: não lotar o Drive com repetidos).
   Coach: só acha a matéria pelo nome escrito na resposta. A Orientação saiu na v2.84.0 (ele não usava). */
const AIFiles = {
  async dir() {
    const root = await Drive.ensureFolder(); let e = Drive.entry('aidir'), dir = e && e.id;
    if (dir) { try { const f = await Drive.api('GET', `https://www.googleapis.com/drive/v3/files/${dir}?fields=id,trashed`); if (f.trashed) dir = null; } catch (er) { if (er.status !== 404) throw er; dir = null; } }
    if (!dir) { dir = (await Drive.folderFor('IA', root, { traco: 'aidir' }, 'aidir')).id; await Drive.setEntry('aidir', { id: dir, parent: root }); }
    return dir;
  },
  /* grava `text` no arquivo fixo `name` (atualiza o mesmo arquivo; cria só se não existir ou foi apagado) */
  /* v2.3.3: `prog(fase, valor)` = feedback do envio: 'wait' (outra sincronização usando o Drive), 'dir' (pasta), 'check' (arquivo), 'up' (0–1), 'done' ({ms, bytes}) */
  async put(name, text, prog) {
    if (!(Drive.configured() && Drive.hasAuth())) throw new Error('Drive não conectado');
    const say = (f, v) => { try { prog && prog(f, v); } catch (_) {} }, t0 = Date.now(), bytes = new Blob([text]).size;
    let started = false; const waitT = setTimeout(() => { if (!started) say('wait'); }, 400);
    const job = async () => {
      started = true; clearTimeout(waitT); say('dir');
      const dir = await this.dir(), key = 'aif:' + name, e = Drive.entry(key); say('check');
      if (e && e.id) {
        try { const f = await Drive.api('GET', `https://www.googleapis.com/drive/v3/files/${e.id}?fields=id,trashed`);
          if (!f.trashed) { say('up', 0); await this.xhr('PATCH', `https://www.googleapis.com/upload/drive/v3/files/${e.id}?uploadType=media&fields=id`, new Blob([text], { type: 'text/plain; charset=UTF-8' }), { 'Content-Type': 'text/plain; charset=UTF-8' }, (x) => say('up', x)); await Drive.setEntry(key, { ...e, at: Date.now(), size: text.length, bytes }); say('done', { ms: Date.now() - t0, bytes }); return e.id; } }
        catch (er) { if (er.status !== 404) throw er; }
      }
      say('up', 0);
      const b = 'traco' + uid(), body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [dir], mimeType: 'text/plain', appProperties: { traco: 'ai' } })}\r\n--${b}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n`, text, `\r\n--${b}--`]);
      const f = await this.xhr('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', body, { 'Content-Type': 'multipart/related; boundary=' + b }, (x) => say('up', x));
      await Drive.setEntry(key, { id: f.id, parent: dir, at: Date.now(), size: text.length, bytes }); say('done', { ms: Date.now() - t0, bytes }); return f.id;
    };
    try { return await (navigator.locks ? navigator.locks.request('traco-drive', job) : job()); } finally { clearTimeout(waitT); }
  },
  /* envio com porcentagem (o fetch não informa o progresso da subida); 401 → renova a chave uma vez, como o Drive.api */
  async xhr(method, url, body, headers, onPct) {
    const go = (tok) => new Promise((ok, no) => {
      const x = new XMLHttpRequest(); x.open(method, url); x.timeout = 180000; x.setRequestHeader('Authorization', 'Bearer ' + tok);
      for (const h in headers) x.setRequestHeader(h, headers[h]);
      if (onPct && x.upload) x.upload.onprogress = (ev) => { if (ev.lengthComputable && ev.total) onPct(ev.loaded / ev.total); };
      x.onload = () => { if (x.status >= 200 && x.status < 300) { onPct && onPct(1); let j = {}; try { j = JSON.parse(x.responseText || '{}'); } catch (_) {} ok(j); } else { const e = new Error(`Drive ${x.status}: ${(x.responseText || '').slice(0, 200)}`); e.status = x.status; no(e); } };
      x.onerror = () => no(new Error('Sem conexão com o Drive')); x.ontimeout = () => no(new Error('O Drive demorou demais para responder'));
      x.send(body);
    });
    const tok = await Drive.getToken();
    try { return await go(tok); } catch (e) {
      if (e.status !== 401) throw e;
      if (Drive.native() && tok) { try { await Native.ask('driveForget', tok); } catch (_) {} }
      Drive.token = null; Drive.exp = 0; Drive.persistTok(); return go(await Drive.getToken());
    }
  },
  kb(n) { return n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1000)) + ' KB'; },
  why(e) { const m = String((e && e.message) || e || ''); return /Precisa conectar|needAuth/i.test(m) ? 'a conta do Google precisa ser conectada de novo (Configurações → Google Drive)' : /^Drive 403/.test(m) ? 'o Drive recusou (permissão ou limite de uso); tente daqui a pouco' : /^Drive 5\d\d/.test(m) ? 'o Drive está instável agora; tente de novo' : !navigator.onLine ? 'sem internet' : m.replace(/^Drive \d+: /, '').slice(0, 140) || 'erro desconhecido'; },
  /* v2.3.3: janela de progresso dos envios da aba IA — etapas (montar → pasta → enviar → pronto), barra com % e KB,
     e, se falhar, o motivo com "Tentar de novo" / "Continuar sem o Drive" (antes: só "Enviando ao Drive…" e o erro ia para o console).
     Devolve {text, sent, info} ou null se cancelou/falhou ao montar. */
};

const Coach = {
  subjByName(n) { const k = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); const f = Store.folders.find((x) => x.subject && k(x.name) === k(n)); return f ? subjectOfNote('f:' + f.id) : null; },
};
