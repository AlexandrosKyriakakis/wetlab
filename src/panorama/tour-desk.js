// An optional guide page for the built-in display. The central view owns the
// route, pace, quiz choices and voice. This view never creates a second tour.
import {icon,esc} from '../ui/shared.js'
import {guide} from '../guide.js'
import {route} from '../ui/tour.js'
import {tourMap} from './tour-map.js'
import './tour-desk.css'

const no=n=>('0'+n).slice(-2)
const button=(cmd,symbol,title,cls='')=>`<button data-do="${cmd}" class="${cls}">${icon(symbol,18)}${title}</button>`
const steps=route.map(([id,title],i)=>`<button data-do="tour-${i}" aria-label="Stop ${i+1}, ${esc(title)}" title="${esc(guide[id].title)}"><i></i><b>${no(i+1)}</b></button>`).join('')
export function tourDesk(root){
  const run=root.querySelector('.od-run')
  const host=document.createElement('section')
  host.className='od-teaching'
  host.hidden=true
  host.setAttribute('aria-label','Walking tour')
  host.innerHTML=`
    <div class="ot-title">
      <div class="ot-meta"><span></span><i></i><span></span><em></em></div>
      <h1></h1>
    </div>
    <div class="ot-body">
      <div class="ot-notes"><p></p><div class="ot-playback"></div>
        <section class="ot-quiz">
          <small>OPTIONAL QUESTION</small><h2></h2>
          <div class="ot-choices"></div>
          <p role="status"></p>
        </section>
      </div>
      <figure><div class="ot-map"></div>
        <figcaption><b>${icon('Navigation',15)} You</b> <span>${icon('CircleDot',15)} This stop</span></figcaption>
      </figure>
    </div>
    <div class="ot-foot">
      <div class="ot-progress" role="group" aria-label="Jump to a stop">${steps}</div>
      <div class="ot-actions"></div>
    </div>`
  run.append(host)
  const el=q=>host.querySelector(q),mark=tourMap(el('.ot-map'))
  const header=root.querySelector('.od-top'),menu=header.querySelector('[data-do=visit-open]'),center=header.querySelector('[data-do=hide]')
  const track=[...el('.ot-progress').children]
  let last='',priorIndex=-1,previousMode=false
  return (lesson,eye,live)=>{
    const active=!!lesson&&Number.isInteger(lesson.index)&&!!route[lesson.index]
    if(active!==previousMode){
      host.hidden=!active
      run.classList.toggle('ot-present',active)
      menu.dataset.do=active?'visit-stop':'visit-open'
      menu.innerHTML=active?icon('PanelBottomOpen',17)+' Run controls':icon('Footprints',18)+' Tour'
      if(!active)center.innerHTML=icon('Eye',18)+' Center controls'
      previousMode=active
      run.scrollTop=0;last='';priorIndex=-1
    }
    if(!active)return
    const {index,walking,auto,answers,remaining,goal}=lesson
    const [id,title,body,question,options,right,feedback]=route[index]
    const chosen=answers?.[index]
    const end=index===route.length-1
    const state=[index,auto,walking,lesson.center,answers?.join(','),live].join('/')
    if(last!==state){
      const focus=document.activeElement?.closest?.('[data-do]')
      const keep=host.contains(focus)&&index===priorIndex?focus.dataset.do:''
      if(priorIndex!==index)run.scrollTop=0
      priorIndex=index
      last=state
      host.dataset.index=index
      host.dataset.walk=String(!!walking)
      host.dataset.guided=String(!!auto)
      el('.ot-meta span').textContent='Stop '+no(index+1)+' / '+no(route.length)
      el('.ot-meta span:nth-of-type(2)').textContent=guide[id].title
      el('h1').textContent=title
      el('.ot-notes > p').textContent=body
      el('.ot-quiz').hidden=walking
      center.innerHTML=icon(lesson.center?'EyeOff':'Eye',18)+(lesson.center?' Clear center':' Center controls')
      const narration=auto?button('visit-halt','Square',walking?'Stop walking':'Stop tour','ot-go'):
        (end?'':button('visit-walk','Footprints','Walk with Iris','ot-go'))+
        (end?'':button('visit-auto','Play','Play tour'))+button('readtour','Volume2','Read this stop')
      el('.ot-playback').innerHTML=narration
      el('.ot-quiz h2').textContent=question
      el('.ot-choices').innerHTML=options.map((a,i)=>`<button data-do="visit-answer-${index}-${i}" aria-pressed="${chosen===i}" class="${chosen!==i?'':i===right?'ot-yes':'ot-no'}">${icon(chosen===i?i===right?'Check':'X':'CircleDot',17)}${esc(a)}</button>`).join('')
      el('.ot-quiz p').textContent=chosen==null?'':(chosen===right?'Correct. ':'Take another look. ')+feedback
      el('.ot-quiz p').hidden=chosen==null
      for(const [i,t] of track.entries()){
        t.setAttribute('aria-current',i===index?'step':'false')
        t.classList.toggle('ot-done',route[i][5]===answers?.[i])
      }
      el('.ot-actions').innerHTML=`<button data-src="${esc(guide[id].sources.join(','))}" class="ot-source">${icon('BookOpen',16)} Sources</button>
        <span>${route.filter((r,i)=>answers?.[i]===r[5]).length} / ${route.length} correct</span>
        ${index?button('tour-'+(index-1),'ArrowLeft','Previous'):''}
        ${end?button('lens-archive','LibraryBig','Evidence 0–4')+button(live?'visit-stop':'start','Play',live?'Run controls':'Glass replay · 52s','ot-go'):
          button('tour-'+(index+1),'ArrowRight','Next stop','ot-go ot-next')}`
      if(keep&&!focus.isConnected)host.querySelector('[data-do="'+keep+'"]')?.focus({preventScroll:true})
    }
    const status=el('.ot-meta em')
    const label=walking?(remaining<.015?'Arriving':remaining<.1?'< 0.1 m to go':remaining.toFixed(1)+' m to go'):auto?'Narrated tour':'Self-guided'
    if(status.textContent!==label)status.textContent=label
    if(eye?.length>=7)mark({eye,stop:index,walking,goal})
  }
}
