import {icon,esc} from '../ui/shared.js'
import {guide} from '../guide.js'
import {equipment,plainName} from '../products.js'
import {direction,lengths,screenLine} from './rays.js'
import {decodeSolids} from './solids.js'
import {views} from './views.js'
import './ruler.css'

const units=m=>m>=1?m.toFixed(3)+' m':m>0&&m<.0005?'<1 mm':Math.round(m*1000)+' mm'
const label=hit=>guide[hit.id]?.title||'Room surface'
const valid=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)
const svg=s=>document.createElementNS('http://www.w3.org/2000/svg',s)
const at=(el,[x,y])=>{el.style.left=x+'px';el.style.top=y+'px'}
async function readGeometry(offline){
  if(offline){
    const src=document.getElementById('solids')?.textContent
    if(!src)throw new Error('No bundled measurement geometry.')
    const raw=atob(src),packed=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)packed[i]=raw.charCodeAt(i)
    return decodeSolids(packed)
  }
  const r=await fetch('/360/solids.bin.gz')
  if(!r.ok)throw new Error('Measurement geometry unavailable.')
  return decodeSolids(new Uint8Array(await r.arrayBuffer()))
}

export function spatialDetails(hit){
  if(!hit)return ''
  const item=hit.key&&equipment.find(v=>v.key===hit.key)
  const name=item?plainName(item):''
  return `<div class="sp-part">
    ${name?`<strong>${esc(name)}</strong>`:''}
    <span>${esc(units(hit.distance))} from this viewpoint</span>
    <span>${esc(units(Math.max(0,hit.point[1])))} above the model floor</span>
    <button data-sp="ruler-here">${icon('Ruler',15)} Measure from here</button></div>`
}

// Only the lead window needs a copy of the frozen geometry. Peers report
// their actual world direction. The chosen points then return in room space.
export function ruler({root,offline,mirror,remote,invalidate,pose,ready}){
  let cast,loading,camera,request=0,timer,shiftTimer,last=-1,hasLoaded=false
  const pad=root.querySelector('.sp-pad'),footer=root.querySelector('.sp-footer')
  const drawing=document.createElement('div')
  drawing.className='sp-drawing'
  drawing.setAttribute('aria-hidden','true')
  drawing.innerHTML=`<svg width="100%" height="100%"></svg>
    <div class="sp-endpoint" hidden>A</div><div class="sp-endpoint sp-second" hidden>B</div>
    <div class="sp-measureLabel" hidden></div><i class="sp-point" hidden></i>`
  const dots=drawing.querySelectorAll('.sp-endpoint'),tag=drawing.querySelector('.sp-measureLabel')
  const pin=drawing.querySelector('.sp-point')
  const layer=drawing.querySelector('svg'),lines=[svg('line'),svg('line')]
  layer.append(...lines)
  pad.after(drawing)
  const box=document.createElement('div'),toast=document.createElement('div')
  box.className='sp-measuring'
  box.hidden=true
  box.innerHTML=`<div role="status" aria-live="polite"></div><div>
    <button data-sp="undo" aria-label="Undo last point" title="Undo last point · Backspace">${icon('RotateCcw',16)}</button>
    <button data-sp="ruler-end" class="sp-endMeasure" aria-label="Close ruler" title="Close ruler · Q">${icon('X',17)}</button></div>`
  const readout=box.firstElementChild,undo=box.querySelector('[data-sp=undo]')
  toast.className='sp-tip'
  toast.setAttribute('role','status')
  toast.hidden=true
  if(!mirror){footer.prepend(box);root.append(toast)}
  function say(text,ms=2000){
    clearTimeout(timer)
    toast.textContent=text
    toast.hidden=!text
    if(text&&ms)timer=setTimeout(()=>toast.hidden=true,ms)
  }
  function prepare(){
    if(mirror||cast||loading)return loading
    root.dataset.geometry='loading'
    loading=readGeometry(offline).then(fn=>{
      cast=fn
      root.dataset.geometry='ready'
      return true
    }).catch(()=>{
      root.dataset.geometry='failed'
      return false
    }).finally(()=>{loading=null})
    return loading
  }
  function stop(){
    ++request
    clearTimeout(shiftTimer)
    camera=null
    say('')
    last=-1
    hasLoaded=false
    drawing.hidden=true
  }
  function clear(s){
    ++request
    clearTimeout(shiftTimer)
    say('')
    s.marks=[]
    s.hit=null
    s.selection++
  }
  function toggle(s,on,start){
    clear(s)
    s.measure=!!on
    s.info=''
    if(on){
      if(start)s.marks=[start]
      s.clean=s.turn=false
      prepare()
    }
  }
  function undoMark(s){
    if(!s.measure)return
    ++request
    s.marks=(s.marks||[]).slice(0,-1)
    s.selection++
    say('')
  }
  async function press(i,ray){
    const s=pose()
    if(s.i!==i||!ready()||!valid(ray)||Math.abs(Math.hypot(...ray)-1)>.0001||s.turn||s.clean||s.info)return
    const serial=++request
    if(!cast){
      say('Opening the frozen model…',0)
      const ok=await prepare()
      if(serial!==request||!ready())return
      if(!ok||!cast){say('The model could not open. Use L for marked objects.');return}
      say('')
    }
    const hit=cast(views[i].eye,ray)
    if(!hit||!Object.hasOwn(guide,hit.id)||!valid(hit.point)||!Number.isFinite(hit.distance)){
      say('No model surface here. Try a nearby object.')
      return
    }
    if(!s.measure){s.hit=hit;s.info=hit.id}
    else s.marks=s.marks?.length===1?[s.marks[0],hit]:[hit]
    s.selection++
    invalidate(.25)
  }
  function choose(x=innerWidth*.5,y=innerHeight*.5,delayed=false){
    if(!camera||!ready()||pose().turn)return
    const i=pose().i,ray=direction(camera,x/innerWidth,y/innerHeight)
    clearTimeout(shiftTimer)
    const send=()=>remote('surface',i,ray)
    if(delayed&&!pose().measure)shiftTimer=setTimeout(send,246)
    else send()
  }
  function cancel(){clearTimeout(shiftTimer)}
  function text(s){
    if(mirror)return
    box.hidden=!s.measure
    if(!s.measure)return
    const [a,b]=s.marks||[]
    undo.disabled=!a
    const prompt=!a?'Choose a first point':!b?'Choose a second point':units(lengths(a.point,b.point).length)
    const title=b?'Model distance':a?'Point A  ·  '+label(a):'Model ruler'
    const explain=()=>{
      if(!a)return 'Select a surface. Drag or zoom for a closer look.'
      if(!b)return units(a.distance)+' from the viewer. Select another surface.'
      const span=lengths(a.point,b.point)
      return 'Horizontal '+units(span.horizontal)+'  ·  Vertical '+units(span.height)
    }
    readout.innerHTML=`<small>${esc(title)}</small><b>${esc(prompt)}</b>
      <span>${esc(explain())}</span>
      <em>${b?esc(label(a)+' → '+label(b)):'The first surface includes transparent glass.'}</em>`
  }
  function draw(c,s){
    camera=c
    if(!hasLoaded){hasLoaded=true;prepare()}
    const ruler=s.measure,marks=ruler?s.marks:s.info&&s.hit?[s.hit]:[]
    root.classList.toggle('sp-measure',!!ruler)
    if(last!==s.selection){last=s.selection;text(s)}
    drawing.hidden=!!(s.clean||!marks?.length)
    if(drawing.hidden)return
    const {points,line}=screenLine(c,marks.map(m=>m.point),innerWidth,innerHeight)
    for(let i=0;i<2;i++){
      dots[i].hidden=!ruler||!points[i]
      if(!dots[i].hidden)at(dots[i],points[i])
    }
    pin.hidden=ruler||!points[0]
    if(!pin.hidden)at(pin,points[0])
    if(!mirror){
      // Keep the picked point in sight when the explanation opens.
      const card=root.querySelector('.sp-info')
      const atRight=!!(!pin.hidden&&points[0][0]>innerWidth*.55&&innerWidth>810)
      card.classList.toggle('sp-align-left',atRight)
    }
    layer.style.display=line?'':'none'
    tag.hidden=true
    if(!line)return
    const [[x1,y1],[x2,y2]]=line
    for(const node of lines)for(const [key,value] of Object.entries({x1,y1,x2,y2}))node.setAttribute(key,value)
    if(points.every(Boolean)&&Math.hypot(x2-x1,y2-y1)>106){
      const xy=[(x1+x2)*.5,(y1+y2)*.5-25]
      if(xy[0]>47&&xy[0]<innerWidth-47&&xy[1]>18&&xy[1]<innerHeight-18){
        tag.textContent=units(lengths(marks[0].point,marks[1].point).length)
        tag.hidden=false
        at(tag,xy)
      }
    }
  }
  return {draw,press,choose,clear,toggle,undoMark,stop,cancel}
}
