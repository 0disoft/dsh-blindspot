import {mkdirSync,writeFileSync,readFileSync,readdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {routing,schedule,settings,fingerprint,approvedIds} from './plan.mjs'
import {writeExclusive} from '../src/journal-store.mjs'
import {compare} from './compare.mjs'

const [mode,dir,slot,receipt]=process.argv.slice(2)
const output=value=>process.stdout.write(JSON.stringify(value,null,2)+'\n')
const plan=schedule()
const manifest={
  settings,version:2,approvedIds,
  slots:plan.map(({prompt,guidance,...p})=>({...p,guidanceHash:fingerprint(guidance)}))
}
if(mode==='routing') output(routing())
else if(mode==='prepare'&&dir){
  const dest=resolve(dir)
  const root=fileURLToPath(new URL('../',import.meta.url))
  if((dest+'/').replaceAll('\\','/').toLowerCase().startsWith(root.replaceAll('\\','/').toLowerCase()))
    throw Error('Choose a fresh directory outside the project')
  mkdirSync(dest)
  mkdirSync(join(dest,'submissions'))
  mkdirSync(join(dest,'work'))
  for(const {id,prompt,guidance,arm} of plan){
    const folder=join(dest,'work',id)
    mkdirSync(folder)
    writeFileSync(join(folder,'prompt.txt'),prompt)
    if(arm==='B') writeFileSync(join(folder,'AGENTS.md'),guidance)
  }
  writeFileSync(join(dest,'manifest.json'),JSON.stringify(manifest,null,2)+'\n')
  console.log('36 slots prepared. No model calls.')
} else if((mode==='compare'||mode==='record')&&dir){
  const parse=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
  if(JSON.stringify(parse(join(dir,'manifest.json')))!==JSON.stringify(manifest))
    throw Error('Trial manifest differs from the current schedule')
  const folder=join(dir,'submissions')
  if(mode==='record'){
    const assigned=plan.find(p=>p.id===slot)
    if(!assigned||!receipt) throw Error('record <dir> <NN> <receipt.json>')
    const work=join(dir,'work',slot)
    const prompt=readFileSync(join(work,'prompt.txt'),'utf8')
    if(fingerprint(prompt)!==assigned.promptHash) throw Error('Changed prompt')
    const files=readdirSync(work).sort()
    const required=assigned.arm==='B'?['AGENTS.md','prompt.txt']:['prompt.txt']
    if(JSON.stringify(files)!==JSON.stringify(required)||
      (assigned.arm==='B'&&readFileSync(join(work,'AGENTS.md'),'utf8')!==assigned.guidance))
      throw Error('Work directory differs from the frozen conditions')
    const data=parse(receipt)
    if(data.promptHash!==assigned.promptHash||data.model!==settings.model||data.dsh!==settings.dsh||
       typeof data.session!=='string'||!data.session.trim()||!Number.isFinite(data.seconds)||data.seconds<0||
       !['ok','aborted','timeout','error'].includes(data.status)) throw Error('Invalid receipt')
    for(const file of readdirSync(folder))
      if(parse(join(folder,file)).session===data.session) throw Error('Reused session')
    const allowed=['session','promptHash','model','dsh','status','seconds','inputTokens','outputTokens','instructionTokens','ids','source']
    const entry=Object.fromEntries(allowed.map(k=>[k,data[k]]))
    writeExclusive(join(folder,slot+'.json'),JSON.stringify(entry)+'\n')
    process.exit(0)
  }
  const responses=Object.fromEntries(readdirSync(folder).map(file=>{
    if(!/^\d{2}\.json$/.test(file)) throw Error('Expected NN.json')
    return [file.slice(0,2),parse(join(folder,file))]
  }))
  output(compare(responses))
} else {
  console.error('node eval/cli.mjs routing | prepare <new-dir> | record <dir> <NN> <receipt.json> | compare <dir>')
  process.exitCode=2
}
