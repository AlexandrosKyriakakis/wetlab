// Optional continuous desktop looking. The native pointer is released on any
// panel, display handoff, focus change or exit. No global pointer hooks.
export function mouseLook(w,canvas,ui,{turn,unhook,pick,reset}){
  let mode='',serial=0,quiet=false,last=0,transient=0,pitchRate=0,yawRate=0
  let lastStamp=-1,label=''
  const box=document.createElement('div')
  box.id='mouseLook'
  box.hidden=true
  box.innerHTML=`<i aria-hidden="true"></i><div class="lookTarget" hidden><span></span><b></b></div>
    <div class="lookKeys"><span></span><kbd>W A S D</kbd> Walk <kbd>E</kbd> Inspect <kbd>Esc</kbd> Release</div>`
  document.body.append(box)
  const target=box.querySelector('.lookTarget')
  const prompt=target.querySelector('span')
  const command=target.querySelector('b')
  const strip=box.querySelector('.lookKeys'),message=strip.querySelector('span')
  const locked=()=>document.pointerLockElement===canvas
  function state(next){
    const was=mode
    mode=next
    box.dataset.mode=mode
    if(!mode){
      box.hidden=true
      document.body.classList.remove('inLook')
      canvas.style.cursor=''
      if(was)reset()
      pitchRate=yawRate=0
      return
    }
    box.hidden=false
    document.body.classList.add('inLook')
    box.classList.remove('uncluttered')
    quiet=false
    target.hidden=true;strip.hidden=false
    label=''
    message.textContent=next==='steer'?'Move away from center to turn':next==='pointer'?'Click to use':'Starting mouse look'
    transient=performance.now()+6400
    last=lastStamp=-1000
  }
  function stop(){
    ++serial
    state('')
    if(locked())document.exitPointerLock()
  }
  function start(hint){
    if(mode)return stop()
    if(ui.blocked?.()||w.plan||document.hidden)return
    const id=++serial
    reset()
    unhook(hint)
    ui.hover?.()
    if(document.activeElement!==document.body)document.activeElement?.blur()
    state('pending')
    function fallback(){
      if(serial===id&&mode==='pending'&&!locked())state('steer')
    }
    try{
      if(!canvas.requestPointerLock)return fallback()
      canvas.requestPointerLock()?.catch(fallback)
      setTimeout(fallback,650)
    }catch{fallback()}
  }
  document.addEventListener('pointerlockchange',()=>{
    if(locked()){
      if(mode)state('pointer')
      else document.exitPointerLock()
    }else if(mode==='pointer')stop()
  })
  document.addEventListener('pointerlockerror',()=>{if(mode==='pending')state('steer')})
  window.addEventListener('blur',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  document.addEventListener('focusin',e=>{if(mode&&e.target!==canvas&&e.target!==box)stop()})
  function actualPoint(){return pick(innerWidth/2,innerHeight/2,false)}
  function interact(inspect){
    const item=actualPoint()
    if(!item)return
    if(!inspect&&item.action!=null){
      ui.lookAction?.(item)
      lastStamp=-1000
      return
    }
    stop()
    ui.lookInfo?.(item)
  }
  function key(e){
    if(!mode)return
    const k=e.key.toLowerCase()
    if(e.altKey||e.ctrlKey||e.metaKey){stop();return}
    if(k==='z'&&window.monetaPano?.motion)return
    if(['w','a','s','d','c','x','shift','arrowleft','arrowright','arrowup','arrowdown',' '].includes(k))return
    if(['escape','l','e','h'].includes(k)){
      e.preventDefault();e.stopImmediatePropagation()
      if(e.repeat)return
      if(k==='e'){interact(true);return}
      if(k==='h'){
        quiet=!quiet
        box.classList.toggle('uncluttered',quiet)
        return
      }
    }
    stop()
  }
  window.addEventListener('keydown',key,true)
  canvas.addEventListener('pointerdown',e=>{
    if(!mode)return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.button===0)interact(false)
    else stop()
  },true)
  canvas.addEventListener('contextmenu',e=>{if(mode)e.preventDefault()})
  canvas.addEventListener('pointermove',e=>{if(mode)e.stopImmediatePropagation()},true)
  const axis=x=>Math.sign(x)*Math.max(0,Math.abs(x)-.15)**1.4
  document.addEventListener('mousemove',e=>{
    if(mode==='pointer'&&locked()){
      if(e.movementX||e.movementY)turn(e.movementX*.78,e.movementY*.78)
    }else if(mode==='steer'){
      const xn=2*e.clientX/innerWidth-1,yn=2*e.clientY/innerHeight-1
      steer(xn,yn)
    }
  })
  canvas.addEventListener('pointerleave',()=>{yawRate=pitchRate=0})
  function steer(xn,yn){
    if(mode!=='steer'||!Number.isFinite(xn)||!Number.isFinite(yn))return
    const limit=n=>Math.min(1,Math.max(-1,n))
    yawRate=axis(limit(xn))*606;pitchRate=axis(limit(yn))*435
    last=performance.now()
  }
  function tick(dt){
    if(!mode)return
    if(ui.blocked?.()||w.plan){stop();return}
    const now=performance.now()
    if(!strip.hidden&&now>transient)strip.hidden=true
    // A WebKit host can decline pointer lock. Turn gently toward the
    // cursor there, stopping automatically if the user lets go of the mouse.
    if(mode==='steer'&&now-last<520&&(yawRate||pitchRate)){
      const f=dt*Math.min(1,(520-(now-last))/190)
      turn(yawRate*f,pitchRate*f)
    }
  }
  function after(){
    if(!mode||quiet)return
    const now=performance.now()
    if(now-lastStamp<86)return
    lastStamp=now
    const item=actualPoint()
    box.dataset.exhibit=item?.id||''
    const title=item&&ui.lookName?.(item)
    const cmd=(item&&w.actions.get(item.id)?.[item.action]?.label)||''
    const next=title+'|'+cmd
    if(label===next)return
    label=next
    prompt.textContent=title||''
    target.hidden=!title
    command.textContent=cmd?'Click  ·  '+cmd:'E  ·  Inspect'
    box.classList.toggle('aimed',!!title)
  }
  function notice(text){
    message.textContent=text
    transient=performance.now()+3600
    strip.hidden=false
  }
  return {start,stop,tick,after,notice,steer,get steering(){return mode==='steer'},get active(){return !!mode}}
}
