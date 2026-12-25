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
        const n = notes.get(qi.note), g = n && n.tec && n.tec.gab ? n.tec.gab[qi.num] : null, qd = n && n.tec && n.tec.q ? n.tec.q[qi.num] : null;
        qs.push(`<questao k="q:${r.id}" materia="${r.subj ? r.subj.name : ''}" assunto="${(qi.ass || r.ass || '').replace(/"/g, "'")}" situacao="${r.st === 'duv' ? 'dúvida' : 'errei'}" vezes_errada="${r.nE}" revisao="${r.due <= now ? 'vencida' : 'em ' + Math.ceil((r.due - now) / day) + ' dias'}" gabarito="${g ? Cards.gabTxt(g, qd && qd.md) : '?'}">\n${Cards.clipQ(tx, 1000)}\n</questao>`); }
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

  subjByName(n) { const k = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); const f = Store.folders.find((x) => x.subject && k(x.name) === k(n)); return f ? subjectOfNote('f:' + f.id) : null; },
  /* v2.33.0: a orientação é a primeira parte da aba IA (js/aihub.js) */
  button(cls = 'btn') { return el('button', { class: cls, onclick: () => AIHub.open('ori') }, 'Orientação da IA'); },
};
