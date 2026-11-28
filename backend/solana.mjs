import { createHmac } from 'node:crypto'
import { fstatSync, openSync, readFileSync, closeSync, constants } from 'node:fs'
import { isAbsolute } from 'node:path'
import { Connection, Keypair, PublicKey, Transaction, TransactionInstruction, ComputeBudgetProgram } from '@solana/web3.js'
import { create, deserializeAssetV1, mplCore } from '@metaplex-foundation/mpl-core'
import { createSignerFromKeypair, lamports, signerIdentity, publicKey } from '@metaplex-foundation/umi'
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults'
import { digest, ApiError } from './core.mjs'
import { chainFile } from './shared-path.mjs'
const { productionHistory, readProduction, stageMessage, PRODUCTION_STEPS, buildStage } = await import(chainFile('web/src/production.js'))
const { lookup } = await import(chainFile('web/src/protocol.js'))
const { LOT } = await import(chainFile('web/src/manifest.js'))
const { buildMetadata, CORE_PROGRAM, encodeMetadata, SERIAL, MAX_METADATA_BYTES } = await import(chainFile('nft/metadata.mjs'))

// Only the official Devnet RPC. Never auto-failover to an unverified host/cluster.
const RPC='https://api.devnet.solana.com'
const GENESIS='EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
const LOADER=new PublicKey('BPFLoaderUpgradeab1e11111111111111111111111')
const FIELDS=['TERRUA_HARVEST_KEY','TERRUA_FERMENTATION_KEY','TERRUA_AGING_KEY','TERRUA_BOTTLING_KEY','TERRUA_PAYER_KEY']
const key = x => {
  const p=new PublicKey(x)
  if(p.toBase58()!==x || p.equals(PublicKey.default)) throw new Error('BAD_PUBLIC_KEY')
  return p
}
function roleSecret(env, name) {
  const value=env[name], file=env[name+'_FILE']
  if(Boolean(value)===Boolean(file)) throw new Error('ROLE_KEY_SOURCE_AMBIGUOUS')
  if(value) return value
  if(!isAbsolute(file)) throw new Error('ROLE_KEY_FILE_NOT_PRIVATE')
  try {
    const fd=openSync(file,constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const st=fstatSync(fd)
      if(!st.isFile() || st.size<100 || st.size>400 || (st.mode&0o077) || st.uid!==process.getuid())
        throw new Error('ROLE_KEY_FILE_NOT_PRIVATE')
      return readFileSync(fd,'utf8')
    } finally { closeSync(fd) }
  } catch { throw new Error('ROLE_KEY_FILE_NOT_PRIVATE') }
}
function loadKey(raw) {
  // Parse standardized 64-byte tool keypair without printing JSON or validation errors.
  try {
    const data=JSON.parse(raw)
    if(!Array.isArray(data)||data.length!==64||!data.every(x=>Number.isInteger(x)&&x>=0&&x<=255)) throw Error()
    return Keypair.fromSecretKey(Uint8Array.from(data))
  } catch { throw new Error('ROLE_KEY_INVALID') }
}
function checkUrl(raw) {
  const u=new URL(raw)
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||
     !/\.[a-z]{2,}$/i.test(u.hostname)||/\.(local|test|example|invalid|internal|localhost)$/i.test(u.hostname)) throw Error('BAD_METADATA_URL')
  return u
}
const constantError=(detail='CONFIG_MISMATCH')=>new ApiError(503, detail)

export function devnetAdapter(env=process.env, io={}) {
  if(env.TERRUA_ENABLE_DEVNET_WRITES!=='true') throw new Error('DEVNET_WRITES_DISABLED')
  const program=key(env.TERRUA_PROGRAM), issuer=key(env.TERRUA_ISSUER)
  if(!PublicKey.isOnCurve(issuer.toBytes())) throw new Error('BAD_ISSUER')
  const programSha=env.TERRUA_PROGRAM_SHA256
  if(!/^[a-f0-9]{64}$/.test(programSha??'') || /^0+$/.test(programSha)) throw new Error('BAD_PROGRAM_DIGEST')
  const [harvest, ferment, age, bottle, feePayer] = FIELDS.map(k=>loadKey(roleSecret(env,k)))
  const stages=[harvest,ferment,age,bottle], roles=stages.map(k=>k.publicKey.toBase58())
  if(!roles.every((k,i)=>k===key((env.TERRUA_ROLE_ADDRESSES??'').split(',')[i]).toBase58())||
    (env.TERRUA_ROLE_ADDRESSES??'').split(',').length!==4) throw new Error('ROLE_ADDRESS_MISMATCH')
  const core=new PublicKey(CORE_PROGRAM)
  if(new Set([...roles,issuer.toBase58(),program.toBase58(),feePayer.publicKey.toBase58(),CORE_PROGRAM]).size!==8) throw new Error('ROLE_OVERLAP')
  const seed=createHmac('sha256',Buffer.from(bottle.secretKey.subarray(0,32))).update(
    `terrua/demo/devnet/core-asset/v1/${program}/${issuer}/${LOT.id}/${SERIAL}`
  ).digest()
  const asset=Keypair.fromSeed(seed)
  seed.fill(0)
  if([...roles,issuer.toBase58(),program.toBase58(),feePayer.publicKey.toBase58(),CORE_PROGRAM].includes(asset.publicKey.toBase58())) throw new Error('ASSET_COLLISION')
  const metadataUri=checkUrl(env.TERRUA_METADATA_URI)
  const approved=checkUrl(env.TERRUA_METADATA_ORIGIN)
  if(approved.href!==approved.origin+'/'||metadataUri.origin!==approved.origin) throw new Error('METADATA_ORIGIN_MISMATCH')
  const verifyBaseUrl=checkUrl(env.TERRUA_VERIFY_URL).href
  const imageUrl=checkUrl(env.TERRUA_IMAGE_URL).href
  const config={program,issuer,lotId:LOT.id}
  const manifestHash=digest(Buffer.from(JSON.stringify(LOT)))
  const commitments=PRODUCTION_STEPS.map((s,i)=>digest(stageMessage(config,SERIAL,i+1,s,manifestHash)))
  const history=productionHistory(config,SERIAL).toBase58()
  const metadata=buildMetadata({network:'devnet',issuer:issuer.toBase58(),registryProgram:program.toBase58(),
    coreAsset:asset.publicKey.toBase58(),verifyBaseUrl,imageUrl,imageType:'image/png',
    productionProof:{history,commitments,roles}})
  const bound=metadata.terrua.production
  if(JSON.stringify(bound.role_wallets)!==JSON.stringify(roles)||bound.auth!=='terrua-stage-signatures-v1') throw new Error('ROLE_METADATA_UNSUPPORTED')
  const bytes=encodeMetadata(metadata), metadataSha256=digest(bytes)
  const expected=Object.freeze({roles,commitments,history,asset:asset.publicKey.toBase58(),metadataSha256})
  const scope=digest(JSON.stringify({version:1,network:'devnet',program:program.toBase58(),programSha,expected,payer:feePayer.publicKey.toBase58(),uri:metadataUri.href}))
  const adapterFetch=(url,opts)=>fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(10_000)})
  const conn=io.connection??new Connection(RPC,{commitment:'finalized',disableRetryOnRateLimit:true,fetch:adapterFetch})
  const umi=createUmi('http://127.0.0.1:1').use(mplCore())
  umi.rpc=new Proxy({}, {get(){throw new Error('Unexpected Umi network access')}})
  const umiSigner=k=>createSignerFromKeypair(umi,{publicKey:publicKey(k.publicKey.toBase58()),secretKey:k.secretKey})
  const payer=umiSigner(feePayer), finalActor=umiSigner(bottle), nftSigner=umiSigner(asset)
  umi.use(signerIdentity(payer))
  function instructionPack(n,blockhash) {
    const t=new Transaction({feePayer:feePayer.publicKey,recentBlockhash:blockhash})
    t.add(ComputeBudgetProgram.setComputeUnitLimit({units:190_000}),buildStage(config,SERIAL,n,Buffer.from(commitments[n-1],'hex'),
      {actor:stages[n-1].publicKey,payer:feePayer.publicKey,...(n===4?{asset:asset.publicKey,metadataSha256:Buffer.from(metadataSha256,'hex')}:{})}))
    if(n===4){
      const coreIx=create(umi,{asset:nftSigner,authority:finalActor,payer,owner:publicKey(issuer.toBase58()),
        updateAuthority:publicKey(issuer.toBase58()),name:metadata.name,uri:metadataUri.href,
        plugins:[{type:'Attributes',attributeList:[{key:'metadata_sha256',value:metadataSha256}]},{type:'ImmutableMetadata'}]}).getInstructions()
      if(coreIx.length!==1||coreIx[0].programId!==CORE_PROGRAM||coreIx[0].data[0]!==20) throw constantError('CORE_INSTRUCTION_MISMATCH')
      const i=coreIx[0]
      t.add(new TransactionInstruction({programId:core,data:Buffer.from(i.data),keys:i.keys.map(x=>({...x,pubkey:new PublicKey(x.pubkey)}))}))
    }
    return t
  }
  const publicCall = async (uri,maxBytes) => {
    const r=await (io.metadataFetch??fetch)(uri,{redirect:'error',signal:AbortSignal.timeout(8000),headers:{accept:'application/json'}})
    if(!r.ok||!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')??'')||
      Number(r.headers.get('content-length')??0)>maxBytes||!r.body) throw constantError('METADATA_NOT_PUBLISHED')
    const chunks=[];let size=0
    const reader=r.body.getReader()
    try {
      for(;;) {
        const c=await reader.read()
        if(c.done) break
        size+=c.value.length
        if(size>maxBytes){await reader.cancel();throw constantError('METADATA_NOT_PUBLISHED')}
        chunks.push(c.value)
      }
    } finally { reader.releaseLock() }
    return Buffer.concat(chunks)
  }
  async function verifyContext() {
    if(await conn.getGenesisHash()!==GENESIS) throw constantError('WRONG_CLUSTER')
    const [programAccount,coreAccount]=await conn.getMultipleAccountsInfo([program,core],'finalized')
    if(!programAccount?.executable||!programAccount.owner.equals(LOADER)||programAccount.data.length!==36||
      programAccount.data.readUInt32LE(0)!==2||!coreAccount?.executable||!coreAccount.owner.equals(LOADER)) throw constantError('BAD_PROGRAM')
    const [derived]=PublicKey.findProgramAddressSync([program.toBuffer()],LOADER)
    if(!derived.equals(new PublicKey(programAccount.data.subarray(4)))) throw constantError('BAD_PROGRAM')
    const code=await conn.getAccountInfo(derived,'finalized')
    if(!code||!code.owner.equals(LOADER)||code.executable||code.data.length<=45||code.data.readUInt32LE(0)!==3||code.data[12]!==0||
       digest(code.data.subarray(45))!==programSha) throw constantError('PROGRAM_NOT_IMMUTABLE_PINNED')
  }
  return {
    expected,scope,metadataBytes:bytes,
    async read() {
      const lot=await lookup(conn,config,SERIAL,Buffer.from(manifestHash,'hex'))
      if(lot.status!=='issued') throw constantError('BOTTLE_NOT_ISSUED')
      const state=await readProduction(conn,config,SERIAL)
      return state?.roles?.length===4?state:null
    },
    verifyContext,
    async verifyAsset() {
      const raw=await conn.getAccountInfo(asset.publicKey,'finalized')
      if(!raw||!raw.owner.equals(core)||raw.executable) throw constantError('ASSET_NOT_FOUND')
      const a=deserializeAssetV1({publicKey:publicKey(asset.publicKey.toBase58()),owner:publicKey(CORE_PROGRAM),
        data:raw.data,lamports:lamports(raw.lamports),executable:raw.executable})
      const v=a.attributes?.attributeList
      if(a.owner!==issuer.toBase58()||a.updateAuthority?.type!=='Address'||a.updateAuthority?.address!==issuer.toBase58()||a.uri!==metadataUri.href||a.name!==metadata.name||!a.immutableMetadata||
         a.royalties||v?.length!==1||v[0].key!=='metadata_sha256'||v[0].value!==metadataSha256) throw constantError('ASSET_MISMATCH')
    },
    status: async id => (await conn.getSignatureStatuses([id],{searchTransactionHistory:true})).value[0],
    height: () => conn.getBlockHeight('finalized'),
    async verifyReceipt(stage,id,slot) {
      const entry=await conn.getTransaction(id,{commitment:'finalized',maxSupportedTransactionVersion:0})
      if(!entry||entry.version!=='legacy'||entry.slot!==slot||!entry.meta||entry.meta.err||
         entry.transaction.signatures[0]!==id) throw constantError('RECEIPT_MISMATCH')
      const m=entry.transaction.message
      const expectedMessage=instructionPack(stage,m.recentBlockhash).serializeMessage()
      if(!Buffer.from(m.serialize()).equals(expectedMessage)) throw constantError('RECEIPT_MISMATCH')
    },
    async prepare(n) {
      if(n===4 && !(await publicCall(metadataUri.href,MAX_METADATA_BYTES)).equals(bytes)) throw constantError('METADATA_BYTES_MISMATCH')
      const balance=await conn.getBalance(feePayer.publicKey,'finalized')
      if(balance>50_000_000||balance<(n===4?8_000_000:20_000)) throw constantError('PAYER_BALANCE_OUT_OF_RANGE')
      const recent=await conn.getLatestBlockhash('finalized')
      const t=instructionPack(n,recent.blockhash)
      const fee=await conn.getFeeForMessage(t.compileMessage(),'finalized')
      if(!Number.isInteger(fee.value)||fee.value<=0||fee.value>20_000) throw constantError('FEE_OUT_OF_RANGE')
      t.sign(feePayer, stages[n-1], ...(n===4?[asset]:[]))
      const wire=t.serialize({requireAllSignatures:true,verifySignatures:true})
      if(wire.length>1232) throw constantError('TX_LENGTH_OUT_OF_RANGE')
      const id=toBase58(t.signature)
      return {id,height:recent.lastValidBlockHeight,wire}
    },
    async send(t) {
      const id=await conn.sendRawTransaction(t.wire,{maxRetries:0,skipPreflight:false,preflightCommitment:'finalized'})
      if(id!==t.id) throw constantError('SIGNATURE_MISMATCH')
    },
  }
}
// Compact signer receipt encoder, no dynamic encoding dependencies.
const alphabet='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function toBase58(data) {
  let value=BigInt('0x'+Buffer.from(data).toString('hex')), encoded=''
  while(value){encoded=alphabet[Number(value%58n)]+encoded;value/=58n}
  for(const byte of data){if(byte!==0) break; encoded='1'+encoded}
  return encoded
}
