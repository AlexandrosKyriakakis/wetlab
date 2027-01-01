import {esc,icon,time} from './shared.js'
import {dictation} from './dictate.js'
import {voice,speechOffset} from './voice.js'
import {captions} from '../reading-captions.js'
import {readingVoice} from '../reading-voice.js'
import {chapters,caseRequest,readDuration,readStage,readStart,readEnd,positionAt} from '../reading.js'
import {reportHTML,reportMarkdown} from '../trial-report.js'
import {loadJournal,journalHTML,journalMarkdown} from '../visit/journal.js'
import {trialFigure,bindFigure} from './trial-figures.js'
import {readingImages} from './reading-images.js'
import {essayWriter} from './essay-writer.js'
import {unmatchedDrafts} from './essay-store.js'
import {trialReply} from './trial-questions.js'
import {seatReply} from './seat-questions.js'
import {roomSourceRows,fillRoomSources} from './seat-iris.js'
import {readingLayout,libraryCard,action,footnotes} from './reading-layout.js'
import {readingFilm,shots,framing} from './reading-film.js'
import {readingWalk} from './reading-walk.js'
import {replayFilm} from './reading-replay.js'
import './reading-room.css'
import {isSeat,surroundView} from './reading-surround.js'
import {lesson,properFrame} from '../oncology/lesson.js'
import {guidedRequest,introIsLive} from '../oncology/timeline.js'
import {staleReview,watchStudy} from '../oncology/watch.js'

const roles={left:'log',center:'watch',right:'chart',below:'write',single:'watch'}
const idle={id:'',mode:'oncology',status:'idle',step:0,progress:0,elapsed:0,total:readDuration,playing:false}
const valid=id=>/^R-\d{4,12}$/.test(id)
const date=d=>new Date(d).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})
const clock=d=>new Date(d).toISOString().slice(11,19)
function download(name,data,type){
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(new Blob([data],{type}))
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function request(path,data){
  const res=await fetch(path,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'})
  const reply=await res.json()
  if(res.ok)return reply
  if(res.status===409&&reply.active)return request('/api/reviews/'+reply.active)
  throw Object.assign(Error(reply.error||'The reading service is unavailable.'),{status:res.status})
}
export function readingRoom(w,redraw,role='single',tell=()=>{},projection){
  let view=null,nonce=0,shared=null,remoteId,requestClose
  const central=role==='single'||role==='center'
  const speech=voice()
  let peerScreen,walking=false
  function end(){
    peerScreen=null
    walking=false
    shared=null
    if(!view)return
    const last=view
    view=null
    const prior=location.href,disposed=last.stop()
    redraw(.8)
    if(central){
      const clear=()=>{
        if(view||prior!==location.href)return
        if(/^#oncology(?:\/|$)/.test(location.hash)||disposed&&location.hash==='#first-visit/full')
          history.replaceState(null,'',location.pathname+location.search)
      }
      if(disposed)disposed.then(clear)
      else clear()
      requestClose?.()
    }
  }
  function open(id='',after,tab,continuation){
    if(view){
      if(walking){
        changeMode(false,tab)
        if(valid(id))view.pin(id)
      }
      return
    }
    if(central){
      requestClose=after
      shared={nonce:++nonce,id:valid(id)?id:''}
    }
    view=display({w,redraw,role,central,id,changeMode,projection,send:value=>tell(value,nonce),close:central?end:()=>tell('back',nonce),speech,
      choose(next){
        if(central){shared={nonce:++nonce,id:next};redraw(.7)}
        else tell(next,nonce)
      }})
    if(tab==='images')view.showImages()
    if(tab==='film'&&central)view.playMovie()
    if(tab==='seats'&&central)view.place(true)
    if(tab==='medicine'&&central)view.primer(true)
    if(central&&tab?.startsWith('visit-')){
      view.visitMode(tab,continuation)
      view.place(true)
    }
    if(w.visit?.book.active)w.visit.book.raise()
  }
  function changeMode(walk,tab){
    if(!view||walk===walking||role==='below')return
    walking=walk
    view.move(walk,tab)
    redraw(1)
  }
  return {
    get active(){return !!view},get walking(){return walking},
    get surround(){return !!view?.seat||!!view?.medicine},
    get medicineReady(){return !!view?.medicineReady},
    get state(){
      if(!shared)return shared
      if(walking)return {...shared,walk:true,display:view.sim}
      if(view?.medicine)return {...shared,medicine:view.medicine}
      if(view?.seat)return {...shared,place:view.seat}
      return view?.spread?{...shared,images:true}:shared
    },
    get sim(){return walking&&peerScreen||view?.sim},
    open,close:end,prepare:()=>speech.prepare(),
    receive(info){
      if(central)return
      if(!info||!Number.isSafeInteger(info.nonce)||(info.id&&!valid(info.id))){
        if(view)end()
        return
      }
      if(!view||nonce!==info.nonce||remoteId!==info.id){
        nonce=info.nonce;remoteId=info.id
        if(view)view.pin(info.id,true)
        else open(info.id)
      }
      peerScreen=info.walk&&info.display?.mode==='oncology'&&Number.isInteger(info.display.step)&&info.display.step>=0&&info.display.step<6?info.display:null
      changeMode(!!peerScreen)
      if(properFrame(info.medicine)&&!peerScreen){view.primer(info.medicine);return}
      view.primer(false)
      if(role!=='below'){
        view.gallery(!!info.images&&!peerScreen)
        view.place(!peerScreen&&isSeat(info.place)?info.place:false)
      }
    },
    command(value,n){
      if(!central||!view||!shared||n!==shared.nonce)return
      if(value==='back'){end();return}
      if(value&&typeof value==='object'){view.remote(value);return}
      if(value!==''&&!valid(value))return
      view.pin(value,true)
      shared={nonce:++nonce,id:value}
      redraw(.7)
    }
  }
}
function display({w,redraw,role,central,id,changeMode,close,choose,speech,projection,send}){
  const root=document.createElement('dialog')
  root.id='readingRoom'
  root.dataset.role=role
  root.setAttribute('aria-label','KEYNOTE-177 · Reading room')
  root.innerHTML=readingLayout(role)
  const $=sel=>root.querySelector(sel),all=sel=>Array.from(root.querySelectorAll(sel))
  const btn=k=>$((k.startsWith('read')?'.rrChapters ':'')+'[data-rr="'+k+'"]')
  let ended=false,waiting=false,live=null,target=valid(id)?id:'',lookup=0
  let job=null,seenAt=0,selected=-1,stick=false,tab=roles[role],timer,editor,film,chartDisposer,noticeTimer
  let launch,watchId='',fromVisit='',carried=false
  let sim=idle,readingAloud=false,answerVoice=false,cc=false,narrated='',logged=0
  let chartId=-100,stageNotes='',pageToken=0,sseOpen=false
  let onFoot=false,tray,images,spread=false,beforeImages,spokenStep=-1,reel,surround,primerLesson
  function gallery(active){
    if(spread===active||role==='below'||role==='single')return
    const original=beforeImages||tab
    spread=active
    if(active){
      beforeImages=tab
      drawTab('images')
      images.select({left:0,center:1,right:2}[role])
    }else{
      if(tab==='images'&&original!==tab)drawTab(original)
      beforeImages=null
    }
    if(btn('spread'))btn('spread').setAttribute('aria-pressed',String(active))
    redraw(.75)
  }
  const edits=Array(5).fill(null)
  root.dataset.tab=tab
  document.body.append(root)
  root.showModal()
  document.documentElement.classList.add('rrOpen')
  function notice(text){
    const p=$('.rrNotice')
    p.textContent=text
    p.hidden=false
    clearTimeout(noticeTimer)
    noticeTimer=setTimeout(()=>{p.hidden=true},4200)
  }
  if(central)film=readingFilm(w,$('.rrFeed'),redraw,()=>sim)
  function leaveSeat(){
    if(!surround)return
    surround.close()
    surround=null
    const note=$('.rrNotice')
    $('.rrWork').append(note)
    if(!ended){
      film?.suspend(false)
      btn('place')?.focus({preventScroll:true})
    }
  }
  function primer(value){
    if(!value){
      if(!primerLesson)return
      primerLesson.close()
      primerLesson=null
      $('.rrWork').append($('.rrNotice'))
      if(central&&speech.on!==readingAloud)speech.toggle()
      if(!ended){
        film?.suspend(false)
        btn('medicine')?.focus({preventScroll:true})
      }
      return
    }
    if(primerLesson){
      if(!central)primerLesson.receive(value)
      return
    }
    microphone.stop()
    speech.stop()
    leaveSeat()
    finishReplay()
    if(central)drawTab('watch')
    film?.suspend(true)
    root.append($('.rrNotice'))
    primerLesson=lesson({w,redraw,root,central,projection,send,speech,stopMic:()=>microphone.stop(),frame:value,
      onNarration:on=>launch?.narration(on),
      async act(k){
        if(k==='guide'){
          const owner=primerLesson
          try{
            const next=await request('/evaluate',guidedRequest)
            if(ended||owner!==primerLesson)return
            if(!introIsLive(next)){
              notice('A separate review is running. Finish it before starting the combined reading.')
              return
            }
            target=''
            ++lookup
            live=next
            choose('')
            use(next)
            primerLesson?.join(next,true)
          }catch(e){notice(e.message)}
          return
        }
        if(k==='speak')return actionFor(k).catch(e=>notice(e.message))
        primer(false)
        if(k==='study')place(true)
      }})
    if(central&&introIsLive(job))primerLesson.join({...job,intro:{...job.intro,elapsed:job.intro.elapsed+Math.max(0,performance.now()-seenAt)/1000}},readingAloud)
    if(central&&!launch){
      const owner=primerLesson
      launch=watchStudy({role,speech,request,notice,
        active:()=>!ended&&primerLesson===owner,
        ready:()=>owner.ready&&sseOpen&&!waiting,
        adopt(next,sound){
          if(staleReview(job,next))next=job
          if(protectWriter(next))return
          watchId=next.id
          target=next.id
          ++lookup
          cc=true
          narrated=''
          selected=readStage(next)
          stick=false
          readingAloud=sound
          if(speech.on!==sound)speech.toggle()
          choose(next.id)
          use(next)
          if(introIsLive(next)){
            if(!sound)owner.startWithCaptions()
            owner.join(next,sound)
          }else{
            primer(false)
            place(true)
            runSpeech()
          }
          if(!sound&&next.status==='running')notice('Captions are on. Press N to enable Iris.')
          if(next.status==='completed')notice('Your review is complete. Press E for the essays.')
        }
      })
    }
  }
  async function seatAction(k){
    if(!central)return
    try{
      if(k==='back'){leaveSeat();return}
      await actionFor(k)
    }catch(e){notice(e.message)}
  }
  function place(value){
    if(!value)return leaveSeat()
    if(surround){
      if(!central)surround.receive(value)
      return
    }
    finishReplay()
    if(central)drawTab('watch')
    film?.suspend(true)
    root.append($('.rrNotice'))
    surround=surroundView({w,redraw,root,central,projection,act:seatAction,send,notice,stopMic:()=>microphone.stop(),frame:central?{sim}:value})
    tick()
  }
  function move(walk,name){
    leaveSeat()
    finishReplay()
    onFoot=walk
    film?.suspend(walk)
    document.documentElement.classList.toggle('rrOpen',!walk)
    if(walk){
      root.close()
      if(!central)return
      tray=readingWalk({
        restore:n=>w.reading.backToReview(n),
        leave:()=>{w.reading.endWalk?.();close()},
        guide:name==='tour',
        stop:()=>w.reading.endWalk?.(),
        available:()=>w.reading.canWalk(),
        pace:()=>w.reading.pace(),
        route:(key,finish)=>w.reading.walkTo?.(key,finish)
      })
      tick()
      if(name!=='tour'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)tray.walk()
    }else{
      tray?.close()
      tray=null
      root.showModal()
      if(central){
        drawTab(name==='voice'?'iris':name||tab)
        if(name==='iris')$('.rrAsk input').focus()
        if(name==='voice'){speech.prepare();microphone.toggle()}
        if(name==='write'&&editor){stick=true;editor.focus()}
      }
    }
  }
  function watchText(scene){
    if(tab!=='watch'||ended)return
    const card=libraryCard(job,selected,'watch',scene)
    if(stageNotes===card)return
    const node=$('.rrWatchCard')
    node.innerHTML=card
    node.scrollTop=0
    stageNotes=card
  }
  function finishReplay(){
    if(!reel)return
    reel.close()
    reel=null
    watchText()
    if(!onFoot)film?.suspend(false)
    redraw(.35)
  }
  function showReplay(stage=-1,play=true){
    if(tab!=='write'&&tab!=='watch')drawTab('watch')
    if(tab!=='write'&&tab!=='watch')return
    if(reel)return reel.goto(stage)
    microphone.stop()
    speech.stop()
    spokenStep=-1
    const inEssay=tab==='write'
    const host=inEssay?$('.rrNotesLeft'):$('.rrFilmArea')
    const closeReel=()=>{
      finishReplay()
      if(inEssay&&editor&&selected>=0)editor.focus()
      else (btn('repeat')||btn('tab-watch'))?.focus({preventScroll:true})
    }
    film?.suspend(true)
    reel=replayFilm(host,{stage,play,close:closeReel,onScene:watchText})
    watchText(stage)
    if(innerWidth<=740)host.scrollIntoView({block:'nearest'})
    if(inEssay&&editor&&selected>=0){stick=true;editor.focus()}
  }
  const context=()=>({job,stage:selected,lesson:primerLesson?.step,guided:primerLesson?.guided,...(surround?{seat:true,hit:surround.hit}:{})})
  const microphone=dictation(speech,{ask:(q,snap)=>ask(q,snap,true)},notice,context,root)
  const selectedText=()=>selected<0?'Reading request':'Chapter '+selected
  const held=()=>selected>=0&&selected!==readStage(job)
  function picture(){
    const k=film?.index??-1
    $('.rrLensName').textContent=(k<0?'Auto · ':'')+shots[k<0?framing(sim):k]
    all('[data-rr^=camera]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===k+1)))
  }
  // Stay on the essay being written while the live reading continues.
  // The speaker and chapter buttons can still replay an earlier section.
  const lecture=()=>tab==='write'&&job?.status==='running'
  function runSpeech(force=false){
    if(!readingAloud||!job||introIsLive(job)||job.status==='interrupted'||reel||primerLesson)return
    const live=lecture()
    const step=live&&!force?job.step:selected+1
    const key=job.id+'-'+(live?job.step:step)
    if(!force&&narrated===key)return
    narrated=key
    if(!force&&step===job.step&&job.status==='running'&&watchId===job.id){
      spokenStep=step
      const id=job.id
      speech.moment('reading-'+step,readingVoice[step],duration=>{
        if(id!==job?.id||job.step!==step)return Infinity
        const begin=readStart(step-1)
        const offset=Math.max(0,job.elapsed+(performance.now()-seenAt)/1000-begin)
        return speechOffset(offset,readEnd(step-1)-begin,duration)
      })
    }else if(force||(job.status==='running'&&step===job.step&&job.progress<.12)){
      spokenStep=step
      speech.reading(step,readingVoice[step])
    }else if(!live&&spokenStep!==step)speech.stopStep()
  }
  function tick(){
    if(ended)return
    let elapsed=0
    const liveStep=readStage(job)
    if(job){
      // Never reveal another chapter before its server event arrives.
      const limit=job.step===5?readDuration:readEnd(job.step-1)
      elapsed=job.status==='interrupted'||introIsLive(job)?job.elapsed:Math.min(limit,job.elapsed+Math.max(0,performance.now()-seenAt)/1000)
      const pinned=held()&&selected<liveStep
      const f=pinned?{step:selected+1,progress:1}:positionAt(elapsed)
      if(!pinned&&f.step!==job.step){f.step=job.step;f.progress=1}
      sim={...idle,...f,id:job.id,speed:1,playing:!pinned&&job.status==='running',status:pinned?'completed':job.status,
        elapsed:pinned?readEnd(selected):elapsed}
    }else sim=idle
    $('.rrTrack div').style.width=100*elapsed/readDuration+'%'
    $('.rrClock').textContent=time(Math.floor(elapsed))+' / '+time(readDuration)
    if(central&&tab==='watch'&&sim.playing&&!onFoot)redraw(.18)
    const voiceTime=speech.stepTime
    const track=voiceTime!=null&&spokenStep>=0?spokenStep:lecture()?job.step:selected+1
    const at=voiceTime??(track!==job?.step?Infinity:elapsed-(track===0?0:readEnd(track-2)))
    const line=cc&&job&&!introIsLive(job)&&job.status!=='interrupted'?captions[track]?.find(([a,b])=>a<=at&&at<b)?.[2]:''
    const ccBox=$('.rrCaption')
    if(line&&ccBox.textContent!==line)ccBox.textContent=line
    ccBox.hidden=!line
    const strip=$('.rrSubtitles')
    strip.hidden=!cc||!job||tab==='watch'||onFoot||!central||!!reel||(!line&&job.status==='completed')
    if(!strip.hidden){
      const label=track?'Ch. '+(track-1):'Request'
      const copy=line||''
      if(strip.dataset.ch!==label){
        strip.dataset.ch=label
        strip.firstElementChild.textContent=label
      }
      if(strip.lastElementChild.textContent!==copy)strip.lastElementChild.textContent=copy
    }
    tray?.change(sim,line,held())
    surround?.tick({state:sim,line,cc,voice:readingAloud,ready:sseOpen&&!waiting&&live?.status!=='running',current:liveStep,currentComplete:job?.status==='completed'})
  }
  function notes(state){
    edits[state.index]=state
    const b=btn('read'+state.index)
    b.dataset.draft=state.text?.trim()?'yes':'no'
    if(['unsaved','conflict','offline'].includes(state.state))b.dataset.issue='yes'
    else delete b.dataset.issue
  }
  function calendar(){
    const liveStep=readStage(job)
    const done=job?.status==='completed'
    root.dataset.step=String(liveStep+1)
    root.dataset.phase=!job?'entry':introIsLive(job)?'intro':'study'
    root.dataset.selected=String(selected)
    root.dataset.status=job?.status||'idle'
    root.dataset.sticky=String(stick)
    root.dataset.id=job?.id||''
    $('.rrToNow span').textContent=introIsLive(job)?'Introduction':job?.status==='interrupted'?'Interrupted':held()?'Follow live':!job?'Ready':done?'Complete':liveStep<0?'Accepted':'Live · '+liveStep
    if(held()&&done)$('.rrToNow span').textContent='Conclusion'
    $('.rrToNow').title=held()?'Follow the review again':'Return to the current chapter'
    $('.rrRecord span').textContent=(job?.stages.length??0)+' of 5 chapters presented'
    for(let i=0;i<5;i++){
      const button=btn('read'+i)
      button.setAttribute('aria-pressed',String(i===selected))
      button.dataset.phase=i<(job?.stages.length??0)?'filed':i===liveStep?'now':'later'
      button.disabled=i>liveStep
      const marker=button.querySelector('b')
      const code=(job?.visitId?'B':'')+i
      if(marker.textContent!==code)marker.textContent=code
      button.title=chapters[i].title+(i>liveStep?' · Opens automatically':'')
    }
    tick()
    picture()
    for(const [k,on] of [['answers',answerVoice],['speaker',readingAloud]]){
      if(!btn(k))continue
      btn(k).setAttribute('aria-pressed',String(on))
      btn(k).innerHTML=icon(on?'Volume2':'VolumeX',18)
    }
    btn('cc').setAttribute('aria-pressed',String(cc))
    for(const b of all('[data-rr=start],[data-rr=narrate],[data-rr=tour]'))b.disabled=waiting||live?.status==='running'||!sseOpen
    runSpeech()
  }
  function log(){
    const host=$('.rrEvents'),intro=job?.intro?.items||[]
    const rows=[...intro.map(item=>({type:'overview',label:item.title,at:item.filedAt})),...job?.events||[]]
    $('.rrEventsCount').textContent=rows.length?'UTC · '+rows.length+' entries':'Awaiting request'
    if(!rows.length){
      host.innerHTML='<p>Every chapter will leave its own source references, comparison, explanation and time on this computer.</p>'
      logged=0
      return
    }
    if(!logged)host.replaceChildren()
    if(rows.length===logged)return
    const follow=host.scrollHeight-host.clientHeight-host.scrollTop<80
    for(const event of rows.slice(logged)){
      const type={overview:'Illustration',accepted:'API',open:'Question',read:'Source',check:'Check',filed:'Filed',completed:'Complete'}[event.type]
      const index=event.stage
      const a=document.createElement(index!==undefined?'button':'div')
      a.className='rrRow'
      a.dataset.type=event.type
      if(index!==undefined)a.dataset.rr='read'+index
      a.innerHTML=`<time>${clock(event.at)}</time><span><b>${index===undefined?'':index+' · '}${esc(type)}</b>${esc(event.label)}</span>`
      host.append(a)
    }
    logged=rows.length
    if(follow)host.scrollTop=host.scrollHeight
  }
  function showSources(){
    const row=chapters[selected]
    $('.rrReference').innerHTML=`<span class="rrKicker">Public records · ${esc(selectedText())}</span>
      <h2>${row?esc(row.title):'Read the original sources'}</h2>
      <p>${row?esc(row.why):'The three dated reports describe the same study. All links lead to their publishers or public research archives.'}</p>
      ${footnotes(row?row.sources:['oncology-01','oncology-02','oncology-03','oncology-06'])}
      <small>Links open the original sites. The reading itself runs locally.</small>`
    $('.rrCurl').textContent='curl -X POST '+location.origin+'/evaluate \\'+
      '\n  -H "Content-Type: application/json" \\'+'\n  -d \''+JSON.stringify(caseRequest)+'\''
  }
  async function files(){
    const n=++pageToken
    const stageCount=job?.stages.length??0
    $('.rrExports').innerHTML=`<span class="rrKicker">Local records · ${job?.id||'No reading yet'}</span><h2>Keep your own copy</h2>
      <p>${job?stageCount+' of 5 chapters presented. ':''}A report includes the published findings, checks and sources. Each review saves its own copy on this computer.</p>
      ${job?`<div class="rrActions">${action('export-html','Download','Report','rrGo')+action('export-md','FileText','Markdown')+action('export-json','CodeXml','Activity JSON')}</div>
        <h4>Include your clinical essays</h4>
        <p>The essay book pairs five drafts with the trial. If you wrote on another display, let it finish saving first.</p>
        <div class="rrActions">${action('book-html','BookMarked','Essay book')+action('book-md','NotebookText','With essays · MD')}</div>
        <small>Open the downloaded HTML in a browser to read it offline, print it or save as PDF. Personal drafts stay separate from the automatic report.</small>`:''}
      ${job?.visitId?`<h4>Both notebooks · ${esc(job.visitId)} and ${esc(job.id)}</h4>
      <p>For each draft, wait for <b>Saved locally</b> on the display where you wrote it. Use <b>Retry</b> if offline or <b>Compare</b> if two drafts appear. Download again after editing.</p>
      <div class="rrActions">${action('journal-html','BookMarked','Study journal · All 10 essays','rrGo','Download both sets of saved essays as one printable HTML file')+action('journal-md','NotebookText','Journal · MD','', 'Download both sets of saved essays as Markdown')}</div>
      <div class="rrJournalNote" role="status" hidden></div>
      <h4>First visit · ${esc(job.visitId)}</h4><div class="rrActions">${action('discovery','NotebookTabs','Ivacaftor essays')}<a href="/api/visits/${esc(job.visitId)}.html" download>Visit record</a></div>`:''}
      <h4>Film and captions</h4>
      <div class="rrActions">${central?action('movie','Play','Watch film'):''}<small class="rrMediaLinks"><a href="/study-film" download>MP4 movie</a> · <a href="/study-captions" download>Captions</a></small></div>
      <h4>${live?.status==='running'?'Review in progress':'Start a fresh review'}</h4>
      <div class="rrActions">${live?.status==='running'?action('latest','Radio','Join live review','rrGo'):central?action('narrate','AudioLines','Start with Iris','rrGo')+action('tour','Footprints','Start on foot','','Start a narrated review and walk to each monitor automatically')+action('start','Play','Start review','','Start without narration'):action('start','Play','Start review','rrGo')}</div>`
    const host=$('.rrHistory')
    host.innerHTML='<small>Looking up saved reviews…</small>'
    try{
      const history=await request('/api/reviews')
      if(ended||n!==pageToken)return
      host.innerHTML=history.map(r=>`<button data-rr="history-${esc(r.id)}" aria-pressed="${r.id===job?.id}">
        <span><strong>${esc(r.title)}</strong><small>${r.status==='interrupted'?'Interrupted · ':''}${esc(date(r.startedAt))}</small></span><span>${esc(r.id)} · ${r.count}/5</span>${icon('ChevronRight')}</button>`).join('')||'<p>No saved reviews yet.</p>'
    }catch{host.textContent='Could not reach the local service.'}
  }
  async function combined(format,button){
    const {id,visitId}=job||{}
    if(!id||!visitId||button.disabled)return
    button.disabled=true
    try{
      const active=editor
      if(active)await active.flush()
      if(ended||job?.id!==id||job?.visitId!==visitId)return
      const book=await loadJournal(request,visitId,id)
      const local=active?await active.drafts():[]
      if(ended||job?.id!==id||job?.visitId!==visitId)return
      const current=book.groups[1].sections
      const pending=new Set()
      for(const [i,key] of [visitId,id].entries()){
        const saved=book.groups[i].sections.map(row=>row.draft)
        for(const index of unmatchedDrafts(key,saved))pending.add((i?'B':'A')+index)
      }
      for(const [i,row] of local.entries()){
        if(row.text!==current[i].draft.text&&row.state!=='saved')pending.add('B'+i)
      }
      const output=format==='md'?journalMarkdown(book):journalHTML(book)
      download(`Moneta-${visitId}-${id}-Journal.${format}`,output,format==='md'?'text/markdown;charset=utf-8':'text/html;charset=utf-8')
      const warning=pending.size?'This copy uses the saved versions. Check unsaved edits in '+[...pending].sort().join(', ')+', then download again.':''
      const status=$('.rrJournalNote')
      if(status){status.hidden=!warning;status.textContent=warning}
      notice(warning||'Downloaded both notebooks · '+book.written+' of 10 drafts contain writing')
    }finally{button.disabled=false}
  }
  async function save(cmd){
    if(!job)return
    const original=job
    const [kind,extension]=cmd.split('-')
    const personal=kind==='book'
    let drafts=null
    if(personal){
      if(editor){
        const writing=editor
        await writing.flush()
        if(ended||original.id!==job?.id)return
        drafts=await writing.drafts()
        try{
          const fresh=await request('/api/essays/'+original.id)
          drafts=drafts.map((d,i)=>d.state==='saved'&&fresh.drafts[i]?.version>d.version?fresh.drafts[i]:d)
        }catch{}
      }else drafts=(await request('/api/essays/'+original.id)).drafts
      if(ended||original.id!==job?.id)return
    }
    const data=extension==='json'?JSON.stringify(original,null,2):extension==='md'?reportMarkdown(original,drafts):reportHTML(original,drafts)
    download('Moneta-'+original.id+(personal?'-Essays':'-Review')+'.'+extension,data,{json:'application/json',md:'text/markdown;charset=utf-8',html:'text/html;charset=utf-8'}[extension])
  }
  function write(){
    if(!job){
      $('.rrWriter').innerHTML='<div class="rrNoEssay"><h3>Five local essays</h3><p>Each review has its own notebook. Start the reading to open yours, then choose any chapter you have reached.</p>'+action('start','Play','Start review','rrGo')+'</div>'
      return
    }
    if(!editor){
      $('.rrWriter').replaceChildren()
      editor=essayWriter($('.rrWriter'),{readingId:job.id,onStatus:notes,series:job.visitId?'B':''})
    }
    const i=Math.max(0,selected)
    editor.select(i,chapters[i].prompt)
  }
  function drawTab(n){
    if(ended)return
    if(n==='watch'&&!central)n=roles[role]
    const changed=tab!==n
    if(changed){leaveSeat();finishReplay()}
    if(tab==='write'&&changed)editor?.flush()
    if(tab==='iris'&&changed)microphone.stop()
    if(tab==='images'&&changed&&role==='center')gallery(false)
    tab=n
    root.dataset.tab=tab
    if(changed)root.classList.remove('rrWide')
    for(const p of all('[data-page]'))p.hidden=p.dataset.page!==n
    for(const b of all('nav [data-rr]'))b.setAttribute('aria-pressed',String(b.dataset.rr==='tab-'+n))
    const discovery=n==='write'&&job?.visitId?`<div class="rrEssayPath">
        <div>${job.status==='completed'?'Your ten essays':'Two notebooks'}</div>
        <div class="rrActions">${action('discovery','NotebookTabs','Ivacaftor · A0–A4','','Open the ivacaftor essays at A0')+
          (job.status==='completed'?action('studyFirst','BookOpen','Study · B0–B4','','Start the KEYNOTE-177 essays at B0'):'')}</div>
        <small>${job.status==='completed'?'Choose a notebook to start at its first prompt. Download all ten essays in Reports.':'A0–A4 cover ivacaftor. B0–B4 follow a separate study of pembrolizumab.'}</small>
      </div>`:''
    const learn=central&&n==='watch'&&!reel?
      '<div class="rrActions rrMedicineLink">'+action('medicine','Lightbulb','The medicine','', 'See a T cell and follow the checkpoint explanation · M')+'<small>1 min 38 s</small></div>':''
    const card=discovery+libraryCard(job,selected,n,reel?.mark)+learn
    const articles={watch:'.rrWatchCard',log:'.rrLogIntro',write:'.rrWritingIntro',iris:'.rrTalkCard'}
    if(articles[n]&&(changed||stageNotes!==card)){
      const node=$(articles[n])
      node.innerHTML=card
      node.scrollTop=0
      stageNotes=card
    }
    if(n==='chart'&&selected!==chartId){
      chartDisposer?.()
      const plot=$('.rrChart')
      chartId=selected
      if(selected<0||job?.status==='interrupted'){
        plot.innerHTML='<article class="rrNoFigure">'+card+'</article>'
        chartId=-100
      }else{
        plot.innerHTML=trialFigure(selected)
        chartDisposer=bindFigure(plot)
      }
    }
    if(n==='images')images??=readingImages($('.rrImages'))
    if(n==='log')log()
    if(n==='source')showSources()
    if(n==='files')files()
    if(n==='write')write()
    if(changed){
      const page=$('[data-page="'+tab+'"]')
      page.scrollTop=0
      if(tab==='log')$('.rrEvents').scrollTop=$('.rrEvents').scrollHeight
    }
    calendar()
    redraw(.6)
  }
  function releaseEditor(){
    editor?.destroy()
    editor=null
    edits.fill(null)
    for(let i=0;i<5;i++){delete btn('read'+i).dataset.draft;delete btn('read'+i).dataset.issue}
  }
  function use(next){
    if(ended)return
    const oldId=job?.id,previous=selected
    if(staleReview(job,next))return
    if(oldId!==next?.id){
      if(oldId)finishReplay()
      releaseEditor()
      stick=false;logged=0;chartId=-100
      stageNotes='';narrated=''
      $('.rrMessages').innerHTML='<p class="rrMsg">I can explain what each figure measures, why the dates matter, and what the study can tell us about a cure. I use this reading and its cited definitions.</p>'
    }
    let intoStudy=false
    if(central&&primerLesson?.guided&&(!introIsLive(next)||primerLesson.guided!==next?.id)){
      intoStudy=next?.id===primerLesson.guided&&next.status!=='interrupted'
      if(intoStudy){readingAloud=primerLesson.sound;cc=primerLesson.captions}
      primer(false)
    }
    job=next
    seenAt=performance.now()
    if(carried&&job?.id&&(job.id!==watchId||job.status!=='running')){
      carried=false
      // Release before leaving the original native fragment. Do not
      // overwrite an intervening navigation or a reader's explicit exit.
      const prior=location.href
      launch.cancel().then(()=>{
        if(!ended&&job?.id&&prior===location.href&&location.hash==='#first-visit/full')
          history.replaceState(null,'',location.pathname+location.search+'#oncology/'+job.id)
      })
    }
    if(central&&fromVisit&&fromVisit===job?.id){
      fromVisit=''
      if(introIsLive(job)){
        primer(true)
        primerLesson?.setCaptions(cc)
      }
    }
    if(central&&primerLesson&&introIsLive(job))primerLesson.join(job,readingAloud&&!primerLesson.guided)
    if(!stick||selected<0||selected>readStage(job))selected=readStage(job)
    if(selected>=0&&tab==='write'&&document.activeElement?.matches('.rrWriter textarea'))stick=true
    if(previous!==selected||oldId!==job?.id)film?.turn(-1)
    drawTab(tab)
    if(intoStudy){place(true);runSpeech()}
  }
  function connection(ok){
    sseOpen=ok
    $('.rrConnection').textContent=ok?'':'Connecting…'
    $('.rrConnection').hidden=ok
    calendar()
  }
  function protectWriter(next){
    if(!job?.id||job.id===next?.id||!editor)return false
    const active=tab==='write'&&document.activeElement?.matches('.rrWriter textarea')
    const dirty=edits.some(e=>e?.editedHere&&['limit','conflict','unsaved','pending','saving','offline'].includes(e.state))
    if(!active&&!dirty)return false
    target=job.id
    notice('Your notebook is still open. Choose Reports to change reviews on this display.')
    return true
  }
  let pinTimer
  async function pin(selectedId,remote=false,attempt=0,commit=null){
    if(ended)return
    clearTimeout(pinTimer)
    const n=++lookup
    const future=valid(selectedId)?selectedId:''
    if(remote&&future&&protectWriter({id:future}))return
    target=future
    try{
      const next=await request('/api/reviews/'+(future||'current'))
      if(ended||n!==lookup)return
      if(future&&next?.id!==future)throw Error('Unexpected reading')
      if(!future)live=next
      if(remote&&protectWriter(next)){calendar();return}
      use(next)
    }catch(e){
      if(n!==lookup||ended)return
      if(future){
        // A handoff or a historical notebook must never fall through to a different live ID.
        if(e.status>=400&&e.status<500&&e.status!==408&&e.status!==429){
          if(commit&&job?.id)target=job.id
          notice('Could not open '+future+'. '+e.message)
          return
        }
        if(!attempt)notice('Reconnecting to '+future+'…')
        pinTimer=setTimeout(()=>{
          if(!ended&&n===lookup&&target===future)pin(future,true,attempt+1,commit)
        },Math.min(10000,2400*(attempt+1)))
        return
      }
      if(remote&&protectWriter(live))return
      target=''
      use(live)
      notice(e.message)
    }
    if(!ended&&n===lookup&&target===future)commit?.()
  }
  function select(i,lock){
    if(i>readStage(job)||i< -1)return
    selected=i
    stick=lock
    film?.turn(-1)
    if(tab==='files')drawTab(roles[role])
    else drawTab(tab)
    if(reel&&i>=0)reel.goto(i)
    else if(lock&&readingAloud)runSpeech(true)
  }
  function ask(question,snap=context(),spoken=false){
    const q=question.trim()
    if(!q)return
    const reply=snap.seat?seatReply(q,snap):trialReply(q,snap)
    const messages=$('.rrMessages')
    const references=readRefsSafe(reply.refs)
    const heading=/^(?:Chapter|View) \d · /.test(reply.title)?'Previous scene':Number.isInteger(snap.lesson)?'The medicine · View '+(snap.lesson+1):snap.stage<0?'Reading request':'Chapter '+snap.stage
    messages.insertAdjacentHTML('beforeend',`<p class="rrMsg rrUser">${esc(q)}</p>
      <div class="rrMsg"><span class="rrKicker">${heading}</span><h4>${esc(reply.title)}</h4>
      <p>${esc(reply.body)}</p>${references}</div>`)
    if(snap.seat)fillRoomSources(messages.lastElementChild)
    messages.scrollTop=messages.scrollHeight
    if(spoken||answerVoice)speech.speak(reply.body,true)
    $('.rrAsk input').value=''
  }
  function readRefsSafe(refs){
    if(!refs?.length)return ''
    return '<details><summary>Sources</summary>'+footnotes(refs)+roomSourceRows(refs)+'</details>'
  }
  async function run(autoWalk=false){
    if(waiting)return
    waiting=true
    if(readingAloud)speech.prepare()
    calendar()
    try{
      const next=await request('/evaluate',caseRequest)
      if(ended)return
      target=''
      lookup++
      live=next
      choose('')
      use(next)
      drawTab(roles[role])
      if(autoWalk&&central)changeMode(true,'tour')
    }catch(e){notice(e.message)}
    finally{waiting=false;if(!ended)calendar()}
  }
  function goBack(){
    if(primerLesson)return primerLesson.back()
    if(surround){if(central){if(!surround.dismiss())leaveSeat()}else send({seat:'back'});return}
    if(reel){$('.rrReelBack').click();return}
    if(root.classList.contains('rrWide')){
      root.classList.remove('rrWide')
      redraw(.5)
      return
    }
    if(tab!==roles[role])return drawTab(roles[role])
    close()
  }
  async function actionFor(cmd,el){
    if(cmd==='journal-html'||cmd==='journal-md')return combined(cmd.slice(8),el)
    if(cmd==='studyFirst'&&job?.visitId&&job.status==='completed'){select(0,true);editor?.focus();return}
    if(cmd==='discovery'&&job?.visitId)return w.visit.notebook(job.visitId,0)
    if(cmd==='close')return close()
    if(cmd==='walk'&&central)return changeMode(true)
    if(cmd==='medicine'&&central)return primer(true)
    if(cmd==='place'&&central)return place(true)
    if(cmd==='return-review')return $('.rrReelBack')?.click()
    if(cmd==='film-chart'||cmd==='film-essay'){
      const scene=reel?.mark
      if(scene>=0&&job?.status==='completed'){
        finishReplay()
        selected=scene
        stick=true
        film?.turn(-1)
        drawTab(cmd==='film-chart'?'chart':'write')
        if(tab==='write')editor?.focus()
      }
      return
    }
    if(cmd==='repeat')return showReplay(selected)
    if(cmd==='movie'&&central)return showReplay()
    if(cmd==='speaker'&&reel)finishReplay()
    if(cmd==='spread')return gallery(!spread)
    if(cmd==='start'||cmd==='narrate'||cmd==='tour'){
      if(cmd!=='start'){
        if(!readingAloud)readingAloud=speech.toggle()
        cc=true
      }else if(readingAloud)readingAloud=speech.toggle()
      return run(cmd==='tour')
    }
    if(cmd==='source'||cmd==='files')return drawTab(cmd)
    if(cmd.startsWith('tab-'))return drawTab(cmd.slice(4))
    if(cmd==='cc'){cc=!cc;calendar();return}
    if(cmd==='speak'){speech.prepare();return microphone.toggle()}
    if(cmd==='speaker'){
      readingAloud=speech.toggle()
      launch?.narration(readingAloud)
      if(readingAloud&&job){
        if(job.id===watchId&&!held()&&job.status==='running'){narrated='';runSpeech()}
        else runSpeech(true)
      }
      calendar()
      return
    }
    if(cmd==='answers'){
      answerVoice=!answerVoice
      if(answerVoice)speech.prepare()
      else speech.stop()
      calendar()
      return
    }
    if(cmd==='copy'){
      try{await navigator.clipboard.writeText($('.rrCurl').textContent);notice('Copied the request.')}
      catch{window.getSelection()?.selectAllChildren($('.rrCurl'));notice('Select Copy to keep this request.')}
      return
    }
    if(cmd==='latest'||cmd.startsWith('history-')){
      const key=cmd==='latest'?'':cmd.slice(8)
      // Announce the choice to other displays only after reading that
      // exact record. A slow reply must not supersede a subsequent choice.
      return pin(key,false,0,()=>{
        choose(key)
        drawTab(roles[role])
      })
    }
    if(cmd.startsWith('export-')||cmd.startsWith('book-'))return save(cmd)
    if(cmd.startsWith('ask'))return ask(el.textContent)
    if(cmd==='live'){select(readStage(job),false);return}
    if(cmd==='write'){
      drawTab('write')
      if(editor){stick=true;editor.focus()}
      return
    }
    if(cmd.startsWith('read')){
      const i=Number(cmd.slice(4))
      select(i,true)
      return
    }
    if(!film)return
    if(cmd==='reset')film.reset()
    if(cmd==='wide'){root.classList.toggle('rrWide');redraw(.5)}
    if(cmd==='larger'||cmd==='smaller')film.adjust(cmd==='larger'?1.25:.8)
    if(cmd.startsWith('camera')){film.turn(Number(cmd.at(-1))-1);picture()}
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-rr]')
    if(!b)return
    actionFor(b.dataset.rr,b).catch(err=>notice(err.message))
  })
  root.addEventListener('cancel',e=>{e.preventDefault();goBack()})
  function handleKey(e){
    e.stopPropagation()
    // Repeated native dialog cancel events can become non-cancelable.
    // Handle Escape from the question field here so only its panel closes.
    if(e.key==='Escape'&&!e.isComposing&&!document.fullscreenElement&&!e.target.matches('select,video')){
      e.preventDefault()
      if(!e.repeat)goBack()
      return
    }
    if(e.target.matches('input,textarea,select,video,[contenteditable]')||e.ctrlKey||e.altKey||e.metaKey)return
    if(primerLesson)return primerLesson.key(e)
    if(central&&!e.repeat&&e.key.toLowerCase()==='m'){e.preventDefault();primer(true);return}
    if(surround)return surround.key(e)
    const k=e.key.toLowerCase()
    if(e.repeat)return
    if(k==='v'&&tab==='iris'){e.preventDefault();speech.prepare();microphone.toggle();return}
    const shortcut={w:'watch',i:'iris',e:'write',a:'log',g:'chart',p:'images'}[k]
    if(shortcut){
      e.preventDefault();drawTab(shortcut)
      if(shortcut==='iris')$('.rrAsk input').focus()
    }
    if(/^[0-4]$/.test(k))select(+k,true)
    if(k==='y')close()
  }
  function unfocused(e){
    // Newly received chapter cards can replace the focused button. The
    // underlying room must not respond while the modal is in front of it.
    if(!ended&&root.open&&root.matches(':modal')&&(e.target===document.body||e.target===document.documentElement)){
      if(e.key==='Escape'){e.preventDefault();if(!e.repeat)goBack()}
      else handleKey(e)
    }
  }
  root.addEventListener('keydown',handleKey)
  document.addEventListener('keydown',unfocused,true)
  root.addEventListener('focusin',e=>{
    if(e.target.closest('.rrWriter')&&e.target.tagName==='TEXTAREA'&&selected>=0){stick=true;calendar()}
  })
  $('.rrAsk').addEventListener('submit',e=>{e.preventDefault();ask($('.rrAsk input').value)})
  const source=new EventSource('/api/reviews/live')
  source.onopen=()=>connection(true)
  source.onerror=()=>{if(!ended)connection(false)}
  source.onmessage=e=>{
    if(ended)return
    const next=JSON.parse(e.data)
    if(staleReview(live,next))return
    const changed=next?.id!==live?.id
    // Keep a writer on their existing reading if a fresh request arrives.
    if(changed&&!target)protectWriter(next)
    live=next
    if(!target||target===next?.id)use(next)
    else if(changed)calendar()
  }
  const foreground=()=>{
    if(document.hidden||ended)return
    if(job?.id===watchId&&job.status==='running'&&readingAloud)narrated=''
    pin(target,true)
  }
  document.addEventListener('visibilitychange',foreground)
  connection(false)
  use(null)
  if(target)pin(target)
  timer=setInterval(tick,118)
  return {get sim(){return sim},get spread(){return spread},get seat(){return surround?.frame},
    visitMode(mode,continuation){
      if(continuation){launch=continuation;carried=true}
      fromVisit=watchId=target
      cc=mode==='visit-voice'||mode==='visit-quiet'
      const sound=mode==='visit-voice'||mode==='visit-listen'
      if(sound!==speech.on)speech.toggle()
      readingAloud=sound
      calendar()
    },
    get medicine(){return primerLesson?.frame},
    get medicineReady(){return !!primerLesson?.ready},
    primer,place,remote:value=>primerLesson?primerLesson.remote(value):surround?.remote(value),pin,move,gallery,showImages:()=>drawTab('images'),playMovie:()=>showReplay(-1,false),stop(){
    if(ended)return
    ended=true
    const stopped=launch?.cancel()
    document.removeEventListener('visibilitychange',foreground)
    document.removeEventListener('keydown',unfocused,true)
    source.close()
    clearTimeout(pinTimer)
    clearInterval(timer);clearTimeout(noticeTimer)
    tray?.close()
    primer(false)
    leaveSeat()
    finishReplay()
    images?.destroy()
    microphone.destroy();chartDisposer?.();releaseEditor();film?.close()
    speech.stop()
    if(speech.on)speech.toggle()
    root.close()
    root.remove()
    document.documentElement.classList.remove('rrOpen')
    return stopped
  }}
}
