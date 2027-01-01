import {Color} from 'three'
import {alignCamera} from './alignment-camera.js'
import {icon} from './shared.js'
import {fits} from './fits.js'
import './alignment-view.css'

const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
const button=(key,title,symbol,label='')=>`<button type="button" data-fit="${key}" title="${title}" aria-label="${title}">${symbol?icon(symbol,17):''}${label?`<span>${label}</span>`:''}</button>`

// The study's Three.js scene renders directly behind a registered full-frame
// photograph. The photo and camera share the same box, also at fractional DPR.
export function alignmentView({dialog,scene,renderer,draw,redraw,resizeStudy,source,setPhoto}){
  const root=document.createElement('section')
  root.id='matchPhoto'
  root.hidden=true
  root.tabIndex=-1
  root.setAttribute('aria-label','Photograph and model overlay')
  root.innerHTML=`<div class="matchArt">
    <div class="matchPaper"><div class="matchOriginal"></div></div>
    <div class="matchLine" aria-hidden="true"><i>${icon('ChevronLeft',15)}${icon('ChevronRight',15)}</i></div>
    <div class="matchMessage" role="status">Opening the photograph…</div>
  </div>
  <div class="matchBar">
    <div class="matchTags"><span>Photo</span><span>Model</span></div>
    <div>${button('minus','Zoom out','Minus')}${button('home','Reset zoom and position','Focus','100%')}${button('plus','Zoom in','Plus')}</div>
  </div>
  <div class="matchCard">
    <header><span>${icon('Layers',17)} Photo overlay</span>${button('exit','Back to object view','X')}</header>
    <div class="matchDescription">
      <small></small>
      <div role="heading" aria-level="2"></div>
      <p class="matchNote"></p>
    </div>
    <div class="matchAdjust">
      <div class="matchModes">${button('wipe','Wipe between the photo and model','','Wipe')}${button('blend','Lay the photo over the model','','Blend')}</div>
      <input type="range" min="0" max="100" step="1" value="50" aria-label="Photograph coverage">
      <div class="matchQuick">${button('photo','Show only the photograph','','Photo')}${button('half','Show half of each','','Half')}${button('model','Show only the model','','Model')}</div>
    </div>
    <div class="matchFooter">
      <div class="matchPages">${button('prev','Previous matched view','ChevronLeft')}<span></span>${button('next','Next matched view','ChevronRight')}</div>
      <p>Drag the divider or use the slider. Scroll or pinch to zoom, then drag the image to pan.</p>
      <p>Camera and light are estimates. Doors, caps and readouts follow the room. Their positions can differ from the photo.</p>
      <a target="_blank" rel="noopener noreferrer">Open original ${icon('ArrowUpRight',15)}</a>
    </div>
  </div>`
  dialog.append(root)
  const q=s=>root.querySelector(s),btn=v=>q('[data-fit="'+v+'"]')
  const trigger=dialog.querySelector('[data-do="overlay"]')
  const art=q('.matchArt'),paper=q('.matchPaper'),original=q('.matchOriginal'),slider=q('input'),line=q('.matchLine')
  let rows=[],active=false,closed=false,pose,cam,returnState,ax=0,ay=0,zoom=1,visible,frame,idx=0,mode='wipe',serial=0
  let drag=null
  const touches=new Map()
  function refresh(){
    if(active||closed)return
    const {id,index,part,photos,photoIndex}=source()
    rows=photos.map((ref,i)=>{
      const fit=fits.find(f=>f.id===id&&f.which===index&&(f.part||'')===(part||'')&&f.ref===ref.id)
      return fit?{fit,ref,i}:null
    }).filter(Boolean)
    trigger.hidden=!rows.length
    idx=Math.max(0,rows.findIndex(r=>r.i===photoIndex))
    const current=rows[idx]?.i===photoIndex
    trigger.querySelector('span').textContent=current?'Overlay':'Matched view'
    trigger.title=current?'Align this photograph with the model':'Compare this model with a different photograph'
    trigger.setAttribute('aria-label',trigger.title)
  }
  function show(v=+slider.value){
    slider.value=String(clamp(Math.round(v),0,100))
    const pct=+slider.value
    slider.setAttribute('aria-valuetext',pct+' percent photo, '+(100-pct)+' percent model')
    root.dataset.mode=mode
    root.dataset.percent=pct
    btn('wipe').setAttribute('aria-pressed',String(mode==='wipe'))
    btn('blend').setAttribute('aria-pressed',String(mode==='blend'))
    for(const [key,value] of [['photo',100],['half',50],['model',0]])btn(key).setAttribute('aria-pressed',String(value===pct))
    original.style.opacity=mode==='blend'?String(pct/100):'1'
    if(!frame)return
    const x=visible.x+visible.w*pct/100
    original.style.clipPath=mode==='wipe'?'inset(0 '+(pct===0?100:pct===100?0:(frame.x+frame.w-x)/frame.w*100)+'% 0 0)':'none'
    line.hidden=mode!=='wipe'||pct===0||pct===100
    if(!line.hidden){
      Object.assign(line.style,{left:x+'px',top:visible.y+'px',height:visible.h+'px'})
    }
  }
  function layout(){
    if(!active||!pose)return
    const {fit,ratio}=pose
    const r=art.getBoundingClientRect(),width=Math.max(1,r.width),height=Math.max(1,r.height)
    const w=zoom*Math.min(width,height*ratio),h=w/ratio
    const clampPan=(v,full,dim)=>clamp(v,-Math.max(0,full-dim)*.5,Math.max(0,full-dim)*.5)
    ax=clampPan(ax,w,width)
    ay=clampPan(ay,h,height)
    const x=(width-w)*.5+ax,y=(height-h)*.5+ay
    frame={x,y,w,h}
    visible={x:Math.max(0,x),y:Math.max(0,y),w:Math.min(width,w),h:Math.min(height,h)}
    Object.assign(paper.style,{width:w+'px',height:h+'px',left:x+'px',top:y+'px'})
    cam=alignCamera(fit,w,h)
    const canvas=renderer.domElement.getBoundingClientRect()
    cam.setViewOffset(w,h,(.5-fit.cx)*w-(r.x+x-canvas.x),(.5-fit.cy)*h-(r.y+y-canvas.y),canvas.width,canvas.height)
    btn('home').querySelector('span').textContent=Math.round(zoom*100)+'%'
    btn('plus').disabled=zoom>=8
    btn('minus').disabled=zoom<=1
    art.classList.toggle('zoomed',zoom>1)
    show()
    redraw(.18)
  }
  const resize=new ResizeObserver(layout)
  function view(index){
    const row=rows[idx=(index+rows.length)%rows.length],{ref,fit}=row
    const token=++serial
    stopDrag()
    zoom=1;ax=ay=0
    pose=cam=frame=null
    art.classList.remove('hasImage')
    original.replaceChildren()
    const msg=q('.matchMessage')
    msg.textContent='Opening the photograph…'
    root.dataset.source=ref.id
    q('.matchDescription small').textContent=ref.publisher
    q('.matchDescription [role=heading]').textContent=ref.title
    q('.matchNote').textContent=fit.note
    q('.matchPages').hidden=rows.length===1
    q('.matchPages span').textContent=(idx+1)+' / '+rows.length
    q('a').href=ref.href
    show(50)
    const img=new Image()
    img.alt=ref.alt
    img.draggable=false
    img.onload=()=>{
      if(!active||token!==serial)return
      original.replaceChildren(img)
      pose={fit,ratio:img.naturalWidth/img.naturalHeight}
      art.classList.add('hasImage')
      layout()
    }
    img.onerror=()=>{
      if(active&&token===serial)msg.textContent='The local photograph could not be opened.'
    }
    img.src=ref.src
  }
  function enter(){
    if(!rows.length||active||closed)return
    active=true
    const {grid,controls}=source()
    returnState={background:scene.background,grid:grid.visible,enabled:controls.enabled,spin:controls.autoRotate}
    controls.enabled=false
    controls.autoRotate=false
    grid.visible=false
    scene.background=new Color(0xffffff)
    dialog.classList.add('isAligned')
    root.hidden=false
    mode='wipe'
    view(idx)
    resize.observe(art)
    slider.focus({preventScroll:true})
  }
  function leave(){
    if(!active)return
    const {grid,controls}=source()
    active=false
    ++serial
    resize.disconnect()
    stopDrag()
    pose=cam=frame=null
    original.replaceChildren()
    controls.enabled=returnState.enabled
    controls.autoRotate=returnState.spin
    scene.background=returnState.background
    grid.visible=returnState.grid
    dialog.classList.remove('isAligned')
    root.hidden=true
    if(closed)return
    setPhoto(rows[idx].i)
    resizeStudy()
    trigger.focus({preventScroll:true})
    redraw(.2)
  }
  function magnify(target,point,to=point){
    const before=zoom
    zoom=clamp(target,1,8)
    if(point){
      const r=art.getBoundingClientRect(),x=r.left+r.width*.5,y=r.top+r.height*.5
      ax=to.x-x-(point.x-x-ax)*zoom/before
      ay=to.y-y-(point.y-y-ay)*zoom/before
    }else{
      ax*=zoom/before
      ay*=zoom/before
    }
    layout()
  }
  slider.addEventListener('input',()=>show())
  const commands={
    plus:()=>magnify(zoom*Math.SQRT2),minus:()=>magnify(zoom/Math.SQRT2),home:()=>magnify(1),
    exit:leave,photo:()=>show(100),half:()=>show(50),model:()=>show(0),
    prev:()=>view(idx-1),next:()=>view(idx+1),
    blend:()=>{mode='blend';show()},wipe:()=>{mode='wipe';show()}
  }
  root.addEventListener('click',e=>{
    e.stopPropagation()
    const key=e.target.closest('button')?.dataset.fit
    if(key)commands[key]?.()
  })
  root.addEventListener('keydown',e=>{
    e.stopPropagation()
    const key=e.key
    if(e.ctrlKey||e.metaKey||e.altKey)return
    const cmd={Escape:'exit','0':'home','+':'plus','=':'plus','-':'minus','[':'prev',']':'next',b:'blend',w:'wipe'}[key]
    if(cmd){
      e.preventDefault()
      if(!e.repeat||cmd==='plus'||cmd==='minus')commands[cmd]()
    }else if(key==='ArrowLeft'||key==='ArrowRight'){
      e.preventDefault()
      show(+slider.value+(key==='ArrowLeft'?-1:1)*(e.shiftKey?10:1))
    }
  })
  function stopDrag(){
    for(const id of touches.keys())if(art.hasPointerCapture(id))art.releasePointerCapture(id)
    touches.clear()
    drag=null
  }
  const lineTo=x=>show((x-art.getBoundingClientRect().x-visible.x)*100/visible.w)
  const pinch=()=>{
    const [a,b]=[...touches.values()]
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  art.addEventListener('pointerdown',e=>{
    if(!frame||e.button!==0||touches.size>=2)return
    e.preventDefault()
    if(!e.padInput)art.setPointerCapture(e.pointerId)
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(touches.size===2){drag={pinch:pinch()};return}
    const divider=mode==='wipe'&&(zoom<=1||line.contains(e.target)||e.shiftKey)
    drag={divider,x:e.clientX,y:e.clientY,ax,ay}
    if(divider)lineTo(e.clientX)
  })
  art.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId)||!drag)return
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(drag.pinch){
      if(touches.size!==2)return
      const next=pinch()
      magnify(zoom*next.d/drag.pinch.d,drag.pinch,next)
      drag.pinch=next
    }else if(drag.divider)lineTo(e.clientX)
    else if(zoom>1){ax=drag.ax+e.clientX-drag.x;ay=drag.ay+e.clientY-drag.y;layout()}
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture'])art.addEventListener(type,e=>{
    touches.delete(e.pointerId)
    if(!touches.size)drag=null
  })
  art.addEventListener('wheel',e=>{
    e.preventDefault()
    magnify(zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode===1?18:1),-120,120)*.0028),{x:e.clientX,y:e.clientY})
  },{passive:false})
  return {
    enter,refresh,escape:leave,get active(){return active},
    render(){if(cam)draw(renderer,scene,cam,pose.fit)},
    dispose(){closed=true;leave();resize.disconnect();root.remove()}
  }
}
