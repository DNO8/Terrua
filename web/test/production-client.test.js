import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {parseDevnetState, requestProduction, resolveProductionEndpoint} from '../src/production-client.js'

const local=JSON.parse(await readFile(new URL('../public/nft/lab/production-receipt.json',import.meta.url)))
const endpoint='https://example.test/api/production'
const expectedHistory=local.historyPda
const invite='5'.repeat(64)
const stages=['Vendimia','Fermentación','Crianza','Embotellado']
function fixture(completed=1,pendingStage=null){
  return {network:'devnet',serial:'0401',history:expectedHistory,nft:completed===4?local.nft:null,
    completed,pendingStage,metadataSha256:completed===4?local.metadataSha256:null,
    stages:stages.map((name,i)=>({stage:i+1,name,signer:local.stages[i].actor,commitment:local.stages[i].commitment,
      status:i+1<=completed?'finalized':i+1===pendingStage?'pending':'not_started'})),
    receipts:local.stages.slice(0,completed).map((stage,i)=>({stage:i+1,signature:stage.signature,slot:100+i,explorer:'https://explorer.solana.com/tx/'+stage.signature+'?cluster=devnet'})),
  }
}

test('production only accepts the fixed pinned HTTPS route',()=>{
  const input={configured:'/api/production',origin:'https://example.test',expectedHistory}
  assert.equal(resolveProductionEndpoint(input),endpoint)
  assert.equal(resolveProductionEndpoint({...input,configured:undefined}),null)
  assert.equal(resolveProductionEndpoint({...input,configured:'https://evil.test/api/production'}),null)
  assert.equal(resolveProductionEndpoint({...input,origin:'http://example.test'}),null)
  assert.equal(resolveProductionEndpoint({...input,expectedHistory:null}),null)
})

test('no different network, repeated signer, pending receipt or arbitrary explorer can render as proof',()=>{
  const r=fixture(1,2)
  assert.deepEqual(parseDevnetState(r,expectedHistory),r)
  assert.throws(()=>parseDevnetState({...r,network:'local-litesvm-only'},expectedHistory),/BAD_STATE/)
  assert.throws(()=>parseDevnetState(r,local.issuer),/BAD_STATE/)
  const changeLink=structuredClone(r)
  changeLink.receipts[0].explorer='https://evil.test'
  assert.throws(()=>parseDevnetState(changeLink,expectedHistory),/BAD_STATE/)
  const badPending=structuredClone(r)
  badPending.receipts[0].stage=2
  assert.throws(()=>parseDevnetState(badPending,expectedHistory),/BAD_STATE/)
  const repeated=structuredClone(r)
  repeated.stages[1].signer=repeated.stages[0].signer
  assert.throws(()=>parseDevnetState(repeated,expectedHistory),/BAD_STATE/)
  assert.doesNotThrow(()=>parseDevnetState(fixture(4),expectedHistory))
})

test('only the selected stage sent; invitation is a header and redirects fail closed',async()=>{
  const state=fixture(1,2)
  const request=async(url,options)=>{
    assert.equal(url,endpoint)
    assert.equal(options.redirect,'error')
    assert.equal(options.cache,'no-store')
    assert.equal(options.headers.Authorization,'Bearer '+invite)
    assert.equal(options.body,'{"stage":2}')
    return new Response(JSON.stringify(state),{status:202,headers:{'content-type':'application/json; charset=utf-8'}})
  }
  assert.deepEqual(await requestProduction({endpoint,expectedHistory,invite,stage:2,request}),state)
  await assert.rejects(requestProduction({endpoint,expectedHistory,invite,stage:0,request}),/BAD_STAGE/)
  await assert.rejects(requestProduction({endpoint:endpoint+'?oops',expectedHistory,invite,stage:2,request}),/BAD_ENDPOINT/)
})
