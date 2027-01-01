// Interior wall faces and nominal worktop bounds from rooms-14. Furniture
// and animated doors add their own swept collision rectangles.
export const bounds=[-2.904,-4.091,2.925,4.299]
export const fixed=[
 [-2.904,-4.091,2.925,-3.324],[-2.904,-3.324,-2.145,2.106],[2.149,-1.755,2.925,2.743],
 [1.933,-3.255,2.843,-1.816],
 [-.676,-3.324,.758,.667],[2.171,2.873,2.925,4.299],
 [1.3245,3.401,1.9215,4.100],[.291,3.398,1.041,4.148],
 [-2.904,2.106,-2.045,2.34],[-.927,2.106,.113,2.34],[-.004,2.34,.113,4.299],
 [-2.894,2.346,-2.327,4.293]
]
export const radius=.177
// The floor-level collision model uses the actual openings between
// supports. The stainless spine, kick rails, rolling cabinets and stool
// bases still block the visitor. All intervals are world X/Z in metres.
const bays=[
  // West run. Between the two cantilever frames at z −.431 and +.890.
  {index:1,direction:1,back:-2.801,a:-.407,b:.865},
  // The microscope stand has rails at z −3.2175 and −1.8535.
  {index:3,direction:-1,back:2.672,a:-3.183,b:-1.889},
  // Keep the drawers and the cable tray behind the review desk solid.
  {index:11,direction:1,back:-2.777,a:2.991,b:4.181}
]
function split(rect,bay){
  if(!bay)return [rect]
  const [x0,z0,x1,z1]=rect
  const {direction,back,a,b}=bay
  return [[x0,z0,x1,a],[x0,b,x1,z1],
    direction===1?[x0,a,back,b]:[back,a,x1,b]]
}
export const crawlFootprints=fixed.flatMap((f,i)=>split(f,bays.find(b=>b.index===i)))
export function overlaps(rect,x,z,r=radius){
  return x>rect[0]-r+1e-5&&x<rect[2]+r-1e-5&&z>rect[1]-r+1e-5&&z<rect[3]+r-1e-5
}
export function underWorktop(x,z){
  return bays.some(b=>overlaps(fixed[b.index],x,z))
}
