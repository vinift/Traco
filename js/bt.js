'use strict';
/* ===== v2.99.0 — Bluetooth com o computador: por enquanto, só o teste (pedido de 31/12/2026) =====
   No futuro ele estuda no notebook da empresa (Windows), sem instalar nada nele e com o tablet sem internet: o Leitor viraria uma página que fala com o tablet
   pelo Bluetooth do navegador (Web Serial). Aqui: a tela do teste e as respostas; do outro lado, teste-bluetooth.html. O transporte é o BtLink.kt (uma linha por mensagem).
   Mensagens do teste: {y:'oi'}; {y:'p', n} volta igual; {y:'img', i, b} → {y:'img', ok, n}; {y:'quer', n} → {y:'blob', b}; {y:'fim', r: resultado}. */
const Bt = {
  page: null, st: '', who: '', res: null, n: 0,
  can() { return Native.on && typeof TracoNative !== 'undefined' && typeof TracoNative.btStart === 'function'; },
  send(o) { try { return TracoNative.btSend(JSON.stringify(o)); } catch (_) { return false; } },
  ev(d) { let o; try { o = JSON.parse(d); } catch (_) { return; } if (o.e === 'on') { this.st = 'on'; this.who = o.n || 'computador'; } else if (o.e === 'off') this.st = this.page ? 'wait' : ''; else { this.st = 'err'; this.who = o.n; } this.paint(); },
  take(l) {
    let o; try { o = JSON.parse(l); } catch (_) { return; } this.n++;
    if (o.y === 'p') this.send({ y: 'p', n: o.n }); else if (o.y === 'oi') this.send({ y: 'oi', v: App.version, apk: (Native.info || {}).ver || '' });
    else if (o.y === 'img') this.send({ y: 'img', ok: o.i, n: (o.b || '').length }); else if (o.y === 'quer') this.send({ y: 'blob', b: 'A'.repeat(clamp(+o.n || 0, 0, 2e6)) });
    else if (o.y === 'fim' && o.r) { this.res = { ...o.r, t: Date.now() }; DB.put('meta', this.res, 'btTest').catch(() => {}); this.send({ y: 'fim' }); this.paint(); }
  },
  async open() {
    this.res = (await DB.get('meta', 'btTest').catch(() => null)) || null; this.main = el('div', { class: 'cf-body' });
    this.page = el('div', { class: 'settings-page cf-page' }, el('header', { class: 'cf-hd' }, Pane.btn('back', 'Voltar', () => this.close(), 'cf-back'), el('h1', {}, 'Teste de Bluetooth')), this.main); document.body.append(this.page); this.start();
  },
  close() { if (this.page) this.page.remove(); this.page = null; this.st = ''; try { TracoNative.btStop(); } catch (_) {} },
  async start() { this.st = ''; this.paint(); const r = await Native.ask('btStart').catch((e) => ({ error: e.message })); if (!this.page) return; if (this.st !== 'on') { this.st = r && r.ok ? 'wait' : 'no'; this.who = (r && r.error) || ''; } this.paint(); },
  paint() {
    const M = this.main; if (!this.page || !M) return; const W = { perm: 'O Traço precisa da permissão de Bluetooth.', off: 'O Bluetooth do tablet está desligado.', sem: 'Este tablet não tem Bluetooth.' }, R = this.res;
    const h = this.st === 'on' ? `Ligado a ${this.who}` : this.st === 'wait' ? 'Esperando o computador' : this.st === '' ? 'Preparando' : 'Não deu para começar';
    M.replaceChildren(el('div', { class: 'bt-in' }, el('h2', { class: 'cf-t' }, h), this.st === 'no' || this.st === 'err' ? el('div', {}, el('p', { class: 'np-p' }, W[this.who] || 'O Bluetooth não respondeu.'), el('button', { class: 'np-go td-p', onclick: () => this.start() }, 'Tentar de novo')) : null,
      this.st === 'wait' ? el('ol', { class: 'bt-st' }, el('li', {}, 'Deixe esta tela aberta.'), el('li', {}, 'No computador, em Bluetooth, adicione este tablet (só na primeira vez).'), el('li', {}, 'No Chrome ou no Edge do computador, abra ', el('b', {}, 'vinift.github.io/Traco/teste-bluetooth.html'), ' e toque em Começar.')) : null,
      R ? el('div', {}, el('h3', { class: 'cf-h' }, 'Último resultado, ' + new Date(R.t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })), el('p', { class: 'bt-r' }, String(R.txt || '').slice(0, 1500))) : null));
  },
};
