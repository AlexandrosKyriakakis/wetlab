import {cardText} from '../ui/card-reply.js'
import {drawReference} from '../scene/office.js'
import {esc,icon} from '../ui/shared.js'
import './card-desk.css'

// The physical display keeps its calibrated position. B can open a sharp
// duplicate on the lower screen, beside the same voice and text guide.
export function cardDesk(root,world){
  if(!world?.card)return ()=>{}
  const field=root.querySelector('.od-run'),controls=field.querySelector('.od-instrument')
  const page=document.createElement('div')
  page.className='od-card'
  page.hidden=true
  field.append(page)
  const back=document.createElement('button')
  back.type='button'
  back.className='od-back-to-card'
  back.innerHTML=icon('ArrowLeft',16)+' Study display'
  back.hidden=true
  field.prepend(back)
  let clip=null,active=false,showControls=false,displayed=false
  function update(){
    const visible=active&&!showControls
    if(displayed!==visible)field.scrollTop=0
    displayed=visible
    if(controls.hidden!==visible)controls.hidden=visible
    if(page.hidden===visible)page.hidden=!visible
    if(back.hidden===(active&&showControls))back.hidden=!active||!showControls
    root.classList.toggle('od-reference',visible)
    if(!visible&&page.classList.contains('od-card-wide'))page.querySelector('[data-view=art]').click()
  }
  back.onclick=()=>{showControls=false;update()}
  function build(card){
    const note=cardText(card.clip)
    if(!note)return
    page.innerHTML=`<div class="od-card-heading">
      <span class="od-kicker">${esc(card.label)}</span>
      <button type="button" data-view="controls">${icon('SlidersHorizontal',16)} Run controls</button>
    </div>
    <h3>${esc(note.title)}</h3>
    <button type="button" data-view="art" aria-label="Enlarge the display" aria-expanded="false">
      <canvas role="img" aria-label="${esc(note.look)}"></canvas>
      <span>${icon('Maximize',17)}</span>
    </button>
    <div class="od-card-notes">
      <nav aria-label="About this image">
        <button type="button" data-copy="look">On screen</button>
        <button type="button" data-copy="why">Why it matters</button>
        <button type="button" data-copy="limit">Limits</button>
        <button type="button" data-src="${esc(note.refs.join(','))}">${icon('BookOpen',16)} Sources</button>
      </nav>
      <p aria-live="polite"></p>
    </div>`
    const art=page.querySelector('[data-view=art]'),copy=page.querySelector('p')
    const tabs=[...page.querySelectorAll('[data-copy]')]
    function explain(name){
      for(const t of tabs)t.setAttribute('aria-pressed',String(t.dataset.copy===name))
      copy.textContent=note[name]
    }
    for(const t of tabs)t.onclick=()=>explain(t.dataset.copy)
    page.querySelector('[data-view=controls]').onclick=()=>{showControls=true;update()}
    function enlarge(wide){
      page.classList.toggle('od-card-wide',wide)
      art.setAttribute('aria-expanded',String(wide))
      art.setAttribute('aria-label',wide?'Close enlarged display':'Enlarge the display')
      art.querySelector('span').innerHTML=icon(wide?'Minimize':'Maximize',17)
    }
    art.onclick=()=>enlarge(!page.classList.contains('od-card-wide'))
    root.addEventListener('keydown',e=>{
      if(!page.classList.contains('od-card-wide'))return
      if(e.key==='Tab'){
        e.stopPropagation();e.preventDefault();art.focus();return
      }
      if(e.key!=='Escape')return
      e.stopPropagation();e.preventDefault()
      enlarge(false);art.focus()
    },true)
    drawReference(art.querySelector('canvas'),world.card)
    explain('look')
    clip=card.clip
  }
  return state=>{
    if(state.card&&state.card.clip!==clip)build(state.card)
    active=!!(state.card&&clip&&!state.review&&!state.lesson&&!state.held)
    update()
  }
}
