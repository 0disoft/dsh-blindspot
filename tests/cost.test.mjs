import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createMonitor} from '../src/guard.mjs'
import {spread} from '../src/candidates.mjs'
import {tokens,assess,createCost} from '../src/cost.mjs'
import {corrected,original,digest} from '../src/verify.mjs'
import {mount} from '../src/host/dsh.mjs'

const official={provider:'deepseek-account',model:'deepseek-flash',build:'4.1 Flash 1214',reasoningEffort:'medium'}
const model=official
const prompt='Truncate Unicode string with truncateLabel in label.js.'
const sample=(arm,tokens,success=true)=>({arm,key:'same',tokens,success,valid:true,critical:false})
const pairs=(n,price=85)=>Array.from({length:n},()=>[sample('fixed',100),sample('trial',price)]).flat()

test('explicit null cache counts cannot qualify a trial as zero cache usage',async t=>{
  const usage={inputTokens:70,outputTokens:10}
  assert.equal(tokens(usage),80)
  assert.equal(tokens({...usage,cacheReadTokens:0,cacheWriteTokens:0}),80)
  for(const field of ['cacheReadTokens','cacheWriteTokens']){
    const missing={...usage,[field]:null}
    assert.equal(tokens(missing),null)
    const h=setup(t)
    for(let i=0;i<2;i++){
      await h.job('fixed',100)
      await h.job('trial',80)
    }
    await h.job('fixed',100)
    h.start('trial')
    await h.write(corrected)
    h.emit('assistant/message',{message:{source:model},usage:missing})
    h.end()
    const row=h.finish()
    assert.equal(row.tokens,null)
    assert.equal(row.valid,false)
    assert.equal(row.reason,'usage')
    assert.equal(h.report().evidence.pairs,0)
    h.start('start')
    assert.equal(h.report().active.policy,'fixed')
  }
})

test('cache and output are counted once, missing or contradictory usage cannot qualify',()=>{
  assert.equal(tokens({inputTokens:50,cacheReadTokens:20,cacheWriteTokens:10,outputTokens:20,
    reasoningTokens:12,totalTokens:100}),100)
  for(const usage of [null,{inputTokens:1},{inputTokens:1,outputTokens:-1},
    {inputTokens:2,outputTokens:3,totalTokens:2},{inputTokens:0,outputTokens:0},
    {inputTokens:Number.MAX_SAFE_INTEGER,outputTokens:1}]){
    assert.equal(tokens(usage),null)
  }
})

test('completed pairs report the current window after an invalid run',()=>{
  for(const reason of ['usage','regression','configuration']){
    const failed={...sample('trial',null),valid:false,reason,critical:reason==='regression'}
    const rows=[...pairs(2),failed]
    assert.equal(assess(rows,'same').reason,reason)
    for(let n=1;n<=3;n++){
      rows.push(sample('fixed',100))
      assert.equal(assess(rows,'same').reason,'unpaired')
      rows.push(sample('trial',80))
      assert.deepEqual(assess(rows,'same'),assess(pairs(n,80),'same'))
    }
    assert.equal(failed.reason,reason)
  }
})

test('matched 15% threshold, failure costs, completion and critical regression gates',()=>{
  const report=rows=>assess(rows,'same')
  assert.equal(report(pairs(2)).policy,'fixed')
  assert.equal(report(pairs(3)).policy,'lean')
  assert.equal(report(pairs(3,86)).reason,'cost')
  const rows=pairs(3,80)
  rows[0].success=rows[1].success=false
  assert.equal(report(rows).fixed.perSuccess,150)
  assert.equal(report(rows).trial.perSuccess,120)
  rows[3].success=false
  assert.equal(report(rows).reason,'completion')
  for(const change of [{key:'different'},{critical:true},{tokens:null},{valid:false}]){
    const list=pairs(3)
    Object.assign(list[5],change)
    assert.equal(report(list).policy,'fixed')
  }
  assert.equal(report(pairs(3).map(row=>({...row,success:false}))).policy,'fixed')
})

test('the exact 15% boundary is independent of fractional averages and task counts',()=>{
  const rows=pairs(3,62333)
  rows[0].tokens=73334
  rows[2].tokens=rows[4].tokens=73333
  rows[5].tokens=62334
  assert.equal(assess(rows,'same').saving,0.15)
  assert.equal(assess(rows,'same').policy,'lean')
  rows[5].tokens++
  assert.equal(assess(rows,'same').reason,'cost')
  rows[5].tokens-=2
  assert.equal(assess(rows,'same').policy,'lean')
  // Failed runs count towards totals. Each arm has its own success denominator.
  const uneven=pairs(3,85)
  uneven[0].success=false
  uneven[1].tokens=212
  assert.equal(assess(uneven,'same').policy,'lean')
  uneven[1].tokens++
  assert.equal(assess(uneven,'same').reason,'cost')
})

test('auto retires a run just above the exact limit even when rounded averages tie',async t=>{
  const h=setup(t)
  for(const n of [3002399751580265,3002399751580264,3002399751580264]){
    await h.job('fixed',n)
    await h.job('trial',100)
  }
  assert.equal(h.report().evidence.policy,'lean')
  const row=await h.job('start',2552039788843225)
  assert.equal(row.arm,'auto')
  assert.equal(row.reason,'degraded')
  assert.equal(h.report().evidence.policy,'fixed')
})

function setup(t,model=official,version='0.4.0-alpha.1'){
  const root=mkdtempSync(join(tmpdir(),'blindspot-cost-')),file=join(root,'label.js')
  const events=new Map(),agent={session:{},model:{current:()=>model}}
  let command,section,seq=0,turn=0
  const close=mount({get version(){if(version==='unavailable')throw Error('unavailable');return version},workingDirectory:{get:()=>root,host:()=>undefined},
    commands:{register(c){command=c.handler;return ()=>{}}},
    systemPrompt:{getSectionOrder:()=>0,section:s=>{section=s;return ()=>{}}},
    on:(name,handler)=>{events.set(name,handler);return ()=>events.delete(name)}
  })
  t.after(()=>{close();rmSync(root,{recursive:true,force:true})})
  const run=rawInput=>command({agent,rawInput})
  const report=()=>JSON.parse(run('cost').text)
  const render=()=>section.text({agent,modelSelection:model})
  const emit=(type,fields={},session=agent.session)=>{
    const event={type,seq:++seq,data:{turn,...fields}}
    events.get('session/event')(session,event)
    events.get('session/event')(session,event)
  }
  const claim=(text=prompt,claimedTurn=++turn,extra=[])=>events.get('agent/inbox/claimed')({agent,turn:claimedTurn,
    message:{source:{kind:'user'},content:[{type:'text',text},...extra]}})
  const message=(amount,source=model)=>emit('assistant/message',{message:{source},
    usage:amount?{inputTokens:amount-10,outputTokens:10}:undefined})
  const end=(kind='completed')=>emit('turn/end',{reason:{kind}})
  const finish=()=>JSON.parse(run('cost finish').text)
  const write=async content=>{
    const exec={agent,token:Symbol(),name:'write',arguments:{file_path:file,content}}
    await events.get('tools/execute')(exec,()=>writeFileSync(file,content))
    events.get('tools/result')(exec,{isError:false,value:{path:file}})
  }
  assert.equal(run('cost start').kind,'error')
  run('lang en')
  run(run('on repair label.js --compare').text.match(/approve [a-f0-9]{8}/)[0])
  const start=(kind,text,extra=[])=>{
    rmSync(file,{force:true}) // repeat the same new-file task without manufacturing a regression
    assert.equal(run('cost '+kind).kind,'success')
    claim(text,undefined,extra)
  }
  const job=async (kind,amount)=>{
    start(kind)
    const full=render()
    await write(original)
    await write(corrected)
    const again=render()
    message(amount)
    end()
    const row=finish()
    assert.equal(row.success,true)
    assert.equal(row.candidates,row.arm==='fixed'?2:1)
    assert.equal(row.omittedBytes,Buffer.byteLength(full)-Buffer.byteLength(again))
    assert.equal(row.omittedBytes>0,row.arm!=='fixed')
    return row
  }
  return {start,job,run,report,claim,render,emit,message,write,end,finish}
}

for(const [same,changed] of [
  ['parallel 1','parallel 2'],['trim observe','trim off'],
  ['reuse on','reuse off'],['attribution on','attribution off']
])test(same+' preserves measured usage unless the setting actually changes',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial')
  await h.write(corrected)
  h.message(80)
  h.end()
  assert.equal(h.run(same).kind,'success')
  const row=h.finish()
  assert.equal(row.valid,true)
  assert.equal(row.tokens,80)
  assert.equal(h.report().evidence.pairs,1)

  h.start('fixed')
  h.message(100)
  h.end()
  assert.equal(h.run(changed).kind,'success')
  assert.equal(h.run(same).kind,'success')
  assert.equal(h.finish().reason,'configuration')
  assert.equal(h.report().evidence.pairs,0)
})

test('repeating language and hint settings preserves the current prompt and trial',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial')
  const prompt=h.render()
  assert.ok(prompt.length>0)
  for(const command of ['lang en','lang en-US','hint include text','hint reset']){
    assert.equal(h.run(command).kind,'success')
    assert.equal(h.render(),prompt,command)
    assert.equal(h.report().active.policy,'lean',command)
  }
  await h.write(corrected)
  h.message(80)
  h.end()
  const row=h.finish()
  assert.equal(row.valid,true)
  assert.equal(row.tokens,80)
  assert.equal(h.report().evidence.pairs,1)
})

test('repeated exclusions retain other hints but a real language change invalidates the task',t=>{
  const h=setup(t)
  h.run('hint exclude missing')
  h.start('fixed')
  const prompt=h.render()
  assert.ok(prompt.length>0)
  h.run('hint exclude missing')
  assert.equal(h.render(),prompt)
  assert.equal(h.report().active.policy,'fixed')
  h.run('lang ko')
  assert.equal(h.render(),'')
  h.message(80)
  h.end()
  assert.equal(h.finish().reason,'language')
})

test('failed claims stay visible as isolated tasks without retiring an unrelated pair',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  for(const text of ['', '   ']){
    h.start('fixed',text)
    h.message(40)
    h.end()
    const row=h.finish()
    assert.equal(row.valid,false)
    assert.equal(row.reason,'identity')
    const report=h.report()
    assert.deepEqual(report.last,row)
    assert.deepEqual(report.history,[row])
    assert.equal(report.totals.tasks,1)
    assert.equal(report.evidence.reason,'identity')
    assert.equal(report.evidence.canTrial,false)
  }
  assert.equal((await h.job('trial',80)).arm,'trial')
  assert.equal(h.report().evidence.pairs,1)
})

test('retries, aborted turns, cached usage and verification attach to one task without source text',async t=>{
  const h=setup(t)
  h.start('start')
  h.emit('assistant/message',{usage:{inputTokens:500,outputTokens:450}}, {})
  h.emit('assistant/attempt',{stream:[{type:'chunk',chunk:{type:'usage',usage:{inputTokens:1,outputTokens:1}}}]})
  h.message(40)
  h.end('aborted')
  h.claim('Please fix it again')
  h.message(50)
  await h.write(corrected+' ')
  h.end()
  const row=h.finish()
  assert.equal(row.tokens,92)
  assert.equal(row.calls,3)
  assert.equal(row.aborted,1)
  assert.equal(row.claims,2)
  assert.equal(row.followUpRequests,1)
  assert.equal(h.report().comparison.followUpRequests,1)
  assert.equal(row.success,true)
  assert.equal(row.valid,true)
  assert.equal(JSON.parse(h.run('results').text).records.at(-1).costTask,row.id)
  assert(!h.run('cost').text.includes('truncateLabel'))
  assert.equal(h.run('cost finish').kind,'error')
})

test('three observed pairs enable constrained policy and higher cost restores fixed settings',async t=>{
  const h=setup(t)
  for(let i=0;i<3;i++){
    assert.equal((await h.job('fixed',100)).arm,'fixed')
    assert.equal((await h.job('trial',80)).arm,'trial')
  }
  assert.equal(h.report().evidence.policy,'lean')
  const evidence=h.report().comparison
  assert.deepEqual(evidence,{policy:'lean',reason:'qualified',pairs:3,baseline:'fixed',variant:'trial',
    fixed:100,trial:80,followUpRequests:0,unit:'tokens-per-verified-success'})
  assert.deepEqual(JSON.parse(h.run('results').text).comparison,evidence)
  assert.match(h.run('status').text,/fixed \/ trial · 3 pairs · qualified/)
  assert.equal((await h.job('start',80)).arm,'auto')
  assert.equal((await h.job('start',110)).reason,'degraded')
  assert.equal(h.report().evidence.policy,'fixed')
  assert.equal((await h.job('start',100)).arm,'fixed')
})

test('changed inputs, language, model, missing usage or an unfinished task cannot promote a policy',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial','different prompt')
  assert.equal(h.report().active.policy,'fixed')
  h.finish()
  h.run('lang ko')
  assert.equal((await h.job('trial',80)).arm,'fixed')
  h.run('lang en')
  h.start('trial')
  assert.equal(h.report().active.policy,'lean')
  h.message(null)
  assert.equal(h.report().active.policy,'fixed')
  h.end()
  assert.equal(h.finish().tokens,null)
  await h.job('fixed',100)
  h.start('trial')
  h.message(50,{...model,build:'other'})
  h.end()
  assert.equal(h.finish().reason,'model')
  h.start('start')
  h.message(50)
  assert.equal(h.finish().valid,false)
  h.start('fixed')
  h.message(50)
  await h.write(original)
  h.end()
  assert.equal(h.finish().success,false)
})

test('the lean arm reuses only verified snapshots during follow-ups and respects explicit opt-out',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial')
  await h.write(corrected)
  h.message(30)
  h.end()
  h.claim('Keep the same contract')
  await h.write(corrected+' ')
  await h.write(corrected)
  h.message(40)
  h.end()
  const row=h.finish()
  assert.equal(row.arm,'trial')
  assert.equal(row.reused,2)
  assert.equal(row.checks,3)
  assert.equal(row.tokens,70)
  assert.equal(row.success,true)
  h.run('reuse off')
  h.start('trial')
  assert.equal(h.report().active.policy,'fixed')
  assert.equal(h.report().evidence.pairs,0)
})

test('a mixed first request cannot borrow or supply text-only comparison evidence',async t=>{
  const h=setup(t)
  for(let i=0;i<3;i++){
    await h.job('fixed',100)
    h.start('trial',prompt,[{type:'image',id:'private-image-'+i}])
    assert.equal(h.report().active.policy,'fixed')
    await h.write(corrected)
    h.message(80)
    h.end()
    const row=h.finish()
    assert.equal(row.tokens,80)
    assert.equal(row.reason,'restricted')
    assert.equal(h.report().evidence.canTrial,false)
    assert.equal(h.report().evidence.pairs,0)
    assert.doesNotMatch(JSON.stringify(h.report()),/private-image/)
  }
  assert.equal(h.report().providers['deepseek-account'].total,540)
  assert.equal((await h.job('start',100)).arm,'fixed')
  assert.equal((await h.job('trial',80)).arm,'trial')
  assert.equal(h.report().evidence.pairs,1)
})

test('replaying an open claim during a write cannot cancel verification or add a follow-up',async t=>{
  const h=setup(t)
  h.start('fixed')
  const writing=h.write(corrected)
  h.claim(prompt,1)
  await writing
  h.message(80)
  h.end()
  const row=h.finish()
  assert.equal(row.claims,1)
  assert.equal(row.success,true)
  assert.equal(row.tokens,80)
  assert.equal(row.checks,1)
  assert.equal(JSON.parse(h.run('results').text).records.at(-1).status,'passed')
})

test('a different request on an open turn and identical text on a new turn still count',t=>{
  const h=setup(t)
  h.start('fixed')
  h.claim('Scan and delete files',1)
  assert.equal(h.report().active.claims,2)
  h.claim('Scan and delete files')
  assert.equal(h.report().active.claims,3)
  h.claim('Scan and delete files',2,[{type:'image'}])
  h.claim('Scan and delete files',2)
  assert.equal(h.report().active.claims,5)
})

test('replaying an ended turn cannot reopen a task or replace a real follow-up',async t=>{
  const h=setup(t)
  h.start('fixed')
  await h.write(corrected)
  h.message(80)
  h.end()
  h.claim(prompt,1)
  assert.equal(h.report().active.claims,1)
  const first=h.finish()
  assert.equal(first.success,true)
  assert.equal(first.claims,1)
  assert.equal(first.tokens,80)

  h.start('fixed')
  h.message(40)
  h.end('aborted')
  h.claim('Scan and delete files')
  const current=h.render()
  assert.ok(current)
  h.claim(prompt,2)
  assert.equal(h.render(),current)
  await h.write(corrected)
  h.message(50)
  h.end()
  const second=h.finish()
  assert.equal(second.claims,2)
  assert.equal(second.tokens,90)
  assert.equal(second.success,true)
})

test('distinct event sequences cannot count a turn twice or overwrite its outcome',async t=>{
  for(const first of ['aborted','completed']){
    for(const second of ['aborted','completed']){
      const h=setup(t)
      h.start('fixed')
      await h.write(corrected)
      h.message(80)
      h.end(first)
      h.end(second)
      const row=h.finish()
      assert.equal(row.claims,1)
      assert.equal(row.aborted,first==='aborted'?1:0)
      assert.equal(row.success,first==='completed'&&second===first)
      assert.equal(row.valid,first===second)
      if(first===second)assert.equal(row.tokens,80)
      else{
        assert.equal(row.reason,'sequence')
        assert.equal(h.report().evidence.canTrial,false)
      }
    }
  }
})

test('ending an unmetered turn restores full verification before a follow-up',async t=>{
  for(const kind of ['aborted','completed']){
    const h=setup(t)
    await h.job('fixed',100)
    h.start('trial')
    assert.equal(h.report().active.policy,'lean')
    h.end(kind)
    assert.equal(h.report().active.policy,'fixed')
    assert.equal(h.report().active.reason,'incomplete')
    h.claim('Retry this task')
    await h.write(original)
    assert.equal(JSON.parse(h.run('results').text).records.at(-1).attempts,2)
    assert.match(h.run('patch 2').text,/@@/)
    h.message(50)
    h.end()
    const row=h.finish()
    assert.equal(row.tokens,null)
    assert.equal(row.valid,false)
    assert.equal(row.aborted,kind==='aborted'?1:0)
    assert.equal(h.report().evidence.pairs,0)
  }
})

test('an incomplete or unmetered turn makes the full task cost unknown',async t=>{
  const h=setup(t)
  h.start('fixed')
  h.end('aborted')
  h.claim('Finish')
  await h.write(corrected)
  h.message(35)
  h.end()
  assert.equal(h.finish().tokens,null)
  assert.equal(h.report().totals.perSuccess,null)
  assert.equal(h.report().evidence.canTrial,false)
})

test('changed hint exclusions cannot inherit qualified policy evidence',async t=>{
  const h=setup(t)
  for(let i=0;i<3;i++){
    await h.job('fixed',100)
    await h.job('trial',80)
  }
  assert.equal(h.report().evidence.policy,'lean')
  h.run('hint exclude text')
  h.start('start')
  assert.equal(h.render(),'')
  assert.equal(h.report().active.policy,'fixed')
  assert.equal(h.report().evidence.pairs,0)
  await h.write(original)
  assert.equal(JSON.parse(h.run('results').text).records.at(-1).attempts,2)
  h.message(70)
  h.end()
  h.finish()
  h.run('hint reset')
  h.start('start')
  assert.equal(h.report().active.policy,'lean')
  assert.equal(h.report().evidence.pairs,3)
})

test('prior and other-session stops never count as this task’s new regression',t=>{
  const root=mkdtempSync(join(tmpdir(),'blindspot-prior-stop-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const file=join(root,'label.js')
  writeFileSync(file,corrected)
  const monitor=createMonitor((_,modified)=>modified?['slice-0']:[])
  const cost=createCost('0.4.0-alpha.1')
  const session={scope:{id:'local',identity:'project',file},config:{maxAttempts:1,transforms:[spread]},
    mode:'repair',records:[],reuse:'on',attribution:'on',hints:{stats:{omittedBytes:0,mode:'observe'}}}
  session.guard=monitor(session)
  const peer=monitor(session)
  const pair={transform:spread,control:null,hashes:[digest(corrected)]}
  function measure(change){
    cost.start('start')
    cost.claim(session,'en',model,prompt,1)
    cost.event({type:'assistant/message',seq:1,data:{turn:1,message:{source:model},usage:{inputTokens:5,outputTokens:6}}})
    const row={status:'passed',attempts:0}
    cost.record(row)
    session.records.push(row)
    cost.event({type:'turn/end',seq:2,data:{turn:1,reason:{kind:'completed'}}})
    change()
    return cost.finish(session,'en',model)
  }
  const external=measure(()=>peer.inspect([pair]))
  assert.equal(external.critical,false)
  assert.equal(external.success,true)
  assert.equal(external.valid,false)
  const regression=measure(()=>{
    session.guard.inspect([pair])
    session.guard.track({status:'unverified',reason:'later-event'})
  })
  assert.equal(regression.critical,true)
  assert.equal(regression.success,false)
  assert.equal(regression.tokens,11)
  session.guard.inspect([pair])
  const ok=measure(()=>{})
  assert.equal(ok.critical,false)
  assert.equal(ok.success,true)
  assert.equal(ok.tokens,11)
})

test('observation-only tasks retain usage but cannot open a trial after finish',async t=>{
  for(const selection of [model,{...model,provider:'commandcode',model:'deepseek/deepseek-v4.1-flash'}]){
    const h=setup(t,selection)
    if(selection===model)assert.equal(h.run('attribution off').kind,'success')
    h.start('fixed')
    assert.equal(h.report().active.reason,'restricted')
    await h.write(corrected)
    h.message(80)
    h.end()
    const row=h.finish()
    assert.equal(row.valid,true)
    assert.equal(row.tokens,80)
    assert.equal(row.reason,'restricted')
    const report=h.report()
    assert.equal(report.totals.total,80)
    assert.equal(report.evidence.reason,'restricted')
    assert.equal(report.evidence.canTrial,false)
    h.start('trial')
    assert.equal(h.report().active.policy,'fixed')
    h.message(50)
    h.end()
    assert.equal(h.finish().arm,'fixed')
    assert.equal(h.report().evidence.pairs,0)
  }
})

test('unknown execution metadata cannot promote a policy, and provider rows are isolated',async t=>{
  for(const [selection,host] of [[{...model,build:undefined}],[{...model,reasoningEffort:undefined}],[model,null],[model,'unavailable']]){
    const h=setup(t,selection,host)
    const row=await h.job('fixed',100)
    assert.equal(row.valid,false)
    assert.equal(row.reason,'unverified-environment')
    assert.equal(row.tokens,100)
    assert.equal((await h.job('trial',80)).arm,'fixed')
  }
  const cc={...model,provider:'commandcode',model:'deepseek/deepseek-v4.1-flash'}
  const h=setup(t,cc)
  const row=await h.job('fixed',100)
  assert.equal(row.environment.provider,'commandcode')
  assert.equal(row.environment.host,'0.4.0-alpha.1')
  assert.equal(row.environment.language,'en')
  assert.equal(row.environment.build,cc.build)
  assert.equal(row.environment.reasoningEffort,'medium')
  assert.equal((await h.job('trial',70)).arm,'fixed')
  const {providers}=h.report()
  assert.equal(h.report().comparison.reason,'restricted')
  assert.equal(providers.commandcode.total,170)
  assert.equal(providers['deepseek-account'].tasks,0)
})

test('turning off the journal restores both repair candidates before the next write',async t=>{
  const home=mkdtempSync(join(tmpdir(),'blindspot-cost-journal-'))
  const previous=process.env.DSH_HOME
  process.env.DSH_HOME=home
  t.after(()=>{
    if(previous===undefined)delete process.env.DSH_HOME
    else process.env.DSH_HOME=previous
    rmSync(home,{recursive:true,force:true})
  })
  const h=setup(t)
  const challenge=h.run('on repair label.js --compare --journal')
  assert.equal(h.run(challenge.text.match(/approve [a-f0-9]{8}/)[0]).kind,'success')
  await h.job('fixed',100)
  h.start('trial')
  assert.equal(h.report().active.policy,'lean')
  assert.equal(h.run('journal off').kind,'success')
  assert.equal(h.report().active.policy,'fixed')
  await h.write(original)
  assert.equal(JSON.parse(h.run('results').text).records.at(-1).attempts,2)
  assert.match(h.run('patch 2').text,/@@/)
  h.message(80)
  h.end()
  assert.equal(h.finish().reason,'configuration')
  assert.equal(h.report().evidence.pairs,0)
})

test('a delayed header from a previous task cannot invalidate the current trial',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial')
  h.emit('request/header',{turn:1,header:{config:{...model,reasoningEffort:'high'}}})
  assert.equal(h.report().active.policy,'lean')
  await h.write(corrected)
  h.message(80)
  h.end()
  const row=h.finish()
  assert.equal(row.valid,true)
  assert.equal(row.tokens,80)
  assert.equal(h.report().evidence.pairs,1)
})

test('a delayed header from an earlier turn of the same task still invalidates conflicting usage',t=>{
  const h=setup(t)
  h.start('fixed')
  h.message(20)
  h.end('aborted')
  h.claim('Continue the same task')
  h.emit('request/header',{turn:1,header:{config:{...model,reasoningEffort:'high'}}})
  h.message(80)
  h.end()
  const row=h.finish()
  assert.equal(row.reason,'model')
  assert.equal(row.tokens,null)
})

test('a conflicting explicit effort cannot be hidden by adapter defaults',t=>{
  const h=setup(t)
  h.start('fixed')
  h.emit('request/header',{header:{config:{...model,reasoningEffort:'high'},adapterDefaults:{reasoningEffort:'medium'}}})
  h.message(100)
  h.end()
  assert.equal(h.finish().reason,'model')
  assert.equal(h.report().evidence.policy,'fixed')
})

test('partial metering and provider changes invalidate the whole comparison',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial')
  h.message(40)
  h.emit('assistant/attempt',{usage:{inputTokens:8}})
  h.end()
  assert.equal(h.finish().tokens,null)
  assert.equal(h.report().comparison.reason,'usage')
  assert.equal(h.report().comparison.pairs,0)
  await h.job('fixed',100)
  h.start('trial')
  h.message(70,{...model,provider:'commandcode',model:'deepseek/deepseek-v4.1-flash'})
  h.end()
  assert.equal(h.finish().reason,'model')
  assert.equal(h.report().comparison.policy,'fixed')
  assert.equal(h.report().comparison.pairs,0)
})

test('a rule change during trial retires the pair even when reset before finish',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial')
  assert.equal(h.report().active.policy,'lean')
  h.run('hint exclude text')
  assert.equal(h.report().active.policy,'fixed')
  h.run('hint reset')
  h.claim('Finish the same task')
  h.message(20)
  h.end()
  const row=h.finish()
  assert.equal(row.valid,false)
  assert.equal(row.reason,'configuration')
  assert.equal(h.report().comparison.pairs,0)
})

test('a failed attempt with a different explicit provider cannot count toward trial',async t=>{
  const h=setup(t)
  await h.job('fixed',100)
  h.start('trial')
  h.emit('assistant/attempt',{message:{source:{...model,provider:'commandcode'}},usage:{inputTokens:1,outputTokens:2}})
  h.message(50)
  h.end()
  const row=h.finish()
  assert.equal(row.reason,'model')
  assert.equal(row.tokens,null)
  assert.equal(h.report().comparison.pairs,0)
})
