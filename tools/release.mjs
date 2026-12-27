import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {strict as assert} from 'node:assert'
import pkg from '../package.json' with {type:'json'}
import {compatible} from '../src/host/dsh.mjs'
import {languages} from '../src/i18n.mjs'
import {buildClient} from './client.mjs'
import {validateCatalog} from './catalog.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const output=join(root,'dist')
const expected=['README.md','icon.svg','client/index.js','package.json','cordis.patch.yml','rules/core.json','rules/manifest.json',
  'src/host/dsh.mjs','src/polyfill.mjs','src/reviews.mjs','src/stale.mjs','src/host/locale.mjs','src/i18n.mjs','src/index.mjs','src/render.mjs','src/verify.mjs','src/file-read.mjs','src/fingerprint.mjs','src/cost.mjs','src/guard.mjs','src/journal.mjs','src/journal-store.mjs','src/attempts.mjs','src/bundle.mjs','src/flow.mjs','src/candidates.mjs','src/hints.mjs','src/reuse.mjs','src/attribution.mjs','src/select.mjs',
  ...['bin/acorn','LICENSE','dist/acorn.js','dist/bin.js','package.json','CHANGELOG.md','README.md','dist/acorn.mjs','dist/acorn.d.mts','dist/acorn.d.ts'].map(f=>'node_modules/acorn/'+f),
  ...['LICENSE','package.json','CHANGELOG.md','README.md','dist/walk.js','dist/walk.mjs','dist/walk.d.ts','dist/walk.d.mts'].map(f=>'node_modules/acorn-walk/'+f),
  ...languages.map(l=>'locale/'+l+'.json'),...languages.filter(l=>l!=='en').map(l=>'README.'+l+'.md')].sort()
assert(compatible(),'inconsistent release manifest')
validateCatalog()
buildClient()
mkdirSync(output,{recursive:true})
const [packed]=JSON.parse(execFileSync(process.execPath,[process.env.npm_execpath,
  'pack','--ignore-scripts','--json','--pack-destination',output],{cwd:root,encoding:'utf8'}))
assert.equal(packed.filename,pkg.name+'-'+pkg.version+'.tgz')
const archive=join(output,packed.filename)
const tar=(...args)=>execFileSync('tar',args,{encoding:'utf8'})
const names=tar('-tf',archive).trim().split(/\r?\n/).sort()
assert.deepEqual(names,expected.map(p=>'package/'+p))
for(const name of expected){
  const content=tar('-xOf',archive,'package/'+name)
  // A Windows drive starts with one letter. The end of http:// is not a drive.
  assert.doesNotMatch(content,/(?:\b[a-z]:[\\/]|\/Users\/|\/home\/|[0-9]{2}-S[1-6]-[0-9]+|deepseek-baseline|baselineFailure)/i,name)
  assert.equal(content.replaceAll('\r\n','\n'),readFileSync(join(root,name),'utf8').replaceAll('\r\n','\n'),name)
}
console.log(packed.filename,packed.size+' bytes',names.length+' files verified')
