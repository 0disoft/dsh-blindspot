import assert from 'node:assert/strict'
import fs from 'node:fs'
import {syncBuiltinESMExports} from 'node:module'
import {join} from 'node:path'
import {modules} from '../src/flow.mjs'

export async function openDiagnostics(mount,root){
  const events=new Map(),live=new Map()
  const agent={session:{id:'A'},model:{current:()=>({provider:'deepseek-account',model:'deepseek-flash'})}}
  live.set('A',agent.session)
  let command,route
  const close=mount({
    workingDirectory:{get:()=>root,host:()=>undefined},
    commands:{register(c){command=c.handler;return ()=>{}}},
    systemPrompt:{getSectionOrder:()=>0,section:()=>()=>{}},
    on(name,cb){events.set(name,cb);return ()=>events.delete(name)},
    inject(names,start){
      start({sessions:live,connection:{fetch:{register(r){route=r}}}})
      return {dispose(){}}
    }
  })
  const run=rawInput=>command({agent,rawInput})
  const names=['ui.mjs','store.mjs','state.mjs']
  const sources=modules(names.map(name=>({name}))).map(group=>group[1])
  const paths=names.map(name=>join(root,name))
  for(const i of [0,1])fs.writeFileSync(paths[i],sources[i])
  const challenge=run('on repair --bundle '+names.join(' '))
  assert.equal(run(challenge.text.match(/approve [a-f0-9]{8}/)[0]).kind,'success')
  events.get('agent/inbox/claimed')({agent,turn:1,message:{source:{kind:'user'},
    content:[{type:'text',text:'Truncate a Unicode filename.'}]}})
  events.get('session/event')(agent.session,{type:'assistant/message',data:{turn:1,
    message:{content:[{type:'text',text:'if (Intl.Segmenter) new Intl.Segmenter()'}]}}})
  const exec={agent,token:Symbol(),name:'write',arguments:{file_path:paths[2],content:sources[2]}}
  await events.get('tools/execute')(exec,()=>fs.writeFileSync(paths[2],sources[2]))
  events.get('tools/result')(exec,{isError:false,value:{path:paths[2]}})
  async function panel(){
    const response=await route.fetch(new Request('http://localhost'+route.path,{method:'POST',
      body:JSON.stringify({type:'client-request',method:'blindspot/diagnostics',rpcId:'1',payload:{args:{sessionId:'A'}}})}))
    return (await response.json()).result.value
  }
  const results=()=>JSON.parse(run('results').text)
  assert.equal(results().records.at(-1).status,'passed')
  return {panel,results,run,close,live,agent,paths,sources}
}

export async function countReads(query){
  const read=fs.readSync
  let reads=0
  fs.readSync=(...args)=>{reads++;return read(...args)}
  syncBuiltinESMExports()
  try{
    const value=await query()
    return {reads,value}
  }finally{
    fs.readSync=read
    syncBuiltinESMExports()
  }
}
