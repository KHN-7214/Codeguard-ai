/* Local test runner and recorded debugger. No program runs on the web server. */
(()=>{
 const el=id=>document.getElementById(id)
 const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
 const btn=(id,label,fn)=>{const b=node('button',label);b.id=id;b.type='button';b.onclick=fn;return b}
 const suffix={Python:'py',JavaScript:'js',TypeScript:'ts',C:'c','C++':'cpp',Java:'java','C#':'cs',Go:'go',PHP:'php'}
 const normalize=s=>String(s).replace(/\r\n/g,'\n').replace(/\n$/,'')
 function parseCases(text){
  const cases=typeof text==='string'?JSON.parse(text):text
  if(!Array.isArray(cases)||cases.length<1||cases.length>6||cases.some(c=>!c||typeof c.input!=='string'||typeof c.expected!=='string'||c.input.length>4096||c.expected.length>4096))
   throw Error('Use 1–6 cases with string input and expected output (up to 4096 characters each).')
  return cases.map(({input,expected})=>({input,expected}))
 }
 function workspaceJob(){
  const source=code.value,language=lang.value
  if(!suffix[language])throw Error('JSON uses validation. Test cases require an executable language.')
  if(!source.trim())throw Error('Enter code first.')
  const name=language==='Java'?(source.match(/\bpublic\s+(?:final\s+)?class\s+([A-Za-z_]\w*)/)?.[1]||source.match(/\bclass\s+([A-Za-z_]\w*)/)?.[1]||'Main'):'main'
  const entry=name+'.'+suffix[language]
  return {language,entry,files:{[entry]:source},input:el('stdin').value,workspace:true}
 }
 async function request(job,action,extra={}){
  if(location.hostname!=='127.0.0.1')throw Error('Open the local launcher for Docker and Ollama.')
  const response=await fetch('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},signal:AbortSignal.timeout(action==='run'||action==='trace'||action==='check'?60000:250000),
   body:JSON.stringify({...job,...extra,action})})
  const data=await response.json()
  if(!response.ok)throw Error(data.detail||'Local service unavailable.')
  return data
 }
 function browserRun(job,input){
  return new Promise((resolve,reject)=>{
   const worker=new Worker('runner.js',{type:'module'}),started=performance.now()
   const stop=()=>{clearTimeout(timer);worker.terminate()}
   const timer=setTimeout(()=>{stop();reject(Error('Browser runtime timed out.'))},15000)
   worker.onerror=()=>{stop();reject(Error('Browser runtime unavailable.'))}
   worker.onmessage=({data})=>{
    stop()
    if(!['Finished','Error'].includes(data.state)||/InternalError: interrupted/.test(data.error||'')){
     reject(Error(data.error||'Execution incomplete.'));return
    }
    resolve({output:data.output||'',error:data.state==='Finished'?data.error||'':data.error||'Execution failed',elapsedMs:performance.now()-started,engine:'Browser sandbox (startup included)'})
   }
   worker.postMessage({source:job.files[job.entry],language:job.language,input})
  })
 }
 async function runCase(job,input){
  if(job.workspace&&['Python','JavaScript','TypeScript'].includes(job.language))return browserRun(job,input)
  const started=performance.now(),data=await request(job,'run',{input})
  if(typeof data.output!=='string'||typeof data.error!=='string')throw Error('Invalid execution response.')
  return {...data,elapsedMs:performance.now()-started,engine:'Docker sandbox (startup/build included)'}
 }
 async function runCases(job,cases,{onCase=()=>{},current=()=>true}={}){
  const results=[]
  for(const [i,c] of parseCases(cases).entries()){
   if(!current())throw Error('Source or cases changed. Run again.')
   const r=await runCase(job,c.input)
   if(!current())throw Error('Source or cases changed. Run again.')
   const incomplete=r.output.includes('[Output truncated]')||r.output.includes('[output truncated]')
   const pass=!r.error&&!incomplete&&normalize(r.output)===normalize(c.expected)
   const result={number:i+1,...c,actual:r.output,error:r.error,pass,incomplete,engine:r.engine,elapsedMs:r.elapsedMs,programMs:r.programMs,peakKiB:r.peakKiB}
   results.push(result);onCase(result,results)
  }
  return results
 }
 function report(results){
  return results.map(r=>[ (r.pass?'PASS':'FAIL')+' · Case '+r.number+' · '+r.engine,
   'Input: '+JSON.stringify(r.input),'Expected: '+JSON.stringify(r.expected),'Actual: '+JSON.stringify(r.actual),
   r.error?'Error: '+r.error:'',r.incomplete?'Output incomplete.':'',
   'Elapsed: '+Math.round(r.elapsedMs)+' ms'+(r.programMs==null?'':' · Program: '+r.programMs+' ms')+(r.peakKiB==null?'':' · Peak child RSS (includes build): '+Math.round(r.peakKiB)+' KiB')
  ].filter(Boolean).join('\n')).join('\n\n')
 }
 const box=node('details');box.id='qualityPanel';box.className='insight'
 box.append(node('summary','Test cases & recorded debugger'))
 const explanation=node('p','Compare real outputs with expected results. Supply the expected answer independently. Only one final newline is ignored; spaces and other lines must match. C, C++, Java, C#, Go and PHP tests use Docker; Python, JavaScript and TypeScript use the workspace browser runtime.')
 const cases=node('textarea');cases.id='customCases';cases.rows=7;cases.spellcheck=false;cases.setAttribute('aria-label','Test cases JSON');cases.placeholder='[{"input":"2 3","expected":"5"}]'
 const problem=node('textarea');problem.id='caseProblem';problem.rows=2;problem.placeholder='Describe the task and input/output format for AI-generated cases';problem.setAttribute('aria-label','Problem specification')
 const gate=node('input');gate.type='checkbox';gate.id='gateRepair'
 const gateLabel=node('label');gateLabel.append(gate,' Require these reviewed test cases before applying automatic repairs')
 const status=node('p');status.id='qualityStatus';status.setAttribute('role','status')
 const result=node('pre');result.id='qualityResult';result.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:360px;overflow:auto'
 const row=node('div');row.className='row'
 let busy=false,revision=0
 const key=()=>JSON.stringify([code.value,lang.value,cases.value,gate.checked,revision])
 function invalidate(){revision++;gate.checked=false;status.textContent='Cases changed. Review before enabling repair verification.'}
 cases.addEventListener('input',invalidate)
 gate.addEventListener('change',()=>{revision++;try{if(gate.checked)parseCases(cases.value)}catch(e){gate.checked=false;status.textContent=e.message}})
 const add=btn('addCase','Add current input',()=>{
  try{
   const list=cases.value.trim()?parseCases(cases.value):[]
   if(list.length===6)throw Error('Maximum six test cases.')
   const expected=prompt('Expected output for this input. Enter the known correct answer.')
   if(expected===null)return
   cases.value=JSON.stringify([...list,{input:el('stdin').value,expected}],null,2);invalidate()
  }catch(e){status.textContent=e.message}
 })
 const run=btn('runCustomCases','Run test cases',async()=>{
  if(busy)return
  busy=true;run.disabled=generate.disabled=true
  try{
   const job=workspaceJob(),list=parseCases(cases.value),snapshot=key()
   result.textContent='';status.textContent='Running '+list.length+' cases…'
   const results=await runCases(job,list,{current:()=>key()===snapshot,onCase:(r,all)=>{result.textContent=report(all);status.textContent='Completed '+all.length+'/'+list.length}})
   status.textContent=results.filter(r=>r.pass).length+'/'+results.length+' passed. Only these inputs were tested.'
  }catch(e){status.textContent=e.message}
  finally{busy=false;run.disabled=generate.disabled=false}
 })
 const generate=btn('generateCases','Suggest cases with AI',async()=>{
  if(busy)return
  if(!problem.value.trim()){status.textContent='Describe the intended behavior first.';return}
  if(cases.value.trim()&&!confirm('Replace existing test cases with reviewable AI suggestions?'))return
  busy=true;run.disabled=generate.disabled=true
  const snapshot=key(),spec=problem.value
  try{
   status.textContent='Generating cases locally…'
   const data=await request(workspaceJob(),'cases',{question:spec})
   if(data.error)throw Error(data.error)
   if(key()!==snapshot||problem.value!==spec)throw Error('Source, cases or specification changed.')
   cases.value=JSON.stringify(parseCases(data.cases),null,2);invalidate()
   status.textContent='AI suggestions only. Confirm every expected answer before running or enabling repair verification.'
  }catch(e){status.textContent=e.message}
  finally{busy=false;run.disabled=generate.disabled=false}
 })
 row.append(add,run,generate)
 box.append(explanation,cases,problem,row,gateLabel,status,result)
 // Trace records actual entry-file events in the existing Docker sandbox; replay is not live pause.
 const traceBox=node('details');traceBox.id='workspaceTrace'
 traceBox.append(node('summary','Recorded debugger · Python / JavaScript'),node('p','Runs with the current input in Docker (CPython / Node). JavaScript uses Node input APIs, not browser readline(). Replays up to 200 source events with sampled variables and memory. Breakpoints stop replay; execution has already finished.'))
 const traceStatus=node('p');traceStatus.id='workspaceTraceStatus';traceStatus.setAttribute('role','status')
 const lineInput=node('input');lineInput.id='workspaceBreakpoints';lineInput.placeholder='Breakpoints, e.g. 3, 8';lineInput.setAttribute('aria-label','Replay breakpoint lines')
 const watch=node('input');watch.id='workspaceWatch';watch.placeholder='Filter variables by name';watch.setAttribute('aria-label','Watch variable filter')
 const frame=node('pre');frame.id='workspaceFrame';frame.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:320px;overflow:auto'
 const controls=node('div');controls.className='row'
 let frames=[],at=0,source='',traceLang='',timer
 function pause(){clearInterval(timer);timer=null;play.textContent='Play'}
 function show(){
  if(!frames.length)return
  const f=frames[at],old=frames[at-1]?.values||{}
  const vars=Object.entries(f.values||{}).filter(([n])=>n.toLowerCase().includes(watch.value.toLowerCase()))
  frame.textContent='Before line '+f.line+' · '+(f.function||'main')+' · Event '+(at+1)+'/'+frames.length+'\n'+(source.split('\n')[f.line-1]||'')+'\n\nStack: '+(f.stack||[]).join(' → ')+'\n'+(f.memory||'')+'\n\n'+vars.map(([n,v])=>n+' = '+v+(at&&old[n]!==v?' (changed)':'')).join('\n')
  seek.value=at;prev.disabled=!at;next.disabled=at===frames.length-1
  jumpLine.disabled=source!==code.value||traceLang!==lang.value
  play.disabled=frames.length<2
 }
 function move(i){pause();at=Math.max(0,Math.min(frames.length-1,i));show()}
 const prev=btn('traceWorkspacePrev','Previous',()=>move(at-1)),next=btn('traceWorkspaceNext','Next',()=>move(at+1))
 const breaks=()=>new Set(lineInput.value.split(/[, ]+/).map(Number).filter(n=>n>0))
 const skip=btn('traceWorkspaceBreak','Next breakpoint',()=>{const i=frames.findIndex((f,n)=>n>at&&breaks().has(f.line));move(i<0?frames.length-1:i)})
 const jumpLine=btn('traceWorkspaceJump','Go to line',()=>{if(frames.length&&source===code.value&&traceLang===lang.value)code.jump(frames[at].line-1)})
 const play=btn('traceWorkspacePlay','Play',()=>{
  if(timer)return pause()
  if(frames.length<2)return
  if(at===frames.length-1)at=0
  show();play.textContent='Pause'
  timer=setInterval(()=>{at++;show();if(at>=frames.length-1||breaks().has(frames[at].line))pause()},650)
 })
 const seek=node('input');seek.type='range';seek.min=0;seek.value=0;seek.setAttribute('aria-label','Recorded event');seek.oninput=()=>move(+seek.value)
 watch.oninput=show
 controls.append(prev,next,play,skip,jumpLine,seek);controls.hidden=true
 const trace=btn('workspaceTraceRun','Record execution',async()=>{
  pause();controls.hidden=true;frames=[];frame.textContent=''
  try{
   const job=workspaceJob()
   if(!['Python','JavaScript'].includes(job.language))throw Error('Recorded source debugging supports Python and JavaScript. Use Check build and Run for other languages.')
   source=job.files[job.entry];traceLang=job.language
   trace.disabled=true;traceStatus.textContent='Recording in Docker…'
   const data=await request(job,'trace')
   if(source!==code.value||traceLang!==lang.value)throw Error('Code changed while recording. Record again.')
   frames=Array.isArray(data.frames)?data.frames.filter(f=>Number.isInteger(f.line)&&f.line>0&&f.line<=source.split('\n').length):[]
   traceStatus.textContent=(data.error?'Stopped: '+data.error:'Recorded '+frames.length+' events')+' · Output: '+(data.output||'(empty)')
   if(frames.length){at=0;seek.max=frames.length-1;controls.hidden=false;show()}
  }catch(e){traceStatus.textContent=e.message}
  finally{trace.disabled=false}
 })
 traceBox.append(trace,lineInput,watch,traceStatus,controls,frame);box.append(traceBox)
 traceBox.addEventListener('toggle',()=>{if(!traceBox.open)pause()})
 box.addEventListener('toggle',()=>{if(!box.open)pause()})
 window.addEventListener('hashchange',pause)
 // Insert near Results, preserving all existing editor and output controls.
 el('repairStatus').after(box)
 window.cgQuality={parseCases,runCases,request,report,revision:()=>revision,workspaceJob,
  gate:()=>gate.checked,
  async verify(source,language){
   if(!gate.checked||language==='JSON')return ''
   const job=workspaceJob();job.language=language;job.files={[job.entry]:source}
   const snapshot=key(),results=await runCases(job,parseCases(cases.value),{current:()=>key()===snapshot})
   result.textContent=report(results)
   const failure=results.find(r=>!r.pass)
   return failure?'Test case '+failure.number+' failed. Input '+JSON.stringify(failure.input)+' expected '+JSON.stringify(failure.expected)+' actual '+JSON.stringify(failure.actual)+' '+failure.error:''
  }
 }
})()
