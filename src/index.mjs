/** @import * as T from './contracts.js' */
import { mount } from './host/dsh.mjs'

export const name = 'dsh-blindspot'
export const inject = ['systemPrompt','commands','workingDirectory','tools']
/** @param {T.Host} ctx */
export function apply(ctx) {
  ctx.effect(() => mount(ctx), name)
}
export default {name, inject, apply}
