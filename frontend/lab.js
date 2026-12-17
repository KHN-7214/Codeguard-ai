(()=>{
 const el=id=>document.getElementById(id)
 const dialog=el('localLab'),source=el('labCode'),picker=el('labFiles'),entry=el('labEntry'),out=el('labResult'),status=el('labStatus')
 const suffix={JavaScript:'js',TypeScript:'ts',Python:'py',Java:'java',C:'c','C++':'cpp','C#':'cs',Go:'go',PHP:'php'}
 const language=n=>Object.keys(suffix).find(l=>n.endsWith('.'+suffix[l]))
 let files={},current='',frames=[],step=0,traceSource=''
 const note=s=>status.textContent=s
 const strip=el('fileStrip'),state=el('draftState'),key='cg.lab.draft.v1'
 const positions=new Map()
 let timer
 function save(){
  clearTimeout(timer)
  if(!current)return
  try{
   sessionStorage.setItem(key,JSON.stringify({files,current,entry:entry.value}))
   state.textContent='Saved in this tab · Refresh recovery on'
  }catch{
   state.textContent='Draft not saved. Download project before refreshing.'
  }
 }
 function recover(){
  try{
   const raw=sessionStorage.getItem(key)
   if(!raw)return false
   const p=JSON.parse(raw)
   const names=validateProject(p)
   files=p.files
   draw(names.includes(p.current)?p.current:names[0],p.entry)
   note('Recovered your project after refresh.')
   return true
  }catch{return false}
 }
 function validateProject(p){
  const names=Object.keys(p.files)
  if(!names.length||names.length>16||names.some(n=>!/^([A-Za-z_]\w{0,48})\.(js|ts|py|c|cpp|h|hpp|cs|java|go|php|txt|json)$/.test(n)||typeof p.files[n]!=='string'))throw Error()
  return names
 }
 entry.onchange=save
 window.addEventListener('pagehide',save)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
 dialog.addEventListener('close',save)
 function select(name){
  if(current&&Object.hasOwn(files,current)){
   positions.set(current,[source.selectionStart,source.selectionEnd,source.scrollTop,source.scrollLeft])
  }
  current=name
  source.value=files[name]
  picker.value=name
  const [a,b,y,x]=positions.get(name)||[0,0,0,0]
  source.setSelectionRange(a,b)
  source.scrollTop=y
  source.scrollLeft=x
  source.setAttribute('aria-label','Project code in '+name)
  for(const tab of strip.children){
   const active=tab.textContent===name
   tab.setAttribute('aria-pressed',String(active))
   if(active&&dialog.open)tab.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  save()
 }
 function draw(name,main){
  const names=Object.keys(files)
  strip.replaceChildren(...names.map(n=>{
   const tab=document.createElement('button')
   tab.type='button'
   tab.textContent=n
   tab.onclick=()=>{if(n!==current)select(n);source.focus({preventScroll:true})}
   return tab
  }))
  picker.replaceChildren(...names.map(n=>new Option(n,n)))
  entry.replaceChildren(...names.filter(language).map(n=>new Option(n,n)))
  if(files[main]!==undefined&&language(main))entry.value=main
  select(name)
 }
 function add(name,value){
  if(!name)return
  if(!/^[A-Za-z_]\w{0,48}\.(js|ts|py|c|cpp|h|hpp|cs|java|go|php|txt|json)$/.test(name))return note('Use a simple filename such as helper.py or Main.java.')
  if(Object.hasOwn(files,name)||Object.keys(files).length>=16)return note('Choose a unique name. Maximum 16 files.')
  files[name]=value
  draw(name,entry.value)
  note('Editing '+name)
 }
 el('labOpen').onclick=()=>{
  if(!current&&!recover()){
   const name=lang.value==='Java'?'Main.java':'main.'+(suffix[lang.value]||'json')
   add(name,code.value)
   el('labInput').value=el('stdin').value
   note('Copied the editor into a separate project. Choose a file tab to edit it.')
  }
  dialog.showModal()
  strip.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 el('labClose').onclick=()=>dialog.close()
 picker.onchange=()=>select(picker.value)
 source.oninput=()=>{
  files[current]=source.value
  state.textContent='Saving…'
  clearTimeout(timer)
  timer=setTimeout(save,250)
 }
 el('labAdd').onclick=()=>add(prompt('New filename, including extension'), '')
 el('labImport').onclick=()=>add(prompt('Name for this copy of the workspace code','copy.'+(suffix[lang.value]||'json')),code.value)
 el('labDelete').onclick=()=>{
  if(Object.keys(files).length<2)return note('Keep at least one file.')
  if(!confirm('Delete '+current+' from this project?'))return
  positions.delete(current)
  delete files[current]
  draw(Object.keys(files)[0],entry.value)
 }
 el('labSave').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({files,entry:entry.value},null,2)],{type:'application/json'}))
  a.download='codeguard-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 el('labLoad').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   if(file.size>500000)throw Error()
   const p=JSON.parse(await file.text()),names=validateProject(p)
   if(!confirm('Replace the current Lab project with this saved copy?'))return
   positions.clear();current='';files=p.files;draw(names[0],p.entry);note('Project loaded.')
  }catch{note('Could not read this project file.')}
 }
 function show(){
  const f=frames[step]
  el('labPrev').disabled=!step
  el('labNext').disabled=step>=frames.length-1
  el('labFrame').textContent='Step '+(step+1)+' / '+frames.length+' · Before line '+f.line+' · '+f.function+'\n'+(traceSource[f.line-1]||'')+'\n'+JSON.stringify(f.values,null,2)
 }
 el('labPrev').onclick=()=>{step--;show()}
 el('labNext').onclick=()=>{step++;show()}
 const actions=dialog.querySelectorAll('[data-lab]')
 for(const btn of actions)btn.onclick=async()=>{
  if(!entry.value)return note('Add a runnable file and choose it as the entry point.')
  const action=btn.dataset.lab
  const job={action,language:language(entry.value),files,entry:entry.value,input:el('labInput').value,question:el('labQuestion').value}
  traceSource=files[entry.value].split('\n')
  el('labSteps').hidden=true
  out.textContent=''
  note('Processing '+entry.value+'…')
  actions.forEach(b=>b.disabled=true)
  try{
   const res=await fetch('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},body:JSON.stringify(job)})
   const data=await res.json()
   if(!res.ok)throw Error(data.detail)
   note(job.entry+' · '+btn.textContent+' · '+data.ms+' ms including startup'+(data.error?' · Stopped':' · Finished'))
   out.textContent=[data.output,data.error].filter(Boolean).join('\n')||'No output'
   if(action==='trace'&&data.frames?.length){
    frames=data.frames;step=0;el('labSteps').hidden=false;show()
   }
  }catch(e){note(e.message)}
  finally{actions.forEach(b=>b.disabled=false)}
 }
})()
