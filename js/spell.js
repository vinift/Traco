'use strict';
/* ===== v2.15: Corretor da escrita, Completar palavra e "Minha letra" (estilo Goodnotes) =====
   • Leitura: a LINHA vai ao reconhecedor (ML Kit no tablet ou Google) e a palavra em dúvida é relida sozinha, sem os parênteses e com pingo
     no i/j que ficou sem (dotFix). Corretor (v2.45, escolha dele): ao mudar de linha ou depois de 3 s sem escrever. Completar: S.completeWait.
   • Dicionário: vendor/palavras-ptbr.txt (140 mil por frequência + '#' + formas do VERO/hunspell, ver palavras-LEIAME.txt),
     formas-ptbr.bin (2,3 milhões de flexões), palavras-en.txt, o vocabulário das notas e dos PDFs, S.spellWords (Adicionar ao dicionário).
   • Errada = v2.45, js/spellink.js (`verdict`): a leitura não existe E os traços não são de uma palavra certa E há correção clara. Na dúvida, não marca.
   • Marcas só na tela (ondinha vermelha, this.marks por página, só nesta sessão). Toque de dedo na palavra ou da caneta na ondinha
     → sugestões: Trocar (escreve na sua letra), Ignorar nesta nota (S.spellIgn), Adicionar ao dicionário.
   • Minha letra (meta 'myHand', vai no backup): palavra lida com certeza (1ª leitura existe) e com tantos grupos de traços quantas
     letras → cada grupo vira uma amostra da letra (unidade = altura do x, origem = canto esquerdo na linha de base). Letra que ainda
     não tem amostra usa HAND_FONT (Hershey Sans 1-stroke, MIT). Conferir/apagar: Spell.handPage().
   • Ganchos: Editor.endDraw → onStroke; Editor.penTap/fingerTap → tap; Editor.draw → draw; botão #btnSpell na barra (toolbar.js). */
const HAND_FONT = {"0":[1,"43 -150 21 -143 7 -121 0 -86 0 -64 7 -29 21 -7 43 0 57 0 79 -7 93 -29 100 -64 100 -86 93 -121 79 -143 57 -150 43 -150"],"1":[0.36,"0 -121 14 -129 36 -150 36 0"],"2":[1,"7 -114 7 -121 14 -136 21 -143 36 -150 64 -150 79 -143 86 -136 93 -121 93 -107 86 -93 71 -71 0 0 100 0"],"3":[1,"14 -150 93 -150 50 -93 71 -93 86 -86 93 -79 100 -57 100 -43 93 -21 79 -7 57 0 36 0 14 -7 7 -14 0 -29"],"4":[1.07,"71 -150 0 -50 107 -50|71 -150 71 0"],"5":[1,"86 -150 14 -150 7 -86 14 -93 36 -100 57 -100 79 -93 93 -79 100 -57 100 -43 93 -21 79 -7 57 0 36 0 14 -7 7 -14 0 -29"],"6":[0.93,"86 -129 79 -143 57 -150 43 -150 21 -143 7 -121 0 -86 0 -50 7 -21 21 -7 43 0 50 0 71 -7 86 -21 93 -43 93 -50 86 -71 71 -86 50 -93 43 -93 21 -86 7 -71 0 -50"],"7":[1,"100 -150 29 0|0 -150 100 -150"],"8":[1,"36 -150 14 -143 7 -129 7 -114 14 -100 29 -93 57 -86 79 -79 93 -64 100 -50 100 -29 93 -14 86 -7 64 0 36 0 14 -7 7 -14 0 -29 0 -50 7 -64 21 -79 43 -86 71 -93 86 -100 93 -114 93 -129 86 -143 64 -150 36 -150"],"9":[0.93,"93 -100 86 -79 71 -64 50 -57 43 -57 21 -64 7 -79 0 -100 0 -107 7 -129 21 -143 43 -150 50 -150 71 -143 86 -129 93 -100 93 -64 86 -29 71 -7 50 0 36 0 14 -7 7 -21"],"a":[0.86,"86 -100 86 0|86 -79 71 -93 57 -100 36 -100 21 -93 7 -79 0 -57 0 -43 7 -21 21 -7 36 0 57 0 71 -7 86 -21"],"b":[0.86,"0 -150 0 0|0 -79 14 -93 29 -100 50 -100 64 -93 79 -79 86 -57 86 -43 79 -21 64 -7 50 0 29 0 14 -7 0 -21"],"c":[0.86,"86 -79 71 -93 57 -100 36 -100 21 -93 7 -79 0 -57 0 -43 7 -21 21 -7 36 0 57 0 71 -7 86 -21"],"d":[0.86,"86 -150 86 0|86 -79 71 -93 57 -100 36 -100 21 -93 7 -79 0 -57 0 -43 7 -21 21 -7 36 0 57 0 71 -7 86 -21"],"e":[0.86,"0 -57 86 -57 86 -71 79 -86 71 -93 57 -100 36 -100 21 -93 7 -79 0 -57 0 -43 7 -21 21 -7 36 0 57 0 71 -7 86 -21"],"f":[0.57,"57 -150 43 -150 29 -143 21 -121 21 0|0 -100 50 -100"],"g":[0.86,"86 -100 86 14 79 36 71 43 57 50 36 50 21 43|86 -79 71 -93 57 -100 36 -100 21 -93 7 -79 0 -57 0 -43 7 -21 21 -7 36 0 57 0 71 -7 86 -21"],"h":[0.79,"0 -150 0 0|0 -71 21 -93 36 -100 57 -100 71 -93 79 -71 79 0"],"i":[0.14,"0 -150 7 -143 14 -150 7 -157 0 -150|7 -100 7 0"],"j":[0.43,"29 -150 36 -143 43 -150 36 -157 29 -150|36 -100 36 21 29 43 14 50 0 50"],"k":[0.79,"0 -150 0 0|71 -100 0 -29|29 -57 79 0"],"l":[0,"0 -150 0 0"],"m":[1.57,"0 -100 0 0|0 -71 21 -93 36 -100 57 -100 71 -93 79 -71 79 0|79 -71 100 -93 114 -100 136 -100 150 -93 157 -71 157 0"],"n":[0.79,"0 -100 0 0|0 -71 21 -93 36 -100 57 -100 71 -93 79 -71 79 0"],"o":[0.93,"36 -100 21 -93 7 -79 0 -57 0 -43 7 -21 21 -7 36 0 57 0 71 -7 86 -21 93 -43 93 -57 86 -79 71 -93 57 -100 36 -100"],"p":[0.86,"0 -100 0 50|0 -79 14 -93 29 -100 50 -100 64 -93 79 -79 86 -57 86 -43 79 -21 64 -7 50 0 29 0 14 -7 0 -21"],"q":[0.86,"86 -100 86 50|86 -79 71 -93 57 -100 36 -100 21 -93 7 -79 0 -57 0 -43 7 -21 21 -7 36 0 57 0 71 -7 86 -21"],"r":[0.57,"0 -100 0 0|0 -57 7 -79 21 -93 36 -100 57 -100"],"s":[0.79,"79 -79 71 -93 50 -100 29 -100 7 -93 0 -79 7 -64 21 -57 57 -50 71 -43 79 -29 79 -21 71 -7 50 0 29 0 7 -7 0 -21"],"t":[0.57,"21 -150 21 -29 29 -7 43 0 57 0|0 -100 50 -100"],"u":[0.79,"0 -100 0 -29 7 -7 21 0 43 0 57 -7 79 -29|79 -100 79 0"],"v":[0.86,"0 -100 43 0|86 -100 43 0"],"w":[1.14,"0 -100 29 0|57 -100 29 0|57 -100 86 0|114 -100 86 0"],"x":[0.79,"0 -100 79 0|79 -100 0 0"],"y":[0.93,"7 -100 50 0|93 -100 50 0 36 29 21 43 7 50 0 50"],"z":[0.79,"79 -100 0 0|0 -100 79 -100|0 0 79 0"],"A":[1.14,"57 -150 0 0|57 -150 114 0|21 -50 93 -50"],"B":[1,"0 -150 0 0|0 -150 64 -150 86 -143 93 -136 100 -121 100 -107 93 -93 86 -86 64 -79|0 -79 64 -79 86 -71 93 -64 100 -50 100 -29 93 -14 86 -7 64 0 0 0"],"C":[1.07,"107 -114 100 -129 86 -143 71 -150 43 -150 29 -143 14 -129 7 -114 0 -93 0 -57 7 -36 14 -21 29 -7 43 0 71 0 86 -7 100 -21 107 -36"],"D":[1,"0 -150 0 0|0 -150 50 -150 71 -143 86 -129 93 -114 100 -93 100 -57 93 -36 86 -21 71 -7 50 0 0 0"],"E":[0.93,"0 -150 0 0|0 -150 93 -150|0 -79 57 -79|0 0 93 0"],"F":[0.93,"0 -150 0 0|0 -150 93 -150|0 -79 57 -79"],"G":[1.07,"107 -114 100 -129 86 -143 71 -150 43 -150 29 -143 14 -129 7 -114 0 -93 0 -57 7 -36 14 -21 29 -7 43 0 71 0 86 -7 100 -21 107 -36 107 -57|71 -57 107 -57"],"H":[1,"0 -150 0 0|100 -150 100 0|0 -79 100 -79"],"I":[0,"0 -150 0 0"],"J":[0.71,"71 -150 71 -36 64 -14 57 -7 43 0 29 0 14 -7 7 -14 0 -36 0 -50"],"K":[1,"0 -150 0 0|100 -150 0 -50|36 -86 100 0"],"L":[0.86,"0 -150 0 0|0 0 86 0"],"M":[1.14,"0 -150 0 0|0 -150 57 0|114 -150 57 0|114 -150 114 0"],"N":[1,"0 -150 0 0|0 -150 100 0|100 -150 100 0"],"O":[1.14,"43 -150 29 -143 14 -129 7 -114 0 -93 0 -57 7 -36 14 -21 29 -7 43 0 71 0 86 -7 100 -21 107 -36 114 -57 114 -93 107 -114 100 -129 86 -143 71 -150 43 -150"],"P":[1,"0 -150 0 0|0 -150 64 -150 86 -143 93 -136 100 -121 100 -100 93 -86 86 -79 64 -71 0 -71"],"Q":[1.14,"43 -150 29 -143 14 -129 7 -114 0 -93 0 -57 7 -36 14 -21 29 -7 43 0 71 0 86 -7 100 -21 107 -36 114 -57 114 -93 107 -114 100 -129 86 -143 71 -150 43 -150|64 -29 107 14"],"R":[1,"0 -150 0 0|0 -150 64 -150 86 -143 93 -136 100 -121 100 -107 93 -93 86 -86 64 -79 0 -79|50 -79 100 0"],"S":[1,"100 -129 86 -143 64 -150 36 -150 14 -143 0 -129 0 -114 7 -100 14 -93 29 -86 71 -71 86 -64 93 -57 100 -43 100 -21 86 -7 64 0 36 0 14 -7 0 -21"],"T":[1,"50 -150 50 0|0 -150 100 -150"],"U":[1,"0 -150 0 -43 7 -21 21 -7 43 0 57 0 79 -7 93 -21 100 -43 100 -150"],"V":[1.14,"0 -150 57 0|114 -150 57 0"],"W":[1.43,"0 -150 36 0|71 -150 36 0|71 -150 107 0|143 -150 107 0"],"X":[1,"0 -150 100 0|100 -150 0 0"],"Y":[1.14,"0 -150 57 -79 57 0|114 -150 57 -79"],"Z":[1,"100 -150 0 0|0 -150 100 -150|0 0 100 0"],"-":[1.29,"0 -64 129 -64"],".":[0.14,"7 -36 0 -29 7 -21 14 -29 7 -36"],",":[0.14,"14 -29 7 -21 0 -29 7 -36 14 -29 14 -14 0 0"],";":[0.14,"7 -86 0 -79 7 -71 14 -79 7 -86|14 -29 7 -21 0 -29 7 -36 14 -29 14 -14 0 0"],":":[0.14,"7 -86 0 -79 7 -71 14 -79 7 -86|7 -36 0 -29 7 -21 14 -29 7 -36"],"!":[0.14,"7 -150 7 -50|7 -14 0 -7 7 0 14 -7 7 -14"],"?":[0.86,"0 -114 0 -121 7 -136 14 -143 29 -150 57 -150 71 -143 79 -136 86 -121 86 -107 79 -93 71 -86 43 -71 43 -50|43 -14 36 -7 43 0 50 -7 43 -14"],"(":[0.5,"50 -179 36 -164 21 -143 7 -114 0 -79 0 -50 7 -14 21 14 36 36 50 50"],")":[0.5,"0 -179 14 -164 29 -143 43 -114 50 -79 50 -50 43 -14 29 14 14 36 0 50"],"/":[1.29,"129 -179 0 50"]};
const Spell = {
  words: null, rank: null, en: null, nf: 0, _p: null, hand: null, _hp: null, byLen: null, byPre: null,
  cache: new Map(), marks: new Map(), _pend: new Set(), _pendPg: null, _ln: null, _lastId: null, spT: 0, cpT: 0, _learned: new Set(),
  get S() { return Store.settings; },
  spellOn() { return this.S.spell !== false; },
  compOn() { return this.S.wordComplete !== false; },
  active() { return (this.spellOn() || this.compOn()) && (navigator.onLine || OCR.local.st === 1); }, /* v2.21: com a leitura no aparelho funciona sem internet */ /* v2.15.1: não depende mais da leitura automática da busca */
  load() {
    if (typeof LM !== 'undefined') LM.tick(); if (this.words) return Promise.resolve();
    /* v2.65.0: tudo em pedaços de ~5 ms, e as listas de busca prontas antes de alguém usar. Antes o dicionário era montado de uma vez no 1º traço e as listas
       3 s depois: no Pad, engasgos de 160 a 260 ms (relatório de 27/12); aqui com CPU 4×, 1,5 s */
    if (!this._p) this._p = Promise.all(['vendor/palavras-ptbr.txt', 'vendor/palavras-en.txt'].map((u) => fetch(u).then((r) => (r.ok ? r.text() : '')).catch(() => ''))).then(async ([pt, en]) => {
      const R = new Map(), out = [], EN = new Set(), lines = (s, fn) => { let p = 0; return this.slice(() => { if (p >= s.length) return false; let q = s.indexOf('\n', p); if (q < 0) q = s.length; if (q > p) fn(s.slice(p, q)); p = q + 1; return true; }); }; let nf = -1;
      await lines(pt, (w) => { if (w === '#') nf = out.length; else { R.set(w, out.length); out.push(w); } }); await lines(en, (w) => EN.add(w)); if (!out.length) { this._p = null; return; } if (nf < 0) nf = out.length;
      const each = (n, fn) => { let i = 0; return this.slice(() => i < n && (fn(i++), true)); }, A = this.ACC, L = [], P = new Map(), f0 = new Array(nf), f1 = new Array(nf), ms = new Int32Array(nf), AC = new Map();
      await each(nf, (i) => { const w = out[i], n = w.length; (L[n] || (L[n] = [])).push(i); if (n >= 4) { const k = w.slice(0, 3); let a = P.get(k); if (!a) P.set(k, (a = [])); a.push(i); } f0[i] = A[w[0]] || w[0]; f1[i] = A[w[1]] || w[1]; ms[i] = this.mask(w); if (i < 60000) { const s = this.strip(w); if (s !== w && !AC.has(s)) AC.set(s, w); } });
      Object.assign(this, { rank: R, nf, en: EN, byLen: L, byPre: P, _bkN: out.length, _f0: f0, _f1: f1, _ms: ms, _acc: AC, words: out }); /* mesmos campos de buckets(), firsts() e accentOf() */
      setTimeout(() => { try { this.phIdx(); [...'abcdefghijlmnopqrstuvxz'].forEach((c, i) => setTimeout(() => this.tpl(c), 200 + i * 40)); } catch (_) {} }, 1500);
    });
    this.loadHand(); this.loadLM(); this.loadForms(); this.autoHand(); return this._p;
  },
  /* repete fn() até ela devolver falso, soltando a tela a cada ~5 ms */
  slice(fn) { return new Promise((res, rej) => { const step = () => { try { const t0 = performance.now(); do { for (let k = 0; k < 64; k++) if (!fn()) return res(); } while (performance.now() - t0 < 5); setTimeout(step, 0); } catch (e) { rej(e); } }; step(); }); },
  loadHand() { if (!this._hp) this._hp = DB.get('meta', 'myHand').then((h) => { this.hand = h && h.g ? h : { v: 1, g: {}, gap: 0.22 }; }).catch(() => { this.hand = { v: 1, g: {}, gap: 0.22 }; }); return this._hp; },
  saveHand: debounce(function () { if (Spell.hand) DB.put('meta', Spell.hand, 'myHand').catch(() => {}); }, 2000),
  norm(w) { return String(w || '').toLowerCase().normalize('NFC'); },
  tok(s) { return String(s || '').trim().replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''); },
  known(w) {
    const n = this.norm(w); if (!n) return true; if (this.rank.has(n) || this.en.has(n)) return true;
    const U = this.S.spellWords; if (U && U.includes(n)) return true;
    if (this.inForms(n) || this.TECH.has(n) || (this._docs && this._docs.has(n))) return true; /* v2.45: flexões, termos técnicos e palavras dos seus PDFs/textos */
    if (OCR.vocab.has(n) && !this.accentOf(n)) return true; /* v2.15.2: palavra das suas notas digitada sem acento ("nao", "voce") NÃO vale como certa */
    if (n.includes('-')) { const P = n.split('-'), ok = (p) => !p || this.rank.has(p) || this.en.has(p) || this.inForms(p) || OCR.vocab.has(p); return P.every((p, i) => ok(p) || (i < P.length - 1 && /[áêéôóí]$/.test(p) && /^l[oa]s?$/.test(P[i + 1]) && ok(this.strip(p) + 'r'))); } /* fazê-lo, tratá-las */
    return false;
  },
  /* v2.15.2: a palavra sem acento é a forma sem acento de uma palavra comum do dicionário? (nao → não) */
  accentOf(n) { if (!this._acc) { const A = new Map(); for (let i = 0; i < Math.min(this.nf, 60000); i++) { const w = this.words[i], s = this.strip(w); if (s !== w && !A.has(s)) A.set(s, w); } this._acc = A; } const a = this._acc.get(n); return a && a !== n ? a : null; },
  maxGap(w) { const R = this.runs({ items: w.items }); let g = 0; for (let i = 1; i < R.length; i++) g = Math.max(g, R[i].x1 - R[i - 1].x2); return g; },
  glued(t) { const n = this.norm(t), ok = (x) => /^[aeoéà]$/.test(x) || (x.length >= 2 && ((this.rank.get(x) ?? 1e9) < 30000 || (x.length >= 4 && (this.rank.has(x) || OCR.vocab.has(x))))); for (let i = 1; i < n.length; i++) if (ok(n.slice(0, i)) && ok(n.slice(i)) && n.length - i >= 2) return true; return false; },
  checkable(t) { return /^[\p{L}][\p{L}-]*$/u.test(t) && [...t].length >= 3 && t !== t.toUpperCase(); },

  /* ---------- palavras na página ---------- */
  pens(page) { return page.elements.filter((e) => e.type === 'stroke' && e.tool === 'pen' && !uiTag(e)); },
  /* v2.15.1: a LINHA é lida inteira e a quantidade de palavras da leitura decide onde dividir (os maiores espaços entre grupos de
     traços). Antes a divisão era só pelo espaço (spellGap) e, com letra emendada ou espaço curto, várias palavras viravam uma e o
     corretor desistia (relato: "não saiu ondinha nenhuma"). */
  lines(page, ids) {
    const all = this.pens(page).filter((e) => !e.qg) /* v2.49.1: atalho rápido (letra, número, tópico…) não é parte da palavra */, foc = all.filter((e) => ids.has(e.id)); if (!foc.length) return [];
    const fb = bboxUnion(foc), hs = foc.map((e) => elBBox(e).h).sort((a, b) => a - b), h0 = Math.max(4, hs[hs.length >> 1] || 10);
    const band = (h) => { const y1 = fb.y - 2.5 * h, y2 = fb.y + fb.h + 2.5 * h; return all.filter((e) => { const b = elBBox(e); return b.y + b.h > y1 && b.y < y2; }); };
    let near = band(h0); /* v2.16.1: o traço novo pode ser só um pingo/corte do "z" (3 px): a faixa usa a altura das letras em volta, senão as altas ficavam de fora */
    { const H = near.map((e) => elBBox(e).h).filter((h) => h > h0).sort((a, b) => a - b); if (H.length) { const h1 = H[H.length >> 1]; if (h1 > h0 * 1.5) near = band(h1); } }
    const G = OCR.groupLines(near), sel = G.filter((L) => L.items.some((o) => ids.has(o.e.id)));
    /* v2.16.1: pingos/acentos que o agrupamento deixou como "linha" à parte voltam para a linha (sem eles abria um buraco que parecia espaço
       entre palavras e a divisão saía errada) */
    for (const L of sel) { const xh = this.xhOf(L);
      for (const T of G) { if (sel.includes(T) || T.items.length > 2) continue;
        for (const o of T.items) { const cx = o.b.x + o.b.w / 2, cy = o.b.y + o.b.h / 2; if (o.b.h > 0.9 * xh || cx < L.x1 - xh || cx > L.x2 + xh || cy < L.y1 - 0.7 * xh || cy > L.y2 + 0.2 * xh) continue;
          L.items.push(o); L.y1 = Math.min(L.y1, o.b.y); L.h = L.y2 - L.y1; } } }
    try { const WL = this.walls(page); return sel.flatMap((L) => this.segs(page, L, WL)).filter((L) => L.items.some((o) => ids.has(o.e.id))); } catch (e) { logError(e, 'lugar da escrita'); return sel; } /* v2.62: numa tabela, só a célula; ao lado de outro bloco, só este */
  },
  /* grupos de traços que se sobrepõem na horizontal (uma letra, ou uma palavra emendada) */
  runs(L) {
    const it = L.items.slice().sort((a, b) => a.b.x - b.b.x), R = [];
    for (const o of it) { const k = R[R.length - 1]; if (k && o.b.x <= k.x2 + 0.5) { k.items.push(o); k.x2 = Math.max(k.x2, o.b.x + o.b.w); } else R.push({ items: [o], x1: o.b.x, x2: o.b.x + o.b.w }); }
    return R;
  },
  mkWord(items, xh) { const B = items.map((o) => o.b), w = { items }; w.x1 = Math.min(...B.map((b) => b.x)); w.x2 = Math.max(...B.map((b) => b.x + b.w)); w.y1 = Math.min(...B.map((b) => b.y)); w.y2 = Math.max(...B.map((b) => b.y + b.h)); w.h = w.y2 - w.y1; w.xh = xh; w.key = items.map((o) => o.e.id).sort().join(','); return w; },
  xhOf(L) { const hs = L.items.map((o) => o.b.h).sort((a, b) => a - b), mx = hs[hs.length - 1] || 1, big = hs.filter((h) => h >= mx * 0.3); return Math.max(2, big[Math.floor(big.length * 0.4)] || mx); },
  splitLine(L) { const xh = this.xhOf(L), T = xh * (this.S.spellGap ?? 0.6), W = []; let cur = null;
    for (const r of this.runs(L)) { if (!cur || r.x1 - cur.x2 > T) { cur = { items: [], x2: -Infinity }; W.push(cur); } cur.items.push(...r.items); cur.x2 = Math.max(cur.x2, r.x2); }
    return W.map((g) => this.mkWord(g.items, xh)); },
  /* divide a linha em n palavras pelos n−1 maiores espaços */
  splitN(L, n) {
    const xh = this.xhOf(L), R = this.runs(L); if (n <= 1) return [this.mkWord(L.items, xh)]; if (R.length < n) return null;
    const gaps = []; for (let i = 1; i < R.length; i++) gaps.push([R[i].x1 - R[i - 1].x2, i]);
    const cutAt = new Set(gaps.sort((a, b) => b[0] - a[0]).slice(0, n - 1).map((g) => g[1])), W = []; let cur = [];
    R.forEach((r, i) => { if (cutAt.has(i)) { W.push(cur); cur = []; } cur.push(...r.items); }); W.push(cur);
    return W.map((it) => this.mkWord(it, xh));
  },
  toks(s) { return String(s || '').split(/\s+/).filter(Boolean); },
  async read(L, page, pre = '') {
    const key = L.items.map((o) => o.e.id).sort().join(',') + '|' + pre, c = this.cache.get(key); if (c) return c;
    /* v2.15.8: ordem = grupo de traços da esquerda para a direita, e a ordem de escrita só DENTRO do grupo (pingo/acento continuam com a
       letra). Antes era só a ordem de escrita: uma letra escrita depois (o "P" de "Passivo") ia para o fim → lido "assivop" (print de 15/12). */
    const idx = new Map(); page.elements.forEach((e, i) => idx.set(e, i)); const order = new Map();
    this.runs(L).forEach((r, k) => { for (const o of r.items) order.set(o.e, k * 1e6 + (idx.get(o.e) ?? 0)); });
    const D = this.dotFix(L); if (D.pingo) for (const [e, o] of D.pingo) order.set(e, order.get(o) + 0.5);
    const r = ((await OCR.recognizeLine(D, order, pre, true)) || []).filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()); /* v2.21: pre = palavras antes (contexto) */
    this.cache.set(key, r); if (this.cache.size > 500) this.cache.delete(this.cache.keys().next().value); return r;
  },
  /* v2.61.2 (relato: "Sugestão errando com hífen e abreviação nos lançamentos contábeis"): "D - Adi" volta do leitor colado, "D-Adi", e virava UMA palavra: a
     sugestão saía de "dadi…" ("Dadinho"; "C-Cai" → "Cocainômano") e o tamanho, do D. Linha que começa com D ou C + traço + palavra: o D e o traço são uma
     palavra ("D-") e o resto da linha, as outras */
  LED: /^\s*([DCdc]|0(?=\s*[-–—]\s*\p{L}))\s*[-–—]+\s*(?=\p{L}{2})/u,
  ledT(s) { const m = this.LED.exec(s || ''); return m ? [(m[1] === '0' ? 'D' : m[1].toUpperCase()) + '-', ...this.toks(s.slice(m[0].length))] : null; },
  /* os traços até o hífen e os de depois dele; null = não achou o hífen na folha */
  ledCut(L) {
    const it = L.items.slice().sort((a, b) => a.b.x - b.b.x); for (let i = 1; i < Math.min(it.length - 1, 5); i++) {
      const o = it[i].b, A = it.slice(0, i), H = Math.max(...A.map((q) => q.b.h)), y1 = Math.min(...A.map((q) => q.b.y)), x2 = Math.max(...A.map((q) => q.b.x + q.b.w)), r = 2 * penRadius((it[i].e && it[i].e.width) || 1, 1), cy = o.y + o.h / 2;
      if (o.x + r / 2 < x2 - 0.1 * H || o.w > 1.3 * H || o.w - r < 0.08 * H || o.h - r > 0.5 * (o.w - r) || o.h > 0.5 * H || cy < y1 + 0.2 * H || cy > y1 + 0.85 * H) continue; const B = it.slice(i + 1); if (B[0].b.x + r / 2 < o.x + o.w - 0.15 * H) continue; return [it.slice(0, i + 1), B]; } return null;
  },
  /* linha lida → palavras: t (texto), raw (como veio, com pontuação), alts (as outras leituras da mesma posição); mx = lugares com sinal de fórmula */
  async lineWords1(L, page) { /* v2.62: quem chama usa lineWords (place.js), que antes separa as barras */
    /* v2.45: a linha é lida COM os parênteses (o reconhecedor acerta boa parte: 93 × 87 de 96 sem eles); as palavras é que ficam sem eles, então a que saiu
       estranha ("lobrigatórias", metade dos dele) é relida só com as letras */
    const N = this.noParens(L), ps = new Set(N.par ? L.items.filter((o) => !N.items.includes(o)) : []), c = await this.read(L, page), LG = this.ledT(c[0]), cut = LG && this.ledCut(L), TK = (s) => (cut && this.ledT(s)) || this.toks(s), T0 = TK(c[0]), mx = this.mathMarks({ ...L, items: N.items, par: N.par }); if (!T0.length) return { c, W: [], mx, T0 };
    let W = null; if (cut) { const xh = this.xhOf(L), R = { ...L, items: cut[1], x1: Math.min(...cut[1].map((o) => o.b.x)) }, V = this.splitN(R, T0.length - 1); if (V) W = [this.mkWord(cut[0], xh), ...V]; } if (!W) W = this.splitN(L, T0.length); if (!W) { const g = this.splitLine(L); if (g.length !== T0.length) return { c, W: [], mx, T0 }; W = g; }
    if (ps.size) W = W.map((w) => { const it = w.items.filter((o) => !ps.has(o)); return it.length && it.length < w.items.length ? this.mkWord(it, w.xh) : w; });
    W.forEach((w, i) => { w.t = this.tok(T0[i]); w.raw = T0[i]; if (/[=+{}<>|≡~^*√∪∩∧∨→↔∀∃]/.test(w.raw)) mx.push((w.x1 + w.x2) / 2); w.alts = []; for (const s of c.slice(1)) { const T = TK(s); if (T.length === T0.length) { const a = this.tok(T[i]); if (a && a !== w.t && !w.alts.includes(a)) w.alts.push(a); } } w.last = i === W.length - 1; });
    return { c, W, mx, T0 };
  },
  /* v2.45: a palavra faz parte de uma fórmula? (n(C∪D) = n(C) + n(D), ∀x(A(x) → B(x)), p → q) */
  inMath(w, r) { return this.mathTok(w.raw || '') || r.mx.some((x) => x > w.x1 - 2.6 * w.xh && x < w.x2 + 2.6 * w.xh); },
  diag: [],
  note(x) { this.diag.unshift({ at: Date.now(), ...x }); this.diag.length = Math.min(this.diag.length, 8); },

  /* ---------- entrada (Editor.endDraw) ---------- */
  onStroke(page, el) {
    this.dim(); if (!this.active() || !page) return;
    this.load(); const b = elBBox(el); this._lastId = el.id; this._penAt = performance.now();
    if (this.hand && Editor.note && this._prunedFor !== Editor.note.id) { this._prunedFor = Editor.note.id; const nt = Editor.note; setTimeout(() => { if (Editor.note === nt) this.pruneNote(nt); this.pruneOld(); }, 4000); } /* v2.21.2 */
    /* v2.45 (escolha dele, 25/12): confere ao MUDAR DE LINHA ou depois de 3 s sem escrever — antes era 1 s ou ao começar a palavra seguinte, muitas
       vezes sem o pingo ou o acento. Outra linha = o meio do traço novo fica fora da altura do que está esperando (folga de 35%). */
    const N = this._ln; if (this._pend.size && (this._pendPg !== page.id || (N && (() => { const h = Math.max(N.y2 - N.y1, 8), cy = b.y + b.h / 2; return cy < N.y1 - 0.35 * h || cy > N.y2 + 0.35 * h || b.x > N.x2 + 9 * h || b.x + b.w < N.x1 - 9 * h; })()))) this.flush(true);
    if (!this._pend.size) this._ln = null; if (!this._ln && this.compOn()) this.warm(page, b); const Q = (this._ln = this._ln || { x1: b.x, x2: b.x + b.w, y1: b.y, y2: b.y + b.h }); Q.x1 = Math.min(Q.x1, b.x); Q.x2 = Math.max(Q.x2, b.x + b.w); Q.y1 = Math.min(Q.y1, b.y); Q.y2 = Math.max(Q.y2, b.y + b.h);
    this._pend.add(el.id); this._pendPg = page.id;
    clearTimeout(this.spT); this.spT = setTimeout(() => this.flush(false), 3000);
    clearTimeout(this.cpT); if (this.compOn()) { const id = el.id, pg = page.id; this.cpT = setTimeout(() => this.complete(pg, id), Math.round((this.S.completeWait ?? 1) * 1000)); } /* v2.15.6: só depois de parar a caneta (padrão 1 s; antes 0,28 s) */
  },
  flush(done) { clearTimeout(this.spT); const ids = new Set(this._pend), pg = this._pendPg; this._pend.clear(); if (ids.size && pg) this.checkWords(pg, ids, done); }, /* done = a linha acabou */
  page(pid) { return Editor.note && Editor.note.pages.find((p) => p.id === pid); },

  /* ---------- corretor (a decisão é o verdict, em spellink.js) ---------- */
  async checkWords(pid, ids, done) {
    if (!this.active()) return; await this.load(); if (!this.words) return this.note({ err: 'dicionário não carregou' }); await this._hp; await this.calm(); OCR.refreshVocab();
    const page = this.page(pid); if (!page) return;
    for (const L of this.lines(page, ids)) { let r; await this.breathe(); try { r = await this.lineWords(L, page); } catch (e) { return this.note({ err: 'leitura falhou: ' + ((e && e.message) || e) }); }
      if (this.page(pid) !== page) return; const bad = [], fix = [], M = this.marks.get(page.id) || []; this.marks.set(page.id, M);
      const tot = r.W.filter((w) => this.checkable(w.t)).length, add = []; let dbt = 0;
      for (let i = 0; i < r.W.length; i++) { const w = r.W[i], t0 = w.t; if (!t0 || !w.items.some((o) => ids.has(o.e.id))) continue; const mine = new Set(w.items.map((o) => o.e.id)); for (let k = M.length - 1; k >= 0; k--) if (M[k].ids.some((q) => mine.has(q))) M.splice(k, 1);
        if (this.inMath(w, r)) continue; if (/^[\p{L}]+$/u.test(t0) && this.known(t0)) { this.learnLater(page, w, t0); continue; }
        if (!this.checkable(t0) || this.known(t0) || this.ignored(this.norm(t0)) || this.isName(w.raw, i, r.T0)) continue;
        if (this.maxGap(w) > 0.3 * w.xh && this.glued(t0)) continue; /* v2.16: duas palavras certas coladas na leitura — foi o reconhecedor que juntou */
        if (!done && w.last && w.items.some((o) => o.e.id === this._lastId) && this.isPrefix(t0)) { if (this._pendPg === pid) for (const q of mine) this._pend.add(q); continue; } /* parou no meio da palavra: confere quando a linha acabar */
        const pre = r.W.slice(Math.max(0, i - 4), i).map((x) => x.t).join(' '), prev = this.prevOf(r.W[i - 1]); let c1; try { c1 = await this.read(w, page, pre); } catch (_) { continue; } if (this.page(pid) !== page) return;
        const T = [...new Set([...c1.map((x) => this.tok(x)), t0, ...w.alts])].filter((x) => x && !/\s/.test(x)); if (!T.length || c1.some((x, k) => k < 2 && this.mathTok(x.trim()))) continue;
        if (!this.checkable(T[0]) || this.known(T[0]) || this.ignored(this.norm(T[0])) || (this.maxGap(w) > 0.3 * w.xh && this.glued(T[0]))) continue; /* v2.16.1: sozinha, a palavra foi lida certa → a divisão da linha estava errada */
        const v = await this.verdict(w, T, prev, i === 0); if (this.page(pid) !== page) return; if (!v) { dbt++; fix.push(T[0] + ' (dúvida)'); continue; }
        if (v.ok) { const k = /^\p{Lu}/u.test(T[0]) ? v.ok[0].toUpperCase() + v.ok.slice(1) : v.ok; fix.push(T[0] + ' → ' + k); w.t = k; this.learnLater(page, w, k); continue; } /* a leitura errou: os traços são desta palavra (e ela ainda ensina a sua letra, inclusive o ç) */
        if (!this.spellOn() || !w.items.every((o) => page.elements.includes(o.e))) continue;
        v.sug = await this.sortSug(this.ctxOf(page, L, r.W, i), v.sug); if (this.page(pid) !== page) return;
        add.push({ ids: [...mine], word: T[0], sug: v.sug, box: { x: w.x1, y: w.y1, w: w.x2 - w.x1, h: w.h }, xh: w.xh }); }
      this.keepLine(page.id, L, r.W.length ? r.W.map((w) => (w.t && w.t !== this.tok(w.raw) ? w.t : w.raw)).join(' ') : r.c[0]);
      if (dbt > 1 && dbt > tot * 0.3) add.length = 0; /* boa parte da linha não se confirma nos traços (rabisco, fórmula, leitura perdida): não marca nada nela */
      for (const m of add) { M.push(m); bad.push(m.word); }
      this.note({ t: r.c[0] || '', bad, fix, n: r.W.length }); }
    Editor.requestRender();
  },
  strip(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, ''); },
  /* v2.21: palavra comum com o mesmo som (xuva → chuva), índice montado uma vez com as 60 mil mais frequentes */
  byPhon(w) { if (!this._ph) { this.phIdx(); return null; } return this._ph.get(this.phon(w)) || null; },
  phIdx() { if (this._phP || this._ph || !this.words) return; const M = new Map(), n = Math.min(this.nf, 60000); let i = 0; /* em pedaços de ~8 ms (de uma vez eram ~230 ms parado) */
    const step = () => { const t0 = performance.now(); for (; i < n && performance.now() - t0 < 8; i++) { const k = this.phon(this.words[i]); if (!M.has(k)) M.set(k, this.words[i]); } if (i < n) setTimeout(step, 0); else { this._ph = M; this._phP = null; } };
    this._phP = 1; setTimeout(step, 0); },
  /* v2.21: chave de som (erros de português por som: exceção/excessão, necessário/nescessário, ch/x, s/z, qu/c) */
  phon(w) { let s = this.strip(this.norm(w).replace(/ç/g, 's')); s = s.replace(/^h/, '').replace(/ch/g, 'x').replace(/xc(?=[ei])/g, 's').replace(/sc(?=[ei])/g, 's').replace(/c(?=[ei])/g, 's').replace(/qu(?=[ei])/g, 'k').replace(/c/g, 'k').replace(/z/g, 's').replace(/s+/g, 's').replace(/m(?=[pb])/g, 'n').replace(/(.)\1+/g, '$1'); return s; },
  /* Damerau-Levenshtein com acento trocado custando 0,25; para cedo acima de lim */
  dist(a, b, lim) {
    const n = a.length, m = b.length, A = this.ACC; if (Math.abs(n - m) > lim) return lim + 1;
    let pp = null, p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) { const c = [i]; let mn = i;
      for (let j = 1; j <= m; j++) { const x = a[i - 1], y = b[j - 1], sc = x === y ? 0 : (A[x] || x) === (A[y] || y) ? 0.25 : 1; let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + sc);
        if (pp && i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) v = Math.min(v, pp[j - 2] + 1); c[j] = v; if (v < mn) mn = v; }
      if (mn > lim) return lim + 1; pp = p; p = c; }
    return p[m];
  },
  isPrefix(t) { this.buckets(); const n = this.norm(t), A = this.byPre.get(n.slice(0, 3)) || []; return A.some((k) => this.words[k].length > n.length && this.words[k].startsWith(n)); },
  buckets() {
    if (!this.words) return; if (this.byLen && this._bkN === this.words.length) return; this._bkN = this.words.length; const L = [], P = new Map(); /* v2.16: refaz se foi montado antes do dicionário chegar */
    for (let i = 0; i < this.nf; i++) { const w = this.words[i], n = w.length; (L[n] || (L[n] = [])).push(i); if (n >= 4) { const k = w.slice(0, 3); let a = P.get(k); if (!a) P.set(k, (a = [])); a.push(i); } }
    this.byLen = L; this.byPre = P;
  },
  /* v2.16.2: 1ª e 2ª letra sem acento de cada palavra, pré-calculadas (antes: normalize() em dezenas de milhares de palavras por busca) */
  ACC: { 'á': 'a', 'à': 'a', 'â': 'a', 'ã': 'a', 'é': 'e', 'ê': 'e', 'í': 'i', 'ó': 'o', 'ô': 'o', 'õ': 'o', 'ú': 'u', 'ü': 'u', 'ç': 'c' },
  firsts() { if (this._f0 && this._f0.length === this.nf) return; const A = this.ACC, n = this.nf, f0 = new Array(n), f1 = new Array(n); for (let i = 0; i < n; i++) { const w = this.words[i]; f0[i] = A[w[0]] || w[0]; f1[i] = A[w[1]] || w[1]; } this._f0 = f0; this._f1 = f1; const ms = (this._ms = new Int32Array(n)); for (let i = 0; i < n; i++) ms[i] = this.mask(this.words[i]); },
  /* v2.45: letras que a palavra tem (26 bits, sem acento): palavras a até lim letras de distância têm no máximo lim letras diferentes. A busca ficou ~8× mais rápida */
  mask(w) { let m = 0; for (const c of w) { const k = (this.ACC[c] || c).charCodeAt(0) - 97; if (k >= 0 && k < 26) m |= 1 << k; } return m; },
  bits(v) { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0xf0f0f0f) * 0x1010101) >>> 24; },
  /* a mesma busca do suggest, mas devolvendo a vez para a tela a cada ~6 ms */
  async suggestA(cs, lim, max = 4) {
    this.buckets(); this.firsts(); const best = new Map(), A = this.ACC; let t0 = performance.now();
    for (let ci = 0; ci < cs.length; ci++) { const n = this.norm(cs[ci]); if (n.length < 2) continue; const a0 = A[n[0]] || n[0], a1 = A[n[1]] || n[1], mk = this.mask(n), MS = this._ms;
      for (let len = n.length - lim; len <= n.length + lim; len++) for (const i of this.byLen[len] || []) {
        if (this._f0[i] !== a0 && this._f1[i] !== a1) continue; const q = MS[i]; if (this.bits(q & ~mk) > lim || this.bits(mk & ~q) > lim) continue; const w = this.words[i], d = this.dist(n, w, lim); if (d > lim || w === n) continue;
        const sc = d + 0.2 * ci + Math.log10(i + 10) * 0.12; if (!best.has(w) || best.get(w) > sc) best.set(w, sc);
        if (performance.now() - t0 > 6) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } } }
    return [...best.entries()].sort((a, b) => a[1] - b[1]).slice(0, max).map((x) => x[0]);
  },

  /* ---------- v2.22: faixa de sugestões (estilo teclado) ----------
     Pedido de 17/12 (vídeo do Gboard): até 3 opções sempre que houver alguma, a melhor no meio; corrige e completa ao mesmo tempo
     ("sufest" → sugestão: o começo pode ter letra mal lida); usa as palavras de antes; depois de uma palavra inteira sugere a próxima
     (pares de palavras das suas notas e PDFs). Substituiu a palavra fantasma (ghost) e as travas de "certeza" (compBar, misread,
     completeStats, "só com 2+ letras a mais"): como você escolhe, a ordem é só pela chance —
     leitura (1ª, 2ª… do reconhecedor; cada letra diferente custa 2) + lmScore (frequência + suas notas + par com a anterior + escolhidas).
     Tocar: continua a palavra na sua letra (a opção começa pelo que foi lido), troca a palavra inteira (corrigiu letras) ou escreve a próxima. */
  sbar: null, /* a faixa aberta (NÃO chamar de strip: é a função que tira acentos) */
  async complete(pid, id) {
    if (!this.compOn() || !this.active()) return; await this.load(); if (!this.words) return; await this._hp;
    const page = this.page(pid); if (!page) return; const L = this.lines(page, new Set([id]))[0]; if (!L) return this.relit();
    const gone = () => this._lastId !== id || Editor.action || this.page(pid) !== page; /* escreveu mais enquanto lia */
    let r; try { r = await this.lineWords(L, page); } catch (_) { return; } if (gone()) return;
    const wi = r.W.length - 1, w = r.W[wi]; if (!w || !w.items.some((o) => o.e.id === id) || !/[\p{L}\d]/u.test(w.t || '') || (this.sbar && w.items.length === 1 && Math.max(w.x2 - w.x1, w.h) < 0.35 * this.sbar.est.xh)) return this.relit(); /* v2.48: um pontinho solto na folha (toque da caneta fora) não é palavra: as sugestões de antes continuam valendo */
    if (this.inMath(w, r)) return this.hideStrip(); /* v2.45: fórmula não tem sugestão */
    const pre = r.W.slice(Math.max(0, wi - 4), wi).map((x) => x.t).join(' '), pw = r.W[wi - 1], prev = this.prevOf(pw), opp = pw && pw.bar && !this.AB[this.norm(pw.t)] ? pw.t : null; /* v2.62: depois de uma barra */
    let c1 = []; try { c1 = await this.read(w, page, pre); } catch (_) {} if (gone()) return; /* a palavra sozinha, com as anteriores de contexto (lê melhor a palavra pela metade) */
    const R = []; for (const s of [c1[0], w.t, c1[1], c1[2], w.alts[0]]) { const t = this.tok(s); if (t && !/\s/.test(t) && !R.includes(t)) R.push(t); }
    if (!R.length) return this.relit();
    this.keepLine(page.id, L, r.c[0]); const ctx = this.ctxOf(page, L, r.W, wi), C = await this.rankCands(R, prev, w, ctx, opp); if (gone()) return; if (!C.length) return this.hideStrip(); /* v2.23.2: sem sugestão para esta palavra: as antigas (apagadinhas) saem */
    const est = this.est(w, R[0], this.refXh(page.id, r.W, wi)), gaps = []; for (let i = 1; i < r.W.length; i++) { const g = r.W[i].x1 - r.W[i - 1].x2; if (g > 0 && !r.W[i - 1].bar) gaps.push(g); } gaps.sort((a, b) => a - b);
    const mg = this.wordGap(), wg = (gaps.reduce((a, g) => a + clamp(g / est.xh, 0.6 * mg, 1.5 * mg), 2 * mg) / (gaps.length + 2)) * est.xh; /* v2.46: o espaço entre palavras dele (medido nas notas) puxado pelos vãos desta linha. Antes, com 2 vãos valia o maior */
    this.note({ t: R.join(' / '), bad: [], n: 1, sug: C.map((c) => c.w) });
    this.showStrip({ pg: page.id, C, ctx, r0: R[0], w: { ids: w.items.map((o) => o.e.id), box: { x: w.x1, y: w.y1, w: w.x2 - w.x1, h: w.h }, xh: est.xh, items: w.items }, est, st: this.styleOf(w.items), fit: this.fitOf([this.sxOf(w, R[0], est.xh), this.sxOf(w, R[0], est.xh), ...r.W.slice(Math.max(0, wi - 6), wi).map((x) => this.sxOf(x, x.t, this.est(x, x.t).xh))]), wg, x2: w.x2, top: Math.min(w.y1, est.base - est.xh) });
  },
  /* distância (Damerau, acento 0,25) entre a e o COMEÇO de b (o melhor tamanho entre |a|−lim e |a|+lim) */
  pdist(a, b, lim) {
    const n = a.length, m = Math.min(b.length, n + lim), A = this.ACC; if (m < n - lim) return lim + 1;
    let pp = null, p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) { const c = [i]; let mn = i;
      for (let j = 1; j <= m; j++) { const x = a[i - 1], y = b[j - 1], sc = x === y ? 0 : (A[x] || x) === (A[y] || y) ? 0.25 : 1; let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + sc);
        if (pp && i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) v = Math.min(v, pp[j - 2] + 1); c[j] = v; if (v < mn) mn = v; }
      if (mn > lim) return lim + 1; pp = p; p = c; }
    let d = lim + 1; for (let j = Math.max(0, n - lim); j <= m; j++) d = Math.min(d, p[j]); return d;
  },
  /* leituras R da palavra (R[0] = o que está escrito) → até 3 opções {w, k: 'add' continua | 'rep' troca | 'next' próxima palavra, s} */
  async rankCands(R, prev, w, ctx, opp) {
    this.buckets(); this.firsts(); const A = this.ACC, U = (this.lm && this.lm.u) || {}, best = new Map(), md = ctx != null && typeof LM !== 'undefined' && LM.on(), N = md ? this.nf : Math.min(this.nf, 60000); let t0 = performance.now();
    const ok = (x) => /^[\p{L}]+(?:-[\p{L}]+)*$/u.test(x), n0 = this.norm(R[0]);
    if (!this._vp || this._vpOf !== this.lm) { this._vpOf = this.lm; this._vp = Object.keys(U).filter((x) => x.length >= 3 && !((this.rank.get(x) ?? 1e9) < N) && (this.rank.has(x) || this.en.has(x) || U[x] >= 3) && !this.accentOf(x)); } const VP = this._vp; /* o vocabulário pode ser refeito no meio da conta */ /* palavras das suas notas fora das 60 mil comuns (termos técnicos, impessoalidade) */
    for (let i = 0; i < Math.min(R.length, 4); i++) {
      const n = this.norm(R[i]); if (!ok(n)) continue; const L = n.length; if (L < 2) continue;
      if (R.slice(0, i).some((r) => this.norm(r) === n)) continue; const pr = -0.8 * i, a0 = A[n[0]] || n[0], a1 = A[n[1]] || n[1];
      const lim = i >= 2 ? 0 : L >= 6 ? 2 : L >= 3 ? 1 : 0; /* 3ª leitura em diante: só o começo exato (a busca com erro custa ~3× mais) */
      const mk = this.mask(n), test = (x) => { if (x.length < L - 1 || x === n0) return; const d = this.pdist(n, x, lim); if (d > lim) return; const s = pr - 2 * d - (x.length < L ? 0.6 : 0); const o = best.get(x); if (!o || o.s < s) best.set(x, { w: x, s }); };
      const ph = L >= 3 && this.byPhon(n); if (ph && ph !== n) { const s = pr - 1.2, o = best.get(ph); if (!o || o.s < s) best.set(ph, { w: ph, s }); } /* mesmo som (xuva → chuva) */
      if (!lim) { const I = L >= 3 ? this.byPre.get(n.slice(0, 3)) || [] : null; if (I) { for (const k of I) { if (k >= N) break; if (this.words[k].startsWith(n)) test(this.words[k]); } } else for (let k = 0; k < 20000; k++) if (this.words[k].startsWith(n)) test(this.words[k]); }
      else for (let k = 0; k < N; k++) { if ((this._f0[k] !== a0 && this._f1[k] !== a1) || this.bits(mk & ~this._ms[k]) > lim) { if ((k & 8191) === 0 && performance.now() - t0 > 6) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } continue; } test(this.words[k]); if ((k & 2047) === 0 && performance.now() - t0 > 6) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } }
      if (md && this.ledOn(ctx)) { const q = this.strip(n); for (const x of this.CONTAS) if (this.strip(x).startsWith(q)) test(x); } /* lançamento: conta que não está entre as 20 mil mais comuns (duplicatas) também entra com 2 letras */
      if (opp) { const q = this.strip(n); for (const x of this.oppo(opp)) if (this.strip(x).startsWith(q)) test(x); } /* fungível / in… → infungível */
      for (const x of VP) { if ((A[x[0]] || x[0]) !== a0 && (A[x[1]] || x[1]) !== a1) continue; test(x); }
    }
    const k0 = ok(n0) && this.known(n0) && !(opp && n0.length < 4 && this.oppo(opp).some((x) => x.startsWith(n0))); /* "Divisíveis / in" é o começo de indivisíveis, não a palavra "in" */ let out = await this.rankLM(best, n0, k0, prev, ctx, R[0], opp);
    if (!out) { out = []; /* sem o modelo de português (js/lm.js): frequência + pares das notas */
      const OP = new Set(opp ? this.oppo(opp) : []); for (const o of best.values()) { o.s += this.lmScore(o.w, prev) + (OP.has(o.w) ? 4 : 0); o.k = o.w.startsWith(n0) ? 'add' : 'rep'; if (o.k === 'rep' && k0) o.s -= 1.5; out.push(o); } /* o que está escrito já é palavra: trocar fica menos provável */
      /* palavra já inteira → a próxima: P(próxima | esta) dos pares das suas notas (≥ 2 vezes, ≥ 5%) */
      if (k0) { const sd = this.lmScore(n0, prev); out.self = sd; for (const [x, p] of this.nextOf(n0)) out.push({ w: x, k: 'next', s: sd + Math.log(p), q: p }); } }
    out.sort((a, b) => b.s - a.s); if (w && this.handOk(R[0])) this.inkRank(out, R[0], w); this.chance(out); const cap = /^\p{Lu}/u.test(R[0]), all = R[0].length > 1 && R[0] === R[0].toUpperCase();
    return out.slice(0, 3).map((o) => ({ ...o, w: o.k === 'next' ? o.w : all ? o.w.toUpperCase() : cap ? o.w[0].toUpperCase() + o.w.slice(1) : o.w }));
  },
  /* v2.49: a chance de cada opção (0 a 1), contando também "a palavra já acabou aqui" (out.self); a próxima palavra = chance de ter acabado × chance dela */
  chance(out) { const L = out.filter((o) => o.k !== 'next').map((o) => o.s), sf = out.self; if (sf != null) L.push(sf); if (!L.length) return; const m = Math.max(...L), e = (v) => Math.exp((v - m) / this.CT), Z = L.reduce((a, v) => a + e(v), 0); for (const o of out) o.p = o.k === 'next' ? (sf != null ? (e(sf) / Z) * (o.q || 0) : 0) : e(o.s) / Z; },
  CT: 0.5,
  nextOf(w) { const L = (this.lmNext && this.lmNext.get(w)) || [], U = (this.lm && this.lm.u) || {}, tot = Math.max(U[w] || 0, L.reduce((s, x) => s + x[1], 0)); return L.map(([x, n]) => [x, n / Math.max(1, tot)]).filter((x) => x[1] >= 0.05 && x[0].length > 1); },

  /* ---------- barra solta (v2.45; o modelo da v2.22.3, pedido dele em 25/12: dentro da barra de espessuras "ficou ruim") ----------
     Fica onde ele deixar (S.splDock, frações da tela), arrasta pela alça ou por qualquer palavra. O que fazia a v2.22.3 piscar não volta: os 3 lugares
     têm largura fixa, a caneta só apaga as palavras (.old) sem mexer na barra, e o texto só troca se mudou. Sem sugestão por 2,5 s ela fica quase
     invisível (.idle) e a caneta escreve através dela; só a alça continua tocável. Cores, transparência e tamanho: S.splBar (barConf). */
  BAR: { bg: 'auto', hi: '', st: 'cheio', op: 72, sz: 100, idle: 16 },
  BGS: { auto: ['Tema do app', '', ''], claro: ['Claro', '#fcfbf7', '#2a2c30'], escuro: ['Escuro', '#25231f', '#ebe7df'], sepia: ['Sépia', '#f1e4c8', '#4a3b22'], petroleo: ['Petróleo', '#17404c', '#e4f0f3'] },
  HIS: ['', '#2563eb', '#2f855a', '#b45309', '#c2410c', '#6b7280'],
  barCfg() { return { ...this.BAR, ...(this.S.splBar || {}) }; },
  /* preto ou branco por cima da cor */
  onCol(h) { const c = hexToRgba(h) || { r: 0, g: 0, b: 0 }; return (c.r * 299 + c.g * 587 + c.b * 114) / 1000 > 150 ? '#1f2226' : '#ffffff'; },
  skin(d) {
    const c = this.barCfg(), B = this.BGS[c.bg], bg = B ? B[1] || 'var(--ch)' : c.bg, fg = B ? B[2] || 'var(--chfg)' : this.onCol(c.bg), V = { '--sb': bg, '--sf': fg, '--sh': c.hi || 'var(--chacc)', '--sht': c.hi ? this.onCol(c.hi) : 'var(--splon)', '--so': c.op + '%', '--sk': c.sz / 100, '--si': c.idle / 100 };
    for (const k in V) d.style.setProperty(k, V[k]); d.dataset.st = c.st; return d;
  },
  barMk() { const d = el('div', { class: 'spl-strip old' }, el('i', { class: 'spl-grip', 'aria-hidden': 'true' })); for (let i = 0; i < 3; i++) { const b = el('button', { class: 'spl-chip' }); b._k = -1; d.append(b); } return this.skin(d); },
  /* cria, atualiza ou tira a barra (Toolbar.renderOptions chama a cada troca de ferramenta) */
  barSync() {
    const on = this.inBar() && Editor.note && Editor.tool === 'pen'; let d = this._bar; if (!on) { if (d) d.remove(); this._bar = null; return null; } if (d && d.isConnected) { this.barCheck(); this.skin(d); this.placeDock(); return d; }
    d = this._bar = this.barMk(); d.id = 'splBar'; d.classList.add('idle'); $('#editor').append(d); let g = null;
    d.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (g) return; const q = d.getBoundingClientRect(); g = { id: e.pointerId, x: e.clientX, y: e.clientY, l: q.left, t: q.top, mv: false, chip: e.target.closest('.spl-chip') }; g.w = g.chip ? g.chip.title : ''; try { d.setPointerCapture(e.pointerId); } catch (_) {} });
    d.addEventListener('pointermove', (e) => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.mv && Math.hypot(dx, dy) < 9) return; g.mv = true; d.classList.add('drag'); this.placeDock(g.l + dx, g.t + dy); });
    const up = (e) => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); e.preventDefault(); const G = g; g = null; d.classList.remove('drag');
      if (G.mv) { const q = d.getBoundingClientRect(); this.S.splDock = { x: +(q.left / innerWidth).toFixed(4), y: +(q.top / innerHeight).toFixed(4) }; Store.saveSettings(); return; }
      const k = G.chip ? G.chip._k : -1; if (e.type === 'pointerup' && k >= 0 && this.sbar && this.sbar.C[k] && this.sbar.C[k].w === G.w && G.chip.title === G.w) this.accept(k); }; /* escreve a palavra em que ele encostou, nunca a que entrou no lugar dela nesse meio-tempo */
    d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up); d.addEventListener('click', (e) => e.stopPropagation());
    if (!this._rz) { this._rz = () => this.placeDock(); addEventListener('resize', this._rz); }
    this.barCheck(); this.placeDock(); this.fillBar(); return d;
  },
  placeDock(l, t) {
    const d = this._bar; if (!d || !d.isConnected) return; const W = innerWidth, H = innerHeight, bw = d.offsetWidth, bh = d.offsetHeight, P = this.S.splDock;
    if (l == null) { l = P ? P.x * W : (W - bw) / 2; t = P ? P.y * H : H - bh - 74; } /* padrão: embaixo, no meio, acima da barra de espessuras */
    d.style.left = Math.round(clamp(l, 4, Math.max(4, W - bw - 4))) + 'px'; d.style.top = Math.round(clamp(t, 4, Math.max(4, H - bh - 4))) + 'px';
  },
  /* v2.48 (relato dele, 25/12: "às vezes clico fora e não consigo mais clicar na sugestão que vejo ali"): palavra visível = palavra que dá para tocar.
     `sbar` só vira null quando os lugares são esvaziados. Tocar fora não faz nada; a caneta deixa as palavras apagadinhas (.old) e elas continuam
     valendo até chegarem as novas (accept junta os traços feitos depois). .wr = 350 ms depois de cada traço a caneta ainda escreve através da barra. */
  dim() { const b = this._bar; if (this.sbar) this.sbar.old = 1; if (!b) return; b.classList.add('old', 'wr'); clearTimeout(this._wrT); this._wrT = setTimeout(() => b.classList.remove('wr'), 350); },
  relit() { const S = this.sbar; if (S) { S.old = 0; if (this._bar) this._bar.classList.remove('old'); this.ghBack(); } },
  /* a palavra das sugestões ainda está na folha, no mesmo tamanho? (apagada, desfeita ou outra nota: os lugares ficam vazios). Movida: acompanha. */
  barCheck() {
    const S = this.sbar; if (!S) return; const pg = this.page(S.pg), E = pg && S.w.ids.map((id) => pg.elements.find((e) => e.id === id)); if (!E || E.some((e) => !e)) return this.hideStrip();
    const B = bboxUnion(E), o = S.w0 || (S.w0 = { ...S.bb }); if (Math.abs(B.w - o.w) > 1 || Math.abs(B.h - o.h) > 1) return this.hideStrip();
    const dx = B.x - o.x, dy = B.y - o.y; if (Math.abs(dx) + Math.abs(dy) > 0.01) { S.w.box = { ...S.w.box, x: S.w.box.x + dx, y: S.w.box.y + dy }; S.x2 += dx; S.est = { ...S.est, base: S.est.base + dy }; S.w0 = { ...B }; S.g = null; }
  },
  fillBar() {
    const box = this._bar, S = this.sbar; if (!box) return; if (S) S.el = box; const rest = () => { clearTimeout(this._idT); this._idT = setTimeout(() => { if (!this.sbar) box.classList.add('idle'); }, 2500); };
    const o = S ? [S.C[1], S.C[0], S.C[2]] : [], tok = (this._fillTok = (this._fillTok || 0) + 1), B = [...box.querySelectorAll('.spl-chip')];
    const txt = (c) => (c ? (c.k === 'next' ? '→ ' + c.w : c.w) : ''), diff = B.some((b, i) => b.textContent !== txt(o[i]));
    const put = () => { if (tok !== this._fillTok) return; B.forEach((b, i) => { const c = o[i], n = txt(c).length; b._k = c ? S.C.indexOf(c) : -1; b.textContent = txt(c); b.title = c ? c.w : ''; b.className = 'spl-chip' + (c && c === S.C[0] ? ' best' : '') + (c && c.k === 'next' ? ' next' : '') + (n > 15 ? ' xxs' : n > 13 ? ' xs' : n > 11 ? ' sm' : ''); }); box.classList.toggle('old', !!(S && S.old)); box.classList.remove('fade'); if (S) { clearTimeout(this._idT); box.classList.remove('idle'); } else rest(); };
    if (!diff || !B.some((b) => b.textContent) || box.classList.contains('fade')) return put(); /* mesmas palavras ou vazia antes: nada se mexe, só acende */
    box.classList.add('fade'); setTimeout(put, 150);
  },
  showStrip(S) {
    this.sbar = S.C.length ? S : null; if (!this.sbar) return this.hideStrip(); S.el = this._bar || document.createElement('i'); S.old = 0;
    const pg = this.page(S.pg), E = pg ? S.w.ids.map((id) => pg.elements.find((e) => e.id === id)).filter(Boolean) : []; S.bb = E.length ? bboxUnion(E) : null; S.w0 = null; S.all = new Set(pg ? this.pens(pg).map((e) => e.id) : []); /* all = o que já estava escrito: o que vier depois é novo */
    this.fillBar(); this.ghMk(S); if (S.g) Editor.requestRender();
  },
  /* sem sugestão: os lugares ficam vazios (full = sugestões desligadas: tira a parte da barra) */
  hideStrip(full) { if (this.sbar && this.sbar.g) Editor.requestRender(); this.sbar = null; if (full) { this.barSync(); return; } this.fillBar(); },
  /* o que foi escrito depois das sugestões, na altura desta linha: more = continua a palavra (ou, com next, já é a palavra seguinte); after = o resto, à direita */
  since(S, page, next) {
    const b = S.w.box, xh = S.est.xh, y1 = S.est.base - 2.2 * xh, y2 = S.est.base + 1.2 * xh, N = this.pens(page).filter((e) => !S.all.has(e.id)).map((e) => ({ e, b: elBBox(e) })).filter((o) => { const cy = o.b.y + o.b.h / 2; return cy > y1 && cy < y2 && o.b.x > b.x - 0.5 * xh; }).sort((p, q) => p.b.x - q.b.x);
    const more = [], g = 0.55 * S.wg; let x = S.x2 + (next ? 1.8 * S.wg - g : 0); for (const o of N) { if (o.b.x > x + g) break; if (next && o.b.x + o.b.w / 2 < S.x2) continue; more.push(o.e); x = Math.max(more.length === 1 && next ? 0 : x, o.b.x + o.b.w); }
    const M = new Set(more.map((e) => e.id)), after = this.pens(page).filter((e) => { if (M.has(e.id) || S.w.ids.includes(e.id)) return false; const q = elBBox(e), cy = q.y + q.h / 2; return cy > y1 && cy < y2 && q.x >= Math.max(S.x2, more.length ? x : 0) - 0.5; });
    return { more, after };
  },
  /* abre lugar: leva o resto da linha para a direita até começar em x (só se couber na folha) */
  shove(page, after, x) { if (!after.length) return; const B = bboxUnion(after), dx = r2(x - B.x); if (dx <= 0.5 || B.x + B.w + dx > page.w - 2) return; for (const e of after) Editor.recReplace(page, e, { ...e, pts: Array.from(e.pts, (v, i) => (i % 3 === 0 ? r2(v + dx) : v)) }); },
  accept(k) {
    this.barCheck(); const S = this.sbar, c = S && S.C[k]; this.hideStrip(); if (!c) return; const page = this.page(S.pg); if (!page) return;
    let x2 = S.x2, word = c.w; const at = { x: S.w.box.x + Math.min(S.w.box.w, S.est.xh) / 2, y: S.est.base - S.est.xh / 2 }, { more, after: after0 } = this.since(S, page, c.k === 'next'), after = Editor.sameCell(page, at, after0), grow = (sy) => Editor.tableWord(page, [...S.w.ids, ...sy.els, ...after].map((e) => e.id || e), at), /* v2.57.1: numa tabela, a célula abre espaço para a palavra */ fail = (m) => { this.sbar = S; this.fillBar(); if (m) toast(m, 1400); }; let ids = S.w.ids; let fd = null; const gs = S.g && S.g.k === k ? S.g.sy : null; /* v2.49: os traços que já estavam apagadinhos na folha */
    if (c.k === 'next') { /* o que ele já tinha começado da próxima palavra dá lugar a ela */
      const sy = gs || this.synth(c.w, { x: S.x2 + S.wg, base: S.est.base, xh: S.est.xh, ...S.st, ...S.fit }); if (!sy.els.length) return; if (sy.x2 > page.w - 2) return fail('A palavra não cabe nesta linha');
      for (const e of more) Editor.recRemove(page, e); this.shove(page, after, sy.x2 + S.wg); for (const e of sy.els) Editor.recAdd(page, e); grow(sy); Editor.opCommit(); x2 = sy.x2; fd = sy.fd; ids = sy.els.map((e) => e.id); }
    else if (c.k === 'add' && !more.length) { const rest = c.w.slice(S.r0.length); if (!rest) return; const sy = gs || this.synth(rest, { x: S.x2, after: S.r0.slice(-1), base: S.est.base, xh: S.est.xh, cap: S.est.cap, ...S.st, ...S.fit }); if (!sy.els.length) return; this.shove(page, after, sy.x2 + S.wg); for (const e of sy.els) Editor.recAdd(page, e); grow(sy); Editor.opCommit(); x2 = sy.x2; fd = sy.fd; ids = [...ids, ...sy.els.map((e) => e.id)]; }
    else { /* troca a palavra inteira, com as letras que vieram depois da leitura */
      const B = more.length ? bboxUnion([...S.w.ids.map((id) => page.elements.find((e) => e.id === id)), ...more]) : null, box = B ? { x: S.w.box.x, y: Math.min(S.w.box.y, B.y), w: Math.max(S.w.box.w, B.x + B.w - S.w.box.x), h: Math.max(S.w.box.y + S.w.box.h, B.y + B.h) - Math.min(S.w.box.y, B.y) } : S.w.box;
      const r = this.replace(page, { ids: [...S.w.ids, ...more.map((e) => e.id)], box, xh: S.est.xh, base: more.length ? S.est.base : null, cap: S.est.cap, word: S.r0 }, c.w, S.fit); if (!r) return fail(); x2 = r.x2; fd = r.fd; ids = r.els.map((e) => e.id); }
    if (fd) { Fades.resume(fd); S.st = { ...S.st, fd }; } /* a escrita dele e a próxima palavra seguem dali */
    this.land(page, Editor.undoStack[Editor.undoStack.length - 1]); Editor.inkAt(page, ids); /* v2.69: a palavra do app conta como a última escrita (botão de avançar) */ this.feedback(word, 2); Editor.requestRender(); if (navigator.vibrate) navigator.vibrate(10);
    /* como no teclado: depois de escolher, já mostra a próxima palavra (se as suas notas tiverem pares com esta) */
    const ctx = S.ctx == null ? null : c.k === 'next' ? (S.ctx + ' ' + S.r0).trim() : S.ctx, tk = (this._nxT = (this._nxT || 0) + 1), last = this._lastId;
    this.nextWords(ctx, word).then((nw) => { if (tk !== this._nxT || this.sbar || !nw.length || Editor.action || this._lastId !== last) return; this.showStrip({ ...S, C: nw, aft: 1, ctx, r0: word, x2, w: { ...S.w, ids, box: { ...S.w.box, x: Math.max(S.w.box.x, x2 - 2 * S.est.xh) } }, el: null, raf: 0 }); }).catch(() => {}); /* a faixa vai para o fim do que já está escrito */
  },
  /* ---------- v2.16: vocabulário das suas notas (palavras + pares de palavras), refeito 1×/dia em segundo plano ----------
     meta 'spellLM' = {at, u: {palavra: n}, b: {"ant prox": n}} (derivado, não vai no backup); S.completeFb = {palavra: −3…6} (aceitas/ignoradas, vai). */
  lm: null, _lmP: null,
  loadLM() {
    if (!this._lmP) this._lmP = DB.get('meta', 'spellLM').then((m) => { if (m && m.u) this.setLM(m); if (!m || !m.k || m.v !== 3 || Date.now() - (m.at || 0) > 864e5) setTimeout(() => this.buildLM().catch((e) => logError(e, 'vocabulário do completar')), 20000); }).catch(() => {});
    return this._lmP;
  },
  setLM(m) { this.lm = m; this._vp = null; this._docs = new Set(m.k || []);
    const X = new Map(); for (const [k, n] of Object.entries(m.b || {})) { const i = k.indexOf(' '); if (i < 1) continue; const a = k.slice(0, i); let L = X.get(a); if (!L) X.set(a, (L = [])); L.push([k.slice(i + 1), n]); } /* v2.22: próxima palavra (pares das suas notas e PDFs) */
    for (const L of X.values()) { L.sort((p, q) => q[1] - p[1]); L.length = Math.min(L.length, 8); } this.lmNext = X; },
  async buildLM() {
    if (this._lmBusy) return; this._lmBusy = 1;
    try {
      await this._p; const U = new Map(), B = new Map(), K = new Map(), RX = /[\p{L}]+(?:-[\p{L}]+)*/gu;
      const add = (t, doc) => { let prev = null; for (const w0 of String(t || '').replace(/(^|[\s(])[DC]\s?[-–—]\s?(?=\p{L}{3})/gu, '$1 ').replace(/(^|[\s(])([cps])\s?\/\s?(?=\p{L}{2})/giu, (_, a, b) => a + this.AB[b.toLowerCase()] + ' ').toLowerCase().normalize('NFC').match(RX) || []) { const w = w0; if (w.length < 2 && !/[aoeàéó]/.test(w)) { prev = null; continue; } /* v2.48: a, o, e, é contam: são elas que dizem o gênero e o número da próxima */ U.set(w, (U.get(w) || 0) + 1); if (doc && w.length > 3) K.set(w, (K.get(w) || 0) + 1); if (prev) { const k = prev + ' ' + w; B.set(k, (B.get(k) || 0) + 1); } prev = w; } };
      const ids = Object.keys(Store.heads || {}); let n = 0;
      for (const id of ids) { const h = Store.heads[id]; if (!h) continue; add(h.title, 1); for (const t of h.texts || []) add(t[2], 1);
        let note = null; try { note = await DB.get('notes', id); } catch (_) {} /* só o registro da nota (com a leitura de cada página), sem carregar os traços; textos digitados vêm do h.texts */
        if (note) for (const pg of note.pages || []) if (pg.ocr) { const F = pg.ocr.fix; add(F && F.text && F.sig === pg.ocr.sig ? F.text : pg.ocr.text); } /* v2.48: a leitura corrigida é {sig, text}; o objeto inteiro virava as palavras "object object" */
        if (++n % 5 === 0) await sleep(30); }
      for (const k of await DB.keys('meta')) { if (typeof k !== 'string' || !k.startsWith('pdftxt:')) continue; const I = await DB.get('meta', k); if (I && I.pages) for (const ls of Object.values(I.pages)) { add((ls || []).map((l) => l[0]).join(' '), 1); } await sleep(20); }
      const top = (M, min, max) => Object.fromEntries([...M.entries()].filter((x) => x[1] >= min).sort((a, b) => b[1] - a[1]).slice(0, max));
      const m = { v: 3, at: Date.now(), u: top(U, 2, 40000), b: top(B, 2, 40000), k: [...K].filter(([w, n]) => n >= 3 && !(this.rank && this.rank.has(w)) && !this.en.has(w) && !this.inForms(w) && !this.accentOf(w) && !this.accForms(w).length).sort((a, b) => b[1] - a[1]).slice(0, 8000).map((x) => x[0]) }; /* v2.45: k = palavras digitadas ou dos PDFs que o dicionário não tem (aziendas…): valem como certas */ await DB.put('meta', m, 'spellLM'); this.setLM(m);
    } finally { this._lmBusy = 0; }
  },
  /* v2.22: só conta o que você ESCOLHEU (a faixa aparece sempre; seguir escrevendo não é "errado"). Os negativos antigos (fantasma ignorado) não pesam mais. */
  feedback(w, d) { if (!w || d <= 0) return; const S = this.S, F = (S.completeFb = S.completeFb || {}), n = this.norm(w); F[n] = clamp(Math.max(0, F[n] || 0) + d, 0, 6); const ks = Object.keys(F); if (ks.length > 2000) delete F[ks[0]]; Store.saveSettings(); },
  /* chance de uma palavra (maior = mais provável): frequência geral + vocabulário das suas notas + par com a anterior + escolhidas */
  lmScore(w, prev) {
    const U = (this.lm && this.lm.u) || {}, Bg = (this.lm && this.lm.b) || {}, F = this.S.completeFb || {}, r = this.rank.get(w), gen = r != null && r < this.nf ? -0.35 * Math.log10(r + 10) : r != null ? -2.2 : -3;
    return gen + 1.1 * Math.log1p(U[w] || 0) + (prev ? 2.2 * Math.log1p(Bg[prev + ' ' + w] || 0) : 0) + 0.8 * Math.max(0, F[w] || 0);
  },
  /* ---------- toques ---------- */
  tap(page, x, y, pen) {
    if (!pen && this.ghTap(page, x, y)) return true; /* v2.49: a palavra apagadinha (com a caneta: tapArm, no startDraw) */
    const m = this.markAt(page, x, y, pen); if (!m) return false; this.pop(page, m); return true;
  },
  /* palavra com ondinha neste ponto */
  markAt(page, x, y, pen) {
    const M = this.marks.get(page.id); return (M && M.find((m) => { const b = m.box, k = m.xh; return x >= b.x - k * 0.15 && x <= b.x + b.w + k * 0.15 && (pen ? y >= b.y + b.h - k * 0.1 && y <= b.y + b.h + k * 0.7 : y >= b.y - k * 0.2 && y <= b.y + b.h + k * 0.7); })) || null;
  },
  screen(page, x, y) { const E = Editor, pi = E.note.pages.indexOf(page), o = E.layout[pi], r = E.stage.getBoundingClientRect(), z = E.cam.z; return { x: r.left + (o.x + x - E.cam.x) * z, y: r.top + (o.y + y - E.cam.y) * z }; },
  pop(page, m) {
    const s = this.screen(page, m.box.x + m.box.w / 2, m.box.y + m.box.h + m.xh * 0.4), anc = el('div', { style: { position: 'fixed', left: s.x + 'px', top: s.y + 'px', width: '1px', height: '1px', pointerEvents: 'none' } }); document.body.append(anc);
    const go = (fn) => () => { closePop(); fn(); };
    openPop(anc, el('div', { class: 'spl-pop' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, `“${m.word}”`), el('small', {}, 'não está no dicionário'))),
      el('div', { class: 'spl-sugs' }, ...m.sug.map((w) => el('button', { class: 'spl-sug', onclick: go(() => this.replace(page, m, w)) }, w))),
      el('div', { class: 'spl-row' }, el('button', { class: 'btn', onclick: go(() => this.ignore(m.word)) }, 'Ignorar nesta nota'), el('button', { class: 'btn', onclick: go(() => this.addWord(m.word)) }, 'Adicionar ao dicionário'))), { onClose: () => anc.remove() });
  },
  drop(page, m) { const M = this.marks.get(page.id); if (M) { const i = M.indexOf(m); if (i >= 0) M.splice(i, 1); } Editor.requestRender(); },
  addWord(w) { const n = this.norm(w), S = this.S; S.spellWords = [...new Set([...(S.spellWords || []), n])].slice(-3000); Store.saveSettings(); for (const M of this.marks.values()) for (let k = M.length - 1; k >= 0; k--) if (this.norm(M[k].word) === n) M.splice(k, 1); Editor.requestRender(); toast(`“${w}” entrou no dicionário`, 1400); },
  clearMarks() { this.marks.clear(); this.hideStrip(!this.compOn()); this._pend.clear(); clearTimeout(this.spT); clearTimeout(this.cpT); if (typeof Editor !== 'undefined' && Editor.note) Editor.requestRender(); },
  replace(page, m, word, fit) {
    const els = m.ids.map((id) => page.elements.find((e) => e.id === id)).filter(Boolean); if (!els.length) return this.drop(page, m);
    const w = { items: els.map((e) => ({ e, b: elBBox(e) })), x1: m.box.x, x2: m.box.x + m.box.w, y1: m.box.y, y2: m.box.y + m.box.h, h: m.box.h, xh: m.xh };
    const est = m.base != null ? { base: m.base, xh: m.xh, cap: m.cap } : this.est(w, m.word), sy = this.synth(word, { x: m.box.x, base: est.base, xh: est.xh, cap: est.cap, ...this.styleOf(w.items, true), ...(fit || this.fitOf([this.sxOf(w, m.word, est.xh)])) }); /* v2.22.3: mesma largura (letras e espaços) da palavra que você escreveu */ if (!sy.els.length) return;
    const dx = r2(sy.x2 - w.x2), ids = new Set(m.ids), at = { x: m.box.x + Math.min(m.box.w, est.xh) / 2, y: est.base - est.xh / 2 }, stay = Editor.sameCell(page, at, this.pens(page).filter((e) => { const b = elBBox(e), cy = b.y + b.h / 2; return !ids.has(e.id) && cy >= w.y1 && cy <= w.y2; }));
    if (dx > 0.5) { /* empurra o resto da linha para a direita (se couber na folha) */
      const after = stay.filter((e) => elBBox(e).x >= w.x2 - 0.5);
      const mx = after.length ? Math.max(...after.map((e) => { const b = elBBox(e); return b.x + b.w; })) : 0;
      if (after.length && mx + dx <= page.w - 2) for (const e of after) Editor.recReplace(page, e, { ...e, pts: Array.from(e.pts, (v, i) => (i % 3 === 0 ? r2(v + dx) : v)) });
    }
    if (Editor._lastInk && ids.has(Editor._lastInk.id)) Editor.inkAt(page, sy.els.map((e) => e.id)); /* corretor trocou a última palavra */
    for (const e of els) Editor.recRemove(page, e); for (const e of sy.els) Editor.recAdd(page, e); Editor.tableWord(page, [...sy.els, ...stay].map((e) => e.id), at); Editor.opCommit();
    this.cache.set(sy.els.map((e) => e.id).sort().join(','), [word]); this.drop(page, m); return sy; /* v2.22: a faixa continua a partir do fim (x2) */
  },
  /* cor e caneta da MAIORIA dos traços da palavra (v2.49.1; antes, do 1º: vinha a cor do que estivesse colado antes dela) */
  styleOf(items, ini) { const N = new Map(), fd = Fades.ofWord(items, ini); let e = {}, mx = 0; for (const o of items) { const k = [fd ? '' : o.e.color, o.e.width, o.e.pen].join(), n = (N.get(k) || 0) + 1; N.set(k, n); if (n > mx) { mx = n; e = o.e; } } const pr = this.presOf(items.map((o) => o.e.pts || [])); return { color: e.color || '#222', width: e.width || 1.5, pen: e.pen, ...(pr != null ? { pr } : {}), ...(fd ? { fd } : {}) }; }, /* fd = degradê (Fades.ofWord); ini = palavra refeita desde o começo */

  /* ---------- minha letra ---------- */
  seg(w, t, any) {
    const ch = [...t]; if (ch.length < 2 || ch.length > 14) return null; const xh0 = w.xh, it = w.items.slice().sort((a, b) => a.b.x - b.b.x), C = [];
    const small = (o) => o.b.h < xh0 * 0.45 && o.b.w < xh0 * 0.7, grow = (k, o) => { k.items.push(o); k.x1 = Math.min(k.x1, o.b.x); k.x2 = Math.max(k.x2, o.b.x + o.b.w); k.y1 = Math.min(k.y1, o.b.y); k.y2 = Math.max(k.y2, o.b.y + o.b.h); };
    for (const o of it) { if (small(o)) continue; const k = C[C.length - 1]; if (k) { const ov = Math.min(k.x2, o.b.x + o.b.w) - Math.max(k.x1, o.b.x); if (ov > Math.min(k.x2 - k.x1, o.b.w) * 0.35) { grow(k, o); continue; } } C.push({ items: [o], x1: o.b.x, x2: o.b.x + o.b.w, y1: o.b.y, y2: o.b.y + o.b.h }); }
    for (const o of it) { if (!small(o)) continue; const cx = o.b.x + o.b.w / 2; let host = null, bd = Infinity; const cy = o.b.y + o.b.h / 2, up = cy < Math.min(...C.map((k) => k.y1)) + xh0 * 0.9; C.forEach((k, i) => { const c = C.length === ch.length ? ch[i].normalize('NFD') : '', quer = c && (up ? c.length > 1 && !/\u0327/.test(c) ? 1 : 'ijtf'.includes(c[0]) ? 1 : 0 : /\u0327/.test(c) ? 1 : 0), d = (cx < k.x1 ? k.x1 - cx : cx > k.x2 ? cx - k.x2 : 0) + (quer ? 0 : 0.3 * xh0); if (d < bd) { bd = d; host = k; } }); if (!host || bd > xh0 * 0.55) return null; grow(host, o); } /* v2.46: o sinal vai para a letra que pede sinal (o pingo um pouco à direita caía no "n" do lado, e o i ficava sem) */
    if (C.length !== ch.length) return null; if (any) return { C, ch };
    const XL = 'acemnorsuvwxz', ref = C.filter((k, i) => XL.includes(ch[i])); if (!ref.length) return null;
    const med = (a) => a.sort((p, q) => p - q)[a.length >> 1], xh = med(ref.map((k) => k.y2 - k.y1)), base = med(ref.map((k) => k.y2)); if (xh < 1) return null;
    for (let i = 0; i < C.length; i++) { const k = C[i], c = ch[i], h = k.y2 - k.y1, ced = /[çÇ]/.test(c), acc = (c.normalize('NFD').length > 1 && c !== 'ç') || /[A-ZÀ-Ý0-9]/.test(c) || 'bdfhklt'.includes(c);
      if (ced && k.y2 < base + 0.06 * xh) return null; /* v2.45: a cedilha fica EMBAIXO; o ç era tratado como letra com acento em cima e toda palavra com ç era descartada (0 amostras em 1.356 palavras) */
      if (XL.includes(c) && (h < 0.55 * xh || h > 1.6 * xh)) return null; if (acc && c !== 't' && k.y1 > base - 1.2 * xh) return null; if (c === 't' && k.y1 > base - 1.05 * xh) return null; if ('gjpqy'.includes(c) && k.y2 < base + 0.25 * xh) return null; }
    return { C, ch, xh, base };
  },
  /* v2.49.1 (print dele: "NBTC" + "HO" quase 2× maior): em sigla, a altura medida é a da MAIÚSCULA, não a do x. cap = essa altura (só o risco, sem a grossura) */
  CAP: 1.6,
  allCap(t) { const s = String(t || ''); return (s.match(/\p{L}/gu) || []).length > 1 && s === s.toUpperCase(); },
  /* altura do corpo da letra (o traço mais alto: acento e cedilha não contam) */
  bodyOf(S) { let h = 0, b = 0; for (const q of S) { let y1 = Infinity, y2 = -Infinity; for (let i = 1; i < q.length; i += 3) { y1 = Math.min(y1, q[i]); y2 = Math.max(y2, q[i]); } if (y2 - y1 > h) { h = y2 - y1; b = y2; } } return { h, b }; },
  /* maiúscula de sigla: todas com a mesma altura (CAP) e o pé na linha, venha a amostra de onde vier */
  capG(g) { if (!g) return g; const { h, b } = this.bodyOf(g.s); if (!(h > 0.3)) return g; const k = this.CAP / h; return { w: g.w * k, s: g.s.map((q) => q.map((v, i) => (i % 3 === 0 ? v * k : i % 3 === 1 ? (v - b) * k : v))) }; },
  /* v2.61.2 (4 relatos de 26/12: "fica pequena depois de colocar um acento", "por causa da primeira letra maiúscula"…): sem letra baixa no que está escrito
     ("é", "Di", "Adi", "O") a medida caía no acento, na maiúscula ou na haste. Agora cada letra diz o tamanho pela proporção que ELA tem na letra dele (prof,
     dos modelos da Minha letra) e vale a do meio; letras emendadas: pela altura do conjunto. markless tira o que está acima do traço mais alto (acento, til, pingo).
     ref = corpo das palavras vizinhas (refXh), que decide quando a leitura troca "o" por "O" */
  markless(w) { let m = w.items[0]; for (const o of w.items) if (o.b.h > m.b.h) m = o; return w.items.filter((o) => o === m || o.b.y + o.b.h / 2 >= m.b.y); },
  /* quanto a letra c sobe (a) e desce (d) da linha, em alturas do x, sem acento nem pingo */
  prof(c) {
    const L = (this.hand && this.hand.g[c]) || [], M = this._prof || (this._prof = new Map()), k = L.map((x) => x.src).join('|'), v = M.get(c); if (v && v.k === k) return v; const A = [], D = [];
    for (const x of L) { let y1 = 0, y2 = -9; const r = penRadius(x.sw || 0.1, 1); for (const q of x.s) if (!this.small(q)) for (let i = 1; i < q.length; i += 3) { y1 = Math.min(y1, q[i]); y2 = Math.max(y2, q[i]); } if (y2 > -9) { A.push(r - y1); D.push(Math.max(0, y2 + r)); } }
    const b = c.normalize('NFD')[0], md = (a) => a.sort((p, q) => p - q)[a.length >> 1], up = /[\p{Lu}\d]/u.test(b), o = A.length > 1 ? { k, a: md(A), d: md(D) } : { k, a: up ? this.CAP : 'bdfhkl'.includes(b) ? 1.7 : b === 't' ? 1.45 : 1, d: !up && 'gjpqy'.includes(b) ? 0.7 : 0 }; M.set(c, o); return o;
  },
  refXh(pg, W, wi) {
    const A = []; for (let i = wi - 1; i >= 0 && A.length < 5; i--) { const s = (W[i].t || '').length > 1 && this.seg(W[i], W[i].t); if (s) A.push(s.xh); }
    if (A.length) { const xh = A.sort((a, b) => a - b)[A.length >> 1]; this._xr = { pg, xh }; return xh; } return this._xr && this._xr.pg === pg ? this._xr.xh : 0; /* começo da linha: vale a última medida desta página */
  },
  /* v2.66.1 (relato de 27/12: "Sugestão indo pra baixo, notei algo parecido com o q"): letras encostadas não se separam, e a medida pelo conjunto errava quando a
     letra mais alta saía da conta (em "Prgra" o "P" ficava acima do "g" e passava por acento: sobrava só o "g", e a linha descia meia letra). Aqui cada traço é
     encaixado na letra a que pertence, da esquerda para a direita (um traço pode ser várias letras, uma letra pode ter vários traços, e um dos dois pode sobrar);
     ganha a linha e o tamanho em que tudo fica mais perto da proporção de cada letra (prof). P = proporções das letras lidas; ref = corpo das vizinhas */
  fitL(w, P, ref, at) { /* at = {xh, base} já medidos: só diz o custo deles */
    const mx = Math.max(...w.items.map((o) => o.b.h)), O = w.items.filter((o) => o.b.h >= 0.25 * mx).map((o) => ({ x1: o.b.x, x2: o.b.x + o.b.w, y1: o.b.y, y2: o.b.y + o.b.h, c: o.b.x + o.b.w / 2 })).sort((p, q) => p.c - q.c), n = O.length, m = P.length; if (!n || n > 40 || m > 24) return null;
    const md = (L) => L.sort((a, b) => a - b)[(L.length - 1) >> 1], u = ref || md(O.map((o) => o.y2 - o.y1)), G = [], Q = []; /* u = unidade das multas */
    for (let i = 0; i < n; i++) { G[i] = []; let g = null; for (let k = 1; k <= 4 && i + k <= n; k++) { const o = O[i + k - 1]; const sep = g ? Math.max(0, o.x1 - g.x2) : 0; g = g ? { x1: Math.min(g.x1, o.x1), x2: Math.max(g.x2, o.x2), y1: Math.min(g.y1, o.y1), y2: Math.max(g.y2, o.y2), f: g.f + 0.1 * u + 2 * sep } : { ...o, f: 0 }; G[i][k] = g; } }
    for (let j = 0; j < m; j++) { Q[j] = []; let a = 0, d = 0; for (let k = 1; j + k <= m; k++) { a = Math.max(a, P[j + k - 1].a); d = Math.max(d, P[j + k - 1].d); Q[j][k] = { a, d, f: (k - 1) * 0.12 * u }; } }
    const go = (xh, base) => { /* C[i][j] = custo de encaixar os i primeiros traços nas j primeiras letras */
      const C = [], B = []; for (let i = 0; i <= n; i++) { C.push(new Array(m + 1).fill(Infinity)); B.push([]); } C[0][0] = 0; const put = (i, j, c, b) => { if (c < C[i][j]) { C[i][j] = c; B[i][j] = b; } }, dif = (g, q) => Math.abs(g.y1 - base + q.a * xh) + Math.abs(g.y2 - base - q.d * xh) + g.f + q.f;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const c = C[i][j]; if (c === Infinity) continue; if (i < n) put(i + 1, j, c + 0.9 * u, [i, j]); if (j < m) put(i, j + 1, c + 0.7 * u, [i, j]);
        if (i < n && j < m) { for (let k = 1; k <= 4 && i + k <= n; k++) put(i + k, j + 1, c + dif(G[i][k], Q[j][1]), [i, j, G[i][k], Q[j][1]]); for (let k = 2; j + k <= m; k++) put(i + 1, j + k, c + dif(G[i][1], Q[j][k]), [i, j, G[i][1], Q[j][k]]); } }
      const S = []; let i = n, j = m; while (i || j) { const b = B[i][j]; if (b[2]) S.push([b[2], b[3]]); i = b[0]; j = b[1]; } return { c: C[n][m], S }; };
    if (at) return { ...at, c: go(at.xh, at.base).c / u / m };
    const y1 = Math.min(...O.map((o) => o.y1)), y2 = Math.max(...O.map((o) => o.y2)), a = Math.max(...P.map((p) => p.a)), d = Math.max(...P.map((p) => p.d)), h0 = (y2 - y1) / (a + d), T = [[h0, y2 - d * h0], [u, md(O.map((o) => o.y2))], [md(O.map((o) => o.y2 - o.y1)), md(O.map((o) => o.y2))]]; let best = null;
    for (let [xh, base] of T) for (let r = 0; r < 4; r++) { if (!(xh > 0)) break; const s = go(xh, base); if (!best || s.c < best.c) best = { c: s.c, xh, base }; if (!s.S.length) break; xh = md(s.S.map(([g, q]) => (g.y2 - g.y1) / (q.a + q.d))); base = md(s.S.map(([g, q]) => g.y2 - q.d * xh)); }
    return best && { xh: Math.max(2, best.xh), base: best.base, c: best.c / u / m };
  },
  /* v2.69.1 (relato de 28/12: "Sugestão em baixo e menor", com "co"): c, o, s, u, v, w, x e z têm a mesma forma maiúsculas e minúsculas. O leitor devolve "Co" para "co"
     e, pela proporção do C, a letra saía com metade do tamanho. Leitura com uma dessas maiúsculas → mede dos dois jeitos e fica o que encaixa melhor nos traços (c) e
     chega mais perto do corpo das palavras vizinhas (ref) */
  est(w, t, ref) {
    const A = this.est1(w, t, ref), lo = String(t || '').normalize('NFC').replace(/./gu, (c) => (/^[OCSUVWXZ]/.test(c.normalize('NFD')) ? c.toLowerCase() : c)); if (lo === t || [...lo].length < 2) return A;
    const B = this.est1(w, lo, ref), cc = A.c != null && B.c != null, k = (e) => (cc ? e.c : 0) + (ref ? 0.25 * Math.abs(Math.log2(e.xh / ref)) : 0); return k(B) < k(A) ? B : A;
  },
  est1(w, t, ref) {
    if (this.allCap(t)) { const mx = Math.max(...w.items.map((o) => o.b.h)), A = w.items.filter((o) => o.b.h >= 0.6 * mx), md = (L) => L.sort((a, b) => a - b)[L.length >> 1], rad = penRadius((w.items[0].e && w.items[0].e.width) || 1, 1), cap = Math.max(2, md(A.map((o) => o.b.h)) - 2 * rad); return { xh: cap / this.CAP, base: md(A.map((o) => o.b.y + o.b.h)) - rad, cap }; }
    const s = t && this.seg(w, t); if (s) return this.fitL(w, s.ch.map((c) => this.prof(c)), ref, { xh: s.xh, base: s.base }) || { xh: s.xh, base: s.base }; /* v2.73.1: com o custo. Sem ele, "spy" (o S medido como s) ganhava sempre de "Spy" no est */
    let ch = [...String(t || '')].filter((c) => /[\p{L}\d]/u.test(c)); const md = (L) => L.sort((a, b) => a - b)[(L.length - 1) >> 1], raw = this.xhOf({ items: this.markless(w) }), big = this.markless(w).filter((o) => o.b.h >= raw * 0.5);
    if (ch.length === 1 && ref && /^[ocsuvwxz]$/i.test(ch[0].normalize('NFD')[0])) ch = [Math.max(...big.map((o) => o.b.h)) > ref * Math.sqrt(this.CAP) ? ch[0].toUpperCase() : ch[0].toLowerCase()]; /* o ou O? a forma é a mesma: quem diz é o tamanho das vizinhas */
    const P = ch.map((c) => this.prof(c));
    if (ch.length > 1 && big.length) { const f = this.fitL(w, P, ref); if (f) return f; } /* v2.66.1 */
    if (!P.length || !big.length) return { xh: raw, base: w.y2 }; const y1 = Math.min(...big.map((o) => o.b.y)), y2 = Math.max(...big.map((o) => o.b.y + o.b.h)), a = Math.max(...P.map((p) => p.a)), d = Math.max(...P.map((p) => p.d)), xh = Math.max(2, (y2 - y1) / (a + d)); return { xh, base: y2 - d * xh }; /* emendada ou mal separada: a altura do conjunto */
  },
  /* v2.21.2 (pedido de 17/12: "me preocupo se está copiando letras que apaguei em seguida"): a palavra lida só vira amostra da sua letra
     depois de 20 s, e só se TODOS os traços dela continuam na folha sem mudança (apagar, desfazer, mover ou trocar pela correção → não aprende).
     As amostras guardam a nota (nid); ao abrir/escrever numa nota, as que vieram de traços que não existem mais nela são tiradas (pruneNote),
     e uma vez só as antigas (sem nid) são conferidas contra todas as notas do aparelho (pruneOld). */
  _lq: [], _lqT: 0,
  learnLater(page, w, t) {
    if (!this.hand || this._learned.has(w.key) || !Editor.note || w.items.some((o) => o.e.syn)) return; /* escrita gerada pelo app (sugestão/correção) não ensina a sua letra */ if (this._lq.some((q) => q.key === w.key)) return;
    this._lq.push({ key: w.key, pid: page.id, nid: Editor.note.id, w, t, at: Date.now() }); if (this._lq.length > 60) this._lq.shift();
    if (!this._lqT) this._lqT = setTimeout(() => this.learnFlush(), 21000);
  },
  learnFlush() {
    this._lqT = 0; const now = Date.now(), keep = [];
    for (const q of this._lq) {
      if (now - q.at < 20000) { keep.push(q); continue; }
      const note = Editor.note; if (!note || note.id !== q.nid) continue; /* a nota fechou: não dá para conferir, não aprende */
      const pg = note.pages.find((p) => p.id === q.pid); if (!pg) continue; const E = new Set(pg.elements);
      if (q.w.items.every((o) => E.has(o.e))) this.learn(q.w, q.t, q.nid); }
    this._lq = keep; if (keep.length) this._lqT = setTimeout(() => this.learnFlush(), 5000);
  },
  pruneNote(note) {
    const H = this.hand; if (!H || !note || note.pages.some((p) => !Array.isArray(p.elements))) return; /* página sem os traços carregados: não dá para conferir */ if (!note.pages.some((p) => p.elements.length)) return;
    const miss = new Set(); for (const M of [H.p, H.r, H.g]) for (const A of Object.values(M || {})) for (const x of A) if (x.nid === note.id) for (const i of x.src.split(',')) miss.add(i); if (!miss.size) return; for (const p of note.pages) for (const e of p.elements) if (miss.size && miss.has(e.id)) miss.delete(e.id); /* v2.65.0: procura só os traços das amostras (antes juntava os 60 mil da nota) */
    let n = 0; const ok = (x) => x.nid !== note.id || !x.src.split(',').some((i) => miss.has(i));
    for (const M of [H.p, H.r, H.g]) for (const k of Object.keys(M || {})) { const A = M[k], B = A.filter(ok); if (B.length === A.length) continue; n += A.length - B.length; M[k] = B; if (M === H.g) this.fill(k); else if (!B.length) delete M[k]; }
    if (n) { this.saveHand(); this.note({ t: `minha letra: ${n} amostra(s) de traços apagados removida(s)`, bad: [], n: 0 }); }
  },
  async pruneOld() {
    const H = this.hand; if (!H || H.pv || this._pvBusy || !Object.values(H.g).some((A) => A.some((x) => !x.nid))) { if (H && !H.pv && !this._pvBusy) { H.pv = 1; this.saveHand(); } return; }
    this._pvBusy = 1; const t0 = Date.now();
    try { if (DB.mem) return; const ids = new Set(), keys = await DB.keys('pages');
      for (let i = 0; i < keys.length; i++) { const els = await DB.get('pages', keys[i]); if (Array.isArray(els)) for (const e of els) if (e && e.id) ids.add(e.id); if (i % 20 === 19) await sleep(40); }
      if (!ids.size) return; let n = 0;
      for (const k of Object.keys(H.g)) { const A = H.g[k], B = A.filter((x) => x.nid || (x.t || 0) > t0 || x.src.split(',').every((i) => ids.has(i))); n += A.length - B.length; if (B.length) H.g[k] = B; else delete H.g[k]; }
      H.pv = 1; this.saveHand(); if (n) this.note({ t: `minha letra: ${n} amostra(s) antigas de traços apagados removida(s)`, bad: [], n: 0 });
    } catch (e) { logError(e, 'minha letra: conferir amostras antigas'); } finally { this._pvBusy = 0; }
  },
  learn(w, t, nid) {
    if (!this.hand || this._learned.has(w.key)) return; this._learned.add(w.key); if (this._learned.size > 2000) this._learned.clear();
    if (this.handOk(t) && this.fit(w, t).c > 0.11) return; /* v2.45: leitura errada que por acaso é palavra não ensina */
    /* v2.46: a escrita nova só entra como candidata (H.p); quem vira modelo é o pick, pela beleza. Letra que ainda não tem todos os modelos é escolhida na hora */
    const R = this.cut(w, t, nid); if (!R) return; const H = this.hand, P = H.p || (H.p = {}), go = new Set(), no = new Set(H.no || []);
    for (const x of R) { if (x.gaps) { if (!H.gp) for (const [, g] of x.gaps) if (g > -0.4 && g < 1) H.gap = clamp((H.gap ?? 0.22) * 0.92 + g * 0.08, -0.3, 0.7); continue; } if (!this.whole(x.c, x.s.s) || no.has(x.s.src)) continue; const A = P[x.c] || (P[x.c] = []); if (A.some((q) => q.src === x.s.src)) continue; A.push(x.s); while (A.length > 24) A.shift(); if (((H.g[x.c] || []).length) < this.MODELS) go.add(x.c); }
    H.n = (H.n || 0) + 1; this.saveHand(); (async () => { for (const c of go) await this.pick({}, c); })().catch((e) => logError(e, 'minha letra'));
  },
  fontGlyph(c) { const F = HAND_FONT[c]; if (!F) return null; return { w: F[0], s: F[1].split('|').map((str) => { const a = str.split(' ').map(Number), o = []; for (let i = 0; i < a.length; i += 2) o.push(a[i] / 100, a[i + 1] / 100, 0.5); return o; }) }; },
  MARKS: { '́': [[-0.1, 0, 0.15, -0.3]], '̀': [[0.1, 0, -0.15, -0.3]], '̂': [[-0.22, 0, 0, -0.28, 0.22, 0]], '̃': [[-0.28, -0.05, -0.14, -0.2, 0, -0.1, 0.14, 0, 0.28, -0.15]], '̈': [[-0.16, -0.08, -0.14, -0.1], [0.14, -0.08, 0.16, -0.1]] },
  glyph(c, sw) {
    const L = this.hand && this.hand.g[c]; if (L && L.length) { /* v2.15.5: prefere amostras escritas com espessura parecida (a letra muda de tamanho/forma com a caneta) */
      let P = L; if (sw) { const near = L.filter((x) => x.sw && Math.abs(Math.log(x.sw / sw)) < 0.35); if (near.length) P = near; }
      /* v2.21.2: fora as amostras de largura estranha (letra mal separada na leitura: encavalava na palavra trocada) e mais chance para as recentes */
      if (P.length >= 3) { const ws = P.map((x) => x.w).sort((a, b) => a - b), md = ws[ws.length >> 1], ok = P.filter((x) => Math.abs(Math.log(x.w / md)) < 0.3); if (ok.length) P = ok; }
      let tot = 0; const wt = P.map((_, i) => (tot += i + 1, i + 1)); let r = Math.random() * tot, s = P[P.length - 1]; for (let i = 0; i < P.length; i++) { r -= wt[i]; if (r <= 0) { s = P[i]; break; } }
      return this.dotted(c, s); }
    const f = this.fontGlyph(c); if (f) return f;
    const d = c.normalize('NFD'), b = d[0], mk = d.slice(1); if (!mk || b === c) return null;
    let g = this.glyph(b, sw); if (!g) return null; g = { w: g.w, s: g.s.slice() };
    if (mk.includes('̧')) g.s.push([g.w * 0.55, -0.08, 0.5, g.w * 0.54, 0.06, 0.5, g.w * 0.5, 0.2, 0.5]); /* cedilha */
    const M = [...mk].map((m) => this.MARKS[m]).filter(Boolean); if (!M.length) return g;
    if (b === 'i' || b === 'j') { const k = this.dotIdx(g.s); g.s = g.s.filter((st, i) => i !== k); } /* tira o pingo */
    let top = 0; for (const st of g.s) for (let i = 1; i < st.length; i += 3) top = Math.min(top, st[i]); const yb = Math.min(-1.2, top - 0.15), cx = g.w / 2;
    for (const m of M) for (const seg of m) { const o = []; for (let i = 0; i < seg.length; i += 2) o.push(cx + seg[i], yb + seg[i + 1], 0.5); g.s.push(o); }
    return g;
  },
  wordGap() { const H = this.hand; return (H && H.wg) || Math.max(1.15, (this.S.spellGap ?? 0.6) * 2); },
  tiny(q) { let x1 = 9, x2 = -9, y1 = 9, y2 = -9; for (let i = 0; i < q.length; i += 3) { x1 = Math.min(x1, q[i]); x2 = Math.max(x2, q[i]); y1 = Math.min(y1, q[i + 1]); y2 = Math.max(y2, q[i + 1]); } return x2 - x1 < 0.16 && y2 - y1 < 0.16; },
  dotOf(S) { let y = 9, x = 0; for (const q of S) for (let i = 0; i < q.length; i += 3) if (q[i + 1] < y) { y = q[i + 1]; x = q[i]; } return [x + 0.02, y - 0.3, 0.5, x + 0.04, y - 0.28, 0.5]; },
  /* v2.103.1 (relato de 01/01/2027: "a bolinha tá meio torta"): o pingo que o app escreve é sempre redondo, no lugar de costume dele. Antes o risquinho da amostra ia
     como estava e, com mais de 0,16 de altura de x, nem era reconhecido: o dotOf punha um segundo pingo por cima dele */
  dotIdx(S) { let k = -1, y = 9; if (S.length > 1) S.forEach((q, i) => { const b = this.sbox(q); if (b.w < 0.4 && b.h < 0.35 && b.y2 < -0.6 && b.y1 < y) { k = i; y = b.y1; } }); return k; },
  /* pingo em relação ao alto da haste: [para o lado, para cima, tamanho] */
  dotRel(S) { const k = this.dotIdx(S); if (k < 0) return null; let y = 9, x = 0; S.forEach((q, j) => { if (j !== k) for (let i = 0; i < q.length; i += 3) if (q[i + 1] < y) { y = q[i + 1]; x = q[i]; } }); const b = this.sbox(S[k]); return [(b.x1 + b.x2) / 2 - x, (b.y1 + b.y2) / 2 - y, Math.max(b.w, b.h), x, y]; },
  dotted(c, s) {
    if (c !== 'i' && c !== 'j') return { w: s.w, s: s.s }; const S = s.s, k = this.dotIdx(S), body = S.filter((_, i) => i !== k); if (!body.length) return { w: s.w, s: S };
    const R = (this.hand.g[c] || []).map((m) => this.dotRel(m.s)).filter(Boolean), md = (i, v) => { const a = R.map((q) => q[i]).sort((p, q) => p - q); return a.length ? a[(a.length - 1) >> 1] : v; }, mx = md(0, 0.03), my = md(1, -0.29), few = R.length < 3;
    const top = this.dotRel(k < 0 ? [...body, this.dotOf(body)] : S) || [0.03, -0.29, 0, 0, -1], near = (v, m, t) => (few && k >= 0 ? v : clamp(v, m - t, m + t)), x = top[3] + near(top[0], mx, 0.06), y = top[4] + Math.min(-0.16, near(top[1], my, 0.1)), q = clamp(md(2, 0.06) / 4, 0.01, 0.028), dot = []; for (let i = 0; i <= 8; i++) dot.push(x + q * Math.cos((i * Math.PI) / 4), y + q * Math.sin((i * Math.PI) / 4), 0.5);
    const ext = (A) => { const B = A.map((t) => this.sbox(t)), a = Math.min(...B.map((b) => b.x1)), b = Math.max(...B.map((t) => t.x2)); return [a, b - a]; }, o = ext(S), N = [...body, dot], n = ext(N), d = o[0] - n[0]; /* pingo que passava do lado já não empurra a letra vizinha */
    return { w: s.w + n[1] - o[1], s: Math.abs(d) < 0.001 ? N : N.map((t) => t.map((v, i) => (i % 3 ? v : v + d))) };
  },
  /* v2.22.3 (print de 17/12: a escrita gerada saía ~30% mais larga e espaçada que a sua): quanto a palavra escrita é mais estreita/larga do que
     as suas letras aprendidas + o espaço médio. A palavra gerada usa esse fator nas letras E nos espaços (antes, gapOf da v2.21.2 ajustava só
     o espaço, que não ia abaixo de −0,05: com letras coladas como as suas, a palavra ficava larga). */
  sxOf(w, t, xh) { const L = [...(t || '')].filter((c) => /\p{L}/u.test(c)); if (L.length < 2 || !(xh > 0)) return null; let nat = 0; const C = this.allCap(t); L.forEach((c, i) => { nat += this.typW(c, C) + (i ? this.gapOf(L[i - 1], c) : 0); }); return nat > 0 ? clamp((w.x2 - w.x1) / xh / nat, 0.5, 1.4) : null; },
  fitOf(list) { const v = list.filter((x) => x != null).sort((a, b) => a - b); const m = v.length ? v[(v.length - 1) >> 1] : 1; return { sx: this.hand && this.hand.gp ? clamp(m, 0.85, 1.15) : m }; }, /* v2.46: com os modelos e os espaços dele, a palavra quase não precisa ser esticada */
  typW(c, cap) { const L = this.hand && this.hand.g[c]; if (cap) { const W = (L && L.length ? L : [this.fontGlyph(c) || this.glyph(c)]).filter(Boolean).map((g) => this.capG(g).w).sort((a, b) => a - b); return W.length ? W[W.length >> 1] : 0.8; } if (L && L.length) { const ws = L.map((x) => x.w).sort((a, b) => a - b); return ws[ws.length >> 1]; } const f = this.fontGlyph(c) || this.glyph(c); return f ? f.w : 0.5; },
  /* pressão média dos traços (os pingos não contam) */
  presOf(S) { let t = 0, n = 0; for (const q of S) if (q.length > 9) for (let i = 2; i < q.length; i += 3) { t += q[i]; n++; } return n ? t / n : null; },
  /* texto → traços na letra dele. o: x (borda esquerda da tinta), base, xh, width, color, sx, after (última letra já escrita), pr (pressão da escrita em volta).
     x2 devolvido = borda direita da tinta. v2.46: cada amostra trazia a pressão do dia em que foi escrita (0,04 numas notas, 0,5 em outras: letra 2,4× mais
     grossa que a vizinha); agora a palavra toda fica com uma pressão só */
  synth(text, o) {
    const out = [], fd = o.fd ? { ...o.fd } : null, G = [...text].map((c) => { if (c === ' ') return null; const g = this.glyph(c, o.width && o.xh ? o.width / o.xh : 0); return o.cap ? this.capG(g) : g; }), PR = G.map((g) => (g ? this.presOf(g.s) : null)), pm = PR.filter((v) => v != null).sort((a, b) => a - b), pr = o.pr ?? pm[(pm.length - 1) >> 1] ?? 0.5, rad = penRadius(o.width || 1, 1); /* a mesma folga do elBBox */
    const sx = o.sx || 1, kx = o.xh * sx; /* v2.22.3: sx = largura da SUA escrita de agora ÷ a das amostras (letras e espaços juntos) */
    let x = o.x, end = o.x, pv = o.after || '', k = 0, mx = -Infinity;
    for (const c of text) { const g = G[k++], dp = pr - (PR[k - 1] ?? pr); if (c === ' ') { x = end + this.wordGap() * o.xh; pv = ''; continue; } if (!g) { x += 0.5 * kx; end = x; pv = ''; continue; }
      if (pv) x = end + (o.gap ?? this.gapOf(pv, c)) * kx; else { let x0 = Infinity; for (const s of g.s) for (let i = 0; i < s.length; i += 3) x0 = Math.min(x0, s[i]); x += rad - x0 * kx; } /* a amostra tem uma folga antes da tinta: no começo da palavra ela sai */
      for (const s of g.s) { const pts = []; for (let i = 0; i < s.length; i += 3) { const px = r2(x + s[i] * kx); if (px > mx) mx = px; pts.push(px, r2(o.base + s[i + 1] * o.xh), +clamp((s[i + 2] ?? 0.5) + dp, 0.01, 1).toFixed(3)); } if (pts.length === 3) pts.push(pts[0] + 0.05, pts[1], pts[2]);
        const e = { id: uid(), type: 'stroke', tool: 'pen', color: o.color, width: o.width, pts, syn: 1 }; if (o.pen) e.pen = o.pen; if (fd) Fades.step(fd, e); out.push(e); }
      end = x + g.w * kx; pv = c; }
    return { els: out, x2: mx === -Infinity ? end : r2(mx + rad), fd };
  },

  /* ---------- desenho (Editor.draw) ---------- */
  need() { if (this._land || this.ghVis()) return true; for (const M of this.marks.values()) if (M.length) return true; return false; },
  draw(ctx) {
    const E = Editor; if (!E.note) return; this.landDraw(ctx); this.ghDraw(ctx); if (!this.marks.size) return; const z = E.cam.z, px = 1 / z;
    E.note.pages.forEach((pg, pi) => {
      const M = this.marks.get(pg.id); if (!M || !M.length) return; if (!E.layout[pi]) return;
      ctx.save(); E.pageTf(ctx, pi);
      if (M && M.length) { const ids = new Set(pg.elements.map((e) => e.id)); ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 1.5 * px; ctx.lineCap = 'round';
        for (let k = M.length - 1; k >= 0; k--) { const m = M[k]; if (!m.ids.every((i) => ids.has(i))) { M.splice(k, 1); continue; }
          const y = m.box.y + m.box.h + Math.max(2 * px, m.xh * 0.12), a = Math.max(1.3 * px, m.xh * 0.06), wl = Math.max(5 * px, m.xh * 0.3); ctx.beginPath();
          for (let x = m.box.x, i = 0; x <= m.box.x + m.box.w + 0.01; x += wl / 2, i++) i ? ctx.lineTo(x, y + (i % 2 ? a : -a)) : ctx.moveTo(x, y - a); ctx.stroke(); } }
      ctx.restore();
    });
  },

  /* ---------- botão da barra (segurar) e telas ---------- */
  /* segurar o corretor: o que ele leu, a sua letra, as palavras. Segurar as sugestões: a aparência da barra */
  menu(anchor) {
    const S = this.S, n = this.hand ? Object.values(this.hand.g).filter((a) => a.length).length : 0, go = (t, run) => el('button', { class: 'btn', style: { width: '100%', marginTop: '6px' }, onclick: () => { closePop(); run(); } }, t), rec = typeof Native !== 'undefined' && Native.on && Native.info && Native.info.rec, c = el('input', { type: 'checkbox' }); c.checked = S.recLocal !== false; c.onchange = () => { S.recLocal = c.checked; Store.saveSettings(); };
    openPop(anchor, el('div', { class: 'spl-menu' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, 'Corretor da escrita'), el('small', {}, OCR.localOn() ? (OCR.local.st === 1 ? 'lê a escrita no próprio tablet (sem internet)' : 'baixando a leitura no aparelho (Wi-Fi); até lá lê pelo Google') : 'precisa de internet (lê a escrita pelo Google)'))),
      rec ? el('label', { class: 'chk' }, c, el('span', {}, 'Ler a escrita no aparelho', el('small', { style: { display: 'block', opacity: 0.7 } }, 'sem internet; ~20 MB baixados uma vez no Wi-Fi'))) : null,
      go(`Minha letra (${n} ${n === 1 ? 'letra aprendida' : 'letras aprendidas'})`, () => this.handPage()), go('Palavras aceitas e ignoradas', () => this.wordsPage()), this.diagEl()));
  },
  /* v2.49: onde aparecem (barra, folha ou as duas) e os ajustes de cada uma; com as duas ligadas, uma aba para cada */
  barMenu(anchor) {
    const in0 = () => this.S.sugIn || 'ambos', body = el('div', { class: 'spl-tabs' }), sub = el('small', {}), seg = (n, o, get, set) => Conf.ctl({ t: 'sg', n, o, get, set }, () => {}); let tab = in0() === 'barra' ? 'barra' : 'folha';
    const draw = () => { const m = in0(); if (m !== 'ambos') tab = m; sub.textContent = tab === 'barra' ? 'arraste a barra na folha para mudar o lugar' : 'toque no final clarinho para completar a palavra';
      body.replaceChildren(...(m === 'ambos' ? [el('div', { class: 'spl-tab' }, seg('Ajustes de', [['folha', 'Ajustes da folha'], ['barra', 'Ajustes da barra']], () => tab, (v) => { tab = v; draw(); }))] : []), tab === 'barra' ? this.barConf() : this.ghConf(true)); };
    draw(); const pop = openPop(anchor, el('div', { class: 'spl-menu spl-look' }, el('div', { class: 'nm-head' }, el('div', {}, el('b', {}, 'Sugestões'), sub)), el('div', { class: 'spl-conf spl-in' }, seg('Onde aparecem', this.IN, in0, (v) => { this.setIn(v); draw(); })), typeof LM !== 'undefined' ? LM.el() : null, body));
    new ResizeObserver(() => { const h = pop.offsetHeight; if (pop.offsetTop + h > innerHeight - 8) pop.style.top = Math.max(8, innerHeight - 8 - h) + 'px'; }).observe(pop); /* cresceu (Mais ajustes, outra aba): sobe para caber */
  },
  /* aparência da barra: em Configurações › Leitura da escrita e ao segurar o botão das sugestões */
  barConf() {
    const box = el('div', { class: 'spl-conf' }), set = (k, v) => { this.S.splBar = { ...(this.S.splBar || {}), [k]: v }; Store.saveSettings(); this.barSync(); draw(); };
    const draw = () => {
      const c = this.barCfg(), prev = this.barMk(); prev.classList.remove('old'); [...prev.querySelectorAll('.spl-chip')].forEach((b, i) => { b.textContent = ['sugerir', 'sugestão', 'sugestões'][i]; if (i === 1) b.classList.add('best'); b.tabIndex = -1; });
      const dot = (col, on, title, run, cls = '') => el('button', { class: 'spl-dot' + (on ? ' on' : '') + cls, title, 'aria-label': title, 'aria-pressed': String(on), style: { background: col }, onclick: run });
      const custom = (k, cur, def) => { const own = !!cur; return dot(own ? cur : 'conic-gradient(#e5484d,#f5a524,#30a46c,#0091ff,#8e4ec6,#e5484d)', own, 'Escolher outra cor', (e) => { const inPop = !!box.closest('#popRoot'); colorPop(inPop ? this._bar || document.body : e.currentTarget, cur || def, (v) => { set(k, v.slice(0, 7)); }); }); };
      const bgs = Object.entries(this.BGS).map(([k, [n, b]]) => dot(b || 'var(--ch)', c.bg === k, n, () => set('bg', k), k === 'auto' ? ' au' : '')), ownB = !this.BGS[c.bg] ? c.bg : '', his = this.HIS.map((h) => dot(h || 'var(--chacc)', c.hi === h, h ? 'Cor ' + h : 'Petróleo (padrão)', () => set('hi', h))), ownH = c.hi && !this.HIS.includes(c.hi) ? c.hi : '';
      const row = (n, ...x) => el('div', { class: 'spl-cr' }, el('span', {}, n), el('div', {}, ...x)), sl = (n, k, r0, f) => row(n, Conf.ctl({ t: 'sl', n, r: r0, f, late: true, get: () => this.barCfg()[k], set: (v) => set(k, v) }, () => {}));
      box.replaceChildren(el('div', { class: 'spl-prev' }, prev), row('Fundo', ...bgs, custom('bg', ownB, '#dcecef')), row('Destaque', ...his, custom('hi', ownH, '#1c6b80')),
        row('A melhor opção', Conf.ctl({ t: 'sg', n: 'A melhor opção', o: [['cheio', 'Cheia'], ['suave', 'Suave'], ['letra', 'Só a letra']], get: () => c.st, set: (v) => set('st', v) }, () => {})),
        sl('Opacidade', 'op', [20, 100, 4], (v) => v + '%'), sl('Tamanho', 'sz', [70, 150, 5], (v) => v + '%'), sl('Parada, sem sugestão', 'idle', [0, 60, 4], (v) => (v ? v + '%' : 'some')),
        el('div', { class: 'spl-cr' }, el('button', { class: 'cf-go td-p', onclick: () => { delete this.S.splDock; Store.saveSettings(); this.placeDock(); } }, 'Voltar ao lugar padrão'), el('button', { class: 'cf-go td-p', onclick: () => { delete this.S.splBar; Store.saveSettings(); this.barSync(); draw(); } }, 'Aparência padrão')));
    }; draw(); return box;
  },
  /* palavras que ele adicionou (valem em tudo) e as ignoradas nesta nota: tocar tira da lista */
  wordsPage() {
    const S = this.S, id = Editor.note && Editor.note.id, body = el('div', { class: 'spl-words' }), sec = (t, L, off) => el('div', {}, el('h3', { class: 'cf-h' }, t), L.length ? el('div', { class: 'spl-sugs' }, ...L.map((w) => el('button', { class: 'spl-w', title: 'Tirar', onclick: () => { off(w); Store.saveSettings(); draw(); } }, w, iconEl('x')))) : el('p', { class: 'tm-hint' }, 'Nenhuma.'));
    const draw = () => body.replaceChildren(sec('No dicionário (todas as notas)', (S.spellWords || []).slice().sort((a, b) => a.localeCompare(b)), (w) => { S.spellWords = S.spellWords.filter((x) => x !== w); }), ...(id ? [sec('Ignoradas nesta nota', ((S.spellIgn || {})[id] || []).slice(), (w) => { S.spellIgn[id] = S.spellIgn[id].filter((x) => x !== w); })] : []));
    draw(); return openModal({ title: 'Palavras aceitas e ignoradas', body, buttons: [{ label: 'Fechar', value: null }] });
  },
  /* v2.15.1: o que o corretor leu por último (para entender quando não marca) */
  diagEl() {
    const st = !navigator.onLine && OCR.local.st !== 1 ? 'sem internet — o corretor fica parado' : this.words ? `dicionário: ${Math.round(this.words.length / 1000)} mil palavras` : this._p ? 'baixando o dicionário…' : 'dicionário ainda não carregado (escreva algo)';
    const hm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return el('div', { class: 'spl-diag' }, el('small', {}, st), ...(this.diag.length ? this.diag.slice(0, 5).map((d) => el('small', {}, `${hm(d.at)}: ` + (d.err ? 'erro: ' + d.err : d.sug ? `sugestões para “${d.t}”: ${d.sug.join(', ')}` : `leu “${d.t}” (${d.n} ${d.n === 1 ? 'palavra' : 'palavras'})` + (d.bad.length ? ' → marcou: ' + d.bad.join(', ') : '') + (d.fix && d.fix.length ? ' → leitura conferida nos traços: ' + d.fix.join(', ') : '') + (!d.bad.length && !(d.fix && d.fix.length) ? ' → nada errado' : '')))) : [el('small', {}, 'nenhuma leitura ainda nesta sessão')]));
  },
  syncBtn() { for (const [id, on] of [['#btnSpell', this.spellOn()], ['#btnSug', this.compOn()]]) { const b = $(id); if (b) { b.classList.toggle('soft-on', on); b.setAttribute('aria-pressed', String(on)); } } }, /* v2.45: um botão para cada um */
  /* desenho de uma letra ou palavra, com a mesma caneta da folha (v2.103.1: antes eram linhas finas e todo pingo virava bolinha: a tela não mostrava o que ia para a folha) */
  inkCv(S, w, W, H, k, cls, sw) {
    const cv = el('canvas', { width: W * 2, height: H * 2, class: cls, style: { width: W + 'px', height: H + 'px' } }), c = cv.getContext('2d'), y0 = H * 1.3; k *= 2; c.strokeStyle = 'rgba(28,107,128,.35)'; c.beginPath(); c.moveTo(0, y0); c.lineTo(W * 2, y0); c.stroke();
    const color = getComputedStyle(document.body).color || '#222', ox = w == null ? 24 : (W * 2 - w * k) / 2, pm = this.presOf(S), dp = pm == null ? 0 : 0.5 - pm, width = Math.max(2.6, k * clamp(sw || 0.1, 0.06, 0.16));
    for (const st of S) { const pts = []; for (let i = 0; i < st.length; i += 3) pts.push(ox + st[i] * k, y0 + st[i + 1] * k, clamp((st[i + 2] ?? 0.5) + dp, 0.01, 1)); if (pts.length === 3) pts.push(pts[0] + 0.1, pts[1], pts[2]); drawElement(c, { id: uid(), type: 'stroke', tool: 'pen', color, width, pts, syn: 1 }); } return cv;
  },
  /* os modelos que o app escolheu: tocar num troca por outro da reserva (e ele não volta) */
  async handPage() {
    await this.loadHand(); const body = el('div', { class: 'spl-hand' }), order = [...'abcdefghijklmnopqrstuvwxyzáàâãéêíóôõúüçABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÚÂÊÔÃÕÇ0123456789'];
    const swap = (c, s) => { const H = this.hand, A = H.g[c], i = A.indexOf(s); if (i < 0) return; A.splice(i, 1); H.no = [...(H.no || []), s.src].slice(-400); const n0 = A.length; this.fill(c); const nw = A.length > n0 ? A.pop() : null; if (nw) A.splice(i, 0, nw); if (!A.length) delete H.g[c]; this.saveHand(); draw(); Today.snack(nw ? `“${c}” trocado` : `“${c}” tirado`, () => { const B = H.g[c] || (H.g[c] = []); if (nw) { B.splice(B.indexOf(nw), 1); (H.r[c] || (H.r[c] = [])).unshift(nw); } B.splice(Math.min(i, B.length), 0, s); H.no = H.no.filter((x) => x !== s.src); this._tpl = null; this.saveHand(); draw(); }); };
    const redo = async (b) => { b.disabled = true; const t = b.textContent; try { const R = await this.harvest((f, n) => { b.textContent = `Lendo as notas… ${Math.round(f * 100)}% (${n} páginas)`; }); if (R) toast(R.words >= 40 ? `${R.letters} letras escolhidas em ${R.words} palavras de ${R.pages} páginas` : 'Ainda há pouca escrita lida. Ligue "Ler sozinho" e escreva mais um pouco', 2600); } catch (e) { logError(e, 'minha letra: refazer'); toast('Não deu para ler as notas agora', 2200); } b.disabled = false; b.textContent = t; draw(); };
    const back = async () => { const p = await DB.get('meta', 'myHandPrev'); if (!p || !p.h) return; const cur = this.hand; this.hand = { ...p.h, mat: Date.now(), mv: this.HV }; this._tpl = null; await DB.put('meta', { at: Date.now(), h: cur }, 'myHandPrev'); this.saveHand(); draw(); };
    const draw = async () => {
      const H = this.hand, keys = [...new Set([...order, ...Object.keys(H.g)])].filter((c) => H.g[c] && H.g[c].length), miss = [...'abcdefghijlmnopqrstuvxzáâãéêíóôõúç'].filter((c) => !(H.g[c] && H.g[c].length)), prev = await DB.get('meta', 'myHandPrev').catch(() => null), y = body.parentNode ? body.parentNode.scrollTop : 0;
      const sy = keys.length > 12 ? this.synth('A questão exige atenção, juiz', { x: 0, base: 0, xh: 1, width: 0.1, color: '#000' }).els.map((e) => e.pts) : null, go = el('button', { class: 'cf-go td-p', onclick: (e) => redo(e.currentTarget) }, 'Refazer com as minhas notas');
      body.replaceChildren(el('p', { class: 'tm-hint' }, keys.length ? 'O app passa pelas suas notas e escolhe, de cada letra, os exemplares mais bem feitos do jeito que você mais escreve. Refaz sozinho toda semana. Não gostou de um? Toque nele e entra outro no lugar.' : 'Ainda não há letras escolhidas. Toque em "Refazer com as minhas notas".'),
        ...(sy ? [el('div', { class: 'spl-demo' }, this.inkCv(sy, null, 560, 74, 17, ''))] : []), el('div', { class: 'spl-hbt' }, go, prev && prev.h ? el('button', { class: 'cf-go td-p', onclick: back }, 'Voltar às de antes') : null),
        el('div', { class: 'spl-hgrid' }, ...keys.map((c) => el('div', { class: 'spl-hrow' }, el('b', {}, c), ...H.g[c].map((s) => { const b = el('button', { class: 'spl-hb', title: 'Trocar este', 'aria-label': `Trocar este ${c}`, onclick: () => swap(c, s) }, ((g) => this.inkCv(g.s, g.w, 58, 76, 22, 'spl-cv', s.sw))(this.dotted(c, s))); return b; })))),
        ...(miss.length ? [el('p', { class: 'tm-hint' }, 'Ainda com a letra de reserva: ' + miss.join(' '))] : [])); if (body.parentNode) body.parentNode.scrollTop = y;
    };
    await draw(); return openModal({ title: 'Minha letra', body, wide: true, buttons: [{ label: 'Fechar', value: null }] });
  },
};
