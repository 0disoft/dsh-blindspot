import core from '../rules/core.json' with { type: 'json' }
import {render} from './render.mjs'
import {translate} from './i18n.mjs'

const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
const patterns = Object.entries(core.signals).map(([key,terms]) => [
  key, terms.map(term => {
    const literal = normalize(term).replace(/[.*+?^$()|[\]\\]/g,'\\$&')
    // 저장소 names a repository or store and does not imply a save.
    if (key==='effect' && literal==='저장') return /저장(?!소)/u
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

export function selectRules(signals, catalog=core, locale='ko') {
  if (!Array.isArray(signals)) throw new TypeError('expected an array of signals')
  const seen=new Set(signals)
  for (const name of seen) {
    if (typeof name!=='string' || !Object.hasOwn(catalog.signals,name))
      throw new Error(translate(locale).unknown+' ('+String(name)+')')
  }
  return decide([seen],catalog,locale).selected
}

const write=/(저장(?!소)|기록|갱신|수정|삽입|추가|삭제|변경|동기화|쓰기|업데이트|이체|保存|写入|更新|删除|插入|सहेज|लिख|अपडेट|हटाएँ|guardar?|actualiza|escrib|insertar|enregistr|écri|mettre à jour|mets à jour|modifi|\b(?:insert|update|write|save|delete|commit|transfer)\b)/u
const negative=/(?:삭제|저장|기록|갱신|쓰기|변경|덮어쓰기|정리|수정|동기화|재시도|재할당)(?:을|를)?\s*(?:하?지\s*(?:마|말|않)|금지|없이|제외)|\b(?:do not|don't|never|without)\s+(?:delete|update|write|save|retry|sync|overwrite|deleting|writing|saving)\b/gu
const localNegative=/不(?:要|应)?(?:删除|保存|重试|更新|覆盖)|禁止(?:删除|保存|更新)|(?:हटाएँ|हटाना|हटाओ|सहेजें|सहेजो|लिखें) मत|(?:न|मत) (?:हटाएँ|हटाओ|सहेजें|सहेजो|लिखें)|\b(?:no |sin )(?:borr\w*|elimin\w*|guard\w*|actualiz\w*)|\bne (?:pas )?(?:supprim\w*|enregistr\w*|modifi\w*)(?: pas)?/gu
const metrics=/(?:횟수|지연\s*시간|통계|차트|평균|latency|retry count|statistics|统计|आँकड़े|estadísticas|statistiques)/u
const stateChange=/(?:재할당|순서 역전|응답|완료 처리|결과 반영|reclaim|late response|out.of.order|重新分配|响应|फिर से सौंप|reasigna|réaffect)/u

// Carry only the preceding clause for explicit continuations. A worker may be
// described separately from its delayed response, as in the kiln contract.
function contexts(task) {
  const chunks=proseOf(task).split(/[\r\n;。！？।]+|[.!?]+(?=\s|$)|,\s*(?=하지만|별도로|반면|separately\b|but\b)/iu)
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
    const allowed=text.replace(negative,' ').replace(localNegative,' ')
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
function decide(groups,catalog,locale) {
  const t=translate(locale)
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
      else if([...render([...selected,rule],locale)].length>MAX_CHARS) reason='length'
    }
    if(reason) excluded.push({id:rule.id,reason,detail:t[reason==='preview'?'previewOnly':reason]??reason})
    else selected.push(rule)
  }
  return {selected,excluded}
}

export function planTask(task,catalog=core,locale='ko') {
  return decide(contexts(task),catalog,locale)
}
