import {planTask, selectRules, orderedRules} from '../src/select.mjs'
import {render} from '../src/render.mjs'

const [mode,...args]=process.argv.slice(2)
if (mode==='--static' && !args.length) {
  process.stdout.write(render(orderedRules()))
} else if (mode==='--explain' && args.length) {
  const {selected,excluded}=planTask(args.join(' '))
  const text=render(selected)
  console.log(JSON.stringify({selected:selected.map(r=>r.id),excluded,
    chars:[...text].length,bytes:Buffer.byteLength(text),tokens:null},null,2))
} else if ((mode==='--task' || mode==='--signals') && args.length) {
  try {
    process.stdout.write(render(mode==='--task'?planTask(args.join(' ')).selected:selectRules(args)))
  } catch (err) {
    console.error(err.message)
    process.exitCode=2
  }
} else {
  console.error('node tools/rules.mjs --static | --task "작업 설명" | --explain "작업 설명" | --signals lookup effect')
  process.exitCode=2
}
