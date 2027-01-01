import {Vector3,Box3,Matrix4} from 'three'

// Orthographic projection keeps a component at the same relative size
// when it slides towards the viewer. Reframe the union of visible groups,
// using the side of the window reserved for the object, not the sidebar.
const vec=()=>new Vector3()
export function cameraFrame(parts,view,width,height,focus=null){
  const front=view.clone().normalize(),right=new Vector3(front.z,0,-front.x)
  if(right.lengthSq()<1e-14)right.set(1,0,0)
  right.normalize()
  const up=vec().crossVectors(front,right).normalize()
  right.crossVectors(up,front)
  const corner=vec(),projected=vec(),box=new Box3()
  for(const p of parts){
    if(!p.group.visible||focus&&focus!==p)continue
    for(const x of [p.box.min.x,p.box.max.x])
    for(const y of [p.box.min.y,p.box.max.y])
    for(const z of [p.box.min.z,p.box.max.z]){
      corner.set(x,y,z).add(p.group.position)
      box.expandByPoint(projected.set(corner.dot(right),corner.dot(up),corner.dot(front)))
    }
  }
  if(box.isEmpty())return
  const mid=box.getCenter(vec()),span=box.getSize(vec())
  const basis=new Matrix4().makeBasis(right,up,front)
  const target=right.multiplyScalar(mid.x).addScaledVector(up,mid.y).addScaledVector(front,mid.z)
  const pitch=1.09*Math.max(span.x/Math.max(1,width),span.y/Math.max(1,height),1e-7)
  return {target,pitch,span,basis}
}

export function projectFrame(camera,view,frame,rect,w,h,distance){
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2
  const halfW=frame.pitch*w/2,halfH=frame.pitch*h/2
  Object.assign(camera,{left:-halfW,right:halfW,bottom:-halfH,top:halfH,near:distance*.005,far:distance*3})
  camera.setViewOffset(w,h,w/2-x,h/2-y,w,h)
  camera.position.copy(frame.target).addScaledVector(view,distance)
  // A vertical lookAt would tilt the camera to resolve a parallel up axis.
  // Reuse the exact orthonormal basis that framed the visible bounds.
  camera.quaternion.setFromRotationMatrix(frame.basis)
  camera.updateMatrixWorld(true)
}
