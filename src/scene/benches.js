/*
 * Furniture study, in metres. See references/casework/index.json and the Moneta
 * gallery (rooms-02…05). Footprints follow the ScaleLab 6 letting diagram
 * (rooms-14) scaled by advertised area. Hardware details, positions of mobile
 * pedestals, shelf elevations, tray layouts and motion are illustrative.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mat, box, cyl, rod, shadow } from './kit.js'

const HALF_PI = Math.PI / 2
const TAU = Math.PI * 2
const SIDES = [-1, 1]

function mesh(g, geo, material, name) {
  const part = new THREE.Mesh(geo, material)
  part.name = name
  part.castShadow = !material.transparent
  part.receiveShadow = !material.transparent
  g.add(part)
  return part
}

// Compact the many small, rigid parts without losing a pickable moving assembly.
// The shared kit may provide indexed geometry or non-indexed bevels.
function weldRigid(g) {
  const batches = new Map()
  for (const obj of g.children) {
    if (!obj.isMesh || obj.material.transparent || obj.isInstancedMesh) continue
    if (!batches.has(obj.material)) batches.set(obj.material, [])
    batches.get(obj.material).push(obj)
  }
  for (const [material, parts] of batches) {
    if (parts.length <= 1) continue
    const geos = parts.map(p => {
      p.updateMatrix()
      const geo = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()
      return geo.applyMatrix4(p.matrix)
    })
    const joined = mergeGeometries(geos)
    if (joined) {
      mesh(g, joined, material, g.name + ' · fittings')
      g.remove(...parts)
    }
    geos.forEach(geo => geo.dispose())
  }
}

function roundPart(g, material, profile, name, segments = 36) {
  return mesh(g, new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), segments), material, name)
}

function hoop(g, material, radius, thickness, y, name, segments = 48) {
  const ring = mesh(g, new THREE.TorusGeometry(radius, thickness, 8, segments), material, name)
  ring.rotation.x = HALF_PI
  ring.position.y = y
  return ring
}

// Contours in the local XY plane. Use the same path for a plate or for a
// through opening so apertures keep their depth when viewed from the side.
function rectangle(x, y, w, h, r = 0) {
  const shape = new THREE.Shape()
  const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2
  shape.moveTo(a + r, c)
  shape.lineTo(b - r, c)
  if (r) shape.quadraticCurveTo(b, c, b, c + r)
  shape.lineTo(b, d - r)
  if (r) shape.quadraticCurveTo(b, d, b - r, d)
  shape.lineTo(a + r, d)
  if (r) shape.quadraticCurveTo(a, d, a, d - r)
  shape.lineTo(a, c + r)
  if (r) shape.quadraticCurveTo(a, c, a + r, c)
  shape.closePath()
  return shape
}

// Extrude a series of matching outlines. The sloped rocker uses z + slope*y.
// Use front-to-back order around the outer lip and reverse it for a recess.
function outletRim(g, material, sections, smooth = false) {
  const count = sections[0][0].getPoints(4).length
  const strip = new THREE.PlaneGeometry(1, 1, count - 1, sections.length - 1)
  let i = 0
  for (const [shape, z, slope = 0] of sections) {
    for (const p of shape.getPoints(4)) strip.attributes.position.setXYZ(i++, p.x, p.y, z + slope*p.y)
  }
  const geo = smooth ? strip : strip.toNonIndexed()
  geo.computeVertexNormals()
  mesh(g, geo, material, 'Moulded edge')
}

// Two raised emblems sit in shallow rectangular fields in casework-24.
function embossMK(g, face, plastic, relief, x) {
  const y = -.01155, z = .007
  const lip = rectangle(x, y, .0093, .0072), field = rectangle(x, y, .0089, .0068)
  face.holes.push(lip)
  outletRim(g, plastic, [[field, .0069], [lip, z]])
  mesh(g, new THREE.ShapeGeometry(field), plastic, 'Recess').position.z = .0069
  const oval = roundPart(g, relief, [[.00405,-.00013],[.003875,.00013],[.0037,-.00013]], 'MK', 20)
  oval.position.set(x, y, z)
  oval.rotation.x = HALF_PI
  oval.scale.z = .68
  for (const [a,b,c,d] of [
    [-2.32,-1.50,-2.32,1.50], [-2.32,1.50,-1.21,-.51], [-1.21,-.51,-.14,1.50], [-.14,1.50,-.14,-1.50],
    [.65,-1.50,.65,1.50], [.65,-.29,2.4,1.5], [1.01,.06,2.45,-1.50]
  ]) {
    const stroke = box(g, relief, Math.hypot(c-a,d-b)*.001+.00018, .00032, .00023,
      x + (a + c) * .0005, y + (b + d) * .0005, z)
    stroke.rotation.z = Math.atan2(d-b,c-a)
  }
}

// The white chamfer leads to dark sidewalls and a recessed back.
function outletOpening(g, face, plastic, shade, x, y, w, h) {
  const lip = rectangle(x,y,w,h), wall = rectangle(x,y,w-.0009,h-.0009)
  face.holes.push(lip)
  outletRim(g, plastic, [[wall, .0047], [lip, .007]])
  outletRim(g, shade, [[wall, .0005], [wall, .0047]])
  mesh(g, new THREE.ShapeGeometry(wall), shade, 'Recess').position.z = .0005
}

function outletRocker(g, face, plastic, shade, red, x) {
  const lip = rectangle(x, .0188, .01365, .02645, .0036)
  face.holes.push(lip)
  outletRim(g, shade, [[lip, .002], [lip, .007]])
  mesh(g, new THREE.ShapeGeometry(lip,4), shade, 'Rocker recess').position.z = .002

  const back = rectangle(x, .01892, .01265, .02614, .0031)
  const shoulder = rectangle(x, .018205, .01275, .02487, .0031)
  const front = rectangle(x, .018205, .01115, .02327, .0023)
  const slope = .18, z = .01174 - .02984*slope
  outletRim(g, shade, [[back, .0069], [back, .002]])
  outletRim(g, plastic, [[front, z, slope], [shoulder, .00619, .144], [back, .0069]], true)
  const cap = new THREE.ShapeGeometry(front,4)
  cap.applyMatrix4(new THREE.Matrix4().makeShear(0,0,0,slope,0,0))
  mesh(g, cap, plastic, 'Rocker').position.z = z

  // The red inset sits across the short sloped top, above the white face.
  const mark = box(g, red, .007, .00008, .00365, x, .03130, .00888)
  mark.rotation.x = Math.atan2(.03199 - .03064, .0106 - .0069)
}

// Two halves of a shallow dome leave a real gap over the dark seat.
function screwHead(g, metal, shade, x, rotation) {
  const z = .0071, r = .00325, slot = .00042
  rod(g, shade, .00357, [x,0,.0069], [x,0,z], 20)
  const half = new THREE.SphereGeometry(r, 10, 4, 0, Math.PI, 0, Math.acos(slot/r))
  const cut = new THREE.CircleGeometry(Math.sqrt(r*r-slot*slot), 10, 0, Math.PI)
  cut.scale(1,.31,1).rotateX(HALF_PI).translate(0,slot,0)
  for (const turn of [0, Math.PI]) {
    const head = mesh(g, half, metal, 'Screw head')
    const wall = mesh(g, cut, shade, 'Slot')
    head.position.set(x, 0, z)
    wall.position.copy(head.position)
    head.scale.z = .31
    head.rotation.z = wall.rotation.z = rotation + turn
  }
}

// A single template is shared by the wall channels, island and partition.
// Coordinates give the middle of the back face, with +Z toward the visitor.
let socketTemplate
export function socket(parent, x, y, z) {
  if (!socketTemplate) socketTemplate = makeOutlet()
  const copy = socketTemplate.clone()
  copy.position.set(x,y,z)
  parent.add(copy)
  return copy
}

function makeOutlet() {
  const s = group(null, 'Double outlet')
  const plastic = mat(0xf6f5f2, .30), relief = mat(0xe4e3df, .28)
  const shade = mat(0x131314, .94), metal = mat(0xb7bdc0, .14, .94)
  const red = mat(0xd41606, .63)

  // Outer size from casework-23, visible feature positions from casework-24.
  const face = rectangle(0, 0, .143, .083, .00485)
  const lip = rectangle(0, 0, .1452, .0852, .00595)
  const edge = rectangle(0, 0, .146, .086, .00635)
  const rear = rectangle(0, 0, .144, .084, .00535)
  outletRim(s, plastic, [[face,.007], [lip,.00668], [edge,.0055], [edge,.001], [rear,0]], true)
  mesh(s, new THREE.ShapeGeometry(rear,4), plastic, 'Back').rotation.y = Math.PI
  // The projected openings share a small offset in the fitted photo.
  for (const side of SIDES) {
    const x = side * .0405 + .0008
    outletOpening(s, face, plastic, shade, x, .00148, .00615, .00991)
    for (const d of SIDES) outletOpening(s, face, plastic, shade, x + d*.0111, -.0207, .0085, .0062)
    embossMK(s, face, plastic, relief, x)
    outletRocker(s, face, plastic, shade, red, side * .00875)
    screwHead(s, metal, shade, side * .060, side < 0 ? .55 : .20)
  }
  mesh(s, new THREE.ShapeGeometry(face,4), plastic, 'Logic Plus K2747WHI face').position.z = .007
  weldRigid(s)
  return s
}

// Subtle, repeatable grain. Red is relief, green is roughness. The blue
// channel stays white so the same texture is also a packed glTF metal map.
function grain(brushed = false) {
  const width = 256, height = brushed ? 512 : 256
  const data = new Uint8Array(width * height * 4)
  let seed = 26753
  function noise() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let y = 0; y < height; y++) {
    const line = noise()
    for (let x = 0; x < width; x++) {
      const sample = brushed ? line * .73 + noise() * .27 : noise()
      const i = 4 * (y * width + x)
      data[i] = sample * 255
      data[i + 1] = 170 + sample * 85
      data[i + 2] = data[i + 3] = 255
    }
  }
  const map = new THREE.DataTexture(data, width, height)
  map.name = brushed ? 'Fine parallel brush marks' : 'Moulded seat grain'
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(brushed ? 2 : 5, 2)
  map.generateMipmaps = true
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return { roughnessMap: map, metalnessMap: map, bumpMap: map, bumpScale: brushed ? .000025 : .00009 }
}

function palette() {
  const steelGrain = grain(true)
  return {
    top: mat(0xe4e4de, .37, .04),
    core: mat(0x303436, .47, .12),
    steel: mat(0xc6cbcc, .37, .16),
    sides: mat(0xc9cdd0, .50, .09),
    enamel: mat(0xe1e4e6, .36, .07),
    pale: mat(0xf0f0ea, .39, .07),
    rail: mat(0xb7c0c6, .31, .55),
    polish: mat(0xb6b9bc, .125, .94),
    satin: mat(0xb3bbbf, .265, .68),
    brush: mat(0xbec4c6, .37, .73, steelGrain),
    basin: mat(0xadb5bd, .318, .75, steelGrain),
    recess: mat(0x525e66, .64, .1),
    dark: mat(0x202427, .46, .06),
    tyre: mat(0x616668, .62, .04),
    hub: mat(0xd9d8d1, .42, .04),
    rubber: mat(0x2f3032, .61),
    skin: mat(0x393a3b, .68, 0, grain()),
    porcelain: mat(0xfaf9f4, .26),
    tap: mat(0x287a46, .22, .05),
    blue: mat(0x308dc3, .32, .03),
    templates: new Map(),
    tray: mat(0xb3c2ca, .6, .05)
  }
}

// Low-profile worktop with a thin dark exposed core visible around each edge.
function slab(g, m, start, end, depth, width = 1.8) {
  const n = Math.ceil((end - start) / width)
  const span = (end - start) / n
  const x = (start + end) / 2
  box(g, m.steel, end - start - .018, .010, depth - .042, x, .875)
  box(g, m.core, end - start, .017, depth, x, .8885, 0, .0013)
  for (let i = 0; i < n; i++) {
    box(g, m.top, span - .0006, .003, depth - .0006, start + span * (i + .5), .8985, 0, .00052)
  }
}

function frame(g, m, stations, island = false) {
  const start = stations[0], end = stations.at(-1)
  const center = (start + end) * .5
  const spine = island ? 0 : -.324
  const reach = island ? .659 : .337
  const directions = island ? SIDES : [1]
  box(g, m.steel, end - start, .06, .03, center, .84, spine)
  box(g, m.sides, end - start, .681, .016, center, .469, spine)
  for (const side of directions) {
    box(g, m.steel, end - start, .06, .03, center, .84, side * (reach - .036))
  }

  // The Babraham end view shows closed, chamfered webs at both corners,
  // a narrow face plate, square rail caps and small recessed levelling feet.
  const key = island ? 'Double cantilever' : 'Single cantilever'
  if (!m.templates.has(key)) {
    const support = group(null, 'Powder-coated cantilever')
    const length = island ? 2 * reach : reach - spine + .026
    const mid = island ? 0 : reach - length / 2
    const w = island ? .064 : .030
    const outline = new THREE.Shape()
    outline.moveTo(island ? -w - .072 : -w, .083)
    outline.lineTo(w + .072, .083)
    outline.lineTo(w, .155)
    outline.lineTo(w, .739)
    outline.lineTo(w + .072, .811)
    outline.lineTo(island ? -w - .072 : -w, .811)
    if (island) {
      outline.lineTo(-w, .739)
      outline.lineTo(-w, .155)
    }
    outline.closePath()
    const web = mesh(support, new THREE.ExtrudeGeometry(outline, {
      depth: .027, bevelThickness: .001, bevelSize: .001, bevelSegments: 1
    }), m.steel, 'Reinforced web')
    web.rotation.y = -HALF_PI
    web.position.set(.0135, 0, spine)
    for (const y of [.054, .84]) {
      box(support, m.steel, .03, .06, length, 0, y, mid, .001)
      for (const s of directions) {
        box(support, m.rail, .029, .059, .0016, 0, y, s * (reach + .0007))
        box(support, m.sides, .028, .058, .003, 0, y, s * (reach + .0028), .001)
      }
    }
    for (const z of [mid - length * .5 + .024, mid + length * .5 - .024]) {
      cyl(support, m.dark, .018, .007, 0, .0035, z, 12)
      cyl(support, m.steel, .016, .004, 0, .009, z, 12)
      cyl(support, m.satin, .006, .013, 0, .0175, z, 12)
      cyl(support, m.satin, .0105, .006, 0, .021, z, 6)
    }
    shadow(support, 0, 0, mid, .19, length + .13, .32)
    weldRigid(support)
    m.templates.set(key, support)
  }
  for (const x of stations) {
    const support = m.templates.get(key).clone()
    support.position.x = x
    g.add(support)
    if (island && (x === start || x === end)) {
      const side = x === start ? -1 : 1
      const cap = group(support, 'Post cover', side * .016, 0, 0, side * HALF_PI)
      box(cap, m.sides, .115, .691, .003, 0, .447, 0, .001)
      for (const y of [.076,.819]) {
        box(cap, m.steel, .128, .039, .004, 0, y, 0, .001)
        for (const d of SIDES) {
          rod(cap, m.satin, .0055, [d*.045,y,.002], [d*.045,y,.004], 12)
          rod(cap, m.recess, .002, [d*.045,y,.004], [d*.045,y,.0043], 6)
        }
      }
      weldRigid(cap)
    }
  }
}

function trunking(g, m, start, end, sockets) {
  const x = (start + end) * .5
  const w = end - start
  // Three sections and angled outer covers from casework-22.
  const run = group(g, 'Challenger service strip')
  const section = new THREE.Shape()
  section.moveTo(-.3744,.9026)
  section.lineTo(-.346,.9026)
  section.lineTo(-.3256,.923)
  section.lineTo(-.3256,1.048)
  section.lineTo(-.346,1.0684)
  section.lineTo(-.3744,1.0684)
  section.closePath()
  const housing = group(run, 'Challenger housing')
  const strip = mesh(housing, new THREE.ExtrudeGeometry(section, {
    depth: w - .016, bevelThickness: .0008, bevelSize: .0006, bevelSegments: 1
  }), m.pale, 'Angled channel')
  strip.rotation.y = -HALF_PI
  strip.position.x = end - .008
  box(run, m.enamel, w - .014, .089, .002, x, .987, -.324, .0005)
  for (const y of [.9415, 1.0325]) {
    box(run, m.rail, w - .012, .0011, .001, x, y, -.324)
    box(run, m.pale, w - .012, .0012, .002, x, y + Math.sign(y - .987) * .0013, -.324)
  }
  for (const at of [start + .004, end - .004]) {
    box(housing, m.pale, .008, .167, .05, at, .9855, -.35, .002)
  }
  for (let at = start + 1.5; at < end - .1; at += 1.5) {
    if (sockets.every(s => Math.abs(s - at) > .09)) box(run, m.rail, .00075, .089, .0003, at, .987, -.32294)
  }
  weldRigid(run)
  sockets.forEach(at => socket(g, at, .987, -.323))
}

// The wall view looking towards the entrance also shows a small faceplate
// with one dark opening and one blank insert next to the wash station.
function dataPlate(g, m, x) {
  const plate = group(g, 'Wall data outlet', x, .987, -.323)
  box(plate, m.pale, .086, .086, .006, 0, 0, .003, .0014)
  for (const s of SIDES) {
    box(plate, m.steel, .025, .049, .001, s*.0127, 0, .0064)
    box(plate, m.pale, .0238, .048, .0014, s*.0127, 0, .0071)
    box(plate, m.rail, .014, .0015, .0005, s*.0127, .015, .0079)
    rod(plate, m.satin, .0032, [s*.034,0,.006], [s*.034,0,.007], 12)
    box(plate, m.recess, .0057, .0007, .0002, s*.034, 0, .0071).rotation.z = .25 * s
  }
  box(plate, m.steel, .019, .021, .002, -.0127, -.004, .0086)
  box(plate, m.dark, .014, .0105, .001, -.0127, -.004, .0098)
  box(plate, m.dark, .006, .002, .001, -.0127, -.010, .0098)
  box(plate, m.enamel, .019, .021, .002, .0127, -.004, .0086)
  weldRigid(plate)
}

// Perforations in the shelf standards are stamped into a single geometry so
// details remain visible at close range without hundreds of separate draws.
function standards(g, m, width, heights, divideBays = false) {
  const lo = 1.193, hi = heights[1] + .23
  const n = Math.ceil((width - .1) / 1.17)
  const slots = []
  const section = group(g, 'Slotted shelf standards')
  box(section, m.pale, width - .06, .033, .012, 0, hi - .0165, -.369, .001)
  box(section, m.steel, width - .062, .0028, .002, 0, hi - .003, -.362)
  for (let i = 0; i <= n; i++) {
    const x = (width - .108) * (i / n - .5)
    if (i < n) {
      for (let j = 0; j < 5; j++) {
        const px = x + (width - .108) / n * (.1 + .2 * j)
        rod(section, m.satin, .0043, [px, hi-.016,-.363], [px,hi-.016,-.361], 8)
        rod(section, m.recess, .00185, [px, hi-.016,-.361], [px,hi-.016,-.3608], 6)
      }
    }
    box(section, m.pale, .028, hi - lo, .017, x, (lo + hi) / 2, -.366, .0012)
    for (let y = hi - .04; y > lo + .015; y -= .031) {
      for (const s of SIDES) {
        const l = x + s * .006 - .0015, r = l + .003, z = -.3571, b = y - .015
        slots.push(l, b, z, r, b, z, r, y, z, l, b, z, r, y, z, l, y, z)
      }
    }
    for (const h of heights) {
      box(section, m.steel, .006, .022, .212, x, h - .027, -.25)
      const brace = box(section, m.steel, .006, .014, .143, x, h - .06, -.293)
      brace.rotation.x = -.508
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(slots, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(slots.length / 3 * 2), 2))
  geo.computeVertexNormals()
  mesh(section, geo, m.recess, 'Stamped openings')
  // The repeated dividers along the west wall are especially visible in
  // rooms-03. Both shelf levels have a rounded stop at each end as well.
  const cover = new THREE.Shape()
  cover.moveTo(0, 0)
  cover.lineTo(.217, 0)
  cover.lineTo(.217, .118)
  cover.lineTo(.033, .118)
  cover.quadraticCurveTo(0, .118, 0, .085)
  cover.closePath()
  const endProfile = new THREE.ExtrudeGeometry(cover, {
    depth: .003, bevelEnabled: true, bevelSize: .0005, bevelThickness: .0005,
    bevelSegments: 1, curveSegments: 7
  })
  for (const h of heights) {
    box(section, m.pale, width - .093, .0015, .2265, 0, h - .01525, -.2435)
    box(section, m.core, width - .092, .0115, .227, 0, h - .00875, -.2435, .0005)
    box(section, m.pale, width - .093, .003, .2265, 0, h - .0015, -.2435, .0005)
    for (let i=0; i<=n; i++) {
      if (!divideBays && i !== 0 && i !== n) continue
      const x = (width - .108) * (i / n - .5)
      const bookend = mesh(section, endProfile, m.steel, 'Rounded shelf end')
      bookend.rotation.y = HALF_PI
      bookend.position.set(x - .0015, h + .0005, -.138)
    }
  }
}

function islandSpine(g, m) {
  // 92 mm wide spine and split, 200 mm deep shelves. The shelf positions allow
  // the glassware to sit directly on the finished surface at 1.41 and 1.79 m.
  const spine = group(g, 'Island service spine', 1.1105)
  for (const x of [-.845, .845]) {
    box(spine, m.steel, .066, .948, .092, x, 1.374, 0, .002)
    box(spine, m.pale, .067, .005, .093, x, 1.8505, 0, .001)
    for (const s of SIDES) {
      // Recessed longitudinal strips and lip on the extruded uprights.
      for (const d of SIDES) {
        box(spine, m.recess, .003, .946, .001, x+d*.0329, 1.374, s*.036)
        box(spine, m.rail, .0025, .946, .0025, x+d*.0335, 1.374, s*.039)
      }
      box(spine, m.rail, .0042, .946, .001, x, 1.374, s*.0462)
      box(spine, m.sides, .074, .008, .048, x, .904, s * .067)
      for (const d of SIDES) cyl(spine, m.satin, .0046, .0028, x+d*.023, .9092, s*.076, 10)
      for (const y of [1.41, 1.79]) {
        box(spine, m.steel, .041, .021, .203, x, y - .0285, s * .1455, .0012)
        const gusset = new THREE.Shape()
        gusset.moveTo(0, 0)
        gusset.lineTo(.051, 0)
        gusset.lineTo(.039, .003)
        gusset.lineTo(0, .047)
        gusset.closePath()
        const brace = mesh(spine, new THREE.ExtrudeGeometry(gusset, {
          depth: .030, bevelEnabled: false
        }), m.steel, 'Cantilever bracket')
        brace.rotation.y = -s * HALF_PI
        brace.position.set(x+s*.015, y, s*.045)
        rod(spine, m.rail, .007, [x, y-.028, s*.247], [x, y-.028, s*.2485], 12)
        rod(spine, m.recess, .0035, [x, y-.028, s*.2485], [x, y-.028, s*.249], 6)
      }
    }
  }
  for (const s of SIDES) {
    for (const y of [1.41, 1.79]) {
      box(spine, m.steel, 1.769, .015, .2, 0, y - .0105, s * .146, .0012)
      box(spine, m.pale, 1.769, .003, .2, 0, y - .0015, s * .146, .0006)
      box(spine, m.rail, 1.765, .0022, .0015, 0, y - .013, s * .246)
      box(spine, m.steel, 1.643, .007, .018, 0, y - .0215, s * .230)
      box(spine, m.sides, 1.617, .030, .01, 0, y + .014, s * .046)
    }
    const duct = group(spine, 'Angled service channel', 0, 1.31, s * .088, s > 0 ? 0 : Math.PI)
    duct.rotation.order = 'YXZ'
    duct.rotation.x = -.185
    box(duct, m.steel, 1.618, .135, .049, 0, 0, 0, .002)
    box(duct, m.pale, 1.602, .108, .003, 0, 0, .025)
    for (const x of [-.53, 0, .53]) socket(duct, x, 0, .0265)
    for (const x of [-.265, .265]) box(duct, m.rail, .001, .106, .001, x, 0, .0266)
    for (const edge of SIDES) {
      box(duct, m.rail, 1.601, .002, .0027, 0, edge*.055, .025)
      box(duct, m.steel, 1.610, .006, .006, 0, edge*.059, .026, .001)
    }
    weldRigid(duct)
  }
  box(spine, m.steel, 1.621, .035, .125, 0, 1.369)
}

// Room lighting only. The local projection follows a moving drawer, including
// its two mounting pads, without adding shadow cards to the exported assembly.
function frontFinish(m, width, height, x, y) {
  if (!m.roomShading) return m.enamel
  const key = 'pull-' + width + '-' + height
  if (m.templates.has(key)) return m.templates.get(key)
  const paint = m.enamel.clone()
  paint.customProgramCacheKey = () => 'cabinet-front-1'
  paint.onBeforeCompile = function(shader) {
    if (this.defines?.MONETA_OBJECT_VIEW) return
    shader.uniforms.frontProfile = { value: new THREE.Vector4(width/2, height/2, x, y) }
    shader.vertexShader = 'varying vec4 vFront;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 across = vec3(1.,0.,0.);
      #ifdef USE_INSTANCING
        across = mat3(instanceMatrix) * across;
      #endif
      vFront = vec4(position, (mat3(modelMatrix) * across).z);
    `)
    shader.fragmentShader = 'varying vec4 vFront; uniform vec4 frontProfile;\n' + shader.fragmentShader.replace('#include <aomap_fragment>', `
      #include <aomap_fragment>
      // Cupboard doors share one mesh. Drawer panels have their own origin.
      vec2 halfPanel = frontProfile.xy;
      bool pair = frontProfile.z > 0.;
      vec2 offset = pair ? vec2(sign(vFront.x), 1.) : vec2(0.);
      vec2 panel = vFront.xy - offset * vec2(halfPanel.x + .0025, .45);
      vec2 pull = vFront.xy - vec2(offset.x * frontProfile.z, frontProfile.w);
      vec2 pad = max(abs(vec2(abs(pull.x)-.089,pull.y)) - vec2(.006,.008), vec2(0.));
      vec2 bar = vec2(max(abs(pull.x - .037*vFront.w)-.091, 0.), pull.y + .018);
      vec2 edge = halfPanel - abs(panel);
      float shade = .45 / (1. + dot(pad,pad)/.000033)
                  + .28 * exp2(-dot(bar,bar)/.00031)
                  + .29 * (1. - smoothstep(.0004, .00185, min(edge.x,edge.y)));
      shade = min(shade, .7) * smoothstep(.001, .007, vFront.z - (pair ? .266 : 0.));
      reflectedLight.indirectDiffuse *= 1. - shade;
      reflectedLight.indirectSpecular *= 1. - .75*shade;
      reflectedLight.directDiffuse *= 1. - .8*shade;
      reflectedLight.directSpecular *= 1. - .45*shade;
    `)
  }
  m.templates.set(key, paint)
  return paint
}

function wheelShade(material) {
  material.customProgramCacheKey = () => 'cabinet-wheel-1'
  material.onBeforeCompile = function(shader) {
    if (this.defines?.MONETA_OBJECT_VIEW) return
    shader.vertexShader = 'varying float vWheelY;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vWheelY = position.y;
    `)
    shader.fragmentShader = 'varying float vWheelY;\n' + shader.fragmentShader.replace('#include <aomap_fragment>', `
      #include <aomap_fragment>
      float shade = .16 + .32 * smoothstep(.03, .08, vWheelY)
                      + .42 * (1. - smoothstep(.0, .028, vWheelY));
      reflectedLight.indirectDiffuse *= 1. - shade;
      reflectedLight.indirectSpecular *= 1. - .8*shade;
    `)
  }
}

// Project the actual castor positions onto the existing floor card. Scale
// comes from its transform, so all three cabinet widths share this shader.
function toeShadow(material) {
  material.customProgramCacheKey = () => 'cabinet-shadow-1'
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vCastor;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float span = length(modelMatrix[0].xyz);
      vCastor = vec3(position.x * span, -.9 * position.y, span / 3.06);
    `)
    shader.fragmentShader = 'varying vec3 vCastor;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 p = vec2(abs(vCastor.x) - vCastor.z, vCastor.y);
      vec2 margin = max(vec2(p.x, abs(p.y) - .275), vec2(0.));
      vec2 hub = vec2(p.x + .057, p.y - .017) - sign(p.y)*vec2(.0083, .21);
      float base = .115 * (1. - smoothstep(0., .055, length(margin)));
      float contact = .49 * exp2(-dot(hub, hub)/.00062);
      diffuseColor.a += (1. - diffuseColor.a) * (base + contact);
    `)
  }
}

// The pull is an aluminium bar with two short returns and a rolled edge.
function pull(g, m, x, y, z) {
  for (const dx of [-.089, .089]) {
    box(g, m.satin, .0145, .018, .0018, x + dx, y, z + .0009)
    box(g, m.satin, .012, .0167, .031, x + dx, y, z + .016, .0012)
  }
  box(g, m.satin, .194, .017, .012, x, y, z + .033, .0025)
  box(g, m.satin, .190, .0012, .0012, x, y + .0054, z + .0389)
}

// Short knuckles visible in the edge gap of the cupboard doors.
function hinge(g, m, x, y, z) {
  cyl(g, m.rail, .0028, .054, x, y, z, 8)
  for (const d of [-1,0,1]) cyl(g, m.satin, .0045, .0164, x, y + d*.0175, z, 8)
}

// Only the wide cupboards have the small round chrome lock of casework-20.
function cupboardLock(g, m, x, y) {
  rod(g, m.recess, .011, [x,y,.275], [x,y,.2765], 18)
  rod(g, m.satin, .0105, [x,y,.2765], [x,y,.278], 18)
  rod(g, m.recess, .0076, [x,y,.278], [x,y,.27835], 18)
  rod(g, m.satin, .0068, [x,y,.27835], [x,y,.279], 18)
  box(g, m.recess, .0019, .0096, .0003, x, y, .2791)
  box(g, m.recess, .0015, .0032, .0003, x + .0013, y + .001, .2791)
}

export function caster(g, m, x, z, angle) {
  const key = z > 0 ? 'locking castor' : 'rear castor'
  if (m.templates.has(key)) {
    const copy = m.templates.get(key).clone()
    copy.position.set(x, 0, z)
    copy.rotation.set(0, angle, 0)
    g.add(copy)
    return
  }
  const wheel = group(g, 'Swivel castor', x, 0, z, angle)
  box(wheel, m.satin, .047, .004, .052, 0, .108, 0)
  cyl(wheel, m.pale, .021, .014, 0, .099, 0, 12)
  cyl(wheel, m.satin, .018, .004, 0, .091, 0, 12)
  box(wheel, m.pale, .027, .011, .048, 0, .084, .008)
  box(wheel, m.satin, .010, .055, .025, 0, .061, .012).rotation.x = -.3
  for (const s of SIDES) {
    // Two separate rolling surfaces, inset pale hubs, no exposed axle.
    const tire = roundPart(wheel, m.tyre, [
      [0,.005], [.0375,.005], [.0395,.007], [.0395,.020], [.037,.022], [.032,.022]
    ], 'Twin tread', 16)
    const hub = roundPart(wheel, m.hub, [
      [.032,.021], [.032,.023], [.030,.024], [0,.0247]
    ], 'Inset hub', 16)
    for (const part of [tire, hub]) {
      part.rotation.z = -s * HALF_PI
      part.position.set(0,.0395,.019)
    }
  }
  if (z > 0) {
    box(wheel, m.satin, .009, .021, .045, 0, .065, .048).rotation.x = .33
    box(wheel, m.tyre, .027, .006, .021, 0, .063, .070).rotation.x = .30
    for (const off of [-.005,0,.005]) {
      box(wheel, m.tyre, .025, .0018, .0016, 0, .0663 - off*.3, .071 + off).rotation.x = .30
    }
  }
  weldRigid(wheel)
  m.templates.set(key, wheel)
}

// A tray with dividers, visible only when the corresponding drawer slides out.
function drawer(ctx, bank, m, y, width, height, index, sliders) {
  const key = 'drawer-' + width + '-' + index
  if (m.templates.has(key)) {
    const clone = m.templates.get(key).clone()
    clone.position.y = y
    bank.add(clone)
    ctx.exhibit('drawer', clone)
    sliders.set(clone, { open: false, t: 0 })
    return
  }
  const part = group(bank, 'Sliding drawer ' + (index + 1), 0, y)
  part.userData.dynamic = true
  const w = width - .06
  const h = height - .04
  const floor = -h * .5
  const paint = frontFinish(m, width - .005, height - .0038, 0, height/2 - .047)
  box(part, paint, width - .005, height - .0038, .018, 0, 0, .266, .0015)
  pull(part, m, 0, height / 2 - .047, .275)
  box(part, m.tray, w, .011, .489, 0, floor, .0125)
  for (const s of SIDES) {
    box(part, m.tray, .008, h, .489, s * (w / 2 - .004), 0, .0125)
    box(part, m.tray, .009, .004, .488, s * (w / 2 - .004), h*.5, .012, .0015)
    // Recessed track between two rolled lips on the telescoping runner.
    box(part, m.rail, .005, .026, .468, s * (w / 2 + .0025), floor + .025, .004)
    for (const off of [-.0115,.0115]) {
      box(part, m.rail, .003, .003, .468, s*(w/2 + .006), floor + .025 + off, .004)
    }
    for (const offset of [-.147,0,.147,.206]) {
      const rim = s * (w/2+.005)
      rod(part, m.tray, .003, [rim,floor+.025,offset], [rim+s*.0014,floor+.025,offset], 8)
    }
    const hx = s * .089, hy = height * .5 - .047
    rod(part, m.rail, .0044, [hx,hy,.255], [hx,hy,.2571], 12)
    box(part, m.tray, .006, .0009, .0003, hx, hy, .25495).rotation.z = s*.34
  }
  box(part, m.tray, w, h, .01, 0, 0, -.236)
  if (index < 2) {
    for (const dx of (index ? [0] : [-.24, 0, .24])) {
      box(part, m.tray, .0045, .067, .488, dx * w, floor + .037, .013, .0012)
    }
  }
  weldRigid(part)
  // Only the satin pull should move a drawer when picked directly.
  part.children.find(o => o.material === m.satin).userData.actionIndex = 0
  m.templates.set(key, part)
  ctx.exhibit('drawer', part)
  sliders.set(part, { open: false, t: 0 })
}

function pedestal(ctx, g, m, sliders, x, z, width, drawers = false, rotation = 0) {
  const key = 'cupboard-' + width
  if (!drawers && m.templates.has(key)) {
    const copy = m.templates.get(key).clone()
    copy.position.set(x,0,z)
    // A cabinet facing the opposite aisle may clone to Euler (π, 0, π).
    // Reset all axes so each set of handles faces its own aisle.
    copy.rotation.set(0, rotation, 0)
    g.add(copy)
    return
  }
  const p = group(g, drawers ? 'Four-drawer pedestal' : 'Mobile cabinet', x, 0, z, rotation)
  // 550 mm finished depth, 790 mm including 110 mm of mobile base.
  for (const s of SIDES) {
    box(p, m.sides, .017, .652, .531, s * (width - .017) / 2, .45, -.0095)
    for (const d of SIDES) caster(p, m, s * (width / 2 - .057), d * .21, s * d * .45)
  }
  box(p, m.sides, width - .034, .652, .014, 0, .45, -.268)
  for (const y of [.117,.783]) box(p, m.sides, width, .014, .550, 0, y, 0, .001)
  if (drawers) {
    let edge = .775
    for (const [i, h] of [.15, .15, .15, .20].entries()) {
      drawer(ctx, p, m, edge - h / 2, width, h, i, sliders)
      edge -= h
      for (const s of SIDES) box(p, m.recess, .0055, .028, .49, s*(width*.5-.01975), edge+.045, .001)
      if (i < 3) box(p, m.recess, width - .034, .01, .014, 0, edge, .245)
    }
  } else {
    box(p, m.recess, width - .034, .65, .006, 0, .45, .252)
    const paint = frontFinish(m, width/2 - .005, .646, .123, .729)
    for (const s of SIDES) {
      box(p, paint, width / 2 - .005, .646, .018, s * width / 4, .45, .266, .0015)
      pull(p, m, s * .123, .729, .275)
      for (const y of [.191, .71]) hinge(p, m, s * (width / 2 - .001), y, .256)
    }
    if (width > 1) cupboardLock(p, m, .044, .698)
  }
  const contact = shadow(p, 0, 0, 0, width * 1.53, .9, .45)
  if (m.roomShading) toeShadow(contact.material)
  weldRigid(p)
  if (!drawers) m.templates.set(key, p)
}

// Five polished legs taper toward the swivel glides. The front views in
// casework-06 and visuals-01 show a slim chrome ring on separate black ribs.
function stoolLeg(m) {
  const spoke = group(null, 'Cast leg')
  const shape = new THREE.Shape()
  shape.moveTo(.018, .079)
  shape.quadraticCurveTo(.140, .083, .278, .043)
  shape.lineTo(.276, .055)
  shape.quadraticCurveTo(.152, .106, .018, .105)
  shape.closePath()
  const casting = new THREE.ExtrudeGeometry(shape, {
    depth: .030, curveSegments: 7, bevelEnabled: true, bevelSize: .004, bevelThickness: .004,
    bevelSegments: 2
  })
  const vertices = casting.attributes.position
  for (let i=0; i<vertices.count; i++) {
    const taper = 1.44 - .38 * THREE.MathUtils.smoothstep(vertices.getX(i),.015,.277)
    vertices.setZ(i,(vertices.getZ(i) - .015) * taper)
  }
  mesh(spoke, casting, m.polish, 'Cast aluminium spoke')
  // Each leg terminates in a tapered metal socket over a low, stepped glide.
  roundPart(spoke, m.polish, [
    [.015,.018], [.019,.018], [.019,.024], [.0165,.049], [.016,.052], [0,.052]
  ], 'Glide ferrule', 18).position.x = .266
  roundPart(spoke, m.rubber, [
    [0,0], [.019,0], [.023,.002], [.0245,.005], [.0245,.013], [.022,.017],
    [.018,.017], [.018,.019], [0,.019]
  ], 'Rubber glide', 18).position.x = .266
  shadow(spoke, .266, 0, 0, .087, .087, .52)
  weldRigid(spoke)
  return spoke
}

function footrest(s, m) {
  roundPart(s, m.dark, [
    [.0215,.176], [.027,.176], [.028,.186], [.035,.188], [.037,.197],
    [.041,.201], [.041,.222], [.033,.225], [.033,.238], [.028,.239],
    [.028,.243], [.0215,.243]
  ], 'Footrest collar', 24)
  // The footrest appears a little wider than the 400 mm pad in visuals-01.
  const radius = .217
  hoop(s, m.polish, radius, .0085, .242, 'Chrome footrest', 64)
  const rib = new THREE.Shape()
  rib.moveTo(.030,.187)
  rib.quadraticCurveTo(.054,.208,.088,.208)
  rib.lineTo(radius,.213)
  rib.lineTo(radius,.233)
  rib.lineTo(.184,.233)
  rib.quadraticCurveTo(.166,.225,.129,.225)
  rib.lineTo(.031,.225)
  rib.closePath()
  const bracket = new THREE.ExtrudeGeometry(rib, {
    depth:.022, bevelEnabled:true, bevelThickness:.001, bevelSize:.001, bevelSegments:1, curveSegments:4
  })
  bracket.translate(0,0,-.011)
  for (let i = 0; i < 4; i++) {
    const angle = (i + .5) * HALF_PI
    mesh(s, bracket, m.dark, 'Footrest support').rotation.y = angle
    cyl(s, m.dark, .012, .023, radius*Math.cos(angle), .2225, -radius*Math.sin(angle), 14)
  }
}

function stool(ctx, scene, m, stools, x, z, yaw, start) {
  const s = group(scene, 'LABSIT stool', x, 0, z, yaw)
  ctx.exhibit('stool', s)
  ctx.block(x - .286, z - .286, x + .286, z + .286)
  cyl(s, m.polish, .0215, .298, 0, .239, 0, 32)
  roundPart(s, m.dark, [
    [.0215,.386], [.023,.387], [.023,.390], [.021,.392], [.012,.392]
  ], 'Column seal', 24)
  roundPart(s, m.polish, [
    [0,.060], [.026,.060], [.028,.063], [.028,.078], [.034,.082], [.034,.099], [.026,.105], [.021,.106]
  ], 'Cast hub', 24)
  if (!m.templates.has('leg')) m.templates.set('leg',stoolLeg(m))
  const base = group(s, 'Glide and cast base')
  // Keep the batched legs inside the landmark used by the object viewer.
  base.userData.layer = 'stoolBase'
  for (let i = 0; i < 5; i++) {
    const spoke = m.templates.get('leg').clone()
    spoke.rotation.y = i * TAU / 5
    base.add(spoke)
  }
  footrest(s, m)
  const seat = group(s, 'Adjustable seat', 0, start)
  seat.userData.dynamic = true
  roundPart(seat, m.skin, [
    [.197,-.039], [.1997,-.038], [.200,-.036], [.194,-.010], [.192,-.006],
    [.188,-.0035], [.182,-.002], [.163,-.001], [.127,-.0004], [0,0]
  ], 'Moulded upholstery', 64)
  roundPart(seat, m.dark, [
    [.191,-.048], [.196,-.047], [.199,-.039], [.198,-.038]
  ], 'Edge seam', 64)
  roundPart(seat, m.rubber, [
    [0,-.079], [.121,-.077], [.139,-.075], [.149,-.072], [.193,-.047], [.192,-.045]
  ], 'Seat shell', 64)
  const release = group(seat, 'Height release')
  release.userData.actionIndex = 0
  const lever = .121
  hoop(release, m.polish, lever, .0033, -.093, 'Lift release ring', 56)
  for (let i=0; i<3; i++) {
    const a = i * TAU / 3
    rod(release, m.polish, .0028, [.101*Math.cos(a),-.076,.101*Math.sin(a)],
      [lever*Math.cos(a),-.093,lever*Math.sin(a)], 8)
  }
  weldRigid(release)
  roundPart(seat, m.dark, [
    [.012,-.105], [.016,-.105], [.016,-.099], [.021,-.098], [.021,-.094],
    [.033,-.092], [.037,-.085], [.043,-.080], [.043,-.076]
  ], 'Under-seat coupling', 24)
  const lift = cyl(s, m.polish, .012, .2, 0, .43)
  lift.userData.dynamic = true
  shadow(s, 0, 0, 0, .77, .77, .22)
  stools.set(s, { seat, lift, target: start })
  weldRigid(seat)
  // Exclude the moving piston while combining fixed stool parts.
  s.remove(lift)
  weldRigid(s)
  s.add(lift)
}

// A continuous pressed rim, fillet, wall and bottom. Every row below is
// [half width, half depth, corner radius, level relative to counter].
function ringPoints(w, d, r) {
  const ring = []
  for (let k = 0; k < 4; k++) {
    const x = (w - r) * (k === 0 || k === 3 ? 1 : -1)
    const z = (d - r) * (k >= 2 ? -1 : 1)
    for (let a = 0; a <= 7; a++) {
      const t = (k + a / 7) * HALF_PI
      ring.push([x + Math.cos(t) * r, z + Math.sin(t) * r])
    }
  }
  return ring
}

function pressedSheet(rows, capped = true) {
  const points = [], indices = [], uv = []
  const count = 32
  rows.forEach(([w, d, r, h], i) => {
    ringPoints(w, d, r).forEach(([x, z], j) => {
      points.push(x, h, z)
      uv.push(x + .5, z + .5 - h)
      if (!i) return
      const a = (i - 1) * count + j, b = (i - 1) * count + (j + 1) % count
      indices.push(a, a + count, b, b, a + count, b + count)
    })
  })
  const last = (rows.length - 1) * count
  if (capped) for (let j = 1; j < count - 1; j++) indices.push(last, last + j + 1, last + j)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function drain(g, m) {
  const grate = group(g, 'Drain strainer', 0, -.25)
  cyl(grate, m.dark, .0375, .0013, 0, .00065, 0, 40)
  roundPart(grate, m.polish, [
    [.023,.001], [.037,.001], [.0365,.002], [.033,.0032], [.029,.0036],
    [.026,.0032], [.024,.0027], [.023,.001]
  ], 'Drawn rim', 40)
  // An angular offset keeps the horizontal triangulation between opposing
  // ellipses from collapsing to a line in the exported mesh.
  const centre = new THREE.Vector2()
  const metal = new THREE.Shape(Array.from({length:40}, (_,i) =>
    new THREE.Vector2(.0265,0).rotateAround(centre,i * TAU / 40)))
  for (let i=0; i<10; i++) {
    const theta = i * TAU / 10 + .14
    const opening = Array.from({length:14}, (_,j) => {
      const a = j * TAU / 14
      return new THREE.Vector2(.016 + .0068*Math.cos(a),.0029*Math.sin(a))
        .rotateAround(centre,theta)
    })
    metal.holes.push(new THREE.Path(opening))
  }
  const plate = mesh(grate, new THREE.ExtrudeGeometry(metal, {
    depth:.001, bevelThickness:.00024, bevelSize:.00024, bevelSegments:1, curveSegments:5
  }), m.satin, 'Perforated plate')
  plate.rotation.x = -HALF_PI
  plate.position.y = .0016
  cyl(grate, m.polish, .006, .002, 0, .0037, 0, 20)
  cyl(grate, m.satin, .0046, .001, 0, .005, 0, 20)
  box(grate, m.recess, .001, .00025, .0085, 0, .00555).rotation.y = -.55
  weldRigid(grate)
}

function sinkBowl(g, m) {
  // The drawing puts the bowl near the window side of this 1.153 m unit.
  // Casework-02 shows a welded flush joint for the steel worktop version.
  const sheet = rectangle(.232, .071, 1.150, .773, .0025)
  sheet.holes.push(new THREE.Path(ringPoints(.255, .205, .038).map(p => new THREE.Vector2(...p))))
  const top = mesh(g, new THREE.ExtrudeGeometry(sheet, {
    depth:.027, bevelSize:.0015, bevelThickness:.0015, bevelSegments:2, curveSegments:4
  }), m.brush, 'Draining board')
  top.rotation.x = -HALF_PI
  top.position.y = -.0285
  const bowl = pressedSheet([
    [.254, .204, .037, -.0003], [.253, .203, .036, 0], [.25, .20, .033, 0],
    [.2495,.1995,.033,-.001], [.249, .199, .033, -.018], [.244, .194, .032, -.22],
    [.241, .191, .030, -.233], [.236, .186, .029, -.24], [.226, .176, .026, -.245],
    [.216, .166, .024, -.247], [.073, .073, .065, -.250]
  ])
  mesh(g, bowl, m.basin, '500 × 400 × 250 mm steel bowl')
  drain(g, m)
  const perimeter = pressedSheet([
    [.561,.375,.017,-.0002], [.560,.374,.016,.0045], [.558,.372,.014,.0067],
    [.556,.370,.012,.007], [.554,.368,.010,.0065], [.552,.366,.008,.004],
    [.550,.364,.006,.0008], [.549,.363,.005,-.0002]
  ], false)
  mesh(g, perimeter, m.brush, 'Raised deck edge').position.set(.232,0,-.067)
  const rib = pressedSheet([
    [.217,.009,.0088,-.00025], [.215,.007,.0068,.0012], [.214,.006,.0058,.0028],
    [.212,.004,.0038,.0038], [.210,.002,.0018,.004]
  ])
  for (let i = -4; i <= 4; ++i) {
    mesh(g, rib, m.brush, 'Pressed drain rib').position.set(.5235,0,.054*i-.071)
  }
  // Returns match the observed half-height splash guards in rooms-04.
  box(g, m.steel, 1.148, .202, .009, .232, .101, -.452, .001)
  box(g, m.enamel, 1.134, .004, .004, .232, .002, -.446, .0015)
  for (const x of [-.3385, .8025]) {
    const cover = new THREE.Shape()
    cover.moveTo(0, 0)
    cover.lineTo(.754, 0)
    cover.lineTo(.754, .202)
    cover.lineTo(.026, .202)
    cover.quadraticCurveTo(0, .202, 0, .176)
    cover.closePath()
    const guard = mesh(g, new THREE.ExtrudeGeometry(cover, {
      depth: .004, bevelEnabled: true, bevelSize: .0005, bevelThickness: .0005,
      bevelSegments: 1, curveSegments: 6
    }), m.steel, 'End splash guard')
    guard.position.set(x - .002, .0005, .306)
    guard.rotation.y = HALF_PI
    box(g, m.enamel, .004, .004, .746, x - Math.sign(x)*.004, .002, -.07, .0015)
  }
  shadow(g, 0, .0005, -.294, .115, .085, .4)
}

function dryingRack(g, m) {
  const rack = group(g, 'Drying board and drip tray', .4725, .405, -.414)
  // Two perforated panels and two curved drip basins, as shown on the
  // 600 × 360 mm board in casework-08. The 12 mm pegs sit in actual openings.
  box(rack, m.enamel, .6, .36, .012, 0, 0, -.003, .002)
  box(rack, m.recess, .58, .34, .001, 0, 0, .0037)
  const panel = rectangle(0, 0, .299, .360, .0025)
  for (let j=-5; j<=5; j++) {
    for (let i=-4; i<=4; i++) {
      const hole = new THREE.Path()
      hole.absarc(i*.031, j*.031, .004, 0, TAU)
      panel.holes.push(hole)
    }
  }
  const sheet = new THREE.ExtrudeGeometry(panel, {depth:.0045, bevelEnabled:false, curveSegments:4})
  const bottom = new THREE.Shape()
  bottom.moveTo(-.147,-.174)
  bottom.quadraticCurveTo(0,-.209,.147,-.174)
  bottom.lineTo(.147,-.178)
  bottom.quadraticCurveTo(0,-.213,-.147,-.178)
  bottom.closePath()
  const lip = new THREE.Shape()
  lip.moveTo(-.147,-.164)
  lip.lineTo(.147,-.164)
  lip.lineTo(.147,-.178)
  lip.quadraticCurveTo(0,-.213,-.147,-.178)
  lip.closePath()
  const tray = new THREE.ExtrudeGeometry(bottom, {depth:.098, bevelEnabled:false, curveSegments:12})
  const edge = new THREE.ExtrudeGeometry(lip, {depth:.004, bevelEnabled:false, curveSegments:12})
  for (const side of SIDES) {
    const x = side * .1505
    mesh(rack, sheet, m.pale, 'Perforated panel').position.set(x,0,.0045)
    mesh(rack, tray, m.enamel, 'Drip basin').position.set(x,0,-.007)
    for (const z of [-.009,.091]) mesh(rack,edge,m.pale,'Basin rim').position.set(x,0,z)
    for (const d of SIDES) {
      box(rack, m.pale, .004, .015, .099, x+d*.145, -.1715, .044)
      box(rack, m.steel, .027, .021, .036, side*.25, d*.132, -.026)
      rod(rack, m.satin, .0035, [side*.288,d*.164,.009], [side*.288,d*.164,.0099], 10)
      box(rack, m.recess, .0057,.0008,.0002,side*.288,d*.164,.010).rotation.z = d*.38
    }
  }
  const pegs = group(rack, 'Draining pegs')
  const mount = group(null, 'Peg mount')
  box(mount, m.enamel, .036, .020, .008, 0, 0, .0129, .002)
  const peg = roundPart(mount, m.pale, [
    [.006,0],[.006,.12],[.0055,.1225],[.0045,.1235],[0,.124]
  ], 'Drying peg', 10)
  peg.position.set(0,0,.013)
  peg.rotation.x = .99
  for (const side of SIDES) for (const i of [-1,0,1]) for (const j of [-1,0,1]) {
    const copy = mount.clone()
    copy.position.set(side*.1505+.093*i,.093*j,0)
    pegs.add(copy)
  }
  weldRigid(rack)
}

// The square, four-lobed PP handle tapers back into a round neck. Loft the
// complete surface so its highlights travel across the rounded corners.
function lobedGrip() {
  const points = [], indices = [], uv = []
  const count = 64
  for (const [k, [z, shoulder, corner]] of [
    [-.3,13.7,13.7], [.3,15.8,15.8], [1.6,16.3,16.3], [6,15.8,17.4],
    [25,12.7,22.3], [30.5,12.4,23.5], [32.5,12.2,23.8], [33.5,12.1,23.6],
    [34.3,12,22.5], [35.8,11.8,15], [36.2,11.5,11.6], [36.3,10.7,10.7]
  ].entries()) {
    for (let i=0; i<count; i++) {
      const theta = i * TAU / count
      const lobe = Math.sin(theta*2) ** 2
      const r = (shoulder + (corner - shoulder) * (.30*lobe + .70*lobe*lobe)) * .001
      points.push(r * Math.cos(theta),r * Math.sin(theta),z*.001)
      uv.push(i/count,z/37)
      if (k === 0) continue
      const a = (k-1)*count+i, b = (k-1)*count+(i+1)%count
      indices.push(a,b,a+count, b,b+count,a+count)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// The PP-handle close-up and colour key on casework-07 show the curved
// maker lettering and blue WPC centre. The printed detail stays on the knob.
function tapLegend(knob) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  if (!c?.fillText || !c.arc || !c.rotate || !c.stroke) return
  c.translate(256,256)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = c.strokeStyle = '#fafff9'
  c.font = '74px Arial'
  c.fillText('WPC', 0, 3, 210)
  c.font = 'bold 33px Arial'
  for (const [i,letter] of [...'BROEN-LAB'].entries()) {
    c.save()
    c.rotate((4-i)*.127)
    c.fillText(letter,0,203)
    c.restore()
  }
  c.lineWidth = 6
  c.lineCap = 'round'
  for (const side of SIDES) {
    c.beginPath()
    const theta = side > 0 ? 0 : Math.PI
    c.arc(0,0,193,theta-.34,theta+.34)
    c.stroke()
    c.font = 'bold 55px Arial'
    c.fillText(side > 0 ? '+' : '−',side*164,-110)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  map.name = 'BROEN-LAB handle lettering'
  const ink = mat(0xffffff,.48,0,{map, alphaTest:.40})
  const print = mesh(knob, new THREE.CircleGeometry(.0107,32), ink, 'BROEN-LAB · WPC')
  print.position.z = .03768
  print.castShadow = false
}

function tap(g, m) {
  const fixture = group(g, 'White swan-neck tap', 0, 0, -.294)
  cyl(fixture, m.rubber, .023, .0014, 0, .0007, 0, 32)
  roundPart(fixture, m.porcelain, [
    [.023,.0012], [.0235,.0018], [.0235,.0067], [.023,.0076], [.022,.0082],
    [.018,.0082], [.017,.0092], [.017,.0778], [.0167,.0797], [.0157,.0815],
    [.014,.082], [.010,.082]
  ], 'Tap body and escutcheon')
  cyl(fixture, m.polish, .0116,.0018,0,.0829,0,32)
  hoop(fixture, m.recess, .0105,.00055,.0839,'Spout seal',32)
  const curve = new THREE.CurvePath()
  const v = (y, z) => new THREE.Vector3(0, y, z)
  curve.add(new THREE.LineCurve3(v(.083,0), v(.244,0)))
  curve.add(new THREE.CubicBezierCurve3(v(.244,0),v(.2694,0),v(.290,.0206),v(.290,.046)))
  curve.add(new THREE.LineCurve3(v(.290,.046), v(.290,.254)))
  curve.add(new THREE.CubicBezierCurve3(v(.290,.254),v(.290,.2794),v(.2694,.300),v(.244,.300)))
  curve.add(new THREE.LineCurve3(v(.244,.300), v(.211,.300)))
  mesh(fixture, new THREE.TubeGeometry(curve, 64, .010, 20, false), m.porcelain, 'Swivel spout')
  const tip = [[.0037,.162],[.0037,.161],[.0047,.161]]
  for (let i=0; i<5; i++) {
    const y = .161 + .0071*i, r = .0047 + .00019*i
    tip.push([r+.0012,y+.0062],[r+.0011,y+.0068],[r+.00019,y+.0071])
  }
  tip.push([.0061,.197],[.0097,.2075],[.010,.209],[.010,.211])
  roundPart(fixture, m.porcelain, tip, 'Stepped nozzle', 24).position.z = .300
  cyl(fixture, m.recess, .00375,.001,0,.1615,.30)
  const boss = roundPart(fixture,m.porcelain,[
    [.015,.001],[.015,.030],[.0147,.033],[.0138,.0345],[.012,.035]
  ],'Valve neck',28)
  boss.rotation.x = HALF_PI
  boss.position.y = .055
  rod(fixture, m.polish,.0138,[0,.055,.034],[0,.055,.0356],28)
  const knob = group(fixture, 'Green four-lobe knob', 0, .055, .035)
  knob.userData.dynamic = true
  knob.userData.actionIndex = 0
  mesh(knob, lobedGrip(), m.tap, 'Polypropylene grip')
  rod(knob, m.dark, .01075, [0,0,.0361], [0,0,.03645], 40)
  rod(knob, m.tap, .0106, [0,0,.0364], [0,0,.03695], 40)
  rod(knob, m.dark, .0058, [0,0,.0369], [0,0,.0372], 36)
  rod(knob, m.blue, .00555, [0,0,.0371], [0,0,.03756], 36)
  tapLegend(knob)
  weldRigid(knob)
  weldRigid(fixture)
  return knob
}

function flowingWater(ctx, g, knob) {
  const stream = group(g, 'Running tap', 0, .161, .006)
  stream.userData.dynamic = true
  stream.visible = false
  const water = mat(0xb7dbe7, .115, .2, { transparent: true, opacity: .65, depthWrite: false })
  const white = new THREE.MeshBasicMaterial({ color: 0xf1fdff, transparent: true, opacity: .65, depthWrite: false })
  const jet = group(stream, 'Jet')
  // The visual stream starts just inside the nozzle, narrows as it falls and
  // meets the strainer. Its highlights and splash are local display effects.
  const drop = .408
  const profile = [], points = []
  for (let i=12; i>=0; i--) {
    const t = i / 12
    const r = .00365 / Math.pow(1+3.45*t,.265)
    profile.push([r,-drop*t])
    points.push(new THREE.Vector3(-.6*r,-drop*t,.8*r))
  }
  roundPart(jet, water, profile, 'Water', 12)
  const line = new THREE.CatmullRomCurve3(points)
  mesh(jet, new THREE.TubeGeometry(line,16,.00037,5), white, 'Specular line')
  const ripples = []
  for (let i = 0; i < 3; i++) ripples.push(hoop(stream, white.clone(), .045, .0008, -drop, 'Ripple', 28))
  const spray = new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,4),water,8)
  spray.name = 'Splash'
  spray.frustumCulled = false
  stream.add(spray)
  const moving = new THREE.Matrix4()
  let open = false, t = 0, phase = 0
  ctx.action('sink', 'Turn tap on', () => {
    open = !open
    return open ? 'Turn tap off' : 'Turn tap on'
  })
  ctx.update(dt => {
    if (!open && t === 0) return
    t = THREE.MathUtils.clamp(t + (open ? dt : -dt) * 3.2, 0, 1)
    knob.rotation.z = THREE.MathUtils.smoothstep(t, 0, 1) * 2.05
    stream.visible = t > 0
    phase = (phase + dt * 1.7) % 1
    const f = THREE.MathUtils.smoothstep(t, .12, .98)
    jet.scale.set(Math.sqrt(t), f, Math.sqrt(t))
    jet.position.y = open ? 0 : (f - 1) * drop
    spray.visible = t > .96 || (!open && t > .02)
    if (spray.visible) {
      for (let i=0; i<spray.count; i++) {
        const u = (phase * 3 + .38197*i) % 1
        const rr = u * (.019 + (i % 3)*.008)
        const h = 4*u*(1-u)*(.008 + (i % 4)*.003)
        const r = t * (.00065 + (i % 3)*.00031)
        moving.makeScale(r, r*1.25, r)
        moving.setPosition(Math.cos(2.4*i)*rr,.001 + h - drop,Math.sin(2.4*i)*rr)
        spray.setMatrixAt(i,moving)
      }
      spray.instanceMatrix.needsUpdate = true
    }
    ripples.forEach((r, i) => {
      const w = (phase + i / 3) % 1
      r.visible = spray.visible
      r.scale.setScalar(w * 1.5 + .08)
      r.position.y = .001 - drop - .00275 * THREE.MathUtils.smoothstep(w, .34, .67)
      r.material.opacity = (1 - w) * t * .58
    })
  })
}

function basin(ctx, east, m) {
  const g = group(east, 'Wash station', 2.8015, .9, .071)
  ctx.exhibit('sink', g)
  sinkBowl(g, m)
  dryingRack(g, m)
  flowingWater(ctx, g, tap(g, m))

  const shell = group(g, 'Sink base', .232, -.9, -.071)
  box(shell, m.recess, 1.09, .11, .511, 0, .055, -.019)
  box(shell, m.enamel, 1.104, .758, .022, 0, .489, -.258)
  box(shell, m.steel, 1.101, .03, .55, 0, .125, .017)
  box(shell, m.recess, 1.095, .749, .004, 0, .49, .291)
  for (const d of SIDES) {
    box(shell, m.steel, .022, .76, .55, d * .541, .49, .017)
    box(shell, m.enamel, .547, .538, .021, d * .276, .381, .305, .002)
    pull(shell, m, d * .129, .59, .316)
    for (const y of [.178,.59]) hinge(shell, m, d*.548, y, .294)
  }
  box(shell, m.enamel, 1.098, .211, .021, 0, .762, .305, .002)
  shadow(shell, 0, 0, .095, 1.57, .88, .37)
  weldRigid(shell)
}

function interactions(ctx, sliders, stools) {
  const drawerTravel = .393, lowSeat = .52, seatTravel = .25
  // One reversible motion per picked drawer, with a second control for users
  // who have walked to another cabinet and want the aisle clear again.
  ctx.action('drawer', 'Slide selected drawer', hit => {
    const state = sliders.get(hit) ?? sliders.values().next().value
    state.open = state.open === null ? state.t <= .5 : !state.open
  })
  ctx.action('drawer', 'Close all drawers', () => {
    for (const state of sliders.values()) state.open = false
  })
  ctx.action('stool', 'Adjust seat height', hit => {
    const state = stools.get(hit) ?? stools.get(hit?.parent) ?? stools.values().next().value
    state.target = state.target > lowSeat + seatTravel / 2 ? lowSeat : lowSeat + seatTravel
  })

  let blocks = []
  ctx.dynamicBlocks?.(() => blocks)
  const bounds = new THREE.Box3()
  function moveDrawer(drawer, fraction) {
    drawer.position.z = drawerTravel * fraction
    drawer.updateWorldMatrix(true, true)
  }
  function refreshBlocks() {
    blocks = []
    for (const drawer of sliders.keys()) {
      if (drawer.position.z === 0) continue
      bounds.setFromObject(drawer)
      blocks.push([bounds.min.x, bounds.min.z, bounds.max.x, bounds.max.z])
    }
  }
  function moveSeat({seat, lift}, height) {
    seat.position.y = height
    const top = height - .08
    lift.scale.y = top - .369
    lift.position.y = (top + .369) / 2
    seat.updateWorldMatrix(true, true)
    lift.updateWorldMatrix(true, false)
  }

  let index = 0
  for (const [drawer, state] of sliders) {
    ctx.grip?.('drawer-' + index++, {
      id: 'drawer', label: 'Drawer', object: drawer, kind: 'slide', axis: 'z', travel: drawerTravel,
      read: () => drawer.position.z / drawerTravel,
      set(t) {
        if (!Number.isFinite(t)) return
        const fraction = THREE.MathUtils.clamp(t, 0, 1)
        // A drag stops this drawer. Invert smoothstep so a later click
        // resumes the eased animation from the exact physical extension.
        state.open = null
        state.t = fraction === 0 || fraction === 1 ? fraction : .5 + Math.sin(Math.asin(2*fraction - 1) / 3)
        moveDrawer(drawer, fraction)
        refreshBlocks()
      }
    })
  }
  index = 0
  for (const state of stools.values()) {
    moveSeat(state, state.target)
    ctx.grip?.('stool-' + index++, {
      id: 'stool', label: 'Stool', object: state.seat, kind: 'slide', axis: 'y', travel: seatTravel,
      read: () => (state.seat.position.y - lowSeat) / seatTravel,
      set(t) {
        if (!Number.isFinite(t)) return
        state.target = lowSeat + seatTravel * THREE.MathUtils.clamp(t, 0, 1)
        moveSeat(state, state.target)
      }
    })
  }

  function update(dt) {
    let moved = false
    for (const [drawer, state] of sliders) {
      if (state.open === null) continue
      const t = THREE.MathUtils.clamp(state.t + (state.open ? dt : -dt) / .56, 0, 1)
      if (t === state.t) continue
      moved = true
      state.t = t
      moveDrawer(drawer, THREE.MathUtils.smoothstep(t, 0, 1))
    }
    if (moved) refreshBlocks()
    for (const state of stools.values()) {
      const y = state.seat.position.y
      if (state.target !== y) moveSeat(state, y + THREE.MathUtils.clamp(state.target - y, -.32 * dt, .32 * dt))
    }
  }
  ctx.update(update)
}

// The island's long axis points north. Each single-sided bench uses local +Z
// for its working face. Wall fittings stay flush with the plaster irrespective
// of the depth inferred for the adjacent counter.
export async function build(ctx) {
  const m = palette()
  // Keep a single enamel material in the static GLB. Film uses WebGL lighting.
  const view = new URLSearchParams(globalThis.location?.search)
  m.roomShading = !view.has('export') || view.has('film')
  if (m.roomShading) {
    wheelShade(m.tyre)
    wheelShade(m.hub)
  }
  const sliders = new Map(), stools = new Map()
  const scene = group(ctx.scene, 'Laboratory casework')
  const island = group(scene, 'Double-sided island', .041, 0, -1.3285, HALF_PI)
  const west = group(scene, 'West instruments bench', -2.5245, 0, -.609, HALF_PI)
  const north = group(scene, 'Window bench', 0, 0, -3.7075)
  const east = group(scene, 'East instruments bench', 2.537, 0, -.867, -HALF_PI)
  const camera = group(scene, 'Freestanding camera table', 2.388, 0, -2.5355, -HALF_PI)
  ctx.exhibit('island', island)
  for (const bench of [west, north, east, camera]) ctx.exhibit('bench', bench)

  // The head of the island meets the window bench. Keep the two-tier spine
  // referenced to that end and the drawer banks to the exposed south end.
  slab(island, m, -1.9955, 1.9955, 1.434)
  frame(island, m, [-1.9625, -.5955, .7545, 1.9625], true)
  islandSpine(island, m)
  for (const side of SIDES) {
    const yaw = side < 0 ? Math.PI : 0
    const z = .366 * side
    pedestal(ctx, island, m, sliders, -1.5895, z, .6, true, yaw)
    pedestal(ctx, island, m, sliders, -.9685, z, .6, true, yaw)
    pedestal(ctx, island, m, sliders, .0795, z, 1.2, false, yaw)
    pedestal(ctx, island, m, sliders, 1.3585, z, .9, false, yaw)
  }

  slab(west, m, -2.715, 2.715, .759)
  frame(west, m, [-2.679, -1.499, -.178, 1.481, 2.671])
  const westWall = group(west, 'West services', 0, 0, -.0045)
  trunking(westWall, m, -2.715, 2.715, [1.891, .741, -.189, -1.449, -2.189])
  standards(westWall, m, 5.43, [1.64, 2.03], true)
  pedestal(ctx, west, m, sliders, -2.079, .031, .9)
  pedestal(ctx, west, m, sliders, .275, .031, .6, true)
  pedestal(ctx, west, m, sliders, .896, .031, .6, true)
  pedestal(ctx, west, m, sliders, 2.109, .031, .9)

  // The camera table projects farther into the aisle and has visible gaps
  // at both ends. Continuous shelves on the wall bridge those gaps.
  slab(camera, m, -.7195, .7195, .910)
  frame(camera, m, [-.682, .682])
  slab(east, m, -.888, 2.457, .776)
  frame(east, m, [-.848, .367, 1.367, 2.425])
  const eastWall = group(east, 'East services', 0, 0, -.013)
  trunking(eastWall, m, -2.457, 2.457, [-1.693, -.883, .207, 1.087])
  dataPlate(eastWall, m, 2.067)
  standards(eastWall, m, 4.914, [1.73, 2.10])
  pedestal(ctx, east, m, sliders, -.24, .031, .9)
  pedestal(ctx, east, m, sliders, .867, .031, .9)
  pedestal(ctx, east, m, sliders, 1.896, .031, .9)
  basin(ctx, east, m)

  // A 2 mm relief follows the boxed return in the north-west corner.
  const notch = group(north, 'Window return', 0, 0, .1245)
  slab(notch, m, -2.90, -2.533, .518)
  slab(north, m, -2.533, 2.92, .767)
  frame(north, m, [-2.48, -.78, .78, 2.10, 2.88])
  const windowWall = group(north, 'North services', 0, 0, -.0085)
  trunking(windowWall, m, -2.533, 2.92, [-2.05, -.82, .82, 2.05])
  for (const x of [-1.49, 1.48]) pedestal(ctx, north, m, sliders, x, .031, .9)
  stool(ctx, scene, m, stools, -1.84, .25, .48, .63)
  stool(ctx, scene, m, stools, 1.625, -2.29, -.36, .694)
  interactions(ctx, sliders, stools)
}
