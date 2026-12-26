import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {languages,matchLocale,translate} from '../src/i18n.mjs'
import {preference,resolveLocale} from '../src/host/locale.mjs'
import {planTask,orderedRules,MAX_CHARS} from '../src/select.mjs'
import {render} from '../src/render.mjs'

const tasks={
  en:['Scan and delete old files','Reclaim the worker job','Scan and delete preview','Do not delete after scan'],
  ko:['파일을 스캔하고 삭제해','워커 재할당','스캔 후 삭제 미리보기','조회 후 삭제하지 마'],
  'zh-Hans':['扫描并删除旧文件','重新分配任务队列','预览扫描并删除','扫描后不要删除'],
  hi:['स्कैन करके फ़ाइलें हटाएँ','वर्कर को काम फिर से सौंपें','स्कैन करके हटाएँ पूर्वावलोकन','स्कैन करके न हटाएँ'],
  es:['Escanea y elimina archivos','Reasigna la cola de tareas','Vista previa de escanear y borrar','Escanea y no elimines datos'],
  fr:['Analyse et supprime les fichiers','Réaffecter la file de tâches','Aperçu de la recherche pour supprimer','Recherche et ne supprime pas']
}

test('locale preferences, fallback and explicit overrides',()=>{
  for(const [input,out] of Object.entries({'zh_CN.UTF-8':'zh-Hans','zh-Hans-SG':'zh-Hans','fr-CA':'fr','ko_KR':'ko','es-MX':'es','hi-IN':'hi'}))
    assert.equal(matchLocale(input),out)
  assert.equal(resolveLocale('zh-Hant',{LANG:'ko'}),'en')
  assert.equal(resolveLocale(null,{}),'en')
  assert.equal(resolveLocale(null,{LANG:'hi_IN',LC_ALL:'fr_CA'}),'fr')
  assert.equal(preference('- id: theme\n  config:\n    preference: dark\n- id: locale\n  config:\n    preference: "es-MX"'),'es-MX')
  assert.equal(preference('locale:\n  preference: hi-IN'),'hi-IN')
  assert.equal(preference('- id: locale\n- id: theme\n  config:\n    preference: dark'),undefined)
})
test('locale ignores preferences nested under unrelated namespaces',()=>{
  assert.equal(preference('- id: locale\n  "config": # language\n    preference: es'),'es')
  assert.equal(preference('locale:\n  theme:\n    preference: fr\n  preference: ko'),'ko')
  assert.equal(preference('- id: locale\n  config:\n    theme:\n      preference: fr\n    preference: ko'),'ko')
  assert.equal(preference('- id: locale\n  config:\n    other: true\n  theme:\n    preference: fr'),undefined)
})

test('numeric region in DSH profile takes precedence over environment language',t=>{
  const dir=mkdtempSync(join(tmpdir(),'blindspot-locale-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for(const tag of ['es-419','es_419']){
    writeFileSync(join(dir,'cordis.patch.yml'),'- id: locale\n  config:\n    preference: "'+tag+'"\n')
    assert.equal(resolveLocale(null,{DSH_PROFILE_DIR:dir,LANG:'ko'}),'es')
  }
})

const filename=l=>l==='en'?'README.md':'README.'+l+'.md'
for(const lang of languages) test(lang+' README, CLI, matching, exclusions and budget',()=>{
  const t=translate(lang)
  const doc=readFileSync(new URL('../'+filename(lang),import.meta.url),'utf8')
  for(const other of languages) assert(doc.includes(']('+filename(other)+')'))
  for(const key of Object.keys(translate('en'))){
    if(key==='meta'){
      assert.equal(t.meta.title,'Blindspot')
      assert(t.meta.description.trim())
    }else assert(t[key]?.trim(),key)
  }
  const example=doc.match(/--task "([^"]+)"/)[1]
  const [lookup,stale,preview,negative]=tasks[lang]
  for(const [task,id] of [[lookup,'missing'],[stale,'stale'],[example,'atomic']]){
    const {selected}=planTask(task,undefined,lang)
    assert.deepEqual(selected.map(r=>r.id),[id],task)
    const output=render(selected,lang)
    assert(output.includes(t.title))
    assert(output.includes(t[selected[0].instruction]))
    if(task===example){
      const cli=fileURLToPath(new URL('../tools/rules.mjs',import.meta.url))
      assert.equal(execFileSync(process.execPath,[cli,'--lang',lang,'--task',task],{encoding:'utf8'}),output)
    }
  }
  const result=planTask(preview,undefined,lang)
  assert.equal(result.selected.length,0)
  assert.equal(result.excluded[0].detail,t.previewOnly)
  assert.deepEqual(planTask(negative,undefined,lang).selected,[])
  for(const a of orderedRules()) for(const b of orderedRules()){
    if(a.id!==b.id) assert([...render([a,b],lang)].length<=MAX_CHARS,a.id+' '+b.id)
  }
})

test('locale plugin name and id share the same list item configuration',t=>{
  const dir=mkdtempSync(join(tmpdir(),'blindspot-profile-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for(const id of ['locale','client-language']){
    const yaml=['- id: '+id,'  name: "@deepseek-ai/dsh-client-locale"',
      '  config:','    preference: ko-KR'].join('\r\n')
    writeFileSync(join(dir,'cordis.patch.yml'),yaml)
    assert.equal(resolveLocale(null,{DSH_PROFILE_DIR:dir,LANG:'fr_FR'}),'ko')
    assert.equal(preference(yaml.replace('  config:', '- id: theme\n  config:')),undefined)
  }
  assert.equal(preference('  - name: locale\n    id: locale\n    config:\n      preference: hi'),'hi')
})
