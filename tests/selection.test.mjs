import test from 'node:test'
import {translate} from '../src/i18n.mjs'
import assert from 'node:assert/strict'
import core from '../rules/core.json' with {type:'json'}
import cases from '../bench/scenarios.json' with {type:'json'}
import {MAX_CHARS,detectSignals,planTask,planRequest} from '../src/select.mjs'
import {render} from '../src/render.mjs'

const ids=t=>planTask(t).selected.map(r=>r.id)

test('English negation covers both apostrophes without suppressing a later request',()=>{
  for(const prefix of ["Don't",'Don’t','Do not']){
    assert.deepEqual(ids(prefix+' delete after scan'),[])
    assert.deepEqual(ids(prefix+' update two tables in SQLite'),[])
    assert.deepEqual(ids(prefix+' delete after scan. Scan and delete old files.'),['missing'])
  }
})

test('explicit negation suppresses each English database write and worker reclaim',()=>{
  for(const verb of core.vocabulary.writeWords){
    const task=verb+' two tables in SQLite'
    assert.deepEqual(ids(task),['atomic'],task)
    assert.deepEqual(ids('Do not '+task),[],task)
  }
  assert.deepEqual(ids('Do not reclaim the worker job'),[])
  assert.deepEqual(ids('Do not reclaim the worker job. Reclaim another worker job.'),['stale'])
  assert.deepEqual(ids('Do not insert but update two tables in SQLite'),['atomic'])
})

test('path removal preserves punctuation separating independent requests',()=>{
  for(const path of ['src/main.js','C:\\src\\main.js']){
    for(const separator of ['.',';','；','?','!','。','！','？','।']){
      assert.deepEqual(ids('Scan '+path+separator+' Delete unrelated logs'),[],separator)
    }
    assert.deepEqual(ids('Scan '+path+', but delete unrelated logs'),[])
    assert.deepEqual(ids('Scan '+path+' and delete missing rows'),['missing'])
    assert.deepEqual(ids('Scan '+path+'. Then delete missing rows'),['missing'])
  }
})

test('paths cannot consume adjacent clauses written without spaces',()=>{
  const task='扫描并删除文件'
  for(const path of ['src/app.js','C:\\src\\app.js','https://example.org/worker/retry']){
    for(const mark of ['。','；','！','？','।']){
      for(const text of [path+mark+task,task+mark+path]){
        assert.deepEqual(detectSignals(text),detectSignals(task),text)
        assert.deepEqual(planRequest(text),planRequest(task),text)
      }
      assert.deepEqual(ids('扫描'+mark+path+mark+'删除文件'),[])
    }
  }
})

test('fullwidth semicolons isolate independent Chinese requests before rule selection',()=>{
  assert.deepEqual(ids('只读预览；扫描并删除文件'),['missing'])
  assert.deepEqual(planRequest('只读预览；扫描并删除文件'),planRequest('只读预览;扫描并删除文件'))
  assert.deepEqual(planRequest('查询商品；删除缓存').candidates,[])
})

test('long progress runs split clauses only before whitespace or end of input',()=>{
  for(const run of ['.'.repeat(16000),'!?..'.repeat(4000)]){
    assert.deepEqual(ids('Scan'+run+'delete files'),['missing'])
    assert.deepEqual(ids('Scan'+run+' delete files'),[])
    assert.deepEqual(ids('Scan'+run+'\ndelete files'),[])
    assert.deepEqual(ids('Scan'+run+' Then delete files'),['missing'])
    assert.deepEqual(planRequest('Scan and delete files.\n[build] '+run+'done\nReclaim the worker job.'),
      planRequest('Scan and delete files.\n[build] done\nReclaim the worker job.'))
  }
})

test('only matching backtick runs close quoted code',()=>{
  for(const code of ['``scan and delete``','``scan `dir` and delete``','```js\nscan and delete\n```','```js\nscan and delete\n````','````\n```\nscan and delete\n```\n````']){
    assert.deepEqual(ids('Translate '+code),[],code)
    assert.deepEqual(ids('Translate '+code+'. Update two tables in SQLite.'),['atomic'],code)
  }
  assert.deepEqual(ids('Scan `a` and delete `b`'),['missing'])
})

test('backticks inside a fenced string cannot expose example instructions',()=>{
  const request='Update two tables in SQLite. Reclaim the worker job.'
  for(const marker of ['```','````']){
    const block=[marker+'js','const example = "'+marker+'";','// Scan and delete files',marker+'  '].join('\r\n')
    assert.deepEqual(detectSignals(block),[])
    for(const prefix of ['', '~~~js\n~~~\n']){
      assert.deepEqual(planRequest(prefix+block+'\n'+request),planRequest(request))
      assert.deepEqual(ids(prefix+block+'\n'+request),['atomic','stale'])
    }
  }
})

test('a second fence cannot swallow requests after a multiline inline example',()=>{
  const request='Update two tables in SQLite. Reclaim the worker job.'
  const unmatched=['An unmatched ` character.', '```js','const t = `hello`;','// Scan and delete files','```',request]
  assert.deepEqual(planRequest(unmatched.join('\n')),planRequest(request))
  for(const newline of ['\n','\r\n']){
    const example=['Translate ```js','Scan and delete files','  ```'].join(newline)
    for(const marker of ['```','````','~~~']){
      const block=[marker+'js','Truncate a Unicode filename.',marker].join(newline)
      const text=[example,request,block].join(newline)
      assert.deepEqual(detectSignals(text),detectSignals(request))
      assert.deepEqual(planRequest(text),planRequest(request))
    }
  }
})

test('unfinished backtick fences cannot displace prose rules or start diagnostics',()=>{
  const request='Update two tables in SQLite. Reclaim the worker job.'
  for(const marker of ['```','  ````js']){
    const example=marker+'\r\n// Scan and delete files'
    assert.deepEqual(detectSignals(example),[])
    assert.deepEqual(planRequest(request+'\n'+example),planRequest(request))
    assert.deepEqual(planRequest('Translate ```code```. '+request+'\n'+example),planRequest(request))
  }
  assert.deepEqual(ids('Translate ```js\nScan and delete files\n  ```\n'+request),['atomic','stale'])
})

test('tilde examples cannot consume a reminder or trigger a diagnostic',()=>{
  const task='Update two tables in SQLite. Reclaim the worker job.'
  for(const code of [
    '~~~js\n// Scan and delete files\n~~~',
    '  ~~~~js\r\n~~~\r\nScan and delete files\r\n  ~~~~~  ',
    '~~~js\n```\nScan and delete files\n```\n~~~',
    '```js\n~~~\nScan and delete files\n```',
    '~~~js\nTruncate a Unicode filename.\n~~~'
  ]){
    assert.deepEqual(detectSignals(code),[])
    assert.deepEqual(planRequest(code+'\n'+task),planRequest(task))
    assert.deepEqual(ids(code+'\n'+task),['atomic','stale'])
  }
  assert.deepEqual(ids(task+'\n~~~js\nScan and delete files'),['atomic','stale'])
  assert.deepEqual(ids('Keep ~~~ inline. Scan and delete files.'),['missing'])
})

const intents={
  ko:['검색 결과를 강조해','검색 결과를 강조하지 마','강조하지 말고 이름은 잘라줘','로컬 저장소의 잔액을 읽기만 해','로컬 저장소에 성공 표시하지 마','로컬 저장소에서 성공 표시하지 말고 잔액을 갱신해'],
  en:['Highlight search results','Do not highlight search results','Do not highlight the name but truncate it','Only read the balance in local storage','Do not show success for local storage','Do not show success for local storage but update the balance'],
  'zh-Hans':['高亮搜索结果','不要高亮搜索结果','不要高亮名称，但要截断名称','只读取本地存储的余额','本地存储不要显示成功','本地存储不要显示成功，但要更新余额'],
  hi:['खोज परिणाम हाइलाइट करें','खोज परिणाम हाइलाइट न करें','नाम हाइलाइट न करें लेकिन नाम छाँटें','स्थानीय संग्रह में शेष राशि केवल पढ़ें','स्थानीय संग्रह में सफलता मत दिखाएँ','स्थानीय संग्रह में सफलता मत दिखाएँ लेकिन शेष राशि बदलें'],
  es:['Resaltar los resultados de búsqueda','No resaltar los resultados de búsqueda','No resaltar el nombre pero truncar el nombre','Solo leer el saldo del almacenamiento local','No mostrar éxito en almacenamiento local','No mostrar éxito en almacenamiento local pero actualizar el saldo'],
  fr:['Surligner les résultats de recherche','Ne pas surligner les résultats de recherche','Ne pas surligner le nom mais tronquer le nom','Lire uniquement le solde du stockage local','Ne pas afficher un succès pour le stockage local','Ne pas afficher un succès pour le stockage local mais modifier le solde']
}
for(const [lang,tasks] of Object.entries(intents)) {
  const expected=[['text'],[],['text'],[],[],['persist']]
  tasks.forEach((task,i)=>test(lang+' intent: '+task,()=>{
    const plan=planTask(task,undefined,lang)
    assert.deepEqual(plan.selected.map(r=>r.id),expected[i])
    if(!expected[i].length) assert.equal(plan.excluded[0]?.reason,i===3?'preview':'negated')
  }))
}

test('30 diagnostic prompts and exclusion cases',()=>{
  for(const {task,expected} of cases){
    assert.deepEqual(ids(task),expected,task)
    assert([...render(planTask(task).selected)].length<=MAX_CHARS)
  }
})
test('explicit continuations do not join unrelated tasks or propagate forever',()=>{
  assert.deepEqual(ids('Scan the inventory. Then delete missing rows.'),['missing'])
  assert.deepEqual(ids('워커 설명만 추가. 재할당 완료 처리'),[])
  assert.deepEqual(ids('작업 큐 설계. 다른 화면. 이전 시도 응답 처리'),[])
  assert.deepEqual(ids('워커 화면. a. b. c. 이전 시도 응답 처리'),[])
  assert.deepEqual(ids('DB에 두 테이블을 저장해, 하지만 별도 모듈은 미리보기만 만들어'),['atomic'])
  assert.deepEqual(ids('조회하고 삭제하지 말고 저장해. 워커 재할당 처리.'),['missing','stale'])
  assert.deepEqual(ids('파일 조회.\n`삭제`'),[])
})
test('negative intent, read-only and unsupported activities remain silent',()=>{
  for (const task of [
    'Only read the name length limit','로컬 저장소 잔액 조회만 해',
    '검색 결과를 강조하지 마. 로컬 저장소의 잔액을 읽기만 해',
    'Never delete files after a scan', 'DB 두 테이블을 조인해', '워커 재시도하지 마',
    'Compare two tables in SQLite', 'worker retry count chart',
    '원격 목록 조회 후 삭제 금지', 'DB의 두 테이블을 외부 결제와 함께 갱신해'
  ]) assert.deepEqual(ids(task),[],task)
})
test('a single denied clause cannot veto an independent match',()=>{
  assert.deepEqual(ids('검색 결과를 강조하지 마. 로컬 저장소에 구매 결과를 저장해'),['persist'])
  assert.deepEqual(ids('Only read the balance in local storage. Highlight search results.'),['text'])
  const result=planTask('DB 두 테이블 읽기 전용 조회. SQLite에 두 테이블을 갱신해.')
  assert.deepEqual(result.selected.map(r=>r.id),['atomic'])
  assert.deepEqual(result.excluded,[])
})
test('explain conflicts, duplicate instructions and overflow in priority order',()=>{
  const [first,second,third]=core.rules
  const task='조회 후 삭제. DB에 두 테이블 갱신. 작업 큐 재할당'
  const trial=rules=>planTask(task,{...core,rules})
  for(const rules of [
    [{...first,conflicts:['atomic']},second,third],
    [third,{...second,conflicts:['missing']},first]
  ]){
    const plan=trial(rules)
    assert.deepEqual(plan.selected.map(r=>r.id),['missing','stale'])
    assert.equal(plan.excluded[0].reason,'conflict')
  }
  assert.equal(trial([first,{...second,instruction:first.instruction}]).excluded[0].reason,'duplicate')
  assert.equal(planTask(task).excluded[0].reason,'limit')
  const messages=translate('ko')
  let long
  try{
    messages.testLongText='🚀'.repeat(MAX_CHARS)
    long=trial([{...first,instruction:'testLongText'},second,third])
  }finally{delete messages.testLongText}
  assert.equal(long.excluded[0].reason,'length')
  assert.deepEqual(long.selected,[second,third])
  assert.deepEqual(trial(core.rules.filter(r=>r.id!=='missing')).selected,[second,third])
})
test('the returned plan never retains task text or unknown code fragments',()=>{
  const secret='private-example-canary'
  const plan=planTask('조회 후 삭제. DB 두 테이블 읽기 전용 '+secret)
  assert.equal(plan.excluded[0].reason,'preview')
  assert(!JSON.stringify(plan).includes(secret))
})
