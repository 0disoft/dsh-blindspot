import {randomUUID} from 'node:crypto'
import {closeSync,fsyncSync,openSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'

/** @param {string} file @param {unknown} error @returns {never} */
function discard(file,error){
  try{unlinkSync(file)}
  catch(cleanup){
    throw new AggregateError([error,cleanup],'publication and cleanup failed',{cause:error})
  }
  throw error
}

/** @param {string} file @param {string} text */
export function writeExclusive(file,text){
  const fd=openSync(file,'wx',0o600)
  try{
    try{
      writeFileSync(fd,text)
      fsyncSync(fd)
    }catch(error){
      try{closeSync(fd)}
      catch(close){
        throw new AggregateError([error,close],'write and close failed',{cause:error})
      }
      throw error
    }
    closeSync(fd)
  }catch(error){discard(file,error)}
}

/** @param {string} file @param {object} data */
export function publish(file,data){
  const tmp=file+'.'+randomUUID()+'.tmp'
  writeExclusive(tmp,JSON.stringify(data))
  try{renameSync(tmp,file)}
  catch(error){discard(tmp,error)}
}

/**
 * @param {string} file
 * @param {{transform:string,scope:string,control:number[]|null,hashes:string[],failures:string[],saved?:boolean}} incident
 */
export function publishStop(file,incident){
  publish(file,{schema:1,...incident,saved:true})
  incident.saved=true
}
