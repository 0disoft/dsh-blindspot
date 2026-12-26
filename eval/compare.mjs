import {schedule,settings,pilotRules,approvedIds} from './plan.mjs'
import {grade} from './grade.mjs'

const median=values=>{
  if(!values.length || values.some(v=>!Number.isFinite(v))) return null
  const sorted=[...values].sort((a,b)=>a-b)
  return (sorted[Math.floor((values.length-1)/2)]+sorted[Math.floor(values.length/2)])/2
}

export function evaluate(plan,submission,suite,environment=settings){
  const {id,key,arm,repeat,target,rule}=plan
  const slot={id,key,arm,repeat,target,rule}
  if(!submission) return {...slot,status:'absent'}
  const {promptHash,model,dsh,session,seconds,inputTokens,outputTokens,instructionTokens,ids,source,status}=submission
  if(promptHash!==plan.promptHash || model!==environment.model || dsh!==environment.dsh ||
     typeof session!=='string'||!session.trim()) throw Error('Invalid run identity '+id)
  if(!Number.isFinite(seconds)||seconds<0) throw Error('Invalid duration '+id)
  for(const n of [inputTokens,outputTokens,instructionTokens])
    if(n!=null&&(!Number.isSafeInteger(n)||n<0)) throw Error('Invalid tokens '+id)
  if(status!=='ok' && !['aborted','error','timeout'].includes(status)) throw Error('Invalid status '+id)
  if(status!=='ok'||seconds>environment.maxSeconds) return {...slot,status:seconds>environment.maxSeconds?'timeout':status}
  if(!Array.isArray(ids)||new Set(ids).size!==ids.length||
     ids.some(id=>!approvedIds.includes(id))||
     (arm!=='C'&&JSON.stringify(ids)!==JSON.stringify(plan.ids)))
    return {...slot,status:'condition-mismatch'}
  const result=grade(key,source,suite)
  return {...slot,...result,ids,selectionMismatch:JSON.stringify(ids)!==JSON.stringify(plan.ids),
    seconds,inputTokens,outputTokens,instructionTokens}
}

export function compare(submissions,{plan=schedule(),rules=pilotRules,suite,environment=settings}={}){
  const sessions=new Set()
  for(const [id,s] of Object.entries(submissions)){
    if(!plan.some(p=>p.id===id)||!s||sessions.has(s.session)) throw Error('Unknown slot or reused session: '+id)
    sessions.add(s.session)
  }
  const rows=plan.map(p=>evaluate(p,submissions[p.id],suite,environment))
  const pass=r=>r.status==='graded'&&r.functional&&!r.regression
  const arms={}
  for(const arm of ['A','B','C']){
    const group=rows.filter(r=>r.arm===arm)
    const valid=group.filter(r=>r.status==='graded')
    const targets=valid.filter(r=>r.target)
    const controls=group.filter(r=>!r.target&&r.ids)
    arms[arm]={
      planned:group.length,graded:valid.length,ungraded:group.length-valid.length,
      functionalPass:valid.filter(r=>r.functional).length,fullPass:valid.filter(pass).length,
      targetFailures:targets.filter(r=>r.regression).length,targetsGraded:targets.length,
      controlsWithGuidance:controls.filter(r=>r.ids.length).length,controlsObserved:controls.length,
      selectionMismatches:group.filter(r=>r.selectionMismatch).length,
      medianSeconds:median(valid.map(r=>r.seconds)),medianInput:median(valid.map(r=>r.inputTokens)),
      medianOutput:median(valid.map(r=>r.outputTokens)),
      instructionTotal:valid.length===group.length&&valid.every(r=>r.instructionTokens!=null)
        ?valid.reduce((s,r)=>s+r.instructionTokens,0):null
    }
  }
  const pairs=rows.filter(r=>r.arm==='C').map(c=>{
    const match=arm=>rows.find(r=>r.key===c.key&&r.repeat===c.repeat&&r.arm===arm)
    const a=match('A'),b=match('B')
    const complete=[a,b,c].every(r=>r.status==='graded')
    const delta=(x,y)=>x==null||y==null?null:x-y
    return {key:c.key,repeat:c.repeat,complete,
      outcome:complete?[a,b,c].map(r=>pass(r)?'pass':'fail'):null,
      newFailure:complete&&!pass(c)&&(pass(a)||pass(b)),
      secondsVsB:complete?delta(c.seconds,b.seconds):null,
      inputVsB:complete?delta(c.inputTokens,b.inputTokens):null}
  })
  const {A,B,C}=arms
  const saving=B.instructionTotal>0&&C.instructionTotal!=null?1-C.instructionTotal/B.instructionTotal:null
  const blockers=[]
  if(!pairs.every(p=>p.complete)) blockers.push('incomplete')
  else {
    if(C.targetFailures>=A.targetFailures) blockers.push('no-target-gain')
    if(C.functionalPass<B.functionalPass) blockers.push('functional-loss')
    if(C.targetFailures>=B.targetFailures && !(saving>=0.25)) blockers.push('no-static-advantage')
    if(pairs.some(p=>p.newFailure)) blockers.push('review-new-failures')
    if(C.selectionMismatches) blockers.push('review-routing')
  }
  // Here every positive task selects exactly one rule. A has no plugin at all,
  // so these paired contrasts are directional evidence, not causal isolation.
  const byRule=rules.map(({id})=>{
    const contrasts=rows.filter(r=>r.arm==='C'&&r.target&&r.rule===id).map(c=>{
      const a=rows.find(r=>r.arm==='A'&&r.key===c.key&&r.repeat===c.repeat)
      if(c.status!=='graded'||a.status!=='graded'||c.selectionMismatch) return 'unknown'
      if(!a.functional||!c.functional) return 'functional-failure'
      if(a.regression===c.regression) return 'tie'
      return c.regression?'loss':'win'
    })
    return {id,contrasts}
  })
  return {arms,pairs,byRule,saving,blockers,decision:blockers.length?'hold':'candidate',rows}
}
