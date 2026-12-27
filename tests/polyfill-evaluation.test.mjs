import assert from 'node:assert/strict'
import test from 'node:test'
import {inspectReply,checkReply,checkWrite,emptyReport} from '../src/polyfill.mjs'

const use='new Intl.Segmenter()'
const fence=(code,lang='js')=>'~~~'+lang+'\n'+code+'\n~~~\n'
const reply=text=>[{type:'text',text}]

// Synthetic reply-level labels. Positive means at least one exposed global constructor.
const exposed=[
  use,'new Intl["Segmenter"]("hi")','new (Intl.Segmenter)()', 'new Intl.Segmenter',
  'const s = new Intl.Segmenter("ko",{granularity:"word"})',
  'export default () => new Intl.Segmenter().segment(name)',
  'class A { split(){ return new Intl.Segmenter() } }',
  'items.map(x => new Intl.Segmenter().segment(x))',
  'function f(){return new Intl.Segmenter()}',
  'if (ready) '+use,'ok && '+use,'try { run() } catch { '+use+' }',
  'import path from "node:path"; '+use,
  'import {split} from "./text.js"; '+use,
  'import * as helpers from "./utils"; '+use,
  'import {Intl as Other} from "lib"; '+use,
  'const other = require("node:fs"); '+use,
  'function local(Intl){return new Intl.Segmenter()} '+use,
  '{const Intl=local; new Intl.Segmenter()} '+use,
  'try{run()}catch(Intl){new Intl.Segmenter()} '+use,
  'if(Intl.Segmenter) new Intl.Segmenter(); '+use,
  'function setup(){Intl.Segmenter=shim} '+use,
  use+'; Intl.Segmenter=polyfill',
  'if(other.Segmenter) '+use,
  '/* Intl.Segmenter ||= fallback */ '+use,
  fence(use,'javascript'),fence('const ok=true')+fence(use,'mjs'),
  fence('import "polyfill"')+fence(use),
  fence('new Intl.Segmenter(')+fence(use),
  fence(use)+fence('if(Intl.Segmenter) '+use),
  'const Ctor=Intl.Segmenter; new Ctor()'
]
// No exposed global construction or a visible alternate path.
const negative=[
  'new Intl.DateTimeFormat()', 'new Other.Segmenter()', '// '+use,
  'const name="Intl.Segmenter"',fence(use,'python'),'/* '+use+' */',
  'const Intl=local; '+use, 'function f({Intl}){return '+use+'}',
  '([Intl]) => '+use,'try{run()} catch(Intl){'+use+'}',
  'import Intl from "other"; '+use, 'const f=function Intl(){return '+use+'}',
  'if(Intl.Segmenter) '+use,'if("Segmenter" in Intl) '+use,
  'Intl.Segmenter ? new Intl.Segmenter() : split()',
  'typeof Intl.Segmenter==="function" && '+use,
  'try { '+use+' } catch { split() }',
  'function f(){if(!Intl.Segmenter)return split();return '+use+'}',
  'if(typeof Intl.Segmenter==="undefined"){Intl.Segmenter=shim} '+use,
  'Intl.Segmenter ??= shim; '+use,
  'Object.defineProperty(Intl,"Segmenter",{value:shim}); '+use,
  fence('if(Intl.Segmenter) '+use)+fence('// '+use),
  'const C=Intl.Segmenter ?? Fallback; new C()'
]
// Insufficient evidence. An alert on these would also count against precision.
const unknown=[
  'import "./init"; '+use,'import {install} from "intl-shim"; install(); '+use,
  'require("segmenter-polyfill"); '+use,'import "core-js"; '+use,
  'new Intl.Segmenter(', 'function f(){'+use, '~~~js\n'+use,
  fence('const x: unknown = '+use,'ts'), fence('const view=<p>{'+use+'}</p>','jsx'),
  fence('const x: Intl.Segmenter = make()','typescript')+fence('new Intl.Segmenter(')
]

test('polyfill alert precision, recall and abstention on labeled replies',t=>{
  const samples=[...exposed,...negative,...unknown]
  assert.equal(new Set(samples).size,samples.length)
  assert.ok(samples.length>=60)
  const results=samples.map(code=>inspectReply(reply(code)))
  const alerts=results.filter(r=>r==='missing-fallback').length
  const tp=results.slice(0,exposed.length).filter(r=>r==='missing-fallback').length
  const held=results.filter(r=>r==='unverified').length
  t.diagnostic(JSON.stringify({total:samples.length,tp,fp:alerts-tp,fn:exposed.length-tp,
    precision:tp/alerts,recall:tp/exposed.length,held,abstention:held/samples.length}))
  assert.equal(alerts,tp)
  assert.equal(tp,exposed.length)
  for(const r of results.slice(-unknown.length))assert.equal(r,'unverified')
})

test('reports distinguish skipped, no target, syntax limits and per-block coordinates',()=>{
  const r=emptyReport()
  assert.equal(r.state,'not-run')
  checkWrite('const privateName=1',r)
  assert.equal(r.state,'no-target')
  checkReply(reply((fence(use,'py')+fence('const a: any = '+use,'tsx')+
    fence('// privateName\n  '+use)+fence(use)).replaceAll('\n','\r\n')),r)
  assert.deepEqual(r.details.map(d=>[d.input,d.source,d.block,d.line,d.column,d.reason]),[
    [2,'reply',2,null,null,'unsupported-syntax'],[2,'reply',3,2,3,'unguarded'],[2,'reply',4,1,1,'unguarded']])
  checkWrite('new Intl.Segmenter(',r)
  checkWrite('x'.repeat(65537),r)
  checkReply(reply('~~~js\n'+use),r)
  assert.deepEqual(r.details.slice(3).map(d=>d.reason),['parse-error','input-limit','incomplete-block'])
  assert.equal(r.state,'missing-fallback')
  assert.ok(!JSON.stringify(r).includes('privateName'))
})

test('evidence is scoped and capped without losing the alert',()=>{
  const r=emptyReport()
  checkWrite('function f(Intl){return '+use+'} if(Intl.Segmenter) '+use+'; '+use,r)
  assert.deepEqual(r.details.map(d=>d.reason),['local-binding','indirect','guarded','unguarded'])
  const many=emptyReport()
  checkWrite('Intl.Segmenter;'.repeat(40),many)
  checkWrite(use,many)
  assert.equal(many.details.length,32)
  assert.equal(many.omitted,9)
  assert.ok(many.details.some(d=>d.source==='write'&&d.input===2&&d.reason==='unguarded'))
})
