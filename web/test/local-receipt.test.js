import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { PublicKey } from '@solana/web3.js'

test('the shipped four-role local evidence points to the exact metadata bytes', async () => {
  const base = new URL('../public/nft/lab/', import.meta.url)
  const [metadataBytes, receiptText] = await Promise.all([
    readFile(new URL('production-metadata.json', base)),
    readFile(new URL('production-receipt.json', base), 'utf8'),
  ])
  const metadata = JSON.parse(metadataBytes)
  const receipt = JSON.parse(receiptText)
  assert.equal(receipt.scope, 'local-litesvm-only')
  assert.equal(receipt.productionStatus, '4/4')
  assert.equal(createHash('sha256').update(metadataBytes).digest('hex'), receipt.metadataSha256)
  assert.deepEqual(metadata, receipt.metadata)
  assert.equal(metadata.terrua.core_asset, receipt.nft)
  assert.equal(metadata.terrua.registry_pda, receipt.bottlePda)
  assert.equal(metadata.terrua.production.history, receipt.historyPda)
  assert.equal(receipt.stages.length, 4)
  assert(receipt.stages.every(stage => stage.accepted))
  assert.equal(new Set(receipt.stages.map(stage => stage.signature)).size, 4)
  const signers = receipt.stages.map(stage => new PublicKey(stage.actor).toBase58())
  assert.equal(new Set(signers).size, 4)
  assert(!signers.includes(receipt.sponsor))
  assert.deepEqual(signers, receipt.roles)
  assert.deepEqual(signers, metadata.terrua.production.role_wallets)
  assert.deepEqual(receipt.stages.map(stage => stage.commitment), metadata.terrua.production.commitments)
})
