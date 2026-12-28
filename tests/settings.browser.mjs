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
    for(const sessionId of ['A','B','C','D','E'])bindings.set(sessionId,{sessionId,session:{},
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
          let snapshot={status:'ready',revision:9,writable:window.writable,value:{rules:['text','stale']}}
          const subscriptions=new Set()
          return {getSnapshot:()=>snapshot,subscribe(fn){subscriptions.add(fn);return ()=>subscriptions.delete(fn)},async mutate(ops,rev){
            changes.push({ops,rev})
            const key=ops[0].path[0]
            if(key==='autoHints'||rev!==snapshot.revision)return false
            snapshot={...snapshot,revision:rev+1,value:{...snapshot.value,[key]:ops[0].value}}
            for(const fn of subscriptions)fn()
            return true
          }}
        }},
        connection:{rpc:{async call(path,name,{args},signal){
          if(name==='pluginInventory/list'&&window.delayInventory){
            window.delayInventory=false
            await new Promise(resolve=>{window.finishInventory=resolve})
          }
          if(name==='pluginInventory/list')return {ok:true,value:{entries:[
            {moduleName:id,entryId:'sample',enabled:true,fiberPhase:'active'}]}}
          if(name!=='blindspot/diagnostics')throw Error(name)
          const {sessionId}=args
          if(window.fault==='reject')throw Error('internal diagnostic text')
          if(window.fault==='rpc')return {ok:false}
          if(window.fault==='malformed')return {ok:true,value:{sessionId,stale:{source:'reply',outcome:'failed'}}}
          if(window.fault==='badReport')return {ok:true,value:{sessionId,report:{details:{length:1}}}}
          if(window.fault==='wrong')return {ok:true,value:{sessionId:'other'}}
          if(window.fault==='timeout')return new Promise(resolve=>{
            window.slow=()=>resolve({ok:true,value:{sessionId,report:null}})
          })
          if(sessionId==='A')window.signalA=signal
          if(sessionId==='E')return {ok:true,value:{sessionId,comparison:{policy:'fixed',pairs:2,
            fixed:100,trial:80,reason:'insufficient',followUpRequests:1}}}
          if(sessionId==='D')return {ok:true,value:{sessionId,stale:{source:'edit',outcome:'failed',violations:['round'],
            example:{job:{open:true,worker:'w',round:3,pages:0},reply:{worker:'w',round:1,pages:9}}}}}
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
    window.changed=()=>listeners.get('B')()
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
    assert.equal(await page.locator('button:disabled,select:disabled').count(),11)
    const stale=page.getByRole('switch',{name:m.staleChecks,exact:true})
    assert.equal(await stale.isDisabled(),true)
    assert.equal(await stale.getAttribute('aria-checked'),'false')
    await page.setViewportSize({width:800,height:800})
    const ruleRows=await page.getByRole('region',{name:m.checks,exact:true}).locator('label').evaluateAll(labels=>labels.map(label=>{
      const title=label.firstElementChild.getBoundingClientRect(),desc=label.lastElementChild.getBoundingClientRect()
      return [desc.left,Math.abs(title.top+title.height/2-desc.top-desc.height/2)]
    }))
    assert.equal(ruleRows.length,7)
    assert.equal(new Set(ruleRows.map(([left])=>left)).size,1)
    assert.ok(ruleRows.every(([,offset])=>offset<1))
    await page.setViewportSize({width:320,height:640})
    await page.getByText(m.scope,{exact:true}).waitFor()
    await narrow()
    const find=page.getByRole('searchbox',{name:m.find})
    await find.fill('###')
    await page.getByText(m.noMatch,{exact:true}).waitFor()
    await find.fill('atomic')
    await page.getByText(m.atomicDesc,{exact:true}).waitFor()
    await find.press('Escape')
    await page.getByText(m.staleDesc,{exact:true}).waitFor()
    await find.press('ArrowUp')
    await page.getByText(m.atomicDesc,{exact:true}).waitFor()
    await page.getByRole('button',{name:m.examples+' · '+m.text,exact:true}).click()
    await page.getByText(m.textDesc,{exact:true}).waitFor()
    await narrow()
    await find.fill('batch')
    await page.getByText(m.batchDesc,{exact:true}).waitFor()
    await page.getByRole('button',{name:m.examples+' · '+m.batch,exact:true}).click()
    await page.getByText('const rows = ids.map(id => byId.get(id))',{exact:false}).waitFor()
    await narrow()
    await find.fill('parity')
    await page.getByText(m.parityDesc,{exact:true}).waitFor()
    await page.getByRole('button',{name:m.examples+' · '+m.parity,exact:true}).click()
    await page.getByText('canBuy = enough(await readStock())',{exact:false}).waitFor()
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
    await stale.click()
    await page.getByText(m.saved,{exact:true}).waitFor()
    assert.equal(await stale.getAttribute('aria-checked'),'true')
    const extended=page.getByRole('switch',{name:m.extendedChecks,exact:true})
    await extended.click()
    await page.getByText(m.staleChecks+' · '+m.needs+' — '+m.extendedChecks,{exact:true}).waitFor()
    await stale.waitFor({state:'detached'})
    await extended.click()
    assert.equal(await stale.getAttribute('aria-checked'),'true')
    await page.getByText(m.staleChecks+' · '+m.ready,{exact:true}).waitFor()
    await page.evaluate(l=>{window.late=null;show(l,'A')},lang)
    await page.waitForFunction(()=>!!window.late)
    await page.evaluate(l=>show(l,'B'),lang)
    await page.getByText(m.next+' · '+m.action,{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>signalA.aborted),true)
    await page.evaluate(()=>late())
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    const text=await page.locator('main').innerText()
    assert.ok(text.includes('1:23:5')&&!text.includes('1:17:5')&&text.includes(m.unguarded)&&text.includes(m.panelScope))
    assert.equal(await page.evaluate(()=>listening('A')),false)
    await narrow()
    for(const fault of ['reject','rpc','wrong','malformed','badReport']){
      await page.evaluate(mode=>{window.fault=mode;changed()},fault)
      await page.getByText(m.panelFailed,{exact:true}).waitFor()
      assert.doesNotMatch(await page.locator('main').innerText(),/internal diagnostic text|1:23:5/)
      await narrow()
      await page.evaluate(()=>{window.fault=null})
      await page.getByRole('button',{name:m.panelRetry,exact:true}).click()
      await page.getByText('1:23:5',{exact:true}).waitFor()
    }
    await page.evaluate(()=>{window.fault='timeout';changed()})
    await page.getByText(m.panelTimeout,{exact:true}).waitFor({timeout:9000})
    await narrow()
    await page.evaluate(()=>{window.fault=null})
    await page.getByRole('button',{name:m.panelRetry,exact:true}).click()
    await page.getByText('1:23:5',{exact:true}).waitFor()
    await page.evaluate(()=>slow())
    await page.getByText('1:23:5',{exact:true}).waitFor()
    await page.evaluate(()=>invalidate())
    await page.waitForFunction(()=>!document.querySelector('main').textContent)
    await page.evaluate(l=>{window.hide=false;show(l,'C')},lang)
    await page.getByText(m.persistAction,{exact:true}).waitFor()
    const persistText=await page.locator('main').innerText()
    for(const label of [m.persistFailed,m.exception,m.retrySave,m.panelScope])assert.ok(persistText.includes(label))
    assert.ok(!persistText.includes('exception-retry'))
    await narrow()
    await page.evaluate(l=>show(l,'D'),lang)
    await page.getByText(m.staleFailed,{exact:true}).waitFor()
    const lateText=await page.locator('main').innerText()
    for(const label of [m.staleRound,m.edit,m.staleExample])assert.ok(lateText.includes(label))
    await narrow()
    const table=page.getByRole('table',{name:m.staleExample})
    assert.deepEqual(await table.locator('tr').evaluateAll(rows=>rows.map(row=>Array.from(row.cells,c=>c.textContent))),[
      ['', 'job','reply'],['open','true','—'],['worker','"w"','"w"'],['round','3','1'],['pages','0','9']
    ])
    await page.evaluate(l=>show(l,'E'),lang)
    const costs=page.getByRole('table',{name:m.costUnit})
    await costs.waitFor()
    assert.deepEqual(await costs.locator('th').allTextContents(),['fixed','trial'])
    assert.deepEqual(await costs.locator('td').allTextContents(),['100','80'])
    const costText=await page.locator('main').innerText()
    for(const label of [m.costUnit,m.costWait,m.costPairs+' 2',m.costFollow+' 1'])assert.ok(costText.includes(label))
    assert.ok(!costText.includes(m.panelScope))
    await narrow()
    await page.evaluate(l=>show(l,'unknown'),lang)
    await page.waitForFunction(()=>!listening('B'))
    await page.waitForFunction(()=>!document.querySelector('main').textContent)
  }
  const changes=await page.evaluate(()=>window.changes)
  assert.equal(changes.length,24)
  for(let i=0;i<6;i++){
    const expected=[['autoHints',false,9],['staleChecks',true,9],['extendedChecks',false,10],['extendedChecks',true,11]]
    assert.deepEqual(changes.slice(4*i,4*i+4),expected.map(([key,value,rev])=>({ops:[{op:'set',path:[key],value}],rev})))
  }
  await page.evaluate(()=>show('ko',null,true))
  const search=page.getByRole('searchbox')
  await search.fill('atomic')
  await search.press('Enter')
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('role')),'switch')
  await page.keyboard.press('Space')
  await page.getByText(messages.ko.saved,{exact:true}).waitFor()
  assert.deepEqual(await page.evaluate(()=>window.changes.at(-1)),{
    ops:[{op:'set',path:['rules'],value:['atomic','stale','text']}],rev:9})
  assert.deepEqual(errors,[])
})
