import {automatic,views} from '../observation.js'
import {describe,modes} from '../model.js'
import {icon,esc} from '../ui/shared.js'
import './watch-desk.css'

// Captions follow the run even when the visitor locks a different angle.
const reason={
  optics:[
    'The request fixes the filter and year so the historical comparison can be repeated.',
    'The arm selects the same glass used in the original comparison.',
    'The 1974 readings give each color its own starting point.',
    'The replay shows five colors because the same glass can transmit each one differently.',
    'Each reading is compared with its original value to find the largest relative change.',
    'The report pairs the historical readings with the comparison rule so you can check it.'
  ],
  water:[
    'The request sets one distance so every color travels the same path.',
    'Published absorption values tell the model how quickly each color fades.',
    'Each extra metre absorbs the same fraction of the remaining light.',
    'The sweep shows which colors survive the selected distance through pure water.',
    'Water absorbs red more strongly, so more blue light reaches the end of the path.',
    'The report keeps the calculated percentages alongside their published inputs.'
  ],
  density:[
    'The request pairs two temperatures so the model can compare equal volumes of water.',
    'Both cases use 100 mL so only the water density affects the calculated mass.',
    'The balance illustrates the mass predicted by the equation for the first temperature.',
    'The same calculation at the second temperature makes the cases comparable.',
    'At equal volume the denser case has more mass.',
    'The report keeps both temperatures and both calculated masses together.'
  ],
  archive:[
    'This review groups published findings from separate studies into five stages.',
    'Matching the names helps identify papers about the same molecule.',
    'The review separates what the drug acts on from how the body handles it.',
    'This record concerns a single layer of cells, which limits what it can explain.',
    'The next paper uses a different model, so the two findings can differ.',
    'The last stage considers which findings held in a whole animal.'
  ]
}
function caption(s){
  if(s.status==='idle')return 'Start a run to see how each step leads to the next. Choose any angle to keep it in view.'
  if(s.status==='canceled')return 'The run stopped here. Replay it to follow the steps from the beginning.'
  const d=s.depth
  if(!d)return reason[s.mode][s.step]
  if(s.step===0)return 'The search looks for the first tenth of a metre with half the light or less remaining.'
  if(s.step===1)return 'The published coefficient tells the model how fast this color fades in water.'
  if(d.status==='waiting')return 'The longest path tells us whether any distance in this range can reach half.'
  if(d.status==='outside')return 'Even the longest path leaves more than half, so every shorter path does too.'
  if(d.status==='found')return d.hi.toFixed(1)+' m is the first match. One tenth of a metre earlier, more than half remains.'
  return 'The next check at '+d.next.toFixed(1)+' m splits the remaining range as closely as the grid allows.'
}

function reading(s){
  if(s.depth){
    const d=s.depth
    const row=d.status==='found'?d.trace.find(r=>r.length===d.hi):d.trace.at(-1)
    return row?row.length.toFixed(1)+' m · '+row.percent.toFixed(2)+'%':s.depth.nm+' nm'
  }
  if(s.mode==='density'&&[2,3].includes(s.step))return (s.step===2?s.densityA:s.densityB).grams.toFixed(4)+' g'
  return s.step===3&&(s.mode==='water'||s.mode==='optics')?s.wave+' nm · '+s.percent.toFixed(2)+'%':''
}

export function watchDesk(root){
  const get=sel=>root.querySelector(sel)
  const run=get('.od-run'),toggle=get('[data-do=watch]')
  const shot=i=>String(i+1).padStart(2,'0')+'  ·  '+views[i][0]
  get('.od-intro').insertAdjacentHTML('afterend',`
    <div class="ow-tools" role="group" aria-label="Virtual camera controls">
      <small>Virtual camera<span hidden> · Locked</span></small>
      <button class="ow-auto">${icon('Focus',16)} Automatic</button>
      <div class="ow-switch">
        <button aria-label="Previous camera view">${icon('ChevronLeft')}</button>
        <label><span id="ow-shot"></span>${icon('ChevronDown',16)}
          <select class="ow-lens" aria-label="Choose a camera view" aria-describedby="ow-shot">
            <option value="auto">Automatic</option>
            ${views.map((_,i)=>'<option value="'+i+'">'+esc(shot(i))+'</option>').join('')}
          </select>
        </label>
        <button aria-label="Next camera view">${icon('ChevronRight')}</button>
      </div>
    </div>
    <div class="ow-stage"><canvas role="img" aria-describedby="ow-caption"></canvas></div>
    <section class="ow-notes" id="ow-caption">
      <header><span></span><h2></h2><b></b></header>
      <p></p>
    </section>`)
  const canvas=get('.ow-stage canvas'),lens=get('.ow-lens'),auto=get('.ow-auto'),name=get('#ow-shot')
  const topic=get('.ow-notes span'),title=get('.ow-notes h2'),why=get('.ow-notes p'),value=get('.ow-notes b')
  let wanted=false,shown=false,s,key,prior,index
  toggle.disabled=true
  toggle.setAttribute('aria-pressed','false')

  function choose(n){
    lens.value=String(n)
    const follow=lens.value==='auto'
    get('.ow-tools small span').hidden=follow
    auto.setAttribute('aria-pressed',String(follow))
    auto.title=follow?'Keep the current camera view':'Follow the run automatically'
    canvas.dataset.lens=lens.value
    paint()
  }
  function paint(){
    if(!shown)return
    const i=lens.value==='auto'?automatic(s):Number(lens.value)
    if(i!==index){
      index=i
      name.textContent=shot(i)
      canvas.setAttribute('aria-label','Virtual camera · '+views[i][0])
    }
    if(key!==prior){
      prior=key
      topic.textContent=s.depth?'Half the light':modes[s.mode].label
      title.textContent=s.status==='idle'?'Room preview':describe(s).title
      why.textContent=caption(s)
    }
    const label=reading(s)
    if(value.textContent!==label)value.textContent=label
  }
  function display(){
    const lesson=run.classList.contains('ot-present')
    if(toggle.hidden!==lesson)toggle.hidden=lesson
    const next=wanted&&!lesson
    if(shown!==next){
      shown=next
      root.toggleAttribute('data-watch',shown)
      // The panorama runtime owns every pixel, including backing size.
      canvas.toggleAttribute('data-monitor',shown)
      toggle.setAttribute('aria-pressed',String(shown))
      toggle.innerHTML=shown?icon('ChartSpline',18)+'Back to data':icon('Scan',18)+'Live view'
      run.scrollTop=0
    }
    paint()
  }
  choose('auto')
  toggle.addEventListener('click',()=>{wanted=!wanted;display()})
  auto.addEventListener('click',()=>choose(lens.value==='auto'?index:'auto'))
  lens.addEventListener('change',()=>choose(lens.value))
  lens.addEventListener('keydown',e=>e.stopPropagation())
  get('.ow-switch button').addEventListener('click',()=>choose((index+views.length-1)%views.length))
  get('.ow-switch button:last-child').addEventListener('click',()=>choose((index+1)%views.length))
  return (frame,version)=>{
    if(!s)toggle.disabled=false
    s=frame;key=version
    display()
  }
}
