import {createClient} from '@neondatabase/neon-js'
const config={auth:{url:'https://ep-young-bird-biwsw08n.neonauth.c-5.ap-southeast-1.aws.neon.tech/codeguard/auth'},dataApi:{url:'https://ep-young-bird-biwsw08n.apirest.c-5.ap-southeast-1.aws.neon.tech/codeguard/rest/v1'}}
let client
const neon=()=>client??=createClient(config)
const el=id=>document.getElementById(id)
const panel=el('cloudPanel'),status=el('cloudStatus')
let owner=null, revision=null
el('cloudLogin').insertAdjacentHTML('beforeend','<details><summary>Forgot password?</summary><p>Enter your email above and request a recovery code.</p><button data-cloud="recover">Send recovery code</button><label>Recovery code<input id="recoveryOtp" autocomplete="one-time-code"></label><label>New password<input type="password" id="newPassword" autocomplete="new-password"></label><button data-cloud="reset">Reset password</button></details>')
el('cloudTools').insertAdjacentHTML('beforeend','<details><summary>Profile & privacy</summary><label>Display name<input id="profileName" maxlength="64" autocomplete="nickname"></label><button data-cloud="profile">Update name</button><p>Delete your cloud backup separately first. Account deletion depends on the provider and may require email verification. Local copies remain on this browser.</p><label>Current password<input type="password" id="deletePassword" autocomplete="current-password"></label><button data-cloud="remove">Request account deletion</button></details><label><input style="display:inline;width:auto" id="autoBackup" type="checkbox"> Automatically upload changes in this tab</label><p>Upload your first backup manually. While this tab is visible, changed saved data including the Lab draft will upload every 60 seconds. Other tabs in this browser share saved projects. Conflicts stop automatic uploads.</p>')
let autoOwner=null,baseline=null
function stopBackup(){
 autoOwner=null
 el('autoBackup').checked=false
}
el('autoBackup').onchange=()=>{
 if(!el('autoBackup').checked){stopBackup();return}
 if(!owner||!revision||baseline===null){
  stopBackup();status.textContent='Upload a backup manually first.';return
 }
 if(!confirm('Enable automatic uploads of saved projects, activity, Lab draft and settings for '+el('cloudUser').textContent+' until this tab closes or reloads?')){stopBackup();return}
 autoOwner=owner
}
setInterval(()=>{
 if(!autoOwner||busy||document.hidden)return
 run(async()=>{
  try{
   const body=snapshot()
   const encoded=JSON.stringify(body)
   if(encoded===baseline)return status.textContent
   validate(body)
   if(new TextEncoder().encode(encoded).length>950000)throw Error('Backup exceeds 950 KB.')
   const expected=autoOwner,version=revision
   if(!await session()||expected!==owner||expected!==autoOwner||version!==revision)throw Error('Account changed.')
   const updated=check(await neon().from('cg_workspace').update({payload:body}).eq('owner_id',expected).eq('revision',version).select('revision').single())
   baseline=encoded;revision=updated.revision
   return 'Automatically uploaded version '+revision+'.'
  }catch(e){stopBackup();throw Error('Automatic backup paused. Check the cloud version. '+e.message)}
 })
},60000)

const fields=['cgSnapshots','cgActivity','cg.practice.v1','cgLight','cgSize','cgCompact','cgWidth']
function snapshot(){
 const data={}
 for(const key of fields)data[key]=localStorage.getItem(key)
 data.history=saved.slice(0,20)
 data.lab=sessionStorage.getItem('cg.lab.draft.v1')
 return data
}
function validate(data){
 if(!data||typeof data!=='object'||!Array.isArray(data.history))throw Error('This backup is incompatible.')
 const arrays=['cgSnapshots','cgActivity','cg.practice.v1']
 for(const k of fields){
  if(data[k]!==null&&typeof data[k]!=='string')throw Error('Invalid preference')
  if(arrays.includes(k)&&!Array.isArray(JSON.parse(data[k]||'[]')))throw Error('Invalid collection')
 }
 for(const item of [...data.history,...JSON.parse(data.cgSnapshots||'[]')]){
  if(typeof item.src!=='string'||!Object.hasOwn(languages,item.l))throw Error('Invalid code snapshot')
 }
 for(const item of JSON.parse(data.cgActivity||'[]')){
  if(!item||!Number.isFinite(item.time)||!Number.isInteger(item.count)||!Object.hasOwn(languages,item.language))throw Error('Invalid activity')
 }
 if(data.history.length>20||![null,'14','16','18','20'].includes(data.cgSize))throw Error('Invalid history or font size')
 for(const flag of [data.cgLight,data.cgCompact])if(![null,'true','false'].includes(flag))throw Error('Invalid display setting')
 if(data.cgWidth!==null&&!Number.isFinite(Number(data.cgWidth)))throw Error('Invalid editor width')
 if(data.lab!==null){
  const draft=JSON.parse(data.lab)
  if(!draft?.files||Array.isArray(draft.files)||typeof draft.files!=='object'||!Object.hasOwn(draft.files,draft.current)||Object.values(draft.files).some(x=>typeof x!=='string'))throw Error('Invalid Lab draft')
 }
}
function localSummary(){
 const body=snapshot(),bytes=new TextEncoder().encode(JSON.stringify(body)).length
 const count=JSON.parse(body.cgSnapshots||'[]').length
 el('backupSize').textContent=count+' saved project'+(count===1?'':'s')+' · '+Math.ceil(bytes/1000)+' / 950 KB'
 el('backupMeter').value=bytes
 el('backupHint').textContent=bytes>950000?'Cloud limit exceeded. Download a local copy.':'Keep the JSON file private. It contains your code.'
 return body
}
el('exportLocal').onclick=()=>{
 try{
  const file=new Blob([JSON.stringify(localSummary(),null,2)],{type:'application/json'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download='codeguard-'+new Date().toISOString().replaceAll(':','-')+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }catch{status.textContent='Cannot read local storage. Download individual files from Workspace.'}
}
function apply(data){
 validate(data)
 for(const k of fields){
  if(data[k]===null)localStorage.removeItem(k)
  else localStorage.setItem(k,data[k])
 }
 if(data.lab===null)sessionStorage.removeItem('cg.lab.draft.v1')
 else sessionStorage.setItem('cg.lab.draft.v1',data.lab)
 sessionStorage.setItem('cg.restored.history',JSON.stringify(data.history))
}
function restore(body){
 validate(body)
 const old=snapshot()
 try{apply(body)}catch(e){apply(old);throw e}
 window.cgRestoring=true
 location.reload()
 return 'Restoring…'
}
el('importLocal').onclick=()=>el('backupFile').click()
el('backupFile').onchange=()=>run(async()=>{
 const file=el('backupFile').files[0]
 el('backupFile').value=''
 if(!file)return
 if(file.size>16000000)throw Error('Choose a CodeGuard JSON file under 16 MB.')
 const body=JSON.parse(await file.text())
 validate(body)
 if(!confirm('Replace local projects, Lab draft, settings and history with this JSON backup? Save current changes first.'))return 'Restore cancelled.'
 return restore(body)
})
function check(result){
 if(result.error)throw Error(result.error.message||'Cloud request failed')
 return result.data
}
async function session(){
 const data=check(await neon().auth.getSession())
 const id=data?.user?.id||null
 if(owner!==id){revision=null;baseline=null;stopBackup();el('deletePassword').value=''}
 if(id&&document.activeElement!==el('profileName'))el('profileName').value=data.user.name||''
 owner=id
 el('cloudLogin').hidden=!!id
 el('cloudTools').hidden=!id
 el('cloudUser').textContent=id?'Signed in as '+data.user.email:'Guest · your work stays in this browser'
 return id
}
window.cgAccountToken=async()=>{
 if(!await session())throw Error('Sign in through Settings for remote execution and AI.')
 return neon().auth.getJWTToken()
}
async function readCloud(withPayload){
 const data=check(await neon().from('cg_workspace').select(withPayload?'revision,payload,updated_at':'revision,updated_at').eq('owner_id',owner).maybeSingle())
 return data
}
const email=()=>el('cgEmail').value.trim()
async function perform(op){
 if(op==='recover'||op==='reset'){
  if(!email()||!el('cgEmail').checkValidity())throw Error('Enter a valid email above.')
  if(op==='recover'){
   check(await neon().auth.emailOtp.sendVerificationOtp({email:email(),type:'forget-password'}))
   return 'If your email is registered, check your inbox for a code.'
  }
  const password=el('newPassword').value,otp=el('recoveryOtp').value.trim()
  if(password.length<8||!otp)throw Error('Enter the recovery code and a password of at least eight characters.')
  try{check(await neon().auth.emailOtp.resetPassword({email:email(),otp,password}))}
  finally{el('newPassword').value=el('recoveryOtp').value=''}
  return 'Password reset. Sign in with the new password.'
 }
 if(op==='resend'){
  if(!email()||!el('cgEmail').checkValidity())throw Error('Enter a valid email address.')
  check(await neon().auth.emailOtp.sendVerificationOtp({email:email(),type:'email-verification'}))
  el('cgOtp').focus()
  return 'Check your inbox for the latest code.'
 }
 if(op==='login'||op==='register'||op==='verify'){
  const auth=neon().auth
  const credentials={email:email(),password:el('cgPass').value}
  if(!credentials.email||!el('cgEmail').checkValidity())throw Error('Enter a valid email address.')
  if(op==='verify'&&!el('cgOtp').value.trim())throw Error('Enter your email verification code.')
  if(op!=='verify'&&credentials.password.length<8)throw Error('Enter a password with at least eight characters.')
  try{
   if(op==='register')check(await auth.signUp.email({...credentials,name:email().split('@')[0]}))
   if(op==='login')check(await auth.signIn.email(credentials))
   if(op==='verify')check(await auth.emailOtp.verifyEmail({email:email(),otp:el('cgOtp').value.trim()}))
  }finally{el('cgPass').value='';el('cgOtp').value=''}
  if(op==='register'){
   el('cgOtp').closest('details').open=true
   el('cgOtp').focus()
   return 'Check your inbox and enter the verification code.'
  }
  return await session()?'Signed in. Choose when to sync.':'Email verified. Sign in to continue.'
 }
 if(op==='logout'){
  stopBackup();el('deletePassword').value=''
  check(await neon().auth.signOut())
  await session()
  el('cgEmail').value=''
  return 'Signed out. Local files remain on this device.'
 }
 const proposedName=el('profileName').value.trim()
 const prior=owner
 if(!await session()||prior!==owner)throw Error('Account changed. Check the signed-in email and try again.')
 if(op==='profile'){
  const name=proposedName
  if(!name)throw Error('Enter a display name.')
  check(await neon().auth.updateUser({name}))
  return 'Display name updated.'
 }
 const remote=await readCloud(op==='pull')
 if(op==='remove'){
  const password=el('deletePassword').value
  el('deletePassword').value=''
  if(remote)throw Error('Download and delete the cloud backup first.')
  if(!password)throw Error('Enter your current password.')
  if(!confirm('Permanently delete the signed-in account? This cannot be undone.'))return 'Cancelled.'
  stopBackup()
  const result=check(await neon().auth.deleteUser({password}))
  await session()
  return result?.message==='User deleted'?'Account deleted.':'Request submitted. Check your email for any required confirmation.'
 }
 if(op==='status'&&revision===null&&remote)revision=remote.revision
 if(['push','delete'].includes(op)&&revision!==null&&remote?.revision!==revision)
  throw Error('The cloud copy changed. Download your local JSON first, then restore the latest copy or reload to replace it.')
 if(op==='status')return remote?'Cloud copy v'+remote.revision+' · '+new Date(remote.updated_at).toLocaleString():'No cloud copy yet.'
 if(op==='push'){
  const body=localSummary()
  validate(body)
  if(new TextEncoder().encode(JSON.stringify(body)).length>950000)throw Error('Backup exceeds 950 KB. Export large files separately.')

  if(!confirm('Upload saved code, Lab draft, history, preferences and practice stats to '+el('cloudUser').textContent+'? '+(remote?'This replaces cloud version '+remote.revision+'.':'No cloud copy exists yet.')))return 'Upload cancelled.'
  const table=neon().from('cg_workspace')
  const request=remote?table.update({payload:body}).eq('owner_id',owner).eq('revision',remote.revision):table.insert({payload:body})
  const result=check(await request.select('revision').single())
  revision=result.revision;baseline=JSON.stringify(body)
  return 'Uploaded version '+revision+'.'
 }
 if(!remote)throw Error('No cloud copy yet.')
 if(op==='pull'){
  validate(remote.payload)
  if(!confirm('Replace local projects, Lab draft, preferences and history with cloud version '+remote.revision+'? Save any unsaved editor text first. The page will reload.'))return 'Restore cancelled.'
  return restore(remote.payload)
 }
 if(op==='delete'&&confirm('Permanently delete your cloud backup? Your local copy will remain.')){
  check(await neon().from('cg_workspace').delete().eq('owner_id',owner).eq('revision',remote.revision).select('revision').single())
  revision=null;baseline=null;stopBackup()
  return 'Cloud copy deleted.'
 }
 return 'Cancelled.'
}
for(const [field,action] of [['cgPass','login'],['cgOtp','verify']]){
 el(field).addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();panel.querySelector('[data-cloud='+action+']').click()}
 })
}
let busy=false
async function run(action){
 if(busy)return
 busy=true
 status.textContent='Connecting…'
 const buttons=panel.querySelectorAll('button')
 buttons.forEach(b=>b.disabled=true)
 status.classList.remove('failed')
 panel.setAttribute('aria-busy','true')
 try{status.textContent=await action()||''}
 catch(e){status.classList.add('failed');status.textContent=e.message||'Cloud unavailable. Guest mode is still available.'}
 finally{panel.removeAttribute("aria-busy");buttons.forEach(b=>b.disabled=false);busy=false}
}
panel.querySelectorAll('[data-cloud]').forEach(b=>b.onclick=()=>run(()=>perform(b.dataset.cloud)))
function refresh(){
 if(location.hash==='#settings'){
  try{localSummary()}catch{el('backupHint').textContent='Browser storage is unavailable.'}
  run(async()=>{await session();return ''})
 }
}
window.addEventListener('hashchange',refresh)
refresh()
