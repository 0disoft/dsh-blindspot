import test from 'node:test'
import assert from 'node:assert/strict'
import {compareCandidates,fromArray,spread,patchChoice,rankTrials} from '../src/candidates.mjs'
import {original,comparisonPolicy} from '../src/verify.mjs'
import {createHash} from 'node:crypto'

const form='value.slice(0, limit)'
const hash=text=>createHash('sha256').update(text).digest('hex')

test('a smaller failing or unstable candidate never displaces a passing one',()=>{
  for(const outcome of ['failed','unstable','unverified']){
    const seen=[]
    const result=compareCandidates(original,form,comparisonPolicy,source=>{
      seen.push(source)
      return {outcome:source.includes('Array.from')?'passed':outcome}
    },hash)
    assert.equal(seen.length,2)
    assert.equal(seen[1],original.replace(form,"Array.from(value).slice(0, limit).join('')"))
    assert.equal(result.selection,'only-pass')
    assert.equal(result.transform,fromArray)
    assert.equal(result.candidate,hash(seen[1]))
    assert.ok(result.trials[0].changeBytes<result.trials[1].changeBytes)
  }
})

test('no verified candidate or unauthorized transforms cannot yield a winning patch',()=>{
  const reject=()=>({outcome:'failed'})
  const result=compareCandidates(original,form,comparisonPolicy,reject,hash)
  assert.equal(result.selection,'none')
  assert.equal(result.candidate,null)
  for(const transforms of [[spread,fromArray,spread],['unlisted']]){
    assert.throws(()=>compareCandidates(original,form,{...comparisonPolicy,transforms},reject,hash),
      /candidate budget exceeded|unsupported transform/)
  }
})

test('patch numbers keep their original positions after ranking and blocking',()=>{
  const first={transform:spread,candidate:hash('a'),outcome:'passed',changeBytes:2}
  const second={...first,transform:fromArray,candidate:hash('b')}
  const tie=rankTrials([first,second])
  assert.equal(patchChoice(tie),'/blindspot patch 1\n/blindspot patch 2')
  assert.equal(patchChoice(tie,1),first)
  assert.equal(patchChoice(tie,2),second)
  assert.equal(patchChoice(tie,3),undefined)
  for(const excluded of [{...first,blocked:true},{...first,outcome:'failed'}]){
    const decision=rankTrials([excluded,second])
    assert.equal(patchChoice(decision),second)
    assert.equal(patchChoice(decision,1),undefined)
    assert.equal(patchChoice(decision,2),second)
    assert.equal(patchChoice(rankTrials([excluded])),undefined)
  }
})
