import './lab.css'
import './look.css'
import {choices as carryable} from '../scene/hand.js'
import {inspectByHand} from './hand.js'
import {arrange} from './worktop.js'
import {rulerText,drawMarks} from './live-ruler.js'
import {collection,chooseCopy,portableSelection} from './collection.js'
import {hitRecord,rackAddress,itemTitle,hoverText,isAccessory} from './item-hit.js'
import {walkIndicator} from './walking.js'
import {cameraDefaults,cameraValue} from '../comfort.js'
import {roomAudio} from '../ambience.js'
import {floorPlan} from './plan.js'
import {equipmentRegister,cleanSearch} from './register.js'
import {productFor,byStation} from '../products.js'
import {decision,decisionData,questionForm,questionHint} from './inquiry.js'
import {study} from './study.js'
import {drawing} from './drawing.js'
import {atlas} from './drawing-index.js'
import {assembly} from './assembly.js'
import {fits} from './fits.js'
import {evidenceLens} from './evidence-lens.js'
import {densityLens} from './density-lens.js'
import {runConsole,presets} from './console.js'
import {ocular} from './ocular.js'
import {microscopy} from './microscopy.js'
import {opticsLens} from './optics-lens.js'
import {waterLens} from './water-lens.js'
import {route, tour, reference,autoLabel} from './tour.js'
import {dictation} from './dictate.js'
import * as T from 'three'
import {stations} from '../world.js'
import {guide} from '../guide.js'
import {isDepth,depthRequest} from '../depth.js'
import {watchWindow} from './monitor.js'
import {virtualSight,askFromCamera} from './camera-questions.js'
import {setupDepth,progressDepth} from './depth-search.js'
import {modes,archive,frame,describe,defaultRequest,duration,offset,normalize,stepLabels} from '../model.js'
import {library} from './library.js'
import {roomSight,questionContext} from './sight.js'
import {voice,companion,verdict} from './guidebook.js'
import {views as viewpoints} from '../sphere/views.js'
import {inspect,setup,activity,logbook,record,catalog,help,glossary} from './panels.js'
import {cardSubject} from './card-reply.js'
import {$,$$,btn,icon,esc,brand,iris,time,api,download,modeIcons} from './shared.js'
const zoneNames={room:'Room overview',arm:'Robotic arm',reader:'Optical reader',rack:'Filter stand',water:'Water & light',microscope:'Microscope',fridge:'Refrigerator',desk:'Review desk',incubator:'Incubator',sink:'Wash station',terminal:'Request terminal',tubes:'Test tubes',scope:'Teaching microscope'}
const welcomePins={arm:[-.019,1.67,-.573],water:[-2.49,1.2,-.87],scope:[1.6,1.15,-3.628]}
const mapIds=['arm','water','fridge','microscope','desk','incubator','sink','terminal','tubes']
const shortLabel=mode=>mode==='optics'?'Optical bench':mode==='archive'?'Discovery archive':mode==='density'?'Water mass':'Water & light'
export function install(w,nav,redraw,idle){
  const hud=$('#hud')
  const indicator=walkIndicator(nav)
  let onFoot=false
  const say=voice()
  const roomSounds=roomAudio(w,nav,say)
  let job=idle,s=frame(idle),last=performance.now(),panel='',selected='',picked=null,follow=true,
    requested=defaultRequest,recordOpen=null,pageKey='',previousStep=-1,previousId='',wasRunning=false,
    toast,lastText='',forceUpdate=false,linked=false,received=false,confirmed=false,
    pins=true,measure=false,points=[],lastHover='',minimized=Boolean(w.card),optionsOpen=false,visible=true
  let depthNm=650,traceCount=-1
  let panelSerial=0,tourIndex=0,answers=[],entries=[],decisionJob=null,clickFrame=null
  let guided=false,visitTimer=0,visitRevision=0,returnStop=null,pausedStop=0
  let walkingLesson=null,centerLesson=false,deskConnected=false,onDesk=false
  // Only yield the center HUD to a connected, visible notebook. Switching the
  // notebook back or losing a peer always brings the current stop back here.
  function lessonState(connected){
    deskConnected=Boolean(connected)
    const walking=!!(nav.onFoot&&walkingLesson),index=walking?walkingLesson.index:tourIndex
    const teaching=deskConnected&&(walking||panel==='tour')&&!w.plan&&!inHand.active&&!w.sphere?.active
    const dock=teaching&&!centerLesson
    if(onDesk!==dock){
      onDesk=dock
      document.body.classList.toggle('monetaTeaching',dock)
    }
    if(!teaching)return
    return {index,walking,auto:walking||guided,answers,center:centerLesson,remaining:walking?walkingLesson.remaining:0,
      goal:stations[route[index][0]][1]}
  }
  api('/api/sources').then(data=>entries=data).catch(()=>{})
  // Several register records share a single exhibit mesh (e.g. the iMac
  // and pen). Keep the explicit choice until a different object is picked.
  let chosenProduct=null,selectedCell=''
  function select(id,group,record=null,cell=''){
    selected=id
    const list=w.exhibits.get(id)
    // A station shortcut should frame a representative still at the station.
    picked=group||list?.find(g=>!g.userData.onWorktop)||list?.[0]
    chosenProduct=record?.place===id?record:null
    selectedCell=cell
  }
  const placedSelection=()=>w.worktops.items.find(o=>o.item.node===picked||
    (selected==='desk'||selected==='ppe'||selected==='rack')&&o.item.id===selected&&o.item.key===chosenProduct?.key)
  const placedHit=item=>w.worktops.find(item.worktop)?.item
  const recordForHit=item=>placedHit(item)?.record||hitRecord(item)
  const activeProduct=()=>selected?(chosenProduct||productFor(selected,picked))?.key:''
  const sight=virtualSight(w,w.sight||roomSight(w))
  const context=()=>({s,card:cardSubject(w,s),selected:w.handPose?.id||table.item?.id||selected,job,product:w.handPose?.key||table.item?.key||activeProduct(),held:w.handPose?.name,sight,
    lesson:panel==='tour'?{index:tourIndex}:panel==='chat'&&returnStop?{index:returnStop.index}:undefined})
  let spoken=0
  const chat=companion(context,say,()=>{if(panel==='chat')open('chat')})
  const mic=dictation(say,{async ask(text,when){
    spoken++
    try{await chat.ask(text,when)}finally{spoken--}
  }},notify,()=>questionContext(context()))
  const inHand=inspectByHand(w,redraw,nav,()=>({id:selected,group:picked,key:activeProduct()}),cmd=>dispatch(cmd).catch(error))
  const table=arrange(w,nav,redraw,(kind,o)=>{
    select(o.id,w.exhibits.get(o.id)?.[o.index],o.record)
    if(kind==='chat')open('chat')
    else if(kind==='talk')dispatch('talk').catch(error)
    else inHand.open(o.code)
  })
  const active=()=>['paused','running'].includes(job.status)
  const blocked=()=>!!w.sphere?.active||!!$('#library,dialog[open]')
  const consoleView=runConsole({
    state:()=>({job,s,linked}),show:()=>open('admin'),control,
    play:requests=>send(requests[0],requests),notify
  })
  const redrawAction=()=>redraw(2.2)
  hud.innerHTML=`<div id="vignette"></div>
    <header id="top">
      <button id="logo" data-do="home" aria-label="Moneta home">${brand}<span>Moneta</span><em>LAB 01</em></button>
      <nav class="plate" id="nav">
       <button data-do="home" aria-label="Walk" title="Walk">${icon('Footprints',16)}<span>Walk</span></button>
       <button data-do="plan" aria-label="Plan" title="Floor plan">${icon('Map',16)}<span>Plan</span></button>
       <button data-do="catalog" aria-label="Equipment" title="Equipment">${icon('Box',16)}<span>Equipment</span></button>
       <button data-do="admin" aria-label="Console" title="Simulation console · K">${icon('Activity',16)}<span>Console</span></button>
      </nav>
      <div class="plate" id="tools">
       <button data-do="sources" aria-label="Sources" title="Reference library">${icon('LibraryBig',17)}<span>Sources</span></button>
       ${btn('log','History','Run log')+btn('help','CircleHelp','Controls and settings')+btn('fullscreen','Maximize','Full screen')}
      </div>
    </header>
    <div id="points"></div>
    <div id="side" class="plate">
      ${btn('focus','LocateFixed','Return to starting view')+btn('sphere','Orbit','360° renders · R')+btn('pins','MapPin','Show or hide markers')+btn('measure','Ruler','Measure two surfaces')+btn('posture','PersonStanding','Stand, crouch or crawl')+btn('voice','VolumeX','Toggle narration')+btn('monitor','PictureInPicture2','Virtual camera · O')}
    </div>
    <section id="dock" aria-label="Run controls"></section>
    <div id="guideBar"><div id="hints"><kbd>W A S D</kbd> Move <i></i> ${icon('Mouse',15)} Drag to look <i></i> Click to inspect</div>
      <button data-do="chat" class="askButton plate">${iris} <span>Ask Iris</span><kbd>I</kbd></button>
    </div>
    <aside id="panel" class="plate" hidden></aside>
    <section id="planInfo" class="plate" hidden></section>
    <div id="toast" role="status" hidden></div>
    <div id="hover" hidden></div>
    <div id="measureHelp" class="plate" hidden></div>
    <svg id="rulerOverlay" width="100%" height="100%"></svg>
    <div id="stick" aria-label="Touch joystick"><span></span></div>
    <button id="reveal" data-do="hide" hidden>${icon('Eye')} Show controls</button>`
  const aside=$('#panel'),dock=$('#dock'),tooltip=$('#hover')
  const monitor=watchWindow(hud,redraw,cmd=>dispatch(cmd).catch(error))
  askFromCamera(w,$('#watchWindow canvas'),context,(q,snapshot)=>{
    if(guided)stopVisit()
    monitor.small()
    mic.stop()
    if(panel!=='chat')open('chat')
    chat.ask(q,snapshot).catch(error)
  })
  const layout=floorPlan({hud,w,nav,redraw,project,stations})
  function notify(text){
    const t=$('#toast')
    clearTimeout(toast)
    t.textContent=text
    t.hidden=false
    toast=setTimeout(()=>t.hidden=true,3200)
  }
  function updateNav(){
    const a=['catalog','admin'].includes(panel)?panel:w.plan?'plan':'home'
    for(const b of $$('#nav button'))b.classList.toggle('chosen',b.dataset.do===a)
    for(const [act,state] of Object.entries({pins,measure,voice:say.on,posture:nav.low,monitor:monitor.active})){
      const b=$('#side [data-do="'+act+'"]')
      b.classList.toggle('marked',state)
      b.setAttribute('aria-pressed',String(state))
    }
    $('#side [data-do="voice"]').innerHTML=icon(say.on?'Volume2':'VolumeX')
    hud.classList.toggle('hasPanel',!!panel)
    hud.classList.toggle('isPlan',w.plan)
    hud.classList.toggle('isRun',active())
    hud.classList.toggle('minimal',!visible)
    $('#reveal').hidden=visible
    $('#planInfo').hidden=!w.plan || !!panel
    setPins()
    layout.update(w.plan&&!panel)
    redraw(.65)
  }
  function hidePanel(){
    mic.stop()
    ++panelSerial
    if(panel==='tour')stopVisit()
    clickFrame=null
    aside.classList.remove('inspectLeft')
    panel=''
    forceUpdate=true
    aside.hidden=true
    aside.innerHTML=''
    if(inHand.active)document.querySelector('#inHand .hc-surface')?.focus({preventScroll:true})
    if(document.activeElement?.tagName==='BUTTON')document.activeElement.blur()
    updateNav()
  }
  function makeRequest(){
    const f=$('#request')
    if(!f)return requested
    const input=Object.fromEntries(new FormData(f).entries())
    for(const k of ['length','limit','year','first','second'])if(k in input)input[k]=Number(input[k])
    return normalize({mode:requested.mode,...input})
  }
  function inquiryRequest(){
    const f=$('#inquiry')
    return {mode:'optics',find:'first-crossing',filter:f.elements.filter.value,limit:Number(f.elements.limit.value)}
  }
  function depthInput(){
    return depthRequest({mode:'water',find:'half-light',nm:Number($('#depthRequest').elements.nm.value)})
  }
  function ordinary(input,r){
    if(!isDepth(input))return input
    return {mode:'water',length:r?.length??(job.id&&s.depth?s.length:1)}
  }
  function snippet(){
    if($('#depthRequest')){
      depthNm=depthInput().nm
      $('#depthNm').value=depthNm+' nm'
      $('#depthRequest').style.setProperty('--hl-position',(depthNm-400)/3+'%')
    }
    requested=makeRequest()
    if($('#distance'))$('#distance').value=requested.length.toFixed(1)+' m'
    $('#snippet').textContent=`curl -sS ${location.origin}/evaluate \\\n  -H 'Content-Type: application/json' \\\n  -d '${JSON.stringify($('#inquiry')?inquiryRequest():$('#depthRequest')?depthInput():requested)}'`
  }
  function open(type,info){
    nav.stopWalk()
    if(nav.look.active)nav.look.stop()
    mic.stop()
    const token=++panelSerial
    visible=true
    if(measure)toggleMeasure()
    if(w.plan && type!=='catalog')nav.toggleMap(false)
    tooltip.hidden=true
    if(type==='chat'&&panel==='tour')returnStop={index:tourIndex,top:$('#panelBody')?.scrollTop||0}
    else if(type!=='chat'||panel!=='chat')returnStop=null
    if(panel==='tour'&&type!=='tour')stopVisit()
    if(type!=='inspect'||panel!=='inspect'){
      clickFrame=null
      aside.classList.remove('inspectLeft')
    }
    panel=type
    aside.hidden=false
    optionsOpen=false
    const placed=type==='inspect'&&placedSelection()
    const accessory=type==='inspect'&&(!!selectedCell||isAccessory(selected,picked,chosenProduct))
    const [label,title]=({
      depth:['Autonomous search','Half the light'],props:['Dry objects','Choose an object'],investigate:['Optical bench','Ask a question'],decision:['Archive search','Why these records?'],admin:['Local simulation','Console'],glossary:['Visitor guide','Glossary'],tour:['Guided tour · '+(tourIndex+1)+' / '+route.length,''],inspect:placed?['On the worktop',placed.item.name]:[accessory?guide[selected].title:'Equipment',itemTitle(selected,picked,chosenProduct,selectedCell)],experiments:['Local API','Experiments'],chat:['Lab companion','Iris'],help:['Moneta · Lab 01','Visitor guide'],catalog:[Object.keys(guide).length+' exhibits','Equipment'],log:['Local history','Run log'],record:['Run report',''],step:['Live explanation','']
    })[type]
    let html=''
    if(type==='inspect')html=inspect(selected,w,picked,chosenProduct,placed,selectedCell)+reference(selected,entries,activeProduct())+'<button data-do="chat" class="linkBtn inlineChat">'+iris+' Ask Iris about this object</button>'
    if(type==='admin')html=consoleView.draw()
    if(type==='glossary')html=glossary()
    if(type==='tour')html=tour(tourIndex,answers,w,entries,guided)
    if(type==='step')html=s.depth?progressDepth(s):questionHint(job)+activity(s)
    if(type==='depth')html=setupDepth(depthNm,active())
    if(type==='decision')html=decision(decisionJob)+`<button class="secondary full" data-do="job-${decisionJob.id}">View ${decisionJob.request.year} record</button>`
    if(type==='investigate')html=questionForm(requested,active())
    if(type==='help')html=help(w.quality,say,roomSounds,nav.visitor)
    if(type==='experiments')html=setup(requested,active())
    if(type==='chat'){
      html=chat.html()
      if(returnStop)html=html.replace('<div id="chat">',`<div id="chat"><button class="resumeVisit" data-do="resume-visit">${icon('ArrowLeft',15)} Back to stop ${returnStop.index+1} · ${guide[route[returnStop.index][0]].title}</button>`)
    }
    if(type==='catalog')html=catalog(onFoot)
    if(type==='props')html=collection(w,info)
    if(type==='log'||type==='record'){
      html='<p>Reading local records…</p>'
      api('/api/runs'+(type==='record'?'/'+info:'')).then(data=>{
        if(panelSerial!==token)return
        if(type==='record')recordOpen=data
        $('#panelBody').innerHTML=type==='log'?logbook(data):record(data,active())
      }).catch(e=>{if(panelSerial===token)$('#panelBody').textContent=e.message})
    }
    aside.dataset.type=type
    if(type==='inspect'){
      aside.dataset.exhibit=selected
      aside.dataset.product=activeProduct()||''
    }else{
      delete aside.dataset.exhibit
      delete aside.dataset.product
    }
    aside.innerHTML=`<div class="panelHead"><div><small class="tag">${label}</small>${title?`<h2>${title}</h2>`:''}</div><div class="line">${type==='chat'?btn('clear','RotateCcw','Clear chat')+btn('voice',say.on?'Volume2':'VolumeX','Toggle narration'):''}${btn('close','X','Close', '',19)}</div></div><div id="panelBody">${html}</div>`
    if(type==='chat'){
      const input=$('#ask input')
      $('#answers').scrollTop=$('#answers').scrollHeight
      if(!spoken&&innerWidth>=710&&!input.form.querySelector('button').disabled)input.focus({preventScroll:true})
    }
    if(['experiments','investigate','depth'].includes(type))snippet()
    if(type==='admin')consoleView.mount()
    updateNav()
    forceUpdate=true
  }
  function inspectObject(id,group,center=true,record=null,cell=''){
    if(!(id in guide))return
    select(id,group,record,cell)
    follow=false
    if(center){clickFrame=null;aside.classList.remove('inspectLeft');nav.focus(id)}
    open('inspect')
  }
  function gripChanged(){
    if(panel!=='inspect'&&panel!=='tour')return
    const a=w.actions.get(selected)?.[0]
    const b=a&&aside.querySelector('[data-do="act-0"]')
    if(b&&b.textContent.trim()!==a.label)b.innerHTML=icon('Hand')+' '+esc(a.label)
  }
  function action(i){
    const a=w.actions.get(selected)?.[i]
    if(!a)return
    const name=a.fn(picked)
    if(name)a.label=name
    if(panel==='inspect'||panel==='tour'){
      const b=aside.querySelector('[data-do="act-'+i+'"]')
      if(b)b.innerHTML=icon('Hand')+' '+esc(a.label)
    }
    redrawAction()
  }
  function liveFocus(){
    const id=describe(s).focus
    if((s.mode==='archive'&&s.step>0)||job.series?.investigation){
      if(!panel)open('step')
    }
    if(s.mode==='water'&&id==='water'&&s.step>=2){
      if(nav.following!=='spectrum')nav.focus('spectrum')
    }else if(s.mode==='density'&&[2,3].includes(s.step)){
      if(nav.following!=='mass')nav.focus('mass')
    }else if(s.mode==='optics'&&s.step===2){
      nav.focus('arm')
    }else if(id!==nav.following)nav.focus(id)
  }
  function sync(data){
    const was=active()
    const old=job.id
    job=data||idle
    last=performance.now()
    const fresh=old!==job.id
    if(fresh&&active()){
      if(!received)follow=false
      confirmed=optionsOpen=false
      if(received&&['experiments','investigate','depth'].includes(panel))hidePanel()
      minimized=false
    }
    if(!active()&&was&&['experiments','investigate','depth'].includes(panel))open(panel)
    received=true
    redraw(.18)
  }
  const feed=new EventSource('/api/live')
  feed.onmessage=e=>{linked=true;sync(JSON.parse(e.data))}
  feed.onerror=()=>{if(linked)notify('The local server disconnected. Reconnecting…');linked=false}
  async function send(request,requests){
    if(active())return open('step')
    if(w.plan)nav.toggleMap(false)
    select('');follow=true
    if(measure)toggleMeasure()
    const data=requests?await api('/api/playlist',{requests}):await api('/evaluate',request)
    requested=ordinary(data.request);sync(data)
    if(panel)hidePanel()
    s=frame(data)
    if(request.mode==='archive'||request.find)open('step')
    renderDock(true)
  }
  async function control(action,value){
    if(!active())return
    const data=await api('/api/runs/'+job.id,{action,value})
    sync(data)
    if(action==='pause'||action==='cancel'||action==='seek'||action==='speed')say.stopStep()
    if(action==='resume'||action==='speed'||action==='seek'){
      const current=frame(data)
      if(current.progress<.15)say.step(current)
    }
    if(action==='speed'&&value>1&&say.on)notify('Step narration resumes at 1× or slower.')
  }
  function setPins(){
    const targets=measure||panel||!visible?[]:w.plan?mapIds:!pins?[]:(!active()&&nav.isHome&&!minimized)?Object.keys(welcomePins):[]
    const root=$('#points')
    const key=Number(w.plan)+targets.join('/')
    if(root.dataset.key===key)return
    root.dataset.key=key
    root.innerHTML=targets.map(id=>`<button class="pin ${id==='arm'?'mainPin':''}" data-do="inspect-${id}" data-pin="${id}" aria-label="Inspect ${zoneNames[id]}" title="${zoneNames[id]}"><i></i><span>${zoneNames[id]}</span></button>`).join('')
  }
  function renderDock(force=false){
    const mode=modes[s.mode]
    const key=[s.id,s.status,s.step,s.speed,follow,minimized,optionsOpen,panel==='step',confirmed].join('.')
    if(force||key!==pageKey){
      pageKey=key
      const d=describe(s)
      const floating=`<div class="line">${btn('min','PanelBottomClose','Minimize run controls','',16)}</div>`
      if(minimized||(!active()&&panel)){
        dock.innerHTML=`<button class="plate dockMini" data-do="min">${icon('PanelBottomOpen',17)} ${active()?d.title:'Run controls'}${active()?'<span id="timer"></span>':''}</button>`
      }else if(!job.id){
        dock.innerHTML=`<div class="plate welcome"><div class="line wide"><small class="tag"><b class="ready"></b> Simulation ready</small>${floating}</div>
          <h1>Autonomous wet lab</h1><button class="vvWelcome" data-do="full-visit/full" title="Room, glass and water, two published cases and an illustrated introduction">${icon('AudioLines',16)} <b>Full visit with Iris</b> <small>12:04</small> ${icon('ArrowRight',15)}</button>
          <div class="line startRow"><button class="primary" data-do="first-visit" title="Narrated walk · 9 stops · about 3 minutes">${icon('Footprints',16)} Walk with Iris <small>3 min</small></button>
          <button class="secondary" data-do="start" title="Replay archived glass readings · 52 seconds">${icon('Play',15)} Glass replay <small>52s</small></button></div>
          <div class="rrPair"><button data-do="oncology" class="listenAll" title="Read a published colorectal cancer study · Y">${icon('BookMarked',16)} Cancer study <small>2:28</small></button>
          <button data-do="demo" class="listenAll" title="Narrate all four examples">${icon('AudioLines',16)} Four examples <small>4:05</small></button></div>
          <div class="tourLine"><button class="subCase" data-do="tour-0" title="Self-guided tour · T">${icon('Map',15)} Tour stops</button><button class="subCase" data-do="experiments">${icon('FlaskConical',15)} Experiments</button><button class="subCase" data-do="archive" title="Review published evidence for discovery stages 0 to 4">${icon('BookOpen',15)} Evidence 0–4</button></div></div>`
      }else if(!active()){
        const done=s.status==='completed'
        dock.innerHTML=`<div class="plate welcome result"><div class="line wide"><small class="tag">${done?icon('CheckCheck',14):icon('Square',12)} ${s.status} · ${s.id}</small>${floating}</div>
        <h2>${s.depth?'Half the light':mode.label}</h2>
        <p>${done?esc(verdict(job.result)):'The run stopped before a result was recorded.'}</p>
        <div class="line"><button class="primary" data-do="report">${icon('FileText')} ${done?'View report':'Run details'}</button>
        <button class="secondary" data-do="experiments">${icon('Plus')} New run</button>${btn('again','RotateCcw','Replay this request')}</div></div>`
      }else{
        const t=s.mode==='archive'&&s.step>0?'Stage '+(s.step-1):'Step '+(s.step+1)+'/6'
        dock.innerHTML=`<div class="plate liveDock">
          <div class="line wide"><small class="tag"><b class="ready ${s.playing?'pulse':'paused'}"></b>${s.id} · ${t} · ${s.depth?'Half the light':shortLabel(s.mode)}${job.series?' · '+job.series.position+'/'+job.series.total:''}</small><div class="line">${btn('explain','Info','Explain this step',panel==='step'?'marked':'',16)}${btn('min','PanelBottomClose','Minimize controls','',16)}</div></div>
          <div class="line wide titleLine"><h2>${d.title}</h2><span id="meter"></span></div>
          <p>${s.mode==='archive'&&s.step?archive[s.step-1].question:d.body}</p>
          <div class="segments">${stepLabels(s).map((a,i)=>`<button data-do="step-${i}" class="${s.step===i?'focus':i<s.step?'done':''}" title="Go to ${a}"><i></i><span>${a}</span></button>`).join('')}</div>
          <div class="bar line">
           ${btn('pause',s.playing?'Pause':'Play',s.playing?'Pause':'Resume','roundPlay')}
           <span id="timer"></span>
           <button class="speed" data-do="speed" title="Change playback speed">${s.speed}×</button>
           <button class="follow ${follow?'on':''}" data-do="follow" title="Toggle automatic camera">${icon('Focus',15)} ${follow?'Following':'Follow'}</button>
           <button data-do="explain" class="why">Why?</button>
           ${btn('stop','Square','Stop run','',14)}
          </div>
          ${confirmed?`<div class="stopRow">${job.series?.upcoming.length?'End playlist?':'End without a report?'} <button data-do="confirm">Stop run</button><button data-do="stop">Keep going</button></div>`:''}
          ${optionsOpen?`<div class="speeds">${[.25,.5,1,2,4,8].map(n=>`<button data-do="rate-${n}" class="${s.speed===n?'on':''}">${n}×</button>`).join('')}</div>`:''}</div>`
      }
      updateNav()
    }
    const timer=$('#timer')
    if(timer)timer.textContent=time(s.elapsed)+' / '+time(s.total)
    if($('#meter')){
      const mass=s.mode==='density'&&[2,3].includes(s.step)
      $('#meter').textContent=s.depth?s.depth.trace.length?s.wave+' nm · '+s.length.toFixed(1)+' m':s.wave+' nm':mass?(s.step===2?s.densityA:s.densityB).grams.toFixed(4)+' g':s.step===3&&['optics','water'].includes(s.mode)?s.wave+' nm · '+s.percent.toFixed(2)+'%':''
    }
    const seg=$('.segments .focus')
    if(seg)seg.style.setProperty('--pos',(s.progress*100)+'%')
  }
  function sample(now){
    const elapsed=job.elapsed+(job.status==='running'&&linked?Math.min(1.3,Math.max(0,now-last)/1000)*job.speed:0)
    s=frame(job,elapsed)
    const observed=s.depth?.trace.length??-1
    if(observed!==traceCount){
      traceCount=observed
      forceUpdate=true
      if(s.depth&&panel==='step'&&active()&&s.step===previousStep&&s.id===previousId){
        const body=$('#panelBody'),top=body.scrollTop
        body.innerHTML=progressDepth(s)
        body.scrollTop=top
      }
    }
    if(previousStep!==s.step||previousId!==s.id||wasRunning!==active()){
      const changedStep=previousStep!==s.step||previousId!==s.id
      previousStep=s.step;previousId=s.id;wasRunning=active()
      if(active()&&follow&&!w.plan&&!blocked())liveFocus()
      if(!w.reading?.active&&active()&&changedStep&&say.on)say.step(s)
      if(panel==='step' && active())open('step')
      if(job.status==='paused')say.stopStep()
      if(!active()){
        optionsOpen=confirmed=false
        if(panel==='step')open('record',s.id)
        if(panel==='record'&&recordOpen?.id===s.id)open('record',s.id)
        if(!w.reading?.active&&s.status==='completed' && say.on)say.speak(verdict(job.result),false,'step')
      }
      forceUpdate=true
    }
    if(monitor.active)monitor.step(s)
    if(panel==='admin')consoleView.update()
    if(forceUpdate||s.playing||pageKey!==[s.id,s.status,s.step,s.speed,follow,minimized,optionsOpen,panel==='step',confirmed].join('.')){
      renderDock(forceUpdate)
      forceUpdate=false
    }
    return s
  }
  function toggleMeasure(){
    measure=!measure;points=[]
    if(measure){
      if(nav.look.active)nav.look.stop()
      if(w.plan)nav.toggleMap(false)
      visible=true
      follow=false
      tooltip.hidden=true
      hidePanel()
    }
    const m=$('#measureHelp')
    m.innerHTML=`<span>${rulerText(points)}</span>${btn('measure','X','Close ruler')}`
    m.hidden=!measure
    drawMarks($('#rulerOverlay'),w.view,null)
    updateNav()
  }
  function project(v){
    const p=v.clone().project(w.view)
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2,p.z]
  }
  function after(){
    table.outline()
    nav.look.after()
    for(const b of $$('.pin')){
      const id=b.dataset.pin
      const [x,y,z]=project(new T.Vector3(...(w.plan?stations[id][1]:welcomePins[id])))
      b.hidden=z< -1||z>1||x<24||x>innerWidth-24||y<78||y>innerHeight-35
      b.style.left=x+'px';b.style.top=y+'px'
      const name=b.firstElementChild.nextElementSibling
      name.style.left=x>innerWidth-142?'auto':''
      name.style.right=x>innerWidth-142?'calc(100% + 6px)':''
      if(w.plan&&innerWidth<760){
        name.style.left='50%'
        name.style.right='auto'
        name.style.transform='translateX(calc(-50% + '+(x<55?55-x:x>innerWidth-55?innerWidth-55-x:0)+'px))'
      }else{name.style.transform=''}
    }
    if(w.plan)layout.after()
    if(measure)drawMarks($('#rulerOverlay'),w.view,points)
  }
  function pick(item){
    if(measure){
      if(points.length===2)points=[]
      points.push(item.hit.point.toArray())
      $('#measureHelp span').textContent=rulerText(points)
      redraw(.35)
      redraw();return
    }
    const prop=placedHit(item),product=recordForHit(item),cell=rackAddress(item)
    if(w.plan){inspectObject(item.id,item.group,!prop,product,cell);return}
    if(item.id==='screen'&&s.mode==='archive'&&[3,4].includes(s.step)&&active()){open('step');return}
    if(!prop && panel==='tour' && item.id===selected){select(item.id,item.group);action(item.action??0);return}
    const same=panel==='inspect'&&item.group===picked&&selectedCell===cell&&chosenProduct?.key===product?.key
    const anchor=item.hit?.point?.clone()
    const hitObject=item.hit?.object||item.group
    if(anchor){
      const lens=w.inputCamera?w.view:w.view.clone()
      if(!w.inputCamera)lens.clearViewOffset()
      anchor.project(lens)
    }
    inspectObject(item.id,item.group,false,product,cell)
    if(anchor){
      const point=hitObject.worldToLocal(item.hit.point.clone())
      clickFrame={x:(anchor.x+1)*.5,y:(1-anchor.y)*.5,hitObject,point,id:item.id}
      // A horizontal offset in Panorama would break continuity at both
      // bezels. Move the card away from a click on the far right instead.
      aside.classList.toggle('inspectLeft',!!(w.inputCamera&&innerWidth>920&&clickFrame.x<=1&&clickFrame.x*innerWidth>innerWidth-aside.offsetWidth-115))
    }
    if(['desk','rack'].includes(item.id)&&['maul','jotter'].includes(product?.key))return
    if(item.action!=null)action(item.action)
    else if(same&&(cell?cell==='A2':!isAccessory(item.id,item.group,product)))action(0)
  }
  function inspectionOffset(){
    if(nav.onFoot||nav.look.active||inHand.active||table.active||!visible||onDesk)return 0
    if(!panel)return active()&&!minimized&&innerWidth>900?-114:0
    const side=innerWidth>=760||innerHeight<520
    const usual=side?Math.min(218,aside.offsetWidth/2+10):Math.min(innerHeight*.18,aside.offsetHeight*.47)
    if(panel!=='inspect'||!clickFrame)return side?usual:-usual
    const target=side?clickFrame.x*innerWidth:clickFrame.y*innerHeight
    const end=side?aside.offsetLeft:aside.offsetTop
    const margin=Math.min(110,end*.155)
    const start=Math.min(end*.36,side?80:83)
    const shift=Math.max(target-end+margin,Math.min(usual,target-start-margin*.72))
    return side?shift:-shift
  }
  function hover(item,x,y){
    if(!item||measure||!visible){tooltip.hidden=true;return}
    const text=item.id==='screen'&&s.mode==='archive'&&[3,4].includes(s.step)&&active()?'Evidence drawing':hoverText(w,item)
    if(lastHover!==text){tooltip.textContent=text;lastHover=text}
    tooltip.hidden=!text
    tooltip.style.left=Math.max(12,Math.min(innerWidth-tooltip.offsetWidth-12,x+16))+'px'
    tooltip.style.top=Math.max(76,y-36)+'px'
  }
  function dismissPanel(){
    if(panel!=='chat'||!returnStop)return hidePanel()
    const {index,top}=returnStop
    say.stop()
    if(selected!==route[index][0]){
      select(route[index][0])
      nav.focus(selected)
    }
    tourIndex=index
    open('tour')
    $('#panelBody').scrollTop=top
  }
  function escape(){
    if(!visible){visible=true;updateNav();return true}
    if(measure){toggleMeasure();return true}
    if(panel){dismissPanel();return true}
    if(confirmed||optionsOpen){confirmed=optionsOpen=false;forceUpdate=true;return true}
    if(monitor.active){
      if(!monitor.small())monitor.show(false)
      updateNav();return true
    }
    if(!w.plan&&nav.following&&!active()){nav.home();return true}
    return false
  }
  function stopVisit(){
    visitRevision++
    clearTimeout(visitTimer)
    if(panel==='tour')say.stop()
    guided=false
    const foot=$('[data-do="visit-walk"]')
    if(foot)foot.hidden=false
    const button=$('[data-do="visit-auto"]')
    if(button){
      button.innerHTML=autoLabel(false)
      button.setAttribute('aria-pressed','false')
      button.title='Play the rest of the tour with Iris'
    }
  }
  function walkHere(id,arrive=()=>inspectObject(id,null,false),index=null,finish){
    if(!Object.hasOwn(guide,id)||blocked()){finish?.('blocked');return}
    if(measure)toggleMeasure()
    if(w.plan)nav.toggleMap(false)
    nav.stopWalk()
    stopVisit()
    follow=false
    const noRoute=()=>{
      const note=w.ctx.doorOpen?.()===false?'The office door is closed. Open it to cross the partition.':'No clear route. Check the doors and open drawers.'
      notify(note)
    }
    walkingLesson=null
    const result=nav.go(id,track=>{
      if(index!==null)walkingLesson={index,remaining:track.remaining}
      indicator.show(id,track,index)
    },state=>{
      walkingLesson=null
      indicator.close()
      finish?.(state)
      if(state==='arrived'){arrive();return}
      if(state==='blocked')noRoute()
      updateNav()
    })
    if(result)finish?.(result)
    if(result==='blocked')return noRoute()
    if(result==='low')return notify('Move clear of the worktop before starting a walk.')
    if(result)return
    if(panel)hidePanel()
    tooltip.hidden=true
    select(id)
    updateNav()
  }
  function visit(index,auto=false,read=false,walking=false,arrived=false){
    if(!Number.isInteger(index)||!route[index])return
    if(walking&&!arrived)return walkHere(route[index][0],()=>visit(index,auto,read,true,true),index)
    stopVisit()
    guided=auto
    pausedStop=index
    tourIndex=index
    const [id,title,body]=route[index]
    const version=visitRevision
    follow=false
    select(id)
    if(!arrived)nav.focus(id)
    open('tour')
    const text=title+(/[.?]$/.test(title)?' ':'. ')+body
    if(!auto&&!read&&!say.on)return
    if(auto)$('[data-do="visit-auto"]').title='Stop the narrated tour'
    say.prepare()
    // Let the camera reach the new exhibit before Iris names it.
    const play=()=>say.visit(id,text,auto?ok=>{
      if(!guided||version!==visitRevision||panel!=='tour')return
      if(!ok||blocked()||document.hidden){
        stopVisit()
        if(!ok&&!document.hidden)notify('Audio unavailable. Choose Next stop to continue.')
        return
      }
      if(index===route.length-1){
        stopVisit()
        pausedStop=0
        notify('Tour complete. Choose Glass replay to follow a request.')
        return
      }
      visitTimer=setTimeout(()=>{
        if(!guided||version!==visitRevision||panel!=='tour')return
        if(blocked()||document.hidden){stopVisit();return}
        visit(index+1,true,false,walking)
      },970)
    }:null)
    if(auto)visitTimer=setTimeout(()=>{
      if(version!==visitRevision||!guided||panel!=='tour')return
      if(blocked()||document.hidden){stopVisit();return}
      play()
    },arrived?400:590)
    else play()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){nav.stopWalk();if(guided)stopVisit()}})
  function view360(index=0){
    if(blocked()||!w.sphere)return
    if(w.plan)nav.toggleMap(false)
    if(measure)toggleMeasure()
    nav.keys.clear()
    nav.steer(0,0)
    hidePanel()
    w.sphere.open(index)
  }
  function resumeFromView(pose){
    if(location.hash.startsWith('#360'))history.replaceState(null,'',location.pathname+location.search)
    if(pose){
      follow=false
      visible=true
      minimized=true
      select('')
      nav.walk(pose.eye[0],pose.eye[2],-pose.heading,pose.pitch,pose.eye[1])
    }else if(active()&&follow)liveFocus()
    nav.keys.clear()
    updateNav()
  }
  function openAssembly(key='',furnished=false){
    if(furnished&&(selected!=='room'||w.plan))inspectObject('room',null,false)
    if(!assembly(w,selected,picked,redraw,part=>openStudy(null,part),key,furnished,()=>openAssembly('',!furnished),inspectObject))notify('This object has a single exterior.')
  }
  function showModel({id,which=0,key=''}){
    const object=w.exhibits.get(id)?.[which]
    if(!object)return
    inspectObject(id,object,true,key?byStation(id).find(p=>p.key===key):null)
    return openStudy(null,key)
  }
  function reviewTarget({op,id,which,key}){
    if(op==='studio')return showModel({id,which,key})
    if(op==='drawing')return openDrawing({id,which,key})
    const root=w.exhibits.get(id)?.[which]
    if(!root)return
    inspectObject(id,root,true,key?byStation(id).find(p=>p.key===key):null)
    if(op==='assembly')openAssembly(key)
  }
  function openDrawing(row,endStudy){
    if(!drawing(w,row,redraw,entries,next=>{
      if(endStudy){
        if(next.id===row.id&&next.which===row.which&&next.key===row.key)return
        endStudy()
      }
      showModel(next)
    }))notify('This object has no drawing at that position.')
  }
  function openStudy(fit=null,partKey=''){
    if(fit)inspectObject(fit.id,w.exhibits.get(fit.id)?.[fit.which])
    return study(w,selected,picked,action,redraw,group=>{
      if(group===picked)return
      select(selected,group)
      if(panel==='inspect')open('inspect')
    },fit?.ref,fit?.part||partKey,openAssembly,openDrawing)
  }
  w.reading.pace=()=>nav.visitor.walk
  w.reading.walkTo=(id,finish)=>walkHere(id,()=>{},null,finish)
  w.reading.canWalk=()=>!blocked()&&!w.plan&&!inHand.active&&!table.active&&!panel&&!nav.look.active&&!document.hidden
  w.reading.endWalk=()=>nav.stopWalk()
  w.reading.backToReview=tab=>dispatch('oncology',tab).catch(error)
  async function dispatch(cmd,reviewTab){
    if(!cmd)return
    if(cmd==='controller')return window.monetaController?.show()
    if(w.reading.walking&&(cmd==='chat'||cmd==='talk')){
      reviewTab=cmd==='talk'?'voice':'iris'
      cmd='oncology'
    }
    if(cmd==='full-visit'||cmd.startsWith('full-visit/')){
      if(blocked())return
      if(inHand.active)inHand.done()
      if(panel)hidePanel()
      if(w.plan)nav.toggleMap(false)
      nav.look.stop()
      nav.stopWalk()
      say.stop()
      follow=false
      const finished=()=>{forceUpdate=true;redraw(.8)}
      w.visit.open(cmd.split('/').slice(1).join('/'),finished,(id,tab,continuation)=>w.reading.open(id,finished,tab,continuation))
      return
    }
    if(cmd==='oncology'||cmd.startsWith('oncology/')){
      if(blocked())return
      if(panel)hidePanel()
      if(w.plan)nav.toggleMap(false)
      nav.stopWalk()
      say.stop()
      follow=false
      w.reading.open(cmd.split('/')[1]||'',()=>{forceUpdate=true;redraw(.8)},reviewTab)
      return
    }
    if(inHand.active&&!['voice','clear','talk','chat','close','mic','sources'].includes(cmd)&&!cmd.startsWith('read-'))inHand.done()
    if(cmd==='hide'&&deskConnected&&(panel==='tour'||walkingLesson)){
      centerLesson=!centerLesson
      redraw(.6)
      return
    }
    if(cmd==='visit-stop'){
      if(walkingLesson)nav.stopWalk()
      else if(panel==='tour')hidePanel()
      centerLesson=false
      return
    }
    if(cmd==='visit-halt'){
      if(walkingLesson)nav.stopWalk()
      else if(panel==='tour')stopVisit()
      return
    }
    if(/^visit-answer-[0-8]-[01]$/.test(cmd)){
      const [, ,i,n]=cmd.split('-')
      if(panel!=='tour'||tourIndex!==Number(i)||nav.onFoot)return
      cmd='answer-'+n
    }
    if(cmd==='visit-open')cmd='tour-'+pausedStop
    if(nav.onFoot&&!['pause','sound'].includes(cmd))nav.stopWalk()
    if(cmd==='first-visit'){
      say.prepare()
      return visit(0,true,false,true)
    }
    if(cmd==='visit-walk'&&panel==='tour'){
      say.prepare()
      return visit(tourIndex,true,false,true,true)
    }
    if(cmd==='visit-auto'&&panel==='tour'){
      if(guided)return stopVisit()
      say.prepare()
      return visit(tourIndex,true)
    }
    if(guided&&!['sound','fullscreen'].includes(cmd))stopVisit()
    if(cmd==='monitor'||cmd==='observe'){
      if(w.plan)nav.toggleMap(false)
      if(panel==='admin'||panel==='help'||innerWidth<=760)hidePanel()
      const show=cmd==='observe'||!monitor.active
      if(show&&measure)toggleMeasure()
      visible=true
      monitor.show(show)
      monitor.step(s)
      if(show&&innerHeight<=650)minimized=true
      updateNav()
      return
    }
    if(cmd==='look'){
      if(w.plan)nav.toggleMap(false)
      if(measure)toggleMeasure()
      follow=false
      const hint=panel==='inspect'?{id:selected,point:clickFrame?.id===selected?
        clickFrame.hitObject.localToWorld(clickFrame.point.clone()):null}:null
      if(panel)hidePanel()
      nav.look.start(hint)
      return
    }
    if(nav.look.active&&!['pause','sound'].includes(cmd))nav.look.stop()
    if(cmd==='sphere')return view360()
    if(cmd.startsWith('putback-')){
      table.takeBack(cmd.slice(8))
      hidePanel()
      return
    }
    if(cmd==='arrange'||cmd.startsWith('arrange-')){
      if(blocked())return
      if(w.plan)nav.toggleMap(false)
      if(measure)toggleMeasure()
      follow=false
      if(panel)hidePanel()
      mic.stop()
      table.open(cmd.slice(8)||placedSelection()?.code)
      return
    }
    if(cmd==='hold'||cmd.startsWith('hold-')){
      if(blocked())return
      if(w.plan)nav.toggleMap(false)
      if(measure)toggleMeasure()
      mic.stop()
      let code=cmd.slice(5)
      if(!code&&panel==='inspect'){
        const source=portableSelection(w,selected,picked,chosenProduct?.key)
        if(!source)return open('props','This item stays in place.')
        code=source.code
      }
      if(panel==='props')hidePanel()
      if(code&&panel==='inspect'){
        // A specific button can offer an empty copy while the first example
        // on the shelf contains illustrated water. Keep the chosen dry copy
        // selected when the visitor puts it back and presses U again.
        const exact=carryable(w).byId.get(code)
        if(exact&&selected===exact.id)inspectObject(exact.id,w.exhibits.get(exact.id)[exact.index],false,exact.record)
      }
      inHand.open(code)
      return
    }
    if(cmd==='products'||cmd.startsWith('product-')){
      mic.stop()
      return equipmentRegister({chosen:cmd.slice(8),entries,visit:(r,rotate,fit)=>{
        if(fit)return openStudy(fit)
        const list=w.exhibits.get(r.place)||[]
        const match=o=>o&&productFor(r.place,o)?.key===r.key
        const exact=w.details.filter(d=>d.id===r.place&&d.key===r.key)
        const detail=exact.find(d=>selected===r.place&&list[d.which]===picked)||exact[0]
        const part=(detail&&list[detail.which])||(selected===r.place&&match(picked)&&picked)||list.find(match)||list[0]
        inspectObject(r.place,part,true,r)
        if(rotate)openStudy(null,r.key)
      }})
    }
    if(cmd==='depth'){
      if(panel==='record'&&recordOpen?.depth)depthNm=recordOpen.depth.nm
      else if(s.depth)depthNm=s.depth.nm
      return open('depth')
    }
    if(cmd==='submit-depth'&&panel==='depth')return send(depthInput())
    if(cmd==='trace-depth')return active()?open('step'):job.id?open('record',job.id):open('depth')
    if(cmd==='depth-csv'&&recordOpen?.result?.depth){
      const d=recordOpen.result.depth
      const rows=[['trial','elapsed_s','wavelength_nm','absorption_per_m','distance_m','remaining_percent','above_half_m','at_or_below_half_m','next_m'],
        ...d.trace.map(({time,length,percent,lo,hi,next},i)=>[i+1,time,d.nm,d.perMetre,length,percent,lo,hi??'',next??''])]
      return download(rows.map(r=>r.join(',')).join('\r\n'),recordOpen.id+'-search.csv','text/csv')
    }
    if(cmd.startsWith('decision-M-')){
      const id=cmd.slice(9)
      const serial=panelSerial
      const candidate=job.id===id?job:await api('/api/runs/'+id)
      if(serial!==panelSerial||!candidate?.series?.investigation)return
      decisionJob=candidate
      return open('decision')
    }
    if(cmd.startsWith('cue-'))return consoleView.command(cmd,cmd==='cue-add'?makeRequest():undefined)
    if(cmd==='eyepiece'){mic.stop();return ocular()}
    if(cmd.startsWith('lens-')){
      mic.stop()
      if(cmd==='lens-micro')return microscopy()
      if(cmd==='lens-archive')return evidenceLens(s.mode==='archive'&&s.step>0?s.step-1:0,active()?null:r=>{requested=r;open('experiments')},say)
      const mode=cmd.slice(5)
      const req=(panel==='admin'&&consoleView.comparison)||(panel==='decision'&&decisionJob?.request)||(panel==='record'&&recordOpen?.request)||(panel==='experiments'&&makeRequest())||(job?.request?.mode===mode&&job.request)||requested
      const lens=mode==='water'?waterLens:mode==='density'?densityLens:opticsLens
      return lens(req.mode===mode?ordinary(req,panel==='record'?recordOpen?.result:job?.result):normalize({mode}),active()?null:r=>{requested=normalize(r);open('experiments')})
    }
    if(cmd.startsWith('tour-'))return visit(+cmd.slice(5))
    if(cmd.startsWith('answer-')){
      const top=$('#panelBody').scrollTop
      answers[tourIndex]=+cmd.slice(7)
      if(tourIndex===route.length-1)pausedStop=0
      open('tour')
      $('#panelBody').scrollTop=top
      $('.tourNav').scrollIntoView({block:'nearest'})
      return
    }
    if(cmd==='readtour'){say.prepare();return visit(tourIndex,false,true)}
    if(cmd==='select-walk'||cmd==='select-focus'){
      onFoot=cmd==='select-walk'
      for(const b of $$('.walkSwitch button'))b.setAttribute('aria-pressed',String(b.dataset.do===cmd))
      return
    }
    if(cmd.startsWith('walk-'))return walkHere(cmd.slice(5))
    if(cmd.startsWith('inspect-'))return panel==='catalog'&&onFoot?walkHere(cmd.slice(8)):inspectObject(cmd.slice(8))
    if(cmd.startsWith('look-')){
      follow=false
      const id=cmd.slice(5)
      if(id!==selected)select(id)
      nav.focus(selected)
      if(panel==='chat')$('#chat .prompts').innerHTML=chat.prompts()
      return
    }
    if(cmd.startsWith('act-'))return action(Number(cmd.slice(4)))
    if(cmd.startsWith('step-')){
      const to=Number(cmd.slice(5))
      await control('seek',to)
      if(!follow)nav.focus(describe({...s,step:to}).focus)
      return
    }
    if(cmd.startsWith('rate-')){optionsOpen=false;forceUpdate=true;return control('speed',+cmd.slice(5))}
    if(cmd.startsWith('read-')){say.prepare();return chat.read(+cmd.slice(5))}
    if(cmd.startsWith('job-'))return open('record',cmd.slice(4))
    switch(cmd){
      case 'drawings':return openDrawing({id:'arm',which:0,key:''})
      case 'drawing':{
        const which=Math.max(0,w.exhibits.get(selected).indexOf(picked))
        const detail=w.details.find(d=>d.id===selected&&d.which===which&&d.key===chosenProduct?.key)
        return openDrawing({id:selected,which,key:detail?.key||''})
      }
      case 'study':return openStudy(null,chosenProduct?.key)
      case 'assembly':return openAssembly(chosenProduct?.key)
      case 'cutaway':return openAssembly('',true)
      case 'demo':
        if(active())return open('step')
        if(!say.on)say.toggle()
        follow=true
        return send(presets[0].items[0],presets[0].items)
      case 'decision-csv':return download(decisionData(decisionJob),decisionJob.series.id+'-search.csv','text/csv')
      case 'investigate':
        if(panel==='experiments')requested=makeRequest()
        if(panel==='decision')requested=decisionJob.request
        if(panel==='record'&&recordOpen?.request)requested=ordinary(recordOpen.request,recordOpen.result)
        return open('investigate')
      case 'start':return send(defaultRequest)
      case 'again':return send(job.request)
      case 'replay':return send(recordOpen.request)
      case 'focus':case 'home':follow=false;select('');minimized=false;hidePanel();nav.home();break
      case 'plan':visible=true;follow=false;if(measure)toggleMeasure();hidePanel();nav.toggleMap();break
      case 'admin':if(panel==='admin')return hidePanel();return consoleView.go(0)
      case 'props':case 'glossary':case 'catalog':case 'log':case 'chat':case 'help':case 'experiments':
        if(panel===cmd)return dismissPanel()
        if(cmd==='experiments'&&job.id)requested=ordinary(job.request,job.result)
        return open(cmd)
      case 'water':case 'density':case 'optics':case 'archive':
        requested=cmd===requested.mode?requested:normalize({mode:cmd})
        return open('experiments')
      case 'talk':
        if(!visible){visible=true;updateNav()}
        if(panel!=='chat')open('chat')
        if($('#mic').disabled)return
        $('#ask input')?.blur()
        say.prepare()
        return mic.toggle()
      case 'mic':say.prepare();return mic.toggle()
      case 'sound':{
        if(!roomSounds.supported)return notify('Spatial audio is unavailable in this browser.')
        const off=roomSounds.on
        const playing=await roomSounds.toggle()
        notify(playing?'Room sounds on':off?'Room sounds off':'Audio unavailable. Click Room sounds to try again.')
        if(panel==='help')open('help')
        return
      }
      case 'voice':
        if(!say.supported)return notify('Speech is unavailable in this browser.')
        if(say.toggle()){
          if(active()&&s.playing&&s.speed<=1)say.step(s)
          else say.speak(panel==='inspect'?guide[selected].what:'Narration on. I will read each step at normal speed.',false,'step')
        }
        if(['help','chat'].includes(panel))open(panel)
        updateNav()
        return
      case 'hide':if(visible)mic.stop();visible=!visible;updateNav();return
      case 'sources':mic.stop();library();return
      case 'quality':
        if(window.monetaPano)return window.monetaPano.calibrate()
        w.qualityMode(w.quality==='studio'?'fast':'studio')
        return open('help')
      case 'fullscreen':
        if(window.monetaPano)return window.monetaPano.calibrate()
        if(document.fullscreenElement)await document.exitFullscreen()
        else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
        else notify('Use your browser’s full-screen control.')
        return
      case 'reset-camera':
        nav.adjust(cameraDefaults)
        for(const input of $$('[data-camera]')){
          const k=input.dataset.camera
          input.value=cameraDefaults[k]
          $('[data-value="'+k+'"]').textContent=cameraValue(k,cameraDefaults[k])
        }
        return
      case 'measure':return toggleMeasure()
      case 'posture':
        if(w.plan)nav.toggleMap(false)
        if(nav.level(nav.low?'x':'c')===false)return
        return notify(!nav.low?'Standing':nav.height===1.06?'Crouched':'Crawling')
      case 'min':if(panel&&!active()){hidePanel();minimized=false}else minimized=!minimized;break
      case 'pins':pins=!pins;updateNav();return
      case 'pause':return active()?control(job.status==='paused'?'resume':'pause'):send(job.request)
      case 'explain':return panel==='step'?hidePanel():open('step')
      case 'speed':optionsOpen=!optionsOpen;break
      case 'stop':confirmed=!confirmed;break
      case 'confirm':confirmed=false;say.stop();return control('cancel')
      case 'follow':case 'live':
        follow=cmd==='live'||!follow
        if(follow){
          select('')
          if(panel&&panel!=='step')hidePanel()
          liveFocus()
        }
        break
      case 'report':return open('record',job.id)
      case 'close':case 'resume-visit':return dismissPanel()
      case 'clear':return chat.reset()
      case 'json':return download(JSON.stringify(recordOpen,null,2),recordOpen.id+'.json')
      case 'csv':{
        const rows=recordOpen.result.readings,heads=Object.keys(rows[0])
        return download([heads,...rows.map(row=>heads.map(k=>row[k]))].map(row=>row.join(',')).join('\r\n'),recordOpen.id+'.csv','text/csv')
      }
      case 'copy':await navigator.clipboard.writeText($('#snippet').textContent);return notify('API request copied')
    }
    forceUpdate=true
  }
  const error=e=>notify(e.message)
  hud.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.dataset.src){if(guided)stopVisit();mic.stop();return library(button.dataset.src.split(','))}
    if(button.dataset.query)return chat.ask(button.dataset.query)
    if(button.dataset.do){e.preventDefault();button.blur();dispatch(button.dataset.do).catch(error)}
  })
  hud.addEventListener('submit',e=>{
    e.preventDefault()
    if(e.target.id==='request')send(makeRequest()).catch(error)
    if(e.target.id==='inquiry')send(inquiryRequest()).catch(error)
    if(e.target.id==='depthRequest')send(depthInput()).catch(error)
    if(e.target.id==='ask')chat.ask(new FormData(e.target).get('q'))
  })
  hud.addEventListener('input',e=>{
    if(e.target.matches('.pr-row select'))chooseCopy(e.target)
    if(e.target.dataset.camera){
      const k=e.target.dataset.camera
      const result=nav.adjust({...nav.visitor,[k]:+e.target.value})
      $('[data-value="'+k+'"]').textContent=cameraValue(k,result[k])
    }
    if(e.target.closest('#request,#inquiry,#depthRequest'))snippet()
    if(e.target.id==='glossaryFind'){
      const search=e.target.value.trim().toLowerCase()
      let n=0
      for(const row of $$('.concept')){
        row.hidden=!(row.textContent.toLowerCase().includes(search)||row.dataset.terms.includes(search))
        if(!row.hidden)n++
      }
      $('#noConcepts').hidden=!!n
    }
    if(e.target.id==='find'){
      let n=0
      for(const row of $$('.catalogRow')){
        row.hidden=!e.target.value.trim().split(/\s+/).every(t=>cleanSearch(row.dataset.find).includes(cleanSearch(t)))
        if(!row.hidden)n++
      }
      $('#noMatches').hidden=!!n
    }
  })
  aside.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();dismissPanel()}})
  function hotkey(k){
    if(measure&&(k==='backspace'||k==='delete')){
      points.pop()
      $('#measureHelp span').textContent=rulerText(points)
      redraw(.3)
      return true
    }
    const cmd=({'y':'oncology','o':'monitor','q':'measure','l':'look','u':'hold','j':'arrange','m':'plan','k':'admin','g':'glossary','t':'tour-'+pausedStop,' ':'pause','i':'chat','n':'sound','v':'talk','f':'follow','h':'hide','r':'sphere','?':'help'})[k]
    if(!cmd)return false
    if(k==='f'&&!active())nav.home()
    else dispatch(cmd).catch(error)
    return true
  }
  const stick=$('#stick')
  function steer(e){
    if(!stick.hasPointerCapture(e.pointerId))return
    const r=stick.getBoundingClientRect()
    let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
    const len=Math.max(24,Math.hypot(x,y))
    stick.firstElementChild.style.transform=`translate(${22*x/len}px,${22*y/len}px)`
    nav.steer(x/len,y/len)
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)}
  stick.onpointermove=steer
  stick.onlostpointercapture=()=>{nav.steer(0,0);stick.firstElementChild.style.transform=''}
  document.addEventListener('fullscreenchange',()=>{
    $('#tools [data-do="fullscreen"]').innerHTML=icon(document.fullscreenElement?'Minimize':'Maximize')
  })
  function routeLink(){
    if(blocked())return
    const route=location.hash.slice(1)
    if(!route)return
    if(route==='360'||route.startsWith('360/'))return view360(viewpoints.find(v=>v.key===route.slice(4))?.i||0)
    if(/^first-visit(?:\/full|\/V-\d{4,12}(?:\/replay)?)?$/.test(route))return dispatch(route.replace('first-visit','full-visit'))
    if(route==='oncology/medicine')return dispatch('oncology','medicine')
    if(route==='oncology/images')return dispatch('oncology','images')
    if(route==='oncology/360')return dispatch('oncology','seats')
    if(route==='oncology/film')return dispatch('oncology','film')
    if(/^oncology(?:\/R-\d{4,12})?$/.test(route))return dispatch(route)
    if(route==='tour')return dispatch('tour-0')
    if(route.startsWith('touch/')){
      const id=route.slice(6)
      const grip=[...w.grips.handles.values()].find(g=>g.id===id)
      if(!grip)return
      if(w.plan)nav.toggleMap(false)
      hidePanel()
      select(id)
      follow=false
      nav.focus(id)
      const part={room:'a blind’s bottom rail',incubator:'the outer door',fridge:'the refrigerator door',stool:'a seat',chair:'the chair back',partition:'the study door',drawer:'a drawer front'}[id]
      notify('Press and hold '+part+', then drag. Escape undoes the move.')
      return
    }
    if(route==='drawing'||route==='drawings')return dispatch('drawings')
    if(route.startsWith('drawing/')){
      const [,id,k,n]=route.split('/')
      if(/^D\d{1,3}$/i.test(id)){
        const row=atlas[Number(id.slice(1))-1]
        if(row)return openDrawing(row)
        return
      }
      const key=k==='whole'?'':k||''
      const which=n==null&&key?w.details.find(d=>d.id===id&&d.key===key)?.which:Number(n||0)
      if(w.exhibits.get(id)?.[which])return openDrawing({id,key,which})
      return
    }
    if(route.startsWith('study/')){
      const [,id,n]=route.split('/')
      return showModel({id,which:Number(n||0)})
    }
    if(route==='cutaway')return openAssembly('',true)
    if(route.startsWith('assembly/')){
      const [,id,n,key]=route.split('/')
      const target=w.exhibits.get(id)?.[Number(n||0)]
      if(target){inspectObject(id,target);return openAssembly(key)}
    }
    if(route.startsWith('part/')){
      const [,id,key,n]=route.split('/')
      const part=w.details.find(d=>d.id===id&&d.key===key&&(n==null||d.which===Number(n)))
      if(part){
        inspectObject(id,w.exhibits.get(id)[part.which],true,byStation(id).find(p=>p.key===key))
        return openStudy(null,key)
      }
    }
    if(route.startsWith('match/')){
      const [,ref,n]=route.split('/')
      const fit=fits.find(f=>f.ref===ref&&(n==null||f.which===Number(n)))
      if(fit)return openStudy(fit)
    }
    if(w.card&&route==='walk/'+w.card.station+'/'+w.card.plate){
      // Keep the picture unobstructed. The usual click still inspects the hardware.
      return walkHere(w.card.station,()=>{select('');updateNav();redraw()})
    }
    if(route.startsWith('walk/')&&Object.hasOwn(guide,route.slice(5)))return walkHere(route.slice(5))
    if(route==='products'||route.startsWith('product-'))return dispatch(route).catch(error)
    if(route==='playlist')return consoleView.go(1)
    if(route==='compare')return consoleView.go(2)
    if(route==='bench'||route.startsWith('bench/')){dispatch(route==='bench'?'arrange':'arrange-'+route.slice(6));return}
    if(route==='hand'||route.startsWith('hand/')){dispatch(route==='hand'?'hold':'hold-'+route.slice(5));return}
    if(['observe','admin','depth','investigate','glossary','catalog','props','sources','help','chat','log','plan','experiments','optics','water','density','archive'].includes(route))return dispatch(route).catch(error)
    if(route.startsWith('exhibit/')&&Object.hasOwn(guide,route.slice(8)))return inspectObject(route.slice(8))
    if(['lens-archive','lens-optics','lens-water','lens-micro','eyepiece','lens-density'].includes(route))return dispatch(route).catch(error)
  }
  window.addEventListener('hashchange',routeLink)
  renderDock()
  if(location.hash)setTimeout(routeLink,150)
  return {sample,after,hover,pick,escape,blocked,gripChanged,inHand,table,cancelQuestion:()=>mic.stop(),
    lookName:item=>placedHit(item)?.name||itemTitle(item.id,item.group,recordForHit(item),rackAddress(item)),
    lookAction:item=>{select(item.id,item.group,recordForHit(item),rackAddress(item));action(item.action)},
    lookInfo:item=>inspectObject(item.id,item.group,false,recordForHit(item),rackAddress(item)),resumeFromView,hotkey,notice:notify,listen:dt=>roomSounds.update(dt),
    remote:(cmd,tab)=>dispatch(cmd,tab).catch(error),state:context,lessonState,reviewTarget,
    measuring:()=>visible&&measure?points:null,
    hints:()=>visible&&!measure&&!onDesk&&!nav.look.active,
    changed:()=>updateNav(),
    release:()=>{if(guided)stopVisit();follow=false;if(!job.id)minimized=true;tooltip.hidden=true;forceUpdate=true},
    offset:inspectionOffset}
}
