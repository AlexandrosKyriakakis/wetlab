import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4, Scene, Vector3} from 'three'
import {build} from '../src/scene/room.js'

async function fixture() {
  const grips=new Map(), actions={}, updates=[]
  const ctx={
    scene:new Scene(), exhibit(){}, slot(){},
    grip(key,spec){ assert.ok(!grips.has(key)); grips.set(key,spec) },
    action(id,label,fn){ assert.ok(!actions[id]); actions[id]={label,fn} },
    dynamicBlocks(fn){ this.blocks=fn },
    update(fn){ updates.push(fn) }
  }
  await build(ctx)
  return {ctx,grips,actions,tick:dt=>updates.forEach(fn=>fn(dt))}
}

function near(a,b,epsilon=1e-10) {
  assert.ok(Math.abs(a-b)<epsilon,`${a} vs ${b}`)
}

test('dragging the door moves the leaf and its collision rectangles before the next frame',async()=>{
  const {ctx,grips,tick}=await fixture()
  const door=grips.get('partition'),leaf=door.object
  assert.deepEqual([door.id,door.label,door.kind,door.axis,door.travel],
    ['partition','Study door','hinge','y',-Math.PI/2])
  assert.equal(leaf,ctx.scene.getObjectByName('Hinged study door'))
  assert.ok(leaf.children.some(n=>n.isMesh))
  assert.equal(door.read(),1)
  for(const t of [0,.21,.5,.81,1,.29]){
    assert.equal(door.set(t),t<.5?'Open study door':'Close study door')
    assert.equal(door.read(),t)
    near(leaf.rotation.y,t*door.travel)
    assert.equal(ctx.doorOpen(),t===1)
    const rects=ctx.blocks()
    assert.equal(rects.length,13)
    for(const [i,x,z] of [[0,.01,0],[6,.56,-.035],[11,1.09,0],[12,1.006,.049],[12,1.006,-.086]]){
      const p=leaf.localToWorld(new Vector3(x,1,z))
      const [x0,z0,x1,z1]=rects[i]
      assert.ok(x0<=p.x&&p.x<=x1&&z0<=p.z&&p.z<=z1)
    }
    const snapshot=rects.map(b=>b.slice())
    tick(10)
    assert.equal(door.read(),t)
    assert.deepEqual(ctx.blocks(),snapshot)
  }
})

test('either lower rail moves both blinds, their slats and the daylight fraction together',async()=>{
  const {ctx,grips,tick}=await fixture()
  const rails=[grips.get('blind-0'),grips.get('blind-1')]
  assert.notEqual(rails[0].object,rails[1].object)
  for(const rail of rails){
    assert.deepEqual([rail.id,rail.kind,rail.axis,rail.object.name],['room','slide','y','Venetian lower rail'])
    near(rail.travel,-1.267)
    assert.ok(rail.object.children.some(n=>n.isMesh))
    assert.equal(rail.read(),0)
  }
  for(const [i,t] of [1,.37,.92,.04,.5,0].entries()){
    assert.equal(rails[i%2].set(t),t<.5?'Lower Venetian blinds':'Raise Venetian blinds')
    assert.equal(ctx.shadeFraction,t)
    for(const rail of rails){
      assert.equal(rail.read(),t)
      const blind=rail.object.parent, y=rail.object.position.y
      near(y,-.079+rail.travel*t)
      near(blind.getObjectByName('Ladder cords').scale.y,-y)
      const blades=blind.getObjectByName('25 mm aluminium slats')
      const blade=new Matrix4(),rung=new Matrix4()
      blades.getMatrixAt(62,blade)
      blind.getObjectByName('Ladder rungs').getMatrixAt(62,rung)
      assert.ok(rung.equals(blade))
      assert.ok(blade.elements[13]>y&&blade.elements[13]<y+.03)
      assert.ok(blades.boundingBox.min.y>y-.001&&blades.boundingBox.min.y<y+.03)
    }
    tick(10)
    assert.equal(ctx.shadeFraction,t)
    assert.equal(rails[1].read(),t)
  }
})

test('clicks reverse an active motion and go to the farther endpoint after a partial drag',async()=>{
  const {grips,actions,tick}=await fixture()
  for(const [key,seconds,start,labels] of [
    ['partition',1.16,1,['Open study door','Close study door']],
    ['blind-1',2.1,0,['Lower Venetian blinds','Raise Venetian blinds']]
  ]){
    const grip=grips.get(key),action=actions[grip.id]
    assert.equal(action.label,labels[start])
    assert.equal(action.fn(),labels[1-start])
    tick(seconds/4)
    near(grip.read(),start ? .84375 : .15625)
    assert.equal(action.fn(),labels[start])
    tick(seconds/4)
    near(grip.read(),start)
    action.fn()
    tick(seconds/3)
    for(const t of [.18,.87,.5]){
      const end=t<.5?1:0
      assert.equal(grip.set(t),labels[1-end])
      tick(4)
      assert.equal(grip.read(),t)
      assert.equal(action.fn(),labels[end])
      tick(seconds*.0001)
      assert.ok((grip.read()-t)*(end-t)>0)
      near(grip.read(),t,.00016)
      tick(seconds)
      assert.equal(grip.read(),end)
    }
    grip.set(-1)
    assert.equal(grip.read(),0)
    grip.set(2)
    assert.equal(grip.read(),1)
    grip.set(NaN)
    assert.equal(grip.read(),1)
  }
})
