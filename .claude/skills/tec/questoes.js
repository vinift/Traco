/* Questões do TEC × questões das aulas do Estratégia, com os leitores do próprio app (Tec.parse e Estr.parse). NÃO commitar os dados.
     node questoes.js ler <pasta com PDFs> <saida.json> [porta]     lê todos os PDFs (caderno impresso do TEC ou aula) → questões com texto
     node questoes.js conferir <novo.json> <feitas.json> [ids.json]  repetidas dentro do novo contra as já feitas (mesmo id do TEC, mesmo
                                                                    enunciado ou quase igual) e resumo por assunto, banca e ano
   ids.json = lista de ids do TEC já respondidos (log.qa do estudo.json, x[8]) e os que estão nos cadernos (note.tec.q[].id). */
const fs = require('fs'), path = require('path'), K = require('../testar/kit.js');
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const semCmd = (s) => s.replace(/^.*?JULGUE[A-Z0-9]{0,90}?(?:ITEMSEGUINTE|ITENSSEGUINTES|SEGUEM|SEGUE|SUBSEQUENTES?|SUBSECUTIVOS?|PROXIMOITEM|PROXIMOSITENS|ITEMASEGUIR|ITENSASEGUIR|ITEMQUESESEGUE|ITENSQUESESEGUEM|ABAIXO)/, '');
async function ler(dir, out, port = 8790) {
  const t = await K.open({ port: +port }), all = [];
  for (const f of fs.readdirSync(dir).filter((f) => /\.pdf$/i.test(f)).sort()) {
    const b64 = fs.readFileSync(path.join(dir, f)).toString('base64');
    const r = await t.ev(async ([b64, f]) => {
      const lib = await PdfCache.loadLib(), u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), doc = await lib.getDocument({ data: u }).promise, pages = [];
      for (let i = 1; i <= doc.numPages; i++) { const pg = await doc.getPage(i); pages.push({ pg: i - 1, lines: await PdfFind.pageLines(pg) }); pg.cleanup(); }
      const tec = pages.some((p) => p.lines.some((l) => /^www\.tecconcursos\.com\.br\/questoes\/\d+/.test(l[0].trim())));
      const R = tec ? Tec.parse(pages, true) : Estr.parse(pages, { name: f, mat: '' });
      return { tec, n: doc.numPages, Q: Object.entries(R.q || {}).map(([num, x]) => ({ num, id: x.id, banca: x.banca, mat: x.mat, ass: x.ass, ce: tec ? !!(x.c && x.e) : x.md === 'ce', gab: (R.gab && R.gab[num]) || x.gab || null, tx: (x.ln || []).map((l) => (typeof l === 'string' ? l : l[3])).join(' ') })) };
    }, [b64, f]);
    for (const q of r.Q) all.push({ src: f, tec: r.tec, ...q }); console.log(`${f}: ${r.tec ? 'TEC' : 'aula'}, ${r.n} páginas, ${r.Q.length} questões`);
  }
  await t.close(); fs.writeFileSync(out, JSON.stringify(all)); console.log(all.length + ' questões em ' + out);
}
function grams(s) { const G = new Set(); for (let i = 0; i + 6 <= s.length; i += 1) G.add(s.slice(i, i + 6)); return G; }
function conferir(novo, feitas, ids) {
  const N = JSON.parse(fs.readFileSync(novo)), F = JSON.parse(fs.readFileSync(feitas)), I = new Set(ids ? JSON.parse(fs.readFileSync(ids)).map(String) : []);
  const fim = (q) => { const a = norm(q.tx.replace(/\s[A-Ea-e]\s?\)\s.*$/s, '')), b = semCmd(a); return (b.length >= 25 ? b : a).slice(-220); };
  const E = F.map((q) => ({ q, s: fim(q) })).filter((x) => x.s.length >= 12), by = new Map(E.map((x) => [x.s.slice(-100), x])), inv = new Map(); E.forEach((x, i) => { x.g = grams(x.s); for (const g of x.g) { if (!inv.has(g)) inv.set(g, []); inv.get(g).push(i); } });
  const ano = (q) => (String(q.banca).match(/(20\d{2})(?!.*20\d{2})/) || [])[1]; const rep = [], ok = [], vis = new Map();
  for (const q of N) {
    const s = fim(q); let m = null;
    if (I.has(String(q.id)) || F.some((x) => x.tec && x.id === q.id)) m = { por: 'mesmo id' }; else if (vis.has(q.id)) m = { por: 'duas vezes no lote' };
    else if (by.has(s.slice(-100))) m = { por: 'mesmo enunciado', de: by.get(s.slice(-100)).q };
    else { const g = grams(s), c = new Map(); for (const k of g) for (const i of inv.get(k) || []) c.set(i, (c.get(i) || 0) + 1); let bi = -1, bv = 0; for (const [i, n] of c) { const v = n / (g.size + E[i].g.size - n); if (v > bv) { bv = v; bi = i; } } if (bv >= 0.72) m = { por: 'quase igual ' + Math.round(bv * 100) + '%', de: E[bi].q }; }
    /* frase curta ou só parecida vale apenas na mesma prova (ano): "a tabela-verdade possui 8 linhas" aparece em várias */
    if (m && m.de && (/quase/.test(m.por) || s.length < 60) && ano(q) !== ano(m.de)) m = null;
    vis.set(q.id, 1); if (m) rep.push({ q, m }); else ok.push(q);
  }
  const conta = (L, f) => { const c = {}; for (const q of L) { const k = f(q); c[k] = (c[k] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join(' | '); };
  console.log(`${N.length} no lote, ${rep.length} repetidas, ${ok.length} novas`); console.log('motivos:', conta(rep, (r) => r.m.por.replace(/ \d+%/, '')));
  for (const f of [...new Set(rep.map((r) => r.q.src))]) console.log(`tirar de "${f}": ` + rep.filter((r) => r.q.src === f).map((r) => r.q.num).join(', '));
  console.log('novas por assunto:', conta(ok, (q) => q.ass)); console.log('por ano:', conta(ok, (q) => (q.banca.match(/(\d{4})\s*$/) || [])[1])); console.log('fora de CEBRASPE:', ok.filter((q) => !/CEBRASPE|CESPE/i.test(q.banca)).length, '| sem Certo/Errado:', ok.filter((q) => !q.ce).length, '| anulada/desatualizada:', ok.filter((q) => q.gab === 'X').length);
  return { rep, ok };
}
module.exports = { ler, conferir };
if (require.main === module) { const [m, ...a] = process.argv.slice(2); if (m === 'ler') ler(...a).catch((e) => { console.error(e); process.exit(1); }); else if (m === 'conferir') conferir(...a); else console.log('uso: ler | conferir (ver o alto do arquivo)'); }
