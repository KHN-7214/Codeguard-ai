// Pure validation of local/cloud backup records. Older (unversioned) backups remain readable.
export const fields=['cgSnapshots','cgActivity','cg.practice.v1','cgLight','cgSize','cgCompact','cgWidth','cgPaneSizes']
export const labKeys=['cg.lab.draft.v1','cg.lab.history.v1']
const arrays=new Set(fields.slice(0,3))
const path=/^(?:[A-Za-z_]\w{0,48}\/){0,4}[A-Za-z_]\w{0,48}\.(js|ts|py|c|cpp|h|hpp|cs|java|go|php|txt|json)$/
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const text=x=>typeof x==='string'
const bytes=x=>new TextEncoder().encode(x).length
const fail=message=>{throw Error(message)}
export function validateBackup(data,languages){
 if(!object(data)||![undefined,1,2].includes(data.version)||!Array.isArray(data.history))fail('Incompatible backup.')
 if(bytes(JSON.stringify(data))>16000000)fail('Backup exceeds 16 MB.')
 const next={version:2}
 for(const k of fields){
  const v=data[k]??null
  if(v!==null&&!text(v))fail('Invalid preference: '+k)
  if(arrays.has(k)&&!Array.isArray(JSON.parse(v||'[]')))fail('Invalid collection: '+k)
  next[k]=v
 }
 const history=data.history
 if(history.length>20)fail('Invalid history.')
 for(const item of [...history,...JSON.parse(next.cgSnapshots||'[]')]){
  if(!object(item)||!text(item.src)||!Object.hasOwn(languages,item.l)||!text(item.time))fail('Invalid code snapshot.')
 }
 for(const item of JSON.parse(next.cgActivity||'[]')){
  if(!object(item)||!Number.isFinite(item.time)||!Number.isInteger(item.count)||item.count<0||!Object.hasOwn(languages,item.language))fail('Invalid activity.')
 }
 for(const item of JSON.parse(next['cg.practice.v1']||'[]')){
  if(!object(item)||!Number.isInteger(item.id)||!Number.isInteger(item.attempts))fail('Invalid practice record.')
 }
 if(![null,'14','16','18','20'].includes(next.cgSize))fail('Invalid font size.')
 for(const k of ['cgLight','cgCompact'])if(![null,'true','false'].includes(next[k]))fail('Invalid display setting.')
 if(next.cgWidth!==null&&(!Number.isFinite(Number(next.cgWidth))||Number(next.cgWidth)<46||Number(next.cgWidth)>68))fail('Invalid editor width.')
 if(next.cgPaneSizes!==null){
  const p=JSON.parse(next.cgPaneSizes)
  if(!object(p)||Object.entries({editor:[245,720],input:[96,300],output:[96,500]}).some(([k,[min,max]])=>!Number.isInteger(p[k])||p[k]<min||p[k]>max))fail('Invalid pane sizes.')
 }
 function project(p){
  if(!object(p)||!object(p.files))fail('Invalid Lab project.')
  const names=Object.keys(p.files)
  if(!names.length||names.length>16||names.some(n=>!path.test(n)||!text(p.files[n]))||bytes(JSON.stringify(p.files))>120000||!names.includes(p.current)||!text(p.entry)||p.entry&&!names.includes(p.entry))fail('Invalid Lab files.')
  for(const k of ['input','question'])if(p[k]!==undefined&&!text(p[k]))fail('Invalid Lab input or question.')
 }
 next.history=history
 next.lab=data.lab??null
 if(next.lab!==null){if(!text(next.lab))fail('Invalid Lab draft.');project(JSON.parse(next.lab))}
 next.labHistory=data.labHistory??null
 if(next.labHistory!==null){
  if(!text(next.labHistory))fail('Invalid Lab versions.')
  const list=JSON.parse(next.labHistory)
  if(!Array.isArray(list)||list.length>10)fail('Invalid Lab versions.')
  for(const v of list){project(v);if(!text(v.label))fail('Invalid version label.')}
 }
 return next
}
export function backupSummary(data){
 return JSON.parse(data.cgSnapshots||'[]').length+' saved snapshots, '+data.history.length+' recent analyses, '+JSON.parse(data.labHistory||'[]').length+' Lab recovery versions'+(data.lab?', a Lab draft':'')
}
