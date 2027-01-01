import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene } from 'three'
import { build } from '../src/scene/benches.js'

const grips = new Map(), exhibits = {}, actions = {}, updates = [], providers = []
const previous = globalThis.document
try {
  // Only decorative textures require a canvas. Test the actual furniture tree.
  globalThis.document = {
    createElement: () => ({ getContext: () => ({
      createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}
    }) })
  }
  await build({
    scene: new Scene(),
    exhibit(id, object) { (exhibits[id] ??= []).push(object) },
    action(id, label, apply) { (actions[id] ??= []).push(apply) },
    update(fn) { updates.push(fn) },
    block() {},
    dynamicBlocks(fn) { providers.push(fn) },
    grip(key, descriptor) {
      assert.ok(!grips.has(key), 'Duplicate grip ' + key)
      grips.set(key, descriptor)
    }
  })
} finally {
  if (previous === undefined) delete globalThis.document
  else globalThis.document = previous
}

const drawers = exhibits.drawer.map((_, i) => grips.get('drawer-' + i))
const stools = exhibits.stool.map((_, i) => grips.get('stool-' + i))
const blocks = () => providers.flatMap(fn => fn())
const advance = dt => updates.forEach(fn => fn(dt, {}))
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' should equal ' + b)

afterEach(() => {
  for (const drawer of drawers) drawer.set(0)
  stools[0].set(.44)
  stools[1].set(.696)
})

test('grips follow exhibit order and report physical axes and travel', () => {
  assert.equal(grips.size, 26)
  assert.equal(drawers.length, 24)
  assert.equal(stools.length, 2)
  for (const [i, grip] of drawers.entries()) {
    assert.equal(grip.object, exhibits.drawer[i])
    assert.deepEqual([grip.id, grip.label, grip.kind, grip.axis, grip.travel],
      ['drawer', 'Drawer', 'slide', 'z', .393])
    near(grip.read(), 0)
  }
  for (const [i, grip] of stools.entries()) {
    assert.equal(grip.object, exhibits.stool[i].getObjectByName('Adjustable seat'))
    assert.deepEqual([grip.id, grip.kind, grip.axis, grip.travel], ['stool', 'slide', 'y', .25])
    near(grip.read(), [.44, .696][i])
  }
})

test('every drawer moves continuously with immediate aisle bounds on either side', () => {
  for (const grip of drawers) {
    for (const fraction of [.001, .325, .89, .42, 1]) {
      grip.set(fraction)
      near(grip.read(), fraction)
      near(grip.object.position.z, fraction * .393)
      const { min, max } = new Box3().setFromObject(grip.object, true)
      assert.equal(blocks().length, 1)
      blocks()[0].forEach((value, i) => near(value, [min.x, min.z, max.x, max.z][i]))
    }
    grip.set(-1)
    near(grip.read(), 0)
    assert.deepEqual(blocks(), [])
  }
})

test('manual drawer stops survive idle frames, resume smoothly and close together', () => {
  const [toggle, close] = actions.drawer
  const a = drawers[0], b = drawers[9]
  a.set(.23)
  b.set(.74)
  advance(10)
  near(a.read(), .23)
  near(b.read(), .74)
  assert.equal(blocks().length, 2)
  toggle(a.object)
  toggle(b.object)
  advance(.00001)
  assert.ok(a.read() > .23 && a.read() < .23003)
  assert.ok(b.read() < .74 && b.read() > .73997)
  advance(1)
  near(a.read(), 1)
  near(b.read(), 0)
  b.set(.16)
  close()
  advance(.6)
  near(a.read(), 0)
  near(b.read(), 0)
  assert.deepEqual(blocks(), [])
})

test('dragging one object leaves other motions running and clicks can reverse them', () => {
  const toggle = actions.drawer[0]
  const [a, b] = drawers
  toggle(a.object)
  toggle(b.object)
  actions.stool[0](exhibits.stool[0])
  advance(.14)
  near(a.read(), .15625)
  a.set(.315)
  toggle(b.object)
  advance(.07)
  near(b.read(), .04296875)
  near(stools[0].object.position.y, .63 + .32 * .21)
  toggle(b.object)
  advance(.07)
  near(b.read(), .15625)
  advance(1)
  near(a.read(), .315)
  near(b.read(), 1)
  near(stools[0].read(), 1)
})

test('vertical grip moves the seat and lift together and resumes toward the farther end', () => {
  const toggle = actions.stool[0]
  toggle(exhibits.stool[0])
  toggle(exhibits.stool[1])
  advance(.1)
  stools[1].set(.56)
  advance(1)
  near(stools[0].read(), 1)
  near(stools[1].read(), .56)
  toggle(exhibits.stool[1])
  advance(1)
  near(stools[1].read(), 0)
  for (const [i, grip] of stools.entries()) {
    const stool = exhibits.stool[i]
    const lift = stool.children.find(o => o.isMesh && o.userData.dynamic)
    for (const fraction of [0, .19, .62, 1]) {
      grip.set(fraction)
      const height = .52 + .25 * fraction
      near(grip.object.position.y, height)
      near(lift.position.y + lift.scale.y / 2, height - .08)
      near(lift.position.y - lift.scale.y / 2, .369)
      advance(2)
      near(grip.read(), fraction)
      toggle(stool)
      advance(1)
      near(grip.read(), fraction > .5 ? 0 : 1)
    }
    grip.set(0)
    toggle(grip.object)
    advance(.1)
    near(grip.read(), .128)
    toggle(stool)
    advance(.1)
    near(grip.read(), 0)
    assert.deepEqual(blocks(), [])
  }
})

test('out-of-range inputs cannot push furniture beyond its stops', () => {
  for (const grip of [drawers[0], stools[1]]) {
    grip.set(4)
    near(grip.read(), 1)
    grip.set(NaN)
    near(grip.read(), 1)
    grip.set(-2)
    near(grip.read(), 0)
  }
})
