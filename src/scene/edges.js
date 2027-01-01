// Adapted from the Claude Opus 5.6 architectural lighting pass.
import * as T from 'three'
// An empty vessel is brightest inside its base and darkest where the heel meets the
// bench. The shared card is densest in the middle, which reads as a grey puddle.
function heelCard(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const pen=canvas.getContext('2d'),fade=pen.createRadialGradient(64,64,0,64,64,64)
  for(const [at,a] of [[0,.1],[.58,.12],[.7,.55],[.76,.95],[.83,.5],[.92,.14],[1,0]]){
    fade.addColorStop(at,'rgba(24,27,29,'+a+')')
  }
  pen.fillStyle=fade
  pen.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshBasicMaterial({map,opacity:.36,transparent:true,depthWrite:false})
}

export function glassFootprints(scene){
  let heel
  const types=new Set(['bottles','cylinder','glass'])
  scene.traverse(o=>{
    if(!o.userData.shadowCard||o.userData.dynamic)return
    for(let n=o.parent;n;n=n.parent){
      if(types.has(n.userData.exhibitId)){
        o.material=heel??=heelCard()
        return
      }
    }
  })
}
