/* Service worker: deixa o app funcionando offline */
const VERSION = 'traco-v2.106.1';
/* backup em segundo plano: o mesmo código do app, rodando sem tela */
self.window = self;
self.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ getContext: () => ({}) }), visibilityState: 'hidden' };
try { importScripts('js/util.js', 'js/store.js', 'js/drive.js', 'js/bg-sync.js'); } catch (e) { console.warn('segundo plano indisponível', e); }
const FILES = ['./', 'index.html', 'qpag.json', 'manifest.webmanifest', 'css/app.css',
  'js/util.js', 'js/native.js', 'js/store.js', 'js/geom.js', 'js/render.js', 'js/pdf.js', 'js/tpl-import.js', 'js/drive.js', 'js/pack.js', 'js/pack-worker.js', 'js/localbak.js', 'js/editor.js', 'js/toolbar.js', 'js/tables.js', 'js/align.js', 'js/linesnap.js', 'js/tiles.js', 'js/natpage.js', 'js/navigation.js', 'js/richtext.js', 'js/textbox.js', 'js/crop.js', 'js/shapeedit.js', 'js/bucket.js', 'js/colorpicker.js', 'js/fade.js', 'js/ui.js', 'js/ocr.js', 'js/spell.js', 'js/spellink.js', 'js/handmodel.js', 'js/lm.js', 'js/place.js', 'js/ghost.js', 'js/beautify.js', 'js/groups.js', 'js/library.js', 'js/today.js', 'js/motion.js', 'js/mesa.js', 'js/shelf.js', 'js/disc.js', 'js/tidy.js', 'js/plugins.js', 'js/workspace.js', 'js/topics.js', 'js/pecas.js', 'js/split.js', 'js/timer.js', 'js/studyreport.js', 'js/report.js', 'js/studyplan.js', 'js/revday.js', 'js/planui.js', 'js/tec.js', 'js/estr.js', 'js/revplan.js', 'js/revui.js', 'js/reread.js', 'js/pfoco.js', 'js/ai.js', 'js/cards.js', 'js/coach.js', 'js/aitools.js', 'js/aihub.js', 'js/sheet.js', 'js/reflow.js', 'js/imgpage.js', 'js/pdfopen.js', 'js/pdfext.js', 'js/leitura.js', 'js/guia.js', 'js/vivo.js', 'js/recorte.js', 'js/bt.js', 'js/notemenu.js', 'js/pane.js', 'js/conf.js', 'js/tecui.js', 'js/quick.js', 'js/bugreport.js', 'js/palmcal.js', 'js/bg-sync.js', 'js/app.js', 'vendor/palavras-pt.txt', 'vendor/palavras-en.txt',
  'vendor/pdf.min.mjs', 'vendor/pdf-lib.min.js', 'vendor/pdf.worker.min.mjs', 'icons/icon-192.png', 'icons/icon-512.png', 'privacidade.html'];
/* v2.40.9: guarda cada arquivo com o MESMO endereço que a página pede (?v=) e confirmando com o servidor: sem isso o cache do navegador podia
   entregar o arquivo da versão anterior (vale 10 min no GitHub Pages) e misturar versões quando saíam duas seguidas */
const V = VERSION.slice(7), PIN = /\/(vendor|icons)\//;
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(/^(js|css)\//.test(f) ? f + '?v=' + V : f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  for (const k of await caches.keys()) { if (k === VERSION || k === 'traco-fonts' || k === 'traco-inbox' || k === 'traco-recent-pdf') continue;
    try { const o = await caches.open(k); for (const q of await o.keys()) if (/\/vendor\/(palavras|formas)/.test(q.url) && !(await c.match(q))) await c.put(q, await o.match(q)); } catch (_) {} /* v2.40.9: o dicionário (5 MB) passa para a versão nova em vez de baixar de novo */
    await caches.delete(k); }
  await self.clients.claim();
})()); });
/* v0.24: notificações do cronômetro — tocar abre o app; Pausar/Continuar/Iniciar foco são repassados para a página */
self.addEventListener('notificationclick', (e) => {
  const act = e.action || 'open', d = e.notification.data || {}; if (!d.timer) return;
  if (act === 'open' || e.notification.tag === 'traco-timer-end') e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (cs) => {
    let c = cs[0];
    if (act !== 'open' && c) { c.postMessage({ type: 'traco-timer', action: act }); if (e.notification.tag === 'traco-timer') return; }
    if (c && c.focus) { try { await c.focus(); } catch (_) {} } else if (self.clients.openWindow) c = await self.clients.openWindow('./');
    if (act !== 'open' && c && !cs.length) setTimeout(() => c.postMessage({ type: 'traco-timer', action: act }), 1500);
  }));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.pathname.includes('/__native/')) return; /* v1.0: arquivos entregues pelo app nativo */
  /* v0.29: "Compartilhar para Traço" (share_target): guarda o PDF recebido e abre o app, que mostra a página "Abrir PDF" */
  if (e.request.method === 'POST' && /\/compartilhar\/?$/.test(u.pathname)) {
    e.respondWith((async () => {
      try { const fd = await e.request.formData(), c = await caches.open('traco-inbox'); let k = 0;
        for (const f of fd.getAll('file')) if (f && f.size) await c.put('./inbox/' + Date.now() + '-' + (k++), new Response(f, { headers: { 'content-type': f.type || 'application/pdf', 'x-name': encodeURIComponent(f.name || 'documento.pdf') } }));
      } catch (err) { console.warn('compartilhar', err); }
      return Response.redirect('./?recebido=' + Date.now(), 303);
    })());
    return;
  }
  if (e.request.method === 'GET' && /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) { // fontes: guarda para usar offline
    e.respondWith(caches.open('traco-fonts').then((c) => c.match(e.request).then((hit) => {
      if (hit && hit.type === 'opaque' && e.request.mode === 'cors') hit = null; /* v2.65.0: guardada pelo <link> (sem leitura); o worker precisa do texto */
      const net = fetch(e.request).then((r) => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Google APIs passam direto
  if (u.searchParams.has('check')) return; /* v2.41.1: "Verificar atualização" vai direto à internet; com a rede lenta (> 2 s) vinha a cópia guardada e o app dizia que já estava em dia */
  // rede primeiro, sempre confirmando com o servidor (no-cache), cache só sem internet
  /* v1.90.2: relato "o app não abre" no acesso pessoal do celular: com internet lenta (não ausente) o fetch ficava pendurado
     e o app parava na tela de abertura. Agora, se a rede não responde em 2 s e há a MESMA versão do arquivo guardada
     (mesmo endereço, com o ?v=), usa a guardada; a da rede atualiza o cache quando chegar. Página inicial: qualquer cópia. */
  const nav = e.request.mode === 'navigate';
  /* v2.40.9: arquivo desta versão já guardado → entrega na hora, sem esperar a rede (antes cada um dos ~60 esperava a resposta do servidor, até 2 s com
     internet ruim). Confere depois de abrir e só regrava se mudou. */
  if (nav && u.pathname.endsWith('/teste-bluetooth.html')) return; /* página à parte: sempre da rede, nunca o app no lugar dela */
  if (!nav && (u.searchParams.get('v') === V || PIN.test(u.pathname))) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION), hit = await c.match(e.request);
      if (hit) { e.waitUntil(new Promise((r) => setTimeout(r, 6000)).then(() => fetch(new Request(e.request, { cache: 'no-cache' }))).then((r) => { if (r.ok && r.headers.get('etag') !== hit.headers.get('etag')) return c.put(e.request, r); }).catch(() => {})); return hit; }
      try { const r = await fetch(new Request(e.request, { cache: 'no-cache' })); if (r.ok) { c.put(e.request, r.clone()).catch(() => {}); return r; } return (await caches.match(e.request, { ignoreSearch: true })) || r; }
      catch (_) { return (await caches.match(e.request, { ignoreSearch: true })) || Response.error(); }
    })()); return;
  }
  const net = fetch(new Request(e.request, { cache: 'no-cache' })).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; });
  const fallback = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (nav ? caches.match('index.html') : Response.error()));
  /* v2.12.2: durante a publicação do site o servidor responde 404 por alguns minutos para arquivos novos; aceitar essa resposta fazia o
     app abrir sem um script ("Plugins/Store is not defined"). Resposta de erro → qualquer cópia guardada do arquivo; script nunca vira index.html */
  const netOk = net.then((r) => (r.ok || nav ? r : caches.match(e.request, { ignoreSearch: true }).then((h) => h || r)));
  e.respondWith((async () => {
    const hit = nav ? await fallback() : (await caches.match(e.request)) || (await caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true }))); /* cache desta versão do sw = mesma versão dos arquivos */
    if (!hit) return netOk.catch(fallback);
    return Promise.race([netOk.catch(() => hit), new Promise((res) => setTimeout(() => res(hit), nav ? 1200 : 2000))]);
  })());
});
