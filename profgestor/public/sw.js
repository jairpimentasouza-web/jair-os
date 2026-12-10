// ProfGestor service worker — rede primeiro (dados sempre atuais), cache como reserva offline.
const CACHE='profgestor-v5';
const CORE=['./','./index.html','./assets/app.css','./assets/v4.css','./src/app.js','./src/v4.js','./src/v4-features.js','./src/pix.js','./manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{
    // só guarda respostas válidas; nunca guarda o index.html no lugar de um .js/.css ausente
    const tipo=r.headers.get('content-type')||'';
    const ehHtml=tipo.includes('text/html');
    const pedeArquivo=/\.(js|css|webmanifest)$/.test(new URL(e.request.url).pathname);
    if(r.ok&&!(ehHtml&&pedeArquivo)){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
});
