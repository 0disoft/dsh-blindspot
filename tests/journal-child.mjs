import fs,{writeFileSync} from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {corrected} from '../src/verify.mjs'
import {join} from 'node:path'
import {open,bundle,single,names,broken,fixed} from './journal-fixture.mjs'

const [root,kind,index,when]=process.argv.slice(2)
const host=open(root)
host.approve(['single','publish','single-patch'].includes(kind)?single:bundle)
function stop(i,stage){
  if(i===Number(index)&&stage===when){
    writeFileSync(join(root,'checkpoint'),stage)
    process.kill(process.pid,'SIGKILL')
  }
}
if(kind==='publish'){
  const rename=fs.renameSync
  let publication=0
  fs.renameSync=(from,to)=>{
    stop(publication,'before')
    rename(from,to)
    stop(publication,'after')
    publication++
  }
  syncBuiltinESMExports()
  await host.write()
}else if(kind==='single-patch'){
  await host.write()
  if(!host.run('patch').text.includes('@@'))throw Error('missing patch')
  stop(0,'before')
  writeFileSync(join(root,'label.js'),corrected)
  stop(0,'after')
}else if(kind==='single')await host.write(undefined,undefined,stage=>stop(0,stage))
else{
  for(const [i,name] of names.entries()){
    await host.write(name,broken[i],stage=>{if(kind==='write')stop(i,stage)})
  }
  if(kind==='patch'){
    const patch=host.run('patch').text
    for(const [i,name] of names.entries()){
      if(!patch.includes('+++ b/'+name))throw Error('missing patch')
      stop(i,'before')
      writeFileSync(join(root,name),fixed[i])
      stop(i,'after')
    }
  }
}
throw Error('missed interruption')
