// Rygel's two revisions of the same thin section. Distances are in the
// coordinate system of A, with x growing rightward and y growing downward.
// All the ruler coordinates survive resizing, zooming and moving to view B.
export const barPixels=365
export const registration=[[0,0],[2,6]]
export const rectangle=[2302,1616] // omit both stamped scale labels
export const grains=[[1008,1264],[1520,720],[448,640]]
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const validPoint=([x,y])=>x>=0&&x<rectangle[0]&&y>=0&&y<rectangle[1]
export const home=()=>({x:1151,y:808,zoom:1})
export function camera({x,y,zoom}){
  // Room for a 13 × 13 readout in the specimen area of both originals.
  return {x:clamp(x,7,rectangle[0]-7),y:clamp(y,7,rectangle[1]-7),zoom:clamp(zoom,1,10)}
}
export const fieldPixels=c=>1600/c.zoom
export const scale=(c,d)=>d/fieldPixels(c)
export const view=(c,d,[x,y])=>[d/2+(x-c.x)*scale(c,d),d/2+(y-c.y)*scale(c,d)]
export const specimen=(c,d,[u,v])=>[c.x+(u-d/2)/scale(c,d),c.y+(v-d/2)/scale(c,d)]
export function zoomAt(c,d,newZoom,[u,v],[sx,sy]=specimen(c,d,[u,v])){
  const z=clamp(newZoom,1,10), s=scale({zoom:z},d)
  return camera({x:sx-(u-d/2)/s,y:sy-(v-d/2)/s,zoom:z})
}
export function displayedScale(c,d){
  const mm=[1,.5,.25,.1,.05].find(m=>m*barPixels/fieldPixels(c)<=.255)
  return {label:mm>=1?'1 mm':mm*1000+' µm',span:mm*barPixels*scale(c,d),mm}
}
export const separation=([x,y],[tx,ty])=>Math.hypot(tx-x,ty-y)/barPixels
export function lengthText(a,b){
  const mm=separation(a,b)
  return mm<.005?'< 0.01 mm':'≈ '+mm.toFixed(2)+' mm'
}
export function meanCodes(raw){
  const channels=[0,0,0]
  for(let i=0;i<raw.length;i+=4)for(let k=0;k<3;k++)channels[k]+=raw[i+k]
  return channels.map(value=>Math.round(value/(raw.length/4)))
}
