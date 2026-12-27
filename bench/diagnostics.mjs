import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {cpus,tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import release from '../rules/manifest.json' with {type:'json'}

const digest=s=>createHash('sha256').update(s).digest('hex')
const archive=resolve(process.argv[2]??'dist/dsh-blindspot-'+release.rollback+'.tgz')
const dir=mkdtempSync(join(tmpdir(),'blindspot-perf-'))
const task='Truncate a Unicode filename with truncateLabel. Scan and delete files.'
const code='new Intl.Segmenter()'
const large='// '+'x'.repeat(64000)+'\n'+code
const blocks=('~~~js\nif(Intl.Segmenter) '+code+'\n~~~\n').repeat(48)+'~~~js\n'+code+'\n~~~'
const aliases=Array.from({length:128},(_,i)=>'const C'+i+'=Intl.Segmenter; new C'+i+'()').join(';\n')
const variants=[code,'if(Intl.Segmenter) '+code]
const hashes=variants.map(digest)
const file=join(dir,'sample.js')
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)]

async function engine(root,version){
  const load=name=>import(pathToFileURL(join(root,'src',name+'.mjs')))
  assert.equal(JSON.parse(readFileSync(join(root,'package.json'))).version,version)
  const {planRequest}=await load('select')
  const {checkReply,emptyReport}=await load('polyfill')
  const {createHints}=await load('hints')
  const {createReviews}=await load('reviews')
  const scope={root:dir,file,id:'sample',name:'sample.js'}
  const agent={session:{}},approved={scope,reuse:'on'}
  const reviews=createReviews(()=>'model',()=>true,()=>{},()=>approved,()=>true,()=>true)
  reviews.start(agent,1,[{id:'text'}])
  const sessions=Array.from({length:8},(_,i)=>{
    const hints=createHints()
    hints.start(planRequest(task,undefined,'en').selected,task)
    return ()=>hints.assemble({},['ko','en','fr','es','hi','zh-Hans'][i%6])
  })
  function inspect(text){
    const report=emptyReport()
    checkReply([{type:'text',text}],report)
    return report
  }
  return {
    selection:()=>planRequest(task,undefined,'en').selected.map(r=>r.id),
    large:()=>inspect(large),blocks:()=>inspect(blocks),aliases:()=>inspect(aliases),
    sessions:()=>sessions.map(assemble=>assemble()),
    repeated:i=>{
      const exec={agent,token:{},name:'write',arguments:{file_path:file,content:variants[i]}}
      reviews.begin(exec)
      reviews.end(exec,{isError:false,value:{path:file}},approved,
        {execution:{},verification:{},before:hashes[1-i],after:hashes[i]})
      return reviews.results?reviews.results(agent).report:reviews.result(agent)
    }
  }
}
function measure(name,fn,n){
  global.gc()
  const start=process.memoryUsage().heapUsed
  let peak=start,hits=0
  const times=[],outputs=[]
  for(let i=0;i<n;i++){
    if(name==='repeated')writeFileSync(file,variants[i%2])
    const begin=performance.now()
    const value=fn(i%2)
    times.push(performance.now()-begin)
    if(i<2)outputs.push(value)
    if(value.method==='reused')hits++
    if(i%8===0)peak=Math.max(peak,process.memoryUsage().heapUsed)
  }
  times.sort((a,b)=>a-b)
  return {outputs,p95:times[Math.ceil(n*.95)-1],heap:peak-start,hitRate:name==='repeated'?hits/n:null}
}
function compareOutputs(name,before,after){
  if(name!=='aliases')return assert.deepEqual(before,after)
  if(before[0].state==='missing-fallback'){
    assert.deepEqual(before,after)
    return
  }
  for(const [reports,state,reason] of [[before,'unverified','indirect'],[after,'missing-fallback','unguarded']]){
    assert.equal(reports.length,2)
    for(const r of reports){
      assert.equal(r.state,state)
      assert.equal(r.details.length,32)
      assert.equal(r.omitted,96)
      for(const [i,d] of r.details.entries()){
        assert.equal(d.reason,reason)
        assert.equal(d.line,i+1)
        assert.equal(d.column,aliases.split('\n')[i].indexOf(reason==='unguarded'?'new ':'Intl.')+1)
      }
    }
  }
}

try{
  execFileSync('tar',['-xf',archive,'-C',dir])
  const engines=await Promise.all([engine(join(dir,'package'),release.rollback),engine(resolve('.'),release.plugin)])
  const results={}
  for(const name of Object.keys(engines[0])){
    const rounds=[[],[]],samples=name==='repeated'?200:500
    const short=name==='selection'||name==='sessions'
    const n=short?10000:samples
    const warm=engines.map(e=>measure(name,e[name],100).outputs)
    compareOutputs(name,warm[0],warm[1])
    if(name==='blocks'||name==='large')assert.equal(warm[0][0].state,'missing-fallback')
    if(name==='repeated')assert.deepEqual(warm[0].map(r=>r.state),['missing-fallback','unverified'])
    for(let i=0;i<7;i++){
      {
        // Pair each input, alternating first reader to balance CPU and filesystem drift.
        const times=[[],[]]
        for(let j=0;j<n;j++){
          if(name==='repeated')writeFileSync(file,variants[j%2])
          const first=(j+i)%2
          for(const k of [first,1-first]){
            const start=performance.now()
            engines[k][name](j%2)
            times[k].push(performance.now()-start)
          }
        }
        for(const k of [i%2,1-i%2]){
          const memory=measure(name,engines[k][name],samples)
          rounds[k].push({...memory,p95:times[k].sort((a,b)=>a-b)[Math.ceil(n*.95)-1]})
        }
      }
      compareOutputs(name,rounds[0][i].outputs,rounds[1][i].outputs)
    }
    const [before,after]=rounds.map(rows=>({p95ms:median(rows.map(r=>r.p95)),
      sampledHeapBytes:median(rows.map(r=>r.heap)),hitRate:rows[0].hitRate,rounds:rows.map(r=>r.p95)}))
    const change=after.p95ms/before.p95ms-1
    results[name]={before,after,samples:n,heapSamples:samples,change,accepted:change<=.10}
  }
  console.log(JSON.stringify({before:release.rollback,after:release.plugin,baselineHash:digest(readFileSync(archive)),
    inputs:digest(JSON.stringify([task,large,blocks,aliases,variants])),node:process.version,cpu:cpus()[0].model,
    results,accepted:Object.values(results).every(r=>r.accepted)},null,2))
}finally{rmSync(dir,{recursive:true,force:true})}
