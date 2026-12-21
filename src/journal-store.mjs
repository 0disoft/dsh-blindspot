import {randomUUID} from 'node:crypto'
import {closeSync,fsyncSync,openSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'

/** @param {string} file @param {object} data */
export function publish(file,data){
  const tmp=file+'.'+randomUUID()+'.tmp'
  const fd=openSync(tmp,'wx',0o600)
  try{
    try{
      writeFileSync(fd,JSON.stringify(data))
      fsyncSync(fd)
    }finally{closeSync(fd)}
    renameSync(tmp,file)
  }catch(error){
    try{unlinkSync(tmp)}
    catch(cleanup){
      throw new AggregateError([error,cleanup],'journal publication and cleanup failed',{cause:error})
    }
    throw error
  }
}

/**
 * @param {string} file
 * @param {{transform:string,scope:string,control:number[]|null,hashes:string[],failures:string[],saved?:boolean}} incident
 */
export function publishStop(file,incident){
  publish(file,{schema:1,...incident,saved:true})
  incident.saved=true
}
