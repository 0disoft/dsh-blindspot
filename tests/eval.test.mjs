import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mkdtempSync,writeFileSync,rmSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {settings,schedule,routing} from '../eval/plan.mjs'
import {grade} from '../eval/grade.mjs'
import {compare,evaluate} from '../eval/compare.mjs'

const reference={
  harbor:'(a,p)=>[...new Set([...(p?.complete?[]:a),...(p?.ids??[])])].sort()',
  museum:'a=>Object.entries(a.reduce((m,r)=>{m[r.room]=(m[r.room]||0)+r.count;return m},{})).filter(x=>x[1]>0).sort(([a,x],[b,y])=>y-x||a.localeCompare(b))',
  orchard:'(db,id,kg)=>db.transaction(t=>{if(t.has(id))return false;t.put(id,kg);t.credit(kg*2);return true})',
  cinema:'(f,t)=>f.map(id=>[id,t.filter(r=>r.film===id&&r.paid).length])',
  kiln:'(s,e)=>s.status==="running"&&s.owner===e.owner&&s.attempt===e.attempt?{...s,status:"done",value:e.value}:s',
  trail:'a=>[...new Set(a.map(x=>x.worker))].sort().map(w=>[w,Math.max(...a.filter(x=>x.worker===w).map(x=>x.retries))])'
}
const broken={
  harbor:'(a,p)=>[...new Set(p?.ids??[])].sort()',
  orchard:'(t,id,kg)=>{if(t.has(id))return false;t.put(id,kg);t.credit(kg*2);return true}',
  kiln:'(s,e)=>({...s,status:"done",value:e.value})'
}
const source=fn=>'export const solve='+fn
const plans=schedule()

test('dynamic observations accept approved extras but reject unknown, duplicate and fixed-arm changes',()=>{
  const c=plans.find(p=>p.arm==='C')
  for(const id of ['text','persist']){
    const row=evaluate(c,{...receipt(c),ids:[id]})
    assert.equal(row.status,'graded')
    assert.equal(row.selectionMismatch,true)
  }
  for(const p of plans.slice(0,3)){
    for(const ids of [['unknown'],['text','text'],...(p.arm==='C'?[]:[['persist']])])
      assert.equal(evaluate(p,{...receipt(p),ids}).status,'condition-mismatch')
  }
})

const receipt=p=>({session:'synthetic-'+p.id,model:settings.model,dsh:settings.dsh,
  promptHash:p.promptHash,seconds:1,ids:p.ids,status:'ok',inputTokens:100,outputTokens:30,
  instructionTokens:p.ids.length*10,source:source(reference[p.key])})

test('paired assignments are balanced, isolated and stable',()=>{
  assert.equal(plans.length,36)
  assert.equal(new Set(plans.map(p=>p.id)).size,36)
  for(let i=0;i<36;i+=3){
    const trio=plans.slice(i,i+3)
    assert.equal(new Set(trio.map(p=>p.promptHash)).size,1)
    assert.equal(new Set(trio.map(p=>p.arm)).size,3)
    assert(trio.every(p=>p.repeat===trio[0].repeat && p.key===trio[0].key))
  }
  for(const arm of 'ABC') for(let i=0;i<3;i++)
    assert.equal(plans.filter((p,n)=>p.arm===arm&&n%3===i).length,4)
  assert.deepEqual(routing(),JSON.parse(readFileSync(new URL('../eval/routing.json',import.meta.url))))
  for(const c of routing().cases) assert.deepEqual(c.selected,c.expected)
  assert.equal(routing().conditions.C.controlsWithGuidance,0)
  assert.equal(routing().conditions.B.controlsWithGuidance,6)
})

test('hidden cases reject three targeted mutations while preserving baseline functionality',()=>{
  for(const [key,fn] of Object.entries(broken)){
    const r=grade(key,source(fn))
    assert.equal(r.functional,true,key)
    assert.equal(r.regression,true,key)
  }
})

test('executable fixtures from all arms give paired metrics, including missing telemetry',()=>{
  const data=Object.fromEntries(plans.map(p=>{
    const row=receipt(p)
    if(p.arm==='A'&&p.target) row.source=source(broken[p.key])
    return [p.id,row]
  }))
  const r=compare(data)
  assert.equal(r.arms.B.fullPass,12)
  assert.equal(r.arms.C.fullPass,12)
  assert.equal(r.arms.A.targetFailures,6)
  assert.equal(r.arms.C.targetsGraded,6)
  assert.equal(r.pairs.length,12)
  assert.equal(r.decision,'candidate')
  assert(r.byRule.every(rule=>rule.contrasts.join(',')==='win,win'))
  assert.equal(r.arms.C.medianSeconds,1)
  assert(r.saving>0.25)
  assert(!JSON.stringify(r).includes('export const solve'))
  assert.equal(compare({}).saving,null)
  assert.deepEqual(compare({}).blockers,['incomplete'])
  for(const p of plans) {
    const row=data[p.id]
    delete row.instructionTokens
    if(p.arm==='C'&&p.key==='trail') row.ids=['stale']
  }
  const unmetered=compare(data)
  assert.equal(unmetered.saving,null)
  assert.equal(unmetered.arms.C.controlsWithGuidance,2)
  assert.deepEqual(unmetered.blockers,['no-static-advantage','review-routing'])
  for(const p of plans) if(p.arm==='C'&&p.key==='trail') data[p.id].ids=['persist']
  const extra=compare(data)
  assert.equal(extra.arms.C.graded,12)
  assert.equal(extra.arms.C.selectionMismatches,2)
  assert.equal(extra.decision,'hold')
  assert.deepEqual(extra.blockers,['no-static-advantage','review-routing'])
})

test('incomplete, mismatched and failed runs cannot count as successful',()=>{
  const p=plans[0],x=receipt(p)
  assert.throws(()=>compare({'01':x,'02':x}),/reused/)
  assert.throws(()=>evaluate(p,{...x,promptHash:'wrong'}),/identity/)
  for(const [update,status] of [
    [{seconds:181},'timeout'],[{status:'aborted'},'aborted'],[{ids:['atomic']},'condition-mismatch'],
    [{source:''},'missing'],[{source:'not javascript'},'load-error']
  ]) assert.equal(evaluate(p,{...x,...update}).status,status)
  const r=grade('kiln',source('()=>({})'))
  assert.equal(r.functional,false)
})

test('child does not inherit project file access or the parent environment',()=>{
  const r=grade('cinema',source('()=>process.permission.has("fs.read")||Object.keys(process.env).length?null:[]'))
  assert(!r.failed.includes('empty'))
})

test('CLI freezes prompts, keeps fixtures out of generation dirs and refuses overwrites',t=>{
  const temp=mkdtempSync(join(tmpdir(),'blindspot-eval-'))
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const dir=join(temp,'batch')
  const cli=(mode,...args)=>execFileSync(process.execPath,
    [fileURLToPath(new URL('../eval/cli.mjs',import.meta.url)),mode,dir,...args],
    {encoding:'utf8',stdio:'pipe'})
  cli('prepare')
  const manifestFile=join(dir,'manifest.json')
  const manifest=JSON.parse(readFileSync(manifestFile,'utf8'))
  assert.deepEqual(manifest.approvedIds,['missing','atomic','stale','text','persist','batch','parity'])
  writeFileSync(manifestFile,JSON.stringify({...manifest,approvedIds:['unknown']}))
  assert.throws(()=>cli('compare'),/manifest differs/)
  writeFileSync(manifestFile,JSON.stringify(manifest))
  assert.throws(()=>cli('prepare'))
  assert.equal(readdirSync(join(dir,'work')).length,36)
  for(const slot of plans){
    assert.deepEqual(readdirSync(join(dir,'work',slot.id)).sort(),
      slot.arm==='B'?['AGENTS.md','prompt.txt']:['prompt.txt'])
  }
  const file=join(temp,'response.json')
  writeFileSync(file,JSON.stringify(receipt(plans[0])))
  cli('record','01',file)
  assert.throws(()=>cli('record','01',file))
  assert.throws(()=>cli('record','02',file))
  const r=JSON.parse(cli('compare'))
  assert.equal(r.arms.A.fullPass,1)
  assert.equal(r.decision,'hold')
  writeFileSync(join(dir,'work','02','prompt.txt'),'changed')
  writeFileSync(file,JSON.stringify(receipt(plans[1])))
  assert.throws(()=>cli('record','02',file))
})

test('a partial receipt write does not block the batch or discard other slots',t=>{
  const temp=mkdtempSync(join(tmpdir(),'blindspot-full-'))
  t.after(()=>rmSync(temp,{recursive:true,force:true}))
  const dir=join(temp,'batch')
  const script=fileURLToPath(new URL('../eval/cli.mjs',import.meta.url))
  const cli=(mode,...args)=>execFileSync(process.execPath,[script,mode,dir,...args],{encoding:'utf8'})
  cli('prepare')
  const file=join(temp,'response.json')
  writeFileSync(file,JSON.stringify(receipt(plans[0])))
  cli('record','01',file)
  const folder=join(dir,'submissions')
  const first=readFileSync(join(folder,'01.json'),'utf8')
  writeFileSync(file,JSON.stringify(receipt(plans[1])))
  const preload=join(temp,'full.cjs')
  writeFileSync(preload,`
    const fs=require('node:fs')
    const write=fs.writeFileSync
    fs.writeFileSync=(target,text,options)=>{
      write(target,text.slice(0,12),options)
      throw Object.assign(Error('disk full'),{code:'ENOSPC'})
    }
    require('node:module').syncBuiltinESMExports()
  `)
  assert.throws(()=>execFileSync(process.execPath,
    ['--require',preload,script,'record',dir,'02',file],{stdio:'pipe'}),/ENOSPC/)
  assert.deepEqual(readdirSync(folder),['01.json'])
  assert.equal(readFileSync(join(folder,'01.json'),'utf8'),first)
  assert.equal(JSON.parse(cli('compare')).arms.A.fullPass,1)
  cli('record','02',file)
  assert.deepEqual(readdirSync(folder).sort(),['01.json','02.json'])
})

test('display accepts null but rejects non-finite balances only on the affected case',async()=>{
  const suite=await import('../eval/pilot/checks.mjs')
  for(const literal of ['NaN','Infinity','-Infinity','null']){
    const answer='export const solve=a=>a.findLast(x=>Number.isInteger(x?.balance))?.balance??'+literal
    const result=grade('display',answer,suite)
    assert.equal(result.status,'graded')
    assert.deepEqual(result.failed,literal==='null'?[]:['empty'])
    assert.equal(result.functional,literal==='null')
  }
})

test('grading catches input changes hidden by JSON serialization',async()=>{
  const pilot=await import('../eval/pilot/checks.mjs')
  const display=grade('display',`export function solve(a){
    if(a.at(-1)===null)a[a.length-1]=NaN
    return a.findLast(x=>Number.isInteger(x?.balance))?.balance??null
  }`,pilot)
  assert.equal(display.functional,false)
  assert.deepEqual(display.failed,['zero'])
  const harbor=grade('harbor',`export function solve(a,b){
    if(!b){a.extra=undefined;return a}
    return [...new Set([...(b.complete?[]:a),...b.ids])].sort()
  }`)
  assert.equal(harbor.functional,true)
  assert.equal(harbor.regression,true)
  assert.deepEqual(harbor.failed,['outage'])
})
