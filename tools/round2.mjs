import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {history, review, kinds} from './index.mjs'

// Compare file origins to DeepSeek, not to the previous Astra endpoint.
export function audit(project, run, commits) {
  assert.equal(run.name, project.name)
  assert.equal(run.start, project.end)
  assert.deepEqual(run.stages.map(s=>s.stage), [1,2,3,4,5,6])
  let parent=project.end, cursor=0
  const rows=[]
  for (const {stage,status,check,hashes} of run.stages) {
    assert(['changed','checked','limited','unresolved','not-run'].includes(status))
    assert(check?.trim())
    if (status==='changed') assert(hashes.length)
    if (['checked','not-run'].includes(status)) assert.equal(hashes.length,0)
    for (const sha of hashes) {
      const commit=commits[cursor++]
      assert.match(sha,/^[0-9a-f]{40}$/)
      assert.equal(commit?.sha,sha)
      assert.equal(commit.parent,parent)
      assert(commit.subject.startsWith('[R2][S0'+stage+']'),commit.subject)
      parent=sha
      const paths=commit.files.filter(f=>!f.testPath)
      const source=!paths.length?'tests':paths.some(f=>f.origin.endsWith('earlier'))?
        'mixed':paths.every(f=>f.origin==='new')?'new':'baseline-files'
      rows.push({project:run.name,kind:kinds[stage-1],stage,source,...commit})
    }
  }
  assert.equal(cursor,commits.length)
  assert.equal(parent,run.end)
  return rows
}

if (import.meta.main) {
  const [root,flag]=process.argv.slice(2)
  assert(root && (!flag || flag==='--write'), 'node tools/round2.mjs <experiment-root> [--write]')
  const runs=JSON.parse(readFileSync(new URL('../evidence/round2.json',import.meta.url)))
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
  assert.equal(new Set(rows.map(r=>r.sha)).size,rows.length)
  const path=new URL('../evidence/round2.jsonl',import.meta.url)
  const output=rows.map(r=>JSON.stringify(r)+'\n').join('')
  if (flag) writeFileSync(path,output)
  else assert.equal(readFileSync(path,'utf8').replaceAll('\r\n','\n'),output)
  console.log('Round 2:',runs.length,'projects,',rows.length,'commits')
}
