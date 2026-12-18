/* Structured program output and independently computed algorithm replay.
 * No dynamic evaluation, network calls, or interpretation of arbitrary program source.
 */
(()=>{
 const modes=['array','stack','queue','linked-list','binary-tree','bst','avl','heap','bubble-sort','insertion-sort','linear-search','binary-search','graph','bfs','dfs','dijkstra','matrix','lcs','recursion','fibonacci','histogram','scatter','line','statistics']
 const fail=message=>{throw Error(message)}
 const finite=x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e12
 const numberList=(v,max=32)=>Array.isArray(v)&&v.length>0&&v.length<=max&&v.every(finite)?v.slice():fail('Provide 1–'+max+' finite numbers (magnitude at most 10¹²).')
 const label=x=>(typeof x==='string'||finite(x))&&String(x).length<=32?String(x):fail('Use text or number labels up to 32 characters.')
 const copy=x=>JSON.parse(JSON.stringify(x))
 function descriptor(raw,mode='array'){
  raw=raw.trim()
  const request=raw.match(/^@viz\s+([a-z-]+)\s*\r?\n([\s\S]+)$/)
  if(request)return {visualization:request[1],data:JSON.parse(request[2])}
  if(raw.startsWith('{')||raw.startsWith('[')){
   const value=JSON.parse(raw)
   return value&&typeof value==='object'&&!Array.isArray(value)&&value.visualization?value:{visualization:mode,data:value}
  }
  if(!raw)fail('No input or output data.')
  const data=raw.split(/[\s,]+/).map(v=>Number.isFinite(Number(v))?Number(v):v)
  return {visualization:mode,data}
 }
 function isRequest(raw){
  if(/^\s*@viz\s/.test(raw))return true
  if(/^\s*\{/.test(raw))try{return typeof JSON.parse(raw).visualization==='string'}catch{}
  return false
 }
 function model(spec){
  const mode=spec.visualization,d=spec.data,frames=[]
  if(!modes.includes(mode))fail('Unsupported visualization. Choose a supported type.')
  const emit=(note,state)=>{if(frames.length>=600)fail('Too many replay events; use smaller data.');frames.push({note,...copy(state)})}
  const cells=(items,active=[])=>({kind:'cells',items:items.map(String),active})
  if(['array','stack','queue','linked-list'].includes(mode)){
   if(!Array.isArray(d)||d.length>32)fail('Use an array with at most 32 entries.')
   const items=[]
   emit('Initial structure.',cells(items))
   d.forEach(v=>{
    if(v&&typeof v==='object'&&v.op==='remove'){
     if(mode==='array')fail('Use plain array values.')
     const removed=mode==='stack'?items.pop():items.shift()
     emit(removed===undefined?'Nothing to remove.':'Removed '+removed+'.',cells(items))
    }else{
     const vLabel=label(v&&typeof v==='object'&&v.op==='add'?v.value:v)
     items.push(vLabel);emit('Added '+vLabel+'.',cells(items,[items.length-1]))
    }
   })
  }else if(['bubble-sort','insertion-sort','linear-search','binary-search'].includes(mode)){
   const a=numberList(Array.isArray(d)?d:d?.values,32)
   const state=(active=[])=>({kind:'bars',items:a.slice(),active})
   emit('Original values.',state())
   if(mode==='bubble-sort'||mode==='insertion-sort'){
    const swap=(i,j)=>{[a[i],a[j]]=[a[j],a[i]];emit('Swap indices '+i+' and '+j+'.',state([i,j]))}
    if(mode==='bubble-sort'){
     for(let i=a.length-1;i>0;i--){let changed=false;for(let j=0;j<i;j++)if(a[j]>a[j+1]){swap(j,j+1);changed=true}if(!changed)break}
    }else for(let i=1;i<a.length;i++)for(let j=i;j>0&&a[j-1]>a[j];j--)swap(j-1,j)
    emit('Sorted ascending.',state())
   }else{
    const target=d?.target
    if(!finite(target))fail('Search requires {"values":[...],"target":number}.')
    let found=-1
    if(mode==='linear-search'){
     for(let i=0;i<a.length;i++){emit('Compare index '+i+' with target '+target+'.',state([i]));if(a[i]===target){found=i;break}}
    }else{
     if(a.some((v,i)=>i&&a[i-1]>v))fail('Binary search requires sorted values.')
     let left=0,right=a.length-1
     while(left<=right){const mid=Math.floor((left+right)/2);emit('Range ['+left+', '+right+']; compare index '+mid+'.',state([mid]));if(a[mid]===target){found=mid;break}if(a[mid]<target)left=mid+1;else right=mid-1}
    }
    emit(found<0?'Target not found.':'Target found at zero-based index '+found+'.',state(found<0?[]:[found]))
   }
  }else if(['binary-tree','bst','avl','heap'].includes(mode)){
   const vals=numberList(d,24)
   let root=null,id=0
   const h=n=>n?n.h:0
   const update=n=>{n.h=1+Math.max(h(n.left),h(n.right));return n}
   const rotateRight=y=>{const x=y.left;y.left=x.right;x.right=update(y);return update(x)}
   const rotateLeft=x=>{const y=x.right;x.right=y.left;y.left=update(x);return update(y)}
   const make=v=>({id:id++,v,h:1,left:null,right:null})
   let rotations=0
   function insert(n,v){
    if(!n)return make(v)
    if(v===n.v)return n
    if(v<n.v)n.left=insert(n.left,v);else n.right=insert(n.right,v)
    update(n)
    if(mode!=='avl')return n
    const balance=h(n.left)-h(n.right)
    if(balance>1){if(v>n.left.v){n.left=rotateLeft(n.left);rotations++}rotations++;return rotateRight(n)}
    if(balance< -1){if(v<n.right.v){n.right=rotateRight(n.right);rotations++}rotations++;return rotateLeft(n)}
    return n
   }
   function treeState(n){
    const nodes=[],edges=[];let rank=0
    function walk(t,depth){if(!t)return;walk(t.left,depth+1);nodes.push({id:t.id,label:String(t.v),x:rank++,y:depth});for(const child of [t.left,t.right])if(child)edges.push({from:t.id,to:child.id});walk(t.right,depth+1)}
    walk(n,0);return {kind:'network',nodes,edges,layout:'tree'}
   }
   if(mode==='heap'||mode==='binary-tree'){
    const a=[]
    for(const v of vals){
     a.push(v)
     if(mode==='heap')for(let j=a.length-1;j>0;){const p=(j-1)>>1;if(a[p]>=a[j])break;[a[p],a[j]]=[a[j],a[p]];j=p}
     const tree=a.map((v,i)=>({id:i,v,h:1,left:null,right:null}))
     tree.forEach((n,i)=>{n.left=tree[2*i+1]||null;n.right=tree[2*i+2]||null})
     emit('Insert '+v+(mode==='heap'?' and restore max-heap order.':'.'),treeState(tree[0]))
    }
   }else{
    for(const v of vals){const before=rotations,old=id;root=insert(root,v);emit(id===old?'Duplicate '+v+' ignored.':'Insert '+v+(rotations>before?'; '+(rotations-before)+' AVL rotation(s).':'.'),treeState(root))}
   }
  }else if(['graph','bfs','dfs','dijkstra'].includes(mode)){
   if(!d||!Array.isArray(d.nodes)||!Array.isArray(d.edges)||!d.nodes.length||d.nodes.length>16||d.edges.length>40)fail('Use {"nodes":["A","B"],"edges":[["A","B",1]],"start":"A","target":"B","directed":false}.')
   const names=d.nodes.map(label)
   if(new Set(names).size!==names.length)fail('Node names must be unique.')
   const directed=d.directed===true
   const adj=names.map(()=>[]),edges=[]
   for(const e of d.edges){
    if(!Array.isArray(e)||e.length<2||e.length>3)fail('Each edge needs source, destination and optional weight.')
    const a=names.indexOf(label(e[0])),b=names.indexOf(label(e[1])),w=e[2]??1
    if(a<0||b<0||a===b||!finite(w)||adj[a].some(x=>x.to===b))fail('Invalid or duplicate edge.')
    if(mode==='dijkstra'&&w<0)fail('Dijkstra requires nonnegative weights.')
    adj[a].push({to:b,w});if(!directed)adj[b].push({to:a,w})
    edges.push({from:a,to:b,label:String(w),directed})
   }
   const nodes=names.map((label,id)=>({id,label,x:Math.sin(id*2*Math.PI/names.length),y:-Math.cos(id*2*Math.PI/names.length)}))
   const state=(active=[],order=[],distance=[],path=[])=>({kind:'network',nodes,edges,layout:'circle',active,order:order.map(i=>names[i]),distances:distance.map((n,i)=>[names[i],Number.isFinite(n)?n:'∞']),path})
   if(mode==='graph')emit('Graph from supplied data.',state())
   else{
    const start=names.indexOf(label(d.start??names[0]))
    if(start<0)fail('Start node does not exist.')
    const visited=new Set(),order=[],pending=[start]
    if(mode==='bfs'||mode==='dfs'){
     emit('Start at '+names[start]+'.',state([start]))
     while(pending.length){const n=pending.shift();if(visited.has(n))continue;visited.add(n);order.push(n);const children=adj[n].map(e=>e.to).filter(x=>!visited.has(x));if(mode==='bfs')pending.push(...children);else pending.unshift(...children);emit('Visit '+names[n]+'.',state([n],order))}
     emit('Traversal order: '+order.map(i=>names[i]).join(' → ')+'.',state([],order))
    }else{
     const dist=names.map(()=>Infinity),parents=names.map(()=>-1);dist[start]=0
     emit('Distance to start is zero.',state([start],[],dist))
     while(true){
      let n=-1;for(let i=0;i<names.length;i++)if(!visited.has(i)&&Number.isFinite(dist[i])&&(n<0||dist[i]<dist[n]))n=i
      if(n<0)break;visited.add(n);order.push(n)
      for(const e of adj[n])if(dist[n]+e.w<dist[e.to]){dist[e.to]=dist[n]+e.w;parents[e.to]=n;emit('Relax '+names[n]+' → '+names[e.to]+'.',state([n,e.to],order,dist))}
      emit('Finalized '+names[n]+'.',state([n],order,dist))
     }
     const target=d.target==null?-1:names.indexOf(label(d.target))
     if(d.target!=null&&target<0)fail('Target node does not exist.')
     const path=[]
     if(target>=0&&Number.isFinite(dist[target]))for(let n=target;n>=0;n=parents[n])path.unshift(n)
     emit(target<0?'Final shortest distances.':path.length?'Shortest distance '+dist[target]+' · '+path.map(n=>names[n]).join(' → '):'Target unreachable.',state([],order,dist,path))
    }
   }
  }else if(mode==='matrix'||mode==='lcs'){
   if(mode==='matrix'){
    if(!Array.isArray(d)||!d.length||d.length>20||!Array.isArray(d[0])||!d[0].length||d[0].length>20||d.some(row=>!Array.isArray(row)||row.length!==d[0].length||row.some(x=>!finite(x))))fail('Provide a rectangular numeric matrix up to 20×20.')
    emit('Matrix from program data.',{kind:'matrix',matrix:d})
   }else{
    if(typeof d?.a!=='string'||typeof d?.b!=='string'||d.a.length>18||d.b.length>18)fail('LCS requires {"a":"ABCBDAB","b":"BDCABA"} with strings up to 18 characters.')
    const a=Array.from(d.a),b=Array.from(d.b),table=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0))
    const state=active=>({kind:'matrix',matrix:table,rowLabels:['∅',...a],colLabels:['∅',...b],cell:active})
    emit('Initialize LCS table to zero.',state())
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
     table[i][j]=a[i-1]===b[j-1]?1+table[i-1][j-1]:Math.max(table[i-1][j],table[i][j-1])
     emit('Fill ('+i+', '+j+') = '+table[i][j]+'.',state([i,j]))
    }
    emit('LCS length = '+table[a.length][b.length]+'.',state())
   }
  }else if(mode==='recursion'||mode==='fibonacci'){
   if(mode==='recursion'){
    if(!Array.isArray(d)||d.length>64||!d.length)fail('Supply 1–64 recorded stack arrays.')
    d.forEach((stack,i)=>{if(!Array.isArray(stack)||stack.length>16)fail('Each frame must be a stack up to 16 labels.');emit('Recorded stack '+(i+1)+'.',{kind:'cells',items:stack.map(label),active:[stack.length-1]})})
   }else{
    if(!Number.isInteger(d)||d<0||d>6)fail('Fibonacci recursion tree accepts an integer 0–6.')
    const nodes=[],edges=[],stack=[]
    const state=active=>({kind:'network',nodes,edges,layout:'tree',active,stack:stack.map(id=>nodes[id].label)})
    function fib(n,parent=-1){
     const id=nodes.length,depth=stack.length
     nodes.push({id,label:'f('+n+')',x:id,y:depth});if(parent>=0)edges.push({from:parent,to:id})
     stack.push(id);emit('Enter fib('+n+').',state([id]))
     const v=n<2?n:fib(n-1,id)+fib(n-2,id)
     emit('Return '+v+' from fib('+n+').',state([id]));stack.pop();return v
    }
    const result=fib(d);emit('Fibonacci result = '+result+'.',state([]))
   }
  }else if(mode==='scatter'||mode==='line'){
   const points=Array.isArray(d)&&d.every(x=>finite(x))?numberList(d,250).map((y,x)=>[x,y]):d
   if(!Array.isArray(points)||!points.length||points.length>250||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(finite)))fail('Use up to 250 numeric [x,y] pairs or a list of y values.')
   emit('Plot of emitted samples.',{kind:'plot',points,connected:mode==='line'})
  }else{
   const a=numberList(d,250),sorted=a.slice().sort((x,y)=>x-y),mean=a.reduce((x,y)=>x+y,0)/a.length
   const median=(sorted[(a.length-1)>>1]+sorted[a.length>>1])/2
   const sd=Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/a.length)
   const stats={count:a.length,min:sorted[0],max:sorted.at(-1),mean,median,populationSD:sd}
   if(mode==='statistics')emit('Descriptive statistics from emitted data.',{kind:'stats',stats})
   else{
    const min=stats.min,max=stats.max,bins=Math.min(10,Math.ceil(Math.sqrt(a.length))),width=max===min?1:(max-min)/bins
    const counts=Array(max===min?1:bins).fill(0)
    a.forEach(v=>counts[Math.min(counts.length-1,Math.floor((v-min)/width))]++)
    emit('Histogram · '+counts.length+' equal-width bins; final bin includes maximum.',{kind:'bars',items:counts,labels:counts.map((_,i)=>Number((min+i*width).toPrecision(4))+'–'+Number((min+(i+1)*width).toPrecision(4))),stats})
   }
  }
  return frames
 }
 globalThis.cgVisualModel={modes,model,descriptor,isRequest}
 if(typeof document==='undefined')return
 const el=id=>document.getElementById(id),node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
 const button=(id,text,fn)=>{const b=node('button',text);b.id=id;b.type='button';b.onclick=fn;return b}
 const panel=el('outputPanel'),box=node('div');box.id='structuredVisual';box.hidden=true
 const toolbar=node('div');toolbar.className='row'
 const mode=node('select');mode.id='structuredKind';mode.setAttribute('aria-label','Visualization type');modes.forEach(m=>mode.add(new Option(m,m)))
 const source=node('select');source.id='structuredSource';source.setAttribute('aria-label','Visualization data source');source.add(new Option('Output','output'));source.add(new Option('Input','input'))
 const status=node('p');status.id='structuredStatus';status.setAttribute('role','status')
 const caption=node('p');caption.id='structuredCaption';caption.setAttribute('aria-live','polite')
 const stage=node('div');stage.style.cssText='overflow:auto;max-width:100%;'
 const canvas=node('canvas');canvas.id='structuredCanvas';canvas.width=900;canvas.height=420;canvas.style.cssText='display:block;width:100%;min-width:340px;height:auto;background:var(--bg);border:1px solid var(--line);border-radius:8px;'
 canvas.setAttribute('role','img');stage.append(canvas)
 const table=node('pre');table.id='structuredText'
 const controls=node('div');controls.className='row'
 let frames=[],index=0,spec=null,timer
 const c=canvas.getContext('2d')
 const colors=()=>({text:getComputedStyle(panel).color,muted:'#8795a7',hot:'#eead45',mint:'#22b699',line:'#8795a777',bg:getComputedStyle(panel).getPropertyValue('--bg').trim()||'#101820'})
 function pause(){clearInterval(timer);timer=null;play.textContent='Play'}
 function render(){
  const f=frames[index];if(!f)return
  const q=colors(),W=canvas.width,H=canvas.height
  c.fillStyle=q.bg;c.fillRect(0,0,W,H);c.font='16px sans-serif';c.textAlign='center';c.textBaseline='middle'
  function text(t,x,y,color=q.text){c.fillStyle=color;c.fillText(String(t).slice(0,32),x,y)}
  function edge(x,y,X,Y,color=q.line){c.strokeStyle=color;c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
  let summary=''
  if(f.kind==='cells'){
   const n=f.items.length
   if(!n)text('Empty',W/2,H/2)
   f.items.forEach((v,i)=>{
    const cols=8,w=105,h=68,x=22+(i%cols)*w,y=38+Math.floor(i/cols)*80
    c.fillStyle=f.active?.includes(i)?q.hot:q.mint;c.fillRect(x,y,w-12,h)
    text(v,x+(w-12)/2,y+h/2,'#101820');text(i,x+(w-12)/2,y+h+9)
    if(spec.visualization==='linked-list'&&i<n-1&&(i+1)%cols)text('→',x+w-6,y+h/2)
   });summary=f.items.map((v,i)=>i+': '+v).join('\n')
  }else if(f.kind==='bars'){
   const a=f.items,min=Math.min(0,...a),max=Math.max(0,...a),scale=290/(max-min||1),baseline=40+max*scale,w=800/a.length
   edge(50,baseline,850,baseline)
   a.forEach((v,i)=>{c.fillStyle=f.active?.includes(i)?q.hot:q.mint;c.fillRect(50+i*w+2,baseline-Math.max(v,0)*scale,Math.max(2,w-4),Math.max(2,Math.abs(v)*scale));text(v,50+i*w+w/2,baseline-Math.max(v,0)*scale-12);if(a.length<=24)text(f.labels?.[i]??i,50+i*w+w/2,380)})
   summary=a.map((v,i)=>(f.labels?.[i]??i)+': '+v).join('\n')
  }else if(f.kind==='network'){
   const maxX=Math.max(0,...f.nodes.map(n=>n.x)),maxY=Math.max(0,...f.nodes.map(n=>n.y))
   const points=new Map(f.nodes.map(n=>[n.id,{...n,x:f.layout==='circle'?450+320*n.x:50+800*(maxX?n.x/maxX:.5),y:f.layout==='circle'?210+154*n.y:28+340*(maxY?n.y/maxY:0)}]))
   f.edges.forEach(e=>{
    const a=points.get(e.from),b=points.get(e.to);if(!a||!b)return
    const hot=f.path?.some((n,i)=>n===e.from&&f.path[i+1]===e.to||!e.directed&&n===e.to&&f.path[i+1]===e.from)
    edge(a.x,a.y,b.x,b.y,hot?q.hot:q.muted)
    if(e.label!=null)text(e.label,(a.x+b.x)/2,(a.y+b.y)/2-12)
    if(e.directed){const t=Math.atan2(b.y-a.y,b.x-a.x),x=b.x-25*Math.cos(t),y=b.y-25*Math.sin(t);edge(x,y,x-10*Math.cos(t-.5),y-10*Math.sin(t-.5),q.text);edge(x,y,x-10*Math.cos(t+.5),y-10*Math.sin(t+.5),q.text)}
   })
   points.forEach(n=>{c.fillStyle=f.active?.includes(n.id)||f.path?.includes(n.id)?q.hot:q.mint;c.beginPath();c.arc(n.x,n.y,21,0,2*Math.PI);c.fill();text(n.label,n.x,n.y,'#101820')})
   summary=f.nodes.map(n=>n.label).join(', ')+'\n'+f.edges.map(e=>points.get(e.from).label+(e.directed?' → ':' — ')+points.get(e.to).label+(e.label!=null?' ('+e.label+')':'')).join('\n')
   if(f.stack?.length)summary+='\nStack: '+f.stack.join(' → ')
   if(f.order?.length)summary+='\nVisit order: '+f.order.join(' → ')
   if(f.distances?.length)summary+='\n'+f.distances.map(x=>x.join(': ')).join('\n')
   if(f.path?.length)summary+='\nPath: '+f.path.map(id=>points.get(id).label).join(' → ')
  }else if(f.kind==='matrix'){
   const a=f.matrix,w=790/a[0].length,h=340/a.length,low=Math.min(...a.flat()),high=Math.max(...a.flat())
   c.font=Math.min(16,w*.42,h*.65)+'px sans-serif'
   a.forEach((row,i)=>row.forEach((v,j)=>{const x=65+j*w,y=38+i*h;c.fillStyle=f.cell?.[0]===i&&f.cell?.[1]===j?q.hot:'rgba(34,182,153,'+(.15+.7*(v-low)/(high-low||1))+')';c.fillRect(x,y,w-1,h-1);text(v,x+w/2,y+h/2);if(i===0&&f.colLabels)text(f.colLabels[j],x+w/2,18);if(j===0&&f.rowLabels)text(f.rowLabels[i],41,y+h/2)}))
   summary=a.map(r=>r.join('\t')).join('\n')
  }else if(f.kind==='plot'){
   const xs=f.points.map(p=>p[0]),ys=f.points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
   const xy=([x,y])=>[70+780*(x-minX)/(maxX-minX||1),360-310*(y-minY)/(maxY-minY||1)]
   edge(70,35,70,360);edge(70,360,850,360)
   text(minX,70,382);text(maxX,850,382);text(minY,37,360);text(maxY,37,50)
   f.points.forEach((p,i)=>{const [x,y]=xy(p);if(i&&f.connected)edge(...xy(f.points[i-1]),x,y,q.mint);c.fillStyle=q.mint;c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill()})
   summary=f.points.map(p=>p.join(', ')).join('\n')
  }
  if(f.stats){const rows=Object.entries(f.stats).map(([k,v])=>k+': '+Number(v.toPrecision(8)));if(f.kind==='stats')rows.forEach((s,i)=>text(s,W/2,43+i*47));summary+='\n'+rows.join('\n')}
  caption.textContent='Step '+(index+1)+'/'+frames.length+' · '+f.note
  canvas.setAttribute('aria-label',f.note+' '+summary.slice(0,800))
  table.textContent=summary.trim()||'Empty'
  slider.value=index;prev.disabled=index===0;next.disabled=index===frames.length-1
 }
 function move(i){pause();index=Math.max(0,Math.min(i,frames.length-1));render()}
 const prev=button('structuredPrev','Back',()=>move(index-1)),next=button('structuredNext','Next',()=>move(index+1))
 const play=button('structuredPlay','Play',()=>{if(timer)return pause();if(frames.length<2)return;if(index===frames.length-1)index=0;render();play.textContent='Pause';timer=setInterval(()=>{index++;render();if(index===frames.length-1)pause()},500)})
 const slider=node('input');slider.type='range';slider.min=0;slider.value=0;slider.setAttribute('aria-label','Visualization step');slider.oninput=()=>move(+slider.value)
 function download(blob,name){const a=node('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 const png=button('structuredPng','Save PNG',()=>canvas.toBlob(blob=>{if(blob)download(blob,'codeguard-visual.png')}))
 const json=button('structuredJson','Export data',()=>{if(spec&&frames.length)download(new Blob([JSON.stringify({spec,frames},null,2)],{type:'application/json'}),'codeguard-visual.json')})
 controls.append(prev,next,play,slider,png,json)
 function show(){
  baseShow();box.hidden=false;el('textView').hidden=true
  for(const b of panel.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b===tab))
 }
 function draw(raw){
  pause();frames=[];index=0;stage.hidden=controls.hidden=table.hidden=true;caption.textContent=''
  try{
   spec=descriptor(raw,mode.value);frames=model(spec);mode.value=spec.visualization;slider.max=frames.length-1
   status.textContent='Visualization from supplied program data. Algorithm replays are computed from these values; they do not trace the user program.'
   stage.hidden=controls.hidden=table.hidden=false;render()
  }catch(e){status.textContent='Unable to visualize: '+e.message+' · Raw output remains in Output.'}
 }
 const tab=button('structuredTab','Visual data',()=>{show();draw(source.value==='input'?el('stdin').value:el('stdout').dataset.result||'')})
 tab.dataset.view='structured';tab.setAttribute('aria-pressed','false')
 el('copyResult').before(tab)
 toolbar.append(source,mode,button('structuredRender','Render',()=>draw(source.value==='input'?el('stdin').value:el('stdout').dataset.result||'')))
 const help=node('details');help.append(node('summary','How to emit visual data'),node('pre','Print JSON from any language, or use JSON validation:\n{"visualization":"avl","data":[30,20,10,25]}\n{"visualization":"dijkstra","data":{"nodes":["A","B","C"],"edges":[["A","B",2],["B","C",3]],"start":"A","target":"C"}}\n{"visualization":"lcs","data":{"a":"ABCD","b":"ACD"}}\n{"visualization":"binary-search","data":{"values":[1,3,5,7],"target":5}}\n{"visualization":"recursion","data":[["main"],["main","f(2)"],["main","f(2)","f(1)"]]}\nFor line/scatter emit [x,y] pairs. For statistics/histogram emit number arrays. For stack/queue/list use values and {"op":"remove"}.'))
 box.append(toolbar,help,status,caption,stage,controls,table)
 panel.querySelector('.tabsOut').after(box)
 const baseShow=window.showText,basePlot=window.plotResult
 window.showText=()=>{pause();box.hidden=true;baseShow()}
 window.plotResult=()=>{
  const raw=el('stdout').dataset.result||''
  if(isRequest(raw)){source.value='output';show();draw(raw)}
  else basePlot()
 }
 panel.addEventListener('click',event=>{const b=event.target.closest('[data-view]');if(b&&b!==tab){pause();box.hidden=true}},true)
 window.addEventListener('hashchange',pause)
})()
