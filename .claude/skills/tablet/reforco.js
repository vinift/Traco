/* Reforço de um assunto SÓ hoje (SKILL.md, seção 5b). Copie para uma pasta temporária, preencha C e rode com o cdp.py.
   Antes: cópia dos cartões (`return Cards.D.list`) num arquivo. Não roda com o cronômetro andando. */
const C = {
  ver: true, /* true = só mostra o que faria; false = grava */
  sk: 'ID DA PASTA DA MATÉRIA', aula: 'ID DA NOTA DA AULA (PDF)', caderno: 'ID DO CADERNO DELE', pagCaderno: 'ID DA PÁGINA DO CADERNO SOBRE O ASSUNTO',
  rx: /assunto|sinônimo/i, fora: null, /* cartões que já existem sobre o assunto; fora = os que o rx pega sem querer */
  min: { ler: 26, cartoes: 14, erros: 0 }, /* a soma tem de dar o total da revisão de hoje (RevDay.today().t) */
  /* [apelido, título, minutos, [[página do PDF, y1, y2], …], o essencial em 2 frases, [[pergunta, resposta], …]] */
  trechos: [],
  novos: [], /* [[frente, verso], …], tirados da aula */
};
await Cards.load(); const rec = RevDay.today(); if (!rec) return { parou: 'sem revisão no plano de hoje' }; if (StudyTimer.st.running) return { parou: 'cronômetro andando: nada mudou' };
const soma = C.min.ler + C.min.cartoes + C.min.erros; if (Math.abs(soma - rec.t) > 0.5) return { parou: `a soma dá ${soma} e a revisão de hoje tem ${rec.t} min` };
const n = await Store.getNote(C.aula), pid = (k) => { const p = n.pages.find((q) => q.pdf && q.pdf.index === k - 1); return p && p.id; }, falta = C.trechos.flatMap((x) => x[3].filter((s) => !pid(s[0])).map((s) => s[0])); if (falta.length) return { parou: 'páginas que não achei', falta };
const D = Cards.D, now = Date.now(), t0 = Cards.d0(now), am = t0 + 864e5, dia = Reread.dk(), tem = new Set(D.list.map((c) => c.f)), novos = C.novos.filter(([f]) => !tem.has(f)), foco = new Set(D.list.filter((c) => c.foc === dia || (C.rx.test(c.f + ' ' + c.b) && !(C.fora && C.fora.test(c.f)))).map((c) => c.id));
if (C.ver) return { trechos: C.trechos.map((x) => x[1]), leitura: C.trechos.reduce((a, x) => a + x[2], 0), jaExistem: D.list.filter((c) => foco.has(c.id)).map((c) => c.f), novos: novos.map((x) => x[0]), rec };
if (Cards._study) Cards._study.close(); if (Reread.run) Reread.close();
/* cartões do assunto: NÃO hoje (acabou de ler, acertaria sem lembrar). Espalhados em 1, 2 e 3 dias (c.sk, sem nota); os cartões normais do dia ficam como estão */
novos.forEach(([f, b], i) => { const c = { id: uid(), f, b, src: { k: 'n', n: C.caderno, p: C.pagCaderno }, sb: C.sk, t: 1700000000000 + i, due: t0, iv: 0, ef: 2.5, r: 0, l: 0, ai: 2, u: now, foc: dia }; D.list.push(c); foco.add(c.id); });
let k = 0; for (const c of D.list) if (foco.has(c.id) && !c.sus && !Cards.skd(c) && (c.r + c.l === 0 || c.due < am)) c.sk = t0 + ((k++ % 3) + 1) * 864e5; await Cards.save();
/* tempos de hoje, por cima da divisão do dia: o plano não muda */
const s = rec.s['*'] || Object.values(rec.s)[0], f0 = Object.keys(rec.s).find((k) => rec.s[k] === s); rec.e = C.min.erros; if (!rec.e) { rec.ne = 0; rec.he = 1; } s.c = C.min.cartoes; s.l = C.min.ler; s.nc = RevDay.part(rec, 'c', f0).n + Math.max(1, Math.round(Math.max(0, C.min.cartoes - RevDay.part(rec, 'c', f0).d / 60000) * 60 / Cards.pace())); delete s.hc; delete s.hl; RevDay._d = null;
/* a leitura: some sozinha amanhã */
Reread.day(dia, true).x = C.trechos.map(([k, nm, min, S, tx, qa]) => ({ id: dia + '-' + k, sk: C.sk, note: C.aula, pi: S[0][0] - 1, n: nm, min, tx, qa, s: S.map(([p, a, b]) => [pid(p), a, b]) }));
StudyTimer._gh = StudyTimer._pg = null; StudyTimer.saveLog(); await Reread.gather(); Today.refresh(); const td = Cards.todo(null); RevUI.open({ mode: 'dia' });
return { hoje: Reread.days()[0].L.map((u) => [u.n, u.min]), cartoesDeHoje: td.rev.length + td.nw.length, espalhados: k, rec: RevDay.today() };
