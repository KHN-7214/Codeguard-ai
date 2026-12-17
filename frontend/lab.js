(()=>{
 const el=id=>document.getElementById(id)
 const dialog=el('localLab'),source=el('labCode'),picker=el('labFiles'),entry=el('labEntry'),out=el('labResult'),status=el('labStatus')
 const suffix={JavaScript:'js',TypeScript:'ts',Python:'py',Java:'java',C:'c','C++':'cpp','C#':'cs',Go:'go',PHP:'php'}
 const language=n=>Object.keys(suffix).find(l=>n.endsWith('.'+suffix[l]))
 let files={},current='',frames=[],step=0,traceSource=''
 const note=s=>status.textContent=s
 const strip=el('fileStrip'),state=el('draftState'),key='cg.lab.draft.v1'
 const positions=new Map()
 const tools=document.createElement('div')
 tools.className='labRow'
 const sort=document.createElement('select')
 sort.id='labSort'
 sort.setAttribute('aria-label','File order')
 sort.add(new Option('Project order','project'))
 sort.add(new Option('Name A–Z','name'))
 sort.add(new Option('File type','type'))
 sort.onchange=()=>draw(current,entry.value)
 const action=(id,label,handler)=>{
  const button=document.createElement('button')
  button.id=id
  button.textContent=label
  button.onclick=handler
  return button
 }
 const validName=n=>/^[A-Za-z_]\w{0,48}\.(js|ts|py|c|cpp|h|hpp|cs|java|go|php|txt|json)$/.test(n)
 function rename(){
  const old=current
  const name=prompt('Rename file, including extension. Update references manually.',old)?.trim()
  if(!name||name===old)return
  if(!validName(name))return note('Invalid filename. Try helper.py or Main.java.')
  if(Object.hasOwn(files,name))return note('That filename already exists.')
  const main=entry.value===old?name:entry.value
  files=Object.fromEntries(Object.entries(files).map(([n,v])=>[n===old?name:n,v]))
  positions.delete(old)
  current=name
  draw(name,main)
  note('Renamed '+old+' to '+name+'. Check imports and references.')
 }
 function duplicate(){
  if(Object.keys(files).length>=16)return note('Maximum 16 files.')
  const [base,ext]=current.split('.')
  let next
  for(let i=1;!next;i++){
   const tail='_copy'+(i===1?'':i)
   const candidate=base.slice(0,49-tail.length)+tail+'.'+ext
   if(!Object.hasOwn(files,candidate))next=candidate
  }
  const name=prompt('Duplicate '+current+' as',next)?.trim()
  if(name)add(name,files[current])
 }
 tools.append(action('labRename','Rename',rename),action('labDuplicate','Duplicate',duplicate),sort)
 strip.before(tools)
 // Each example runs as its own single-file project, including compiled languages.
 const examples={
  Python:[
   'print("Hello, CodeGuard!")',
   'n = int(input())\ntotal = 0\nfor i in range(1, n + 1):\n    total += i\nprint(total)',
   'n = int(input())\nfor i in range(1, n + 1):\n    print("*" * i)'],
  JavaScript:[
   'console.log("Hello, CodeGuard!");',
   'const n = Number(require("fs").readFileSync(0, "utf8"));\nlet total = 0;\nfor (let i = 1; i <= n; i++) {\n    total += i;\n}\nconsole.log(total);',
   'const n = Number(require("fs").readFileSync(0, "utf8"));\nfor (let i = 1; i <= n; i++) {\n    console.log("*".repeat(i));\n}'],
  TypeScript:[
   'const message: string = "Hello, CodeGuard!";\nconsole.log(message);',
   'declare function require(name: string): any;\nconst n: number = Number(require("fs").readFileSync(0, "utf8"));\nlet total: number = 0;\nfor (let i = 1; i <= n; i++) {\n    total += i;\n}\nconsole.log(total);',
   'declare function require(name: string): any;\nconst n: number = Number(require("fs").readFileSync(0, "utf8"));\nfor (let i = 1; i <= n; i++) {\n    console.log("*".repeat(i));\n}'],
  C:[
   'puts("Hello, CodeGuard!");',
   'int n, total = 0;\nif (scanf("%d", &n) != 1) return 1;\nfor (int i = 1; i <= n; i++) total += i;\nprintf("%d\\n", total);',
   'int n;\nif (scanf("%d", &n) != 1) return 1;\nfor (int i = 1; i <= n; i++) {\n    for (int j = 0; j < i; j++) printf("*");\n    printf("\\n");\n}'],
  'C++':[
   'std::cout << "Hello, CodeGuard!\\n";',
   'int n, total = 0;\nif (!(std::cin >> n)) return 1;\nfor (int i = 1; i <= n; i++) total += i;\nstd::cout << total << "\\n";',
   'int n;\nif (!(std::cin >> n)) return 1;\nfor (int i = 1; i <= n; i++) {\n    std::cout << std::string(i, \'*\') << "\\n";\n}'],
  Java:[
   'System.out.println("Hello, CodeGuard!");',
   'int n = new java.util.Scanner(System.in).nextInt();\nint total = 0;\nfor (int i = 1; i <= n; i++) total += i;\nSystem.out.println(total);',
   'int n = new java.util.Scanner(System.in).nextInt();\nfor (int i = 1; i <= n; i++) {\n    System.out.println("*".repeat(i));\n}'],
  'C#':[
   'Console.WriteLine("Hello, CodeGuard!");',
   'int n = int.Parse(Console.ReadLine());\nint total = 0;\nfor (int i = 1; i <= n; i++) total += i;\nConsole.WriteLine(total);',
   'int n = int.Parse(Console.ReadLine());\nfor (int i = 1; i <= n; i++) {\n    Console.WriteLine(new string(\'*\', i));\n}'],
  Go:[
   'fmt.Println("Hello, CodeGuard!")',
   'var n int\nfmt.Scan(&n)\ntotal := 0\nfor i := 1; i <= n; i++ {\n    total += i\n}\nfmt.Println(total)',
   'var n int\nfmt.Scan(&n)\nfor i := 1; i <= n; i++ {\n    for j := 0; j < i; j++ {\n        fmt.Print("*")\n    }\n    fmt.Println()\n}'],
  PHP:[
   'echo "Hello, CodeGuard!\\n";',
   '$n = (int) fgets(STDIN);\n$total = 0;\nfor ($i = 1; $i <= $n; $i++) $total += $i;\necho $total, "\\n";',
   '$n = (int) fgets(STDIN);\nfor ($i = 1; $i <= $n; $i++) {\n    echo str_repeat("*", $i), "\\n";\n}']
 }
 function templateCode(l,i){
  const body=examples[l][i]
  const indent=spaces=>body.split('\n').map(line=>' '.repeat(spaces)+line).join('\n')
  if(l==='Java')return 'public class Main {\n    public static void main(String[] args) {\n'+indent(8)+'\n    }\n}'
  if(l==='Go')return 'package main\n\nimport "fmt"\n\nfunc main() {\n'+indent(4)+'\n}'
  if(l==='PHP')return '<?php\n'+body
  if(l==='C'||l==='C++')return (l==='C'?'#include <stdio.h>':'#include <iostream>\n#include <string>')+'\n\nint main(void) {\n'+indent(4)+'\n    return 0;\n}'
  return body
 }
 const samples=[['Hello world','','Hello, CodeGuard!'],['Sum 1 to n','5','15'],['Star triangle','4','*\n**\n***\n****']]
 const panel=document.createElement('details')
 panel.innerHTML='<summary style="cursor:pointer;color:var(--mint);margin-bottom:10px">Code templates</summary><div class="labRow"><select id="sampleLang" aria-label="Template language"></select><select id="sampleTask" aria-label="Example program"></select></div>'
 tools.before(panel)
 const row=panel.querySelector('div'),choice=panel.querySelector('#sampleLang'),kind=panel.querySelector('#sampleTask')
 for(const l of Object.keys(examples))choice.add(new Option(l,l))
 samples.forEach(([title],i)=>kind.add(new Option(title,i)))
 const preview=document.createElement('pre')
 preview.hidden=true
 panel.after(preview)
 let original=null,baseline=''
 const input=el('labInput'),question=el('labQuestion')
 function resetView(){
  positions.clear()
  current=''
  out.textContent=''
  el('labSteps').hidden=true
 }
 function snapshot(){return JSON.stringify([files,input.value,question.value])}
 function mayLeave(){
  return !original||baseline===snapshot()||confirm('Discard example edits? Download project first to keep your code.')
 }
 const back=action('sampleBack','Return to project',()=>{
  if(!original||!mayLeave())return
  const old=original
  original=null
  resetView()
  files=old.files
  input.value=old.input
  question.value=old.question
  sort.value=old.order
  draw(old.current,old.entry)
  preview.hidden=back.hidden=true
  el('labLoad').disabled=false
  note('Original project restored.')
 })
 back.hidden=true
 const use=action('sampleTry','Try example',()=>{
  if(!mayLeave())return
  if(!original){
   save()
   original={files,current,entry:entry.value,input:input.value,question:question.value,order:sort.value}
  }
  const l=choice.value,i=+kind.value
  const name=(l==='Java'?'Main':'main')+'.'+suffix[l]
  resetView()
  files={[name]:templateCode(l,i)}
  input.value=samples[i][1]
  question.value=''
  baseline=snapshot()
  draw(name,name)
  back.hidden=preview.hidden=false
  el('labLoad').disabled=true
  preview.textContent=l+' · '+samples[i][0]+'\nSample input: '+(input.value||'None')+'\nExpected output:\n'+samples[i][2]
  note('Choose Run project to test this example.')
 })
 row.append(use)
 panel.after(back)
 let timer
 function save(){
  clearTimeout(timer)
  if(original){state.textContent='Temporary example · Download to keep edits';return}
  if(!current)return
  try{
   sessionStorage.setItem(key,JSON.stringify({files,current,entry:entry.value,order:sort.value}))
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
   sort.value=["name","type"].includes(p.order)?p.order:"project"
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
  const byName=(a,b)=>a.localeCompare(b,'en',{numeric:true})
  if(sort.value==='name')names.sort(byName)
  if(sort.value==='type')names.sort((a,b)=>byName(a.split('.')[1],b.split('.')[1])||byName(a,b))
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
  if(!validName(name))return note('Use a simple filename such as helper.py or Main.java.')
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
  if(!original)choice.value=language(current)||"Python"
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
  use.disabled=back.disabled=true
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
  finally{use.disabled=back.disabled=false;actions.forEach(b=>b.disabled=false)}
 }
})()
