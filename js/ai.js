'use strict';
/* ===== v2.0 — IA (API do Claude) para gerar flashcards =====
   SDK oficial (@anthropic-ai/sdk) empacotado em vendor/anthropic-sdk.mjs, carregado só quando usa (import dinâmico).
   A chave fica SÓ no aparelho (meta 'aiKey'): não vai para o backup do Drive nem para a cópia local.
   A API não informa o saldo da conta: o usuário digita o saldo uma vez e o app desconta o custo exato de cada pedido
   (tokens que a própria API devolve em `usage` × preço) → saldo estimado (meta 'aiLedger', vai no backup). */
const AI = {
  MODEL: 'claude-sonnet-5-5',
  MODEL_NAME: 'Claude Sonnet 5.5',
  /* US$ por milhão de tokens (tabela de nov/2026). Cache de leitura 0,10; escrita de cache 1,25× a entrada. O lote (batch) custa metade. */
  PRICE: { in: 2, out: 10, cr: 0.10, cw: 2.5 },
  EFFORT: 'low', /* cartões são um trabalho de extração: pensar pouco gasta menos (o pensamento conta como saída) */
  BILLING: 'https://platform.claude.com/settings/billing',
  KEYS: 'https://platform.claude.com/settings/keys',
  _key: null, _cli: null, _lib: null, led: null,

  async init() { try { this._key = (await DB.get('meta', 'aiKey')) || null; this.led = (await DB.get('meta', 'aiLedger')) || null; } catch (_) {} },
  hasKey() { return !!this._key; },
  async setKey(k) { k = (k || '').trim(); this._key = k || null; this._cli = null; await DB.put('meta', this._key, 'aiKey'); },
  async lib() {
    if (!this._lib) this._lib = (await import(new URL('vendor/anthropic-sdk.mjs?v=1.20.0', document.baseURI).href)).Anthropic;
    return this._lib;
  },
  async client() {
    if (!this._key) throw new Error('Configure a chave da API em Configurações → Inteligência artificial.');
    if (!this._cli) { const A = await this.lib(), nat = typeof Native !== 'undefined' && Native.on && typeof TracoNative !== 'undefined' && TracoNative.http; this._cli = new A({ apiKey: this._key, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 180000, ...(nat ? { fetch: (u, i) => this.nfetch(u, i) } : {}) }); } /* a chave é sua e fica só neste aparelho */
    return this._cli;
  },

  /* v2.0.3: no Traço Nativo o pedido sai pelo Android (TracoNative.http): o WebView falhava com "sem conexão" */
  async nfetch(url, init = {}) {
    const h = {}, H = init.headers; if (H) { if (typeof H.forEach === 'function' && !Array.isArray(H)) H.forEach((v, k) => { h[k] = v; }); else for (const [k, v] of Array.isArray(H) ? H : Object.entries(H)) if (v != null) h[k] = String(v); }
    const body = init.body == null ? null : typeof init.body === 'string' ? init.body : await new Response(init.body).text();
    const r = await Native.ask('http', String(url), init.method || 'GET', JSON.stringify(h), body);
    if (r.error) throw new TypeError('Falha na conexão (Android): ' + r.error);
    return new Response(r.body, { status: r.status, headers: r.headers || {} });
  },
  /* ---------- saldo estimado ---------- */
  ledger() { return this.led || (this.led = { bal0: null, at: 0, spent: 0, log: [] }); },
  async saveLedger() { await DB.put('meta', this.ledger(), 'aiLedger'); },
  async setBalance(usd) { const L = this.ledger(); L.bal0 = Math.max(0, +usd || 0); L.at = Date.now(); L.spent = 0; await this.saveLedger(); },
  balance() { const L = this.ledger(); return L.bal0 == null ? null : L.bal0 - L.spent; },
  spentAll() { return (this.ledger().log || []).reduce((a, x) => a + (x.usd || 0), 0); },
  cost(u, batch) {
    if (!u) return 0; const P = this.PRICE, f = batch ? 0.5 : 1;
    return f * ((u.input_tokens || 0) * P.in + (u.output_tokens || 0) * P.out + (u.cache_read_input_tokens || 0) * P.cr + (u.cache_creation_input_tokens || 0) * P.cw) / 1e6;
  },
  async charge(u, kind, batch) {
    const usd = this.cost(u, batch), L = this.ledger(); L.spent += usd;
    L.log.push({ t: Date.now(), k: kind, i: u.input_tokens || 0, o: u.output_tokens || 0, usd: Math.round(usd * 1e6) / 1e6, b: batch ? 1 : 0 });
    if (L.log.length > 400) L.log = L.log.slice(-400); await this.saveLedger(); return usd;
  },
  usd(v) { return v == null ? '—' : 'US$ ' + (v < 0.01 && v > 0 ? v.toFixed(4) : v.toFixed(2)).replace('.', ','); },

  /* ---------- erros em português ---------- */
  why(e) {
    const st = e && e.status, msg = String((e && e.message) || e || '');
    if (/credit balance|billing/i.test(msg)) return 'Os créditos da sua conta acabaram. Confira e recarregue em platform.claude.com → Billing.';
    if (st === 401) return 'A chave da API foi recusada. Confira em Configurações → Inteligência artificial.';
    if (st === 403) return 'Esta chave não tem permissão para este pedido.';
    if (st === 429) return 'Muitos pedidos seguidos (limite da conta). Tente de novo em um minuto.';
    if (st === 529 || st === 503) return 'A API está sobrecarregada agora. Tente de novo em alguns minutos.';
    if (!navigator.onLine || /fetch|network|connection/i.test(msg)) return 'Sem conexão com a API. Confira a internet. (' + msg.slice(0, 140) + ')';
    return msg.slice(0, 200) || 'Erro desconhecido';
  },

  /* ---------- pedidos ---------- */
  params(system, user, schema, maxTok) {
    return { model: this.MODEL, max_tokens: maxTok || 16000, system, messages: [{ role: 'user', content: user }],
      output_config: { effort: this.EFFORT, format: { type: 'json_schema', schema } } };
  },
  /* contar tokens é grátis: usado na prévia do custo */
  async count(p) { const c = await this.client(); const r = await c.messages.countTokens({ model: p.model, system: p.system, messages: p.messages, output_config: p.output_config }); return r.input_tokens; },
  /* pedido na hora (com a troca automática de modelo se este recusar: fallbacks 'default') */
  async run(p, kind) {
    const c = await this.client();
    const r = await c.beta.messages.create({ ...p, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
    await this.charge(r.usage, kind, false);
    if (r.stop_reason === 'refusal') throw new Error('A IA recusou este pedido.');
    if (r.stop_reason === 'max_tokens') throw new Error('A resposta ficou grande demais (cortada).');
    const t = r.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    return JSON.parse(t);
  },
  /* lote: metade do preço, fica pronto em minutos (até 24 h). reqs = [{custom_id, params}] */
  async batchCreate(reqs) { const c = await this.client(); return c.messages.batches.create({ requests: reqs }); },
  async batchGet(id) { const c = await this.client(); return c.messages.batches.retrieve(id); },
  async batchResults(id) { const c = await this.client(), out = []; for await (const r of await c.messages.batches.results(id)) out.push(r); return out; },
  async test() { const c = await this.client(); await c.messages.countTokens({ model: this.MODEL, messages: [{ role: 'user', content: 'oi' }] }); return true; },
};
