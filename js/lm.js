'use strict';
/* ===== v2.48: modelo de português das sugestões =====
   Pedido de 25/12/2026: as sugestões não concordavam em gênero e número. Medido nas notas dele: com metade da palavra escrita, a opção destacada saía
   com a flexão errada em 49% das vezes, porque a ordem era só frequência + pares de palavras (e o "a/o/e" nem contava). Agora quem ordena é um modelo
   de linguagem treinado só em português (Tucano-160m, Apache-2.0), que lê o título da nota, as linhas de cima e a frase até ali.
   • A conta roda no app nativo (android: ink/Lm.kt + cpp/lm.c), sem internet; ponte: TracoNative.lmAsk/lmState/lmGet/lmDrop/lmReset.
   • O arquivo (116 MB) vem uma vez, sozinho, só no Wi-Fi (Release "modelo-…" deste repositório; feito por cpp/converter.py).
   • Sem modelo (navegador, APK antigo, ainda baixando, erro): a ordem antiga continua valendo (Spell.lmScore).
   • Nota de cada palavra = leitura dos traços (rankCands) + 0,5·lnP(modelo) + 0,4·ln(1 + vezes nas notas) + 0,6·ln(1 + par com a anterior) + 0,3·escolhidas;
     pesos ajustados com 206 palavras das notas dele. Mudou peso ou contexto? Meça de novo (docs/arquitetura.md, "Modelo das sugestões"). */
const LM = {
  ID: 'tucano160-1', URL: 'https://github.com/vinift/Traco/releases/download/modelo-tucano160-1/tucano160-1.tlm', SHA: '734e8fe06c1a249c276d7dcd31777db3c5c88a35f5fad6a106f911c1b553be05', SIZE: 116092060,
  LAM: 0.5, st: null, _t: 0, bad: 0, ms: 0, _at: 0,
  can() { return typeof Native !== 'undefined' && Native.on && !!(Native.info && Native.info.lm); },
  want() { return Store.settings.lmOn !== false; },
  /* v2.81.0: nos cadernos de questões o modelo não abre: ocupa ~200 MB bem onde o PDF já pesa (relatório de 30/12, 16h52: app parado 1,9 s, 524 MB livres) */
  on() { return this.can() && this.want() && !(typeof Editor !== 'undefined' && Editor.note && Editor.note.tec) && !!(this.st && this.st.tem && !this.st.caiu) && this.bad < 3; },
  async state() { if (this.can()) { const s = await Native.ask('lmState', this.ID); if (s && s.ok) this.st = s; } return this.st; },
  /* chamado enquanto ele escreve (Spell.load): confere o modelo e, na 1ª vez, baixa no Wi-Fi. No máximo 1× a cada 10 min */
  tick() { if (!this.can() || !this.want() || Store.settings.wordComplete === false || (this._t && Date.now() - this._t < 6e5)) return; this._t = Date.now(); this.state().then((s) => { if (s && !s.tem && !s.baixando && s.cpu && !s.caiu) this.get(true); }).catch(() => {}); },
  async get(wifi) { if (!this.can()) return null; const p = Native.ask('lmGet', this.ID, this.URL, this.SHA, this.SIZE, wifi); setTimeout(() => this.state(), 300); const s = await p; if (s) { const had = this.st && this.st.tem; this.st = s; if (s.tem && !had && s.feito) toast('Modelo de português pronto: as sugestões agora seguem o sentido da frase', 2800); } return s; },
  /* o = {ctx, c, s, lam, top, nx, k}; null = sem resposta (quem chama usa a ordem antiga) */
  async ask(o) {
    if (!this.on()) return null; const lim = Date.now() - this._at > 2e5 ? 4000 : 1500; this._at = Date.now(); /* a 1ª depois de um tempo parado abre o modelo (~0,5 s) */
    const r = await Promise.race([Native.ask('lmAsk', JSON.stringify({ id: this.ID, lam: this.LAM, ...o })), sleep(lim).then(() => ({ ok: 0, erro: 'demorou' }))]);
    if (r && r.ok) { this.bad = 0; this.ms = r.ms; return r; } if (++this.bad >= 3) { Spell.note({ err: 'modelo de português: ' + ((r && (r.erro || r.error)) || 'sem resposta') }); this.state(); setTimeout(() => { this.bad = 0; }, 6e4); } return null; /* 3 falhas seguidas: descansa 1 min */
  },
  mb(n) { return Math.round((n || 0) / 1e6); },
  line() {
    const s = this.st; if (!this.can()) return typeof Native !== 'undefined' && Native.on ? 'Precisa do APK novo (menu › Instalar APK)' : 'Só no app do tablet'; if (!this.want()) return 'Desligado: as sugestões usam só a frequência das palavras'; if (!s) return 'Conferindo…';
    if (!s.cpu) return 'Este aparelho não tem suporte'; if (s.caiu) return 'Desligado depois de duas quedas do app; desligue e ligue aqui para tentar de novo';
    if (s.tem) return 'Pronto, no aparelho e sem internet' + (this.ms ? ` (última conta: ${this.ms} ms)` : ''); if (s.baixando) return `Baixando: ${this.mb(s.feito)} de ${this.mb(this.SIZE)} MB`; return s.erro ? 'Não baixou: ' + s.erro : `Falta baixar (${this.mb(this.SIZE)} MB, sozinho no Wi-Fi)`;
  },
  /* Configurações › Leitura da escrita (tudo) e o menu de segurar o botão das sugestões (sem o Apagar) */
  el(tudo) {
    const S = Store.settings, tx = el('small', { style: { display: 'block', opacity: 0.75 } }), bt = el('button', { class: 'cf-go td-p' }), c = el('input', { type: 'checkbox' }), box = el('div', { class: 'spl-conf spl-lm' }, el('label', { class: 'chk' }, c, el('span', {}, 'Escolher pelo sentido da frase', tx)), bt); let k = '';
    c.checked = this.want(); c.onchange = () => { S.lmOn = c.checked; Store.saveSettings(); if (c.checked) { this.bad = 0; this._t = 0; if (this.can()) try { TracoNative.lmReset(); } catch (_) {} this.state().then(() => this.tick()); } draw(); };
    const draw = () => { const s = this.st; tx.textContent = this.line(); c.disabled = !this.can(); k = !this.can() || !this.want() || !s || !s.cpu || s.baixando ? '' : s.tem ? (tudo ? 'x' : '') : 'g'; bt.style.display = k ? '' : 'none'; bt.textContent = k === 'x' ? `Apagar do tablet (${this.mb(this.SIZE)} MB)` : 'Baixar agora, mesmo sem Wi-Fi'; };
    bt.onclick = () => { if (k === 'g') { this.get(false).then(draw); setTimeout(draw, 400); } else if (k === 'x') { S.lmOn = false; c.checked = false; Store.saveSettings(); Native.ask('lmDrop').then(() => this.state()).then(draw); } };
    const loop = async () => { await this.state(); draw(); setTimeout(() => { if (box.isConnected) loop(); }, this.st && this.st.baixando ? 700 : 3000); }; draw(); setTimeout(loop, 50); return box;
  },
};

Object.assign(Spell, {
  /* ---------- o texto antes da palavra: título, linhas de cima e o começo desta linha ---------- */
  _lt: new Map(), _anc: null,
  /* guarda a leitura mais nova de cada linha da página (a do índice da busca, page.ocr, pode estar atrasada) */
  keepLine(pid, L, t) { t = String(t || '').trim(); let A = this._lt.get(pid); if (!A) { if (this._lt.size > 12) this._lt.delete(this._lt.keys().next().value); this._lt.set(pid, (A = [])); } const cy = (L.y1 + L.y2) / 2; for (let i = A.length - 1; i >= 0; i--) if (this.sameLine(A[i], L.x1, L.x2, cy, L.y2 - L.y1)) A.splice(i, 1); if (t) A.push({ x: L.x1, y: L.y1, w: L.x2 - L.x1, h: L.y2 - L.y1, t }); },
  sameLine(a, x1, x2, cy, h) { return Math.abs(a.y + a.h / 2 - cy) < 0.5 * Math.max(8, Math.min(a.h, h)) && a.x < x2 && a.x + a.w > x1; },
  /* leitura da página + as linhas lidas agora + textos digitados, cada pedaço no seu lugar (células e blocos lado a lado separados, place.js) */
  pageLines(p, WL, T) {
    let P = null; const A = this._lt.get(p.id) || [], K = { T: T || this.tabs(p), WL: WL || this.walls(p), pens: () => P || (P = this.pens(p).filter((e) => !e.qg).map((e) => { const b = elBBox(e); return { e, x: b.x + b.w / 2, y: b.y + b.h / 2 }; }).sort((a, b) => a.y - b.y)) }, O = [], ok = (o) => /\p{L}{2}/u.test(o.t); for (const l of (p.ocr && p.ocr.lines) || []) if (ok(l)) for (const o of this.pieces(p, l, K)) if (ok(o) && !A.some((a) => this.sameLine(a, o.x, o.x + o.w, o.y + o.h / 2, o.h))) O.push(o);
    for (const e of p.elements || []) if (e.type === 'text' && !uiTag(e) && ok({ t: e.text || '' })) { const b = elBBox(e); O.push({ x: b.x, y: b.y, w: b.w, h: Math.min(b.h, 40), t: e.text.replace(/\s+/g, ' ').slice(0, 200) }); }
    return A.filter(ok).concat(O).sort((a, b) => a.y - b.y || a.x - b.x);
  },
  /* v2.61.2: lançamento contábil. "D-Caixa" → "D - Caixa": colado, o modelo não entende (contas entre as 3 opções: 15 → 16 de 24, e 4 → 6 em página sem outros lançamentos) */
  ledX(t) { return String(t || '').replace(/^\s*([DC])\s*[-–—]+\s*/u, '$1 - '); },
  /* logo depois do "D -"/"C -", numa nota de contabilidade, nomes de contas que continuam o que está escrito têm preferência */
  CONTAS: new Set('caixa banco bancos cliente clientes fornecedor fornecedores mercadoria mercadorias estoque estoques adiantamento adiantamentos duplicata duplicatas título títulos receita receitas despesa despesas capital reserva reservas salário salários ordenados imposto impostos tributo tributos icms ipi pis cofins irrf inss fgts aluguel aluguéis empréstimo empréstimos financiamento financiamentos veículo veículos imóveis máquina máquinas móveis equipamentos terreno terrenos edifícios instalações computadores depreciação amortização exaustão custo custos cmv provisão provisões perda perdas ganho ganhos dividendo dividendos juros lucro lucros prejuízo prejuízos resultado apuração compras vendas venda devolução devoluções abatimento abatimentos desconto descontos fretes seguros seguro prêmios aplicações investimentos participações ações ágio intangível imobilizado marcas patentes softwares contas conta disponível ajuste ajustes encargos férias décimo comissões energia material materiais dívida dívidas debêntures numerário valores variação variações'.split(' ')),
  ledOn(ctx) { return /(^|\s)[DC] -$/.test(ctx) && /cont[aá]b|d[eé]bito|cr[eé]dito|lançamento|\b(ativo|passivo)\b|\s[DC] - .*\s[DC] -$/i.test(ctx); },
  /* começou uma linha: o modelo já vai lendo o que está acima, enquanto ele escreve */
  warm(page, b) { if (typeof LM === 'undefined' || !LM.on() || !this.compOn()) return; clearTimeout(this._wmT); this._wmT = setTimeout(() => { this.calm(900).then(() => { if (!LM.on() || !this.page(page.id)) return; LM.ask({ ctx: this.above(page, { x1: b.x, x2: b.x + b.w, y1: b.y, y2: b.y + b.h }), c: ['a'], s: [0], top: 1 }).catch(() => {}); }); }, 60); }, /* v2.62: fora do traço (monta a estrutura da folha) */
  own(w, prev) { const M = this.lm || {}, F = this.S.completeFb || {}; return 0.4 * Math.log1p((M.u && M.u[w]) || 0) + (prev ? 0.6 * Math.log1p((M.b && M.b[prev + ' ' + w]) || 0) : 0) + 0.3 * Math.max(0, F[w] || 0); },
  /* best = Map(palavra → {w, s: nota da leitura}); n0 = o que está escrito; k0 = já é palavra. Devolve as opções com a nota final, ou null (sem modelo) */
  async rankLM(best, n0, k0, prev, ctx, r0, opp) {
    if (typeof LM === 'undefined' || ctx == null || !LM.on()) return null; const up = /^\p{Lu}/u.test(r0), led = this.ledOn(ctx), OP = new Set(opp ? this.oppo(opp) : []), n1 = this.strip(n0), X = (w) => (up ? w[0].toUpperCase() + w.slice(1) : w), fr = (w) => 0.5 * Math.log10((this.rank.get(w) ?? 3e5) + 10);
    const A = [...best.values()].map((o) => { const k = o.w.startsWith(n0) ? 'add' : 'rep'; return { w: o.w, k, c: o.s - (k === 'rep' && k0 ? 1.5 : 0) + this.own(o.w, prev) + (led && this.CONTAS.has(o.w) && this.strip(o.w).startsWith(n1) ? 3.5 : 0) + (OP.has(o.w) ? 4 : 0) }; }).sort((a, b) => b.c - fr(b.w) - a.c + fr(a.w)).slice(0, 400); if (k0) A.push({ w: n0, k: 'self', c: this.own(n0, prev) }); if (!A.length) return [];
    const r = await LM.ask({ ctx, c: A.map((o) => X(o.w)), s: A.map((o) => +o.c.toFixed(3)), top: 12, ...(k0 ? { nx: (ctx + ' ' + r0).trim(), k: 6 } : {}) }); if (!r || !r.s) return null;
    A.forEach((o, i) => { o.s = r.s[i]; }); const me = A.find((o) => o.k === 'self'), out = A.filter((o) => o.k !== 'self' && o.s != null); if (me && me.s != null) for (const [w, p] of this.mixNext(n0, r.n)) out.push({ w, k: 'next', s: me.s + LM.LAM * Math.log(p), q: p }); out.self = me && me.s != null ? me.s : null; return out;
  },
  /* próxima palavra: modelo + pares das notas dele. Palavra de uma letra não vale um toque */
  mixNext(n0, L) { const M = new Map(); for (const [w, lp] of L || []) if (/^\p{L}{2}[\p{L}-]*$/u.test(w)) M.set(w, 0.65 * Math.exp(lp)); for (const [w, p] of this.nextOf(n0)) M.set(w, (M.get(w) || 0) + 0.35 * p); return [...M].sort((a, b) => b[1] - a[1]).slice(0, 3); },
  async nextWords(ctx, word) { const n0 = this.norm(word); let L = null; if (ctx != null && typeof LM !== 'undefined' && LM.on()) { const r = await LM.ask({ nx: (ctx + ' ' + word).trim(), k: 6 }); L = r && r.n; } return (L ? this.mixNext(n0, L) : this.nextOf(n0).sort((a, b) => b[1] - a[1]).slice(0, 3)).map(([w, p]) => ({ w, k: 'next', s: Math.log(p), q: p })); },
  /* ondinha: as correções na ordem do sentido da frase */
  async sortSug(ctx, L) { if (typeof LM === 'undefined' || !LM.on() || L.length < 2) return L; const r = await LM.ask({ ctx, c: L, s: L.map((_, i) => -0.6 * i), top: 9 }); return r && r.s ? L.map((w, i) => [w, r.s[i] ?? -1e9]).sort((a, b) => b[1] - a[1]).map((x) => x[0]) : L; },
});
