import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import rounds from '../evidence/rounds.json' with {type:'json'}

export {rounds}
export function loadRound(spec){
  const data=JSON.parse(readFileSync(new URL('../evidence/'+spec.file,import.meta.url)))
  assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),spec.sha256,
    'Frozen review changed: '+spec.file)
  return data
}

// First-round items can record a finding without a commit.
export function checkChain(spec,run,commits){
  assert.deepEqual(run.stages.map(s=>s.stage),Array.from({length:spec.stages},(_,i)=>i+1))
  let parent=run.start??run.baseline, cursor=0
  assert.match(parent,/^[a-f0-9]{40}$/)
  const seen=new Set([parent])
  for(const s of run.stages){
    assert(s.check?.trim()&&Object.hasOwn(spec.statuses,s.status))
    const hashes=s.items?s.items.map(i=>i.sha):s.hashes
    assert(Array.isArray(hashes))
    const policy=spec.statuses[s.status]
    if(policy==='none')assert.equal(hashes.length,0)
    if(policy==='some')assert(hashes.length)
    for(const sha of hashes){
      if(sha===null&&s.items&&s.status==='unresolved')continue
      const commit=commits[cursor++]
      assert.match(sha,/^[a-f0-9]{40}$/)
      assert(!seen.has(sha),'Duplicate commit '+sha)
      seen.add(sha)
      assert.equal(commit?.sha,sha,'Missing or misordered commit '+run.name)
      assert.equal(commit.parent,parent,'Non-linear history '+run.name)
      assert(commit.files.length&&commit.subject)
      parent=sha
    }
  }
  assert.equal(cursor,commits.length)
  assert.equal(parent,run.end)
}

export function checkRound(spec,projects,rows){
  assert.equal(projects.length,spec.projects)
  assert.equal(new Set(projects.map(p=>p.name)).size,spec.projects)
  const hashes=rows.filter(r=>r.sha!==null).map(r=>r.sha)
  assert.equal(hashes.length,spec.commits)
  assert.equal(new Set(hashes).size,spec.commits)
  assert.equal(rows.length,spec.commits+spec.unresolved)
  const order=projects.flatMap(p=>p.stages.flatMap(s=>
    (s.items??s.hashes).map(()=>[p.name,s.stage])))
  assert.deepEqual(rows.map(r=>[r.project,r.stage]),order)
}
