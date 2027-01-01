// Optional head-coupled perspective. Only the center page receives offsets
// in millimetres. Images and landmarks never enter a web page. The only
// bridge exposed to JS can ask the native app to STOP camera access.
import {clampEye} from './projection.js'
import {icon} from '../ui/shared.js'
import './parallax.css'
const directions=new Set(['a','d','w','s','arrowleft','arrowright','arrowup','arrowdown'])
const idle={x:0,y:0,z:0}
const titles={
  starting:'Camera permission pending',centering:'Look at the center screen and sit still',
  live:'Head motion',lost:'Looking for one face',off:'',
  unavailable:'No available built-in camera. Hold Z and use the arrow keys to lean.',
  framing:'Automatic framing is active. Use Z and the arrow keys to lean.',
  denied:'Camera access is off. Hold Z and use the arrow keys to lean.'
}
const running=s=>['starting','centering','live','lost'].includes(s)
const editable=e=>e.target?.closest?.('input,textarea,select,[contenteditable="true"]')
const small=n=>Math.abs(n)<.065?0:n
const tau=Math.PI*2

export function headMotion({redraw,blocked,nav}){
  let state='off',target=idle,position={...idle},manual=false,preview=0,clearMessage,lastFrame=0
  const keys=new Set()
  const label=document.createElement('div')
  label.id='seatStatus'
  label.hidden=true
  label.innerHTML=`<span role="status"></span><button type="button" aria-label="Stop head tracking" title="Stop head tracking · ⌘ J">${icon('X',15)}</button>`
  document.body.append(label)
  const status=label.querySelector('span'),stopButton=label.querySelector('button')
  function display(){
    clearTimeout(clearMessage)
    const active=running(state)
    label.dataset.state=active?state:'manual'
    label.hidden=!active&&!manual&&!preview&&state==='off'
    stopButton.hidden=!active
    let text=manual?'Lean · A D sideways · W S depth · ↑ ↓ height':preview?'Lean preview · Esc to finish':titles[state]
    if(active)text='Camera · '+(manual?'Manual lean':titles[state])+'  ·  ⌘ J to stop'
    if(status.textContent!==text)status.textContent=text
    if(!active&&!manual&&!preview&&state!=='off')clearMessage=setTimeout(()=>{state='off';display()},6200)
  }
  function stop(){
    if(!running(state))return
    const handler=window.webkit?.messageHandlers?.monetaStopMotion
    if(handler)handler.postMessage('stop')
    // A hidden window may not receive the native acknowledgement.
    motion('off',0,0,0)
  }
  stopButton.onclick=stop
  function motion(next,x=0,y=0,z=0){
    if(!Object.hasOwn(titles,next)||![x,y,z].every(Number.isFinite))return
    const prev=state
    state=next
    if(running(next))preview=0
    target=next==='live'?{x,y,z}:idle
    lastFrame=performance.now()
    if(prev!==next)display()
    redraw(.07)
  }
  function endManual(){
    if(!manual&&!preview)return
    manual=false;preview=0;keys.clear()
    display()
    redraw(.35)
  }
  function down(e){
    const k=e.key.toLowerCase()
    if(preview&&k==='escape'){e.preventDefault();e.stopImmediatePropagation();endManual();return}
    if(e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||editable(e)||blocked())return
    if(k!=='z'&&!(manual&&directions.has(k)))return
    e.preventDefault();e.stopImmediatePropagation()
    if(k==='z'){
      if(!manual){
        for(const d of directions)nav.keys.delete(d)
        manual=true;preview=0;display()
      }
    }else keys.add(k)
  }
  function up(e){
    const k=e.key.toLowerCase()
    if(k==='z'&&manual)endManual()
    keys.delete(k)
  }
  addEventListener('keydown',down,true)
  addEventListener('keyup',up,true)
  addEventListener('blur',endManual)
  addEventListener('pagehide',stop,{once:true})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){endManual();stop()}})
  function showPreview(){
    if(running(state))return
    preview=performance.now()
    display()
    redraw(.3)
  }
  function step(now,dt,config,zoom){
    if(state==='off'&&!manual&&!preview&&!position.x&&!position.y&&!position.z)return false
    const paused=blocked()
    if(paused)endManual()
    let goal=paused?idle:target
    if(state==='live'&&performance.now()-lastFrame>850)goal=idle
    if(manual){
      const on=(k,also)=>Number(keys.has(k)||keys.has(also))
      goal={x:119*(on('d','arrowright')-on('a','arrowleft')),
        y:86*(on('arrowup')-on('arrowdown')),z:96*(on('s')-on('w'))}
    }else if(preview){
      const t=Math.max(0,(performance.now()-preview)/6600)
      if(t>=1)endManual()
      else goal={x:115*Math.sin(t*tau),y:62*Math.sin(t*tau*2),z:-93*Math.sin(t*Math.PI)**2}
    }
    const length=Math.hypot(goal.x,goal.y,goal.z)
    if(length>134)goal={x:goal.x*134/length,y:goal.y*134/length,z:goal.z*134/length}
    goal=clampEye(goal,config,zoom)
    const fraction=1-Math.exp(-dt/(manual?.097:running(state)?.032:.068))
    const prev=position
    const next={...idle}
    for(const k of ['x','y','z']){
      const delta=goal[k]-prev[k]
      next[k]=Math.abs(delta)<.09?small(goal[k]):small(prev[k]+fraction*delta)
    }
    position=clampEye(next,config,zoom)
    return !!preview||position.x!==prev.x||position.y!==prev.y||position.z!==prev.z
  }
  return {motion,step,stop,showPreview,get active(){return running(state)},get position(){return position}}
}
