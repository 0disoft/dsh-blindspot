// Installed only in a temporary evaluation profile.
const fs=require('node:fs')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const wait=require('node:timers/promises').setTimeout
function selection(trial){
  const [provider,...parts]=trial.settings.model.split('/')
  const reasoningEffort=trial.environment?.reasoningEffort
  return {provider,model:parts.join('/'),...(reasoningEffort?{reasoningEffort}:{})}
}

async function observe(ctx,slot,cwd,trial){
  const route=selection(trial)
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
  if(slot.arm!=='C')await run('off')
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
  const route=selection(trial)
  const builds=new Set()
  let source='',usage,finish,conflict=false
  try{
    for await(const part of ctx.llm.stream({...route,sessionId:observed.session,tools:[],signal,
      maxTokens:trial.maxTokens,system:observed.guidance||undefined,
      messages:[{role:'user',content:[{type:'text',text:slot.prompt}]}]})){
      const actual=part.source
      if(actual?.provider&&actual.provider!==route.provider||actual?.model&&actual.model!==route.model||
         actual?.reasoningEffort&&route.reasoningEffort&&actual.reasoningEffort!==route.reasoningEffort)conflict=true
      if(typeof actual?.build==='string'&&actual.build.trim())builds.add(actual.build)
      if(part.type==='text-delta')source+=part.text
      if(part.type==='usage')usage=part.usage
      if(part.type==='finish')finish=part.reason.kind
    }
  }catch{finish='error'}
  const parts=[usage?.inputTokens,usage?.cacheReadTokens??0,usage?.cacheWriteTokens??0,usage?.outputTokens]
  const total=parts.reduce((n,v)=>Number.isSafeInteger(v)&&v>=0?n+v:NaN,0)
  const valid=Number.isSafeInteger(total)&&total>0&&(usage?.totalTokens===undefined||usage.totalTokens===total)
  return {status:signal.aborted?'timeout':finish==='stop'&&!conflict&&builds.size<=1?'ok':'error',source,
    ...(trial.environment?{observedBuild:!conflict&&builds.size===1?[...builds][0]:null}:{}),
    inputTokens:valid?total-usage.outputTokens:null,outputTokens:valid?usage.outputTokens:null,
    instructionTokens:observed.guidance?null:0}
}

module.exports={
  name:'blindspot-pilot',inject:['commands','systemPrompt','agents','sessions','appExit','llm'],
  async apply(ctx){
    try{
      const runner=await import(pathToFileURL(process.env.BLINDSPOT_RUNNER).href)
      await runner.run(process.env.BLINDSPOT_BATCH,process.env.BLINDSPOT_MODE,
        (slot,cwd,trial)=>observe(ctx,slot,cwd,trial),(slot,obs,trial)=>request(ctx,slot,obs,trial))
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
