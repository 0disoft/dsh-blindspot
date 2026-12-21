import {spawnSync} from 'node:child_process'
import {isDeepStrictEqual} from 'node:util'
import {tmpdir} from 'node:os'
import * as original from './cases/checks.mjs'

// Separate process per submission, no project files or condition metadata.
export function grade(key,source,{checks,exercise}=original) {
  const cases=checks[key]
  if(!Array.isArray(cases)) throw Error('unknown case')
  if(typeof source!=='string'||!source.trim()) return {status:'missing'}
  if(Buffer.byteLength(source)>64000) return {status:'oversize'}
  const url='data:text/javascript;base64,'+Buffer.from(source).toString('base64')
  const child=`
    // Windows populates OS variables even when spawn receives an empty env.
    for(const name of Object.keys(process.env)) delete process.env[name]
    const {solve}=await import('${url}')
    if(typeof solve!=='function') throw Error('missing export')
    const exercise=${exercise.toString()}
    const results=${JSON.stringify(cases.map(c=>c.input))}.map(input=>{
      try{return {value:exercise(solve,${JSON.stringify(key)},input)}}catch{return {}}
    })
    process.stdout.write(JSON.stringify(results))
  `
  const p=spawnSync(process.execPath,['--permission','--disallow-code-generation-from-strings',
    '--max-old-space-size=64','--input-type=module','-'],{
    cwd:tmpdir(),env:{},input:child,timeout:3000,maxBuffer:128*1024,encoding:'utf8'
  })
  if(p.error?.code==='ETIMEDOUT') return {status:'timeout'}
  if(p.error||p.status!==0) return {status:'load-error'}
  let actual
  try{actual=JSON.parse(p.stdout)}catch{return {status:'invalid-output'}}
  if(!Array.isArray(actual)||actual.length!==cases.length) return {status:'invalid-output'}
  const failed=cases.filter((c,i)=>!isDeepStrictEqual({value:c.expected},actual[i]))
  return {status:'graded',functional:!failed.some(c=>!c.regression),
    regression:cases.some(c=>c.regression)?failed.some(c=>c.regression):null,
    failed:failed.map(c=>c.name)}
}
