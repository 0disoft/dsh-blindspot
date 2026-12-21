import {join} from 'node:path'
import {writeFileSync} from 'node:fs'
import {mount} from '../src/host/dsh.mjs'
import {modules} from '../src/flow.mjs'
import {original} from '../src/verify.mjs'
import assert from 'node:assert/strict'

export const names=['ui.mjs','store.mjs','state.mjs']
const specs=modules(names.map(name=>({name})))
export const broken=specs.map(options=>options[0]+'\n')
export const fixed=specs.map(options=>options[1]+'\n')
export const single='on repair label.js --journal'
export const bundle='on repair --bundle '+names.join(' ')+' --compare --journal'

export function open(root){
  let command
  const agent={session:{},model:{current:()=>({provider:'deepseek-account',model:'deepseek-flash'})}}
  const events=new Map()
  const close=mount({
    workingDirectory:{get:()=>root,host:()=>undefined},
    commands:{register(c){command=c.handler;return ()=>{}}},
    systemPrompt:{getSectionOrder:()=>0,section:()=>()=>{}},
    on:(event,cb)=>{events.set(event,cb);return ()=>events.delete(event)}
  })
  const run=rawInput=>command({agent,rawInput})
  function approve(input=single){
    const challenge=run(input)
    assert.equal(challenge.kind,'success',challenge.text)
    assert.equal(run(challenge.text.match(/approve [a-f0-9]{8}/)[0]).kind,'success')
  }
  async function write(name='label.js',content=original,boundary){
    const file_path=join(root,name)
    const exec={agent,token:Symbol(),name:'write',arguments:{file_path,content}}
    await events.get('tools/execute')(exec,()=>{
      boundary?.('before')
      writeFileSync(file_path,content)
      boundary?.('after')
    })
    events.get('tools/result')(exec,{isError:false,value:{path:file_path}})
  }
  const list=()=>JSON.parse(run('journal list').text)
  const resume=id=>JSON.parse(run('journal resume '+id).text)
  return {run,approve,write,list,resume,close}
}
