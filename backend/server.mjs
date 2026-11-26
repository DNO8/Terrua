import { createServer } from 'node:http'
import { journal, coordinator, createHandler } from './core.mjs'
import { devnetAdapter } from './solana.mjs'
try {
  process.umask(0o077)
  const chain=devnetAdapter()
  const db=journal(process.env.TERRUA_JOURNAL_PATH,chain.scope)
  const controller=coordinator({chain,db,expected:chain.expected,network:'devnet'})
  const handler=createHandler({origin:process.env.TERRUA_PREVIEW_ORIGIN,tokenHash:process.env.TERRUA_INVITE_SHA256,controller})
  const server=createServer({ requestTimeout:15000, headersTimeout:5000 },handler)
  server.setTimeout(25_000)
  const port=Number(process.env.PORT??4310)
  if(!Number.isInteger(port)||port<1024||port>65535) throw Error()
  // Reverse proxy only; never listen on a public interface.
  server.listen(port,'127.0.0.1',()=>console.info('Terruá role signer listening on loopback'))
} catch {
  console.error('Terruá signer disabled: incomplete or invalid private configuration.')
  process.exitCode=1
}
