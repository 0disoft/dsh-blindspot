import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {symlinkSync,mkdtempSync,mkdirSync,rmSync,writeFileSync,readdirSync,readFileSync} from 'node:fs'
import {scopeFor} from '../src/verify.mjs'
import {openJournal,projectStops} from '../src/journal.mjs'
import {open,names,broken,fixed,bundle} from './journal-fixture.mjs'
import {createMonitor,reproduce} from '../src/guard.mjs'
import {corrected,createSession,digest} from '../src/verify.mjs'
import {spread,fromArray} from '../src/candidates.mjs'

const stopped='flow/guarded-transaction@1'
const standard='flow/transaction@1'
function setup(t){
  const home=mkdtempSync(join(tmpdir(),'guard-'))
  const prior=process.env.DSH_HOME
  process.env.DSH_HOME=home
  t.after(()=>{
    if(prior===undefined)delete process.env.DSH_HOME
    else process.env.DSH_HOME=prior
    rmSync(home,{recursive:true,force:true})
  })
  function project(name){
    const root=join(home,name)
    mkdirSync(root)
    function reset(){names.forEach((n,i)=>writeFileSync(join(root,n),fixed[i]))}
    reset()
    const host=open(root)
    t.after(host.close)
    host.approve(bundle)
    async function regress(){
      await host.write(names[1],broken[1])
      return JSON.parse(host.run('results').text).records.at(-1)
    }
    function apply(number){
      const input=host.run('patch '+number).text
      execFileSync('git',['-c','core.autocrlf=false','apply','-'],{cwd:root,input})
    }
    return {root,host,regress,apply,reset,guard:()=>JSON.parse(host.run('guard').text)}
  }
  return {home,project}
}

test('only a matched applied version with a repeatable new failure is isolated',async t=>{
  const {project}=setup(t)
  const a=project('one'),b=project('two')
  const row=await a.regress()
  assert.equal(row.trials.length,2)
  assert.deepEqual(a.guard().blocked,[])
  assert.equal(a.guard().last.state,'unknown')
  a.apply(2)
  const result=a.guard()
  assert.deepEqual(result.blocked,[stopped])
  assert.equal(result.last.state,'regression')
  assert.deepEqual(result.last.failures,['duplicate-retry'])
  assert.equal(a.host.run('guard recheck '+stopped).kind,'error')
  assert.equal(a.host.run('preview Update two tables in SQLite.').kind,'success')
  const next=await a.regress()
  assert.equal(next.transform,standard)
  assert.equal(next.trials[1].blocked,true)
  assert.doesNotMatch(a.host.run('patch 2').text,/@@/)
  a.apply(1)
  assert.equal(a.guard().last.state,'passed')
  assert.deepEqual(a.guard().blocked,[stopped])
  assert.equal((await b.regress()).trials[1].blocked,false)
  assert.deepEqual(b.guard().blocked,[])
  a.host.close()
  const restart=open(a.root)
  restart.approve(bundle.replace(' --journal',''))
  assert.deepEqual(JSON.parse(restart.run('guard').text).blocked,[stopped])
  restart.close()
})

test('journal confirms the applied alternative after restart and treats legacy evidence as unknown',async t=>{
  const {home,project}=setup(t)
  const a=project('one')
  const {journalId}=await a.regress()
  a.apply(2)
  a.host.close()
  const host=open(a.root)
  host.approve(bundle)
  const dir=join(home,'blindspot-journal')
  const file=join(dir,readdirSync(dir,{recursive:true}).find(n=>n.endsWith(journalId+'.json')))
  const entry=JSON.parse(readFileSync(file,'utf8'))
  const {audit,...legacy}=entry
  writeFileSync(file,JSON.stringify(legacy))
  assert.equal(host.resume(journalId).recovery.guard.state,'unknown')
  assert.deepEqual(JSON.parse(host.run('guard').text).blocked,[])
  writeFileSync(file,JSON.stringify(entry))
  const row=host.resume(journalId)
  assert.equal(row.recovery.guard.transform,stopped)
  assert.equal(row.recovery.guard.state,'regression')
  assert.deepEqual(JSON.parse(host.run('guard').text).blocked,[stopped])
  host.close()
  const marker=join(dir,readdirSync(dir,{recursive:true}).find(n=>n.endsWith('.stop')))
  writeFileSync(marker,'{')
  const reopened=open(a.root)
  reopened.approve(bundle)
  await reopened.write(names[1],broken[1])
  const report=JSON.parse(reopened.run('results').text)
  assert(report.guard.verifyOnly)
  assert.equal(report.records.at(-1).status,'failed')
  assert.equal(report.records.at(-1).attempts,0)
  assert.doesNotMatch(reopened.run('patch').text,/@@/)
  reopened.close()
})

test('missing, flaky, preexisting or unrelated failures never trigger isolation',()=>{
  for(const run of [()=>null,()=>['rollback'],(_,m)=>m?['minor']:[]]){
    assert.equal(reproduce({},run).state,'unknown')
  }
  let i=0
  assert.equal(reproduce({},()=>[[],['duplicate'],[],[]][i++]).state,'unknown')
})

test('failed stop persistence stays blocked but permits a fresh verified recovery',t=>{
  const {home}=setup(t)
  const file=join(home,'label.js')
  writeFileSync(file,corrected)
  const scope={identity:'local',id:'label',file}
  const session=createSession(scope,'repair',true)
  session.journal=openJournal(session)
  const base=join(home,'blindspot-journal')
  const obstruction=join(base,readdirSync(base)[0],'guard-local')
  writeFileSync(obstruction,'unavailable')
  let fails=true
  const monitor=createMonitor((_,modified)=>modified&&fails?['slice-0']:[])
  const guard=monitor(session)
  guard.inspect([{transform:spread,control:null,hashes:[digest(corrected)]}])
  assert.equal(guard.verifyOnly,true)
  assert.deepEqual(guard.status().blocked,[spread])
  rmSync(obstruction)
  const next=createSession(scope,'repair',true)
  next.journal=openJournal(next)
  const retry=monitor(next)
  retry.load()
  assert.equal(retry.review(spread),undefined)
  fails=false
  const ticket=retry.review(spread)
  assert(ticket)
  assert.deepEqual(retry.status().blocked,[spread])
  assert(retry.review(spread,ticket))
  assert.deepEqual(retry.status().blocked,[])
})

test('recovery needs matching evidence, a clean repeat and a fresh confirmation',t=>{
  const {home}=setup(t)
  const file=join(home,'label.js')
  writeFileSync(file,corrected)
  const session=createSession({identity:'local',id:'label',file},'repair',true)
  let fails=true
  const monitor=createMonitor((_,modified)=>modified&&fails?['slice-0']:[])
  const guard=monitor(session)
  const pair={transform:spread,control:null,hashes:[digest(corrected)]}
  guard.inspect([pair])
  assert.deepEqual(guard.status().blocked,[spread])
  assert.equal(guard.review(spread),undefined)
  fails=false
  const ticket=guard.review(spread)
  assert(ticket)
  assert.deepEqual(guard.status().blocked,[spread])
  assert.equal(guard.review(fromArray,ticket),undefined)
  writeFileSync(file,'changed')
  assert.equal(guard.review(spread,ticket),undefined)
  writeFileSync(file,corrected)
  fails=true
  assert.equal(guard.review(spread,ticket),undefined)
  fails=false
  assert(guard.review(spread,ticket))
  assert.deepEqual(guard.status().blocked,[])
  assert.equal(guard.review(spread,ticket),undefined)
  const fault=createMonitor(()=>{throw Error('observer failed')})(session)
  fault.inspect([pair])
  assert(fault.verifyOnly)
  assert.equal(fault.status().last.state,'unknown')
})

test('guard recheck needs a fresh single-use approval and rechecks disk at confirmation',t=>{
  const {home}=setup(t)
  const file=join(home,'label.js')
  writeFileSync(file,corrected)
  const scope=scopeFor({workingDirectory:{get:()=>home,host:()=>undefined}},{session:{}},'label.js')
  const saved=createSession(scope,'repair')
  // Model an earlier stop after the checker has recovered.
  openJournal(saved).stop({scope:scope.id,transform:spread,control:null,hashes:[digest(corrected)],failures:['slice-0']})
  const host=open(home)
  t.after(host.close)
  host.approve()
  const blocked=()=>JSON.parse(host.run('guard').text).blocked
  const challenge=()=>host.run('guard recheck '+spread).text.match(/approve [a-f0-9]{8}/)[0]
  const stale=challenge()
  assert.deepEqual(blocked(),[spread])
  writeFileSync(file,'external')
  assert.equal(host.run(stale).kind,'error')
  assert.deepEqual(blocked(),[spread])
  writeFileSync(file,corrected)
  const fresh=challenge()
  assert.equal(host.run(fresh).kind,'success')
  assert.deepEqual(blocked(),[])
  assert.equal(host.run(fresh).kind,'error')
  const restarted=open(home)
  t.after(restarted.close)
  restarted.approve()
  assert.deepEqual(JSON.parse(restarted.run('guard').text).blocked,[])
})

test('stop approval expires at 60 seconds without clearing the persisted block',t=>{
  const {home}=setup(t)
  writeFileSync(join(home,'label.js'),corrected)
  const scope=scopeFor({workingDirectory:{get:()=>home,host:()=>undefined}},{session:{}},'label.js')
  const journal=openJournal(createSession(scope,'repair'))
  journal.stop({scope:scope.id,transform:spread,control:null,hashes:[digest(corrected)],failures:['slice-0']})
  const initial=projectStops(scope.identity)
  assert.equal(initial.length,1)
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  function start(){
    const host=open(home)
    t.after(host.close)
    host.approve()
    return host
  }
  const challenge=host=>host.run('guard recheck '+spread).text.match(/approve [a-f0-9]{8}/)[0]
  const blocked=host=>JSON.parse(host.run('guard').text).blocked
  const first=start()
  const expired=challenge(first)
  now+=60_000
  assert.equal(first.run(expired).kind,'error')
  assert.deepEqual(blocked(first),[spread])
  assert.deepEqual(projectStops(scope.identity),initial)
  first.close()

  const next=start()
  assert.deepEqual(blocked(next),[spread])
  const fresh=challenge(next)
  now+=59_999
  assert.equal(next.run(fresh).kind,'success')
  assert.deepEqual(blocked(next),[])
  assert.deepEqual(projectStops(scope.identity),[])
  next.close()
  assert.deepEqual(blocked(start()),[])
})

test('approval cannot release a replacement stop for the same file contents',t=>{
  const {home}=setup(t)
  writeFileSync(join(home,'label.js'),corrected)
  const scope=scopeFor({workingDirectory:{get:()=>home,host:()=>undefined}},{session:{}},'label.js')
  const journal=openJournal(createSession(scope,'repair'))
  const initial={scope:scope.id,transform:spread,control:null,hashes:[digest(corrected)],failures:['slice-0']}
  journal.stop(initial)
  const host=open(home)
  t.after(host.close)
  host.approve()
  const challenge=host.run('guard recheck '+spread).text.match(/approve [a-f0-9]{8}/)[0]
  journal.stop({...initial,failures:['slice-1']})
  assert.equal(host.run(challenge).kind,'error')
  assert.deepEqual(JSON.parse(host.run('guard').text).blocked,[spread])
  const [replacement]=projectStops(scope.identity)
  assert.deepEqual(replacement.failures,['slice-1'])
  journal.stop({...replacement,control:[1,0,1]})
  assert.throws(()=>journal.restore(replacement),/stale stop/)
  assert.deepEqual(projectStops(scope.identity)[0].control,[1,0,1])
})

test('a broken journal directory link disables proposals while an absent directory does not',t=>{
  const {home}=setup(t)
  const session=createSession({identity:'local',id:'label',file:join(home,'label.js')},'repair')
  const guard=createMonitor()(session)
  guard.load()
  assert.equal(guard.verifyOnly,false)
  symlinkSync(join(home,'unavailable'),join(home,'blindspot-journal'),'junction')
  guard.load()
  assert.equal(guard.verifyOnly,true)
  assert.deepEqual(guard.status().last,{state:'unknown',reason:'monitor-error'})
})

test('stop loading checks file counts before enabling proposals and accepts legacy replay metadata',async t=>{
  const {home}=setup(t)
  const scope=scopeFor({workingDirectory:{get:()=>home,host:()=>undefined}},{session:{}},'label.js')
  const journal=openJournal(createSession(scope,'repair'))
  const hash=digest(corrected)
  journal.stop({scope:scope.id,transform:spread,control:null,hashes:[hash],failures:['slice-0']})
  const dir=join(home,'blindspot-journal')
  const marker=join(dir,readdirSync(dir,{recursive:true}).find(name=>name.endsWith('.stop')))
  const {control,...legacy}=JSON.parse(readFileSync(marker,'utf8'))
  writeFileSync(marker,JSON.stringify(legacy))
  assert.deepEqual(projectStops(scope.identity)[0].hashes,[hash])
  for(const count of [0,2,3]){
    writeFileSync(marker,JSON.stringify({...legacy,hashes:Array(count).fill(hash)}))
    assert.throws(()=>projectStops(scope.identity),/invalid stop/)
  }
  const host=open(home)
  t.after(host.close)
  host.approve()
  await host.write()
  const {guard,records}=JSON.parse(host.run('results').text)
  assert.equal(guard.verifyOnly,true)
  assert.equal(records.at(-1).status,'failed')
  assert.equal(records.at(-1).attempts,0)
})

test('a truncated bundle stop must not be loaded as a single-file stop',async t=>{
  const {home,project}=setup(t)
  const a=project('bundle-count')
  await a.regress()
  a.apply(2)
  assert.deepEqual(a.guard().blocked,[stopped])
  const dir=join(home,'blindspot-journal')
  const marker=join(dir,readdirSync(dir,{recursive:true}).find(name=>name.endsWith('.stop')))
  const record=JSON.parse(readFileSync(marker,'utf8'))
  assert.equal(record.hashes.length,3)
  writeFileSync(marker,JSON.stringify({...record,hashes:record.hashes.slice(0,1)}))
  const restarted=open(a.root)
  t.after(restarted.close)
  restarted.approve(bundle)
  assert.equal(JSON.parse(restarted.run('guard').text).verifyOnly,true)
})
