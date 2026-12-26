import {readFileSync,writeFileSync} from 'node:fs'
import {clientCatalog,validateCatalog} from './catalog.mjs'

export function generate(source){
  const {rules,dictionaries}=clientCatalog()
  const start='    // generated catalog\n',end='    // end catalog'
  const pos=source.indexOf(start),stop=source.indexOf(end)
  if(pos<0||stop<pos)throw Error('Missing client catalog markers')
  const rows=Object.entries(dictionaries).map(([lang,copy])=>
    '      '+JSON.stringify(lang)+':'+JSON.stringify(copy))
  return source.slice(0,pos)+start+'    const rules='+JSON.stringify(rules)+'\n'+
    '    const dictionaries={\n'+rows.join(',\n')+'\n    }\n'+source.slice(stop)
}

export function buildClient(){
  const file=new URL('../client/index.js',import.meta.url)
  const source=readFileSync(file,'utf8').replaceAll('\r\n','\n')
  const next=generate(source)
  if(source!==next)writeFileSync(file,next)
}

if(import.meta.main){
  validateCatalog()
  buildClient()
}
