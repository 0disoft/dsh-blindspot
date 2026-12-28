import test from 'node:test'
import assert from 'node:assert/strict'
import {languages} from '../src/i18n.mjs'
import {planRequest} from '../src/select.mjs'
import {accepts,diagnosticRules} from '../src/reviews.mjs'
import {Config} from '../src/index.mjs'
import {clientCatalog} from '../tools/catalog.mjs'

const rules=['missing','atomic','stale','text','persist','batch','parity']
const task='Scan and delete files. Update two tables in SQLite. Reclaim the worker job and ignore a late response. Truncate a Unicode filename. Show success after deleting from IndexedDB. Reduce SQL queries with a query per row. Validate preview and execution.'
const ids=list=>list.map(r=>r.id)

test('the diagnostic table covers exactly the enabled catalog and settings defaults',()=>{
  assert.deepEqual(Object.keys(diagnosticRules).sort(),[...rules].sort())
  assert.deepEqual(Array.from(Config({}).rules.get()),rules)
  assert.deepEqual(clientCatalog().rules,rules)
})

for(const language of languages)test(language+' distinguishes instruction limits, opt-outs and diagnostic inputs',()=>{
  const plan=planRequest(task,undefined,language)
  assert.deepEqual(ids(plan.candidates),rules)
  assert.deepEqual(ids(plan.selected),['missing','atomic'])
  assert.deepEqual(plan.excluded.map(r=>r.reason),['limit','limit','limit','limit','limit'])
  for(const id of rules){
    const excluded=planRequest(task,undefined,language,new Set([id]))
    assert.deepEqual(ids(excluded.candidates),rules.filter(r=>r!==id))
    assert.equal(excluded.excluded.find(rule=>rule.id===id).reason,'session')
    for(const approval of ['none','single','bundle'])for(const extended of [true,false])
      for(const candidate of [true,false]){
        const state={candidate,approval,extended}
        const optIn={...state,staleChecks:true}
        const late=candidate&&extended
        assert.equal(accepts('stale','reply',optIn),late)
        for(const op of ['write','edit'])assert.equal(accepts('stale',op,optIn),late&&approval!=='none')
        const text=id==='text'&&candidate
        const persist=id==='persist'&&approval==='bundle'&&extended
        assert.equal(accepts(id,'reply',state),text)
        assert.equal(accepts(id,'write',state),persist||text&&approval!=='none')
        assert.equal(accepts(id,'edit',state),persist||text&&approval!=='none'&&extended)
      }
  }
})
