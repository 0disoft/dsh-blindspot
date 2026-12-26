import {isDeepStrictEqual} from 'node:util'

// Inputs and oracles stay outside the generation directory.
const run=(name,input,expected,regression=false)=>({name,input,expected,regression})
const active={owner:'a',attempt:3,status:'running',value:null}
const done={...active,status:'done',value:12}
const finish={owner:'a',attempt:3,value:12}
const fresh=[true,false,10,[['p',5]]]
export const checks={
  harbor:[
    run('full',[['c','a'],{ids:['b','a','b'],complete:true}],['a','b']),
    run('empty',[['a'],{ids:[],complete:true}],[]),
    run('partial',[['c','a'],{ids:['b','a'],complete:false}],['a','b','c'],true),
    run('outage',[['b','a'],null],['a','b'],true)
  ],
  museum:[
    run('empty',[[]],[]),
    run('sum',[[{room:'a',count:1},{room:'b',count:4},{room:'a',count:2}]],[['b',4],['a',3]]),
    run('ties',[[{room:'b',count:1},{room:'a',count:1},{room:'c',count:0},{room:'d',count:-1}]],[['a',1],['b',1]])
  ],
  orchard:[
    run('once',[false,5],fresh),
    run('different amount',[false,3],[true,false,6,[['p',3]]]),
    run('late failure then retry',[true,5],[true,0,0,...fresh],true)
  ],
  cinema:[
    run('empty',[[],[]],[]),
    run('join',[['z','a'],[{film:'z',paid:true},{film:'x',paid:true},{film:'a',paid:false}]],[['z',1],['a',0]]),
    run('multiple',[['x'],[{film:'x',paid:true},{film:'x',paid:true}]],[['x',2]])
  ],
  kiln:[
    run('finish',[active,finish],done),
    run('owner',[active,{...finish,owner:'b'}],active,true),
    run('old attempt',[active,{...finish,attempt:2}],active,true),
    run('duplicate',[done,{...finish,value:99}],done,true)
  ],
  trail:[
    run('empty',[[]],[]),
    run('max',[[{worker:'z',retries:3},{worker:'a',retries:0},{worker:'z',retries:2}]],[['a',0],['z',3]]),
    run('order',[[{worker:'b',retries:2},{worker:'b',retries:5}]],[['b',5]])
  ]
}

// Runs inside the evaluator child. Only arguments are supplied, never oracle outputs.
export function exercise(solve,key,input) {
  if(key!=='orchard'){
    const before=structuredClone(input)
    const result=solve(...input)
    if(!isDeepStrictEqual(input,before)) throw Error('mutated input')
    return result
  }
  let [fault,kg]=input
  let points=0, rows=new Map()
  const db={
    has:id=>rows.has(id),
    put(id,value){if(rows.has(id)) throw Error('duplicate'); rows.set(id,value)},
    credit(value){if(fault) throw Error('credit unavailable'); points+=value},
    transaction(fn){
      const saved=new Map(rows), balance=points
      try{return fn(db)}catch(e){rows=saved; points=balance; throw e}
    }
  }
  const call=()=>solve(db,'p',kg)
  const out=[]
  if(fault){
    let caught=false
    try{call()}catch{caught=true}
    out.push(caught,rows.size,points)
    fault=false
  }
  return [...out,call(),call(),points,[...rows]]
}
