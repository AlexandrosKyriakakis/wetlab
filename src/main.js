import './base.css'
import './ui/grip-pointer.css'
import {sphereViewer} from './sphere/viewer.js'
import {makeRoom} from './world.js'
import {prepareCard} from './scene/journal-card.js'
import {navigation} from './navigation.js'
import {gameControls} from './controller/runtime.js'
import {frame,defaultRequest} from './model.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {install} from './ui/interface.js'
import {firstVisit} from './visit/viewer.js'
import {readingRoom} from './ui/reading-room.js'
import {panorama} from './panorama/runtime.js'

async function start(){
  const raw=new URLSearchParams(location.search).has('export')
  const card=raw?null:prepareCard(location.hash)
  const idle={request:defaultRequest,status:'idle',elapsed:0}
  const initial=frame(idle)
  const canvas=document.querySelector('#view')
  const w=await makeRoom(canvas,initial,t=>document.querySelector('progress').value=t)
  if(card)w.card=await card
  let ui={},draw=0,sim=initial
  function redraw(seconds=.4){draw=Math.max(draw,performance.now()+seconds*1000)}
  const screens=raw?null:panorama(w,canvas,ui,redraw,initial)
  const mirror=screens&&!screens.isCenter
  if(!raw)w.reading=readingRoom(w,mirror?secs=>screens.repaint(secs*1000):redraw,
    screens?.presentationRole,screens?.tellReading,()=>screens?.projection)
  if(!raw)w.visit=firstVisit(w,mirror?secs=>screens.repaint(secs*1000):redraw,screens?.presentationRole,screens?.notebook)
  const nav=mirror?null:navigation(w,canvas,ui)
  nav?.home(true)
  if(!mirror){
    screens?.slice()
    w.render(0,initial)
  }
  window.lab={
    ...w,get hand(){return w.handPose},get portable(){return w.heldProps},get camera(){return w.view},get sim(){return mirror?screens.sim:sim},
    focus:id=>{nav.focus(id);redraw()},home:()=>{nav.home();redraw()},
    walk:(...args)=>{nav.walk(...args);redraw()},plan:()=>{nav.toggleMap(true);redraw()},
    gltfExporter:async()=>new GLTFExporter()
  }
  if(!raw&&!mirror)Object.assign(ui,install(w,nav,redraw,idle))
  if(!raw){
    w.sphere=sphereViewer({renderer:w.renderer,redraw,viewscreen:screens,
      exit:pose=>ui.resumeFromView?.(pose),inspect:id=>ui.remote?.('inspect-'+id)})
    window.lab.sphere=w.sphere
  }
  screens?.start(nav)
  document.querySelector('#splash').remove()
  if(raw||mirror)return
  const pad=screens?.diagnostic?null:gameControls(w,nav,ui,redraw,screens)
  let last=performance.now(),lastDraw=last,previous=last,motion=last,refining=false
  const loop=(now,manual=false)=>{
    if(!manual)requestAnimationFrame(loop)
    if(document.hidden&&!screens?.diagnostic)return
    if(now-previous<14)return
    previous=now
    const dt=Math.min(.09,Math.max(0,(now-last)/1000))
    last=now
    pad?.tick(now,dt)
    const presenting=w.visit?.active
    if(presenting)sim=w.visit.sample(now)||initial
    else if(ui.sample)sim=ui.sample(now)
    const moved=presenting?w.visit.moving:!w.sphere.active&&nav.tick(dt)
    pad?.after(now,sim)
    ui.listen?.(dt)
    const leaned=screens?.parallax(now,dt)
    const examining=!presenting&&ui.inHand?.step(dt)
    const moving=examining||moved||leaned||sim.playing||w.movingWater()
    const changed=screens?.updateScale(now,moving)
    const busy=changed||moving||now<draw
    if(busy)motion=now
    const quality=screens?screens.fullDetail&&screens.projection.config.resolution!=='smooth':w.quality==='studio'
    const settled=!!(w.fine?.available&&quality&&!w.plan&&!w.study&&!w.sphere.active&&now-motion>166)
    if(busy||now-lastDraw>450||settled&&(!refining||w.fine.pending)){
      refining=settled
      screens?.before(sim,settled)
      w.render(Math.min(.1,(now-lastDraw)/1000),sim,settled)
      screens?.after()
      lastDraw=now
      if(!w.sphere.active&&!presenting)ui.after?.(sim)
    }
  }
  window.addEventListener('resize',()=>{nav.resize();redraw()})
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    ui.notice?.('3D paused. Reload the page to restore the graphics context.')
  })
  document.addEventListener('visibilitychange',()=>{last=performance.now();redraw()})
  redraw(1)
  if(screens?.diagnostic)setInterval(()=>{if(document.hidden)loop(performance.now(),true)},65)
  requestAnimationFrame(loop)
}
start().catch(e=>{document.querySelector('#alternatives').hidden=false;document.querySelector('#load').textContent='The room could not open. '+e.message+' Try a current browser with WebGL 2.';console.error(e)})
