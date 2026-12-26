import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {bundleScope} from '../src/bundle.mjs'
import {scopeFor} from '../src/verify.mjs'

test('bundle members share directory checks only within one scope resolution',t=>{
  const root=fs.mkdtempSync(join(tmpdir(),'blindspot-scope-'))
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
  const src=join(root,'src'),dir=join(src,'checkout')
  fs.mkdirSync(dir,{recursive:true})
  const names=['ui','store','state'].map(n=>'src/checkout/'+n+'.mjs')
  for(const name of names)fs.writeFileSync(join(root,name),'')
  let reads=0
  const ctx={workingDirectory:{get:()=>{reads++;return root},host:()=>undefined}}
  const agent={session:{}}
  const expected=names.map(name=>scopeFor(ctx,agent,name))
  reads=0
  const stat=fs.lstatSync,paths=[]
  t.mock.method(fs,'lstatSync',(path,...args)=>{
    paths.push(path)
    return stat(path,...args)
  })
  syncBuiltinESMExports()
  try{
    assert.deepEqual(bundleScope(ctx,agent,names).files,expected)
    assert.equal(reads,1)
    for(const path of [root,src,dir,...expected.map(f=>f.file)])
      assert.equal(paths.filter(p=>p===path).length,1,path)
  }finally{
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
  const moved=join(src,'moved')
  fs.renameSync(dir,moved)
  fs.symlinkSync(moved,dir,'junction')
  assert.throws(()=>bundleScope(ctx,agent,names,false),/unsafe parent/)
  assert.equal(reads,2)
})
