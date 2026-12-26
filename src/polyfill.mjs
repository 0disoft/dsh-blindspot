import {parse} from 'acorn'
import {ancestor} from 'acorn-walk'

/** @typedef {'missing-fallback'|'unverified'} Finding */
const limit=65536

/** @param {import('acorn').AnyNode} node */
function segmenter(node){
  if(node.type!=='MemberExpression')return false
  const {object,property,computed}=node
  return object.type==='Identifier'&&object.name==='Intl'&&
    (computed?property.type==='Literal'&&property.value==='Segmenter':
      property.type==='Identifier'&&property.name==='Segmenter')
}

// A guard, aliased constructor or external shim is not proof of correct segmentation.
/** @param {string} code @returns {Finding|undefined} */
export function inspectSource(code){
  if(code.length>limit)return 'unverified'
  if(!code.includes('Segmenter'))return
  try{
    const ast=parse(code,{ecmaVersion:'latest',sourceType:'module'})
    let direct=false,reference=false,uncertain=false
    /** @type {WeakSet<import('acorn').Node>} */
    const staticBindings=new WeakSet()
    ancestor(ast,{
      VariableDeclarator(node,_,parents){
        if(node.id.type!=='Identifier'||node.id.name!=='Intl')return
        const block=parents.findLast(p=>p.type==='StaticBlock')
        if(block)staticBindings.add(block)
        else uncertain=true
      }
    })
    ancestor(ast,{
      ImportDeclaration(){uncertain=true},
      Function(node){
        if(node.params.some(p=>p.type==='Identifier'&&p.name==='Intl'))uncertain=true
      },
      Identifier(node,_,parents){
        const parent=parents.at(-2)
        if(node.name==='Intl'&&(!parent||!segmenter(parent)))uncertain=true
      },
      MemberExpression(node,_,parents){
        if(!segmenter(node))return
        reference=true
        if(parents.some(p=>staticBindings.has(p)))return
        const parent=parents.at(-2)
        if(parent?.type!=='NewExpression'||parent.callee!==node)uncertain=true
        else if(parents.some(p=>['TryStatement','IfStatement','ConditionalExpression','LogicalExpression'].includes(p.type)))uncertain=true
        else direct=true
      }
    })
    if(direct&&!uncertain)return 'missing-fallback'
    if(reference)return 'unverified'
  }catch{return 'unverified'}
}

/** @param {{type:string;text?:string}[]} blocks @returns {Finding|undefined} */
export function inspectReply(blocks){
  let text=''
  for(const block of blocks){
    if(block.type!=='text'||!block.text)continue
    if(text.length+block.text.length>limit)return 'unverified'
    text+=block.text
  }
  if(!text.includes('Segmenter'))return
  if(!/^ *(?:```|~~~)/m.test(text))return inspectSource(text)
  let fence='',start=-1,js=false
  /** @type {Finding|undefined} */
  let result
  for(const line of text.matchAll(/^ *([~`]{3,})([^\n]*)$/gm)){
    const [,marker,info]=line
    if(!/^(`+|~+)$/.test(marker))continue
    if(!fence){
      fence=marker
      start=line.index+line[0].length
      js=/^(?:js|javascript|mjs|cjs|jsx|ts|typescript|tsx)?$/i.test(info.trim().split(/\s/)[0])
    }else if(marker.startsWith(fence)&&!info.trim()){
      if(js){
        const finding=inspectSource(text.slice(start,line.index))
        if(finding==='missing-fallback')return finding
        result??=finding
      }
      fence=''
    }
  }
  return fence&&js?'unverified':result
}
