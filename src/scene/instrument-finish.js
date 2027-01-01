/**
 * Decorative surfaces for the instrument exteriors. All paths and labels are
 * redrawn here in local millimetres. The photographs stay in the library.
 */
import * as T from 'three'
import {group} from './kit.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const mm=.001, turn=2*Math.PI
const plate=new T.PlaneGeometry(1,1)
const prints=new Map()

// Each graphic uses one textured surface. Small labels on a shared piece of
// fascia can stay sharp with a single draw. Coordinates start at the centre.
export function print(p,name,w,h,x,y,z,paint,curvature=0){
  const key=name+'|'+w+'|'+h
  let material=prints.get(key)
  if(!material){
    const sheet=document.createElement('canvas')
    const density=Math.min(28,1536/Math.max(w,h))
    sheet.width=Math.ceil(w*density)
    sheet.height=Math.ceil(h*density)
    const pen=sheet.getContext('2d')
    if(!pen?.beginPath)return group(p,name,x*mm,y*mm,z*mm)
    pen.translate(sheet.width/2,sheet.height/2)
    pen.scale(sheet.width/w,sheet.height/h)
    pen.lineCap='round'
    pen.lineJoin='round'
    function word(s,dx,dy,height,colour='#1a2026',bold=500,italic=false,width=Infinity){
      pen.save()
      pen.textAlign='center'
      pen.textBaseline='middle'
      pen.fillStyle=colour
      pen.font=(italic?'italic ':'')+bold+' '+height*10+'px Arial, sans-serif'
      pen.translate(dx,dy)
      pen.scale(.1,.1)
      if(Number.isFinite(width)){
        const len=pen.measureText(s).width
        if(len)pen.scale(width*10/len,1)
      }
      pen.fillText(s,0,.4*height)
      pen.restore()
    }
    function line(stroke,weight,...xy){
      pen.beginPath()
      pen.moveTo(xy[0],xy[1])
      for(let i=2;i<xy.length;i+=2)pen.lineTo(xy[i],xy[i+1])
      pen.strokeStyle=stroke
      pen.lineWidth=weight
      pen.stroke()
    }
    function dot(dx,dy,r,c){
      pen.beginPath();pen.arc(dx,dy,r,0,turn)
      pen.fillStyle=c;pen.fill()
    }
    function ring(dx,dy,r,c,weight,a=0,b=turn){
      pen.beginPath();pen.arc(dx,dy,r,a,b)
      pen.strokeStyle=c;pen.lineWidth=weight;pen.stroke()
    }
    paint({pen,word,line,dot,ring})
    const map=new T.CanvasTexture(sheet)
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
      toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    prints.set(key,material)
  }
  const geo=curvature?new T.CylinderGeometry(curvature*mm,curvature*mm,h*mm,
    Math.ceil(w/curvature*18),1,true,-.5*w/curvature,w/curvature):plate
  const obj=new T.Mesh(geo,material)
  obj.name=name
  obj.position.set(x*mm,y*mm,z*mm)
  if(!curvature)obj.scale.set(w*mm,h*mm,1)
  p.add(obj)
  return obj
}

// A single scalloped skin makes the serrations read at glancing angles.
export function flutes(p,m,r,h,x,y,z,count=48,depth=.68){
  const pos=[],uv=[],faces=[]
  for(let i=0;i<=count*4;i++){
    const a=turn*i/(count*4)
    const d=i%4<2?r-depth:r
    for(const j of [0,1]){
      pos.push(d*mm*Math.cos(a),(j-.5)*h*mm,d*mm*Math.sin(a))
      uv.push(i/(count*4),j)
    }
    if(i>0){
      const o=2*i
      faces.push(o-2,o-1,o,o-1,o+1,o)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces);geo.computeVertexNormals()
  const obj=new T.Mesh(geo,m)
  obj.position.set(x*mm,y*mm,z*mm)
  obj.name='Ribbed outer skin'
  obj.castShadow=obj.receiveShadow=true
  p.add(obj)
  return obj
}

const cube=new T.BoxGeometry(mm,mm,mm)
// Rows of ribs, engraved marks and cutouts share one rigid mesh per surface.
export function copies(p,name,material,boxes){
  const part=new T.InstancedMesh(cube,material,boxes.length)
  const transform=new T.Object3D()
  for(const [i,[w,h,d,x,y,z,rx=0,ry=0,rz=0]] of boxes.entries()){
    transform.scale.set(w,h,d)
    transform.position.set(x*mm,y*mm,z*mm)
    transform.rotation.set(rx,ry,rz)
    transform.updateMatrix()
    part.setMatrixAt(i,transform.matrix)
  }
  part.receiveShadow=true
  part.name=name
  p.add(part)
  return part
}

export function nikon(p,x,y,z,side){
  const obj=print(p,'Nikon · prism mark',25,8,x,y,z,
    ({word})=>word('Nikon',0,0,7,'#f1f3f5',900,true,21.5))
  obj.rotation.y=side*Math.PI/2
  return obj
}

export function dell({word,line,ring},colour,round){
  if(round)ring(0,0,23.5,colour,2.4)
  // The E lies on the diagonal between the D and the two upright Ls.
  word('D',-13.35,0,14.7,colour,900,false,11.1)
  line(colour,2.45,-2.5,-5.45,-8.7,-.85,-2.07,5.04,4.2,.43)
  line(colour,2.45,-5.57,2.07,.23,-2.23)
  for(const x of [6.05,13.7])line(colour,2.46,x,-4.75,x,4.4,x+5.25,4.4)
}

export function ohaus({word,pen}){
  const red='#e40e34'
  pen.fillStyle=red
  pen.beginPath()
  pen.moveTo(-8,-7.3)
  pen.lineTo(.9,-7.3)
  pen.quadraticCurveTo(-3,-6.7,-6.2,-2.7)
  pen.closePath();pen.fill()
  pen.beginPath()
  pen.moveTo(8,1.9);pen.lineTo(-1.3,1.9)
  pen.quadraticCurveTo(3.2,1.4,6.1,-3.1)
  pen.closePath();pen.fill()
  pen.beginPath()
  pen.ellipse(0,-2.7,5.95,3.98,-.53,0,turn)
  pen.fill()
  word('OHAUS',0,4.6,3.95,red,900,true,15.2)
}

// Keep all measurement groups, picking landmarks and moving parts independent.
// Bucketing by material at these boundaries lets the small fasteners, wheel
// components and contact feet share a draw in both the room and Object View.
const preserved=new Set([
  'Power lead','Signal lead','Cable jacket','Sloped keypad','Weighing pan',
  'Closed upper cover','Closed faceplate','Concentric focus wheel','Objective barrel',
  'Curved rear grip','Eyepiece tube','One-piece white stand','Mechanical stage',
  'P2425H · panel','P2425H · pedestal'
])
export function batchInstrument(root){
  root.updateWorldMatrix(true,true)
  const batches=new Map()
  function visit(o,owner){
    if(o.userData.dynamic||o.userData.shadowCard||o.isInstancedMesh)return
    if(preserved.has(o.name)){
      if(!o.isGroup)return
      owner=o
      o.userData.layer=o.name
    }
    if(o.isMesh&&!o.children.length&&o.visible&&!o.material.transparent&&!o.material.map){
      if(!batches.has(owner))batches.set(owner,new Map())
      const byMaterial=batches.get(owner)
      if(!byMaterial.has(o.material))byMaterial.set(o.material,[])
      byMaterial.get(o.material).push(o)
    }
    for(const child of o.children)visit(child,owner)
  }
  visit(root,root)
  const matrix=new T.Matrix4()
  for(const [owner,byMaterial] of batches){
    const inverse=owner.matrixWorld.clone().invert()
    for(const [m,meshes] of byMaterial){
      if(meshes.length<2)continue
      const chunks=meshes.map(o=>{
        const geo=o.geometry.clone()
        if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
        return geo.applyMatrix4(matrix.multiplyMatrices(inverse,o.matrixWorld))
      })
      const combined=mergeGeometries(chunks)
      for(const geo of chunks)geo.dispose()
      if(!combined)continue
      const single=new T.Mesh(combined,m)
      single.name=owner.name+' · fittings'
      single.castShadow=single.receiveShadow=true
      owner.add(single)
      for(const o of meshes)o.removeFromParent()
    }
  }
}
