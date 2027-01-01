export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi))
const inset={top:{l:50,t:39,r:20,b:16},front:{l:50,t:39,r:20,b:43},right:{l:20,t:39,r:20,b:43},iso:{l:22,t:39,r:22,b:17}}
export const ports=Object.keys(inset)
export const opposite={top:'bottom',front:'rear',right:'left',iso:'iso'}
export function division({W,H,D},width,height){
  // Constrain the orthographic rows to a common scale. Keep room
  // for the isometric view even when a plane is seen on edge.
  const share=(a,b)=>clamp(a/(a+b||1),.36,.64)
  const left=clamp(Math.round(share(W,D)*(width-110)+70),width*.37,width*.64)
  const high=clamp(Math.round(share(D,H)*(height-137)+55),height*.35,height*.62)
  const pixels=Math.max(.0001,Math.min((left-70)/W,(width-left-41)/D,(high-55)/D,(height-high-83)/H))
  return {left,high,pixels}
}
export function planar(view,projection,w,h,density,move){
  const m=inset[view]
  const u=projection.spanU*1000,v=projection.spanV*1000
  const factor=Math.min(density||Infinity,(w-m.l-m.r)/(u||.001),(h-m.t-m.b)/(v||.001))
  const k=Math.max(.0001,factor)*move.scale
  const cx=(w+m.l-m.r)/2,cy=(h+m.t-m.b)/2
  const x=cx-k*move.x,y=cy-k*move.y
  const pitch=projection.pitch*1000
  return {x,y,cx,cy,u,v,px:k,w:projection.w*pitch*k,h:projection.h*pitch*k,
    screen:p=>({x:x+p.x*k,y:y+p.y*k}),
    local:p=>({x:(p.x-x)/k,y:(p.y-y)/k})}
}
export function zoomAt(el,plan,point,anchor,factor){
  const k=clamp(el.scale*factor,1,18)
  const ratio=plan.px*k/el.scale
  el.scale=k
  el.x=k===1?0:clamp(point.x-(anchor.x-plan.cx)/ratio,-plan.u*.51,plan.u*.51)
  el.y=k===1?0:clamp(point.y-(anchor.y-plan.cy)/ratio,-plan.v*.51,plan.v*.51)
}
export function orthogonal(a,b){
  return Math.abs(a.x-b.x)>=Math.abs(a.y-b.y)?{x:b.x,y:a.y}:{x:a.x,y:b.y}
}
export function projected(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
export function distanceText(mm){
  return mm>=1000?(mm/1000).toFixed(4)+' m':mm.toFixed(2)+' mm'
}
export function newPose(){return {x:0,y:0,scale:1}}
export function sampleWithin(p,frame){
  return {x:clamp(p.x,-frame.u*.5,frame.u*.5),y:clamp(p.y,-frame.v*.5,frame.v*.5)}
}
