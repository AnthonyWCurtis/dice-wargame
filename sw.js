// Versioned browser assets prevent the old offline worker from mixing releases.
const CACHE='dice-battlefield-c5-050-1';
const FILES=['./','./index.html','./manual.html','./guided.html','./cpu.html','./versus.html',...['icons.js','home.js','home.css','guided.js','guided.css','army-list.js','army-setup.js','rules-engine.js','cpu-policy.js','versus-controller.js'].map(f=>'./v05/'+f)];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('dice-battlefield-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;const cached=()=>caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true}));if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(async()=>await cached()||Response.error()));else e.respondWith(cached().then(r=>r||fetch(e.request)))});
