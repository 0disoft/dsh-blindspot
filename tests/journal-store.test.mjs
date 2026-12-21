import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {publish,publishStop} from '../src/journal-store.mjs'

test('a stop becomes saved only after the final rename succeeds',t=>{
  const root=mkdtempSync(join(tmpdir(),'blindspot-stop-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const file=join(root,'guard.stop')
  const incident={transform:'text/slice@1',scope:'a'.repeat(64),control:null,
    hashes:['b'.repeat(64)],failures:['slice-0']}
  const original=structuredClone(incident)

  // The sibling temporary file can be written, but cannot replace a directory.
  mkdirSync(file)
  assert.throws(()=>publishStop(file,incident),{syscall:'rename'})
  assert.deepEqual(incident,original)
  assert.deepEqual(readdirSync(root),['guard.stop'])

  rmdirSync(file)
  publishStop(file,incident)
  assert.deepEqual(incident,{...original,saved:true})
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),{schema:1,...original,saved:true})
  assert.deepEqual(readdirSync(root),['guard.stop'])
})

test('a delayed close error after a successful sync cannot replace the last good record',t=>{
  const root=mkdtempSync(join(tmpdir(),'blindspot-close-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const file=join(root,'entry.json')
  publish(file,{generation:1})
  const original=readFileSync(file)
  const failure=Object.assign(Error('delayed write failure'),{code:'EIO'})
  const {fsyncSync,closeSync}=fs
  /** @type {number[]} */
  const synced=[]
  /** @type {number[]} */
  const closed=[]
  t.mock.method(fs,'fsyncSync',/** @param {number} fd */ fd=>{
    fsyncSync(fd)
    synced.push(fd)
  })
  t.mock.method(fs,'closeSync',/** @param {number} fd */ fd=>{
    closed.push(fd)
    closeSync(fd)
    throw failure
  })
  syncBuiltinESMExports()
  try{
    assert.throws(()=>publish(file,{generation:2}),error=>error===failure)
  }finally{
    t.mock.restoreAll()
    syncBuiltinESMExports()
  }
  assert.equal(synced.length,1)
  assert.deepEqual(closed,synced)
  assert.deepEqual(readFileSync(file),original)
  assert.deepEqual(readdirSync(root),['entry.json'])
  publish(file,{generation:3})
  assert.deepEqual(JSON.parse(readFileSync(file,'utf8')),{generation:3})
})
