'use strict';
/* ===== v2.0 — Flashcards gerados pela IA (das suas notas e das questões que você erra) =====
   Dados em meta 'cards' = {v, list:[card], src:{chave: assinatura}, tx:{chave: linhas já feitas}, sent:{chave: [linhas, assinatura] enviadas pelo chat}, batch, day:{d, n}} (vai no backup: Drive.configPack).
   card = {id, f (frente), b (verso), src:{k:'n', n:nota, p:página} | {k:'q', q:id da questão, n:caderno, num}, sb (pasta-matéria|null),
           t (criado), due (ms), iv (dias), ef (facilidade), r (acertos seguidos), l (lapsos), sus?, ed? (editado à mão), u (alterado)}
   `src` guarda o que já foi enviado (página: assinatura da leitura da escrita; questão: 1) → nada é pago duas vezes.
   Só vai para a IA o TEXTO: a escrita lida pelo OCR (grátis) e as caixas de texto; das questões, o enunciado do PDF do TEC + gabarito.
   PDFs das aulas não são lidos. Repetição espaçada estilo SM-2 (grade). */
/* fecha a janela de cima (as de progresso, que não têm botão) */
function closeModalTop() { const m = $$('.modal-back').pop(); if (m) m.remove(); }
const Cards = {
  D: null, NEW_DEF: 20,
  SYS_NOTES: 'Você cria flashcards em português do Brasil para um estudante de concursos públicos (por exemplo, Polícia Federal e PRF).\n' +
    'Você recebe o texto das anotações À MÃO dele, lido por reconhecimento de escrita: pode ter erros de leitura, palavras trocadas e abreviações. Corrija o que for óbvio pelo contexto e ignore trechos ilegíveis ou sem sentido.\n' +
    'Página com trecho="novo": já houve cartões dela; veio só o que foi escrito depois. <ja_existem> = cartões que já existem da página: NÃO repita nem reescreva esses (sem nada novo = nenhum cartão).\n' +
    'Regras dos cartões:\n- Um fato ou conceito por cartão (atômico). Frente: pergunta direta e curta. Verso: resposta curta (até 2 frases), sem repetir a pergunta.\n' +
    '- Só o que está nas anotações: não acrescente fatos de fora. Se a anotação estiver incompleta, faça o cartão só do que dá para entender.\n' +
    '- Priorize o que costuma cair em prova: definições, exceções, prazos, números, listas curtas, diferenças entre conceitos parecidos.\n' +
    '- Nada de cartões triviais, sobre a organização da página ou sobre títulos soltos. Página sem conteúdo de estudo = nenhum cartão.\n' +
'- O cartão precisa se sustentar SOZINHO, sem o texto da prova nem a questão: quem lê só a frente tem que conseguir responder. Nunca escreva "no texto", "o trecho", "o autor", "a linha 5", "o 2º parágrafo" nem cite palavras que só fazem sentido dentro do texto.\n' +
    '- Questões que dependem de um texto (interpretação, sentido de palavra no texto, a que termo um pronome se refere, reescrita de trecho, ideia do autor): faça o cartão da REGRA geral cobrada (crase, regência, concordância, pontuação, função do "que"/"se", conectivos, colocação pronominal…) com um exemplo curto escrito no próprio cartão. Se for pura interpretação daquele texto, sem regra geral por trás, NÃO crie cartão.\n' +
    '- REVISÃO RÁPIDA (v2.6.5): cada cartão se responde de cabeça em poucos segundos. Verso curto (até ~20 palavras). NÃO faça cartão que peça cálculo, conta, montar lançamento/razonete, resolver passo a passo, desenhar ou escrever muito; nem cartão vago ou sem sentido ("O que diz esta página?", títulos soltos, frases genéricas). Na dúvida, não crie: menos e melhores.\n' +
    '- No máximo 6 cartões por página. Em "i" ponha o número da página de onde saiu o cartão.',
  SYS_Q: 'Você cria flashcards em português do Brasil para um estudante de concursos públicos (por exemplo, Polícia Federal e PRF).\n' +
    'Você recebe questões que ele ERROU ou em que teve DÚVIDA, com o gabarito oficial. O texto veio de um PDF e pode ter cabeçalhos e números soltos: ignore-os.\n' +
    'Para cada questão, crie 1 cartão (2 só se a questão cobrar dois pontos bem diferentes) que ensine o ponto cobrado, mirando a pegadinha que fez ele errar.\n' +
    '- Frente: uma pergunta direta sobre o conceito (não copie a questão inteira). Verso: a resposta correta em até 2 frases, com o porquê.\n' +
    '- Siga o gabarito oficial. Se o enunciado estiver ilegível ou incompleto, não crie cartão para ela.\n' +
    '- SÓ questões CONCEITUAIS (v2.6.5): crie cartão apenas se a questão cobra um conceito, regra, exceção ou definição que dá para responder de cabeça. Questão de cálculo, de montar lançamento/razonete, de interpretação de texto ou que pede resolução escrita: NENHUM cartão.\n' +
    '- REVISÃO RÁPIDA (v2.6.5): cada cartão se responde de cabeça em poucos segundos. Verso curto (até ~20 palavras). NÃO faça cartão que peça cálculo, conta, montar lançamento/razonete, resolver passo a passo, desenhar ou escrever muito; nem cartão vago ou sem sentido ("O que diz esta página?", títulos soltos, frases genéricas). Na dúvida, não crie: menos e melhores.\n' +
'- O cartão precisa se sustentar SOZINHO, sem o texto da prova nem a questão: quem lê só a frente tem que conseguir responder. Nunca escreva "no texto", "o trecho", "o autor", "a linha 5", "o 2º parágrafo" nem cite palavras que só fazem sentido dentro do texto.\n' +
    '- Questões que dependem de um texto (interpretação, sentido de palavra no texto, a que termo um pronome se refere, reescrita de trecho, ideia do autor): faça o cartão da REGRA geral cobrada (crase, regência, concordância, pontuação, função do "que"/"se", conectivos, colocação pronominal…) com um exemplo curto escrito no próprio cartão. Se for pura interpretação daquele texto, sem regra geral por trás, NÃO crie cartão.\n' +
    '- Em "i" ponha o número da questão.',
  SCHEMA: { type: 'object', additionalProperties: false, required: ['cards'], properties: { cards: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['i', 'f', 'b'], properties: { i: { type: 'integer' }, f: { type: 'string' }, b: { type: 'string' } } } } } },

  async load() { if (!this.D) { let d = null; try { d = await DB.get('meta', 'cards'); } catch (_) {} this.D = d && d.list ? d : { v: 1, list: [], src: {}, batch: null, day: null }; } return this.D; },
  async save() { await DB.put('meta', this.D, 'cards'); try { if (typeof Drive !== 'undefined' && Drive.configured() && Drive.later) Drive.later(20000); } catch (_) {} },
  d0(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); },
  dk(t) { return StudyTimer.dayKey(t); },
  /* v2.3.6: "Não lembrei" volta depois deste tempo (min; S.fcAgain, padrão 10) — antes voltava 4 cartões depois */
  againMin() { const v = Store.settings.fcAgain; return v == null ? 10 : clamp(+v || 0, 1, 240); },
  newLimit() { const v = Store.settings.fcNew; return v == null ? this.NEW_DEF : Math.max(0, +v); },
  newLeft() { const D = this.D, k = this.dk(Date.now()); return Math.max(0, this.newLimit() - (D.day && D.day.d === k ? D.day.n : 0)); },
  subj(c) { return c.sb ? subjectOfNote('f:' + c.sb) : { key: '~', name: 'Sem matéria', color: 'var(--muted)' }; },
  /* v2.13.0: efeito de desintegrar — o cartão vira poeira (pedaços da cor do cartão e do texto que voam para o lado e somem) */
  dust(cd, done) {
    try { const r = cd.getBoundingClientRect(), cs = getComputedStyle(cd.querySelector('.fc-face') || cd), bg = cs.backgroundColor || '#fff', fg = cs.color || '#333', N = 140, box = el('div', { class: 'fc-dust' });
      box.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
      for (let k = 0; k < N; k++) { const p = el('i'), sz = 4 + Math.random() * 9, x = Math.random() * r.width, y = Math.random() * r.height, d = (x / r.width) * 0.45 + Math.random() * 0.25;
        p.style.cssText = `left:${x}px;top:${y}px;width:${sz}px;height:${sz}px;background:${Math.random() < 0.18 ? fg : bg};--dx:${60 + Math.random() * 160}px;--dy:${-40 - Math.random() * 120}px;--r:${Math.random() * 360}deg;animation-delay:${d}s`; box.append(p); }
      document.body.append(box); cd.classList.add('fc-dusting'); setTimeout(() => { box.remove(); done(); }, 1250); }
    catch (e) { done(); }
  },
  /* o que tem para hoje: revisões vencidas + novos até o limite do dia */
  /* v2.13.0: pulado (⤼) = matéria que ainda não estudei → fica fora de tudo por SKIP_D dias (c.sk), sem nota */
  SKIP_D: 7, skd(c) { return !!(c.sk && c.sk > Date.now()); },
  todo(sb, nocap) {
    const D = this.D; if (!D) return { rev: [], nw: [] }; const end = this.d0(Date.now()) + 864e5;
    const ok = (c) => !c.sus && !this.skd(c) && this.inSb(c, sb);
    let rev = D.list.filter((c) => ok(c) && c.r + c.l > 0 && c.due < end).sort((a, b) => a.due - b.due);
    let nw = D.list.filter((c) => ok(c) && c.r + c.l === 0).sort((a, b) => a.t - b.t).slice(0, this.newLeft());
    if (nocap) return { rev, nw };
    /* v2.28.0: cota pelo tempo de revisão do plano — os errados de hoje sempre voltam; dos outros, os mais esquecidos primeiro
       (FSRS.R menor); ~20% da cota fica para os novos. O que não coube fica para os próximos dias. */
    const t0 = this.d0(Date.now()), again = rev.filter((c) => (c.u || 0) >= t0), cap = this.quotaLeft(sb), now = Date.now();
    const rr = (c) => (c.fs ? FSRS.R(Math.max(0, (now - (c.u || c.t || now)) / 864e5), c.fs) : 0.5);
    const rest = rev.filter((c) => !((c.u || 0) >= t0)).sort((a, b) => rr(a) - rr(b) || a.due - b.due), nr = Math.min(nw.length, Math.ceil(cap * 0.2));
    rev = [...again, ...rest.slice(0, Math.max(0, cap - nr))]; nw = nw.slice(0, Math.max(0, cap - (rev.length - again.length)));
    return { rev, nw };
  },
  /* v2.28.0: cota de flashcards do dia = (minutos de revisão do plano × FC_SHARE) ÷ ritmo (s por cartão, medido nas sessões:
     S.fcPace, começa em 20) − cartões já feitos hoje. Item do plano da matéria → só os minutos e os cartões dela; senão, toda a
     revisão do dia (sem revisão no plano: 15 min). O resto do tempo de revisão fica para reler as notas. */
  FC_SHARE: 0.65,
  pace() { return clamp(+Store.settings.fcPace || 20, 6, 90); },
  quotaLeft(sb) {
    const now = Date.now(), t0 = this.d0(now); let it = []; try { it = ((typeof StudyPlan !== 'undefined' && StudyPlan.dayItems0(now)) || []).filter((x) => x.k === 'v'); } catch (_) {}
    const one = sb != null && !Array.isArray(sb) ? sb : null, mine = one ? it.filter((x) => x.f === one) : [], sum = (L) => L.reduce((n, x) => n + (+x.min || 0), 0);
    const min = mine.length ? sum(mine) : it.length ? sum(it) : 15, done = this.D ? this.D.list.filter((c) => (c.u || 0) >= t0 && (!mine.length || (c.sb || '~') === one)).length : 0;
    return Math.max(0, Math.floor((min * 60 * this.FC_SHARE) / this.pace()) - done);
  },
  /* v2.28.0: espalha a volta — o intervalo vira uma faixa (×0,88 a ×1,25) e o cartão cai no dia com menos cartões marcados nela
     (empate: sorteio). Cartões feitos juntos não voltam todos no mesmo dia. */
  spread(iv) { if (!(iv >= 3) || !this.D) return iv; const lo = Math.max(2, Math.round(iv * 0.88)), hi = Math.max(lo, Math.round(iv * 1.25)), t0 = this.d0(Date.now()), cnt = new Map();
    for (const c of this.D.list) if (!c.sus && c.r + c.l > 0 && c.due) { const k = Math.round((this.d0(c.due) - t0) / 864e5); if (k >= lo && k <= hi) cnt.set(k, (cnt.get(k) || 0) + 1); }
    let best = [], bn = Infinity; for (let k = lo; k <= hi; k++) { const n = cnt.get(k) || 0; if (n < bn) { bn = n; best = [k]; } else if (n === bn) best.push(k); }
    return best[Math.floor(Math.random() * best.length)]; },
  shuf(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }, /* v2.6.4: sessões em ordem embaralhada */
  inSb(c, sb) { return sb == null || (Array.isArray(sb) ? sb.includes(c.sb || '~') : (c.sb || '~') === sb); }, /* v2.0.5: sb pode ser uma lista de matérias */
  dueCount() { const t = this.todo(); return t.rev.length + t.nw.length; },
  /* v2.17: adiantar cartões (acabaram os do dia e a revisão continua) — antes pegava os próximos pelo vencimento, que são sempre os
     vistos ontem/hoje (os errados voltam amanhã) → "iguais aos de ontem". Agora: nunca os vistos hoje ou ontem; primeiro os que já
     andaram mais do intervalo ((agora − última vez) / (vencimento − última vez)); novos no meio. */
  ahead(ok, n = 20) { const now = Date.now(), y0 = this.d0(now) - 864e5;
    const fr = (c) => c.r + c.l === 0 ? 0.6 : (now - (c.u || 0)) / Math.max(1, c.due - (c.u || 0));
    return this.D.list.filter((c) => !c.sus && !this.skd(c) && ok(c) && !(c.r + c.l > 0 && (c.u || 0) >= y0)).sort((a, b) => fr(b) - fr(a) || a.t - b.t).slice(0, n); },

  /* ---------- repetição espaçada (g: 0 errei, 1 difícil, 2 bom, 3 fácil) ----------
     v2.25.0: FSRS (util.js) no lugar da conta do tipo SM-2 (iv × ef). Estado em c.fs (estabilidade, dias) e c.fd (dificuldade 1–10);
     cartão antigo sem c.fs começa de c.iv/c.ef. Pisos combinados antes continuam: novo acertado volta em ≥ 3 dias (v2.6.4; ≥ 7 desde a v2.28.0), errado e
     depois lembrado em ≥ 2 (v2.17). Errei = volta em S.fcAgain min (againMin), como antes. c.iv = intervalo dado (dias), c.ef fica parado. */
  fsOf(c) { if (c.fs) return { s: c.fs, d: c.fd || 5 }; if (c.r + c.l === 0) return null; return { s: Math.max(c.iv || 0, 1), d: clamp(5 + (2.5 - (c.ef || 2.5)) * 5, 1, 10) }; },
  next(c, g) {
    const seen = c.r + c.l > 0, t = seen && c.u ? Math.max(0, Math.round((this.d0(Date.now()) - this.d0(c.u)) / 864e5)) : 0;
    const st = FSRS.step(this.fsOf(c), g + 1, t); if (g === 0) return { iv: 0, ef: c.ef, s: st.s, d: st.d };
    let iv = FSRS.ivl(st.s, 0.85); if (!seen) iv = Math.max(iv, g === 1 ? 1 : g === 2 ? 7 : 10); /* v2.28.0: lembrança-alvo 85% (era 90%) e novo acertado ≥ 7 dias (era 3) */ else if (!c.iv && g >= 2) iv = Math.max(iv, 2);
    return { iv, ef: c.ef, s: st.s, d: st.d };
  },
  grade(c, g) {
    const was = c.r + c.l === 0, n = this.next(c, g), now = Date.now();
    c.iv = n.iv; c.ef = n.ef; c.fs = n.s; c.fd = n.d; c.u = now; if (g === 0) { c.l = (c.l || 0) + 1; c.due = now + this.againMin() * 60000; } else { c.r = (c.r || 0) + 1; c.iv = n.iv = this.spread(n.iv); c.due = this.d0(now) + n.iv * 864e5; }
    if (was) { const k = this.dk(now), D = this.D; if (!D.day || D.day.d !== k) D.day = { d: k, n: 0 }; D.day.n++; }
    this.save();
  },

  /* ---------- juntar o que vai para a IA ---------- */
  /* v2.25.1: gabarito por extenso (múltipla escolha: 'letra C', não 'CERTO') e texto longo da questão com o FIM (onde está o item) */
  gabTxt(g, md) { return !g ? 'não informado' : md === 'ae' ? 'letra ' + g : g === 'C' ? 'CERTO' : g === 'E' ? 'ERRADO' : g; },
  clipQ(t, n) { return t.length <= n ? t : t.slice(0, Math.round(n * 0.25)) + '\n[…]\n' + t.slice(-Math.round(n * 0.75)); },
  pageText(p) {
    const parts = [], fx = p.ocr && p.ocr.fix && p.ocr.fix.sig === p.ocr.sig ? p.ocr.fix.text : null; /* v2.3: leitura corrigida pela IA */ if (fx || (p.ocr && p.ocr.text)) parts.push((fx || p.ocr.text).trim());
    for (const e of p.elements || []) if (e.type === 'text' && e.text && e.text.trim()) parts.push(e.text.trim());
    return parts.join('\n').replace(/\n{3,}/g, '\n\n');
  },
  /* v2.5: linhas da página que já viraram cartão (D.tx[chave] = códigos curtos das linhas, separados por espaço) → página escrita depois manda só o trecho novo */
  lineKey(l) { const t = l.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); if (t.length < 4) return null; let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); },
  txKeys(tx) { return [...new Set(tx.split('\n').map((l) => this.lineKey(l)).filter(Boolean))].join(' '); },
  newLines(tx, old) { const S = new Set(old.split(' ')); return tx.split('\n').filter((l) => { const k = this.lineKey(l); return k && !S.has(k); }).join('\n'); },
  haveFronts(pid) { return this.D.list.filter((c) => c.src && c.src.p === pid).slice(0, 40).map((c) => c.f); },
  pageSig(p) { return (p.ocr ? p.ocr.sig : '') + '|' + this.pageText(p).length; },
  async readNote(id, onStep) {
    let n = await Store.getNote(id); if (!n || n.tec) return null; /* cadernos de questões ficam de fora (as questões vêm pelo caminho delas) */
    if (typeof OCR !== 'undefined' && OCR.enabled() && navigator.onLine) {
      const miss = n.pages.filter((p) => !p.pdf && !OCR.pageSig(p).startsWith('0:') && (!p.ocr || p.ocr.sig !== OCR.pageSig(p) || p.ocr.v !== OCR.OCR_V));
      if (miss.length) { onStep && onStep(`Lendo a escrita de "${n.title || 'Sem título'}" (${miss.length} pág.)…`); OCR.scheduleNote(n); const t0 = Date.now(); while ((OCR.busy || OCR.queue.length) && Date.now() - t0 < 180000) await sleep(400); n = (await OCR.live(id)) || n; }
    }
    return n;
  },
  async notesItems(ids, onStep) {
    const D = await this.load(), out = []; let skipped = 0;
    for (const id of ids) {
      const n = await this.readNote(id, onStep); if (!n) continue; const sb = subjectOfNote(id), items = [];
      n.pages.forEach((p, i) => { if (p.pdf) return; /* v2.0.2: páginas de PDF (aulas do Estratégia etc.) ficam de fora, mesmo com anotação */ const tx = this.pageText(p), key = 'p:' + id + ':' + p.id, sig = this.pageSig(p); if (tx.length < 40) return; if (D.src[key] === sig) { skipped++; return; }
        let text = tx, part = 0, have = null; if (D.src[key] != null) { have = this.haveFronts(p.id); const old = D.tx && D.tx[key]; if (old != null) { text = this.newLines(tx, old); if (text.replace(/\s/g, '').length < 25) { skipped++; return; } part = 1; } } /* v2.5: já virou cartão e foi escrita depois → só as linhas novas (+ os cartões que já existem, para não repetir) */
        items.push({ key, sig, i: i + 1, text: text.slice(0, 6000), full: this.txKeys(tx), part, have, src: { k: 'n', n: id, p: p.id }, sb: RevPlan.real(sb) ? sb.key : null, nt: n.title || 'Sem título', sn: RevPlan.real(sb) ? sb.name : '' }); });
      for (let k = 0; k < items.length;) { let len = 0, j = k; while (j < items.length && (j === k || len + items[j].text.length < 14000)) len += items[j++].text.length; /* até ~14 mil letras por pedido */
        const ch = items.slice(k, j); k = j;
        const user = `Anotações da nota "${n.title || 'Sem título'}"${RevPlan.real(sb) ? ` (matéria: ${sb.name})` : ''}.\n\n` + ch.map((x) => `<pagina n="${x.i}"${x.part ? ' trecho="novo"' : ''}>\n${x.text}${this.haveTxt(x)}\n</pagina>`).join('\n\n');
        out.push({ kind: 'n', label: n.title || 'Sem título', items: ch, est: ch.length * 4, p: AI.params(this.SYS_NOTES, user, this.SCHEMA, 8000) }); }
    }
    return { reqs: out, skipped };
  },
  async qItems(onStep) {
    const D = await this.load(); if (typeof Tec === 'undefined' || typeof RevPlan === 'undefined') return { reqs: [], skipped: 0 };
    onStep && onStep('Juntando as questões que você errou…'); await RevPlan.loadQ();
    const notes = new Map(), getN = async (id) => { if (!notes.has(id)) { let n = null; try { n = await DB.get('notes', id); } catch (_) {} notes.set(id, n); } return notes.get(id); };
    const all = [], R = [...Tec.rev().values()]; let skipped = 0, k = 0;
    for (const r of R) {
      const key = 'q:' + r.id; if (D.src[key]) { skipped++; continue; } const qi = RevPlan.qi(r.id); if (!qi || !qi.ref) continue;
      if (++k % 10 === 0) onStep && onStep(`Lendo o texto das questões… ${k}/${R.length}`);
      let text = ''; try { const L = (await PdfFind.readPage(qi.ref)) || []; text = L.filter((l) => l[1] + l[2] / 2 >= qi.r[0] && l[1] + l[2] / 2 <= qi.r[1]).map((l) => l[0]).join('\n'); } catch (_) {}
      if (text.replace(/\s/g, '').length < 30) continue; const n = await getN(qi.note), g = n && n.tec && n.tec.gab ? n.tec.gab[qi.num] : null, qd = n && n.tec && n.tec.q ? n.tec.q[qi.num] : null; /* v2.25.1: md 'ae' = múltipla escolha (letra C/E não é Certo/Errado) */
      const sb = r.subj && RevPlan.real(r.subj) ? r.subj.key : null;
      all.push({ key, sig: 1, text: this.clipQ(text, 3500), g, md: qd && qd.md, st: r.st, nE: r.nE, mat: qi.mat, ass: qi.ass, src: { k: 'q', q: r.id, n: qi.note, num: qi.num }, sb });
    }
    const out = []; /* 8 questões por pedido, da mesma matéria */
    const bySb = new Map(); for (const x of all) { const s = x.sb || '~'; if (!bySb.has(s)) bySb.set(s, []); bySb.get(s).push(x); }
    for (const L of bySb.values()) for (let i = 0; i < L.length; i += 8) {
      const ch = L.slice(i, i + 8).map((x, j) => ({ ...x, i: j + 1 }));
      const user = ch.map((x) => `<questao n="${x.i}">\nMatéria: ${x.mat || '—'}${x.ass ? ' · Assunto: ' + x.ass : ''}\nGabarito oficial: ${this.gabTxt(x.g, x.md)}\nSituação: ${x.st === 'duv' ? 'acertou com dúvida' : 'errou' + (x.nE > 1 ? ` (${x.nE} vezes)` : '')}\nEnunciado:\n${x.text}\n</questao>`).join('\n\n');
      out.push({ kind: 'q', label: `${ch.length} questões`, items: ch, est: ch.length * 1.3, p: AI.params(this.SYS_Q, user, this.SCHEMA, 6000) });
    }
    return { reqs: out, skipped };
  },
  /* cartões que voltaram da IA → lista */
  apply(req, res) {
    const D = this.D, now = Date.now(), t0 = this.d0(now); let n = 0;
    for (const c of (res && res.cards) || []) { const it = req.items.find((x) => x.i === c.i); const f = (c.f || '').trim(), b = (c.b || '').trim(); if (!it || !f || !b) continue;
      D.list.push({ id: uid(), f, b, src: it.src, sb: it.sb, t: now + n, due: t0, iv: 0, ef: 2.5, r: 0, l: 0, ai: 1, u: now }); n++; }
    for (const it of req.items) { D.src[it.key] = it.sig; if (it.full != null) (D.tx || (D.tx = {}))[it.key] = it.full; } return n;
  },

  /* ---------- gerar: escolher → prévia do custo → agora ou em lote ---------- */
  async genPanel(pre) {
    await this.load(); await AI.init();
    const subs = Store.folders.filter((f) => f.subject).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    const notesOf = (fid) => Object.keys(Store.heads).filter((id) => subjectOfNote(id).key === fid && !Store.heads[id].tec && !Store.heads[id].hasPdf); /* v2.0.2: notas com PDF (aulas) não entram */
    const pick = new Set(pre && pre.note ? ['note'] : []), /* v2.6.5: notas marcadas por padrão; questões desmarcadas */ box = el('div', { class: 'fc-pick' });
    const opt = (k, label, sub) => { const b = el('button', { class: 'fc-opt' + (pick.has(k) ? ' on' : ''), onclick: () => { pick.has(k) ? pick.delete(k) : pick.add(k); b.classList.toggle('on', pick.has(k)); } }, el('b', {}, label), sub ? el('small', {}, sub) : null); return b; };
    if (pre && pre.note) box.append(opt('note', 'Esta nota', (Store.heads[pre.note] || {}).title || ''));
    box.append(opt('q', 'Questões que errei ou marquei dúvida', 'Só as conceituais viram cartão (cálculo, interpretação e resolução escrita ficam de fora)'));
    for (const f of subs) { const n = notesOf(f.id).length; if (n && !(pre && pre.note)) pick.add('f:' + f.id); if (n) box.append(opt('f:' + f.id, 'Notas de ' + f.name, `${n} ${n === 1 ? 'nota' : 'notas'} (só as suas notas escritas; aulas em PDF ficam de fora)`)); }
    const ok = await openModal({ title: 'Gerar flashcards', body: el('div', {}, el('p', { class: 'muted' }, 'Escolha de onde tirar os cartões. O que já virou cartão antes não é enviado de novo (não paga duas vezes). ' + (AI.hasKey() ? 'Antes de enviar, o app mostra o custo, e também dá para fazer pelo chat do Claude, sem gastar créditos.' : 'Sem a chave da API, os cartões são feitos pelo chat do Claude (sem gastar créditos).')), box), buttons: [{ label: 'Cancelar', value: false }, { label: 'Calcular custo', cls: 'primary', value: true }] });
    if (!ok || !pick.size) return;
    const H = Progress.open('Preparando os flashcards', { phase: 'Juntando o material' }), say = H.say; /* v2.7.0: janela de progresso padrão */
    let reqs = [], skipped = 0;
    try {
      if (pick.has('q')) { const r = await this.qItems(say); reqs.push(...r.reqs); skipped += r.skipped; }
      const ids = new Set(); if (pick.has('note')) ids.add(pre.note); for (const k of pick) if (k.startsWith('f:')) for (const id of notesOf(k.slice(2))) ids.add(id);
      if (ids.size) { const r = await this.notesItems([...ids], say); reqs.push(...r.reqs); skipped += r.skipped; }
      if (!reqs.length) { H.close(); toast(skipped ? 'Nada novo: tudo isso já virou cartão.' : 'Não achei texto para virar cartão (a escrita já foi lida pelo OCR?).', 3500); return; }
      if (!AI.hasKey()) { H.close(); return this.chatExport(reqs); }
      let tin = 0, k = 0; for (const r of reqs) { say(`Contando tokens (grátis)… ${++k}/${reqs.length}`); r.tin = await AI.count(r.p); tin += r.tin; }
      H.close();
      const nPg = reqs.filter((r) => r.kind === 'n').reduce((a, r) => a + r.items.length, 0), nQ = reqs.filter((r) => r.kind === 'q').reduce((a, r) => a + r.items.length, 0);
      const estCards = Math.round(reqs.reduce((a, r) => a + r.est, 0)), tout = estCards * 75 + reqs.length * 600; /* cartão ~75 tokens + raciocínio e folga ~600 por pedido */
      const cNow = AI.cost({ input_tokens: tin, output_tokens: tout }), cB = cNow / 2, bal = AI.balance();
      const body = el('div', { class: 'fc-cost' },
        el('p', {}, [nPg ? `${nPg} ${nPg === 1 ? 'página' : 'páginas'} de notas` : '', nQ ? `${nQ} ${nQ === 1 ? 'questão' : 'questões'}` : ''].filter(Boolean).join(' + ') + ` em ${reqs.length} ${reqs.length === 1 ? 'pedido' : 'pedidos'} (${AI.MODEL_NAME}).` + (skipped ? ` ${skipped} já tinham virado cartão e ficam de fora.` : '')),
        el('div', { class: 'fc-crow' }, el('span', {}, 'Entrada (contada)'), el('b', {}, tin.toLocaleString('pt-BR') + ' tokens')),
        el('div', { class: 'fc-crow' }, el('span', {}, `Saída (estimada, ~${estCards} cartões)`), el('b', {}, '~' + tout.toLocaleString('pt-BR') + ' tokens')),
        el('div', { class: 'fc-crow big' }, el('span', {}, 'Custo agora'), el('b', {}, '~' + AI.usd(cNow))),
        el('div', { class: 'fc-crow big' }, el('span', {}, 'Custo em lote (pronto em minutos, até algumas horas)'), el('b', {}, '~' + AI.usd(cB))),
        bal != null ? el('div', { class: 'fc-crow' }, el('span', {}, 'Saldo estimado'), el('b', { class: bal - cB < 0.05 ? 'fc-warn' : '' }, `${AI.usd(bal)} → ${AI.usd(bal - cB)} (lote) · ${AI.usd(bal - cNow)} (agora)`)) : el('p', { class: 'muted' }, 'Dica: informe o saldo da conta em Configurações → Inteligência artificial para acompanhar quanto resta.'),
        el('p', { class: 'muted' }, 'A saída é uma estimativa: o custo real (tokens que a API devolve) é descontado do saldo depois.'));
      body.append(el('p', { class: 'muted' }, 'Sem gastar créditos: "Pelo chat" monta um texto para você colar no app do Claude (sua assinatura) e depois colar a resposta aqui.'));
      const how = await openModal({ title: 'Prévia do custo', body, buttons: [{ label: 'Cancelar', value: null }, { label: 'Pelo chat (sem créditos)', value: 'c' }, ...(this.D.batch ? [] : [{ label: 'Em lote (metade do preço)', value: 'b' }]), { label: 'Gerar agora', cls: 'primary', value: 'n' }] });
      if (how === 'n') await this.runNow(reqs); else if (how === 'b') await this.runBatch(reqs); else if (how === 'c') await this.chatExport(reqs);
    } catch (e) { console.warn('cards', e); if (H.st === 'run') H.fail('Não deu para gerar: ' + AI.why(e)); else toast('Não deu para gerar: ' + AI.why(e), 6000); }
  },
  async runNow(reqs) {
    const stop = { v: false }, H = Progress.open('Gerando flashcards', { unit: 'pedidos', phase: 'Enviando para a IA', delay: 0, stop: () => { stop.v = true; } }); H.set({ done: 0, total: reqs.length }); /* v2.7.0 */
    let made = 0, done = 0, err = null; const spent0 = AI.ledger().spent;
    const one = async (r) => { if (stop.v || err) return; try { const res = await AI.run(r.p, 'cards'); made += this.apply(r, res); await this.save(); } catch (e) { if (e.status === 401 || /credit|billing/i.test(e.message || '')) err = e; else console.warn('cards req', e); }
      done++; H.set({ done, info: { Cartões: made, Gasto: AI.usd(AI.ledger().spent - spent0) } }); };
    const q = reqs.slice(); await Promise.all([0, 1].map(async () => { while (q.length && !stop.v && !err) await one(q.shift()); }));
    this.refresh();
    if (err) H.fail(AI.why(err) + (made ? ` (${made} cartões feitos antes)` : ''));
    else H.ok(`${made} cartões novos · custou ${AI.usd(AI.ledger().spent - spent0)}` + (stop.v ? ' (parado)' : ''));
  },
  async runBatch(reqs) {
    const map = {}, list = reqs.map((r, k) => { const id = 'r' + k; map[id] = { kind: r.kind, items: r.items.map((x) => ({ key: x.key, sig: x.sig, i: x.i, src: x.src, sb: x.sb, full: x.full })) }; return { custom_id: id, params: r.p }; });
    const b = await AI.batchCreate(list); this.D.batch = { id: b.id, t: Date.now(), n: reqs.length, map }; await this.save();
    toast('Enviado em lote. Os cartões aparecem sozinhos quando ficarem prontos (o app confere a cada 2 minutos).', 5000); this.refresh(); this.pollSoon(60000);
  },
  /* ---------- sem créditos: pelo chat do Claude (assinatura) ----------
     O app monta um texto com as instruções + o material (cada item com um código k = chave da origem). Você cola no chat do Claude,
     ele responde com um JSON {"traco_cards":1,"cards":[{k,f,b}]} e você cola aqui ("Colar cartões") ou importa o arquivo.
     A chave k já diz a origem (q:<questão> ou p:<nota>:<página>): não precisa guardar nada do envio. */
  CHAT_HEAD: 'Crie flashcards de estudo a partir do material abaixo, que vem do meu app de notas (Traço).\n' +
    'Sou estudante de concursos públicos (ex.: Polícia Federal, PRF). Há dois tipos de item:\n' +
    '1) <pagina>: texto das minhas anotações À MÃO, lido por reconhecimento de escrita (pode ter erros de leitura; corrija o óbvio pelo contexto e ignore o ilegível). Faça até 6 cartões por página, só do que está escrito, priorizando definições, exceções, prazos, números, listas curtas e diferenças entre conceitos. Página sem conteúdo de estudo = nenhum cartão.\n' +
    '2) <questao>: questão que errei ou em que tive dúvida, com o gabarito oficial. Faça 1 cartão (2 se cobrar dois pontos diferentes) que ensine o ponto cobrado, mirando a pegadinha; siga o gabarito oficial.\n' +
    'Página com trecho="novo": já fiz cartões dela antes; veio só o que escrevi depois. Página com <ja_existem>: são os cartões que já tenho dela, NÃO repita nem reescreva esses (faça só do que falta; se nada falta, nenhum cartão).\n' +
    'Cada cartão: um fato por cartão; frente = pergunta direta e curta; verso = resposta em até 2 frases (com o porquê, nas questões). Não invente fatos de fora do material.\n' +
    'É para REVISÃO RÁPIDA: cada cartão se responde de cabeça em poucos segundos (verso de até ~20 palavras). NÃO faça cartão que peça cálculo, conta, montar lançamento/razonete, resolução passo a passo ou escrita longa, nem cartão vago ou sem sentido (títulos soltos, frases genéricas). Das <questao>, só as CONCEITUAIS (conceito, regra, exceção, definição): questão de cálculo, interpretação de texto ou que pede resolução escrita = nenhum cartão. Menos e melhores.\n' +
    'RESPONDA SOMENTE com um bloco de código JSON neste formato, copiando em "k" o código do item de onde o cartão saiu:\n' +
    '```json\n{"traco_cards":1,"cards":[{"k":"código do item","f":"frente","b":"verso"}]}\n```\n',
  haveTxt(x) { return x.have && x.have.length ? '\n<ja_existem>\n' + x.have.map((f) => '- ' + f).join('\n') + '\n</ja_existem>' : ''; },
  itemBlock(x) {
    if (x.src.k === 'q') return `<questao k="${x.key}">\nMatéria: ${x.mat || '—'}${x.ass ? ' · Assunto: ' + x.ass : ''}\nGabarito oficial: ${this.gabTxt(x.g, x.md)}\nSituação: ${x.st === 'duv' ? 'acertei com dúvida' : 'errei' + (x.nE > 1 ? ` (${x.nE} vezes)` : '')}\nEnunciado:\n${x.text}\n</questao>`;
    return `<pagina k="${x.key}" nota="${(x.nt || '').replace(/"/g, "'")}"${x.sn ? ` materia="${x.sn}"` : ''}${x.part ? ' trecho="novo"' : ''}>\n${x.text}${this.haveTxt(x)}\n</pagina>`;
  },
  chatParts(reqs, max = 60000) {
    const items = reqs.flatMap((r) => r.items), parts = []; let cur = [];
    const len = (L) => L.reduce((a, b) => a + b.length + 2, 0);
    for (const it of items) { const b = this.itemBlock(it); if (cur.length && len(cur) + b.length > max) { parts.push(cur); cur = []; } cur.push(b); }
    if (cur.length) parts.push(cur);
    return parts.map((L, i) => this.CHAT_HEAD + (parts.length > 1 ? `\n(Parte ${i + 1} de ${parts.length}: responda só sobre os itens desta parte.)\n` : '') + '\n' + L.join('\n\n'));
  },
  async chatExport(reqs) {
    { const D = await this.load(), S = (D.sent = D.sent || {}); for (const r of reqs) for (const x of r.items) if (x.full != null) S[x.key] = [x.full, x.sig]; await this.save(); } /* v2.5: linhas enviadas, marcadas como feitas quando os cartões voltam */
    const parts = this.chatParts(reqs), n = reqs.reduce((a, r) => a + r.items.length, 0), stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
    const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copiado. Cole no chat do Claude.', 2200); } catch (_) { toast('Não deu para copiar; use Compartilhar', 2500); } };
    const share = async (t, i) => { const f = new File([t], `traco-flashcards-${stamp}${parts.length > 1 ? '-parte' + (i + 1) : ''}.txt`, { type: 'text/plain' }); try { if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], title: 'Material para flashcards' }); else downloadBlob(f, f.name); } catch (_) {} };
    const rows = parts.map((t, i) => el('div', { class: 'fc-part' }, el('b', {}, parts.length > 1 ? `Parte ${i + 1} de ${parts.length}` : 'Material'), el('small', {}, `${Math.round(t.length / 1000)} mil letras`), el('button', { class: 'btn', onclick: () => copy(t) }, 'Copiar'), el('button', { class: 'btn ghost', onclick: () => share(t, i) }, 'Compartilhar')));
    const drv = typeof Drive !== 'undefined' && Drive.configured() && Drive.hasAuth() ? el('button', { class: 'btn ghost', onclick: async (e) => { const b = e.currentTarget, lb = b.textContent; b.disabled = true; b.classList.remove('aip-done'); /* v2.3.3: progresso no próprio botão */
      try { await this.toDrive(parts.join('\n\n=====\n\n'), (f, v) => { b.textContent = f === 'wait' ? 'Esperando o backup…' : f === 'dir' || f === 'check' ? 'Abrindo a pasta…' : f === 'up' ? `Enviando… ${Math.round(v * 100)}%` : f === 'done' ? `✓ Enviado (${AIFiles.kb(v.bytes)})` : b.textContent; }); b.classList.add('aip-done'); toast('Enviado ao Drive (Traço Notas › IA › traco-flashcards.txt)', 3000); AIHub.refresh(); }
      catch (er) { b.textContent = lb; toast('Não deu para enviar ao Drive: ' + AIFiles.why(er), 5000); } b.disabled = false; } }, 'Enviar ao Drive') : null;
    await openModal({ title: 'Flashcards pelo chat do Claude', wide: true, body: el('div', { class: 'fc-chat' },
      el('p', {}, `${n} itens prontos. Sem gastar créditos da API:`),
      el('ol', {}, el('li', {}, 'Toque em "Copiar" (ou "Compartilhar" para mandar o arquivo) e cole numa conversa nova no app do Claude.'), el('li', {}, 'O Claude responde com um bloco de código JSON. Copie a resposta inteira.'), el('li', {}, 'Volte aqui: Flashcards → "Colar cartões". Os cartões entram com a matéria e a origem certas.')),
      ...rows, drv ? el('p', { class: 'muted' }, 'Ou envie ao Drive e use o comando /flashcards numa sessão do Claude Code com o projeto Traço.') : null, drv,
      el('button', { class: 'btn ghost fc-helpb', onclick: () => this.help() }, '❓ Passo a passo dos dois jeitos')),
      buttons: [{ label: 'Fechar' }, { label: 'Colar a resposta', cls: 'primary', action: () => { setTimeout(() => this.importPanel(), 50); } }] });
  },
  async toDrive(text, prog) { return AIFiles.put('traco-flashcards.txt', text, prog); }, /* v2.1: arquivo fixo na pasta IA, reescrito (não acumula) */

  /* v2.0.1: passo a passo dos dois jeitos sem créditos (pedido: "coloque essas instruções no app") */
  help() {
    const st = (n, t, ...d) => el('div', { class: 'fc-step' }, el('b', { class: 'fc-n' }, n), el('div', {}, el('b', {}, t), ...d.map((x) => el('p', {}, x))));
    openModal({ title: 'Flashcards sem gastar créditos', wide: true, body: el('div', { class: 'fc-help' },
      el('p', {}, 'Os dois jeitos usam a sua assinatura do Claude (não os créditos da API). Nos dois, primeiro o app monta o material: Flashcards → ✨ Gerar cartões → escolha o que quer → "Pelo chat (sem créditos)".'),
      el('h3', {}, 'Jeito 1 — chat comum do Claude (o mais simples)'),
      el('p', { class: 'muted' }, 'Funciona em qualquer conversa do app do Claude (celular, tablet ou computador). Não precisa de comando: o próprio texto copiado já explica ao Claude o que fazer.'),
      st('1', 'Copiar', 'Na janela do material, toque em "Copiar" (se tiver várias partes, uma de cada vez).'),
      st('2', 'Colar no Claude', 'Abra uma conversa NOVA no app do Claude, cole e envie.'),
      st('3', 'Copiar a resposta', 'O Claude responde com um bloco de código (começa com {"traco_cards"…). Toque no botão de copiar do bloco ou selecione a resposta inteira.'),
      st('4', 'Colar aqui', 'Volte ao Traço: Flashcards → "📋 Colar cartões" → cole → Importar.'),
      el('h3', {}, 'Jeito 2 — comando /flashcards (Claude Code)'),
      el('p', { class: 'muted' }, 'Bom para material grande. O comando /flashcards SÓ existe nas sessões do Claude Code abertas no projeto Traço (repositório vinift/Traco), como as sessões em que o app é programado. Num chat comum ele não existe: lá use o jeito 1. A sessão também precisa do conector do Google Drive ligado.'),
      st('1', 'Enviar ao Drive', 'Na janela do material, toque em "Enviar ao Drive". Ele vai para Traço Notas › IA › traco-flashcards.txt (sempre o mesmo arquivo, reescrito).'),
      st('2', 'Abrir uma sessão', 'No app do Claude → Code → sessão nova com o repositório vinift/Traco.'),
      st('3', 'Digitar o comando', 'Escreva /flashcards e envie. A sessão lê o arquivo mais recente do Drive, faz os cartões, confere e te entrega um arquivo .json.'),
      st('4', 'Importar', 'Baixe o .json. No Traço: Flashcards → "📋 Colar cartões" → "Escolher arquivo…" → Importar.'),
      el('p', { class: 'muted' }, 'Nos dois jeitos: cartão repetido ou item que já virou cartão é ignorado sozinho, e cada cartão entra com a matéria e o link para a nota ou a questão de origem.')),
      buttons: [{ label: 'Entendi', cls: 'primary' }] });
  },
  importPanel() {
    const ta = el('textarea', { class: 'rp-in fc-ta', rows: 10, placeholder: 'Cole aqui a resposta do Claude (o bloco JSON)…' });
    const file = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', style: { display: 'none' }, onchange: async () => { const f = file.files[0]; if (f) ta.value = await f.text(); } });
    openModal({ title: 'Colar cartões', body: el('div', { class: 'fc-edit' }, el('p', { class: 'muted' }, 'Cole a resposta do chat do Claude ou escolha o arquivo .json que ele gerou. Pode colar várias respostas juntas.'), el('button', { class: 'btn ghost', onclick: () => this.help() }, '❓ Como conseguir a resposta'), ta, file, el('button', { class: 'btn ghost', onclick: () => file.click() }, 'Escolher arquivo…')),
      buttons: [{ label: 'Cancelar' }, { label: 'Importar', cls: 'primary', action: async () => { try { const r = await this.importText(ta.value); toast(`${r.n} cartões importados` + (r.skip ? ` · ${r.skip} ignorados (repetidos ou sem origem)` : ''), 3500); this.refresh(); } catch (e) { toast(e.message, 4000); return false; } } }] });
  },
  parseCards(t) {
    const out = [], tryJ = (s) => { try { const j = JSON.parse(s); if (j && Array.isArray(j.cards)) out.push(...j.cards); else if (Array.isArray(j)) out.push(...j); return true; } catch (_) { return false; } };
    if (tryJ(t.trim())) return out;
    for (const m of t.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)) tryJ(m[1]);
    if (!out.length) { const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a >= 0 && b > a) tryJ(t.slice(a, b + 1)); }
    return out;
  },
  async importText(t) {
    await this.load(); const cs = this.parseCards(t || ''); if (!cs.length) throw new Error('Não achei cartões no texto. Cole o bloco JSON da resposta.');
    let n = 0, skip = 0; const now = Date.now(), t0 = this.d0(now), have = new Set(this.D.list.map((c) => c.f + '\u0001' + c.b)), notes = new Map(), seen = new Set();
    if (cs.some((c) => /^q:/.test(c.k || '')) && typeof RevPlan !== 'undefined') await RevPlan.loadQ();
    const rev = typeof Tec !== 'undefined' ? Tec.rev() : new Map();
    for (const c of cs) {
      const k = String(c.k || ''), f = String(c.f || '').trim(), b = String(c.b || '').trim(); if (!f || !b || have.has(f + '\u0001' + b)) { skip++; continue; }
      let src = null, sb = null, sig = 1;
      if (k.startsWith('q:')) { const id = k.slice(2), qi = RevPlan.qi(id), r = rev.get(id); if (qi) src = { k: 'q', q: id, n: qi.note, num: qi.num }; if (r && r.subj && RevPlan.real(r.subj)) sb = r.subj.key; }
      else if (k.startsWith('p:')) { const [, nid, pid] = k.split(':'); if (Store.heads[nid]) { if (!notes.has(nid)) notes.set(nid, await Store.getNote(nid)); const nt = notes.get(nid), pg = nt && nt.pages.find((p) => p.id === pid); if (pg) { src = { k: 'n', n: nid, p: pid }; sig = this.pageSig(pg); const s2 = subjectOfNote(nid); if (RevPlan.real(s2)) sb = s2.key; } } }
      if (!src) { skip++; continue; }
      this.D.list.push({ id: uid(), f, b, src, sb, t: now + n, due: t0, iv: 0, ef: 2.5, r: 0, l: 0, ai: 2, u: now }); have.add(f + '\u0001' + b); n++;
      if (!seen.has(k)) { seen.add(k); this.D.src[k] = sig; if (k.startsWith('p:')) { const T = (this.D.tx = this.D.tx || {}), S = this.D.sent || {}; if (Array.isArray(S[k])) this.D.src[k] = S[k][1]; /* assinatura de quando foi enviado: o que foi escrito depois ainda vai na próxima */ T[k] = S[k] != null ? (Array.isArray(S[k]) ? S[k][0] : S[k]) : this.txKeys(this.pageText(notes.get(k.split(':')[1]).pages.find((p) => p.id === k.split(':')[2]))); delete S[k]; } }
    }
    await this.save(); return { n, skip };
  },
  pollSoon(ms) { clearTimeout(this._pt); this._pt = setTimeout(() => this.poll(), ms); },
  async poll(manual) {
    await this.load(); const B = this.D.batch; if (!B) return; await AI.init(); if (!AI.hasKey() || !navigator.onLine) return this.pollSoon(120000);
    try {
      const s = await AI.batchGet(B.id); B.st = s.processing_status; B.cnt = s.request_counts;
      if (s.processing_status !== 'ended') { if (manual) toast(`Ainda gerando: ${(s.request_counts && s.request_counts.succeeded) || 0} de ${B.n} prontos`, 2500); this.refresh(); return this.pollSoon(120000); }
      let made = 0, usd = 0, bad = 0;
      for (const r of await AI.batchResults(B.id)) { const req = B.map[r.custom_id]; if (!req) continue;
        if (r.result.type !== 'succeeded') { bad++; continue; } const m = r.result.message; usd += await AI.charge(m.usage, 'cards-lote', true);
        try { const t = m.content.filter((x) => x.type === 'text').map((x) => x.text).join(''); made += this.apply(req, JSON.parse(t)); } catch (_) { bad++; } }
      this.D.batch = null; await this.save(); this.refresh();
      toast(`Flashcards prontos: ${made} cartões novos · custou ${AI.usd(usd)}` + (bad ? ` · ${bad} pedidos falharam (dá para gerar de novo)` : ''), 6000);
    } catch (e) { console.warn('poll', e); if (manual) toast(AI.why(e), 4000); if (e.status === 404) { this.D.batch = null; await this.save(); this.refresh(); } else this.pollSoon(180000); }
  },
  async boot() { await this.load(); if (this.D.batch) this.pollSoon(8000); },

  /* ---------- tela ---------- */
  toSettings() { AIHub.settings(); }, /* v2.3: ajustes na aba IA (⚙️) */
  refresh() { if (this._render && this._page && this._page.isConnected) this._render(); try { if (typeof AIHub !== 'undefined') AIHub.refresh(); } catch (_) {} try { if (typeof HomeTop !== 'undefined' && HomeTop.refreshPlan) HomeTop.refreshPlan(); } catch (_) {} },
  async open() {
    await this.load(); await AI.init(); if (this._page && this._page.isConnected) this._page.remove();
    const body = el('div', { class: 'fc-body' }), close = () => { page.remove(); this._page = null; this.refresh(); };
    const back = el('button', { class: 'cbtn round', title: 'Voltar', onclick: close }); back.innerHTML = icon('arrowLeft');
    const page = el('div', { class: 'settings-page fc-page' }, el('header', { class: 'sp-head' }, back, el('h1', {}, 'Flashcards'), typeof StudyTimer !== 'undefined' ? StudyTimer.widget() : null, el('button', { class: 'btn ghost fc-imp', title: 'Como fazer sem créditos', onclick: () => this.help() }, '❓'), el('button', { class: 'btn fc-imp', onclick: () => this.importPanel() }, '📋 Colar cartões'), el('button', { class: 'btn primary fc-gen', onclick: () => this.genPanel() }, '✨ Gerar cartões')), body);
    this.tab = this.tab || 'hoje';
    const render = () => { body.innerHTML = ''; try { body.append(this.tab === 'todos' ? this.viewAll(render) : this.viewToday(render, close)); } catch (e) { console.error(e); body.append(el('p', { class: 'muted' }, 'Erro: ' + e.message)); } };
    this._render = render; this._page = page; render(); document.body.append(page);
  },
  tabs(render) { return el('div', { class: 'xp-tabs fc-tabs' }, ...[['hoje', 'Para estudar'], ['todos', 'Todos os cartões']].map(([k, n]) => el('button', { class: 'xp-tab' + (this.tab === k ? ' on' : ''), onclick: () => { this.tab = k; render(); } }, n))); },
  viewToday(render, close) {
    const D = this.D, t = this.todo(), out = el('div', { class: 'fc-today' }, this.tabs(render));
    if (!D.list.length) out.append(el('div', { class: 'fc-empty' }, el('b', {}, 'Nenhum cartão ainda'), el('p', {}, 'Toque em "Gerar cartões" e escolha as questões que você errou e/ou as notas de uma matéria. Com a chave da API, o app mostra o custo antes de enviar; sem ela (ou sem créditos), o material vai pelo chat do Claude e você cola a resposta em "Colar cartões".')));
    if (D.batch) out.append(el('div', { class: 'fc-batch' }, el('span', {}, `⏳ Gerando em lote desde ${new Date(D.batch.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · ${D.batch.cnt ? (D.batch.cnt.succeeded || 0) + ' de ' + D.batch.n + ' prontos' : D.batch.n + ' pedidos'}`), el('button', { class: 'btn', onclick: () => this.poll(true) }, 'Conferir agora')));
    if (D.list.length) {
      const n = t.rev.length + t.nw.length;
      out.append(el('div', { class: 'fc-hero' }, el('div', {}, el('b', {}, n ? `${n} ${n === 1 ? 'cartão' : 'cartões'} para hoje` : 'Tudo em dia ✓'), el('small', {}, `${t.rev.length} revisões · ${t.nw.length} novos (até ${this.newLimit()} novos por dia)`)),
        el('div', { class: 'fc-hbtns' }, el('button', { class: 'btn' + (n ? '' : ' primary'), title: 'Todos os cartões, quando quiser, sem o limite do dia', onclick: () => this.study(null, { free: 1 }) }, '🃏 Estudo livre'), n ? el('button', { class: 'btn primary', onclick: () => this.study(null) }, 'Estudar') : null)));
      const by = new Map(); for (const c of D.list) { if (c.sus) continue; const s = this.subj(c), o = by.get(s.key) || { s, tot: 0 }; o.tot++; by.set(s.key, o); }
      const rows = [...by.values()].map((o) => { const x = this.todo(o.s.key), k = x.rev.length + x.nw.length; return el('button', { class: 'fc-srow', onclick: () => this.study(o.s.key, k ? {} : { free: 1 }) }, el('i', { class: 'sr-dot', style: { background: o.s.color } }), el('span', {}, o.s.name), el('small', {}, `${o.tot} ${o.tot === 1 ? 'cartão' : 'cartões'}`), el('b', {}, k ? k + ' hoje ▶' : '✓ livre ▶')); }); /* v2.5.1: em dia → estudo livre da matéria */
      out.append(el('div', { class: 'fc-subjs' }, el('h3', {}, 'Por matéria'), ...rows));
    }
    const bal = AI.balance();
    out.append(el('p', { class: 'muted fc-bal' }, `${AI.MODEL_NAME} · gasto até agora ${AI.usd(AI.spentAll())}` + (bal != null ? ` · saldo estimado ${AI.usd(bal)}` : ''), ' · ', el('a', { href: '#', onclick: (e) => { e.preventDefault(); Cards.toSettings(); } }, 'ajustes')));
    return out;
  },
  /* v2.3.9: cartão que parece depender do texto da prova ("no texto", "o trecho", "linha 5"…) — para achar e suspender os antigos */
  CTX_RE: /\b(n[oa]|d[oa]|a[o]?|pel[oa]|nest[ea]|dest[ea]|ness[ea]|dess[ea]|segundo o|conforme o|de acordo com o)\s+(texto|trecho|excerto|fragmento|par[aá]grafo|per[ií]odo|primeiro per[ií]odo|verso|estrofe|poema|charge|tirinha|quadrinho|enunciado)\b|\blinhas?\s*\d|\bl\.\s*\d|\b\d+[ºo°]?\s*(par[aá]grafo|per[ií]odo)|\bo autor\b|\ba autora\b|\bno contexto\b|\b(refere-se|retoma|faz refer[eê]ncia)\b/i,
  ctxDep(c) { return this.CTX_RE.test(c.f || ''); },
  viewAll(render) {
    const D = this.D, out = el('div', { class: 'fc-all' }, this.tabs(render)), fn0 = this._fold != null && (D.list.map((c) => this.subj(c)).find((x) => x.key === this._fold) || {}).name, q = el('input', { class: 'rp-in fc-q', type: 'search', placeholder: fn0 ? 'Buscar em ' + fn0 + '…' : 'Buscar nos cartões…', value: this._q || '' }), list = el('div', { class: 'fc-list' });
    const paint = () => { this._q = q.value; const s = q.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); list.innerHTML = '';
      const cx = D.list.filter((c) => this.ctxDep(c)), cxOn = cx.filter((c) => !c.sus);
      if (this._ctx) list.append(el('div', { class: 'fc-ctx' }, el('span', {}, `${cx.length} ${cx.length === 1 ? 'cartão parece' : 'cartões parecem'} depender do texto da prova (${cxOn.length} ativos). Toque num cartão para editar ou suspender.`),
        cxOn.length ? el('button', { class: 'btn', onclick: async () => { if (!(await confirmBox('Suspender estes cartões', `${cxOn.length} cartões param de aparecer no estudo. Dá para reativar um por um tocando nele (desmarcar "Suspender").`, 'Suspender'))) return; for (const c of cxOn) c.sus = true; await this.save(); this.refresh(); paint(); } }, `Suspender ${cxOn.length}`) : null,
        el('button', { class: 'btn ghost', onclick: () => { this._ctx = false; paint(); } }, 'Mostrar todos')));
      else if (cxOn.length) list.append(el('button', { class: 'fc-ctx fc-ctxb', onclick: () => { this._ctx = true; paint(); } }, `🔎 ${cxOn.length} ${cxOn.length === 1 ? 'cartão parece' : 'cartões parecem'} depender do texto da prova (ex.: "no texto", "o trecho") — ver`));
      const fk = this._ctx ? null : this._fold; /* v2.5: pastas por matéria (busca sem pasta aberta = em todas) */
      if (fk == null && !s && !this._ctx) { const by = new Map(); for (const c of D.list) { const sb = this.subj(c), o = by.get(sb.key) || { sb, n: 0, nw: 0, sus: 0 }; o.n++; if (c.sus) o.sus++; else if (c.r + c.l === 0) o.nw++; by.set(sb.key, o); }
        const F = [...by.values()].sort((x, y) => (x.sb.key === '~') - (y.sb.key === '~') || x.sb.name.localeCompare(y.sb.name, 'pt-BR'));
        for (const o of F) list.append(el('button', { class: 'fc-srow fc-fold', onclick: () => { this._fold = o.sb.key; q.placeholder = 'Buscar em ' + o.sb.name + '…'; paint(); } }, el('i', { class: 'sr-dot', style: { background: o.sb.color } }), el('span', {}, '📁 ' + o.sb.name), el('small', {}, `${o.n} ${o.n === 1 ? 'cartão' : 'cartões'}` + (o.nw ? ` · ${o.nw} ${o.nw === 1 ? 'novo' : 'novos'}` : '') + (o.sus ? ` · ${o.sus} ${o.sus === 1 ? 'suspenso' : 'suspensos'}` : '')), el('b', {}, '›')));
        if (F.length) list.prepend(el('button', { class: 'btn primary fc-freeall', onclick: () => this.study(null, { free: 1 }) }, '🃏 Estudar todos os cartões'));
        if (!F.length) list.append(el('p', { class: 'muted' }, 'Nenhum cartão.')); return; }
      if (fk != null) { const sb0 = D.list.map((c) => this.subj(c)).find((x) => x.key === fk) || { name: 'Sem matéria', color: 'var(--muted)' };
        list.append(el('div', { class: 'fc-fhead' }, el('button', { class: 'btn ghost', onclick: () => { this._fold = null; q.placeholder = 'Buscar nos cartões…'; paint(); } }, '‹ Matérias'), el('i', { class: 'sr-dot', style: { background: sb0.color } }), el('b', {}, sb0.name), el('button', { class: 'btn primary fc-free', onclick: () => this.study(fk, { free: 1 }) }, '🃏 Estudar esta matéria'))); }
      const L = D.list.filter((c) => (fk == null || this.subj(c).key === fk) && (!this._ctx || this.ctxDep(c)) && (!s || (c.f + ' ' + c.b).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(s))).sort((a, b) => b.t - a.t);
      for (const c of L.slice(0, 300)) { const sb = this.subj(c); list.append(el('button', { class: 'fc-row' + (c.sus ? ' sus' : ''), onclick: () => this.edit(c, paint) }, el('i', { class: 'sr-dot', style: { background: sb.color } }), el('span', { class: 'fc-rf' }, c.f), el('span', { class: 'fc-rb' }, c.b), el('small', {}, c.sus ? 'suspenso' : c.r + c.l === 0 ? 'novo' : 'volta ' + new Date(c.due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })))); }
      if (L.length > 300) list.append(el('p', { class: 'muted' }, `Mostrando 300 de ${L.length}. Use a busca.`)); if (!L.length) list.append(el('p', { class: 'muted' }, 'Nenhum cartão.')); };
    q.oninput = debounce(paint, 200); paint(); out.append(q, list);
    { const ft = el('div', { class: 'fc-reset' }, el('button', { class: 'btn ghost danger', onclick: () => this.resetAll() }, '♻️ Recomeçar do zero')); DB.get('meta', 'cardsBak').then((B) => { if (B && B.d) ft.append(el('button', { class: 'btn ghost', onclick: () => this.restoreBak() }, `Restaurar cópia de ${new Date(B.at).toLocaleDateString('pt-BR')} (${B.d.list.length})`)); }).catch(() => {}); out.append(ft); } /* v2.6.5 */
    return out;
  },
  /* v2.6.5: recomeçar do zero (pedido: muitos cartões sem sentido ou que pediam escrita) — apaga a lista e o que já foi enviado (as
     notas voltam a ser enviadas inteiras); guarda uma cópia em meta 'cardsBak' para restaurar. */
  async resetAll() {
    await this.load(); const n = this.D.list.length; if (!n) return toast('Não há cartões', 1500);
    if (!(await confirmBox('Recomeçar do zero', `Os ${n} cartões saem da lista e o progresso deles some. As notas e questões voltam a poder virar cartão (envio completo). O app guarda uma cópia: dá para restaurar depois em Todos os cartões.`, 'Apagar e recomeçar', true))) return;
    await DB.put('meta', { at: Date.now(), d: clone(this.D) }, 'cardsBak');
    Object.assign(this.D, { list: [], src: {}, tx: {}, sent: {}, day: null }); await this.save(); this.refresh(); toast('Cartões apagados. Agora: ✨ Gerar cartões', 3000);
  },
  async restoreBak() {
    const B = await DB.get('meta', 'cardsBak'); if (!B || !B.d) return toast('Não há cópia', 1500);
    if (!(await confirmBox('Restaurar cartões antigos', `Volta a lista de ${new Date(B.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} (${B.d.list.length} cartões) no lugar da atual (${this.D.list.length}).`, 'Restaurar'))) return;
    this.D = B.d; await this.save(); this.refresh(); toast('Cartões antigos restaurados', 2000);
  },
  async goSrc(c) {
    const s = c.src || {}; if (this._study) this._study.hold(); /* v2.5.2: a página dos flashcards fica guardada (App._held) */ /* v2.3.12: guarda a sessão; volta ao fechar */
    if (s.k === 'q' && typeof Tec !== 'undefined') return Tec.openQ(s.n, s.q);
    if (s.k === 'n' && Store.heads[s.n]) { await App.openNote(s.n); const i = Editor.note ? Editor.note.pages.findIndex((p) => p.id === s.p) : -1; if (i < 0) return;
      const r = this.locate(Editor.note.pages[i], c); if (r) Editor.flashRects(i, [r], true, 'keep'); else Editor.goToPage(i); return; } /* v2.18.6: vai ao trecho do cartão (antes só ao topo da página) */
    toast('A origem deste cartão não existe mais', 2500);
  },
  /* v2.18.6: onde o conteúdo do cartão está na página — linhas lidas da escrita (page.ocr.lines, com posição) e caixas de texto;
     cada palavra do cartão (4+ letras, comparada pelos 5 primeiros caracteres, sem acento) vale mais se aparece em poucas linhas
     (rara na página) e o verso conta 1,5×; pega a melhor linha e junta as vizinhas que também combinam. null = não achou. */
  locate(page, c) {
    const nrm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), toks = (x) => (nrm(x).match(/[a-z0-9]{4,}/g) || []).map((w) => w.slice(0, 5));
    const L = []; for (const l of (page.ocr && page.ocr.lines) || []) if (l && l.t && l.w > 0) L.push({ t: l.t + (l.a ? ' ' + l.a.join(' ') : ''), x: l.x, y: l.y, w: l.w, h: l.h });
    for (const e of page.elements || []) if (e.type === 'text' && e.text && e.text.trim()) { const b = elBBox(e); if (b) L.push({ t: e.text, x: b.x, y: b.y, w: b.w, h: b.h }); }
    if (!L.length) return null; for (const l of L) l.k = new Set(toks(l.t));
    const want = new Map(); for (const w of toks(c.f)) want.set(w, Math.max(want.get(w) || 0, 1)); for (const w of toks(c.b)) want.set(w, Math.max(want.get(w) || 0, 1.5));
    const df = (w) => L.reduce((n, l) => n + (l.k.has(w) ? 1 : 0), 0); const wt = new Map(); for (const [w, v] of want) { const d = df(w); if (d) wt.set(w, v / d); }
    if (!wt.size) return null; for (const l of L) { l.s = 0; for (const [w, v] of wt) if (l.k.has(w)) l.s += v; }
    const best = L.reduce((a, b) => (b.s > a.s ? b : a)); if (best.s < 0.9) return null;
    L.sort((a, b) => a.y - b.y); let i0 = L.indexOf(best), i1 = i0;
    const near = (a, b) => Math.abs(b.y - (a.y + a.h)) < Math.max(a.h, b.h) * 1.6 || Math.abs(a.y - (b.y + b.h)) < Math.max(a.h, b.h) * 1.6;
    while (i0 > 0 && L[i0 - 1].s >= best.s * 0.35 && near(L[i0 - 1], L[i0])) i0--; while (i1 < L.length - 1 && L[i1 + 1].s >= best.s * 0.35 && near(L[i1], L[i1 + 1])) i1++;
    const G = L.slice(i0, i1 + 1), x = Math.min(...G.map((l) => l.x)), y = Math.min(...G.map((l) => l.y)), x2 = Math.max(...G.map((l) => l.x + l.w)), y2 = Math.max(...G.map((l) => l.y + l.h));
    return { x: x - 6, y: y - 6, w: x2 - x + 12, h: y2 - y + 12 };
  },
  edit(c, done) {
    const fIn = el('textarea', { class: 'rp-in fc-ta', rows: 3 }, c.f), bIn = el('textarea', { class: 'rp-in fc-ta', rows: 4 }, c.b);
    const sus = UI.check('Suspender (não aparece no estudo)', !!c.sus, (v) => { c.sus = v ? 1 : 0; });
    openModal({ title: 'Cartão', body: el('div', { class: 'fc-edit' }, el('label', {}, 'Frente', fIn), el('label', {}, 'Verso', bIn), sus, el('button', { class: 'btn ghost', onclick: () => { closeModalTop(); this.goSrc(c); } }, c.src && c.src.k === 'q' ? 'Ver a questão' : 'Ver na nota')),
      buttons: [{ label: 'Excluir', cls: 'danger', action: async () => { if (!(await confirmBox('Excluir cartão', 'Ele sai da lista (a origem continua marcada como usada).', 'Excluir', true))) return false; this.D.list = this.D.list.filter((x) => x !== c); await this.save(); done && done(); } },
        { label: 'Cancelar' }, { label: 'Salvar', cls: 'primary', action: async () => { const f = fIn.value.trim(), b = bIn.value.trim(); if (!f || !b) { toast('Frente e verso não podem ficar vazios'); return false; } if (f !== c.f || b !== c.b) c.ed = 1; c.f = f; c.b = b; c.u = Date.now(); await this.save(); done && done(); } }] });
  },
  /* v2.0.3: sessão de estudo em cartões EMPILHADOS (pedido: "arrastar para passar", referência de app de celular).
     Tocar vira o cartão. Arrastar: → lembrei (Bom), ← errei, ↑ fácil, ↓ difícil. Botões: ↶ desfaz, ✗, virar, ✓, ⤼ pular.
     opt.rev = aberto pelo tempo de REVISÃO: liga o cronômetro em revisão e, sem nada vencido, revisa os próximos cartões. */
  study(sb, opt = {}) {
    if (opt.rev && sb == null && !opt.picked) return this.pickSubj(opt); /* v2.3.10: revisão geral começa escolhendo a matéria */
    const t = this.todo(sb); let q = [...t.rev, ...t.nw];
    if (opt.free) { const have = new Set(t.rev.map((c) => c.id)), ok1 = (c) => !c.sus && !this.skd(c) && this.inSb(c, sb) && !have.has(c.id); /* v2.5.1: estudo livre — vencidos, depois TODOS os novos (sem o limite do dia), depois o resto pelo vencimento */
      q = [...t.rev, ...this.D.list.filter((c) => ok1(c) && c.r + c.l === 0).sort((a, b) => a.t - b.t), ...this.ahead((c) => ok1(c) && c.r + c.l > 0, 1e9)]; }
    /* v2.13.0: no tempo de revisão, sem nada vencido NÃO puxa mais os próximos (repetia sempre os mesmos cartões) */
    if (!q.length && opt.rev && !opt.free && this.D) { const n0 = this.todo(sb, true); if (n0.rev.length + n0.nw.length || this.D.list.length) { q = this.ahead((c) => this.inSb(c, sb), 10); if (q.length) toast('Cota de flashcards de hoje já feita: 10 a mais', 2200); } } /* v2.28.0 */
    this.shuf(q); /* v2.6.4: novos, vencidos e antigos intercalados (antes: vencidos primeiro, depois os novos) */
    if (!q.length) return toast(opt.rev || opt.free ? 'Nenhum flashcard aqui ainda' : 'Nada para hoje aqui ✓', 2200);
    /* v2.3.7: revisão geral (rev sem matéria) vai matéria por matéria: começa pela 1ª com cartões para hoje e, ao acabar, segue
       sozinha para a próxima (as do dia primeiro; depois as outras, com os próximos cartões delas) até acabarem as matérias. */
    const chain = !!opt.rev && sb == null && !opt.mix, pend /* v2.6.4: opt.mix = revisão geral com as matérias misturadas (sem ir uma por uma) */ = new Map(), order = []; let done = new Set();
    if (chain) { for (const c of q) { const k = c.sb || '~'; if (!pend.has(k)) { pend.set(k, []); order.push(k); } pend.get(k).push(c); }
      const cnt = new Map(); for (const c of this.D.list) if (!c.sus) { const k = c.sb || '~'; cnt.set(k, (cnt.get(k) || 0) + 1); }
      for (const k of [...cnt.keys()].sort((a, b) => (a === '~') - (b === '~') || cnt.get(b) - cnt.get(a))) if (!order.includes(k)) order.push(k);
      if (opt.first && opt.first !== '*') { const k0 = order.indexOf(opt.first); if (k0 > 0) order.splice(k0, 1); if (k0) order.unshift(opt.first); } }
    let curK = chain ? null : sb; /* matéria em estudo (revisão) */
    /* v2.3.11: na revisão, ao acabar o lote, continua na MESMA matéria com os próximos 20 cartões dela (antes parava em 20 ou pulava
       de matéria); só passa para a próxima quando a matéria não tem mais cartão (ou pelo botão "Próxima matéria ⏭"). */
    const moreSame = (nMax) => { if (!opt.rev || (curK == null && !opt.mix)) return false; const inS = new Set([...q.map((c) => c.id), ...wait.map((x) => x.c.id)]), now = Date.now();
      const L = this.ahead((c) => !inS.has(c.id) && (chain ? (c.sb || '~') === curK : opt.mix ? true : this.inSb(c, curK)) && !(c.l > 0 && c.due > now), nMax || 20);
      if (!L.length) return false; q.push(...this.shuf(L)); toast(`Mais ${L.length} ${L.length === 1 ? 'cartão' : 'cartões'} desta matéria`, 1600); return true; };
    const nextSubj = (quiet) => { const inS = new Set([...q.map((c) => c.id)]); for (const k of order) { if (done.has(k)) continue; done.add(k);
        let L = (pend.get(k) || []).filter((c) => !inS.has(c.id)); if (!L.length) { const t2 = this.todo(k); L = [...t2.rev, ...t2.nw].filter((c) => !inS.has(c.id)); }
        if (!L.length) L = this.ahead((c) => (c.sb || '~') === k && !inS.has(c.id) && !(c.l > 0 && c.due > Date.now()));
        { const now = Date.now(); L = L.filter((c) => { if (c.l > 0 && c.due > now && c.u && c.due - c.u <= 4 * 3600e3) { if (!wait.some((x) => x.c === c)) wait.push({ c, at: c.due }); return false; } return true; }); } /* errados há pouco esperam o tempo */
        if (L.length) { q.push(...this.shuf(L)); curK = k; if (quiet) return true; toast('Próxima matéria: ' + this.subj(L[0]).name + ` (${L.length} ${L.length === 1 ? 'cartão' : 'cartões'})`, 2200); return true; } } return false; };
    if (opt.rev && typeof StudyTimer !== 'undefined') { try { const T = StudyTimer; if (sb && !Array.isArray(sb) && sb !== '~') T.setSubj(sb); T.setQ('v'); if (!T.st.running) T.start(); } catch (_) {} }
    let i = 0, flip = false, ok = 0, wait = [], wt = 0; const tot = q.length, hist = [], seen = new Set(); /* wait = [{c, at}]: cartões de "Não lembrei" esperando o tempo */
    if (chain) { q = []; if (!nextSubj(true) && !wait.length) return toast('Nenhum flashcard ainda', 2000); } else { const now = Date.now(); q = q.filter((c) => { if (c.l > 0 && c.due > now && c.u && c.due - c.u <= 4 * 3600e3) { wait.push({ c, at: c.due }); return false; } return true; }); } /* errados há pouco (sessão anterior) esperam o resto do tempo */
    const stack = el('div', { class: 'fc-stack' }), top = el('div', { class: 'fc-top' }), bar = el('i', {});
    const close = () => { clearTimeout(wt); held = 0; try { mo.disconnect(); } catch (_) {} if (this._study && this._study.close === close) this._study = null; document.removeEventListener('keydown', key); wrap.remove(); this.refresh(); };
    const pull = (all) => { const now = Date.now(); wait.sort((a, b) => a.at - b.at); const back = []; while (wait.length && (all || wait[0].at <= now)) { back.push(wait.shift().c); if (all === 1) break; } if (back.length) q.splice(i, 0, ...back); };
    const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? Math.ceil(s / 60) + ' min' : s + ' s'; };
    const backB = el('button', { class: 'cbtn round', title: 'Sair', onclick: close }); backB.innerHTML = icon('arrowLeft');
    const B = (cls, lab, tip, fn) => el('button', { class: 'fc-cb ' + cls, title: tip, onclick: fn }, lab);
    const ctr = el('div', { class: 'fc-ctrl' }, B('sm', '↶', 'Voltar ao anterior (arraste para baixo)', () => undo()), B('no', '✗', 'Não lembrei (arraste para a esquerda)', () => out(0)), B('sm fl', '⟲', 'Virar', () => turn()), B('yes', '✓', 'Lembrei (arraste para a direita)', () => out(2)), B('sm', '⤼', 'Pular: ainda não vi essa matéria (volta em ' + this.SKIP_D + ' dias; arraste para cima)', () => skip()), B('sm del', '🗑', 'Apagar este cartão (↶ desfaz)', () => del()));
    const hint = el('div', { class: 'fc-hint' }, 'Toque para virar · ← não lembrei · lembrei → · ↑ pular (' + this.SKIP_D + ' dias) · ↓ anterior · 🗑 apagar');
    const wrap = el('div', { class: 'settings-page fc-study' }, el('header', { class: 'sp-head' }, backB, top, typeof StudyTimer !== 'undefined' ? StudyTimer.widget() : null), el('div', { class: 'fc-pbar' }, bar), el('div', { class: 'fc-stage' }, stack), ctr, hint);
    const face = (c, back) => { const sbj = this.subj(c); return el('div', { class: 'fc-face' + (back ? ' back' : '') }, el('div', { class: 'fc-fh' }, el('span', {}, back ? 'Resposta' : 'Pergunta'), el('span', { class: 'fc-fs' }, el('i', { class: 'sr-dot', style: { background: sbj.color } }), sbj.name)),
      el('div', { class: (back ? 'fc-b' : 'fc-f') + ((back ? c.b : c.f).length > 260 ? ' xlong' : (back ? c.b : c.f).length > 130 ? ' long' : '') }, back ? c.b : c.f), back ? null : el('div', { class: 'fc-tap' }, 'toque para virar'),
      el('div', { class: 'fc-tools' }, el('button', { class: 'fc-tb', onclick: (e) => { e.stopPropagation(); this.goSrc(c); } }, c.src && c.src.k === 'q' ? '📄 questão' : '📄 nota'), el('button', { class: 'fc-tb', onclick: (e) => { e.stopPropagation(); this.edit(c, paint); } }, '✏️ editar'))); };
    let card = null, inner = null, stamp = null;
    const paint = () => {
      clearTimeout(wt); pull(); stack.innerHTML = ''; const all = q.length + wait.length; bar.style.width = (Math.min(i, all) / Math.max(1, all)) * 100 + '%';
      const c = q[i]; top.innerHTML = '';
      const capped = () => !!opt.rev && !opt.free && this.quotaLeft(chain ? null : sb) <= 0; /* v2.28.0: cota feita → não puxa mais sozinho */
      if (!c && !capped() && (moreSame() || (chain && nextSubj()))) return paint(); /* a matéria acabou (os errados esperam o tempo e voltam no meio da próxima) */
      if (!c && wait.length) { /* só sobraram os que esperam o tempo: mostra quanto falta e volta sozinho */
        ctr.style.visibility = hint.style.visibility = 'hidden'; const left = wait[0].at - Date.now(), tx = el('p', {}, '');
        const upd = () => { const ms = Math.max(0, wait[0] ? wait[0].at - Date.now() : 0); tx.textContent = `${wait.length} ${wait.length === 1 ? 'cartão volta' : 'cartões voltam'} em ${mmss(ms)} (os que você não lembrou).`; if (ms <= 0) return paint(); wt = setTimeout(upd, ms > 60000 ? 15000 : 1000); };
        stack.append(el('div', { class: 'fc-done' }, el('b', {}, 'Pausa curta ⏳'), tx, el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' } }, hist.length ? el('button', { class: 'btn', onclick: () => undo() }, '↶ Desfazer o último') : null, el('button', { class: 'btn', onclick: close }, 'Sair (voltam mais tarde)'), el('button', { class: 'btn primary', onclick: () => { pull(1); paint(); } }, 'Revisar agora'))));
        upd(); return; }
      if (!c) { ctr.style.visibility = hint.style.visibility = 'hidden'; stack.append(el('div', { class: 'fc-done' }, el('b', {}, opt.free ? 'Acabaram os cartões 🎉' : capped() ? 'Cota de hoje feita 🎉' : 'Fim por hoje 🎉'), el('p', {}, `${ok} de ${tot} lembrados de primeira.`), el('div', { style: { display: 'flex', gap: '8px', justifyContent: 'center' } }, hist.length ? el('button', { class: 'btn', onclick: () => undo() }, '↶ Desfazer o último') : null, el('button', { class: 'btn' + (opt.after ? '' : ' primary'), onclick: close }, 'Fechar'), capped() ? el('button', { class: 'btn', onclick: () => { const n0 = q.length; if (!moreSame(10) && chain) nextSubj(true); if (q.length > n0) paint(); else toast('Não há mais cartões agora', 1800); } }, 'Mais 10') : null, opt.after ? el('button', { class: 'btn primary', onclick: () => { close(); opt.after(); } }, opt.afterLabel || 'Continuar') : null))); return; }
      ctr.style.visibility = hint.style.visibility = '';
      top.append(...[el('span', { class: 'fc-prog' }, `${i + 1} / ${q.length + wait.length}`), c.r + c.l === 0 ? el('em', { class: 'fc-new' }, 'novo') : null, opt.rev ? el('span', { class: 'fc-revt' }, '🔄 revisão') : opt.free ? el('span', { class: 'fc-revt' }, '🃏 estudo livre') : null, chain ? el('button', { class: 'btn ghost fc-nsub', title: 'Deixar o resto desta matéria para depois e ir para a próxima', onclick: skipSubj }, 'Próxima matéria ⏭') : null].filter(Boolean));
      for (let k = Math.min(q.length - 1, i + 2); k > i; k--) { const sbj = this.subj(q[k]), b = el('div', { class: 'fc-sc behind' }); b.style.setProperty('--d', k - i); b.style.setProperty('--sc', sbj.color); stack.append(b); }
      const sbj = this.subj(c); flip = false;
      inner = el('div', { class: 'fc-inner' }, face(c, false), face(c, true)); stamp = el('div', { class: 'fc-stamp' });
      card = el('div', { class: 'fc-sc cur' }, inner, stamp); card.style.setProperty('--sc', sbj.color); stack.append(card); drag(card);
    };
    const turn = () => { if (!card) return; flip = !flip; inner.classList.toggle('flip', flip); };
    let flyTok = 0; /* v2.28.4: o ↶ cancela a saída que ainda está animando (antes ela avançava depois do voltar: o cartão não voltava e o voltar seguinte pulava um) */
    const fly = (dx, dy, done0) => { const tk = ++flyTok, done = () => { if (tk === flyTok) done0(); }; if (!card) return done(); const c = card; card = null; const m = (c.style.transform.match(/rotate\((-?[\d.]+)deg\)/) || [])[1] || dx / 25; c.style.transition = 'transform .3s cubic-bezier(.4,0,1,1), opacity .3s'; c.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${m * 1.6}deg)`; c.style.opacity = '0'; setTimeout(done, 230); };
    let lastAt = 0; /* v2.28.0: ritmo (s por cartão) — média móvel dos intervalos entre respostas (6–90 s; pausas maiores não contam) */
    const out = (g) => { const c = q[i]; if (!c || !card) return; const W = window.innerWidth; { const nowA = Date.now(), gap = (nowA - lastAt) / 1000; if (lastAt && gap >= 2 && gap <= 120) { const S = Store.settings; S.fcPace = Math.round((this.pace() * 0.85 + clamp(gap, 6, 90) * 0.15) * 10) / 10; Store.saveSettings(); } lastAt = nowA; }
      hist.push({ c, s: { iv: c.iv, ef: c.ef, fs: c.fs, fd: c.fd, due: c.due, r: c.r, l: c.l, u: c.u }, day: this.D.day ? { ...this.D.day } : null, q: q.slice(), w: wait.map((x) => ({ ...x })), i, ok });
      if (g > 0 && !seen.has(c.id)) ok++; seen.add(c.id);
      if (!(opt.free && g > 0 && c.r + c.l > 0 && c.due >= this.d0(Date.now()) + 864e5)) this.grade(c, g); else { c.u = Date.now(); this.save(); } /* v2.17: marca a última vez (não repete no próximo estudo livre) */ /* v2.5.1: no estudo livre, "Lembrei" num cartão que ainda não venceu não mexe na data (não infla o intervalo); "Não lembrei" conta */ if (g === 0) { q.splice(i, 1); i--; wait.push({ c, at: c.due }); } /* v2.3.6: volta pelo tempo (fora da fila até c.due) */
      const v = [[-W, 40], [0, W], [W, 40], [0, -W]][g]; fly(v[0], v[1], () => { i++; paint(); }); };
    /* v2.3.8: pular (↑) também deixa o cartão de fora pelo tempo do "Não lembrei" (sem nota; volta depois, como os errados) */
    /* v2.13.0: pular = "ainda não vi essa matéria" → fora por SKIP_D dias (antes voltava em 10 min) */
    const skip = () => { const c = q[i]; if (!c || !card) return; hist.push({ c, s: { sk: c.sk, due: c.due }, day: this.D.day ? { ...this.D.day } : null, q: q.slice(), w: wait.map((x) => ({ ...x })), d: new Set(done), i, ok });
      c.sk = this.d0(Date.now()) + this.SKIP_D * 864e5; if (c.r + c.l > 0 && c.due < c.sk) c.due = c.sk; this.save(); fly(0, -window.innerHeight, () => { q.splice(i, 1); paint(); }); };
    /* v2.13.0: apagar o cartão (🗑) com efeito de desintegrar; ↶ desfaz */
    const del = () => { const c = q[i]; if (!c || !card) return; const at = this.D.list.indexOf(c); hist.push({ del: c, at, q: q.slice(), w: wait.map((x) => ({ ...x })), d: new Set(done), i, ok });
      const cd = card, tk = ++flyTok; card = null; this.dust(cd, () => { if (tk !== flyTok) return; q.splice(i, 1); this.D.list = this.D.list.filter((x) => x !== c); this.save(); paint(); }); };
    /* v2.3.8: revisão geral — passar para a próxima matéria quando quiser (os cartões que faltavam desta ficam para depois) */
    const skipSubj = () => { const c = q[i]; if (!c) return; const k = c.sb || '~'; const h = { c: null, q: q.slice(), w: wait.map((x) => ({ ...x })), d: new Set(done), i, ok };
      const q2 = q.slice(0, i).concat(q.slice(i).filter((x) => (x.sb || '~') !== k)), w2 = wait.filter((x) => (x.c.sb || '~') !== k), q0 = q, w0 = wait; q = q2; wait = w2;
      if (q.length <= i && !nextSubj()) { q = q0; wait = w0; return toast('É a última matéria', 1500); } hist.push(h); paint(); };
    const undo = () => { const h = hist.pop(); if (!h) return toast('Nada para desfazer', 1200); flyTok++; if (h.del) { if (!this.D.list.includes(h.del)) this.D.list.splice(Math.max(0, Math.min(h.at, this.D.list.length)), 0, h.del); this.save(); } if (h.c) { Object.assign(h.c, h.s); if (h.c.sk == null) delete h.c.sk; this.D.day = h.day; this.save(); } q = h.q; if (h.w) wait = h.w; if (h.d) done = h.d; i = h.i; ok = h.ok; paint(); };
    /* v2.0.4: o cartão segue o dedo 1:1 (pedido: "segurar e levar pro lado e ele acompanha"). Antes o texto do cartão tinha rolagem
       própria e o navegador tomava o gesto (pointercancel → o cartão voltava). Agora touch-action:none no cartão inteiro, posição
       aplicada a cada quadro (rAF), giro conforme o ponto pego, o cartão de trás cresce enquanto arrasta, e soltar rápido arremessa. */
    const drag = (el0) => { let p = null, raf = 0;
      const nx = () => { const L = stack.querySelectorAll('.fc-sc.behind'); return L[L.length - 1]; }; /* o mais perto (anexado por último) */
      const apply = () => { raf = 0; if (!p) return; const { dx, dy } = p, rot = (dx / 18) * p.sgn;
        el0.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg)`;
        const ax = Math.abs(dx), ay = Math.abs(dy), k = ay <= ax * 1.3 ? (dx > 0 ? 2 : 0) : (dy < 0 ? 3 : 1), a = Math.min(1, Math.max(ax, ay) / 110);
        stamp.className = 'fc-stamp s' + k; stamp.textContent = ['NÃO LEMBREI', hist.length ? 'VOLTAR' : '—', 'LEMBREI', 'PULAR'][k]; stamp.style.opacity = Math.max(ax, ay) > 14 ? a : 0;
        const b = nx(); if (b) b.style.setProperty('--grow', Math.min(1, Math.max(ax, ay) / 160)); };
      el0.addEventListener('pointerdown', (e) => { if (p || e.target.closest('.fc-tb')) return; e.preventDefault(); const r = el0.getBoundingClientRect();
        p = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now(), dx: 0, dy: 0, sgn: e.clientY < r.top + r.height / 2 ? 1 : -1, hist: [[e.clientX, e.clientY, performance.now()]] };
        try { el0.setPointerCapture(e.pointerId); } catch (_) {} el0.style.transition = 'none'; el0.classList.add('grab'); });
      el0.addEventListener('pointermove', (e) => { if (!p || e.pointerId !== p.id) return; e.preventDefault(); p.dx = e.clientX - p.x; p.dy = e.clientY - p.y;
        p.hist.push([e.clientX, e.clientY, performance.now()]); if (p.hist.length > 6) p.hist.shift(); if (!raf) raf = requestAnimationFrame(apply); });
      const end = (e) => { if (!p || e.pointerId !== p.id) return; const { dx, dy, t, hist } = p, ax = Math.abs(dx), ay = Math.abs(dy); p = null; el0.classList.remove('grab'); stamp.style.opacity = 0;
        const h0 = hist[0], h1 = hist[hist.length - 1], dt = Math.max(1, h1[2] - h0[2]), vx = (h1[0] - h0[0]) / dt, vy = (h1[1] - h0[1]) / dt; /* px por ms */
        const b = nx(); if (b) b.style.setProperty('--grow', 0);
        if (e.type !== 'pointercancel' && ax < 8 && ay < 8 && Date.now() - t < 400) { el0.style.transform = ''; return turn(); }
        if (ay <= ax * 1.3 && (ax > 110 || (Math.abs(vx) > 0.6 && ax > 30))) return out((ax > 110 ? dx : vx) > 0 ? 2 : 0);
        if (ay > ax * 1.3 && (ay > 110 || (Math.abs(vy) > 0.6 && ay > 30))) { el0.style.transition = 'transform .32s cubic-bezier(.2,1.3,.4,1)'; el0.style.transform = ''; return (ay > 110 ? dy : vy) < 0 ? skip() : undo(); } /* v2.0.4: ↑ pula, ↓ volta ao anterior */
        el0.style.transition = 'transform .32s cubic-bezier(.2,1.3,.4,1)'; el0.style.transform = ''; };
      el0.addEventListener('pointerup', end); el0.addEventListener('pointercancel', end); };
    const key = (e) => { if (!wrap.isConnected || $('.modal-back')) return; const k = e.key; if (k === ' ' || k === 'Enter') { e.preventDefault(); turn(); } else if (k === 'ArrowRight') out(2); else if (k === 'ArrowLeft') out(0); else if (k === 'ArrowUp') skip(); else if (k === 'ArrowDown') undo(); else if (k === 'Backspace') undo(); };
    document.addEventListener('keydown', key);
    /* v2.3.12: ir para a questão/nota do cartão ou abrir outra tela (O que revisar, Ontem e hoje, Orientação…) GUARDA os flashcards
       (sai do DOM, com a fila e a posição); ao voltar (fechar a nota ou a outra tela), eles reaparecem onde estavam. */
    const edNow = () => { const e = document.getElementById('editor'); return e && !e.classList.contains('hidden') && typeof Editor !== 'undefined' && Editor.note ? Editor.note.id : null; };
    const ed0 = edNow(), below = new Set($$('body > .settings-page')); let held = 0, force = false;
    const covered = () => $$('body > .settings-page').some((x) => x !== wrap && !below.has(x)) || (!!edNow() && (force || edNow() !== ed0));
    const check = () => { if (!held && wrap.isConnected && covered()) { held = 1; wrap.remove(); } else if (held && !covered()) { held = 0; force = false; document.body.append(wrap); paint(); } };
    const mo = new MutationObserver(() => setTimeout(check, 0)); mo.observe(document.body, { childList: true }); { const e = document.getElementById('editor'); if (e) mo.observe(e, { attributes: true, attributeFilter: ['class'] }); }
    if (this._study) this._study.close(); this._study = { close, hold: () => { force = true; } };
    paint(); document.body.append(wrap);
  },

  /* v2.3.10: tela de escolher a matéria antes dos flashcards da revisão geral (pedido: "uma tela antes de selecionar a matéria").
     Escolhida a matéria, ela vem primeiro e depois segue para as outras (botão "Próxima matéria ⏭" continua). */
  pickSubj(opt) {
    const D = this.D, by = new Map(); if (!D) return;
    for (const c of D.list) { if (c.sus) continue; const k = c.sb || '~'; if (!by.has(k)) by.set(k, { k, tot: 0 }); by.get(k).tot++; }
    if (!by.size) return toast('Nenhum flashcard ainda', 2000);
    const rows = [...by.values()].map((o) => { const t = this.todo(o.k); o.hoje = t.rev.length + t.nw.length; o.s = o.k === '~' ? { name: 'Sem matéria', color: 'var(--muted)' } : subjectOfNote('f:' + o.k); return o; })
      .sort((a, b) => (a.k === '~') - (b.k === '~') || b.hoje - a.hoje || b.tot - a.tot);
    const go = (k) => { closeModalTop(); if (k === '*') this.study(null, { ...opt, picked: 1, mix: 1 }); else this.study(k, { ...opt, picked: 1 }); }; /* v2.6.4: 'Todas' = matérias misturadas; uma matéria = só ela */
    openModal({ title: '🃏 Flashcards de revisão', body: el('div', { class: 'fc-pickS' }, el('p', { class: 'muted' }, 'Escolha uma matéria para revisar só ela, ou "Todas misturadas" para intercalar as matérias.'),
      ...rows.map((o) => el('button', { class: 'fc-srow', onclick: () => go(o.k) }, el('i', { class: 'sr-dot', style: { background: o.s.color } }), el('span', {}, o.s.name), el('small', {}, `${o.tot} ${o.tot === 1 ? 'cartão' : 'cartões'}`), el('b', {}, o.hoje ? o.hoje + ' hoje ▶' : '▶'))),
      el('button', { class: 'fc-srow fc-all1', onclick: () => go('*') }, el('i', {}), el('span', {}, 'Todas misturadas'), el('small', {}, ''), el('b', {}, '▶'))),
      buttons: [{ label: 'Cancelar' }] });
  },

  /* ---------- Configurações → Inteligência artificial ---------- */
  settingsSection() {
    const S = Store.settings, sec = el('div', { class: 'set-sec' }, el('h3', {}, 'Inteligência artificial')), box = el('div', { class: 'fc-set' });
    const paint = async () => {
      await AI.init(); box.innerHTML = '';
      const kIn = el('input', { type: 'password', class: 'rp-in', placeholder: AI.hasKey() ? 'Chave salva (cole outra para trocar)' : 'sk-ant-…', autocomplete: 'off' });
      const bIn = el('input', { type: 'number', class: 'rp-in', min: 0, step: '0.01', placeholder: 'ex.: 4,68', style: { maxWidth: '120px' } });
      const nIn = el('input', { type: 'number', class: 'rp-in', min: 0, max: 200, value: this.newLimit(), style: { maxWidth: '90px' } }), aIn = el('input', { type: 'number', class: 'rp-in', min: 1, max: 240, value: this.againMin(), style: { maxWidth: '80px' } });
      const L = AI.ledger(), bal = AI.balance();
      box.append(
        el('p', {}, `Gera flashcards das suas notas e das questões que você erra com o ${AI.MODEL_NAME}, usando a API da sua organização do Claude (paga por uso, com os créditos da conta). Só o texto vai para a IA: a sua escrita lida pelo OCR e o enunciado das questões. PDFs das aulas não são lidos.`),
        el('h4', { class: 'set-sub' }, 'Chave da API'),
        el('p', { class: 'muted' }, AI.hasKey() ? '✓ Chave salva neste aparelho. Ela não vai para o backup do Drive: em outro aparelho, cole de novo.' : 'Crie uma chave em platform.claude.com → API keys e cole aqui. Ela fica só neste aparelho.'),
        el('div', { class: 'fc-krow' }, kIn, el('button', { class: 'btn primary', onclick: async () => { if (!kIn.value.trim()) return toast('Cole a chave primeiro'); await AI.setKey(kIn.value); toast('Chave salva', 1500); paint(); } }, 'Salvar'),
          AI.hasKey() ? el('button', { class: 'btn', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { await AI.test(); toast('Chave funcionando ✓', 2000); } catch (er) { toast(AI.why(er), 5000); } b.disabled = false; } }, 'Testar') : null,
          AI.hasKey() ? el('button', { class: 'btn ghost', onclick: async () => { if (await confirmBox('Apagar a chave', 'O app deixa de gerar cartões até você colar outra.', 'Apagar', true)) { await AI.setKey(''); paint(); } } }, 'Apagar') : null),
        el('h4', { class: 'set-sub' }, 'Saldo'),
        el('p', { class: 'muted' }, 'A API não informa o saldo ao app. Digite o saldo da conta (veja em platform.claude.com → Billing) e o app desconta o custo exato de cada uso.'),
        el('div', { class: 'stg' },
          el('div', { class: 'stg-row' }, el('span', {}, 'Saldo estimado', L.bal0 != null ? el('small', {}, `${AI.usd(L.bal0)} informados em ${new Date(L.at).toLocaleDateString('pt-BR')} − ${AI.usd(L.spent)} gastos desde então`) : el('small', {}, 'informe o saldo abaixo')), el('b', { class: bal != null && bal < 0.3 ? 'fc-warn' : '' }, AI.usd(bal))),
          el('div', { class: 'stg-row' }, el('span', {}, 'Gasto total com a IA', el('small', {}, `${(L.log || []).length} pedidos`)), el('b', {}, AI.usd(AI.spentAll())))),
        el('div', { class: 'fc-krow' }, el('span', {}, 'Saldo atual US$'), bIn, el('button', { class: 'btn', onclick: async () => { const v = parseFloat(String(bIn.value).replace(',', '.')); if (!(v >= 0)) return toast('Digite o saldo em dólar'); await AI.setBalance(v); toast('Saldo atualizado', 1500); paint(); } }, 'Atualizar saldo'),
          el('a', { class: 'btn ghost', href: AI.BILLING, target: '_blank', rel: 'noopener' }, 'Ver saldo real')),
        el('h4', { class: 'set-sub' }, 'Estudo'),
        el('div', { class: 'fc-krow' }, el('span', {}, 'Cartões novos por dia'), nIn, el('small', { class: 'muted' }, 'as revisões vencidas sempre aparecem')),
        el('div', { class: 'fc-krow' }, el('span', {}, '"Não lembrei" volta depois de'), aIn, el('span', {}, 'min'), el('small', { class: 'muted' }, 'enquanto isso, seguem os outros cartões')));
      nIn.onchange = () => { S.fcNew = clamp(Math.round(+nIn.value || 0), 0, 200); Store.saveSettings(); }; aIn.onchange = () => { S.fcAgain = clamp(Math.round(+aIn.value || 10), 1, 240); aIn.value = S.fcAgain; Store.saveSettings(); };
    };
    paint(); sec.append(box); sec._sum = () => (AI.hasKey() ? 'Chave salva' : 'Sem chave') + (AI.balance() != null ? ' · saldo estimado ' + AI.usd(AI.balance()) : ''); return sec;
  },
};
