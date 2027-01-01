import {PerspectiveCamera,Vector4} from 'three'
import {views,automatic} from '../observation.js'
import {beginGlassFrame} from './transmission.js'

// A second camera into this same scene. Render a small rectangle and copy it
// directly into the on-page monitor before drawing the normal eye view. No
// new world, second simulation clock, device capture or image encoding.
export function liveMonitor(renderer,scene){
  const camera=new PerspectiveCamera(35,16/9,.008,35)
  const viewport=new Vector4(),scissor=new Vector4()
  const src=renderer.domElement
  let lastCanvas,lastLens=-1,lastPaint=-1,previous
  function active(){
    const node=document.querySelector('canvas[data-monitor]')
    return node?.clientWidth>0&&node.clientHeight>0?node:null
  }
  function draw(canvas,s,alone){
    const i=canvas.dataset.lens==='auto'?automatic(s):Number(canvas.dataset.lens)
    if(!Number.isInteger(i)||!views[i])return
    const lens=views[i],now=performance.now()
    const ratio=renderer.getPixelRatio()
    const units=Math.floor(Math.min(120,src.width/16,src.height/9,
      Math.ceil(canvas.clientWidth*Math.max(1.35,Math.min(2,window.devicePixelRatio||1))/16)))
    if(units<=0||renderer.getRenderTarget())return
    const width=units*16,height=units*9
    const change=canvas!==lastCanvas||i!==lastLens||width!==canvas.width||height!==canvas.height
    const key=[s.id,s.step,s.status,s.depth?.trace.length].join('.')
    // Limit only the small inset. A dedicated lower screen gets every pose.
    if(!change&&!alone&&previous===key&&now-lastPaint<30)return
    if(change){
      camera.position.fromArray(lens[1])
      camera.lookAt(...lens[2])
      camera.fov=lens[3]
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)
      if(canvas.width!==width)canvas.width=width
      if(canvas.height!==height)canvas.height=height
    }
    const target=canvas.getContext('2d',{alpha:false})
    if(!target)return
    const clip=renderer.getScissorTest()
    renderer.getViewport(viewport)
    renderer.getScissor(scissor)
    try{
      renderer.setScissorTest(true)
      renderer.setScissor(0,0,width/ratio,height/ratio)
      renderer.setViewport(0,0,width/ratio,height/ratio)
      // This feed uses the scene's transparent glass, never the main
      // camera's screen-space background texture.
      beginGlassFrame(null)
      renderer.render(scene,camera)
      target.drawImage(src,0,src.height-height,width,height,0,0,width,height)
      lastCanvas=canvas;lastLens=i;lastPaint=now;previous=key
      canvas.dataset.view=String(i)
    }finally{
      renderer.setViewport(viewport)
      renderer.setScissor(scissor)
      renderer.setScissorTest(clip)
    }
  }
  function frame(canvas){
    return canvas&&canvas===lastCanvas&&canvas.dataset.view===String(lastLens)&&
      canvas.hasAttribute('data-monitor')&&canvas.clientWidth&&canvas.clientHeight?
      {camera,lens:lastLens}:null
  }
  return {active,draw,frame}
}
