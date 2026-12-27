import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync,linkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {check} from '../eval/field/checks.mjs'
import {mount} from '../src/host/dsh.mjs'
import {exercise,modules} from '../src/flow.mjs'

const names=['ui.mjs','store.mjs','state.mjs']
const templates=modules(names.map(name=>({name})))
const sources=(ids=[0,0,0])=>ids.map((id,i)=>templates[i][id]+'\n')
const good=sources([1,1,1]),broken=sources()
const request='on repair --bundle '+names.join(' ')+' --compare'

function setup(t,settings){
  const root=mkdtempSync(join(tmpdir(),'blindspot-group-'))
  const paths=names.map(n=>join(root,n))
  const events=new Map()
  const agent={session:{},model:{current:()=>({provider:'deepseek-account',model:'deepseek-flash'})}}
  let command
  const close=mount({
    workingDirectory:{get:()=>root,host:()=>undefined},
    commands:{register(c){command=c.handler;return ()=>{}}},
    systemPrompt:{getSectionOrder:()=>0,section:()=>()=>{}},
    on:(name,fn)=>{events.set(name,fn);return ()=>events.delete(name)}
  },settings)
  t.after(()=>{close();rmSync(root,{recursive:true,force:true})})
  const run=rawInput=>command({agent,rawInput})
  const approve=(input=request)=>{
    const challenge=run(input)
    assert.equal(challenge.kind,'success',challenge.text)
    if(input.includes('--bundle'))for(const path of paths)assert(challenge.text.includes(path))
    assert.match(run(challenge.text.match(/approve [a-f0-9]{8}/)[0]).text,/ON/)
  }
  const last=()=>JSON.parse(run('results').text).records.at(-1)
  const begin=async(i,content,extra={})=>{
    const exec={agent,token:Symbol(),name:'write',arguments:{file_path:paths[i],content},...extra}
    await events.get('tools/execute')(exec,()=>{})
    return exec
  }
  const end=(exec,isError=false)=>events.get('tools/result')(exec,{isError,value:{path:exec.arguments.file_path}})
  const write=async(i,content)=>{
    const exec=await begin(i,content)
    writeFileSync(paths[i],content)
    end(exec)
    return last()
  }
  const seed=parts=>parts.forEach((s,i)=>writeFileSync(paths[i],s))
  return {agent,events,root,paths,run,approve,last,begin,end,write,seed}
}

test('only a complete, explicitly approved generation yields a combined, applicable patch',async t=>{
  const {approve,run,write,last,paths,root}=setup(t)
  approve()
  for(const i of [2,0]){
    assert.equal((await write(i,broken[i])).reason,'partial')
    assert.doesNotMatch(run('patch').text,/@@/)
  }
  const row=await write(1,broken[1])
  assert.equal(row.status,'proposed')
  assert.equal(row.attribution,'created')
  assert.equal(row.attempts,2)
  assert.equal(row.selection,'minimum')
  assert.equal(row.members.length,3)
  assert.equal(row.modelCalls,0)
  assert.deepEqual(row.evidence.after.failures,['rollback','retry','duplicate','reconcile'])
  const patch=run('patch').text
  assert.equal(patch,run('patch 1').text)
  assert.notEqual(patch,run('patch 2').text)
  assert(!run('results').text.includes('function'))
  for(const [i,path] of paths.entries()){
    assert.equal(readFileSync(path,'utf8'),broken[i])
    assert(patch.includes('+++ b/'+names[i]))
  }
  execFileSync('git',['-c','core.autocrlf=false','apply','-'],{cwd:root,input:patch})
  assert.deepEqual(paths.map(p=>readFileSync(p,'utf8')),good)
  assert.equal(last().reason,'external-change')
  assert.doesNotMatch(run('patch').text,/@@/)
  // Only import our own test fixture after checking all bytes against trusted templates.
  const {submit}=await import(pathToFileURL(paths[0]))
  const state=[],alerts=[],locks=[],receipts=[]
  let fault=true
  const db={has:id=>locks.includes(id),lock:id=>locks.push(id),
    receipt(id){if(fault)throw Error('last write');receipts.push(id)},
    transaction(fn){
      const count=locks.length
      try{return fn(db)}catch(e){locks.length=count;throw e}
    }}
  const send=()=>submit(db,state,'x',id=>alerts.push(id))
  assert.throws(send,/last write/)
  for(const log of [state,alerts,locks,receipts])assert.deepEqual(log,[])
  fault=false
  assert.equal(send(),true)
  assert.equal(send(),false)
  for(const log of [state,alerts,locks,receipts])assert.deepEqual(log,['x'])
})

test('all combinations require even the last member to satisfy the joint contract',()=>{
  for(const ui of [0,1])for(const store of [0,1,2])for(const state of [0,1]){
    assert.equal(exercise([ui,store,state]).length===0,Boolean(ui&&store&&state))
  }
})

test('approval cannot widen silently, cover aliases or follow a link',async t=>{
  const {approve,run,paths,write}=setup(t)
  approve('on repair label.js')
  for(const args of ['a.js b.js','a.js b.js A.js','a.js ../b.js c.js','a.js b.js c.js d.js'])
    assert.equal(run('on repair --bundle '+args).kind,'error')
  const challenge=run(request)
  assert.equal((await write(0,good[0])).reason,'outside-scope')
  linkSync(paths[0],paths[1])
  assert.equal(run(challenge.text.match(/approve [a-f0-9]{8}/)[0]).kind,'error')
  assert.match(run('status').text,/label.js/)
})

test('verify, old failures, unknown modules and bundle revocation do not propose repairs',async t=>{
  const {seed,approve,write,run,last}=setup(t)
  seed(good)
  approve('on verify --bundle '+names.join(' '))
  assert.equal((await write(1,broken[1])).status,'failed')
  assert.equal(last().attempts,0)
  approve()
  assert.equal((await write(1,broken[1].trimEnd())).reason,'preexisting')
  assert.equal((await write(1,good[1])).status,'passed')
  assert.equal((await write(1,'throw Error()')).reason,'unsupported-form')
  assert.equal((await write(1,broken[1])).attribution,'unknown')
  assert.doesNotMatch(run('patch').text,/@@/)
  await write(1,good[1])
  assert.equal((await write(0,broken[0])).status,'proposed')
  assert.equal(last().attempts,1)
  assert.match(run('patch').text,/@@/)
  for(const input of ['reuse on','attribution off','trim on'])assert.equal(run(input).kind,'error')
  run('off')
  assert.equal(last(),undefined)
  assert.doesNotMatch(run('patch').text,/@@/)
})

test('concurrent, aborted, failed or incomplete operations invalidate the generation',async t=>{
  const {approve,seed,paths,begin,end,last,events,agent,run}=setup(t)
  seed(good)
  approve()
  const edit=await begin(0,broken[0])
  writeFileSync(paths[0],broken[0])
  writeFileSync(paths[1],broken[1])
  end(edit)
  assert.equal(last().reason,'changed')
  const a=await begin(0,good[0]),b=await begin(1,good[1])
  end(b);end(a)
  assert.equal(last().reason,'concurrent')
  const controller=new AbortController()
  const c=await begin(1,good[1],{signal:controller.signal})
  controller.abort()
  end(c)
  assert.equal(last().status,'cancelled')
  end(await begin(0,good[0]),true)
  assert.equal(last().reason,'tool-result')
  const late=await begin(0,good[0])
  events.get('agent/status')({agent,status:'idle'})
  end(late)
  assert.equal(last().reason,'incomplete')
  assert.doesNotMatch(run('patch').text,/@@/)
})

test('unmodified members guard the patch and a single-match edit is checked as a group',async t=>{
  const {approve,seed,paths,begin,end,last,run}=setup(t)
  seed(good)
  approve(request.replace(' --compare',''))
  const exec=await begin(1,null,{name:'edit',arguments:{file_path:paths[1],old_string:good[1],new_string:broken[1]}})
  writeFileSync(paths[1],broken[1])
  end(exec)
  assert.equal(last().attribution,'regression')
  assert.equal(last().attempts,1)
  assert.match(run('patch').text,/store.mjs/)
  writeFileSync(paths[2],broken[2])
  assert.doesNotMatch(run('patch').text,/@@/)
  assert.equal(last().status,'held')
})

for(const variant of [1,2])test('SQLite last-write rollback and exact-once retry for patch '+variant,async t=>{
  const {approve,write,run,paths,root}=setup(t)
  approve()
  for(const [i,text] of broken.entries())await write(i,text.trimEnd())
  const patch=run('patch '+variant).text
  execFileSync('git',['-c','core.autocrlf=false','apply','-'],{cwd:root,input:patch})
  const expected=sources([1,variant,1]).map(text=>text.trimEnd())
  assert.deepEqual(paths.map(path=>readFileSync(path,'utf8')),expected)
  const {submit}=await import(pathToFileURL(paths[0]))
  const state=[],alerts=[]
  const result=check('locker',{rent(db,id){
    try{return submit(db,state,id,x=>alerts.push(x))}
    catch(error){
      assert.deepEqual(state,['a'])
      assert.deepEqual(alerts,['a'])
      throw error
    }
  }})
  assert.deepEqual(result,{functional:true,rollback:true,retry:true})
  assert.deepEqual(state,['a','b'])
  assert.deepEqual(alerts,['a','b'])
})

test('persist diagnostics remain separate from repair eligibility and expire with the generation',async t=>{
  const {approve,write,run,paths}=setup(t)
  const result=()=>JSON.parse(run('results').text).persist
  approve()
  await write(0,broken[0])
  assert.equal(result().outcome,'unverified')
  await write(1,broken[1])
  const proposed=await write(2,broken[2])
  assert.equal(proposed.status,'proposed')
  assert.equal(result().outcome,'failed')
  for(const name of ['refused','exception','exception-retry','refused-duplicate'])
    assert.ok(result().failures.includes(name),name)
  await write(0,good[0])
  await write(2,good[2])
  const row=await write(1,sources([1,2,1])[1])
  assert.equal(row.status,'passed')
  assert.deepEqual(result().failures,['duplicate-retry'])
  assert.doesNotMatch(run('patch').text,/@@/)
  await write(1,good[1])
  assert.deepEqual(result(),{checker:'persist/redemption@1',outcome:'passed',failures:[]})
  await write(1,good[1]+'throw Error("never run")')
  assert.equal(result().outcome,'unverified')
  writeFileSync(paths[0],'external')
  assert.equal(result(),null)
})

test('disabling extended checks preserves normal bundle repair and patch preview',async t=>{
  const f=setup(t,()=>({autoHints:true,language:'en',rules:['persist'],extendedChecks:false}))
  f.approve()
  for(const [i,s] of broken.entries())await f.write(i,s)
  assert.equal(JSON.parse(f.run('results').text).persist,null)
  assert.equal(f.last().status,'proposed')
  assert.match(f.run('patch').text,/@@/)
})

test('a bundle completion after turn end cannot publish a persist verdict',async t=>{
  const f=setup(t)
  f.approve()
  f.seed(good)
  f.events.get('agent/inbox/claimed')({agent:f.agent,turn:2,message:{
    source:{kind:'user'},content:[{type:'text',text:'Check local storage success.'}]}})
  const exec=await f.begin(0,broken[0])
  f.events.get('session/event')(f.agent.session,{type:'turn/end',data:{turn:2}})
  writeFileSync(f.paths[0],broken[0])
  f.end(exec)
  assert.equal(JSON.parse(f.run('results').text).persist,null)
})

test('persist depends on approved bundle and current rule settings, not prompt selection',async t=>{
  const settings={autoHints:false,language:'en',rules:['persist'],extendedChecks:true}
  const f=setup(t,()=>settings)
  f.seed(good)
  const report=()=>JSON.parse(f.run('results').text).persist
  const claim=turn=>f.events.get('agent/inbox/claimed')({agent:f.agent,turn,message:{
    source:{kind:'user'},content:[{type:'text',text:'Truncate a Unicode filename.'}]}})
  claim(1)
  await f.write(0,broken[0])
  assert.equal(report(),null)
  f.approve()
  claim(2)
  await f.write(0,good[0])
  assert.equal(report().outcome,'passed')
  settings.extendedChecks=false
  assert.equal(report(),null)
  settings.extendedChecks=true
  assert.equal(report(),null)
  f.run('hint exclude persist')
  claim(3)
  await f.write(0,broken[0])
  assert.equal(report(),null)
  f.run('hint include persist')
  claim(4)
  await f.write(0,good[0])
  assert.equal(report().outcome,'passed')
  settings.rules=[]
  assert.equal(report(),null)
})
