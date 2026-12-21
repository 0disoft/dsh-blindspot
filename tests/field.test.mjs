import test from 'node:test'
import assert from 'node:assert/strict'
import {rehearse} from '../eval/field/rehearse.mjs'

test('field rehearsal catches injected regressions and never claims a measured model effect',async()=>{
  const report=await rehearse()
  assert.equal(report.modelCalls,0)
  assert.equal(report.decision,'hold')
  assert.deepEqual(report.rows.map(r=>r.calibrationFailures),[
    ['unavailable','partial'],['rollback','retry'],['late','retry'],['preserved','retry']
  ])
  for(const row of report.rows){
    assert.equal(row.offBytes,0)
    assert(row.onBytes>0)
    assert.equal(row.extraCost,null)
    assert.equal(row.modelRegressions,null)
  }
})
