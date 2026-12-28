import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import core from '../rules/core.json' with {type:'json'}
import cases from '../evidence/rule-cases.json' with {type:'json'}
import third from '../evidence/round3-replay.json' with {type:'json'}
import second from '../evidence/round2-replay.json' with {type:'json'}
import {detectSignals, orderedRules, selectRules, planTask, planRequest} from '../src/select.mjs'
import {translate} from '../src/i18n.mjs'
import {render} from '../src/render.mjs'

const ids=rules=>rules.map(r=>r.id)
const choose=task=>ids(selectRules(detectSignals(task)))

test('second-round guidance respects clause boundaries and higher priorities',()=>{
  for(const id of ['text','persist']){
    const {include,exclude}=cases[id].examples
    for(const task of include) assert.deepEqual(ids(planTask(task).selected),[id],task)
    for(const task of exclude) assert.deepEqual(planTask(task).selected,[],task)
  }
  for(const task of ['Search results. Highlight the button.', '로컬 저장소 조회. 잔액 보여줘.',
    'Translate `truncate a file name`', '저장소 경로만 알려줘']){
    assert.deepEqual(planTask(task).selected,[],task)
  }
  const mixed=planTask('Scan and delete files. Update two tables in SQLite. Show success after deleting from IndexedDB.')
  assert.deepEqual(ids(mixed.selected),['missing','atomic'])
  assert(mixed.excluded.some(r=>r.id==='persist'&&r.reason==='limit'))
})
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8').replaceAll('\r\n','\n')
const events=read('../evidence/events.jsonl').trim().split('\n').map(line=>JSON.parse(line))
const cli=(...args)=>execFileSync(process.execPath,[fileURLToPath(new URL('../tools/rules.mjs',import.meta.url)),'--lang','ko',...args],{encoding:'utf8'})

test('catalog uses distinct priorities, IDs and known signals',()=>{
  for(const field of ['id','priority'])
    assert.equal(new Set(core.rules.map(r=>r[field])).size,core.rules.length)
  assert.deepEqual(ids(orderedRules()),['missing','atomic','stale','text','persist','batch','parity'])
  for(const rule of core.rules){
    assert(['approved','candidate'].includes(rule.status))
    assert(rule.require.length && rule.exclude.length && rule.instruction.trim())
    assert(rule.require.every(k=>!rule.exclude.includes(k)))
    for(const key of [...rule.require,...rule.exclude]) assert(core.signals[key]?.length)
  }
})

for(const rule of orderedRules()) {
  test(rule.id+' requires baseline failure and fixed pass in two independent projects',()=>{
    const projects=new Set()
    for(const id of cases[rule.id].evidence) {
      const event=[...events,...second,...third].find(e=>e.id===id)
      assert(event?.sha && event.cause===rule.id && event.replay?.baselineFailure)
      assert.equal(event.replay.fix,'pass')
      projects.add(event.project)
    }
    assert(projects.size>=2)
  })
  test(rule.id+' has matching and excluded tasks with genuine trigger overlap',()=>{
    const {include,exclude}=cases[rule.id].examples
    assert(new Set(include).size>=2 && new Set(exclude).size>=2)
    for(const task of include) assert.deepEqual(choose(task),[rule.id],task)
    for(const task of exclude) {
      const signals=detectSignals(task)
      assert(rule.require.every(k=>signals.includes(k)),task)
      assert.deepEqual(choose(task),[],task)
    }
  })
}

test('unknown signals fail closed and exclusions take precedence',()=>{
  assert.throws(()=>selectRules(['lookup','effect','preview-typo']),/preview-typo/)
  assert.deepEqual(ids(selectRules(['db','coupled','distributed','lookup','effect'])),['missing'])
  assert.deepEqual(choose('DB의 두 테이블을 함께 저장하는 문서만 수정'),[])
})

test('empty, path-only and unrelated inputs render no text',()=>{
  for(const task of ['', '로그인 버튼 색깔 바꿔줘','src/scan/delete.ts','async lookup',
    '도움말에 `lookup and delete` 표시', 'C:\\worker\\retry.ts','database diagram']) {
    assert.equal(render(selectRules(detectSignals(task))),'',task)
  }
  assert.equal(cli('--task','계산기 화면 추가'),'')
})

test('selection is stable, capped and independent of signal and catalog order',()=>{
  const input=['ordering','lookup','asyncState','effect','db','coupled','effect']
  const catalog=structuredClone(core)
  catalog.rules.reverse()
  assert.deepEqual(ids(selectRules(input,catalog)),['missing','atomic'])
  assert.equal(render(selectRules(input)),render(selectRules([...input].reverse(),catalog)))
  catalog.rules.find(r=>r.id==='atomic').status='candidate'
  assert.deepEqual(ids(selectRules(input,catalog)),['missing','stale'])
  assert(!ids(orderedRules(catalog)).includes('atomic'))
})

test('static and dynamic output use identical instructions without evidence or raw task data',()=>{
  const all=cli('--static')
  assert.equal(all,read('../examples/AGENTS.md.example'))
  for(const rule of orderedRules()){
    const result=cli('--signals',...rule.require)
    assert.equal(result,render([rule]))
    assert(all.includes(result.split('\n')[2]))
    assert.equal(cli('--task',cases[rule.id].examples.include[0]+' unique-secret-marker'),result)
  }
})

test('unseen English prompts and mixed case',()=>{
  assert.deepEqual(choose('FETCH current rows then DELETE missing entries'),['missing'])
  assert.deepEqual(choose('Update TWO   TABLES in PostgreSQL'),['atomic'])
  assert.deepEqual(choose('Reclaim the worker job and ignore a late response'),['stale'])
  assert.deepEqual(choose('Scan to preview a cleanup'),[])
})

test('review candidates precede prompt limits but respect exclusions, conflicts and duplicates',()=>{
  const mixed='Scan and delete files. Update two tables in SQLite. Truncate a Unicode filename.'
  const {candidates,selected,excluded}=planRequest(mixed)
  assert.deepEqual(ids(candidates),['missing','atomic','text'])
  assert.deepEqual(ids(selected),['missing','atomic'])
  assert.equal(excluded[0].reason,'limit')
  assert.deepEqual(planTask(mixed),{selected,excluded})
  const catalog=structuredClone(core)
  catalog.rules.find(r=>r.id==='text').conflicts=['atomic']
  assert.deepEqual(ids(planRequest(mixed,catalog).candidates),['missing','atomic'])
  const copy=structuredClone(core)
  copy.rules.push({...copy.rules.find(r=>r.id==='text'),id:'text2',priority:99})
  assert.deepEqual(ids(planRequest(mixed,copy).candidates),ids(candidates))
  assert.deepEqual(ids(planRequest(mixed,core,'ko',new Set(['text'])).candidates),['missing','atomic'])
  assert.deepEqual(planRequest('검색 결과를 강조하지 마').candidates,[])
})

test('overlong reminders cannot prevent local checks',t=>{
  const locale=translate('en')
  const original=locale.textText
  t.after(()=>{locale.textText=original})
  locale.textText='x'.repeat(257)
  const plan=planRequest('Truncate a Unicode filename',core,'en')
  assert.deepEqual(ids(plan.candidates),['text'])
  assert.deepEqual(plan.selected,[])
  assert.equal(plan.excluded[0].reason,'length')
})

test('late UI completions select stale across languages and respect opt-out',()=>{
  for(const [lang,task] of [
    ['ko','채팅방 전환 후 늦은 오류가 현재 방을 닫지 않게 해'],
    ['ko','문서 교체 뒤 지연된 파일 복원으로 이전 파일이 연결되지 않게 해'],
    ['en','Ignore delayed responses after switching profiles'],
    ['en','Ignore a stale save response after new edits'],
    ['zh-Hans','切换账号后忽略迟到的响应'],
    ['hi','प्रोफ़ाइल बदलने के बाद देर से आए जवाब को अनदेखा करें'],
    ['es','Ignora la respuesta tardía tras el cambio de perfil'],
    ['fr','Ignorer une réponse tardive après un changement de profil']
  ]){
    const plan=planRequest(task,core,lang)
    assert.deepEqual(ids(plan.selected),['stale'],task)
    assert.deepEqual(planRequest(task,core,lang,new Set(['stale'])).candidates,[],task)
  }
  for(const task of ['프로필 전환 버튼 색상 변경','저장 응답 지연 시간 통계','파일 복원 지연 시간 차트',
    'Profile switch. Separately handle late errors','Docs only: delayed responses after switching rooms',
    'Translate `ignore a stale save response`','Show profile switch retry count']){
    assert.deepEqual(planRequest(task).candidates,[],task)
  }
})

test('local transfers preserve the persist policy and use the transfer reminder only in scope',()=>{
  for(const [locale,task] of [
    ['ko','localStorage에서 IndexedDB로 보낼 메시지 마이그레이션'],
    ['ko','로컬 저장소에 프리셋 묶음 가져오기 구현'],
    ['en','Migrate the outbox to IndexedDB'],
    ['zh-Hans','在本地存储中批量导入预设'],
    ['es','Importación por lotes en almacenamiento local'],
    ['hi','स्थानीय स्टोरेज में बैच आयात करें'],
    ['fr','Migrer les messages vers IndexedDB']
  ]){
    const {selected}=planRequest(task,core,locale)
    assert.deepEqual(ids(selected),['persist'],task)
    assert.deepEqual(selectRules(detectSignals(task),core,locale),selected)
    assert(render(selected,locale).includes(translate(locale).persistTransferText))
    for(const other of orderedRules().filter(r=>r.id!=='persist'))
      assert([...render([other,...selected],locale)].length<=256,locale)
    assert.deepEqual(planRequest(task,core,locale,new Set(['persist'])).candidates,[])
  }
  for(const task of ['IndexedDB migration preview','Docs only: migrate localStorage','Do not migrate to IndexedDB',
    'IndexedDB 마이그레이션하지 마','로컬 저장소 일괄 저장 금지','Migrate PostgreSQL tables',
    'Read localStorage. Import a bundle.','不要迁移本地存储','No migrar a IndexedDB',
    'Ne pas migrer vers IndexedDB','IndexedDB में बैच आयात न करें']){
    assert.deepEqual(planRequest(task).candidates,[],task)
  }
  const mixed=planTask('Do not migrate IndexedDB but show success after a purchase in localStorage')
  assert.deepEqual(mixed.selected.map(r=>r.instruction),['persistText'])
  assert.deepEqual(ids(planTask('IndexedDB migration. Show success in local storage.').selected),['persist'])
})

test('rollback test requests get failure injection guidance within the atomic policy',()=>{
  for(const [lang,task] of [
    ['ko','DB 롤백 테스트를 추가해'],
    ['en','Test rollback in SQLite'],
    ['zh-Hans','数据库回滚测试'],
    ['es','Prueba de reversión en la base de datos'],
    ['fr','Test de rollback dans la base de données'],
    ['hi','डेटाबेस रोलबैक परीक्षण']
  ]){
    const {selected}=planRequest(task,core,lang)
    assert.deepEqual(ids(selected),['atomic'],task)
    assert.deepEqual(selectRules(detectSignals(task),core,lang),selected)
    assert(render(selected,lang).includes(translate(lang).atomicTestText))
    assert.deepEqual(planRequest(task,core,lang,new Set(['atomic'])).candidates,[])
    for(const other of [...orderedRules(),...planTask('Migrate localStorage').selected])
      if(other.id!=='atomic') assert([...render([other,...selected],lang)].length<=256,lang)
  }
  for(const task of ['Rollback test for a deployment','SQLite schema. Add a rollback test.',
    'DB 롤백 테스트는 문서만 수정','분산 트랜잭션 롤백 테스트','SQLite rollback test preview',
    'Do not add a rollback test for SQLite','DB 롤백 테스트를 작성하지 마','SQLite 두 테이블 조회']){
    assert.deepEqual(planRequest(task).candidates,[],task)
  }
  assert.deepEqual(ids(planTask('Test rollback in SQLite. Test rollback in PostgreSQL.').selected),['atomic'])
})

test('batch guidance needs both repeated reads and storage context within a clause',()=>{
  for(const task of cases.batch.examples.include)assert.deepEqual(ids(planTask(task).selected),['batch'],task)
  for(const task of ['SQLite에서 사용자 한 명 조회','SQL schema. Reduce duplicate reads.',
    'Calculate n + 1','IndexedDB에 일괄 저장','Update docs only: SQL N+1','Format `IndexedDB duplicate reads`']){
    assert(!ids(planRequest(task).candidates).includes('batch'),task)
  }
  assert.deepEqual(ids(planTask('Reduce SQL N+1. Avoid duplicate reads from IndexedDB.').selected),['batch'])
  assert.deepEqual(ids(planTask('IndexedDB에서 각 레이어의 이미지를 불러와').selected),['batch'])
  assert.deepEqual(ids(planTask('SQL로 사용자별 관계 조회 구현').selected),['batch'])
})

test('parity requires both paths and a common decision in one context',()=>{
  for(const task of cases.parity.examples.include)assert.deepEqual(ids(planTask(task).selected),['parity'],task)
  for(const task of [...cases.parity.examples.exclude,'미리보기에서 가격만 검사','주문 확정 시 재고 검사',
    'Validate preview. Handle execution elsewhere.','미리보기와 실행 버튼 디자인',
    'Validate preview but do not execute','실행하지 말고 미리보기에서 검증해',
    'Translate `validate preview and execution`']){
    assert.deepEqual(planRequest(task).candidates,[],task)
  }
  assert.equal(planTask('Validate preview but do not execute').excluded[0].reason,'previewOnly')
})
