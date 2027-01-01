import {MathUtils,PerspectiveCamera} from 'three'
import {stroll} from '../stroll.js'
import {layoutAt,lineClear,standingPoint} from '../routes.js'
import {radius} from '../floor.js'
import {stations} from '../world.js'

const {clamp,lerp,degToRad}=MathUtils
const hz=120,eye=1.62
// Stop, seconds, lead-in, settle, and pans [start, end, optional heading].
// The first shot backs away from the island. Short lateral moves keep the
// subject in view instead of turning to face the direction of travel.
const shots=[
  ['room',    2.5,.18,.18,[[0,2.5]]],
  ['terminal',3.5,.18,.36,[[0,3.5]]],
  ['tubes',   4.5,.53,.26,[[0,3,20],[2.43,4.5]]],
  ['fridge',  6.5,.36,.32,[[0,1.96,-178],[2.14,4.32,-118],[4.63,6.5]]],
  ['balance', 4.5,.41,.27,[[0,1.8,87],[2.79,4.5]]],
  ['arm',     3.5,.44,.32,[[0,1.85,-26],[1.85,3.5]]],
  ['reader',  2.5,.18,.18,[[.16,2.5]]],
  ['water',   3.5,.32,.24,[[0,1.5,38],[1.87,3.5]]],
  ['desk',    5.5,.42,.30,[[0,2.12,181],[3.47,5.5]]]
]

// Integrate a smoothstep velocity ramp at either end of a steady move.
function progress(t,start,end,feather=.3){
  if(t<=start)return 0
  if(t>=end)return 1
  const duration=end-start,ramp=Math.min(.94,duration*feather)
  const d=Math.min(t-start,end-t),u=d/ramp
  const k=(d<ramp?ramp*u*u*u*(1-u/2):d-ramp/2)/(duration-ramp)
  return t-start<end-t?k:1-k
}

function at(samples,d){
  let i=0,j=samples.length-1
  while(j-i>1){
    const m=(i+j)>>1
    if(samples[m][2]>d)j=m
    else i=m
  }
  const a=samples[i],b=samples[j],u=(d-a[2])/(b[2]-a[2]||1)
  return [lerp(a[0],b[0],u),lerp(a[1],b[1],u)]
}

// Use the same floor route and accessible endpoints as interactive walking.
// Record it once on a private camera, then slow the moving viewpoint in bends.
function passage(c,blocks,id,seconds,lead,settle){
  const fail=()=>{throw new Error('Visitor route unavailable at '+id)}
  const [[gx,gy,gz],target,fov]=stations[id],p=c.position,trace=[[p.x,p.z,0]]
  const point=standingPoint([gx,gz],blocks)
  if(!point)fail()
  const [x,z]=point
  // Leave an extra 5 cm around corners wherever the two endpoints allow.
  const obstacles=blocks.map(([a,b,u,v])=>{
    const gap=(X,Z)=>Math.max(a-X,b-Z,X-u,Z-v)
    const m=clamp(Math.min(gap(p.x,p.z),gap(x,z))-radius-.01,0,.05)
    return [a-m,b-m,u+m,v+m]
  })
  const trip=stroll({obstacles,dynamic:[],eyeFov:fov},c,[[x,gy,z],target,fov],{walk:122,eye:162})
  if(!trip)fail()
  while(!trip.done){
    trip.move(1/60)
    if(trip.blocked||trip.duration>25)fail()
    if(trip.distance>trace.at(-1)[2])trace.push([p.x,p.z,trip.distance])
  }
  // Remove the interactive walk's sub-millimetre stopping tolerance.
  p.set(x,p.y,z)
  c.lookAt(...target)
  trace[trace.length-1]=[x,z,trip.distance]
  let cost=0
  const paced=trace.map(([x,z,d],i)=>{
    if(i){
      const a=at(trace,Math.max(0,d-.37)),b=at(trace,Math.min(trip.distance,d+.37))
      const turn=d===trip.distance?0:Math.atan2(z-a[1],x-a[0])-Math.atan2(b[1]-z,b[0]-x)
      cost+=(d-trace[i-1][2])*(1+1.25*(1-Math.cos(turn)))
    }
    return [x,z,cost]
  })
  const n=seconds*hz,width=Math.floor(hz*Math.min(lead,settle,.26)),raw=[],path=[]
  for(let i=0;i<=n;i++)raw.push(at(paced,cost*progress(i/hz,lead,seconds-settle,.38)))
  // Smooth small changes in tangent. Every interpolated camera segment is
  // checked after smoothing, including the tight turn at the island corner.
  for(let i=0;i<=n;i++){
    let x=0,z=0,total=0
    for(let j=1-width;j<width;j++){
      const k=(1-(j/width)**2)**2,a=raw[clamp(i+j,0,n)]
      x+=k*a[0];z+=k*a[1];total+=k
    }
    const a=i===0?raw[0]:i===n?raw[n]:[x/total,z/total]
    if(i&&!lineClear(path[i-1],a,blocks))fail()
    path.push(a)
  }
  return path
}

// Build once after the default room loads. The recorded layout stays fixed
// throughout the film. Sample with elapsed seconds local to this passage.
export function visitRoute(w){
  const blocks=layoutAt(w)
  // Ease the first lens move from the panorama's home field of view.
  const c=new PerspectiveCamera((w.inputCamera&&w.eyeFov)||57,16/9,.018,40)
  c.rotation.order='YXZ'
  c.position.set(1.081,eye,.997)
  c.lookAt(-.079,1.17,-.953)
  let heading=c.rotation.y
  const pose=()=>[c.position.y,c.rotation.x,c.fov]
  return shots.map(([id,seconds,lead,settle,pans])=>{
    const from=pose(),start=heading
    const path=passage(c,blocks,id,seconds,lead,settle)
    const to=pose(),turns=pans.map(([a,b,angle])=>{
      const delta=(angle===undefined?c.rotation.y:degToRad(angle))-heading
      const arc=Math.atan2(Math.sin(delta),Math.cos(delta))
      heading+=arc
      return [a,b,arc]
    })
    const middle=id==='room'||id==='reader'?null:[eye,-.119,60]
    const transition=Math.min(1.52,seconds*.46)
    function sample(t,camera){
      t=clamp(t||0,0,seconds)
      const u=t*hz,i=Math.min(Math.floor(u),path.length-2),a=path[i],b=path[i+1]
      const depart=middle?progress(t,0,transition):progress(t,0,seconds)
      const arrive=middle?progress(t,seconds-transition,seconds):0
      const value=k=>lerp(lerp(from[k],(middle||to)[k],depart),to[k],arrive)
      let yaw=start
      for(const [s,e,arc] of turns)yaw+=arc*progress(t,s,e)
      camera.position.set(lerp(a[0],b[0],u-i),value(0),lerp(a[1],b[1],u-i))
      camera.rotation.set(value(1),yaw,0,'YXZ')
      camera.fov=value(2)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      return camera
    }
    return {id,seconds,sample}
  })
}
