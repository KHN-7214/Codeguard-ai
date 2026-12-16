import Papa from 'papaparse'
const numeric=v=>['string','number'].includes(typeof v)&&String(v).trim()!==''&&Number.isFinite(Number(v))
export function dataset(text){
  text=text.trim()
  if(!text)throw Error('Enter data or run a program first.')
  let columns,rows
  if(/^[\[{]/.test(text)){
    let items
    try{items=JSON.parse(text)}catch{throw Error('Use a valid JSON array or CSV with one record per line.')}
    if(!Array.isArray(items))items=[items]
    if(items.every(r=>Array.isArray(r)))rows=items
    else if(items.every(r=>r&&typeof r==='object'&&!Array.isArray(r))){
      columns=[...new Set(items.flatMap(Object.keys))]
      if(columns.length>50)throw Error('Preview up to 50 columns at a time.')
      rows=items.map(r=>columns.map(k=>Object.hasOwn(r,k)?r[k]:null))
    }else rows=items.map(x=>[x])
  }else{
    const result=Papa.parse(text,{delimiter:text.includes('\t')?'\t':',',skipEmptyLines:'greedy'})
    if(result.errors.length)throw Error('Check CSV quotes and separators.')
    rows=result.data
    if(rows.length>1&&rows[0].every(x=>!numeric(x))&&rows[1].some(numeric))columns=rows.shift()
  }
  const width=rows[0]?.length
  if(!width||width>50||rows.some(r=>r.length!==width)||columns&&columns.length!==width)
    throw Error('Use evenly sized rows with 1–50 columns.')
  columns??=Array.from({length:width},(_,i)=>width===1?'Value':'Column '+(i+1))
  return {columns,rows}
}
export function series(rows,x,y,type){
  const list=rows.slice(0,250)
  if(!list.every(row=>numeric(row[y])))throw Error('Choose a numeric value column with no blank cells.')
  const labels=list.map((row,i)=>x<0?i+1:row[x])
  const values=list.map(row=>Number(row[y]))
  if(type==='pie'&&(values.some(v=>v<0)||!values.some(v=>v>0)))throw Error('Pie charts need non-negative values with a positive sum.')
  if(type==='scatter'&&!labels.every(numeric))throw Error('Select a numeric X column or Row number.')
  return {labels,data:type==='scatter'?values.map((v,i)=>({x:Number(labels[i]),y:v})):values}
}
