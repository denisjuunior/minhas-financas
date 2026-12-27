/* Minhas Finanças — service worker: abre na hora e funciona sem internet. Troque VERSAO e os ?v= a cada leva. */
var VERSAO = 'mf-v43';
var ARQUIVOS = ['./', 'index.html', 'app.css?v=43', 'config.js?v=43', 'engine.js?v=43', 'importar.js?v=43', 'store.js?v=43', 'app.js?v=43', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/favicon-32.png', 'icons/icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSAO && k !== 'mf-compartilhado'; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  // Leva 4.5: PDF compartilhado de outro app (banco) → guarda e abre o Minhas Finanças para importar
  if (e.request.method === 'POST' && /\/compartilhar\/?$/.test(url.pathname)) {
    e.respondWith(e.request.formData().then(function (fd) {
      var arq = fd.get('arquivo') || fd.getAll('arquivo')[0];
      if (!arq || !arq.size) return Response.redirect('./?compartilhado=vazio', 303);
      return caches.open('mf-compartilhado').then(function (c) {
        return c.put('./compartilhado.pdf', new Response(arq, { headers: { 'Content-Type': arq.type || 'application/pdf', 'X-Nome': encodeURIComponent(arq.name || 'fatura.pdf') } }));
      }).then(function () { return Response.redirect('./?compartilhado=1', 303); });
    }).catch(function () { return Response.redirect('./?compartilhado=erro', 303); }));
    return;
  }
  if (e.request.method !== 'GET') return;
  // servidor e login sempre pela rede
  if (/script\.google(usercontent)?\.com|accounts\.google\.com|googleapis\.com\/oauth/.test(url.host + url.pathname)) return;
  // fontes: guarda depois da primeira vez
  if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.open(VERSAO).then(function (c) { return c.match(e.request).then(function (r) { return r || fetch(e.request).then(function (resp) { c.put(e.request, resp.clone()); return resp; }); }); }));
    return;
  }
  if (url.origin !== location.origin) return;
  // página principal: tenta a rede primeiro (pega versão nova), cai no cache sem internet
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(function (resp) { var cp = resp.clone(); caches.open(VERSAO).then(function (c) { c.put('./', cp); }); return resp; })
      .catch(function () { return caches.match('./').then(function (r) { return r || caches.match('index.html'); }); }));
    return;
  }
  // app: responde do cache e atualiza por trás
  e.respondWith(caches.open(VERSAO).then(function (c) {
    return c.match(e.request, { ignoreSearch: false }).then(function (cache) {
      var rede = fetch(e.request).then(function (resp) { if (resp.ok) c.put(e.request, resp.clone()); return resp; }).catch(function () { return cache; });
      return cache || rede;
    });
  }));
});
