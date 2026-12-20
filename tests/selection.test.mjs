import test from 'node:test'
import assert from 'node:assert/strict'
import core from '../rules/core.json' with {type:'json'}
import cases from '../bench/scenarios.json' with {type:'json'}
import {MAX_CHARS,planTask} from '../src/select.mjs'
import {render} from '../src/render.mjs'

const ids=t=>planTask(t).selected.map(r=>r.id)

test('30 diagnostic prompts and exclusion cases',()=>{
  for(const {task,expected} of cases){
    assert.deepEqual(ids(task),expected,task)
    assert([...render(planTask(task).selected)].length<=MAX_CHARS)
  }
})
test('explicit continuations do not join unrelated tasks or propagate forever',()=>{
  assert.deepEqual(ids('Scan the inventory. Then delete missing rows.'),['missing'])
  assert.deepEqual(ids('워커 설명만 추가. 재할당 완료 처리'),[])
  assert.deepEqual(ids('작업 큐 설계. 다른 화면. 이전 시도 응답 처리'),[])
  assert.deepEqual(ids('워커 화면. a. b. c. 이전 시도 응답 처리'),[])
  assert.deepEqual(ids('DB에 두 테이블을 저장해, 하지만 별도 모듈은 미리보기만 만들어'),['atomic'])
  assert.deepEqual(ids('조회하고 삭제하지 말고 저장해. 워커 재할당 처리.'),['missing','stale'])
  assert.deepEqual(ids('파일 조회.\n`삭제`'),[])
})
test('negative intent, read-only and unsupported activities remain silent',()=>{
  for (const task of [
    'Never delete files after a scan', 'DB 두 테이블을 조인해', '워커 재시도하지 마',
    'Compare two tables in SQLite', 'worker retry count chart',
    '원격 목록 조회 후 삭제 금지', 'DB의 두 테이블을 외부 결제와 함께 갱신해'
  ]) assert.deepEqual(ids(task),[],task)
})
test('a single denied clause cannot veto an independent match',()=>{
  const result=planTask('DB 두 테이블 읽기 전용 조회. SQLite에 두 테이블을 갱신해.')
  assert.deepEqual(result.selected.map(r=>r.id),['atomic'])
  assert.deepEqual(result.excluded,[])
})
test('explain conflicts, duplicate instructions and overflow in priority order',()=>{
  const [first,second,third]=core.rules
  const task='조회 후 삭제. DB에 두 테이블 갱신. 작업 큐 재할당'
  const trial=rules=>planTask(task,{...core,rules})
  for(const rules of [
    [{...first,conflicts:['atomic']},second,third],
    [third,{...second,conflicts:['missing']},first]
  ]){
    const plan=trial(rules)
    assert.deepEqual(plan.selected.map(r=>r.id),['missing','stale'])
    assert.equal(plan.excluded[0].reason,'conflict')
  }
  assert.equal(trial([first,{...second,instruction:first.instruction}]).excluded[0].reason,'duplicate')
  assert.equal(planTask(task).excluded[0].reason,'limit')
  const long=trial([{...first,instruction:'🚀'.repeat(MAX_CHARS)},second,third])
  assert.equal(long.excluded[0].reason,'length')
  assert.deepEqual(long.selected,[second,third])
  assert.deepEqual(trial(core.rules.filter(r=>r.id!=='missing')).selected,[second,third])
})
test('the returned plan never retains task text or unknown code fragments',()=>{
  const secret='private-example-canary'
  const plan=planTask('조회 후 삭제. DB 두 테이블 읽기 전용 '+secret)
  assert.equal(plan.excluded[0].reason,'preview')
  assert(!JSON.stringify(plan).includes(secret))
})
