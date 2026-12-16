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
