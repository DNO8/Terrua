import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, chmodSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { createRequire } from 'node:module'
import { Keypair, PublicKey, Transaction } from '@solana/web3.js'
import { coordinator, createHandler, digest, journal } from '../core.mjs'
import { devnetAdapter } from '../solana.mjs'
import { chainFile } from '../shared-path.mjs'
const { buildWrite } = await import(chainFile('web/src/protocol.js'))
const { configureRoles } = await import(chainFile('web/src/production.js'))
const { LOT } = await import(chainFile('web/src/manifest.js'))
const { CORE_PROGRAM } = await import(chainFile('nft/metadata.mjs'))

const require=createRequire(chainFile('nft/package.json'))
const {LiteSVM,FailedTransactionMetadata}=require('litesvm')
const {getTransactionDecoder,getBase58Decoder}=require('@solana/kit')
const svm=new LiteSVM().withSigverify(true).withBlockhashCheck(true).withTransactionHistory(100n)
const core=new PublicKey(CORE_PROGRAM)
const program=Keypair.generate().publicKey, issuer=Keypair.generate(), payer=Keypair.generate()
const loader=new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111')
const [programData]=PublicKey.findProgramAddressSync([program.toBuffer()],loader)
const roles=Array.from({length:4},()=>Keypair.generate())
const build=readFileSync(chainFile('target/deploy/terrua_program.so'))
assert(process.argv[2],'Provide official Core SBF path')
const coreBytes=readFileSync(process.argv[2])
assert.equal(digest(coreBytes),'5b4dacdae4af476d3c9d8aa6712883f559ba0e13705f9b244d96d1fd0dd56ce5')
svm.addProgram(program.toBase58(), build)
svm.addProgram(CORE_PROGRAM, coreBytes)
assert(!(svm.airdrop(issuer.publicKey.toBase58(),1_000_000_000n) instanceof FailedTransactionMetadata))
assert(!(svm.airdrop(payer.publicKey.toBase58(),20_000_000n) instanceof FailedTransactionMetadata))
const config={program,issuer:issuer.publicKey,lotId:LOT.id}
const manifest=Buffer.from(digest(Buffer.from(JSON.stringify(LOT))),'hex')
const currentBlock=()=>svm.latestBlockhash()
const send=wire=>{
  const r=svm.sendTransaction(getTransactionDecoder().decode(wire))
  assert(!(r instanceof FailedTransactionMetadata),String(r))
  return getBase58Decoder().decode(r.signature())
}
for(const ix of [
  buildWrite(config,'create',manifest),
  buildWrite(config,'issue',401),
  configureRoles(config,401,roles.map(x=>x.publicKey),issuer.publicKey),
]){
  const t=new Transaction({recentBlockhash:currentBlock(),feePayer:issuer.publicKey}).add(ix)
  t.sign(issuer);send(t.serialize())
}
const db=journal(':memory:',digest('local'));
const recorded=new Map()
function getAccountInfo(k){
  if(k.equals(program)){
    const data=Buffer.alloc(36);data.writeUInt32LE(2);programData.toBuffer().copy(data,4)
    return {owner:loader,executable:true,data}
  }
  if(k.equals(programData)){
    const header=Buffer.alloc(45);header.writeUInt32LE(3)
    return {owner:loader,executable:false,data:Buffer.concat([header,build])}
  }
  if(k.equals(core)) return {owner:loader,executable:true,data:Buffer.alloc(36)}
  const a=svm.getAccount(k.toBase58())
  return a.exists?{owner:new PublicKey(a.programAddress),executable:a.executable,data:Buffer.from(a.data),lamports:Number(a.lamports)}:null
}
const connection={
  getGenesisHash:async()=>'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG',
  getAccountInfo,
  getMultipleAccountsInfo:async entries=>entries.map(getAccountInfo),
  getSignatureStatuses:async ids=>({value:ids.map(id=>recorded.has(id)?{confirmationStatus:'finalized',err:null,slot:recorded.get(id).slot}:null)}),
  getBlockHeight:async()=>5,
  getTransaction:async id=>recorded.get(id),
  getBalance:async pub=>Number(svm.getBalance(pub.toBase58())),
  getLatestBlockhash:async()=>({blockhash:currentBlock(),lastValidBlockHeight:50}),
  getFeeForMessage:async m=>({value:5000*m.header.numRequiredSignatures}),
  sendRawTransaction:async wire=>{
    const t=Transaction.from(wire)
    const id=send(wire), slot=recorded.size+150
    recorded.set(id,{slot,version:'legacy',meta:{err:null},transaction:{message:t.compileMessage(),signatures:[id]},size:wire.length})
    return id
  },
}
const values={
  TERRUA_ENABLE_DEVNET_WRITES:'true',TERRUA_PROGRAM:program.toBase58(),TERRUA_ISSUER:issuer.publicKey.toBase58(),
  TERRUA_PROGRAM_SHA256:digest(build),TERRUA_ROLE_ADDRESSES:roles.map(x=>x.publicKey.toBase58()).join(','),
  TERRUA_HARVEST_KEY:JSON.stringify([...roles[0].secretKey]),TERRUA_FERMENTATION_KEY:JSON.stringify([...roles[1].secretKey]),
  TERRUA_AGING_KEY:JSON.stringify([...roles[2].secretKey]),TERRUA_BOTTLING_KEY:JSON.stringify([...roles[3].secretKey]),
  TERRUA_PAYER_KEY:JSON.stringify([...payer.secretKey]),TERRUA_METADATA_ORIGIN:'https://wine.example.org',
  TERRUA_METADATA_URI:'https://wine.example.org/nft/0401.json',TERRUA_VERIFY_URL:'https://wine.example.org/verify',
  TERRUA_IMAGE_URL:'https://wine.example.org/nft/0401.png',
}
assert.throws(()=>devnetAdapter({...values,TERRUA_ENABLE_DEVNET_WRITES:'false'},{connection}),/DEVNET_WRITES_DISABLED/)
assert.throws(()=>devnetAdapter({...values,TERRUA_FERMENTATION_KEY:values.TERRUA_HARVEST_KEY},{connection}),/ROLE_ADDRESS_MISMATCH/)
const secretTemp=mkdtempSync(join(tmpdir(),'terrua-fixture-secrets-'))
try {
  const secret=join(secretTemp,'role.json'), link=join(secretTemp,'link.json')
  writeFileSync(secret,values.TERRUA_HARVEST_KEY,{mode:0o600})
  symlinkSync(secret,link)
  const fileEnv=filename=>({...values,TERRUA_HARVEST_KEY:undefined,TERRUA_HARVEST_KEY_FILE:filename})
  assert.equal(devnetAdapter(fileEnv(secret),{connection}).expected.roles[0],roles[0].publicKey.toBase58())
  assert.throws(()=>devnetAdapter({...values,TERRUA_HARVEST_KEY_FILE:secret},{connection}),/ROLE_KEY_SOURCE_AMBIGUOUS/)
  assert.throws(()=>devnetAdapter(fileEnv(link),{connection}),/ROLE_KEY_FILE_NOT_PRIVATE/)
  chmodSync(secret,0o644)
  assert.throws(()=>devnetAdapter(fileEnv(secret),{connection}),/ROLE_KEY_FILE_NOT_PRIVATE/)
} finally {rmSync(secretTemp,{force:true,recursive:true})}
let published
const chain=devnetAdapter(values,{connection,metadataFetch:async ()=>new Response(published,{headers:{'content-type':'application/json'}})})
published=Buffer.from('{"wrong":true}')
const controller=coordinator({chain,db,expected:chain.expected,network:'local-litesvm'})
const origin='https://qa.example.org', invite=randomBytes(32).toString('hex')
const server=createServer(createHandler({origin,tokenHash:digest(invite),controller}))
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
async function call(stage){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/production',{
    method:stage?'POST':'GET',headers:{origin,authorization:'Bearer '+invite,'content-type':'application/json'},
    ...(stage?{body:JSON.stringify({stage})}:{})})
  return [r.status,await r.json()]
}
try{
  assert.equal((await call())[1].completed,0)
  for(let i=1;i<=3;i++){
    const [code,body]=await call(i)
    assert.equal(code,200,JSON.stringify(body));assert.equal(body.completed,i)
  }
  assert.deepEqual(await call(4),[503,{code:'METADATA_BYTES_MISMATCH'}])
  assert.equal(recorded.size,3)
  published=chain.metadataBytes
  const [code,body]=await call(4)
  assert.equal(code,200,JSON.stringify(body));assert.equal(body.completed,4);assert.equal(body.receipts.length,4)
  assert.equal(body.nft,chain.expected.asset)
  assert.equal(body.metadataSha256,digest(chain.metadataBytes))
  assert.equal(recorded.size,4)
  assert(body.receipts.every(r=>!r.explorer))
  for(const [i,row] of body.receipts.entries()){
    const tx=recorded.get(row.signature)
    const m=tx.transaction.message
    const signed=m.accountKeys.slice(0,m.header.numRequiredSignatures).map(p=>p.toBase58())
    assert(signed.includes(roles[i].publicKey.toBase58()))
    assert.equal(signed[0],payer.publicKey.toBase58())
    assert.equal(signed.length,i===3?3:2)
    assert(!roles.some((other,j)=>j!==i&&signed.includes(other.publicKey.toBase58())))
  }
  const last=body.receipts[3].signature
  console.log(JSON.stringify({scope:'http + genuine role-aware Terruá/Core execution in local LiteSVM, no Devnet',stages:body.stages,
    receipts:body.receipts,nft:body.nft,metadataSha256:body.metadataSha256,lastWireBytes:recorded.get(last).size},null,2))
} finally {await new Promise(resolve=>server.close(resolve));db.close()}
