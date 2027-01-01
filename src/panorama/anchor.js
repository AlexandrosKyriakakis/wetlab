import { PerspectiveCamera, Vector3 } from 'three'
import { project } from './projection.js'

const limit = 1.53 // same pitch range as navigation
const bounded = p => Math.max(-limit, Math.min(limit, p))
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const X = new Vector3(1,0,0), Z = new Vector3(0,0,1)

// Use the actual asymmetric frustum. The returned ray is in the neutral
// camera's axes, before any navigation rotation, including roll.
function direction(camera,x,y) {
  return new Vector3(x,y,.5).applyMatrix4(camera.projectionMatrixInverse)
    .normalize().applyQuaternion(camera.quaternion)
}

/**
 * Keep a Three.js NDC point (x right, y up) under the cursor across a
 * change of projection zoom from before to after. Supply the pre-zoom YXZ
 * pitch and roll in radians. Add the returned yaw and pitch to that pose.
 * The old yaw cancels. For a displaced eye supply hit.distance in metres
 * from the pre-zoom projected camera. Without a hit, lock the distant ray.
 * exact is false if the heading or eye geometry prevents a perfect lock.
 */
export function zoomAnchor({role='center',params,before,after,x,y,pitch,roll=0,eye,distance=Infinity}) {
  if (![before,after,x,y,pitch,roll].every(Number.isFinite) ||
      !(distance===Infinity || (Number.isFinite(distance) && distance>0)))
    throw new RangeError('Expected finite zoom, cursor and heading values and a positive hit distance.')
  const oldCamera=project(new PerspectiveCamera(),role,params,before,eye)
  if (before===after && Math.abs(pitch)<=limit) return {yaw:0,pitch:0,exact:true}
  const newCamera=project(new PerspectiveCamera(),role,params,after,eye)
  const oldRay=direction(oldCamera,x,y), newRay=direction(newCamera,x,y)

  // The displaced eye rotates around the navigation origin with the head.
  // In units of hit distance the target is e + oldRay. Solve for positive
  // intersections of e + t*newRay with the target's sphere about the origin.
  const e=oldCamera.position.clone().multiplyScalar(1/distance)
  const target=oldRay.clone().add(e)
  const b=e.dot(newRay), discriminant=b*b+1+2*e.dot(oldRay)
  const root=Math.sqrt(Math.max(0,discriminant))
  const depths=discriminant<0 ? [] : [-b+root,-b-root].filter(t=>t>0)
  const reachable=depths.length>0 && target.lengthSq()>1e-24
  if (!reachable) {
    // At extremely close range the new ray can miss the sphere entirely.
    // Preserve its bearing as for an unmeasured target.
    target.copy(oldRay)
    e.set(0,0,0)
    depths.splice(0,depths.length,1)
  }
  target.normalize().applyAxisAngle(Z,roll).applyAxisAngle(X,pitch)
  const horizontal=Math.hypot(target.x,target.z)
  let best
  for (const t of depths) {
    const v=e.clone().addScaledVector(newRay,t).normalize().applyAxisAngle(Z,roll)
    // Pitch sets the height. Yaw then aligns the horizontal components.
    // y(p) = v.y*cos(p) - v.z*sin(p) = radius*sin(p+phase).
    const radius=Math.hypot(v.y,v.z)
    const pitches=[bounded(pitch),-limit,limit]
    if (radius>1e-14) {
      const phase=Math.atan2(v.y,-v.z)
      const a=Math.asin(Math.max(-1,Math.min(1,target.y/radius)))
      pitches.push(bounded(wrap(a-phase)),bounded(wrap(Math.PI-a-phase)))
    }
    for (const p of pitches) {
      const y=v.y*Math.cos(p)-v.z*Math.sin(p)
      const z=v.y*Math.sin(p)+v.z*Math.cos(p)
      const span=Math.hypot(v.x,z)
      const yaw=Math.min(span,horizontal)<1e-14 ? 0 :
        Math.atan2(z*target.x-v.x*target.z,v.x*target.x+z*target.z)
      const miss=Math.hypot(y-target.y,span-horizontal)
      const travel=yaw*yaw+(p-pitch)**2
      // The inverse sine can give two exact headings. Prefer the smaller
      // turn to keep incremental wheel events on the same branch.
      if (!best || miss<best.miss-1e-13 || (Math.abs(miss-best.miss)<=1e-13 && travel<best.travel))
        best={yaw,pitch:p-pitch,miss,travel}
    }
  }
  return {yaw:best.yaw,pitch:best.pitch,exact:reachable && best.miss<1e-10}
}
