import {basename} from 'node:path'

/**
 * @typedef {{has(id:string):boolean,lock(id:string):void,receipt(id:string):void,
 *   transaction(run:(db:Database)=>boolean):boolean}} Database
 * @typedef {(db:Database,id:string)=>boolean} Save
 * @typedef {(state:string[],id:string)=>void} Apply
 * @typedef {(db:Database,state:string[],id:string,notify:(id:string)=>void)=>boolean} Submit
 */

// The strings accepted by the checker come from these trusted functions.
// Never import, compile or call workspace code.
/** @type {Save[]} */
const stores=[
  function save(db,id){if(db.has(id))return false;db.lock(id);db.receipt(id);return true},
  function save(db,id){if(db.has(id))return false;return db.transaction(tx=>{tx.lock(id);tx.receipt(id);return true})},
  function save(db,id){return db.transaction(tx=>{if(tx.has(id))return false;tx.lock(id);tx.receipt(id);return true})}
]
/** @type {Apply[]} */
const states=[
  function apply(state,id){state.push(id)},
  function apply(state,id){if(!state.includes(id))state.push(id)}
]
/** @param {Save} save @param {Apply} apply @returns {Submit[]} */
function screens(save,apply){
  return [
    function submit(db,state,id,notify){apply(state,id);notify(id);return save(db,id)},
    function submit(db,state,id,notify){if(!save(db,id))return false;apply(state,id);notify(id);return true}
  ]
}

/** @param {{name:string}[]} files */
export function modules(files){
  const imports=['save','apply'].map((key,i)=>"import {"+key+"} from './"+basename(files[i+1].name)+"';").join('\n')
  return [screens(stores[0],states[0]),stores,states].map((group,i)=>group.map(fn=>
    (i===0?imports+'\n':'')+'export '+fn.toString()))
}

/** @param {string[][]} templates @param {(string|null)[]} sources */
export function identify(templates,sources){
  return sources.map((source,i)=>source==null?-1:templates[i].indexOf(source.replaceAll('\r\n','\n').replace(/\n$/u,'')))
}

export const transforms=['flow/transaction@1','flow/guarded-transaction@1']

/** @param {number[]} ids @param {number} variant */
export function repairedIds(ids,variant){
  return ids.map((id,i)=>id||(i===1?variant:1))
}

/**
 * @param {string[][]} templates
 * @param {string[]} sources
 * @param {number[]} ids
 * @param {number} variant
 */
export function repairFlow(templates,sources,ids,variant){
  const fixed=repairedIds(ids,variant)
  return sources.map((source,i)=>{
    if(ids[i]!==0)return source
    const text=templates[i][fixed[i]]
    const newline=source.includes('\r\n')?'\r\n':'\n'
    return text.replaceAll('\n',newline)+(source.endsWith('\n')?newline:'')
  })
}

// A committed ID is readable but a second write transaction cannot start.
// This fault is a fixed test input, never a live database error.
/** @param {number[]} ids */
export function duplicateRetry([ui,store,state]){
  const submit=screens(stores[store],states[state])[ui]
  const refused=new Error('injected write refusal')
  /** @type {string[]} */
  const visible=['a']
  /** @type {string[]} */
  const notifications=[]
  /** @type {Database} */
  const db={has:id=>id==='a',lock(){throw refused},receipt(){throw refused},transaction(){throw refused}}
  try{
    const result=submit(db,visible,'a',id=>notifications.push(id))
    return result===false&&visible.join(',')==='a'&&notifications.length===0
  }catch(error){
    if(error!==refused)throw error
    return false
  }
}

/** @param {number[]} ids */
export function exercise([ui,store,state]){
  if([ui,store,state].includes(-1))return null
  const submit=screens(stores[store],states[state])[ui]
  /** @type {string[]} */
  const locks=[]
  /** @type {string[]} */
  const receipts=[]
  /** @type {string[]} */
  const visible=[]
  /** @type {string[]} */
  const notifications=[]
  /** @type {string[]} */
  const failures=[]
  let reject=false
  /** @type {Database} */
  const db={
    has:id=>locks.includes(id),
    lock:id=>locks.push(id),
    receipt(id){if(reject)throw Error('last write');receipts.push(id)},
    transaction(fn){
      const a=locks.length,b=receipts.length
      try{return fn(db)}catch(error){locks.length=a;receipts.length=b;throw error}
    }
  }
  /** @param {string} id */
  const send=id=>submit(db,visible,id,x=>notifications.push(x))
  /** @param {string} expected */
  const consistent=expected=>[locks,receipts,visible,notifications].every(list=>list.join(',')===expected)
  if(send('a')!==true||!consistent('a'))failures.push('success')
  reject=true
  let failed=false
  try{send('b')}catch(error){failed=error instanceof Error&&error.message==='last write'}
  if(!failed||!consistent('a'))failures.push('rollback')
  reject=false
  if(send('b')!==true||!consistent('a,b'))failures.push('retry')
  if(send('b')!==false||!consistent('a,b'))failures.push('duplicate')
  // Reconcile an entry already present in the UI before the durable write.
  visible.push('c')
  if(send('c')!==true||!consistent('a,b,c'))failures.push('reconcile')
  return failures
}

// Interpret only the closed submit/save/apply templates. Each visible redemption
// costs three units. Faults happen before commit, never in a user's database.
/** @param {number[]} ids */
export function persistDiagnostic(ids){
  const checker='persist/redemption@1'
  const [ui,store,state]=ids
  const submit=screens(stores[store],states[state])[ui]
  if(ids.length!==3||!stores[store]||!states[state]||!submit)
    return {checker,outcome:'unverified',failures:null}
  const failures=[]
  for(const fault of ['refused','exception']){
    /** @type {string[]} */
    const visible=[]
    const error=new Error('fixture failure')
    let locked=false,committed=false,alerts=0,failing=true
    /** @type {Database} */
    const db={
      has:()=>locked,lock:()=>{locked=true},
      receipt(){if(failing)throw error;committed=true},
      transaction(run){
        if(failing&&fault==='refused')return false
        const before=locked
        try{return run(db)}catch(e){locked=before;throw e}
      }
    }
    // Nontransactional saves have no refusal result. Model a refused save
    // at the submit boundary, and test their partial writes on exceptions.
    const send=()=>submit(db,visible,'voucher',()=>{alerts++})
    const balance=()=>10-visible.length*3
    let rejected=false
    try{
      rejected=fault==='refused'&&store===0?
        screens(()=>false,states[state])[ui](db,visible,'voucher',()=>{alerts++})===false:send()===false
    }catch(e){if(e!==error)throw e;rejected=fault==='exception'}
    if(!rejected||balance()!==10||alerts!==0||committed||locked)failures.push(fault)
    failing=false
    if(!send()||!committed||balance()!==7||alerts!==1)failures.push(fault+'-retry')
    if(send()!==false||balance()!==7||alerts!==1)failures.push(fault+'-duplicate')
  }
  if(!duplicateRetry(ids))failures.push('duplicate-retry')
  return {checker,outcome:failures.length?'failed':'passed',failures}
}
