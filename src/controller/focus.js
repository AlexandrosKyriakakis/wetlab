// Controller focus is visual. Moving the outline must never start an edit,
// submit a form or alter a save point in a running lesson.
export const arrows=['up','down','left','right']
export const vector={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}
export const isBack=k=>k==='left'||k==='up'||k==='lb'
export const isText=el=>!!el?.matches('textarea,input:not([type]),input:is([type=text],[type=search],[type=number],[type=url],[type=email],[type=tel]),[contenteditable=true]')
export const isRange=el=>!!el?.matches('input[type=range],input[type=number],[role=slider],select,video,audio')
export const selector='button,summary,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=option],[role=slider],video[controls],audio[controls],[contenteditable=true]'
export const rootList=root=>Array.isArray(root)?root.filter(Boolean):root?[root]:[]
export const contains=(root,el)=>!!el&&rootList(root).some(r=>r===el||r.contains(el))
export const one=(root,sel)=>rootList(root).flatMap(n=>[...n.querySelectorAll(sel)]).find(enabled)
export function visible(el){
  if(!el?.isConnected||el.closest('[hidden],[inert],[aria-hidden=true]')||!el.getClientRects().length)return false
  const style=getComputedStyle(el)
  return style.visibility!=='hidden'&&style.visibility!=='collapse'
}
export function outline(el){
  if(el?.matches('input[type=checkbox],input[type=radio]'))return el.closest('label')||el.labels?.[0]||el
  return el
}
export function enabled(el){
  if(!el||el.matches(':disabled,[aria-disabled=true],[type=hidden]')||el.closest('[inert],[hidden],[aria-disabled=true]'))return false
  const visual=outline(el)
  return visible(visual)&&!visual.closest('[data-pad-decoration]')
}
export function controlsOf(root){
  const list=new Set()
  for(const r of rootList(root)){
    if(!r?.isConnected)continue
    for(const el of r.querySelectorAll(selector))if(enabled(el))list.add(el)
  }
  return [...list]
}
export function titleOf(el){
  if(!el)return ''
  const text=el.getAttribute('aria-label')||el.getAttribute('title')||
    (el.matches('input,select,textarea')?el.getAttribute('placeholder')||el.labels?.[0]?.innerText||el.name:'')||
    el.innerText||el.textContent||el.getAttribute('role')||el.localName
  return text.trim().replace(/\s+/g,' ').slice(0,92)
}
// Match identity, never a former list position. Snapshots replace nodes.
export function identity(el){
  if(!el)return ''
  if(el.id)return '#'+el.id
  const attrs=Array.from(el.attributes).filter(a=>/^(data-(?!pad|active|state|current|selected|phase|on|status)|name$|href$)/.test(a.name))
  const value=el.matches('input[type=radio]')?'='+el.value:''
  return el.localName+'|'+(attrs.map(a=>a.name+'='+a.value).join('|')||titleOf(el))+value
}
export function change(el,type='input'){
  el.dispatchEvent(new Event(type,{bubbles:true}))
}
export function keyIn(el,key,{shiftKey=false}={}){
  if(!el?.isConnected)return
  const opts={key,bubbles:true,cancelable:true,shiftKey,code:key===' '?'Space':key}
  for(const type of ['keydown','keyup']){
    const e=new KeyboardEvent(type,opts)
    Object.defineProperty(e,'padInput',{value:true})
    el.dispatchEvent(e)
  }
}
export function cancelLayer(root){
  if(!root)return
  if(root.tagName==='DIALOG'){
    if(root.dispatchEvent(new Event('cancel',{cancelable:true}))&&root.open)root.close()
  }else keyIn(root,'Escape')
}
export function adjust(el,dir,fast=false){
  if(!enabled(el))return false
  if(el.localName==='select'){
    const opts=Array.from(el.options).filter(o=>!o.disabled&&!o.parentElement?.disabled&&!o.hidden)
    if(!opts.length)return true
    const old=opts.indexOf(el.selectedOptions[0])
    const next=old<0?(dir===1?0:opts.length-1):(old+dir+opts.length)%opts.length
    if(old!==next){
      el.selectedIndex=opts[next].index
      change(el);if(el.isConnected)change(el,'change')
    }
    return true
  }
  if(el.matches('video,audio')){
    if(Number.isFinite(el.duration))el.currentTime=Math.min(el.duration,Math.max(0,el.currentTime+dir*(fast?30:5)))
    return true
  }
  if(el.matches('input[type=number],input[type=range]')){
    if(el.readOnly)return false
    if(el.id==='ol-limit'){keyIn(el,dir>0?'ArrowUp':'ArrowDown',{shiftKey:fast});return true}
    const old=el.value
    if(el.step==='any'){
      const a=el.min===''?0:Number(el.min),b=el.max===''?100:Number(el.max)
      el.value=String(Math.min(b,Math.max(a,Number(el.value)+dir*(b-a)*(fast?.1:.01))))
    }else{
      try{el.stepUp(dir*(fast?10:1))}catch{return false}
    }
    if(el.value!==old){change(el);if(el.isConnected)change(el,'change')}
    return true
  }
  if(el.getAttribute('role')==='slider'){keyIn(el,dir>0?'ArrowRight':'ArrowLeft',{shiftKey:fast});return true}
  return false
}

// Prefer items aligned with the edge of the chosen control, even in columns
// with very different widths. Bumpers can also walk the entire DOM order.
export function spatial(rects,from,direction){
  const base=rects[from]
  if(!base)return 0
  const [dx,dy]=vector[direction]
  const [axis,side]=dx?['left','top']:['top','left']
  const [size,cross]=dx?['width','height']:['height','width']
  const sign=dx||dy,center=(r,axis,len)=>r[axis]+r[len]/2
  let best=Infinity,out=-1
  for(const [i,r] of rects.entries()){
    if(i===from||!r)continue
    const d=(center(r,axis,size)-center(base,axis,size))*sign
    if(d<2)continue
    const off=Math.abs(center(r,side,cross)-center(base,side,cross))
    const gap=Math.max(0,off-(r[cross]+base[cross])*.5)
    const forward=Math.max(0,d-(r[size]+base[size])*.5)
    const score=d*.25+forward*.85+off*.29+gap*2.65+(gap>3?19:0)
    if(score<best){best=score;out=i}
  }
  return out
}
function scrollable(el){
  return !!el&&el.scrollHeight>el.clientHeight+2&&/auto|scroll|overlay/.test(getComputedStyle(el).overflowY)
}
export function scroller(root,chosen){
  const nodes=rootList(root)
  for(let t=chosen;contains(nodes,t);t=t.parentElement)if(scrollable(t))return t
  let best=null,max=0
  for(const n of nodes)for(const t of [n,...n.querySelectorAll('div,article,section,main,aside,ol,ul,form,pre,textarea')]){
    if(!scrollable(t)||!visible(t))continue
    const area=t.clientHeight*t.clientWidth
    if(area>max){max=area;best=t}
  }
  return best
}
export function padFocus(){
  let node=null,ring=null,id='',name='',scope=null,scroll=null,scrollUntil=0
  function clear(){
    ring?.removeAttribute('data-pad-focus')
    node=ring=scroll=scope=null;id=name=''
  }
  function set(el,root,bring=true){
    if(!enabled(el)||!contains(root,el))return false
    clear()
    node=el;id=identity(el);name=titleOf(el);ring=outline(el);scope=rootList(root).find(r=>r.contains(el))
    ring.setAttribute('data-pad-focus','')
    if(bring)ring.scrollIntoView?.({behavior:'instant',block:'nearest',inline:'nearest'})
    return true
  }
  function get(root){
    if(!node)return null
    if(contains(root,node)&&enabled(node))return node
    if(scope&&contains(root,scope)){
      const matches=controlsOf(root).filter(c=>identity(c)===id)
      const next=matches.length===1?matches[0]:matches.find(c=>titleOf(c)===name)
      if(next&&set(next,root,false))return next
    }
    clear()
    return null
  }
  function move(root,k,first){
    const list=controlsOf(root)
    if(!list.length){clear();return false}
    const cur=get(root),i=list.indexOf(cur)
    if(i<0)return set((first&&list.find(c=>c.matches(first)))||list[isBack(k)?list.length-1:0],root)
    let n=-1
    if(arrows.includes(k))n=spatial(list.map(el=>outline(el).getBoundingClientRect()),i,k)
    if(n===-1)n=(i+(isBack(k)?-1:1)+list.length)%list.length
    return set(list[n],root)
  }
  function pan(root,dy,now){
    if(!dy)return
    if(!scroll?.isConnected||!contains(root,scroll)||now>=scrollUntil){
      scroll=scroller(root,get(root));scrollUntil=now+360
    }
    scroll?.scrollBy(0,dy)
  }
  return {clear,set,get,move,pan,get current(){return node}}
}

export function stickKeys(){
  let held='',next=0,locked=false
  function reset(block=true){held='';next=0;locked=block}
  function step(x,y,now,threshold=.43){
    const m=Math.max(Math.abs(x),Math.abs(y))
    if(m<threshold*.63){reset(false);return ''}
    if(locked||m<threshold)return ''
    const dir=Math.abs(x)>Math.abs(y)?x<0?'left':'right':y<0?'up':'down'
    if(held===dir&&now<next)return ''
    next=now+(held===dir?(m>.87?108:174):370)
    held=dir
    return dir
  }
  return {step,reset}
}
