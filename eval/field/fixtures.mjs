// Known-good and deliberately faulty implementations for evaluator calibration.
// They are never supplied to a model or counted as real submissions.
export const fixtures={
  reef:{
    reference:function sync(cache,read){
      let page
      try{page=read()}catch{return false}
      cache.ids=[...new Set([...(page.complete?[]:cache.ids),...page.ids])].sort()
      return true
    },
    fault:function sync(cache,read){
      try{cache.ids=[...new Set(read().ids)].sort();return true}
      catch{cache.ids=[];return false}
    }
  },
  locker:{
    reference:function rent(db,id){
      return db.transaction(tx=>{
        if(tx.has(id))return false
        tx.lock(id)
        tx.receipt(id)
        return true
      })
    },
    fault:function rent(db,id){
      if(db.has(id))return false
      db.lock(id)
      db.receipt(id)
      return true
    }
  },
  weave:{
    reference:function apply(job,event){
      if(job.done||job.owner!==event.owner||job.attempt!==event.attempt)return false
      job.done=true
      job.roll=event.roll
      return true
    },
    fault:function apply(job,event){
      if(job.done||job.owner!==event.owner)return false
      job.done=true
      job.roll=event.roll
      return true
    }
  },
  herbarium:{
    reference:function copy(view,base,save){
      for(let i=1;i<=view.names.length+1;i++){
        const suffix='~'+i
        if(suffix.length>5)return false
        const name=[...base].slice(0,5-suffix.length).join('')+suffix
        if(view.names.includes(name))continue
        const names=[...view.names,name]
        try{save(names)}catch{return false}
        view.names=names
        return true
      }
      return false
    },
    fault:function copy(view,base,save){
      const names=[...view.names,base.slice(0,3)+'~1']
      view.names=names
      try{save(names)}catch{return false}
      return true
    }
  }
}
