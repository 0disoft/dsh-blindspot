/** @import * as T from './contracts.js' */
import {resolve} from 'node:path'
import {checkStale,staleReply} from './stale.mjs'
import {snapshot} from './verify.mjs'
import {identify,modules,persistDiagnostic} from './flow.mjs'
import {combineReports,checkReply,checkWrite,emptyReport} from './polyfill.mjs'

/** @typedef {{candidate:boolean,approval:'none'|'single'|'bundle',extended:boolean,staleChecks?:boolean}} Conditions */
/** @typedef {Partial<Record<'reply'|'write'|'edit',(context:Conditions)=>boolean>>} Inputs */
/** @param {Conditions} context */
const bundleCheck=context=>context.approval==='bundle'&&context.extended
/** @param {Conditions} context */
const staleReplyEnabled=context=>context.candidate&&context.extended&&context.staleChecks===true
/** @param {Conditions} context */
const staleFile=context=>context.approval!=='none'&&staleReplyEnabled(context)
/** @type {Readonly<Record<string,Inputs>>} */
export const diagnosticRules=Object.freeze({
  missing:{},
  atomic:{},
  batch:{},
  parity:{},
  stale:{reply:staleReplyEnabled,write:staleFile,edit:staleFile},
  text:{
    reply:context=>context.candidate,
    write:context=>context.candidate&&context.approval!=='none',
    edit:context=>context.candidate&&context.approval!=='none'&&context.extended
  },
  persist:{write:bundleCheck,edit:bundleCheck}
})

/** @param {string} id @param {'reply'|'write'|'edit'} input @param {Conditions} context */
export function accepts(id,input,context){
  return diagnosticRules[id]?.[input]?.(context)??false
}

/** @typedef {{agent:T.Agent,host:object,turn:number,model:string,id:symbol,open:boolean,text:boolean,stale:boolean,late?:T.StaleReport,file?:{session:T.Approved,hashes:string[],late?:T.StaleReport,report?:T.PolyfillReport,operation:"edit"|"write",index:number},report:T.PolyfillReport}} Review */

/**
 * One request owns both message observations and pending write tokens.
 * Closing retains the last diagnostic for status, clearing revokes it.
 * @param {(agent:T.Agent)=>string|undefined} modelKey
 * @param {(agent:T.Agent,id:string)=>boolean} enabled
 * @param {(agent:T.Agent)=>void} warn
 * @param {(agent:T.Agent)=>T.Approved|undefined} active
 * @param {()=>boolean} extended
 * @param {()=>boolean} [staleChecks]
 */
export function createReviews(modelKey,enabled,warn,active,extended,staleChecks=()=>false){
  /** @type {WeakMap<object,{agent:T.Agent,session:T.Approved,operation:"write"|"edit",hashes:string[],report:T.PersistReport}>} */
  const persisted=new WeakMap()
  /** @type {WeakMap<object,{agent:T.Agent,turn:number,open:boolean}>} */
  const turns=new WeakMap()
  /** @param {T.Agent} agent @param {number} turn */
  function claim(agent,turn){
    const previous=hosts.get(agent.session)
    if(previous)clear(previous.agent)
    clear(agent)
    persisted.delete(agent.session)
    turns.set(agent.session,{agent,turn,open:true})
  }
  /** @type {WeakMap<T.Approved,{last:string,entries:Map<string,T.PolyfillReport>}>} */
  const caches=new WeakMap()
  /** @param {T.Approved} session @param {T.FileScope} file @param {string} hash @param {string} source @param {string|null|undefined} before @returns {T.PolyfillReport} */
  function inspectApproved(session,file,hash,source,before){
    const key='segmenter@3:'+file.id+':'+hash
    const previous=caches.get(session)
    /** @type {Map<string,T.PolyfillReport>} */
    const entries=session.reuse==='on'&&previous&&previous.last===before?previous.entries:new Map()
    const cached=entries.get(key)
    const report=cached??emptyReport()
    if(!cached)checkWrite(source,report)
    if(session.reuse==='on'){
      entries.set(key,report)
      const oldest=entries.keys().next()
      if(entries.size>16&&!oldest.done)entries.delete(oldest.value)
      caches.set(session,{last:hash,entries})
    }else caches.delete(session)
    const method=cached?'reused':'full'
    return {...report,method}
  }
  /** @type {WeakMap<object,Review>} */
  const hosts=new WeakMap()
  /** @type {WeakMap<T.Agent,Review>} */
  const agents=new WeakMap()
  // Remember consumed tokens without retaining agents or sessions.
  /** @type {WeakMap<object|symbol,symbol|null>} */
  const writes=new WeakMap()

  /** @param {T.Agent} agent */
  function clear(agent){
    if(persisted.get(agent.session)?.agent===agent)persisted.delete(agent.session)
    const review=agents.get(agent)
    if(!review)return
    review.open=false
    if(hosts.get(review.host)===review)hosts.delete(review.host)
    agents.delete(agent)
  }
  /** @param {T.Agent} agent @param {number} turn @param {{id:string}[]} candidates */
  function start(agent,turn,candidates){
    /** @param {string} id */
    const eligible=id=>accepts(id,'reply',{candidate:candidates.some(rule=>rule.id===id),
      approval:'none',extended:extended(),staleChecks:staleChecks()})
    const text=eligible('text'),stale=eligible('stale')
    if(!text&&!stale)return
    clear(agent)
    const model=modelKey(agent)
    if(!model)return
    const host=agent.session
    const previous=hosts.get(host)
    if(previous)clear(previous.agent)
    const review={agent,host,turn,model,id:Symbol(),text,stale,open:true,report:emptyReport()}
    agents.set(agent,review)
    hosts.set(host,review)
  }
  /** @param {T.Agent} agent */
  function current(agent){
    const review=agents.get(agent)
    if(!review)return
    if(review.host===agent.session&&review.model===modelKey(agent)){
      review.text=review.text&&enabled(agent,'text')
      review.stale=review.stale&&extended()&&staleChecks()&&enabled(agent,'stale')
      if(review.text||review.stale)return review
    }
    clear(agent)
  }
  /** @param {Review} review @param {(out:T.PolyfillReport)=>void} inspect */
  function record(review,inspect){
    const prior=review.report.state
    inspect(review.report)
    if(prior!=='missing-fallback'&&review.report.state==='missing-fallback')warn(review.agent)
  }
  /** @param {object} host @param {T.HostEvent} event */
  function observe(host,event){
    const request=turns.get(host)
    if(request&&event.type==='turn/end'&&request.turn===event.data?.turn)request.open=false
    const review=hosts.get(host)
    if(!review?.open||event.data?.turn!==review.turn)return
    if(event.type==='turn/end')review.open=false
    if(event.type!=='assistant/message'||!Array.isArray(event.data.message?.content))return
    try{
      const source=event.data.message.source
      const model=review.agent.model.current()
      if(source&&(source.provider!==model.provider||source.model!==model.model||
         source.build!==undefined&&model.build!==undefined&&source.build!==model.build))return
      const content=event.data.message.content
      if(current(review.agent)!==review)return
      if(review.stale)review.late=staleReply(content)??review.late
      if(review.text)record(review,out=>checkReply(content,out))
    }catch{if(review.text&&review.report.state!=='missing-fallback')review.report.state='unverified'}
  }
  /** @param {T.Exec} exec */
  function begin(exec){
    const request=turns.get(exec.agent.session)
    if(request&&request.agent!==exec.agent)return
    const prior=agents.get(exec.agent)
    if(prior)prior.file=undefined
    persisted.delete(exec.agent.session)
    if(!exec.token||writes.has(exec.token))return
    const review=current(exec.agent)
    writes.set(exec.token,review?.open&&exec.host===undefined&&!exec.signal?.aborted?review.id:null)
  }
  /** @param {T.Exec} exec */
  function reject(exec){
    if(exec.token&&writes.has(exec.token))writes.set(exec.token,null)
  }
  /** @param {T.Exec} exec @param {T.Result} result @param {T.Approved} session @param {T.Row|undefined} row */
  function end(exec,result,session,row){
    const {agent,token,name}=exec
    const scope=session.scope
    const files=scope.files??[scope]
    const path=exec.arguments?.file_path
    const index=files.findIndex(f=>f.file===result.value?.path)
    if(!token||!row?.execution||!row.after||!(row.verification||row.members)||result.isError!==false||exec.host!==undefined||
       exec.signal?.aborted||typeof path!=='string'||index<0||resolve(scope.root,path)!==files[index].file||
       ['changed','timeout','unchanged','reuse-mismatch'].includes(row.reason)||
       (name!=='write'&&name!=='edit'))return
    const review=current(agent)
    /** @type {Conditions} */
    const context={candidate:!!review?.open&&writes.get(token)===review.id,
      approval:scope.files?'bundle':'single',extended:extended(),staleChecks:staleChecks()}
    const js=/\.[cm]?js$/i.test(files[index].file)
    const text=js&&review?.text&&accepts('text',name,context)
    const stale=js&&review?.stale&&accepts('stale',name,context)
    reject(exec)
    const request=turns.get(agent.session)
    const bundle=accepts('persist',name,context)&&(!request||request.agent===agent&&request.open)&&enabled(agent,'persist')
    if(!text&&!stale&&!bundle)return
    const snapshots=files.map(snapshot)
    const hashes=snapshots.map(s=>s.hash)
    if(hashes.some((hash,i)=>hash!==(scope.files?row.members?.[i]:row.after)))return
    if(bundle){
      const ids=identify(modules(files),snapshots.map(s=>s.source))
      persisted.set(agent.session,{agent,session,operation:name,hashes,report:persistDiagnostic(ids)})
    }
    const {source,hash}=snapshots[index]
    if((!text&&!stale)||source===null||!review)return
    const prior=review.report.state
    const report=text?inspectApproved(session,files[index],hash,source,row.before):undefined
    const late=stale?checkStale(source,name):undefined
    review.file={session,hashes,report,late,operation:name,index}
    if(prior!=='missing-fallback'&&report?.state==='missing-fallback')warn(agent)
  }

  // The validator lives for one synchronous query. Never share evidence across approvals.
  /** @param {T.Approved} [session] */
  function queryValidator(session){
    let checked=session
    const refreshed=session?.refresh()
    let expected=refreshed?.expected
    let matches=refreshed?.matches??false
    /** @param {T.Agent} agent @param {T.Approved} approval @param {string[]} hashes */
    return function valid(agent,approval,hashes){
      try{
        if(active(agent)!==approval)return false
        if(checked===approval&&expected?.length===hashes.length&&expected.every((v,i)=>v===hashes[i]))
          return matches
        checked=approval
        expected=hashes
        matches=false
        matches=(approval.scope.files??[approval.scope]).every((file,i)=>snapshot(file).hash===hashes[i])
        return matches
      }catch{return false}
    }
  }
  /** @param {Review} review @param {ReturnType<typeof queryValidator>} valid */
  function combined(review,valid){
    const {file,report}=review
    if(!file)return review.text?report:emptyReport()
    /** @type {Conditions} */
    const context={candidate:true,approval:file.session.scope.files?'bundle':'single',
      extended:extended(),staleChecks:staleChecks()}
    if(!valid(review.agent,file.session,file.hashes)||
       !(review.text&&file.report&&accepts('text',file.operation,context)||
         review.stale&&file.late&&accepts('stale',file.operation,context))){
      review.file=undefined
      caches.delete(file.session)
      return review.text?report:emptyReport()
    }
    if(!review.text||!file.report)return review.text?report:emptyReport()
    const details=file.report.details.map(d=>({...d,source:file.operation,input:report.inputs+1,
      ...(file.session.scope.files?{member:file.index+1}:{})}))
    return combineReports(report,{...file.report,details})
  }
  /** @param {object} host @param {ReturnType<typeof queryValidator>} valid */
  function persist(host,valid){
    const item=persisted.get(host)
    if(!item)return null
    if(accepts('persist',item.operation,{candidate:false,approval:'bundle',extended:extended()})&&
       enabled(item.agent,'persist')&&valid(item.agent,item.session,item.hashes))return item.report
    persisted.delete(host)
    return null
  }
  /** @param {T.Agent} agent */
  function finish(agent){
    const request=turns.get(agent.session)
    if(request?.agent===agent)request.open=false
    const review=agents.get(agent)
    if(review)review.open=false
  }
  /** @param {T.Agent} agent @param {T.Approved} [session] */
  function results(agent,session){
    const valid=queryValidator(session)
    const review=current(agent)
    const report=review?combined(review,valid):emptyReport()
    return {report,stale:lateResult(review),persist:session?persist(agent.session,valid):null}
  }
  /** @param {Review|undefined} review */
  function lateResult(review){
    return review?.stale?review.file?.late??review.late:undefined
  }
  /** @param {object} host */
  function panel(host){
    const valid=queryValidator()
    const owner=hosts.get(host)
    const review=owner&&current(owner.agent)===owner?owner:undefined
    const report=review?combined(review,valid):null
    return {stale:lateResult(review),report:report?.details.length?report:null,persist:persist(host,valid)}
  }
  return {claim,start,clear,finish,observe,begin,reject,end,results,panel}
}
