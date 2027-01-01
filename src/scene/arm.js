/*
 * A hand-keyed museum animation. The glTF has artist pivots, not a robot
 * model. All transforms belong to this particular illustration, and the
 * only clock is the viewer's replay cursor. No device interface.
 *
 * FR3 visual meshes © Franka Robotics. See references/robot/{LICENSE,NOTICE}
 * and the glTF asset extras for the conversion and simplification notices.
 */
import * as T from 'three'
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { box, cyl, mat, group, shadow, text } from './kit.js'
import { benchOffset, createCarrier } from './optical.js'

const { lerp, smootherstep, DEG2RAD } = T.MathUtils
const HOME = -53, RIGHT = 32.619243, LEFT = -RIGHT
const BASE_Z = benchOffset.z + .03
const RACK_X = benchOffset.x + .32, READER_X = benchOffset.x - .32, DOCK_Z = benchOffset.z + .53

// Directed animation in chapter time. Flat spans let the fingers finish
// closing before the cassette lifts, even during reverse scrubbing.
const turn = [
  [0, HOME], [.29, HOME], [1.435, RIGHT], [1.95, RIGHT],
  [2.47, LEFT], [2.90, LEFT], [3.36, HOME], [3.52, HOME],
  [3.985, LEFT], [4.32, LEFT], [4.68, RIGHT], [4.9, RIGHT], [5.82, HOME]
]
const rise = [
  [0, 1], [1.415, 1], [1.71, 0], [1.8, 0], [2.095, 1],
  [2.385, 1], [2.68, 0], [2.8, 0], [3.045, 1],
  [3.975, 1], [4.14, 0], [4.2, 0], [4.395, 1],
  [4.605, 1], [4.8, 0], [4.85, 0], [5.045, 1]
]
const fingers = [
  [0, 0], [1.71, 0], [1.8, 1], [2.68, 1], [2.8, 0],
  [4.14, 0], [4.2, 1], [4.8, 1], [4.85, 0]
]
const settle = [
  [0, 1], [.25, 1], [1.39, 0], [2.905, 0], [3.38, .94],
  [3.52, .94], [3.98, 0], [4.97, 0], [5.79, 1]
]

function sample(keys, t) {
  for (let i=1; i<keys.length; i++) {
    if (t > keys[i][0]) continue
    const [a,x] = keys[i-1], [b,y] = keys[i]
    return x === y ? x : lerp(x, y, smootherstep(t, a, b))
  }
  return keys[keys.length-1][1]
}

// Intermediate silhouette keys keep the descent close to vertical. The
// artist's local angles are relative to the neutral side-view illustration.
const shoulder = new T.CubicInterpolant(
  [0, .0795, .145, .2525, .3235, .4635, .669, .8035, 1],
  [-15.019, -13.635, -12.575, -10.977, -10.028, -8.414, -6.68, -5.97, -5.586], 1
)
const sleeve = new T.CubicInterpolant(
  [0, .0795, .145, .2525, .3235, .4635, .669, .8035, 1],
  [-40.9606, -38.8, -37, -34, -32, -28, -22, -18, -12], 1
)

/*
 * Detail pass. The ten source meshes are unchanged. Cut the white shell
 * surfaces locally for the dimples and parting lines visible in robot-21/22.
 * All dimensions here are visual estimates in millimetres. Nothing is drawn
 * from a machine model. The same patches work on both display resolutions.
 */
const V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const circle = (count,fn)=>Array.from({length:count},(_,i)=>fn(i*2*Math.PI/count,i))

function shellDetail(part, seam, wells, bolts) {
  const mesh = new T.Mesh(part.geometry,part.material)
  const { position,normal } = mesh.geometry.attributes
  const verts = [], indices = []
  function add(p,n,k=1) {
    verts.push({p,n,k})
    return verts.length-1
  }
  for(let i=0;i<position.count;i++) {
    const p=V().fromBufferAttribute(position,i).multiplyScalar(1000)
    add(p,V().fromBufferAttribute(normal,i))
  }
  let faces = Array.from(mesh.geometry.index.array)
  const tri = (arr,polygon)=>{
    for(let i=2;i<polygon.length;i++)arr.push(polygon[0],polygon[i-1],polygon[i])
  }
  // Divide one convex polygon by a plane. Share the vertices on both sides
  // so hard shadows and exported meshes stay attached to the original skin.
  function divide(poly,dist) {
    const a=[],b=[]
    let i=poly.at(-1),v=dist(verts[i])
    for(const j of poly) {
      const w=dist(verts[j])
      if((v<0&&w>0)||(w<0&&v>0)) {
        const f=v/(v-w),p=verts[i],q=verts[j]
        const id=add(p.p.clone().lerp(q.p,f),p.n.clone().lerp(q.n,f).normalize(),lerp(p.k,q.k,f))
        a.push(id);b.push(id)
      }
      if(w<=0)a.push(j)
      if(w>=0)b.push(j)
      i=j;v=w
    }
    return [a,b]
  }
  const closeTo=(p,a,b,c,r)=>
    !(a>p+r&&b>p+r&&c>p+r || a<p-r&&b<p-r&&c<p-r)
  for(const [side,u,v,rx,ry,depth,head] of wells) {
    // Locate the visible surface rather than placing flat dots on a curved
    // shell. The bevel and well follow the source normals around their rim.
    const axis='xyz'.indexOf(side.at(-1))
    const sign=side.startsWith('-')?-1:1
    const start=[u,v]
    start.splice(axis,0,500*sign)
    const ray=new T.Raycaster(V(...start).multiplyScalar(.001),V().setComponent(axis,-sign))
    const hit=ray.intersectObject(mesh,false)[0]
    if(!hit)continue
    const o=hit.point.multiplyScalar(1000),n=hit.normal.clone().normalize()
    const ex=(axis===0?V(0,0,1):V(1)).projectOnPlane(n).normalize(),ey=n.clone().cross(ex)
    const sides=16, r=Math.max(rx,ry)*1.24
    const planes=circle(sides,a=>{
      const d=ex.clone().multiplyScalar(Math.cos(a)/rx).addScaledVector(ey,Math.sin(a)/ry)
      const offset=o.dot(d)+Math.cos(Math.PI/sides)
      return vert=>vert.p.dot(d)-offset
    })
    const boundary=[], next=[]
    for(let i=0;i<faces.length;i+=3) {
      const ia=faces[i],ib=faces[i+1],ic=faces[i+2]
      const a=verts[ia],b=verts[ib],c=verts[ic]
      if(!closeTo(o.x,a.p.x,b.p.x,c.p.x,r) ||
         !closeTo(o.y,a.p.y,b.p.y,c.p.y,r) ||
         !closeTo(o.z,a.p.z,b.p.z,c.p.z,r) ||
         n.dot(a.n)+n.dot(b.n)+n.dot(c.n)<1.15 ||
         planes.some(f=>f(a)>0&&f(b)>0&&f(c)>0)) {
        next.push(ia,ib,ic)
        continue
      }
      let poly=[ia,ib,ic]
      for(const check of planes){
        if(!poly.length)break
        if(!poly.some(j=>check(verts[j])>0))continue
        const [inside,outside]=divide(poly,check)
        tri(next,outside)
        poly=inside
      }
      for(const id of poly) {
        const vert=verts[id]
        if(!planes.some(f=>Math.abs(f(vert))<1e-6))continue
        const offset=vert.p.clone().sub(o)
        const angle=Math.atan2(offset.dot(ey)/ry,offset.dot(ex)/rx)
        boundary.push({angle,id})
      }
    }
    boundary.sort((a,b)=>a.angle-b.angle)
    let rim=boundary.filter((v,i)=>!i||v.angle-boundary[i-1].angle>1e-5).map(v=>v.id)
    if(rim.length<sides)continue
    const slant=rx>ry*1.25?ex.clone().multiplyScalar(-Math.sign(u)*rx*.74):
      ry>rx*1.25?ey.clone().multiplyScalar(-Math.sign(v-82)*ry*.66):V()
    const wall = rim.map(id=>{
      const {p,n:normal}=verts[id]
      const offset=p.clone().sub(o).projectOnPlane(n)
      const inward = ex.clone().multiplyScalar(-offset.dot(ex)/(rx*rx))
        .addScaledVector(ey,-offset.dot(ey)/(ry*ry)).normalize()
      return {p,offset,inward,normal}
    })
    // White rolled lip, then a soft falloff into the shaded cavity.
    for(const [scale,z,mix,light] of [[.93,.085,.42,.90],[.83,.24,.82,.62],[.68,1,.97,.30]]) {
      const inner=wall.map(({p,offset,inward,normal})=>{
        const pt=o.clone().addScaledVector(offset,scale)
          .addScaledVector(n,-depth*z+(1-z)*p.clone().sub(o).dot(n)).addScaledVector(slant,z)
        return add(pt,normal.clone().lerp(inward,mix).normalize(),light)
      })
      for(let i=0;i<rim.length;i++) {
        const j=(i+1)%rim.length
        next.push(rim[i],rim[j],inner[j],rim[i],inner[j],inner[i])
      }
      rim=inner
    }
    const floor=o.clone().addScaledVector(n,-depth).add(slant)
    const center=add(floor,n,.066)
    for(let i=0;i<rim.length;i++)next.push(rim[i],rim[(i+1)%rim.length],center)
    if(head)bolts.push([floor,n,head])
    faces=next
  }
  // A parting line follows the actual surface. Its centre sits below the
  // surrounding finish so the line catches both grazing light and shadow.
  if(seam) {
    const w=.34
    for(let i=0;i<faces.length;i+=3) {
      const a=faces[i],b=faces[i+1],c=faces[i+2]
      const x=seam(verts[a].p),y=seam(verts[b].p),z=seam(verts[c].p)
      if(!closeTo(0,x,y,z,w)) {
        indices.push(a,b,c)
        continue
      }
      let poly=[a,b,c]
      for(const cut of [-w,0,w]) {
        if(!poly.length)break
        const [low,high]=divide(poly,t=>seam(t.p)-cut)
        tri(indices,low)
        poly=high
      }
      tri(indices,poly)
    }
    for(const v of verts) {
      const a=Math.max(0,1-Math.abs(seam(v.p))/w)
      v.k*=1-.94*a
      v.p.addScaledVector(v.n,-.135*a)
    }
  } else {
    for(const i of faces)indices.push(i)
  }
  const xyz=[],ns=[],rgb=[],idx=[],lookup=new Int32Array(verts.length).fill(-1)
  for(const i of indices) {
    if(lookup[i]<0) {
      lookup[i]=xyz.length/3
      const {p,n,k}=verts[i]
      xyz.push(p.x*.001,p.y*.001,p.z*.001)
      ns.push(n.x,n.y,n.z)
      rgb.push(k,k,k)
    }
    idx.push(lookup[i])
  }
  const out=new T.BufferGeometry()
  out.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  out.setAttribute('normal',new T.Float32BufferAttribute(ns,3))
  out.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  out.setIndex(idx)
  part.geometry=out
  part.material.vertexColors=true
}

// The hex sockets share one batch per moving shell. The chamfers and recessed
// heads still read in close-up when the exhibit is exported to Blender.
function fasteners(parent, bolts, metal) {
  if(!bolts.length)return
  const p=[],rgb=[],idx=[]
  const q=(pt,k)=>{
    p.push(pt.x*.001,pt.y*.001,pt.z*.001)
    rgb.push(k,k,k)
    return p.length/3-1
  }
  for(const [center,axis,r,h=r*.46,washer=false] of bolts) {
    const x=(Math.abs(axis.x)>.95 ? V(0,0,1):V(1)).projectOnPlane(axis).normalize()
    const y=axis.clone().cross(x)
    const count=r<3&&h<1.1?12:18
    const ring=(radius,z,col,hex=false)=>circle(count,a=>{
      const side=hex?Math.cos(Math.PI/6)/Math.cos(a%(Math.PI/3)-Math.PI/6):1
      return q(center.clone().addScaledVector(axis,z).addScaledVector(x,Math.cos(a)*radius*side*r)
        .addScaledVector(y,Math.sin(a)*radius*side*r),col)
    })
    const join=(a,b)=>{
      for(let i=0;i<count;i++) {
        const j=(i+1)%count
        idx.push(a[i],a[j],b[j],a[i],b[j],b[i])
      }
    }
    if(washer){
      join(ring(1.23,-.5,.20),ring(1.23,.52,.65))
      join(ring(1.23,.52,.80),ring(1.13,.77,1))
      join(ring(1.13,.77,.78),ring(.92,.77,.30))
    }
    join(ring(1,-.12,.34),ring(1,h*.8,.92))
    join(ring(1,h*.8,.96),ring(.88,h,1))
    join(ring(.88,h,.9),ring(.54,h,.78,true))
    join(ring(.54,h,.6,true),ring(.46,h*.76,.24,true))
    join(ring(.46,h*.76,.1,true),ring(.46,h*.12,.008,true))
    const inner=ring(.46,h*.12,.012,true),mid=q(center.clone().addScaledVector(axis,h*.12),.007)
    for(let i=0;i<count;i++)idx.push(mid,inner[i],inner[(i+1)%count])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,metal)
  mesh.name='Recessed fastener heads'
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
}

// A repeatable fine satin finish. The map contains no light reflections, so
// the metal responds to the actual room environment as the view changes.
function grainMap(brushed) {
  const size=256, bytes=new Uint8Array(size*size*4)
  let seed=339
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let y=0;y<size;y++) {
    const stroke=brushed?random()*34:0
    for(let x=0;x<size;x++) {
      const i=4*(x+y*size)
      const l=254-Math.floor(stroke+random()*(brushed?12:11))
      bytes[i]=bytes[i+1]=bytes[i+2]=l
      bytes[i+3]=255
    }
  }
  const t=new T.DataTexture(bytes,size,size)
  t.name=brushed?'Machining grain':'Fine satin grain'
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.anisotropy=4
  t.needsUpdate=true
  return t
}

function grain(part,texture,scale,alongZ=false) {
  const geo=part.geometry,{position:p}=geo.attributes
  const uv=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    uv.push((x+z*.55)/scale, (alongZ?z:y)/scale)
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  part.material.map=texture
}

function finishes() {
  const dark=mat(0x15161a,.69,.01), rubber=mat(0x0d0e0d,.78,.01)
  const screw=mat(0xf1f3f4,.187,.79,{vertexColors:true})
  const bright=mat(0xf3f6f7,.166,.863)
  const grainSteel=grainMap(true), grainCoat=grainMap(false)
  const coat=mat(0xd8d7ce,.285,.025,{vertexColors:true})
  const trim=mat(0x2c2d2e,.468,.055)
  coat.name='FR3 satin white casing'
  trim.name='FR3 graphite cap'
  screw.name='Reflective socket heads'
  bright.name='Brushed aluminium'
  return {dark,rubber,screw,bright,grainSteel,grainCoat,coat,trim}
}

function finishShells(model,p) {
  const get=name=>model.getObjectByName(name)
  const sides=[-1,1]
  function detail(name,split,cuts=[]) {
    const part=get(name), heads=[]
    part.material=p.coat
    shellDetail(part,split,cuts,heads)
    grain(part,p.grainCoat,.025)
    fasteners(part,heads,p.screw)
  }
  model.traverse(o=>{
    if(!o.isMesh)return
    if(o.material.name==='Inset')o.material=p.trim
    if(o.material.name==='Vermilion') {
      o.material.color.setHex(0xf70c34)
      o.material.emissive.setHex(0x830421)
    }
    if(o.material.name==='Machined aluminium') {
      o.material=p.bright
      grain(o,p.grainSteel,.031)
    }
    if(o.material.name==='Grip')o.material=p.rubber
    if(o.material.name==='Trim white') {
      o.material.color.setHex(0xe4e1d8)
      o.material.roughness=.329
    }
  })
  for(const name of ['handSurface','handSurface_1']) {
    const palm=get(name)
    palm.geometry=mergeVertices(toCreasedNormals(palm.geometry,.75),1e-6)
  }
  // The unlit strip in the dark-trim university reference is opal.
  get('link0Surface_5').material=mat(0xd5d3c7,.31,.06)
  detail('link0Surface_3',p=>p.x-1.6,[
    ['-z',24,73,4.7,4.3,3.8,1.65],['z',24,73,4.7,4.3,3.8,1.65],
    ['-z',31,15.5,4.7,3.9,3.7,1.65],['z',31,15.5,4.7,3.9,3.7,1.65]
  ])
  // Subtle occlusion where the foot meets the polished support.
  const foot=get('link0Surface_3').geometry.attributes
  for(let i=0;i<foot.position.count;i++) {
    if(foot.position.getY(i)<.00014)foot.color.setXYZ(i,.29,.29,.29)
  }
  const twins=(side,offset,height,r=6.9)=>sides.map(s=>[side,s*offset,height,r,4.65,5,2])
  detail('link1',p=>p.x,[
    ...twins('z',29,-175),...twins('-z',29,-175),
    ['z',24,-85,7.3,4.8,5,2],['z',-23,6,7.6,4.8,5,2]
  ])
  detail('link2',p=>p.x,[
    ...twins('z',29,177),...twins('-z',29,177),
    ['-z',24,80,7.3,4.8,5,2],['-z',-23,-6,7.6,4.8,5,2]
  ])
  detail('link3Surface_1',p=>p.x-82.5*smootherstep(-p.z,58,87),[
    ...twins('-z',29,-106,6.45),...twins('z',29,-106,6.45),
    ['-z',-27,-76,7.1,4.6,5,2],['-z',65,13,6.9,4.4,4.8,1.9],
    ['z',-27,-65,6.9,4.6,5,2]
  ])
  detail('link4Surface_1',p=>p.y-82.5*(1-smootherstep(p.z,58,87)),[
    ...sides.flatMap(s=>['-z','z'].map(a=>[a,108,82.5+s*29,4.45,6.2,5,2])),
    ['-z',62,109,4.6,7.1,5,2],['z',-11,-19,4.4,7,5,2]
  ])
  detail('link5Surface_2',null,[
    ...sides.flatMap(s=>['-z','z'].map(a=>[a,-242,s*28,4.3,5.25,4.2,2.4])),
    ['z',-208,18,4.35,5.1,4.2,2.35],['z',-180,-14,5.2,4.3,4.1,2.3],
    ['z',-121,15,4.2,4.65,3.7,2.15],['z',-65,-13,4.2,4.65,3.7,2.15]
  ])
  detail('link6Surface_4',p=>p.z,[
    ['-z',106,-41,4.5,4,3.8,2],['z',106,-41,4.5,4,3.8,2],
    ['-z',80,53,4.15,3.7,3.2,1.9],['x',26,-18,4.1,3.9,4,1.95]
  ])
  detail('handSurface_1',p=>p.y+46,[
    ...['x','-x'].flatMap(a=>sides.flatMap(s=>[
      [a,-14,s*87,2.85,2.85,1.7,1.77],[a,-53,s*92,2.85,2.85,1.7,1.77],
      [a,-29,s*22,2.08,2.08,1.4,1.28]
    ]))
  ])
  for(const [parent,r,h,x,y,z,rotate] of [
    ['link0',.0547,.00135,0,.1405,0],
    ['link2',.05482,.00227,0,.194,0],
    ['link4',.05482,.00232,.124,.0825,0,true],
    ['link6',.04382,.00125,.088,-.0516,0]
  ]) {
    if(h>.002) {
      const lip=cyl(get(parent),mat(0xdcdad0,.31,.035),r-.00008,h,x,y,z,72)
      lip.name='Moulded edge'
      if(rotate)lip.rotation.z=Math.PI/2
    }
    const collar=cyl(get(parent),p.dark,r,Math.min(.0009,h),x,y,z,72)
    collar.name='Dark split ring'
    if(rotate)collar.rotation.z=Math.PI/2
  }
  // A dark backing shades the small open slots in the graphite end caps.
  for(const [name,x,sign,r,start] of [['link3',.0825,-1,.069,-236],['link4',0,1,.0705,29]]) {
    const inner=cyl(get(name),p.dark,.0395,.025,x,0,sign*.082,36)
    inner.rotation.x=Math.PI/2
    const vent=new T.Mesh(new T.RingGeometry(.039,r,24,1,start*DEG2RAD,46*DEG2RAD),p.dark)
    vent.position.set(x,0,sign*.0663)
    if(sign<0)vent.rotation.x=Math.PI
    get(name).add(vent)
    inner.name=vent.name='Recessed cap lining'
  }
  detailHand(get,p)
  shellGraphics(get)
}

// A texture is used for print only. Profile, grooves, bezel and fasteners
// remain geometric in the browser's studio view and in the static export.
function marking(parent,name,geo,paint,w=512,h=256) {
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const ink=mat(0xffffff,.49,.06,{map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  ink.name=name+' print'
  const m=new T.Mesh(geo,ink)
  m.name=name
  parent.add(m)
  return m
}
function stripe(c,x,y,width,height,r,color) {
  c.fillStyle=color
  c.beginPath()
  c.roundRect(x,y,width,height,r)
  c.fill()
}
function detailHand(get,p) {
  const wrist=get('link7'), hand=get('hand')
  // Plate, four inset heads, brushed rings and the small surface marks
  // adjacent to the existing cable. Photo robot-06.
  const plate=box(wrist,p.trim,.0258,.0141,.0026,0,-.0857,-.04345,.0011)
  plate.name='Wrist cable bezel'
  const inset=box(wrist,mat(0x92908a,.34,.72),.0252,.01345,.00195,0,-.0857,-.044,.0011)
  inset.name='Wrist cable plate'
  const screws=[]
  for(const x of [-10.2,10.2])for(const y of [-81.6,-89.8])
    screws.push([V(x,y,-44.95),V(0,0,-1),1.85,.56])
  fasteners(wrist,screws,p.screw)
  // The collar is continuous. Its tiny characters curve with the band.
  marking(wrist,'Wrist identification',new T.CylinderGeometry(.0441,.0441,.044,44,1,true,Math.PI-.77,1.54),c=>{
    c.fillStyle='#484a4b'
    c.textAlign='center'
    c.font='900 57px Arial'
    c.fillText('7',188,155)
    c.font='500 65px Arial'
    c.fillText('X6',606,410,84)
    c.strokeStyle='#484a4b';c.lineWidth=2.5
    c.beginPath();c.roundRect(557,354,98,64,13);c.stroke()
    c.font='600 39px Arial';c.fillText('−',63,50);c.fillText('+',301,50)
    c.fillStyle='#dbdcd7'
    c.beginPath();c.moveTo(176.5,57);c.lineTo(199.5,57);c.lineTo(188,23);c.fill()
  },768,500).position.y=-.074
  // The emblem is already embossed in the supplied mesh. Only shade its
  // raised facets. The surrounding white cap remains the original shape.
  const cap=get('link6Surface_4').geometry.attributes
  for(let i=0;i<cap.position.count;i++) {
    if(cap.position.getZ(i)>.049&&Math.hypot(cap.position.getX(i),cap.position.getY(i))<.0144)
      cap.color.setXYZ(i,.046,.046,.046)
  }
  const strip=box(hand,mat(0x912e37,.58,.04),.012,.0008,.141,0,-.0588,0,.00025)
  strip.name='Burgundy strip inside hand'
  box(hand,p.dark,.002,.001,.141,-.007,-.0588,0).name='Hand channel'
  const bevels=[]
  for(const side of [-1,1]) {
    const finger=get(side===1?'fingerL':'fingerR')
    const heads=[-1,1].map(s=>[V(4.65*s,-11,25.25*side),V(0,0,side),2.65,1.02])
    heads.push([V(0,-45,14.4*side),V(0,0,side),2.38,.8])
    fasteners(finger,heads,p.screw)
    // A hairline on the pad ends behind the original contact surface.
    const rib=box(finger,mat(0x313236,.72,0),.018,.00043,.006,0,-.045,.0075*side,.00015)
    rib.name='Finger pad split'
    for(const z of [-1,1]){
      const y=-4.15
      bevels.push([V(side*27.83,y,z*14.9),V(.88*side,0,.48*z),2.45,1.12])
    }
  }
  fasteners(hand,bevels,p.screw)
}

// Follow the curvature of an existing casing with an extremely thin
// printed film, instead of a flat floating rectangle.
function film(parent,name,bottom,top,width,paint,w=512,h=256) {
  const part=parent.getObjectByName('link0Surface_3')
  const shell=new T.Mesh(part.geometry,part.material)
  const geo=new T.PlaneGeometry(width,top-bottom,14,9)
  const pos=geo.attributes.position
  const ray=new T.Raycaster(V(),V(1))
  for(let i=0;i<pos.count;i++) {
    const y=pos.getY(i)+(top+bottom)/2,z=pos.getX(i)
    ray.ray.origin.set(-.3,y,z)
    const hit=ray.intersectObject(shell,false)[0]
    if(!hit)return
    pos.setXYZ(i,hit.point.x-.00034,y,z)
  }
  geo.computeVertexNormals()
  marking(parent,name,geo,paint,w,h)
}

function shellGraphics(get) {
  const base=get('link0')
  const triangle=(c,ox,oy,r)=>{
    c.fillStyle='#efb932'
    c.beginPath()
    c.moveTo(ox,oy-r)
    c.lineTo(ox-r,oy+r*.79);c.lineTo(ox+r,oy+r*.79)
    c.closePath();c.fill()
  }
  const book=(c,x,y,r)=>{
    c.fillStyle='#f9f8f6'
    c.beginPath();c.arc(x,y-r*.56,r*.22,0,Math.PI*2);c.fill()
    c.beginPath();c.moveTo(x-r*.69,y-r*.31);c.lineTo(x,y)
    c.lineTo(x+r*.69,y-r*.31);c.lineTo(x+r*.55,y+r*.48)
    c.lineTo(x,y+r*.78);c.lineTo(x-r*.55,y+r*.48);c.closePath();c.fill()
  }
  // The photo shows a label and pictograms. Only the public product
  // identification is reproduced. No individual tracking data is present.
  film(base,'Franka identification plate',.074,.095,.039,c=>{
    stripe(c,0,0,512,384,10,'#b4b6b5')
    c.fillStyle='#292a2a';c.font='bold 41px Arial';c.fillText('FRANKA EMIKA',34,67)
    c.fillRect(34,91,443,4)
    c.font='33px Arial';c.fillText('Franka Research 3',34,157)
    c.font='bold 44px Arial';c.fillText('FR3',34,319)
  },512,384)
  film(base,'Base pictograms',.025,.037,.036,c=>{
    stripe(c,0,0,512,172,10,'#181819')
    c.strokeStyle='#f8f7f5';c.lineWidth=8
    c.beginPath();c.moveTo(28,78);c.lineTo(84,26);c.lineTo(140,78)
    c.moveTo(44,63);c.lineTo(44,138);c.lineTo(124,138);c.lineTo(124,63);c.stroke()
    triangle(c,256,89,61)
    c.strokeStyle='#201f21';c.lineWidth=6
    c.beginPath();c.moveTo(227,122);c.lineTo(285,122)
    for(const x of [241,256,271]) {
      c.moveTo(x,111);c.bezierCurveTo(x+10,100,x-10,94,x,81)
    }
    c.stroke()
    book(c,423,85,69)
  },512,172)
  const sticker=marking(base,'Side pictograms',new T.PlaneGeometry(.0112,.0248),c=>{
    stripe(c,0,0,192,420,12,'#19191a')
    triangle(c,96,81,62)
    c.fillStyle='#111213';c.font='bold 78px Arial';c.fillText('!',82,114)
    c.fillStyle='#24569a';c.beginPath();c.arc(96,210,56,0,Math.PI*2);c.fill()
    book(c,96,210,62)
    stripe(c,26,308,140,75,7,'#ad3d36')
    stripe(c,39,318,114,42,7,'#631d18')
  },192,420)
  sticker.position.set(-.002,.034,-.0686)
  sticker.rotation.y=Math.PI+.161
}

function base(parent,p) {
  const block = group(parent, 'Display plinth', benchOffset.x, .9, BASE_Z)
  shadow(block,0,0,-.038,.44,.49,.28)
  box(block,p.dark,.274,.003,.316,0,.0015,-.038,.001).name='Underside of plate'
  // Preserve the exhibit's footprint. The recessed slots and reflected
  // highlights on the top face follow the Bielefeld base photos.
  const profile=(shape,x,y,w,h,r)=>{
    const l=x-w*.5,b=y-h*.5,s=x+w*.5,t=y+h*.5
    shape.moveTo(l+r,b)
    shape.lineTo(s-r,b);shape.absarc(s-r,b+r,r,-Math.PI*.5,0,false)
    shape.lineTo(s,t-r);shape.absarc(s-r,t-r,r,0,Math.PI*.5,false)
    shape.lineTo(l+r,t);shape.absarc(l+r,t-r,r,Math.PI*.5,Math.PI,false)
    shape.lineTo(l,b+r);shape.absarc(l+r,b+r,r,Math.PI,Math.PI*1.5,false)
    return shape
  }
  const metal=mat(0xf1f3f5,.135,.944)
  metal.name='Satin-finished base plate'
  const outline=profile(new T.Shape(),0,.038,.275,.317,.0041)
  const heads=[]
  const up=V(0,1)
  for(const s of [-1,1]) {
    heads.push([V(s*40,16.5,-138),up,6.17,7.8,true],[V(s*80,16.5,-11),up,6.17,7.8,true])
    for(const t of [-1,1]) {
      outline.holes.push(profile(new T.Path(),s*.082,.038+t*.140,.049,.014,.0035))
      outline.holes.push(profile(new T.Path(),s*.120,.038+t*.090,.014,.048,.0035))
      heads.push([V(s*82,3.2,-38-t*140),up,5.4,6.9,true],[V(s*120,3.2,-38-t*90),up,5.4,6.9,true])
    }
  }
  const geometry=new T.ExtrudeGeometry(outline,{
    depth:.005,bevelSegments:1,bevelThickness:.0005,bevelSize:.0005,curveSegments:4
  }).rotateX(-Math.PI/2)
  // Opposite slot edges are collinear. Omit the zero-area faces that
  // triangulation can leave along those edges before export.
  const normals=geometry.attributes.normal, faces=[]
  for(let i=0;i<normals.count;i+=3) {
    if(normals.getX(i)||normals.getY(i)||normals.getZ(i))faces.push(i,i+1,i+2)
  }
  geometry.setIndex(faces)
  const plate=new T.Mesh(mergeVertices(geometry,1e-6),metal)
  plate.name='Slotted aluminium base plate'
  plate.position.y=.0035
  plate.castShadow=plate.receiveShadow=true
  grain(plate,p.grainSteel,.056,true)
  block.add(plate)
  fasteners(block,heads,p.screw)
  shadow(block,0,.009,-.038,.262,.315,.35)

  // Two decorative leads end in the same recessed grommet. Each boot is a
  // single turned surface including the fine ribs of the strain relief.
  function boot(name,pos,angle,scale) {
    const plug=group(block,name,...pos,angle)
    plug.rotation.z=Math.PI/2
    plug.scale.setScalar(scale)
    const points=[[11,5],[11,8],[10.65,9],[10.65,10],[11,10.5],[11,35],[10.5,37]]
    for(let i=0;i<6;i++) {
      const r=10-i*.76,h=37+i*3.4
      points.push([r,h],[r,h+2.35],[r-1.6,h+2.35],[r-1.6,h+3.4])
    }
    points.push([4.2,57.4])
    const boot=new T.Mesh(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(.001*r,.001*y)),20),p.rubber)
    boot.name='Moulded strain relief'
    boot.castShadow=boot.receiveShadow=true
    plug.add(boot)
    cyl(plug,p.bright,.01194,.007,0,.003,0,28).name='Metal ferrule'
  }
  function lead(name,points,radius,m) {
    const curve=new T.CatmullRomCurve3(points.map(xyz=>V(...xyz)))
    const cord=new T.Mesh(new T.TubeGeometry(curve,52,radius,10,false),m)
    cord.castShadow=cord.receiveShadow=true
    cord.name=name
    block.add(cord)
  }
  boot('Cable boot',[-.0737,.057,-.06615],-.297,1)
  lead('Display lead',[
    [-.112,.057,-.078],[-.158,.057,-.092],[-.217,.04,-.098],
    [-.268,.012,-.108],[-.274,.0075,-.199],[-.22,.0075,-.275],
    [-.129,.009,-.305],[-.102,.017,-.325],[-.09,.012,-.342],[-.09,.001,-.346]
  ],.006,mat(0x1f2227,.54,.04))
  boot('Graphite lead boot',[.074,.046,-.026],Math.PI+.161,.56)
  lead('Graphite lead',[
    [.101,.046,-.031],[.125,.045,-.035],[.157,.034,-.045],[.185,.011,-.080],
    [.181,.0039,-.146],[.172,.0038,-.211],[.112,.0038,-.272],[.013,.0039,-.301],
    [-.044,.004,-.321],[-.07,.009,-.337],[-.081,.011,-.355],[-.081,.001,-.364]
  ],.0029,mat(0x64666a,.43,.09))
  cyl(block,metal,.035,.0026,-.09,.0013,-.346,40).name='Cable grommet rim'
  cyl(block,p.rubber,.031,.001,-.09,.0027,-.346,40).name='Cable grommet'
  shadow(block,-.09,0,-.346,.1,.1,.25)
  const tag=group(block,'Display identification',0,.0091,.095)
  tag.rotation.x=-Math.PI*.5
  text(tag,'FRANKA   RESEARCH   3',.063,.008,0,0,0,{color:'#303840',size:.59})
}

function highlighter(ctx, model) {
  const shell=[]
  const swatches=[0x92a6ae,0x6da6b6,0x6da6b6,0x417bab,0x417bab,0x417bab,0x254967,0x254967,0xe39c49]
  for(const [i,tint] of swatches.entries()) {
    const link=model.getObjectByName(i===8 ? 'hand' : 'link'+i)
    for(const part of [link,...link.children]) {
      if(!part.isMesh || !part.material.name.includes('white')) continue
      // Most link meshes are split by material. Single-shell links have
      // their geometry directly on the parent instead.
      if(part !== link && /^link\d$/.test(part.name)) continue
      const original=part.material, painted=original.clone()
      painted.color.setHex(tint)
      shell.push([part,original,painted])
    }
  }
  let on=false
  ctx.action('arm','Highlight moving parts',()=>{
    on=!on
    for(const [part,original,painted] of shell) part.material=on ? painted : original
    return on ? 'Restore shell colors' : 'Highlight moving parts'
  })
}

function holderView(ctx,carrier) {
  // Keep the NIST-size inner frame and the base that supports it opaque.
  // The sleeve and the thumbnail graphics have materials in common with the
  // holder, so swap references on the surrounding parts, never edit in place.
  const ghost=mat(0x5d9bb4,.28,.1,{transparent:true,opacity:.105,depthWrite:false})
  const sleeve=[]
  for(const piece of carrier.children) {
    if(piece.name==='SRM 930  /  anodized holder' || piece.position.y<.0105) continue
    sleeve.push([piece,piece.material,piece.castShadow])
  }
  let visible=false
  ctx.action('filter','Reveal glass holder',()=>{
    visible=!visible
    for(const [piece,original,cast] of sleeve) {
      piece.material=visible ? ghost : original
      piece.castShadow=visible ? false : cast
    }
    return visible ? 'Restore carrier' : 'Reveal glass holder'
  })
}

export async function build(ctx) {
  const exhibit = group(ctx.scene, 'Franka Research 3 · animated exhibit')
  ctx.exhibit('arm', exhibit)
  const finish=finishes()
  base(exhibit,finish)

  const gltf=await new GLTFLoader().loadAsync(ctx.asset('references/robot/fr3-lite.glb'))
  const model=gltf.scene
  finishShells(model,finish)
  model.userData.dynamic=true
  model.traverse(o=>{ if(o.isMesh) o.castShadow=o.receiveShadow=true })
  exhibit.add(model)
  highlighter(ctx,model)

  const carrier=await createCarrier(ctx,ctx.scene)
  carrier.userData.dynamic=true
  ctx.exhibit('filter',carrier)
  holderView(ctx,carrier)
  const shade=shadow(exhibit,RACK_X,1.05,DOCK_Z,.105,.079,.35)
  shade.userData.dynamic=true
  shade.material=shade.material.clone()
  ctx.update(createDisplayClip(model,carrier,shade))
}

// Kept independent of the canvas so we can sample the actual glTF in tests.
export function createDisplayClip(model,carrier,shade) {
  model.position.set(benchOffset.x,.909,BASE_Z)
  model.rotation.y=-Math.PI/2
  const [pivot,upper,elbow,wrist,swivel,hand,left,right] =
    ['link1','link2','link4','link6','link7','hand','fingerL','fingerR'].map(n=>model.getObjectByName(n))
  // The model faces +X in its own file. Compensate its quarter turn so the
  // cassette label continues to face the visitor throughout the hand-off.
  const grip=group(hand,'Illustrated cassette anchor',0,-.1794,0,Math.PI/2)
  let previous=-1
  const pose=(_,sim)=>{
    const t=sim.mode==='optics' ? sim.step + sim.progress : 0
    if(t===previous) return
    previous=t
    const lift=sample(rise,t), parked=sample(settle,t)
    const yaw=sample(turn,t)*DEG2RAD
    const a=lerp(shoulder.evaluate(lift)[0], 14, parked)*DEG2RAD
    const b=lerp(sleeve.evaluate(lift)[0], -11, parked)*DEG2RAD
    pivot.rotation.y=yaw
    upper.rotation.z=a
    elbow.rotation.z=b-a
    wrist.rotation.z=-b
    swivel.rotation.y=-yaw - parked*.33
    left.position.z=lerp(.031,.018,sample(fingers,t))
    right.position.z=-left.position.z

    const carrying=(t>=1.8 && t<2.68) || (t>=4.2 && t<4.8)
    if(carrying) {
      grip.getWorldPosition(carrier.position)
      grip.getWorldQuaternion(carrier.quaternion)
    } else {
      carrier.position.set(t>=2.68 && t<4.2 ? READER_X : RACK_X,1.05,DOCK_Z)
      carrier.quaternion.identity()
    }
    shade.visible=!carrying || lift<.32
    if(shade.visible) {
      shade.position.x=carrier.position.x
      shade.material.opacity=carrying ? .35*(1-lift/.32) : .35
    }
  }
  pose(0,{mode:'archive'})
  return pose
}
