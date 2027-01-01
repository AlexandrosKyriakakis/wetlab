import {guide} from '../guide.js'
import {equipment,basis,plainName} from '../products.js'
import {esc,icon} from './shared.js'
import {action} from './reading-layout.js'
import './seat-iris.css'

let sources
const loaded=()=>{
  if(!sources)sources=fetch('/api/sources').then(r=>r.ok?r.json():[]).then(a=>new Map(a.map(item=>[item.id,item])))
    .catch(()=>{sources=null;return new Map()})
  return sources
}
function address(ref){
  const web=[ref.pageUrl,ref.url].find(s=>/^https?:\/\//.test(s))
  return web?esc(web):''
}
export function roomSourceRows(ids){
  const q=new Set(ids.filter(id=>!/^oncology-|^atlas-/.test(id)))
  return [...q].map(id=>`<span class="rrSeatRef" data-room-ref="${esc(id)}">${esc(id)}</span>`).join('')
}
export async function fillRoomSources(host){
  const rows=[...host.querySelectorAll('[data-room-ref]')]
  if(!rows.length)return
  const bank=await loaded()
  for(const node of rows){
    if(!node.isConnected)continue
    const ref=bank.get(node.dataset.roomRef)
    if(!ref||!address(ref))continue
    node.outerHTML=`<a class="rrSource" href="${address(ref)}" target="_blank" rel="noopener noreferrer">${icon('BookOpen',15)}<span><strong>${esc(ref.title)}</strong><small>${esc(ref.publisher)}</small></span>${icon('ArrowUpRight',15)}</a>`
  }
}
const context={
  p2425h:{part:'Archive monitor',limit:'The stand height is illustrative. This display shows published figures in the reading room and sandstone images in the optics exhibit.'},
  lv100:{limit:'The eyepieces overhang the base. The microscope is a separate exhibit. Its images do not supply any of the trial figures.'},
  g5:{limit:'The companion display and handoff belong to a separate optics replay. The machine is idle during the study.'}
}
const surface={'Retrospective · Concept drawings':'Archive screen','Laboratory report':'Review screen','Request mirror':'Request screen'}
export const objectFor=h=>{
  const item=h?.key&&equipment.find(x=>x.key===h.key)
  return item&&{...item,...context[h.key]}
}
const localPhoto=r=>r?.type==='photo'&&r.href?.startsWith('/references/')&&/\.(?:webp|avif|png|jpe?g)$/i.test(r.href)
async function addPhoto(card,ids){
  const bank=await loaded()
  if(!card.isConnected)return
  const pic=ids.map(id=>bank.get(id)).find(localPhoto)
  if(!pic||!address(pic))return
  const target=card.querySelector('.rrFocusDetails')
  target.insertAdjacentHTML('afterbegin',`<a class="rrObjectPhoto" href="${address(pic)}" target="_blank" rel="noopener noreferrer">
    <img alt="${esc(pic.title)}" src="${esc(pic.href)}" loading="lazy" decoding="async">
    <span>${esc(pic.title)} · ${esc(pic.publisher)} ${icon('ArrowUpRight',15)}</span></a>`)
}
// Keep a single transcript, dictate button and answer voice. Moving the chat
// into the foreground never mounts a second recording listener.
export function seatIris(root,{close,stopMic,remark}){
  const chat=root.querySelector('.rrChat')
  const owner=chat.parentElement
  const top=chat.querySelector('.rrChatTop')
  const log=chat.querySelector('.rrMessages')
  const input=chat.querySelector('.rrAsk input')
  const placeholder=input.placeholder
  const suggestions=chat.querySelector('.rrSuggestions')
  const original=suggestions.innerHTML
  const box=document.createElement('aside')
  box.className='rrSeatIris'
  box.setAttribute('aria-label','Iris in the panorama')
  const button=document.createElement('button')
  button.type='button'
  button.className='rrIrisReturn'
  button.setAttribute('aria-label','Return to the panorama')
  button.title='Return to the panorama · Escape'
  button.innerHTML=icon('X',17)
  button.onclick=close
  const swap=document.createElement('button')
  swap.type='button'
  swap.className='rrIrisReturn rrIrisSlide'
  swap.setAttribute('aria-label','Move the conversation to the opposite side')
  swap.title='Move to the other side'
  swap.innerHTML=icon('PanelRight',17)
  swap.onclick=()=>box.classList.toggle('rrIrisAtLeft')
  top.append(swap,button)
  const label=document.createElement('div')
  label.className='rrIrisObject'
  top.after(label)
  root.append(box)
  box.append(chat)
  let selection=null,stack=null,previous
  function pick(hit){
    selection=hit||null
    const item=objectFor(hit)
    const o=guide[hit?.id]
    box.dataset.object=hit?.key||hit?.id||''
    if(!o){
      label.innerHTML='<span>Choose an object on any display to ask about it.</span>'
      suggestions.innerHTML=original
      return
    }
    const title=item?plainName(item):o.title
    const distance=hit.distance<1?Math.round(hit.distance*100)+' cm':hit.distance.toFixed(2)+' m'
    label.innerHTML=`<div><div class="rrIrisObjectTitle"><b>${esc(title)}</b><button type="button" title="Clear the selection" aria-label="Clear the selection">${icon('X',14)}</button></div>
      <div class="rrIrisObjectLine"><span>${esc(surface[hit.name]||hit.name)}</span><span>${distance} away</span></div></div>`
    label.querySelector('button').onclick=()=>{stack=null;remark(null);pick(null);input.focus()}
    const ids=item?.refs||o.sources
    const change=stack?.through
      ?`<button class="rrPaneSwap">${hit.pane?'See through the pane':'Select the glass instead'}</button>`:''
    const note=document.createElement('div')
    note.className='rrMsg rrObjectIntro'
    note.innerHTML=`<span class="rrKicker">${hit.through?'Through the glass':item?esc(item.part):'Room model'}</span>
      <h4>${esc(title)}</h4><p>${esc(item?.match||o.what)}</p>
      ${change}
      <details><summary>${item?'Dimensions and references':'About this part of the room'}</summary>
        <div class="rrFocusDetails">
          <p>${esc(item?.dimension||o.scale)}</p>
          ${item?'<h4>'+esc(basis[item.grade][0])+'</h4><p>'+esc(item.limit)+'</p>':'<p>'+esc(o.detail)+'</p>'}
          ${roomSourceRows(ids)}
        </div>
      </details>`
    log.append(note)
    log.scrollTop=log.scrollHeight
    const swap=note.querySelector('.rrPaneSwap')
    if(swap){
      // An earlier transcript entry can be read after the camera has moved.
      const pair=stack
      swap.onclick=()=>{
        if(stack!==pair)return
        swap.disabled=true
        const next=hit.pane?pair:pair.through
        remark(next.point)
        pick(next)
      }
    }
    const details=note.querySelector('details')
    details.addEventListener('toggle',()=>{
      if(details.open){
        log.scrollTop+=note.getBoundingClientRect().top-log.getBoundingClientRect().top
      }
    })
    fillRoomSources(note)
    addPhoto(note,ids)
    suggestions.innerHTML=['What is this?','Why is it here?','What is happening?'].map((q,i)=>action('ask'+i,null,q)).join('')
  }
  return {
    get selection(){return selection},
    topic(title,questions,typing=false){
      label.textContent=title
      input.placeholder='Ask about this picture…'
      suggestions.innerHTML=questions.map((q,i)=>action('ask'+i,null,q)).join('')
      if(typing===null)return
      if(typing)input.focus({preventScroll:true})
      else button.focus({preventScroll:true})
    },
    show(hit,typing=false,left=false){
      box.classList.toggle('rrIrisAtLeft',left)
      if(previous!==hit||!label.childElementCount){
        if(previous)stopMic()
        previous=hit
        for(const b of log.querySelectorAll('.rrPaneSwap'))b.disabled=true
        stack=hit
        pick(hit)
      }
      if(typing)input.focus({preventScroll:true})
      else button.focus({preventScroll:true})
    },
    close(){
      stopMic()
      swap.remove()
      button.remove()
      label.remove()
      log.querySelectorAll('.rrPaneSwap').forEach(b=>b.disabled=true)
      suggestions.innerHTML=original
      input.placeholder=placeholder
      owner.append(chat)
      box.remove()
    }
  }
}
