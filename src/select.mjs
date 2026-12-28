import core from '../rules/core.json' with { type: 'json' }
import {render} from './render.mjs'
import {translate} from './i18n.mjs'

/** @typedef {(typeof core.rules)[number] & {conflicts?: string[]}} Rule */
/** @typedef {ReturnType<typeof translate>} Messages */

/** @param {string} s */
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
/** @param {string} term */
const escapeTerm = term => normalize(term).replace(/[.*+?^$()|[\]\\]/g,'\\$&')
// Scan once per signal. Keep each literal's original boundary semantics.
/** @param {string} key @param {string[]} terms */
function compile(key,terms){
  const alternatives=terms.map(term=>{
    const literal=escapeTerm(term)
    if(key==='effect'&&literal==='저장')return '저장(?!소)'
    const left=/^[a-z]/.test(literal)?'(?<![a-z0-9_])':''
    const right=/[a-z]$/.test(literal)?'(?![a-z0-9_])':''
    return left+literal+right
  })
  return new RegExp(alternatives.join('|'),'u')
}
/** @type {[string,RegExp][]} */
const patterns=Object.entries(core.signals).map(([key,terms])=>[key,compile(key,terms)])

const inlineCode=/(?<!`)(?:(`{3,})(?!`)[\s\S]*?(?<!`)\1`*|(`{1,2})(?!`)[\s\S]*?(?<!`)\2(?!`))/gu

// Keep fenced examples out of both signal detection and the per-clause budget.
/** @param {string} task */
function withoutCode(task){
  if(!task.includes('~~~')&&!task.includes('```'))return task
  const prose=[]
  // Match multiline inline examples before their closing line can open a fence.
  // Short inline quotes must not pair with template strings inside a block.
  const token=/^ {0,3}(?:(~{3,})[^\r\n]*|(`{3,})[^`\r\n]*$)|(?<!`)(`{3,})(?!`)[\s\S]*?(?<!`)\3`*/gmu
  const closing=/^ {0,3}(~{3,}|`{3,})[^\S\r\n]*$/gm
  let start=0,match
  while((match=token.exec(task))){
    prose.push(task.slice(start,match.index))
    const marker=match[1]??match[2]
    if(marker){
      closing.lastIndex=token.lastIndex
      let end
      do{end=closing.exec(task)}while(end&&!end[1].startsWith(marker))
      if(!end)return prose.join(' ')
      token.lastIndex=closing.lastIndex
    }
    start=token.lastIndex
  }
  prose.push(task.slice(start))
  return prose.join(' ')
}

/** @param {string} task */
function proseOf(task) {
  if (typeof task !== 'string') throw new TypeError('task must be text')
  const text=withoutCode(task).replace(inlineCode,' ')
  if(!/[\\/]/u.test(text)) return text
  // These sentence boundaries need no surrounding whitespace, even next to a path.
  return text.replace(/(?<![^\s；。！？।])[^\s；。！？।\\/]*[\\/][^\s；。！？।]*/gu,
    word=>' '+(word.match(/[.,!?;]$/u)?.[0]??''))
}

/** @param {string} text */
function signalsOf(text) {
  const found=[]
  for(const [key,pattern] of patterns) if(pattern.test(text)) found.push(key)
  return found
}

/** @param {string} task */
export function detectSignals(task) {
  return signalsOf(normalize(proseOf(task)))
}

/** @returns {Rule[]} */
export function orderedRules(catalog=core) {
  return catalog.rules.filter(r=>r.status==='approved')
    .sort((a,b)=>a.priority-b.priority || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0))
}

/** @param {string[]} signals */
export function selectRules(signals, catalog=core, locale='ko') {
  if (!Array.isArray(signals)) throw new TypeError('expected an array of signals')
  const seen=new Set(signals)
  for (const name of seen) {
    if (typeof name!=='string' || !Object.hasOwn(catalog.signals,name))
      throw new Error(translate(locale).unknown+' ('+String(name)+')')
  }
  return decide([seen],catalog,locale).selected
}

// Literal vocabulary lives in core.json. Boundaries, particles and scope
// depend on the surrounding grammar and stay in the selector.
const words=Object.fromEntries(Object.entries(core.vocabulary).map(([key,list])=>
  [key,'(?:'+list.map(escapeTerm).join('|')+')']))
const write=new RegExp(String.raw`저장(?!소)|${words.write}|\b${words.writeWords}\b`,'u')
const negativeKoSuffix=String.raw`(?:을|를)?\s*(?:하?지\s*(?:마|말|않)|금지|없이|제외)`
const negativeEnPrefix=String.raw`\b(?:do not|don['’]t|never|without)\s+`
const negative=new RegExp(String.raw`${words.negativeKo}${negativeKoSuffix}|${negativeEnPrefix}${words.negativeEn}\b`,'gu')
const localNegative=new RegExp([
  String.raw`不(?:要|应)?${words.negativeZh}|禁止(?:删除|保存|更新)`,
  String.raw`${words.negativeHi} मत|(?:न|मत) ${words.negativeHi}`,
  String.raw`\b(?:no |sin )${words.negativeEs}\w*`,
  String.raw`\bne (?:pas )?${words.negativeFr}\w*(?: pas)?`
].join('|'),'gu')
const metrics=new RegExp(String.raw`지연\s*시간|${words.metric}`,'u')
const stateChange=new RegExp('out.of.order|'+words.stateChange,'u')

export const taskVariants=Object.freeze([
  Object.freeze({id:'persist',from:'uiEffect',to:'storeTransfer',instruction:'persistTransferText'}),
  Object.freeze({id:'atomic',from:'coupled',to:'rollbackTest',instruction:'atomicTestText'})
])
const actionSignals=['textSlice','uiEffect',...taskVariants.map(v=>v.to)]

// Remove only the denied action. A second action may still use the same
// subject, as in "do not highlight the name but truncate it".
const variantTerms='(?:'+taskVariants.flatMap(v=>core.signals[v.to]).map(escapeTerm).join('|')+')'
const deniedActions=[
  /\b(?:do not|never|don['’]t) (?:add|write|run) (?:a |the )?rollback tests?\b|롤백 (?:회귀 )?테스트(?:를)?\s*(?:추가|작성|실행)하지\s*(?:마|말|않)/gu,
  new RegExp(String.raw`(?:${negativeEnPrefix}|不要|禁止|不|\bno |\bsin |\bne pas |\bpas de )${variantTerms}|${variantTerms}(?:${negativeKoSuffix}|\s+(?:न|मत)\s)`,'gu'),
  new RegExp(String.raw`(?:강조|하이라이트|잘라내|자르|잘라|길이 제한|접미사|성공 표시|성공 안내|구매|토스트|잔액|낙관적 업데이트)${negativeKoSuffix}`,'gu'),
  new RegExp(String.raw`${negativeEnPrefix}(?:highlight(?:ing)?|truncat(?:e|ing)|(?:add|append) (?:a )?suffix|show(?:ing)? (?:a )?success(?: toast)?|(?:update|change) (?:the )?balance|purchase)\b`,'gu'),
  /(?:不(?:要|应)?|禁止)\s*(?:高亮|截断|截取|显示成功|成功提示|购买|更新余额)/gu,
  /(?:हाइलाइट|छाँटें|सफलता|खरीद)\s+(?:न|मत)(?=\s|$)(?:\s+(?:करें|दिखाएँ))?|(?<!\S)(?:न|मत)\s+(?:हाइलाइट|छाँटें|सफलता दिखाएँ)/gu,
  /\b(?:no|sin) (?:resaltar?|truncar?|mostrar éxito|comprar|actualizar el saldo)\b/gu,
  /\bne (?:pas )?(?:surlign\w*|tronqu\w*|affich\w* (?:pas )?un succès|modifier le solde)(?: pas)?/gu
]
const readOnly=/(?:읽기만|조회만|보기만|읽어만)|\b(?:only (?:read|view|check)|read only|read\b[^,;]{0,60} only)\b|只(?:读取|查看|查询)|(?:केवल|सिर्फ़?) पढ़ें|\bs[oó]lo (?:leer|consultar|ver)\b|\b(?:lire uniquement|uniquement lire|seulement lire)\b/u

/** @param {string} text @param {Set<string>} seen */
function actionContext(text,seen) {
  if(!actionSignals.some(key=>seen.has(key))) return
  const allowed=deniedActions.reduce((s,re)=>s.replace(re,' '),text)
  if(allowed!==text){
    const remaining=new Set(signalsOf(allowed))
    for(const key of actionSignals) if(seen.has(key)&&!remaining.has(key)) seen.add('denied:'+key)
  }
  if(readOnly.test(text)&&!write.test(allowed)) seen.add('readOnlyAction')
}

// Carry only the preceding clause for explicit continuations. A worker may be
// described separately from its delayed response, as in the kiln contract.
/** @param {string} task */
function contexts(task) {
  // A punctuation run either ends a clause as a whole or stays in it. Never retry its suffixes.
  const chunks=proseOf(task).split(/[\r\n;；。！？।]+|(?<![.!?])[.!?]+(?=\s|$)|,\s*(?=하지만|별도로|반면|separately\b|but\b)/iu)
  const result=[]
  let previous='', asyncWindow=0
  for(const chunk of chunks){
    const clause=normalize(chunk)
    if(!clause) continue
    if(/^(별도|다른|separately\b)/u.test(clause)) asyncWindow=0
    const linked=/^(?:그 결과|이를 기반|이 결과|그 다음|이어서|then\b|using (?:these|those) results\b)/u.test(clause)
    const text=linked ? previous+' '+clause : clause
    previous=clause
    const carriesAsync=asyncWindow>0
    if(carriesAsync) asyncWindow--
    const signals=signalsOf(text)
    if(!signals.length) continue
    const seen=new Set(signals)
    actionContext(text,seen)
    if(seen.has('asyncState')) asyncWindow=seen.has('irrelevant')||seen.has('independent') ? 0 : 3
    else if(carriesAsync&&seen.has('ordering')&&stateChange.test(text)) seen.add('asyncState')
    if(seen.has('effect')||seen.has('ordering')||seen.has('coupled')){
      const allowed=text.replace(negative,' ').replace(localNegative,' ')
      if(text!==allowed){
        const after=signalsOf(allowed)
        if(!after.includes('effect')) seen.add('noEffect')
        if(!after.includes('ordering')) seen.add('noOrder')
      }
      if(seen.has('coupled')&&!write.test(allowed)) seen.add('noWrite')
      if(seen.has('ordering')&&metrics.test(text)&&!stateChange.test(text.replace(/응답\s*지연\s*시간/gu,' '))) seen.add('metric')
    }
    result.push(seen)
  }
  return result
}

/** @param {Rule} rule @param {ReadonlySet<string>} seen */
function veto(rule,seen) {
  const explicit=rule.exclude.find(k=>seen.has(k))
  if(explicit) return explicit
  if(rule.require.some(key=>seen.has('denied:'+key))) return 'negated'
  if(seen.has('readOnlyAction')&&rule.require.some(key=>actionSignals.includes(key))) return 'preview'
  if(rule.require.includes('effect')&&seen.has('noEffect')) return 'negated'
  if(rule.require.includes('coupled')&&seen.has('noWrite')) return 'noWrite'
  if(rule.require.includes('ordering')){
    if(seen.has('noOrder')) return 'negated'
    if(seen.has('metric')) return 'metric'
  }
}

// A more specific task keeps the parent setting, exclusions and priority.
/** @param {Rule} base */
function taskVariant(base){
  const variant=taskVariants.find(v=>v.id===base.id)
  if(!variant || !base.require.includes(variant.from)) return
  const {from,to,instruction}=variant
  return {...base,require:base.require.map(k=>k===from?to:k),instruction}
}

export const MAX_CHARS=256
/** @param {Set<string>[]} groups @param {typeof core} catalog @param {string} locale @param {ReadonlySet<string>} [excludedIds] */
function decide(groups,catalog,locale,excludedIds) {
  /** @type {Readonly<Partial<Record<string,Messages[keyof Messages]>>>} */
  const t=translate(locale)
  /** @type {Rule[]} */
  const candidates=[]
  /** @type {Rule[]} */
  const selected=[]
  const excluded=[]
  for(const base of orderedRules(catalog)){
    let rule=base
    const variant=taskVariant(base)
    let reason, relevant=false
    for(const group of groups){
      if(variant && variant.require.every(k=>group.has(k))){
        relevant=true
        reason=veto(variant,group)
        if(!reason){rule=variant;break}
      }
      if(!base.require.every(k=>group.has(k))) continue
      relevant=true
      reason=veto(rule,group)
      if(!reason) break
    }
    if(!relevant) continue
    if(excludedIds?.has(rule.id)) reason='session'
    if(!reason){
      if(candidates.some(r=>r.instruction===rule.instruction||r.id===rule.id)) reason='duplicate'
      else if(candidates.some(r=>r.conflicts?.includes(rule.id)||rule.conflicts?.includes(r.id))) reason='conflict'
    }
    // Only prompt rendering spends the two-rule and character budgets.
    if(!reason){
      candidates.push(rule)
      if(selected.length>=2) reason='limit'
      else if([...render([...selected,rule],locale)].length>MAX_CHARS) reason='length'
    }
    if(reason) excluded.push({id:rule.id,reason,detail:t[reason==='preview'?'previewOnly':reason]??reason})
    else selected.push(rule)
  }
  return {selected,excluded,candidates}
}

/** @param {string} task @param {ReadonlySet<string>} [excludedIds] */
export function planRequest(task,catalog=core,locale='ko',excludedIds) {
  return decide(contexts(task),catalog,locale,excludedIds)
}

/** @param {string} task @param {ReadonlySet<string>} [excludedIds] */
export function planTask(task,catalog=core,locale='ko',excludedIds) {
  const {selected,excluded}=planRequest(task,catalog,locale,excludedIds)
  return {selected,excluded}
}
