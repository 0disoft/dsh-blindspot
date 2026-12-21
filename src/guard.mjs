/** @import * as T from './contracts.js' */
import {projectStops} from './journal.mjs'
import {describe,rankTrials,spread,fromArray} from './candidates.mjs'
import {exercise,duplicateRetry,modules,identify} from './flow.mjs'
import {transforms} from './bundle.mjs'
import {snapshot,textFailures,textVariant} from './verify.mjs'

/** @param {unknown} a @param {unknown} b */
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const critical=new Set(['duplicate-retry','rollback','retry','duplicate','reconcile','success',
  'slice-0','slice-1','slice-2','slice-3','slice-4','slice-5'])

// Only trusted template IDs reach the replay. No user code or host tools run here.
/** @param {T.AuditEntry} pair @param {boolean} modified @returns {string[]|null} */
export function replay({transform,control},modified){
  if(typeof transform!=='string')return null
  if([spread,fromArray].includes(transform)&&control===null)
    return textFailures(modified?transform:null)
  const variant=transforms.indexOf(transform)+1
  if(!variant||!Array.isArray(control)||control.length!==3||
    !control.every((id,i)=>Number.isInteger(id)&&id>=0&&id<=(i===1?2:1)))return null
  const fixed=control.map((id,i)=>id||(i===1?variant:1))
  const ids=modified?fixed:control
  const failures=exercise(ids)
  if(!failures)return null
  if(!duplicateRetry(ids))failures.push('duplicate-retry')
  return failures
}

/**
 * @param {T.AuditEntry} pair
 * @param {typeof replay} run
 * @returns {{state:'regression',failures:string[]}|{state:'unknown'|'passed'}}
 */
export function reproduce(pair,run=replay){
  const before=run(pair,false),after=run(pair,true)
  if(!Array.isArray(before)||!Array.isArray(after)||!same(before,run(pair,false))||
     !same(after,run(pair,true)))return {state:'unknown'}
  const failures=after.filter(id=>critical.has(id)&&!before.includes(id))
  if(failures.length)return {state:'regression',failures}
  return {state:after.length?'unknown':'passed'}
}

export function createMonitor(run=replay){
  /** @type {Map<string,Map<string,T.Stop>>} */
  const projects=new Map()
  /** @param {T.Session} session @returns {T.Guard} */
  return function bind(session){
    const {scope,config}=session
    const files=scope.files??[scope]
    const project=files[0].identity
    /** @type {Map<string,T.Stop>} */
    const blocked=projects.get(project)??new Map()
    projects.set(project,blocked)
    const read=()=>files.map(f=>snapshot(f).hash)
    /** @type {T.Pair[]|undefined} */
    let pending
    /** @type {T.Monitoring|undefined} */
    let last
    let fault=false,regressionCount=0
    function error(){
      fault=true
      pending=undefined
      last={state:'unknown',reason:'monitor-error'}
    }
    /** @param {T.AuditEntry[]} [pairs] */
    function inspect(pairs=pending){
      if(!pairs||fault)return
      try{
        const parts=files.map(snapshot)
        const hashes=parts.map(p=>p.hash)
        const pair=pairs.find(p=>same(p.hashes,hashes))
        if(!pair){last={state:'unknown',reason:'unconfirmed'};return}
        pending=undefined
        if(typeof pair.transform!=='string'||!config.transforms.includes(pair.transform)||files.length!==(pair.control===null?1:3)){
          last={state:'unknown'}
          return
        }
        const variant=transforms.indexOf(pair.transform)+1
        if(files.length===1?textVariant(parts[0].source)!==pair.transform:
           !variant||!Array.isArray(pair.control)||pair.control.length!==3||
           !same(identify(modules(files),parts.map(p=>p.source)),pair.control.map((id,i)=>id||(i===1?variant:1)))){
          last={state:'unknown',reason:'unmatched'}
          return
        }
        const {transform,control}=pair
        if(control!==null&&(!Array.isArray(control)||!control.every(Number.isInteger))){
          last={state:'unknown',transform}
          return
        }
        const result=reproduce({transform,control,hashes},run)
        if(!same(read(),hashes)){last={state:'unknown'};return}
        last={...result,transform:pair.transform}
        if(result.state==='regression'){
          const incident={transform,control,hashes,scope:scope.id,failures:result.failures}
          regressionCount++
          blocked.set(pair.transform,incident)
          session.journal?.stop(incident)
        }
      }catch{error()}
    }
    /** @param {T.Row|undefined} row */
    function track(row){
      if(row?.status==='proposed'){
        pending=describe(row)
        last={state:'unknown',reason:'unconfirmed'}
      }
      else if(row&&['cancelled','unverified','held'].includes(row.status)){
        pending=undefined
        last={state:'unknown',reason:row.reason}
      }
    }
    /** @param {T.Decision} decision */
    function select(decision){
      const trials=decision.trials.map(t=>({...t,blocked:fault||blocked.has(t.transform)}))
      return rankTrials(trials)
    }
    /** @param {string} transform @param {T.Stop} [incident] */
    function review(transform,incident){
      const current=blocked.get(transform)
      if(!current||current.scope!==scope.id||!config.transforms.includes(transform)||
         (incident&&current!==incident)||(current.saved&&!session.journal)||fault)return
      try{
        if(!same(read(),current.hashes))return
        const result=reproduce(current,run)
        if(result.state!=='passed'||!same(read(),current.hashes))return
        if(incident){
          if(current.saved){
            if(!session.journal)return
            session.journal.restore(current)
          }
          blocked.delete(transform)
        }
        return current
      }catch{error()}
    }
    function load(){
      try{
        for(const incident of projectStops(project)){
          if(!blocked.get(incident.transform)?.saved)blocked.set(incident.transform,incident)
        }
      }catch{error()}
    }
    function status(){
      return {verifyOnly:fault,blocked:[...blocked.keys()],last:last??null}
    }
    /** @param {string} reason */
    function clear(reason){
      if(pending)last={state:'unknown',reason}
      pending=undefined
    }
    return {inspect,select,track,review,load,status,clear,error,get regressionCount(){return regressionCount},get verifyOnly(){return fault}}
  }
}
