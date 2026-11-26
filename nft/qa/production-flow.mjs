import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { PublicKey, Keypair, Transaction, ComputeBudgetProgram } from '@solana/web3.js'
import { getBase58Decoder, getTransactionDecoder } from '@solana/kit'
import { create, deserializeAssetV1, mplCore } from '@metaplex-foundation/mpl-core'
import { generateSigner, lamports, publicKey, signerIdentity, transactionBuilder } from '@metaplex-foundation/umi'
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults'
import { FailedTransactionMetadata, LiteSVM } from 'litesvm'
import { buildWrite, lookup } from '../../web/src/protocol.js'
import { LOT } from '../../web/src/manifest.js'
import { buildStage, configureRoles, productionHistory, readProduction, stageMessage, PRODUCTION_STEPS } from '../../web/src/production.js'
import { buildMetadata, CORE_PROGRAM, encodeMetadata, SERIAL, sha256, verifyStagedBinding } from '../metadata.mjs'

assert(process.argv[2], 'Pass official Core 0.15.3 SBF path')
const coreBytes = readFileSync(process.argv[2])
assert.equal(sha256(coreBytes),'5b4dacdae4af476d3c9d8aa6712883f559ba0e13705f9b244d96d1fd0dd56ce5')
const terruaBytes = readFileSync(new URL('../../target/deploy/terrua_program.so', import.meta.url))
const svm = new LiteSVM().withSigverify(true).withBlockhashCheck(true).withTransactionHistory(100n)
const program = Keypair.generate().publicKey
svm.addProgram(program.toBase58(), terruaBytes)
svm.addProgram(CORE_PROGRAM, coreBytes)
const umi = createUmi('http://127.0.0.1:1').use(mplCore())
umi.rpc = new Proxy({}, { get() { throw new Error('Network disabled in this local QA') } })
const issuer = generateSigner(umi)
const issuerKey = Keypair.fromSecretKey(issuer.secretKey)
const sponsor = generateSigner(umi)
const sponsorKey = Keypair.fromSecretKey(sponsor.secretKey)
const roles = Array.from({length:4}, () => generateSigner(umi))
const roleKeys = roles.map(role => Keypair.fromSecretKey(role.secretKey))
const roleAddresses = roles.map(role => role.publicKey)
const destination = generateSigner(umi)
const conflicting = generateSigner(umi)
umi.use(signerIdentity(sponsor))
for (const a of [issuer.publicKey, sponsor.publicKey]) {
  const result = svm.airdrop(a, 2_000_000_000n)
  assert(result && !(result instanceof FailedTransactionMetadata))
}

const config = { program, issuer: issuerKey.publicKey, lotId: LOT.id }
const manifestHash = sha256(Buffer.from(JSON.stringify(LOT)))
const hashes = PRODUCTION_STEPS.map((item,i) => sha256(stageMessage(config,SERIAL,i+1,item,manifestHash)))
const history = productionHistory(config,SERIAL).toBase58()
const metadataUri = 'https://terrua.test/nft/0401-production.json'

let sequence = 0
function getAccountInfo(k) {
  const item = svm.getAccount(k.toBase58())
  return item.exists ? { owner:new PublicKey(item.programAddress), executable:item.executable, data:item.data } : null
}
const adapter = { getAccountInfo, getMultipleAccountsInfo: keys => keys.map(getAccountInfo) }
const read = () => readProduction(adapter, config, SERIAL)
const readBottle = () => lookup(adapter, config, SERIAL, Buffer.from(manifestHash,'hex'))

function send(wire, expectedSuccess = true, diagnostic = null) {
  assert(wire.length <= 1232, `Transaction exceeds network wire maximum: ${wire.length}`)
  const result = svm.sendTransaction(getTransactionDecoder().decode(wire))
  const failed = result instanceof FailedTransactionMetadata
  assert.equal(!failed, expectedSuccess, result.toString())
  const meta = failed ? result.meta() : result
  const signature = getBase58Decoder().decode(meta.signature())
  assert(svm.getTransaction(signature))
  if (diagnostic) assert(meta.logs().some(x => x.includes(diagnostic)), JSON.stringify(meta.logs()))
  return { signature, accepted: !failed, bytes: wire.length, computeUnits: Number(meta.computeUnitsConsumed()) }
}
function sendNative(ix, signer = issuerKey, success = true, diagnostic = null) {
  const tx = new Transaction({ feePayer: sponsorKey.publicKey, recentBlockhash: svm.latestBlockhash() })
  tx.add(ComputeBudgetProgram.setComputeUnitLimit({units: 200_000+(++sequence)}), ix)
  tx.sign(sponsorKey, signer)
  return send(tx.serialize(), success, diagnostic)
}
function step(n, actor, final = null) {
  return buildStage(config, SERIAL, n, Buffer.from(hashes[n-1], 'hex'), {
    actor: actor.publicKey, payer: sponsorKey.publicKey,
    ...(final ? { asset: new PublicKey(final.anchor.coreAsset), metadataSha256: Buffer.from(sha256(final.bytes),'hex') } : {}),
  })
}
function item(ix, signers = [sponsor,roles[3]]) {
  return transactionBuilder([{
    instruction: { programId: publicKey(ix.programId.toBase58()), keys: ix.keys.map(k =>
      ({ ...k, pubkey: publicKey(k.pubkey.toBase58()) })), data: ix.data },
    signers, bytesCreatedOnChain: 0,
  }])
}
function coreMint(asset) {
  const anchor = {
    network:'local-svm', issuer:issuer.publicKey, registryProgram:program.toBase58(),
    coreAsset:asset.publicKey, verifyBaseUrl:'https://terrua.test/verify', imageUrl:'https://terrua.test/art/0401.png', imageType:'image/png',
    productionProof:{ history, commitments:hashes, roles:roleAddresses },
  }
  const meta = buildMetadata(anchor)
  const bytes = encodeMetadata(meta)
  const mint = create(umi,{ asset, authority:roles[3], payer:sponsor, owner:issuer.publicKey, updateAuthority:issuer.publicKey,
    name:meta.name, uri:metadataUri, plugins:[{type:'Attributes',attributeList:[{key:'metadata_sha256',value:sha256(bytes)}]},
      {type:'ImmutableMetadata'}] })
  return { mint, bytes, anchor, meta }
}
async function sign(builder) {
  return umi.transactions.serialize(await builder.setBlockhash(svm.latestBlockhash()).buildAndSign(umi))
}

sendNative(buildWrite(config,'create',Buffer.from(manifestHash,'hex')))
sendNative(buildWrite(config,'issue',SERIAL))
const bottle = await readBottle(); assert.equal(bottle.status,'issued')
assert.equal((await read()).completed,0)
assert.equal((await read()).roles.length,0)
const invalidSetup = configureRoles(config,SERIAL,roleKeys.map(r=>r.publicKey),sponsorKey.publicKey)
Buffer.from(invalidSetup.data.subarray(5,37)).copy(invalidSetup.data,37)
const duplicateRoles = sendNative(invalidSetup,issuerKey,false,'custom program error: 0x5')
assert.equal((await read()).roles.length,0)
const roleInit = sendNative(configureRoles(config,SERIAL,roleKeys.map(r=>r.publicKey),sponsorKey.publicKey))
assert.deepEqual((await read()).roles,roleAddresses)
const alreadyConfigured = sendNative(configureRoles(config,SERIAL,roleKeys.map(r=>r.publicKey),sponsorKey.publicKey),
  issuerKey,false,'custom program error: 0x1')
const outOfOrder = sendNative(step(2,roleKeys[1]),roleKeys[1],false,'custom program error: 0x3')
const stage1 = sendNative(step(1,roleKeys[0]),roleKeys[0])
assert.equal((await read()).completed,1)
const duplicate = sendNative(step(1,roleKeys[0]),roleKeys[0],false,'custom program error: 0x3')
const unauthorized = sendNative(step(2,roleKeys[2]),roleKeys[2],false,'custom program error: 0x5')
const sponsorNotARole = sendNative(step(2,sponsorKey),sponsorKey,false,'custom program error: 0x5')
const stage2 = sendNative(step(2,roleKeys[1]),roleKeys[1])
const stage3 = sendNative(step(3,roleKeys[2]),roleKeys[2])
assert.deepEqual((await read()).commitments,hashes.slice(0,3))
const final = coreMint(destination)
const missingMint = sendNative(step(4,roleKeys[3],final),roleKeys[3],false,'custom program error: 0x4')
assert.equal((await read()).completed,3)

// Force a genuine Core failure after Terruá approval, proving atomic rollback.
const alreadyExists = coreMint(conflicting)
send(await sign(alreadyExists.mint))
const invalidFinal = send(await sign(item(step(4,roleKeys[3],alreadyExists)).add(alreadyExists.mint)), false,
  'Program CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d failed')
assert.equal((await read()).completed,3,'Core failure must roll back stage 4')
assert.equal((await read()).coreAsset,null)
assert.equal((await read()).metadataSha256,null)

const stage4 = send(await sign(item(step(4,roleKeys[3],final)).add(final.mint)))
const proof = await read()
assert.deepEqual(proof, { history, completed:4, commitments:hashes, coreAsset:destination.publicKey,
  metadataSha256:sha256(final.bytes), roles:roleAddresses })
assert.deepEqual(final.meta.terrua.production.commitments,proof.commitments)
const raw = svm.getAccount(destination.publicKey)
assert(raw.exists)
const asset = deserializeAssetV1({ publicKey:publicKey(destination.publicKey), owner:publicKey(raw.programAddress),
  data:raw.data, lamports:lamports(raw.lamports), executable:raw.executable })
assert.equal(asset.owner,issuer.publicKey)
const path = {rawOwner:raw.programAddress,asset,metadataBytes:final.bytes,config:final.anchor,metadataUri,
  production:proof, bottle}
const verified = verifyStagedBinding(path)
assert.equal(verified.bottlePda,bottle.bottle.toBase58())
assert.throws(() => verifyStagedBinding({...path,metadataBytes:Buffer.concat([final.bytes,Buffer.of(32)])}), /Metadata does not match/)
assert.throws(() => verifyStagedBinding({...path,production:{...proof,metadataSha256:'1'.repeat(64)}}), /Metadata does not match/)
const requested = [stage1,stage2,stage3,stage4]
assert.equal(new Set(requested.map(x=>x.signature)).size,4)
const report = {
  scope:'local-litesvm-only', contractSha256:sha256(terruaBytes), coreSbfSha256:sha256(coreBytes),
  issuer:issuer.publicKey, sponsor:sponsor.publicKey, roles:roleAddresses, registryProgram:program.toBase58(), bottlePda:verified.bottlePda,
  historyPda:history, nft:destination.publicKey, metadataSha256:verified.metadataSha256,
  metadata:final.meta, productionStatus:'4/4', stages:requested.map((r,i)=>({...r,...PRODUCTION_STEPS[i],commitment:hashes[i],actor:roleAddresses[i]})),
  checks:{duplicateRoles,roleInit,alreadyConfigured,outOfOrder,duplicate,unauthorized,sponsorNotARole,missingMint,coreFailureRolledBack:invalidFinal},
}
if (process.env.TERRUA_PRODUCTION_RECEIPT) writeFileSync(process.env.TERRUA_PRODUCTION_RECEIPT,JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify(report,null,2))
