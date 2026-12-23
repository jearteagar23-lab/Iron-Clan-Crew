const CACHE='iron-clan-tools-v1-7-1';
const ASSETS=['./','index.html','logo.jpg','manifest.webmanifest','icon-192.png','icon-512.png','pdf-lib.min.js','plan-pdf.js','smart-catalog.js','smart-plan.js','smart-clients.js','smart-plan.css','bio-import.js'];
self.addEventListener('install',event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith('iron-clan-tools-')&&key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  event.respondWith(fetch(request).catch(async ()=>{
    const cached=await caches.match(request);
    if(cached)return cached;
    if(request.mode==='navigate'){
      const home=await caches.match(new URL('./',self.registration.scope).href);
      if(home)return home;
    }
    return Response.error();
  }));
});
