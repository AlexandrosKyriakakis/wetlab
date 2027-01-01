import {DirectionalLight,HemisphereLight,EquirectangularReflectionMapping} from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {photoLights} from './studio-fits.js'
import {studioShade} from './studio-shade.js'
import {outsideRoom} from '../scene/visibility.js'

// The room's walls, precomputed irradiance and reflected ceiling panels
// have no position in object space. Share a neutral studio map between
// the inspection, split photo, actual-size and exploded views instead.
let pending
function environment(){
  if(!pending)pending=new HDRLoader().loadAsync('/references/materials/room.hdr').then(image=>{
    image.mapping=EquirectangularReflectionMapping
    return image
  }).catch(()=>{pending=null;return null})
  return pending
}
export function studioLight(scene,dialog,redraw){
  let closed=false
  const standard=new URLSearchParams(location.search).has('standardLight')
  const shade=studioShade()
  const materials=new Map(),layers=new WeakMap()
  const key=new DirectionalLight(0xfffcf8,1.9),rim=new DirectionalLight(0xf6fbff,2)
  key.position.set(-3,6,5)
  rim.position.set(2,4,-3)
  const fill=new HemisphereLight(0xffffff,0xeeeef1,1.35)
  scene.add(key,rim,fill)
  dialog.dataset.lighting='fill'
  environment().then(image=>{
    if(closed||!image)return
    scene.environment=image
    scene.environmentIntensity=.84
    key.intensity=.65
    rim.intensity=.54
    fill.intensity=.49
    dialog.dataset.lighting='studio'
    redraw(.22)
  })
  function material(source){
    if(Array.isArray(source)){
      if(!layers.has(source))layers.set(source,source.map(material))
      return layers.get(source)
    }
    const m=outsideRoom(source)
    if(!m?.isMeshStandardMaterial)return m
    if(!materials.has(m)){
      const copy=m.clone()
      copy.defines={...m.defines,MONETA_OBJECT_VIEW:1}
      copy.onBeforeCompile=m.onBeforeCompile
      copy.onBeforeRender=m.onBeforeRender
      copy.customProgramCacheKey=m.customProgramCacheKey
      // The room still owns all texture maps and indicators.
      copy.color=m.color
      copy.emissive=m.emissive
      shade.apply(copy,m)
      materials.set(m,copy)
    }
    return materials.get(m)
  }
  function dispose(){
    closed=true
    shade.dispose()
    for(const copy of materials.values())copy.dispose()
    materials.clear()
    scene.environment=null
  }
  function render(renderer,scene,camera,fit){
    const profile=fit&&scene.environment&&!standard&&photoLights[fit.ref+'-'+fit.which]
    if(!profile)return shade.render(renderer,scene,camera)
    const [energy,yaw,pitch]=profile,degree=Math.PI/180
    scene.environmentRotation.set(pitch*degree,yaw*degree,0,'YXZ')
    scene.environmentIntensity=.84*energy
    key.intensity=.65*energy
    rim.intensity=.54*energy
    fill.intensity=.49*energy
    try{shade.render(renderer,scene,camera)}
    finally{
      scene.environmentRotation.set(0,0,0,'XYZ')
      scene.environmentIntensity=.84
      key.intensity=.65
      rim.intensity=.54
      fill.intensity=.49
    }
  }
  return {material,dispose,render}
}
