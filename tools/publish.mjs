import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {readFileSync,appendFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'

const name='dsh-blindspot'
const registry='https://registry.npmjs.org/'
const stable=/^\d+\.\d+\.\d+$/
const hash=data=>'sha512-'+createHash('sha512').update(data).digest('base64')
const compare=(a,b)=>{
  const other=b.split('.')
  for(const [i,n] of a.split('.').entries())if(+n!==+other[i])return +n-+other[i]
  return 0
}

export async function lookup(){
  const response=await fetch(registry+name,{signal:AbortSignal.timeout(15000),cache:'no-store'})
  if([401,403].includes(response.status))throw Error('Registry authorization denied')
  if(!response.ok)throw Error('Registry lookup failed (HTTP '+response.status+')')
  return response.json()
}

export function inspect(pack,version,integrity){
  const latest=pack?.['dist-tags']?.latest
  const versions=pack?.versions
  if(pack?.name!==name||typeof latest!=='string'||!stable.test(latest)||!versions?.[latest]?.dist?.integrity)
    throw Error('Invalid registry metadata')
  const previous=Object.keys(versions).filter(v=>stable.test(v)&&compare(v,version)<0&&
    versions[v]?.dist?.tarball&&!versions[v].deprecated).sort(compare).at(-1)
  const exists=Object.hasOwn(versions,version)
  const dist=versions[version]?.dist
  if(exists&&(!dist?.integrity||typeof dist.tarball!=='string'||!dist.tarball.trim()))
    throw Error('Incomplete published archive metadata')
  const published=dist?.integrity
  return {latest,previous,action:exists?(published===integrity?'verify':'mismatch'):
    compare(latest,version)>0?'stale':'publish'}
}

export async function release({version,integrity,lookup,publish,summary,pause=wait}){
  const report={version,integrity}
  try{
    Object.assign(report,inspect(await lookup(),version,integrity))
    if(report.action==='mismatch')throw Error('Published archive integrity mismatch')
    if(report.action==='stale')throw Error('Refusing to move latest backwards')
    if(report.action==='publish'){
      publish()
      for(let attempt=0;attempt<12;attempt++){
        if(attempt)await pause(5000)
        const current=inspect(await lookup(),version,integrity)
        report.latest=current.latest
        if(current.action==='mismatch')throw Error('Published archive integrity mismatch')
        if(current.action==='verify'&&current.latest===version)break
        if(attempt===11)throw Error('Registry confirmation timed out')
      }
    }
    if(report.latest!==version)throw Error('Version exists but latest differs. Verify tags manually.')
    report.result='verified'
  }catch(error){
    report.result=error.message
    throw error
  }finally{summary(report)}
}

if(import.meta.main){
  const {VERSION:version,INTEGRITY:integrity,GITHUB_REF_NAME:tag,GITHUB_STEP_SUMMARY:output}=process.env
  if(!stable.test(version)||tag!=='v'+version||!output)throw Error('Missing release context or mismatched tag')
  const archive='./'+name+'-'+version+'.tgz'
  if(hash(readFileSync(archive))!==integrity)throw Error('Local archive integrity mismatch')
  await release({version,integrity,lookup,
    publish(){
      const proc=spawnSync('npm',['publish',archive,'--registry',registry,'--ignore-scripts',
        '--access','public','--tag','latest','--provenance'],{encoding:'utf8',timeout:180000})
      if(proc.error)throw proc.error
      if(proc.status!==0){
        process.stderr.write(proc.stderr)
        if(/ENEEDAUTH|E401|E403/.test(proc.stderr))throw Error('npm publish authorization failed. Check Trusted Publisher.')
        throw Error('npm publish failed. Check registry state before retrying.')
      }
    },
    summary({latest,previous,action,result}){
      appendFileSync(output,['## '+name+' '+tag,'','- npm latest — '+(latest??'unknown'),
        '- Previous stable package — '+(previous??'unknown'),'- Tested archive — '+integrity,
        '- Action — '+(action??'lookup failed'),'- Result — '+result,''].join('\n'))
    }
  })
}
