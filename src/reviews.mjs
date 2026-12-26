/** @import * as T from './contracts.js' */
import {resolve} from 'node:path'
import {snapshot} from './verify.mjs'
import {identify,modules,persistDiagnostic} from './flow.mjs'
import {combineReports,checkReply,checkWrite,emptyReport} from './polyfill.mjs'

/** @typedef {{agent:T.Agent,host:object,turn:number,model:string,id:symbol,open:boolean,file?:{session:T.Approved,hashes:string[],report:T.PolyfillReport,operation:"edit"|"write",index:number},report:T.PolyfillReport}} Review */

/**
 * One request owns both message observations and pending write tokens.
 * Closing retains the last diagnostic for status, clearing revokes it.
 * @param {(agent:T.Agent)=>string|undefined} modelKey
 * @param {(agent:T.Agent)=>boolean} enabled
 * @param {(agent:T.Agent)=>void} warn
 * @param {(agent:T.Agent)=>T.Approved|undefined} active
 * @param {()=>boolean} extended
 * @param {(agent:T.Agent)=>boolean} persistEnabled
 */
export function createReviews(modelKey,enabled,warn,active,extended,persistEnabled){
  /** @type {WeakMap<object,{agent:T.Agent,session:T.Approved,hashes:string[],report:T.PersistReport}>} */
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
    const key='segmenter@2:'+file.id+':'+hash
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
  /** @param {T.Agent} agent @param {number} turn */
  function start(agent,turn){
    clear(agent)
    const model=modelKey(agent)
    if(!model)return
    const host=agent.session
    const previous=hosts.get(host)
    if(previous)clear(previous.agent)
    const review={agent,host,turn,model,id:Symbol(),open:true,report:emptyReport()}
    agents.set(agent,review)
    hosts.set(host,review)
  }
  /** @param {T.Agent} agent */
  function current(agent){
    const review=agents.get(agent)
    if(!review)return
    if(review.host===agent.session&&review.model===modelKey(agent)&&enabled(agent))return review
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
      if(current(review.agent)===review)record(review,out=>checkReply(content,out))
    }catch{if(review.report.state!=='missing-fallback')review.report.state='unverified'}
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
       (name!=='write'&&!(name==='edit'&&extended())))return
    const review=current(agent)
    const text=review?.open&&writes.get(token)===review.id&&/\.[cm]?js$/i.test(files[index].file)
    reject(exec)
    const request=turns.get(agent.session)
    const bundle=scope.files&&(!request||request.agent===agent&&request.open)&&extended()&&persistEnabled(agent)
    if(!text&&!bundle)return
    const snapshots=files.map(snapshot)
    const hashes=snapshots.map(s=>s.hash)
    if(hashes.some((hash,i)=>hash!==(scope.files?row.members?.[i]:row.after)))return
    if(bundle){
      const ids=identify(modules(files),snapshots.map(s=>s.source))
      persisted.set(agent.session,{agent,session,hashes,report:persistDiagnostic(ids)})
    }
    const {source,hash}=snapshots[index]
    if(!text||source===null||!review)return
    const prior=review.report.state
    const report=inspectApproved(session,files[index],hash,source,row.before)
    review.file={session,hashes,report,operation:name==='edit'?'edit':'write',index}
    if(prior!=='missing-fallback'&&report.state==='missing-fallback')warn(agent)
  }

  /** @param {T.Agent} agent @param {T.Approved} session @param {string[]} hashes */
  function valid(agent,session,hashes){
    try{
      return active(agent)===session&&(session.scope.files??[session.scope]).every((file,i)=>snapshot(file).hash===hashes[i])
    }catch{return false}
  }
  /** @param {Review} review */
  function combined(review){
    const {file,report}=review
    if(!file)return report
    if(!valid(review.agent,file.session,file.hashes)||file.operation==='edit'&&!extended()){
      review.file=undefined
      caches.delete(file.session)
      return report
    }
    const details=file.report.details.map(d=>({...d,source:file.operation,input:report.inputs+1,
      ...(file.session.scope.files?{member:file.index+1}:{})}))
    return combineReports(report,{...file.report,details})
  }
  /** @param {object} host */
  function persist(host){
    const item=persisted.get(host)
    if(!item)return null
    if(extended()&&persistEnabled(item.agent)&&valid(item.agent,item.session,item.hashes))return item.report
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
  /** @param {T.Agent} agent */
  function result(agent){
    const review=current(agent)
    return review?combined(review):emptyReport()
  }
  /** @param {object} host */
  function panel(host){
    const review=hosts.get(host)
    if(!review||current(review.agent)!==review)return null
    const report=combined(review)
    return report.details.length?report:null
  }
  return {claim,start,clear,finish,observe,begin,reject,end,result,panel,persist}
}
