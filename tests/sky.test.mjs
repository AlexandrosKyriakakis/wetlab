import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {views,landmarks} from '../src/sphere/views.js'
import {aim} from '../src/sphere/camera.js'
import {guide} from '../src/guide.js'
import {directions,visibleFaces} from '../src/sphere/details.js'
import {deskLayout} from '../src/panorama/projection.js'
const near=(x,y,n=1e-8)=>assert(Math.abs(x-y)<n,x+' differs from '+y)
const roles=['center','left','right','below']
test('360° eye positions, initial targets and all 71 object labels',()=>{
  let count=0
  for(const v of views){
    const c=aim(new T.PerspectiveCamera(),{...v,zoom:1},16/9)
    const value=new T.Vector3(...v.aim).project(c)
    near(value.x,0)
    near(value.y,0)
    assert(value.z>-1&&value.z<1)
    assert.equal(new Set(v.spots).size,v.spots.length)
    for(const id of v.spots){
      count++
      assert(guide[id]?.title&&guide[id].what&&guide[id].why,id)
      assert(landmarks[id].every(Number.isFinite),id)
    }
  }
  assert.equal(views.length,8)
  assert.equal(count,71)
})
test('Each detail face has the same handedness as the physical display',()=>{
  for(const [name,[f,u,v]] of Object.entries(directions)){
    const c=new T.PerspectiveCamera(73,1)
    c.up.fromArray(v)
    c.lookAt(...f)
    c.updateMatrixWorld()
    const basis=new T.Vector3(...u).cross(new T.Vector3(...v))
    near(basis.dot(new T.Vector3(...f)),-1)
    const hits=visibleFaces(c)
    assert.equal(hits.length,1)
    assert.equal(hits[0].name,name)
    near(hits[0].area,1)
  }
})
test('Six clipped faces cover every pixel once on each off-center frustum',()=>{
  const cam=new T.PerspectiveCamera()
  for(const role of roles)for(const v of views)for(const zoom of [.64,1,1.3,4]){
    for(const turn of [-1.6,0,1.1]){
      const config={...deskLayout,advance:45,shift:-20,rise:57,fold:53,rightFold:42}
      aim(cam,{...v,zoom,pitch:turn},16/9,{role,config})
      const parts=visibleFaces(cam)
      near(parts.reduce((sum,p)=>sum+p.area,0),1,1e-6)
      assert(parts.every((v,k)=>v.area>0&&(!k||parts[k-1].area>=v.area)))
    }
  }
})
test('A 45° view contains equal areas of both adjacent faces',()=>{
  const cam=aim(new T.PerspectiveCamera(),{i:0,zoom:1,heading:Math.PI/4,pitch:0},1)
  const hits=visibleFaces(cam)
  assert.deepEqual(hits.map(hit=>hit.name).sort(),['front','right'])
  hits.forEach(hit=>near(hit.area,.5))
})
