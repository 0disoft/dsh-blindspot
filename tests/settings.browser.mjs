import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import messages from '../client/messages.json' with {type:'json'}

test('320px settings and session panel in all languages',async t=>{
  const browser=await chromium.launch()
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:320,height:640}})
  page.setDefaultTimeout(4000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  const bundle=await build({stdin:{contents:`
    import React from 'react'
    import {createRoot} from 'react-dom/client'
    window.React=React
    window.root=createRoot(document.body.appendChild(document.createElement('main')))
  `,resolveDir:process.cwd()},bundle:true,write:false})
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(()=>{
    const slots={},bindings=new Map(),listeners=new Map()
    for(const sessionId of ['A','B','C'])bindings.set(sessionId,{sessionId,session:{},
      eventSource:{subscribe(fn){listeners.set(sessionId,fn);return ()=>listeners.delete(sessionId)}}})
    window.changes=[]
    window.__ModuleLoader__={load({factory,id}){
      factory(()=>React).apply({
        get sessions(){throw Error('undeclared service')},
        inject(names,start){
          if(names.join()!=='sessions')throw Error('unexpected services')
          start({sessions:{binding:key=>bindings.get(key)},slots:this.slots})
        },
        effect:start=>start(),
        locale:{register(ns,dict){window.dict=dict},getLocale:()=>({locales:[]})},
        slots:{inject:(key,cb)=>cb(),register:(slot,Component)=>{slots[slot.name]={slot,Component}}},
        configForms:{get(){
          const snapshot={status:'ready',revision:9,writable:window.writable,value:{rules:['text']}}
          return {getSnapshot:()=>snapshot,subscribe:()=>()=>{},async mutate(ops,rev){
            changes.push({ops,rev});return false
          }}
        }},
        connection:{rpc:{async call(path,name,{args}){
          if(name==='pluginInventory/list'&&window.delayInventory){
            window.delayInventory=false
            await new Promise(resolve=>{window.finishInventory=resolve})
          }
          if(name==='pluginInventory/list')return {ok:true,value:{entries:[
            {moduleName:id,entryId:'sample',enabled:true,fiberPhase:'active'}]}}
          if(name!=='blindspot/diagnostics')throw Error(name)
          const {sessionId}=args
          if(sessionId==='C')return {ok:true,value:{sessionId,persist:{
            outcome:'failed',checker:'persist/redemption@1',failures:['exception-retry']}}}
          if(window.hide)return {ok:true,value:{sessionId,report:null}}
          const result={ok:true,value:{sessionId,report:{state:'missing-fallback',omitted:0,
            details:[{reason:'unguarded',input:1,source:'reply',block:1,line:sessionId==='A'?17:23,column:5}]}}}
          if(sessionId==='A')return new Promise(resolve=>{window.late=()=>resolve(result)})
          return result
        }}}
      })
    }}
    window.show=(lang,sessionId,writable=false)=>{
      window.writable=writable
      const {slot,Component}=slots[sessionId?'conversation.session.panel.section':'settings.section']
      root.render(React.createElement(Component,{key:lang+String(writable),sessionId,
        ...slot.inject(sessionId),t:k=>dict[lang][k]}))
    }
    window.listening=id=>listeners.has(id)
    window.invalidate=()=>{window.hide=true;listeners.get('B')()}
  })
  await page.addScriptTag({path:'client/index.js'})
  // The host may settle an inventory request even after cancellation.
  await page.evaluate(()=>{window.delayInventory=true;show('ko',null,true)})
  await page.getByText(messages.ko.unavailable,{exact:true}).waitFor({timeout:15000})
  await page.evaluate(()=>finishInventory())
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  assert.equal(await page.getByRole('switch').count(),0)
  await page.getByRole('button',{name:messages.ko.retry,exact:true}).click()
  await page.getByRole('switch',{name:messages.ko.automatic,exact:true}).waitFor()
  const narrow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=320))
  for(const [lang,m] of Object.entries(messages)){
    await page.evaluate(l=>show(l),lang)
    await page.getByText(m.readonly,{exact:true}).waitFor()
    assert.equal(await page.locator('button:disabled,select:disabled').count(),8)
    await page.getByText(m.scope,{exact:true}).waitFor()
    await narrow()
    await page.evaluate(l=>show(l,null,true),lang)
    const toggle=page.getByRole('switch').first()
    await toggle.click()
    await page.getByText(m.failed,{exact:true}).waitFor()
    const alert=await page.getByRole('alert').boundingBox()
    assert.ok(alert.y>=0&&alert.y+alert.height<=640)
    const alignment=await page.getByRole('switch').evaluateAll(nodes=>nodes.map(button=>{
      const row=button.parentElement.getBoundingClientRect(),rect=button.getBoundingClientRect()
      return [rect.right,Math.abs(rect.top+rect.height/2-row.top-row.height/2)]
    }))
    assert.equal(new Set(alignment.map(([right])=>right)).size,1)
    assert.ok(alignment.every(([,distance])=>distance<1))
    assert.equal(await toggle.getAttribute('aria-checked'),'true')
    await page.evaluate(l=>{window.late=null;show(l,'A')},lang)
    await page.waitForFunction(()=>!!window.late)
    await page.evaluate(l=>show(l,'B'),lang)
    await page.getByText(m.next+' · '+m.action,{exact:true}).waitFor()
    await page.evaluate(()=>late())
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    const text=await page.locator('main').innerText()
    assert.ok(text.includes('1:23:5')&&!text.includes('1:17:5')&&text.includes(m.unguarded)&&text.includes(m.panelScope))
    assert.equal(await page.evaluate(()=>listening('A')),false)
    await narrow()
    await page.evaluate(()=>invalidate())
    await page.waitForFunction(()=>!document.querySelector('main').textContent)
    await page.evaluate(l=>{window.hide=false;show(l,'C')},lang)
    await page.getByText(m.persistAction,{exact:true}).waitFor()
    const persistText=await page.locator('main').innerText()
    for(const label of [m.persistFailed,m.exception,m.retrySave,m.panelScope])assert.ok(persistText.includes(label))
    assert.ok(!persistText.includes('exception-retry'))
    await narrow()
    await page.evaluate(l=>show(l,'unknown'),lang)
    await page.waitForFunction(()=>!listening('B'))
    await page.waitForFunction(()=>!document.querySelector('main').textContent)
  }
  const changes=await page.evaluate(()=>window.changes)
  assert.equal(changes.length,6)
  for(const change of changes)assert.deepEqual(change,{ops:[{op:'set',path:['autoHints'],value:false}],rev:9})
  assert.deepEqual(errors,[])
})
