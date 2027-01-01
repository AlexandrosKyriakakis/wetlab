import {Box3} from 'three'
import {guide} from '../guide.js'
import {icon,esc} from '../ui/shared.js'
import {fixed,bounds} from '../floor.js'
import {atlas} from '../ui/drawing-index.js'
import {findSheet,drawingTitle,sheetCode} from '../ui/drawing-catalog.js'
import {drawingCaption} from '../ui/drawing-captions.js'
import {published} from '../ui/drawing-data.js'
import {sourcesFor} from '../ui/drawing-references.js'
import {subject} from '../ui/drawing-model.js'
import './inspection-desk.css'

function plan(w,item,eye){
  const [x0,z0,x1,z1]=bounds.map(x=>Math.round(x*1000))
  const [nx,nz]=fixed[5].map(x=>Math.round(x*1000))
  const station=w.exhibits.get(item.id)?.[item.which]
  if(!station)return ''
  // Some detail roots are separate study copies. The parent exhibit always
  // has a room position and includes any recent worktop or door movement.
  const node=item.root
  let linked=false
  for(let p=node;p;p=p.parent)if(p===station)linked=true
  const box=new Box3().setFromObject(linked?node:station,true)
  const center=box.min.clone().lerp(box.max,.5)
  const x=Math.round(center.x*1000),z=Math.round(center.z*1000)
  const bw=Math.max(42,Math.round((box.max.x-box.min.x)*1000))
  const bh=Math.max(42,Math.round((box.max.z-box.min.z)*1000))
  const area=`M${x0} ${z0}H${x1}V${nz}H${nx}V${z1}H${x0}Z`
  return `<svg class="oi-map" viewBox="-3550 -4720 7130 9690" role="img" aria-label="Overhead position in the room. Windows at the top and the entrance at the bottom.">
    <text x="0" y="-4370">WINDOWS</text>
    <path d="${area}" fill="#162f3c" stroke="#8aadb9" stroke-width="57"/>
    ${fixed.filter((r,i)=>i!==5).map(r=>{
      const [x,z,u,v]=r.map(n=>Math.round(n*1000))
      return `<rect x="${x}" y="${z}" width="${u-x}" height="${v-z}" rx="33" fill="#36525f" stroke="#65818b" stroke-width="17"/>`
    }).join('')}
    <path d="M-2450 -4091h2160m650 0h2150" stroke="#a9e3f7" stroke-width="85"/>
    <rect x="${x-bw/2}" y="${z-bh/2}" width="${bw}" height="${bh}" rx="16" stroke="#6bf4cf" stroke-width="32" fill="#67f4d0" fill-opacity=".29"/>
    <circle cx="${x}" cy="${z}" r="314" fill="#67f4d0" fill-opacity=".18"/>
    <circle cx="${x}" cy="${z}" r="147" stroke="#032d2e" stroke-width="44" fill="#67f4d0"/>
    ${Array.isArray(eye)?`<circle cx="${eye[0]*1000}" cy="${eye[2]*1000}" r="111" stroke="#162b36" stroke-width="42" fill="#fff"/>`:''}
    <text x="1700" y="4770">ENTRANCE</text>
  </svg>`
}
const action=(op,ic,label)=>`<button data-oi="${op}">${icon(ic,17)} ${label}</button>`
export function inspectionDesk(root,w,send){
  const run=root.querySelector('.od-run')
  const panel=document.createElement('section')
  panel.className='od-inspection';panel.hidden=true
  panel.setAttribute('aria-label','Object guide')
  const nav=root.querySelector('.od-top nav')
  const name=root.querySelector('.od-name')
  const original=name.textContent
  const extra=document.createElement('div')
  extra.className='oi-tools';extra.hidden=true
  extra.innerHTML=action('swap','GalleryHorizontalEnd','Swap views')+action('where','MapPin','Find in room')+action('close','X','Back')
  root.querySelector('.od-top').append(extra)
  run.append(panel)
  let current=null,context=null,lastScroll=0
  root.addEventListener('click',e=>{
    if(!current)return
    const btn=e.target.closest('[data-oi]')
    if(!btn)return
    e.preventDefault()
    const op=btn.dataset.oi
    if(op==='choose'){
      const to=atlas[Number(btn.dataset.to)]
      if(to)send('choose',{id:to.id,key:to.key,which:to.which})
    }else send(op)
  })
  return (info,eye)=>{
    if(current?.serial===info?.serial)return context
    if(!current)lastScroll=run.scrollTop
    current=info
    root.toggleAttribute('data-inspection',!!info)
    panel.hidden=extra.hidden=!info
    nav.hidden=!!info
    name.textContent=info?'Object guide':original
    if(!info){
      context=null
      panel.replaceChildren()
      run.scrollTop=lastScroll
      return
    }
    const {id,which,key,mm,mode}=info
    const item=subject(w,id,which,key),index=findSheet(item)
    const title=drawingTitle(item)
    const changed=info.doors?.some(door=>door.angle>.05)
    const notes=changed
      ?id==='partition'
        ?'Look at the top view. The open door now extends into the side room. The lines show its current position and the width of the passage beside it.'
        :'The drawing now includes the open door. Compare the top view with the closed cabinet dimensions. The outline includes the pull and front trim.'
      :drawingCaption(id,which,key)||item.part?.note||guide[id].what
    const refs=sourcesFor(item)
    const size=published(id,which,key)
    const related=atlas.map((row,i)=>({...row,i})).filter(row=>row.id===id&&row.which===which)
    const prev=(Math.max(index,0)+atlas.length-1)%atlas.length
    const next=(Math.max(index,0)+1)%atlas.length
    const tag=index>=0?sheetCode(index):'Copy '+(which+1)
    const selection=(idx,content,now=false)=>`<button data-oi="choose" data-to="${idx}" aria-pressed="${now}">${content}</button>`
    context={...info,title,notes,refs,size,tag}
    panel.dataset.id=id
    panel.dataset.part=key
    panel.dataset.mode=mode
    panel.innerHTML=`<div class="oi-pager">
          <div>${esc(tag)} <i></i> ${esc(guide[id].title)}</div>
          <div>${selection(prev,icon('ChevronLeft',17)+' Previous')+selection(next,'Next '+icon('ChevronRight',17))}</div>
        </div>
        <h1>${esc(title)}</h1>
        <div class="oi-bench">
         <div>
          <p>${esc(notes)}</p>
          <div class="oi-measure"><div>Model size <span>mm</span></div>
            <dl>${['W','D','H'].map((k,i)=>`<div><dt>${['Width','Depth','Height'][i]}</dt><dd>${mm[k].toFixed(2)}</dd></div>`).join('')}</dl>
          ${info.doors?.length?`<div class="oi-door">${info.doors.map(d=>esc(d.label)+' '+d.angle.toFixed(1)+'°').join('  ·  ')}</div>`:''}
          </div>
          <h3>${key?'The whole object':'Why it’s here'}</h3>
          <p class="oi-why">${esc(key?guide[id].what:guide[id].why)}</p>
          <button data-src="${esc(refs.join(','))}" class="oi-sources">${icon('LibraryBig',17)} Related sources ${icon('ArrowUpRight',15)}</button>
         </div>
         <figure>${plan(w,item,eye)}<figcaption><span>Exhibit</span><span>You</span></figcaption></figure>
        </div>
        ${related.length>1?`<div class="oi-related"><h3>Explore this object</h3><div>${related.map((r,j)=>selection(r.i,j?esc(r.title):'Whole object',r.i===index)).join('')}</div></div>`:''}
        <div class="oi-levels">${[['studio','Orbit','3D view'],['drawing','PencilRuler','Drawing']].map(([op,ic,t])=>`<button data-oi="${op}" aria-pressed="${op===mode}">${icon(ic,17)}${t}</button>`).join('')}
         <span>${mode==='drawing'?'Left · 3D model':'Left · Drawing'} &nbsp; / &nbsp; Right · Sources</span>
        </div>`
    run.scrollTop=0
    return context
  }
}
