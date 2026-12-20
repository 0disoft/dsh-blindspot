import {translate} from './i18n.mjs'

export function render(rules,locale='ko') {
  if (!rules.length) return ''
  const t=translate(locale)
  return ['## '+t.title,'',...rules.map(r=>'- '+(t[r.id+'Text']??r.instruction)),''].join('\n')
}
