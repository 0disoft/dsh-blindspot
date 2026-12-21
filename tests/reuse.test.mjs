import test from 'node:test'
import assert from 'node:assert/strict'
import {createReuse} from '../src/reuse.mjs'

const contract={checker:'suite',policy:'fixed',inputs:'six'}
const plan={...contract,scope:'one',runtime:'node',dependencies:[],locks:[],pure:true}
const pass={...contract,outcome:'passed',failures:[]}
const fail={...contract,outcome:'failed',failures:['case-1']}

test('only closed deterministic plans with complete matching passes can reuse',()=>{
  for(const patch of [{dependencies:null},{dependencies:['a.js']},{locks:['lock']},{locks:null},
    {runtime:''},{scope:null},{pure:false},{inputs:undefined},{checker:null},{policy:''}]){
    const cache=createReuse({...plan,...patch},()=>pass)
    cache.accept('a',pass)
    assert.equal(cache.inspect('a').method,'full')
  }
  const cache=createReuse(plan,()=>pass)
  for(const patch of [fail,{outcome:'unstable'},{outcome:'cancelled'},{failures:null},{failures:['x']},
    {inputs:'new'},{policy:'changed'},{checker:'new'}]){
    cache.accept('a',{...pass,...patch})
    assert.equal(cache.inspect('a').method,'full')
  }
  for(let i=0;i<17;i++)cache.accept(String(i),pass)
  assert.equal(cache.inspect('0').method,'full')
  assert.equal(cache.inspect('1').method,'compared')
  assert.equal(cache.inspect('1').method,'reused')
  cache.clear()
  assert.equal(cache.inspect('1').method,'full')
})

test('a shadow mismatch returns the fresh result and disables reuse across the plan',()=>{
  let result=pass
  const cache=createReuse(plan,()=>result)
  for(const key of ['x','y'])cache.accept(key,pass)
  assert.equal(cache.inspect('x').method,'compared')
  for(let i=0;i<31;i++)assert.equal(cache.inspect('x').method,'reused')
  result=fail
  assert.deepEqual(cache.inspect('x'),{method:'mismatch',result:fail})
  assert.equal(cache.enabled,false)
  cache.accept('x',pass)
  for(const key of ['x','y'])assert.deepEqual(cache.inspect(key),{method:'full',result:fail})
})
