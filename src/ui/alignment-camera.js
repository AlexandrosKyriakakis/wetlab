// Calibrated to the full photographic frame. All translations are in camera
// space. Changing the fitted view never changes any part of the subject.
import {PerspectiveCamera,OrthographicCamera} from 'three'
const rad=Math.PI/180
export function alignCamera({az=0,el=0,roll=0,distance=0,span,cx=.5,cy=.5},w,h){
  if(!(w>0&&h>0&&span>0&&distance>=0)||![az,el,roll,distance,span,cx,cy].every(Number.isFinite))
    throw new RangeError('Check camera data.')
  const sw=span*w/h
  const camera=distance>0?
    new PerspectiveCamera(2*Math.atan2(span*.5,distance)/rad,w/h,Math.max(.0008,distance*.15),Math.max(12,distance+6)):
    new OrthographicCamera(-sw/2,sw/2,span/2,-span/2,.002,30)
  camera.rotation.set(-el*rad,az*rad,roll*rad,'YXZ')
  camera.position.set(0,0,distance||8).applyQuaternion(camera.quaternion)
  camera.setViewOffset(w,h,(.5-cx)*w,(.5-cy)*h,w,h)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}
