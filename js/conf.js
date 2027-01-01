'use strict';
/* ===== v2.34.0 — Configurações em duas colunas (protótipo V) =====
   À esquerda as partes (nome + resumo) e a busca; à direita as opções da parte: nome, explicação curta e o controle.
   Conf.parts() descreve tudo. Cada opção é um objeto:
     { k: chave estável, n: nome, d: explicação (texto ou função), t: tipo, get, set, def (padrão), ... }
     t: 'sw' chave · 'sl' barra (r: [mín, máx, passo], f: texto do valor) · 'sg' opções lado a lado (o: [[valor, nome]])
        'sel' lista (o) · 'go' botão (v: texto, run) · 'sub' abre dentro da coluna (el: função) · 'h' subtítulo · 'el' bloco pronto (el)
   def presente e valor diferente dele = aparece o "voltar ao padrão". Opção nova: ponha aqui (e em docs/configuracoes.md). */
const Conf = {
  k: 'pen', q: '', more: false, sub: null, page: null,
  ICO: { pen: 'M4 20l1-4.500L16.500 4a2 2 0 0 1 2.900 0l.6.6a2 2 0 0 1 0 2.900L8.500 19zM14.500 6l3.500 3.500', fit: 'M4 4h9v9H4zM15 20a5 5 0 1 0 0-10', btn: 'M9 3h6v18H9zM9 8h6M12 11.500h.01', scr: 'M4 5h16v11H4zM9 20h6M12 16v4', ocr: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 15l2.500-6h1L14 15M9 13h4', tec: 'M12 6.500C10 5 7 4.500 3.500 5v13.500c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20', bak: 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.500 4.300 4.300 0 0 0 7 18z', adv: 'M4 7h10M18 7h2M4 17h2M10 17h10M18 7a2 2 0 1 1-4 0a2 2 0 0 1 4 0M10 17a2 2 0 1 1-4 0a2 2 0 0 1 4 0' },
  nrm: (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),

  /* ---------- controles ---------- */
  sw(name, get, set) { const b = el('button', { class: 'cf-sw', role: 'switch', 'aria-label': name, 'aria-checked': String(!!get()), onclick: () => { set(!get()); b.setAttribute('aria-checked', String(!!get())); } }, el('i', {}, el('i'))); return b; },
  ctl(o, sync) {
    if (o.t === 'sw') return this.sw(o.n, o.get, (v) => { o.set(v); sync(); });
    if (o.t === 'sg') { const g = el('div', { class: 'np-seg', role: 'group', 'aria-label': o.n }); for (const [v, n] of o.o) g.append(el('button', { class: 'td-p', 'aria-pressed': String(o.get() === v), onclick: (e) => { o.set(v); [...g.children].forEach((x) => x.setAttribute('aria-pressed', String(x === e.currentTarget))); sync(); } }, n)); return g; }
    if (o.t === 'sl') { const [lo, hi, st] = o.r, f = o.f || ((v) => String(v)), val = el('span', { class: 'cf-v' }, f(o.get())), tr = Pane.track(o.n, (o.get() - lo) / (hi - lo), (x) => { const v = clamp(+(lo + Math.round((x * (hi - lo)) / st) * st).toFixed(4), lo, hi); if (v === o.get() && !o.late) return; tr.set((v - lo) / (hi - lo)); val.textContent = f(v); if (o.late) tr._v = v; else { o.set(v); sync(); } }, () => { if (o.late && tr._v != null) { o.set(tr._v); tr._v = null; sync(); } }); return el('div', { class: 'cf-sl' }, tr, val); }
    if (o.t === 'sel') { const lab = () => (o.o.find((x) => x[0] === o.get()) || ['', '…'])[1], tx = el('span', {}, lab()), b = el('button', { class: 'cf-go td-p', onclick: () => menu(b, o.o.map(([v, n]) => ({ label: n, icon: v === o.get() ? 'check' : null, run: () => { o.set(v); tx.textContent = lab(); sync(); } }))) }, tx, iconEl('chevDown')); return b; }
    if (o.t === 'go' || o.t === 'sub') { const v = typeof o.v === 'function' ? o.v() : o.v; return el('button', { class: 'cf-go td-p' + (o.bad ? ' bad' : ''), 'aria-label': o.n, onclick: (e) => (o.t === 'sub' ? this.openSub(o) : o.run(e.currentTarget)) }, v ? el('span', {}, v) : null, iconEl('chevRight')); }
    return null;
  },
  row(o, sec, found) {
    if (o.t === 'h') return el('h3', { class: 'cf-h' }, o.n); if (o.t === 'el') return el('div', { class: 'cf-el' }, o.el());
    const D = el('small', {}), back = el('button', { class: 'np-ib td-p cf-bk', title: 'Voltar ao padrão', 'aria-label': 'Voltar ao padrão: ' + o.n, onclick: () => { const v = o.get(); o.set(o.def); mk(); sync(); Today.snack(`${o.n} no padrão`, () => { o.set(v); this.paint(); }); } }, iconEl('undo'));
    const paint = () => { const d = (typeof o.d === 'function' ? o.d() : o.d) || ''; D.textContent = d; D.classList.toggle('hidden', !d); back.classList.toggle('hidden', !('def' in o) || o.get() === o.def); }, sync = () => { paint(); this.sums(); this.ink(); };
    let c = null; const mk = () => { const n = this.ctl(o, sync); if (c) c.replaceWith(n); c = n; }; mk(); paint();
    return el('div', { class: 'cf-row', 'data-k': o.k }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, el('span', {}, o.n), back), D, found ? el('button', { class: 'cf-in', onclick: () => this.show(sec.k, o.k) }, 'Em ' + sec.n) : null), c);
  },

  /* ---------- tela ---------- */
  open(focus) {
    if (this.page) this.page.remove(); this._cid = this._sec = null; this.P = this.parts(); this.q = ''; this.sub = null; this.more = false; if (focus === 'drive') this.k = 'bak'; else if (focus) { const s = this.P.find((x) => x.n.includes(focus)); if (s) this.k = s.k; }
    const inp = el('input', { type: 'search', class: 'np-in', placeholder: 'Buscar uma opção', 'aria-label': 'Buscar uma opção', oninput: () => { this.q = inp.value; this.sub = null; this.paint(); } });
    this.nav = el('nav', { class: 'cf-nav np-sc', 'aria-label': 'Partes' }, inp, ...this.P.map((s) => el('button', { class: 'cf-p td-p', 'data-k': s.k, onclick: () => this.show(s.k) }, el('span', { html: `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${this.ICO[s.k]}"/></svg>` }), el('span', {}, el('b', {}, s.n), el('small', {})))));
    this.inp = inp; this.main = el('section', { class: 'cf-main np-sc' });
    this.page = el('div', { class: 'settings-page cf-page' }, el('header', { class: 'cf-hd' }, el('button', { class: 'np-ib td-p cf-back', title: 'Voltar', 'aria-label': 'Voltar', onclick: () => this.back() }, iconEl('back')), el('h1', {}, 'Configurações'), el('span', { class: 'td-sp' }), el('button', { class: 'cf-go td-p', onclick: (e) => App.checkUpdate(e.currentTarget) }, 'Verificar atualização')), el('div', { class: 'cf-body' }, this.nav, this.main));
    document.body.append(this.page); this.paint(); pageIn(this.page); return new Promise((r) => (this._done = r));
  },
  back() {
    if (this.sub) { this.sub = null; return this.paint(); } if (this.q) { this.q = this.inp.value = ''; return this.paint(); }
    pageOut(this.page); this.page = null; this.P = null; saveDriveIds(); applyBarSize(); if (Editor.note) { UI.buildToolbar(); UI.renderOptions(); Editor.requestRender(); } this._done && this._done();
  },
  show(k, opt) {
    const s = this.P.find((x) => x.k === k); this.k = k; this.sub = null; this.q = this.inp.value = ''; this.more = !!opt && (s.m || []).some((o) => o.k === opt); this.paint(true); if (!opt) return;
    const r = this.main.querySelector(`[data-k="${opt}"]`); if (r) { r.scrollIntoView({ block: 'center' }); r.classList.add('hit'); setTimeout(() => r.classList.remove('hit'), 1200); }
  },
  openSub(o) { this.sub = o; this.paint(true); },
  sums() { if (!this.page) return; for (const b of this.nav.querySelectorAll('.cf-p')) { const s = this.P.find((x) => x.k === b.dataset.k); let t = ''; try { t = s.s(); } catch (_) { /* sem resumo */ } b.querySelector('small').textContent = t; b.setAttribute('aria-current', s.k === this.k && !this.q ? 'page' : 'false'); } },
  /* redesenha a coluna da direita (só ela: a esquerda só troca o realce e os resumos) */
  paint(fresh) {
    if (!this.page) return; const M = this.main, y = fresh ? 0 : M.scrollTop, q = this.nrm(this.q.trim()), s = this.P.find((x) => x.k === this.k), box = el('div', { class: fresh && !Today.calm() ? 'cf-in-a' : '' }); this.sums();
    if (this.sub) box.append(el('h2', { class: 'cf-t' }, el('button', { class: 'np-ib td-p', title: 'Voltar', 'aria-label': 'Voltar', onclick: () => this.back() }, iconEl('back')), this.sub.n), el('div', { class: 'cf-el' }, this.sub.el()));
    else if (q) {
      const R = this.P.flatMap((x) => [...x.o, ...(x.m || [])].filter((o) => o.t !== 'h' && o.t !== 'el' && this.nrm([o.n, typeof o.d === 'function' ? o.d() : o.d, o.x, ...(o.o || []).map((z) => z[1])].join(' ')).includes(q)).map((o) => [o, x]));
      box.append(el('h2', { class: 'cf-t' }, 'Resultados', el('small', {}, R.length === 1 ? '1 opção' : R.length + ' opções')), ...R.map(([o, x]) => this.row(o, x, true))); if (!R.length) box.append(el('p', { class: 'np-p' }, 'Nada com esse nome. Tente uma palavra mais curta.'));
    } else {
      box.append(el('h2', { class: 'cf-t' }, s.n)); if (s.k === 'pen') box.append(el('div', { class: 'cf-ink', html: '<svg viewBox="0 0 560 92" role="img" aria-label="Como o traço fica"><path/></svg>' }));
      const m = (s.m || []).filter((o) => o.t !== 'h').length; box.append(...s.o.map((o) => this.row(o, s)), ...(this.more ? (s.m || []).map((o) => this.row(o, s)) : []));
      if (m) box.append(el('button', { class: 'cf-more td-p' + (this.more ? ' open' : ''), onclick: () => { this.more = !this.more; this.paint(); } }, this.more ? 'Mostrar menos' : m === 1 ? 'Mais 1 ajuste' : `Mais ${m} ajustes`, iconEl('chevRight')));
    }
    M.replaceChildren(box); M.scrollTop = y; this.ink();
  },
  /* prévia: pressão muda a variação da grossura; "melhorar escrita" tira o tremido */
  ink() {
    const e = this.main && this.main.querySelector('.cf-ink path'); if (!e) return; const p = Store.settings.pressureSens ?? 0.6, sm = autoBeautifyLevel() / 10, N = 260, U = [], D = [];
    for (let i = 0; i <= N; i++) { const t = i / N, x = 20 + t * 520, a = t * 25, y = 46 + Math.sin(a) * 21 * (1 - t * 0.2) + (1 - sm) * 2.6 * (Math.sin(t * 83) * 0.6 + Math.sin(t * 137 + 1) * 0.4), w = (2.4 + p * 5 * (0.5 + 0.5 * Math.sin(a + 1.2)) + (1 - p) * 1.4) * Math.min(1, t * 14 + 0.35, (1 - t) * 14 + 0.35); U.push(`${x.toFixed(1)} ${(y - w / 2).toFixed(1)}`); D.unshift(`${x.toFixed(1)} ${(y + w / 2).toFixed(1)}`); }
    e.setAttribute('d', 'M' + U.join('L') + 'L' + D.join('L') + 'Z');
  },

  /* ---------- as partes ---------- */
  parts() {
    const S = Store.settings, D = S.drive, save = () => Store.saveSettings(), nat = Native.on, ed = (f) => { if (Editor.note) f(); };
    const B = (k, n, d, def, after) => ({ k, n, d, t: 'sw', def, get: () => (def ? S[k] !== false : !!S[k]), set: (v) => { S[k] = v; save(); if (after) after(v); } }); /* opção simples de ligar */
    const pct = (v) => v + '%', off = (u) => (v) => (v ? v + u : 'desligado'), go = (k, n, d, v, run, x) => ({ k, n, d, t: 'go', v, run, ...x }), H = (n) => ({ t: 'h', n });
    S.ocr = S.ocr || { enabled: true, lang: 'pt_BR' }; S.penMap = S.penMap || {};
    const SNAPS = ['snapPage', 'snapObjects', 'snapTable', 'snapAngle', 'snapRatio', 'angleSnap', 'vertexSnap', 'alignGap', 'alignSize', 'alignGrid'], sigs = (a) => Object.entries(S.penMap).filter(([, v]) => v === a).map(([g]) => g), sigT = (g) => (/^[^:]+:[^:]+:2$/.test(g) ? sigLabel(g.slice(0, -2)) + ' ×2' : sigLabel(g));
    const zApply = () => ed(() => { Editor.clampCam(); Editor.requestRender(); }), adv = () => { if (typeof AdvBtn !== 'undefined') AdvBtn.sync(); }, LANG = [['pt_BR', 'Português (Brasil)'], ['pt_PT', 'Português (Portugal)'], ['en', 'Inglês'], ['es', 'Espanhol'], ['fr', 'Francês'], ['it', 'Italiano'], ['de', 'Alemão'], ['la', 'Latim']];
    const spell = (k, n, d) => ({ ...B(k, n, d, true, (v) => { if (!v) Spell.clearMarks(); if (k === 'wordComplete') Spell.barSync(); Spell.syncBtn(); }) });
    const lb = nat && typeof LocalBak !== 'undefined' && LocalBak.ok(), T = typeof StudyTimer !== 'undefined' ? StudyTimer : null, dt = (t) => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    return [
      { k: 'pen', n: 'Caneta e escrita', s: () => `Pressão ${S.pressureSens === 0 ? 'desligada' : Math.round((S.pressureSens ?? 0.6) * 100) + '%'}, melhorar escrita ${autoBeautifyLevel() || 'desligado'}`, o: [
        { k: 'press', n: 'Pressão', d: 'Quanto a força da caneta muda a grossura', t: 'sl', r: [0, 100, 5], f: off('%'), def: 60, get: () => Math.round((S.pressureSens ?? 0.6) * 100), set: (v) => { S.pressureSens = v / 100; S.pressure = v > 0; save(); } },
        { k: 'smooth', n: 'Melhorar escrita', d: 'Arredonda as curvas e tira o tremido ao levantar a caneta', t: 'sl', r: [0, 10, 1], f: (v) => (v ? String(v) : 'desligado'), def: 5, get: autoBeautifyLevel, set: (v) => { S.autoBeautify = v; save(); } },
        B('palmGuard', 'Ignorar a palma', 'A mão apoiada não rola nem risca', true),
        nat ? B('inkPredict', 'Previsão do traço', 'A tinta vai um pouco à frente para colar na ponta da caneta', true) : null,
        { k: 'finger', n: 'Dedo', d: 'O que um dedo faz na página', t: 'sg', o: [[false, 'Rolar'], [true, 'Escrever']], def: false, get: () => !!S.fingerDraws, set: (v) => { S.fingerDraws = v; save(); } },
        go('groups', 'Cores e títulos', 'As cores, o Título 1, o Título 2 e o degradê de cada disciplina', 'Abrir', () => Groups.open()),
        B('scribbleErase', 'Rabiscar para apagar', 'Zigue-zague da caneta por cima do que quer apagar', !!DEFAULT_SETTINGS.scribbleErase),
      ], m: [
        { k: 'hand', n: 'Mão que escreve', d: 'Os toques de 2 e 3 dedos (desfazer e refazer) valem só do outro lado', t: 'sg', o: [['right', 'Destro'], ['left', 'Canhoto'], ['none', 'Tela toda']], def: 'right', get: () => S.hand || 'right', set: (v) => { S.hand = v; save(); } },
        { k: 'palmSize', n: 'Tamanho da palma', d: () => 'Toques maiores que isto são ignorados' + (Palm.last ? `. Seu último toque: ${Palm.last} px` : ''), t: 'sl', r: [20, 90, 2], f: (v) => v + ' px', def: 40, get: () => +S.palmSize || 40, set: (v) => { S.palmSize = v; save(); } },
        go('palmcal', 'Calibrar a palma', 'Mede o tamanho e a posição da sua mão', 'Calibrar', () => PalmCal.open()),
        { k: 'side', n: 'Bloqueio do lado da mão', d: 'Quanto da tela o botão da barra bloqueia', t: 'sl', r: [10, 90, 5], f: pct, def: 50, get: () => Palm.blockPct(), set: (v) => { S.sideBlockPct = v; save(); } },
        { k: 'safe', n: 'Faixa sempre dedo', d: 'No lado da outra mão, o toque nunca é tratado como palma', t: 'sl', r: [0, 50, 5], f: off('%'), def: 25, get: () => Math.round(Palm.safeFrac() * 100), set: (v) => { S.fingerSafe = v / 100; save(); } },
        { k: 'zone', n: 'Bloqueio do lado da mão depois da caneta', d: 'Por quanto tempo, depois de levantar a caneta', t: 'sl', r: [0, 3000, 100], f: (v) => (v ? (v / 1000).toLocaleString('pt-BR') + ' s' : 'desligado'), get: () => (S.palmZone && S.palmZone.on ? +S.palmZone.ms || 600 : 0), set: (v) => { const Z = S.palmZone || { dx: -40, dy: -120, ms: 600 }; S.palmZone = { ...Z, on: v > 0, ms: v > 0 ? v : Z.ms }; save(); } },
        { k: 'guard', n: 'Bloqueio de todo toque depois da caneta', d: 'Na folha inteira, logo depois de levantar a caneta', t: 'sl', r: [0, 1000, 50], f: off(' ms'), def: 300, get: () => S.penGuardMs ?? 300, set: (v) => { S.penGuardMs = v; save(); } },
        nat ? B('nativeInk', 'Tinta nativa do Android', 'O traço aparece com o mínimo de atraso', true) : null,
        nat && Native.info && Native.info.page ? B('nativePage', 'Desenho nativo da nota', 'O Android mostra a página; desligue se ela aparecer errada', true, () => ed(() => Editor.requestRender())) : null,
        nat && Native.info && Native.info.pgInk ? B('nativeStrokes', 'Escrita nativa', 'Rolagem e zoom mais leves em notas pesadas', true, () => ed(() => { Editor.resetTiles(); Editor.requestRender(); })) : null,
        nat && typeof TracoNative !== 'undefined' && typeof TracoNative.pdfHas === 'function' ? B('nativePdf', 'PDF nativo', 'PDFs abrem e rolam mais rápido; vale quando a nota abrir de novo', true) : null,
        nat ? null : B('lowLatency', 'Baixa latência', 'A tinta aparece mais rápido; feche e abra o app depois de mudar', false),
      ] },
      { k: 'fit', n: 'Formas e alinhamento', s: () => `${S.shapeHold !== false ? 'Formas ao segurar' : 'Sem formas'}, ${SNAPS.filter((k) => (k === 'alignGrid' ? !!S[k] : S[k] !== false)).length} de ${SNAPS.length} guias`, o: [
        B('shapeHold', 'Formas ao segurar', 'Segurar a caneta parada no fim do traço vira reta, curva, círculo ou colchete', true),
        { k: 'curveFluid', n: 'Fluidez das curvas', d: 'Mais alta: curva mais simples e lisa. Mais baixa: segue mais de perto o que você desenhou', t: 'sl', r: [0, 10, 1], f: (v) => String(v), def: 5, get: () => S.curveFluid ?? 5, set: (v) => { S.curveFluid = v; save(); } },
        B('shapeConnect', 'Ligar as formas', 'Retas, pontas e colchetes se ajustam às linhas e formas vizinhas', true),
        B('snapObjects', 'Alinhar com outros objetos', 'Guias nas bordas e centros do que está na tela', true),
        B('snapPage', 'Alinhar com a página', 'Bordas e meio da folha', true),
        B('alignGap', 'Espaço igual', 'Gruda quando o espaço entre os itens fica igual', true),
      ], m: [
        B('alignSize', 'Tamanho igual', 'Ao redimensionar, gruda na largura ou altura de outro objeto', true),
        B('snapTable', 'Escrita nas tabelas', 'A escrita movida vai para o lado que a célula guarda (centro, se nenhum) e assenta na linha', true),
        B('alignGrid', 'Grudar na pauta', 'Usa as linhas do modelo da página', false),
        B('snapAngle', 'Ângulo ao girar', 'Gruda a cada 15 graus', true), B('snapRatio', 'Proporção ao redimensionar', 'Gruda em 1:1 ou na proporção original', true),
        B('angleSnap', 'Retas da caneta', 'Qualquer ângulo, com preferência por 0, 30, 45, 60 e 90 graus', true), B('vertexSnap', 'Pontos das formas', 'O vértice gruda quando o lado fica reto ou a 45 graus. Um segundo dedo na tela solta', true),
      ] },
      { k: 'btn', n: 'Botões da caneta', s: () => { const n = Object.keys(S.penMap).length; return (n ? `${n} ${n > 1 ? 'botões configurados' : 'botão configurado'}` : 'Nenhum botão configurado') + (penDoubleAction() === 'none' ? '' : ', toque duplo ligado'); }, o: [
        { k: 'dbl', n: 'Toque duplo com a ponta', d: 'Dois toques rápidos no mesmo lugar, sem deixar marca', t: 'sel', o: PEN_DOUBLE_ACTIONS, def: 'lassoToggle', get: penDoubleAction, set: (v) => { S.penDouble = v; save(); } },
        H('O que cada botão faz'),
        ...PEN_ACTIONS.map(([a, n, kind]) => ({ k: 'b-' + a, n: n.replace(/ \(.*/, '').replace(/ enquanto segura$/, ''), x: n, d: () => { const L = sigs(a); return (kind === 'clique' ? 'Um toque no botão' : kind === 'duplo' ? 'Dois toques rápidos no botão' : 'Enquanto segura o botão') + (L.length ? ': ' + L.map(sigT).join(', ') : ''); }, t: 'go', v: () => (sigs(a).length ? 'Trocar' : 'Definir'), run: () => this.penBtn(a, n, kind), def: Object.entries(DEFAULT_SETTINGS.penMap || {}).filter(([, v]) => v === a).map(([g]) => g).join(), get: () => sigs(a).join(), set: (v) => { for (const g of sigs(a)) delete S.penMap[g]; for (const g of v.split(',').filter(Boolean)) S.penMap[g] = a; save(); } })),
        { t: 'el', el: () => el('p', { class: 'np-p' }, 'Nada acontece ao apertar? O Android pode estar usando o botão: nas configurações do tablet, em Caneta, desligue o atalho do sistema.') },
      ] },
      { k: 'scr', n: 'Tela e zoom', s: () => `Interface ${Math.round(uiScale() * 100)}%, barras ${Math.round(barScale() * 100)}%, tema ${{ auto: 'automático', light: 'claro', dark: 'escuro' }[S.theme || 'auto']}`, o: [
        { k: 'theme', n: 'Tema', t: 'sg', o: [['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Sistema']], get: () => S.theme || 'auto', set: (v) => { S.theme = v; save(); App.applyTheme(); } },
        { k: 'ui', n: 'Tamanho da interface', d: 'Ícones, letras e espaços das telas iniciais, das janelas e dos menus', x: 'escala hud icones menores maiores', t: 'sl', r: [70, 120, 5], f: pct, def: 90, late: true, get: () => Math.round(uiScale() * 100), set: (v) => { S.uiScale = v / 100; save(); applyUiScale(); Today.refresh(); } },
        { k: 'bar', n: 'Tamanho das barras da nota', d: 'Mais estreitas deixam mais espaço para escrever', t: 'sl', r: [55, 130, 1], f: pct, def: 86, get: () => Math.round(barScale() * 100), set: (v) => { S.barScale = v / 100; save(); applyBarSize(); } },
        B('hideWhileWriting', 'Tela cheia ao escrever', 'As barras somem com a caneta e voltam ao tocar no topo', true),
        { k: 'zmax', n: 'Zoom máximo', t: 'sl', r: [200, 2000, 10], f: pct, def: 800, get: () => +S.zoomMax || 800, set: (v) => { S.zoomMax = v; save(); zApply(); } },
        { k: 'zmin', n: 'Zoom mínimo', t: 'sl', r: [10, 100, 5], f: pct, def: 20, get: () => +S.zoomMin || 20, set: (v) => { S.zoomMin = v; save(); zApply(); } },
      ], m: [
        B('glassBars', 'Barras em vidro', 'Deixam ver a nota por trás', true, (v) => $('#editor').classList.toggle('noglass', !v)),
        { k: 'glass', n: 'Tom do vidro', t: 'sg', o: GLASS_TONES.map((t) => [t[0], t[1]]), def: 'light', get: () => S.glassTone || 'light', set: (v) => { S.glassTone = v; save(); glassTone(); } },
        B('advBtn', 'Botão de avançar a escrita', 'Toque: a última letra vai para o mesmo lugar da tela. Puxar para baixo: próximo colchete; para a esquerda: novo tópico; para cima: linha de baixo. Numa tabela, vai à célula daquele lado. Os três pontinhos mudam o botão de lugar', true, adv),
        { k: 'advk', n: 'Ajustes do botão de avançar', d: 'Formato, tamanho, opacidade, onde a letra para, margem na tabela. Também ao segurar o botão', x: 'redondo barras posicao zoom', t: 'sub', v: 'Ajustar', el: () => AdvBtn.conf() },
        B('autoAdvance', 'Avançar sozinho', 'Ao levantar a caneta perto da borda direita', false),
        B('pageJoin', 'Páginas coladas', 'Uma linha pontilhada mostra onde a página quebra', true, () => ed(() => { if (Editor.resetTiles) Editor.resetTiles(); Editor.computeLayout(); Editor.clampCam(); Editor.requestRender(); })),
        { k: 'zq', n: 'Nitidez ao tirar o zoom', d: 'Mais nítido usa mais memória', t: 'sg', o: [['eco', 'Econômica'], ['high', 'Alta'], ...(nat ? [['ultra', 'Ultra']] : [])], get: () => (S.zoomQuality === 'ultra' && nat ? 'ultra' : S.zoomQuality === 'high' || S.zoomQuality === 'ultra' ? 'high' : 'eco'), set: (v) => { S.zoomQuality = v; save(); if (Editor.evictTiles && Editor.tiles) { if (Editor.pcache) for (const pc of Editor.pcache.values()) if (pc.preview) pc.preview.stale = true; Editor.evictTiles(); } } },
      ] },
      { k: 'ocr', n: 'Leitura da escrita', s: () => (S.ocr.enabled !== false ? 'Automática, ' : 'Desligada, ') + (LANG.find((x) => x[0] === (S.ocr.lang || 'pt_BR')) || LANG[0])[1], o: [
        { k: 'ocr', n: 'Ler sozinho', d: 'Para a busca achar o que você escreve. Usa o serviço gratuito do Google, com internet', x: 'ocr', t: 'sw', def: true, get: () => S.ocr.enabled !== false, set: (v) => { S.ocr.enabled = v; save(); } },
        { k: 'lang', n: 'Idioma da escrita', t: 'sel', o: LANG, def: 'pt_BR', get: () => S.ocr.lang || 'pt_BR', set: (v) => { S.ocr.lang = v; save(); } },
        spell('spell', 'Corrigir ortografia', 'Ondinha vermelha só no erro claro; confere quando você muda de linha ou para de escrever'),
        spell('wordComplete', 'Sugerir palavras', 'Até 3 palavras enquanto você escreve, na barra solta ou na própria folha'),
        { k: 'sugin', n: 'Onde aparecem', d: 'Na folha, o final da palavra aparece clarinho; toque em cima com a caneta ou o dedo para completar', x: 'sugestoes barra folha completar palavra', t: 'sg', o: Spell.IN, def: 'ambos', get: () => S.sugIn || 'ambos', set: (v) => Spell.setIn(v) },
        ...(typeof LM !== 'undefined' && LM.can() ? [{ k: 'lm', n: 'Modelo de português', d: 'Escolhe as sugestões pelo sentido da frase: gênero, número e assunto', x: 'concordancia inteligencia sugestoes', t: 'sub', v: 'Ver', el: () => LM.el(true) }] : []),
        { k: 'splfol', n: 'Palavra na folha', d: 'Opacidade, cor, certeza, quando aparece e quem toca', x: 'completar palavra transparencia sugestoes fantasma', t: 'sub', v: 'Ajustar', el: () => Spell.ghConf() },
        { k: 'splbar', n: 'Barra de sugestões', d: 'Tema, cores, transparência e tamanho', x: 'cor fundo aparencia', t: 'sub', v: 'Ajustar', el: () => Spell.barConf() },
        { k: 'cwait', n: 'Espera das sugestões', d: 'Tempo depois de parar a caneta', t: 'sl', r: [0.1, 3, 0.05], f: (v) => String(Math.round(v * 100) / 100).replace('.', ',') + ' s', def: 1, get: () => S.completeWait ?? 1, set: (v) => { S.completeWait = v; save(); } },
        go('hand', 'Minha letra', 'As letras que o app aprendeu com você', 'Conferir', () => Spell.handPage()),
        go('words', 'Palavras aceitas', 'As que você adicionou ao dicionário e as ignoradas na nota aberta', 'Ver', () => Spell.wordsPage()),
        go('ocrall', 'Ler todas as notas agora', '', 'Ler', () => this.readAll()),
      ] },
      { k: 'tec', n: 'Questões e concurso', s: () => (PFoco.on() ? PFoco.prof().name : 'Foco desligado'), o: [
        { k: 'autoQ', n: 'Trazer questões das aulas lidas', d: 'Leu a aula: as questões dela entram no caderno da matéria', t: 'sw', def: true, get: () => S.autoQ !== false, set: (v) => { S.autoQ = v; save(); } },
        { k: 'foco', n: 'Usar o foco do concurso', d: 'Estrelas e ordem das questões, revisão pelo peso e cartões do que mais cai primeiro', t: 'sw', def: true, get: () => PFoco.prof().on !== false, set: (v) => { if (!S.foco || !S.foco.mats) S.foco = clone(FOCO_PF2025); S.foco.on = v; save(); PFoco.reset(); } },
        { k: 'pesos', n: 'Peso das matérias', d: () => PFoco.prof().name, t: 'sub', v: 'Ajustar', el: () => PFoco.section() },
        T ? H('Cronômetro') : null,
        T ? B('quizPad', 'Botões de acertei e errei', 'Para questões feitas fora do Traço. As dos cadernos já contam sozinhas', false, () => QuizPad.sync(true)) : null,
        T ? { k: 'tmn', n: 'Avisos do cronômetro', d: () => (this.canNotify() ? 'Tempo na tela de bloqueio e alarme ao terminar' : 'Bloqueados no Android: libere em Apps, Traço, Notificações'), x: 'notificações temporizador', t: 'sw', get: () => S.timerNotify !== false && this.canNotify(), set: (v) => { S.timerNotify = v; save(); if (v) T.askNotify(); T._sysKey = null; T.sysSync(); } } : null,
        T ? { k: 'pomo', n: 'Tempos do Pomodoro', d: () => { const p = T.st.pomo; return `${p.focus} min de foco, ${p.short} de pausa, ${p.long} na pausa longa a cada ${p.every} focos`; }, t: 'sub', v: 'Ajustar', el: () => T.pomoRows() } : null,
      ] },
      { k: 'bak', n: 'Backup e dados', s: () => (!Drive.configured() ? 'Drive desligado' : Drive.hasAuth() ? 'Drive em dia' + (D.lastSync ? ', ' + dt(D.lastSync) : '') : 'Drive precisa conectar'), o: [
        { k: 'drive', n: 'Google Drive', d: () => (!Drive.canUse() ? 'Só funciona com o app aberto por um endereço https' : Drive.lastErr ? 'Erro ao entrar: ' + Drive.lastErr : 'Cópia automática de tudo, segundos depois de cada mudança'), t: 'sw', get: () => D.enabled !== false && Drive.configured(), set: (v) => { D.enabled = v && (!!D.clientId || Drive.native()); saveDriveIds(); if (v && !Drive.hasAuth()) this.connect(); } },
        go('last', 'Última cópia', () => (D.lastSync ? dt(D.lastSync) : 'Ainda não houve') + (D.other && Date.now() - D.other.t < 30 * 864e5 ? `. Outro app também manda para este backup: ${D.other.n}, ${dt(D.other.t)}. Se não usa mais, desinstale` : ''), () => (Drive.hasAuth() ? 'Copiar agora' : 'Conectar'), () => (Drive.hasAuth() ? Drive.sync(true) : this.connect())),
        nat ? { k: 'localBak', n: 'Cópia no tablet', d: () => { if (!lb) return 'Precisa do app nativo mais novo'; const I = LocalBak.info(), st = LocalBak.st || {}; return LocalBak.last || (I.n ? `${I.notes} notas, ${fmtBytes(I.size)}` + (st.at ? ', ' + dt(st.at) : '') : 'Na pasta Documentos, Traço, Backup. Volta sem internet'); }, t: 'sw', get: () => lb && S.localBak !== false, set: (v) => { if (!lb) { Native.appUpdate(); return toast('Baixando o app novo… abra o download para instalar', 4000); } S.localBak = v; save(); if (v) LocalBak.schedule(3000); } } : null,
        go('tidy', 'Arrumar o Drive', 'Junta pastas repetidas e tira as vazias', 'Abrir', () => DriveTidy.open()),
        go('sobras', 'PDFs e imagens sem uso', 'Anexos de notas apagadas de vez. Mostra a lista antes', 'Procurar', () => Leftover.open()),
        { k: 'stg', n: 'Armazenamento', d: 'Quanto o app ocupa e quanto sobra no tablet', t: 'sub', v: 'Ver', el: () => this.storage() },
        go('tpl', 'Folha das notas novas', () => `Tamanho ${Sheet.def().join(' × ')}`, () => (TPL_TYPES.find((x) => x[0] === S.template.type) || ['', 'Editar'])[1], async () => { const [w0, h0] = Sheet.def(), te = templateEditor(S.template, { w: Sheet.px(w0), h: Sheet.px(h0) }), pk = Sheet.picker(w0, h0, (a, b) => te.setSize(Sheet.px(a), Sheet.px(b))); if (await openModal({ title: 'Folha das notas novas', body: el('div', {}, Sheet.field(pk), te.el), wide: true, buttons: [{ label: 'Cancelar', value: false }, { label: 'Salvar', cls: 'primary', value: true }] })) { S.template = te.get(); S.sheet = pk.get(); save(); this.paint(); } }),
        go('sheets', 'Folha das notas que já existem', 'Aumenta ou diminui as folhas de uma pasta ou de tudo. O que está escrito fica no lugar', 'Mudar', () => Sheet.bulk()),
      ], m: [
        go('rest', 'Restaurar do Drive', 'Baixa as notas; as mais novas do Drive substituem as daqui', 'Restaurar', async () => { saveDriveIds(); if (await confirmBox('Restaurar do Drive', 'Baixar as notas do Drive? Notas que estão mais novas no Drive substituem as do tablet; as demais ficam como estão.', 'Restaurar')) RestorePanel.start(); }),
        lb ? go('lbnow', 'Copiar no tablet agora', '', 'Copiar', async () => { await LocalBak.run(true); this.paint(); }) : null,
        lb ? go('lbrest', 'Restaurar da cópia do tablet', 'Sem internet', 'Restaurar', () => LocalBak.restoreAsk(() => this.paint())) : null,
        lb ? go('lbdir', 'Pasta da cópia no tablet', 'Só depois de reinstalar o app: aponte para Documentos, Traço, Backup', 'Escolher', async () => { if (await LocalBak.pickFolder()) { toast('Pasta escolhida', 1800); this.paint(); } }) : null,
        { k: 'dpdf', n: 'PDF de cada nota no Drive', d: 'Para ler direto no Drive', t: 'sw', def: true, get: () => D.pdf !== false, set: (v) => { D.pdf = v; save(); } },
        { k: 'dpi', n: 'Qualidade do PDF no Drive', d: 'Mais alta gera arquivos maiores', t: 'sg', o: [[150, 'Normal'], [200, 'Alta'], [300, 'Máxima']], def: 200, get: () => +D.pdfDpi || 200, set: (v) => { D.pdfDpi = v; D.pdfCrash = {}; save(); } },
        go('exp', 'Exportar tudo', 'Um arquivo só, com notas, imagens e PDFs', 'Exportar', exportAll), go('imp', 'Importar um arquivo de backup', '', 'Importar', importAll),
        Drive.hasAuth() ? go('out', 'Desconectar do Drive', '', 'Desconectar', () => { Drive.disconnect(); toast('Drive desconectado'); this.P = this.parts(); this.paint(); }, { bad: true }) : null,
        Drive.native() ? null : { k: 'cid', n: 'Conta do Google Cloud', d: 'Client ID usado para conectar no navegador', t: 'sub', v: 'Editar', el: () => this.ids() },
      ] },
      { k: 'adv', n: 'Avançado', s: () => { const n = readErrors().length; return `Versão ${App.version}` + (n ? `, ${n} ${n > 1 ? 'erros' : 'erro'}` : ''); }, o: [
        { k: 'plug', n: 'Ferramentas próprias', d: 'Plugins em JavaScript que aparecem na barra', x: 'plugins', t: 'sub', v: () => { const n = S.plugins.filter((p) => p.enabled).length; return n ? `${n} ${n > 1 ? 'ligadas' : 'ligada'}` : 'Abrir'; }, el: () => this.plugins() },
        { k: 'bugs', n: 'Relatórios de problema', d: 'Toque com 4 dedos numa nota para gravar um', t: 'sub', v: 'Ver', el: () => (typeof BugRec !== 'undefined' ? BugRec.listEl() : el('p', { class: 'np-p' }, 'Nada aqui.')) },
        typeof Bt !== 'undefined' && Bt.can() ? go('bt', 'Teste de Bluetooth', 'Mede a ligação direta com um computador, para usar o Leitor nele', 'Abrir', () => Bt.open()) : null,
        { k: 'errs', n: 'Erros registrados', d: 'Para quando o app travar ou algo sumir', x: 'diagnóstico', t: 'sub', v: () => { const n = readErrors().length; return n ? String(n) : 'Nenhum'; }, el: () => this.errors() },
        B('sentry', 'Mandar os erros sozinho', 'Só a mensagem do erro, a versão e o aparelho; nada das suas notas', true, (v) => { if (!v) ErrSend.save([]); }),
        nat ? go('apk', 'App nativo', () => 'Versão ' + (Native.info.ver || '?') + '. O resto do app atualiza por "Verificar atualização"', 'Baixar o mais novo', () => Native.appUpdate()) : null,
        go('ver', 'Traço Notas', () => 'Versão ' + App.version, 'Procurar versão nova', (b) => App.checkUpdate(b)),
      ] },
    ].map((s) => ({ ...s, o: s.o.filter(Boolean), m: s.m && s.m.filter(Boolean) }));
  },
  canNotify() { return Native.on ? Native.notifyOk() : 'Notification' in window && Notification.permission === 'granted'; },
  async connect() { const D = Store.settings.drive; if (Drive.native()) D.enabled = true; else if (!D.clientId) { return this.openSub(this.P.find((x) => x.k === 'bak').m.find((o) => o.k === 'cid')); } saveDriveIds(); await Drive.connect(); this.P = this.page && this.parts(); this.paint(); },
  penBtn(act, name, kind) {
    const S = Store.settings, dbl = kind === 'duplo'; openModal({ title: name, body: el('p', { class: 'np-p' }, 'Aproxime a caneta da tela e aperte o botão agora…'), buttons: [{ label: 'Cancelar', value: false }], onClose: () => PenCapture.stop() });
    PenCapture.start((sg) => { if (dbl) { for (const k of Object.keys(S.penMap)) if (S.penMap[k] === act) delete S.penMap[k]; sg += ':2'; } S.penMap[sg] = act; Store.saveSettings(); const m = $('#modalRoot').lastChild; if (m) m.remove(); this.paint(); });
  },
  async readAll() { if (!navigator.onLine) return toast('Precisa de internet'); const P = Progress.open('Lendo a escrita', { unit: 'notas' }); try { await OCR.indexAll((i, t) => P.set({ done: i, total: t })); P.ok('Todas as notas foram lidas'); } catch (e) { P.fail('Não deu para ler. ' + whyMsg(e)); } },
  ids() {
    const D = Store.settings.drive, inp = (t, v, ph) => el('input', { type: t, class: 'np-in', value: v || '', placeholder: ph }); this._cid = inp('text', D.clientId, 'xxxxxxxx.apps.googleusercontent.com'); this._sec = inp('password', D.clientSecret, 'Opcional, evita reconectar a cada hora');
    return el('div', { class: 'cf-ids' }, el('label', {}, 'Client ID', this._cid), el('label', {}, 'Client Secret', this._sec), el('label', {}, 'Endereços para cadastrar no Google Cloud', el('code', { class: 'k' }, Drive.redirectUri()), el('code', { class: 'k' }, location.origin)), el('div', { class: 'np-end' }, el('button', { class: 'np-go td-p', onclick: async () => { D.enabled = true; saveDriveIds(); if (!D.clientId) return toast('Informe o Client ID'); await Drive.connect(); this.P = this.parts(); this.sub = null; this.paint(); } }, 'Salvar e conectar')));
  },
  plugins() {
    const S = Store.settings, L = el('div', {}), again = () => { Store.saveSettings(); Plugins.loadAll(); draw(); }, draw = () => {
      L.replaceChildren(...S.plugins.map((p) => el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, p.name), Plugins.errors[p.id] ? el('small', { class: 'bad' }, 'Erro: ' + Plugins.errors[p.id]) : ''), Pane.btn('rename', 'Editar', () => editPlugin(p).then(draw)), Pane.btn('trash', 'Excluir', () => { const i = S.plugins.indexOf(p); S.plugins.splice(i, 1); again(); Today.snack(`"${p.name}" excluído`, () => { S.plugins.splice(i, 0, p); again(); }); }), this.sw(p.name, () => p.enabled, (v) => { p.enabled = v; again(); }))));
      if (!S.plugins.length) L.append(el('p', { class: 'np-p' }, 'Nenhuma ainda.')); };
    draw(); return el('div', {}, el('p', { class: 'np-p' }, 'Use só código que você escreveu ou em que confia.'), L, el('div', { class: 'np-end' }, el('button', { class: 'np-go td-p', onclick: () => editPlugin(null).then(draw) }, 'Nova ferramenta'),
      el('button', { class: 'np-lk td-p', onclick: async () => { const f = await pickFile('.js,text/javascript'); if (!f) return; S.plugins.push({ id: uid(), name: f.name.replace(/\.js$/, ''), code: await f.text(), enabled: true }); again(); } }, 'Carregar um arquivo'), el('button', { class: 'np-lk td-p', onclick: () => openModal({ title: 'Como criar', wide: true, body: el('pre', { style: { whiteSpace: 'pre-wrap', fontSize: '12.5px' } }, PLUGIN_DOC), buttons: [{ label: 'Fechar', cls: 'primary' }] }) }, 'Como criar')));
  },
  errors() {
    const L = el('div', {}), draw = () => { const E = readErrors(); L.replaceChildren(...E.slice().reverse().slice(0, 12).map((x) => el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, x.msg), el('small', {}, new Date(x.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + (x.n > 1 ? `, ${x.n} vezes` : '') + (x.where ? ', ' + x.where : '')))))); if (!E.length) L.append(el('p', { class: 'np-p' }, 'Nenhum erro registrado.')); };
    const txt = () => JSON.stringify({ versao: App.version, ua: navigator.userAgent, memoria: navigator.deviceMemory, tela: [innerWidth, innerHeight, devicePixelRatio], baixaLatencia: !!Store.settings.lowLatency, blocos: Editor.tiles ? Editor.tiles.size : 0, erros: readErrors() }, null, 1);
    draw(); return el('div', {}, L, el('div', { class: 'np-end' }, el('button', { class: 'np-go td-p', onclick: async () => { try { await navigator.clipboard.writeText(txt()); toast('Relatório copiado'); } catch (_) { openModal({ title: 'Relatório', wide: true, body: el('textarea', { style: { width: '100%', height: '300px' } }, txt()), buttons: [{ label: 'Fechar', cls: 'primary' }] }); } } }, 'Copiar relatório'), el('button', { class: 'np-lk td-p', onclick: () => { localStorage.removeItem(ERRLOG_KEY); draw(); this.sums(); } }, 'Limpar')));
  },
  /* quanto o app ocupa e quanto sobra no tablet (v1.90) */
  storage() {
    const box = el('div', {}, el('p', { class: 'np-p' }, 'Calculando…')), row = (n, v, d, bad) => el('div', { class: 'cf-row' }, el('div', { class: 'cf-tx' }, el('div', { class: 'cf-n' }, n), d ? el('small', { class: bad ? 'bad' : '' }, d) : ''), el('b', {}, v));
    (async () => {
      const R = []; let disk = null, est = null; try { if (Native.on && TracoNative.diskStat) disk = await Native.ask('diskStat', true); } catch (_) { /* sem dado */ } try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch (_) { /* sem dado */ }
      let bb = 0, pdf = 0, img = 0; try { for (const b of await DB.all('blobs')) { if (!b) continue; bb += b.size || 0; if (b.type === 'application/pdf') pdf++; else img++; } } catch (_) { /* sem dado */ } const nn = Object.keys(Store.heads).length;
      if (disk && disk.total > 0) { const p = Math.round((1 - disk.free / disk.total) * 100), low = disk.free < 2 * 1024 ** 3; R.push(row('Livre no tablet', fmtBytes(disk.free), `de ${fmtBytes(disk.total)}, ${p}% usado` + (low ? '. Pouco espaço: pode impedir o app de abrir as notas' : ''), low), el('div', { class: 'cf-bar' + (low ? ' bad' : '') }, el('i', { style: { width: p + '%' } }))); }
      if (disk && disk.app >= 0) R.push(row('Traço Nativo no tablet', fmtBytes(disk.app), `Notas e anexos ${fmtBytes(disk.web)}, cache ${fmtBytes(disk.cache)}`));
      if (est && est.usage >= 0) R.push(row('Notas, PDFs e cache', fmtBytes(est.usage), `${nn} ${nn === 1 ? 'nota' : 'notas'}, ${pdf} PDFs e ${img} imagens (${fmtBytes(bb)})` + (est.quota ? `. O navegador deixa usar ${fmtBytes(est.quota)}` : '')));
      if (typeof LocalBak !== 'undefined' && LocalBak.ok()) { const I = LocalBak.info(); R.push(row('Cópia no tablet', I.n ? fmtBytes(I.size) : 'nenhuma', I.n ? `${I.n} arquivos em Documentos, Traço, Backup` : '')); }
      if (DB.mem) R.push(row('Banco de dados', 'não abriu', 'O app está sem acesso aos dados salvos: feche e abra de novo', true)); box.replaceChildren(...R);
    })(); return box;
  },
};
/* Client ID/Secret digitados (só no navegador) → configurações do Drive; trocar a conta derruba o login antigo */
function saveDriveIds() {
  const D = Store.settings.drive, c = Conf._cid, s = Conf._sec, id = c ? c.value.trim() : D.clientId || '', se = s ? s.value.trim() : D.clientSecret || '', ch = id !== (D.clientId || '') || se !== (D.clientSecret || ''); D.clientId = id; D.clientSecret = se;
  if (D.enabled && !id && !Drive.native()) D.enabled = false; if (ch) { delete D.refreshToken; Drive.token = null; } Store.saveSettings.flush(); Drive.refreshStatus();
}
function openSettings(focus) { return Conf.open(focus); }
