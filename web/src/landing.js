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
}
stepButtons.forEach((button,i)=>button.addEventListener('click',()=>showStep(i)))
next.addEventListener('click',()=>{
  if(activeStep<steps.length-1)showStep(activeStep+1)
  else{
    location.hash='verificar'
    byId('example').click()
  }
})
modelButton.addEventListener('click',()=>{
  const opening=viewer.hidden
  if(opening){
    const iframe=document.createElement('iframe')
    iframe.src='https://sketchfab.com/models/792dbf6bfa35449ea6b5b8dc6c090825/embed'
    iframe.title='Wine Bottle, modelo 3D de Sean Thomas en Sketchfab'
    iframe.allow='fullscreen'
    iframe.referrerPolicy='no-referrer'
    viewer.append(iframe)
    showStep(0)
  }else {
    viewer.replaceChildren()
    document.querySelector('button[data-part="qr"]').click()
  }
  viewer.hidden=!opening
  layer.hidden=!opening
  runner.hidden=!opening
  diagram.style.display=opening?'none':''
  hotspots.hidden=opening
  modelButton.textContent=opening?'Volver al esquema':'Iniciar demo 3D'
  modelButton.setAttribute('aria-expanded',String(opening))
})

const stages=byId('nft-stages')
const stageDetail=byId('nft-stage-detail')
const dateFormat=new Intl.DateTimeFormat('es-CL',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})
let nftButtons=[]
function showProduction(entry,index){
  nftButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)))
  const title=document.createElement('strong'), text=document.createElement('p')
  title.textContent=`${String(index+1).padStart(2,'0')} / ${entry.title}`
  text.textContent=entry.description
  stageDetail.replaceChildren(title,text)
}
async function production(){
  try{
    const response=await fetch('/nft/0401.json',{credentials:'same-origin'})
    if(!response.ok)throw new Error()
    const metadata=await response.json(), data=metadata?.terrua
    if(data?.schema!=='terrua.bottle-passport.v1'||data.demo!==true||data.serial!=='0401'
       ||!Array.isArray(data.production)||data.production.length!==4
       ||data.production.some(x=>typeof x.title!=='string'||typeof x.description!=='string'
          ||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)))throw new Error()
    nftButtons=data.production.map((entry,index)=>{
      const li=document.createElement('li'), b=document.createElement('button'), number=document.createElement('span')
      const time=document.createElement('time'), label=document.createElement('strong')
      b.type='button';b.setAttribute('aria-pressed','false')
      time.dateTime=entry.date;time.textContent=dateFormat.format(new Date(entry.date+'T00:00:00Z'))
      number.textContent=String(index+1).padStart(2,'0');number.className='stage-number'
      label.textContent=entry.title;b.append(number,label,time);li.append(b);stages.append(li)
      b.addEventListener('click',()=>showProduction(entry,index))
      return b
    })
    showProduction(data.production[0],0)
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
    const [file,record]=await Promise.all(['/nft/lab/metadata.json','/nft/lab/receipt.json'].map(path=>fetch(path,{credentials:'same-origin'})))
    if(!file.ok||!record.ok)throw new Error()
    const [raw,receipt]=await Promise.all([file.arrayBuffer(),record.json()])
    const metadata=JSON.parse(new TextDecoder().decode(raw))
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('')
    if(receipt.scope!=='local-litesvm-only'||!receipt.mint?.accepted||metadata.terrua?.core_asset!==receipt.asset
       || metadata.terrua?.registry_pda!==receipt.bottlePda || hash!==receipt.metadataSha256)throw new Error()
    status.textContent=`Coincide con el recibo de laboratorio (SHA-256 ${hash.slice(0,12)}…). No valida una emisión en Devnet.`
  }catch{status.textContent='No pudimos comprobar el archivo local. No se mostrará como verificado.'}
  finally{button.disabled=false}
})
