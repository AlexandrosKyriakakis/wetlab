// A temporary viewing pose for empty props. The original transforms remain
// authoritative. Material and geometry are never copied or rescaled.
import * as T from 'three'
import {equipment,plainName,productFor,atStation} from '../products.js'
const V=(...a)=>new T.Vector3(...a)
const references=new Map(equipment.map(r=>[r.key,r]))
const extras=[
  ['desk','jotter','Retractable pen','Pen'],
  ['desk','maul','MAULflexx A4 clipboard','Clipboard'],
  ['ppe','rush','Protective eyewear','Glasses'],
  ['rack','jotter','Retractable pen','Pen'],
  ['rack','maul','MAULflexx A4 clipboard','Clipboard']
]
const variants=['amber','kimble','beaker','flask','rush','jotter','maul']
const kinds={amber:'Amber bottle',kimble:'Clear bottle',flask:'Flask',beaker:'Beaker'}
const missing=g=>!g||!g.visible||g.getObjectByName('Water tint')||g.getObjectByName('Illustrative water surface')
export function choices(w){
  if(w.heldProps)return w.heldProps
  const all=[]
  function add(id,index,key,node,label){
    if(missing(node))return
    const code=[id,index,key].join('-')
    const title=plainName(references.get(key))
    const size=node.name.match(/^\d+ mL/)?.[0]
    const name=label+(size?' · '+size:'')+(id==='rack'&&key==='maul'?' · Set 100':'')
    all.push({id,index,key,node,label,code,title,size,record:atStation(id,references.get(key)),name})
  }
  for(const id of ['bottles','glass'])for(const [i,g] of (w.exhibits.get(id)||[]).entries()){
    const k=productFor(id,g)?.key
    if(kinds[k])add(id,i,k,g,kinds[k])
  }
  for(const [id,key,name,label] of extras){
    const g=w.exhibits.get(id)?.[0]
    if(g)add(id,0,key,g.getObjectByName(name),label)
  }
  const main=variants.map(k=>{
    const candidates=all.filter(o=>o.key===k)
    return candidates.find(o=>o.size===(k==='kimble'?'500 mL':'250 mL'))||candidates[0]
  }).filter(Boolean)
  const byId=new Map(all.map(a=>[a.code,a]))
  w.heldProps={all,main,byId}
  return w.heldProps
}

export function eligible(w,id,group,preferred){
  if(!['glass','bottles','desk','ppe','rack'].includes(id))return []
  const {all,main}=choices(w)
  if(id==='desk'||id==='ppe'||id==='rack'){
    const items=all.filter(v=>v.id===id)
    const exact=items.find(v=>v.key===preferred)
    return exact?[exact]:items
  }
  const hit=all.find(o=>o.node===group)
  if(hit)return [hit]
  // Offer a dry example by its own name if the clicked object contains
  // illustrative liquid. The selection visibly changes to this other object.
  const key=productFor(id,group)?.key
  return main.filter(o=>o.key===key)
}

// Compute local bounds of the visible solids, excluding the contact shadow.
export function handBounds(item){
  const g=item.node
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert()
  const box=new T.Box3()
  let r2=0
  const point=V(),toRoot=new T.Matrix4(),instance=new T.Matrix4()
  g.traverseVisible(o=>{
    if(!o.isMesh||o.userData.shadowCard||o.name.startsWith('Contact shadow'))return
    const vertices=o.geometry.attributes.position
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      toRoot.multiplyMatrices(inv,o.matrixWorld)
      if(o.isInstancedMesh){o.getMatrixAt(i,instance);toRoot.multiply(instance)}
      for(let j=0;j<vertices.count;j++){
        box.expandByPoint(point.fromBufferAttribute(vertices,j).applyMatrix4(toRoot))
        r2=Math.max(r2,point.x*point.x+point.z*point.z)
      }
    }
  })
  const scale=V()
  g.getWorldScale(scale)
  const center=box.getCenter(V()).multiply(scale)
  const span=box.getSize(V()).multiply(scale)
  const extent=Math.max(span.x,span.y,span.z)
  const reach=span.length()*.5
  return {center,span,extent,reach,scale,radial:Math.sqrt(r2)*Math.max(scale.x,scale.z)}
}

export function targetPose(eye,bounds,rotation,x,y,distance){
  const pivot=V(x,y,-distance).applyQuaternion(eye.quaternion).add(eye.position)
  const q=eye.quaternion.clone().multiply(rotation)
  const origin=pivot.clone().sub(bounds.center.clone().applyQuaternion(q))
  return {p:pivot,matrix:new T.Matrix4().compose(origin,q,bounds.scale)}
}

// Draw the actual object once, temporarily at the held location. This also
// keeps all surface shaders, lettering and view-dependent glass reflections.
// A finally block in world.render restores it before any UI ray tests.
export function handLayer(w){
  const saved=new T.Matrix4(),parent=new T.Matrix4(),stage=new T.Matrix4()
  let subject,automatic,hidden=[],before
  function mount(pose,shadows){
    if(!pose){
      if(before){shadows.dirty();before=null}
      return
    }
    const a=pose.matrix
    const item=choices(w).byId.get(pose.code)
    if(!item||!Array.isArray(a)||a.length!==16||!a.every(Number.isFinite))return
    const g=item.node
    if(!g.parent)return
    stage.fromArray(a)
    if(!before||before.code!==pose.code||!before.matrix.every((n,i)=>n===a[i]))shadows.dirty()
    before=pose
    g.updateWorldMatrix(true,false)
    parent.copy(g.parent.matrixWorld).invert()
    saved.copy(g.matrix)
    automatic=g.matrixAutoUpdate
    subject=g
    hidden=[]
    g.traverseVisible(o=>{
      if(o.userData.shadowCard||o.name.startsWith('Contact shadow')){hidden.push(o);o.visible=false}
    })
    for(const o of g.parent.children)if(o.userData.heldWith===item.key&&o.visible){
      hidden.push(o)
      o.visible=false
    }
    g.matrixAutoUpdate=false
    g.matrix.multiplyMatrices(parent,stage)
    g.matrixWorldNeedsUpdate=true
    g.updateMatrixWorld(true)
  }
  function restore(){
    if(!subject)return
    const g=subject
    subject=null
    g.matrix.copy(saved)
    g.matrixWorldNeedsUpdate=true
    g.updateMatrixWorld(true)
    g.matrixAutoUpdate=automatic
    for(const o of hidden)o.visible=true
    hidden=[]
  }
  return {mount,restore,get held(){return subject}}
}
