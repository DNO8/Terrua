import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { buildMetadata, encodeMetadata, PRODUCTION, sha256 } from '../metadata.mjs'

const bytes = readFileSync(new URL('../../metadata/origen-1200-0401.example.json', import.meta.url))
const fixture = JSON.parse(bytes)
const base = {
  network: 'local-svm', issuer: fixture.terrua.issuer, registryProgram: fixture.terrua.registry_program,
  coreAsset: fixture.terrua.core_asset, verifyBaseUrl: 'https://terrua.test/verify',
  imageUrl: 'https://terrua.test/art/0401.png', imageType: 'image/png',
}

test('sample reproduces exact bytes, wallet fields and QR target', () => {
  assert.deepEqual(encodeMetadata(buildMetadata(base)), bytes)
  assert.equal(new URL(fixture.external_url).searchParams.get('b'), '0401')
  assert.deepEqual(fixture.terrua.production.stages, PRODUCTION)
  assert.equal(fixture.properties.files[0].uri, fixture.image)
  assert.match(sha256(bytes), /^[a-f\d]{64}$/)
})

test('rejects mainnet, fake domains on Devnet, unsafe media URLs and key reuse', () => {
  for (const patch of [{network:'mainnet'}, {network:'devnet'}, {imageUrl:'http://terrua.test/banner.png'},
    {imageUrl:'https://user@terrua.test/banner.png'}, {verifyBaseUrl:'https://terrua.test/verify?b=9'},
    {imageType:'image/svg+xml'}, {coreAsset:base.issuer}]) {
    assert.throws(() => buildMetadata({...base, ...patch}))
  }
})
