import {icon,esc} from '../ui/shared.js'
import {arrows,vector,stickKeys,controlsOf,titleOf,identity,enabled} from './focus.js'

export function actionDeck({before=()=>{},after=()=>{},open=()=>{}}={}){
  const dialog=document.createElement('dialog')
  dialog.id='padDeck';dialog.dataset.padUi=''
  dialog.setAttribute('aria-labelledby','pcTitle')
  dialog.innerHTML=`<div class="pcTop"><div><div class="pcCap">Moneta &nbsp; / &nbsp; Controller</div>
    <h2 id="pcTitle">Explore Moneta</h2></div><button class="pcClose" aria-label="Close actions" type="button">×</button></div>
    <div class="pcTabs" role="tablist" aria-label="Action groups"></div>
    <div class="pcItems" role="group" aria-label="Choose an action"></div>
    <div class="pcFooter">
    <span><b>LB RB</b> Groups</span><span><b>✚</b> Move</span><span><b>A</b> Choose</span><span><b>B</b> Back</span>
    <span class="pcPage"></span></div>`
  const q=s=>dialog.querySelector(s)
  const tabs=q('.pcTabs'),grid=q('.pcItems'),stick=stickKeys()
  let sections=[],section=0,index=0,list=[]
  const columns=()=>getComputedStyle(grid).gridTemplateColumns.split(' ').length
  function choose(i=0){
    if(!list.length)return
    index=(i+list.length)%list.length
    const el=grid.children[index]
    grid.querySelector('[data-chosen]')?.removeAttribute('data-chosen')
    el.dataset.chosen=''
    el.focus({preventScroll:true})
    el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
    q('.pcPage').textContent=String(index+1).padStart(2,'0')+' / '+String(list.length).padStart(2,'0')
  }
  function page(i,at=0){
    section=(i+sections.length)%sections.length
    const selected=sections[section]
    list=selected.items
    dialog.dataset.section=selected.id
    grid.dataset.size=list.length>10?'long':'short'
    tabs.innerHTML=sections.map((s,n)=>`<button type="button" role="tab" data-group="${esc(s.id)}" aria-selected="${section===n}">${esc(s.label)}</button>`).join('')
    tabs.children[section].scrollIntoView({block:'nearest',inline:'nearest'})
    grid.innerHTML=list.map(({id,label,note,icon:svg},n)=>`<button type="button" class="pcOption" data-option="${n}" data-command="${esc(id)}">
      <span class="pcGlyph">${icon(svg||'ChevronRight',22)}</span>
      <span><strong>${esc(label)}</strong>${note?'<small>'+esc(note)+'</small>':''}</span>
      <span class="pcGo">${icon('ChevronRight',17)}</span></button>`).join('')
    grid.scrollTop=0
    choose(at)
  }
  function close(){
    if(!dialog.open)return
    dialog.close();dialog.remove();grid.replaceChildren();tabs.replaceChildren()
    sections=[];list=[]
    after()
  }
  function run(i){
    const action=list[i]
    if(!action)return
    close()
    open(action)
  }
  function show(title,groups,start=''){
    groups=groups.filter(g=>g?.items?.length)
    if(!groups.length||dialog.open)return false
    before()
    sections=groups
    q('h2').textContent=title
    document.body.append(dialog);dialog.showModal()
    page(Math.max(0,groups.findIndex(g=>g.id===start)))
    stick.reset()
    return true
  }
  function press(k){
    if(k==='b'||k==='view'||k==='menu')return close()
    if(k==='lb'||k==='rb')return page(section+(k==='lb'?-1:1))
    if(k==='a')return run(index)
    if(k==='x'||k==='y'){
      const name=k==='x'?'controls':'chat'
      const item=sections.flatMap(g=>g.items).find(a=>a.id===name)
      if(item){close();open(item)}
      return
    }
    if(!arrows.includes(k))return
    const [x,y]=vector[k],w=Math.max(1,columns())
    if(x)return choose(index+x)
    const i=index+y*w
    if(i<0)return choose(Math.floor((list.length-1-index%w)/w)*w+index%w)
    if(i>=list.length)return choose(index%w)
    choose(i)
  }
  function move(p,now,dt){
    const k=stick.step(p.x,p.y,now)
    if(k)press(k)
    if(p.ry)grid.scrollBy(0,p.ry*dt*790)
  }
  tabs.onclick=e=>{const b=e.target.closest('[data-group]');if(b)page([...tabs.children].indexOf(b))}
  grid.onclick=e=>{const b=e.target.closest('[data-option]');if(b)run(+b.dataset.option)}
  q('.pcClose').onclick=close
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return
    e.stopPropagation()
    const key=({ArrowUp:'up',ArrowDown:'down',ArrowRight:'right',ArrowLeft:'left',Escape:'b','[':'lb',']':'rb'})[e.key]
    if(key){e.preventDefault();press(key)}
  })
  return {show,close,move,press,get active(){return dialog.open}}
}

export function screenItems(root){
  return controlsOf(root).filter(b=>!b.closest('#padDeck,#padType,#padSheet')).map((b,i)=>{
    const id=identity(b)
    const select=b.tagName==='SELECT'
    const label=titleOf(b)||'Control '+(i+1)
    const detail=select?b.selectedOptions[0]?.textContent:
      b.matches('[type=range],[type=number]')?b.value:b.matches('[type=radio],[type=checkbox]')?(b.checked?'Selected':'Select'):
      b.matches('textarea,input')?'Enter text':b.matches('a[href]')?'Open reference':
      b.title&&b.title!==label?b.title:''
    return {id:'item-'+i,label,note:detail,icon:b.matches('textarea,input:not([type=range])')?'PencilRuler':
      select||b.matches('[type=range]')?'SlidersHorizontal':b.matches('a')?'ArrowUpRight':'ChevronRight',
      control:b,valid:()=>enabled(b)&&identity(b)===id}
  })
}
export function listChoices(el,choose){
  return [{id:'choices',label:'Choose a value',items:Array.from(el.options).filter(o=>!o.disabled&&!o.hidden&&!o.parentElement?.disabled).map(o=>({
    id:'choice-'+o.index,label:o.textContent,note:o.selected?'Selected':'',icon:o.selected?'Check':'List',
    run:()=>{if(el.isConnected&&!o.disabled&&el.contains(o))choose(o.index)}
  }))}]
}
