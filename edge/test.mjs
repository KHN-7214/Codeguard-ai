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
const get=path=>worker.fetch(new Request(origin+path),env,{waitUntil:p=>p})
assert.equal((await get('/config.json')).status,404)
assert.equal((await get('/nested/app.js')).status,404)
assert.equal((await post('/api/project-zip',{origin,'content-length':'600001'})).status,413)
const cache=new Map()
globalThis.caches={default:{match:async url=>cache.get(url)?.clone(),put:async(url,res)=>cache.set(url,res)}}
let calls=0
globalThis.fetch=async(url,options)=>{
 calls++
 assert.equal(options.headers.has('authorization'),false)
 assert.equal(options.headers.has('cookie'),false)
 return new Response('sample')
}
assert.equal((await get('/app.js')).headers.get('cache-control'),'public, max-age=60')
assert.equal(await (await get('/app.js')).text(),'sample')
assert.equal(calls,1)
assert.equal((await get('/')).headers.get('cache-control'),'no-store')
assert.equal((await get('/app.js?v=1')).headers.get('cache-control'),'no-store')
assert.equal(cache.size,1)
console.log('Static cache and route checks passed')
assert.equal((await get('/sw.js')).headers.get('cache-control'),'no-store')
assert.equal((await get('/manifest.webmanifest')).status,200)
assert.equal((await get('/app-icon.svg')).status,200)
console.log('Install routes passed')
env.API_LIMIT={limit:async()=>({success:true})}
assert.equal((await post('/internal/ai',{Authorization:'Bearer '+env.CG_AI_KEY},{task:'test',prompt:'x'.repeat(70000)})).status,413)
assert.equal((await post('/api/python',{origin},{text:'x'.repeat(100000)})).status,413)
env.API_LIMIT.limit=async()=>{throw Error('binding down')}
assert.equal((await post('/api/python',{origin})).status,503)
console.log('Actual body-size limits and fail-closed limiter passed (mock gateway).')
