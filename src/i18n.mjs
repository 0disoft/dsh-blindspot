import en from '../locale/en.json' with {type:'json'}
import ko from '../locale/ko.json' with {type:'json'}
import zh from '../locale/zh-Hans.json' with {type:'json'}
import hi from '../locale/hi.json' with {type:'json'}
import es from '../locale/es.json' with {type:'json'}
import fr from '../locale/fr.json' with {type:'json'}

const messages={en,ko,'zh-Hans':zh,hi,es,fr}
export const languages=Object.keys(messages)
/** @param {string} code @returns {code is keyof typeof messages} */
function supported(code){
  return languages.includes(code)
}
/** @param {unknown} tag */
export function matchLocale(tag){
  if(typeof tag!=='string') return
  const normalized=tag.trim().split(/[.@]/)[0].replaceAll('_','-').toLowerCase()
  if(/^zh(?:$|-(?:hans|cn|sg)(?:-|$))/.test(normalized)) return 'zh-Hans'
  const main=normalized.split('-')[0]
  if(supported(main)) return main
}
/** @param {unknown} tag */
export function translate(tag){
  return messages[matchLocale(tag)??'en']
}
