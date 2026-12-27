/** @import * as T from './contracts.js' */
import {randomUUID} from 'node:crypto'
import {digest,snapshot} from './verify.mjs'
import manifest from '../rules/manifest.json' with {type:'json'}

/**
 * @typedef {{host:string|null,provider:string,model:string,build:string|null,reasoningEffort:string|null,plugin:string,rules:string,language:string}} Environment
 * @typedef {{environment?:Environment,key?:string,arm:string,success:boolean,critical:boolean,tokens:number|null,
 *   valid:boolean,reason?:string,id:string,language?:string,calls:number,claims:number,
 *   aborted:number,checks:number,reused:number,candidates:number,omittedBytes:number}} CostRow
 * @typedef {{environment?:Environment,id:string,kind:string,arm:string,policy:string,turns:Map<number,string|null>,ended:Map<number,string|undefined>,
 *   metered:Set<number>,seen:Set<number>,claims:number,calls:number,aborted:number,checks:number,
 *   reused:number,candidates:number,total:number,complete:boolean,critical:boolean,missing?:boolean,
 *   invalid?:string,turn?:number,signature?:string,excluded?:string,language?:string,initialBytes?:number,
 *   effort?:string|null,initialRegressions?:number,initialStops?:string,key?:string,decision?:string}} Task
 */
/** @param {number} n */
const count=n=>Number.isSafeInteger(n)&&n>=0
const target=manifest.target
/** @param {T.Model|undefined} m @returns {m is T.Model} */
const matches=m=>!!m&&Object.hasOwn(manifest.observations,m.provider)&&
  (m.provider==='commandcode'?manifest.observations.commandcode:target.model)===m.model

// DSH reports cache reads and writes separately. Reasoning is part of output.
/** @param {T.Usage|undefined} u */
export function tokens(u){
  if(!u)return null
  const {cacheReadTokens=0,cacheWriteTokens=0}=u
  const parts=[u.inputTokens,u.outputTokens,cacheReadTokens,cacheWriteTokens]
  if(!parts.every(count))return null
  const total=parts.reduce((a,b)=>a+b,0)
  return count(total)&&total>0&&(u.totalTokens===undefined||u.totalTokens===total)?total:null
}

/** @param {CostRow[]} rows */
function summarize(rows){
  const successes=rows.filter(r=>r.success).length
  const sum=rows.reduce((n,r)=>n+(r.tokens??0),0)
  const total=rows.every(r=>r.tokens!==null&&count(r.tokens))&&count(sum)?sum:null
  return {tasks:rows.length,successes,total,perSuccess:successes&&total!==null?total/successes:null}
}

// Compare totals per success before rounding either average. 85% = 17/20.
/** @param {ReturnType<typeof summarize>} base @param {number|null} total @param {number} successes */
function compareCost(base,total,successes){
  if(!base.total||!base.successes||!total||!successes)return {saving:null,qualifies:false}
  const reference=BigInt(base.total)*BigInt(successes)
  const actual=BigInt(total)*BigInt(base.successes)
  return {saving:Number(reference-actual)/Number(reference),qualifies:20n*actual<=17n*reference}
}

// Invalid runs retire the entire preceding window. Never drop only the expensive arm.
/** @param {CostRow[]} history @param {string|undefined} key */
export function assess(history,key){
  /** @type {CostRow[]} */
  const fixed=[]
  /** @type {CostRow[]} */
  const trial=[]
  let pending,reason='insufficient'
  for(const row of history){
    if(row.key!==key)continue
    if(!row.valid||row.critical||row.reason==='restricted'||row.tokens===null||!count(row.tokens)||row.tokens===0){
      fixed.length=trial.length=0
      pending=undefined
      reason=row.critical?'regression':row.reason??'incomplete'
    }else if(row.arm==='fixed'){
      if(pending){fixed.length=trial.length=0;reason='unpaired'}
      pending=row
    }else if(row.arm==='trial'&&pending){
      fixed.push(pending)
      trial.push(row)
      pending=undefined
      reason='insufficient'
    }
  }
  const base=summarize(fixed),test=summarize(trial)
  const {saving,qualifies}=compareCost(base,test.total,test.successes)
  if(pending)reason='unpaired'
  else if(fixed.length>=3){
    if(test.successes<base.successes||fixed.some((f,i)=>f.success&&!trial[i].success))reason='completion'
    else if(!qualifies)reason='cost'
    else reason='qualified'
  }
  return {policy:reason==='qualified'?'lean':'fixed',reason,pairs:fixed.length,
    fixed:base,trial:test,saving,canTrial:!!pending}
}

/** @param {T.Approved} s @param {string} locale @param {T.Model} model @param {string|null} host */
function context(s,locale,model,host){
  const guard=s.guard.status()
  return digest(JSON.stringify([model.provider,model.model,model.build??null,host,manifest.plugin,manifest.rules,locale,s.scope.id,
    s.config,s.mode,s.reuse,s.attribution,s.hints.stats.mode,model?.reasoningEffort??null,
    !!s.journal,guard.verifyOnly]))
}

/** @param {string} [version] */
export function createCost(version){
  const host=typeof version==='string'&&/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)?version:null
  /** @param {T.Model|undefined} m @param {Task} t */
  function same(m,t){
    return matches(m)&&m.provider===t.environment?.provider&&m.model===t.environment.model&&
      (m.build??null)===t.environment.build
  }
  /** @type {CostRow[]} */
  const history=[]
  /** @type {Task|undefined} */
  let task
  /** @param {string} kind */
  function start(kind){
    if(task)return false
    task={id:randomUUID(),kind,arm:'fixed',policy:'fixed',turns:new Map(),ended:new Map(),metered:new Set(),seen:new Set(),
      claims:0,calls:0,aborted:0,checks:0,reused:0,candidates:0,total:0,complete:false,critical:false}
    return true
  }
  /** @param {string} reason */
  function invalidate(reason){
    if(!task)return
    if(['usage','model','identity','language','configuration','sequence'].includes(reason))task.missing=true
    task.invalid??=reason
    task.policy='fixed'
  }
  /**
   * @param {T.Approved} s
   * @param {string} locale
   * @param {T.Model} model
   * @param {string} text
   * @param {number} turn
   */
  function claim(s,locale,model,text,turn,excluded='',textOnly=true){
    if(!task)return
    const t=task
    t.claims++
    t.complete=false
    if(!matches(model)||!count(turn)||!text.trim())return invalidate('identity')
    t.turns.set(turn,textOnly?digest(text):null)
    t.turn=turn
    const signature=context(s,locale,model,host)
    if(t.claims>1){
      if(t.signature!==signature||t.excluded!==excluded)invalidate('configuration')
      return
    }
    t.environment={host,provider:model.provider,model:model.model,build:model.build??null,
      reasoningEffort:model.reasoningEffort??null,plugin:manifest.plugin,rules:manifest.rules,language:locale}
    if(!host||!model.build?.trim()||!model.reasoningEffort?.trim())invalidate('unverified-environment')
    else if(model.provider===target.provider&&model.build!==target.build)invalidate('model')
    t.signature=signature
    t.excluded=excluded
    t.language=locale
    t.initialBytes=s.hints.stats.omittedBytes
    t.effort=model.reasoningEffort??null
    const inputs=(s.scope.files??[s.scope]).map(file=>snapshot(file).hash)
    const guard=s.guard.status()
    t.initialRegressions=s.guard.regressionCount
    t.initialStops=guard.blocked.slice().sort().join(',')
    // Non-text blocks have no stable identity in the host's claim contract.
    if(!textOnly){
      t.key=digest(t.id)
      t.decision='restricted'
      return
    }
    t.key=digest(JSON.stringify([signature,inputs,text,excluded,t.initialStops]))
    const evidence=assess(history,t.key)
    const eligible=model.provider===target.provider&&!guard.verifyOnly&&!guard.blocked.length&&s.attribution==='on'&&
      ((s.reuse==='on'&&s.hints.stats.mode==='observe')||(s.config.maxAttempts===2&&s.mode==='repair'))
    if(!t.invalid&&eligible&&((t.kind==='trial'&&evidence.canTrial)||
       (t.kind==='start'&&evidence.policy==='lean'))){
      t.arm=t.kind==='trial'?'trial':'auto'
      t.policy='lean'
    }
    t.decision=eligible?evidence.reason:'restricted'
  }
  /** @param {T.HostEvent} event */
  function event({type,seq,data}){
    const t=task
    if(!t?.claims)return
    if(type==='request/header'){
      if(count(data?.turn)&&!t.turns.has(data.turn))return
      const config=data?.header?.config
      if(!matches(config)||!same(config,t)||
          (config.reasoningEffort??data.header?.adapterDefaults?.reasoningEffort??null)!==t.effort)
        invalidate('model')
      return
    }
    if(!['assistant/message','assistant/attempt','turn/end'].includes(type)||!t.turns.has(data?.turn))return
    if(!count(seq))return invalidate('sequence')
    if(t.seen.has(seq))return
    t.seen.add(seq)
    if(type==='turn/end'){
      const kind=data.reason?.kind
      if(t.ended.has(data.turn)){
        if(t.ended.get(data.turn)!==kind){
          if(data.turn===t.turn)t.complete=false
          invalidate('sequence')
        }
        return
      }
      t.ended.set(data.turn,kind)
      if(!t.metered.has(data.turn))invalidate('incomplete')
      if(data.turn===t.turn)t.complete=kind==='completed'
      if(kind==='aborted')t.aborted++
      return
    }
    t.calls++
    t.metered.add(data.turn)
    const source=data.message?.source
    if((type==='assistant/message'||source!==undefined)&&(!same(source,t)||
       source?.reasoningEffort!==undefined&&source.reasoningEffort!==t.effort))invalidate('model')
    const usage=data.usage??data.stream?.findLast(r=>r.type==='chunk'&&r.chunk?.type==='usage')?.chunk?.usage
    const amount=tokens(usage)
    if(amount===null||!count(t.total+amount)){
      t.missing=true
      invalidate('usage')
    }else t.total+=amount
  }
  /** @param {T.Row} row */
  function record(row){
    if(!task?.claims)return
    row.costTask=task.id
    task.checks++
    task.candidates+=row.attempts
    task.reused+=Object.values(row.verification??{}).filter(method=>method==='reused').length
    if(row.reason==='reuse-mismatch'||row.reason==='journal-error')invalidate(row.reason)
  }
  /** @param {T.Approved} s @param {string} [excluded] */
  function inspect(s,excluded){
    if(!task?.claims)return
    if(excluded!==undefined&&task.excluded!==excluded)invalidate('configuration')
    const guard=s.guard.status()
    // Stops are project-wide. Only this approval's new findings belong to this task.
    if(task.initialRegressions!==undefined&&s.guard.regressionCount>task.initialRegressions){
      task.critical=true
      invalidate('regression')
    }else if(guard.blocked.slice().sort().join(',')!==task.initialStops)invalidate('guard-change')
    if(guard.verifyOnly)invalidate('monitor-error')
  }
  /** @param {T.Approved} s @param {string} locale @param {T.Model} model */
  function finish(s,locale,model,excluded=''){
    const t=task
    if(!t)return
    if(!t.claims){task=undefined;return {reason:'empty'}}
    inspect(s,excluded)
    if(!matches(model)||context(s,locale,model,host)!==t.signature)invalidate('configuration')
    if(!t.calls||!t.key||t.ended.size!==t.turns.size||t.metered.size!==t.turns.size){
      t.missing=true
      invalidate('incomplete')
    }
    const latest=s.records.at(-1)
    const success=t.complete&&latest?.costTask===t.id&&latest.status==='passed'&&!t.critical
    const total=t.missing?null:t.total
    // Keep failed claims visible without pairing unrelated tasks that lack a snapshot key.
    if(t.invalid&&!t.key)t.key=digest(t.id)
    const row={id:t.id,environment:t.environment,key:t.key,arm:t.arm,language:t.language,success,critical:t.critical,
      calls:t.calls,claims:t.claims,followUpRequests:t.claims-1,aborted:t.aborted,checks:t.checks,reused:t.reused,candidates:t.candidates,
      omittedBytes:s.hints.stats.omittedBytes-(t.initialBytes??0),tokens:total,valid:!t.invalid,
      reason:t.invalid??(t.decision==='restricted'?'restricted':undefined)}
    const prior=assess(history,t.key)
    if(t.arm==='auto'&&(!success||!row.valid||!compareCost(prior.fixed,total,1).qualifies)){
      row.reason??='degraded'
      row.valid=false
    }
    history.push(row)
    if(history.length>64)history.shift()
    task=undefined
    return row
  }
  function comparison(){
    const last=history.at(-1)
    if(!task&&!last)return
    const key=task?task.key:last?.key
    const evidence=assess(key?history:[],key)
    const provider=(task??last)?.environment?.provider
    const reason=task?.invalid??(task&&!task.claims?'waiting':
      provider==='commandcode'||task?.decision==='restricted'?'restricted':evidence.reason)
    return {baseline:'fixed',variant:'trial',unit:'tokens-per-verified-success',
      policy:task?.policy??(reason==='qualified'?'lean':'fixed'),reason,
      pairs:evidence.pairs,fixed:evidence.fixed.perSuccess,trial:evidence.trial.perSuccess,
      followUpRequests:task?Math.max(0,task.claims-1):Math.max(0,(last?.claims??1)-1)}
  }
  function report(){
    const last=history.at(-1)
    const key=task?task.key:last?.key
    const rows=key?history.filter(r=>r.key===key):[]
    const providers=Object.fromEntries(Object.keys(manifest.observations).map(provider=>{
      const group=history.filter(r=>r.environment?.provider===provider)
      return [provider,{...summarize(group),unverified:group.filter(r=>!r.valid).length,
        attempts:group.reduce((sum,r)=>sum+r.calls,0)}]
    }))
    return {target,providers,comparison:comparison(),active:task?{environment:task.environment,id:task.id,policy:task.policy,claims:task.claims,
      reason:task.invalid??task.decision??'waiting'}:null,last:rows.at(-1)??null,evidence:assess(rows,key),
      totals:summarize(rows),history:rows}
  }
  return {start,claim,event,record,inspect,finish,invalidate,report,comparison,
    /** @param {number} turn */
    hasEnded(turn){return task?.ended.has(turn)??false},
    /** @param {number} turn @param {string} text */
    repeatsClaim(turn,text){return !!task?.turns.has(turn)&&task.turns.get(turn)===digest(text)},
    get followup(){return task?.policy==='lean'&&task.claims>0},
    get lean(){return task?.policy==='lean'},get active(){return !!task}}
}
