import { createHash, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { chmodSync, lstatSync, openSync, closeSync } from 'node:fs'
import { isAbsolute } from 'node:path'

export const ROLES = Object.freeze(['Vendimia','Fermentación','Crianza','Embotellado'])
export const MAX_ATTEMPTS = 2
const hex = /^[a-f0-9]{64}$/
const b58 = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/
export const digest = b => createHash('sha256').update(b).digest('hex')
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)

export function journal(path, scope) {
  if (path !== ':memory:') {
    if (!isAbsolute(path)) throw new Error('JOURNAL_NOT_ABSOLUTE')
    try { closeSync(openSync(path,'wx',0o600)) } catch (e) { if (e.code !== 'EEXIST') throw e }
    const s = lstatSync(path)
    if (!s.isFile() || (s.mode & 0o077)) throw new Error('JOURNAL_NOT_PRIVATE')
    chmodSync(path,0o600)
  }
  const db = new DatabaseSync(path)
  db.exec('PRAGMA busy_timeout=3000; PRAGMA synchronous=FULL;')
  db.exec(`CREATE TABLE IF NOT EXISTS settings (scope TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS attempts (
stage INTEGER NOT NULL CHECK (stage BETWEEN 1 AND 4), id TEXT PRIMARY KEY, height INTEGER NOT NULL,
state TEXT NOT NULL CHECK (state IN ('pending','expired','verified','failed')),
slot INTEGER);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending ON attempts(stage) WHERE state='pending';`)
  db.exec('BEGIN IMMEDIATE')
  try {
    const rows = db.prepare('SELECT scope FROM settings').all()
    if (!rows.length) db.prepare('INSERT INTO settings VALUES (?)').run(scope)
    else if (rows.length !== 1 || rows[0].scope !== scope) throw new Error('JOURNAL_SCOPE_MISMATCH')
    db.exec('COMMIT')
  } catch(e) { db.exec('ROLLBACK'); db.close(); throw e }
  return {
    rows: () => db.prepare('SELECT stage,id,height,state,slot FROM attempts ORDER BY stage, rowid').all(),
    reserve(stage,id,height) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const rows = db.prepare('SELECT id,state FROM attempts WHERE stage=?').all(stage)
        if (rows.some(r=>r.state === 'pending' || r.state === 'verified')) { db.exec('COMMIT'); return false }
        if (rows.length >= MAX_ATTEMPTS) throw new ApiError(409,'ATTEMPTS_EXHAUSTED')
        db.prepare("INSERT INTO attempts(stage,id,height,state) VALUES(?,?,?,'pending')").run(stage,id,height)
        db.exec('COMMIT')
        return true
      } catch(e) { db.exec('ROLLBACK'); throw e }
    },
    mark: (id,state,slot=null) => db.prepare("UPDATE attempts SET state=?,slot=? WHERE id=? AND state='pending'").run(state,slot,id),
    close: () => db.close(),
  }
}
export class ApiError extends Error {
  constructor(status,code) { super(code); this.status=status; this.code=code }
}
const fail = (status,code) => { throw new ApiError(status,code) }

export function coordinator({ chain, db, expected, network }) {
  const check = async () => {
    await chain.verifyContext()
    const s = await chain.read()
    if (!s) fail(503,'ROLES_NOT_REGISTERED')
    if (!Number.isInteger(s.completed) || s.completed < 0 || s.completed > 4 || !same(s.roles,expected.roles) ||
        !same(s.commitments,expected.commitments.slice(0,s.completed)) || s.history!==expected.history ||
        (s.completed === 4 ? s.coreAsset!==expected.asset || s.metadataSha256!==expected.metadataSha256 :
          Boolean(s.coreAsset || s.metadataSha256))) fail(409,'CHAIN_STATE_MISMATCH')
    if (s.completed === 4) await chain.verifyAsset()
    return s
  }
  async function reconcile() {
    // Finalization may advance during reads. Never infer a receipt from a signature alone.
    let s=await check()
    for (const row of db.rows().filter(x=>x.state==='pending')) {
      const stat=await chain.status(row.id)
      if (stat?.confirmationStatus === 'finalized') {
        if (stat.err) db.mark(row.id,'failed')
        else {
          if (s.completed < row.stage) s=await check()
          if (s.completed < row.stage) fail(503,'FINALIZED_READ_NOT_CAUGHT_UP')
          await chain.verifyReceipt(row.stage,row.id,stat.slot)
          db.mark(row.id,'verified',stat.slot)
        }
      } else if (stat === null && (await chain.height()) > row.height) {
        db.mark(row.id,'expired')
      }
    }
    const rows=db.rows()
    const receipts=rows.filter(r=>r.state==='verified' && r.stage<=s.completed).map(r=>({
      stage:r.stage, signature:r.id, slot:r.slot,
      ...(network==='devnet' ? {explorer:'https://explorer.solana.com/tx/'+r.id+'?cluster=devnet'} : {}),
    }))
    return {network,serial:'0401',completed:s.completed,history:s.history,nft:s.coreAsset,metadataSha256:s.metadataSha256,
      stages:ROLES.map((name,i)=>({stage:i+1,name,signer:expected.roles[i],commitment:expected.commitments[i],
        status:i+1<=s.completed?'finalized':rows.some(r=>r.stage===i+1&&r.state==='pending')?'pending':'not_started'})),
      receipts, pendingStage:rows.find(r=>r.state==='pending')?.stage??null}
  }
  return {
    state: reconcile,
    async submit(stage) {
      const view=await reconcile()
      if (stage<=view.completed) return {status:200,view}
      if (stage!==view.completed+1) fail(409,'OUT_OF_ORDER')
      if (view.pendingStage!==null) return {status:202,view}
      const t=await chain.prepare(stage)
      if (!b58.test(t.id) || !Number.isSafeInteger(t.height) || t.height<=0) fail(503,'BAD_TX_PREPARATION')
      if (!db.reserve(stage,t.id,t.height)) return {status:202,view:await reconcile()}
      try { await chain.send(t) } catch {
        // An RPC timeout is ambiguous. Preserve reservation; don't create a new signature.
        return {status:202,view:{...view,pendingStage:stage,stages:view.stages.map(x=>x.stage===stage?{...x,status:'pending'}:x)}}
      }
      const after=await reconcile()
      return {status:after.completed>=stage?200:202,view:after}
    },
  }
}

export function createHandler({origin,tokenHash,controller, secure=true}) {
  const u = new URL(origin)
  if (u.origin!==origin || (secure ? u.protocol!=='https:' : origin!=='http://127.0.0.1')) throw new Error('BAD_ORIGIN_CONFIG')
  if (!hex.test(tokenHash) || /^0+$/.test(tokenHash)) throw new Error('BAD_TOKEN_CONFIG')
  const auth = req => {
    const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization??'')
    return m && timingSafeEqual(Buffer.from(digest(m[1]),'hex'),Buffer.from(tokenHash,'hex'))
  }
  let writeBusy=false
  return async (req,res) => {
    const reply=(status,body)=>{
      res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',
        'x-content-type-options':'nosniff','referrer-policy':'no-referrer'})
      res.end(JSON.stringify(body))
    }
    try {
      if (req.url !== '/api/production') fail(404,'NOT_FOUND')
      if (req.method!=='GET' && req.method!=='POST') fail(405,'METHOD_NOT_ALLOWED')
      if ((req.method==='POST'||req.headers.origin!==undefined) && req.headers.origin!==origin) fail(403,'ORIGIN_NOT_ALLOWED')
      if (!auth(req)) fail(401,'INVITE_REQUIRED')
      if (req.method==='GET') return reply(200,await controller.state())
      if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']??'')) fail(415,'JSON_REQUIRED')
      if (Number(req.headers['content-length']??0)>32) fail(413,'BODY_TOO_LARGE')
      req.setTimeout(5000,()=>req.destroy())
      const chunks=[];let size=0
      // Do not destroy server request on ordinary tail after bounded overflow.
      for await (const part of req.iterator({destroyOnReturn:false})) {
        size+=part.length
        if(size>32){req.resume();fail(413,'BODY_TOO_LARGE')}
        chunks.push(part)
      }
      const stage=/^\s*\{\s*"stage"\s*:\s*([1-4])\s*\}\s*$/.exec(Buffer.concat(chunks).toString('utf8'))
      if (!stage) fail(400,'INVALID_STAGE')
      if (writeBusy) fail(429,'WRITE_BUSY')
      writeBusy=true
      try { const out=await controller.submit(Number(stage[1])); reply(out.status,out.view) }
      finally { writeBusy=false }
    } catch(e) {
      reply(e instanceof ApiError ? e.status : 503,{code:e instanceof ApiError ? e.code : 'SERVICE_UNAVAILABLE'})
    }
  }
}
