import * as T from 'three'
import {choices,eligible,handBounds,targetPose} from '../scene/hand.js'
import {esc,icon,iris} from './shared.js'
import './hand.css'
const {clamp,smootherstep}=T.MathUtils
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1)
const spin=(axis,r)=>new T.Quaternion().setFromAxisAngle(axis,r)
const mm=v=>Math.round(v*1000)
const allowed=new Set(['u','j','escape','h','f','r','i','v','[',']','+','-','=','q','e','arrowleft','arrowright','arrowup','arrowdown',' '])
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches

export function handButtons(w,id,group,preferred){
  const list=eligible(w,id,group,preferred)
  return list.map(o=>{
    const alias=o.node===group?'Hold in view':o.id==='glass'?'Hold empty '+o.label.toLowerCase():'Hold '+o.label.toLowerCase()
    return `<button data-do="hold-${o.code}" class="secondary" title="${esc(o.name)} · U">${icon('Hand',16)}${alias}</button>`
  }).join('')
}

export function inspectByHand(w,redraw,nav,selected,ask){
  const eye=w.inputCamera||w.camera
  let root,subject,bounds,panel,measure,strip,reference,variable,switches
  let soft=true
  let moving=false,quiet=false,mode='rotate',until=0,ending=false,initial=0
  let t=0,approach=0,targetDistance=.43,distance=.43,x=0,y=0,dx=0,dy=0
  const destination=new T.Quaternion(),current=new T.Quaternion(),scratch=new T.Quaternion()
  let priorFocus,cursor=0,items,started=0
  const pointers=new Map()
  function facing(){
    const a=subject.key
    if(a==='jotter')return spin(Z,1.15).multiply(spin(X,Math.PI/2))
    if(a==='maul')return spin(X,1.47).multiply(spin(Z,-.06))
    if(a==='rush')return spin(Y,-.16).multiply(spin(X,.12))
    return spin(X,.045)
  }
  function fit(){
    const {span,extent,reach}=bounds
    const lens=2*Math.tan(eye.fov*Math.PI/360)
    const shape=subject.key==='jotter'||subject.key==='rush' ? .46 : .64
    const factor=Math.max(.31,Math.min(1,innerWidth/innerHeight))
    const breadth=['rush','jotter'].includes(subject.key)?extent:Math.max(span.x,span.z*.55)
    return clamp(Math.max(extent/(shape*lens),breadth/(lens*.80*factor)),Math.max(.26,reach+.14),.80)
  }
  function depth(d){return clamp(d,Math.max(.165,bounds.reach+(w.inputCamera ? .155 : .105)),.82)}
  function reset(){
    dx=dy=0
    destination.copy(facing())
    targetDistance=depth(fit())
    redraw(.6)
  }
  function fields(){
    const {label,name,record,title}=subject
    const size=bounds.span
    panel.innerHTML=`<small>IN HAND &nbsp;/&nbsp; ${String(cursor+1).padStart(2,'0')} OF ${String(items.length).padStart(2,'0')}</small>
      <h2>${esc(name)}</h2><p>${esc(title)}</p>`
    const vertical=subject.key==='maul'||subject.key==='jotter'
    reference.innerHTML=`<div><span>Model bounds</span>
      <strong>${[size.x,vertical?size.z:size.y,vertical?size.y:size.z].map(mm).join(' × ')} mm</strong></div>
      <div><span>Viewing depth</span><strong data-depth></strong></div>`
    measure=reference.querySelector('[data-depth]')
    variable.textContent=record.grade==='photo'?'Shape estimated from photos':'Illustrative model'
    strip.innerHTML=items.map((entry,i)=>`<button data-hold="item-${i}" aria-pressed="${i===cursor}" title="${esc(entry.title)}">${esc(entry.label)}</button>`).join('')
    root.dataset.item=subject.code
    root.dataset.total=items.length
    if(innerWidth<895)strip.children[cursor]?.scrollIntoView?.({block:'nearest',inline:'nearest'})
    root.setAttribute('aria-label','In hand. '+label)
    updateMode('rotate')
  }
  function updateMode(next){
    mode=next
    root.dataset.mode=mode
    for(const button of switches)button.setAttribute('aria-pressed',String(button.dataset.hold===mode))
  }
  function change(index,fast=false){
    cursor=(index+items.length)%items.length
    subject=items[cursor]
    bounds=handBounds(subject)
    pointers.clear()
    reset()
    fields()
    x=y=0
    distance=targetDistance
    current.copy(destination)
    started=performance.now()
    t=approach=fast||reduced()?1:0
    initial=eye.fov
    ending=false
    moving=true
    step(0)
    redraw(.7)
  }
  function done(){
    if(!root)return
    const last=root
    root=null
    if(talking())ask('close')
    if(location.hash==='#hand'||location.hash.startsWith('#hand/'))history.replaceState(null,'',location.pathname+location.search)
    w.handPose=null
    last.close()
    last.remove()
    pointers.clear()
    subject=null
    moving=false
    ending=false
    document.body.classList.remove('holding')
    if(priorFocus?.isConnected&&priorFocus!==document.body)priorFocus.focus({preventScroll:true})
    redraw(.8)
  }
  function talking(){return !!document.querySelector('#panel[data-type=chat]:not([hidden])')}
  function close(){
    if(!root||ending)return
    if(reduced()||document.hidden){done();return}
    ending=true
    root.classList.add('returning')
    until=performance.now()+240
    redraw(.7)
  }
  function updateButtons(){
    quiet=!quiet
    root.classList.toggle('hc-quiet',quiet)
  }
  function rotate(dx,dy,roll=0){
    scratch.copy(spin(Z,roll)).multiply(spin(Y,dx)).multiply(spin(X,dy))
    destination.premultiply(scratch).normalize()
  }
  function shift(a,b){
    const lens=2*Math.tan(eye.fov*Math.PI/360)
    const half=lens*distance*.5
    const side=half*innerWidth/innerHeight
    dx=clamp(dx+a*2*half,w.inputCamera?-Math.max(.35,side*1.6):-side*.8,w.inputCamera?Math.max(.35,side*1.6):side*.8)
    dy=clamp(dy-b*2*half,-half*.79,half*.74)
  }
  function gesture(kind,a,b,adjust){
    if(!root||ending)return
    if(kind==='key'){
      if(!allowed.has(a))return
      if(a==='j')return ask('arrange-'+subject.code)
      if(a==='i'||a==='v')return ask(a==='v'?'talk':'chat')
      if(a==='escape'&&talking())return ask('close')
      if(a==='escape'||a==='u')return close()
      if(a==='r')reset()
      if(a==='h'){
        if(talking())ask('close')
        updateButtons()
      }
      if(a==='f'){
        soft=!soft
        root.querySelector('[data-hold=focus]').setAttribute('aria-pressed',String(soft))
      }
      if(a==='['||a===']')change(cursor+(a==='['?-1:1))
      if(a===' ')updateMode(mode==='move'?'rotate':'move')
      if(a==='q'||a==='e')rotate(0,0,(a==='e'?-1:1)*.18)
      if(a==='+'||a==='='||a==='-')targetDistance=depth(targetDistance*(a==='-'?1.14:.88))
      const [px,py]=({arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]})[a]||[0,0]
      if(px||py){
        if(adjust||mode==='move')shift(.07*px,.07*py)
        else rotate(.17*px,.17*py)
      }
    }else if(kind==='drag'&&Number.isFinite(a)&&Number.isFinite(b)){
      if(adjust||mode==='move')shift(a,b)
      else rotate(a*5.45,b*5.45)
    }else if(kind==='wheel'&&Number.isFinite(a)){
      targetDistance=depth(targetDistance*Math.exp(clamp(a*.0017,-.5,.5)))
    }
    redraw(.65)
  }
  function step(dt){
    if(!root)return false
    const now=performance.now()
    if(ending&&now>=until){done();return true}
    const k=reduced()?1:1-Math.exp(-23*dt)
    if(eye.fov!==initial&&now-started<950){targetDistance=fit();initial=eye.fov}
    t=ending?Math.min(t,clamp((until-now)/240,0,1)):Math.max(t,clamp((now-started)/340,0,1))
    approach=smootherstep(t,0,1)
    current.slerp(destination,k)
    x+=(dx-x)*k;y+=(dy-y)*k;distance+=(targetDistance-distance)*k
    const settle=Math.abs(x-dx)+Math.abs(y-dy)+Math.abs(distance-targetDistance)+current.angleTo(destination)<.00014
    if(settle){x=dx;y=dy;distance=targetDistance;current.copy(destination)}
    moving=ending||t<1||!settle
    const low=1-approach
    const rot=scratch.copy(spin(X,-.24*low)).multiply(current)
    const drop=Math.tan(eye.fov*Math.PI/360)*distance+bounds.reach+.13
    const held=targetPose(eye,bounds,rot,x+.048*low,y-drop*low,distance+.04*low)
    w.handPose={code:subject.code,key:subject.key,id:subject.id,name:subject.name,matrix:held.matrix.toArray(),center:held.p.toArray(),mode,soft,depth:distance}
    const side=eye.fov*Math.PI/360
    const displacement=x/(Math.tan(side)*distance*innerWidth/innerHeight)
    root.classList.toggle('hc-near-right',displacement>.42)
    root.classList.toggle('hc-near-left',displacement<-.44)
    const d=mm(distance)+' mm'
    if(measure.textContent!==d)measure.textContent=d
    root.dataset.steady=String(!moving)
    return moving
  }
  function open(code){
    if(root||w.plan||w.study||w.sphere?.active)return
    const list=choices(w)
    const {id,group,key}=selected()
    const first=list.byId.get(code)||eligible(w,id,group,key)[0]||list.main[0]
    if(!first)return
    items=list.main.map(o=>o.key===first.key?first:o)
    nav.stopWalk()
    if(nav.look.active)nav.look.stop()
    nav.keys.clear()
    nav.steer(0,0)
    priorFocus=document.activeElement
    quiet=false
    root=document.createElement('dialog')
    root.id='inHand'
    root.setAttribute('aria-label','Inspect an object in the room')
    root.innerHTML=`<div class="hc-surface" tabindex="0" aria-label="Rotate with the arrow keys or drag. Shift moves the object. Scroll to change depth."></div>
      <header class="hc-band"><div class="hc-name" aria-live="polite"></div><div class="hc-right">
      <button data-hold="place" title="Arrange on the worktop · J" aria-label="Set down on the worktop">${icon('PackageOpen',17)}<span>Set down</span></button>
      <button data-hold="talk" title="Ask Iris · I" aria-label="Ask Iris about the object">${iris}<span>Ask Iris</span></button>
      <button data-hold="focus" aria-pressed="${soft}" title="Soften background · F" aria-label="Soften background">${icon('Focus',16)}</button>
      <button data-hold="hide" title="Hide controls · H" aria-label="Hide controls">${icon('EyeOff',16)}</button>
      <button data-hold="close" title="Return · U or Escape">${icon('CornerDownLeft',16)} Return</button></div></header>
      <div class="hc-meter"><div class="hc-size"></div><span class="hc-note"></span></div>
      <footer><div class="hc-strip"></div><div class="hc-help">
        <div class="hc-pair"><button data-hold="rotate" title="Drag to turn">${icon('Orbit',16)} Rotate</button>
        <button data-hold="move" title="Drag to move · Space">${icon('Move',15)} Move</button></div>
        <div class="hc-hint">Drag to turn &nbsp;·&nbsp; Scroll for depth &nbsp;·&nbsp; Q E to roll</div>
        <div class="hc-pair"><button data-hold="far" aria-label="Farther" title="Farther">${icon('Minus',16)}</button>
        <button data-hold="reset" title="Reset · R" aria-label="Reset">${icon('RotateCcw',16)}</button>
        <button data-hold="near" title="Closer" aria-label="Closer">${icon('Plus',16)}</button></div>
      </div></footer>`
    document.body.append(root)
    const el=sel=>root.querySelector(sel)
    panel=el('.hc-name')
    reference=el('.hc-size')
    variable=el('.hc-note')
    strip=el('.hc-strip')
    switches=[el('[data-hold=rotate]'),el('[data-hold=move]')]
    const area=el('.hc-surface')
    const gap=()=>{
      const [a,b]=Array.from(pointers.values())
      return a&&b?Math.max(4,Math.hypot(a.x-b.x,a.y-b.y)):0
    }
    area.addEventListener('pointerdown',e=>{
      if(e.button!==0)return
      if(!e.padInput)area.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    })
    area.addEventListener('pointermove',e=>{
      const a=pointers.get(e.pointerId)
      if(!a)return
      const old=gap(),px=(e.clientX-a.x)/innerHeight,py=(e.clientY-a.y)/innerHeight
      a.x=e.clientX
      a.y=e.clientY
      if(old)gesture('wheel',Math.log(old/gap())/.0017)
      else gesture('drag',px,py,e.shiftKey)
    })
    area.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId))
    area.addEventListener('dblclick',()=>quiet?updateButtons():reset())
    area.addEventListener('wheel',e=>{e.preventDefault();gesture('wheel',e.deltaY)},{passive:false})
    root.addEventListener('keydown',e=>{
      if(e.metaKey||e.altKey||e.ctrlKey)return
      const k=e.key.toLowerCase()
      if(!allowed.has(k)||k===' '&&e.target.closest('button'))return
      e.preventDefault();e.stopPropagation()
      if(e.repeat&&['h','u','escape',' ','[',']'].includes(k))return
      gesture('key',k,null,e.shiftKey)
    })
    root.addEventListener('click',e=>{
      const cmd=e.target.closest('button')?.dataset.hold
      if(!cmd)return
      if(cmd==='place'){gesture('key','j');return}
      if(cmd==='talk'){ask('chat');return}
      if(cmd==='close')close()
      if(cmd==='hide')updateButtons()
      if(cmd==='focus')gesture('key','f')
      if(cmd==='move'||cmd==='rotate')updateMode(cmd)
      if(cmd==='reset')reset()
      if(cmd==='near'||cmd==='far')gesture('key',cmd==='near'?'+':'-')
      if(cmd.startsWith('item-'))change(Number(cmd.slice(5)))
      if(!ending)area.focus({preventScroll:true})
    })
    root.addEventListener('cancel',e=>{e.preventDefault();close()})
    root.addEventListener('close',()=>{if(root&&!root.open)done()})
    document.body.classList.add('holding')
    // Keep Iris and the camera stop button reachable during inspection.
    root.show()
    area.focus({preventScroll:true})
    change(Math.max(0,items.indexOf(first)))
  }
  window.addEventListener('keydown',e=>{
    if(!root||root.contains(e.target)||e.defaultPrevented||e.metaKey||e.altKey||e.ctrlKey||
      document.querySelector('dialog[open]:not(#inHand), #library')||
      e.target?.matches?.('input,textarea,select,[contenteditable="true"]'))return
    const k=e.key.toLowerCase()
    if(!allowed.has(k)||e.repeat&&['u','h','v','i','escape'].includes(k))return
    if(e.target.closest?.('button')&&k===' ')return
    e.preventDefault()
    gesture('key',k,null,e.shiftKey)
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&root)done()})
  return {open,step,gesture,close,done,get active(){return !!root}}
}
