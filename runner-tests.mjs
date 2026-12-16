import assert from 'node:assert/strict'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
if(!isMainThread){
  globalThis.postMessage=result=>parentPort.postMessage(result)
  await import('./frontend/runner.js')
  await globalThis.onmessage({data:workerData})
}
export function run(source,input=''){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{source,input}})
    const timer=setTimeout(()=>{worker.terminate();reject(Error('Worker did not stop'))},6000)
    worker.once('error',reject)
    worker.once('message',data=>{clearTimeout(timer);worker.terminate();resolve(data)})
  })
}
if(isMainThread){
  const result=await run('console.log(Number(prompt())+Number(readline()))','8\n12')
  assert.deepEqual(result,{output:'20\n',error:'',state:'Finished'})
  assert.equal((await run('console.log(typeof fetch,typeof document,typeof process,typeof require,typeof localStorage,typeof postMessage)')).output,'undefined undefined undefined undefined undefined undefined\n')
  assert.match((await run('console.log("hello");missing()')).error,/ReferenceError/)
  assert.match((await run('const =')).error,/SyntaxError/)
  assert.match((await run('console.log("a".repeat(40000))')).output,/truncated/)
  const memory=await run('new ArrayBuffer(32*1024*1024)')
  assert.ok(['Stopped','Error'].includes(memory.state))
  assert.equal((await run('while(true){}')).state,'Timed out')
  assert.equal((await run('console.log(2+3)')).output,'5\n')
  console.log('Runner checks passed')
}
