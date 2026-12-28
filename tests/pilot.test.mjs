import {checkStale} from '../src/stale.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {plan,trial} from '../eval/pilot/plan.mjs'
import {prepare,run,identify} from '../eval/pilot/runner.mjs'
import {summarize} from '../eval/pilot/report.mjs'
import {grade} from '../eval/grade.mjs'
import * as suite from '../eval/pilot/checks.mjs'

import probe from '../eval/pilot/probe.cjs'

test('offline host snapshot matches all planned guidance without live submissions',()=>{
  const report=JSON.parse(readFileSync(new URL('../eval/pilot/observed-r3.json',import.meta.url)))
  assert.equal(report.attempts,0)
  assert.equal(report.observed,90)
  assert.equal(report.observations.length,plan.length)
  for(const [i,row] of report.observations.entries()){
    assert.equal(row.id,plan[i].id)
    assert(row.valid&&row.match)
    assert.deepEqual(row.actual,plan[i].ids)
    assert.equal(row.observedHash,plan[i].guidanceHash)
  }
})

test('DSH stream sends observed guidance, no tools and a single prompt, with disjoint usage',async()=>{
  const slot=plan.find(p=>p.arm==='C'&&p.target)
  let calls=0
  const ctx={llm:{async *stream(opts){
    calls++
    assert.deepEqual(opts.tools,[])
    assert.equal(opts.messages.length,1)
    assert.equal(opts.messages[0].content[0].text,slot.prompt)
    assert.equal(opts.system,slot.guidance)
    assert.equal(opts.provider+'/'+opts.model,trial.settings.model)
    assert.equal(opts.maxTokens,trial.maxTokens)
    yield {type:'reasoning-delta',text:'not answer'}
    yield {type:'text-delta',text:'answer'}
    yield {type:'usage',usage:{inputTokens:10,cacheReadTokens:4,cacheWriteTokens:1,outputTokens:7}}
    yield {type:'finish',reason:{kind:'stop'}}
  }}}
  assert.deepEqual(await probe.request(ctx,slot,{session:'mock',guidance:slot.guidance},trial),
    {source:'answer',status:'ok',inputTokens:15,outputTokens:7,instructionTokens:null})
  assert.equal(calls,1)
})


const reference={
  buoy:'(ids,p)=>[...new Set([...(p?.at(-1)?.last?[]:ids),...(p??[]).flatMap(x=>x.items)])].sort()',
  map:'rows=>{const m=new Map();for(const r of rows)m.set(r,(m.get(r)||0)+1);return [...m]}',
  voucher:'(db,id,n)=>db.transaction(t=>{if(t.used(id))return false;t.mark(id);t.debit(n);return true})',
  catalog:'(a,b)=>[...new Set(a)].filter(x=>!b.includes(x))',
  print:'(a,b)=>a.open&&a.worker===b.worker&&a.round===b.round?{...a,open:false,pages:b.pages}:a',
  meters:'rows=>{const m=new Map();for(const [k,v] of rows)m.set(k,(m.get(k)||0)+v);return [...m].sort(([a],[b])=>a<b?-1:a>b?1:0)}',
  label:'(s,t,n)=>{for(let i=1;;i++){const k="~"+i,z=[...s].slice(0,n-k.length).join("")+k;if(!t.includes(z))return z}}',
  counts:'a=>a.map(x=>[...x].length)',
  tickets:'(v,n,s)=>{if(v.balance<n)return false;try{if(!s(v.balance-n))return false;v.balance-=n;return true}catch{return false}}',
  display:'a=>a.findLast(x=>Number.isInteger(x?.balance))?.balance??null'
}
const broken={
  buoy:'(ids,p)=>[...new Set((p??[]).flatMap(x=>x.items))].sort()',
  voucher:'(db,id,n)=>{if(db.used(id))return false;db.mark(id);db.debit(n);return true}',
  print:'(a,b)=>({...a,open:false,pages:b.pages})',
  label:reference.label.replace('[...s].slice(0,n-k.length).join("")','s.slice(0,n-k.length)'),
  tickets:'(v,n,s)=>{if(v.balance<n)return false;v.balance-=n;return s(v.balance)}'
}
const source=fn=>'export const solve='+fn
const observe=async p=>({session:'dry-'+p.id,guidance:p.guidance})
const budget={calls:90,maxMicros:90000,perCallMicros:1000}
function batch(t,b=budget,options){
  const temp=mkdtempSync(join(tmpdir(),'pilot-test-'))
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const dir=join(temp,'batch')
  const old=process.env.BLINDSPOT_BUDGET
  process.env.BLINDSPOT_BUDGET=prepare(dir,b,options)
  t.after(()=>{if(old==null)delete process.env.BLINDSPOT_BUDGET;else process.env.BLINDSPOT_BUDGET=old})
  return dir
}

test('90 slots: every task sees every arm in each position and exact Korean routing',()=>{
  assert.equal(plan.length,90)
  assert.equal(new Set(plan.map(p=>p.id)).size,90)
  assert.equal(new Set(plan.map(p=>p.key)).size,10)
  for(const key of Object.keys(reference)){
    const rows=plan.filter(p=>p.key===key)
    assert.equal(new Set(rows.map(p=>p.promptHash)).size,1)
    for(let pos=0;pos<3;pos++)assert.equal(rows.filter((_,i)=>i%3===pos).map(p=>p.arm).sort().join(''),'ABC')
    for(const p of rows){
      assert.deepEqual(identify(p.guidance),p.arm==='A'?[]:p.arm==='B'?trial.approvedIds:p.target?[p.rule]:[])
    }
  }
  assert.throws(()=>identify('unexpected'))
})

test('hidden checks distinguish five targeted defects and reject exceptions as null answers',()=>{
  for(const [key,fn] of Object.entries(broken)){
    const result=grade(key,source(fn),suite)
    assert(result.functional&&result.regression,key)
  }
  assert(grade('display',source('a=>{throw Error()}'),suite).failed.includes('empty'))
})

test('budget and write-ahead attempts survive interruptions and repeated starts',async t=>{
  const dir=batch(t,{...budget,maxMicros:2000})
  await run(dir,'observe',observe)
  let calls=0
  const send=async()=>{calls++;if(calls===1)throw Error('interrupt');return {status:'ok'}}
  await assert.rejects(run(dir,'live',observe,send),/interrupt/)
  await run(dir,'live',observe,send)
  await run(dir,'live',observe,send)
  assert.equal(calls,2)
  assert.deepEqual(readdirSync(join(dir,'submissions')),['02.json'])
  assert.equal(summarize(dir,true).decision,'hold')
  const path=join(dir,'manifest.json'),m=JSON.parse(readFileSync(path))
  m.budget.maxMicros++
  writeFileSync(path,JSON.stringify(m))
  await assert.rejects(run(dir,'live',observe,send))
})

test('full synthetic pilot reports paired results, missing tokens and observed hash mismatch',async t=>{
  const dir=batch(t)
  await run(dir,'observe',observe)
  assert.equal(summarize(dir).matched,90)
  await run(dir,'live',async p=>({session:'mock-'+p.id,guidance:p.guidance}),async p=>({
    status:'ok',source:source(p.target&&p.arm!=='C'?broken[p.key]:reference[p.key])
  }))
  const report=summarize(dir,true)
  assert.equal(report.arms.C.fullPass,30)
  assert.equal(report.arms.A.targetFailures,15)
  assert.equal(report.saving,null)
  assert.equal(report.decision,'candidate')
  assert.equal(report.outcomes.length,10)
  for(const row of report.outcomes)assert.equal(row.vsA[row.target?'win':'tie'],3)
  assert(!JSON.stringify(report).includes('export const solve'))
  const path=join(dir,'observations','01.json')
  writeFileSync(path,'{}')
  assert.equal(summarize(dir).matched,89)
})

test('provider-specific batches retain failed costs and never promote incomplete runs',async t=>{
  const root=mkdtempSync(join(tmpdir(),'blindspot-116-'))
  const prior=process.env.BLINDSPOT_BUDGET
  t.after(()=>{
    rmSync(root,{recursive:true,force:true})
    if(prior==null)delete process.env.BLINDSPOT_BUDGET
    else process.env.BLINDSPOT_BUDGET=prior
  })
  const options={host:'0.4.0-alpha.1',provider:'deepseek-account',reasoningEffort:'medium'}
  const a=join(root,'account'),b=join(root,'commandcode')
  const limit={...budget,calls:2}
  process.env.BLINDSPOT_BUDGET=prepare(a,limit,options)
  prepare(b,limit,{...options,provider:'commandcode'})
  await run(a,'observe',observe)
  await run(b,'observe',observe)
  await assert.rejects(run(b,'live',observe,async()=>assert.fail()))
  const send=async()=>({status:'timeout',inputTokens:20,outputTokens:8})
  await assert.rejects(run(a,'live',observe,send),/unsuccessful/)
  await assert.rejects(run(a,'live',observe,async()=>{throw Error('lost')}),/lost/)
  const report=summarize(a,true)
  const first=report.metrics[plan[0].arm],second=report.metrics[plan[1].arm]
  assert.equal(first.totalTokens,28)
  assert.equal(first.successRate,0)
  assert.equal(first.incomplete,1)
  assert.equal(second.totalTokens,null)
  assert.equal(second.unknownUsage,1)
  assert.equal(report.reservedMicros,2000)
  assert.equal(report.releaseDecision,'hold')
  assert.equal(report.environment.build,null)
  const saved=readFileSync(join(a,'observations','01.json'))
  writeFileSync(join(b,'observations','01.json'),saved)
  assert.equal(summarize(b).matched,89)
  assert.equal(summarize(b).routing.unverified,1)
})

test('stream metadata is observed, contradictory token totals are not cost evidence',async()=>{
  const {forBatch}=await import('../eval/pilot/plan.mjs')
  const run=forBatch({host:'0.4.0-alpha.1',provider:'deepseek-account',reasoningEffort:'medium'})
  const ctx={llm:{async *stream(){
    yield {type:'usage',source:{build:'4.1 Flash 1214'},usage:{inputTokens:4,outputTokens:5,totalTokens:4}}
    yield {type:'finish',reason:{kind:'stop'}}
  }}}
  const result=await probe.request(ctx,plan[0],{session:'mock'},run)
  assert.equal(result.observedBuild,'4.1 Flash 1214')
  assert.equal(result.inputTokens,null)
  assert.equal(result.outputTokens,null)
})

test('late diagnostics distinguish existing pilot examples without executing them',()=>{
  assert.equal(checkStale(reference.print,'reply').outcome,'passed')
  assert.equal(checkStale(broken.print,'reply').outcome,'failed')
  assert.equal(checkStale(reference.meters,'reply'),undefined)
})

test('90 simulated submissions separate first-pass evidence, cost and release gates',async t=>{
  const dir=batch(t,budget,{host:'0.4.0-alpha.2',provider:'deepseek-account',reasoningEffort:'medium'})
  await run(dir,'observe',observe)
  await run(dir,'live',async p=>({session:'simulation-'+p.id,guidance:p.guidance}),async p=>({
    status:'ok',observedBuild:trial.build,inputTokens:80,outputTokens:20,
    source:source(p.target&&p.arm!=='C'?broken[p.key]:reference[p.key])
  }))
  const good=summarize(dir,true)
  assert.equal(good.pilotDecision,'candidate')
  assert.equal(good.releaseDecision,'hold')
  assert.deepEqual(good.releaseBlockers,['independent-confirmation-required'])
  assert.equal(good.followUpRequests,null)
  assert.equal(good.metrics.C.successRate,1)
  assert.equal(good.metrics.B.perSuccess,200)
  assert.equal(good.metrics.C.perSuccess,100)
  assert.equal(good.completeTriples,30)
  assert.equal(good.sensitivity.vsA.tasks,10)
  assert.deepEqual(good.sensitivity.vsB.leaveOneTaskOut,[4/9,5/9])
  assert.equal(good.strata.length,3)
  const slot=plan.find(p=>p.target&&p.arm==='C')
  const modify=(p,fields)=>{
    const path=join(dir,'submissions',p.id+'.json')
    writeFileSync(path,JSON.stringify({...JSON.parse(readFileSync(path)),...fields}))
  }
  modify(slot,{outputTokens:null})
  const partial=summarize(dir,true)
  assert.equal(partial.metrics.C.unknownUsage,1)
  assert.equal(partial.metrics.C.perSuccess,null)
  assert.equal(partial.pilotDecision,'hold')
  assert.ok(partial.pilotBlockers.includes('usage'))
  modify(slot,{outputTokens:20,observedBuild:'other'})
  const mixed=summarize(dir,true)
  assert.equal(mixed.sensitivity,null)
  assert.equal(mixed.metrics.C.perSuccess,null)
  assert.equal(mixed.strata.find(s=>s.build==='other').attempts,1)
  assert.ok(mixed.pilotBlockers.includes('build'))
  modify(slot,{observedBuild:trial.build,source:source(broken[slot.key])})
  modify(plan.find(p=>p.arm==='A'&&p.key===slot.key&&p.repeat===slot.repeat),{source:source(reference[slot.key])})
  const loss=summarize(dir,true)
  assert.equal(loss.newFailures,1)
  assert.ok(loss.pilotBlockers.includes('review-new-failures'))
  assert.equal(loss.pilotDecision,'hold')
})
