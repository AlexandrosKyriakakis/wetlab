// All ray points are in the packed scene's world coordinates, in metres.
// The four calibrated screens have different frusta, including a lower one
// tilted towards the same viewer. Use the actual matrices for each.
import {Vector3,Vector4,Matrix4} from 'three'
export function direction(c,u,v){
  return new Vector3(u*2-1,1-v*2,.5).unproject(c).sub(c.position).normalize().toArray()
}
export function lengths(a,b){
  const [x,y,z]=b.map((v,i)=>v-a[i])
  return {length:Math.hypot(x,y,z),height:Math.abs(y),horizontal:Math.hypot(x,z)}
}
export function screenLine(c,pts,w,h){
  const transform=new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  const clip=pts.map(p=>new Vector4(...p,1).applyMatrix4(transform))
  const place=p=>[(p.x/p.w+1)*w*.5,(1-p.y/p.w)*h*.5]
  const points=clip.map(p=>(p.w>0&&Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=p.w)?place(p):null)
  if(pts.length<2)return {points}
  // Clip before dividing by w. This preserves a segment joining endpoints
  // on different displays even if one of them lies behind this display.
  let start=0,end=1
  const [a,b]=clip
  for(const k of ['x','y','z'])for(const sign of [-1,1]){
    const p=a.w+sign*a[k],q=b.w+sign*b[k]
    if(p<0&&q<0)return {points}
    if(p<0)start=Math.max(start,p/(p-q))
    if(q<0)end=Math.min(end,p/(p-q))
  }
  if(start>=end)return {points}
  return {points,line:[start,end].map(t=>place(a.clone().lerp(b,t)))}
}
