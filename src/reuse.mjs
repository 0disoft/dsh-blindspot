// One instance per approval and immutable checker plan. Never retain the source or callback.
export function createReuse(plan,run){
  const entries=new Map()
  const eligible=plan?.scope&&plan.checker&&plan.policy&&plan.inputs&&plan.runtime&&
    Array.isArray(plan.dependencies)&&!plan.dependencies.length&&
    Array.isArray(plan.locks)&&!plan.locks.length&&plan.pure===true
  let enabled=Boolean(eligible),hits=0
  function clear(){
    entries.clear()
    hits=0
  }
  function inspect(hash,source){
    const cached=enabled&&entries.get(hash)
    if(cached&&hits++%32!==0)return {result:cached,method:'reused'}
    const result=run(source)
    if(!cached)return {result,method:'full'}
    if(result.outcome!=='passed'||result.failures?.length!==0||
      result.checker!==cached.checker||result.policy!==cached.policy||result.inputs!==cached.inputs){
      clear()
      enabled=false
      return {result,method:'mismatch'}
    }
    return {result,method:'compared'}
  }
  // Publish only after the host result, scope, time budget and both snapshots are settled.
  function accept(hash,result){
    if(!enabled||!hash||hash==='absent'||result?.outcome!=='passed'||result.failures?.length!==0||
       result.checker!==plan.checker||result.inputs!==plan.inputs||result.policy!==plan.policy)return
    entries.set(hash,result)
    if(entries.size>16)entries.delete(entries.keys().next().value)
  }
  return {inspect,accept,clear,get enabled(){return enabled}}
}
