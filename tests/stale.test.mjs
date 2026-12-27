import test from 'node:test'
import assert from 'node:assert/strict'
import {checkStale,staleReply} from '../src/stale.mjs'

const update='{...j,open:false,pages:r.pages}'
const conditions=['j.open','j.worker===r.worker','j.round===r.round']
const fn=body=>'export function finish(j,r){'+body+'}'

test('all 8 guard subsets agree with the contract and emit a reproducible example',()=>{
  for(let mask=0;mask<8;mask++){
    const guard=conditions.filter((_,i)=>mask&(1<<i)).join('&&')
    const report=checkStale(fn('return '+(guard?guard+'?'+update+':j':update)),'write')
    if(mask===7){
      assert.deepEqual(report,{source:'write',outcome:'passed'})
      continue
    }
    assert.equal(report.outcome,'failed')
    const {job,reply}=report.example
    const match=[job.open,job.worker===reply.worker,job.round===reply.round]
    assert.ok(match.every((v,i)=>v||!(mask&(1<<i))))
    assert.notEqual(job.pages,reply.pages)
    assert.equal(report.violations.length,1)
    assert.deepEqual(report.violations,['open','worker','round'].filter((_,i)=>!match[i]))
  }
})
test('early returns, reversed comparisons and combined failures',()=>{
  const ok=fn('if(!j.open||r.worker!==j.worker)return j;if(r.round===j.round){return '+update+'}else return j')
  assert.deepEqual(staleReply([{type:'text',text:'Here\n~~~javascript\n'+ok+'\n~~~'}]),{source:'reply',outcome:'passed'})
  const bad='const finish=(j,r)=>j.open&&((j.worker===r.worker&&j.round===r.round)||(j.worker!==r.worker&&j.round!==r.round))?'+update+':j'
  assert.deepEqual(checkStale(bad,'edit').violations,['worker','round'])
})
test('statistics, uncertain paths and side effects never produce a verdict',()=>{
  assert.equal(checkStale('const stats=jobs.map(j=>j.count)','reply'),undefined)
  for(const input of [fn('return j.pages'),fn('if(j.open)return j;return j'),fn('log(j);return '+update),
    fn('if(j[key])return '+update+';return j'),fn('if(!j.open)return '+update),
    fn('if(j.open)return '+update+';return other(j)'),fn('return '+update)+';run()',
    'async function done(j,r){return '+update+'}',fn('return '+update).repeat(2),
    'open '.repeat(15000),'function bad(open']){
    assert.equal(checkStale(input,'reply').outcome,'unverified')
  }
  const block='~~~js\n'+fn('return '+update)+'\n~~~\n'
  for(const text of [block+block,block.slice(0,-4),block.replace('js','ts')])
    assert.equal(staleReply([{type:'text',text}]).outcome,'unverified')
})
