import {Vector3,Box3,OrthographicCamera} from 'three'
import {icon} from './shared.js'
import {pitch,correctPitch,validPitch,projectedCamera,rulerSize} from './actual-scale.js'
import './life-size.css'

const button=(key,symbol,title,caption='')=>`<button data-size-action="${key}" title="${title}" aria-label="${title}">${symbol?icon(symbol,17):''}${caption?' '+caption:''}</button>`
const rad=Math.PI/180
const within=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
const byId=id=>'[data-size-action="'+id+'"]'
const profiles=['auto','dell','mac','reference']
export function lifeSize({dialog,scene,renderer,draw,redraw,resizeStudy,source}){
  const rig=projectedCamera()
  const origin=new Vector3()
  const root=document.createElement('section')
  root.id='lifeSize'
  root.hidden=true
  root.tabIndex=-1
  root.setAttribute('aria-label','View the model at life size')
  const pano=!window.monetaPano?.screens&&window.monetaPano?.stats().role==='center'
  root.innerHTML=`<div class="sizeStage" role="application" aria-label="Drag to pan. Arrow keys move the view. R switches between moving and rotating."></div>
  <div class="sizeHeading">
    <div><small>MONETA &nbsp;/&nbsp; MODEL AT 1:1</small><div role="heading" aria-level="2" class="sizeTitle"></div></div>
    <div class="sizeHeaderBtns">${button('calibrate','Ruler','Calibrate with a ruler','Calibrate')}${button('back','X','Back to Object view')}</div>
  </div>
  <div class="sizeRuler"><div class="sizeStrip" aria-hidden="true"></div>
    <div class="sizeRuleText"><strong></strong><span></span></div>
  </div>
  <button type="button" class="sizeMap" aria-label="Select an area of the full object" title="Drag to move around the object" hidden><span></span></button>
  <div class="sizeBottom">
    <div class="sizeHint">Drag to pan &nbsp; · &nbsp; R rotates &nbsp; · &nbsp; H clears the view</div>
    <div class="sizeButtons">
      <div>${button('pan','Move','Move the model')+button('rotate','Orbit','Rotate the model')+button('center','Focus','Center the model')}</div>
      <div>${button('front','','Face the front','Front')+button('side','','Face the side','Side')+button('above','','Look down','Top')}</div>
      <div>${button('part','Crosshair','Center the selected part')+button('hide','EyeOff','Show only the model')}</div>
    </div>
  </div>
  <section class="sizeSetup" hidden>
    <header><span>Check the scale</span>${button('ok','X','Close scale settings')}</header>
    <p>Measure the turquoise line on your display with a ruler. Use the same screen and browser zoom while comparing sizes.</p>
    <div class="sizeSetting">
      ${pano?'<strong>Center Dell · full width</strong>':'<label>Display profile<select aria-label="Display profile"><option value="auto">Automatic estimate</option><option value="dell">27″ Dell U2723QE</option><option value="mac">16″ MacBook Pro</option><option value="reference">Other display</option></select></label>'}
      <small></small>
    </div>
    <form><label><span></span><input type="number" step=".1" inputmode="decimal" min="0.1" max="800" aria-label="Measured length in millimetres" required></label>
       <button type="submit">Apply</button></form>
    <div class="sizeReport" aria-live="polite"></div>
    <p>The orthographic view keeps scale equal at all depths. A tilted edge will look shorter. Large instruments extend past the screen.</p>
    <footer>${button('reset','RotateCcw','Restore the estimated scale','Reset')}${button('ok','Check','Return to the object','Done')}</footer>
  </section>`
  dialog.appendChild(root)
  const q=s=>root.querySelector(s)
  const stage=q('.sizeStage'),setup=q('.sizeSetup'),measure=q('input'),profile=q('select')
  const notes=q('.sizeReport')
  let data,storageKey='',setting,mm=50,moving=null,automatic=true,hideGrid=false,clean=false,dragMode='pan'
  let panX=0,panY=0,yaw=0,elevation=0,selected=false
  const sceneCenter=new Vector3()
  const size=()=>({screenWidth:screen.width,screenHeight:screen.height,windowWidth:innerWidth,panorama:pano})
  const key=()=>'moneta.ruler.v1.'+(pano?'panorama':'web')+'.'+[screen.width,screen.height,devicePixelRatio].join('-')
  const save=()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(setting))}catch{}
  }
  function load(){
    storageKey=key()
    try{setting=JSON.parse(localStorage.getItem(storageKey))}catch{}
    if(!profiles.includes(setting?.device))setting={device:'auto'}
    if(!validPitch(setting.custom))delete setting.custom
    if(profile)profile.value=setting.device
  }
  const pixels=()=>setting.custom||pitch({...size(),device:setting.device}).pixels
  function rulerUpdate(){
    const basis=pitch({...size(),device:setting.device})
    const px=pixels(),custom=!!setting.custom
    const available=Math.min(innerWidth-90,innerWidth<630||innerHeight<480?innerWidth*.73:Math.min(530,innerWidth*.47))
    mm=rulerSize(px,available)
    const w=mm*px
    const ticks=[]
    for(let i=0;i<=mm;i++)ticks.push(`M${i} 0v${i%10===0||i===mm?17:i%5===0?11:5}`)
    q('.sizeStrip').style.width=w+'px'
    q('.sizeStrip').innerHTML=`<svg width="100%" height="20" viewBox="0 0 ${mm} 20" preserveAspectRatio="none" style="overflow:visible"><path d="M0 0H${mm} ${ticks.join(' ')}" fill="none" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>`
    q('.sizeRuleText strong').textContent=mm+' mm'
    q('.sizeRuleText span').textContent=custom?'Ruler set':basis.title+' · verify'
    q('.sizeSetting small').textContent=px.toFixed(3)+' CSS pixels per mm'+(custom?' · calibrated':' · estimated')
    q('.sizeSetup form span').textContent='Measured '+mm+' mm line (mm)'
    measure.value=String(mm)
    root.dataset.pixelsPerMm=String(px)
    root.dataset.length=String(mm)
  }
  function calibrate(on){
    setup.hidden=!on
    root.classList.toggle('checking',on)
    q(byId('calibrate')).setAttribute('aria-pressed',String(on))
    if(on){rulerUpdate();notes.textContent='';q(byId('ok')).focus({preventScroll:true})}
    else root.focus({preventScroll:true})
  }
  function mode(name){
    dragMode=name
    for(const n of ['pan','rotate'])q(byId(n)).setAttribute('aria-pressed',String(n===name))
    stage.style.cursor=name==='pan'?'move':'grab'
  }
  function center(part=false){
    panX=panY=0
    selected=!!(part&&data?.pieces?.length)
    q(byId('part')).setAttribute('aria-pressed',String(selected))
    sceneCenter.copy(origin)
  }
  function face(name){
    yaw=name==='side'?90*rad:0;elevation=name==='above'?90*rad:0
    for(const n of ['front','side','above'])q(byId(n)).setAttribute('aria-pressed',String(n===name))
    center(selected)
    redraw(.18)
  }
  function move(x,y,turn=false){
    if(turn){
      yaw+=x*.007;elevation=within(elevation+y*.007,-Math.PI/2,Math.PI/2)
      for(const n of ['front','side','above'])q(byId(n)).setAttribute('aria-pressed','false')
    }else{
      const px=pixels()
      const max=data.span*1000*px
      panX=within(panX+x,-max-innerWidth*.25,max+innerWidth*.25)
      panY=within(panY+y,-max-innerHeight*.25,max+innerHeight*.25)
    }
    redraw(.14)
  }
  function hide(value){
    clean=value
    root.classList.toggle('sizeClean',value)
    if(value)calibrate(false)
  }
  function enter(){
    if(!root.hidden)return
    data=source()
    if(!data.pieces&&data.initial){data.pieces=data.initial.pieces;data.label=data.initial.label}
    automatic=data.controls.autoRotate
    data.controls.autoRotate=false
    data.controls.enabled=false
    hideGrid=data.grid.visible
    data.grid.visible=false
    dialog.classList.add('sizeActive')
    root.hidden=false
    load()
    mode('pan')
    center(true)
    face('front')
    rulerUpdate()
    hide(false)
    q('.sizeHeading .sizeTitle').textContent=data.title
    q(byId('part')).hidden=!data.pieces?.length
    q('.sizeHint').textContent='Drag to pan   ·   R rotates   ·   H hides controls'
    if(data.pieces?.length)q(byId('part')).title='Center on '+data.label
    root.focus({preventScroll:true})
    redraw(.3)
  }
  function leave(){
    if(root.hidden)return
    calibrate(false)
    moving=null
    root.hidden=true
    data.grid.visible=hideGrid
    data.controls.enabled=true
    data.controls.autoRotate=automatic
    data=null
    dialog.classList.remove('sizeActive')
    resizeStudy()
    dialog.querySelector('[data-do="actual"]').focus({preventScroll:true})
    redraw(.3)
  }
  function escape(){
    if(!setup.hidden)calibrate(false)
    else if(clean)hide(false)
    else leave()
  }
  root.addEventListener('click',e=>{
    e.stopPropagation()
    const el=e.target.closest('button')
    if(!el)return
    const cmd=el.dataset.sizeAction
    if(!cmd)return
    el.blur()
    if(setup.hidden)root.focus({preventScroll:true})
    if(cmd==='back')return leave()
    if(cmd==='calibrate'||cmd==='ok')return calibrate(cmd==='calibrate'&&setup.hidden)
    if(cmd==='pan'||cmd==='rotate')mode(cmd)
    if(['front','side','above'].includes(cmd))face(cmd)
    if(cmd==='center'||cmd==='part')center(cmd==='part')
    if(cmd==='hide')hide(!clean)
    if(cmd==='reset'){
      setting={device:'auto'}
      if(profile)profile.value='auto'
      save();rulerUpdate();notes.textContent='The initial estimate is restored.'
    }
    redraw(.2)
  })
  profile?.addEventListener('change',()=>{
    setting={device:profile.value}
    save()
    rulerUpdate()
    notes.textContent='Profile changed. Check the line again.'
    redraw(.25)
  })
  q('form').addEventListener('submit',e=>{
    e.preventDefault();e.stopPropagation()
    const next=correctPitch(pixels(),mm,+measure.value)
    if(!next){notes.textContent='Check the length in millimetres.';return}
    setting.custom=next
    save();rulerUpdate()
    notes.textContent='Saved locally. Measure the line again to check.'
    redraw(.25)
  })
  stage.onpointerdown=e=>{
    if(e.button!==0||moving)return
    if(!setup.hidden){calibrate(false);return}
    root.focus({preventScroll:true})
    if(!e.padInput)stage.setPointerCapture(e.pointerId)
    moving={x:e.clientX,y:e.clientY,id:e.pointerId,d:0}
  }
  stage.onpointermove=e=>{
    if(!moving||moving.id!==e.pointerId)return
    const x=e.clientX-moving.x,y=e.clientY-moving.y
    moving.x=e.clientX;moving.y=e.clientY;moving.d+=Math.abs(x)+Math.abs(y)
    move(x,y,dragMode==='rotate'?!e.shiftKey:e.shiftKey)
  }
  stage.onpointerup=e=>{if(moving?.id===e.pointerId&&moving.d<3&&clean)hide(false)}
  stage.onlostpointercapture=()=>{moving=null}
  stage.addEventListener('wheel',e=>{
    e.preventDefault()
    const d=e.deltaMode===1?20:1
    move(-e.deltaX*d,-e.deltaY*d,false)
  },{passive:false})
  root.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape'){e.preventDefault();if(!e.repeat)escape();return}
    if(e.ctrlKey||e.altKey||e.metaKey||!setup.hidden)return
    const k=e.key.toLowerCase(),step=e.shiftKey?9:42
    const delta={arrowup:[0,-step],arrowdown:[0,step],arrowleft:[-step,0],arrowright:[step,0]}
    if(k in delta){move(...delta[k],dragMode==='rotate');e.preventDefault();return}
    if(e.repeat)return
    if(k==='h')hide(!clean)
    else if(k==='r')mode(dragMode==='rotate'?'pan':'rotate')
    else if(k==='home'||k==='0'){center();face('front')}
    else if(['1','2','3'].includes(k))face(['front','side','above'][+k-1])
    else return
    e.preventDefault()
  })
  const map=q('.sizeMap'),viewport=map.querySelector('span')
  const inset=new OrthographicCamera(-1,1,1,-1,.002,30)
  const right=new Vector3(),up=new Vector3()
  let metresToMini=1,miniBounds=null,miniDrag=null
  const projected=(v,span)=>Math.abs(v.x)*span.x+Math.abs(v.y)*span.y+Math.abs(v.z)*span.z
  function mapPoint(e){
    if(!miniBounds)return
    const {left,top,width,height}=miniBounds
    const mx=within(e.clientX-left,0,width)-width*.5
    const my=within(e.clientY-top,0,height)-height*.5
    center(false)
    panX=-mx*1000*pixels()/metresToMini
    panY=-my*1000*pixels()/metresToMini
    redraw(.18)
  }
  map.onpointerdown=e=>{
    if(e.button!==0||miniDrag!==null)return
    if(!e.padInput)map.setPointerCapture(e.pointerId)
    miniDrag=e.pointerId
    mapPoint(e)
  }
  map.onpointermove=e=>{if(e.pointerId===miniDrag)mapPoint(e)}
  map.onlostpointercapture=()=>{miniDrag=null}
  map.onkeydown=e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();center();redraw(.2)}}
  // The inset and the large image use the same local axes. The outlined
  // rectangle therefore follows the pan even during an arbitrary rotation.
  function overview(camera){
    const scale=1000*pixels()
    right.setFromMatrixColumn(camera.matrixWorld,0)
    up.setFromMatrixColumn(camera.matrixWorld,1)
    const w=projected(right,data.bounds)
    const h=projected(up,data.bounds)
    const x=sceneCenter.dot(right)-panX/scale,y=sceneCenter.dot(up)+panY/scale
    const needed=scale*(w+2*Math.abs(x))>innerWidth*.96||scale*(h+2*Math.abs(y))>innerHeight*.96
    map.hidden=clean||!setup.hidden||(!needed&&miniDrag===null)
    if(map.hidden)return
    const b=miniBounds=map.getBoundingClientRect()
    if(!b.width||!b.height)return
    metresToMini=.88*Math.min(b.width/w,b.height/h)
    const view=metresToMini/scale
    const vw=innerWidth*view,vh=innerHeight*view
    const left=(b.width-vw)*.5+x*metresToMini,top=(b.height-vh)*.5-y*metresToMini
    Object.assign(viewport.style,{width:vw+'px',height:vh+'px',left:left+'px',top:top+'px'})
    inset.left=-b.width*.5/metresToMini;inset.right=-inset.left
    inset.bottom=-b.height*.5/metresToMini;inset.top=-inset.bottom
    inset.position.copy(camera.position).sub(sceneCenter)
    inset.quaternion.copy(camera.quaternion)
    inset.updateProjectionMatrix()
    inset.updateMatrixWorld()
    const sy=innerHeight-b.bottom
    renderer.setScissorTest(true)
    renderer.setScissor(b.left,sy,b.width,b.height)
    renderer.setViewport(b.left,sy,b.width,b.height)
    try{renderer.render(scene,inset)}
    finally{
      renderer.setScissorTest(false)
      renderer.setViewport(0,0,innerWidth,innerHeight)
      renderer.setScissor(0,0,innerWidth,innerHeight)
    }
  }
  const box=new Box3()
  function render(){
    if(key()!==storageKey){load();rulerUpdate()}
    if(selected){
      box.makeEmpty()
      for(const piece of data.pieces)box.expandByObject(piece)
      if(!box.isEmpty())box.getCenter(sceneCenter)
    }
    const camera=rig.place({width:innerWidth,height:innerHeight,pixels:pixels(),x:panX,y:panY,yaw,elevation,center:sceneCenter})
    draw(renderer,scene,camera)
    overview(camera)
    root.dataset.pose=[yaw,elevation,panX,panY].map(n=>n.toFixed(5)).join(',')
  }
  function resize(){
    if(root.hidden)return
    if(key()!==storageKey)load()
    rulerUpdate()
    redraw(.26)
  }
  window.addEventListener('resize',resize)
  return {enter,leave,escape,render,get active(){return !root.hidden},
    dispose(){window.removeEventListener('resize',resize);leave();root.remove()}}
}
