import assert from 'node:assert/strict'
import worker from './worker.mjs'
const env={CG_EDGE_KEY:'e'.repeat(40),CG_AI_KEY:'a'.repeat(40),CG_ORIGIN:'https://example.onrender.com',LAB_LIMIT:{limit:async()=>({success:false})},AI:{run:async()=>({response:'ok'})}}
const origin='https://example.workers.dev'
const post=(path,headers={},body={})=>worker.fetch(new Request(origin+path,{method:'POST',headers,body:JSON.stringify(body)}),env,{})
assert.equal((await post('/internal/ai')).status,403)
assert.equal((await post('/api/lab')).status,403)
assert.equal((await post('/api/lab',{origin})).status,429)
assert.equal((await post('/internal/ai',{Authorization:'Bearer '+env.CG_AI_KEY},{task:'test',prompt:'hello'})).status,200)
globalThis.fetch=async(url,init)=>{
 assert.equal(init.headers.get('x-cg-edge'),env.CG_EDGE_KEY)
 assert.equal(init.headers.get('authorization'),'Bearer example')
 return new Response('ok')
}
env.LAB_LIMIT.limit=async()=>({success:true})
const response=await post('/api/lab',{origin,authorization:'Bearer example'})
assert.equal(response.headers.get('cache-control'),'no-store')
console.log('Gateway checks passed')
assert.equal((await post('/api/python',{origin,'content-length':'100001'})).status,413)
assert.equal((await post('/api/lab',{origin:'https://other.invalid'})).status,403)
assert.equal((await post('/api/unknown',{origin})).status,405)
globalThis.fetch=async()=>{throw Error('offline')}
assert.equal((await post('/api/lab',{origin})).status,502)
console.log('Gateway limits and outage checks passed')
