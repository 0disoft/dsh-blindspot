import {join} from 'node:path'
import {readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {compare} from '../compare.mjs'
import {fingerprint} from '../plan.mjs'
import {render} from '../../src/render.mjs'
import {isDeepStrictEqual} from 'node:util'
import {plan,rules,language,trial as baseline} from './plan.mjs'
import {read,batch} from './runner.mjs'
import * as suite from './checks.mjs'

function observed(p,r,trial){
  if(!r||!isDeepStrictEqual(r.environment,trial.environment)||!Array.isArray(r.ids)||!r.session||r.promptHash!==p.promptHash||
    r.model!==trial.settings.model||r.dsh!==trial.settings.dsh)return false
  const selected=r.ids.map(id=>rules.find(rule=>rule.id===id))
  return selected.every(Boolean)&&new Set(r.ids).size===r.ids.length&&
    r.observedHash===fingerprint(render(selected,language))&&
    (p.arm==='C'||r.observedHash===p.guidanceHash)
}

export function summarize(dir,grade=false){
  const {budget,trial}=batch(dir)
  const observations=[],sessions=new Set(),submissions={},invalidRecords=[]
  const attempts=readdirSync(join(dir,'attempts'))
  for(const p of plan){
    const file=folder=>join(dir,folder,p.id+'.json')
    // A hard stop can leave a truncated slot. Keep its reservation and never echo raw JSON.
    const load=folder=>{
      try{return read(file(folder))}
      catch(error){
        if(error.code==='ENOENT')return null
        if(!(error instanceof SyntaxError))throw error
        invalidRecords.push({folder,id:p.id})
        return null
      }
    }
    const r=load('observations')
    const valid=observed(p,r,trial)&&!sessions.has(r.session)
    if(valid)sessions.add(r.session)
    observations.push({id:p.id,arm:p.arm,key:p.key,expected:p.ids,actual:r?.ids??null,
      expectedHash:p.guidanceHash,observedHash:r?.observedHash??null,valid,
      match:valid&&p.guidanceHash===r.observedHash})
    if(!grade)continue
    const attempt=load('attempts'),row=load('submissions')
    if(!valid||r.observedHash!==p.guidanceHash||!observed(p,attempt,trial)||!observed(p,row,trial)||
        row.session!==attempt.session||row.observedHash!==attempt.observedHash)continue
    submissions[p.id]=row
  }
  const controls=observations.filter((o,i)=>o.arm==='C'&&!plan[i].target&&o.valid)
  const falsePositives=controls.filter(o=>o.actual.length>0).length
  const report={routing:{controls:controls.length,falsePositives,
      falsePositiveRate:controls.length?falsePositives/controls.length:null,
      unverified:plan.length-sessions.size,abstention:1-sessions.size/plan.length},
    environment:trial.environment,experiment:trial.experiment,plugin:trial.plugin,language,
    planned:plan.length,observed:sessions.size,matched:observations.filter(o=>o.match).length,
    attempts:attempts.length,budget,observations,...(invalidRecords.length?{invalidRecords}:{})}
  if(!grade)return report
  assert(attempts.length<=budget.calls&&attempts.length*budget.perCallMicros<=budget.maxMicros)
  const result=compare(submissions,{plan,rules,suite,environment:trial.settings})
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
  const metrics={}
  for(const arm of ['A','B','C']){
    const slots=plan.filter(p=>p.arm===arm)
    const started=slots.filter(p=>attempts.includes(p.id+'.json'))
    const graded=result.arms[arm]
    const usage=started.map(p=>{
      const row=submissions[p.id]
      if(!row||![row.inputTokens,row.outputTokens].every(n=>Number.isSafeInteger(n)&&n>=0))return null
      const sum=row.inputTokens+row.outputTokens
      return Number.isSafeInteger(sum)&&sum>0?sum:null
    })
    const known=usage.filter(n=>n!==null)
    const measured=known.reduce((a,b)=>a+b,0)
    const total=started.length&&known.length===started.length&&Number.isSafeInteger(measured)?measured:null
    metrics[arm]={planned:slots.length,attempts:started.length,graded:graded.graded,
      incomplete:started.length-graded.graded,successes:graded.fullPass,
      successRate:started.length?graded.fullPass/started.length:null,
      abstention:started.length?1-graded.graded/started.length:null,
      knownTokens:measured,unknownUsage:started.length-known.length,totalTokens:total,
      perSuccess:total&&graded.fullPass?total/graded.fullPass:null}
  }
  const builds=new Set(Object.values(submissions).map(r=>r.observedBuild))
  const build=builds.size===1?[...builds][0]:null
  const comparable=typeof build==='string'&&build===baseline.build&&!!trial.environment?.reasoningEffort&&
    Object.values(metrics).every(m=>m.totalTokens!==null&&m.graded===m.planned)
  return {...report,...result,outcomes,metrics,observedBuild:build??null,
    reservedMicros:attempts.length*budget.perCallMicros,
    releaseDecision:comparable?result.decision:'hold'}
}
