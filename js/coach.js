'use strict';
/* ===== v2.1 — Orientação da IA (o que revisar), com o Drive como ponte =====
   AIFiles: pasta "Traço Notas › IA" com arquivos FIXOS, reescritos no lugar (pedido: não lotar o Drive com repetidos):
     traco-revisao.txt (retrato do estudo para a orientação) e traco-flashcards.txt (material dos flashcards).
   Coach: monta o retrato (questões erradas/dúvida com enunciado e gabarito, acertos por matéria/assunto, tempo estudado,
   flashcards mais esquecidos, texto das notas escritas — sem PDFs de aula), manda ao Drive e copia um comando curto para o chat.
   A resposta (JSON {"traco_rev":1,…}) volta por "Colar orientação" (o app só enxerga no Drive o que ele mesmo criou) → meta 'coach'
   → página com prioridades e botões (questões, flashcards, página da nota, O que revisar). */
const AIFiles = {
  async dir() {
    const root = await Drive.ensureFolder(); let e = Drive.entry('aidir'), dir = e && e.id;
    if (dir) { try { const f = await Drive.api('GET', `https://www.googleapis.com/drive/v3/files/${dir}?fields=id,trashed`); if (f.trashed) dir = null; } catch (er) { if (er.status !== 404) throw er; dir = null; } }
    if (!dir) { dir = (await Drive.createFolder('IA', root, { traco: 'aidir' })).id; await Drive.setEntry('aidir', { id: dir, parent: root }); }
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
  async flow(title, file, build) {
    const drv = typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth();
    const S = [['build', 'Montar o material'], ['dir', 'Abrir a pasta Traço Notas › IA'], ['up', 'Enviar ' + file], ['done', 'Pronto no Drive']].filter((x) => drv || x[0] === 'build');
    const rows = {}, list = el('div', { class: 'aip-steps' });
    for (const [k, t] of S) { const r = { ic: el('span', { class: 'aip-ic' }, '○'), sub: el('small', { class: 'aip-sub' }) }; r.el = el('div', { class: 'aip-row' }, r.ic, el('div', {}, el('b', {}, t), r.sub)); rows[k] = r; list.append(r.el); }
    const fill = el('i'), bar = el('div', { class: 'aip-bar' }, fill), pct = el('span', { class: 'aip-pct' }, '0%'), err = el('div', { class: 'aip-err' }), acts = el('div', { class: 'aih-btns' });
    const box = el('div', { class: 'aip' }, list, el('div', { class: 'aip-barrow' }, bar, pct), err, acts);
    let cancel = false, wake = null; openModal({ title, body: box, buttons: [{ label: 'Cancelar', action: () => { cancel = true; wake && wake('skip'); } }] });
    const total = drv ? 0.25 : 1, setBar = (x) => { x = clamp(x, 0, 1); fill.style.width = (x * 100).toFixed(1) + '%'; pct.textContent = Math.round(x * 100) + '%'; };
    const mark = (k, st, sub) => { const r = rows[k]; if (!r) return; r.el.className = 'aip-row ' + st; r.ic.textContent = st === 'ok' ? '✓' : st === 'run' ? '◐' : st === 'bad' ? '✕' : '○'; if (sub != null) r.sub.textContent = sub; };
    const order = S.map((x) => x[0]), upTo = (k) => { for (const o of order) { if (o === k) break; if (!rows[o].el.classList.contains('ok')) mark(o, 'ok'); } };
    mark('build', 'run', 'Preparando…'); setBar(0.03);
    let text; try { text = await build((s) => { rows.build.sub.textContent = s; setBar(Math.min(total * 0.9, (parseFloat(fill.style.width) || 0) / 100 + 0.03)); }); }
    catch (e) { if (!cancel) { closeModalTop(); toast('Não deu para montar: ' + (e.message || e), 4000); } return null; }
    if (cancel) return null;
    if (text == null) { closeModalTop(); return null; }
    mark('build', 'ok', AIFiles.kb(new Blob([text]).size) + ' de texto'); setBar(total);
    if (!drv) { closeModalTop(); return { text, sent: false }; }
    const send = () => new Promise((res) => {
      err.textContent = ''; acts.innerHTML = ''; box.classList.remove('bad');
      AIFiles.put(file, text, (f, v) => {
        if (cancel) return;
        if (f === 'wait') mark('dir', 'run', 'Esperando a sincronização do backup terminar…');
        else if (f === 'dir') { mark('dir', 'run', 'Conectando…'); setBar(0.3); }
        else if (f === 'check') { mark('dir', 'ok', ''); mark('up', 'run', 'Conferindo o arquivo…'); setBar(0.4); }
        else if (f === 'up') { upTo('up'); const b = new Blob([text]).size; mark('up', 'run', `${AIFiles.kb(b * v)} de ${AIFiles.kb(b)}`); setBar(0.4 + 0.58 * v); }
        else if (f === 'done') { upTo('done'); mark('up', 'ok', `${AIFiles.kb(v.bytes)} em ${(v.ms / 1000).toFixed(1).replace('.', ',')} s`); mark('done', 'ok', 'às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' · sempre o mesmo arquivo, reescrito'); setBar(1); }
      }).then(() => res({ ok: true }), (e) => res({ ok: false, e }));
    });
    for (;;) {
      const r = await send(); if (cancel) return null;
      if (r.ok) { await sleep(650); if (cancel) return null; closeModalTop(); const f = Drive.entry('aif:' + file) || {}; return { text, sent: true, info: { bytes: f.bytes, at: f.at } }; }
      console.warn('aifiles', r.e); const cur = order.find((o) => rows[o].el.classList.contains('run')) || 'up'; mark(cur, 'bad', 'falhou'); box.classList.add('bad');
      err.textContent = 'Não deu para enviar: ' + AIFiles.why(r.e) + '.';
      const choice = await new Promise((res) => { wake = res; acts.append(el('button', { class: 'btn primary', onclick: () => res('again') }, '↻ Tentar de novo'), el('button', { class: 'btn ghost', onclick: () => res('skip') }, 'Continuar sem o Drive')); });
      if (cancel) return null; if (choice === 'skip') { closeModalTop(); return { text, sent: false, failed: AIFiles.why(r.e) }; }
      for (const o of order.slice(1)) mark(o, '', ''); setBar(total);
    }
  },
};

const Coach = {
  FILE: 'traco-revisao.txt',
  NOTE_BUDGET: 60000,
  HEAD: 'INSTRUÇÕES PARA O CLAUDE — orientação de revisão do app Traço\n' +
    'Sou estudante de concursos públicos (ex.: Polícia Federal, PRF). Abaixo está um retrato do meu estudo, gerado pelo meu app de notas:\n' +
    'tempo estudado por matéria, meu desempenho em questões por matéria e assunto, as questões que errei ou em que tive dúvida (com enunciado e gabarito oficial), os flashcards que mais esqueço e o texto das minhas anotações à mão (lido por reconhecimento de escrita, pode ter erros).\n' +
    'Analise e me diga O QUE REVISAR e EM QUE ORDEM. Procure padrões: assuntos com muitos erros, pegadinhas que se repetem, matérias que estudei pouco, conteúdo das minhas notas ligado aos erros (indique a página para reler pelo código k).\n' +
    'Seja concreto e curto. Use só códigos k que aparecem no material. Siga o gabarito oficial.\n' +
    'RESPONDA SOMENTE com um bloco de código JSON neste formato:\n' +
    '```json\n{"traco_rev":1,"resumo":"2 a 4 frases com o diagnóstico geral",\n' +
    ' "prioridades":[{"materia":"nome exato da matéria como aparece no material","por_que":"1 a 2 frases",\n' +
    '   "acoes":[{"tipo":"questoes","k":["q:..."],"txt":"o que observar nelas"},\n' +
    '            {"tipo":"pagina","k":"p:...","txt":"o que reler nessa página"},\n' +
    '            {"tipo":"flashcards","txt":"quando/como usar os cartões dessa matéria"},\n' +
    '            {"tipo":"tema","txt":"assunto para revisar e o ponto principal"}]}],\n' +
    ' "plano":[{"dia":"Hoje","itens":["passo curto"]},{"dia":"Amanhã","itens":["..."]}]}\n```\n' +
    'Até 6 prioridades (a mais importante primeiro), até 6 ações cada, plano de 3 a 5 dias.\n',

  /* ---------- montar o retrato ---------- */
  async build(say) {
    const T = StudyTimer, now = Date.now(), day = 864e5, out = [this.HEAD, `\nGerado em ${new Date().toLocaleString('pt-BR')}.\n`];
    const real = (sb) => typeof RevPlan !== 'undefined' ? RevPlan.real(sb) : sb && sb.key !== '~';
    /* tempo por matéria */
    try { const L = StudyReport.bySubj(StudyReport.within(now - 14 * day, now)).filter((x) => real(x));
      out.push('\n## Tempo estudado nos últimos 14 dias (minutos)\n' + (L.length ? L.map((x) => `- ${x.name}: ${Math.round(x.v / 60000)} min` + (x.q ? ` (questões ${Math.round(x.q / 60000)} min)` : '')).join('\n') : '- sem registro')); } catch (_) {}
    /* desempenho */
    say && say('Juntando o desempenho nas questões…');
    const QA = (T.log && T.log.qa) || [], a30 = now - 30 * day, bs = new Map(), ba = new Map();
    for (const x of QA) { if (x[0] < a30) continue; const sb = T.ansSubj(x); if (!real(sb)) continue;
      const s = bs.get(sb.key) || { n: sb.name, t: 0, ok: 0, d: 0 }; s.t++; if (x[1]) s.ok++; if (x[5]) s.d++; bs.set(sb.key, s);
      if (x[4]) { const k = sb.key + '|' + x[4], o = ba.get(k) || { m: sb.name, a: x[4], t: 0, ok: 0, d: 0 }; o.t++; if (x[1]) o.ok++; if (x[5]) o.d++; ba.set(k, o); } }
    const pc = (o) => Math.round((o.ok / Math.max(1, o.t)) * 100);
    out.push('\n## Desempenho em questões nos últimos 30 dias\n' + ([...bs.values()].map((s) => `- ${s.n}: ${s.t} respondidas, ${pc(s)}% de acerto, ${s.d} com dúvida`).join('\n') || '- sem questões'));
    const worst = [...ba.values()].filter((o) => o.t >= 2).sort((x, y) => pc(x) - pc(y) || y.t - x.t).slice(0, 40);
    if (worst.length) out.push('\n### Assuntos (piores primeiro)\n' + worst.map((o) => `- ${o.m} › ${o.a}: ${o.t} q., ${pc(o)}% acerto` + (o.d ? `, ${o.d} dúvidas` : '')).join('\n'));
    /* questões erradas / dúvida */
    if (typeof Tec !== 'undefined' && typeof RevPlan !== 'undefined') {
      say && say('Lendo as questões que você errou…'); try { await RevPlan.loadQ(); } catch (_) {}
      const R = [...Tec.rev().values()].filter((x) => !x.out).sort((x, y) => (x.due > now) - (y.due > now) || y.nE - x.nE).slice(0, 120), notes = new Map(), qs = [];
      for (const r of R) { const qi = RevPlan.qi(r.id); if (!qi || !qi.ref) continue; let tx = '';
        try { const L = (await PdfFind.readPage(qi.ref)) || []; tx = L.filter((l) => l[1] + l[2] / 2 >= qi.r[0] && l[1] + l[2] / 2 <= qi.r[1]).map((l) => l[0]).join(' ').replace(/\s+/g, ' ').trim(); } catch (_) {}
        if (tx.length < 30) continue; if (!notes.has(qi.note)) { let n = null; try { n = await DB.get('notes', qi.note); } catch (_) {} notes.set(qi.note, n); }
        const n = notes.get(qi.note), g = n && n.tec && n.tec.gab ? n.tec.gab[qi.num] : null;
        qs.push(`<questao k="q:${r.id}" materia="${r.subj ? r.subj.name : ''}" assunto="${(qi.ass || r.ass || '').replace(/"/g, "'")}" situacao="${r.st === 'duv' ? 'dúvida' : 'errei'}" vezes_errada="${r.nE}" revisao="${r.due <= now ? 'vencida' : 'em ' + Math.ceil((r.due - now) / day) + ' dias'}" gabarito="${g === 'C' ? 'CERTO' : g === 'E' ? 'ERRADO' : g || '?'}">\n${tx.slice(0, 1000)}\n</questao>`); }
      out.push(`\n## Questões que errei ou marquei dúvida (${qs.length})\n` + (qs.join('\n') || '- nenhuma'));
    }
    /* flashcards */
    if (typeof Cards !== 'undefined') { await Cards.load(); const L = Cards.D.list.filter((c) => !c.sus);
      if (L.length) { const by = new Map(); for (const c of L) { const s = Cards.subj(c), o = by.get(s.name) || { t: 0, l: 0, due: 0 }; o.t++; o.l += c.l || 0; if (c.r + c.l > 0 && c.due <= now) o.due++; by.set(s.name, o); }
        out.push('\n## Flashcards\n' + [...by].map(([n, o]) => `- ${n}: ${o.t} cartões, ${o.l} esquecimentos, ${o.due} vencidos`).join('\n'));
        const hard = L.filter((c) => c.l > 0).sort((a, b) => b.l - a.l).slice(0, 25);
        if (hard.length) out.push('\n### Cartões que mais esqueço\n' + hard.map((c) => `- [${Cards.subj(c).name}] ${c.f} → ${c.b} (esqueci ${c.l}×)`).join('\n')); } }
    /* notas escritas (sem PDF), as mais recentes primeiro, até o limite */
    say && say('Juntando o texto das suas notas…');
    const ids = Object.keys(Store.heads).filter((id) => { const h = Store.heads[id]; return !h.tec && !h.hasPdf && real(subjectOfNote(id)); }).sort((a, b) => (Store.heads[b].updated || 0) - (Store.heads[a].updated || 0));
    let budget = this.NOTE_BUDGET; const parts = [];
    for (const id of ids) { if (budget <= 0) break; let n = null; try { n = await Store.getNote(id); } catch (_) {} if (!n) continue;
      const sb = subjectOfNote(id), pg = [];
      n.pages.forEach((p) => { if (p.pdf || budget <= 0) return; const tx = (typeof Cards !== 'undefined' ? Cards.pageText(p) : (p.ocr && p.ocr.text) || '').trim(); if (tx.length < 40) return; const t = tx.slice(0, 1200); budget -= t.length; pg.push(`<pagina k="p:${id}:${p.id}">\n${t}\n</pagina>`); });
      const toc = (n.toc || []).map((x) => x.t).filter(Boolean).slice(0, 20);
      if (pg.length) parts.push(`### ${sb.name} › ${n.title || 'Sem título'} (alterada ${new Date(n.updated || 0).toLocaleDateString('pt-BR')})` + (toc.length ? `\nSumário: ${toc.join(' · ')}` : '') + '\n' + pg.join('\n')); }
    out.push('\n## Minhas anotações à mão (mais recentes primeiro' + (ids.length ? '' : '; nenhuma') + ')\n' + parts.join('\n\n'));
    return out.join('\n');
  },

  /* ---------- pedir: monta → Drive → copia o comando ---------- */
  cmd() { return `Leia no meu Google Drive o arquivo "${this.FILE}" (pasta Traço Notas › IA) inteiro e siga as instruções que estão no começo dele. Responda só com o bloco JSON pedido lá.`; },
  async ask() {
    const R = await AIFiles.flow('Pedir orientação à IA', this.FILE, (say) => this.build(say)); if (!R) return; /* v2.3.3: janela de progresso */
    const { text, sent } = R, drv = typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth(); AIHub.refresh();
    const copy = async (t, msg) => { try { await navigator.clipboard.writeText(t); toast(msg, 2500); } catch (_) { toast('Não deu para copiar', 2000); } };
    await openModal({ title: 'Orientação da IA', wide: true, body: el('div', { class: 'fc-help' },
      sent ? el('p', { class: 'aip-okmsg' }, `✓ Retrato do estudo enviado ao Drive (Traço Notas › IA › ${this.FILE}, ${AIFiles.kb(R.info && R.info.bytes || text.length)}). É sempre o mesmo arquivo, reescrito.`) : el('p', {}, drv ? `Não foi enviado ao Drive${R.failed ? ' (' + R.failed + ')' : ''}. Use "Copiar o material inteiro".` : 'Sem o Drive conectado: use "Copiar o material inteiro" e cole no chat.'),
      el('div', { class: 'fc-step' }, el('b', { class: 'fc-n' }, '1'), el('div', {}, el('b', {}, sent ? 'Copie o comando e cole numa conversa do Claude' : 'Copie o material e cole numa conversa do Claude'), el('p', {}, sent ? 'Funciona numa conversa comum do app do Claude com o Google Drive ligado, ou numa sessão do projeto Traço (lá também dá para digitar /revisao).' : 'Numa conversa nova do app do Claude.'))),
      el('div', { class: 'fc-step' }, el('b', { class: 'fc-n' }, '2'), el('div', {}, el('b', {}, 'Copie a resposta (o bloco de código)'), el('p', {}, 'Ele começa com {"traco_rev"…'))),
      el('div', { class: 'fc-step' }, el('b', { class: 'fc-n' }, '3'), el('div', {}, el('b', {}, 'Volte aqui e toque em "Colar orientação"'), el('p', {}, 'Vira uma página com as prioridades e botões para cada ação.'))),
      el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' } },
        sent ? el('button', { class: 'btn primary', onclick: () => copy(this.cmd(), 'Comando copiado. Cole no chat do Claude.') }, '📋 Copiar o comando') : null,
        el('button', { class: 'btn' + (sent ? ' ghost' : ' primary'), onclick: () => copy(text, 'Material copiado. Cole no chat do Claude.') }, 'Copiar o material inteiro'))),
      buttons: [{ label: 'Fechar' }, { label: 'Colar orientação', cls: 'primary', action: () => { setTimeout(() => this.pastePanel(), 50); } }] });
  },

  /* ---------- trazer a resposta ---------- */
  parse(t) {
    const tryJ = (s) => { try { const j = JSON.parse(s); return j && (j.traco_rev || j.prioridades) ? j : null; } catch (_) { return null; } };
    let j = tryJ((t || '').trim()); if (j) return j;
    for (const m of (t || '').matchAll(/```(?:json)?\s*([\s\S]*?)```/g)) if ((j = tryJ(m[1]))) return j;
    const a = t.indexOf('{'), b = t.lastIndexOf('}'); return a >= 0 && b > a ? tryJ(t.slice(a, b + 1)) : null;
  },
  pastePanel() {
    const ta = el('textarea', { class: 'rp-in fc-ta', rows: 10, placeholder: 'Cole aqui a resposta do Claude (o bloco JSON)…' });
    openModal({ title: 'Colar orientação', body: el('div', { class: 'fc-edit' }, el('p', { class: 'muted' }, 'Cole a resposta inteira; o app acha o bloco sozinho.'), ta),
      buttons: [{ label: 'Cancelar' }, { label: 'Abrir', cls: 'primary', action: async () => { const j = this.parse(ta.value); if (!j) { toast('Não achei a orientação no texto. Cole o bloco JSON da resposta.', 3500); return false; }
        await DB.put('meta', { at: Date.now(), d: j }, 'coach'); setTimeout(() => this.view(), 50); } }] });
  },

  /* ---------- página ---------- */
  subjByName(n) { const k = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); const f = Store.folders.find((x) => x.subject && k(x.name) === k(n)); return f ? subjectOfNote('f:' + f.id) : null; },
  async view() {
    const C = await DB.get('meta', 'coach'); if (!C || !C.d) return this.ask();
    const d = C.d, close = () => page.remove(), body = el('div', { class: 'rp-body rt-page coach' });
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: close }); back.innerHTML = icon('arrowLeft');
    const leave = (fn) => () => { close(); const R = typeof StudyReport !== 'undefined' && StudyReport._page; if (R) { clearInterval(StudyReport._iv); R.remove(); StudyReport._page = null; } fn(); };
    if (typeof RevPlan !== 'undefined') { try { await RevPlan.loadQ(); } catch (_) {} }
    const rev = typeof Tec !== 'undefined' ? Tec.rev() : new Map(), now = Date.now();
    const qBtn = (k) => { const id = String(k).replace(/^q:/, ''), r = rev.get(id), qi = typeof RevPlan !== 'undefined' ? RevPlan.qi(id) : null, note = (r && r.note) || (qi && qi.note);
      return note ? el('button', { class: 'rv-q', onclick: leave(() => Tec.openQ(note, id)) }, el('span', { class: 'rv-st ' + (r ? r.st : 'err') }, r && r.st === 'duv' ? '?' : '✗'), el('span', { class: 'rv-qt' }, el('b', {}, `Questão ${(r && r.num) || (qi && qi.num) || ''}`), el('small', {}, (r && r.ass) || (qi && qi.ass) || '')), el('span', { class: 'rv-due' + (r && r.due <= now ? ' now' : '') }, r ? (r.due <= now ? 'hoje' : new Date(r.due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })) : '')) : null; };
    const pgBtn = (k, txt) => { const [, nid, pid] = String(k).split(':'); const h = Store.heads[nid]; if (!h) return el('p', { class: 'tm-hint' }, txt || '');
      return el('button', { class: 'co-pg', onclick: leave(async () => { await App.openNote(nid); const i = Editor.note ? Editor.note.pages.findIndex((p) => p.id === pid) : -1; if (i >= 0) Editor.goToPage(i); }) }, el('b', {}, '📄 ' + (h.title || 'Nota')), txt ? el('span', {}, txt) : null); };
    body.append(el('div', { class: 'rp-fcb' }, el('div', {}, el('b', {}, '🤖 Orientação da IA'), el('small', {}, 'Recebida em ' + new Date(C.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))),
      el('div', { class: 'rp-fcbs' }, el('button', { class: 'btn', onclick: () => { close(); this.pastePanel(); } }, '📋 Colar outra'), el('button', { class: 'btn primary', onclick: () => { close(); this.ask(); } }, '🔄 Pedir nova'))));
    if (d.resumo) body.append(el('div', { class: 'rp-card' }, el('p', { class: 'co-res' }, d.resumo)));
    (d.prioridades || []).forEach((p, i) => {
      const sb = this.subjByName(p.materia), card = el('div', { class: 'rp-card co-pr' });
      if (sb) card.style.setProperty('--sc', sb.color);
      card.append(el('div', { class: 'rcv-h' }, el('b', { class: 'co-n' }, String(i + 1)), sb ? el('i', { class: 'sr-dot', style: { background: sb.color } }) : null, el('b', {}, p.materia || ''), el('span', { style: { marginLeft: 'auto' } }),
        sb && typeof Cards !== 'undefined' && Cards.D && Cards.D.list.some((c) => c.sb === sb.key) ? el('button', { class: 'btn', onclick: leave(() => Cards.study(sb.key, { rev: true })) }, '🃏 Flashcards') : null,
        sb && typeof RevPlan !== 'undefined' ? el('button', { class: 'btn ghost', onclick: leave(() => RevPlan.open(sb.key)) }, '🧭 O que revisar') : null));
      if (p.por_que) card.append(el('p', { class: 'co-why' }, p.por_que));
      for (const a of p.acoes || []) {
        if (a.tipo === 'questoes') { const L = (a.k || []).map(qBtn).filter(Boolean); card.append(el('div', { class: 'co-ac' }, el('span', { class: 'co-t' }, '✍️ ' + (a.txt || 'Refaça estas questões')), L.length ? el('div', { class: 'rv-ql' }, ...L) : null)); }
        else if (a.tipo === 'pagina') card.append(el('div', { class: 'co-ac' }, pgBtn(a.k, a.txt)));
        else if (a.tipo === 'flashcards') card.append(el('div', { class: 'co-ac' }, el('span', { class: 'co-t' }, '🃏 ' + (a.txt || ''))));
        else card.append(el('div', { class: 'co-ac' }, el('span', { class: 'co-t' }, '📌 ' + (a.txt || ''))));
      }
      body.append(card);
    });
    if ((d.plano || []).length) body.append(el('div', { class: 'rp-card' }, el('b', {}, '📅 Plano'), ...d.plano.map((x) => el('div', { class: 'co-day' }, el('b', {}, x.dia || ''), el('ul', {}, ...(x.itens || []).map((t) => el('li', {}, t)))))));
    const page = el('div', { class: 'settings-page rp-page' }, el('header', { class: 'sp-head rp-head' }, back, el('h1', {}, 'Orientação da IA')), body);
    document.body.append(page);
  },
  /* botão para as telas de revisão */
  button(cls = 'btn') { return el('button', { class: cls, onclick: async () => { const C = await DB.get('meta', 'coach'); C && C.d ? this.view() : this.ask(); } }, '🤖 Orientação da IA'); },
};

/* ===== v2.2 — aba "IA": tudo da inteligência artificial num lugar só (pedido: "unificar o uso da IA em uma aba própria")
   Orientação de revisão (última, atualizar, colar), Flashcards (hoje, estudar, gerar, colar, todos), arquivos no Drive, ajustes. ===== */
const AIHub = {
  async open() {
    if (this._page && this._page.isConnected) this._page.remove();
    if (typeof Cards !== 'undefined') await Cards.load(); if (typeof AI !== 'undefined') await AI.init();
    const body = el('div', { class: 'fc-body aih' }), close = () => { page.remove(); this._page = null; };
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: close }); back.innerHTML = icon('arrowLeft');
    const gear = el('button', { class: 'cbtn round', title: 'Ajustes da IA', onclick: () => this.settings() }); gear.innerHTML = icon('settings');
    const go = (fn) => () => { close(); fn(); };
    const render = async () => {
      const C = await DB.get('meta', 'coach'), now = Date.now(), ago = (t) => { const m = Math.round((now - t) / 60000); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias`; };
      const parts = [];
      parts.push(el('div', { class: 'aih-top' }, el('p', { class: 'muted' }, 'Tudo aqui usa o chat do Claude (sua assinatura, sem gastar créditos): o app manda o pedido ao Drive e copia o comando; você cola a resposta de volta.'), el('button', { class: 'btn primary', onclick: () => AITools.pastePanel() }, '📋 Colar resposta da IA')));
      /* Orientação de revisão */
      const pr = C && C.d ? (C.d.prioridades || []) : [];
      parts.push(el('section', { class: 'aih-card' }, el('div', { class: 'aih-h' }, el('span', { class: 'aih-ic' }, '🧭'), el('div', {}, el('b', {}, 'Orientação de revisão'), el('small', {}, C && C.d ? `Última recebida ${ago(C.at)} · ${pr.length} prioridades` : 'A IA olha seus erros, acertos, flashcards e notas e diz o que revisar primeiro.'))),
        C && C.d && C.d.resumo ? el('p', { class: 'aih-res' }, C.d.resumo) : null,
        pr.length ? el('div', { class: 'aih-chips' }, ...pr.map((p, i) => { const sb = Coach.subjByName(p.materia); return el('span', { class: 'aih-chip' }, el('b', {}, String(i + 1)), sb ? el('i', { class: 'sr-dot', style: { background: sb.color } }) : null, p.materia); })) : null,
        el('div', { class: 'aih-btns' }, el('button', { class: 'btn primary', onclick: go(() => Coach.ask()) }, '🔄 Atualizar a orientação'), C && C.d ? el('button', { class: 'btn', onclick: go(() => Coach.view()) }, 'Ver a orientação') : null, typeof RevPlan !== 'undefined' ? el('button', { class: 'btn ghost', onclick: go(() => RevPlan.recent()) }, '📅 Ontem e hoje') : null)));
      /* Flashcards */
      if (typeof Cards !== 'undefined') { const D = Cards.D, t = Cards.todo(null), n = t.rev.length + t.nw.length, tot = D.list.filter((c) => !c.sus).length;
        parts.push(el('section', { class: 'aih-card' }, el('div', { class: 'aih-h' }, el('span', { class: 'aih-ic' }, '🃏'), el('div', {}, el('b', {}, 'Flashcards'), el('small', {}, tot ? `${tot} cartões · ${n ? n + ' para hoje' : 'tudo em dia'}` + (D.batch ? ' · ⏳ gerando em lote' : '') : 'Nenhum cartão ainda: gere das suas notas e das questões que você erra.'))),
          el('div', { class: 'aih-btns' }, n ? el('button', { class: 'btn primary', onclick: go(() => Cards.study(null)) }, `▶ Estudar (${n})`) : null, el('button', { class: 'btn' + (n ? '' : ' primary'), onclick: go(() => Cards.genPanel()) }, '✨ Gerar cartões'), tot ? el('button', { class: 'btn ghost', onclick: go(() => { Cards.tab = 'hoje'; Cards.open(); }) }, 'Por matéria e todos os cartões') : null))); }
      /* Ferramentas */
      if (typeof AITools !== 'undefined') parts.push(el('section', { class: 'aih-card' }, el('div', { class: 'aih-h' }, el('span', { class: 'aih-ic' }, '🧰'), el('div', {}, el('b', {}, 'Ferramentas'), el('small', {}, 'Cada pedido usa o mesmo arquivo no Drive (traco-pedido.txt), reescrito.'))), await AITools.section(close)));
      /* Ponte */
      const drv = typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth(), fr = (n) => { const f = typeof Drive !== 'undefined' && Drive.entry('aif:' + n); return el('span', { class: 'aih-chip' + (f && f.at ? ' ok' : '') }, n, ' · ', f && f.at ? ago(f.at) + (f.bytes || f.size ? ' · ' + AIFiles.kb(f.bytes || f.size) : '') : 'nunca enviado'); };
      parts.push(el('section', { class: 'aih-card aih-bridge' }, el('div', { class: 'aih-h' }, el('span', { class: 'aih-ic' }, '☁️'), el('div', {}, el('b', {}, 'Ponte com o Claude'), el('small', {}, drv ? 'Drive › Traço Notas › IA: três arquivos fixos, reescritos a cada envio.' : 'Drive não conectado: use "Copiar o pedido inteiro" nas janelas de envio.'))),
        el('div', { class: 'aih-chips' }, fr('traco-revisao.txt'), fr('traco-flashcards.txt'), fr('traco-pedido.txt')),
        el('p', { class: 'muted aih-how' }, 'Conversa comum do Claude com o Drive ligado: cole o comando copiado. Sessão do projeto Traço: /revisao, /flashcards ou /ia.'),
        el('div', { class: 'aih-btns' }, el('button', { class: 'btn ghost', onclick: () => Cards.help() }, '❓ Passo a passo'))));
      body.innerHTML = ''; body.append(...parts);
    };
    const page = el('div', { class: 'settings-page fc-page' }, el('header', { class: 'sp-head' }, back, el('h1', {}, '🤖 IA'), gear), body);
    this._page = page; this._render = render; document.body.append(page); render();
  },
  refresh() { if (this._page && this._page.isConnected && this._render) this._render(); },
  /* ⚙️ ajustes da IA (antes em Configurações → Inteligência artificial) */
  settings() { const sec = Cards.settingsSection(), h = sec.querySelector('h3'); if (h) h.remove(); openModal({ title: '⚙️ Ajustes da IA', wide: true, body: sec, buttons: [{ label: 'Fechar', cls: 'primary', action: () => { this.refresh(); } }] }); },
};
