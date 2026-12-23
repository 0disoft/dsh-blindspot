import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {languages,translate} from '../src/i18n.mjs'
import {compatible} from '../src/host/dsh.mjs'
import meta from '../rules/manifest.json' with {type:'json'}
import pkg from '../package.json' with {type:'json'}
import core from '../rules/core.json' with {type:'json'}
import cases from '../evidence/rule-cases.json' with {type:'json'}

test('DSH can resolve the package, icon and localized plugin card without evaluating the entry',()=>{
  const resource=key=>new URL(import.meta.resolve(pkg.name+'/'+key))
  assert.equal(resource('package.json').href,new URL('../package.json',import.meta.url).href)
  assert.equal(resource('icon').href,new URL('../'+pkg.icon,import.meta.url).href)
  const icon=readFileSync(resource('icon'))
  assert(icon.length<=256*1024)
  assert.match(icon.toString(),/^<svg\s/)
  assert.doesNotMatch(icon.toString(),/<script|<foreignObject|\bhref\s*=/i)
  for(const lang of languages){
    const data=JSON.parse(readFileSync(resource('locale/'+lang+'.json')))
    assert.deepEqual(data.meta,translate(lang).meta)
    assert.equal(data.meta.title,'Blindspot')
    assert(data.meta.description.includes('DSH'))
    assert(!data.meta.description.includes('Flash'))
  }
  assert.equal(pkg.description,translate('en').meta.description)
})

test('registration checks package and rule integrity independently of the evaluation host',()=>{
  assert(compatible())
  assert.equal(Object.hasOwn(pkg.engines,'dsh'),false)
  for(const host of ['0.3.0-rc.5','0.3.0','0.4.0-beta.1','1.0.0'])assert(compatible({...meta,host}))
  assert.equal(meta.plugin,pkg.version)
  for(const diff of [{schema:2},{catalogSchema:0},{plugin:'0.0.1'},{host:''},{host:null},
    {target:null},{target:{...meta.target,provider:'other'}},{target:{...meta.target,model:'other'}}])
    assert(!compatible({...meta,...diff}))
})

test('runtime catalog excludes research cases and answer keys',()=>{
  assert.deepEqual(core.rules.map(r=>r.id).sort(),Object.keys(cases).sort())
  for(const rule of core.rules){
    assert(!Object.hasOwn(rule,'examples'))
    assert(!Object.hasOwn(rule,'evidence'))
  }
  assert(!pkg.files.some(s=>/^(tests|evidence|eval|bench|tools|replay)\//.test(s)))
  assert(pkg.files.includes('rules/manifest.json'))
  assert(pkg.files.includes('rules/core.json'))
})
