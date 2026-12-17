;(()=>{
 const host=document.getElementById('guestStorage').parentElement
 const card=document.createElement('article')
 card.innerHTML='<h3>Install & offline access</h3><p>Keep the editor, local projects and visualizer available offline. Cloud tools, server checks and Project Lab execution need their services.</p><div class="row" style="flex-wrap:wrap"><button id="offlineSave">Save offline copy</button><button id="installApp" hidden>Install app</button><button id="offlineRemove" hidden>Remove offline copy</button></div><p id="offlineState" role="status"></p><details><summary>Connection checks</summary><p id="localStats" role="status"></p><button id="pingAPI">Check server</button></details>'
 host.after(card)
 const get=id=>document.getElementById(id)
 const state=get('offlineState'),save=get('offlineSave'),remove=get('offlineRemove'),install=get('installApp')
 const banner=document.createElement('div')
 banner.className='offlineBanner'
 banner.setAttribute('role','status')
 banner.textContent='Offline · Save locally or download your work.'
 document.body.append(banner)
 function update(){banner.hidden=navigator.onLine}
 update()
 window.addEventListener('online',update)
 window.addEventListener('offline',update)
 let errors=0
 window.addEventListener('error',()=>errors++)
 window.addEventListener('unhandledrejection',()=>errors++)
 get('pingAPI').onclick=async()=>{
  const start=performance.now(),show=get('localStats')
  show.textContent='Checking…'
  try{
   const response=await fetch('/health',{cache:'no-store',signal:AbortSignal.timeout(6000)})
   if(!response.ok||!(await response.json()).ok)throw Error()
   show.textContent='Server connected · '+Math.round(performance.now()-start)+' ms'
  }catch{show.textContent='Server unreachable. Check the connection or start the local server.'}
  show.textContent+=' · '+errors+' browser errors this session'
 }
 const supported='serviceWorker' in navigator&&'caches' in window
 const ready=()=>{remove.hidden=false;save.textContent='Refresh offline copy';state.textContent='Offline copy ready. Use your browser install menu when available.'}
 if(supported){
  navigator.serviceWorker.getRegistration('/').then(async reg=>{
   if(reg?.active?.scriptURL===location.origin+'/sw.js'&&(await caches.keys()).some(k=>k.startsWith('cg-shell-')))ready()
  }).catch(()=>{})
 }else{save.disabled=true;state.textContent='Offline storage requires a supported browser on HTTPS or localhost.'}
 save.onclick=async()=>{
  save.disabled=true;state.textContent='Saving application files…'
  try{
   const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'})
   if(reg.active)await reg.update()
   const worker=reg.installing
   if(worker)await new Promise((resolve,reject)=>{
    const check=()=>{
     if(['installed','activated'].includes(worker.state))resolve()
     if(worker.state==='redundant')reject(Error())
    }
    worker.addEventListener('statechange',check);check()
   })
   if(reg.waiting&&reg.active){state.textContent='Update ready. Close all CodeGuard tabs and reopen.';return}
   await navigator.serviceWorker.ready
   const keys=(await caches.keys()).filter(k=>k.startsWith('cg-shell-'))
   if(!keys.length)throw Error()
   const cache=await caches.open(keys.at(-1))
   const paths=(await cache.keys()).map(r=>new URL(r.url).pathname)
   if(!paths.includes('/'))throw Error()
   if(!remove.hidden)await cache.addAll(paths.map(path=>new Request(path,{cache:'reload',credentials:'omit'})))
   ready()
  }catch{state.textContent='Could not save offline files. Check your network and browser storage.'}
  finally{save.disabled=false}
 }
 remove.onclick=async()=>{
  try{
   const reg=await navigator.serviceWorker.getRegistration('/')
   if(reg?.active?.scriptURL===location.origin+'/sw.js')await reg.unregister()
   for(const k of await caches.keys())if(k.startsWith('cg-shell-'))await caches.delete(k)
   state.textContent='Offline copy removed. Close all tabs to finish. Local projects remain.'
   save.textContent='Save offline copy';remove.hidden=true
  }catch{state.textContent='Could not remove the offline files.'}
 }
 window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();install.hidden=false
  install.onclick=async()=>{await e.prompt();install.hidden=true}
 })
})()
