import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {guide} from '../guide.js'
import {suite,arrangeSuite} from '../scene/suite.js'
import {makeAssembly} from '../scene/assembly-geometry.js'
import {layoutFor} from '../scene/assemblies.js'
import {cameraFrame,projectFrame} from './assembly-camera.js'
import {esc,icon} from './shared.js'
import {studioLight} from './studio-light.js'
import './assembly.css'

const number=i=>String(i+1).padStart(2,'0')
const button=(id,ic,title,words='')=>`<button type="button" data-layer="${id}" title="${esc(title)}" aria-label="${esc(title)}">${icon(ic,17)}${words?`<span>${esc(words)}</span>`:''}</button>`
const within=(lo,v,hi)=>Math.max(lo,Math.min(v,hi))
const ease=t=>t*t*(3-2*t)
const ray=new T.Raycaster()

export function assembly(w,id,initial,redraw,openObject,chosen='',furnished=false,openOther,visit){
  const list=w.exhibits.get(id),item=initial||list?.[0]
  const layout=furnished?suite:layoutFor(id,item,list?.indexOf(item))
  if(w.study||!layout)return false
  const model=makeAssembly(furnished?w.scene:item,w.batchInfo,layout)
  if(furnished)arrangeSuite(model)
  const {parts,group,view}=model
  if(parts.length<2){model.dispose();return false}
  const camera=new T.OrthographicCamera()
  const scene=new T.Scene()
  scene.add(group)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  const grad=ctx.createRadialGradient(195,218,5,203,248,363)
  grad.addColorStop(0,'#435f6a')
  grad.addColorStop(1,'#0a1a25')
  ctx.fillStyle=grad
  ctx.fillRect(0,0,512,512)
  const bg=new T.CanvasTexture(canvas)
  bg.colorSpace=T.SRGBColorSpace
  scene.background=bg
  const dialog=document.createElement('dialog')
  const studio=studioLight(scene,dialog,redraw)
  dialog.id='assembly'
  dialog.dataset.exhibit=id
  dialog.dataset.mode=furnished?'suite':'exhibit'
  dialog.setAttribute('aria-label',guide[id].title+' assembly view')
  dialog.innerHTML=`<header>
    <div><small>MONETA &nbsp;/&nbsp; ${furnished?'FURNISHED CUTAWAY':'ASSEMBLY VIEW'}</small><h2>${furnished?'ScaleLab 6':esc(guide[id].title)}</h2></div>
    <div class="axTools">${id==='room'?button('switch','House',furnished?'Separate the architecture':'Include furniture and equipment',furnished?'Shell':'Furnished'):''}${button('home','Focus','Original view · 0')+button('names','MapPin','Number the parts · L')+button('clear','EyeOff','Hide controls · H')+button('close','X','Return to the room · Escape')}</div>
  </header>
  <div class="axStage" tabindex="0" role="application" aria-label="Drag to rotate. Scroll to zoom. Click a group to select it. Press F to focus.">
    <svg class="axGuides" aria-hidden="true">${parts.map(()=>'<line/>').join('')}</svg>
    ${parts.map((p,i)=>`<span class="axPin" data-spot="${p.key}">${number(i)}</span>`).join('')}
    <div class="axHover" hidden></div>
  </div>
  <aside class="axIndex">
    <div class="axIndexHeading"><small>VISIBLE GROUPS</small><div>
      ${button('undo','RotateCcw','Undo visibility change · Z')}
      ${button('all','Layers3','Show all groups','All')}
    </div></div>
    <div class="axList">${parts.map((p,i)=>`<div class="axRow" data-piece="${p.key}">
      <button type="button" data-layer="select-${i}"><i>${number(i)}</i><span>${esc(p.title)}</span></button>
      ${button('hide-'+i,'Eye','Hide '+p.title)}
    </div>`).join('')}</div>
    <section class="axNote">
      <div aria-live="polite"><strong></strong><p></p></div>
      <div class="axLinks">${button('focus','ScanLine','Focus on selection · F','Focus')+button('only','Box','Isolate selection · S','Isolate')+button('detail','Orbit','Rotate in 3D','3D view')}</div>
    </section>
  </aside>
  <footer>
    <div class="axRange"><label for="axAmount">Separation</label><input id="axAmount" type="range" min="0" max="100" step="1" value="0">
      <output for="axAmount"></output>${button('toggle','Layers','Bring together · Space','Together')}</div>
    <div class="axActions">${button('zoomOut','Minus','Zoom out · −')+button('zoomIn','Plus','Zoom in · +')+button('spin','RotateCcw','Auto rotate · R')}</div>
    <p>Drag to rotate · Scroll to zoom · ${furnished?'Click an object, then choose Visit':'Click a group to inspect'}</p>
  </footer>
  <p class="axCaution">Positions at opening. Spacing is illustrative. The room clock continues.</p>
  <button type="button" class="axRecover" data-layer="clear" hidden>${icon('Eye',16)} Show controls</button>`
  document.body.append(dialog)
  const q=s=>dialog.querySelector(s),el=k=>q('[data-layer="'+k+'"]')
  const stage=q('.axStage'),range=q('input'),read=q('output')
  const rows=[...dialog.querySelectorAll('.axRow')],pins=[...dialog.querySelectorAll('.axPin')],lines=[...dialog.querySelectorAll('.axGuides line')]
  const controls=new OrbitControls(camera,stage)
  controls.enablePan=false
  controls.rotateSpeed=.81
  controls.autoRotateSpeed=1.05
  controls.minZoom=.42
  controls.maxZoom=12
  const dir=view.clone(),unit=new T.Vector3(),uv=new T.Vector2()
  const colors=new Map(),orig=new Map()
  const cache=[]
  const fitCircle=new T.Box3()
  for(const p of parts){
    fitCircle.union(p.box)
    fitCircle.union(p.box.clone().translate(p.offset))
    p.group.traverse(o=>{
      if(!o.isMesh)return
      o.material=studio.material(o.material)
      orig.set(o,o.material)
    })
  }
  const distance=fitCircle.getSize(unit).length()*2.2
  let current=parts.find(p=>p.key===chosen||p.detail===chosen)||parts.find(p=>p.key==='optical')||parts[0],hover=null,lastTint
  let selectedTarget,hitTarget
  let amount=0,tween,showNames=false,focus=false,clear=false,disposed=false,down=null
  let dirty=true,frameBounds=null,interacted=!furnished
  const brief=matchMedia('(prefers-reduced-motion: reduce)').matches
  function tint(m){
    if(Array.isArray(m))return m.map(tint)
    if(!m.emissive||m.isShaderMaterial)return m
    if(!colors.has(m)){
      const c=m.clone()
      c.defines=m.defines
      c.onBeforeCompile=m.onBeforeCompile
      c.customProgramCacheKey=m.customProgramCacheKey
      c.emissive.add(new T.Color(.014,.112,.094))
      colors.set(m,c)
    }
    return colors.get(m)
  }
  function accent(){
    const part=clear||focus||visible().length===1?null:hover||(interacted?current:null)
    if(lastTint===part)return
    for(const p of parts){
      if(p!==part&&p!==lastTint)continue
      p.group.traverse(o=>{if(o.isMesh)o.material=p===part?tint(orig.get(o)):orig.get(o)})
    }
    lastTint=part
  }
  const visible=()=>parts.filter(p=>p.group.visible)
  const markDirty=()=>{dirty=true;redraw(.25)}
  const press=(name,value)=>el(name).setAttribute('aria-pressed',String(value))
  const screens=!furnished&&w.reviews?w.reviews.begin('assembly',close,dialog,q('.axTools')):null
  function update(){
    const shown=visible()
    if(!current.group.visible){current=shown[0];selectedTarget=null}
    if(hover&&!hover.group.visible)hover=null
    const single=shown.length===1
    dialog.dataset.selected=current.key
    dialog.dataset.visible=shown.length
    q('.axNote strong').textContent=current.title
    q('.axNote p').textContent=current.note
    for(const [i,p] of parts.entries()){
      const present=p.group.visible
      const b=el('hide-'+i)
      const title=(present?'Hide ':'Show ')+p.title
      rows[i].classList.toggle('isOff',!present)
      rows[i].classList.toggle('isSelected',p===current)
      press('select-'+i,current===p)
      b.setAttribute('aria-label',title);b.title=title
      b.disabled=single&&present
      b.innerHTML=icon(present?'Eye':'EyeOff',16)
    }
    el('only').querySelector('span').textContent=single?'Show all':'Isolate'
    el('only').title=single?'Restore all groups · S':'Isolate selection · S'
    el('only').setAttribute('aria-label',el('only').title)
    const hasDetail=current.detail&&w.details.some(d=>d.id===id&&d.which===list.indexOf(item)&&d.key===current.detail)
    screens?.select(id,list.indexOf(item),hasDetail?current.detail:'')
    el('detail').querySelector('span').textContent=hasDetail?'Part in 3D':'3D view'
    el('detail').title=hasDetail?'Rotate '+current.title:'Rotate entire exhibit'
    if(furnished){
      const target=selectedTarget?.userData.exhibitId
      el('detail').disabled=!target
      el('detail').title=target?'Visit '+guide[target].title:'Click a visible object first'
      el('detail').querySelector('span').textContent=target?'Visit':'Pick object'
      el('detail').querySelector('svg').outerHTML=icon('Footprints',16)
    }
    el('detail').setAttribute('aria-label',el('detail').title)
    el('all').disabled=shown.length===parts.length
    el('undo').disabled=!cache.length
    el('focus').querySelector('span').textContent=focus?'Fit all':'Focus'
    press('focus',focus);press('spin',controls.autoRotate)
    press('only',single);press('names',showNames)
    dialog.classList.toggle('axClear',clear)
    q('.axRecover').hidden=!clear
    q('.axHover').hidden=true
    frameBounds=null
    markDirty()
  }
  function spread(n){
    amount=within(0,n,1)
    model.separate(amount)
    range.value=String(Math.round(amount*100))
    read.textContent=range.value+'%'
    const closing=tween?tween.to===1:amount>=.5
    el('toggle').querySelector('span').textContent=closing?'Together':'Separate'
    el('toggle').title=closing?'Bring together · Space':'Separate · Space'
    el('toggle').setAttribute('aria-label',el('toggle').title)
    dialog.dataset.amount=range.value
    markDirty()
  }
  function animate(to){
    if(brief){tween=null;spread(to);return}
    tween={start:performance.now(),from:amount,to,ms:Math.max(230,Math.abs(amount-to)*940)}
    markDirty()
  }
  function home(){
    camera.zoom=1
    controls.target.set(0,0,0)
    camera.position.copy(view).multiplyScalar(distance)
    controls.autoRotate=false
    focus=false
    controls.update()
    update()
  }
  function choose(p,move=false,target=null){
    selectedTarget=target
    if(!p.group.visible)visibility(()=>{p.group.visible=true})
    current=p
    interacted=true
    hover=null
    if(focus)camera.zoom=1
    if(move)rows[parts.indexOf(p)].scrollIntoView({block:'nearest',inline:'nearest'})
    update()
  }
  function visibility(change){
    cache.push({list:parts.map(p=>p.group.visible),key:current.key})
    if(cache.length>40)cache.shift()
    change()
    hover=null;focus=false;camera.zoom=1
    update()
  }
  function showAll(){visibility(()=>{for(const p of parts)p.group.visible=true})}
  function undo(){
    if(!cache.length)return
    const prior=cache.pop()
    for(const [i,p] of parts.entries())p.group.visible=prior.list[i]
    current=parts.find(p=>p.key===prior.key)
    selectedTarget=null
    hover=null;focus=false;camera.zoom=1
    update()
  }
  function hide(p){
    if(p.group.visible&&visible().length<=1)return
    visibility(()=>{p.group.visible=!p.group.visible})
  }
  function zoom(factor){
    camera.zoom=within(controls.minZoom,camera.zoom*factor,controls.maxZoom)
    markDirty()
  }
  function orbit(x,y){
    const sph=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target))
    sph.theta+=x;sph.phi+=y;sph.makeSafe()
    camera.position.setFromSpherical(sph).add(controls.target)
    controls.update()
    markDirty()
  }
  function doAction(cmd){
    const [op,n]=cmd.split('-')
    switch(op){
      case 'home':return home()
      case 'switch':close();return openOther?.()
      case 'close':return close()
      case 'only':
        if(visible().length===1)return showAll()
        return visibility(()=>{for(const p of parts)p.group.visible=p===current})
      case 'focus':focus=!focus;camera.zoom=1;break
      case 'detail':
        if(furnished){
          if(!selectedTarget)return
          close()
          return visit?.(selectedTarget.userData.exhibitId,selectedTarget)
        }
        close()
        return openObject(current.detail)
      case 'toggle':return animate(tween?1-tween.to:amount>=.5?0:1)
      case 'all':return showAll()
      case 'select':return choose(parts[+n])
      case 'hide':return hide(parts[+n])
      case 'undo':return undo()
      case 'spin':controls.autoRotate=!controls.autoRotate;break
      case 'names':showNames=!showNames;break
      case 'zoomIn':return zoom(1.25)
      case 'zoomOut':return zoom(.8)
      case 'clear':clear=!clear;hover=null;break
      default:return
    }
    update()
  }
  function pick(e){
    const x=e.clientX,y=e.clientY
    uv.set(x/innerWidth*2-1,1-y/innerHeight*2)
    ray.setFromCamera(uv,camera)
    const hits=ray.intersectObjects(visible().map(p=>p.group),true)
    const shown=hits.find(h=>h.object.visible)
    hitTarget=shown&&(shown.object.userData.owner||shown.object.userData.owners?.[shown.instanceId])
    return shown&&parts.find(p=>p.group===shown.object.parent)
  }
  // The pad shares the same orbit, zoom limits and hit testing as the stage.
  dialog.padStage={
    turn(dx,dy,z){if(dx||dy)orbit(dx,dy);if(z)zoom(Math.exp(-z))},
    point(clientX,clientY){
      const p=pick({clientX,clientY})
      if(p)choose(p,true,hitTarget)
    },
    cycle(delta){
      choose(parts[(parts.indexOf(current)+delta+parts.length)%parts.length],true)
    }
  }
  controls.addEventListener('change',markDirty)
  stage.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};hover=null;q('.axHover').hidden=true;redraw(.2)})
  stage.addEventListener('pointerup',e=>{
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5){
      const p=pick(e)
      if(p)choose(p,true,hitTarget)
    }
    down=null
  })
  stage.addEventListener('pointercancel',()=>down=null)
  function clearHover(){dirty=true;hover=null;q('.axHover').hidden=true;stage.classList.remove('axPoint');redraw(.15)}
  stage.addEventListener('pointerleave',clearHover)
  stage.addEventListener('pointermove',e=>{
    if(clear||e.buttons||!frameBounds||e.pointerType!=='mouse')return
    dirty=true
    const p=pick(e)
    if(!p){if(hover)clearHover();return}
    if(hover!==p){hover=p;redraw(.15)}
    stage.classList.add('axPoint')
    const tip=q('.axHover')
    tip.hidden=false
    tip.textContent=furnished&&hitTarget?guide[hitTarget.userData.exhibitId].title:p.title
    const left=within(0,e.clientX-frameBounds.left+17,frameBounds.width-tip.offsetWidth)
    tip.style.transform=`translate(${left}px,${Math.max(0,e.clientY-frameBounds.top-34)}px)`
  })
  q('.axList').addEventListener('pointerover',e=>{
    const row=e.target.closest('.axRow')
    if(!row)return
    const p=parts[rows.indexOf(row)]
    if(!p||!p.group.visible)return clearHover()
    hover=p
    markDirty()
  })
  q('.axList').addEventListener('pointerleave',clearHover)
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button[data-layer]')
    if(b)doAction(b.dataset.layer)
  })
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
  dialog.addEventListener('close',close)
  dialog.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target===range&&['ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Home','End'].includes(e.key))return
    const key=e.key.toLowerCase(),n=Number.parseInt(key,10)
    if(key===' '&&e.target.closest('button'))return
    if(n>=1&&n<=parts.length){choose(parts[n-1],true);e.preventDefault();return}
    const cmd={' ':'toggle',h:'clear',l:'names',r:'spin',z:'undo',f:'focus',s:'only','0':'home',home:'home',delete:'hide-'+parts.indexOf(current),backspace:'hide-'+parts.indexOf(current),'+':'zoomIn','=':'zoomIn','-':'zoomOut'}[key]
    if(cmd){doAction(cmd);e.preventDefault();return}
    if(key==='arrowleft'||key==='arrowright'){orbit(key==='arrowleft'?-.14:.14,0);e.preventDefault()}
    if(key==='arrowup'||key==='arrowdown'){orbit(0,key==='arrowup'?-.14:.14);e.preventDefault()}
  })
  range.addEventListener('input',()=>{tween=null;spread(+range.value/100)})
  const resize=new ResizeObserver(()=>{frameBounds=null;markDirty()})
  resize.observe(stage)
  function pin(x){
    unit.copy(x).project(camera)
    return [(unit.x+1)*innerWidth/2-frameBounds.left,(1-unit.y)*innerHeight/2-frameBounds.top]
  }
  const center=new T.Vector3()
  function labels(){
    const W=frameBounds.width,H=frameBounds.height
    for(const [i,p] of parts.entries()){
      const hot=p===(hover||current)
      const show=!clear&&p.group.visible&&(showNames||hot&&(!furnished||hover||amount>.2))&&!focus&&visible().length>1
      const [x,y]=pin(center.copy(p.center).add(p.group.position))
      const outside=x<0||y<0||x>W||y>H
      pins[i].hidden=!show||outside
      pins[i].classList.toggle('axActive',hot)
      pins[i].style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`
      const line=lines[i]
      line.style.display=show&&amount>.03?'':'none'
      if(!show)continue
      const [ax,ay]=pin(p.center)
      line.setAttribute('x1',ax);line.setAttribute('x2',x)
      line.setAttribute('y1',ay);line.setAttribute('y2',y)
    }
  }
  function render(dt){
    if(disposed)return
    if(tween){
      const {start,ms,from,to}=tween
      const u=within(0,(performance.now()-start)/ms,1)
      if(u>=1)tween=null
      spread(from+(to-from)*ease(u))
    }
    controls.update(dt)
    if(controls.autoRotate)redraw(.2)
    if(dirty||controls.autoRotate){
      frameBounds||=stage.getBoundingClientRect()
      dir.subVectors(camera.position,controls.target).normalize()
      const frame=cameraFrame(parts,dir,frameBounds.width,frameBounds.height,focus?current:null)
      if(frame){
        controls.target.copy(frame.target)
        projectFrame(camera,dir,frame,frameBounds,innerWidth,innerHeight,distance)
      }
      labels()
      dirty=false
    }
    accent()
    studio.render(w.renderer,scene,camera)
  }
  function close(){
    if(disposed)return
    disposed=true
    screens?.release()
    resize.disconnect()
    controls.dispose()
    bg.dispose()
    studio.dispose()
    for(const m of colors.values())m.dispose()
    model.dispose()
    scene.clear()
    w.study=null
    dialog.close()
    dialog.remove()
    document.body.classList.remove('studying')
    redraw(.7)
  }
  document.body.classList.add('studying')
  dialog.showModal()
  w.study=render
  home()
  spread(0)
  if(!furnished)animate(1)
  stage.focus({preventScroll:true})
  return true
}
