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
  assert.equal((await run("const n:number=Number(readline()); console.log(n*2)","7","TypeScript")).output,"14\n")
  assert.match((await run("let x: = 3","","TypeScript")).error,/Line 1/)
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
  assert.equal((await run("const n:number=Number(readline()); console.log(n*2)","7","TypeScript")).output,"14\n")
  assert.match((await run("let x: = 3","","TypeScript")).error,/Line 1/)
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
if(isMainThread){
  assert.equal((await run("const n:number=Number(readline()); console.log(n*2)","7","TypeScript")).output,"14\n")
  assert.match((await run("let x: = 3","","TypeScript")).error,/Line 1/)
  const c='#include <stdio.h>\nint main(void){int x,y;scanf("%d %d",&x,&y);printf("Sum = %d\\n",x+y);return 0;}'
  const cpp='#include <iostream>\nint main(){int a,b; std::cin >> a >> b; std::cout << a*b << std::endl;}'
  assert.equal((await run(c,'10 20','C')).output,'Sum = 30\n')
  assert.equal((await run(cpp,'10\n20','C++')).output,'200\n')
  assert.equal((await run('#include <iostream>\nusing namespace std;\nint main(){cout<<"std::cout"<<endl;return 0;}','','C++')).output,'std::cout\n')
  assert.equal((await run('#include <stdio.h>\nint main(){int a[3]={1,2,3};for(int i=0;i<3;i++){printf("%d\\n",a[i]*a[i]);}return 0;}','','C')).output,'1\n4\n9\n')
  assert.match((await run(c,'','C')).error,/Input required/)
  assert.match((await run('int main(){int a= ;return 0;}','','C')).error,/Syntax/)
  assert.match((await run('#include <vector>\nint main(){return 0;}','','C++')).error,/unavailable/)
  assert.equal((await run('int main(){while(1){} return 0;}','','C')).state,'Timed out')
  console.log('C and C++ subset tests passed')
}

async function interactive(language,source,answers){
  const channel=new SharedArrayBuffer(16392)
  const state=new Int32Array(channel,0,2)
  const worker=new Worker(new URL(import.meta.url),{workerData:{source,input:'',language,channel}})
  try{
    return await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Interactive test timed out')),7000)
      worker.once('error',e=>{clearTimeout(timer);reject(e)})
      worker.on('message',result=>{
        if(result.state!=='Waiting'){clearTimeout(timer);resolve(result);return}
        const answer=answers.shift()
        const bytes=new TextEncoder().encode(answer??'')
        new Uint8Array(channel,8).set(bytes)
        Atomics.store(state,1,answer===undefined?-1:bytes.length)
        Atomics.store(state,0,1)
        Atomics.notify(state,0)
      })
    })
  }finally{await worker.terminate()}
}
if(isMainThread){
  assert.equal((await run("const n:number=Number(readline()); console.log(n*2)","7","TypeScript")).output,"14\n")
  assert.match((await run("let x: = 3","","TypeScript")).error,/Line 1/)
  assert.equal((await interactive('Python','a=int(input())\nb=int(input())\nprint(a+b)',['3','5'])).output,'8\n')
  assert.equal((await interactive('JavaScript','console.log(prompt(),readline())',['Hello','Harsha'])).output,'Hello Harsha\n')
  assert.equal((await interactive('JavaScript','console.log(readline()===null)',[])).output,'true\n')
  console.log('Interactive input tests passed')
}
