/** @import {AnyNode} from 'acorn' */
/** @import {StaleReport} from './contracts.js' */
import {parse} from 'acorn'

// Each bit represents one combination of open, same worker and same round.
// Only literal checks and the two specified return shapes are interpreted.
const all=0xff
const open=0xf0,worker=0xcc,round=0xaa
const normal=open&worker&round

/** @param {AnyNode} node @param {string} name */
const identifier=(node,name)=>node.type==='Identifier'&&node.name===name
/** @param {AnyNode} node @param {string} name @param {string} key */
const field=(node,name,key)=>node.type==='MemberExpression'&&!node.computed&&!node.optional&&
  identifier(node.object,name)&&identifier(node.property,key)

/** @param {AnyNode} node @returns {number} */
function transitions(node){
  if(node.type!=='FunctionDeclaration'&&node.type!=='ArrowFunctionExpression'&&node.type!=='FunctionExpression')
    throw Error('function')
  const [a,b]=node.params
  if(node.async||node.generator||node.params.length!==2||a.type!=='Identifier'||b.type!=='Identifier'||a.name===b.name)
    throw Error('signature')
  const job=a.name,reply=b.name
  /** @param {AnyNode} n @returns {number} */
  function guard(n){
    if(field(n,job,'open'))return open
    if(n.type==='UnaryExpression'&&n.operator==='!')return all^guard(n.argument)
    if(n.type==='LogicalExpression'){
      const l=guard(n.left),r=guard(n.right)
      if(n.operator==='&&')return l&r
      if(n.operator==='||')return l|r
    }
    if(n.type==='BinaryExpression'&&(n.operator==='==='||n.operator==='!==')){
      const invert=n.operator==='!=='?all:0
      for(const [l,r] of [[n.left,n.right],[n.right,n.left]]){
        if(field(l,job,'open')&&r.type==='Literal'&&typeof r.value==='boolean')
          return invert^(r.value?open:all^open)
        if(field(l,job,'worker')&&field(r,reply,'worker'))return invert^worker
        if(field(l,job,'round')&&field(r,reply,'round'))return invert^round
      }
    }
    throw Error('condition')
  }
  /** @param {AnyNode} n @returns {number} */
  function outcome(n){
    if(identifier(n,job))return 0
    if(n.type==='ConditionalExpression'){
      const when=guard(n.test)
      return (when&outcome(n.consequent))|((all^when)&outcome(n.alternate))
    }
    if(n.type==='ObjectExpression'&&n.properties.length===3){
      const [spread,...props]=n.properties
      if(spread.type!=='SpreadElement'||!identifier(spread.argument,job))throw Error('spread')
      let closed=false,copied=false
      for(const p of props){
        if(p.type!=='Property'||p.computed||p.kind!=='init')throw Error('property')
        if(identifier(p.key,'open')&&p.value.type==='Literal'&&p.value.value===false)closed=true
        if(identifier(p.key,'pages')&&field(p.value,reply,'pages'))copied=true
      }
      if(closed&&copied)return all
    }
    throw Error('return')
  }
  /** @param {AnyNode} n @param {number|undefined} fallback @returns {number} */
  function statement(n,fallback){
    if(n.type==='ReturnStatement'&&n.argument)return outcome(n.argument)
    if(n.type==='BlockStatement'&&n.body.length){
      let next=fallback
      for(let i=n.body.length-1;i>=0;i--)next=statement(n.body[i],next)
      if(next!==undefined)return next
    }
    if(n.type==='IfStatement'){
      const when=guard(n.test)
      const yes=statement(n.consequent,fallback)
      const no=n.alternate?statement(n.alternate,fallback):fallback
      if(no!==undefined)return (when&yes)|((all^when)&no)
    }
    throw Error('incomplete path')
  }
  return node.body.type==='BlockStatement'?statement(node.body,undefined):outcome(node.body)
}

/** @param {string} code @param {StaleReport['source']} source @returns {StaleReport|undefined} */
export function checkStale(code,source){
  const unknown=/** @type {const} */ ({source,outcome:'unverified'})
  if(code.length>65536)return unknown
  if(!/\b(?:open|pages|round)\b/u.test(code))return
  try{
    const {body}=parse(code,{ecmaVersion:'latest',sourceType:'module'})
    if(body.length!==1)return unknown
    const top=body[0]
    let node=top.type==='ExportNamedDeclaration'||top.type==='ExportDefaultDeclaration'?top.declaration:top
    if(node?.type==='VariableDeclaration'&&node.kind==='const'&&node.declarations.length===1&&
       node.declarations[0].id.type==='Identifier')node=node.declarations[0].init
    if(node?.type==='ExpressionStatement')node=node.expression
    if(!node)return unknown
    const accepted=transitions(node)
    if(!(accepted&normal))return unknown
    if(accepted===normal)return {source,outcome:'passed'}
    // Prefer a single violated condition. Include combined violations for faulty OR guards.
    for(const bits of [3,5,6,1,2,4,0]){
      if(!(accepted&(1<<bits)))continue
      const job={worker:'w',round:3,open:!!(bits&4),pages:bits&4?0:5}
      const reply={worker:bits&2?'w':'x',round:bits&1?3:1,pages:9}
      /** @type {('open'|'worker'|'round')[]} */
      const violations=[]
      if(!job.open)violations.push('open')
      if(job.worker!==reply.worker)violations.push('worker')
      if(job.round!==reply.round)violations.push('round')
      return {source,outcome:'failed',violations,example:{job,reply}}
    }
    return unknown
  }catch{return unknown}
}

/** @param {{type:string;text?:string}[]} blocks @returns {StaleReport|undefined} */
export function staleReply(blocks){
  let text=''
  const unknown=/** @type {const} */ ({source:'reply',outcome:'unverified'})
  for(const part of blocks){
    if(part.type!=='text'||!part.text)continue
    if(text.length+part.text.length>65536)return unknown
    text+=part.text
  }
  const markers=[...text.matchAll(/^[ \t]*(`{3,}|~{3,})([^\r\n]*)/gm)]
  if(!markers.length)return checkStale(text,'reply')
  const [start,end]=markers
  if(markers.length!==2||!end[1].startsWith(start[1])||end[2].trim()||
     !/^(?:js|javascript|mjs|cjs)?$/i.test(start[2].trim()))return unknown
  return checkStale(text.slice(start.index+start[0].length,end.index),'reply')
}
