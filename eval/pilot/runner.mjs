import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,existsSync,readdirSync} from 'node:fs'
import {resolve,join,relative,isAbsolute,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {forBatch,plan,rules,language} from './plan.mjs'
import {fingerprint} from '../plan.mjs'
import {writeExclusive} from '../../src/journal-store.mjs'
import {render} from '../../src/render.mjs'

const write=(path,data)=>writeExclusive(path,JSON.stringify(data,null,2)+'\n')
export const read=path=>JSON.parse(readFileSync(path,'utf8'))

function validateBudget(budget){
  for(const k of ['calls','maxMicros','perCallMicros'])assert(Number.isSafeInteger(budget[k])&&budget[k]>=0)
  assert(budget.calls<=plan.length&&(!budget.calls||budget.perCallMicros>0),'A positive per-call reserve is required')
}

export function prepare(dir,budget,options){
  const trial=forBatch(options)
  const root=fileURLToPath(new URL('../../',import.meta.url))
  const rel=relative(root,resolve(dir))
  assert(isAbsolute(rel)||rel.startsWith('..'+sep),'Use a new directory outside the repository')
  validateBudget(budget)
  mkdirSync(dir)
  for(const folder of ['work','observations','attempts','submissions'])mkdirSync(join(dir,folder))
  for(const slot of plan){
    const cwd=join(dir,'work',slot.id)
    mkdirSync(cwd)
    writeFileSync(join(cwd,'prompt.txt'),slot.prompt)
    if(slot.arm==='B')writeFileSync(join(cwd,'AGENTS.md'),slot.guidance)
  }
  write(join(dir,'manifest.json'),{...trial,budget})
  return fingerprint(JSON.stringify({dir:resolve(dir),...trial,budget}))
}
export function batch(dir){
  const {budget,...frozen}=read(join(dir,'manifest.json'))
  const trial=forBatch(frozen.environment)
  assert.deepEqual(frozen,trial,'Batch manifest differs from this pilot')
  validateBudget(budget)
  return {budget,trial}
}
export const verify=dir=>batch(dir).budget
export function identify(text){
  if(text==='')return []
  const lines=text.trimEnd().split('\n').slice(2)
  const found=lines.map(line=>rules.find(r=>render([r],language).split('\n')[2]===line))
  assert(found.length&&found.every(Boolean)&&new Set(found).size===found.length&&render(found,language)===text)
  return found.map(r=>r.id)
}
export async function run(dir,mode,observe,request){
  assert(['observe','live'].includes(mode))
  const {budget,trial}=batch(dir)
  const live=mode==='live'
  if(live){
    assert.notEqual(trial.environment?.provider,'commandcode','Command Code is observation only')
    assert.equal(process.env.BLINDSPOT_BUDGET,fingerprint(JSON.stringify({dir:resolve(dir),...trial,budget})))
    assert(budget.calls>0&&budget.perCallMicros>0)
    const sessions=new Set()
    for(const p of plan){
      const r=read(join(dir,'observations',p.id+'.json'))
      assert.deepEqual(r.environment,trial.environment)
      assert(r.model===trial.settings.model&&r.dsh===trial.settings.dsh)
      assert(r.session&&!sessions.has(r.session)&&r.promptHash===p.promptHash&&r.observedHash===p.guidanceHash,
        'Run a complete matching offline observation before live calls')
      sessions.add(r.session)
    }
  }
  for(const slot of plan){
    const file=slot.id+'.json',attempt=join(dir,'attempts',file)
    const output=join(dir,live?'submissions':'observations',file)
    if(existsSync(output)||live&&existsSync(attempt))continue
    const count=readdirSync(join(dir,'attempts')).length
    if(live&&(count>=budget.calls||(count+1)*budget.perCallMicros>budget.maxMicros))break
    const cwd=join(dir,'work',slot.id)
    assert.deepEqual(readdirSync(cwd).sort(),slot.arm==='B'?['AGENTS.md','prompt.txt']:['prompt.txt'])
    assert.equal(fingerprint(readFileSync(join(cwd,'prompt.txt'),'utf8')),slot.promptHash)
    if(slot.arm==='B')assert.equal(fingerprint(readFileSync(join(cwd,'AGENTS.md'),'utf8')),slot.guidanceHash)
    const obs=await observe(slot,cwd,trial)
    const row={environment:trial.environment,session:obs.session,model:trial.settings.model,dsh:trial.settings.dsh,
      promptHash:slot.promptHash,ids:identify(obs.guidance),observedHash:fingerprint(obs.guidance)}
    if(!live){write(output,row);continue}
    assert.equal(row.observedHash,slot.guidanceHash)
    const reserved=readdirSync(join(dir,'attempts')).length
    if(reserved>=budget.calls||(reserved+1)*budget.perCallMicros>budget.maxMicros)break
    write(attempt,row)
    const start=performance.now()
    const result=await request(slot,obs,trial)
    write(output,{...result,...row,seconds:(performance.now()-start)/1000})
    if(result.status!=='ok')throw Error('Stopped after unsuccessful call '+slot.id)
  }
}
