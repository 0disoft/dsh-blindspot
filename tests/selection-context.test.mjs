import test from 'node:test'
import assert from 'node:assert/strict'
import {detectSignals,planTask} from '../src/select.mjs'

test('unmatched clauses advance the worker window and replace the previous clause',()=>{
  /** @param {string} task */
  const ids=task=>planTask(task).selected.map(rule=>rule.id)
  assert.deepEqual(ids('Worker. alpha. beta. Late response.'),['stale'])
  assert.deepEqual(ids('Worker. alpha. beta. gamma. Late response.'),[])
  assert.deepEqual(ids('Worker. Separately. Late response.'),[])
  assert.deepEqual(ids('Scan files. Then delete files.'),['missing'])
  assert.deepEqual(ids('Scan files. alpha. Then delete files.'),[])
})

test('path masking removes signals on both sides of a slash without consuming adjacent words',()=>{
  for(const word of ['/scan/delete','scan/delete','scan\\delete','scan/','📁/delete','https://scan/delete']){
    const task='Worker\t'+word+'\u00a0retry'
    assert.deepEqual(detectSignals(task),detectSignals('Worker retry'),word)
    assert.deepEqual(planTask(task),planTask('Worker retry'),word)
  }
  assert.deepEqual(planTask('Scan /。 delete'),planTask('Scan 。 delete'))
  assert.deepEqual(planTask('Scan / and delete'),planTask('Scan and delete'))
})
