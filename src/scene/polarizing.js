/**
 * Nikon ECLIPSE LV100N POL LED and Digital Sight 100, a visual study of the
 * exterior. See references/polarizing/index.json, especially the two dimension
 * drawings. Coordinates below are millimetres, Y up. The instrument axis is
 * at Z = 0 and positive Z points toward the eyepieces. The camera collar,
 * hidden contours, lettering sizes, fittings and leads are interpretations.
 */
import * as T from 'three'
import {mergeGeometries,toCreasedNormals,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {group,mat,box,cyl,text,shadow} from './kit.js'

const pi=Math.PI, quarter=pi/2, full=2*pi
const mm=x=>x*.001
const v=(...a)=>new T.Vector3(...a.map(mm))
const G=(p,n,x=0,y=0,z=0,a=0)=>group(p,n,mm(x),mm(y),mm(z),a)
const B=(p,m,w,h,d,x,y,z,r=0)=>box(p,m,...[w,h,d,x,y,z,r].map(mm))
const C=(p,m,r,h,x,y,z,k=36)=>cyl(p,m,mm(r),mm(h),mm(x),mm(y),mm(z),k)
const mark=(p,s,w,h,x,y,z,color='#23252a',size=.80,weight=600)=>
  text(p,s,...[w,h,x,y,z].map(mm),{color,size,weight})
function part(p,name,x,y,z,a=0){
  const g=G(p,name,x,y,z,a)
  g.userData.separate=true
  return g
}
function add(p,geo,m,name){
  const obj=new T.Mesh(geo,m)
  obj.castShadow=obj.receiveShadow=!m.transparent
  obj.name=name
  p.add(obj)
  return obj
}
function palette(){
  return {
    ceramic:mat(0xf3e9e3,.44,.04),ivory:mat(0xfcf3ee,.42,.04),grey:mat(0xd5cfca,.41,.13),
    barrel:mat(0xece7e6,.24,.8,{vertexColors:true}),
    joint:mat(0x756f6b,.58,.21),metal:mat(0xb7b9b8,.33,.72),silver:mat(0xe0e0df,.26,.68),
    chrome:mat(0xdcdcdc,.18,.91),black:mat(0x211e21,.41,.14),soft:mat(0x29272b,.60,.05),
    graphite:mat(0x383538,.37,.31),paint:mat(0x332f34,.48,.13),hard:mat(0x211f22,.31,.2),
    dark:mat(0x08090a,.75,.03),rib:mat(0x383839,.61,.09),marker:mat(0x66696b,.47,.13),
    lens:mat(0x1e172c,.12,.43,{envMapIntensity:.35}),
    ring:[0x74aa8f,0x699ec5,0xd4ac50,0x8c514e,0xe6e5e0].map(c=>mat(c,.35,.32))
  }
}

// Flatten repeated details in each rigid component. Articulated pieces and
// the component names used by Object View stay independent in every export.
function consolidate(root){
  const groups=[]
  root.traverse(n=>{if(n.userData.separate)groups.push(n)})
  root.updateWorldMatrix(true,true)
  for(const g of groups.reverse()){
    const batches=new Map(),inverse=g.matrixWorld.clone().invert()
    function collect(n){
      if(n!==g&&n.userData.separate)return
      if(n.isMesh&&!n.material.transparent&&!n.children.length&&n.geometry.getAttribute('uv')){
        const key=n.material
        if(!batches.has(key))batches.set(key,[])
        batches.get(key).push(n)
      }
      n.children.forEach(collect)
    }
    collect(g)
    for(const [m,meshes] of batches){
      if(meshes.length<2)continue
      const chunks=meshes.map(node=>{
        const geo=node.geometry.clone()
        if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
        return geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,node.matrixWorld))
      })
      const combined=mergeGeometries(chunks)
      for(const geo of chunks)geo.dispose()
      if(!combined)continue
      for(const node of meshes)node.removeFromParent()
      add(g,combined,m,g.name+' · '+(m.name||'Castings'))
    }
    function tidy(n){
      for(const child of [...n.children])if(child.isGroup&&!child.userData.separate){
        tidy(child)
        if(!child.children.length)child.removeFromParent()
      }
    }
    tidy(g)
  }
}

// A cross section in the front XY or side ZY plane, with quadratic joins.
function cast(p,m,name,width,pts,bevel=1.2,front=false){
  const path=new T.Shape()
  path.moveTo(...pts[0].map(mm))
  for(const point of pts.slice(1)){
    if(point.length===4)path.quadraticCurveTo(...point.map(mm))
    else path.lineTo(...point.map(mm))
  }
  path.closePath()
  const geo=new T.ExtrudeGeometry(path,{depth:mm(width-2*bevel),bevelSize:mm(bevel),
    bevelThickness:mm(bevel),bevelSegments:2,steps:1,curveSegments:14})
  geo.translate(0,0,-mm(width/2-bevel))
  if(!front)geo.rotateY(-quarter)
  return add(p,toCreasedNormals(geo,pi/6,1e-6),m,name)
}

// Horizontal sections of a cast part [height,width,depth,corner,centre Z].
// Different profiles at each height give the column its bell-shaped foot.
function shell(p,m,name,rows,n=5){
  const vertices=[],uv=[],faces=[],stride=4*(n+1)
  for(const [k,[y,w,d,r,cz=0]] of rows.entries()){
    for(let i=0;i<4;i++){
      const x=(i===0||i===3?1:-1)*(w/2-r),z=(i<2?1:-1)*(d/2-r)
      for(let j=0;j<=n;j++){
        const a=quarter*(i+j/n)
        vertices.push(mm(x+r*Math.cos(a)),mm(y),mm(cz+z+r*Math.sin(a)))
        uv.push((i+j/n)/4,k/(rows.length-1))
      }
    }
    if(!k)continue
    for(let j=0;j<stride;j++){
      const l=(k-1)*stride+j,t=(k-1)*stride+(j+1)%stride
      faces.push(l,l+stride,t,t,l+stride,t+stride)
    }
  }
  for(const top of [0,1]){
    const start=vertices.length/3,first=top*(rows.length-1)*stride*3
    for(let j=0;j<stride;j++){
      const off=first+j*3
      vertices.push(...vertices.slice(off,off+3))
      uv.push(0,0)
    }
    for(let j=1;j<stride-1;j++){
      if(top)faces.push(start,start+j+1,start+j)
      else faces.push(start,start+j,start+j+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces);geo.computeVertexNormals()
  return add(p,geo,m,name)
}
function turn(p,m,name,profile,count=40){
  const pts=profile.map(([r,y])=>new T.Vector2(mm(r),mm(y)))
  return add(p,new T.LatheGeometry(pts,count),m,name)
}
function ribbing(p,m,r1,r2,from,to,n=24,ridge=.85){
  // One tapered and fluted surface, no separate mesh for each ridge.
  const body=turn(p,m,'Fluted edge',[[r1-.85,from],[r1,from+.8],[r2,to-.8],[r2-.8,to]],n*4)
  const pos=body.geometry.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    const d=Math.floor(i/4)%4,r=d===0?.97:d===2?1+ridge/Math.max(r1,r2):1
    pos.setXYZ(i,pos.getX(i)*r,pos.getY(i),pos.getZ(i)*r)
  }
  body.geometry.computeVertexNormals()
}
function screw(p,M,r,x,y,z,axis='y',dir=1){
  const a=G(p,'Socket screw',x,y,z)
  if(axis==='y'&&dir<0)a.rotation.x=pi
  if(axis==='x')a.rotation.z=-dir*quarter
  if(axis==='z')a.rotation.x=dir*quarter
  C(a,M.metal,r,.8,0,0,0,14)
  C(a,M.black,r*.54,.5,0,.24,0,6)
}
function overlay(p,m,w,h,x,y,z,flat=false){
  const obj=add(p,new T.PlaneGeometry(mm(w),mm(h)),m,'Printed detail')
  obj.position.copy(v(x,y,z))
  if(flat)obj.rotation.x=-quarter
  obj.receiveShadow=obj.castShadow=false
  return obj
}
function artwork(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  if(!c?.beginPath||!c?.save)return null
  draw(c)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false})
}
function dial(p,n,inner,outer,x,y,z,light=true){
  const m=artwork(n,n,c=>{
    c.translate(n/2,n/2)
    c.fillStyle=light?'#43474a':'#c3c4c6'
    const d=n/2-2,span=d*(1-inner/outer)
    c.font='600 '+Math.round(span*(n<1000?.4:.48))+'px Arial'
    c.textAlign='center';c.textBaseline='middle'
    for(let i=0;i<360;i+=n<1000?2:1){
      c.save()
      c.rotate(i*pi/180)
      const len=i%10===0?.56:i%5===0?.41:.23
      c.fillRect(-n/1500,-d,n/750,len*span)
      if(i%(n<1000?30:10)===0)c.fillText(String(i),0,-d+span*.79)
      c.restore()
    }
  })
  if(m)overlay(p,m,outer*2,outer*2,x,y,z,true)
}
function lensArtwork(){
  return artwork(384,384,c=>{
    const radial=c.createRadialGradient(199,195,16,192,192,192)
    for(const [k,a] of [[0,'#1d191f'],[.58,'#100e18'],[.88,'#342c34'],[1,'#0e1114']])radial.addColorStop(k,a)
    c.fillStyle=radial
    c.beginPath();c.arc(192,192,191,0,full);c.clip();c.fillRect(0,0,384,384)
    for(const [x,y,rx,ry,angle,color] of [[281,167,86,180,.2,'#ac8daa'],[281,207,54,93,.25,'#eba6ad'],[290,207,30,58,.28,'#fff6dc'],[100,328,150,31,-.18,'#bd7587'],[87,314,117,15,-.16,'#956bba'],[37,167,39,164,.23,'#0b4352']]){
      c.save();c.globalAlpha=.83;c.translate(x,y);c.rotate(angle);c.scale(rx,ry)
      const highlight=c.createRadialGradient(0,0,0,0,0,1)
      highlight.addColorStop(0,color);highlight.addColorStop(1,color+'00')
      c.fillStyle=highlight;c.fillRect(-1,-1,2,2);c.restore()
    }
  })
}

function column(g,M){
  const p=part(g,'Rear column')
  // Principal elevations from Nikon’s dimension drawing. The curved sides of
  // the foot are approximated from the front elevation and oblique product view.
  cast(p,M.ceramic,'Bridge casting',114,[
    [96,7],[96,12],[93,45,68,59],[52,68,28,68],[-132,68],[-166,68,-166,102],
    [-166,270],[-166,289,-149,289],[-117,289],[-117,303],[-257,303],
    [-257,7]
  ],3.6)
  shell(p,M.ceramic,'Bell foot',[
    [4,251,144,61,-190],[7,251,144,61,-190],[14,248,142,60,-191],
    [28,237,137,58,-193],[40,222,132,54,-196],[54,200,125,49,-199],
    [66,173,117,40,-202],[76,143,110,28,-205],[84,115,98,15,-210],
    [103,112,92,10,-212],[109,111,91,9,-212]
  ],8)
  B(p,M.grey,114.3,1.15,95,0,110,-212.5,.51)
  cast(p,M.grey,'Inner web',84,[[-116,302],[-114,260],[-165,204],[-180,211],[-181,297]],2.5)
  cast(p,M.ivory,'Throat flange',115.35,[
    [-117,302],[-148,302],[-184,302,-184,265],[-184,111],[-166,111],
    [-166,260],[-166,286,-146,286],[-111,286]
  ],1.7)
  for(const sign of [-1,1]){
    C(p,M.dark,8,5,sign*34,2.5,73,18)
    C(p,M.dark,8,5,sign*94,2.5,-213,18)
    const logo=mark(p,'Nikon',47,17,sign*57.17,285,-222,'#757676',.95,'italic 900')
    logo.rotation.y=sign*quarter
    const strip=G(p,'Side window',sign*57.1,18,-16,sign*quarter)
    B(strip,M.grey,52,19,1,0,0,0,.46)
    B(strip,M.black,45.4,7.3,.5,0,-4,.56)
    B(strip,M.dark,44,6,1,0,-4,.6,.4)
    for(let i=-9;i<=9;i++)B(strip,M.marker,.6,i%5?2.8:4,.4,1.95*i,-4,1.21)
    for(const x of [-7,6]){
      B(strip,M.marker,5.7,6.6,.6,x,3.8,.72)
      B(strip,M.black,4,5.2,.6,x,3.8,1,.25)
      B(strip,M.ivory,1.1,3.5,.3,x,3.8,1.3)
    }
    const side=G(p,'Recesses',sign*57.1,22,-115,sign*quarter)
    B(side,M.grey,27,36,.9,0,0,0,.4)
    for(const x of [-6.5,6.5]){
      B(side,M.dark,7.8,24,.9,x,-1,.6,.36)
      B(side,M.paint,5.7,16,1,x,-1,1,.35)
      B(side,M.grey,3.8,.7,.5,x,-1,1.6)
    }
  }
  cast(p,M.paint,'Curved inset',74,[
    [98.6,15],[95.7,47.9,70.6,61.8],[54.8,71.15,27,71.15],[-24,71.15],[-24,64],
    [28,64],[49,62,62,52],[86,27,90,14]
  ],1.4)
  const badge=G(p,'Maker badge',0,39.5,92.5)
  badge.rotation.x=-.52
  B(badge,M.black,45.8,25.9,7.8,0,0,-2.4,1.8)
  B(badge,M.black,46,26,3.4,0,0,0,1.6)
  B(badge,M.graphite,43,23,1.5,0,0,2,.72)
  mark(badge,'Nikon',29,8,0,5.7,2.85,'#d7d7d4',.98,'italic 900')
  mark(badge,'E C L I P S E',34,5,0,-.8,2.85,'#d1d1cf',.89)
  mark(badge,'LV100N POL LED',39,5,0,-6.8,2.85,'#d1d1cf',.93)
  const indicator=G(p,'Index mark',0,65.8,64.5)
  indicator.rotation.x=-1.05
  B(indicator,M.hard,4,10,2,0,0,0,.7)
  B(indicator,M.marker,2.1,8,.6,0,0,1.2,.25)
  B(indicator,M.grey,9,6,.45,0,9,.5)
  B(indicator,M.graphite,.57,4,.4,0,9,.77)
  for(const [r,h,y,m] of [[43,5,73,M.graphite],[40,3,76,M.hard],[34,3,78,M.black],[27,2,79,M.lens]])C(p,m,r,h,0,y,0,52)
  // Recessed carriage, separated from the focus wheels.
  B(p,M.black,106,108,76,0,108,-124,5)
  B(p,M.graphite,86,121,37,0,112,-101,3)
  for(const s of [-1,1]){
    B(p,M.metal,6,95,9,s*38,124,-83,1)
    B(p,M.hard,8,24,17,s*39,158,-80,1.5)
  }
}
function wheels(g,M){
  for(const side of [1,-1]){
    const p=part(g,'Concentric focus wheel',0,70,-55)
    p.rotation.z=-side*quarter
    for(const [m,r,y,h] of [[M.black,22,55,14],[M.graphite,24,61,3.6],[M.black,29,65,6],[M.paint,30,68,2],
      [M.black,27.7,80,22],[M.graphite,29,91,2.8],[M.black,26,93,2.4],[M.paint,18,101,17],[M.black,17,111,3.4],
      [M.paint,15.2,112.5,1],[M.metal,3.8,113.2,1.2],[M.dark,1.6,114,1]])C(p,m,r,h,0,y,0,36)
    turn(p,M.graphite,'Outer lip',[[25.1,93.9],[24.4,94.8],[21,94.8],[20.7,93.9]],32)
    turn(p,M.graphite,'Wheel end cap',[[15.5,112.6],[15.5,113.1],[15,113.4],[13.2,113.4],[12.9,112.86]],30)
    C(p,M.graphite,4.7,.4,0,113.15,0,26)
    ribbing(p,M.soft,30.5,28,69,91,26,1)
    ribbing(p,M.soft,19.5,17.4,94,111,20,.62)
    for(let i=0;i<30;i++){
      const a=i*full/30
      B(p,i%5?M.marker:M.grey,1,i%5?1.8:3.4,.7,29*Math.sin(a),65,29*Math.cos(a)).rotation.y=a
    }
  }
}

function arc(p,m,r1,r2,y,thickness,start,end,name,segments=56){
  const path=new T.Shape()
  path.absarc(0,0,mm(r2),start,end,false)
  path.absarc(0,0,mm(r1),end,start,true)
  path.closePath()
  const geo=new T.ExtrudeGeometry(path,{depth:mm(thickness),bevelEnabled:false,curveSegments:segments})
  geo.rotateX(-quarter);geo.translate(0,mm(y),0)
  return add(p,geo,m,name)
}
function platform(g,M){
  const p=part(g,'Graduated circular stage')
  // 202 mm to the face. The central recess and polished metal rim are
  // separate surfaces so that zooming still reveals the engraved divisions.
  C(p,M.lens,15,2,0,192,0,40)
  C(p,M.dark,13.3,1,0,195,0,40)
  turn(p,M.black,'Turntable',[[12,184],[66,184],[69,185],[69,189],[91.7,189],[93.5,191],[93.5,198.8],[92.5,199.5],[12,199.5],[12,184]],80)
  turn(p,M.soft,'Stage face',[[12,199.5],[86.6,199.5],[86.6,201.65],[85.97,202],[12.35,202],[12,201.65],[12,199.5]],96)
  turn(p,M.metal,'Engraved perimeter',[[86,199.4],[93,199.4],[93.6,200.3],[93.6,201.25],[92.75,202],[86,202],[86,199.4]],96)
  dial(p,1792,86.2,93.1,0,202.11,0)
  C(p,M.paint,68,6,0,181,0,56)
  B(p,M.black,118,12,65,0,179,-53,4)
  B(p,M.graphite,136,9,38,0,181,-73,2)
  for(const s of [-1,1]){
    for(const z of [-19,31,56])C(p,M.dark,1.3,1,s*(z===-19?59:31),201.75,z,14)
    const clamp=G(p,'Vernier',0,0,0,s*.715)
    const x=0,z=93
    B(clamp,M.hard,20,20,11,x,192,z,1.7)
    B(clamp,M.metal,18,1,7,x,201.9,z+1,.45)
    for(let i=-6;i<=6;i++)B(clamp,M.marker,.36,i===0?.37:.25,i===0?5:3,i*1.3,202.41,z+.2)
    if(s===1){
      mark(clamp,'CLAMP',16,3.8,0,195,z+5.61,'#bebebd')
      for(let i=-4;i<=4;i++){
        const a=i*.146
        B(clamp,M.metal,1.71,.33,.2,Math.sin(a)*11.3,187.8+Math.cos(a)*11.3,z+5.56).rotation.z=-a
      }
      C(clamp,M.graphite,5,7,0,188,z+8,26).rotation.x=quarter
      C(clamp,M.metal,4.6,9,0,188,z+15,28).rotation.x=quarter
      for(const depth of [12,16,19])C(clamp,M.silver,4.8,.72,0,188,z+depth,26).rotation.x=quarter
    }else{
      B(clamp,M.black,3,14,4,-3,190,z+6,.6)
    }
  }
  // Two contrasting curved slide retainers over the empty stage.
  const satin=G(p,'Satin retainer',-5,0,-13)
  arc(satin,M.metal,36,47,202.3,2.1,2.58,4.61,'Brushed spring',20)
  arc(satin,M.silver,46.2,47,204.36,.19,2.66,4.58,'Retainer edge',18)
  B(satin,M.silver,23,2.55,11,-45,204.25,-13,1.2)
  C(satin,M.silver,7,3.8,-48,205.6,-14,36)
  C(satin,M.chrome,1.65,5,-57,206.4,-12,16)
  C(satin,M.metal,5.3,.6,-48,207.61,-14,28)
  B(satin,M.marker,6.5,.2,.76,-48,207.93,-14).rotation.y=-.3
  B(satin,M.silver,49,1.65,5,-20,204.8,-17,.5).rotation.y=-.17
  B(satin,M.metal,63,1.8,24,1,203.15,-21,.6)
  B(satin,M.marker,19,1.5,2,-5,204.65,-8,.5)
  const holder=G(p,'Stage carrier',0,0,0,-.17)
  arc(holder,M.graphite,65,82,202.2,3.6,-.62,.68,'Carrier arc',20)
  B(holder,M.black,17,6.6,107,55,205.4,-4,2.2)
  B(holder,M.graphite,6.8,2.7,91,47,208.3,4,1.2)
  B(holder,M.black,71,7,14,23,205.5,-47,1.8)
  for(let i=-8;i<=8;i++)B(holder,M.grey,i%5?2.45:5,.45,.26,54,208.8,i*2.7-24.5)
  for(let i=-7;i<=7;i++)B(holder,M.grey,.26,.45,i%5?2.45:5,i*3.1+23,209.15,-47)
  B(holder,M.hard,13,2.4,16,55,206.3,43,.81)
  B(holder,M.paint,13.4,2.2,21,55,208,38,.85)
  C(holder,M.chrome,7,2.2,76.4,207,0,32)
  C(holder,M.silver,6,2.2,76.4,208,0,32)
  C(holder,M.metal,2.4,.8,76.4,209,0,12)
  C(holder,M.dark,1.8,.85,76.4,209.1,0,6)
  for(const x of [36,49,57])screw(holder,M,2.1,x,209,-43)
  const sub=G(p,'Condenser')
  for(const [m,r,y,h] of [[M.chrome,39,119,4],[M.silver,37,125,11],[M.metal,39,131,2],[M.black,35,135,6],
    [M.paint,33.5,143,12],[M.soft,37,150,4],[M.black,39,154,5],[M.graphite,36,160,6],[M.dark,21,167,10],[M.lens,18,173,3]])
    C(sub,m,r,h,0,y,0,46)
  for(let i=-24;i<=24;i++){
    const a=pi*i/64
    B(sub,M.marker,.41,i%4?1.8:4,.36,36.98*Math.sin(a),127.4,36.98*Math.cos(a)).rotation.y=a
  }
  for(const d of [-1,1]){
    B(sub,M.hard,13,16,72,d*29,159,-46,3)
    const trim=G(sub,'Round collar',0,149,0,.72*d)
    C(trim,M.chrome,2.5,21,0,0,43,16).rotation.x=quarter
    C(trim,M.graphite,5.75,11,0,0,51,20).rotation.x=quarter
    C(trim,M.hard,5.6,9,0,0,58,22).rotation.x=quarter
    C(trim,M.metal,4.7,1.2,0,0,62,18).rotation.x=quarter
    C(trim,M.hard,4.12,1.1,0,0,62.2,18).rotation.x=quarter
    for(const z of [50,53,56,59])C(trim,M.paint,5.82,.85,0,0,z,16).rotation.x=quarter
  }
  B(sub,M.black,39,14,97,-45,166,-13,4)
  C(sub,M.paint,8,7.3,-54,166,35,24).rotation.x=quarter
}
function turret(g,M){
  const p=part(g,'Reversed quintuple nosepiece')
  const incline=pi/10
  // The carrier nestles into the angled black seat on the front bridge.
  const seat=shell(p,M.hard,'Inclined seat',[
    [287,101,108,39,-22],[287.8,104,111,41,-22],
    [289,105,112,42,-22],[305,109,115,41,-22],[311,109,115,41,-22]
  ],9)
  const vertices=seat.geometry.getAttribute('position')
  for(let i=0;i<vertices.count;i++){
    const y=vertices.getY(i)
    if(y<.30)vertices.setY(i,y-(vertices.getZ(i)+.023)*.32)
  }
  seat.geometry.computeVertexNormals()
  const rotor=G(p,'Nosepiece',0,281,-24.6)
  rotor.rotation.x=incline
  turn(rotor,M.paint,'Rotor',[[0,-11],[51,-11],[54,-7],[54,2],[49,8],[0,8]],50)
  C(rotor,M.hard,55.25,4,0,1.2,0,52)
  C(rotor,M.graphite,54.25,1.1,0,-7.2,0,52)
  ribbing(rotor,M.paint,54,54,-7,1,52,.35)
  C(rotor,M.black,47,1.4,0,-10.7,0,52)
  B(p,M.hard,33,16,13,-14,290,31,3)
  C(p,M.dark,4.2,2,-14,290,37.4,22).rotation.x=quarter
  C(p,M.metal,2.1,7,-14,290,40,20).rotation.x=quarter
  C(p,M.silver,3.7,3.3,-14,290,44,24).rotation.x=quarter
  B(p,M.paint,14,9,4,8,290,35,.75)
  const lengths=[58.6,48,46,53,56],faces=['20×','50×','5×','10×','100×']
  for(let i=0;i<5;i++){
    const a=i*full/5,len=lengths[i]
    const axis=part(rotor,'Objective barrel',29*Math.sin(a),-9.5,29*Math.cos(a),a)
    axis.rotation.order='YXZ'
    axis.rotation.x=-incline
    const radius=i===2?13.6:14.8
    const barrel=turn(axis,M.barrel,'Satin metal barrel',[
      [0,-len+6],[radius-1.6,-len+6],[radius-.3,-len+8],[radius,-len+9],
      [radius,-9],[radius-.5,-7],[radius-1,-5],[radius-1,-2],[0,-2]
    ],40)
    // Soft longitudinal bands on the brushed metal make the cylindrical
    // profile readable even in the flat surround of the isolated viewer.
    const uv=barrel.geometry.getAttribute('uv'),tones=[]
    for(let j=0;j<uv.count;j++){
      const a=uv.getX(j)*full,t=uv.getY(j)
      const sheen=.17+.23*Math.cos(3*a-.9)**2+.60*Math.cos(2*a-.05)**12
      const shade=sheen*(.6+.4*Math.sin(t*pi))
      tones.push(shade,shade,shade)
    }
    barrel.geometry.setAttribute('color',new T.Float32BufferAttribute(tones,3))
    const rings=[
      [M.hard,15.3,-3,5.3],[M.chrome,radius+.15,-7,2],[M.ring[i],radius+.22,-9,2.35],
      [M.chrome,radius-.6,-len+7.5,2.2],[M.graphite,radius-1,-len+5.7,1.45],
      [M.chrome,radius-2.2,-len+4,3.3],[M.hard,radius-3.7,-len+2,1.5],[M.lens,7.5,-len+1,.9]
    ]
    for(const [m,r,y,h] of rings)C(axis,m,r,h,0,y,0,32)
    const tip=i===0?5.8:6.8
    C(axis,M.metal,tip,1,0,-len+.5,0,24)
    C(axis,M.lens,tip-1.2,1.25,0,-len+.55,0,24)
    const paint=i===0||i===1||i===3
    if(paint){
      const label=G(axis,'Barrel inscription',0,-22.3,0,i===0?.5:0)
      const decal=artwork(384,312,c=>{
        c.fillStyle='#b23d3d';c.textAlign='center'
        c.font='italic 900 60px Arial';c.fillText('Nikon',192,82)
        c.font='500 47px Arial';c.fillText('TU Plan Fluor',192,147)
        c.font='600 64px Arial';c.fillText(faces[i],192,224)
        c.font='500 37px Arial';c.fillText('EPI P',192,282)
      })
      if(decal){
        const print=new T.CylinderGeometry(mm(radius+.16),mm(radius+.16),mm(21),20,1,true,-.86,1.72)
        add(label,print,decal,'Objective lettering')
      }
    }
    const fastener=G(rotor,'Nosepiece screw',0,-4,0,a+.27)
    screw(fastener,M,1.3,0,0,54.5,'z')
  }
}

function lever(parent,M,x,y,z,length,sign=1){
  const p=G(parent,'Ribbed selector',x,y,z)
  p.rotation.z=-sign*quarter
  C(p,M.dark,5.5,2,0,0,0,22)
  C(p,M.chrome,2.4,length*.42,0,length*.21,0,18)
  C(p,M.metal,3.15,1.25,0,1.05,0,18)
  const grip=[[2.4,length*.37],[4,length*.37]]
  for(let i=0;i<6;i++) {
    const y=length*(.37+i*.105)
    for(const [d,r] of [[.01,4.24],[.035,4.85],[.076,4.85]])grip.push([r,y+length*d])
  }
  grip.push([3.85,length],[.7,length])
  turn(p,M.hard,'Rounded grip',grip,16)
  C(p,M.paint,2.5,.42,0,length-.21,0,18)
}
function lightCase(g,M,upper){
  const end=upper?-348.5:-361
  const p=G(g,upper?'Upper LED housing':'Lower LED housing',0,upper?366:40,end)
  const d=upper?86.5:99
  B(p,M.black,56,48,d-20,0,0,d*.5+14,4)
  B(p,M.soft,64,53,7,0,0,d-12,2.8)
  B(p,M.hard,63,61,57,0,0,29,4)
  B(p,M.hard,70,69,28,0,0,14,4)
  for(let i=0;i<6;i++){
    B(p,M.paint,70,71,3.8,0,0,28+i*5.7,1.55)
  }
  for(const s of [-1,1]){
    C(p,M.graphite,7.8,4,s*34,-15,21,24).rotation.z=quarter
    C(p,M.soft,5.6,4.3,s*34,-15,21,22).rotation.z=quarter
    screw(p,M,1.7,s*36,-15,21,'x',s)
  }
  for(const x of [-21,21])for(const y of [-20,20])screw(p,M,2.45,x,y,.53,'z',-1)
  if(upper){
    const back=G(p,'Lamp tab',0,0,39)
    B(back,M.black,27,19,30,39,0,27,2)
    B(back,M.metal,16,5.4,14,52,1,24,1)
    screw(back,M,1.5,51,4,24)
    cable(p,M.soft,[[46,0,60],[55,-13,70],[54,-33,99],[46,-36,116],[31,-29,123]],2.25)
  }
}
function bridge(g,M){
  const p=part(g,'Illuminator bridge')
  shell(p,M.ivory,'Lower cradle',[
    [304.5,105,293,25,-106],[306.2,110,299,26,-106],[310.2,113.5,304,23,-107],
    [333,114,308,22,-107],[335,111,308,22,-107]
  ])
  B(p,M.ceramic,104,11,205,0,306,-157,3.5)
  B(p,M.joint,103,3.6,297,0,335.75,-108,.5)
  B(p,M.ivory,107,61,277,0,367.5,-95,3.3)
  B(p,M.ceramic,93,61,64,0,367.5,-228,2.7)
  const apron=G(p,'Forward projection')
  shell(apron,M.ivory,'Faceted cover',[
    [337,122,109,15,-8],[338,127,111,16,-8],[396,126,112,16,-8],[398,122,109,16,-8]
  ])
  B(apron,M.grey,92.5,60,8,0,367.5,46,2)
  B(apron,M.ivory,91.8,60.6,9,0,367.5,47.3,2.6)
  B(apron,M.graphite,32.2,9,2,0,383,51.25,.84)
  B(apron,M.dark,30.8,7.9,2,0,383,51.71,.7)
  B(apron,M.hard,23,5.2,20,0,383,62,1.5)
  B(apron,M.paint,27,6.4,4,0,383,73,1)
  for(const s of [-1,1]){
    for(const z of [-238,-218,-166,-118,-86])screw(p,M,3.45,39*s,397.95,z)
    screw(p,M,2.8,28*s,398.1,43)
    lever(apron,M,s*63.1,356,12,24,s)
    const cap=G(apron,'Side legend',s*63.55,371,15,s*quarter)
    for(const j of [0,1]){
      B(cap,M.black,2.8,3.25,.25,-2,7*j,.14)
      B(cap,M.marker,5.7,.74,.24,4,7*j,.15)
    }
    const side=G(p,'Side plates',s*53.7,365,-128,s*quarter)
    const w=G(side,'Side marking plate',-8,0,0)
    B(w,M.grey,53,26,1,0,3,-.25,1.2)
    B(w,M.ivory,51.8,24.8,1,0,3,.1,1.1)
    B(side,M.hard,10,31,3,-s*60,0,0,1.25)
    B(side,M.soft,6,27,2,-s*60,0,1.5,.85)
    if(s===1){
      C(side,M.graphite,16,6,-14,0,1,48).rotation.x=quarter
      for(let i=0;i<22;i++){
        const a=i/22*full
        B(side,M.hard,2.1,4,6,-14+15.2*Math.sin(a),15.2*Math.cos(a),1,.38).rotation.z=-a
      }
      B(side,M.black,14,28,4,-18,0,4,.8)
      mark(side,'Nikon',16,5,-18,0,6.2,'#dcdcd7',.90,'italic 900').rotation.z=-quarter
      for(const [z,label] of [[22,'F.STOP'],[65,'A.STOP']]){
        B(side,M.hard,5.8,23,1,z,-1,0,.4)
        B(side,M.graphite,6.4,6,10,z,6,3,.75)
        for(let i=0;i<3;i++)B(side,M.paint,6.8,1.25,11,z,4.4+i*1.6,3,.45)
        for(let i=0;i<11;i++)B(side,M.marker,i%5?2.45:4,.36,.25,z-7,-11+2*i,.44)
        mark(side,label,20,5,z,16,.55,'#656765',.8)
      }
    }
  }
  lightCase(p,M,true)
  lightCase(p,M,false)
}
function collars(g,M){
  const p=part(g,'Intermediate tube')
  for(const [m,r,y,h] of [[M.ivory,50,402,8],[M.grey,50,406.5,.8],[M.ivory,50.6,415,16],
    [M.black,49,428,12],[M.paint,48.5,435,4],[M.ivory,50,439,4]]){
    C(p,m,r,h,0,y,0,56)
  }
  arc(p,M.hard,48.8,49.8,424,10,-.58,2.29,'Black inset',18)
  C(p,M.graphite,49.15,1.5,0,434.9,0,46)
  const plate=G(p,'Accessory slot',0,409,0,.59)
  B(plate,M.hard,24,8,36,0,0,48,1.4)
  B(plate,M.black,7,4.3,12,0,0,63,1)
  B(plate,M.graphite,20.8,.62,14,0,4.03,57)
  for(const x of [-10.8,10.8])B(plate,M.graphite,1.7,1.1,22,x,3.8,54)
  C(plate,M.silver,2.5,11,0,0,70,18).rotation.x=quarter
  C(plate,M.chrome,3.6,3.5,0,0,76,24).rotation.x=quarter
  B(p,M.hard,91,9,38,77,413,3,1.8)
  B(p,M.black,29,14,38,58,413,3,1.9)
  B(p,M.soft,21,2.4,38,88,417,4,1)
  C(p,M.black,26.8,13,111,415,0,52)
  C(p,M.graphite,26.2,3.2,111,422,0,52)
  C(p,M.silver,25,1.25,111,424,0,56)
  C(p,M.black,18.3,1.4,111,424.5,0,44)
  C(p,M.dark,17.4,.85,111,424.9,0,44)
  C(p,M.hard,16.75,.71,111,425,0,44)
  dial(p,640,18.2,24.8,111,424.77,0)
  for(const [direction,z] of [[1,-.28],[-1,.33]]){
    const fastener=G(p,'Lock wheel',111,414,0,z*direction+(direction===1?quarter:0))
    C(fastener,M.chrome,1.7,9,0,0,29.8,16).rotation.x=quarter
    C(fastener,M.silver,3.3,4,0,0,35,18).rotation.x=quarter
  }
  B(p,M.soft,16,10.6,6,110,416,25,1.3)
  B(p,M.silver,16,1.15,7,110,423,25,.5)
  for(let i=-6;i<=6;i++)B(p,M.marker,.21,.2,i%3?2.6:4,110+i,423.62,25)
  C(p,M.hard,3.2,8,110,415,29,20).rotation.x=quarter
  screw(p,M,1.5,110,415,33,'z')
  for(const s of [-1,1])screw(p,M,1.8,48*s,412,16,'x',s)
  const rim=G(p,'Index mark',0,429,0,.58)
  B(rim,M.grey,.6,6,.45,0,0,49,.11)
  mark(rim,'0',6,5,4,0,49,'#c7c7c7')
}

function eyepieces(g,M){
  const p=part(g,'Trinocular head')
  shell(p,M.ivory,'Prism casing',[
    [441,167,105,14,1],[442,172,111,14,1],[458,171,111,16,1],
    [465,170,110,16,1],[480,169,106,17,2],[485,166,104,17,2],
    [488,161,103,16,2],[492,146,101,16,2],[497,113,99,16,2],
    [500,90,94,15,2],[501,64,80,15,2]
  ])
  B(p,M.ivory,107,48,36,0,470,52,7)
  const selector=G(p,'Selector face',65.7,474.2,55.58,.095)
  selector.rotation.x=-.108
  B(selector,M.ivory,23.6,21.5,2.4,0,0,-1.02,.52)
  B(selector,M.marker,.31,19.5,.16,-10.25,0,.24)
  for(const [i,s] of ['BINO','BINO &','PHOTO','PHOTO'].entries()){
    const y=[6.5,1.5,-1.7,-6.5][i]
    if(i!==2){
      const offset=-6.93+i*.65
      B(selector,M.marker,offset+10.25,.32,.16,(offset-10.25)*.5,i===1?0:y,.24)
      B(selector,M.graphite,3.65,2.8,.19,offset,i===1?0:y,.27)
    }
    mark(selector,s,13.3,3.8,3.6,y,.38,'#57595b',.86)
  }
  lever(p,M,85.6,463,30,39,1)
  for(const [r,h,y,m] of [[37,5,500.8,M.ceramic],[30,11,507.4,M.ivory],[29.4,2.3,514,M.black],[28.5,.9,515.6,M.paint]]){
    C(p,m,r,h,0,y,0,52)
  }
  screw(p,M,1.8,25.5,508,15,'x',1)
  const glasses=G(p,'Ocular hinge',0,455.67,49.99)
  glasses.rotation.x=-25*pi/180
  // The sloped outlines meet the two black binocular housings at a central
  // hinge. Keep this rear piece independent of the two movable eyepieces.
  const shroud=cast(glasses,M.black,'Prism shroud',57,[
    [-49,-12],[-50,10],[-33,31],[-25,36],[-21,52,0,52],[18,52,26,34],
    [36,26],[49,8],[49,-14],[16,-26],[-27,-26]
  ],2,true)
  shroud.position.z=mm(48)
  for(const sign of [-1,1]){
    const lug=G(glasses,'Prism cover lug',sign*36,29,30)
    B(lug,M.paint,10.5,9.5,15,0,0,0,2.6)
    C(lug,M.hard,3.5,1.8,0,0,7.3,20).rotation.x=quarter
    screw(lug,M,2.5,0,0,8.1,'z')
  }
  const face=cast(glasses,M.paint,'Prism face',17,[
    [-32,4],[-22,36],[-18,53,0,53],[18,53,23,36],[44,12],
    [33,-15],[0,-26],[-31,-8]
  ],1.2,true)
  face.position.z=mm(83)
  for(let i=0;i<9;i++){
    const t=-.635-.085*i
    B(glasses,M.marker,i%4?.5:.84,i%4?2:4,.64,Math.sin(t)*18,Math.cos(t)*18+17,91.85).rotation.z=-t
  }
  const optic=lensArtwork(),eyes=[]
  for(const dir of [1,-1]){
    const a=part(glasses,'Eyepiece tube',dir*33,0,0)
    a.userData.dynamic=true
    eyes.push(a)
    for(const [r,z,d,m] of [[26,58,66,M.soft],[26.8,83,10,M.paint],[25.8,91.5,9,M.black],
      [24,96.7,5,M.graphite],[21.1,102,7,M.hard],[19.9,113.5,20,M.black],
      [18.5,129.5,17,M.graphite],[18.6,140,5,M.soft],[17.5,143.5,2,M.hard]]){
      C(a,m,r,d,0,0,z,40).rotation.x=quarter
    }
    for(const z of [106,120,123.5,126,139,145]){
      C(a,M.soft,z<=124?20.5:18.9,1.2,0,0,z,36).rotation.x=quarter
    }
    for(const s of [-1,1]){
      const fixing=G(a,'Cover tab',-dir*19,s*19.5,90)
      B(fixing,M.paint,10,9,9,0,0,0,2.1)
      C(fixing,M.hard,3.1,2.1,0,0,4.6,18).rotation.x=quarter
      screw(fixing,M,2.1,0,0,5.75,'z')
    }
    // Raised rim and the engraved lines behind each eyecup.
    turn(a,M.paint,'Ocular collar',[[18.2,126],[19.1,127.6],[19.1,135.2],[18.4,136.7]],36).rotation.x=quarter
    for(let i=-6;i<=6;i++){
      const angle=.14*i
      const tick=B(a,M.metal,.24,.25,i%3?1.9:3,19.1*Math.sin(angle),19.1*Math.cos(angle),129.6)
      tick.rotation.z=-angle
    }
    const eyecup=turn(a,M.soft,'Rubber eyecup',[
      [12,141],[15.2,141],[17.9,144],[17.9,146.8],[17.53,147.2],[17.95,148.1],[17.9,149.5],[17.4,150.6],
      [16.5,151.2],[15.4,151.2],[14,150.1],[13.2,147],[12,143],[12,141]
    ],48)
    eyecup.rotation.x=quarter
    C(a,M.lens,13.4,1.2,0,0,146,40).rotation.x=quarter
    if(optic)overlay(a,optic,26.4,26.4,0,0,147.2)
    const inscription=artwork(640,128,c=>{
      c.font='500 65px Arial';c.fillStyle='#cacacd';c.textAlign='center'
      c.fillText('CFIUW 10x / 25',320,79)
    })
    if(inscription){
      const decal=add(a,new T.CylinderGeometry(.02001,.02001,.0075,30,1,true,-.94,1.88),inscription,'Ocular lettering')
      decal.position.z=.113
      decal.rotation.order='ZXY'
      decal.rotation.x=quarter
      decal.rotation.z=1.69
    }
  }
  return eyes
}

// Sweep the camera's cross sections across its depth. The side walls bow
// outwards in plan. Each slot turns around the edge of the housing instead
// of stopping at a row of painted rectangles. See polarizing-03 and 04.
function cameraFinish() {
  const size=256, data=new Uint8Array(size*size*4)
  let seed=341
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<data.length;i+=4) {
    const shade=255-Math.round(10*rand()+58*rand()**22)
    data[i]=data[i+1]=data[i+2]=shade
    data[i+3]=255
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  map.needsUpdate=true
  const m=mat(0x786e75,.53,.12,{map,vertexColors:true})
  m.name='Nikon · textured camera shell'
  return m
}

function cameraSweep(p,finish,name,rows) {
  const xyz=[],uv=[],rgb=[],faces=[],n=rows[0].length
  for(const [k,row] of rows.entries()) {
    for(const [i,[x,y,z,shade]] of row.entries()) {
      xyz.push(mm(x),mm(y),mm(z))
      uv.push((x+z*.87)/41,(y-z*.66)/41)
      const value=shade/2.35
      rgb.push(value,value,value)
      if(!k)continue
      const a=(k-1)*n+i,b=(k-1)*n+(i+1)%n
      faces.push(a,b,a+n,b,b+n,a+n)
    }
  }
  // Close the two broad faces with horizontal strips. Mirroring the
  // cross-section keeps the crease on the moulding break straight.
  for(const k of [0,rows.length-1]){
    for(let i=0;i<n/2-1;i++){
      if(rows[k][i][1]===rows[k][i+1][1])continue
      const a=k*n+i,b=k*n+n-1-i
      if(k)faces.push(a,a+1,b,b,a+1,b-1)
      else faces.push(a,b,a+1,b,b-1,a+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setIndex(faces)
  add(p,mergeVertices(toCreasedNormals(geo,.61,1e-6),1e-6),finish,name)
}

const shoulderZ=[30.4,31.6,32.8,34,35.4,36.2,36.68,36.88,36.94]
function cameraEdge(z){
  const u=Math.max(0,(Math.abs(z)-29.34)/7.6)
  return .00236*z*z+9.60*(1-Math.sqrt(Math.max(0,1-u*u)))
}

function cameraBody(p,M){
  const coating=cameraFinish()
  // Nine deep channels with eight narrow fins between two broader shoulders.
  const crown=[],bottom=[]
  for(let i=-4;i<=4;i++) {
    for(const s of [-1,1]) {
      const centre=i*6.67
      for(const [d,h,light] of [[2.34,75,2.35],[2.05,74.72,.92],[1.84,65.6,.06]])
        crown.push([centre+d*s,h,light])
      for(const [d,cut] of [[1.56,0],[1.19,2.4]])bottom.push([i*5.96+s*d,cut])
    }
  }
  for(const s of [-1,1]){
    for(const z of shoulderZ)crown.push([z*s,75-.54*Math.max(0,z-33.72)**1.35,1.75])
    for(const z of [27.2,29,...shoulderZ])bottom.push([z*s,0])
    for(const z of [25.15,25.55])crown.push([z*s,65.6,.06])
  }
  // Each lower bank has nine slots that narrow as they turn up the taper.
  // The three metal steps in the centre are a separate part.
  bottom.push([0,2.4])
  const lower=bottom.sort(([a],[b])=>a-b).map(([z,d])=>{
    const edge=cameraEdge(z),lip=60-edge,base=42.2-edge*.67
    const tip=base+(lip-base)*.355,tint=1.11-d*.41
    const half=[
      [25.2,10.5,z,1.08],[25.6,10.5+d,z,tint],[base-.55*d,10.5+d,z,tint],
      [tip-.72*d,18.55+.58*d,z,tint],[tip+.35,18.96,z,1.11],
      [lip-.14,29.52,z,1.03],[lip,29.95,z,.81],[lip-.07,35.05,z,.69],
      [lip-.29,35.34,z,.20],[lip-.65,35.45,z,.07]
    ]
    for(const pt of half)pt[2]*=1-.081*Math.max(0,31.1-pt[1])/20.6
    return [...half,...half.slice().reverse().map(([x,...rest])=>[-x,...rest])]
  })
  const underside=coating.clone()
  underside.roughness=.63
  underside.name='Nikon · satin lower housing'
  cameraSweep(G(p,'Moulding break'),underside,'Underside',lower)
  // Recess the end panel into the right flank. The lower seam and the
  // bevel of each raised fin follow the curvature of that same surface.
  const upper=crown.sort(([a],[b])=>a-b).map(([z,h,light])=>{
    const x=59.88-cameraEdge(z),a=Math.abs(z)
    const inset=T.MathUtils.smootherstep(25.55-a,0,.7)
    const seat=T.MathUtils.lerp(x,55.37,inset)
    const r=3.45*(1-Math.sqrt(1-T.MathUtils.smoothstep(a,21.5,25.55)))
    const half=[
      [x-.10,35.36,z,.08],[x,35.75,z,.80],
      [x,39.27+r,z,.79],[seat,39.84+r,z,.80-.67*inset],
      [seat,54.77-r,z,.80-.67*inset],[x,55.29-r,z,.79],[x,62.2,z,.79],
      [x-.13,h-1.74,z,.78],[x-1.85,h,z,light]
    ]
    const left=half.map(([px,y,z,c],i)=>i===3||i===4?[-x,y,z,.79]:[-px,y,z,c])
    for(const pt of [...half,...left])pt[0]-=Math.sign(pt[0])*Math.max(0,pt[1]-38)*.025
    return [...half,...left.reverse()]
  })
  cameraSweep(p,coating,'Camera body',upper)
  // The indicator wraps around the front corner. Follow the same sampled
  // curve as the moulding so the lens remains flush at grazing angles.
  const lens=[[36.94,.21],[36.91,1.17],[36.88,1.4],[36.68,1.48],[36.2,1.48],
    [35.4,1.48],[34,1.48],[32.8,1.48],[32.14,1.45],[31.6,1.2],[31.27,.87],[31.1,.22]]
  const strip=new T.BufferGeometry(),pts=[],uv=[],faces=[]
  for(const [k,[z,r]] of lens.entries()){
    for(const [j,t] of [-1,-.82,0,.82,1].entries()){
      const rise=r*Math.sqrt(1-t*t)
      pts.push(mm(59.68-cameraEdge(z)+rise*.09),mm(49.03+r*t),mm(z+.033+rise*.033))
      uv.push(k/(lens.length-1),(t+1)/2)
      const a=5*k+j
      if(k&&j)faces.push(a-6,a-1,a-5,a-5,a-1,a)
    }
  }
  strip.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  strip.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  strip.setIndex(faces);strip.computeVertexNormals()
  add(p,strip,M.rib,'Front indicator')
  mark(p,'Nikon',27.35,8.7,-.36,59.02,37.06,'#e5e3e3',1,'italic 900')
  mark(p,'Digital Sight 100',36.7,5.3,-.42,48.68,37.06,'#e6e5e4',.90).name='Camera lettering'
}

function cameraPanel(p,M){
  const panel=G(p,'Camera end panel',55.4,47.38,0,quarter)
  B(panel,M.black,49.55,14.4,1.02,0,0,.45,.48)
  B(panel,M.dark,46.6,13.2,.7,0,0,.88,.34)
  B(panel,M.soft,14.85,10.9,.65,-13.6,0,1.23,.32)
  B(panel,M.dark,14.15,10.4,.85,-13.6,0,1.48,.35)
  B(panel,M.graphite,12.85,9.3,2.97,-13.6,0,2.95,.74)
  B(panel,M.soft,12.4,8.9,1.17,-13.6,0,4,.54)
  B(panel,M.graphite,9.5,11.8,1.9,1.1,0,1.97,.81)
  C(panel,M.black,3.98,.8,1.1,0,2.81,30).rotation.x=quarter
  C(panel,M.dark,3.32,1,1.1,0,2.82,30).rotation.x=quarter
  C(panel,M.metal,.65,.87,1.1,0,2.94,14).rotation.x=quarter
  B(panel,M.marker,7.6,10.9,1.1,12.7,0,1.78,.41)
  B(panel,M.dark,6.6,9.9,.84,12.7,0,2.03,.32)
  for(const s of [-1,1]) {
    B(panel,M.chrome,2.5,.51,1.35,12.7,4.4*s,2.6)
    B(panel,M.chrome,.42,6.4,1.1,12.7+2.65*s,0,2.46)
  }
  B(panel,M.marker,1.41,7.5,1.15,11.85,0,2.47)
  for(const [x,s,w] of [[-13.6,'POWER',10.7],[2.25,'DC IN 12V',12],[14.5,'MSC',6.9]]){
    const label=mark(panel,s,w,2.73,x,11.86,4.11-cameraEdge(x),'#b2aeae',.83)
    label.rotation.y=Math.atan(.00472*x)
  }
}

function camera(g,M){
  const mount=part(g,'Silver camera collar')
  for(const [r,h,y,m] of [[27,8,519,M.ivory],[25.5,6,526,M.chrome],[24.75,2,530,M.silver],
    [22.8,4,533,M.metal],[21,2.5,536,M.graphite],[19.2,5,539,M.chrome]]){
    C(mount,m,r,h,0,y,0,44)
  }
  screw(mount,M,1.4,25.2,527,5,'x')
  const p=part(g,'Digital Sight 100',0,536,0)
  // 120 × 74 × 75 mm in the Nikon camera drawing, including the metal boss.
  turn(p,M.metal,'Stepped camera fitting',[
    [11.4,0],[14.5,0],[14.8,.34],[14.8,4],[22.3,4],[22.7,4.32],[22.7,6.5],
    [29.15,6.5],[29.5,6.85],[29.5,10.61],[7,10.61],[7,.68],[11.4,.68],[11.4,0]
  ],44)
  C(p,M.graphite,11.5,.76,0,.89,0,40)
  B(p,M.dark,18.1,.69,13.2,0,.59,0,.3)
  for(const s of [-1,1]) {
    screw(p,M,.71,0,.65,9.3*s,'y',-1)
    for(const t of [-1,1]){
      const x=13.55*s,z=13.55*t
      C(p,M.graphite,2.81,.42,x,4.04,z,24)
      screw(p,M,2.2,x,4.13,z,'y',-1)
      const well=G(p,'Underside fastener',49.57*s,22.52,31.16*t)
      well.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(s,-1.05,.55*t).normalize())
      C(well,M.black,2.73,.46,0,0,0,24)
      C(well,M.graphite,1.65,.17,0,.18,0,20)
      C(well,M.dark,.86,.19,0,.2,0,6)
    }
  }
  cameraBody(p,M)
  cameraPanel(p,M)
}
function cable(p,m,points,r){
  const path=new T.CatmullRomCurve3(points.map(a=>v(...a)))
  const geo=new T.TubeGeometry(path,Math.max(28,points.length*6),mm(r),9,false)
  const xyz=geo.getAttribute('position')
  // Only horizontal worktop runs need a contact plane.
  if(points.some(([,y])=>y<=6))for(let i=0;i<xyz.count;i++)if(xyz.getY(i)<.00025)xyz.setY(i,.00025)
  return add(p,geo,m,'Cable jacket')
}
function leads(p,M){
  const signal=part(p,'Signal lead')
  B(signal,M.hard,16,12,23,20,587,57,2.2)
  B(signal,M.paint,11,8,9,20,587,42,1.5)
  cable(signal,M.soft,[
    [20,587,41],[20,587,15],[36,573,-29],[82,522,-84],[105,434,-118],
    [115,267,-135],[135,87,-153],[154,18,-188],[196,4,-202],[249,3,-209],
    [350,3,-226],[435,3,-225],[499,6,-224]
  ],2.28)
  const outlet=part(p,'Power lead')
  B(outlet,M.black,18,14,22,-46,41,-170,2.2)
  B(outlet,M.paint,12,10,11,-46,41,-184,1.9)
  cable(outlet,M.soft,[[-46,41,-186],[-46,40,-213],[-62,30,-239],[-103,6,-257],
    [-181,3,-267],[-300,3,-277],[-374,4,-296],[-420,18,-323],
    [-427,50,-346],[-427,82,-362],[-427,87,-381]],2.6)
  B(outlet,M.ivory,36,39,23,-427,87,-402,4)
  B(outlet,M.soft,11,12,12,-427,87,-386,2.6)
}

export function polarized(ctx){
  const M=palette()
  for(const [key,m] of Object.entries(M))if(!Array.isArray(m))m.name='Nikon · '+key
  const p=group(ctx.scene,'Nikon ECLIPSE LV100N POL LED · Digital Sight 100',2.455,.9,-2.1,-quarter)
  ctx.exhibit('microscope',p)
  shadow(p,0,0,-.013,.335,.50,.30)
  const g=G(p,'Polarizing microscope',0,0,100)
  const body=G(g,'ECLIPSE LV100N POL LED')
  column(body,M)
  wheels(body,M)
  bridge(body,M)
  collars(body,M)
  platform(body,M)
  turret(body,M)
  const eyes=eyepieces(body,M)
  camera(g,M)
  leads(p,M)
  consolidate(p)
  let target=0,t=0
  ctx.action('microscope','Spread the eyepieces',()=>{
    target=1-target
    return target?'Return the eyepieces':'Spread the eyepieces'
  })
  ctx.update(dt=>{
    if(t===target)return
    t=T.MathUtils.clamp(t+Math.sign(target-t)*dt*1.72,0,1)
    const spread=t*t*(3-2*t)
    eyes.forEach((eye,i)=>{
      eye.position.x=mm((i===0?1:-1)*(33+4.4*spread))
      eye.position.y=mm(2.2*spread)
    })
  })
  return p
}
