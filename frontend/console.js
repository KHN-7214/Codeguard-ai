(()=>{
  const byId=id=>document.getElementById(id)
  const panel=byId('outputPanel'),button=byId('executeJS'),status=byId('execState')
  const input=byId('stdin'),output=byId('stdout'),errors=byId('runtimeError')
  let worker=null,timer,started,active
  const runLabel=()=>active==='Python'?'▶ Run Python':'▶ Run JS' 
  function finish(state,error='',text=''){
    clearTimeout(timer)
    worker?.terminate()
    worker=null
    button.textContent=runLabel()
    output.dataset.result=text
    byId('runStats').textContent=started?Math.round(performance.now()-started)+' ms incl. startup · '+new TextEncoder().encode(text).length+' output bytes':''
    started=0
    window.showText()
    status.textContent=state
    output.textContent=text||(!error?(active==='Python'?'No output. Use print() to display a value.':'No output. Use console.log() to print a value.'):'')
    const hints={
      ZeroDivisionError:'Check the divisor before dividing.',
      NameError:'Define this name before using it and check its spelling.',
      ValueError:'Check whether your input matches the required format.',
      EOFError:'Put one line in Input for every input() call.',
      IndexError:'Use an index within the collection bounds.',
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
    if(!['Python','JavaScript'].includes(lang.value))return
    const source=code.value
    if(!source.trim())return finish('Ready','Enter some JavaScript first.')
    if(new TextEncoder().encode(source).length>100000)return finish('Too large','Use a script up to 100 KB.')
    if(input.value.length>131072)return finish('Too large','Use up to 131,072 input characters.')
    started=performance.now()
    window.showText()
    output.dataset.result=''
    errors.textContent=''
    byId('runStats').textContent=''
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
      current.postMessage({source,input:input.value,language:active})
    }catch{finish('Unavailable','This browser could not start the JavaScript worker.')}
  }
  window.syncConsole=language=>{
    if(active!==language){
      if(worker)finish('Stopped','Language changed.')
      active=language
      button.textContent=runLabel()
      byId('inputLabel').textContent=active==='Python'?'Input · one line per input()':'Input · readline() or readAll()'
      byId('limits').textContent=(active==='Python'?'Skulpt · Python 3 subset · 32 MiB':'QuickJS · 16 MiB')+' · 2 s · Local execution'
      if(panel.classList.contains('expanded'))byId('expandOutput').click()
      finish('Ready')
      output.textContent=''
    }
    const enabled=['Python','JavaScript'].includes(language)
    button.hidden=byId('toggleConsole').hidden=!enabled
    if(!enabled){
      if(worker)finish('Stopped','Language changed.')
      panel.hidden=true
      byId('toggleConsole').setAttribute('aria-expanded','false')
    }
  }
  window.syncConsole(lang.value)
})()
