import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import plugin from '../src/index.mjs'
import {languages} from '../src/i18n.mjs'

test('DSH settings register localized controls for every default rule',()=>{
  const defaults=plugin.Config({})
  assert.equal(defaults.autoHints.get(),true)
  assert.equal(defaults.language.get(),'auto')
  assert.equal(plugin.Config({rules:[]}).rules.get().length,0)
  let component,copy,slot
  const window={__ModuleLoader__:{load({id,factory}){
    assert.equal(id,plugin.name)
    const ui=factory(name=>{assert.equal(name,'react');return React})
    ui.apply({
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
