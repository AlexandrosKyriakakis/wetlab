/**
 * Glassware display. Catalogue sizes are in mm. Each vessel has a closed wall
 * profile including the rolled lip and inner surface. Shoulder curves, markings,
 * fill levels, stock mix and positions are illustrations, not calibrated scales.
 * See references/glass for the drawings and photographs behind these forms.
 */
import * as THREE from 'three'
import {throughGlass} from './transmission.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mat, box, shadow } from './kit.js'

const mm = 0.001
const right = Math.PI / 2
const west = right, east = -right
const TAU = Math.PI * 2
// Codes on the layout are approximate nominal capacities, in mL.
const DIMENSIONS = {
  bottle: { 100:[56,100], 250:[70,138], 500:[86,176], 1000:[101,225] },
  beaker: { 100:[50,72], 250:[70,97], 400:[80,113], 500:[85,118] },
  flask: { 100:[64,105,22], 250:[85,140,30], 500:[105,175,30] },
}

// A thin wall with an analytic approximation to studio/window reflections.
// Keep the glass unbatched so Three can order different bottles back to front.
// No second full-scene transmission pass is needed on any of the four views.
function glassMaterial(color,opacity,roughness=.082,kind='wall') {
  const m=mat(color,roughness,0,{
    transparent:true,opacity,depthWrite:false,envMapIntensity:1.55,
  })
  m.onBeforeCompile=shader=>{
    if(kind==='liquid')shader.fragmentShader='#define MONETA_LIQUID\n'+shader.fragmentShader
    if(kind==='wall'||kind==='amber'){
      // Radius and height along the turned profile, independent of camera
      // distance. Narrow walls and thicker bases bend light differently.
      const profile='varying vec2 glassProfile;\n'
      shader.vertexShader=profile+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n glassProfile=vec2(length(position.xz),position.y);')
      shader.fragmentShader=profile+shader.fragmentShader
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      float cosine = clamp(abs(dot(normal,geometryViewDir)),0.,1.);
      float grazing = 1.-cosine;
      float rim = grazing*grazing;
      vec3 reflected = inverseTransformDirection(reflect(-geometryViewDir,normal), viewMatrix);
      vec3 worldN = inverseTransformDirection(normal,viewMatrix);
      // Narrow panes, ceiling strips, dark mullions and broad soft bounce.
      float window = abs(dot(reflected,vec3(.78935,0.,-.61394)));
      float soft = 1.-smoothstep(.0,.21,window);
      float streak = 1.-smoothstep(.013,.029,window);
      streak += .51*(1.-smoothstep(.002,.012,abs(window-.055)));
      streak += .30*(1.-smoothstep(.008,.045,abs(window-.66)));
      streak *= 1.-smoothstep(.51,.91,abs(reflected.y));
      float overhead = smoothstep(.5,.71,reflected.y)*(1.-smoothstep(.72,.79,reflected.y));
      float beam = abs(dot(reflected,vec3(.249,.0,.9685)));
      overhead *= smoothstep(-.78,-.18,worldN.y)*(.18+.82*(1.-smoothstep(.064,.174,abs(beam-.37))));
      float mullion = smoothstep(.22,.33,window)*(1.-smoothstep(.36,.44,window));
      float bow = smoothstep(.14,.66,abs(worldN.y));
      float contact = bow*(1.-smoothstep(.83,1.,abs(worldN.y)));
      float shade = min(1.,.96*rim+.61*contact+.26*mullion);
      float flash = .83*streak+.50*overhead;
      vec3 spec = totalSpecular*1.10+vec3(.82,.92,1.)*(flash*1.68+.19*soft);
      outgoingLight = totalDiffuse * (1.-.91*shade) + spec*(1.-.76*rim-.16*contact);
      diffuseColor.a = clamp(opacity+.12*grazing+.82*rim+.28*contact+.41*flash+.046*mullion,0.,.97);
      ${kind==='wall' ? `
        // The upright wall stays clear. A steeper turn at a rolled lip
        // or thick base catches light and reveals the rear contour.
        float tilt=abs(worldN.y);
        float fold=smoothstep(.09,.45,fwidth(worldN.y));
        float baseCap=smoothstep(.93,.995,tilt)*(1.-fold);
        float fine=1.-smoothstep(.008,.020,glassProfile.x);
        float thin=fine*(1.-.75*fold);
        float edge=smoothstep(.45,.93,grazing)*(1.-baseCap)*(1.-.43*thin);
        float heel=smoothstep(.37,.78,tilt)*(1.-baseCap)*(1.-.27*thin);
        float foot=(1.-smoothstep(.003,.012,glassProfile.y))*(1.-baseCap);
        float dark=min(1.,.82*edge+.56*heel+.45*baseCap+.26*foot);
        // A side window with finite height. Only the sloped shoulders
        // and small parts of the lip turn its bright pane toward the eye.
        float band=abs(dot(reflected.xz,vec2(.975,.222)));
        float pane=(1.-smoothstep(.041,.116,band))*smoothstep(.02,.15,reflected.y)
          *(1.-smoothstep(.64,.86,reflected.y))*smoothstep(.2,.7,-reflected.z);
        float side=soft*smoothstep(.12,.25,-reflected.y)
          *(1.-smoothstep(.43,.56,-reflected.y))*smoothstep(.24,.72,-reflected.z);
        float ceiling=smoothstep(.72,.94,reflected.y)*(1.-smoothstep(.02,.115,beam));
        float catchLight=smoothstep(.12,.56,max(max(totalSpecular.r,totalSpecular.g),totalSpecular.b));
        float glint=1.04*pane+(.08+.83*fine)*side+.81*overhead+.88*ceiling+.09*streak+.06*soft;
        outgoingLight=totalDiffuse*(1.-.965*dark)+totalSpecular*(1.85-1.79*dark)
          +vec3(.96,.986,1.)*glint;
        diffuseColor.a=min(.986,opacity-.016+.63*edge+.27*heel+.34*baseCap+.28*foot+.035*fold
          +.46*glint+.21*catchLight*(1.-baseCap));
      ` : kind==='amber' ? `
        // The SBGA photo shows a warm translucent centre with a narrow
        // dark perimeter. Retain the reflected room under the pale enamel.
        float foot=1.-smoothstep(.005,.023,glassProfile.y);
        float density=min(1.,.031+1.17*rim+.25*contact+.35*foot);
        float band=abs(dot(reflected.xz,vec2(.975,-.222)));
        float pane=(1.-smoothstep(.044,.108,band))*smoothstep(.16,.45,reflected.y)
          *(1.-smoothstep(.69,.88,reflected.y))*smoothstep(.12,.58,reflected.z);
        outgoingLight=totalDiffuse*mix(vec3(.94,1.17,.27),vec3(.10,.053,.015),density)
          +totalSpecular*(.24-.14*grazing)+vec3(1.,.96,.89)*(.74*pane+.34*overhead);
        diffuseColor.a=min(.992,opacity-.068+.24*grazing+.12*contact+.18*pane+.15*foot);
      ` : kind==='liquid' ? `
        outgoingLight = totalDiffuse*(1.-.61*shade-.17*contact) + .31*spec;
        diffuseColor.a = min(.94,opacity+.29*rim+.37*contact+.13*flash+.07*bow);
      ` : ''}
      #include <opaque_fragment>
    `)
  }
  throughGlass(m,kind)
  m.customProgramCacheKey=()=>'moneta-glass-v5-'+kind
  return m
}

// Glass-17 has a flush rim and a narrow return visible through the wall.
// One shared material isolates the rack from the larger clear vessels.
function emptyTubeGlass(clear) {
  const search=new URLSearchParams(globalThis.location?.search)
  if(search.has('export')&&!search.has('film'))return clear
  const m=clear.clone()
  m.onBeforeCompile=shader=>{
    const profile='varying vec4 tubeProfile;\n'
    shader.vertexShader=profile+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      tubeProfile=vec4((modelMatrix*vec4(position.x,0.,position.z,0.)).xz,position.y,uv.y);
    `)
    shader.fragmentShader=profile+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // The horizontal reflection changes continuously even on the crown
      // of the lip, where the normal of the actual glass turns abruptly.
      vec3 viewRay=inverseTransformDirection(geometryViewDir,viewMatrix);
      vec2 sight=viewRay.xz;
      sight*=inversesqrt(max(.016,dot(sight,sight)));
      vec2 axis=tubeProfile.xy*inversesqrt(max(.000001,dot(tubeProfile.xy,tubeProfile.xy)));
      vec2 ray=reflect(-sight,axis);
      float tubeFront=smoothstep(-.18,.42,dot(sight,axis));
      float across=abs(dot(axis,vec2(sight.y,-sight.x)));
      float pixel=min(.23,fwidth(across));
      float edge=smoothstep(.74,.99,across);
      float inner=1.-smoothstep(.012,.070+pixel*.43,abs(across-.875));
      float foot=1.-smoothstep(.003,.012,tubeProfile.z);
      float low=1.-smoothstep(.041,.106,tubeProfile.z);
      // Rings 7 through 11 bound the mouth. A subpixel falloff on
      // either side avoids drawing a heavy outline as the eye moves.
      float seam=max(7./15.-tubeProfile.w,tubeProfile.w-11./15.);
      float lip=1.-smoothstep(0.,.68*max(.00001,fwidth(tubeProfile.w)),seam);
      float pane=abs(dot(ray,vec2(.88,-.475)));
      float light=(1.-smoothstep(.030,.19+pixel,pane))*smoothstep(.10,.72,-ray.y);
      float bounce=(1.-smoothstep(.045,.23+pixel,abs(ray.x-.36)))*smoothstep(.1,.73,ray.y);
      float lit=smoothstep(-.56,.46,axis.y);
      float lower=smoothstep(.21,.47,viewRay.y);
      float catchLight=(1.04*light+.3*bounce)*(1.-.17*lower)*(1.-.16*low)
        +.14*lip*(1.-smoothstep(.3,.89,abs(ray.y)));
      float dark=min(1.,.72*edge+.27*inner+.46*foot+.77*lip+.57*low+.08*lower);
      vec3 room=totalSpecular/(1.+3.*totalSpecular);
      outgoingLight=totalDiffuse*(.84-.80*dark)+room*(.52-.43*dark)
        +vec3(.92,.97,1.)*(catchLight+(.072+.14*lit*edge)*(1.-.97*low));
      diffuseColor.a=min(.93,opacity-.016+(.28*edge+.10*inner)*(.97-.48*lit)
        +.19*foot+(.24+.41*lower)*lip+.49*catchLight+.17*low*(.77+.56*edge)+.09*lower*edge);
      // The front surface dominates the view through a narrow wall.
      // Supply path length, coverage and attenuation to the same screen copy.
      vec3 tubeOptics=vec3(.0055+.015*across*across,
        (.10+.70*tubeFront)*(.48+.45*smoothstep(.28,.86,across)),1.-.49*low);
      #include <opaque_fragment>
    `)
  }
  throughGlass(m,'tube')
  m.customProgramCacheKey=()=>'moneta-glass-tube-v1'
  return m
}

// Reusable geometries and one enamel atlas also serve the cold cabinet's
// static bottles. No stage-local object or animation state is shared.
const geometries=new Map()
function geo(key,make) {
  if(!geometries.has(key)) geometries.set(key,make())
  return geometries.get(key)
}
function part(parent,name,geometry,material,y=0) {
  const mesh = new THREE.Mesh(geometry,material)
  mesh.name=name
  mesh.position.y=y
  mesh.castShadow = !material.transparent && !material.map
  mesh.receiveShadow = !material.transparent
  parent.add(mesh)
  return mesh
}

function lathe(points, sides = 28, angle = TAU, start = 0) {
  const g = new THREE.LatheGeometry(
    points.map(([r,y]) => new THREE.Vector2(mm*r,mm*y)), sides, start, angle
  )
  // Three emits each meridian in turn. On transparent glass that means
  // back walls can overpaint front walls on alternating halves of a vessel.
  // Paint complete inner rings first, then the outer shell and rolled heel.
  const order = []
  for (let j=points.length-2; j>=0; j--) for (let i=0; i<sides; i++) {
    const a=points.length*i+j, b=a+points.length
    // At a pole the two meridians share a point. Omit the zero-area half.
    if(points[j][0]>0)order.push(a,b,a+1)
    if(points[j+1][0]>0)order.push(b,b+1,a+1)
  }
  g.setIndex(order)
  return g
}

// Two surfaces of the same rolled lip pull outward and slightly down at
// the spout. Welding seam normals removes a false stripe down the centre.
function spout(geometry,height,length,drop,reach) {
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    if(x>=0)continue
    const lobe=THREE.MathUtils.smoothstep(y/mm,height-reach,height-1.6)*Math.exp(-((z/mm)**2)/(length*1.43)**2)
    p.setX(i,x-lobe*mm*length)
    p.setY(i,y-lobe*mm*drop)
  }
  return smoothSeam(geometry)
}

function smoothSeam(geometry) {
  geometry.computeVertexNormals()
  const n=geometry.attributes.normal,count=geometry.parameters.points.length
  const p1=new THREE.Vector3(),p2=new THREE.Vector3()
  for(let i=0;i<count;i++){
    const j=n.count-count+i
    p1.fromBufferAttribute(n,i).add(p2.fromBufferAttribute(n,j)).normalize()
    n.setXYZ(i,p1.x,p1.y,p1.z)
    n.setXYZ(j,p1.x,p1.y,p1.z)
  }
  return geometry
}

// Ribs occupy only the side, leaving the raised skirt, crown and recessed
// injection point smooth. A mipmapped tangent map keeps distant lids stable.
const ribsPerMap=44
function flutedCap() {
  const w=1024,h=64,pixels=new Uint8Array(w*h*4),tint=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const t=(y+.5)/h
    const mask=THREE.MathUtils.smoothstep(t,.238,.253)*(1-THREE.MathUtils.smoothstep(t,.936,.975))
    const phase=TAU*(x+.5)/w*ribsPerMap
    const slope=mask*(.67*Math.sin(phase)+.19*Math.sin(phase*2))
    const i=4*(y*w+x)
    pixels[i]=128+Math.round(127*slope)
    pixels[i+1]=128
    pixels[i+2]=Math.round(128+127*Math.sqrt(1-slope*slope))
    pixels[i+3]=255
    const ao=255*(1-.41*mask*(.5+.5*Math.cos(phase))**2)**(1/2.2)
    tint[i]=tint[i+1]=tint[i+2]=ao
    tint[i+3]=255
  }
  const normalMap=new THREE.DataTexture(pixels,w,h)
  normalMap.wrapS=THREE.RepeatWrapping
  normalMap.generateMipmaps=true
  normalMap.minFilter=THREE.LinearMipmapLinearFilter
  normalMap.magFilter=THREE.LinearFilter
  normalMap.anisotropy=4
  normalMap.needsUpdate=true
  const map=new THREE.DataTexture(tint,w,h)
  map.colorSpace=THREE.SRGBColorSpace
  map.wrapS=THREE.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return mat(0x1247b1,.294,0,{normalMap,map,name:'Cobalt polypropylene'})
}

function capWall(sides,brown,flutes=0) {
  const contour=[
    [22.34,.85],[24.8,.85],[25.17,1.30],[25.12,5.75],[24.9,6.12],
    [24.32,6.12],[24.00,23.33],[23.58,24.45],[22.75,25],
    [19.25,25],[18.88,24.65],[1.2,24.65],[.9,24.46],[0,24.46],
  ]
  // The SBGA photo shows a broader skirt around the same neck.
  if(brown)for(let i=1;i<=10;i++)contour[i][0]+=1.62
  if(flutes){
    contour[5]=[25.67,6.12]
    contour[6]=[25.25,23.33]
    contour[7]=[24.97,24.45]
  }
  const g=lathe(contour,sides)
  const {uv,position}=g.attributes
  // Give the crown and skirt their own narrow, smooth strips on the map.
  // Analytic lathe tangents keep the cap seams continuous in GLB as well.
  const v=[0,.031,.057,.206,.229,.234,.941,.963,.978,.982,.985,.99,.995,1]
  const tangent=new Float32Array(uv.count*4)
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),a=TAU*u,j=i%contour.length
    // On the 250 mL SBGA, the intervals between highlights at the crown
    // suggest about 38 ribs. Phase-match a shallow relief to the shared map.
    if(flutes&&j>=5&&j<=7){
      const depth=(j===7 ? .045 : .13)*(1+Math.cos(flutes*a))
      const r=mm*(contour[j][0]-depth)
      position.setX(i,r*Math.sin(a))
      position.setZ(i,r*Math.cos(a))
    }
    uv.setXY(i,flutes?u*flutes/ribsPerMap:u,v[j])
    tangent[i*4]=Math.cos(a)
    tangent[i*4+2]=-Math.sin(a)
    tangent[i*4+3]=1
  }
  g.setAttribute('tangent',new THREE.BufferAttribute(tangent,4))
  if(flutes){
    smoothSeam(g)
    // Keep the glTF tangent orthogonal to the corrugated wall.
    const t=new THREE.Vector3(),n=new THREE.Vector3()
    for(let i=0;i<uv.count;i++){
      n.fromBufferAttribute(g.attributes.normal,i)
      t.fromArray(tangent,4*i).projectOnPlane(n).normalize().toArray(tangent,4*i)
    }
  }
  return g
}

function inkCanvas(width,height,draw) {
  const c=document.createElement('canvas')
  c.width=width
  c.height=height
  const p=c.getContext('2d')
  p.textBaseline='middle'
  p.fillStyle='#515b61'
  function print(string,x,y,size,weight=600,maxWidth=undefined) {
    p.font=weight+' '+size+'px Arial, sans-serif'
    p.fillText(string,x,y,maxWidth)
  }
  draw(p,print)
  const map=new THREE.CanvasTexture(c)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=8
  return mat(0xffffff,.49,0,{map,alphaTest:.215,alphaToCoverage:true})
}

function panel(p,x,y,w,h,r=8) {
  if(!p.roundRect)return p.fillRect(x,y,w,h)
  p.beginPath()
  p.roundRect(x,y,w,h,r)
  p.fill()
}

// The outlined enamel mark is drawn from the three characters visible on
// BKL3-250-001, EFN3-250-012 and MCH3-100-001, without a raster logo.
function lbg(p,x,y,size,width) {
  p.save?.()
  p.textAlign='center'
  p.font='900 '+size+'px Arial, sans-serif'
  p.strokeStyle=p.fillStyle
  p.lineWidth=.073*size
  p.strokeText?.('LBG',x,y,width)
  p.restore?.()
}

// DWK 14395 clear bottle, glass-01 and glass-25. Values describe the
// printed artwork only. The mesh is not a calibrated volume measure.
function kimble(p,print,size) {
  p.fillStyle='#f8f8f4'
  p.shadowColor='rgba(47,54,60,.75)'
  p.shadowBlur=2.7
  p.textAlign='center'
  const first=size===1000?100:size/5
  const end=size===1000?900:first*4
  // The short 100 mL body has far less wall above the heel than the
  // 1 L body. Correct the print aspect so the hexagon is not squashed.
  const [aspect,a,b]={
    100:[1.53,32,477], 250:[1.2,51,444],
    500:[1,70,423], 1000:[.88,27,467]
  }[size]
  p.save?.()
  p.translate?.(0,256)
  p.scale?.(1,aspect)
  p.translate?.(0,-247)
  print(size+' mL',169,122,49,600,215)
  print('KIMAX®',169,167,28)
  print('KIMBLE',169,197,24)
  p.beginPath?.()
  for(let j=0;j<6;j++)p.lineTo?.(169+76*Math.cos(j*TAU/6),295+70*Math.sin(j*TAU/6))
  p.closePath?.()
  p.fill?.()
  print('NO. 14395',169,380,19,500)
  p.restore?.()
  p.fillRect(327,a,2.4,b-a)
  p.save?.()
  p.translate?.(313,(a+b)/2)
  p.rotate?.(-right)
  print('APPROXIMATE  VOLUMES',0,0,size===1000?11:15,500,304)
  p.restore?.()
  for(let v=first;v<=end;v+=first/2) {
    const y=b-(v-first)*(b-a)/(end-first)
    const major=v%first===0
    p.fillRect(327,y-1.42,major?76:49,2.84)
    if(major)print(v,446,y,26,500,68)
  }
}

// The amber family has the scale on the left and a rounded writing patch
// on the right. No factory-specific trace number is reproduced.
function simax(p,print,size) {
  p.fillStyle='#fff9e9'
  p.textAlign='center'
  const small=size===250
  const step=small?50:100, n=size/step-1
  for(let j=0;j<n;j++){
    const y=small?420-382*j/(n-1):433-352*j/(n-1)
    if(small)p.fillRect(25,y-1.8,117,3.6)
    else p.fillRect(32,y-1.3,108,2.6)
    print(step*(j+1),small?(j?193:201):188,y,small?46:31,500,69)
  }
  print('APPROX.',89,small?399:416,small?19:13,500)
  p.save?.()
  p.translate?.(small?361:365,small?87:146)
  if(small)p.scale?.(1.05,1.14)
  p.strokeStyle=p.fillStyle
  p.lineWidth=2.5
  p.beginPath?.()
  p.arc?.(0,0,24,0,TAU)
  p.stroke?.()
  print('K',1,1,35,800)
  p.beginPath?.()
  p.lineWidth=1.65
  p.moveTo?.(-11,-13)
  p.lineTo?.(12,9)
  p.bezierCurveTo?.(8,13,-4,5,-11,-4)
  p.bezierCurveTo?.(-22,-7,-19,12,-12,11)
  p.bezierCurveTo?.(-8,10,-8,3,-8,1)
  p.stroke?.()
  for(const [text,scale,r,size] of [['SIMAX',.61,42,24],['CZECH REPUBLIC',-.211,-42,10]]){
    for(let i=0;i<text.length;i++){
      p.save?.()
      p.rotate?.((i-(text.length-1)/2)*scale)
      print(text[i],0,-r,size)
      p.restore?.()
    }
  }
  p.restore?.()
  print(size+' ml',small?363:365,small?196:243,small?47:37,600,small?122:141)
  p.globalAlpha=.87
  if(small)panel(p,299,241,132,106,14)
  else panel(p,292,273,146,91,14)
  p.globalAlpha=1
  print('RETRACE CODE',small?362:365,small?371:387,small?19:15,500,133)
}

// Artwork placed on the developed surfaces using the matching photographs
// (glass-08, glass-11, glass-12). The unequal line spacing and endpoints
// follow the actual printed faces. These marks are for visual study only.
function labbox(p,print,size,flask) {
  p.fillStyle='#a0998b'
  p.shadowColor='rgba(54,50,45,.74)'
  p.shadowBlur=1.85
  p.textAlign='center'
  if(flask) {
    const small=size===100
    if(small){
      print('labbox',130,225,37,700,101)
      print('LBG 3.3',130,260,21,500,73)
      panel(p,84,294,87,97,15)
      print('100ml',129,435,56,500,116)
    }else if(size===250){
      lbg(p,146,206,76,129)
      print('250mL',147,316,43,600,117)
      panel(p,91,358,104,76,4)
    }else{
      lbg(p,128,199,64,118)
      print(size+'mL',128,292,38,600,128)
      panel(p,69,330,118,76)
    }
    // Height, left and right ends of the line, centre of the adjacent numeral.
    const marks=small?[[452,203,388,414],[362,211,389,418],[269,219,390,419],[158,231,390,424]]:
      size===250?[[454,268,380,413],[343,273,377,417],[220,277,371,424],[36,284,360,429]]:
      [456,357,244,71].map(y=>[y,263,376,426])
    const stroke=small?6.6:3.8
    const [offset,number,approx]=small?[3,44,21]:size===250?[-3,42,18]:[0,37,15]
    marks.forEach(([y,x,end,label],j)=>{
      p.fillRect(x,y-stroke/2,end-x,stroke)
      print(size*(j+2)/5+(j===3&&!small?'mL':''),label,y+offset,number,500,94)
    })
    print('APPROX.',small?415:425,marks[3][0]+(small?41:30),approx,500)
  }else{
    print(size+'mL',154,105,42,500,130)
    lbg(p,151,202,62,107)
    print('ISO 3819',141,252,23,500)
    panel(p,90,286,159,90,12)
    print('LBG 3.3',141,402,20,500)
    const step=size===400?100:size/5
    p.fillRect(283,28,3.1,415)
    for(let v=step;v<=size;v+=step/2) {
      const y=442-414*(v-step)/(size-step)
      const major=v%step===0
      p.fillRect(284,y-1.6,major?65:46,3.2)
      if(major)print(v,391,y,34,500,63)
    }
    print('APPROX.',392,57,15,500,74)
  }
}

// A single atlas for clear, amber, beakers and flasks keeps the lettering
// on real curved faces, including when a vessel turns away from the visitor.
function makeInk() {
  const positions={}
  const material=inkCanvas(3072,3072,(p,print)=>{
    const rows=['bottle','amber','beaker','flask']
    rows.forEach((kind,row)=>{
      Object.keys(DIMENSIONS[kind==='amber'?'bottle':kind]).forEach((size,col)=>{
        positions[kind+size]=[col,row]
        p.save?.()
        p.translate?.(768*col,768*row)
        p.scale?.(1.5,1.5)
        if(kind==='bottle')kimble(p,print,Number(size))
        else if(kind==='amber')simax(p,print,Number(size))
        else labbox(p,print,Number(size),kind==='flask')
        p.restore?.()
      })
    })
  })
  function decal(kind,size,rBottom,rTop,yLow,yHigh,slices) {
    const sector=2*Math.round(slices*.18)
    const arc=TAU*sector/slices
    // More than one row avoids a diagonal stretch across a tapered label.
    const rows=kind==='flask'?4:1
    const g=lathe(Array.from({length:rows+1},(_,i)=>[
      rBottom+.11+(rTop-rBottom)*i/rows,yLow+(yHigh-yLow)*i/rows
    ]),sector,arc,-arc/2)
    const [col,row]=positions[kind+size]
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(col+uv.getX(i))/4,(3-row+uv.getY(i))/4)
    return g
  }
  material.name='Fired glassware markings'
  material.side=THREE.DoubleSide
  material.transparent=true
  material.forceSinglePass=true
  return {material,decal}
}

let media
function materials(){
  if(!media){
    const clear=glassMaterial(0x859391,.038)
    const amber=glassMaterial(0xd5670d,.789,.078,'amber')
    clear.name='Clear borosilicate'
    amber.name='SIMAX amber'
    const ring=mat(0xe4e7e5,.29,0,{transparent:true,opacity:.63,depthWrite:false})
    media={clear,amber,ring,ink:makeInk(),cap:flutedCap(),plain:mat(0x1247b1,.294)}
  }
  return media
}

// The shelf stock uses a generic folded carton. The labels describe the
// three products in glass-01, glass-02 and glass-05. They do not imitate
// a manufacturer's packaging or add a serial number or invented barcode.
function cartonInk(title,subtitle,code,color,type) {
  return inkCanvas(896,448,(p,print)=>{
    p.fillStyle='#f7f6f1'
    p.fillRect(0,0,896,448)
    p.fillStyle=color
    p.fillRect(0,0,25,448)
    p.fillRect(64,116,764,3)
    print('BOROSILICATE GLASS',65,72,37,600)
    p.fillStyle='#303638'
    print(title,63,198,68,600,542)
    print(subtitle,67,274,49,400,560)
    p.fillStyle='#6d6c65'
    print(code,67,373,40,500)
    p.save()
    p.translate(737,265)
    p.strokeStyle=color
    p.lineWidth=7
    p.lineCap='round'
    p.lineJoin='round'
    p.beginPath()
    if(type===0) {
      for(const x of [-40,40]){
        p.moveTo?.(x-22,-94)
        p.lineTo(x-22,76)
        p.arc?.(x,76,22,Math.PI,0,true)
        p.lineTo(x+22,-94)
        p.closePath()
      }
    }else if(type===1) {
      p.moveTo?.(-54,-61)
      for(const [x,y] of [[-72,-80],[60,-80],[54,-71],[54,74],[48,80],[-48,80],[-54,73]])p.lineTo(x,y)
      p.closePath()
      for(let i=0;i<5;i++){
        p.moveTo?.(3,-46+24*i)
        p.lineTo(i%2?20:30,-46+24*i)
      }
    }else{
      p.moveTo?.(-29,-54)
      for(const [x,y] of [[-29,-72],[29,-72],[29,-54],[54,-24],[54,80],[47,87],[-47,87],[-54,80],[-54,-24]])p.lineTo(x,y)
      p.closePath()
      p.rect?.(-32,-100,64,28)
    }
    p.stroke?.()
    p.restore()
  })
}

function boardStock(){
  // Fine paper grain at the scale of the box, shared on every face.
  const n=384,data=new Uint8Array(n*n*4)
  let seed=217
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const fiber=(seed>>>24)/255
    const tone=223+fiber*27+3*Math.sin(x*TAU/13)
    const i=4*(y*n+x)
    data[i]=data[i+1]=data[i+2]=255*(tone/255)**(1/2.2)
    data[i+3]=255
  }
  const map=new THREE.DataTexture(data,n,n)
  map.colorSpace=THREE.SRGBColorSpace
  map.generateMipmaps=true
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.magFilter=THREE.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return {
    white:mat(0xe4ddca,.87,0,{map}),
    kraft:mat(0xc69b71,.83,0,{map}),
    edge:mat(0x9f8160,.75),foil:mat(0xcabfaa,.31),tan:mat(0xa88059,.38),
  }
}

// Approximate control points traced from the 14395 and SBGA photos
// in glass-01 and glass-21, scaled to the published body envelopes.
// Each row gives the start of the shoulder, mould line and radius there.
const shoulders={
  100:[43.5,57,24.3], 250:[71,86.5,29.3],
  500:[98.5,123.5,30.5], 1000:[136.1,158.6,40],
}

// SBGA-250-010, glass-20 and glass-21. The silhouette has a small ledge
// between two separate shoulder curves and another bead below the cap.
// The inner wall and recessed base are estimates, not a capacity model.
const amber250=[
  [0,1.52],[23,1.14],[28,0],[30.52,.12],[31.79,.65],[33.05,2.52],
  [34.35,5.76],[35,8.15],[35,71],[34.58,74.06],[33.69,77.74],
  [32.13,81],[29.24,84.30],[28.33,85.31],[28.02,86.05],
  [28.16,87.11],[27.91,88.43],[27.13,89.68],[24.13,93.94],
  [22.42,97.32],[21.69,100.53],[21.48,104.91],[21.57,106.34],
  [23.38,107.39],[23.87,108.43],[23.42,109.47],[21.94,110.58],
  [20.65,111.83],[20.65,132.88],[19.95,133.84],[15.65,133.84],
  [15,132.84],[15,104.3],[18.91,101],[19.87,96.86],[22.07,92.79],
  [25.44,87.92],[26.04,84.47],[29.84,79.8],[31.89,75.16],[32.78,71],
  [32.78,9],[31.14,5.47],[27.69,4.23],[0,4.79],
]

// Public to the cabinet display. Static stock gets the same glass, print and
// cap as the selectable exhibits, without a second atlas or moving hardware.
export function makeBottleFactory() {
  const {clear,amber,ring,ink,cap,plain}=materials()
  return function createBottle(size,brown=false,featured=false,movable=false) {
    const [diameter,h]=DIMENSIONS.bottle[size],r=diameter/2
    const bottle=group(null,size+' mL • screw-top bottle')
    const sbga=brown&&size===250
    const sides=featured ? 56 : sbga ? 44 : 28
    const key=(brown?'amber':'bottle')+size+'-'+sides
    const collar=h-31.7, neck=collar-5.3
    const [shoulder,step,edge]=shoulders[size]
    const rise=step-shoulder, span=r-edge
    const bend=neck-.41*(neck-step), arch=20.15+.36*(edge-20.15)
    const material=brown?amber:clear
    const shape=geo(key,()=>lathe(sbga?amber250:[
      [0,1.52],[r-10,1.14],[r-7,0],[r-4.1,.18],[r-1.6,2.4],[r-.4,5.4],[r,10],
      [r,shoulder],[r-.115*span,shoulder+.362*rise],[r-.418*span,shoulder+.687*rise],
      [edge+.58,step-1.61],[edge,step-.58],[edge+.16,step+.62],[edge-.48,step+1.63],
      [arch,bend],[20.41,neck-1.14],[20.15,neck+1.45],[20.15,collar-1.85],
      [22.7,collar-.75],[23.25,collar+.09],[22.4,collar+1.78],[20.65,collar+3.06],
      [20.65,h-5.12],[19.95,h-4.16],[15.65,h-4.16],[15,h-5.16],[15,collar-2],
      [17.22,neck],[arch-2.47,bend],[edge-2.68,step-.32],
      [r-.418*span-2.3,shoulder+.687*rise],[r-2.22,shoulder],[r-2.22,9],
      [r-3.86,5.47],[r-7.31,4.23],[0,4.79],
    ],sides))
    part(bottle,'Borosilicate body',shape,material)
    const decal=geo('enamel'+key,()=>ink.decal(brown?'amber':'bottle',size,r,r,8.15,shoulder-.33,sides))
    part(bottle,'Capacity and writing patch',decal,ink.material)
    const lid=part(bottle,'Fluted screw cap',geo(sbga?'capSBGA250':'cap'+featured+brown,
      ()=>sbga?capWall(114,true,38):capWall(featured?64:32,brown)),cap,(h-25)*mm)
    lid.castShadow=true
    const band=part(bottle,'Pouring ring',geo(sbga?'pourSBGA250':'pour',()=>lathe(sbga?[
      [22.2,2.05],[22.62,2.05],[22.84,2.42],[22.5,2.9],[22.2,2.9],[22.2,2.05],
    ]:[
      [22.2,.44],[23.74,.44],[24.15,1.10],[24.0,2.25],[23.65,2.9],[22.2,2.9],[22.2,.44],
    ],28)),brown?plain:ring,(h-27.3)*mm)
    if(movable) {
      // Retain hidden meshes in the hierarchy. The close-up viewer mirrors
      // their transforms and visibility even if opened during the movement.
      const underside=part(lid,'Inside of cap',geo('lining',()=>lathe([
        [0,21.92],[13.97,21.92],[14.05,20.36],[14.68,20.36],
        [14.68,22.69],[22.27,22.69],[22.27,2.3],[22.34,.85],
      ],40)),plain)
      const thread=geo('thread',()=>{
        const curve=[]
        for(let j=0;j<=96;j++){
          const a=j*TAU/36
          curve.push(new THREE.Vector3(.02075*Math.sin(a),mm*j*.17,.02075*Math.cos(a)))
        }
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve),96,.00136,7)
      })
      const relief=part(bottle,'Thread relief',thread,material,(h-24.65)*mm)
      underside.visible=relief.visible=false
      lid.userData.dynamic=band.userData.dynamic=relief.userData.dynamic=true
    }
    return bottle
  }
}

export async function build(ctx) {
  const root = group(ctx.scene,'Glassware • scale models')
  const {clear,ink}=materials()
  const tubeGlass=emptyTubeGlass(clear)
  const water=glassMaterial(0x9bd4dc,.26,.061,'liquid')
  const tints=[
    water,
    glassMaterial(0x009db3,.53,.066,'liquid'),
    glassMaterial(0xf1a224,.58,.066,'liquid'),
  ]
  const rackColors=[mat(0x1956b8,.33),mat(0xf4f3e7,.42),mat(0xf9bd29,.39)]
  for(const frame of rackColors){
    // Near-field shade in the recesses under a moulded grid. The
    // approximation follows the material and moves with the frame.
    frame.onBeforeCompile=function(shader){
      if(this.defines?.MONETA_OBJECT_VIEW)return
      const decl='varying vec3 nylonLocal;\n'
      shader.vertexShader=decl+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nnylonLocal=position;')
      shader.fragmentShader=decl+shader.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        float well=1.-smoothstep(.014,.070,nylonLocal.y);
        float foot=1.-smoothstep(.002,.017,nylonLocal.y);
        vec2 web=abs(fract((nylonLocal.xz+.010)/.020)-.5);
        float over=1.-smoothstep(.038,.268,min(web.x,web.y));
        float shelter=clamp(.10+well*(.07+.19*over)+.17*foot,0.,.56);
        reflectedLight.indirectDiffuse*=1.-shelter;
        reflectedLight.indirectSpecular*=1.-.76*shelter;
        reflectedLight.directDiffuse*=1.-.34*shelter;
      `)
    }
    frame.customProgramCacheKey=()=>'moneta-nylon-1'
  }

  // A walk-up click addresses the particular object the visitor picked.
  // Guided visits without a hit use the first item in each map.
  const choices = {bottles:new Map(),glass:new Map(),tubes:new Map(),cylinder:new Map()}
  const moving = new Set()
  function gesture(id,item,render) {
    choices[id].set(item,{fraction:0,target:0,render})
  }
  function control(id,label) {
    const items = choices[id]
    ctx.action(id,label,hit=>{
      let item=hit
      while(item && !items.has(item)) item=item.parent
      const state=items.get(item) ?? items.values().next().value
      state.target=1-state.target
      moving.add(state)
    })
  }
  ctx.update(dt=>{
    for (const state of moving) {
      const {fraction,target}=state
      const t=fraction+Math.sign(target-fraction)*Math.min(Math.abs(target-fraction),dt*1.6)
      state.fraction=t
      state.render(t*t*(3-2*t))
      if(t===target) moving.delete(state)
    }
  })

  function exhibit(id,name,x,y,z,yaw) {
    const base=group(root,name,x,y,z,yaw)
    ctx.exhibit(id,base)
    return base
  }

  // Liquid profiles turn inward at the wall. The low point sits exactly
  // at level and the last fraction of a millimetre climbs toward the glass.
  function meniscus(upper,level,depth=1.27) {
    return [[upper,level-.12],[upper-.015,level+depth],
      [upper-.16,level+.54*depth],[upper-.49,level+.23*depth],
      [upper-1.11,level+.065*depth],[upper-2.84,level],[0,level]]
  }
  function fluid(parent,key,material,base,upper,level,foot,slices=48) {
    const volume=geo('water'+key,()=>lathe([
      [0,foot],[base-3.1,foot],[base-1.1,foot+.65],[base,foot+2.42],
      ...meniscus(upper,level),
    ],slices))
    part(parent,'Illustrative water surface',volume,material)
  }

  const makeBottle=makeBottleFactory()
  function bottle(x,y,z,yaw,size,brown=false,featured=false) {
    const bottle=makeBottle(size,brown,featured,true)
    bottle.position.set(x,y,z)
    bottle.rotation.y=yaw
    root.add(bottle)
    ctx.exhibit('bottles',bottle)
    const lid=bottle.getObjectByName('Fluted screw cap')
    const band=bottle.getObjectByName('Pouring ring')
    const relief=bottle.getObjectByName('Thread relief')
    const underside=lid.getObjectByName('Inside of cap')
    const ly=lid.position.y,by=band.position.y
    const spread=DIMENSIONS.bottle[size][0]*.00137
    shadow(bottle,0,0,0,spread,spread,.36)
    bottle.userData.openTravel=.052
    bottle.userData.openOffset=0
    gesture('bottles',bottle,t=>{
      relief.visible=underside.visible=t>0
      bottle.userData.openOffset=bottle.userData.openTravel*t
      lid.position.y=ly+bottle.userData.openOffset
      lid.rotation.y=TAU*t
      band.position.y=by+.0317*t
    })
  }

  function vessel(kind,x,y,z,yaw,size,tint=-1) {
    const flask=kind==='flask'
    const [diameter,h,mouth]=DIMENSIONS[kind][size]
    const r=diameter/2,sides=size===250?64:40
    const stand=exhibit('glass',size+' mL • '+(flask?'Erlenmeyer flask':'low-form beaker'),x,y,z,yaw)
    // The viewer removes the station transform. Turn the glass relative
    // to the station so the motion is visible in both inspection modes.
    const v=group(stand,'Turning vessel')
    // The short 100 mL roll and the wider 250 mL shoulder have different
    // proportions in EFN3-100-001 and EFN3-250-012. Mouth IDs stay 22 and 30.
    const compact=size===100,medium=size===250
    const bore=flask?mouth/2:0
    const n=bore+(compact ? .78 : medium ? 1.05 : 1.75)
    const start=(medium ? .115 : .102)*h,end=.69*h
    const lower=r-(medium ? 2.95 : compact ? .67 : .49)
    const upper=n+(compact ? 1 : medium ? .98 : 0)
    const taper=height=>lower-(lower-upper)*(height-start)/(end-start)
    // Beaker rim and tip share the original 8.05 mm radial overhang.
    const reach=14.15
    const shape=geo(kind+size,()=>flask?lathe([
      [0,1.56],[r-11,.86],[r-8,.08],[r-6.72,0],
      ...(medium?[
        [r-4.56,.19],[r-2.79,.85],[r-1.37,2.17],[r-.39,3.98],[r,6.31],
        [r-.14,8.35],[r-.72,10.35],[r-1.65,12.57],[r-2.43,14.49],
      ]:[[r-4.1,.68],[r-1.65,2.38],[r-.33,4.59],[r,6.31],[r-.09,8.35]]),
      [lower,start],[taper(end-9),end-9],
      ...(compact||medium?[
        [taper(end-1),end-1],[n+.39,end+2.55],[n+.09,end+5.23],[n,end+8],
      ]:[[n+.79,end-4.2],[n+.13,end-.46],[n,end+3.1]]),
      ...(compact?[
        [n,h-4.26],[n+.26,h-3.34],[n+.97,h-2.64],[n+1.52,h-1.67],
        [n+1.46,h-.94],[n+1.04,h-.34],[n+.42,h],[n-.14,h-.06],
        [bore+.14,h-.46],[bore,h-1.14],
      ]:medium?[
        [n,h-5.73],[n+.36,h-5.06],[n+1.64,h-4.13],[n+2.24,h-3.12],
        [n+2.39,h-2.08],[n+1.95,h-.98],[n+1.11,h-.23],[n+.25,h],
        [bore+.46,h-.26],[bore,h-1.26],
      ]:[
        [n,h-8.8],[n+.46,h-7.5],[n+1.39,h-6.45],[n+1.98,h-4.45],
        [n+1.89,h-2.93],[n+1.36,h-1.14],[n+.52,h-.25],[n-.65,h],
        [n-1.31,h-.29],[bore,h-1.37],
      ]),
      ...(compact||medium?[[bore,end+4],[bore+.51,end-.1]]:[[bore,end+2.4],[bore+.51,end-3.2]]),
      [taper(end-9)-1.82,end-9],[lower-1.82,start],[r-1.98,7.53],
      [r-2.38,5.63],[r-4.28,3.83],[r-6.94,3.17],[0,3.64],
    ],sides):spout(lathe([
      [0,1.15],[r-8,.63],[r-5.9,0],[r-4.1,.14],[r-2.1,1.07],[r-.85,2.59],[r,6.02],
      // Both sides of the wall need a fixed ring below the bend. Otherwise
      // the pouring lip displaces the side of the beaker down to its base.
      [r,h-reach],[r,h-6.95],[r+.18,h-4.45],[r+.98,h-3.28],[r+2.21,h-2.05],
      [r+2.53,h-1.12],[r+2.04,h-.39],[r+1.24,h],[r-.19,h-.19],
      [r-1.11,h-1.64],[r-1.58,h-5.05],[r-1.58,h-reach],[r-1.58,6.54],[r-2.06,4.41],
      [r-3.37,3.02],[r-6.78,2.65],[0,3.06],
    ],sides),h,5.52,2.62,reach))
    part(v,'Hollow wall with rolled lip',shape,clear)
    const lo=flask ? .115*h:.138*h,hi=flask ? .539*h:.893*h
    const print=geo('i'+kind+size,()=>ink.decal(kind,size,flask?taper(lo):r,flask?taper(hi):r,lo,hi,sides))
    part(v,'Approximate scale',print,ink.material)
    if(tint>=0) {
      const level=(flask ? .233:.438)*h
      if(flask) {
        part(v,'Water tint',geo('fill'+kind+size,()=>lathe([
          [0,3.82],[r-6.82,3.82],[r-4.63,4.23],[r-2.86,5.94],
          [r-2.39,7.63],[lower-2.09,start],...meniscus(taper(level+1.25)-1.97,level),
        ],sides)),tints[tint])
      } else fluid(v,kind+size,tints[tint],r-2.15,r-1.78,level,3.25,sides)
    }
    shadow(v,0,0,0,diameter*.00131,diameter*.00131,.31)
    v.userData.dynamic=true
    gesture('glass',stand,t=>{v.rotation.y=.62*t})
    return stand
  }

  // MCH3-100-001, glass-04 and glass-14. The enamel extends around the
  // barrel, with shorter single-unit ticks and a numeral at each ten.
  const scaleInk=inkCanvas(768,3072,(p,print)=>{
    p.fillStyle='#a39e93'
    p.shadowColor='rgba(54,48,42,.53)'
    p.shadowBlur=1.15
    p.textAlign='center'
    lbg(p,343,217,198,421)
    print('LBG 3.3',353,349,55,500)
    print('100ml ± 1 ml',329,446,91,500,553)
    print('B    In 20°C',326,553,70,500,459)
    // The full face shows 91 lines between rows 196 and 453 inclusive.
    // Short ticks stop well before the left end of each fifth tick.
    for(let j=10;j<=100;j++){
      const sy=667+(100-j)*24.31
      const start=j%5===0?101:205,end=j%10===0?570:507
      const h=j%10===0?5.8:j%5===0?4.7:3.47
      p.fillRect(start,sy-h/2,end-start,h)
      if(j%10===0)print(j,644,sy,44,500,97)
    }
  })
  scaleInk.side=THREE.DoubleSide
  scaleInk.alphaTest=.14
  scaleInk.transparent=true
  function cylinder(x,y,z,yaw,hero=false) {
    const g=exhibit('cylinder','Graduated cylinder • 100 mL',x,y,z,yaw)
    part(g,'Six-sided base',geo('hex',()=>{
      const plinth=lathe([
        [0,1.32],[27,.61],[32.6,0],[35.8,.66],[36.49,1.46],[36.5,4.06],
        [35.78,4.96],[33.84,5.47],[27.71,5.69],[0,5.69],
      ],6,TAU,right).toNonIndexed()
      plinth.computeVertexNormals()
      const socket=lathe([
        [0,5.65],[27.4,5.65],[25.27,6.5],[19.65,10.18],[17.67,11.86],
        [16.95,12.95],[17.91,13.69],[18.16,14.4],[17.73,15.72],
        [16.38,16.21],[14.5,16.54],[0,16.54],
      ],48).toNonIndexed()
      return mergeGeometries([socket,plinth])
    }),clear)
    const reach=7.5
    part(g,'Cylinder and spout',geo('cylinder',()=>spout(lathe([
      [0,16.51],[14.5,16.51],[14.5,256-reach],[14.5,250.9],[14.63,253.29],
      [15.38,254.62],[15.52,255.32],[14.89,255.95],[14.04,256],
      [13.52,255.73],[13.31,254.61],[13.31,256-reach],[13.31,20.05],[12.68,18.43],[0,17.92],
    ],48),256,4.78,1.22,reach)),clear)
    const sector=28*TAU/48
    part(g,'Graduations • 1 mL',geo('cscale',()=>lathe([[14.56,18.7],[14.56,240.1]],28,sector,-sector/2)),scaleInk)
    shadow(g,0,0,0,.088,.088,.34)
    const level=hero?132:72+Math.abs(Math.round(z*41)%4)*27
    fluid(g,'cylinder'+level,hero?tints[1]:water,13.08,13.13,level,18.34)
    // The amber comparison overlay highlights the centre of the water surface.
    const ring=part(g,'Water line overlay',geo('ringOverlay',()=>lathe([[14.78,-.56],[14.78,.56]],48)),new THREE.MeshBasicMaterial({color:0xfd7025}),level*mm)
    ring.visible=false
    ring.userData.dynamic=true
    gesture('cylinder',g,t=>{
      ring.visible=t>0
      ring.scale.y=t
    })
  }

  // ASTIK'S TTSN-B16, 248 × 127 × 70. All 72 channels remain open.
  // Position codes are on the top surface of the moulded margin.
  const rackNumbers=inkCanvas(1536,64,(p,print)=>{
    p.textAlign='center'
    p.fillStyle='#fcfcf8'
    for(let i=0;i<12;i++)print(i+1,64+128*i,34,41)
  })
  const rackLetters=inkCanvas(768,64,(p,print)=>{
    p.textAlign='center'
    p.fillStyle='#fcfcf8'
    for(let i=0;i<6;i++)print('ABCDEF'[5-i],64+128*i,34,41)
  })
  const darkNumbers=rackNumbers.clone(),darkLetters=rackLetters.clone()
  darkNumbers.color.set(0x224057)
  darkLetters.color.set(0x224057)
  const plateHeight=3.6
  // At this height the 8 mm radius tube touches the two long edges of
  // its slot. The rounded end projects partly into the perforated plate.
  const seat=mm*(plateHeight-8+Math.sqrt(8**2-4**2))

  function rackFrame(){
    const pieces=[]
    const rect=(shape,x,y,w,h,r)=>{
      shape.moveTo(x-w/2+r,y-h/2)
      shape.lineTo(x+w/2-r,y-h/2)
      shape.lineTo(x+w/2,y-h/2+r)
      shape.lineTo(x+w/2,y+h/2-r)
      shape.lineTo(x+w/2-r,y+h/2)
      shape.lineTo(x-w/2+r,y+h/2)
      shape.lineTo(x-w/2,y+h/2-r)
      shape.lineTo(x-w/2,y-h/2+r)
      shape.closePath()
      return shape
    }
    const extrude=(shape,depth)=>new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
    const bottom=rect(new THREE.Shape(),0,0,248,127,1.9)
    for(let row=0;row<6;row++)for(let col=0;col<12;col++){
      bottom.holes.push(rect(new THREE.Path(),(col-5.5)*20,(row-2.5)*20,12.36,8,1.22))
    }
    pieces.push(extrude(bottom,plateHeight).rotateX(-right))
    const beam=(across,x,y,z,w,h,d,r=.31)=>{
      const section=rect(new THREE.Shape(),0,0,w,h,r)
      const g=extrude(section,d).translate(0,0,-d/2)
      if(across)g.rotateY(right)
      pieces.push(g.translate(x,y,z))
    }
    for(const y of [33.78,67.82]){
      for(let j=1;j<12;j++)beam(false,(j-6)*20,y,0,2.13,3.98,119.3)
      for(let j=1;j<6;j++)beam(true,0,y,20*(j-3),2.13,4.04,239.2)
      for(const s of [-1,1]){
        beam(true,0,y,s*60.87,5.25,4.06,247.72,.44)
        beam(false,s*121.33,y+.04,0,5.33,4.03,117,.43)
        beam(false,s*123.35,y+.16,0,1.30,4.04,116.8,.24)
      }
    }
    const block=(x,y,z,w,h,d)=>{
      pieces.push(new THREE.BoxGeometry(w,h,d).toNonIndexed().translate(x,y,z))
    }
    for(const side of [-1,1]){
      // Blank end panels, edge beads and the moulded catches joining the
      // plate to the uprights are visible from either end of the rack.
      beam(false,side*122.01,50.81,0,2.21,30.50,87.24,.44)
      for(const sign of [-1,1]){
        beam(false,side*123.23,50.81+sign*13.85,0,.72,.69,86,.18)
        block(side*123.23,50.81,sign*42.77,.72,27.7,.69)
        for(const half of [40,120]){
          block(side*half,34.41,sign*60.50,3.17,62.76,3.84)
          block(side*half,34.41,sign*61.95,4.24,62.74,.94)
          for(const y of [4.68,36.98,64.64]){
            beam(true,side*half,y,sign*60.50,4.92,2.35,5.05,.47)
          }
        }
      }
    }
    return mergeGeometries(pieces).scale(mm,mm,mm)
  }
  function rack(x,y,z,yaw,style,layout,hero=false) {
    const g=exhibit('tubes','Rack • 12 by 6',x,y,z,yaw)
    part(g,'Moulded nylon grid and slotted foot',geo('rack12x6',rackFrame),rackColors[style])
    const n=part(g,'Column numbers',geo('numbers',()=>new THREE.PlaneGeometry(.24,.00514)),style?darkNumbers:rackNumbers)
    n.rotation.x=-right
    n.position.set(0,.06996,.06089)
    const l=part(g,'Row letters',geo('letters',()=>new THREE.PlaneGeometry(.12,.00512)),style?darkLetters:rackLetters)
    l.rotation.order='YXZ'
    l.rotation.set(-right,-right,0)
    l.position.set(-.12104,.06998,0)
    shadow(g,0,0,0,.342,.185,.34)
    for(let row=0;row<6;row++)for(let col=0;col<12;col++){
      const count=layout[row]||0
      if(col>=count || col===4 || col===8)continue
      const lifted=row===0&&col===1
      const h=lifted||row>2?150:100
      const vessel=group(g,'Glass tube '+('ABCDEF'[row])+(col+1),(col-5.5)*.020,seat,(2.5-row)*.020)
      const sides=lifted?32:20
      const tinted=!lifted&&hero&&col<8&&row===0
      part(vessel,'Rounded glass wall • 16 mm',geo('tube'+h+'-'+sides,()=>lathe([
        [0,0],[2.07,.27],[4,1.0718],[5.66,2.34],[6.93,4],[7.73,5.93],[8,8],
        [8,h-.51],[7.88,h-.12],[7.61,h],[7.27,h-.06],[7,h-.4],
        [7,8],[6.06,4.5],[3.5,1.94],[0,1],
      ],sides)),hero&&!tinted?tubeGlass:clear)
      if(tinted) {
        const surface=34+col*1.35
        part(vessel,'Tinted glass study',geo('tint'+col,()=>lathe([
          [0,1.39],[3.2,2.4],[5.75,4.6],[6.78,8],...meniscus(6.78,surface,.92),
        ],sides)),tints[col<4?1:2])
      }
      if(lifted) {
        vessel.userData.dynamic=true
        gesture('tubes',g,v=>{vessel.position.y=seat+.073*v})
      }
    }
  }

  const cartons=[
    ['Glass tubes','16 × 150 mm','TU02-165-250','#335580'],
    ['Beakers','Low form   /   100 mL','BKL3-100-001','#277264'],
    ['Glass bottles','100 mL   /   GL 45','14395-100','#8d5334'],
  ].map((t,i)=>({name:'Stock cartons · '+t[0],ink:cartonInk(...t,i)}))
  const board=boardStock()
  // An identity group for each printed label and station keeps identical
  // carton faces instanced together without merging unlike stock on a tap.
  const stock={bench:[],island:[]}
  function carton(x,y,z,yaw,type=0,count=1,station='bench') {
    const category=stock[station][type]??=exhibit(station,cartons[type].name)
    const g=group(category,'Borosilicate glass • stock',x,y,z,yaw)
    for(let j=0;j<count;j++){
      const c=group(g,'Stock carton',j%2*.004,j*.128,0,j%2*.019)
      const paper=type===2?board.kraft:board.white
      const tape=type===2?board.tan:board.foil
      box(c,paper,.2,.125,.133,0,.0625,0,.00115)
      box(c,board.edge,.2007,.00081,.1337,0,.10878,0)
      box(c,paper,.202,.01872,.135,0,.11842,0,.00081)
      // The centre fold runs beneath the two strips of packing tape.
      box(c,board.edge,.2009,.00015,.00074,0,.1278,0)
      for(const side of [-1,1]) {
        const tab=box(c,tape,.0204,.00014,.1336,.068*side,.12792,0)
        tab.name='Folded tape'
        for(const z of [-1,1])box(c,tape,.0204,.0182,.00014,.068*side,.11844,.06754*z)
        box(c,board.edge,.00018,.108,.00064,.10005*side,.054,.054)
      }
      const panel=part(c,'Contents',geo('sleeve',()=>new THREE.PlaneGeometry(.136,.068)),cartons[type].ink)
      panel.position.set(-.007+j*.006,.055,.06671)
      panel.rotation.z=.006*Math.sin(x*32+z*13+j)
    }
    shadow(g,0,0,0,.29,.198,.32)
  }

  // Register the four principal stations first. In the aisle each can be
  // inspected with its own local cue, without moving the observer's camera.
  rack(-.489,.9,-1.864,east-.1,0,[8,6,0,4,10,12],true)
  cylinder(-2.33,.9,1.50,west,true)
  vessel('flask',-2.403,.9,1.252,west-.12,250,1)
  vessel('beaker',-2.33,.9,1.377,west+.1,250)
  bottle(-.109,1.41,-2.044,east,500,false,true)
  control('glass','Turn glassware')
  control('bottles','Separate / refit cap')
  control('cylinder','Mark / hide meniscus')
  control('tubes','Lift / lower tube A2')

  // West worktop, ending before the observation-room partition at z=2.106.
  vessel('beaker',-2.32,.9,1.185,west+.24,100)
  vessel('beaker',-2.524,.9,1.317,west-.52,400)
  vessel('flask',-2.525,.9,1.164,west+.09,500)
  vessel('flask',-2.474,.9,1.56,west-.18,100)
  cylinder(-2.464,.9,1.672,west-.38)
  bottle(-2.658,.9,1.633,west-.16,1000,true)
  bottle(-2.66,.9,1.508,west+.19,500)
  rack(-2.37,.9,-2.945,west+.1,1,[3,0,0,0,7,9])
  carton(-2.632,.9,-3.094,west,0)
  bottle(-2.65,.9,-2.745,west-.31,1000)
  bottle(-2.498,.9,-2.717,west+.32,500,true)

  // North return under the windows. The island meets it at z=-3.324.
  cylinder(-1.97,.9,-3.668,.31)
  cylinder(-2.075,.9,-3.622,-.26)
  cylinder(-2.156,.9,-3.711,.86)
  rack(-1.46,.9,-3.592,-.077,2,[2,0,9,10,0,0])
  carton(-1.16,.9,-3.733,.04,1)
  vessel('flask',-1.837,.9,-3.505,.3,250)
  vessel('beaker',-1.779,.9,-3.605,-.1,500,0)
  carton(-.41,.9,-3.698,-.06,2)
  bottle(-.207,.9,-3.588,.2,1000,true)
  bottle(-.05,.9,-3.660,-.08,1000)
  bottle(.082,.9,-3.586,.81,500)
  vessel('flask',.35,.9,-3.705,-.18,500,2)
  vessel('flask',.473,.9,-3.627,.26,250)

  // Island. Space around the instrument remains empty.
  carton(-.259,.9,-2.044,east,0,1,'island')
  cylinder(-.402,.9,-2.310,east-.28)
  vessel('flask',-.507,.9,-2.462,east+.39,500,0)
  vessel('beaker',-.393,.9,-2.604,east-.16,250)
  bottle(-.306,.9,-2.854,east-.22,1000,true)
  bottle(-.298,.9,-2.982,east+.31,1000,true)
  bottle(-.446,.9,-3.002,east,250)
  vessel('beaker',-.493,.9,-2.879,east+.53,400)
  vessel('beaker',.521,.9,-1.781,west+.22,500,1)
  vessel('beaker',.371,.9,-1.831,west-.13,250)
  vessel('flask',.376,.9,-1.964,west-.37,500)
  cylinder(.533,.9,-2.104,west+.2)
  rack(.500,.9,-2.530,west-.15,1,[2,0,0,4,5,7])
  carton(.366,.9,-2.954,west,1,1,'island')
  bottle(.567,.9,-3.124,west-.38,250,true)

  // Each line varies the occupancy, size and direction of the stock. Positive
  // denotes clear and negative amber. Cartons and bottles have explicit spacing.
  function row(x,y,z,sizes,yaw) {
    let edge=z
    sizes.forEach((value,i)=>{
      const size=Math.abs(value)
      const width=DIMENSIONS.bottle[size][0]*mm
      bottle(x+.011*Math.sin(i*12.23+y+z),y,edge+width/2,
        yaw+.27*Math.sin(13.631*i+x+z),size,value<0)
      edge+=width+.018+.008*Math.cos(i*17.69+z)
    })
  }
  row(-.107,1.41,-1.957,[250,-250,100],east)
  row(-.107,1.41,-3.148,[-1000,-1000,500,500],east)
  vessel('flask',-.106,1.41,-2.556,east+.28,250)
  vessel('flask',-.112,1.41,-2.418,east-.09,500)
  carton(-.109,1.79,-3.049,east,1,1,'island')
  carton(-.109,1.79,-2.819,east,0,1,'island')
  row(-.109,1.79,-2.430,[1000,1000,-500,-500],east)
  row(.191,1.41,-3.190,[500,500,500,-250],west)
  carton(.191,1.41,-2.481,west,2,1,'island')
  vessel('beaker',.195,1.41,-2.052,west,500)
  vessel('beaker',.191,1.41,-1.935,west-.37,400)
  vessel('beaker',.189,1.41,-1.814,west+.21,250)
  row(.191,1.79,-3.196,[-1000,-1000,500],west)
  row(.191,1.79,-2.166,[250,250,100],west)

  // Wall shelf extents follow the interpreted suite plan in rooms-14.
  // The shorter west counter ends at the partition. Two stock groups sit
  // on the longer east run between the centrifuge and the sink instead.
  row(-2.772,1.64,-3.187,[1000,1000,-500,-500,250],west)
  carton(-2.777,1.64,-2.50,west,2)
  row(-2.771,1.64,-1.722,[250,250,500,-1000,-1000],west)
  row(-2.769,1.64,-.773,[500,500,500,250],west)
  carton(-2.779,1.64,.535,west,1)
  carton(-2.779,1.64,.771,west,0)
  row(-2.766,1.64,1.185,[1000,-1000,500,500,250,250],west)
  carton(-2.772,2.03,-3.08,west,0,2)
  carton(-2.773,2.03,-2.844,west,1)
  row(-2.77,2.03,-2.14,[-1000,-1000,-1000,1000,500],west)
  carton(-2.77,2.03,-.859,west,2)
  carton(-2.77,2.03,-.617,west,2)
  row(-2.78,2.03,.235,[1000,1000,1000],west)
  carton(-2.774,2.03,1.665,west,0)
  carton(-2.774,2.03,1.905,west,1,2)
  row(2.795,1.73,.610,[-500,-500,250,250],east)
  row(2.777,1.73,-3.07,[-1000,-1000,500,500],east)
  carton(2.779,1.73,-2.256,east,0)
  carton(2.779,1.73,-2.015,east,0)
  row(2.785,1.73,-1.516,[500,500,500,250,100],east)
  row(2.773,1.73,-.462,[-500,-500,-500,1000],east)
  row(2.790,2.10,.720,[500,500,250],east)
  carton(2.777,2.10,-3.041,east,1)
  carton(2.779,2.10,-2.811,east,2,2)
  row(2.785,2.10,-2.33,[1000,1000,500,-500],east)
  carton(2.774,2.10,-1.123,east,0,2)
  row(2.779,2.10,-.356,[500,-500,250,250],east)
}
