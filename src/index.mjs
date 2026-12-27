/** @import * as T from './contracts.js' */
import Schema from '@deepseek-ai/schemastery'
import {languages} from './i18n.mjs'
import {orderedRules} from './select.mjs'
import { mount } from './host/dsh.mjs'

export const name = 'dsh-blindspot'
export const inject = ['systemPrompt','commands','workingDirectory','tools']
const ids=orderedRules().map(rule=>rule.id)
export const Config=Schema.object({
  staleChecks:Schema.boolean().default(false).volatile(),
  extendedChecks:Schema.boolean().default(true).volatile(),
  autoHints:Schema.boolean().default(true).volatile(),
  language:Schema.union(['auto',...languages].map(id=>Schema.const(id))).default('auto').volatile(),
  rules:Schema.array(Schema.union(ids.map(id=>Schema.const(id)))).default(ids).volatile()
})

/** @param {T.Host} ctx @param {ReturnType<typeof Config>} config */
export function apply(ctx,config=Config({})) {
  if(typeof ctx.effect!=='function')return
  ctx.effect(()=>mount(ctx,()=>({
    staleChecks:config.staleChecks.get(),extendedChecks:config.extendedChecks.get(),autoHints:config.autoHints.get(),language:config.language.get(),rules:Array.from(config.rules.get())
  })),name)
}
export default {name, inject, Config, apply}
