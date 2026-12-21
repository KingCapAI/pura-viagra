const cacheName='scout-shell-v11'
self.oninstall=e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 const r=await fetch('/',{cache:'reload'})
 if(r.ok&&!r.redirected&&!r.headers.get('x-ride-gate'))await c.put('/',r)
 await Promise.allSettled(['/app-192.png','/app-512.png','/manifest.webmanifest'].map(path=>c.add(path)))
 await self.skipWaiting()
})())
self.onactivate=e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name==='ride-v1'||name.startsWith('scout-shell-')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})())
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==self.location.origin)return
 if(e.request.mode==='navigate'&&url.pathname==='/'){
 e.respondWith((async()=>{
 const c=await caches.open(cacheName)
 try{const r=await fetch(e.request,{cache:"no-store"})
 if(r.ok&&!r.redirected&&!r.headers.get('x-ride-gate')&&r.headers.get('content-type')?.includes('text/html'))await c.put('/',r.clone())
 return r
 }catch{return await c.match('/')||new Response('Connect once to save the trip to your phone.',{status:503})}
 })())
 }else if(['/app-192.png','/app-512.png','/manifest.webmanifest'].includes(url.pathname))e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)))
}
self.onpush=e=>e.waitUntil(self.registration.showNotification('Pura Viagra',{body:'Tap to check your trip announcements.',icon:'/app-192.png',tag:'trip-update',data:{url:'/#alerts'}}))
self.onnotificationclick=e=>{e.notification.close();e.waitUntil((async()=>{
 const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true})
 const tab=tabs.find(t=>new URL(t.url).pathname==='/')
 if(tab){tab.postMessage('alerts');return tab.focus()}
 return self.clients.openWindow('/#alerts')
})())}
