import * as T from 'three'
import {displayLayout} from './panorama/row.js'
import {gripSet} from './grips.js'
import {collectDetails} from './scene/details.js'
import {stillImage} from './scene/still.js'
import {applyVisibility,occlusionMaps,surfaceMaps,lowMirrors} from './scene/visibility.js'
import {handFocus} from './scene/hand-focus.js'
import {handLayer} from './scene/hand.js'
import {worktops} from './scene/worktop.js'
import {beginGlassFrame} from './scene/transmission.js'
import {glassFootprints} from './scene/edges.js'
import {liveMonitor} from './scene/monitor.js'
import {finishes,shadowCache} from './scene/interior.js'
import {indirectLight} from './scene/irradiance.js'
import {courtyard} from './scene/courtyard.js'
import {roomReflections} from './scene/specular.js'
import {floorFinish} from './scene/finish.js'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js'
import {N8AOPass} from 'n8ao'
import * as room from './scene/room.js'
import * as benches from './scene/benches.js'
import * as cabinets from './scene/cabinets.js'
import * as glass from './scene/glass.js'
import * as instruments from './scene/instruments.js'
import * as office from './scene/office.js'
import {passiveDisplay} from './scene/journal-card.js'
import * as optical from './scene/optical.js'
import * as arm from './scene/arm.js'
import * as water from './scene/water.js'
import * as carousel from './scene/carousel.js'
export const stations={
  room:[[1.18,1.59,2.50],[.06,1.24,-1.62],64],
  partition:[[-.73,1.54,1.04],[-1.28,1.22,2.43],66],
  bench:[[-1.10,1.62,.67],[-2.50,1.15,-.6],57],
  sink:[[1.05,1.51,2.36],[2.466,.99,1.9345],48],
  island:[[-1.48,1.64,1.09],[.13,1.05,-.91],55],
  stool:[[-1.07,1.19,1.09],[-1.84,.42,.25],49],
  drawer:[[-1.49,1.19,.88],[-.60,.65,.261],56],
  fridge:[[1.92,1.194,1.168],[1.48,.964,3.69],64],
  incubator:[[.84,1.45,1.91],[.545,1.185,3.58],48],
  bottles:[[-1.16,1.67,-1.994],[-.109,1.51,-2.044],35],
  tubes:[[-1.04,1.23,-1.784],[-.489,.99,-1.864],30],
  carousel:[[-1.565,1.365,1.71],[-2.40,1.09,1.88],33],
  cylinder:[[-1.53,1.36,1.8],[-2.33,1.04,1.5],32],
  glass:[[-1.50,1.21,1],[-2.403,1.01,1.252],31],
  arm:[[.621,1.56,1.077],[.041,1.31,-.463],44],
  rack:[[1.001,1.49,.367],[.361,1.04,-.203],33],
  reader:[[-.429,1.58,.898],[-.249,1.071,.057],39],
  filter:[[.871,1.4,.257],[.361,1.09,-.203],24],
  water:[[-1.435,1.493,-.708],[-2.47,1.021,-.907],43],
  spectrum:[[-1.94,1.284,-1.058],[-2.387,1.043,-1.136],30],
  mass:[[-1.79,1.31,.465],[-2.43,1.02,.36],25],
  balance:[[-1.49,1.34,.99],[-2.46,1.055,.36],31],
  microscope:[[1.385,1.399,-1.47],[2.442,1.203,-2.116],39],
  screen:[[1.435,1.39,-1.22],[2.635,1.2,-1.25],36],
  centrifuge:[[1.315,1.5,.15],[2.485,1.02,-.08],32],
  scope:[[1.42,1.36,-2.528],[1.62,1.09,-3.628],33],
  desk:[[-1.49,1.235,3.805],[-2.709,1.052,3.805],29],
  chair:[[-.8,1.17,3.10],[-1.98,.6,3.88],51],
  terminal:[[-.404,1.54,1.3075],[-.404,1.5,2.0675],32],
  ppe:[[-1.26,1.54,3.42],[-.13,1.35,3.70],55]
}

function instance(scene,batchInfo){
  // Batch repeated rigid parts within one exhibit, preserving interactive parents.
  function batch(container){
    const by=new Map()
    const inv=new T.Matrix4().copy(container.matrixWorld).invert()
    function add(item){
      if(item!==container && (item.userData.dynamic||item.userData.exhibitId||item.userData.layer)){
        if(!item.userData.dynamic)batch(item)
        return
      }
      if(!item.visible)return
      if(item.isMesh && item!==container && !item.isInstancedMesh && !item.isSkinnedMesh && !item.children.length && !Array.isArray(item.material)&&!item.material.transparent && item.matrixWorld.determinant()>0){
        const id=[item.geometry.uuid,item.material.uuid,item.castShadow,item.receiveShadow].join('/')
        if(!by.has(id))by.set(id,[])
        by.get(id).push(item)
      }
      for(const child of item.children)add(child)
    }
    add(container)
    for(const entries of by.values()){
      if(entries.length<4)continue
      const first=entries[0],mesh=new T.InstancedMesh(first.geometry,first.material,entries.length)
      mesh.castShadow=first.castShadow
      mesh.receiveShadow=first.receiveShadow
      mesh.name='Copies · '+(first.name||first.geometry.type)
      // Preserve source names for exploded views, where a batch may cross
      // several neighboring pieces (e.g. the wheels of adjacent cabinets).
      if(batchInfo)batchInfo.set(mesh,entries.map(item=>({name:item.name,parent:item.parent})))
      for(let i=0;i<entries.length;i++){
        const entry=entries[i]
        mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,entry.matrixWorld))
        entry.removeFromParent()
      }
      container.add(mesh)
    }
  }
  scene.updateMatrixWorld(true)
  for(const g of scene.children)if(g.isGroup&&!g.userData.dynamic)batch(g)
}

export async function makeRoom(canvas,initial,inform){
  const search=new URLSearchParams(location.search),raw=search.has('export'),panorama=displayLayout(search)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,innerWidth/innerHeight,.018,40)
  const mapCam=new T.OrthographicCamera(-5,5,5,-5,.01,35)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:raw})
  // Keep the Opus neutral transform on the independent object turntable
  // and on the fallback light rig. Gallery photos use their own exposure.
  const chunks=T.ShaderChunk
  chunks.tonemapping_pars_fragment=chunks.tonemapping_pars_fragment
    .replace(/StartCompression = [^;]+;/,'StartCompression = 0.62;')
    .replace(/Desaturation = [^;]+;/,'Desaturation = 0.30;')
  // Grade the actual room in AgX log space. 10/16.5 is the Three r188
  // middle-grey pivot. One balance, slope and saturation for every lens,
  // panel and lighting state. Calibrated with scripts/lighting/pairs.mjs.
  chunks.tonemapping_pars_fragment=chunks.tonemapping_pars_fragment
    .replace('color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;', 'color = LINEAR_SRGB_TO_LINEAR_REC2020 * (color * vec3(0.9904, .985, 0.8945));')
    .replace('color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );',`
      color = (color-AgxMinEv)/(AgxMaxEv-AgxMinEv);
      float middle = dot(color, vec3(.2627,.678,.0593));
      color = vec3(.60606)+(mix(vec3(middle),color,.98)-.60606)*1.61;
    `)
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=.92
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const actions=new Map(),exhibits=new Map(),slots={},updates=[],obstacles=[],dynamic=[]
  let shadowState
  const grips=gripSet(actions,dynamic,()=>shadowState?.dirty())
  const ctx={
    grip:grips.register,
    scene,asset:p=>'/'+p.replace(/^\//,''),
    exhibit(id,obj){
      obj.userData.exhibitId=id
      if(!exhibits.has(id))exhibits.set(id,[])
      exhibits.get(id).push(obj)
      return obj
    },
    action(id,label,fn){
      if(!actions.has(id))actions.set(id,[])
      actions.get(id).push({label,fn:(...args)=>{shadowState?.dirty();return fn(...args)}})
    },
    slot(id,obj){slots[id]=obj;if(obj.isObject3D)obj.userData.layer=id},
    block(...rect){obstacles.push(rect)},dynamicBlocks(fn){dynamic.push(fn)},update(fn){updates.push(fn)}
  }
  const surfaces=search.has('unlit')||search.has('noshade')||search.has('nosurfaces')?null:surfaceMaps().catch(e=>{console.warn('Static light unavailable',e);return null})
  const contacts=search.has('unlit')||search.has('noshade')?null:occlusionMaps().catch(e=>{console.warn('Contact image unavailable',e);return null})
  const field=search.has('unlit')?null:indirectLight(renderer).catch(err=>{console.warn('Indirect light unavailable',err);return null})
  const hdr=new HDRLoader(),loader=new T.TextureLoader()
  const file=name=>'/references/materials/'+name
  const capture=!(search.has('stock')||search.has('unlit'))
  const horizon=search.has('unlit')||search.has('flat')?null:courtyard(renderer).catch(e=>{console.warn('Courtyard unavailable',e);return null})
  const low=capture&&(!raw||search.has('film'))&&!search.has('nolow')?Promise.all(
    ['west','north'].map(name=>hdr.loadAsync('/lighting/'+name+'.hdr').catch(()=>null))
  ):null
  let interior=capture
  const roomEnv=capture?hdr.loadAsync('/lighting/interior.hdr').catch(()=>{interior=false;return hdr.loadAsync(file('room.hdr'))}):hdr.loadAsync(file('room.hdr'))
  const hdrs=Promise.all([roomEnv,hdr.loadAsync(file('window.hdr'))])
  const tex=Promise.all(['wall-normal.jpg','floor-normal.jpg'].map(n=>loader.loadAsync(file(n))))
  const modules={room,benches,cabinets,glass,instruments,office,optical,arm,water,carousel}
  let count=0
  await Promise.all(Object.entries(modules).map(async([name,m])=>{
    if(typeof m.build==='function')await m.build(ctx)
    else console.warn('Pending exhibit',name)
    inform(++count/12)
  }))
  const [env,bg]=await hdrs
  const yard=await horizon
  if(yard)scene.add(yard)
  for(const image of [env,bg])image.mapping=T.EquirectangularReflectionMapping
  scene.environment=env
  scene.environmentIntensity=.46
  scene.background=bg
  scene.backgroundIntensity=5.99
  if(yard)yard.material.uniforms.gain.value=scene.backgroundIntensity
  scene.backgroundRotation.y=-1.677
  scene.backgroundBlurriness=0
  const [paintNormal,floorNormal]=await tex
  for(const t of [paintNormal,floorNormal]){
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=8
    t.repeat.set(6.283746657/.86,9.08326413/.86)
  }
  floorFinish(slots.floorMat,floorNormal)
  paintNormal.repeat.set(1.35,1.35)
  slots.paintMat.normalMap=paintNormal
  slots.paintMat.normalScale.set(.063,.063)
  const sun=new T.DirectionalLight(0xfff8ec,1.40)
  sun.position.set(-2.2,7,-4.55)
  sun.target.position.set(0,0,.4)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-5.5,right:5.5,top:5.4,bottom:-5.4,near:.1,far:16})
  sun.shadow.normalBias=.0025
  sun.shadow.bias=-.00015
  sun.shadow.radius=5.8
  const fill=new T.HemisphereLight(0xf6faff,0xffeee0,.73)
  scene.add(sun,sun.target,fill)
  const bounce=new T.DirectionalLight(0xe4f2ff,.46)
  bounce.position.set(3,3,4)
  scene.add(bounce)
  const overhead=new T.PointLight(0xf7fbff,3.2,5.3,1.5)
  overhead.position.set(0,2.82,.9)
  scene.add(overhead)
  const sky=new T.PointLight(0xdaeaff,7.3,7,1.65)
  sky.position.set(.56,2.28,-3.73)
  scene.add(sky)
  const gi=await field,indirect=1.3359
  if(gi){
    scene.add(gi)
    gi.applyLight(indirect,0)
    renderer.toneMapping=T.AgXToneMapping
    renderer.toneMappingExposure=0.6565
    finishes(scene,slots)
    sun.position.set(-.37,2.846,-.43)
    sun.target.position.set(.03,0,-.077)
    Object.assign(sun.shadow.camera,{left:-4.8,right:4.8,top:4.7,bottom:-4.7,near:.003,far:3.98})
    sun.shadow.radius=6.9
    sun.shadow.normalBias=.003
    sun.color.set(0xfff5e6)
    scene.environmentIntensity=.29
    sun.intensity=0.2200
    fill.intensity=0.0170
    fill.color.set(0xfff6ea)
    bounce.visible=raw
    overhead.visible=raw
    bounce.intensity=0
    overhead.intensity=0
    sky.intensity=1.3475
  }
  sun.shadow.camera.updateProjectionMatrix()
  if(interior&&gi){roomReflections(gi.openLight*indirect);scene.environmentIntensity=0.9276}
  const daylight={sun:sun.intensity,sky:sky.intensity,bg:scene.backgroundIntensity,env:scene.environmentIntensity}
  let shade=0
  function adjustDaylight(){
    const t=ctx.shadeFraction||0
    if(shade===t)return
    shade=t
    gi?.applyLight(indirect,t)
    sun.intensity=daylight.sun*(1-(gi ? .12 : .66)*t)
    sky.intensity=daylight.sky*(1-.65*t)
    scene.environmentIntensity=daylight.env*(1-.14*t)
    scene.backgroundIntensity=daylight.bg*(1-.10*t)
    if(yard)yard.material.uniforms.gain.value=scene.backgroundIntensity
  }
  inform(.88)
  for(const update of updates)update(0,initial)
  glassFootprints(scene)
  scene.updateMatrixWorld(true)
  if(low&&interior&&gi)lowMirrors(scene,await low)
  const batchInfo=raw||panorama&&panorama.role!=='center'?null:new WeakMap()
  // Inspection can move to any physical display. Each viewer needs the
  // same part addresses before meshes are batched. The full picking table
  // remains local to the center.
  const details=raw?[]:collectDetails(exhibits)
  const receiverCount=applyVisibility(scene,await contacts,.88,gi?await surfaces:null)
  if(!raw)instance(scene,batchInfo)
  shadowState=shadowCache(scene,renderer)
  let composer,ao,quality=panorama||raw||search.has('lite')||innerWidth<700?'fast':'studio'
  function post(){
    composer=new EffectComposer(renderer)
    ao=new N8AOPass(scene,camera,innerWidth,innerHeight)
    ao.setQualityMode('Medium')
    Object.assign(ao.configuration,{aoRadius:.33,distanceFalloff:1.55,intensity:.57,gammaCorrection:false,halfRes:true,denoiseRadius:6,color:new T.Color('#253047')})
    composer.addPass(ao)
    composer.addPass(new SMAAPass())
    composer.addPass(new OutputPass())
  }
  let panoRatio=1
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    // The movie is captured at the exact output dimensions. Keep the
    // interactive GPU budget independent of the offline camera.
    const film=raw&&search.has('film')
    renderer.setPixelRatio(film?1:panorama?panoRatio:Math.min(Math.max(window.devicePixelRatio,quality==='studio'?1.4:1),quality==='studio'?1.65:1.25,Math.sqrt(4.5e6/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight,false)
    if(quality==='studio' && !composer)post()
    composer?.setPixelRatio(renderer.getPixelRatio())
    composer?.setSize(innerWidth,innerHeight)
    const h=Math.max(5.5,4/camera.aspect)
    Object.assign(mapCam,{left:-h*camera.aspect,right:h*camera.aspect,bottom:-h,top:h})
    mapCam.updateProjectionMatrix()
  }
  resize()
  mapCam.position.set(0,12,0)
  mapCam.up.set(0,0,-1)
  mapCam.lookAt(0,0,0)
  const blank=new T.Color(0x10232f)
  let plan=false
  const fine=raw||search.has('nofine')?null:stillImage(renderer,camera)
  const tap=scene.getObjectByName('Running tap')
  const visibleArea=new T.Frustum(),vp=new T.Matrix4(),flowArea=new T.Sphere(new T.Vector3(),.32)
  function movingWater(){
    if(!tap?.visible||plan||world.sphere?.active||world.study)return false
    if(panorama)return true
    tap.getWorldPosition(flowArea.center)
    flowArea.center.y-=.20
    visibleArea.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    return visibleArea.intersectsSphere(flowArea)
  }
  const monitor=raw?null:liveMonitor(renderer,scene)
  const world={
    scene,renderer,fine,monitor,movingWater,slots,actions,grips,exhibits,details,batchInfo,ctx,obstacles,dynamic,camera,mapCam,resize,receiverCount,
    get view(){return plan?mapCam:camera},
    setPanoRatio(r){if(r!==panoRatio){panoRatio=r;resize()}},
    get quality(){return quality},
    qualityMode(q){quality=q;resize()},
    get plan(){return plan},
    set plan(value){
      plan=value
      slots.ceiling.visible=!plan
      if(yard)yard.visible=!plan
      scene.background=plan?blank:bg
    },
    render(dt,s,settled=false,monitorOnly=false){
      const auxiliary=!plan&&!world.study&&!world.sphere?.active&&monitor?.active()
      if(monitorOnly&&!auxiliary)return
      if(!settled||world.sphere?.active||plan||world.study)fine?.reset()
      if(world.sphere?.active)return world.sphere.paint()
      // These three monitors can follow a reading while the optical exhibits
      // continue to receive their own independent simulation state.
      const readingDisplay=passiveDisplay(world,s)
      if(readingDisplay)s={...s,readingDisplay}
      for(const fn of updates)fn(dt,s)
      adjustDaylight()
      try{
        prop.mount(world.handPose,shadowState)
        shadowState.update(Boolean(world.study))
        if(auxiliary)monitor.draw(auxiliary,s,monitorOnly)
        if(monitorOnly)return
        beginGlassFrame(search.has('simpleglass')?null:renderer,!world.study&&!plan&&quality==='studio'?ao.beautyRenderTarget:null)
        if(world.study){
          const mapping=renderer.toneMapping,exposure=renderer.toneMappingExposure
          renderer.toneMapping=T.NeutralToneMapping
          renderer.toneMappingExposure=gi?1.025:.92
          try{world.study(dt)}finally{renderer.toneMapping=mapping;renderer.toneMappingExposure=exposure}
        }else{
          const room=()=>!plan&&quality==='studio'?composer.render(dt):renderer.render(scene,world.view)
          if(!prop.held&&focusing){focusing.discard();focusing=null}
          const draw=prop.held?()=>{
            focusing??=handFocus(renderer,scene,camera)
            focusing.draw(prop.held,world.handPose,room)
          }:room
          if(fine&&settled&&!plan)fine.run(draw)
          else draw()
        }
      }finally{prop.restore()}
    }
  }
  let focusing
  const prop=handLayer(world)
  world.worktops=worktops(world,shadowState)
  inform(.96)
  return world
}
