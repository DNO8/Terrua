import {roles,verifyEvidence} from './evidence.mjs'
const $=id=>document.getElementById(id)
const step=$('next'), reset=$('reset'), result=$('asset-card'), status=$('status')
async function load(path){
  const r=await fetch(path,{mode:'same-origin'})
  if(!r.ok) throw Error('archivo no disponible')
  return r
}
function el(tag,value,cl){
  const e=document.createElement(tag);e.textContent=value
  if(cl)e.className=cl
  return e
}
try{
  const [receipt,bytes]=await Promise.all([
    load('../nft/lab/production-receipt.json').then(r=>r.json()),
    load('../nft/lab/production-metadata.json').then(r=>r.arrayBuffer())
  ])
  const {raw,metadata,digest}=await verifyEvidence(receipt,bytes)
  $('nft-name').textContent=metadata.name
  $('nft-description').textContent=metadata.description
  $('traits').replaceChildren(...metadata.attributes.flatMap(x=>[el('dt',x.trait_type),el('dd',x.value)]))
  $('dates').replaceChildren(...metadata.terrua.production.stages.map(s=>el('li',s.stage+' · '+s.date)))
  $('digest').textContent=digest
  $('raw').textContent=raw
  $('asset').textContent=receipt.nft
  $('mint-signature').textContent=receipt.stages[3].signature
  $('metadata').hidden=false
  result.hidden=false
  let count=0
  function render(){
    $('stages').replaceChildren(...receipt.stages.map((s,i)=>{
      const li=el('li','',i<count?'done':'')
      li.append(el('strong',String(i+1).padStart(2,'0')+' · '+roles[i]),el('span',i<count?'✓ Mostrada':'Pendiente','stage-state'))
      if(i<count){
        const d=document.createElement('details'), p=document.createElement('p'), q=document.createElement('p')
        p.append('Billetera: ',el('code',s.actor));q.append('Firma local: ',el('code',s.signature))
        d.append(el('summary','Ver comprobante de '+roles[i].toLowerCase()),p,q);li.append(d)
      }
      return li
    }))
    status.textContent=count===4?'4 de 4 firmas. La acuñación local está registrada.':count+' de 4 firmas mostradas.'
    step.disabled=count===4
    step.textContent=count===3?'Ver acuñación y firma final':count===4?'Recorrido completo':'Ver firma de '+roles[count].toLowerCase()
    reset.hidden=count===0
  }
  step.addEventListener('click',()=>{if(count<4){count++;render();if(count===4)result.focus()}})
  reset.addEventListener('click',()=>{count=0;render();step.focus()})
  render()
}catch{
  status.textContent='No se pudo comprobar la evidencia. El recorrido queda deshabilitado; recarga la página para volver a intentar.'
}
