import { PublicKey, SystemProgram, TransactionInstruction } from '@solana/web3.js'
import { Buffer } from 'buffer'

export const LOT_CAP = 1200
const lotSeed = Buffer.from('terrua-lot-v1')
const bottleSeed = Buffer.from('terrua-bottle-v1')
const lotMagic = Buffer.from('TERLOT01')
const bottleMagic = Buffer.from('TERBOT01')

function uint16(x, min, max) {
  if (!Number.isInteger(x) || x < min || x > max) throw new RangeError('Identificador fuera de rango')
  const out = Buffer.alloc(2)
  out.writeUInt16LE(x)
  return out
}

export function parseSerial(raw) {
  if (typeof raw !== 'string' || !/^[0-9]{1,4}$/.test(raw)) throw new RangeError('Usa un número del 1 al 1200.')
  const serial = Number(raw)
  uint16(serial, 1, LOT_CAP)
  return serial
}

export function addresses({ program, issuer, lotId }, serial) {
  const lot = PublicKey.findProgramAddressSync([lotSeed, issuer.toBuffer(), uint16(lotId, 0, 65535)], program)[0]
  const bottle = serial === undefined ? null : PublicKey.findProgramAddressSync([bottleSeed, lot.toBuffer(), uint16(serial, 1, LOT_CAP)], program)[0]
  return { lot, bottle }
}

export function buildWrite(config, action, arg) {
  const { program, issuer, lotId } = config
  if (!['create', 'issue', 'withdraw'].includes(action)) throw new Error('Acción no admitida')
  const { lot, bottle } = addresses(config, action === 'create' ? undefined : arg)
  const issuerKey = { pubkey: issuer, isSigner: true, isWritable: action !== 'withdraw' }
  const lotKey = { pubkey: lot, isSigner: false, isWritable: action === 'create' }
  const system = { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }
  const lotBytes = uint16(lotId, 0, 65535)
  let data, keys
  if (action === 'create') {
    const digest = Buffer.from(arg)
    if (digest.length !== 32 || digest.every(x => x === 0)) throw new Error('Huella inválida')
    data = Buffer.concat([Buffer.of(0), lotBytes, uint16(LOT_CAP, 1, LOT_CAP), digest])
    keys = [issuerKey, lotKey, system]
  } else {
    data = Buffer.concat([Buffer.of(action === 'issue' ? 1 : 2), lotBytes, uint16(arg, 1, LOT_CAP)])
    keys = [issuerKey, lotKey, { pubkey: bottle, isSigner: false, isWritable: true }]
    if (action === 'issue') keys.push(system)
  }
  return new TransactionInstruction({ keys, programId: program, data })
}

function dataOf(info, owner, expectedLength, magic) {
  if (!info || !info.owner.equals(owner) || info.executable) throw new Error('Registro inválido: dueño incorrecto.')
  const bytes = Buffer.from(info.data)
  if (bytes.length !== expectedLength || !bytes.subarray(0, 8).equals(magic)) throw new Error('Registro inválido: formato incorrecto.')
  return bytes
}

export async function lookup(connection, config, serial, manifestDigest) {
  const { lot, bottle } = addresses(config, serial)
  const [lotInfo, bottleInfo] = await connection.getMultipleAccountsInfo([lot, bottle], 'finalized')
  if (!lotInfo) {
    if (bottleInfo) throw new Error('Registro inconsistente.')
    return { status: 'lot_missing' }
  }
  const lotBytes = dataOf(lotInfo, config.program, 76, lotMagic)
  const capacity = lotBytes.readUInt16LE(42)
  if (!lotBytes.subarray(8, 40).equals(config.issuer.toBuffer()) || lotBytes.readUInt16LE(40) !== config.lotId
      || capacity !== LOT_CAP || serial > capacity || !lotBytes.subarray(44).equals(Buffer.from(manifestDigest))) {
    throw new Error('La prueba no coincide con el lote y emisor de esta edición.')
  }
  if (!bottleInfo || (bottleInfo.owner.equals(SystemProgram.programId) && !bottleInfo.executable && bottleInfo.data.length === 0)) {
    return { status: 'not_issued', lot }
  }
  const bytes = dataOf(bottleInfo, config.program, 43, bottleMagic)
  const state = bytes[42]
  if (!bytes.subarray(8, 40).equals(lot.toBuffer()) || bytes.readUInt16LE(40) !== serial || (state !== 1 && state !== 2)) {
    throw new Error('El registro no coincide con el QR solicitado.')
  }
  return { status: state === 1 ? 'issued' : 'withdrawn', bottle, lot }
}
