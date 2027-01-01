/*
 * Closed DR6000 exterior. The three overall dimensions come from water-06.
 * Radii, draft angles, trim, symbols and relief are drawn from water-05, -07,
 * -08 and -09. All profile coordinates below are in millimetres. Nothing is
 * animated or connected to an instrument. The modelled device stays idle.
 */
import * as T from 'three'
import { group, mat, box, cyl, shadow } from './kit.js'

const pi = Math.PI
const lerp = T.MathUtils.lerp
const clamp = T.MathUtils.clamp
const height = z => 185.2045 - .129 * z
const bow = x => 25 * (x / 250) ** 2
const taper = z => 1-(z<0?8:6.3)*(Math.max(0,Math.abs(z)-15)/215)**2/250
// water-05 and -08 show the joint climbing gently at the corners, then
// more steeply toward the back. Heights are fits to those two silhouettes.
const rearRise = z => clamp((155-z)/385,0,1)**1.55
const jointRise = (x,z) => -4.05+11.25*(x/210)**2+47.5*rearRise(z)
const shoulder = (x,z) => 116+18*(x/210)**2+10*rearRise(z)

function mesh(parent, name, geometry, material) {
  const part = new T.Mesh(geometry, material)
  part.name = name
  part.castShadow = part.receiveShadow = !material.transparent
  parent.add(part)
  return part
}

// A rectangular closed contour with an independent radius at each corner.
// The order is clockwise from front left when viewed from above.
function ring(left, right, back, front, [fl, fr, br, bl], map) {
  const points = []
  function straight(x1, z1, x2, z2, n) {
    for (let i=0; i<n; i++) points.push(map(lerp(x1,x2,i/n),lerp(z1,z2,i/n)))
  }
  function corner(x, z, r, a) {
    for (let i=0; i<10; i++) {
      const t = a - pi * i / 20
      points.push(map(x+r*Math.cos(t),z+r*Math.sin(t)))
    }
  }
  straight(left+fl,front,right-fr,front,38)
  corner(right-fr,front-fr,fr,pi/2)
  straight(right,front-fr,right,back+br,24)
  corner(right-br,back+br,br,0)
  straight(right-br,back,left+bl,back,26)
  corner(left+bl,back+bl,bl,-pi/2)
  straight(left,back+bl,left,front-fl,24)
  corner(left+fl,front-fl,fl,-pi)
  return points
}

// The four runs and four rounded corners above make one complete ring.
const ringSize=38+24+26+24+4*10

// Match adjacent contours, leaving a separate set of vertices at the cap to
// preserve the tooling edge. Grain coordinates follow the curved face.
function loft(parent, name, material, levels, top = false, bottom = false, capAt) {
  const width = levels[0].length, vertices=[], uv=[], indices=[]
  const add=([x,y,z])=>{
    vertices.push(x*.001,y*.001,z*.001)
    uv.push((x+z*.55)/53,(y-z*.82+x*.125)/53)
  }
  for(const [j,row] of levels.entries()) {
    for(const [i,p] of row.entries()) {
      add(p)
      if(!j)continue
      const a = i + (j-1)*width, b = (i+1)%width + (j-1)*width
      indices.push(a,b,a+width,b,b+width,a+width)
    }
  }
  function cap(row,sign) {
    const start=vertices.length/3
    add(capAt?capAt(row):row.reduce((total,p)=>total.map((t,i)=>t+p[i]/width),[0,0,0]))
    row.forEach(add)
    for(let i=0;i<width;i++) {
      const a = start+1+i, b = start+1+(i+1)%width
      if(sign>0)indices.push(start,a,b)
      else indices.push(start,b,a)
    }
  }
  if(top)cap(levels.at(-1),1)
  if(bottom)cap(levels[0],-1)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return mesh(parent,name,geometry,material)
}

// Tints for the moulded shoulder and the small returns under a lip.
// Kept on the original mesh to preserve the room batches and selected parts.
function tint(part,brightness) {
  const geo=part.geometry
  const rgb=new Float32Array(geo.attributes.position.count*3)
  for(let i=0;i<rgb.length/3;i++){
    const c=brightness(i)
    if(Array.isArray(c))rgb.set(c,i*3)
    else rgb.fill(c,3*i,3*i+3)
  }
  geo.setAttribute('color',new T.BufferAttribute(rgb,3))
  part.material.vertexColors=true
}

function ink(width, height, paint, name) {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const g=canvas.getContext('2d')
  paint(g)
  const map=new T.CanvasTexture(canvas)
  map.name=name
  map.anisotropy=8
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Surface-printed artwork follows the model instead of hovering on a flat
// billboard in front of it. Coordinates are computed for each curved patch.
function decal(parent, name, map, point, nx=16,ny=6) {
  const positions=[],indices=[],uv=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx, v=j/ny
    for(const c of point(u,v))positions.push(c*.001)
    uv.push(u,v)
    if(i===nx||j===ny)continue
    const a=i+(nx+1)*j,b=a+1,c=a+nx+1
    indices.push(a,b,c,b,c+1,c)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return mesh(parent,name,geo,new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-2,toneMapped:false,
  }))
}

function materials() {
  // Fixed grain, so this finish survives a paused view and export.
  const grain=ink(192,192,g=>{
    let seed=9034
    for(let i=0;i<192*192;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const k=219+(seed>>>24)%37
      g.fillStyle='rgb('+k+','+k+','+k+')'
      g.fillRect(i%192,Math.floor(i/192),1,1)
    }
  },'Fine mould texture')
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  const textured=(color,r,m=0)=>mat(color,r,m,{map:grain})
  return {
    naval:mat(0x536e87,.44,.28,{map:grain,envMapIntensity:.48}),
    lower:textured(0x3e5972,.51,.04),
    black:mat(0x111921,.5),
    seal:mat(0x383f47,.54),
    trim:textured(0xcad3d5,.37,.18),
    face:textured(0xa6b1b8,.45),
    lid:textured(0xbec5c8,.46),
    rear:textured(0xdce1df,.43),
    grip:mat(0xc5e3f7,.3,.28),
    silver:mat(0xdbdee1,.29,.62),
    ivory:mat(0xe4ddca,.6),
    pad:mat(0x0d131b,.68),
    blue:mat(0x00a4e2,.34,.13),
    glass:mat(0x343b47,.145,.05,{envMapIntensity:.35}),
  }
}

// Scaled by the two published footprint dimensions. Taper and corners are
// independent, e.g. the upper front rolls over but the rear is nearly upright.
const roll = [
  // Half-width, rear, front, corner fillets, fraction of rise to the face
  [247.8,226.6,229.45,39,22,0],
  [247.72,226.5,228.85,39,22,.012],
  [247.55,226.2,224.5,39,22,.12],
  [246.8,225.7,219.5,39,22,.30],
  [245.65,224.4,212.9,39,22,.50],
  [244,222.9,203.1,39,22,.68],
  [241.6,221.3,190,39,22,.82],
  [238.8,218,178,39,22,.92],
  [235,214,169,38,21,.97],
  [230,209,162,36,19,.994],
  [224,204,157,34,17,1],
  [216.5,200,151,31,16,1],
]
function shellLine(w,b,f,rf,rr,y,blend=0,offset=null) {
  return ring(-w,w,-b,f,[rf,rf,rr,rr],(x,z)=>{
    const ramp=clamp((z+52)/222,0,1)
    const X=x*taper(z)
    const Z=z-bow(X)*ramp
    const base=offset?y+offset(X,Z):y
    return [X, lerp(base,height(Z),blend), Z]
  })
}

function chassis(exterior, m) {
  const body=group(exterior,'Bowed Hach housing')
  const seam=(w,d,y)=>shellLine(w,d,d,37,22,y,0,jointRise)
  loft(body,'Lower moulding',m.lower,[
    shellLine(236,217,219,33,19,3),
    shellLine(239,221,222,34,20,3.8),
    shellLine(241.5,223,224,35,20,6.1),
    shellLine(242.6,224.2,225.2,36,21,9),
    shellLine(249.5,229.7,229.6,37,22,62,0,jointRise),
    seam(249.5,229.6,63.8),seam(248.9,229,64.28),
  ],false,true)
  loft(body,'Circumferential case joint',m.black,[
    seam(248.9,229,64.2),seam(248.9,229,65.05)
  ])
  const rim=loft(body,'Sculpted outer rim',m.naval,[
    seam(248.9,229,64.97),seam(249.8,229.8,65.5),
    seam(250,230,66.8),seam(250,230,68),
    ...roll.map(([w,b,f,r,s,t])=>shellLine(w,b,f,r,s,0,t,shoulder))
  ],true)
  // A lighter moulded band ends at the lower edge of the shoulder.
  tint(rim,i=>{
    const z=rim.geometry.attributes.position.getZ(i)
    const t=i<5*ringSize?T.MathUtils.smoothstep(z,.14,.208):0
    return [.026,.124,.24].map(v=>lerp(v,1,t))
  })
  for(const x of [-.186,.186])for(const z of [-.171,.157]){
    const foot=cyl(body,m.pad,.021,.0035,x,.00175,z,28)
    foot.name='Low foot'
  }
  // Shallow horizontal slots visible along the right edge of water-05.
  // The number and spacing are estimates from that foreshortened view.
  const slots=ink(800,192,g=>{
    for(let i=0;i<3;i++)for(let j=0;j<4;j++) {
      for (const [dy,color] of [[4,'#31465d'],[0,'#111f31']]) {
        g.fillStyle=color
        g.beginPath()
        g.roundRect(11+263*i,10+j*46+dy,243,21,8)
        g.fill()
      }
    }
  },'Right side grille')
  decal(body,'Right side grille',slots,(u,v)=>{
    const z=-32-161*u,y=17+38*v
    const rise=jointRise(249.5*taper(z),z)
    const x=(242.6+(y-9)*6.9/(53+rise))*taper(z)
    return [x+.11,y,z]
  },20,4)
  // The deep curve of the nose is a local change of slope, so the Hach
  // cartouche must follow the front-to-back section shown in water-07.
  const badge=ink(900,480,g=>{
    function ellipse(w,h,color){
      g.fillStyle=color
      g.beginPath()
      g.ellipse(450,240,w,h,0,0,2*pi)
      g.fill()
    }
    ellipse(449,239,'#091625')
    ellipse(443,232,'#1479bc')
    ellipse(432,225,'#e0eff8')
    ellipse(375,201,'#009be5')
    g.translate(450,240)
    g.scale(1.17,1)
    g.font='900 italic 178px Arial, sans-serif'
    g.textBaseline='middle'
    g.textAlign='center'
    g.fillStyle=g.strokeStyle='#ffffff'
    g.lineWidth=15
    g.strokeText('HACH',0,9,550)
    g.fillText('HACH',0,9,550)
  },'Hach oval')
  decal(body,'Hach oval',badge,(u,v)=>{
    const x=(u-.5)*45.4, z=202.5-v*24.4
    const i=roll.findIndex(r=>r[2]<=z)
    const a=roll[i-1],b=roll[i]
    const profile=p=>lerp(shoulder(x,p[2]),height(p[2]-bow(x)),p[5])
    const y=lerp(profile(a),profile(b),(z-a[2])/(b[2]-a[2]))
    return [x,y+.32,z-bow(x)+.10]
  },18,20)
}

function front(exterior,m) {
  const g=group(exterior,'Front USB and RFID windows')
  const blue='#12b1ed'
  function stripe(cx,label,isUsb){
    const map=ink(640,252,ctx=>{
      ctx.lineWidth=16
      ctx.fillStyle='#192e43'
      ctx.strokeStyle='#091621'
      ctx.beginPath()
      ctx.roundRect(11,3,618,237,[0,0,40,40])
      ctx.fill()
      ctx.stroke()
      ctx.lineWidth=19
      ctx.lineCap='round'
      ctx.strokeStyle=ctx.fillStyle=blue
      ctx.beginPath()
      ctx.moveTo(37,-10)
      ctx.lineTo(37,161)
      ctx.quadraticCurveTo(37,209,71,209)
      ctx.lineTo(569,209)
      ctx.quadraticCurveTo(603,209,603,161)
      ctx.lineTo(603,-10)
      ctx.stroke()
      if(isUsb){
        ctx.lineWidth=10
        ctx.beginPath()
        ctx.arc(90,113,18,0,2*pi)
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(90,113)
        ctx.lineTo(268,113)
        ctx.moveTo(130,113)
        ctx.lineTo(170,69)
        ctx.lineTo(202,69)
        ctx.moveTo(159,113)
        ctx.lineTo(204,157)
        ctx.lineTo(241,157)
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(202,69,13,0,pi*2)
        ctx.fill()
        ctx.fillRect(231,143,26,26)
        ctx.beginPath()
        ctx.moveTo(262,92)
        ctx.lineTo(301,113)
        ctx.lineTo(262,134)
        ctx.fill()
      }else{
        ctx.beginPath()
        ctx.arc(320,92,17,0,2*pi)
        ctx.fill()
        ctx.lineWidth=12
        for(const a of [0,pi])for(const r of [62,102,142]){
          ctx.beginPath()
          ctx.arc(320,92,r,a-.56,a+.56)
          ctx.stroke()
        }
      }
    },label)
    decal(g,label,map,(u,v)=>{
      const x=cx+54*(u-.5),rise=jointRise(x,229),y=47+16.8*v+rise
      return [x,y,225.2+4.4*(y-9)/(53+rise)-bow(x)+.26]
    },24,5)
  }
  stripe(-111,'USB trident',true)
  stripe(108,'RFID symbol',false)
  const x=-102, y=55.5
  const p=group(g,'Recessed USB-A socket',x*.001,y*.001,(229.15-bow(x))*.001,-.08)
  p.rotation.x=.081
  box(p,m.black,.019,.0108,.001,0,0,.00048,.00045)
  box(p,m.silver,.0161,.0081,.001,0,0,.00122,.0003)
  box(p,m.pad,.0141,.0064,.001,0,0,.00132)
  box(p,m.ivory,.0118,.0021,.00072,0,.0011,.00163,.00019)
  for(const i of [-1.5,-.5,.5,1.5])box(p,m.silver,.00078,.00048,.00035,i*.0027,-.00015,.00184)
}

const warp=(x,z,rise)=>{
  const X=x*taper(z)
  const Z=z-1.6*bow(X)*clamp((z+52)/222,0,1)
  return [X,height(Z)+rise,Z]
}

// Bake only the tight contact shade at the two fixed reliefs. Map it
// directly onto the lid so it cannot float or flicker at oblique angles.
function lidFinish(lid,sections) {
  const {geometry,material}=lid
  const {position,uv}=geometry.attributes
  for(let i=0;i<position.count;i++)
    uv.setXY(i,(position.getX(i)*1000+205)/210,1-(position.getZ(i)*1000+73)/212)
  material.map=ink(640,640,g=>{
    g.fillStyle='#eeeeee'
    g.fillRect(0,0,640,640)
    g.globalAlpha=.55
    g.fillStyle=g.createPattern(material.map.image,'repeat')
    g.fillRect(0,0,640,640)
    g.globalAlpha=1
    g.scale(640/210,640/212)
    g.translate(205,73)
    g.strokeStyle='#203744'
    g.lineCap='round'
    function contact(){
      for(let w=17;w>0;w--){
        g.lineWidth=w
        g.globalAlpha=.06*(1-w/18)
        g.stroke()
      }
    }
    g.beginPath()
    sections.slice(2,-2).forEach(([a],i)=>{
      const x=a[0],z=a[2]+4.4
      if(i)g.lineTo(x,z)
      else g.moveTo(x,z)
    })
    contact()
    g.beginPath()
    for(let i=0;i<=32;i++){
      const x=-205+i*205/32
      g.lineTo(x,-71+15*(x/205)**2)
    }
    contact()
  },'DR6000 moulded lid')
}

// Top panels share one coordinate system with the rim. They deliberately
// retain the unequal radii, thin stepped handle and the offset lower screen.
function deck(exterior,m) {
  const top=group(exterior,'Sloping control deck')
  function panel(name,material,l,r,b,f,c,y0,y1,bevel=.6,warpFn=warp) {
    const border=typeof c==='number'?[c,c,c,c]:c
    const layer=(d,h)=>ring(l+d,r-d,b+d,f-d,border.map(v=>Math.max(.15,v-d)),(x,z)=>warpFn(x,z,h))
    return loft(top,name,material,[
      layer(0,y0),layer(0,y1-bevel),layer(bevel*.26,y1-bevel*.26),layer(bevel,y1)
    ],true)
  }
  panel('Liner shadow gap',m.black,-217,217,-189,150, [31,31,16,16],-.85,.46,.24)
  // The trim and recessed eyebrow share one vertex-coloured finish.
  const trim=panel('Pearl outer trim',m.trim,-216.35,216.35,-188.35,149.4,[30.5,30.5,15,15],.3,2.1,.59)
  tint(trim,()=>1)
  panel('Inset joint',m.seal,-205,205,-187.5,138.5,[24,24,7,7],2.08,2.3,.14)
  panel('Control panel surround',m.face,1,204,-186,137.6,[1.5,23,5,4],2.2,2.89,.32)
  const lid=panel('Sample compartment cover',m.lid,-203,-2.4,-72,137.2,[22,1,6,2],2.14,3.45,.64)
  // The covers meet along a shallow arc. The centre of that arc sits
  // farther back than its ends in both views. The lip tapers on the right.
  const flare=(x,z,rise)=>warp(x,z,rise+1.567+2.833*clamp((z+187)/118,0,1))
  const sweep=x=>15*(x/205)**2
  const rear=(x,z,h)=>flare(x,z+sweep(x)*clamp((z+187)/118,0,1),h)
  const left=panel('Rear left cover',m.rear,-204.1,-.38,-187,-68.5,[.8,.8,1,6],-1,4.2,.9,rear)
  const right=panel('Rear right cover',m.rear,.54,204.1,-187,-68.5,[1,1,6,1],-1.6,4.2,.9,rear)
  for(const face of [left,right])tint(face,i=>i<ringSize?[.13,.19,.24]:i<2*ringSize?[.43,.57,.67]:1)
  // Ruled strip with a concave cross-section. A single flat polygon here
  // would bridge the recess between the arched lip and the straight glass.
  const ledge=Array.from({length:33},(_,i)=>{
    const x=1.1+202.4*i/32
    return [[0,2.4],[0,7.88],[.1,7.34],[.24,5.98],[.48,4.16],[.73,3.49],
      [.95,3.46],[1,3.28],[1,2.4]].map(([u,h])=>warp(x,-69+21.4*u+sweep(x)*(1-.86*u),h))
  })
  // Both end profiles have a concave front return. Start their triangle
  // fans just above the back foot so every end triangle faces outward.
  const endCap=row=>row[0].map((v,i)=>lerp(v,row[6][i],.18))
  const eyebrow=loft(top,'Bezel eyebrow',m.trim,ledge,true,true,endCap)
  const relief=[.26,.31,.39,.45,.57,.72,.95,.32,.25]
  tint(eyebrow,i=>i<ledge.length*relief.length?relief[i%relief.length]:.48)
  const grip=group(top,'DR6000 pull tab')
  // Rounded shoulders, raised centre and a flared base touching the lid.
  const sections=Array.from({length:33},(_,i)=>{
    const t=(1-Math.cos(pi*i/32))*.5
    const bend=(1-Math.cos(2*pi*t))*.5
    const end=Math.max(0,1-Math.min(t,1-t)*60)**2
    const H=14.5+.85*bend-.95*end,depth=127.2-3.1*bend+1.6*(t-.5)
    return [[-2.8,3.1],[-2.2,H-1.2],[-1.9,H-.38],[-1.25,H],
      [1.25,H],[1.9,H-.38],[2.25,H-1.2],[2.8,5.5],[3.3,4.8],[3.7,4.3],
      [3.7,4],[3.1,3.65],[1.7,3.1]].map(([z,y])=>{
        const x=-50.5+(t-.5)*(59+3*clamp((H-y)/(H-4),0,1))
        return warp(x,depth+z*(1-.27*end),y)
      })
  })
  const tab=loft(grip,'Wave grip',m.grip,sections,true,true,endCap)
  const edge=[.46,.82,.94,1,1,.96,.9,.87,.9,.84,.64,.46,.32]
  tint(tab,i=>i<sections.length*edge.length?edge[i%edge.length]:.56)
  lidFinish(lid,sections)
  // The display is flat and rectangular even where the surround curves.
  const flat=(x,z,h)=>[x,height(z)+h,z]
  panel('Blue DR6000 bezel',m.blue,9,185.5,-39.5,96.5,3.9,2.87,3.16,.145,flat)
  panel('Hach DR6000 touchscreen',m.glass,13.4,181.1,-25,92.1,2.2,3.1,3.37,.11,flat)
  // A nominal seven-inch WVGA display within the larger dark cover glass.
  const unit=.1778/Math.hypot(5,3)
  const lcd=mesh(top,'DR6000 display area',new T.PlaneGeometry(5*unit,3*unit),
    mat(0x303743,.16,.04,{envMapIntensity:.35}))
  lcd.position.set(.09725,height(33.55)*.001+.00346,.03355)
  lcd.rotation.x=-Math.PI*.5+Math.atan(.129)
  const graphic=(name,x,z,w,d,y,paint,warpFn=warp)=>{
    const map=ink(640,Math.round(640*d/w),paint,name)
    decal(top,name,map,(u,v)=>warpFn(x+(u-.5)*w,z+(.5-v)*d,y))
  }
  graphic('DR 6000',154,-32,58,14,3.26,g=>{
    g.font='bold 135px Arial, sans-serif'
    g.fillStyle='#f6fbff'
    g.textBaseline='middle'
    g.textAlign='center'
    g.fillText('DR 6000',320,85,618)
  },flat)
  const power=flat(24.2,120,3.09)
  const key=cyl(top,m.blue,.0071,.0013,...power.map(t=>t*.001),40)
  key.name='Blue button'
  key.rotation.x=.128
  graphic('Power symbol',24.2,120,12,12,3.9,g=>{
    g.strokeStyle='#f9ffff'
    g.lineWidth=56
    g.lineCap='round'
    g.beginPath()
    g.arc(320,336,217,-1,pi+1)
    g.moveTo(320,64)
    g.lineTo(320,301)
    g.stroke()
  },flat)
  graphic('Small lid pictograms',193,-129.7,19,38,4.37,g=>{
    for(const [dy,c] of [[12,'#74808a'],[-4,'#e7ebee']]){
      g.save()
      g.translate(0,dy)
      g.strokeStyle=g.fillStyle=c
      g.lineWidth=20
      g.lineJoin='round'
      g.lineCap='round'
      g.beginPath()
      g.moveTo(76,526)
      g.lineTo(320,100)
      g.lineTo(564,526)
      g.closePath()
      g.stroke()
      g.lineWidth=42
      g.beginPath()
      g.moveTo(320,251)
      g.lineTo(320,387)
      g.stroke()
      g.beginPath()
      g.arc(320,447,21,0,2*pi)
      g.fill()
      g.lineWidth=19
      g.beginPath()
      g.moveTo(264,623)
      g.lineTo(376,623)
      g.moveTo(264,651)
      g.lineTo(376,651)
      for(let i=-1;i<=5;i++){
        const a=i*pi/4
        g.moveTo(320+192*Math.cos(a),849+192*Math.sin(a))
        g.lineTo(320+265*Math.cos(a),849+265*Math.sin(a))
      }
      g.stroke()
      g.restore()
    }
  },flare)
  const lens=group(top,'Recess on upper cover',...flare(193,-123.5,4.2).map(t=>t*.001))
  lens.rotation.x=Math.atan(.129-2.833/118)
  cyl(lens,m.silver,.0045,.00064,0,.00013,0,32)
  cyl(lens,m.black,.00373,.00056,0,.00023,0,32)
  cyl(lens,m.glass,.00327,.00042,0,.00038,0,32)
}

export function dr6000(root) {
  const x=-.145, z=.002
  const body=group(root,'Hach DR6000',x,0,z)
  // Keep the instanced feet inside this measurement boundary.
  body.userData.layer=body.name
  const m=materials()
  chassis(body,m)
  deck(body,m)
  front(body,m)
  shadow(root,x,0,z,.708,.65,.38)
  shadow(root,x,0,z,.594,.523,.48)
  return body
}
