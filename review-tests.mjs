import {scanScript} from './analyze.mjs'
import assert from 'node:assert/strict'
const scan=s=>scanScript(s,'JavaScript')
assert.deepEqual(scan('console.log("Eligible"); console.log(doWork());'),[])
assert.deepEqual(scan('const re = /a==b/; /*var age=1;*/ console.log(`a == b`);'),[])
assert.equal(scan('const age = ;')[0].type,'Error')
assert.equal(scan('if (age == null) console.log(age);')[0].replacement,undefined)
assert.equal(scan('if (a == 2) console.log("Passed");')[0].replacement,'if (a === 2) console.log("Passed");')
assert.equal(scan('if (a === 2) {}')[0].title,'Empty if block')
assert.equal(scan('function f(){return 2; print(1)}')[0].title,'Unreachable statement')
assert.deepEqual(scanScript('const x: number = 2;', 'TypeScript'),[])
assert.equal(scanScript('const x: = 2;', 'TypeScript')[0].type,'Error')
console.log('Script review tests passed')
for(const l of ['JavaScript','TypeScript']){
 const items=scanScript('a = 10\nb = 0\nprint(a / b)',l)
 assert.equal(items[0].replacement,'console.log(a / b)')
 assert.equal(items[1].title,'Zero-valued divisor')
 assert.equal(scanScript('let b=0; b=3; console.log(10/b)',l).length,0)
 assert.equal(scanScript('function print(x){}; print(1)',l).length,0)
}
