import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
const read=name=>readFileSync('node_modules/skulpt/'+name,'utf8')
await build({
  entryPoints:['runner.mjs'],outfile:'frontend/runner.js',bundle:true,minify:true,
  target:'es2020',format:'esm',loader:{'.wasm':'binary'},
  define:{PY_CORE:JSON.stringify(read('dist/skulpt.min.js')),PY_LIB:JSON.stringify(read('dist/skulpt-stdlib.js'))},
  banner:{js:'/* Skulpt license\n'+read('LICENSE').replaceAll('*/','* /')+'\n*/'}
})
