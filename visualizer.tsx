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
  return ()=>window.removeEventListener('hashchange',pause)
 },[])
 useEffect(()=>{
  if(!playing)return
  if(index>=last){play(false);return}
  const id=setTimeout(()=>seek(index+1),950/speed)
  return ()=>clearTimeout(id)
 },[index,last,playing,speed])
 return <>
 <h1>Algorithm visualizer</h1>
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
 </div></>
}
createRoot(document.getElementById('visualPage')!).render(<Visualizer/>)
