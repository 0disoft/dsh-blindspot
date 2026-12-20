import {performance} from 'node:perf_hooks'
import {cpus} from 'node:os'
import core from '../rules/core.json' with {type:'json'}
import cases from './scenarios.json' with {type:'json'}
import * as selector from '../src/select.mjs'
import {render} from '../src/render.mjs'

const pick=(text,catalog)=>selector.planTask
  ? selector.planTask(text,catalog).selected
  : selector.selectRules(selector.detectSignals(text),catalog)

function score(){
  const errors=[]
  let extras=0,missed=0
  for(const [i,{task,expected}] of cases.entries()){
    const actual=pick(task,core).map(r=>r.id)
    extras+=actual.filter(x=>!expected.includes(x)).length
    missed+=expected.filter(x=>!actual.includes(x)).length
    if(actual.join()!==expected.join()) errors.push(i+1)
  }
  return {cases:cases.length,exact:cases.length-errors.length,extras,missed,errors}
}

function measure(size) {
  // Synthetic scale test: grow the candidates, not the keyword vocabulary.
  const catalog={...core,rules:Array.from({length:size},(_,i)=>{
    const rule=core.rules[i%core.rules.length]
    return {...rule,id:rule.id+'-'+i,priority:size-i}
  })}
  const timings=[]
  let maxBytes=0,maxChars=0,maxRules=0
  for(let i=0;i<3300;i++){
    const task=cases[i%cases.length].task
    const start=performance.now()
    const chosen=pick(task,catalog)
    const text=render(chosen)
    const ms=performance.now()-start
    if(i>=300) timings.push(ms)
    maxBytes=Math.max(maxBytes,Buffer.byteLength(text))
    maxChars=Math.max(maxChars,[...text].length)
    maxRules=Math.max(maxRules,chosen.length)
  }
  timings.sort((a,b)=>a-b)
  const pct=p=>Number(timings[Math.ceil(timings.length*p)-1].toFixed(4))
  return {size,p50ms:pct(.5),p95ms:pct(.95),maxRules,maxChars,maxBytes}
}
const rules=selector.orderedRules()
const lengths=rules.flatMap((a,i)=>rules.slice(i+1).map(b=>{
  const text=render([a,b])
  return {ids:[a.id,b.id],chars:[...text].length,bytes:Buffer.byteLength(text)}
}))
console.log(JSON.stringify({node:process.version,cpu:cpus()[0].model,score:score(),
  warmup:300,samples:3000,latency:[10,100,1000].map(measure),lengths,measuredTokens:null},null,2))
