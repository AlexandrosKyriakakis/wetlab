import {Vector3,Quaternion,MathUtils} from 'three'
import {overlaps} from './floor.js'

const {clamp}=MathUtils
const unit=n=>clamp(n,0,1)
const vector=()=>new Vector3()
const samples=64

// A grip owns one degree of freedom on a visible part. Its value is
// physical displacement, never the animation clock of a click.
export function gripSet(actions,dynamic,changed){
  const handles=new Map(),objects=new WeakMap(),rails=[]
  let moved=false,active=null,last=null
  function register(key,spec){
    if(handles.has(key)||objects.has(spec.object))throw Error('Duplicate grip '+key)
    const handle={key,...spec}
    if(key.startsWith('blind-'))rails.push(spec.object)
    handles.set(key,handle)
    objects.set(handle.object,handle)
  }
  function at(hit){
    for(let o=hit?.object;o;o=o.parent){
      const h=objects.get(o)
      if(h)return h.enabled?.()===false?null:h
    }
    return null
  }
  // A 16 mm blind rail can project to fewer than two CSS pixels.
  // Search vertically for the nearest real rail surface. Do not select a
  // rail beyond a nearer wall, and keep the original ray for the ruler.
  function railHit(ray,lens,x,y,width,height,limit){
    if(!rails.length)return
    for(const dy of [1,-1,2,-2,3,-3,4,-4,5,-5]){
      ray.setFromCamera({x:x/width*2-1,y:1-(y+dy)/height*2},lens)
      const hits=ray.intersectObjects(rails,true)
      if(hits.length&&hits[0].distance<limit+.055)return hits[0]
    }
  }
  function pose(key,value){
    const h=handles.get(key)
    if(!h||!Number.isFinite(value))return
    const label=h.set(unit(value))
    const action=actions.get(h.id)?.[0]
    if(label&&action)action.label=label
    h.object.updateWorldMatrix(true,true)
    moved=true
    changed?.(h.id,label)
  }
  function overlapAt(eye){
    if(!eye)return 0
    let deepest=0
    for(const bounds of dynamic)for(const rect of bounds()){
      if(!overlaps(rect,eye.x,eye.z))continue
      const {x,z}=eye
      const d=Math.min(x-rect[0],z-rect[1],rect[2]-x,rect[3]-z)
      deepest=Math.max(deepest,1+d)
    }
    return deepest
  }
  // The center owns all input, even when a gesture begins on a side panel.
  // Test the same swept door and drawer rectangles as walking. Someone
  // already inside a bound can move the part away without getting trapped.
  function move(h,target,eye){
    let value=h.read(),previous=overlapAt(eye)
    const diff=unit(target)-value,origin=value
    const n=Math.max(1,Math.ceil(Math.abs(diff*h.travel)/(h.kind==='hinge'?.024:.012)))
    for(let i=1;i<=n;i++){
      const t=origin+diff*i/n
      pose(h.key,t)
      const now=overlapAt(eye)
      if(now>previous+.000001){
        pose(h.key,value)
        return true
      }
      value=t
      previous=now
    }
    return false
  }
  function accept(owner,key,phase,value,eye){
    const grip=handles.get(key)
    if(!grip||!Number.isFinite(value))return
    if(phase==='start'){
      if(active||grip.enabled?.()===false)return
      active={owner,key,from:grip.read()}
      pose(key,active.from)
    }
    if(!active||active.owner!==owner||active.key!==key)return
    let blocked=false
    if(phase==='move')blocked=move(grip,value,eye)
    if(phase==='cancel')pose(key,active.from)
    const final=phase==='end'||phase==='cancel'
    const result={key,value:grip.read(),blocked,final}
    last=result
    if(final)active=null
    api.notify?.(result)
    return result
  }
  function release(owner){
    if(active?.owner===owner)accept(owner,active.key,'end',0)
  }
  const api={handles,register,at,railHit,accept,release,pose,
    get active(){return active},
    get preview(){return active?last:null},
    consume(){const dirty=moved;moved=false;return dirty}}
  return api
}

// Express the contact point in the actual hinge or runner's local frame.
// Use the original ray intersection, including the distance of the hand
// from the pivot, so a short handle and a long handle feel different.
export function gripPoint(grip,point){
  const {object,axis,kind,travel}=grip
  object.updateWorldMatrix(true,false)
  const origin=object.getWorldPosition(vector()),initial=grip.read()
  if(kind==='hinge'){
    const offset=point.clone().sub(origin)
    const direction=vector()
    direction[axis]=1
    direction.applyQuaternion(object.getWorldQuaternion(new Quaternion())).normalize()
    return t=>offset.clone().applyAxisAngle(direction,(t-initial)*travel).add(origin)
  }
  const distance=vector()
  distance[axis]=travel
  if(object.parent)distance.applyMatrix4(object.parent.matrixWorld).sub(vector().setFromMatrixPosition(object.parent.matrixWorld))
  return t=>point.clone().addScaledVector(distance,t-initial)
}

export function gripGuide(grip,point,camera,width,height){
  const project=gripPoint(grip,point),initial=grip.read()
  const sample=t=>{
    const v=project(t).project(camera)
    return {x:(1+v.x)*width/2,y:(1-v.y)*height/2,z:v.z}
  }
  const start=sample(initial)
  const arc=Array.from({length:samples+1},(_,i)=>sample(i/samples))
  function interpolate(t,path){
    const s=unit(t)*samples,i=Math.min(samples-1,Math.floor(s)),p=path[i],q=path[i+1]
    return {x:p.x+(q.x-p.x)*(s-i),y:p.y+(q.y-p.y)*(s-i)}
  }
  let length=0,shortest=Infinity
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  for(let i=1;i<=samples;i++){
    length+=gap(arc[i-1],arc[i])
    if(i%8===0)shortest=Math.min(shortest,gap(arc[i-8],arc[i]))
  }
  const out=arc.some(p=>!(p.x>3&&p.x<width-3&&p.y>3&&p.y<height-3&&p.z>=-1&&p.z<=1))
  // A motion pointing directly at the eye can project to one pixel, or
  // fold back onto itself. In that case show an adjacent vertical slider.
  const rail=out||length<Math.min(105,height*.18)||shortest<5||gap(arc[0],arc[samples])<.52*length
  let up=grip.kind==='slide'&&grip.axis==='y'&&grip.travel>0
  const available=rise=>{
    const f=rise?1-initial:initial
    return Math.min(f>0?(start.y-20)/f:Infinity,f<1?(height-20-start.y)/(1-f):Infinity)
  }
  if(rail&&grip.axis!=='y'&&available(up)<90&&available(!up)>110)up=!up
  const run=Math.min(260,Math.max(56,Math.min(height*.42,available(up))),height*.75)
  const x=clamp(start.x+(start.x<width*.70?32:-32),16,width-16)
  const top=clamp(start.y-(up?1-initial:initial)*run,20,height-20-run)
  const path=rail?arc.map((_,i)=>({x,y:top+run*(up?1-i/samples:i/samples)})):arc
  let last=initial
  function read(x,y){
    if(rail)return (last=unit(up?1-(y-top)/run:(y-top)/run))
    let error=Infinity,result=last
    for(let i=0;i<samples;i++){
      const a=path[i],b=path[i+1],dx=b.x-a.x,dy=b.y-a.y
      const f=unit(((x-a.x)*dx+(y-a.y)*dy)/Math.max(1e-10,dx*dx+dy*dy))
      const t=(i+f)/samples
      const cost=(a.x+f*dx-x)**2+(a.y+f*dy-y)**2+.02*(t-last)**2
      if(cost<error){error=cost;result=t}
    }
    return (last=result)
  }
  return {path,rail,start,initial,up,read,at:t=>interpolate(t,path)}
}
