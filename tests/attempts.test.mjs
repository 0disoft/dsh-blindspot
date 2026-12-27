import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync,existsSync} from 'node:fs'
import {dirname,join,relative} from 'node:path'
import {tmpdir} from 'node:os'
import {mount} from '../src/host/dsh.mjs'
import {modules} from '../src/flow.mjs'
import {corrected,original} from '../src/verify.mjs'

function workspace(t){
  const root=mkdtempSync(join(tmpdir(),'blindspot-attempts-'))
  const events=new Map()
  let command
  const close=mount({
    workingDirectory:{get:session=>session.cwd??root,host:()=>undefined},
    commands:{register(c){command=c.handler;return ()=>{}}},
    systemPrompt:{getSectionOrder:()=>0,section:()=>()=>{}},
    on:(event,cb)=>{events.set(event,cb);return ()=>events.delete(event)}
  })
  t.after(()=>{close();rmSync(root,{recursive:true,force:true})})
  const emit=(event,...args)=>events.get(event)(...args)
  function peer(name,scope=name){
    const file=join(root,name)
    const agent={session:{},model:{current:()=>({provider:'deepseek-account',model:'deepseek-flash'})}}
    const run=rawInput=>command({agent,rawInput})
    const approve=()=>{
      const prompt=run('on repair '+scope)
      assert.equal(run(prompt.text.match(/approve [a-f0-9]{8}/)[0]).kind,'success')
    }
    approve()
    const rows=()=>JSON.parse(run('results').text).records
    const begin=async(content=corrected,extra={})=>{
      const exec={agent,token:Symbol(),name:'write',arguments:{file_path:file,content},...extra}
      let calls=0
      const value=await emit('tools/execute',exec,()=>++calls)
      assert.equal(value,1)
      assert.equal(calls,1)
      return exec
    }
    const complete=events.get('tools/result')
    const end=exec=>complete(exec,{isError:false,value:{path:file}})
    const write=content=>writeFileSync(file,content)
    return {agent,run,approve,file,rows,begin,end,write,last:()=>rows().at(-1)}
  }
  return {peer,emit,close}
}

test('reuse changes release the serial slot even when attribution masks the setting',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {peer}=workspace(t),owner=peer('a.js'),other=peer('b.js')
  assert.equal(owner.run('attribution off').kind,'success')
  const delayed=await owner.begin()
  assert.equal(owner.run('reuse on').kind,'success')
  assert.deepEqual(owner.rows(),[])
  assert.equal(owner.run('reuse off').kind,'success')
  assert.deepEqual(owner.rows().map(r=>[r.status,r.reason]),[['cancelled','policy-change']])
  const next=await other.begin()
  other.write(corrected)
  owner.end(delayed)
  other.end(next)
  assert.equal(other.last().status,'passed')
  t.mock.timers.tick(1000)
  assert.equal(owner.rows().length,1)
})

test('serial default, lowest limit, rollback and independent reverse completion',async t=>{
  const {peer}=workspace(t),a=peer('a.js'),b=peer('b.js')
  assert.equal(a.run('parallel 3').kind,'error')
  b.run('parallel 2')
  const first=await a.begin()
  const held=await b.begin()
  b.end(held)
  assert.equal(b.last().reason,'parallel-limit')
  a.run('parallel 2')
  assert.match(a.run('status').text,/parallel 2/)
  a.end(first)
  assert.equal(a.last().reason,'policy-change')
  const one=await a.begin(),two=await b.begin()
  b.write(corrected);a.write(corrected)
  b.end(two);a.end(one)
  assert.equal(a.last().status,'passed')
  assert.equal(b.last().status,'passed')
  assert.notEqual(a.last().execution.owner,b.last().execution.owner)
  const pending=await b.begin(original)
  b.run('parallel 1')
  b.write(original);b.end(pending)
  assert.equal(b.last().reason,'policy-change')
  assert.doesNotMatch(b.run('patch').text,/@@/)
})

for(const bundle of [false,true])test((bundle?'bundle':'single')+' timeout releases the serial slot and late results cannot complete a replacement',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {peer}=workspace(t)
  const names=['ui.mjs','store.mjs','state.mjs']
  const owner=bundle?peer(names[0],'--bundle '+names.join(' ')):peer('label.js')
  const other=peer('other.js')
  const content=bundle?modules(names.map(name=>({name}))).map(group=>group[1]):[corrected]
  for(let i=1;i<content.length;i++)writeFileSync(join(dirname(owner.file),names[i]),content[i])
  const timeout=JSON.parse(owner.run('results').text).policy.maxMs
  assert.equal(timeout,250)
  const controller=new AbortController()
  const delayed=await owner.begin(content[0],{signal:controller.signal})
  owner.write(content[0])
  t.mock.timers.tick(timeout-1)
  assert.deepEqual(owner.rows(),[])
  const blocked=await other.begin()
  other.end(blocked)
  assert.equal(other.last().reason,'parallel-limit')
  t.mock.timers.tick(1)
  const expired=owner.rows()
  assert.deepEqual(expired.map(r=>[r.status,r.reason]),[['held','timeout']])
  const independent=await other.begin()
  other.write(corrected)
  other.end(independent)
  assert.equal(other.last().status,'passed')
  const replacement=await owner.begin(content[0]+'\n')
  owner.write(content[0]+'\n')
  controller.abort()
  owner.end(delayed)
  assert.deepEqual(owner.rows(),expired)
  owner.end(replacement)
  const complete=owner.rows()
  assert.deepEqual(complete.map(r=>r.status),['held','passed'])
  assert.equal(complete[1].execution.attempt,2)
  t.mock.timers.tick(timeout)
  owner.end(delayed)
  assert.deepEqual(owner.rows(),complete)
  assert.doesNotMatch(owner.run('patch').text,/@@/)
})

test('one shared member blocks two bundles or a single file even on different targets',async t=>{
  const {peer}=workspace(t)
  const a=peer('ui.mjs','--bundle ui.mjs store.mjs state.mjs')
  const b=peer('other.mjs','--bundle other.mjs store.mjs cache.mjs')
  const c=peer('state.mjs')
  for(const p of [a,b,c])p.run('parallel 4')
  for(const p of [b,c]){
    const left=await a.begin(),right=await p.begin()
    a.end(left);p.end(right)
    assert.equal(a.last().reason,'concurrent')
    assert.equal(p.last().reason,'concurrent')
    const replay=await p.begin(corrected,{token:right.token})
    p.end(replay)
    assert.equal(p.last().reason,'replayed-token')
    assert.doesNotMatch(p.run('patch').text,/@@/)
  }
})

test('stale tokens, changed owners, host errors and post-disposal results cannot publish',async t=>{
  const {peer,emit,close}=workspace(t),p=peer('label.js')
  const old=await p.begin(original)
  p.approve()
  const reused=await p.begin(original,{token:old.token})
  p.end(reused)
  assert.equal(p.last().reason,'replayed-token')
  const active=await p.begin(original)
  p.write(original);p.end(old)
  assert.equal(p.last().reason,'replayed-token')
  p.end(active)
  assert.equal(p.last().status,'proposed')
  p.end(active)
  assert.equal(p.rows().length,2)
  const stale=await p.begin()
  p.agent.session={}
  p.end(stale)
  assert.deepEqual(p.rows(),[])
  p.approve()
  const error=Error('host rejected')
  await assert.rejects(emit('tools/execute',{agent:p.agent,token:Symbol(),name:'write',
    arguments:{file_path:p.file,content:corrected}},()=>{throw error}),e=>e===error)
  assert.equal(p.last().reason,'tool-error')
  const late=await p.begin()
  close()
  p.end(late)
  assert.equal(p.run('patch').kind,'error')
})

test('seeded out-of-order writes, cancellations, duplicates and external edits',async t=>{
  const {peer,emit}=workspace(t)
  const peers=Array.from({length:4},(_,i)=>peer('p'+i+'.js'))
  let seed=160
  function next(n){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return (seed>>>8)%n
  }
  const counts=Array(8).fill(0)
  for(let round=0;round<32;round++){
    const jobs=[]
    for(const p of peers){
      p.approve()
      p.run('parallel 4')
      const content=corrected+' '.repeat(round+1)
      const controller=new AbortController()
      const exec=await p.begin(content,{signal:controller.signal})
      jobs.push({p,exec,controller,content})
    }
    while(jobs.length){
      const [{p,exec,controller,content}]=jobs.splice(next(jobs.length),1)
      const action=next(counts.length)
      counts[action]++
      if(action===0)controller.abort()
      if(action===1)p.run('off')
      if(action===2)emit('agent/disposed',{agent:p.agent})
      if(action===3)p.run('attribution off')
      if(action===4)p.approve()
      if(action===5)emit('agent/inbox/claimed',{agent:p.agent,message:{source:{kind:'user'},content:[]}})
      p.write(action===6?'external edit':content)
      p.end(exec);p.end(exec)
      assert.equal(p.rows().filter(r=>r.status==='passed').length,Number(action===7))
      assert(!p.rows().some(r=>r.status==='proposed'))
      assert(existsSync(p.file))
      if(action===6)assert.equal(p.last().reason,'changed')
      if(action===7)assert.equal(p.last().execution.generation,p.last().before)
    }
  }
  assert(counts.every(n=>n>0))
})

test('relative writes are resolved from the writer, not the pending verification',async t=>{
  const {peer}=workspace(t)
  const a=peer('a.js'),b=peer('b.js')
  const other=mkdtempSync(join(dirname(a.file),'blindspot-other-'))
  b.run('off')
  b.agent.session.cwd=other
  const pending=await a.begin()
  await b.begin(corrected,{arguments:{file_path:'a.js',content:corrected}})
  a.write(corrected)
  a.end(pending)
  assert.equal(a.last().status,'passed')
  const overlapping=await a.begin(original)
  await b.begin(original,{arguments:{file_path:relative(other,a.file),content:original}})
  a.write(original)
  a.end(overlapping)
  assert.equal(a.last().reason,'concurrent')
  assert.doesNotMatch(a.run('patch').text,/@@/)
})

test('only the meter owner can release a shared session on reapproval or disposal',t=>{
  const {peer,emit}=workspace(t)
  const owner=peer('owner.js'),other=peer('other.js'),next=peer('next.js')
  const host=owner.agent.session
  other.agent.session=next.agent.session=host
  other.approve()
  next.approve()
  assert.equal(owner.run('cost fixed').kind,'success')
  emit('agent/inbox/claimed',{agent:owner.agent,turn:1,message:{
    source:{kind:'user'},content:[{type:'text',text:'Check a Unicode filename'}]}})
  other.approve()
  assert.equal(other.run('cost fixed').kind,'error')
  emit('agent/disposed',{agent:other.agent})
  assert.equal(next.run('cost fixed').kind,'error')
  emit('session/event',host,{type:'assistant/message',seq:1,data:{turn:1,
    message:{source:owner.agent.model.current()},usage:{inputTokens:5,outputTokens:2}}})
  emit('session/event',host,{type:'turn/end',seq:2,data:{turn:1,reason:{kind:'completed'}}})
  assert.equal(JSON.parse(owner.run('cost finish').text).tokens,7)
  assert.equal(next.run('cost fixed').kind,'success')
})

test('rejected settings do not invalidate usage, but an accepted change still does',t=>{
  const {peer,emit}=workspace(t)
  for(const p of [peer('single.js'),peer('ui.mjs','--bundle ui.mjs store.mjs state.mjs')]){
    const options=['parallel 3','trim unknown','reuse unknown','attribution unknown']
    if(p.file.endsWith('ui.mjs'))options.push('trim on','reuse on','attribution off')
    const measure=()=>{
      assert.equal(p.run('cost fixed').kind,'success')
      emit('agent/inbox/claimed',{agent:p.agent,turn:1,message:{
        source:{kind:'user'},content:[{type:'text',text:'Measure this task'}]}})
      emit('session/event',p.agent.session,{type:'assistant/message',seq:1,data:{turn:1,
        message:{source:p.agent.model.current()},usage:{inputTokens:6,outputTokens:3}}})
      emit('session/event',p.agent.session,{type:'turn/end',seq:2,data:{turn:1,reason:{kind:'completed'}}})
    }
    measure()
    for(const option of options)assert.equal(p.run(option).kind,'error')
    assert.equal(JSON.parse(p.run('cost finish').text).tokens,9)
    measure()
    assert.equal(p.run('parallel 2').kind,'success')
    assert.equal(JSON.parse(p.run('cost finish').text).tokens,null)
  }
})

test('automatic reminders do not inherit another session’s language, exclusions or preview',t=>{
  const {peer,emit}=workspace(t)
  for(const first of ['command','claim']){
    const p=peer(first+'.js')
    p.run('auto')
    const initial=p.run('lang').text
    const other=initial.endsWith('fr')?'en':'fr'
    const claim=text=>emit('agent/inbox/claimed',{agent:p.agent,turn:1,
      message:{source:{kind:'user'},content:[{type:'text',text}]}})
    p.run('lang '+other)
    p.run('hint exclude missing')
    claim('Truncate a Unicode filename')
    assert.match(p.run('preview').text,/Intl\.Segmenter/)
    assert.match(p.run('preview Scan and delete files').text,/missing \[session\]/)
    p.agent.session={}
    if(first==='claim')claim('Scan and delete files')
    else assert.doesNotMatch(p.run('preview').text,/Intl\.Segmenter/)
    assert.equal(p.run('lang').text,initial)
    const preview=p.run(first==='claim'?'preview':'preview Scan and delete files').text
    assert.match(preview,/missing —/)
    assert.doesNotMatch(preview,/missing \[session\]/)
  }
})
