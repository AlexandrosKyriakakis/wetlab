import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera, Raycaster} from 'three'
import {displayLayout,rowRole,screenIndex} from '../src/panorama/row.js'
import {clampEye,coverage,project} from '../src/panorama/projection.js'
import {zoomAnchor} from '../src/panorama/anchor.js'

const parse=query=>displayLayout(new URLSearchParams(query))
const counts=[2,3,4,5,6,12,33]
test('the lead is the middle or left middle and every panel has its own role',()=>{
  for(const screens of counts){
    const names=new Set()
    for(let screen=1;screen<=screens;screen++){
      const role=rowRole(screen,screens)
      assert.deepEqual(parse({screens,screen,session:'test'}),{screens,screen,role,session:'test'})
      assert.equal(screenIndex(role,screens),screen)
      if(screen===Math.ceil(screens/2))assert.equal(role,'center')
      names.add(role)
    }
    assert.equal(names.size,screens)
    assert(!screenIndex('below',screens))
    assert(!screenIndex('left1',screens))
    assert(!screenIndex('right'+screens,screens))
  }
  for(const role of ['center','left','right','below']){
    assert.deepEqual(parse({pano:role,session:'desk'}),{role,session:'desk'})
  }
})
test('single, incomplete or malformed links fall back to the standalone room',()=>{
  for(const query of ['', 'screens=1&screen=1', 'screens=3', 'screens=3&screen=4',
      'screens=2.5&screen=1','screens=2&screen=0','screens=5&screen=-1','pano=other']){
    assert.equal(parse(query+'&session=test'),undefined)
  }
  for(const session of ['','hello world','a'.repeat(81)])assert.equal(parse({screen:1,screens:2,session}),undefined)
})
function ray(camera,x,y){
  const r=new Raycaster()
  r.setFromCamera({x,y},camera)
  return r.ray.direction
}
test('horizontal windows meet edge to edge through resizing, zoom and leaning',()=>{
  const base=new PerspectiveCamera()
  base.rotation.set(.3,-.42,.071,'YXZ')
  base.position.set(1.1,1.5,-.3)
  for(const screens of counts)for(const aspect of [16/9,4/3,.8])for(const zoom of [.5,1,2.4]){
    const p={screens,aspect,distance:550}
    const eye=clampEye({x:55,y:-32,z:41},p,zoom)
    const cameras=Array.from({length:screens},(_,i)=>project(base.clone(),rowRole(i+1,screens),p,zoom,eye))
    for(const [i,camera] of cameras.entries()){
      assert(Math.abs(camera.aspect-aspect)<1e-10)
      if(i===0)continue
      for(const y of [-1,-.75,0,.38,1])assert(ray(camera,-1,y).distanceTo(ray(cameras[i-1],1,y))<1e-10)
    }
    const lead=project(new PerspectiveCamera(),'center',p,zoom)
    const left=project(new PerspectiveCamera(),rowRole(1,screens),p,zoom)
    const right=project(new PerspectiveCamera(),rowRole(screens,screens),p,zoom)
    assert(Math.abs(coverage(p,zoom).vertical-lead.fov)<1e-10)
    const span=ray(left,-1,0).angleTo(ray(right,1,0))*180/Math.PI
    assert(Math.abs(coverage(p,zoom).horizontal-span)<1e-10)
  }
})
test('a wheel gesture on the farthest display keeps the cursor on target',()=>{
  for(const screens of counts){
    const params={screens,aspect:16/9,distance:550}
    const role=rowRole(screens,screens)
    const x=.41,y=-.23
    const before=project(new PerspectiveCamera(),role,params)
    const after=new PerspectiveCamera()
    const shift=zoomAnchor({role,params,before:1,after:1.2,x,y,pitch:0})
    after.rotation.set(shift.pitch,shift.yaw,0,'YXZ')
    project(after,role,params,1.2)
    assert(ray(before,x,y).distanceTo(ray(after,x,y))<1e-10)
  }
})
