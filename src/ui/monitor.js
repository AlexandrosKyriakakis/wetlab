import {icon,time} from './shared.js'
import {automatic,views} from '../observation.js'
import './monitor.css'

export function watchWindow(hud,redraw,command){
  const root=document.createElement('section')
  root.id='watchWindow'
  root.hidden=true
  root.className='plate'
  root.setAttribute('aria-label','Virtual camera')
  const button=(name,action,label)=>`<button type="button" data-watch="${action}" aria-label="${label}" title="${label}">${icon(name,16)}</button>`
  root.innerHTML=`<div class="ww-title">
      <span class="ww-handle" title="Drag to move the window">${icon('Move',14)} Virtual camera <b></b></span>
      ${button('Maximize','size','Enlarge camera')+button('X','close','Close camera · O')}
    </div>
    <div class="ww-picture">
      <canvas data-monitor data-lens="auto" width="320" height="180" aria-label="Second view of this simulation"></canvas>
      <span class="ww-name"></span>
    </div>
    <div class="ww-bar">
      <button class="ww-play" data-watch="play"></button>
      ${button('ChevronLeft','prev','Previous view')}
      <select aria-label="Choose a virtual camera"><option value="auto">Automatic</option>${views.map(([name],i)=>`<option value="${i}">${name}</option>`).join('')}</select>
      ${button('ChevronRight','next','Next view')}
    </div>`
  hud.appendChild(root)
  const find=s=>root.querySelector(s),handle=find('.ww-handle'),title=find('b')
  const canvas=find('canvas'),source=find('select'),name=find('.ww-name'),run=find('.ww-play')
  const size=find('[data-watch=size]')
  let s,active=false,choice=7,drag,position,buttonKey
  function move(){
    if(!position||root.hidden||root.classList.contains('large'))return
    const width=root.offsetWidth,height=root.offsetHeight
    if(!width)return
    const x=Math.min(innerWidth-width-6,Math.max(6,position.x))
    const y=Math.min(innerHeight-height-6,Math.max(6,position.y))
    root.style.left=x+'px';root.style.top=y+'px'
  }
  function clear(){
    position=null
    root.style.left=root.style.top=''
  }
  function enlarge(on){
    root.classList.toggle('large',on)
    const label=on?'Restore camera size':'Enlarge camera'
    size.setAttribute('aria-label',label)
    size.title=label
    size.innerHTML=icon(on?'Minimize':'Maximize',16)
    if(on)root.style.left=root.style.top=''
    else move()
    redraw(.5)
  }
  function show(on){
    active=on;root.hidden=!on
    if(!on){enlarge(false);drag=null}
    if(on)move()
    redraw(.6)
  }
  function step(next){
    s=next
    if(!active)return
    const auto=source.value==='auto'
    const i=auto?automatic(s):+source.value
    if(i!==choice||!name.textContent){
      choice=i
      name.textContent=views[i][0]
    }
    const label=!s.id?'Preview':time(s.elapsed)+' / '+time(s.total)
    if(title.textContent!==label)title.textContent=label
    if(buttonKey!==s.status){
      buttonKey=s.status
      const play=buttonKey==='running'
      const text=!s.id?'Glass replay':play?'Pause':buttonKey==='paused'?'Resume':'Replay'
      run.title=text;run.setAttribute('aria-label',text)
      run.innerHTML=icon(play?'Pause':'Play',15)+'<span>'+text+'</span>'
    }
  }
  function change(){
    canvas.dataset.lens=source.value
    if(s)step(s)
    source.blur()
    redraw(.4)
  }
  source.addEventListener('change',change)
  root.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    button.blur()
    switch(button.dataset.watch){
      case 'prev':case 'next':
        source.value=String((choice+views.length+(button.dataset.watch==='next'?1:-1))%views.length)
        change()
        break
      case 'play':
        command(!s?.id?'start':['paused','running'].includes(s.status)?'pause':'again')
        break
      case 'size':enlarge(!root.classList.contains('large'));break
      case 'close':command('monitor');break
    }
  })
  handle.addEventListener('pointerdown',e=>{
    if(e.button!==0||root.classList.contains('large'))return
    const r=root.getBoundingClientRect()
    if(!e.padInput)handle.setPointerCapture(e.pointerId)
    drag={dx:e.clientX-r.left,dy:e.clientY-r.top}
  })
  handle.addEventListener('pointermove',e=>{
    if(!drag||(!e.padInput&&!handle.hasPointerCapture(e.pointerId)))return
    position={x:e.clientX-drag.dx,y:e.clientY-drag.dy}
    move()
  })
  handle.addEventListener('lostpointercapture',()=>drag=null)
  handle.addEventListener('dblclick',clear)
  window.addEventListener('resize',()=>{clear();redraw(.6)})
  return {show,step,get active(){return active},small(){
    if(!active||!root.classList.contains('large'))return false
    enlarge(false);return true
  }}
}
