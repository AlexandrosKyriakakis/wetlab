// Adapted from Claude Opus 5.6's optical finish and shadow-cache pass.
// Keep the colour of the label artwork, the glass and the individual finishes.
import * as T from 'three'
export function finishes(scene,slots){
  const seen=new Set([slots.floorMat])
  scene.traverse(o=>{
    if(!o.isMesh)return
    if(o.name==='Glazing')o.material.forceSinglePass=true
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(seen.has(m))continue
      seen.add(m)
      if(m.isMeshBasicMaterial&&!m.map&&m.color.getHex()===0xfffefa){
        m.color.setRGB(3.6,3.54,3.38)
      }
      if(!m.isMeshStandardMaterial||m.transparent)continue
      const c=m.color,l=c.r*.2126+c.g*.7152+c.b*.0722
      const hi=Math.max(c.r,c.g,c.b),lo=Math.min(c.r,c.g,c.b)
      if(!m.map&&c.b>=c.r&&hi>0&&(hi-lo)<hi*(l<.08?.49:.27)){
        c.lerp(new T.Color(l,l,l),.54)
      }
      if(m===slots.paintMat)c.multiply(new T.Color(1,.992,.962))
      if(m.roughnessMap||m.metalnessMap)continue
      if(m.metalness<.18)m.metalness=0
      else if(m.metalness>.38&&l<.037){
        m.metalness=0
        m.roughness=Math.max(m.roughness,.34)
      }
    }
  })
}

// The observer can walk around a still room without changing light-space
// depth. Refresh immediately on actions and changes to moving hierarchies.
// The separate turntable has independent lighting and its own render loop.
export function shadowCache(scene,renderer){
  const nodes=new Set()
  scene.traverse(o=>{
    if(o.userData.dynamic)o.traverse(c=>nodes.add(c))
  })
  const values=new Float32Array(11)
  const prior=new Float32Array(nodes.size*11).fill(NaN)
  let force=2,studying=false
  function update(study){
    const map=renderer.shadowMap
    if(study!==studying){studying=study;force=2}
    map.autoUpdate=study
    if(study)return
    let dirty=force>0,offset=0
    for(const o of nodes){
      o.position.toArray(values,0)
      o.quaternion.toArray(values,3)
      o.scale.toArray(values,7)
      values[10]=o.visible?1:0
      for(let i=0;i<11;i++){
        if(values[i]!==prior[offset+i]){
          prior.set(values,offset)
          dirty=true
          break
        }
      }
      offset+=11
    }
    if(dirty)map.needsUpdate=true
    if(force>0)force--
  }
  return {update,dirty(){force=2}}
}
