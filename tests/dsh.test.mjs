import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {languages,translate} from '../src/i18n.mjs'
import plugin from '../src/index.mjs'
import {mount, supports} from '../src/host/dsh.mjs'

const flash={provider:'deepseek-account',model:'deepseek-flash'}
const other={...flash,model:'deepseek-pro'}
const agent=()=>({session:{},model:{current:()=>flash}})
process.env.LC_ALL='ko_KR.UTF-8'
delete process.env.DSH_HOME
delete process.env.DSH_PROFILE_DIR
const task='파일을 스캔해서 사라진 항목을 삭제해'

const crowded=task+'. SQLite에 두 테이블을 함께 저장해. 워커 재할당 처리'
for(const lang of languages)test(lang+' session controls promote the next candidate and clear stale previews',()=>{
  const f=fixture(),a=agent(),b=agent(),t=translate(lang)
  for(const x of [a,b]){
    f.run(x,'lang '+lang)
    enable(f,x)
    f.claim(x,crowded)
  }
  const initial=f.render(a)
  assert(initial.includes(t.missingText)&&initial.includes(t.atomicText))
  assert(f.run(a,'status').includes(t.aliasOnly))
  assert(f.run(a,'hint exclude missing').includes(t.sessionExcluded))
  assert.equal(f.render(a),'')
  assert(!f.run(a,'preview').includes(t.missingText))
  f.claim(a,crowded)
  const preview=f.run(a,'preview')
  assert(preview.includes('missing [session] — '+t.session))
  assert(preview.endsWith(f.render(a)))
  assert(f.render(a).includes(t.staleText)&&f.render(a).includes(t.atomicText))
  assert(!f.render(a).includes(t.missingText))
  assert.equal(f.render(b),initial)
  f.run(a,'hint exclude atomic')
  f.run(a,'hint include missing')
  f.claim(a,crowded)
  assert(f.render(a).includes(t.missingText)&&!f.render(a).includes(t.atomicText))
  f.run(a,'hint reset')
  f.claim(a,crowded)
  assert.equal(f.render(a),initial)
})

test('hint exclude does not enable, invalid IDs do not mutate, off, dispose and model switch clear exclusions',()=>{
  const f=fixture(),a=agent()
  for(const stop of [()=>f.run(a,'off'),()=>f.emit('disposed',{agent:a}),()=>f.render(a,other)]){
    assert.match(f.run(a,'hint exclude missing'),/OFF/)
    assert.match(f.run(a,'preview '+task),/missing \[session\]/)
    enable(f,a)
    f.claim(a,task)
    assert.equal(f.render(a),'')
    for(const cmd of ['hint include unknown','exclude','hint reset missing','hint include missing extra']){
      assert.match(f.run(a,cmd),/\/blindspot/)
      assert.match(f.run(a,'preview'),/missing \[session\]/)
    }
    stop()
    enable(f,a)
    f.claim(a,task)
    assert(f.render(a))
    f.run(a,'off')
  }
})

test('CLI and host agree on selection, exclusions and injected size in every language',()=>{
  const f=fixture(),a=agent(),cli=fileURLToPath(new URL('../tools/rules.mjs',import.meta.url))
  enable(f,a)
  for(const lang of languages){
    f.run(a,'lang '+lang)
    const input='검색 결과를 강조하지 마. Update two tables in SQLite. unique-private-marker'
    const d=JSON.parse(execFileSync(process.execPath,[cli,'--lang',lang,'--explain',input],{encoding:'utf8'}))
    f.claim(a,input)
    const preview=f.run(a,'preview'), text=f.render(a)
    assert.equal(preview,f.run(a,'preview '+input))
    assert.deepEqual(d.selected,['atomic'])
    assert.deepEqual(d.excluded.map(r=>[r.id,r.reason]),[['text','negated']])
    for(const r of d.excluded) assert(preview.includes(r.id+' ['+r.reason+'] — '+r.detail))
    for(const r of d.reasons) assert(preview.includes(r.id+' — '+r.detail))
    assert.equal(d.chars,[...text].length)
    assert.equal(d.bytes,Buffer.byteLength(text))
    assert(preview.includes(d.chars+' '+translate(lang).chars+' · '+d.bytes+' B'))
    assert(preview.endsWith(text))
    assert(!text.includes('negated'))
    assert(!JSON.stringify([preview,d]).includes('unique-private-marker'))
  }
})

test('language override is scoped to one session and updates the injected text',()=>{
  const f=fixture(),a=agent(),b=agent()
  enable(f,a)
  enable(f,b)
  assert.match(f.run(a,'lang fr-CA'),/Langue · fr/)
  f.claim(a,task)
  f.claim(b,task)
  assert.match(f.render(a),/Points à vérifier/)
  assert.match(f.render(b),/구현 시 확인/)
  assert(f.run(a,'preview').endsWith(f.render(a)))
  assert.match(f.run(a,'lang auto'),/언어 · ko/)
  assert.equal(f.render(a),'')
})

test('preview explains suppressed candidates without sending diagnostics to the model',()=>{
  const f=fixture(),a=agent()
  enable(f,a)
  const mixed='DB 두 테이블 조회\n워커 재할당 처리'
  f.claim(a,mixed)
  const preview=f.run(a,'preview '+mixed)
  assert.match(preview,/제외 · atomic.*쓰기/)
  assert.equal(preview,f.run(a,'preview'))
  assert.match(preview,/stale/)
  assert(!f.render(a).includes('제외 ·'))
  assert(preview.endsWith(f.render(a)))
  assert.match(f.run(a,'preview 워커 재시도 횟수 통계'),/제외 · stale.*통계/)
  assert.match(f.run(a,'preview 조회 후 삭제하지 마'),/제외 · missing.*제외/)
})
function enable(f,a,mode='verify',name='label.js'){
  const info=f.run(a,'on '+mode+' '+name)
  assert(info.includes('/blindspot approve '),info)
  return f.run(a,info.split('/blindspot ').at(-1))
}
function fixture(config=plugin.Config({autoHints:false}),extensions={}) {
  const events=new Map(), commands=new Map(), sections=new Map()
  function install(map,key,value) {
    assert(!map.has(key))
    map.set(key,value)
    return ()=>map.delete(key)
  }
  let unload
  const ctx={
    workingDirectory:{get:()=>process.cwd(),host:()=>undefined},
    ...extensions,
    effect(start){unload=start()},
    on:(name,callback)=>install(events,name,callback),
    commands:{register:def=>install(commands,def.name,def)},
    systemPrompt:{getSectionOrder:()=>0,section:def=>install(sections,def.name,def)}
  }
  plugin.apply(ctx,config)
  const emit=(name,payload)=>events.get('agent/'+name)(payload)
  return {
    ctx,emit,events,unload:()=>unload(),
    counts:()=>[events.size,commands.size,sections.size],
    run:(agent,rawInput)=>commands.get('blindspot').handler({agent,rawInput}).text,
    claim:(agent,text,kind='user')=>emit('inbox/claimed',{agent,message:{source:{kind},content:[{type:'text',text}]}}),
    render:(agent,modelSelection=flash)=>sections.get('dsh-blindspot').text({agent,modelSelection})
  }
}

test('any complete provider and model selection supports reminders',()=>{
  for(const m of [flash,other,{...flash,provider:'custom'},{...flash,model:'deepseek-flash-2'}])assert(supports(m))
  for(const m of [null,undefined,{},{provider:'custom'},{model:'model'},{...flash,model:' '},{...flash,provider:''}])
    assert(!supports(m))
})
test('opt-in is per agent, previews do not activate or overwrite production selection',()=>{
  const f=fixture(),a=agent(),b=agent()
  f.claim(a,task)
  assert.equal(f.render(a),'')
  assert.match(f.run(a,'preview '+task),/OFF.*미리보기/)
  assert.match(enable(f,a),/ON/)
  assert.equal(f.render(a),'')
  f.claim(a,task)
  f.claim(b,task)
  const first=f.render(a)
  assert.match(first,/조회 실패/)
  assert.equal(f.render(b),'')
  assert(f.run(a,'preview').endsWith(first))
  assert.match(f.run(a,'preview DB에 두 테이블 함께 저장'),/atomic/)
  assert.equal(f.render(a),first)
  f.claim(a,'작업 큐 재할당','tool')
  assert.equal(f.render(a),first)
  f.emit('status',{agent:a,status:'idle'})
  assert.equal(f.render(a),'')
  assert(f.run(a,'preview').endsWith(first))
  f.claim(a,'색상 변경')
  assert.equal(f.render(a),'')
  assert.match(f.run(a,'preview'),/없음/)
})
test('off, model switch, disposal and malformed input cannot revive an old request',()=>{
  const f=fixture(),a=agent()
  for(const stop of [()=>f.run(a,'off'),()=>f.emit('disposed',{agent:a}),()=>f.render(a,other)]){
    enable(f,a)
    f.claim(a,task)
    assert(f.render(a))
    assert.equal(f.render(a,{}),'')
    stop()
    assert.equal(f.render(a),'')
    f.claim(a,task)
    assert.equal(f.render(a),'')
  }
  enable(f,a)
  f.claim(a,task)
  f.emit('inbox/claimed',{agent:a,message:{source:{kind:'user'},content:null}})
  assert.equal(f.render(a),'')
  a.model.current=()=>{throw Error('unavailable')}
  assert.doesNotThrow(()=>f.claim(a,task))
  assert.equal(f.render(a),'')
})
test('single registration, cleanup and clean remount',()=>{
  const f=fixture(),a=agent()
  enable(f,a)
  f.claim(a,task)
  mount(f.ctx)()
  assert(f.events.has('session/event'))
  assert.deepEqual(f.counts(),[6,1,1])
  assert(f.render(a))
  f.unload()
  assert.deepEqual(f.counts(),[0,0,0])
  plugin.apply(f.ctx)
  assert.match(f.run(a,'status'),/OFF/)
  f.unload()
})
test('host updates register by API availability without partial subscriptions',t=>{
  t.mock.method(console,'warn',()=>{})
  const f=fixture()
  f.unload()
  for(const part of [{on:null},{commands:{}},{workingDirectory:{}},{systemPrompt:{}},{effect:null}]){
    plugin.apply({...f.ctx,...part})
    assert.deepEqual(f.counts(),[0,0,0])
  }
  for(const version of ['0.3.0-rc.5','0.3.1','0.4.0-beta.1','1.0.0']){
    const close=mount({...f.ctx,version})
    assert.deepEqual(f.counts(),[6,1,1])
    assert(!f.run(agent(),'status').includes('DSH 0.3.0-rc.4'))
    close()
    assert.deepEqual(f.counts(),[0,0,0])
  }
})

test('failed registration rolls back only its own subscriptions',t=>{
  const f=fixture()
  f.unload()
  t.mock.method(console,'warn',()=>{})
  f.ctx.systemPrompt.section=()=>{throw Error('test')}
  mount(f.ctx)()
  assert.deepEqual(f.counts(),[0,0,0])
})

for(const lang of languages)test(lang+' automatic filename guidance preserves grapheme fallback after code point checks',()=>{
  const f=fixture(plugin.Config({language:lang})),a=agent(),t=translate(lang)
  f.claim(a,'파일명 문자열 길이 제한을 처리하고 이모지와 한글이 섞인 긴 이름을 잘라 접미사를 붙여 줘.')
  const full=f.render(a)
  assert(full.includes(t.textText))
  assert.match(full,/👩‍(?:👩‍👧‍👦|💻)/u)
  assert(t.textText.includes(t.textRemaining))
  assert(t.textRemaining.includes('Intl.Segmenter'))
  assert(t.textRemaining.includes('GB9c'))
  assert(t.textRemaining.includes('\u0915\u094d\u0937'))
  for(const prompt of ['힌디어 결합 문자 길이 제한을 구현해 줘','संयुक्त अक्षर छाँटें','Truncate Devanagari conjuncts','Truncate with Intl.Segmenter']){
    f.claim(a,prompt)
    assert.equal(f.render(a),full)
  }
  f.claim(a,'힌디어 결합 문자를 화면에 표시해')
  assert.equal(f.render(a),'')
  f.claim(a,'Truncate emoji by visible character limit.')
  assert.equal(f.render(a),full)
  f.claim(a,'Show an emoji in a button.')
  assert.equal(f.render(a),'')
})

test('default DSH hints require neither commands nor file access and stay session-local',()=>{
  const f=fixture(plugin.Config({})),a=agent(),b=agent()
  let reads=0
  f.ctx.workingDirectory.get=()=>{reads++;throw Error('no file access')}
  f.claim(a,task)
  assert.match(f.render(a),/조회 실패/)
  assert.equal(f.render(b),'')
  assert.equal(reads,0)
  assert.equal(JSON.parse(f.run(a,'results')).records.length,0)
  assert.match(f.run(a,'status'),/AUTO/)
  f.run(a,'off')
  f.claim(a,task)
  assert.equal(f.render(a),'')
  f.claim(b,task)
  assert(f.render(b))
  f.run(a,'auto')
  f.claim(a,task)
  assert(f.render(a))
  f.emit('status',{agent:a,status:'idle'})
  assert.equal(f.render(a),'')
  f.claim(a,task)
  a.session={}
  assert.equal(f.render(a),'')
  f.claim(a,task)
  assert.match(f.render(a,other),/조회 실패/)
  a.model.current=()=>other
  f.claim(a,task)
  assert.match(f.render(a,other),/조회 실패/)
  assert(supports({...flash,build:'different'}))
  f.unload()
})

test('profile settings control automatic hints, language and rule selection without enabling repair',()=>{
  const config=plugin.Config({language:'fr',rules:['stale']})
  let enabled=true
  const f=fixture({...config,autoHints:{get:()=>enabled}}),a=agent()
  f.claim(a,crowded)
  assert(f.render(a).includes(translate('fr').staleText))
  assert(!f.render(a).includes(translate('fr').missingText))
  assert(!f.render(a).includes(translate('fr').atomicText))
  enabled=false
  assert.equal(f.render(a),'')
  f.claim(a,crowded)
  assert.equal(f.render(a),'')
  enabled=true
  assert.equal(f.render(a),'')
  f.claim(a,crowded)
  assert(f.render(a))
  f.emit('inbox/claimed',{agent:a,message:{source:{kind:'user'},content:null}})
  assert.equal(f.render(a),'')
  f.unload()
})

test('language queries revoke active approvals across session and model round trips',()=>{
  const f=fixture(plugin.Config({}))
  for(const via of ['session','model','provider']){
    const a=agent(),initial=a.session
    assert.match(enable(f,a,'repair'),/ON · repair/)
    f.run(a,'lang')
    assert.match(f.run(a,'status'),/ON · repair/)
    if(via==='session')a.session={}
    else a.model.current=()=>via==='model'?other:{...flash,provider:'external'}
    f.run(a,'lang')
    a.session=initial
    a.model.current=()=>flash
    assert.match(f.run(a,'status'),/AUTO · verify OFF/)
    assert.equal(JSON.parse(f.run(a,'results')).guard,null)
    assert.match(enable(f,a,'repair'),/ON · repair/)
  }
  f.unload()
})

test('a pending approval cannot survive a round trip through another model or provider',()=>{
  const f=fixture(plugin.Config({})),a=agent()
  for(const next of [other,{...flash,provider:'external'}]){
    for(const via of ['claim','render','status']){
      a.model.current=()=>flash
      const pending=f.run(a,'on repair label.js').split('/blindspot ').at(-1)
      assert.match(pending,/^approve [a-f0-9]{8}$/)
      if(via==='render')f.render(a,next)
      else{
        a.model.current=()=>next
        if(via==='claim'){
          f.claim(a,task)
          assert.match(f.render(a,next),/조회 실패/)
        }else f.run(a,'status')
      }
      a.model.current=()=>flash
      assert.doesNotMatch(f.run(a,pending),/ON · repair/)
      assert.match(f.run(a,'status'),/AUTO/)
    }
  }
  const fresh=f.run(a,'on repair label.js').split('/blindspot ').at(-1)
  f.claim(a,task)
  f.render(a)
  assert.match(f.run(a,fresh),/ON · repair/)
  f.unload()
})

test('provider switches preserve automatic guidance but revoke pending and active file access',()=>{
  const f=fixture(plugin.Config({})),a=agent()
  const custom={provider:'external',model:'custom-model'}
  a.model.current=()=>custom
  f.claim(a,task)
  assert.match(f.render(a,custom),/조회 실패/)
  const pending=f.run(a,'on repair label.js').split('/blindspot ').at(-1)
  a.model.current=()=>flash
  assert(!f.run(a,pending).includes('ON · repair'))
  a.model.current=()=>custom
  assert.match(enable(f,a,'repair'),/ON · repair/)
  f.claim(a,task)
  assert.match(f.render(a,custom),/조회 실패/)
  a.model.current=()=>({...custom,provider:'second-provider'})
  f.claim(a,task)
  assert.match(f.run(a,'status'),/AUTO/)
  assert.match(f.render(a,a.model.current()),/조회 실패/)
  assert.equal(JSON.parse(f.run(a,'results')).journal,false)
  f.unload()
})

test('automatic polyfill report is isolated by request, session and user controls',t=>{
  const warn=t.mock.method(console,'warn',()=>{})
  const f=fixture(plugin.Config({})),a=agent(),b=agent()
  const claim=(turn,text='Truncate a Unicode filename')=>f.emit('inbox/claimed',{
    agent:a,turn,message:{source:{kind:'user'},content:[{type:'text',text}]}})
  const event=(host,turn,type='assistant/message')=>f.events.get('session/event')(host,{
    type,data:{turn,message:{content:[{type:'text',text:'const privateName = new Intl.Segmenter()'}]}}})
  const result=who=>JSON.parse(f.run(who,'results')).polyfill
  claim(1)
  event(b.session,1)
  event(a.session,2)
  assert.equal(result(a),null)
  event(a.session,1)
  event(a.session,1,'turn/end')
  assert.equal(result(a),'missing-fallback')
  assert.equal(result(b),null)
  assert.match(f.run(a,'status'),/GB9c/)
  assert(!f.run(a,'results').includes('privateName'))
  claim(2)
  event(a.session,2,'turn/end')
  event(a.session,2)
  assert.equal(result(a),null)
  claim(3,'Write a sorting function')
  event(a.session,3)
  assert.equal(result(a),null)
  claim(4)
  f.run(a,'off')
  event(a.session,4)
  assert.equal(result(a),null)
  f.run(a,'auto')
  f.run(a,'hint exclude text')
  claim(5)
  event(a.session,5)
  assert.equal(result(a),null)
  assert.equal(warn.mock.callCount(),1)
  assert(!warn.mock.calls[0].arguments.join('').includes('privateName'))
  f.unload()
})

test('an omitted reminder still triggers review only for its own session, model and turn',t=>{
  t.mock.method(console,'warn',()=>{})
  const f=fixture(plugin.Config({})),a=agent()
  const mixed='Scan and delete files. Update two tables in SQLite. Truncate a Unicode filename.'
  const claim=turn=>f.emit('inbox/claimed',{agent:a,turn,message:{source:{kind:'user'},content:[{type:'text',text:mixed}]}})
  const event=(turn,host=a.session)=>f.events.get('session/event')(host,{type:'assistant/message',
    data:{turn,message:{content:[{type:'text',text:'new Intl.Segmenter()'}]}}})
  const result=()=>JSON.parse(f.run(a,'results')).polyfill
  claim(1)
  assert.equal(f.render(a).split('\n- ').length-1,2)
  assert(!f.render(a).includes('Intl.Segmenter'))
  assert.match(f.run(a,'preview'),/text \[limit\]/)
  event(1)
  assert.equal(result(),'missing-fallback')
  claim(2)
  event(1)
  assert.equal(result(),null)
  a.model.current=()=>other
  event(2)
  a.model.current=()=>flash
  event(2)
  assert.equal(result(),null)
  const old=a.session
  a.session={}
  claim(3)
  event(3,old)
  assert.equal(result(),null)
  f.run(a,'hint exclude text')
  claim(4)
  event(4)
  assert.equal(result(),null)
  f.unload()
})

test('the owner route only reads the exact live session without exposing inputs',async t=>{
  t.mock.method(console,'warn',()=>{})
  let route,disposed=false
  const a=agent(),b=agent()
  const live=new Map([['A',a.session],['B',b.session]])
  a.session.id='A'
  b.session.id='B'
  const f=fixture(plugin.Config({}),{
    inject(services,start){
      assert.deepEqual(services,['connection','sessions'])
      start({sessions:live,connection:{fetch:{register(r){route=r}}}})
      return {dispose(){disposed=true}}
    }
  })
  const query=async sessionId=>{
    const method='blindspot/diagnostics'
    assert.equal(route.path,'/api/'+method)
    const res=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',
      body:JSON.stringify({type:'client-request',method,rpcId:'1',payload:{args:{sessionId}}})}))
    if(res.status!==200)return res.status
    assert.equal(res.headers.get('cache-control'),'no-store')
    const {result}=await res.json()
    assert.equal(result.value.sessionId,sessionId)
    assert.ok(!JSON.stringify(result).includes('privateName'))
    return result.value.report
  }
  f.claim(a,'Truncate a Unicode filename')
  f.events.get('session/event')(a.session,{type:'assistant/message',data:{message:{
    content:[{type:'text',text:'const privateName = new Intl.Segmenter()'}]}}})
  assert.equal((await query('A')).state,'missing-fallback')
  assert.equal(await query('B'),null)
  assert.equal(await query('unknown'),null)
  assert.equal(await query({}),400)
  live.set('A',{id:'A'})
  assert.equal(await query('A'),null)
  live.set('A',a.session)
  f.claim(a,'unrelated')
  assert.equal(await query('A'),null)
  f.unload()
  assert.ok(disposed)
})

test('a new agent claiming a non-text turn on the same session clears the previous review',t=>{
  t.mock.method(console,'warn',()=>{})
  const f=fixture(plugin.Config({})),a=agent(),b=agent()
  b.session=a.session
  f.claim(a,'Truncate a Unicode filename')
  const event=()=>f.events.get('session/event')(a.session,{type:'assistant/message',data:{
    message:{content:[{type:'text',text:'new Intl.Segmenter()'}]}}})
  event()
  assert.equal(JSON.parse(f.run(a,'results')).polyfill,'missing-fallback')
  f.claim(b,'read the README')
  event()
  for(const owner of [a,b])assert.equal(JSON.parse(f.run(owner,'results')).polyfillReport.state,'not-run')
})

test('a host rejecting optional panel injection keeps commands and rejects foreign reply sources',t=>{
  t.mock.method(console,'warn',()=>{})
  const f=fixture(plugin.Config({}),{inject(){throw Error('unavailable')}}),a=agent()
  f.claim(a,'Truncate a Unicode filename')
  const send=source=>f.events.get('session/event')(a.session,{type:'assistant/message',data:{
    message:{source,content:[{type:'text',text:'new Intl.Segmenter()'}]}}})
  send({...flash,provider:'unrelated'})
  assert.equal(JSON.parse(f.run(a,'results')).polyfillReport.state,'not-run')
  send(flash)
  assert.equal(JSON.parse(f.run(a,'results')).polyfill,'missing-fallback')
  f.unload()
})

test('automatic transfer guidance does not leak into a later purchase',()=>{
  const f=fixture(plugin.Config({})),a=agent(),t=translate('ko')
  f.claim(a,'IndexedDB로 메시지 마이그레이션')
  assert(f.render(a).includes(t.persistTransferText))
  f.claim(a,'로컬 저장소에서 구매 후 잔액 변경')
  assert(f.render(a).includes(t.persistText))
  assert(!f.render(a).includes(t.persistTransferText))
})

test('automatic rollback test guidance resets to ordinary writes in the next turn',()=>{
  const f=fixture(plugin.Config({})),a=agent(),t=translate('ko')
  f.claim(a,'DB 롤백 테스트를 추가해')
  assert(f.render(a).includes(t.atomicTestText))
  f.claim(a,'SQLite에 두 테이블을 함께 저장해')
  assert(f.render(a).includes(t.atomicText))
  assert(!f.render(a).includes(t.atomicTestText))
})

test('automatic batch reminders respect configured rule lists and session opt-outs',()=>{
  const task='IndexedDB 레이어별 조회 최적화',a=agent(),t=translate('ko')
  const f=fixture(plugin.Config({}))
  f.claim(a,task)
  assert(f.render(a).includes(t.batchText))
  f.run(a,'hint exclude batch')
  f.claim(a,task)
  assert.equal(f.render(a),'')
  const existing=fixture(plugin.Config({rules:['missing','atomic','stale','text','persist']})),b=agent()
  existing.claim(b,task)
  assert.equal(existing.render(b),'')
})

test('parity uses the same guidance in preview and automatic mode and honors prior configurations',()=>{
  const task='견적과 주문 확정 시 가격 검증',a=agent(),f=fixture(plugin.Config({}))
  f.claim(a,task)
  assert(f.render(a).includes(translate('ko').parityText))
  assert(f.run(a,'preview').endsWith(f.render(a)))
  f.run(a,'hint exclude parity')
  f.claim(a,task)
  assert.equal(f.render(a),'')
  const old=fixture(plugin.Config({rules:['missing','atomic','stale','text','persist','batch']})),b=agent()
  old.claim(b,task)
  assert.equal(old.render(b),'')
})
