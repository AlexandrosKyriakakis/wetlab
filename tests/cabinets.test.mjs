import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3} from 'three'
import {build} from '../src/scene/cabinets.js'

// Keep the real geometry and transforms. The only canvas use here is the
// artwork for labels and floor contact shadows.
async function fixture() {
  const prior = globalThis.document
  const scene = new Scene(), exhibits = {}, actions = {}, updates = [], providers = []
  try {
    globalThis.document = {createElement:()=>({
      getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),
        save(){},restore(){},translate(){},scale(){},setTransform(){},fillRect(){},fillText(){}})
    })}
    await build({
      scene, exhibit(id,obj){(exhibits[id]??=[]).push(obj)}, action(id,label,fn){actions[id]=fn},
      update(fn){updates.push(fn)}, dynamicBlocks(fn){providers.push(fn)}
    })
  } finally {
    if (prior===undefined) delete globalThis.document
    else globalThis.document = prior
  }
  function tick(dt) {
    for (const update of updates) update(dt,{})
    scene.updateMatrixWorld(true)
  }
  tick(0)
  return {scene, fridge:exhibits.fridge[0],incubator:exhibits.incubator[0],exhibits, actions, tick, blocks:()=>providers.flatMap(fn=>fn())}
}

const near = (a,b) => assert.ok(Math.abs(a-b)<.00001,a+' should equal '+b)
function box(group) {
  const bounds = new Box3()
  group.traverse(o=>{
    if(o.isMesh && !o.userData.shadowCard && o.name!=='Power lead') bounds.expandByObject(o,true)
  })
  return bounds
}

test('the mobile pedestal and both housings fit the suite placement without scaling', async () => {
  const {scene,fridge,incubator,exhibits}=await fixture()
  assert.deepEqual(fridge.position.toArray(),[1.623,0,3.773])
  assert.deepEqual(incubator.position.toArray(),[.666,.9,3.773])
  for (const cabinet of [fridge,incubator]) {
    near(cabinet.getWorldDirection(new Vector3()).z,-1)
    assert.deepEqual(cabinet.scale.toArray(),[1,1,1])
  }
  const stand = scene.getObjectByName('Mobile instrument pedestal')
  assert.deepEqual(exhibits.incubator,[incubator,stand])
  const f = box(fridge), c = box(incubator), s = box(stand)
  near(f.max.y,1.884)
  near(f.max.x-f.min.x,.597)
  near(f.max.z-f.min.z,.654+.045)
  near(f.min.z,3.401)
  near(f.max.z,4.1)
  near(c.max.y-c.min.y,.625)
  near(s.min.x,.291)
  near(s.max.x,1.041)
  near(s.min.z,3.398)
  near(s.max.z,4.148)
  near(s.min.y,0)
  near(s.max.y,c.min.y)
  assert.ok(c.min.x>s.min.x && c.max.x<s.max.x && c.min.z>s.min.z && c.max.z<s.max.z)
  assert.ok(s.max.x < f.min.x)
})

test('part highlights retain the full panels and storage boxes, with a direct click on each pull',async()=>{
  const {scene}=await fixture()
  for (const [name,minWidth] of [
    ['Insulated door',.59],['Insulated outer door',.55],['Glass inner door',.39],
    ['Control fascia · display only',.24],['Closed storage box A1',.17],['Closed storage box C1',.17]
  ]) {
    const b = box(scene.getObjectByName(name))
    assert.ok(b.max.x-b.min.x>minWidth, name+' is missing opaque parts')
  }
  assert.ok(box(scene.getObjectByName('Closed storage box A1')).min.y >
            box(scene.getObjectByName('Closed storage box C1')).max.y)
  for(const name of ['Enamel pull','Glass door latch','Charcoal outer pull'])
    assert.equal(scene.getObjectByName(name).userData.actionIndex,0)
})

test('moving-door obstacles cover actual geometry and leave clearance to both neighbours', async () => {
  const {scene,actions,tick,blocks}=await fixture()
  const cold = scene.getObjectByName('Right hinge · refrigerator')
  const outer = scene.getObjectByName('Outer door hinge')
  const inner = scene.getObjectByName('Glass door hinge')
  const sweep = [cold,outer,inner].map(()=>new Box3())
  const p = new Vector3()
  function verify() {
    const rectangles=blocks()
    for (const [id,part] of [cold,outer,inner].entries()) {
      sweep[id].union(box(part))
      if (part.rotation.y<.01) continue
      part.traverse(obj=>{
        if (!obj.isMesh) return
        const a=obj.geometry.attributes.position
        const eps=.00001
        for(let i=0;i<a.count;i++) {
          p.fromBufferAttribute(a,i).applyMatrix4(obj.matrixWorld)
          if (!rectangles.some(([x,z,r,b])=>x-eps<=p.x && p.x<=r+eps && z-eps<=p.z && p.z<=b+eps))
            assert.fail(part.name+' unguarded vertex '+p.toArray().join(', '))
        }
      })
    }
  }
  assert.deepEqual(blocks(),[])
  assert.equal(actions.fridge(),'Close door')
  assert.equal(actions.incubator(),'Open glass door')
  for(let n=0;n<18;n++) {tick(.05);verify();near(inner.rotation.y,0)}
  near(cold.rotation.y,1.70)
  near(outer.rotation.y,1.82)
  const openCount=blocks().length
  assert.equal(actions.incubator(),'Close both doors')
  for(let n=0;n<15;n++) {tick(.05);verify()}
  near(inner.rotation.y,1.53)
  assert.ok(blocks().length>openCount)
  const [c,o,i]=sweep
  // Check aggregate sweeps to cover simultaneous and independent opening.
  assert.ok(c.min.x>1.041 && c.max.x<2.171 && c.min.z>2.743)
  for(const b of [o,i]) assert.ok(b.min.x>.113 && b.max.x<c.min.x && b.min.z>2.34)
  assert.equal(actions.fridge(),'Open door')
  assert.equal(actions.incubator(),'Open outer door')
  for(let n=0;n<27;n++) {
    tick(.05)
    if(inner.rotation.y>0)near(outer.rotation.y,1.82)
  }
  for(const hinge of [cold,outer,inner]) near(hinge.rotation.y,0)
  assert.deepEqual(blocks(),[])
  // A second click while opening reverses the fridge. The inner panel can
  // only move after its outer neighbour has fully cleared the aperture.
  actions.fridge(); actions.incubator(); tick(.21)
  actions.fridge(); actions.incubator(); tick(.22)
  near(cold.rotation.y,0)
  near(inner.rotation.y,0)
  actions.incubator(); tick(.5)
  assert.deepEqual(blocks(),[])
})
