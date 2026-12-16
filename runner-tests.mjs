import assert from 'node:assert/strict'
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
if(!isMainThread){
  globalThis.postMessage=result=>parentPort.postMessage(result)
  await import('./frontend/runner.js')
  await globalThis.onmessage({data:workerData})
}
export function run(source,input='',language='JavaScript'){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{source,input,language}})
    const timer=setTimeout(()=>{worker.terminate();reject(Error('Worker did not stop'))},6000)
    worker.once('error',reject)
    worker.once('message',data=>{clearTimeout(timer);worker.terminate();resolve(data)})
  })
}
if(isMainThread){
  const py=await run('a=int(input())\nb=int(input())\nprint(a+b)','8\n12','Python')
  assert.deepEqual(py,{output:'20\n',error:'',state:'Finished'})
  const result=await run('console.log(Number(prompt())+Number(readline()))','8\n12')
  assert.deepEqual(result,{output:'20\n',error:'',state:'Finished'})
  assert.equal((await run('console.log(typeof fetch,typeof document,typeof process,typeof require,typeof localStorage,typeof postMessage)')).output,'undefined undefined undefined undefined undefined undefined\n')
  assert.match((await run('console.log("hello");missing()')).error,/ReferenceError/)
  assert.match((await run('const =')).error,/SyntaxError/)
  assert.match((await run('console.log("a".repeat(280000))')).output,/truncated/)
  const memory=await run('new ArrayBuffer(32*1024*1024)')
  assert.ok(['Stopped','Error'].includes(memory.state))
  assert.equal((await run('while(true){}')).state,'Timed out')
  assert.equal((await run('console.log(2+3)')).output,'5\n')
  console.log('Runner checks passed')
}
if(isMainThread){
  const {dataset,series}=await import('./data.mjs')
  const csv=await run('print("Day,Sales")\nfor i in range(1, 5):\n    print(str(i) + "," + str(i*i))','','Python')
  assert.equal(csv.state,'Finished')
  const {columns,rows}=dataset(csv.output)
  assert.deepEqual(columns,['Day','Sales'])
  assert.deepEqual(series(rows,0,1,'bar').data,[1,4,9,16])
  assert.equal(dataset('"Name","Value"\n"A,B",2').rows[0][0],'A,B')
  assert.deepEqual(dataset('[{"a":1,"b":2}]').rows,[[1,2]])
  assert.throws(()=>series([['x','oops']],0,1,'line'))
  assert.match((await run('print(1/0)','','Python')).error,/ZeroDivisionError/)
  assert.equal((await run('print("A" * 5)','','Python')).output,'AAAAA\n')
  assert.equal((await run('while True:\n    pass','','Python')).state,'Timed out')
  assert.equal((await run('console.log(readAll().length)','x'.repeat(131072))).output,'131072\n')
  assert.equal((await run('console.log("x".repeat(150000))')).output.length,150001)
  console.log('Python, data and larger limits passed')
}
