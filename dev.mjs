// One entry point for VS Code, PowerShell and Unix shells.
import {spawnSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const win=process.platform==='win32'
const args=process.argv.slice(2)
const setup=args.includes('--setup-lab')
const check=args.includes('--check')||setup
const update=args.includes('--update')
const release=args.includes('--release')
const force=args.includes('--repair')||release
function run(program,...params){
 const result=spawnSync(program,params,{stdio:'inherit'})
 if(result.error) throw result.error
 if(result.status!==0)process.exit(result.status??1)
}
function git(...params){
 const result=spawnSync('git',params,{encoding:'utf8'})
 if(result.status!==0)throw Error('Open the cloned GitHub folder to update. For a ZIP copy, use Start.')
 return result.stdout.trim()
}
if(update){
 const branch='phase-2/review-panel'
 if(git('branch','--show-current')!==branch||git('status','--porcelain')){
  console.error('Update stopped. Use a clean checkout of '+branch+'. Your files were left alone. To launch without updating, run npm start.')
  process.exit(1)
 }
 run('git','pull','--ff-only','origin',branch)
 run(process.execPath,'dev.mjs',...args.filter(a=>a!=='--update'))
 process.exit(0)
}
const npm=(...params)=>run(process.execPath,process.env.npm_execpath,...params)
function prepare(marker,inputs,outputs,action){
 const hash=createHash('sha256').update(process.version+process.platform+process.arch)
 for(const path of inputs.sort())hash.update(path).update(readFileSync(path))
 const id=hash.digest('hex')
 if(!force&&outputs.every(existsSync)&&existsSync(marker)&&readFileSync(marker,'utf8')===id)return
 action()
 writeFileSync(marker,id)
}
const packages=['package.json','package-lock.json']
prepare('node_modules/.cg-packages',packages,['node_modules/typescript/bin/tsc','node_modules/esbuild/bin/esbuild'],()=>npm('ci','--no-audit','--no-fund'))
const sources=readdirSync('.').filter(f=>/\.(mjs|ts|tsx)$/.test(f))
prepare('node_modules/.cg-build',[...sources,...packages,'tsconfig.json'],['review','runner','format','data-tools','cloud'].map(s=>'frontend/'+s+'.js'),()=>npm('run','build'))
const python=win?'.venv/Scripts/python.exe':'.venv/bin/python'
if(!existsSync(python)){
 const candidates=win?[['py','-3.12'],['python'],['py','-3']]:[['python3.12'],['python3']]
 const cmd=candidates.find(([exe,...a])=>spawnSync(exe,[...a,'-c','import sys;sys.exit(sys.version_info < (3, 10))']).status===0)
 if(!cmd)throw Error('Install Python 3.12 and reopen VS Code.')
 run(...cmd,'-m','venv','.venv')
}
prepare('.venv/.cg-python',['requirements.txt'],[python],()=>run(python,'-m','pip','install','-r','requirements.txt'))
if(args.includes('--prepare-only')){
 console.log('CodeGuard dependencies and build ready.');process.exit(0)
}
if(check){
 run(python,'test_api.py')
 run(python,'serve_local.py','--smoke')
 run(python,'test_cloud.py')
 run(python,'test_readiness.py')
 run(python,'test_release.py')
 run(python,'test_debug_tools.py')
 run(python,'test_ai_syntax.py')
 run(python,'test_ai_quality.py')
 run(python,'test_phase1.py')
 run(python,'test_phase2.py')
 run(python,'test_stream.py')
 run(process.execPath,'edge/test.mjs')
 run(process.execPath,'backup-tests.mjs')
 run(python,'test_capacity.py')
 npm('test')
 npm('run','test:runner')
 run(process.execPath,'--experimental-strip-types','visual-tests.mjs')
 run(process.execPath,'structured-tests.mjs')
 run(python,'lab_checks.py')
 if(release){
  run(python,'test_capacity.py')
  run(python,'release_check.py')
  if(args.includes('--live')){
   run('docker','info','--format','{{.OSType}}')
   run('ollama','list')
   run(python,'lab_checks.py','--live')
   run(python,'ai_quality.py')
  }else console.log('Live Docker and Ollama checks skipped. Use npm run release:live to include them.')
  console.log('Local release checks complete. No deployment was performed.')
 }
 if(setup){
  run('docker','info','--format','{{.OSType}}')
  run('ollama','list')
  run('docker','build','-f','Dockerfile.lab','-t','codeguard-lab:1','.')
  run('ollama','pull','qwen2.5-coder:3b')
  run(python,'lab_checks.py','--live')
 }
 console.log('CodeGuard checks complete.')
}else{
 if(args.includes('--lab'))process.env.CODEGUARD_LAB='1'
 console.log('Starting the local server. Wait for CodeGuard ready.')
 run(python,'serve_local.py',...args.filter(arg=>['--open','--diagnose'].includes(arg)))
}
