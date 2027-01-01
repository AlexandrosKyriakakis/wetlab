import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Group, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createDisplayClip } from '../src/scene/arm.js'

const data = await readFile(new URL('../references/robot/fr3-lite.glb', import.meta.url))
const { scene } = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
const cassette = new Group(), shade = new Mesh()
const pose = createDisplayClip(scene, cassette, shade)
const anchor = scene.getObjectByName('Illustrated cassette anchor')
const right = new Vector3(.361,1.05,-.203)
const left = new Vector3(-.279,1.05,-.203)

function sample(cursor,mode='optics') {
  const step = Math.min(5,Math.floor(cursor))
  pose(0,{mode,step,progress:cursor-step})
  return cassette.position
}

test('the display label stays forward and the cassette never jumps between frames',()=>{
  let last = sample(0).clone()
  for(let n=1;n<=6000;n++) {
    const pos = sample(n/1000)
    assert.ok(pos.distanceTo(last)<.005)
    assert.ok(pos.y>=1.04999)
    assert.ok(Math.abs(cassette.quaternion.w)>.999999)
    last.copy(pos)
  }
})

test('the same cassette rests on each surface between transfers',()=>{
  for(const [cursor,dock] of [[1.8,right],[2.68,left],[4.2,left],[4.8,right]]) {
    assert.ok(sample(cursor).distanceTo(dock)<.00001)
    assert.ok(anchor.getWorldPosition(new Vector3()).distanceTo(dock)<.00001)
    assert.equal(shade.visible,true)
  }
  assert.ok(sample(2.2).y>1.24)
  assert.ok(sample(3.5).distanceTo(left)<1e-8)
  assert.ok(sample(4.5).y>1.24)
  assert.ok(sample(6).distanceTo(right)<1e-8)
})

test('seeking backward is repeatable and the other studies leave the arm parked',()=>{
  const moving = sample(2.2).clone()
  sample(0)
  const home = anchor.getWorldPosition(new Vector3())
  for(const mode of ['archive','water','density']) {
    assert.ok(sample(2.2).equals(moving))
    assert.ok(sample(3.6,mode).distanceTo(right)<1e-8)
    assert.ok(home.equals(anchor.getWorldPosition(new Vector3())))
  }
})

test('the arm stays over the island and clear of the shelf throughout the display',()=>{
  assert.ok(scene.position.distanceTo(new Vector3(.041,.909,-.703))<1e-8)
  // The new island ends at z .667 and its rear shelving starts around z −1.554.
  const bounds = new Box3(), sweep = new Box3()
  for(let n=0;n<=600;n++) {
    sample(n/100)
    sweep.union(bounds.setFromObject(scene))
  }
  assert.ok(sweep.min.x>=-.676 && sweep.max.x<=.758)
  assert.ok(sweep.min.z>=-1.554 && sweep.max.z<=.667)
  assert.ok(sweep.min.y>=.9)
})
