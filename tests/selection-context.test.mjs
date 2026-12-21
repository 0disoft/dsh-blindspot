import test from 'node:test'
import assert from 'node:assert/strict'
import {detectSignals,planTask} from '../src/select.mjs'

test('unmatched clauses advance the worker window and replace the previous clause',()=>{
  /** @param {string} task */
  const ids=task=>planTask(task).selected.map(rule=>rule.id)
  assert.deepEqual(ids('Worker. alpha. beta. Late response.'),['stale'])
  assert.deepEqual(ids('Worker. alpha. beta. gamma. Late response.'),[])
  assert.deepEqual(ids('Worker. Scan. beta. Late response.'),['stale'])
  assert.deepEqual(ids('Worker. Scan. beta. gamma. Late response.'),[])
  assert.deepEqual(ids('Worker. Scan. beta. Worker. alpha. beta. Late response.'),['stale'])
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

test('the same negation applies to file effects and display actions',()=>{
  for(const task of [
    '조회 후 삭제하지 마. 검색 결과를 강조하지 마',
    '조회 후 삭제 금지. 검색 결과 강조 금지',
    'Don’t delete after scan. Don’t highlight search results.',
    'Never delete after scan. Never highlight search results.'
  ]){
    const plan=planTask(task)
    assert.deepEqual(plan.selected,[],task)
    assert.deepEqual(plan.excluded.map(r=>[r.id,r.reason]),[
      ['missing','negated'],['text','negated']
    ],task)
  }
})

test('mixed display and storage actions apply negation individually and read-only intent to both',()=>{
  /** @param {string} task */
  function decision(task){
    const {selected,excluded}=planTask(task)
    return [selected.map(r=>r.id),excluded.map(r=>[r.id,r.reason])]
  }
  assert.deepEqual(decision('Do not highlight search results but show success for local storage'),
    [['persist'],[['text','negated']]])
  assert.deepEqual(decision('Highlight search results but do not show success for local storage'),
    [['text'],[['persist','negated']]])
  assert.deepEqual(decision('Only read the name length limit and the balance in local storage'),
    [[],[['text','preview'],['persist','preview']]])
})
