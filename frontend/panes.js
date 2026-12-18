/* UI preferences only. Never alter editor contents or execution limits. */
(()=>{
 const el=id=>document.getElementById(id)
 const settings=document.createElement('details')
 settings.id='paneSettings'
 settings.innerHTML='<summary>Pane sizes & shortcuts</summary><div class="paneControls"></div><p>Ctrl+Enter: analyze · Ctrl+Shift+Enter: run or validate · Ctrl+Space: suggestions</p>'
 document.querySelector('.workspaceMode').append(settings)
 const defaults=[['Editor','editor',245,720,350],['Input','input',96,300,110],['Output','output',96,500,180]]
 const controls=settings.querySelector('.paneControls')
 const key='cgPaneSizes'
 let stored={}
 try{stored=JSON.parse(readSetting(key)||'{}')||{}}catch{}
 const values={},sliders=[]
 for(const [name,prop,min,max,initial] of defaults){
  const label=document.createElement('label'),range=document.createElement('input'),amount=document.createElement('output')
  range.type='range';range.id='pane-'+prop;range.min=min;range.max=max;range.step='1'
  label.htmlFor=range.id;label.append(name,range,amount)
  const update=()=>{
   const value=Number(range.value);values[prop]=value;amount.textContent=value+' px'
   document.body.style.setProperty('--cg-'+prop+'-height',value+'px')
  }
  range.value=String(Number.isFinite(stored[prop])?Math.max(min,Math.min(max,stored[prop])):initial)
  range.addEventListener('input',()=>{update();preference(key,JSON.stringify(values))})
  update();controls.append(label);sliders.push([range,initial])
 }
 const reset=document.createElement('button');reset.id='resetPaneSizes';reset.textContent='Reset sizes'
 reset.onclick=()=>{for(const [range,initial] of sliders){range.value=initial;range.dispatchEvent(new Event('input'))}}
 controls.append(reset)
 el('executeJS').setAttribute('aria-keyshortcuts','Control+Shift+Enter')
 document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.shiftKey&&event.key==='Enter'&&!event.isComposing&&!el('studio').hidden&&!document.querySelector('dialog[open]')){
   event.preventDefault()
   if(!el('executeJS').disabled)el('executeJS').click()
  }
 },true)
})()
