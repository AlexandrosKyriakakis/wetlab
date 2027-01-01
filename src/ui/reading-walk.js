import {icon,time} from './shared.js'
import {chapters,readDuration,positionAt} from '../reading.js'
import {framing,shots} from './reading-film.js'

const locations=['terminal','desk','screen']

// The centre view becomes the normal walker again. Only the three screen
// textures still use the reading clock. Routine navigation stays in the HUD.
export function readingWalk({restore,leave,route,guide,stop,available,pace}){
  const life=new AbortController()
  const moving=document.createElement('p')
  moving.id='readingMovingCaption'
  moving.hidden=true
  document.body.appendChild(moving)
  const hud=document.getElementById('hud'),tray=document.createElement('section')
  const qs=k=>tray.querySelector(k)
  tray.id='readingWalk'
  tray.className='plate'
  tray.setAttribute('aria-label','Walk with the study')
  tray.innerHTML=`<div class="line wide">
    <small class="tag">KEYNOTE-177</small>
    <time></time>
    <button class="iBtn" type="button" aria-label="Leave the study" title="Leave the study" data-way="leave">${icon('X',16)}</button>
    </div>
    <h3></h3>
    <button type="button" data-way="follow"></button>
    <div class="rrPath"><div></div></div>
    <p class="rrTextLine" hidden></p>
    <div class="line">
      <button type="button" class="primary" data-way="return" title="Return to the reading · Y">${icon('BookOpen',15)} Reading room <kbd>Y</kbd></button>
      <button type="button" class="secondary" data-way="route">${icon('Footprints',15)} <span></span></button>
      <button type="button" class="iBtn" title="Write an essay" aria-label="Write an essay" data-way="write">${icon('NotebookText',17)}</button>
    </div>`
  const followButton=qs('[data-way=follow]')
  let next=null,version='',following=false,lastStop='',allows=false,endOfWalk=0
  function follow(on){
    following=on
    lastStop=''
    followButton.textContent=on?'Automatic walk on · Stop':'Follow chapters on foot'
    followButton.setAttribute('aria-pressed',String(on))
  }
  function manual(){if(following)follow(false)}
  // Any deliberate movement or interaction hands the camera back. Changing
  // chapters will never take it away again until the visitor asks.
  window.addEventListener('pointerdown',e=>{
    if(!e.target.closest('[data-way=follow]'))manual()
  },{capture:true,signal:life.signal})
  window.addEventListener('keydown',e=>{
    if(!['Shift','Control','Meta','Alt','Tab'].includes(e.key))manual()
  },{capture:true,signal:life.signal})
  window.addEventListener('wheel',manual,{passive:true,capture:true,signal:life.signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)manual()},{signal:life.signal})
  follow(guide)
  tray.addEventListener('click',e=>{
    const b=e.target.closest('[data-way]')
    if(!b)return
    e.preventDefault()
    b.blur()
    if(b.dataset.way==='follow'){
      follow(!following)
      if(!following)stop()
    }else if(b.dataset.way==='leave')leave()
    else if(b.dataset.way==='route')route(next)
    else restore(b.dataset.way==='write'?'write':'watch')
  })
  hud.appendChild(tray)
  hud.classList.add('inReading')
  function change(sim,line,held){
    const step=sim.step,key=[sim.id,step,sim.status,held,line,Math.floor(sim.elapsed)].join('-')
    allows=sim.status==='running'&&!held
    followButton.hidden=!allows
    if(following&&allows){
      // Nominal approach and turn times were measured on this floor plan.
      // Give a slower visitor more of the silent pause between chapters.
      const first=sim.step===0
      const adjust=(first?3.7:5.5)*(100/pace()-100/155)
      const lead=(first?4.65:5.50)+Math.max(-.65,Math.min(first?2:5,adjust))
      const stage=positionAt(sim.elapsed+lead)
      const goal=locations[framing(stage)]
      if(goal!==lastStop){
        // Move towards the next display during the final seconds of a
        // chapter. Neither its result nor its captions are advanced here.
        if(!available())manual()
        else{
          const turn=++endOfWalk
          lastStop=goal
          route(goal,state=>{if(endOfWalk===turn&&state!=='arrived')manual()})
        }
      }
    }else if(!allows&&following)manual()
    if(key===version)return
    version=key
    const k=framing(sim)
    next=locations[k]
    qs('.tag').textContent='KEYNOTE-177 · '+(held?'Revisit':sim.status==='completed'?'Filed':sim.status==='idle'?'Ready':sim.id)
    qs('time').textContent=time(Math.floor(sim.elapsed))+' / '+time(readDuration)
    qs('h3').textContent=step?step-1+' · '+chapters[step-1].title:'What changed with longer follow-up?'
    qs('.rrPath div').style.width=100*sim.elapsed/readDuration+'%'
    qs('[data-way=route]').title='Walk to the '+shots[k].toLowerCase()
    qs('[data-way=route] span').textContent=['Terminal','Desk','Monitor'][k]
    qs('.rrTextLine').textContent=line||''
    qs('.rrTextLine').hidden=!line
    moving.textContent=line||''
    moving.hidden=!line
  }
  return {change,walk(){if(next&&!following)route(next)},close(){
    life.abort()
    tray.remove()
    moving.remove()
    hud.classList.remove('inReading')
  }}
}
