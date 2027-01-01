// Offline rendering only. World units are metres. The 16:9 gate is cropped
// from a 36 mm wide sensor. Keep each physical lens sample parallel to the
// optical axis. An off-axis projection makes the focus plane invariant.
import {Matrix4,Vector3} from 'three'

const gate=.036/(16/9)
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a))
export const apertureCounts=[1,4,8,12,16,24,32]

// One set for the entire film. Each pair has zero mean time and zero mean
// displacement on the imaging plane and aperture. Each time stratum has
// exactly one sample. Scrambling the other axes decouples them from time.
export function rays(n){
  if(!apertureCounts.includes(n))throw Error('Unsupported rays per frame '+n)
  if(n===1)return [[0,0,0,0,0]]
  const m=n/2
  let seed=67217+n*1949
  const next=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed+.5)/4294967296}
  function shuffled(){
    const a=Array.from({length:m},(_,i)=>i)
    for(let i=m-1;i;i--){
      const j=Math.floor(next()*(i+1));[a[i],a[j]]=[a[j],a[i]]
    }
    return a
  }
  const signs=()=>next()<.5?-1:1
  let best=Infinity,pattern
  // Minimum discrepancy across all pairs of axes. The aperture samples
  // occupy equal-area annuli, so the radius varies as the square root.
  for(let k=0;k<(n===4?100:950);k++){
    const x=shuffled(),y=shuffled(),rho=shuffled(),ang=shuffled()
    const samples=Array.from({length:n})
    for(let i=0;i<m;i++){
      const r=Math.sqrt((rho[i]+.5)/m)
      const a=Math.PI*((ang[i]+.21)/m+(signs()+1)/2)
      const values=[(i+.5)/n,(x[i]+.5)*signs()/n,(y[i]+.5)*signs()/n,.5*r*Math.cos(a),.5*r*Math.sin(a)]
      samples[m+i]=values
      samples[m-1-i]=values.map(x=>-x)
    }
    let loss=0
    for(let a=0;a<4;a++)for(let b=a+1;b<5;b++){
      let xy=0,penalty=0
      for(let i=0;i<n;i++){
        xy+=samples[i][a]*samples[i][b]
        for(let j=0;j<i;j++){
          const u=Math.abs(samples[i][a]-samples[j][a]),v=Math.abs(samples[i][b]-samples[j][b])
          const d2=Math.min(u,1-u)**2+Math.min(v,1-v)**2
          penalty+=1/(.0005+d2)**1.4
        }
      }
      const importance=a===1&&b===2?3:a===3&&b===4?2:1
      loss+=importance*(penalty/n**2+8*(xy*12/n)**2)
    }
    if(loss<best){pattern=samples;best=loss}
  }
  return pattern.map(([t,u,v,a,b])=>[t,u,v,a*2,b*2])
}

export function aperture(camera,focus,capPixels,stop=5.6){
  if(!(focus>.04&&focus<40&&capPixels>=0&&stop>0))throw Error('Invalid film lens')
  const f=gate*.5*camera.projectionMatrix.elements[5]
  // Limit the circle of confusion at infinity, in UHD reference pixels.
  // For oblique screens choose a smaller opening to keep type legible.
  return Math.min(f/(2*stop),capPixels*focus*gate/(2160*f))
}
const offset=new Vector3()
export function offsetEye(camera,focus,diameter,sample,width,height){
  const [,u,v,p,q]=sample,dx=diameter*.5*p,dy=diameter*.5*q
  camera.position.add(offset.set(dx,dy,0).applyQuaternion(camera.quaternion))
  const e=camera.projectionMatrix.elements
  e[8]+=2*u/width-e[0]*dx/focus
  e[9]+=2*v/height-e[5]*dy/focus
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  camera.updateMatrixWorld()
}

const relative=new Matrix4(),frustum=new Matrix4(),at=new Vector3()
export function shutter(camera,seek,time,from,until,focus,display,n,width,height){
  // At the first frame of a new shot the aperture is stationary. Limit the
  // angular exposure to what the finite sample count can represent cleanly.
  const span=Math.min(1/120,Math.max(0,2*(time-from)),Math.max(0,2*(until-time)-1e-7))
  if(span<1e-7||n===1)return 0
  const z=at.set(0,0,-focus).applyMatrix4(camera.projectionMatrix).z
  seek(time-.5*span)
  frustum.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
  seek(time+.5*span)
  relative.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(frustum)
  let far=0
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    at.set(.89*i,.89*j,z).applyMatrix4(relative)
    far=Math.max(far,.5*Math.hypot((at.x-.89*i)*width,(at.y-.89*j)*height))
  }
  seek(time)
  const limit=(display?1.3:n*.78)*Math.min(1,height/1800)
  return span*clamp(limit/Math.max(.0001,far),.005,1)
}
