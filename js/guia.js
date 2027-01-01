'use strict';
/* ===== v2.91.0 — o que ler hoje, e plano pronto (pedido de 31/12/2026: "você me falando quando, o que e quanto estudar") =====
   1. Linha embaixo do nome da matéria no Hoje: "Aula 11, p. 41 a 58". Aula = a mais adiantada que ele já abriu (Leitura) ou a seguinte, se acabou;
      Matéria com ordem própria (v2.94.0, S.ordA[pasta] = números das aulas que faltam, na ordem): a primeira dessas ainda não lida. A ordem sai do que caiu nas provas (docs/prova.md)
      e só muda onde a aula adiada não é base de outra (conferido nas próprias aulas); sem ela, a ordem do curso.
      páginas = as de teoria (fora os bancos de questões), do lugar em que parou, no ritmo dele (S.pgh[pasta] = páginas por hora, vem no plano pronto; sem ritmo, só onde parou).
      O trecho do dia não anda enquanto ele lê (D.f). NADA é pulado: a ideia de passar assunto pelo teste foi medida e descartada (docs/leitor.md).
      Ritmo (v2.93.1) = ler E escrever o resumo no caderno, que é como ele estuda: páginas novas lidas no Leitor ÷ tempo de Estudo no cronômetro, medido sozinho a cada dia novo (learn).
      R[pasta] = {k: dia em que a conta começou, n: páginas lidas até ali, b: ritmo de partida, h: [[páginas, horas], … 6 últimas]}.
   2. Plano pronto: {"traco_ia":"agenda", nome, de, ate, dias: {"1": [["Informática","e",60], …]}, ritmo: {"Informática": 35}} colado em Colar resposta; prévia, Usar e Desfazer.
   3. Questões sozinhas (v2.92.0, pedido de 31/12/2026: "adicionando as questões que eu já vi"): aula lida → as questões dela entram no caderno da matéria (auto).
      Lida = "Leitura concluída" no Leitor, "Terminei a aula" no ⋮ do Hoje, ou 90% das páginas de teoria lidas. As já lidas quando isto chegou ficam como estavam (Q).
   Q = nota da aula → 1 (já tratada) | -n (n tentativas sem conseguir). T = nota → {n: páginas do PDF, s: [[de,até]] teoria}, lido uma vez em segundo plano. */
const Guia = {
  /* v2.101.0 (pedido de 01/01/2027: "acompanhar o que eu já li"; "não sei se seria interessante uma regra automática… scripts cegos"): as questões entram conforme a leitura.
     qpag.json = {"Matéria/aula": {código da questão sem "e:": página da aula que ela exige}}, atribuída POR LEITURA das questões (Claude), nunca por palavra-chave.
     Questão liberada = ele já leu até essa página. Aula sem mapa: a regra de antes, só depois da aula inteira. H = nota → quantas estavam liberadas na última vez. */
  M: {}, H: {},
  async loadM() { try { const r = await fetch('qpag.json'); if (r.ok) this.M = await r.json(); } catch (e) { console.warn('mapa das questões', e); } },
  map(h) { const f = h && Store.folders.find((x) => x.id === h.folderId); return (f && !Estr.simp(h.title) && this.M[f.name + '/' + Shelf.num(h.title)]) || null; },
  /* leu até a página p: ao menos 80% da teoria antes dela (página só de figura não conta contra) e já passou por ela */
  upTo(e, s, p) { if (!e || !s || !(e.l || []).length) return false; return Math.max(...e.l.map((x) => x[1])) >= p && this.seen(e.l, s.filter(([a]) => a <= p).map(([a, b]) => [a, Math.min(b, p)])) >= 0.8; },
  /* códigos que esperam, das aulas em srcs (as que vieram sozinhas ou já estavam; trazida à mão entra inteira) */
  wait(srcs) { const W = new Set(); if (!this.ok || !Leitura.ok || Store.settings.autoQ === false) return W; for (const S0 of srcs || []) { const h = S0.kind === 'estr' && !S0.hand && Store.heads[S0.note], m = this.map(h); if (!m || this.fin(h)) continue; const e = Leitura.of(h.id), s = this.segs(h); for (const k in m) if (!this.upTo(e, s, m[k])) W.add('e:' + k); } return W; },
  /* aula terminada, por ela ou pela simplificada do mesmo número */
  fin(h) { if (this.done(h)) return true; const k = Shelf.num(h.title); return Object.values(Store.heads).some((x) => x.id !== h.id && x.folderId === h.folderId && Estr.simp(x.title) && Shelf.num(x.title) === k && this.done(x)); },
  T: {}, D: {}, R: {}, Q: null, ok: false, _q: 0, busy: null,
  async init() { const m = (await DB.get('meta', 'guia')) || {}; this.T = m.T || {}; this.D = m.D || {}; this.R = m.R || {}; this.Q = m.Q || null; this.H = m.H || {}; await this.loadM(); this.ok = true;
    /* o caderno que está recebendo questões só abre depois de pronto (senão uma resposta dada no meio se perderia) */
    const o = App.openNote; App.openNote = async function (id, ...a) { while (Guia.busy && Guia.busy.id === id) await Guia.busy.p; return o.call(this, id, ...a); };
    setInterval(() => this.auto(), 60000); setTimeout(() => this.auto(), 20000); if (Today.on()) Today.refresh(); },
  save() { return DB.put('meta', { T: this.T, D: this.D, R: this.R, Q: this.Q, H: this.H }, 'guia').catch((e) => console.warn('guia', e)); },
  /* aulas de leitura da matéria, em ordem; com simplificada e completa do mesmo número, a completa, salvo as de Estr.SIMP (v2.102.0) */
  list(f) { const by = new Map(); for (const h of Estr.lessons({ id: f })) { const k = h.folderId === f && !Estr.onlyQ(h.title) && Shelf.num(h.title); if (k && (!by.has(k) || Estr.simp(h.title) === Estr.short(h))) by.set(k, h); } return [...by].sort((a, b) => a[0].localeCompare(b[0])).map(([k, h]) => ({ k, h })); },
  segs(h) { const t = this.T[h.id]; return t && t.n === h.pages ? t.s : null; },
  done(h) { const e = Leitura.of(h.id), s = this.segs(h); return !!e && (!!e.fim || (!!s && s.length > 0 && this.seen(e.l, s) >= 0.9)); }, /* não basta estar numa página do fim: ele pode ter ido só olhar as questões */
  /* parte das páginas de teoria que já foi lida (l = faixas lidas, vêm do Leitor) */
  seen(l, s) { let n = 0, k = 0; for (const [a, b] of s) for (let p = Math.max(a, 4); p <= b; p++) { n++; if ((l || []).some(([x, y]) => p >= x && p <= y)) k++; } return n ? k / n : 0; },
  /* aula de agora e a página em que ele está */
  at(f) {
    const L = this.list(f), O = (Store.settings.ordA || {})[f]; if (O) for (const k of O) { const x = L.find((y) => y.k === k); if (x && !this.done(x.h)) return { ...x, p: (Leitura.of(x.h.id) || {}).p || 1 }; }
    let i = -1; L.forEach((x, j) => { const e = Leitura.of(x.h.id); if (e && (e.fim || e.p > 2)) i = j; }); if (i < 0) i = 0; while (L[i] && this.done(L[i].h)) i++;
    const x = L[i]; if (!x) return null; const e = Leitura.of(x.h.id); return { ...x, p: (e && e.p) || 1 };
  },
  /* páginas lidas na matéria (as faixas do Leitor) */
  lidas(f) { let n = 0; for (const { h } of this.list(f)) for (const [a, b] of (Leitura.of(h.id) || {}).l || []) n += b - a + 1; return n; },
  /* uma vez por dia: do começo da conta até ontem. Dia só escrevendo, sem página nova, soma o tempo no seguinte; mais de 4 h sem nenhuma página = leu fora do Leitor, recomeça */
  learn(k) {
    const S = Store.settings, a0 = new Date(k + 'T00:00').getTime(); let ch = false;
    for (const f of StudyPlan.subjects()) { const n = this.lidas(f.id), r = this.R[f.id], ini = () => { this.R[f.id] = { ...(r || {}), k, n, b: r ? r.b : (S.pgh || {})[f.id] || 0, h: r ? r.h : [] }; }; if (!r || r.n > n) { ini(); continue; } if (r.k >= k) continue;
      const c = (StudyPlan.stats(new Date(r.k + 'T00:00').getTime(), a0) || []).find((x) => x.key === f.id), hr = ((c && c.e) || 0) / 36e5, pg = n - r.n; if (pg < 2 || hr < 0.33) { if (hr > 4 || (pg >= 2 && !hr)) ini(); continue; }
      r.h = [...r.h, [pg, Math.round(hr * 100) / 100]].slice(-6); ini(); const P = r.h.reduce((s, x) => s + x[0], 0), H = r.h.reduce((s, x) => s + x[1], 0), w = r.b ? 2 : 0; if (H + w < 1) continue; S.pgh = { ...(S.pgh || {}), [f.id]: Math.round(clamp((P + r.b * w) / (H + w), 1, 120) * 10) / 10 }; ch = true; }
    if (ch) { Store.saveSettings(); Leitura.dirty = true; } this.save();
  },
  /* n páginas de teoria a partir de p: [de, até] */
  span(s, p, n) { let a = 0, b = 0; for (const [x, y] of s) { if (y < p) continue; const i = Math.max(x, p); if (!a) a = i; const j = Math.min(y, i + n - 1); b = j; n -= j - i + 1; if (n <= 0) break; } return a ? [a, b] : null; },
  today(f, min) {
    if (!this.ok || typeof Leitura === 'undefined' || !Leitura.ok) return null; const k = StudyTimer.dayKey(Date.now()); if (this.D.k !== k) { this.D = { k, f: {} }; try { this.learn(k); } catch (e) { logError(e, 'ritmo de leitura'); } }
    const now = this.at(f); if (!now) return null; let d = this.D.f[f];
    /* v2.93.0: o trecho combinado com o Leitor (quem abriu primeiro hoje) vale mais que o daqui */
    const nome = (Store.folders.find((x) => x.id === f) || {}).name, G = Leitura.g.d && Leitura.g.d.k === k ? Leitura.g.d : null, c = G && G.f[nome], ch = c && this.list(f).find((x) => Leitura.nb[x.h.id] === c.b); if (ch && (!d || d.h !== ch.h.id || d.p !== c.a)) { d = this.D.f[f] = { h: ch.h.id, p: c.a }; this.save(); } if (!d || !Store.heads[d.h] || (d.h !== now.h.id && !this.done(Store.heads[d.h]))) { d = this.D.f[f] = { h: now.h.id, p: now.p }; this.save(); }
    if (d.h !== now.h.id) { if (!this.segs(now.h)) this.want(now.h); const k = now.k === 'EX' ? 'Aula extra' : 'Aula ' + now.k; return { h: now.h, a: now.p, b: now.p, ok: false, t: now.p > 2 ? `${k}, da p. ${now.p}` : k }; } /* acabou a aula do dia e sobrou tempo: a próxima, do começo */
    const h = Store.heads[d.h], s = this.segs(h), r = +(Store.settings.pgh || {})[f] || 0; if (!s) this.want(h); const g = r && s && s.length ? this.span(s, Math.min(d.p, s[s.length - 1][1]), Math.max(1, Math.round((r * min) / 60))) : [d.p, d.p]; if (!g) return null;
    { const b = Leitura.nb[h.id], z = r && s ? g[1] : 0; if (b && nome && (r ? s : 1)) { const same = ch && ch.h.id === h.id; /* v2.95.1: mudou a ordem das aulas no meio do dia: vale a de agora, e o combinado se corrige */ if (same && c.m === min && c.z) { g[0] = c.a; g[1] = c.z; } else if (!same || c.m !== min || (z && !c.z)) { if (!Leitura.g.d || Leitura.g.d.k !== k) Leitura.g.d = { k, f: {} }; Leitura.g.d.f[nome] = { b, a: g[0], ...(z ? { z } : {}), m: min, t: ch ? c.t : Math.round(Date.now() / 1000) }; Leitura.dirty = true; Leitura.save(); } } }
    const n = Shelf.num(h.title), nm = n === 'EX' ? 'Aula extra' : 'Aula ' + n; return { h, a: g[0], b: g[1], ok: this.done(h) || (r && s && now.h.id === d.h && now.p > g[1]), t: r && s ? (g[1] > g[0] ? `${nm}, p. ${g[0]} a ${g[1]}` : `${nm}, p. ${g[0]}`) : g[0] > 2 ? `${nm}, da p. ${g[0]}` : nm };
  },
  /* "Terminei a aula" (⋮ do Hoje): para quem leu no tablet; vai para o Leitor também. Devolve o desfazer */
  finish(h) {
    const b = Leitura.nb[h.id]; if (!b) return null; const e = Leitura.m[b], old = e ? clone(e) : null, day = StudyTimer.dayKey(Date.now()), put = (x) => { Leitura.m[b] = { ...x, t: Math.round(Date.now() / 1000), s: 't' }; Leitura.dirty = true; Leitura.save(); };
    put({ ...(e || { p: 1 }), ini: (e && e.ini) || day, fim: day }); return () => { const x = { ...(old || { p: 1 }) }; delete x.fim; put(x); };
  },
  /* aulas lidas cujas questões ainda não entraram, por matéria: [[pasta, [notas]]] */
  async due(only) {
    if (!this.ok || !Leitura.ok || Store.settings.autoQ === false) return []; const F = StudyPlan.subjects().filter((f) => !only || f.id === only), first = !this.Q, out = []; if (first) { if (!Object.keys(Leitura.nb).length) return []; this.Q = {}; for (const f of StudyPlan.subjects()) for (const { h } of this.list(f.id)) if (this.done(h)) this.Q[h.id] = 1; await this.save(); return []; }
    for (const f of F) { const L = this.list(f.id).map((x) => x.h).filter((h) => { const q = this.Q[h.id] || 0; return q <= 0 && q > -3 && this.done(h); }); if (!L.length) continue;
      const n = f.qNote && (await DB.get('notes', f.qNote)), have = new Set((((n && n.tec) || {}).srcs || []).map((x) => x.note)), A = []; for (const h of L) { const c = Estr.simp(h.title) ? Estr.fullOf(h) : h; if (!c || have.has(c.id)) this.Q[h.id] = 1; else A.push([h, c]); } if (A.length) out.push([f, A]); }
    return out;
  },
  /* matérias com o caderno a acertar pela leitura: [[pasta, nota da aula a trazer | null, liberadas]]. Junta ao menos 5 novas, para não refazer o caderno a toda hora */
  async part(only) {
    const out = []; if (!this.ok || !Leitura.ok || Store.settings.autoQ === false) return out;
    for (const f of StudyPlan.subjects().filter((x) => !only || x.id === only)) for (const { h: h0 } of this.list(f.id)) { const h = Estr.simp(h0.title) ? Estr.fullOf(h0) : h0, m = this.map(h); if (!m) continue; const fin = this.fin(h), e = Leitura.of(h.id), s = this.segs(h); if (!fin && !(e && s)) continue;
      const n = fin ? Object.keys(m).length : Object.values(m).filter((p) => this.upTo(e, s, p)).length, was = this.H[h.id]; if (was !== undefined && !(n - was >= 5 || (fin && n > was))) continue;
      const c = f.qNote && (await DB.get('notes', f.qNote)), t = c && c.tec, src = t && (t.srcs || []).find((x) => x.kind === 'estr' && x.note === h.id); if (!src && fin) { if (was !== undefined) out.push([f, h.id, n, h.id]); continue; } /* terminada e fora do caderno: quem trata é o due */
      if (!src) { if (n >= 5) out.push([f, h.id, n, h.id]); continue; }
      const inn = new Set(Object.values(t.q || {}).map((q) => q.id)), W = this.wait([src]); if (was === undefined && ![...W].some((x) => inn.has(x))) { this.H[h.id] = n; await this.save(); continue; } out.push([f, null, n, h.id]); }
    return out;
  },
  /* traz as questões. Com o app na tela inicial e nenhuma nota aberta; ou na hora, antes de abrir o caderno (only) */
  async auto(only) {
    if (this.busy) return this.busy.p; if (!only && (Editor.note || document.hidden || Tec._mounting || $('.modal') || App._busy)) return; let L; try { L = await this.due(only); } catch (e) { return console.warn('guia', e); }
    for (const [f, A] of L) {
      if (Tec._mounting || this.busy || Editor.note) return; const id = await Tec.qbook(f); let ok; this.busy = { id, p: new Promise((r) => (ok = r)) };
      try { const n = await Store.getNote(id); if (!n || !n.tec || !n.tec.built || n.bank) continue; await Estr.add(n, A.map((x) => x[1].id), f, false, false, f.name + ': '); const z = await DB.get('notes', id), S = new Set(((z && z.tec && z.tec.srcs) || []).map((x) => x.note)); for (const [h, c] of A) this.Q[h.id] = S.has(c.id) ? 1 : (this.Q[h.id] || 0) - 1; await this.save(); }
      catch (e) { logError(e, 'questões da aula lida'); for (const [h] of A) this.Q[h.id] = (this.Q[h.id] || 0) - 1; await this.save(); } finally { this.busy = null; ok(); }
      if (Today.on()) Today.refresh();
    }
    let P = []; try { P = await this.part(only); } catch (e) { console.warn('guia', e); }
    for (const f of new Set(P.map((x) => x[0]))) { /* v2.101.0: um caderno por vez, tudo o que mudou nele junto */
      if (Tec._mounting || this.busy || Editor.note) return; const L2 = P.filter((x) => x[0] === f), id = await Tec.qbook(f); let ok; this.busy = { id, p: new Promise((r) => (ok = r)) };
      try { const n = await Store.getNote(id); if (!n || !n.tec || n.bank) continue; const nv = L2.map((x) => x[1]).filter(Boolean); await Estr.add(n, nv, f, false, false, f.name + ': ', !nv.length); for (const x of L2) this.H[x[3]] = x[2]; await this.save(); }
      catch (e) { logError(e, 'questões conforme a leitura'); for (const x of L2) this.H[x[3]] = x[2]; await this.save(); } finally { this.busy = null; ok(); }
      if (Today.on()) Today.refresh();
    }
  },
  /* tocou em Questões: o que acabou de ler no computador entra antes de abrir */
  async before(f) { try { const x = this.at(f), s = x && this.segs(x.h), e = x && Leitura.of(x.h.id); if (s && e && (this.map(x.h) || this.seen(e.l, s) > 0.6)) await Promise.race([Leitura.sync(true), new Promise((r) => setTimeout(r, 2500))]); /* só perto do fim da aula, para não atrasar o toque */ await this.auto(f); } catch (e) { console.warn('guia', e); } },
  async open(g) { const e = Leitura.of(g.h.id); await App.openNote(g.h.id); const p = e && e.p >= g.a && e.p <= g.b ? e.p : g.a, n = Editor.note; if (!n || n.id !== g.h.id) return; const i = n.pages.findIndex((x) => x.pdf && x.pdf.index === p - 1); if (i >= 0 && i !== Editor.currentPageIndex()) Editor.goToPage(i); },
  /* onde está a teoria: lê os títulos em segundo plano, com o app parado e nenhuma nota aberta */
  want(h) { this._w = this._w || new Set(); if (this._w.has(h.id)) return; this._w.add(h.id); this._q = Promise.resolve(this._q).then(() => this.scan(h)).catch((e) => console.warn('guia', e)); },
  async scan(h) {
    const idle = async () => { while (Editor.note || document.hidden || StudyTimer.st.running) await new Promise((r) => setTimeout(r, 5000)); }; await new Promise((r) => setTimeout(r, 1500)); await idle(); const b = Leitura.nb[h.id] || (await Estr.blobOf(h.id)); if (!b) return;
    const doc = await PdfCache.doc(b), P = [];
    for (let i = 0; i < doc.numPages; i++) { if (i % 8 === 7) { await new Promise((r) => setTimeout(r, 30)); await idle(); } let L = []; try { L = await PdfFind.readPage({ blobId: b, index: i }); } catch (_) {} P.push(L); }
    const s = this.theory(P);
    try { await PdfFind.save(b); } catch (_) {} this.T[h.id] = { n: h.pages, s }; for (const id in this.T) if (!Store.heads[id]) delete this.T[id]; await this.save(); if (Today.on()) Today.refresh();
  },

  /* trechos de teoria: até o título de questões; depois do gabarito, o próximo título grande abre teoria de novo */
  theory(P) {
    /* v2.102.0: "QUESTÕES" sozinho, "EXERCÍCIOS PARA PRATICAR", e o resumo e as referências depois do gabarito não são teoria (Administrativo, Processo Penal, Legislação) */
    const s = [], tp = (t, k) => { const n = Estr.N(t).replace(/[^A-Z]/g, ''); return Estr.kind(t) || (n === 'QUESTOES' ? 'com' : /^EXERCICIOSPARA/.test(n) ? 'list' : k === 'gab' && /^(RESUMO|REFERENCIAS)/.test(n) ? 'gab' : null); };
    /* título com o nome do assunto e, logo embaixo, a questão 1 com a banca ("LICITAÇÕES" + "1. (Cebraspe – … / 2026)", Administrativo 05) */
    const one = (L, l) => { const x = L.slice(L.indexOf(l) + 1).find((y) => String(y[0]).trim()), q = x && x[2] < 21 && Estr.startOf(String(x[0]).trim()); return !!q && q.no === '1' && /(19|20)\d\d/.test(q.banca || ''); };
    /* aula sem título nenhum de questões (Administrativo 00 e 02): começam na página que abre com a questão 1, sem título grande depois dela */
    let cut = P.length; if (!P.some((L, i) => i > 4 && L.some((l) => Estr.isHdr(l) && tp(String(l[0]).trim())))) { const hl = P.reduce((m, L, i) => (i > 4 && L.some((l) => Estr.isHdr(l) && /[A-Za-zÀ-ú]{3}/.test(l[0])) ? i : m), 0), a = P.findIndex((L, i) => { if (i <= Math.max(4, hl)) return false; const x = L.find((l) => l[2] >= 15.5 && String(l[0]).trim()), q = x && Estr.startOf(String(x[0]).trim()); return !!q && q.no === '1'; }); if (a > 0) cut = a; }
    let k = null; P.forEach((L, i) => { if (i >= cut) return; let th = !k, n = 0; for (const l of L) { const t = String(l[0]).trim(); if (!t) continue; n++; if (!Estr.isHdr(l) || (i && i < 5 && !k)) continue; /* índice */ const q = tp(t, k) || (!k && i > 4 && one(L, l) ? 'com' : null); if (q) { if (!k && n < 8) th = false; k = q; } else if (k === 'gab' && /[A-Za-zÀ-ú]{2}/.test(t)) { k = null; th = true; } }
      if (th) { const z = s[s.length - 1]; if (z && z[1] === i) z[1] = i + 1; else s.push([i + 1, i + 1]); } }); return s;
  },

  /* ---------- plano pronto ---------- */
  K: { e: ['book', 'Estudo'], q: ['pen', 'Questões'], v: ['hist', 'Revisão'], r: ['redo', 'Erros'] },
  mat(n) { if (n === '*' || /^(revis|geral|erros)/i.test(n)) return '*'; const N = (s) => String(s).normalize('NFD').replace(/[^a-zA-Z0-9]/g, '').toLowerCase(), L = Store.folders.filter((f) => !f.trashed), c = L.filter((f) => N(f.name) === N(n)), z = c.length ? c : L.filter((f) => Shelf.alike(f.name, n)); return (z.find((f) => f.subject) || z.find((f) => f.parentId) || z[0] || {}).id || null; },
  read(j) {
    const day = /^\d{4}-\d{2}-\d{2}$/; if (!day.test(j.de || '') || !day.test(j.ate || '') || j.ate < j.de || !j.dias) throw new Error('o plano veio sem datas ou sem dias'); const miss = new Set(), days = {}; let tot = 0;
    for (let d = 0; d < 7; d++) days[d] = (j.dias[d] || []).map(([m, k, min]) => { const f = k === 'r' ? '*' : this.mat(m); if (!f) miss.add(m); if (!this.K[k] || !(+min > 0)) throw new Error('item do plano fora do formato'); tot += +min; return { id: uid(), f, k, min: Math.min(600, Math.round(+min)) }; });
    if (miss.size) throw new Error(`não achei a pasta de ${[...miss].join(', ')}`); if (!tot) throw new Error('o plano veio vazio'); const pgh = {}; for (const [m, v] of Object.entries(j.ritmo || {})) { const f = this.mat(m); if (f && f !== '*' && +v > 0) pgh[f] = Math.min(200, +v); } return { nome: String(j.nome || 'Plano pronto').slice(0, 40), de: j.de, ate: j.ate, days, pgh, tot };
  },
  use(A) {
    const P = StudyPlan.ensure(), S = Store.settings, old = clone({ plans: P.plans, cycle: P.cycle, weeks: P.weeks || {}, periods: P.periods || [] }), pg = clone(S.pgh || {}), subj = []; 
    P.plans = P.plans.filter((x) => !(x.ag && x.name === A.nome)); const keep = new Set(P.plans.map((x) => x.id)), p = { id: uid(), name: A.nome, days: A.days, ag: 1 }; P.plans.push(p);
    P.periods = [{ id: uid(), name: A.nome, from: A.de, to: A.ate, plan: p.id }, ...(P.periods || []).filter((x) => keep.has(x.plan))]; /* na frente: vale mais que as férias em volta (periodAt e plano.py do Leitor pegam o primeiro) */
    for (const L of Object.values(A.days)) for (const x of L) { const f = Store.folders.find((y) => y.id === x.f); if (f && !f.subject) { f.subject = true; subj.push(f); } } if (subj.length) Store.saveFolders(); if (Object.keys(A.pgh).length) { S.pgh = { ...pg, ...A.pgh }; Store.saveSettings(); }
    StudyPlan.save(); if (Today.on()) Today.refresh(); return () => { Object.assign(P, old); for (const f of subj) f.subject = false; if (subj.length) Store.saveFolders(); S.pgh = pg; Store.saveSettings(); StudyPlan.save(); if (Today.on()) Today.refresh(); };
  },
  /* prévia: um dia por linha */
  async show(j) {
    const A = this.read(j), D = (k) => new Date(k + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }), sum = (L) => L.reduce((n, x) => n + x.min, 0);
    const row = (d) => { const L = A.days[d]; return el('div', { class: 'gui-d' }, el('b', {}, PU_DN[d]), el('span', {}, ...(L.length ? [...L.reduce((m, x) => { const k = x.k === 'r' ? 'r' : x.f; (m.get(k) || m.set(k, []).get(k)).push(x); return m; }, new Map()).values()].map((G) => { const x = G[0], f = Store.folders.find((y) => y.id === x.f), s = el('i', {}, el('span', {}, f ? f.name : this.K[x.k][1]), ...G.map((y) => el('span', { class: 'gui-m', title: this.K[y.k][1], 'aria-label': `${this.K[y.k][1]} ${y.min} min`, html: tdSvg(this.K[y.k][0]) + y.min }))); s.style.setProperty('--c', x.k === 'r' ? RV_SUBJ.color : f ? f.color : RW_SUBJ.color); return s; }) : [el('em', {}, 'Descanso')])), el('small', {}, L.length ? Today.dur(sum(L) * 60000) : '')); };
    const r = await openModal({ title: A.nome, body: el('div', { class: 'gui' }, el('p', { class: 'muted' }, `De ${D(A.de)} a ${D(A.ate)}. Depois, volta o plano de antes.`), ...[1, 2, 3, 4, 5, 6, 0].map(row)), buttons: [{ label: 'Agora não' }, { label: 'Usar', cls: 'primary', action: () => 'ok' }] });
    if (r === 'ok') { const u = this.use(A); Today.snack(`${A.nome}: plano em uso`, u); } return r;
  },
};
