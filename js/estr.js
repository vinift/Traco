/* ===== v1.79: questões das aulas do Estratégia no caderno da matéria =====
   As aulas em PDF do Estratégia terminam com "QUESTÕES COMENTADAS", "LISTA DE QUESTÕES" e "GABARITO" (às vezes em mais de um
   bloco, um por tema ou por banca). Estr.parse lê as linhas das páginas (PdfFind.pageLines) e devolve o mesmo formato do
   Tec.parse ({q, gab, pm}), para o Tec.build recortar cada questão da LISTA (o PDF da aula não muda; só as páginas usadas entram
   no caderno). Cada questão ganha:
     id  = 'e:' + hash do fim do enunciado (o mesmo texto em outra aula ou num PDF do TEC é reconhecido como a mesma questão)
     md  = 'ce' (Certo/Errado) | 'ae' (A–E), al = letras, gabarito pelo "Gabarito:" do comentário (reserva: tabela do fim)
     cm  = trechos do comentário do professor [[pg, y0, y1]] + cl (margem esquerda) — mostrado sob a questão depois de responder
     pre = [pg, y] início do "Texto para as próximas questões" que vale para ela (mesma prova da 1ª depois do texto) */
const Estr = {
  N(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase(); },
  /* chave de texto: últimas 120 letras/números do enunciado (sem a banca e sem as alternativas) */
  key(lines) { const L = []; for (const t of lines || []) { if (/^\s*[a-eA-E]\s?\)\s/.test(t)) break; L.push(t); } const s = this.N(L.join(' ')).replace(/[^A-Z0-9]/g, ''); return s.length >= 30 ? s.slice(-120) : null; },
  keyShort(x) { const s = this.N((x.ln || []).slice(x.cmd || 0).join(' ')).replace(/[^A-Z0-9]/g, ''); return s.length >= 8 ? s + '#' + this.N(x.banca).replace(/[^A-Z0-9]/g, '') : null; },
  /* ===== v2.40.0: a MESMA questão com textos diferentes (TEC × aula, dois cadernos do TEC, duas aulas) =====
     O TEC imprime o enunciado inteiro; a aula às vezes traz só o item, com outros símbolos (⇒/→) ou sem a tabela. Vale o FINAL do
     enunciado: o item inteiro igual (depois do "julgue o item…"), mesma prova (ano), mesmo tipo e mesmo gabarito. "Parecido" não
     serve: itens diferentes da mesma prova têm 90% do texto igual. */
  CMD: /^.*JULGUE[A-Z0-9]{0,90}?(?:ITEMSEGUINTE|ITENSSEGUINTES|QUESESEGUEM?|QUESEGUEM?|SUBSEQUENTES?|SUBSECUTIVOS?|PROXIMOITEM|PROXIMOSITENS|ASEGUIR)/,
  twOf(q, g) {
    const L = []; for (const l of q.ln || []) { const t = typeof l === 'string' ? l : l[3]; if (q.est && q.md === 'ae' && /^\s*[a-eA-E]\s?\)\s/.test(t)) break; L.push(t); }
    const raw = L.join(' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\([^()]{0,60}(?:per[ií]odo|par[aá]grafo|linhas?|\bl\.)[^()]{0,60}\)/gi, ' ').replace(/([)\]A-Z]\s?)[vV](?=\s?[(~∼¬[])/g, '$1∨');
    const ops = (x) => x.replace(/[⇒→]/g, '>').replace(/[⇔↔]/g, '=').replace(/[∧˄Λ^]/g, '&').replace(/[∨˅]/g, '|').replace(/[∼¬]/g, '~').replace(/[^>=&|~]/g, '');
    const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/PQR[VF]{24}/g, '').replace(/PQ[VF]{8}(?![VF])/g, ''), it = s.replace(this.CMD, ''), b = this.N(q.banca), y = b.match(/20\d{2}(?!.*20\d{2})/);
    const fr = raw.trim().split(/[.!?]['"”’]?\s+(?=['"“‘]?[A-Z])/).pop().toUpperCase().replace(/[^A-Z0-9]/g, ''); /* última frase */
    return { id: q.id, fr, est: !!q.est, md: q.md || 'ce', g: /^[A-E]$/.test(g || '') ? g : null, s, it, y: y ? y[0] : null, b: b.replace(/[^A-Z0-9]/g, ''), org: q.est ? (b.split(' - ')[1] || '').split('/')[0].replace(/[^A-Z0-9]/g, '') : null, op: ops(raw), key: q.est || q.c ? this.key((q.ln || []).map((l) => (typeof l === 'string' ? l : l[3]))) : null };
  },
  twSame(a, b) {
    if (a.md !== b.md || (a.g && b.g && a.g !== b.g)) return false;
    if (a.est !== b.est && a.key && a.key === b.key) return true; /* regra da v1.79 */
    const n = Math.min(a.s.length, b.s.length), L = Math.min(a.it.length, b.it.length); if (L < 25) return false;
    let k = 0; while (k < n && a.s[a.s.length - 1 - k] === b.s[b.s.length - 1 - k]) k++;
    if (a.op.length === b.op.length && a.op !== b.op && k < 200) return false; /* mesma frase, outra fórmula */
    const yr = !a.y || !b.y || a.y === b.y;
    if (a.est === b.est) return n >= 40 && ((k >= 0.95 * n && (yr || n >= 120)) || (a.est && yr && k >= 90 && k >= 0.85 * n));
    if (k >= 0.95 * L) { if (L >= 120) return true; if (!yr) return false; const e = a.est ? a : b, t = a.est ? b : a; return L >= 45 || (!!e.org && t.b.includes(e.org)); }
    return yr && !!a.g && !!b.g && k >= 55 && k >= 0.75 * L;
  },
  /* L = [{q, g}] → Map id → [ids da mesma questão] (só quem tem gêmea). As iguais terminam igual: compara só dentro do mesmo final. */
  twins(L) {
    const by = new Map(), up = new Map(), root = (x) => { while (up.get(x) !== x) x = up.get(x); return x; }, seen = new Set();
    for (const { q, g } of L) { if (seen.has(q.id)) continue; seen.add(q.id); const w = this.twOf(q, g); up.set(q.id, q.id); if (w.s.length < 25) continue; const k = w.s.slice(-24); (by.get(k) || by.set(k, []).get(k)).push(w); }
    for (const G of by.values()) for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) if (root(G[i].id) !== root(G[j].id) && this.twSame(G[i], G[j])) up.set(root(G[j].id), root(G[i].id));
    const m = new Map(), out = new Map(); for (const id of up.keys()) { const r = root(id); (m.get(r) || m.set(r, []).get(r)).push(id); }
    for (const ids of m.values()) if (ids.length > 1) for (const id of ids) out.set(id, ids); return out;
  },
  /* questões que ele já fez À MÃO no PDF das aulas da matéria ([{q, g}]): a gêmea do TEC não volta ao caderno. Aula sem escrita nem é lida. */
  async doneAll(note, onStep = () => {}) {
    const f = this.subjOf(note.id), out = []; if (!f) return out;
    for (const h of this.lessons(f)) { try {
      const n = await Store.getNote(h.id); if (!n || n.tec) continue; const c = {}; let ink = 0; for (const p of n.pages || []) { if (!p.pdf || !p.pdf.blobId) continue; c[p.pdf.blobId] = (c[p.pdf.blobId] || 0) + 1; ink += (p.elements || []).length; } if (!ink) continue;
      const blobId = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0], R = await this.read({ name: h.title || 'Aula', blobId, mat: f.name }, onStep), D = await this.doneIn(h.id, blobId, R);
      for (const [num, q] of Object.entries(R.q)) if (D.has(q.id)) out.push({ q, g: R.gab[num] || null });
    } catch (e) { logError(e, 'feitas na aula'); } }
    return out;
  },
  hash(s) { let h1 = 0x811c9dc5, h2 = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = (Math.imul(h2, 31) + c) | 0; } return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36); },
  ans(s) { const t = this.N(s); if (/ANULAD|DESATUALIZAD/.test(t)) return 'X'; if (/\b(CERTO|CERTA|CORRETO|CORRETA|VERDADEIRO)\b/.test(t)) return 'C'; if (/\b(ERRADO|ERRADA|INCORRETO|INCORRETA|FALSO)\b/.test(t)) return 'E';
    const m = t.match(/\b(?:LETRA|ITEM|ALTERNATIVA|OPCAO)\s*["“'(]?\s*([A-E])\b/) || t.match(/^\s*([A-E])\s*[.)]?\s*$/); return m ? m[1].toLowerCase() : null; }, /* letra = minúscula (C/E = Certo/Errado) */
  /* v2.43.1: questão de Português que fala do texto ("no texto", "terceiro período") e a aula trouxe só o enunciado → aviso no cartão. Vale quando a
     primeira frase que cita o texto já é o começo do enunciado (não há trecho antes dela) */
  noText(q) {
    if (!q || !q.est || q.pre || !/PORTUG|GRAMATIC/.test(this.N(q.mat + ' ' + q.ass))) return false;
    const L = []; for (const l of q.ln || []) { if (/^\s*[a-eA-E]\s?\)\s/.test(l)) break; if (/^\s*Coment[áa]rios?\b/i.test(l)) break; L.push(l); } const s = L.join(' ').replace(/[\s\u200b]+/g, ' ').trim();
    const m = s.match(/\b(?:(?:d|n|pel|a)?o (?:primeiro |segundo |terceiro |último )?texto\b(?! (?:constitucional|legal|da lei|da constitui))|(?:primeir|segund|terceir|quart|quint|sext|sétim|últim|penúltim)[oa]s? (?:par[áa]grafo|per[íi]odo|linha)|\bl(?:inhas?|\.) ?\d)/i); if (!m) return false;
    const z = s.slice(0, m.index).replace(/[“"][^”"]*(?:[”"]|$)|‘[^’]*’/g, (x) => '¤'.repeat(x.length)); /* citação não conta como começo de frase */
    let i = z.search(/[^.!?…]*$/); const k = [...z.matchAll(/[a-zà-ÿ”"](?= (?:Os?|As?|Em|N[oa]s?|Seriam?|Estariam?|Sem|Julgue|Considerando) )/g)].pop(); if (k) i = Math.max(i, k.index + 1); /* trecho sem ponto final antes do comando */
    return s.slice(0, i).replace(/(?:^|[.!?] )[^.!?]*\b[Jj]ulgue\b[^.!?]*[.!?]/g, ' ').trim().length < 25;
  },
  /* início de questão: "12. (CEBRASPE / PF - 2025) …", "3.​ CEBRASPE/ANM/2025 …", "(CEBRASPE/ANM/2025) …" (sem número) */
  START: /^(?:(\d{1,3})\s*\.[\s\u200b]*)?(\()?\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9.]{1,14})(?=[^\n]{0,70}?(?:\/|\s[-–]\s))/,
  START2: /^(\d{1,3})\s*\.[\s\u200b]*(\()\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-Za-zÀ-ÿ0-9.]{1,14}(?:\s[A-Za-zÀ-ÿ0-9.]{1,14}){0,3})(?=\s*(?:\/|[-–]\s|–))/,
  START3: /^(\d{1,3})\s*\.[\s\u200b]*\(\s*((?:19|20)\d{2})\s*(?:\/|[-–])\s*([^()]{4,110})\)\s*/, /* v2.90.0: "32. (2022/CESPE/DPE-PA /Defensor Público) …" */
  startOf(t) {
    const s = t.replace(/^[\s\u200b]+/, ''); let m = s.match(this.START), mix = false;
    { const z = s.match(/^(\d{1,3})\s*\.[\s\u200b]*\(\s*(?:quest[ãa]o\s+)?in[ée]dita[^()]{0,60}\)\s*/i); if (z) return { no: z[1], banca: 'Inédita', rest: s.slice(z[0].length), nlen: s.indexOf(z[1]) + z[1].length + 1, lead: t.length - s.length }; } /* v2.90.0 */
    { const z = s.match(this.START3); if (z) { const P = z[3].replace(/CESPE\s*\/\s*CEBRASPE/i, 'CEBRASPE').split(/\s*\/\s*|\s+[-–]\s+/).map((x) => x.trim()).filter(Boolean); return { no: z[1], banca: `${P[0]}${P[1] ? ' - ' + P.slice(1).join('/') : ''}/${z[2]}`, rest: s.slice(z[0].length), nlen: s.indexOf(z[1]) + z[1].length + 1, lead: t.length - s.length }; } }
    if (!m) { m = s.match(this.START2); mix = !!m; } /* v1.81.1: banca com minúsculas ("6. (Avança SP / …)") só com número + "(" + ano */
    if (!m || (!m[1] && !m[2])) return null;
    const i0 = m.index + m[0].length - m[3].length, head = s.slice(i0, i0 + 140); let y = head.match(/(?:19|20)\d{2}/), endY;
    if (mix && !y) return null;
    if (y) endY = i0 + head.indexOf(y[0]) + 4; else { const cp = m[2] ? head.indexOf(')') : -1; if (cp < 4 || !/\//.test(head.slice(0, cp))) return null; endY = i0 + cp; } /* v1.80.1: lista sem o ano ("(CEBRASPE/PC DF/Contador)") */
    /* v2.90.0: ano no meio ("(CEBRASPE/2025/MPE CE/Analista Ministerial/Direito)"): a banca vai até o parêntese; open = ele fecha na linha de baixo */
    let open = false, mid = null; if (y && m[2] && /^\s*\/(?!\s*ADAPTAD)/i.test(s.slice(endY))) { const cp = s.indexOf(')', endY); if (cp < 0) open = true; else if (cp - i0 < 170) { mid = y[0]; endY = cp; } }
    const ban = s.slice(i0, endY).replace(/\)\s*$/, ''), rest = s.slice(endY).replace(/^\s*\)?\s*/, '');
    const parts = (mid ? ban.replace(new RegExp('/\\s*' + mid + '\\s*/'), '/') + '/' + mid : mix ? ban.replace(/\s*–\s*/g, ' - ').replace(/^cebraspe\b/i, 'CEBRASPE') : ban).split(/\s*\/\s*|\s+[-–]\s*/).map((x) => x.trim()).filter(Boolean), banca = parts.length > 1 ? `${parts[0]} - ${parts.slice(1).join('/')}` : parts[0] || '';
    return { no: m[1] || null, banca, rest, nlen: m[1] ? s.indexOf(m[1]) + m[1].length + 1 : 0, lead: t.length - s.length, ...(open ? { open } : {}) };
  },
  isHdr(L) { return L[2] >= 25; },
  /* v2.101.2: o enunciado anuncia uma figura que vem depois dele / a questão seguinte fala de uma que veio antes */
  FIG: '(?:FIGURAS?|IMAGE(?:M|NS)|TABELAS?|GRAFICOS?|QUADROS?|DIAGRAMAS?|PLANILHAS?|ESQUEMAS?|ILUSTRAC(?:AO|OES)|TELAS?|CODIGOS?|TRECHOS?|SCRIPTS?|COMANDOS?|CONSULTAS?|MODELOS?|MAPAS?)',
  figAfter(q) { const t = this.N((q.ln || []).slice(q.cmd || 0).join(' ')); return new RegExp(this.FIG + '[^.;:]{0,60}\\b(A SEGUIR|ABAIXO|SEGUINTES?)\\b|\\b(A SEGUIR|SEGUINTES?|PROXIM[AO]S?)\\b,?[^.;:]{0,40}' + this.FIG).test(t) && !q.al.length; },
  figBefore(L) { return new RegExp(this.FIG + '[^.;:]{0,60}\\b(ACIMA|PRECEDENTES?|ANTERIOR(?:ES)?|APRESENTAD[AO]S?|MOSTRAD[AO]S?)\\b|\\b(PRECEDENTES?|ACIMA)\\b').test(this.N(L.filter(Boolean).join(' '))); },
  /* v2.101.2: códigos que eram feitos só do texto de outra questão → [banca contém, código novo] (a resposta vai junto: Tec.rebuild) */
  REN: { 'e:g6qvbgpxj8m1': [['PC-SE', 'e:8j1b58t1j64f'], ['SEFAZ', 'e:llpv9w16egjff']], 'e:1k9k1ji1yoajnv': [['', 'e:1p71a0g16wup17']], 'e:5v1sumn1o08x': [['', 'e:36eixr4gqdte']], 'e:hebbwz12wenl6': [['', 'e:19g061n5cpmyg']] },
  rename(note) { const T = note.tec, O = note.tecOut || {}; let n = 0, L = 0; for (const q of Object.values(T.q || {})) { const r = (this.REN[q.id] || []).find((x) => String(q.banca || '').includes(x[0])); if (!r) continue; if (O[q.id]) { O[r[1]] = O[q.id]; delete O[q.id]; } if (typeof StudyTimer !== 'undefined' && StudyTimer.log) for (const x of StudyTimer.log.qa || []) if (x[2] === note.id && x[8] === q.id) { x[8] = r[1]; L = 1; } q.id = r[1]; n++; } if (L) { Tec._seen = Tec._rev = null; StudyTimer.saveLog(); } if (n) Tec.reg(note); return n; },
  /* onde termina a questão de cima, em linhas de Y (null = não dá para dizer com segurança) */
  ownEnd(c, Y, j, gapAt) {
    let a = -1; for (let i = 1; i < j; i++) if (/^[a-eA-E]\s?\)\s/.test(Y[i][3]) || (/^[B-D]\s+\S/.test(Y[i][3]) || (/^E\s+\S/.test(Y[i][3]) && a >= 0 && /^D\s/.test(Y[a][3])))) a = i; /* alternativa sem parêntese ("D I, II e V."); "A" e "E" sozinhas são palavras */ let s = Math.max(1, a + 1); while (s < j && !gapAt(s)) s++; if (s >= j || j - s > 60) return null;
    const own = this.N(c.ln.slice(c.cmd || 0, c.ln.length - (Y.length - s)).join(' ')).trim(); if (!own || /\b(JULGUE|A SEGUIR|ABAIXO|SEGUINTES?)\b/.test(a < 0 ? own : '')) return null; return a >= 0 || /[.!?”"')]$/.test(own) ? s : null;
  },
  kind(t) { const n = this.N(t).replace(/[^A-Z]/g, ''); if (/^(QUESTOESCOMENTADASNAAULA|EXERCICIOSDAAULA|LISTADEEXERCICIOS|(QUESTOES|EXERCICIOS)SEMCOMENTARIOS)/.test(n)) return 'list'; if (/^(QUESTOESCOMENTADAS|(LISTADE)?QUESTOESCOMCOMENTARIOS|EXERCICIOSCOMENTADOS|QUESTOESPARAFIXACAO)/.test(n)) return 'com'; /* v2.90.0: títulos de Administrativo, Penal e Direitos Humanos */ if (/^LISTADEQUESTOES/.test(n)) return 'list'; if (/^GABARITO/.test(n)) return 'gab'; return null; },
  /* pages = [{pg, lines}] → {q, gab, pm, n}; mat/name = nome da matéria/aula para o assunto quando não há subtítulo */
  /* v1.80.2: fim da linha (x + largura do último pedaço) */
  rx(L) { const s = L[3][L[3].length - 1]; return s ? s[1] + s[2] : 0; },
  /* linha só com a banca: o recorte começa no texto; com vão grande no meio há figura/tabela ("tabela acima"), que entra também (v2.76.0) */
  bo(q, pg, L) { const e = q.end; return e[0] === pg && L[1] - e[1] > 45 ? [pg, e[1] + 3] : [pg, L[1]]; },
  /* v2.90.0: a resposta dita no comentário, para aula sem "Gabarito:" (Direitos Humanos). Só frase clara; as que se contradizem ficam sem */
  said(ct, ae) {
    const t = this.N((ct || []).join(' ')).replace(/([A-Z])(E?STA)(IN)?(CORRET|CERT|ERRAD)/g, '$1 $2 $3$4').replace(/\s+/g, ' ');
    if (ae) { const S = new Set([...t.matchAll(/ALTERNATIVA\s*["“']?([A-E])["”']?\s*,?\s*(?:E|ESTA)\s*(?:A\s*)?(?:CORRETA|CERTA|(?:A|O)?\s*(?:GABARITO|RESPOSTA))|(?:GABARITO|RESPOSTA|CORRETA)[^.]{0,30}(?:ALTERNATIVA|LETRA)\s*["“']?([A-E])(?=\b|E\b)/g)].map((m) => m[1] || m[2])); return S.size === 1 ? [...S][0].toLowerCase() : null; }
    const V = '(INCORRET|CORRET|CERT|ERRAD|FALS|VERDADEIR)[AO]', C = '(?:ASSERTIVA|AFIRMATIVA|AFIRMACAO|ITEM|QUESTAO)', R = new RegExp(`${C},?\\s*(?:PORTANTO,?\\s*)?(?:ESTA|E)?(?:,[^,.]{2,30},)?\\s*${V}|(?:ESTA|CONSIDERA-SE|E)\\s*(?:,[^,.]{2,30},)?\\s*${V}\\s+[AO]\\s+${C}`, 'g');
    const L = [...t.matchAll(R)].map((m) => [m.index, /^(CORRET|CERT|VERD)/.test(m[1] || m[2]) ? 'C' : 'E']); let S = new Set(L.map((x) => x[1])); if (S.size > 1) S = new Set(L.filter((x) => x[0] > t.length - 160).map((x) => x[1])); /* contraditório: vale a conclusão, no fim */ return S.size === 1 ? [...S][0] : null;
  },
  /* solta (v2.90.0): aula sem o título "Questões comentadas": questões numeradas em ordem, com comentário e gabarito, no meio da teoria (Português 11) ou
     no fim (Administrativo). Só é usada quando a leitura normal não acha nenhum bloco de comentadas */
  parse(pages, { name = '', mat = '', solta = 0 } = {}) {
    const pm = {}, blocks = { com: [], list: [], gab: [] }; let B = null, topic = '', hl = null, fim = false;
    const nova = (pg) => { B = { k: 'com', qs: [], pre: null, rows: [], pg, so: 1 }; blocks.com.push(B); }; if (solta) nova(0);
    const rect = (pg, L, k0 = 0, k1) => { const [t, y, h, segs] = L, at = (i) => { let sg = segs[0]; for (const s of segs) if (s[0] <= i) sg = s; const f = Math.min(1, Math.max(0, (i - sg[0]) / Math.max(1, sg[3]))); return sg[1] + sg[2] * f; }; const x1 = at(k0), x2 = at(k1 == null ? t.length : k1); return [pg, Math.round(x1 * 10) / 10, Math.round(y * 10) / 10, Math.round((x2 - x1) * 10) / 10, Math.round(h * 10) / 10]; };
    for (const { pg, lines, h: PH } of pages) {
      const H = PH || Math.max(1100, ...lines.map((L) => L[1] + L[2])), M = pm[pg] = { hb: 0, ft: H };
      /* cabeçalho (autores + "Aula NN", letra pequena no alto) e rodapé (curso, site, marca d'água, número da lista) */
      for (const L of lines) { const t = L[0].trim(); if (L[2] < 2) continue;
        if (L[1] < 75 && L[2] < 15.5) M.hb = Math.max(M.hb, L[1] + L[2]);
        if (L[1] > H * 0.82 && (/estrategiaconcursos\.com\.br/i.test(t) || /^\d{6,}\s*-\s/.test(t) || ((/^\d{1,3}$/.test(t) || (L[2] < 15.5 && /\s\d{1,3}$/.test(t))) && !lines.some((z) => z[1] > L[1] + L[2] * 0.6 && z[2] >= 15.5 && !/estrategiaconcursos\.com|^\s*\d{6,}\s*-\s|^\s*\d{1,3}\s*$/i.test(z[0])))) /* v2.76.0: com texto comum ainda abaixo não é rodapé (o "170" de uma fração cortava o "Gabarito: CERTO" da página) */) M.ft = Math.min(M.ft, L[1]); }
      /* v1.80.2: a onda roxa do cabeçalho desce ~10 un. abaixo do texto dele */
      if (M.hb) { const nx = Math.min(1e9, ...lines.filter((L) => L[2] >= 2 && L[1] >= M.hb).map((L) => L[1])); M.hb = Math.round(Math.min(M.hb + 14, nx - 2) * 10) / 10; }
      /* v1.80.2: o rodapé começa no nome do curso (linha pequena logo acima do site) e tem a corujinha à esquerda: corta antes dele */
      if (M.ft < H) { let top = M.ft; for (const L of [...lines].sort((a, b) => b[1] - a[1])) if (L[1] < top && L[1] > H * 0.82 && L[2] < 15.5 && top - (L[1] + L[2]) < 12) top = L[1];
        const body = Math.max(0, ...lines.filter((L) => L[2] >= 2 && L[1] + L[2] < top && L[1] < top - 4).map((L) => L[1] + L[2])); M.ft = Math.round(Math.max(body + 3, top - 18) * 10) / 10; }
      for (let li = 0, skip = false; li < lines.length; li++) { const L = lines[li]; if (skip) { skip = false; continue; }
        const t = L[0].trim(); if (!t || L[2] < 2 || L[1] < M.hb || L[1] >= M.ft) continue;
        if (fim) break; if (solta && this.isHdr(L)) { if (this.kind(t) === 'list' || this.kind(t) === 'gab') { fim = true; break; } M.hx = L[1] + L[2]; topic = /COMPILADO|JURISPRUD|SUMULA|RESUMO|CONSIDERACOES|REFERENCIAS|QUEST|EXERCICIO|DISPOSITIVOS|LEGISLACAO|INDICE/.test(this.N(t)) ? '' /* não é assunto */ : t.length < 60 ? t[0] + t.slice(1).toLowerCase() : topic; B.pre = null; continue; }
        if (this.isHdr(L)) { const k = this.kind(t);
          if (k) { M.hx = L[1] + L[2]; hl = [pg, L[1] + L[2]]; topic = ''; B = { k, qs: [], pre: null, rows: [], pg }; blocks[k].push(B); continue; }
          if (hl && hl[0] === pg && L[1] - hl[1] < 20) { M.hx = hl[1] = L[1] + L[2]; continue; } /* v1.80.1: 2ª linha do título ("… – CEBRASPE") */
          if (!B || B.k === 'gab') { M.hx = L[1] + L[2]; topic = ''; B = null; continue; } /* capítulo de teoria */
        } /* letra grande dentro das questões (tabela no comentário): texto comum */
        if (!B) continue;
        if (L[2] >= 21 && L[2] < 25) { M.hx = L[1] + L[2]; if (solta) continue; if (B.k === 'list' && /^GABARITO$/.test(this.N(t).replace(/[^A-Z]/g, ''))) { B = { k: 'gab', qs: [], pre: null, rows: [], pg }; blocks.gab.push(B); topic = ''; continue; } /* v2.90.0 */
          if (/^(CESPE|CEBRASPE|CESPE ?\/ ?CEBRASPE|FCC|FGV|VUNESP|INEDITAS?|OUTRAS BANCAS)$/.test(this.N(t).trim())) { B.pre = null; continue; } /* a banca não é o assunto */
          const jt = this._tp; topic = jt && jt[0] === pg && jt[3] === B && L[1] - jt[1] < 1.4 * L[2] && Math.abs(jt[2] - L[2]) < 1 && (/^[a-zà-ú]/.test(t) || /\s(?:de|da|do|das|dos|e|ou|em|para|com)$/i.test(topic)) ? topic + ' ' + t : t; this._tp = [pg, L[1], L[2], B]; /* assunto em duas linhas */ if (B.k === 'gab') B.rows.push({ sub: t }); B.pre = null; continue; } /* subtítulo do tema */
        if (B.k === 'gab') { B.rows.push({ pg, L }); continue; }
        const cur = B.qs[B.qs.length - 1], nx = lines[li + 1]; let st = this.startOf(t);
        if (!st && nx && /^\d{1,3}\s*\.[\s\u200b]*\(/.test(t) && !/\)/.test(t) && nx[1] - L[1] < 2.2 * L[2]) { st = this.startOf(t + ' ' + nx[0].trim()); if (st) skip = true; } /* v1.80.1: banca quebrada em 2 linhas ("…Suprimento de Ben" / "Serviços/2024) A …") */
        if (st && st.open && nx && nx[1] - L[1] < 2.6 * L[2] && nx[0].indexOf(')') >= 0 && nx[0].indexOf(')') < 90) { const s2 = this.startOf(t + ' ' + nx[0].trim()); if (s2 && !s2.open) { st = s2; skip = true; } } /* v2.90.0 */
        const nt = this.N(t.replace(/^[\s\u200b]*\([^)]{2,40}\)\s*/, '')).replace(/[^A-Z]/g, ''); /* v2.48.1: "(PF/2018) Texto para as próximas questões" virava uma questão e a seguinte ficava sem o texto */
        if (/^TEXTOS?PARAAS?PROXIMAS?QUEST[OA]/.test(nt) || /^TEXTOS?PARAAS?QUEST(OES|AO)/.test(nt)) { if (cur) { if (!st && B.k === 'list' && !cur.closed && !/^TEXTOPARA(AS?PROXIMAS?QUESTO|ASQUESTOES)/.test(nt)) cur.ox = [t]; cur.closed = 1; } B.pre = { at: [pg, L[1]], banca: null }; continue; } /* ox: até a v2.48.0 este texto ia grudado na questão de cima e entrava no id dela; guardado só para o id não mudar (as respostas ficam) */
        if (solta && st && st.no === "1" && cur && cur.gt) nova(pg); /* a numeração recomeça a cada capítulo */
        const cur0 = solta ? B.qs[B.qs.length - 1] : cur, seq = !solta || (st && st.no && (!cur0 || (+st.no > +cur0.no && +st.no <= +cur0.no + 5)));
        const can = st && seq && (B.k === 'list' || !cur0 || cur0.gt || (st.no && cur0.no && +st.no === +cur0.no + 1));
        if (can) {
          if (cur0) cur0.closed = 1;
          const q = { bOnly: !String(st.rest || '').trim() && !skip ? 1 : 0 /* v1.84: linha só com a banca ("1. CEBRASPE / PF / 2018"): o recorte começa na linha seguinte */, no: st.no, banca: st.banca, ass: topic || name, ln: st.rest ? [st.rest] : [], lp: st.rest ? [skip ? [pg, nx[1], nx[2], st.rest] : [pg, L[1], L[2], st.rest]] : [] /* v1.82: posição de cada linha do enunciado (enunciados iguais) */, start: [pg, L[1]], end: [pg, L[1] + L[2]], x: L[3][0][1], rx: this.rx(L), al: [], pg0: pg, ly: [[pg, L[1], L[2], '', L[3][0][1], this.rx(L)]] };
          if (B.k === 'list' && cur && cur.ly && cur.ly.length > 1) { /* v1.80.1: "Julgue o item a seguir…" logo antes do número é da questão nova (vão grande antes dele, colado no número) */
            const Y = cur.ly; let j = Y.length - 1; const tail = Y[j], gapAt = (a) => Y[a - 1][0] !== Y[a][0] || Y[a][1] - (Y[a - 1][1] + Y[a - 1][2]) > 0.9 * L[2] /* v2.9.1: 1,2 → 0,9 (linha em branco do 03 Informática = 1,15) */;
            const g0 = tail[0] === pg ? L[1] - (tail[1] + tail[2]) : 0, prevPg = tail[0] === pg - 1 && L[1] - M.hb < 3.5 * L[2];
            if ((tail[0] === pg && g0 < 1.6 * L[2]) || prevPg) { while (j > 1 && !gapAt(j)) j--;
              let n = Y.length - j, first = this.N(Y[j][3]); const last = this.N(Y.slice(Math.max(j, Y.length - 2)).map((v) => v[3]).join(' ')) /* v2.76.0: só do trecho que mudaria de questão ("…julgue o item." + item: o item ia para a questão seguinte) */, close = prevPg || g0 < 0.9 * L[2];
              const last0 = this.N(Y.slice(-2).map((v) => v[3]).join(' ')); const cmdRe = /^(JULGUE|ASSINALE|CONSIDERANDO|COM RELACAO|COM REFERENCIA|A RESPEITO|ACERCA|EM RELACAO|RELATIVAMENTE|NO QUE|TENDO EM VISTA|COM BASE|QUANTO|SOBRE|NO TOCANTE|A PARTIR|TEXTO|RESPONDA|INDIQUE|MARQUE|CONSIDERE)/;
              /* v2.9.1: "Com referência a essa situação hipotética, julgue o próximo item." com um vão maior antes do número também é comando da
                 questão nova (antes ficava na anterior junto com o texto do caso — DPDF/2022 × PETROBRAS/2022 em "03 Informática") */
              const cmd = (close || (n <= 2 && /\bJULGUE\b/.test(first))) && n <= 3 && cmdRe.test(first);
              if (cmd && j > 1 && /SITUACAO HIPOTETICA|ESSA SITUACAO|NESSA SITUACAO|DESSA SITUACAO|ESSE CASO|O TEXTO|TEXTO ACIMA|PRECEDENTE/.test(first)) { /* o comando se refere ao caso: o parágrafo do caso (antes de um vão) também vai para a questão nova */
                let j2 = j - 1; while (j2 > 1 && !gapAt(j2)) j2--; if (j2 >= 1 && gapAt(j2) && j - j2 <= 30 && !Y.slice(j2, j).some((v) => /^[a-eA-E]\s?\)\s/.test(v[3]))) { j = j2; n = Y.length - j; } }
              const cas = (close || /\bJULGUE\b.*\b(PROXIMOS?|ITENS?|A SEGUIR)\b/.test(last)) && !cmd && n <= 30 && /\b(JULGUE|ASSINALE|RESPONDA|MARQUE|INDIQUE)\b/.test(last) && !/^[A-E]\s?\)/.test(first); /* v2.9.1: "…julgue o próximo item." com vão um pouco maior antes do número também é do caso da questão nova */ /* texto do caso ("Determinada empresa…" + "julgue os itens a seguir") antes do número */
              if (!cmd && !cas && j >= 1 && gapAt(j) && (close || /\bJULGUE\b.*\b(PROXIMOS?|ITENS?|A SEGUIR)\b/.test(last0)) && n <= 30 && /\b(JULGUE|ASSINALE|RESPONDA|MARQUE|INDIQUE)\b/.test(last0) && !/^[A-E]\s?\)/.test(first)) cur.idn = n; /* v2.76.0: até a v2.75 estas linhas saíam da questão e do id dela; o id continua o mesmo (as respostas e o lugar no caderno ficam) */
              /* v1.84: tabela/texto do caso SEM "julgue" ("A tabela a seguir representa…", linhas de valores) logo antes de uma questão que se refere a ele ("Nessa situação…", "as informações acima") */
              const nq = this.N([st.rest, ...lines.slice(li + 1, li + 3).map((l) => l[0])].join(' ')), refs = /\b(ACIMA|PRECEDENTES?|NESSA SITUACAO|NESSE CASO|NESSA HIPOTESE|DESSA SITUACAO|A TABELA|O QUADRO|O BALANCETE|AS INFORMACOES|OS DADOS|ESSES DADOS|ESSAS INFORMACOES)\b/.test(nq);
              let ctx = false; if (!cmd && !cas && refs && j >= 1 && gapAt(j)) { const noAlt = (a) => !Y.slice(a).some((v) => /^[a-eA-E]\s?\)\s/.test(v[3])), numy = Y.slice(j).filter((v) => /\d[\d.,]*\s*$/.test(v[3])).length;
                ctx = n <= 40 && noAlt(j) && (/\b(A SEGUIR|ABAIXO)\b/.test(first) || numy >= Math.max(1, Math.ceil(n * 0.5)));
                if (ctx && j > 1) { let j2 = j - 1; while (j2 > 1 && !gapAt(j2)) j2--; if (j - j2 <= 2 && gapAt(j2) && /\b(A SEGUIR|ABAIXO|SEGUINTES?)\b/.test(this.N(Y[j2][3]))) { j = j2; n = Y.length - j; first = this.N(Y[j][3]); } } } /* o título da tabela, separado dela por um vão */
              /* v2.101.2 (relato de 01/01/2027: "4, 5 e 6 vieram erradas"): caso de vários parágrafos ("Paulo recebeu a seguinte mensagem… Assunto… Oi!…"): só o último ia
                 para a questão nova, o resto ficava colado na de cima. Agora volta até onde a de cima termina: depois da última alternativa ou do item já completo */
              if (j > 1 && gapAt(j) && (cas || (cmd && /\b(SITUACAO|CASO|TEXTO|MENSAGEM|PRECEDENTE)\b/.test(first)))) { const s0 = this.ownEnd(cur, Y, j, gapAt); if (s0 && s0 < j) { const ox = Y.slice(s0, j).map((v) => v[3]); if (this.N(ox.join(' ')).replace(/[^A-Z0-9]/g, '').length < 120) cur.ox = ox; /* senão o código era feito só do texto alheio (o de duas questões diferentes saía igual): passa a ser o do item */ j = s0; n = Y.length - j; } }
              if (j >= 1 && gapAt(j) && (cmd || cas || ctx)) { const prv = Y[j - 1], mv = Y.splice(j); cur.ln.splice(cur.ln.length - mv.length); if (cur.lp) cur.lp.splice(Math.max(0, cur.lp.length - mv.length)); cur.end = [prv[0], prv[1] + prv[2]]; q.ln.unshift(...mv.map((v) => v[3])); q.lp.unshift(...mv.map((v) => [v[0], v[1], v[2], v[3]])); q.cmd = mv.length; q.start = [mv[0][0], mv[0][1]]; q.x = Math.min(q.x, ...mv.map((v) => v[4])); q.rx = Math.max(q.rx, ...mv.map((v) => v[5] || 0));
                if (ctx) { q.ctxAt = q.start; q.ctxB = st.banca; } if (/\bITENS\b/.test(last)) B.pre = { at: q.start, banca: null }; }
              else if (cur.ctxAt && cur.ctxB === st.banca && refs && /^(NESSA|NESSE|NESTA|NESTE|COM BASE|CONSIDERANDO|DE ACORDO|A PARTIR|AINDA|EM RELACAO)/.test(nq)) { cur.pre = cur.pre || cur.ctxAt; q.pre = cur.ctxAt; q.ctxAt = cur.ctxAt; q.ctxB = st.banca; } } } /* v1.84: a seguinte que também fala "nessa situação" usa a mesma tabela (vira grupo) */ /* "julgue os itens": vale também para as seguintes da mesma prova */
          q.nr = st.no ? rect(pg, L, 0, st.lead + st.nlen) : (() => { const x = L[3][0][1], x0 = Math.max(x - 34, Math.min(x - 15, ...lines.filter((l) => l[2] >= 2 && l[1] >= M.hb && l[1] < M.ft && l[3][0]).map((l) => l[3][0][1] - 2))); return [pg, Math.round(x0 * 10) / 10, Math.round(L[1] * 10) / 10, Math.round((x - 0.5 - x0) * 10) / 10, Math.round(L[2] * 10) / 10]; })(); /* sem número no texto: o número desenhado à esquerda é coberto (v1.82: da margem até o texto — "10." tem 2 algarismos) */ /* sem número no texto: o número desenhado à esquerda é coberto */
          if (skip) { q.end = [pg, nx[1] + nx[2]]; q.ly.push([pg, nx[1], nx[2], '', nx[3][0][1], this.rx(nx)]); q.rx = Math.max(q.rx, this.rx(nx)); }
          { const pv = B.qs[B.qs.length - 1]; let gap = pv && pv.end[0] === pg ? q.start[1] - pv.end[1] : L[1] - Math.max(M.hb, M.hx || 0);
            /* v2.101.2: "A rede mostrada na figura a seguir…": a figura vem depois do enunciado e é dele; ia para a questão seguinte */
            if (pv && B.k === 'list' && !B.pre && this.figAfter(pv) && !this.figBefore([st.rest, ...lines.slice(li + 1, li + 8).map((l) => l[0])])) { if (pv.end[0] === pg) { if (gap > 62) { pv.end = [pg, q.start[1] - 10]; pv.fg = 1; gap = 0; } } else if (pv.end[0] === pg - 1 && q.start[0] === pg) { const hb = Math.max(M.hb, M.hx || 0), P0 = pm[pg - 1]; if (q.start[1] - hb > 60) { pv.end = [pg, q.start[1] - 10]; pv.fg = 1; gap = 0; } else if (P0 && P0.ft - pv.end[1] > 90) { pv.end = [pg - 1, P0.ft - 4]; pv.fg = 1; } } }
            if (B.k === 'list' && gap > 110) { q.pre = [pg, Math.round((pv && pv.end[0] === pg ? pv.end[1] + 4 : Math.max(M.hb, M.hx || 0) + (M.hx ? 10 : 2)) * 10) / 10]; /* v1.84: começa depois do título "LISTA DE QUESTÕES" (+10: o fundo da faixa passa do texto) */
            if (!B.pre && /\bITENS\b|PROXIMAS QUESTOES|QUESTOES SEGUINTES|PROXIMOS/.test(this.N((B.orph || []).join(' ')))) B.pre = { at: q.pre, banca: null }; } } /* v1.84: "julgue os próximos itens" antes da 1ª questão do bloco: o texto vale para as seguintes da mesma prova */ B.orph = []; /* figura antes do enunciado ("figura precedente") */
          if (B.pre) { if (B.pre.banca == null) B.pre.banca = st.banca; if (B.pre.banca === st.banca) { q.pre = B.pre.at; if (B.pre.x < q.x) q.x = B.pre.x; } else B.pre = null; }
          B.qs.push(q); continue;
        }
        if (!cur || cur.closed && B.k === 'list') { if (cur && cur.ox) cur.ox.push(t); if (B.k === 'list') { (B.orph = B.orph || []).push(t); if (B.orph.length > 3) B.orph.shift(); } if (B.pre && B.k === 'list') { if (L[3][0]) B.pre.x = Math.min(B.pre.x || 1e9, L[3][0][1]); continue; } /* v1.82: margem esquerda do texto comum (não cortar o começo das linhas) */ if (!cur) continue; }
        if (B.k === 'list') { if (cur.closed) continue; if (cur.bOnly === 1) cur.bOnly = this.bo(cur, pg, L); const pe = cur.end; cur.ln.push(t); if (cur.lp) cur.lp.push([pg, L[1], L[2], t]); if (cur.ly) cur.ly.push([pg, L[1], L[2], t, L[3][0][1], this.rx(L)]); cur.end = [pg, L[1] + L[2]]; cur.x = Math.min(cur.x, L[3][0][1]); cur.rx = Math.max(cur.rx || 0, this.rx(L)); const a = t.match(/^([a-eA-E])\s?\)\s/); if (a) { cur.al.push(a[1].toUpperCase()); if (/^[cC]\s?\)\s*Cert/.test(t) || /^[eE]\s?\)\s*Errad/.test(t)) { cur.ceA = (cur.ceA || 0) + 1; if (!cur.ceCut) cur.ceCut = pe; } } continue; } /* v1.81.2: "C) Certo. / E) Errado." = Certo/Errado */
        /* comentadas: enunciado até "Comentário(s)"; comentário até "Gabarito: …" (inclusive) */
        if (cur.gt) continue;
        { const A = cur.all || (cur.all = [[cur.start[0], cur.start[1] - 2, cur.end[1]]]), sa = A[A.length - 1]; if (sa[0] === pg) sa[2] = L[1] + L[2]; else A.push([pg, L[1] - 2, L[1] + L[2]]); cur.al0 = Math.min(cur.al0 || 1e9, L[3][0][1], cur.x); } /* sem "Comentários:", mostra a questão comentada inteira */
        if (cur.cm) (cur.ct = cur.ct || []).push(t);
        if (!cur.cm && /^COMENTARIOS?(\s+COMPLETOS?)?\s*:?/.test(this.N(t))) { if (cur.end[0] === pg && L[1] - cur.end[1] > 62 && this.figAfter(cur)) { cur.end = [pg, L[1] - 8]; cur.fg = 1; } cur.cm = [[pg, L[1] - 2, L[1] + L[2]]]; cur.cl = L[3][0][1]; cur.ct = [t.replace(/^\s*coment[áa]rios?\s*:?/i, '')]; continue; }
        if (!cur.cm) { cur.ln.push(t); cur.lp.push([pg, L[1], L[2], t]); cur.ly.push([pg, L[1], L[2], t, L[3][0][1], this.rx(L)]); if (cur.bOnly === 1) cur.bOnly = this.bo(cur, pg, L); cur.end = [pg, L[1] + L[2]]; cur.x = Math.min(cur.x, L[3][0][1]); cur.rx = Math.max(cur.rx || 0, this.rx(L)); const a = t.match(/^([a-eA-E])\s?\)\s/); if (a) cur.al.push(a[1].toUpperCase()); continue; } /* v2.40.6: posição do enunciado também na comentada (ver `full`) */
        const sp = cur.cm[cur.cm.length - 1]; if (sp[0] === pg) sp[2] = L[1] + L[2]; else cur.cm.push([pg, L[1] - 2, L[1] + L[2]]); cur.cl = Math.min(cur.cl, L[3][0][1]);
        const g = t.match(/^\s*Gabarito\s*:\s*(.+)$/i); if (g) { cur.gt = g[1]; cur.g = this.ans(g[1]); }
      }
    }
    if (!solta && !blocks.com.some((b) => b.qs.length)) { /* sem comentadas: procura soltas; valem com pelo menos 5 respondidas */
      const R = this.parse(pages, { name, mat, solta: 1 }); if (R.so.reduce((n, b) => n + b.qs.length, 0) >= 5) blocks.com = R.so;
    }
    if (solta) return { so: blocks.com.map((b) => ({ ...b, qs: b.qs.filter((x) => x.gt && x.g && x.ln.length) })).filter((b) => b.qs.length) };
    /* gabarito da tabela do fim: numerado ("12. LETRA B") ou em colunas sem número (lidas coluna por coluna) */
    const tab = (G) => { if (!G) return null; const num = {}, seq = []; let cols = null;
      const flush = () => { if (!cols) return; cols.sort((a, b) => a.x - b.x); for (const c of cols) seq.push(...c.v); cols = null; };
      let hz = null;
      for (const r of G.rows) { if (r.sub) { flush(); continue; } const [t, , , segs] = r.L; let hit = 0;
        /* v2.90.0: deitada: uma linha de números e, embaixo, a das respostas ("01 02 03" / "C E C") */
        if (/^\s*\d{1,3}(\s+\d{1,3})+\s*$/.test(t)) { hz = t.trim().split(/\s+/).map((x) => String(+x)); continue; } if (hz) { const A = t.trim().split(/\s+/), H = hz; hz = null; if (A.length === H.length && A.every((x) => /^[A-EX]$/i.test(x))) { A.forEach((x, k) => { num[H[k]] = this.ans(x); }); continue; } }
        for (const m of t.matchAll(/(\d{1,3})\s*\.[\s​]*(LETRA\s+[A-E]|CERT[OA]|(?:IN)?CORRET[OA]|ERRAD[OA]|ANULADA|DESATUALIZADA|[A-E](?=\s|$))/gi)) { num[m[1]] = this.ans(m[2]); hit++; }
        if (!hit) { const AW = '(LETRA\\s+[A-E]|CERT[OA]|CORRET[OA]|ERRAD[OA]|ANULADA|DESATUALIZADA|[A-E])'; if (new RegExp('^(\\s*\\d{1,3}\\s*[.)–-]?\\s+' + AW + '(?=\\s|$))+\\s*$', 'i').test(t)) for (const m of t.matchAll(new RegExp('(\\d{1,3})\\s*[.)–-]?\\s+' + AW + '(?=\\s|$)', 'gi'))) { num[m[1]] = this.ans(m[2]); hit++; } } /* v1.80.1: "1 CERTO", "7 C" */
        if (hit) continue;
        for (const m of t.matchAll(/LETRA\s+[A-E]|CERT[OA]|CORRET[OA]|ERRAD[OA]|ANULADA/gi)) { let sg = segs[0]; for (const s of segs) if (s[0] <= m.index) sg = s; const f = Math.min(1, Math.max(0, (m.index - sg[0]) / Math.max(1, sg[3]))), x = sg[1] + sg[2] * f;
          cols = cols || []; let c = cols.find((c2) => Math.abs(c2.x - x) < 90); if (!c) cols.push(c = { x, v: [] }); c.v.push(this.ans(m[0])); } }
      flush(); return { num, seq }; };
    const q = {}, gab = {}, kIds = new Set(); let n = 0;
    const memo = (f) => { const M = new WeakMap(); return (x) => { let v = M.get(x); if (v == null) M.set(x, v = f(x)); return v; }; }; /* cada uma é comparada com todas: calcula uma vez só */
    const kOf = memo((x) => this.N((x.ln || []).join(' ')).replace(/[^A-Z0-9]/g, '').slice(0, 60)), kE = memo((x) => this.key((x.ln || []).slice(x.cmd || 0)) || '');
    const same = (c, x) => kOf(c) === kOf(x) || (kE(x) && kE(c) === kE(x)); /* v1.80.1: começo OU fim do enunciado (o comando "Julgue…" antes do número só está na lista) */
    /* v2.40.6: a lista do fim às vezes vem sem o final do enunciado (relatório 23/12: "Nesse caso, considera-se crime…" sem a frase a julgar) ou
       sem as alternativas, e a comentada tem tudo. Se a comentada é o texto da lista + mais alguma coisa, o recorte sai dela (id continua o da lista) */
    const nz = (t) => this.N(t).replace(/[^A-Z0-9]/g, ''), foot = (t) => /^\s*(\d{1,4}|\d{6,}\s*-.*|(www\.)?estrategiaconcursos\.com.*|pol[ií]cia federal(\s*[-(].*)?|no[çc][õo]es de .*\d*)\s*$/i.test(t);
    const full = (x, c) => { if (!c || !c.cm || c.gt == null || c.lp.length !== c.ln.length) return null; const a = nz(x.ln.filter((t) => !foot(t)).join(' ')); if (a.length < 25) return null;
      const lp = c.lp.filter((v) => !foot(v[3])), L = lp.map((v) => v[3]), e = L.length; let k = 0, h = ''; while (k < L.length && h.length < a.length) h += nz(L[k++]); /* k = 1ª linha a mais (o resto pode começar no meio da linha) */
      if (!h.startsWith(a) || h.length - a.length + nz(L.slice(k).join(' ')).length < 15 || L.slice(k).some((t) => this.startOf(t) || /\([A-Z]{3,}[^)]{2,60}(19|20)\d{2}\)/.test(t))) return null; /* outra questão grudada */
      const z = lp[e - 1]; return { ...c, ln: L, lp, end: [z[0], z[1] + z[2]], ly: (c.ly || []).filter((v) => !foot(v[3])), xk: k }; }; /* sem as linhas do rodapé, o recorte pula o fim da página (q.br) */
    /* v2.90.0: comentadas sem lista correspondente (a aula não repetiu aquele bloco sem os comentários): entram pela própria comentada, na ordem das páginas */
    const all = blocks.com.flatMap((b) => b.qs), used = new Set(), KC = new Map(); for (const y of all) { const k = kOf(y), e = kE(y); for (const z of [k, e]) if (z) (KC.get(z) || KC.set(z, []).get(z)).push(y); }
    /* v2.90.0: itens do mesmo enunciado começam iguais ("…julgue os próximos itens"): entre as candidatas, a de fim mais parecido; empate = a primeira */
    const tri = memo((y) => ((t) => { const S = new Set(); for (let i = 0; i + 4 <= t.length; i++) S.add(t.slice(i, i + 4)); return S; })(this.N((y.ln || []).join(' ').replace(/Gabarito:.*$/i, '')).replace(/[^A-Z0-9]/g, '').slice(-120)));
    const best = (x, L, min = 0) => { if (L.length < 2 && !min) return L[0] || null; /* min: em outro bloco, só com o fim batendo; no mesmo bloco, o número igual conta a favor */ const a = tri(x); let b = null, m = -1; for (const y of L) { let k = 0; for (const t of tri(y)) if (a.has(t)) k++; k = k / Math.max(1, a.size) + (kE(x) && kE(x) === kE(y) ? 1 : 0) + (!min && x.no && x.no === y.no ? 0.35 : 0); if (k > m + 0.05) { m = k; b = y; } } return m >= min ? b : null; };
    const far = (x) => { const S = new Set(); for (const z of [kOf(x), kE(x)]) if (z) for (const y of KC.get(z) || []) if (!used.has(y)) S.add(y); return best(x, [...S], 0.5); };
    /* quantidades iguais: pela ordem, como sempre. Diferentes: a tabela que vem entre esta lista e a próxima, ou a única com o mesmo tanto de respostas; sem certeza, nenhuma */
    const nL = blocks.list.length, tabOf = (b, i) => { if (blocks.gab.length === nL) return tab(blocks.gab[i]); const nx = blocks.list[i + 1], A = blocks.gab.filter((g) => g.pg >= b.pg && (!nx || g.pg < nx.pg)); if (A.length === 1) return tab(A[0]); const S = blocks.gab.map(tab).filter((x) => (Object.keys(x.num).length || x.seq.length) === b.qs.length); return S.length === 1 ? S[0] : null; };
    const LS = blocks.list.map((b, i) => ({ b, T: tabOf(b, i), CB: blocks.com[i] })), hit = new Set(); for (const { b } of LS) for (const x of b.qs) { const y = far(x); if (y) hit.add(y); }
    for (const b of blocks.com) { const Q = b.qs.filter((x) => x.gt && x.g && x.ln.length); if (Q.length && !b.qs.some((x) => hit.has(x))) LS.push({ b: { k: 'list', pg: b.pg, qs: Q }, T: null, CB: { qs: Q } }); } LS.sort((x, y) => (x.b.pg || 0) - (y.b.pg || 0));
    LS.forEach(({ b: LB, T, CB }) => {
      LB.qs.forEach((x, i) => {
        if (!x.ln.length) return;
        let c = CB && CB.qs[i]; if (c) { const L = CB.qs.filter((y) => !used.has(y) && same(y, x)); if (L.includes(c)) L.unshift(...L.splice(L.indexOf(c), 1)); c = best(x, L); }
        /* v2.76.0: um é o começo do outro ("…N > 210." × "…N > 210. Para a próxima questão, utilizar o enunciado anterior."), na mesma prova */
        if (!c && CB) { const a = nz(x.ln.join(' ')), pre = (y) => { if (!y || used.has(y) || y.banca !== x.banca) return false; const b = nz(y.ln.join(' ')), n = Math.min(a.length, b.length); return n >= 10 && a.slice(0, n) === b.slice(0, n); }; c = pre(CB.qs[i]) ? CB.qs[i] : CB.qs.find(pre) || null; }
        if (!c) c = far(x); /* v2.90.0: em outro bloco (um bloco a mais desencontrava todos os seguintes) */
        if (c) used.add(c);
        let g = c && c.g; if (!g && c && c.cm) g = this.said(c.ct, x.al.length >= 2); /* antes da tabela: em Legislação 03 a tabela está errada e o comentário não */ if (!g && T && x.no) g = T.num[x.no] || null; if (!g && T) g = T.seq[i] || (!LB.qs.some((y) => y.no) && Object.keys(T.num).length === LB.qs.length && T.num[i + 1]) || null; /* v2.76.0: lista sem números, tabela numerada: pela posição */
        const kn = this.key([...x.ln.slice(x.cmd || 0), ...(x.ox || [])]) || this.keyShort(x), k0 = x.idn && this.key(x.ln.slice(x.cmd || 0, -x.idn)), k = k0 && !kIds.has(k0) ? k0 : kn; if (!k) return; kIds.add(k); /* v1.84: enunciado curto ("Os saldos devedores somam R$ 89 mil.") não some */ /* sem o comando "Julgue…" (o mesmo id da v1.79 e da comentada) */
        const lst = x, fu = full(x, c); if (fu) x = { ...fu, no: lst.no, ass: lst.ass, cmd: 0, pre: null, ceA: 0, fromCom: 1 };
        const ceA = x.ceA === 2 && x.al.join('') === 'CE'; if (ceA && g) g = g.toUpperCase(); /* v1.81.2: alternativas C) Certo / E) Errado */
        const md = !ceA && (x.al.length >= 2 || /^[a-e]$/.test(g || '')) ? 'ae' : 'ce', mx = Math.max(4, ...x.al.map((a) => a.charCodeAt(0) - 65)), al = md === 'ae' ? 'ABCDE'.slice(0, Math.min(5, mx + 1)).split('') : null;
        if (md === 'ae') g = /^[a-e]$/.test(g || '') ? g.toUpperCase() : g === 'X' ? 'X' : null; else if (!/^[CEX]$/.test(g || '')) g = null;
        const num = String(++n);
        q[num] = { id: 'e:' + this.hash(k), banca: x.banca, mat: mat || name, ass: x.ass || name, c: null, e: null, nr: x.nr, top: [x.start[0], x.start[1]], end: ceA && x.ceCut ? [x.ceCut[0], Math.round(x.ceCut[1] * 10) / 10] : [x.end[0], Math.round(x.end[1] * 10) / 10], ln: x.ln.slice(), md, al, x: Math.round(x.x * 10) / 10, rx: Math.round((x.rx || 0) * 10) / 10, est: 1 }; if (x.fromCom) q[num].fc = x.xk;
        { const R = (a, b) => { const o = []; for (let p = a[0]; p <= b[0]; p++) o.push([p, p === a[0] ? a[1] - 4 : 0, p === b[0] ? b[1] + 4 : 1e5]); return o; }; /* v1.80: onde a escrita do usuário na aula marca a questão como feita (lista + enunciado da comentada) */
          const rg = R(lst.start, lst.end); if (c) rg.push(...(c.cm ? R(c.start, [c.cm[0][0], c.cm[0][1]]) : (c.all || []).map((s) => [s[0], s[1] - 2, s[2] + 4]))); q[num].rg = rg.map((s) => s.map((v) => Math.round(v))); }
        { const r1 = (v) => Math.round(v * 10) / 10; /* v1.82: linhas com posição (só se batem 1 a 1 com o texto) e o 1º/último texto de cada página da questão (sem vão na troca de página) */
          if (x.lp && x.lp.length === x.ln.length && x.lp.every((l, i) => l[3] === x.ln[i])) q[num].lp = x.lp.map((l) => [l[0], r1(l[1]), r1(l[2])]);
          const br = {}; for (const l of [...(x.ly || []), ...(x.lp || [])]) if (l[2] && l[0] >= x.start[0] && l[0] <= q[num].end[0]) { const b = br[l[0]] || (br[l[0]] = [1e9, 0]); b[0] = Math.min(b[0], l[1]); b[1] = Math.max(b[1], l[1] + l[2]); }
          for (const k of Object.keys(br)) br[k] = [r1(br[k][0]), r1(br[k][1])]; if (Object.keys(br).length > 1) q[num].br = br; }
        if (x.pre) q[num].pre = x.pre; else if (Array.isArray(x.bOnly) && !x.cmd) q[num].sk = x.bOnly.map((v) => Math.round(v * 10) / 10); { const cm = c && (c.cm || c.all); if (cm) { q[num].cm = cm.map((s) => s.map((v) => Math.round(v * 10) / 10)); q[num].cl = c.cm ? c.cl : c.al0; } }
        gab[num] = g || null;
      });
    });
    return { q, gab, pm, gb: null, blocks: { com: blocks.com.length, list: blocks.list.length, gab: blocks.gab.length } };
  },

  /* lê o texto da aula (PdfFind.readPage: guarda o texto lido no aparelho, a 2ª vez é rápida) e monta as questões */
  _pc: new Map(),
  async read(S0, onStep = () => {}) {
    const ck = S0.blobId + '|' + (S0.mat || '') + '|' + S0.name; if (this._pc.has(ck)) return this._pc.get(ck);
    const doc = await PdfCache.doc(S0.blobId), pages = [];
    for (let i = 0; i < doc.numPages; i++) { if (i % 10 === 0) onStep(`Lendo a aula ${S0.name}: página ${i + 1} de ${doc.numPages}`); let lines; try { lines = await PdfFind.readPage({ blobId: S0.blobId, index: i }); } catch (_) { lines = []; } pages.push({ pg: i, lines }); }
    try { await PdfFind.save(S0.blobId); } catch (_) {}
    const R = this.parse(pages, { name: S0.name, mat: S0.mat }); this._pc.set(ck, R); return R;
  },
  /* pasta-matéria da nota (ou null) */
  subjOf(noteId) { const h = Store.heads[noteId], ch = h && h.folderId ? Store.folderChain(h.folderId) || [] : []; for (let i = ch.length - 1; i >= 0; i--) if (ch[i].subject) return ch[i]; return null; },
  /* aulas candidatas: notas com PDF dentro da pasta (e subpastas), menos os cadernos */
  lessons(f) { const ids = new Set([f.id, ...(typeof Library !== 'undefined' ? Library.descendants(f.id).map((x) => x.id) : [])]);
    return Object.values(Store.heads).filter((h) => h.hasPdf && !h.qb && ids.has(h.folderId) && !h.trashed).sort((a, b) => String(a.title).localeCompare(String(b.title), 'pt', { numeric: true })); },
  /* v2.87.1: aula simplificada = só leitura (pelo nome); as questões vêm da completa de mesmo número na mesma pasta */
  simp(t) { return /\bsimplif/i.test(String(t || '')); },
  /* v2.102.0 (01/01/2027: "decide isso por mim"): com as duas versões na pasta, lê-se a completa; só estas ficam na simplificada (o porquê: docs/leitor.md) */
  SIMP: { 'Contabilidade/12': 1 },
  short(h) { const f = Store.folders.find((x) => x.id === h.folderId); return !!(f && this.SIMP[f.name + '/' + Shelf.num(h.title)]); },
  /* v2.88.0 (pedido de 31/12: a aula 12 de Português "é só de questões… separar isso para eu adicionar no final"): pelo nome, "12 Língua Portuguesa (só questões)" */
  onlyQ(t) { return /\bs[óo]\s+(?:de\s+)?quest/i.test(String(t || '')); },
  /* números das aulas com teoria que ainda não estão no caderno (depois da última que já está) */
  async left(f) { const T = f.qNote && (await DB.get('notes', f.qNote)), S = new Set((((T && T.tec) || {}).srcs || []).filter((x) => x.kind === 'estr').map((x) => x.note)), L = this.lessons(f).filter((h) => h.folderId === f.id && !this.onlyQ(h.title) && /^\d/.test(Shelf.num(h.title) || '')), mx = Math.max(-1, ...L.filter((h) => S.has(h.id)).map((h) => +Shelf.num(h.title))); return { n: new Set(L.map((h) => +Shelf.num(h.title)).filter((k) => k > mx)).size, has: S }; },
  fullOf(h) { const k = Shelf.num(h.title); return k ? Object.values(Store.heads).find((x) => x.id !== h.id && x.folderId === h.folderId && x.hasPdf && !x.qb && !this.simp(x.title) && Shelf.num(x.title) === k) || null : null; },
  async blobOf(id) { const m = await DB.get('notes', id); if (!m || m.tec) return null; const c = {}; for (const p of m.pages || []) if (p.pdf && p.pdf.blobId) c[p.pdf.blobId] = (c[p.pdf.blobId] || 0) + 1; const b = Object.entries(c).sort((a, b2) => b2[1] - a[1])[0]; return b ? b[0] : null; },
  /* ⋯ do caderno / da pasta-matéria → "Trazer questões das aulas…": escolhe as aulas (nada é automático) */
  async pick(note, f) {
    const T = note && note.tec; if (!T || !T.built || note.bank || Tec._mounting) return;
    f = f || this.subjOf(note.id) || (Store.heads[note.id] && Store.folderChain(Store.heads[note.id].folderId || '')?.slice(-1)[0]); if (!f) return toast('Ponha o caderno dentro de uma pasta-matéria para achar as aulas', 3500);
    const have = new Set((T.srcs || []).filter((x) => x.kind === 'estr').map((x) => x.note)), L = this.lessons(f).filter((h) => have.has(h.id) || !this.simp(h.title)).sort((a, b) => this.onlyQ(a.title) - this.onlyQ(b.title)); if (!L.length) return toast(`Nenhuma aula completa em PDF na pasta "${f.name}"`, 3500);
    const sel = new Set();
    const list = el('div', { class: 'rp-list' }), info = el('p', { class: 'lbl-sm' }); let ok = null;
    const wd = el('input', { type: 'checkbox' }), wdRow = el('label', { class: 'check' }, wd, el('span', {}, 'Trazer também as que já fiz (no PDF da aula ou respondidas em outro caderno)'));
    const paint = () => { list.innerHTML = '';
      for (const h of L) { const on = have.has(h.id), cb = el('input', { type: 'checkbox', checked: on || sel.has(h.id), disabled: on, onchange: () => { cb.checked ? sel.add(h.id) : sel.delete(h.id); paint(); } });
        list.append(el('label', { class: 'check rm-src' + (on ? ' off' : '') }, cb, el('span', {}, el('b', { class: 'rm-wrap' }, h.title || 'Aula'), el('small', {}, on ? 'já está no caderno (para tirar: ⋯ → Remover PDF adicionado)' : `${h.pages} páginas` + (this.onlyQ(h.title) ? ', só questões: deixe para o final' : ''))))); }
      info.textContent = sel.size ? `${sel.size} ${sel.size > 1 ? 'aulas' : 'aula'}: as questões da lista do fim entram embaralhadas com as que faltam. Repetidas (mesma questão em outra aula ou no TEC) entram uma vez só.` : 'Marque as aulas. Só a lista de questões do fim da aula entra; o PDF da aula não muda.';
      if (ok) ok.disabled = !sel.size; };
    const body = el('div', { class: 'rm-pop' }, el('p', { class: 'lbl-sm' }, `Aulas em PDF da pasta "${f.name}" (Estratégia: "Questões comentadas" + "Lista de questões" + "Gabarito").`), list, info, wdRow); paint();
    setTimeout(() => { const m = body.closest('.modal'); ok = m && m.querySelector('.btn.primary'); paint(); }, 0);
    const r = await openModal({ title: 'Trazer questões das aulas', body, buttons: [{ label: 'Cancelar' }, { label: 'Trazer', cls: 'primary', action: () => (sel.size ? 'ok' : false) }] });
    if (r !== 'ok') return; return this.add(note, [...sel], f, wd.checked);
  },
  /* v1.80: questões que o usuário já fez no próprio PDF da aula (escrita em cima do enunciado na lista ou na comentada) */
  async doneIn(lessonId, blobId, R) {
    const out = new Set(), n = await Store.getNote(lessonId); if (!n) return out; const byPg = new Map();
    const xt = []; /* páginas com escrita de OUTRO PDF juntado à mesma nota */
    for (const p of n.pages || []) { if (!p.pdf) continue; let L; if (p.pdf.blobId === blobId) { L = byPg.get(p.pdf.index) || []; byPg.set(p.pdf.index, L); } else xt.push({ b: p.pdf.blobId, pg: p.pdf.index, ys: (L = []) });
      for (const e of p.elements || []) { if (e.type !== 'stroke' && e.type !== 'shape' && e.type !== 'text') continue; let b; try { b = elBBox(e); } catch (_) { continue; } if (!b || Math.max(b.w, b.h) < 4) continue; L.push(b.y + b.h / 2); } }
    if (!byPg.size) return out; let last = -1;
    for (const q of Object.values(R.q)) { for (const [pg] of q.rg || []) last = Math.max(last, pg); if ((q.rg || []).some(([pg, a, b]) => (byPg.get(pg) || []).some((y) => y >= a && y <= b))) out.add(q.id); }
    /* v2.40.2: páginas com as mesmas questões de novo (caderninho com espaço para resolver, no fim do PDF ou em outro PDF juntado à nota): a escrita entre o enunciado e a questão seguinte também conta */
    const U = last < 0 ? [] : Object.values(R.q).filter((q) => !out.has(q.id)).map((q) => { const w = this.twOf(q); return { q, S: [w.it.length >= 30 ? w.it.slice(-70) : '', w.fr.length >= 45 ? w.fr : ''].filter(Boolean) }; }).filter((u) => u.S.length);
    if (U.length) for (const { b, pg, ys } of [...[...byPg].filter(([pg]) => pg > last).map(([pg, ys]) => ({ b: blobId, pg, ys })), ...xt]) { if (!ys.length) continue; let L; try { L = await PdfFind.readPage({ blobId: b, index: pg }); } catch (_) { L = []; }
      let t = ''; const at = [], qs = []; for (const l of L) { const x = this.N(l[0].normalize('NFKD')); if (/^\s*QUESTAO\s*\d+/.test(x) || this.startOf(l[0])) qs.push(l[1]); const c = x.replace(/[^A-Z0-9]/g, ''); for (let i = 0; i < c.length; i++) at.push(l[1]); t += c; }
      for (const u of U) { const c = u.S.find((x) => t.includes(x)); if (!c) continue; const k = t.indexOf(c), y0 = at[k], y1 = Math.min(...qs.filter((y) => y > at[k + c.length - 1] + 2), 1e9); if (ys.some((y) => y >= y0 - 4 && y < y1 - 2)) out.add(u.q.id); } }
    return out;
  },
  async add(note, ids, f, withDone, now, tag = '', again = false) { /* tag = veio sozinha (Guia.auto); again = só rever o que já pode entrar das aulas que estão no caderno */
    const T = note.tec; Tec._mounting = true; const H = Tec._H = Progress.open('Trazendo questões das aulas', { mini: true, unit: 'passos', phase: 'Lendo as aulas' }); /* v2.7.0 */
    try {
      const at = Date.now(), add = [], none = [], lessonDone = new Set();
      for (const id of ids) { const h = Store.heads[id], blobId = await this.blobOf(id); if (!blobId) continue; const S0 = { name: (h && h.title) || 'Aula', blobId, kind: 'estr', mat: f ? f.name : '', note: id, at, ...(tag ? {} : { hand: 1 }) }; /* hand = trazida por ele: entra inteira, lida ou não */
        const R = await this.read(S0, H.say); if (!Object.keys(R.q).length) { none.push(S0.name); continue; } add.push(S0);
        if (!withDone) try { for (const x of await this.doneIn(id, blobId, R)) lessonDone.add(x); } catch (e) { logError(e, 'feitas na aula'); } }
      if (!add.length && !again) { H.close(); toast(`Não achei a lista de questões ${none.length > 1 ? 'nessas aulas' : 'nessa aula'} (procuro "Lista de questões" e "Gabarito" no fim do PDF)`, 5000); return; }
      const done = new Set([...Object.keys(T.ans).map((n) => T.q[n] && T.q[n].id).filter(Boolean), ...(note.tecDrop || [])]);
      const have = new Set(Object.values(T.q || {}).map((q) => q.id)), fora = [...lessonDone].filter((x) => !have.has(x) && !done.has(x)).length;
      for (const x of lessonDone) if (!have.has(x)) done.add(x); /* feita na aula: não entra (a que já está no caderno fica) */
      if (!withDone) for (const x of Tec.seen().keys()) if (!have.has(x)) done.add(x); /* v1.81: só as que ainda não fiz — respondidas em qualquer caderno ficam de fora */
      const r = await Tec.remount(note, [...(T.srcs || []), ...add], { skip: done, hold: (T.srcs || []).length, order: Tec.ordOf(T), ...(now ? { first: { note: add[0].note, name: add[0].name } } : {}), ex: withDone ? null : await this.doneAll(note, H.say) }, withDone ? (T2) => { T2.hd = 1; } : null);
      if (r.empty) { H.close(); if (!tag) toast(Tec.addMsg(r, fora), 4000); return; }
      const w = r.R.held, wt = w ? `${w} ${w === 1 ? 'espera' : 'esperam'} a leitura` : ''; H.ok(tag + (again ? [r.novas ? `${r.novas} ${r.novas === 1 ? 'questão entrou' : 'questões entraram'}` : '', wt].filter(Boolean).join(', ') || 'caderno em dia' : Tec.addMsg(r, fora) + (wt ? `. ${wt}` : '')) + (none.length ? `. Sem lista de questões: ${none.join(', ')}` : ''));
      if (now) { if (!Editor.note || Editor.note.id !== note.id) await App.openNote(note.id); if (Editor.note && Editor.note.id === note.id) TecUI.go(TecUI.nums(note.tec)[0]); } /* v2.76.0 */
    } catch (e) { logError(e, 'questões das aulas'); H.fail('Não deu para trazer as questões. ' + whyMsg(e)); }
    finally { Tec._mounting = false; Tec._H = null; }
  },
  /* ⋮ de uma aula → "Questões desta aula". v2.76.0 (pedido de 30/12/2026): "Fazer agora" põe as dela na frente do caderno da matéria, na ordem da
     aula, e abre na 1ª; as outras continuam depois, sem mudar (note.tec.fst, some quando acabam). Antes só entravam misturadas. */
  async fromLesson(lesson) {
    const f = this.subjOf(lesson.id); if (!f) return toast('A aula precisa estar dentro de uma pasta-matéria', 3500);
    const id = await Tec.qbook(f), note = await Store.getNote(id); if (!note) return; const inn = (x) => (note.tec.srcs || []).some((s) => s.kind === 'estr' && s.note === x.id);
    if (this.simp(lesson.title) && !inn(lesson)) { const x = this.fullOf(Store.heads[lesson.id] || lesson); if (!x) return toast('Esta é a aula simplificada, só para ler. As questões vêm da completa: importe a completa nesta mesma pasta.', 5000); lesson = x; }
    if (inn(lesson)) {
      const T = note.tec, r = await openModal({ title: 'Questões desta aula', body: el('p', {}, `Elas já estão em "${note.title}". Fazer agora põe as desta aula na frente das outras.`), buttons: [{ label: 'Só abrir', value: 'o' }, { label: 'Fazer agora', cls: 'primary', value: 'n' }] });
      if (r === 'o') return App.openNote(id); if (r !== 'n' || Tec._mounting) return;
      const sx = note.tec.srcs.find((s) => s.kind === 'estr' && s.note === lesson.id); if (sx && !sx.hand) { const w = Guia.wait([sx]).size; sx.hand = 1; if (w) await this.add(note, [], f, false, false, '', true); } /* v2.101.0: pediu agora = as que esperavam a leitura entram também */
      await Tec._reorder(note, Tec.ordOf(T), false, null, false, { first: { note: lesson.id, name: lesson.title }, msg: 'Pondo a aula na frente…', done: () => '' });
      const L = Tec.fstLeft(note.tec); if (!L.length) return toast('Você já fez as questões desta aula', 3000); return TecUI.go(L[0]); }
    const r = await openModal({ title: 'Questões desta aula', body: el('p', {}, `As questões do fim da aula vão para "${note.title}". Fazer agora põe as desta aula na frente das outras e abre o caderno.`), buttons: [{ label: 'Cancelar' }, { label: 'Só misturar', value: 'm' }, { label: 'Fazer agora', cls: 'primary', value: 'n' }] });
    if (r !== 'm' && r !== 'n') return; return this.add(note, [lesson.id], f, false, r === 'n');
  },
  /* ===== comentário do professor: recorte das páginas da aula, como imagem embaixo da questão (tocar fecha). Não entra no desfazer. */
  cmEls(note, num) { const out = []; for (const p of note.pages) for (const e of p.elements) if (e.tqk != null && String(e.tqk) === String(num)) out.push([p, e]); return out; },
  closeCm(note, num) { const H = this.cmEls(note, num); if (!H.length) return false;
    const P = H[0][0]; if (typeof Tec !== 'undefined' && Tec.rollPage(note, P)) { Tec.rollSet(note, P, 0, P.xs || 0, [], H.map((h) => h[1]), Editor.note !== note); for (const [, e] of H) this.dropBlob(e.blobId); return true; } /* v1.84: a folha encolhe */
    this.apply(note, [], H); for (const [, e] of H) this.dropBlob(e.blobId); return true; },
  /* mexe nos itens sem passo no desfazer (como as marcas do TEC) */
  apply(note, adds, rms) { const open = typeof Editor !== 'undefined' && Editor.note === note;
    for (const [p, e] of rms) { if (open) Editor.recRemove(p, e); else { const i = p.elements.indexOf(e); if (i >= 0) p.elements.splice(i, 1); } }
    for (const [p, e] of adds) { if (open) Editor.recAdd(p, e); else p.elements.push(e); }
    if (open) { const op = Editor.curOp; Editor.opCommit(); const U = Editor.undoStack; if (op && U[U.length - 1] === op) U.pop(); Editor.markChanged(); Editor.requestRender(); } },
  async dropBlob(id) { try { await Store.dropBlob(id); } catch (_) {} },
  _cmBusy: false,
  /* v1.84: comentário recortado em pedaços JPEG ({b: Blob, h: altura em unidades da folha}), guardado na memória por questão — abrir de novo é na hora */
  _cmJ: new Map(),
  cmKey(T, q, W) { return (T.srcs || [])[q.src]?.blobId + '|' + JSON.stringify(q.cm) + '|' + Math.round(W); },
  cmGeom(note, q) { const T = note.tec, pg0 = note.pages.find((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === q.top[0]); if (!pg0) return null; const X = Math.max(4, (T.mx || 29) - 10.7); return { pg0, X, W: (pg0.pdfW || pg0.w) - 2 * X }; },
  async cmPieces(note, q) {
    const T = note.tec, G = this.cmGeom(note, q); if (!G) return null; const key = this.cmKey(T, q, G.W); if (this._cmJ.has(key)) return this._cmJ.get(key);
    const S0 = (T.srcs || [])[q.src]; if (!S0) throw new Error('a aula desta questão não está mais no caderno');
    let doc; try { doc = await PdfCache.doc(S0.blobId); } catch (_) { doc = null; } if (!doc) throw new Error('o PDF da aula não está mais no aparelho');
    const RZ = 2, segs = []; let Wsrc = 0;
    for (const [pg, y0, y1] of q.cm) { const P = await doc.getPage(pg + 1), vp = P.getViewport({ scale: (96 / 72) * RZ }), cv = document.createElement('canvas'); cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); await P.render({ canvasContext: cx, viewport: vp }).promise;
      const pw = vp.width / RZ, x0 = Math.max(0, (q.cl || 40) - 12), x1 = Math.max(x0 + 100, pw - x0); Wsrc = Math.max(Wsrc, x1 - x0); segs.push({ cv, x0, y0: Math.max(0, y0 - 4), y1: y1 + 6 }); }
    const tot = segs.reduce((a, g) => a + (g.y1 - g.y0), 0), f = G.W / Wsrc, out = [], CH = 1100; /* pedaços de até 1100 un. da aula (2200 px) */
    let si = 0, sy = segs.length ? segs[0].y0 : 0, done = 0;
    while (done < tot - 0.5 && si < segs.length) { const take = Math.min(CH, tot - done), c2 = document.createElement('canvas'); c2.width = Math.round(Wsrc * RZ); c2.height = Math.max(1, Math.round(take * RZ)); const x2 = c2.getContext('2d'); x2.fillStyle = '#fff'; x2.fillRect(0, 0, c2.width, c2.height);
      let yy = 0; while (yy < take - 0.01 && si < segs.length) { const g = segs[si], h = Math.min(g.y1 - sy, take - yy); x2.drawImage(g.cv, g.x0 * RZ, sy * RZ, Wsrc * RZ, h * RZ, 0, yy * RZ, Wsrc * RZ, h * RZ); yy += h; sy += h; if (sy >= g.y1 - 0.01) { si++; sy = segs[si] ? segs[si].y0 : 0; } }
      const b = await new Promise((r) => c2.toBlob(r, 'image/jpeg', 0.86)); out.push({ b, h: take * f }); done += take; }
    for (const g of segs) { g.cv.width = g.cv.height = 0; }
    this._cmJ.set(key, out); if (this._cmJ.size > 40) this._cmJ.delete(this._cmJ.keys().next().value); return out;
  },
  /* chamado logo depois de responder: deixa o comentário pronto */
  async prepCm(note, num) { const q = note.tec && note.tec.q[num]; if (!q || !q.cm || !note.tec.roll) return; try { await this.cmPieces(note, q); } catch (_) {} },
  async toggleCm(note, num) {
    if (this.closeCm(note, num) || this._cmBusy) return; const T = note.tec, q = T && T.q[num]; if (!q || !q.cm) return;
    if (!(T.srcs || [])[q.src]) return toast('A aula desta questão não está mais no caderno', 2500);
    const G0 = this.cmGeom(note, q); if (!G0) return;
    if (typeof Tec !== 'undefined' && Tec.rollPage(note, G0.pg0)) { /* v1.84: rolo contínuo — a folha da questão cresce e o comentário fica logo embaixo dela */
      this._cmBusy = true; const H = Progress.open('Recortando o comentário', { mini: true, phase: 'Questão ' + num }); /* v2.7.0 */
      try { const L = await this.cmPieces(note, q); H.close(); if (Editor.note !== note || !L) return; const P = G0.pg0; let y = P.pdfH + 4; const els = [];
        for (const x of L) { const bid = await Store.putBlob(x.b); els.push({ id: uid(), type: 'image', x: G0.X, y, w: G0.W, h: x.h, blobId: bid, tqk: num, ...(L.length === 1 ? { frame: { color: '#f5b544', w: 1.2, r: 8, pad: 0 } } : {}) }); y += x.h; }
        Tec.rollSet(note, P, Math.ceil(y - P.pdfH + 8), P.xs || 0, els, []);
        hint('estrcm', 'Comentário do professor recortado da aula, embaixo da questão. Toque em Comentário para fechar.');
      } catch (e) { logError(e, 'comentário'); H.fail('Não deu para mostrar o comentário. ' + whyMsg(e)); }
      finally { this._cmBusy = false; }
      return;
    }
    const S0 = (T.srcs || [])[q.src];
    this._cmBusy = true;
    try {
      let doc; try { doc = await PdfCache.doc(S0.blobId); } catch (_) { doc = null; } if (!doc) return toast('O PDF da aula não está mais no aparelho', 3000);
      const RZ = 2, segs = []; let Wsrc = 0;
      for (const [pg, y0, y1] of q.cm) { const P = await doc.getPage(pg + 1), vp = P.getViewport({ scale: (96 / 72) * RZ }), cv = document.createElement('canvas'); cv.width = Math.ceil(vp.width); cv.height = Math.ceil(vp.height);
        const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); await P.render({ canvasContext: cx, viewport: vp }).promise;
        const pw = vp.width / RZ, x0 = Math.max(0, (q.cl || 40) - 12), x1 = Math.max(x0 + 100, pw - x0); Wsrc = Math.max(Wsrc, x1 - x0); segs.push({ cv, x0, y0: Math.max(0, y0 - 4), y1: y1 + 6 }); }
      const pi0 = note.pages.findIndex((p) => p.pdf && p.pdf.blobId === T.blob && p.pdf.index === q.top[0]); if (pi0 < 0) return;
      const pg0 = note.pages[pi0], X = Math.max(4, (T.mx || 29) - 10.7), W = (pg0.pdfW || pg0.w) - 2 * X, f = W / Wsrc;
      /* uma tira contínua (px do aparelho) cortada em pedaços que cabem em cada página da nota a partir do fim do cartão */
      const strip = document.createElement('canvas'), tot = segs.reduce((a, g) => a + (g.y1 - g.y0), 0); strip.width = Math.round(Wsrc * RZ); strip.height = Math.round(tot * RZ);
      { const sx = strip.getContext('2d'); sx.fillStyle = '#fff'; sx.fillRect(0, 0, strip.width, strip.height); let yy = 0; for (const g of segs) { const h = g.y1 - g.y0; sx.drawImage(g.cv, g.x0 * RZ, g.y0 * RZ, Wsrc * RZ, h * RZ, 0, yy * RZ, Wsrc * RZ, h * RZ); yy += h; } }
      let pi = pi0, y = (q.bot || q.top[1] + 40) + 6, done = 0; const els = [];
      { const need = tot * f, P0 = note.pages[pi], N = note.pages[pi + 1]; if (P0 && N && P0.h - 12 - y < need && need <= N.h - 24) { pi++; y = 12; } } /* v1.80.2: não corta o comentário entre duas páginas se ele cabe inteiro na seguinte */
      while (done < tot - 0.5 && note.pages[pi]) { const P = note.pages[pi]; let room = (P.h - 12 - y) / f; if (room < 50) { pi++; y = 12; continue; }
        const take = Math.min(room, tot - done), c2 = document.createElement('canvas'); c2.width = strip.width; c2.height = Math.max(1, Math.round(take * RZ)); c2.getContext('2d').drawImage(strip, 0, Math.round(done * RZ), strip.width, c2.height, 0, 0, c2.width, c2.height);
        const blob = await new Promise((r) => c2.toBlob(r, 'image/jpeg', 0.86)), bid = await Store.putBlob(blob);
        els.push([P, { id: uid(), type: 'image', x: X, y, w: W, h: take * f, blobId: bid, tqk: num, frame: { color: '#f5b544', w: 1.2, r: 8, pad: 0 } }]); done += take; pi++; y = 12; }
      if (Editor.note !== note) { for (const [, e] of els) this.dropBlob(e.blobId); return; }
      this.apply(note, els, []);
      hint('estrcm', 'Comentário do professor recortado da aula. Toque nele para fechar.');
    } catch (e) { logError(e, 'comentário'); toast('Não deu para mostrar o comentário. ' + whyMsg(e), 4000); }
    finally { this._cmBusy = false; }
  },
};
