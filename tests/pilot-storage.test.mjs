import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {prepare,run} from '../eval/pilot/runner.mjs'
import {summarize} from '../eval/pilot/report.mjs'
import {plan} from '../eval/pilot/plan.mjs'

test('pilot discards partial JSON and never reissues a submitted request',async t=>{
  const root=fs.mkdtempSync(join(tmpdir(),'blindspot-pilot-'))
  const dir=join(root,'batch')
  const old=process.env.BLINDSPOT_BUDGET
  t.after(()=>{
    if(old===undefined)delete process.env.BLINDSPOT_BUDGET
    else process.env.BLINDSPOT_BUDGET=old
    fs.rmSync(root,{recursive:true,force:true})
  })
  process.env.BLINDSPOT_BUDGET=prepare(dir,{calls:1,maxMicros:100,perCallMicros:100})
  const observe=async slot=>({session:'test-'+slot.id,guidance:slot.guidance})
  let calls=0
  const request=async()=>{calls++;return {status:'ok',source:'export const solve=()=>0'}}
  async function partial(mode,at){
    const write=fs.writeFileSync
    t.mock.method(fs,'writeFileSync',(file,text,options)=>{
      if(--at)return write(file,text,options)
      write(file,'{',options)
      throw Object.assign(Error('disk full'),{code:'ENOSPC'})
    })
    syncBuiltinESMExports()
    try{await assert.rejects(run(dir,mode,observe,request),{code:'ENOSPC'})}
    finally{t.mock.restoreAll();syncBuiltinESMExports()}
  }
  const files=name=>fs.readdirSync(join(dir,name))
  await partial('observe',1)
  assert.deepEqual(files('observations'),[])
  await run(dir,'observe',observe)
  assert.equal(summarize(dir).observed,plan.length)
  await partial('live',1)
  assert.equal(calls,0)
  assert.deepEqual(files('attempts'),[])
  await partial('live',2)
  assert.equal(calls,1)
  assert.deepEqual(files('attempts'),[plan[0].id+'.json'])
  assert.deepEqual(files('submissions'),[])
  await run(dir,'live',observe,request)
  assert.equal(calls,1)
  assert.equal(summarize(dir,true).attempts,1)
})

test('interrupted slot files keep the rest of the report and never reopen a reservation',async t=>{
  const root=fs.mkdtempSync(join(tmpdir(),'pilot-interrupted-'))
  const dir=join(root,'batch')
  const old=process.env.BLINDSPOT_BUDGET
  t.after(()=>{
    if(old===undefined)delete process.env.BLINDSPOT_BUDGET
    else process.env.BLINDSPOT_BUDGET=old
    fs.rmSync(root,{recursive:true,force:true})
  })
  process.env.BLINDSPOT_BUDGET=prepare(dir,{calls:4,maxMicros:400,perCallMicros:100})
  const observe=async p=>({session:'test-'+p.id,guidance:p.guidance})
  const calls=[]
  const request=async p=>{
    calls.push(p.id)
    return {status:'ok',source:'export const solve=()=>0',inputTokens:10,outputTokens:5}
  }
  await run(dir,'observe',observe)
  await run(dir,'live',observe,request)
  const file=(folder,i)=>join(dir,folder,plan[i].id+'.json')
  fs.writeFileSync(file('submissions',0),'{"source":"private-fragment')
  fs.writeFileSync(file('attempts',1),'')
  await run(dir,'live',observe,request)
  assert.deepEqual(calls,plan.slice(0,4).map(p=>p.id))
  fs.writeFileSync(file('observations',2),'{')
  const report=summarize(dir,true)
  assert.deepEqual(report.invalidRecords,['submissions','attempts','observations'].map((folder,i)=>({folder,id:plan[i].id})))
  assert.equal(report.observed,plan.length-1)
  assert.equal(report.attempts,4)
  assert.equal(report.reservedMicros,400)
  assert.equal(report.releaseDecision,'hold')
  assert.deepEqual(report.rows.slice(0,4).map(r=>r.status),['absent','absent','absent','graded'])
  assert.equal(Object.values(report.metrics).reduce((n,m)=>n+m.knownTokens,0),15)
  assert.equal(Object.values(report.metrics).reduce((n,m)=>n+m.unknownUsage,0),3)
  assert.ok(!JSON.stringify(report).includes('private-fragment'))
  assert.equal(fs.readFileSync(file('submissions',0),'utf8'),'{"source":"private-fragment')
  assert.equal(summarize(dir).routing.unverified,1)
  assert.throws(()=>{fs.writeFileSync(join(dir,'manifest.json'),'{');summarize(dir)},SyntaxError)
})
