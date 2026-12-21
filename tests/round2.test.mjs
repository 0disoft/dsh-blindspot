import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {review} from '../tools/index.mjs'
import {audit} from '../tools/round2.mjs'
import {checkRound,loadRound,rounds} from '../tools/rounds.mjs'
import runs from '../evidence/round2.json' with {type:'json'}
import cases from '../evidence/round2-replay.json' with {type:'json'}

const rows=readFileSync(new URL('../evidence/round2.jsonl',import.meta.url),'utf8')
  .trim().split('\n').map(line=>JSON.parse(line))
const commits=name=>rows.filter(r=>r.project===name).map(({sha,parent,subject,files})=>({sha,parent,subject,files}))

test('round fingerprints and cross-project order reject corrupted ledgers',()=>{
  assert.deepEqual(loadRound(rounds.second),runs)
  assert.throws(()=>loadRound({...rounds.first,sha256:'0'.repeat(64)}))
  checkRound(rounds.second,runs,rows)
  for(const mutate of [r=>r.pop(),r=>r.reverse(),r=>r.at(-1).sha=r[0].sha]){
    const copy=structuredClone(rows)
    mutate(copy)
    assert.throws(()=>checkRound(rounds.second,runs,copy))
  }
  for(const mutate of [r=>r.stages.reverse(),r=>r.stages[0].status='checked',
    r=>r.stages[0].hashes.reverse(),r=>r.stages[0].status='unknown']){
    const copy=structuredClone(runs[0])
    mutate(copy)
    assert.throws(()=>audit(review.projects[0],copy,commits(copy.name)))
  }
})

test('round two chains from every frozen endpoint and accounts for all stages',()=>{
  assert.deepEqual(runs.map(r=>r.name),review.projects.map(p=>p.name))
  assert.deepEqual(runs.flatMap((r,i)=>audit(review.projects[i],r,commits(r.name))),rows)
  assert.equal(new Set(rows.map(r=>r.sha)).size,rows.length)
  for(const c of cases){
    const row=rows.find(r=>r.project===c.project&&r.sha===c.sha)
    assert.equal(c.id,'R2-'+row.project.slice(0,2)+'-S'+row.stage+'-'+(runs.find(r=>r.name===row.project).stages[row.stage-1].hashes.indexOf(row.sha)+1))
    assert.equal(c.replay.round1,'fail')
  }
})

test('reject missing commits, invalid ancestry and mislabelled stages',()=>{
  const run=runs[0]
  for(const mutate of [a=>a.pop(),a=>a[0].parent=run.end,a=>a[0].subject='[R2][S06]']){
    const list=commits(run.name)
    mutate(list)
    assert.throws(()=>audit(review.projects[0],run,list))
  }
})
