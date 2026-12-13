'use strict';
/* ===== v2.3 — Ferramentas de IA (aba IA) — sem gastar créditos: o app monta o pedido, manda ao Drive (UM arquivo fixo,
   Traço Notas › IA › traco-pedido.txt, reescrito a cada pedido) e copia o comando; a resposta volta por "Colar resposta da IA".
   Tipos (JSON {"traco_ia": tipo, …}):
     ocr      — corrige a leitura da escrita: page.ocr.fix = {sig, text} (vale enquanto a escrita da página não mudar; Cards.pageText usa)
     resumo   — páginas novas no fim da nota com o resumo em caixas de texto
     simulado — itens Certo/Errado (meta 'aiQuiz'), jogados em `quiz()`
     sumario  — itens no sumário da nota (note.toc, com t)
     plano    — sugestão de minutos por matéria na semana (meta 'aiRes'.plano, só sugestão: o plano não muda sozinho)
     semana   — resumo da semana (meta 'aiRes'.semana)
   `route(texto)` também reconhece as respostas da orientação (traco_rev) e dos flashcards (traco_cards). */
const AITools = {
  FILE: 'traco-pedido.txt',
  TASKS: [
    { k: 'ocr', ic: '✍️', t: 'Corrigir a leitura da escrita', d: 'A IA arruma os erros do reconhecimento da sua letra. Melhora flashcards, resumos e a orientação.', pick: 'notes' },
    { k: 'resumo', ic: '📝', t: 'Resumo das notas', d: 'Resumo em tópicos que entra como página nova no fim de cada nota escolhida.', pick: 'notes' },
    { k: 'simulado', ic: '🎯', t: 'Simulado sob medida', d: 'Itens Certo/Errado no estilo CEBRASPE, feitos das suas notas, nos assuntos em que você mais erra.', pick: 'subjects' },
    { k: 'sumario', ic: '📑', t: 'Sumário automático', d: 'Títulos por página para o sumário das notas escolhidas.', pick: 'notes' },
    { k: 'plano', ic: '📅', t: 'Ajuste do plano de estudos', d: 'Sugere quanto tempo dar a cada matéria na semana, pelo seu desempenho.' },
    { k: 'semana', ic: '📊', t: 'Resumo da semana', d: 'O que melhorou, o que piorou e onde focar.' },
    { k: 'edital', ic: '🎯', t: 'Edital do concurso (foco das questões)', d: 'Escolha o PDF do edital novo: a IA monta os pesos das matérias e os assuntos que mais caem para as estrelas das questões.', pick: 'pdf' }, /* v2.10.0 */
  ],
  task(k) { return this.TASKS.find((x) => x.k === k); },

  /* ---------- números do estudo ---------- */
  real(sb) { return typeof RevPlan !== 'undefined' ? RevPlan.real(sb) : !!sb && sb.key !== '~'; },
  timeBy(a, b) { try { return StudyReport.bySubj(StudyReport.within(a, b)).filter((x) => this.real(x)); } catch (_) { return []; } },
  accBy(a, b) {
    const T = StudyTimer, by = new Map(), ass = new Map();
    for (const x of (T.log && T.log.qa) || []) { if (x[0] < a || x[0] >= b) continue; const sb = T.ansSubj(x); if (!this.real(sb)) continue;
      const s = by.get(sb.key) || { sb, t: 0, ok: 0, d: 0 }; s.t++; if (x[1]) s.ok++; if (x[5]) s.d++; by.set(sb.key, s);
      if (x[4]) { const k = sb.key + '|' + x[4], o = ass.get(k) || { sb, a: x[4], t: 0, ok: 0 }; o.t++; if (x[1]) o.ok++; ass.set(k, o); } }
    return { by: [...by.values()], ass: [...ass.values()] };
  },
  pc(o) { return Math.round((o.ok / Math.max(1, o.t)) * 100); },
  notesOf(fid) { return Object.keys(Store.heads).filter((id) => { const h = Store.heads[id]; return !h.tec && !h.hasPdf && (!fid || subjectOfNote(id).key === fid); }).sort((a, b) => (Store.heads[b].updated || 0) - (Store.heads[a].updated || 0)); },
  pageTxt(p) { return typeof Cards !== 'undefined' ? Cards.pageText(p) : ((p.ocr && p.ocr.text) || ''); },
  async pagesBlock(id, budget, per = 1500) {
    const n = await Store.getNote(id); if (!n) return { txt: '', used: 0 }; const out = []; let used = 0;
    n.pages.forEach((p, i) => { if (p.pdf || used >= budget) return; const t = this.pageTxt(p).trim(); if (t.length < 25) return; const s = t.slice(0, per); used += s.length; out.push(`<pagina k="p:${id}:${p.id}" n="${i + 1}">\n${s}\n</pagina>`); });
    return { txt: out.join('\n'), used, n };
  },

  /* ---------- pedidos ---------- */
  HEAD: (tipo, o) => `INSTRUÇÕES PARA O CLAUDE — pedido do app Traço (tipo: ${tipo})\nSou estudante de concursos públicos (ex.: Polícia Federal, PRF). As anotações abaixo são minhas, escritas à mão e lidas por reconhecimento de escrita (podem ter erros de leitura).\n${o}\nUse só códigos k que aparecem no material. RESPONDA SOMENTE com um bloco de código JSON no formato pedido.\n`,
  async build(k, sel, say) {
    const now = Date.now(), day = 864e5;
    if (k === 'ocr') {
      let body = '', left = 90000; for (const id of sel.notes) { if (left <= 0) break; say && say('Lendo ' + ((Store.heads[id] || {}).title || 'nota') + '…'); const b = await this.pagesBlock(id, left, 4000); left -= b.used; body += `\n### ${(Store.heads[id] || {}).title || 'Nota'}\n` + b.txt; }
      return this.HEAD('ocr', 'Corrija o texto de cada página: erros de leitura da letra, palavras trocadas, acentos e abreviações óbvias. NÃO resuma, NÃO acrescente conteúdo, mantenha a ordem e as quebras de linha. Termos técnicos (informática, direito, contabilidade, lógica) devem ficar com a grafia correta.\nFormato: ```json\n{"traco_ia":"ocr","paginas":[{"k":"p:...","texto":"texto corrigido"}]}\n```\nInclua só as páginas que você mudou.') + body;
    }
    if (k === 'resumo' || k === 'sumario') { /* v2.3.2: várias notas por pedido (uma entrada por nota na resposta) */
      const ids = sel.notes || [sel.note]; let body = '', left = 100000;
      for (const id of ids) { if (left <= 0) break; say && say('Lendo ' + ((Store.heads[id] || {}).title || 'nota') + '…'); const b = await this.pagesBlock(id, Math.min(left, 40000), 3000); left -= b.used; if (b.txt) body += `\n## Nota: ${(Store.heads[id] || {}).title || 'Nota'} (k_nota "n:${id}")\n` + b.txt; }
      const o = k === 'resumo' ? 'Faça um RESUMO de CADA nota abaixo, para revisão: tópicos curtos e objetivos, agrupados por assunto, com as definições, exceções, prazos e números que caem em prova. Não invente nada que não esteja nas anotações. Uma entrada por nota.\nFormato: ```json\n{"traco_ia":"resumo","notas":[{"k_nota":"n:...","titulo":"título do resumo","secoes":[{"titulo":"assunto","topicos":["tópico curto"]}]}]}\n```'
        : 'Monte o SUMÁRIO de CADA nota abaixo: para cada página que começa um assunto novo, um título curto (até 60 letras). Níveis: 1 = assunto principal, 2 = subtópico. Não repita títulos. Uma entrada por nota.\nFormato: ```json\n{"traco_ia":"sumario","notas":[{"k_nota":"n:...","itens":[{"k":"p:...","t":"título","lv":1}]}]}\n```';
      return this.HEAD(k, o) + body;
    }
    if (k === 'simulado') {
      const A = this.accBy(now - 60 * day, now), keys = sel.subjects, weak = A.ass.filter((o) => keys.includes(o.sb.key) && o.t >= 2).sort((x, y) => this.pc(x) - this.pc(y)).slice(0, 15);
      let notes = '', left = 60000; for (const f of keys) for (const id of this.notesOf(f)) { if (left <= 0) break; const b = await this.pagesBlock(id, Math.min(left, 20000)); left -= b.used; if (b.txt) notes += `\n### ${subjectOfNote(id).name} › ${(Store.heads[id] || {}).title}\n` + b.txt; }
      return this.HEAD('simulado', `Crie ${sel.n || 20} itens de "julgue o item" (Certo/Errado) no estilo CEBRASPE, baseados nas minhas anotações, priorizando os assuntos em que mais erro (lista abaixo). Misture itens certos e errados (cerca de metade cada); nos errados, use as pegadinhas típicas da banca (troca de palavra, exceção, número, generalização). Explicação curta com o porquê. Em "k" ponha a página de onde saiu.\nFormato: \`\`\`json\n{"traco_ia":"simulado","titulo":"Simulado de …","itens":[{"materia":"nome","assunto":"...","afirmacao":"texto do item","gabarito":"C","explicacao":"...","k":"p:..."}]}\n\`\`\``)
        + '\n## Assuntos em que mais erro (últimos 60 dias)\n' + (weak.map((o) => `- ${o.sb.name} › ${o.a}: ${o.t} questões, ${this.pc(o)}% de acerto`).join('\n') || '- sem dados') + '\n\n## Minhas anotações\n' + notes;
    }
    if (k === 'plano') {
      const weeks = [0, 1, 2, 3].map((w) => this.timeBy(now - (w + 1) * 7 * day, now - w * 7 * day)), A = this.accBy(now - 30 * day, now), names = new Set(); weeks.forEach((L) => L.forEach((x) => names.add(x.name))); A.by.forEach((s) => names.add(s.sb.name));
      const row = (n) => `- ${n}: ` + weeks.map((L, i) => `semana -${i}: ${Math.round(((L.find((x) => x.name === n) || {}).v || 0) / 60000)} min`).join(' · ') + ((s) => (s ? ` · questões 30 d: ${s.t}, ${this.pc(s)}% acerto` : ''))(A.by.find((s) => s.sb.name === n));
      let plan = ''; try { if (typeof StudyPlan !== 'undefined') { const L = []; for (let i = 0; i < 7; i++) { const t = now + i * day, it = StudyPlan.dayItems(t) || []; L.push(`- ${new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}: ` + (it.map((x) => `${x.f ? subjectOfNote('f:' + x.f).name : x.k === 'r' ? 'Caderno de erros' : 'Revisão geral'} (${{ e: 'estudo', q: 'questões', r: 'erros', v: 'revisão' }[x.k] || x.k}) ${x.min} min`).join('; ') || 'nada')); } plan = L.join('\n'); } } catch (_) {}
      return this.HEAD('plano', 'Analise meu tempo de estudo das últimas 4 semanas, meu acerto em questões e meu plano dos próximos 7 dias. Sugira quantos MINUTOS POR SEMANA dar a cada matéria (mantendo o total parecido, a não ser que eu esteja estudando pouco demais), com o porquê. Dê também até 5 dicas práticas.\nFormato: ```json\n{"traco_ia":"plano","resumo":"2 a 3 frases","materias":[{"materia":"nome","atual":120,"sugerido":150,"por_que":"..."}],"dicas":["..."]}\n```')
        + '\n## Tempo por matéria (minutos por semana, semana -0 = últimos 7 dias)\n' + [...names].map(row).join('\n') + '\n\n## Plano dos próximos 7 dias\n' + (plan || '- sem plano');
    }
    if (k === 'semana') {
      const t1 = this.timeBy(now - 7 * day, now), t0 = this.timeBy(now - 14 * day, now - 7 * day), a1 = this.accBy(now - 7 * day, now), a0 = this.accBy(now - 14 * day, now - 7 * day), names = new Set([...t1, ...t0].map((x) => x.name));
      const m = (L, n) => Math.round(((L.find((x) => x.name === n) || {}).v || 0) / 60000), q = (A, n) => { const s = A.by.find((x) => x.sb.name === n); return s ? `${s.t} q., ${this.pc(s)}%` : '0 q.'; };
      let fc = ''; try { if (typeof Cards !== 'undefined') { await Cards.load(); const L = Cards.D.list, r = L.filter((c) => (c.u || 0) > now - 7 * day && c.r + c.l > 0).length; fc = `Flashcards: ${L.length} no total, ${r} revisados nesta semana, ${L.filter((c) => c.l > 0).length} já esquecidos alguma vez.`; } } catch (_) {}
      let rev = ''; try { if (typeof Tec !== 'undefined') { const R = [...Tec.rev().values()]; rev = `Revisão de questões: ${R.filter((x) => !x.out && x.due <= now).length} vencidas, ${R.filter((x) => x.out).length} já consolidadas.`; } } catch (_) {}
      const worst = a1.ass.filter((o) => o.t >= 2).sort((x, y) => this.pc(x) - this.pc(y)).slice(0, 10);
      return this.HEAD('semana', 'Faça o RESUMO DA MINHA SEMANA de estudo comparando com a semana anterior: o que melhorou, o que piorou, e onde focar na próxima semana. Seja direto e use números.\nFormato: ```json\n{"traco_ia":"semana","titulo":"frase curta","numeros":["ex.: 12 h estudadas (+2 h)"],"melhorou":["..."],"piorou":["..."],"foco":["..."]}\n```')
        + '\n## Por matéria (esta semana × semana anterior)\n' + [...names].map((n) => `- ${n}: ${m(t1, n)} min × ${m(t0, n)} min · questões ${q(a1, n)} × ${q(a0, n)}`).join('\n')
        + `\n\nTotal: ${Math.round(t1.reduce((s, x) => s + x.v, 0) / 60000)} min × ${Math.round(t0.reduce((s, x) => s + x.v, 0) / 60000)} min\n${fc}\n${rev}\n\n## Assuntos com pior acerto nesta semana\n` + (worst.map((o) => `- ${o.sb.name} › ${o.a}: ${o.t} q., ${this.pc(o)}%`).join('\n') || '- sem questões');
    }
    if (k === 'edital') { /* v2.10.0: texto do edital (a partir do conteúdo programático, se achar) → pesos do foco (PFoco.applyAI) */
      const lib = await PdfCache.loadLib(), doc = await lib.getDocument({ data: new Uint8Array(await sel.file.arrayBuffer()) }).promise; let txt = '';
      for (let i = 1; i <= doc.numPages; i++) { say && say(`Lendo o edital: página ${i} de ${doc.numPages}`); const tc = await (await doc.getPage(i)).getTextContent(); txt += tc.items.map((x) => x.str + (x.hasEOL ? '\n' : ' ')).join('') + '\n'; }
      doc.destroy && doc.destroy(); const N = PFoco.N(txt), a = Math.max(0, N.search(/CONTEUDOS? PROGRAMATICOS?|OBJETOS? DE AVALIACAO/)), b = N.search(/DA PROVA OBJETIVA|PROVAS? OBJETIVAS?/);
      const body = (b >= 0 && b < a ? txt.slice(b, b + 15000) + '\n[...]\n' : '') + txt.slice(a, a + 140000), P = PFoco.prof();
      return this.HEAD('edital', `Leia o EDITAL abaixo e monte o perfil de foco para o cargo de ${sel.cargo || 'Agente de Polícia Federal'}. Para cada disciplina da prova objetiva: nome curto, "chaves" (palavras em MAIÚSCULAS e SEM acento que aparecem no nome da matéria nos cadernos de questões, ex.: ["INFORMATICA","TECNOLOGIA DA INFORMACAO"]), "peso" de 0 a 3 pelo número de itens/pontos (3 = as que mais pesam; 0 = não cai) e "itens" (número de itens, se o edital disser). Liste também até 60 "assuntos_mais_cobrados" (trechos curtos do conteúdo programático, MAIÚSCULAS sem acento) e "assuntos_fora" (assuntos comuns em outros concursos que NÃO estão neste edital, se houver). Explique em "fonte" (1 frase) de onde vieram os pesos.\nFormato: \`\`\`json\n{"traco_ia":"edital","nome":"Agente PF (edital 20XX)","fonte":"...","ano_min":2015,"ano_recente":2019,"materias":[{"nome":"Informática","chaves":["INFORMATICA"],"peso":3,"itens":36}],"assuntos_mais_cobrados":["REDES DE COMPUTADORES"],"assuntos_fora":[]}\n\`\`\`\nPerfil de agora (para comparar): ${JSON.stringify({ nome: P.name, materias: P.mats.map((m) => ({ nome: m[0], peso: m[2] })) })}`) + '\n\n## Edital\n' + body;
    }
    throw new Error('tipo desconhecido');
  },

  /* ---------- escolher o que vai ---------- */
  async pick(t) {
    const subs = Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (t.pick === 'notes' || t.pick === 'note') {
      const one = t.pick === 'note', sel = new Set(), box = el('div', { class: 'fc-pick' });
      for (const f of subs) { const ids = this.notesOf(f.id); if (!ids.length) continue; const btns = [];
        box.append(el('div', { class: 'ait-sub' }, el('i', { class: 'sr-dot', style: { background: f.color || 'var(--accent)' } }), f.name, one ? null : el('button', { class: 'ait-all', onclick: () => { const all = ids.every((x) => sel.has(x)); ids.forEach((x) => all ? sel.delete(x) : sel.add(x)); btns.forEach(([x, b]) => b.classList.toggle('on', sel.has(x))); } }, 'marcar todas')));
        for (const id of ids) { const h = Store.heads[id], b = el('button', { class: 'fc-opt', onclick: () => { if (one) { sel.clear(); box.querySelectorAll('.fc-opt.on').forEach((x) => x.classList.remove('on')); } sel.has(id) ? sel.delete(id) : sel.add(id); b.classList.toggle('on', sel.has(id)); } }, el('b', {}, h.title || 'Sem título'), el('small', {}, `${h.pages || '?'} páginas · alterada ${new Date(h.updated || 0).toLocaleDateString('pt-BR')}`)); btns.push([id, b]); box.append(b); } }
      if (!box.children.length) { toast('Nenhuma nota escrita (sem PDF) nas pastas-matéria', 3000); return null; }
      const ok = await openModal({ title: t.ic + ' ' + t.t, body: el('div', {}, el('p', { class: 'muted' }, one ? 'Escolha a nota.' : 'Escolha as notas (as aulas em PDF ficam de fora).'), box), buttons: [{ label: 'Cancelar', value: false }, { label: 'Continuar', cls: 'primary', value: true }] });
      if (!ok || !sel.size) return null; return one ? { note: [...sel][0] } : { notes: [...sel] };
    }
    if (t.pick === 'subjects') {
      const A = this.accBy(Date.now() - 60 * 864e5, Date.now()), sel = new Set(A.by.sort((x, y) => this.pc(x) - this.pc(y)).slice(0, 2).map((s) => s.sb.key)), box = el('div', { class: 'fc-pick' }), nIn = el('input', { type: 'number', class: 'rp-in', min: 5, max: 40, value: 20, style: { maxWidth: '80px' } });
      for (const f of subs) { const s = A.by.find((x) => x.sb.key === f.id), b = el('button', { class: 'fc-opt' + (sel.has(f.id) ? ' on' : ''), onclick: () => { sel.has(f.id) ? sel.delete(f.id) : sel.add(f.id); b.classList.toggle('on', sel.has(f.id)); } }, el('b', {}, f.name), el('small', {}, s ? `${s.t} questões em 60 dias · ${this.pc(s)}% de acerto` : 'sem questões recentes')); box.append(b); }
      const ok = await openModal({ title: t.ic + ' ' + t.t, body: el('div', {}, el('p', { class: 'muted' }, 'Matérias do simulado (já vêm marcadas as de pior acerto).'), box, el('div', { class: 'fc-krow' }, el('span', {}, 'Itens'), nIn)), buttons: [{ label: 'Cancelar', value: false }, { label: 'Continuar', cls: 'primary', value: true }] });
      if (!ok || !sel.size) return null; return { subjects: [...sel], n: clamp(+nIn.value || 20, 5, 40) };
    }
    if (t.pick === 'pdf') { /* v2.10.0: o edital (PDF) + o cargo */
      const f = await pickPdf(); if (!f) return null; const cargo = await askText('Cargo do edital', 'Agente de Polícia Federal'); if (cargo == null) return null; return { file: f, cargo };
    }
    return {};
  },
  cmd() { return `Leia no meu Google Drive o arquivo "${this.FILE}" (pasta Traço Notas › IA) inteiro e siga as instruções que estão no começo dele. Responda só com o bloco JSON pedido lá.`; },
  async ask(k) {
    const t = this.task(k), sel = await this.pick(t); if (!sel) return;
    const R = await AIFiles.flow(t.ic + ' ' + t.t, this.FILE, (say) => this.build(k, sel, say)); if (!R) return; /* v2.3.3: janela de progresso */
    const { text, sent } = R, drv = typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth(); const P = (await DB.get('meta', 'aiReq')) || {}; P.last = { k, at: Date.now() }; await DB.put('meta', P, 'aiReq'); AIHub.refresh();
    const copy = async (s, msg) => { try { await navigator.clipboard.writeText(s); toast(msg, 2500); } catch (_) { toast('Não deu para copiar', 2000); } };
    await openModal({ title: t.ic + ' ' + t.t, wide: true, body: el('div', { class: 'fc-help' },
      el('p', { class: sent ? 'aip-okmsg' : '' }, sent ? `✓ Pedido enviado ao Drive (Traço Notas › IA › ${this.FILE}, ${AIFiles.kb(R.info && R.info.bytes || text.length)}; sempre o mesmo arquivo).` : drv ? `Não foi enviado ao Drive${R.failed ? ' (' + R.failed + ')' : ''}: use "Copiar o pedido inteiro".` : 'Sem o Drive conectado: copie o pedido inteiro e cole no chat.'),
      el('div', { class: 'fc-step' }, el('b', { class: 'fc-n' }, '1'), el('div', {}, el('b', {}, sent ? 'Copie o comando e cole numa conversa do Claude' : 'Copie o pedido e cole numa conversa do Claude'), el('p', {}, sent ? 'Conversa comum com o Google Drive ligado, ou sessão do projeto Traço (lá também dá para digitar /ia).' : 'Numa conversa nova do app do Claude.'))),
      el('div', { class: 'fc-step' }, el('b', { class: 'fc-n' }, '2'), el('div', {}, el('b', {}, 'Copie a resposta e volte aqui'), el('p', {}, 'Aba IA → "📋 Colar resposta da IA". O app reconhece o tipo sozinho.'))),
      el('div', { class: 'aih-btns' }, sent ? el('button', { class: 'btn primary', onclick: () => copy(this.cmd(), 'Comando copiado. Cole no chat do Claude.') }, '📋 Copiar o comando') : null, el('button', { class: 'btn' + (sent ? ' ghost' : ' primary'), onclick: () => copy(text, 'Pedido copiado. Cole no chat do Claude.') }, 'Copiar o pedido inteiro'))),
      buttons: [{ label: 'Fechar' }, { label: 'Colar resposta', cls: 'primary', action: () => { setTimeout(() => this.pastePanel(), 50); } }] });
  },

  /* ---------- trazer a resposta (qualquer tipo) ---------- */
  parse(t) {
    const tryJ = (s) => { try { const j = JSON.parse(s); return j && typeof j === 'object' ? j : null; } catch (_) { return null; } }, out = [];
    const j0 = tryJ((t || '').trim()); if (j0) return [j0];
    for (const m of (t || '').matchAll(/```(?:json)?\s*([\s\S]*?)```/g)) { const j = tryJ(m[1]); if (j) out.push(j); }
    if (!out.length) { const a = t.indexOf('{'), b = t.lastIndexOf('}'); const j = a >= 0 && b > a ? tryJ(t.slice(a, b + 1)) : null; if (j) out.push(j); }
    return out;
  },
  pastePanel() {
    const ta = el('textarea', { class: 'rp-in fc-ta', rows: 10, placeholder: 'Cole aqui a resposta do Claude (o bloco de código)…' });
    const file = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', style: { display: 'none' }, onchange: async () => { const f = file.files[0]; if (f) ta.value = await f.text(); } });
    openModal({ title: '📋 Colar resposta da IA', body: el('div', { class: 'fc-edit' }, el('p', { class: 'muted' }, 'Serve para qualquer pedido: orientação, flashcards, correção da escrita, resumo, simulado, sumário, plano e resumo da semana.'), ta, file, el('button', { class: 'btn ghost', onclick: () => file.click() }, 'Escolher arquivo…')),
      buttons: [{ label: 'Cancelar' }, { label: 'Aplicar', cls: 'primary', action: async () => { try { const msg = await this.route(ta.value); toast(msg, 4000); AIHub.refresh(); } catch (e) { toast(e.message || String(e), 4500); return false; } } }] });
  },
  async route(text) {
    const J = this.parse(text || ''); if (!J.length) throw new Error('Não achei a resposta no texto. Cole o bloco de código inteiro.');
    const msgs = [];
    for (const j of J) {
      if (j.traco_cards || Array.isArray(j.cards)) { const r = await Cards.importText(JSON.stringify(j)); msgs.push(`${r.n} flashcards importados`); }
      else if (j.traco_rev || j.prioridades) { await DB.put('meta', { at: Date.now(), d: j }, 'coach'); msgs.push('Orientação atualizada'); setTimeout(() => Coach.view(), 80); }
      else if (j.traco_ia) msgs.push(await this.apply(j));
    }
    if (!msgs.length) throw new Error('Formato não reconhecido (esperava traco_ia, traco_rev ou traco_cards).');
    return msgs.join(' · ');
  },
  async withNote(id, fn) {
    const open = typeof Editor !== 'undefined' && Editor.note && Editor.note.id === id, n = open ? Editor.note : await Store.getNote(id); if (!n) throw new Error('A nota não existe mais');
    const r = await fn(n, open); n.updated = Date.now();
    if (open) { try { Editor.computeLayout(); Editor.requestRender(); } catch (_) {} if (Editor.saveDebounced) Editor.saveDebounced(); else await Store.putNote(n); } else await Store.putNote(n);
    return r;
  },
  nid(k) { return String(k || '').replace(/^n:/, ''); },
  async apply(j) {
    const k = j.traco_ia, R = (await DB.get('meta', 'aiRes')) || {}, save = async () => { R[k] = { at: Date.now(), d: j }; await DB.put('meta', R, 'aiRes'); };
    if (k === 'edital') { const P = PFoco.applyAI(j); await save(); return `Foco atualizado: ${P.name} (${P.mats.length} matérias, ${P.alto.length} assuntos que mais caem)`; } /* v2.10.0 */
    if (k === 'ocr') {
      const by = new Map(); for (const p of j.paginas || []) { const [, nid, pid] = String(p.k || '').split(':'); if (nid && pid && p.texto) (by.get(nid) || by.set(nid, []).get(nid)).push([pid, String(p.texto)]); }
      let n = 0; for (const [nid, L] of by) { if (!Store.heads[nid]) continue; await this.withNote(nid, (note) => { for (const [pid, tx] of L) { const pg = note.pages.find((x) => x.id === pid); if (pg && pg.ocr) { pg.ocr.fix = { sig: pg.ocr.sig, text: tx, at: Date.now() }; n++; } } }); }
      await save(); return `Leitura corrigida em ${n} ${n === 1 ? 'página' : 'páginas'}`;
    }
    const list = (Array.isArray(j.notas) ? j.notas : [j]).filter((x) => x && Store.heads[this.nid(x.k_nota)]); /* v2.3.2: uma ou várias notas */
    if ((k === 'resumo' || k === 'sumario') && !list.length) throw new Error('As notas da resposta não existem mais');
    if (k === 'resumo') {
      let pages = 0; for (const x of list) { const id = this.nid(x.k_nota); pages += await this.withNote(id, (note, open) => { const P = this.summaryPages(note, x); if (open) Editor.recPages(() => { note.pages.push(...P); }); else note.pages.push(...P); return P.length; }); }
      await save(); return list.length === 1 ? `Resumo colocado em ${pages} ${pages === 1 ? 'página nova' : 'páginas novas'} no fim de "${Store.heads[this.nid(list[0].k_nota)].title}"` : `Resumos colocados em ${list.length} notas (${pages} páginas novas)`;
    }
    if (k === 'sumario') { let c = 0;
      for (const x of list) { const id = this.nid(x.k_nota), j = x; await this.withNote(id, (note) => { note.toc = note.toc || []; const have = new Set(note.toc.map((x) => x.pg + '|' + (x.t || '').toLowerCase()));
        for (const it of j.itens || []) { const pid = String(it.k || '').split(':')[2], pg = note.pages.find((x) => x.id === pid), t = String(it.t || '').trim().slice(0, 80); if (!pg || !t || have.has(pid + '|' + t.toLowerCase())) continue;
          note.toc.push({ id: uid(), pg: pid, r: [40, 30, Math.max(100, pg.w - 80), 60], t, lv: clamp(+it.lv || 1, 1, 3), ai: 1 }); have.add(pid + '|' + t.toLowerCase()); c++; }
        if (!note.tocMan) { const idx = new Map(note.pages.map((p, i) => [p.id, i])); note.toc.sort((a, b) => (idx.get(a.pg) - idx.get(b.pg)) || (a.r[1] - b.r[1])); } }); }
      await save(); return `${c} ${c === 1 ? 'item entrou' : 'itens entraram'} no sumário` + (list.length === 1 ? ` de "${Store.heads[this.nid(list[0].k_nota)].title}"` : ` de ${list.length} notas`);
    }
    if (k === 'simulado') { const it = (j.itens || []).filter((x) => x && x.afirmacao && /^[CE]/i.test(x.gabarito || '')); if (!it.length) throw new Error('O simulado veio sem itens válidos'); await DB.put('meta', { at: Date.now(), titulo: j.titulo || 'Simulado', itens: it, feitos: [] }, 'aiQuiz'); await save(); setTimeout(() => this.quiz(), 80); return `Simulado com ${it.length} itens pronto`; }
    if (k === 'plano' || k === 'semana') { await save(); setTimeout(() => this.view(k), 80); return k === 'plano' ? 'Sugestão de plano recebida' : 'Resumo da semana recebido'; }
    throw new Error('Tipo de resposta desconhecido: ' + k);
  },
  /* resumo → caixas de texto em páginas novas (mesmo tamanho e modelo da última página), quebrando entre seções/tópicos */
  summaryPages(note, j) {
    const last = note.pages[note.pages.length - 1] || { w: 794, h: 1123 }, W = last.w, H = last.h, M = 56, pages = [];
    const lines = [(j.titulo || 'Resumo').toUpperCase(), ''];
    for (const s of j.secoes || []) { if (s.titulo) lines.push('■ ' + s.titulo); for (const t of s.topicos || []) lines.push('   • ' + t); lines.push(''); }
    const mk = (L) => ({ id: uid(), type: 'text', x: M, y: M, w: W - 2 * M, auto: false, text: L.join('\n').trim(), size: 15, color: '#1f2937', bold: false, font: 'sys', align: 'left', ai: 1 });
    let cur = [];
    for (const ln of lines) { const tryL = cur.concat([ln]); let h = 0; try { h = layoutText(mk(tryL)).h; } catch (_) { h = tryL.length * 22; }
      if (h > H - 2 * M && cur.length) { const p = newPage(W, H, last.template || null); p.elements.push(mk(cur)); pages.push(p); cur = ln.trim() ? [ln] : []; } else cur = tryL; }
    if (cur.join('').trim()) { const p = newPage(W, H, last.template || null); p.elements.push(mk(cur)); pages.push(p); }
    return pages;
  },

  /* ---------- simulado ---------- */
  async quiz() {
    const Q = await DB.get('meta', 'aiQuiz'); if (!Q || !Q.itens || !Q.itens.length) return toast('Nenhum simulado ainda: peça um na aba IA', 2500);
    let i = 0, ok = 0; const ans = []; const top = el('div', { class: 'fc-top' }), card = el('div', { class: 'aiq-card' }), foot = el('div', { class: 'aiq-foot' }), bar = el('i', {});
    const backB = el('button', { class: 'cbtn round', title: 'Sair', onclick: () => wrap.remove() }); backB.innerHTML = icon('arrowLeft');
    const wrap = el('div', { class: 'settings-page fc-study' }, el('header', { class: 'sp-head' }, backB, top), el('div', { class: 'fc-pbar' }, bar), el('div', { class: 'fc-stage' }, card), foot);
    const paint = (shown) => {
      const it = Q.itens[i]; bar.style.width = (i / Q.itens.length) * 100 + '%'; card.innerHTML = ''; foot.innerHTML = ''; top.innerHTML = '';
      if (!it) { Q.feitos = (Q.feitos || []).concat([{ at: Date.now(), ok, n: Q.itens.length }]); DB.put('meta', Q, 'aiQuiz'); card.append(el('div', { class: 'fc-done' }, el('b', {}, `${ok} de ${Q.itens.length} (${Math.round((ok / Q.itens.length) * 100)}%)`), el('p', {}, Q.titulo || 'Simulado'))); foot.append(el('button', { class: 'btn', onclick: () => { i = 0; ok = 0; ans.length = 0; paint(); } }, '↻ Refazer'), el('button', { class: 'btn primary', onclick: () => wrap.remove() }, 'Fechar')); return; }
      const sb = Coach.subjByName(it.materia); top.append(el('span', { class: 'fc-prog' }, `${i + 1} / ${Q.itens.length}`), el('span', { class: 'fc-tsub' }, sb ? el('i', { class: 'sr-dot', style: { background: sb.color } }) : null, it.materia || '', it.assunto ? ' · ' + it.assunto : ''));
      card.append(el('div', { class: 'aiq-t' }, it.afirmacao));
      const g = /^C/i.test(it.gabarito) ? 'C' : 'E';
      if (shown) { const right = shown === g; card.append(el('div', { class: 'aiq-r ' + (right ? 'ok' : 'no') }, el('b', {}, (right ? '✓ Acertou' : '✗ Errou') + ` — gabarito: ${g === 'C' ? 'CERTO' : 'ERRADO'}`), el('p', {}, it.explicacao || '')),
        it.k ? el('button', { class: 'btn ghost', onclick: () => { const [, nid, pid] = String(it.k).split(':'); if (!Store.heads[nid]) return toast('A nota não existe mais', 1800); App.openNote(nid).then(() => { const k2 = Editor.note ? Editor.note.pages.findIndex((p) => p.id === pid) : -1; if (k2 >= 0) Editor.goToPage(k2); }); } }, '📄 Ver na nota') : null);
        foot.append(el('button', { class: 'btn primary', onclick: () => { i++; paint(); } }, i + 1 < Q.itens.length ? 'Próximo →' : 'Ver resultado')); }
      else foot.append(el('button', { class: 'aiq-b c', onclick: () => { if (g === 'C') ok++; ans.push('C'); paint('C'); } }, 'Certo'), el('button', { class: 'aiq-b e', onclick: () => { if (g === 'E') ok++; ans.push('E'); paint('E'); } }, 'Errado'));
    };
    paint(); document.body.append(wrap);
  },

  /* ---------- plano / semana ---------- */
  async view(k) {
    const R = (await DB.get('meta', 'aiRes')) || {}, x = R[k]; if (!x) return toast('Nada recebido ainda', 1800); const d = x.d, body = el('div', { class: 'rp-body rt-page' });
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: () => page.remove() }); back.innerHTML = icon('arrowLeft');
    body.append(el('div', { class: 'rp-fcb' }, el('div', {}, el('b', {}, this.task(k).ic + ' ' + (k === 'semana' ? d.titulo || 'Resumo da semana' : 'Sugestão de plano')), el('small', {}, 'Recebido em ' + new Date(x.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))), el('button', { class: 'btn primary', onclick: () => { page.remove(); this.ask(k); } }, '🔄 Pedir de novo')));
    const list = (t, L, cls) => (L && L.length ? el('div', { class: 'rp-card ' + (cls || '') }, el('b', {}, t), el('ul', { class: 'ait-ul' }, ...L.map((s) => el('li', {}, s)))) : null);
    if (k === 'plano') {
      if (d.resumo) body.append(el('div', { class: 'rp-card' }, el('p', { class: 'co-res' }, d.resumo)));
      if ((d.materias || []).length) body.append(el('div', { class: 'rp-card' }, el('b', {}, 'Minutos por semana'), ...d.materias.map((m) => { const sb = Coach.subjByName(m.materia), dif = (+m.sugerido || 0) - (+m.atual || 0);
        return el('div', { class: 'ait-pl' }, el('span', {}, sb ? el('i', { class: 'sr-dot', style: { background: sb.color } }) : null, ' ', m.materia), el('b', {}, `${m.atual ?? '?'} → ${m.sugerido ?? '?'} min`), el('em', { class: dif > 0 ? 'up' : dif < 0 ? 'down' : '' }, dif > 0 ? '+' + dif : dif < 0 ? String(dif) : '='), el('small', {}, m.por_que || '')); })));
      body.append(list('Dicas', d.dicas), el('div', { class: 'aih-btns' }, typeof StudyPlan !== 'undefined' ? el('button', { class: 'btn', onclick: () => { StudyPlan.open(); } }, '📅 Abrir o plano de estudos para ajustar') : null), el('p', { class: 'muted' }, 'É só uma sugestão: o plano não muda sozinho.'));
    } else {
      if ((d.numeros || []).length) body.append(el('div', { class: 'aih-chips' }, ...d.numeros.map((s) => el('span', { class: 'aih-chip' }, s))));
      body.append(list('📈 Melhorou', d.melhorou, 'ait-up'), list('📉 Piorou', d.piorou, 'ait-down'), list('🎯 Foco na próxima semana', d.foco));
    }
    const page = el('div', { class: 'settings-page rp-page' }, el('header', { class: 'sp-head rp-head' }, back, el('h1', {}, this.task(k).t)), body); document.body.append(page);
  },
  /* cartões da seção "Ferramentas" da aba IA */
  async section(close) {
    const R = (await DB.get('meta', 'aiRes')) || {}, Q = await DB.get('meta', 'aiQuiz'), now = Date.now(), ago = (t) => { const m = Math.round((now - t) / 60000); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
    return el('div', { class: 'ait-grid' }, ...this.TASKS.map((t) => { const r = R[t.k], extra = t.k === 'simulado' && Q && Q.itens ? el('button', { class: 'btn', onclick: () => { this.quiz(); } }, `▶ Fazer (${Q.itens.length})`) : (t.k === 'plano' || t.k === 'semana') && r ? el('button', { class: 'btn', onclick: () => { this.view(t.k); } }, 'Ver') : null;
      return el('div', { class: 'ait-c' }, el('div', { class: 'ait-ch' }, el('span', { class: 'aih-ic' }, t.ic), el('div', {}, el('b', {}, t.t), el('small', {}, r ? 'última resposta ' + ago(r.at) : 'ainda não usado'))), el('p', {}, t.d), el('div', { class: 'aih-btns' }, el('button', { class: 'btn primary', onclick: () => { this.ask(t.k); } }, 'Pedir'), extra)); }));
  },
};
