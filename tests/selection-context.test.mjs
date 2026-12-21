import test from 'node:test'
import assert from 'node:assert/strict'
import {planTask} from '../src/select.mjs'

test('unmatched clauses advance the worker window and replace the previous clause',()=>{
  /** @param {string} task */
  const ids=task=>planTask(task).selected.map(rule=>rule.id)
  assert.deepEqual(ids('Worker. alpha. beta. Late response.'),['stale'])
  assert.deepEqual(ids('Worker. alpha. beta. gamma. Late response.'),[])
  assert.deepEqual(ids('Worker. Separately. Late response.'),[])
  assert.deepEqual(ids('Scan files. Then delete files.'),['missing'])
  assert.deepEqual(ids('Scan files. alpha. Then delete files.'),[])
})
