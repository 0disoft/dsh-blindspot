import test from 'node:test'
import assert from 'node:assert/strict'
import {validateCatalog} from '../tools/catalog.mjs'
import core from '../rules/core.json' with {type:'json'}
import {languages,translate} from '../src/i18n.mjs'
import {render} from '../src/render.mjs'
import {MAX_CHARS} from '../src/select.mjs'

test('catalog rejects broken references, policy, vocabulary and missing translations',()=>{
  validateCatalog()
  for(const change of [
    c=>c.rules[0].id=c.rules[1].id,
    c=>c.rules[1].priority=c.rules[0].priority,
    c=>c.rules[1].require.push('undefinedSignal'),
    c=>c.rules[1].exclude.push('db'),
    c=>c.rules[1].exclude.push('undefinedSignal'),
    c=>c.rules[1].conflicts=['ghost'],
    c=>c.rules[1].instruction='missingText',
    c=>delete c.vocabulary.writeWords,
    c=>c.signals.effect.push(' ')
  ]){
    const catalog=structuredClone(core)
    change(catalog)
    assert.throws(()=>validateCatalog(catalog))
  }
  for(const key of ['atomic','textText','previewOnly','negated'])
    assert.throws(()=>validateCatalog(core,l=>l==='ko'?{...translate(l),[key]:''}:translate(l)))
})

for(const lang of languages)test(lang+' exact localized content and code point limit for every single and pair',()=>{
  const t=translate(lang)
  for(const a of core.rules)for(const b of [null,...core.rules]){
    if(a===b)continue
    const group=b?[a,b]:[a]
    const result=render(group,lang)
    assert.equal(result,'## '+t.title+'\n\n'+group.map(r=>'- '+t[r.id+'Text']+'\n').join(''))
    assert([...result].length<=MAX_CHARS)
  }
})
