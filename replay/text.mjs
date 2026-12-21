// Only run against the trusted local experiment snapshots.
import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {stripTypeScriptTypes} from 'node:module'
import {runInNewContext} from 'node:vm'
import {review} from '../tools/index.mjs'
import cases from '../evidence/round2-replay.json' with {type:'json'}

const root=process.argv[2]
assert(root,'node replay/text.mjs <experiment-root>')
for (const {project,sha:fix} of cases.filter(c=>c.cause==='text')) {
  const p=review.projects.find(entry=>entry.name===project)
  assert(['02-TalkNest','05-PixelDesk'].includes(project))
  const git=(...args)=>execFileSync('git',['-C',join(root,p.name),...args],{encoding:'utf8'})
  for (const rev of [p.baseline,p.end,fix]) {
    const fixed=rev===fix
    if (project==='05-PixelDesk') {
      const fn=git('show',rev+':src/editor/store.ts').match(/^function firstNodeNameDuplicate\([\s\S]*?^}/m)[0]
      const source=stripTypeScriptTypes(fn)+'\nfirstNodeNameDuplicate(new Set([base]),base)'
      const run=()=>runInNewContext(source,{base:'가'.repeat(56)+'😀😀'},{timeout:500})
      if (fixed) assert.equal(run(),'가'.repeat(56)+' 복사')
      else assert.throws(run,{code:'ERR_SCRIPT_EXECUTION_TIMEOUT'})
    } else {
      const cwd=mkdtempSync(join(tmpdir(),'blindspot-search-'))
      try {
        git('archive','--format=tar','-o',join(cwd,'src.tar'),rev)
        execFileSync('tar',['-xf','src.tar'],{cwd})
        writeFileSync(join(cwd,'internal/store/replay_test.go'),`package store
import "testing"
func TestReplayOffset(t *testing.T) {
  got := makeSearchSnippet("", "K한.txt", "한")
  if want := "첨부 파일명: K⟦한⟧.txt"; got != want {
    t.Fatalf("snippet=%q want %q", got, want)
  }
}
`)
        const result=spawnSync('go',['test','-v','-count=1','-run','^TestReplayOffset$','./internal/store'],
          {cwd,encoding:'utf8',env:{...process.env,GOPROXY:'off'}})
        const log=result.stdout+result.stderr
        assert.equal(result.status,fixed?0:1,log)
        assert.match(log,fixed?/--- PASS: TestReplayOffset/:/snippet=.*want .*K⟦한⟧/u)
      } finally { rmSync(cwd,{recursive:true,force:true}) }
    }
    console.log(p.name,rev.slice(0,8),fixed?'pass':'expected failure')
  }
}
