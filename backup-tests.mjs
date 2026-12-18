import assert from 'node:assert/strict'
import {validateBackup,backupSummary} from './backup.mjs'
const languages={Python:'py',JSON:'json'}
const old={history:[{src:'print(42)',l:'Python',time:'12:00'}],lab:JSON.stringify({files:{'main.py':'print(42)'},current:'main.py',entry:'main.py'})}
const fresh=validateBackup(old,languages)
assert.equal(fresh.version,2)
assert.equal(fresh.labHistory,null)
assert.equal(fresh.cgPaneSizes,null)
const modern={...fresh,cgPaneSizes:JSON.stringify({editor:400,input:110,output:200}),labHistory:JSON.stringify([{...JSON.parse(old.lab),label:'test',input:'1'}])}
assert.match(backupSummary(validateBackup(modern,languages)),/1 Lab recovery versions/)
for(const bad of [{version:999},{history:[null]},{lab:JSON.stringify({files:{'../main.py':'x'},current:'../main.py',entry:'../main.py'})},{cgWidth:'Infinity'},{cgPaneSizes:'{"editor":999}'},{labHistory:'[{}]'},{cgSnapshots:'[null]'}]){
 assert.throws(()=>validateBackup({...old,...bad},languages))
}
console.log('Backup validation: legacy migration, history and pane sizes, malformed content and path traversal passed.')
