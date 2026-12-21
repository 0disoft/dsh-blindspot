/** @import * as T from './contracts.js' */
import {randomUUID} from 'node:crypto'
import {dirname,resolve} from 'node:path'
import {performance} from 'node:perf_hooks'
import {scopeFor,snapshot,expectedHash,digest,policy} from './verify.mjs'
import {observe,attribute} from './attribution.mjs'
import {changeBytes,rankTrials,isProposal} from './candidates.mjs'
import {createHints} from './hints.mjs'
import {modules,identify,exercise,repairFlow} from './flow.mjs'

export const transforms=['flow/transaction@1','flow/guarded-transaction@1']
/** @param {boolean} dual */
export function bundlePolicy(dual){
  return Object.freeze({...policy,checker:'flow/commit@1',transform:transforms[0],
    maxAttempts:dual?2:1,transforms:Object.freeze(transforms.slice(0,dual?2:1))})
}

/**
 * @param {T.Host} ctx
 * @param {T.Agent} agent
 * @param {string[]} names
 * @param {boolean} inspect
 * @returns {T.BundleScope}
 */
export function bundleScope(ctx,agent,names,inspect=true){
  if(names.length!==3)throw Error('three files required')
  const files=names.map(name=>scopeFor(ctx,agent,name,inspect))
  const [ui]=files
  if(new Set(files.map(f=>f.file.toLowerCase())).size!==3||
    files.some(f=>f.identity!==ui.identity||dirname(f.file)!==dirname(ui.file)))throw Error('invalid set')
  return {root:ui.root,files,file:files.map(f=>f.file).join('\n'),names:files.map(f=>f.name),
    id:digest(JSON.stringify(files.map(f=>f.id)))}
}

/** @param {string} name @param {string} before @param {string} after */
function diff(name,before,after){
  /** @param {string} s */
  const lines=s=>s.split('\n').slice(0,s.endsWith('\n')?-1:undefined)
  const a=lines(before),b=lines(after)
  const result=['--- a/'+name,'+++ b/'+name,'@@ -1,'+a.length+' +1,'+b.length+' @@']
  /** @type {[string,string[],string][]} */
  const changes=[['-',a,before],['+',b,after]]
  for(const [prefix,part,source] of changes){
    result.push(...part.map(line=>prefix+line))
    if(!source.endsWith('\n'))result.push('\\ No newline at end of file')
  }
  return result.join('\n')+'\n'
}

/**
 * @param {T.BundleScope} scope
 * @param {T.Mode} mode
 * @param {boolean} dual
 * @param {T.Cost} [cost]
 * @returns {T.Bundle}
 */
export function createBundle(scope,mode,dual=false,cost){
  if(!['verify','repair'].includes(mode)||dual&&mode!=='repair')throw Error('invalid mode')
  /** @type {T.Guard | undefined} */
  let guard
  /** @param {T.Decision} decision @returns {T.Decision} */
  function guarded(decision){
    return guard?guard.select(decision):decision
  }
  const config=bundlePolicy(dual),templates=modules(scope.files)
  /** @type {T.Row[]} */
  const records=[]
  /** @param {string[]} hashes */
  const generation=hashes=>digest(JSON.stringify([scope.id,...hashes]))
  const contract={checker:config.checker,policy:digest(JSON.stringify(config)),inputs:digest(JSON.stringify(templates))}
  /** @typedef {{first:string,existing:T.Evidence}} Base */
  /** @typedef {{start:number,base:Base,index:number,token:T.Exec["token"],expected:string,before:string,timer?:NodeJS.Timeout}} Pending */
  /** @type {Pending|undefined} */
  let pending
  /** @type {Base & {id:string} | undefined} */
  let chain
  /** @type {T.Row|undefined} */
  let proposal
  function read(){
    const parts=scope.files.map(snapshot)
    const hashes=parts.map(p=>p.hash)
    return {hashes,id:generation(hashes),sources:parts.map(p=>p.source)}
  }
  /** @param {(string|null)[]} sources @returns {T.Evidence} */
  function inspect(sources){
    if(sources.every(s=>s===null))return {...contract,outcome:'absent',failures:null}
    return observe(contract,()=>exercise(identify(templates,sources)))
  }
  /** @param {string} status @param {string} reason @param {T.Fields} fields @returns {T.Row} */
  function record(status,reason,fields={}){
    proposal=undefined
    if(!['passed','failed','proposed'].includes(status)&&reason!=='partial')chain=undefined
    const row={schema:1,id:randomUUID(),scope:scope.id,mode,checker:config.checker,before:null,after:null,
      candidate:null,attempts:0,modelCalls:0,ms:0,attribution:'unknown',...fields,status,reason}
    cost?.record(row)
    records.push(row)
    if(records.length>32)records.shift()
    if(status==='proposed')proposal=row
    return row
  }
  /** @param {string} reason */
  function cancel(reason){
    if(pending){
      clearTimeout(pending.timer)
      pending=undefined
      record(reason==='incomplete'?'unverified':'cancelled',reason)
    }
    chain=undefined
    if(reason!=='incomplete')proposal=undefined
  }
  /** @param {T.Exec} exec @param {()=>void} [expire] @param {T.Save} [saveIntent] */
  function begin(exec,expire,saveIntent){
    if(['read','read_image'].includes(exec.name))return
    proposal=undefined
    if(pending){cancel('concurrent');return record('held','concurrent')}
    if(!exec.token||exec.host!==undefined||!['write','edit'].includes(exec.name))
      return record('unverified','unsupported-tool')
    if(exec.signal?.aborted)return record('cancelled','aborted')
    const path=exec.arguments?.file_path
    const index=typeof path==='string'?scope.files.findIndex(f=>f.file===resolve(scope.root,path)):-1
    if(index<0)return record('unverified','outside-scope')
    const start=performance.now()
    try{
      const before=read()
      if(chain&&chain.id!==before.id)return record('held','external-change')
      const expected=before.hashes.slice()
      expected[index]=expectedHash(exec,before.sources[index])
      const base=chain??{first:before.id,existing:inspect(before.sources)}
      /** @type {Pending} */
      const item={start,base,index,token:exec.token,expected:generation(expected),before:before.id}
      if(saveIntent){
        try{saveIntent(before.hashes,expected)}catch{return record('held','journal-error')}
      }
      item.timer=setTimeout(()=>{if(pending===item){pending=undefined;expire?.();record('held','timeout')}},config.maxMs)
      item.timer.unref()
      pending=item
      return before.id
    }catch{return record('unverified','snapshot')}
  }
  /** @param {T.Exec} exec @param {T.Result} result @param {string} [expectedGeneration] */
  function end(exec,result,expectedGeneration){
    if(!pending||pending.token!==exec.token)return
    const item=pending
    pending=undefined
    clearTimeout(item.timer)
    if(expectedGeneration!==undefined&&expectedGeneration!==item.before)return record('held','stale-generation')
    if(exec.signal?.aborted)return record('cancelled','aborted')
    if(exec.host!==undefined||result?.isError!==false||result.value?.path!==scope.files[item.index].file)
      return record('unverified','tool-result')
    try{
      const after=read()
      if(after.id!==item.expected||after.id===item.before)return record('held','changed')
      const {first,existing}=item.base
      /** @type {T.Fields} */
      const fields={before:first,after:after.id,members:after.hashes}
      /** @param {string} status @param {string} reason */
      function finish(status,reason){
        if(read().id!==after.id)return record('held','changed')
        fields.ms=performance.now()-item.start
        if(fields.ms>config.maxMs)return record('held','timeout',{ms:fields.ms})
        return record(status,reason,fields)
      }
      chain={first,existing,id:after.id}
      if(after.sources.includes(null))return finish('unverified','partial')
      const current=inspect(after.sources)
      const attribution=attribute(existing,current)
      Object.assign(fields,{attribution,evidence:{before:existing,after:current}})
      if(current.outcome==='unverified')return finish('unverified','unsupported-form')
      if(current.outcome==='passed'){
        chain=undefined
        return finish('passed','bundle-checks')
      }
      if(!['created','regression'].includes(attribution))return finish('held',attribution)
      if(mode==='verify'||guard?.verifyOnly)return finish('failed','bundle-checks')
      const decision=Object.assign(fields,guarded(candidates(after,cost?.lean?1:undefined)))
      if(decision.selection==='none')return finish('held',decision.trials.some(t=>t.blocked)?'guard-blocked':'recheck')
      return finish('proposed',decision.selection==='tie'?'review-tie':'verified-bundle')
    }catch{return record('unverified','snapshot')}
  }
  /** @param {ReturnType<typeof read>} after @param {number} cap */
  function candidates(after,cap=config.maxAttempts){
    const sources=after.sources
    if(!sources.every(s=>s!==null))throw Error('incomplete bundle')
    const ids=identify(templates,sources)
    /** @type {T.Trial[]} */
    const trials=[]
    for(const [index,transform] of config.transforms.slice(0,cap).entries()){
      const fixed=repairFlow(templates,sources,ids,index+1)
      const candidate=generation(fixed.map(digest))
      if(trials.some(t=>t.candidate===candidate))continue
      const outcome=inspect(fixed).outcome
      const cost=fixed.reduce((n,s,i)=>s===sources[i]?n:n+changeBytes(sources[i],s),0)
      trials.push({transform,candidate,control:ids,members:fixed.map(digest),outcome,changeBytes:cost})
    }
    return rankTrials(trials)
  }
  /**
   * @param {string[]} hashes
   * @param {T.Recovery} recovery
   * @param {string[][]} [targets]
   * @param {number} [cap]
   */
  function recheck(hashes,recovery,targets,cap){
    const after=read()
    if(generation(hashes)!==after.id)return record('held','changed')
    const result=inspect(after.sources)
    const fields={recovery,after:after.id,members:hashes}
    if(targets){
      if(mode!=='repair'||result.outcome!=='failed')return record('held','journal-mismatch',fields)
      const decision=candidates(after,cap)
      const verified=decision.trials.filter(t=>t.outcome==='passed').map(t=>t.members)
      if(!verified.length||JSON.stringify(verified)!==JSON.stringify(targets)||read().id!==after.id)
        return record('held','journal-mismatch',fields)
      const safe=guarded(decision)
      if(safe.selection==='none')return record('held','guard-blocked',fields)
      return record('proposed','journal-rechecked',{...fields,...safe})
    }
    if(read().id!==after.id)return record('held','changed')
    const status=['passed','failed'].includes(result.outcome)?result.outcome:'unverified'
    return record(status,'journal-'+recovery.state,fields)
  }
  function refresh(){
    if(pending)return
    const last=records.at(-1)
    if(!last?.after||!['passed','failed','proposed'].includes(last.status))return
    try{if(read().id===last.after)return}catch{}
    record('unverified','external-change')
  }
  /** @param {number} [number] */
  function patch(number){
    if(!isProposal(proposal)||pending)return
    try{
      const after=read()
      if(after.id!==proposal.after)throw Error('changed')
      const safe=guarded(proposal)
      if(safe.selection==='none')return
      const trial=number?safe.trials[number-1]:safe.trials.find(t=>t.transform===safe.transform)
      if(trial?.blocked)return
      if(!trial&&!number)return '/blindspot patch 1\n/blindspot patch 2'
      if(trial?.outcome!=='passed')return
      const variant=config.transforms.indexOf(trial.transform)+1
      const sources=after.sources
      if(!sources.every(s=>s!==null))throw Error('incomplete bundle')
      const fixed=repairFlow(templates,sources,identify(templates,sources),variant)
      if(generation(fixed.map(digest))!==trial.candidate||inspect(fixed).outcome!=='passed'||read().id!==after.id)
        throw Error('stale bundle')
      return fixed.map((s,i)=>s===sources[i]?'':diff(scope.files[i].name,sources[i],s)).join('')
    }catch{record('held','changed')}
  }
  return {cost,get guard(){return guard},set guard(value){guard=value},scope,mode,config,records,hints:createHints(),reuse:'off',attribution:'on',
    begin,end,record,cancel,patch,refresh,recheck}
}
