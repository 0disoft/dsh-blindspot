import {rounds,loadRound,checkChain,checkRound} from './rounds.mjs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {history, review, kinds} from './index.mjs'

// Compare file origins to DeepSeek, not to the previous Astra endpoint.
export function audit(project, run, commits) {
  assert.equal(run.name, project.name)
  assert.equal(run.start, project.end)
  checkChain(rounds.second,run,commits)
  let cursor=0
  const rows=[]
  for (const {stage,hashes} of run.stages) {
    for (const sha of hashes) {
      const commit=commits[cursor++]
      assert(commit.subject.startsWith('[R2][S0'+stage+']'),commit.subject)
      const paths=commit.files.filter(f=>!f.testPath)
      const source=!paths.length?'tests':paths.some(f=>f.origin.endsWith('earlier'))?
        'mixed':paths.every(f=>f.origin==='new')?'new':'baseline-files'
      rows.push({project:run.name,kind:kinds[stage-1],stage,source,...commit})
    }
  }
  return rows
}

if (import.meta.main) {
  const [root,flag]=process.argv.slice(2)
  assert(root && (!flag || flag==='--write'), 'node tools/round2.mjs <experiment-root> [--write]')
  const runs=loadRound(rounds.second)
  assert.deepEqual(runs.map(p=>p.name),review.projects.map(p=>p.name))
  const rows=runs.flatMap((run,i)=>{
    const dir=join(root,run.name), project=review.projects[i]
    const tag=execFileSync('git',['-C',dir,'rev-parse','astra-round-1^{commit}'],{encoding:'utf8'})
    assert.equal(tag.trim(),project.end)
    const all=history(dir,{...project,end:run.end})
    const start=all.findIndex(c=>c.sha===project.end)
    assert(start>=0)
    return audit(project,run,all.slice(start+1))
  })
  checkRound(rounds.second,runs,rows)
  const path=new URL('../evidence/round2.jsonl',import.meta.url)
  const output=rows.map(r=>JSON.stringify(r)+'\n').join('')
  if (flag) writeFileSync(path,output)
  else assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),output)
  console.log('Round 2:',runs.length,'projects,',rows.length,'commits')
}
