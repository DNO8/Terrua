import './style.css'
import { Connection, PublicKey, Transaction } from '@solana/web3.js'
import QRCode from 'qrcode'
import { buildWrite, lookup, parseSerial } from './protocol.js'
import { LOT, digestManifest } from './manifest.js'

const $ = id => document.getElementById(id)
const input = $('serial')
const explorer = (kind, id) => {
  const link = document.createElement('a')
  link.href = `https://explorer.solana.com/${kind}/${id}?cluster=devnet`
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = kind === 'tx' ? 'Ver transacción en Solana Explorer' : 'Ver cuenta en Solana Explorer'
  return link
}
let config = null
try {
  const program = new PublicKey(import.meta.env.VITE_TERRUA_PROGRAM_ID)
  const issuer = new PublicKey(import.meta.env.VITE_TERRUA_ISSUER)
  if (!PublicKey.isOnCurve(issuer.toBytes()) || program.equals(issuer)) throw new Error()
  config = { program, issuer, lotId: LOT.id }
} catch {}
const connection = config ? new Connection('https://api.devnet.solana.com', 'finalized') : null
const digest = digestManifest()
const initial = new URL(location.href).searchParams.get('b')
const label = n => String(n).padStart(4, '0')
let check = 0
function setResult(text, link = null) {
  const result = $('result')
  result.textContent = text
  if (link) result.append(document.createElement('br'), link)
}
async function verify(raw) {
  const current = ++check
  let serial
  try { serial = parseSerial(raw) } catch {
    setResult('Escribe un número de botella entre 1 y 1200.')
    return
  }
  const url = new URL(location.href)
  url.searchParams.set('b', label(serial))
  history.replaceState(null, '', url)
  if (!config) {
    setResult('La vista previa no tiene un programa y emisor en Devnet configurados. No se puede validar todavía.')
    return
  }
  setResult(`Consultando #${label(serial)} en Solana Devnet…`)
  try {
    const record = await lookup(connection, config, serial, await digest)
    if (current !== check) return
    const messages = {
      issued: `Registro emitido: botella #${label(serial)} · ${LOT.name}.`,
      withdrawn: `Registro retirado: botella #${label(serial)}. No figura como emitida vigente.`,
      not_issued: `No hay un registro emitido para la botella #${label(serial)}.`,
      lot_missing: 'No se encontró el lote en Devnet. Todavía no se puede verificar esta botella.',
    }
    setResult(messages[record.status], record.bottle ? explorer('address', record.bottle.toBase58()) : null)
  } catch {
    if (current === check) setResult('No se pudo validar el registro. Revisa que Devnet esté disponible e inténtalo otra vez.')
  }
}
$('verify').addEventListener('submit', event => { event.preventDefault(); verify(input.value) })
if (initial !== null) {
  try { input.value = label(parseSerial(initial)) } catch {}
  verify(initial)
}
if (!config) $('connect').disabled = true

let wallet, busy = false
function setIssuer(text, link = null) {
  const status = $('issuer-result')
  status.textContent = text
  if (link) status.append(document.createElement('br'), link)
}
function isAuthorized() {
  try { return Boolean(config && wallet?.isConnected && config.issuer.equals(new PublicKey(wallet.publicKey.toBase58()))) }
  catch { return false }
}
function issuerControls() {
  for (const k of ['create', 'issue', 'withdraw']) $(k).disabled = busy || !isAuthorized()
  $('connect').disabled = busy || isAuthorized() || !config
}
$('connect').addEventListener('click', async () => {
  if (!config || busy) return
  const phantom = globalThis.phantom?.solana
  if (!phantom?.isPhantom) {
    setIssuer('No se detectó Phantom. Usa un navegador con la extensión oficial.', Object.assign(document.createElement('a'), {
      href: 'https://phantom.com/download', target: '_blank', rel: 'noopener noreferrer', textContent: 'Descargar Phantom',
    }))
    return
  }
  busy = true
  issuerControls()
  try {
    await phantom.connect()
    if (wallet !== phantom) {
      for (const event of ['accountChanged', 'disconnect']) phantom.on(event, () => {
        issuerControls()
        if (!busy) setIssuer(isAuthorized() ? 'Emisor autorizado.' : 'No estás conectado como emisor.')
      })
    }
    wallet = phantom
    setIssuer(isAuthorized() ? 'Emisor autorizado. Las transacciones son solo para Solana Devnet.' : 'Esta billetera no es el emisor configurado.')
  } catch { setIssuer('No se conectó la billetera.') }
  finally { busy = false; issuerControls() }
})
async function write(action) {
  if (!isAuthorized() || busy) return
  let serial
  if (action !== 'create') {
    try { serial = parseSerial(input.value) } catch { setIssuer('Escribe el número de botella en el verificador primero.'); return }
  }
  if (action === 'withdraw' && !globalThis.confirm(`¿Retirar el registro #${label(serial)}? Esta acción no tiene reversión en el demo.`)) return
  busy = true
  issuerControls()
  const share = $('share')
  share.hidden = true
  setIssuer('Preparando transacción de Devnet…')
  let signature = null
  try {
    const recent = await connection.getLatestBlockhash('finalized')
    const tx = new Transaction({ feePayer: config.issuer, ...recent }).add(
      buildWrite(config, action, action === 'create' ? new Uint8Array(await digest) : serial),
    )
    if (!isAuthorized()) throw new Error('Emisor desconectado')
    const expectedMessage = tx.serializeMessage()
    const signed = await wallet.signTransaction(tx)
    if (!signed.serializeMessage().equals(expectedMessage)) throw new Error('Firma para otro mensaje')
    signature = await connection.sendRawTransaction(signed.serialize(), { preflightCommitment: 'finalized' })
    setIssuer('Enviada a Devnet. Esperando confirmación final…', explorer('tx', signature))
    const { value } = await connection.confirmTransaction({ ...recent, signature }, 'finalized')
    if (value.err) {
      setIssuer('Devnet rechazó la transacción. El cambio no se aplicó.', explorer('tx', signature))
      return
    }
    setIssuer('Transacción finalizada en Devnet.', explorer('tx', signature))
    if (action !== 'create') verify(label(serial))
    if (action === 'issue') {
      const url = new URL(location.pathname, location.origin)
      url.searchParams.set('b', label(serial))
      $('qr').src = await QRCode.toDataURL(url.toString(), { width: 360, margin: 2, errorCorrectionLevel: 'M' })
      $('label-url').href = url
      share.hidden = false
    }
  } catch (err) {
    if (signature) setIssuer('No se pudo confirmar el resultado desde aquí. Revisa la transacción antes de reintentar.', explorer('tx', signature))
    else if (String(err?.message).includes('custom program error: 0x1')) setIssuer('Ese registro ya existe. No se emitió un duplicado.')
    else setIssuer('La operación no se confirmó. Revisa la billetera, el saldo de prueba y la configuración de Devnet.')
  } finally { busy = false; issuerControls() }
}
for (const action of ['create', 'issue', 'withdraw']) $(action).addEventListener('click', () => write(action))
