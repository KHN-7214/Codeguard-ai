const icons={save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-7h8v7',projects:'M2 5h8l2 3h10v12H2z',settings:'M4 7h5m4 0h7M4 17h9m4 0h3M9 5h4v4H9zM13 15h4v4h-4z',workspace:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',historyBtn:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',theme:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',upload:'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',run:'M6 3v18l15-9Z',source:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',copy:'M8 8h13v13H8zM4 16H3V3h13v1',download:'M12 3v13m-5-5 5 5 5-5M3 17v4h18v-4',clearBtn:'M3 6h18M9 6V3h6v3M5 6l2 15h10l2-15M10 10v7m4-7v7',results:'M2 12h5l4-9 4 18 3-9h4',Error:'M12 3a9 9 0 1 0 .01 0M12 8v5m0 3v.1',Warning:'M12 3 1 21h22ZM12 10v4m0 3v.1',Info:'M12 3a9 9 0 1 0 .01 0M12 11v5m0-9v.1',fix:'M5 19 17 7l2 2L7 21zM6 3v6M3 6h6M19 15v6m-3-3h6'}
const svg=k=>'<svg viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>'
for(let k in icons)document.getElementById(k)?.insertAdjacentHTML('afterbegin',svg(k))
const languages={JavaScript:'js',Python:'py',TypeScript:'ts',Java:'java',C:'c','C++':'cpp','C#':'cs',Go:'go',PHP:'php',JSON:'json'}
for(let k in languages)lang.add(new Option(k,k))
let issues=[],filter='All',saved=[],timer
const toast=s=>{notice.textContent=s;notice.hidden=false;clearTimeout(timer);timer=setTimeout(()=>notice.hidden=true,2300)}
const escapeHTML=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
function scan(src,L){
 let out=[],stack=[],py=L==='Python',js=/Script/.test(L),block=false
 src.split('\n').forEach((line,n)=>{
 const add=(type,title,msg,replacement)=>out.push({type,title,msg,n,replacement})
 let s=line.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`/g,m=>' '.repeat(m.length)).split(py?'#':'//')[0]
 if(!py)s=s.replace(/\/\*|\*\/|[^*/]+|[*/]/g,m=>{if(m==='/*')block=true;let r=block?' '.repeat(m.length):m;if(m==='*/')block=false;return r})
 const change=(re,to)=>line.slice(0,s.search(re))+line.slice(s.search(re)).replace(re,to)
 for(let c of s)if('([{'.includes(c))stack.push([c,n]);else if(')]}'.includes(c)&&stack.pop()?.[0]!=='([{'[')]}'.indexOf(c)])add('Error','Unexpected closing bracket','Check the matching opening bracket.')
 if(/\/\s*0(?![.\w])/.test(s))add('Error','Division by zero','Check the divisor before dividing. Use a nonzero value or handle zero separately.')
 if(js&&/\b(?:let|var|const)\s+\w+\s*=\s*;/.test(s))add('Error','Missing expression','Provide a value after the assignment operator.')
 if(!py&&L!=='Go'&&/\b(?:if|while)\s*\(\s*\w+\s*=(?!=|>)/.test(s))add('Error','Assignment in condition','This assigns a value. If you intended a comparison, use '+(js?'===':'==')+' instead.',change(/=(?!=|>)/,js?'===':'=='))
 if(js&&/(?<![=!=<>])(?:==|!=)(?!=)/.test(s))add('Warning','Loose equality comparison','Use strict equality to avoid unexpected type conversion.',change(/(?<![=!<>])(?:==|!=)(?!=)/,'$&='))
 if(js&&/\bvar\b/.test(s))add('Warning','Function-scoped variable','Consider let for block scope. Check any references outside this block.',change(/\bvar\b/,'let'))
 if(js&&/^\s*console\.log\(.*\);?\s*$/.test(s))add('Info','Debug logging','Remove this log before release if it is only used for debugging.','')
 if(py&&/^\s*(if|def|for|while|elif|else|class|try|except)\b.*[^:\s\\,]\s*$/.test(s)&&!s.includes(':'))add('Error','Missing colon','Python block headers end with a colon.',line.trimEnd()+':')
 if(py&&/\b(is|==)\s*None/.test(s)&&/==\s*None/.test(s))add('Warning','None comparison','Use identity comparison for None.',change(/==\s*None/,'is None'))
 if(/\b(if|while)\s*\([^)]*\)\s*;\s*$/.test(s))add('Warning','Empty control body','Check whether the trailing semicolon is intentional.')
 if(/\breturn\s+return\b/.test(s))add('Error','Repeated return','Remove the duplicate keyword.',change(/return\s+return/,'return'))
 })
 for(let [c,n] of stack)out.push({n,type:'Error',title:'Unclosed '+c,msg:'Add the matching closing bracket.'})
 if(L==='JSON')try{JSON.parse(src)}catch(e){out.push({n:Number(e.message.match(/line (\d+)/)?.[1]||1)-1,type:'Error',title:'Invalid JSON',msg:e.message})}
 return out
}
function pos(){let a=code.value.slice(0,code.selectionStart).split('\n');position.textContent='Ln '+a.length+', Col '+(a.at(-1).length+1)}
function sync(){paint.scrollTop=code.scrollTop;paint.scrollLeft=code.scrollLeft}
function draw(){
 let a=code.value.split('\n'),marks=new Map(issues.map(x=>[x.n,x.type]))
 lines.textContent=a.length+' lines'
 paint.innerHTML=a.map((l,i)=>'<div class="'+(marks.get(i)||'')+'"><i>'+(i+1)+'</i>'+escapeHTML(l).replace(/(\/\/.*|#.*)|("[^"]*"|'[^']*')|\b(function|const|let|var|if|else|return|for|while|def|class|public|int|void|import|in|new|true|false)\b|(\b\d+\b)|(\w+)(?=\()/g,(m,c,q,k,d)=>c?'<span style="color:var(--mut)">'+m+'</span>':q?'<small>'+m+'</small>':k?'<span>'+m+'</span>':d?'<u>'+m+'</u>':'<strong>'+m+'</strong>')+' </div>').join('')
 pos();sync()
}
function jump(n){let a=code.value.split('\n'),start=a.slice(0,n).join('\n').length+(n?1:0);code.focus();code.setSelectionRange(start,start+(a[n]?.length||0));code.scrollTop=Math.max(0,n*27-90)}
function show(){
 tabs.innerHTML=list.innerHTML=''
 for(let t of ['All','Error','Warning','Info']){
 let b=document.createElement('button');b.className=t+(filter===t?' chosen':'');b.innerHTML=(t==='All'?'':'<span class=dot></span>')+t+(['Error','Warning'].includes(t)?'s':'')+' '+issues.filter(x=>t==='All'||x.type===t).length;b.onclick=()=>{filter=t;show()};tabs.append(b)}
 for(let x of issues.filter(x=>filter==='All'||x.type===filter).slice(0,100)){
 let a=document.createElement('article');a.className=x.type;a.innerHTML='<div class=row>'+svg(x.type)+x.type+'<button class=end>Line '+(x.n+1)+' ↗</button></div><h3>'+escapeHTML(x.title)+'</h3><p>'+escapeHTML(x.msg)+'</p>';a.querySelector('button').onclick=()=>jump(x.n)
 if(x.replacement!==undefined){let b=document.createElement('button');b.innerHTML=svg('fix')+' Apply fix';b.title=x.replacement||'Remove log';b.onclick=()=>{let rows=code.value.split('\n');rows[x.n]=x.replacement;code.value=rows.join('\n');analyze();jump(x.n);toast('Fix applied · Previous code in History')};a.append(b)}
 list.append(a)}
 if(!list.children.length)list.innerHTML='<p>'+(issues.length?'No findings in this category.':'No issues found by the available checks. Run your tests to verify behavior.')+'</p>'
}
function analyze(){
 if(!code.value.trim()){dirty();return}
 issues=scan(code.value,lang.value);filter='All';statusText.textContent='✓ Complete';draw();show()
 if(saved[0]?.src!==code.value||saved[0]?.l!==lang.value)saved.unshift({src:code.value,l:lang.value,time:new Date().toLocaleTimeString()});saved.length=Math.min(saved.length,20)
}
function dirty(){issues=[];draw();tabs.innerHTML='';statusText.textContent='';list.innerHTML='<p>Choose a language and analyze your code for common mistakes.</p>'}
code.oninput=dirty;code.onscroll=sync;code.onkeyup=code.onclick=pos;lang.onchange=dirty;run.onclick=analyze
code.onkeydown=e=>{if(e.key==='Tab'){e.preventDefault();code.setRangeText('    ',code.selectionStart,code.selectionEnd,'end');dirty()}if(e.ctrlKey&&e.key==='Enter')analyze()}
workspace.onclick=()=>code.focus();theme.onclick=()=>document.body.classList.toggle('light')
clearBtn.onclick=()=>{code.value='';dirty();code.focus()}
copy.onclick=async()=>{try{await navigator.clipboard.writeText(code.value);toast('Copied')}catch{code.select();toast('Press Ctrl+C to copy')}}
download.onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([code.value]));a.download='code.'+languages[lang.value];a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
upload.onclick=()=>file.click();file.onchange=async()=>{let f=file.files[0];if(!f)return;file.value='';let l=Object.keys(languages).find(k=>languages[k]===f.name.split('.').pop().toLowerCase());if(!l||f.size>100000)return toast('Choose a supported source file under 100 KB');lang.value=l;code.value=await f.text();analyze()}
code.value=`// Calculate the final cart price
function calculateTotal(items, isMember) {
    let total = 0;

    for (const item of items) {
        total += item.price * item.quantity;
    }

    if (isMember = true) {
        total *= 0.9;
    }

    if (total == 0) {
        return "Empty cart";
    }

    console.log("Cart total:", total);
    return total;
}`
analyze()
const example=code.value
let snapshots=JSON.parse(localStorage.cgSnapshots||'[]')
const views={workspace:studio,projects:library,history:timeline,settings:prefs}
function route(){
 const key=Object.hasOwn(views,location.hash.slice(1))?location.hash.slice(1):'workspace'
 for(const [k,v] of Object.entries(views))v.hidden=k!==key
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===key))
 if(key==='projects')renderFiles(cards,snapshots,true)
 if(key==='history')renderFiles(logbook,saved,false)
 window.scrollTo(0,0)
}
document.querySelectorAll('nav button').forEach((b,i)=>{b.dataset.page=Object.keys(views)[i];b.onclick=()=>location.hash=b.dataset.page})
onhashchange=route
function openFile(x){
 code.value=x.src;lang.value=x.l;code.setSelectionRange(0,0);code.scrollTop=0;analyze();location.hash='workspace'
}
function renderFiles(container,files,persistent){
 container.replaceChildren()
 if(!files.length)container.innerHTML='<article><h3>No saved projects yet</h3><p>Open the workspace and choose Save to keep a copy of your code here.</p><button onclick="location.hash=\x27workspace\x27">Go to workspace →</button></article>'
 files.forEach((x,i)=>{
 let a=document.createElement('article')
 a.innerHTML='<div><em></em><h3></h3><p></p></div><div class=row><button>'+(persistent?'Open':'Restore')+' →</button></div>'
 a.querySelector('em').textContent=x.l
 a.querySelector('h3').textContent=x.name||x.src.trim().slice(0,50)
 a.querySelector('p').textContent=x.time+' · '+x.src.split('\n').length+' lines'
 a.querySelector('button').onclick=()=>openFile(x)
 if(persistent){let del=document.createElement('button');del.textContent='Delete';del.style.color='var(--red)';del.onclick=()=>{if(confirm('Delete this saved snapshot?')){snapshots.splice(i,1);localStorage.cgSnapshots=JSON.stringify(snapshots);route()}};a.lastChild.append(del)}
 container.append(a)
 })
}
newFile.onclick=()=>openFile({src:'',l:lang.value})
save.onclick=()=>{if(!code.value.trim())return toast('Enter some code first');projectName.value='';saveDialog.showModal()}
saveForm.onsubmit=e=>{e.preventDefault();if(!projectName.value.trim())return;let next=[{src:code.value,name:projectName.value.trim(),l:lang.value,time:new Date().toLocaleString()},...snapshots];try{localStorage.cgSnapshots=JSON.stringify(next);snapshots=next;saveDialog.close();location.hash='projects'}catch{saveDialog.close();toast('Browser storage full. Download a copy instead.')}}
theme.onclick=mode.onclick=()=>{localStorage.cgLight=document.body.classList.toggle('light')}
document.body.classList.toggle('light',localStorage.cgLight==='true')
size.onchange=()=>{localStorage.cgSize=size.value;document.body.style.setProperty('--size',size.value+'px')}
if(localStorage.cgSize){size.value=localStorage.cgSize;size.onchange()}
const endpoint=document.querySelector('meta[name=python-api]').content
if(endpoint){
 engine.textContent='Local rules run by default. Optional Python checks send the editor contents to '+endpoint
 const toggle=()=>deep.hidden=lang.value!=='Python'
 new MutationObserver(toggle).observe(paint,{childList:true});toggle()
 deep.onclick=async()=>{
 let src=code.value;if(!src.trim())return
 deep.disabled=true;statusText.textContent='Checking Python…'
 try{let r=await fetch(endpoint,{method:'POST',body:src,signal:AbortSignal.timeout(60000)})
 if(!r.ok)throw Error()
 let data=await r.json()
 if(code.value===src&&lang.value==='Python'){analyze();issues=data;draw();show();statusText.textContent='Python checks complete'}
 }catch{statusText.textContent='Python check failed';toast('Check connection and 100 KB limit')}finally{deep.disabled=false}
 }
}
code.setSelectionRange(0,0);pos();route()
