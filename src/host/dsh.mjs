/** @import * as T from '../contracts.js' */
import {summary} from '../polyfill.mjs'
import {createReviews} from '../reviews.mjs'
import {randomUUID} from 'node:crypto'
import {createCost} from '../cost.mjs'
import {createMonitor} from '../guard.mjs'
import {openJournal} from '../journal.mjs'
import {createAttempts} from '../attempts.mjs'
import {bundleScope,bundlePolicy,createBundle} from '../bundle.mjs'
import {scopeFor,createSession,policy,comparisonPolicy} from '../verify.mjs'
import { orderedRules, planRequest } from '../select.mjs'
import { explain, render } from '../render.mjs'
import {languages,matchLocale,translate} from '../i18n.mjs'
import {resolveLocale} from './locale.mjs'
import manifest from '../../rules/manifest.json' with {type:'json'}
import core from '../../rules/core.json' with {type:'json'}
import pkg from '../../package.json' with {type:'json'}

/**
 * @typedef {ReturnType<typeof translate>} Messages
 * @typedef {{scope:T.Scope,nonce:string,hostSession:object,modelKey:string,expires:number} & (
 *   {incident:T.Stop,session:T.Approved} |
 *   {incident?:never,mode:T.Mode,dual:boolean,journal:boolean})} Request
 */

export const SECTION = 'dsh-blindspot'
/** @type {WeakSet<T.Host>} */
const active = new WeakSet()
const ruleIds=orderedRules().map(r=>r.id)
/** @param {Messages} t */
const hint=t=>'/blindspot on verify|repair [file | --bundle ui store state] [--compare] [--journal] | cost [start|fixed|trial|finish] | guard [recheck <transform>] | journal list|resume <id>|resolve <id>|off | auto | off | preview ['+t.task+'] | status | results | attribution on|off | reuse on|off | parallel 1|2|4 | trim observe|on|off | patch [1|2] | hint exclude|include <id> | hint reset | lang '+languages.join('|')+'|auto'

// The manifest host identifies the reference environment used by the evaluation suite.
export function compatible(info=manifest) {
  return info?.schema===1 && info.plugin===pkg.version && info.catalogSchema===core.version &&
    typeof info.host==='string' && info.host.length>0 && info.target?.provider==='deepseek-account' &&
    info.target.model==='deepseek-flash' && info.target.build==='4.1 Flash 1214'
}

/** @param {T.Model|undefined} selection */
export function supports(selection) {
  return compatible() && typeof selection?.provider==='string' && selection.provider.trim()!=='' &&
    typeof selection.model==='string' && selection.model.trim()!==''
}

/** @param {T.Model|undefined} model */
function identity(model){
  return supports(model)&&model?JSON.stringify([model.provider,model.model]):undefined
}

/** @param {string} text */
const response = (text, kind='success') => ({kind,text})

/** @param {T.Host} ctx @param {T.Agent} agent @param {T.Scope} scope @param {boolean} inspect */
function resolveScope(ctx,agent,scope,inspect=true){
  return scope.files?bundleScope(ctx,agent,scope.names,inspect):scopeFor(ctx,agent,scope.name,inspect)
}

/** @param {T.Session|undefined} session @param {Messages} t */
function access(session,t){
  return session?.scope.files?t.bundleAccess:session?.config===comparisonPolicy?t.compareAccess:t.noWriteAccess
}

/**
 * @param {T.Host} ctx
 * @param {()=>{autoHints:boolean,staleChecks?:boolean,extendedChecks?:boolean,language:string,rules:string[]}} settings
 */
export function mount(ctx,settings=()=>({autoHints:true,language:'auto',rules:ruleIds})) {
  if (!compatible() || active.has(ctx)) return () => {}
  if(typeof ctx.on!=='function'||typeof ctx.commands?.register!=='function'||
     typeof ctx.systemPrompt?.getSectionOrder!=='function'||typeof ctx.systemPrompt?.section!=='function'||
     typeof ctx.workingDirectory?.get!=='function'||typeof ctx.workingDirectory?.host!=='function'){
    console.warn('Blindspot · '+translate(resolveLocale()).skipped)
    return ()=>{}
  }
  const attempts=createAttempts(ctx.workingDirectory)
  const monitor=createMonitor()
  /** @type {WeakMap<T.Agent,T.Approved>} */
  const sessions=new WeakMap()
  /** @type {WeakMap<T.Agent,Request>} */
  const approvals=new WeakMap()
  /** @type {WeakMap<object,T.Cost>} */
  const metered=new WeakMap()
  /** @type {WeakMap<object,T.Agent>} */
  const costOwners=new WeakMap()
  /** @param {T.Agent} agent */
  function activeSession(agent){
    syncSession(agent)
    const session=sessions.get(agent)
    if(!session||closed)return
    try{
      if(session.hostSession===agent.session&&resolveScope(ctx,agent,session.scope,false).id===session.scope.id)
        return session
    }catch{}
    disable(agent)
  }
  /** @type {WeakMap<T.Agent,ReturnType<typeof planRequest>>} */
  const last = new WeakMap()
  /** @type {WeakMap<T.Agent,object>} */
  const automatic=new WeakMap()
  /** @type {WeakSet<object>} */
  const paused=new WeakSet()
  /** @param {T.Agent} agent */
  const autoEnabled=agent=>settings().autoHints&&!paused.has(agent.session)
  const defaults=resolveLocale()
  /** @type {WeakMap<T.Agent,string>} */
  const overrides=new WeakMap()
  /** @type {WeakMap<T.Agent,Set<string>>} */
  const exclusions=new WeakMap()
  /** @type {WeakMap<T.Agent,object>} */
  const sessionOwners=new WeakMap()
  /** @param {T.Agent} agent */
  function syncSession(agent){
    if(sessionOwners.get(agent)!==agent.session){
      if(sessionOwners.has(agent)){
        overrides.delete(agent)
        disable(agent)
      }
      sessionOwners.set(agent,agent.session)
    }
    const pending=approvals.get(agent)
    const approved=sessions.get(agent)
    if(!pending&&!approved)return
    let key
    try{key=identity(agent.model.current())}catch{disable(agent);return}
    if(approved&&approved.modelKey!==key)disable(agent)
    else if(pending&&pending.modelKey!==key)approvals.delete(agent)
  }
  /** @param {T.Agent} agent */
  const language=agent=>overrides.get(agent)??matchLocale(settings().language)??defaults
  /** @param {T.Agent} agent */
  function excludedIds(agent){
    const enabled=settings().rules
    const ids=new Set(exclusions.get(agent))
    for(const id of ruleIds)if(!enabled.includes(id))ids.add(id)
    return ids
  }
  /** @param {T.Agent} agent */
  const exclusionKey=agent=>[...excludedIds(agent)].sort().join(',')
  /** @param {T.Agent} agent @param {string} text */
  const planFor=(agent,text)=>planRequest(text,core,language(agent),excludedIds(agent))
  const ui=translate(defaults)
  const reviews=createReviews(
    agent=>{
      const model=agent.model.current()
      return supports(model)?JSON.stringify([model.provider,model.model,model.build??null]):undefined
    },
    (agent,id)=>(sessions.has(agent)||autoEnabled(agent))&&!excludedIds(agent).has(id),
    agent=>console.warn('Blindspot · '+translate(language(agent)).polyfillMissing),
    activeSession,()=>settings().extendedChecks!==false,()=>settings().staleChecks===true
  )

  /** @param {T.Claim} input */
  function claim({agent,message,turn}) {
    const session=activeSession(agent)
    try {
      if (message?.source?.kind !== 'user') return session?.hints.block()
      if(session?.cost.hasEnded(turn))return
      const blocks=Array.isArray(message.content)?
        message.content.filter(b=>b?.type==='text'&&typeof b.text==='string'):undefined
      const text=blocks?.map(b=>b.text).join('\n')
      const textOnly=blocks!==undefined&&blocks.length===message.content.length
      if(text&&textOnly&&session?.cost.repeatsClaim(turn,text))return
      if(costOwners.get(agent.session)!==agent)costOwners.delete(agent.session)
      reviews.claim(agent,turn)
      automatic.delete(agent)
      last.delete(agent)
      if(session){
        if(!attempts.busy(session))session.guard.inspect()
        attempts.revoke(session,'new-task')
        session.hints.stop()
      }else if(!autoEnabled(agent))return
      if(text===undefined)return
      const decision=planFor(agent,text)
      reviews.start(agent,turn,decision.candidates)
      if(!session){
        last.set(agent,decision)
        automatic.set(agent,agent.session)
        return
      }
      try{
        session.cost.claim(session,language(agent),agent.model.current(),text,turn,exclusionKey(agent),textOnly)
      }
      catch{session.cost.invalidate('snapshot')}
      session.hints.start(decision.selected,text)
      last.set(agent,decision)
    } catch { sessions.get(agent)?.hints.stop() }
  }

  /** @param {T.Agent} agent */
  function disable(agent) {
    reviews.clear(agent)
    automatic.delete(agent)
    approvals.delete(agent)
    const approved=sessions.get(agent)
    if(approved)attempts.revoke(approved,'off')
    approved?.hints.stop()
    if(approved&&metered.get(approved.hostSession)===approved.cost)metered.delete(approved.hostSession)
    sessions.delete(agent)
    exclusions.delete(agent)
    last.delete(agent)
  }

  /** @param {T.Command} input */
  function command({agent,rawInput=''}) {
    syncSession(agent)
    const previousLocale=language(agent)
    const t=translate(previousLocale)
    try {
      const parsed=/^(\S+)(?:\s+([\s\S]*))?$/.exec(rawInput.trim() || 'status')
      if(!parsed)return response(hint(t),'error')
      let [,action,task='']=parsed
      if (action==='lang') {
        const matched=matchLocale(task)
        if(task==='auto') overrides.delete(agent)
        else if(matched) overrides.set(agent,matched)
        else if(task) return response(hint(t),'error')
        const locale=language(agent)
        if(task&&locale!==previousLocale){
          const session=sessions.get(agent)
          session?.cost.invalidate('language')
          last.delete(agent)
          session?.hints.stop()
        }
        return response(translate(locale).language+' · '+locale)
      }
      if(closed)return response('Blindspot OFF','error')
      if(action==='on'&&!task)return response(t.migrate+'\n'+hint(t),'error')
      if(['exclude','include','reset'].includes(action))
        return response(t.hintOnly+'\n/blindspot hint '+action+(action==='reset'?'':' <id>'),'error')
      if(action==='hint'){
        const args=/^(exclude|include|reset)(?:\s+(\S+))?$/.exec(task)
        if(!args)return response(hint(t),'error')
        action=args[1]
        task=args[2]??''
      }
      const change=action==='exclude'||action==='include'
      if(change ? !ruleIds.includes(task) : !['on','approve','preview','attribution','reuse','trim','patch','parallel','journal','guard','cost'].includes(action) && task) return response(hint(t),'error')
      if(action==='patch'&&task&&!/^[12]$/.test(task))return response(hint(t),'error')
      if(action==='auto'){
        disable(agent)
        paused.delete(agent.session)
        return response(autoEnabled(agent)&&supports(agent.model.current())?'Blindspot AUTO':'Blindspot OFF')
      }
      if (action==='off') {
        paused.add(agent.session)
        disable(agent)
        return response('Blindspot OFF')
      }
      const modelKey=identity(agent.model.current())
      if(!modelKey){
        disable(agent)
        return response('Blindspot OFF · '+t.supported)
      }
      if(action==='on'){
        approvals.delete(agent)
        const journal=task.endsWith(' --journal')
        if(journal)task=task.slice(0,-' --journal'.length).trimEnd()
        const flag=' --compare'
        const dual=task.endsWith(flag)
        if(dual)task=task.slice(0,-flag.length).trimEnd()
        const [mode,...args]=task.split(/\s+/u)
        const bundle=args[0]==='--bundle'
        if((mode!=='verify'&&mode!=='repair')||(dual&&mode!=='repair')||
          (bundle?args.length!==4:args.length>1))return response(hint(t),'error')
        const config=bundle?bundlePolicy(dual):dual?comparisonPolicy:policy
        const nonce=randomUUID().slice(0,8)
        let scope
        try{scope=bundle?bundleScope(ctx,agent,args.slice(1)):scopeFor(ctx,agent,args[0]??'label.js')}
        catch{return response(t.unsafeScope,'error')}
        approvals.set(agent,{scope,mode,dual,journal,nonce,modelKey,hostSession:agent.session,expires:Date.now()+60000})
        return response([bundle?t.bundleApproval:t.approval,scope.file,mode+' · '+config.checker+' · '+policy.maxBytes+' B · '+policy.maxMs+' ms',
          ...(journal?[t.journalApproval]:[]),
          ...(mode==='repair'?[config.transforms.join(' + ')+' · max '+config.maxAttempts]:[]),
          bundle?t.bundleAccess:dual?t.compareAccess:t.noWriteAccess,'/blindspot approve '+nonce].join('\n'))
      }
      if(action==='approve'){
        const request=approvals.get(agent)
        approvals.delete(agent)
        if(!request||request.modelKey!==modelKey||request.hostSession!==agent.session||request.nonce!==task||Date.now()>=request.expires)return response(t.unsafeScope,'error')
        try{
          const scope=resolveScope(ctx,agent,request.scope)
          if(scope.id!==request.scope.id)return response(t.unsafeScope,'error')
          if(request.incident){
            const current=activeSession(agent)
            if(current!==request.session||attempts.busy(current)||
               !current.guard.review(request.incident.transform,request.incident))
              return response(t.unsafeScope,'error')
            attempts.revoke(current,'policy-change')
            return response('Blindspot ON · '+current.mode+' · '+request.incident.transform)
          }
          // Some Cordis hosts throw on undeclared service reads. Unknown version
          // disables cost experiments without affecting approval.
          let version
          try{if(Object.hasOwn(ctx,'version'))version=ctx.version}catch{version=undefined}
          const cost=createCost(version)
          const approved=scope.files?createBundle(scope,request.mode,request.dual,cost)
            :createSession(scope,request.mode,request.dual,cost)
          if(request.journal)approved.journal=openJournal(approved)
          const guard=monitor(approved)
          approved.guard=guard
          guard.load()
          const previous=sessions.get(agent)
          if(previous)attempts.revoke(previous,'replaced')
          previous?.hints.stop()
          reviews.clear(agent)
          automatic.delete(agent)
          last.delete(agent)
          if(previous&&metered.get(previous.hostSession)===previous.cost)metered.delete(previous.hostSession)
          sessions.set(agent,Object.assign(approved,{cost,guard,modelKey,hostSession:agent.session}))
        }catch{return response(t.unsafeScope,'error')}
      }
      const session=activeSession(agent)
      const status=session?'Blindspot ON · '+session.mode:autoEnabled(agent)?'Blindspot AUTO · verify OFF':'Blindspot OFF'
      if(action==='cost'){
        if(!session)return response(hint(t),'error')
        const cost=session.cost
        if(!task)return response(JSON.stringify(cost.report()))
        if(attempts.busy(session))return response(hint(t),'error')
        if(task==='finish'&&cost.active){
          session.guard.inspect()
          session.refresh()
          if(metered.get(agent.session)===cost)metered.delete(agent.session)
          return response(JSON.stringify(cost.finish(session,language(agent),agent.model.current(),exclusionKey(agent))))
        }
        if(!['fixed','trial','start'].includes(task)||metered.has(agent.session)||!cost.start(task))
          return response(hint(t),'error')
        costOwners.set(agent.session,agent)
        metered.set(agent.session,cost)
        return response(status+' · cost '+task)
      }
      if(session&&!attempts.busy(session)&&['results','status','guard','patch'].includes(action))session.guard.inspect()
      if(action==='guard'){
        if(!session)return response(hint(t),'error')
        session.refresh()
        if(!task)return response(JSON.stringify(session.guard.status()))
        approvals.delete(agent)
        const match=/^recheck (\S+)$/u.exec(task)
        if(!match||session.mode!=='repair'||attempts.busy(session))return response(hint(t),'error')
        const incident=session.guard.review(match[1])
        if(!incident)return response(t.guardHeld,'error')
        const nonce=randomUUID().slice(0,8)
        approvals.set(agent,{session,incident,nonce,modelKey,scope:session.scope,hostSession:agent.session,expires:Date.now()+60000})
        return response([t.guardApproval,session.scope.file,incident.transform,'/blindspot approve '+nonce].join('\n'))
      }
      if(action==='journal'){
        if(!session?.journal)return response(t.journalApproval,'error')
        if(task==='list')return response(JSON.stringify(session.journal.list()))
        if(task==='off'){
          session.cost.invalidate('configuration')
          attempts.revoke(session,'journal-off')
          session.journal=undefined
          return response('journal OFF')
        }
        const match=/^(resume|resolve) ([a-f0-9-]{36})$/u.exec(task)
        if(!match||attempts.busy(session))return response(hint(t),'error')
        session.cost.invalidate('journal-review')
        attempts.revoke(session,'journal-review')
        try{
          if(match[1]==='resolve'){
            session.journal.resolve(match[2])
            return response('resolved '+match[2])
          }
          return response(JSON.stringify(session.journal.resume(match[2])))
        }catch{
          session.record('held','journal-error')
          return response(t.error,'error')
        }
      }
      if(action==='parallel'){
        if(!session||!['1','2','4'].includes(task))return response(hint(t),'error')
        if(attempts.limit(session)!==Number(task))session.cost.invalidate('configuration')
        return response(status+' · parallel '+attempts.limit(session,Number(task)))
      }
      if(action==='trim'){
        if(session?.scope.files)return response(t.bundleAccess,'error')
        if(!session||!['observe','on','off'].includes(task))return response(hint(t),'error')
        if(session.hints.stats.mode!==task)session.cost.invalidate('configuration')
        session.hints.setMode(task)
        return response(status+' · trim '+task)
      }
      if(action==='reuse'){
        if(session&&!('setReuse' in session))return response(t.bundleAccess,'error')
        if(!session||!['on','off'].includes(task))return response(hint(t),'error')
        if(session.reuseRequested!==(task==='on')){
          session.cost.invalidate('configuration')
          attempts.revoke(session,'policy-change')
          session.setReuse(task==='on')
        }
        return response(status+' · reuse '+session.reuse)
      }
      if(action==='attribution'){
        if(session&&!('setAttribution' in session))return response(t.bundleAccess,'error')
        if(!session||!['on','off'].includes(task))return response(hint(t),'error')
        if(session.attribution!==task){
          session.cost.invalidate('configuration')
          attempts.revoke(session,'policy-change')
          session.setAttribution(task==='on')
        }
        return response(status+' · attribution '+session.attribution)
      }
      const diagnostics=(action==='status'||action==='results')?reviews.results(agent,session):undefined
      const polyfillReport=diagnostics?.report
      const comparison=diagnostics?session?.cost.comparison():undefined
      const stale=diagnostics?.stale
      const persist=diagnostics?.persist??null
      const finding=polyfillReport&&summary(polyfillReport)
      if(action==='results')return response(JSON.stringify({polyfill:finding??null,polyfillReport,persist,stale,comparison,policy:session?.config??policy,cost:session?.cost.report().active??null,guard:session?.guard.status()??null,journal:!!session?.journal,parallel:session?attempts.limit(session):null,trim:session?.hints.stats??null,reuse:session?.reuse??null,attribution:session?.attribution??null,records:session?.records??[]}))
      if(action==='patch')return response(session?.patch(task?Number(task):undefined)??t.noPatch)
      const latest=session?.records.at(-1)
      const excluded=()=>t.sessionExcluded+' · '+(ruleIds.filter(id=>excludedIds(agent).has(id)).join(', ')||'—')
      if(change||action==='reset'){
        const before=excludedIds(agent)
        const ids=new Set(exclusions.get(agent))
        if(action==='reset') ids.clear()
        else if(action==='exclude') ids.add(task)
        else ids.delete(task)
        if(ids.size) exclusions.set(agent,ids)
        else exclusions.delete(agent)
        const after=excludedIds(agent)
        if(before.size===after.size&&[...before].every(id=>after.has(id)))return response(status+' · '+excluded())
        session?.cost.invalidate('configuration')
        if(session?.cost.active)session.cost.inspect(session,exclusionKey(agent))
        sessions.get(agent)?.hints.stop()
        reviews.clear(agent)
        last.delete(agent)
        return response(status+' · '+excluded())
      }
      if (action==='status') return response(status+' · v'+manifest.plugin+
        (comparison?'\ncost · '+comparison.policy+' · fixed / trial · '+comparison.pairs+' pairs · '+comparison.reason+
          '\n'+comparison.unit+' · '+(comparison.fixed??'—')+' / '+(comparison.trial??'—')+' · follow-ups '+comparison.followUpRequests:'')+
        (stale?'\nstale · '+stale.source+' · '+stale.outcome+(stale.outcome==='failed'?' · '+stale.violations.join(', ')+' · '+JSON.stringify(stale.example):''):'')+
        (persist?'\npersist · '+persist.outcome+' · '+(persist.failures??[]).join(', '):'')+
        (finding?'\n'+(finding==='missing-fallback'?t.polyfillMissing:t.polyfillUnknown):'')+
        (polyfillReport?.details.slice().sort((a,b)=>Number(b.reason==='unguarded')-Number(a.reason==='unguarded')).slice(0,5).map(d=>'\n'+d.source+' #'+d.input+' · '+d.reason+' · '+[d.block||'—',d.line,d.column].filter(v=>v!==null).join(':')).join('')??'')+
        '\n'+t.aliasOnly+' · '+manifest.target.build+
        '\n'+t.rules+' '+manifest.rules+' · '+t.evidence+' '+manifest.evidence+' · '+language(agent)+
        '\n'+t.rules+' · '+ruleIds.join(', ')+'\n'+excluded()+
        (session?'\n'+session.scope.file+' · '+session.config.checker+(session.journal?' · --journal':'')+(session.config.maxAttempts===2?' · --compare':'')+' · parallel '+attempts.limit(session)+' · attribution '+session.attribution+' · reuse '+session.reuse+' · trim '+session.hints.stats.mode+' · '+access(session,t):'')+
        (session?.guard.verifyOnly?'\n'+t.guardHeld+' · verify-only':'')+
        (session?.guard.status().blocked.length?'\n'+t.guardHeld+' · '+session.guard.status().blocked.join(', '):'')+
        (latest?'\n'+[...new Set([latest.status,latest.reason,latest.attribution??'unknown'])].join(' · '):'')+'\n'+hint(t))
      if(action==='approve')return response(status+' · '+access(session,t),session?'success':'error')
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

  /** @type {Array<()=>void>} */
  const dispose = []
  let closed = false
  function close() {
    if (closed) return
    closed = true
    attempts.close()
    for (const release of dispose.splice(0).reverse()) {
      try { release() } catch { /* host may have disposed the registration */ }
    }
    active.delete(ctx)
  }

  active.add(ctx)
  try {
    // Exact Connection routes are owner-only. Never activate or reopen a session.
    function attachPanel(){
      return ctx.inject?.(['connection','sessions'],scope=>{
        const method='blindspot/diagnostics'
        scope.connection.fetch.register({
          path:'/api/'+method,methods:['POST'],requestBody:'buffered',
          async fetch(request){
            const body=await request.json().catch(()=>null)
            const id=body?.payload?.args?.sessionId
            if(body?.type!=='client-request'||body.method!==method||typeof body.rpcId!=='string'||
               typeof id!=='string'||!id||id.length>512)return new Response(null,{status:400})
            const session=scope.sessions.get(id)
            const owner=!closed&&session?.id===id?costOwners.get(session):undefined
            const comparison=owner&&owner.session===session?activeSession(owner)?.cost.comparison():undefined
            const {report,persist,stale}=!closed&&session?.id===id?reviews.panel(session):{report:null,persist:null}
            return Response.json({type:'server-response',rpcId:body.rpcId,
              result:{ok:true,value:{sessionId:id,report,persist,stale,comparison}}},{headers:{'cache-control':'no-store'}})
          }
        })
      })
    }
    try{
      const panel=attachPanel()
      if(panel)dispose.push(()=>panel.dispose())
    }catch{
      // Optional in older hosts. Command registration must still proceed.
      console.warn('Blindspot · '+ui.panelUnavailable)
    }
    dispose.push(ctx.on('agent/inbox/claimed',claim))
    dispose.push(ctx.on('session/event',(host,event)=>{
      if(closed)return
      reviews.observe(host,event)
      const cost=metered.get(host)
      if(!cost)return
      try{cost.event(event)}catch{cost.invalidate('usage')}
    }))
    // Observe after host authorization. Never alter arguments, decisions or tool results.
    dispose.push(ctx.on('tools/execute',async(exec,next)=>{
      const session=activeSession(exec.agent)
      try{attempts.begin(session,exec)}catch{
        if(session){
          attempts.revoke(session,'observer')
          session.hints.block()
          session.record('unverified','observer')
        }
      }
      if(session&&['write','edit'].includes(exec.name)){
        try{reviews.begin(exec)}catch{ /* Diagnostics never block tool execution. */ }
      }
      try{return await next()}catch(error){
        reviews.reject(exec)
        if(session)attempts.reject(session,exec)
        throw error
      }
    }))
    dispose.push(ctx.on('tools/result',(exec,result)=>{
      const session=activeSession(exec.agent)
      if(session){
        let row
        try{
          row=attempts.end(session,exec,result)
        }catch{session.hints.block();session.record('unverified','observer')}
        try{reviews.end(exec,result,session,row)}catch{ /* Diagnostics never change verification. */ }
      }
    }))
    dispose.push(ctx.on('agent/status',({agent,status})=>{
      if(status==='idle'){
        automatic.delete(agent)
        reviews.finish(agent)
        sessions.get(agent)?.hints.stop()
        const session=activeSession(agent)
        if(session&&!attempts.busy(session))session.guard.inspect()
        if(session)attempts.revoke(session,'incomplete')
        session?.refresh()
      }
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
          const session=activeSession(agent)
          const pending=approvals.get(agent)
          if(pending&&modelSelection&&pending.modelKey!==identity(modelSelection))approvals.delete(agent)
          if (!supports(modelSelection)||(session&&session.modelKey!==identity(modelSelection))) {
            if (modelSelection) disable(agent)
            return ''
          }
          if(!session){
            if(!agent.session||automatic.get(agent)!==agent.session||!autoEnabled(agent)){
              automatic.delete(agent)
              return ''
            }
            const plan=last.get(agent)
            return plan?render(plan.selected,language(agent)):''
          }
          if(session.cost.active)session.cost.inspect(session,exclusionKey(agent))
          return session.hints.assemble(session,language(agent))
        } catch { return '' }
      }
    }))
  } catch {
    close()
    console.warn('Blindspot · '+ui.skipped)
  }
  return close
}
