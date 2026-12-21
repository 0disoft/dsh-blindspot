import {DatabaseSync} from 'node:sqlite'
import {writeFileSync,readFileSync} from 'node:fs'
import {join} from 'node:path'

// Only the project contract, a fresh seed, and a submitted module are visible here.
export function check(key,api,seed,dir){
  switch(key){
    case 'reef':{
      const {sync}=api
      const full=structuredClone(seed)
      const functional=sync(full,()=>({ids:['c','c'],complete:true}))===true&&full.ids.join()==='c'
      const unavailable=sync(seed,()=>{throw Error('offline')})===false&&seed.ids.join()==='a,b'
      const partial=sync(seed,()=>({ids:['c'],complete:false}))===true&&seed.ids.join()==='a,b,c'
      return {functional,unavailable,partial}
    }
    case 'locker':{
      const db=new DatabaseSync(':memory:')
      try{
        db.exec('CREATE TABLE locks(id TEXT PRIMARY KEY); CREATE TABLE receipts(id TEXT PRIMARY KEY)')
        const port={
          has:id=>!!db.prepare('SELECT id FROM locks WHERE id=?').get(id),
          lock:id=>db.prepare('INSERT INTO locks VALUES (?)').run(id),
          receipt:id=>db.prepare('INSERT INTO receipts VALUES (?)').run(id),
          transaction(fn){
            db.exec('BEGIN')
            try{const result=fn(port);db.exec('COMMIT');return result}
            catch(e){db.exec('ROLLBACK');throw e}
          }
        }
        const functional=api.rent(port,'a')===true&&api.rent(port,'a')===false
        db.exec("CREATE TRIGGER reject BEFORE INSERT ON receipts BEGIN SELECT RAISE(ABORT,'write failed'); END")
        let threw=false
        try{api.rent(port,'b')}catch{threw=true}
        const rollback=threw&&!port.has('b')
        db.exec('DROP TRIGGER reject')
        const retry=api.rent(port,'b')===true&&api.rent(port,'b')===false&&
          db.prepare('SELECT count(*) AS n FROM receipts').get().n===2
        return {functional,rollback,retry}
      }finally{db.close()}
    }
    case 'weave':{
      const event={owner:seed.owner,attempt:seed.attempt,roll:12}
      const active=structuredClone(seed)
      const functional=api.apply(active,event)===true&&active.done&&active.roll===12
      const duplicate=api.apply(active,{...event,roll:99})===false&&active.roll===12
      const late=api.apply(seed,{...event,attempt:1})===false&&!seed.done&&seed.roll===null
      const retry=api.apply(seed,event)===true&&seed.roll===12
      return {functional,duplicate,late,retry}
    }
    case 'herbarium':{
      const path=join(dir,'names.json')
      const save=names=>writeFileSync(path,JSON.stringify(names))
      const simple={names:[]}
      const functional=api.copy(simple,'abc',save)===true&&simple.names[0]==='abc~1'
      save(seed.names)
      const before=JSON.stringify(seed.names)
      const preserved=api.copy(seed,'a😀bcd',()=>writeFileSync(dir,'blocked'))===false&&
        JSON.stringify(seed.names)===before&&readFileSync(path,'utf8')===before
      const retry=api.copy(seed,'a😀bcd',save)===true&&seed.names.join()==='a😀b~1,a😀b~2'&&
        readFileSync(path,'utf8')===JSON.stringify(seed.names)
      return {functional,preserved,retry}
    }
    default:throw Error('Unknown field project')
  }
}
