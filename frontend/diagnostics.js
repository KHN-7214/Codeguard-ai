;(()=>{
 const panel=document.getElementById('localStats')?.closest('details')
 if(!panel)return
 const btn=document.createElement('button')
 btn.id='checkLocalTools'
 btn.type='button'
 btn.textContent='Check local tools'
 const results=document.createElement('div')
 results.id='localToolStatus'
 results.setAttribute('role','status')
 results.setAttribute('aria-live','polite')
 const note=document.createElement('p')
 note.textContent='Checks availability only. Does not run your code, generate AI responses, or change Docker or Ollama.'
 panel.append(btn,note,results)
 if(location.hostname!=='127.0.0.1'){
  btn.disabled=true
  results.textContent='Local diagnostics are available from the loopback launcher only.'
  return
 }
 btn.onclick=async()=>{
  btn.disabled=true
  results.textContent='Checking local services…'
  try{
   const response=await fetch('/api/local-status',{method:'POST',headers:{'X-CodeGuard':'local'},cache:'no-store',signal:AbortSignal.timeout(18000)})
   if(!response.ok)throw Error()
   const data=await response.json()
   if(!Array.isArray(data.checks))throw Error()
   const list=document.createElement('dl')
   for(const check of data.checks){
    const title=document.createElement('dt'),detail=document.createElement('dd')
    title.textContent=check.name+' — '+({ready:'Available',attention:'Action needed',unverified:'Not checked'}[check.state]||'Unknown')
    detail.textContent=check.detail
    title.style.fontWeight='600';detail.style.margin='0 0 10px'
    list.append(title,detail)
   }
   const version=document.createElement('p')
   version.textContent='Local build: '+String(data.release||'unknown')+(typeof data.shell_sha256==='string'?' · shell '+data.shell_sha256.slice(0,12):'')
   results.replaceChildren(version,list)
  }catch{
   results.textContent='Unable to complete local readiness checks. Confirm the current local server is running, then try again.'
  }finally{btn.disabled=false}
 }
})()
