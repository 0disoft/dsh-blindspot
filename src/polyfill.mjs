/** @import * as T from './contracts.js' */
/** @import {AnyNode,Pattern} from 'acorn' */
import {parse} from 'acorn'
import {ancestor} from 'acorn-walk'

/** @typedef {T.PolyfillFinding} Finding */
const limit=65536
const maxDetails=32

/** @returns {T.PolyfillReport} */
export function emptyReport(){
  return {state:'not-run',inputs:0,details:[],omitted:0}
}

/** @param {T.PolyfillReport} report @returns {Finding|undefined} */
export function summary({state}){
  if(state==='missing-fallback'||state==='unverified')return state
}

/** @param {T.PolyfillReport} report @param {'reply'|'write'} source */
function collector(report,source){
  const input=++report.inputs
  if(report.state==='not-run')report.state='no-target'
  /** @param {T.PolyfillDetail} item */
  return item=>{
    const direct=item.reason==='unguarded'
    if(direct)report.state='missing-fallback'
    else if(report.state!=='missing-fallback')report.state='unverified'
    const detail={...item,input,source}
    if(report.details.length<maxDetails)report.details.push(detail)
    else{
      report.omitted++
      // Keep a location for the highest severity even after the cap.
      if(direct){
        const i=report.details.findIndex(d=>d.reason!=='unguarded')
        if(i>=0)report.details[i]=detail
      }
    }
  }
}

/** @param {AnyNode} node */
function segmenter(node){
  if(node.type!=='MemberExpression')return false
  const {object,property,computed}=node
  return object.type==='Identifier'&&object.name==='Intl'&&
    (computed?property.type==='Literal'&&property.value==='Segmenter':
      property.type==='Identifier'&&property.name==='Segmenter')
}

// Which arm executes when the native constructor is absent?
/** @param {AnyNode} test @returns {boolean|undefined} */
function whenMissing(test){
  if(segmenter(test))return false
  if(test.type==='UnaryExpression'&&test.operator==='!'){
    const value=whenMissing(test.argument)
    return value===undefined?undefined:!value
  }
  if(test.type!=='BinaryExpression')return
  const {operator,left,right}=test
  if(operator==='in'&&left.type==='Literal'&&left.value==='Segmenter'&&
     right.type==='Identifier'&&right.name==='Intl')return false
  if(!['===','==','!==','!='].includes(operator))return
  const [expr,literal]=left.type==='Literal'?[right,left]:[left,right]
  if(expr.type==='UnaryExpression'&&expr.operator==='typeof'&&segmenter(expr.argument)&&
     literal.type==='Literal'&&(literal.value==='undefined'||literal.value==='function'))
    return (literal.value==='undefined')===(operator==='==='||operator==='==')
}

/** @param {Pattern|null|undefined} p @returns {boolean} */
function bindsIntl(p){
  switch(p?.type){
    case 'Identifier':return p.name==='Intl'
    case 'AssignmentPattern':return bindsIntl(p.left)
    case 'RestElement':return bindsIntl(p.argument)
    case 'ArrayPattern':return p.elements.some(bindsIntl)
    case 'ObjectPattern':return p.properties.some(k=>bindsIntl(k.type==='RestElement'?k.argument:k.value))
    default:return false
  }
}

/** @param {AnyNode} n */
const fn=n=>n.type==='FunctionDeclaration'||n.type==='FunctionExpression'||n.type==='ArrowFunctionExpression'
/** @param {AnyNode} n */
const scope=n=>fn(n)||n.type==='BlockStatement'||n.type==='Program'||n.type==='ForStatement'||
  n.type==='ForOfStatement'||n.type==='ForInStatement'||n.type==='SwitchStatement'

/** @param {string} code @param {number} block @param {string} lang @param {ReturnType<typeof collector>} add */
function scan(code,block,lang,add){
  if(!code.includes('Segmenter'))return
  /** @type {import('acorn').Program} */
  let tree
  try{
    tree=parse(code,{ecmaVersion:'latest',sourceType:'module',locations:true})
  }catch{
    add({block,line:null,column:null,reason:/^(ts|tsx|typescript|jsx)$/.test(lang)?'unsupported-syntax':'parse-error'})
    return
  }
  /** @type {WeakSet<import('acorn').Node>} */
  const local=new WeakSet()
  /** @type {WeakMap<AnyNode,number>} */
  const initialized=new WeakMap()
  /** @type {WeakSet<AnyNode>} */
  const checks=new WeakSet()
  let shim=false
  /** @param {AnyNode[]} path @param {boolean} [hoisted] */
  function enclosing(path,hoisted=false){
    return path.slice(0,-1).reverse().find(n=>n.type==='StaticBlock'||(hoisted?fn(n):scope(n)))??tree
  }
  /** @param {AnyNode[]} path */
  function initialize(path){
    const owner=enclosing(path)
    initialized.set(owner,Math.min(initialized.get(owner)??Infinity,path[path.length-1].end))
  }
  /** @param {AnyNode[]} path */
  function condition(path){
    for(let i=path.length-2;i>=0;i--){
      const p=path[i]
      if(fn(p))break
      if((p.type==='IfStatement'||p.type==='ConditionalExpression')&&p.test===path[i+1]){
        checks.add(p)
        if(p.type==='IfStatement'){
          const absent=whenMissing(p.test)
          const branch=absent===false?p.alternate:p.consequent
          if(!branch)continue
          const body=branch.type==='BlockStatement'?branch.body:[branch]
          if(body.some(s=>s.type==='ReturnStatement'||s.type==='ThrowStatement'||
            absent!==undefined&&s.type==='ExpressionStatement'&&
            (s.expression.type==='CallExpression'||s.expression.type==='AssignmentExpression'&&segmenter(s.expression.left))))
            initialize(path.slice(0,i+1))
        }
      }
      if(p.type==='LogicalExpression'&&p.left===path[i+1])checks.add(p)
    }
  }
  // Resolve declarations and guards before emitting findings, including those later in the file.
  /** @typedef {{used:boolean,ambiguous:boolean}} Alias */
  /** @type {Map<string,Map<AnyNode,Alias>>} */
  const aliases=new Map()
  /** @type {{node:AnyNode,path:AnyNode[],direct:boolean,alias?:Alias}[]} */
  const targets=[]
  /** @param {AnyNode[]} path */
  function lexicalScope(path){
    for(let i=path.length-2;i>=0;i--){
      const n=path[i]
      if(scope(n)||n.type==='StaticBlock'||n.type==='ClassExpression'||n.type==='ClassDeclaration')return n
    }
    return tree
  }
  const shimName=/polyfill|segmenter|shim|core-js/i
  // Collect lexical declarations first, including bindings declared after a use.
  ancestor(tree,{
    ImportDeclaration(n){
      if(n.specifiers.some(s=>s.local.name==='Intl'))local.add(tree)
      if(!n.specifiers.length||shimName.test(String(n.source.value)))shim=true
    },
    BinaryExpression(n,_,path){
      if(n.operator==='in'&&n.left.type==='Literal'&&n.left.value==='Segmenter'&&
         n.right.type==='Identifier'&&n.right.name==='Intl')condition(path)
    },
    CallExpression(n,_,path){
      // A call receiving Intl can install a constructor before the alias is captured.
      if(n.arguments.some(arg=>arg.type==='Identifier'&&arg.name==='Intl'))initialize(path)
      const [target,key]=n.arguments
      const c=n.callee
      if(c.type==='Identifier'&&c.name==='require'&&target?.type==='Literal'&&
         (shimName.test(String(target.value))||path.at(-2)?.type==='ExpressionStatement'))
        initialize(path)
      if(c.type==='MemberExpression'&&c.object.type==='Identifier'&&c.object.name==='Object'&&
         c.property.type==='Identifier'&&c.property.name==='defineProperty'&&target?.type==='Identifier'&&
         target.name==='Intl'&&key?.type==='Literal'&&key.value==='Segmenter')initialize(path)
    },
    ImportExpression(n,_,path){
      if(n.source.type==='Literal'&&shimName.test(String(n.source.value)))initialize(path)
    },
    VariableDeclaration(n,_,path){
      if(n.declarations.some(d=>bindsIntl(d.id)))local.add(enclosing(path,n.kind==='var'))
    },
    Function(n,_,path){
      if(n.params.some(bindsIntl))local.add(n)
      if(n.id?.name==='Intl')local.add(n.type==='FunctionDeclaration'?enclosing(path):n)
    },
    ClassDeclaration(n,_,path){if(n.id?.name==='Intl')local.add(enclosing(path))},
    ClassExpression(n){if(n.id?.name==='Intl')local.add(n)},
    CatchClause(n){if(bindsIntl(n.param))local.add(n)},
    AssignmentExpression(n,_,path){
      if(n.left.type!=='Identifier')return
      const alias=aliases.get(n.left.name)?.get(lexicalScope(path))
      if(alias)alias.ambiguous=true
    },
    Identifier(n,_,path){
      const bindings=aliases.get(n.name)
      if(!bindings)return
      const alias=bindings.get(lexicalScope(path))
      if(!alias)return
      const parent=path.at(-2)
      if(parent?.type!=='NewExpression'||parent.callee!==n){
        // A guard, fallback or transfer through another expression needs data-flow analysis.
        alias.ambiguous=true
        return
      }
      alias.used=true
      targets.push({node:parent,path:path.slice(),direct:true,alias})
    },
    MemberExpression(n,_,path){
      if(!segmenter(n))return
      const parent=path.at(-2)
      if(parent?.type==='NewExpression'&&parent.callee===n){
        targets.push({node:parent,path:path.slice(),direct:true})
        return
      }
      const declaration=path.at(-3)
      let alias
      if(parent?.type==='VariableDeclarator'&&parent.init===n&&parent.id.type==='Identifier'&&
         declaration?.type==='VariableDeclaration'&&declaration.kind==='const'&&!n.optional){
        const owner=lexicalScope(path)
        if(owner.type!=='SwitchStatement'){
          const name=parent.id.name
          const bindings=aliases.get(name)??new Map()
          alias={used:false,ambiguous:false}
          bindings.set(owner,alias)
          aliases.set(name,bindings)
        }
      }
      targets.push({node:n,path:path.slice(),direct:false,alias})
      if(parent?.type==='AssignmentExpression'&&parent.left===n)initialize(path.slice(0,-1))
      if(!alias)condition(path)
    }
  })
  for(const {node:n,path,direct,alias} of targets){
    if(alias){
      const resolved=alias.used&&!alias.ambiguous
      // Emit the constructor uses or the uncertain reference, never both.
      if(direct!==resolved)continue
    }
    const pos=n.loc?.start
    /** @type {T.PolyfillReason} */
    let reason='unguarded'
    if(path.some(p=>local.has(p)))reason='local-binding'
    else if(shim)reason='external-shim'
    else if(!direct)reason='indirect'
    else if(path.some(p=>(initialized.get(p)??Infinity)<=n.start))reason='initialization'
    else if(path.some((p,i)=>p.type==='TryStatement'?!!p.handler&&p.block===path[i+1]:
      checks.has(p)&&(p.type==='LogicalExpression'?p.right===path[i+1]:
        (p.type==='IfStatement'||p.type==='ConditionalExpression')&&p.test!==path[i+1])))reason='guarded'
    add({block,line:pos?.line??null,column:pos?pos.column+1:null,reason})
  }
}

/** @param {string} code @param {T.PolyfillReport} report */
export function checkWrite(code,report){
  const add=collector(report,'write')
  if(code.length>limit)return add({block:1,reason:'input-limit',line:null,column:null})
  try{scan(code,1,'js',add)}catch{add({block:1,reason:'analysis-error',line:null,column:null})}
}

/** @param {{type:string;text?:string}[]} blocks @param {T.PolyfillReport} report */
export function checkReply(blocks,report){
  const add=collector(report,'reply')
  let text=''
  for(const part of blocks){
    if(part.type!=='text'||!part.text)continue
    if(text.length+part.text.length>limit)return add({block:0,reason:'input-limit',line:null,column:null})
    text+=part.text
  }
  if(!text.includes('Segmenter'))return
  let fence='',start=0,block=0,lang='',js=false
  try{
    for(const line of text.matchAll(/^[ \t]*(`{3,}|~{3,})([^\r\n]*)(?:\r?\n|$)/gm)){
      const [,marker,info]=line
      if(!fence){
        fence=marker
        start=line.index+line[0].length
        block++
        lang=info.trim().toLowerCase().split(/\s/)[0]
        js=/^(?:js|javascript|mjs|cjs|jsx|ts|typescript|tsx)?$/.test(lang)
      }else if(marker.startsWith(fence)&&!info.trim()){
        if(js)scan(text.slice(start,line.index),block,lang,add)
        fence=''
      }
    }
    if(!block)scan(text,1,'js',add)
    if(fence&&js)add({block,reason:'incomplete-block',line:null,column:null})
  }catch{add({block,reason:'analysis-error',line:null,column:null})}
}

/** @param {string} code */
export function inspectSource(code){
  const report=emptyReport()
  checkWrite(code,report)
  return summary(report)
}

/** @param {{type:string;text?:string}[]} blocks */
export function inspectReply(blocks){
  const report=emptyReport()
  checkReply(blocks,report)
  return summary(report)
}

/** @param {T.PolyfillReport} replies @param {T.PolyfillReport} file @returns {T.PolyfillReport} */
export function combineReports(replies,file){
  const states=[replies.state,file.state]
  const details=[...replies.details,...file.details]
  if(details.length>maxDetails)details.sort((a,b)=>Number(b.reason==='unguarded')-Number(a.reason==='unguarded'))
  return {state:states.includes('missing-fallback')?'missing-fallback':states.includes('unverified')?'unverified':'no-target',
    inputs:replies.inputs+file.inputs,method:file.method,details:details.slice(0,maxDetails),
    omitted:replies.omitted+file.omitted+Math.max(0,details.length-maxDetails)}
}
