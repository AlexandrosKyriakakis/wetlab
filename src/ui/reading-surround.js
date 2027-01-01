import {studyEyes,studyPainter,studyPose,validPose} from '../sphere/study.js'
import {seatFocus} from '../sphere/seat-focus.js'
import {seatIris} from './seat-iris.js'
import {framing} from './reading-film.js'
import {esc,icon,time} from './shared.js'
import {chapters,readDuration} from '../reading.js'
import './reading-surround.css'

const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n))
function control(id,glyph,text='',label=text){
  return `<button type="button" data-place="${id}" title="${esc(label)}" aria-label="${esc(label)}">${glyph?icon(glyph,16):''}${text?'<span>'+esc(text)+'</span>':''}</button>`
}
const validFrame=s=>!!s&&s.mode==='oncology'&&Number.isInteger(s.step)&&s.step>=0&&s.step<=5&&
  ['idle','running','completed','interrupted'].includes(s.status)&&typeof s.id==='string'&&(!s.id||/^R-\d{4,12}$/.test(s.id))&&
  Number.isFinite(s.progress)&&s.progress>=0&&s.progress<=1&&Number.isFinite(s.elapsed)&&s.elapsed>=0&&s.elapsed<=readDuration
export const isSeat=state=>!!state&&validPose(state.pose)&&validFrame(state.sim)
const keys={f:'follow',home:'focus','+':'in','=':'in','-':'out',h:'hide',e:'write',i:'iris',v:'voice',y:'back',w:'walk',n:'speaker',c:'cc'}
const allowRemote=new Set(['focus','follow','in','out','back','hide'])
const labels=['Tablet','Review desk','Archive']
function overlay(central){
  return `<div class="rrLook" aria-label="Pan around this point. Drag or use the arrow keys. Zoom with the wheel or plus and minus."></div>
    <div class="rrShade" aria-hidden="true"></div>
    <div class="rrSeatFail" hidden role="status">This panorama could not load. ${central?control('back','ArrowLeft','Back to the study'):''}</div>`+
    (central?`<header class="rrSeatTop rrFurniture">
      <div class="rrSeatTitle rrSeatPane"><b>KEYNOTE-177</b><span></span><time></time>
        ${control('new','RotateCcw','New review','Start a new narrated review with a fresh notebook')}
      </div>
      <div class="rrSeatTools rrSeatPane">
        ${control('iris','Sparkles','Iris','Ask Iris · I')+control('write','NotebookText','Essays','Write about this chapter · E')}
        <i></i>${control('speaker','VolumeX','','Read aloud · N')+control('cc',null,'CC','Narration captions · C')}
        ${control('hide','EyeOff','','Hide controls · H')}
        <i></i>${control('back','X','','Back to the reading room · Esc')}
      </div>
    </header>
    <div class="rrSeatCaption" hidden></div>
    <footer class="rrSeatBottom rrFurniture">
      <div class="rrSeatLens rrSeatPane">
        ${control('out','ZoomOut','','Zoom out · −')+control('focus','Focus','','Centre this screen · Home')+control('in','ZoomIn','','Zoom in · +')}
        <i></i>${control('walk','Footprints','Walk','Return to walking and follow the study · W')}
      </div>
      <div class="rrPlaceList rrSeatPane">
        ${control('follow','LocateFixed','Follow','Follow each chapter automatically · F')}
        <i></i>${studyEyes.map((s,i)=>control('seat'+i,null,labels[i],'Look at the '+s.label.toLowerCase())).join('')}
      </div>
      <div class="rrPlaceChapters rrSeatPane">
        ${chapters.map((c,i)=>control('read'+i,null,String(i),'Chapter '+i+' · '+c.title)).join('')}
      </div>
    </footer>
    <div class="rrSeatLaunch rrSeatPane">
      <div><strong>A published cancer study</strong><span>Follow all five chapters in 2 min 28 sec.</span></div>
      ${control('narrate','AudioLines','Start with Iris','Start this reading with narration and captions')+control('start','Play','','Start without narration')}
    </div>
    <div class="rrSeatHint"><span>Click an object to ask Iris</span><i></i><span>Drag to look around</span></div>`:'')
}
// One full-resolution view per screen. The cameras share a pose, but
// each reconstructs rays using its own physical panel. No essay data travels.
export function surroundView({w,root,redraw,central,projection,act,send,frame,stopMic,notice}){
  let sim=frame.sim,pose=frame.pose||studyPose(framing(sim)),following=central
  let last='',hidden=false,closed=false,wakeTimer,over=false
  const el=document.createElement('div')
  el.className='rrSurround'
  el.setAttribute('role','region')
  el.setAttribute('aria-label','Panoramic study')
  el.tabIndex=-1
  el.innerHTML=overlay(central)
  root.append(el)
  root.classList.add('rrIn360')
  const $=q=>el.querySelector(q),btn=k=>$('[data-place="'+k+'"]'),pad=$('.rrLook')
  const error=$('.rrSeatFail')
  const paint=studyPainter(w,{redraw,projection,onChange(data){
    if(closed)return
    for(const [key,value] of Object.entries(data))el.dataset[key]=value
    if('error'in data)error.hidden=!data.error
  }})
  let dock,delay
  function hideIris(){
    if(!dock)return false
    dock.close()
    dock=null
    target.clear()
    btn('iris').setAttribute('aria-pressed',false)
    el.focus({preventScroll:true})
    awake()
    return true
  }
  function showIris(hit,typing=false,left=false){
    if(!central)return
    if(!dock)dock=seatIris(root,{close:hideIris,stopMic,remark:at=>at?target.remark(at):target.clear()})
    dock.show(hit||null,typing,left)
    btn('iris').setAttribute('aria-pressed',true)
    awake(true)
  }
  const target=seatFocus(el,{central,send,onPick:(hit,left)=>showIris(hit,false,left),onError:notice,redraw})
  if(!central)target.receive(frame.dot)
  const old=w.study
  const draw=()=>{
    const cam=paint.render(pose,sim)
    target.paint(cam,pose.i)
  }
  w.study=draw
  function rest(){
    clearTimeout(wakeTimer)
    if(over||!central||closed||hidden)return
    wakeTimer=setTimeout(()=>{
      if(!el.querySelector('button:focus-visible')&&!over)el.classList.add('rrResting')
    },3200)
  }
  function awake(force=false){
    if(!central||closed)return
    if(force&&hidden){hidden=false;el.classList.remove('rrConcealed')}
    if(hidden)return
    el.classList.remove('rrResting')
    rest()
  }
  function position(p){
    pose=p
    if(el.dataset.place!==String(p.i)){
      el.dataset.place=String(p.i)
      paint.preview(p.i)
    }
    if(central){
      const sync=(k,b)=>btn(k).setAttribute('aria-pressed',b)
      if(el.dataset.follow!==String(following)){
        el.dataset.follow=following
        sync('follow',following)
      }
      if(el.dataset.point!==String(p.i)){
        el.dataset.point=p.i
        for(let i=0;i<3;i++)sync('seat'+i,i===pose.i)
      }
    }
    redraw(.24)
  }
  function look(x,y,factor){
    if(![x,y,factor].every(Number.isFinite)||Math.abs(x)>Math.PI*2||Math.abs(y)>Math.PI*2||factor<.1||factor>10)return
    if(!central)return send({turn:[x,y,factor]})
    following=false
    position({...pose,heading:wrap(pose.heading+x),pitch:clamp(pose.pitch+y,-1.56,1.56),zoom:clamp(pose.zoom*factor,.45,3.5)})
  }
  function command(k){
    if(!central){
      if(allowRemote.has(k))send({seat:k})
      return
    }
    if(k==='back'&&hideIris())return
    if(k==='iris'){
      if(!hideIris())showIris(null,true)
      return
    }
    if(k==='voice'){
      if(!dock)showIris(null)
      return act('speak')
    }
    if(k==='hide'){
      hideIris()
      hidden=!hidden
      el.classList.toggle('rrConcealed',hidden)
      if(hidden)el.focus({preventScroll:true})
      else awake()
      return
    }
    awake(true)
    if(k==='follow'||k==='focus'||/^seat[0-2]$/.test(k)){
      following=k==='follow'
      if(following)act('live')
      position(studyPose(following?framing(sim):k==='focus'?pose.i:+k.slice(4)))
      return
    }
    if(k==='new')k='narrate'
    if(k==='in'||k==='out')return look(0,0,k==='in'?1.2:1/1.2)
    if(/^read[0-4]$/.test(k)||k==='start'||k==='narrate'){
      following=true
      if(k==='narrate'||k==='start'){
        hideIris()
        // The launch button disappears at acceptance. Keep focus in the
        // panorama before Chromium falls back to the document body.
        el.focus({preventScroll:true})
      }
      act(k)
      position(studyPose(framing(sim)))
      return
    }
    act(k)
  }
  // Pointer deltas are normalized for each display. Zoom is centred on
  // the camera axis shared by the panoramic displays.
  const fingers=new Map()
  let pinch=0,moved=0,multi=false
  const span=()=>{
    const [a,b]=[...fingers.values()]
    return b?Math.hypot(a[0]-b[0],a[1]-b[1]):0
  }
  pad.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    if(!e.padInput)pad.setPointerCapture(e.pointerId)
    if(!fingers.size){moved=0;multi=false}
    else multi=true
    clearTimeout(delay)
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    pinch=span()
    pad.classList.add('drag')
  })
  pad.addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId)
    if(!f)return
    const dx=f[0]-e.clientX,dy=e.clientY-f[1]
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    moved+=Math.abs(dx)+Math.abs(dy)
    if(fingers.size>1){
      const next=span()
      if(next>8&&pinch>8)look(0,0,next/pinch)
      pinch=next
    }else if(moved>=2){
      const scale=1.4/(Math.max(450,innerWidth)*pose.zoom)
      look(dx*scale,dy*scale,1)
    }
  })
  pad.addEventListener('lostpointercapture',e=>{
    fingers.delete(e.pointerId)
    if(fingers.size===0)pad.classList.remove('drag')
  })
  pad.addEventListener('pointerup',e=>{
    if(moved>=5||multi||fingers.size!==1)return
    const covered=hidden
    awake(true)
    if(covered)return
    const r=target.point(e.clientX/innerWidth,e.clientY/innerHeight)
    // Keep the double click for the original recenter action.
    if(r)delay=setTimeout(()=>target.request(r),268)
  })
  pad.addEventListener('dblclick',()=>{clearTimeout(delay);command('focus')})
  pad.addEventListener('wheel',e=>{
    e.preventDefault()
    look(0,0,Math.exp(clamp(-.0016*e.deltaY*(e.deltaMode===1?18:1),-1,1)))
  },{passive:false})
  el.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(b?.dataset.place)command(b.dataset.place)
  })
  if(central){
    el.addEventListener('pointermove',()=>awake())
    for(const bar of el.querySelectorAll('.rrFurniture .rrSeatPane')){
      bar.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){over=true;awake()}})
      bar.addEventListener('pointerleave',()=>{over=false;rest()})
    }
    el.addEventListener('focusin',e=>{if(e.target.matches('button'))awake(true)})
  }
  position(pose)
  el.focus({preventScroll:true})
  awake()
  return {
    get frame(){return {pose,sim,dot:target.dot}},
    get hit(){return dock?.selection||null},
    dismiss:hideIris,
    receive(state){
      if(central||!isSeat(state))return
      sim=state.sim
      target.receive(state.dot)
      if(Object.keys(pose).some(k=>pose[k]!==state.pose[k]))position(state.pose)
    },
    remote(value){
      if(!central||closed||!value)return
      if(value.ray)target.request(value.ray)
      else if(allowRemote.has(value.seat))command(value.seat)
      else if(Array.isArray(value.turn)&&value.turn.length===3)look(...value.turn)
    },
    key(e){
      if(e.key==='Tab'){awake(true);return}
      const k=e.key.toLowerCase()
      const v={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]}[k]
      const op=keys[k]||(/^[0-4]$/.test(k)?'read'+k:k==='escape'?'back':'')
      if(!v&&!op)return
      e.preventDefault()
      if(v){
        const step=(e.shiftKey?.014:.045)/pose.zoom
        look(v[0]*step,v[1]*step,1)
      }else if(!e.repeat||['in','out'].includes(op)){
        if(op.startsWith('read')&&btn(op)?.disabled)return
        command(op)
      }
    },
    tick({state,line,cc,voice,ready,current,currentComplete}){
      if(!central||closed)return
      const changed=sim.step!==state.step||sim.id!==state.id
      sim=state
      if(changed&&following)position(studyPose(framing(sim)))
      const stamp=[sim.id,sim.step,sim.status,current,cc,voice,ready,currentComplete].join('|')
      if(stamp!==last){
        last=stamp
        el.dataset.status=sim.status
        el.dataset.step=sim.step
        const waiting=sim.status==='idle'
        if(!waiting&&$('.rrSeatLaunch').contains(document.activeElement))el.focus({preventScroll:true})
        $('.rrSeatLaunch').hidden=!waiting
        $('.rrPlaceChapters').hidden=waiting
        $('.rrSeatTitle span').textContent=waiting?'Reading room':sim.step?'Chapter '+(sim.step-1):'Request'
        for(const k of ['narrate','start'])btn(k).disabled=!ready
        btn('new').hidden=!currentComplete
        btn('new').disabled=!ready
        btn('cc').setAttribute('aria-pressed',cc)
        btn('speaker').innerHTML=icon(voice?'Volume2':'VolumeX',16)
        btn('speaker').setAttribute('aria-pressed',voice)
        btn('write').disabled=waiting
        for(let i=0;i<5;i++){
          const b=btn('read'+i)
          b.disabled=i>current
          b.setAttribute('aria-pressed',sim.step===i+1)
        }
      }
      const clock=$('.rrSeatTitle time'),v=time(sim.elapsed)+' / '+time(readDuration)
      if(clock.textContent!==v)clock.textContent=v
      const caption=$('.rrSeatCaption')
      if(line&&caption.textContent!==line)caption.textContent=line
      caption.hidden=!line
    },
    close(){
      closed=true
      hideIris()
      clearTimeout(delay)
      target.close()
      clearTimeout(wakeTimer)
      if(w.study===draw)w.study=old
      paint.dispose()
      root.classList.remove('rrIn360')
      el.remove()
      redraw(.7)
    }
  }
}
