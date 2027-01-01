import './drawing.css'
import {Vector3} from 'three'
import {subject,snapshot,drawingViews} from './drawing-model.js'
import {division,ports,opposite,planar,zoomAt,newPose,clamp,sampleWithin,orthogonal,projected,distanceText} from './drawing-layout.js'
import {cornerFor} from './drawing-references.js'
import {atlas} from './drawing-index.js'
import {drawingRender} from './drawing-render.js'
import {dimensionLines,rulerInk} from './drawing-ink.js'
import {sheetCode,findSheet,catalogResults,drawingTitle,referenceNote} from './drawing-catalog.js'
import {brand,icon,esc} from './shared.js'

const button=(act,ic,txt,key='',show=false)=>`<button type="button" data-di="${act}" aria-label="${esc(txt)}" title="${esc(txt+(key?' · '+key:''))}">${icon(ic,17)}${show?`<span>${esc(txt)}</span>`:''}</button>`
const viewNames={top:'Top',front:'Front',right:'Right',iso:'Isometric'}
const tags={top:1,front:2,right:3,iso:4}
function figure(port){
  return `<figure data-di-view="${port}" aria-label="${viewNames[port]} drawing" tabindex="0">
    <div class="diPlane"></div><svg class="diInk" aria-hidden="true"></svg>
    <figcaption><span>0${tags[port]}</span><b>${viewNames[port]}</b><span class="diScale"></span></figcaption>
    <div class="diCorner">${button('flip',port==='iso'?'RotateCcw':'Orbit',port==='iso'?'Turn view':'Show opposite face','F')}
    ${button('expand','Maximize','Enlarge this view','Enter')}</div>
  </figure>`
}
const markup=`
  <header class="diHeader">
    <div class="diBrand">${brand}<span>Drawings</span></div>
    ${button('prev','ChevronLeft','Previous drawing','[')}
    <button class="diSelect" data-di="list" aria-label="Choose a drawing" title="Find a drawing · /">
      <small></small><b></b>${icon('ChevronDown',16)}
    </button>
    ${button('next','ChevronRight','Next drawing',']')}
    <div class="diSpacer"></div><div class="prActions"></div>
    ${button('rotate','Orbit','Rotate in 3D','R',true)}
    ${button('note','Info','Details','I',true)}
    ${button('close','X','Close drawings','Esc')}
  </header>
  <div class="diMain">
    <main>${ports.map(figure).join('')}<div class="diLoading" hidden>Drawing the model…</div></main>
    <aside aria-label="Dimensions and sources"></aside>
  </div>
  <footer>
    <nav aria-label="Drawing layout">
      ${button('all','Layers','All views','0')}
      ${ports.map((p,i)=>`<button data-di="select" data-view="${p}" title="${viewNames[p]} · ${i+1}">${p==='iso'?'Iso':viewNames[p]}</button>`).join('')}
    </nav>
    <div class="diStatus" role="status"></div>
    <div class="diControls">
      ${button('out','Minus','Zoom out','−')}
      ${button('in','Plus','Zoom in','+')}
      ${button('reset','Focus','Fit views','Home')}
      ${button('labels','PencilRuler','Dimensions','H')}
      ${button('ruler','Ruler','Measure','Q',true)}
    </div>
  </footer>
  <section class="diResults" aria-label="Find a drawing" hidden>
    <form>${icon('Search',18)}<input type="search" placeholder="Find a tool, part or sheet…" aria-label="Find a tool, part or sheet" autocomplete="off" spellcheck="false">
      ${button('list','X','Close search')}</form><div class="diMatches"></div>
  </section>
  <div class="diNotice" hidden></div>`

export function drawing(w,target,redraw,records,rotate,peer=null){
  let item=subject(w,target.id,target.which,target.key)
  if(!item||document.querySelector('#drawing'))return false
  let model,brush,index,solo='',current='front',active='',mark=[],preview=null
  let details=innerWidth>=1170,small=false,fold=false,ruler=false,labels=true,pending=0,ended=false,quarter=0,flipped={}
  let points=new Map(),gesture=null,serial=0,prior=w.study
  const dialog=document.createElement('dialog')
  dialog.id='drawing';dialog.setAttribute('aria-label','Object drawings')
  dialog.innerHTML=markup
  document.body.append(dialog)
  const $=s=>dialog.querySelector(s),all=s=>[...dialog.querySelectorAll(s)]
  const op=k=>$(`[data-di="${k}"]`)
  const board=$('main'),note=$('aside'),list=$('.diResults'),search=$('input'),status=$('.diStatus')
  const screens=w.reviews?.begin('drawing',close,dialog,$('.prActions'),escape)
  if(peer){
    const swap=op('rotate')
    swap.innerHTML=icon('GalleryHorizontalEnd',17)+'<span>Move to center</span>'
    swap.title='Move the drawing to the center display'
    swap.setAttribute('aria-label',swap.title)
  }
  const plates=Object.fromEntries(ports.map(port=>{
    const el=$(`[data-di-view="${port}"]`)
    return [port,{port,el,plane:el.querySelector('.diPlane'),ink:el.querySelector('svg.diInk'),move:newPose()}]
  }))
  const state=(b,on)=>b.setAttribute('aria-pressed',String(!!on))
  const listening=new AbortController()
  let noticeTimer
  function toast(t){
    const box=$('.diNotice')
    clearTimeout(noticeTimer)
    box.textContent=t;box.hidden=false
    noticeTimer=setTimeout(()=>box.hidden=true,2500)
  }
  function close(){
    if(ended)return
    ended=true
    resize.disconnect()
    listening.abort()
    cancelAnimationFrame(pending)
    clearTimeout(noticeTimer)
    release()
    screens?.release()
    w.study=prior
    w.drawing=null
    if(dialog.open)dialog.close()
    dialog.remove()
    redraw(.45)
  }
  function release(){
    brush?.dispose()
    brush=null
    for(const p of Object.values(plates)){
      clearTimeout(p.timer)
      if(p.image){p.image.canvas.width=p.image.canvas.height=1;p.image=null}
      p.plane.replaceChildren()
      p.ink.replaceChildren()
    }
  }
  function resetMark(){
    mark=[];active='';preview=null
    dialog.removeAttribute('data-mm')
  }
  function choose(row){
    if(ended||!row)return
    const next=subject(w,row.id,row.which,row.key)
    if(!next)return toast('This object is unavailable.')
    if(peer&&serial>0){
      menu(false)
      return peer.send('choose',{id:next.id,which:next.which,key:next.key})
    }
    item=next
    index=findSheet(next)
    const title=drawingTitle(next)
    const code=index>=0?sheetCode(index):'Copy '+(item.which+1)
    $('.diSelect b').textContent=title
    $('.diSelect small').textContent=code
    dialog.dataset.id=item.id
    dialog.dataset.which=item.which
    dialog.dataset.part=item.key
    dialog.dataset.sheet=code
    dialog.setAttribute('aria-busy','true')
    $('.diLoading').hidden=false
    list.hidden=true
    if(fold)details=false
    resetMark()
    quarter=0;flipped={}
    gesture=null
    points.clear()
    for(const p of Object.values(plates))p.move=newPose()
    cancelAnimationFrame(pending)
    const token=++serial
    pending=requestAnimationFrame(()=>{
      if(ended||token!==serial)return
      try{
        release()
        model=snapshot(item)
        if(!model)throw Error('Missing drawing geometry')
        brush=drawingRender(w.renderer,model)
        makeNote()
        screens?.select(item.id,item.which,item.key,model.mm)
        for(const port of ports)capture(plates[port],base())
        w.drawing={id:item.id,key:item.key,which:item.which,serial:token}
        layout()
        dialog.setAttribute('aria-busy','false')
        $('.diLoading').hidden=true
      }catch(e){close();throw e}
    })
  }
  function makeNote(){
    note.innerHTML=referenceNote(item,model.mm,records)
    note.querySelector('.diBody').scrollTop=0
  }
  function page(delta){
    const pos=index<0?Math.max(0,atlas.findIndex(r=>r.id===item.id)):index
    choose(atlas[(pos+delta+atlas.length)%atlas.length])
  }
  function base(){return Math.round(clamp(Math.max(board.clientWidth*.92,board.clientHeight,800)*(devicePixelRatio>1?1.34:1.13),1120,1760))}
  function direction(){
    return new Vector3(...cornerFor(item,quarter))
  }
  function capture(p,length){
    if(!brush)return
    if(p.image)p.image.canvas.width=p.image.canvas.height=1
    const {port,el,plane}=p
    const mode=flipped[port]?opposite[port]:port
    const im=brush.render(mode,length,port==='iso'?direction():null)
    p.image=im
    p.name=im.line
    p.size=length
    plane.replaceChildren(im.canvas)
    el.querySelector('figcaption b').textContent=im.line
    el.dataset.direction=mode
    const btn=el.querySelector('[data-di="flip"]')
    btn.title=port==='iso'?'Turn through eight corners · F':'Show '+drawingViews[flipped[port]?port:opposite[port]].line.toLowerCase()+' · F'
    state(btn,flipped[port]||port==='iso'&&quarter)
    $(`[data-view="${port}"]`).textContent=port==='iso'?'Iso':im.line
  }
  function refine(p){
    clearTimeout(p.timer)
    const max=Math.min(w.renderer.capabilities.maxTextureSize,innerWidth<730?2176:3200)
    const want=clamp(Math.round(Math.max(p.plan.w,p.plan.h)*Math.min(2.2,devicePixelRatio*1.35)),base(),max)
    if(want<1.17*p.size&&want>.47*p.size)return
    p.timer=setTimeout(()=>{
      if(!p.el.hidden&&brush&&dialog.open&&!ended){
        capture(p,want)
        place(p,false)
      }
    },180)
  }
  function place(p,fine=true){
    if(!p.image||p.el.hidden)return
    const {port,el,move,plane,image}=p
    const b=el.getBoundingClientRect()
    const {pixels}=division(model.mm,board.clientWidth,board.clientHeight)
    const plan=p.plan=planar(port,image,b.width,b.height,solo||port==='iso'?0:pixels,move)
    Object.assign(plane.style,{width:plan.w+'px',height:plan.h+'px',
      transform:`translate3d(${plan.x-plan.w/2}px,${plan.y-plan.h/2}px,0)`})
    el.dataset.pxmm=plan.px.toFixed(7)
    el.dataset.cx=plan.x.toFixed(4)
    el.dataset.cy=plan.y.toFixed(4)
    el.dataset.zoom=move.scale.toFixed(2)
    el.querySelector('.diScale').textContent=move.scale>1?move.scale.toFixed(1)+'×':port==='iso'?'Separate scale':''
    ink(p)
    if(fine)refine(p)
  }
  function ink(p){
    if(!p.plan)return
    const show=labels&&p.move.scale<1.001
    p.ink.innerHTML=(show?dimensionLines(p.port,p.plan):'')+
      (active===p.port?rulerInk(mark,preview,p.plan,p.el.clientWidth,p.el.clientHeight):'')
  }
  function tell(){
    let t=''
    if(!ruler)t='Drag to pan · Scroll to zoom · Dimensions in mm'
    else if(mark.length<1)t='Pick the first point on a view.'
    else if(mark.length===1)t='Pick the second point in the same view. Hold Shift to align.'
    else{
      const n=projected(...mark)
      dialog.dataset.mm=n.toFixed(7)
      t=distanceText(n)+' projected · '+plates[active].name+' view · Click to begin again'
    }
    if(status.textContent!==t)status.textContent=t
  }
  function layout(){
    small=innerWidth<738||innerHeight<480
    const wasFolded=fold
    fold=innerWidth<1170||innerHeight<545
    if(!wasFolded&&fold)details=false
    if(small&&!solo)solo=current
    dialog.classList.toggle('diSingle',!!solo)
    dialog.classList.toggle('diFold',fold)
    dialog.classList.toggle('diWithInfo',details)
    dialog.classList.toggle('diMeasuring',ruler)
    dialog.classList.toggle('diCompact',small)
    note.hidden=!details
    state(op('note'),details)
    state(op('ruler'),ruler);state(op('labels'),labels)
    state(op('all'),!solo)
    op('all').hidden=small
    for(const btn of all('[data-view]'))state(btn,btn.dataset.view===solo)
    if(!model)return
    const {left,high}=division(model.mm,board.clientWidth,board.clientHeight)
    board.style.setProperty('--first',left+'px')
    board.style.setProperty('--high',high+'px')
    for(const p of Object.values(plates)){
      p.el.hidden=!!solo&&solo!==p.port
      const btn=p.el.querySelector('[data-di="expand"]')
      const mode=solo?'Minimize':'Maximize'
      if(btn.dataset.ic!==mode){
        btn.dataset.ic=mode;btn.innerHTML=icon(mode,15)
        btn.title=solo?'Return to all views':'Enlarge this view'
        btn.setAttribute('aria-label',btn.title)
      }
      btn.hidden=small
      place(p)
    }
    tell()
  }
  function setZoom(port,k,anchor=null){
    const p=plates[port]
    if(!p.plan)return
    const a=anchor||{x:p.plan.cx,y:p.plan.cy}
    zoomAt(p.move,p.plan,p.plan.local(a),a,k)
    place(p)
  }
  function focus(port,full=true){
    if(port)current=port
    solo=full?current:''
    if(fold)details=false
    layout()
    plates[current].el.focus({preventScroll:true})
  }
  function flip(port){
    if(!brush)return
    if(port==='iso')quarter=(quarter+1)%8
    else flipped[port]=!flipped[port]
    if(active===port)resetMark()
    const p=plates[port];p.move=newPose()
    capture(p,base());place(p);tell()
  }
  function measure(port,point,shift,moving=false){
    if(active!==port||mark.length!==1){
      if(moving)return
      if(active!==port&&mark.length===1)toast('Started a new line in the '+plates[port].name.toLowerCase()+' view.')
      resetMark()
      active=port
    }
    const p=sampleWithin(point,plates[port].plan)
    const b=shift&&mark.length?orthogonal(mark[0],p):p
    if(moving)preview=b
    else{mark.push(b);preview=null}
    for(const a of Object.values(plates))ink(a)
    tell()
  }
  function hitPoint(ev,p){
    const r=p.el.getBoundingClientRect()
    return {x:ev.clientX-r.left,y:ev.clientY-r.top}
  }
  function fromEvent(e){return e.target.closest('[data-di-view]')?.dataset.diView}
  function pinch(){
    const a=[...points.values()]
    return {x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.max(1,projected(...a))}
  }
  board.addEventListener('pointerdown',e=>{
    if(!list.hidden||e.target.closest('button')||e.button!==0)return
    const port=fromEvent(e),p=plates[port]
    if(!p?.plan||gesture&&port!==gesture.port||points.size>1)return
    e.preventDefault()
    if(fold&&details){details=false;layout();return}
    current=port
    p.el.focus({preventScroll:true})
    if(!e.padInput)p.el.setPointerCapture(e.pointerId)
    const a=hitPoint(e,p)
    points.set(e.pointerId,a)
    if(points.size===1){
      gesture={port,start:a,base:p.plan,moved:false}
    }else{
      const initial=pinch()
      gesture={port,initial,point:p.plan.local(initial),scale:p.move.scale,moved:true}
    }
  })
  board.addEventListener('pointermove',e=>{
    const port=fromEvent(e),p=plates[port]
    if(!p?.plan)return
    const a=hitPoint(e,p)
    if(!gesture){
      if(ruler&&e.pointerType!=='touch'&&!e.target.closest('button'))measure(port,p.plan.local(a),e.shiftKey,true)
      return
    }
    if(!points.has(e.pointerId)||port!==gesture.port)return
    points.set(e.pointerId,a)
    if(gesture.initial){
      if(points.size!==2)return
      const now=pinch()
      zoomAt(p.move,p.plan,gesture.point,now,now.d/gesture.initial.d*gesture.scale/p.move.scale)
      place(p);return
    }
    if(!gesture.moved&&projected(a,gesture.start)<4)return
    gesture.moved=true
    const start=gesture.base.local(gesture.start)
    if(p.move.scale>1){
      zoomAt(p.move,p.plan,start,a,1)
      place(p)
    }else if(ruler){
      if(!mark.length||active!==port||mark.length===2)measure(port,start,false)
      measure(port,p.plan.local(a),e.shiftKey,true)
    }
  })
  function end(e){
    if(!gesture||!points.has(e.pointerId))return
    const p=plates[gesture.port]
    if(e.type==='pointerup'&&ruler&&!gesture.initial&&(!gesture.moved||p.move.scale===1)){
      measure(gesture.port,p.plan.local(hitPoint(e,p)),e.shiftKey)
    }
    points.delete(e.pointerId)
    if(!points.size)gesture=null
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(name,end)
  board.addEventListener('dblclick',e=>{
    const port=fromEvent(e)
    if(port&&!ruler&&!e.target.closest('button')){
      if(small)setZoom(port,plates[port].move.scale===1?2:1/18,hitPoint(e,plates[port]))
      else focus(port,!solo)
    }
  })
  board.addEventListener('wheel',e=>{
    const port=fromEvent(e)
    if(!port||!plates[port].image)return
    e.preventDefault()
    current=port
    const rate=e.deltaMode===1?.06:e.ctrlKey?.012:.002
    setZoom(port,Math.exp(-e.deltaY*rate),hitPoint(e,plates[port]))
  },{passive:false})
  function matches(){
    const results=$('.diMatches')
    results.innerHTML=catalogResults(search.value)
    const a=results.querySelector(`[data-index="${index}"]`)
    if(a){
      a.setAttribute('aria-current','true')
      if(!search.value)a.scrollIntoView({block:'center'})
    }
  }
  function menu(on){
    list.hidden=!on
    if(on){
      search.value=''
      matches()
      search.focus()
    }else op('list').focus({preventScroll:true})
  }
  function act(key,port=current){
    if(!list.hidden&&key!=='list')menu(false)
    if(key==='list')return menu(list.hidden)
    if(key==='close')return peer?peer.send('close'):close()
    if(key==='prev'||key==='next')return page(key==='prev'?-1:1)
    if(key==='rotate'){
      if(peer)return peer.send('swap')
      close()
      return rotate(item)
    }
    if(!brush)return
    current=port
    switch(key){
      case 'in':return setZoom(port,1.3)
      case 'out':return setZoom(port,1/1.3)
      case 'all':return focus(current,false)
      case 'select':return focus(port)
      case 'expand':return focus(port,!solo)
      case 'flip':return flip(port)
      case 'ruler':ruler=!ruler;resetMark();break
      case 'labels':labels=!labels;break
      case 'note':details=!details;break
      case 'reset':
        for(const p of Object.values(plates))p.move=newPose()
        resetMark();break
      default:return
    }
    layout()
  }
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b){if(!list.hidden&&!list.contains(e.target))menu(false);return}
    if(b.dataset.index!=null){
      choose(atlas[Number(b.dataset.index)])
      op('list').focus({preventScroll:true})
      return
    }
    if(b.dataset.di)act(b.dataset.di,b.dataset.view||fromEvent(e)||current)
  })
  search.addEventListener('input',matches)
  $('form').addEventListener('submit',e=>{e.preventDefault();$('.diMatches [data-index]')?.click()})
  function escape(){
    if(!list.hidden)return menu(false)
    if(fold&&details)return act('note')
    if(ruler)return act('ruler')
    if(solo&&!small)return focus(current,false)
    if(peer)return peer.send('close')
    close()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();escape()})
  dialog.addEventListener('close',close)
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();escape();return}
    if(e.metaKey||e.altKey||e.ctrlKey||!list.hidden)return
    if(e.key==='Enter'&&e.target.matches('button,a,summary'))return
    const k=e.key.toLowerCase()
    const action={'[':'prev',']':'next','+':'in','=':'in','-':'out','/':'list','0':'all',q:'ruler',h:'labels',i:'note',r:'rotate',f:'flip',home:'reset',enter:'expand'}[k]
    const pane=fromEvent(e)
    if(['1','2','3','4'].includes(k)){e.preventDefault();return focus(ports[Number(k)-1])}
    if(k==='backspace'&&ruler){
      e.preventDefault()
      mark.pop();preview=null;dialog.removeAttribute('data-mm')
      if(!mark.length)resetMark()
      layout();return
    }
    if(k.startsWith('arrow')&&pane){
      const p=plates[pane]
      if(p.plan&&p.move.scale>1){
        const dx=(k==='arrowright')-(k==='arrowleft'),dy=(k==='arrowdown')-(k==='arrowup')
        const {cx,cy,local}=p.plan
        zoomAt(p.move,p.plan,local({x:cx+dx*25,y:cy+dy*25}),{x:cx,y:cy},1)
        place(p);e.preventDefault()
      }
      return
    }
    if(action){e.preventDefault();act(action,pane||current)}
  })
  // Follow the selected sheet even when the four views share one dialog.
  dialog.padPane=()=>plates[solo||current]?.el
  const resize=new ResizeObserver(layout)
  dialog.showModal()
  w.study=()=>{}
  layout()
  resize.observe(board)
  addEventListener('resize',layout,{signal:listening.signal})
  op('list').focus()
  choose(item)
  if(!records.length)fetch('/api/sources',{signal:listening.signal}).then(r=>r.json()).then(data=>{
    if(!ended&&Array.isArray(data)){
      records=data
      if(model)makeNote()
    }
  }).catch(()=>{})
  return peer?{close}:true
}
