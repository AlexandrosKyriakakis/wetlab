import './microscopy.css'
import {ocular} from './ocular.js'

// instruments-09 and -10 are two published 2304 x 1728 frames of one field.
// Matching edges in 20 separate patches gives B(x+2, y+6) for A(x, y).
// Display their common rectangle with one camera. Neither file is modified.
const w=2302, h=1722
const examples=[[1008,1264],[1520,720],[448,640]]
const hints=[
  'The marked grain looks pale in A and almost black in B. Its outline stays in place.',
  'Compare this grain with its neighbours. Some stay bright even as this one goes dark.',
  'In B this grain looks grey. The lighting changed how much light reached the camera.'
]
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
const icon=path=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`
const paths={
  eye:'M2 12Q12 -3 22 12 Q12 27 2 12Z M15.5 12 A3.5 3.5 0 1 1 8.5 12 A3.5 3.5 0 1 1 15.5 12',
  close:'M6 6 18 18 M6 18 18 6',
  wipe:'M12 2V22 M5 5H3V19H5 M19 5H21V19H19 M8 10L6 12 8 14 M16 10L18 12 16 14',
  pair:'M2 4H10V20H2Z M14 4H22V20H14Z',
  plus:'M5 12H19 M12 5V19', minus:'M5 12H19',
  fit:'M3 9V3H9 M15 3H21V9 M3 15V21H9 M15 21H21V15',
  focus:'M2 12H6 M18 12H22 M12 2V6 M12 18V22 M20 12A8 8 0 1 1 4 12A8 8 0 1 1 20 12 M12 12h.01',
  divider:'M9 8L5 12 9 16 M15 8L19 12 15 16',
  info:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12 M12 11V16 M12 7.5h.01',
}
const button=(key,label,name='')=>`<button type="button" data-micro="${key}" aria-label="${label}" title="${label}">${icon(paths[key])}${name?`<span>${name}</span>`:''}</button>`

export function microscopy(){
  const existing=document.getElementById('microscopy')
  if(existing)return existing
  const previous=document.activeElement, root=document.createElement('dialog')
  root.id='microscopy'
  root.setAttribute('aria-labelledby','micro-heading')
  root.setAttribute('aria-describedby','micro-how')
  root.setAttribute('aria-modal','true')
  root.dataset.mode='pair'
  root.innerHTML=`
    <div class="mi-frame">
      <header>
        <div class="mi-name">
          <div class="mi-code">Microscopy <i></i> Field 0110061</div>
          <h1 id="micro-heading">Sandstone under polarised light</h1>
        </div>
        <div class="mi-tools">
          <div class="mi-group" role="group" aria-label="Comparison mode">
            ${button('pair','Side by side','Pair')}${button('wipe','Wipe comparison','Wipe')}${button('eye','View marked point through the eyepiece','Eyepiece')}
          </div>
          <div class="mi-group mi-controls" role="group" aria-label="Digital zoom">
            ${button('minus','Zoom out')}<output aria-label="Zoom relative to fit">1.0×</output>
            ${button('plus','Zoom in')}${button('fit','Fit full field')}
          </div>
        </div>
        ${button('close','Close microscopy')}
      </header>
      <section class="mi-field" aria-label="Linked sandstone views" tabindex="0">
        ${['A','B'].map((letter,i)=>`<div class="mi-pane" data-frame="${letter}">
          <div class="mi-photo"><img draggable="false" alt="Sandstone, view ${letter}. ${i?'The marked example grains are darker in this view.':'Bright grains are embedded in a finer matrix.'}"></div>
          <div class="mi-target" aria-hidden="true"></div>
          <span class="mi-letter">${letter}</span>
        </div>`).join('')}
        <div class="mi-wiper" role="slider" aria-label="Share of view A" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" hidden>
          <div>${icon(paths.divider)}</div>
        </div>
        <div class="mi-loading" role="status">Opening the two photographs…</div>
      </section>
      <section class="mi-notes">
        ${button('focus','Find a grain','Find a grain')}
        <div class="mi-copy">
          <p id="micro-how" aria-live="polite">The marked grain changes brightness under different polarisation. Its outline stays in place.</p>
          <p class="mi-help">Select a point in either view. Drag to pan and scroll or pinch to zoom.</p>
        </div>
        ${button('info','About the images and controls','About')}
      </section>
      <footer>
        <span>Archive photographs © <a target="_blank" rel="noopener noreferrer" href="https://commons.wikimedia.org/wiki/File:0110061_qtz-wacke_matrix_qtz_20x_XPL.jpg#filehistory">M.C. Rygel</a> · <a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></span>
        <span class="mi-limits">Digital comparison only · No live feed</span>
      </footer>
      <section class="mi-about" tabindex="-1" role="region" aria-label="About the photographs" hidden>
        <h2>One field, two views</h2>
        <p>These are photographs of the same thin slice of sandstone. The bright shapes are mineral grains. Finer material fills the gaps. Find a grain that changes brightness, then look for one nearby that changes less.</p>
        <p>The photographer used plane and crossed polarisation. These two lighting arrangements can make the same grain transmit different amounts of light. The archive lists A as the later plane-polarised revision and B as the earlier XPL image.</p>
        <h3>Reading the comparison</h3>
        <p>Each original includes a 1 mm scale bar. The viewer shifts B two pixels left and six up to align grain edges. The frames may still differ slightly. The zoom number describes the screen view relative to Fit. It cannot establish optical magnification or mineral identity.</p>
        <h3>Controls</h3>
        <p>Tap or click to mark a grain. Double-click to enlarge it. Drag to pan or pinch to zoom. In Wipe, drag the divider across the grain.</p>
        <p>Use + and − to zoom, 0 to reset, arrow keys to pan and [ or ] to move the divider. G jumps to an example grain. Escape closes this note.</p>
        <p class="mi-originals"><a href="/references/instruments/sandstone.jpg" target="_blank" rel="noopener">Original A ↗</a><a href="/references/instruments/sandstone-pair.jpg" target="_blank" rel="noopener">Original B ↗</a></p>
        <button type="button" data-micro="back">Back to comparison</button>
      </section>
    </div>`
  document.body.append(root)
  const find=s=>root.querySelector(s), control=k=>find('[data-micro="'+k+'"]')
  const field=find('.mi-field'), panes=[...root.querySelectorAll('.mi-pane')]
  const photos=panes.map(p=>p.querySelector('.mi-photo')), imgs=photos.map(p=>p.firstElementChild)
  const markers=panes.map(p=>p.querySelector('.mi-target'))
  const wipe=find('.mi-wiper'), readout=find('output'), about=find('.mi-about'), loading=find('.mi-loading')
  const clean=new AbortController(), {signal}=clean
  const points=new Map()
  let mode='pair', ratio=.5, zoom=1, cx=w/2, cy=h/2, pin=examples[0], example=0
  let pw=0, ph=0, fit=1, anim=0, dragging=null, tap, ready=false
  const offset=(v,s,span)=>span/2-v*s
  const scale=()=>zoom*fit
  function restrict(value,space,total,s){
    const edge=Math.min(total/2,space/(2*s))
    return clamp(value,edge,total-edge)
  }
  function draw(){
    const s=scale()
    cx=restrict(cx,pw,w,s)
    cy=restrict(cy,ph,h,s)
    const x=offset(cx,s,pw), y=offset(cy,s,ph)
    const left=Math.max(0,x), right=Math.min(pw,x+w*s)
    const divider=left+(right-left)*ratio
    for(const [i,p] of photos.entries()){
      p.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+s+')'
      const px=pin[0]*s+x, py=pin[1]*s+y
      markers[i].style.transform='translate3d('+px+'px,'+py+'px,0) translate(-50%,-50%)'
      markers[i].style.width=clamp(s*(pin===examples[0]?210:160),27,174)+'px'
      markers[i].hidden=!ready||px<0||py<0||px>pw||py>ph
    }
    panes[1].style.clipPath=mode==='wipe'?'inset(0 0 0 '+divider+'px)':''
    wipe.style.left=divider+'px'
    wipe.setAttribute('aria-valuenow',String(Math.round(ratio*100)))
    readout.textContent=zoom.toFixed(1)+'×'
    control('plus').disabled=!ready||zoom>=12
    control('minus').disabled=!ready||zoom<=1
    field.classList.toggle('mi-can-pan',zoom>1)
  }
  function measure(){
    const rect=panes[0].getBoundingClientRect()
    pw=rect.width;ph=rect.height
    fit=Math.max(.001,Math.min(pw/w,ph/h))
    draw()
  }
  function switchMode(value){
    cancelAnimationFrame(anim)
    mode=root.dataset.mode=value
    control('pair').setAttribute('aria-pressed',mode==='pair')
    control('wipe').setAttribute('aria-pressed',mode==='wipe')
    wipe.hidden=mode!=='wipe'
    find('.mi-help').textContent=mode==='wipe'?'Drag the divider across a grain. Scroll or pinch to zoom.':'Mark a point in either view. Drag to pan and scroll or pinch to zoom.'
    measure()
  }
  function travel(z,x,y){
    cancelAnimationFrame(anim)
    const base=performance.now(),from=[zoom,cx,cy]
    const instant=matchMedia('(prefers-reduced-motion: reduce)').matches
    const tick=now=>{
      const t=instant?1:1-Math.pow(1-clamp((now-base)/230,0,1),3)
      zoom=from[0]+(z-from[0])*t
      cx=from[1]+(x-from[1])*t
      cy=from[2]+(y-from[2])*t
      draw()
      if(t<1)anim=requestAnimationFrame(tick)
    }
    anim=requestAnimationFrame(tick)
  }
  const how=find('#micro-how'),intro=how.textContent
  function reset(){
    how.textContent=intro
    pin=examples[0]; example=0; ratio=.5
    control('focus').querySelector('span').textContent='Find a grain'
    control('focus').setAttribute('aria-label','Find a grain')
    control('focus').title='Find a grain'
    travel(1,w/2,h/2)
  }
  function nextGrain(){
    how.textContent=hints[example%examples.length]
    pin=examples[example++%examples.length]
    ratio=.72
    control('focus').querySelector('span').textContent='Next grain'
    control('focus').setAttribute('aria-label','Next grain')
    control('focus').title='Next grain'
    travel(3.35,...pin)
  }
  function toggleInfo(on){
    about.hidden=!on
    for(const el of about.parentNode.children)if(el!==about)el.inert=on
    control('info').setAttribute('aria-expanded',on)
    if(on)about.scrollTop=0
    const focusTarget=on?about:control('info')
    focusTarget.focus({preventScroll:true})
  }
  function dismiss(){
    if(signal.aborted)return
    clean.abort(); observer.disconnect(); cancelAnimationFrame(anim)
    if(root.open)root.close()
    root.remove()
    if(previous?.isConnected)previous.focus({preventScroll:true})
  }
  const actions={
    pair:()=>switchMode('pair'),wipe:()=>switchMode('wipe'),
    eye:()=>{if(!ready)return;cancelAnimationFrame(anim);ocular({point:pin,returnPoint:p=>{pin=p;ratio=.72;how.textContent='The marker follows the last point from the eyepiece.';travel(Math.max(2.4,zoom),...pin)}})},
    plus:()=>travel(Math.min(12,zoom*1.5),cx,cy),
    minus:()=>travel(Math.max(1,zoom/1.5),cx,cy),
    fit:reset,close:dismiss,focus:nextGrain,
    info:()=>toggleInfo(true),back:()=>toggleInfo(false)
  }
  for(const [k,fn] of Object.entries(actions))control(k).onclick=fn
  root.addEventListener('pointerdown',e=>{
    if(!about.hidden&&!about.contains(e.target))toggleInfo(false)
  })
  root.addEventListener('cancel',e=>{ e.preventDefault(); about.hidden?dismiss():toggleInfo(false) })
  root.addEventListener('close',dismiss)
  for(const type of ['pointerdown','click','wheel'])root.addEventListener(type,e=>e.stopPropagation(),{passive:true})
  function position(e,pane){
    const box=pane.getBoundingClientRect()
    return [e.clientX-box.left,e.clientY-box.top]
  }
  const world=([x,y])=>[cx+(x-pw/2)/scale(),cy+(y-ph/2)/scale()]
  function anchor(z,source,at){
    cancelAnimationFrame(anim)
    zoom=clamp(z,1,12)
    cx=source[0]-(at[0]-pw/2)/scale()
    cy=source[1]-(at[1]-ph/2)/scale()
    draw()
  }
  field.addEventListener('wheel',e=>{
    e.preventDefault()
    if(!ready)return
    const pos=position(e,e.target.closest('.mi-pane')||panes[0])
    const amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?ph:1)
    anchor(zoom*Math.exp(-amount*(e.ctrlKey ? .009 : .0024)),world(pos),pos)
  },{passive:false})
  function gesture(){
    const [a,b]=points.values()
    return b?{center:[(a[0]+b[0])/2,(a[1]+b[1])/2],distance:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}:{center:a,distance:1}
  }
  function start(pane,kind){
    const {center,distance}=gesture()
    dragging={pane,kind,center,distance,zoom,source:world(center),moved:kind!=='pan'}
  }
  field.addEventListener('pointerdown',e=>{
    if(e.button!==0||points.size>1||!ready)return
    const pane=dragging?.pane||e.target.closest('.mi-pane')||panes[0]
    const kind=points.size?'pinch':wipe.contains(e.target)?'wipe':'pan'
    cancelAnimationFrame(anim)
    if(!e.padInput)field.setPointerCapture(e.pointerId)
    points.set(e.pointerId,position(e,pane));start(pane,kind)
    field.classList.add('mi-dragging')
    const focusTarget=kind==='wipe'?wipe:field
    focusTarget.focus({preventScroll:true})
  })
  field.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return
    const a=dragging
    points.set(e.pointerId,position(e,a.pane))
    const {center,distance}=gesture()
    if(a.kind==='wipe'){
      const width=Math.min(pw,scale()*w)
      ratio=clamp((center[0]-(pw-width)/2)/width,0,1)
      draw();return
    }
    if(!a.moved&&Math.hypot(center[0]-a.center[0],center[1]-a.center[1])<4)return
    a.moved=true
    anchor(a.zoom*distance/a.distance,a.source,center)
  })
  function end(e){
    if(!points.has(e.pointerId))return
    points.delete(e.pointerId)
    if(points.size){start(dragging.pane,'pinch');return}
    const a=dragging
    dragging=null;field.classList.remove('mi-dragging')
    if(a.moved||e.type!=='pointerup')return
    const [x,y]=a.source
    if(x<0||x>w||y<0||y>h)return
    how.textContent='Follow the same point in both photographs. Look for changes in brightness or texture.'
    pin=[x,y];draw()
    if(tap&&e.timeStamp-tap.time<350&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<20){
      if(zoom>=8)reset()
      else travel(Math.min(12,zoom*2.15),x,y)
      tap=null
    }else tap={time:e.timeStamp,x:e.clientX,y:e.clientY}
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(type,end)
  function keyboard(e){
    if(!root.open||document.getElementById('ocular')?.open)return
    e.stopPropagation()
    if(e.key==='Escape'){
      e.preventDefault()
      if(about.hidden)dismiss();else toggleInfo(false)
      return
    }
    if(e.key==='Tab'){
      const tab=[...root.querySelectorAll('button:enabled,a[href],[tabindex="0"]')].filter(el=>el.offsetWidth&&!el.closest('[inert]'))
      const limit=e.shiftKey?tab[0]:tab.at(-1)
      if(e.target===limit||(e.target===about&&e.shiftKey)){e.preventDefault();(e.shiftKey?tab.at(-1):tab[0]).focus()}
      return
    }
    if(!about.hidden||!ready||e.altKey||e.ctrlKey||e.metaKey)return
    const key=e.key.toLowerCase(), move={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key]
    if(mode==='wipe'&&(['[',']'].includes(key)||e.target===wipe&&(move||['home','end'].includes(key)))){
      ratio=key==='home'?0:key==='end'?1:clamp(ratio+(['[','arrowleft','arrowdown'].includes(key)?-.05:.05),0,1)
      draw()
    }else if(move){
      cancelAnimationFrame(anim)
      cx+=move[0]*pw*.08/scale()
      cy+=move[1]*ph*.08/scale()
      draw()
    }else if(['+','='].includes(key))actions.plus()
    else if(key==='-')actions.minus()
    else if(key==='0')reset()
    else if(key==='g')nextGrain()
    else return
    e.preventDefault()
  }
  window.addEventListener('keydown',keyboard,{capture:true,signal})
  const observer=new ResizeObserver(measure)
  observer.observe(panes[0])
  root.showModal()
  control('close').focus({preventScroll:true})
  switchMode('pair')
  imgs[0].src='/references/instruments/sandstone.jpg'
  imgs[1].src='/references/instruments/sandstone-pair.jpg'
  Promise.all(imgs.map(img=>img.decode())).then(()=>{
    if(signal.aborted)return
    if(imgs.some(img=>img.naturalWidth!==2304||img.naturalHeight!==1728))throw Error('Size mismatch')
    ready=true
    root.dataset.ready='true'
    loading.hidden=true
    measure()
  }).catch(()=>{
    if(signal.aborted)return
    loading.textContent='The local photographs could not be matched. Reopen this view to retry.'
    root.dataset.ready='error'
    for(const key of ['pair','wipe','eye','plus','minus','fit','focus'])control(key).disabled=true
  })
  return root
}
