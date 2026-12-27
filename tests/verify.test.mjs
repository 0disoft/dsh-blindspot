import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,linkSync,symlinkSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {createHints} from '../src/hints.mjs'
import {createHash} from 'node:crypto'
import {mount} from '../src/host/dsh.mjs'
import {original,corrected,policy} from '../src/verify.mjs'
import {languages,translate} from '../src/i18n.mjs'

test('three matching rules still verify the hidden third, then invalidate external changes',async t=>{
  const {run,approve,agent,events,change,file,last}=setup(t)
  approve('repair')
  const text='Scan and delete files. Update two tables in SQLite. Highlight search results.'
  events.get('agent/inbox/claimed')({agent,message:{source:{kind:'user'},content:[{type:'text',text}]}})
  assert.match(run('preview').text,/text \[limit\]/)
  await change(original)
  assert.equal(last().status,'proposed')
  await change(corrected)
  assert.equal(last().status,'passed')
  writeFileSync(file,'external edit')
  assert.equal(last().reason,'external-change')
  await change(original)
  assert.equal(last().reason,'unknown-baseline')
})

test('multiline patch applies cleanly in an isolated copy and retains surrounding lines',async t=>{
  const {approve,run,change,file,root}=setup(t)
  approve('repair')
  const multiline=s=>s.replace('{ return','{\n  return').replace('; }',';\n}\n')
  await change(multiline(original))
  const patch=run('patch').text
  assert.equal(readFileSync(file,'utf8'),multiline(original))
  execFileSync('git',['-c','core.autocrlf=false','apply','-'],{cwd:root,input:patch})
  assert.equal(readFileSync(file,'utf8'),multiline(corrected))
})

test('repair attributes scoped writes without retaining snapshot contents',async t=>{
  const {approve,change,last,run,records}=setup(t)
  approve('repair')
  await change(corrected)
  assert.equal(last().attribution,'created')
  await change(corrected+'\n')
  assert.equal(last().attribution,'clean')
  await change(original)
  const regression=last()
  assert.equal(regression.status,'proposed')
  assert.equal(regression.attribution,'regression')
  assert.match(run('status').text,/regression/)
  const {before,after}=regression.evidence
  assert.equal(before.outcome,'passed')
  assert.deepEqual(before.failures,[])
  assert.equal(after.outcome,'failed')
  assert.equal(after.failures.length,2)
  for(const key of ['checker','inputs','policy'])assert.equal(before[key],after[key])
  await change(original+'\n')
  assert.equal(last().attribution,'preexisting')
  assert.equal(last().attempts,0)
  assert.equal(last().candidate,null)
  assert.doesNotMatch(run('patch').text,/@@/)
  await change(corrected)
  assert.equal(last().attribution,'resolved')
  await change('unrecognized')
  assert.equal(last().attribution,'unknown')
  await change(original)
  assert.equal(last().attribution,'unknown')
  assert.equal(last().status,'held')
  assert.equal(last().attempts,0)
  assert.doesNotMatch(JSON.stringify(records()),/truncateLabel|unrecognized|😀/)
})

test('single-check fallback clears patches and cancels pending comparisons',async t=>{
  const {run,approve,call,begin,end,change,last,file}=setup(t)
  assert.equal(run('attribution off').kind,'error')
  approve('repair')
  await change(original)
  assert.match(run('patch').text,/@@/)
  assert.match(run('attribution off').text,/attribution off/)
  assert.doesNotMatch(run('patch').text,/@@/)
  await change(original+'\n')
  assert.equal(last().reason,'preexisting')
  assert.equal(last().attribution,'disabled')
  assert.equal(last().evidence,undefined)
  await change(corrected)
  await change(original)
  assert.equal(last().status,'proposed')
  const exec=call(corrected)
  await begin(exec)
  run('attribution on')
  writeFileSync(file,corrected)
  end(exec)
  assert.equal(last().reason,'policy-change')
  assert.equal(last().status,'cancelled')
  await change(original)
  assert.equal(last().attribution,'regression')
})

test('approved snapshots reuse passes only, with opt-out, policy resets and fresh approvals',async t=>{
  const {approve,change,run,last}=setup(t)
  assert.equal(run('reuse on').kind,'error')
  approve('repair')
  const other=corrected+'\n'
  await change(corrected)
  assert.deepEqual(last().verification,{before:'absent',after:'full'})
  await change(other)
  assert.deepEqual(last().verification,{before:'compared',after:'full'})
  await change(corrected)
  assert.deepEqual(last().verification,{before:'reused',after:'reused'})
  assert.equal(last().attribution,'clean')
  await change(original)
  assert.deepEqual(last().verification,{before:'reused',after:'full'})
  assert.equal(last().attribution,'regression')
  assert.equal(last().status,'proposed')
  await change(original+' ')
  assert.deepEqual(last().verification,{before:'full',after:'full'})
  assert.equal(last().reason,'preexisting')
  run('reuse off')
  await change(corrected)
  await change(other)
  assert.deepEqual(last().verification,{before:'full',after:'full'})
  run('reuse on')
  await change(corrected)
  assert.deepEqual(last().verification,{before:'full',after:'full'})
  run('attribution off')
  assert.equal(JSON.parse(run('results').text).reuse,'off')
  run('attribution on')
  await change(other)
  assert.deepEqual(last().verification,{before:'full',after:'full'})
  approve()
  await change(corrected)
  assert.deepEqual(last().verification,{before:'full',after:'full'})
})

test('aborted writes and failed tools cannot prime reuse',async t=>{
  const {approve,call,begin,end,file,change,last}=setup(t)
  approve()
  writeFileSync(file,corrected)
  for(const abort of [true,false]){
    const controller=new AbortController()
    const exec={...call(original),signal:controller.signal}
    await begin(exec)
    if(abort)controller.abort()
    end(exec,{isError:true})
    assert.equal(last().reason,abort?'aborted':'tool-result')
  }
  await change(corrected+' ')
  assert.deepEqual(last().verification,{before:'full',after:'full'})
})

function setup(t,settings){
  const root=mkdtempSync(join(tmpdir(),'blindspot-check-')),file=join(root,'label.js')
  const events=new Map()
  let command,section
  const agent={session:{},model:{current:()=>({provider:'deepseek-account',model:'deepseek-flash'})}}
  const cwd={get:()=>root,host:()=>undefined}
  const close=mount({workingDirectory:cwd,
    commands:{register(c){command=c.handler;return ()=>{}}},
    systemPrompt:{getSectionOrder:()=>0,section:s=>{section=s;return ()=>{}}},
    on:(event,cb)=>{events.set(event,cb);return ()=>events.delete(event)}
  },settings)
  t.after(()=>{close();rmSync(root,{recursive:true,force:true})})
  const run=(rawInput,a=agent)=>command({agent:a,rawInput})
  const approve=(mode='verify',path='label.js')=>{
    const r=run('on '+mode+' '+path)
    assert.equal(r.kind,'success',r.text)
    const token=r.text.match(/approve [a-f0-9]{8}/)[0]
    assert.match(run(token).text,/ON/)
    return token
  }
  const call=(content=original)=>({agent,token:Symbol(),name:'write',arguments:{file_path:file,content}})
  const result={isError:false,value:{path:file}}
  const begin=async exec=>{
    let calls=0
    const actual=await events.get('tools/execute')(exec,()=>{calls++;return result})
    assert.equal(actual,result)
    assert.equal(calls,1)
  }
  const end=(exec,out=result)=>events.get('tools/result')(exec,out)
  const change=async(source=original)=>{
    const e=call(source)
    await begin(e)
    writeFileSync(file,source)
    end(e)
  }
  const records=()=>JSON.parse(run('results').text).records
  const claim=(text='Truncate Unicode string with truncateLabel in label.js.')=>
    events.get('agent/inbox/claimed')({agent,message:{source:{kind:'user'},content:[{type:'text',text}]}})
  const render=()=>section.text({agent,modelSelection:agent.model.current()})
  return {claim,render,root,file,cwd,agent,run,approve,call,begin,end,events,change,records,last:()=>records().at(-1)}
}

test('legacy commands cannot activate, expand permissions or change exclusions in any locale',t=>{
  const {run,approve}=setup(t)
  for(const lang of languages){
    run('lang '+lang)
    assert(run('on').text.includes(translate(lang).migrate))
    assert.match(run('status').text,/OFF/)
    approve()
    for(const input of ['on','on auto','exclude text','include text','reset','hint reset text'])
      assert.equal(run(input).kind,'error')
    assert.match(run('status').text,/ON · verify/)
    assert.match(run('preview Highlight search results').text,/text —/)
    run('off')
  }
})

test('approval is local, expiring, single-use, session and mode bound',t=>{
  const {run,approve,agent,cwd,root}=setup(t)
  const pending=()=>run('on repair').text.match(/approve [a-f0-9]{8}/)[0]
  const old=pending()
  assert.equal(run(old,{...agent,session:{}}).kind,'error')
  run('off')
  assert.equal(run(old).kind,'error')
  const token=approve()
  assert.equal(run(token).kind,'error')
  const expires=pending(),now=Date.now()
  t.mock.method(Date,'now',()=>now+61000)
  assert.equal(run(expires).kind,'error')
  assert.match(run('status').text,/ON · verify/)
  mkdirSync(join(root,'other'))
  const moved=pending()
  cwd.get=()=>join(root,'other')
  assert.equal(run(moved).kind,'error')
  assert.match(run('status').text,/OFF/)
  cwd.host=()=>({id:'remote'})
  assert.equal(run('on verify').kind,'error')
})

test('scope rejects traversal, devices, absolute paths, hardlinks and linked directories',t=>{
  const {file,run,root}=setup(t)
  writeFileSync(file,original)
  linkSync(file,join(root,'copy.js'))
  mkdirSync(join(root,'nested'))
  symlinkSync(join(root,'nested'),join(root,'alias'),'junction')
  for(const name of ['../a.js','foo/../label.js','nul.js','test.ts',file,'copy.js','alias/test.js','file:other.js'])
    assert.equal(run('on repair '+name).kind,'error',name)
  assert.equal(run('on verify nested/new.mjs').kind,'success')
})

test('hint exclusions and message limits cannot suppress the independent verify check',async t=>{
  const {run,approve,change,last,file}=setup(t)
  approve()
  run('hint exclude text')
  assert.match(run('preview Highlight search results').text,/text \[session\]/)
  await change()
  assert.equal(last().status,'failed')
  assert.equal(last().attempts,0)
  assert.equal(last().before,'absent')
  assert.doesNotMatch(run('patch').text,/^---/)
  assert.equal(readFileSync(file,'utf8'),original)
  await change(corrected)
  assert.equal(last().status,'passed')
  assert.equal(last().modelCalls,0)
})

test('repair checks a memory candidate and proposes a usable patch, never writes the original',async t=>{
  const {run,approve,change,last,file,root}=setup(t)
  approve('repair')
  await change()
  assert.equal(last().status,'proposed')
  assert.equal(last().attempts,1)
  assert.notEqual(last().candidate,last().after)
  const patch=run('patch').text
  assert.match(patch,/^\-\-\- a\/label\.js/)
  assert(!run('results').text.includes('truncateLabel'))
  assert(!run('results').text.includes(root))
  assert.equal(readFileSync(file,'utf8'),original)
  execFileSync('git',['apply','--check','-'],{cwd:root,input:patch})
  writeFileSync(file,'external')
  assert.doesNotMatch(run('patch').text,/^---/)
  assert.equal(last().reason,'changed')
  assert.equal(readFileSync(file,'utf8'),'external')
})

test('edit path verifies a multiline change, and holds a preexisting failure',async t=>{
  const {approve,call,begin,end,file,last,change}=setup(t)
  approve('repair')
  writeFileSync(file,corrected)
  const exec=call()
  exec.name='edit'
  const next=original.replace('{ return','{\n  return')
  exec.arguments={file_path:'label.js',old_string:corrected,new_string:next}
  await begin(exec)
  writeFileSync(file,next)
  end(exec)
  assert.equal(last().status,'proposed')
  await change(original)
  assert.equal(last().reason,'preexisting')
})

test('errors, scope mismatch, concurrent edits, abort, idle and late results fail closed',async t=>{
  const {approve,call,begin,end,file,last,agent,events,run,records}=setup(t)
  approve('repair')
  for(const [extra,reason] of [[{host:{}},'unsupported-tool'],[{name:'shell'},'unsupported-tool'],
    [{arguments:{file_path:'other.js'}},'outside-scope']]){
    await begin({...call(),...extra})
    assert.equal(last().reason,reason)
  }
  const failed=call()
  await begin(failed)
  end(failed,{isError:true})
  assert.equal(last().reason,'tool-result')
  const conflict=call()
  await begin(conflict)
  await begin(call())
  end(conflict)
  assert.equal(last().reason,'concurrent')
  const controller=new AbortController(),aborted={...call(),signal:controller.signal}
  await begin(aborted)
  controller.abort()
  end(aborted)
  assert.equal(last().status,'cancelled')
  const stale=call()
  await begin(stale)
  writeFileSync(file,'another writer')
  end(stale)
  assert.equal(last().reason,'changed')
  const idle=call()
  await begin(idle)
  events.get('agent/status')({agent,status:'idle'})
  end(idle)
  assert.equal(last().reason,'incomplete')
  const delayed=call()
  await begin(delayed)
  await wait(policy.maxMs+30)
  end(delayed)
  assert.equal(last().reason,'timeout')
  for(const stop of [()=>run('off'),()=>events.get('agent/disposed')({agent})]){
    const pending=call()
    await begin(pending)
    stop()
    end(pending)
    assert.deepEqual(records(),[])
    approve()
  }
})

test('unrecognized source is never evaluated and history stays bounded',async t=>{
  const {approve,change,records}=setup(t)
  approve('repair')
  for(let i=0;i<35;i++)await change('throw Error("marker'+i+'")')
  assert.equal(records().length,32)
  assert(records().every(r=>r.status==='unverified'))
  assert(!JSON.stringify(records()).includes('marker'))
})

for(const locale of languages)test(locale+' trim observes bytes before opt-in and preserves unchecked guidance',async t=>{
  const {approve,run,render,claim,change,last}=setup(t)
  assert.equal(run('trim on').kind,'error')
  approve()
  run('lang '+locale)
  const stats=()=>JSON.parse(run('results').text).trim
  claim('Update two tables in SQLite. Truncate Unicode string with truncateLabel in label.js.')
  const initial=render(),messages=translate(locale)
  assert.ok(initial.includes(messages.textText))
  assert.ok(initial.includes(messages.atomicText))
  assert.equal(render(),initial)
  assert.equal(stats().eligible,0)
  await change(corrected)
  assert.equal(render(),initial)
  assert.equal(stats().eligible,1)
  assert.equal(stats().omittedBytes,0)
  assert.equal(stats().tokens,null)
  run('trim on')
  const reduced=render()
  assert.equal(reduced,initial.replace(messages.textText,messages.textRemaining))
  const bytes=Buffer.byteLength(initial)-Buffer.byteLength(reduced)
  assert.ok(bytes>0)
  assert.equal(stats().possibleBytes,2*bytes)
  assert.equal(stats().omittedBytes,bytes)
  assert.equal(stats().omitted,1)
  assert.ok(run('preview').text.endsWith(initial))
  run('trim off')
  assert.equal(render(),initial)
  run('trim on')
  await change(original)
  assert.equal(last().attribution,'regression')
  assert.equal(render(),initial)
  await change(corrected)
  assert.equal(last().status,'passed')
  assert.equal(render(),initial)
})

test('trim never carries evidence across tasks, external edits, new inputs or idle',async t=>{
  const {approve,run,render,claim,change,file,call,begin,end,agent,events}=setup(t)
  approve()
  run('trim on')
  claim()
  const full=render()
  await change(corrected)
  assert.notEqual(render(),full)
  claim()
  assert.equal(render(),full)
  assert.equal(render(),full)
  await change(corrected+' ')
  assert.notEqual(render(),full)
  writeFileSync(file,corrected)
  assert.equal(render(),full)
  await change(corrected+'  ')
  assert.notEqual(render(),full)
  const read={...call(),name:'read',arguments:{file_path:'other.js'}}
  await begin(read)
  end(read)
  assert.equal(render(),full)
  await change(corrected)
  assert.equal(render(),full)
  claim('Truncate Unicode string in another function.')
  assert.equal(render(),full)
  await change(corrected+' ')
  assert.equal(render(),full)
  claim()
  render()
  const pending=call(corrected)
  await begin(pending)
  claim()
  render()
  writeFileSync(file,corrected)
  end(pending)
  assert.equal(render(),full)
  events.get('agent/status')({agent,status:'idle'})
  assert.equal(render(),'')
})

test('successful checks expire and invalidation restores the complete section',()=>{
  let now=0
  const hints=createHints(()=>now)
  const row={id:'ok',status:'passed',attribution:'clean',evidence:{after:{outcome:'passed'}}}
  const session={records:[row],refresh(){},reuse:'on'}
  const exec={token:Symbol(),name:'write',arguments:{file_path:'label.js'}}
  hints.start([{id:'text',instruction:'textText'}],'truncateLabel')
  hints.setMode('on')
  hints.begin(exec,{root:tmpdir(),file:join(tmpdir(),'label.js')})
  hints.end(exec,row,'on')
  const first=hints.assemble(session,'en')
  assert.match(first,/Test Unicode/)
  assert.notEqual(hints.assemble(session,'en'),first)
  now=hints.stats.ttlMs
  assert.equal(hints.assemble(session,'en'),first)
})

test('comparison requires a distinct approval and remains bounded by attribution',async t=>{
  const {run,change,approve,last}=setup(t)
  approve('repair')
  for(const input of ['on verify label.js --compare','on repair --compare label.js','on repair label.js --unknown','patch 3'])
    assert.equal(run(input).kind,'error')
  const challenge=run('on repair --compare')
  assert.match(challenge.text,/text\/array-from@1/)
  await change(original)
  assert.equal(last().attempts,1)
  assert.equal(JSON.parse(run('results').text).policy.maxAttempts,1)
  assert.doesNotMatch(run('patch 2').text,/@@/)
  run(challenge.text.match(/approve [a-f0-9]{8}/)[0])
  assert.equal(JSON.parse(run('results').text).policy.maxAttempts,2)
  assert.doesNotMatch(run('patch').text,/@@/)
  await change(original+' ')
  assert.equal(last().reason,'preexisting')
  assert.equal(last().attempts,0)
  await change(corrected)
  await change(original)
  assert.equal(last().attribution,'regression')
  assert.equal(last().attempts,2)
  run('attribution off')
  assert.doesNotMatch(run('patch').text,/@@/)
  await change(corrected)
  await change(original)
  assert.equal(last().attempts,1)
  approve('repair')
  assert.equal(JSON.parse(run('results').text).policy.maxAttempts,1)
})

for(const spaces of [1,8,9])test('verified patches preserve the original and rank '+spaces+' spaces',async t=>{
  const {root,file,approve,change,run,last}=setup(t)
  approve('repair','label.js --compare')
  const input=original.replace('slice(0, limit)','slice(0,'+' '.repeat(spaces)+'limit)').replace('{ return','{\n  return')+'\n'
  await change(input)
  const row=last()
  assert.equal(row.status,'proposed')
  assert.equal(row.modelCalls,0)
  assert.equal(row.attempts,2)
  assert.deepEqual(row.trials.map(r=>r.outcome),['passed','passed'])
  assert.deepEqual(row.trials.map(r=>r.changeBytes),[13+spaces,21])
  const patches=[1,2].map(i=>run('patch '+i).text)
  assert.equal(readFileSync(file,'utf8'),input)
  if(spaces===8){
    assert.equal(row.selection,'tie')
    assert.equal(row.candidate,null)
    assert.match(run('patch').text,/patch 1\n\/blindspot patch 2/)
  }else{
    const index=spaces===1?0:1
    assert.equal(row.selection,'minimum')
    assert.equal(row.candidate,row.trials[index].candidate)
    assert.equal(run('patch').text,patches[index])
  }
  for(const [i,patch] of patches.entries()){
    writeFileSync(file,input)
    execFileSync('git',['-c','core.autocrlf=false','apply','-'],{cwd:root,input:patch})
    const applied=readFileSync(file,'utf8')
    assert.equal(createHash('sha256').update(applied).digest('hex'),row.trials[i].candidate)
    const {truncateLabel}=await import('data:text/javascript,'+encodeURIComponent(applied))
    for(const text of ['','abc','a😀b','가나다','😀😀','x\u0301y']){
      for(const limit of [0,1,2,3,50])assert.equal(truncateLabel(text,limit),Array.from(text).slice(0,limit).join(''))
    }
  }
  assert.doesNotMatch(run('patch 1').text,/@@/)
  assert.equal(last().reason,'changed')
})

test('oversize, unsupported and unverified candidates cannot be proposed',async t=>{
  const {approve,change,last,run,file}=setup(t)
  approve('repair','label.js --compare')
  await change(original.padEnd(policy.maxBytes-14))
  assert.equal(last().selection,'only-pass')
  assert.equal(last().trials[1].outcome,'oversize')
  assert.doesNotMatch(run('patch 2').text,/@@/)
  writeFileSync(file,corrected)
  await change(original.padEnd(policy.maxBytes))
  assert.equal(last().selection,'none')
  assert.equal(last().status,'held')
  assert.doesNotMatch(run('patch').text,/@@/)
  await change('unknown')
  await change(original)
  assert.equal(last().reason,'unknown-baseline')
  assert.equal(last().attempts,0)
})

test('a new user task revokes a late write even if its expected bytes arrive',async t=>{
  const {approve,claim,begin,end,call,last,file,run}=setup(t)
  approve('repair')
  claim()
  const stale=call()
  await begin(stale)
  claim()
  writeFileSync(file,original)
  end(stale)
  assert.equal(last().reason,'new-task')
  assert.doesNotMatch(run('patch').text,/@@/)
})

test('polyfill review observes only successful whole writes to the approved JS path',async t=>{
  t.mock.method(console,'warn',()=>{})
  const {claim,run,approve,change,call,end,root}=setup(t)
  const source='export function makeName(name){return new Intl.Segmenter().segment(name)}'
  const diagnostic=()=>JSON.parse(run('results').text).polyfill
  approve()
  claim()
  end(call(source),{isError:true})
  assert.equal(diagnostic(),null)
  claim()
  const outside=call(source)
  outside.arguments.file_path=join(root,'other.js')
  end(outside)
  assert.equal(diagnostic(),null)
  claim()
  await change(source)
  assert.equal(diagnostic(),'missing-fallback')
  claim()
  await change('export const segmenter = Intl.Segmenter ?? Fallback')
  assert.equal(diagnostic(),'unverified')
})

test('a delayed write completion cannot diagnose the following task',async t=>{
  t.mock.method(console,'warn',()=>{})
  const {claim,approve,call,begin,end,run,change}=setup(t)
  approve()
  const source='new Intl.Segmenter()'
  claim()
  const prior=call(source)
  await begin(prior)
  claim('Scan and delete files. Update two tables in SQLite. Truncate a Unicode filename.')
  end(prior)
  assert.equal(JSON.parse(run('results').text).polyfill,null)
  await change(source)
  assert.equal(JSON.parse(run('results').text).polyfill,'missing-fallback')
})

test('approved edits inspect the final source, reuse by content and expire on external changes',async t=>{
  t.mock.method(console,'warn',()=>{})
  const {approve,claim,run,call,begin,end,file,change}=setup(t)
  const report=()=>JSON.parse(run('results').text).polyfillReport
  const code='const secretLabel=new Intl.Segmenter()'
  const edit=async()=>{
    const e=call()
    e.name='edit'
    e.arguments={file_path:'label.js',old_string:'Collator',new_string:'Segmenter'}
    await begin(e)
    writeFileSync(file,code)
    end(e)
  }
  approve()
  claim()
  await change(code)
  const write=report()
  assert.equal(write.state,'missing-fallback')
  assert.equal(write.method,'full')
  await change(code.replace('Segmenter','Collator'))
  assert.equal(report().state,'no-target')
  await edit()
  assert.deepEqual(report(),{...write,method:'reused',details:write.details.map(d=>({...d,source:'edit'}))})
  assert.ok(!run('results').text.includes('secretLabel'))
  writeFileSync(file,code.replace('Segmenter','Collator'))
  assert.equal(report().state,'not-run')
  await edit()
  assert.equal(report().method,'full')
  run('off')
  approve()
  claim()
  await change(code.replace('Segmenter','Collator'))
  await edit()
  assert.equal(report().method,'full')
})

test('edit diagnostics fail closed for rejected, mismatched, late and ambiguous operations',async t=>{
  const {approve,claim,run,call,begin,end,file,root,agent}=setup(t)
  approve()
  for(const fault of ['failed','wrong-result','outside','late','external','ambiguous','model']){
    claim()
    writeFileSync(file,fault==='ambiguous'?'X;X':'X')
    const exec=call()
    exec.name='edit'
    const target=fault==='outside'?join(root,'other.js'):file
    exec.arguments={file_path:target,old_string:'X',new_string:'new Intl.Segmenter()'}
    await begin(exec)
    writeFileSync(target,exec.arguments.new_string+(fault==='external'?';':''))
    if(fault==='late')claim()
    if(fault==='model')agent.model.current=()=>({provider:'other',model:'model'})
    end(exec,{isError:fault==='failed',value:{path:fault==='wrong-result'?'other.js':target}})
    assert.equal(JSON.parse(run('results').text).polyfill,null,fault)
  }
})

test('extended checks can be disabled independently of approved write diagnostics',async t=>{
  t.mock.method(console,'warn',()=>{})
  const f=setup(t,()=>({autoHints:true,language:'en',rules:['text'],extendedChecks:false}))
  f.approve()
  f.claim()
  const code='new Intl.Segmenter()'
  await f.change('X')
  const exec=f.call()
  exec.name='edit'
  exec.arguments={file_path:f.file,old_string:'X',new_string:code}
  await f.begin(exec)
  writeFileSync(f.file,code)
  f.end(exec)
  assert.equal(JSON.parse(f.run('results').text).polyfill,null)
  await f.change(code+';')
  assert.equal(JSON.parse(f.run('results').text).polyfill,'missing-fallback')
})

test('approved alias diagnostics keep the use site across edits and never reuse a changed binding',async t=>{
  t.mock.method(console,'warn',()=>{})
  const {approve,claim,run,change,call,begin,end,file}=setup(t)
  const report=()=>JSON.parse(run('results').text).polyfillReport
  const source='const PrivateAlias = Intl.Segmenter;\n  new PrivateAlias()'
  approve()
  claim()
  await change(source)
  const direct=report()
  assert.equal(direct.method,'full')
  assert.equal(direct.state,'missing-fallback')
  assert.equal(direct.details.length,1)
  assert.deepEqual([direct.details[0].line,direct.details[0].column],[2,3])
  await change(source.replace('Intl.Segmenter','Intl.Segmenter ?? Fallback'))
  assert.equal(report().state,'unverified')
  const exec=call()
  exec.name='edit'
  exec.arguments={file_path:'label.js',old_string:' ?? Fallback',new_string:''}
  await begin(exec)
  writeFileSync(file,source)
  end(exec)
  assert.deepEqual(report(),{...direct,method:'reused',details:[{...direct.details[0],source:'edit'}]})
  assert.ok(!run('results').text.includes('PrivateAlias'))
})

const lateTask='Reclaim the worker job and ignore a late response.'
const lateCode='const privateMarker=(j,r)=>j.open&&j.worker===r.worker?{...j,open:false,pages:r.pages}:j'
const sendReply=(f,text)=>f.events.get('session/event')(f.agent.session,
  {type:'assistant/message',data:{message:{content:[{type:'text',text}]}}})
const lateReport=f=>JSON.parse(f.run('results').text).stale

test('late replies require opt-in, eligible task and open turn even when other hints win',t=>{
  const config={language:'en',autoHints:true,rules:['missing','atomic','stale','text']}
  const f=setup(t,()=>config)
  f.claim(lateTask)
  sendReply(f,lateCode)
  assert.equal(lateReport(f),undefined)
  config.staleChecks=true
  f.claim()
  sendReply(f,lateCode)
  assert.equal(lateReport(f),undefined)
  f.claim('Scan and delete files. Update two tables in SQLite. '+lateTask+' Truncate a Unicode filename.')
  sendReply(f,lateCode)
  assert.deepEqual(lateReport(f).violations,['round'])
  assert.doesNotMatch(f.run('results').text,/privateMarker/)
  f.events.get('session/event')(f.agent.session,{type:'turn/end',data:{}})
  sendReply(f,'function bad(open')
  assert.equal(lateReport(f).outcome,'failed')
  config.extendedChecks=false
  assert.equal(lateReport(f),undefined)
  config.extendedChecks=true
  f.run('hint exclude stale')
  f.claim(lateTask)
  sendReply(f,lateCode)
  assert.equal(lateReport(f),undefined)
})
test('late write evidence follows file approval and cannot cross requests',async t=>{
  const config={language:'en',autoHints:true,rules:['stale'],staleChecks:true}
  const f=setup(t,()=>config)
  f.claim(lateTask)
  await f.change(lateCode)
  assert.equal(lateReport(f),undefined)
  f.approve()
  f.claim(lateTask)
  await f.change(lateCode+'\n')
  assert.equal(lateReport(f).source,'write')
  assert.equal(JSON.parse(f.run('results').text).polyfillReport.state,'not-run')
  const edit=f.call()
  edit.name='edit'
  edit.arguments={file_path:'label.js',old_string:'j.open',new_string:'j.open&&j.round===r.round'}
  await f.begin(edit)
  writeFileSync(f.file,lateCode.replace('j.open',edit.arguments.new_string)+'\n')
  f.end(edit)
  assert.deepEqual(lateReport(f),{source:'edit',outcome:'passed'})
  writeFileSync(f.file,'// unrelated')
  assert.equal(lateReport(f),undefined)
  f.claim(lateTask)
  const exec=f.call(lateCode)
  await f.begin(exec)
  f.claim(lateTask)
  writeFileSync(f.file,lateCode)
  f.end(exec)
  assert.equal(lateReport(f),undefined)
})

test('late diagnostics survive a text-only closing message but not a build change',t=>{
  const f=setup(t,()=>({language:'en',autoHints:true,rules:['stale'],staleChecks:true}))
  const model={...f.agent.model.current(),build:'first'}
  f.agent.model.current=()=>model
  f.claim(lateTask)
  sendReply(f,lateCode)
  sendReply(f,'Done.')
  assert.deepEqual(lateReport(f).violations,['round'])
  model.build='next'
  assert.equal(lateReport(f),undefined)
  f.claim(lateTask)
  sendReply(f,lateCode)
  assert.deepEqual(lateReport(f).violations,['round'])
})
