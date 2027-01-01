import {addDensity} from './density.js'
import {polarized} from './polarizing.js'
import {archiveScreen} from './evidence.js'
import {print,flutes,copies,nikon,dell,ohaus,batchInstrument} from './instrument-finish.js'
/**
 * Exterior studies in the east, west and north bays. Each model starts
 * with the dimensioned envelope in references/instruments/index.json.
 * Profiles, panel seams, wordmarks, pedestal setting and cables are studies
 * of the views in instruments-01..08 and instruments-11..16.
 * Moving details are isolated exhibition gestures. No device interface.
 */
import * as T from 'three'
import { group, mat, box, cyl, text, shadow } from './kit.js'

const half = Math.PI / 2
const mm = n => n * .001
const xyz = a => a.map(mm)
const g = (p,name,x=0,y=0,z=0,ry=0) => group(p,name,mm(x),mm(y),mm(z),ry)
const b = (p,m,...a) => box(p,m,...xyz(a))
const c = (p,m,r,h,x,y,z,n=32) => cyl(p,m,mm(r),mm(h),mm(x),mm(y),mm(z),n)
const label = (p,s,w,h,x,y,z,o={}) => {
  const centre = x + (o.align==='left'?w/2:o.align==='right'?-w/2:0)
  return text(p,s,...xyz([w,h,centre,y,z]),o)
}
const glow = color => new T.MeshBasicMaterial({color,toneMapped:false})
const dyn = p => {p.userData.dynamic = true; return p}
const mesh = (p,geo,m,name) => {
  const part = new T.Mesh(geo,m)
  part.name = name
  part.castShadow = part.receiveShadow = !m.transparent
  p.add(part)
  return part
}
function palette(){
  // Fresnel reflection makes the broad panes read more strongly edge-on.
  const glass=mat(0xc0e1e2,.072,.44,{transparent:true,opacity:.105,depthWrite:false,envMapIntensity:1.7})
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      float sideView = 1.0 - clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0);
      diffuseColor.a = opacity + .36*pow(sideView,3.);
      #include <opaque_fragment>
    `)
  }
  glass.customProgramCacheKey=()=> 'px-glass-1'
  return {
    shell:mat(0xececea,.35,.035), porcelain:mat(0xfafaf8,.28,.05),
    seam:mat(0x59636b,.42), alloy:mat(0xa6afb2,.34,.56),
    pan:mat(0xdfe4e5,.29,.80), chrome:mat(0xe6e9ed,.16,.9),
    carbon:mat(0x252c34,.43,.14), black:mat(0x14191c,.54,.035),
    charcoal:mat(0x353c44,.34,.27), rubber:mat(0x222629,.86),
    edge:mat(0x83929a,.29,.4), pale:mat(0xcfd4d9,.44,.03),
    lcd:mat(0xc3d3d9,.25,.08), red:mat(0xd41636,.39),
    enamel:mat(0xecebef,.4,.06),offwhite:mat(0xe1e0e5,.48,.055),
    satin:mat(0x88868b,.49,.18),dial:mat(0x13569c,.49,.08),
    marine:mat(0x114581,.36,.15),teal:mat(0x7db5af,.18,.14),
    reflect:mat(0xe2e1de,.28,.7),
    blue:mat(0x1759a7,.36,.04), yellow:mat(0xe7ba46), cyan:mat(0x65bcb9),
    lens:mat(0x192139,.075,.42,{envMapIntensity:1.75}),
    glass,
    glassEdge:mat(0x75b1ac,.20,.28,{transparent:true,opacity:.43,depthWrite:false})
  }
}

// Rounded loft of stacked horizontal parts, using millimetres. Each row gives
// height, width, depth, corner radius and centre Z. Soft edges without seams.
function loft(p,m,name,rings,bend){
  const n=7, runs=bend?13:0, count=4*(n+1+runs), positions=[],uv=[],faces=[]
  for(const [k,[y,w,d,r,z=0]] of rings.entries()){
    for(let i=0;i<4;i++){
      const cx=(i===0||i===3?1:-1)*(w/2-r)
      const cz=(i<2?1:-1)*(d/2-r)
      for(let j=0;j<=n+runs;j++){
        const a=half*(i+Math.min(j,n)/n)
        const f=j>n?1-(j-n)*2/(runs+1):1
        const px=cx*(i%2?1:f)+r*Math.cos(a)
        const pz=z+cz*(i%2?f:1)+r*Math.sin(a)
        positions.push(...xyz(bend?bend(px,y,pz):[px,y,pz]))
        uv.push((i*(n+1+runs)+j)/count,k/(rings.length-1))
      }
    }
    if(!k) continue
    for(let j=0;j<count;j++){
      const lo = (k-1)*count+j, next=(k-1)*count+(j+1)%count
      faces.push(lo,lo+count,next,next,lo+count,next+count)
    }
  }
  // Caps use separate vertices to preserve their flat normals.
  for(const top of [0,1]){
    const first = positions.length/3, base=top*(rings.length-1)*count
    for(let j=0;j<count;j++){
      positions.push(...positions.slice((base+j)*3,(base+j)*3+3))
      uv.push(0,0)
    }
    for(let j=1;j<count-1;j++){
      if(top)faces.push(first,first+j+1,first+j)
      else faces.push(first,first+j,first+j+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces); geo.computeVertexNormals()
  return mesh(p,geo,m,name)
}

// Closed side elevation [z,y] swept across x. Optional curved vertices
// [controlZ, controlY, endZ, endY] soften the castings.
function casting(p,m,name,width,pts,bevel=1.6){
  const shape = new T.Shape()
  shape.moveTo(...xyz(pts[0]))
  for(const a of pts.slice(1)){
    if(a.length===4)shape.quadraticCurveTo(...xyz(a))
    else shape.lineTo(...xyz(a))
  }
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{
    depth:mm(width-2*bevel),bevelSize:mm(bevel),bevelThickness:mm(bevel),
    bevelSegments:3,curveSegments:10,steps:1
  })
  geo.rotateY(-half); geo.translate(mm(width/2-bevel),0,0)
  return mesh(p,geo,m,name)
}

function flex(p,m,points,r=2.7){
  const path = new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...xyz(point))))
  // The jacket rests on the worktop even where a long spline relaxes.
  const geo=new T.TubeGeometry(path,42,mm(r),8,false)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i+=9){
    let low=0
    for(let j=0;j<9;j++)low=Math.min(low,pos.getY(i+j))
    if(low<0)for(let j=0;j<9;j++)pos.setY(i+j,pos.getY(i+j)-low)
  }
  geo.computeVertexNormals()
  return mesh(p,geo,m,'Cable jacket')
}
function cable(root,M,socket,exit,side,down=false){
  const p=g(root,'Power lead')
  const [x,y,z]=exit
  const [tx,ty,tz]=socket
  const run=down?[exit,[x,y-34,z],[83,101,-8],[117,35,-48],[162,6,-90]]:
    [exit,[x,y,z-34],[x+side*22,8,z-78],[x+side*72,3,z-97]]
  if(down){
    b(p,M.rubber,21,24,14,x,y-6,z,2.8)
    b(p,M.carbon,11.4,11,10.5,x,y-20,z,1.6)
  }else{
    b(p,M.rubber,14,12,25,x,y,z-4,2)
    for(let i=0;i<3;i++)c(p,M.carbon,4.95-i*.43,1.9,x,y,z-17-2.5*i,16).rotation.x=half
  }
  flex(p,M.rubber,[...run,[tx-side*60,4,tz+63],[tx,23,tz+54],[tx,ty-22,tz+29],[tx,ty,tz+17]])
  b(p,M.offwhite,36.7,39.7,6,tx,ty,tz+1,2.7)
  b(p,M.enamel,36,39,20,tx,ty,tz+10.5,4.75)
  b(p,M.offwhite,24,25,2.6,tx,ty-.5,tz+20.4,1.24)
  b(p,M.rubber,10,12,12,tx,ty-4,tz+23,2)
  for(let i=0;i<4;i++)b(p,M.charcoal,10.4-i*.38,.87,10-i*.65,tx,ty-5-2.36*i,tz+23,.38)

}

function change(ctx,id,first,second,fn,speed=1.7){
  let active=false, t=0
  ctx.action(id,first,()=>{
    active=!active
    return active?second:first
  })
  ctx.update(dt=>{
    const goal=active?1:0
    if(t===goal)return
    t=T.MathUtils.clamp(t+Math.sign(goal-t)*dt*speed,0,1)
    fn(t*t*(3-2*t))
  })
}

// The moulded surround follows the bowed lower edge and the slight taper
// visible on all three Pioneer fascias (visuals-02 through visuals-04).
function pioneerFace(p,M){
  const pad=g(p,'Sloped keypad',0,51.7,107.4)
  pad.rotation.x=-1.194
  // The animated display has its own local geometry. Scale its existing
  // mounting frame to the photographed bezel, retaining the live readout.
  pad.scale.set(.915,.85,1)
  const contour=(x,h,z)=>{
    const t=T.MathUtils.clamp((z+40)/85,0,1)
    const setback=(x/85)**2*(16.9*t-4.1)
    return [x*(.895+.105*t)/pad.scale.x,(setback-z)/pad.scale.y,h]
  }
  loft(pad,M.enamel,'Keypad surround',[
    [-7.8,186,106,4,-3],[1.7,184,105,3,-3],[3.6,174,99,2,-3.3],[4,172,98,1.8,-3.5]
  ],contour)
  loft(pad,M.offwhite,'Inset membrane',[
    [3.84,169.6,85.4,1.1,2.4],[4.53,169.6,85.4,1.1,2.4],[4.67,169.2,85,.93,2.4]
  ],contour)
  return pad
}

// Reuse the casing facets as the print surface. A flat sign clips into
// the arch. The texture's transparent margin keeps it within the panel.
function pioneerMark(p,housing,s){
  const mark=print(p,'OHAUS · side',50,14,0,0,0,
    ({word})=>word('OHAUS',0,0,11.8,'#e40e34',900,false,46))
  if(!mark.isMesh)return
  const {index,attributes:{position}}=housing.geometry
  const points=[],uv=[]
  const point=new T.Vector3()
  for(let i=0;i<index.count;i+=3){
    const tri=[]
    for(let j=0;j<3;j++){
      const {x,y,z}=point.fromBufferAttribute(position,index.getX(i+j))
      tri.push([x,y,z,.5-s*(z+.028)/.05,.5+(y-.0575)/.014])
    }
    if(tri.some(a=>s*a[0]<.090))continue
    if([3,4].some(k=>tri.every(a=>a[k]<0)||tri.every(a=>a[k]>1)))continue
    // Exported surfaces have no WebGL polygon offset. Leave 40 µm for
    // the ink, tapering to zero at the outermost edge of the casing.
    for(const [x,y,z,u,v] of tri){
      points.push(s*Math.min(s*x+.00004,.1045),y,z)
      uv.push(u,v)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  mark.geometry=geo
  mark.scale.set(1,1,1)
}

// A soft contact gradient on the stainless floor beneath the elevated pan.
function panShade(p,z){
  const geo=new T.RingGeometry(.015,.048,48,6)
  const colors=[]
  for(const a of [.79,.73,.68,.59,.48,.34,0]){
    for(let i=0;i<=48;i++)colors.push(.012,.012,.017,a)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const shade=mesh(p,geo,new T.MeshBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,polygonOffset:true,
    polygonOffsetUnits:-1,polygonOffsetFactor:-1
  }),'Pan contact shade')
  shade.userData.noExport=true // A path-traced render supplies its own shadow.
  shade.rotation.x=-half
  shade.position.set(0,.08006,mm(z))
}

// Only change WebGL's room shaders. Keep the product viewer's own lighting,
// the export materials and all dimensions intact.
function pioneerFinish(m,key,setup,finish,part){
  const original=m.onBeforeCompile
  m.customProgramCacheKey=()=>key
  m.onBeforeCompile=function(shader,renderer){
    if(this.defines?.MONETA_OBJECT_VIEW||shader.defines?.MONETA_OBJECT_VIEW)return original.call(this,shader,renderer)
    const coords='varying vec3 pxLocal;\n'
    shader.vertexShader=coords+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npxLocal=position;')
    if(part)shader.uniforms.pxPart={value:part}
    shader.fragmentShader=coords+(part?'uniform int pxPart;\n':'')+shader.fragmentShader
      .replace('#include <lights_physical_fragment>',setup+'\n#include <lights_physical_fragment>')
      .replace('#include <opaque_fragment>',finish)
    // Prevent geometry derivatives from turning the rolled lip matte.
    if(part)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
      'if(pxPart==1)material.roughness=min(material.roughness,.349);\n#include <lights_fragment_begin>')
  }
}

function pioneerShield(clear,edge){
  pioneerFinish(clear,'px-glass-2','metalnessFactor=0.;',`
    // Schlick at each interface, including successive internal reflections.
    // The room BRDF has already multiplied reflected radiance by F.
    float c=saturate(abs(dot(normal,geometryViewDir)));
    float f=.04+.96*pow(1.-c,5.);
    float sheet=2.*f/(1.+f);
    vec3 n=transformDirectionByInverseViewMatrix(normal,viewMatrix);
    float sides=1.-saturate(abs(n.y));
    float contact=1.-smoothstep(.0,.039,.5-max(min(abs(pxLocal.x),abs(pxLocal.z)),abs(pxLocal.y)));
    // At grazing angles the frame occupies more of the reflection.
    float clipped=(1.-smoothstep(.155,.776,c))*sides;
    vec3 incident=totalSpecular/f;
    vec3 color=incident*vec3(.815,.97,1.099)*(1.-.84*clipped);
    float seat=contact*sides;
    gl_FragColor=vec4(color*(1.-.43*seat),min(1.,sheet+.034+.265*clipped+.095*seat));
  `)
  pioneerFinish(edge,'px-edge-1','metalnessFactor=0.;',`
    // Longer paths through the cut edge absorb red. Filter the highlight
    // across its width so the polished borders soften at a distance.
    float across=min(abs(pxLocal.x),abs(pxLocal.z));
    float blur=max(.025,.53*fwidth(across));
    float bevel=smoothstep(.365-blur,.498+blur,across);
    float glint=saturate(abs(dot(normal,geometryViewDir)));
    vec3 cut=totalDiffuse*vec3(.307,.482,.478)+totalSpecular*1.35;
    gl_FragColor=vec4(cut+bevel*(.217+.436*glint),.82-.11*bevel);
  `)
}

function pioneerSteel(polished,pan,bed){
  const coating=`
    bool deck=pxPart==3&&abs(pxLocal.y-.080)<.0006&&abs(pxLocal.z+.022)<.075;
    if(pxPart==1){
      metalnessFactor=.99;
      roughnessFactor=.116;
      diffuseColor.rgb=vec3(.52,.536,.56);
    }else if(pxPart==2){
      metalnessFactor=.90;
      roughnessFactor=.32;
      diffuseColor.rgb=vec3(.761,.809,.835);
    }else if(deck){
      metalnessFactor=.95;
      roughnessFactor=.25;
      diffuseColor.rgb=vec3(.214,.224,.245);
    }
  `
  const localReflections=`
    vec3 ray=transformDirectionByInverseViewMatrix(reflect(-geometryViewDir,normal),viewMatrix);
    if(pxPart==1){
      // Steel sees the worktop below. The inward face of the rolled
      // edge and the foot of each upright receive less light.
      float down=1.-smoothstep(-.53,.17,ray.y);
      float inner=1.-smoothstep(.0415,.0436,length(pxLocal.xz));
      float under=1.-smoothstep(.086,.0917,pxLocal.y);
      if(abs(pxLocal.x)<.05)
        outgoingLight*=1.10-.44*down-.32*under-.26*inner;
      else
        outgoingLight*=.82-.554*down-.135*(1.-smoothstep(.08,.11,pxLocal.y));
    }else if(pxPart==2){
      outgoingLight*=1.-.169*smoothstep(.944,1.,length(pxLocal.xz));
    }else if(deck){
      // This west bench faces +X. Project the reflected ray into the
      // pan's underside and the four uprights, absent in the room probe.
      vec2 d=vec2(-ray.z,ray.x),p=pxLocal.xz+vec2(0.,.022);
      float travel=.0075/max(.085,ray.y);
      float radius=length(p+vec2(0.,.006)+d*travel);
      float blur=.004+travel*.22;
      float disk=1.-smoothstep(.041-blur,.041+blur,radius);
      float roll=1.-smoothstep(0.,blur,abs(.044-radius));
      vec2 corner=vec2(.0796,.071);
      vec2 t=(corner-p*sign(d))/max(abs(d),vec2(.0001));
      float approach=max(0.,min(t.x,t.y));
      float gap=length(abs(p+d*approach)-corner);
      float post=1.-smoothstep(0.,.012+.37*approach,gap);
      float walls=1.-smoothstep(.0,.039,min(.082-abs(p.x),.074-abs(p.y)));
      outgoingLight*=1.+(.146*roll-.56*disk)*smoothstep(.04,.18,ray.y)-.29*walls;
      outgoingLight+=vec3(.076,.088,.10)*post*(1.-smoothstep(.12,.24,approach*ray.y));
    }
    #include <opaque_fragment>
  `
  for(const [i,m] of [polished,pan,bed].entries())
    pioneerFinish(m,'px-steel-1',coating,localReflections,i+1)
}

function balance(ctx,materials){
  const M={...materials,alloy:materials.alloy.clone()}
  const p=group(ctx.scene,'Pioneer PX224/E · analytical balance',-2.46,.900,.36,half)
  ctx.exhibit('balance',p)
  shadow(p,0,0,0,.353,.466,.30)
  // The four fluted red pads are narrower than the enamel shoulders.
  for(const x of [-82.3,82.3])for(const z of [-132.6,136.3]){
    c(p,M.red,20.25,8.9,x,4.45,z,56)
    flutes(p,M.red,21.2,7.85,x,4.38,z,52,1.08)
    c(p,M.satin,19.65,.85,x,9.3,z)
    c(p,M.alloy,20.35,10.3,x,14.4,z,48)
  }
  // The grey casting is exposed below the arch at both rear corners.
  const arch=(x,y,z)=>{
    const u=(z+44)/(z < -44?114:160)
    const rise=Math.max(0,1-u*u)
    const amount=y<18?16:21
    const front=(3.4+6*Math.min(1,(x/64)**2))*T.MathUtils.smoothstep(z,121,154)
    const top=y+amount*rise*(1-T.MathUtils.smoothstep(y,29,72))
    const seat=T.MathUtils.smoothstep(z,24,84)*T.MathUtils.smoothstep(y,31,37)
    const h=T.MathUtils.lerp(top,Math.min(73.3,96.9-.396*(z-front)),seat)
    return [x,h,z-front]
  }
  loft(p,M.alloy,'Cast base',[
    [9.5,182,302,17],[11,195,311,19],[15.4,196,314,21],[23,196,315,21]
  ],arch)
  b(p,M.satin,143,17,238,0,18,0,7)
  b(p,M.edge,138,4,187,0,9,0,1.8)
  b(p,M.satin,21,4.6,2.05,0,14.7,153.03,.86)
  const housing=loft(p,M.enamel,'Weighing housing',[
    [18.5,205,317,21],[19,209,321,22],[33.5,208,321,22],
    [35,207,317,22],[38,205,302,21,-4],[51,202,267,19,-18],
    [65,198,219,16,-38],[71,195,208,12,-49],[74,188,198,11,-52]
  ],arch)
  for(const s of [-1,1]){
    const corner=loft(p,M.enamel,'Foot fairing',[
      [18.3,42.6,41.5,15],[18.8,43.5,42.5,15],[34,43.1,42.4,15],
      [34.6,42.9,42.1,15],[35,42.1,41.3,15]
    ],(x,y,z)=>[x,y+(y>30?(21.25-z)*.19:0),z])
    corner.position.set(...xyz([s*82.65,0,139.25]))
    pioneerMark(p,housing,s)
  }
  // Rear connector bar, after the inset on page 2 of the PX data sheet.
  const ports=g(p,'Recessed back plate',0,44,-155.95,Math.PI)
  b(ports,M.alloy,151,23,7,0,0,0,2.2)
  b(ports,M.satin,143,20,.8,0,0,3.4,.4)
  b(ports,M.chrome,13,12,1,-57,0,3.5,.4)
  b(ports,M.rubber,10.8,9.8,.7,-57,0,3.7)
  b(ports,M.pale,5,4,.5,-57,-1,3.95)
  b(ports,M.red,31,16,.8,-31,0,3.6,.4)
  b(ports,M.rubber,3.5,10,.5,-7,.6,3.85)
  for(const [w,h,m,z] of [[25,11,M.chrome,3.8],[22,9,M.charcoal,3.95],[20,7.5,M.marine,4.1]])
    b(ports,m,w,h,.4,20,-1,z,.19)
  for(let i=0;i<9;i++)c(ports,M.rubber,.8,.2,13+(i%5)*3.25+(i>4?1.63:0),i>4?-2:.5,4.36,8).rotation.x=half
  for(const x of [4,36])c(ports,M.chrome,2.7,.45,x,-1,3.95,6).rotation.x=half
  c(ports,M.seam,6.2,.9,55,1,3.8).rotation.x=half

  const pad=pioneerFace(p,M)
  b(pad,M.pale,113,52,1,0,8,5.1,.48)
  b(pad,M.seam,110,40,1.3,0,7,5.2,.6)
  b(pad,M.lcd,108,38,1.5,0,7,5.8,.6)
  for(const y of [-12.5,26.5])b(pad,M.red,111,1.45,.7,0,y,6.6)
  const blank=label(pad,'—  g',88,23,49,8,7.05,{color:'#203338',weight:500,align:'right'})
  print(pad,'Pioneer nameplate',36,7,39,32,5.8,({word})=>{
    word('PIONEER',-1,0,5.25,'#17171b',850,false,29)
    word('®',15,-1,2.5,'#17171b',650)
  })
  print(pad,'OHAUS · fascia',20,18,-70.5,7,4.78,ohaus)
  // The circular recess has a bright upper lip and a dark lower edge.
  c(pad,M.pale,6.45,.19,71.5,7,4.76).rotation.x=half
  print(pad,'Recessed lens',13,13,71.5,7,4.91,({pen})=>{
    const lens=pen.createLinearGradient(-2,-6,0,6)
    lens.addColorStop(0,'#e1e4e6')
    lens.addColorStop(.7,'#827c79')
    lens.addColorStop(1,'#615a59')
    pen.fillStyle=lens
    pen.beginPath();pen.arc(0,0,6.03,0,Math.PI*2);pen.fill()
    pen.clip()
    pen.fillStyle='#252426'
    pen.beginPath();pen.ellipse(0,5.1,5.1,2.1,0,0,Math.PI*2);pen.fill()
  })
  b(pad,M.edge,112,13.3,.14,0,-33,4.72,.064)
  b(pad,M.pale,111,12.35,.09,0,-33,4.80,.044)
  print(pad,'Pioneer · four key legends',112,20,0,-36.3,4.885,({word,line})=>{
    const col='#202326'
    for(const x of [-27.8,0,27.8])line('#73828a',.27,x,-7.75,x,1.4)
    for(const [i,[a,d,e]] of [['Zero','','Yes'],['Print','Unit','No'],['Function','Mode','Back'],['Tare','Menu-Cal','Exit']].entries()){
      const x=-41.7+i*27.8
      word(a,x,d?-5.8:-3.2,4.25,col,650)
      if(d)word(d,x,-.92,4.1,col,550)
      word(e,x,6.25,3.05,col,600)
    }
  })

  const z0=-28
  b(p,M.enamel,179,12,171,0,72.8,-30,1.5)
  b(p,M.alloy,168,2,148,0,79,-22,.8)
  panShade(p,z0)
  // The 90 mm PX224/E pan in instruments-01 and the side photographs
  // has a rolled perimeter. Only visuals-02 shows a wider outer collar.
  c(p,M.satin,19,.65,0,80.34,z0,56)
  c(p,M.charcoal,16.3,7,0,83,z0,48)
  c(p,M.alloy,28,1.3,0,86,z0,56)
  const polished=mat(0xb2b5bc,.23,.74)
  const tray=g(p,'Weighing pan')
  const roll=[[13,86.2],[32,86.2],[42,87.6],[44,88],[45,89.4],[45,91.6],
    [44.8,92.15],[44.3,92.5],[43.2,92.62],[41.4,91.8],[39,91.72],[39,90]]
  const profile=roll.map(([r,y])=>new T.Vector2(mm(r),mm(y)))
  const rim=mesh(tray,new T.LatheGeometry(profile,72),polished,'Rolled pan rim')
  rim.position.z=mm(z0)
  const pan=c(tray,M.pan,41.5,1,0,91.3,z0,72)
  addDensity(ctx,p,pad,blank,pan)
  const clear=M.glass.clone()
  clear.opacity=.032
  clear.onBeforeCompile=M.glass.onBeforeCompile
  clear.customProgramCacheKey=M.glass.customProgramCacheKey
  const edge=mat(0x54cbbd,.19,.16,{transparent:true,opacity:.64,depthWrite:false})
  pioneerShield(clear,edge)
  pioneerSteel(polished,M.pan,M.alloy)
  for(const x of [-79.6,79.6])for(const z of [-93,49]){
    c(p,polished,4.1,210,x,184.75,z,28)
    c(p,M.alloy,3,2,x,81,z,20)
    c(p,M.alloy,3,2,x,293,z,20)
  }
  for(const z of [-95,52]){
    b(p,clear,166,215,2.9,0,187,z)
    for(const x of [-82,82])b(p,edge,.9,215,3,x,187,z)
  }
  const sliders=dyn(g(p,'Glass sliders'))
  for(const s of [-1,1]){
    const x=s*86.4
    b(sliders,clear,3,215,146,x,187,-22)
    for(const z of [50,-95])b(sliders,edge,3,215,1.25,x,187,z)
    const grip=loft(sliders,M.enamel,'Curved side handle',[
      [0,7,4,1.8],[1,12,6,2.3],[4,14.6,7,2.9],[14,14.4,7,3],
      [32,12.2,6.6,2.9],[49,7,5.5,2.3],[60,2,4,.95]
    ])
    grip.position.set(...xyz([x+s*8.6,112,30]))
    grip.rotation.z=s*.103
    for(const y of [125,151]){
      c(sliders,M.chrome,1.8,10,x,y,30,18).rotation.z=half
      c(sliders,M.seam,2.2,1.25,x-s*2,y,30,18).rotation.z=half
    }
    b(p,M.offwhite,6,5,182,x,78,-40,1.8)
    b(p,M.enamel,14.4,13,182,s*82.4,296,-40,1.6)
    b(p,M.alloy,2,1,166,x,289.8,-40)
    for(const z of [46.5,-124]){
      c(p,M.alloy,2.3,.44,s*81,302.56,z,18)
      c(p,M.satin,.98,.15,s*81,302.83,z,6)
    }
  }
  for(const z of [49,-129])b(p,M.enamel,179.1,13.2,9.5,0,296,z,.75)
  b(p,clear,166,3,170,0,300,-40)
  // The low arched top grip reaches the 309 mm published height.
  const top=loft(p,M.enamel,'Top grip',[
    [301.4,84,9,3.2],[302.4,82,9,3.3],[304.7,69,8,3],
    [307.3,47,7,2.8],[308.7,25,5,2.2],[309,8,4,1.8]
  ])
  top.position.z=.009
  b(p,M.red,159,.45,1.8,0,302.73,45.6)
  cable(p,M,[-438.7,78,-385],[-55,45,-160.2],-1)
  batchInstrument(p)
  change(ctx,'balance','Slide the glass back','Close the glass',t=>{sliders.position.z=mm(-97*t)})
}

function wafer(parent,m,name,w,h,d,r,x,y,z){
  const u=w/2,v=h/2
  const path=new T.Shape()
  path.moveTo(-u+r,-v)
  path.lineTo(u-r,-v);path.quadraticCurveTo(u,-v,u,-v+r)
  path.lineTo(u,v-r);path.quadraticCurveTo(u,v,u-r,v)
  path.lineTo(-u+r,v);path.quadraticCurveTo(-u,v,-u,v-r)
  path.lineTo(-u,-v+r);path.quadraticCurveTo(-u,-v,-u+r,-v)
  const geo=new T.ExtrudeGeometry(path,{depth:d,bevelEnabled:false,curveSegments:5})
  geo.scale(.001,.001,.001)
  const plate=mesh(parent,geo,m,name)
  plate.position.set(...xyz([x,y,z-d/2]))
  return plate
}

// The hairline on the 5425 falls along each side, then rises around the
// shoulders to meet the faceplate. One profile joins all three mouldings.
function coverSeam(x,z){
  const side=171-.05*z
  const front=189.5-4*T.MathUtils.smoothstep(Math.abs(x),86,114)
  return T.MathUtils.lerp(side,front,T.MathUtils.smoothstep(z,96.2,103.6))
}

function rearCurve(x,z){
  return 9.5*(x/120)**4*T.MathUtils.smoothstep(-z,115,180)
}

// Sweep rounded rectangular sections into the shallow circular recess around
// the inspection window. Rays keep the same vertex order as each section
// changes from a rectangle to a circle. The cover has no operating mechanism.
function centrifugeCover(p,M){
  const sections=[
    [189.98,239.2,299,9,-43.9],[191.1,239.4,299,9,-43.9],
    [197,239,298,10,-44],[208,238,294,12,-44.5],
    [219,236,286,13,-46],[227,233,275,14,-48],
    [232,230,263,14,-50],[235,227,251,15,-52],
    [237,224,242,16,-53],[238,218,232,18,-53],
    [238.8,193,213,27,-48],[239.3,167,186,42,-39],
    [239.7,135,150,56,-25],[240,112,112,56,-16],
    [239.7,84,84,42,-16],[239.1,65,65,32.5,-16],
    [238,51,51,25.5,-16],[236.2,43,43,21.5,-16],
    [233.2,36,36,18,-16],[232.4,32,32,16,-16],
    [232.4,29.4,29.4,14.7,-16],[231,28,28,14,-16]
  ]
  const count=96,positions=[],uv=[],faces=[]
  for(const [k,[y,w,d,r,offset]] of sections.entries()){
    for(let i=0;i<count;i++){
      // Concentrate the rays at the corners of the broad lower lip.
      const a=Math.PI*2*i/count
      const angle=a+.187*Math.sin(4*a)+.108*Math.sin(2*a)
      const x=Math.cos(angle),z=Math.sin(angle)
      const u=Math.abs(x),v=Math.abs(z),cx=w/2-r,cz=d/2-r
      let length=Math.min(w/(2*u),d/(2*v))
      if(length*u>cx&&length*v>cz){
        const along=u*cx+v*cz
        length=along+Math.sqrt(Math.max(0,along*along+r*r-cx*cx-cz*cz))
      }
      const px=x*length,pz=z*length+offset
      const crown=T.MathUtils.smoothstep(y,191,235)
      const edge=coverSeam(px,pz+(105.6-offset-d/2))-189.5
      const fall=(2+19*T.MathUtils.smoothstep(pz,-152,82))*(px/118)**4
      const rear=rearCurve(px,pz)-7*crown*T.MathUtils.smoothstep(-pz,88,165)
      positions.push(...xyz([px,y+edge*(1-crown)-fall*crown,pz+rear]))
      uv.push(i/count,k/sections.length)
      if(k){
        const j=(k-1)*count+i,n=(k-1)*count+(i+1)%count
        faces.push(j,j+count,n,n,j+count,n+count)
      }
    }
  }
  // The seam curves in elevation, so fan the underside from its centre.
  const center=positions.length/3
  positions.push(0,.177,-.044)
  uv.push(.5,0)
  for(let i=0;i<count;i++)faces.push(center,i,(i+1)%count)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces);geo.computeVertexNormals()
  mesh(p,geo,M.enamel,'Closed upper cover')
  c(p,M.alloy,14.6,1.58,0,231.65,-16,48)
  c(p,M.chrome,13.7,.94,0,232.15,-16,48)
  c(p,M.satin,13.18,.79,0,232.3,-16,48)
  const lens=new T.LatheGeometry([[0,232],[12.52,232],[12.52,232.7],[11.95,233],
    [10.5,233.16],[7.5,233.31],[0,233.41]].map(v=>new T.Vector2(...xyz(v))),36)
  mesh(p,lens,mat(0x76737b,.29,.45),'Inspection window').position.z=mm(-16)
}

function centrifuge(ctx,M){
  const p=group(ctx.scene,'5425 · closed centrifuge',2.485,.900,-.08,-half)
  ctx.exhibit('centrifuge',p)
  shadow(p,0,0,0,.392,.544,.34)
  for(const x of [-95,95])for(const z of [-156,156])c(p,M.rubber,15,12,x,6,z)
  loft(p,M.satin,'Lower skirt',[
    [1.65,225,367,24,-4],[4,229,372,24,-4],[11,234,376,25,-4],
    [25,238,380.4,26,-4],[34.5,239,381,26,-4]
  ],(x,y,z)=>{
    const taper=1-T.MathUtils.smoothstep(y,1.65,24)
    const nose=T.MathUtils.smoothstep(z,105,174)
    const waist=1-T.MathUtils.smoothstep(Math.abs(z),85,149)
    return [x*(1-.034*taper*waist),
      y+9.4*(1-T.MathUtils.smoothstep(Math.abs(x),61,85))*nose*taper,z]
  })
  loft(p,M.enamel,'Moulded casing',[
    [34,239,381.4,21,-4],[35,239.8,381.9,21,-4.05],[101,239.8,381.9,25,-4.05],
    [106,240,381.7,25,-4.15],[112,240,380.7,24,-4.65],
    [117,240,374.6,21,-7.7],[135,240,351.8,15,-19.1],
    [154,239.8,327.7,12,-31.15],[172,239.5,305.6,10,-42.2],
    [176,239.4,300.6,9,-44.7],[189,239.4,300.6,9,-44.7]
  ],(x,y,z)=>{
    // Measure the dip from the front of each sloping section. Keep the
    // uppermost ring aligned with the lip, clear of the rounded shoulders.
    const setback=Math.max(0,176-y)*1.24
    const edge=(coverSeam(x,z-setback)-189.5)*T.MathUtils.smoothstep(y,140,189)
    const shoulder=17*T.MathUtils.smoothstep(Math.abs(x),101,117)*
      T.MathUtils.smoothstep(y,112,151)*T.MathUtils.smoothstep(z,105.6,116)
    return [x,y+edge,z+shoulder+rearCurve(x,z)*T.MathUtils.smoothstep(y,112,186)]
  })
  const gasket=mat(0x444d59,.59), amber=new T.Color(0xe18e28)
  const lip=dyn(g(p,'Recessed lid seam'))
  loft(lip,gasket,'Gasket',[[187.8,238.8,299.2,9,-44.25],[191.2,238.8,299.2,9,-44.25]],
    (x,y,z)=>[x,y+coverSeam(x,z+.25)-189.5,z+rearCurve(x,z)])
  centrifugeCover(p,M)
  for(const s of [-1,1]){
    b(p,M.seam,.53,72,.19,93*s,70,186.9)
    b(p,M.seam,.51,9.5,.20,93*s,29.25,186.38).rotation.x=.032
    b(p,M.seam,.51,14.4,.20,93*s,18,185.02).rotation.x=.17
    b(p,M.seam,.51,7.6,.20,93*s,7.5,182.4).rotation.x=.38
  }
  print(p,'Eppendorf · lower shell',61,14,-55,48,186.95,
    ({word})=>word('eppendorf',0,0,12.2,'#143e69',800,false,55.4))
  print(p,'Centrifuge 5425',75,14,52,48,186.95,
    ({word})=>word('Centrifuge 5425',0,0,9.8,'#19446b',700,true,69))
  // Only the side insert is represented. The interior is absent.
  const insert=g(p,'Round side insert',-119.85,95.3,71,-half)
  print(insert,'Recessed side screw',31,31,0,0,.15,({line,ring,dot})=>{
    dot(0,0,14.5,'#c9c8ce');ring(0,0,14.5,'#8e8d92',.75)
    ring(0,0,14,'#e1e0e5',.7,.4,3.8)
    line('#68676d',2.2,-5.7,-2.1,5.7,2.1)
    line('#77777a',1.8,-1.2,3.2,1.2,-3.2)
  })
  const fascia=g(p,'Closed faceplate',0,137.9,143.0)
  fascia.rotation.x=-.903
  const blue='#205185',pale='#e6e9ed'
  wafer(fascia,M.satin,'Recessed panel surround',188,99.5,3.8,5.6,0,-.8,5.14)
  wafer(fascia,M.offwhite,'Membrane panel',187.2,98.7,.74,5.3,0,-.8,7.08)
  wafer(fascia,M.satin,'Display recess',96,27,.82,.65,0,5.8,7.78)
  wafer(fascia,M.pale,'Inset bevel',94.6,25,.54,.42,0,5.1,8.21)
  wafer(fascia,mat(0xc9d2ec,.33,.06),'Display window',89.2,22,.24,.35,0,4.35,8.54)
  label(fascia,'STANDBY',52,11,0,4.35,8.8,{color:'#30455e',font:'Menlo',weight:500})
  const keys=[[-76,22.9,6.9,'up'],[-76,3.1,6.9,'menu','enter'],[-76,-16.7,6.9,'down'],[-65,-32,6.9,'rpm','rcf',true],
    [78,23,6.9,'open','',true],[62.5,3.4,7.1,'short'],[76.5,-22,9.5,'start','stop']]
  for(const [x,y,r,a,d,light] of keys){
    c(fascia,light?M.seam:M.marine,r,.95,x,y,7.92).rotation.x=half
    c(fascia,light?M.enamel:M.dial,r-.47,1.05,x,y+.24,8.4).rotation.x=half
    print(fascia,'Eppendorf · '+a,r*2,r*2,x,y+.21,9.02,({pen,word})=>{
      const colour=light?blue:pale
      if(a==='up'||a==='down'){
        const s=a==='up'?1:-1
        pen.fillStyle=pale
        pen.beginPath();pen.moveTo(-3.85,3.26*s);pen.lineTo(3.85,3.26*s);pen.lineTo(0,-3.56*s)
        pen.closePath();pen.fill()
      }else{
        const size=a==='start'?4.12:3.37
        word(a,0,d?-size*.5:0,size,colour,500)
        if(d)word(d,0,size*.5,size,colour,500)
      }
    })
  }
  for(const x of [-26.5,0,26.5]){
    wafer(fascia,M.satin,'Softkey border',19.7,8.6,1.3,2,x,31,7.85)
    wafer(fascia,M.enamel,'Softkey cap',19.2,8.1,.95,2,x,31.35,8.45)
  }
  print(fascia,'Eppendorf · program key legends',78,8,0,31.1,9.07,({word})=>{
    for(const i of [-1,0,1])word('prog '+(i+2),i*26.5,0,3.45,blue)
  })
  for(const [dir,caption] of [[-1,'time'],[1,'speed']]){
    // The lower rims define the front of the 390 mm envelope.
    const x=dir*33.3
    const dial=g(fascia,'Cobalt dial',x,-34.57565,7.58)
    dial.rotation.x=half
    c(dial,M.marine,14.7,2.2,0,.84,0,48)
    c(dial,M.dial,14.5,12,0,7.5,0,48)
    const profile=[[0,13.2],[14.5,13.2],[14.4,14],[14,14.8],[13,15.46],[11.3,15.8],
      [10,15.5],[8.6,14.8],[6,14.5],[0,14.45]]
    const cap=new T.LatheGeometry(profile.map(v=>new T.Vector2(...xyz(v))),56)
    mesh(dial,cap,M.dial,'Shallow dial face')
    // At 14 px/mm the markings and contact shade fit in a smaller texture
    // than the lettering alone at the standard 28 px/mm.
    const mark=print(fascia,'Eppendorf · '+caption,26.5,21.5,x,-28,7.65,({word,pen})=>{
      pen.scale(.5,.5)
      const shade=pen.createRadialGradient(0,6.6,12.3,0,6.6,20.5)
      shade.addColorStop(0,'rgba(22,25,37,.55)')
      shade.addColorStop(.52,'rgba(22,25,37,.13)')
      shade.addColorStop(1,'rgba(22,25,37,0)')
      pen.fillStyle=shade
      pen.fillRect(-21,-15,42,37)
      pen.translate(0,-11.62)
      word(caption,-dir*17,-3.45,4.1,blue,700)
      for(let i=0;i<9;i++){
        const a=-.72+i*.18
        pen.save()
        pen.translate(19.4*Math.sin(a),18.2-19.4*Math.cos(a));pen.rotate(a)
        pen.fillStyle=blue
        pen.fillRect(-.99,-.48-.115*i,1.98,.96+.23*i)
        pen.restore()
      }
    })
    mark.scale.multiplyScalar(2)
  }
  cable(p,M,[260.3,78,-381],[-56,49,-186],1)
  batchInstrument(p)
  change(ctx,'centrifuge','Highlight the lid seam','Remove highlight',t=>{
    gasket.color.setHex(0x444d59).lerp(amber,t)
    gasket.emissive.setHex(0xf18410).multiplyScalar(t*.7)
  },3)
}

function focusWheels(p,M){
  for(const s of [-1,1]){
    const shaft=g(p,'Concentric focus wheel',0,63.5,-12.5)
    shaft.rotation.z=-s*half
    for(const [m,r,h,x] of [
      [M.carbon,34,15,62],[M.rubber,31,16,78],[M.carbon,31,1.9,86.2],
      [M.black,28.5,1.9,87.6],[M.charcoal,25.9,1,88.72],
      [M.black,20.8,6,92],[M.rubber,17,5,96],[M.carbon,14,1,98.5],
      [M.black,5.4,.81,98.55],[M.charcoal,2.4,.7,98.61]
    ])c(shaft,m,r,h,0,x,0,44)
    flutes(shaft,M.charcoal,32.2,15,0,77.92,0,36,1.45)
    flutes(shaft,M.charcoal,22.7,5.8,0,92,0,42,2.15)
    const ribs=[]
    for(let i=0;i<42;i++){
      const a=i*Math.PI/21
      ribs.push([6.7,.52,.86,18*Math.cos(a),95.1,18*Math.sin(a),0,-a,0])
    }
    copies(shaft,'Fine focus knurling',M.charcoal,ribs)
  }
}

function eiBody(p,M){
  const frame=g(p,'One-piece white stand')
  for(const x of [-50,50])for(const z of [-85,87])
    c(p,M.rubber,9,3.8,x,1.9,z,16)
  // Longitudinal sections through the base, from heel to toe, in mm.
  // Read each row as Z, width, underside Y, top Y and edge radius.
  const base=[
    [-108,89,6,16,2],[-105,109,3,20,4],
    [-99,122,3,28,5],[-95,127,3,44,6],[-88,132,3,53,6],
    [-65,136,3,56,5],[-61,136,6,55,4],
    [-57,136,19,55,4],[-47,136,24,54,4],
    [52,136,21,44,4],[64,136,17,42,4],
    [68,136,8,42,4],[73,136,3,41,4],
    [89,133,3,39,4],[100,124,3,38,4],[106,116,4,37,4],
    [111,108,14,36,4],[116,97,20,35,3],[122,80,21,34,3],
    [127,59,22,34,3],[129.5,30,23,33,2]
  ]
  const sections=base.map(([z,w,low,top,r])=>[z,w,top-low,r,-(low+top)*.5])
  // Sweep in Z. The local depth axis becomes negative Y once rotated.
  loft(frame,M.shell,'Curved backbone',sections,(x,z,d)=>{
    const arch=1-T.MathUtils.smoothstep(Math.abs(x),35,50)
    return [x,z,d-.85*arch*Math.max(0,d+22)*T.MathUtils.smoothstep(z,53,76)]
  }).rotation.x=half

  // The two uprights leave the area behind the barrels open. Each triple is
  // elevation, front and rear Z in the side elevation, in millimetres.
  const sides=[
    [13,-73,-100],[30,-72,-98],[55,-71,-96],[90,-69,-93],
    [143,-60,-84],[190,-50,-74],
    [211,-44,-68],[232,-35,-59],[255,-23,-49],
    [263,-16,-45],[268,-6,-42],[274,3,-36],[280,2,-28],[282.4,0,-23]
  ]
  function upright(sign,dark){
    const w=dark?19.5:14.8
    const rows=(dark?sides.filter(([y])=>y>=55&&y<=268):sides).map(([y,front,back])=>{
      if(dark){back=front-2;front+=10}
      return [y,w,front-back,dark?2:3.5,(front+back)/2]
    })
    const part=loft(dark?p:frame,dark?M.black:M.shell,dark?'Inset dark moulding':'Curved upright',rows)
    const pos=part.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i)*1000
      const outer=67-.00022*y*y-(dark?1.45:0)-2.1*T.MathUtils.smoothstep(y,256,274)
        -8*(1-T.MathUtils.smoothstep(y,15,53))
      pos.setX(i,pos.getX(i)+sign*mm(outer-w*.5))
    }
    part.geometry.computeVertexNormals()
  }
  for(const sign of [-1,1]){
    upright(sign,false)
    upright(sign,true)
  }
  loft(frame,M.shell,'Head saddle',[
    [268,97,128,19,45],[269,101,136,18,44],[271,102,141,16,44],
    [281,102,142,16,45],[282.5,99,139,15,45]
  ])
  loft(p,M.black,'Underside of saddle',[
    [261.2,92,111,35,53],[263.2,98,117,36,49],[269,98,122,34,48]
  ])
  loft(p,M.carbon,'Rear support',[
    [52,120,23,5,-69],[95,120,24,5,-65],[145,114,24,5,-58],
    [186,107,25,5,-50],[192,104,27,4,-52],[193,100,26,4,-52]
  ])
  // The two visible ramps are a broad, pitched lower cover and a narrower
  // rounded upper moulding which blends into the vertical support.
  const housing=loft(p,M.carbon,'Illumination housing',[
    [31,118,180,46,36],[32,125,189,49,32],[35,128,194,49,30],
    [52,128,193,48,30],[55,126,190,48,30],[56,123,187,48,30]
  ])
  const wall=housing.geometry.attributes.position
  for(let i=0;i<wall.count;i++){
    const y=wall.getY(i)
    wall.setY(i,y+(.126-wall.getZ(i))*(.11+.066*T.MathUtils.smoothstep(y,.032,.054)))
  }
  housing.geometry.computeVertexNormals()
  loft(p,M.charcoal,'Upper moulding',[
    [62,85,142,38,15],[66,90,145,40,14],[100,90,145,40,14],
    [103,88,143,39,14],[104,86,142,38,14]
  ])
  print(p,'Nikon · ECLIPSE Ei',37,20,0,43.7,127.13,({word})=>{
    word('Nikon',0,-5,6.6,'#eff0f0',900,true,22)
    word('ECLIPSE',0,1.06,4.35,'#eff0f0',650,false,19)
    word('Ei',0,6.82,5.2,'#eff0f0',800,true,8.35)
  })
  // Indicator and ridged thumbwheel on the slightly pitched top face.
  const thumb=g(p,'Illumination thumbwheel',17,58.8,110)
  thumb.rotation.x=.175
  c(thumb,M.black,11,2,0,1,0)
  c(thumb,M.rubber,9.3,12,0,7,0)
  flutes(thumb,M.charcoal,9.9,10,0,7,0,36,.81)
  c(thumb,M.carbon,9,1.3,0,13,0)
  c(p,M.black,4,1.8,-19,58.7,111,18)
  c(p,M.edge,1.94,1.5,-19,59.4,111,18)
  c(p,M.black,4.4,3.3,-4.5,59.2,110,24)
  print(thumb,'Ei · illumination arc',41,27,0,1.25,0,({ring})=>{
    ring(0,0,13.55,'#dbddde',.65,-1.47,-.05)
    for(let i=0;i<7;i++)ring(0,0,15.2,'#dbddde',1.8,-1.47+i*.207,-1.395+i*.207)
  }).rotation.x=-half

  // A separate, shallow handhold and two transverse webs, as in the
  // side view. Preserve the 259 mm span measured to the rear of the bow.
  loft(p,M.black,'Curved rear grip',[
    [51.5,66,4,1.8,-123.3],[53,78,9,4,-123.3],[57,85,12,5,-123.5],
    [77,86,12,5,-122.6],[111,86,12,5,-119.8],[150,86,12,5,-113.9],
    [184,86,12,5,-106.5],[211,86,12,5,-99],[220,81,11,5,-96.3],
    [224,69,7.8,3.5,-94.5],[225,58,4.4,2,-94.5]
  ])
  loft(p,M.charcoal,'Inset grip face',[
    [80,85.6,8,2,-119.7],[111,85.6,8,2,-117.1],[150,85.6,8,2,-111.2],
    [183,85.6,8,2,-104.1]
  ])
  for(const [z,y,d] of [[-80,183,51],[-99,77,48]])b(p,M.charcoal,49,10,d,0,y,z,4)
  // Small side pin at the joint with the viewing head.
  for(const s of [-1,1]){
    const pin=g(p,'Head collar',s*51,272.6,58.7,s*half)
    c(pin,M.seam,5.2,2,0,0,1).rotation.x=half
    c(pin,M.chrome,3.12,12,0,0,6).rotation.x=half
    c(pin,M.alloy,3.6,6.5,0,0,13.45).rotation.x=half
    flutes(pin,M.chrome,3.8,6.45,0,0,13.45,20,.43).rotation.x=half
    print(pin,'Head collar mark',19,6,-s*14.75,2.5,.2,({word})=>{
      word('LOCK',0,0,2.8,'#202124',600)
    })
  }
  focusWheels(p,M)
}

function eiStage(p,M){
  b(p,M.carbon,40,68,31,0,133,-10.5,4)
  b(p,M.black,88,11,45,0,166,-14,3)
  b(p,M.black,105,14,30,0,178,-37,3)
  // Projecting platform with a genuine aperture through its top surface.
  const outline=new T.Shape()
  outline.moveTo(-79,-63);outline.lineTo(79,-63)
  outline.quadraticCurveTo(91,-63,91,-51);outline.lineTo(91,44)
  outline.quadraticCurveTo(91,63,72,63);outline.lineTo(-72,63)
  outline.quadraticCurveTo(-91,63,-91,44);outline.lineTo(-91,-51)
  outline.quadraticCurveTo(-91,-63,-79,-63)
  const platform=g(p,'Mechanical stage')
  const hole=new T.Path()
  hole.absarc(0,16,18.3,0,Math.PI*2,true)
  outline.holes.push(hole)
  function level(m,name,y,d,scale){
    const deck=new T.ExtrudeGeometry(outline,{depth:d,bevelEnabled:false,curveSegments:12})
    deck.scale(.001*scale,.001*scale,.001);deck.rotateX(half)
    const part=mesh(platform,deck,m,name)
    part.position.set(0,mm(y),mm(58-16*scale))
  }
  level(M.carbon,'Stage carrier',190,18,1)
  level(M.charcoal,'Stage top',192,2,.973)
  level(M.black,'Lower stage lip',172.1,3.8,.963)
  b(p,M.black,86,11,90,0,163,53,3)
  for(const x of [-69,69]){
    b(p,M.rubber,2,1.2,74,x,192.05,36,.49)
    for(const z of [1,77]){
      c(p,M.black,3.2,.65,x,192.34,z,16)
      c(p,M.alloy,1.95,.8,x,192.65,z,12)
      c(p,M.carbon,.94,1,x,192.8,z,6)
    }
  }
  c(p,M.lens,16.3,2,0,169.4,58,40)
  c(p,M.black,12.9,1,0,170.5,58)
  const rail=g(p,'Silver stage clip',0,193.5,0)
  const clip=new T.Shape()
  clip.moveTo(-32,26);clip.lineTo(-31,18);clip.lineTo(38,18)
  clip.quadraticCurveTo(44,18,44,25);clip.lineTo(44,61)
  clip.quadraticCurveTo(44,65,41,65);clip.lineTo(24,62)
  clip.quadraticCurveTo(19,60,24,58);clip.lineTo(34,56);clip.lineTo(34,35)
  clip.quadraticCurveTo(34,30,27,30);clip.lineTo(-25,30)
  clip.quadraticCurveTo(-32,30,-32,26)
  const spring=new T.ExtrudeGeometry(clip,{depth:1.55,bevelEnabled:true,bevelSize:.45,bevelThickness:.45,bevelSegments:2})
  spring.scale(.001,.001,.001);spring.rotateX(half)
  mesh(rail,spring,M.chrome,'Spring plate').position.y=.00094
  b(rail,M.reflect,9,2,34,-27,.18,43,1).rotation.x=-.055
  b(rail,M.chrome,19,1.5,4,-21,1,60,.68).rotation.y=-.12
  for(const x of [-20,27])c(rail,M.alloy,2.8,1.1,x,1.62,24,18)
  for(const z of [-5,11])b(p,M.black,132,1.1,4,0,192.18,z,.48)
  print(p,'Ei · yellow stage emblem',8.5,8.5,91.04,179,3,({line,pen})=>{
    pen.fillStyle='#ffdc6b'
    pen.fillRect(-4,-4,8,8)
    line('#76501e',.39,-3.15,2.7,0,-2.86,3.15,2.7,-3.15,2.7)
    line('#76501e',.48,0,-.93,0,.84)
    line('#76501e',.5,0,1.4,0,1.64)
  }).rotation.y=half
  const colors=['#d8dee0','#6292cd','#67b39a','#e9d384','#d57182']
  const dial=g(p,'Stage colour index',15,172.5,108)
  b(dial,M.black,66,14,15,0,-1,-3.5,4.8)
  print(dial,'Ei · colour index',62,10,0,-.8,4.05,({dot,ring,line})=>{
    for(const [i,r] of colors.entries()){
      const x=-24+12*i
      dot(x,-.75,3.27,'#f3f5f6');ring(x,-.75,2.7,r,.69)
      line(r,.54,x,2.58,x,3.9)
    }
  })
  b(dial,M.black,54,1.4,5,0,-9,0,.66)
  b(dial,M.seam,2.9,6.2,4.8,10,-8.3,2,.68)
  c(p,M.charcoal,30,7,0,154,58)
  c(p,M.black,25,4,0,149,58)
  c(p,M.rubber,19,3,0,146,58)
  c(p,M.lens,13,2,0,144,58)
  c(p,M.alloy,4,10,19,145,71,16)
  flutes(p,M.chrome,4.2,8,19,144.5,71,18,.45)
  c(p,M.alloy,5.6,26,75,156,7.5,20)
  for(const [y,h,r] of [[137,22,12.8],[112,18,10.4]]){
    c(p,M.carbon,r-.43,h,75,y,7.5)
    flutes(p,M.charcoal,r,h-1,75,y,7.5,38,.68)
  }
  c(p,M.alloy,9,6,75,123.4,7.5,22)
  c(p,M.black,21,2.4,0,105,58)
  c(p,M.lens,16.3,1.2,0,106,58)
  for(const s of [-1,1])c(p,M.seam,4.5,1.8,s*33,104,30,14)
  c(p,M.alloy,3.7,22,-11,114,26,18)
  c(p,M.chrome,4.3,2,-11,125,26,18)
}

function eiObjectives(p,M){
  c(p,M.black,30.5,14,0,264.5,39.4,44)
  const turret=g(p,'Objective carrier',0,253,42.1)
  turret.rotation.x=.25
  c(turret,M.black,38,13,0,4,0,44)
  c(turret,M.charcoal,35.8,9,0,-6,0,44)
  flutes(turret,M.carbon,36.4,7.88,0,-6,0,76,.86)
  c(turret,M.satin,29,2.2,0,-11,0,44)
  const green=mat(0x439c87,.43,.09),blue=mat(0x75b7ef,.38,.12)
  for(const [i,[band,mark,length]] of [
    [M.yellow,'10×',34],[blue,'40×',40],[green,'20×',37],[M.red,'4×',22]
  ].entries()){
    const a=half*i
    const axis=g(turret,'Objective barrel',19*Math.sin(a),-10,19*Math.cos(a),a)
    axis.rotation.order='YXZ'
    axis.rotation.x=-.25
    c(axis,M.reflect,10.8,5.5,0,-3,0)
    c(axis,M.black,10.56,length-11,0,-(length-1)*.5,0)
    c(axis,M.charcoal,10.4,1,0,-6.1,0)
    c(axis,band,10.7,1.87,0,7-length,0)
    c(axis,M.black,10.54,2.52,0,4.9-length,0)
    c(axis,M.reflect,9,2.95,0,2.6-length,0)
    c(axis,M.seam,6.1,1.37,0,.7-length,0)
    c(axis,M.lens,4.55,.7,0,.1-length,0)
    const h=Math.min(13,length-14)
    print(axis,'BE2 Plan · '+mark,23,h,0,-(length-.9)/2,0,({word,line})=>{
      word('BE2 PLAN',0,-h*.25,Math.min(3.55,h*.4),'#ededec',650,false,18.5)
      word(mark,0,h*.108,Math.min(4.4,h*.48),'#f4f4f3',700)
      line('#e0e1e2',.21,-7.2,h*.392,7.2,h*.392)
    },10.7).rotation.y=[.79,-.56,0,0][i]
  }
}

// The dimensional drawing sets the ocular, stage, wheel and handle positions.
// Fine profiles and printed marks follow the Ei binocular portrait.
function microscope(ctx,M){
  M={...M,shell:mat(0xfff9f2,.39,.01,{envMapIntensity:1.26}),charcoal:mat(0x464344,.47,.12),
    carbon:mat(0x333234,.39,.07),black:mat(0x211f20,.54,.06)}
  const p=group(ctx.scene,'Ei · teaching microscope',1.62,.900,-3.628)
  ctx.exhibit('scope',p)
  shadow(p,0,0,.01,.315,.43,.315)
  eiBody(p,M)
  eiStage(p,M)
  eiObjectives(p,M)
  const head=dyn(g(p,'Folding binocular head',0,282.5,55))
  c(head,M.charcoal,46,5,0,1.5,0,48)
  loft(head,M.carbon,'Prism cover',[
    [2,95,126,22,12],[4,101,136,21,11],[9,101,134,21,12],[17,101,125,21,14],
    [49,99,83,19,24],[55,96,72,17,24],[59,90,62,15,25],
    [62,80,48,14,27],[63,66,33,12,28]
  ])
  // The short central cap is visible above the two eyepieces in the
  // binocular portrait and just below the 377 mm line in the front view.
  const hinge=g(head,'Binocular hinge',0,37.5,53.5)
  hinge.rotation.x=-Math.PI/6
  for(const [m,r,z,d] of [
    [M.black,18,0,12],[M.carbon,16,40,74],
    [M.black,16.3,52,3],[M.charcoal,16.3,80,9]
  ])c(hinge,m,r,d,0,0,z,24).rotation.x=half
  const coating=mat(0x291e1f,.048,.53,{envMapIntensity:.26})
  for(const dir of [-1,1]){
    nikon(head,dir*50.58,14.2,-2.5,dir).scale.multiplyScalar(1.15)
    const tube=g(head,'Eyepiece tube',dir*29,24.03,85)
    loft(tube,M.carbon,'Angled prism shell',[
      [-9,38,28,8,-5],[-4,46,36,9,-3],[1,51,43,9,-2],
      [9,52,47,10,-1],[42,52,47,10,-1],[47,50,45,10,-1]
    ]).rotation.x=half
    tube.rotation.x=-Math.PI/6
    for(const [m,r,z,d] of [
      [M.black,24.3,43,4],[M.carbon,25,48.5,8],[M.black,19.5,63,24],
      [M.carbon,21.5,75,3],[M.rubber,18.5,91,29],
      [M.charcoal,19,105,4],[M.rubber,17,109,5],[M.black,13.2,111.7,1.5],
      [M.lens,10.8,112.28,.6]
    ])c(tube,m,r,d,0,0,z,36).rotation.x=half
    c(tube,M.carbon,18.9,1,0,0,98).rotation.x=half
    for(const a of [-.4,1.695,3.79]){
      const x=Math.cos(a)*22.8,y=Math.sin(a)*22.8
      c(tube,M.black,1.77,1.22,x,y,52.61,12).rotation.x=half
      c(tube,M.edge,.75,.19,x,y,53.27,6).rotation.x=half
    }
    // A convex coated ocular set inside the dark rubber eyecup.
    const ocular=mesh(tube,new T.SphereGeometry(.0103,24,12),coating,'Coated eyepiece')
    ocular.scale.z=.11
    ocular.position.z=.1123
  }
  change(ctx,'scope','Fold the viewing head','Face the aisle',t=>{head.rotation.y=Math.PI*t},.94)
  cable(p,M,[390.3,78,-404],[12,38,-103],1)
  batchInstrument(p)
}

function displayStand(p,M){
  const stand=g(p,'P2425H · pedestal')
  const brushed=mat(0xd5d1cd,.31,.40)
  const edge=mat(0xbab9b8,.27,.54)
  for(const x of [-101,101])for(const z of [-55,73])c(stand,M.black,9,4.2,x,2.1,z)
  // The straight front edge rolls into a shallow arc at the rear.
  const rounding=(x,y,z)=>[x,y,z+22*(x/116)**2*(1-T.MathUtils.smoothstep(z,-89,-20))]
  loft(stand,M.rubber,'Foot underside',[[2.9,224,178,7],[4.8,227,179,8]],rounding)
  loft(stand,edge,'Polished foot rim',[[4.4,228,180,9],[5,231,181.75,9],[6.8,231,181.75,9]],rounding)
  loft(stand,brushed,'Satin foot',[[6.7,231,181.75,9],[10.8,231,181.75,9],[11.5,229,180,10]],rounding)

  const stem=g(stand,'Aluminium riser',0,10.6,-38.5)
  stem.rotation.x=-.078
  const path=new T.Shape()
  path.moveTo(-17.4,0);path.lineTo(17.4,0);path.lineTo(17.4,373)
  path.quadraticCurveTo(17.4,375,15.4,375);path.lineTo(-15.4,375)
  path.quadraticCurveTo(-17.4,375,-17.4,373);path.closePath()
  // The rear photograph shows a wide opening with rounded corners. Only
  // its upper edge sees through to the higher aperture on the front.
  const slot=new T.Path()
  slot.moveTo(-13.1,45.8);slot.lineTo(-13.1,96.1)
  slot.quadraticCurveTo(-13.1,100.1,-9.5,100.6);slot.quadraticCurveTo(0,102.1,9.5,100.6)
  slot.quadraticCurveTo(13.1,100.1,13.1,96.1);slot.lineTo(13.1,45.8)
  slot.quadraticCurveTo(13.1,41.2,9.5,40.7);slot.quadraticCurveTo(0,39.3,-9.5,40.7)
  slot.quadraticCurveTo(-13.1,41.2,-13.1,45.8)
  path.holes.push(slot)
  const body=new T.ExtrudeGeometry(path,{depth:31.2,bevelSegments:5,bevelSize:2.55,bevelThickness:2.55,curveSegments:6})
  body.translate(0,0,-15.6)
  const pos=body.attributes.position,colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    let light=1
    if(Math.abs(x)<14){
      pos.setY(i,y+42.5*T.MathUtils.clamp((z+15.6)/31.2,0,1))
      light=.22+.78*T.MathUtils.smoothstep(Math.abs(z),15.6,18.15)
    }else{
      // Extend the corner radii without changing the outer width or depth.
      pos.setX(i,x-Math.sign(x)*1.1*Math.min(2.55,19.95-Math.abs(x)))
      pos.setZ(i,z-Math.sign(z)*1.1*(18.15-Math.abs(z)))
    }
    colors.push(light,light,light)
  }
  body.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  body.scale(.001,.001,.001);body.computeVertexNormals()
  mesh(stem,body,mat(0xf4eee8,.33,.31,{vertexColors:true}),'Integral cable opening')
  loft(stem,edge,'Stand cap',[[375.9,39.6,36.1,5.1],[377,38.4,35,5],
    [378,35,32,4.7],[378.47,34.06,31.06,4.23]])
  b(stem,M.satin,17.4,133,.78,0,281,18.05,.34)
  b(stem,M.carbon,16,131,.65,0,281,18.55,.29)
  const logo=print(stem,'Dell · silver riser',42,14,0,20,18.25,a=>dell(a,'#252629',false))
  logo.scale.multiplyScalar(.39)
  // The square plate and round pivot are visible with the stand attached
  // (instruments-14). The panel by itself shows an empty recess (-16).
  const shell=panelFinish(M)
  wafer(stand,M.black,'Mounting plate reveal',123.96,123.96,.8,1.4,0,296,-14.96)
  wafer(stand,shell,'Mounting plate',122.58,122.58,.46,1.2,0,296,-15.43)
  c(stand,M.black,25.85,.45,0,296,-15.88,72).rotation.x=half
  c(stand,shell,25.32,.46,0,296,-16.15,72).rotation.x=half
  b(stand,M.charcoal,22.3,26.3,42,0,296,-34,3.8)
  b(stand,M.black,25.2,25.7,5.2,0,296,-18,1.9)
}

function panelFinish(M){
  return M.panelFinish??=mat(0x605a55,.51,.085)
}

// The back bows in two directions. A square mounting recess and the opening
// along the bottom edge interrupt the shell.
function displayBack(p,M){
  const dark=panelFinish(M)
  const recess=mat(0x46413d,.83,.03,{envMapIntensity:.33})
  const vent=mat(0x111318,.65,.06)
  const rear=(x,y)=>{
    const u=Math.min(1,Math.abs(x)/268)
    const v=T.MathUtils.clamp(Math.max(y-358,(234-y)*.47)/91,0,1)
    // The shallow crown rolls away sharply at the last few millimetres
    // on either side of the panel in the underside view (instruments-16).
    const side=u**2.55*(.61+.39*u**19)*T.MathUtils.smoothstep(Math.abs(x),62.15,101)
    const depth=31.25-2.5*T.MathUtils.smoothstep(y,374,449)
    return -15.73+depth*(1-(1-side)*(1-v**2.06))
  }
  // Share the edge vertices and normals between all sections of the shell.
  const span=(a,b,n)=>Array.from({length:n},(_,i)=>a+(b-a)*i/n)
  const xs=[...span(-268,-143,17),...span(-143,-62.15,11),...span(-62.15,62.15,16),
    ...span(62.15,143,11),...span(143,268,17),268]
  const ys=[...span(137,221,12),...span(221,233.85,2),...span(233.85,358.15,18),...span(358.15,449,13),449]
  const pos=[],uv=[],faces=[],indices=[]
  function index(i,j){
    const n=i*xs.length+j
    if(indices[n]!==undefined)return indices[n]
    const x=xs[j],y=ys[i]
    pos.push(...xyz([x,y,rear(x,y)]))
    uv.push((x+268)/536,(y-137)/312)
    return indices[n]=pos.length/3-1
  }
  for(let i=1;i<ys.length;i++)for(let j=1;j<xs.length;j++){
    const u=Math.abs((xs[j]+xs[j-1])/2),v=(ys[i]+ys[i-1])/2
    if((u<143&&v<221)||(u<62.15&&v>233.85&&v<358.15))continue
    const a=index(i-1,j-1),b=index(i,j-1),c=index(i-1,j),d=index(i,j)
    faces.push(a,b,c,c,b,d)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces);geo.computeVertexNormals()
  mesh(p,geo,dark,'Bowed rear shell')
  // Edge channels leave the top and side vent arrays visible in profile.
  const rim=new T.BoxGeometry(.536,.312,.00325,1,45)
  const edge=rim.attributes.position
  for(let i=0;i<edge.count;i++){
    const y=293+1000*edge.getY(i)
    if(edge.getZ(i)<0)edge.setZ(i,mm(rear(268,y)-17.14))
  }
  rim.computeVertexNormals()
  mesh(p,rim,dark,'Rear edge channel').position.set(0,.293,.017115)
  b(p,M.charcoal,535.5,311.7,5.75,0,293,21.12,1.32)
  const slots=[]
  for(let i=0;i<142;i++)slots.push([2.22,.27,3.3,3.72*(i-70.5),448.86,21.67])
  for(const s of [-1,1]){
    for(let i=-42;i<=42;i++)slots.push([.28,2.24,3.06,s*267.76,294.35+i*3.596,21.92,-.17*s])
    // Bottom curvature on each side of the connector opening.
    const underside=new T.BoxGeometry(.125,.0015,.0245,17)
    const vertices=underside.attributes.position
    for(let i=0;i<vertices.count;i++){
      const x=s*205.5+1000*vertices.getX(i)
      if(vertices.getZ(i)<0)vertices.setZ(i,mm(rear(x,137)-4.6))
    }
    underside.computeVertexNormals()
    mesh(p,underside,dark,'Lower shoulder').position.set(...xyz([s*205.5,137.67,4.6]))
    b(p,dark,1.4,84,21.4,s*142.45,179,1.95,.47).rotation.x=-.077
    b(p,M.charcoal,2,70,6,s*141.15,172,10.8).rotation.x=.065
    b(p,M.black,20,1,7.7,s*85.8,136.52,15.26)
    b(p,M.charcoal,15.5,.4,6.6,s*85.8,136.2,15.26)
  }
  // The left and right banks differ where two small openings occupy the edge.
  for(const [x,n] of [[149,4],[174,7],[-239.8,5]]){
    for(let i=0;i<n;i++){
      const a=x+i*3.56,start=rear(a,137)+5.6
      slots.push([1.95,.29,16.75-start,a,136.85,(16.75+start)/2])
    }
  }
  copies(p,'Vent channels',vent,slots)
  // The badge follows the bow, not a floating plane across the back.
  const mark=print(p,'Dell · rear badge',52,52,0,403,0,a=>dell(a,'#e5e5e6',true))
  if(mark.isMesh){
    const badge=new T.PlaneGeometry(.052,.052,2,24)
    mark.geometry=badge;mark.scale.set(1,1,1);mark.rotation.y=Math.PI
    const points=badge.attributes.position
    for(let i=0;i<points.count;i++)
      points.setZ(i,.001*(.20-rear(0,403+points.getY(i)*1000)))
  }
  // These short walls close the square opening. The positions of the two
  // dark rectangular slots follow the underside photograph.
  b(p,recess,124.4,124.4,1.2,0,296,3.8)
  for(const s of [-1,1]){
    b(p,dark,.4,124.3,19.1,s*61.96,296,-6.1)
    b(p,dark,124.3,.4,19.1,0,296+s*61.96,-6.1)
    b(p,vent,14.6,.6,4.6,s*38.1,357.27,-9.24)
    c(p,M.black,3.55,1.3,s*50.5,356.89,-9.04,18)
    c(p,M.seam,2.75,.65,s*50.5,356.03,-9.04,18)
  }
  b(p,M.charcoal,21.6,22.9,4.15,0,244.9,-12.39,.87)
  // Power and navigation buttons sit to the rear of the lower-right bezel.
  for(const [x,r] of [[226,6],[202,8.9]]){
    const y=169.4,d=rear(x,y)
    const button=g(p,'Recessed rear button',x,y,d-.3)
    button.rotation.order='YXZ'
    button.rotation.y=Math.PI-Math.atan((rear(x+1,y)-rear(x-1,y))/2)
    button.rotation.x=Math.atan((rear(x,y-1)-rear(x,y+1))/2)
    for(const [m,rad,z] of [[M.black,r,0],[dark,r-.5,.21],[M.charcoal,r*.64,.56]])
      c(button,m,rad,.51,0,0,z,28).rotation.x=half
    if(x===202)c(button,M.rubber,4.25,2,0,0,1.55,24).rotation.x=half
  }
  c(p,M.black,1.15,.62,236,169.4,rear(236,169.4)-.21,12).rotation.x=half
  // At the connector bar, details face down and stop at the shell.
  b(p,dark,286,15.9,29.3,0,213.1,-.82,1.65)
  b(p,recess,284,71,2.1,0,172,12.5,.92).rotation.x=.069
  b(p,M.carbon,280,2.2,25,0,206.45,.66,.63)
  b(p,dark,280,2.4,2.6,0,137.64,8.1,.35)
  b(p,dark,280,1.3,9.3,0,136.78,13.43)
  const under=g(p,'Connector strip',0,205.32,3.54)
  under.rotation.x=half
  // Viewed from below, local Y on this strip runs towards the front glass.
  // Centers and edge profiles follow the exposed openings in instruments-16.
  const sockets=[[-109.4,0,6,13],[-72.5,0,6,13],[-58.4,0,11.5,12],
    [-33.4,1.65,16.8,8.5,'VGA'],[-3.5,3.3,17.5,7.2,'DP'],
    [19.3,3.3,14.7,6.6,'HDMI'],[68.7,0,24.3,16,'IEC']]
  for(const [x,y,w,h,profile] of sockets){
    function lip(m,name,grow,d,z){
      if(!profile)return wafer(under,m,name,w+grow,h+grow,d,.9+grow*.38,x,y,z)
      const u=(w+grow)/2,v=(h+grow)/2
      const corners=profile==='IEC'
        ? [[-u+5,-v],[u-5,-v],[u,-v+5],[u,v-1],[u-1,v],[-u+1,v],[-u,v-1],[-u,-v+5]]
        : profile==='VGA'
          ? [[-u+1,-v],[u-1,-v],[u,1-v],[u-1.6,v-1],[u-2.6,v],[-u+2.6,v],[-u+1.6,v-1],[-u,1-v]]
          : [[-u,-v],[u,-v],[u,v-2],[u-2,v],...(profile==='DP'?[[-u,v]]:[[-u+2,v],[-u,v-2]])]
      const edge=new T.Shape(corners.map(([a,b])=>new T.Vector2(mm(a),mm(b))))
      const geo=new T.ExtrudeGeometry(edge,{depth:mm(d),bevelEnabled:false})
      mesh(under,geo,m,name).position.set(...xyz([x,y,z-d/2]))
    }
    lip(w>20?M.black:M.edge,'Socket rim',1,.78,.36)
    lip(vent,'Port recess',0,.57,.77)
    if(w===6)b(under,M.blue,1.38,h-2,.66,x+1.18,y,1.11)
    else if(w===11.5)b(under,M.blue,w-5,h-6,.64,x,y+.31,1.15)
    else if(profile==='VGA'){
      lip(M.charcoal,'D-sub face',-1.25,.55,1.05)
      for(const s of [-1,1]){
        c(under,M.reflect,2.25,1.5,x+12*s,y,1,6).rotation.x=half
        c(under,M.black,.94,.33,x+12*s,y,1.71,12).rotation.x=half
      }
      const contacts=[]
      for(let i=0;i<15;i++)contacts.push([.82,.82,.22,x+(i%5-2)*2.1,y+(Math.floor(i/5)-1)*1.62,1.42])
      copies(under,'D-sub insert',M.black,contacts)
    }else if(profile==='IEC'){
      for(const i of [-1,0,1])b(under,M.satin,.86,3,.43,x+i*7,y+(i?1.2:-1.84),1.22)
    }else b(under,M.charcoal,w-3,1.45,.65,x,y-.41,1.15)
  }
  const perforations=[[2.9,6.8,.38,105,0,.25]]
  for(const x of [-102,-98,-94,-90,-86,-82,32,36,40,44,48,52])perforations.push([1.83,19,.38,x,-1.23,.25])
  for(const x of [-16,-12,-8,8,12,16,20,24,28])perforations.push([1.78,5.41,.38,x,-7.76,.25])
  for(let x=-20;x>=-48;x-=4)for(const y of [-10.2,-7.8])perforations.push([1.72,1.61,.38,x,y,.25])
  copies(under,'Rear air slots',vent,perforations)
  c(under,M.black,1.74,.44,0,-10,.25,16).rotation.x=half
  const quick=g(p,'Lower edge ports',-185.85,137,12.3)
  quick.rotation.x=half
  for(const [x,y,w,h] of [[12.55,0,13,6],[-12.55,.8,9,4]]){
    wafer(quick,M.edge,'Small metal rim',w+1,h+1,.5,1.9,x,y,.32)
    wafer(quick,M.black,'Small recess',w,h,.6,1.6,x,y,.54)
    b(quick,x>0?M.blue:M.satin,w-2.1,1.4,.5,x,y,.64)
  }
  const glyph=print(p,'Dell · connector legends',240,9,0,215.05,-15.55,({word,line,ring,dot})=>{
    const col='#0f1115'
    word('~',-68.7,0,6.8,col,800)
    word('HDMI',-19.3,.33,3.28,col,850,true)
    word('DP',4,.33,3.23,col,700)
    line(col,.42,31,-1.3,37,-1.3,37,1.3,31,1.3,31,-1.3)
    for(const x of [58,73,109]){
      line(col,.46,x,1.44,x,-2.66,x-.68,-1.96,x+.68,-1.96,x,-2.66)
      line(col,.42,x-1.6,-.72,x-1.6,.24,x,.89,x+1.6,0,x+1.6,-1.04)
      ring(x,1.89,.52,col,.51);dot(x-1.6,-.78,.41,col);dot(x+1.6,-1.16,.41,col)
    }
  })
  glyph.rotation.y=Math.PI
  // The perforated front rim, indicator and edge strip span the dimensioned panel.
  wafer(p,M.carbon,'Outer display frame',538.64,314.23,9.43,2.8,0,293,28.21)
  b(p,M.black,537.3,312.8,.33,0,293,32.91)
  for(const s of [-1,1])b(p,M.charcoal,1.91,310.85,1.6,s*268.19,293,33.5,.51)
  b(p,M.charcoal,535.3,1.7,1.6,0,449,33.5,.61)
  b(p,M.charcoal,534.6,9,1.3,0,141.93,33.37,.64)
  const led=b(p,glow(0xf4fdfa),1.25,3.1,1.42,224.9,137.85,33.59)
  led.rotation.z=-.42
  led.material.polygonOffset=true
  led.material.polygonOffsetUnits=-1
  b(p,led.material,1.43,.2,3.7,224.9,135.985,30.24).rotation.y=-.25
}

async function monitor(ctx,M){
  const p=group(ctx.scene,'P2425H · sandstone archive',2.635,.900,-1.25,-half)
  ctx.exhibit('screen',p)
  shadow(p,0,0,0,.373,.254,.33)
  displayStand(p,M)
  displayBack(g(p,'P2425H · panel'),M)
  const signal=g(p,'Signal lead')
  flex(signal,M.rubber,[[-351,6,-44],[-291,4,-33],[-172,6,-24],[-128,21,-4],
    [-75,39,-2],[-7,86,-1],[19.3,143,3.8],[19.3,197,6.84]],2.2)
  b(signal,M.rubber,14.8,19.6,9.6,19.3,195.6,6.84,1.1)
  b(signal,M.black,9,10,7,19.3,184.6,6.84,1.2)
  cable(p,M,[550.3,78,-231],[68.7,200,3.54],1,true)

  const display=g(p,'Archive display',0,296,33.3)
  b(display,glow(0x10212e),527.04,296.46,.7,0,0,0)
  b(display,glow(0x203745),119,296.46,.45,204,0,.44)
  const typ={color:'#eef7f9',align:'left',weight:500}
  const trim={color:'#7aedd4',align:'left',weight:700}
  label(display,'OPTICAL ARCHIVE',244,19,-249,126,1,trim)
  label(display,'SANDSTONE',102,14,154,118,1,typ)
  label(display,'Quartz grains',102,13,154,87,1,typ)
  label(display,'Clay matrix',102,13,154,69,1,typ)
  label(display,'One field',102,12,154,-65,1,typ)
  label(display,'Two views',102,12,154,-81,1,typ)
  label(display,'M.C. Rygel   /   CC BY-SA 4.0',271,15,-249,-128,1,typ)
  label(display,'FILE    0110061',101,12,154,-127,1,trim)
  archiveScreen(ctx,display)
  const stored=[['A','sandstone.jpg'],['B','sandstone-pair.jpg']]
  const views=await Promise.all(stored.map(async ([name,file],i)=>{
    const view=dyn(g(display,'Archival view '+name))
    const path=ctx.asset('references/instruments/'+file)
    try{
      const tex=await new T.TextureLoader().loadAsync(path)
      tex.colorSpace=T.SRGBColorSpace
      tex.anisotropy=4
      const im=mesh(view,new T.PlaneGeometry(.292,.219),
        new T.MeshBasicMaterial({map:tex,toneMapped:false}),'M.C. Rygel · CC BY-SA 4.0')
      im.position.set(-.061,0,.001)
      im.receiveShadow=im.castShadow=false
    }catch{
      label(view,'Open the source image in References',281,20,-66,0,1,{color:'#f9ffff'})
    }
    label(view,'VIEW    '+name,85,18,161,9,1,trim)
    b(view,glow(0x7aedd4),i?84:42,2,1,i?203:182,-9,1)
    view.visible=i===0
    return view
  }))
  ctx.action('screen','Compare view B',()=>{
    for(const view of views)view.visible=!view.visible
    return views[0].visible?'Compare view B':'Compare view A'
  })
  batchInstrument(p)
}

export async function build(ctx){
  const M=palette()
  balance(ctx,M)
  centrifuge(ctx,M)
  polarized(ctx)
  microscope(ctx,{...M,carbon:mat(0x29292c,.36,.065),black:mat(0x19191b,.53,.08),
    charcoal:mat(0x343436,.44,.12),rubber:mat(0x212123,.66),seam:mat(0x414145,.42,.1)})
  await monitor(ctx,M)
}
