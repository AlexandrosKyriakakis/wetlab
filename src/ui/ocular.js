import './ocular.css'
import {icon} from './shared.js'
import {clamp,camera,home,barPixels,registration,grains,rectangle,fieldPixels,displayedScale,view,specimen,zoomAt,lengthText,validPoint,meanCodes} from './ocular-math.js'

const originals=['/references/instruments/sandstone.jpg','/references/instruments/sandstone-pair.jpg']
const archive='https://commons.wikimedia.org/wiki/File:0110061_qtz-wacke_matrix_qtz_20x_XPL.jpg#filehistory'
const licence='https://creativecommons.org/licenses/by-sa/4.0/'
const ctrl=(key,ico,title,caption='')=>`<button type="button" data-oc="${key}" title="${title}" aria-label="${title}">${icon(ico,18)}${caption?`<span>${caption}</span>`:''}</button>`
const notes=[
  ['Track a pale grain','Look at the rounded grain in the centre. Switch to B and watch what changes.','Most of this grain goes dark. Its outline is still there.'],
  ['Look for a gradient','The two halves of this grain look similar here. Compare their brightness in B.','The top is almost black. Follow the change in brightness towards the bottom.'],
  ['Compare a neighbour','Compare this grain with the bright grain at its upper right.','This grain turns grey. Other grains nearby stay bright.']
]
const names=['Plane','Crossed']
const licensed=`© <a href="${archive}" target="_blank" rel="noopener noreferrer">M.C. Rygel</a> · <a href="${licence}" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>`
function markup(){
  return `<div class="oc-body">
    <header>
      <div class="oc-id"><small>MICROSCOPY <i></i> FIELD 0110061</small><h2 id="oc-title">Through the eyepiece</h2></div>
      <div class="oc-switch" role="group" aria-label="Polarisation in the photograph">
        ${names.map((n,i)=>`<button type="button" data-oc="${i?'b':'a'}"><em>${i?'B':'A'}</em> ${n}</button>`).join('')}
      </div>
      <div class="oc-right">
        ${ctrl('info','Info','About the images and controls','About')}
        ${ctrl('clear','EyeOff','Hide the controls (H)')+ctrl('close','X','Close eyepiece (Esc)')}
      </div>
    </header>
    <div class="oc-stage">
      <aside class="oc-grains">
        <small class="oc-num">SANDSTONE</small>
        <h3 class="oc-prompt">One slice, two views</h3>
        <p class="oc-hint" aria-live="polite">A thin slice of rock under two kinds of polarised light. Switch to B and see which grains change.</p>
        <div class="oc-tour">${ctrl('play','Play','Play a guided comparison (T)','Guide me')+ctrl('grain','Crosshair','Find a grain (G)','Find a grain')}</div>
        <div class="oc-map"><canvas width="460" height="323" tabindex="0" aria-label="Overview. Select any point to centre the eyepiece. Use arrow keys to pan." role="img"></canvas><i></i></div>
        <div class="oc-meta"><span>Field width</span><strong class="oc-width"></strong></div>
      </aside>
      <div class="oc-core">
        <div class="oc-shell">
          <div class="oc-lens" tabindex="0" role="group" aria-label="Sandstone. Drag to move. Tap to centre. Space switches photographs.">
            <canvas class="oc-photo" aria-label="Selected photograph"></canvas>
            <div class="oc-shade"></div>
            <div class="oc-ret" aria-hidden="true"><i></i></div>
            <div class="oc-tape" aria-hidden="true"><span></span></div>
            <svg class="oc-marks" aria-hidden="true"><line/><circle r="5"/><circle r="5"/></svg>
            <span class="oc-label" hidden></span>
            <div class="oc-wait" role="status">Opening two photographs…</div>
          </div>
          <div class="oc-show">${ctrl('show','Eye','Show controls (H)')}</div>
        </div>
      </div>
      <aside class="oc-sample">
        <small>AT THE CROSSHAIR</small>
        <h3>Same point</h3>
        <p>Mean RGB values from a 13 × 13 pixel square in each photograph.</p>
        ${names.map((n,i)=>`<button class="oc-chip" type="button" data-oc="sample${i}"><canvas width="104" height="104" aria-hidden="true"></canvas><span><b>${i?'B':'A'} · ${n}</b><strong></strong></span></button>`).join('')}
        <div class="oc-rule"><span>Digital zoom</span><strong class="oc-factor">1.0×</strong></div>
        <input type="range" min="0" max="1000" step="1" value="0" aria-label="Digital zoom">
      </aside>
    </div>
    <footer>
      <div class="oc-credit">Archive photos <span>${licensed}</span></div>
      <div class="oc-middle"><p class="oc-coach">Drag to move · Scroll to zoom · Space to switch</p>
        <div class="oc-tools">${ctrl('minus','Minus','Zoom out (−)')}<output class="oc-small">1.0×</output>${ctrl('plus','Plus','Zoom in (+)')}<i></i>
          ${ctrl('ruler','PencilRuler','Measure two points (Q)','Measure')}${ctrl('undo','RotateCcw','Undo last point (Backspace)')}
          ${ctrl('tour','Play','Guided comparison (T)')+ctrl('locate','Crosshair','Next grain (G)')+ctrl('home','Focus','Reset view (0)','Reset')}</div>
      </div>
      <span class="oc-fine">Archive view · Approximate scale</span>
    </footer>
    <div class="oc-info" tabindex="-1" hidden>
      <small>ARCHIVE NOTES</small><h3>What am I seeing?</h3>
      <p>Two photographs of one sandstone thin section. Plane and crossed polarisation give different contrast. Press Space to switch views. A dark patch can still be the same grain. Brightness alone cannot identify it.</p>
      <p>The camera frame stays fixed. Drag to move the rock, tap to centre, or use arrows. The round mask, crosshair, pan and digital zoom belong to this viewer. No live instrument, optical zoom or simulated colour filters are involved.</p>
      <h4>How big is it?</h4>
      <p>Each original has a 1 mm bar spanning 365 pixels. Press Q, then mark two points. Press Enter to mark the centre, or Backspace to undo. Distances are approximate 2D lengths on the image. Absolute calibration and lens distortion are unknown.</p>
      <h4>Where do the numbers come from?</h4>
      <p>The RGB values average 13 × 13 decoded pixels at the crosshair, from 0 to 255 per channel. They describe the files. A calibrated light measurement would require additional information. The rock in B is shifted 2 pixels left and 6 up for alignment. Some edges still differ.</p>
      <h4>Controls</h4>
      <p>+ and − zoom. G jumps to a grain. T plays or stops the comparison. 0 returns to the start. H hides or restores the controls. Escape backs out.</p>
      <p>Two revisions of field 0110061, ${licensed}. Crops and marks here use the same licence. A is the later plane-polarised revision. B is the earlier file labelled XPL.</p>
      <p class="oc-links">${originals.map((url,i)=>`<a href="${url}" target="_blank" rel="noopener">Original ${i?'B':'A'} ↗</a>`).join('')}</p>
      ${ctrl('back','ArrowLeft','Return to the eyepiece','Back to the eyepiece')}
    </div>
  </div>`
}

export function ocular({point,returnPoint}={}){
  const existing=document.getElementById('ocular')
  if(existing)return existing
  const previous=document.activeElement,root=document.createElement('dialog')
  root.id='ocular'
  root.setAttribute('aria-labelledby','oc-title')
  root.innerHTML=markup()
  document.body.append(root)
  const find=s=>root.querySelector(s), control=k=>find('[data-oc="'+k+'"]')
  const lens=find('.oc-lens'),photo=find('.oc-photo'),ctx=photo.getContext('2d',{alpha:false}),tape=find('.oc-tape')
  const overview=find('.oc-map canvas'),map=overview.getContext('2d'), locator=find('.oc-map i')
  const meter=find('.oc-marks'),line=find('.oc-marks line'),dots=[...meter.querySelectorAll('circle')]
  const label=find('.oc-label'),facts=find('.oc-info'),coach=find('.oc-coach'),slider=find('input')
  const patches=[...root.querySelectorAll('.oc-chip')].map(btn=>({
    btn,ctx:btn.querySelector('canvas').getContext('2d',{willReadFrequently:true}),text:btn.querySelector('strong')
  }))
  const images=originals.map(()=>new Image())
  const colours=document.createElement('canvas')
  colours.width=colours.height=13
  const read=colours.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'})
  const clean=new AbortController(), {signal}=clean, fingers=new Map()
  const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let c=point&&validPoint(point)?camera({x:point[0],y:point[1],zoom:2.55}):home()
  let mode=0,d=0,ready=false,measuring=false,marks=[],held=null,hover=null
  let example=-1,step=0,auto=0,motion=0,frame=0,last='',lastRead='',overMode=-1
  const pressed=(key,on)=>control(key).setAttribute('aria-pressed',String(on))
  function describe(){
    const exampleText=notes[example]
    find('.oc-num').textContent=exampleText?'SANDSTONE   /   0'+(example+1)+' OF 03':'SANDSTONE'
    find('.oc-prompt').textContent=exampleText?exampleText[0]:'One slice, two views'
    find('.oc-hint').textContent=exampleText?exampleText[mode+1]:mode?'The grains that darken in B still occupy the same space. Switch back to see their outlines in A.':'A thin slice of rock under two kinds of polarised light. Switch to B and see which grains change.'
    control('grain').querySelector('span').textContent=example<0?'Find a grain':'Next grain'
  }
  function showControls(){
    pressed('a',!mode); pressed('b',!!mode);pressed('ruler',measuring)
    for(const [i,p] of patches.entries())p.btn.setAttribute('aria-pressed',String(i===mode))
    root.dataset.photo=mode?'B':'A'
    root.dataset.rule=String(measuring)
    root.dataset.auto=String(!!auto)
    for(const key of ['play','tour']){
      const el=control(key),name=auto?'Stop':'Guide me'
      el.innerHTML=icon(auto?'Square':'Play',17)+(key==='play'?' <span>'+name+'</span>':'')
      el.title=auto?'Stop comparison (T)':'Guided comparison (T)'
      el.setAttribute('aria-label',el.title)
    }
    control('undo').hidden=!measuring
    control('undo').disabled=!marks.length
    coach.textContent=measuring?['Mark the first point','Mark the other end','Select a point to start again'][marks.length]:auto?'Watch the centre as the light changes':'Drag to move · Scroll to zoom · Space to switch'
    describe()
    draw()
  }
  function paintReadout(){
    // Read the original pixels directly. Display scaling, the circular
    // vignette and the reticle never enter these measurements.
    const x=Math.floor(c.x),y=Math.floor(c.y),key=x+'/'+y
    if(lastRead===key)return
    lastRead=key
    for(const [i,p] of patches.entries()){
      const dx=x+registration[i][0],dy=y+registration[i][1]
      read.drawImage(images[i],dx-6,dy-6,13,13,0,0,13,13)
      const rgb=meanCodes(read.getImageData(0,0,13,13).data)
      p.text.textContent=rgb.join('  ')
      p.btn.setAttribute('aria-label',names[i]+', mean RGB '+rgb.join(', '))
      const s=p.ctx
      s.fillStyle='#061017'; s.fillRect(0,0,104,104)
      s.drawImage(images[i],dx-52,dy-52,104,104,0,0,104,104)
      s.strokeStyle='#062124cf';s.lineWidth=4;s.strokeRect(45.5,45.5,13,13)
      s.strokeStyle='#82ffda';s.lineWidth=2;s.strokeRect(45.5,45.5,13,13)
    }
  }
  function measurements(){
    const pair=marks.length===1&&hover?[marks[0],hover]:marks
    const screen=pair.map(p=>view(c,d,p))
    for(const [i,dot] of dots.entries()){
      dot.style.display=screen[i]?'':'none'
      if(screen[i]){
        dot.setAttribute('cx',screen[i][0]);dot.setAttribute('cy',screen[i][1])
      }
    }
    line.style.display=screen.length>1?'':'none'
    label.hidden=screen.length<2
    if(!label.hidden){
      for(const [i,[x,y]] of screen.entries()){line.setAttribute('x'+(i+1),x);line.setAttribute('y'+(i+1),y)}
      line.style.strokeDasharray=marks.length===1?'6 5':'none'
      label.textContent=lengthText(...pair)
      // Stay inside the aperture. Keep an off-screen result in the caption.
      const mid=[0,1].map(i=>(screen[0][i]+screen[1][i])/2-d/2)
      const k=Math.min(1,Math.max(1,d/2-76)/Math.max(.001,Math.hypot(...mid)))
      label.style.left=d/2+k*mid[0]+'px'
      label.style.top=d/2+k*mid[1]+(mid[1]>0?-26:26)+'px'
      label.hidden=Math.hypot(...mid)>d
      if(marks.length===2)coach.textContent=lengthText(...marks)+' · Select a point to start again'
    }
  }
  function paint(){
    if(!ready||!d||signal.aborted)return
    const value=[c.x,c.y,c.zoom,d,photo.width,mode].join('/')
    if(last!==value){
      last=value
      const w=photo.width, s=w/fieldPixels(c)
      ctx.fillStyle='#010305'; ctx.fillRect(0,0,w,w)
      ctx.imageSmoothingEnabled=true
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(images[mode],...registration[mode],...rectangle,w/2-s*c.x,w/2-s*c.y,s*rectangle[0],s*rectangle[1])
      if(overMode!==mode){
        overMode=mode
        map.drawImage(images[mode],...registration[mode],...rectangle,0,0,overview.width,overview.height)
      }
      locator.style.left=100*c.x/rectangle[0]+'%';locator.style.top=100*c.y/rectangle[1]+'%'
      locator.style.width=100*fieldPixels(c)/rectangle[0]+'%'
      const bar=displayedScale(c,d)
      tape.style.width=bar.span+'px'
      tape.firstElementChild.textContent=bar.label
      const z=c.zoom.toFixed(1)+'×'
      find('.oc-width').textContent='≈ '+(fieldPixels(c)/barPixels).toFixed(2)+' mm'
      slider.setAttribute('aria-valuetext',z)
      slider.value=Math.round(Math.log10(c.zoom)*1000)
      for(const el of root.querySelectorAll('.oc-factor,.oc-small'))el.textContent=z
      photo.setAttribute('aria-label',names[mode]+' polarisation, digital zoom '+z)
      control('minus').disabled=c.zoom<=1
      control('plus').disabled=c.zoom>=10
      paintReadout()
    }
    measurements()
  }
  function draw(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()})
  }
  function resize(){
    d=lens.getBoundingClientRect().width
    if(!d)return
    const w=Math.min(4096,Math.ceil(d*devicePixelRatio))
    if(photo.width!==w||photo.height!==w)photo.width=photo.height=w
    draw()
  }
  function stop(){
    cancelAnimationFrame(motion); motion=0
    if(auto){clearTimeout(auto);auto=0;showControls()}
  }
  function manual(){
    stop()
    if(example>=0){example=-1;describe()}
  }
  function travel(dest){
    cancelAnimationFrame(motion)
    if(!animate){c=dest;draw();return}
    const from=c,t0=performance.now()
    const mix=(a,b,t)=>a+(b-a)*t
    function tick(now){
      const t=clamp((now-t0)/460,0,1),k=t*t*(3-2*t)
      c={x:mix(from.x,dest.x,k),y:mix(from.y,dest.y,k),zoom:mix(from.zoom,dest.zoom,k)}
      if(t<1)motion=requestAnimationFrame(tick)
      else{motion=0;c=dest}
      paint()
    }
    motion=requestAnimationFrame(tick)
  }
  function choose(i){stop();mode=i;showControls()}
  function jump(index){
    example=index; mode=0
    const [x,y]=grains[example]
    travel({x,y,zoom:2.65})
  }
  function startGuide(){
    if(auto)return stop()
    stop();measuring=false;marks=[];hover=null;step=0
    function advance(){
      if(step===6){auto=0;showControls();return}
      if(step%2===0)jump(step/2)
      else mode=1
      step++
      auto=setTimeout(advance,4200)
      showControls()
    }
    advance()
  }
  function zoom(factor){
    stop();c=camera({...c,zoom:c.zoom*factor});draw()
  }
  function setPoint(pt){
    if(!validPoint(pt))return
    if(measuring){
      if(marks.length===2)marks=[]
      marks.push(pt); hover=null;showControls()
    }else{
      manual();travel(camera({...c,x:pt[0],y:pt[1]}))
    }
  }
  function about(on){
    stop()
    facts.hidden=!on
    for(const child of facts.parentElement.children)if(child!==facts)child.inert=on
    if(on)facts.scrollTop=0
    const focusTarget=on?facts:control('info')
    focusTarget.focus({preventScroll:true})
  }
  function quiet(on){
    root.classList.toggle('oc-quiet',on)
    lens.focus({preventScroll:true})
    resize()
  }
  function reset(){
    manual();mode=0;marks=[];hover=null;measuring=false
    c=home();showControls()
  }
  function close(){
    if(signal.aborted)return
    stop();clean.abort();obs.disconnect();cancelAnimationFrame(frame)
    if(root.open)root.close()
    root.remove()
    if(previous?.isConnected)previous.focus({preventScroll:true})
    if(ready&&returnPoint)returnPoint([c.x,c.y])
  }
  function back(){
    if(!facts.hidden)about(false)
    else if(root.classList.contains('oc-quiet'))quiet(false)
    else if(auto)stop()
    else if(measuring)actions.ruler()
    else close()
  }
  const actions={
    a:()=>choose(0),b:()=>choose(1),sample0:()=>choose(0),sample1:()=>choose(1),
    plus:()=>zoom(1.25),minus:()=>zoom(.8),
    ruler:()=>{stop();measuring=!measuring;marks=[];hover=null;showControls();lens.focus({preventScroll:true})},
    undo:()=>{marks.pop();hover=null;showControls()},home:reset,
    grain:()=>{stop();jump((example+1)%3);showControls()},locate:()=>actions.grain(),
    tour:startGuide,play:startGuide,clear:()=>quiet(true),show:()=>quiet(false),
    info:()=>about(true),back:()=>about(false),close
  }
  for(const [key,fn] of Object.entries(actions))control(key).onclick=()=>{if(ready||['back','info','close','show','clear'].includes(key))fn()}
  slider.oninput=()=>{stop();c=camera({...c,zoom:10**(Number(slider.value)/1000)});draw()}
  overview.onclick=e=>{
    if(!ready)return
    manual()
    const r=overview.getBoundingClientRect()
    travel(camera({...c,x:(e.clientX-r.left)*rectangle[0]/r.width,y:(e.clientY-r.top)*rectangle[1]/r.height}))
  }
  const pos=e=>{const r=lens.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
  const within=([u,v])=>Math.hypot(u-d/2,v-d/2)<=d/2
  function gesture(){
    const [a,b]=fingers.values()
    return b?{center:[(a[0]+b[0])/2,(a[1]+b[1])/2],dist:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}:{center:a,dist:1}
  }
  function hold(dragged){
    const g=gesture()
    held={...g,zoom:c.zoom,target:specimen(c,d,g.center),dragged}
  }
  lens.addEventListener('pointerdown',e=>{
    if(!ready||e.button!==0||fingers.size===2||!within(pos(e)))return
    stop();hover=null
    lens.focus({preventScroll:true})
    fingers.set(e.pointerId,pos(e));hold(fingers.size>1)
    if(!e.padInput)lens.setPointerCapture(e.pointerId)
  })
  lens.addEventListener('pointermove',e=>{
    if(!ready)return
    const pt=pos(e)
    if(!fingers.has(e.pointerId)){
      if(measuring&&marks.length===1&&!fingers.size){
        const p=specimen(c,d,pt);hover=within(pt)&&validPoint(p)?p:null;draw()
      }
      return
    }
    fingers.set(e.pointerId,pt)
    const {center,dist}=gesture()
    if(!held.dragged&&Math.hypot(center[0]-held.center[0],center[1]-held.center[1])<4)return
    held.dragged=true;manual()
    c=zoomAt(c,d,held.zoom*dist/held.dist,center,held.target)
    draw()
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture'])lens.addEventListener(type,e=>{
    if(!fingers.delete(e.pointerId))return
    if(fingers.size)return hold(true)
    if(!held.dragged&&e.type==='pointerup')setPoint(held.target)
    held=null;draw()
  })
  lens.onpointerleave=()=>{if(hover){hover=null;draw()}}
  lens.addEventListener('wheel',e=>{
    e.preventDefault()
    if(!ready)return
    manual();hover=null
    c=zoomAt(c,d,c.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?d:1)*(e.ctrlKey ? .009 : .0024)),pos(e))
    draw()
  },{passive:false})
  function keyboard(e){
    if(!root.open)return
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();back();return}
    if(e.key==='Tab'){
      const tab=[...root.querySelectorAll('button:enabled,input,a[href],[tabindex="0"]')].filter(el=>el.offsetWidth&&!el.closest('[inert]')&&getComputedStyle(el).visibility!=='hidden')
      const limit=e.shiftKey?tab[0]:tab.at(-1)
      if(e.target===limit||(e.target===facts&&e.shiftKey)){
        e.preventDefault();(e.shiftKey?tab.at(-1):tab[0])?.focus()
      }
      return
    }
    if(!ready||!facts.hidden||e.altKey||e.ctrlKey||e.metaKey)return
    const key=e.key.toLowerCase(),v={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key]
    if(e.target===slider&&(v||['home','end','pageup','pagedown'].includes(key)))return
    const act={q:'ruler',t:'play',g:'grain',a:'a',b:'b','+':'plus','=':'plus','-':'minus','0':'home',backspace:'undo'}[key]
    if(v){
      manual();hover=null
      const s=e.shiftKey?1:fieldPixels(c)*.057
      c=camera({...c,x:c.x+v[0]*s,y:c.y+v[1]*s});draw()
    }else if(key===' '){if(!e.repeat)choose(1-mode)}
    else if(key==='h'){if(!e.repeat)quiet(!root.classList.contains('oc-quiet'))}
    else if(key==='enter'&&measuring&&!e.target.closest('button'))setPoint([c.x,c.y])
    else if(act){if(!e.repeat||['plus','minus'].includes(act))actions[act]()}
    else return
    e.preventDefault()
  }
  window.addEventListener('keydown',keyboard,{capture:true,signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal})
  root.addEventListener('close',close)
  root.addEventListener('cancel',e=>{e.preventDefault();back()})
  for(const type of ['pointerdown','click','wheel'])root.addEventListener(type,e=>e.stopPropagation(),{passive:true})
  const obs=new ResizeObserver(resize)
  root.showModal()
  obs.observe(lens);resize();showControls()
  lens.focus({preventScroll:true})
  Promise.all(images.map((img,i)=>{img.src=originals[i];return img.decode()})).then(()=>{
    if(signal.aborted)return
    if(images.some(img=>img.naturalWidth!==2304||img.naturalHeight!==1728))throw Error('Size mismatch')
    ready=true;root.dataset.ready='true'
    find('.oc-wait').hidden=true
    resize();paint()
  }).catch(()=>{
    if(signal.aborted)return
    ready=false;root.dataset.ready='error'
    find('.oc-wait').hidden=false
    find('.oc-wait').textContent='One of the local images is unavailable. Close the eyepiece and try again.'
    for(const el of root.querySelectorAll('button,input'))if(!['info','close','show','back'].includes(el.dataset.oc))el.disabled=true
  })
  return root
}
