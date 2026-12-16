import {createRoot} from 'react-dom/client'
import {useState} from 'react'

type Issue = {
  n: number
  type: 'Error' | 'Warning' | 'Info'
  title: string
  msg: string
  replacement?: string
}
type Review = {
  items: Issue[]
  state: 'ready' | 'checking' | 'complete' | 'failed'
  engine: string
  message?: string
  jump: (line: number) => void
  fix: (item: Issue) => void
}
const categories = ['All','Error','Warning','Info'] as const
const labels = ['All','Errors','Warnings','Info']

function Results({items,state,engine,message,jump,fix}: Review) {
  const [filter,setFilter] = useState<typeof categories[number]>('All')
  const [limit,setLimit] = useState(50)
  const visible = items.filter(item=>filter==='All'||filter===item.type)
  return <>
    <div className="bar">
      <svg viewBox="0 0 24 24"><path d="M2 12h5l4-9 4 18 3-9h4"/></svg>
      Results
      <span className={'end badge '+state} role="status">{engine} · {state}</span>
    </div>
    {state==='complete' && <div className="filters" role="group" aria-label="Filter findings">
      {categories.map((kind,i)=><button key={kind} className={kind} aria-pressed={filter===kind}
        onClick={()=>{setFilter(kind);setLimit(50)}}>
        {labels[i]} <b>{kind==='All'?items.length:items.filter(x=>x.type===kind).length}</b>
      </button>)}
    </div>}
    <div id="list">
      {visible.slice(0,limit).map((item,i)=>
        <article className={item.type} key={i}>
          <div className="row"><span className="dot"/>{item.type}
            <button className="end" onClick={()=>jump(item.n)}>Line {item.n+1} ↗</button>
          </div>
          <h3>{item.title}</h3><p>{item.msg}</p>
          {item.replacement!==undefined && <details>
            <summary>Preview fix</summary>
            <code>{item.replacement || 'Remove this line'}</code>
            <button onClick={()=>fix(item)}>Apply fix</button>
          </details>}
        </article>)}
      {visible.length>limit && <button onClick={()=>setLimit(limit+50)}>Show more findings</button>}
      {!visible.length && <div className="empty">
        <h3>{state==='failed'?'Check interrupted':state==='checking'?'Checking your code…':
             state==='ready'?'Ready to analyze':items.length?'No matches':'No issues detected'}</h3>
        <p>{message || (items.length?'This filter hides the current findings.':'Run your own tests to verify behavior.')}</p>
        {items.length>0 && <button style={{margin:'16px auto'}} onClick={()=>setFilter('All')}>Show all ({items.length})</button>}
      </div>}
    </div>
    <footer><span className="dot"/>{engine==='Python API'?'Local Python parser · No code execution':'Browser rules · No code execution'}</footer>
  </>
}

const root = createRoot(document.getElementById('review')!)
let revision = 0
Object.assign(window,{renderReview:(props:Review)=>root.render(<Results key={++revision} {...props}/>)})

type Activity = {time:number, language:string, count:number}
type Overview = {runs:Activity[], projects:number}
function Dashboard({runs,projects}:Overview) {
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date()
    date.setDate(date.getDate()-6+i)
    return {label:date.toLocaleDateString(undefined,{weekday:'short'}), value:runs.filter(r=>new Date(r.time).toDateString()===date.toDateString()).length}
  })
  const peak=Math.max(1,...days.map(day=>day.value))
  const week=days.reduce((sum,d)=>sum+d.value,0)
  return <>
    <div className="row intro"><div><h1>Dashboard</h1><p>Review activity on this device</p></div>
      <button className="primary end" onClick={()=>location.hash='workspace'}>Open workspace →</button></div>
    <div className="metrics">
      <div>Checks this week<strong>{week}</strong><small>Last 7 days</small></div>
      <div>Findings<strong>{runs.reduce((sum,r)=>sum+r.count,0)}</strong><small>Across recorded checks</small></div>
      <button onClick={()=>location.hash='projects'}>Saved projects ↗<strong>{projects}</strong><small>In this browser</small></button>
    </div>
    <div className="overview">
      <div><h2>Daily checks</h2>
        <div className="plot">{days.map(d=><div key={d.label}><b>{d.value}</b><div style={{height:d.value?Math.max(5,d.value/peak*125):2}}/><span>{d.label}</span></div>)}</div>
      </div>
      <div><h2>Latest checks</h2>
        {!runs.length && <p>Analyze your own code in the workspace to see activity here.</p>}
        {runs.slice(0,5).map((r,i)=><div className="runLine" key={i}><b>{r.language}</b>
          <span>{new Date(r.time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span>
          <span className="end">{r.count} {r.count===1?'finding':'findings'}</span></div>)}
      </div>
    </div>
    <p className="scope">Includes up to 500 completed checks started with Analyze or Ctrl + Enter. Unedited examples and automatic checks are excluded. Only the language, time and finding count are recorded here.</p>
  </>
}
const dashboardRoot=createRoot(document.getElementById('overviewPage')!)
Object.assign(window,{renderOverview:(props:Overview)=>dashboardRoot.render(<Dashboard {...props}/>)})
