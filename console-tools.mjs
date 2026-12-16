import Chart from 'chart.js/auto'
import {dataset,series} from './data.mjs'
const el=id=>document.getElementById(id)
const panel=el('outputPanel'),sheet=el('sheet'),note=el('dataNote'),x=el('xAxis'),y=el('yAxis'),kind=el('chartKind')
let chart,view='text',parsed
const raw=()=>el('dataSource').value==='input'?el('stdin').value:el('stdout').dataset.result||''
function render(reset=false){
  chart?.destroy()
  sheet.replaceChildren()
  note.textContent=''
  el('textView').hidden=view!=='text'
  el('chartOpts').hidden=view!=='chart'
  el('dataOpts').hidden=view==='text'
  for(const btn of panel.querySelectorAll('[data-view]'))btn.setAttribute('aria-pressed',String(btn.dataset.view===view))
  if(view==='text')return
  try{
    if(reset||!parsed){
      parsed=dataset(raw())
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
      const {labels,data}=series(rows,+x.value,+y.value,kind.value)
      const canvas=document.createElement('canvas')
      canvas.setAttribute('role','img')
      canvas.setAttribute('aria-label',kind.value+' chart of '+y.selectedOptions[0].text+' by '+x.selectedOptions[0].text)
      const wrap=document.createElement('div')
      wrap.className='canvasBox'
      wrap.append(canvas);sheet.append(wrap)
      const color=getComputedStyle(panel).color
      const pie=kind.value==='pie'
      chart=new Chart(canvas,{type:kind.value,data:{labels:labels.map(s=>String(s).slice(0,40)),datasets:[{
        label:columns[+y.value],data,backgroundColor:pie?['#18aa8f','#629df6','#eea44b','#cf87ed','#fc7679']:'#22b699',borderColor:pie?'transparent':'#189e8a'
      }]},options:{responsive:true,maintainAspectRatio:false,animation:false,color,
        plugins:{legend:{display:pie&&labels.length<=10,labels:{color}}},
        scales:pie?{}:{x:{ticks:{color,maxTicksLimit:8}},y:{beginAtZero:true,ticks:{color}}}}})
    }
  }catch(e){note.textContent=e.message}
}
panel.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>{view=btn.dataset.view;render(true)})
for(const control of [x,y,kind])control.onchange=()=>render()
el('dataSource').onchange=()=>render(true)
el('stdin').addEventListener('change',()=>{if(el('dataSource').value==='input')render(true)})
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
