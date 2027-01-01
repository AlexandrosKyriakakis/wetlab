// Numerical checks of the virtual cameras with a synthetic, empty aisle.
import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3,MathUtils} from 'three'
import {navigation} from '../src/navigation.js'
import {deskLayout,centerHeight,coverage} from '../src/panorama/projection.js'
import {stations} from '../src/world.js'
import {visitCamera} from '../src/visit/camera.js'
import {programme,visitAt,visitSeconds} from '../src/visit/program.js'
import {livePosition,reconcileVisit,replayClock} from '../src/visit/replay.js'

const dt=1/60
const nominal=2*MathUtils.radToDeg(Math.atan2(centerHeight/2,deskLayout.distance))
const tiny=(x,y,tolerance=1e-7)=>assert.ok(Math.abs(x-y)<tolerance,x+' differs from '+y)
function setup({pano=true,calm=false}={}){
  const listeners={}
  const el={style:{},addEventListener(k,fn){(listeners[k]??=[]).push(fn)},append(){},dataset:{},querySelector:()=>el,classList:{add(){},remove(){}}}
  globalThis.document={...el,body:el,createElement:()=>el}
  globalThis.window=el
  globalThis.matchMedia=()=>({matches:calm})
  globalThis.innerWidth=2560
  globalThis.innerHeight=1440
  Object.defineProperty(globalThis,'localStorage',{value:{getItem(){return null}},configurable:true})
  const filter=new Vector3(.35,1.05,-.20)
  const w={camera:new PerspectiveCamera(57,16/9,.018,40),obstacles:[],dynamic:[],grips:{consume:()=>false},exhibits:new Map([['filter',[{position:filter}]]])}
  if(pano){w.inputCamera=w.camera.clone();w.eyeFov=nominal}
  const c=w.inputCamera||w.camera,nav=navigation(w,el,{})
  nav.home(true)
  nav.tick(dt)
  const key=(key,type='keydown')=>listeners[type].forEach(fn=>fn({key,target:{tagName:'BODY'},preventDefault(){}}))
  return {c,w,nav,el,key,filter}
}

test('a late synchronisation cannot cross a cut twice, replay can seek through it',()=>{
  const clock=replayClock()
  for(const {at} of programme.slice(1)){
    // The most recent paint was 3 ms inside this scene. The report is
    // 48 ms late and the next animation-frame timestamp predates receipt.
    const t=reconcileVisit(at+.003,at+.020,at-.028)
    tiny(t,at+.003)
    assert.equal(visitAt(livePosition(t,2000,1991)),visitAt(at))
    tiny(livePosition(t,2000,2020),t+.020)
    clock.seek(at-.028,2000,false)
    assert.notEqual(visitAt(clock.at(2100)),visitAt(at))
  }
  assert.equal(livePosition(visitSeconds-1,0,2000),visitSeconds)
  tiny(reconcileVisit(12.0,12.1,12.18),12.18)
  tiny(reconcileVisit(12.0,12.1,12.02),12.065)
})

test('the first visit starts at the desk lens and returns the same camera',()=>{
  tiny(nominal,33.93904165)
  tiny(coverage(deskLayout,1).horizontal,152.73207079)
  for(const pano of [true,false]){
    const {w,c}=setup({pano})
    const camera=visitCamera(w),initial=c.clone()
    assert.equal(camera.smooth,true)
    camera.paint(visitAt(0),0)
    tiny(c.fov,initial.fov)
    tiny(c.position.distanceTo(initial.position),0)
    tiny(c.quaternion.angleTo(initial.quaternion),0)
    const arrival=programme[0].move
    camera.paint(visitAt(arrival),arrival)
    tiny(c.fov,stations.room[2])
    camera.restore()
    tiny(c.fov,initial.fov)
    tiny(c.position.distanceTo(initial.position),0)
    tiny(c.quaternion.angleTo(initial.quaternion),0)
  }
})

test('the short opening walk keeps the subject in view during the retreat',()=>{
  const {c,nav}=setup()
  let arc=0,n=0,done
  assert.equal(nav.go('room',()=>{},r=>done=r),'')
  while(nav.onFoot&&n++<300){
    const before=c.quaternion.clone()
    nav.tick(dt)
    arc+=MathUtils.radToDeg(c.quaternion.angleTo(before))
  }
  assert.equal(done,'arrived')
  assert.ok(arc>15&&arc<22,'total angle '+arc)
  tiny(c.position.distanceTo(new Vector3(...stations.room[0])),0,.002)
})

test('turning in place at an inspection point keeps the eye level until movement or posture input',()=>{
  const {c,nav,key}=setup()
  for(const id of ['tubes','reader','spectrum','desk','microscope']){
    for(const turn of ['drag','ArrowRight']){
      nav.focus(id,true);nav.tick(dt)
      const eye=c.position.clone()
      if(turn==='drag')nav.remoteLook(1,0)
      else key(turn)
      for(let i=0;i<65;i++)nav.tick(dt)
      if(turn!=='drag')key(turn,'keyup')
      tiny(c.position.distanceTo(eye),0)
    }
  }
  nav.focus('tubes',true);nav.remoteLook(1,0)
  key('w');nav.tick(dt);key('w','keyup')
  assert.ok(c.position.y>stations.tubes[0][1])
  nav.focus('tubes',true);nav.remoteLook(1,0);nav.level('c');nav.tick(dt)
  assert.ok(c.position.y<stations.tubes[0][1])
})

test('a wide turn is dimmed on both sides of a cut and honours reduced motion',()=>{
  const {c,nav,el}=setup()
  for(const hz of [11,15,24,30,48,60,90,120])for(const phase of [.02,.2,.44,.6,.9,1]){
    const delta=Math.min(.09,1/hz)
    nav.focus('room',true);nav.tick(delta);nav.focus('terminal')
    let swaps=0
    for(let k=0;k<=hz*.75;k++){
      const q=c.quaternion.clone(),opacity=+el.style.opacity||1
      nav.tick(delta*(k?1:phase))
      if(q.angleTo(c.quaternion)>2){
        swaps++
        assert.ok(Math.max(opacity,+el.style.opacity||1)<=.04)
      }
    }
    assert.equal(swaps,1)
    assert.equal(el.style.opacity,'')
  }
  const calm=setup({calm:true})
  calm.nav.focus('room');calm.nav.focus('terminal')
  assert.deepEqual(calm.c.position.toArray(),stations.terminal[0])
  assert.ok(!calm.el.style.opacity)
})

test('focus meets a moving visual marker at its current position',()=>{
  for(const origin of ['arm','desk']){
    const {c,nav,filter}=setup()
    nav.focus(origin,true);nav.tick(dt);nav.focus('filter')
    for(let k=1;k<=44;k++){
      filter.x+=.2*dt;nav.tick(dt)
      if(k>=38){
        tiny(c.position.x-filter.x,.24)
        tiny(c.position.y-filter.y,.176)
        tiny(c.position.z-filter.z,.33)
      }
    }
  }
})
