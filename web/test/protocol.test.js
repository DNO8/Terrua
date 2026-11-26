import test from 'node:test'
import assert from 'node:assert/strict'
import { Buffer } from 'buffer'
import { createHash } from 'node:crypto'
import { Connection, Keypair, SystemProgram } from '@solana/web3.js'
import { addresses, buildWrite, lookup, parseSerial } from '../src/protocol.js'
import { LOT } from '../src/manifest.js'

const config = { program: Keypair.generate().publicKey, issuer: Keypair.generate().publicKey, lotId: LOT.id }
const digest = createHash('sha256').update(JSON.stringify(LOT)).digest()
const { lot, bottle } = addresses(config, 401)
const l = Buffer.alloc(76)
l.write('TERLOT01')
config.issuer.toBuffer().copy(l, 8)
l.writeUInt16LE(1, 40)
l.writeUInt16LE(1200, 42)
digest.copy(l, 44)
const b = Buffer.alloc(43)
b.write('TERBOT01')
lot.toBuffer().copy(b, 8)
b.writeUInt16LE(401, 40)
b[42] = 1
const info = data => ({ owner: config.program, data, executable: false })
const rpc = (one, two) => ({ getMultipleAccountsInfo(keys, commitment) {
  assert.deepEqual(keys, [lot, bottle])
  assert.equal(commitment, 'finalized')
  return Promise.resolve([one, two])
}})

test('QR serial normalization, malformed and out-of-range inputs', () => {
  assert.equal(parseSerial('0401'), 401)
  assert.equal(parseSerial('1200'), 1200)
  for (const bad of ['0000','-1','0e1','1201','0401x',' 401','０４０１','1.0','Infinity']) assert.throws(() => parseSerial(bad))
})

test('issuer key and writable PDAs are prescribed by program instructions', () => {
  const create = buildWrite(config, 'create', digest)
  assert.equal(create.data.length, 37)
  assert.deepEqual([...create.data.subarray(0,5)], [0,1,0,176,4])
  for (const [action, tag] of [['issue',1],['withdraw',2]]) {
    const instruction = buildWrite(config, action, 401)
    assert.deepEqual([...instruction.data], [tag,1,0,145,1])
    assert.deepEqual(instruction.keys.slice(0,3).map(k=>k.pubkey), [config.issuer,lot,bottle])
    assert.equal(instruction.keys[0].isSigner, true)
    assert.equal(instruction.keys[2].isWritable, true)
  }
  assert.throws(() => buildWrite(config, 'other', 401))
  assert.throws(() => buildWrite(config, 'issue', 1201))
  assert.notDeepEqual(addresses({...config, issuer: Keypair.generate().publicKey}, 401).bottle, bottle)
})

test('reads issued, withdrawn, not issued, and uninitialized from a single finalized RPC view', async () => {
  assert.equal((await lookup(rpc(info(l),info(b)),config,401,digest)).status,'issued')
  const withdrawn = Buffer.from(b); withdrawn[42] = 2
  assert.equal((await lookup(rpc(info(l),info(withdrawn)),config,401,digest)).status,'withdrawn')
  assert.equal((await lookup(rpc(info(l),null),config,401,digest)).status,'not_issued')
  assert.equal((await lookup(rpc(info(l),{owner:SystemProgram.programId,data:Buffer.alloc(0),executable:false}),config,401,digest)).status,'not_issued')
  assert.equal((await lookup(rpc(null,null),config,401,digest)).status,'lot_missing')
})

test('fails closed for wrong owner, wrong manifest, serial mismatch or invalid state', async () => {
  await assert.rejects(lookup(rpc(info(l),{...info(b),owner:SystemProgram.programId}),config,401,digest))
  await assert.rejects(lookup(rpc(info(l),info(b)),config,401,Buffer.alloc(32)))
  const serial = Buffer.from(b); serial.writeUInt16LE(402,40)
  await assert.rejects(lookup(rpc(info(l),info(serial)),config,401,digest))
  const state = Buffer.from(b); state[42] = 3
  await assert.rejects(lookup(rpc(info(l),info(state)),config,401,digest))
  await assert.rejects(lookup(rpc(null,info(b)),config,401,digest))
})

test('pinned RPC dependency exposes the expected finalized read via web3 Connection', async () => {
  const account = data => ({ owner: config.program.toBase58(), executable: false, lamports: 100, rentEpoch: 0, data: [data.toString('base64'), 'base64'] })
  let requests = 0
  const connection = new Connection('https://api.devnet.solana.com', {
    commitment: 'finalized',
    fetch: async (url, init) => {
      requests++
      assert.equal(url, 'https://api.devnet.solana.com')
      const { id, method, params } = JSON.parse(init.body)
      assert.equal(method, 'getMultipleAccounts')
      assert.deepEqual(params[0], [lot.toBase58(), bottle.toBase58()])
      assert.equal(params[1].commitment, 'finalized')
      return Response.json({ jsonrpc: '2.0', id, result: { context: { slot: 42 }, value: [account(l), account(b)] } })
    },
  })
  assert.equal((await lookup(connection, config, 401, digest)).status, 'issued')
  assert.equal(requests, 1)
})
