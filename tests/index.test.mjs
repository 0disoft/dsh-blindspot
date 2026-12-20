import test from 'node:test'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {aggregate,review,validate,isTest,kinds} from '../tools/index.mjs'

const events=readFileSync(new URL('../evidence/events.jsonl', import.meta.url),'utf8')
  .trim().split('\n').map(row=>JSON.parse(row))
const stages=review.projects.flatMap(p=>p.stages)
test('human ledger matches the recorded data',()=>{
  const cli=fileURLToPath(new URL('../tools/report.mjs', import.meta.url))
  const actual=execFileSync(process.execPath,[cli,'--ledger'],{encoding:'utf8'})
  assert.equal(readFileSync(new URL('../evidence/ledger.md',import.meta.url),'utf8').replaceAll('\r\n','\n'),actual)
})

test('round 1 anchors, all stages and all SHA mappings',()=>{
  validate(events)
  assert.equal(stages.length,60)
  assert.deepEqual(kinds.map(k=>events.filter(e=>e.kind===k).length),[24,8,23,20,18,18])
  for(const e of events.filter(e=>e.sha)){
    assert.match(e.parent,/^[a-f0-9]{40}$/)
    for(const f of e.files){
      assert.equal(f.testPath,isTest(f.path))
      assert(['baseline','new','added-earlier','changed-earlier'].includes(f.origin))
      for(const n of [f.added,f.deleted]) assert(n===null || (Number.isInteger(n) && n>=0))
    }
  }
})
test('report omissions cannot inflate clean reviews',()=>{
  assert.deepEqual(stages.filter(s=>s.stage===2 && !s.items.length).map(s=>s.status),
    ['not-run','limited','not-run'])
  const failed=events.filter(e=>!e.sha)
  assert.equal(failed.length,1)
  assert.equal(failed[0].id,'07-S4-1')
  assert.equal(failed[0].replay.fix,'unresolved')
  assert.equal(events.find(e=>e.id==='07-S4-2').sha.slice(0,7),'d7958ce')
})
test('one project contributes at most once to each family',()=>{
  const g=new Map(aggregate(events)).get('missing')
  assert.equal(g.ids.length,6)
  assert.equal(g.projects.size,5)
  assert.equal(g.confirmed.size,3)
  assert.equal(events.filter(e=>e.replay?.fix==='pass').length,7)
})
test('runtime provider suffix and regression tests are distinguished',()=>{
  assert.equal(isTest('app/services/payments/providers/stripe_test.py'),false)
  assert(isTest('src/a.test.ts') && isTest('tests/a.rs') && isTest('internal/store/a_test.go'))
  assert.equal(events.filter(e=>e.source==='test-paths-only').length,20)
  assert(events.filter(e=>e.kind==='test').every(e=>e.source==='test-paths-only'))
})
test('prior change is not proof of a later regression',()=>{
  const stale=events.find(e=>e.id==='02-S1-3')
  assert.equal(stale.source,'needs-review')
  assert.equal(stale.replay.fix,'pass')
})
test('reject duplicate, gap, broken parent, relabel and missing stage',()=>{
  for(const corrupt of [
    a=>a[1].sha=a[0].sha, a=>a.splice(3,1), a=>a[1].parent=a[2].sha,
    a=>a[0].stage=2, a=>a[1].cause='stop'
  ]){
    const copy=structuredClone(events)
    corrupt(copy)
    assert.throws(()=>validate(copy))
  }
  const catalog=structuredClone(review)
  catalog.projects[0].stages.splice(1,1)
  assert.throws(()=>validate(events,catalog))
})
