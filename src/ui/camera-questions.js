import {observe,traceScene} from './sight.js'

// Sample the actual view the visitor can see. Only the index and object
// identity are kept. Explicit screen directions still refer to the room.
function subject(w,canvas,where){
  const shot=w.monitor?.frame(canvas)
  if(!shot)return {missingCamera:true}
  const {camera,lens}=shot
  const hit=where?traceScene(w.scene,camera)(...where):observe(w,'camera',camera)
  return hit?.key?{...hit,panel:'camera',lens}:{missedCamera:true}
}

export function virtualSight(w,base,primary=false){
  if(!w||!base)return base
  const screen=()=>w.monitor?.active()
  function read(direction){
    if(direction==='camera'||primary&&direction==='view'&&screen())return subject(w,screen())
    return base(direction)
  }
  read.snapshot=()=>{
    const canvas=screen()
    const hit=subject(w,canvas)
    const wrap=hits=>({...hits,camera:hit,...(primary&&canvas?{view:hit}:{})})
    const hits=base.snapshot?.()
    return hits?.then?hits.then(wrap):wrap(hits)
  }
  return read
}

// The insert is for asking about objects. It never actuates their controls.
export function askFromCamera(w,canvas,context,ask){
  if(!w||!canvas)return
  canvas.setAttribute('role','button')
  canvas.tabIndex=0
  canvas.title='Choose a detail to ask Iris'
  canvas.setAttribute('aria-description',canvas.title)
  canvas.style.cursor='help'
  function identify(where){
    const hit=subject(w,canvas,where),state=context()
    if(!state||hit.missingCamera)return
    ask('What is in this camera view?',{...state,sight:()=>hit})
  }
  canvas.addEventListener('click',e=>{
    e.preventDefault();e.stopPropagation()
    const r=canvas.getBoundingClientRect()
    if(r.width&&r.height)identify([2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height])
  })
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();e.stopPropagation()
      if(!e.repeat)identify()
    }
  })
}
