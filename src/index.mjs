import { mount } from './host/dsh.mjs'

export const name = 'dsh-blindspot'
export const inject = ['systemPrompt','commands']
export function apply(ctx) {
  ctx.effect(() => mount(ctx), name)
}
export default {name, inject, apply}
