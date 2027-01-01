import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Scene,Vector3,Raycaster} from 'three'
import {polarized} from '../src/scene/polarizing.js'
import {landmarks} from '../src/ui/parts.js'

const scene=new Scene(),actions=[],updates=[],exhibits=[]
const prior=globalThis.document
let root
try{
  // Exercise the same geometry used in the room without a browser or GPU.
  // Simulate drawing commands, never load the source archive over the network.
  globalThis.document={createElement(){
    const noOp=()=>{},ctx={
      createRadialGradient:()=>({addColorStop:noOp}),
      fillText:noOp,fillRect:noOp,save:noOp,restore:noOp,rotate:noOp,
      beginPath:noOp,arc:noOp,clip:noOp,translate:noOp,scale:noOp
    }
    return {getContext:()=>ctx}
  }}
  root=polarized({
    scene,
    exhibit(id,obj){exhibits.push({id,obj})},
    action(id,name,fn){actions.push({id,name,fn})},
    update(fn){updates.push(fn)}
  })
}finally{
  if(prior===undefined)delete globalThis.document
  else globalThis.document=prior
}
scene.updateMatrixWorld(true)
const all=name=>root.getObjectsByProperty('name',name)
const get=name=>root.getObjectByName(name)
const bounds=obj=>new Box3().setFromObject(obj,true)
const span=obj=>bounds(obj).getSize(new Vector3()).multiplyScalar(1000)
const close=(actual,expected,tolerance=.2)=>assert.ok(
  Math.abs(actual-expected)<tolerance,`${actual} differs from ${expected} by more than ${tolerance}`
)

test('Nikon LV100N POL LED stand follows the front and side elevations',()=>{
  // The microscope faces west. The depth is on world X and width on Z.
  const body=get('ECLIPSE LV100N POL LED')
  close(span(get('Rear column')).z,251)
  close(span(body).y,543)
  close(span(body).x,461+194-100)
  // The objective-side lip is 100 mm in front of the through axis.
  // The rear housing is 361 mm behind it. The projecting eyepieces
  // explain the longer overall depth.
  const zAxis=body.getWorldPosition(new Vector3()).x
  close((bounds(body).max.x-zAxis)*1000,361)
  close((zAxis-bounds(body).min.x)*1000,194)
  const stage=get('Graduated circular stage')
  const ray=new Raycaster(new Vector3(zAxis-.067,1.3,-2.1),new Vector3(0,-1,0))
  const face=ray.intersectObject(stage,true)[0]
  assert.ok(face)
  close((face.point.y-.9)*1000,202)
  for(const barrel of all('Objective barrel'))assert.ok(bounds(barrel).min.y>face.point.y)
})

test('Digital Sight 100 matches its independent drawing and sits above the collar',()=>{
  const cam=get('Digital Sight 100'),mount=get('Silver camera collar')
  const size=span(cam)
  close(size.z,120)
  close(size.y,75)
  close(size.x,74)
  assert.ok(bounds(cam).intersectsBox(bounds(mount)))
  assert.ok(bounds(mount).intersectsBox(bounds(get('Trinocular head'))))
  close(cam.getWorldPosition(new Vector3()).x,2.355,.0001)
})

test('The instrument fits its table footprint with the leads outside Object View',()=>{
  const b=bounds(get('Polarizing microscope'))
  assert.ok(b.min.x>1.933 && b.max.x<2.843)
  assert.ok(b.min.z>-3.255 && b.max.z<-1.816)
  close(b.min.y,.9,.00001)
  assert.ok(b.max.y<1.6)
  const power=bounds(get('Power lead')),signal=bounds(get('Signal lead'))
  assert.ok(power.min.y>=.9&&signal.min.y>=.9)
  assert.ok(power.containsPoint(new Vector3(2.866,.987,-2.527)))
  assert.ok(signal.containsPoint(new Vector3(2.679,.906,-1.601)))
  assert.ok(signal.intersectsBox(bounds(get('Digital Sight 100'))))
  assert.ok(power.intersectsBox(b))
})

test('Stereo gesture is reversible, with both camera and stage fixed',()=>{
  assert.equal(exhibits.length,1)
  assert.equal(exhibits[0].id,'microscope')
  assert.equal(exhibits[0].obj,root)
  assert.equal(actions.length,1)
  assert.equal(actions[0].name,'Spread the eyepieces')
  assert.equal(actions[0].id,'microscope')
  const eyes=all('Eyepiece tube')
  assert.equal(eyes.length,2)
  assert.equal(all('Objective barrel').length,5)
  assert.equal(all('Concentric focus wheel').length,2)
  const gap=()=>Math.abs(eyes[0].position.x-eyes[1].position.x)
  const start=gap()
  const stationary=['Digital Sight 100','Graduated circular stage','Rear column'].map(get)
  const prior=stationary.map(obj=>obj.matrixWorld.clone())
  const tick=dt=>{
    for(const fn of updates)fn(dt,{})
    scene.updateMatrixWorld(true)
    stationary.forEach((obj,i)=>assert.ok(obj.matrixWorld.equals(prior[i])))
  }
  assert.equal(actions[0].fn(),'Return the eyepieces')
  tick(.25)
  const midway=gap()
  assert.ok(midway>start)
  tick(1)
  assert.ok(gap()>midway)
  assert.equal(actions[0].fn(),'Spread the eyepieces')
  tick(1)
  close(gap(),start,1e-8)
})

test('Object View landmarks survive batching and every generated vertex is finite',()=>{
  for(const [name] of landmarks.microscope){
    const part=get(name)
    assert.ok(part,`Missing ${name}`)
    assert.ok(!bounds(part).isEmpty(),`Empty: ${name}`)
  }
  root.traverse(n=>{
    if(!n.isMesh)return
    for(const key of ['position','normal','uv']){
      const a=n.geometry.getAttribute(key)
      assert.ok(a?.array.every(Number.isFinite),n.name+' has invalid '+key)
    }
  })
})

test('Nikon source records cite six exterior images and drawings on the publisher’s site',()=>{
  const dir=new URL('../references/polarizing/',import.meta.url)
  const entries=JSON.parse(readFileSync(new URL('index.json',dir)))
  for(const [i,t] of ['photo','drawing','photo','drawing','photo','photo'].entries()){
    const item=entries.find(n=>n.id==='polarizing-0'+(i+1))
    assert.equal(item.type,t)
    assert.equal(new URL(item.url).hostname,'industry.nikon.com')
    assert.equal(new URL(item.url).protocol,'https:')
    assert.match(item.url,i===4?/\.pdf#page=2$/:/\.(?:jpe?g|png)$/i)
    assert.equal(item.local,'')
  }
})
