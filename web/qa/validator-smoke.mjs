import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { getBase58Decoder, getTransactionDecoder } from '@solana/kit'
import { ComputeBudgetProgram, Keypair, PublicKey, SystemProgram, Transaction } from '@solana/web3.js'
import { FailedTransactionMetadata, LiteSVM } from 'litesvm'
import { LOT } from '../src/manifest.js'
import { addresses, buildWrite, lookup } from '../src/protocol.js'

// Real compiled Solana program, real Ed25519 signatures, no network,
// wallet extensions, keypair files, user data or external faucet.
const bytes = readFileSync(new URL('../../target/deploy/terrua_program.so', import.meta.url))
const svm = new LiteSVM().withSigverify(true).withBlockhashCheck(true).withTransactionHistory(100n)
const program = Keypair.generate().publicKey
svm.addProgram(program.toBase58(), bytes)
assert(svm.getAccount(program.toBase58())?.executable)
const issuer = Keypair.generate()
const outsider = Keypair.generate()
const config = { program, issuer: issuer.publicKey, lotId: LOT.id }
const digest = createHash('sha256').update(JSON.stringify(LOT)).digest()
const records = {}
let sequence = 0

function send(name, instruction, signer, expectedError) {
  const tx = new Transaction({ feePayer: signer.publicKey, recentBlockhash: svm.latestBlockhash() })
  // Give attempts a distinct signature even with identical program instructions.
  tx.add(ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 + ++sequence }), instruction)
  tx.sign(signer)
  const result = svm.sendTransaction(getTransactionDecoder().decode(tx.serialize()))
  const failed = result instanceof FailedTransactionMetadata
  if (expectedError !== undefined) {
    assert(failed, `${name} unexpectedly succeeded`)
    const err = result.err()
    assert.equal(err.index, 1)
    const detail = err.err()
    assert.equal(typeof detail === 'object' ? detail.code : detail, expectedError)
  } else {
    assert(!failed, `${name}: ${result.toString()}`)
  }
  const meta = failed ? result.meta() : result
  const signature = getBase58Decoder().decode(meta.signature())
  assert(svm.getTransaction(signature), `${name}: missing history`)
  records[name] = { signature, accepted: !failed, computeUnits: Number(meta.computeUnitsConsumed()) }
}

for (const actor of [issuer, outsider]) {
  const funded = svm.airdrop(actor.publicKey.toBase58(), 2_000_000_000n)
  assert(funded && !(funded instanceof FailedTransactionMetadata), 'Local SVM funding failed')
}
// Reuse the browser verifier against actual SVM state readback. This adapter
// provides the same two account views; this is not a claim of RPC/finality.
const readback = {
  async getMultipleAccountsInfo(keys, commitment) {
    assert.equal(commitment, 'finalized')
    return keys.map(key => {
      const value = svm.getAccount(key.toBase58())
      return value.exists ? { owner: new PublicKey(value.programAddress), data: value.data,
        executable: value.executable } : null
    })
  },
}
const verify = serial => lookup(readback, config, serial, digest)
assert.equal((await verify(401)).status, 'lot_missing')
send('create_lot', buildWrite(config, 'create', digest), issuer)
assert.equal((await verify(401)).status, 'not_issued')
send('issue_0401', buildWrite(config, 'issue', 401), issuer)
assert.equal((await verify(401)).status, 'issued')
send('duplicate_0401_rejected', buildWrite(config, 'issue', 401), issuer, 1)
assert.equal((await verify(401)).status, 'issued')
assert.equal((await verify(402)).status, 'not_issued')

const fake = buildWrite(config, 'withdraw', 401)
fake.keys[0] = { ...fake.keys[0], pubkey: outsider.publicKey }
// Agave InstructionError::InvalidAccountData (fieldless enum).
send('unauthorized_withdrawal_rejected', fake, outsider, 3)
assert.equal((await verify(401)).status, 'issued')
const { bottle } = addresses(config, 402)
send('prefund_0402', SystemProgram.transfer({ fromPubkey: outsider.publicKey, toPubkey: bottle,
  lamports: svm.minimumBalanceForRentExemption(43n) - 1n }), outsider)
assert.equal((await verify(402)).status, 'not_issued')
send('issue_prefunded_0402', buildWrite(config, 'issue', 402), issuer)
assert.equal((await verify(402)).status, 'issued')
send('withdraw_0402', buildWrite(config, 'withdraw', 402), issuer)
assert.equal((await verify(402)).status, 'withdrawn')
assert.equal((await verify(401)).status, 'issued')
send('reissue_withdrawn_0402_rejected', buildWrite(config, 'issue', 402), issuer, 1)
assert.equal((await verify(402)).status, 'withdrawn')
assert.equal(Object.keys(records).length, new Set(Object.values(records).map(r => r.signature)).size)
console.log(JSON.stringify({ scope: 'local-litesvm-only', program: program.toBase58(),
  programSha256: createHash('sha256').update(bytes).digest('hex'),
  issuer: issuer.publicKey.toBase58(), transactions: records,
  readback: { '0401': 'issued', '0402': 'withdrawn' } }, null, 2))
