import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {build} from '../src/scene/cabinets.js'

// Build the real cabinet hinges. Only the artwork canvas needs a stand-in.
async function fixture() {
  const prior=globalThis.document, scene=new Scene()
  const grips={}, actions={}, updates=[], obstacles=[]
  const gradient=()=>({addColorStop(){}})
  try {
    globalThis.document={createElement:()=>({
      getContext:()=>({createRadialGradient:gradient,createLinearGradient:gradient,
        save(){},restore(){},translate(){},scale(){},setTransform(){},fillRect(){},fillText(){}})
    })}
    await build({
      scene, exhibit(){},
      action(id,label,fn) { actions[id]=fn },
      grip(key,grip) { grips[key]=grip },
      update(fn) { updates.push(fn) },
      dynamicBlocks(read) { obstacles.push(read) }
    })
  } finally {
    if(prior===undefined) delete globalThis.document
    else globalThis.document=prior
  }
  return {
    scene,grips,actions,cold:grips.fridge,outer:grips['incubator-outer'],inner:grips['incubator-inner'],
    tick(dt) { for(const update of updates) update(dt,{}) },
    blocks:()=>obstacles.flatMap(read=>read())
  }
}

function exact(grip,t) {
  assert.equal(grip.read(),t)
  assert.equal(grip.object.rotation.y,t*grip.travel)
}

function inside(rects,grip,offset) {
  const p=new Vector3(offset,0,0).applyMatrix4(grip.object.matrixWorld)
  assert.ok(rects.some(([x,z,r,b])=>x<=p.x && p.x<=r && z<=p.z && p.z<=b),grip.label)
}

test('cabinet drags set absolute angles and update walking bounds before the next frame',async()=>{
  const {scene,grips,cold,blocks,tick}=await fixture()
  for(const [key,id,name,travel] of [
    ['fridge','fridge','Right hinge · refrigerator',1.70],
    ['incubator-outer','incubator','Outer door hinge',1.82],
    ['incubator-inner','incubator','Glass door hinge',1.53]
  ]) {
    const grip=grips[key]
    assert.equal(grip.id,id)
    assert.equal(grip.object,scene.getObjectByName(name))
    assert.equal(grip.kind,'hinge')
    assert.equal(grip.axis,'y')
    assert.equal(grip.travel,travel)
    exact(grip,0)
  }
  assert.deepEqual(blocks(),[])
  for(const t of [.0001,.24,1,.721,.94,.13,0,1,0]) {
    assert.equal(cold.set(t),t===1?'Close door':'Open door')
    exact(cold,t)
    if(t) inside(blocks(),cold,-.565)
    else assert.deepEqual(blocks(),[])
    tick(10)
    exact(cold,t)
  }
  cold.set(1.2)
  exact(cold,1)
  cold.set(NaN)
  exact(cold,1)
  cold.set(-.1)
  exact(cold,0)
})

test('warm drags enforce the order and resume the next click step at a partial stop',async()=>{
  const {outer,inner,actions,tick,blocks}=await fixture()
  assert.equal(outer.set(.5),'Open outer door')
  inside(blocks(),outer,-.55)
  assert.ok(outer.enabled())
  assert.ok(!inner.enabled())
  tick(1)
  exact(outer,.5)
  exact(inner,0)
  assert.equal(actions.incubator(),'Open glass door')
  tick(.325)
  exact(outer,1)
  assert.ok(outer.enabled() && inner.enabled())
  const n=blocks().length
  for(const t of [.0001,.31,1,.97,.45]) {
    assert.equal(inner.set(t),t===1?'Close both doors':'Open glass door')
    assert.ok(!outer.enabled())
    assert.ok(blocks().length>n)
    inside(blocks(),inner,-.39)
    tick(4)
    exact(outer,1)
    exact(inner,t)
  }
  assert.equal(actions.incubator(),'Close both doors')
  tick(.65)
  exact(inner,1)
  assert.equal(inner.set(0),'Open glass door')
  assert.equal(blocks().length,n)
  assert.equal(outer.set(0),'Open outer door')
  assert.deepEqual(blocks(),[])
})

test('dragging one cabinet preserves the other animation and mid-click reversals',async()=>{
  const {cold,outer,inner,actions,tick,blocks}=await fixture()
  assert.equal(actions.fridge(),'Close door')
  assert.equal(actions.incubator(),'Open glass door')
  tick(.205)
  exact(cold,.15625)
  assert.equal(cold.set(.15625),'Open door')
  tick(.65)
  exact(cold,.15625)
  exact(outer,1)
  assert.equal(actions.fridge(),'Close door')
  tick(.205)
  assert.ok(Math.abs(cold.read()-.5)<1e-12)
  assert.equal(inner.set(.333),'Open glass door')
  tick(.82)
  exact(cold,1)
  exact(inner,.333)
  assert.equal(actions.incubator(),'Close both doors')
  tick(.07)
  assert.equal(actions.incubator(),'Open outer door')
  tick(.05)
  exact(outer,1)
  assert.ok(inner.read()>0)
  assert.ok(!outer.enabled())
  assert.equal(actions.fridge(),'Open door')
  for(let n=0;n<40;n++) {
    tick(.04)
    if(inner.read()>0) exact(outer,1)
  }
  exact(inner,0)
  exact(outer,0)
  exact(cold,0)
  assert.deepEqual(blocks(),[])
})

test('frame-sized click steps settle exactly on the shared opening and the closed stop',async()=>{
  const {actions,outer,inner,tick,blocks}=await fixture()
  const step=()=>{ for(let i=0;i<13;i++) tick(.05) }
  actions.incubator()
  step()
  exact(outer,1)
  exact(inner,0)
  actions.incubator()
  step()
  exact(inner,1)
  actions.incubator()
  step()
  exact(outer,1)
  exact(inner,0)
  assert.ok(outer.enabled() && inner.enabled())
  step()
  exact(outer,0)
  assert.deepEqual(blocks(),[])
})


test('replay setters restore both warm hinges when an earlier click has not arrived',async()=>{
  const {cold,inner,outer,blocks,tick,actions}=await fixture()
  actions.fridge()
  assert.ok(!inner.enabled())
  assert.equal(inner.set(.63),'Open glass door')
  exact(outer,1)
  exact(inner,.63)
  inside(blocks(),outer,-.55)
  inside(blocks(),inner,-.39)
  tick(.41)
  exact(cold,.5)
  exact(inner,.63)
  assert.ok(!outer.enabled())
  assert.equal(outer.set(.17),'Open outer door')
  exact(inner,0)
  exact(outer,.17)
  tick(1)
  exact(outer,.17)
  exact(cold,1)
  actions.incubator()
  tick(.04)
  assert.ok(!inner.enabled())
  assert.equal(inner.set(0),'Open glass door')
  exact(outer,1)
  exact(inner,0)
  assert.ok(outer.enabled() && inner.enabled())
  assert.equal(inner.set(1),'Close both doors')
  exact(inner,1)
  outer.set(0)
  exact(outer,0)
  exact(inner,0)
  cold.set(0)
  assert.deepEqual(blocks(),[])
})
