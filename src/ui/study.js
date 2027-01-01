import * as T from 'three'
import {studyFrame} from './drawing-model.js'
import {layoutFor} from '../scene/assemblies.js'
import {studioLight} from './studio-light.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {guide} from '../guide.js'
import {equipment,plainName} from '../products.js'
import {landmarks} from './parts.js'
import {hasModelPhotos,modelPhotos,studyScale} from './model-photos.js'
import {icon,esc,btn} from './shared.js'
import './study.css'
import {lifeSize} from './life-size.js'
import {alignmentView} from './alignment-view.js'

const V=(...a)=>new T.Vector3(...a)
const hit=new T.Raycaster()
const avoid=/^(Contact shadow|Display lead|Power lead|Signal lead|Cable (jacket|loom))/
const hud=(action,ic,title)=>btn(action,ic,title,'tool',18)
const dimensions=(span)=>span<1?(span*1000).toFixed(0)+' mm':span.toFixed(2)+' m'

/** Geometry, transforms and readouts always come from the room. A second
 * camera uses the same WebGL renderer with an uncluttered studio surround. */
export function study(w,id,initial,action,redraw,select,openRef='',openPart='',openAssembly,openDrawing,peer=null){
  const card=guide[id],items=w.exhibits.get(id)
  if(!items?.length||!landmarks[id]||w.study)return
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.001,80)
  const texture=document.createElement('canvas')
  texture.width=texture.height=512
  const brush=texture.getContext('2d')
  const grad=brush.createRadialGradient(208,209,0,221,238,371)
  grad.addColorStop(0,'#42606d')
  grad.addColorStop(1,'#0a1a25')
  brush.fillStyle=grad
  brush.fillRect(0,0,512,512)
  const backdrop=new T.CanvasTexture(texture)
  backdrop.colorSpace=T.SRGBColorSpace
  scene.background=backdrop
  const dialog=document.createElement('dialog')
  const studio=studioLight(scene,dialog,redraw)
  dialog.id='study'
  dialog.setAttribute('aria-label','Inspect '+card.title)
  dialog.innerHTML=`<div class="turntable" tabindex="0" aria-label="Drag to rotate. Scroll to zoom. Arrow keys rotate."></div>
  <div class="objectTitle"><small>MONETA &nbsp;/&nbsp; OBJECT VIEW</small><h2>${esc(card.title)}</h2><p></p></div>
  <div class="groundScale"></div>
  <div class="studyTools">
    <button class="compareToggle" data-do="compare" aria-pressed="false" aria-controls="studyReference" title="Compare with a real reference" hidden>${icon('GalleryHorizontalEnd',17)}<span>Compare</span></button>
    ${hud('close','X','Return to room')}
  </div>
  <div class="studySide">
    <figure id="studyReference" aria-label="External product reference" hidden>
      <button class="photoMain" data-do="enlarge" aria-label="Enlarge reference" aria-haspopup="dialog">
        <span class="photoArt"></span><i>${icon('Maximize',16)}</i>
      </button>
      <button class="fitTrigger" data-do="overlay" aria-controls="matchPhoto" hidden>${icon('Layers',16)}<span>Overlay</span></button>
      <div class="photoNav">
        ${hud('earlier','ChevronLeft','Previous reference')}
        <span></span>
        ${hud('later','ChevronRight','Next reference')}
      </div>
      <figcaption class="photoCaption" aria-live="polite">
        <div class="photoHeading"><div><small></small><h3></h3></div>
          <a target="_blank" rel="noopener noreferrer" class="photoOpen"></a>
        </div>
        <p class="photoNote"></p>
        <p class="photoAccuracy">${icon('Ruler',15)}<span></span></p>
      </figcaption>
    </figure>
    <div class="studyText"></div>
  </div>
  <div class="studyBar">
    ${hud('turn','RotateCcw','Auto rotate')}${hud('reset','Focus','Fit object')}
    ${hud('plus','Plus','Zoom in')}${hud('minus','Minus','Zoom out')}
    ${hud('grid','Layers','Show or hide grid')}
    <button type="button" class="tool metricButton" data-do="actual" aria-label="View model at life size" title="Life size · 1:1">1:1</button>
    <span>Drag to rotate · Scroll to zoom</span>
  </div>
  <div class="locator" aria-hidden="true"><i></i></div>
  <dialog class="photoLoupe" aria-label="Enlarged reference">
    <header>
      <div><small></small><h3></h3></div>
      <a target="_blank" rel="noopener noreferrer" class="photoOpen"></a>
      ${hud('shrink','X','Return to comparison')}
    </header>
    <div class="photoFull"></div>
    <footer>${hud('earlier','ChevronLeft','Previous reference')}<span></span>${hud('later','ChevronRight','Next reference')}</footer>
  </dialog>`
  document.body.append(dialog)
  const find=s=>dialog.querySelector(s)
  const screens=w.reviews?.begin('studio',close,dialog,find('.studyTools'),back)
  if(peer){
    dialog.classList.add('prLeft')
    find('.studyTools').insertAdjacentHTML('afterbegin',`<button type="button" class="prExchange" data-do="exchange">${icon('GalleryHorizontalEnd',17)}<span>Move to center</span></button>`)
  }
  const stage=find('.turntable')
  const controls=new OrbitControls(camera,stage)
  controls.enablePan=false
  controls.rotateSpeed=.75
  controls.zoomSpeed=1.1
  controls.autoRotateSpeed=1.35
  controls.addEventListener('change',()=>redraw(.25))
  const track=new T.Group()
  scene.add(track)
  let index=Math.max(0,items.indexOf(initial)),object,extent,scale,grid,parts=[],part=-1,clones=[],disposed=false
  const choices=(w.details||[]).filter(row=>row.id===id)
  let detail,itemParts=[],product
  const subtitle=()=>detail?.title||({room:'Room shell · roof removed'}[id])||object.name.replaceAll('  /  ',' · ').replace('•','·')
  const component=()=>/^(Stock cartons|Mobile instrument pedestal)/.test(object.name)
  const scaleNote=()=>detail?(product?.dimension||'The measurements below describe the visible model. The exact dimensions of this part are unknown.'):
    component()?'These additional furnishings are illustrative.':studyScale(id,object,card)
  const inv=new T.Matrix4(),center=V(),rayCenter=V(),framing=V(),workBox=new T.Box3()
  const pair=find('#studyReference'), toggle=find('.compareToggle'), loupe=find('.photoLoupe')
  const preview=pair.querySelector('.photoMain')
  for(const [command,key,arrow] of [['earlier','[','ArrowLeft'],['later',']','ArrowRight']]){
    const selector='[data-do="'+command+'"]'
    const button=pair.querySelector(selector)
    button.setAttribute('aria-keyshortcuts',key)
    button.title+=' ('+key+')'
    loupe.querySelector(selector).setAttribute('aria-keyshortcuts',arrow)
  }
  const sourceLife=new AbortController()
  let comparison=false,sourceIndex,photos=[],photoIndex=0,fittedDistance
  const pairSize=new ResizeObserver(()=>{if(comparison&&!disposed)fit(true)})
  pairSize.observe(preview)

  function setPhoto(where=0){
    photoIndex=(where+photos.length)%photos.length
    const ref=photos[photoIndex]
    if(!ref)return
    if(comparison)screens?.reference(ref.id)
    const credit=ref.kind+' · '+ref.publisher
    const number=(photoIndex+1)+' / '+photos.length
    for(const panel of [pair,loupe]){
      panel.querySelector('small').textContent=credit
      panel.querySelector('h3').textContent=ref.title
      const link=panel.querySelector('a')
      link.href=ref.href
      link.innerHTML=(ref.pdf?'Open PDF':'Open file')+icon('ArrowUpRight',15)
      link.setAttribute('aria-label','Open local '+(ref.pdf?'PDF':'image')+' in a new tab')
      panel.querySelectorAll('[data-do="earlier"],[data-do="later"]').forEach(b=>b.hidden=photos.length===1)
    }
    const nav=pair.querySelector('.photoNav')
    nav.querySelector('span').textContent=photos.length>1?number:'Reference'
    loupe.querySelector('footer span').textContent=photos.length>1?number:ref.publisher
    pair.querySelector('.photoNote').textContent=ref.caption
    pair.querySelector('.photoAccuracy span').textContent=scaleNote()
    const img=document.createElement('img')
    img.alt=ref.alt
    img.draggable=false
    img.src=ref.src
    const art=preview.querySelector('.photoArt')
    const cropFrame=document.createElement('span')
    cropFrame.className='photoClip'
    if(ref.crop){
      const [x,y,w,h,iw,ih]=ref.crop
      cropFrame.style.setProperty('--photo-ratio',w/h)
      cropFrame.classList.add('isDetail')
      Object.assign(img.style,{left:-x/w*100+'%',top:-y/h*100+'%',width:iw/w*100+'%',height:ih/h*100+'%'})
    }
    cropFrame.append(img)
    art.replaceChildren(cropFrame)
    aligned.refresh()
    pair.dataset.source=ref.id
    loupe.dataset.source=ref.id
    preview.setAttribute('aria-label','Enlarge reference · '+ref.title)
    const full=document.createElement('img')
    full.alt=ref.alt
    full.src=ref.src
    loupe.querySelector('.photoFull').replaceChildren(full)
    for(const item of [img,full]){
      item.addEventListener('error',()=>{
        if(!item.isConnected)return
        const msg=document.createElement('span')
        msg.className='photoError'
        msg.textContent='Preview unavailable. Open the local file.'
        ;(item===img?art:loupe.querySelector('.photoFull')).replaceChildren(msg)
      },{once:true})
    }
    redraw(.18)
  }
  function showComparison(enabled){
    comparison=Boolean(enabled&&photos.length)
    dialog.classList.toggle('comparing',comparison)
    toggle.setAttribute('aria-pressed',String(comparison))
    toggle.title=comparison?'Hide the reference':'Compare with a real reference'
    pair.hidden=!comparison
    if(comparison)setPhoto(photoIndex)
    else screens?.reference('')
    fit(true)
  }
  function matchPhotos(){
    photos=modelPhotos(id,object,sourceIndex,detail)
    photoIndex=0
    toggle.hidden=!photos.length
    dialog.classList.toggle('canCompare',photos.length>0)
    if(comparison)showComparison(photos.length>0)
  }
  if(hasModelPhotos(id)||choices.length)fetch('/api/sources',{signal:sourceLife.signal})
    .then(r=>r.ok?r.json():[])
    .then(records=>{
      if(disposed||!Array.isArray(records))return
      sourceIndex=new Map(records.map(row=>[row.id,row]))
      matchPhotos()
      const target=openRef&&photos.findIndex(r=>r.id===openRef)
      if(openRef&&target>=0&&items[index]===initial&&!life.active&&(detail?.key||'')===openPart){photoIndex=target;showComparison(true);aligned.enter()}
    })
    .catch(()=>{ /* The 3D study still works if no local archive is available. */ })

  function copyTransforms(){
    object.updateWorldMatrix(true,true)
    // Strip placement and orientation, preserving the model’s actual scale.
    studyFrame(object,inv)
    for(const [src,copy] of clones){
      copy.matrix.multiplyMatrices(inv,src.matrixWorld)
      copy.material=studio.material(src.material)
      copy.visible=true
      for(let node=src;node&&node!==object;node=node.parent)if(!node.visible){copy.visible=false;break}
      copy.matrixWorldNeedsUpdate=true
    }
    track.updateMatrixWorld(true)
  }
  const life=lifeSize({dialog,scene,renderer:w.renderer,draw:studio.render,redraw,resizeStudy:()=>fit(true),source:()=>({
    controls,grid,span:scale,bounds:framing,title:subtitle(),
    pieces:parts[part]?.pieces,label:parts[part]?.label,
    initial:id==='arm'?parts.find(p=>p.name==='hand'):null
  })})
  const aligned=alignmentView({dialog,scene,renderer:w.renderer,draw:studio.render,redraw,resizeStudy:()=>fit(true),setPhoto,
    source:()=>({id,index,part:detail?.key,object,grid,controls,photos,photoIndex})})
  function release(){
    if(grid){scene.remove(grid);grid.dispose()}
    for(const [,copy] of clones)if(copy.isInstancedMesh)copy.dispose()
    track.clear()
    clones=[]
  }
  function chooseItem(i,wanted=''){
    release()
    index=(i+items.length)%items.length
    const owner=items[index]
    itemParts=choices.filter(row=>row.which===index)
    detail=itemParts.find(row=>row.key===wanted)
    object=detail?.node||owner
    product=detail&&equipment.find(r=>r.key===detail.key)
    dialog.dataset.part=detail?.key||'whole'
    dialog.dataset.which=index
    select(owner)
    track.position.set(0,0,0)
    function add(obj){
      if(!detail&&id==='room'&&obj.name==='Suspended ceiling')return
      if(obj.userData.shadowCard||avoid.test(obj.name))return
      if(obj.isMesh||obj.isLine||obj.isPoints){
        const copy=obj.clone(false)
        copy.matrixAutoUpdate=false
        copy.castShadow=copy.receiveShadow=false
        copy.frustumCulled=false
        clones.push([obj,copy])
        track.add(copy)
      }
      for(const child of obj.children)add(child)
    }
    add(object)
    copyTransforms()
    workBox.makeEmpty()
    // Three's precise Box3 path still uses a conservative box for instances.
    // In particular, rotating a caster's box made the stool look 9.55 mm
    // wider in the opening dimensions than its visible vertices.
    const element=new T.Matrix4(),point=V()
    for(const [,c] of clones)if(c.visible){
      if(!c.isInstancedMesh){workBox.expandByObject(c,true);continue}
      const vertices=c.geometry.getAttribute('position')
      for(let j=0;j<c.count;j++){
        c.getMatrixAt(j,element)
        element.premultiply(c.matrixWorld)
        for(let k=0;k<vertices.count;k++)workBox.expandByPoint(point.fromBufferAttribute(vertices,k).applyMatrix4(element))
      }
    }
    if(workBox.isEmpty())return close()
    workBox.getCenter(center)
    extent=workBox.getSize(V())
    screens?.select(id,index,detail?.key||'',{W:extent.x*1000,D:extent.z*1000,H:extent.y*1000})
    framing.copy(extent)
    // The open temples extend behind the bridge while the pose changes.
    // Keep the main lens steady within the same frame throughout.
    if(id==='ppe'&&detail?.key==='rush'){
      const box=new T.Box3(V(-.07487,-.02351,-.13702),V(.07487,.02205,.01846))
      workBox.union(box)
      workBox.getCenter(center)
      workBox.getSize(framing)
    }
    // Keep room for the cap split view without changing the displayed
    // measurements. An already-open cap is included in the opening bounds.
    const spare=Math.max(0,(object.userData.openTravel||0)-(object.userData.openOffset||0))
    center.y+=spare/2
    framing.y+=spare
    track.position.copy(center).negate()
    track.updateMatrixWorld(true)
    scale=Math.max(framing.x,framing.y,framing.z)
    const gridStep=[.005,.01,.02,.05,.1,.2,.5,1].find(v=>v>=scale/15)||1
    grid=new T.GridHelper(gridStep*46,46,0xb2e9fc,0x93d8f4)
    grid.material.opacity=.135
    grid.material.transparent=true
    grid.material.depthWrite=false
    grid.position.y=-framing.y/2-.003*scale
    scene.add(grid)
    find('.groundScale').textContent=dimensions(gridStep)+' grid'
    grid.visible=!(detail?.view?.[1]<0)
    find('.groundScale').hidden=!grid.visible
    find('.objectTitle p').textContent=subtitle()
    parts=(detail?[]:landmarks[id]||[]).map(([name,label,note])=>{
      const a=object.getObjectByName(name)
      if(!a)return null
      const children=[]
      a.traverse(node=>children.push(node))
      const pieces=clones.filter(([o])=>children.includes(o)).map(([o,c])=>c)
      return pieces.length?{name,label,note,pieces}:null
    }).filter(Boolean)
    part=-1
    populate()
    matchPhotos()
    fit()
    redraw(.6)
  }
  function populate(){
    const actions=detail||component()?[]:w.actions.get(id)||[]
    const drawer=find('.studyText')
    const options=itemParts.length?`<div class="detailPick">
      <label for="studyPart">Inspect a part</label>
      <div>${hud('preceding','ChevronLeft','Previous part [')}
        <select id="studyPart" aria-label="Inspect a part">
          <option value="">Entire exhibit</option>
          ${itemParts.map(row=>`<option value="${esc(row.key)}" ${row===detail?'selected':''}>${esc(row.title)}</option>`).join('')}
        </select>
        ${hud('following','ChevronRight','Next part ]')}
      </div>
    </div>`:''
    drawer.scrollTop=0
    drawer.innerHTML=`<div class="objectPages">
      <small>${items.length===1?'EXHIBIT':'OBJECT '+(index+1)+' / '+items.length}</small>
      ${items.length>1?hud('back','ChevronLeft','Previous object')+hud('next','ChevronRight','Next object'):''}
      </div>
      ${openAssembly&&layoutFor(id,items[index],index)?`<button data-do="assembly" class="axView">${icon('Layers3',16)} Assembly view ${icon('ChevronRight',15)}</button>`:''}
      ${openDrawing?`<button data-do="drawing" class="axView">${icon('PencilRuler',16)} Object drawing ${icon('ChevronRight',15)}</button>`:''}
      ${options}
      ${product?`<div class="partSource">${esc(plainName(product))}</div>`:''}
      ${parts.length?`<div class="partTabs">${parts.map((p,i)=>`<button data-do="part-${i}">${esc(p.label)}</button>`).join('')}</div>`:''}
      <p class="partDescription"></p>
      ${actions.length?`<div class="partActions">${actions.map((a,i)=>`<button data-do="act-${i}">${icon('Hand',14)} <span>${esc(a.label)}</span></button>`).join('')}</div>`:''}
      <details class="studyScale"><summary>${icon('Ruler',15)} About the scale ${icon('ChevronDown',15)}</summary>
      <p>${esc(scaleNote())}</p>
      ${product?`<p>${esc(product.limit)}</p>`:''}
      <p>Model bounds at opening<br><b class="measureText" data-bounds="${extent.toArray().join(',')}">${extent.toArray().map(dimensions).join(' × ')}</b><br>Width × height × depth, including visible attachments. Some leads are hidden.</p></details>`
    setLabel(-1)
  }
  function setLabel(i){
    part=part===i?-1:i
    for(const [j,el] of [...dialog.querySelectorAll('.partTabs button')].entries())el.setAttribute('aria-pressed',String(part===j))
    find('.partDescription').textContent=parts[part]?.note||detail?.note||
      (id==='room'?'The roof and loose furnishings are hidden. Rotate the shell to see the entrance, recessed window and separate side room. Choose a part to inspect the ceiling.':
        component()?(id==='incubator'?'A rolling pedestal supports the cabinet.':'A stack of labelled cartons marks a storage location. No contents are modelled.'):card.what)
    redraw(.33)
  }
  function distanceToFit(width,height,focal){
    // Include perspective at the near corners of boxy objects. A fit based
    // only on the longest side can put the feet underneath the toolbar.
    const view=camera.position.clone().normalize()
    const right=V().crossVectors(camera.up,view).normalize()
    const up=V().crossVectors(view,right),corner=V()
    let minimum=0
    const ends=[-.5,.5]
    for(const x of ends)for(const y of ends)for(const z of ends){
      corner.set(x,y,z).multiply(framing)
      const horizontal=2*Math.abs(corner.dot(right))/width
      const vertical=2*Math.abs(corner.dot(up))/height
      minimum=Math.max(minimum,corner.dot(view)+focal*Math.max(horizontal,vertical))
    }
    return minimum
  }
  function fit(keep=false){
    if(!scale||disposed||life.active||aligned.active)return
    const tight=innerWidth<790&&innerHeight>=580
    let cap=Math.min(innerHeight*(tight?.47:.74),innerWidth*(tight?.89:.62))
    let dx=tight?0:Math.min(innerWidth*.205,205)
    let dy=tight?innerHeight*.135:0
    if(peer){cap=Math.min(innerHeight*.73,innerWidth*.87);dx=dy=0}
    let modelWidth,modelHeight
    if(comparison){
      const photo=preview.getBoundingClientRect()
      const compact=getComputedStyle(dialog).getPropertyValue('--pair-compact').trim()==='1'
      const side=find('.studySide').getBoundingClientRect()
      const leftEdge=compact ? side.left : 0
      const width=compact ? photo.width : side.left
      const x=leftEdge+width/2
      const top=compact ? photo.top : find('.objectTitle').getBoundingClientRect().bottom
      const bar=compact ? find('.photoNav').getBoundingClientRect().top : find('.studyBar').getBoundingClientRect().top
      const height=Math.max(80,(compact?photo.bottom:bar)-top)
      modelWidth=width*.94
      modelHeight=height*.94
      dialog.style.setProperty('--pair-center',x+'px')
      dialog.style.setProperty('--pair-toolbar',bar+'px')
      const widthRatio=scale/Math.min(scale,Math.hypot(extent.x,extent.z))
      cap=Math.min(height*(compact?.96:.91),width*.96*widthRatio)
      dx=innerWidth/2-x
      dy=innerHeight/2-(top+height/2)
    }
    const focal=innerHeight/(2*Math.tan(camera.fov*Math.PI/360))
    const dist=scale*focal/cap
    const preserve=keep===true&&fittedDistance
    const zoomFactor=preserve?camera.position.length()/fittedDistance:1
    fittedDistance=dist*1.21
    if(!preserve){
      // Bring the printed face of the glassware toward the visitor.
      if(detail?.view)camera.position.fromArray(detail.view)
      else if(id==='room')camera.position.set(.12,1,.34)
      else if(id==='bench'||id==='island'||id==='partition')camera.position.set(.45,.58,1)
      else if(id==='bottles'||id==='glass'||id==='cylinder')camera.position.set(.13,.25,1)
      else if(id==='centrifuge')camera.position.set(-.42,.65,1)
      else if(id==='fridge')camera.position.set(-.35,.17,1)
      else camera.position.set(.52,.34,1)
    }
    if(comparison)fittedDistance=Math.max(fittedDistance,distanceToFit(modelWidth,modelHeight,focal))
    camera.position.normalize().multiplyScalar(fittedDistance*zoomFactor)
    controls.target.set(0,0,0)
    controls.minDistance=.32*scale
    controls.maxDistance=Math.max(dist*2,fittedDistance*1.5)
    camera.far=Math.max(scale*32,controls.maxDistance+scale*4)
    camera.aspect=innerWidth/innerHeight
    camera.setViewOffset(innerWidth,innerHeight,dx,dy,innerWidth,innerHeight)
    controls.update()
    redraw(.2)
  }
  function zoom(amount){
    const target=controls.target
    camera.position.sub(target).multiplyScalar(amount).add(target)
    controls.update()
    redraw(.2)
  }
  function orbit(dx,dy){
    const s=new T.Spherical().setFromVector3(camera.position)
    s.theta+=dx;s.phi+=dy;s.makeSafe()
    camera.position.setFromSpherical(s)
    controls.update()
    redraw(.2)
  }
  function adjustDepth(){
    // The target stays at the origin. Project the box onto the view axis
    // to keep zoom outside its closest corner even during an orbit.
    const p=camera.position,d=p.length()
    const front=(Math.abs(p.x)*framing.x+Math.abs(p.y)*framing.y+Math.abs(p.z)*framing.z)/(2*d)
    const closest=front+.08*scale
    if(d<closest)p.setLength(closest)
    // A distant camera on a split phone display loses depth precision
    // with a fixed, tiny near plane. Keep 90% of the front clearance free.
    const near=Math.min(scale*.35,(Math.max(d,closest)-front)*.1)
    if(Math.abs(camera.near-near)>near*.0001){
      camera.near=near
      camera.updateProjectionMatrix()
    }
  }
  function render(dt){
    if(disposed)return
    if(life.active){copyTransforms();life.render();return}
    if(aligned.active){copyTransforms();aligned.render();return}
    controls.update(dt)
    adjustDepth()
    copyTransforms()
    studio.render(w.renderer,scene,camera)
    const mark=find('.locator')
    mark.hidden=part<0
    if(part>=0){
      workBox.makeEmpty()
      for(const c of parts[part].pieces)workBox.expandByObject(c)
      workBox.getCenter(rayCenter).project(camera)
      mark.style.left=(rayCenter.x+1)*innerWidth/2+'px'
      mark.style.top=(1-rayCenter.y)*innerHeight/2+'px'
      mark.hidden=rayCenter.z>1||rayCenter.z< -1
    }
    if(controls.autoRotate)redraw(.15)
  }
  function close(){
    if(disposed)return
    disposed=true
    screens?.release()
    aligned.dispose()
    life.dispose()
    sourceLife.abort()
    pairSize.disconnect()
    if(loupe.open)loupe.close()
    w.study=null
    removeEventListener('resize',fit)
    controls.dispose()
    backdrop.dispose()
    studio.dispose()
    release()
    scene.clear()
    dialog.close()
    dialog.remove()
    document.body.classList.remove('studying')
    redraw(.65)
  }
  loupe.addEventListener('cancel',e=>e.stopPropagation())
  loupe.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      setPhoto(photoIndex+(e.key==='ArrowLeft'?-1:1))
    }
  })
  function cyclePart(delta){
    const keys=['',...itemParts.map(r=>r.key)]
    const start=keys.indexOf(detail?.key||'')
    chooseItem(index,keys[(start+delta+keys.length)%keys.length])
    stage.focus({preventScroll:true})
  }
  dialog.addEventListener('change',e=>{
    if(e.target.id!=='studyPart')return
    const key=e.target.value
    chooseItem(index,key)
    stage.focus({preventScroll:true})
  })
  dialog.addEventListener('close',close)
  // Back on a different display must behave like Escape on the main display.
  function back(){
    if(loupe.open)loupe.close()
    else if(aligned.active)aligned.escape()
    else if(life.active)life.escape()
    else if(peer)peer.send('close')
    else close()
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();back()})
  dialog.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button?.dataset.do||life.active||aligned.active)return
    const [cmd,raw]=button.dataset.do.split('-')
    switch(cmd){
      case 'close':return peer?peer.send('close'):close()
      case 'exchange':return peer?.send('swap')
      case 'drawing':return openDrawing({id,which:index,key:detail?.key||''},close)
      case 'actual':return life.enter()
      case 'assembly':close();return openAssembly(detail?.key)
      case 'overlay':return aligned.enter()
      case 'compare':return showComparison(!comparison)
      case 'earlier':return setPhoto(photoIndex-1)
      case 'later':return setPhoto(photoIndex+1)
      case 'enlarge':loupe.showModal();loupe.querySelector('[data-do="shrink"]').focus();return
      case 'shrink':loupe.close();return
      case 'turn':
        controls.autoRotate=!controls.autoRotate
        button.setAttribute('aria-pressed',String(controls.autoRotate))
        break
      case 'plus':zoom(.8);break
      case 'minus':zoom(1.25);break
      case 'grid':
        grid.visible=!grid.visible
        find('.groundScale').hidden=!grid.visible
        break
      case 'reset':fit();break
      case 'part':setLabel(+raw);break
      case 'preceding':return cyclePart(-1)
      case 'following':return cyclePart(1)
      case 'next':chooseItem(index+1);break
      case 'back':chooseItem(index-1);break
      case 'act':
        action(+raw)
        button.querySelector('span').textContent=w.actions.get(id)[+raw].label
        break
    }
    redraw(.4)
  })
  let down
  stage.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY])
  stage.addEventListener('pointerup',e=>{
    if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
    point(e.clientX,e.clientY)
  })
  function point(x,y){
    hit.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    const hits=hit.intersectObjects(track.children,false)
    for(const a of hits){
      const i=parts.findIndex(p=>p.pieces.includes(a.object))
      if(i>=0){setLabel(i);break}
    }
  }
  dialog.padStage={point,turn(dx,dy,z){
    if(dx||dy)orbit(dx,dy)
    if(z)zoom(Math.exp(z))
  }}
  dialog.addEventListener('keydown',e=>{
    if(life.active||aligned.active||e.target.matches('select'))return
    if(peer&&(e.key==='['||e.key===']')){
      e.preventDefault()
      return peer.step(e.key==='['?-1:1)
    }
    if(!comparison&&itemParts.length&&(e.key==='['||e.key===']')){
      e.preventDefault()
      return cyclePart(e.key==='['?-1:1)
    }
    if(comparison && (e.key==='[' || e.key===']')){
      e.preventDefault()
      setPhoto(photoIndex+(e.key==='['?-1:1))
      return
    }
    switch(e.key){
      case '+':case '=':zoom(.8);break
      case '-':zoom(1.25);break
      case 'ArrowLeft':orbit(-.18,0);break
      case 'ArrowRight':orbit(.18,0);break
      case 'ArrowUp':orbit(0,-.15);break
      case 'ArrowDown':orbit(0,.15);break
      case 'Home':fit();break
      default:return
    }
    e.preventDefault()
  })
  addEventListener('resize',fit)
  dialog.showModal()
  document.body.classList.add('studying')
  w.study=render
  chooseItem(index,openPart)
  stage.focus({preventScroll:true})
  if(peer)return {close}
}
