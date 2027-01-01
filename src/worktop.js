// Distances here are in millimetres. U grows to the right as seen from
// the aisle. V grows toward the visitor. The modeled support is at 900 mm.
// Both patches are inside single, continuous top panels.
export const surfaces=[
  {name:'East',x:2.415,z:.760,y:.9,axis:1,width:740,depth:410},
  {name:'West',x:-2.405,z:-2.30,y:.9,axis:-1,width:620,depth:410}
]
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const gap=2
export const toWorld=({side,u,v},h=0)=>{
  const t=surfaces[side]
  return [t.x-t.axis*v*.001,t.y+h*.001,t.z+t.axis*u*.001]
}
export const onTop=(side,x,z)=>{
  const t=surfaces[side]
  return {u:(z-t.z)*t.axis*1000,v:(t.x-x)*t.axis*1000}
}
export const radians=a=>a*Math.PI/180
export const turned=a=>((a+180)%360+360)%360-180
export function boxAxes({a}){
  const c=Math.cos(radians(a)),s=Math.sin(radians(a))
  return [[c,-s],[s,c]]
}
const dot=([u,v],[p,q])=>u*p+v*q
const halfSpan=(o,axes,n)=>o.r||Math.abs(dot(axes[0],n))*o.w/2+Math.abs(dot(axes[1],n))*o.d/2
export function halfSize(o){
  if(o.r)return [o.r,o.r]
  const axes=boxAxes(o)
  return [halfSpan(o,axes,[1,0]),halfSpan(o,axes,[0,1])]
}
export function supported(o){
  const {width,depth}=surfaces[o.side]
  const [x,z]=halfSize(o)
  return Math.abs(o.u)+x<=width/2-gap+1e-8&&Math.abs(o.v)+z<=depth/2-gap+1e-8
}
function discHitsBox(c,b){
  const d=[c.u-b.u,c.v-b.v]
  const [x,y]=boxAxes(b)
  return Math.hypot(Math.max(0,Math.abs(dot(x,d))-b.w/2),Math.max(0,Math.abs(dot(y,d))-b.d/2))<c.r+gap
}
export function touches(o,p){
  if(o.side!==p.side)return false
  if(o.r&&p.r)return Math.hypot(o.u-p.u,o.v-p.v)<o.r+p.r+gap
  if(o.r||p.r)return o.r?discHitsBox(o,p):discHitsBox(p,o)
  // Separating-axis test on all four orthogonal edge directions.
  const a=boxAxes(o),b=boxAxes(p),d=[o.u-p.u,o.v-p.v]
  return [...a,...b].every(n=>Math.abs(dot(n,d))<halfSpan(o,a,n)+halfSpan(p,b,n)+gap)
}
export const fits=(o,placed)=>supported(o)&&!placed.some(p=>p.code!==o.code&&touches(o,p))
function limit(o){
  const t=surfaces[o.side]
  const [x,z]=halfSize(o)
  const U=t.width/2-gap-x,V=t.depth/2-gap-z
  return {...o,u:clamp(o.u,-U,U),v:clamp(o.v,-V,V)}
}
export function firstSpace(o,placed){
  // Favour a clear central view. Search in expanding rings so a new exhibit
  // lands close to the other pieces, facing the visitor. No stacks.
  const t=surfaces[o.side]
  for(const a of o.r||o.d===o.w?[0]:[0,90]){
    const [x,z]=halfSize({...o,a})
    const w=Math.floor(t.width/2-gap-x),d=Math.floor(t.depth/2-gap-z)
    if(w<0||d<0)continue
    for(let n=0;n<=Math.max(w,d)+4;n+=4){
      for(let j=0;j<=n*2;j+=4){
        const k=(j%8===0?1:-1)*Math.ceil(j/8)*4
        for(const [u,v] of [[-n,k],[n,k],[k,-n],[k,n]]){
          if(Math.abs(u)>w+3||Math.abs(v)>d+3)continue
          const p={...o,u:clamp(u,-w,w)||0,v:clamp(v,-d,d)||0,a}
          if(fits(p,placed))return p
        }
      }
    }
  }
  return null
}
// A large pointer delta must not let one item tunnel through another.
// Bound the swept path of any vertex per test to less than the air gap.
// Slide along the free axis at a contact instead of jumping to the far side.
export function slide(o,placed,u,v,a=o.a){
  if(![u,v,a].every(Number.isFinite))return o
  const du=clamp(u-o.u,-1200,1200),dv=clamp(v-o.v,-1200,1200),da=turned(a-o.a)
  const radius=o.r?0:Math.hypot(o.w,o.d)/2
  const steps=Math.max(1,Math.ceil((Math.hypot(du,dv)+Math.abs(radians(da))*radius)/1.07))
  let p=o
  for(let i=1;i<=steps;i++){
    const q={...p,u:o.u+du*i/steps,v:o.v+dv*i/steps,a:turned(o.a+da*i/steps)}
    const target=limit(q)
    // Keep attempted moves incremental when one axis was previously blocked.
    const delta=1.08
    target.u=p.u+clamp(target.u-p.u,-delta,delta)
    target.v=p.v+clamp(target.v-p.v,-delta,delta)
    if(fits(target,placed)){p=target;continue}
    if(da)break
    for(const axis of ['u','v']){
      const aligned={...p,[axis]:target[axis]}
      if(fits(aligned,placed))p=aligned
    }
  }
  return p
}
