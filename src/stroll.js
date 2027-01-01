import {MathUtils} from 'three'
import {routeTo,lineClear,layoutAt,separation} from './routes.js'

const {damp,clamp,smootherstep}=MathUtils
const wrap=theta=>Math.atan2(Math.sin(theta),Math.cos(theta))
const blend=(a,b,t)=>a+wrap(b-a)*t
const turn=(angle,goal,dt,rate=1.88)=>{
  const diff=wrap(goal-angle)
  return angle+clamp(diff*(1-Math.exp(-7.3*dt)),-rate*dt,rate*dt)
}

// Move the visitor along the accessible aisles. A changing drawer or door
// can invalidate a previously clear path, so check the very next segment.
// The camera never writes to the model's object controls.
export function stroll(w,camera,station,visitor,retreat=false){
  const [[gx,gy,gz],[tx,ty,tz],fov]=station
  const p=camera.position,q=camera.rotation
  const xz=()=>[p.x,p.z]
  const start=xz(),target=[gx,gz]
  let path=routeTo(start,target,layoutAt(w))
  if(!path)return null
  let d=0,time=0,speed=0,done=false,blocked=false,traveled=0
  const settling=path.approach>.0001?.28:0
  const eye=visitor.eye/100,normal=w.eyeFov||60
  const goalHeight=Math.min(gy,eye)
  const goalFov=w.eyeFov||clamp(fov*(globalThis.innerWidth<700?1.32:1),27,79)
  const stride=visitor.walk/100
  function move(dt){
    if(done||blocked)return
    time+=dt
    if(time<settling){
      const k=smootherstep(time,0,settling),at=path.path[0]
      p.x=start[0]+(at[0]-start[0])*k
      p.z=start[1]+(at[1]-start[1])*k
      p.y=damp(p.y,eye,5,dt)
      return
    }
    const a=path.at(d),ahead=path.at(d+.54),remain=Math.max(0,path.length-d)
    const course=Math.atan2(a[0]-ahead[0],a[1]-ahead[1])
    const bearing=Math.atan2(a[0]-tx,a[1]-tz)
    const arrival=1-smootherstep(remain,0,Math.min(.895,path.length*.87+.06))
    const near=path.length<.51
    // On the short opening retreat stay facing the room, as in the film.
    const direction=near||remain<.01||(retreat&&path.path.length===2&&path.length<2)?bearing:blend(course,bearing,arrival)
    q.y=turn(q.y,direction,dt,1.94)
    const pitch=Math.atan2(ty-p.y,Math.max(.05,Math.hypot(a[0]-tx,a[1]-tz)))
    const tilt=-.119*(1-arrival)+pitch*arrival
    q.x=turn(q.x,tilt,dt,1.20)
    const uphill=eye+(goalHeight-eye)*arrival
    p.y=damp(p.y,uphill,6.8,dt)
    camera.fov=damp(camera.fov,normal+(goalFov-normal)*arrival,5.6,dt)
    camera.updateProjectionMatrix()
    if(remain<.00001){
      speed=0
      if(Math.abs(wrap(q.y-bearing))<.003&&Math.abs(q.x-tilt)<.003&&Math.abs(p.y-goalHeight)<.004&&Math.abs(camera.fov-goalFov)<.08){
        p.set(a[0],goalHeight,a[1])
        q.x=Math.atan2(ty-p.y,Math.hypot(a[0]-tx,a[1]-tz))
        q.y=bearing
        camera.fov=goalFov;camera.updateProjectionMatrix()
        done=true
      }
      return
    }
    const align=1-smootherstep(Math.abs(wrap(q.y-direction)),.27,1.22)
    const approach=Math.min(stride,Math.sqrt(Math.max(0,4.1*remain)))
    const want=approach*(.03+.97*align)*(near?.74:1)
    speed+=clamp(want-speed,-3.25*dt,2.1*dt)
    const next=Math.min(path.length,d+speed*dt)
    const b=path.at(next),blocks=layoutAt(w)
    if(!lineClear(a,b,blocks)){
      const change=routeTo(a,target,blocks)
      if(!change||change.approach>.0001){blocked=true;speed=0;return}
      d=0;path=change;speed=0
      return
    }
    p.x=b[0];p.z=b[1]
    traveled+=separation(a,b)
    d=next
  }
  return {move,get done(){return done},get blocked(){return blocked},
    get walking(){return speed>.08},get remaining(){return Math.max(0,path.length-d)},
    get distance(){return traveled},get duration(){return time}}
}
