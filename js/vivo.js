'use strict';
/* ===== v2.96.0 — ligação direta com o Leitor de estudos (pedido de 31/12/2026: "quase instantânea") =====
   O computador fica ouvindo na rede da casa por WebTransport (~/leitor-estudos/vivo.py), com certificado próprio de poucos dias, aceito pelo hash. O endereço, o hash e o segredo chegam
   pelo leitura.json, no Drive dele (Leitura.g.v = {u: [endereços], h: hash base64, s: segredo}). Sem a mesma rede, tudo continua pelo Drive, como antes.
   Uma linha JSON por mensagem: {y:'dia', d}  o dia pronto, já com trocas, encerrados, adiados e desfeitos (day); {y:'ler', a:{blobId: entrada}}  onde parou;
   {y:'comb', d, r, o}  trecho de hoje, ritmo e ordem; {y:'oi'} a cada segundo (dorme: 1 = tablet com a tela apagada); {y:'volto'} o Leitor vai se atualizar; {y:'img', …} recorte da aula e, de volta, {y:'img', ok: id} (recorte.js). O dia sai também no leitura.json (campo h), para quando não há ligação direta. */
const Vivo = {
  w: null, W: null, on: false, busy: false, n: 0, sent: '', seen: {}, _t: 0, _k: 0,
  init() {
    for (const i of ['libLink', 'edLink']) { const b = document.getElementById(i); if (b) b.onclick = () => this.tell(b); } if (typeof WebTransport === 'undefined') return; setTimeout(() => this.go(), 4000); /* v2.100.1: um sinal por segundo, para o símbolo dizer a verdade na hora; o dia continua de 5 em 5 s */ let c = 0; setInterval(() => { this.go(); this.mark(); if (++c % 5) return; const P = typeof Palm !== 'undefined' && Palm.pen; if (Editor.note ? this.on && ++this._k % 3 === 0 && !(P && (P.down || performance.now() - P.t < 1500)) : true) this.day(); }, 1000); /* escrevendo: não disputa com a caneta */
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.n = 0; this.next = 0; } this.go(); this.mark(); }); addEventListener('offline', () => { this._t = 0; this.mark(); }); addEventListener('online', () => { this.next = 0; this.go(); });
    const z = StudyTimer.save; StudyTimer.save = function (...a) { const r = z.apply(this, a); try { const c = JSON.stringify(Vivo.clock()); if (c !== Vivo._cl) { Vivo._cl = c; Vivo.soon(); } } catch (_) {} return r; }; /* pausou ou voltou: o Leitor sabe na hora */
    const s = StudyTimer.saveLog; StudyTimer.saveLog = function (...a) { const r = s.apply(this, a); Vivo.soon(); return r; }; const v = Leitura.save; Leitura.save = function (...a) { const r = v.apply(this, a); Vivo.read(); return r; };
  },
  soon() { clearTimeout(this._s); this._s = setTimeout(() => { const P = typeof Palm !== 'undefined' && Palm.pen; if (Editor.note && P && P.down) return this.soon(); this.day(); }, 120); },
  /* o dia como o Hoje mostra: [{t: 'e' estudo | 'q' questões | 'v' revisão da matéria | 'c' cartões | 'r' erros | 'l' reler, n: matéria, m: meta (min), j: já feito, ok}] */
  model() {
    if (!StudyTimer.log || !StudyPlan.data()) return null; const M = Today.model(); if (!M.its) return { k: StudyTimer.dayKey(Date.now()), l: [], fal: 0, ...this.clock() }; const r1 = (ms) => Math.round(ms / 6000) / 10, nm = (f) => (Store.folders.find((x) => x.id === f) || {}).name || '', l = [];
    for (const o of M.its) { if (o.def || ((o.gv || o.k === 'r') && M.rec)) continue; l.push({ t: o.k, n: o.gv || o.k === 'r' ? '' : nm(o.f), m: r1(o.goal), j: r1(o.real), ok: !!(o.hit || o.end), ...(o.dfr ? { ad: 1 } : {}) }); }
    if (M.rec) for (const p of RevDay.parts(M.rec)) if (p.g > 0 && (p.f === '*' || !p.f)) l.push({ t: { c: 'c', e: 'r', l: 'l' }[p.k] || 'v', n: '', m: r1(p.g), j: r1(p.d), ok: !!p.hit });
    return { k: StudyTimer.dayKey(Date.now()), l, fal: r1(M.left), ...this.clock() };
  },
  /* v2.98.1 (pedido de 31/12/2026: o Leitor "deve se basear apenas no cronômetro"): run = rodando; le = rodando em Estudo, fora do descanso do Pomodoro. Só com le o Leitor conta tempo e página lida */
  clock() { const s = StudyTimer.st, run = s.running ? 1 : 0; return { run, le: run && !(s.mode === 'pomodoro' && s.phase !== 'focus') && !StudyTimer.segOf().q ? 1 : 0 }; },
  day() { let d; try { d = this.model(); } catch (e) { return logError(e, 'dia para o Leitor'); } if (!d) return; const x = JSON.stringify(d), g = JSON.stringify(d.l.map((i) => [i.t, i.n, i.m, i.ok])) + d.k; if (g !== this._g) { this._g = g; Leitura.g.h = { ...d, t: Date.now() }; Leitura.dirty = true; } if (!this.on || x === this.sent) return; if (this.send({ y: 'dia', d })) this.sent = x; },
  read(all) { if (!this.on) return; const a = {}; let k = 0; for (const b in Leitura.m) { const x = JSON.stringify(Leitura.m[b]); if (all || this.seen[b] !== x) { a[b] = Leitura.m[b]; k++; } this.seen[b] = x; } if (k) this.send({ y: 'ler', a }); const c = JSON.stringify([Leitura.g.d, Leitura.rates(), Leitura.orders()]); if (all || c !== this._c) { this._c = c; this.send({ y: 'comb', d: Leitura.g.d, r: Leitura.rates(), o: Leitura.orders() }); } },
  send(o) { if (!this.W) return false; this.W.write(new TextEncoder().encode(JSON.stringify(o) + '\n')).catch(() => this.off()); return true; },
  /* v2.100.0 (pedido de 01/01/2027: "só para eu ter uma ideia que de fato está funcionando"): computador no topo da tela inicial e da nota. Aceso = ligado ao Leitor agora (ele respondeu nos
     últimos 3,5 s); apagado e riscado = caiu. Sem o Leitor nas últimas 12 h, não aparece. Só não apaga quando o próprio Leitor avisa que vai se atualizar (volto) */
  mark() {
    const n = Date.now(), late = n - (this._mk || n) > 1800; this._mk = n; if (late && this._st === 'on') return; /* o app travou um instante: espera a resposta chegar */ const live = this.on && n - this._t < 3500; if (live) { this._ok = n; this._vt = 0; if (n - (this._sv || 0) > 60000) { this._sv = n; try { localStorage.setItem('traco-leitor', n); } catch (_) {} } } else if (this._ok === undefined) { try { this._ok = +localStorage.getItem('traco-leitor') || 0; } catch (_) { this._ok = 0; } }
    const on = live || n < (this._vt || 0), st = on ? 'on' : n - this._ok < 432e5 ? 'no' : ''; if (st === this._st) return; this._st = st;
    for (const i of ['libLink', 'edLink']) { const b = document.getElementById(i); if (!b) continue; b.hidden = !st; b.classList.toggle('lit', st === 'on'); b.title = st === 'on' ? 'Ligado ao Leitor de estudos' : 'Sem ligação com o Leitor de estudos'; b.setAttribute('aria-label', b.title); }
  },
  tell(b) { const on = this._st === 'on'; openPop(b, el('div', { class: 'pu' }, el('h3', {}, on ? 'Ligado ao Leitor' : 'Sem ligação com o Leitor'), el('p', { class: 'np-p' }, on ? 'Página, cronômetro e recortes passam na hora.' : 'Abra o Leitor no computador, na mesma rede. Liga sozinho em alguns segundos.'))); if (!on) { this.next = 0; this.go(); } },
  off() { const w = this.w; this.w = this.W = null; this.on = false; this.sent = ''; try { w && w.close(); } catch (_) {} },
  async go() {
    const v = Leitura.g && Leitura.g.v; if (this.on) { if (Date.now() - this._t > 8000) this.off(); else this.send(document.hidden ? { y: 'oi', dorme: 1 } : { y: 'oi' }); return; } if (this.busy || document.hidden || !v || !v.u || !v.h || Date.now() < (this.next || 0)) return; this.busy = true;
    try {
      for (const u of v.u.slice(0, 3)) { let w; try { w = new WebTransport(`${u}/${v.s}`, { serverCertificateHashes: [{ algorithm: 'sha-256', value: Uint8Array.from(atob(v.h), (c) => c.charCodeAt(0)) }] }); w.closed.catch(() => {}).then(() => { if (this.w === w) { this.off(); this.mark(); setTimeout(() => this.go(), 1200); } }); /* fechou (o Leitor se atualizou): tenta logo */ await Promise.race([w.ready, new Promise((_, r) => setTimeout(() => r(new Error('demorou')), 2500))]); }
        catch (_) { try { w && w.close(); } catch (_) {} continue; }
        const s = await w.createBidirectionalStream(); this.w = w; this.W = s.writable.getWriter(); this.on = true; this.n = 0; this._t = Date.now(); this.listen(w, s.readable.getReader()); this.sent = ''; this.day(); this.read(true); break; }
    } catch (e) { console.warn('ligação direta', e); this.off(); } finally { this.busy = false; this.mark(); if (!this.on) { this.n++; this.next = Date.now() + (Date.now() - (this._ok || 0) < 432e5 ? 3000 : Math.min(Editor.note ? 20000 : 8000, 3000 * this.n)); /* usou o Leitor hoje: procura a cada 3 s */ if (this.n === 2 || this.n % 100 === 0) Leitura.sync(true); } } /* endereço pode ter mudado */
  },
  async listen(w, R) { let b = ''; const D = new TextDecoder(); try { for (;;) { const { value, done } = await R.read(); if (done) break; this._t = Date.now(); b += D.decode(value, { stream: true }); let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); if (l) try { this.take(JSON.parse(l)); } catch (e) { logError(e, 'mensagem do Leitor'); } } if (b.length > 4e6) break; } } catch (_) {} if (this.w === w) this.off(); },
  take(o) {
    if (o.y === 'volto') { this._vt = Date.now() + 15000; return; }
    if (o.y === 'img') { if (o.b) Recorte.got(o).catch((e) => logError(e, 'recorte do Leitor')); }
    else if (o.y === 'ler') { let ch = false; for (const b in o.a || {}) { const j = Leitura.join(Leitura.m[b], o.a[b]), x = JSON.stringify(j); if (x !== JSON.stringify(Leitura.m[b])) { Leitura.m[b] = j; ch = true; } this.seen[b] = x; } if (ch) { Leitura.dirty = true; Leitura.save(); this.show(); clearTimeout(this._a); this._a = setTimeout(() => Guia.auto(), 1500); } }
    else if (o.y === 'comb' && o.d) { const d = Leitura.joinDay(Leitura.g.d, o.d); if (JSON.stringify(d) !== JSON.stringify(Leitura.g.d)) { Leitura.g.d = d; this._c = JSON.stringify([d, Leitura.rates(), Leitura.orders()]); Leitura.dirty = true; Leitura.save(); this.show(); } }
  },
  show() { if (!Editor.note && Today.on()) Today.refresh(); },
};
