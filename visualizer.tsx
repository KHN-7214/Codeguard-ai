import {useEffect,useMemo,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {examples,trace,type Frame} from './traces'

function Diagram({frame:f,graph}:{frame:Frame,graph:boolean}){
 const width=Math.max(graph||!f.points.length?600:320,...f.points.map(p=>p.x+40))
 const height=Math.max(320,...f.points.map(p=>p.y+40))
 const nodes=new Map(f.points.map(p=>[p.id,p]))
 return <div className="viz-stage"><svg role="img" aria-label={f.points.map(p=>p.label).join(', ')||'Empty'} viewBox={((Math.max(0,...f.points.map(p=>p.x+40))-width)/2*(graph||!f.points.length?0:1))+' 0 '+width+' '+height} style={{minWidth:width*.75,maxWidth:width*1.2}}>
 {f.edges.map(([a,b],i)=>{
  const u=nodes.get(a)!,v=nodes.get(b)!
  return <line key={i} x1={u.x} y1={u.y} x2={v.x} y2={v.y} stroke="var(--mut)" strokeWidth="1.5"/>
 })}
 {f.edges.map(([a,b,label],i)=>{
  const u=nodes.get(a)!,v=nodes.get(b)!
  const t=graph?.35:.5
  return label&&<text key={i} x={u.x+(v.x-u.x)*t} y={u.y+(v.y-u.y)*t+5} stroke="var(--bg)" strokeWidth="6" paintOrder="stroke" fill="var(--text)">{label}</text>
 })}
 {f.points.map(p=>{
  const hot=f.active.includes(p.id),color=hot?'var(--yellow)':'var(--mint)'
  return <g key={p.id} style={{transform:'translate('+p.x+'px,'+p.y+'px)'}}>
   {p.height?<rect x="-21" width="42" height={p.height} rx="4" fill={color}/>:
    <circle r="25" fill={hot?color:'var(--panel)'} stroke={color} strokeWidth="2"/>}
   <text y={p.height? -9:5} fill={hot&&!p.height?'var(--ink)':'var(--text)'}>{p.label}</text>
  </g>
 })}
 {!f.points.length&&<text x="300" y="160" fill="var(--mut)">Empty · Press Play to begin</text>}
 </svg></div>
}

function Growth(){
 const [limit,setLimit]=useState(16)
 const curves:[string,string,(n:number)=>number][]=[
  ['log₂ n','var(--mut)',Math.log2],['n','var(--mint)',n=>n],
  ['n log₂ n','var(--blue)',n=>n*Math.log2(n)],['n²','var(--yellow)',n=>n*n]
 ]
 return <details className="insight"><summary>How running time grows</summary>
 <p>Theoretical work units on a linear scale. Each curve starts at n = 1. These are illustrative functions, not measured times.</p>
 <label>Input size · {limit}<input aria-label="Maximum input size" type="range" min={4} max={64} value={limit} onChange={e=>setLimit(+e.target.value)}/></label>
 <svg className="growth" role="img" aria-label={'Growth curves up to input size '+limit} viewBox="0 0 540 230">
 {[0,.5,1].map(r=><g key={r}><line x1="54" x2="520" y1={200-r*176} y2={200-r*176} stroke="var(--line)"/><text x="46" y={204-r*176} textAnchor="end">{Math.round(limit*limit*r)}</text></g>)}
 {curves.map(([name,color,fn])=><polyline key={name} stroke={color} fill="none" strokeWidth="2.5" points={Array.from({length:limit},(_,i)=>(54+466*i/(limit-1))+','+(200-176*fn(i+1)/(limit*limit))).join(' ')}/>)}
 <text x="54" y="222">1</text><text x="520" y="222" textAnchor="end">n = {limit}</text></svg>
 <div className="curveLegend">{curves.map(([name,color,fn])=><span key={name} style={{color}}>{name} · {+fn(limit).toFixed(2)}</span>)}</div></details>
}
function Compare({data}:{data:string}){
 const results=useMemo(()=>Object.keys(examples).filter(n=>n.endsWith('sort')).map(name=>{
  const steps=trace(name,data)
  return {name,comparisons:steps.filter(f=>f.note.startsWith('Compare ')).length,swaps:steps.filter(f=>f.note.startsWith('Swap ')).length}
 }),[data])
 const peak=Math.max(1,...results.map(r=>r.comparisons+r.swaps))
 return <details className="insight"><summary>Compare {results.length} sorts on this input</summary>
 <p>Each bar counts key comparisons in green and swaps in blue. Counts depend on the values and their order.</p>
 {results.map(r=><div className="sortRow" key={r.name}><span>{r.name}</span><div><span style={{width:r.comparisons*100/peak+'%'}}/><span style={{width:r.swaps*100/peak+'%'}}/></div><small>{r.comparisons} comparisons · {r.swaps} swaps</small></div>)}</details>
}
function Visualizer(){
 const [mode,choose]=useState('Bubble sort'),[data,edit]=useState(examples[mode]),[start,root]=useState('')
 const [index,seek]=useState(0),[playing,play]=useState(false),[speed,rate]=useState(1)
 const graph=mode.endsWith('search')
 const result=useMemo(()=>{
  try{return {frames:trace(mode,data,start)}}catch(e){return {error:(e as Error).message}}
 },[mode,data,start])
 const last=(result.frames?.length??1)-1,f=result.frames?.[index]
 function jump(n=0){play(false);seek(n)}
 function preset(name:string){jump();choose(name);edit(examples[name]);root('')}
 useEffect(()=>{
  const pause=()=>play(false)
  window.addEventListener('hashchange',pause)
  window.addEventListener('pauseDiagram',pause)
  return ()=>{window.removeEventListener('hashchange',pause);window.removeEventListener('pauseDiagram',pause)}
 },[])
 useEffect(()=>{
  if(!playing)return
  if(index>=last){play(false);return}
  const id=setTimeout(()=>seek(index+1),950/speed)
  return ()=>clearTimeout(id)
 },[index,last,playing,speed])
 return <>
 <h1>Algorithms</h1>
 <div className="viz-row">{['Input','Output'].map(label=><button key={label} onClick={()=>{
   const text=label==='Input'?(document.getElementById('stdin') as HTMLTextAreaElement).value:document.getElementById('stdout')?.dataset.result||''
   let value=text.trim()
   if(value.startsWith('[')){try{const list=JSON.parse(value);if(Array.isArray(list)&&list.every(Number.isFinite))value=list.join(' ')}catch{}}
   jump();edit(value.replace(/\s+/g,' '))
 }}>Use {label.toLowerCase()}</button>)}</div>
 <p>Choose an example or enter your own data. Follow each move at your pace.</p>
 <div className="viz-box">
 <div className="viz-row">
 <label>Algorithm<select value={mode} onChange={e=>preset(e.target.value)}>{Object.keys(examples).map(k=><option key={k}>{k}</option>)}</select></label>
 <label style={{flex:'1 1 240px'}}>{graph?'Undirected edges':'Input'}<input maxLength={320} value={data} onChange={e=>{jump();edit(e.target.value)}}/></label>
 {graph&&<label>Start node<input style={{width:100}} maxLength={4} placeholder="First" value={start} onChange={e=>{jump();root(e.target.value)}}/></label>}
 <button onClick={()=>preset(mode)}>Use example</button>
 </div>
 <p>{graph?'Separate edges with commas. A-B:4 gives an edge weight of 4.':['Stack','Queue','Linked list'].includes(mode)?'Enter numbers to add items. A standalone minus sign removes one item.':'Enter up to 18 integers separated by spaces or commas.'}</p>
 {f?<><Diagram frame={f} graph={graph}/>
 <div className="viz-row">
 <button onClick={()=>jump()} disabled={!index&&!playing}>Reset</button>
 <button disabled={!index} onClick={()=>jump(index-1)}>Back</button>
 <button className="primary" onClick={()=>{if(index===last)seek(0);play(!playing)}}>{playing?'Pause':index===last?'Replay':'Play'}</button>
 <button disabled={index===last} onClick={()=>jump(index+1)}>Next</button>
 <input aria-label="Step" type="range" min="0" max={last} value={index} onChange={e=>jump(+e.target.value)}/>
 <select aria-label="Playback speed" value={speed} onChange={e=>rate(+e.target.value)}>{[.5,1,1.5,2,3].map(x=><option key={x} value={x}>{x}×</option>)}</select>
 </div>
 <div className="viz-note" aria-live="polite"><strong>Step {index+1} of {last+1}</strong> {f.note}
 {f.order&&<p>Visit order · {f.order}</p>}</div></>:<p role="alert">{result.error}</p>}
 </div>
 {f&&mode.endsWith('sort')&&<Compare data={data}/>}
 <Growth/></>
}
createRoot(document.getElementById('visualPage')!).render(<Visualizer/>)
