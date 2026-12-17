import {createClient} from '@neondatabase/neon-js'
const config={auth:{url:'https://ep-young-bird-biwsw08n.neonauth.c-5.ap-southeast-1.aws.neon.tech/codeguard/auth'},dataApi:{url:'https://ep-young-bird-biwsw08n.apirest.c-5.ap-southeast-1.aws.neon.tech/codeguard/rest/v1'}}
let client
const neon=()=>client??=createClient(config)
const el=id=>document.getElementById(id)
const panel=el('cloudPanel'),status=el('cloudStatus')
let owner=null, revision=null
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
 if(data.lab!==null&&typeof data.lab!=='string')throw Error('Invalid Lab draft')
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
function check(result){
 if(result.error)throw Error(result.error.message||'Cloud request failed')
 return result.data
}
async function session(){
 const data=check(await neon().auth.getSession())
 const id=data?.user?.id||null
 if(owner!==id)revision=null
 owner=id
 el('cloudLogin').hidden=!!id
 el('cloudTools').hidden=!id
 el('cloudUser').textContent=id?'Signed in as '+data.user.email:'Guest · your work stays in this browser'
 return id
}
window.cgToken=async()=>{
 if(!await session())throw Error('Sign in through Settings for remote execution and AI.')
 return neon().auth.getJWTToken()
}
async function readCloud(){
 const data=check(await neon().from('cg_workspace').select('revision,payload,updated_at').eq('owner_id',owner).maybeSingle())
 return data
}
const email=()=>el('cgEmail').value.trim()
async function perform(op){
 if(op==='login'||op==='register'||op==='verify'){
  const auth=neon().auth
  const credentials={email:email(),password:el('cgPass').value}
  if(!credentials.email)throw Error('Enter your email address.')
  if(op!=='verify'&&credentials.password.length<8)throw Error('Enter a password with at least eight characters.')
  try{
   if(op==='register')check(await auth.signUp.email({...credentials,name:email().split('@')[0]}))
   if(op==='login')check(await auth.signIn.email(credentials))
   if(op==='verify')check(await auth.emailOtp.verifyEmail({email:email(),otp:el('cgOtp').value.trim()}))
  }finally{el('cgPass').value='';el('cgOtp').value=''}
  if(op==='register')return 'Check your inbox and enter the verification code.'
  return await session()?'Signed in. Choose when to sync.':'Email verified. Sign in to continue.'
 }
 if(op==='logout'){
  check(await neon().auth.signOut())
  await session()
  el('cgEmail').value=''
  return 'Signed out. Local files remain on this device.'
 }
 const prior=owner
 if(!await session()||prior!==owner)throw Error('Account changed. Check the signed-in email and try again.')
 const remote=await readCloud()
 if(op==='status')return remote?'Cloud copy v'+remote.revision+' · '+new Date(remote.updated_at).toLocaleString():'No cloud copy yet.'
 if(op==='push'){
  const body=snapshot()
  validate(body)
  if(new TextEncoder().encode(JSON.stringify(body)).length>950000)throw Error('Backup exceeds 950 KB. Export large files separately.')
  if(remote&&revision!==null&&revision!==remote.revision)throw Error('The cloud copy changed. Restore it or reload before replacing it.')
  if(!confirm('Upload saved code, Lab draft, history, preferences and practice stats to '+el('cloudUser').textContent+'? '+(remote?'This replaces cloud version '+remote.revision+'.':'No cloud copy exists yet.')))return 'Upload cancelled.'
  const table=neon().from('cg_workspace')
  const request=remote?table.update({payload:body}).eq('owner_id',owner).eq('revision',remote.revision):table.insert({payload:body})
  const result=check(await request.select('revision').single())
  revision=result.revision
  return 'Uploaded version '+revision+'.'
 }
 if(!remote)throw Error('No cloud copy yet.')
 if(op==='pull'){
  if(!confirm('Replace local projects, Lab draft, preferences and history with cloud version '+remote.revision+'? Save any unsaved editor text first. The page will reload.'))return 'Restore cancelled.'
  const old=snapshot()
  try{apply(remote.payload)}catch(e){apply(old);throw e}
  window.cgRestoring=true
  location.reload()
  return 'Restoring…'
 }
 if(op==='delete'&&confirm('Permanently delete your cloud backup? Your local copy will remain.')){
  check(await neon().from('cg_workspace').delete().eq('owner_id',owner).eq('revision',remote.revision).select('revision').single())
  revision=null
  return 'Cloud copy deleted.'
 }
 return 'Cancelled.'
}
let busy=false
async function run(action){
 if(busy)return
 busy=true
 status.textContent='Connecting…'
 const buttons=panel.querySelectorAll('button')
 buttons.forEach(b=>b.disabled=true)
 try{status.textContent=await action()||''}
 catch(e){status.textContent=e.message||'Cloud unavailable. Guest mode is still available.'}
 finally{buttons.forEach(b=>b.disabled=false);busy=false}
}
panel.querySelectorAll('[data-cloud]').forEach(b=>b.onclick=()=>run(()=>perform(b.dataset.cloud)))
function refresh(){
 if(location.hash==='#settings')run(async()=>{await session();return ''})
}
window.addEventListener('hashchange',refresh)
refresh()
