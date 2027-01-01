// Only an explicit native Watch command can grant a start. Browsing,
// stored preferences, peer frames and the URL alone never create a run.
import {guidedRequest} from './timeline.js'
import {completeVisitRequest} from '../visit/program.js'
const reading=/^R-\d{4,12}$/
const visit=/^V-\d{4,12}$/
const watches={
  study:{hash:'#oncology/medicine',id:reading,url:'/api/reviews/',data:guidedRequest,action:'Intro + trial',busy:j=>j?.status==='running'},
  visit:{hash:'#first-visit/full',id:visit,url:'/api/visits/',data:completeVisitRequest,action:'Begin with Iris',busy:j=>['presenting','waiting','reading'].includes(j?.status)}
}
export function watchBridge(role,win=window,kind='study'){
  if(!['center','single'].includes(role)||win.location.hash!==watches[kind].hash||new URLSearchParams(win.location.search).has('probe'))return
  const h=win.webkit?.messageHandlers?.monetaWatchStudy
  if(typeof h?.postMessage==='function')return msg=>h.postMessage(msg)
}
export async function attachWatch(grant,request,alive,kind='study'){
  const {id,url,data,busy}=watches[kind]
  const restore=id.test(grant)
  if(!restore&&grant!=='once')return
  const path=url+(restore?grant:'current')
  const previous=await request(path)
  if(!alive())return
  if(restore)return previous?.id===grant?previous:undefined
  if(busy(previous))return previous
  try{
    return await request('/evaluate',data)
  }catch(error){
    // The POST may already have been accepted. Reconcile once, read-only.
    if(!alive())return
    const found=await request(path)
    if(busy(found)&&found.id!==previous?.id)return found
    throw error
  }
}
// Two elapsed clocks can be zero during the introduction.
export function staleReview(current,next){
  if(!current?.id||current.id!==next?.id)return false
  if(current.status!=='running'&&next.status==='running')return true
  if(next.elapsed!==current.elapsed)return next.elapsed<current.elapsed
  if(current.intro?.status==='completed'&&next.intro?.status==='playing')return true
  if((next.intro?.elapsed??0)<(current.intro?.elapsed??0))return true
  return (next.events?.length??0)<(current.events?.length??0)
}
function timeout(promise,ms,result){
  let timer
  const guard=new Promise(resolve=>{timer=setTimeout(()=>resolve(result),ms)})
  return Promise.race([promise,guard]).finally(()=>clearTimeout(timer))
}
function readyAudio(ctx){
  if(!ctx||ctx.state==='running')return Promise.resolve(ctx?.state==='running')
  return new Promise(resolve=>{
    const check=()=>{if(ctx.state==='running'||ctx.state==='closed')end()}
    function end(){
      clearTimeout(timer)
      ctx.removeEventListener?.('statechange',check)
      resolve(ctx.state==='running')
    }
    const timer=setTimeout(end,1380)
    ctx.addEventListener?.('statechange',check)
    check()
  })
}
export function watchStudy({role,ready,active,request,speech,adopt,notice,kind='study',bridge=watchBridge(role,window,kind)}){
  if(!bridge)return
  const {hash,id,action}=watches[kind],study=kind==='study'
  const manual='Choose '+action+' when you are ready.'
  let canceled=false,submitted=false,consumed=false,wake,closing
  const deadline=performance.now()+30000
  const act=async msg=>bridge(msg)
  const stillHere=()=>!canceled&&active()&&location.hash===hash
  const visible=()=>stillHere()&&!document.hidden
  const available=()=>visible()&&performance.now()<deadline
  function peers(){
    if(role==='single')return true
    const state=window.monetaPano?.stats()
    return state?.opening===kind&&['left','right','below'].every(id=>state?.links?.includes(id)&&state.prepared?.includes(id))
  }
  let firstPaint=0,paintAt=0,paintCount=0,settling=false
  function settle(){
    settling=false
    if(!available()||firstPaint){paintCount=0;return}
    const t=performance.now()
    paintCount=t-paintAt<200?paintCount+1:1
    paintAt=t
    if(paintCount>=5)firstPaint=t
    else{settling=true;requestAnimationFrame(settle)}
  }
  const viewerReady=()=>!!firstPaint&&available()&&ready()&&peers()
  const wait=()=>new Promise(resolve=>{
    const id=setTimeout(resolve,120)
    wake=()=>{clearTimeout(id);resolve()}
  })
  function resetPaint(){firstPaint=paintAt=paintCount=0}
  document.addEventListener('visibilitychange',resetPaint)
  async function waitForViewer(){
    while(stillHere()&&performance.now()<deadline){
      if(!firstPaint&&available()&&!settling){settling=true;requestAnimationFrame(settle)}
      if(viewerReady())return true
      await wait()
    }
    return false
  }
  async function gatedRequest(path,data){
    // The current-record lookup can overlap a peer reload.
    if(data&&!await waitForViewer())return
    return request(path,data)
  }
  function unregister(){
    document.removeEventListener('visibilitychange',resetPaint)
    for(const type of ['pointerdown','keydown','wheel','moneta-pad-action'])document.removeEventListener(type,cancel,true)
  }
  function cancel(){
    if(canceled)return closing
    canceled=true
    unregister()
    wake?.()
    return closing=timeout(act('cancel').catch(()=>{}),450)
  }
  for(const type of ['pointerdown','keydown','wheel','moneta-pad-action'])document.addEventListener(type,cancel,{capture:true,passive:true})
  async function begin(){
    try{
      while(await waitForViewer()){
        const grant=await timeout(act('ready'),2400,null)
        if(grant==='wait'){await wait();continue}
        if(grant==='closed'||!stillHere())return
        // Keep the single grant while displays settle. Never request a second grant.
        if(!(grant==='once'||id.test(grant))||!await waitForViewer())break
        let audio
        try{audio=speech.prepare()}catch{}
        const sound=await readyAudio(audio)
        if(!await waitForViewer())break
        submitted=true
        const next=await timeout(attachWatch(grant,gatedRequest,available,kind),8000,null)
        // A request initiated before the readiness cutoff gets its own response budget.
        if(!visible()||!next||!id.test(next.id))break
        if(study&&!next.intro){
          notice('Another reading is running. Press Escape to see it.')
          return
        }
        if(next.status==='interrupted'){
          notice('This session was interrupted. Its filed work is still available.')
          return
        }
        const ack=await timeout(act('joined:'+next.id).catch(()=>{}),900)
        if(ack!=='joined'||!visible())break
        // An existing visit can outlive its original windows. The native
        // preference is scoped to this joined visit and cannot start one.
        const resume=!study&&grant===next.id&&watches.visit.busy(next)
        const muted=resume&&(await timeout(act('narration').catch(()=>{}),450))!=='on'
        if(!visible())break
        unregister()
        adopt(next,!!sound&&!muted)
        consumed=true
        return
      }
      if(stillHere())notice(submitted?'Check the latest record before trying again.':manual)
    }catch{
      if(stillHere())notice(submitted?'Unable to confirm the start. Check the latest record for its ID.':manual)
    }finally{
      if(!consumed)cancel()
    }
  }
  function narration(on){
    if(!study&&consumed&&!canceled)act(on?'narration:on':'narration:off').catch(()=>{})
  }
  return {cancel,narration,finished:begin()}
}
