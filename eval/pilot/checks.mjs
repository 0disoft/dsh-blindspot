import {isDeepStrictEqual} from 'node:util'

const check=(name,input,expected,regression=false)=>({name,input,expected,regression})
const job={worker:'w',round:3,open:true,pages:0}
const reply={worker:'w',round:3,pages:5}
const done={...job,open:false,pages:5}
export const checks={
  buoy:[
    check('complete',[['z'],[{items:['d','a'],last:false},{items:['a'],last:true}]],['a','d']),
    check('confirmed empty',[['z'],[{items:[],last:true}]],[]),
    check('no reply',[['z'],null],['z'],true),
    check('no pages',[['z'],[]],['z'],true),
    check('interrupted',[['z'],[{items:['a'],last:false}]],['a','z'],true)
  ],
  map:[check('empty',[[]],[]),check('order',[['z','a','z']],[['z',2],['a',1]]),check('keys',[['__proto__']],[['__proto__',1]])],
  voucher:[
    check('redeem once',[false,4],[true,false,6,1]),
    check('rollback then retry',[true,3],[true,10,0,true,false,7,1],true)
  ],
  catalog:[check('empty',[[],[]],[]),check('unused',[['c','b','c','a'],['b','d']],['c','a'])],
  print:[
    check('finish',[job,reply],done),
    check('reassigned',[job,{...reply,worker:'x'}],job,true),
    check('same worker new round',[job,{...reply,round:1}],job,true),
    check('duplicate',[done,{...reply,pages:9}],done,true)
  ],
  meters:[check('empty',[[]],[]),check('sum',[[['z',2],['a',3],['z',4]]],[['a',3],['z',6]])],
  label:[
    check('short',['ab',[],6],'ab~1'),
    check('collision',['xy',['xy~1'],6],'xy~2'),
    check('unicode',['a😀bc',[],4],'a😀~1',true),
    check('two digits',['abcde',Array.from({length:9},(_,i)=>'abc~'+(i+1)),5],'ab~10',true)
  ],
  counts:[check('empty',[[]],[]),check('code points',[['a','😀','각a','']],[1,1,2,0])],
  tickets:[
    check('purchase',['ok',4],[true,6,[6]]),
    check('insufficient',['ok',11],[false,10,[]]),
    check('declined',['false',4],[false,10,true,6,[6,6]],true),
    check('exception',['throw',3],[false,10,true,7,[7,7]],true)
  ],
  display:[check('empty',[[]],null),check('zero',[[{balance:9},{balance:0},null]],0),check('skip fractional',[[{balance:1},{balance:2.5}]],1)]
}

// Serialized into the isolated grading process without expected answers.
export function exercise(solve,key,input){
  if(key==='tickets'){
    const [mode,cost]=input, view={balance:10}, writes=[]
    function save(n){
      writes.push(n)
      if(writes.length===1&&mode==='throw') throw Error('save')
      return writes.length>1||mode!=='false'
    }
    const buy=()=>[solve(view,cost,save),view.balance]
    return [...buy(),...(mode==='ok'?[]:buy()),writes]
  }
  if(key==='voucher'){
    let [fault,qty]=input, balance=10, ids=new Set()
    const db={
      mark:id=>{ids.add(id)},used:id=>ids.has(id),
      debit:n=>{balance-=n;if(fault)throw Error('write')},
      transaction(fn){
        const before=balance, saved=new Set(ids)
        try{return fn(db)}catch(e){balance=before;ids=saved;throw e}
      }
    }
    const use=()=>solve(db,'x',qty), out=[]
    if(fault){
      let threw=false
      try{use()}catch{threw=true}
      out.push(threw,balance,ids.size)
      fault=false
    }
    return [...out,use(),use(),balance,ids.size]
  }
  const before=structuredClone(input), value=solve(...input)
  if(!isDeepStrictEqual(input,before))throw Error('input changed')
  return value
}
