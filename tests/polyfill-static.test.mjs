import assert from 'node:assert/strict'
import test from 'node:test'
import {inspectSource,inspectReply} from '../src/polyfill.mjs'

test('static block Intl bindings do not shadow global constructors outside the block',()=>{
  for(const kind of ['const','let','var']){
    const local=kind+' Intl = {Segmenter: class {}};'
    const direct='new Intl.Segmenter()'
    const source='class A {static {'+local+'}} '+direct
    assert.equal(inspectSource(source),'missing-fallback')
    assert.equal(inspectReply([{type:'text',text:source}]),'missing-fallback')
    assert.equal(inspectSource('class A {static {'+local+direct+'}}'),'unverified')
    assert.equal(inspectSource('class A {static {'+local+direct+'} static {'+direct+'}}'),'missing-fallback')
  }
})
