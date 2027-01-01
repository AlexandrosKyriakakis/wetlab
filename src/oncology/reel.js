import {primer,primerTitle,spokenText,cellURL} from './context.js'
import {scenes,lessonLength} from './timeline.js'
import {esc,icon,time} from '../ui/shared.js'
import {footnotes} from '../ui/reading-layout.js'

export function control(key,image,label='',title=label){
  return `<button type="button" data-med="${key}" title="${esc(title)}" aria-label="${esc(title)}">${image?icon(image,17):''}${label?'<span>'+esc(label)+'</span>':''}</button>`
}
export const tabs=()=>`<div class="medScenes" role="group" aria-label="Six topics">${primer.map((s,i)=>control('step'+i,'',s.tag.replace(/^The /,''),(i+1)+' · '+s.title)).join('')}</div>`
export function details(i){
  const s=primer[i]
  const copy=s.lines.map(spokenText).join(' ')
  const extra=s.id==='cell'?`<a class="medImage" target="_blank" rel="noopener noreferrer" href="${cellURL}"><img src="${cellURL}" alt="Electron micrograph of a healthy donor’s T cell with many folds on its surface"><span>Open full image ${icon('ArrowUpRight',15)}<small>NIAID / NIH · 2010</small></span></a>`:
    s.id==='history'?'<a class="medDoc" href="https://www.nobelprize.org/uploads/2018/10/press-medicine2018.pdf#page=3" target="_blank" rel="noopener noreferrer">Read page 3 of the Nobel announcement '+icon('ArrowUpRight',15)+'</a>':''
  return `<div class="medText">
    <span class="rrKicker">KEYNOTE-177 &nbsp; / &nbsp; ${s.tag} &nbsp; · &nbsp; ${time(scenes[i].begin)}</span>
    <h2>${esc(s.title)}</h2>
    <p>${esc(s.note)}</p>
    ${extra}
    <div class="medLimit"><b>What to keep in mind</b><p>${esc(s.limit)}</p></div>
    <details><summary>Read the narration</summary><p>${esc(copy)}</p></details>
  </div><div class="medSources"><h3>Sources for this view</h3>${footnotes(s.sources)}</div>`
}
export function panel(central,below){
  const view=`<div class="medLook" aria-hidden="true"></div>
    <span class="medError" role="status" hidden></span>`
  if(below)return `<header class="medBelow">
    <b>${esc(primerTitle)}</b>${tabs()}${control('exit','ArrowLeft','Review','Return to the reading room')}
  </header><article class="medSheet" aria-label="Illustration notes and sources" tabindex="0"></article>`
  if(!central)return view
  return view+`<div class="medTop">
    <header class="medSurface"><b>${esc(primerTitle)}</b><time></time></header>
    <div class="medSurface medTools">
      ${control('ask','Sparkles','Iris','Ask about this view · I')+control('sources','BookOpen','Sources','Notes, narration and sources · S')}
      <i></i>
      ${control('sound','Volume2','','Read aloud · N')+control('cc',null,'CC','Show captions · C')}
      ${control('reset','Focus','','Centre this view · Home')+control('hide','EyeOff','','Hide controls · H')}
      <i></i>
      ${control('exit','X','','Reading room · Escape')}
    </div>
  </div>
  <div class="medIntro medSurface">
    ${control('both','AudioLines','Intro + trial · 4:06','Watch the introduction and the trial with Iris. File a new review and five essay pages.')}
    <i></i>
    ${control('begin','Play','Intro with Iris · '+time(lessonLength),'Play the introduction with Iris, without filing a review')+control('quiet','VolumeX','Captions only','Play the introduction with captions only')}
  </div>
  <div class="medDone medSurface" hidden>
    <b>What did the trial measure?</b>
    ${control('study','Orbit','Open 360° study')+control('again','RotateCcw','Replay')}
  </div>
  <div class="medFoot">
    <div class="medCaption" hidden></div>
    <footer class="medSurface">
      <div class="medStatus" hidden><b></b><span>Automatic review</span></div>
      <div class="medTransport">
        ${control('prev','ChevronLeft','','Previous topic · ←')+control('play','Play','','Play or pause · Space')+control('next','ChevronRight','','Next topic · →')}
      </div>
      ${tabs()}
      <div class="medScale">
        ${control('out','Minus','','Zoom out · −')+control('in','Plus','','Zoom in · +')}
      </div>
      <input type="range" min="0" max="${lessonLength}" step=".05" value="0" aria-label="Lesson time">
    </footer>
  </div>
  <aside class="medAside" hidden>
    <header><b>Reading notes</b>${control('sources','X','','Close notes · Escape')}</header>
    <article class="medSheet" tabindex="0"></article>
  </aside>`
}
