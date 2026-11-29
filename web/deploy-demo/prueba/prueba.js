const byId=id=>document.getElementById(id)
const names=['Vendimia','Fermentación','Crianza','Embotellado']
const base58='[1-9A-HJ-NP-Za-km-z]'
const addr=new RegExp('^'+base58+'{32,44}$')
const sig=new RegExp('^'+base58+'{80,90}$')
const hash=/^[0-9a-f]{64}$/
const step=byId('advance'), reset=byId('reset'), status=byId('progress')
try {
  const response=await fetch('./recibo-local.json',{credentials:'same-origin'})
  if(!response.ok) throw Error()
  const r=await response.json()
  if(r?.scope!=='http + genuine role-aware Terruá/Core execution in local LiteSVM, no Devnet'||
    r.stages?.length!==4||r.receipts?.length!==4||!addr.test(r.nft)||!hash.test(r.metadataSha256)||
    r.stages.some((s,i)=>s.stage!==i+1||s.name!==names[i]||s.status!=='finalized'||!addr.test(s.signer)||
      !hash.test(s.commitment)||r.receipts[i].stage!==i+1|| !sig.test(r.receipts[i].signature))||
    new Set(r.stages.map(s=>s.signer)).size!==4||new Set(r.receipts.map(x=>x.signature)).size!==4) throw Error()
  let count=0
  const list=byId('stages')
  function field(title,value) {
    const p=document.createElement('p'), code=document.createElement('code')
    code.textContent=value
    p.append(title+' ',code)
    return p
  }
  function render() {
    list.replaceChildren(...r.stages.map((s,i)=>{
      const li=document.createElement('li'), title=document.createElement('strong')
      title.textContent=(i+1)+'. '+s.name
      li.append(title)
      if(i<count) li.append(field('Wallet:',s.signer),field('Firma local:',r.receipts[i].signature))
      return li
    }))
    step.disabled=count===4
    step.textContent=count<4?'Ver firma de '+names[count].toLowerCase():'Recorrido completo'
    reset.hidden=count===0
    byId('result').hidden=count!==4
    status.textContent=count===4?'4 de 4 firmas verificadas en la ejecución local.':'Firmas mostradas: '+count+' de 4.'
  }
  byId('asset').textContent=r.nft
  byId('hash').textContent=r.metadataSha256
  step.addEventListener('click',()=>{if(count<4){count++;render();if(count===4)reset.focus()}})
  reset.addEventListener('click',()=>{count=0;render();step.focus()})
  render()
} catch {
  status.textContent='No se pudo comprobar el recibo. El recorrido queda deshabilitado.'
}
