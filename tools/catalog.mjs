import assert from 'node:assert/strict'
import {languages,translate} from '../src/i18n.mjs'
import core from '../rules/core.json' with {type:'json'}

import {Config} from '../src/index.mjs'
import {diagnosticRules} from '../src/reviews.mjs'
import {orderedRules,taskVariants} from '../src/select.mjs'
import settings from '../client/messages.json' with {type:'json'}

const controls='find examples noMatch enabled disabled needs ready before after diagnostics policy automatic intro language auto checks checksNote pausedNote scope edit extendedChecks extendedNote staleChecks staleNote staleFailed stalePassed staleUnknown staleOpen staleWorker staleRound staleExample costUnit costPairs costFollow costHold costReady costMissing costLoss costLow costWait costRestricted persistPassed persistFailed persistUnknown persistAction refused exception retrySave duplicate afterCommit panelScope panelFailed panelTimeout panelRetry loading unavailable readonly saving saved failed retry check basis next reply write location action unguarded guarded local-binding external-shim initialization indirect parse-error unsupported-syntax input-limit incomplete-block analysis-error more'.split(' ')

export function clientCatalog(catalog=core,copy=settings){
  const rules=orderedRules(catalog).map(r=>r.id)
  const fields=[...controls,...rules.flatMap(id=>[id,id+'Desc'])]
  strings(fields,'client keys')
  const dictionaries={}
  for(const lang of languages){
    const entries=copy[lang]
    dictionaries[lang]={}
    for(const key of fields){
      assert(Object.hasOwn(entries,key)&&typeof entries[key]==='string'&&entries[key].trim(),lang+'.'+key)
      dictionaries[lang][key]=entries[key]
    }
  }
  return {rules,dictionaries}
}

const vocabulary=['write','writeWords','negativeKo','negativeEn','negativeHi',
  'negativeZh','negativeEs','negativeFr','metric','stateChange']
const context=['effect','ordering','coupled','asyncState','irrelevant','independent','textSlice','uiEffect']
const ui='description task rules evidence preview none excluded supported error skipped language title previewOnly noWrite negated metric conflict duplicate limit length unknown chars session sessionExcluded panelUnavailable aliasOnly migrate hintOnly approval unsafeScope noWriteAccess compareAccess guardHeld guardApproval journalApproval bundleApproval bundleAccess noPatch textRemaining polyfillMissing polyfillUnknown'.split(' ')

function strings(values,name){
  assert(Array.isArray(values)&&values.length,name)
  assert(values.every(v=>typeof v==='string'&&v.trim()===v&&v.length),name)
  assert.equal(new Set(values).size,values.length,name)
}

export function validateCatalog(catalog=core,messages=translate,copy=settings){
  assert.equal(catalog.version,2)
  const client=clientCatalog(catalog,copy)
  assert.deepEqual(client.rules,Array.from(Config({}).rules.get()),'Config rule defaults')
  assert.deepEqual([...client.rules].sort(),Object.keys(diagnosticRules).sort(),'diagnostic rule coverage')
  const {signals,rules}=catalog
  assert.deepEqual(Object.keys(catalog.vocabulary).sort(),[...vocabulary].sort())
  for(const group of [signals,catalog.vocabulary])
    for(const [name,terms] of Object.entries(group))strings(terms,name)
  for(const key of context)assert(Object.hasOwn(signals,key),key)
  const ids=rules.map(r=>r.id)
  strings(ids,'rule ids')
  assert.equal(new Set(rules.map(r=>r.priority)).size,rules.length,'duplicate priority')
  const keys=new Set(ui)
  strings(taskVariants.map(v=>v.id),'variant parent rules')
  for(const {id,from,to,instruction} of taskVariants){
    const parent=rules.find(rule=>rule.id===id)
    assert(parent?.require.includes(from),id+' requires '+from)
    assert(Object.hasOwn(signals,to),to)
    assert(!parent.require.includes(to)&&!parent.exclude.includes(to),id+' conflicts with '+to)
    assert(!keys.has(instruction),instruction)
    keys.add(instruction)
  }
  for(const r of rules){
    assert.match(r.id,/^[a-z][a-zA-Z0-9]*$/)
    assert(['approved','candidate'].includes(r.status)&&Number.isSafeInteger(r.priority))
    assert.equal(r.instruction,r.id+'Text')
    assert(!keys.has(r.id)&&!keys.has(r.instruction),r.id)
    keys.add(r.id)
    keys.add(r.instruction)
    strings(r.require,r.id)
    strings(r.exclude,r.id)
    for(const k of [...r.require,...r.exclude])assert(Object.hasOwn(signals,k),k)
    for(const k of r.exclude){
      assert(!r.require.includes(k),r.id)
      keys.add(k==='preview'?'previewOnly':k)
    }
    if(r.conflicts!==undefined){
      strings(r.conflicts,r.id)
      for(const other of r.conflicts)assert(other!==r.id&&ids.includes(other),other)
    }
  }
  for(const lang of languages){
    const t=messages(lang)
    for(const field of ['title','description'])
      assert(typeof t.meta?.[field]==='string'&&t.meta[field].trim(),lang+'.meta.'+field)
    for(const key of keys)
      assert(Object.hasOwn(t,key)&&typeof t[key]==='string'&&t[key].trim(),lang+'.'+key)
    strings(rules.map(r=>t[r.instruction]),lang+' instructions')
  }
}
