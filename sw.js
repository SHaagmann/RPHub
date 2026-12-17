'use strict';
const CACHE_NAME = 'rp-desk-static-v2.8-stream-deck';
const SHELL_FILES = [
  './',
  './index.html',
  './styles.css',
  './assets/coast.webp',
  './assets/vinewood.webp',
  './js/pages/summons.js',
  './js/desk-protocol.js',
  './js/integration.js',
  './app.js',
  './js/statev-api.js',
  './js/pages/statev-planning.js',
  './js/pages/statev.js',
  './js/quick.js',
  './js/pages/addresses.js',
  './js/core.js',
  './js/pages/dashboard.js',
  './js/pages/changelog.js',
  './js/pages/investigations.js',
  './js/pages/workspace.js',
  './js/pages/leisure.js',
  './js/pages/records.js',
  './js/pages/map-engine.js',
  './js/pages/map.js',
  './manifest.webmanifest',
  './favicon.svg',
  './assets/app-icon.svg',
  './assets/los-santos-custom.png'
];

self.addEventListener('install',event=>{
  // Revalidate the unversioned app shell when installing a new version on Pages.
  const shell=SHELL_FILES.map(path=>new Request(path,{cache:'no-cache'}));
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('rp-desk-static-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  event.respondWith(caches.match(request,{cacheName:CACHE_NAME,ignoreSearch:true}).then(cached=>cached||fetch(request).then(response=>{
    if(response.ok&&new URL(request.url).pathname.startsWith(new URL(self.registration.scope).pathname)){
      const copy=response.clone();
      caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));
    }
    return response;
  }).catch(error=>{
    if(request.mode==='navigate')return caches.match(new URL('./index.html',self.registration.scope).href,{cacheName:CACHE_NAME});
    throw error;
  })));
});
