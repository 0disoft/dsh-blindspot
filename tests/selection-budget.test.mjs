import test from 'node:test'
import assert from 'node:assert/strict'
import {translate} from '../src/i18n.mjs'
import {planTask} from '../src/select.mjs'
import {explain} from '../src/render.mjs'

test('the second reminder fits at 256 Unicode code points and is excluded at 257',()=>{
  const messages=translate('en')
  const original=messages.atomicText
  const plan=()=>planTask('Scan and delete files. Update two tables in SQLite.',undefined,'en')
  const expected=()=>`## ${messages.title}\n\n- ${messages.missingText}\n- ${messages.atomicText}\n`
  const padding=256-Array.from(expected()).length
  assert(padding>0)
  try{
    messages.atomicText=original+'🚀'.repeat(padding)
    const exact=explain(plan(),'en')
    assert.equal(exact.text,expected())
    assert.deepEqual(exact.diagnostics.selected,['missing','atomic'])
    assert.deepEqual(exact.diagnostics.excluded,[])
    assert.equal(exact.diagnostics.chars,256)
    assert.equal(exact.diagnostics.bytes,Buffer.byteLength(expected(),'utf8'))
    assert(exact.diagnostics.bytes>256)

    messages.atomicText+='x'
    assert.equal(Array.from(expected()).length,257)
    const over=explain(plan(),'en')
    assert.deepEqual(over.diagnostics.selected,['missing'])
    assert.deepEqual(over.diagnostics.excluded,[{id:'atomic',reason:'length',detail:messages.length}])
    assert.equal(over.text,`## ${messages.title}\n\n- ${messages.missingText}\n`)
  }finally{
    messages.atomicText=original
  }
})
