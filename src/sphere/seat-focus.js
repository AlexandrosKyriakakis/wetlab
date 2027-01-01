import {Vector3} from 'three'
import {decodeSolids} from './solids.js'
import {direction} from './rays.js'
import {studyEyes} from './study.js'

const valid=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
export const validMark=m=>m&&Number.isInteger(m.i)&&m.i>=0&&m.i<studyEyes.length&&valid(m.at)&&m.at.every(v=>Math.abs(v)<40)
export const validRay=r=>r&&Number.isInteger(r.i)&&r.i>=0&&r.i<studyEyes.length&&valid(r.dir)&&Math.abs(1-Math.hypot(...r.dir))<.0001
let cast
async function decode(){
  if(!cast)cast=fetch('/seats/solids.bin.gz').then(async r=>{
    if(!r.ok)throw Error('Missing reading surfaces')
    return decodeSolids(new Uint8Array(await r.arrayBuffer()))
  }).catch(e=>{cast=null;throw e})
  return cast
}
// The study partition is a thin pane. The ray continues past that one
// surface only. All mouldings, handles and the opaque door still count.
export function seatHit(trace,eye,dir){
  const front=trace(eye,dir)
  if(!front?.pane)return front
  const gap=front.distance+.00005
  const step=gap/Math.hypot(...dir)
  const beyond=trace(eye.map((x,j)=>x+dir[j]*step),dir)
  if(!beyond||beyond.pane)return front
  return {...beyond,distance:beyond.distance+gap,through:front}
}
// The centre display resolves clicks. A side screen uses its own camera for
// the direction, so the physical frustum and zoom travel with the question.
export function seatFocus(root,{central,send,onPick,onError,redraw}){
  const pin=document.createElement('span')
  pin.className='rrSeatTarget'
  pin.hidden=true
  pin.setAttribute('aria-hidden','true')
  root.append(pin)
  const p=new Vector3()
  let camera,view=-1,mark=null,epoch=0
  async function projectRay(r){
    if(!validRay(r)||r.i!==view)return
    if(!central)return send({ray:r})
    const token=++epoch
    let trace
    try{trace=await decode()}catch{
      if(epoch===token)onError('Object labels are unavailable. You can still ask about the reading.')
      return
    }
    if(epoch!==token||view!==r.i)return
    const hit=seatHit(trace,studyEyes[view].eye,r.dir)
    if(!hit)return onError('No model surface here. Try a solid object inside the room.')
    mark={i:view,at:hit.point}
    const x=camera?p.fromArray(hit.point).project(camera).x:0
    onPick(hit,x>.18&&x<=1)
    redraw(.34)
  }
  function show(c,i){
    if(i!==view){epoch++;view=i}
    camera=c
    if(!mark||!c||mark.i!==i){pin.hidden=true;return}
    p.fromArray(mark.at).project(c)
    if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1){pin.hidden=true;return}
    pin.hidden=false
    pin.style.left=(50+50*p.x)+'%'
    pin.style.top=(50-50*p.y)+'%'
  }
  return {
    get dot(){return mark},
    paint:show,
    request:projectRay,
    point(u=.5,v=.5){
      if(!camera||u<0||v<0||u>1||v>1)return
      return {i:view,dir:direction(camera,u,v)}
    },
    clear(){epoch++;pin.hidden=true;mark=null;redraw(.2)},
    remark(at){if(mark){mark={i:mark.i,at};redraw(.2)}},
    receive(m){mark=validMark(m)?m:null},
    close(){epoch++;camera=null;mark=null;pin.remove()}
  }
}
