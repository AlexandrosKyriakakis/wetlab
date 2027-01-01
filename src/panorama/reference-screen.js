import {atlas} from '../ui/drawing-index.js'
import {sourcesFor} from '../ui/drawing-references.js'
import {modelPhotos} from '../ui/model-photos.js'
import {brand,icon} from '../ui/shared.js'
import './reference-screen.css'

// Only bundled images can appear inline. Open a publisher's site only when
// the visitor explicitly follows a link.
function visualIndex(rows){
  const index=new Map()
  for(const row of rows){
    if(!row?.id||!row.category||!/^[a-z0-9-]+$/.test(row.id)||!/^[a-z0-9-]+$/.test(row.category))continue
    if(typeof row.local!=='string'||/[\\/]/.test(row.local)||row.href!=='/references/'+row.category+'/'+encodeURIComponent(row.local))continue
    const pdf=/\.pdf$/i.test(row.local)
    if(pdf?row.thumbnail!=='/thumbs/'+row.id+'.jpg':!/\.(jpe?g|png|webp)$/i.test(row.local))continue
    if(['photo','catalogue','drawing','manual','texture'].includes(row.type))index.set(row.id,row)
  }
  return index
}

function galleryFor({id,which,key,part,object},index){
  if(!object||key&&!part||!atlas.some(row=>row.id===id))return []
  const whole=modelPhotos(id,object,index)
  const outlet=id==='bench'&&which===4&&!key
  const main=outlet?[]:part?modelPhotos(id,object,index,part):whole
  const gallery=main.map(photo=>{
    if(!part)return photo
    // A detail often points to the same catalogue sheet as the whole.
    // Keep its curated crop, but describe the selected model separately.
    const original=whole.find(r=>r.id===photo.id)
    return {...photo,crop:original?.crop,model:photo.caption,support:['address','stand','chart','plinth'].includes(key),
      caption:original?.caption||index.get(photo.id).note}
  })

  // A drawing may only have evidence for a related product, room or
  // material. Never relabel one of those pictures as the selected part.
  const related=key==='cell'?'The water cell is an illustration. These references show the balance beside it.':
    /^Stock cartons/.test(object.name)?'The cartons and their labels are illustrations. The archive documents the surrounding furniture.':
    id==='incubator'&&which===1?'The wheeled stand is an illustration. The rolling cabinet gives a comparison for its wheels.':
    id==='glass'?'The photograph shows a different size from the same glassware range. Compare the outline only.':
    outlet?'The plate in the model follows a similar socket. The actual campus supplier is unknown.':''
  if(gallery.length&&!(id==='glass'&&gallery.every(r=>r.pdf))&&!(id==='room'&&!key))return gallery
  const sources=sourcesFor({id,which,key,part})
  for(const source of sources){
    const row=index.get(source)
    if(!row||gallery.some(r=>r.id===source))continue
    const pdf=/\.pdf$/i.test(row.local)
    if((id==='glass'&&pdf)||(id==='incubator'&&source==='rooms-14'))continue
    gallery.push({...row,pdf,src:pdf?row.thumbnail:row.href,alt:row.title,
      model:related||part?.note,caption:row.note,support:true})
  }
  if(!main.length)gallery.sort((a,b)=>Number(a.pdf)-Number(b.pdf))
  // The center also offers the general bench comparisons on this sheet.
  // Keep them selectable after the more specific socket photograph.
  if(outlet)for(const photo of whole)gallery.push({...photo,support:true,
    model:'This view shows bench furniture for context. The selected model is the separate wall outlet.'})
  return gallery
}

function artwork(photo,crop,thumbnail=false){
  const frame=document.createElement('span')
  frame.className='rs-art'
  const image=document.createElement('img')
  image.draggable=false
  image.alt=thumbnail?'':photo.alt
  if(crop){
    const [x,y,w,h,iw,ih]=crop
    frame.style.setProperty('--ratio',w/h)
    Object.assign(image.style,{left:-x/w*100+'%',top:-y/h*100+'%',width:iw/w*100+'%',height:ih/h*100+'%'})
  }
  frame.append(image)
  image.src=photo.src
  return frame
}

const button=(action,name,label)=>'<button data-do="'+action+'" aria-label="'+label+'" title="'+label+'">'+icon(name,19)+'</button>'
function panel(){
  const root=document.createElement('section')
  root.id='referenceScreen'
  root.setAttribute('aria-labelledby','rs-subject')
  root.innerHTML=`
    <header class="rs-header">
      ${brand}
      <div><small>References <span></span></small><h1 id="rs-subject"></h1></div>
      <nav aria-label="Center display">
        <button data-do="swap"></button>
        <button data-do="where" title="Find this object in the room" aria-label="Find this object in the room">${icon('MapPin')}<span>Find in room</span></button>
        ${button('close','X','Close study (Escape)')}
      </nav>
    </header>
    <div class="rs-view">
      <div class="rs-stage" tabindex="0" role="group" aria-label="Reference image. Use plus or minus to zoom, arrows to browse or pan, and zero to fit."></div>
      <p class="rs-message" role="status"></p>
      <div class="rs-tools" role="group" aria-label="Image controls">
        <div>${button('minus','Minus','Zoom out (−)')}<span class="rs-percent"></span>${button('plus','Plus','Zoom in (+)')}${button('fit','Scan','Fit to view (0)')}</div>
        <span class="rs-tip"></span><button data-do="crop" hidden></button>
      </div>
    </div>
    <section class="rs-sources" aria-label="Published sources" hidden></section>
    <aside class="rs-notes" aria-label="Local sources">
      <nav class="rs-gallery" aria-label="Browse references">
        <div><small></small>${button('prev','ChevronLeft','Previous reference')}${button('next','ChevronRight','Next reference')}</div>
        <div class="rs-strip"></div>
      </nav>
      <div class="rs-copy" tabindex="0" aria-live="polite" aria-atomic="true">
        <small></small><h2></h2><div class="rs-credit"></div>
        <p class="rs-caption"></p>
        <div class="rs-model"><small>In the model</small><p></p></div>
      </div>
      <footer><a target="_blank" rel="noopener noreferrer"></a><span></span></footer>
    </aside>`
  return root
}

// Keep the point under the cursor or the midpoint of two fingers fixed
// as magnification changes. The fitted image can be smaller than its stage.
function viewer(root,signal){
  const stage=root.querySelector('.rs-stage'),tip=root.querySelector('.rs-tip')
  const percent=root.querySelector('.rs-percent')
  const minus=root.querySelector('[data-do=minus]'),plus=root.querySelector('[data-do=plus]')
  const pointers=new Map()
  let scale=1,x=0,y=0
  function draw(){
    const art=stage.firstElementChild
    if(!art)return
    const bound=(v,limit)=>Math.sign(v)*Math.min(Math.abs(v),Math.max(0,limit/2))
    x=bound(x,art.offsetWidth*scale-stage.clientWidth)
    y=bound(y,art.offsetHeight*scale-stage.clientHeight)
    art.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')'
    stage.classList.toggle('rs-enlarged',scale>1)
    percent.textContent=Math.round(scale*100)+'%'
    tip.textContent=scale>1?'Drag to pan · 0 to fit':'Scroll or pinch to zoom'
    minus.disabled=scale===1
    plus.disabled=scale===8
  }
  function zoom(factor,from={x:0,y:0},to=from){
    if(!stage.firstElementChild)return
    const next=Math.max(1,Math.min(8,scale*factor))
    x=to.x-(from.x-x)*next/scale
    y=to.y-(from.y-y)*next/scale
    scale=next
    draw()
  }
  function clear(){
    for(const id of pointers.keys())if(stage.hasPointerCapture(id))stage.releasePointerCapture(id)
    pointers.clear()
  }
  function fit(){
    clear()
    x=y=0
    scale=1
    draw()
  }
  function point(e){
    const rect=stage.getBoundingClientRect()
    return {x:e.clientX-rect.x-rect.width/2,y:e.clientY-rect.y-rect.height/2}
  }
  function gesture(){
    const [a,b]=pointers.values()
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1}
  }
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return
    stage.focus({preventScroll:true})
    if(!e.padInput)stage.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,point(e))
  },{signal})
  stage.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return
    const from=gesture()
    pointers.set(e.pointerId,point(e))
    if(scale===1&&pointers.size<2)return
    const to=gesture()
    zoom(to.d/from.d,from,to)
  },{signal})
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    stage.addEventListener(type,e=>pointers.delete(e.pointerId),{signal})
  }
  stage.addEventListener('wheel',e=>{
    e.preventDefault()
    e.stopPropagation()
    const sensitivity=e.deltaMode===1 ? .06 : e.deltaMode===2 ? .5 : .0025
    zoom(Math.exp(-e.deltaY*sensitivity),point(e))
  },{passive:false,signal})
  stage.addEventListener('dblclick',e=>scale>1?fit():zoom(2.5,point(e)),{signal})
  const observer=new ResizeObserver(draw)
  observer.observe(stage)
  signal.addEventListener('abort',()=>{clear();observer.disconnect()},{once:true})
  return {fit,zoom,get enlarged(){return scale>1},pan:(dx,dy)=>{x+=dx;y+=dy;draw()}}
}

function open(w,send,read){
  const root=panel(),get=s=>root.querySelector(s)
  const stage=get('.rs-stage'),message=get('.rs-message'),crop=get('[data-do=crop]')
  const strip=get('.rs-strip'),notes=get('.rs-notes'),link=get('footer a')
  const oldFocus=document.activeElement,life=new AbortController(),{signal}=life
  const view=viewer(root,signal),sources=get('.rs-sources')
  function showSources(){
    sources.replaceChildren()
    if(records&&subject.object)for(const id of sourcesFor(subject)){
      const row=records.sources.get(id)
      if(!row)continue
      const href=[row.url,row.pageUrl].find(url=>/^https?:\/\//i.test(url))
      if(!href)continue
      const card=document.createElement('article')
      card.innerHTML=`<small></small><a target="_blank" rel="noopener noreferrer"><span></span>${icon('ArrowUpRight',17)}</a><p></p>`
      card.querySelector('small').textContent=row.publisher+' · '+id
      card.querySelector('a').href=href
      card.querySelector('span').textContent=row.title
      card.querySelector('p').textContent=row.note
      sources.append(card)
    }
    sources.hidden=!sources.childElementCount
    get('.rs-view').hidden=!sources.hidden
    sources.scrollTop=0
  }
  let subject,mode,wanted,records,error=false,photos=[],index=0,full=false
  function alignStrip(){
    const selected=strip.children[index]
    if(selected&&strip.scrollWidth>strip.clientWidth)strip.scrollLeft=selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2
  }
  const stripSize=new ResizeObserver(alignStrip)
  stripSize.observe(strip)

  function preview(){
    const photo=photos[index]
    message.hidden=true
    crop.hidden=!photo.crop
    if(photo.crop){
      crop.innerHTML=icon(full?'Focus':'Maximize',16)+(full?'Show detail':photo.pdf?'Full page':'Full image')
    }
    stage.replaceChildren(artwork(photo,full?null:photo.crop))
    view.fit()
  }
  root.addEventListener('load',e=>{
    const img=e.target,frame=img.closest?.('.rs-art')
    if(!frame)return
    if(!frame.style.getPropertyValue('--ratio'))frame.style.setProperty('--ratio',img.naturalWidth/img.naturalHeight)
    frame.classList.add('rs-loaded')
  },{capture:true,signal})
  root.addEventListener('error',e=>{
    if(stage.contains(e.target)){
      message.hidden=false
      message.textContent='Preview unavailable. Open the local file to see the source.'
    }
  },{capture:true,signal})
  function select(n){
    if(!photos.length)return
    const next=(n+photos.length)%photos.length
    if(root.dataset.ref===photos[next].id)return
    index=next
    const photo=photos[index]
    root.dataset.ref=photo.id
    get('.rs-gallery small').textContent='Source '+(index+1)+' / '+photos.length
    for(const [i,b] of Array.from(strip.children).entries())b.setAttribute('aria-pressed',String(i===index))
    if(strip.contains(document.activeElement))strip.children[index].focus({preventScroll:true})
    alignStrip()
    get('.rs-copy small').textContent=photo.support?'Supporting reference':photo.kind
    get('.rs-copy h2').textContent=photo.title
    get('.rs-credit').textContent=photo.publisher
    get('.rs-caption').textContent=photo.caption
    get('.rs-model').hidden=!photo.model
    get('.rs-model p').textContent=photo.model||''
    get('.rs-copy').scrollTop=0
    link.href=photo.href
    link.innerHTML=(photo.pdf?'Open local PDF':'Open original')+icon('ArrowUpRight',17)
    link.setAttribute('aria-label','Open local '+(photo.pdf?'PDF':'image')+' in a new tab')
    get('footer span').textContent=photo.id
    full=false
    preview()
  }
  function refresh(){
    photos=records?galleryFor(subject,records.images):[]
    notes.hidden=get('.rs-tools').hidden=!photos.length
    stage.replaceChildren()
    strip.replaceChildren()
    root.dataset.ref=''
    notes.scrollTop=0
    if(!photos.length){
      showSources()
      full=false
      view.fit()
      link.removeAttribute('href')
      message.hidden=false
      message.textContent=error?'The local archive is unavailable.':records?'There is no archived image for this selection.':'Loading the local archive…'
      return
    }
    sources.hidden=true
    get('.rs-view').hidden=false
    get('.rs-gallery').hidden=photos.length===1
    for(const [i,photo] of photos.entries()){
      const thumb=document.createElement('button')
      thumb.dataset.index=i
      thumb.title=photo.title
      thumb.setAttribute('aria-label','Source '+(i+1)+' · '+photo.title)
      thumb.append(artwork(photo,photo.crop,true))
      strip.append(thumb)
    }
    select(Math.max(0,photos.findIndex(r=>r.id===wanted)))
  }
  function show({mode:next,id,which=0,key='',ref=''}){
    if(next!==mode){
      mode=next
      get('.rs-header small span').textContent=' / Center · '+({studio:'3D',drawing:'Drawing',assembly:'Assembly'})[mode]
      const swap=get('[data-do=swap]'),drawing=mode==='drawing'
      swap.title=drawing?'Show 3D on the center display':'Show drawing on the center display'
      swap.setAttribute('aria-label',swap.title)
      swap.innerHTML=icon(drawing?'Box':'PencilRuler')+'<span>'+(drawing?'Show 3D':'Show drawing')+'</span>'
    }
    if(subject&&id===subject.id&&which===subject.which&&key===subject.key){
      // A repeated frame (or a center mode switch) must leave local
      // browsing, focus and magnification alone. Only follow a new choice.
      if(ref!==wanted){
        wanted=ref
        const n=ref?photos.findIndex(p=>p.id===ref):-1
        if(n>=0&&n!==index)select(n)
      }
      return
    }
    const object=w.exhibits.get(id)?.[which]
    const part=key?w.details?.find(row=>row.id===id&&row.which===which&&row.key===key):null
    subject={id,which,key,object,part}
    wanted=ref
    Object.assign(root.dataset,{id,which,part:key})
    get('h1').textContent=atlas.find(r=>r.id===id&&r.which===which&&r.key===key)?.title||part?.title||object?.name||'Object study'
    refresh()
  }
  function step(n){if(photos.length>1)select(index+n)}
  const actions={
    prev:()=>step(-1),next:()=>step(1),minus:()=>view.zoom(1/1.35),plus:()=>view.zoom(1.35),
    fit:view.fit,crop:()=>{full=!full;preview()},
    swap:()=>send('swap'),where:()=>send('where'),close:()=>send('close')
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.index!==undefined)select(Number(b.dataset.index))
    else actions[b.dataset.do]?.()
  },{signal})
  document.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.metaKey||e.altKey||e.ctrlKey)return
    const k=e.key
    if(k==='Tab'){
      const first=get('[data-do=swap]'),last=photos.length?link:sources.querySelector('article:last-child a')||stage
      if(e.target===(e.shiftKey?first:last)||!root.contains(e.target)){
        e.preventDefault()
        ;(e.shiftKey?last:first).focus()
      }
      return
    }
    if(k==='Escape'){
      e.preventDefault()
      if(e.repeat)return
      if(view.enlarged)view.fit()
      else if(full)actions.crop()
      else send('close')
      return
    }
    if(!photos.length)return
    if(e.target.matches?.('.rs-copy')&&['ArrowUp','ArrowDown','Home','End'].includes(k))return
    const arrow={ArrowLeft:[50,0],ArrowRight:[-50,0],ArrowUp:[0,50],ArrowDown:[0,-50]}[k]
    const command={'+':'plus','=':'plus','-':'minus','0':'fit','[':'prev',']':'next'}[k]
    if(command)actions[command]()
    else if(arrow&&view.enlarged)view.pan(...arrow)
    else if(k==='ArrowLeft'||k==='ArrowRight')step(k==='ArrowLeft'?-1:1)
    else if(k==='Home'||k==='End')select(k==='Home'?0:photos.length-1)
    else return
    e.preventDefault()
  },{signal})
  document.addEventListener('keyup',e=>e.stopPropagation(),{signal})
  document.body.append(root)
  stage.focus({preventScroll:true})
  read(signal).then(index=>{
    if(signal.aborted)return
    records=index
    refresh()
  }).catch(()=>{
    if(signal.aborted)return
    error=true
    refresh()
  })
  return {show,close(){
    life.abort()
    stripSize.disconnect()
    root.remove()
    oldFocus?.focus?.({preventScroll:true})
  }}
}

export function referenceScreen(w,send){
  let active,archive,disposed=false
  async function read(signal){
    if(archive)return archive
    const r=await fetch('/api/sources',{signal,mode:'same-origin',redirect:'error'})
    if(!r.ok)throw Error('Archive unavailable')
    const rows=await r.json()
    if(!Array.isArray(rows))throw Error('Invalid archive')
    if(!signal.aborted)archive={images:visualIndex(rows),sources:new Map(rows.map(row=>[row.id,row]))}
    return archive
  }
  function show(info){
    if(disposed)return
    if(!info){
      active?.close()
      active=null
      return
    }
    active??=open(w,send,read)
    active.show(info)
  }
  return {show,destroy(){show(null);disposed=true;archive=null}}
}
