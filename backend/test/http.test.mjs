import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { coordinator, createHandler, digest, journal } from '../core.mjs'

const origin='https://demo.example.org'
const scope=digest('devnet+fixed deployment')
const expected={roles:['role1','role2','role3','role4'],commitments:['hash1','hash2','hash3','hash4'],history:'historyPda',
  asset:'assetPda',metadataSha256:'metadataDigest'}
const tkn=randomBytes(32).toString('hex')

function fakeChain(){
  let prepared=0,sends=0,height=5,completed=0,verifyFail=false,receiptFail=false,assetFail=false
  const transactions=new Map()
  let bogus=false,networkMismatch=false
  return {
    get count(){return sends},get prepared(){return prepared},get completed(){return completed},
    blockChain(){networkMismatch=true}, wrongState(){bogus=true}, wrongReceipt(){receiptFail=true}, restoreReceipt(){receiptFail=false}, wrongAsset(){assetFail=true},
    timeout(){verifyFail=true}, advance(){height+=100},
    finalize(stage,{error=false}={}) {
      const item=Array.from(transactions.values()).filter(x=>x.stage===stage).at(-1)
      assert(item&&!item.finalized);item.finalized=true;item.slot=stage*100
      if(error)item.error=true;else completed=stage
    },
    async verifyContext(){ if(networkMismatch) throw Error('SECRET_DO_NOT_LEAK') },
    async read() {return {completed,history:expected.history,roles:bogus?expected.roles.slice().reverse():expected.roles,
      commitments:expected.commitments.slice(0,completed),coreAsset:completed===4?expected.asset:null,metadataSha256:completed===4?expected.metadataSha256:null}},
    async prepare(stage){prepared++; return {id:('A'.repeat(63)+'B23456789CDEF'[prepared]),height:height+1,stage}},
    async send(tx){sends++; if(verifyFail){verifyFail=false;throw Error('SECRET_DO_NOT_LEAK')}; transactions.set(tx.id,tx)},
    async status(id){const item=transactions.get(id); return !item?null:item.finalized ?
      {confirmationStatus:'finalized',err:item.error?{InstructionError:'NO'}:null,slot:item.slot}:{confirmationStatus:'processed'}},
    async height(){return height},
    async verifyReceipt(stage,id,slot){const t=transactions.get(id);assert.equal(t.stage,stage);assert.equal(t.slot,slot);if(receiptFail)throw Error('NO_MATCH')},
    async verifyAsset(){assert.equal(completed,4);if(assetFail)throw Error('INVALID_ASSET')},
  }
}

async function open(t,{fake=fakeChain(),path=':memory:',network='local-fixture'}={}){
  const db=journal(path,scope)
  const handler=createHandler({origin,tokenHash:digest(tkn),controller:coordinator({chain:fake,db,expected,network})})
  const server=createServer(handler)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  let closed=false
  const close=async()=>{if(!closed){closed=true;await new Promise(r=>server.close(r));db.close()}}
  t.after(close)
  const call=async ({method='GET',url='/api/production',body,headers={}}={})=>{
    const r=await fetch('http://127.0.0.1:'+server.address().port+url,{method,
      headers:{authorization:'Bearer '+tkn,origin,...(body?{'content-type':'application/json'}:{}),...headers},body})
    return {code:r.status,data:await r.json(),headers:r.headers}
  }
  return {fake,call,close}
}

test('loopback HTTP: unauthorized, cross-origin, malformed, wrong network and wrong role state never sign',async t=>{
  const {fake,call}=await open(t)
  const post=(body,headers)=>call({method:'POST',body,headers})
  assert.equal((await post('{"stage":1}',{authorization:'Bearer '+randomBytes(32).toString('hex')})).code,401)
  assert.equal((await post('{"stage":1}',{origin:'https://other.example.org'})).code,403)
  assert.equal((await post('{"stage":1,"stage":2}')).code,400)
  assert.equal((await post('{"stage":1,"tx":"eA=="}')).code,400)
  assert.equal((await post('{"stage":0}')).code,400)
  assert.equal((await post('a'.repeat(35))).code,413)
  assert.equal((await post('{"stage":1}',{'content-type':'text/plain'})).code,415)
  assert.equal((await call({url:'/api/production?stage=1'})).code,404)
  assert.equal((await post('{"stage":2}')).data.code,'OUT_OF_ORDER')
  fake.wrongState()
  assert.equal((await post('{"stage":1}')).data.code,'CHAIN_STATE_MISMATCH')
  fake.blockChain()
  assert.deepEqual((await post('{"stage":1}')).data,{code:'SERVICE_UNAVAILABLE'})
  assert.equal(fake.prepared,0)
})

test('loopback HTTP: four fixed roles, serialized stages, finalized receipts and no public links on local cluster', async t=>{
  const {fake,call}=await open(t)
  for(let i=1;i<=4;i++){
    const post=()=>call({method:'POST',body:JSON.stringify({stage:i})})
    const a=await post()
    assert.equal(a.code,202);assert.equal(a.data.pendingStage,i);assert.equal(a.data.receipts.length,i-1)
    const b=await post()
    assert.equal(b.code,202);assert.equal(fake.count,i)
    fake.finalize(i)
    const c=await call()
    assert.equal(c.code,200);assert.equal(c.data.completed,i);assert.equal(c.data.receipts[i-1].slot,i*100)
    assert.equal(c.data.stages[i-1].signer,expected.roles[i-1])
    c.data.receipts.forEach(r=>assert(!('explorer' in r)))
    assert.equal(c.headers.get('cache-control'),'no-store')
    assert.equal((await post()).code,200);assert.equal(fake.count,i)
  }
  assert.equal((await call()).data.nft,expected.asset)
  fake.wrongAsset()
  assert.equal((await call()).code,503)
})

test('loopback HTTP: ambiguous send stays pending across restart, then retries only after final blockhash expiry',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'terrua-journal-'))
  try {
    const path=join(dir,'state.sqlite')
    const fake=fakeChain();fake.timeout()
    const a=await open(t,{fake,path})
    const stage={method:'POST',body:'{"stage":1}'}
    assert.equal((await a.call(stage)).code,202)
    assert.equal(fake.count,1)
    await a.close()
    assert.throws(()=>journal(path,digest('incompatible scope')),/JOURNAL_SCOPE_MISMATCH/)
    const b=await open(t,{fake,path})
    assert.equal((await b.call(stage)).code,202)
    assert.equal(fake.count,1)
    fake.advance()
    assert.equal((await b.call(stage)).code,202)
    assert.equal(fake.count,2)
    fake.finalize(1,{error:true})
    assert.equal((await b.call(stage)).data.code,'ATTEMPTS_EXHAUSTED')
    assert.equal(fake.count,2)
    await b.close()
  } finally {rmSync(dir,{recursive:true,force:true})}
})

test('a finalized matching state does not expose an explorer link until the exact tx body also verifies',async t=>{
  const {fake,call}=await open(t,{network:'devnet'})
  assert.equal((await call({method:'POST',body:'{"stage":1}'})).code,202)
  fake.finalize(1);fake.wrongReceipt()
  assert.equal((await call()).code,503)
  fake.restoreReceipt()
  const r=await call()
  assert.equal(r.code,200)
  assert.equal(r.data.receipts.length,1)
  assert.equal(r.data.receipts[0].explorer,'https://explorer.solana.com/tx/'+r.data.receipts[0].signature+'?cluster=devnet')
})

test('concurrent HTTP submits cause only one wire send',async t=>{
  const {fake,call}=await open(t)
  const action={method:'POST',body:'{"stage":1}'}
  const results=await Promise.all(Array.from({length:12},()=>call(action)))
  assert(results.every(row=>[202,429].includes(row.code)))
  assert.equal(fake.count,1)
})
