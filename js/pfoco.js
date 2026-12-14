'use strict';
/* ===== v2.10.0: foco do concurso (padrão: Agente da Polícia Federal, base no edital de 2025) =====
   Cada questão ganha uma nota de 0 a 3 estrelas (PFoco.of(q)) somando: peso da matéria na prova, banca Cebraspe, órgão policial
   (PF vale mais; PRF/PC/Depen… um pouco), ano recente e formato Certo/Errado. "Fora do foco" (selo cinza) = matéria que não cai,
   assunto marcado como fora, questão antiga (antes de anoMin) que não é da PF, ou banca/formato diferente (múltipla escolha de
   outra banca). Nada é excluído: as fora do foco vão para o fim na ordem "Prioridade", voltam MENOS na revisão espaçada e dá para
   tirá-las do caderno pelo Reorganizar. Perfil em S.foco (null = padrão FOCO_PF2025); a IA pode trocar pelo edital novo
   (aba IA → ferramenta "edital", resposta {"traco_ia":"edital"}). Estrutura do perfil:
     {on, name, anoMin, anoBom, mats: [[nome, regex (texto sem acento, MAIÚSCULO), peso 0–3]], other: peso de matéria fora da lista,
      alto: [regex de assunto que vale +1], fora: [regex de assunto fora do edital], fonte: texto} */
const FOCO_PF2025 = {
  on: true, name: 'Agente da PF (base: edital 2025)', anoMin: 2015, anoBom: 2018, other: 0,
  fonte: 'Último edital (nº 1/2025, Cebraspe): 120 itens Certo/Errado; Informática ≈ 36 itens; Contabilidade (só Agente/Escrivão), Estatística, Raciocínio Lógico e Português pesam mais; as jurídicas somaram ~10% numa prova anterior.',
  mats: [
    ['Informática', 'INFORMATICA|COMPUTACAO|TECNOLOGIA DA INFORMACAO|SISTEMAS OPERACIONAIS|REDES DE COMPUTADORES|SEGURANCA DA INFORMACAO|BANCO DE DADOS|CIENCIA DE DADOS', 3],
    ['Contabilidade', 'CONTAB', 3],
    ['Estatística', 'ESTATISTICA|PROBABILIDADE', 3],
    ['Raciocínio Lógico', 'RACIOCINIO|LOGICA|MATEMATICA', 2],
    ['Português', 'PORTUGUES|LINGUA PORTUGUESA|GRAMATICA|INTERPRETACAO DE TEXTO|REDACAO', 2],
    ['Processo Penal', 'PROCESSUAL PENAL|PROCESSO PENAL', 1],
    ['Legislação Especial', 'LEGISLACAO|LEIS? ESPECIA|EXTRAVAGANTE|LEIS PENAIS', 1],
    ['Direito Penal', 'DIREITO PENAL|^PENAL', 1],
    ['Constitucional', 'CONSTITUCIONAL', 1],
    ['Administrativo', 'ADMINISTRATIV', 1],
    ['Direitos Humanos', 'DIREITOS HUMANOS', 1],
  ],
  alto: [], fora: [],
};
const PFoco = {
  _c: new Map(), _sig: '',
  prof() { const S = Store.settings, p = S && S.foco; return p && p.mats ? p : FOCO_PF2025; },
  on() { return this.prof().on !== false; },
  N(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); },
  re(s) { try { return new RegExp(s); } catch (_) { return null; } },
  reset() { this._c.clear(); this._sig = ''; if (typeof Tec !== 'undefined') Tec._rev = null; },
  /* peso da matéria (0–3); null = sem matéria (não pesa contra) */
  matW(mat, ass) {
    const P = this.prof(), m = this.N(mat || ''); if (!m.trim()) return null;
    for (const [, r, w] of P.mats) { const R = this.re(r); if (R && R.test(m)) return +w; }
    const a = this.N(ass || ''); for (const [, r, w] of P.mats) { const R = this.re(r); if (R && a && R.test(a)) return +w; } /* matéria genérica ("Conhecimentos Gerais"): tenta pelo assunto */
    return +(P.other ?? 0);
  },
  matName(mat) { const P = this.prof(), m = this.N(mat || ''); for (const [n, r] of P.mats) { const R = this.re(r); if (R && R.test(m)) return n; } return null; },
  year(banca) { const y = String(banca || '').match(/(?:19|20)\d{2}/g); return y ? Math.max(...y.map(Number)) : 0; },
  /* q: {banca, mat, ass, c, e, md, alts, est} (cartão do caderno, questão lida do PDF ou {banca, mat, ass} do índice) */
  of(q) {
    if (!q) return { st: 0, off: false, why: [], s: 0 };
    const P = this.prof(), ce = !!((q.c && q.e) || q.md === 'ce'), mc = !!(q.alts || (q.md && q.md !== 'ce')), key = [q.banca, q.mat, q.ass, ce ? 1 : mc ? 2 : 0].join('|');
    const sig = JSON.stringify(P).length + ':' + (P.name || ''); if (sig !== this._sig) { this._c.clear(); this._sig = sig; }
    const c0 = this._c.get(key); if (c0) return c0;
    const B = this.N(q.banca), why = [], w = this.matW(q.mat, q.ass), ceb = /CEBRASPE|CESPE|UNB/.test(B), y = this.year(q.banca);
    const pf = typeof Tec !== 'undefined' && Tec.isPF ? Tec.isPF(q.banca) : '', pol = pf === 'PRF' || /\b(PCDF|PC-?[A-Z]{2}|POLICIA CIVIL|DEPEN|POLICIA PENAL|PP-?[A-Z]{2}|PJC|ABIN|PCF|SEAP)\b/.test(B);
    let s = (w ?? 1); why.push(w == null ? 'matéria não informada' : w === 0 ? 'matéria fora do edital' : `${this.matName(q.mat) || q.mat}: peso ${w} de 3`);
    if (ceb) { s += 1; why.push('banca Cebraspe'); } else if (q.banca) why.push('outra banca');
    if (pf === 'PF') { s += 1.5; why.push('questão da PF'); } else if (pol) { s += 0.75; why.push('carreira policial'); }
    if (y >= (P.anoBom || 2018)) { s += 1; why.push(y + ' (recente)'); } else if (y && y < (P.anoMin || 2015)) { s -= 1; why.push(y + ' (antiga)'); } else if (y) { s += 0.3; why.push(String(y)); }
    const A = this.N(q.ass || ''); let fora = false;
    for (const r of P.alto || []) { const R = this.re(r); if (R && A && R.test(A)) { s += 1; why.push('assunto que mais cai'); break; } }
    for (const r of P.fora || []) { const R = this.re(r); if (R && A && R.test(A)) { fora = true; why.push('assunto fora do edital'); break; } }
    const off = w === 0 || fora || (!!y && y < (P.anoMin || 2015) && pf !== 'PF') || (!ceb && !!q.banca && mc && pf !== 'PF');
    if (!ceb && mc && q.banca) why.push(off && pf !== 'PF' ? 'múltipla escolha de outra banca (a PF é Certo/Errado)' : 'múltipla escolha');
    const st = off ? 0 : s >= 5 ? 3 : s >= 3.5 ? 2 : s >= 2 ? 1 : 0, o = { st, off, why, s: Math.round(s * 10) / 10 };
    this._c.set(key, o); return o;
  },
  /* pela id (revisão espaçada / caderno de erros): índice da RevPlan (matéria, assunto, banca) */
  ofId(id, ass) { const I = typeof RevPlan !== 'undefined' && RevPlan.qi ? RevPlan.qi(id) : null; if (!I) return null; return this.of({ banca: I.banca, mat: I.mat, ass: I.ass || ass, md: I.md, alts: I.alts, c: I.ce ? 1 : 0, e: I.ce ? 1 : 0 }); },
  /* intervalos (dias) da revisão espaçada: 3 estrelas voltam antes e mais vezes; fora do foco, uma vez só, depois de uma semana */
  REV: { 3: [3, 7, 15, 25], off: [7] }, /* v2.13.0: ★★★ = o normal (3, 7, 15) + uma volta aos 25 dias; antes 1, 2, 5, 12, 25 */
  rev(id, ass) { if (!this.on()) return null; const o = this.ofId(id, ass); if (!o) return null; return o.off ? this.REV.off : o.st === 3 ? this.REV[3] : null; },
  /* ordem "Prioridade": mais estrelas primeiro, fora do foco no fim; dentro de cada faixa, embaralhado */
  order(list) {
    const k = (it) => { const o = this.of(it.q); return o.off ? -1 : o.st; }; const r = new Map(list.map((it) => [it, Math.random()]));
    return list.slice().sort((a, b) => k(b) - k(a) || r.get(a) - r.get(b));
  },
  stars(n) { return '★'.repeat(n) + '☆'.repeat(3 - n); },
  label(o) { return o.off ? 'Fora do foco' : this.stars(o.st) + ' PF'; },
  /* pílula do cartão (Tec.rollPills) — tocar mostra os motivos */
  explain(q) {
    const o = this.of(q), P = this.prof();
    openModal({ title: o.off ? 'Fora do foco' : `Prioridade ${this.stars(o.st)}`, body: el('div', { class: 'pf-why' },
      el('p', {}, o.off ? 'Esta questão continua no caderno, mas volta menos na revisão e fica no fim da ordem "Prioridade".' : `Nota ${String(o.s).replace('.', ',')} — quanto maior, mais parecida com a prova.`),
      el('ul', {}, ...o.why.map((w) => el('li', {}, w))), el('p', { class: 'muted' }, 'Foco: ' + P.name + '. Ajuste em Configurações → Questões → Foco do concurso.')), buttons: [{ label: 'Ok', cls: 'primary', value: true }] });
  },
  /* peso da matéria pelo NOME da pasta (plano de estudos) */
  folderW(name) { return this.on() ? this.matW(name, '') : null; },
  /* Configurações → Questões: liga/desliga, pesos das matérias, anos e o que veio do edital */
  section() {
    const S = Store.settings, box = el('div', { class: 'pf-set' }), save = () => { Store.saveSettings(); this.reset(); paint(); };
    const own = () => { if (!S.foco || !S.foco.mats) S.foco = JSON.parse(JSON.stringify(FOCO_PF2025)); return S.foco; };
    const paint = () => {
      const P = this.prof(); box.innerHTML = '';
      box.append(UI.check('Usar o foco do concurso (estrelas nas questões, ordem "Prioridade", revisão pelo peso)', P.on !== false, (v) => { own().on = v; save(); }));
      box.append(el('p', { class: 'muted' }, P.name + (P.fonte ? ' — ' + P.fonte : '')));
      const tb = el('div', { class: 'pf-mats' });
      for (const m of P.mats) { const row = el('div', { class: 'pf-mat' }, el('span', {}, m[0]));
        const seg = el('div', { class: 'seg pf-seg' }); for (const v of [0, 1, 2, 3]) seg.append(el('button', { class: +m[2] === v ? 'on' : '', onclick: () => { const Q = own(), x = Q.mats.find((z) => z[0] === m[0]); if (x) x[2] = v; save(); } }, v === 0 ? 'Não cai' : this.stars(v)));
        row.append(seg); tb.append(row); }
      box.append(el('div', { class: 'tp-sub' }, 'Peso de cada matéria'), tb);
      box.append(UI.slider('Questões antes deste ano ficam fora do foco (menos as da PF)', 2005, 2022, 1, P.anoMin || 2015, (v) => { own().anoMin = v; save(); }, (v) => String(v)));
      box.append(UI.slider('A partir deste ano contam como recentes', 2010, 2024, 1, P.anoBom || 2018, (v) => { own().anoBom = v; save(); }, (v) => String(v)));
      if ((P.alto || []).length || (P.fora || []).length) box.append(el('p', { class: 'muted' }, `Do edital: ${(P.alto || []).length} assunto(s) que mais caem, ${(P.fora || []).length} fora do edital.`));
      box.append(el('div', { class: 'pf-acts' },
        el('button', { class: 'btn', onclick: () => (typeof AITools !== 'undefined' ? AITools.ask('edital') : toast('Abra a aba IA → Ferramentas → Edital do concurso', 3000)) }, 'Atualizar pelo edital novo (IA)'),
        el('button', { class: 'btn ghost', onclick: async () => { if (!(await confirmBox('Voltar ao padrão?', 'Os pesos voltam ao padrão Agente da PF (edital 2025).', 'Voltar'))) return; S.foco = null; save(); } }, 'Voltar ao padrão PF 2025')));
    };
    paint(); return box;
  },
  /* resposta da IA ({"traco_ia":"edital", ...}) → perfil novo */
  applyAI(j) {
    if (!j || !Array.isArray(j.materias) || !j.materias.length) throw new Error('a resposta não tem a lista de matérias');
    const esc = (s) => this.N(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mats = j.materias.map((m) => [String(m.nome || m.n || ''), (Array.isArray(m.chaves) && m.chaves.length ? m.chaves : [m.nome]).map(esc).join('|'), clamp(Math.round(+m.peso || 0), 0, 3)]).filter((m) => m[0]);
    const P = { on: true, name: String(j.nome || 'Edital novo'), anoMin: +j.ano_min || 2015, anoBom: +j.ano_recente || 2018, other: 0, fonte: String(j.fonte || ''), mats,
      alto: (j.assuntos_mais_cobrados || []).map(esc).filter(Boolean).slice(0, 80), fora: (j.assuntos_fora || []).map(esc).filter(Boolean).slice(0, 80) };
    Store.settings.foco = P; Store.saveSettings(); this.reset(); return P;
  },
};
