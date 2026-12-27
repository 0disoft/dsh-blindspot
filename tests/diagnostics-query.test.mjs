import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {openDiagnostics,countReads} from './diagnostics-fixture.mjs'
import {mount} from '../src/host/dsh.mjs'

async function setup(t){
  const root=mkdtempSync(join(tmpdir(),'diagnostic-read-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const f=await openDiagnostics(mount,root)
  t.after(f.close)
  return f
}

for(const method of ['panel','results','status'])test(method+' reads each approved member once per query and rechecks the next one',async t=>{
  const f=await setup(t)
  const query=method==='status'?()=>f.run('status'):f[method]
  for(let i=0;i<2;i++){
    const {reads,value}=await countReads(query)
    assert.equal(reads,3)
    if(method==='status')assert.match(value.text,/persist · passed/)
    else{
      assert.equal(value.persist.outcome,'passed')
      assert.equal((value.report??value.polyfillReport).inputs,2)
    }
  }
  writeFileSync(f.paths[2],'external')
  assert.equal((await countReads(query)).reads,3)
  const stale=await f.panel()
  assert.equal(stale.persist,null)
  assert.equal(stale.report.inputs,1)
  assert.equal(stale.report.details[0].source,'reply')
  assert.equal(f.results().records.at(-1).reason,'external-change')
  writeFileSync(f.paths[2],f.sources[2])
  assert.equal((await f.panel()).persist,null)
})

test('approval revocation and host replacement discard diagnostics',async t=>{
  const f=await setup(t)
  const empty={sessionId:'A',report:null,persist:null}
  assert.equal((await f.panel()).persist.outcome,'passed')
  f.live.set('A',{id:'A'})
  assert.deepEqual(await f.panel(),empty)
  f.live.set('A',f.agent.session)
  assert.equal(f.run('off').kind,'success')
  assert.deepEqual(await f.panel(),empty)
})

test('optional late result agrees across panel and command, expires on disable and ignores old turns',async t=>{
  const root=mkdtempSync(join(tmpdir(),'late-panel-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const settings={autoHints:true,language:'en',rules:['text','stale','persist'],staleChecks:true}
  const events=new Map()
  const f=await openDiagnostics(ctx=>mount({...ctx,on(name,fn){
    events.set(name,fn)
    return ctx.on(name,fn)
  }},()=>settings),root)
  t.after(f.close)
  const claim=turn=>events.get('agent/inbox/claimed')({agent:f.agent,turn,message:{
    source:{kind:'user'},content:[{type:'text',text:'Reclaim the worker job and ignore a late response.'}]}})
  const reply=turn=>events.get('session/event')(f.agent.session,{type:'assistant/message',data:{turn,
    message:{content:[{type:'text',text:'const secretName=(j,r)=>({...j,open:false,pages:r.pages})'}]}}})
  const empty={sessionId:'A',report:null,persist:null}
  claim(2)
  claim(3)
  reply(2)
  assert.deepEqual(await f.panel(),empty)
  reply(3)
  const report=await f.panel()
  assert.equal(report.stale.outcome,'failed')
  assert.deepEqual(report.stale,f.results().stale)
  assert.doesNotMatch(JSON.stringify(report),/secretName/)
  assert.match(f.run('status').text,/stale · reply · failed · open/)
  settings.staleChecks=false
  assert.deepEqual(await f.panel(),empty)
  settings.staleChecks=true
  assert.deepEqual(await f.panel(),empty)
})

test('cost comparison in panel belongs to the approved session only',async t=>{
  const f=await setup(t)
  assert.equal((await f.panel()).comparison,undefined)
  assert.equal(f.run('cost fixed').kind,'success')
  assert.deepEqual((await f.panel()).comparison,f.results().comparison)
  assert.equal((await f.panel()).comparison.reason,'waiting')
  f.live.set('A',{id:'A'})
  assert.equal((await f.panel()).comparison,undefined)
  f.live.set('A',f.agent.session)
  f.run('off')
  assert.equal((await f.panel()).comparison,undefined)
})
