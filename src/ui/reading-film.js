import {PerspectiveCamera,Vector3,Vector4,MathUtils} from 'three'
// The viewer uses the luminous rectangle's own axes for a tipped screen.
const panels=[
  ['Request mirror',.227,.1576,.579],
  ['Laboratory report',.52,.2925,.902],
  ['Retrospective · Concept drawings',.52704,.29646,.87]
]
export const shots=['Request terminal','Review desk','Archive monitor']
export const framing=s=>!s?.step?0:s.step===2||s.step===4?2:1
export function readingFilm(w,holder,redraw,frame){
  const {renderer,scene}=w,cam=new PerspectiveCamera(35,1,.012,42)
  const old=w.study,viewport=new Vector4(),crop=new Vector4()
  const mounts=panels.map(([name,width,height,dist])=>{
    const mesh=scene.getObjectByName(name)
    if(!mesh)throw Error('Missing reading display '+name)
    mesh.updateWorldMatrix(true,false)
    const axis=(x,y,z)=>new Vector3(x,y,z).transformDirection(mesh.matrixWorld)
    return {width,height,dist,center:mesh.getWorldPosition(new Vector3()),x:axis(1,0,0),y:axis(0,1,0),n:axis(0,0,1)}
  })
  let index=-1,zoom=1,dx=0,dy=0,held
  const reset=()=>{zoom=1;dx=dy=0;redraw(.2)}
  const draw=()=>{
    if(!holder.isConnected||!holder.offsetWidth||!holder.offsetHeight)return
    const s=frame()
    const k=index<0?framing(s):index
    const {x,y,n,width,height,center,dist}=mounts[k]
    const box=holder.getBoundingClientRect()
    if(!box.width||!box.height)return
    const aspect=box.width/box.height,wide=Math.max(height,width/aspect)
    const moving=s?.status==='running'&&index<0&&!matchMedia('(prefers-reduced-motion: reduce)').matches
    const t=moving?MathUtils.smoothstep(s.progress,0,1):1
    const sign=s?.step===1||s?.step===4?-1:1
    const off=(s?.status==='idle'?.295:.03+.207*(1-t))*sign
    const h=s?.status==='idle'?1.99:1.19+.42*(1-t)
    const aim=center.clone().addScaledVector(x,dx*width).addScaledVector(y,dy*height)
    cam.position.copy(center).addScaledVector(n,dist).addScaledVector(x,dist*off).addScaledVector(y,dist*(.026+.11*(1-t)))
    cam.up.copy(y)
    cam.lookAt(aim)
    cam.aspect=aspect
    cam.fov=MathUtils.radToDeg(2*Math.atan(wide*h/(2*cam.position.distanceTo(aim)*zoom)))
    cam.updateProjectionMatrix()
    const scissor=renderer.getScissorTest()
    renderer.getViewport(viewport)
    renderer.getScissor(crop)
    const left=Math.round(box.left),bottom=Math.round(innerHeight-box.bottom)
    try{
      renderer.setViewport(left,bottom,Math.round(box.width),Math.round(box.height))
      renderer.setScissor(left,bottom,Math.round(box.width),Math.round(box.height))
      renderer.setScissorTest(true)
      renderer.render(scene,cam)
    }finally{
      renderer.setScissorTest(scissor)
      renderer.setScissor(crop)
      renderer.setViewport(viewport)
    }
  }
  function adjust(z){zoom=Math.min(3.4,Math.max(.78,z));redraw(.22)}
  holder.addEventListener('wheel',e=>{e.preventDefault();adjust(zoom*Math.exp(-.0015*e.deltaY))},{passive:false})
  holder.addEventListener('dblclick',reset)
  holder.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    if(!e.padInput)holder.setPointerCapture(e.pointerId)
    held=[e.clientX,e.clientY,dx,dy,e.pointerId]
  })
  holder.addEventListener('pointermove',e=>{
    if(!held||held[4]!==e.pointerId)return
    const lim=a=>Math.max(-.5,Math.min(.5,a))
    dx=lim(held[2]+(held[0]-e.clientX)/holder.clientWidth/zoom)
    dy=lim(held[3]-(held[1]-e.clientY)/holder.clientHeight/zoom)
    redraw(.22)
  })
  holder.addEventListener('lostpointercapture',()=>{held=null})
  const ro=new ResizeObserver(()=>redraw(.4))
  ro.observe(holder)
  w.study=draw
  return {reset,suspend(on){
    if(on&&w.study===draw)w.study=old
    if(!on&&w.study===old)w.study=draw
    redraw(1)
  },get index(){return index},turn(i){index=i;reset()},adjust:z=>adjust(zoom*z),close(){
    ro.disconnect()
    if(w.study===draw)w.study=old
    redraw(1)
  }}
}
