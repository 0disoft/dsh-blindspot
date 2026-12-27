import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {openDiagnostics,countReads} from '../tests/diagnostics-fixture.mjs'
import {mount} from '../src/host/dsh.mjs'
import manifest from '../rules/manifest.json' with {type:'json'}

const archive=resolve(process.argv[2]??'dist/dsh-blindspot-'+manifest.rollback+'.tgz')
const dirs=['base','current'].map(label=>mkdtempSync(join(tmpdir(),'panel-'+label+'-')))
const engines=[]
try{
  execFileSync('tar',['-xf',archive,'-C',dirs[0]])
  const base=join(dirs[0],'package')
  assert.equal(JSON.parse(readFileSync(join(base,'package.json'))).version,manifest.rollback)
  const previous=await import(pathToFileURL(join(base,'src/host/dsh.mjs')))
  engines.push(await openDiagnostics(previous.mount,dirs[0]),await openDiagnostics(mount,dirs[1]))
  const results={}
  for(const method of ['panel','results']){
    const queries=engines.map(f=>f[method])
    const reads=[]
    for(const query of queries){
      const {reads:count,value}=await countReads(query)
      reads.push(count)
      assert.equal(value.persist.outcome,'passed')
      assert.equal((value.report??value.polyfillReport).inputs,2)
      for(let i=0;i<10;i++)await query()
    }
    const times=[[],[]]
    for(let i=0;i<200;i++)for(const k of [i%2,1-i%2]){
      const start=performance.now()
      await queries[k]()
      times[k].push(performance.now()-start)
    }
    results[method]=times.map((values,i)=>({version:i?manifest.plugin:manifest.rollback,reads:reads[i],
      samples:values.length,p95ms:values.sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1]}))
  }
  console.log(JSON.stringify({node:process.version,platform:process.platform,
    baselineHash:createHash('sha256').update(readFileSync(archive)).digest('hex'),results},null,2))
}finally{
  for(const f of engines)f.close()
  for(const root of dirs)rmSync(root,{recursive:true,force:true})
}
