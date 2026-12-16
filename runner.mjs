import {newQuickJSWASMModuleFromVariant,newVariant} from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-wasmfile-release-sync'
import wasm from '@jitl/quickjs-wasmfile-release-sync/wasm'

// One VM and one worker per run. Only text input and text output cross the boundary.
globalThis.onmessage=async ({data:{source,input}})=>{
  let output='',expired=false,full=false
  const finish=(state,error='')=>postMessage({state,error,output})
  try{
    const mod=await newQuickJSWASMModuleFromVariant(newVariant(variant,{wasmBinary:wasm.buffer}))
    const vm=mod.newContext()
    const rt=vm.runtime
    rt.setMemoryLimit(16*1024*1024)
    rt.setMaxStackSize(512*1024)
    const deadline=performance.now()+2000
    rt.setInterruptHandler(()=>expired=performance.now()>=deadline)
    const write=vm.newFunction('write',arg=>{
      if(full||!arg||vm.typeof(arg)!=='string')return
      const line=vm.getString(arg)+'\n'
      const room=32768-output.length
      output+=line.slice(0,room)
      full=line.length>room
    })
    vm.setProp(vm.global,'__write',write)
    write.dispose()
    const stdin=vm.newString(input)
    vm.setProp(vm.global,'__stdin',stdin)
    stdin.dispose()
    const boot=vm.evalCode(`((write,stdin)=>{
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
      globalThis.prompt=(question)=>{if(question)log(question);return lines[index++]??null}
      globalThis.readline=()=>lines[index++]??null
    })(__write,__stdin)`,'setup.js',{type:'global'})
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
    const result=vm.evalCode(source,'main.js',{type:'global'})
    let error=''
    if(result.error){
      if(!expired)error=describe(result.error)
      result.error.dispose()
    }else{
      result.value.dispose()
      const jobs=rt.executePendingJobs()
      if(jobs.error){
        if(!expired)error=describe(jobs.error)
        jobs.error.dispose()
      }
    }
    if(full)output+='\n[Output truncated at 32,768 characters]'
    if(expired)return finish('Timed out','Stopped after 2 seconds. Check for an endless loop.')
    if(error)return finish('Error',error)
    vm.dispose()
    finish('Finished')
  }catch{
    finish('Stopped','The runtime could not finish. Check memory usage or reload the page.')
  }
}
