import * as T from 'three'
import {choices,handBounds} from './hand.js'
import {surfaces,toWorld,radians,firstSpace,slide,fits} from '../worktop.js'

const mil=v=>Math.ceil(v*1000-.000001)
const yAxis=new T.Vector3(0,1,0)
const pose=o=>({code:o.code,side:o.side,u:o.u,v:o.v,a:o.a})
const maxItems=12

// A display placement changes only the root matrix. The original parent,
// local transform, labels, materials, animated cap and hinge branches stay
// in the live scene. Enabling matrix updates again restores the shelf pose.
export function worktops(w,shadows){
  const pool=new Map(),placed=new Map()
  let model=[],revision=0,received='',payload
  function shape(code){
    if(pool.has(code))return pool.get(code)
    const item=choices(w).byId.get(code)
    if(!item)return
    const {span,center,radial,scale}=handBounds(item)
    const upright=['bottles','glass'].includes(item.id)
    const anchor=new T.Vector3(upright?0:center.x,center.y-span.y/2,upright?0:center.z)
    let wmm=mil(span.x), dmm=mil(span.z)
    const r=upright?mil(radial):0
    // Envelope of the temples across both animated hinges. The furthest
    // point is reached shortly before full opening. Leave its full sweep.
    if(item.key==='rush'){anchor.z=-.059276526;wmm=150;dmm=156}
    const shape={item,code,anchor,scale,w:wmm,d:dmm,r}
    pool.set(code,shape)
    return shape
  }
  function adopt(o){
    const g=o.item.node
    g.updateWorldMatrix(true,true)
    const sibling=g.parent.children.find(obj=>obj.userData.heldWith===o.item.key)
    let contact
    const visible=sibling?.visible
    if(sibling){
      // These loose contact cards belong to the folder or shelf. Leave
      // their transform in place even during a simultaneous hinge action.
      sibling.visible=false
      contact=sibling.clone()
      contact.visible=visible
      contact.name='Contact shadow · temporary'
      contact.position.copy(o.anchor)
      contact.position.y+=.001
      if(o.item.key==='rush')contact.position.z+=.037
      contact.rotation.set(-Math.PI/2,0,0)
      g.add(contact)
    }
    const original=g.matrix.clone(),automatic=g.matrixAutoUpdate
    g.matrixAutoUpdate=false
    g.userData.onWorktop=o.code
    placed.set(o.code,()=>{
      delete g.userData.onWorktop
      if(contact){contact.removeFromParent();sibling.visible=visible}
      g.matrixAutoUpdate=automatic
      if(automatic)g.updateMatrix()
      else g.matrix.copy(original)
      g.matrixWorldNeedsUpdate=true
      g.updateMatrixWorld(true)
    })
  }
  const staged=new T.Matrix4(),orientation=new T.Quaternion(),offset=new T.Vector3(),position=new T.Vector3()
  function apply(next){
    const keep=new Set(next.map(o=>o.code))
    for(const [code,undo] of placed)if(!keep.has(code)){undo();placed.delete(code)}
    for(const o of next){
      if(!placed.has(o.code))adopt(o)
      const g=o.item.node
      orientation.setFromAxisAngle(yAxis,-surfaces[o.side].axis*Math.PI/2+radians(o.a))
      offset.copy(o.anchor).applyQuaternion(orientation)
      position.fromArray(toWorld(o)).sub(offset)
      staged.compose(position,orientation,o.scale)
      g.parent.updateWorldMatrix(true,false)
      g.matrix.copy(g.parent.matrixWorld).invert().multiply(staged)
      g.matrixWorldNeedsUpdate=true
      g.updateMatrixWorld(true)
    }
    model=next
    payload={revision:++revision,items:model.map(pose)}
    shadows.dirty()
    w.fine?.reset()
  }
  function add(code,side=0){
    const item=shape(code)
    if(!item||!surfaces[side])return
    const same=model.find(o=>o.code===code)
    if(same?.side===side)return same
    if(!same&&model.length>=maxItems)return
    const rest=model.filter(o=>o!==same)
    const p=firstSpace({...item,side},rest)
    if(p)apply([...rest,p])
    return p
  }
  function move(code,u,v,a){
    const original=model.find(o=>o.code===code)
    if(!original)return
    const p=slide(original,model,u,v,a)
    if(p.u!==original.u||p.v!==original.v||p.a!==original.a)apply(model.map(o=>o===original?p:o))
    return p
  }
  function remove(code){
    if(placed.has(code))apply(model.filter(o=>o.code!==code))
  }
  function receive(epoch,values){
    const key=epoch+'/'+(values?.revision??0)
    if(key===received)return
    const arr=values?.items||[]
    if(!Array.isArray(arr)||arr.length>maxItems)return
    const next=[]
    for(const p of arr){
      if(!p||![0,1].includes(p.side)||![p.u,p.v,p.a].every(Number.isFinite)||Math.abs(p.a)>180)return
      const o=shape(p.code)
      if(!o||next.some(a=>a.code===p.code))return
      const candidate={...o,...pose(p)}
      if(!fits(candidate,next))return
      next.push(candidate)
    }
    received=key
    if(next.length||model.length)apply(next)
  }
  function restore(arr){
    const records=arr.map(p=>({...shape(p.code),...p}))
    if(records.every(p=>fits(p,records)))apply(records)
  }
  return {shape,add,move,remove,receive,restore,maxItems,
    get portable(){return choices(w).all.map(o=>o.node)},
    clear:side=>apply(side===undefined?[]:model.filter(o=>o.side!==side)),
    find:code=>model.find(o=>o.code===code),get items(){return model},get data(){return payload}}
}
