import {prepareNative,explainNative} from './native-input.mjs'
import {newQuickJSWASMModuleFromVariant,newVariant} from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-wasmfile-release-sync'
import wasm from '@jitl/quickjs-wasmfile-release-sync/wasm'

// One VM and one worker per run. Only text input and text output cross the boundary.
globalThis.onmessage=async ({data:{source,input,language,channel}})=>{
  const python=language==='Python'
  const cpp=language==='C'||language==='C++'
  let output='',expired=false,full=false
  const finish=(state,error='')=>postMessage({state,error,output})
  if(language==="TypeScript"){try{source=(await import("./ts-worker.mjs")).transpile(source)}catch(e){return finish("Error",e.message)}}
  if(cpp){
    try{source=prepareNative(source,language,input)}
    catch(error){return finish('Error',error.message)}
  }
  try{
    const mod=await newQuickJSWASMModuleFromVariant(newVariant(variant,{wasmBinary:wasm.buffer}))
    const vm=mod.newContext()
    const rt=vm.runtime
    rt.setMemoryLimit((python||cpp?32:16)*1024*1024)
    rt.setMaxStackSize(512*1024)
    let deadline=performance.now()+2000
    rt.setInterruptHandler(()=>expired=performance.now()>=deadline)
    const write=vm.newFunction('write',arg=>{
      if(full||!arg||vm.typeof(arg)!=='string')return
      const line=vm.getString(arg)+(python||cpp?'':'\n')
      const room=262144-output.length
      output+=line.slice(0,room)
      full=line.length>room
    })
    vm.setProp(vm.global,'__write',write)
    write.dispose()
    const stdin=vm.newString(input)
    vm.setProp(vm.global,'__stdin',stdin)
    stdin.dispose()
    let ended=false,requests=0,received=input.length
    const ask=vm.newFunction('ask',()=>{
      if(!channel||ended||requests>=100||received>=131072)return vm.null
      const state=new Int32Array(channel,0,2)
      Atomics.store(state,0,0)
      const start=performance.now()
      postMessage({state:'Waiting',output,index:++requests})
      const timedOut=Atomics.wait(state,0,0,120000)==='timed-out'
      deadline+=performance.now()-start
      const length=Atomics.load(state,1)
      if(timedOut||length<0){ended=true;return vm.null}
      const value=new TextDecoder().decode(new Uint8Array(channel,8,length))
      received+=value.length
      if(received>131072){ended=true;return vm.null}
      return vm.newString(value)
    })
    vm.setProp(vm.global,'__ask',ask)
    ask.dispose()
    const boot=vm.evalCode(`((write,stdin,ask)=>{
      delete globalThis.__ask
      delete globalThis.__write
      delete globalThis.__stdin
      const lines=stdin===''?[]:stdin.split(/\\r?\\n/)
      let index=0
      const log=(...args)=>write(args.map(v=>{
        if(v!==null&&typeof v==='object'){
          try{return JSON.stringify(v)??String(v)}catch{return '[object]'}
        }
        return String(v)
      }).join(' '))
      globalThis.console={log,info:log,warn:(...a)=>log('Warning:',...a),error:(...a)=>log('Error:',...a)}
      globalThis.prompt=(question)=>{if(question)log(question);return lines[index++]??ask()}
      globalThis.readAll=()=>stdin
      globalThis.readline=()=>lines[index++]??ask()
    })(__write,__stdin,__ask)`,'setup.js',{type:'global'})
    if(boot.error)return finish('Unavailable','Could not initialize the console.')
    boot.value.dispose()
    function describe(handle){
      if(vm.typeof(handle)!=='object')return String(vm.dump(handle)).slice(0,1500)
      const fields=['name','message','stack'].map(key=>{
        const field=vm.getProp(handle,key)
        try{return vm.typeof(field)==='string'?vm.getString(field).slice(0,1000):''}
        finally{field.dispose()}
      })
      return ((fields[0]||'Error')+': '+fields[1]+'\n'+fields[2]).trim()
    }
    if(python){
      for(const [name,lib] of [['skulpt.js',PY_CORE],['stdlib.js',PY_LIB]]){
        const init=vm.evalCode(lib,name,{type:'global'})
        if(init.error)return finish('Unavailable',describe(init.error))
        init.value.dispose()
      }
      const script=vm.newString(source)
      vm.setProp(vm.global,'__source',script)
      script.dispose()
      source=`Sk.configure({
        __future__:Sk.python3,output:text=>console.log(text),
        inputfunTakesPrompt:true,
        inputfun:question=>{
          if(question)console.log(question)
          const line=readline()
          if(line===null)throw new Sk.builtin.EOFError("Provide more input lines")
          return line
        },
        read:name=>{
          if(!Object.prototype.hasOwnProperty.call(Sk.builtinFiles.files,name))throw "Module unavailable"
          return Sk.builtinFiles.files[name]
        }
      })
      try{Sk.importMainWithBody("<stdin>",false,__source,false)}
      catch(e){throw new Error(String(e))}`
    }
    if(cpp){
      const init=vm.evalCode(CPP_CORE,'interpreter.js',{type:'global'})
      if(init.error)return finish('Unavailable',describe(init.error))
      init.value.dispose()
      const script=vm.newString(source)
      vm.setProp(vm.global,'__source',script)
      script.dispose()
      source=`Cpp.default.run(__source,readAll(),{stdio:{write:s=>console.log(String(s))}})`
    }
    const result=vm.evalCode(source,python?'python.js':'main.js',{type:'global'})
    let error=''
    if(result.error){
      if(!expired)error=describe(result.error)
      if(python||cpp)error=error.split('\n    at ')[0].replace(/^Error: /,'')
      result.error.dispose()
    }else{
      if(cpp&&vm.typeof(result.value)==='number'){
        const exit=vm.getNumber(result.value)
        if(exit!==0)error='Program exited with status '+exit+'.'
      }
      result.value.dispose()
      const jobs=rt.executePendingJobs()
      if(jobs.error){
        if(!expired)error=describe(jobs.error)
        jobs.error.dispose()
      }
    }
    if(full)output+='\n[Output truncated at 262,144 characters]'
    if(expired)return finish('Timed out','Stopped after 2 seconds. Check for an endless loop.')
    if(error)return finish('Error',cpp?explainNative(error):error)
    vm.dispose()
    finish('Finished')
  }catch{
    finish('Stopped','The runtime could not finish. Check memory usage or reload the page.')
  }
}
