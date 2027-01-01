import {illustrate} from './evidence.js'
import {drawTrialMonitor,drawTrialTablet,drawTrialDell} from './trial-screen.js'
import {drawPrimer} from '../oncology/plates.js'
import {socket} from './benches.js'
/**
 * Observation booth, wall terminal and entry equipment.
 * Exterior references in references/office/index.json. The furnishings, bracket,
 * cables, carrier labels and the arrangement are interpreted for this room.
 * Screens are passive mirrors of the current simulation. No external I/O.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { modes, archive, result, nist, opticalChange, stepLabels } from '../model.js'
import { group, mat, box, cyl, rod, text, shadow } from './kit.js'

const PI = Math.PI
const TAU = 2 * PI
const { sin, cos, abs, min, max } = Math
const signed = (x, p) => Math.sign(x) * abs(x) ** p
const smooth = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b)
const ink = '#0a1922'
const mint = '#67f4d0'
const muted = '#a6bdc9'
const white = '#f5fbfb'
const nm = nist.wavelengthsNm
// The scaled leasing plan (rooms-14) supplies the west wall and the small
// room's boundary. The furniture and office use are interpretive. The screen
// sits toward the south end of the desk, clear of the inward-swinging leaf.
const deskX=-2.6105, deskZ=3.3195, screenOffset=-.455
const chairX=-1.98, chairZ=3.90
const westWall=-2.904, partitionFace=2.106, insideWall=-.004

// A small, repeating twill normal field adds textile grain only at close range.
// Mipmaps keep the threads from shimmering on the far side of the room.
const twills=new Map()
function textile(surface,across,down,strength) {
  // Canvas-backed normals keep the GLB exporter's resampling path valid.
  if(typeof ImageData==='undefined')return surface
  const key=across+'x'+down
  if(!twills.has(key)){
    const size=64,c=document.createElement('canvas')
    c.width=c.height=size
    const pixels=new ImageData(size,size)
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const offset=4*(j*size+i)
      const warp=((Math.floor(i/4)+Math.floor(j/4))%4)<2
      const x=sin(PI*(i+.3)/2)*(warp?1:.17)
      const y=cos(PI*(j+.7)/2)*(warp?.17:1)
      pixels.data[offset]=128+Math.round(68*x)
      pixels.data[offset+1]=128+Math.round(68*y)
      pixels.data[offset+2]=235
      pixels.data[offset+3]=255
    }
    c.getContext('2d').putImageData(pixels,0,0)
    const map=new THREE.CanvasTexture(c)
    map.wrapS=map.wrapT=THREE.RepeatWrapping
    map.repeat.set(across,down)
    map.anisotropy=4
    twills.set(key,map)
  }
  surface.normalMap=twills.get(key)
  surface.normalScale.setScalar(strength)
  return surface
}

function materials() {
  const panel = (color) => mat(color,.72,0,{side:THREE.DoubleSide})
  return {
    badge:mat(0xe4e6e8,.3,.28),chin:mat(0xc8cacb,.36,.25),lensInk:mat(0x263345,.12,.15),
    keys:mat(0xeaecef,.52),keywell:mat(0x484c50,.46),switchOn:mat(0xb6d571,.46),
    pointer:mat(0xfafafa,.18,.12),pointerMark:mat(0xc0c6cb,.31,.31),
    fileBlue:mat(0x0d5792,.58),ivory:mat(0xe4e1d7,.8),penBlue:mat(0x113364,.19,.3),
    laminate:mat(0xe4e4df,.47), enamel:mat(0xf4f5f2,.43,.12),
    rail:mat(0xd0d5d6,.46,.24), graphite:mat(0x26323b,.52), seam:mat(0x677278,.65),
    silver:mat(0xc0c7ca,.33,.62), chrome:mat(0xb7bdc0,.22,.85),
    white:mat(0xf5f6f7,.4), paper:mat(0xf6f5ee,.85),
    rubber:mat(0x161b1f,.77), black:mat(0x151d27,.27,.15), glass:mat(0x0d1523,.13,.45),
    teal:mat(0x175b62,.4), blue:mat(0x2454ae,.52), navy:mat(0x1d394d,.5),
    polish:mat(0xe4e6e7,.175,.84), wheel:mat(0x313236,.66),
    chair:mat(0x9bd7eb,.39,.04,{side:THREE.DoubleSide}),
    cushion:textile(panel(0x303135),44,19,.25),
    cotton:textile(panel(0xf3f3f0),72,68,.147), thread:panel(0xb7b9b9), stitch:panel(0xd6d9d8), cottonInside:panel(0xdfe2e0),
    rush:mat(0xba2337,.55),glove:panel(0xf4e8bd),gloveShade:panel(0xdac99d),
    carton:mat(0xbc7c99,.74),card:mat(0xf2eaeb,.8),
    lip:mat(0xbcced3,.21,.23,{transparent:true,opacity:.57,depthWrite:false,side:THREE.DoubleSide}),
    lens:mat(0xe4f6ff,.10,.26,{transparent:true,opacity:.17,depthWrite:false,side:THREE.DoubleSide}),
  }
}

// Keep data displays and moving groups independent. Group rigid submeshes
// by finish inside their exhibit to reduce both shadow and main-pass calls.
function batch(root) {
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  const byMaterial=new Map()
  function collect(node) {
    if(node!==root&&node.userData.dynamic) return
    if(node.isMesh&&!node.material.map) {
      if(!byMaterial.has(node.material)) byMaterial.set(node.material,[])
      byMaterial.get(node.material).push(node)
    }
    node.children.forEach(collect)
  }
  collect(root)
  for(const [material,parts] of byMaterial) {
    if(parts.length<2)continue
    const geos=parts.map(part=>{
      const g=part.geometry.clone()
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,part.matrixWorld))
      if(!g.index){
        const index=g.attributes.position.count>65535?new Uint32Array(g.attributes.position.count):new Uint16Array(g.attributes.position.count)
        for(let i=0;i<index.length;i++)index[i]=i
        g.setIndex(new THREE.BufferAttribute(index,1))
      }
      return g
    })
    const joined=mergeGeometries(geos)
    if(joined){
      mesh(root,joined,material).name=root.name+' · '+material.name
      for(const p of parts)p.removeFromParent()
    }
    geos.forEach(g=>g.dispose())
  }
}

// Keep the full part addressable when the object viewer isolates it. Its
// own meshes can still share materials, just not across the whole exhibit.
function batchLandmark(part) {
  batch(part)
  part.userData.dynamic=true
}

function mesh(parent, geometry, material, x=0, y=0, z=0) {
  const m = new THREE.Mesh(geometry,material)
  m.position.set(x,y,z)
  m.castShadow = m.receiveShadow = !material.transparent
  parent.add(m)
  return m
}

function tube(parent, material, r, points, segments=24, radial=7) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)))
  return mesh(parent,new THREE.TubeGeometry(path,segments,r,radial,false),material)
}

function faceCircle(parent, material, r, d, x,y,z, segments=16) {
  const m = cyl(parent,material,r,d,x,y,z,segments)
  m.rotation.x=PI/2
  return m
}

function outline(w,h,r) {
  const p = new THREE.Shape(), a=w/2,b=h/2
  p.moveTo(-a+r,-b)
  p.lineTo(a-r,-b); p.quadraticCurveTo(a,-b,a,-b+r)
  p.lineTo(a,b-r); p.quadraticCurveTo(a,b,a-r,b)
  p.lineTo(-a+r,b); p.quadraticCurveTo(-a,b,-a,b-r)
  p.lineTo(-a,-b+r); p.quadraticCurveTo(-a,-b,-a+r,-b)
  return p
}

function slab(parent,material,w,h,d,r,x,y,z,detail=5) {
  const geo = new THREE.ExtrudeGeometry(outline(w,h,r), {depth:d, bevelEnabled:false,curveSegments:detail})
  geo.translate(0,0,-d/2)
  return mesh(parent,geo,material,x,y,z)
}

// Continuous cloth, curved polycarbonate and chair shells. The face winding
// is reversed for surfaces parameterized from top to bottom.
function sheet(parent, material, fn, a,b, reverse=false) {
  const coords=[],uv=[],faces=[]
  for(let j=0;j<=b;j++) for(let i=0;i<=a;i++) {
    const u=i/a,v=j/b
    coords.push(...fn(u,v)); uv.push(u,1-v)
    if(i===a||j===b) continue
    const l=j*(a+1)+i, k=l+a+1
    if(reverse) faces.push(l,k,l+1,k,k+1,l+1)
    else faces.push(l,l+1,k,k,l+1,k+1)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  // Close smooth loft seams and give collapsed end rings one shared normal.
  // This also keeps the Blender export free of zero-length pole normals.
  const {position,normal}=geo.attributes
  const p=new THREE.Vector3(),q=new THREE.Vector3(),sum=new THREE.Vector3()
  for(let j=0;j<=b;j++){
    const start=j*(a+1)
    p.fromBufferAttribute(position,start)
    if(p.distanceToSquared(q.fromBufferAttribute(position,start+a))>1e-12) continue
    const pole=p.distanceToSquared(q.fromBufferAttribute(position,start+Math.floor(a/2)))<1e-12
    const stride=pole?1:a
    sum.set(0,0,0)
    for(let i=0;i<=a;i+=stride) sum.add(q.fromBufferAttribute(normal,start+i))
    sum.normalize()
    for(let i=0;i<=a;i+=stride) normal.setXYZ(start+i,sum.x,sum.y,sum.z)
  }
  return mesh(parent,geo,material)
}

function surface(parent,w,h,x,y,z,nx,ny,lit=true,alpha=false) {
  const canvas=document.createElement('canvas')
  canvas.width=nx;canvas.height=ny
  const texture=new THREE.CanvasTexture(canvas)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=4
  const material = lit ? new THREE.MeshBasicMaterial({map:texture,toneMapped:false})
    : mat(0xffffff,.82,0,{map:texture})
  const m=mesh(parent,new THREE.PlaneGeometry(w,h),material,x,y,z)
  m.castShadow=false; m.receiveShadow=!lit
  const g=canvas.getContext('2d',{alpha})
  return { m, g, texture, width:nx, height:ny }
}

function write(g,value,x,y,size,color=white,bold=500,align='left',mono=false) {
  g.fillStyle=color
  g.font=bold+' '+size+'px '+(mono ? 'Menlo, monospace' : 'Arial, sans-serif')
  g.textAlign=align
  g.fillText(String(value),x,y)
}
function rect(g,color,x,y,w,h) {
  g.fillStyle=color
  g.fillRect(x,y,w,h)
}

const screenLabels=sim=>modes[sim.mode]?stepLabels(sim):modes.optics.short

function progress(g,sim,y,width,pad,labels=false) {
  const names=screenLabels(sim)
  const active=min(names.length-1,max(0,sim.step|0))
  const each=(width-2*pad)/names.length
  names.forEach((word,i)=>{
    const x=pad+each*i, w=each-10
    rect(g,'#304954',x,y,w,8)
    rect(g,mint,x,y,i<active ? w : i===active ? w*max(.025,min(1,sim.progress || 0)) : 0,8)
    if(labels) write(g,word,x,y+44,24,i===active?mint:muted,i===active?700:400)
  })
}

function status(sim) {
  if(sim.status==='reference')return 'REFERENCE'
  if(sim.status==='canceled') return 'CANCELED'
  if(sim.status==='completed'||sim.progress>=1&&sim.step>=5) return 'COMPLETE'
  if(sim.status==='paused') return 'PAUSED'
  return sim.playing?'PLAYING':sim.step===0&&!sim.progress?'READY':'PAUSED'
}

function densityTemperature(record) {
  return Number.isFinite(record?.celsius)?record.celsius+' °C':'—'
}

function paintDensity(g,sim,step,table) {
  const cases=[sim.densityA,sim.densityB]
  const ready=cases.map((d,i)=>step>=i+2 && Number.isFinite(d?.grams) && Number.isFinite(d?.kgM3))
  write(g,'Water density',54,181,57,white,600)
  write(g,'NISTIR 7383 (2013)    /    GLP 10, Eq. 1',1226,145,26,mint,600,'right')
  write(g,'Air-free pure water    ·    100 mL each',1226,187,27,muted,500,'right')
  if(table){
    const headings=['Case','Temperature','Volume','Density (kg/m³)','Mass (g)']
    const columns=[58,205,490,728,1028]
    headings.forEach((v,i)=>write(g,v,columns[i],277,26,muted,600))
    rect(g,'#304954',54,305,1172,2)
    cases.forEach((d,i)=>{
      const values=[i?'B':'A',densityTemperature(d),'100 mL',ready[i]?d.kgM3.toFixed(6):'—',ready[i]?d.grams.toFixed(4):'—']
      values.forEach((v,j)=>write(g,v,columns[j],374+87*i,j===3?29:34,j===4?mint:white,600,'left',true))
    })
  } else {
    // Both samples represent the same volume. Changing fill height to
    // emphasize the small difference in mass would misrepresent the model.
    rect(g,'#304954',638,240,2,218)
    cases.forEach((d,i)=>{
      const x=68+605*i
      rect(g,'#274755',x,254,109,153)
      rect(g,'#287481',x+4,287,101,116)
      rect(g,mint,x+4,285,101,4)
      for(let j=0;j<5;j++) rect(g,white,x,285+j*23,j===0?27:16,3)
      rect(g,muted,x,252,4,157)
      rect(g,muted,x+105,252,4,157)
      rect(g,muted,x,405,109,4)
      write(g,'100 mL',x+54,448,26,muted,500,'center')
      write(g,(i?'B':'A')+'    /    '+densityTemperature(d),x+148,291,34,white,600)
      write(g,ready[i]?d.grams.toFixed(4)+' g':'—',x+148,373,56,mint,600,'left',true)
      write(g,ready[i]?d.kgM3.toFixed(6)+' kg/m³':'Awaiting calculation',x+148,437,28,muted)
    })
  }
  rect(g,'#304954',54,495,1172,2)
  let summary=['Which 100 mL sample has more mass?','Mass equals density multiplied by volume.',
    'Case A uses the first temperature.','Both masses are calculated for the same volume.'][step]
  if(step>=4 && ready.every(Boolean)){
    const [a,b]=cases.map(d=>d.grams)
    const qualifier=a.toFixed(4)===b.toFixed(4)?'before rounding to four decimals.':'at the same volume.'
    summary=a===b?'The two masses are equal.':'Case '+(a>b?'A':'B')+' has more mass '+qualifier
  }
  write(g,summary||'Awaiting both calculations',54,562,34,white,600)
}

// A half-light request supplies only the trials visible at this point on the
// timeline. In particular, the last trial can be the *lower* of the two bounds.
const metres=n=>n.toFixed(1)+' m'
function lightLeft(p) {
  const value=p.toFixed(2)
  if(value==='50.00'&&p!==50)return (p<50?'<':'>')+value
  return value
}
const leftAt=(d,length)=>lightLeft(d.trace.find(row=>row.length===length).percent)+'%'

function depthTerminal(g,sim,step) {
  const d=sim.depth, trial=d.trace.at(-1)
  write(g,'Half the light',40,160,52,white,600)
  write(g,d.nm+' nm',680,158,35,mint,600,'right')
  let title='How far until 50% or less remains?',detail='Pure water   ·   0.1 m to 5.0 m'
  if(d.status==='found') {
    title=metres(d.hi)+'   ·   '+leftAt(d,d.hi)+' left'
    detail='First step with 50% or less left'
  } else if(d.status==='outside') {
    title=metres(trial.length)+'   ·   '+leftAt(d,trial.length)+' left'
    detail='More than half remains at the limit'
  } else if(trial) {
    title='Trial '+d.trace.length+'   ·   '+metres(trial.length)+'   ·   '+lightLeft(trial.percent)+'% left'
    detail=sim.status==='canceled'?'Search stopped':'Next distance    '+metres(d.next)
  } else if(step===1) {
    title='Absorption    '+d.perMetre+' per metre'
    detail='Pure water   ·   Pope & Fry, 1997'
  } else if(step>=2) {
    title='First distance    '+metres(d.next)
    detail='Check the longest path first'
  }
  write(g,title,40,222,34,white,600)
  write(g,detail,40,268,30,muted)
}

function depthPlot(g,d,canceled) {
  // Keep the entire 0–5 m axis fixed while the shaded interval shrinks.
  // Zero is the origin. Only calculated observations get a marker.
  const X=m=>140+128*m,Y=p=>451-2.16*p
  if(d.hi!==null) rect(g,'#153e48',X(d.lo),Y(100),X(d.hi)-X(d.lo),216)
  for(let m=0;m<=5;m++) {
    rect(g,'#2c4752',X(m)-1,Y(100),2,216)
    write(g,m+' m',X(m),491,25,muted,500,'center')
  }
  for(const p of [100,75,50,25,0]) {
    rect(g,p===50?'#65cdb6':'#2c4752',X(0),Y(p)-1,640,p===50?3:2)
    write(g,p+'%',118,Y(p)+9,25,p===50?mint:muted,600,'right')
  }
  if(d.status==='testing'&&!canceled) {
    for(let i=0;i<216;i+=18)rect(g,white,X(d.next)-1.5,Y(100)+i,3,9)
  }
  const focus=d.status==='found'?d.hi:d.trace.at(-1)?.length
  for(const row of d.trace) {
    const r=row.length===focus?8:5
    const x=X(row.length),y=Y(row.percent)
    g.fillStyle=ink
    g.beginPath();g.arc(x,y,r+2,0,TAU);g.fill()
    g.fillStyle=row.length===focus?mint:white
    g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
  }
  const x=852,trial=d.trace.at(-1)
  let label='TARGET',headline='50% or less',note='Distance through water',value='0.1 m steps'
  if(d.status==='found') {
    label='FIRST AT 50% OR LESS'
    headline=metres(d.hi)
  } else if(d.status==='outside') {
    label='AT THE LIMIT'
    headline=leftAt(d,trial.length)+' left'
    note='Distance tested'
    value=metres(trial.length)
  } else if(trial) {
    label='TRIAL '+d.trace.length+'     /     '+metres(trial.length)
    headline=leftAt(d,trial.length)+' left'
    note=canceled?'Last interval':'Next distance'
    value=canceled?metres(d.lo)+' to '+metres(d.hi):metres(d.next)
  }
  write(g,label,x,262,26,muted,600)
  write(g,headline,x,335,54,mint,600)
  if(d.status==='found') {
    for(const m of [d.lo,d.hi]) {
      const y=m===d.lo?409:468,color=m===d.lo?muted:white
      write(g,metres(m),x,y,32,color,600)
      write(g,leftAt(d,m)+' left',1226,y,32,color,600,'right')
    }
  } else {
    write(g,note,x,409,30,muted,500)
    write(g,value,x,468,34,white,600)
  }
}

function depthTable(g,d) {
  const labels=['Trial','Distance (m)','Light left (%)','Next distance (m)']
  labels.forEach((v,i)=>write(g,v,54,258+72*i,29,muted,500))
  rect(g,'#304954',54,280,1172,2)
  if(!d.trace.length)write(g,'Waiting for the first calculation',344,370,34,muted)
  d.trace.forEach((r,i)=>{
    const values=[i+1,r.length.toFixed(1),lightLeft(r.percent),r.next?.toFixed(1)??'—']
    const focus=d.status==='found'?r.length===d.hi:i===d.trace.length-1
    values.forEach((v,j)=>{
      const highlight=focus&&(j<3||d.status==='testing')
      write(g,v,364+131*i,258+72*j,32,highlight?mint:j?white:muted,600,'center',true)
    })
  })
}

function paintDepth(g,sim,step,table) {
  const d=sim.depth,canceled=sim.status==='canceled'
  write(g,'Half the light    ·    '+d.nm+' nm',54,176,53,white,600)
  write(g,'Pure water    /    Absorption only',1226,144,26,mint,600,'right')
  if(step>0)write(g,'Pope & Fry, 1997    ·    k = '+d.perMetre+' m⁻¹',1226,187,26,muted,500,'right')
  if(table)depthTable(g,d)
  else depthPlot(g,d,canceled)
  rect(g,'#304954',54,517,1172,2)
  let line='How far through pure water before half or less remains?'
  if(d.status==='found')line=table?metres(d.hi)+' is the first step with half or less left.':'These two distances are 0.1 m apart. No step falls between them.'
  else if(d.status==='outside')line='More than half remains even at 5.0 m. Shorter paths leave more light.'
  else if(d.status==='testing')line='Check near the midpoint between '+metres(d.lo)+' and '+metres(d.hi)+'.'
  else if(step===1)line='The coefficient k tells us how strongly water absorbs this colour.'
  else if(step>=2)line='Start at '+metres(d.next)+', the longest distance in the search.'
  if(step>=4&&d.continuous!==null) {
    const suffix=d.status==='outside'?'    ·    Beyond the 5.0 m limit':''
    line='Exactly 50% left    /    ln(2) ÷ k ≈ '+d.continuous.toFixed(3)+' m'+suffix
    if(table)line=(d.hi===null?'Beyond 5.0 m':'First at 50% or less   '+metres(d.hi))+'      /      Exactly 50%   ≈ '+d.continuous.toFixed(3)+' m'
  }
  if(canceled)line='Search canceled. Only completed trials are shown.'
  write(g,line,54,574,32,white,500)
}

// The same office panels announce a change of subject on the guided walk.
// They remain idle and never synthesize a new request number or result.
function readingPreview(panel,sim,wall){
  const {g,texture}=panel
  const study=sim.visitPreview==='study'
  const [w,h,p]=wall?[720,500,40]:[1280,720,54]
  const heading=study?'KEYNOTE-177':'Ivacaftor'
  const chapter=study?'A clinical study':'Discovery archive'
  const secondary=study?'Pembrolizumab  /  Colorectal cancer':'Cystic fibrosis  /  Published research'
  rect(g,ink,0,0,w,h)
  write(g,'MONETA    /    LAB 01',p,wall?61:66,wall?24:30,mint,700)
  write(g,'LOCAL   /   '+sim.id,w-p,wall?61:66,wall?22:24,muted,600,'right',true)
  rect(g,'#34525f',p,wall?92:98,w-p*2,2)
  write(g,heading,p,wall?179:224,wall?56:80,white,600)
  write(g,secondary,p,wall?232:308,wall?31:44,muted,500)
  if(!wall){
    write(g,study?'What changed with longer follow-up?':'What can each kind of evidence tell us?',p,424,48,white,500)
  }
  write(g,chapter,p,wall?336:506,wall?33:41,mint,600)
  write(g,'UP NEXT',w-p,wall?335:505,wall?22:28,muted,600,'right',true)
  const span=(w-2*p+10)/6
  for(let n=0;n<6;n++)rect(g,n<(study?5:4)?mint:'#304954',p+n*span,wall?371:550,span-10,8)
  write(g,study?'Three reports, one trial':'Five evidence cards',p,h-(wall?48:62),wall?24:32,white,500)
  write(g,'SIMULATION',w-p,h-(wall?48:62),wall?22:28,muted,600,'right',true)
  texture.needsUpdate=true
}

// The visitor can magnify the same flat display on the writing screen.
// Paint the original text and plots again rather than enlarging a crop.
export function drawReference(canvas,card){
  if(!card?.plate||card.status!=='reference')return
  const tablet=card.station==='terminal'
  canvas.width=2*(tablet?720:1280)
  canvas.height=2*(tablet?500:720)
  const g=canvas.getContext('2d',{alpha:false})
  const panel={g,texture:{}}
  g.scale(2,2)
  if(tablet)paintTerminal(panel,card)
  else if(card.station==='desk')paintDesk(panel,card,false)
  else if(card.mode==='archive')illustrate(g,card.step-1)
  else drawTrialDell(g,card)
}

function paintDesk(panel,sim,table) {
  if(sim.visitPreview)return readingPreview(panel,sim,false)
  const { g,texture }=panel
  if(sim.primer!=null&&!table){drawPrimer(g,{step:sim.primer},1280,720,sim.image);texture.needsUpdate=true;return}
  if(sim.mode==='oncology'){drawTrialMonitor(g,sim,table);texture.needsUpdate=true;return}
  const isArchive=sim.mode==='archive', water=sim.mode==='water'
  const labels=screenLabels(sim)
  const step=min(labels.length-1,max(0,sim.step|0))
  rect(g,ink,0,0,1280,720)
  write(g,'MONETA    /    LAB 01',54,66,30,mint,700)
  write(g,(isArchive?'PUBLISHED RECORDS':water?'WATER MODEL':sim.mode==='density'?'DENSITY MODEL':'OPTICAL REPLAY')+'    /    '+status(sim),1226,66,24,muted,600,'right',true)
  rect(g,'#33515e',54,98,1172,2)
  if(isArchive){
    if(step>0&&!table && sim.status!=='canceled'){illustrate(g,step-1);texture.needsUpdate=true;return}
    const c=archive[step-1]
    write(g,'Ivacaftor',54,191,67,white,600)
    write(g,'Evidence archive',1226,185,34,muted,500,'right')
    if(table){
      archive.forEach((card,i)=>{
        const shade=step===i+1?mint:white, py=269+i*70
        write(g,'0'+i,54,py,27,shade,600,'left',true)
        write(g,card.title,142,py,34,shade,500)
        write(g,card.sources.length===1?'1 source':card.sources.length+' sources',1226,py,27,muted,500,'right')
      })
    } else {
      write(g,step?'STAGE 0'+(step-1):'REQUEST',54,302,26,mint,600,'left',true)
      write(g,c?.title||'Open the case file',54,380,58,white,600)
      write(g,c?.question||'What can each study tell us?',54,453,36,muted)
      write(g,'Reading published evidence only',54,549,28,muted)
    }
  } else if(sim.mode==='density') {
    paintDensity(g,sim,step,table)
  } else if(sim.depth) {
    paintDepth(g,sim,step,table)
  } else if (water) {
    const length=sim.length||1
    const readings=result({mode:'water',length}).readings
    const visible=step<3?0:step>3?readings.length:Math.round((readings.length-1)*(sim.progress||0))+1
    write(g,'Water and light',54,181,57,white,600)
    write(g,'Pope & Fry    /    1997',1226,147,27,mint,600,'right')
    write(g,length+' m    ·    Calculated transmission',1226,187,27,muted,500,'right')
    if(table){
      write(g,'Wavelength (nm)',54,275,29,muted)
      write(g,'Absorption (m⁻¹)',54,358,29,muted)
      write(g,'Light left (%)',54,441,29,muted)
      rect(g,'#304954',54,301,1172,2)
      for(let i=0;i<readings.length;i+=10){
        const x=370+i*13
        write(g,readings[i].nm,x,275,29,muted,500,'center',true)
        write(g,step>0?readings[i].perMetre:'—',x,358,26,white,500,'center',true)
        write(g,i<visible?readings[i].percent.toFixed(2):'—',x,441,29,mint,600,'center',true)
      }
      write(g,'Selected wavelengths    /    Absorption only',54,545,25,muted)
    } else {
      for(let j=0;j<=4;j++){
        const py=519-252*j/4
        rect(g,'#29414e',132,py,1094,2)
        write(g,25*j+'%',108,py+8,23,muted,500,'right',true)
      }
      for(let i=0;i<readings.length;i++){
        const x=171+i*16.8, reading=readings[i]
        if(i%10===0) write(g,reading.nm+' nm',x,563,23,muted,500,'center',true)
        if(i>=visible) continue
        const h=reading.percent*2.52
        rect(g,'#367d7e',x-6,519-h,12,h)
        rect(g,mint,x-6,519-h,12,5)
      }
      if(!visible) write(g,'Waiting for the spectral sweep',667,410,30,muted,500,'center')
    }
  } else {
    write(g,'Light transmission',54,181,57,white,600)
    write(g,'NIST   /   SRM 930   /   Set 100',1226,147,27,mint,600,'right')
    write(g,(sim.year||'—')+'    ·    '+(sim.filter||'—')+'% nominal filter',1226,187,27,muted,500,'right')
    const data=sim.values || []
    // Values come directly from the selected NIST record. Do not invent
    // readings between the five measured wavelengths or before readout.
    const count=step<3?0:step>3?5:min(5,Math.floor(5*(sim.progress||0))+1)
    const shown=nm.map((_,i)=>i<count&&Number.isFinite(data[i])?data[i]:null)
    if(table) {
      const base=nist.filters.find(f=>f.id===sim.filter)?.transmittancePercent[0]
      const rows=['Wavelength (nm)','1974 baseline (%)','Selected year (%)','Relative change (%)']
      rows.forEach((v,i)=>write(g,v,54,265+i*74,28,muted,500))
      rect(g,'#304954',54,290,1172,2)
      nm.forEach((lambda,i)=>{
        const x=422+i*176
        const change=step>3&&base&&shown[i]!==null?100*(shown[i]/base[i]-1):null
        write(g,lambda,x,265,30,muted,500,'center',true)
        write(g,step>=2&&base?base[i].toFixed(2):'—',x,339,31,white,500,'center',true)
        write(g,shown[i]?.toFixed(2)??'—',x,413,31,mint,600,'center',true)
        const label=change===null?'—':opticalChange(change,sim.limit)
        // Keep even an eight-place tie inside its 176 px column at 0.6 em per character.
        write(g,label,x,487,Math.min(31,260/label.length),white,500,'center',true)
      })
      write(g,'NIST SP 260-116    /    Tables 10a–c    /    Historical measurements',54,560,25,muted,500)
    } else {
      const height=249
      const ceiling=Number(sim.filter)>20?50:Number(sim.filter)>10?30:15
      for(let j=0;j<=5;j++){
        const py=519-height*j/5
        rect(g,'#29414e',132,py,1094,2)
        write(g,ceiling*j/5+'%',108,py+8,23,muted,500,'right',true)
      }
      nm.forEach((lambda,i)=>{
        const x=240+i*214
        write(g,lambda+' nm',x,563,24,muted,500,'center',true)
        const v=shown[i]
        if(v===null) return
        const h=height*v/ceiling
        rect(g,'#367d7e',x-54,519-h,108,h)
        rect(g,mint,x-54,519-h,108,5)
        write(g,v.toFixed(2)+'%',x,503-h,26,white,600,'center',true)
      })
      if(!count) {
        rect(g,ink,380,348,574,70)
        write(g,'Waiting for the optical replay',667,394,30,muted,500,'center')
      }
    }
  }
  progress(g,sim,615,1280,54,true)
  texture.needsUpdate=true
}

function paintTerminal(panel,sim) {
  if(sim.visitPreview)return readingPreview(panel,sim,true)
  const {g,texture}=panel
  if(sim.mode==='oncology'){drawTrialTablet(g,sim);texture.needsUpdate=true;return}
  const isArchive=sim.mode==='archive', water=sim.mode==='water'
  const labels=screenLabels(sim)
  const step=min(labels.length-1,max(0,sim.step|0))
  rect(g,ink,0,0,720,500)
  write(g,'MONETA    /    LAB 01',40,61,24,mint,700)
  write(g,sim.id?'LOCAL   /   '+sim.id:'LOCAL',680,61,22,muted,600,'right',true)
  rect(g,'#34525f',40,92,640,2)
  if(sim.depth) {
    depthTerminal(g,sim,step)
  } else if(sim.mode==='density'){
    write(g,'Water density',40,179,56,white,600)
    write(g,'A   '+densityTemperature(sim.densityA)+'     /     B   '+densityTemperature(sim.densityB)+'    ·    100 mL each',40,232,30,muted)
  } else {
    write(g,isArchive?'Evidence archive':water?'Water and light':'Optical replay',40,179,56,white,600)
    write(g,isArchive?'Ivacaftor   /   Published studies':water?'Absorption model   /   '+(sim.length||1)+' m':'SRM 930     /     '+(sim.filter||'—')+'%     /     '+(sim.year||'—'),40,232,30,muted)
  }
  write(g,isArchive&&step?'Stage '+labels[step]:'0'+step+'    '+labels[step],40,338,34,mint,600)
  write(g,status(sim),680,338,22,muted,600,'right',true)
  progress(g,sim,371,720,40)
  write(g,'Request terminal',40,452,25,white,500)
  write(g,'SIMULATION',680,452,22,muted,600,'right',true)
  texture.needsUpdate=true
}

// The badge is an original outline of the small printed mark visible on the
// rear of the silver display and on the curved white input device (09–17, 25).
function silverBadge(parent,finish,w,h,project) {
  const shape=new THREE.Shape()
  shape.moveTo(.48,.12)
  shape.bezierCurveTo(.34,.32,.17,.29,.02,.23)
  shape.bezierCurveTo(-.06,.20,-.26,.36,-.40,.17)
  shape.bezierCurveTo(-.58,-.02,-.44,-.33,-.28,-.48)
  shape.bezierCurveTo(-.17,-.55,-.09,-.42,.03,-.45)
  shape.bezierCurveTo(.24,-.41,.22,-.69,.49,-.19)
  shape.bezierCurveTo(.32,-.13,.31,.05,.48,.12)
  const leaf=new THREE.Shape()
  leaf.moveTo(.018,.28)
  leaf.bezierCurveTo(.011,.38,.09,.48,.23,.5)
  leaf.bezierCurveTo(.22,.38,.13,.29,.018,.28)
  const geometry=new THREE.ShapeGeometry([shape,leaf],6)
  const pos=geometry.attributes.position
  for(let i=0;i<pos.count;i++)pos.setXYZ(i,...project(pos.getX(i)*w,pos.getY(i)*h))
  geometry.computeVertexNormals()
  mesh(parent,geometry,finish)
}

// A rounded inset still uses the original image, projection and reading logic.
function screenCorners(panel,w,h,r) {
  const geometry=new THREE.ShapeGeometry(outline(w,h,r),6)
  const {position,uv}=geometry.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5)
  panel.m.geometry.dispose()
  panel.m.geometry=geometry
}

// Landscape silver Wi-Fi enclosure and blank canvas, shared with the water
// exhibit. The wall terminal hides its rear camera behind the mounting plate.
export function iPadA16(parent,textureWidth=720,textureHeight=500,m=materials(),rearVisible=true) {
  const body=group(parent,'iPad A16')
  // Portrait right edge faces up on this landscape mount (office-10,15).
  slab(body,m.silver,.2486,.1795,.0067,.0132,0,0,-.00015,9)
  slab(body,m.black,.2471,.1781,.00023,.0127,0,0,.00321,9)
  slab(body,m.glass,.2466,.1776,.00022,.0126,0,0,.00339,9)
  const panel=surface(body,.227,.1576,0,0,.00353,textureWidth,textureHeight)
  screenCorners(panel,.227,.1576,.0055)
  panel.m.name='iPad display'
  faceCircle(body,m.rubber,.0023,.00008,0,.0835,.00355)
  faceCircle(body,m.lensInk,.00153,.00008,0,.0835,.00361)
  faceCircle(body,m.chin,.00045,.00007,-.00046,.0839,.00368)
  faceCircle(body,m.seam,.00052,.00008,.0063,.0835,.00355,10)
  for(const x of [-.099,-.087]){
    slab(body,m.chrome,.0104,.0025,.00074,.00125,x,.08996,0).rotation.x=-PI/2
  }
  slab(body,m.chrome,.0037,.0125,.00065,.0016,-.12447,.0675,0).rotation.y=-PI/2
  slab(body,m.white,.0029,.0115,.00028,.0014,-.12483,.0675,0).rotation.y=-PI/2
  slab(body,m.black,.0032,.009,.00018,.00155,.12432,0,-.0001).rotation.y=PI/2
  slab(body,m.seam,.0006,.0068,.00014,.0003,.12445,0,-.0001).rotation.y=PI/2
  for(const s of [-1,1]) for(const u of [-1,1]) {
    // The holes are a representative grille pattern, not a counted drilling plan.
    for(let i=0;i<10;i++)rod(body,m.graphite,.00054,[s*.12427,u*(.034+i*.0022),0],[s*.1244,u*(.034+i*.0022),0],8)
  }
  if(rearVisible){
    silverBadge(body,m.badge,.026,.031,(x,y)=>[-y,-x,-.00355])
    faceCircle(body,m.silver,.0067,.00165,-.109,.074,-.00422,32)
    faceCircle(body,m.black,.00593,.00044,-.109,.074,-.0052,28)
    faceCircle(body,m.lensInk,.00441,.00013,-.109,.074,-.00549,24)
    faceCircle(body,m.chin,.001,.00011,-.108,.075,-.0056,12)
    faceCircle(body,m.seam,.0009,.00018,-.094,.074,-.00358,12)
    for(const x of [-.007,0,.007])faceCircle(body,m.chrome,.00129,.00014,x,-.080,-.00355,14)
  }
  batchLandmark(body)
  return {body,panel}
}

function terminal(ctx,m) {
  const mount=group(ctx.scene,'Wall-mounted request terminal',-.404,1.50,partitionFace,PI)
  ctx.exhibit('terminal',mount)
  shadow(mount,0,-.004,.001,.426,.329,.15).rotation.x=0
  slab(mount,m.rail,.289,.218,.012,.014,0,0,.006)
  slab(mount,m.seam,.253,.181,.019,.016,0,0,.021)
  slab(mount,m.rubber,.249,.180,.002,.0135,0,0,.0296)
  const {body,panel}=iPadA16(mount,720,500,m,false)
  body.position.z=.034
  panel.m.name='Request mirror'
  for(const s of [-1,1]) for(const u of [-1,1]) {
    faceCircle(mount,m.seam,.004,.00065,.134*s,.097*u,.0122)
    faceCircle(mount,m.chrome,.0036,.0009,.134*s,.097*u,.01265)
    faceCircle(mount,m.graphite,.0014,.0002,.134*s,.097*u,.01316,6)
  }
  batch(mount)
  return panel
}

function desktop(r,m) {
  // 10 mm rear clearance for the lead and 6 mm at each end of the
  // 1.959 × 0.577 m block. Front face is flush with the plan at x -2.327.
  box(r,m.graphite,1.947,.027,.567,0,.7335,0,.002)
  box(r,m.laminate,1.947,.003,.567,0,.7485,0,.001)
  for(const z of [-.184,.20]) box(r,m.rail,1.774,.046,.048,0,.693,z,.002)
  for(const x of [-.912,.912]){
    box(r,m.rail,.05,.058,.525,x,.69,0,.003)
    box(r,m.rail,.05,.633,.096,x,.351,-.206,.003)
    box(r,m.rail,.05,.045,.534,x,.044,0,.004)
    for(const z of [-.224,.224]){
      cyl(r,m.chrome,.015,.013,x,.018,z)
      cyl(r,m.rubber,.022,.012,x,.006,z)
      shadow(r,x,0,z,.116,.094,.36)
    }
  }
  box(r,m.rail,1.774,.301,.016,0,.518,-.199,.004)
  box(r,m.rail,1.47,.012,.073,0,.435,-.2435,.003)
  box(r,m.rail,1.47,.066,.007,0,.462,-.279,.002)
  shadow(r,0,0,0,1.94,.578,.19)
  const drawer=group(r,'Mobile filing pedestal',.59,0,.027)
  for(const x of [-.167,.167])for(const z of [-.162,.162]){
    cyl(drawer,m.chrome,.014,.025,x,.066,z)
    const wheel=cyl(drawer,m.rubber,.029,.035,x,.029,z)
    wheel.rotation.z=PI/2
  }
  box(drawer,m.rail,.438,.572,.414,0,.357,0,.004)
  box(drawer,m.graphite,.434,.558,.004,0,.357,.208)
  for(const [y,h] of [[.206,.248],[.409,.148],[.561,.143]]){
    box(drawer,m.enamel,.43,h,.018,0,y,.218,.002)
    for(const x of [-.07,.07])rod(drawer,m.silver,.005,[x,y+h/2-.038,.227],[x,y+h/2-.038,.248])
    box(drawer,m.silver,.166,.012,.012,0,y+h/2-.038,.248,.004)
  }
  faceCircle(drawer,m.chrome,.008,.003,.185,.602,.229)
  box(drawer,m.graphite,.008,.0018,.001,.185,.602,.231)
  shadow(drawer,0,0,0,.74,.60,.23)
  // Under-desk cable tray and a real-sized pass-through bezel.
  const power=group(r,'Display cable tidy',screenOffset,0,0)
  cyl(power,m.seam,.032,.003,.175,.751,-.238)
  cyl(power,m.graphite,.027,.001,.175,.753,-.238)
  box(power,m.rubber,.101,.027,.058,.181,.455,-.241,.005)
  tube(power,m.white,.0033,[[.175,.716,-.238],[.188,.66,-.245],[.213,.53,-.251],[.174,.469,-.238]])
  // Three-part wall trunking and the same UK faceplate used along the
  // bench run (casework-22, 23). Preserve the office outlet positions.
  const strip=group(r,'Desk service strip',0,.896,westWall-deskX)
  box(strip,m.rail,1.912,.167,.046,0,0,.023,.002)
  for(const s of [-1,1])box(strip,m.enamel,1.910,.036,.006,0,s*.065,.047,.001)
  box(strip,m.enamel,1.910,.091,.006,0,0,.047,.001)
  // Keep the outlet plates as individually measurable assemblies.
  for(const x of [-.386,.409,.695])socket(strip,x,0,.050).userData.dynamic=true
  box(strip,m.white,.047,.045,.032,.376,-.008,.073,.007)
  cyl(strip,m.white,.0051,.014,.376,-.035,.073,14)
  for(let i=0;i<3;i++)cyl(strip,m.rail,.00522,.0007,.376,-.033-i*.0029,.073,14)
  tube(r,m.white,.0033,[[.23+screenOffset,.456,-.241],[.155,.449,-.242],[.35,.483,-.25],
    [.376,.592,-.282],[.376,.690,-.2885],[.376,.72,-.2885],
    [.376,.75,-.2885],[.376,.76,-.287],[.376,.789,-.253],
    [.376,.815,-.2205],[.376,.857,-.2205]],80)
}

function computer(r,m) {
  const c=group(r,'24-inch report display',-.03,.75,-.126)
  shadow(c,0,0,0,.261,.234,.32)
  // The profile in office-14 shows a tangent from the hinge to the foot.
  // Keep the 130 × 147 mm footprint from office-01 and the pivot center fixed.
  const base=group(c,'iMac stand')
  const foot=.00655, lean=.2366, pivot=.00762, gauge=.00626, half=.0648
  slab(base,m.silver,.130,.147,.00545,.0066,0,foot-.00545/2,0,8).rotation.x=-PI/2
  for(const x of [-.055,.055]){
    slab(base,m.silver,.017,.142,.00088,.004,x,.00044,0,2).rotation.x=-PI/2
    slab(base,m.rubber,.0169,.1419,.00022,.004,x,.00099,0,2).rotation.x=-PI/2
  }

  // Local Y runs up the incline to the point of tangency. Local Z measures
  // sheet thickness. The oblong opening cuts through both faces of the leg.
  const y0=.180+pivot*sin(lean), z0=-.0012-pivot*cos(lean)
  const low=-.15, high=-.02
  const leg=new THREE.Shape()
  leg.moveTo(-half,low)
  leg.lineTo(half,low)
  leg.lineTo(half,high)
  leg.lineTo(-half,high)
  leg.closePath()
  const slot=new THREE.Path()
  slot.absarc(0,-.0597,.0135,0,PI,false)
  slot.lineTo(-.0135,-.0821)
  slot.absarc(0,-.0821,.0135,PI,TAU,false)
  slot.closePath()
  leg.holes.push(slot)
  const support=new THREE.ExtrudeGeometry(leg,{depth:gauge,bevelEnabled:false,curveSegments:12})
  mesh(base,support,m.silver,0,y0,z0).rotation.x=lean

  // At both ends the side profile continues across the full width. The
  // outer and inner radii meet the foot horizontally, with no crossbar.
  function fold(profile,detail){
    profile.closePath()
    const geo=new THREE.ExtrudeGeometry(profile,{depth:2*half,bevelEnabled:false,curveSegments:detail})
    mesh(base,geo.rotateY(-PI/2),m.silver,half,y0,z0).rotation.x=lean
  }
  const heel=new THREE.Shape(), outer=.0084, inner=.005
  const arcY=(z,r)=>(foot+r-y0+z*sin(lean))/cos(lean)
  heel.absarc(-outer,arcY(-outer,outer),outer,0,lean-PI/2,true)
  heel.absarc(gauge+inner,arcY(gauge+inner,inner),inner,lean-PI/2,-PI,true)
  heel.lineTo(gauge,low)
  heel.lineTo(0,low)
  fold(heel,7)

  const hinge=new THREE.Shape(), fillet=pivot-gauge
  hinge.absarc(pivot,0,pivot,PI,-PI/2,true)
  hinge.absarc(pivot,-pivot-fillet,fillet,PI/2,PI,false)
  hinge.lineTo(gauge,high)
  hinge.lineTo(0,high)
  fold(hinge,20)
  for(const s of [-1,1]){
    rod(base,m.seam,.00608,[half*s,.180,-.0012],[.0649*s,.180,-.0012],32)
    // A shallow crown catches the light on the machined end caps.
    const cap=new THREE.ConeGeometry(.00578,.0001,32,1,true)
    mesh(base,cap,m.chrome,.06495*s,.180,-.0012).rotation.z=-s*PI/2
  }
  box(base,m.seam,.126,.0034,.0036,0,.1805,.007)
  batchLandmark(base)
  // Housing proportions and the port details are drawn from office-09,
  // 13 and 14. The display is tipped back slightly, keeping its top at 461 mm.
  const tilt=-.127
  const head=group(c,'Retina display',0,.461-.187*cos(tilt)+.00495*sin(tilt),.001)
  head.rotation.x=tilt
  // The four slots and the circular seat in office-13 are actual recesses.
  // Their dark backs sit inside the rear face, flush in the side elevation.
  const shell=outline(.547,.374,.0104)
  for(let i=0;i<4;i++){
    const x=.1466+.01498*i, y=-.16
    const jack=new THREE.Path()
    jack.absarc(x,y+.00285,.00159,0,PI,false)
    jack.lineTo(x-.00159,y-.00285)
    jack.absarc(x,y-.00285,.00159,PI,TAU,false)
    jack.closePath()
    shell.holes.push(jack)
    box(head,m.black,.0036,.0094,.00032,x,y,-.00519)
    slab(head,m.silver,.00056,.0066,.00036,.00028,x,y,-.00552,3)
  }
  for(const [x,radius] of [[0,.0078],[-.24,.00765]]){
    const opening=new THREE.Path().absarc(x,-.16,radius,0,TAU,false)
    shell.holes.push(new THREE.Path(opening.getPoints(16)))
  }
  mesh(head,new THREE.ExtrudeGeometry(shell,{depth:.0108,bevelEnabled:false,curveSegments:8}),m.silver,0,0,-.00585)
  slab(head,m.white,.5458,.3728,.0009,.0100,0,0,.00528,8)
  slab(head,m.chin,.5459,.0547,.0008,.0099,0,-.159,.0060,7)
  box(head,m.chin,.5459,.010,.0008,0,-.1369,.0060)
  box(head,m.seam,.5459,.00034,.00025,0,-.13165,.00613)
  slab(head,m.black,.5212,.2937,.00032,.0016,0,.0278,.00587)
  const p=surface(head,.520,.2925,0,.0278,.00608,1280,720)
  p.m.name='Laboratory report'
  faceCircle(head,m.black,.003,.00054,0,.18195,.00597,28)
  faceCircle(head,m.lensInk,.00212,.00028,0,.18195,.00628,24)
  faceCircle(head,m.chin,.00054,.00012,-.00062,.18261,.00644,12)
  // Outline of the rear mark in office-13. Coordinates in mm are measured
  // up from the display center, with X increasing to the right in that view.
  const mark=new THREE.Shape(), leaf=new THREE.Shape()
  mark.moveTo(32.9,63.1)
  mark.bezierCurveTo(22.7,77.2,7.2,67.5,1.1,67.5)
  mark.bezierCurveTo(-2.2,67.5,-7.2,71.2,-13.5,71.2)
  mark.bezierCurveTo(-25.4,71.2,-34.2,61,-34.2,46.7)
  mark.bezierCurveTo(-34.2,29.3,-21,6.4,-12.1,6.4)
  mark.bezierCurveTo(-7.3,6.4,-4.9,9.9,1.9,9.9)
  mark.bezierCurveTo(7.7,9.9,10.7,6.4,16,6.4)
  mark.bezierCurveTo(24.2,6.4,32.2,21.3,35,29.3)
  mark.bezierCurveTo(19.9,35.6,21.7,56.2,32.9,63.1)
  leaf.moveTo(.4,72.5)
  leaf.bezierCurveTo(-.1,82.2,8.4,91.4,17.6,92)
  leaf.bezierCurveTo(18.5,82.8,10.1,72.1,.4,72.5)
  const emblem=new THREE.ShapeGeometry([mark,leaf],10)
  mesh(head,emblem.rotateY(PI).scale(.001,.001,1),m.badge,0,0,-.00595)
  rod(head,m.seam,.00208,[-.27339,-.16925,.0001],[-.27351,-.16925,.0001],20)
  rod(head,m.black,.00181,[-.27350,-.16925,.0001],[-.27354,-.16925,.0001],20)
  faceCircle(head,m.seam,.00782,.00028,-.24,-.16,-.00546,24)
  faceCircle(head,m.silver,.00722,.00030,-.24,-.16,-.005695,24)
  // The dark well is visible between the concentric machined rims. The
  // plug remains with the desk lead and seats in this recess in the room.
  faceCircle(head,m.graphite,.00795,.0004,0,-.16,-.0038,32)
  function rim(finish,outer,inner,depth,segments){
    const section=[[outer,.0038],[outer,depth-.00026],[outer-.00026,depth],
      [inner+.00018,depth],[inner,depth-.00018],[inner,.0038]]
    const geo=new THREE.LatheGeometry(section.map(([r,d])=>new THREE.Vector2(r,d)),segments)
    mesh(head,geo.rotateX(-PI/2),finish,0,-.16)
  }
  rim(m.silver,.00735,.00597,.00583,28)
  rim(m.chrome,.00532,.00364,.00537,24)
  rim(m.silver,.00309,.00164,.00495,20)
  const lead=group(r,'Desk power lead',...c.position.toArray())
  const plug=group(lead,'Magnetic plug',...head.position.toArray())
  plug.rotation.copy(head.rotation)
  faceCircle(plug,m.white,.0067,.01335,0,-.16,-.012375,24)
  tube(lead,m.white,.0033,[
    [0,.117,.002],[0,.115,-.019],[0,.112,-.034],[.009,.070,-.066],
    [.03,.014,-.115],[.075,.006,-.125],[.157,.006,-.129],[.195,.017,-.121],[.205,.0026,-.112]
  ],40)
  batchLandmark(c)
  return p
}

// Orthographic key positions read from the British-English top view in
// office-11. The source rectangle spans (33,365) to (1167,835) in 1200 px.
// Artwork is drawn locally at twice that scale, never pasted from a photo.
function keyboard(r,m) {
  const k=group(r,'Wireless keyboard',-.031,.75,.151,-.016)
  shadow(k,0,0,0,.368,.164,.24)
  const w=.2789,d=.1149, sx=w/1134,sy=d/470,rake=.0592
  const body=group(k,'Aluminium key bed',0,.00597,0)
  body.rotation.x=rake
  m.keys.color.setHex(0xfffaf4)
  m.keywell.color.setHex(0x303235)
  const bed=slab(k,m.silver,w,d-.00055,.0038,.0087,0,0,.000275,7)
  const pos=bed.geometry.attributes.position
  for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)>0?.00597+(pos.getY(i)-.000275)*Math.tan(rake):.00054)
  bed.geometry.computeVertexNormals()
  bed.rotation.x=-PI/2
  slab(k,m.white,w-.00062,d-.00117,.00045,.00839,0,.00036,.000275,7).rotation.x=-PI/2
  for(const x of [-.128,.128])for(const z of [-.047,.047])cyl(k,m.rubber,.0054,.00056,x,.00028,z,14)
  // The rear view (office-16) puts the silver button at the outer end of
  // the green inset. The top view gives its center, level with Touch ID.
  slab(k,m.graphite,.009,.0033,.00018,.0016,0,.0048,-.05692).rotation.y=PI
  slab(k,m.silver,.0063,.00047,.00012,.00023,0,.0048,-.05706).rotation.y=PI
  slab(k,m.white,.055,.0017,.00009,.00085,-.1015,.0048,-.05692).rotation.y=PI
  slab(k,m.rubber,.005,.00255,.00013,.00127,.127,.0048,-.05692).rotation.y=PI
  slab(k,m.switchOn,.00455,.00213,.00009,.00106,.127,.0048,-.05699).rotation.y=PI
  faceCircle(k,m.silver,.0011,.00046,.1282,.0048,-.05722,20)
  const print=surface(body,w,444*sy,0,.001718,0,2268,888,true,true)
  print.m.material.transparent=true;print.m.material.depthWrite=false
  print.m.rotation.x=-PI/2
  const g=print.g
  const X=x=>(x-33)*2,Y=y=>(y-378)*2
  const color='#7c7d7e'
  g.textBaseline='middle'
  g.strokeStyle=color
  g.lineWidth=2.1
  g.lineJoin=g.lineCap='round'
  const inkAt=(s,x,y,sz=20,align='center')=>write(g,s,X(x),Y(y),sz*2,color,400,align)
  function poly(x,y,p,fill=false) {
    g.beginPath()
    for(const [a,b] of p)g.lineTo(X(x+a),Y(y+b))
    if(fill){g.fillStyle=color;g.fill()}else g.stroke()
  }
  function ring(x,y,r,fill=false,a=0,b=TAU){
    g.beginPath()
    g.arc(X(x),Y(y),r*2,a,b)
    if(fill){g.fillStyle=color;g.fill()}else g.stroke()
  }
  // One reusable set of cap moulds. Wells and key tops batch by finish.
  const keyShapes=new Map()
  function shape(width,height,corner,margin) {
    const a=width/2+margin,b=height/2+margin
    // The four outer caps follow the large corner of the case. Sample
    // those arcs more finely without adding the cost to every other key.
    const p=new THREE.Shape()
    function arc(index,x,y,start){
      const wide=corner===index,r=(wide?.00595:.0017)+margin,n=wide?8:3
      for(let i=0;i<=n;i++){
        const t=(start+i/n)*PI/2
        const px=x*(a-r)+r*cos(t),py=y*(b-r)+r*sin(t)
        if(index===3&&!i)p.moveTo(px,py)
        else p.lineTo(px,py)
      }
    }
    arc(3,1,-1,-1);arc(2,1,1,0);arc(1,-1,1,1);arc(4,-1,-1,2)
    p.closePath()
    return p
  }
  function enterShape(offset) {
    const path=new THREE.Shape()
    const points=[[-33,70],[33,70],[33,-70],[-13,-70],[-13,5],[-33,5]]
    // The horizontal step halfway down Return faces the row below.
    const xy=points.map(([a,b])=>[a*sx+Math.sign(a)*offset,b*sy+(b===70?offset:-offset)])
    function inset(p,q){
      const ratio=.00148/Math.hypot(q[0]-p[0],q[1]-p[1])
      return [p[0]+(q[0]-p[0])*ratio,p[1]+(q[1]-p[1])*ratio]
    }
    path.moveTo(...inset(xy[0],xy.at(-1)))
    xy.forEach((p,i)=>{
      if(i)path.lineTo(...inset(p,xy[i-1]))
      path.quadraticCurveTo(...p,...inset(p,xy[(i+1)%xy.length]))
    })
    path.closePath()
    return path
  }
  // An indexed face and two narrow bands keep the bevel crisp without
  // duplicating the full extrusion and its hidden lower bevel on every key.
  function keycap(plan){
    function loop(margin){
      const p=plan(margin).getPoints(3)
      if(p[0].equals(p.at(-1)))p.pop()
      return THREE.ShapeUtils.isClockWise(p)?p.reverse():p
    }
    const crown=loop(-.00018),rim=loop(0),n=rim.length
    const points=[],uv=[],faces=THREE.ShapeUtils.triangulateShape(crown,[]).flat()
    function ring(path,z){
      for(const {x,y} of path){points.push(x,y,z);uv.push(x,y)}
    }
    // Duplicate only the hard edges so the top and bottom have flat normals.
    ring(crown,.00136);ring(crown,.00136)
    ring(rim,.00115)
    ring(rim,-.00026);ring(rim,-.00026)
    for(let i=0;i<n;i++)for(const band of [n,2*n]){
      const a=i+band,b=(i+1)%n+band
      faces.push(a+n,b+n,b,a+n,b,a)
    }
    for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(rim,[]))faces.push(4*n+c,4*n+b,4*n+a)
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    return geo
  }
  function cap(left,right,y,h=64,corner=0){
    const l=right-left
    const key=[Math.round(l*10),h,corner].join('-')
    if(!keyShapes.has(key)){
      const plan=margin=>corner===5?enterShape(margin):shape(l*sx,h*sy,corner,margin)
      keyShapes.set(key,[new THREE.ShapeGeometry(plan(.00038),3),keycap(plan)])
    }
    const [well,top]=keyShapes.get(key)
    const x=(left+right)/2
    mesh(body,well,m.keywell,(x-600)*sx,.000084,(y-600)*sy).rotation.x=-PI/2
    mesh(body,top,m.keys,(x-600)*sx,.00034,(y-600)*sy).rotation.x=-PI/2
    return x
  }

  cap(46,150,412,64,1)
  inkAt('esc',67,429,14)
  for(let i=1;i<=12;i++){
    const x=161+(i-1)*77.25+32.5,y=401
    cap(x-32.5,x+32.5,412)
    inkAt('F'+i,x,430,10)
    if(i<=2) {
      const r=1.5+i*1.1
      ring(x,y,r)
      for(let j=0;j<8;j++){
        const a=TAU*j/8
        poly(x,y,[[cos(a)*(r+2),sin(a)*(r+2)],[cos(a)*(r+4),sin(a)*(r+4)]])
      }
    } else if(i===3) {
      for(const [dx,dy,w,h] of [[-8,-5,9,4],[4,-5,5,11],[-8,2,9,4]])poly(x,y,[[dx,dy],[dx+w,dy],[dx+w,dy+h],[dx,dy+h],[dx,dy]])
    } else if(i===4) {
      ring(x-1,y-1,4.7);poly(x,y,[[2,2],[6.8,6.8]])
    } else if(i===5) {
      g.beginPath();g.roundRect(X(x-2),Y(y-7),8,19,4);g.stroke()
      ring(x,y,4.4,false,0,PI);poly(x,y,[[0,4.4],[0,7]])
      poly(x,y,[[-3,7],[3,7]])
    } else if(i===6) {
      ring(x,y,6.6,false,.25,4.5);ring(x+4,y-4,5.9,false,1.15,3.54)
    } else if(i<=9) {
      const s=i===7?-1:1
      for(const o of (i===8?[-6]:[-8,0]))poly(x,y,[[s*o,-5],[s*(o+8),0],[s*o,5],[s*o,-5]])
      if(i===8)for(const d of [5,8])poly(x,y,[[d,-5],[d,5]])
    } else {
      poly(x-1,y,[[-5,-2],[-2,-2],[2,-5],[2,5],[-2,2],[-5,2],[-5,-2]])
      for(let j=0;j<i-10;j++)ring(x+1,y,4+j*3,false,-.86,.86)
    }
  }
  const id=cap(1089,1154,412,64,2)
  cyl(body,m.seam,.00495,.00013,(id-600)*sx,.00173,-188*sy,48)
  cyl(body,m.silver,.00479,.00016,(id-600)*sx,.00179,-188*sy,48)
  cyl(body,m.keys,.00468,.0002,(id-600)*sx,.00184,-188*sy,40)
  const top=['±','!','@','£','$','%','^','&','*','(',')','_','+']
  const lower=['§','1','2','3','4','5','6','7','8','9','0','-','=']
  function row(start,y,items){
    items.forEach((legend,i)=>{
      const left=start+i*77.2
      const x=cap(left,left+65,y)
      if(Array.isArray(legend)){
        inkAt(legend[0],x,y-14,16);inkAt(legend[1],x,y+14,21)
      } else {
        inkAt(legend,x,y,21)
        if(legend==='F'||legend==='J')box(body,m.white,.0039,.00025,.00051,(x-600)*sx,.00182,(y-579)*sy)
      }
    })
  }
  row(46,487,lower.map((s,i)=>[top[i],s]))
  inkAt('€',251,501,14);inkAt('#',329,501,14)
  cap(1050,1154,487);inkAt('⌫',1134,501,17)
  cap(46,150,563);inkAt('⇥',65,578,17)
  row(162,563,[...'QWERTYUIOP',['{','['],['}',']']])
  cap(1088,1154,601,140,5);inkAt('↩',1134,578,18)
  cap(46,169,639);inkAt('⇪',65,653,18);ring(59,621,2,true)
  row(181,639,[...'ASDFGHJKL',[':',';'],['"',"'"],['|',String.fromCharCode(92)]])
  cap(46,131,714);inkAt('⇧',65,729,18)
  row(142,714,[['~',String.fromCharCode(96)],...'ZXCVBNM',['<',','],['>','.'],['?','/']])
  cap(992,1154,714);inkAt('⇧',1135,729,18)
  cap(46,111,790,64,4)
  ring(66,801,7)
  for(const y of [-3,0,3])poly(66,801,[[-6.3,y],[6.3,y]])
  for(const s of [-1,1])poly(66,801,[[0,-7],[s*3,-4],[s*3,4],[0,7]])
  for(const [l,b,label,symbol,right] of [
    [123,188,'control','⌃',false],[200,265,'option','⌥',false],[277,363,'command','⌘',false],
    [761,845,'command','⌘',true],[857,922,'option','⌥',true]]){
    const x=cap(l,b,790)
    inkAt(label,x,806,14);inkAt(symbol,right?b-18:l+18,777,18)
  }
  cap(374,749,790)
  cap(934,999,790);cap(1089,1154,790,64,3)
  cap(1011,1077,773.5,31.5);cap(1011,1077,806.5,31.5)
  for(const [x,y,a] of [[967,790,PI],[1121,790,0],[1044,773,-PI/2],[1044,807,PI/2]]){
    poly(x,y,[[4,0],[-3.4,3.3],[-3.4,-3.3]].map(([u,v])=>[u*cos(a)-v*sin(a),v*cos(a)+u*sin(a)]),true)
  }
  print.texture.needsUpdate=true
  batchLandmark(k)
  magicMouse(r,m)
}

function magicMouse(r,m) {
  const mouse=group(r,'Wireless mouse',.213,.75,.138,-.10)
  shadow(mouse,0,0,0,.099,.149,.27)
  const W=.02855,D=.05675,sides=64
  // Fit the unshadowed outline in office-26, holding width and length at
  // their published values. b is the longitudinal position from -1 to 1.
  const width=b=>W*(max(0,1-abs(b)**6.68)**.428-.0714*b*b*(1-b*b))
  const edge=t=>[Math.sign(sin(t))*width(cos(t)),D*cos(t)]
  // The crest and seam have different curves in profile (office-17).
  // Interpolate across the width of the shell at each longitudinal station.
  const height=(x,z)=>{
    const b=z/D,q=b*b,a=x/max(.000001,width(b))
    const crest=.0216-q*(.01025+q*(.00644-q*(.00559-.00525*q)))
    const rim=.01510-q*(.0088+q*(.0028-.00175*q))
    return crest+(rim-crest)*a*a
  }
  m.pointerMark.color.setHex(0xb2b8bf)
  m.pointerMark.roughness=.54
  // The white surface follows a shallow convex arc. The aluminum underbody
  // is widest just below its rim and narrows down to two parallel skids.
  sheet(mouse,m.pointer,(u,v)=>{
    const [x,z]=edge(u*TAU)
    return [x*v,height(x*v,z*v),z*v]
  },sides,15,true)
  const ring=(u,v)=>{
    const [x,z]=edge(u*TAU)
    return [x*(1-.0019*v*v),height(x,z)-.00235*v,z*(1-.016*v*v)]
  }
  sheet(mouse,m.pointer,ring,sides,3,true)
  sheet(mouse,m.seam,(u,v)=>ring(u,1+.17*v),sides,1,true)
  sheet(mouse,m.silver,(u,v)=>{
    const [x,y,z]=ring(u,1.17),a=PI*.5*v
    const r=.784+.216*cos(a)
    return [r*x,.00129+(y-.00129)*(1-sin(a)),r*z]
  },sides,7,true)
  sheet(mouse,m.silver,(u,v)=>{
    const [x,,z]=ring(u,1.17)
    return [x*.784*v,.00129,z*.784*v]
  },sides,1)
  // Underside spacing and lengths follow office-26. The shallow bevel
  // finishes at y=0, keeping both runners level with the desktop.
  const runner=new THREE.ExtrudeGeometry(outline(.00426,.07837,.00213),{
    depth:.00087,bevelSize:.00034,bevelThickness:.00028,bevelSegments:1,curveSegments:5
  })
  for(const s of [-1,1])mesh(mouse,runner,m.rubber,s*.01554,.00115,0).rotation.x=PI/2
  cyl(mouse,m.silver,.00375,.00016,0,.00124,-.03594,32)
  cyl(mouse,m.black,.00353,.00019,0,.00113,-.03594,32)
  const optic=new THREE.SphereGeometry(1,14,5,0,TAU,PI/2,PI/2)
  for(const [x,radius] of [[-.00128,.00153],[.00185,.00115]]){
    mesh(mouse,optic,m.lensInk,x,.00108,-.03594).scale.set(radius,.0003,radius)
  }
  slab(mouse,m.black,.00258,.00525,.0001,.00129,-.00826,.00125,-.03596).rotation.x=PI/2
  slab(mouse,m.switchOn,.00242,.00508,.00012,.00121,-.00826,.00115,-.03596).rotation.x=PI/2
  cyl(mouse,m.silver,.00123,.0004,-.00826,.00095,-.03715,24)
  slab(mouse,m.black,.0088,.00297,.00016,.00148,0,.00122,.03586).rotation.x=PI/2
  slab(mouse,m.silver,.00645,.00065,.00018,.00032,0,.00106,.03586).rotation.x=PI/2
  silverBadge(mouse,m.pointerMark,.01065,.01265,(x,y)=>[x,height(x,.030-y)+.00013,.030-y])
  batchLandmark(mouse)
}

// Shared hardware for the office and the independent archive sheet. Each
// exhibit supplies its own printed data at local y = 5.28 mm.
export function addStationery(parent,x=.145,z=.021,ry=.071,m=materials()) {
  const d=group(parent,'MAULflexx A4 clipboard')
  // MAULflexx 2361037. Keep the 225 × 315 mm board and the low metal
  // spring under the 13 mm product height (office-23).
  slab(d,m.fileBlue,.225,.315,.0035,.0085,0,.00175,0).rotation.x=-PI/2
  for(let i=0;i<5;i++){
    box(d,i%2?m.ivory:m.paper,.210,.000335,.297,.00021*sin(7*i),.00367+i*.00034,.00016*cos(3*i))
  }
  // Stamped steel beneath the rolled hinge. The hanging tab projects past
  // the board in office-23, so it is absent in this 315 mm footprint.
  box(d,m.chrome,.100,.0015,.029,0,.00603,-.1408,.00072)
  box(d,m.seam,.096,.00068,.020,0,.00710,-.1415,.00032)
  rod(d,m.chrome,.00049,[-.046,.00745,-.1492],[.046,.00745,-.1492],12)
  rod(d,m.graphite,.00029,[-.047,.00686,-.1313],[.047,.00686,-.1313],10)
  rod(d,m.chrome,.0032,[-.044,.0098,-.1542],[.044,.0098,-.1542],24)
  for(const s of [-1,1]){
    cyl(d,m.seam,.00435,.00027,s*.037,.00753,-.140,20)
    const cap=mesh(d,new THREE.SphereGeometry(.00405,16,6,0,TAU,0,PI/2),m.polish,s*.037,.00765,-.140)
    cap.scale.y=.39
    cyl(d,m.chrome,.0019,.00028,s*.037,.00918,-.140,16)
    rod(d,m.graphite,.0026,[s*.044,.010,-.1542],[s*.045,.010,-.1542],16)
    tube(d,m.polish,.00108,[[s*.044,.010,-.1542],[s*.0455,.010,-.1538],
      [s*.046,.0095,-.151],[s*.046,.0091,-.141]],10,8)
    // Each grip wraps the wire at a right angle. Short flutes run along
    // both legs of the black moulding in the real clip.
    box(d,m.rubber,.0058,.0048,.018,s*.0456,.00945,-.14135,.0016)
    box(d,m.rubber,.016,.0043,.0076,s*.0406,.0091,-.1335,.00165)
    for(const k of [-1,0,1]){
      box(d,m.graphite,.00055,.00047,.0088,s*.0456+.0013*k,.01185,-.1444)
      box(d,m.graphite,.0067,.00047,.00063,s*.037,.01122,-.1335+.00165*k)
    }
  }
  tube(d,m.chrome,.00118,[[-.038,.0092,-.1343],[-.018,.0092,-.134],[0,.0105,-.1378],
    [.018,.0092,-.134],[.038,.0092,-.1343]],32,8)
  const pen=group(parent,'Retractable pen',x,.00545,z,ry)
  // Radius and axial position in mm. The three steps below the rounded
  // button and the barrel seam follow the diagonal profile in office-27.
  const turned=(finish,profile)=>{
    const line=profile.map(([r,z])=>new THREE.Vector2(r/1000,z/1000))
    mesh(pen,new THREE.LatheGeometry(line,22),finish).rotation.x=PI/2
  }
  turned(m.polish,[[0,-68],[2.37,-68],[2.60,-67.84],[2.72,-67.47],[2.94,-64],
    [3,-59.2],[2.93,-58.8],[0,-58.8]])
  turned(m.seam,[[2.9,-59.05],[3.58,-59.05],[3.76,-58.88],[3.76,-58.67]])
  turned(m.chrome,[[3.48,-58.89],[3.85,-58.61],[3.96,-58.37],[3.96,-55.76],
    [3.71,-55.54],[4.23,-55.36],[4.62,-50.5],[4.92,-43],[5.06,-34],
    [5.13,-24],[5.25,-16],[5.45,-15.58],[5.11,-15.34]])
  turned(m.seam,[[5.11,-15.34],[5.15,-15.26],[5.13,-15.10]])
  m.penBlue.color.setHex(0x1e2c4f)
  turned(m.penBlue,[[5.13,-15.10],[5.45,-14.91],[5.26,-13],[5.17,-5],[5.04,10],
    [4.78,21],[4.41,31],[3.81,44],[3.17,53],[2.61,59],[2.14,63],[1.74,65.4],[1.51,65.6]])
  turned(m.polish,[[1.51,65.6],[1.26,66.45],[.42,68.9],[0,69]])
  // Pressed arrow clip. A rib runs down the centre of a folded, tapered
  // metal strip. Both the return at the collar and the tip meet the barrel.
  const sections=[
    [-57.15,1.66,3.55],[-56.83,1.93,5.60],[-56.30,1.93,6.52],[-55.46,1.93,6.98],
    [-53.90,1.91,7.27],[-50.25,1.88,7.48],[-46.95,1.86,7.52108],[-43.62,1.83,7.49],
    [-41.70,1.70,7.42],[-40,.68,7.33],[-26.05,.64,6.99],[-25.96,1.78,6.99],
    [-25.37,1.84,6.97],[-20.20,.52,6.33],[-19.82,.33,5.95],[-19.75,.25,5.20]
  ]
  const cross=[[-1,-.55],[-1,-.30],[-.8,-.10],[0,0],[.8,-.10],[1,-.30],[1,-.55],[0,-.43],[-1,-.55]]
  sheet(pen,m.polish,(u,v)=>{
    const [z,w,h]=sections[Math.round(v*(sections.length-1))]
    const [x,y]=cross[Math.round(u*(cross.length-1))]
    return [x*w/1000,(y+h)/1000,z/1000]
  },cross.length-1,sections.length-1,true)
  // The recessed spine and three opposing pairs of flutes are visible
  // even where the steel reflects a bright part of the room.
  const groove=sections.slice(4,-1)
  sheet(pen,m.seam,(u,v)=>{
    const [z,w,h]=groove[Math.round(v*(groove.length-1))]
    const x=(2*u-1)*min(.205,.52*w)
    return [x/1000,(h+.020-.125*abs(x)/w-.035*(2*u-1)**8)/1000,z/1000]
  },6,groove.length-1,true)
  for(const s of [-1,1]){
    for(let i=4;i<7;i++){
      const [z,w,h]=sections[i],[next,,top]=sections[i+1]
      rod(pen,m.seam,.000119,[.00090*w*s,(h-.204)/1000,z/1000],
        [0,(top-.104)/1000,next/1000],6)
    }
    rod(pen,m.seam,.000118,[.00148*s,.00681,-.02537],[0,.00632,-.02020],6)
  }
  const brand=text(pen,'PARKER',.012,.00245,0,0,-.01745,{color:'#555c60',size:.82,weight:400})
  brand.scale.setScalar(1)
  brand.geometry=new THREE.PlaneGeometry(.012,.00245,16,1)
  const letters=brand.geometry.attributes.position
  for(let i=0;i<letters.count;i++){
    const r=.00528-.014*letters.getY(i),a=letters.getX(i)/r
    letters.setXYZ(i,r*sin(a),r*cos(a),-letters.getY(i))
  }
  brand.geometry.computeVertexNormals()
  shadow(parent,x,0,z,.028,.175,.23).userData.heldWith='jotter'
  batchLandmark(pen)
  batchLandmark(d)
  return {board:d,pen}
}

function paperAndFiles(r,m) {
  const d=group(r,'Archive folio',.243,.75,.078,-.126)
  shadow(d,0,0,0,.372,.398,.22).userData.heldWith='maul'
  const {board}=addStationery(d,-.131,0,.061,m)
  // Mount the printed stock on the moving board, not the fixed desk.
  const page=surface(board,.21,.297,0,.00528,0,630,891,false)
  page.m.rotation.x=-PI/2
  page.m.geometry.dispose()
  const stock=new THREE.PlaneGeometry(.210,.297,18,24)
  const pos=stock.attributes.position
  for(let i=0;i<pos.count;i++){
    const curl=smooth(pos.getX(i),.064,.105)*smooth(-pos.getY(i),.12,.1485)
    pos.setZ(i,.00104*curl)
  }
  stock.computeVertexNormals()
  page.m.geometry=stock
  const g=page.g
  rect(g,'#f8f6f1',0,0,630,891)
  write(g,'MONETA    /    LAB 01',46,84,21,ink,700)
  rect(g,ink,46,109,538,3)
  write(g,'Glass filter records',46,178,51,ink,600)
  write(g,'SRM 930    /    Set 100',46,229,28,'#48717b')
  const rows=nist.filters[0].transmittancePercent
  const start=nist.years[0],end=nist.years.at(-1)
  write(g,'Nominal 10% filter',46,328,28,ink,600)
  write(g,'Light transmitted (%)',46,367,24,'#425261')
  ;[...['nm',start,end]].forEach((value,i)=>write(g,value,46+i*195,433,24,ink,700,'left',true))
  nm.forEach((w,i)=>{
    const y=498+i*51
    rect(g,'#b3c2c6',46,y-35,538,2)
    ;[w,rows[0][i].toFixed(2),rows.at(-1)[i].toFixed(2)].forEach((value,j)=>write(g,value,46+j*195,y,25,ink,500,'left',true))
  })
  write(g,'NIST SP 260-116    /    Table 10a',46,821,22,ink,500)
  page.texture.needsUpdate=true
  batchLandmark(d)
  const files=group(r,'Reference files',.69,.75,-.094)
  shadow(files,0,0,0,.48,.393,.16)
  box(files,m.rail,.303,.003,.265,0,.002,0)
  for(const x of [-.149,.149])box(files,m.rail,.004,.180,.25,x,.091,0,.001)
  const titles=['REFERENCE','OPTICS','CASE FILES','REPORTS']
  ;[m.navy,m.blue,m.teal,m.seam].forEach((finish,i)=>{
    const binder=group(files,'Ring binder',-.108+i*.072,.003,0)
    box(binder,m.paper,.062,.293,.221,0,.152,-.007)
    for(const x of [-.034,.034]) box(binder,finish,.003,.310,.242,x,.155,0,.0007)
    box(binder,finish,.069,.31,.007,0,.155,.119,.0012)
    box(binder,m.white,.051,.131,.0008,0,.22,.1231)
    text(binder,titles[i],.110,.015,0,.22,.1238,{weight:600}).rotation.z=PI/2
    for(const s of [-1,1])box(binder,m.chin,.00093,.134,.00039,.026*s,.22,.12338)
    for(const y of [.152,.287])box(binder,m.chin,.052,.00093,.00039,0,y,.12338)
    faceCircle(binder,m.silver,.013,.002,0,.055,.123)
    mesh(binder,new THREE.TorusGeometry(.0118,.00102,6,24),m.polish,0,.055,.1243)
    faceCircle(binder,m.black,.010,.002,0,.055,.124)
  })
  batchLandmark(files)
}

function desk(ctx,m) {
  const r=group(ctx.scene,'Observation desk',deskX,0,deskZ,PI/2)
  ctx.exhibit('desk',r)
  desktop(r,m)
  const station=group(r,'Review station',screenOffset,0,0)
  keyboard(station,m)
  paperAndFiles(r,m)
  const report=computer(station,m)
  batch(r)
  return report
}

function chair(ctx,m) {
  // LABSIT 2 (9123). The radial dimensions stay inside the office's original
  // caster envelope through a full swivel. The five wheel pivots stay fixed.
  const stand=group(ctx.scene,'LABSIT 2',chairX,0,chairZ,-PI/2)
  ctx.exhibit('chair',stand)
  ctx.block(chairX-.32,chairZ-.32,chairX+.32,chairZ+.327)
  shadow(stand,0,0,0,.78,.86,.18)
  function turnedPart(parent,material,profile,n=24,z=0) {
    const shape=profile.map(([r,y])=>new THREE.Vector2(r,y))
    return mesh(parent,new THREE.LatheGeometry(shape,n),material,0,0,z)
  }
  // The cast hub blends into the five spokes. The exposed piston steps
  // down in diameter at the thin black seal above the outer tube.
  turnedPart(stand,m.polish,[
    [0,.088],[.028,.088],[.031,.091],[.031,.109],[.038,.114],[.038,.132],
    [.033,.138],[.024,.141],[.0235,.147],[.0235,.311]
  ],32)
  turnedPart(stand,m.graphite,[
    [.0235,.308],[.025,.309],[.025,.312],[.022,.314],[.013,.314]
  ],32)
  cyl(stand,m.polish,.013,.090,0,.356,0,24)

  // The hood covers the upper half of the two separate wheels. The pivot
  // sits just ahead of the common axle, with a metal socket above it.
  const hood=new THREE.Shape()
  hood.moveTo(-.025,-.004)
  hood.lineTo(-.025,0)
  hood.absarc(0,0,.025,PI,0,true)
  hood.lineTo(.025,-.004)
  hood.closePath()
  const cover=new THREE.ExtrudeGeometry(hood,{
    depth:.028,curveSegments:6,bevelSize:.0007,bevelThickness:.0007,bevelSegments:1
  })
  cover.translate(0,0,-.014)
  cover.rotateY(-PI/2)
  // Keep the outside tread contour and existing five contact patches.
  const tread=[[0,.009],[.0239,.009]]
  for(let i=3;i<6;i++){
    const v=i/6
    tread.push([.02385+.00215*sin(v*PI)**.26,.003+.0185*v])
  }
  tread.push([.0239,.0217],[.020,.0217],[0,.020])
  for(let i=0;i<5;i++){
    const spoke=group(stand,'Castor',0,0,0,TAU*i/5+.33)
    const arm=(u,v)=>{
      const t=TAU*u
      const length=min(1,v/.8),end=max(0,(v-.8)/.2)
      const round=v===1?0:Math.sqrt(1-end*end)
      return [(.027-.008*length)*round*signed(sin(t),.43),
        .125-.052*length**1.65-.004*end+(.014-.002*length)*round*signed(cos(t),.48),
        .008+.283*length+.017*end]
    }
    sheet(spoke,m.polish,arm,16,15,true)
    turnedPart(spoke,m.polish,[
      [.014,.057],[.019,.057],[.019,.061],[.018,.063],[.016,.072],[0,.072]
    ],20,.291)
    const caster=group(spoke,'Twin wheel',0,0,.291,.37+sin(i)*.78)
    cyl(caster,m.graphite,.0158,.031,0,.043,0,18)
    mesh(caster,cover,m.wheel,0,.026,.007)
    for(const dir of [-1,1]){
      const tire=turnedPart(caster,m.rubber,tread,20)
      tire.rotation.z=-dir*PI/2
      tire.position.set(0,.026,.007)
      const hub=turnedPart(caster,m.wheel,[
        [.0196,.020],[.0196,.022],[0,.0224]
      ],16)
      hub.rotation.z=tire.rotation.z
      hub.position.copy(tire.position)
    }
    shadow(caster,0,0,.007,.098,.107,.38)
    if(i===0)batchLandmark(caster)
  }
  const seat=group(stand,'Swivelling seat')
  seat.userData.dynamic=true
  const docked=-.142
  seat.rotation.y=docked
  turnedPart(seat,m.chair,[
    [.013,.394],[.020,.394],[.025,.397],[.065,.400],[.071,.402],[.087,.422],
    [.088,.430],[0,.430]
  ],32)
  const paddle=[
    [.059,.414,.005],[.112,.414,.006],[.131,.414,.010],[.146,.412,.019],
    [.181,.404,.020],[.191,.401,.018],[.196,.400,.012],[.198,.400,0]
  ]
  sheet(seat,m.wheel,(u,v)=>{
    const [x,y,w]=paddle[Math.round(v*(paddle.length-1))]
    return [-x,y+(w?.0048:0)*signed(cos(TAU*u),.52),.018+w*signed(sin(TAU*u),.46)]
  },12,paddle.length-1,true)

  // One moulding sweeps from the seat lip to the open handgrip. Each row
  // is a section across the shell (z, y, half width, half depth, pitch,
  // lateral rise). The lip drops away before the pad wraps the front.
  const sections=[
    [ .156,.445,0,0,0,0], [ .148,.442,.128,.004,0,.002],
    [ .128,.442,.165,.006,0,.005], [ .102,.437,.199,.007,0,.008],
    [ .089,.434,.215,.007,0,.009], [ .081,.437,.218,.010,0,.014],
    [ .072,.439,.222,.014,0,.018], [ .061,.440,.223,.015,0,.019],
    [ .027,.440,.225,.015,0,.019], [-.041,.440,.225,.015,0,.019],
    [-.100,.440,.222,.015,0,.019], [-.142,.440,.211,.015,0,.019],
    [-.169,.441,.197,.015,.08,.019], [-.187,.444,.176,.015,.22,.018],
    [-.202,.449,.150,.014,.47,.016], [-.214,.458,.128,.013,.78,.013],
    [-.223,.471,.112,.012,1.08,.010], [-.229,.490,.102,.012,1.33,.008],
    [-.233,.514,.097,.012,1.42,.007], [-.243,.590,.085,.012,1.42,.007],
    [-.257,.684,.070,.012,1.42,.007], [-.262,.719,.065,.012,1.42,.007],
    [-.263,.729,.061,.010,1.42,.007], [-.264,.734,.050,.006,1.42,.006],
    [-.265,.736,0,0,1.42,0]
  ]
  const last=sections.length-1,liner=12
  function support(u,v,lining) {
    const start=lining?liner:0
    const [z,y,w,d,pitch,rise]=sections[start+Math.round(v*(last-start))]
    const a=TAU*u,t=a-.17*sin(4*a),side=signed(sin(t),.39)
    const inset=lining?.007+.019*(1-smooth(v,0,.23)):0
    const depth=lining?.011+min(d,.005)*signed(cos(t),.43):d*signed(cos(t),.43)
    const offset=depth+rise*side*side
    return [side*max(0,w-inset),y+offset*cos(pitch),z+offset*sin(pitch)]
  }
  sheet(seat,m.chair,(u,v)=>support(u,v,false),40,last)
  sheet(seat,m.cushion,(u,v)=>support(u,v,true),24,last-liner)
  sheet(seat,m.cushion,(u,v)=>{
    const t=TAU*u,a=PI*v
    const f=v===1?0:signed(sin(a),.24)*(1-.06*smooth(v,.5,.78))
    // Round the rear shoulders into the support while keeping 420 mm depth.
    const z=f*.210*signed(cos(t),cos(t)<0?.80:.48)
    const front=smooth(z,.065,.114)
    const x=f*(.218+.007*front)*signed(sin(t),.48)
    const rise=.007*(x/.225)**2-.006*smooth(z,.15,.205)+.004*smooth(-z,.10,.197)
    return [x,.465-.005*front+rise-(.019+.005*front)*signed(cos(a),.40),z]
  },48,18)

  // Rounded trapezoid with a shallow edge bead on both sides. A loft
  // keeps the highlight continuous around the corners of the back pad.
  const edge=[
    [0,-.021],[.42,-.021],[.73,-.020],[.89,-.018],[.94,-.017],
    [.96,-.0155],[.97,-.016],[.985,-.015],[1,-.010],[1,.010],
    [.985,.015],[.97,.016],[.96,.0155],[.94,.017],[.89,.018],
    [.73,.020],[.42,.021],[0,.021]
  ]
  sheet(seat,m.cushion,(u,v)=>{
    const [f,d]=edge[Math.round(v*(edge.length-1))]
    const a=TAU*u,t=a-.24*sin(4*a)
    const y=.72625+.18025*f*signed(cos(t),.31)
    const x=(.185-.045*smooth(y,.55,.91))*signed(sin(t),.39)*f
    const curve=(x/.180)**2
    return [x,y+(.014-.031*smooth(y,.790,.905))*curve,
      -.206-.053*(y-.529)/.376+.035*curve+d]
  },64,edge.length-1,true)

  // Open handgrip with a flattened, rounded rectangular section.
  const grip=new THREE.CatmullRomCurve3([
    [-.052,.702,-.249],[-.058,.727,-.265],[-.054,.753,-.291],
    [-.045,.758,-.294],[0,.760,-.295],[.045,.758,-.294],
    [.054,.753,-.291],[.058,.727,-.265],[.052,.702,-.249]
  ].map(p=>new THREE.Vector3(...p)))
  sheet(seat,m.chair,(u,v)=>{
    const p=grip.getPoint(v),d=grip.getTangent(v)
    const r=.0062*signed(sin(TAU*u),.44)/Math.hypot(d.x,d.y)
    return [p.x+d.y*r,p.y-d.x*r,p.z+.011*signed(cos(TAU*u),.44)]
  },12,32)
  const badge=group(seat,'Bimos badge',0,.686,-.26955,PI)
  badge.rotation.set(.189,PI,0,'YXZ')
  box(badge,m.silver,.026,.011,.0022,0,0,0,.001)
  text(badge,'bimos',.022,.008,0,0,.00132,{color:'#41494b',weight:600,size:.94})
  batch(stand)
  batch(seat)
  const travel=-1.62-docked
  let target=0
  const nextLabel=()=>target<.5?'Swivel chair':'Face desk'
  ctx.action('chair',nextLabel(),()=>{
    // Reverse a pending turn, or take the longer arc from a stopped drag.
    target=target<.5?1:0
    return nextLabel()
  })
  ctx.grip?.('chair',{
    id:'chair',label:'Swivel chair',object:seat,kind:'hinge',axis:'y',travel,
    read:()=>THREE.MathUtils.clamp((seat.rotation.y-docked)/travel,0,1),
    set(t){
      if(Number.isFinite(t)){
        target=THREE.MathUtils.clamp(t,0,1)
        seat.rotation.y=docked+target*travel
      }
      return nextLabel()
    }
  })
  ctx.update(dt=>{
    const goal=docked+target*travel
    if(goal===seat.rotation.y)return
    const angle=THREE.MathUtils.damp(seat.rotation.y,goal,6,dt)
    seat.rotation.y=abs(goal-angle)<.0001?goal:angle
  })
}

function hangingCoat(root,m) {
  // A suspended Howie coat. Shoulder, cuffs, collar and hem are independent
  // fabric lofts so the silhouette remains continuous from the side.
  const g=group(root,'Hanging coat',.159,1.755,.093)
  const hanger=group(g,'Hook and hanger')
  slab(hanger,m.silver,.418,.050,.009,.006,0,.111,-.088)
  for(const x of [-.178,0,.178]){
    faceCircle(hanger,m.chrome,.007,.084,x,.111,-.046)
    faceCircle(hanger,m.silver,.014,.006,x,.111,-.002)
    faceCircle(hanger,m.seam,.0027,.001,x,.111,.0015,6)
  }
  tube(hanger,m.chrome,.0025,[[-.023,.107,-.02],[-.016,.125,-.02],[0,.1203,-.02],
    [.017,.116,-.02],[.016,.096,-.02],[0,.068,-.02],[0,-.015,-.006]])
  tube(hanger,m.graphite,.007,[[-.18,-.116,0],[-.15,-.087,0],[0,-.015,-.006],[.15,-.087,0],[.18,-.116,0]])
  // The collar dips at the throat. Blend into the yoke before the chest,
  // keeping the rear neckline high on the hanger (office-06).
  const halfWidth=v=>.066+.026*smooth(v,0,.043)+.112*smooth(v,.034,.079)
    -.004*smooth(v,.16,.51)+.006*smooth(v,.52,.73)+.036*smooth(v,.67,1)
  function body(t,v){
    const shoulder=smooth(v,.021,.086)
    const w=halfWidth(v)
    const d=.038+.007*smooth(v,.05,.22)-.018*smooth(v,.68,1)
    const neck=.074*smooth(cos(t),.012,.937)*(1-smooth(v,.034,.218))
    const ridge=t+.080*sin(3*v+t)+.052*sin(v*11+t*3)+.025*cos(21*v+4*t)
    const pleat=.008*sin(8*ridge)+.0055*sin(15*ridge+.36)+.0028*cos(23*ridge+v)
    const relief=.28+.50*smooth(abs(sin(t+.13)),.26,.94)
    const fold=pleat*smooth(v,.014,.196)*relief*(.87+.22*sin(t+v*5))
    const pull=.0037*sin(3*t+9*v)*sin(PI*v)+.00155*cos(19*t-15*v)*smooth(v,.029,.08)*(1-smooth(v,.11,.21))
    const tug=.00076*sin(69*v+9*sin(t+.112)+.7*cos(12*v))*smooth(cos(t+.12),.9,.995)*sin(PI*v)
    const hem=(-.0081+.0012*sin(4*t)-.0007*cos(t)+.022*sin(t)**8)*v*v
    return [
      (w+.49*fold)*signed(sin(t),.81)+.0025*sin(v*5.8),
      -1.05*v+hem+.014*(1-shoulder)*(1-cos(t))-neck,
      (d+fold)*signed(cos(t),.78)+pull+tug+.011*sin(v*3.4)
    ]
  }
  // One UV unit corresponds to about a metre. Keep the same twill scale
  // on the small panels, placket and sleeves as on the body.
  const fabric=(fn,a,b,width,height)=>{
    const uv=sheet(g,m.cotton,fn,a,b,true).geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width,uv.getY(i)*height)
  }
  fabric((u,v)=>body(u*TAU,.034+.966*v),112,63,1,1)
  const line=(mat,fn,r=.00072,n=48)=>{
    const points=Array.from({length:n+1},(_,i)=>fn(i/n))
    return tube(g,mat,r,points,Math.ceil(n*1.35),4)
  }
  // Fine topstitching follows the fabric instead of floating above a flat
  // pocket. A single indexed mesh carries a row of short stitches.
  function thread(fn,n,width=.00020){
    const points=[],uv=[],indices=[]
    for(let i=0;i<n;i++){
      const a=fn((i+.09)/n),b=fn((i+.76)/n)
      const dx=b[0]-a[0],dy=b[1]-a[1],f=width/max(1e-8,Math.hypot(dx,dy))
      for(const [x,y,z] of [a,b])points.push(x+dy*f,y-dx*f,z+.00052,x-dy*f,y+dx*f,z+.00052)
      uv.push(0,0,1,0,0,1,1,1)
      const j=4*i
      indices.push(j,j+1,j+2,j+2,j+1,j+3)
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geo.setIndex(indices);geo.computeVertexNormals()
    mesh(g,geo,m.thread)
  }
  // The standing collar has a folded rim, inner facing and a small blank
  // woven tag inside. No brand lettering can be read in the photograph.
  const band=(u,v)=>{
    const [x,y,z]=body(u*TAU,.034*v)
    return [x*(1+.022*(1-v)),y+.004*(1-v),z*(1+.053*(1-v))+.0008*sin(PI*v)]
  }
  const facing=(u,v)=>{
    const [x,y,z]=band(u,v)
    return [x*.968,y-.00065,z*.956]
  }
  fabric(band,112,3,.39,.04)
  sheet(g,m.cottonInside,facing,112,2)
  sheet(g,m.cotton,(u,v)=>v?facing(u,0):band(u,0),112,1)
  sheet(g,m.cottonInside,(u,v)=>v?facing(u,1):band(u,1),112,1,true)
  line(m.stitch,u=>band(u,0),.00084,64)
  line(m.stitch,u=>band(u,.97),.00072,64)
  sheet(g,m.seam,(u,v)=>{
    const [x,y,z]=facing(.455+.09*u,.26+.61*v)
    return [x*.99,y-.0005,z*.98]
  },12,3)
  // The snap strip stays almost straight down the flared front. Turn its
  // cut edges under and close the sides against the curved fabric.
  const flap=(u,v,base=false)=>{
    const x=-.054+.035*u+.007*(1-smooth(v,.02,.20))+.003*smooth(v,.45,.77)
    const t=Math.asin(signed(x/halfWidth(v),1/.81))
    const [px,y,z]=body(t,v)
    const collar=max(0,1-v/.034)
    return [px,y+.0038*collar,z+.0022*collar+(base?-.0004:.0026+.0013*sin(PI*u)+.0005*cos(69*v))]
  }
  fabric(flap,6,88,.035,1)
  for(const edge of [0,1])sheet(g,m.cottonInside,(u,v)=>flap(edge,v,!!u),1,88,edge===1)
  for(const end of [0,1])sheet(g,m.cottonInside,(u,v)=>flap(u,end,!!v),6,1,end===1)
  line(m.stitch,v=>flap(.01,v),.00084,78)
  line(m.stitch,v=>flap(.99,v),.00040,78)
  thread(v=>flap(.10,v),245)
  thread(v=>flap(.89,v),245)
  // Turned hem returns to the inside of the coat.
  sheet(g,m.cottonInside,(u,v)=>{
    const t=u*TAU, [x,y,z]=body(t,1-.012*max(0,2*v-1))
    const inset=.0016*min(1,2*v)
    return [x-inset*sin(t),y,z-inset*cos(t)]
  },112,2,true)
  const hemEdge=(t,v)=>{
    const [x,y,z]=body(t,v)
    return [x+.00055*sin(t),y,z+.00055*cos(t)]
  }
  line(m.stitch,u=>hemEdge(u*TAU,.988),.00055,88)
  line(m.cotton,u=>hemEdge(u*TAU,.999),.00088,88)
  // Nine press studs are visible in office-06. Each flange follows the
  // local angle of the cloth, including the pair just below the neckline.
  const rim=new THREE.TorusGeometry(.0046,.00087,5,16)
  for(const v of [.020,.064,.228,.323,.417,.511,.603,.695,.785]){
    const stud=group(g,'Press stud',...flap(.53,v))
    const along=new THREE.Vector3(...flap(.53,v+.001)).sub(new THREE.Vector3(...flap(.53,v-.001)))
    const across=new THREE.Vector3(...flap(.59,v)).sub(new THREE.Vector3(...flap(.47,v)))
    stud.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),along.cross(across).normalize())
    faceCircle(stud,m.silver,.00546,.00155,0,0,.00048,16)
    mesh(stud,rim,m.chrome,0,0,.00134)
    faceCircle(stud,m.seam,.00267,.00043,0,0,.00146,12)
    faceCircle(stud,m.chin,.00155,.00035,0,0,.00172,10)
  }
  for(const [a,b,y,h] of [[.168,1.082,.281,.127],[-1.31,-.485,.556,.164],[.38,1.30,.556,.164]]){
    const pocket=(u,v)=>{
      const x=u+(1-2*u)*.04*smooth(v,.89,1)
      const bow=sin(PI*u)
      const t=a+(b-a)*x
      const level=y+h*v+.0014*bow*(1-v)-.004*u
      const [px,py,pz]=body(t,level)
      const bridge=(body(t-.13,level)[2]+body(t+.13,level)[2])*.5
      return [px,py,pz+.0016+(.008-.007*v+.47*max(0,bridge-pz)*(1-v))*bow]
    }
    fabric(pocket,20,16,.146,h)
    // Double the lip and close the edge and bottom stitching to the body.
    sheet(g,m.cottonInside,(u,v)=>{
      const [x,y,z]=pocket(u,0)
      return [x,y-.006*max(0,v*2-1),z-.0015*min(1,v*2)]
    },20,2)
    for(const k of [0,1])sheet(g,m.cottonInside,(u,v)=>{
      const [x,y,z]=pocket(k,v)
      return [x,y,z-.0018*u]
    },1,16,k===1)
    sheet(g,m.cottonInside,(u,v)=>{
      const [x,y,z]=pocket(u,1)
      return [x,y,z-.003*v]
    },20,1,true)
    line(m.stitch,t=>pocket(t,.013),.00074,18)
    line(m.stitch,t=>pocket(t,.057),.00045,18)
    line(m.stitch,t=>pocket(t,.99),.00050,18)
    thread(t=>pocket(t,.078),38)
    for(const k of [0,1]){
      line(m.stitch,t=>pocket(k,t),.00046,16)
      thread(t=>pocket(k?.974:.026,t),38)
    }
  }
  for(const side of [-1,1]){
    // Sew the top of each sleeve to an oblique armhole on the torso itself.
    // The outer edge rises to the shoulder and the inside ends at the armpit.
    const armhole=t=>body(side*(PI/2-.68*cos(t)),.070+.068*(1-side*sin(t)))
    const sleeve=(u,v)=>{
      const t=TAU*u,outer=side*sin(t)
      const gather=smooth(v,.907,1)
      const wrinkle=(.0019*sin(t*7+v*6)+.0019*cos(t*5+v*3)+.00065*sin(32*v+2*t)
        +.0033*cos(8*t-1.7*v)*smooth(v,.82,.955))*smooth(v,.09,.26)*(1-.89*smooth(v,.94,1))
      const width=(.038+.0095*smooth(v,.28,.84)+wrinkle)*(1-.335*gather)
      const reach=.185+.072*v+.009*sin(PI*v)-.003*smooth(v,.63,.89)+.005*smooth(v,.90,1)
      const x=side*reach+width*sin(t)
      const y=q=>-.067-q*.646+(.006*outer-.002*cos(t+.67))*smooth(q,.75,1)
      const z=.006+.012*v+.006*sin(5*v+side)+(width+.001)*cos(t)
      const end=.094+.092*(1-outer)
      if(v>=end)return [x,y(v),z]
      const a=v/end,f=1-(1-a)**2.4
      const [x0,y0,z0]=armhole(t)
      return [x0+f*(x-x0),y0+a*(y(end)-y0),z0+f*(z-z0)]
    }
    fabric(sleeve,40,40,.252,.656)
    line(m.stitch,u=>sleeve(u,0),.00065,40)
    line(m.stitch,t=>sleeve(t,1),.00072,48)
    // Knitted ribs flowing out of the gathered sleeve.
    const cuff=(u,v)=>{
      const t=u*TAU,[x,y,z]=sleeve(u,1)
      const rib=.00036*cos(t*36)*smooth(v,0,.14)-.003*smooth(v,0,.80)
      return [x+sin(t)*rib+.012*side*v,y-.067*v,z+cos(t)*rib-.002*v]
    }
    fabric(cuff,108,5,.205,.065)
    sheet(g,m.cottonInside,(u,v)=>{
      const t=TAU*u,[x,y,z]=cuff(u,1-.06*max(0,2*v-1))
      const inset=.0018*min(1,2*v)
      return [x-inset*sin(t),y,z-inset*cos(t)]
    },108,2,true)
    sheet(g,m.stitch,(u,v)=>{
      const [x,y,z]=cuff(u,.927+.012*v)
      return [x+.00016*sin(TAU*u),y,z+.00016*cos(TAU*u)]
    },108,1,true)
  }
  batchLandmark(g)
}

// The red-and-charcoal RUSH+ exterior uses actual open sections in each arm.
// Coordinates in these small, side-on profiles are millimetres (office-19).
function temple(arm,m,side) {
  function plate(material,rim,holes,offset,depth) {
    const path=(p,coords)=>{
      coords.forEach(([x,y],i)=>{
        if(i)p.lineTo(x/1000,y/1000)
        else p.moveTo(x/1000,y/1000)
      })
      p.closePath()
      return p
    }
    const p=path(new THREE.Shape(),rim)
    for(const contour of holes)p.holes.push(path(new THREE.Path(),contour))
    const geo=new THREE.ExtrudeGeometry(p,{depth:depth/1000,bevelEnabled:false})
    mesh(arm,geo,material,(side*offset-depth/2)/1000,0,0).rotation.y=PI/2
  }
  // The pierced red insert follows a smaller chevron than the dark face.
  plate(m.rush,[[0,-5],[0,2.1],[5,2.2],[12,1.3],[24,-1.1],[29,-.5],[39,-2.5],
    [44,-3.5],[44,-15.3],[31,-16.2],[19,-17.4],[5,-17.7],[2,-16.8]],[
    [[6.2,-8.25],[12.8,-10.2],[9.1,-13.7],[25,-10]]
  ],0,3.3)
  plate(m.graphite,[[0,-5],[0,1.9],[6,2.4],[13,1.1],[24,-1],[36,-2.8],
    [44,-4.4],[44,-14.5],[24,-16.8],[5,-17.9],[1,-17.9],[0,-17.1]],[
    [[3.9,-7.3],[10.9,-10.1],[5.3,-15.3],[28,-9.7]]
  ],2.03,.82)
  plate(m.graphite,[[1,1.5],[8,1.8],[25,-1.5],[28,-2],[24,-7.2],[13,-6.8],[3,-5]],
    [],-1.94,.64)
  // The two visible sides in office-19 constrain the estimated inward
  // curve. The hinge angles and the 115 mm reach are unchanged. Columns
  // are distance from the pin, inward bow, upper edge and lower edge.
  const profile=[
    [44,0,-3.5,-15.3],[55,3.6,-6,-14.9],[66,7.5,-8.8,-15.9],
    [77,11.9,-11.6,-19],[88,17.2,-14.6,-25],[98,22.7,-18,-32],
    [106,27,-21.1,-32.9],[111,29.3,-23.4,-31.3],[115,31,-25.5,-29.3]
  ]
  function point(l,v,offset=0){
    let j=1
    while(j<profile.length-1&&l>profile[j][0])j++
    const a=profile[j-1],b=profile[j],t=max(0,(l-a[0])/(b[0]-a[0]))
    const value=i=>a[i]+t*(b[i]-a[i])
    return [side*(offset-value(1))/1000,(value(2)*(1-v)+value(3)*v)/1000,-l/1000]
  }
  // Two rounded rails meet between apertures. The open slots pass through
  // the arm. Every station follows the same bend, including the inlays.
  const stations=[
    [44,.50,0],[55,.50,0],[60,.48,0],[61.5,.47,.16],[65.1,.46,.17],[66.5,.46,0],
    [73,.44,0],[75,.44,.09],[80.1,.44,.09],[81,.44,0],
    [82.5,.44,0],[83.5,.44,.09],[86.6,.44,.09],[87.5,.44,0],
    [89,.44,0],[90,.44,.13],[93.4,.44,.13],[94.4,.44,0],
    [95.8,.44,0],[96.9,.45,.15],[100.7,.45,.15],[102,.46,0],
    [103.5,.48,0],[105.2,.49,.16],[108,.49,.10],[110,.49,0],
    [111,.50,0],[113,.50,0],[114.7,.50,0],[115,.50,0]
  ]
  function strip(material,offset,width,rows){
    const edge=[[1,.1],[1,.9],[.76,1],[-.76,1],[-1,.9],[-1,.1],[-.76,0],[.76,0],[1,.1]]
    sheet(arm,material,(u,v)=>{
      const [x,y]=edge[Math.round(u*(edge.length-1))]
      const [l,a,b,r=1]=rows[Math.round(v*(rows.length-1))]
      return point(l,a+(b-a)*y,offset+width*x*r)
    },edge.length-1,rows.length-1,side<0)
  }
  for(const lower of [false,true]){
    strip(m.rush,0,1.65,stations.map(([l,mid,gap])=>{
      const r=1-smooth(l,113,115)
      return lower ? [l,mid+gap,.5+.5*r,r] : [l,.5-.5*r,mid-gap,r]
    }))
  }
  strip(m.graphite,1.99,.41,[[44,.08,.91],[49,.13,.86],[55,.15,.77],[59.7,.18,.61],[60.4,.4,.4,0]])
  strip(m.graphite,-1.92,.34,[[44,.65,.65,0],[45,.33,.72],[55,.25,.71],[58.3,.27,.68],[59,.30,.30,0]])
  for(const offset of [-1.62,1.62]){
    strip(m.graphite,offset,.21,[[70,.16,.16,0],[77,.12,.23],[88,.12,.21],
      [98,.11,.20],[106,.12,.21],[111,.18,.18,0]])
    strip(m.graphite,offset,.21,[[75,.75,.75,0],[82,.72,.83],[88,.74,.84],
      [98,.74,.82],[106,.75,.83],[110,.75,.75,0]])
  }
  for(let i=0;i<5;i++){
    const l=39.1+i*3.86
    const height=i===0?2.49:2.38
    const a=point(l+4.3,.22,height),b=point(l,.55,height)
    rod(arm,m.rush,.00043,a,b,6)
  }
  cyl(arm,m.silver,.0015,.0104,0,0,0,12)
  const stud=(finish,r,x0,x1,y)=>rod(arm,finish,r/1000,
    [side*x0/1000,y/1000,-.0335],[side*x1/1000,y/1000,-.0335],16)
  stud(m.rubber,3.45,-1.57,-1.91,-10.4)
  stud(m.graphite,2.96,-1.9,-2.06,-10.4)
  stud(m.polish,1.64,-2.04,-2.21,-10.4)
  stud(m.rubber,1.43,2.38,2.56,-8.3)
  stud(m.polish,1.03,2.55,2.73,-8.3)
  const mark=text(arm,'bollé',.0132,.0048,side*.00249,-.0039,-.0163,{weight:700,color:'#85858b',size:.95})
  mark.rotation.y=side*PI/2
  mark.rotation.z=-side*.12
  batch(arm)
}

function spectacles(parent,m,ctx) {
  const pair=group(parent,'Protective eyewear',0,.02352,.108,.112)
  pair.userData.dynamic=true
  const arms=[]
  m.lens.opacity=.12
  m.lip.opacity=.36
  m.lip.color.setHex(0xc8d1d6)
  const lens=(u,v)=>{
    const a=2*u-1,l=abs(a)
    const bridge=.028*(1-smooth(l,.022,.233))
    const edge=smooth(l,.69,1)
    const brow=.018+.003*sin(a*3.1)**2-.005*edge
      -.0029*smooth(l,.55,.72)*(1-smooth(l,.82,1))
    const base=-.022+bridge+.014*smooth(l,.565,1)+.0006*cos(a*8)
    return [.072*sin(1.15*a)/sin(1.15)*(1-.009*edge*smooth(v,.25,1)),
      brow*(1-v)+v*base,.06708*(cos(1.15*a)-.74)-.003*v+edge*(.002+.0039*smooth(v,.14,.67))]
  }
  sheet(pair,m.lens,lens,60,8,true)
  const curve=v=>Array.from({length:37},(_,i)=>lens(i/36,v))
  tube(pair,m.lip,.001032,curve(0),64,7)
  tube(pair,m.lip,.000955,curve(1),64,7)
  for(const s of [-1,1]){
    const a=(s+1)/2
    tube(pair,m.lip,.001,[lens(a,0),lens(a,.46),lens(a,1)],10)
    // Transparent bridge, contoured inset pads and short wraparound hinges.
    tube(pair,m.lip,.00145,[[s*.012,-.010,.007],[s*.008,0,.010],
      [s*.004,.005,.013],[0,.007,.014]],12)
    tube(pair,m.lip,.0021,[[s*.012,-.012,.003],[s*.010,-.007,.004],
      [s*.0084,-.004,.007]],10,8)
    mesh(pair,new THREE.SphereGeometry(.0021,10,6),m.lip,s*.012,-.012,.003)
    for(let i=0;i<4;i++)rod(pair,m.lip,.00039,[s*.007,-.005-i*.0015,.0048],[s*.012,-.005-i*.0015,.0074],6)
    tube(pair,m.lip,.00245,[lens(a,.14),[s*.072,.011,-.021],[s*.072,.011,-.023]],8)
    box(pair,m.lip,.005,.012,.008,s*.072,.010,-.021,.0018)
    // The clear side return follows the face of the lens in front of
    // the folding red insert. The two short rails share a curved end.
    const wrap=(u,v)=>lens(a-s*u,v)
    tube(pair,m.lip,.00105,[[s*.072,.005,-.020],wrap(.018,.40),wrap(.047,.35),
      wrap(.069,.29),wrap(.072,.22),wrap(.065,.14),wrap(.036,.105),
      [s*.072,.015,-.020]],24)
    const arm=group(pair,'Temple hinge '+s,s*.072,.011,-.022)
    arm.userData.dynamic=true
    arms.push(arm)
    temple(arm,m,s)
  }
  batch(pair)
  const shade=shadow(parent,0,0,.088,.2,.13,.29)
  shade.userData.heldWith='rush'
  let open=false,t=0
  function pose() {
    // Slide to the lip for clearance, then turn the two offset hinges.
    const slide=smooth(t,0,.35)
    pair.position.z=.108+.041*slide
    shade.position.z=.088+.020*slide
    pair.rotation.y=.112*(1-slide)
    arms[0].rotation.y=-1.23*(1-smooth(t,.31,.71))
    arms[1].rotation.y=1.39*(1-smooth(t,.56,1))
  }
  pose()
  ctx.action('ppe','Unfold glasses',()=>{
    open=!open
    return open?'Fold glasses':'Unfold glasses'
  })
  ctx.update(dt=>{
    if(t===(open?1:0)) return
    t=THREE.MathUtils.clamp(t+dt*(open?1:-1),0,1)
    pose()
  })
}

function entryPPE(ctx,m) {
  const root=group(ctx.scene,'Entry equipment',insideWall,0,3.70,-PI/2)
  function softEdge(x,y,w,h,alpha) {
    const card=shadow(root,x,y,.0015,w,h,alpha)
    card.rotation.x=0
  }
  softEdge(.172,1.21,.745,1.38,.22)
  softEdge(.160,1.852,.55,.124,.15)
  softEdge(-.32,1.478,.367,.24,.21)
  softEdge(-.32,1.222,.358,.197,.16)
  ctx.exhibit('ppe',root)
  hangingCoat(root,m)
  const shelf=group(root,'Glasses shelf',-.32,1.232,0)
  box(shelf,m.silver,.239,.082,.005,0,.031,.003,.001)
  box(shelf,m.rail,.239,.005,.176,0,-.0025,.088,.001)
  box(shelf,m.silver,.239,.009,.003,0,.002,.174,.001)
  for(const x of [-.095,.095])faceCircle(shelf,m.chrome,.0045,.002,x,.055,.006)
  spectacles(shelf,m,ctx)
  // Rotate the single BOWMAN holder into the horizontal orientation used in
  // this room. Keep the steel outer envelope separate from the soft contents.
  const holder=group(root,'Wall glove dispenser',-.32,1.495,0)
  box(holder,m.silver,.253,.142,.002,0,0,.001,.0007)
  for(const s of [-1,1]) {
    box(holder,m.silver,.253,.0018,.097,0,s*.0701,.0485,.00075)
    box(holder,m.silver,.253,.0268,.0018,0,s*.0576,.0961,.00072)
    box(holder,m.chrome,.252,.0013,.0017,0,s*.0447,.09615,.0005)
  }
  box(holder,m.silver,.0018,.138,.077,-.1256,0,.0398,.00061)
  const label=group(holder,'Stamped holder mark',0,.07104,.0485,PI/2)
  text(label,'BOWMAN',.066,.013,0,0,0,{color:'#252727',weight:700,size:.92}).rotation.x=-PI/2
  for(let i=0;i<4;i++)box(label,m.graphite,.0034,.00009,.0034,(i-1.5)*.010,0,.009)
  batchLandmark(holder)

  const carton=group(root,'Glove carton',-.32,1.495,0)
  box(carton,m.carton,.237,.128,.077,0,-.004,.044,.0011)
  box(carton,m.carton,.008,.127,.013,.1145,-.004,.087,.001)
  box(carton,m.carton,.008,.127,.013,-.1145,-.004,.087,.001)
  const face=outline(.237,.128,.0016)
  const oval=new THREE.Path()
  oval.absellipse(0,.010,.082,.026,0,TAU,true)
  face.holes.push(oval)
  mesh(carton,new THREE.ExtrudeGeometry(face,{depth:.0007,bevelEnabled:false,curveSegments:26}),m.card,0,-.004,.0927)
  box(carton,m.carton,.236,.019,.00036,0,-.034,.09357)
  box(carton,m.card,.00021,.120,.082,.11861,-.004,.049)
  text(carton,'Disposable Gloves',.120,.0115,0,-.034,.09383,{color:'#fffafa',weight:500,size:.88})
  for(const s of [-1,1])rod(carton,m.carton,.00039,[.11886,.054*s-.004,.089],[.11886,.0001,.058],6)
  // Soft rolls tucked inside the carton, behind a loose cuff with an open hem.
  for(let k=0;k<3;k++){
    sheet(carton,k===0?m.gloveShade:m.glove,(u,v)=>[
      -.084+u*.168,.018*k-.022+.019*v+.0024*sin(14*u+k*v),
      .087+.001*k+.0019*sin(u*33+2*k+v)+.0016*cos(u*21+v*6)
    ],32,5,true)
  }
  const cuff=(u,v)=>{
    const t=TAU*u
    const fold=.0043*sin(6*t+v*2)+.0023*cos(10*t-5*v)+.0021*sin(4*t+v)
    const f=.048-.023*smooth(v,0,.49)+.004*sin(PI*v)
    return [(f+fold)*sin(t)-.006-.012*v+.006*sin(3*v),
      .011-.066*v*v+.004*sin(t*3+.4)+.007*cos(t+1)*v,
      .085+.038*sin(v*PI*.54)**.63+.004*v+(.009+fold)*cos(t)]
  }
  sheet(carton,m.glove,cuff,58,18,true)
  tube(carton,m.gloveShade,.00075,Array.from({length:59},(_,i)=>cuff(i/58,1)),90,5)
  batchLandmark(carton)
  batch(root)
}

export async function build(ctx) {
  const m=materials()
  for(const [k,v] of Object.entries(m)) v.name=k
  const main=desk(ctx,m)
  const wall=terminal(ctx,m)
  chair(ctx,m)
  entryPPE(ctx,m)
  let table=false,last=''
  ctx.action('desk','Show table',()=>{
    table=!table
    return table?'Show overview':'Show table'
  })
  // Both screens are passive. Throttle texture uploads to the number of
  // distinct positions on the short progress bars, even at high frame rates.
  function refresh(s) {
    const key=[s.id,s.mode,s.visitPreview,s.plate,s.step,s.year,s.filter,s.length,s.limit,status(s),table,s.wave,
      s.densityA?.celsius,s.densityB?.celsius,s.densityA?.grams,s.densityB?.grams,
      s.densityA?.kgM3,s.densityB?.kgM3,s.depth?.trace.length,Math.floor((s.progress||0)*40)].join('|')
    if(last===key)return
    paintDesk(main,s,table)
    paintTerminal(wall,s)
    last=key
  }
  refresh({mode:'optics',step:0,progress:0})
  ctx.update((dt,s)=>refresh(s.readingDisplay||s))
}
