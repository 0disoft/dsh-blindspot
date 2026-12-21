/** @import * as T from './contracts.js' */
import {performance} from 'node:perf_hooks'
import {resolve} from 'node:path'
import {render} from './render.mjs'

const ttlMs=60_000

// State is scoped to one approval. Counters measure section assembly, never billing.
export function createHints(now=()=>performance.now()){
  const stats={mode:'observe',eligible:0,omitted:0,possibleBytes:0,omittedBytes:0,tokens:null,ttlMs}
  /**
   * @type {{rules:{id:string,instruction:string}[],initial:boolean,blocked:boolean,token?:T.Exec["token"],proof?:{id:string,expires:number}}|undefined}
   */
  let task
  /** @param {{id:string,instruction:string}[]} rules @param {string} text */
  function start(rules,text){
    task={rules,initial:true,blocked:!rules.some(r=>r.id==='text')||!/\btruncateLabel\b/u.test(text)}
  }
  function stop(){task=undefined}
  function invalidate(){
    if(task){task.proof=undefined;task.token=undefined}
  }
  function block(){
    invalidate()
    if(task)task.blocked=true
  }
  /** @param {string} mode */
  function setMode(mode){
    if(!['observe','on','off'].includes(mode))throw Error('invalid hint mode')
    stats.mode=mode
  }
  /** @param {T.Exec} exec @param {T.Scope} scope */
  function begin(exec,scope){
    if(!task||task.blocked)return
    const path=exec.arguments?.file_path
    if(exec.host!==undefined||typeof path!=='string'||resolve(scope.root,path)!==scope.file)return block()
    if(exec.name==='read'||exec.name==='read_image')return
    if(!exec.token||task.token||!['write','edit'].includes(exec.name))return block()
    invalidate()
    task.token=exec.token
  }
  /** @param {T.Exec} exec @param {T.Row|undefined} row @param {string} reuse */
  function end(exec,row,reuse){
    if(!task||task.blocked||!task.token||task.token!==exec.token)return
    invalidate()
    if(row?.attribution==='regression'||row?.reason==='reuse-mismatch')return block()
    if(reuse==='on'&&row?.status==='passed'&&row.evidence?.after?.outcome==='passed'&&
       ['clean','created','resolved'].includes(row.attribution)){
      task.proof={id:row.id,expires:now()+ttlMs}
    }
  }
  /** @param {T.Session} session @param {string} locale */
  function assemble(session,locale){
    if(!task)return ''
    const full=render(task.rules,locale)
    if(task.initial){task.initial=false;return full}
    if(!task.proof||stats.mode==='off')return full
    try{
      session.refresh()
      if(session.reuse!=='on'||session.records.at(-1)?.id!==task.proof.id||now()>=task.proof.expires){
        invalidate()
        return full
      }
      // The checker covers only Unicode slicing, never highlights or unique suffixes.
      const reduced=render(task.rules.map(r=>r.id==='text'?{...r,instruction:'textRemaining'}:r),locale)
      const bytes=Buffer.byteLength(full)-Buffer.byteLength(reduced)
      if(bytes<=0||[...reduced].length>[...full].length)return full
      stats.eligible++
      stats.possibleBytes+=bytes
      if(stats.mode!=='on'&&!session.cost?.lean)return full
      stats.omitted++
      stats.omittedBytes+=bytes
      return reduced
    }catch{block();return full}
  }
  return {start,stop,invalidate,block,setMode,begin,end,assemble,stats}
}
