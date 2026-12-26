import {resolve} from 'node:path'
import {prepare} from './runner.mjs'
import {summarize} from './report.mjs'

const [mode,folder,...args]=process.argv.slice(2)
if(!folder||!['prepare','inspect','compare'].includes(mode))
  throw Error('npm run pilot -- prepare <new-folder> [--host version provider effort] [calls maxMicros perCallMicros] | inspect <folder> | compare <folder>')
const dir=resolve(folder)
if(mode==='prepare'){
  const options=args[0]==='--host'?{host:args[1],provider:args[2],reasoningEffort:args[3]??null}:undefined
  if(options)args.splice(0,4)
  if(args.length!==0&&args.length!==3)throw Error('Expected three budget limits')
  const [calls,maxMicros,perCallMicros]=args.length?args.map(Number):[0,0,0]
  const budget={calls,maxMicros,perCallMicros}
  console.log(JSON.stringify({dir,budget,budgetHash:prepare(dir,budget,options)}))
}else{
  console.log(JSON.stringify(summarize(dir,mode==='compare'),null,2))
}
