import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {rounds,loadRound,checkChain,checkRound} from './rounds.mjs'

export const review=loadRound(rounds.first)
export const kinds = ['bug', 'defense', 'resilience', 'test', 'performance', 'maintenance']
// MiniCommerce imports this provider at runtime (app/services/payments/registry.py).
export const isTest = path => path !== 'app/services/payments/providers/stripe_test.py' &&
  /(^|\/)(tests?|__tests__)\/|(_test|\.test|\.spec)\./i.test(path)

export function history(dir, project) {
  const git = (...args) => execFileSync('git', ['--no-optional-locks', '-C', dir,
    '-c', 'core.quotePath=false', ...args], {encoding:'utf8', maxBuffer:32*1024*1024})
  const {baseline, end} = project
  for (const ref of [baseline, end]) assert.match(ref, /^[a-f0-9]{40}$/)
  assert.equal(git('rev-parse', 'deepseek-baseline^{commit}').trim(), baseline, project.name)
  const base = new Map(git('ls-tree', '-r', '-z', baseline).split('\0').filter(Boolean).map(line => {
    const [meta, path] = line.split('\t')
    return [path, meta.split(' ')[2]]
  }))
  // Scope is frozen at the reviewed endpoint, even when HEAD moves on.
  const log = git('log', '--reverse', '--no-renames', '--no-abbrev', '--raw', '--numstat',
    '--format=%x1e%H %P %s', baseline+'..'+end)
  return log.split('\x1e').filter(Boolean).map(block => {
    const [header, ...lines] = block.trimEnd().split(/\r?\n/)
    const [sha, parent, ...words] = header.split(' ')
    const entries = new Map()
    for (const line of lines.filter(Boolean)) {
      if (line.startsWith(':')) {
        const [meta, path] = line.split('\t')
        const [, , before, , change] = meta.split(' ')
        assert(path && !path.startsWith('"'), 'Unsupported path: '+line)
        const origin = !base.has(path) ? (change==='A' ? 'new' : 'added-earlier')
          : base.get(path)===before ? 'baseline' : 'changed-earlier'
        entries.set(path, {path,change,origin,testPath:isTest(path)})
      } else {
        const [added, deleted, path] = line.split('\t')
        const count = n => n==='-' ? null : Number(n)
        Object.assign(entries.get(path), {added:count(added),deleted:count(deleted)})
      }
    }
    const files = [...entries.values()]
    assert(files.length && files.every(f=>'added' in f), sha)
    return {sha,parent,subject:words.join(' '),files}
  })
}

export function build(project, commits, labels) {
  checkChain(rounds.first,project,commits)
  let cursor=0
  const events = []
  for (const {stage, status, items, check} of project.stages) {
    assert(check && ['completed','limited','not-run','unresolved'].includes(status))
    if (status==='not-run') assert.equal(items.length,0)
    if (status==='completed') assert(items.length)
    for (const [i,item] of items.entries()) {
      const id = project.name.slice(0,2)+'-S'+stage+'-'+(i+1)
      const {sha,cause,replay} = item
      assert(Object.hasOwn(labels,cause), id)
      const event = {id,project:project.name,baseline:project.baseline,stage,
        kind:kinds[stage-1],cause,check,sha}
      if (sha===null) {
        assert(status==='unresolved' && item.file && item.summary)
        events.push({...event,kind:'unresolved',file:item.file,subject:item.summary,replay})
        continue
      }
      const commit = commits[cursor++]
      if (replay) assert.equal(replay.fix,'pass')
      const paths=commit.files.filter(f=>!f.testPath)
      const source = paths.length===0 ? 'test-paths-only' :
        paths.some(f=>f.origin.endsWith('earlier')) ? 'needs-review' : 'no-prior-change'
      events.push({...event,...commit,source,replay})
    }
  }
  return events
}

export function validate(events, catalog=review) {
  checkRound(rounds.first,catalog.projects,events)
  assert.equal(new Set(events.map(e=>e.id)).size,events.length)
  for (const p of catalog.projects) {
    const rows=events.filter(e=>e.project===p.name)
    const expected=build(p,rows.filter(e=>e.sha).map(({sha,parent,subject,files})=>
      ({sha,parent,subject,files})),catalog.labels)
    assert.deepEqual(rows,JSON.parse(JSON.stringify(expected)))
  }
}

export function aggregate(events) {
  const groups = new Map()
  for (const e of events) {
    if (!groups.has(e.cause)) groups.set(e.cause,{projects:new Set(),confirmed:new Set(),ids:[]})
    const g=groups.get(e.cause)
    g.projects.add(e.project)
    if (e.replay?.fix==='pass') g.confirmed.add(e.project)
    g.ids.push(e.id)
  }
  return [...groups].sort((a,b)=>b[1].projects.size-a[1].projects.size)
}
