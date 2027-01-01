import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3, Raycaster, Box3, Matrix4 } from 'three'
import { build } from '../src/scene/benches.js'

// The canvas stub omits the tap's printed artwork. Geometry, selection and
// motion run against the actual scene graph without a browser or GPU.
const scene = new Scene()
const exhibits = {}, actions = {}, updates = [], stools = [], moving = []
const documentBefore = globalThis.document
try {
  globalThis.document = {
    createElement() {
      return { getContext: () => ({createRadialGradient: () => ({addColorStop(){}}), fillRect(){}}) }
    }
  }
  await build({
    scene,
    exhibit(id, g) { (exhibits[id] ??= []).push(g) },
    action(id, label, fn) { (actions[id] ??= []).push(fn) },
    update(fn) { updates.push(fn) },
    block(...rectangle) { stools.push(rectangle) },
    dynamicBlocks(provider) { moving.push(provider) }
  })
} finally {
  if (documentBefore === undefined) delete globalThis.document
  else globalThis.document = documentBefore
}

function advance(seconds) {
  for (const fn of updates) fn(seconds, {})
  scene.updateMatrixWorld(true)
}
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-5, a + ' should equal ' + b)
const exposed = () => moving.flatMap(f => f())
const extent = obj => new Box3().setFromObject(obj, true)
advance(0)

function localBounds(group) {
  const inv = group.matrixWorld.clone().invert()
  const box = new Box3(), transform = new Matrix4(), point = new Vector3()
  group.traverseVisible(obj => {
    if (!obj.isMesh || obj.userData.shadowCard) return
    transform.multiplyMatrices(inv,obj.matrixWorld)
    const position = obj.geometry.attributes.position
    for (let i=0; i<position.count; i++) {
      box.expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(transform))
    }
  })
  return box
}

function frontSurface(group, local) {
  const origin = group.localToWorld(new Vector3(...local))
  const dir = new Vector3(0,0,-1).transformDirection(group.matrixWorld)
  const hit = new Raycaster(origin,dir).intersectObject(group,true)[0]
  assert.ok(hit,group.name)
  return group.worldToLocal(hit.point).z
}

function height(x, z, from) {
  const ray = new Raycaster(new Vector3(x, from, z), new Vector3(0, -1, 0))
  return ray.intersectObjects(scene.children, true).find(i => !i.object.userData.shadowCard)?.point.y ?? 0
}

test('casework surfaces align with worktop and shelf datums', () => {
  for (const [x,z] of [[-2.82,-.3], [1.75,-3.84], [2.78,-1.23], [.2,.45], [2.04,-2.14]]) {
    near(height(x,z,1.03), .9)
  }
  for (const [x,z,levels] of [[-2.76,1.3,[1.64,2.03]], [2.79,-1.62,[1.73,2.1]], [.17,-2,[1.41,1.79]]]) {
    for (const level of levels) near(height(x,z,level+.08),level)
  }
  // An actual recessed basin must be visible through the stainless worktop.
  near(height(2.411,1.9345,1.02),.65)
  assert.equal(exhibits.bench.length,4)
})

test('outlet plates and service channels retain the casework-22 and -23 dimensions', () => {
  const sockets = scene.getObjectsByProperty('name','Double outlet')
  const housings = scene.getObjectsByProperty('name','Challenger housing')
  assert.equal(sockets.length,19)
  assert.equal(housings.length,3)
  for (const plate of sockets) {
    const size = localBounds(plate).getSize(new Vector3())
    near(size.x,.146)
    near(size.y,.086)
    near(frontSurface(plate,[0,-.02,.04]),.007)
    // The recesses are open in the front face in both the sloped service
    // spine and upright wall channels.
    for (const side of [-1,1]) {
      assert.ok(frontSurface(plate,[side*.0405+.0008,.00148,.04]) < .002)
    }
  }
  for (const body of housings) {
    const size = localBounds(body).getSize(new Vector3())
    near(size.y,.167)
    near(size.z,.050)
  }
})

test('the two west shelf tiers have stops at each upright as seen in rooms-03', () => {
  const west = scene.getObjectByName('West services')
  const stops = west.getObjectsByProperty('name','Rounded shelf end')
  assert.equal(stops.length,12)
  for (const level of [1.64,2.03]) {
    const row = stops.map(extent).filter(box=>Math.abs(box.min.y-level)<1e-5)
    assert.equal(row.length,6)
    for (const box of row) assert.ok(box.max.y-level > .1)
  }
})

test('all rolling cabinets stand on their castors with pulls facing the aisle', () => {
  const cupboards = scene.getObjectsByProperty('name','Mobile cabinet')
  const banks = scene.getObjectsByProperty('name','Four-drawer pedestal')
  assert.equal(cupboards.length,11)
  assert.equal(banks.length,6)
  for (const cabinet of [...cupboards,...banks]) {
    const body = localBounds(cabinet)
    const castors = cabinet.getObjectsByProperty('name','Swivel castor')
    assert.equal(castors.length,4)
    for (const wheel of castors) {
      const bounds = localBounds(wheel)
      near(bounds.min.y,0)
      near(bounds.max.y,.11)
    }
    near(body.max.y,.79)
    near(body.min.z,-.275)
    assert.ok(body.max.z>.31)
    const parent = cabinet.parent
    const side = parent.name==='Double-sided island' ? Math.sign(cabinet.position.z) : 1
    const expected = parent.getWorldDirection(new Vector3()).multiplyScalar(side)
    near(cabinet.getWorldDirection(new Vector3()).dot(expected),1)
  }
})

test('the suite diagram leaves a gap at both ends of the camera table and room for the wall return', () => {
  for (const [x,z] of [[2.28,-3.29],[2.28,-1.79],[-2.645,-3.978],[-2.21,2.112],[2.38,2.755],[.55,.680]]) {
    assert.ok(height(x,z,.94)<.892, 'Unexpected counter at ' + [x,z])
  }
  for (const [x,z] of [[2.28,-3.25],[2.28,-1.82], [2.28,-1.75],[-2.645,-3.82],[-2.21,2.095],[2.38,2.73],[.55,.660]]) {
    near(height(x,z,.94),.9)
  }
  // Measure the extent of the work surfaces without shadow cards or furniture.
  const footprints = [
    ['Double-sided island',-.676,.758,-3.324,.667],
    ['West instruments bench',-2.904,-2.145,-3.324,2.106],
    ['Freestanding camera table',1.933,2.843,-3.255,-1.816],
    ['East instruments bench',2.149,2.925,-1.755,1.590],
    ['Window bench',-2.90,2.92,-4.091,-3.324],
    ['Draining board',2.149,2.925,1.59,2.743]
  ]
  for(const [name,x0,x1,z0,z1] of footprints) {
    const obj = scene.getObjectByName(name)
    const box = new Box3()
    obj.traverse(o => {
      if (!o.isMesh || o.userData.shadowCard || o.parent.name==='Wash station' && o!==obj) return
      const b = extent(o)
      if (b.min.y>=.8699 && b.max.y<=.9001) box.union(b)
    })
    near(box.min.x,x0)
    near(box.max.x,x1)
    near(box.min.z,z0)
    near(box.max.z,z1)
  }
})

test('all twenty-four drawers can move independently, with matching aisle obstacles', () => {
  assert.equal(exhibits.drawer.length,24)
  const [toggle, close] = actions.drawer
  assert.deepEqual(exposed(),[])
  for (const target of exhibits.drawer) {
    const closed = extent(target)
    toggle(target)
    advance(.6)
    const open = extent(target)
    near(Math.abs(open.min.x - closed.min.x), .393)
    near(open.min.y, closed.min.y)
    near(open.min.z, closed.min.z)
    const obstacles = exposed()
    assert.equal(obstacles.length,1)
    const [[x0,z0,x1,z1]] = obstacles
    near(x0,open.min.x)
    near(x1,open.max.x)
    near(z0,open.min.z)
    near(z1,open.max.z)
    toggle(target)
    advance(.6)
    near(extent(target).min.x, closed.min.x)
    assert.deepEqual(exposed(),[])
  }
  const [first, , , , adjacent] = exhibits.drawer
  toggle(first)
  toggle(adjacent)
  advance(.27)
  assert.equal(exposed().length,2)
  close()
  advance(.3)
  assert.deepEqual(exposed(),[])
})

test('the real handle geometry can be picked separately from the panel', () => {
  function actionAt(part, localOrigin) {
    const origin = part.localToWorld(new Vector3(...localOrigin))
    const dir = new Vector3(0,0,-1).transformDirection(part.matrixWorld)
    const hit = new Raycaster(origin,dir).intersectObject(part,true)[0]
    assert.ok(hit,part.name)
    for (let o=hit.object; o; o=o.parent) {
      if (o.userData.actionIndex != null) return o.userData.actionIndex
    }
    return null
  }
  for (const [i,drawer] of exhibits.drawer.entries()) {
    const halfHeight = i % 4 === 3 ? .100 : .075
    assert.equal(actionAt(drawer,[0,halfHeight-.047,.5]),0)
    assert.equal(actionAt(drawer,[0,-.045,.5]),null)
  }
  assert.equal(actionAt(scene.getObjectByName('Green four-lobe knob'),[0,0,.2]),0)
  for (const stool of exhibits.stool) {
    assert.equal(actionAt(stool.getObjectByName('Height release'),[0,-.093,.2]),0)
  }
})

test('the stools and extended drawers leave a continuous walking path in each aisle', () => {
  const [toggle, close] = actions.drawer
  for (const drawer of exhibits.drawer) toggle(drawer)
  advance(.6)
  const clutter = [...stools, ...exposed()]
  // Compare clearances at every change of furniture rather than sampling
  // just one spot. Navigation represents the visitor by a 177 mm radius.
  const radius = .177
  const stops = clutter.flatMap(([,a,,b]) => [a-radius,b+radius])
  for (const z of stops) {
    const active = clutter.filter(([,a,,b]) => z >= a-radius && z <= b+radius)
    const westOuter = Math.max(-2.145,...active.filter(([a]) => a < -1.32).map(r => r[2]))
    const westInner = Math.min(-.676,...active.filter(([a]) => a > -1.32 && a < 0).map(r => r[0]))
    const eastInner = Math.max(.758,...active.filter(([a]) => a > 0 && a < 1.32).map(r => r[2]))
    const eastOuter = Math.min(1.933,...active.filter(([a]) => a > 1.32).map(r => r[0]))
    assert.ok(westInner-westOuter > 2*radius, 'West aisle blocked at ' + z)
    assert.ok(eastOuter-eastInner > 2*radius, 'East aisle blocked at ' + z)
  }
  close()
  advance(.6)
})

test('both gliding stools stay clear of worktops and have the catalogue seat travel', () => {
  assert.equal(stools.length,2)
  for (const stool of exhibits.stool) {
    const seat = stool.getObjectByName('Adjustable seat')
    const legs = stool.getObjectByName('Glide and cast base').children
    const shell = localBounds(stool)
    assert.equal(legs.length,5)
    for (const leg of legs) near(localBounds(leg).min.y,0)
    for (const side of ['x','z']) {
      assert.ok(shell.min[side] > -.291 && shell.max[side] < .291)
    }
    // Verify that the central column actually joins the cast base to the
    // release mechanism, including the spans above and below the foot ring.
    for (const h of [.16,.315]) near(frontSurface(stool,[0,h,.08]),.0215)
    // Measure around the actual seat axis. Each stool has its own yaw.
    const origin = seat.getWorldPosition(new Vector3())
    const p = new Vector3()
    let radius = 0
    seat.traverse(o => {
      if (!o.isMesh) return
      const positions = o.geometry.attributes.position
      for (let i=0; i<positions.count; i++) {
        p.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld)
        radius = Math.max(radius,Math.hypot(p.x-origin.x,p.z-origin.z))
      }
    })
    near(radius * 2,.4)
    const initial = seat.position.y
    actions.stool[0](stool)
    advance(1)
    near(seat.position.y, initial > .69 ? .52 : .77)
    actions.stool[0](stool)
    advance(1)
    near(seat.position.y, initial > .69 ? .77 : .52)
    assert.ok(extent(seat).max.y <= .771)
  }
})

test('the flush steel bowl, stepped tap and rack match the catalogue datums', () => {
  const sink = exhibits.sink[0]
  const bowl = localBounds(sink.getObjectByName('500 × 400 × 250 mm steel bowl'))
  near(bowl.max.y,0)
  near(bowl.min.y,-.25)
  near(localBounds(sink.getObjectByName('Raised deck edge')).max.y,.007)
  const faucet = sink.getObjectByName('White swan-neck tap')
  near(localBounds(faucet).max.y,.3)
  near(sink.getObjectByName('Running tap').position.z-faucet.position.z,.3)
  const rack = sink.getObjectByName('Drying board and drip tray')
  const panel = localBounds(rack)
  near(panel.max.x-panel.min.x,.6)
  const pegs = rack.getObjectsByProperty('name','Drying peg')
  assert.equal(pegs.length,18)
  for (const peg of pegs) near(localBounds(peg).getSize(new Vector3()).z,.012)
})

test('the casework meshes have valid normals for model export', () => {
  const checked = new Set()
  scene.traverse(obj => {
    if (!obj.isMesh || checked.has(obj.geometry)) return
    checked.add(obj.geometry)
    const n = obj.geometry.attributes.normal
    for (let i=0; i<n.count; i++) near(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)),1)
  })
})

test('tap opens, reverses during motion and closes without a lingering stream', () => {
  const stream=scene.getObjectByName('Running tap')
  assert.equal(stream.visible,false)
  const toggle = actions.sink[0]
  assert.equal(toggle(), 'Turn tap off')
  advance(.19)
  assert.ok(stream.visible)
  assert.equal(toggle(), 'Turn tap on')
  advance(.25)
  assert.equal(stream.visible,false)
  toggle()
  advance(1)
  near(stream.getObjectByName('Jet').scale.y, 1)
  toggle()
  advance(1)
  assert.equal(stream.visible,false)
})
