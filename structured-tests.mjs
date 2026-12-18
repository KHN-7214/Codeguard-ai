import assert from 'node:assert/strict'
await import('./frontend/structured.js')
const {model,descriptor,modes,isRequest}=globalThis.cgVisualModel
const last=(visualization,data)=>model({visualization,data}).at(-1)
for(const name of ['bubble-sort','insertion-sort']){
 for(const a of [[4,1,0,-2,1],[9,8,7,6,5,4],[1],[1,2,3]])assert.deepEqual(last(name,a).items,a.slice().sort((x,y)=>x-y))
}
assert.match(last('binary-search',{values:[1,3,5,7],target:5}).note,/index 2/)
assert.match(last('linear-search',{values:[2,1],target:3}).note,/not found/)
assert.throws(()=>last('binary-search',{values:[2,1],target:1}),/sorted/)
assert.deepEqual(last('stack',[1,2,{op:'remove'}]).items,['1'])
assert.deepEqual(last('queue',[1,2,{op:'remove'}]).items,['2'])
assert.deepEqual(last('linked-list',[1,2,{op:'remove'},3]).items,['2','3'])
assert.deepEqual(last('array',['a','b']).items,['a','b'])
for(const a of [[30,20,10],[10,20,30],[30,10,20],[10,30,20],[3,1,4,2,7,6,5]]){
 const f=last('avl',a),children=new Map(f.nodes.map(n=>[n.id,[]])),incoming=new Set()
 for(const e of f.edges){children.get(e.from).push(e.to);incoming.add(e.to)}
 const root=f.nodes.find(n=>!incoming.has(n.id))
 function height(id){const hs=children.get(id).map(height); assert.ok(Math.abs((hs[0]||0)-(hs[1]||0))<=1);return 1+Math.max(0,...hs)}
 height(root.id)
 const values=f.nodes.slice().sort((a,b)=>a.x-b.x).map(n=>Number(n.label))
 assert.deepEqual(values,a.slice().sort((x,y)=>x-y))
}
const heap=last('heap',[1,3,5,4,2]),nodes=new Map(heap.nodes.map(n=>[n.id,+n.label]))
for(const e of heap.edges)assert.ok(nodes.get(e.from)>=nodes.get(e.to))
for(const mode of ['binary-tree','bst'])assert.equal(last(mode,[2,1,3]).nodes.length,3)
const graph={nodes:['A','B','C','D'],edges:[['A','B',5],['A','C',1],['C','B',2],['B','D',1]],start:'A',target:'D',directed:true}
const shortest=last('dijkstra',graph)
assert.deepEqual(shortest.distances,[['A',0],['B',3],['C',1],['D',4]])
assert.deepEqual(shortest.path,[0,2,1,3])
assert.deepEqual(last('bfs',graph).order,['A','B','C','D'])
assert.equal(new Set(last('dfs',graph).order).size,4)
assert.equal(last('graph',graph).edges.length,4)
assert.throws(()=>last('dijkstra',{...graph,edges:[['A','B',-1]]}),/nonnegative/)
assert.match(last('dijkstra',{...graph,edges:[]}).note,/unreachable/)
assert.equal(last('lcs',{a:'ABCBDAB',b:'BDCABA'}).matrix.at(-1).at(-1),4)
assert.deepEqual(last('matrix',[[1,2],[3,4]]).matrix,[[1,2],[3,4]])
assert.throws(()=>last('matrix',[[1],[2,3]]),/rectangular/)
assert.match(last('fibonacci',6).note,/8/)
assert.deepEqual(last('recursion',[['main'],['main','f']]).items,['main','f'])
assert.equal(last('histogram',[1,2,3,4,5,5]).items.reduce((x,y)=>x+y),6)
assert.equal(last('statistics',[1,2,3]).stats.mean,2)
assert.deepEqual(last('scatter',[[0,1],[2,4]]).points,[[0,1],[2,4]])
assert.equal(last('line',[1,2,3]).connected,true)
assert.equal(descriptor('@viz avl\n[2,1,3]').visualization,'avl')
assert.equal(isRequest('{"visualization":"array","data":[1]}'),true)
assert.equal(isRequest('{"chart":"line","data":[1]}'),false)
assert.throws(()=>last('bad',[1]),/Unsupported/)
console.log('All '+modes.length+' structured modes: algorithm invariants and invalid data checks passed.')
