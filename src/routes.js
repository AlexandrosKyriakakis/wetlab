// Plan a route for the virtual visitor only, in the floor plan's XZ plane.
// Edges are tested against the same expanded rectangles as manual walking.
import {fixed,bounds,radius,overlaps} from './floor.js'
export const separation=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const plus=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]
export const layoutAt=w=>[...fixed,...w.obstacles,...w.dynamic.flatMap(f=>f())]
const fits=([x,z])=>x>=bounds[0]+radius&&z>=bounds[1]+radius&&x<=bounds[2]-radius&&z<=bounds[3]-radius
export function clear(a,blocks){
  return fits(a)&&!blocks.some(b=>overlaps(b,a[0],a[1]))
}
function passes(a,b,block){
  const r=radius-.00001
  let enter=0,exit=1
  for(let i=0;i<2;i++){
    const dx=b[i]-a[i],lo=block[i]-r,hi=block[i+2]+r
    if(Math.abs(dx)<1e-10){
      if(a[i]<=lo||a[i]>=hi)return true
    }else{
      const k=(lo-a[i])/dx,u=(hi-a[i])/dx
      enter=Math.max(enter,Math.min(k,u))
      exit=Math.min(exit,Math.max(k,u))
      if(enter>=exit)return true
    }
  }
  return false
}
export function lineClear(a,b,blocks){
  return fits(a)&&fits(b)&&blocks.every(r=>passes(a,b,r))
}
function offsetCorners(r,m){
  const x0=r[0]-m-radius,z0=r[1]-m-radius,x1=r[2]+m+radius,z1=r[3]+m+radius
  return [[x0,z0],[x1,z0],[x0,z1],[x1,z1]]
}
export function standingPoint(p,blocks,max=.81){
  if(clear(p,blocks))return [...p]
  const [x,z]=p
  if(![x,z].every(Number.isFinite))return null
  let best=max,result=null
  // Some inspection cameras sit over a worktop. Find the closest accessible
  // point beside it, taking the edge of nearby stools into account.
  const offer=a=>{
    const len=separation(p,a)
    if(len>=best||!clear(a,blocks))return
    best=len;result=a
  }
  for(const block of blocks){
    for(const a of offsetCorners(block,.012)){
      offer(a);offer([x,a[1]]);offer([a[0],z])
    }
  }
  for(let i=0;i<48;i++){
    const dx=Math.cos(i*Math.PI/24),dz=Math.sin(i*Math.PI/24)
    for(let d=.024;d<best;d+=.024)offer([x+dx*d,z+dz*d])
  }
  return result
}
function shortest(a,b,blocks,margin){
  const points=[a,b]
  for(const obstacle of blocks)for(const p of offsetCorners(obstacle,margin)){
    if(clear(p,blocks)&&!points.some(r=>separation(p,r)<.001))points.push(p)
  }
  const n=points.length,dist=Array(n).fill(Infinity),via=Array(n).fill(-1),seen=new Set()
  dist[0]=0
  for(let k=0;k<n;k++){
    let j=-1,best=Infinity
    for(let i=0;i<n;i++)if(!seen.has(i)&&dist[i]<best){best=dist[i];j=i}
    if(j===-1)break
    if(j===1){
      const path=[]
      for(let i=1;i!==-1;i=via[i])path.unshift(points[i])
      return path
    }
    seen.add(j)
    for(let i=1;i<n;i++){
      if(seen.has(i))continue
      const len=dist[j]+separation(points[i],points[j])
      if(len<dist[i]&&lineClear(points[j],points[i],blocks)){
        dist[i]=len
        via[i]=j
      }
    }
  }
  return null
}
function roundCorners(path,blocks){
  const out=[path[0]]
  for(let i=1;i<path.length-1;i++){
    const a=path[i-1],b=path[i],c=path[i+1]
    const ab=separation(a,b),bc=separation(b,c)
    let span=Math.min(.48,ab*.43,bc*.43),ok=false
    while(span>.009&&!ok){
      const start=plus(b,a,span/ab),end=plus(b,c,span/bc),trial=[start]
      for(let k=1;k<=12;k++)trial.push(plus(plus(start,b,k/12),plus(b,end,k/12),k/12))
      ok=trial.slice(1).every((p,j)=>lineClear(trial[j],p,blocks))
      if(ok)out.push(...trial)
      span*=.55
    }
    if(!ok)out.push(b)
  }
  out.push(path.at(-1))
  return out
}
export function routeTo(from,to,blocks){
  const a=standingPoint(from,blocks),b=standingPoint(to,blocks)
  if(!a||!b)return null
  let simple=lineClear(a,b,blocks)?[a,b]:null
  for(const margin of [.135,.055,.008,.001]){
    if(simple)break
    simple=shortest(a,b,blocks,margin)
  }
  if(!simple)return null
  const path=roundCorners(simple,blocks)
  let length=0
  const distances=path.map((p,i)=>{
    if(i)length+=separation(path[i-1],p)
    return length
  })
  function at(d){
    if(d<=0)return path[0]
    if(d>=length)return path.at(-1)
    let lo=0,hi=distances.length-1
    while(hi-lo>1){
      const mid=(hi+lo)>>1
      if(distances[mid]>=d)hi=mid
      else lo=mid
    }
    return plus(path[lo],path[hi],(d-distances[lo])/(distances[hi]-distances[lo]))
  }
  return {path,at,length,distances,approach:separation(a,from)}
}
