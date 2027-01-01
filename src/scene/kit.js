import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const unitBox=new T.BoxGeometry(1,1,1), unitPlane=new T.PlaneGeometry(1,1)
const shapes=new Map(), types=new Map()
function reuse(pool,k,create){
  if(!pool.has(k)) pool.set(k,create())
  return pool.get(k)
}
export function group(parent,name,x=0,y=0,z=0,ry=0){
  const g=new T.Group()
  g.name=name
  g.position.set(x,y,z)
  g.rotation.y=ry
  if(parent)parent.add(g)
  return g
}
export function mat(color,roughness=.55,metalness=0,extra={}){
  return new T.MeshStandardMaterial({color,roughness,metalness,...extra})
}
function make(parent,geometry,material,x,y,z){
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z)
  m.castShadow=m.receiveShadow=!material.transparent
  if(parent)parent.add(m)
  return m
}
export function box(parent,material,w,h,d,x=0,y=0,z=0,radius=0){
  const r=Math.min(w*.499,h*.499,d*.499,radius||0)
  const geometry=r>0? reuse(shapes,[w,h,d,r].join(':'),()=>new RoundedBoxGeometry(w,h,d,r>=.016?3:1,r)):unitBox
  const mesh=make(parent,geometry,material,x,y,z)
  if(geometry===unitBox)mesh.scale.set(w,h,d)
  return mesh
}
export function cyl(parent,material,radius,height,x=0,y=0,z=0,segments=24){
  const geometry=reuse(shapes,'c'+segments,()=>new T.CylinderGeometry(1,1,1,segments))
  const mesh=make(parent,geometry,material,x,y,z)
  mesh.scale.set(radius,height,radius)
  return mesh
}
const up=new T.Vector3(0,1,0)
export function rod(parent,material,radius,a,b,segments=12){
  const start=new T.Vector3(...a),end=new T.Vector3(...b),dir=end.clone().sub(start)
  const mesh=cyl(parent,material,radius,dir.length(),...start.lerp(end,.5).toArray(),segments)
  mesh.quaternion.setFromUnitVectors(up,dir.normalize())
  return mesh
}
export function text(parent,string,w,h,x=0,y=0,z=0,opts={}){
  let {color='#122635',bg=null,weight=600,font='Arial',align='center',size=.72}=opts
  const k=JSON.stringify([string,w/h,opts])
  const m=reuse(types,k,()=>{
    const c=document.createElement('canvas')
    c.width=Math.min(1536,Math.max(96,Math.round(96*w/h)))
    c.height=Math.min(768,Math.round(c.width*h/w))
    const ctx=c.getContext('2d')
    if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)}
    ctx.fillStyle=color
    ctx.font=weight+' '+Math.round(c.height*size)+'px '+font
    ctx.textAlign=align
    ctx.textBaseline='middle'
    ctx.fillText(String(string),align==='center'?c.width/2:align==='left'?2:c.width-2,c.height*.54,c.width*.985)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=4
    return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false})
  })
  const obj=make(parent,unitPlane,m,x,y,z)
  obj.scale.set(w,h,1)
  obj.name=String(string)
  return obj
}
export function shadow(parent,x,y,z,w,d,opacity=.23){
  const m=reuse(types,'s'+opacity,()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=128
    const ctx=canvas.getContext('2d')
    const g=ctx.createRadialGradient(64,64,0,64,64,64)
    for(const [pos,a] of [[0,1],[.48,.8],[.72,.35],[.91,.05],[1,0]])g.addColorStop(pos,'rgba(9,17,28,'+a+')')
    ctx.fillStyle=g
    ctx.fillRect(0,0,128,128)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    return new T.MeshBasicMaterial({map,opacity,transparent:true,depthWrite:false})
  })
  const obj=make(parent,unitPlane,m,x,y+.001,z)
  obj.scale.set(w,d,1)
  obj.rotation.x=-Math.PI*.5
  obj.userData.shadowCard=true
  obj.name='Contact shadow'
  return obj
}
