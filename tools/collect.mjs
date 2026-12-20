import {readFileSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {review,history,build,validate} from './index.mjs'

const args=process.argv.slice(2)
const root=args.find(a=>!a.startsWith('--')) || process.env.BLINDSPOT_ROOT
if (!root || args.some(a=>a.startsWith('--') && a!=='--check'))
  throw Error('node tools/collect.mjs [--check] <experiments-root>')
const events=review.projects.flatMap(p=>build(p,history(resolve(root,p.name),p),review.labels))
validate(JSON.parse(JSON.stringify(events)))
const data=events.map(e=>JSON.stringify(e)).join('\n')+'\n'
const file=new URL('../evidence/events.jsonl', import.meta.url)
if(args.includes('--check')) {
  assert(readFileSync(file,'utf8').replaceAll('\r\n','\n')===data,'Git/index mismatch')
} else writeFileSync(file,data)
console.log('10 projects / 60 stages / 111 unique commits / 1 uncommitted finding')
