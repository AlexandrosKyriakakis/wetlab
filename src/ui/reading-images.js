import atlas from '../../references/atlas/index.json' with {type:'json'}
import {esc,icon} from './shared.js'
import './reading-images.css'

// The gallery displays the full-resolution images. The names of the photographs
// are the contributors' descriptions. No connection to trial data is made.
const entries=[
  ['atlas-01','Large bowel','Parts of the large bowel',
    'The colon and rectum are parts of the large bowel.',
    'Diagram labelling the ascending, transverse and descending colon, sigmoid, appendix and rectum.'],
  ['atlas-02','Colon tissue','Colon tissue',
    'CoRus13 describes this as normal colon tissue.',
    'Low-magnification H&E photograph labelled as normal colon tissue by CoRus13.'],
  ['atlas-03','Adenocarcinoma','Colorectal adenocarcinoma',
    'Nephron identifies this image as colorectal adenocarcinoma.',
    'Low-magnification H&E photograph labelled colorectal adenocarcinoma by Nephron.']
].map(([id,label,title,note,alt])=>{
  const record=atlas.find(row=>row.id===id)
  const [author]=record.publisher.split(' / ')
  const [,license,licenseURL]=record.rights.match(/(CC BY-SA [\d.]+) · (https:\/\/creativecommons\.org\/licenses\/by-sa\/[\d.]+\/)/)
  const src='/references/atlas/'+encodeURIComponent(record.local)
  return {record,src,label,title,note,alt,author,license,licenseURL}
})

const link=(href,label,hint)=>`<a href="${esc(href)}" target="_blank" rel="noopener noreferrer"
  aria-label="${esc(hint)}" title="${esc(hint)}">${esc(label)}${icon('ArrowUpRight',14)}</a>`
const tool=(op,symbol,label,word='')=>`<button type="button" data-ri="${op}" title="${label}"
  aria-label="${label}">${icon(symbol,17)}${word?'<span>'+word+'</span>':''}</button>`

function pane({record,src,title,note,alt,author,license,licenseURL},i){
  return `<figure data-ri-pane="${i}" data-source="${record.id}" aria-label="${esc(title)}" hidden>
    <div class="ri-heading">
      <div>
        <h3>${esc(title)}</h3>
        <p>${esc(note)}</p>
      </div>
      <div class="ri-tools" role="group" aria-label="${esc(title)} view controls">
        ${tool('out','Minus','Zoom out (−)')}
        <output title="Zoom relative to the fitted view" aria-label="Zoom relative to fit" aria-live="off">100%</output>
        ${tool('in','Plus','Zoom in (+)')}
        ${tool('fit','Scan','Fit the whole image (0)','Fit')}
        ${tool('single','Maximize','View this photograph on its own')}
      </div>
    </div>
    <div class="ri-stage" tabindex="0" role="group" title="Double-click to zoom or fit. Use + and − to zoom, arrows to pan, and 0 to fit." aria-label="${esc(title)}. Plus and minus zoom. Arrows pan. Zero fits the image.">
      <img src="${esc(src)}" alt="${esc(alt)}" draggable="false" decoding="async">
      <span class="ri-error" role="status" hidden>Image unavailable. The original source is linked below.</span>
    </div>
    <figcaption>
      <span class="ri-source">
        ${link(record.url,author,record.title+' · '+record.publisher+' (opens in a new tab)')}
        ${link(licenseURL,license,license+' license for '+record.title+' (opens in a new tab)')}
      </span>
      <span class="ri-format">${record.type==='drawing'?'Labelled diagram':'H&amp;E · Low magnification'}</span>
      ${link(src,'Full resolution','Open the full-resolution image in a new tab')}
    </figcaption>
  </figure>`
}

function markup(){
  return `<div class="ri-atlas">
    <aside class="ri-index" aria-label="Teaching image gallery">
      <div class="ri-intro">
        <small>Wikimedia Commons</small>
        <h2>Teaching images</h2>
        <p></p>
      </div>
      <div class="ri-picks" role="group" aria-label="Choose an image">
        ${entries.map(({record,src,label,author,license},i)=>`<button type="button" data-ri-pick="${i}"
          aria-label="${esc(record.title+' · '+author)}" title="${esc(record.title+' · '+author+' · '+license)}">
          <img src="${esc(src)}" draggable="false" alt="">
          <span>${esc(label)}<small>${esc(author)}</small></span>
        </button>`).join('')}
      </div>
      <button type="button" class="ri-both" data-ri="both">${icon('GalleryHorizontalEnd',18)}<span></span></button>
      <div class="ri-help">
        <span>${icon('Move',16)} Scroll or pinch to zoom. Drag to pan.</span>
        <p>Zoom is relative to the fitted view. It gives no physical scale.</p>
      </div>
    </aside>
    <div class="ri-panes">${entries.map(pane).join('')}</div>
  </div>`
}

// Store the point at the viewport center in fractional image coordinates.
// Both the magnification and the center belong to this pane alone. Resizing
// the tab or switching layouts can change the fit, but never the other pane.
function viewport(figure,signal){
  const stage=figure.querySelector('.ri-stage'),img=stage.querySelector('img')
  const output=figure.querySelector('output')
  const smaller=figure.querySelector('[data-ri=out]'),larger=figure.querySelector('[data-ri=in]')
  const points=new Map()
  const maxZoom=10
  const limit=(v,min,max)=>Math.min(max,Math.max(min,v))
  let zoom=1,cx=.5,cy=.5,width=0,height=0
  function draw(){
    if(!img.naturalWidth||!stage.clientWidth||!stage.clientHeight)return
    const {width:w,height:h}=stage.getBoundingClientRect()
    const fit=Math.min(w/img.naturalWidth,h/img.naturalHeight)
    width=img.naturalWidth*fit*zoom
    height=img.naturalHeight*fit*zoom
    const marginX=Math.min(.5,w/(2*width)),marginY=Math.min(.5,h/(2*height))
    cx=limit(cx,marginX,1-marginX)
    cy=limit(cy,marginY,1-marginY)
    Object.assign(img.style,{
      width:width+'px',height:height+'px',
      left:(w/2-cx*width)+'px',top:(h/2-cy*height)+'px',visibility:'visible'
    })
    stage.classList.toggle('ri-zoomed',zoom>1)
    smaller.disabled=zoom<=1
    larger.disabled=zoom>=maxZoom
    const label=Math.round(100*zoom)+'%'
    if(output.value!==label)output.value=label
  }
  function reset(){
    clear()
    zoom=1
    cx=cy=.5
    draw()
  }
  // The same transform covers wheel anchoring, two moving fingers and
  // a one-pointer drag. Letterboxed dimensions stay centered.
  function change(factor,from={x:0,y:0},to=from){
    if(!width||!height)return
    const next=limit(zoom*factor,1,maxZoom)
    cx+=(from.x-to.x*zoom/next)/width
    cy+=(from.y-to.y*zoom/next)/height
    zoom=next
    draw()
  }
  function local(e){
    const rect=stage.getBoundingClientRect()
    return {x:e.clientX-rect.left-rect.width/2,y:e.clientY-rect.top-rect.height/2}
  }
  function gesture(){
    const [a,b]=points.values()
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1}
  }
  function clear(){
    for(const id of points.keys())if(stage.hasPointerCapture(id))stage.releasePointerCapture(id)
    points.clear()
  }
  const limits=new ResizeObserver(draw)
  limits.observe(stage)
  signal.addEventListener('abort',()=>{clear();limits.disconnect()},{once:true})
  img.addEventListener('load',draw,{signal})
  const fail=()=>{
    figure.querySelector('.ri-error').hidden=false
    figure.querySelectorAll('[data-ri=in],[data-ri=out],[data-ri=fit]').forEach(b=>b.disabled=true)
  }
  img.addEventListener('error',fail,{signal})
  if(img.complete&&!img.naturalWidth)fail()
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||points.size>=2)return
    stage.focus({preventScroll:true})
    if(!e.padInput)stage.setPointerCapture(e.pointerId)
    points.set(e.pointerId,local(e))
  },{signal})
  stage.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return
    const from=gesture()
    points.set(e.pointerId,local(e))
    if(points.size===1&&zoom===1)return
    const to=gesture()
    change(to.d/from.d,from,to)
  },{signal})
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    stage.addEventListener(type,e=>points.delete(e.pointerId),{signal})
  }
  stage.addEventListener('wheel',e=>{
    if(!e.deltaY)return
    e.preventDefault()
    e.stopPropagation()
    const factor=e.deltaMode===1 ? .06 : e.deltaMode===2 ? .5 : .0028
    change(Math.exp(-e.deltaY*factor),local(e))
  },{passive:false,signal})
  stage.addEventListener('dblclick',e=>zoom>1?reset():change(2.5,local(e)),{signal})
  const actions={in:()=>change(1.35),out:()=>change(1/1.35),fit:reset}
  figure.addEventListener('click',e=>actions[e.target.closest('[data-ri]')?.dataset.ri]?.(),{signal})
  function key(k){
    if(['+','='].includes(k))actions.in()
    else if(k==='-'||k==='_')actions.out()
    else if(k==='0'||k==='Home'||k==='Escape'&&zoom>1)reset()
    else if(zoom>1&&k.startsWith('Arrow')){
      const dx=stage.clientWidth*.1,dy=stage.clientHeight*.1
      change(1,{x:k==='ArrowLeft'?-dx:k==='ArrowRight'?dx:0,y:k==='ArrowUp'?-dy:k==='ArrowDown'?dy:0},{x:0,y:0})
    }else return false
    return true
  }
  return {draw,clear,key,focus:()=>stage.focus()}
}

// select(0..2) opens a single illustration. select(3) displays both
// independent micrographs. Repeated selections leave local navigation alone.
export function readingImages(host){
  const life=new AbortController(),{signal}=life
  host.innerHTML=markup()
  const atlas=host.querySelector('.ri-atlas')
  const picks=[...atlas.querySelectorAll('[data-ri-pick]')]
  const figures=[...atlas.querySelectorAll('[data-ri-pane]')]
  const panes=figures.map(el=>viewport(el,signal))
  const both=atlas.querySelector('.ri-both')
  let current=-1,previous=1
  function select(index){
    if(signal.aborted||current===index||!Number.isInteger(index)||index<0||index>3)return
    const paired=index===3
    if(!paired)previous=index
    current=index
    atlas.classList.toggle('ri-paired',paired)
    atlas.dataset.selection=index
    atlas.querySelector('.ri-intro p').textContent=paired
      ?'Independent photos unrelated to KEYNOTE-177. Zoom is relative to each frame.'
      :'Independent teaching examples from outside KEYNOTE-177.'
    both.setAttribute('aria-pressed',String(paired))
    both.querySelector('span').textContent=paired?'Single image':'Both photos'
    both.title=paired?'Return to one image':'Show the independent photographs together'
    for(const [i,figure] of figures.entries()){
      picks[i].setAttribute('aria-pressed',String(i===index))
      figure.hidden=paired?i===0:i!==index
      panes[i].clear()
    }
    host.scrollTop=0
    for(const [i,figure] of figures.entries())if(!figure.hidden)panes[i].draw()
  }
  atlas.addEventListener('click',e=>{
    // A pointer click on a WebKit button does not necessarily move focus.
    // Keep subsequent keys, especially Escape, inside this viewer.
    const button=e.target.closest('button')
    if(button?.disabled)button.closest('figure')?.querySelector('.ri-stage').focus({preventScroll:true})
    else button?.focus({preventScroll:true})
    const pick=e.target.closest('[data-ri-pick]')
    if(pick)select(Number(pick.dataset.riPick))
    const op=e.target.closest('[data-ri]')?.dataset.ri
    if(op==='both')select(current===3?previous:3)
    if(op==='single'){
      const i=Number(e.target.closest('figure').dataset.riPane)
      select(i)
      panes[i].focus()
    }
  },{signal})
  atlas.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    const pane=e.target.closest('[data-ri-pane]')
    const pick=e.target.closest('[data-ri-pick]')
    const k=e.key
    const active=pane?Number(pane.dataset.riPane):current
    if(panes[active]&&(!pick||!k.startsWith('Arrow'))&&panes[active].key(k)){
      e.preventDefault()
      e.stopPropagation()
      return
    }
    if(k==='Escape'&&current===3){
      e.preventDefault()
      e.stopPropagation()
      select(previous)
      panes[previous].focus()
      return
    }
    if(!pick&&!pane)return
    const direction=k==='ArrowRight'||k===']'?1:k==='ArrowLeft'||k==='['?-1:0
    if(!direction)return
    e.preventDefault()
    e.stopPropagation()
    if(current===3&&pane){
      const other=Number(pane.dataset.riPane)===1?2:1
      panes[other].focus()
    }else{
      const next=((pick?Number(pick.dataset.riPick):current)+direction+3)%3
      select(next)
      if(pick)picks[next].focus()
      else panes[next].focus()
    }
  },{signal})
  select(0)
  return {select,destroy(){
    life.abort()
    atlas.remove()
  }}
}
