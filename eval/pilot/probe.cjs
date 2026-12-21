// Installed only in a temporary evaluation profile.
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const wait=require('node:timers/promises').setTimeout
const route={provider:'deepseek-account',model:'deepseek-flash'}

async function observe(ctx,slot,cwd){
  let agent
  for(let n=0;n<100;n++){
    try{
      const handle=await ctx.agents.create({sessionId:'pilot-'+crypto.randomUUID(),meta:{cwd},agentOptions:route})
      agent=handle.agent
      break
    }catch(e){
      if(!e.message.includes('no agent factory registered'))throw e
      await wait(100)
    }
  }
  if(!agent)throw Error('no agent')
  const signal=AbortSignal.timeout(30000)
  const run=async cmd=>{
    const {result}=await ctx.commands.execute(agent,'/blindspot '+cmd,[],signal)
    if(result.kind!=='success')throw Error('command')
    return result.text
  }
  await run('lang ko')
  if(slot.arm==='C'){
    // Isolated synthetic work folders only. This probe never requests repair.
    const confirm=(await run('on verify')).match(/approve [0-9a-f]{8}/)?.[0]
    if(!confirm||!(await run(confirm)).includes(' ON'))throw Error('approval')
  }else await run('off')
  const message={id:crypto.randomUUID(),source:{kind:'user'},content:[{type:'text',text:slot.prompt}]}
  agent.ctx.emit('agent/inbox/claimed',{agent,turn:1,message})
  const decision=await agent.dispatch.waterfall('agent/pre-step',
    {messages:[message],step:1,turn:1,signal,modelSelection:route},
    async()=>({kind:'enter',messages:[message]}))
  const staticMessages=decision.messages.filter(m=>m.source.kind==='agent-instructions')
  const assembled=await ctx.systemPrompt.assemble({agent,session:agent.session,scope:agent,modelSelection:route})
  const blind=assembled.sections.filter(s=>s.name==='dsh-blindspot')
  if(blind.length!==1||staticMessages.length!==(slot.arm==='B'?1:0))throw Error('unexpected sections')
  let guidance=blind[0].text
  if(slot.arm==='B'){
    const body=staticMessages[0].content.map(b=>b.text).join('\n')
    if(guidance||body.split('Instructions from:').length!==2||!body.includes(slot.guidance.trimEnd()))
      throw Error('static section')
    const start=body.indexOf(slot.guidance.trimEnd())
    guidance=body.slice(start,start+slot.guidance.length)
  }
  return {guidance,session:agent.session.id}
}

async function request(ctx,slot,observed,trial){
  const signal=AbortSignal.timeout(trial.settings.maxSeconds*1000)
  let source='',usage,finish
  try{
    for await(const part of ctx.llm.stream({...route,sessionId:observed.session,tools:[],signal,
      maxTokens:trial.maxTokens,system:observed.guidance||undefined,
      messages:[{role:'user',content:[{type:'text',text:slot.prompt}]}]})){
      if(part.type==='text-delta')source+=part.text
      if(part.type==='usage')usage=part.usage
      if(part.type==='finish')finish=part.reason.kind
    }
  }catch{return {status:signal.aborted?'timeout':'error'}}
  const inputTokens=Number.isInteger(usage?.inputTokens)
    ?usage.inputTokens+(usage.cacheReadTokens??0)+(usage.cacheWriteTokens??0):null
  return {status:signal.aborted?'timeout':finish==='stop'?'ok':'error',source,
    inputTokens,outputTokens:usage?.outputTokens??null,instructionTokens:observed.guidance?null:0}
}

module.exports={
  name:'blindspot-pilot',inject:['commands','systemPrompt','agents','sessions','appExit','llm'],
  async apply(ctx){
    try{
      const runner=await import(pathToFileURL(process.env.BLINDSPOT_RUNNER).href)
      await runner.run(process.env.BLINDSPOT_BATCH,process.env.BLINDSPOT_MODE,
        (slot,cwd)=>observe(ctx,slot,cwd),(slot,obs,trial)=>request(ctx,slot,obs,trial))
      ctx.get('appExit')(0)
    }catch(e){
      fs.writeFileSync(path.join(process.env.DSH_HOME,'failed.txt'),
        String(e.stack).split('\n').slice(1,4).join('\n'))
      ctx.get('appExit')(1)
    }
  }
}

// Exercise the same request construction with a synthetic stream in tests.
module.exports.request=request
