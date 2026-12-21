import assert from 'node:assert/strict'
import {execFileSync,spawnSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,symlinkSync,unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {stripVTControlCharacters} from 'node:util'
import {review} from '../tools/index.mjs'

import cases from '../evidence/round2-replay.json' with {type:'json'}

const root=process.argv[2]
assert(root,'node replay/persistence.mjs <experiment-root>')
for (const [index,file,grep,failure] of [
  [4,'extensions-v15','preset deletion',/Received.*삭제했습니다/],
  [5,'persistence','purchase quota failure.*unlock',/"shards": 820/]
]) {
  const p=review.projects[index], repo=resolve(root,p.name)
  const {sha:fix}=cases.find(c=>c.project===p.name && c.cause==='persist')
  for (const rev of [p.baseline,p.end,fix]) {
    const cwd=mkdtempSync(join(tmpdir(),'dsh-persist-'))
    const deps=join(cwd,'node_modules')
    const git=(...args)=>execFileSync('git',['-C',repo,...args])
    try {
      git('archive','--format=tar','-o',join(cwd,'src.tar'),rev)
      execFileSync('tar',['-xf','src.tar'],{cwd})
      const spec='tests/e2e/'+file+'.spec.ts'
      writeFileSync(join(cwd,spec),git('show',fix+':'+spec))
      const config=join(cwd,'playwright.config.ts')
      writeFileSync(config,readFileSync(config,'utf8').replaceAll('4173','24873')
        .replace('npm run preview','node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 24873 --strictPort'))
      symlinkSync(join(repo,'node_modules'),deps,'junction')
      try {
        const env={...process.env,CI:'1',PW_CHANNEL:'chrome',NO_COLOR:'1'}
        execFileSync(process.execPath,['node_modules/vite/bin/vite.js','build'],{cwd,env,stdio:'pipe'})
        const result=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test',spec,
          '--workers=1','--retries=0','--reporter=list','-g',grep,...(index===5?['--project=desktop-chromium']:[])],
          {cwd,env,encoding:'utf8'})
        const log=stripVTControlCharacters(result.stdout+result.stderr)
        console.log(p.name,rev.slice(0,8),result.status)
        if (result.status!==(rev===fix?0:1)||!(rev===fix?/1 passed/:failure).test(log)) throw Error(log.slice(-2400))
      } finally { unlinkSync(deps) }
    } finally { rmSync(cwd,{recursive:true,force:true}) }
  }
}
