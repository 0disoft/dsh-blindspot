import core from '../rules/core.json' with { type: 'json' }
import {render} from './render.mjs'

const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
const patterns = Object.entries(core.signals).map(([key,terms]) => [
  key, terms.map(term => {
    const literal = normalize(term).replace(/[.*+?^$()|[\]\\]/g,'\\$&')
    // Avoid English substring hits (e.g. async vs sync), allow Korean particles.
    return new RegExp((/^[a-z]/.test(literal) ? '(?<![a-z0-9_])' : '') +
      literal + (/[a-z]$/.test(literal) ? '(?![a-z0-9_])' : ''),'u')
  })
])

function proseOf(task) {
  if (typeof task !== 'string') throw new TypeError('task must be text')
  return task.replace(/`{3}[\s\S]*?`{3}|`[^`]*`/gu,' ')
    .replace(/\S+/gu,word=>/[\\/]/u.test(word)?' ':word)
}

function signalsOf(text) {
  return patterns.filter(([,terms])=>terms.some(term=>term.test(text))).map(([key])=>key)
}

export function detectSignals(task) {
  return signalsOf(normalize(proseOf(task)))
}

export function orderedRules(catalog=core) {
  return catalog.rules.filter(r=>r.status==='approved')
    .sort((a,b)=>a.priority-b.priority || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0))
}

export function selectRules(signals, catalog=core) {
  if (!Array.isArray(signals)) throw new TypeError('expected an array of signals')
  const seen=new Set(signals)
  for (const name of seen) {
    if (typeof name!=='string' || !Object.hasOwn(catalog.signals,name))
      throw new Error('Unknown signal: '+String(name))
  }
  return decide([seen],catalog).selected
}

const exclusions={
  irrelevant:'문서·표현만 변경',
  preview:'읽기 전용 또는 미리보기',
  distributed:'외부 서비스 또는 여러 DB에 걸친 작업',
  independent:'순서와 무관한 작업',
  noWrite:'연관된 쓰기 동작이 없음',
  negated:'요청에서 해당 동작을 제외함',
  metric:'순서 처리 없이 통계만 표시',
  conflict:'우선순위가 높은 지침과 충돌',
  duplicate:'같은 문구가 이미 선택됨',
  limit:'최대 두 개 제한',
  length:'삽입 길이 제한'
}
const write=/(저장|기록|갱신|수정|삽입|추가|삭제|변경|동기화|쓰기|업데이트|이체|\b(?:insert|update|write|save|delete|commit|transfer)\b)/u
const negative=/(?:삭제|저장|기록|갱신|쓰기|변경|덮어쓰기|정리|수정|동기화|재시도|재할당)(?:을|를)?\s*(?:하?지\s*(?:마|말|않)|금지|없이|제외)|\b(?:do not|don't|never|without)\s+(?:delete|update|write|save|retry|sync|overwrite|deleting|writing|saving)\b/gu
const metrics=/(?:횟수|지연\s*시간|통계|차트|평균|latency|retry count|statistics)/u
const stateChange=/(?:재할당|순서 역전|응답|완료 처리|결과 반영|reclaim|late response|out.of.order)/u

// Carry only the preceding clause for explicit continuations. A worker may be
// described separately from its delayed response, as in the kiln contract.
function contexts(task) {
  const chunks=proseOf(task).split(/[\r\n;。！？]+|[.!?]+(?=\s|$)|,\s*(?=하지만|별도로|반면|separately\b|but\b)/iu)
  const result=[]
  let previous='', asyncWindow=0
  for(const chunk of chunks){
    const clause=normalize(chunk)
    if(!clause) continue
    if(/^(별도|다른|separately\b)/u.test(clause)) asyncWindow=0
    const linked=/^(?:그 결과|이를 기반|이 결과|그 다음|이어서|then\b|using (?:these|those) results\b)/u.test(clause)
    const text=linked ? previous+' '+clause : clause
    previous=clause
    const seen=new Set(signalsOf(text))
    if(seen.has('asyncState')) asyncWindow=seen.has('irrelevant')||seen.has('independent') ? 0 : 3
    else if(asyncWindow>0){
      if(seen.has('ordering') && stateChange.test(text)) seen.add('asyncState')
      asyncWindow--
    }
    const allowed=text.replace(negative,' ')
    if(text!==allowed){
      const after=new Set(signalsOf(allowed))
      if(!after.has('effect')) seen.add('noEffect')
      if(!after.has('ordering')) seen.add('noOrder')
    }
    if(seen.has('coupled')&&!write.test(allowed)) seen.add('noWrite')
    if(metrics.test(text)&&!stateChange.test(text)) seen.add('metric')
    result.push(seen)
  }
  return result
}

function veto(rule,seen) {
  const explicit=rule.exclude.find(k=>seen.has(k))
  if(explicit) return explicit
  if(rule.require.includes('effect')&&seen.has('noEffect')) return 'negated'
  if(rule.require.includes('coupled')&&seen.has('noWrite')) return 'noWrite'
  if(rule.require.includes('ordering')){
    if(seen.has('noOrder')) return 'negated'
    if(seen.has('metric')) return 'metric'
  }
}

export const MAX_CHARS=256
function decide(groups,catalog) {
  const selected=[], excluded=[]
  for(const rule of orderedRules(catalog)){
    let reason, relevant=false
    for(const group of groups){
      if(!rule.require.every(k=>group.has(k))) continue
      relevant=true
      reason=veto(rule,group)
      if(!reason) break
    }
    if(!relevant) continue
    if(!reason){
      if(selected.some(r=>r.instruction===rule.instruction||r.id===rule.id)) reason='duplicate'
      else if(selected.some(r=>r.conflicts?.includes(rule.id)||rule.conflicts?.includes(r.id))) reason='conflict'
      else if(selected.length>=2) reason='limit'
      else if([...render([...selected,rule])].length>MAX_CHARS) reason='length'
    }
    if(reason) excluded.push({id:rule.id,reason,detail:exclusions[reason]??reason})
    else selected.push(rule)
  }
  return {selected,excluded}
}

export function planTask(task,catalog=core) {
  return decide(contexts(task),catalog)
}
