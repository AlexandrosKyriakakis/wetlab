import {gripGuide} from '../grips.js'

const clamp=(a,b,c)=>Math.max(b,Math.min(c,a))
const measure=(grip,t)=>grip.kind==='hinge'?
  (Math.abs(t*grip.travel)*180/Math.PI).toFixed(1)+'°':
  (Math.abs(t*grip.travel)*1000).toFixed(1)+' mm'
const coords=point=>point.x.toFixed(2)+' '+point.y.toFixed(2)

// The same pointer projection is used on the primary and three peer
// windows. Only the primary resolves collision and commits the pose.
export function gripPointer(w,canvas,pick,can,send){
  let pending=null,gesture=null,ui=null
  function mount(){
    if(ui)return
    const box=document.createElement('div')
    box.className='grip-travel'
    box.hidden=true
    box.innerHTML=`<svg aria-hidden="true" width="100%" height="100%">
      <path class="rim"/><path class="guide"/><path class="progress"/>
      <circle r="3" class="zero"/><circle r="3" class="one"/><circle r="7" class="point"/>
    </svg><div class="readout"><b></b><span></span><small></small></div>`
    document.body.append(box)
    const get=s=>box.querySelector(s)
    ui={box,zero:get('.zero'),one:get('.one'),point:get('.point'),readout:get('.readout'),title:get('b'),value:get('span'),hint:get('small'),
      guide:get('.guide'),rim:get('.rim'),progress:get('.progress')}
  }
  function dot(obj,p){
    obj.setAttribute('cx',p.x)
    obj.setAttribute('cy',p.y)
  }
  function show(value,blocked=false){
    if(!gesture)return
    const {grip,track}=gesture,p=track.at(value)
    dot(ui.point,p)
    ui.progress.setAttribute('d','M'+track.path.slice(0,Math.floor(value*(track.path.length-1))+1).map(coords).join('L')+'L'+coords(p))
    ui.value.textContent=measure(grip,value)+' / '+measure(grip,1)
    ui.hint.textContent=blocked?'Step back to make room':track.rail?'Drag vertically to move':'Release to leave here'
    ui.box.classList.toggle('blocked',blocked)
    const b=ui.readout
    const right=p.x<innerWidth*.58
    const left=right?p.x+28:p.x-b.offsetWidth-28
    b.style.left=clamp(left,8,innerWidth-b.offsetWidth-8)+'px'
    b.style.top=clamp(p.y-b.offsetHeight*.5,8,innerHeight-b.offsetHeight-8)+'px'
    gesture.value=value
  }
  function drop(){
    if(pending)clearTimeout(pending.timer)
    pending=null
  }
  function engage(){
    const a=pending
    drop()
    if(!a||!can()||a.grip.enabled?.()===false)return
    const {grip,pointerId,point}=a
    const track=gripGuide(grip,point,w.view,innerWidth,innerHeight)
    const value=track.initial
    gesture={grip,pointerId,track,value}
    mount()
    canvas.style.cursor='grabbing'
    const d='M'+track.path.map(coords).join('L')
    ui.guide.setAttribute('d',d)
    ui.rim.setAttribute('d',d)
    dot(ui.zero,track.path[0])
    dot(ui.one,track.path.at(-1))
    ui.title.textContent=grip.id==='stool'?'Seat lift':grip.label
    ui.box.hidden=false
    show(value)
    send(grip.key,'start',value)
  }
  function start(e){
    drop()
    if(gesture||!can())return
    const item=pick(e.clientX,e.clientY),hit=item?.gripHit||item?.hit
    const grip=w.grips.at(hit)
    if(!grip)return
    pending={grip,pointerId:e.pointerId,x:e.clientX,y:e.clientY,point:hit.point.clone()}
    if(e.altKey)engage()
    else pending.timer=setTimeout(engage,260)
  }
  function move(e){
    if(pending&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>=3)drop()
    if(!gesture||gesture.pointerId!==e.pointerId)return false
    if(!can()){end(e);return true}
    const {track,grip}=gesture
    let value=track.read(e.clientX,e.clientY)
    if(value<.006)value=0
    if(value>.994)value=1
    send(grip.key,'move',value)
    return true
  }
  function end(e,cancel=false){
    drop()
    if(!gesture||e&&e.pointerId!==gesture.pointerId)return false
    const {grip,value}=gesture
    gesture=null
    ui.box.hidden=true
    canvas.style.cursor=''
    send(grip.key,cancel?'cancel':'end',value)
    return true
  }
  function key(e){
    if(!gesture)return false
    const {grip,value,track}=gesture
    if(e.key==='Escape'){end(null,true);return true}
    const sign={ArrowLeft:-1,ArrowRight:1,ArrowUp:track.up?1:-1,ArrowDown:track.up?-1:1}[e.key]
    if(!sign)return false
    const step=(grip.kind==='hinge'?Math.PI/180:.001)*(e.shiftKey?1:5)
    send(grip.key,'move',clamp(value+sign*step/Math.abs(grip.travel),0,1))
    return true
  }
  function report(data){
    if(gesture&&data?.key===gesture.grip.key)show(data.value,data.blocked)
  }
  return {start,move,end,key,report,get active(){return !!gesture}}
}
