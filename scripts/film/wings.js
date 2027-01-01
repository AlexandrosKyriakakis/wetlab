// A film cut can change the angle of view. Apply its focal transform to
// the whole measured desk, not just the centre monitor. This preserves
// straight sightlines across a hinge from the selected seat.
import {deskLayout,centerHeight} from '../../src/panorama/projection.js'
import {Matrix4,Quaternion} from 'three'

export const screenWidth=596.736
export function wingPlane(projection,side,desk=deskLayout){
  if(![-1,1].includes(side))throw RangeError('Expected a side display')
  const e=projection.elements,d=desk.distance
  const A=(side<0?desk.fold:(desk.rightFold??desk.fold))*Math.PI/180
  const c=Math.cos(A),s=Math.sin(A)
  const w=screenWidth,h=centerHeight
  const zoom=h*.5*e[5]/d,dx=w*.5*e[8]/d,dy=h*.5*e[9]/d
  if(!(zoom>0&&d>0&&Math.abs(e[0]*w-e[5]*h)<.00001))throw RangeError('Unexpected film gate')
  // General central projection of the folded plane. A displaced aperture
  // gives a small vertical shear. Retaining it matters for fine edges.
  const tx=c-side*s*dx,ty=-side*s*dy,tz=side*s*zoom
  const length=Math.hypot(tx,tz)
  const turn=Math.atan2(tz,tx),cs=tx/length,sn=tz/length
  const z=d-s*w*.5
  const xmid=side*(w*.5+desk.gap+w*.5*c)+z*dx
  const ymid=z*dy
  const zmid=-z*zoom
  const depth=xmid*sn-zmid*cs,mid=xmid*cs+zmid*sn
  if(!(depth>0))throw RangeError('Eye behind display')
  return {depth,mid,vertical:ymid,shear:ty/length,turn,width:w*length,height:h}
}
export function wing(camera,side,desk=deskLayout){
  const p=wingPlane(camera.projectionMatrix,side,desk)
  camera.rotateY(-p.turn)
  const e=camera.projectionMatrix.elements
  e[0]=2*p.depth/p.width
  e[1]=-2*p.depth*p.shear/p.height
  e[5]=2*p.depth/p.height
  e[8]=2*p.mid/p.width
  e[9]=2*(p.vertical-p.shear*p.mid)/p.height
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld()
}
export function wingCamera(camera,display){
  const side=display==='left'?-1:display==='right'?1:0
  if(!side)throw RangeError('Unknown wing')
  const q=new Quaternion(),proj=new Matrix4(),inv=new Matrix4()
  return draw=>{
    q.copy(camera.quaternion)
    proj.copy(camera.projectionMatrix)
    inv.copy(camera.projectionMatrixInverse)
    try{
      wing(camera,side)
      draw()
    }finally{
      camera.quaternion.copy(q)
      camera.projectionMatrix.copy(proj)
      camera.projectionMatrixInverse.copy(inv)
      camera.updateMatrixWorld()
    }
  }
}

// A flat chart covers the centre screen. Keep the room in peripheral vision
// at the last real eye position. The camera cannot wander under a chart.
export function frameFor(i,f,time,plan,charts){
  if(!charts.includes(plan[i][1]))return {i,f,time,dim:false}
  let previous=i-1
  while(previous>=0&&charts.includes(plan[previous][1]))previous--
  if(previous<0)throw Error('No room view before the chart')
  return {i:previous,f:1,time:plan[previous+1][0]-1/60,dim:true}
}
export function shadeRoom(context){
  context.fillStyle='rgba(4,15,21,.64)'
  context.fillRect(0,0,1920,1080)
}
