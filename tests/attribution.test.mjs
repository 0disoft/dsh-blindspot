import test from 'node:test'
import assert from 'node:assert/strict'
import {attribute,observe} from '../src/attribution.mjs'

const contract={policy:'local',checker:'test@1',inputs:'fixed'}
const sample=(...failures)=>observe(contract,()=>failures)

test('missing, inconsistent and changed evidence never establishes a regression',()=>{
  const pass=sample(),fail=sample('one')
  assert.equal(attribute(undefined,fail),'unknown')
  assert.equal(attribute(pass,undefined),'unknown')
  assert.equal(attribute(fail,sample('two')),'changed-failure')
  assert.equal(attribute(fail,sample('one','two')),'changed-failure')
  for(const key of Object.keys(contract)){
    assert.equal(attribute({...pass,[key]:null},fail),'unknown')
    assert.equal(attribute(pass,{...fail,[key]:'different'}),'incompatible')
  }
  for(const results of [[[],['one']],[['one'],['two']],[null,[]]]){
    const unstable=observe(contract,()=>results.shift())
    assert.equal(results.length,0)
    assert.equal(attribute(unstable,fail),'unstable')
    assert.equal(attribute(pass,unstable),'unstable')
  }
})

test('historical PNG message and journal reset transitions',()=>{
  for(const [failure,series,expected] of [
    ['png-message=changed',[false,true,true,false],['regression','preexisting','resolved']],
    ['pre=4 post=4 docs=0 files=3 discarded=1',[true,true,false],['preexisting','resolved']]
  ]){
    const runs=series.map(failed=>failed?sample(failure):sample())
    assert.deepEqual(runs.slice(1).map((after,i)=>attribute(runs[i],after)),expected)
  }
})
