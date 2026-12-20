import test from 'node:test'
import assert from 'node:assert/strict'
import plugin from '../src/index.mjs'
import {mount, supports} from '../src/host/dsh.mjs'

const flash={provider:'deepseek-account',model:'deepseek-flash'}
const other={...flash,model:'deepseek-pro'}
const agent=()=>({model:{current:()=>flash}})
process.env.LC_ALL='ko_KR.UTF-8'
delete process.env.DSH_HOME
delete process.env.DSH_PROFILE_DIR
const task='파일을 스캔해서 사라진 항목을 삭제해'

test('language override is scoped to one session and updates the injected text',()=>{
  const f=fixture(),a=agent(),b=agent()
  f.run(a,'on')
  f.run(b,'on')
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
  f.run(a,'on')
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
function fixture() {
  const events=new Map(), commands=new Map(), sections=new Map()
  function install(map,key,value) {
    assert(!map.has(key))
    map.set(key,value)
    return ()=>map.delete(key)
  }
  let unload
  const ctx={
    effect(start){unload=start()},
    on:(name,callback)=>install(events,name,callback),
    commands:{register:def=>install(commands,def.name,def)},
    systemPrompt:{getSectionOrder:()=>0,section:def=>install(sections,def.name,def)}
  }
  plugin.apply(ctx)
  const emit=(name,payload)=>events.get('agent/'+name)(payload)
  return {
    ctx,emit,unload:()=>unload(),
    counts:()=>[events.size,commands.size,sections.size],
    run:(agent,rawInput)=>commands.get('blindspot').handler({agent,rawInput}).text,
    claim:(agent,text,kind='user')=>emit('inbox/claimed',{agent,message:{source:{kind},content:[{type:'text',text}]}}),
    render:(agent,modelSelection=flash)=>sections.get('dsh-blindspot').text({agent,modelSelection})
  }
}

test('exact model and provider, never infer target from a partial selection',()=>{
  assert(supports(flash))
  for(const m of [null,undefined,{},other,{...flash,provider:'custom'},{...flash,model:'deepseek-flash-2'}])
    assert(!supports(m))
})
test('opt-in is per agent, previews do not activate or overwrite production selection',()=>{
  const f=fixture(),a=agent(),b=agent()
  f.claim(a,task)
  assert.equal(f.render(a),'')
  assert.match(f.run(a,'preview '+task),/OFF.*미리보기/)
  assert.match(f.run(a,'on'),/ON/)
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
    f.run(a,'on')
    f.claim(a,task)
    assert(f.render(a))
    assert.equal(f.render(a,{}),'')
    stop()
    assert.equal(f.render(a),'')
    f.claim(a,task)
    assert.equal(f.render(a),'')
  }
  f.run(a,'on')
  f.claim(a,task)
  f.emit('inbox/claimed',{agent:a,message:{source:{kind:'user'},content:null}})
  assert.equal(f.render(a),'')
  a.model.current=()=>{throw Error('unavailable')}
  assert.doesNotThrow(()=>f.claim(a,task))
  assert.equal(f.render(a),'')
})
test('single registration, cleanup and clean remount',()=>{
  const f=fixture(),a=agent()
  f.run(a,'on')
  f.claim(a,task)
  mount(f.ctx)()
  assert.deepEqual(f.counts(),[3,1,1])
  assert(f.render(a))
  f.unload()
  assert.deepEqual(f.counts(),[0,0,0])
  plugin.apply(f.ctx)
  assert.match(f.run(a,'status'),/OFF/)
  f.unload()
})
test('failed registration rolls back only its own subscriptions',t=>{
  const f=fixture()
  f.unload()
  t.mock.method(console,'warn',()=>{})
  f.ctx.systemPrompt.section=()=>{throw Error('test')}
  mount(f.ctx)()
  assert.deepEqual(f.counts(),[0,0,0])
})
