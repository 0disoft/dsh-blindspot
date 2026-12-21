import { orderedRules, planTask } from '../select.mjs'
import { render, explain } from '../render.mjs'
import {languages,matchLocale,translate} from '../i18n.mjs'
import {resolveLocale} from './locale.mjs'
import manifest from '../../rules/manifest.json' with {type:'json'}
import core from '../../rules/core.json' with {type:'json'}
import pkg from '../../package.json' with {type:'json'}

export const SECTION = 'dsh-blindspot'
const active = new WeakSet()
const ruleIds=orderedRules().map(r=>r.id)
const hint=t=>'/blindspot on | off | preview ['+t.task+'] | status | exclude <id> | include <id> | reset | lang '+languages.join('|')+'|auto'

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
  const defaults=resolveLocale()
  const overrides=new WeakMap()
  const exclusions=new WeakMap()
  const language=agent=>overrides.get(agent)??defaults
  const planFor=(agent,text)=>planTask(text,core,language(agent),exclusions.get(agent))
  const ui=translate(defaults)

  function claim({agent,message}) {
    if (!enabled.has(agent)) return
    try {
      if (message?.source?.kind !== 'user') return
      current.delete(agent)
      last.delete(agent)
      if (!supports(agent.model.current())) return disable(agent)
      const text = message.content.filter(b=>b.type==='text' && typeof b.text==='string')
        .map(b=>b.text).join('\n')
      const decision = planFor(agent,text)
      current.set(agent,decision.selected)
      last.set(agent,decision)
    } catch { current.delete(agent) }
  }

  function disable(agent) {
    enabled.delete(agent)
    exclusions.delete(agent)
    current.delete(agent)
    last.delete(agent)
  }

  function command({agent,rawInput=''}) {
    const t=translate(language(agent))
    try {
      const [,action,task=''] = /^(\S+)(?:\s+([\s\S]*))?$/.exec(rawInput.trim() || 'status')
      if (action==='lang') {
        if(task==='auto') overrides.delete(agent)
        else if(matchLocale(task)) overrides.set(agent,matchLocale(task))
        else if(task) return response(hint(t),'error')
        const locale=language(agent)
        if(task) { last.delete(agent); current.delete(agent) }
        return response(translate(locale).language+' · '+locale)
      }
      const change=action==='exclude'||action==='include'
      if(change ? !ruleIds.includes(task) : action!=='preview' && task) return response(hint(t),'error')
      if (action==='off') {
        disable(agent)
        return response('Blindspot OFF')
      }
      if (!supports(agent.model.current())) {
        disable(agent)
        return response('Blindspot OFF · '+t.supported+' · '+manifest.target.provider+'/'+manifest.target.model)
      }
      if (action==='on') enabled.add(agent)
      const status = enabled.has(agent) ? 'Blindspot ON' : 'Blindspot OFF'
      const excluded=()=>t.sessionExcluded+' · '+(ruleIds.filter(id=>exclusions.get(agent)?.has(id)).join(', ')||'—')
      if(change||action==='reset'){
        const ids=new Set(exclusions.get(agent))
        if(action==='reset') ids.clear()
        else if(action==='exclude') ids.add(task)
        else ids.delete(task)
        if(ids.size) exclusions.set(agent,ids)
        else exclusions.delete(agent)
        current.delete(agent)
        last.delete(agent)
        return response(status+' · '+excluded())
      }
      if (action==='status') return response(status+' · v'+manifest.plugin+' · DSH '+manifest.host+
        '\n'+manifest.target.provider+'/'+manifest.target.model+' · '+manifest.target.build+' · '+t.aliasOnly+
        '\n'+t.rules+' '+manifest.rules+' · '+t.evidence+' '+manifest.evidence+' · '+language(agent)+
        '\n'+t.rules+' · '+ruleIds.join(', ')+'\n'+excluded()+'\n'+hint(t))
      if (action==='on') return response(status+' · '+hint(t))
      if (action!=='preview') return response(hint(t),'error')
      const plan = task ? planFor(agent,task) : last.get(agent) ?? {selected:[],excluded:[]}
      const {text,diagnostics:d}=explain(plan,language(agent))
      const lines=[
        status+' · '+(d.selected.length?t.preview:t.none)+' · '+d.chars+' '+t.chars+' · '+d.bytes+' B',
        ...d.reasons.map(r=>r.id+' — '+r.detail),
        ...d.excluded.map(r=>t.excluded+' · '+r.id+' ['+r.reason+'] — '+r.detail)
      ]
      return response(lines.join('\n')+(text?'\n\n'+text:''))
    } catch { return response('Blindspot · '+t.error,'error') }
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
    dispose.push(ctx.on('agent/disposed',({agent})=>{disable(agent);overrides.delete(agent)}))
    dispose.push(ctx.commands.register({
      name:'blindspot', definitionId:SECTION, description:ui.description,
      input:{hint:hint(ui)}, recordInput:false, handler:command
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
          return render(current.get(agent) ?? [],language(agent))
        } catch { return '' }
      }
    }))
  } catch {
    close()
    console.warn('Blindspot · '+ui.skipped)
  }
  return close
}
