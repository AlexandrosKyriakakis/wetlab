// Independent canvases, one authoritative navigation pose. No frames
// or media pass over the network. A BroadcastChannel carries the eye pose,
// frame time, per-object actions and operator input inside the launch group.
import * as T from 'three'
import {screenLink} from '../controller/peers.js'
import {gripPointer} from '../ui/grip-pointer.js'
import {pickAt} from '../navigation.js'
import {drawMarks} from '../ui/live-ruler.js'
import {hoverText} from '../ui/item-hit.js'
import {worktopRay} from '../ui/worktop.js'
import {centerHeight,deskLayout,project,coverage} from './projection.js'
import {sizes,displayRatio,steadyView} from './quality.js'
import {zoomAnchor} from './anchor.js'
import {panoramaSight} from '../ui/sight.js'
import {operatorDesk} from './desk.js'
import './review.css'
import {reviewCenter,validInfo} from './review.js'
import {reviewLeft} from './review-left.js'
import {referenceScreen} from './reference-screen.js'
import {settingsPanel} from './settings.js'
import {gridMode} from './grid.js'
import {headMotion} from './parallax.js'
import {displayLayout,screenIndex,leadScreen} from './row.js'
const path=new URLSearchParams(location.search)
const layout=displayLayout(path)
const {role,session,screens,screen}=layout||{}
const diagnostic=path.has('probe')
const isCenter=role==='center'
const validRole=id=>screens?!!screenIndex(id,screens):['center','left','right','below'].includes(id)
const key=screens?'moneta.row.v1':'moneta.fourPanels.v2'
const aspect=()=>Math.max(1,innerWidth)/Math.max(1,innerHeight)
const full=screens?{screens,aspect:aspect(),distance:550,resolution:'smooth'}:{...deskLayout,desk:false,resolution:'balanced'}
const nominal=p=>2*Math.atan2(centerHeight/2,p.distance)*180/Math.PI
const zoomFor=(params,fov)=>(centerHeight/2)/params.distance/Math.tan(fov*Math.PI/360)
const safeKeys=new Set(['y','o','w','s','a','d','l','u','j','q','backspace','delete','z','c','x','t','r','f','h','e','g','i','k','m','v','n','p','b','0','?','escape','shift','arrowleft','arrowright','arrowdown','arrowup',' '])
const commands=new Set(['depth','trace-depth','start','products','sound','demo','again','pause','follow','explain','hide','experiments','report','glossary','log','archive','help','density','investigate','live','admin','close','chat','plan','home','catalog','sources','water','optics','tour-0','toggleBelow','calibrate','visit-stop','visit-halt','visit-walk','visit-auto','visit-open','readtour','lens-archive'])
const permitted=(w,cmd)=>typeof cmd==='string' && (commands.has(cmd)||/^product-[a-z0-9]{1,28}$|^tour-[0-8]$|^visit-answer-[0-8]-[01]$|^step-[0-5]$|^rate-(0\.25|0\.5|1|2|4|8)$|^decision-M-\d{4,12}$/.test(cmd)||(cmd.startsWith('look-')||cmd.startsWith('walk-'))&&w.exhibits.has(cmd.slice(5)))
function clamp(params){
  const out={...full}
  for(const [name,min,max] of [['distance',300,1200],['fold',0,80],['rightFold',0,80],['gap',0,60],['drop',0,350],['tilt',0,80],['shift',-250,250],['rise',-150,150],['advance',-100,250]]){
    if(Number.isFinite(params?.[name]))out[name]=Math.max(min,Math.min(max,params[name]))
  }
  if(sizes.includes(params?.resolution))out.resolution=params.resolution
  if(screens){
    const peerAspect=params?.aspect
    out.aspect=!isCenter&&Number.isFinite(peerAspect)&&peerAspect>0?peerAspect:aspect()
    return out
  }
  out.desk=params?.desk===true
  out.linked=params?.linked!==false
  if(out.linked)out.rightFold=out.fold
  return out
}
function getSettings(){
  try{return diagnostic?{...full}:clamp(JSON.parse(localStorage.getItem(key)))}catch{return {...full}}
}
export function panorama(w,canvas,ui,redraw,initial){
  if(!layout)return
  if(screens)document.title='Screen '+screen+' of '+screens+(isCenter?' · Controls':'')+' · Moneta'
  const channel=new BroadcastChannel('Moneta.views.v1.'+session)
  const post=data=>channel.postMessage({...data,from:role})
  let config=getSettings(),nav,sim=initial,count=0,seq=0,lastAction=0
  let eye=w.camera.clone(),attached=false,ready=false,latest=null,job=null,selected='',product='',overlay,settings
  let lastTime=0,lastDesk=0,deskVersion='',epoch='',frameDirty=true,deskBeat=-Infinity
  const controller=screenLink({role,epoch:()=>epoch,post,w,diagnostic,validRole})
  let lastId='',lastFrame=0,framerate=0,perfWindow=[],lastRender=0,offset=0
  let fullDetail=true
  const atRest=steadyView()
  let rendered=[0,0],previousScale
  // Auto keeps the backing store. Switching its dimensions stalls some
  // browsers for several frames. Draw into a smaller lower-left viewport
  // while moving and let the display compositor scale just the 3D canvas.
  function scale(p,force=false){
    const backing=displayRatio(p.resolution,role,innerWidth,true)
    const active=displayRatio(p.resolution,role,innerWidth,fullDetail)
    const key=[backing,active,innerWidth,innerHeight].join('/')
    if(!force&&previousScale===key)return
    w.setPanoRatio(backing)
    const width=Math.min(canvas.width,Math.round(active*innerWidth))
    const height=Math.min(canvas.height,Math.round(active*innerHeight))
    w.renderer.setViewport(0,0,width/backing,height/backing)
    canvas.style.transformOrigin='0 100%'
    canvas.style.transform=active===backing?'':`scale(${canvas.width/width},${canvas.height/height})`
    rendered=[width,height]
    previousScale=key
  }
  let head,lean={x:0,y:0,z:0}
  const instance=crypto.randomUUID()
  let review,remotePanel
  const sendReview=(op,address)=>{
    if(!review)return
    post({kind:'inspection',epoch,serial:review.serial,op,address})
  }
  function showBelow(){
    if(role!=='below')return
    const on=config.desk||!!review
    if(on&&!overlay){
      overlay=operatorDesk({command,close:toggleBelow,sight,world:w,sendReview})
      deskVersion=''
      lastDesk=0
      if(config.desk)post({kind:'deskBeat',on:!document.hidden})
    }
    if(!on&&overlay){overlay.destroy();overlay=null}
  }
  const peers=new Map(),reports=new Map(),held=new Set(),actions=[]
  // A peer can send hello while the GPU is still compiling its first frame.
  // Allow five visible animation ticks after mounting the requested view.
  const prepared=new Set()
  let warmFrames=0,previousWarm=0,announced=false,opening=''
  function resetWarm(){
    warmFrames=previousWarm=0
    if(announced&&attached)post({kind:'displayReady',epoch,opening,prepared:false})
    announced=false
  }
  function notePrepared(d){
    if(d.epoch!==epoch||d.opening!==opening)return
    if(d.prepared)prepared.add(d.from)
    else prepared.delete(d.from)
  }
  if(isCenter){
    document.documentElement.classList.add('panoramic')
    w.inputCamera=eye
    w.zoomAnchor=(from,to,pointer)=>{
      if(!pointer||!Number.isFinite(pointer.x)||!Number.isFinite(pointer.y))return
      const {x,y,role:side,distance}=pointer
      if(!validRole(side)||Math.abs(x)>1.01||Math.abs(y)>1.01)return
      const hit=Number.isFinite(distance)&&distance>.002?distance:Infinity
      const shift=zoomAnchor({role:side,params:config,before:zoomFor(config,from),after:zoomFor(config,to),
        x,y,pitch:eye.rotation.x,roll:eye.rotation.z,eye:lean,distance:hit})
      // An exact rotation near the poles can turn the view upside down.
      const turn=Math.hypot(shift.yaw,shift.pitch)
      if(!Number.isFinite(turn))return
      const weight=Math.min(1,(shift.exact ? .59 : .22)/Math.max(turn,1e-8))
      return {yaw:shift.yaw*weight,pitch:shift.pitch*weight}
    }
    w.eyeFov=nominal(config)
    eye.fov=w.eyeFov
    eye.updateProjectionMatrix()
    epoch=instance
  }
  const sight=panoramaSight(w,channel,role,side=>validRole(side)?project(eye.clone(),side,config,zoomFor(config,eye.fov),lean):undefined)
  if(isCenter)w.sight=sight
  const clock=()=>Math.round(performance.now())
  // Each window has its own navigation start and display refresh phase.
  const instant=()=>performance.timeOrigin+performance.now()
  let painted=0
  const connected=()=>[role,...Array.from(peers).filter(([,at])=>clock()-at<4500).map(([id])=>id)]
  const grid=gridMode({role,get:()=>config,change:p=>settingsChanged(p),
    done:open=>{grid.update(false);redraw(.6);if(open)settings?.open()},
    remote:cmd=>post({kind:'gridInput',cmd})})
  function settingsChanged(p,save=true){
    const params=clamp(p)
    scale(params)
    if(isCenter){
      if(head?.active&&['distance','shift','rise','drop','advance','tilt'].some(k=>params[k]!==config[k]))head.stop()
      if(params.distance!==config.distance){
        w.eyeFov=nominal(params)
        eye.fov=w.eyeFov
        eye.updateProjectionMatrix()
      }
      if(save&&!diagnostic){try{localStorage.setItem(key,JSON.stringify(params))}catch{}}
    }
    config=params
    showBelow()
    frameDirty=true
    redraw(1.5)
  }
  function toggleBelow(){
    if(screens||w.sphere?.active)return
    if(!isCenter)return command('toggleBelow')
    settingsChanged({...config,desk:!config.desk})
    settings?.update()
  }
  function calibrate(){
    if(w.sphere?.active)return
    if(!isCenter)return command('calibrate')
    if(grid.active)return grid.action('settings')
    ui.cancelQuestion?.()
    settings?.open()
    redraw(.7)
  }
  function command(cmd){
    if(!permitted(w,cmd))return
    if(!isCenter)return post({kind:'control',cmd})
    if(cmd==='toggleBelow')return toggleBelow()
    if(cmd==='calibrate')return calibrate()
    if(ui.blocked()||grid.active)return
    ui.remote(cmd)
    redraw(.7)
  }
  function stats(){
    return {role,session,screen,screens,ready,fullDetail,rendered,samples:w.fine?.samples||0,links:connected(),opening,prepared:[...prepared],frames:count,sequence:seq,renderedSequence:painted,action:lastAction,
      fps:clock()-lastRender>600?0:Math.round(framerate*10)/10,buffer:[canvas.width,canvas.height],
      config,coverage:coverage(config,zoomFor(config,eye.fov)),
      projected:w.camera.projectionMatrix.elements.slice(),
      eye:[...eye.position.toArray(),...eye.quaternion.toArray()],heading:w.camera.quaternion.toArray(),
      sim:{step:sim.step,mode:sim.mode,id:sim.id,elapsed:sim.elapsed},
      pane:!!overlay,blocked:isCenter?!!ui.blocked?.():!!latest?.blocked,grid:grid.active,hidden:document.hidden,active:document.hasFocus()}
  }
  function tracking(){
    const t=clock()
    if(lastRender&&t-lastRender>190){perfWindow=[];framerate=0}
    lastRender=t
    painted=seq
    perfWindow.push(t)
    while(perfWindow.length>2 && t-perfWindow[0]>1000)perfWindow.shift()
    if(perfWindow.length>=5&&t-perfWindow[0]>70)framerate=(perfWindow.length-1)*1000/(t-perfWindow[0])
    count++
  }
  function slice(){
    w.camera.position.copy(eye.position)
    w.camera.quaternion.copy(eye.quaternion)
    project(w.camera,role,config,zoomFor(config,eye.fov),lean)
  }
  let touch
  function syncAction(item){
    if(item.n<=lastAction)return
    if(item.n!==lastAction+1){post({kind:'hello',lastAction});return}
    if(item.grip){
      w.grips.pose(item.grip,item.value)
      touch?.report({key:item.grip,value:item.value})
      lastAction=item.n
      dirty(280)
      return
    }
    const a=w.actions.get(item.id)?.[item.index]
    const group=w.exhibits.get(item.id)?.[item.item]||w.exhibits.get(item.id)?.[0]
    if(a){
      const label=a.fn(group)
      if(label)a.label=label
    }
    lastAction=item.n
    dirty(2300)
  }
  function hookActions(){
    // A long drag adds one absolute pose to the rejoin history, even
    // when it traverses hundreds of independent live previews.
    w.grips.notify=result=>{
      if(result.final){
        const entry={grip:result.key,value:result.value,n:++lastAction}
        actions.push(entry)
        post({kind:'action',entry,epoch})
      }else post({kind:'gripPose',result,epoch,after:lastAction})
      redraw(.15)
    }
    for(const [id,list] of w.actions)list.forEach((action,index)=>{
      const run=action.fn
      action.fn=group=>{
        const result=run(group)
        const entry={id,index,n:++lastAction,item:w.exhibits.get(id)?.indexOf(group)??-1}
        actions.push(entry)
        post({kind:'action',entry,epoch})
        return result
      }
    })
  }
  function sendFrame(s,settled){
    sim=s
    frameDirty=false
    const state=ui.state()
    const lesson=ui.lessonState?.(config.desk===true&&clock()-deskBeat<4100)
    selected=state.selected
    job=state.job
    const key=[job.id,job.status,job.events?.length,s.step,s.speed].join('.')
    const include=key!==lastId
    lastId=key
    const reading=w.reading?.state,visit=w.visit?.state
    const next=visit?'visit':reading?.medicine?'study':''
    if(next!==opening){opening=next;prepared.clear()}
    post({kind:'frame',epoch,opening,tx:instant(),seq:++seq,s,settled,hints:ui.hints(),measuring:ui.measuring(),fullDetail,lean,selected,product:state.product,config,lesson,action:lastAction,eye:[...eye.position.toArray(),...eye.quaternion.toArray(),eye.fov],opacity:canvas.style.opacity,
      ...(include?{job}:{}),reading,visit,review:w.reviews?.info(),sphere:w.sphere?.state,hand:w.handPose,worktop:w.worktops?.data,arranging:!!ui.table?.active,grid:grid.active,steering:nav.look.steering,walking:nav.onFoot,blocked:ui.blocked()||w.plan||grid.active})
    ready=true
  }
  function masterMessage(d){
    if(d.kind==='visitNotebook'&&d.from==='below'&&d.epoch===epoch){w.visit?.notebookMessage(d);return}
    if(d.kind==='reading'&&d.epoch===epoch){w.reading?.command(d.value,d.nonce);return}
    if(d.kind==='inspection'){w.reviews?.accept(d,epoch);return}
    if(d.from==='below'&&d.kind==='deskBeat'){deskBeat=d.on?clock():-Infinity;return}
    if(d.kind==='displayReady'){notePrepared(d);return}
    if(d.kind==='hello'){
      prepared.delete(d.from)
      lastId=''
      w.grips.release(d.from)
      post({kind:'history',to:d.from,epoch,actions:actions.slice(Math.max(0,d.lastAction||0)),preview:w.grips.preview})
      redraw(.6)
    }
    if(d.kind==='gripInput'){
      if(d.phase==='end'||d.phase==='cancel'||!(ui.blocked()||w.plan||grid.active||nav.onFoot||ui.measuring()))
        w.grips.accept(d.from,d.key,d.phase,d.value,eye.position)
      else w.grips.release(d.from)
      return
    }
    if(d.kind==='topInput'&&ui.table?.active){ui.table.gesture(d.op,d.value,d.from,d.adjust);return}
    if(d.kind==='handInput'&&ui.inHand?.active){ui.inHand.gesture(d.op,d.a,d.b,d.adjust);return}
    if(d.kind==='sphereInput')w.sphere?.remote(d.action,d.a,d.b)
    if(d.kind==='control')command(d.cmd)
    if(d.kind==='load'){
      reports.set(d.from,{buffer:d.buffer,fps:d.fps})
      notePrepared(d)
    }
    if(grid.active){
      if(d.kind==='gridInput')grid.action(d.cmd)
      if(d.kind==='key'&&!d.down)nav.keys.delete(d.key)
      return
    }
    if(ui.blocked()||w.plan){
      if(d.kind==='key'&&d.key==='escape'&&d.down){
        const dialogs=[...document.querySelectorAll('dialog[open]')]
        const dialog=dialogs.findLast(d=>d.matches(':focus-within'))||dialogs.at(-1)
        if(dialog){
          if(dialog.requestClose)dialog.requestClose()
          else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close()
        }else document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
      }
      if(d.kind==='key'&&d.key==='m'&&d.down&&w.plan)nav.toggleMap(false)
      if(d.kind==='key'&&!d.down)nav.keys.delete(d.key)
      return
    }
    if(d.kind==='halt'){nav.stopWalk();return}
    if(d.kind==='steer')nav.look.steer(d.x,d.y)
    if(d.kind==='look')nav.remoteLook(d.dx,d.dy)
    if(d.kind==='zoom')nav.remoteZoom(d.delta,{role:d.from,x:d.x,y:d.y,distance:d.distance})
    if(d.kind==='key'&&safeKeys.has(d.key)){
      document.body.dispatchEvent(new KeyboardEvent(d.down?'keydown':'keyup',{key:d.key,bubbles:true,cancelable:true}))
    }
    if(d.kind==='pick'){
      if(nav.stopWalk())return
      const obj=w.exhibits.get(d.id)?.[d.item]
      if(obj)ui.pick({id:d.id,group:obj,action:d.action,worktop:d.worktop,part:d.part,hit:{point:new T.Vector3().fromArray(d.point)}})
    }
  }
  function dirty(ms){offset=Math.max(offset,clock()+ms);frameDirty=true}
  function peerMessage(d){
    if(d.from!=='center')return
    if(d.epoch&&epoch&&epoch!==d.epoch){location.reload();return}
    if(d.epoch)epoch=d.epoch
    if(d.kind==='visitNotebook'&&role==='below'){w.visit?.notebookMessage(d);return}
    if(d.kind==='history'&&d.to===role){
      for(const item of d.actions)syncAction(item)
      if(d.preview)w.grips.pose(d.preview.key,d.preview.value)
    }
    if(d.kind==='gripPose'&&d.after===lastAction){
      w.grips.pose(d.result.key,d.result.value)
      touch?.report(d.result)
      dirty(180)
    }
    if(d.kind==='action')syncAction(d.entry)
    if(d.kind!=='frame'||d.seq<=seq)return
    if(d.opening!==opening){resetWarm();opening=d.opening}
    latest=d
    if(waiting)waiting.hidden=true
    seq=d.seq
    if(d.action>lastAction)post({kind:'hello',lastAction})
    if(d.job)job=d.job
    fullDetail=d.fullDetail!==false
    if(Object.keys(config).some(k=>config[k]!==d.config[k]))settingsChanged(d.config,false)
    w.visit?.receive(d.visit)
    w.reading?.receive(d.reading)
    const nextReview=validInfo(w,d.review)?d.review:null
    if(nextReview?.serial!==review?.serial){
      review=nextReview
      if(role==='below'){
        if(review)overlay?.cancelQuestion()
        showBelow()
      }
      if(!review)remotePanel?.show(null)
      dirty(400)
    }else review=nextReview
    if(overlay&&(d.grid||d.sphere))overlay.cancelQuestion()
    if(d.grid||grid.active)grid.update(d.grid===true)
    w.handPose=d.hand
    w.worktops?.receive(d.epoch,d.worktop)
    w.sphere?.receive(d.sphere)
    eye.position.fromArray(d.eye)
    eye.quaternion.fromArray(d.eye,3)
    eye.fov=d.eye[7]
    lean=d.lean&&[d.lean.x,d.lean.y,d.lean.z].every(Number.isFinite)?d.lean:{x:0,y:0,z:0}
    selected=d.selected
    product=d.product
    sim=d.s
    canvas.style.opacity=d.opacity
    ready=true
    frameDirty=true
    // Paint a timely pose on arrival. Waiting for the independent monitor
    // clock can merge two adjacent updates and leave a seam a frame behind.
    // Always retain the latest state. The animation tick covers backlog,
    // a final packet inside the 6 ms interval and settling at rest.
    const age=instant()-d.tx
    if((!document.hidden||diagnostic)&&d.action<=lastAction&&age>=-4&&age<34)peerDraw(clock())
  }
  let marker,hint,waiting
  const showHints=()=>latest?.hints&&!latest?.blocked&&!overlay&&!latest.walking&&!latest.grid
  function peerDraw(now){
    if(w.reading?.active&&!w.reading.walking&&!w.reading.surround)return
    if(!latest||(!frameDirty && !w.fine?.pending && now>=offset && now-lastTime<520))return
    if(overlay&&job&&!w.sphere?.active&&!w.visit?.active){
      const version=[job.id,sim.step,sim.status,sim.speed,selected,product,w.handPose?.code,latest.lesson?.index,latest.lesson?.auto,latest.lesson?.walking,latest.lesson?.center,review?.serial,review?.ref].join('.')
      if(version!==deskVersion||now-lastDesk>72){
        overlay.update({s:sim,job,selected,product,held:w.handPose?.name,lesson:latest.lesson,eye:latest.eye,review})
        lastDesk=now;deskVersion=version
      }
    }
    const dt=lastTime?Math.min(.10,(now-lastTime)/1000):.016
    if(dt<.006)return
    lastTime=now;frameDirty=false
    scale(config)
    slice()
    if(!overlay||now<offset||w.sphere?.active){
      w.render(dt,sim,latest.settled&&now>=offset)
      tracking()
    }else if(overlay){
      w.render(dt,sim,false,true)
    }
    if(review&&(role==='left'||role==='right')){
      remotePanel??=role==='left'?reviewLeft(w,sendReview,dirty):referenceScreen(w,sendReview)
      remotePanel.show(review)
    }
    if(!showHints()&&hint)hint.hidden=true
    drawMarks(marker,w.view,overlay||latest.blocked?null:latest.measuring)
  }
  function peerTick(){
    if(!document.hidden||diagnostic){
      peerDraw(clock())
      if(!announced&&ready&&latest&&epoch&&
          (opening!=='study'||role==='below'||w.reading?.medicineReady)){
        const t=clock()
        warmFrames=t-previousWarm<200?warmFrames+1:1
        previousWarm=t
        if(warmFrames>=5){
          announced=true
          post({kind:'displayReady',epoch,opening,prepared:true})
        }
      }
    }
    requestAnimationFrame(peerTick)
  }
  function attachPeers(){
    let drag,timer
    if(screens){
      waiting=document.createElement('div')
      waiting.id='panoWaiting'
      waiting.setAttribute('role','status')
      waiting.textContent='Screen '+screen+' of '+screens+' · Waiting for screen '+leadScreen(screens)+'. Keep the controls window visible in the same browser profile.'
      document.body.append(waiting)
    }
    const hud=document.querySelector('#hud')
    if(hud){
      hud.innerHTML='<svg id="rulerOverlay" width="100%" height="100%"></svg><div id="hover" hidden></div>'
      marker=hud.querySelector('#rulerOverlay')
      hint=hud.querySelector('#hover')
    }
    function cancelHint(){
      clearTimeout(timer)
      if(hint)hint.hidden=true
    }
    function hoverSoon(e){
      cancelHint()
      if(!hint||e.pointerType==='touch'||!showHints())return
      const {clientX:x,clientY:y}=e
      timer=setTimeout(()=>{
        if(!showHints()||drag)return
        const title=hoverText(w,pickAt(w,x,y,false))
        canvas.style.cursor=title?'pointer':'grab'
        if(!title)return
        hint.textContent=title
        hint.hidden=false
        hint.style.left=Math.max(12,Math.min(innerWidth-hint.offsetWidth-12,x+16))+'px'
        hint.style.top=Math.max(12,y-36)+'px'
      },88)
    }
    touch=gripPointer(w,canvas,(x,y)=>pickAt(w,x,y),
      ()=>!!latest&&!latest.blocked&&!latest.measuring&&!latest.walking&&!latest.hand&&!latest.arranging&&!overlay,
      (key,phase,value)=>{if(attached)post({kind:'gripInput',key,phase,value})})
    function release(){
      touch.end()
      cancelHint()
      for(const key of held)post({kind:'key',key,down:false})
      held.clear();drag=null
    }
    // An I or V pressed on a side screen belongs to the main companion.
    // The operator desk below has its own text field and voice control.
    // Keep gestures attached to their mode across an asynchronous focus
    // change. Never turn a delayed media shortcut into a new command.
    function forwardKey(e,stillHere,send){
      e.preventDefault()
      const handler=window.webkit?.messageHandlers?.monetaFocusCenter
      if(!handler||!['i','v','l'].includes(e.key.toLowerCase())){send();return}
      if(!e.isTrusted||!latest||!stillHere())return
      const start=latest.epoch
      Promise.resolve(handler.postMessage('focus')).then(ok=>{
        if(ok===true&&latest?.epoch===start&&stillHere())send()
      }).catch(()=>{})
    }
    function sendKey(e,down){
      if(down&&touch.key(e)){if(drag)drag.d=Infinity;e.preventDefault();return}
      if(!down&&held.delete(e.key.toLowerCase())){
        post({kind:'key',key:e.key.toLowerCase(),down:false})
        return
      }
      if(!down)return
      if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||e.defaultPrevented)return
      if(e.target?.matches?.('input,textarea,select,[contenteditable="true"]')||document.querySelector('dialog[open],#library'))return
      const k=e.key.toLowerCase()
      if(k===' '&&e.target?.closest?.('button'))return
      if(overlay&&(k==='v'||k==='i')&&!w.sphere?.active&&!grid.active){
        e.preventDefault()
        overlay.shortcut(k)
        return
      }
      if(latest?.arranging){
        if(['arrowleft','arrowup','arrowright','arrowdown','j','h','q','e','g','u','i','v','backspace','delete','escape','[',']','z','1','2','3','4','5','6','7'].includes(k))
          forwardKey(e,()=>latest?.arranging,()=>post({kind:'topInput',op:'key',value:k,adjust:e.shiftKey}))
        return
      }
      if(latest?.hand){
        const code=latest.hand.code
        if(['j','i','v','arrowleft','arrowright','arrowup','arrowdown','r','h','f','e','q','[',']','+','-','=','u','escape',' '].includes(k))
          forwardKey(e,()=>latest?.hand?.code===code,()=>post({kind:'handInput',op:'key',a:k,adjust:e.shiftKey}))
        return
      }
      if(!safeKeys.has(k))return
      if(window.webkit?.messageHandlers?.monetaFocusCenter&&['i','v','l'].includes(k)){
        forwardKey(e,()=>!latest?.blocked,()=>{
          post({kind:'key',key:k,down:true})
          post({kind:'key',key:k,down:false})
        })
        return
      }
      held.add(k)
      post({kind:'key',key:k,down})
      e.preventDefault()
    }
    addEventListener('keydown',e=>sendKey(e,true))
    addEventListener('keyup',e=>sendKey(e,false))
    addEventListener('blur',release)
    document.addEventListener('focusin',e=>{if(e.target.closest?.('input,textarea,select,dialog,#library,[contenteditable="true"]'))release()})
    canvas.addEventListener('pointerdown',e=>{
      cancelHint()
      if(e.button!==0)return
      if(latest?.arranging&&!overlay){
        canvas.setPointerCapture(e.pointerId)
        drag={top:true}
        post({kind:'topInput',op:'down',value:worktopRay(w.camera,e)})
        return
      }
      if(latest?.hand&&!overlay){
        canvas.setPointerCapture(e.pointerId)
        drag={x:e.clientX,y:e.clientY,hold:true}
        return
      }
      if(latest?.blocked)return
      if(latest?.walking){post({kind:'halt'});return}
      canvas.setPointerCapture(e.pointerId)
      drag={x:e.clientX,y:e.clientY,d:0}
      touch.start(e)
    })
    canvas.addEventListener('pointermove',e=>{
      if(!drag){
        hoverSoon(e)
        if(latest?.steering&&!latest.blocked&&!e.buttons){
          const x=role.startsWith('left')?-1:role.startsWith('right')?1:2*e.clientX/innerWidth-1
          const y=role==='below'?1:2*e.clientY/innerHeight-1
          post({kind:'steer',x,y})
        }
        return
      }
      if(drag.top){
        if(latest?.arranging)post({kind:'topInput',op:'move',value:worktopRay(w.camera,e)})
        return
      }
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(drag.hold){
        if(latest?.hand)post({kind:'handInput',op:'drag',a:dx/innerHeight,b:dy/innerHeight,adjust:e.shiftKey})
        drag.x=e.clientX
        drag.y=e.clientY
        return
      }
      if(touch.move(e)){drag.d=Infinity;return}
      drag.d+=Math.abs(dx)+Math.abs(dy)
      drag.x=e.clientX;drag.y=e.clientY
      if(drag.d>=4)post({kind:'look',dx,dy})
    })
    canvas.addEventListener('pointerup',e=>{
      if(drag?.top)post({kind:'topInput',op:'end'})
      if(touch.end(e)){drag=null;return}
      if(drag&&drag.d<5&&!latest?.blocked){
        const hit=pickAt(w,e.clientX,e.clientY)
        if(hit)post({kind:'pick',id:hit.id,item:w.exhibits.get(hit.id).indexOf(hit.group),action:hit.action,worktop:hit.worktop,part:hit.part,point:hit.hit.point.toArray()})
      }
      drag=null
    })
    canvas.addEventListener('lostpointercapture',()=>{if(touch.end())drag=null})
    canvas.addEventListener('pointercancel',()=>{touch.end();if(drag?.top)post({kind:'topInput',op:'end'});drag=null})
    canvas.addEventListener('pointerleave',()=>{cancelHint();if(latest?.steering)post({kind:'steer',x:0,y:0})})
    canvas.addEventListener('wheel',e=>{
      cancelHint()
      if(touch.active){e.preventDefault();return}
      if(latest?.hand&&!overlay){
        e.preventDefault()
        post({kind:'handInput',op:'wheel',a:e.deltaY})
        return
      }
      if(latest?.blocked)return
      e.preventDefault()
      const x=e.clientX/innerWidth*2-1,y=1-e.clientY/innerHeight*2
      const distance=lean.x||lean.y||lean.z?pickAt(w,e.clientX,e.clientY)?.hit.distance:undefined
      post({kind:'zoom',delta:e.deltaY,x,y,distance})
    },{passive:false})
    addEventListener('resize',()=>{w.resize();scale(config,true);dirty(400)})
    post({kind:'hello',lastAction})
    requestAnimationFrame(peerTick)
    if(diagnostic)setInterval(()=>{if(document.hidden)peerDraw(clock())},65)
  }
  function start(navigation){
    nav=navigation
    attached=true
    if(isCenter){
      w.reviews=reviewCenter(w,ui,redraw)
      hookActions()
      head=headMotion({redraw,nav,blocked:()=>ui.blocked()&&!ui.inHand?.active||w.plan||grid.active})
      settings=settingsPanel({config:()=>config,change:p=>settingsChanged(p),stats,peers:()=>reports,toggleBelow,resetZoom:nav.resetZoom,
        tracking:()=>head.active,previewLean:()=>{nav.keys.clear();nav.resetZoom();head.showPreview()},
        testGrid:()=>{nav.keys.clear();nav.resetZoom();grid.update(true);redraw(.5)}})
      window.addEventListener('keydown',e=>{
        if(e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.defaultPrevented||ui.blocked()||e.target?.matches?.('input,textarea,select,[contenteditable="true"]'))return
        if(e.key.toLowerCase()==='p'){calibrate();e.preventDefault()}
        if(!screens&&e.key.toLowerCase()==='b'){toggleBelow();e.preventDefault()}
        if(e.key==='0'){nav.resetZoom();e.preventDefault()}
      })
      addEventListener('resize',()=>{
        if(screens)config.aspect=aspect()
        scale(config,true)
      })
    }else attachPeers()
    settingsChanged(config,false)
    window.monetaPano={screens,stats,calibrate,toggleBelow,...(head?{motion:head.motion}:{}),canLean:()=>!!head&&!ui.blocked?.()&&!w.plan&&!grid.active}
    channel.onmessage=({data:d})=>{
      if(!attached||!d||d.from===role||!validRole(d.from))return
      if(d.kind==='padControls'||d.kind==='padReply'){controller?.message(d);return}
      peers.set(d.from,clock())
      if(isCenter)masterMessage(d)
      else peerMessage(d)
    }
    const deskBeatUpdate=()=>{if(role==='below'&&overlay&&config.desk&&attached)post({kind:'deskBeat',on:!document.hidden})}
    document.addEventListener('visibilitychange',()=>{
      if(!isCenter)resetWarm()
      deskBeatUpdate()
    })
    setInterval(()=>{
      deskBeatUpdate()
      const owner=w.grips.active?.owner
      if(isCenter&&owner&&owner!=='center'&&clock()-(peers.get(owner)??0)>4100)w.grips.release(owner)
      if(waiting&&clock()-(peers.get('center')??0)>4500)waiting.hidden=false
      if(!ready&&!isCenter)post({kind:'hello',lastAction})
      else {
        const {buffer,fps}=stats()
        post({kind:'load',buffer,fps,epoch,opening,prepared:announced&&!document.hidden})
      }
      settings?.update()
    },1050)
    addEventListener('pagehide',()=>{remotePanel?.destroy();touch?.end();if(overlay&&attached)post({kind:'deskBeat',on:false});attached=false;channel.close()},{once:true})
  }
  // Supplementary study overlays have left and right variants. Every
  // window still uses its own role and projection for the 3D world.
  const presentationRole=screens&&!isCenter?(role.startsWith('left')?'left':'right'):role
  return {isCenter,diagnostic,start,slice,controller,presentationRole,
    parallax(now,dt){
      const changed=head?.step(now,dt,config,zoomFor(config,eye.fov))
      if(changed)lean=head.position
      return changed
    },
    get projection(){return {role,config}},
    repaint(ms=380){if(!isCenter)dirty(ms)},
    notebook(data){
      if(isCenter&&!connected().includes('below'))return false
      if(!isCenter&&role!=='below')return false
      post({...data,kind:'visitNotebook',epoch})
      return true
    },
    tellReading(value,nonce){post({kind:'reading',value,nonce,epoch:latest?.epoch})},
    tellSphere(action,a,b){post({kind:'sphereInput',action,a,b})},
    updateScale(now,moving){
      const high=atRest(now,moving)||config.resolution!=='auto'||!!w.sphere?.active||w.plan||!!w.study
      if(high===fullDetail)return false
      fullDetail=high
      return true
    },
    get fullDetail(){return fullDetail},
    before(s,settled){
      scale(config);slice()
      // Held directions and auto-turn must be applied BEFORE snapshotting
      // the heading shared by all still-view cameras.
      if(w.sphere?.active)w.sphere.advance(performance.now())
      sendFrame(s,settled)
    },after:tracking,get sim(){return sim}}
}
