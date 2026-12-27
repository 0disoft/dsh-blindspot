import assert from 'node:assert/strict'
import test from 'node:test'
import {release,lookup} from '../tools/publish.mjs'

const version='1.17.0',integrity='sha512-example'
function registry(latest='1.11.2',value=integrity){
  const item={dist:{integrity:value,tarball:'archive'}}
  return {name:'dsh-blindspot','dist-tags':{latest},versions:{'1.9.0':item,'1.11.2':item,[latest]:item}}
}
function fixture(...responses){
  const state={calls:0,notes:[]}
  return {state,options:{version,integrity,lookup:async()=>responses.shift(),publish(){state.calls++},
    summary:report=>state.notes.push(report),pause:async()=>{}}}
}

test('publish only once when registry metadata takes time to update',async()=>{
  const {options,state}=fixture(registry(),registry(),registry(version))
  await release(options)
  assert.equal(state.calls,1)
  assert.deepEqual(state.notes,[{version,integrity,action:'publish',latest:version,previous:'1.11.2',result:'verified'}])
})

test('rerun verifies the existing release without republishing',async()=>{
  const {options,state}=fixture(registry(version))
  await release(options)
  assert.equal(state.calls,0)
  assert.equal(state.notes[0].action,'verify')
  assert.equal(state.notes[0].result,'verified')
})

test('different bytes, invalid metadata and older tags never publish',async()=>{
  for(const [pack,error] of [[registry(version,'other'),/integrity mismatch/],[{},/metadata/],
    [registry('1.18.0'),/backwards/]]){
    const {options,state}=fixture(pack)
    await assert.rejects(release(options),error)
    assert.equal(state.calls,0)
    assert.match(state.notes[0].result,error)
  }
})

test('authorization and lookup failures cannot act as absent versions',async t=>{
  for(const status of [401,403,404,503]){
    const {options,state}=fixture()
    t.mock.method(globalThis,'fetch',async()=>new Response(null,{status}))
    await assert.rejects(release({...options,lookup}),status<404?/authorization/:/lookup failed/)
    assert.equal(state.calls,0)
    assert.equal(state.notes.length,1)
    t.mock.restoreAll()
  }
})

test('publish rejection never falls back to another credential or retries',async()=>{
  const {options,state}=fixture(registry())
  await assert.rejects(release({...options,publish(){state.calls++;throw Error('authorization denied')}}),/authorization/)
  assert.equal(state.calls,1)
  assert.equal(state.notes[0].latest,'1.11.2')
})

test('a matching digest without an archive cannot verify or publish',async()=>{
  const pack=registry(version)
  delete pack.versions[version].dist.tarball
  const {state,options}=fixture(pack)
  await assert.rejects(release(options),/archive metadata/)
  assert.equal(state.calls,0)
  assert.match(state.notes[0].result,/archive metadata/)
})
