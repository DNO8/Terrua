import { createHash } from 'node:crypto'
import { PublicKey } from '@solana/web3.js'
import { addresses } from '../web/src/protocol.js'
import { LOT } from '../web/src/manifest.js'
import { productionHistory, PRODUCTION_STEPS, stageMessage } from '../web/src/production.js'

export const CORE_PROGRAM = 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d'
export const SCHEMA = 'terrua.bottle-passport.v1'
export const SERIAL = 401
export const MAX_METADATA_BYTES = 32_768
export const PRODUCTION = PRODUCTION_STEPS
const ZONE = 'Valle del Maipo / Chile'
const NAME = 'Terruá • Origen 1.200 • #0401'
const DESCR = 'Pasaporte coleccionable de una botella de muestra de Origen 1.200, con cuatro etapas ilustrativas de producción. No representa vino físico ni otorga propiedad o derechos de rescate.'
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
export const encodeMetadata = data => Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8')

function secureUrl(raw, network) {
  const u = new URL(raw)
  if (u.protocol !== 'https:' || u.username || u.password || u.hash || u.port) throw new Error('HTTPS URL required')
  const reserved = /(?:^|\.)(?:test|invalid|example|localhost)$/.test(u.hostname)
  if ((network === 'local-svm') !== reserved) throw new Error('Demo-only URLs must not be published to Devnet')
  return u
}

function confirmedAddress(value) {
  const p = new PublicKey(value)
  if (p.toBase58() !== value || p.equals(PublicKey.default)) throw new Error('Invalid public address')
  return p
}

export function buildMetadata({ network, issuer, registryProgram, coreAsset, verifyBaseUrl, imageUrl, imageType, productionProof = null }) {
  if (!['devnet', 'local-svm'].includes(network)) throw new Error('Devnet/local only')
  const authority = confirmedAddress(issuer)
  const program = confirmedAddress(registryProgram)
  const asset = confirmedAddress(coreAsset)
  if (!PublicKey.isOnCurve(authority.toBytes()) || !PublicKey.isOnCurve(asset.toBytes()) ||
      new Set([issuer, registryProgram, coreAsset, CORE_PROGRAM]).size !== 4) {
    throw new Error('Invalid issuer, anchor or asset identity')
  }
  const anchor = { program, issuer: authority, lotId: LOT.id }
  const { bottle } = addresses(anchor, SERIAL)
  const manifestHash = sha256(Buffer.from(JSON.stringify(LOT)))
  if (network === 'devnet' && !productionProof?.roles) throw new Error('Devnet mint requires four production roles and commitments')
  if (productionProof && (productionProof.history !== productionHistory(anchor, SERIAL).toBase58() ||
      !Array.isArray(productionProof.commitments) || productionProof.commitments.length !== 4 ||
      !productionProof.commitments.every(hash => /^[a-f0-9]{64}$/.test(hash) && !/^0+$/.test(hash)))) {
    throw new Error('Invalid production proof')
  }
  if (productionProof?.roles && (!Array.isArray(productionProof.roles) || productionProof.roles.length !== 4 ||
      new Set(productionProof.roles).size !== 4 ||
      productionProof.roles.some(key => !PublicKey.isOnCurve(confirmedAddress(key).toBytes())))) {
    throw new Error('Invalid stage roles')
  }
  if (productionProof && PRODUCTION.some((record,i) =>
      sha256(stageMessage(anchor, SERIAL, i+1, record, manifestHash)) !== productionProof.commitments[i])) {
    throw new Error('Production commitments do not match the four documented stages')
  }
  const verify = secureUrl(verifyBaseUrl, network)
  if ([...verify.searchParams.keys()].length) throw new Error('Verification base URL must omit queries')
  verify.searchParams.set('b', '0401')
  const image = secureUrl(imageUrl, network)
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(imageType)) throw new Error('Unsupported media')
  return {
    name: NAME,
    description: DESCR,
    image: image.href,
    external_url: verify.href,
    attributes: [
      { trait_type: 'Lote', value: LOT.name },
      { trait_type: 'Botella', value: '0401' },
      { trait_type: 'Añada', value: LOT.vintage },
      { trait_type: 'Zona ilustrativa', value: ZONE },
    ],
    properties: { category: 'image', files: [{ uri: image.href, type: imageType }] },
    terrua: {
      schema: SCHEMA, network, demo: true, lot: LOT.name, serial: '0401',
      issuer, registry_program: registryProgram, registry_pda: bottle.toBase58(),
      registry_manifest_sha256: manifestHash,
      core_asset: coreAsset,
      production: { responsibility: 'Contenido editorial de demostración; no es una certificación física.',
        region: ZONE, stages: PRODUCTION,
        ...(productionProof ? { history: productionProof.history,
          commitments: [...productionProof.commitments],
          aggregate_sha256: sha256(Buffer.concat(productionProof.commitments.map(x => Buffer.from(x, 'hex')))),
          ...(productionProof.roles ? { role_wallets: [...productionProof.roles], auth: 'terrua-stage-signatures-v1' } : {}) } : {}) },
    },
  }
}

export function bindingMessage(data, metadataUri, digest) {
  if (!/^[a-f\d]{64}$/.test(digest)) throw new Error('Invalid SHA-256')
  const p = data.terrua
  return new TextEncoder().encode(JSON.stringify([
    'Terrua / Core issuer binding / v1', p.network, p.issuer, p.registry_program, p.registry_pda,
    p.registry_manifest_sha256, p.serial, p.core_asset, secureUrl(metadataUri, p.network).href, digest,
  ]))
}

export function coreAttributes(data, metadataUri, bytes, sig) {
  const p = data.terrua
  if (!Buffer.from(sig).length || sig.length !== 64) throw new Error('Expected Ed25519 signature')
  secureUrl(metadataUri, p.network)
  if (p.production.history) {
    // Compact Attributes leave space for the final production instruction in the same packet.
    return Object.entries({ metadata_sha256: sha256(bytes), issuer_binding_signature: Buffer.from(sig).toString('hex') })
      .map(([key, value]) => ({ key, value }))
  }
  return Object.entries({
    schema: p.schema, network: p.network, issuer: p.issuer, registry_program: p.registry_program,
    registry_pda: p.registry_pda, serial: p.serial, metadata_sha256: sha256(bytes),
    issuer_binding_signature: Buffer.from(sig).toString('hex'),
  }).map(([key, value]) => ({ key, value }))
}

/** A verified Core binding is an exhibit, not proof of current bottle status.
 * The caller must read the canonical PDA separately; a retired bottle can remain in a wallet.
 */
export function verifyBinding({ rawOwner, asset, metadataBytes, config, metadataUri, verifySignature }) {
  if (rawOwner !== CORE_PROGRAM || !asset.immutableMetadata || asset.royalties ||
      asset.publicKey !== config.coreAsset || asset.uri !== secureUrl(metadataUri, config.network).href) {
    throw new Error('Unexpected asset or metadata policy')
  }
  if (!metadataBytes || metadataBytes.byteLength > MAX_METADATA_BYTES) throw new Error('Metadata size')
  const expected = buildMetadata(config)
  const expectedBytes = encodeMetadata(expected)
  if (!Buffer.from(metadataBytes).equals(expectedBytes) || asset.name !== expected.name) throw new Error('Metadata does not match the expected fixture')
  const entries = asset.attributes?.attributeList ?? []
  const pairs = new Map(entries.map(a => [a.key, a.value]))
  if (entries.length !== pairs.size) throw new Error('Duplicate attributes')
  const sig = pairs.get('issuer_binding_signature')
  if (typeof sig !== 'string' || !/^[a-f\d]{128}$/.test(sig)) throw new Error('Missing issuer binding signature')
  const bytes = Buffer.from(sig, 'hex')
  const expectedAttributes = coreAttributes(expected, metadataUri, expectedBytes, bytes)
  if (expectedAttributes.length !== pairs.size || expectedAttributes.some(x => pairs.get(x.key) !== x.value)) throw new Error('On-chain binding does not match metadata')
  const digest = sha256(expectedBytes)
  if (!verifySignature(bindingMessage(expected, metadataUri, digest), bytes, config.issuer)) throw new Error('Issuer signature invalid')
  return { metadataSha256: digest, bottlePda: expected.terrua.registry_pda }
}

/** Trust only state read from the canonical Terruá program; not a metadata-supplied history. */
export function verifyStagedBinding({ rawOwner, asset, metadataBytes, config, metadataUri, production, bottle }) {
  if (!production || production.completed !== 4 || production.coreAsset !== config.coreAsset ||
      !Array.isArray(production.roles) || production.roles.length !== 4) throw new Error('Production not finalized')
  if (!bottle || !['issued', 'withdrawn'].includes(bottle.status)) throw new Error('Missing bottle registry')
  if (rawOwner !== CORE_PROGRAM || !asset.immutableMetadata || asset.royalties || asset.publicKey !== production.coreAsset ||
      asset.uri !== secureUrl(metadataUri, config.network).href) throw new Error('Unexpected asset or metadata policy')
  const data = buildMetadata({ ...config, productionProof: {
    history: production.history, commitments: production.commitments, roles: production.roles,
  } })
  const expected = encodeMetadata(data)
  const digest = sha256(expected)
  const metadataAttr = asset.attributes?.attributeList
  if (!metadataBytes || metadataBytes.byteLength > MAX_METADATA_BYTES || !Buffer.from(metadataBytes).equals(expected) ||
      data.terrua.registry_pda !== bottle.bottle.toBase58() || asset.name !== data.name ||
      digest !== production.metadataSha256 || metadataAttr?.length !== 1 ||
      metadataAttr[0].key !== 'metadata_sha256' || metadataAttr[0].value !== digest) {
    throw new Error('Metadata does not match the canonical production record')
  }
  return { metadataSha256: digest, bottlePda: data.terrua.registry_pda, status: bottle.status }
}
