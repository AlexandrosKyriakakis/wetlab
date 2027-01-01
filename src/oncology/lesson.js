import {primer,primerTitle} from './context.js'
import {drawPrimer,preparePhotograph} from './plates.js'
import {scenes,position,lessonLength} from './timeline.js'
import {panel,details} from './reel.js'
import {studyPainter,studyPose,validPose} from '../sphere/study.js'
import {seatIris} from '../ui/seat-iris.js'
import {icon,time} from '../ui/shared.js'
import {speechOffset} from '../ui/voice.js'
import './lesson.css'

const bound=(v,a,b)=>Math.max(a,Math.min(v,b))
const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r))
const keyboard={' ':'play',arrowleft:'prev',arrowright:'next',n:'sound',c:'cc',i:'ask',s:'sources',v:'voice',home:'reset',h:'hide','=':'in','+':'in','-':'out',escape:'back'}
const remoteButton=k=>['reset','in','out','back','exit','play','prev','next','hide'].includes(k)||/^step[0-5]$/.test(k)
export const properFrame=f=>f&&Number.isFinite(f.elapsed)&&f.elapsed>=0&&f.elapsed<=lessonLength&&typeof f.playing==='boolean'&&
  validPose(f.pose)&&f.pose.i===primer[position(f.elapsed).step].seat

// Only elapsed time, playback state and view travel between panes.
export function lesson({w,redraw,root,central,projection,send,act,speech,stopMic,frame,onNarration}){
  const below=root.dataset.role==='below',previous=w.study
  const el=document.createElement('section')
  el.className='rrMedicine'
  el.tabIndex=-1
  el.setAttribute('aria-label',primerTitle)
  el.innerHTML=panel(central,below)
  root.classList.add('rrInMedicine')
  root.append(el)
  const $=sel=>el.querySelector(sel),btn=k=>$('[data-med="'+k+'"]')
  const pad=$('.medLook'),sheet=$('.medSheet'),notes=$('.medAside')
  const bar=$('input[type=range]'),cap=$('.medCaption'),error=$('.medError')
  let current=central?position(0):position(frame.elapsed)
  let pose=central?studyPose(primer[current.step].seat):frame.pose
  let closed=false,playing=false,cc=true,sound=false,started=false,base=0,linked='',pending=false
  let photo,badPhoto=false,failed=false,dock,paint,rest,timer,hover=false
  let rendered=-1,lastTime=-1,lastButtons='',silentLaunch=false
  function problem(){
    if(!error)return
    const msg=failed?'This panoramic view could not load. Read the notes under Sources.':
      badPhoto&&current.step===1?'The image is unavailable. Sources links to the original.':''
    error.hidden=!msg
    error.textContent=msg
  }
  const draw=()=>{
    // Keep the panel clear of the control bar on a short window. A physical
    // surround uses its own calibrated projection without any such adjustment.
    const room=innerHeight<720&&innerWidth>innerHeight&&root.dataset.role==='single'
      ?bound(1.09-106/innerHeight,.73,1):1
    const camera=room===1?pose:{...pose,zoom:Math.max(.45,pose.zoom*room)}
    return paint.render(camera,{id:'medicine',status:'open',step:current.step,progress:0,loaded:!!photo})
  }
  if(!below){
    paint=studyPainter(w,{redraw,projection,
      insert:(g,s,width,height)=>drawPrimer(g,s,width,height,photo),
      onChange(data){
        if(closed)return
        if('error'in data)failed=data.error
        Object.assign(el.dataset,data)
        problem()
      }})
    w.study=draw
    paint.preview(pose.i)
    preparePhotograph().then(img=>{
      if(!closed){photo=img;el.dataset.photo='ready';redraw(.7)}
    },()=>{if(!closed){badPhoto=true;problem()}})
  }
  function announce(){
    if(dock)return
    speech.stop()
    if(!playing||!sound||current.offset>=current.scene.seconds)return
    speech.moment(current.scene.clip,primer[current.step].lines.join(' '),
      duration=>speechOffset(current.offset,current.scene.end-current.scene.speak,duration,.28),
      ok=>{if(!ok&&playing){cc=true;refresh()}})
  }
  function showPose(next){
    pose=next
    paint?.preview(next.i)
    redraw(.45)
  }
  function refresh(){
    const {step,elapsed,caption,ended}=current
    if(rendered!==step){
      rendered=step
      if(dock)refreshQuestions(null)
      el.dataset.step=step
      for(const b of el.querySelectorAll('[data-med^=step]'))b.setAttribute('aria-pressed',b.dataset.med==='step'+step)
      if(sheet){
        sheet.innerHTML=details(step)
        sheet.scrollTop=0
      }
      problem()
      redraw(.75)
    }
    if(!central)return
    const changed=[step,started,linked,playing,ended,sound,cc,!!dock,notes.hidden,el.classList.contains('medHidden')].join('-')
    if(changed!==lastButtons){
      lastButtons=changed
      el.dataset.playing=playing
      el.dataset.guided=linked
      $('.medStatus').hidden=!linked
      $('.medStatus b').textContent=linked
      bar.disabled=!!linked
      for(const b of el.querySelectorAll('[data-med^=step]'))b.disabled=!!linked
      el.dataset.ended=ended
      el.dataset.started=started
      const hideCover=!!dock||!notes.hidden||el.classList.contains('medHidden')
      $('.medIntro').hidden=started||hideCover
      $('.medDone').hidden=!!linked||!ended||hideCover
      btn('play').innerHTML=icon(playing?'Pause':ended?'RotateCcw':'Play',19)
      btn('sound').innerHTML=icon(sound?'Volume2':'VolumeX',17)+(silentLaunch&&!sound?'<span>Enable Iris</span>':'')
      btn('cc').setAttribute('aria-pressed',cc)
      btn('sound').setAttribute('aria-pressed',sound)
      btn('ask').setAttribute('aria-pressed',!!dock)
      btn('sources').setAttribute('aria-pressed',!notes.hidden)
      btn('prev').disabled=step===0
      btn('next').disabled=step===primer.length-1
      el.classList.toggle('medCover',!$('.medIntro').hidden||!$('.medDone').hidden)
    }
    if(lastTime!==Math.floor(elapsed)){
      lastTime=Math.floor(elapsed)
      $('time').textContent=time(elapsed)+' / '+time(lessonLength)
    }
    bar.value=elapsed
    bar.setAttribute('aria-valuetext',time(elapsed)+' · '+primer[step].tag)
    bar.style.setProperty('--pct',(100*elapsed/lessonLength)+'%')
    const words=cc&&started&&caption&&!dock&&!ended?caption:''
    if(cap.textContent!==words){cap.textContent=words;cap.hidden=!words}
  }
  function wake(reveal=false){
    if(!central||closed)return
    clearTimeout(rest)
    if(reveal)el.classList.remove('medHidden')
    el.classList.remove('medRest')
    if(playing&&!dock&&notes.hidden&&!hover){
      rest=setTimeout(()=>{
        if(!closed&&playing&&!hover&&!el.querySelector('button:focus-visible,input:focus-visible'))el.classList.add('medRest')
      },3000)
    }
  }
  function advance(t,force=false){
    const old=current
    current=position(t)
    const cut=old.step!==current.step
    if(cut||force)showPose(studyPose(primer[current.step].seat))
    if(current.ended&&playing){playing=false;wake(true)}
    if(cut||force||current.ended)announce()
    refresh()
  }
  function play(on){
    if(on&&current.ended)advance(0,true)
    if(on)started=true
    playing=on
    base=performance.now()-current.elapsed*1000
    wake(on||current.ended)
    announce()
    refresh()
    redraw(.55)
  }
  function seek(t){
    started=true
    advance(t,true)
    base=performance.now()-current.elapsed*1000
    wake(true)
    redraw(.62)
  }
  function listen(on){
    if(on)silentLaunch=false
    sound=on
    if(on)speech.prepare()
    if(speech.on!==on)speech.toggle()
    if(!on)cc=true
  }
  function hideDock(){
    if(!dock)return false
    dock.close();dock=null
    speech.stop()
    el.focus({preventScroll:true})
    if(linked&&!closed&&playing)announce()
    refresh()
    return true
  }
  function hideNotes(){
    if(!notes||notes.hidden)return false
    notes.hidden=true
    btn('sources').focus({preventScroll:true})
    refresh()
    return true
  }
  function refreshQuestions(typing){
    const part=primer[current.step]
    dock.topic(part.title,[part.ask,'What can I conclude?','Why the previous scene?'],typing)
  }
  function ask(mic){
    hideNotes()
    if(!mic&&hideDock())return
    if(playing&&!linked)play(false)
    if(linked)speech.stop()
    if(!dock)dock=seatIris(root,{close:hideDock,stopMic,remark:()=>{}})
    refreshQuestions(!mic)
    refresh()
    if(mic)act('speak')
  }
  function command(k){
    if(closed)return
    if(!central){if(remoteButton(k))send({topic:k});return}
    if(el.classList.contains('medHidden')&&k==='back'){wake(true);refresh();return}
    wake(k!=='hide')
    if(k==='back'&&(hideDock()||hideNotes()))return
    if(k==='exit'||k==='back'||k==='study')return act(k==='study'?'study':'back')
    if((pending||linked)&&(/^(prev|next|step[0-5]|play|begin|quiet|again|both)$/.test(k)))return
    if(k==='both'){
      speech.prepare()
      pending=true
      btn('both').disabled=true
      act('guide').finally(()=>{
        if(!closed){pending=false;btn('both').disabled=false}
      })
      return
    }
    if(k==='ask'||k==='voice')return ask(k==='voice')
    if(k==='sources'){
      hideDock()
      if(hideNotes())return
      if(playing&&!linked)play(false)
      notes.hidden=false
      sheet.focus({preventScroll:true})
      refresh()
      return
    }
    if(k==='reset')return showPose(studyPose(primer[current.step].seat))
    if(k==='out'||k==='in')return look(0,0,k==='out'?.88:1/.88)
    if(k==='hide'){
      el.classList.toggle('medHidden')
      refresh()
      el.focus({preventScroll:true})
      return
    }
    if(k==='sound'){
      listen(!sound)
      if(linked)onNarration?.(sound)
      if(playing)announce()
    }else if(k==='cc'){
      cc=!cc
    }else{
      hideDock();hideNotes()
      if(['quiet','begin','again','play'].includes(k)){
        if(k==='begin'||k==='quiet')listen(k==='begin')
        else if(!started&&!sound)listen(false)
        play(k==='play'?!playing:true)
        if(playing)el.focus({preventScroll:true})
      }else{
        const i=k==='prev'?current.step-1:k==='next'?current.step+1:/^step[0-5]$/.test(k)?+k.slice(4):-1
        if(scenes[i])seek(scenes[i].begin)
      }
    }
    refresh()
  }
  function look(x,y,factor){
    if(![x,y,factor].every(Number.isFinite)||Math.abs(x)>2*Math.PI||Math.abs(y)>2*Math.PI||factor<.1||factor>10)return
    if(!central)return send({adjust:[x,y,factor]})
    showPose({...pose,heading:wrap(pose.heading+x),pitch:bound(pose.pitch+y,-1.56,1.56),zoom:bound(pose.zoom*factor,.45,3.5)})
  }
  let movement=0,pinch=0
  const fingers=new Map()
  function span(){
    const [a,b]=[...fingers.values()]
    return b?Math.hypot(a[0]-b[0],a[1]-b[1]):0
  }
  pad?.addEventListener('pointerdown',e=>{
    if(e.button!==0)return
    if(!e.padInput)pad.setPointerCapture(e.pointerId)
    movement=fingers.size?10:0
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    pinch=span()
  })
  pad?.addEventListener('pointermove',e=>{
    const f=fingers.get(e.pointerId)
    if(!f)return
    const x=f[0]-e.clientX,y=e.clientY-f[1]
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    movement+=Math.abs(x)+Math.abs(y)
    if(fingers.size>1){
      const d=span()
      if(d>8&&pinch>8)look(0,0,d/pinch)
      pinch=d
    }else if(movement>=2){
      const scale=1.4/(Math.max(450,innerWidth)*pose.zoom)
      look(x*scale,y*scale,1)
    }
  })
  pad?.addEventListener('lostpointercapture',e=>fingers.delete(e.pointerId))
  pad?.addEventListener('pointerup',()=>{
    if(movement>=5||!central)return
    if(!hideDock()&&!hideNotes())wake(true)
    refresh()
  })
  pad?.addEventListener('wheel',e=>{
    e.preventDefault()
    look(0,0,Math.exp(bound(-e.deltaY*(e.ctrlKey?.012:.0015),-.65,.65)))
  },{passive:false})
  pad?.addEventListener('dblclick',()=>command('reset'))
  el.addEventListener('click',e=>{
    const k=e.target.closest('[data-med]')?.dataset.med
    if(k)command(k)
  })
  function visibility(){
    if(document.hidden&&playing&&!linked)play(false)
    else if(!document.hidden&&linked&&playing)announce()
  }
  if(central){
    document.addEventListener('visibilitychange',visibility)
    el.addEventListener('pointermove',()=>wake())
    for(const area of el.querySelectorAll('.medTools,.medTransport,footer')){
      area.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;wake()}})
      area.addEventListener('pointerleave',()=>{hover=false;wake()})
    }
    bar.addEventListener('input',()=>{hideDock();hideNotes();seek(+bar.value)})
    timer=setInterval(()=>{if(playing)advance((performance.now()-base)/1000)},50)
  }
  refresh()
  el.focus({preventScroll:true})
  redraw(.72)
  return {
    get frame(){return {pose,elapsed:current.elapsed,playing,...(linked?{guided:linked}:{})}},
    get guided(){return linked},
    get ready(){return !closed&&!failed&&!badPhoto&&!!photo&&el.dataset.loading==='false'&&!!el.dataset.width},
    startWithCaptions(){
      silentLaunch=true
      cc=true
      lastButtons=''
      refresh()
    },
    get sound(){return sound},
    get captions(){return cc},
    setCaptions(on){cc=!!on;refresh()},
    join(job,aloud=false){
      if(!central||closed||!job?.intro)return
      if(linked===job.id){
        // A background WebView may have suspended its animation clock.
        const skew=job.intro.elapsed-current.elapsed
        if(Math.abs(skew)>.35){
          base=performance.now()-job.intro.elapsed*1000
          advance(job.intro.elapsed,true)
        }
        if(aloud&&!sound){listen(true);announce();refresh()}
        return
      }
      linked=job.id
      listen(aloud)
      started=true
      playing=true
      const t=job.intro.elapsed
      base=performance.now()-t*1000
      advance(t,true)
      wake(true)
      el.focus({preventScroll:true})
      redraw(.8)
    },
    get step(){return current.step},
    remote(v){
      if(!central||closed||!v)return
      if(Array.isArray(v.adjust)&&v.adjust.length===3)look(...v.adjust)
      else if(typeof v.topic==='string'&&remoteButton(v.topic))command(v.topic)
    },
    receive(f){
      if(central||closed||!properFrame(f))return
      current=position(f.elapsed)
      const id=typeof f.guided==='string'&&/^R-\d{4,12}$/.test(f.guided)?f.guided:''
      if(linked!==id){
        linked=id
        el.dataset.guided=id
        if(below){
          for(const b of el.querySelectorAll('[data-med^=step]'))b.disabled=!!id
          $('.medBelow b').textContent=id?id+' · '+primerTitle:primerTitle
        }
      }
      if(Object.keys(pose).some(k=>pose[k]!==f.pose[k]))showPose(f.pose)
      refresh()
    },
    back:()=>command('back'),
    key(e){
      if(e.key==='Tab'){wake(true);refresh();return}
      if(e.key===' '&&e.target.closest('a,button,summary')&&e.target.matches(':focus-visible'))return
      const key=e.key.toLowerCase(),k=keyboard[key]||(/^[1-6]$/.test(key)?'step'+(+key-1):'')
      if(!k)return
      e.preventDefault()
      if(!e.repeat||['in','out'].includes(k))command(k)
    },
    close(){
      if(closed)return
      closed=true
      clearInterval(timer)
      clearTimeout(rest)
      document.removeEventListener('visibilitychange',visibility)
      if(central){hideDock();speech.stop()}
      if(w.study===draw)w.study=previous
      paint?.dispose()
      root.classList.remove('rrInMedicine')
      el.remove()
      redraw(.6)
    }
  }
}
