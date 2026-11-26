import { Keypair } from '@solana/web3.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const dir=process.argv[2]
if(typeof dir!=='string'||!dir.startsWith('/tmp/')||resolve(dir)!==dir||!/^\/tmp\/terrua-roles-[a-zA-Z0-9_-]{8,60}$/.test(dir)){
  console.error('Use a new /tmp/terrua-roles-<random> directory, outside all source trees.');process.exit(1)
}
process.umask(0o077)
mkdirSync(dir,{mode:0o700})
const names=['harvest','fermentation','aging','bottling','payer']
const entries=names.map(name=>{
  const kp=Keypair.generate()
  try {writeFileSync(dir+'/'+name+'.json',JSON.stringify([...kp.secretKey]),{mode:0o600,flag:'wx'})}
  finally { kp.secretKey.fill(0) }
  return [name,kp.publicKey.toBase58()]
})
console.log(JSON.stringify(Object.fromEntries(entries),null,2))
