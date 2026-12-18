import Chart from 'chart.js/auto'
import {dataset,series} from './data.mjs'
const el=id=>document.getElementById(id)
const panel=el('outputPanel'),sheet=el('sheet'),note=el('dataNote'),x=el('xAxis'),y=el('yAxis'),kind=el('chartKind')
const diagrams=el('visualPage')
panel.querySelector('.tabsOut').after(diagrams)
const algorithms=document.createElement('button')
algorithms.dataset.view='algorithms'
algorithms.textContent='Algorithms'
el('copyResult').before(algorithms)
algorithms.setAttribute('aria-pressed','false')
window.openAlgorithms=()=>{
 if(panel.hidden)el('toggleConsole').click()
 algorithms.click()
 algorithms.scrollIntoView({block:'center'})
}
for(const [value,label] of Object.entries({area:'Area',horizontal:'Horizontal bars',doughnut:'Doughnut',radar:'Radar',polarArea:'Polar area',step:'Step line',bubble:'Bubble'}))kind.add(new Option(label,value))
let chart,view='text',parsed
const raw=()=>el('dataSource').value==='input'?el('stdin').value:el('stdout').dataset.result||''
function chartData(text){
 const trimmed=text.trim()
 const lines=trimmed.split(/\r?\n/).filter(s=>s.trim())
 if(lines.length&&lines.every(s=>/^\s*[^:,=]+\s*[:=]\s*[-+]?\d+(?:\.\d+)?\s*$/.test(s))){
   return dataset(lines.map(s=>s.replace(/\s*[:=]\s*/,',')).join('\n'))
 }
 const nums=trimmed.split(/[\s,]+/)
 if(trimmed&&!trimmed.includes('\n')&&nums.every(s=>s&&Number.isFinite(Number(s)))){
   return dataset(nums.join('\n'))
 }
 if(lines.length>1&&lines.every(s=>s.trim().split(/\s+/).every(n=>Number.isFinite(Number(n))))){
   return dataset(lines.map(s=>s.trim().split(/\s+/).join(',')).join('\n'))
 }
 if(/^\{/.test(trimmed)){
   const obj=JSON.parse(trimmed)
   if(Object.values(obj).every(v=>typeof v==='number'))return dataset(JSON.stringify(Object.entries(obj)))
 }
 return dataset(text)
}
const exportPlot=document.createElement('button')
exportPlot.textContent='Save PNG'
exportPlot.hidden=true
exportPlot.onclick=()=>{
 if(!chart)return
 const link=document.createElement('a')
 link.href=chart.toBase64Image()
 link.download='codeguard-chart.png'
 link.click()
}
el('chartOpts').append(exportPlot)
const auto=document.createElement('label')
const toggle=document.createElement('input')
toggle.type='checkbox'
toggle.id='autoChart'
auto.append(toggle,' Auto-chart numeric output · Use @chart line as the first output line to request a plot.')
el('normalInput').append(auto)
function drawRequest(text){
 const input=text.trim()
 const marker=input.match(/^@chart\s+([a-zA-Z]+)\s*\n([\s\S]+)$/)
 if(marker)return {kind:marker[1],body:marker[2]}
 if(input.startsWith('{')){
   try{
     const v=JSON.parse(input)
     if(typeof v.chart==='string'&&v.data!=null)return {kind:v.chart,body:typeof v.data==='string'?v.data:JSON.stringify(v.data)}
   }catch{}
 }
 return null
}
window.plotResult=()=>{
 const output=el('stdout').dataset.result
 if(!output)return
 const requested=drawRequest(output)
 if(!requested&&!toggle.checked)return
 el('dataSource').value='output'
 if(requested){
   const opt=Array.from(kind.options).find(o=>o.value.toLowerCase()===requested.kind.toLowerCase())
   if(!opt&&requested.kind!=='table'){
     note.textContent='Unknown chart type. Choose a chart from the Chart tab.'
     return
   }
   if(opt)kind.value=opt.value
 }
 view=requested?.kind==='table'?'table':'chart'
 render(true)
 if(!requested&&!sheet.childElementCount){
   view='text'
   render()
   el('runStats').textContent+=' · No numeric chart data. Text output shown.'
 }
 if(view!=='text')sheet.scrollIntoView({block:'nearest'})
}
function render(reset=false){
  exportPlot.hidden=true
  chart?.destroy()
  sheet.replaceChildren()
  note.textContent=''
  el('textView').hidden=view!=='text'
  el('chartOpts').hidden=view!=='chart'
  diagrams.hidden=view!=='algorithms'
  if(diagrams.hidden)window.dispatchEvent(new Event('pauseDiagram'))
  el('dataOpts').hidden=view==='text'||view==='algorithms'
  for(const btn of panel.querySelectorAll('[data-view]'))btn.setAttribute('aria-pressed',String(btn.dataset.view===view))
  if(view==='text'||view==='algorithms')return
  try{
    if(reset||!parsed){
      parsed=chartData(drawRequest(raw())?.body??raw())
      const opts=()=>parsed.columns.map((s,i)=>new Option(s,i))
      x.replaceChildren(new Option('Row number','-1'),...opts())
      y.replaceChildren(...opts())
      x.value=parsed.columns.length===1?'-1':'0'
      y.value=parsed.columns.length===1?'0':'1'
    }
    const {columns,rows}=parsed
    note.textContent=rows.length>250?'Showing the first 250 of '+rows.length+' rows.':rows.length+' rows'
    if(view==='table'){
      const table=document.createElement('table')
      for(const [i,row] of [columns,...rows.slice(0,250)].entries()){
        const tr=table.insertRow()
        for(const value of row){
          const td=document.createElement(i?'td':'th')
          td.textContent=typeof value==='object'?JSON.stringify(value):String(value)
          tr.append(td)
        }
      }
      sheet.append(table)
    }else{
      const mode=kind.value
      const pie=['pie','doughnut','polarArea'].includes(mode)
      const radial=mode==='radar'||mode==='polarArea'
      const type=({area:'line',step:'line',horizontal:'bar'})[mode]||mode
      const {labels,data}=series(rows,+x.value,+y.value,pie?'pie':mode==='bubble'?'scatter':mode)
      if(mode==='bubble'){
        const size=columns.findIndex((_,i)=>i!==+x.value&&i!==+y.value)
        if(size<0)throw Error('Bubble charts require three numeric columns: X, Y and size.')
        const radii=rows.slice(0,250).map(r=>String(r[size]??'').trim()||'invalid').map(Number)
        if(radii.some(v=>!Number.isFinite(v)||v<0))throw Error('Use nonnegative numeric bubble sizes.')
        const max=Math.max(1,...radii)
        data.forEach((v,i)=>v.r=20*Math.sqrt(radii[i]/max))
        note.textContent+=' · Size: '+columns[size]
      }
      const canvas=document.createElement('canvas')
      canvas.setAttribute('role','img')
      canvas.setAttribute('aria-label',kind.value+' chart of '+y.selectedOptions[0].text+' by '+x.selectedOptions[0].text)
      const wrap=document.createElement('div')
      wrap.className='canvasBox'
      wrap.append(canvas);sheet.append(wrap)
      const color=getComputedStyle(panel).color

      chart=new Chart(canvas,{type,data:{labels:labels.map(s=>String(s).slice(0,40)),datasets:[{
        label:columns[+y.value],data,stepped:mode==='step',fill:mode==='area'||mode==='radar',backgroundColor:mode==='area'||mode==='radar'?'#22b69944':pie?['#18aa8f','#629df6','#eea44b','#cf87ed','#fc7679']:'#22b699',borderColor:pie?'transparent':'#189e8a'
      }]},options:{indexAxis:mode==="horizontal"?"y":"x",responsive:true,maintainAspectRatio:false,animation:false,color,
        plugins:{legend:{display:pie&&labels.length<=10,labels:{color}}},
        scales:radial?{r:{pointLabels:{color},ticks:{color,showLabelBackdrop:false},grid:{color:'#8599b655'}}}:pie?{}:{x:{ticks:{color,maxTicksLimit:8}},y:{beginAtZero:true,ticks:{color}}}}})
    }
    if(view==='chart')exportPlot.hidden=false
  }catch(e){note.textContent=e.message+' Try 7 3 9 2 or one label=value per line. Select Input or Output above.'}
}
panel.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{
 view=btn.dataset.view
 if(!el('stdout').dataset.result&&el('stdin').value.trim())el('dataSource').value='input'
 render(true)
})
for(const control of [x,y,kind])control.onchange=()=>render()
el('dataSource').onchange=()=>render(true)
let redraw
el('stdin').addEventListener('input',()=>{
 clearTimeout(redraw)
 redraw=setTimeout(()=>{if(el('dataSource').value==='input'&&['chart','table'].includes(view))render(true)},180)
})
el('loadData').onclick=()=>el('dataFile').click()
el('dataFile').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  if(file.size>262144)return toast('Choose a UTF-8 text file up to 256 KiB.')
  try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    if(text.length>131072||text.includes('\0'))return toast('Use text up to 131,072 characters.')
    el('stdin').value=text
    el('dataSource').value='input'
    render(true)
  }catch{toast('Could not read this file as UTF-8 text.')}
}
el('expandOutput').onclick=()=>{
 const expanded=panel.classList.toggle('expanded')
 el('expandOutput').textContent=expanded?'Restore':'Expand'
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&panel.classList.contains('expanded'))el('expandOutput').click()
})
const result=()=>[el('stdout').dataset.result,el('runtimeError').textContent].filter(Boolean).join('\n')
el('copyResult').onclick=async()=>{
 if(!result())return toast('No output yet.')
 try{await navigator.clipboard.writeText(result());toast('Output copied')}catch{toast('Clipboard unavailable. Use Download instead.')}
}
el('getResult').onclick=()=>{
 if(!result())return toast('No output yet.')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([result()],{type:'text/plain;charset=utf-8'}))
 link.download='output.txt'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
window.showText=()=>{view='text';el('dataSource').value='output';render()}
