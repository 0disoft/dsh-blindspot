import test from 'node:test'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,mkdirSync,existsSync,readdirSync,rmSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {open,single,bundle,names,broken} from './journal-fixture.mjs'
import {publish} from '../src/journal-store.mjs'
import {openJournal,projectStops} from '../src/journal.mjs'
import {original,corrected,scopeFor,createSession,digest} from '../src/verify.mjs'

function setup(t){
  const home=mkdtempSync(join(tmpdir(),'blindspot-journal-'))
  const root=join(home,'project'),dir=join(home,'blindspot-journal')
  mkdirSync(root)
  const prior=process.env.DSH_HOME
  process.env.DSH_HOME=home
  t.after(()=>{
    if(prior===undefined)delete process.env.DSH_HOME
    else process.env.DSH_HOME=prior
    rmSync(home,{recursive:true,force:true})
  })
  function crash(kind,i,when){
    const child=spawnSync(process.execPath,[fileURLToPath(new URL('./journal-child.mjs',import.meta.url)),
      root,kind,String(i),when],{encoding:'utf8',timeout:15000})
    assert.ifError(child.error)
    assert.notEqual(child.status,0)
    assert.equal(child.stderr,'')
    assert.equal(readFileSync(join(root,'checkpoint'),'utf8'),when)
  }
  return {home,root,dir,crash}
}

test('sync and close failures preserve both causes and leave the prior journal intact',t=>{
  const {root}=setup(t)
  const file=join(root,'entry.json')
  publish(file,{schema:1})
  const syncError=Error('sync failed')
  const closeError=Error('close failed')
  const close=fs.closeSync
  let closes=0
  t.mock.method(fs,'fsyncSync',()=>{throw syncError})
  t.mock.method(fs,'closeSync',fd=>{
    closes++
    close(fd)
    throw closeError
  })
  syncBuiltinESMExports()
  try{
    assert.throws(()=>publish(file,{schema:2}),error=>{
      assert(error instanceof AggregateError)
      assert.equal(error.cause,syncError)
      assert.deepEqual(error.errors,[syncError,closeError])
      return true
    })
  }finally{
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
  assert.equal(closes,1)
  assert.deepEqual(readdirSync(root),['entry.json'])
  assert.equal(readFileSync(file,'utf8'),'{"schema":1}')
})

test('failed publication cleans only its own temporary file and preserves the original error',t=>{
  const {root}=setup(t)
  const file=join(root,'entry.json')
  const other=join(root,'entry.json.other.tmp')
  writeFileSync(other,'pending')
  mkdirSync(file)
  assert.throws(()=>publish(file,{schema:1}),{syscall:'rename'})
  assert.deepEqual(readdirSync(root).sort(),['entry.json','entry.json.other.tmp'])
  rmSync(file,{recursive:true})
  publish(file,{schema:1})
  const failure=Error('serialization failed')
  assert.throws(()=>publish(file,{toJSON(){throw failure}}),error=>error===failure)
  assert.equal(readFileSync(file,'utf8'),'{"schema":1}')
  assert.equal(readFileSync(other,'utf8'),'pending')
  assert.deepEqual(readdirSync(root).sort(),['entry.json','entry.json.other.tmp'])
  publish(file,{schema:2})
  assert.equal(readFileSync(file,'utf8'),'{"schema":2}')
})

for(const when of ['before','after']){
  test('forced stop '+when+' single host write without a completion event',t=>{
    const {root,crash}=setup(t)
    crash('single',0,when)
    const host=open(root)
    assert.equal(host.run('journal list').kind,'error')
    host.approve()
    const [entry]=host.list()
    assert.equal(entry.kind,'write')
    const row=host.resume(entry.id)
    assert.equal(row.recovery.state,when==='before'?'unapplied':'applied')
    assert.equal(row.status,when==='before'?'unverified':'failed')
    assert.equal(existsSync(join(root,'label.js')),when==='after')
    assert.doesNotMatch(host.run('patch').text,/@@/)
    host.close()
  })
  test('forced stop '+when+' applying the proposed single-file change',t=>{
    const {root,crash}=setup(t)
    crash('single-patch',0,when)
    const host=open(root)
    host.approve()
    const [entry]=host.list()
    assert.equal(entry.state,when==='before'?'unapplied':'applied')
    const row=host.resume(entry.id)
    assert.equal(row.status,when==='before'?'proposed':'passed')
    assert.equal(host.run('patch').text.includes('@@'),when==='before')
    host.close()
  })
  for(const index of [0,1])test('forced stop '+when+' journal publication '+index,t=>{
    const {root,crash}=setup(t)
    crash('publish',index,when)
    const host=open(root)
    host.approve()
    const entries=host.list()
    if(index===0&&when==='before')assert.deepEqual(entries,[])
    else{
      assert.equal(entries.length,1)
      assert.equal(entries[0].kind,index===1&&when==='after'?'patch':'write')
      assert.equal(host.resume(entries[0].id).status,index===0?'unverified':when==='after'?'proposed':'failed')
    }
    host.close()
  })
  for(const kind of ['write','patch'])for(const i of [0,1,2]){
    test('forced stop '+when+' bundle '+kind+' '+i,t=>{
      const {root,crash}=setup(t)
      crash(kind,i,when)
      const host=open(root)
      host.approve(bundle)
      const entries=host.list().filter(entry=>entry.kind===kind)
      assert.equal(entries.length,kind==='write'?i+1:1)
      const rows=entries.map(e=>host.resume(e.id))
      const count=i+Number(when==='after')
      if(kind==='write'){
        assert(rows.some(r=>r.recovery.state===(when==='before'?'unapplied':'applied')))
        assert(rows.every(r=>!['proposed','passed'].includes(r.status)))
      }else{
        const [row]=rows
        assert.equal(row.recovery.state,count===0?'unapplied':count===3?'applied':'mixed')
        assert.equal(row.status,count===0?'proposed':count===3?'passed':'held')
        assert.equal(host.run('patch').text.includes('@@'),count===0)
      }
      assert.equal(host.list().length,kind==='write'?i+1:3)
      host.close()
    })
  }
}

test('opt-in, no backfill, metadata only, policy binding, off and explicit resolution',async t=>{
  const {dir,root}=setup(t)
  const host=open(root)
  host.approve('on repair label.js')
  await host.write()
  assert(!existsSync(dir))
  host.approve()
  assert.deepEqual(host.list(),[])
  await host.write('label.js',corrected)
  await host.write()
  const entry=host.list().find(e=>e.kind==='patch')
  const json=readdirSync(dir,{recursive:true}).filter(n=>n.endsWith('.json'))
  for(const name of json){
    const data=readFileSync(join(dir,name),'utf8')
    assert.doesNotMatch(data,/label\.js|truncateLabel|approve|token|owner|session|project/)
  }
  host.run('journal off')
  assert.equal(host.run('journal list').kind,'error')
  await host.write('label.js',corrected)
  assert.deepEqual(readdirSync(dir,{recursive:true}).filter(n=>n.endsWith('.json')),json)
  host.approve('on repair label.js --compare --journal')
  assert.equal(host.resume(entry.id).reason,'journal-policy')
  assert.equal(host.run('journal resolve '+entry.id).kind,'error')
  host.approve()
  assert.equal(host.resume(entry.id).recovery.state,'applied')
  assert.doesNotMatch(host.run('patch').text,/@@/)
  writeFileSync(join(root,'label.js'),original)
  assert.equal(host.resume(entry.id).status,'proposed')
  assert.match(host.run('patch').text,/@@/)
  writeFileSync(join(root,'label.js'),'external')
  assert.equal(host.resume(entry.id).reason,'journal-external')
  assert.doesNotMatch(host.run('patch').text,/@@/)
  assert.equal(host.run('journal resolve '+entry.id).kind,'success')
  assert.equal(host.list().length,1)
  assert.equal(readFileSync(join(root,'label.js'),'utf8'),'external')
  host.close()
})

test('invalid journals and a foreign bundle change never produce a patch',async t=>{
  const {root,dir}=setup(t)
  const host=open(root)
  host.approve(bundle)
  for(const [i,name] of names.entries())await host.write(name,broken[i])
  const {id}=host.list().find(e=>e.kind==='patch')
  writeFileSync(join(root,names[1]),'external')
  assert.equal(host.resume(id).reason,'journal-external')
  const file=join(dir,readdirSync(dir,{recursive:true}).find(n=>n.endsWith(id+'.json')))
  writeFileSync(file,'{')
  assert.equal(host.run('journal resume '+id).kind,'error')
  assert.equal(host.run('journal resolve '+id).kind,'error')
  assert.equal(host.run('journal resolve ../bad').kind,'error')
  assert(existsSync(file))
  assert.doesNotMatch(host.run('patch').text,/@@/)
  host.close()
})

test('journal and stop reads reject growth after descriptor validation',t=>{
  const {root,dir}=setup(t)
  const scope=scopeFor({workingDirectory:{get:()=>root,host:()=>undefined}},{session:{}},'label.js')
  const journal=openJournal(createSession(scope,'repair'))
  const hashes=[digest(corrected)]
  const id=journal.start(['absent'],hashes)
  journal.stop({scope:scope.id,transform:'text/array-slice@1',control:null,hashes,failures:['slice-0']})
  const names=readdirSync(dir,{recursive:true})
  const file=join(dir,names.find(n=>n.endsWith(id+'.json')))
  const stop=join(dir,names.find(n=>n.endsWith('.stop')))
  assert.equal(journal.list()[0].kind,'write')
  assert.equal(projectStops(scope.identity).length,1)
  const stat=fs.fstatSync
  let target=file
  t.mock.method(fs,'fstatSync',fd=>{
    const info=stat(fd)
    fs.appendFileSync(target,' '.repeat(4096))
    return info
  })
  syncBuiltinESMExports()
  try{
    assert.equal(journal.list()[0].kind,'invalid')
    target=stop
    assert.throws(()=>projectStops(scope.identity),/changed stop/)
  }finally{
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
})

test('a failed patch publication revokes the proposal but preserves the recoverable write',async t=>{
  const {root}=setup(t)
  const host=open(root)
  t.after(host.close)
  host.approve()
  let written=false,failures=0
  const rename=fs.renameSync
  t.mock.method(fs,'renameSync',(from,to)=>{
    if(written&&to.endsWith('.json')){
      failures++
      throw Object.assign(Error('publication failed'),{code:'EIO'})
    }
    return rename(from,to)
  })
  syncBuiltinESMExports()
  try{
    await host.write('label.js',original,phase=>{written=phase==='after'})
  }finally{
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
  assert.equal(failures,1)
  const last=JSON.parse(host.run('results').text).records.at(-1)
  assert.equal(last.status,'held')
  assert.equal(last.reason,'journal-error')
  assert.doesNotMatch(host.run('patch').text,/@@/)
  assert.equal(readFileSync(join(root,'label.js'),'utf8'),original)
  const entries=host.list()
  assert.equal(entries.length,1)
  assert.equal(entries[0].kind,'write')
  assert.equal(entries[0].state,'applied')
  const restarted=open(root)
  t.after(restarted.close)
  restarted.approve()
  const recovered=restarted.resume(entries[0].id)
  assert.equal(recovered.recovery.state,'applied')
  assert.equal(recovered.status,'failed')
  assert.doesNotMatch(restarted.run('patch').text,/@@/)
  await restarted.write('label.js',corrected)
  await restarted.write()
  assert.match(restarted.run('patch').text,/@@/)
})

test('64 pending entries hold verification without blocking host writes until one is resolved',async t=>{
  const {root}=setup(t)
  const scope=scopeFor({workingDirectory:{get:()=>root,host:()=>undefined}},{session:{}},'label.js')
  const journal=openJournal(createSession(scope,'repair'))
  const ids=new Set()
  for(let i=0;i<63;i++)ids.add(journal.start(['absent'],[digest(corrected)]))
  const host=open(root)
  t.after(host.close)
  host.approve()
  const last=()=>JSON.parse(host.run('results').text).records.at(-1)
  await host.write('label.js',corrected)
  const accepted=last()
  assert.equal(accepted.status,'passed')
  assert.ok(accepted.journalId)
  ids.add(accepted.journalId)
  assert.equal(ids.size,64)
  await host.write()
  assert.equal(readFileSync(scope.file,'utf8'),original)
  assert.equal(last().status,'held')
  assert.equal(last().reason,'journal-error')
  assert.doesNotMatch(host.run('patch').text,/@@/)
  const full=host.list()
  assert.equal(full.length,64)
  assert.deepEqual(new Set(full.map(entry=>entry.id)),ids)
  assert.ok(full.every(entry=>entry.kind==='write'&&entry.compatible))
  assert.equal(host.run('journal resolve '+accepted.journalId).kind,'success')
  ids.delete(accepted.journalId)
  assert.equal(host.list().length,63)
  writeFileSync(scope.file,corrected)
  await host.write()
  const resumed=last()
  assert.equal(resumed.status,'proposed')
  assert.ok(resumed.journalId)
  assert.notEqual(resumed.journalId,accepted.journalId)
  assert.match(host.run('patch').text,/@@/)
  const entries=host.list()
  assert.equal(entries.length,64)
  assert.deepEqual(entries.filter(e=>e.kind==='patch').map(e=>e.id),[resumed.journalId])
  assert.deepEqual(new Set(entries.filter(e=>e.kind==='write').map(e=>e.id)),ids)
})

test('recovery requires the original candidate order paired with the audit entries',async t=>{
  const {root,dir}=setup(t)
  const host=open(root)
  t.after(host.close)
  host.approve('on repair label.js --compare --journal')
  await host.write()
  const row=JSON.parse(host.run('results').text).records.at(-1)
  const path=join(dir,readdirSync(dir,{recursive:true}).find(n=>n.endsWith(row.journalId+'.json')))
  const entry=JSON.parse(readFileSync(path,'utf8'))
  assert.equal(entry.targets.length,2)
  assert.deepEqual(entry.targets,row.trials.map(trial=>[trial.candidate]))
  assert.deepEqual(entry.audit,row.trials.map(trial=>({transform:trial.transform,control:null})))
  writeFileSync(path,JSON.stringify({...entry,targets:[...entry.targets].reverse()}))
  assert.equal(host.resume(row.journalId).reason,'journal-mismatch')
  assert.doesNotMatch(host.run('patch 1').text,/@@/)
  writeFileSync(path,JSON.stringify(entry))
  assert.equal(host.resume(row.journalId).status,'proposed')
  assert.match(host.run('patch 1').text,/@@/)
})
