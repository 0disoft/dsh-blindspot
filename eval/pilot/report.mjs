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

// Drop a whole task (all repeats) together. This is sensitivity, not a confidence interval.
function sensitivity(outcomes,field){
  const complete=outcomes.filter(o=>!o[field].unknown)
  const effect=o=>(o[field].win-o[field].loss)/ (o[field].win+o[field].loss+o[field].tie)
  const sum=complete.reduce((n,o)=>n+effect(o),0)
  const n=complete.length
  const omitted=n>1?complete.map(o=>(sum-effect(o))/(n-1)):[]
  return {tasks:n,missing:outcomes.length-n,delta:n?sum/n:null,
    leaveOneTaskOut:n>=2?[Math.min(...omitted),Math.max(...omitted)]:null}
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
  const metrics={},strata=[]
  const provider=trial.environment?.provider??null
  const attempted=new Set(attempts.map(name=>name.slice(0,-5)))
  for(const arm of ['A','B','C']){
    const slots=plan.filter(p=>p.arm===arm)
    const started=slots.filter(p=>attempted.has(p.id))
    const groups=new Map()
    for(const p of started){
      const value=submissions[p.id]?.observedBuild
      const build=typeof value==='string'&&value.trim()?value:null
      if(!groups.has(build))groups.set(build,[])
      groups.get(build).push(p)
    }
    function measure(entries){
      const rows=entries.map(p=>result.rows.find(r=>r.id===p.id))
      const graded=rows.filter(r=>r.status==='graded')
      const successes=graded.filter(r=>r.functional&&!r.regression).length
      const usage=entries.map(p=>{
        const row=submissions[p.id]
        if(!row||![row.inputTokens,row.outputTokens].every(n=>Number.isSafeInteger(n)&&n>=0))return null
        const sum=row.inputTokens+row.outputTokens
        return Number.isSafeInteger(sum)&&sum>0?sum:null
      })
      const known=usage.filter(n=>n!==null)
      const measured=known.reduce((a,b)=>a+b,0)
      const total=entries.length&&known.length===entries.length&&Number.isSafeInteger(measured)?measured:null
      return {attempts:entries.length,graded:graded.length,incomplete:entries.length-graded.length,
        successes,successRate:entries.length?successes/entries.length:null,
        abstention:entries.length?1-graded.length/entries.length:null,
        knownTokens:Number.isSafeInteger(measured)?measured:null,unknownUsage:entries.length-known.length,
        totalTokens:total,perSuccess:total&&successes?total/successes:null}
    }
    for(const [build,entries] of groups)strata.push({provider,build,arm,...measure(entries)})
    const totals=measure(started)
    if(groups.size>1){
      totals.successRate=null
      totals.perSuccess=null
    }
    metrics[arm]={planned:slots.length,unstarted:slots.length-started.length,
      missingObservations:observations.filter(o=>o.arm===arm&&!o.valid).length,
      ...totals}
  }
  const builds=new Set(strata.map(s=>s.build))
  const build=builds.size===1?[...builds][0]:null
  const reasons=new Set(result.blockers)
  if(provider!=='deepseek-account')reasons.add('provider')
  if(!trial.environment?.reasoningEffort)reasons.add('effort')
  if(build!==baseline.build)reasons.add('build')
  if(report.matched!==plan.length)reasons.add('observation')
  if(Object.values(metrics).some(m=>m.unknownUsage||m.totalTokens===null))reasons.add('usage')
  const newFailures=result.pairs.filter(p=>p.newFailure).length
  if(newFailures)reasons.add('review-new-failures')
  const comparable=build===baseline.build&&provider==='deepseek-account'&&!!trial.environment?.reasoningEffort
  return {...report,...result,outcomes,metrics,strata,observedBuild:build,
    scope:'first-submission-pilot',unit:'tokens-per-full-pass',followUpRequests:null,
    newFailures,completeTriples:result.pairs.filter(p=>p.complete).length,
    sensitivity:comparable?{vsA:sensitivity(outcomes,'vsA'),vsB:sensitivity(outcomes,'vsB')}:null,
    reservedMicros:attempts.length*budget.perCallMicros,
    pilotBlockers:[...reasons],pilotDecision:reasons.size?'hold':'candidate',
    releaseDecision:'hold',releaseBlockers:[...reasons,'independent-confirmation-required']}
}
