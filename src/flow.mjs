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
