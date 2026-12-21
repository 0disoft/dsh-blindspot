/** @import * as T from './contracts.js' */
// Each run returns ordered, non-sensitive failure IDs or null for unsupported input.
/** @param {T.Contract|undefined} contract @param {()=>string[]|null} run @returns {T.Evidence} */
export function observe(contract,run){
  const first=run(),second=run()
  const stable=JSON.stringify(first)===JSON.stringify(second)
  const failures=stable&&first!==null?Object.freeze([...first]):null
  const outcome=!stable?'unstable':!failures?'unverified':failures.length?'failed':'passed'
  return Object.freeze({...contract,outcome,failures})
}

/** @param {T.Evidence} before @param {T.Evidence} after */
export function attribute(before,after){
  if(!before||!after)return 'unknown'
  /** @type {(keyof T.Contract)[]} */
  const keys=['policy','checker','inputs']
  for(const key of keys){
    if(!before[key]||!after[key])return 'unknown'
    if(before[key]!==after[key])return 'incompatible'
  }
  if([before,after].some(x=>x.outcome==='unstable'))return 'unstable'
  /** @param {T.Evidence} x */
  const valid=x=>Array.isArray(x.failures)&&x.outcome===(x.failures.length?'failed':'passed')
  if(!valid(after))return 'unknown'
  if(before.outcome==='absent')return 'created'
  if(!valid(before))return 'unknown'
  if(after.outcome==='passed')return before.outcome==='passed'?'clean':'resolved'
  if(before.outcome==='passed')return 'regression'
  return JSON.stringify(before.failures)===JSON.stringify(after.failures)?'preexisting':'changed-failure'
}
