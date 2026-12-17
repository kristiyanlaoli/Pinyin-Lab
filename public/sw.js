const CACHE='pinyin-lab-shell-v1.0.10';
const SHELL=['/','/engine.js','/fsrs.js','/modes.js','/site-config.js','/identity.js','/apkg-client.js','/apkg-core.js','/apkg-worker.js','/vendor/jszip.min.js','/vendor/sql-wasm.js','/vendor/sql-wasm.wasm','/vendor/fzstd.js','/web-decks.js','/progress.js','/session.js','/deck.js','/games.js','/analytics.js','/workspace.js','/cloud.js','/cloud-decks.js','/pwa.js','/workspace.css','/default.json','/manifest.webmanifest','/icon-192.png','/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pinyin-lab-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!SHELL.includes(u.pathname))return;
 if(u.search||e.request.headers.has('Authorization'))return;const key=e.request.mode==='navigate'?'/':u.pathname;
 e.respondWith(fetch(e.request).then(async r=>{if(r.ok){const c=await caches.open(CACHE);await c.put(key,r.clone());}return r;}).catch(async()=>await caches.match(key)||new Response('Offline',{status:503})));});
