import core from '../rules/core.json' with { type: 'json' }

const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
const patterns = Object.entries(core.signals).map(([key,terms]) => [
  key, terms.map(term => {
    const literal = normalize(term).replace(/[.*+?^$()|[\]\\]/g,'\\$&')
    // Avoid English substring hits (e.g. async vs sync), allow Korean particles.
    return new RegExp((/^[a-z]/.test(literal) ? '(?<![a-z0-9_])' : '') +
      literal + (/[a-z]$/.test(literal) ? '(?![a-z0-9_])' : ''),'u')
  })
])

export function detectSignals(task) {
  if (typeof task !== 'string') throw new TypeError('task must be text')
  const prose = task.replace(/`{3}[\s\S]*?`{3}|`[^`]*`/gu,' ')
  const text = normalize(prose.split(/\s+/u).filter(word=>!/[\\/]/u.test(word)).join(' '))
  return patterns.filter(([,terms])=>terms.some(term=>term.test(text))).map(([key])=>key)
}

export function orderedRules(catalog=core) {
  return catalog.rules.filter(r=>r.status==='approved')
    .sort((a,b)=>a.priority-b.priority || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0))
}

export function selectRules(signals, catalog=core) {
  if (!Array.isArray(signals)) throw new TypeError('expected an array of signals')
  const seen=new Set(signals)
  for (const name of seen) {
    if (typeof name!=='string' || !Object.hasOwn(catalog.signals,name))
      throw new Error('Unknown signal: '+String(name))
  }
  return orderedRules(catalog).filter(rule=>
    rule.require.every(k=>seen.has(k)) && !rule.exclude.some(k=>seen.has(k))
  ).slice(0,2)
}
