import QRCode from 'qrcode'
import {mountProduction, resolveProductionEndpoint} from './production-client.js'
import {mountBottle} from './bottle-model.js'
const byId=id=>document.getElementById(id)
const parts={
  sello:['01 / Sello del cuello','En una botella real, un sello inviolable ayudaría a detectar aperturas. El demo no verifica el sello físico.'],
  qr:['02 / Etiqueta QR','Abre el verificador sin billetera. El QR es un enlace al registro, no una prueba de autenticidad física.'],
  serie:['03 / Número de serie','Identifica el registro en su lote. Si no puedes escanear, escribe 0401 en el verificador.'],
}
document.querySelectorAll('button[data-part]').forEach(button=>button.addEventListener('click',()=>{
  for (const sibling of document.querySelectorAll('button[data-part]')) sibling.setAttribute('aria-pressed',String(sibling===button))
  const [title,body]=parts[button.dataset.part]
  byId('part-title').textContent=title
  byId('part-text').textContent=body
}))
byId('example').addEventListener('click',()=>{
  const input=byId('serial')
  input.value='0401'
  input.focus()
})
const modelButton=byId('show-model')
const viewer=byId('viewer')
const diagram=byId('bottle-diagram')
const hotspots=document.querySelector('.hotspots')
const layer=byId('viewer-layer')
const runner=byId('demo-runner')
const next=byId('demo-next')
const stepButtons=[...runner.querySelectorAll('button[data-demo-step]')]
const steps=[
  ['Origen 1.200','Lote vinculado al emisor','01 / Registrar el lote','La viña prepara el lote y fija una huella digital de sus datos en el programa de Solana.','Siguiente: identificar botella'],
  ['Botella 0401','Número y QR en la contraetiqueta','02 / Identificar la botella','Este número distingue a la botella dentro del lote. El QR impreso abriría su registro público.','Siguiente: verificar'],
  ['Consultar 0401','Verificador público · sin billetera','03 / Comprobar el registro','El verificador consulta el estado en Devnet. Si no hay un despliegue configurado, no mostrará una confirmación.','Abrir el verificador'],
]
let activeStep=0
function showStep(index){
  if(index>=steps.length || index<0)return
  activeStep=index
  const [title,detail,step,text,action]=steps[index]
  for(const [i,button] of stepButtons.entries()){
    if(i===index) button.setAttribute('aria-current','step')
    else button.removeAttribute('aria-current')
  }
  byId('viewer-layer-kicker').textContent=`PASO ${index+1} / 3 · PROPUESTA`
  byId('viewer-layer-title').textContent=title
  byId('viewer-layer-detail').textContent=detail
  byId('part-title').textContent=step
  byId('part-text').textContent=text
  next.textContent=action
  if(!byId('native-parts').hidden)byId(index===0?'native-front':index===1?'native-back':'native-seal').click()
}
stepButtons.forEach((button,i)=>button.addEventListener('click',()=>showStep(i)))
next.addEventListener('click',()=>{
  if(activeStep<steps.length-1)showStep(activeStep+1)
  else{
    location.hash='verificar'
    byId('example').click()
  }
})
let view='reference'
let mainView='reference'
let nativeIsExact=false
const localViewer=byId('local-viewer')
const modelCode=byId('model-code')
const nativeParts=byId('native-parts')
const nativeControls=['native-front','native-back','native-seal'].map(byId)
const verifyQr=byId('bottle-verify-qr')
verifyQr.hidden=true
const verifyUrl = new URL(location.href)
verifyUrl.search=''
verifyUrl.searchParams.set('b','0401')
verifyUrl.hash='verificar'
byId('bottle-verify-link').href=verifyUrl.href
QRCode.toDataURL(verifyUrl.href,{width:220,margin:3,errorCorrectionLevel:'M'}).then(src=>{
  verifyQr.src=src
  verifyQr.hidden=false
}).catch(()=>{})
const canShowReference=mountBottle(byId('local-bottle'),byId('rotate-left'),byId('rotate-right'),verifyQr)
mainView=canShowReference?'reference':'diagram'
function switchView(mode){
  view=mode
  const showDiagram=view==='diagram', showReference=view==='reference'
  viewer.hidden=view!=='native'
  nativeParts.hidden=showDiagram
  localViewer.hidden=!showReference
  diagram.toggleAttribute('hidden',!showDiagram)
  hotspots.hidden=!showDiagram
  layer.hidden=true
  modelButton.hidden=mainView==='diagram'
  modelButton.textContent=showDiagram?'Volver a la vista 3D':'Ver esquema de etiqueta'
  modelButton.setAttribute('aria-pressed',String(showDiagram))
  byId('stage-title').textContent=showDiagram?'LA BOTELLA · ESQUEMA':showReference?'BOTELLA 3D · REFERENCIA TERRUÁ'
    :nativeIsExact?'BOTELLA 3D · MODELO SKETCHFAB':'BOTELLA 3D · REFERENCIA TERRUÁ'
  byId('viewer-instructions').textContent=showReference
    ? 'Referencia 3D de Terruá, distinta del modelo de Sketchfab. El QR legible está en la sección de comprobación.'
    :showDiagram?'Aquí puedes explorar el sello, la etiqueta y el número de serie ilustrados.'
    :nativeIsExact?'Modelo original de Sketchfab con etiquetas de demostración de Terruá. Arrastra para girarlo.'
    :'Modelo de referencia Terruá, no el de Sketchfab. Arrastra o usa los botones para rotar.'
  if(showDiagram)document.querySelector('button[data-part="qr"]').click()
  else showStep(activeStep)
}
switchView(mainView)
nativeControls.forEach((button,i)=>button.addEventListener('click',()=>{
  if(view==='reference'&&canShowReference)canShowReference(i===1?Math.PI:i===2?-.22:0)
  if(i>=1)modelCode.open=true
}))
modelButton.addEventListener('click',()=>switchView(view==='diagram'?mainView:'diagram'))
let webgl2=false
try{
  const probe=document.createElement('canvas').getContext('webgl2')
  webgl2=Boolean(probe)
  probe?.getExtension('WEBGL_lose_context')?.loseContext()
}catch{}
if(webgl2)import('./native-viewer.js').then(({mountNativeViewer})=>mountNativeViewer(viewer,{controls:nativeControls,verifyUrl:verifyUrl.href}))
  .then(({exact})=>{
    nativeIsExact=exact
    mainView='native'
    if(view!=='diagram')switchView(mainView)
  }).catch(()=>{})

const stages=byId('nft-stages')
const stageDetail=byId('nft-stage-detail')
const dateFormat=new Intl.DateTimeFormat('es-CL',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})
const productionRoles=['Equipo de vendimia','Equipo de enología','Equipo de bodega','Equipo de embotellado y etiquetado']
let nftButtons=[]
function copyControl(label,value){
  const button=document.createElement('button')
  button.type='button'
  button.className='soft copy-control'
  button.textContent=label
  button.addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(value)
      button.textContent='Copiado'
    }catch{button.textContent='Selecciona y copia el texto'}
  })
  return button
}
function proofLine(label,value,copyLabel){
  const p=document.createElement('p'), code=document.createElement('code')
  p.className='stage-signature'
  code.textContent=value
  p.append(label+' ',code,copyControl(copyLabel,value))
  return p
}
function showProduction(entry,index,stageProof){
  nftButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  const title=document.createElement('strong'), text=document.createElement('p')
  const role=document.createElement('p'), action=document.createElement('p')
  role.textContent='Rol de ejemplo: '+productionRoles[index]+'.'
  action.textContent=index===3
    ? 'Acción: registrar el embotellado y acuñar el NFT en una sola transacción.'
    : 'Acción: registrar esta etapa en una transacción propia.'
  action.className='stage-action' 
  title.textContent=`${String(index+1).padStart(2,'0')} / ${entry.title}`
  text.textContent=entry.description
  stageDetail.replaceChildren(title,text,role,action)
  if(stageProof){
    stageDetail.append(
      proofLine('Billetera del rol (prueba):',stageProof.actor,'Copiar dirección'),
      proofLine('Firma de laboratorio (no Devnet):',stageProof.signature,'Copiar firma'),
    )
  }else{
    const proof=document.createElement('p')
    proof.textContent='El recibo local no está disponible en este momento.'
    stageDetail.append(proof)
  }
}
const receiptPath='/nft/lab/production-receipt.json'
const bytesPath='/nft/lab/production-metadata.json'
const fetchLocal=path=>fetch(path,{credentials:'same-origin'})
const isPubkey = value=>typeof value==='string'&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)
function validStages(receipt){
  return receipt?.scope==='local-litesvm-only' && receipt.productionStatus==='4/4'
    && Array.isArray(receipt.stages) && receipt.stages.length===4
    && receipt.stages.every(x=>x?.accepted===true&&isPubkey(x.actor)&&/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(x.signature))
    && new Set(receipt.stages.map(x=>x.signature)).size===4
    && new Set(receipt.stages.map(x=>x.actor)).size===4
    && Array.isArray(receipt.roles) && receipt.stages.every((s,i)=>s.actor===receipt.roles[i])
}
async function production(){
  try{
    const response=await fetchLocal('/nft/0401.json')
    if(!response.ok)throw new Error()
    const metadata=await response.json(), data=metadata?.terrua
    if(data?.schema!=='terrua.bottle-passport.v1'||data.demo!==true||data.serial!=='0401'
       ||!Array.isArray(data.production)||data.production.length!==4
       ||data.production.some(x=>typeof x.title!=='string'||typeof x.description!=='string'
          ||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)))throw new Error()
    let proofs=[]
    try{
      const response=await fetchLocal(receiptPath)
      if(response.ok){
        const receipt=await response.json()
        if(validStages(receipt)&&receipt.stages.every((x,i)=>x.date===data.production[i].date))proofs=receipt.stages
      }
    }catch{}
    nftButtons=data.production.map((entry,index)=>{
      const li=document.createElement('li'), b=document.createElement('button'), number=document.createElement('span')
      const time=document.createElement('time'), label=document.createElement('strong')
      b.type='button';b.setAttribute('aria-pressed','false')
      time.dateTime=entry.date;time.textContent=dateFormat.format(new Date(entry.date+'T00:00:00Z'))
      number.textContent=String(index+1).padStart(2,'0');number.className='stage-number'
      label.textContent=entry.title;b.append(number,label,time);li.append(b);stages.append(li)
      b.addEventListener('click',()=>showProduction(entry,index,proofs[index]))
      return b
    })
    showProduction(data.production[0],0,proofs[0])
  }catch{
    stages.replaceChildren()
    stageDetail.textContent='No pudimos cargar la bitácora de muestra. El verificador sigue disponible.'
  }
}
byId('nft-verify').addEventListener('click',()=>byId('example').click())
production()

byId('verify-lab').addEventListener('click',async event=>{
  const button=event.currentTarget, status=byId('lab-result')
  button.disabled=true
  status.textContent='Comparando el archivo archivado…'
  try{
    const [file,record]=await Promise.all([bytesPath,receiptPath].map(fetchLocal))
    if(!file.ok||!record.ok)throw new Error()
    const [raw,receipt]=await Promise.all([file.arrayBuffer(),record.json()])
    const metadata=JSON.parse(new TextDecoder().decode(raw))
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('')
    if(!validStages(receipt)||metadata.terrua?.core_asset!==receipt.nft
       || metadata.terrua?.registry_pda!==receipt.bottlePda || metadata.terrua?.production?.history!==receipt.historyPda
       || !receipt.stages.every((s,i)=>s.commitment===metadata.terrua.production.commitments[i]
         && s.actor===metadata.terrua.production.role_wallets[i]) || hash!==receipt.metadataSha256)throw new Error()
    status.textContent=`El JSON coincide con el recibo de cuatro roles (SHA-256 ${hash.slice(0,12)}…). No valida una emisión en Devnet.`
  }catch{status.textContent='No pudimos comprobar el archivo local. No se mostrará como verificado.'}
  finally{button.disabled=false}
})

const expectedHistory=import.meta.env.VITE_TERRUA_PRODUCTION_HISTORY
const endpoint=resolveProductionEndpoint({
  configured:import.meta.env.VITE_TERRUA_PRODUCTION_API,origin:location.origin,expectedHistory,
})
mountProduction(byId('production-devnet'),{endpoint,expectedHistory})
