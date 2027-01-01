import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Scene, Vector3 } from 'three'
import { build } from '../src/scene/room.js'

async function fixture() {
  const scene = new Scene(), slots = {}, exhibits = {}, actions = {}, updates = [], obstacles = []
  const ctx = {
    scene,
    exhibit(id,obj) { exhibits[id] = obj },
    action(id,label,fn) { actions[id] = fn },
    dynamicBlocks(fn) { obstacles.push(fn) },
    slot(id,obj) { slots[id] = obj },
    update(fn) { updates.push(fn) }
  }
  await build(ctx)
  function parts(name) {
    const found = []
    scene.traverse(o => { if (o.name.startsWith(name)) found.push(o) })
    return found
  }
  function tick(dt) { updates.forEach(fn => fn(dt)) }
  return {scene, ctx, slots, exhibits, actions, parts, tick, blocks:()=>obstacles.flatMap(fn=>fn())}
}

const bounds = o => new Box3().setFromObject(o)

test('the 600 ft² slab follows every corner of the original gross plan', async () => {
  const {parts} = await fixture()
  // Corner coordinates measured in the drawing identified by rooms-14.
  const source = [
    [478.2,333.9], [495.5,333.4], [495.5,300.3], [623.2,300],
    [623.2,509.6], [491.9,509.6], [491.9,504.3], [485.6,504.3],
    [485.6,499.3], [478.2,499.3]
  ]
  const area = Math.abs(source.reduce((s,[x,y],i)=>{
    const [u,v]=source[(i+1)%source.length]
    return s+x*v-y*u
  },0)/2)
  assert.ok(Math.abs(area-29681.09)<.00001)
  const k = Math.sqrt(600*.3048**2/area)
  const floor = parts('Continuous floor')[0]
  floor.updateMatrixWorld()
  const points = floor.geometry.attributes.position
  let actual = 0
  const top = []
  for (let i=0;i<points.count;i+=3) {
    const tri = [i,i+1,i+2].map(j=>new Vector3().fromBufferAttribute(points,j).applyMatrix4(floor.matrixWorld))
    if (tri.some(p=>Math.abs(p.y)>.00001)) continue
    const [a,b,c]=tri
    actual += Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))/2
    top.push(...tri)
  }
  assert.ok(Math.abs(actual-600*.3048**2)<.00001)
  for (const [u,v] of source) {
    assert.ok(top.some(p=>Math.hypot(p.x-(550.7-u)*k,p.z-(404.8-v)*k)<.00001))
  }
  const over=(x,z)=>new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0)).intersectObject(floor).length>0
  assert.ok(over(2.30,3.8) && !over(2.6,3.8))
  assert.ok(over(2.4,-4.5) && over(2.7,-4.21) && !over(2.9,-4.21) && !over(2.7,-4.4))
})

test('both headers lift out for the view from above, with no gaps in the closed envelope', async () => {
  const {scene, slots, parts} = await fixture()
  assert.equal(parts('Recessed panel').length, 12)
  assert.ok(bounds(parts('Acoustic ceiling tiles')[0]).min.y > 2.84)
  const head=parts('Doorway headers')[0]
  assert.equal(head.parent,slots.ceiling)
  scene.updateMatrixWorld(true)
  for (const z of [2.22,4.36]) {
    const fromAbove = new Raycaster(new Vector3(-1.5,4,z),new Vector3(0,-1,0),0,3.6)
    assert.ok(fromAbove.intersectObject(head,true).length>0)
    assert.equal(fromAbove.intersectObject(slots.walls,true).length,0)
  }
  for (const x of [-2.64,-1.49,-.41,.2,1.32,2.50]) {
    const toNorth = new Raycaster(new Vector3(x,1.47,-3.22),new Vector3(0,0,-1))
    assert.ok(toNorth.intersectObject(slots.walls,true).length>0)
  }
  scene.traverse(o => {
    if (!o.isMesh) return
    const {position, color} = o.geometry.attributes
    if (o.material.vertexColors) assert.equal(position.count, color.count)
    for (const attr of Object.values(o.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
  })
})

test('the hinged leaf clears the study and its moving collision bounds agree with the mesh', async () => {
  const {scene, ctx, exhibits, actions, parts, tick,blocks} = await fixture()
  const [leaf] = parts('Hinged study door')
  assert.ok(ctx.doorOpen())
  assert.ok(Math.abs(bounds(leaf).max.z-3.43)<.001)
  function blocked(x) {
    const ray = new Raycaster(new Vector3(x,1.3,1.5), new Vector3(0,0,1), 0, 1.1)
    return ray.intersectObject(exhibits.partition, true).length > 0
  }
  for (let n = 0; n < 6; n++) {
    const closed = n % 2 === 0
    actions.partition()
    for (let i = 0; i < 80; i++) {
      tick(1/60)
      const rects = blocks()
      assert.equal(rects.length,13)
      for (const [x,z] of [[.013,-.012],[.52,-.003],[1.09,-.038],[1.006,.049],[1.006,-.086]]) {
        const p = leaf.localToWorld(new Vector3(x,1,z))
        assert.ok(rects.some(([x0,z0,x1,z1])=>p.x>=x0-1e-6&&p.z>=z0-1e-6&&p.x<=x1+1e-6&&p.z<=z1+1e-6))
      }
      assert.ok(bounds(leaf).min.x > -2.135)
      assert.ok(bounds(leaf).max.z < 3.46)
    }
    scene.updateMatrixWorld(true)
    assert.equal(ctx.doorOpen(), !closed)
    for (const x of [-1.94,-1.68,-1.47,-1.2,-1.02]) assert.equal(blocked(x),closed)
    for (const x of [-2.36,-.48]) assert.equal(blocked(x),true)
  }
})

test('Venetian blinds stack above the sill and reverse cleanly', async () => {
  const {actions, parts, tick} = await fixture()
  const shades = parts('Venetian blind')
  assert.equal(shades.length, 2)
  const initial = shades.map(bounds)
  actions.room()
  tick(3)
  for (const blind of shades) assert.ok(Math.abs(bounds(blind).min.y - 1.143) < .001)
  for (let i = 0; i < 121; i++) {
    actions.room()
    tick((1 + i % 17) * .1)
    for (const [j, blind] of shades.entries()) {
      const current = bounds(blind)
      assert.ok(current.min.y > 1.14)
      assert.ok(current.max.distanceTo(initial[j].max) < .00001)
    }
  }
  tick(3)
  assert.deepEqual(shades.map(bounds), initial)
})
