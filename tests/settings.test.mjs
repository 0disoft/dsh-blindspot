import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import plugin from '../src/index.mjs'
import {languages,translate} from '../src/i18n.mjs'

test('DSH settings register localized controls for every default rule',()=>{
  const defaults=plugin.Config({})
  assert.equal(defaults.autoHints.get(),true)
  assert.equal(defaults.extendedChecks.get(),true)
  assert.equal(defaults.staleChecks.get(),false)
  assert.equal(plugin.Config({staleChecks:true}).staleChecks.get(),true)
  assert.equal(defaults.language.get(),'auto')
  assert.equal(plugin.Config({rules:[]}).rules.get().length,0)
  let component,copy,slot
  const window={__ModuleLoader__:{load({id,factory}){
    assert.equal(id,plugin.name)
    const ui=factory(name=>{assert.equal(name,'react');return React})
    ui.apply({
      get sessions(){throw Error('missing optional injection')},
      effect:start=>start(),
      locale:{
        register:(ns,dict)=>{assert.equal(ns,id);copy=dict},
        getLocale:()=>({locales:[]})
      },
      slots:{
        inject:(name,cb)=>{assert.equal(name,'settings.section');cb()},
        register:(s,p)=>{slot=s;component=p}
      }
    })
  }}}
  runInNewContext(readFileSync(new URL('../client/index.js',import.meta.url),'utf8'),{window})
  assert.equal(slot.name,'settings.section')
  assert.equal(slot.id,plugin.name)
  for(const language of languages){
    const labels=copy[language]
    for(const key of ['automatic','language','loading',...defaults.rules.get(),...Object.keys(copy.en)]){
      assert.ok(labels[key]?.trim(),language+' '+key)
    }
    const html=renderToStaticMarkup(React.createElement(component,{t:key=>labels[key]}))
    assert.ok(html.includes(labels.loading))
  }
})

test('generated controls use approved priorities and reject incomplete translations',async()=>{
  const {generate}=await import('../tools/client.mjs')
  const {clientCatalog,validateCatalog}=await import('../tools/catalog.mjs')
  const source=readFileSync(new URL('../client/index.js',import.meta.url),'utf8').replaceAll('\r\n','\n')
  assert.equal(generate(source),source)
  const core=JSON.parse(readFileSync(new URL('../rules/core.json',import.meta.url)))
  assert.deepEqual(clientCatalog().rules,Array.from(plugin.Config({}).rules.get()))
  core.rules.reverse()
  core.rules.find(r=>r.id==='atomic').status='candidate'
  const {rules,dictionaries}=clientCatalog(core)
  assert.deepEqual(rules,['missing','stale','text','persist','batch','parity'])
  for(const lang of languages){
    assert.ok(!('atomic' in dictionaries[lang]||'atomicDesc' in dictionaries[lang]))
    const copy=structuredClone(dictionaries)
    delete copy[lang].textDesc
    assert.throws(()=>validateCatalog(core,undefined,copy),/textDesc/)
  }
})

test('catalog validation enforces runtime variant parents, signals and translations',async()=>{
  const {validateCatalog}=await import('../tools/catalog.mjs')
  const {taskVariants}=await import('../src/select.mjs')
  const read=()=>JSON.parse(readFileSync(new URL('../rules/core.json',import.meta.url)))
  for(const {id,from,to,instruction} of taskVariants){
    const broken=read()
    broken.rules.find(r=>r.id===id).require=[to]
    assert.throws(()=>validateCatalog(broken),new RegExp(id+' requires '+from))
    const missing=read()
    delete missing.signals[to]
    assert.throws(()=>validateCatalog(missing),new RegExp(to))
    assert.throws(()=>validateCatalog(read(),lang=>({...translate(lang),[instruction]:''})),new RegExp(instruction))
  }
})
