import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {build} from '../src/scene/office.js'

const docked=-.142, travel=-1.62-docked
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' ≠ '+b)

// Keep the real scene hierarchy and update callbacks. None of the office
// displays need a browser canvas for this mechanical check.
async function office(){
  const scene=new Scene(),actions=[],grips=[],updates=[]
  const original=globalThis.document
  const drawing={
    save(){},restore(){},translate(){},rotate(){},fill(){},stroke(){},arc(){},
    beginPath(){},roundRect(){},lineTo(){},fillText(){},fillRect(){},
    createRadialGradient:()=>({addColorStop(){}})
  }
  try{
    globalThis.document={createElement:()=>({getContext:()=>drawing})}
    await build({
      scene,block(){},exhibit(){},
      grip(id,g){if(id==='chair')grips.push(g)},
      action(id,label,fn){if(id==='chair')actions.push({label,fn})},
      update(fn){updates.push(fn)}
    })
  }finally{
    if(original===undefined)delete globalThis.document
    else globalThis.document=original
  }
  function tick(dt){
    for(const update of updates)update(dt,{mode:'optics',step:0,progress:0})
    scene.updateMatrixWorld(true)
  }
  tick(0)
  assert.equal(grips.length,1)
  return {scene,grip:grips[0],click:actions[0].fn,label:actions[0].label,tick}
}

test('only the upper seat turns, immediately and without idle drift',async()=>{
  const {scene,grip:g,label,tick}=await office()
  const seat=scene.getObjectByName('Swivelling seat')
  const wheel=scene.getObjectByName('Twin wheel'),base=wheel.matrixWorld.clone()
  assert.equal(g.object,seat)
  assert.equal(g.id,'chair')
  assert.equal(g.kind,'hinge')
  assert.equal(g.axis,'y')
  assert.equal(g.travel,travel)
  assert.equal(g.label,'Swivel chair')
  assert.equal(label,g.label)
  assert.equal(g.read(),0)
  for(const t of [.125,.75,.5,1.2,-.25,.331]){
    const position=Math.max(0,Math.min(1,t))
    assert.equal(g.set(t),position<.5?'Swivel chair':'Face desk')
    assert.equal(seat.rotation.y,docked+travel*position)
    near(g.read(),position)
    for(const dt of [0,1/60,.25,5])tick(dt)
    assert.equal(seat.rotation.y,docked+travel*position)
    assert.ok(wheel.matrixWorld.equals(base))
  }
})

test('a click reverses the pending target and a drag can arrest either turn',async()=>{
  const {grip:g,click,tick}=await office()
  for(const t of [.22,.78]){
    const next=g.set(t),reverse=t<.5?'Face desk':'Swivel chair'
    assert.equal(click(),reverse)
    tick(.01)
    const moving=g.read()
    assert.ok(t<.5?moving>t&&moving<.5:moving<t&&moving>.5)
    assert.equal(click(),next)
    tick(.05)
    assert.ok(t<.5?g.read()<moving:g.read()>moving)
    assert.equal(click(),reverse)
    tick(.01)
    const stopped=g.read()
    assert.equal(g.set(stopped),next)
    tick(3)
    near(g.read(),stopped)
    assert.equal(click(),reverse)
    tick(3)
    assert.equal(g.read(),t<.5?1:0)
  }
})

test('absolute stops and click destinations agree across different peer histories',async()=>{
  const a=await office(),b=await office()
  a.click()
  a.tick(.7)
  for(const t of [.5,.36,.91]){
    assert.equal(a.grip.set(t),b.grip.set(t))
    assert.equal(a.grip.read(),b.grip.read())
    assert.equal(a.click(),b.click())
    for(let i=0;i<30;i++)a.tick(.02)
    for(let i=0;i<20;i++)b.tick(.03)
    near(a.grip.read(),b.grip.read())
    a.tick(3)
    b.tick(2)
    assert.equal(a.grip.read(),t<.5?1:0)
    assert.equal(a.grip.read(),b.grip.read())
  }
})
