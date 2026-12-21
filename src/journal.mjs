import {randomUUID} from 'node:crypto'
import {homedir} from 'node:os'
import {isAbsolute,join,relative} from 'node:path'
import {closeSync,constants,existsSync,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,readFileSync,
  readdirSync,realpathSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {describe} from './candidates.mjs'
import {digest,snapshot} from './verify.mjs'

const validId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const hash=/^[0-9a-f]{64}$/
const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])
const version=session=>digest(JSON.stringify([session.config,session.mode,session.attribution,session.reuse]))

function directory(base,name){
  const path=join(base,name)
  try{mkdirSync(path,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
  if(!lstatSync(path).isDirectory()||relative(path,realpathSync.native(path)))throw Error('unsafe journal directory')
  return path
}

function publish(file,data){
  const tmp=file+'.'+randomUUID()+'.tmp'
  const fd=openSync(tmp,'wx',0o600)
  try{
    writeFileSync(fd,JSON.stringify(data))
    fsyncSync(fd)
  }finally{closeSync(fd)}
  renameSync(tmp,file)
}

export function classify(before,targets,current){
  if(equal(before,current))return 'unapplied'
  if(targets.some(t=>equal(t,current)))return 'applied'
  return targets.some(t=>current.every((v,i)=>v===before[i]||v===t[i]))?'mixed':'external'
}

function location(){
  const home=process.env.DSH_HOME||join(homedir(),'.dsh')
  const profile=process.env.DSH_PROFILE_DIR||process.env.DSH_PROFILE||'default'
  if(!isAbsolute(home)||/^[\\/]{2}/.test(home))throw Error('local journal required')
  const base=existsSync(home)?realpathSync.native(home):home
  return {base,profile}
}

// Read previously consented stop markers without enabling or creating a journal.
export function projectStops(identity){
  const {base,profile}=location()
  let dir=base
  for(const name of ['blindspot-journal',digest(profile),'guard-'+identity]){
    dir=join(dir,name)
    if(!existsSync(dir))return []
    if(!lstatSync(dir).isDirectory()||relative(dir,realpathSync.native(dir)))throw Error('unsafe guard directory')
  }
  const records=[]
  for(const name of readdirSync(dir)){
    if(!name.endsWith('.stop'))continue
    const file=join(dir,name)
    const stat=lstatSync(file)
    if(!stat.isFile()||stat.nlink!==1||stat.size>4096)throw Error('invalid stop')
    const data=JSON.parse(readFileSync(file,'utf8'))
    if(data.schema!==1||data.saved!==true||typeof data.transform!=='string'||
      name!==digest(data.transform)+'.stop'||!hash.test(data.scope)||!Array.isArray(data.failures)||
      !data.failures.length||!Array.isArray(data.hashes)||!data.hashes.every(x=>hash.test(x)))
      throw Error('invalid stop')
    records.push(data)
  }
  return records
}

// No path, source, patch, execution token or approval is serialized.
export function openJournal(session){
  const scope=session.scope.id
  const files=session.scope.files??[session.scope]
  const {base,profile}=location()
  const profileDir=()=>directory(directory(base,'blindspot-journal'),digest(profile))
  const dir=()=>directory(profileDir(),scope)
  const guardDir=()=>directory(profileDir(),'guard-'+files[0].identity)
  const guardPath=transform=>join(guardDir(),digest(transform)+'.stop')
  function stop(incident){
    incident.saved=true
    publish(guardPath(incident.transform),{schema:1,...incident})
  }
  function restore(incident){
    const saved=projectStops(files[0].identity).find(r=>r.transform===incident.transform)
    if(!saved||saved.scope!==scope||!equal(saved.hashes,incident.hashes))throw Error('stale stop')
    unlinkSync(guardPath(incident.transform))
  }
  function path(id){
    if(!validId.test(id))throw Error('invalid journal id')
    return join(dir(),id+'.json')
  }
  const ids=()=>readdirSync(dir()).filter(n=>n.endsWith('.json')&&validId.test(n.slice(0,-5))).map(n=>n.slice(0,-5))
  function load(id){
    const file=path(id)
    const stat=lstatSync(file)
    if(!stat.isFile()||stat.nlink!==1||stat.size>4096)throw Error('invalid journal')
    const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW??0))
    try{
      const opened=fstatSync(fd)
      if(opened.ino!==stat.ino||opened.dev!==stat.dev||opened.size!==stat.size)throw Error('changed journal')
      const data=JSON.parse(readFileSync(fd,'utf8'))
      const vector=a=>Array.isArray(a)&&a.length===files.length&&a.every(x=>typeof x==='string'&&(x==='absent'||hash.test(x)))
      if(data.schema!==1||data.scope!==scope||data.id!==id||!hash.test(data.policy)||
        !['write','patch'].includes(data.kind)||!vector(data.before)||!Array.isArray(data.targets)||
        data.targets.length<1||data.targets.length>2||!data.targets.every(vector))throw Error('invalid journal')
      return data
    }finally{closeSync(fd)}
  }
  function start(before,expected){
    if(ids().length>=64)throw Error('journal full')
    const id=randomUUID()
    publish(path(id),{schema:1,id,scope,policy:version(session),kind:'write',before,targets:[expected]})
    return id
  }
  function finish(id,row){
    if(!id||row?.status!=='proposed')return
    const data=load(id)
    const before=row.members??[row.after]
    if(!equal(before,data.targets[0])||data.policy!==version(session))throw Error('generation mismatch')
    const targets=row.trials.filter(t=>t.outcome==='passed').map(t=>t.members??[t.candidate])
    const audit=describe(row).map(({transform,control})=>({transform,control}))
    publish(path(id),{...data,kind:'patch',before,targets,audit,cap:row.attempts})
  }
  function list(){
    const current=files.map(f=>snapshot(f).hash)
    return ids().map(id=>{
      try{
        const data=load(id)
        const compatible=data.policy===version(session)
        return {id,kind:data.kind,compatible,state:compatible?classify(data.before,data.targets,current):'incompatible'}
      }
      catch{return {id,kind:'invalid'}}
    })
  }
  function resume(id){
    const data=load(id)
    if(data.policy!==version(session))return session.record('held','journal-policy')
    const current=files.map(f=>snapshot(f).hash)
    const state=classify(data.before,data.targets,current)
    const recovery={id,kind:data.kind,state}
    if(state==='mixed'||state==='external')return session.record('held','journal-'+state,{recovery})
    if(state==='applied'&&data.kind==='patch'){
      if(Array.isArray(data.audit)&&data.audit.length===data.targets.length){
        const pairs=data.targets.map((hashes,i)=>({...data.audit[i],hashes}))
        session.guard?.inspect(pairs)
        recovery.guard=session.guard?.status().last
      }else recovery.guard={state:'unknown',reason:'legacy'}
    }
    const retry=state==='unapplied'&&data.kind==='patch'
    const row=session.recheck(current,recovery,retry?data.targets:undefined,data.cap===1?1:undefined)
    if(row.status==='proposed')session.guard?.track(row)
    return row
  }
  function resolve(id){
    if(load(id).policy!==version(session))throw Error('journal policy mismatch')
    unlinkSync(path(id))
  }
  dir()
  return {start,finish,list,resume,resolve,stop,restore}
}
