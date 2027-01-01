import * as T from 'three'
import {choices} from '../scene/hand.js'
import {surfaces,toWorld,onTop,boxAxes} from '../worktop.js'
import {esc,icon} from './shared.js'
import './worktop.css'

const hot=['j','escape','h','q','e','g','u','i','v','backspace','delete','arrowup','arrowdown','arrowleft','arrowright','[',']','z','1','2','3','4','5','6','7']
export function worktopRay(camera,e){
  const cast=new T.Raycaster()
  cast.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
  return [...cast.ray.origin.toArray(),...cast.ray.direction.toArray()]
}
const control=(cmd,glyph,alt,name='')=>`<button data-top="${cmd}" type="button" aria-label="${alt}" title="${alt}">${icon(glyph,17)}${name?`<span>${name}</span>`:''}</button>`
const labelOf=item=>item.name||item.label
const names=['Amber','Clear','Beaker','Flask','Glasses','Pen','Clipboard']
const round=x=>Math.round(x)
const origin=new T.Vector3(),caster=new T.Raycaster(),position=new T.Vector3()
function rayThrough(values){
  if(!Array.isArray(values)||values.length!==6||!values.every(Number.isFinite))return
  const {ray}=caster
  ray.origin.fromArray(values)
  ray.direction.fromArray(values,3)
  if(Math.abs(ray.direction.lengthSq()-1)>.0001||ray.direction.y>=-.005)return
  return ray
}
function plane(side,ray,y){
  ray.at((y-ray.origin.y)/ray.direction.y,position)
  return onTop(side,position.x,position.z)
}
const angle=rad=>Math.round(rad*10)/10
function lookAtSide(t,nav,snap){
  const eye=[t.x-.495*t.axis,1.620,t.z],target=[t.x,.973,t.z]
  // Hold a fixed pose for the scale overlay, widening the field on phones.
  const fov=2*Math.atan(Math.max(.48,.567/(innerWidth/innerHeight)))*180/Math.PI
  nav.displayPose([eye,target,Math.min(fov,126)],snap)
}
export function arrange(w,nav,redraw,exit){
  const top=w.worktops
  let root,surface,hint,notice,strip,object,coords
  let side=0,active='',picked=null,drag=null,items,quiet=false,ruled=false,layout='',timer
  const undo=[]
  const button=cmd=>root.querySelector('[data-top="'+cmd+'"]')
  const current=()=>top.find(active)
  const members=()=>top.items.filter(o=>o.side===side)
  const signature=()=>JSON.stringify(top.data?.items||[])
  function remember(before){
    if(before===signature())return
    undo.push(before)
    if(undo.length>48)undo.shift()
    if(root)button('undo').disabled=false
  }
  function restore(){
    if(!undo.length)return
    const arr=JSON.parse(undo.pop())
    top.restore(arr)
    refresh()
  }
  function tell(msg){
    if(!root)return
    clearTimeout(timer)
    notice.hidden=false;notice.textContent=msg
    timer=setTimeout(()=>{if(root)notice.hidden=true},3400)
  }
  function showPoint(){
    const a=current()
    if(!a){coords.hidden=true;return}
    const t=surfaces[side]
    const edge=round(a.u+t.width/2),depth=round(t.depth/2-a.v)
    const msg=`${edge} left · ${depth} front · ${angle(a.a)}°`
    if(coords.textContent!==msg)coords.textContent=msg
    coords.hidden=false
  }
  function refresh(){
    if(!root)return
    const m=members()
    if(!m.some(o=>o.code===active))active=m.at(-1)?.code||''
    const t=surfaces[side]
    picked=current()
    root.dataset.side=t.name.toLowerCase();root.dataset.item=active
    root.dataset.count=m.length
    const item=picked?.item
    object.innerHTML=`<small>${t.name.toUpperCase()} BENCH &nbsp;/&nbsp; ${t.width} × ${t.depth} mm</small>
      <h2>${item?esc(labelOf(item)):'Arrange the worktop'}</h2>
      <p>${item?'Centre from left and front edges in mm':'Select a dry prop below to set it down.'}</p>`
    strip.innerHTML=items.map((o,i)=>{
      const p=top.find(o.code)
      const action=p?p.side===side?'Select ':'Bring over from '+surfaces[p.side].name+' · ':'Set down '
      return `<button type="button" data-top="take-${i}" aria-pressed="${active===o.code}" title="${esc(action+o.name)}"><kbd>${i+1}</kbd>${names[i]}${p?'<b class="'+(p.side===side?'':'away')+'"></b>':''}</button>`
    }).join('')
    for(let i=0;i<2;i++){
      const count=top.items.filter(o=>o.side===i).length
      button('side-'+i).textContent=surfaces[i].name+(count?' · '+count:'')
      button('side-'+i).setAttribute('aria-pressed',String(i===side))
    }
    for(const n of ['hold','left','right','retire','ask'])button(n).disabled=!item
    button('clear').disabled=!m.length
    button('undo').disabled=!undo.length
    button('grid').setAttribute('aria-pressed',String(ruled))
    hint.textContent=item?'Drag to slide · Q E to turn · Arrows to nudge':'Dry props only · Positions stay until reload'
    showPoint()
    layout=''
    redraw(.42)
  }
  function changeSide(next,instant=false){
    side=next
    active=''
    lookAtSide(surfaces[side],nav,instant)
    finish()
    refresh()
  }
  function place(code){
    const was=signature(),prior=top.find(code),o=top.add(code,side)
    if(!o){
      tell(top.items.length>=top.maxItems?'Return a prop before adding more.':'No clear space. Move a prop or switch to the other bench.')
      return
    }
    if(!prior||prior.side!==side)remember(was)
    active=code;refresh()
  }
  function takeBack(code){
    if(!top.find(code))return
    const before=signature()
    top.remove(code)
    remember(before)
    redraw(.6)
  }
  function remove(all=false){
    const before=signature()
    if(all)top.clear(side);else top.remove(active)
    remember(before)
    refresh()
  }
  function change(dx,dz,da=0){
    const o=current()
    if(!o)return
    const before=signature()
    const n=top.move(o.code,o.u+dx,o.v+dz,o.a+da)
    if(da&&n.a===o.a)tell('Slide to a clearer spot before turning.')
    remember(before)
    showPoint();redraw(.28)
  }
  function hide(){
    quiet=!quiet
    root.classList.toggle('wt-quiet',quiet)
    layout='';redraw(.35)
  }
  function finish(){
    if(!drag||!root)return
    remember(drag.before)
    drag=null
    delete root.dataset.drag
    redraw(.36)
  }
  function gesture(kind,values,who='center',shift=false){
    if(!root)return
    if(kind==='key')return key(values,shift)
    if(kind==='end'){if(drag?.who===who)finish();return}
    const ray=rayThrough(values)
    if(!ray)return
    if(kind==='down'){
      finish()
      const m=members(),objects=m.map(o=>o.item.node)
      const hit=caster.intersectObjects(objects,true).find(h=>{
        if(h.object.userData.shadowCard||h.object.material?.visible===false)return false
        for(let x=h.object;x;x=x.parent)if(!x.visible)return false
        return true
      })
      let match,level=surfaces[side].y
      if(hit){
        for(let x=hit.object;x;x=x.parent){
          match=m.find(o=>o.item.node===x)
          if(match)break
        }
        level=hit.point.y
      }
      // The transparent centre of a beaker or a narrow pen may be hard to
      // hit. Allow a small margin around its true footprint on the top.
      const p=plane(side,ray,level)
      if(!match)match=m.find(o=>{
        const axes=boxAxes(o)
        const dot=([a,b])=>Math.abs((p.u-o.u)*a+(p.v-o.v)*b)
        return o.r?Math.hypot(p.u-o.u,p.v-o.v)<=o.r+5:dot(axes[0])<=o.w/2+6&&dot(axes[1])<=o.d/2+6
      })
      if(!match)return
      active=match.code;refresh()
      drag={who,level,du:p.u-match.u,dv:p.v-match.v,before:signature()}
      root.dataset.drag='true'
    }else if(kind==='move'&&drag?.who===who){
      const p=plane(side,ray,drag.level)
      top.move(active,p.u-drag.du,p.v-drag.dv)
      showPoint()
      redraw(.28)
    }
  }
  function key(k,shift){
    if(!hot.includes(k)||!root)return
    finish()
    if(k==='escape'||k==='j')return close()
    if(k==='h')return hide()
    if(k==='g'){ruled=!ruled;refresh();return}
    if(k==='['||k===']')return changeSide(1-side)
    if(k==='u'||k==='i'||k==='v')return leaveFor(k==='u'?'hold':k==='v'?'talk':'chat')
    if(k==='z')return restore()
    if(k==='delete'||k==='backspace')return remove()
    if(k==='q'||k==='e')return change(0,0,(k==='q'?1:-1)*(shift?1:15))
    if(/^[1-7]$/.test(k))return place(items[+k-1].code)
    const arrow={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}[k]
    if(arrow)change(...arrow.map(x=>x*(shift?1:10)))
  }
  function leaveFor(kind){
    if(!current())return
    const item=current().item
    close()
    exit(kind,item)
  }
  function outline(){
    if(!root||quiet)return
    const t=surfaces[side],cam=w.camera
    const o=current()
    const key=[top.data?.revision,side,active,innerWidth,innerHeight,ruled,...cam.matrixWorldInverse.elements,...cam.projectionMatrix.elements].join(',')
    if(layout===key)return
    layout=key
    function point(u,v,h=3){
      origin.fromArray(toWorld({side,u,v},h)).project(cam)
      return ((origin.x+1)*.5*innerWidth).toFixed(2)+','+((1-origin.y)*.5*innerHeight).toFixed(2)
    }
    const half=t.width/2,deep=t.depth/2
    const path=(cls,d)=>`<path class="${cls}" d="${d}"/>`
    const edge=`M${point(-half,-deep)} L${point(half,-deep)} L${point(half,deep)} L${point(-half,deep)} Z`
    let d=''
    if(ruled){
      for(let u=-half+50;u<half;u+=50)d+=' M'+point(u,-deep)+' L'+point(u,deep)
      for(let v=deep-50;v>-deep;v-=50)d+=' M'+point(-half,v)+' L'+point(half,v)
    }
    let selected=''
    if(o){
      const [x,y]=boxAxes(o),local=(a,b)=>point(o.u+x[0]*a+y[0]*b,o.v+x[1]*a+y[1]*b,1)
      if(o.r){
        const ring=Array.from({length:65},(_,i)=>local((o.r+5)*Math.cos(i*Math.PI/32),(o.r+5)*Math.sin(i*Math.PI/32)))
        selected='M'+ring.join(' L')
      }else{
        const a=o.w/2+3,b=o.d/2+3
        selected='M'+[local(-a,-b),local(a,-b),local(a,b),local(-a,b)].join(' L')+' Z'
      }
    }
    surface.innerHTML=path('wt-edge',edge)+(d?path('wt-grid',d):'')+(selected?path('wt-picked',selected)+path('wt-mint',selected):'')
  }
  function close(){
    if(!root)return
    finish()
    clearTimeout(timer)
    const r=root
    root=null
    if(location.hash==='#bench'||location.hash.startsWith('#bench/'))history.replaceState(null,'',location.pathname+location.search)
    document.body.classList.remove('arranging')
    r.close();r.remove()
    window.removeEventListener('resize',resize)
    window.removeEventListener('blur',finish)
    redraw(.55)
  }
  function resize(){if(root)lookAtSide(surfaces[side],nav,true)}
  function open(code){
    if(root||w.plan||w.study||w.sphere?.active)return
    nav.stopWalk()
    if(nav.look.active)nav.look.stop()
    nav.keys.clear();nav.steer(0,0)
    const list=choices(w)
    const item=list.byId.get(code)
    items=list.main.map(o=>item?.key===o.key?item:o)
    if(item)side=top.find(item.code)?.side??side
    root=document.createElement('dialog')
    root.id='worktop'
    root.setAttribute('aria-label','Arrange dry props on the worktop')
    root.innerHTML=`
      <div class="wt-area" tabindex="0" role="group" aria-label="Slide objects with the pointer or arrow keys. Press Q or E to turn. Press H for a clear view."><svg aria-hidden="true"></svg></div>
      <header><div class="wt-info"><div class="wt-title"></div><strong></strong></div>
        <div class="wt-nav">
          <div class="wt-sides"><button data-top="side-0"></button><button data-top="side-1"></button></div>
          <div class="wt-pack">${control('grid','PencilRuler','Show 50 mm grid · G','50 mm')+control('undo','RotateCcw','Undo · Z','Undo')+control('clear','Package','Return all items from this bench','Return all')+control('close','X','Back to the room · J or Escape','Done')}</div>
        </div></header>
      <footer>
        <div class="wt-feedback"><div class="wt-signal" role="status" hidden></div></div>
        <div class="wt-row"><div class="wt-pack wt-objects"></div></div>
        <div class="wt-row"><div class="wt-pack">
          ${control('left','RotateCcw','Turn left · Q')+control('right','RotateCcw','Turn right · E')+control('retire','Package','Return this item · Backspace','Return')}
          </div><span class="wt-hint"></span><div class="wt-pack">${control('ask','Sparkles','Ask Iris about this item · I','Iris')+control('hold','Hand','Hold in view · U','Hold')}</div></div>
      </footer>${control('show','Eye','Show controls · H')}`
    const el=s=>root.querySelector(s)
    surface=el('.wt-area svg');object=el('.wt-title');coords=el('.wt-info strong');notice=el('.wt-signal');strip=el('.wt-objects');hint=el('.wt-hint')
    const area=el('.wt-area')
    area.onpointerdown=e=>{
      if(e.button!==0||drag)return
      area.focus({preventScroll:true});if(!e.padInput)area.setPointerCapture(e.pointerId)
      gesture('down',worktopRay(w.camera,e))
    }
    area.onpointermove=e=>{if(e.padInput?e.buttons===1:area.hasPointerCapture(e.pointerId))gesture('move',worktopRay(w.camera,e))}
    area.onlostpointercapture=()=>gesture('end')
    root.addEventListener('wheel',e=>{
      if(!e.target.closest('.wt-area'))return
      e.preventDefault()
      if(!drag&&e.deltaY)change(0,0,-Math.sign(e.deltaY)*(e.shiftKey?1:5))
    },{passive:false})
    root.addEventListener('click',e=>{
      const cmd=e.target.closest('button')?.dataset.top
      if(!cmd)return
      finish()
      const action={grid:'g',show:'h',undo:'z',close:'j',hold:'u',ask:'i',left:'q',right:'e',retire:'backspace'}[cmd]
      if(action)key(action)
      if(cmd==='clear')remove(true)
      if(cmd.startsWith('side-'))changeSide(+cmd.slice(5))
      if(cmd.startsWith('take-'))place(items[+cmd.slice(5)].code)
      if(root&&cmd!=='grid'&&cmd!=='undo')area.focus({preventScroll:true})
    })
    root.addEventListener('keydown',e=>{
      const k=e.key.toLowerCase()
      if(e.metaKey||e.ctrlKey||e.altKey||!hot.includes(k))return
      e.preventDefault();e.stopPropagation()
      if(e.repeat&&!k.startsWith('arrow')&&!['q','e','z'].includes(k))return
      key(k,e.shiftKey)
    })
    root.addEventListener('cancel',e=>{e.preventDefault();close()})
    root.addEventListener('close',()=>{if(root&&!root.open)close()})
    window.addEventListener('resize',resize)
    window.addEventListener('blur',finish)
    document.body.append(root)
    document.body.classList.add('arranging')
    quiet=false
    root.showModal()
    area.focus({preventScroll:true})
    changeSide(side,true)
    if(item)place(item.code)
    redraw(.55)
  }
  return {open,close,takeBack,gesture,outline,get active(){return !!root},get item(){return root&&current()?.item}}
}
