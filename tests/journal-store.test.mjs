import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {publishStop} from '../src/journal-store.mjs'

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
