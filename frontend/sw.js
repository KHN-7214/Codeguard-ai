// Cache the public app shell only. Never intercept code submissions, accounts or downloads.
const VERSION='cg-shell-10.0'
const PUBLIC=['/','/manifest.webmanifest','/guard.svg','/app-icon.svg','/app.js','/lab.js','/console.js','/cloud.js','/review.js','/runner.js','/format.js','/data-tools.js','/home.css','/lab.css','/polish.css','/visual.css','/workspace.css','/offline.js','/quality.js','/advanced.css','/structured.js','/panes.js','/diagnostics.js','/workspace-tools.js']
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(VERSION)
 await cache.addAll(PUBLIC.map(path=>new Request(path,{cache:'reload',credentials:'omit'})))
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith('cg-shell-')&&old!==VERSION)await caches.delete(old)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==self.location.origin||url.search||req.headers.has('authorization'))return
 const path=url.pathname==='/index.html'?'/':url.pathname
 if(!PUBLIC.includes(path))return
 event.respondWith((async()=>{
  const cache=await caches.open(VERSION)
  try{
   const fresh=await fetch(req)
   if(fresh.status===200&&!fresh.redirected)event.waitUntil(cache.put(path,fresh.clone()).catch(()=>{}))
   if(fresh.status<500)return fresh
  }catch{}
  return await cache.match(path)||new Response('Offline copy unavailable. Reconnect and refresh.',{status:503})
 })())
})
