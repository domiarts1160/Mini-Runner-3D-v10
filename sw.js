self.addEventListener('install', (e) => {
  e.waitUntil(caches.open('mini-runner-3d-v10-full').then(cache => cache.addAll([
    './','./index.html','./manifest.webmanifest','./sw.js','./game.js',
    './icons/icon-192.png','./icons/icon-512.png',
    './textures/road.png','./textures/sidewalk.png','./textures/wall.png'
  ])));
});
self.addEventListener('fetch', (e) => {
  e.respondWith(caches.match(e.request).then((res) => res || fetch(e.request)));
});