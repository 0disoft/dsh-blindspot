import { readFileSync } from 'node:fs'
import {review, validate, aggregate, kinds} from './index.mjs'
const rows=readFileSync(new URL('../evidence/events.jsonl',import.meta.url),'utf8')
  .trim().split('\n').map(line=>JSON.parse(line))
validate(rows)
const [mode,value]=process.argv.slice(2)
if (mode==='--ledger') {
  console.log('# 1회차 사건 목록\n')
  console.log('상태와 검증은 기존 단계 보고의 요약이다. ● 표시는 v0.1에서 최초 태그 실패를 직접 재현한 사건이다. 경로는 대표 파일 하나만 표시한다.\n')
  for(const p of review.projects) {
    console.log('## '+p.name+'\n')
    console.log(p.baseline.slice(0,8)+' → '+p.end.slice(0,8)+'\n')
    for(const s of p.stages) {
      console.log('### S'+s.stage+' · '+kinds[s.stage-1]+' · '+s.status+'\n')
      console.log(s.check+'\n')
      for(const e of rows.filter(e=>e.project===p.name && e.stage===s.stage)) {
        const file=e.file || e.files.find(f=>!f.testPath && !f.path.endsWith('.md'))?.path || e.files[0].path
        console.log('- '+e.id+(e.replay?' ●':'')+' · '+(e.sha?.slice(0,8) || '원복')+' · '+e.cause+' · `'+file+'` — '+e.subject)
      }
      if(s.items.length && (p!==review.projects.at(-1) || s.stage!==6)) console.log('')
    }
  }
} else if (mode==='--limits') {
  for(const p of review.projects) for(const s of p.stages)
    if(s.status!=='completed') console.log(p.name,'S'+s.stage,s.status,s.check)
} else if (mode==='--cause' || mode==='--id' || mode==='--replay') {
  const result=rows.filter(e=>mode==='--replay'?e.replay:e[mode.slice(2)]===value)
  if(!result.length) throw Error('No matching event')
  for(const e of result) console.log(JSON.stringify(e,null,2))
} else if(mode) {
  throw Error('report [--ledger | --limits | --replay | --cause CODE | --id ID]')
} else {
  const count=predicate=>rows.filter(predicate).length
  console.log('회차 1 · 10개 프로젝트 / 60개 보고 /',count(e=>e.sha),'커밋 /',count(e=>!e.sha),'무커밋 사건')
  for(const k of kinds) console.log(k,count(e=>e.kind===k))
  for(const s of ['test-paths-only','no-prior-change','needs-review'])
    console.log(s,count(e=>e.source===s))
  console.log('분류 | 프로젝트 수 | 수정 전후 재현 프로젝트 수 | 사건 ID')
  for(const [code,g] of aggregate(rows))
    console.log(code,review.labels[code],'|',g.projects.size,'|',g.confirmed.size,'|',g.ids.join(' '))
}
