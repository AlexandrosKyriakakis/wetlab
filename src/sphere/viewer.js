import {views} from './views.js'
import {sphereCamera,clamp} from './camera.js'
import {panel} from './panel.js'
import {ruler} from './ruler.js'
import './viewer.css'

const fullTurn=2*Math.PI
const idle={i:0,heading:0,pitch:0,zoom:1,clean:false,turn:false,labels:false,info:'',selection:0,measure:false}
const step=(i)=>({i,heading:views[i].heading,pitch:views[i].pitch,zoom:1,info:''})
const directions=['a','d','w','s','arrowleft','arrowup','arrowright','arrowdown']
const keymap={escape:'back',q:'ruler',e:'probe',backspace:'undo',h:'hide',i:'about',m:'map',l:'labels','0':'reset','+':'plus','=':'plus','-':'minus',' ':'turn',
  '[':'previous',']':'next',pageup:'previous',pagedown:'next',r:'exit'}
const imageURL=key=>'/360/'+key+'.jpg'

export function sphereViewer({renderer,redraw,exit,inspect,viewscreen=null,offline=false,url=imageURL}){
  const mirror=viewscreen&&!viewscreen.isCenter
  const screen=()=>viewscreen?.projection
  const ui=panel(offline,mirror)
  const {root}=ui
  const painter=sphereCamera(renderer,dt=>invalidate(dt),state=>root.dataset.detail=state)
  const pressed=new Set(),pointers=new Map()
  let s={...idle},active=false,loaded=-1,target=-1,revision=0,image=null,priorFocus=null,failed=false,stamp=0,tracker=0,needs=true,dragged=false
  const invalidate=(duration=.15)=>{
    needs=true
    redraw(duration)
    if(mirror)viewscreen.repaint(duration*1000)
  }
  const metric=ruler({root,offline,mirror,remote,invalidate,pose:()=>s,
    ready:()=>active&&loaded===target&&!failed&&!image})
  function resetPointers(){
    pressed.clear()
    pointers.clear()
  }
  function load(i){
    const req=++revision
    if(image){image.onload=image.onerror=null;image.removeAttribute('src');image=null}
    metric.stop()
    root.dataset.ready='false'
    // Keep the last complete frame stationary under the transition. A new
    // location has its own bearing. Rotating the old room first causes a jump.
    painter.release()
    target=i
    failed=false
    ui.message('Loading '+views[i].title+'…')
    const pic=new Image()
    image=pic
    pic.decoding='async'
    const fail=()=>{
      if(req!==revision||!active)return
      failed=true
      ui.message('This view could not load.',true)
      invalidate()
    }
    pic.onerror=fail
    pic.onload=async()=>{
      try{
        await pic.decode?.()
        if(req!==revision||!active)return
        painter.set(pic)
        loaded=i
        image=null
        ui.message('')
        invalidate(.36)
      }catch{fail()}
    }
    pic.src=url(views[i].key)
  }
  function show(){
    if(active)return
    priorFocus=document.activeElement
    active=true
    stamp=0
    tracker=0
    resetPointers()
    ui.show()
  }
  function open(i=0){
    if(mirror||!Number.isInteger(i)||i<0||i>=views.length)return
    show()
    s={...idle,...step(i)}
    load(s.i)
    invalidate(.65)
  }
  function close(){
    if(!active)return
    active=false
    ++revision
    if(image){image.onerror=image.onload=null;image.removeAttribute('src');image=null}
    target=loaded=-1
    painter.release()
    resetPointers()
    metric.stop()
    ui.hide()
    if(priorFocus?.isConnected&&!mirror&&!priorFocus.closest('[hidden]'))priorFocus.focus({preventScroll:true})
    priorFocus=null
    invalidate(.68)
  }
  function leave(mode,id){
    if(offline){
      if(mode==='exit'&&document.fullscreenElement)document.exitFullscreen?.()
      s.info='';s.clean=s.turn=false
      return
    }
    close()
    exit?.(mode==='walk'?{...s,eye:views[s.i].eye}:null)
    if(id)inspect?.(id)
  }
  function receive(next){
    if(!mirror)return
    if(!next){close();return}
    if(!Number.isInteger(next.i)||!views[next.i])return
    show()
    if(target!==next.i)load(next.i)
    if(Object.keys(idle).some(k=>next[k]!==s[k]))needs=true
    s=next
  }
  function remote(action,a,b){
    if(!active||typeof action!=='string')return
    if(action==='probe'){if(!s.info&&!s.clean&&!s.turn)metric.choose();return}
    if(mirror){viewscreen.tellSphere(action,a,b);return}
    root.classList.add('sp-used')
    if(action==='surface'){metric.press(a,b);return}
    metric.cancel()
    if(s.measure&&['map','about','labels','labels-show','turn'].includes(action))metric.toggle(s,false)
    if(action==='ruler'||action==='ruler-end'||action==='ruler-here'){
      metric.toggle(s,action==='ruler-here'||(action==='ruler'&&!s.measure),action==='ruler-here'?s.hit:null)
    }else if(action==='undo'){metric.undoMark(s)}
    else if(action==='press'||action==='release'){
      if(!directions.includes(a))return
      if(action==='press')pressed.add(a)
      else pressed.delete(a)
      s.turn=false
    }else if(action==='pan'&&Number.isFinite(a)&&Number.isFinite(b)){
      s.heading-=a/s.zoom
      s.pitch+=b/s.zoom
      s.turn=false
    }else if(action==='zoom'&&Number.isFinite(a)){
      s.zoom*=Math.exp(clamp(a,-1,1))
    }else if(action==='plus'||action==='minus'){
      s.zoom*=action==='plus'?1.25:.8
    }else if(action==='reset'){
      Object.assign(s,step(s.i),{turn:false})
    }else if(action==='previous'||action==='next'||/^move-[0-7]$/.test(action)){
      const i=action==='previous'?(s.i+views.length-1)%views.length:action==='next'?(s.i+1)%views.length:+action.slice(5)
      metric.clear(s)
      Object.assign(s,step(i),{turn:false})
      if(i!==target||failed)load(i)
    }else if(action==='dismiss'){s.info='';s.hit=null;s.selection++}
    else if(action==='back'){
      if(s.info){s.info='';s.hit=null;s.selection++}
      else if(s.clean)s.clean=false
      else if(s.measure)metric.toggle(s,false)
      else return leave('exit')
    }else if(action==='exit'||action==='walk')return leave(action)
    else if(action==='retry')load(s.i)
    else if(action==='turn'){s.turn=!s.turn;s.info=''}
    else if(action==='hide'){s.clean=!s.clean;s.info=''}
    else if(action==='map'||action==='about'){
      s.info=s.info===action?'':action
      s.clean=s.turn=false
    }else if(action==='labels'||action==='labels-show'){
      s.labels=action==='labels-show'||!s.labels
      s.info='';s.clean=false
    }else if(action.startsWith('spot-')&&views[s.i].spots.includes(action.slice(5))){
      s.info=action.slice(5)
      s.turn=s.clean=false
    }else if(action.startsWith('inspect-')&&(views[s.i].spots.includes(action.slice(8))||s.hit?.id===action.slice(8))){
      return leave('exit',action.slice(8))
    }else return
    if(s.hit&&s.hit.id!==s.info){s.hit=null;s.selection++}
    s.zoom=clamp(s.zoom,.64,4)
    s.pitch=clamp(s.pitch,-1.553,1.553)
    s.heading%=fullTurn
    invalidate(.18)
  }
  function advance(now){
    const dt=stamp?clamp((now-stamp)/1000,0,.065):.016
    stamp=now
    if(!mirror&&(s.turn||pressed.size)){
      const on=(k,k2)=>Number(pressed.has(k)||pressed.has(k2))
      const dx=on('arrowright','d')-on('arrowleft','a'),dy=on('arrowup','w')-on('arrowdown','s')
      s.heading=(s.heading+(dx*1.22+(s.turn?.115:0))*dt/s.zoom)%fullTurn
      s.pitch=clamp(s.pitch+dy*.992*dt/s.zoom,-1.553,1.553)
      invalidate(.09)
    }
  }
  function paint(){
    if(!active)return
    const now=performance.now()
    if(!viewscreen)advance(now)
    if(!needs&&now-tracker<600)return
    tracker=now
    needs=false
    ui.update(s)
    const ready=loaded===target&&!failed&&!image
    if(ready||loaded<0){
      const cam=painter.render(s,screen(),ready)
      if(ready){ui.project(cam,s);metric.draw(cam,s)}
    }
    root.dataset.view=views[s.i].key
    root.dataset.ready=String(ready)
  }
  function point(e){return [e.clientX,e.clientY]}
  const pad=root.querySelector('.sp-pad')
  const distance=()=>{
    if(pointers.size!==2)return 0
    const [a,b]=pointers.values()
    return Math.hypot(a[0]-b[0],a[1]-b[1])
  }
  pad.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return
    e.preventDefault()
    metric.cancel()
    if(!e.padInput)pad.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,point(e))
    dragged=pointers.size===2
    pad.classList.add('grabbing')
  })
  pad.addEventListener('pointermove',e=>{
    const a=pointers.get(e.pointerId)
    if(!a)return
    const d=distance()
    const dx=e.clientX-a[0],dy=e.clientY-a[1]
    if(!dragged&&Math.abs(dx)+Math.abs(dy)<2)return
    dragged=true
    pointers.set(e.pointerId,point(e))
    if(pointers.size===2){
      if(d>5&&distance()>5)remote('zoom',Math.log(distance()/d))
    }else{
      const k=screen()?.config
      const scale=k?Math.min(1.7,335.664/k.distance):innerWidth/innerHeight<.85?1.50:1.04
      remote('pan',dx*scale/innerHeight,dy*scale/innerHeight)
    }
  })
  pad.addEventListener('pointerup',e=>{
    if(!dragged&&pointers.has(e.pointerId)){
      if(s.clean)remote('hide')
      else if(s.info)remote('dismiss')
      else if(s.turn)remote('turn')
      else metric.choose(e.clientX,e.clientY,true)
    }
  })
  pad.addEventListener('lostpointercapture',e=>{
    pointers.delete(e.pointerId)
    if(!pointers.size)pad.classList.remove('grabbing')
  })
  pad.addEventListener('dblclick',e=>{metric.cancel();if(!s.measure)remote('zoom',s.zoom>1.3?-Math.log(s.zoom):Math.log(1.72))})
  root.addEventListener('wheel',e=>{
    if(e.target.closest('.sp-info'))return
    e.preventDefault()
    remote('zoom',-e.deltaY*(e.deltaMode===1?.028:.00175))
  },{passive:false})
  root.addEventListener('click',e=>{
    const act=e.target.closest('[data-sp]')?.dataset.sp
    if(!act)return
    if(act==='full'){
      const req=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.()
      req?.catch(()=>{})
      return
    }
    remote(act)
  })
  const held=new Set()
  function keyboard(e,down){
    const k=e.key.toLowerCase()
    if(!down&&held.delete(k)){remote('release',k);return}
    if(!active||!down||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return
    if(k===' '&&e.target?.tagName==='BUTTON'&&e.target?.matches(':focus-visible'))return
    if(!directions.includes(k)&&!Object.hasOwn(keymap,k)&&!/^[1-8]$/.test(k))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(directions.includes(k)){
      if(!held.has(k)){held.add(k);remote('press',k)}
      return
    }
    if(!e.repeat||k==='-'||k==='+'||k==='=')remote(keymap[k]||'move-'+(+k-1))
  }
  addEventListener('keydown',e=>keyboard(e,true),true)
  addEventListener('keyup',e=>keyboard(e,false),true)
  addEventListener('blur',()=>{
    for(const k of held)remote('release',k)
    held.clear()
    resetPointers()
  })
  addEventListener('resize',()=>{if(active)invalidate(.28)})
  return {open,close,advance,paint,receive,remote,get active(){return active},get state(){return active?{...s}:null},
    get ready(){return active&&loaded===target&&!failed&&!image}}
}
