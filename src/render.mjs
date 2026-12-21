import {translate} from './i18n.mjs'

export function render(rules,locale='ko') {
  if (!rules.length) return ''
  const t=translate(locale)
  return ['## '+t.title,'',...rules.map(r=>'- '+(t[r.id+'Text']??r.instruction)),''].join('\n')
}

export function explain({selected,excluded},locale='ko') {
  const t=translate(locale)
  const text=render(selected,locale)
  const ids=selected.map(rule=>rule.id)
  const reasons=ids.map(id=>({id,detail:t[id]}))
  return {text,diagnostics:{
    selected:ids,reasons,excluded,
    chars:[...text].length,bytes:Buffer.byteLength(text),tokens:null
  }}
}
