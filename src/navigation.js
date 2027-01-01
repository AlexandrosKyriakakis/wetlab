import * as T from 'three'
import {cameraSettings,saveCamera} from './comfort.js'
import {stroll} from './stroll.js'
import {mouseLook} from './look.js'
import {exhibitDirection} from './ui/sight.js'
import {gripPointer} from './ui/grip-pointer.js'
import {partAt} from './ui/item-hit.js'
import {stations} from './world.js'
const V=(...a)=>new T.Vector3(...a)
const clamp=T.MathUtils.clamp
import {bounds,fixed,crawlFootprints,underWorktop,radius} from './floor.js'
export function pickAt(w,x,y,room=true){
    const ray=new T.Raycaster()
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},w.view)
    const hits=ray.intersectObjects(w.scene.children,true)
    for(const hit of hits){
      let obj=hit.object,action,id,group,worktop,hidden=false
      if(obj.userData.shadowCard || obj.material?.visible===false)continue
      while(obj){
        if(!obj.visible){hidden=true;break}
        if(obj.userData.onWorktop)worktop=obj.userData.onWorktop
        if(action===undefined)action=obj.userData.actionIndex
        if(!id&&obj.userData.exhibitId){id=obj.userData.exhibitId;group=obj}
        obj=obj.parent
      }
      if(hidden || !id) continue
      const gripHit=id==='room'&&w.grips&&!w.grips.at(hit)?w.grips.railHit(ray,w.view,x,y,innerWidth,innerHeight,hit.distance):null
      if(!room&&id==='room'&&!gripHit&&!w.grips?.at(hit))return null
      // The pen and clipboard belong to the desk mesh. A placed pen
      // must never toggle the detached desktop monitor.
      if(worktop&&(id==='desk'||id==='rack'))action=undefined
      return {id,group,action,worktop,hit,gripHit,part:partAt(hit.object,id)}
    }
    return null
  }

export function navigation(w,canvas,ui){
  const c=w.inputCamera||w.camera
  c.rotation.order='YXZ'
  const keys=new Set()
  let visitor=cameraSettings()
  const standing=()=>visitor.eye/100
  const low=()=>height===.44||height===1.06
  let dragging=null,motion=null,height=standing(),following='',offset=0,targetOffset=0,hover=null,dirty=0
  let stick=[0,0],active=false,home=true
  let padX=0,padY=0,padFast=false,impact=false
  function controller(x=0,y=0,fast=false){
    if(x||y)unhook()
    padX=x;padY=y;padFast=fast
  }
  let journey=null,trackedFilter=false,closeUp=false
  function stopWalk(reason='cancel'){
    if(!journey)return false
    const {id,done}=journey
    journey=null
    dirty=1
    if(reason==='arrived'){following=id;active=false}
    else{following='';active=true}
    done(reason)
    return true
  }
  function go(id,show,done){
    stopWalk()
    if(!Object.hasOwn(stations,id)||w.plan)return 'missing'
    if(low()&&underWorktop(c.position.x,c.position.z))return 'low'
    const retreat=!!w.inputCamera&&home&&!motion&&id==='room'
    const track=stroll(w,c,stations[id],visitor,retreat)
    if(!track)return 'blocked'
    look.stop()
    reset()
    hover=null
    height=standing()
    home=active=trackedFilter=closeUp=false
    motion=null
    following=''
    journey={id,show,done,track}
    show(track)
    ui.changed?.()
    dirty=1
    return ''
  }
  const rest=()=>w.inputCamera?[[1.081,standing(),.997],[-.079,1.17,-.953],w.eyeFov]:innerWidth/innerHeight<.95?[[.361,standing()+.03,2.227],[.041,1.15,-.513],66]:[[1.081,standing(),.997],[-.079,1.17,-.953],57]
  function pose([pos,look,fov],smooth=true,id=''){
    stopWalk()
    closeUp=false
    trackedFilter=id==='filter'
    const p=V(...pos),g=V(...look)
    const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(p,g,V(0,1,0)))
    const endFov=innerWidth<700&&id?Math.min(fov*1.35,85):fov
    const reset=w.plan
    w.plan=false
    if(!smooth||matchMedia('(prefers-reduced-motion: reduce)').matches||reset){
      c.position.copy(p);c.quaternion.copy(q);c.fov=endFov;c.updateProjectionMatrix();motion=null
    }else{
      // In a surround view a short jump can still turn half a circle.
      const distance=p.distanceTo(c.position)
      const dim=w.inputCamera ? distance>2||c.quaternion.angleTo(q)>Math.PI/4 : distance>2.25
      motion={from:c.position.clone(),to:p,first:c.quaternion.clone(),q,f:c.fov,fov:endFov,t:0,dim}
    }
    following=id
    active=false
    keys.clear()
    height=standing()
    dirty=1
    ui.changed?.()
  }
  function toggleMap(value=!w.plan){
    stopWalk()
    w.plan=value
    keys.clear()
    motion=null
    ui.changed?.()
    dirty=1
  }
  function unhook(){
    if(w.plan)return
    stopWalk()
    if(following||home||!active){
      // Keep inspection height on a turn. Movement and posture keys release it.
      if(w.inputCamera&&following)closeUp=true
      home=false;following='';active=true;motion=null
      ui.release?.()
    }
    dirty=1
  }
  function walk(x,z,yaw=0,elevation=0,eyeLevel=standing()){
    stopWalk()
    w.plan=false
    following='';motion=null;home=false
    closeUp=false
    height=eyeLevel;active=true
    c.position.set(x,height,z)
    c.rotation.set(elevation,yaw,0,'YXZ')
    c.fov=w.eyeFov||60;c.updateProjectionMatrix()
    ui.changed?.()
    dirty=1
  }
  function focus(id,instant=false){
    if(!Object.hasOwn(stations,id))return
    home=false
    let dest=stations[id]
    if(id==='carousel'&&innerWidth<760&&innerHeight>=520)dest=[dest[0],[-2.40,1.061,1.88],innerWidth<700?44:59.4]
    // On portrait tablets, preserve the square view's horizontal framing beside the toolbar.
    if(id==='carousel'&&innerWidth>=760&&innerWidth<innerHeight)
      dest=[dest[0],dest[1],Math.min(59.4,360/Math.PI*Math.atan(Math.tan(dest[2]*Math.PI/360)*innerHeight/innerWidth))]
    if(id==='filter'){
      const v=w.exhibits.get('filter')[0].position
      dest=[[v.x+.24,v.y+.176,v.z+.33],[v.x,v.y+.046,v.z],24]
    }
    pose(dest,!instant,id)
  }
  const pick=(x,y,room=true)=>pickAt(w,x,y,room)
  const touch=gripPointer(w,canvas,pick,
    ()=>!w.plan&&!motion&&!journey&&!ui.blocked?.()&&!ui.measuring?.()&&!look.active,
    (key,phase,value)=>{
      const result=w.grips.accept('center',key,phase,value,c.position)
      touch.report(result)
      dirty=1
    })
  function downKey(e){
    if(touch.key(e)){if(dragging)dragging.d=Infinity;e.preventDefault();return}
    if(e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||ui.blocked?.())return
    if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return
    const k=e.key.toLowerCase()
    if(k===' ' && e.target.tagName==='BUTTON')return
    if(k==='escape'){
      if(stopWalk()){e.preventDefault();return}
      if(ui.escape?.())return
      if(w.plan)toggleMap(false)
      return
    }
    if(!e.repeat&&ui.hotkey?.(k)){e.preventDefault();return}
    if(w.plan)return
    if(['w','a','s','d','arrowleft','arrowup','arrowright','arrowdown','shift'].includes(k)){
      e.preventDefault();keys.add(k)
      if(k!=='shift')unhook()
    }
    if(e.repeat)return
    if(k==='c'||k==='x')level(k)
    if(k==='e'){
      stopWalk()
      const item=pick(innerWidth/2,innerHeight/2)
      if(item)ui.pick(item)
    }
  }
  function level(k){
    unhook()
    if(height===.44&&underWorktop(c.position.x,c.position.z)){
      const message='Worktop overhead. Move into the aisle to stand.'
      if(look.active)look.notice(message)
      else ui.notice?.(message)
      return false
    }
    closeUp=false
    const to=k==='c'?1.06:.44
    height=height===to?standing():to
    ui.changed?.()
  }
  function adjust(values){
    const was=standing()
    visitor=saveCamera(values)
    if(standing()!==was){
      if(home&& !w.plan)pose(rest(),false)
      else if(!low()&&!w.plan&&!following){
        closeUp=false;height=standing();active=true
        ui.changed?.()
      }
    }
    dirty=1
    return visitor
  }
  function move(dt){
    if(w.plan)return
    const floor=height===.44&&c.position.y<.56?crawlFootprints:fixed
    const positions=[...floor,...w.obstacles]
    for(const dynamic of w.dynamic)positions.push(...dynamic())
    const has=(k)=>keys.has(k)?1:0
    const side=has('d')-has('a')+stick[0]+padX,forward=has('w')-has('s')-stick[1]-padY
    const len=Math.max(1,Math.hypot(side,forward))
    const speed=visitor.walk/155*(height===.44?.6:height===1.06?1:(keys.has('shift')||padFast)?2.54:1.55)
    c.rotation.y+=(has('arrowleft')-has('arrowright'))*1.58*dt
    c.rotation.x=clamp(c.rotation.x+(has('arrowup')-has('arrowdown'))*1.23*dt,-1.53,1.53)
    if(!side&&!forward)return
    const angle=c.rotation.y
    const vx=(side*Math.cos(angle)-forward*Math.sin(angle))*speed/len
    const vz=(-side*Math.sin(angle)-forward*Math.cos(angle))*speed/len
    const r=radius
    const p=c.position
    function step(axis,d){
      const other=axis==='x'?'z':'x'
      const [a,b]=axis==='x'?[0,1]:[1,0]
      let next=p[axis]+d
      for(const rect of positions){
        const lo=rect[a]-r,hi=rect[a+2]+r
        if(p[other]<=rect[b]-r || p[other]>=rect[b+2]+r)continue
        if(next>lo && next<hi) {
          if(p[axis]<=lo+.00001)next=lo
          else if(p[axis]>=hi-.00001)next=hi
          else next=Math.abs(p[axis]-lo)<Math.abs(hi-p[axis])?lo:hi
        }
      }
      const accepted=clamp(next,bounds[a]+r,bounds[a+2]-r)
      // A real loss of travel into a solid object, not a proximity test.
      // Gliding almost parallel to an edge should feel smooth.
      if((padX||padY)&&Math.abs(accepted-p[axis]-d)>Math.max(.00001,speed*dt*.18))impact=true
      p[axis]=accepted
    }
    step('x',vx*dt);step('z',vz*dt)
    dirty=1
  }
  function remoteLook(dx,dy){
    if(w.plan||ui.blocked?.())return
    unhook()
    const f=c.fov*.000061*visitor.turn/100
    c.rotation.y-=dx*f
    c.rotation.x=clamp(c.rotation.x-dy*f,-1.53,1.53)
    dirty=1
  }
  let lastZoom
  const unchanged=()=>lastZoom&&lastZoom.fov===c.fov&&Math.abs(lastZoom.yaw-c.rotation.y)<1e-7&&Math.abs(lastZoom.pitch-c.rotation.x)<1e-7
  function remoteZoom(delta,pointer){
    if(w.plan||ui.blocked?.()||!Number.isFinite(delta))return
    stopWalk()
    motion=null
    const next=clamp(c.fov*Math.exp(delta*.0018),12,83)
    const rotation=w.zoomAnchor?.(c.fov,next,pointer)
    if(rotation&&!look.active){
      const initial=unchanged()?lastZoom.initial:c.rotation.clone()
      c.rotation.y+=rotation.yaw
      c.rotation.x=clamp(c.rotation.x+rotation.pitch,-1.53,1.53)
      lastZoom={initial,yaw:c.rotation.y,pitch:c.rotation.x,fov:next}
    }else lastZoom=null
    c.fov=next
    c.updateProjectionMatrix()
    dirty=1
  }
  function resetZoom(){
    if(unchanged())c.rotation.copy(lastZoom.initial)
    lastZoom=null
    stopWalk()
    motion=null
    c.fov=w.eyeFov||60
    c.updateProjectionMatrix()
    dirty=1
  }
  function reset(){touch.end();keys.clear();stick=[0,0];controller();dragging=null}
  window.addEventListener('keydown',downKey)
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur',reset)
  document.addEventListener('focusin',e=>{if(e.target.closest?.('input,textarea,select,dialog,#library,[contenteditable="true"]'))reset()})
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||ui.blocked?.())return
    if(stopWalk()){e.preventDefault();return}
    document.activeElement?.blur()
    dragging={id:e.pointerId,x:e.clientX,y:e.clientY,d:0}
    if(!e.padInput)canvas.setPointerCapture(e.pointerId)
    hover=null
    ui.hover?.()
    touch.start(e)
  })
  canvas.addEventListener('pointermove',e=>{
    if(!dragging){
      if(e.pointerType!=='touch')hover=[e.clientX,e.clientY]
      return
    }
    if(e.pointerId!==dragging.id)return
    if(touch.move(e)){dragging.d=Infinity;return}
    const dx=e.clientX-dragging.x,dy=e.clientY-dragging.y
    dragging.d+=Math.abs(dx)+Math.abs(dy)
    dragging.x=e.clientX;dragging.y=e.clientY
    if(dragging.d<4||w.plan)return
    unhook()
    const f=c.fov*.000061*visitor.turn/100*(e.pointerType==='touch'?1.65:1)
    c.rotation.y-=dx*f
    c.rotation.x=clamp(c.rotation.x-dy*f,-1.53,1.53)
    canvas.style.cursor='grabbing'
  })
  canvas.addEventListener('pointerup',e=>{
    if(!dragging||e.pointerId!==dragging.id)return
    canvas.style.cursor=''
    if(touch.end(e)){dragging=null;return}
    if(dragging.d<5){
      const hit=pick(e.clientX,e.clientY)
      if(hit)ui.pick(hit)
      else if(w.plan)toggleMap(false)
    }
    dragging=null
  })
  canvas.addEventListener('pointercancel',reset)
  canvas.addEventListener('lostpointercapture',e=>{
    if(dragging?.id===e.pointerId)reset()
  })
  canvas.addEventListener('pointerleave',()=>{hover=null;ui.hover?.()})
  canvas.addEventListener('wheel',e=>{
    if(w.plan||ui.blocked?.())return
    e.preventDefault()
    if(touch.active)return
    const anchor=w.zoomAnchor&&!look.active?{
      role:'center',x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2,
      distance:c.position.distanceToSquared(w.camera.position)>1e-10?pickAt(w,e.clientX,e.clientY)?.hit.distance:undefined
    }:null
    remoteZoom(e.deltaY,anchor)
  },{passive:false})
  function focusLook(hint){
    const goal=hint?.id||(!motion&&following)
    unhook()
    if(!goal)return
    // Keep the eye at the viewing height while inspecting. Raising it to
    // walking height immediately would look over the top of small objects.
    closeUp=true
    const lens=w.inputCamera?w.camera:c.clone()
    if(!w.inputCamera){
      lens.clearViewOffset()
      c.clearViewOffset()
      offset=targetOffset=0
    }
    const match=exhibitDirection(w.scene,lens,goal,hint?.point)
    if(!match)return
    const aimAngle=d=>Math.atan2(-d.x,-d.z)
    c.rotation.y+=aimAngle(match.target)-aimAngle(match.axis)
    c.rotation.x=clamp(c.rotation.x+Math.asin(match.target.y)-Math.asin(match.axis.y),-1.53,1.53)
    c.updateMatrixWorld()
  }
  const look=mouseLook(w,canvas,ui,{turn:remoteLook,unhook:focusLook,pick,reset})
  function tick(dt){
    impact=false
    look.tick(dt)
    const was=dirty;dirty=0
    if(ui.blocked?.()){keys.clear();controller();stopWalk();touch.end()}
    if(w.grips.consume()){dirty=1;ui.gripChanged?.()}
    if(journey){
      const {track,show}=journey
      track.move(dt)
      dirty=1
      show(track)
      if(track.blocked)stopWalk('blocked')
      else if(track.done)stopWalk('arrived')
    }
    if(hover&&!journey){
      const [x,y]=hover;hover=null
      const info=pick(x,y,false)
      canvas.style.cursor=info?'pointer':'grab'
      ui.hover?.(info,x,y)
    }
    const marker=trackedFilter&&following==='filter'&&w.exhibits.get('filter')[0].position
    if(motion){
      // The tracking offset is fixed, so a moving marker changes only position.
      if(marker)motion.to.set(marker.x+.24,marker.y+.176,marker.z+.33)
      motion.t=Math.min(1,motion.t+dt/(motion.dim?.61:.52))
      const a=T.MathUtils.smootherstep(motion.t,0,1)
      if(motion.dim){
        // Keep both sides of the cut dim even at the 90 ms frame cap.
        canvas.style.opacity=String(Math.max(.04,Math.pow(Math.abs(2*a-1),w.inputCamera?5:2)))
        c.position.copy(a>.5?motion.to:motion.from)
        c.quaternion.copy(a>.5?motion.q:motion.first)
        c.fov=a>.5?motion.fov:motion.f
      }else{
        c.position.lerpVectors(motion.from,motion.to,a)
        c.quaternion.slerpQuaternions(motion.first,motion.q,a)
        c.fov=motion.f+(motion.fov-motion.f)*a
      }
      c.updateProjectionMatrix()
      if(motion.t===1)motion=null
      dirty=1
    }
    if(!motion?.dim && canvas.style.opacity)canvas.style.opacity=''
    if(!motion&&marker){
      c.position.set(marker.x+.24,marker.y+.176,marker.z+.33)
      c.lookAt(marker.x,marker.y+.046,marker.z)
    }
    if(closeUp&&(padX||padY||stick.some(Boolean)||keys.has('w')||keys.has('s')||keys.has('a')||keys.has('d')))closeUp=false
    if(active && !closeUp && Math.abs(c.position.y-height)>.001){
      c.position.y=T.MathUtils.damp(c.position.y,height,12,dt);dirty=1
    }
    if(!w.grips.active&&(padX||padY||keys.size||stick.some(Boolean))){move(dt);dirty=1}
    const off=w.inputCamera?0:(ui.offset?.()||0)
    if(Math.abs(off-targetOffset)>.1||Math.abs(offset-off)>.001){
      targetOffset=off
      offset=T.MathUtils.damp(offset,off,12,dt)
      if(Math.abs(offset-off)<.2)offset=off
      c.setViewOffset(innerWidth,innerHeight,innerWidth>=760||innerHeight<520?offset:0,innerWidth>=760||innerHeight<520?0:-offset,innerWidth,innerHeight)
      dirty=1
    }
    return was||dirty
  }
  const api={controller,get impact(){return impact},get transitioning(){return !!motion},focus,look,go,stopWalk,get onFoot(){return !!journey},adjust,get visitor(){return visitor},get low(){return low()},toggleMap,walk,level,tick,pick,remoteLook,remoteZoom,resetZoom,get height(){return height},get following(){return following},get isHome(){return home},get walking(){return !w.plan&&(!!journey?.track.walking||!!padX||!!padY||stick.some(Boolean)||['w','a','s','d'].some(k=>keys.has(k)))},get keys(){return keys},
    displayPose(spec,snap=false){home=false;pose(spec,!snap)},
    home(instant=false){home=true;pose(rest(),!instant)},
    resize(){w.resize();c.clearViewOffset();offset=targetOffset=0;if(home&&!w.plan)pose(rest(),false);dirty=1},
    steer(x,y){if(x||y)unhook();stick=[x,y]},
    get camera(){return w.view}}
  return api
}
