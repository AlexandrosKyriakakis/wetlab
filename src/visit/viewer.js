import {api,esc,icon} from '../ui/shared.js'
import {voice,speechOffset} from '../ui/voice.js'
import {dictation} from '../ui/dictate.js'
import {lessonFor,textAt,cuesFor} from './lessons.js'
import {replayClock,replayControls,livePosition,reconcileVisit} from './replay.js'
import {visitCamera} from './camera.js'
import {watchStudy} from '../oncology/watch.js'
import {visitRequest,completeVisitRequest,completeVisitSeconds,visitChapters,visitTime,visitAt,visitFrame,visitSeconds,totalVisitSeconds,programme} from './program.js'
import {visitLayout,visitMarks,fieldNote,responseLine} from './layout.js'
import {discoveryBook,references} from './book.js'
import {respond} from './companion.js'
import './visit.css'

const valid=id=>/^V-\d{4,12}$/.test(id)
const study=id=>/^R-\d{4,12}$/.test(id)
const endedVisit=item=>['completed','interrupted'].includes(item?.status)
const now=()=>performance.now()
const route=hash=>history.replaceState(null,'',location.pathname+location.search+hash)
const show=(el,text)=>{if(el&&el.textContent!==text)el.textContent=text}
const getVisit=id=>api('/api/visits/'+(id||'current'))
export function firstVisit(w,redraw,role='single',sendBook=()=>false){
  const center=role==='center'||role==='single',below=role==='below'
  const book=discoveryBook()
  const speaker=center||below?voice():null
  let view,close,follow,serial=0
  // Only routing information crosses displays. The editor fetches its own
  // local revision after it opens. Keep a different open notebook intact.
  let pendingBook,sequence=0,requestToken=0
  function notebook(id,stage,returnToStudy){
    if(!valid(id))return
    if(book.active){book.raise();return}
    if(w.padLocalBook||role!=='center'||!sendBook({op:'open',id,stage,study:!!returnToStudy,token:++sequence})){
      book.open(id,stage,returnToStudy)
      return
    }
    clearTimeout(pendingBook?.fallback)
    const task=pendingBook={id,stage,token:sequence,returnToStudy}
    task.fallback=setTimeout(()=>{
      if(pendingBook!==task)return
      pendingBook=null
      if(view||w.reading?.active)book.open(id,stage,returnToStudy)
    },2200)
  }
  function notebookMessage(m){
    if(!valid(m.id)||!Number.isSafeInteger(m.token))return
    if(below&&m.op==='open'&&Number.isInteger(m.stage)&&m.stage>=0&&m.stage<=4){
      if(book.active&&book.id!==m.id)return sendBook({op:'busy',id:m.id,token:m.token})
      requestToken=m.token
      const reply=(op,review)=>sendBook({op,review,id:m.id,token:requestToken})
      if(book.active)book.raise()
      else book.open(m.id,m.stage,m.study?id=>reply('return',id):undefined)
      reply('ready')
      return
    }
    if(!center||!pendingBook||pendingBook.token!==m.token||pendingBook.id!==m.id)return
    const task=pendingBook
    clearTimeout(task.fallback)
    if(m.op==='busy'){
      pendingBook=null
      book.open(task.id,task.stage,task.returnToStudy)
    }
    if(m.op==='return'&&study(m.review)){
      pendingBook=null
      task.returnToStudy?.(m.review)
    }
  }
  const controller={
    notebook,notebookMessage,
    get active(){return !!view},
    get moving(){return !!view?.moving},
    get state(){return center?view?.state:null},
    get job(){return view?.job},
    get book(){return book},
    sample(t){return view?.sample(t)},
    open(id='',after,reading){
      if(!center||view||book.active)return
      close=after
      follow=reading
      view=mount(++serial,true,id==='full')
      view.ready(id)
    },
    close(){view?.stop()},
    receive(frame){
      if(center)return
      if(!frame||!Number.isSafeInteger(frame.serial)||frame.id&&!valid(frame.id)){
        view?.stop()
        return
      }
      if(frame.serial!==serial||!view){
        view?.stop()
        serial=frame.serial
        view=mount(serial,false)
      }
      view.mirror(frame)
    }
  }
  function mount(number,central,full=false){
    const root=document.createElement('dialog')
    root.id='firstVisit'
    root.dataset.role=role
    root.dataset.tab=below?'lesson':''
    root.dataset.page='entry'
    root.setAttribute('aria-label','A first visit to Moneta')
    root.innerHTML=visitLayout(role,full)
    const $=q=>root.querySelector(q)
    const button=cmd=>$('[data-vv="'+cmd+'"]')
    const clock=central?visitCamera(w):null
    const life=new AbortController()
    const {signal}=life
    let job=null,latest=null,chosen='',seenAt=0,row=null,elapsed=0,sim=null,stamp=-1,armed=false
    let ended=false,busy=false,waiting=false,poll,noticeTimer,moving=false,remoteElapsed=0,req=0
    let cc=true,audio=false,narrated='',last='',priorKey='',asking=false,since
    let replay=null,menuList=[],pressedPlay=false,seeking=false,activeJump=-1
    let launch,launching=false,watchedId='',writingGuide,offered=false
    const answers=[]
    document.body.append(root)
    document.documentElement.classList.add('vvOpen')
    root.showModal()
    const snapshot=()=>({row,elapsed,sim})
    const mic=central||below?dictation(speaker,{ask:(q,s)=>ask(q,s,true)},notice,snapshot,root):null
    const menu=(name,focus=false)=>{
      if(!mic||ended)return
      if(name!=='iris')mic.stop()
      root.dataset.tab=below&&!name?'lesson':name
      if(central){
        button('notes').setAttribute('aria-pressed',String(name==='lesson'))
        button('ask').setAttribute('aria-pressed',String(name==='iris'))
      }
      if(name==='iris'&&focus)$('.vvInput input').focus()
    }
    function notice(text){
      const el=$('.vvNotice')
      if(!el||ended)return
      show(el,text);el.hidden=false
      clearTimeout(noticeTimer)
      noticeTimer=setTimeout(()=>{el.hidden=true},5500)
    }
    async function ask(text,s=snapshot(),spoken=false){
      text=text?.trim().slice(0,360)
      if(!text||!s?.row||asking||ended)return
      asking=true
      menu('iris')
      const messages=$('.vvAnswers')
      messages.insertAdjacentHTML('beforeend',`<p class="vvYou">${esc(text)}</p><p class="vvPending">Checking the record…</p>`)
      messages.scrollTop=messages.scrollHeight
      $('.vvInput input').value=''
      try{
        const response=await respond(text,s)
        if(ended)return
        answers.push(response.body)
        $('.vvPending').outerHTML=responseLine(response,answers.length-1)
        messages.scrollTop=messages.scrollHeight
        if(spoken)readAnswer(response.body)
      }catch{
        if(!ended)show($('.vvPending'),'I couldn’t find this answer in the local guide.')
        $('.vvPending')?.classList.remove('vvPending')
      }finally{asking=false}
    }
    function readAnswer(text){
      if(!text)return
      narrated=''
      speaker.speak(text,true)
    }
    function stop(handoff=false){
      if(ended)return
      ended=true
      if(!handoff)launch?.cancel()
      writingGuide?.finish()
      writingGuide=null
      clearTimeout(poll);clearTimeout(noticeTimer)
      life.abort()
      mic?.destroy()
      speaker?.stop()
      if(speaker?.on)speaker.toggle()
      clock?.restore()
      root.close()
      root.remove()
      document.documentElement.classList.remove('vvOpen')
      view=null
      redraw(.85)
      if(central){
        if(!handoff&&/^#first-visit(?:\/|$)/.test(location.hash))route('')
        close?.()
      }
    }
    function studyView(id,continuation){
      if(ended||!central||!study(id))return
      const mode=audio?(cc?'visit-voice':'visit-listen'):(cc?'visit-quiet':'visit-silent')
      // Keep the native launch URL and its existing V ID until this live reading ends.
      stop(!!continuation)
      if(!continuation)route('#oncology/'+id)
      follow?.(id,mode,continuation)
    }
    function timeAt(t){
      if(replay)return replay.at(t)
      return central?livePosition(job?.elapsed||0,seenAt,t):remoteElapsed
    }
    function sample(t){
      if(!job||ended)return null
      elapsed=timeAt(t)
      row=visitAt(elapsed)
      sim=visitFrame(elapsed,job.id)
      const paused=replay&&!replay.playing(t)
      moving=!!clock?.paint(row,elapsed)&&!paused
      if(paused)sim.playing=false
      if(central||below)draw(t)
      return sim
    }
    function draw(t){
      const run=row.index,section=visitChapters[row.group],walk=elapsed<row.at+row.move&&clock?.smooth
      const key=[run,cc,audio,walk,job.status,job.id,job.files].join('/')
      if(last!==key){
        last=key
        root.dataset.page='live'
        root.dataset.record=job.id
        root.dataset.clip=row.clip
        if(button('q3'))button('q3').hidden=row.index===0
        const l=lessonFor(row)
        if(central){
          show($('.vvTop small'),job.status==='waiting'?'A separate review is finishing':walk?`Walking to stop ${run+1} of 9`:`0${row.group+1} / 06   ·   ${section.title}`)
          show($('.vvTop h2'),l.title)
          show($('.vvTag'),job.id+(job.files==='retrying'?' · File export pending':''))
          button('voice').innerHTML=icon(audio?'Volume2':'VolumeX',17)
          button('voice').setAttribute('aria-pressed',String(audio))
          button('cc').setAttribute('aria-pressed',String(cc))
        }
        $('.vvRecord').href='/api/visits/'+job.id+'.html'
        const card=$('.vvInsight')
        if(card.dataset.row!==row.clip){
          card.dataset.row=row.clip
          card.innerHTML=fieldNote(row,job)
          card.scrollTop=0
        }
      }
      if(stamp===run&&t-since<38)return
      stamp=run;since=t
      const duration=replay||job.replay?visitSeconds:job.total===completeVisitSeconds?completeVisitSeconds:totalVisitSeconds
      if(central&&+root.dataset.duration!==duration){
        root.dataset.duration=duration
        for(const marker of root.querySelectorAll('.vvTrack i'))marker.remove()
        $('.vvTrack').insertAdjacentHTML('beforeend',visitMarks(duration))
      }
      const time=visitTime(elapsed)+' / '+visitTime(Math.round(duration))
      show($('.vvBelowNav time'),time)
      if(!central)return
      show($('.vvMeter time'),time)
      $('.vvTrack b').style.width=(elapsed/duration*100)+'%'
      if(replay){
        const playing=replay.playing(t)
        if(playing!==pressedPlay){
          pressedPlay=playing
          const press=button('play')
          press.title=(playing?'Pause':elapsed>=visitSeconds?'Replay':'Play')+' · Space'
          press.ariaLabel=playing?'Pause':'Play'
          press.innerHTML=icon(playing?'Pause':'Play',17)
        }
        if(!seeking&&activeJump!==run){
          activeJump=run
          $('.vvJump').value=String(run)
        }
        const seek=$('.vvSeek')
        if(!seeking)seek.value=elapsed
        seek.setAttribute('aria-valuetext',time)
        seek.style.setProperty('--filled',(elapsed/duration*100)+'%')
      }
      const spoken=narrated===row.clip&&elapsed>=row.speak?speaker.stepTime:undefined
      const captionTime=spoken==null?elapsed:row.speak+spoken
      const line=cc&&job.status!=='waiting'?textAt(row,captionTime):''
      const caption=$('.vvSubtitle')
      show(caption,line)
      caption.hidden=!line
      if(replay&&(!pressedPlay||seeking))return
      // Queue the opening line on the audio clock as the announced visit
      // opens. The first camera movement can still be compiling shaders.
      const opening=watchedId&&!replay&&row.index===0
      if(!audio||(!opening&&elapsed<row.speak)||document.hidden||narrated===row.clip)return
      if(speaker.busy)return
      narrated=row.clip
      const seek=()=>timeAt(now())-row.speak
      const cues=cuesFor(row)
      if(seek()>cues.at(-1)[1]-.12)return
      speaker.moment(row.clip,cues.filter(a=>a[1]>seek()).map(c=>c[2]).join(' '),
        duration=>speechOffset(seek(),row.end-row.speak,duration,.35))
    }
    function setAudio(on){
      if(on)w.reading.prepare?.()
      if(speaker.on!==on)speaker.toggle()
      audio=on
      narrated=''
      if(!on)speaker.stop()
    }
    function prior(item){
      const key=item?.id+':'+item?.status
      if(key===priorKey)return
      priorKey=key
      const active=item&&!endedVisit(item)
      const b=button('begin'),q=button('quiet')
      show(b.querySelector('span'),active?'Join with Iris':'Begin with Iris')
      show(q.querySelector('span'),active?'Join quietly':'Quiet visit')
      b.title=b.ariaLabel=active?'Join the live visit with narration':'Begin with Iris'
      q.title=q.ariaLabel=active?'Join with captions':'Quiet visit'
      const p=$('.vvPrior')
      p.hidden=!item
      if(!item)return
      p.innerHTML=`<small>${esc(item.id)} · ${active?'Under way':item.status==='interrupted'?'Interrupted':'Previous visit'}</small>
        <button data-vv="history">${icon('NotebookText',15)} Essays</button>
        <a href="/api/visits/${esc(item.id)}.html" download>${icon('Download',15)} Record</a>
        ${item.studyId&&item.status!=='interrupted'?'<button data-vv="replay">Replay '+icon('RotateCcw',14)+'</button><button data-vv="study">Study '+icon('ArrowRight',14)+'</button>':''}`
    }
    async function historyItems(){
      try{
        const list=await api('/api/visits')
        if(ended||job)return
        menuList=list.filter(item=>valid(item.id)&&(study(item.studyId)||item.status==='interrupted'))
        if(!menuList.length)return
        const host=$('.vvPrevious')
        host.hidden=false
        host.innerHTML=`<label>Past visits<select aria-label="Past visits">${menuList.map(item=>`<option value="${item.id}">${item.id} · ${item.status==='interrupted'?'Interrupted · ':''}${esc(new Date(item.startedAt).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}))}</option>`).join('')}</select></label>
          <button data-vv="pastPlay">${icon('RotateCcw',14)} Replay</button>
          <button data-vv="pastBook">${icon('NotebookText',14)} Essays</button>
          <button data-vv="pastStudy">Study ${icon('ArrowRight',14)}</button>`
        const selector=host.querySelector('select')
        const reflect=()=>{
          const item=menuList.find(row=>row.id===selector.value)
          host.querySelector('[data-vv=pastStudy]').hidden=!study(item?.studyId)
          host.querySelector('[data-vv=pastPlay]').hidden=item?.status==='interrupted'||!study(item?.studyId)
        }
        selector.addEventListener('change',reflect)
        reflect()
        if(menuList.length===1&&menuList[0].id===latest?.id)$('.vvPrior').hidden=false
        host.hidden=menuList.length<2&&(!latest||menuList[0].id===latest.id)
      }catch{}
    }
    function changedTime(){
      narrated=''
      speaker.stopStep()
      sample(now())
      redraw(.52)
    }
    function replayVisit(item,from=0,withSound=true){
      if(!item||item.status==='interrupted'||!study(item.studyId)||!valid(item.id)||!central||job||busy)return
      clearTimeout(poll)
      ++req
      chosen=item.id
      job={...item,replay:true}
      setAudio(withSound)
      replay=replayClock(from,now())
      root.dataset.replay='true'
      $('.vvMeter').insertAdjacentHTML('afterbegin',replayControls())
      const select=$('.vvJump'),scrub=$('.vvSeek')
      select.addEventListener('change',()=>{
        const row=programme[Number(select.value)]
        if(row){replay.seek(row.at,now(),true);changedTime()}
      })
      scrub.addEventListener('input',()=>{seeking=true;replay.seek(+scrub.value,now());changedTime()})
      scrub.addEventListener('change',()=>{seeking=false;replay.seek(+scrub.value,now());changedTime()})
      scrub.addEventListener('blur',()=>{seeking=false})
      route('#first-visit/'+job.id+'/replay')
      button('play').focus({preventScroll:true})
      changedTime()
    }
    function apply(next){
      if(ended||!valid(next?.id))return
      if(next.status==='interrupted'){
        setAudio(false)
        job=null;chosen='';stamp=-1
        root.dataset.page='entry'
        route('#first-visit')
        menu('')
        latest=next;prior(next)
        notice(next.reason||'This visit stopped. Filed chapters and essays are available.')
        historyItems()
        return
      }
      if(next.studyId){
        const carry=next.id===watchedId&&next.status==='reading'?launch:undefined
        if(study(next.studyId))studyView(next.studyId,carry)
        else notice('Could not load the clinical reading.')
        return
      }
      const t=now(),fresh=!job
      if(!fresh&&job.id===next.id)next.elapsed=reconcileVisit(elapsed,timeAt(t),next.elapsed)
      job=next
      seenAt=t
      if(fresh){
        chosen=next.id
        if(!watchedId)route('#first-visit/'+next.id)
        menu('')
        button('voice').focus({preventScroll:true})
        if(!clock.smooth)notice('Using stationary viewpoints for this visit.')
      }
      sample(t)
      redraw(.32)
    }
    function schedule(ms=1800){
      if(ended||!central)return
      clearTimeout(poll)
      if(job)ms=Math.min(ms,Math.max(200,(visitSeconds-timeAt(now()))*1000+45))
      poll=setTimeout(refresh,ms)
    }
    async function refresh(){
      if(ended||busy||replay)return
      const check=++req
      try{
        const latestItem=await getVisit(chosen)
        if(ended||busy||req!==check)return
        if(latestItem&&!valid(latestItem.id))throw Error('Unexpected visit')
        // Polls may observe our new record before its creation response arrives.
        if(chosen||(!launching&&armed&&latestItem?.id!==latest?.id&&!endedVisit(latestItem)))apply(latestItem)
        else{
          latest=latestItem
          prior(latest)
          if(!armed||endedVisit(latest)&&!menuList.length)historyItems()
        }
        armed=true
        waiting=false
        schedule(job?1600:2400)
      }catch(e){
        if(ended||req!==check)return
        if(!waiting)notice('Reconnecting to the visit service…')
        waiting=true
        if(!job&&chosen&&e.status===404){chosen='';route('#first-visit')}
        schedule(2400)
      }
    }
    function ready(id){
      if(id.endsWith('/replay')&&valid(id.split('/')[0])){
        const name=id.split('/')[0],check=++req
        getVisit(name).then(item=>{
          if(ended||job||busy||req!==check)return
          if(item?.studyId&&item.status!=='interrupted')replayVisit(item,0,false)
          else ready(name)
        }).catch(e=>{
          if(ended||job||busy||req!==check)return
          if(e.status===404){ready('');return}
          if(!waiting)notice('Reconnecting to the visit service…')
          waiting=true
          poll=setTimeout(()=>{if(!ended&&!job&&!busy&&req===check)ready(id)},2400)
        })
        return
      }
      chosen=valid(id)?id:''
      route('#first-visit'+(chosen?'/'+chosen:full?'/full':''))
      button('begin').focus({preventScroll:true})
      refresh()
      if(full){
        launch=watchStudy({role,kind:'visit',request:api,notice,speech:speaker,
          active:()=>!ended&&!job&&!replay&&!busy,
          ready:()=>armed&&!waiting&&root.open,
          adopt(next,sound){
            ++req
            clearTimeout(poll)
            watchedId=next.id
            setAudio(sound)
            apply(next)
            if(!ended){
              if(!sound)notice('Captions are on. Press N to enable Iris.')
              else if(!next.request?.intro)notice('You joined the first visit already in progress.')
              schedule(1150)
            }
          }
        })
        if(launch){
          launching=true
          const heading=$('.vvEntry h3'),original=heading.innerHTML
          heading.setAttribute('role','status')
          heading.textContent=role==='center'?'Preparing the displays. Iris will start automatically.':'Preparing the room. Iris will start automatically.'
          launch.finished.then(()=>{launching=false;if(!ended)heading.innerHTML=original})
        }
      }
    }
    async function begin(withSound){
      if(!central||busy||job||ended)return
      setAudio(withSound)
      busy=true
      ++req
      clearTimeout(poll)
      button('begin').disabled=button('quiet').disabled=true
      try{
        let current=await getVisit('')
        if(ended)return
        if(!current||endedVisit(current)){
          const response=await fetch('/api/visits',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(full?completeVisitRequest:visitRequest)})
          const data=await response.json()
          if(!response.ok){
            if(response.status===409&&valid(data.active))current=await getVisit(data.active)
            else throw Error(data.error||'The visit could not start')
          }else current=data
        }
        if(ended)return
        apply(current)
      }catch(e){notice(e.message||'Could not reach the visit service.')}
      finally{
        busy=false
        if(!ended){
          button('begin').disabled=button('quiet').disabled=false
          schedule(1150)
        }
      }
    }
    function mirror(info){
      if(ended||!info.id)return
      if(root.dataset.record!==info.id)root.dataset.record=info.id
      remoteElapsed=Math.max(0,Math.min(info.elapsed||0,visitSeconds))
      // The side displays have no text card. Expose the synchronized
      // chapter without advancing their local scene a second time.
      if(!below){
        const clip=visitAt(remoteElapsed).clip
        if(root.dataset.clip!==clip)root.dataset.clip=clip
        return
      }
      job={...info,elapsed:remoteElapsed}
      sample(now())
      if(!info.autoEssays||info.replay||!valid(info.id))return
      if(row.mode==='archive'&&row.step>0){
        if(!offered){
          offered=true
          if(!book.active&&root.dataset.tab==='lesson')writingGuide=book.open(info.id,row.step-1,null,true)
        }
        writingGuide?.advance(row.step-1)
      }else if(writingGuide){
        writingGuide.finish()
        writingGuide=null
      }
    }
    function bookStage(){
      if(row?.mode==='archive'&&row.step>0)return row.step-1
      return row?.topic==='study'?4:0
    }
    function handle(cmd){
      if(cmd==='exit'){stop();return}
      if(cmd==='book'||cmd==='write')offered=true
      if(cmd==='begin'||cmd==='quiet'){begin(cmd==='begin');return}
      if(cmd==='study'){studyView(latest?.studyId);return}
      if(cmd==='replay')return replayVisit(latest)
      if(cmd.startsWith('past')){
        const item=menuList.find(m=>m.id===$('.vvPrevious select')?.value)
        if(cmd==='pastBook')notebook(item?.id,0,studyView)
        if(cmd==='pastStudy')studyView(item?.studyId)
        if(cmd==='pastPlay')replayVisit(item)
        return
      }
      if(cmd==='history'){notebook(latest?.id,0,studyView);return}
      if(!job)return
      if(replay){
        if(cmd==='case')return studyView(job.studyId)
        if(cmd==='play'){replay.toggle(now());changedTime();return}
        if(cmd==='prev'||cmd==='next'){replay.move(cmd==='prev'?-1:1,now());changedTime();return}
      }
      if(cmd==='notes')menu(root.dataset.tab==='lesson'?'':'lesson')
      else if(cmd==='ask')menu(root.dataset.tab==='iris'?'':'iris',true)
      else if(cmd==='lesson'||cmd==='iris')menu(cmd,cmd==='iris')
      else if(cmd==='dismiss')menu('')
      else if(cmd==='book'||cmd==='write'){
        mic?.stop()
        notebook(job.id,bookStage())
      }else if(cmd==='voice'&&central){
        setAudio(!audio)
        launch?.narration(audio)
      }else if(cmd==='cc'&&central)cc=!cc
      else if(cmd==='mic'){
        menu('iris')
        narrated=''
        speaker.prepare()
        mic.toggle()
      }else if(/^q\d$/.test(cmd))ask(button(cmd).textContent)
      else if(cmd.startsWith('speak'))readAnswer(answers[Number(cmd.slice(5))])
      if(central)sample(now())
    }
    function back(){
      if(root.dataset.tab==='iris'||root.dataset.tab==='lesson'&&central){menu('');return}
      if(central)stop()
    }
    root.addEventListener('cancel',e=>{e.preventDefault();back()})
    root.addEventListener('click',e=>{
      const b=e.target.closest('button[data-vv]')
      if(!b)return
      e.preventDefault();b.blur()
      handle(b.dataset.vv)
    })
    $('.vvInput')?.addEventListener('submit',e=>{e.preventDefault();ask($('.vvInput input').value)})
    function key(e){
      if(book.active||ended||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('#readingRoom'))return
      if(!root.contains(e.target)&&![document.body,document.documentElement].includes(e.target))return
      e.stopPropagation()
      if(e.key==='Escape'&&!e.isComposing){
        e.preventDefault();if(!e.repeat)back()
        return
      }
      if(!job||e.target.matches?.('textarea,input,select')||e.repeat)return
      const k=e.key.toLowerCase()
      if(replay&&(k===' '||k==='arrowleft'||k==='arrowright')&&!(k===' '&&e.target.closest('button'))){
        e.preventDefault()
        handle(k===' '?'play':k==='arrowleft'?'prev':'next')
        return
      }
      const cmd=({d:'notes',i:'ask',e:'write',v:'mic',c:'cc',n:'voice'})[k]
      if(cmd){e.preventDefault();handle(cmd)}
    }
    root.addEventListener('keydown',key)
    document.addEventListener('keydown',e=>{if(!root.contains(e.target))key(e)},{signal,capture:true})
    document.addEventListener('visibilitychange',()=>{
      if(!central)return
      narrated=''
      if(!document.hidden)refresh()
    },{signal})
    if(central||below)references().then(()=>{
      if(!ended&&row&&job)$('.vvInsight').innerHTML=fieldNote(row,job)
    }).catch(()=>{})
    return {ready,stop,mirror,sample,get job(){return job},get moving(){return moving},
      get state(){
        return {serial:number,id:job?.id||'',elapsed,replay:!!replay,...(watchedId&&!replay?{autoEssays:true}:{}),status:job?.status,files:job?.files,...(job?.total===completeVisitSeconds?{total:completeVisitSeconds}:{})}
      }}
  }
  return controller
}
