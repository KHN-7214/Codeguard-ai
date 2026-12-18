import "./visualizer"
import './editor'
// @ts-expect-error Local JS module has standalone Node regression tests.
import {scanScript} from './analyze.mjs'
Object.assign(window,{scanScript})
import {createRoot} from 'react-dom/client'
import {useState} from 'react'

type Issue = {
  before: string
  n: number
  type: 'Error' | 'Warning' | 'Info'
  title: string
  msg: string
  replacement?: string
  divisor?: [string,string]
  hint?: string
  example?: string
}
type Review = {
  items: Issue[]
  state: 'ready' | 'checking' | 'complete' | 'failed'
  engine: string
  message?: string
  jump: (line: number) => void
  preview: (items: Issue[]) => void
  fix: (items: Issue[]) => void
  previous: Issue[]
}
const categories = ['All','Error','Warning','Info'] as const
const labels = ['All','Errors','Warnings','Info']

const teaching:Record<string,[string,string]>={
  'Assignment in condition':['A single = changes the variable. The condition then tests the assigned value.','Compare values in the condition and keep assignments on their own line.'],
  'Loose equality comparison':['JavaScript can convert different types before comparing them. For example, 0 == false is true.','Use === or !== for a type-sensitive comparison. Convert values explicitly if needed.'],
  'Function-scoped variable':['A var declaration can be accessed outside the block where it appears.','Prefer const for fixed bindings and let for values that change. Check scope before switching.'],

  'Missing expression':['An assignment needs a value on its right side.','Initialize the variable with a meaningful value before the semicolon.'],
  'Zero divisor':['Division, floor division and remainder need a nonzero divisor. Python raises ZeroDivisionError here.','Check the divisor before the operation and decide what your program should do for zero.'],
  'Division by zero':['A zero divisor can produce a nonfinite value or fail at runtime, depending on the language.','Validate the denominator first and test zero explicitly.'],
  'None comparison':['Equality can call a custom comparison method. Identity checks test for the single None object.','Write x is None or x is not None.'],
  'Shared mutable default':['Python creates a default collection once, so calls can share changes.','Use None as the default and initialize a new collection inside the function.'],
  'Bare except':['A bare except can hide unrelated failures and intercept a keyboard interrupt.','Catch only the exceptions you expect and handle them explicitly.'],
  'Unexpected closing bracket':['This closing bracket has no matching opener at this position.','Pair each opening bracket with its own closing bracket, starting with the innermost pair.'],
  'Empty control body':['The semicolon can finish the control statement before the intended body.','Use braces around the body unless an empty statement is intentional.'],
  'Repeated return':['A return statement expects an expression or the end of the statement.','Write return once, followed by the value to send back.'],
  'Invalid JSON':['The JSON parser could not read this structure.','Check double quotes, commas and paired braces near the reported location.']
}
function Lesson({item}:{item:Issue}){
  const [why,tip]=teaching[item.title]??(item.title.startsWith('Unclosed')
    ? ['An opening bracket was left unmatched.','Close nested pairs in reverse order.']
    : item.msg.includes("expected ':'")?['Python needs a colon before an indented block.','End block headers such as if, for and def with a colon.']
    : [item.msg,item.hint||'Inspect the marked expression and test the corrected case.'])
  return <div className="lesson"><p><b>Why it happens</b> {why}</p>
    <p><b>How to avoid it</b> {tip}</p></div>
}

function suggestion(item:Issue,value:string){
  const input=value.trim()
  const valid=/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(input) && Number.isFinite(Number(input)) && Number(input)!==0
  const replacement=item.divisor
    ? valid ? item.divisor[0]+input+item.divisor[1] : undefined
    : item.replacement
  return {replacement,valid}
}

function Repair({item,fix,value,setValue}:{item:Issue,fix:Review['fix'],value:string,setValue:(v:string)=>void}) {
  const {replacement,valid}=suggestion(item,value)
  if(!item.divisor && !item.hint && !item.example && replacement===undefined)return null
  return <div className="repair">
    {item.divisor && <label>New divisor
      <input autoComplete="off" placeholder="Enter a nonzero number" maxLength={32}
        value={value} onChange={e=>setValue(e.target.value)}/>
      {!!value && !valid && <small>Use a nonzero integer or decimal, such as 2 or 0.5.</small>}
    </label>}
    {replacement!==undefined && <>
      <small>Before</small><code className="before">{item.before}</code>
      <small>Suggested change · Line {item.n+1}</small>
      <code>{replacement||'Remove this line'}</code>
      <button onClick={()=>fix([{...item,replacement}])}>Apply fix</button>
    </>}
    {item.hint && teaching[item.title] && <p>{item.hint}</p>}
    {item.example && <details open={!valid}><summary>{item.divisor?'Alternative: guard against zero':'Example fix'}</summary><code>{item.example}</code></details>}
  </div>
}

function Results({items,state,engine,message,jump,fix,preview,previous}: Review) {
  const [inputs,setInputs]=useState<Map<Issue,string>>(new Map())
  const ready=items.flatMap(item=>{
    const {replacement}=suggestion(item,inputs.get(item)||'')
    return item.type==='Info'||replacement===undefined?[]:[{...item,replacement}]
  })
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
    {state==='complete' && ready.length>0 && <div className="batch">
      <span>Check scope and types before applying.</span>
      <button className="primary" onClick={()=>fix(ready)}>Fix all ({ready.length})</button>
      <button onClick={()=>preview(ready)}>Compare</button>
    </div>}
    <div id="list">
      {previous.length>0 && <details className="recap"><summary>Review changes ({previous.length})</summary>
        {previous.map((x,i)=><article key={i}><h3>Line {x.n+1} · {x.title}</h3>
          <Lesson item={x}/><code className="before">{x.before}</code><code>{x.replacement||'Removed'}</code></article>)}
      </details>}
      {visible.slice(0,limit).map((item,i)=>
        <article className={item.type} key={filter+":"+i}>
          <div className="row"><span className="dot"/>{item.type}
             {item.n>=0?<button className="end" onClick={()=>jump(item.n)}>Line {item.n+1} ↗</button>:<span className="end">See console</span>}
          </div>
          <h3>{item.title}</h3>{item.title==="Python syntax" && <p>{item.msg}</p>}<Lesson item={item}/>
          <Repair item={item} fix={fix} value={inputs.get(item)||''} setValue={v=>setInputs(new Map(inputs).set(item,v))}/>
        </article>)}
      {visible.length>limit && <button onClick={()=>setLimit(limit+50)}>Show more findings</button>}
      {!visible.length && <div className="empty">
        <h3>{state==='failed'?'Check interrupted':state==='checking'?'Checking your code…':
             state==='ready'?'Ready to analyze':items.length?'No matches':'No static findings'}</h3>
        <p>{message || (items.length?'This filter hides the current findings.':'Run your own tests to verify behavior.')}</p>
        {items.length>0 && <button style={{margin:'16px auto'}} onClick={()=>setFilter('All')}>Show all ({items.length})</button>}
      </div>}
    </div>
    <footer><span className="dot"/>{engine==='Last run'?'Includes errors from the last run':engine==='Python API'?'Local Python parser · No code execution':'Browser checks · Static analysis'}</footer>
  </>
}

const root = createRoot(document.getElementById('review')!)
let revision = 0
Object.assign(window,{renderReview:(props:Review)=>root.render(<Results key={++revision} {...props}/>)})

type Activity = {time:number, language:string, count:number}
type Overview = {runs:Activity[], projects:number}
function Dashboard({runs,projects}:Overview) {
  const [offset,setOffset]=useState(0)
  const [language,setLanguage]=useState('')
  const options=Array.from(new Set(runs.map(r=>r.language))).sort()
  const chosen=options.includes(language)?language:''
  const start=new Date()
  start.setHours(0,0,0,0)
  start.setDate(start.getDate()-6-offset)
  const end=new Date(start)
  end.setDate(start.getDate()+7)
  const weekRuns=runs.filter(r=>r.time>=start.getTime()&&r.time<end.getTime())
  const filtered=weekRuns.filter(r=>!chosen||r.language===chosen)
  const range=(date:Date)=>date.toLocaleDateString(undefined,{month:'short',day:'numeric'})
  const last=new Date(end.getTime()-1)
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date()
    date.setDate(date.getDate()-6+i-offset)
    return {label:date.toLocaleDateString(undefined,{weekday:'short'}), value:filtered.filter(r=>new Date(r.time).toDateString()===date.toDateString()).length}
  })
  const activeDays=days.filter(d=>d.value>0).length
  const clean=filtered.filter(r=>!r.count).length
  const peak=Math.max(1,...days.map(day=>day.value))
  const week=days.reduce((sum,d)=>sum+d.value,0)
  return <>
    <div className="row intro"><div><h1>Dashboard</h1><p>Review activity on this device</p></div>
      <button className="primary end" onClick={()=>location.hash='workspace'}>Open workspace →</button></div>
    <div className="weekTools">
      <div className="period" role="group" aria-label="Activity period">
        {[0,7].map(n=><button key={n} aria-pressed={offset===n} onClick={()=>setOffset(n)}>{n?'Previous 7 days':'Last 7 days'}</button>)}
      </div>
      <span>{range(start)} – {range(last)}</span>
      <select aria-label="Dashboard language" value={chosen} onChange={e=>setLanguage(e.target.value)}>
        <option value="">All languages</option>{options.map(name=><option key={name}>{name}</option>)}
      </select>
    </div>
    <div className="metrics" aria-live="polite">
      <div>Checks<strong>{week}</strong><small>{activeDays} active {activeDays===1?'day':'days'}</small></div>
      <div>Findings<strong>{filtered.reduce((sum,r)=>sum+r.count,0)}</strong><small>{clean} {clean===1?'check':'checks'} with no findings</small></div>
      <button onClick={()=>location.hash='projects'}>Saved projects →<strong>{projects}</strong><small>All saved snapshots</small></button>
    </div>
    <div className="overview">
      <div><h2>Daily checks</h2>
        <div className="plot">{days.map(d=><div key={d.label}><b>{d.value}</b><div style={{height:d.value?Math.max(5,d.value/peak*125):2}}/><span>{d.label}</span></div>)}</div>
      </div>
      <div><h2>Latest checks</h2>
        {!filtered.length && <p>No recorded checks for this selection. Analyze your own code to see activity here.</p>}
        {filtered.slice(0,5).map((r,i)=><div className="runLine" key={i}><b>{r.language}</b>
          <span>{new Date(r.time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</span>
          <span className="end">{r.count} {r.count===1?'finding':'findings'}</span></div>)}
      </div>
    </div>
    {weekRuns.length>0&&<div className="languagePanel"><h2>Checks by language</h2><p>Select a language to filter the charts. Select it again to show all.</p>
      {options.map(name=>({name,total:weekRuns.filter(r=>r.language===name).length})).filter(x=>x.total).sort((a,b)=>b.total-a.total).map(({name,total})=>
        <button key={name} aria-pressed={chosen===name} onClick={()=>setLanguage(name===chosen?'':name)}>
          <span>{name}</span><span className="track"><span style={{width:(100*total/weekRuns.length)+'%'}}/></span><b>{total}</b>
        </button>)}
    </div>}
    <p className="scope">Includes up to 500 completed checks started with Analyze or Ctrl + Enter. Unedited examples and automatic checks are excluded. Only the language, time and finding count are recorded here.</p>
  </>
}
const dashboardRoot=createRoot(document.getElementById('overviewPage')!)
Object.assign(window,{renderOverview:(props:Overview)=>dashboardRoot.render(<Dashboard {...props}/>)})
