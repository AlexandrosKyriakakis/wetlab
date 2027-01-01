import './desk.css'
import {cardSubject} from '../ui/card-reply.js'
import {cardDesk} from './card-desk.js'
import {tourDesk} from './tour-desk.js'
import {depthDesk} from './depth-desk.js'
import {inspectionDesk} from './inspection-desk.js'
import {watchDesk} from './watch-desk.js'
import {archive, describe, modes, nist, result, opticalChange, stepLabels} from '../model.js'
import {guide} from '../guide.js'
import {illustration} from '../ui/item-hit.js'
import {equipment,productFor,atStation} from '../products.js'
import {brand, btn, esc, icon, iris, modeSub, time} from '../ui/shared.js'
import {library} from '../ui/library.js'
import {questionContext} from '../ui/sight.js'
import {virtualSight,askFromCamera} from '../ui/camera-questions.js'
import {companion, verdict, voice} from '../ui/guidebook.js'
import {dictation} from '../ui/dictate.js'

const colors=['#b39aff','#66baff','#72e9ae','#ffc66a','#ff897e']
const rates=[.25,.5,1,2,4,8]
const statusText={idle:'Ready',running:'Running',paused:'Paused',completed:'Complete',canceled:'Canceled'}
const two=n=>String(n).padStart(2,'0')
const exhibitName=(id,s)=>id==='screen'&&s.mode==='archive'&&[3,4].includes(s.step)
  ?'Evidence display':guide[id]?.title
const control=(cmd,glyph,label,cls='')=>`<button data-do="${cmd}" class="${cls}">${icon(glyph,18)}${label}</button>`
const sourceLink=(ids,label)=>`<button class="od-source" data-src="${esc(ids.join(','))}">${icon('BookOpen',16)}${esc(label)}${icon('ArrowUpRight',15)}</button>`
const commands=new Set(['visit-open','visit-walk','visit-auto','visit-stop','visit-halt','readtour','lens-archive','start','pause','demo','again','follow','explain','hide','experiments','report','glossary','log','archive','help','density','investigate',
  'depth','trace-depth',...rates.map(n=>'rate-'+n),...Array.from({length:6},(_,i)=>'step-'+i)])

// Wave trains identify the five colors. Their height is illustrative. The
// numbers in the table appear only when the corresponding records are shown.
function glassDiagram(s) {
  const traces=nist.wavelengthsNm.map((nm,i)=>{
    const y=70+i*26
    const points=Array.from({length:155},(_,j)=>{
      const x=51+j*2
      return x+','+(y+6*Math.sin((x-51)*149/nm)).toFixed(2)
    })
    return `<g fill="${colors[i]}">
      <text x="43" y="${y+4}" text-anchor="end">${nm}</text>
      <polyline stroke="${colors[i]}" points="${points.join(' ')}" fill="none" stroke-width="1.7"/>
      <circle cx="366" cy="${y}" r="3.6"/></g>`
  }).join('')
  return `<svg class="od-diagram" viewBox="0 0 392 212" role="img" aria-label="Five wavelengths from 440 to 635 nanometres passing through a glass filter. Diagram only.">
    <defs>
      <linearGradient id="od-steel"><stop stop-color="#667f90"/><stop offset=".18" stop-color="#afc7d2"/><stop offset=".7" stop-color="#678595"/><stop offset="1" stop-color="#b6c4cf"/></linearGradient>
      <linearGradient id="od-glass" x2="1" y2="1"><stop stop-color="#d0f9ff" stop-opacity=".36"/><stop offset=".45" stop-color="#8ecdd1" stop-opacity=".15"/><stop offset=".46" stop-color="#aecdd1" stop-opacity=".35"/><stop offset=".77" stop-color="#c1f0eb" stop-opacity=".01"/></linearGradient>
    </defs>
    <text x="43" y="33" text-anchor="end">nm</text>
    <path d="M183 13 201 5H238V187L222 198H183Z" fill="#435969" stroke="#90a3b2"/>
    <rect x="189" y="55" width="38" height="135" fill="#07151e"/>
    ${traces}
    <rect x="206" y="55" width="145" height="143" fill="#0b1c28" opacity=".48"/>
    <path d="M183 13H222V198H183Z M189 55H216V190H189Z" fill="url(#od-steel)" fill-rule="evenodd"/>
    <path d="M189 55H216V190H189Z" fill="url(#od-glass)" stroke="#d1fbff" stroke-opacity=".42"/>
    <path d="M222 13 238 5V187L222 198Z" fill="#465d70"/>
    <text x="203" y="39" text-anchor="middle" fill="#0a1a22">${esc(s.filter)}%</text>
    <path d="M241 28h20" stroke="#9eb5bf"/><text x="267" y="33">Filter</text>
  </svg>`
}

function opticalTable(s,r) {
  return `<table><caption>Transmittance (%)</caption>
    <thead><tr><th>nm</th><th>1974</th><th>${s.year}</th><th>Relative</th></tr></thead>
    <tbody>${r.readings.map(row=>`<tr><th><i></i>${row.nm}</th><td>${row.baseline.toFixed(2)}</td><td>—</td><td>${s.step<4?'—':opticalChange(row.relativePercent,r.limit)+'%'}</td></tr>`).join('')}</tbody></table>`
}

function waterPlot(s,r) {
  const data=r.readings
  const x=nm=>49+1.05*(nm-400)
  const y=p=>22+1.43*(100-p)
  const line=data.map(row=>x(row.nm)+','+y(row.percent).toFixed(3)).join(' ')
  return `<svg class="od-diagram" viewBox="0 0 392 206" role="img" aria-label="Percentage of light remaining from 400 to 700 nanometres">
    <defs><linearGradient id="od-spectrum">${colors.map((c,i)=>`<stop offset="${i/4}" stop-color="${c}"/>`).join('')}</linearGradient>
    <clipPath id="od-reveal"><rect width="0" height="170"/></clipPath></defs>
    ${[0,25,50,75,100].map(p=>`<path d="M49 ${y(p)}h315" stroke="#294250"/><text x="42" y="${y(p)+4}" text-anchor="end">${p}%</text>`).join('')}
    ${[400,500,600,700].map(n=>`<text x="${x(n)}" y="193" text-anchor="middle">${n}</text>`).join('')}
    <rect x="49" y="171" width="315" height="3" fill="url(#od-spectrum)"/>
    <g clip-path="url(#od-reveal)">
      <polygon fill="url(#od-spectrum)" opacity=".15" points="49,165 ${line} 364,165"/>
      <polyline stroke="url(#od-spectrum)" fill="none" stroke-width="3.2" stroke-linejoin="round" points="${line}"/>
    </g><circle r="4.3" fill="white"/>
  </svg>`
}

function waterCases(s) {
  return `<div class="od-cases">${[s.densityA,s.densityB].map((c,i)=>`<div>
    <b>${i?'B':'A'} · ${c.celsius} °C</b>
    <svg viewBox="0 0 113 124" aria-hidden="true">
      <defs><linearGradient id="od-fluid${i}"><stop stop-color="#65d5fc" stop-opacity=".17"/><stop offset=".75" stop-color="#73ccff" stop-opacity=".5"/><stop offset="1" stop-color="#92e9ff" stop-opacity=".28"/></linearGradient></defs>
      <path d="M18 14V107A38 10 0 0 0 94 107V14" fill="#45739128" stroke="#99b8c5"/>
      <ellipse cx="56" cy="14" rx="38" ry="10" stroke="#99b8c5" fill="#57778944"/>
      <path d="M21 39V105A35 9 0 0 0 91 105V39Z" fill="url(#od-fluid${i})"/>
      <ellipse cx="56" cy="39" rx="35" ry="9" stroke="#93eaff" fill="#5ed5ff77"/>
      <text x="56" y="81" text-anchor="middle" fill="white">100 mL</text>
    </svg>
    <strong>${s.step>=2+i?c.grams.toFixed(4)+' g':'—'}</strong></div>`).join('')}</div>`
}

function figure(s,r) {
  if(s.mode==='archive') {
    const item=archive[s.step-1]
    return `<div class="od-archive"><small>${icon('BookMarked',16)} ${item?'Stage '+item.stage:'Evidence review'}</small>
      <strong>${esc(item?.question||'Ivacaftor · VX-770')}</strong>
      <p>${esc(item?.limit||'The five stages group published findings from separate studies. The review does not start a new experiment.')}</p></div>`
  }
  if(s.mode==='density')return waterCases(s)
  if(s.mode==='optics')return s.step<2?glassDiagram(s):opticalTable(s,r)
  if(s.step>=3)return waterPlot(s,r)
  return `<div class="od-path"><span>400 nm</span><span>700 nm</span><i></i><strong>${s.length} m</strong><small>Modeled distance through water</small></div>`
}

// These modules register document listeners, so reuse a single lazy audio
// backend when switching between the lower panorama and the desk. A dictated
// question never starts playback. Only an explicit Read answer click does.
let speaker, mic, session
function microphone(){
  speaker??=voice()
  return mic??=dictation({on:true,listen:speaker.listen},{ask:(q,when)=>session?.ask(q,when)},text=>session?.notify(text),()=>session?.remember())
}

export function operatorDesk({command,close,sight,world,sendReview}) {
  sight=virtualSight(world,sight,true)
  const root=document.createElement('section')
  root.id='operatorDesk'
  root.setAttribute('aria-label','Moneta operator desk')
  root.innerHTML=`
    <header class="od-top">
      <div class="od-mark">${brand}<strong>Moneta</strong><small>Lab 01</small></div>
      <span class="od-name">Simulation · Operator desk</span>
      <nav aria-label="Display and references">
        ${control('watch','Scan','Live view')}
        ${control('visit-open','Footprints','Tour')}
        ${control('sources','LibraryBig','Sources')}
        <button data-do="hide" title="Show or hide controls on the center display">${icon('Eye',18)} Center controls</button>
        ${control('panorama','PanelBottomClose','Show panorama','od-outline')}
      </nav>
    </header>
    <section class="od-run" aria-label="Simulation controls">
      <div class="od-wait">Waiting for the center display…</div>
      <div class="od-instrument" hidden>
        <div class="od-intro">
          <div class="od-heading">
            <div class="od-kicker"><span class="od-state" role="status"></span><span class="od-id"></span><span class="od-category"></span></div>
            <h1></h1>
          </div>
          <div class="od-clock" aria-label="Elapsed and total simulation time"><span></span><small></small></div>
          <p class="od-question"></p>
        </div>
        <div class="od-transport">
          <div class="od-steps" role="group" aria-label="Simulation steps">
            ${Array.from({length:6},(_,i)=>`<button data-do="step-${i}"><span><i></i></span><b>${two(i+1)}</b><strong></strong></button>`).join('')}
          </div>
          <div class="od-controls">
            <button class="od-primary"></button>
            ${control('demo','AudioLines','Play all four with Iris','od-outline')}
            ${control('experiments','SlidersHorizontal','Experiments')}
            ${control('depth','Waves','<span>Half the light</span>')}
            <div class="od-speeds" role="group" aria-label="Playback speed">${rates.map(n=>`<button data-do="rate-${n}">${n}×</button>`).join('')}</div>
            <span class="od-push"></span>
            <button data-do="follow" title="Toggle automatic camera on the center display">${icon('Focus')} Follow</button>
            ${control('explain','Info','Explain')}
            <button data-do="report">${icon('FileText',18)}<span></span></button>
          </div>
        </div>
        <div class="od-live">
          <article class="od-note">
            <small class="od-kicker od-focus"></small>
            <h2></h2>
            <p class="od-body"></p>
            <h3></h3>
            <p class="od-why"></p>
          </article>
          <figure>
            <figcaption></figcaption>
            <div class="od-visual"></div>
            <div class="od-legend"></div>
          </figure>
        </div>
        <footer class="od-api">
          <span>${icon('Terminal',17)} <b>POST</b> <span class="od-endpoint"></span></span>
          <code></code>
          <small></small>
        </footer>
      </div>
    </section>
    <aside aria-label="Ask Iris">
      <header>${iris}<h2>Ask Iris</h2>${btn('clear','RotateCcw','Clear conversation')}</header>
      <div class="od-context"></div>
      <div class="od-chat"></div>
      <div class="od-notice" role="status" hidden></div>
    </aside>`
  document.body.append(root)
  const el=sel=>root.querySelector(sel)
  const get=cmd=>el('[data-do="'+cmd+'"]')
  const updateCard=cardDesk(root,world)
  const updateLesson=tourDesk(root)
  const updateDepth=depthDesk(el('.od-live'),sourceLink(['water-01'],modes.water.source))
  const updateWatch=watchDesk(root)
  const inspect=inspectionDesk(root,world,sendReview)
  const steps=[...root.querySelectorAll('.od-steps button')]
  const speeds=[...root.querySelectorAll('.od-speeds button')]
  for(const cmd of ['explain','report','experiments','depth','trace-depth'])get(cmd).title='Open on the center display'
  const set=(node,text)=>{if(node.textContent!==text)node.textContent=text}
  let state, stopped=false, scopedLibrary, timer, key='', tick='', contextKey='', promptKey='', readout
  const chat=companion(()=>state,{
    supported:Boolean(window.AudioContext||window.speechSynthesis),
    speak(text,force){if(!stopped&&force)speaker?.speak(text,true)}
  },refreshChat)
  session={ask:chat.ask,notify,remember:()=>state&&questionContext(state)}
  askFromCamera(world,el('.ow-stage canvas'),()=>state,(q,snapshot)=>{
    mic?.stop()
    chat.ask(q,snapshot).catch(e=>notify(e.message))
  })

  function notify(text){
    if(stopped)return
    const n=el('.od-notice')
    clearTimeout(timer)
    n.textContent=text
    n.hidden=false
    timer=setTimeout(()=>n.hidden=true,3200)
  }
  function refreshChat(){
    if(stopped||!state)return
    const old=el('#ask input')
    const focused=old&&document.activeElement===old
    const draft=old?.value||''
    const start=old?.selectionStart,end=old?.selectionEnd
    el('.od-chat').innerHTML=chat.html()
    const input=el('#ask input'),log=el('#answers')
    input.value=draft
    if(focused) {
      input.focus({preventScroll:true})
      input.setSelectionRange(start,end)
    }
    const salute=el('.salute')
    if(salute)salute.innerHTML=`<div class="od-flower">${iris}</div><h2>What would you like to know?</h2>
      <p>Ask about the selected exhibit, a reading or the reason for a step.</p>
      ${control('glossary','BookOpen','Browse glossary','linkBtn')}`
    get('clear').disabled=!!el('.thinking')||!!salute
    log.scrollTop=log.scrollHeight
  }
  function updateChat(s,d,selected,job){
    const focus=selected||d.focus
    const item=selected&&state.product!==productFor(selected)?.key&&atStation(selected,equipment.find(r=>r.key===state.product))
    const title=state.review?.title||!selected&&state.card?.label||item?.part||illustration(selected,state.product)?.part||exhibitName(focus,s)||'Simulation'
    const next=[title,!!selected,s.status==='idle',state.held,state.review?.serial].join('/')
    if(contextKey!==next){
      contextKey=next
      el('.od-context').innerHTML=`${icon('Crosshair',15)} ${state.held?'In hand':selected?'Selected':s.status==='idle'?'Preview':'Step focus'} <b>${esc(state.held||title)}</b>`
    }
    const prompts=[!!selected,!!job.series?.investigation,!!s.depth,!!state.held,state.lesson?.index,state.review?.serial,state.card?.clip].join('/')
    if(promptKey!==prompts){
      promptKey=prompts
      if(!el('#chat'))refreshChat()
      else el('.prompts').innerHTML=chat.prompts()
    }
  }
  function transport(s){
    const active=s.status==='running'||s.status==='paused'
    const primary=el('.od-primary')
    const paused=s.status==='paused'
    const [cmd,glyph,label]=active?['pause',paused?'Play':'Pause',paused?'Resume':'Pause']:
      s.status==='idle'?['start','Play','Start run']:['again','RotateCcw','Replay']
    primary.dataset.do=cmd
    primary.innerHTML=icon(glyph,18)+label
    get('demo').hidden=get('experiments').hidden=get('depth').hidden=active
    if(!active)get('depth').querySelector('span').textContent=s.depth?'New search':'Half the light'
    get('report').hidden=active||s.status==='idle'
    get('report').querySelector('span').textContent=s.status==='canceled'?'Run details':'Report'
    el('.od-speeds').hidden=get('follow').hidden=get('explain').hidden=!active
    speeds.forEach((b,i)=>b.setAttribute('aria-pressed',String(rates[i]===s.speed)))
    steps.forEach((b,i)=>{
      const title=stepLabels(s)[i]
      b.disabled=!active
      b.dataset.phase=i<s.step||s.status==='completed'?'done':i===s.step?'current':'later'
      b.setAttribute('aria-current',i===s.step?'step':'false')
      b.title=active?'Go to '+title:title
      b.querySelector('strong').textContent=title
      b.querySelector('i').style.transform='scaleX('+(b.dataset.phase==='done'?1:0)+')'
      b.querySelector('b').innerHTML=b.dataset.phase==='done'?icon('Check',14):s.mode==='archive'?'':two(i+1)
    })
  }
  function refresh(s,job,d){
    const mode=modes[s.mode],complete=s.status==='completed',idle=s.status==='idle',canceled=s.status==='canceled'
    const search=job.series?.investigation
    el('.od-wait').hidden=true
    el('.od-instrument').hidden=false
    root.dataset.status=s.status
    root.dataset.mode=s.mode
    el('.od-state').textContent=statusText[s.status]
    el('.od-id').textContent=(s.id||'')+(job.series?' · '+job.series.position+'/'+job.series.total:'')
    root.toggleAttribute('data-depth',!!s.depth)
    el('.od-category').textContent=s.depth?'Absorption model':modeSub[s.mode]
    el('h1').textContent=s.depth?'Half the light':mode.label
    el('.od-question').textContent=s.depth?'At '+s.depth.nm+' nm, how far does light travel in pure water before half or less remains?':search?.question||mode.subtitle
    el('.od-clock small').textContent=' / '+time(s.total)
    transport(s)
    el('.od-endpoint').textContent=job.series&&!search?'/api/playlist · item '+job.series.position:'/evaluate'
    el('.od-api code').textContent=JSON.stringify(search?.request||job.request)
    el('.od-api small').textContent=idle?'Preview':'Local API'
    tick=''
    readout=null
    updateDepth(s,d)
    // A running search may only use the observations already in its frame.
    if(s.depth)return
    const data=job.result??result(job.request)
    const detail=el('.od-note')
    const current=s.mode==='archive'&&s.step?'Stage '+(s.step-1):'Step '+two(s.step+1)
    el('.od-focus').textContent=(idle?'Preview':current)+'  /  '+(exhibitName(d.focus,s)||mode.name)
    detail.querySelector('h2').textContent=canceled?'Run stopped':complete?'Run result':d.title
    el('.od-body').textContent=canceled?'This run ended before the report. The display shows the last available step.':complete&&search?search.conclusion:complete?verdict(data):d.body
    detail.querySelector('h3').textContent=canceled?'Last step':complete?'How to read it':'Why this step?'
    el('.od-why').textContent=canceled?d.body:complete&&search?search.choice:d.why
    const ids=complete?data.sources:d.source
    const title=s.mode==='archive'?ids.length+' published source'+(ids.length===1?'':'s'):mode.source
    el('figcaption').innerHTML=sourceLink(ids,title)
    const visual=el('.od-visual')
    visual.innerHTML=figure(s,data)
    const legend=el('.od-legend')
    if(s.mode==='optics'){
      const rows=[...visual.querySelectorAll('tbody tr')]
      rows.forEach((tr,i)=>tr.style.setProperty('--color',colors[i]))
      readout=frame=>{
        rows.forEach((tr,i)=>{
          const current=frame.step===3&&frame.wave===nist.wavelengthsNm[i]
          const shown=frame.step>=4||frame.step===3&&frame.wave>=nist.wavelengthsNm[i]
          tr.classList.toggle('od-reading',current)
          set(tr.cells[2],shown?frame.values[i].toFixed(2):'—')
        })
        set(legend,frame.step<2?'Five wavelengths · illustrative colors':frame.step===3?
          frame.wave+' nm  /  '+frame.percent.toFixed(2)+'%':'Nominal '+frame.filter+'% filter  ·  Set 100')
      }
    }else if(s.mode==='water'){
      if(s.step<3)legend.textContent='61 wavelengths · absorption model'
      else{
        const clip=visual.querySelector('clipPath rect'),dot=visual.querySelector('circle')
        readout=frame=>{
          const sweep=frame.step===3
          const x=49+1.05*(frame.wave-400)
          clip.setAttribute('width',sweep?x+.25:392)
          dot.setAttribute('cx',x)
          dot.setAttribute('cy',22+1.43*(100-frame.percent))
          dot.style.display=sweep?'':'none'
          set(legend,sweep?frame.wave+' nm  /  '+frame.percent.toFixed(2)+'% remaining':'Light remaining by wavelength (nm)')
        }
      }
    }else legend.textContent=s.mode==='density'?'Calculated · air-free water':'Published evidence only'
  }
  function update({s,job,selected,product,held,lesson,eye,review}){
    if(stopped||!s||!job?.request)return
    if(s.status==='completed'&&job.result?.depth&&s.depth!==job.result.depth)s={...s,depth:job.result.depth}
    const research=inspect(review,eye)
    if(research){
      selected=research.id
      product=research.key
      held=null
      lesson=null
    }
    updateLesson(lesson,eye,['paused','running'].includes(s.status))
    const id=Object.hasOwn(guide,selected)?selected:''
    const changed=research?.serial!==state?.review?.serial||id!==state?.selected||product!==state?.product||held!==state?.held||lesson?.index!==state?.lesson?.index
    state={s,job,card:cardSubject(world,s),selected:id,product,sight:research?null:sight,held,lesson,review:research}
    const next=[s.id,s.mode,s.status,s.step,s.speed,s.year,s.filter,s.limit,s.length,state.card?.clip,
      s.densityA?.celsius,s.densityB?.celsius,job.series?.position,!!job.series?.investigation,
      s.depth?.nm,s.depth?.status,s.depth?.trace.length].join('/')
    if(key!==next){
      key=next
      const d=describe(s)
      refresh(s,job,d)
      updateChat(s,d,id,job)
    }else if(changed)updateChat(s,describe(s),id,job)
    updateCard(state)
    updateWatch(s,key)
    // Keep animation updates to a transform, the clock and a changed reading.
    const delta=[Math.floor(s.elapsed),Math.round(s.progress*1000),s.wave].join('/')
    if(delta===tick)return
    tick=delta
    set(el('.od-clock span'),time(s.elapsed))
    steps[s.step].querySelector('i').style.transform='scaleX('+s.progress.toFixed(3)+')'
    if(readout&&(s.wave!==lastWave||lastKey!==key))readout(s)
    lastWave=s.wave
    lastKey=key
  }
  let lastWave,lastKey
  function ask(question) {
    if(!question?.trim()||el('.thinking'))return
    mic?.stop()
    speaker?.stop()
    chat.ask(question.trim())
  }
  function forward(cmd){
    if(commands.has(cmd)||/^tour-[0-8]$|^visit-answer-[0-8]-[01]$/.test(cmd)||cmd==='products'||/^product-[a-z0-9]{1,28}$/.test(cmd)||(cmd.startsWith('look-')||cmd.startsWith('walk-'))&&Object.hasOwn(guide,cmd.slice(5))||
      /^decision-M-\d{4,12}$/.test(cmd))return command(cmd)
  }
  root.addEventListener('keydown',e=>{
    if(e.target.matches('input')){
      e.stopPropagation()
      if(e.key==='Escape'){mic?.stop();e.target.blur()}
    }else if(e.target.closest('button')&&(e.key===' '||e.key==='Enter'))e.stopPropagation()
  })
  root.addEventListener('submit',e=>{
    e.preventDefault()
    if(e.target.id!=='ask'||el('.thinking'))return
    const input=e.target.elements.q
    if(!input.value.trim())return
    const q=input.value
    input.value=''
    input.focus({preventScroll:true})
    ask(q)
  })
  root.addEventListener('click',async e=>{
    const button=e.target.closest('button')
    if(!button||button.disabled)return
    const {src,query,do:cmd}=button.dataset
    if(!cmd&&!src&&!query)return
    e.preventDefault()
    try{
      if(src||cmd==='sources'){
        mic?.stop()
        return void(scopedLibrary=library(src?src.split(','):[]))
      }
      if(query)return ask(query)
      if(cmd==='panorama')return close()
      if(cmd==='clear'){mic?.stop();speaker?.stop();return chat.reset()}
      if(cmd==='mic')return await microphone().toggle()
      if(cmd.startsWith('read-')){
        mic?.stop()
        speaker??=voice()
        speaker.prepare()
        return chat.read(+cmd.slice(5))
      }
      await forward(cmd)
    }catch{notify('That control is unavailable. Check the center display.')}
  })
  function destroy(){
    if(stopped)return
    stopped=true
    clearTimeout(timer)
    session=null
    mic?.stop()
    speaker?.stop()
    if(scopedLibrary?.isConnected)scopedLibrary.close()
    root.remove()
  }
  function shortcut(key){
    if(stopped||!state)return
    if(key==='i'){
      mic?.stop()
      el('#ask input')?.focus({preventScroll:true})
    }else if(key==='v'&&!el('#mic')?.disabled){
      el('#ask input')?.blur()
      microphone().toggle()
    }
  }
  return {update,destroy,shortcut,cancelQuestion:()=>mic?.stop()}
}
