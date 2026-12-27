// Mounted only in the isolated test profile, never in the distributed plugin.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {mode,version,current,target}=require('./trial.json')
const {setTimeout:wait} = require('node:timers/promises')

module.exports = {
  name:'blindspot-probe', inject:['commands','systemPrompt','agents','sessions','appExit','pluginPackages','tools'],
  async apply(ctx) {
    const output=path.join(process.env.DSH_HOME,'probe-result.txt')
    const selection={provider:target.provider,model:target.model}
    async function create() {
      for (let n=0; n<100; n++) {
        try {
          const handle=await ctx.agents.create({
            sessionId:'probe-'+crypto.randomUUID(),meta:{cwd:process.env.DSH_HOME},
            agentOptions:selection
          })
          return handle.agent
        } catch (error) {
          if (!error.message.includes('no agent factory registered')) throw error
          await wait(100)
        }
      }
      throw Error('Agent startup timed out')
    }
    try {
      if(current&&process.env.BLINDSPOT_REMOVED!=='1'){
        const parent=require('node:url').pathToFileURL(__filename).href
        const meta=await ctx.pluginPackages.metaOf('dsh-blindspot',parent)
        assert(!meta?.error,meta?.error)
        const icon=fs.readFileSync(require.resolve('dsh-blindspot/icon'))
        assert.equal(meta.icon,'data:image/svg+xml;base64,'+icon.toString('base64'))
        for(const lang of ['en','ko','zh-Hans','hi','es','fr']){
          const expected=require('dsh-blindspot/locale/'+lang+'.json').meta
          assert.equal(meta.title[lang.toLowerCase()],'Blindspot')
          assert.equal(meta.description[lang.toLowerCase()],expected.description)
        }
      }
      const a=await create(), b=await create()
      assert.notEqual(a.session.id,b.session.id)
      const run=async input=>{
        const {result}=await ctx.commands.execute(a,'/blindspot '+input,[],new AbortController().signal)
        assert.equal(result.kind,'success')
        return result.text
      }
      const enable=async(agent,mode='verify',suffix='')=>{
        const command=async input=>(await ctx.commands.execute(agent,'/blindspot '+input,[],new AbortController().signal)).result
        const challenge=await command('on '+mode+suffix)
        const token=challenge.text.match(/approve [0-9a-f]{8}/)?.[0]
        assert(token,challenge.text)
        const result=await command(token)
        assert.equal(result.kind,'success')
        return result.text
      }
      const assemble=async(agent,modelSelection=selection)=>{
        const result=await ctx.systemPrompt.assemble({agent,session:agent.session,scope:agent,modelSelection})
        return result.sections.filter(x=>x.name==='dsh-blindspot').map(x=>x.text)
      }
      if(process.env.BLINDSPOT_REMOVED==='1'){
        assert(!ctx.commands.find(a,'blindspot'))
        assert.deepEqual(await assemble(a),[])
      } else {
        const initial=await run('status')
        assert.match(initial,/OFF/)
        if(current){
          for(const old of ['on','exclude text','include text','reset']){
            const response=await ctx.commands.execute(a,'/blindspot '+old,[],new AbortController().signal)
            assert.equal(response.result.kind,'error')
          }
          assert.match(await run('status'),/OFF/)
        }
        assert(initial.includes('v'+version) && initial.includes(target.build))
        for(const [tag,title] of Object.entries({en:'Implementation checks',es:'Comprobaciones',fr:'Points à vérifier',hi:'कार्यान्वयन की जाँच','zh-Hans':'实现时要检查的事项',ko:'구현 시 확인할 사항'})){
          assert((await run('lang '+tag)).endsWith(tag))
          assert((await run('preview SQLite에 두 테이블을 함께 저장해')).includes('## '+title))
        }
        assert.match(await run('preview 검색 결과를 강조하지 마'),/0 자 · 0 B.*\n제외 · text \[negated\]/)
        assert.match(await run('preview 검색 결과에서 일치하는 문자열을 강조해'),/접미사/)
        assert.match(await enable(a),/ON/)
        if(current){
          assert.equal(JSON.parse(await run('results')).reuse,'on')
          assert.equal(JSON.parse(await run('results')).parallel,1)
          assert.match(await run('cost start'),/cost start/)
          a.ctx.emit('agent/inbox/claimed',{agent:a,turn:1,message:{source:{kind:'user'},content:[{type:'text',text:'Test cost tracking'}]}})
          const meter=JSON.parse(await run('cost'))
          assert.equal(meter.active.policy,'fixed')
          assert.equal(meter.active.claims,1)
          assert.equal(meter.comparison.baseline,'fixed')
          assert.equal(meter.comparison.pairs,0)
          assert.equal(meter.comparison.unit,'tokens-per-verified-success')
          assert.deepEqual(JSON.parse(await run('results')).comparison,meter.comparison)
          const noUsage=JSON.parse(await run('cost finish'))
          assert.equal(noUsage.valid,false)
          assert.equal(noUsage.tokens,null)
          // Exercise the installed session/event bridge with synthetic usage in the isolated profile.
          await run('cost fixed')
          a.ctx.emit('agent/inbox/claimed',{agent:a,turn:2,message:{source:{kind:'user'},content:[{type:'text',text:'Check usage bridge'}]}})
          a.session.append('turn/start',{turn:2})
          a.session.append('step/start',{turn:2,step:1})
          a.session.append('assistant/attempt',{turn:2,step:1,stream:[
            {type:'chunk',time:Date.now(),chunk:{type:'usage',usage:{inputTokens:20,outputTokens:10}}}
          ]})
          a.session.append('step/end',{turn:2,step:1})
          a.session.append('turn/end',{turn:2,reason:{kind:'completed'}})
          const measured=JSON.parse(await run('cost finish'))
          assert.equal(measured.tokens,30)
          assert.equal(measured.followUpRequests,0)
          if(current){
            assert.equal(measured.environment.provider,target.provider)
            assert.equal(measured.environment.model,target.model)
            assert.equal(measured.environment.build,null)
            assert.equal(measured.valid,false)
          }
          assert.equal(measured.success,false)
          assert.match(await run('parallel 2'),/parallel 2/)
          assert.match(await run('parallel 1'),/parallel 1/)
          assert.match(await run('reuse off'),/reuse off/)
          assert.match(await run('reuse on'),/reuse on/)
        }
        const task='SQLite에 두 테이블을 함께 저장해'
        const preview=await run('preview '+task)
        const claim=agent=>agent.ctx.emit('agent/inbox/claimed',{
          agent,turn:1,message:{source:{kind:'user'},content:[{type:'text',text:task}]}
        })
        claim(a)
        claim(b)
        const sections=await assemble(a)
        assert.equal(sections.length,1)
        assert.match(sections[0],/트랜잭션/)
        assert(preview.includes('atomic') && preview.endsWith(sections[0]))
        const mixed='DB의 두 테이블 조회. 워커 재할당 후 이전 시도 결과 확인'
        const diagnostic=await run('preview '+mixed)
        assert.match(diagnostic,/제외 · atomic.*쓰기/)
        assert.match(diagnostic,/stale/)
        assert.deepEqual(await assemble(a),sections)
        assert.match(await run('preview 폴더 스캔 후 삭제하지 마'),/선택된 규칙 없음.*\n제외 · missing/)
        assert.match((await ctx.commands.execute(b,'/blindspot status',[],new AbortController().signal)).result.text,/AUTO/)
        assert((await assemble(b))[0].trim())
        assert.deepEqual(await assemble(b,{provider:'custom',model:'example'}),await assemble(b))
        await ctx.commands.execute(b,'/blindspot off',[],new AbortController().signal)
        claim(b)
        assert.deepEqual(await assemble(b),[''])
        if(mode==='instructions'||mode==='combined'){
          const signal=new AbortController().signal
          const messages=[{id:'probe',source:{kind:'user'},content:[{type:'text',text:task}]}]
          const decision=await a.dispatch.waterfall('agent/pre-step',
            {messages,step:1,turn:1,signal,modelSelection:selection},
            async()=>({kind:'enter',messages}))
          const instructions=decision.messages.filter(m=>m.source.kind==='agent-instructions')
          assert.equal(JSON.stringify(instructions.map(m=>m.content)).split('harbor-copper-672').length-1,1)
          const assembled=await ctx.systemPrompt.assemble({agent:a,session:a.session,scope:a,modelSelection:selection})
          const blind=assembled.sections.filter(s=>s.name==='dsh-blindspot')
          const korean=assembled.sections.filter(s=>s.name==='natural-korean:style')
          assert.equal(blind.length,1)
          assert.equal(blind[0].text,sections[0])
          assert.equal(korean.length,mode==='combined'?1:0)
          if(korean.length){
            assert(korean[0].text.trim())
            assert(korean[0].order<blind[0].order)
          }
        }
        if(current){
          assert.match(await run('status'),/비용/)
          await run('hint exclude atomic')
          assert.match(await run('preview '+task),/atomic \[session\]/)
          claim(a)
          assert.deepEqual(await assemble(a),[''])
          await run('hint include atomic')
          claim(a)
          assert.deepEqual(await assemble(a),sections)
          await run('hint exclude atomic')
          await run('hint reset')
          assert.equal(await run('preview '+task),preview)
        }
        await run('off')
        assert.deepEqual(await assemble(a),[''])
        await enable(a)
        claim(a)
        assert.deepEqual(await assemble(a,{...selection,model:'other'}),[''])
        if(mode==='restart'){
          const resumed=await create()
          const journal=async input=>(await ctx.commands.execute(resumed,'/blindspot '+input,[],new AbortController().signal)).result
          assert.equal((await journal('journal list')).kind,'error')
          await enable(resumed,'repair',' label.js --journal')
          const entries=JSON.parse((await journal('journal list')).text)
          assert.equal(entries.length,1)
          assert.equal(entries[0].kind,'patch')
          const row=JSON.parse((await journal('journal resume '+entries[0].id)).text)
          assert.equal(row.status,'proposed')
          assert.match((await journal('patch')).text,/@@/)
          assert.deepEqual(JSON.parse((await journal('guard')).text).blocked,[])
          fs.writeFileSync(path.join(process.env.DSH_HOME,'label.js'),"export function truncateLabel(value, limit) { return [...value].slice(0, limit).join(''); }")
          const audited=JSON.parse((await journal('journal resume '+entries[0].id)).text)
          assert.equal(audited.recovery.guard.state,'passed')
          assert.equal(audited.recovery.guard.transform,'text/array-slice@1')
          await journal('journal resolve '+entries[0].id)
          assert.deepEqual(JSON.parse((await journal('journal list')).text),[])
        }
        if(mode==='install'){
          const review=await create()
          review.ctx.emit('agent/inbox/claimed',{agent:review,turn:1,message:{
            source:{kind:'user'},content:[{type:'text',text:'Truncate a Unicode filename'}]}})
          assert.match((await assemble(review))[0],/Intl\.Segmenter/)
          review.ctx.emit('session/event',review.session,{type:'assistant/message',seq:1,data:{
            turn:1,step:1,message:{id:crypto.randomUUID(),role:'assistant',source:selection,
              content:[{type:'text',text:'~~~js\nconst split = new Intl.Segmenter()\n~~~'}]}
          }})
          const connection=ctx.get('connection')
          if(connection){
            const handler=connection.createSharedFetchHandler('/api')
            const query=async sessionId=>{
              const method='blindspot/diagnostics'
              const request=new Request('http://localhost/api/'+method,{method:'POST',
                headers:{'content-type':'application/json'},
                body:JSON.stringify({type:'client-request',method,rpcId:crypto.randomUUID(),payload:{args:{sessionId}}})})
              const res=await handler.fetch(request,connection.browserPeer)
              assert.equal(res.status,200)
              return (await res.json()).result.value.report
            }
            assert.equal((await query(review.session.id)).state,'missing-fallback')
            const alias=await create()
            alias.ctx.emit('agent/inbox/claimed',{agent:alias,turn:1,message:{
              source:{kind:'user'},content:[{type:'text',text:'Truncate a Unicode filename'}]}})
            alias.ctx.emit('session/event',alias.session,{type:'assistant/message',seq:1,data:{
              turn:1,step:1,message:{id:crypto.randomUUID(),role:'assistant',source:selection,
                content:[{type:'text',text:'~~~js\nconst C=Intl.Segmenter;\nnew C()\n~~~'}]}
            }})
            const evidence=await query(alias.session.id)
            assert.equal(evidence.state,'missing-fallback')
            assert.deepEqual(evidence.details.map(d=>[d.line,d.column]),[[2,1]])
            assert.equal(await query((await create()).session.id),null)
          }
          fs.writeFileSync(path.join(process.env.DSH_HOME,'panel.txt'),connection?'passed':'no-connection')
          const diagnostics=await ctx.commands.execute(review,'/blindspot results',[],new AbortController().signal)
          assert.equal(JSON.parse(diagnostics.result.text).polyfill,'missing-fallback')
          assert.deepEqual(JSON.parse(diagnostics.result.text).polyfillReport,{
            state:'missing-fallback',inputs:1,omitted:0,
            details:[{source:'reply',input:1,block:1,line:1,column:15,reason:'unguarded'}]
          })
          const mixedReview=await create()
          mixedReview.ctx.emit('agent/inbox/claimed',{agent:mixedReview,turn:2,message:{
            source:{kind:'user'},content:[{type:'text',text:'Scan and delete files. Update two tables in SQLite. Truncate a Unicode filename.'}]}})
          const mixedHints=(await assemble(mixedReview))[0]
          assert.equal(mixedHints.split('\n- ').length-1,2)
          assert(!mixedHints.includes('Intl.Segmenter'))
          mixedReview.ctx.emit('session/event',mixedReview.session,{type:'assistant/message',seq:2,data:{
            turn:2,step:1,message:{id:crypto.randomUUID(),role:'assistant',source:selection,
              content:[{type:'text',text:'new Intl.Segmenter()'}]}
          }})
          const mixedResult=await ctx.commands.execute(mixedReview,'/blindspot results',[],new AbortController().signal)
          assert.equal(JSON.parse(mixedResult.result.text).polyfill,'missing-fallback')
          const check=await create()
          await enable(check,'verify',' trim.js')
          const trim=async input=>(await ctx.commands.execute(check,'/blindspot '+input,[],new AbortController().signal)).result.text
          await trim('lang en')
          check.ctx.emit('agent/inbox/claimed',{agent:check,turn:1,
            message:{source:{kind:'user'},content:[{type:'text',text:'Truncate Unicode string with truncateLabel in trim.js.'}]}})
          const initialText=await assemble(check)
          assert.match(initialText[0],/Test Unicode slicing/)
          assert(initialText[0].includes('Intl.Segmenter'))
          assert.match(initialText[0],/GB9c.*क्ष/u)
          const filename=path.join(process.env.DSH_HOME,'trim.js')
          const content="export function truncateLabel(value, limit) { return [...value].slice(0, limit).join(''); }"
          const applied=await ctx.tools.execute({agent:check,signal:AbortSignal.timeout(10000),calls:[
            {type:'tool-call',name:'write',id:crypto.randomUUID(),arguments:JSON.stringify({file_path:filename,content})}
          ]})
          assert.equal(applied.results[0].result.isError,false)
          assert.deepEqual(await assemble(check),initialText)
          const observed=JSON.parse(await trim('results'))
          assert(observed.trim.eligible>0,JSON.stringify(observed))
          assert.equal(observed.trim.omittedBytes,0)
          await trim('trim on')
          const shortened=await assemble(check)
          assert.match(shortened[0],/unique suffixes/)
          assert(shortened[0].includes('Intl.Segmenter'))
          assert.match(shortened[0],/GB9c.*क्ष/u)
          assert.doesNotMatch(shortened[0],/Test Unicode slicing/)
          assert(JSON.parse(await trim('results')).trim.omittedBytes>0)
          const edited=await ctx.tools.execute({agent:check,signal:AbortSignal.timeout(10000),calls:[
            {type:'tool-call',name:'edit',id:crypto.randomUUID(),arguments:JSON.stringify({
              file_path:filename,old_string:'[...value]',new_string:'new Intl.Segmenter().segment(value)'})}
          ]})
          assert.equal(edited.results[0].result.isError,false,JSON.stringify(edited.results[0].result.error))
          const editedReport=JSON.parse(await trim('results')).polyfillReport
          assert.equal(editedReport.state,'missing-fallback')
          assert.equal(editedReport.details[0].source,'edit')
          fs.appendFileSync(filename,'\n')
          assert.deepEqual(await assemble(check),initialText)
          const server=await create()
          assert.match(await enable(server,'repair',' label.js --journal'),/ON/)
          const source='export function truncateLabel(value, limit) { return value.slice(0, limit); }'
          const file=path.join(process.env.DSH_HOME,'label.js')
          const {results}=await ctx.tools.execute({agent:server,signal:AbortSignal.timeout(10000),calls:[
            {type:'tool-call',name:'write',id:crypto.randomUUID(),arguments:JSON.stringify({file_path:file,content:source})}
          ]})
          assert.equal(results[0].result.isError,false,JSON.stringify(results[0].result.error))
          const report=await ctx.commands.execute(server,'/blindspot results',[],new AbortController().signal)
          assert.equal(JSON.parse(report.result.text).records.at(-1)?.status,'proposed',report.result.text)
          assert.equal(JSON.parse(report.result.text).records.at(-1).attribution,'created')
          const patch=await ctx.commands.execute(server,'/blindspot patch',[],new AbortController().signal)
          assert(patch.result.text.includes('[...value].slice'))
          assert.equal(fs.readFileSync(file,'utf8'),source)
          const dual=await create()
          await enable(dual,'repair',' dual.js --compare')
          const dualPath=path.join(process.env.DSH_HOME,'dual.js')
          const spaced=source.replace('slice(0, limit)','slice(0,         limit)')
          const dualWrite=await ctx.tools.execute({agent:dual,signal:AbortSignal.timeout(10000),calls:[
            {type:'tool-call',name:'write',id:crypto.randomUUID(),arguments:JSON.stringify({file_path:dualPath,content:spaced})}
          ]})
          assert.equal(dualWrite.results[0].result.isError,false)
          const dualRun=async input=>(await ctx.commands.execute(dual,'/blindspot '+input,[],new AbortController().signal)).result.text
          const picked=JSON.parse(await dualRun('results')).records.at(-1)
          assert.equal(picked.attempts,2)
          assert.equal(picked.execution.attempt,1)
          assert.equal(picked.execution.generation,picked.before)
          assert.equal(picked.selection,'minimum')
          assert.equal(picked.transform,'text/array-from@1')
          assert.match(await dualRun('patch'),/Array\.from\(value\)/)
          assert.equal(fs.readFileSync(dualPath,'utf8'),spaced)
          const peers=await Promise.all([create(),create()])
          const commands=async(agent,input)=>(await ctx.commands.execute(agent,'/blindspot '+input,[],new AbortController().signal)).result.text
          await Promise.all(peers.map(async(agent,i)=>{
            await enable(agent,'verify',' peer'+i+'.js')
            await commands(agent,'parallel 2')
          }))
          const attempts=await Promise.all(peers.map(async(agent,i)=>{
            const file_path=path.join(process.env.DSH_HOME,'peer'+i+'.js')
            await ctx.tools.execute({agent,signal:AbortSignal.timeout(10000),calls:[
              {type:'tool-call',name:'write',id:crypto.randomUUID(),arguments:JSON.stringify({file_path,content})}
            ]})
            const row=JSON.parse(await commands(agent,'results')).records.at(-1)
            assert.equal(row.status,'passed',JSON.stringify(row))
            return row.execution
          }))
          assert.notEqual(attempts[0].owner,attempts[1].owner)
          const bundle=await create()
          await enable(bundle,'repair',' --bundle ui.mjs store.mjs state.mjs --compare')
          const group=async input=>(await ctx.commands.execute(bundle,'/blindspot '+input,[],new AbortController().signal)).result.text
          const members=[["ui.mjs","import {save} from './store.mjs';\nimport {apply} from './state.mjs';\nexport function submit(db,state,id,notify){apply(state,id);notify(id);return save(db,id)}\n"],["store.mjs","export function save(db,id){if(db.has(id))return false;db.lock(id);db.receipt(id);return true}\n"],["state.mjs","export function apply(state,id){state.push(id)}\n"]]
          for(const [i,[name,content]] of members.entries()){
            const file_path=path.join(process.env.DSH_HOME,name)
            const written=await ctx.tools.execute({agent:bundle,signal:AbortSignal.timeout(10000),calls:[
              {type:'tool-call',name:'write',id:crypto.randomUUID(),arguments:JSON.stringify({file_path,content})}
            ]})
            assert.equal(written.results[0].result.isError,false)
            const row=JSON.parse(await group('results')).records.at(-1)
            assert.equal(row.reason,i<2?'partial':'verified-bundle',JSON.stringify(row))
            if(i<2)assert.doesNotMatch(await group('patch'),/@@/)
          }
          assert.equal(JSON.parse(await group('results')).persist.outcome,'failed')
          const combinedPatch=await group('patch')
          for(const [name,content] of members){
            assert(combinedPatch.includes('+++ b/'+name))
            assert.equal(fs.readFileSync(path.join(process.env.DSH_HOME,name),'utf8'),content)
          }
          const ko=require('./ko.json'), observations=[]
          for(const project of require('./projects.json')){
            for(const arm of ['off','on']){
              const agent=await create()
              for(const cmd of ['lang ko']){
                const {result}=await ctx.commands.execute(agent,'/blindspot '+cmd,[],new AbortController().signal)
                assert.equal(result.kind,'success')
              }
              if(arm==='on')assert.match(await enable(agent),/ON/)
              else await ctx.commands.execute(agent,'/blindspot off',[],new AbortController().signal)
              agent.ctx.emit('agent/inbox/claimed',{agent,turn:1,
                message:{source:{kind:'user'},content:[{type:'text',text:project.prompt}]}})
              const expected=arm==='off'?'':'## '+ko.title+'\n\n'+project.ids.map(id=>'- '+ko[id+'Text']+'\n').join('')
              const sections=await assemble(agent)
              assert.deepEqual(sections,[expected])
              observations.push({project:project.key,arm,bytes:Buffer.byteLength(sections[0])})
            }
          }
          fs.writeFileSync(path.join(process.env.DSH_HOME,'field.json'),JSON.stringify(observations))
        }
        // Exercise the installed package against unseen sessions, with no LLM request.
        const instructions=fs.readFileSync(path.join(__dirname,'static.md'),'utf8')
          .replaceAll('\r\n','\n').trim().split('\n').slice(2)
        for(const task of require('./tasks.json')){
          const agent=await create()
          await ctx.commands.execute(agent,'/blindspot lang ko',[],new AbortController().signal)
          assert.match(await enable(agent),/ON/)
          agent.ctx.emit('agent/inbox/claimed',{agent,turn:1,
            message:{source:{kind:'user'},content:[{type:'text',text:task.text}]}})
          const index=['missing','atomic','stale'].indexOf(task.rule)
          const expected=task.target?'## 구현 시 확인할 사항\n\n'+instructions[index]+'\n':''
          assert.deepEqual(await assemble(agent),[expected],task.key)
        }
      }
      fs.writeFileSync(output,'PASS')
      ctx.get('appExit')(0)
    } catch(error) {
      fs.writeFileSync(output,String(error.stack).slice(0,600))
      ctx.get('appExit')(1)
    }
  }
}
