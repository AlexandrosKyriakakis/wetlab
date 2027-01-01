import './register.css'
import {fits} from './fits.js'
import {basis,byStation,equipment,plainName,keyFor,productFor} from '../products.js'
import {guide} from '../guide.js'
import {api,btn,esc,icon} from './shared.js'
import {library} from './library.js'
import {landmarks} from './parts.js'
export const cleanSearch=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9]/g,'')
const active=()=>equipment.filter(e=>guide[e.place])
export const searchTerms=id=>byStation(id).map(keyFor).join(' ')
export const countProducts=()=>active().length
export function makerRow(id,picked,record){
  const r=record?.place===id?record:productFor(id,picked)
  if(!r)return ''
  return `<button type="button" class="makerLink" data-do="product-${r.key}" title="Open equipment register">
    ${icon('ScanLine',20)}<span><b>${esc(plainName(r))}</b><small>${esc(basis[r.grade][0])} · Equipment register</small></span>${icon('ChevronRight',16)}</button>`
}
export function equipmentRegister({chosen='',entries=[],visit}){
  if(document.querySelector('#productDialog'))return
  const dialog=document.createElement('dialog'), products=active()
  let selected=products.find(r=>r.key===chosen)||products[0],links=new Map(entries.map(v=>[v.id,v])),matches=[],index=0
  dialog.id='productDialog'
  dialog.setAttribute('aria-label','Equipment register')
  dialog.innerHTML=`<header>${icon('ScanLine',25)}<h2>Equipment register</h2>
    <div><button data-code="csv" aria-label="Save list">${icon('Download',16)}<span>Save list</span></button>${btn('close','X','Close register')}</div></header>
   <div class="registerShell"><section>
    <label>${icon('Search',17)}<input type="search" aria-label="Search makers or models" autocomplete="off" placeholder="Find a maker, model or part"></label>
    <select aria-label="Type of evidence"><option value="">All evidence</option>${Object.entries(basis).map(([k,[v]])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
    <small role="status"></small><div class="productRows"></div>
   </section>
   <article aria-live="polite"></article></div>`
  document.body.append(dialog)
  const find=s=>dialog.querySelector(s),all=s=>[...dialog.querySelectorAll(s)]
  const list=find('.productRows'),article=find('article'),input=find('input')
  function show(r,focus=false){
    index=0
    selected=r
    if(focus)dialog.classList.add('showDetail')
    for(const b of all('[data-item]')){
      const current=b.dataset.item===r?.key
      b.setAttribute('aria-current',String(current))
      if(current&&focus)b.scrollIntoView({block:'nearest'})
    }
    details()
  }
  function details(){
    const r=selected
    article.scrollTop=0
    if(!r){article.innerHTML=`<div class="regNo">No matching records. Try another maker or a single word.</div>`;return}
    const data=r.refs.map(id=>links.get(id)).filter(Boolean)
    const photo=data.filter(s=>/\.(webp|png|jpg|jpeg|avif|svg)$/i.test(s.local)&&s.href?.startsWith('/references/'))
    const other=data.filter(s=>s.thumbnail?.startsWith('/thumbs/'))
    const priority=s=>s.id==='rooms-14'&&r.grade==='plan'?2:Number(s.type==='photo')
    const pics=[...photo.sort((a,b)=>priority(b)-priority(a)),...other]
    if(index>=pics.length)index=0
    const pic=pics[index],chosen=pic||data[0],additional=byStation(r.place).filter(i=>i.key!==r.key)
    const grade=basis[r.grade]
    const fit=fits.find(f=>f.id===r.place&&f.ref===pic?.id)||fits.find(f=>f.id===r.place&&pics.some(p=>p.id===f.ref))
    const file=pic?pic.thumbnail||pic.href:null
    const label=pic?(pic.thumbnail?'Document preview':'Source '+(pic.type==='drawing'?'drawing':'photo')):'Source link'
    article.innerHTML=`<button data-code="list">${icon('ArrowLeft',16)} All records</button>
     <div class="regHead"><div><small>${esc(r.maker)}</small><h3>${esc(r.name)}</h3><span>${esc(r.part)}</span></div>
      <button class="regBadge" data-code="proof" title="${esc(grade[1])}">${icon('Info',15)} ${esc(grade[0])}</button></div>
     <figure>
       ${file?`<button class="regCover" data-ref="${esc(pic.id)}" title="Open original reference"><img src="${esc(file)}" alt="${esc(pic.title)}"><i>${icon('Maximize',17)}</i></button>`:`<div class="noCover">${icon('NotebookTabs',38)}<p>${esc(r.dimension)}</p></div>`}
       <figcaption><button data-ref="${esc(chosen?.id||r.refs[0])}"><strong>${esc(label)}</strong>${esc(chosen?.title||'Open source')} ${icon('ArrowUpRight',14)}</button>
       ${pics.length>1?`<div><button data-code="prev" aria-label="Previous reference">${icon('ChevronLeft',15)}</button>${index+1} / ${pics.length}<button data-code="next" aria-label="Next reference">${icon('ChevronRight',15)}</button></div>`:''}</figcaption>
     </figure>
     <div class="regSize">${icon('Ruler',18)}<span>${esc(r.dimension)}</span></div>
     <div class="regNotes"><div><h4>Look for</h4>${esc(r.match)}</div><div><h4>What’s modeled</h4>${esc(r.limit)}</div></div>
     <div class="regActions"><button class="regVisit" data-code="visit">${icon('Focus',17)} View in room</button>
     ${landmarks[r.place]?`<button data-code="rotate">${icon('Orbit',17)} Rotate in 3D</button>`:''}
     ${fit?`<button data-code="overlay" data-match="${fit.ref}" title="${fit.ref===pic?.id?'Compare the displayed photograph with the model':'Switch to a different photograph with a matched camera view'}">${icon('Layers',17)} ${fit.ref===pic?.id?'Photo overlay':'Matched view'}</button>`:''}
     <button data-ref="all">${icon('BookOpen',16)} Sources · ${r.refs.length}</button></div>
     ${additional.length?`<div class="regRelated"><h4>At this station</h4>${additional.map(t=>`<button data-related="${t.key}">${esc(t.part)} ${icon('ChevronRight',14)}</button>`).join('')}</div>`:''}
     <div class="regFoot">${esc(grade[1])} The register identifies the references used to model this room. Equipment installed at the campus may differ.</div>`
    const i=find('figure img')
    if(i)i.onerror=()=>{i.parentElement.textContent='Open the source record'}
    article.dataset.product=r.key
  }
  function search(){
    const terms=input.value.trim().split(/\s+/).map(cleanSearch),grade=find('select').value
    matches=products.filter(r=>(!grade||r.grade===grade)&&terms.every(w=>cleanSearch(keyFor(r)+' '+guide[r.place].title).includes(w)))
    find('section small').textContent=matches.length+' of '+products.length+' records'
    list.innerHTML=matches.map(r=>`<button data-item="${r.key}"><span><strong>${esc(r.part)}</strong><small>${esc(plainName(r))}</small></span>${icon('ChevronRight',16)}</button>`).join('')||'<p>Try a different search.</p>'
    show(matches.includes(selected)?selected:matches[0])
    list.scrollTop=0
  }
  function openSources(id){
    // Leave the equipment file in place behind the evidence browser.
    dialog.close()
    const ids=id==='all'?selected.refs:[id,...selected.refs.filter(k=>k!==id)]
    const pane=library(ids)
    const observer=new MutationObserver(()=>{
      if(pane.isConnected)return
      observer.disconnect()
      if(dialog.isConnected&&!dialog.open)dialog.showModal()
    })
    observer.observe(document.body,{childList:true})
  }
  function close(){dialog.close();dialog.remove()}
  function save(){
    const quote=s=>'"'+String(s).replaceAll('"','""')+'"'
    const rows=[['Part','Maker or source','Model','Evidence','Scale reference','Look for','Limits','Source IDs','Source pages']]
    for(const r of matches)rows.push([r.part,r.maker,r.name,basis[r.grade][0],r.dimension,r.match,r.limit,r.refs.join(' '),r.refs.map(id=>links.get(id)?.url||'').join(' ')])
    const file=new Blob(['\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'})
    const a=document.createElement('a')
    a.href=URL.createObjectURL(file)
    a.download='Moneta-equipment.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }
  input.oninput=find('select').onchange=search
  function backOrClose(){
    if(dialog.classList.contains('showDetail')&&innerWidth<740){
      dialog.classList.remove('showDetail')
      find('[aria-current="true"]')?.focus({preventScroll:true})
      return
    }
    close()
  }
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation()
      return backOrClose()
    }
    if(e.target.closest('input,select')||!matches.length)return
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault()
      const i=matches.indexOf(selected)
      show(matches[(i+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length],true)
    }
  })
  dialog.addEventListener('cancel',e=>{e.preventDefault();backOrClose()})
  dialog.addEventListener('close',()=>{if(!document.querySelector('#library')&&!dialog.open)dialog.remove()})
  dialog.onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    const d=b.dataset
    if(d.do==='close')return close()
    if(d.item||d.related){
      if(d.related&&!matches.some(r=>r.key===d.related)){input.value='';find('select').value='';search()}
      return show(products.find(r=>r.key===(d.item||d.related)),true)
    }
    if(d.ref)return openSources(d.ref)
    if(d.code==='csv')return save()
    if(d.code==='list')return backOrClose()
    if(d.code==='proof')return find('.regFoot').scrollIntoView({behavior:'smooth',block:'nearest'})
    if(d.code==='prev'||d.code==='next'){
      const n=Number(find('figcaption div').textContent.split('/').pop().trim())
      index=(index+(d.code==='prev'?-1:1)+n)%n
      return details()
    }
    if(d.code==='overlay'){
      const fit=fits.find(f=>f.ref===d.match&&f.id===selected.place)
      if(fit){close();visit(selected,true,fit)}
      return
    }
    if(d.code==='visit'||d.code==='rotate'){
      close();visit(selected,d.code==='rotate')
    }
  }
  search()
  dialog.showModal()
  if(chosen)show(selected,true)
  else if(innerWidth>=740)input.focus()
  if(!entries.length)api('/api/sources').then(rows=>{links=new Map(rows.map(v=>[v.id,v]));details()}).catch(()=>{})
}
