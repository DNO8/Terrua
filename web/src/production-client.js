const address = value => typeof value === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)
const signature = value => typeof value === 'string' && /^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(value)
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const stages = ['Vendimia', 'Fermentación', 'Crianza', 'Embotellado']
const explorer = id => 'https://explorer.solana.com/tx/' + id + '?cluster=devnet'

export function resolveProductionEndpoint({configured, origin, expectedHistory}) {
  if (configured !== '/api/production' || !address(expectedHistory)) return null
  try {
    const url = new URL(configured,origin)
    return url.protocol === 'https:' && url.origin === origin ? url.href : null
  } catch { return null }
}

export function parseDevnetState(state, expectedHistory) {
  const invalid = () => { throw new Error('BAD_STATE') }
  if (state?.network !== 'devnet' || state.serial !== '0401' || state.history !== expectedHistory || !address(state.history) ||
      !Number.isInteger(state.completed) || state.completed < 0 || state.completed > 4 ||
      (state.pendingStage !== null && (state.pendingStage !== state.completed + 1 || state.pendingStage > 4)) ||
      !Array.isArray(state.stages) || state.stages.length !== 4 || !Array.isArray(state.receipts)) invalid()
  if (state.completed === 4 && (!address(state.nft) || !hash(state.metadataSha256))) invalid()
  if (!state.stages.every((s,i)=> s?.stage === i+1 && s.name === stages[i] && address(s.signer) && hash(s.commitment) &&
      s.status === (i+1 <= state.completed ? 'finalized' : i+1 === state.pendingStage ? 'pending' : 'not_started'))) invalid()
  if (new Set(state.stages.map(s=>s.signer)).size !== 4) invalid()
  if (!state.receipts.every(r=>Number.isInteger(r.stage) && r.stage >= 1 && r.stage <= state.completed &&
      Number.isSafeInteger(r.slot) && r.slot > 0 && signature(r.signature) && r.explorer === explorer(r.signature))) invalid()
  if (new Set(state.receipts.map(r=>r.stage)).size !== state.receipts.length ||
      new Set(state.receipts.map(r=>r.signature)).size !== state.receipts.length) invalid()
  return state
}

export async function requestProduction({endpoint, expectedHistory, invite, stage, signal, request = fetch}) {
  if (!/^[a-f0-9]{64}$/.test(invite)) throw new Error('INVITE_REQUIRED')
  if (stage !== undefined && (!Number.isInteger(stage) || stage < 1 || stage > 4)) throw new Error('BAD_STAGE')
  const url = new URL(endpoint)
  if (url.protocol !== 'https:' || url.pathname !== '/api/production' || url.search || url.hash || url.username || url.password ||
      (typeof location !== 'undefined' && location.origin !== url.origin)) throw new Error('BAD_ENDPOINT')
  const headers = { Accept:'application/json', Authorization:'Bearer ' + invite }
  const options = { headers, method:stage === undefined?'GET':'POST', credentials:'same-origin', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer', signal }
  if (options.method === 'POST') {
    headers['Content-Type']='application/json'
    options.body=JSON.stringify({stage})
  }
  const response = await request(endpoint,options)
  if (response.status === 401 || response.status === 403) throw new Error('INVITE_REQUIRED')
  if (response.status === 409) throw new Error('STATE_CHANGED')
  if (response.status === 429) throw new Error('RATE_LIMIT')
  if (![200,202].includes(response.status) || !/^application\/json\b/i.test(response.headers.get('content-type')||'')) throw new Error('UNAVAILABLE')
  return parseDevnetState(await response.json(),expectedHistory)
}

export function mountProduction(root, {endpoint, expectedHistory, onStageChange=()=>{}}) {
  if (!endpoint || !root) return
  const form=root.querySelector('form'), input=form.querySelector('input'), open=form.querySelector('button')
  const status=root.querySelector('[role=status]'), details=root.querySelector('ol')
  const advance=root.querySelector('[data-advance]'), refresh=root.querySelector('[data-refresh]'), close=root.querySelector('[data-close]')
  let invite='', current=null, controller=null, busy=false, checkOnly=false
  function controls(){
    input.disabled=open.disabled=busy||Boolean(invite)
    refresh.hidden=!invite
    close.hidden=!invite
    advance.hidden=!invite||!current||current.pendingStage!==null||current.completed===4
    advance.disabled=busy||checkOnly
    refresh.disabled=busy
    if(!advance.hidden)advance.textContent=current.completed===3?'Registrar embotellado y acuñar NFT':'Firmar '+stages[current.completed].toLowerCase()
  }
  function render(state){
    current=state
    onStageChange(state.completed)
    const items=state.stages.map(stage=>{
      const item=document.createElement('li')
      const label={finalized:'finalizada',pending:'pendiente',not_started:'todavía no firmada'}
      item.textContent=stage.name+': '+label[stage.status]+'. '
      const signer=document.createElement('code')
      signer.textContent=stage.signer
      item.append(signer)
      const proof=state.receipts.find(r=>r.stage===stage.stage)
      if(proof){
        const link=document.createElement('a')
        link.href=explorer(proof.signature)
        link.target='_blank';link.rel='noopener noreferrer'
        link.textContent='Ver transacción de '+stage.name.toLowerCase()+' en Solana Explorer'
        item.append(' ',link)
      }
      return item
    })
    details.replaceChildren(...items)
    status.textContent=state.pendingStage!==null?'Hay una firma pendiente. Usa Comprobar estado; no vuelvas a firmar.'
      : state.completed===4?'Las cuatro etapas están finalizadas. Activo NFT: '+state.nft
      :'Etapas finalizadas en Devnet: '+state.completed+' de 4.'
  }
  function disconnect(){
    controller?.abort()
    controller=null
    invite=''
    input.value=''
    current=null
    onStageChange(0)
    details.replaceChildren()
    status.textContent='Sesión cerrada. El historial en Solana no cambia.'
    busy=false
    checkOnly=false
    controls()
  }
  async function check(stage){
    if(busy||!invite)return
    busy=true;controls()
    status.textContent=stage===undefined?'Comprobando el historial en Devnet…':'Enviando solo la etapa seleccionada…'
    const intent=new AbortController()
    controller=intent
    const timer=setTimeout(()=>intent.abort(),12000)
    try{
      const state=await requestProduction({endpoint,expectedHistory,invite,stage,signal:intent.signal})
      if(controller!==intent)return
      checkOnly=false
      render(state)
    }catch(error){
      if(controller!==intent)return
      const reason=error?.message
      if(reason==='INVITE_REQUIRED'){
        disconnect()
        status.textContent='Invitación inválida o vencida. Verifica el código e inténtalo de nuevo.'
        return
      }
      checkOnly = Boolean(checkOnly || stage!==undefined || reason==='STATE_CHANGED')
      status.textContent=reason==='RATE_LIMIT'?'Hay demasiadas solicitudes. Espera y vuelve a comprobar el estado.'
        : reason==='STATE_CHANGED'?'La etapa ya cambió o no puede iniciarse. Comprueba el estado antes de continuar.'
        : 'No se pudo confirmar el estado. Usa Comprobar estado antes de intentar otra firma.'
    }finally{
      clearTimeout(timer)
      if(controller===intent){controller=null;busy=false;controls()}
    }
  }
  form.addEventListener('submit',event=>{
    event.preventDefault()
    if(busy||invite)return
    const entered=input.value.trim()
    input.value=''
    if(!/^[a-f0-9]{64}$/.test(entered)){status.textContent='Ingresa el código privado de 64 caracteres.';return}
    invite=entered
    void check()
  })
  advance.addEventListener('click',()=>{
    if(!busy&&!checkOnly&&current?.pendingStage===null&&current.completed<4)void check(current.completed+1)
  })
  refresh.addEventListener('click',()=>{void check()})
  close.addEventListener('click',disconnect)
  addEventListener('pagehide',disconnect)
  root.hidden=false
  controls()
}