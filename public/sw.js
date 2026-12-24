const CACHE='pinyin-lab-shell-v1.6.1-input';
const SHELL=['/','/privacy.html','/privacy-en.html','/privacy.css','/privacy.js','/account-removal.css','/account-removal.js','/engine.js','/fsrs.js','/modes.js','/site-config.js','/identity.js','/apkg-client.js','/apkg-core.js','/apkg-worker.js','/vendor/jszip.min.js','/vendor/sql-wasm.js','/vendor/sql-wasm.wasm','/vendor/fzstd.js','/web-decks.js','/hsk.js','/hsk/words.json','/hsk/credits.txt','/progress.js','/session.js','/deck.js','/hexa-model.js','/hexa-lessons.js','/games.js','/support.js','/support-config.js','/support.css','/xiaolong-boba.webp','/tone.js','/tone-model.js','/tone.css','/rain.js','/rain-model.js','/rain.css','/home.css','/mountains.webp','/xiaolong.webp','/dragon.js','/dragon-art.js','/companion.js','/games.css','/fonts/hexa-wenkai.woff2','/fonts/hexa-nunito.woff2','/analytics.js','/workspace.js','/cloud.js','/cloud-decks.js','/pwa.js','/workspace.css','/default.json','/manifest.webmanifest','/icon-192.png','/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pinyin-lab-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||(!SHELL.includes(u.pathname)&&!/^\/hsk\/audio-\d+\.bin$/.test(u.pathname)))return;
 if(u.search||e.request.headers.has('Authorization'))return;const key=u.pathname;
 if(key.startsWith('/hsk/audio-')){
  e.respondWith(caches.open(CACHE).then(async cache=>{
   const hit=await cache.match(key);if(hit)return hit;
   const response=await fetch(e.request);
   if(response.ok)await cache.put(key,response.clone()).catch(()=>{});
   return response;
  }));return;
 }
 e.respondWith(fetch(e.request).then(async r=>{if(r.ok){const c=await caches.open(CACHE);await c.put(key,r.clone());}return r;}).catch(async()=>await caches.match(key)||new Response('Offline',{status:503})));});
