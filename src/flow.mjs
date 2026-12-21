import {basename} from 'node:path'

// The strings accepted by the checker come from these trusted functions.
// Never import, compile or call workspace code.
const stores=[
  function save(db,id){if(db.has(id))return false;db.lock(id);db.receipt(id);return true},
  function save(db,id){if(db.has(id))return false;return db.transaction(tx=>{tx.lock(id);tx.receipt(id);return true})},
  function save(db,id){return db.transaction(tx=>{if(tx.has(id))return false;tx.lock(id);tx.receipt(id);return true})}
]
const states=[
  function apply(state,id){state.push(id)},
  function apply(state,id){if(!state.includes(id))state.push(id)}
]
function screens(save,apply){
  return [
    function submit(db,state,id,notify){apply(state,id);notify(id);return save(db,id)},
    function submit(db,state,id,notify){if(!save(db,id))return false;apply(state,id);notify(id);return true}
  ]
}

export function modules(files){
  const imports=['save','apply'].map((key,i)=>"import {"+key+"} from './"+basename(files[i+1].name)+"';").join('\n')
  return [screens(),stores,states].map((group,i)=>group.map(fn=>
    (i===0?imports+'\n':'')+'export '+fn.toString()))
}

export function identify(templates,sources){
  return sources.map((source,i)=>templates[i].indexOf(source?.replaceAll('\r\n','\n').replace(/\n$/u,'')))
}

export function repairFlow(templates,sources,ids,variant){
  return sources.map((source,i)=>{
    if(ids[i]!==0)return source
    const text=templates[i][i===1?variant:1]
    const newline=source.includes('\r\n')?'\r\n':'\n'
    return text.replaceAll('\n',newline)+(source.endsWith('\n')?newline:'')
  })
}

// A committed ID is readable but a second write transaction cannot start.
// This fault is a fixed test input, never a live database error.
export function duplicateRetry([ui,store,state]){
  const submit=screens(stores[store],states[state])[ui]
  const refused=new Error('injected write refusal')
  const visible=['a'],notifications=[]
  const db={has:id=>id==='a',transaction(){throw refused}}
  try{
    const result=submit(db,visible,'a',id=>notifications.push(id))
    return result===false&&visible.join(',')==='a'&&notifications.length===0
  }catch(error){
    if(error!==refused)throw error
    return false
  }
}

export function exercise([ui,store,state]){
  if([ui,store,state].includes(-1))return null
  const submit=screens(stores[store],states[state])[ui]
  const locks=[],receipts=[],visible=[],notifications=[],failures=[]
  let reject=false
  const db={
    has:id=>locks.includes(id),
    lock:id=>locks.push(id),
    receipt(id){if(reject)throw Error('last write');receipts.push(id)},
    transaction(fn){
      const a=locks.length,b=receipts.length
      try{return fn(db)}catch(error){locks.length=a;receipts.length=b;throw error}
    }
  }
  const send=id=>submit(db,visible,id,x=>notifications.push(x))
  const consistent=expected=>[locks,receipts,visible,notifications].every(list=>list.join(',')===expected)
  if(send('a')!==true||!consistent('a'))failures.push('success')
  reject=true
  let failed=false
  try{send('b')}catch(error){failed=error.message==='last write'}
  if(!failed||!consistent('a'))failures.push('rollback')
  reject=false
  if(send('b')!==true||!consistent('a,b'))failures.push('retry')
  if(send('b')!==false||!consistent('a,b'))failures.push('duplicate')
  // Reconcile an entry already present in the UI before the durable write.
  visible.push('c')
  if(send('c')!==true||!consistent('a,b,c'))failures.push('reconcile')
  return failures
}
