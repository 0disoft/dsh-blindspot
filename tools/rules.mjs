import {planTask, selectRules, orderedRules} from '../src/select.mjs'
import {render} from '../src/render.mjs'

import {resolveLocale} from '../src/host/locale.mjs'
import {translate,languages} from '../src/i18n.mjs'

const argv=process.argv.slice(2)
const langIndex=argv.indexOf('--lang')
const locale=resolveLocale(langIndex<0?undefined:argv.splice(langIndex,2)[1])
const [mode,...args]=argv
if (mode==='--static' && !args.length) {
  process.stdout.write(render(orderedRules(),locale))
} else if (mode==='--explain' && args.length) {
  const {selected,excluded}=planTask(args.join(' '),undefined,locale)
  const text=render(selected,locale)
  console.log(JSON.stringify({selected:selected.map(r=>r.id),excluded,
    chars:[...text].length,bytes:Buffer.byteLength(text),tokens:null},null,2))
} else if ((mode==='--task' || mode==='--signals') && args.length) {
  try {
    process.stdout.write(render(mode==='--task'?planTask(args.join(' '),undefined,locale).selected:selectRules(args,undefined,locale),locale))
  } catch (err) {
    console.error(err.message)
    process.exitCode=2
  }
} else {
  console.error('node tools/rules.mjs [--lang '+languages.join('|')+'] --static | --task "'+translate(locale).task+'" | --explain "'+translate(locale).task+'" | --signals lookup effect')
  process.exitCode=2
}
