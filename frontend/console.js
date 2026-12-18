(()=>{
  const byId=id=>document.getElementById(id)
  const panel=byId('outputPanel'),button=byId('executeJS'),status=byId('execState')
  const input=byId('stdin'),output=byId('stdout'),errors=byId('runtimeError')
  const links=document.createElement('div')
  links.className='debugLinks'
  errors.after(links)
  let executedSource=''
  function debugLinks(error){
    links.replaceChildren()
    if(!error||!executedSource)return
    const snapshot=executedSource
    const rows=snapshot.split('\n')
    function action(label,fn){
      const btn=document.createElement('button')
      btn.textContent=label
      btn.onclick=()=>{
        if(code.value!==snapshot){links.textContent='Code changed. Run again to update the error location.';return}
        if(panel.classList.contains('expanded'))byId('expandOutput').click()
        fn()
      }
      links.append(btn)
    }
    // Transpiled TypeScript stack lines may refer to generated JavaScript.
    const pattern=active==='JavaScript'?/main\.js:(\d+)/g:active==='Python'?/\bline\s+(\d+)/gi:null
    const seen=new Set()
    if(pattern)for(const match of error.matchAll(pattern)){
      const n=Number(match[1])
      if(n<1||n>rows.length||seen.has(n))continue
      seen.add(n)
      action('Go to line '+n,()=>{code.jump(n-1);byId('editorHost').scrollIntoView({block:'center'})})
      if(seen.size===5)break
    }
    action('Analyze code',()=>byId('run').click())
  }
  let worker=null,timer,started,active
  const again=byId('runAgain'),inputHintNode=byId('inputHint'),answer=byId('answerText')
  const live=byId('liveEnabled'),canAsk=window.crossOriginIsolated===true && typeof SharedArrayBuffer==='function'
  let channel,waiting=false,pauseStart=0,budget=5000,armedAt=0
  function focusInput(){
    open()
    const target=waiting?answer:input
    panel.scrollTop=0
    target.focus({preventScroll:true})
    panel.scrollIntoView({block:'nearest'})
    target.scrollIntoView?.({block:'nearest'})
  }
  function waitMode(on){
    waiting=on
    byId('normalInput').hidden=on
    byId('liveBox').hidden=!on
  }
  function arm(){
    armedAt=performance.now()
    timer=setTimeout(()=>{
      finish('Timed out','Execution time limit reached.')
      window.recordExecution(executedSource,active,'Timed out','Execution time limit reached.','Check loop conditions and try a smaller input.')
    },Math.max(0,budget))
  }
  function send(end){
    if(!worker||!channel||!waiting)return
    clearTimeout(timer)
    const data=new TextEncoder().encode(answer.value)
    const state=new Int32Array(channel,0,2)
    new Uint8Array(channel,8).set(data)
    Atomics.store(state,1,end?-1:data.length)
    started+=performance.now()-pauseStart
    waitMode(false)
    status.textContent='Running…'
    arm()
    Atomics.store(state,0,1)
    Atomics.notify(state,0)
  }
  byId('answerForm').onsubmit=e=>{e.preventDefault();send(false)}
  byId('endInput').onclick=()=>send(true)
  byId('editInput').onclick=focusInput
  again.onclick=()=>button.click()
  input.onkeydown=e=>{
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!worker){e.preventDefault();button.click()}
  }
  const isNative=()=>active==='C'||active==='C++'
  const supported=['TypeScript','Python','JavaScript','C','C++']
  const extensions={Java:'java','C#':'cs',Go:'go',PHP:'php'}
  const runLabel=()=>active==='JSON'?'✓ Validate JSON':'▶ Run '+(active==='JavaScript'?'JS':active)
  const examples={
    Java:'import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        System.out.println(sc.nextInt() + sc.nextInt());\n    }\n}',
    'C#':'using System;\nclass Program {\n    static void Main() {\n        var parts = Console.ReadLine().Split();\n        Console.WriteLine(int.Parse(parts[0]) + int.Parse(parts[1]));\n    }\n}',
    Go:'package main\nimport "fmt"\nfunc main() {\n    var a, b int\n    fmt.Scan(&a, &b)\n    fmt.Println(a + b)\n}',
    PHP:'<?php\n$values = preg_split("/\\\\s+/", trim(fgets(STDIN)));\necho (int)$values[0] + (int)$values[1];',
    Python:'a, b = map(int, input().split())\nprint(a + b)',
    JavaScript:'const [a, b] = readline().split(" ").map(Number);\nconsole.log(a + b);',
    TypeScript:'const values: number[] = readline().split(" ").map(Number);\nconsole.log(values[0] + values[1]);',
    JSON:'[{"month":"Jan","sales":12},{"month":"Feb","sales":25},{"month":"Mar","sales":18}]',
    C:String.raw`#include <stdio.h>

int main(void) {
    int a, b;
    scanf("%d %d", &a, &b);
    printf("Sum = %d\n", a + b);
    printf("Product = %d\n", a * b);
    return 0;
}`,
    'C++':`#include <iostream>

int main() {
    int a, b;
    std::cin >> a >> b;
    std::cout << "Sum = " << a + b << std::endl;
    std::cout << "Product = " << a * b << std::endl;
    return 0;
}`
  }
  const visualExample= document.createElement('button')
  visualExample.id='chartExample'
  visualExample.textContent='Chart example'
  byId('loadNative').after(visualExample)
  const plotExamples={
    Python:'print("@chart line")\nfor value in input().split():\n    print(int(value))',
    JavaScript:'console.log("@chart line");\nconsole.log(readline());',
    TypeScript:'const values: string = readline();\nconsole.log("@chart line");\nconsole.log(values);',
    Java:'import java.util.Scanner;\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("@chart line");\n        System.out.println(new Scanner(System.in).nextLine());\n    }\n}',
    'C#':'using System;\nclass Program {\n    static void Main() {\n        Console.WriteLine("@chart line");\n        Console.WriteLine(Console.ReadLine());\n    }\n}',
    Go:'package main\nimport ("fmt"; "os"; "bufio")\nfunc main() {\n    s := bufio.NewScanner(os.Stdin)\n    fmt.Println("@chart line")\n    if s.Scan() { fmt.Println(s.Text()) }\n}',
    PHP:'<?php\necho "@chart line\\n";\necho fgets(STDIN);',
    C:'#include <stdio.h>\nint main() {\n    int n;\n    printf("@chart line\\n");\n    for (int i = 0; i < 5; i++) {\n        scanf("%d", &n);\n        printf("%d\\n", n);\n    }\n    return 0;\n}',
    'C++':'#include <iostream>\nint main() {\n    int n;\n    std::cout << "@chart line" << std::endl;\n    for (int i = 0; i < 5; i++) {\n        std::cin >> n;\n        std::cout << n << std::endl;\n    }\n    return 0;\n}',
    JSON:'{\n  "chart": "line",\n  "data": [7, 3, 9, 2, 6]\n}'
  }
  visualExample.onclick=()=>{
    if(worker)return
    if((code.value||input.value)&&!confirm('Replace editor and input with the chart example? Undo restores the previous code.'))return
    code.replace(plotExamples[active])
    dirty()
    input.value=active==='JSON'?'':'7 3 9 2 6'
    byId('clearOutput').click()
    open()
    button.click()
  }
  byId('loadNative').onclick=()=>{
    if(worker)return
    if((code.value||input.value)&&!confirm('Replace the editor contents and console input with the example?'))return
    code.replace(examples[active])
    dirty()
    input.value=active==='JSON'?'':'10 20'
    byId('clearOutput').click()
    open()
  }
  function finish(state,error='',text=''){
    clearTimeout(timer)
    worker?.terminate()
    worker=null
    channel=null
    waitMode(false)
    again.textContent=active==='JSON'?'Validate again':'Run again'
    inputHintNode.hidden=true
    button.textContent=runLabel()
    output.dataset.result=text
    byId('runStats').textContent=started?Math.round(performance.now()-started)+' ms incl. startup · '+new TextEncoder().encode(text).length+' output bytes':''
    started=0
    window.showText()
    status.textContent=state
    output.textContent=text||(!error?(extensions[active]?'Program finished without printing output.':isNative()?'No output. Use printf or cout to print a result.':active==='Python'?'No output. Use print() to display a value.':'No output. Use console.log() to print a value.'):'')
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
    if(!error&&text)window.plotResult?.()
    debugLinks(state==='Error'&&!['Input required','EOFError'].includes(kind)?error:'')
    output.scrollTop=0
    byId('textView').scrollTop=0
    if(kind==='Input required'||kind==='EOFError'){
      inputHintNode.textContent='Add the missing input here, then press Ctrl + Enter or Run again.'
      inputHintNode.hidden=false
      status.textContent='Needs input'
      focusInput()
    }
  }
  function open(){
    panel.hidden=false
    byId('toggleConsole').setAttribute('aria-expanded','true')
  }
  byId('toggleConsole').onclick=()=>{
    if(panel.hidden)return focusInput()
    panel.hidden=true
    byId('toggleConsole').setAttribute('aria-expanded','false')
  }
  byId('clearOutput').onclick=()=>{
    if(worker)return
    finish('Ready')
    output.textContent=''
  }
  button.onclick=async()=>{
    open()
    panel.scrollIntoView({block:'nearest'})
    if(worker)return finish('Stopped','Run cancelled.')

    links.replaceChildren()
    const source=executedSource=code.value
    if(!source.trim())return finish('Ready','Enter some '+active+' first.')
    if(new TextEncoder().encode(source).length>100000)return finish('Too large','Use a script up to 100 KB.')
    if(input.value.length>131072)return finish('Too large','Use up to 131,072 input characters.')
    inputHintNode.hidden=true
    again.textContent='Stop'
    budget=5000
    started=performance.now()
    window.showText()
    output.dataset.result=''
    errors.textContent=''
    byId('runStats').textContent=''
    status.textContent='Running…'
    button.textContent='■ Stop'
    output.textContent=''
    errors.hidden=true
    if(active==='JSON'){
      try{finish('Valid JSON','',JSON.stringify(JSON.parse(source),null,2))}
      catch(e){finish('Invalid JSON',e.message)}
      analyze()
      return
    }
    if(extensions[active]){
      const language=active,controller=new AbortController()
      const task={terminate:()=>controller.abort()}
      worker=task
      timer=setTimeout(()=>{if(worker===task)finish('Unavailable','Local runner timed out. Check Docker Desktop.')},55000)
      try{
        if(location.hostname!=='127.0.0.1')throw Error('Use the local launcher for Docker execution.')
        const className=source.match(/\bpublic\s+(?:final\s+)?class\s+([A-Za-z_]\w*)/)?.[1]||source.match(/\bclass\s+([A-Za-z_]\w*)/)?.[1]||'Main'
        const entry=(language==='Java'?className:'main')+'.'+extensions[language]
        const response=await fetch('/api/lab',{method:'POST',headers:{'Content-Type':'application/json','X-CodeGuard':'local'},signal:controller.signal,body:JSON.stringify({action:'run',language,entry,files:{[entry]:source},input:input.value})})
        const data=await response.json()
        if(worker!==task)return
        if(!response.ok)throw Error(data.detail||'Local runner unavailable.')
        const failure=data.error||''
        const diagnostic=failure?[data.output,failure].filter(Boolean).join('\n'):''
        const state=failure?'Error':'Finished'
        finish(state,failure,data.output||'')
        window.recordExecution(source,language,state,diagnostic,'Check the highlighted line and compiler message, then run again.')
      }catch(e){
        if(worker===task)finish('Unavailable',e.message+' Start Docker Desktop and check that codeguard-lab:1 is installed.')
      }
      return
    }
    try{
      const current=new Worker('runner.js',{type:'module'})
      worker=current
      current.onmessage=({data})=>{
        if(worker!==current)return
        if(data.state==='Waiting'&&channel){
          clearTimeout(timer)
          pauseStart=performance.now()
          budget-=pauseStart-armedAt
          status.textContent='Waiting for input'
          waitMode(true)
          answer.value=''
          byId('question').textContent=data.output.trimEnd().split('\n').pop()?.slice(-150)||'Input requested'
          output.textContent=data.output
          output.dataset.result=data.output
          focusInput()
          timer=setTimeout(()=>finish('Stopped','Input timed out after two minutes.',data.output),120000)
          return
        }
        finish(data.state,data.error,data.output)
        window.recordExecution(source,active,data.state,data.error||'',errors.textContent.split('Tip: ')[1])
      }
      current.onerror=()=>{if(worker===current)finish('Unavailable','Restart start.cmd and refresh to load the runtime.')}
      channel=canAsk&&!isNative()&&live.checked?new SharedArrayBuffer(8+16384):null
      arm()
      current.postMessage({source,input:input.value,language:active,channel})
    }catch{finish('Unavailable','This browser could not start the execution worker.')}
  }
  window.syncConsole=language=>{
    if(active!==language){
      if(worker)finish('Stopped','Language changed.')
      active=language
      byId('liveOption').hidden=!canAsk||isNative()
      live.checked=active==='Python' 
      button.textContent=runLabel()
      byId('loadNative').hidden=false
      byId('inputLabel').textContent=isNative()?'Input · separate values with spaces or new lines':active==='Python'?'Input · one line per input()':'Input · readline() or readAll()'
      byId('limits').textContent=(isNative()?'JSCPP · '+active+' subset · 32 MiB':active==='Python'?'Skulpt · Python 3 subset · 32 MiB':'QuickJS · 16 MiB')+' · 2 s · Local execution'
      if(panel.classList.contains('expanded'))byId('expandOutput').click()
      finish('Ready')
      output.textContent=''
    }
    const enabled=supported.includes(language)
    button.hidden=byId('toggleConsole').hidden=again.hidden=false
    byId('liveOption').hidden=!enabled||!canAsk||isNative()
    if(!enabled){
      byId('limits').textContent=active==='JSON'?'JSON data · Validate, format and visualize':'Local Docker · codeguard-lab:1 · 45 s maximum'
      byId('inputLabel').textContent=active==='JSON'?'Optional data for charts':'Program input · standard input'
    }
  }
  window.syncConsole(lang.value)
  open()
})()

/* Project Lab diagnostics. Only navigate to files in the current project.
   Compiler output is untrusted plain text. Never open paths or URLs from it. */
;(()=>{
  const el=id=>document.getElementById(id)
  const lab=el('localLab'),files=el('labFiles'),editor=el('labCode'),result=el('labResult')
  if(!lab||!files||!editor||!result)return
  const nav=document.createElement('div')
  nav.className='labRow'
  nav.id='errorLocations'
  nav.setAttribute('aria-label','Reported source locations')
  nav.setAttribute('role','group')
  nav.hidden=true
  let watching=false
  function reset(){
    watching=false
    nav.hidden=true
    nav.replaceChildren()
  }
  lab.addEventListener('click',event=>{
    const action=event.target.closest('[data-lab]')
    if(!action)return
    reset()
    watching=['run','trace'].includes(action.dataset.lab)
  },true)
  editor.addEventListener('input',reset)
  new MutationObserver(reset).observe(files,{childList:true})
  function locate(name,line){
    if(!Array.from(files.options).some(o=>o.value===name))return reset()
    if(files.value!==name){
      files.value=name
      files.dispatchEvent(new Event('change',{bubbles:true}))
    }
    const rows=editor.value.split('\n')
    if(line>rows.length){
      nav.textContent='Line unavailable. Run again to refresh locations.'
      return
    }
    const start=rows.slice(0,line-1).reduce((n,row)=>n+row.length+1,0)
    editor.focus({preventScroll:true})
    editor.setSelectionRange(start,start+rows[line-1].length)
    const height=parseFloat(getComputedStyle(editor).lineHeight)||20
    editor.scrollTop=Math.max(0,(line-1)*height-editor.clientHeight/2)
    editor.scrollLeft=0
    editor.scrollIntoView({block:'center'})
  }
  new MutationObserver(()=>{
    nav.replaceChildren()
    nav.hidden=true
    if(!watching||!result.textContent)return
    watching=false
    const names=Array.from(files.options,o=>o.value)
    const seen=new Set()
    // GCC, javac, Java stacks, Node, Go, PHP, Python, tsc and Roslyn.
    const pattern=/(?:^|[\s("'\/])([\w.-]+(?:\/[\w.-]+)*\.(?:cpp|cs|java|js|ts|py|c|go|php|h|hpp))(?::|\(|", line | on line |:line )(\d+)\b/gm
    for(const match of result.textContent.slice(0,100000).matchAll(pattern)){
      const path=match[1],line=Number(match[2])
      const choices=names.filter(n=>path===n||path.endsWith('/'+n))
      if(!line||choices.length!==1)continue
      const name=choices[0],label=name+':'+line
      if(seen.has(label))continue
      if(!seen.size){
        const title=document.createElement('strong')
        title.textContent='Go to source'
        nav.append(title)
      }
      seen.add(label)
      const link=document.createElement('button')
      link.type='button'
      link.textContent=label
      link.onclick=()=>locate(name,line)
      nav.append(link)
      if(seen.size===10)break
    }
    if(seen.size){result.before(nav);nav.hidden=false}
  }).observe(result,{childList:true,characterData:true,subtree:true})
})()
