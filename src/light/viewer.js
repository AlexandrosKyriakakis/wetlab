import {createElement,ChevronLeft,ChevronRight,Maximize,Minimize,ZoomIn,ZoomOut,ChevronsLeftRight,RotateCcw,ChartNoAxesCombined,Info,X,ArrowUpRight,Scan} from 'lucide'
import {brand} from '../ui/shared.js'
import './viewer.css'

// The comparison is entirely local. The page binds images, never remote
// scripts, and only reads a camera label, quality and pair from the fragment.
const {cameras,scores}=__LIGHT_BOOK__
const {views}=cameras
const pairs=[
  ['render','Walkthrough','Cycles','now','cycles'],
  ['change','Earlier','Updated','before','now'],
  ['original','Earlier','Cycles','before','cycles']
]
const modeNames={fast:'Fast',studio:'Studio'}
const $=s=>document.querySelector(s)
const $$=s=>Array.from(document.querySelectorAll(s))
const icon=(data,n=18)=>createElement(data,{width:n,height:n,'stroke-width':1.65,'aria-hidden':'true'}).outerHTML
const button=(id,label,data,words='')=>`<button type="button" id="${id}" title="${label}" aria-label="${label}">${icon(data)}${words?'<span>'+words+'</span>':''}</button>`
const pad=n=>String(n).padStart(2,'0')
const limit=(v,a,b)=>Math.max(a,Math.min(b,v))
let view=0,quality='fast',which=0,scale=1,cx=.5,cy=.5,split=.5,revision=0,inspecting=false,overlay=null
document.body.insertAdjacentHTML('afterbegin',`
  <header>
    <div class="brand">${brand}<b>Moneta</b><i></i><span>Light study</span></div>
    <div class="headbtns">${button('numbers','See all measurements',ChartNoAxesCombined,'Measurements')}${button('help','How to compare',Info,'How to compare')}${button('full','Expand viewer',Maximize)}</div>
  </header>
  <main>
    <section class="viewer">
      <div class="holder">
        <div id="stage">
          <div id="photos"></div>
          <div id="rule" role="slider" aria-label="Reveal left image" aria-valuemin="0" aria-valuemax="100" tabindex="0">
            <b>${icon(ChevronsLeftRight,23)}</b>
          </div>
          <div id="labA" class="badge"></div><div id="labB" class="badge"></div>
          <span class="stagehelp">Drag to compare</span>
          <div id="busy" role="status">Opening the view…</div>
          <div id="failed" hidden></div>
          <div id="mini" hidden><div></div></div>
        </div>
      </div>
      <nav aria-label="Image controls" class="tools">
        <div class="switch" aria-label="Comparison">${pairs.map(([id,a,b],i)=>`<button type="button" data-pair="${i}"><span>${a}</span><i>/</i><span>${b}</span></button>`).join('')}</div>
        <div class="zoombtns">${button('out','Zoom out (−)',ZoomOut)}<output id="ratio">1×</output>${button('in','Zoom in (+)',ZoomIn)}${button('reset','Reset view (0)',RotateCcw)}</div>
      </nav>
    </section>
    <aside>
      <div class="index"><span id="count" class="mono"></span><div>${button('prev','Previous view (left arrow)',ChevronLeft)}${button('next','Next view (right arrow)',ChevronRight)}</div></div>
      <div class="description">
        <h1 id="title"></h1>
        <p id="hint"></p>
      </div>
      <div class="camera"><span>${icon(Scan,15)} <span id="lens"></span></span><a id="fullres" target="_blank" rel="noopener">Cycles image ${icon(ArrowUpRight,14)}</a></div>
      <section class="compare">
        <div class="labelrow"><span class="mono">Walkthrough</span><div class="switch"><button data-quality="fast">Fast</button><button data-quality="studio">Studio</button></div></div>
        <div class="legend"><span>Difference from Cycles</span><span>Earlier</span><span>Updated</span></div>
        <div id="readout"></div>
        <p class="model">Both images show the same virtual room. They do not measure agreement with a photograph.</p>
      </section>
      <div class="toggles"><button id="peekL"></button><button id="back">Split</button><button id="peekR"></button></div>
    </aside>
  </main>
  <footer>
    <div class="rail" aria-label="Camera views">${views.map((v,i)=>`<button title="${v.title}" data-shot="${i}" aria-label="${pad(i+1)} · ${v.title}"><img src="${v.thumb}" alt=""><small>${pad(i+1)}</small></button>`).join('')}</div>
    <span class="sr" role="status" id="announcement"></span>
  </footer>
  <dialog id="docs" aria-labelledby="headline">
    <div class="dialoghead"><h2 id="headline"></h2>${button('close','Close window',X)}</div>
    <article></article>
  </dialog>
`)
const stage=$('#stage'),rule=$('#rule'),dialog=$('#docs')
const metrics=[
  ['y_mae','Brightness',2,-1],
  ['lab_tile','Colour ΔE76',2,-1],
  ['ssim_tile','Structure',3,1]
]
const round=(value,d)=>value.toFixed(d)
function readout(label){
  const data=run=>label?scores[run].views[quality][label]:scores[run][quality]
  const earlier=data('before'),current=data('now')
  return metrics.map(([k,title,d,sign])=>{
    const left=round(earlier[k],d),right=round(current[k],d)
    const change=Math.sign(sign*(Number(right)-Number(left)))
    const diff=change===0?'unchanged':change>0?'closer':'farther'
    return `<div class="stat"><span>${title}</span><span>${left}</span><b data-result="${diff}" title="${diff}">${right} <i aria-hidden="true">${change?(current[k]>earlier[k]?'↑':'↓'):'·'}</i></b></div>`
  }).join('')
}
const method=`<h3>What the numbers mean</h3>
  <p>For each view we use the same camera position, direction and horizontal field of view. We compare a 1,536 × 864 capture from each walkthrough mode with the corresponding Blender Cycles image. Cycles renders the virtual room offline. Its focus, glass, shadows and displayed content can differ.</p>
  <p><b>Brightness</b> is the mean absolute difference in luma, on a scale from 0 to 255. Lower means closer. <b>Colour</b> is the mean CIE76 distance between tile colours in CIELAB under D65. Lower means closer. <b>Structure</b> is a tile-based structural similarity index for luma. Closer to 1 means a better match.</p>
  <p>All three comparisons use full frames reduced to 1,024 × 576 with a Lanczos filter. Colour and structure use 8 × 8 tiles. Green means closer, amber means farther away. These figures cover each whole frame even when you zoom in.</p>
  <a href="Measurements.json" target="_blank" rel="noopener">Camera data and all measurements ${icon(ArrowUpRight,14)}</a>`
function instructions(numbers){
  $('#headline').textContent=numbers?'Measurements · '+modeNames[quality]:'How to compare'
  $('article').innerHTML=numbers?`
    <div class="legend"><span>All 16 views · mean</span><span>Earlier</span><span>Updated</span></div>${readout()}
    <p>Each camera has the same weight. The change in brightness error for each camera is shown below. Choose a row to open that view.</p>
    <div class="legend"><span>Camera</span><span>Earlier</span><span>Updated</span></div>
    ${views.map((v,i)=>{
      const a=scores.before.views[quality][v.label].y_mae,b=scores.now.views[quality][v.label].y_mae
      return `<button data-jump="${i}" class="stat row"><span>${pad(i+1)} &nbsp; ${v.title}</span><span>${a.toFixed(2)}</span><b data-result="${b<a?'closer':'farther'}">${b.toFixed(2)} ${b<a?'↓':'↑'}</b></button>`
    }).join('')}${method}`:`
    <p>Drag the white line to reveal either image. To see one at a time, choose its name below the measurements. Select <b>Split</b> to bring back the divider.</p>
    <h3>Three ways to compare</h3>
    <p><b>Walkthrough / Cycles</b> shows the updated interactive view beside a still from the Blender file. <b>Earlier / Updated</b> shows the effect of the lighting changes. <b>Earlier / Cycles</b> lets you inspect the earlier differences.</p>
    <p>Fast and Studio are the two real-time rendering modes. The lens and aperture describe the Blender camera. The interactive view uses a pinhole projection with the same framing.</p>
    <h3>Look closer</h3>
    <p>Use the zoom buttons, pinch or scroll over the picture. Drag the enlarged image to pan. Double-click to enlarge or reset. The small map shows the area in view.</p>
    <dl>
      <dt>← &nbsp; →</dt><dd>Change view, or move the focused divider</dd>
      <dt>[ &nbsp; ]</dt><dd>Move the divider</dd>
      <dt>1 &nbsp; 2 &nbsp; 3</dt><dd>Choose a pair</dd>
      <dt>A &nbsp; B &nbsp; S</dt><dd>Left image, right image or split</dd>
      <dt>+ &nbsp; − &nbsp; 0</dt><dd>Zoom in, zoom out, reset</dd>
      <dt>F &nbsp; Esc</dt><dd>Expand or return</dd>
    </dl>${method}`
  dialog.showModal()
  dialog.scrollTop=0
}


let savedSplit=.5
function position(){
  const x=overlay===null?split:overlay
  stage.style.setProperty('--split',100*x+'%')
  rule.setAttribute('aria-valuenow',String(Math.round(x*100)))
  rule.setAttribute('aria-valuetext',Math.round(x*100)+' percent '+pairs[which][1])
  stage.classList.toggle('single',overlay!==null)
  $('#labA').hidden=x<.23
  $('#labB').hidden=x>.77
  for(const [id,value] of [['peekL',1],['back',null],['peekR',0]])$('#'+id).setAttribute('aria-pressed',value===overlay)
}
function slide(fraction){
  split=limit(fraction,0,1)
  overlay=null
  stage.dataset.used='yes'
  position()
}
function solo(value){
  if(overlay===null)savedSplit=split>.035&&split<.965?split:.5
  overlay=overlay===value?null:value
  if(overlay===null)split=savedSplit
  position()
}
const ratio=()=>stage.getBoundingClientRect()
function project(){
  const a=.5/scale
  cx=limit(cx,a,1-a);cy=limit(cy,a,1-a)
  const tx=50-100*cx*scale,ty=50-100*cy*scale
  stage.style.setProperty('--move','translate('+tx+'%,'+ty+'%) scale('+scale+')')
  stage.classList.toggle('zoom',scale>1)
  const mini=$('#mini')
  mini.hidden=scale<=1
  mini.firstElementChild.style.cssText='left:'+100*(cx-a)+'%;top:'+100*(cy-a)+'%;width:'+200*a+'%;height:'+200*a+'%'
  $('#out').disabled=scale<=1
  $('#in').disabled=scale>=6
  $('#ratio').textContent=(Math.round(scale*10)/10).toFixed(1)+'×'
}
function zoom(z,x=.5,y=.5){
  z=limit(z,1,6)
  cx+=(x-.5)*(1/scale-1/z)
  cy+=(y-.5)*(1/scale-1/z)
  scale=z
  project()
}
function reset(){
  cx=cy=.5
  scale=1
  savedSplit=.5
  slide(.5)
  project()
}
function mark(){
  for(const key of ['shot','quality','pair']){
    const field={shot:view,quality,pair:which}[key]
    for(const b of $$('button[data-'+key+']')){
      b.setAttribute(key==='shot'?'aria-current':'aria-pressed',String(b.dataset[key]===String(field)))
    }
  }
  const active=$('[data-shot="'+view+'"]'),rail=$('.rail')
  const a=active.getBoundingClientRect(),b=rail.getBoundingClientRect()
  if(a.left<b.left||a.right>b.right)rail.scrollLeft+=a.left-b.left-b.width/2+a.width/2
}
function url(){
  return '#'+[views[view].label,quality,pairs[which][0]].join('/')
}
function locationState(){
  const [label,mode,pair]=location.hash.slice(1).split('/')
  const i=views.findIndex(v=>v.label===label)
  view=Math.max(0,i)
  which=Math.max(0,pairs.findIndex(p=>p[0]===pair))
  quality=mode==='studio'?'studio':'fast'
}
async function swap(log=true){
  const token=++revision
  const v=views[view],pair=pairs[which]
  $('#count').textContent=pad(view+1)+'   /   '+views.length
  $('#title').textContent=v.title
  $('#hint').textContent=v.note
  $('#lens').textContent=v.lens+' mm · ƒ/'+v.fstop
  $('#fullres').href=v.photo
  $('#readout').innerHTML=readout(v.label)
  $('#peekL').textContent=pair[1]
  $('#peekR').textContent=pair[2]
  $('#labA').textContent=pair[1]+' · '+modeNames[quality]
  $('#labB').textContent=pair[4]==='cycles'?'Blender · Cycles':pair[2]+' · '+modeNames[quality]
  mark();position();project()
  if(log&&location.hash!==url())try{history.replaceState(null,'',url())}catch{}
  stage.setAttribute('aria-busy','true')
  $('#failed').hidden=true
  const file=k=>k==='cycles'?v.photo:k+'/'+quality+'/'+v.label+'.png'
  const images=[pair[3],pair[4]].map((key,i)=>{
    const pic=new Image()
    pic.alt=v.title+' · '+pair[i+1]
    pic.src=file(key)
    pic.draggable=false
    return pic
  })
  try{
    await Promise.all(images.map(pic=>pic.decode()))
    if(token!==revision)return
    if(!images.every(p=>p.naturalWidth*9===p.naturalHeight*16))throw Error('Frame dimensions changed')
    const wrap=document.createElement('div')
    wrap.className='crop'
    wrap.append(images[1])
    $('#photos').replaceChildren(images[0],wrap)
    $('#mini').style.backgroundImage='url("'+v.thumb+'")'
    $('#announcement').textContent=v.title+', '+modeNames[quality]+', '+pair[1]+' and '+pair[2]
    stage.dataset.photo=v.label
    stage.dataset.pair=pair[0]
    stage.dataset.quality=quality
  }catch(error){
    if(token!==revision)return
    $('#failed').textContent='This view could not load. Keep Light, Views and Studio.jpg together in the output folder.'
    $('#failed').hidden=false
    $('#photos').replaceChildren()
  }finally{
    if(token===revision)stage.setAttribute('aria-busy','false')
  }
}
function select(n){
  view=(n+views.length)%views.length
  if(dialog.open)dialog.close()
  reset()
  swap()
}
function choose(i){which=i;overlay=null;swap()}
function expand(on){
  inspecting=on
  document.body.classList.toggle('expanded',on)
  $('#full').replaceChildren(createElement(on?Minimize:Maximize,{width:18,height:18}))
  $('#full').title=on?'Return to study':'Expand viewer'
  $('#full').setAttribute('aria-label',$('#full').title)
  if(!on)mark()
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  const {jump,quality:mode,pair,shot}=b.dataset
  if(jump!=null||shot!=null)return select(Number(jump??shot))
  if(mode!=null){quality=mode;swap();return}
  if(pair!=null)return choose(+pair)
  const commands={
    out:()=>zoom(scale/1.5),in:()=>zoom(scale*1.5),reset,next:()=>select(view+1),prev:()=>select(view-1),
    peekL:()=>solo(1),peekR:()=>solo(0),back:()=>solo(null),help:()=>instructions(false),
    numbers:()=>instructions(true),close:()=>dialog.close(),full:()=>expand(!inspecting)
  }
  commands[b.id]?.()
})
dialog.onclick=e=>{
  const r=dialog.getBoundingClientRect()
  if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
}
function point(e){
  const r=ratio()
  return {x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
}
function closeup(e){
  const {x,y}=point(e)
  zoom(scale===1?2.6:1,x,y)
}
stage.addEventListener('wheel',e=>{
  if(!e.deltaY)return
  const {x,y}=point(e)
  zoom(scale*Math.exp(-e.deltaY*(e.deltaMode ? .038 : .0027)),x,y)
  e.preventDefault()
},{passive:false})
stage.ondblclick=closeup
const pointers=new Map()
let gesture
function pinch(){
  const [a,b]=pointers.values(),r=ratio()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot((a.x-b.x)*r.width,(a.y-b.y)*r.height))}
}
stage.onpointerdown=e=>{
  if(e.button!==0||pointers.size>1)return
  const p=point(e)
  pointers.set(e.pointerId,p)
  stage.setPointerCapture(e.pointerId)
  if(pointers.size===2){gesture={kind:'pinch',...pinch()};return}
  if((scale>1||overlay!==null)&&!e.target.closest('#rule')){
    gesture={kind:'pan',...p}
  }else{
    rule.focus({preventScroll:true})
    gesture={kind:'slide'}
    slide(p.x)
  }
}
stage.onpointermove=e=>{
  if(!gesture||!pointers.has(e.pointerId))return
  const p=point(e)
  pointers.set(e.pointerId,p)
  if(gesture.kind==='slide')return slide(p.x)
  const a=gesture.kind==='pinch'?pinch():p
  cx+=(gesture.x-a.x)/scale;cy+=(gesture.y-a.y)/scale
  if(gesture.kind==='pinch')zoom(scale*a.d/gesture.d,a.x,a.y)
  else project()
  Object.assign(gesture,a)
}
stage.onlostpointercapture=stage.onpointerup=stage.onpointercancel=e=>{
  if(!pointers.delete(e.pointerId))return
  gesture=pointers.size?{kind:'pan',...pointers.values().next().value}:null
}
document.addEventListener('keydown',e=>{
  if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return
  const k=e.key.toLowerCase()
  const keys={
    arrowleft:()=>e.target===rule?slide(split-(e.shiftKey ? .1 : .01)):select(view-1),
    arrowright:()=>e.target===rule?slide(split+(e.shiftKey ? .1 : .01)):select(view+1),
    home:()=>e.target===rule?slide(0):select(0),end:()=>e.target===rule?slide(1):select(views.length-1),
    '1':()=>choose(0),'2':()=>choose(1),'3':()=>choose(2),
    '[':()=>slide(split-.05),']':()=>slide(split+.05),'-':()=>zoom(scale/1.5),
    '+':()=>zoom(scale*1.5),'=':()=>zoom(scale*1.5),'0':reset,
    f:()=>expand(!inspecting),escape:()=>expand(false),a:()=>solo(1),b:()=>solo(0),s:()=>solo(null),
    '?':()=>instructions(false)
  }
  if(!Object.hasOwn(keys,k))return
  e.preventDefault()
  keys[k]()
})
addEventListener('hashchange',()=>{locationState();reset();swap(false)})
locationState()
swap(false)
