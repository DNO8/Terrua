// A read-only card for a single finalized demo. Local LiteSVM hashes never become links.
const origin='https://explorer.solana.com'
const pin={
  program:'6bsL2bmrcNbschx8fHaYVmC2tQot5VeqEgHrkgBMX5bc',
  nft:'EqHMybM44N89nch8ANsgZunT9QbDN4Sgn3CBt64QpidF',
  history:'3uiKQsRgyyZScEUXzkcdEhV7BnGekHyTk8XPdFmodJjS',
  digest:'2aba21ede444d447bd0e19487036dc31157ea344f397720fa0d7547d251da22d'
}
const addr=/^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const sig=/^[1-9A-HJ-NP-Za-km-z]{80,90}$/
const fs=['Vendimia','Fermentación','Crianza','Embotellado y acuñación']
const en=['Harvest','Fermentation','Aging','Bottling and mint']
function make(tag,text){
 const x=document.createElement(tag);x.textContent=text;return x
}
function a(text,path){
 const x=make('a',text);x.href=path;return x
}
const res=async path=>{
 const r=await fetch(path,{mode:'same-origin'});if(!r.ok)throw Error('missing evidence');return r
}
try{
 const [r,b]=await Promise.all([res('/nft/devnet/receipt.json').then(x=>x.json()),res('/nft/devnet/0401.json').then(x=>x.arrayBuffer())]);
 const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')
 const metadata=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));const t=metadata.terrua
 if(r.network!=='devnet'||r.serial!=='0401'||r.program!==pin.program||r.nft!==pin.nft||r.history!==pin.history||r.metadataSha256!==pin.digest||
    r.metadataUri!==location.origin+'/nft/devnet/0401.json'||h!==pin.digest||t.network!=='devnet'||t.core_asset!==pin.nft||
    t.registry_program!==pin.program||t.production.history!==pin.history||!Array.isArray(r.stages)||r.stages.length!==4||
    new Set(r.stages.map(s=>s.signature)).size!==4||new Set(r.stages.map(s=>s.actor)).size!==4||!r.stages.every((s,i)=>s.stage===i+1&&sig.test(s.signature)&&addr.test(s.actor)&&s.actor===t.production.role_wallets[i]&&s.commitment===t.production.commitments[i]&&Number.isSafeInteger(s.slot)&&s.slot>(i?r.stages[i-1].slot:0))) throw Error('mismatched evidence')
 const card=document.getElementById('devnet-proof')
 if(!card)throw Error('missing UI')
 function render(){
   const es=document.documentElement.lang.startsWith('es'), labels=es?fs:en
   const h2=make('h2',es?'NFT acuñado en Devnet':'NFT minted on Devnet')
   const intro=make('p',es?'Cuatro billeteras de prueba distintas firmaron la botella 0401. La última transacción registró el embotellado y creó el NFT de Metaplex Core.':'Four distinct test wallets signed bottle 0401. The final transaction recorded bottling and minted the Metaplex Core NFT.')
   const image=document.createElement('img');image.src='/nft/devnet/0401.png';image.className='devnet-nft-art';image.width=400;image.height=400;image.alt=es?'Pasaporte NFT de la botella 0401':'Bottle 0401 NFT passport';
   const facts=make('dl','');facts.className='devnet-facts';
   const keys=es?['Lote','Botella','Añada','Zona ilustrativa']:['Lot','Bottle','Vintage','Sample region'];
   metadata.attributes.forEach((x,i)=>facts.append(make('dt',keys[i]??x.trait_type),make('dd',x.value)));
   const name=make('h3',metadata.name);
   const list=make('ol','');list.className='devnet-stages'
   r.stages.forEach((s,i)=>{const li=make('li','');li.append(a(labels[i]+' ↗',origin+'/tx/'+s.signature+'?cluster=devnet'));list.append(li)})
   const links=make('p','')
   const md=a(es?'Descargar metadata':'Download metadata','/nft/devnet/0401.json');md.download='terrua-0401-devnet.json'
   links.append(a(es?'Ver NFT en Solana Explorer ↗':'View NFT in Solana Explorer ↗',origin+'/address/'+pin.nft+'?cluster=devnet'),' · ',md)
   const details=make('details','')
   const technicalLinks=make('p','')
   technicalLinks.append(a(es?'Ver programa en Solana Explorer':'View program in Solana Explorer',origin+'/address/'+pin.program+'?cluster=devnet'),' · ',a(es?'Ver transacción de despliegue':'View deployment transaction',origin+'/tx/4Wcoi5164rbEQhUtixkwF9ztsCyGDeXuwJMTCqq4gbyFCPeY5zSXbZuxSo44jTTyttyuPr67Ck5TzC5kTAgenzzc?cluster=devnet'))
   details.append(make('summary',es?'Detalles técnicos':'Technical details'),make('p','SHA-256'),make('code',h),technicalLinks)
   const side=make('div','');side.append(name,facts,list,links,details);
   const grid=make('div','');grid.className='devnet-grid';grid.append(image,side);
   card.replaceChildren(h2,intro,grid);card.hidden=false
 }
 render()
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
}catch{ /* Local evidence remains available; no unverified Explorer links. */ }
