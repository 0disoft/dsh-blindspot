import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {matchLocale} from '../i18n.mjs'

// Read only simple locale.preference entries in DSH-generated YAML.
// Other namespaces (e.g. theme.preference) do not select a language.
/** @param {string} yaml */
export function preference(yaml){
  let parent=-1, child=-1, configChild=-1, item=-1, field=-1
  for(const line of yaml.split(/\r?\n/)){
    if(/^\s*(?:#|$)/.test(line)) continue
    const depth=line.search(/\S/)
    if(depth<=parent) parent=-1
    const prefix=line.match(/^\s*-\s+/)
    if(prefix||depth<=item){
      item=prefix?depth:-1
      field=prefix?prefix[0].length:-1
    }
    if(/^\s*(?:-\s*)?(?:(?:id|name):\s*["']?(?:locale|@deepseek-ai\/dsh-client-locale)["']?|locale:)\s*(?:#.*)?$/.test(line)){
      // A continuation field like name: shares the list item's config sibling.
      const sibling=depth===field&&/^\s*(id|name):/.test(line)
      parent=sibling?item:depth
      child=sibling?field:-1
      configChild=-1
    } else if(parent>=0){
      if(child<0) child=depth
      if(depth===child){
        configChild=/^\s*(?:config|"config"|'config'):\s*(?:#.*)?$/.test(line) ? 0 : -1
      } else {
        if(configChild<0) continue
        if(configChild===0) configChild=depth
        if(depth!==configChild) continue
      }
      const value=line.match(/^\s*preference\s*:\s*["']?([a-zA-Z_-]+(?:[-_][0-9]{3})?)["']?\s*(?:#.*)?$/)?.[1]
      if(value) return value
    }
  }
}
/** @param {string} file */
function readPreference(file){
  try {return preference(readFileSync(file,'utf8'))} catch {return undefined}
}
/** @param {string | null} [explicit] */
export function resolveLocale(explicit,env=process.env){
  if(explicit?.trim()) return matchLocale(explicit)??'en'
  const home=env.DSH_HOME
  const dir=env.DSH_PROFILE_DIR||(home&&env.DSH_PROFILE&&join(home,'profiles',env.DSH_PROFILE))
  const host=(dir&&readPreference(join(dir,'cordis.patch.yml')))||
    (home&&readPreference(join(home,'settings.yaml')))
  if(host && host!=='auto') return matchLocale(host)??'en'
  return [env.LC_ALL,env.LC_MESSAGES,env.LANG,...(env.LANGUAGE??'').split(':')]
    .map(matchLocale).find(Boolean)??'en'
}
