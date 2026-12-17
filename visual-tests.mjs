import assert from 'node:assert/strict'
import {examples,trace} from './traces.ts'
for(const [mode,data] of Object.entries(examples)){
 const frames=trace(mode,data)
 assert(frames.length>1)
 for(const f of frames){
  assert(f.note)
  for(const [a,b] of f.edges)for(const id of [a,b])assert(f.points.some(p=>p.id===id))
 }
 if(mode.endsWith('sort')){
  for(const input of ['-2 4 4 0 -7','0','4 3 2 1','1 2 3']){
   assert.deepEqual(trace(mode,input).at(-1).points.map(p=>+p.label),input.split(' ').map(Number).sort((a,b)=>a-b))
  }
 }
}
const order=(...args)=>trace(...args).at(-1).order
assert.equal(order('Binary tree','1 2 3'),'2 → 1 → 3')
assert.equal(order('Binary search tree','5 3 3 9'),'3 → 3 → 5 → 9')
const graph='A-B:0, A-C:2, B-D, E'
assert.equal(order('Breadth-first search',graph),'A → B → C → D')
assert.equal(order('Depth-first search',graph),'A → B → D → C')
assert.equal(order('Breadth-first search',graph,'E'),'E')
assert.throws(()=>trace('Depth-first search',graph,'F'))
assert.throws(()=>trace('Bubble sort','1 abc'))
for(const mode of ['Stack','Queue','Linked list']){
 assert.equal(trace(mode,'- 1 2 -').at(-1).points[0].label,mode==='Stack'?'1':'2')
}
console.log('All visualizer traces passed')
