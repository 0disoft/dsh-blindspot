import {translate} from './i18n.mjs'

/** @typedef {ReturnType<typeof translate>} Messages */
/** @typedef {Readonly<Partial<Record<string,Messages[keyof Messages]>>>} Dictionary */
/** @typedef {{id:string,instruction:string}} RenderRule */

/** @param {RenderRule[]} rules */
export function render(rules,locale='ko') {
  if (!rules.length) return ''
  /** @type {Dictionary} */
  const t=translate(locale)
  return ['## '+t.title,'',...rules.map(r=>'- '+t[r.instruction]),''].join('\n')
}

/** @param {{selected:RenderRule[],excluded: {id:string,reason:string,detail:Messages[keyof Messages]}[]}} plan */
export function explain({selected,excluded},locale='ko') {
  /** @type {Dictionary} */
  const t=translate(locale)
  const text=render(selected,locale)
  const ids=selected.map(rule=>rule.id)
  const reasons=ids.map(id=>({id,detail:t[id]}))
  return {text,diagnostics:{
    selected:ids,reasons,excluded,
    chars:[...text].length,bytes:Buffer.byteLength(text),tokens:null
  }}
}
