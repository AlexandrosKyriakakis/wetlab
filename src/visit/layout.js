import {esc,icon,brand,iris} from '../ui/shared.js'
import {visitTime,visitChapters,totalVisitSeconds,completeVisitSeconds,completeTrialAt,visitSeconds} from './program.js'
import {lessonFor} from './lessons.js'
import {referenceList} from './book.js'
const action=(cmd,glyph,label='',tip=label,cls='')=>`<button class="${cls}" data-vv="${cmd}" title="${esc(tip)}" aria-label="${esc(tip)}">${glyph?icon(glyph,17):''}${label?'<span>'+esc(label)+'</span>':''}</button>`
const intro=full=>`<div class="vvEntry"><header>${brand}<b>Moneta</b><i></i>${full?'FULL VISIT':'FIRST VISIT'}</header>
  <div><h1>Inside the lab</h1>
  <p>${full?'Explore the room with Iris, watch the glass and water demonstrations, and follow the evidence behind two medicines.':'Walk the room with Iris, follow a glass reading back to its source and see how to read a published cancer study.'}</p>
  <ol>${(full?[...visitChapters.slice(0,5),{at:Math.round(visitSeconds),title:'The medicine in KEYNOTE-177'},{at:Math.round(completeTrialAt),title:'The colorectal cancer trial'}]:visitChapters).map(({title,at},i)=>`<li><time>${visitTime(at)}</time>${esc(i===4?'Ivacaftor · Stages 0–4':!full&&i===5?'KEYNOTE-177 · Colorectal cancer':title)}</li>`).join('')}</ol>
  <h3>${icon('Clock',15)} ${full?'12 min 04 sec':'10 min 26 sec'} &nbsp; · &nbsp; Runs from start to finish</h3>
  <div class="vvBegin">${action('begin','AudioLines','Begin with Iris','Start the full narrated visit','vvPrimary')}${action('quiet','VolumeX','Quiet visit','Watch with captions')}</div><div class="vvPrior" hidden></div><div class="vvPrevious" hidden></div></div>
  <footer>Historical data and calculations. The room is a reconstruction. The presentation records each part locally and keeps your writing separate.</footer></div>`
export function visitMarks(duration){
  const marks=visitChapters.slice(1).map(c=>c.at)
  if(duration===completeVisitSeconds)marks.push(completeTrialAt)
  return marks.map(t=>`<i style="left:${100*t/duration}%"></i>`).join('')
}
function side(){
  return `<section class="vvSidebar"><div class="vvSwitch">${action('lesson','BookOpen','Field notes')}${action('iris',null,'Ask Iris')}${action('dismiss','X','','Close panel · Esc')}</div>
    <div class="vvBelowNav">${brand}<strong>Moneta</strong><span>First visit</span><time></time></div>
    <div class="vvBelowIntro"><h2>Watch above.<br>Write here.</h2><p>You’ll find each explanation and the supporting references on this screen. You can ask Iris a question without interrupting the presentation.</p></div>
    <div class="vvInsight"></div>
    <div class="vvQuestions">
      <div class="vvAnswers" role="log" aria-live="polite"><article>${iris}<p>I can explain the current view, why a number matters, and where to look it up.</p></article></div>
      <div class="vvChoices">${['What’s happening?','Why this step?','What should I write?','Why the previous scene?'].map((q,i)=>action('q'+i,null,q)).join('')}</div>
      <form class="rrAsk vvInput"><input placeholder="Ask about this moment…" aria-label="Ask Iris" autocomplete="off" maxlength="360" required>
      <button data-rr="speak" data-vv="mic" type="button" aria-label="Speak to Iris" title="Speak to Iris · V">${icon('Mic',16)}</button><button aria-label="Ask Iris" title="Ask Iris">${icon('ArrowUp',16)}</button></form>
    </div>
    <footer>${action('book','NotebookText','Discovery essays','Read or write five essays on ivacaftor')}<a class="vvRecord" download>${icon('Download',16)} Record</a></footer>
  </section>`
}
export function visitLayout(role,full=false){
  const below=role==='below'
  if(role==='left'||role==='right')return ''
  return `${below?'':intro(full)}${below?'':`<div class="vvTools">
    ${action('voice','Volume2','','Narration · N')}${action('cc',null,'CC','Captions · C')}
    ${action('notes','BookOpen','Notes','Field notes and sources · D')}${action('ask',null,'Ask Iris','Ask Iris · I','vvAskTool')}
    ${action('write','NotebookText','Essays','Discovery essays · E')}</div><div class="vvTop"><small></small><h2></h2></div>
    <div class="vvSubtitle" aria-live="off" hidden></div>
    <div class="vvMeter"><span class="vvTag"></span><div class="vvTrack"><b></b>${visitMarks(full?completeVisitSeconds:totalVisitSeconds)}</div><time></time></div>
    ${action('exit','X','','Return to the room · Esc','vvExit')}`}
    ${side()}<div class="vvNotice" role="status" hidden></div>`
}
export function fieldNote(row,job){
  const l=lessonFor(row)
  return `<small>${esc(job.id)} &nbsp; / &nbsp; ${visitTime(row.at)} &nbsp; · &nbsp; ${esc(visitChapters[row.group].title)}</small>
    <h2>${esc(l.title)}</h2>
    <div class="vvCopy"><div><p>${esc(l.look)}</p><h3>Why it matters</h3><p>${esc(l.why)}</p><h3>What to keep in mind</h3><p>${esc(l.limit)}</p></div>
    <div>${l.prompt?`<blockquote>${esc(l.prompt)}</blockquote>`:''}<h3>Sources</h3>${referenceList(l.refs)}</div></div>`
}
export function responseLine({title,when,body,refs},id){
  return `<article>${iris}<small>${when} · ${esc(title)}</small><p>${esc(body)}</p>${referenceList(refs)}
    ${action('speak'+id,'Volume2','Read answer')}</article>`
}
