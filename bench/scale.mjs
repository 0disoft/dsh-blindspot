import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir,cpus} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {performance} from 'node:perf_hooks'
import cases from './scenarios.json' with {type:'json'}
import examples from '../evidence/rule-cases.json' with {type:'json'}

const base='17cc8ece41a2f4bf0687dc8dd8bbdd584cfb2143'
const root=fileURLToPath(new URL('../',import.meta.url))
const temp=mkdtempSync(join(tmpdir(),'blindspot-bench-'))
const languages=['en','ko','zh-Hans','hi','es','fr']
const samples=[...cases.map(c=>c.task),...Object.values(examples).flatMap(r=>[...r.examples.include,...r.examples.exclude])]
const long=samples.map((_,i)=>Array.from({length:60},(_,n)=>samples[(i+n)%samples.length]).join('. '))
const scenarios=[
  ['short',1,1,samples,1000],['long',1,1,long,150],
  ['rules',20,1,samples,500],['vocabulary',1,4,samples,500]
]

// Both versions compile their own vocabulary on import. A catalog parameter
// alone would only change the rule list, leaving the matcher untouched.
async function load(name,baseline,multiplier){
  const dir=join(temp,name)
  for(const folder of ['src','rules','locale'])mkdirSync(join(dir,folder),{recursive:true})
  const paths=['src/select.mjs','src/render.mjs','src/i18n.mjs','rules/core.json',
    ...languages.map(l=>'locale/'+l+'.json')]
  let catalog
  for(const path of paths){
    let data=baseline?execFileSync('git',['show',base+':'+path],{cwd:root,encoding:'utf8'}):readFileSync(join(root,path),'utf8')
    if(path==='rules/core.json'){
      catalog=JSON.parse(data)
      for(const [k,terms] of Object.entries(catalog.signals)){
        const extra=Array.from({length:terms.length*(multiplier-1)},(_,i)=>'benchmarkterm'+k+i)
        terms.push(...extra)
      }
      data=JSON.stringify(catalog)
    }
    writeFileSync(join(dir,path),data)
  }
  const {planTask,detectSignals}=await import(pathToFileURL(join(dir,'src/select.mjs')))
  const {render}=await import(pathToFileURL(join(dir,'src/render.mjs')))
  return {catalog,planTask,detectSignals,render}
}

function taskFor(engine,multiplier){
  const {catalog,planTask,render}=engine
  const rules=Array.from({length:multiplier},(_,i)=>catalog.rules.map(r=>
    i?{...r,id:r.id+'-'+i,priority:r.priority+100*i}:r)).flat()
  const scaled={...catalog,rules}
  return (text,lang)=>{
    const {selected,excluded}=planTask(text,scaled,lang)
    return [selected.map(r=>r.id),excluded,render(selected,lang)]
  }
}
function measure(run,inputs,n){
  const times=[]
  for(let i=0;i<100+n;i++){
    const input=inputs[i%inputs.length],lang=languages[i%languages.length]
    const start=performance.now()
    run(input,lang)
    if(i>=100)times.push(performance.now()-start)
  }
  return +times.sort((a,b)=>a-b)[Math.ceil(n*.95)-1].toFixed(6)
}
const median=a=>[...a].sort((x,y)=>x-y)[2]
try{
  const results={}
  for(const scale of [1,4]){
    const engines=await Promise.all([true,false].map(old=>load(scale+'-'+old,old,scale)))
    const [before,after]=engines
    for(const term of Object.values(before.catalog.signals).flat()){
      for(const text of [term,'x'+term+'x',term+'소',term.toUpperCase()])
        assert.deepEqual(after.detectSignals(text),before.detectSignals(text),text)
    }
    for(const [name,count,vocab,inputs,n] of scenarios){
      if(vocab!==scale)continue
      const [a,b]=engines.map(e=>taskFor(e,count))
      for(const [i,s] of inputs.entries()){
        const lang=languages[i%languages.length]
        assert.deepEqual(b(s,lang),a(s,lang),name+' '+i)
      }
      for(const c of cases)assert.deepEqual(b(c.task,'ko')[0],c.expected)
      const old=[],current=[]
      for(let i=0;i<5;i++){
        if(i%2===0)old.push(measure(a,inputs,n))
        current.push(measure(b,inputs,n))
        if(i%2===1)old.push(measure(a,inputs,n))
      }
      results[name]={ruleMultiplier:count,vocabularyMultiplier:vocab,inputs:inputs.length,samples:n,
        old,current,beforeMs:median(old),afterMs:median(current),
        gainPct:+((1-median(current)/median(old))*100).toFixed(2)}
    }
  }
  const accepted=results.long.afterMs<=results.long.beforeMs*.85&&results.short.afterMs<=results.short.beforeMs*1.05
  console.log(JSON.stringify({base,node:process.version,cpu:cpus()[0].model,warmup:100,results,accepted},null,2))
}finally{rmSync(temp,{recursive:true,force:true})}
