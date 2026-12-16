(()=>{
  const byId=id=>document.getElementById(id)
  const panel=byId('outputPanel'),button=byId('executeJS'),status=byId('execState')
  const input=byId('stdin'),output=byId('stdout'),errors=byId('runtimeError')
  let worker=null,timer
  function finish(state,error='',text=''){
    clearTimeout(timer)
    worker?.terminate()
    worker=null
    button.textContent='▶ Run JS'
    status.textContent=state
    output.textContent=text||(!error?'No output. Use console.log() to print a value.':'')
    const hints={
      ReferenceError:'Check spelling and scope. Declare the name before using it.',
      SyntaxError:'Check brackets, quotes and operators. Analyze code can help locate the issue.',
      TypeError:'Check the value and its type before reading a property or calling a function.',
      RangeError:'Check numeric limits, array sizes and recursion depth.'
    }
    const kind=error.split(':',1)[0]
    const hint=Object.hasOwn(hints,kind)?hints[kind]:''
    errors.textContent=hint?error+'\n\nTip: '+hint:error
    errors.hidden=!error
  }
  function open(){
    panel.hidden=false
    byId('toggleConsole').setAttribute('aria-expanded','true')
  }
  byId('toggleConsole').onclick=()=>{
    if(panel.hidden)return open()
    panel.hidden=true
    byId('toggleConsole').setAttribute('aria-expanded','false')
  }
  byId('clearOutput').onclick=()=>{
    if(worker)return
    finish('Ready')
    output.textContent=''
  }
  button.onclick=()=>{
    open()
    if(worker)return finish('Stopped','Run cancelled.')
    if(lang.value!=='JavaScript')return
    const source=code.value
    if(!source.trim())return finish('Ready','Enter some JavaScript first.')
    if(new TextEncoder().encode(source).length>100000)return finish('Too large','Use a script up to 100 KB.')
    status.textContent='Running…'
    button.textContent='■ Stop'
    output.textContent=''
    errors.hidden=true
    try{
      const current=new Worker('runner.js',{type:'module'})
      worker=current
      current.onmessage=({data})=>{
        if(worker===current)finish(data.state,data.error,data.output)
      }
      current.onerror=()=>{if(worker===current)finish('Unavailable','Restart start.cmd and refresh to load the runtime.')}
      timer=setTimeout(()=>finish('Timed out','Worker stopped after 5 seconds including startup.'),5000)
      current.postMessage({source,input:input.value})
    }catch{finish('Unavailable','This browser could not start the JavaScript worker.')}
  }
  window.syncConsole=language=>{
    const enabled=language==='JavaScript'
    button.hidden=byId('toggleConsole').hidden=!enabled
    if(!enabled){
      if(worker)finish('Stopped','Language changed.')
      panel.hidden=true
      byId('toggleConsole').setAttribute('aria-expanded','false')
    }
  }
  window.syncConsole(lang.value)
})()
