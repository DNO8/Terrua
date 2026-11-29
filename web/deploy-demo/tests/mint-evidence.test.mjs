import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import {verifyEvidence,expected} from '../acunar/evidence.mjs'
const read=f=>readFile(new URL('../nft/lab/'+f,import.meta.url))
const raw=await read('production-metadata.json')
const r=JSON.parse(await read('production-receipt.json'))
test('checks actual file bytes against the pinned SHA-256',async()=>{
  const x=await verifyEvidence(r,raw)
  assert.equal(x.digest,expected.hash)
  assert.equal(x.metadata.terrua.serial,'0401')
})
test('rejects metadata changed by a single byte',async()=>{
  await assert.rejects(verifyEvidence(r,Buffer.concat([raw,Buffer.from(' ')])))
})
test('rejects wrong asset, scope, duplicate roles, or shuffled signatures',async()=>{
  for(const mutate of [x=>x.nft='other',x=>x.scope='devnet',x=>x.roles[1]=x.roles[0],x=>x.stages.reverse(),x=>x.stages[0].signature=x.stages[1].signature]){
    const x=structuredClone(r);mutate(x);await assert.rejects(verifyEvidence(x,raw))
  }
})
