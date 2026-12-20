import {detectSignals, selectRules, orderedRules} from '../src/select.mjs'
import {render} from '../src/render.mjs'

const [mode,...args]=process.argv.slice(2)
if (mode==='--static' && !args.length) {
  process.stdout.write(render(orderedRules()))
} else if ((mode==='--task' || mode==='--signals') && args.length) {
  const signals=mode==='--task'?detectSignals(args.join(' ')):args
  try {
    process.stdout.write(render(selectRules(signals)))
  } catch (err) {
    console.error(err.message)
    process.exitCode=2
  }
} else {
  console.error('node tools/rules.mjs --static | --task "작업 설명" | --signals lookup effect')
  process.exitCode=2
}
