const prefix='scout-committee-'+self.registration.scope+'-',cacheName=prefix+'v1'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 await c.addAll(['./index.html','./manifest.webmanifest','./app-180.png','./app-192.png','./app-512.png'])
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(!req.url.startsWith(self.registration.scope)||req.method!=='GET')return
 e.respondWith((async()=>{
 const c=await caches.open(cacheName)
 if(req.mode==='navigate'){
 try{const r=await fetch(req);if(r.ok&&!r.redirected&&r.headers.get('content-type')?.includes('text/html'))await c.put('./index.html',r.clone());return r}
 catch{return c.match('./index.html')}
 }
 return await c.match(req)||fetch(req)
 })())
})
