import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

test('record refuses an occupied slot even with a fresh valid session',t=>{
  const root=mkdtempSync(join(tmpdir(),'blindspot-slot-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const cli=fileURLToPath(new URL('../eval/cli.mjs',import.meta.url))
  const batch=join(root,'batch')
  execFileSync(process.execPath,[cli,'prepare',batch])
  const {settings,slots:[slot]}=JSON.parse(readFileSync(join(batch,'manifest.json'),'utf8'))
  const input=join(root,'receipt.json')
  const args=[cli,'record',batch,slot.id,input]
  const receipt={session:'original',model:settings.model,dsh:settings.dsh,
    promptHash:slot.promptHash,seconds:1,status:'aborted'}
  writeFileSync(input,JSON.stringify(receipt))
  execFileSync(process.execPath,args)
  const folder=join(batch,'submissions')
  const file=join(folder,slot.id+'.json')
  const original=readFileSync(file)
  assert.equal(JSON.parse(original.toString()).session,'original')

  writeFileSync(input,JSON.stringify({...receipt,session:'other',seconds:2}))
  const retry=spawnSync(process.execPath,args,{encoding:'utf8'})
  assert.ifError(retry.error)
  assert.equal(retry.status,1)
  assert.match(retry.stderr,/EEXIST/)
  assert.deepEqual(readFileSync(file),original)
  assert.deepEqual(readdirSync(folder),[slot.id+'.json'])
})

test('invalid receipts never consume the slot or session before a valid record',t=>{
  const root=mkdtempSync(join(tmpdir(),'blindspot-validation-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const cli=fileURLToPath(new URL('../eval/cli.mjs',import.meta.url))
  const batch=join(root,'batch')
  execFileSync(process.execPath,[cli,'prepare',batch])
  const {settings,slots:[slot]}=JSON.parse(readFileSync(join(batch,'manifest.json'),'utf8'))
  const input=join(root,'receipt.json')
  const folder=join(batch,'submissions')
  const args=[cli,'record',batch,slot.id,input]
  const valid={session:'fresh',model:settings.model,dsh:settings.dsh,
    promptHash:slot.promptHash,seconds:0,status:'aborted'}
  for(const change of [
    {promptHash:'wrong'},{model:'other-model'},{dsh:'other-version'},
    {session:'   '},{session:42},{seconds:-1},{seconds:'0'},{status:'unknown'}
  ]){
    const label=JSON.stringify(change)
    writeFileSync(input,JSON.stringify({...valid,...change}))
    const result=spawnSync(process.execPath,args,{encoding:'utf8'})
    assert.ifError(result.error)
    assert.equal(result.status,1,label)
    assert.match(result.stderr,/Error: Invalid receipt/,label)
    assert.deepEqual(readdirSync(folder),[],label)
  }
  writeFileSync(input,JSON.stringify(valid))
  execFileSync(process.execPath,args)
  const saved=readFileSync(join(folder,slot.id+'.json'),'utf8')
  assert.deepEqual(JSON.parse(saved),valid)
})
