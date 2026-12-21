import {join} from 'node:path'
import {existsSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {compare} from '../compare.mjs'
import {fingerprint} from '../plan.mjs'
import {render} from '../../src/render.mjs'
import {plan,rules,trial,language} from './plan.mjs'
import {read,verify} from './runner.mjs'
import * as suite from './checks.mjs'

function observed(p,r){
  if(!r||!Array.isArray(r.ids)||!r.session||r.promptHash!==p.promptHash||
    r.model!==trial.settings.model||r.dsh!==trial.settings.dsh)return false
  const selected=r.ids.map(id=>rules.find(rule=>rule.id===id))
  return selected.every(Boolean)&&new Set(r.ids).size===r.ids.length&&
    r.observedHash===fingerprint(render(selected,language))&&
    (p.arm==='C'||r.observedHash===p.guidanceHash)
}

export function summarize(dir,grade=false){
  const budget=verify(dir)
  const observations=[],sessions=new Set(),submissions={}
  const attempts=readdirSync(join(dir,'attempts'))
  for(const p of plan){
    const file=folder=>join(dir,folder,p.id+'.json')
    const load=folder=>existsSync(file(folder))?read(file(folder)):null
    const r=load('observations')
    const valid=observed(p,r)&&!sessions.has(r.session)
    if(valid)sessions.add(r.session)
    observations.push({id:p.id,arm:p.arm,key:p.key,expected:p.ids,actual:r?.ids??null,
      expectedHash:p.guidanceHash,observedHash:r?.observedHash??null,valid,
      match:valid&&p.guidanceHash===r.observedHash})
    if(!grade)continue
    const attempt=load('attempts'),row=load('submissions')
    if(!valid||r.observedHash!==p.guidanceHash||!observed(p,attempt)||!observed(p,row)||
        row.session!==attempt.session||row.observedHash!==attempt.observedHash)continue
    submissions[p.id]=row
  }
  const report={experiment:trial.experiment,plugin:trial.plugin,language,
    planned:plan.length,observed:sessions.size,matched:observations.filter(o=>o.match).length,
    attempts:attempts.length,budget,observations}
  if(!grade)return report
  assert(attempts.length<=budget.calls&&attempts.length*budget.perCallMicros<=budget.maxMicros)
  const result=compare(submissions,{plan,rules,suite})
  for(const row of result.rows) row.observedHash=submissions[row.id]?.observedHash??null
  const outcomes=plan.filter(p=>p.arm==='C'&&p.repeat===1).map(p=>{
    const pairs=result.pairs.filter(x=>x.key===p.key)
    const tally=i=>{
      const counts={win:0,tie:0,loss:0,unknown:0}
      for(const {complete,outcome:o} of pairs){
        const label=!complete?'unknown':o[i]===o[2]?'tie':o[2]==='pass'?'win':'loss'
        counts[label]++
      }
      return counts
    }
    return {key:p.key,rule:p.rule,target:p.target,vsA:tally(0),vsB:tally(1),
      newFailures:pairs.filter(x=>x.newFailure).length}
  })
  return {...report,...result,outcomes}
}
