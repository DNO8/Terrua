const address = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const signature = /^[1-9A-HJ-NP-Za-km-z]{80,90}$/
const sha = /^[a-f0-9]{64}$/
export const roles = ['Vendimia','Fermentación','Crianza','Embotellado']
// Pin the exact published lab pair rather than trusting digest text from the same response.
export const expected = Object.freeze({
  asset:'CEbTy49PKz1Sb2kpqy9xh9FLdTsDJV7eELrXE9CukK2Y',
  hash:'47374314d62e84774f41d0fa1e722a7f09fbc0e1398fcf27fb48a434c9bf9853'
})
export async function verifyEvidence(receipt, bytes){
  const hashed = await crypto.subtle.digest('SHA-256', bytes)
  const digest = [...new Uint8Array(hashed)].map(x=>x.toString(16).padStart(2,'0')).join('')
  if(digest!==expected.hash || receipt?.metadataSha256!==digest || receipt?.nft!==expected.asset || receipt?.scope!=='local-litesvm-only' || receipt.productionStatus!=='4/4') throw Error('inconsistente')
  const raw = new TextDecoder('utf-8',{fatal:true}).decode(bytes)
  const metadata=JSON.parse(raw), t=metadata.terrua, pr=t?.production
  if(t?.network!=='local-svm' || t.demo!==true || t.serial!=='0401' || t.core_asset!==receipt.nft || t.registry_program!==receipt.registryProgram || t.registry_pda!==receipt.bottlePda || pr?.history!==receipt.historyPda ||
    !Array.isArray(metadata.attributes)||!Array.isArray(receipt.roles)||receipt.roles.length!==4||new Set(receipt.roles).size!==4||
    !Array.isArray(receipt.stages)||receipt.stages.length!==4||new Set(receipt.stages.map(s=>s.signature)).size!==4||
    pr.stages?.length!==4||pr.role_wallets?.length!==4||pr.commitments?.length!==4||
    !receipt.stages.every((s,i)=>s.accepted===true&&address.test(s.actor)&&s.actor===receipt.roles[i]&&s.actor===pr.role_wallets[i]&&signature.test(s.signature)&&sha.test(s.commitment)&&s.commitment===pr.commitments[i]&&s.stage===pr.stages[i].stage&&s.date===pr.stages[i].date)) throw Error('inconsistente')
  return {raw, metadata, digest}
}
