export const examples:Record<string,string>={
 'Quick sort':'9 3 5 8 2 1 7',
 'Shell sort':'7 0 -2 4 8 5 1',
 'Cocktail sort':'9 6 1 8 0 4',
 'Heap sort':'4 1 7 3 8 5 2',
 'Bubble sort':'7 3 9 2 6 1',
 'Insertion sort':'8 4 5 1 3',
 'Selection sort':'6 8 2 7 3',
 'Binary tree':'1 2 3 4 5 6 7',
 'Binary search tree':'8 3 10 1 6 14 4 7',
 'Breadth-first search':'A-B:4, A-C:2, B-D:3, C-D:1, C-E:5',
 'Depth-first search':'A-B:4, A-C:2, B-D:3, C-D:1, C-E:5',
 Stack:'5 7 9 - 6 -',Queue:'5 7 9 - 6 -','Linked list':'5 7 9 - 6 -'
}
type Point={id:number,label:string,x:number,y:number,height?:number}
type Edge=[number,number,string]
export type Frame={points:Point[],edges:Edge[],active:number[],note:string,order:string}
export function trace(mode:string,input:string,start=''){
 const frames:Frame[]=[],points:Point[]=[],edges:Edge[]=[],order:string[]=[]
 function step(note:string,...active:number[]){
  frames.push({points:points.map(p=>({...p})),edges:[...edges],active,note,order:order.join(' → ')})
 }
 if(!input.trim())throw Error('Enter some data to begin.')
 if(mode.endsWith('search')){
  const names:string[]=[],adj:number[][]=[]
  function vertex(name:string){
   if(!names.includes(name)){names.push(name);adj.push([])}
   return names.indexOf(name)
  }
  for(const token of input.split(',')){
   const m=token.trim().match(/^(\w{1,4})(?:-(\w{1,4})(?::(-?\d{1,3}))?)?$/)
   if(!m)throw Error('Use A-B:4, B-C or a single node like D. Labels can have 1–4 letters or digits.')
   const a=vertex(m[1])
   if(!m[2]) continue
   const b=vertex(m[2])
   if(a===b||adj[a].includes(b))throw Error('Use distinct nodes and enter each undirected edge once.')
   adj[a].push(b);adj[b].push(a);edges.push([a,b,m[3]??''])
  }
  if(names.length>10||edges.length>14)throw Error('Use up to 10 nodes and 14 edges.')
  names.forEach((label,id)=>{
   const angle=id*2*Math.PI/names.length
   points.push({id,label,x:300+236*Math.sin(angle),y:160-122*Math.cos(angle)})
  })
  const root=start.trim()?names.indexOf(start.trim()):0
  if(root<0)throw Error('Choose a start node from your graph.')
  const seen=new Set<number>(),breadth=mode.startsWith('Breadth')
  const pending=[root]
  step('Start at '+names[root]+'. Follow edges in input order. Weights do not affect traversal.',root)
  while(pending.length){
   const id=pending.shift()!
   if(seen.has(id))continue
   seen.add(id);order.push(names[id])
   const next=adj[id].filter(i=>!seen.has(i))
   if(breadth)pending.push(...next.filter(i=>!pending.includes(i)))
   else pending.unshift(...next)
   const todo=[...new Set(pending)].filter(i=>!seen.has(i)).map(i=>names[i])
   step('Visit '+names[id]+'. '+(breadth?'Queue, front first':'Stack, top first')+' — '+(todo.join(', ')||'empty'),id)
  }
  step('Visited '+seen.size+' of '+names.length+' nodes. Start node '+names[root]+'.')
  return frames
 }
 const tokens=input.trim().split(/[\s,]+/)
 const linear=['Stack','Queue','Linked list'].includes(mode)
 if(tokens.length>18||tokens.some(t=>!(linear&&t==='-')&&!/^-?\d{1,3}$/.test(t)))
  throw Error('Use up to 18 entries with integers from −999 to 999.')
 const values=tokens.map(Number)
 if(linear){
  const stack=mode==='Stack',queue=mode==='Queue'
  step(stack?'Last in, first out. The top is on the right.':queue?'First in, first out. The front is on the left.':'Append at the tail and remove from the head.')
  tokens.forEach((t,id)=>{
   const remove=t==='-'
   if(remove&&!points.length){step('Nothing to remove. The structure is empty.');return}
   if(!remove)points.push({id,label:t,x:0,y:90})
   const p=remove?(stack?points.pop()!:points.shift()!):points.at(-1)!
   edges.length=0
   points.forEach((node,i)=>{
    node.x=40+i*85
    if(i&&!stack&&!queue)edges.push([points[i-1].id,node.id,'→'])
   })
   step((remove?(stack?'Pop ':queue?'Dequeue ':'Remove head '):(stack?'Push ':queue?'Enqueue ':'Append '))+p.label+'. Size is now '+points.length+'.',p.id)
  })
 }else if(mode.endsWith('tree')){
  const bst=mode.startsWith('Binary search'),children:number[][]=[]
  function layout(){
   let rank=0
   function walk(i:number,d:number){
    if(i==null)return
    walk(children[i][0],d+1)
    points[i].x=40+rank++*66;points[i].y=40+d*73
    walk(children[i][1],d+1)
   }
   walk(0,0)
  }
  step(bst?'Smaller keys go left. Equal or larger keys go right.':'Fill each level from left to right.')
  values.forEach((v,id)=>{
   let parent=Math.floor((id-1)/2),side=(id-1)%2
   if(id&&bst){
    parent=0
    while(true){
     side=v<values[parent]?0:1
     step(v+(side?' ≥ ':' < ')+values[parent]+'. Go '+(side?'right.':'left.'),parent)
     if(children[parent][side]==null)break
     parent=children[parent][side]
    }
   }
   if(id){children[parent][side]=id;edges.push([parent,id,side?'R':'L'])}
   children.push([]);points.push({id,label:String(v),x:0,y:0});layout()
   step('Insert '+v+(id?' under '+values[parent]: ' as the root')+'.',id)
  })
  for(const p of [...points].sort((a,b)=>a.x-b.x)){
   order.push(p.label);step('Inorder traversal visits left subtree, node, then right subtree. Visit '+p.label+'.',p.id)
  }
 }else{
  const min=Math.min(0,...values),max=Math.max(0,...values),unit=190/(max-min||1)
  values.forEach((v,id)=>points.push({id,label:String(v),x:40+id*64,y:50+(max-Math.max(v,0))*unit,height:Math.max(2,Math.abs(v)*unit)}))
  const val=(i:number)=>Number(points[i].label)
  function compare(i:number,j:number){
   step('Compare '+val(i)+' with '+val(j)+'. '+(val(i)>val(j)?'The second is smaller.':'They are in order.'),points[i].id,points[j].id)
   return val(i)>val(j)
  }
  function swap(i:number,j:number){
   const a=points[i],b=points[j]
   points[i]=b;points[j]=a
   a.x=40+j*64;b.x=40+i*64
   step('Swap '+a.label+' and '+b.label+'.',a.id,b.id)
  }
  function quick(lo:number,hi:number){
   if(lo>=hi)return
   step('Partition around the last value, '+val(hi)+'.',points[hi].id)
   let left=lo
   for(let k=lo;k<hi;k++){
    if(!compare(k,hi)){
     if(left!==k)swap(left,k)
     left++
    }
   }
   if(left!==hi)swap(left,hi)
   quick(lo,left-1)
   quick(left+1,hi)
  }
  function heap(root:number,end:number){
   let child=root*2+1
   while(child<end){
    if(child+1<end&&compare(child+1,child))child++
    if(!compare(child,root))return
    swap(root,child)
    root=child
    child=root*2+1
   }
  }
  if(mode==='Shell sort'){
   for(let gap=Math.floor(points.length/2);gap>0;gap=Math.floor(gap/2)){
    step('Insertion pass with a gap of '+gap+'.')
    for(let i=gap;i<points.length;i++){
     for(let j=i;j>=gap&&compare(j-gap,j);j-=gap)swap(j-gap,j)
    }
   }
  }else if(mode==='Cocktail sort'){
   let left=0,right=points.length-1
   while(left<right){
    let changed=false
    step('Sweep right to move the largest remaining value to the end.')
    for(let j=left;j<right;j++)if(compare(j,j+1)){swap(j,j+1);changed=true}
    if(!changed)break
    right--
    step('Sweep left to move the smallest remaining value to the front.')
    for(let j=right;j>left;j--)if(compare(j-1,j))swap(j-1,j)
    left++
   }
  }else if(mode==='Quick sort'){
   step('Partition into smaller and larger groups, then repeat inside each group.')
   quick(0,points.length-1)
  }else if(mode==='Heap sort'){
   step('Build a max heap. Move its largest value to the right and repair the heap.')
   for(let i=Math.floor(points.length/2)-1;i>=0;i--)heap(i,points.length)
   for(let i=points.length-1;i>0;i--){swap(0,i);heap(0,i)}
  }else{
  step(mode==='Bubble sort'?'Move the largest remaining value to the right on each pass.':mode==='Insertion sort'?'Insert each value into the sorted prefix.':'Find the smallest remaining value and move it to the front.')
  for(let i=0;i<points.length-1;i++){
   if(mode==='Bubble sort'){
    let changed=false
    for(let j=0;j<points.length-i-1;j++)if(compare(j,j+1)){swap(j,j+1);changed=true}
    if(!changed)break
   }else if(mode==='Insertion sort'){
    for(let j=i+1;j>0&&compare(j-1,j);j--)swap(j-1,j)
   }else{
    let k=i
    for(let j=i+1;j<points.length;j++)if(compare(k,j))k=j
    if(k!==i)swap(i,k)
   }
  }
  }
  step('Sorted from smallest to largest.')
 }
 return frames
}
