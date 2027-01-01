import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Raycaster, Vector3 } from 'three'
import { zoomAnchor } from '../src/panorama/anchor.js'
import { defaults, deskLayout, project } from '../src/panorama/projection.js'

const roles=['center','left','right','below']
const params={...deskLayout,fold:39,rightFold:27,tilt:55,advance:89,drop:20,rise:45,shift:-20}
const sample={role:'right',params,x:.31,y:-.54,pitch:-.17,roll:.13,before:1,after:1.28}
function close(actual,expected,epsilon=1e-9) {
  assert.ok(Math.abs(actual-expected)<epsilon,actual+' should equal '+expected)
}

function view(o,zoom,yaw,pitch) {
  const c=new PerspectiveCamera(65,1.3,.018,40)
  c.position.set(-2.31,1.68,2.24)
  c.rotation.set(pitch,yaw,o.roll??0,'YXZ')
  project(c,o.role,o.params,zoom,o.eye)
  const cast=new Raycaster()
  cast.setFromCamera(o,c)
  return {camera:c,ray:cast.ray}
}

// Independently reproject the original world hit into the adjusted camera,
// then invert the gesture with the updated hit distance.
function checkLock(o,yaw) {
  const a=view(o,o.before,yaw,o.pitch)
  const delta=zoomAnchor(o)
  assert.ok(delta.exact,JSON.stringify(o))
  const b=view(o,o.after,yaw+delta.yaw,o.pitch+delta.pitch)
  const hit=a.ray.at(o.distance??5,new Vector3())
  let distance=o.distance
  if (Number.isFinite(distance) || !o.eye) {
    const ndc=hit.clone().project(b.camera)
    close(ndc.x,o.x)
    close(ndc.y,o.y)
    assert.ok(ndc.z<1)
    if (Number.isFinite(distance)) distance=hit.distanceTo(b.ray.origin)
  } else close(a.ray.direction.distanceTo(b.ray.direction),0)
  const back=zoomAnchor({...o,before:o.after,after:o.before,pitch:o.pitch+delta.pitch,distance})
  assert.ok(back.exact)
  close(back.yaw,-delta.yaw)
  close(back.pitch,-delta.pitch)
}

test('asymmetric panels keep the original world hit at the same CSS point, including with eye parallax',()=>{
  let state=93284
  const rand=(a,b)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  for (const role of roles) for(let i=0;i<200;i++) {
    const [width,height]=role==='below'?[1728,1085]:[2560,1440]
    const px=rand(0,width), py=rand(0,height), before=rand(.96,1.35)
    checkLock({
      role,params,x:2*px/width-1,y:1-2*py/height,
      pitch:rand(-.28,.28),roll:rand(-.12,.12),
      before,after:before*rand(.88,1.14),
      eye:{x:rand(-95,95),y:rand(-64,64),z:rand(-64,64)},distance:rand(.42,6)
    },rand(-7,7))
  }
})

test('without a hit distance the cursor locks the distant ray, even on a wrapped panel',()=>{
  for (const role of roles) for (const eye of [undefined,{x:65,y:-36,z:44}])
    for (const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,0]]) {
      checkLock({...sample,role,eye,x,y,pitch:1e-10},2.12)
    }
  checkLock({role:'right',params:{...defaults,fold:40,rightFold:78,distance:335},
    x:1,y:.3,pitch:-.08,before:.64,after:.85},-1.6)
})

test('successive wheel events do not accumulate drift at a fixed object',()=>{
  for (const role of roles) {
    const o={...sample,role,eye:{x:87,y:62,z:-53}}
    let yaw=2.3
    const start=view(o,o.before,yaw,o.pitch)
    const hit=start.ray.at(.64,new Vector3())
    let distance=.64
    for (let i=1;i<=100;i++) {
      const after=1+.44*Math.sin(i*Math.PI/100)
      const delta=zoomAnchor({...o,after,distance})
      assert.ok(delta.exact)
      yaw+=delta.yaw
      o.pitch+=delta.pitch
      o.before=after
      const {camera}=view(o,after,yaw,o.pitch)
      const pixel=hit.clone().project(camera)
      close(pixel.x,o.x)
      close(pixel.y,o.y)
      distance=hit.distanceTo(camera.position)
    }
    close(yaw,2.3)
    close(o.pitch,sample.pitch)
  }
})

test('close objects with two possible positive hit depths retain the nearer heading',()=>{
  for (const distance of [.05,.13]) {
    const o={x:-.98,y:.1,role:'center',pitch:.07,roll:.005,eye:{x:140},distance,before:1,after:1.04}
    checkLock(o,.74)
    assert.ok(Math.abs(zoomAnchor(o).yaw)<.07)
  }
})

test('shared edges of adjacent displays give identical corrections',()=>{
  const p={...defaults,fold:52,rightFold:19,tilt:45,shift:72}
  const solve=(role,x,y)=>zoomAnchor({...sample,role,params:p,x,y,eye:{x:61,y:33,z:-42},distance:1.42})
  function same(a,b) {
    assert.ok(a.exact&&b.exact)
    close(a.pitch,b.pitch)
    close(a.yaw,b.yaw)
  }
  for (const t of [-1,-.38,0,.79,1]) {
    same(solve('left',1,t),solve('center',-1,t))
    same(solve('right',-1,t),solve('center',1,t))
    same(solve('below',t,1),solve('center',(2*p.shift+344.24*t)/596.736,-1))
  }
})

test('pitch boundaries, a ray parallel to the pitch axis and unreachable near hits remain finite',()=>{
  for (const sign of [-1,1]) {
    const o={x:0,y:.08*sign,pitch:1.52*sign,before:1,after:2.5}
    const r=zoomAnchor(o)
    assert.equal(r.exact,false)
    close(o.pitch+r.pitch,sign*1.53)
    close(r.yaw,0)
  }
  const side=zoomAnchor({role:'right',params:{fold:60},x:1,y:0,pitch:.2,
    before:1.2,after:596.736*Math.sin(Math.PI/3)/defaults.distance})
  assert.equal(side.exact,false)
  assert.ok(Number.isFinite(side.yaw))
  close(side.pitch,0)
  const near=zoomAnchor({x:-1,y:0,pitch:0,before:1,after:5,eye:{x:140},distance:.07})
  assert.equal(near.exact,false)
  assert.ok([near.yaw,near.pitch].every(Number.isFinite))
})

test('equal zoom never changes the heading and invalid inputs are rejected',()=>{
  const o=Object.freeze({...sample,eye:Object.freeze({x:47}),distance:1.3})
  assert.deepEqual(zoomAnchor({...o,after:o.before}),{yaw:0,pitch:0,exact:true})
  for (const invalid of [{x:NaN},{y:Infinity},{pitch:NaN},{roll:-Infinity},{after:0},
    {before:-1},{role:'unknown'},{distance:0},{distance:NaN},{eye:{z:NaN}}]) {
    assert.throws(()=>zoomAnchor({...o,...invalid}),RangeError)
  }
})
