// Never wait for an account or network request to initialize the workspace.
let browserStore
try{
  const store=window.localStorage
  const probe='cg-probe-'+Math.random()
  store.setItem(probe,'1')
  store.removeItem(probe)
  browserStore=store
}catch{}
const temporary=!browserStore
const memory=new Map()
function readSetting(key){
  try{return browserStore?browserStore.getItem(key):memory.get(key)}
  catch{return null}
}
function saveSetting(key,value){
  if(browserStore)browserStore.setItem(key,String(value))
  else memory.set(key,String(value))
}
function preference(key,value){
  try{saveSetting(key,value)}catch{toast('Preference changed for this session only')}
}
function readList(key){
  try{
    const data=JSON.parse(readSetting(key)||'[]')
    if(Array.isArray(data))return data
  }catch{}
  return []
}
if(temporary){
  guestStorage.textContent='Temporary guest session'
  guestExplanation.textContent='Browser storage is unavailable. Download important files before refreshing or closing this tab.'
  projectLocation.textContent='Temporary snapshots disappear when you refresh or close this tab.'
  saveLocation.textContent=projectLocation.textContent
  temporaryNotice.hidden=false
}
const icons={visualBtn:'M9 3h6v5H9zM12 8v4M5 16v-4h14v4M2 16h6v5H2zM16 16h6v5h-6z',dashboardBtn:'M3 20V9h4v11zM10 20V4h4v16zM17 20v-7h4v7z',fold:'M3 4h18v16H3zM9 4v16M16 9l-3 3 3 3',quick:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-7h8v7',projects:'M2 5h8l2 3h10v12H2z',settings:'M4 7h5m4 0h7M4 17h9m4 0h3M9 5h4v4H9zM13 15h4v4h-4z',workspace:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',historyBtn:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',theme:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',upload:'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',run:'M6 3v18l15-9Z',source:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',copy:'M8 8h13v13H8zM4 16H3V3h13v1',download:'M12 3v13m-5-5 5 5 5-5M3 17v4h18v-4',clearBtn:'M3 6h18M9 6V3h6v3M5 6l2 15h10l2-15M10 10v7m4-7v7',results:'M2 12h5l4-9 4 18 3-9h4',Error:'M12 3a9 9 0 1 0 .01 0M12 8v5m0 3v.1',Warning:'M12 3 1 21h22ZM12 10v4m0 3v.1',Info:'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.1',fix:'M5 19 17 7l2 2L7 21zM6 3v6M3 6h6M19 15v6m-3-3h6'}
const svg=k=>'<svg viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
for(let k in icons)document.getElementById(k)?.insertAdjacentHTML('afterbegin',svg(k))
const languages={JavaScript:'js',Python:'py',TypeScript:'ts',Java:'java',C:'c','C++':'cpp','C#':'cs',Go:'go',PHP:'php',JSON:'json'}
for(let k in languages)lang.add(new Option(k,k))
let issues=[],saved=[],timer
try{
 const restored=JSON.parse(sessionStorage.getItem('cg.restored.history')||'[]')
 if(Array.isArray(restored))saved=restored.slice(0,20)
 sessionStorage.removeItem('cg.restored.history')
}catch{}
const toast=s=>{notice.textContent=s;notice.hidden=false;clearTimeout(timer);timer=setTimeout(()=>notice.hidden=true,2300)}
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
function scan(src,L){
 if(L==='JavaScript'||L==='TypeScript')return window.scanScript(src,L)
 if(L==='JSON'){
   try{JSON.parse(src);return []}catch(e){return [{n:Number(e.message.match(/line (\d+)/)?.[1]||1)-1,type:'Error',title:'Invalid JSON',msg:e.message,hint:'Check commas and double quotes.'}]}
 }
 let out=[],stack=[],block=false
 const zeros=new Map()
 src.split('\n').forEach((line,n)=>{
 const add=(type,title,msg,replacement)=>out.push({type,title,msg,n,replacement})
 let s=line.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`/g,m=>' '.repeat(m.length)).split('//')[0]
 s=s.replace(/\/\*|\*\/|[^*/]+|[*/]/g,m=>{if(m==='/*')block=true;let r=block?' '.repeat(m.length):m;if(m==='*/')block=false;return r})
 const change=(re,to)=>line.slice(0,s.search(re))+line.slice(s.search(re)).replace(re,to)
 if(L==='PHP')s=s.split('#')[0]
 for(const part of s.split(/[;{}]/)){
   const text=part.trim()
   if(!text)continue
   const fact=text.match(/^(?:(?:const|final|unsigned|signed|long|int|double|float|var|auto|short|decimal|let)\s+)*(\$?[A-Za-z_]\w*)\s*(?::=|=)\s*([+-]?\d+(?:\.\d+)?)[fFLuUdDmM]*$/)
   if(fact){
     if(Number(fact[2])===0)zeros.set(fact[1],n)
     else zeros.delete(fact[1])
     continue
   }
   for(const m of text.matchAll(/(?:\/|%)\s*(\$?[a-zA-Z_]\w*)\b(?!\s*(?:\.|\[|\(|\+\+|--))/g)){
     if(!zeros.has(m[1])||/\b(?:if|while|for)\b|&&|\|\||\?/.test(text))continue
     out.push({n,type:'Warning',title:'Possible zero divisor',msg:m[1]+' was set to zero on line '+(zeros.get(m[1])+1)+'. Division or remainder can fail or produce a nonfinite result.',hint:'Check the denominator before this operation and decide how to handle zero.'})
   }
   zeros.clear()
 }
 if(/[{}]/.test(s))zeros.clear()
 for(let c of s)if('([{'.includes(c))stack.push([c,n]);else if(')]}'.includes(c)&&stack.pop()?.[0]!=='([{'[')]}'.indexOf(c)])add('Error','Unexpected closing bracket','Check the matching opening bracket.')
 const zero=/(?:\/|%)\s*0(?![.\w])/.exec(s)
 if(zero){
   const pos=zero.index+zero[0].length-1
   out.push({type:'Error',n,title:'Division by zero',msg:'The divisor is zero.',hint:'Enter the intended nonzero divisor.',divisor:[line.slice(0,pos),line.slice(pos+1)]})
 }
 if(L!=='Go'&&/\b(?:if|while)\s*\(\s*\w+\s*=(?!=|>)/.test(s))add('Error','Assignment in condition','This assigns a value. If you intended a comparison, use '+'=='+' instead.',change(/(\b(?:if|while)\s*\(\s*\w+\s*)=(?!=|>)/,'$1=='))
 if(/\b(if|while)\s*\([^)]*\)\s*;\s*$/.test(s))add('Warning','Empty control body','Check whether the trailing semicolon is intentional.')
 if(/\breturn\s+return\b/.test(s))add('Error','Repeated return','Remove the duplicate keyword.',change(/return\s+return/,'return'))
 })
 for(let [c,n] of stack)out.push({n,type:'Error',title:'Unclosed '+c,msg:'Add the matching closing bracket.'})
 return out
}
const code=window.mountEditor(editorHost,dirty,()=>analyze(true))
const jump=n=>code.jump(n)
let previous=[]
function editHistory(back){
 if(code.history(back)){repairStatus.textContent='';previous=[];analyze()}
 else toast(back?'Nothing to undo':'Nothing to redo')
}
undoEdit.onclick=()=>editHistory(true)
redoEdit.onclick=()=>editHistory(false)
findText.onclick=()=>code.search()
closeDiff.onclick=()=>diffDialog.close()
function compareDocs(before,after,apply){
 const left=before.split('\n'),right=after.split('\n')
 function fill(target,rows,other){
   target.replaceChildren()
   rows.forEach((text,n)=>{
     const row=document.createElement('span')
     row.textContent=(n+1)+'  '+text
     if(text!==other[n])row.className='changed'
     target.append(row)
   })
 }
 fill(oldDoc,left,right)
 fill(newDoc,right,left)
 confirmDiff.onclick=()=>{diffDialog.close();apply()}
 diffDialog.showModal()
 diffDialog.scrollTop=0
}
let formatter
formatBtn.onclick=async()=>{
 const source=code.value,version=sequence,language=lang.value
 if(!source.trim())return toast('Enter some code first')
 formatBtn.disabled=true
 try{
   formatter??=new Promise((resolve,reject)=>{
     const script=document.createElement('script')
     script.src='format.js'
     script.onload=resolve
     script.onerror=()=>{formatter=null;reject(Error('load'))}
     document.head.append(script)
   })
   await formatter
   const next=await window.formatSource(source,language)
   if(version!==sequence||source!==code.value)return
   if(next===source)return toast('Already formatted')
   compareDocs(source,next,()=>{
     if(version!==sequence||source!==code.value)return toast('Code changed. Format again.')
     previous=[]
     code.replace(next)
     analyze()
     toast('Formatted · Undo to restore')
   })
 }catch(e){toast(e.message==='load'?'Formatter unavailable. Retry.':'Check syntax before formatting.')}
 finally{formatBtn.disabled=false}
}
function applyBatch(selected,source,version,compare=false){
 if(version!==sequence||source!==code.value)return toast('Code changed. Analyze again.')
 const rows=source.split('\n'),groups=new Map()
 for(const item of selected){
   const old=rows[item.n],next=item.replacement
   if(old===undefined||next===undefined||next===old)continue
   let start=0,end=0
   while(start<old.length&&old[start]===next[start])start++
   while(end<Math.min(old.length,next.length)-start&&old[old.length-end-1]===next[next.length-end-1])end++
   const group=groups.get(item.n)||[]
   group.push({start,stop:old.length-end,text:next.slice(start,next.length-end),item})
   groups.set(item.n,group)
 }
 const applied=[]
 for(const [line,group] of groups){
   group.sort((a,b)=>b.start-a.start)
   let boundary=Infinity
   for(const patch of group){
     if(patch.stop>=boundary)continue
     rows[line]=rows[line].slice(0,patch.start)+patch.text+rows[line].slice(patch.stop)
     boundary=patch.start
     applied.push(patch.item)
   }
 }
 if(!applied.length)return
 const candidate=rows.join('\n')
 if(compare==='candidate')return candidate
 if(/Script$/.test(lang.value)&&window.scanScript(candidate,lang.value).some(x=>x.title.endsWith(' syntax'))){
   return toast('The edit would introduce invalid syntax. Review the fixes individually.')
 }
 if(compare)return compareDocs(source,candidate,()=>applyBatch(selected,source,version))
 previous=applied
 document.getElementById('clearOutput').click()
 code.replace(rows.join('\n'))
 analyze()
 jump(applied[0].n)
 toast(applied.length+' change'+(applied.length===1?'':'s')+' applied · Undo to restore')
}
let sequence=0
const endpoint=document.querySelector('meta[name=python-api]').content
engine.textContent='Analyze code uses the local FastAPI server for Python. Other languages use browser rules. Analysis never runs code. JavaScript, TypeScript, Python, C and C++ run in a separate browser worker. C and C++ use the JSCPP educational subset. Python execution supports the Skulpt subset of Python 3.'
const scoreBox=document.createElement('div')
scoreBox.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--panel)'
scoreBox.id='checkSummary'
scoreBox.hidden=true
document.getElementById('studio').querySelector('.intro').after(scoreBox)
function showScore(state){
 scoreBox.replaceChildren()
 scoreBox.hidden=state!=='complete'
 if(scoreBox.hidden)return
 const errors=issues.filter(x=>x.type==='Error').length,warnings=issues.filter(x=>x.type==='Warning').length
 const score=Math.max(0,100-15*errors-5*warnings)
 const formula='Start at 100. Subtract 15 per detected error and 5 per warning, minimum 0. Info is unscored. This score cannot prove correctness.'
 const report={language:lang.value,date:new Date().toISOString(),score,formula,errors,warnings,
 findings:issues.map(x=>({line:x.n<0?null:x.n+1,severity:x.type,title:x.title,explanation:x.msg||'',tip:x.hint||''}))}
 const label=document.createElement('strong'),details=document.createElement('details'),summary=document.createElement('summary')
 label.textContent=(runtimeFinding?'Last run + checks':lang.value+' checks')+(issues.length?' · '+score+'/100':' · No static findings')
 summary.textContent='How scoring works'
 summary.style.cursor='pointer'
 details.style.flex='1 1 180px'
 details.append(summary,formula)
 const ring=document.createElement('span')
 ring.className='checkRing'
 ring.style.setProperty('--value',score+'%')
 ring.setAttribute('aria-hidden','true')
 scoreBox.append(ring,label,details)
 const findings=issues.filter(x=>x.n>=0&&x.type!=='Info').sort((a,b)=>a.n-b.n)
 if(findings.length){
  let index=-1
  const controls=document.createElement('div')
  controls.className='findingControls'
  const output=document.createElement('span')
  output.setAttribute('aria-live','polite')
  output.textContent=findings.length+' to review'
  for(const [delta,title] of [[-1,'Previous finding'],[1,'Next finding']]){
   const btn=document.createElement('button')
   btn.textContent=delta<0?'↑':'↓'
   btn.title=title
   btn.setAttribute('aria-label',title)
   btn.onclick=()=>{
    index=(index<0?(delta<0?findings.length-1:0):(index+delta+findings.length)%findings.length)
    const issue=findings[index]
    output.textContent=(index+1)+' / '+findings.length+' · Line '+(issue.n+1)
    output.title=issue.title
    jump(issue.n)
   }
   controls.append(btn)
  }
  controls.prepend(output)
  scoreBox.append(controls)
 }
 const text=['CodeGuard AI · '+report.language,report.date,label.textContent,formula,errors+' errors · '+warnings+' warnings',
 ...report.findings.map(f=>[(f.line?'Line '+f.line:'Console')+' · '+f.severity+' · '+f.title,f.explanation,f.tip].filter(Boolean).join('\n'))].join('\n\n')
 for(const ext of ['txt','json']){
  const b=document.createElement('button')
  b.textContent='Report · '+ext.toUpperCase()
  b.onclick=()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([ext==='txt'?text:JSON.stringify(report,null,2)],{type:ext==='txt'?'text/plain':'application/json'}))
   a.download='codeguard-'+report.language+'-report.'+ext
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  scoreBox.append(b)
 }
}
// Keep whole-file changes behind the existing diff and stale-edit check.
function previewProgram(before,language,after){
 const apply=()=>{
   if(code.value!==before||lang.value!==language)return toast('Source changed. Analyze again.')
   previous=[]
   code.replace(after)
   document.getElementById('clearOutput').click()
   analyze()
 }
 if(before!==code.value||language!==lang.value)return toast('Source changed. Analyze again.')
 compareDocs(before,after,apply)
}
function adaptDivision(src,l){
 const pair=src.trim().match(/^a\s*=\s*(-?(?:0|[1-9]\d{0,6}))\s*\nb\s*=\s*(-?(?:0|[1-9]\d{0,6}))\s*\nprint\(\s*a\s*\/\s*b\s*\)$/)
 if(!pair)return
 const [,a,b]=pair
 const expr='b == 0 ? "Cannot divide by zero" : a / b'
 const js='const a = '+a+', b = '+b+';\nconsole.log('+expr+');'
 const guard='if (b == 0) printf("Cannot divide by zero");\n    else printf("%f", a / b);'
 const native='#include <stdio.h>\nint main() {\n    double a = '+a+', b = '+b+';\n    '+guard+'\n    return 0;\n}'
 return ({
  JavaScript:js,TypeScript:js,C:native,'C++':native,
  Java:'public class Main {\n    public static void main(String[] args) {\n        double a = '+a+', b = '+b+';\n        if (b == 0) System.out.println("Cannot divide by zero");\n        else System.out.println(a / b);\n    }\n}',
  'C#':'using System;\nclass Program {\n    static void Main() {\n        double a = '+a+', b = '+b+';\n        if (b == 0) Console.WriteLine("Cannot divide by zero");\n        else Console.WriteLine(a / b);\n    }\n}',
  Go:'package main\nimport "fmt"\nfunc main() {\n    a, b := float64('+a+'), float64('+b+')\n    if b == 0 {\n        fmt.Println("Cannot divide by zero")\n    } else {\n        fmt.Println(a / b)\n    }\n}',
  PHP:'<?php\n$a = '+a+';\n$b = '+b+';\nif ($b == 0) echo "Cannot divide by zero";\nelse echo $a / $b;',
  JSON:JSON.stringify({a:Number(a),b:Number(b)},null,2)
 })[l]
}
const repairs=document.createElement('div')
repairs.className='row'
repairs.id='repairActions'
scoreBox.after(repairs)
const fixButton=document.createElement('button')
fixButton.id='fixErrors'
fixButton.textContent='Fix errors'
const runButton=document.getElementById('executeJS')
const actionBar=document.createElement('div')
actionBar.id='codeActions'
const versionTag=document.createElement('span')
versionTag.textContent='Studio 3'
runButton.before(actionBar)
actionBar.append(versionTag,fixButton,runButton)
const repairStatus=document.createElement('div')
repairStatus.id='repairStatus'
repairStatus.setAttribute('role','status')
scoreBox.before(repairStatus)

const buildButton=document.createElement('button')
buildButton.id='checkBuild'
buildButton.textContent='Check build'
buildButton.title='Check syntax and compile without running your program'
fixButton.before(buildButton)
const buildStatus=document.createElement('div')
buildStatus.id='buildStatus'
buildStatus.setAttribute('role','status')
buildStatus.hidden=true
scoreBox.before(buildStatus)
let buildRevision=0,buildSource='',buildLanguage=''
function resetBuild(){
 buildRevision++
 buildStatus.hidden=true
 buildStatus.replaceChildren()
 buildButton.textContent=lang.value==='JSON'?'Validate JSON':'Check build'
}
buildButton.onclick=async()=>{
 const source=code.value,language=lang.value,id=++buildRevision
 if(!source.trim())return toast('Enter code first.')
 buildSource=source;buildLanguage=language
 const current=()=>id===buildRevision&&code.value===source&&lang.value===language
 buildButton.disabled=true
 buildStatus.hidden=false
 buildStatus.textContent=language==='JSON'?'Validating JSON…':'Checking syntax and build in Docker…'
 try{
  if(language==='JSON'){
   try{JSON.parse(source);buildStatus.textContent='Valid JSON.'}
   catch(error){buildStatus.textContent='Invalid JSON. '+error.message}
   return
  }
  const result=await repairLab('check',language,source,'')
  if(!current())return
  if(result.checked!==true)throw Error('Update the Docker image using Verify-Windows.ps1.')
  buildStatus.textContent=result.error?'Build failed · '+result.error:
   'Build check passed · Program was not executed.'
  if(result.output.trim()){
   const details=document.createElement('pre')
   details.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto;'
   details.textContent=result.output
   buildStatus.append(details)
   const match=result.output.match(/\.(?:c|cpp|java|cs|go|ts|js):(\d+)(?::|\s)|\.(?:cs|ts)\((\d+),|line (\d+)/i)
   const line=Number(match?.[1]||match?.[2]||match?.[3])
   if(line>=1&&line<=source.split('\n').length){
    const link=document.createElement('button')
    link.textContent='Go to line '+line
    link.onclick=()=>{if(current())jump(line-1)}
    buildStatus.append(link)
   }
  }
 }catch(error){
  if(current())buildStatus.textContent='Build check unavailable. '+error.message
 }finally{buildButton.disabled=false}
}

async function repairLab(action,language,source,input,diagnostic=''){
 if(location.hostname!=='127.0.0.1')throw Error('Start the local launcher for Docker and Ollama.')
 const name=source.match(/\bpublic\s+(?:final\s+)?class\s+(\w+)/)?.[1]||source.match(/\bclass\s+(\w+)/)?.[1]||'Main'
 const entry=(language==='Java'?name:'main')+'.'+languages[language]
 const response=await fetch('/api/lab',{method:'POST',signal:AbortSignal.timeout(120000),
  headers:{'Content-Type':'application/json','X-CodeGuard':'local'},
  body:JSON.stringify({action,language,entry,files:{[entry]:source},input,question:diagnostic.slice(0,900)})})
 const result=await response.json()
 if(!response.ok||typeof result.output!=='string'||typeof result.error!=='string')
  throw Error(result.detail||'Local verification unavailable.')
 return result
}

function sandboxCheck(source,language,input){
 return new Promise((resolve,reject)=>{
  const worker=new Worker('runner.js',{type:'module'})
  const stop=()=>{clearTimeout(timer);worker.terminate()}
  const timer=setTimeout(()=>{stop();reject(Error('Sandbox timed out.'))},15000)
  worker.onerror=()=>{stop();reject(Error('Sandbox unavailable.'))}
  worker.onmessage=({data})=>{
   stop()
   if(data.state==='Finished'&&data.error==='')resolve('')
   else if(data.state!=='Error'||/InternalError: interrupted/.test(data.error))reject(Error('Sandbox stopped. Retry when the runtime is available.'))
   else resolve(data.error||'Execution incomplete. Check the input.')
  }
  worker.postMessage({source,language,input})
 })
}

async function checkCorrection(source,language,input){
 if(language==='JSON'){
  try{JSON.parse(source);return ''}catch(e){return e.message}
 }
 let findings
 if(language==='Python'){
  const r=await fetch(endpoint,{method:'POST',body:source,signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Python parser unavailable.')
  findings=await r.json()
 }else findings=scan(source,language)
 const errors=findings.filter(i=>i.type==='Error'||['Zero-valued divisor','Possible zero divisor'].includes(i.title))
 if(errors.length)return errors.map(i=>'Line '+(i.n+1)+' '+i.title+' '+i.msg).join('\n')
 if(language==='Python'||language==='JavaScript')return sandboxCheck(source,language,input)
 const result=await repairLab('run',language,source,input)
 return result.error?result.error+'\n'+result.output:''
}

// Only replace exact, unique lines. Never import a generated whole-file rewrite.
function applyRepairLines(source,answer){
 const edits=JSON.parse(answer.trim().replace(/^```json\s*|\s*```$/g,''))
 const lines=source.split('\n'),seen=new Set()
 if(!Array.isArray(edits)||!edits.length||edits.length>8)throw Error('Expected 1–8 edits.')
 const updated=lines.slice()
 for(const {before,after} of edits){
  const n=lines.indexOf(before)
  if(n<0||n!==lines.lastIndexOf(before)||seen.has(n)||!before.trim()||
     typeof after!=='string'||!after.trim()||after===before||after.includes('...')||
     /^\s*(?:\/\/|#|\/\*)/.test(after)||after.includes('\r')||
     (before.length>40&&after.length<before.length/2)||
     after.length>before.length+500||after.split('\n').length>6)
    throw Error('Incomplete or ambiguous edit.')
  seen.add(n)
  updated[n]=after
 }
 return updated.join('\n')
}

fixButton.onclick=async()=>{
 const before=code.value,l=lang.value,field=document.getElementById('stdin'),input=field.value
 if(!before.trim())return toast('Enter code first.')
 const version=sequence+1,caseVersion=window.cgQuality?.revision()
 let changed=false
 const invalidate=()=>{changed=true;show('Input changed. Check again.')}
 field.addEventListener('input',invalidate)
 const current=()=>!changed&&caseVersion===window.cgQuality?.revision()&&sequence===version&&before===code.value&&l===lang.value&&input===field.value
 const show=text=>{repairStatus.textContent=text}
 fixButton.disabled=true
 show('Checking the original…')
 try{
  await analyze()
  if(!current())return
  let count=issues.filter(i=>i.type==='Error').length
  const ready=issues.filter(i=>i.type==='Error'&&i.replacement!==undefined)
  let source=before,diagnostic=issues.map(i=>i.title+' '+i.msg).join('\n')
  let candidate=l==='JSON'?before.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g,v=>v===','?'':v)
   :ready.length?applyBatch(ready,before,version,'candidate'):null
  if(!candidate||candidate===before){
   candidate=null
   if(!count){
    show('Checking for execution errors…')
    diagnostic=await checkCorrection(before,l,input)
    if(!diagnostic)diagnostic=await window.cgQuality?.verify(before,l)||''
    if(!current())return
    if(!diagnostic)return show('No failure found for this input. Code unchanged.')
    count=1
   }
  }
  for(let attempt=1;attempt<=2;attempt++){
   if(!current())return
   if(!candidate){
    show('Repair '+attempt+'/2 · Asking local Ollama…')
    const result=await repairLab('repair',l,source,input,diagnostic)
    if(!current())return
    if(result.error)throw Error(result.error)
    try{candidate=applyRepairLines(source,result.output)}
    catch(e){diagnostic='Return only exact line edits as JSON. '+diagnostic;continue}
   }
   if(candidate===before){candidate=null;continue}
   show('Repair '+attempt+'/2 · '+(l==='JSON'?'Validating JSON…':'Verifying in sandbox…'))
   diagnostic=await checkCorrection(candidate,l,input)
   if(!diagnostic)diagnostic=await window.cgQuality?.verify(candidate,l)||''
   if(!current())return
   if(diagnostic){source=candidate;candidate=null;continue}
   document.getElementById('clearOutput').click()
   code.replace(candidate)
   const after=code.value
   await analyze()
   if(code.value!==after||lang.value!==l||input!==field.value||changed)return
   show((l==='JSON'?'JSON validated':'Passed for supplied input')+' · '+(count===1?'1 issue cleared':count+' issues cleared')+(window.cgQuality?.gate()&&l!=='JSON'?' · Reviewed cases passed':'')+' ')
   const compare=document.createElement('button')
   compare.textContent='Compare changes'
   compare.onclick=()=>{
    compareDocs(before,after,()=>{})
    confirmDiff.hidden=true
    diffDialog.addEventListener('close',()=>{confirmDiff.hidden=false},{once:true})
   }
   repairStatus.append(compare)
   return
  }
  show('Unverified after two attempts. Original kept. '+diagnostic.slice(0,160))
 }catch(e){show('Verification unavailable. '+e.message.slice(0,180))}
 finally{
  field.removeEventListener('input',invalidate)
  if(!current()&&code.value===before)show('Code, input or analysis changed. Check again.')
  fixButton.disabled=false
 }
}
function repairOptions(src,l){
 repairs.replaceChildren()
 const add=(label,fn)=>{
   const b=document.createElement('button')
   b.textContent=label
   b.onclick=()=>fn(b)
   repairs.append(b)
 }
 const adapted=adaptDivision(src,l)
 if(adapted){
   repairs.append('Looks like Python. ')
   add('Switch to Python',()=>{lang.value='Python';dirty();analyze()})
   add(l==='JSON'?'Preview JSON data':'Preview '+l+' conversion',()=>previewProgram(src,l,adapted))
 }
 if(l==='JSON'){
   const fixed=src.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g,v=>v===','?'':v)
   if(fixed!==src)try{
     JSON.parse(fixed)
     add('Fix trailing commas',()=>previewProgram(src,l,fixed))
   }catch{}
   return
 }
 if(!issues.length||issues.some(i=>i.type!=='Info'&&i.replacement===undefined)){
   const diagnostic=issues.map(i=>i.title+' '+i.msg).join('\n').slice(0,900)
   add('Suggest fix · Local AI',async btn=>{
     if(location.hostname!=='127.0.0.1')return toast('Use the local launcher for Ollama.')
     btn.disabled=true;btn.textContent='Checking with Ollama…'
     try{
       const entry=l==='Java'?'Main.java':'main.'+languages[l]
       const r=await fetch('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},
         body:JSON.stringify({action:'debug',language:l,files:{[entry]:src},entry,input:'',diagnostic,question:'Fix the reported errors. Preserve the program and explain your edits.'})})
       const data=await r.json()
       if(!r.ok||data.error)throw Error(data.detail||data.error)
       const blocks=[...data.output.matchAll(/^```[^\n]*\n([\s\S]*?)^```[ \t]*\r?$/gm)]
       if(blocks.length!==1||!blocks[0][1].trim())throw Error('No single complete fix returned. Review in Project Lab.')
       previewProgram(src,l,blocks[0][1].trimEnd())
     }catch(e){toast(e.message)}
     finally{btn.disabled=false;btn.textContent='Suggest fix · Local AI'}
   })
 }
}
function display(state,message){
 if(buildSource!==code.value||buildLanguage!==lang.value)resetBuild()
 repairs.replaceChildren()
 if(state==='complete')repairOptions(code.value,lang.value)
 showScore(state)
 const python=lang.value==='Python'
 window.syncConsole?.(lang.value)
 formatBtn.hidden=!['JavaScript','TypeScript','JSON'].includes(lang.value)
 run.disabled=state==='checking'
 run.lastChild.textContent=run.disabled?'Checking…':python?'Analyze Python':'Analyze code'
 code.draw(lang.value,issues)
 const source=code.value,version=sequence,rows=source.split('\n')
 window.renderReview({items:issues.map(x=>({...x,before:rows[x.n]})),state,engine:runtimeFinding?'Last run':python?'Python API':'Browser',message,jump,previous,preview:items=>applyBatch(items,source,version,true),fix:items=>applyBatch(items,source,version)})
}
let runtimeFinding=null,runtimeSource='',runtimeLanguage=''
window.recordExecution=(source,language,state,error,hint)=>{
 if(source!==code.value||language!==lang.value)return
 runtimeSource=source
 runtimeLanguage=language
 const old=runtimeFinding
 runtimeFinding=null
 if(error&&state!=='Finished'){
   const match=language==='Python'?error.match(/\bline (\d+)/i):language==='JavaScript'?error.match(/main\.js:(\d+)/):error.match(/(?:\.(?:java|go|cs|php)(?:[:(]| on line )|on line )(\d+)/i)
   const n=match&&+match[1]<=source.split('\n').length?+match[1]-1:-1
   runtimeFinding={n,type:'Error',title:'Runtime · '+(error.match(/^\w+Error\b/)?.[0]||state),
     msg:error.split('\n')[0].slice(0,500),hint:hint||'Inspect the console output and retest the failing input.'}
 }
 if(runtimeFinding||old)analyze()
}
function mergeRuntime(){
 if(!runtimeFinding)return
 const item=runtimeFinding
 const same=issues.find(x=>(x.n===item.n||(item.n<0&&x.title==='Unknown print function'))&&(
   (x.title==='Python syntax'&&item.title.includes('SyntaxError'))||
   (/ZeroDivisionError/.test(item.title)&&x.title==='Zero divisor')||
   (x.title==='Unknown print function'&&item.msg.includes('print')&&item.title.includes('ReferenceError'))))
 if(same)same.type='Error'
 else issues.unshift(item)
}
async function analyze(manual=false){
 const id=++sequence,src=code.value,l=lang.value
 if(src!==runtimeSource||l!==runtimeLanguage)runtimeFinding=null
 if(!src.trim()){dirty();return}
 issues=[]
 if(l==='Python'){
   display('checking','Waiting for the local Python server.')
   try{
     const r=await fetch(endpoint,{method:'POST',cache:'no-store',body:src,signal:AbortSignal.timeout(15000)})
     if(!r.ok)throw Error(r.status===413?'Use a Python file up to 100 KB.':'The Python server could not parse this input.')
     const data=await r.json()
     if(id!==sequence)return
     if(!Array.isArray(data))throw Error()
     issues=data
   }catch(error){
     if(id!==sequence)return
     if(runtimeFinding){issues=[runtimeFinding];display('complete');toast('Python checks unavailable. Showing the last runtime error.');return}
     display('failed',error.message?.startsWith('Use a')?error.message:'Check that start.cmd is running and retry with a file under 100 KB.')
     return
   }
 }else issues=scan(src,l)
 mergeRuntime()
 for(const issue of issues){
   if(!['Zero-valued divisor','Possible zero divisor'].includes(issue.title))continue
   const line=src.split('\n')[issue.n]
   const name=issue.msg.split(' ')[0]
   const matches=[...line.matchAll(/(?:\/|%)\s*(\$?[A-Za-z_]\w*)/g)].filter(m=>m[1]===name)
   if(matches.length===1){
     const end=matches[0].index+matches[0][0].length
     issue.divisor=[line.slice(0,end-name.length),line.slice(end)]
   }
 }
 display('complete')
 if(manual && src!==example && !pythonSamples.includes(src)){
   activity=[{time:Date.now(),language:l,count:issues.length},...activity].slice(0,500)
   try{saveSetting('cgActivity',JSON.stringify(activity))}catch{toast('Activity could not be saved')}
   if(!overviewPage.hidden)window.renderOverview({runs:activity,projects:snapshots.length})
 }
 if(saved[0]?.src!==code.value||saved[0]?.l!==lang.value)saved.unshift({src:code.value,l:lang.value,time:new Date().toLocaleTimeString()});saved.length=Math.min(saved.length,20)
}
function dirty(){
 resetBuild()
 repairStatus.textContent=""
 runtimeFinding=null
 previous=[]
 sequence++
 issues=[]
 display('ready','Press Ctrl + Enter or use the analyze button.')
}
lang.onchange=dirty;run.onclick=()=>analyze(true)
workspace.onclick=()=>code.focus();theme.onclick=()=>document.body.classList.toggle('light')
clearBtn.onclick=()=>{code.replace('');dirty();code.focus()}
copy.onclick=async()=>{try{await navigator.clipboard.writeText(code.value);toast('Copied')}catch{code.select();toast('Press Ctrl+C to copy')}}
download.onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([code.value]));a.download='code.'+languages[lang.value];a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
upload.onclick=()=>file.click();file.onchange=async()=>{let f=file.files[0];if(!f)return;file.value='';let l=Object.keys(languages).find(k=>languages[k]===f.name.split('.').pop().toLowerCase());if(!l||f.size>100000)return toast('Choose a supported source file under 100 KB');previous=[];lang.value=l;code.value=await f.text();analyze()}
code.value=`// Calculate the final cart price
function calculateTotal(items, isMember) {
    let total = 0;

    for (const item of items) {
        total += item.price * item.quantity;
    }

    if (isMember = true) {
        total *= 0.9;
    }

    if (total == 0) {
        return "Empty cart";
    }

    console.log("Cart total:", total);
    return total;
}`
analyze()
const example=code.value
let snapshots=readList('cgSnapshots')
const pythonSamples=['0','b'].map(d=>'def calculate(a, b):\n    return a / '+d+'\n\nprint(calculate(10, 2))')
let activity=readList('cgActivity')
const views={dashboard:overviewPage,workspace:studio,projects:library,history:timeline,settings:prefs,home:landing}
document.getElementById('visualBtn').remove()
function route(){
 const inlineVisual=location.hash==='#visualizer'
 if(inlineVisual)history.replaceState(null,'','#workspace')
 const key=Object.hasOwn(views,location.hash.slice(1))?location.hash.slice(1):'home'
 document.body.dataset.page=key
 if(key==='home')recentProjects()
 for(const [k,v] of Object.entries(views))v.hidden=k!==key
 document.querySelectorAll('nav button').forEach(b=>{
  const selected=b.dataset.page===key
  b.classList.toggle('active',selected)
  if(selected)b.setAttribute('aria-current','page')
  else b.removeAttribute('aria-current')
 })
 if(key==='dashboard')window.renderOverview({runs:activity,projects:snapshots.length})
 if(key==='projects')renderFiles(cards,snapshots,true)
 if(key==='history')renderFiles(logbook,saved,false)
 window.scrollTo(0,0)
 if(inlineVisual)setTimeout(()=>window.openAlgorithms?.(),0)
}
document.querySelectorAll('nav button').forEach((b,i)=>{b.title=b.textContent;b.dataset.page=Object.keys(views)[i];b.onclick=()=>location.hash=b.dataset.page})
onhashchange=route
function openFile(x){
 previous=[];code.value=x.src;lang.value=x.l;analyze();location.hash='workspace'
}
function renderFiles(container,files,persistent){
 const bar=document.getElementById(persistent?'projectTools':'historyTools')
 bar.hidden=!files.length
 if(!bar.children.length){
  bar.className='libraryTools'
  bar.innerHTML='<input type="search" aria-label="Search names and code" placeholder="Search names or code…"><select aria-label="Filter language"><option value="">All languages</option></select><select aria-label="Sort results"><option>Newest first</option><option>Oldest first</option><option>Name A–Z</option></select><span role="status"></span>'
  for(const name of Object.keys(languages))bar.children[1].add(new Option(name,name))
  bar.oninput=()=>renderFiles(container,persistent?snapshots:saved,persistent)
 }
 const [search,filter,sort,counter]=bar.children
 const q=search.value.trim().toLowerCase()
 const matches=files.filter(x=>(!filter.value||x.l===filter.value)&&(!q||(x.name||'').toLowerCase().includes(q)||x.src.toLowerCase().includes(q)))
 if(sort.selectedIndex===1)matches.reverse()
 if(sort.selectedIndex===2)matches.sort((a,b)=>String(a.name||a.src).localeCompare(String(b.name||b.src)))
 counter.textContent=matches.length+' of '+files.length
 container.replaceChildren()
 if(!files.length && !persistent){container.innerHTML='<p>Run a check to start your session history.</p>';return}
 if(!files.length)container.innerHTML='<article><h3>No saved projects yet</h3><p>Open the workspace and choose Save to keep a copy of your code here.</p><button onclick="location.hash=\x27workspace\x27">Go to workspace →</button></article>'
 if(files.length&&!matches.length){
  const reset=document.createElement('button')
  reset.textContent='No matches · Clear filters'
  reset.onclick=()=>{search.value=filter.value='';bar.oninput();search.focus()}
  container.append(reset)
 }
 matches.forEach(x=>{
 let a=document.createElement('article')
 a.innerHTML='<div><em></em><h3></h3><p></p></div><div class=row><button>'+(persistent?'Open':'Restore')+' →</button></div>'
 a.querySelector('em').textContent=x.l
 a.querySelector('h3').textContent=x.name||x.src.trim().slice(0,50)
 a.querySelector('p').textContent=x.time+' · '+x.src.split('\n').length+' lines'
 a.querySelector('button').onclick=()=>openFile(x)
 if(persistent){let del=document.createElement('button');del.textContent='Delete';del.style.color='var(--red)';del.onclick=()=>{if(confirm('Delete this saved snapshot?')){const next=snapshots.filter(item=>item!==x);try{saveSetting('cgSnapshots',JSON.stringify(next));snapshots=next;route()}catch{toast('Could not delete this snapshot')}}};a.lastChild.append(del)}
 container.append(a)
 })
}
newFile.onclick=()=>openFile({src:'',l:lang.value})
save.onclick=()=>{if(!code.value.trim())return toast('Enter some code first');projectName.value='';saveDialog.showModal()}
saveForm.onsubmit=e=>{e.preventDefault();if(!projectName.value.trim())return;let next=[{src:code.value,name:projectName.value.trim(),l:lang.value,time:new Date().toLocaleString()},...snapshots];try{saveSetting('cgSnapshots',JSON.stringify(next));snapshots=next;saveDialog.close();location.hash='projects'}catch{saveDialog.close();toast('Browser storage full. Download a copy instead.')}}
theme.onclick=mode.onclick=()=>{preference('cgLight',document.body.classList.toggle('light'))}
document.body.classList.toggle('light',readSetting('cgLight')==='true')
size.onchange=()=>{preference('cgSize',size.value);document.body.style.setProperty('--size',size.value+'px')}
if(readSetting('cgSize')){size.value=readSetting('cgSize');size.onchange()}
function recentProjects(){
 recentList.replaceChildren()
 if(!snapshots.length)recentList.innerHTML='<p>Save a snapshot in the workspace to reopen it here.</p>'
 for(const file of snapshots.slice(0,3)){
   const button=document.createElement('button')
   button.textContent=file.name+' · '+file.l+' ↗'
   button.onclick=()=>openFile(file)
   recentList.append(button)
 }
}
go.onclick=()=>location.hash='workspace'
allProjects.onclick=()=>location.hash='projects'
const homeExamples=[
 {language:'Python',file:'calculate.py',line:2,original:'def calculate(a, b):\n    return a / 0\n\nprint(calculate(10, 2))',change:['/ 0','/ b'],title:'Division by zero',why:'The divisor is always zero.',fix:'Use the second argument',tip:'This prints 5.0. Guard against b being zero.'},
 {language:'JavaScript',file:'access.js',line:2,original:'let member = false;\nif (member = true) {\n  console.log("Welcome");\n}',change:['member = true','member === true'],title:'Assignment in condition',why:'The assignment makes every visitor a member.',fix:'Compare without assigning',tip:'The message now appears only for members.'},
 {language:'C++',file:'main.cpp',line:2,original:'int main() {\n  return return 0;\n}',change:['return return','return'],title:'Repeated return',why:'Two return keywords cause a syntax error.',fix:'Keep one return',tip:'The program can now exit with status 0.'}
]
let currentExample=0,exampleFixed=false
const exampleButtons=sampleBox.querySelectorAll('.demoChoices button')
function exampleSource(){
 const item=homeExamples[currentExample]
 return exampleFixed?item.original.replace(...item.change):item.original
}
function drawExample(){
 const item=homeExamples[currentExample]
 exampleButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===currentExample)))
 sampleBox.classList.toggle('fixed',exampleFixed)
 document.getElementById('exampleFile').textContent=item.file
 document.getElementById('demoState').textContent=exampleFixed?'After':'Before'
 const lines=document.getElementById('exampleLines')
 lines.replaceChildren()
 exampleSource().split('\n').forEach((text,i)=>{
  const row=document.createElement('div'),num=document.createElement('span')
  num.textContent=String(i+1)
  row.append(num)
  if(i+1===item.line)row.className='flag'
  for(const part of text.split(/(\b(?:def|return|if|let|int|false|true)\b|\b\w+(?=\())/)){
   if(!part)continue
   if(/^\w+$/.test(part)&&!row.className){
    const token=document.createElement(/^(def|let|int)$/.test(part)?'em':'mark')
    token.textContent=part
    row.append(token)
   }else row.append(part)
  }
  lines.append(row)
 })
 demoTitle.textContent=exampleFixed?item.fix:item.title
 demoText.textContent=exampleFixed?item.tip:'Line '+item.line+' · '+item.why
 previewFix.textContent=exampleFixed?'Show original':'Show fix →'
}
exampleButtons.forEach((button,i)=>button.onclick=()=>{currentExample=i;exampleFixed=false;drawExample()})
previewFix.onclick=()=>{exampleFixed=!exampleFixed;drawExample()}
drawExample()
tryDemo.onclick=()=>{
 if(code.value&&code.value!==example&&!confirm('Replace the current editor contents with the example?'))return
 openFile({src:exampleSource(),l:homeExamples[currentExample].language})
}
for(const key of ['home','dashboard','workspace','projects','history','settings']){
 const button=document.createElement('button')
 button.textContent=key[0].toUpperCase()+key.slice(1)
 button.onclick=()=>{palette.close();location.hash=key}
 palette.append(button)
}
const shortcuts=[
 ['Project Lab','l',()=>document.getElementById('labOpen').click()],
 ['Reindent file','i',()=>code.reindent()],
 ['Format code','f',()=>formatBtn.hidden?code.reindent():formatBtn.click()],
 ['Find in code','g',()=>code.search()]
]
for(const [label,key,fn] of shortcuts){
 const b=document.createElement('button')
 b.textContent=label+' · Alt+Shift+'+key.toUpperCase()
 b.onclick=()=>{palette.close();location.hash='workspace';setTimeout(fn,60)}
 palette.append(b)
}
document.addEventListener('keydown',e=>{
 if(e.altKey&&e.shiftKey&&!e.repeat&&!studio.hidden&&!document.querySelector('dialog[open]')){
  const action=shortcuts.find(([,k])=>e.code==='Key'+k.toUpperCase())
  if(action){e.preventDefault();action[2]()}
 }
})
const commandSearch=document.getElementById('commandQuery')
const commands=()=>Array.from(palette.querySelectorAll(':scope > button'))
commandSearch.oninput=()=>{
 const q=commandSearch.value.trim().toLowerCase()
 for(const b of commands())b.hidden=!b.textContent.toLowerCase().includes(q)
 document.getElementById('commandHint').textContent=commands().some(b=>!b.hidden)?'↑ ↓ to move · Enter to open · Esc to close':'No matches. Try a screen name.'
}
palette.addEventListener('keydown',e=>{
 const items=commands().filter(b=>!b.hidden)
 if(!items.length)return
 if(e.key==='Enter'&&e.target===commandSearch){e.preventDefault();items[0].click()}
 if(!['ArrowDown','ArrowUp'].includes(e.key))return
 e.preventDefault()
 const current=items.indexOf(document.activeElement)
 const index=current<0?(e.key==='ArrowUp'?items.length-1:0):(current+(e.key==='ArrowDown'?1:-1)+items.length)%items.length
 items[index].focus()
})
function showCommands(){
 commandSearch.value=''
 commandSearch.oninput()
 palette.showModal()
 commandSearch.focus()
}
quick.onclick=showCommands
document.getElementById('openCommands').onclick=showCommands
const focusMode=document.getElementById('focusEditor')
const focusLayout=matchMedia('(min-width:951px)')
function placeFocus(){
 const parent=studio.querySelector(focusLayout.matches?'.intro .actions':'.workspaceMode')
 parent.prepend(focusMode)
}
focusLayout.addEventListener('change',placeFocus)
placeFocus()
function focusEditorOnly(active){
 studio.classList.toggle('editorOnly',active)
 focusMode.textContent=active?'Show results':'Focus editor'
 focusMode.setAttribute('aria-pressed',String(active))
 window.dispatchEvent(new Event('resize'))
}
focusMode.onclick=()=>focusEditorOnly(!studio.classList.contains('editorOnly'))
document.getElementById('jumpResults').onclick=()=>{
 focusEditorOnly(false)
 const results=document.getElementById('review')
 results.focus({preventScroll:true})
 results.scrollIntoView({block:'start'})
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!studio.hidden&&studio.classList.contains('editorOnly')&&!document.querySelector('dialog[open]'))focusEditorOnly(false)
})
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
   e.preventDefault()
   if(palette.open)palette.close()
   else if(!document.querySelector('dialog[open]'))showCommands()
 }
})
function compactSidebar(value){
 document.body.classList.toggle('compact',value)
 fold.title=value?'Expand sidebar':'Collapse sidebar'
 fold.setAttribute('aria-expanded',String(!value))
}
compactSidebar(readSetting('cgCompact')==='true')
fold.onclick=()=>{const v=!document.body.classList.contains('compact');compactSidebar(v);preference('cgCompact',v)}
let width=57
function resizeEditor(n){
 width=Math.max(46,Math.min(68,Math.round(n)))
 splitter.parentElement.style.setProperty('--editor-width',width+'%')
 splitter.setAttribute('aria-valuenow',String(width))
}
resizeEditor(Number(readSetting('cgWidth'))||57)
splitter.onpointerdown=e=>{if(e.button===0)splitter.setPointerCapture(e.pointerId)}
splitter.onpointermove=e=>{
 if(!splitter.hasPointerCapture(e.pointerId))return
 const box=splitter.parentElement.getBoundingClientRect()
 resizeEditor(100*(e.clientX-box.left-11)/box.width)
}
splitter.onlostpointercapture=()=>preference('cgWidth',width)
splitter.ondblclick=()=>{resizeEditor(57);preference('cgWidth',width)}
splitter.onkeydown=e=>{
 const next={ArrowLeft:width-2,ArrowRight:width+2,Home:46,End:68,Enter:57}
 if(!Object.hasOwn(next,e.key))return
 e.preventDefault()
 resizeEditor(next[e.key])
 preference('cgWidth',width)
}
route()

// Keep the account SDK off the guest workspace's initial network path.
;(()=>{
 let loading
 function loadCloud(){
  if(!loading)loading=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='/cloud.js'
   script.onload=resolve
   script.onerror=()=>{loading=null;reject(Error('Backup tools unavailable. Reopen Settings to retry.'))}
   document.head.append(script)
  })
  return loading
 }
 window.cgToken=async()=>{await loadCloud();return window.cgAccountToken()}
 function warmSettings(){
  if(location.hash==='#settings')loadCloud().catch(e=>document.getElementById('cloudStatus').textContent=e.message)
 }
 window.addEventListener('hashchange',warmSettings)
 warmSettings()
})()

// A fresh local launch can exercise the same editor, Run and Results used by a person.
if(location.hostname==='127.0.0.1' && location.search==='?verify=workspace'){
 window.addEventListener('load',async()=>{
  history.replaceState(null,'','#workspace')
  const status=document.createElement('div')
  status.id='workspaceCheck'
  document.title='CodeGuard · Local check '+location.port
  status.setAttribute('role','status')
  status.style.cssText='background:var(--panel);border:1px solid currentColor;border-radius:10px;margin:12px 0;padding:12px;font-weight:600'
  scoreBox.before(status)
  const sample='a = 10\nb = 0\nprint(a / b)'
  const waitFor=async(test,message)=>{
    for(let i=0;i<180;i++){
      if(code.value!==sample||lang.value!=='Python')throw Error('Check cancelled because the editor changed.')
      if(test())return
      await new Promise(resolve=>setTimeout(resolve,60))
    }
    throw Error(message)
  }
  const lineThree=()=>Array.from(document.querySelectorAll('#list article.Error')).some(a=>
    a.textContent.includes('Zero divisor')&&a.textContent.includes('Line 3')&&a.textContent.includes('How to avoid it'))
  try{
    status.textContent='Checking Python analysis and console…'
    if(code.value!==example)throw Error('Existing editor contents preserved. Open the check in a new tab.')
    if(!document.querySelector('[data-view="algorithms"]'))throw Error('Missing console update. Rebuild the workspace.')
    lang.value='Python'
    code.value=sample
    dirty()
    await analyze()
    await waitFor(lineThree,'Analyze did not display the expected error on line 3.')
    status.textContent='Analysis passed. Checking Run Python…'
    document.getElementById('executeJS').click()
    await waitFor(()=>document.getElementById('runtimeError').textContent.includes('ZeroDivisionError')&&
      document.querySelector('#review .badge')?.textContent.includes('Last run')&&lineThree(),
      'Run Python did not report the same error in both Console and Results.')
    status.style.color='var(--mint)'
    status.textContent='Studio 3 · Workspace check passed · Port '+location.port+' · Analyze and Run both detected division by zero on line 3.'
    status.dataset.result='passed'
  }catch(error){
    status.style.color='var(--red)'
    status.textContent='Workspace check incomplete · '+error.message
    status.dataset.result='failed'
  }
  const close=document.createElement('button')
  close.textContent='Dismiss'
  close.style.marginTop='8px'
  close.onclick=()=>status.remove()
  status.append(close)
  status.style.scrollMarginTop='95px'
  status.scrollIntoView({block:'start'})
 },{once:true})
}
