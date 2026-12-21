import {randomUUID} from 'node:crypto'
import {isAbsolute,resolve} from 'node:path'
import {digest} from './verify.mjs'

const key=path=>process.platform==='win32'?path.toLowerCase():path
const members=scope=>(scope.files??[scope]).map(s=>key(s.file))
const version=session=>digest(JSON.stringify([session.config,session.mode,session.attribution,session.reuse]))

// Gate verification only. DSH owns the write and must receive next() exactly once.
/** @param {{ get(session: object): string | undefined, host(session: object): unknown }} workingDirectory */
export function createAttempts(workingDirectory){
  const active=new Map(),owners=new WeakMap(),seen=new WeakSet()
  function owner(session){
    if(!owners.has(session))owners.set(session,{id:randomUUID(),task:randomUUID(),attempt:0,limit:1})
    return owners.get(session)
  }
  function release(job){
    if(active.get(job.session)!==job)return
    active.delete(job.session)
    job.signal?.removeEventListener('abort',job.abort)
  }
  function revoke(session,reason){
    const job=active.get(session)
    if(job)release(job)
    if(reason!=='incomplete')session.guard?.clear(reason)
    session.cancel(reason,reason==='new-task'&&session.cost?.followup===true)
    session.hints.invalidate()
    if(reason==='new-task')owner(session).task=randomUUID()
  }
  function limit(session,value){
    const state=owner(session)
    if(value!==undefined&&value!==state.limit){
      if(![1,2,4].includes(value))throw Error('invalid parallelism')
      revoke(session,'policy-change')
      state.limit=value
    }
    return state.limit
  }
  function begin(session,exec){
    if(['read','read_image'].includes(exec.name)){
      session?.hints.begin(exec,session.scope)
      return
    }
    const path=exec.arguments?.file_path
    const writes=['write','edit'].includes(exec.name)&&typeof path==='string'&&exec.host===undefined
    // An agent without an approval may still write into another agent's scope.
    let root=session?.scope.root
    if(!session&&writes&&active.size&&exec.agent.session&&workingDirectory.host(exec.agent.session)===undefined)
      root=workingDirectory.get(exec.agent.session)
    const target=writes&&root&&isAbsolute(root)?key(resolve(root,path)):
      writes&&isAbsolute(path)?key(resolve(path)):undefined
    const files=session?members(session.scope):[]
    const eligible=files.includes(target)
    // Consume even rejected write tokens so that a later retry cannot claim their completion.
    const token=exec.token
    const replay=seen.has(token)
    let unsupported=false
    if(writes&&token&&!replay){
      try{seen.add(token)}catch{unsupported=true}
    }
    const conflicts=[]
    for(const other of active.values()){
      const overlap=eligible?files.some(f=>other.files.includes(f)):
        other.files.includes(target)
      if(other.session===session||overlap)conflicts.push(other)
    }
    if(conflicts.length){
      for(const other of conflicts)revoke(other.session,'concurrent')
      if(session)session.record('held','concurrent')
      return
    }
    if(!session)return
    session.hints.begin(exec,session.scope)
    if(!eligible||!exec.token||exec.signal?.aborted)return session.begin(exec)
    if(replay||unsupported){
      session.hints.invalidate()
      return session.record(replay?'held':'unverified',replay?'replayed-token':'unsupported-token')
    }
    const state=owner(session)
    const count=active.size+1
    if(count>state.limit||[...active.values()].some(other=>count>other.limit)){
      session.hints.invalidate()
      return session.record('held','parallel-limit')
    }
    session.guard?.inspect()
    session.cost?.inspect(session)
    const job={session,files,token,limit:state.limit,signal:exec.signal,agent:exec.agent,
      hostSession:exec.agent.session,operation:exec.name,policy:version(session),
      owner:state.id,task:state.task,attempt:++state.attempt}
    job.abort=()=>{if(active.get(session)===job)revoke(session,'aborted')}
    const save=session.journal?(before,after)=>{job.journalId=session.journal.start(before,after)}:undefined
    const generation=session.begin(exec,()=>release(job),save)
    if(typeof generation!=='string')return
    job.generation=generation
    active.set(session,job)
    job.signal?.addEventListener('abort',job.abort,{once:true})
  }
  function end(session,exec,result){
    const job=active.get(session)
    if(!job||job.token!==exec.token)return
    const state=owner(session)
    if(job.agent!==exec.agent||job.hostSession!==exec.agent.session||job.operation!==exec.name||
        job.owner!==state.id||job.task!==state.task||job.attempt!==state.attempt||
        job.limit!==state.limit||job.policy!==version(session)||job.signal?.aborted||exec.signal?.aborted){
      revoke(session,'stale-attempt')
      return
    }
    release(job)
    const row=session.end(exec,result,job.generation)
    if(row)row.execution={owner:job.owner,task:job.task,attempt:job.attempt,
      policy:job.policy,generation:job.generation}
    if(row&&job.journalId){
      try{
        session.journal.finish(job.journalId,row)
        row.journalId=job.journalId
      }catch{
        revoke(session,'journal-error')
        session.record('held','journal-error')
        return
      }
    }
    if(row?.status==='passed'||row?.status==='failed')session.guard?.inspect()
    session.guard?.track(row)
    session.hints.end(exec,row,session.reuse)
  }
  function reject(session,exec){
    if(active.get(session)?.token===exec.token&&exec.token)revoke(session,'tool-error')
  }
  function close(){
    for(const session of active.keys())revoke(session,'disposed')
  }
  function busy(session){
    const files=members(session.scope)
    return [...active.values()].some(job=>files.some(f=>job.files.includes(f)))
  }
  return {begin,end,reject,limit,revoke,close,busy}
}
