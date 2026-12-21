// Time verification of already-hashed snapshots, excluding disk and DSH tool execution.
import {createHash} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createSession,verificationPlan,corrected,original} from '../src/verify.mjs'

const scope={id:'benchmark'}
const full=verificationPlan(scope),cached=verificationPlan(scope)
function snapshot(source){
  return [createHash('sha256').update(source).digest('hex'),source]
}
const samples=[corrected,corrected+'\n',corrected+' ',corrected+'  '].map(snapshot)
const mixed=[...samples,...[original,original+'\n','unsupported',corrected+' // unknown'].map(snapshot)]
let mismatches=0,falsePasses=0,reused=0
for(let i=0;i<4096;i++){
  const [hash,source]=mixed[i%mixed.length]
  const reference=full.inspect(hash,source).result
  const {result,method}=cached.inspect(hash,source)
  if(method==='reused')reused++
  if(result.outcome==='passed'&&reference.outcome!=='passed')falsePasses++
  if(JSON.stringify(result)!==JSON.stringify(reference))mismatches++
  if(result.outcome==='passed')cached.accept(hash,result)
}
assert.equal(mismatches,0)
assert(reused>0)
const baseline=[],incremental=[]
function measure(plan,values){
  for(let i=0;i<256;i++){
    const [hash,source]=samples[i%4]
    const start=performance.now()
    const actual=plan.inspect(hash,source)
    const elapsed=(performance.now()-start)*1000
    assert.equal(actual.result.outcome,'passed')
    if(values)values.push(elapsed)
  }
}
for(let i=0;i<120;i++){
  const a=i>=20?baseline:null,b=i>=20?incremental:null
  if(i%2){measure(full,a);measure(cached,b)}
  else{measure(cached,b);measure(full,a)}
}
const p95=list=>list.sort((a,b)=>a-b)[Math.ceil(list.length*.95)-1]
const fullUs=p95(baseline),reuseUs=p95(incremental)
console.log({node:process.version,comparisons:4096,reused,mismatches,falsePasses,
  samplesPerArm:baseline.length,fullUs,reuseUs,p95ReductionPercent:100*(1-reuseUs/fullUs)})

// Include both disk snapshots and result accounting. Exclude the host's own write latency.
const root=mkdtempSync(join(tmpdir(),'blindspot-bench-'))
try{
  const file=join(root,'label.js')
  const scope={root,file,id:'local-bench'}
  const all=createSession(scope,'verify'),reuse=createSession(scope,'verify')
  all.setReuse(false)
  const result={isError:false,value:{path:file}}
  const times=[[],[]]
  writeFileSync(file,corrected)
  let index=0
  for(let block=0;block<24;block++){
    for(const arm of block%2?[0,1]:[1,0]){
      const session=arm?reuse:all
      for(let i=0;i<64;i++){
        const content=samples[++index%4][1]
        const exec={name:'write',token:Symbol(),arguments:{content,file_path:file}}
        const start=performance.now()
        session.begin(exec)
        const before=performance.now()-start
        writeFileSync(file,content)
        const end=performance.now()
        session.end(exec,result)
        const elapsed=(before+performance.now()-end)*1000
        const row=session.records.at(-1)
        assert.equal(row.status,'passed')
        assert.equal(row.attribution,'clean')
        if(block>=4)times[arm].push(elapsed)
      }
    }
  }
  const [fullSessionUs,reuseSessionUs]=times.map(p95)
  console.log({samplesPerArm:times[0].length,fullSessionUs,reuseSessionUs,
    p95ReductionPercent:100*(1-reuseSessionUs/fullSessionUs)})
}finally{rmSync(root,{recursive:true,force:true})}
