/** @import * as T from './contracts.js' */
export const spread='text/array-slice@1'
export const fromArray='text/array-from@1'
export const spreadBody="[...value].slice(0, limit).join('')"

/** @param {string} form @param {string} transform */
export function replacement(form,transform){
  if(transform===spread)return spreadBody
  if(transform===fromArray)return "Array.from(value)"+form.slice('value'.length)+".join('')"
  throw Error('unsupported transform')
}

// Minimum inserted + deleted bytes. Only the bounded ASCII expression differs.
// One row of the edit-distance table suffices. Substitution costs delete + insert.
/** @param {string} before @param {string} after */
export function changeBytes(before,after){
  const a=Buffer.from(before),b=Buffer.from(after)
  const row=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=1;i<=a.length;i++){
    let diagonal=row[0]
    row[0]=i
    for(let j=1;j<=b.length;j++){
      const previous=row[j]
      row[j]=a[i-1]===b[j-1]?diagonal:1+Math.min(previous,row[j-1])
      diagonal=previous
    }
  }
  return row[b.length]
}

/**
 * @param {string} source
 * @param {string} form
 * @param {T.Policy} policy
 * @param {(source:string)=>T.Evidence} verify
 * @param {(source:string)=>string} digest
 */
export function compareCandidates(source,form,policy,verify,digest){
  if(policy.transforms.length>Math.min(2,policy.maxAttempts))throw Error('candidate budget exceeded')
  const trials=[]
  for(const transform of policy.transforms){
    const body=replacement(form,transform)
    const candidate=source.replace(form,body)
    const outcome=Buffer.byteLength(candidate)>policy.maxBytes?'oversize':verify(candidate).outcome
    trials.push({transform,candidate:digest(candidate),outcome,changeBytes:changeBytes(form,body)})
  }
  return rankTrials(trials)
}

/** @param {T.Trial[]} trials @returns {T.Decision} */
export function rankTrials(trials){
  const passed=trials.filter(t=>t.outcome==='passed'&&!t.blocked).sort((a,b)=>a.changeBytes-b.changeBytes)
  const tie=passed.length===2&&passed[0].changeBytes===passed[1].changeBytes
  const winner=tie?undefined:passed[0]
  return {trials,attempts:trials.length,selection:tie?'tie':!winner?'none':passed.length===1?'only-pass':'minimum',
    candidate:winner?.candidate??null,transform:winner?.transform??null}
}

/** @param {T.Decision} decision @param {number} [number] @returns {T.Trial|string|undefined} */
export function patchChoice(decision,number){
  if(decision.selection==='none')return
  const trial=number?decision.trials[number-1]:decision.trials.find(t=>t.transform===decision.transform)
  if(!number&&!trial)return '/blindspot patch 1\n/blindspot patch 2'
  if(trial?.outcome==='passed'&&!trial.blocked)return trial
}

/** @param {Pick<T.Row,'trials'>} row @returns {T.Pair[]} */
export function describe(row){
  if(!row.trials)throw Error('missing trials')
  return row.trials.filter(t=>t.outcome==='passed').map(t=>({
    transform:t.transform,control:t.control??null,hashes:t.members??[t.candidate]
  }))
}

/** @param {T.Decision} decision @param {string[][]} targets */
export function matchesTargets(decision,targets){
  const verified=describe(decision).map(pair=>pair.hashes)
  return verified.length>0&&JSON.stringify(verified)===JSON.stringify(targets)
}

/** @param {T.Row | undefined} row @returns {row is T.Row & T.Decision} */
export function isProposal(row){
  return row?.status==='proposed'&&Array.isArray(row.trials)&&typeof row.selection==='string'&&
    row.candidate!==undefined&&row.transform!==undefined
}
