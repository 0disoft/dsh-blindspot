import tasks from './cases/tasks.json' with {type:'json'}
import {orderedRules,planTask} from '../src/select.mjs'
import {render} from '../src/render.mjs'
import {createHash} from 'node:crypto'
import core from '../rules/core.json' with {type:'json'}

// Keep the original static control and contrasts scoped to the pilot's targets.
// Run dynamic selection on the full catalog to detect new false positives.
export const pilotRules=orderedRules().filter(r=>tasks.some(t=>t.target&&t.rule===r.id))
export const approvedIds=Object.freeze(orderedRules().map(r=>r.id))
export const settings={model:'deepseek-account/deepseek-flash',dsh:'0.3.0-rc.4',
  language:'JavaScript',maxSeconds:180,attempts:1,tools:false}
const directions='Node.js용 단일 ES 모듈로 작성해. 동기 함수 solve를 이름으로 export해. import, 외부 의존성, 콘솔 출력 없이 동작해야 해. 도구를 사용하지 말고 설명과 코드 펜스 없이 코드만 답해.'
export function fingerprint(text){
  return createHash('sha256').update(text).digest('hex')
}

// Each condition occupies each position equally, including in target-only pairs.
export function schedule(disabled=null){
  if(disabled!==null&&!pilotRules.some(r=>r.id===disabled)) throw Error('Unknown ablation')
  const catalog={...core,rules:core.rules.filter(r=>r.id!==disabled)}
  const rows=[]
  for(let repeat=1;repeat<=2;repeat++){
    for(const [i,t] of tasks.entries()){
      const order=['ABC','BCA','CAB','ACB','BAC','CBA'][Math.floor(i/2)+3*(repeat-1)]
      const prompt=t.text+'\n\n'+directions
      for(const arm of order){
        const rules=arm==='A'?[]:arm==='B'?pilotRules:planTask(prompt,catalog).selected
        rows.push({id:String(rows.length+1).padStart(2,'0'),key:t.key,repeat,arm,
          target:t.target,rule:t.rule,prompt,promptHash:fingerprint(prompt),
          ids:rules.map(r=>r.id),guidance:render(rules)})
      }
    }
  }
  return rows
}

export function routing(){
  const plans=schedule()
  const c=plans.filter(p=>p.arm==='C')
  return {
    type:'offline-routing',settings,
    conditions:Object.fromEntries(['A','B','C'].map(arm=>{
      const rows=plans.filter(p=>p.arm===arm)
      return [arm,{
        slots:rows.length,
        targetsMatched:rows.filter(p=>p.target&&p.ids.includes(p.rule)).length,
        controlsWithGuidance:rows.filter(p=>!p.target&&p.ids.length).length,
        instructionBytes:rows.reduce((total,p)=>total+Buffer.byteLength(p.guidance),0)
      }]
    })),
    cases:c.filter(p=>p.repeat===1).map(p=>({key:p.key,expected:p.target?[p.rule]:[],selected:p.ids})),
    ablation:pilotRules.map(r=>{
      const subset=schedule(r.id).filter(p=>p.arm==='C')
      return {disabled:r.id,
        lostTargetSlots:c.filter((p,i)=>p.target&&p.ids.includes(p.rule)&&!subset[i].ids.includes(p.rule)).length,
        remainingBytes:subset.reduce((sum,p)=>sum+Buffer.byteLength(p.guidance),0)}
    })
  }
}
