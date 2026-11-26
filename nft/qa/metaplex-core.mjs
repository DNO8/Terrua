import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { ComputeBudgetProgram, Keypair, PublicKey, Transaction } from '@solana/web3.js'
import { getBase58Decoder, getTransactionDecoder } from '@solana/kit'
import { create, deserializeAssetV1, mplCore, update } from '@metaplex-foundation/mpl-core'
import { generateSigner, lamports, publicKey, signerIdentity } from '@metaplex-foundation/umi'
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults'
import { FailedTransactionMetadata, LiteSVM } from 'litesvm'
import { buildWrite, lookup } from '../../web/src/protocol.js'
import { LOT } from '../../web/src/manifest.js'
import { bindingMessage, buildMetadata, coreAttributes, CORE_PROGRAM, encodeMetadata, SERIAL, sha256, verifyBinding } from '../metadata.mjs'

const artifactPath = process.argv[2]
assert(artifactPath, 'Pass the official Metaplex v0.15.3 .so path')
const coreBytes = readFileSync(artifactPath)
assert.equal(sha256(coreBytes), '5b4dacdae4af476d3c9d8aa6712883f559ba0e13705f9b244d96d1fd0dd56ce5')
const terruaBytes = readFileSync(new URL('../../target/deploy/terrua_program.so', import.meta.url))
const svm = new LiteSVM().withSigverify(true).withBlockhashCheck(true).withTransactionHistory(100n)
const registry = Keypair.generate().publicKey
svm.addProgram(registry.toBase58(), terruaBytes)
svm.addProgram(CORE_PROGRAM, coreBytes)

// No blockchain RPC even if a future SDK call changes unexpectedly.
const umi = createUmi('http://127.0.0.1:1').use(mplCore())
umi.rpc = new Proxy({}, { get() { throw new Error('Network disabled in this local QA') } })
const issuer = generateSigner(umi)
const nft = generateSigner(umi)
const other = generateSigner(umi)
const fakeAsset = generateSigner(umi)
umi.use(signerIdentity(issuer))
for (const a of [issuer, other]) {
  const funded = svm.airdrop(a.publicKey, 2_000_000_000n)
  assert(funded && !(funded instanceof FailedTransactionMetadata))
}

function send(wire, allowFailure = false) {
  const value = svm.sendTransaction(getTransactionDecoder().decode(wire))
  const failed = value instanceof FailedTransactionMetadata
  assert.equal(failed, allowFailure, value.toString())
  const meta = failed ? value.meta() : value
  const signature = getBase58Decoder().decode(meta.signature())
  assert(svm.getTransaction(signature), 'Transaction missing from local history')
  return { signature, accepted: !failed, logs: meta.logs(), computeUnits: Number(meta.computeUnitsConsumed()) }
}

const authority = Keypair.fromSecretKey(issuer.secretKey)
const registryConfig = { program: registry, issuer: authority.publicKey, lotId: LOT.id }
const lotHash = Buffer.from(sha256(Buffer.from(JSON.stringify(LOT))), 'hex')
for (const [action, value] of [['create', lotHash], ['issue', SERIAL]]) {
  const tx = new Transaction({ feePayer: authority.publicKey, recentBlockhash: svm.latestBlockhash() })
  tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 }), buildWrite(registryConfig, action, value))
  tx.sign(authority)
  send(tx.serialize())
}

const adapter = {
  async getMultipleAccountsInfo(keys, commitment) {
    assert.equal(commitment, 'finalized')
    return keys.map(k => {
      const a = svm.getAccount(k.toBase58())
      return a.exists ? { owner: new PublicKey(a.programAddress), data: a.data, executable: a.executable } : null
    })
  },
}
const readRegistry = async () => lookup(adapter, registryConfig, SERIAL, lotHash)
const active = await readRegistry()
assert.equal(active.status, 'issued')
const metadataUri = 'https://terrua.test/nft/0401.json'
const config = {
  network: 'local-svm', issuer: issuer.publicKey, registryProgram: registry.toBase58(), coreAsset: nft.publicKey,
  verifyBaseUrl: 'https://terrua.test/verify', imageUrl: 'https://terrua.test/art/0401.png', imageType: 'image/png',
}
const metadata = buildMetadata(config)
const bytes = encodeMetadata(metadata)
assert.equal(active.bottle.toBase58(), metadata.terrua.registry_pda)
const signature = await issuer.signMessage(bindingMessage(metadata, metadataUri, sha256(bytes)))
const fields = coreAttributes(metadata, metadataUri, bytes, signature)
const createAsset = (asset, identity, attributes = fields) => create(umi, {
  asset, authority: identity, payer: identity, owner: issuer.publicKey, updateAuthority: issuer.publicKey,
  name: metadata.name, uri: metadataUri, plugins: [
    { type: 'Attributes', attributeList: attributes }, { type: 'ImmutableMetadata' },
  ],
})
const signed = await createAsset(nft, issuer).setBlockhash(svm.latestBlockhash()).buildAndSign(umi)
const mint = send(umi.transactions.serialize(signed))
assert(svm.getAccount(nft.publicKey).exists, 'No Metaplex Core state')

function readAsset(assetAddress) {
  const raw = svm.getAccount(assetAddress)
  assert(raw.exists)
  return { rawOwner: raw.programAddress, asset: deserializeAssetV1({
    publicKey: publicKey(assetAddress), owner: publicKey(raw.programAddress), executable: raw.executable,
    data: raw.data, lamports: lamports(raw.lamports),
  }) }
}
const decoded = readAsset(nft.publicKey)
assert.equal(decoded.asset.owner, issuer.publicKey)
assert.equal(decoded.asset.updateAuthority.address, issuer.publicKey)
const verifySignature = (message, sig, expectedSigner) => umi.eddsa.verify(message, sig, publicKey(expectedSigner))
const check = opts => verifyBinding({
  ...decoded, metadataBytes: bytes, config, metadataUri, verifySignature, ...opts,
})
const receipt = check({})
assert.equal(receipt.bottlePda, active.bottle.toBase58())
assert.throws(() => check({ metadataBytes: Buffer.concat([bytes, Buffer.of(32)]) }), /Metadata does not match/)
assert.throws(() => check({ rawOwner: registry.toBase58() }), /Unexpected asset/)
assert.throws(() => check({ verifySignature: () => false }), /Issuer signature invalid/)

// Prove that the official Core program rejects changes to the immutable metadata.
const change = await update(umi, { asset: decoded.asset, authority: issuer,
  name: 'Changed', uri: 'https://terrua.test/nft/incorrect.json' })
  .setBlockhash(svm.latestBlockhash()).buildAndSign(umi)
const immutableRejected = send(umi.transactions.serialize(change), true)
assert.equal(readAsset(nft.publicKey).asset.uri, metadataUri)

// An outsider may create their own Core asset with copied text/attributes and
// claim arbitrary addresses; the issuer signature binds the legitimate asset ID.
const forgedConfig = { ...config, coreAsset: fakeAsset.publicKey }
const forgedMeta = buildMetadata(forgedConfig)
const forgedBytes = encodeMetadata(forgedMeta)
const forgedFields = coreAttributes(forgedMeta, metadataUri, forgedBytes, signature)
const copy = await createAsset(fakeAsset, other, forgedFields).setBlockhash(svm.latestBlockhash()).buildAndSign(umi)
const copyReceipt = send(umi.transactions.serialize(copy))
const cloned = readAsset(fakeAsset.publicKey)
assert.equal(cloned.asset.owner, issuer.publicKey)
assert.equal(cloned.asset.updateAuthority.address, issuer.publicKey)
assert.throws(() => check(cloned), /Unexpected asset/)
assert.throws(() => check({ ...cloned, config: forgedConfig, metadataBytes: forgedBytes }), /Issuer signature invalid/)

// Core remains visible after registry retirement. The UI must use the PDA for current status.
const revoke = new Transaction({ feePayer: authority.publicKey, recentBlockhash: svm.latestBlockhash() })
revoke.add(buildWrite(registryConfig, 'withdraw', SERIAL))
revoke.sign(authority)
const retire = send(revoke.serialize())
assert.equal((await readRegistry()).status, 'withdrawn')
assert.equal(check({}).metadataSha256, receipt.metadataSha256)

const evidence = {
  scope: 'local-litesvm-only', coreProgram: CORE_PROGRAM, coreProgramVersion: '0.15.3',
  coreSbfSha256: sha256(coreBytes), registryProgram: registry.toBase58(), registrySbfSha256: sha256(terruaBytes),
  asset: nft.publicKey, issuer: issuer.publicKey, owner: decoded.asset.owner, bottlePda: receipt.bottlePda,
  metadataSha256: receipt.metadataSha256, immutableMetadata: true, royalties: false, mint, immutableRejected,
  cloneAcceptedByCore: copyReceipt.accepted, unauthorizedBindingRejected: true, retire,
  statusBefore: 'issued', statusAfter: 'withdrawn',
}
if (process.env.TERRUA_LOCAL_QA_RECEIPT) writeFileSync(process.env.TERRUA_LOCAL_QA_RECEIPT, JSON.stringify(evidence,null,2) + '\n')
console.log(JSON.stringify(evidence, null, 2))
