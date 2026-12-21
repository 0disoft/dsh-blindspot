// Offline calibration on trusted local experiment repositories only.
import {mkdtempSync,readFileSync,writeFileSync,rmSync,symlinkSync,unlinkSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {attribute,observe} from '../src/attribution.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const root=process.argv[2]
const rust=process.argv[3]==='reset'
assert(rust||process.argv[3]==='png')
const repo=join(root,rust?'07-QuickIndex':'05-PixelDesk')
const refs=rust?['d6fcf43861bc','03d20ab05170','96ad717be2b8']:['9945868e700d','d0161ec13ce4','fbbd12cbbe7d','45af86ca0d64']
const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim()
const probe=readFileSync(new URL(rust?'reset.rs.in':'png.ts.in',import.meta.url),'utf8')
const contract={policy:'offline@1',checker:rust?'reset@1':'png@1',inputs:createHash('sha256').update(probe).digest('hex')}
const expected=rust?['unknown','preexisting','resolved']:['unknown','regression','preexisting','resolved']
let previous
for(const [index,ref] of refs.entries()){
  const cwd=mkdtempSync(join(tmpdir(),'blindspot-history-'))
  const deps=join(cwd,'node_modules')
  let linked=false
  try{
    const archive=join(cwd,'source.tar')
    git('archive','-o',archive,ref)
    execFileSync('tar',['-xf',archive],{cwd})
    if(rust){
      const path=join(cwd,'src/integrity.rs')
      const code=readFileSync(path,'utf8'),end=code.lastIndexOf('}')
      assert(end>0)
      writeFileSync(path,code.slice(0,end)+probe+code.slice(end))
    }else{
      symlinkSync(join(repo,'node_modules'),deps,'junction')
      linked=true
      writeFileSync(join(cwd,'tests/unit/blindspot.test.ts'),probe)
    }
    const [bin,...args]=rust?['cargo','test','--offline','--locked','-j','4','--lib','blindspot_reset_after_index_commit','--','--nocapture']:
      [process.execPath,'node_modules/vitest/vitest.mjs','run','tests/unit/blindspot.test.ts']
    const current=observe(contract,()=>{
      const result=spawnSync(bin,args,{cwd,encoding:'utf8',env:{...process.env,CARGO_TARGET_DIR:join(cwd,'target'),NO_COLOR:'1'}})
      const log=result.stdout+result.stderr
      const evidence=log.match(rust?/pre=\d+ post=\d+ docs=0 files=(0|3) discarded=\d+/:/png-message=(expected|changed)/)?.[0]
      if(!evidence)throw Error(log.slice(-1400))
      const failed=rust?evidence.includes('files=3'):evidence.endsWith('changed')
      assert.equal(result.status,failed?(rust?101:1):0,log.slice(-800))
      console.log(ref,evidence)
      return failed?[evidence]:[]
    })
    const attribution=attribute(previous,current)
    assert.equal(attribution,expected[index])
    console.log(ref,attribution)
    previous=current
  }finally{
    if(linked)unlinkSync(deps)
    rmSync(cwd,{recursive:true,force:true,maxRetries:3})
  }
}
