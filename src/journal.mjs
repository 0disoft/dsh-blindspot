/** @import * as T from './contracts.js' */
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {homedir} from 'node:os'
import {isAbsolute,join,relative} from 'node:path'
import {closeSync,constants,fstatSync,lstatSync,mkdirSync,openSync,readSync,
  readdirSync,realpathSync,unlinkSync} from 'node:fs'
import {publish,publishStop} from './journal-store.mjs'
import {describe,spread,fromArray} from './candidates.mjs'
import {transforms as bundleTransforms} from './flow.mjs'
import {digest,policyFingerprint} from './fingerprint.mjs'
import {snapshot} from './verify.mjs'

/** @param {unknown} value @returns {value is Record<string,unknown>} */
function isRecord(value){
  return value!==null && typeof value==='object' && !Array.isArray(value)
}

const validId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const hash=/^[0-9a-f]{64}$/
/** @param {string[]} a @param {string[]} b */
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])

/** @param {string} base @param {string} name */
function directory(base,name){
  const path=join(base,name)
  try{mkdirSync(path,{mode:0o700})}catch(e){if(!(e instanceof Error)||!('code' in e)||e.code!=='EEXIST')throw e}
  if(!lstatSync(path).isDirectory()||relative(path,realpathSync.native(path)))throw Error('unsafe journal directory')
  return path
}

/** @param {string[]} before @param {string[][]} targets @param {string[]} current */
export function classify(before,targets,current){
  if(equal(before,current))return 'unapplied'
  if(targets.some(t=>equal(t,current)))return 'applied'
  return targets.some(t=>current.every((v,i)=>v===before[i]||v===t[i]))?'mixed':'external'
}

function location(){
  const home=process.env.DSH_HOME||join(homedir(),'.dsh')
  const profile=process.env.DSH_PROFILE_DIR||process.env.DSH_PROFILE||'default'
  if(!isAbsolute(home)||/^[\\/]{2}/.test(home))throw Error('local journal required')
  const base=lstatSync(home,{throwIfNoEntry:false})?realpathSync.native(home):home
  return {base,profile}
}

/** @param {string} file @param {'journal'|'stop'} kind @returns {unknown} */
function readRecord(file,kind){
  const stat=lstatSync(file)
  if(!stat.isFile()||stat.nlink!==1||stat.size>4096)throw Error('invalid '+kind)
  const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0)|(constants.O_NONBLOCK??0))
  try{
    const opened=fstatSync(fd)
    if(!opened.isFile()||opened.nlink!==1||opened.dev!==stat.dev||opened.ino!==stat.ino||opened.size!==stat.size)
      throw Error('changed '+kind)
    const bytes=Buffer.alloc(stat.size+1)
    if(readSync(fd,bytes,0,bytes.length,0)!==stat.size)throw Error('changed '+kind)
    return JSON.parse(bytes.toString('utf8',0,stat.size))
  }finally{closeSync(fd)}
}

// Read previously consented stop markers without enabling or creating a journal.
/** @param {string} identity @returns {T.Stop[]} */
export function projectStops(identity){
  const {base,profile}=location()
  let dir=base
  for(const name of ['blindspot-journal',digest(profile),'guard-'+identity]){
    dir=join(dir,name)
    const stat=lstatSync(dir,{throwIfNoEntry:false})
    if(!stat)return []
    if(!stat.isDirectory()||relative(dir,realpathSync.native(dir)))throw Error('unsafe guard directory')
  }
  const records=[]
  for(const name of readdirSync(dir)){
    if(!name.endsWith('.stop'))continue
    const file=join(dir,name)
    const data=readRecord(file,'stop')
    if(!isRecord(data)||data.schema!==1||data.saved!==true)throw Error('invalid stop')
    const {transform,scope,failures,hashes}=data
    if(typeof transform!=='string'||name!==digest(transform)+'.stop'||
      typeof scope!=='string'||!hash.test(scope)||!Array.isArray(failures)||!failures.length||
      !Array.isArray(hashes)||!hashes.every(x=>typeof x==='string'&&hash.test(x)))
      throw Error('invalid stop')
    // Legacy markers may omit control. The transform still fixes the file count.
    if(!hashes.length||([spread,fromArray].includes(transform)&&hashes.length!==1)||
       (bundleTransforms.includes(transform)&&hashes.length!==3))throw Error('invalid stop')
    records.push({...data,transform,scope,failures,hashes,saved:true})
  }
  return records
}

// No path, source, patch, execution token or approval is serialized.
/** @param {T.Session} session */
export function openJournal(session){
  const scope=session.scope.id
  const files=session.scope.files??[session.scope]
  const {base,profile}=location()
  const profileDir=()=>directory(directory(base,'blindspot-journal'),digest(profile))
  const dir=()=>directory(profileDir(),scope)
  const guardDir=()=>directory(profileDir(),'guard-'+files[0].identity)
  /** @param {string} transform */
  const guardPath=transform=>join(guardDir(),digest(transform)+'.stop')
  /** @param {T.Incident} incident */
  function stop(incident){
    publishStop(guardPath(incident.transform),incident)
  }
  /** @param {T.Stop} incident */
  function restore(incident){
    const saved=projectStops(files[0].identity).find(r=>r.transform===incident.transform)
    if(!saved||saved.scope!==scope||!equal(saved.hashes,incident.hashes)||
       !isDeepStrictEqual(saved.control,incident.control)||!isDeepStrictEqual(saved.failures,incident.failures))
      throw Error('stale stop')
    unlinkSync(guardPath(incident.transform))
  }
  /** @param {string} id */
  function path(id){
    if(!validId.test(id))throw Error('invalid journal id')
    return join(dir(),id+'.json')
  }
  const ids=()=>readdirSync(dir()).filter(n=>n.endsWith('.json')&&validId.test(n.slice(0,-5))).map(n=>n.slice(0,-5))
  /** @param {string} id */
  function load(id){
    const data=readRecord(path(id),'journal')
    /** @param {unknown} a @returns {a is string[]} */
    const vector=a=>Array.isArray(a)&&a.length===files.length&&a.every(x=>typeof x==='string'&&(x==='absent'||hash.test(x)))
    if(!isRecord(data)||data.schema!==1||data.scope!==scope||data.id!==id)throw Error('invalid journal')
    const {policy,kind,before,targets,audit,cap}=data
    if(typeof policy!=='string'||!hash.test(policy)||(kind!=='write'&&kind!=='patch')||
      !vector(before)||!Array.isArray(targets)||targets.length<1||targets.length>2||
      !targets.every(vector))throw Error('invalid journal')
    return {...data,policy,kind,before,targets,audit,cap}
  }
  /** @param {string[]} before @param {string[]} expected */
  function start(before,expected){
    if(ids().length>=64)throw Error('journal full')
    const id=randomUUID()
    publish(path(id),{schema:1,id,scope,policy:policyFingerprint(session),kind:'write',before,targets:[expected]})
    return id
  }
  /** @param {string} id @param {T.Row} row */
  function finish(id,row){
    if(!id||row?.status!=='proposed')return
    const data=load(id)
    if(!row.trials||!row.after)throw Error('incomplete proposal')
    const before=row.members??[row.after]
    if(!equal(before,data.targets[0])||data.policy!==policyFingerprint(session))throw Error('generation mismatch')
    const pairs=describe(row)
    const targets=pairs.map(pair=>pair.hashes)
    const audit=pairs.map(({transform,control})=>({transform,control}))
    publish(path(id),{...data,kind:'patch',before,targets,audit,cap:row.attempts})
  }
  function list(){
    const current=files.map(f=>snapshot(f).hash)
    return ids().map(id=>{
      try{
        const data=load(id)
        const compatible=data.policy===policyFingerprint(session)
        return {id,kind:data.kind,compatible,state:compatible?classify(data.before,data.targets,current):'incompatible'}
      }
      catch{return {id,kind:'invalid'}}
    })
  }
  /** @param {string} id */
  function resume(id){
    const data=load(id)
    if(data.policy!==policyFingerprint(session))return session.record('held','journal-policy')
    const current=files.map(f=>snapshot(f).hash)
    const state=classify(data.before,data.targets,current)
    /** @type {T.Recovery} */
    const recovery={id,kind:data.kind,state}
    if(state==='mixed'||state==='external')return session.record('held','journal-'+state,{recovery})
    if(state==='applied'&&data.kind==='patch'){
      const audit=data.audit
      if(Array.isArray(audit)&&audit.length===data.targets.length){
        const pairs=data.targets.map((hashes,i)=>{
          /** @type {unknown} */
          const entry=audit[i]
          return isRecord(entry)?{...entry,hashes}:{hashes}
        })
        session.guard?.inspect(pairs)
        recovery.guard=session.guard?.status().last
      }else recovery.guard={state:'unknown',reason:'legacy'}
    }
    const retry=state==='unapplied'&&data.kind==='patch'
    const row=session.recheck(current,recovery,retry?data.targets:undefined,data.cap===1?1:undefined)
    if(row.status==='proposed')session.guard?.track(row)
    return row
  }
  /** @param {string} id */
  function resolve(id){
    if(load(id).policy!==policyFingerprint(session))throw Error('journal policy mismatch')
    unlinkSync(path(id))
  }
  dir()
  return {start,finish,list,resume,resolve,stop,restore}
}
