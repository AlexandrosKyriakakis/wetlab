/**
 * Moneta Suite 6. The landlord's leasing plan (rooms-14) supplies the floor
 * outline, wall returns, internal partition, swing and window openings. Its
 * highlighted polygon has been scaled to the advertised 600 ft² (rooms-01).
 * Heights, finishes, fixtures and the function of the inner room are artistic
 * interpretations, with details informed by the visual analogues rooms-02..08 and the closer views rooms-15..21.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mat, box, cyl, rod } from './kit.js'
import { socket } from './benches.js'

const H = 2.85, HALF_PI = Math.PI / 2
const west = -2.904, east = 2.925, north = -4.091, south = 4.299
const notchX = 2.171, notchZ = 2.873, gridZ = (north + south) / 2
const partitionFront = 2.106, partitionBack = 2.340
const jambX = -2.045, latchX = -.927, leafWidth = 1.09, leafThickness = .038
// SVG coordinates, rotated by 180° so that the daylight wall faces north.
const metres = Math.sqrt((600 * .3048 ** 2) / 29681.09)
const xAt = u => (550.7 - u) * metres
const zAt = v => (404.8 - v) * metres
const outline = [
  [478.2,333.9], [495.5,333.4], [495.5,300.3], [623.2,300],
  [623.2,509.6], [491.9,509.6], [491.9,504.3], [485.6,504.3],
  [485.6,499.3], [478.2,499.3],
].map(([u,v]) => [xAt(u),zAt(v)])
const grossWest = xAt(623.2), grossEast = xAt(478.2)
const grossNorth = zAt(509.6), grossSouth = zAt(300)
const glazing = [[xAt(579), xAt(540.5)], [xAt(530.5), xAt(491.9)]]

// Keep the two slight slopes and the small steps at the window end of the
// highlighted gross outline, even though neither is obvious at eye height.
function slab(parent, material, points, base, height) {
  const shape = new THREE.Shape(points.map(([x,z]) => new THREE.Vector2(x,-z)))
  const geo = new THREE.ExtrudeGeometry(shape, {depth:height, bevelEnabled:false})
  geo.rotateX(-HALF_PI)
  const { position:p, normal:n, uv } = geo.attributes
  for (let i=0; i<p.count; i++) {
    if (Math.abs(n.getY(i)) > .5) {
      uv.setXY(i, (p.getX(i)-grossWest)/(grossEast-grossWest),
        (grossSouth-p.getZ(i))/(grossSouth-grossNorth))
    } else {
      uv.setXY(i, Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), p.getY(i))
    }
  }
  const mesh = new THREE.Mesh(geo,material)
  mesh.position.y = base
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

// Procedural finishes only. Use mipmapped data textures so the fine pores
// and brushed striations remain stable on the far side of the room.
function finish(width,height,sample) {
  const pixels=new Uint8Array(width*height*4)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const v=THREE.MathUtils.clamp(Math.round(sample(x,y)),0,255)
    pixels.set([v,v,v,255],(y*width+x)*4)
  }
  const map=new THREE.DataTexture(pixels,width,height)
  map.wrapS=map.wrapT=THREE.RepeatWrapping
  map.magFilter=THREE.LinearFilter
  map.minFilter=THREE.LinearMipmapLinearFilter
  map.anisotropy=4
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

function part(parent,geometry,material,name='') {
  const obj=new THREE.Mesh(geometry,material)
  obj.name=name
  obj.receiveShadow=true
  parent.add(obj)
  return obj
}

// The scene's general instance pass cannot batch a moving assembly. Bake
// fixed screws, profiles and ironmongery into the leaf's own local space.
function combine(parent) {
  parent.updateWorldMatrix(true,true)
  const inverse=parent.matrixWorld.clone().invert()
  const byMaterial=new Map()
  parent.traverse(obj=>{
    if(!obj.isMesh||obj.material.transparent||obj.isInstancedMesh)return
    if(!byMaterial.has(obj.material))byMaterial.set(obj.material,[])
    byMaterial.get(obj.material).push(obj)
  })
  for(const [material,objects] of byMaterial){
    if(objects.length<2)continue
    const geos=objects.map(obj=>{
      const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,obj.matrixWorld))
      obj.removeFromParent()
      return g
    })
    const mesh=part(parent,mergeGeometries(geos),material,objects[0].name)
    mesh.castShadow=objects.some(o=>o.castShadow)
    geos.forEach(g=>g.dispose())
  }
}

function turned(parent,material,profile,x,y,z,segments=40) {
  const geo=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),segments)
  const body=part(parent,geo,material)
  body.position.set(x,y,z)
  return body
}

function faceScrew(parent,m,x,y,z,sign=1,r=.0025) {
  rod(parent,m.steel,r,[x,y,z],[x,y,z+sign*.00062],12)
  const line=box(parent,m.slots,r*1.6,r*.22,.00018,x,y,z+sign*.00067)
  line.rotation.z=Math.sin(x*630+y*742)
}

// View-dependent reflection weight for the two sidelights and the door
// glass. The existing room probe supplies the reflected colour.
function innerGlass() {
  const pane=mat(0x99cad6,.105,.38,{
    side: THREE.DoubleSide, transparent: true, opacity: .109, depthWrite: false
  })
  pane.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float incidence=abs(dot(normal,normalize(vViewPosition)));
      float grazing=max(0.,1.-incidence);
      diffuseColor.a=opacity+0.51*grazing*grazing*grazing;
      #include <opaque_fragment>
    `)
  }
  pane.customProgramCacheKey=()=> 'room-glazing-1'
  return pane
}

// Rooms-20. The staggered array has a measured pitch of about 7 mm.
const grillePitch=.007, grilleRows=81, grillePairs=46.5

function palette() {
  // Rockfon-style fine stipple (rooms-06). The 600 mm tile remains white.
  let seed=391
  const noise=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return (seed>>>16)/65536
  }
  const tileMap=finish(384,384,()=>noise()<.014?217:246+noise()*9)
  const brushed=finish(256,512,(x,y)=>218+noise()*22+13*Math.sin(y*122.9)+6*Math.cos(y*.28+x*.008))
  brushed.repeat.set(2,2)
  const timber=finish(96,512,(x,y)=>{
    const u=x+1.5*Math.sin(.023*y+.043*x)+Math.sin(.067*y+.17*x)*.3
    return 222+19*Math.sin(u*1.07)+8*Math.cos(u*2.9)+noise()*16
  })
  // The grille has 81 full rows of 47 circles alternating with 80 rows
  // of 46. Repeat just one pair of columns, ending the offset column
  // half a pitch early at both ends to avoid cutting any circles in half.
  const punched=finish(32,1024,(x,y)=>{
    const u=Math.abs((x+.5)/32-.5), v=Math.abs((y+.5)/1024-.5)*grilleRows
    const a=v-Math.round(v), b=v-Math.min(grilleRows/2-1,Math.floor(v)+.5)
    const d=Math.min(Math.hypot(u*Math.sqrt(3),a),Math.hypot((.5-u)*Math.sqrt(3),b))*grillePitch
    return 5+250*THREE.MathUtils.smoothstep(d,.00215,.00285)
  })
  punched.repeat.x=grillePairs
  punched.offset.x=.25
  const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false })
  return {
    paint: mat(0xf6f5f2, .83, 0, { vertexColors: true }),
    floor: mat(0xc9c9c6, .48),
    trim: mat(0xecece9, .51, .08),
    seal: mat(0x323d44, .6),
    frame: mat(0x465059, .38, .36),
    track: mat(0xc7cccb, .41, .38),
    sill: mat(0xdcdedc, .5, .15),
    steel: mat(0xbdc3c4, .32, .72),
    brushed: mat(0xc6c2b9,.335,.82,{map:brushed,roughnessMap:brushed,metalnessMap:brushed}),
    ash: mat(0xdca15e,.48,0,{map:timber,bumpMap:timber,bumpScale:.00012}),
    jacket: mat(0x3c4651,.49,.28),
    bead: mat(0x76848c,.45,.44),
    rubber: mat(0x232b30,.81),
    blade: mat(0xf6f5ee,.48,.14,{side:THREE.DoubleSide,emissive:0xd9e6ef,emissiveIntensity:.13}),
    thread: mat(0xb9b8af,.77),
    vent: mat(0xecece9,.51,.08,{map:punched,bumpMap:punched,bumpScale:.00055}),
    cell: mat(0x181b1e,.62),
    iris: mat(0xbf4f37,.26,.23),
    ivory: mat(0xdad7b8,.59),
    cap: mat(0xdedbcf,.48),
    plinth: mat(0xabb1b3, .56),
    cove: mat(0x92999b, .5),
    tile: mat(0xf2f1ee, .89, 0, { map: tileMap, bumpMap: tileMap, bumpScale: .0011, vertexColors: true }),
    runner: mat(0xdadbd9, .53, .05),
    seam: mat(0x8b8e8d, .7),
    slots: mat(0x444c50, .72),
    lens: mat(0xcdd1d0, .35, .1),
    glass: innerGlass(),
    outerGlass: mat(0xc8e1eb, .08, .3, {
      side: THREE.DoubleSide, transparent: true, opacity: .096, depthWrite: false
    }),
    light: glow(0xfffefa),
    edgeLight: glow(0xeaeae7),
    green: glow(0x82dfb4),
  }
}

// Use metre-scale UVs on the painted faces, independently of the size of the
// jamb. Do not edit the normalised boxes shared by the rest of the scene.
function plaster(parent, material, w, h, d, x, y, z) {
  const steps = length => Math.ceil(length / .16)
  const geo = new THREE.BoxGeometry(w, h, d, steps(w), steps(h), steps(d))
  const { position: p, normal: n, uv } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    const u = n.getX(i) !== 0 ? z + p.getZ(i) : x + p.getX(i)
    const v = n.getY(i) !== 0 ? z + p.getZ(i) : y + p.getY(i)
    uv.setXY(i, u, v)
  }
  const mesh = new THREE.Mesh(geo, material)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

// Gentle, view-independent bounce and corner shading. Keep adjacent wall
// pieces coherent by sampling one field in room coordinates. This is purely
// a finish for the model, not a measured distribution of illuminance.
// Keep the last row clear of both the office wall and the stepped return.
const panelCells = [1,5,9,12].flatMap(r => {
  const cols=r===12 ? [-4,-1,3] : [-4,0,4]
  return cols.map(c=>[c,r])
})
function surfaceShading(root, m) {
  const point = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const fade = (d, reach) => Math.exp(-Math.max(0, d) / reach)
  root.updateWorldMatrix(true, true)
  root.traverse(obj => {
    if (obj.material !== m.paint && obj.material !== m.tile) return
    const tile = obj.material === m.tile
    const { position: p, normal: n } = obj.geometry.attributes
    const colors = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(obj.matrixWorld)
      normal.fromBufferAttribute(n, i).transformDirection(obj.matrixWorld)
      const {x, y, z} = point, {x: nx, y: ny, z: nz} = normal
      const day = THREE.MathUtils.smoothstep(-z, -1.2, -north)
      const edgeX = Math.max(0, Math.min(x - west, (z > notchZ ? notchX : east) - x))
      const edgeZ = Math.max(0, Math.min(z - north, (x > notchX ? notchZ : south) - z))
      const corners = (1 - Math.abs(nx)) * fade(edgeX, .32) + (1 - Math.abs(nz)) * fade(edgeZ, .32)
      const vertical = (1 - Math.abs(ny)) * (.19 * fade(H - y, .3) + .25 * fade(y - .08, .28))
      let light = 0
      for (const [col,row] of panelCells) {
        const dx = col * .6 - x, dy = Math.max(0, H - y), dz = gridZ + (row - 6.5) * .6 - z
        const d2 = dx * dx + dy * dy + dz * dz + .19
        light += tile
          ? .022 / (d2 * d2)
          : .42 * dy * Math.max(0, nx * dx + ny * dy + nz * dz) / (d2 * d2)
      }
      const soffit = tile ? .12 * fade(Math.min(edgeX - .21, Math.abs(x - 1.2) - .3), .13) : 0
      const level = Math.max(.46, .825 + Math.min(.25, light) + .087 * day - .17 * corners - vertical - soffit)
      colors[3 * i] = level * (1 - .04 * day)
      colors[3 * i + 1] = level
      colors[3 * i + 2] = level * (.99 + .049 * day)
    }
    obj.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  })
}

// Each panel has its own vertex colours. Submit the acoustic field in one
// draw while keeping the fixtures, soffits and moving door leaves separate.
function batchTiles(ceiling, material) {
  const tiles = ceiling.children.filter(o => o.material === material)
  const data = tiles.map(o => o.geometry.applyMatrix4(o.matrix))
  const field = new THREE.Mesh(mergeGeometries(data), material)
  field.name = 'Acoustic ceiling tiles • 600 mm grid'
  field.castShadow = false
  for (const tile of tiles) {
    tile.removeFromParent()
    tile.geometry.dispose()
  }
  ceiling.add(field)
}

// A single glass surface per pane avoids double tint and depth-sorting seams.
function glass(parent, material, width, height, x, y, z) {
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
  pane.name = 'Glazing'
  pane.position.set(x, y, z)
  parent.add(pane)
  return pane
}

// Local +Z points into the room. Base coving is a continuous return, so there
// are no gaps or dark outlines between the floor and skirting at low eye height.
function skirting(parent, m, length, x, z, angle = 0) {
  const base = group(parent, 'Vinyl upstand', x, 0, z, angle)
  box(base, m.plinth, length, .093, .007, 0, .047, .003)
  box(base, m.track, length, .007, .009, 0, .093, .0045)
  const r = .024, geometry = new THREE.CylinderGeometry(r, r, length, 8, 1, true, Math.PI / 2, Math.PI / 2)
  // Inside face of a quarter pipe, with its axis along X.
  const cove = new THREE.Mesh(geometry, m.cove)
  cove.rotation.z = HALF_PI
  cove.position.set(0, r + .0005, r + .0065)
  geometry.scale(-1, 1, 1)
  geometry.computeVertexNormals()
  cove.receiveShadow = true
  base.add(cove)
}

// Sweep a stepped timber section around the sightlight. Each corner shares
// a 45° mitre, and the long grain follows that piece of moulding (rooms-16).
function glazingBeads(leaf,m,x,w,y0,y1) {
  const section=[[-.013,-.0002],[-.012,.003],[-.010,.0049],[-.001,.0049],[.005,.002],[.006,-.013]]
  const positions=[],uv=[],indices=[]
  for(const sign of [-1,1]) {
    const z=d=>sign===1?d:-leafThickness-d
    const corners=inset=>[
      [x-w/2+inset,y0+inset],[x+w/2-inset,y0+inset],
      [x+w/2-inset,y1-inset],[x-w/2+inset,y1-inset]
    ]
    for(let i=0;i<4;i++) {
      const length=(i%2===0?w:y1-y0)
      for(let j=0;j<section.length;j++){
        const [inset,d]=section[j],points=corners(inset)
        const base=positions.length/3
        positions.push(...points[i],z(d),...points[(i+1)%4],z(d))
        uv.push(inset/.021,inset/.42,inset/.021,(length-inset)/.42)
        if(!j)continue
        const a=base-2,b=base-1,c=base,e=base+1
        if(sign===1)indices.push(a,b,c,b,e,c)
        else indices.push(a,c,b,b,c,e)
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  part(leaf,geo,m.ash,'Mitred glazing beads')
  for(const s of [-1,1]){
    box(leaf,m.rubber,.003,y1-y0-.012,.012,x+s*(w/2-.0065),(y0+y1)/2,-.019)
    box(leaf,m.rubber,w-.01,.003,.012,x,(s===1?y1:y0)-s*.0065,-.019)
  }
}

function doorHardware(leaf,m) {
  for(const side of [-1,1]){
    const z=d=>side===1?d:-leafThickness-d
    box(leaf,m.brushed,leafWidth-.021,.154,.0017,leafWidth/2,.092,z(.00085),.00065)
    for(const x of [.028,.286,.545,.804,1.062])for(const y of [.028,.156])
      faceScrew(leaf,m,x,y,z(.0017),side)
  }
  // The push side in rooms-16 has a plain vertical plate and round fitting.
  // The lever on the reverse is an interpretation, outside the photograph.
  const x=1.006,y=.943
  box(leaf,m.brushed,.076,.421,.002,x,1.279,-.039,.0009)
  turned(leaf,m.seal,[[0,0],[.022,0],[.022,.0012],[0,.0012]],x,y,-.038).rotation.x=-HALF_PI
  const rim=turned(leaf,m.brushed,[[0,0],[.0216,0],[.0216,.0023],[.0208,.0032],
    [.015,.0038],[.012,.0052],[.012,.011],[.0178,.013],[.0201,.016],
    [.0201,.021],[.0198,.022],[.019,.0228],[.0174,.0231],[0,.0237]],x,y,-.039)
  rim.rotation.x=-HALF_PI
  const rose=turned(leaf,m.brushed,[[0,0],[.0268,0],[.0268,.0048],[.026,.0062],
    [.0248,.0068],[.0138,.007],[.012,.009],[0,.009]],x,y,0)
  rose.rotation.x=HALF_PI
  rod(leaf,m.rubber,.012,[x,y,.007],[x,y,.011],24)
  const handle=new THREE.CatmullRomCurve3([
    [x,y,.009],[x,y,.034],[x-.003,y,.043],[x-.012,y,.048],
    [x-.048,y,.048],[x-.076,y,.048],[x-.088,y,.044],[x-.091,y,.035],[x-.091,y,.025]
  ].map(p=>new THREE.Vector3(...p)))
  part(leaf,new THREE.TubeGeometry(handle,24,.0094,12,false),m.steel,'Returned lever')
  rod(leaf,m.steel,.0094,[x-.091,y,.024],[x-.091,y,.025],12)
  // Recessed lock edge is visible on the open leaf, flush with its end face.
  box(leaf,m.brushed,.00065,.158,.024,leafWidth+.00015,y,-.019)
  box(leaf,m.seal,.0005,.027,.014,leafWidth+.00061,y,-.019)
  for(const offset of [-.067,.067])
    rod(leaf,m.steel,.0026,[leafWidth,y+offset,-.019],[leafWidth+.00075,y+offset,-.019],10)
}

// Both entrances follow the aligned apertures in the plan. The door detail
// and kick plate follow rooms-16. Only the internal leaf is animated.
function doorway(parent, headers, m, front, back, interior) {
  const frame=group(parent, interior?'Study doorway':'External entrance')
  const d=back-front,mid=(front+back)/2
  const w=latchX-jambX,center=(jambX+latchX)/2
  const leafHeight=2.04,base=.010,top=leafHeight+base
  for(const [x,trim] of [[jambX-.014,jambX-.031],[latchX-.004,latchX+.005]]) {
    box(frame,m.frame,.032,top,d+.007,x,top/2,mid)
    for(const s of [-1,1]) {
      box(frame,m.frame,.059,top+.046,.016,trim,(top+.046)/2,mid+s*(d/2+.006))
      box(frame,m.jacket,.046,top+.043,.004,trim,(top+.043)/2,mid+s*(d/2+.016))
    }
    const edge=x<jambX?jambX+.005:latchX-.023
    box(frame,m.jacket,.010,top,d-.049,edge,top/2,mid-.023)
    box(frame,m.seal,.009,top,.005,edge,top/2,back-.045)
    box(frame,m.frame,.006,top,.008,edge,top/2,front+.016)
  }
  box(headers,m.frame,w+.05,.050,d+.016,center-.01,top+.025,mid)
  for(const s of [-1,1])box(headers,m.jacket,w-.052,.033,.011,center-.013,top+.026,mid+s*(d/2+.012))
  box(frame,m.brushed,w,.0036,d+.032,center,.0018,mid)
  for(const dz of [-.012,.012])box(frame,m.track,w,.0005,.003,center,.0038,mid+dz)
  box(frame,m.steel,.0009,.121,.046,latchX-.0285,.943,back-.027)

  const leaf=group(frame,interior?'Hinged study door':'Closed entrance leaf',jambX,0,back)
  if(interior)leaf.userData.dynamic=true
  const x=.764, wGlass=.282, y0=.433, y1=1.828
  const rect=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]].map(p=>new THREE.Vector2(...p))
  const outline=new THREE.Shape(rect(.0058,leafWidth-.0008,base+.0008,top-.0008))
  outline.holes.push(new THREE.Path(rect(x-wGlass/2,x+wGlass/2,y0,y1).reverse()))
  const core=part(leaf,new THREE.ExtrudeGeometry(outline,{
    depth:leafThickness-.0016,bevelSegments:1,bevelSize:.0008,bevelThickness:.0008
  }),m.trim,'Flush door with glazed aperture')
  core.position.z=-leafThickness+.0008
  core.castShadow=true
  if(!interior) {
    // Opaque frosting separates the closed entrance from the unmodelled hall.
    box(leaf,m.lens,wGlass,y1-y0,.009,x,(y0+y1)/2,-.012)
  }
  glass(leaf,m.glass,wGlass,y1-y0,x,(y0+y1)/2,-.02)
  glazingBeads(leaf,m,x,wGlass,y0,y1)
  doorHardware(leaf,m)
  for(const y of [.18,1.05,1.86]){
    cyl(frame,m.seal,.0064,.111,jambX,y,back,16)
    for(let i=-2;i<=2;i++)cyl(frame,m.steel,.0079,.021,jambX,y+.022*i,back,16)
    for(const s of [-1,1])cyl(frame,m.steel,.0068,.002,jambX,y+s*.0557,back,16)
    box(leaf,m.steel,.039,.108,.002,.025,y,.001)
    for(const offset of [-.034,0,.034])
      faceScrew(leaf,m,offset ? .033 : .021,y+offset,.002)
  }
  combine(leaf)
  return leaf
}

// A continuous 25 mm convex section with a real slot at each lift cord.
// Slender rungs pass underneath, between the two vertical ladder strings.
// The product close-up (rooms-21) supplies the profile, rooms-15 and -18
// show how the raised and lowered assemblies sit in the window.
function slatGeometry(width,supports) {
  const pos=[],uv=[],idx=[],r=.0125
  const crown=z=>.0011*(1-(z/r)**2)
  function strip(a,b,breaks=[-r,-.0065,0,.0065,r]) {
    for(const [i,z] of breaks.entries()){
      const y=crown(z),j=pos.length/3
      pos.push(a,y,z,b,y,z)
      uv.push(a,z,b,z)
      if(i)idx.push(j-2,j,j-1,j-1,j,j+1)
    }
  }
  let prev=-width/2
  for(const x of supports){
    strip(prev,x-.0018)
    strip(x-.0018,x+.0018,[-r,-.0065])
    strip(x-.0018,x+.0018,[.0065,r])
    prev=x+.0018
  }
  strip(prev,width/2)
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

// A click reverses the current destination. A drag stops the animation,
// so the next click goes to the farther end of the actual travel.
function roomMotion(ctx,id,start,seconds,labels,pose) {
  let phase=start,value=start,target=start
  const endpoint=()=>target??Math.round(value)
  pose(value)
  ctx.action(id,labels[start],()=>{
    target=1-endpoint()
    return labels[target]
  })
  ctx.update(dt=>{
    if(target===null||phase===target||dt<=0)return
    phase=THREE.MathUtils.clamp(phase+(target?dt:-dt)/seconds,0,1)
    value=THREE.MathUtils.smoothstep(phase,0,1)
    pose(value)
  })
  function set(t) {
    if(!Number.isFinite(t))return labels[endpoint()]
    value=THREE.MathUtils.clamp(t,0,1)
    target=null
    // Invert smoothstep to resume the existing click animation without a jump.
    phase=value===0||value===1?value:.5-Math.sin(Math.asin(1-2*value)/3)
    pose(value)
    return labels[endpoint()]
  }
  return {read:()=>value,set}
}

function venetian(reveal,m,width,sill,top,side) {
  const blind=group(reveal,'Venetian blind',0,top-.027,.033)
  blind.userData.dynamic=true
  const head=group(blind,'Enamelled headrail')
  box(head,m.trim,width-.004,.047,.049,0,.022,0,.002)
  box(head,m.sill,width-.008,.005,.051,0,.002,0,.001)
  box(head,m.seam,width-.018,.001,.025,0,-.00075,.001)
  for(const s of [-1,1]){
    box(head,m.trim,.012,.049,.053,s*(width/2-.009),.022,0,.0019)
    box(head,m.track,.033,.004,.046,s*(width/2-.058),.047,-.003)
    box(head,m.track,.033,.018,.015,s*(width/2-.058),.04,-.027)
  }
  for(const x of [-.24,.24])box(head,m.track,.017,.041,.002,x*width,.024,.0249)
  combine(head)
  const bottom=group(blind,'Venetian lower rail')
  box(bottom,m.track,width-.02,.016,.024,0,0,0,.0036)
  box(bottom,m.trim,width-.025,.011,.025,0,.001,0,.002)
  for(const s of [-1,1])
    box(bottom,m.trim,.009,.016,.026,s*(width/2-.014),0,0,.0028)
  const threads=group(blind,'Ladder cords')
  const locations=[-.427,-.142,.142,.427].map(v=>width*v)
  for(const x of locations){
    for(const z of [-.0136,.0136])cyl(threads,m.thread,.00056,1,x,-.5,z,6)
    cyl(threads,m.sill,.00076,1,x,-.5,0,6)
    cyl(bottom,m.seam,.003,.001,x,-.00715,.001,10)
  }
  combine(bottom)
  combine(threads)
  const n=63
  const blades=new THREE.InstancedMesh(slatGeometry(width-.022,locations),m.blade,n)
  blades.name='25 mm aluminium slats'
  const rungsGeo=locations.map(x=>{
    const g=new THREE.CylinderGeometry(.00047,.00047,.0282,3,1,true)
    return g.rotateX(HALF_PI).translate(x,-.0006,0)
  })
  const rungs=new THREE.InstancedMesh(mergeGeometries(rungsGeo),m.thread,n)
  rungsGeo.forEach(g=>g.dispose())
  rungs.name='Ladder rungs'
  blind.add(blades,rungs)
  for(const mesh of [blades,rungs]) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.receiveShadow=true
  }
  blind.traverse(obj=>{obj.castShadow=false})
  // Slender wand at the jamb, independent of the moving bottom rail.
  const wand=group(reveal,'Tilt wand',side*(width/2-.026),top-.027,.061)
  box(wand,m.sill,.009,.012,.013,0,.003,-.002,.0015)
  rod(wand,m.steel,.002,[0,0,0],[0,-.018,.006],8)
  cyl(wand,m.track,.00245,.77,0,-.403,.006,10)
  turned(wand,m.trim,[[0,-.834],[.0042,-.834],[.0048,-.832],[.0043,-.805],
    [.0052,-.791],[.0044,-.786],[.0032,-.783],[0,-.783]],0,0,.006,14)
  for(let i=0;i<5;i++)cyl(wand,m.sill,.0048,.0007,0,-.812-.003*i,.006,12)
  combine(wand)
  wand.traverse(obj=>{obj.castShadow=false})

  const raised=.079,full=(top-.027)-(sill+.043)-.008
  const pitch=(full-.011)/n,stack=.00095
  const matrix=new THREE.Matrix4()
  function pose(t) {
    // When the bottom rail rises it picks up the lowest slat first. The
    // slats above the stack stay on their original ladder rungs.
    const drop=THREE.MathUtils.lerp(raised,full,t)
    bottom.position.y=-drop
    threads.scale.y=drop
    const tilt=.43*THREE.MathUtils.smoothstep(t,.91,1)
    for(let i=0;i<n;i++){
      const y=Math.min(.006+pitch*i,drop-.010-(n-1-i)*stack)
      matrix.makeRotationX(tilt)
      matrix.setPosition(0,-y,0)
      blades.setMatrixAt(i,matrix)
      rungs.setMatrixAt(i,matrix)
    }
    for(const mesh of [blades,rungs]){
      mesh.instanceMatrix.needsUpdate=true
      mesh.computeBoundingSphere()
      mesh.computeBoundingBox()
    }
  }
  return {pose,bottom,travel:raised-full}
}

function windowFrame(reveal,m,width,sill,top) {
  const frame=group(reveal,'Window frame',0,0,-.339)
  const mid=(top+sill)/2, cross=mid-.045
  for(const s of [-1,1]) {
    const end=s*(width/2-.025)
    box(frame,m.frame,.056,top-sill,.086,end,mid,0)
    box(frame,m.seal,.006,top-sill-.024,.008,end+s*.019,mid,.044)
    box(frame,m.jacket,.017,top-sill-.036,.006,end-s*.014,mid,.046)
    box(frame,m.bead,.0029,top-sill-.038,.001,end-s*.023,mid,.048)
    box(frame,m.rubber,.008,top-sill-.10,.021,s*(width/2-.056),mid,.007)
    for(const level of [sill+.121,cross-.052,cross+.052,top-.106])
      faceScrew(frame,m,end-s*.014,level,.049,1,.00225)
  }
  const span=width-.106
  for(const y of [sill+.042,cross,top-.025]){
    box(frame,m.frame,span,.05,.086,0,y,0)
    box(frame,m.jacket,span,.034,.007,0,y,.0455)
    for(const s of [-1,1]){
      box(frame,m.rubber,span,.0028,.004,0,y+s*.0175,.044)
      box(frame,m.bead,span,.0028,.0018,0,y+s*.0215,.0436)
    }
  }
  for(const y of [cross-.028,cross+.028,sill+.069,top-.053])
    box(frame,m.rubber,span,.009,.021,0,y,.007)
  for(const x of [-span*.39,span*.39]){
    box(frame,m.seal,.052,.009,.005,x,sill+.042,.051,.0016)
    box(frame,m.jacket,.056,.005,.011,x,sill+.045,.054,.0013)
  }
  glass(frame,m.outerGlass,width-.043,top-sill-.071,0,mid,-.015)
}

function windows(ctx, parent, m) {
  const facade=group(parent,'North • daylight glazing',0,0,north)
  const sill=1.10,top=2.524
  const wallDepth=north-grossNorth
  const block=(a,b,depth,low,high)=>
    plaster(facade,m.paint,b-a,high-low,depth,(a+b)/2,(low+high)/2,-depth/2)
  const [[a,b],[c,d]]=glazing
  block(grossWest,d,wallDepth,0,sill)
  block(grossWest,d,wallDepth,top,H)
  block(grossWest,a,wallDepth,sill,top)
  block(b,c,wallDepth,sill,top)
  block(d,xAt(485.6),north-zAt(504.3),0,H)
  block(xAt(485.6),east,north-zAt(499.3),0,H)
  // The return of the north-east jamb reaches back to the recessed frame.
  // Keep the original plan notch behind this lining.
  plaster(facade,m.paint,.018,top-sill,.130,d+.005,(top+sill)/2,-.276)
  const shades=[]
  for(const [left,right] of glazing){
    const width=right-left,x=(left+right)/2
    const reveal=group(facade,'Deep window recess',x,0,0)
    box(reveal,m.sill,width+.06,.024,wallDepth+.054,0,sill+.009,(.054-wallDepth)/2,.004)
    box(reveal,m.trim,width+.012,.012,.008,0,sill-.006,.048)
    box(reveal,m.seam,width-.006,.0016,.003,0,sill+.021,-.295)
    windowFrame(reveal,m,width,sill,top)
    shades.push(venetian(reveal,m,width,sill,top,left<0?-1:1))
  }
  const motion=roomMotion(ctx,'room',0,2.1,['Lower Venetian blinds','Raise Venetian blinds'],t=>{
    ctx.shadeFraction=t
    for(const shade of shades)shade.pose(t)
  })
  for(const [i,{bottom,travel}] of shades.entries()){
    ctx.grip?.('blind-'+i,{id:'room',label:'Venetian blinds',object:bottom,kind:'slide',axis:'y',travel,...motion})
  }
}

function envelope(ctx, parent, headers, m) {
  // Wall faces coincide with the inner lines of the plan. Gross boundary
  // dimensions include the depth of the walls and the two stepped returns.
  const wall = (x1,x2,z1,z2,name) => {
    const o = plaster(parent,m.paint,x2-x1,H,z2-z1,(x1+x2)/2,H/2,(z1+z2)/2)
    o.name = name
  }
  wall(grossWest,west,north,south,'West wall')
  wall(east,grossEast,zAt(499.3),notchZ,'East wall')
  wall(west,-2.535,north,-3.844,'North-west boxed return')
  skirting(parent,m,south+3.844,west,(south-3.844)/2,HALF_PI)
  skirting(parent,m,-2.535-west,(west-2.535)/2,-3.844)
  skirting(parent,m,-3.844-north,-2.535,(north-3.844)/2,HALF_PI)
  skirting(parent,m,east+2.535,(east-2.535)/2,north)
  skirting(parent,m,notchZ-north,east,(notchZ+north)/2,-HALF_PI)

  const notchOuter = xAt(495.5)
  wall(notchX,grossEast,notchZ,zAt(333.9),'Recessed corner')
  slab(parent,m.paint,[[notchX,zAt(333.9)],outline[0],outline[1],[notchX,zAt(333.4)]],0,H)
  wall(notchX,notchOuter,zAt(333.4),south,'Entrance return')
  skirting(parent,m,east-notchX,(east+notchX)/2,notchZ,Math.PI)
  skirting(parent,m,south-notchZ,notchX,(south+notchZ)/2,-HALF_PI)
  const edge = x => THREE.MathUtils.mapLinear(x,grossWest,notchOuter,grossSouth,zAt(300.3))
  const endWall = (target,a,b,y=0) => {
    // Keep the inside lining square. Only the outside leasing line is angled.
    const depth = .189
    plaster(target,m.paint,b-a,H-y,depth,(a+b)/2,(H+y)/2,south+depth/2)
    slab(target,m.paint,[[a,south+depth],[b,south+depth],[b,edge(b)],[a,edge(a)]],y,H-y)
  }
  endWall(parent,grossWest,jambX)
  endWall(parent,latchX,notchOuter)
  endWall(headers,jambX,latchX,2.1)
  skirting(parent,m,jambX-west,(west+jambX)/2,south,Math.PI)
  skirting(parent,m,notchX-latchX,(notchX+latchX)/2,south,Math.PI)
  doorway(parent,headers,m,south,edge((jambX+latchX)/2),false)
  roomControls(parent,m)
  windows(ctx,parent,m)
}

// The thin glazed sections either side of the lobby door are distinct from
// the thicker solid jambs. Their vertical extents are estimated from rooms-04.
function observationWindow(parent,m,a,b,left,right) {
  const d=partitionBack-partitionFront, z=(partitionFront+partitionBack)/2
  const bottom=1.18, top=2.24
  const panel=(x1,x2,base,cap) =>
    plaster(parent,m.paint,x2-x1,cap-base,d,(x1+x2)/2,(cap+base)/2,z)
  panel(a,b,0,bottom)
  panel(a,b,top,H)
  panel(a,left,bottom,top)
  panel(right,b,bottom,top)
  const span=right-left, mid=(left+right)/2
  for (const x of [left,right]) {
    box(parent,m.frame,.029,top-bottom+.03,d+.008,x,(top+bottom)/2,z)
    box(parent,m.seal,.006,top-bottom,.034,x+(x===left?.017:-.017),(top+bottom)/2,z)
  }
  for(const y of [bottom,top]){
    box(parent,m.frame,span-.029,.030,d+.008,mid,y,z)
    box(parent,m.seal,span-.029,.006,.034,mid,y+(y===bottom?.018:-.018),z)
  }
  box(parent,m.sill,span+.049,.016,d+.022,mid,bottom-.022,z)
  glass(parent,m.glass,span-.038,top-bottom-.038,mid,(top+bottom)/2,z)
  skirting(parent,m,b-a,(a+b)/2,partitionFront,Math.PI)
  skirting(parent,m,b-a,(a+b)/2,partitionBack)
}

// The side-room photograph (rooms-16) shows a pale square dial above a
// white switch. Their identities are uncertain, so both faces stay unmarked.
function roomControls(parent,m) {
  const panel=group(parent,'Wall fittings',-.67,1.19,south,Math.PI)
  box(panel,m.sill,.086,.086,.006,0,0,.003,.0018)
  box(panel,m.trim,.085,.085,.008,0,0,.009,.0023)
  box(panel,m.seam,.057,.046,.001,0,0,.013,.00045)
  box(panel,m.trim,.055,.044,.006,0,0,.015,.0018).rotation.x=.095
  for(const s of [-1,1])faceScrew(panel,m,s*.034,0,.013)
  const dial=group(panel,'Ivory dial',0,.32,0)
  box(dial,m.cap,.088,.085,.008,0,0,.004,.002)
  box(dial,m.ivory,.09,.087,.022,0,0,.018,.0027)
  box(dial,m.sill,.075,.0013,.0009,0,-.035,.029)
  for(const side of [-1,1])for(let n=-5;n<=5;n++)
    box(dial,m.seam,.001,.002,.013,side*.045,n*.005,.017)
  for(let i=0;i<13;i++){
    const t=-2.31+i*.385
    box(dial,m.seam,.0007,i%3===0 ? .0032 : .0018,.0006,.021*Math.sin(t),.021*Math.cos(t),.0291).rotation.z=-t
  }
  turned(dial,m.trim,[[0,0],[.016,0],[.0155,.01],[.014,.011],[0,.011]],0,0,.028,28).rotation.x=HALF_PI
  box(dial,m.seam,.0011,.005,.0005,.001,.011,.039)
  combine(panel)
}

function serviceRun(parent,m) {
  // Marshall-Tufflex 167 × 50 mm profile (rooms-13), with the same MK plate
  // as the bench sockets (casework-23..24). Face toward the main aisle.
  const raceway=group(parent,'Utility rail',-.46,1.027,partitionFront,Math.PI)
  const length=.797
  box(raceway,m.trim,length,.167,.05,0,0,.024,.014)
  box(raceway,m.sill,length-.003,.092,.002,0,0,.049)
  box(raceway,m.trim,length-.005,.088,.003,0,0,.050)
  for(const s of [-1,1])box(raceway,m.sill,.006,.165,.05,s*(length/2-.002),0,.024,.002)
  for(const x of [-.212,.212])socket(raceway,x,0,.0516)
  // The tablet on the lab side needs a mount in front of this pane.
  const plate=group(parent,'Terminal support',-.404,1.5,partitionFront)
  box(plate,m.frame,.308,.237,.015,0,0,.0075,.004)
  for(const x of [-.1,.1]) {
    box(plate,m.track,.021,.335,.027,x,-.153,.030)
    box(plate,m.steel,.052,.006,.078,x,-.297,.03)
  }
}

function swingingDoor(ctx,leaf) {
  // Follow the panel with narrow rectangles instead of blocking the entire
  // swept quadrant. The thirteenth rectangle follows the projecting levers.
  const boxes = Array.from({length:13},()=>[0,0,0,0])
  function position(t) {
    const angle = HALF_PI * t
    leaf.rotation.y = -angle
    const c=Math.cos(angle), s=Math.sin(angle)
    function segment(i,lo,hi,back,front) {
      const box=boxes[i]
      box[0]=jambX+lo*c-front*s
      box[1]=partitionBack+lo*s+back*c
      box[2]=jambX+hi*c-back*s
      box[3]=partitionBack+hi*s+front*c
    }
    for (let i=0;i<12;i++) segment(i,leafWidth*i/12,leafWidth*(i+1)/12+(i===11 ? .001 : 0),-leafThickness-.006,.006)
    segment(12,.905,1.033,-leafThickness-.060,.060)
  }
  const motion=roomMotion(ctx,'partition',1,1.16,['Open study door','Close study door'],position)
  ctx.doorOpen=()=>motion.read()>THREE.MathUtils.smoothstep(.96,0,1)
  ctx.dynamicBlocks?.(()=>boxes)
  ctx.grip?.('partition',{id:'partition',label:'Study door',object:leaf,kind:'hinge',axis:'y',travel:-HALF_PI,...motion})
}

function observationRoom(ctx,parent,headers,m) {
  const partition=group(parent,'Observation room')
  ctx.exhibit('partition',partition)
  observationWindow(partition,m,west,jambX,-2.858,-2.219)
  observationWindow(partition,m,latchX,-.004,-.771,-.037)
  const d=partitionBack-partitionFront
  plaster(headers,m.paint,latchX-jambX,H-2.1,d,(jambX+latchX)/2,(H+2.1)/2,(partitionBack+partitionFront)/2)
  plaster(partition,m.paint,.117,H,south-partitionFront,.0545,H/2,(south+partitionFront)/2)
  skirting(partition,m,.117,.0545,partitionFront,Math.PI)
  skirting(partition,m,south-partitionFront,.113,(partitionFront+south)/2,HALF_PI)
  skirting(partition,m,south-partitionBack,-.004,(partitionBack+south)/2,-HALF_PI)
  serviceRun(partition,m)
  const leaf=doorway(partition,headers,m,partitionFront,partitionBack,true)
  swingingDoor(ctx,leaf)
}

function panelBody() {
  const square=r=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(p=>new THREE.Vector2(...p))
  const bezel=new THREE.Shape(square(.2975))
  bezel.holes.push(new THREE.Path(square(.284).reverse()))
  const geo=new THREE.ExtrudeGeometry(bezel,{depth:.078,bevelEnabled:false})
  return geo.rotateX(HALF_PI)
}

function luminaire(ceiling,m,housing,x,z,hasIndicator) {
  const panel=group(ceiling,'Recessed panel • 595 mm',x,H,z)
  // Outer geometry from rooms-07. The inset edge and two narrow divider
  // strips follow the actual illuminated faces in rooms-15 and -17.
  const body=part(panel,housing,m.trim,'Recessed housing')
  body.position.y=.0715
  box(panel,m.track,.568,.0012,.568,0,-.0006,0)
  box(panel,m.edgeLight,.559,.0012,.559,0,-.0012,0)
  box(panel,m.light,.549,.0012,.549,0,-.0019,0).name='Panel diffuser • 549 mm'
  for(const s of [-1,1]){
    box(panel,m.trim,.007,.006,.565,s*.279,-.0031,0)
    box(panel,m.trim,.551,.006,.007,0,-.0031,s*.279)
    box(panel,m.sill,.0041,.003,.549,s*.052,-.0039,0)
    box(panel,m.edgeLight,.002,.001,.549,s*.052,-.0056,0)
    for(const k of [-1,1])box(panel,m.track,.006,.001,.005,s*.052,-.0065,k*.275)
  }
  if(hasIndicator){
    cyl(panel,m.sill,.006,.0007,-.251,-.0066,.289,20)
    cyl(panel,m.green,.0047,.001,-.251,-.0069,.289,16)
    box(panel,m.sill,.026,.0008,.004,-.227,-.0067,.289)
  }
}

// TROX VDW-Q 600 × 24 visual analogue (rooms-19). Rescale the front view
// from its visible panel edges, excluding its transparent image margin.
function swirl(g,m) {
  const rectangle=(w,d)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
  const face=new THREE.Shape(rectangle(.598,.598).map(a=>new THREE.Vector2(...a)))
  // Seen from below, local +Z is the top edge of the photograph.
  // The uppermost slot is just left of center and leans to the right.
  const radius=.2061,angle0=THREE.MathUtils.degToRad(-1.45),skew=THREE.MathUtils.degToRad(24.4)
  for(let i=0;i<24;i++){
    const t=i*Math.PI/12+angle0,a=t+skew
    const x=radius*Math.sin(t),z=radius*Math.cos(t)
    const s=Math.sin(a),c=Math.cos(a)
    const corners=rectangle(.0246,.1298).map(([u,v])=>new THREE.Vector2(x+u*c+v*s,z-u*s+v*c))
    face.holes.push(new THREE.Path(corners.reverse()))
    const blade=group(g,'Vane',x,-.0018,z,a)
    box(blade,m.cell,.025,.007,.13,0,.0044,0)
    box(blade,m.slots,.017,.002,.12,-.003,.0002,0).rotation.z=.22
    for(const end of [-1,1])box(blade,m.seal,.024,.0043,.004,0,.0001,end*.0612)
  }
  const geo=new THREE.ExtrudeGeometry(face,{depth:.0015,bevelEnabled:false})
  geo.rotateX(HALF_PI)
  const sheet=part(g,geo,m.trim,'24-slot square face')
  sheet.position.y=-.0038
  // Thin edge returns close the gap to the backing in oblique views.
  for(const sign of [-1,1]){
    box(g,m.trim,.584,.0098,.0015,0,.0011,sign*.29125)
    box(g,m.trim,.0015,.0098,.581,sign*.29125,.0011,0)
  }
  box(g,m.seal,.584,.006,.584,0,.009,0)
  cyl(g,m.sill,.0086,.002,0,-.005,0,24)
  cyl(g,m.trim,.0079,.002,0,-.0062,0,24)
}

function grille(ceiling,m,x,z,radial) {
  const g=group(ceiling,radial?'Swirl diffuser':'Vent grille',x,H,z)
  if(radial)swirl(g,m)
  else {
    // Rooms-16, -17 and -20 show a perforated square in a thin raised rim.
    box(g,m.trim,.593,.018,.593,0,.008,0)
    box(g,m.sill,.588,.002,.588,0,-.0015,0)
    box(g,m.trim,.585,.004,.585,0,-.004,0)
    const field=new THREE.PlaneGeometry(grillePairs*grillePitch*Math.sqrt(3),grilleRows*grillePitch)
    const face=part(g,field,m.vent,'Staggered perforations')
    face.rotation.x=HALF_PI
    face.position.y=-.0062
    cyl(g,m.sill,.00955,.00055,0,-.00644,0,32)
    cyl(g,m.trim,.0085,.002,0,-.007,0,32)
  }
}

function sensor(ceiling,m,x,z,smoke) {
  const g=group(ceiling,smoke?'Ceiling detector':'Occupancy sensor',x,H,z)
  if(smoke) {
    // Stepped ivory shoulder, open lower ring and two rows of shadow gaps
    // seen in rooms-17. No make or exact size is identifiable in that view.
    turned(g,m.cap,[[0,-.015],[.045,-.015],[.051,-.011],[.055,-.005],[.055,.009],[0,.009]],0,0,0)
    cyl(g,m.seal,.0455,.004,0,-.016,0,40)
    turned(g,m.trim,[[0,-.033],[.04,-.033],[.043,-.031],[.044,-.022],[.047,-.021],
      [.047,-.018],[.045,-.017],[0,-.017]],0,0,0)
    cyl(g,m.cell,.0392,.024,0,-.042,0,40)
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6
      box(g,m.trim,.010,.014,.006,.039*Math.sin(t),-.038,.039*Math.cos(t)).rotation.y=t
      box(g,m.cap,.012,.007,.008,.031*Math.sin(t),-.055,.031*Math.cos(t)).rotation.y=t
    }
    turned(g,m.trim,[[.033,-.056],[.038,-.055],[.042,-.05],[.042,-.044],
      [.039,-.042],[.037,-.044]],0,0,0)
    turned(g,m.trim,[[0,-.061],[.022,-.061],[.026,-.058],[.026,-.053],[0,-.053]],0,0,0)
    cyl(g,m.iris,.0025,.002,.016,-.0615,0,14)
  } else {
    box(g,m.trim,.099,.022,.099,0,-.001,0,.003)
    box(g,m.sill,.08,.003,.08,0,-.012,0,.001)
    box(g,m.trim,.076,.004,.076,0,-.014,0,.0018)
    cyl(g,m.sill,.022,.004,0,-.017,0,32)
    const lens=part(g,new THREE.SphereGeometry(.019,24,9),m.lens,'Faceted lens')
    lens.position.y=-.017
    lens.scale.y=.57
    for(const s of [-1,1]){
      cyl(g,m.iris,.0022,.002,s*.028,-.0165,.027,10)
      cyl(g,m.steel,.002,.001,s*.028,-.0165,-.027,10)
    }
  }
}

function suspendedCeiling(ceiling,m) {
  // 600 mm modules anchored between the two inside end faces.
  const pitch=.6, cornerStart=gridZ+4*pitch
  const housing=panelBody()
  const depth=south-north, main=notchZ-north
  box(ceiling,m.seam,east-west,.021,main,(west+east)/2,H+.041,(north+notchZ)/2)
  box(ceiling,m.seam,notchX-west,.021,south-notchZ,(notchX+west)/2,H+.041,(south+notchZ)/2)
  const soffit=(a,b,start,end,drop=.13)=>{
    plaster(ceiling,m.paint,b-a,drop+.038,end-start,(a+b)/2,H-drop/2+.019,(start+end)/2)
  }
  soffit(west,-2.70,north,south)
  soffit(.9,1.5,north,south,.178)
  soffit(2.70,east,north,cornerStart)
  soffit(2.10,east,cornerStart,notchZ)
  soffit(2.10,notchX,notchZ,south)
  // Narrow 15 mm runner flanges (rooms-06). The turned-up lip behind the
  // flange closes the joint so the plenum cannot sparkle between tiles.
  const joint=mat(0xd8d8d5,.81)
  function runner(x,z,length,alongZ) {
    const rail=group(ceiling,'Grid runner',x,H,z,alongZ?0:HALF_PI)
    box(rail,joint,.023,.005,length,0,.0055,0)
    box(rail,m.runner,.015,.008,length,0,alongZ ? .0005 : .0016,0)
  }
  for(const x of [-2.70,.9,1.5,2.1])runner(x,gridZ,depth,true)
  runner(2.7,(cornerStart+north)/2,cornerStart-north,true)
  for(const [endX,z] of [[east,north+.0175],[notchX,south-.0175]]) {
    box(ceiling,m.runner,endX-west,.018,.035,(endX+west)/2,H-.002,z)
  }
  for(let i=-4;i<=0;i++)runner((i+.5)*pitch,gridZ,depth,true)
  for(let j=1;j<14;j++){
    const z=gridZ+(j-7)*pitch,end=z>notchZ?notchX:east
    runner((west+end)/2,z,end-west,false)
  }
  for (let c=-4;c<=4;c++) {
    if(c===2) continue
    for (let r=0;r<14;r++) {
      if(c===4 && r>=11) continue
      const x=c*pitch,z=gridZ+(r-6.5)*pitch
      if (panelCells.some(([a,b])=>a===c&&b===r)) {
        luminaire(ceiling,m,housing,x,z,r===12)
      } else if ((c===-2 && r===3)||(c===3 && r===11)) {
        grille(ceiling,m,x,z,true)
      } else if ((c===3 && r===4)||(c===-3 && r===10)) {
        grille(ceiling,m,x,z,false)
      } else {
        const tile=new THREE.Mesh(new THREE.BoxGeometry(.581,.015,.581,3,1,3),m.tile)
        tile.position.set(x,H+.0145,z)
        ceiling.add(tile)
      }
    }
  }
  sensor(ceiling,m,-.60,2.67,true)
  // Keep the detector on the adjacent tile, clear of the perforated panel.
  sensor(ceiling,m,1.80,gridZ-3.5*pitch,true)
  sensor(ceiling,m,-1.18,3.32,false)
  sensor(ceiling,m,0,-2.07,false)
  ceiling.traverse(o=>{o.castShadow=false})
}

export async function build(ctx) {
  const m = palette()
  const interior = group(ctx.scene, 'Moneta • architectural study')
  const floor = slab(interior, m.floor, outline, -.105, .105)
  floor.name = 'Continuous floor • 55.74 m² gross'
  const walls = group(interior, 'Envelope and glazing')
  const ceiling = group(interior, 'Suspended ceiling')
  ctx.exhibit('room', interior)
  suspendedCeiling(ceiling, m)
  // Hide only the lintels with the ceiling in plan view. The open door and
  // both actual gaps must remain readable looking straight down.
  const headers = group(ceiling, 'Doorway headers')
  envelope(ctx, walls, headers, m)
  observationRoom(ctx, walls, headers, m)
  surfaceShading(interior, m)
  batchTiles(ceiling, m.tile)
  ctx.slot('ceiling', ceiling)
  ctx.slot('walls', walls)
  ctx.slot('floorMat', m.floor)
  ctx.slot('paintMat', m.paint)
}
