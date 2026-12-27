import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {checkReply,checkWrite,emptyReport,inspectSource} from '../src/polyfill.mjs'

const declaration='const Ctor=Intl.Segmenter;'
const use='new Ctor()'

test('report the actual constructor location once on both input paths',()=>{
  const snippet=declaration+'\r\n  '+use+'; '+use
  const report=emptyReport()
  checkWrite(snippet,report)
  checkReply([{type:'text',text:'~~~js\n'+snippet+'\n~~~'}],report)
  assert.deepEqual(report.details.map(d=>[d.input,d.source,d.reason,d.line,d.column]),[
    [1,'write','unguarded',2,3],[1,'write','unguarded',2,15],
    [2,'reply','unguarded',2,3],[2,'reply','unguarded',2,15]
  ])
  assert.ok(!JSON.stringify(report).includes('Ctor'))
  for(const code of ['const Ctor=Intl["Segmenter"]; '+use,
    'function run(){'+declaration+use+'}', 'class A {static {'+declaration+use+'}}',
    '{'+declaration+use+'} {const Ctor=Fallback;new Ctor()}'])
    assert.equal(inspectSource(code),'missing-fallback',code)
})

test('aliases stay uncertain across guards, binding changes, transfers and scope boundaries',()=>{
  for(const code of [use+';'+declaration, 'let Ctor=Intl.Segmenter;'+use,
    declaration+'Ctor=Fallback;'+use,declaration+'if(Ctor)'+use,
    declaration+'Ctor && '+use, declaration+'register(Ctor);'+use,
    declaration+'try{'+use+'}catch{}',declaration+'function run(Ctor){'+use+'}',
    declaration+'{const Ctor=Fallback;'+use+'}',declaration+'function f(){'+use+'}',
    'const Ctor=Intl.Segmenter??Fallback;'+use, 'const Ctor=Intl?.Segmenter;'+use,
    'import "shim";'+declaration+use, 'function run(Intl){'+declaration+use+'}',
    'Intl.Segmenter ||= fallback;'+declaration+use, declaration+'const Other=Ctor;new Other()'])
    assert.equal(inspectSource(code),'unverified',code)
})

test('a possible initializer affects only later uses in its own scope',()=>{
  const call='configure(options, Intl);'
  assert.equal(inspectSource(call+declaration+use),'unverified')
  assert.equal(inspectSource(declaration+use+';'+call),'missing-fallback')
  assert.equal(inspectSource('function init(){'+call+'}'+declaration+use),'missing-fallback')
})

test('alias analysis preserves the UTF-16 and evidence limits',()=>{
  const code=declaration+use
  const exact='😀'.repeat(32700)
  const source=('/*'+exact+'*/').padEnd(65536-code.length)+code
  assert.equal(inspectSource(source),'missing-fallback')
  assert.equal(inspectSource(source+' '),'unverified')
  const report=emptyReport()
  checkWrite(declaration+(use+';').repeat(34),report)
  assert.equal(report.details.length,32)
  assert.equal(report.omitted,2)
  assert.ok(report.details.every(d=>d.reason==='unguarded'))
})

for(const [file,total,positives,hash] of [
  ['segmenter-holdout',30,9,'7c1e67eb094a4b6aa72341a85c010b16f717a618c13e4ecf4a1148c2b8649977'],
  ['segmenter-confirmation',20,8,'f88c66658981471f6aa5126d203381aa02f5ef74af774a5a0e977d25d3c4bacd']
])test('frozen independent reviewer sample '+file,t=>{
  const data=readFileSync(new URL('../eval/'+file+'.json',import.meta.url),'utf8').replaceAll('\r\n','\n')
  assert.equal(createHash('sha256').update(data).digest('hex'),hash)
  const cases=JSON.parse(data)
  assert.equal(cases.length,total)
  assert.equal(new Set(cases.map(c=>c.code)).size,total)
  let tp=0,fp=0,held=0,positive=0
  for(const {code,label} of cases){
    const r=emptyReport()
    checkReply([{type:'text',text:code}],r)
    if(label==='positive')positive++
    if(r.state==='missing-fallback')label==='positive'?tp++:fp++
    if(r.state==='unverified')held++
  }
  t.diagnostic(JSON.stringify({tp,fp,positive,held,precision:tp/(tp+fp),recall:tp/positive,abstention:held/cases.length}))
  assert.equal(positive,positives)
  assert.equal(fp,0)
  assert.equal(tp,positive)
})
