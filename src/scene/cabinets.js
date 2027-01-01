import * as THREE from 'three'
import { makeBottleFactory } from './glass.js'
import { caster, socket } from './benches.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mat, box, cyl, rod, text, shadow } from './kit.js'

// External dimensions and shelf counts follow references/cabinets/index.json.
// Locations of seams, hinges and fascia details are scaled from the photographs.
// These are passive exhibits. Only presentation geometry can change state.
const halfPi = Math.PI / 2
const sides = [-1, 1]
// Interpreted equipment symbols in the public suite drawing (rooms-14).
// The drawing supplies the two centres, not the equipment identities.
const wallRow = 3.773
const fridgeX = 1.623
const chamberX = .666

// Fine horizontal machining grain. A shared, low-contrast surface map keeps
// the specular response of the door and its chamber consistent in export.
function brushedFinish() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const ink = c.getContext('2d')
  let seed = 227
  function rand() { seed = (seed*16807)%2147483647; return seed/2147483647 }
  for (let y=0;y<c.height;y++) {
    const level = 234+Math.round(10*rand())
    for (let x=0, step;x<c.width;x+=step) {
      step = 9+Math.floor(rand()*92)
      const shade = level+Math.round(9*rand())
      ink.fillStyle = 'rgb('+shade+','+shade+','+shade+')'
      ink.fillRect(x,y,step,1)
    }
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return mat(0xe2e8ee,.213,.88,{ map, bumpMap:map, bumpScale:.00016, envMapIntensity:1.15 })
}

// The fittings remain fixed to the enamel as each door turns. Paint only
// the local falloff beneath them, leaving cast shadows to the room lights.
// Both doors share this small greyscale map. Coordinates are in millimetres
// from the upper left of each face in cabinets-03 and cabinets-08.
function contactPaint(shell) {
  const c=document.createElement('canvas')
  c.width=c.height=256
  const ink=c.getContext('2d')
  ink.fillStyle='#fff'
  ink.fillRect(0,0,256,256)
  function shade(x,y,rx,ry,opacity) {
    ink.save()
    ink.translate(x,y)
    ink.scale(rx,ry)
    const falloff=ink.createRadialGradient(0,0,0,0,0,1)
    falloff.addColorStop(0,'rgba(0,0,0,'+opacity+')')
    falloff.addColorStop(1,'rgba(0,0,0,0)')
    ink.fillStyle=falloff
    ink.fillRect(-1,-1,2,2)
    ink.restore()
  }
  ink.setTransform(222/558,0,0,240/602,0,0)
  const bevel=ink.createLinearGradient(134,134,157,157)
  bevel.addColorStop(0,'#d7d7d7')
  bevel.addColorStop(.32,'#efefef')
  bevel.addColorStop(.65,'#fafafa')
  bevel.addColorStop(1,'#ffffff')
  ink.fillStyle=bevel
  ink.fillRect(0,0,320,320)
  shade(30,311,39,43,.22)
  shade(37,382,56,118,.125)
  ink.setTransform(22/52,0,0,240/1804,232,0)
  shade(51,657,52,224,.13)
  for(const y of [533,781]) shade(24,y,36,49,.16)
  const paint=shell.clone()
  paint.map=new THREE.CanvasTexture(c)
  paint.map.colorSpace=THREE.SRGBColorSpace
  paint.map.anisotropy=4
  return paint
}

// Redirect just the front face of a rounded box to its strip of the map.
// The box primitive is shared with other objects, so leave its UVs intact.
function shadeFront(panel,x,width) {
  panel.geometry=panel.geometry.clone()
  const uv=panel.geometry.attributes.uv
  for(const {start,count,materialIndex} of panel.geometry.groups) {
    for(let i=start;i<start+count;i++) {
      if(materialIndex===4) uv.setXY(i,(x+width*uv.getX(i))/256,1-240*(1-uv.getY(i))/256)
      else uv.setXY(i,.6,.4)
    }
  }
}

function materials() {
  const glass = mat(0xaecfd6, .064, .41, {
    transparent:true, opacity:.115, depthWrite:false,
    side:THREE.DoubleSide, envMapIntensity:1.4
  })
  glass.forceSinglePass = true
  glass.onBeforeCompile = function(shader) {
    // The live room probe already returns the windows and ceiling panels.
    // Use a polished dielectric here and keep the export and studio finishes.
    if(!this.defines?.MONETA_OBJECT_VIEW){
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <metalnessmap_fragment>', `
          float metalnessFactor=0.;
          roughnessFactor=.045;
        `)
        .replace('#include <opaque_fragment>', `
          // Compose a thin sheet once. The reflected window is a light
          // source, so its brightness must not decide the pane's opacity.
          float grazing=1.-clamp(abs(dot(normal,geometryViewDir)),0.,1.);
          float fresnel=.04+.96*pow(grazing,5.);
          float loss=opacity*(1.+1.4*grazing)*(1.-fresnel);
          float alpha=fresnel+loss;
          vec3 tint=totalDiffuse*loss*mix(vec3(.01,.12,.31),vec3(.19,.72,.94),
            smoothstep(.08,.85,grazing));

          // Reduce the probe's diffuse haze and roll off hot highlights.
          float peak=max(totalSpecular.r,max(totalSpecular.g,totalSpecular.b));
          vec3 reflected=totalSpecular*(2.*peak/((peak+.05)*(1.+2.*peak)));
          #ifdef TONE_MAPPING
            // The direct path maps highlights before blending. Give the
            // reflection more coverage at a lower source radiance.
            float coverage=(1.-alpha)*min(.65,peak);
            reflected+=coverage*vec3(.42,.46,.50);
            alpha+=coverage;
          #endif
          gl_FragColor=vec4((reflected+tint)/alpha,alpha);
        `)
      return
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float grazing = 1. - clamp(abs(dot(normal,geometryViewDir)),0.,1.);
      vec3 reflected = inverseTransformDirection(reflect(-geometryViewDir,normal), viewMatrix);
      vec2 r = reflected.xy / max(.3,abs(reflected.z));
      float strip = 1.-smoothstep(.012,.024,abs(r.y-.34));
      float panel = 1.-smoothstep(.095,.12,abs(mod(r.x+.08,.31)-.155));
      float sheen = strip * panel * (1.-smoothstep(.25,1.05,abs(r.x)));
      outgoingLight += vec3(.70,.86,1.)*sheen;
      diffuseColor.a = opacity + .65*pow(grazing,2.7) + .065*sheen;
      #include <opaque_fragment>
    `)
  }
  glass.customProgramCacheKey = () => 'cabinet-glass-v3'
  const shell=mat(0xedeeef,.34,.075)
  return {
    shell, contact:contactPaint(shell),
    edge: mat(0xd0d8dd, .32, .18),
    seal: mat(0xb9c2c6,.64),
    enamel: mat(0xf7f8f6,.30,.095),
    liner: mat(0xf2f4f4,.39,.05,{emissive:0xa8becd,emissiveIntensity:.24}),
    strip: mat(0xf6fcff,.36,0,{emissive:0xd9f4ff,emissiveIntensity:.48}),
    wire: mat(0xe1e6eb,.23,.68),
    chrome: mat(0xe2e7ec,.167,.925,{envMapIntensity:1.16}),
    brushed: brushedFinish(),
    steel: mat(0xb4bfc6, .34, .7),
    gasket: mat(0x303940, .71),
    slot: mat(0x88969e, .64),
    glassEdge: mat(0x709195, .23, .42),
    glass,
    trim: mat(0x26292d,.34,.14),
    grip: mat(0x3c3b3e,.44,.12),
    screen: mat(0x0d1116,.11,.21),
    lcd: mat(0x42464a,.185,.10),
    key: mat(0x626064,.39,.08),
    red: mat(0xb22122,.325,.075),
    redRim: mat(0x871913,.30,.12),
    ink: mat(0x181519,.64),
    silver: mat(0xc8cacb,.37,.22,{emissive:0xa0aaaf,emissiveIntensity:.32}),
    clip: mat(0x113d95,.3,.085),
    poly: mat(0xc9d2d7,.25,.24,{transparent:true,opacity:.27,depthWrite:false,side:THREE.DoubleSide}),
    lip: mat(0xc3cdd2,.26,.23,{transparent:true,opacity:.70,depthWrite:false}),
    paper: mat(0xf6f5ef,.81)
  }
}

function mesh(parent, material, geometry, x, y, z) {
  const m = new THREE.Mesh(geometry, material)
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = !material.transparent
  parent.add(m)
  return m
}

// Keep the moving hinges independent. Within each rigid part, batch the
// numerous rods, ribs and fasteners so their cost is per finish, not per wire.
function batch(part) {
  const sets = new Map()
  function collect(obj) {
    if (obj.userData.dynamic) return
    // Keep pickable handles and the named comparison-view features intact.
    if (obj.userData.actionIndex != null || obj.userData.landmark) {
      batch(obj)
      return
    }
    if (obj.isMesh && (!obj.material.transparent || obj.userData.mergeShell)) {
      if (!sets.has(obj.material)) sets.set(obj.material, [])
      sets.get(obj.material).push(obj)
    }
    obj.children.forEach(collect)
  }
  part.updateWorldMatrix(true,true)
  const inverse = part.matrixWorld.clone().invert()
  part.children.forEach(collect)
  for (const [material, list] of sets) {
    if (list.length < 2) continue
    const data = list.map(obj => {
      // Preserve the shared vertices on turned parts and on the glassware
      // instead of expanding their normals and UVs for every triangle.
      const copy = obj.geometry.clone()
      if(!copy.index) copy.setIndex(Array.from({length:copy.attributes.position.count},(_,i)=>i))
      return copy.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,obj.matrixWorld))
    })
    const result = mergeGeometries(data)
    data.forEach(item => item.dispose())
    if (!result) continue
    list.forEach(item => item.removeFromParent())
    mesh(part, material, result, 0,0,0).name = part.name + ' · fittings'
  }
  function prune(obj) {
    for (const child of [...obj.children]) {
      if (!child.isGroup || child.userData.dynamic) continue
      prune(child)
      if (!child.children.length) child.removeFromParent()
    }
  }
  prune(part)
}

function outline(w, h, radius) {
  const x = w / 2, y = h / 2, r = radius
  const p = new THREE.Shape()
  p.moveTo(-x + r, -y)
  p.lineTo(x - r, -y)
  p.quadraticCurveTo(x, -y, x, -y + r)
  p.lineTo(x, y - r)
  p.quadraticCurveTo(x, y, x - r, y)
  p.lineTo(-x + r, y)
  p.quadraticCurveTo(-x, y, -x, y - r)
  p.lineTo(-x, -y + r)
  p.quadraticCurveTo(-x, -y, -x + r, -y)
  return p
}

function rim(parent, material, w, h, r, band, y, z, depth) {
  const p = outline(w, h, r)
  p.holes.push(outline(w - 2*band, h - 2*band, Math.max(.001, r - band)))
  const shape = new THREE.ExtrudeGeometry(p, {depth, bevelEnabled:false, curveSegments:5})
  return mesh(parent, material, shape, 0, y, z)
}

function pane(parent, M, w, h, r, y, z) {
  const sheet = mesh(parent, M.glass, new THREE.ShapeGeometry(outline(w, h, r)), 0, y, z)
  sheet.renderOrder = 2
  rim(parent, M.glassEdge, w, h, r, .002, y, z - .002, .004)
}

function disc(parent,material,r,d,x,y,z,n=20) {
  const m=cyl(parent,material,r,d,x,y,z,n)
  m.rotation.x=halfPi
  return m
}

function flat(parent,material,w,h,r,x,y,z) {
  return mesh(parent,material,new THREE.ShapeGeometry(outline(w,h,r),3),x,y,z)
}

// The marks in cabinets-03, 05 and 08 have very different weights and
// proportions. Build their small printed outlines independently of OS fonts.
function maker(parent,material,name,w,h,x,y,z) {
  const bold = name==='LIEBHERR'
  const widths = bold ? [12,7,12,17,17,12,18,18] : [20,4,22,22,19,22]
  const gap = bold ? 2 : 7
  const span = widths.reduce((a,b)=>a+b) + gap*(widths.length-1) + (bold?0:24)
  const shapes=[]
  function path(coords,left,width) {
    const points=[]
    for(let i=0;i<coords.length;i+=2)
      points.push(new THREE.Vector2(w*((left+width*coords[i])/span-.5),h*(.5-coords[i+1])))
    return new THREE.Shape(points)
  }
  if(!bold) {
    for(const [a,b] of [[0,0],[8,.38],[0,.76]])
      shapes.push(path([0,b-.15,1,b+.12,0,b+.39],a,8.5))
  }
  let left=bold ? 0 : 24
  const bar=bold ? .30 : .16
  for(let i=0;i<name.length;i++) {
    const width=widths[i]
    const stem=(bold?7:3.3)/width
    const p=points=>path(points,left,width)
    let glyph
    switch(name[i]) {
      case 'L':glyph=p([0,0,stem,0,stem,.72,1,.72,1,1,0,1]);break
      case 'I':glyph=p([0,0,1,0,1,1,0,1]);break
      case 'E':glyph=p([0,0,1,0,1,bar*.84,stem,bar*.84,stem,.5-bar*.39,.83,.5-bar*.39,.83,.5+bar*.39,stem,.5+bar*.39,stem,1-bar*.84,1,1-bar*.84,1,1,0,1]);break
      case 'H':glyph=p([0,0,stem,0,stem,.37,1-stem,.37,1-stem,0,1,0,1,1,1-stem,1,1-stem,.63,stem,.63,stem,1,0,1]);break
      case 'B':
        glyph=p([0,0,.79,0,.9,.025,.97,.10,.98,.30,.96,.40,.86,.48,.96,.55,1,.65,1,.80,.96,.91,.87,.98,.76,1,0,1])
        for(const y of [.5*bar+.038,.54+bar*.10]){
          const end=bold ? .60 : .84, bottom=y+(bold ? .18 : .26)
          glyph.holes.push(p([stem,y,end-.05,y,end,y+.054,end,bottom-.04,end-.05,bottom,stem,bottom]))
        }
        break
      case 'R':
        glyph=p([0,0,.75,0,.89,.036,.95,.12,.97,.28,.96,.43,.90,.53,.77,.60,1,1,
          bold ? .56 : .79,1,.40,.62,stem,.62,stem,1,0,1])
        glyph.holes.push(p([stem,.17,bold ? .53 : .77,.17,bold ? .57 : .81,.21,
          bold ? .57 : .81,.38,bold ? .53 : .77,.42,stem,.42]))
        break
      case 'N':glyph=p([0,0,.10,0,1-stem,.72,1-stem,0,1,0,1,1,.9,1,stem,.29,stem,1,0,1]);break
      case 'D':
        glyph=p([0,0,.53,0,.72,.03,.87,.10,.95,.22,1,.38,1,.62,.94,.8,.82,.92,.62,1,0,1])
        glyph.holes.push(p([stem,.16,.50,.16,.67,.18,.79,.27,.83,.41,.83,.58,.77,.73,.68,.81,.50,.84,stem,.84]))
    }
    shapes.push(glyph)
    left+=width+gap
  }
  mesh(parent,material,new THREE.ShapeGeometry(shapes),x,y,z).name=name
}

function bolt(parent, M, x, y, z, r=.004) {
  disc(parent,M.steel,r*1.12,.001,x,y,z-.0005,12)
  disc(parent,M.chrome,r,.0018,x,y,z,12)
  for(const angle of [.48,.48+halfPi])
    box(parent,M.trim,1.21*r,.23*r,.0004,x,y,z+.00093).rotation.z=angle
}

// Hollow cabinet with a shallow front jamb and independent inner lining.
function housing(parent, M, liner, w, base, top, rear, front, clearW, clearH, insideY, clearD) {
  // Preserve the published clear dimensions after adding 2 mm liner faces.
  const insideW = clearW + .004, insideH = clearH + .004, insideD = clearD + .002
  const side = (w - insideW) / 2
  const bottom = insideY - insideH / 2
  const upper = insideY + insideH / 2
  const mid = (rear + front) / 2
  const back = front - insideD
  for (const sign of sides) {
    box(parent, M.shell, side, top-base, front-rear, sign*(w-side)/2, (top+base)/2, mid, .002)
    box(parent, liner, .002, insideH, insideD-.002, sign*(insideW/2-.001), insideY, (front+back)/2)
    box(parent, liner, insideW-.004, .002, insideD-.002, 0, insideY+sign*(insideH/2-.001), (front+back)/2)
  }
  box(parent, M.shell, insideW, bottom-base, front-rear, 0, (base+bottom)/2, mid, .0015)
  box(parent, M.shell, insideW, top-upper, front-rear, 0, (top+upper)/2, mid, .0015)
  box(parent, M.shell, insideW, insideH, back-rear, 0, insideY, (rear+back)/2)
  box(parent, liner, insideW-.004, insideH-.004, .002, 0, insideY, back+.001)
}

function rack(parent, material, w, d, y, z, count,guard=false) {
  const shelf = group(parent, 'Wire shelf', 0, y, z)
  const half = w/2 - .003
  for (const sign of sides) {
    rod(shelf, material, .003, [sign*half,-.006,-d/2], [sign*half,-.006,d/2])
    rod(shelf, material, .0028, [-half+.010,.0026,sign*(d/2-.003)], [half-.010,.0026,sign*(d/2-.003)])
  }
  for (const cross of [-1,0,1])
    rod(shelf, material, .003, [-half, -.006, cross*d/2], [half, -.006, cross*d/2])
  for (let n=0; n<count; n++) {
    const x = (n/(count-1)-.5)*(w-.039)
    rod(shelf, material, .0015, [x,-.0015,-d/2], [x,-.0015,d/2], 7)
  }
  if(guard) {
    const u=w/2-.034, v=-d/2+.006
    const curve=new THREE.CurvePath()
    const V=(x,h)=>new THREE.Vector3(x,h,v)
    curve.add(new THREE.LineCurve3(V(-u,-.002),V(-u,.028)))
    curve.add(new THREE.QuadraticBezierCurve3(V(-u,.028),V(-u,.035),V(-u+.007,.035)))
    curve.add(new THREE.LineCurve3(V(-u+.007,.035),V(u-.007,.035)))
    curve.add(new THREE.QuadraticBezierCurve3(V(u-.007,.035),V(u,.035),V(u,.028)))
    curve.add(new THREE.LineCurve3(V(u,.028),V(u,-.002)))
    mesh(shelf,material,new THREE.TubeGeometry(curve,48,.00155,6,false),0,0,0)
  }
}

// Fixed, empty display props. Share precisely the same glass envelopes,
// printed patches and closures as the glassware exhibit (glass-01 and 20).
function storageProps(parent, M, levels) {
  const makeBottle = makeBottleFactory()
  function bottle(x,y,z,small=false,turn=0) {
    const b = makeBottle(small ? 250 : 500,small)
    b.position.set(x,y,z)
    b.rotation.y=turn
    parent.add(b)
  }
  // The approximate external dimensions of the 3 L clear general-storage
  // box include both blue handles. Shape details estimated from cabinets-14.
  function bin(x,y,z,code) {
    const c = group(parent, 'Closed storage box '+code, x,y,z)
    c.userData.landmark = true
    const plastic=(material,w,h,d,x,y,z,r=0)=>{
      const part=box(c,material,w,h,d,x,y,z,r)
      part.userData.mergeShell=true
    }
    plastic(M.poly,.153,.127,.201,0,.074,0,.004)
    plastic(M.lip,.180,.006,.226,0,.139,0,.002)
    plastic(M.poly,.178,.009,.224,0,.148,0,.002)
    plastic(M.lip,.180,.005,.226,0,.154,0,.001)
    for (const s of sides) {
      // Raised corners and reinforcing webs continue below the base.
      for (const b of sides) {
        plastic(M.lip,.028,.012,.030,s*.073,.006,b*.097,.001)
        for(const offset of [0,.025]) {
          plastic(M.lip,.002,.131,.026,s*(.085-offset),.075,b*.098)
          plastic(M.lip,.026,.131,.002,s*.073,.075,b*(.110-offset))
        }
        plastic(M.lip,.002,.131,.010,s*.086,.075,b*.093)
        plastic(M.lip,.012,.131,.002,s*.067,.075,b*.110)
      }
      for(const depth of [-.051,0,.051])
        plastic(M.lip,.012,.127,.002,s*.081,.074,depth)
      plastic(M.lip,.003,.004,.216,s*.082,.158,0)
      plastic(M.lip,.161,.004,.003,0,.158,s*.106)
      const latch=group(c,'Arched lid clip',0,0,s*.118,s<0?Math.PI:0)
      const profile=new THREE.Shape()
      profile.moveTo(-.061,.110)
      profile.quadraticCurveTo(-.068,.114,-.065,.124)
      profile.bezierCurveTo(-.058,.151,.058,.151,.065,.124)
      profile.quadraticCurveTo(.068,.114,.061,.110)
      profile.lineTo(.052,.109)
      profile.lineTo(.051,.119)
      profile.bezierCurveTo(.040,.133,-.040,.133,-.051,.119)
      profile.lineTo(-.052,.109)
      profile.closePath()
      const arch=new THREE.ExtrudeGeometry(profile,{depth:.006,bevelSize:.0007,bevelThickness:.0007,bevelSegments:1,curveSegments:7})
      mesh(latch,M.clip,arch,0,0,-.003)
      for (const a of sides) {
        box(latch,M.clip,.005,.015,.006,a*.056,.105,0,.001)
        box(latch,M.clip,.015,.006,.006,a*.060,.096,0,.001)
        disc(latch,M.clip,.009,.010,a*.057,.118,-.002,16)
        disc(latch,M.lip,.004,.001,a*.057,.118,.004,12).userData.mergeShell=true
      }
    }
    // Removable, readable shelf addresses only. There are no lot numbers.
    box(c,M.paper,.079,.034,.0007,0,.061,.101,.0003)
    text(c,code,.055,.025,0,.061,.1018,{color:'#21303c',size:1.04,weight:700})
  }
  bin(-.098, levels[0], .087, 'C1')
  bin( .098, levels[0], .087, 'C2')
  for (const z of [.049,.157])
    for (const x of [-.157,-.052,.053]) bottle(x,levels[1],z,false,x*1.6)
  bin(.098, levels[2], .092, 'B1')
  for (const x of [-.16,-.079,.002,.083,.164]) bottle(x,levels[3],.153,true,x*2)
  for (const x of [-.08,0,.08]) bottle(x,levels[3],.048,true,.13)
  bin(-.098, levels[4], .096, 'A1')
  bottle(.077,levels[4],.143)
  bottle(.171,levels[4],.143,false,-.19)
}

function coldLining(root,M) {
  // Centre trim, stamped returns and the lock recess above the opening.
  const header=group(root,'Upper jamb',0,1.837,.255)
  box(header,M.screen,.326,.047,.005,0,0,.0025,.001)
  maker(header,M.silver,'LIEBHERR',.045,.006,0,-.011,.0052)
  box(header,M.seal,.044,.038,.001,-.214,0,.0006,.0004)
  box(header,M.liner,.032,.031,.001,-.214,0,.0013,.0004)
  box(header,M.steel,.002,.033,.004,-.218,0,.003)
  box(header,M.seal,.547,.0013,.0006,0,-.050,.0004)
  rim(root,M.shell,.515,1.678,.035,.021,.932,.255,.002)
  rim(root,M.liner,.477,1.650,.027,.009,.932,.255,.004)
  for(const s of sides) {
    // Moulded shelf guides along both sides, with rounded exposed ends.
    for(let k=0;k<36;k++) {
      const y=.4175+k*.032
      const guide=cyl(root,M.liner,.0055,.384,s*.223,y,.044,8)
      guide.scale.x=.008
      guide.rotation.x=halfPi
    }
    box(root,M.edge,.012,1.320,.009,s*.226,.944,.244,.001)
    box(root,M.strip,.005,1.314,.003,s*.225,.944,.249,.001)
    box(root,M.edge,.003,1.147,.008,s*.215,.981,-.163)
  }
  // The seven horizontal rows and the ventilated top cover are visible
  // behind the shelves in the straight-on manufacturer photograph.
  for(const y of [.628,.669,.711,.984,1.027,1.258,1.297]) {
    for(let col=0;col<6;col++){
      const x=(col-2.5)*.059
      box(root,M.slot,.044,.0095,.001,x,y,-.1675)
      box(root,M.seal,.043,.0058,.001,x,y-.0014,-.1669)
    }
  }
  disc(root,M.slot,.0027,.001,-.172,1.522,-.1675,12)
  box(root,M.liner,.457,.182,.119,0,1.661,-.105,.007)
  for(const s of sides) {
    const panel=group(root,'Ribbed cover',s*.122,1.661,-.046)
    rim(panel,M.edge,.159,.178,.003,.001,0,0,.001)
    for(let j=-11;j<=11;j++)
      cyl(panel,M.liner,.0019,.173,j*.0067,0,.0015,7)
    for(const y of [1.603,1.712])
      disc(root,M.slot,.002,.002,s*.222,y,-.045,10)
  }
  box(root,M.liner,.082,.179,.005,0,1.661,-.044,.001)
  maker(root,M.seal,'LIEBHERR',.066,.009,0,1.719,-.0412)
  // Formed lower plinth and the small raised escutcheon on its face.
  box(root,M.liner,.454,.249,.165,0,.244,-.082,.014)
  for(let i=-13;i<=13;i++) {
    cyl(root,M.liner,.0022,.184,i*.0145,.232,.001,7)
    cyl(root,M.liner,.0022,.195,i*.0145,.112,.119,7).rotation.x=halfPi
  }
  box(root,M.liner,.078,.117,.020,0,.313,.010,.003)
  box(root,M.seal,.030,.068,.001,0,.305,.020,.0004)
  box(root,M.liner,.028,.061,.009,0,.307,.025,.003)
  rod(root,M.edge,.003,[-.021,.375,.010],[.015,.375,.010])
  for(const x of [-.017,-.01,.010]) box(root,M.liner,.002,.009,.008,x,.375,.010,.0007)
}

// The front plates in cabinets-03 and 05 have recessed, ringed heads.
// The oblong seats and the small opening below one head distinguish the
// exposed hinge plate from the pale cover at the opposite end.
function coldHardware(root,M) {
  const pad=new THREE.LatheGeometry([
    [.010,.001],[.012,.002],[.012,.004],[.010,.005],[.004,.005]
  ].map(p=>new THREE.Vector2(...p)),16)
  function head(parent,x,y) {
    disc(parent,M.slot,.0054,.0012,x,y,.0265,16)
    disc(parent,M.chrome,.0044,.001,x,y,.0276,16)
    disc(parent,M.steel,.0022,.0004,x,y,.0282,12)
    disc(parent,M.trim,.00165,.0003,x,y,.02845,6)
  }
  for(const s of sides) {
    for (const z of [-.26,.213]) {
      cyl(root,M.trim,.010,.001,s*.239,.0005,z,16)
      mesh(root,M.chrome,pad,s*.239,0,z)
      cyl(root,M.chrome,.0045,.014,s*.239,.010,z,16)
      cyl(root,M.steel,.0058,.004,s*.239,.015,z,6)
    }
    const a=group(root,'Plinth fixing',s*.262,.037,.255)
    if(s>0) box(a,M.brushed,.066,.040,.026,0,0,.013,.0035)
    else {
      const cover=new THREE.Shape()
      cover.moveTo(-.032,-.019)
      cover.lineTo(.032,-.019)
      cover.lineTo(.030,.019)
      cover.lineTo(-.030,.019)
      cover.closePath()
      const shell=new THREE.ExtrudeGeometry(cover,{
        depth:.024,bevelSize:.001,bevelThickness:.001,bevelSegments:1
      })
      mesh(a,M.shell,shell,0,0,.001)
    }
    for(const q of sides) {
      if(s>0) {
        for(const y of [-.009,.003]) {
          flat(a,M.slot,.015,.010,.005,q*.021,y,.0262)
          flat(a,M.steel,.012,.007,.0035,q*.021,y,.0264)
        }
      }
      head(a,q*.021,.003)
    }
    if(s>0) {
      head(a,0,-.009)
      disc(a,M.trim,.002,.0005,-.021,-.009,.0267,12)
      box(a,M.chrome,.066,.005,.066,0,.016,.034,.001)
      cyl(a,M.steel,.011,.004,.010,.020,.051)
    } else {
      flat(a,M.seal,.009,.0065,.0008,0,-.016,.0262)
      box(a,M.enamel,.0075,.006,.003,0,-.016,.027,.0004)
    }
  }
  // Folded upper hinge cover. Two small spacers are visible beside the
  // spindle. The lower spindle ends at the plate, clear of the screw heads.
  const cap=new THREE.Shape()
  cap.moveTo(.190,1.864)
  cap.lineTo(.297,1.864)
  cap.lineTo(.297,1.882)
  cap.quadraticCurveTo(.297,1.884,.295,1.884)
  cap.lineTo(.287,1.879)
  cap.lineTo(.200,1.879)
  cap.lineTo(.192,1.884)
  cap.quadraticCurveTo(.190,1.884,.190,1.882)
  cap.closePath()
  mesh(root,M.shell,new THREE.ExtrudeGeometry(cap,{depth:.055,bevelEnabled:false,curveSegments:3}),0,0,.264)
  box(root,M.shell,.066,.013,.078,.253,1.8705,.226,.0015)
  box(root,M.edge,.066,.002,.072,.253,1.863,.226,.0008)
  for(const x of [.229,.254]) cyl(root,M.steel,.0045,.002,x,1.863,.306,12)
  cyl(root,M.chrome,.009,.023,.272,1.8665,.306)
  cyl(root,M.chrome,.009,.008,.272,.0545,.306)
}

function coldFace(door,M) {
  // Rear of door, including the recess and lock catch in cabinets-06.
  rim(door,M.seal,.561,1.737,.015,.018,.928,.258,.011)
  for(const w of [.558,.554,.550,.546])
    rim(door,M.shell,w,w+1.176,.010,.0014,.928,.256,.003)
  rim(door,M.edge,.504,1.656,.008,.009,.932,.266,.054)
  rim(door,M.steel,.494,1.645,.005,.003,.932,.302,.008)
  box(door,M.edge,.235,.034,.001,0,1.830,.268)
  box(door,M.shell,.214,.031,.002,0,1.830,.267)
  for(const s of sides)
    box(door,M.liner,.018,.034,.004,s*.114,1.830,.266,.001)
  box(door,M.chrome,.018,.036,.007,-.210,1.841,.265,.0015)
  disc(door,M.steel,.008,.010,-.210,1.835,.262)
  disc(door,M.trim,.003,.001,-.210,1.835,.2568)
  // Widths measured in the straight photo. The vertical stiles have their
  // own small corner rolls while the upper rail remains almost flush.
  for(const s of sides) {
    const face=box(door,s<0?M.contact:M.shell,.052,1.804,.058,s*.272,.96,.298,.0025)
    if(s<0) shadeFront(face,232,22)
  }
  box(door,M.shell,.492,.053,.058,0,.0845,.298,.0007)
  box(door,M.shell,.492,.109,.058,0,1.8075,.298,.0007)
  pane(door,M,.49,1.642,.005,.932,.306)

  const pull=group(door,'Enamel pull',-.247,1.205,.327)
  pull.userData.actionIndex=0
  // The two brackets attach to the outside edge, then turn in towards
  // the glass. They leave the space immediately behind the grip clear.
  for(const dy of [-.124,.124]) {
    // A folded return hugs the side of the door. Its short joint is
    // exposed at the heel of each bracket in the reverse view (06).
    box(door,M.shell,.0016,.035,.068,-.2971,1.205+dy,.293)
    box(pull,M.edge,.0003,.032,.00065,-.05055,dy,.031)
    for(const s of sides)
      box(pull,M.edge,.0003,.00065,.011,-.05055,dy+s*.0157,.0255)
    const arm=new THREE.Shape()
    arm.moveTo(-.0498,0)
    arm.lineTo(-.033,0)
    arm.lineTo(-.033,-.020)
    arm.lineTo(.001,-.026)
    arm.lineTo(.001,-.039)
    arm.lineTo(-.033,-.039)
    arm.lineTo(-.0498,-.034)
    arm.closePath()
    const bracket=new THREE.ExtrudeGeometry(arm,{depth:.035,bevelSize:.0007,bevelThickness:.0007,bevelSegments:1})
    mesh(pull,M.enamel,bracket,0,dy-.0175,0).rotation.x=-halfPi
  }
  box(pull,M.enamel,.029,.345,.020,0,0,.035,.002)

  // Detachable face trim separate from the nominal front plane for the
  // dimension audit. Dashes stand in for the inactive display.
  const trim=group(door,'Liebherr trim',0,0,.327)
  trim.userData.landmark=true
  box(trim,M.trim,.101,.101,.002,0,1.808,.001,.0008)
  flat(trim,M.lcd,.030,.030,.001,0,1.808,.0022)
  maker(trim,M.silver,'LIEBHERR',.066,.0085,0,1.842,.0023)
  text(trim,'— —',.021,.010,0,1.808,.0026,{color:'#c7ced1',weight:500})
  for(const s of sides) {
    for(const sign of sides)
      rod(trim,M.silver,.00028,[s*.030,1.808,.00245],[s*.025,1.808+sign*.0038,.00245],6)
    disc(trim,s<0 ? M.slot : M.steel,s<0 ? .0131 : .0145,.0016,s*.2095,1.8322,.0009,32)
    disc(trim,s<0 ? M.chrome : M.shell,s<0 ? .0118 : .0139,.0006,s*.2095,1.8322,.0019,32)
  }
  // The key surround has two concentric returns and a bright central bar.
  disc(trim,M.lcd,.0078,.0006,-.2095,1.8322,.0022)
  disc(trim,M.chrome,.0072,.0006,-.2095,1.8322,.0025)
  disc(trim,M.lcd,.0031,.0004,-.2095,1.8322,.0029)
  flat(trim,M.trim,.0026,.0086,.0007,-.2095,1.8322,.00315)
  flat(trim,M.chrome,.00135,.0076,.0005,-.2095,1.8322,.0033)
  mesh(trim,M.silver,new THREE.TorusGeometry(.0039,.00025,5,21,Math.PI*1.82),0,1.781,.0024).rotation.z=.90
  rod(trim,M.silver,.00026,[-.0021,1.782,.0025],[0,1.780,.0025],6)
  rod(trim,M.silver,.00026,[0,1.780,.0025],[.0036,1.784,.0025],6)
  text(trim,'S    C    I    E    N    T    I    F    I    C',.068,.0058,0,1.769,.0025,{color:'#c5c6c6',size:.88,weight:400})
}

function fridge(scene, M) {
  const root = group(scene, 'Liebherr SRFvg 4011 · glass-front refrigerator', fridgeX, 0, wallRow, Math.PI)
  shadow(root,0,0,0,.855,.94,.46)
  // The model-specific catalogue gives 597 × 654 × 1,884 mm. For the pull
  // only, use the 45 mm projection in the family guide (§4.2). That guide
  // differs by 10 mm on body depth, so the catalogue governs the housing.
  // https://assets-cdn.liebherr.com/assets/api/00bf7cf3-f728-49e0-aa74-8b1e46f8dce2/Original/#page=8
  housing(root,M,M.liner,.597,.017,1.862,-.327,.255,.460,1.642,.932,.423)
  coldLining(root,M)
  coldHardware(root,M)
  const levels=[.432,.688,.944,1.200,1.456]
  for(const y of levels) rack(root,M.enamel,.446,.379,y,.045,40,true)
  storageProps(root,M,levels)
  const hinge=group(root,'Right hinge · refrigerator',.272,0,.306)
  hinge.userData.dynamic=true
  const door=group(hinge,'Insulated door',-.272,0,-.306)
  door.userData.landmark=true
  coldFace(door,M)
  return {root, hinge}
}

function fascia(door, M) {
  // Upper red panel with rounded corners, proportions from cabinets-08.
  const fascia=group(door,'Control fascia · display only',-.278,.619,.2825)
  fascia.userData.landmark=true
  function triangle(material,depth,offset,bevel) {
    const p=new THREE.Shape()
    // The moulding rolls into the diagonal with two tangent circular ends.
    p.moveTo(.0063,-.0013)
    p.lineTo(.2445,-.0013)
    p.absarc(.2445,-.0083,.007,halfPi,-Math.PI/4,true)
    p.absarc(.0083,-.2445,.007,-Math.PI/4,-Math.PI,true)
    p.absarc(.0063,-.0063,.005,Math.PI,halfPi,true)
    const shape=new THREE.ExtrudeGeometry(p,{
      depth,curveSegments:4,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2
    })
    mesh(fascia,material,shape,0,0,offset)
  }
  triangle(M.redRim,.003,.0007,.0006)
  triangle(M.red,.022,.005,.0015)
  maker(fascia,M.ink,'BINDER',.087,.009,.056,-.012,.0288)
  box(fascia,M.trim,.0715,.0375,.002,.0605,-.051,.029,.0008)
  flat(fascia,M.screen,.0698,.0358,.001,.0605,-.051,.0301)
  text(fascia,'— —',.028,.012,.078,-.045,.0304,{color:'#bec4c9',weight:500})
  const controls=group(fascia,'Key row',.030,-.091,.029)
  const keyFace=new THREE.ExtrudeGeometry(outline(.0097,.0097,.0014),{
    depth:.00065,curveSegments:2,bevelThickness:.00024,bevelSize:.00038,bevelSegments:1
  })
  for(let i=0;i<5;i++) {
    const x=i*.0148
    box(controls,M.trim,.011,.011,.0014,x,0,0,.0006)
    mesh(controls,M.key,keyFace,x,0,.0007)
    if(i===2)
      text(controls,'OK',.009,.006,x,0,.0019,{size:.88,weight:600,color:'#ededec'})
    else if(i===4) {
      mesh(controls,M.silver,new THREE.TorusGeometry(.0029,.00045,5,18,Math.PI*1.68),x,0,.0019).rotation.z=2.07
      rod(controls,M.silver,.00042,[x,.0036,.0019],[x,.0002,.0019],6)
    } else {
      text(controls,['▲','▼','','↵'][i],.01,.0098,x,0,.0019,{size:.98,weight:600,color:'#ededec'})
    }
  }
  // Slim cover in the inclined lower edge of the moulded panel.
  const cover=group(fascia,'Fascia edge',.105,-.159,.015)
  cover.rotation.z=Math.PI/4
  box(cover,M.redRim,.090,.0025,.018,0,0,0,.001)
  box(cover,M.trim,.074,.001,.005,0,-.0012,0,.0004)
  box(cover,M.red,.086,.001,.014,0,-.0015,-.001,.0004)
  box(cover,M.redRim,.007,.006,.008,.040,.002,.011,.0007)
}

// The pull is tapered in width and raked away from the enamel at its toe.
// The silhouette is taken from the front and side views, cabinets-08 and 11.
function warmPull(door,M) {
  const grip=group(door,'Charcoal outer pull',-.251,.256,.2825)
  grip.userData.actionIndex=0
  // Width, height, rear and front at each cross section in millimetres.
  // The continuous casting rolls back into a short fixing at the top.
  box(grip,M.trim,.021,.036,.006,0,.056,.003,.002)
  const sections=[
    [0,-80,40,40],[9,-79.8,35,45],[16,-78,33,48],[21,-76,31,49],
    [24,-73,30,50],[25,-70,29,50],[27,-49,28,49.5],[30,-14,26,49],
    [31,25,24,48],[31,32,22,47],[31,36,14,47],[31,41,4,47],
    [31,43,0,47],[32,65,0,46],[31,69,0,45],[29,72,0,44],
    [26,75,1,43],[22,77,2,41],[17,79,6,38],[10,79.8,10,35],[0,80,22,22]
  ]
  // Keep the lathe seam on the rear. The short, darker toe and long grip
  // share a section so their rings meet with no open edge between them.
  function moulding(material,rows) {
    const profile=new THREE.LatheGeometry(rows.map(([w,y])=>new THREE.Vector2(w/2000,y/1000)),24,Math.PI)
    const pos=profile.attributes.position
    for(let i=0;i<pos.count;i++) {
      const [w,,rear,front]=rows[i%rows.length]
      pos.setZ(i,(rear+front)/2000+(w?pos.getZ(i)*(front-rear)/w:0))
    }
    profile.computeVertexNormals()
    mesh(grip,material,profile,0,0,0)
  }
  moulding(M.trim,sections.slice(0,6))
  moulding(M.grip,sections.slice(5))
}

// A freestanding trolley based on the 900 mm datum and steel sections in
// casework-11, 110 mm castors in casework-04, and the square in rooms-14.
// Shelf positions and joinery are illustrative. This stays separate from the
// BD 56 so the object viewer measures just the instrument and its fittings.
function trolley(scene, M) {
  const root = group(scene,'Mobile instrument pedestal',chamberX,0,wallRow,Math.PI)
  shadow(root,0,0,0,.98,.98,.44)
  const frame = mat(0xd0d5d6,.39,.16)
  const laminate = mat(0xe4e4de,.37,.04)
  const rim = mat(0x353c42,.45,.15)
  const wheel = {satin:M.steel,pale:frame,tyre:mat(0x42494d,.71),hub:M.edge,templates:new Map()}
  const corner = new THREE.Shape()
  corner.moveTo(0,0)
  corner.lineTo(.077,0)
  corner.lineTo(.077,-.011)
  corner.lineTo(.011,-.077)
  corner.lineTo(0,-.077)
  corner.closePath()
  const brace = new THREE.ExtrudeGeometry(corner,{depth:.004,bevelEnabled:false})
  for (const a of sides) for (const b of sides) {
    const x = .300*a, z = .297*b
    const yaw=a*(b>0 ? .57 : 1.04)
    caster(root,wheel,x,z,yaw)
    shadow(root,x+.019*Math.sin(yaw),0,z+.019*Math.cos(yaw),.139,.152,.49)
    // Uprights, reinforcing brackets and recessed mounting fasteners.
    box(root,frame,.067,.013,.069,x,.1165,z,.002)
    for (const d of sides) {
      cyl(root,M.steel,.005,.0015,x+d*.024,.1235,z,12)
      cyl(root,M.chrome,.0036,.003,x+d*.024,.125,z,6)
    }
    box(root,frame,.030,.687,.060,x,.4665,z,.002)
    mesh(root,frame,brace,a*.285,.810,b*.309).rotation.y=a>0?Math.PI:0
    mesh(root,frame,brace,a*.301,.810,b*.267).rotation.y=b*halfPi
    if (b>0) for (const y of [.205,.507,.785]) {
      disc(root,M.edge,.007,.002,x,y,.327,16)
      bolt(root,M,x,y,.329)
    }
  }
  for (const sign of sides) {
    box(root,frame,.030,.060,.654,sign*.300,.840,0,.002)
    box(root,frame,.570,.060,.030,0,.840,sign*.312,.002)
    box(root,frame,.030,.060,.534,sign*.300,.153,0,.002)
  }
  // Two folded enamel shelves with rounded returns and shallow front lips.
  for (const y of [.181,.502]) {
    box(root,frame,.570,.022,.654,0,y,0,.002)
    box(root,M.shell,.566,.003,.648,0,y+.0125,0,.001)
    for (const sign of sides) {
      box(root,frame,.566,.013,.004,0,y+.017,sign*.324,.001)
      box(root,frame,.004,.026,.646,sign*.282,y+.024,0,.001)
      box(root,frame,.014,.024,.536,sign*.288,y-.020,0,.001)
    }
  }
  // Matching graphite laminate edge, independent of the instrument feet.
  box(root,frame,.748,.013,.748,0,.8765,0,.001)
  box(root,rim,.750,.014,.750,0,.890,0,.001)
  box(root,laminate,.750,.003,.750,0,.8985,0,.001)
  return root
}

function chamberLining(root,M) {
  housing(root,M,M.brushed,.56,.021,.625,-.2825,.19,.36,.42,.323,.38)
  const foot=new THREE.LatheGeometry([
    [0,0],[.020,0],[.023,.0007],[.0247,.0025],[.025,.0045],
    [.025,.018],[.024,.020],[.021,.021],[0,.021]
  ].map(p=>new THREE.Vector2(...p)),24)
  for(const s of sides) {
    for(const z of [-.229,.183]) {
      mesh(root,M.trim,foot,s*.246,0,z)
      cyl(root,M.grip,.0253,.0130,s*.246,.012,z,24)
    }
    const jamb=group(root,'Latch plate',-.251,.323+s*.241,.195)
    box(jamb,M.trim,.045,.059,.006,0,0,.003,.0025)
    flat(jamb,M.steel,.020,.004,.002,-.006,s*.006,.0063)
    for(const dx of [-.014,0])
      for(const dy of sides) bolt(jamb,M,dx,dy*.018,.007,.0048)
    // Paired stamped uprights and the rails for the two chrome racks.
    for(const end of [-.144,.148]) {
      const rail=group(root,'Rack upright',.177*s,.323,end)
      box(rail,M.wire,.005,.396,.023,0,0,0,.001)
      box(rail,M.chrome,.012,.396,.003,-s*.005,0,.010)
      for(const y of [-.180,-.108,-.036,.036,.108,.180]) {
        flat(rail,M.slot,.005,.013,.002,-s*.006,y,.0117)
        box(rail,M.brushed,.015,.006,.020,-s*.006,y-.012,0,.001)
        box(rail,M.steel,.002,.013,.018,-s*.012,y-.008,0,.0007)
      }
      for(const y of [-.170,.170]) bolt(rail,M,-s*.005,y,.0125,.0035)
    }
    for(const y of [.215,.287]) {
      box(root,M.chrome,.014,.003,.330,s*.168,y-.0105,.007,.001)
      box(root,M.steel,.003,.014,.330,s*.174,y-.005,.007,.001)
    }
  }
  for(const y of [.215,.287]) rack(root,M.chrome,.334,.325,y,.007,28)
  for(const s of [-1,0,1]) {
    const w=s===0 ? .032 : .021
    flat(root,M.chrome,w+.004,.012,.006,0,.475+s*.012,-.1888)
    flat(root,M.trim,w,.009,.0045,0,.475+s*.012,-.1886)
  }
  // Returns on the stainless interior and a rounded black double gasket.
  for(const s of sides) {
    box(root,M.steel,.353,.003,.345,0,.323+s*.2065,.0085,.0012)
    box(root,M.chrome,.352,.004,.009,0,.323+s*.204,.175,.001)
  }
  rim(root,M.shell,.558,.602,.004,.078,.323,.190,.005)
  rim(root,M.brushed,.407,.467,.039,.023,.323,.19,.006)
  rim(root,M.chrome,.375,.435,.015,.006,.323,.196,.001)
  rim(root,M.trim,.433,.487,.060,.014,.323,.195,.005)
  rim(root,M.gasket,.428,.482,.057,.006,.323,.200,.003)
  rim(root,M.trim,.417,.471,.051,.003,.323,.200,.003)
}

function warmHinges(root,M) {
  const hardware=group(root,'BINDER hinges')
  hardware.userData.landmark=true
  for(const sign of sides) {
    const y=.323+sign*.245
    box(hardware,M.steel,.026,.046,.006,.262,y,.197,.001)
    box(hardware,M.brushed,.007,.034,.082,.277,y+.009,.237,.001).rotation.x=-.228
    // A slim exposed sleeve runs down the right edge in the front view.
    for(const a of sides) {
      bolt(hardware,M,.255,y+a*.014,.201,.0038)
      cyl(hardware,M.steel,.0048,.004,.277,y+.018+a*.017,.278,16).scale.z=.003
    }
    cyl(hardware,M.trim,.005,.032,.277,y+.018,.278,20).scale.z=.003
    const v=.323+sign*.160
    box(root,M.steel,.025,.041,.005,.205,v,.198,.001)
    for(const s of sides) {
      cyl(root,M.chrome,.0053,.008,.198,v+s*.025,.205,16)
      bolt(root,M,.213,v+s*.014,.201,.0032)
    }
  }
}

function innerPane(root,M) {
  const inner=group(root,'Glass door hinge',.198,0,.205)
  inner.userData.dynamic=true
  const glass=group(inner,'Glass inner door',-.198,0,-.205)
  glass.userData.landmark=true
  pane(glass,M,.400,.448,.027,.323,.205)
  for(const sign of sides) {
    const y=.323+sign*.160
    box(glass,M.steel,.040,.048,.004,.176,y,.203,.001)
    box(glass,M.shell,.047,.048,.008,.178,y,.209,.002)
    cyl(glass,M.chrome,.006,.042,.198,y,.205,20)
    bolt(glass,M,.174,y,.214,.0032)
  }
  const latch=group(glass,'Glass door latch',-.182,.323,.205)
  latch.userData.actionIndex=0
  box(latch,M.trim,.024,.089,.009,0,0,.003,.003)
  box(latch,M.grip,.038,.055,.005,.009,0,.009,.0018)
  for(const s of sides) {
    disc(latch,M.gasket,.004,.001,-.002,s*.034,.0076,12)
    disc(latch,M.steel,.002,.001,-.002,s*.034,.0081,10)
  }
  box(latch,M.trim,.008,.046,.0045,.024,0,.0103,.002)
  return inner
}

// Reproduce the clipped corners, stamped ribs and thin bright returns of
// the brushed metal liner as seen when the insulated door is open.
function doorLiner(door,M) {
  const inner=group(door,'Pressed metal liner',0,.323,.2275,Math.PI)
  const plate=new THREE.Shape()
  const corners=[[-.230,-.212],[-.208,-.250],[.208,-.250],[.230,-.212],
    [.230,.212],[.208,.250],[-.208,.250],[-.230,.212]]
  corners.forEach(([x,y],i)=>i ? plate.lineTo(x,y) : plate.moveTo(x,y))
  plate.closePath()
  const blank=new THREE.ExtrudeGeometry(plate,{depth:.0025,bevelThickness:.001,bevelSize:.001,bevelSegments:1})
  // Extruded faces share world units. Fit the brush grain to the whole face.
  const uv=blank.attributes.uv
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*2+.5,uv.getY(i)*2+.5)
  mesh(inner,M.brushed,blank,0,0,.001)
  for(const s of sides) {
    box(inner,M.chrome,.406,.007,.002,0,.244*s,.005,.0008)
    box(inner,M.steel,.406,.003,.001,0,.248*s,.005,.0004)
    for(const y of [-.213,0,.213]) bolt(inner,M,s*.220,y,.005,.0032)
    for(const y of [-.195,.195])
      box(inner,M.chrome,.012,.012,.002,s*.213,y,.005,.0007)
    // Paired slots across the top and the small returns at the latch edge.
    for(let i=0;i<4;i++) {
      const x=(i-1.5)*.084
      flat(inner,M.steel,.067,.0068,.0008,x,.261+s*.0053,.0002)
      flat(inner,M.trim,.066,.0058,.0006,x,.261+s*.0053,.0004)
    }
    flat(inner,M.trim,.014,.008,.001,.242,s*.253,.0274)
    flat(inner,M.steel,.009,.005,.0009,.244,s*.253,.02765)
    bolt(inner,M,.242,s*.217,.0276,.0032)
    bolt(inner,M,.242,s*.020,.0276,.0032)
  }
  // Five broad round-ended pressings alternate with six smaller creases.
  const shoulder=outline(.368,.014,.007)
  const emboss=new THREE.ExtrudeGeometry(shoulder,{
    depth:.0008,curveSegments:4,bevelSize:.0044,bevelThickness:.0024,bevelSegments:3
  })
  for(let i=-2;i<=2;i++)
    mesh(inner,M.brushed,emboss,0,i*.068,.0056)
  for(let i=-2.5;i<=2.5;i++)
    box(inner,M.steel,.303,.004,.003,0,i*.068,.005,.0014)
}

function incubator(scene, M) {
  const root=group(scene,'BINDER BD 56 · benchtop cabinet',chamberX,.9,wallRow,Math.PI)
  shadow(root,0,0,0,.723,.707,.46)
  // 560 × 565 × 625 mm net housing, excluding the handle and fittings.
  chamberLining(root,M)
  warmHinges(root,M)
  const inner=innerPane(root,M)
  const hinge=group(root,'Outer door hinge',.277,0,.278)
  hinge.userData.dynamic=true
  const door=group(hinge,'Insulated outer door',-.277,0,-.278)
  door.userData.landmark=true
  shadeFront(box(door,M.contact,.558,.602,.055,0,.323,.255,.0035),0,222)
  // Form the deep outer returns and keep the two rows of slots exposed.
  rim(door,M.shell,.556,.600,.004,.021,.323,.201,.027)
  rim(door,M.edge,.527,.570,.005,.009,.323,.198,.003)
  for(const s of sides)
    box(door,M.shell,.035,.561,.027,.241*s,.323,.214,.0015)
  doorLiner(door,M)
  fascia(door,M)
  warmPull(door,M)
  // Cosmetic lead in the rear gap, clear of the wheeled stand. The wall
  // accessory is independent of the product view and its measured bounds.
  const plate=group(scene,'Wall outlet behind instrument stand',.511,.600,4.2985,Math.PI)
  socket(plate,0,0,0)
  box(plate,M.trim,.042,.044,.026,-.0397,-.006,.0205,.005)
  cyl(plate,M.gasket,.006,.020,-.0397,-.035,.023,12)
  for(let i=0;i<4;i++) cyl(plate,M.trim,.0068-i*.0005,.002,-.0397,-.034-i*.004,.023,12)
  batch(plate)
  const cable = new THREE.CatmullRomCurve3([
    [.11,.082,-.279], [.115,.074,-.302], [.14,.025,-.34],
    [.148,.005,-.377], [.148,-.032,-.396], [.146,-.17,-.401],
    [.174,-.420,-.445], [.158,-.464,-.474], [.131,-.430,-.498],
    [.122,-.343,-.5025]
  ].map(p => new THREE.Vector3(...p)))
  const lead = mesh(root,M.trim,new THREE.TubeGeometry(cable,40,.0038,8,false),0,0,0)
  lead.name = 'Power lead'
  lead.userData.dynamic = true
  return {root, hinge, inner, plate}
}

// Approximate the moving edges with a row of narrow walking obstacles.
// Coordinates are recomputed only while a hinge is actually moving.
function doorBlocks(rects, pivot, bands) {
  pivot.updateWorldMatrix(true, false)
  if (pivot.rotation.y === 0) return
  const m = pivot.matrixWorld.elements
  // Split each panel along its long axis so the diagonal sweep stays close
  // to the physical door, with separate bounds for the projecting pulls.
  for (const [left,right,rear,front] of bands) {
    const count=Math.ceil((right-left)/.060)
    const dx=(right-left)/(2*count), dz=(front-rear)/2
    const halfX=Math.abs(dx*m[0])+Math.abs(dz*m[8])
    const halfZ=Math.abs(dx*m[2])+Math.abs(dz*m[10])
    const z=(front+rear)/2
    for (let n=0;n<count;n++) {
      const x=left+(2*n+1)*dx
      const cx=x*m[0]+z*m[8]+m[12], cz=x*m[2]+z*m[10]+m[14]
      rects.push([cx-halfX,cz-halfZ,cx+halfX,cz+halfZ])
    }
  }
}

export async function build(ctx) {
  const surface = materials()
  const cold = fridge(ctx.scene,surface)
  const warm = incubator(ctx.scene,surface)
  const stand = trolley(ctx.scene,surface)
  for (const part of [cold.root, cold.hinge, warm.root, warm.hinge, warm.inner, stand]) batch(part)
  ctx.exhibit('fridge',cold.root)
  ctx.exhibit('incubator',warm.root)
  ctx.exhibit('incubator',stand)
  // Keep the wall plate selectable separately from the movable cabinet.
  ctx.exhibit('bench',warm.plate)

  let obstacles=[]
  ctx.dynamicBlocks(() => obstacles)
  function syncBlocks() {
    obstacles = []
    doorBlocks(obstacles,cold.hinge,[[-.570,.026,-.050,.026],[-.570,-.503,.019,.066]])
    doorBlocks(obstacles,warm.hinge,[[-.556,.002,-.080,.005],[-.557,-.297,.003,.037],[-.545,-.511,.002,.056]])
    doorBlocks(obstacles,warm.inner,[[-.398,.006,-.006,.016]])
  }

  // Clicks run along one reversible path per cabinet. A drag stops only
  // its own cabinet and leaves the next click aimed at the next full stop.
  function doors(id,seconds,commands,parts) {
    let pose=0, target=0
    const values=parts.map(()=>0)
    const label=()=>commands[Math.floor(target)]
    function rotate(index,t) {
      values[index]=t
      const {object,travel}=parts[index]
      object.rotation.y=t*travel
    }
    ctx.action(id,commands[0],()=>{
      target=(Math.floor(target)+1)%commands.length
      return label()
    })
    parts.forEach(({key,label:title,object,travel},index)=>{
      // Only the exposed panel can move. Both are available at the point
      // where the outer door is fully open and the inner door is shut.
      const enabled=()=> (index===0 || values[index-1]===1) &&
        (index===parts.length-1 || values[index+1]===0)
      ctx.grip?.(key,{
        id,label:title,object,kind:'hinge',axis:'y',travel,enabled,
        read:()=>values[index],
        set(t) {
          if(!Number.isFinite(t)) return label()
          t=THREE.MathUtils.clamp(t,0,1)
          // Invert smoothstep only for the animation clock. Keep the
          // physical angle exact, including both ends and partial stops.
          const phase=t===0 || t===1 ? t : .5+Math.sin(Math.asin(2*t-1)/3)
          pose=target=index+phase
          // The gesture controller checks enabled(). A replay can arrive
          // before the earlier click, so restore its prerequisite pose too.
          for(let i=0;i<parts.length;i++) if(i!==index) rotate(i,i<index?1:0)
          rotate(index,t)
          syncBlocks()
          return label()
        }
      })
    })
    return dt=>{
      if(pose===target || !(dt>0)) return false
      const step=dt/seconds
      pose=pose<target ? Math.min(target,pose+step) : Math.max(target,pose-step)
      // Remove cumulative frame roundoff at the hinge handoff and rest.
      const stop=Math.round(pose)
      if(Math.abs(pose-stop)<1e-12) pose=stop
      for(let i=0;i<parts.length;i++) rotate(i,THREE.MathUtils.smoothstep(pose-i,0,1))
      return true
    }
  }

  const moveCold=doors('fridge',.82,['Open door','Close door'],[
    {key:'fridge',label:'Refrigerator door',object:cold.hinge,travel:1.70}
  ])
  const moveWarm=doors('incubator',.65,['Open outer door','Open glass door','Close both doors'],[
    {key:'incubator-outer',label:'Outer door',object:warm.hinge,travel:1.82},
    {key:'incubator-inner',label:'Glass door',object:warm.inner,travel:1.53}
  ])
  ctx.update(dt=>{
    const coldMoved=moveCold(dt), warmMoved=moveWarm(dt)
    if(coldMoved || warmMoved) syncBlocks()
  })
}
