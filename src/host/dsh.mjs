import { planTask } from '../select.mjs'
import { render } from '../render.mjs'
import manifest from '../../rules/manifest.json' with {type:'json'}
import core from '../../rules/core.json' with {type:'json'}
import pkg from '../../package.json' with {type:'json'}

export const SECTION = 'dsh-blindspot'
const active = new WeakSet()
const hint = '/blindspot on | off | preview [작업 설명] | status'
const reasons = {
  missing: '조회 결과로 상태 변경 또는 판정',
  atomic: '같은 DB의 연관 쓰기',
  stale: '지연된 결과와 최신 상태의 경합'
}

// DSH checks engines.dsh against the running host before importing the plugin.
export function compatible(info=manifest) {
  return info?.schema===1 && info.plugin===pkg.version && info.catalogSchema===core.version &&
    info.host===pkg.engines.dsh && info.target?.provider==='deepseek-account' &&
    info.target.model==='deepseek-flash' && info.target.build==='4.1 Flash 1214'
}

export function supports(selection) {
  return compatible() && selection?.provider===manifest.target.provider && selection.model===manifest.target.model
}

const response = (text, kind='success') => ({kind,text})

export function mount(ctx) {
  if (!compatible() || active.has(ctx)) return () => {}
  const enabled = new WeakSet()
  const current = new WeakMap()
  const last = new WeakMap()

  function claim({agent,message}) {
    if (!enabled.has(agent)) return
    try {
      if (message?.source?.kind !== 'user') return
      current.delete(agent)
      last.delete(agent)
      if (!supports(agent.model.current())) return disable(agent)
      const text = message.content.filter(b=>b.type==='text' && typeof b.text==='string')
        .map(b=>b.text).join('\n')
      const decision = planTask(text)
      current.set(agent,decision.selected)
      last.set(agent,decision)
    } catch { current.delete(agent) }
  }

  function disable(agent) {
    enabled.delete(agent)
    current.delete(agent)
    last.delete(agent)
  }

  function command({agent,rawInput=''}) {
    try {
      const [,action,task=''] = /^(\S+)(?:\s+([\s\S]*))?$/.exec(rawInput.trim() || 'status')
      if (action!=='preview' && task) return response(hint,'error')
      if (action==='off') {
        disable(agent)
        return response('Blindspot OFF')
      }
      if (!supports(agent.model.current())) {
        disable(agent)
        return response('Blindspot OFF · 지원 모델은 deepseek-account/deepseek-flash입니다.')
      }
      if (action==='on') enabled.add(agent)
      const status = enabled.has(agent) ? 'Blindspot ON' : 'Blindspot OFF'
      if (action==='status') return response(status+' · v'+manifest.plugin+' · DSH '+manifest.host+
        '\n'+manifest.target.provider+'/'+manifest.target.model+' · '+manifest.target.build+
        '\n규칙 '+manifest.rules+' · 근거 '+manifest.evidence+'\n'+hint)
      if (action==='on') return response(status+' · '+hint)
      if (action!=='preview') return response(hint,'error')
      const {selected,excluded} = task ? planTask(task) : last.get(agent) ?? {selected:[],excluded:[]}
      const skipped = excluded.map(r=>'\n제외 · '+r.id+' — '+r.detail).join('')
      if (!selected.length) return response(status+' · 선택된 규칙 없음'+skipped)
      const why = selected.map(r=>r.id+' — '+reasons[r.id]).join('\n')
      return response(status+' · 미리보기\n'+why+skipped+'\n\n'+render(selected))
    } catch { return response('Blindspot 상태를 확인하지 못했습니다.','error') }
  }

  const dispose = []
  let closed = false
  function close() {
    if (closed) return
    closed = true
    for (const release of dispose.splice(0).reverse()) {
      try { release() } catch { /* host may have disposed the registration */ }
    }
    active.delete(ctx)
  }

  active.add(ctx)
  try {
    dispose.push(ctx.on('agent/inbox/claimed',claim))
    dispose.push(ctx.on('agent/status',({agent,status})=>{
      if (status==='idle') current.delete(agent)
    }))
    dispose.push(ctx.on('agent/disposed',({agent})=>disable(agent)))
    dispose.push(ctx.commands.register({
      name:'blindspot', definitionId:SECTION, description:'Flash 1214 예방 지침',
      input:{hint}, recordInput:false, handler:command
    }))
    dispose.push(ctx.systemPrompt.section({
      name:SECTION, interpolate:false,
      order:ctx.systemPrompt.getSectionOrder('DEPLOYMENT_PERSONA_PREFIX')+21,
      text(context) {
        try {
          const {agent,modelSelection} = context
          if (closed) return ''
          if (!enabled.has(agent)) return ''
          if (!supports(modelSelection)) {
            if (modelSelection) disable(agent)
            return ''
          }
          return render(current.get(agent) ?? [])
        } catch { return '' }
      }
    }))
  } catch {
    close()
    console.warn('Blindspot registration skipped')
  }
  return close
}
