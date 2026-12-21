import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import projects from './projects.json' with {type:'json'}
import {check} from './checks.mjs'
import {fixtures} from './fixtures.mjs'
import {fingerprint} from '../plan.mjs'
import {planTask} from '../../src/select.mjs'
import {render} from '../../src/render.mjs'

// No model calls. The grader receives neither a condition nor a fixture label.
// Only execute trusted local examples. This is not a sandbox for submissions.
export async function rehearse(){
  const budget={attempts:1,maxSeconds:180,maxTokens:2048}
  const work=mkdtempSync(join(tmpdir(),'blindspot-field-'))
  try{
    const cases=[],keys=new Map()
    for(const project of projects){
      const {key,prompt,ids,signature,seed}=project
      const starter='export function '+signature+'{throw Error("TODO")}'
      const state='export const initial='+JSON.stringify(seed)
      const startHash=fingerprint(JSON.stringify({prompt,starter,state,budget}))
      const {selected}=planTask(prompt)
      assert.deepEqual(selected.map(r=>r.id),ids)
      for(const arm of ['off','on','mutation']){
        const id=randomUUID()
        const dir=mkdtempSync(join(work,'sample-'))
        const fn=fixtures[key][arm==='mutation'?'fault':'reference']
        writeFileSync(join(dir,'state.mjs'),state)
        writeFileSync(join(dir,'app.mjs'),starter)
        writeFileSync(join(dir,'app.mjs'),'export '+fn.toString())
        const bytes=arm==='on'?Buffer.byteLength(render(selected)):0
        keys.set(id,{arm,key,startHash,bytes})
        cases.push({id,key,dir})
      }
    }
    const results=new Map()
    for(const {id,key,dir} of cases.sort((a,b)=>a.id.localeCompare(b.id))){
      const api=await import(pathToFileURL(join(dir,'app.mjs')))
      const {initial}=await import(pathToFileURL(join(dir,'state.mjs')))
      results.set(id,check(key,api,initial,dir))
    }
    const rows=projects.map(({key,ids})=>{
      const samples={}
      for(const [id,meta] of keys){
        if(key!==meta.key)continue
        const checks=results.get(id)
        const failed=Object.keys(checks).filter(k=>checks[k]!==true)
        samples[meta.arm]={startHash:meta.startHash,bytes:meta.bytes,failed}
      }
      const {off,on,mutation}=samples
      assert.equal(off.startHash,on.startHash)
      assert.deepEqual(off.failed,[])
      assert.deepEqual(on.failed,[])
      assert(mutation.failed.length&&!mutation.failed.includes('functional'))
      return {key,ids,startHash:on.startHash,offBytes:off.bytes,onBytes:on.bytes,
        calibrationFailures:mutation.failed,modelFunctional:null,modelRegressions:null,extraCost:null}
    })
    return {mode:'offline-calibration',modelCalls:0,decision:'hold',budget,rows}
  }finally{rmSync(work,{recursive:true,force:true})}
}

if(import.meta.main)console.log(JSON.stringify(await rehearse(),null,2))
