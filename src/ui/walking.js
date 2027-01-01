import {icon} from './shared.js'
import {guide} from '../guide.js'
import './walking.css'

export function walkIndicator(nav){
  const el=document.createElement('section')
  el.id='walkIndicator'
  el.hidden=true
  el.setAttribute('aria-label','Walking to an exhibit')
  el.innerHTML=`<div class="walkSign">${icon('Footprints',19)}</div>
  <div class="walkPlace"><small></small><strong></strong><div><i></i></div></div>
  <span class="walkMeters"></span>
  <button type="button" aria-label="Stop walking" title="Stop walking · Esc">${icon('X',17)} <span>Stop</span></button>`
  document.body.append(el)
  const text=el.querySelector('small'),title=el.querySelector('strong'),distance=el.querySelector('.walkMeters'),bar=el.querySelector('i')
  el.querySelector('button').onclick=()=>nav.stopWalk()
  let previous=''
  function close(){
    el.hidden=true
    document.body.classList.remove('walkingTo')
    document.querySelector('#hud').inert=false
  }
  function show(id,track,index){
    if(el.hidden){
      title.textContent=guide[id].title
      text.textContent=index==null?'Walking to':('Stop '+String(index+1).padStart(2,'0')+'   /   Walking tour')
      document.body.classList.add('walkingTo')
      document.querySelector('#hud').inert=true
      el.hidden=false
      el.dataset.target=id
      previous=''
    }
    const value=track.remaining<.015?'Arriving':track.remaining<.1?'< 0.1 m':track.remaining.toFixed(1)+' m'
    if(previous!==value){distance.textContent=value;previous=value}
    const u=track.distance/(track.distance+track.remaining||1)
    bar.style.transform='scaleX('+u.toFixed(3)+')'
  }
  return {close,show}
}
