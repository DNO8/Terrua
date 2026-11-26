import { Buffer } from 'buffer'
import { PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY, SystemProgram, TransactionInstruction } from '@solana/web3.js'
import { addresses, LOT_CAP } from './protocol.js'

export const PRODUCTION_STEPS = Object.freeze([
  Object.freeze({ stage: 'Vendimia manual', date: '2025-03-15' }),
  Object.freeze({ stage: 'Fermentación en acero', date: '2025-03-31' }),
  Object.freeze({ stage: 'Crianza en barrica', date: '2025-12-10' }),
  Object.freeze({ stage: 'Embotellado', date: '2026-01-15' }),
])

const SEED = Buffer.from('terrua-history-v1')
const MAGIC = Buffer.from('TERPRO01')
const isZero = b => b.every(x => x === 0)
function ushort(n, min, max) {
  if (!Number.isInteger(n) || n < min || n > max) throw new Error('Invalid number')
  const result = Buffer.alloc(2); result.writeUInt16LE(n); return result
}

export function productionHistory(config, serial) {
  const { bottle } = addresses(config, serial)
  return PublicKey.findProgramAddressSync([SEED, bottle.toBuffer()], config.program)[0]
}

export function stageMessage(config, serial, stage, stageInfo, manifestHash) {
  ushort(serial, 1, LOT_CAP)
  if (!Number.isInteger(stage) || stage < 1 || stage > PRODUCTION_STEPS.length || !/^[a-f0-9]{64}$/.test(manifestHash)) {
    throw new Error('Invalid production input')
  }
  ushort(config.lotId, 0, 65535)
  return new TextEncoder().encode(JSON.stringify([
    'Terrua / Production stage / v1', config.program.toBase58(), config.issuer.toBase58(), config.lotId,
    serial, stage, stageInfo.stage, stageInfo.date, manifestHash,
  ]))
}

export function configureRoles(config, serial, roles, payer = config.issuer) {
  const { lot, bottle } = addresses(config, serial)
  if (!Array.isArray(roles) || roles.length !== 4 || new Set(roles.map(x => x.toBase58())).size !== 4 ||
      roles.some(key => key.equals(PublicKey.default) || !PublicKey.isOnCurve(key.toBytes()))) {
    throw new Error('Four distinct signing wallets required')
  }
  const keys = [
    { pubkey: config.issuer, isSigner: true, isWritable: false },
    { pubkey: payer, isSigner: true, isWritable: true },
    { pubkey: lot, isSigner: false, isWritable: false },
    { pubkey: bottle, isSigner: false, isWritable: false },
    { pubkey: productionHistory(config, serial), isSigner: false, isWritable: true },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ]
  const data = Buffer.concat([Buffer.of(4), ushort(config.lotId, 0, 65535), ushort(serial, 1, LOT_CAP),
    ...roles.map(key => key.toBuffer())])
  return new TransactionInstruction({ keys, data, programId: config.program })
}

export function buildStage(config, serial, stage, digest, {actor, payer = actor, asset = null, metadataSha256 = null} = {}) {
  const { lot, bottle } = addresses(config, serial)
  const bytes = Buffer.from(digest)
  const final = stage === 4
  const metadata = metadataSha256 == null ? null : Buffer.from(metadataSha256)
  if (!actor || !Number.isInteger(stage) || stage < 1 || stage > 4 || bytes.length !== 32 || isZero(bytes) ||
      Boolean(asset) !== final || Boolean(metadata) !== final || (metadata && (metadata.length !== 32 || isZero(metadata)))) {
    throw new Error('Invalid stage or final asset')
  }
  if (asset && (!PublicKey.isOnCurve(asset.toBytes()) || asset.equals(actor) || asset.equals(payer) ||
      asset.equals(config.issuer) || asset.equals(config.program))) {
    throw new Error('Invalid asset identity')
  }
  const keys = [
    { pubkey: actor, isSigner: true, isWritable: false },
    { pubkey: config.issuer, isSigner: false, isWritable: false },
    { pubkey: lot, isSigner: false, isWritable: false },
    { pubkey: bottle, isSigner: false, isWritable: false },
    { pubkey: productionHistory(config, serial), isSigner: false, isWritable: true },
  ]
  if (final) keys.push({ pubkey: payer, isSigner: true, isWritable: true },
    { pubkey: SYSVAR_INSTRUCTIONS_PUBKEY, isSigner: false, isWritable: false })
  const data = Buffer.concat([Buffer.of(3), ushort(config.lotId, 0, 65535), ushort(serial, 1, LOT_CAP),
    Buffer.of(stage), bytes, ...(final ? [asset.toBuffer(), metadata] : [])])
  return new TransactionInstruction({ keys, data, programId: config.program })
}

export async function readProduction(connection, config, serial) {
  const { bottle } = addresses(config, serial)
  const history = productionHistory(config, serial)
  const item = await connection.getAccountInfo(history, 'finalized')
  if (!item || (item.owner.equals(SystemProgram.programId) && !item.executable && item.data.length === 0)) {
    return { history: history.toBase58(), completed: 0, commitments: [], coreAsset: null, metadataSha256: null, roles: [] }
  }
  const data = Buffer.from(item.data)
  if (!item.owner.equals(config.program) || item.executable || data.length !== 361 ||
      !data.subarray(0, 8).equals(MAGIC) || !data.subarray(8, 40).equals(bottle.toBuffer())) {
    throw new Error('Invalid production account')
  }
  const completed = data[40]
  if (completed > 4) throw new Error('Invalid production count')
  const commitments = []
  for (let i=0; i<4; i++) {
    const h = data.subarray(41 + i*32, 73 + i*32)
    if (i<completed) {
      if (isZero(h)) throw new Error('Empty production hash')
      commitments.push(h.toString('hex'))
    } else if (!isZero(h)) throw new Error('Unexpected future hash')
  }
  const asset = data.subarray(169,201)
  const metadata = data.subarray(201,233)
  if ((completed === 4) !== !isZero(asset) || (completed === 4) !== !isZero(metadata)) throw new Error('Invalid asset binding')
  const coreAsset = completed === 4 ? new PublicKey(asset) : null
  if (coreAsset && (!PublicKey.isOnCurve(coreAsset.toBytes()) || coreAsset.equals(config.issuer) || coreAsset.equals(config.program))) {
    throw new Error('Invalid asset identity')
  }
  const roles = []
  for (let offset=233; offset<361; offset+=32) {
    const role = new PublicKey(data.subarray(offset,offset+32))
    if (role.equals(PublicKey.default) || !PublicKey.isOnCurve(role.toBytes()) || roles.includes(role.toBase58())) {
      throw new Error('Invalid production role')
    }
    roles.push(role.toBase58())
  }
  return { history: history.toBase58(), completed, commitments, coreAsset: coreAsset?.toBase58() ?? null,
    metadataSha256: completed === 4 ? metadata.toString('hex') : null, roles }
}
