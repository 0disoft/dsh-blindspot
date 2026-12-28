import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import tasks from './tasks.json' with {type:'json'}
import manifest from '../../rules/manifest.json' with {type:'json'}
import {orderedRules,planTask} from '../../src/select.mjs'
import {render} from '../../src/render.mjs'
import {settings,fingerprint} from '../plan.mjs'

// Keep the static arm scoped to the original five targets. Dynamic selection uses all rules.
export const rules=orderedRules().filter(r=>tasks.some(t=>t.target&&t.rule===r.id))
export const language='ko'
const directions='Node.js 단일 ES 모듈로 동기 함수 solve를 이름으로 export해. import, 외부 의존성, 콘솔 출력 없이 구현해. 도구를 사용하지 말고 설명과 코드 펜스 없이 코드만 답해. 명시적으로 변경할 인수 외에는 입력을 바꾸지 마.'
export function schedule(){
  const slots=[]
  for(const r of rules) for(const target of [true,false])
    assert.equal(tasks.filter(t=>t.rule===r.id&&t.target===target).length,1)
  assert.equal(new Set(tasks.map(t=>t.key)).size,10)
  for(let round=0;round<3;round++) for(const [index,t] of tasks.entries()){
    const prompt=t.text+'\n\n'+directions
    for(const arm of ['ABC','BCA','CAB'][(index+round)%3]){
      const selected=arm==='B'?rules:arm==='C'?planTask(prompt,undefined,language).selected:[]
      const guidance=render(selected,language)
      slots.push({id:String(slots.length+1).padStart(2,'0'),key:t.key,repeat:round+1,
        target:t.target,rule:t.rule,arm,prompt,promptHash:fingerprint(prompt),
        ids:selected.map(r=>r.id),guidance,guidanceHash:fingerprint(guidance)})
    }
  }
  assert.equal(slots.length,90)
  return slots
}
export const plan=schedule()
export const trial={
  experiment:'flash-pilot-v2',settings,language,plugin:manifest.plugin,rules:manifest.rules,
  build:manifest.target.build,maxTokens:2048,approvedIds:rules.map(r=>r.id),
  sourceHashes:Object.fromEntries(['plan.mjs','../plan.mjs','../../rules/manifest.json','checks.mjs','../grade.mjs','../compare.mjs','probe.cjs','runner.mjs','report.mjs','host.ps1',
    '../../rules/core.json','../../src/select.mjs','../../src/host/dsh.mjs','../../src/polyfill.mjs','../../src/reviews.mjs','../../src/stale.mjs','../../src/verify.mjs','../../src/file-read.mjs','../../src/fingerprint.mjs','../../src/cost.mjs','../../src/guard.mjs','../../src/journal.mjs','../../src/journal-store.mjs','../../src/attempts.mjs','../../src/bundle.mjs','../../src/flow.mjs','../../src/candidates.mjs','../../src/hints.mjs','../../src/reuse.mjs','../../src/attribution.mjs','../../src/render.mjs','../../src/i18n.mjs','../../locale/ko.json']
    .map(path=>[path,fingerprint(readFileSync(new URL(path,import.meta.url),'utf8').replaceAll('\r\n','\n'))])),
  slots:plan.map(({prompt,guidance,...slot})=>slot)
}

export function forBatch(options){
  if(!options)return trial
  const {host,provider,reasoningEffort=null}=options
  assert(typeof host==='string'&&/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(host),'Invalid DSH version')
  assert(Object.hasOwn(manifest.observations,provider),'Unsupported provider')
  assert(reasoningEffort===null||['low','medium','high'].includes(reasoningEffort))
  const model=manifest.observations[provider]
  const environment={host,provider,model,reasoningEffort,build:null,language,plugin:manifest.plugin,rules:manifest.rules}
  return {...trial,experiment:'flash-pilot-v3',build:null,environment,
    settings:{...settings,dsh:host,model:provider+'/'+model}}
}
