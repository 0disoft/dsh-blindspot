/** @import * as T from './contracts.js' */
import {randomUUID} from 'node:crypto'
import {digest} from './fingerprint.mjs'
import {isAbsolute,resolve,relative,parse} from 'node:path'
import {lstatSync,realpathSync,openSync,closeSync,fstatSync,readSync,constants} from 'node:fs'
import {spread,fromArray,spreadBody,replacement,compareCandidates,isProposal} from './candidates.mjs'
import {createHints} from './hints.mjs'
import {createReuse} from './reuse.mjs'
import {attribute,observe} from './attribution.mjs'
import {performance} from 'node:perf_hooks'

export {digest}
export const policy=Object.freeze({
  schema:1,checker:'text/code-points@3',transform:spread,transforms:Object.freeze([spread]),
  maxBytes:16384,maxAttempts:1,maxMs:250,modelCalls:0,write:false
})

export const comparisonPolicy=Object.freeze({...policy,maxAttempts:2,transforms:Object.freeze([spread,fromArray])})

/** @param {T.Host} ctx @param {T.Agent} agent */
export function workspace(ctx,agent){
  if(!agent.session||ctx.workingDirectory.host(agent.session)!==undefined)throw Error('local only')
  const cwd=ctx.workingDirectory.get(agent.session)
  if(!cwd||!isAbsolute(cwd)||/^[\\/]{2}|[\x00-\x1f]/u.test(cwd))throw Error('invalid workspace')
  const root=realpathSync.native(cwd)
  const stat=lstatSync(root)
  if(!stat.isDirectory()||root===parse(root).root||relative(root,resolve(cwd)))throw Error('unsafe root')
  return {root,identity:digest(JSON.stringify([root,stat.dev,stat.ino]))}
}

/**
 * @param {T.Host} ctx
 * @param {T.Agent} agent
 * @param {string} name
 * @param {boolean} checkFile
 * @returns {T.FileScope}
 */
export function scopeFor(ctx,agent,name,checkFile=true){
  return scopesFor(ctx,agent,[name],checkFile)[0]
}

/**
 * Share directory checks only within this synchronous scope resolution.
 * @param {T.Host} ctx
 * @param {T.Agent} agent
 * @param {string[]} names
 * @param {boolean} checkFile
 */
export function scopesFor(ctx,agent,names,checkFile){
  const root=workspace(ctx,agent)
  /** @type {Set<string>} */
  const checked=new Set()
  return names.map(name=>{
    // Only ordinary relative JS paths, without drive names, parent traversal or device aliases.
    const parts=name.split(/[\\/]/u)
    if(!/\.(?:js|mjs)$/u.test(name)||parts.some(x=>!/^[-a-zA-Z0-9_][-.a-zA-Z0-9_]*$/u.test(x)||
        x.endsWith('.')||/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/iu.test(x)))throw Error('invalid file')
    const file=resolve(root.root,...parts)
    let parent=root.root
    for(const part of parts.slice(0,-1)){
      parent=resolve(parent,part)
      if(checked.has(parent))continue
      if(!lstatSync(parent).isDirectory()||relative(parent,realpathSync.native(parent)))throw Error('unsafe parent')
      checked.add(parent)
    }
    const scope={...root,file,name:parts.join('/'),id:digest(JSON.stringify([root.identity,file]))}
    if(checkFile)inspect(scope)
    return scope
  })
}

/** @param {T.FileScope} scope */
function inspect(scope){
  let stat
  try{stat=lstatSync(scope.file)}catch(e){if(e instanceof Error&&'code' in e&&e.code==='ENOENT')return null;throw e}
  if(!stat.isFile()||stat.nlink!==1||stat.size>policy.maxBytes||
      relative(scope.file,realpathSync.native(scope.file)))throw Error('unsupported file')
  return stat
}

/** @param {T.FileScope} scope */
export function snapshot(scope){
  const stat=inspect(scope)
  if(!stat)return {hash:'absent',source:null}
  const fd=openSync(scope.file,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0))
  try{
    const opened=fstatSync(fd)
    if(!opened.isFile()||opened.nlink!==1||opened.ino!==stat.ino||opened.dev!==stat.dev||
        opened.size!==stat.size)throw Error('changed')
    const bytes=Buffer.alloc(stat.size+1)
    if(readSync(fd,bytes,0,bytes.length,0)!==stat.size)throw Error('changed')
    const data=bytes.subarray(0,stat.size)
    return {hash:digest(data),source:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data)}
  }finally{closeSync(fd)}
}

/** @param {T.Exec} exec @param {string|null} source */
export function expectedHash(exec,source){
  const args=exec.arguments
  let expected=args.content
  if(exec.name==='edit'){
    const {old_string:from,new_string:to}=args
    if(!source||!from||typeof from!=='string'||typeof to!=='string'||to.length>policy.maxBytes||
      source.indexOf(from)<0||source.indexOf(from)!==source.lastIndexOf(from))throw Error('edit')
    expected=source.replace(from,()=>to)
  }
  if(typeof expected!=='string'||Buffer.byteLength(expected)>policy.maxBytes)throw Error('size')
  return digest(expected)
}

// A closed grammar, not an evaluator. Only these whole-module forms are recognized.
const prefix='export function truncateLabel(value, limit) { return '
const oldBody='value.slice(0, limit)'
export const original=prefix+oldBody+'; }'
export const corrected=prefix+spreadBody+'; }'
/** @type {[string,number,string][]} */
const cases=[['',1,''],['abc',0,''],['abc',2,'ab'],['가나',3,'가나'],['a😀b',2,'a😀'],['😀x',1,'😀']]

/** @param {string|null} source */
function formOf(source){
  // Keep the return expression on the same line to respect automatic semicolon insertion.
  const match=/^\s*export\s+function\s+truncateLabel\s*\(\s*value\s*,\s*limit\s*\)\s*\{\s*return[ \t]+(value\.slice\(0,[ \t]{0,32}limit\)|(?:\[\.\.\.value\]|Array\.from\(value\))\.slice\(0,[ \t]{0,32}limit\)\.join\(''\))(?:[ \t]*;)?\s*\}\s*$/u.exec(source??'')
  return match?.[1]
}

/** @typedef {typeof policy | typeof comparisonPolicy} TextPolicy */
/** @typedef {{start:number,before:string,expected:string,existing:T.Evidence,method:string,timer?:NodeJS.Timeout,conflict?:boolean}} Pending */
const contracts=new Map([policy,comparisonPolicy].map(config=>[config,Object.freeze({
  checker:config.checker,policy:digest(JSON.stringify(config)),inputs:digest(JSON.stringify(cases))
})]))

/**
 * @param {string|null} source
 * @param {boolean} compare
 * @param {TextPolicy} config
 * @returns {T.Evidence}
 */
function check(source,compare,config){
  const contract=contracts.get(config)
  if(source===null)return Object.freeze({...contract,outcome:'absent',failures:null})
  function run(){
    const form=formOf(source)
    if(!form)return null
    if(config===policy&&form.startsWith('value.')&&form!==oldBody&&form!==oldBody.replace(', ',','))return null
    const failures=[]
    for(const [index,[value,limit,want]] of cases.entries()){
      const actual=form.startsWith('value.')?value.slice(0,limit):
        (form.startsWith('Array.')?Array.from(value):[...value]).slice(0,limit).join('')
      if(actual!==want)failures.push('slice-'+index+'-'+digest(JSON.stringify(actual)))
    }
    return failures
  }
  if(compare)return observe(contract,run)
  const failures=run()
  return {outcome:!failures?'unverified':failures.length?'failed':'passed'}
}

// Replay only the fixed, trusted implementations. A case is identified by input,
// not by a particular wrong output.
/** @param {string|null} source */
export function textVariant(source){
  const form=formOf(source)
  if(form?.startsWith('Array.'))return fromArray
  if(form?.startsWith('[...'))return spread
}

/** @param {string|null} transform */
export function textFailures(transform){
  const source=transform?original.replace(oldBody,replacement(oldBody,transform)):original
  return check(source,true,comparisonPolicy).failures?.map(id=>id.split('-').slice(0,2).join('-'))??null
}

// All accepted forms are closed expressions. No project imports, lockfiles,
// clock, locale or environment variables participate in this check.
/** @param {T.FileScope} scope @param {TextPolicy} config */
export function verificationPlan(scope,config=policy){
  const contract=contracts.get(config)
  const plan=Object.freeze({...contract,scope:scope.id,pure:true,
    dependencies:Object.freeze([]),locks:Object.freeze([]),runtime:process.version+' / '+process.versions.v8})
  return createReuse(plan,source=>check(source,true,config))
}

/**
 * @param {T.FileScope} scope
 * @param {T.Mode} mode
 * @param {boolean} dual
 * @param {T.Cost} [cost]
 * @returns {T.Single}
 */
export function createSession(scope,mode,dual=false,cost){
  if(dual&&mode!=='repair')throw Error('repair required')
  /** @type {T.Guard | undefined} */
  let guard
  /** @param {T.Decision} decision @returns {T.Decision} */
  function guarded(decision){
    return guard?guard.select(decision):decision
  }
  const config=dual?comparisonPolicy:policy
  if(!['verify','repair'].includes(mode))throw Error('invalid mode')
  /** @type {T.Row[]} */
  const records=[]
  /** @type {Map<T.Exec["token"],Pending>} */
  const pending=new Map()
  const cache=verificationPlan(scope,config)
  /** @type {T.Row|undefined} */
  let proposal
  let compare=true,reuse=true
  /** @param {string} hash @param {string|null} source */
  function inspectSnapshot(hash,source){
    if(!compare||!reuse||source===null)return {result:check(source,compare,config),method:source===null?'absent':'full'}
    return cache.inspect(hash,source)
  }
  /** @param {string} status @param {string} reason @param {T.Fields} fields @returns {T.Row} */
  function record(status,reason,fields={}){
    proposal=undefined
    const row={schema:1,id:randomUUID(),scope:scope.id,mode,checker:policy.checker,
      attribution:compare?'unknown':'disabled',before:null,after:null,candidate:null,attempts:0,modelCalls:0,ms:0,...fields,status,reason}
    cost?.record(row)
    records.push(row)
    if(records.length>32)records.shift()
    return row
  }
  /** @param {Pending} item @param {string} status @param {string} reason @param {T.Fields} fields */
  function finish(item,status,reason,fields={}){
    const ms=performance.now()-item.start
    if(ms>policy.maxMs&&status!=='cancelled')return record('held','timeout',{before:item.before,...fields,ms})
    return record(status,reason,{before:item.before,ms,...fields})
  }
  /** @param {T.Exec} exec @param {()=>void} [expire] @param {T.Save} [saveIntent] */
  function begin(exec,expire,saveIntent){
    if(['read','read_image'].includes(exec.name))return
    proposal=undefined
    if(!exec.token||exec.host!==undefined||!['write','edit'].includes(exec.name)){
      record('unverified','unsupported-tool')
      return
    }
    if(exec.signal?.aborted){record('cancelled','aborted');return}
    const args=exec.arguments
    if(typeof args?.file_path!=='string'||resolve(scope.root,args.file_path)!==scope.file){
      record('unverified','outside-scope')
      return
    }
    if(pending.size){
      for(const item of pending.values())item.conflict=true
      record('held','concurrent')
      return
    }
    const start=performance.now()
    try{
      const {hash:before,source}=snapshot(scope)
      const expected=expectedHash(exec,source)
      const token=exec.token
      const baseline=inspectSnapshot(before,source)
      /** @type {Pending} */
      const item={start,before,expected,existing:baseline.result,method:baseline.method}
      if(saveIntent){
        try{saveIntent([before],[expected])}catch{return record('held','journal-error')}
      }
      item.timer=setTimeout(()=>{
        if(pending.delete(token)){expire?.();finish(item,'held','timeout')}
      },policy.maxMs)
      item.timer.unref()
      pending.set(token,item)
      return before
    }catch{record('unverified','snapshot')}
  }
  /** @param {T.Exec} exec @param {T.Result} result @param {string} [generation] */
  function end(exec,result,generation){
    const item=pending.get(exec.token)
    if(!item)return
    pending.delete(exec.token)
    clearTimeout(item.timer)
    if(generation!==undefined&&generation!==item.before)return finish(item,'held','stale-generation')
    if(exec.signal?.aborted)return finish(item,'cancelled','aborted')
    if(item.conflict)return finish(item,'held','concurrent')
    if(exec.host!==undefined||result?.isError!==false||result.value?.path!==scope.file)
      return finish(item,'unverified','tool-result')
    try{
      const {hash:after,source}=snapshot(scope)
      if(after!==item.expected)return finish(item,'held','changed',{after})
      if(after===item.before)return finish(item,'unverified','unchanged',{after})
      const {result:current,method}=inspectSnapshot(after,source)
      const fields={after,verification:{before:item.method,after:method}}
      if(method==='mismatch'||item.method==='mismatch')
        return finish(item,'held','reuse-mismatch',fields)
      let attribution='unknown'
      if(compare){
        attribution=attribute(item.existing,current)
        Object.assign(fields,{attribution,evidence:{before:item.existing,after:current}})
        if(['unstable','incompatible','changed-failure','preexisting'].includes(attribution))
          return finish(item,'held',attribution,fields)
      }
      if(current.outcome==='unverified')return finish(item,'unverified','unsupported-form',fields)
      if(current.outcome==='passed'){
        const row=finish(item,'passed','checks',fields)
        if(row.status==='passed'&&compare&&reuse){
          cache.accept(item.before,item.existing)
          cache.accept(after,current)
        }
        return row
      }
      if(item.existing.outcome==='failed')return finish(item,'held','preexisting',fields)
      // Only a confirmed creation or a passing baseline is eligible, even in single-check mode.
      if(!['passed','absent'].includes(item.existing.outcome)||
          (compare&&!['regression','created'].includes(attribution)))
        return finish(item,'held','unknown-baseline',fields)
      if(mode==='verify'||guard?.verifyOnly)return finish(item,'failed','unicode',fields)
      const choices=compare&&!cost?.lean?config:policy
      const form=formOf(source)
      if(!form||source===null)throw Error('unsupported form')
      const decision=compareCandidates(source,form,choices,
        candidate=>check(candidate,compare,config),digest)
      const proposalFields=Object.assign(fields,guarded(decision))
      if(proposalFields.selection==='none'&&proposalFields.trials.some(t=>t.blocked))return finish(item,'held','guard-blocked',fields)
      if(proposalFields.selection==='none'||snapshot(scope).hash!==after)return finish(item,'held','recheck',fields)
      const row=finish(item,'proposed',proposalFields.selection==='tie'?'review-tie':'verified-candidate',fields)
      if(row.status==='proposed')proposal=row
      return row
    }catch{finish(item,'unverified','snapshot')}
  }
  /**
   * @param {string[]} hashes
   * @param {T.Recovery} recovery
   * @param {string[][]} [targets]
   * @param {number} [cap]
   */
  function recheck([hash],recovery,targets,cap){
    const current=snapshot(scope)
    if(current.hash!==hash)return record('held','changed')
    const result=check(current.source,true,config)
    const fields={recovery,after:hash,verification:{after:'full'}}
    if(targets){
      if(mode!=='repair'||result.outcome!=='failed')return record('held','journal-mismatch',fields)
      const form=formOf(current.source)
      if(!form||current.source===null)throw Error('unsupported form')
      const decision=compareCandidates(current.source,form,compare&&cap!==1?config:policy,
        source=>check(source,true,config),digest)
      const verified=decision.trials.filter(t=>t.outcome==='passed').map(t=>[t.candidate])
      if(!verified.length||JSON.stringify(verified)!==JSON.stringify(targets)||snapshot(scope).hash!==hash)
        return record('held','journal-mismatch',fields)
      const safe=guarded(decision)
      if(safe.selection==='none')return record('held','guard-blocked',fields)
      proposal=record('proposed','journal-rechecked',{...fields,...safe})
      return proposal
    }
    if(snapshot(scope).hash!==hash)return record('held','changed')
    const status=['passed','failed'].includes(result.outcome)?result.outcome:'unverified'
    return record(status,'journal-'+recovery.state,fields)
  }
  function refresh(){
    if(pending.size)return
    const last=records.at(-1)
    if(!last?.after||!['passed','failed','proposed'].includes(last.status))return
    try{if(snapshot(scope).hash===last.after)return}catch{}
    record('unverified','external-change')
  }
  /** @param {number} [number] */
  function patch(number){
    if(!isProposal(proposal))return
    const safe=guarded(proposal)
    if(safe.selection==='none')return
    const trial=number?safe.trials[number-1]:safe.trials.find(t=>t.transform===safe.transform)
    if(trial?.blocked)return
    if(number&&trial?.outcome!=='passed')return
    try{
      const {source,hash}=snapshot(scope)
      if(hash===proposal.after&&source!==null){
        const lines=source.split('\n')
        const from=formOf(source)
        if(!trial)return '/blindspot patch 1\n/blindspot patch 2'
        if(!from)throw Error('unsupported form')
        const body=replacement(from,trial.transform)
        if(digest(source.replace(from,body))!==trial.candidate)throw Error('candidate changed')
        const index=lines.findIndex(line=>line.includes(from))
        if(index<0)return
        const count=lines.length-Number(source.endsWith('\n'))
        const diff=['--- a/'+scope.name,'+++ b/'+scope.name,'@@ -1,'+count+' +1,'+count+' @@']
        for(const line of lines.slice(0,index))diff.push(' '+line)
        for(const [sign,line] of [['-',lines[index]],['+',lines[index].replace(from,body)]]){
          diff.push(sign+line)
          if(index===lines.length-1)diff.push('\\ No newline at end of file')
        }
        for(const line of lines.slice(index+1,source.endsWith('\n')?-1:undefined))diff.push(' '+line)
        if(index<lines.length-1&&!source.endsWith('\n'))diff.push('\\ No newline at end of file')
        return diff.join('\n')+'\n'
      }
    }catch{}
    record('held','changed')
  }
  /** @param {string} reason */
  function cancel(reason,keepPasses=false){
    for(const item of pending.values()){
      clearTimeout(item.timer)
      finish(item,reason==='incomplete'?'unverified':'cancelled',reason)
    }
    pending.clear()
    if(reason!=='incomplete'){
      proposal=undefined
      if(!keepPasses)cache.clear()
    }
  }
  /** @param {boolean} enabled */
  function setAttribution(enabled){
    if(compare===enabled)return
    cancel('policy-change')
    compare=enabled
  }
  /** @param {boolean} enabled */
  function setReuse(enabled){
    if(enabled===reuse)return
    cancel('policy-change')
    reuse=enabled
  }
  return {cost,get guard(){return guard},set guard(value){guard=value},config,hints:createHints(),scope,mode,records,record,begin,end,patch,cancel,refresh,recheck,setAttribution,setReuse,
    get reuse(){return !cache.enabled?'blocked':compare&&reuse?'on':'off'},
    get attribution(){return compare?'on':'off'}}
}
