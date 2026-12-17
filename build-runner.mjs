import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
const read=name=>readFileSync('node_modules/skulpt/'+name,'utf8')
// JSCPP runs inside the guest VM. Its printf package only needs string output.
const cpp=await build({
  entryPoints:['node_modules/JSCPP/lib/launcher.js'],bundle:true,write:false,
  target:'es2020',format:'iife',globalName:'Cpp',minify:true,
  plugins:[{name:'guest-stdio',setup(build){
    build.onResolve({filter:/^(util|stream)$/},args=>({path:args.path,namespace:'stdio'}))
    build.onLoad({filter:/.*/,namespace:'stdio'},args=>({
      contents:args.path==='util'?'exports.inspect=String':'exports.Stream=class {}'
    }))
  }}]
})
await build({
  entryPoints:['runner.mjs'],outfile:'frontend/runner.js',bundle:true,minify:true,
  target:'es2020',format:'esm',loader:{'.wasm':'binary'},
  define:{process:'undefined',CPP_CORE:JSON.stringify(cpp.outputFiles[0].text),PY_CORE:JSON.stringify(read('dist/skulpt.min.js')),PY_LIB:JSON.stringify(read('dist/skulpt-stdlib.js'))},
  banner:{js:'/* JSCPP license\n'+readFileSync('node_modules/JSCPP/LICENSE','utf8')+'\n*/\n/* Skulpt license\n'+read('LICENSE').replaceAll('*/','* /')+'\n*/'}
})
