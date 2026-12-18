/* Explicitly local sample library and opt-in per-tab editor recovery. */
;(()=>{
 const key='cg.workspace.recovery.v1',encoder=new TextEncoder()
 const input=document.getElementById('stdin')
 const button=document.getElementById('executeJS')
 const root=document.querySelector('.workspaceMode')
 const catalog={
  'Python':['n = int(input())\nprint(n * 2)','print(10 / 0)','21'],
  'JavaScript':['console.log(42)','print(42)',''],
  'TypeScript':['const n: number = 21;\nconsole.log(n * 2);','const n: = 21;',''],
  'C':['#include <stdio.h>\nint main(void) { printf("42\\n"); return 0; }','int main(void) { return return 0; }',''],
  'C++':['#include <iostream>\nint main() { std::cout << 42 << "\\n"; return 0; }','int main() { return return 0; }',''],
  'Java':['public class Main { public static void main(String[] args) { System.out.println(42); } }','public class Main { int n = ; }',''],
  'C#':['Console.WriteLine(42);','int n = ;',''],
  'Go':['package main\nimport "fmt"\nfunc main() { fmt.Println(42) }','package main\nfunc main() { x := }',''],
  'PHP':['<?php echo 42;','<?php $x = ;',''],
  'JSON':['{"result":42}','{"result":42,}','']
 }
 const samples=document.createElement('details')
 samples.id='workspaceSamples'
 samples.innerHTML='<summary>Language examples</summary><div class="row"><label>Example <select id="workspaceSampleKind"><option value="valid">Valid program</option><option value="broken">Broken program</option></select></label><button type="button" id="loadWorkspaceSample">Load example</button></div><p id="workspaceSampleHint" role="status"></p>'
 root.append(samples)
 const select=samples.querySelector('select'),hint=samples.querySelector('p')
 function updateHint(){
  const selected=lang.value
  hint.textContent=select.value==='broken'?'Try Analyze, Run or Validate, then review the reported issue and repair.':selected==='JSON'?'Expected: valid JSON document.':selected==='Python'?'Input: 21 · Expected output: 42.':'Expected output: 42. Full execution may require Docker.'
 }
 lang.addEventListener('change',updateHint);select.addEventListener('change',updateHint);updateHint()
 function replace(data){
  if(button.textContent.includes('Stop'))throw Error('Stop the current run first.')
  lang.value=data.language
  lang.dispatchEvent(new Event('change',{bubbles:true}))
  code.replace(data.source)
  input.value=data.input
  input.dispatchEvent(new Event('input',{bubbles:true}))
  document.getElementById('clearOutput').click()
  dirty();code.focus();updateHint()
 }
 samples.querySelector('button').onclick=()=>{
  const values=catalog[lang.value]
  if(!values)return
  if(!confirm('Replace the current editor and input with this example? Save or download your work first.'))return
  try{replace({language:lang.value,source:values[select.value==='broken'?1:0],input:select.value==='broken'?'':values[2]})}
  catch(e){hint.textContent=e.message}
 }

 const recovery=document.createElement('details')
 recovery.id='workspaceRecovery'
 recovery.innerHTML='<summary>Editor recovery</summary><p>Opt in to a temporary checkpoint for this tab. Includes current code and input. Never uploads to your account. Export important work before closing the tab.</p><label><input type="checkbox" id="protectWorkspace"> Protect this tab on refresh</label><div class="row"><button type="button" id="restoreWorkspaceDraft" disabled>Restore checkpoint</button><button type="button" id="discardWorkspaceDraft" disabled>Discard checkpoint</button><button type="button" id="exportWorkspaceDraft">Export editor JSON</button><button type="button" id="importWorkspaceDraft">Import editor JSON</button><input type="file" accept=".json" id="workspaceDraftFile" hidden></div><p id="workspaceRecoveryStatus" role="status"></p>'
 root.append(recovery)
 const get=id=>document.getElementById(id),protect=get('protectWorkspace'),restore=get('restoreWorkspaceDraft'),discard=get('discardWorkspaceDraft'),status=get('workspaceRecoveryStatus'),file=get('workspaceDraftFile')
 let draft=null,pending=false,last=''
 function validate(value){
  if(!value||value.kind!=='codeguard-editor'||value.version!==1||!Object.hasOwn(catalog,value.language)||
    typeof value.source!=='string'||encoder.encode(value.source).length>100000||
    typeof value.input!=='string'||value.input.length>131072||typeof value.savedAt!=='string'||!Number.isFinite(Date.parse(value.savedAt)))
    throw Error('Invalid editor recovery file. Use a supported language and source under 100 KB.')
  return {kind:'codeguard-editor',version:1,language:value.language,source:value.source,input:value.input,savedAt:value.savedAt}
 }
 const current=()=>validate({kind:'codeguard-editor',version:1,language:lang.value,source:code.value,input:input.value,savedAt:new Date().toISOString()})
 const signature=data=>JSON.stringify([data.language,data.source,data.input])
 function buttons(){restore.disabled=!draft;discard.disabled=!draft}
 function save(){
  if(!protect.checked||pending||window.cgRestoring)return
  try{
   const data=current(),sig=signature(data)
   if(sig===last&&draft)return
   sessionStorage.setItem(key,JSON.stringify(data))
   draft=data;last=sig;buttons()
   status.textContent='Protected in this tab · '+data.language+'.'
  }catch{status.textContent='Could not save checkpoint. Export your source or editor JSON.'}
 }
 function forget(){
  sessionStorage.removeItem(key);draft=null;pending=false;last='';protect.checked=false;buttons()
 }
 try{
  const raw=sessionStorage.getItem(key)
  if(raw){
   draft=validate(JSON.parse(raw));pending=true;recovery.open=true;protect.checked=true;buttons()
   status.textContent='A previous '+draft.language+' checkpoint is available. Restore or discard it. New edits will not overwrite it yet.'
  }
 }catch{status.textContent='Recovery data is unavailable. Export important changes manually.'}
 protect.onchange=()=>{
  if(!protect.checked){
   if(draft&&!confirm('Turn off recovery and discard the stored checkpoint?')){protect.checked=true;return}
   try{forget();status.textContent='Recovery disabled.'}catch{protect.checked=true;status.textContent='Could not remove the stored checkpoint.'}
  }else save()
 }
 restore.onclick=()=>{
  if(!draft||!confirm('Replace current editor and input with the checkpoint? Export current work first if needed.'))return
  try{replace(draft);pending=false;protect.checked=true;last='';save()}catch(e){status.textContent=e.message}
 }
 discard.onclick=()=>{
  if(!confirm('Discard the temporary checkpoint? The editor will not change.'))return
  try{forget();status.textContent='Checkpoint discarded.'}catch{status.textContent='Could not discard checkpoint.'}
 }
 get('exportWorkspaceDraft').onclick=()=>{
  try{
   const url=URL.createObjectURL(new Blob([JSON.stringify(current(),null,2)],{type:'application/json'}))
   const a=document.createElement('a');a.href=url;a.download='codeguard-editor.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
   status.textContent='Editor JSON contains code and input. Keep it private.'
  }catch(e){status.textContent=e.message}
 }
 get('importWorkspaceDraft').onclick=()=>file.click()
 file.onchange=async()=>{
  const selected=file.files[0];file.value=''
  if(!selected)return
  try{
   if(selected.size>1600000)throw Error('Editor recovery file exceeds the size limit.')
   const value=validate(JSON.parse(await selected.text()))
   if(!confirm('Import '+value.language+' editor and input? This replaces current editor contents.'))return
   replace(value)
   // Preserve an unresolved pre-refresh checkpoint rather than silently replacing it.
   if(!pending){last='';save()}
   status.textContent='Editor JSON restored.'+(pending?' Earlier checkpoint remains available.':'')
  }catch(e){status.textContent=e.message}
 }
 setInterval(save,1000)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
 window.addEventListener('pagehide',save)
})()
