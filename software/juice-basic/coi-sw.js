/*
 * JUICE BASIC - a service worker that makes the game's pages cross-origin isolated, for hosts that cannot send the
 * headers themselves (GitHub Pages, for one). Copyright (c) 2026 PapaiArt.
 *
 * Browsers share memory between threads (SharedArrayBuffer) only with a page served with
 * Cross-Origin-Opener-Policy: same-origin and Cross-Origin-Embedder-Policy: require-corp. This worker passes every
 * request of its own site within its folder through and adds those headers to the answer; the page (app/shell.html)
 * sets it up and loads itself again under it. Requests to other sites are left alone: under require-corp they load
 * only if that site allows it (CORS, or Cross-Origin-Resource-Policy).
 */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) { event.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (new URL(request.url).origin !== self.location.origin) return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  event.respondWith(fetch(request).then(function (response) {
    if (response.status === 0) return response; /* opaque: nothing to add to */
    var headers = new Headers(response.headers);
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    headers.set('Cross-Origin-Resource-Policy', 'same-origin');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: headers });
  }));
});
