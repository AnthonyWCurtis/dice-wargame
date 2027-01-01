// V0.4.0 development cache. Both manual and guided modes are offline-capable.
const CACHE='dice-battlefield-c5-040-1';
const FILES=['./','./index.html','./guided.html','./guided.css','./guided.js','./rules-engine.js','./army-list.js','./army-setup.js','./cpu.html','./cpu-policy.js','./versus.html','./versus-controller.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('dice-battlefield-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(async()=>{const requested=await caches.match(e.request,{ignoreSearch:true});if(requested)return requested;return (await caches.match('./index.html'))||Response.error()}));else e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
