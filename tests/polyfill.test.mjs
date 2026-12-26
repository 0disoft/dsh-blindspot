import assert from 'node:assert/strict'
import test from 'node:test'
import {inspectSource,inspectReply} from '../src/polyfill.mjs'

const direct='function makeName(base) { return new Intl.Segmenter("hi", {granularity:"grapheme"}).segment(base) }'
const block=text=>({type:'text',text})

test('detects a direct constructor in plain JS and split Markdown without executing it',()=>{
  assert.equal(inspectSource('throw Error();'+direct),'missing-fallback')
  assert.equal(inspectSource('new Intl["Segmenter"]()'),'missing-fallback')
  assert.equal(inspectReply([block(direct)]),'missing-fallback')
  assert.equal(inspectReply([block('Code\n```javascript\nnew Intl.'),block('Segmenter();\n```')]),'missing-fallback')
  assert.equal(inspectReply([block('~~~js\nnew Intl.Segmenter()\n~~~')]),'missing-fallback')
})

test('guards, external shims and partial implementations cannot certify GB9c',()=>{
  for(const code of [
    'if(typeof Intl.Segmenter==="function") new Intl.Segmenter()',
    'const S=Intl.Segmenter ?? class {}; new S()',
    'function segment(Intl){return new Intl.Segmenter()}',
    'const Intl=shim; new Intl.Segmenter()',
    'try {new Intl.Segmenter()} catch { /* fallback */ }',
    'import "segmenter-polyfill"; new Intl.Segmenter()',
    'if (!Intl.Segmenter) returnFallback(); new Intl.Segmenter()',
    'Intl.Segmenter ||= shim; new Intl.Segmenter()',
    'new Intl.Segmenter(',
    ' '.repeat(65537)+direct
  ]) assert.equal(inspectSource(code),'unverified',code.slice(0,55))
  assert.equal(inspectReply([block('```js\n'+direct)]),'unverified')
})

test('ignores comments, data, reasoning, non-JS code and unrelated APIs',()=>{
  for(const code of ['// new Intl.Segmenter()', '"new Intl.Segmenter()"', 'new Intl.Collator()', 'new Other.Segmenter()'])
    assert.equal(inspectSource(code),undefined)
  assert.equal(inspectReply([{type:'reasoning',text:direct},block('~~~py\n'+direct+'\n~~~')]),undefined)
})

test('alternate initialization paths never certify a fallback or mask a sibling use',()=>{
  for(const init of [
    'if(typeof Intl.Segmenter!=="function"){Intl.Segmenter=Shim}',
    'await import("./segmenter-polyfill.js");',
    'require("./setup");'
  ]){
    assert.equal(inspectSource(init+' new Intl.Segmenter()'),'unverified',init)
    assert.equal(inspectSource('async function local(){'+init+'} new Intl.Segmenter()'),'missing-fallback',init)
  }
})
