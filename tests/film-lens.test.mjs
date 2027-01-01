import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {apertureCounts,rays,aperture,offsetEye,shutter} from '../scripts/film/lens.js'

test('Film rays have a centred exposure, a uniform disk and exact pixel and time strata',()=>{
  assert.throws(()=>rays(15))
  for(const n of apertureCounts){
    const table=rays(n)
    assert.deepEqual(table,rays(n))
    for(let d=0;d<5;d++){
      const axis=table.map(x=>x[d])
      assert.ok(Math.abs(axis.reduce((a,b)=>a+b))<2e-14)
      if(d<3)assert.deepEqual(axis.map(x=>Math.floor((x+.5)*n)).sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i))
    }
    for(const r of table)assert.ok(Math.hypot(r[3],r[4])<1)
    if(n>1){
      const power=table.reduce((s,[,,,x,y])=>s+x*x+y*y,0)/n
      assert.ok(Math.abs(power-.5)<1e-14)
    }
  }
})

test('Aperture rays from a tilted, asymmetric camera converge on the same focal plane',()=>{
  const w=3840,h=2160,table=rays(16)
  const c=new PerspectiveCamera(46,w/h,.01,80)
  c.position.set(.6,.91,-1.9)
  c.up.set(1,1,-2).normalize()
  c.lookAt(-1,1,.34)
  c.setViewOffset(w,h,74,-23,w,h)
  c.updateMatrixWorld()
  for(const d of [.11,.45,1.3,4.6]){
    const r=aperture(c,d,4.25)
    assert.ok(r>0)
    for(const sample of table){
      const e=c.clone()
      offsetEye(e,d,2*r,sample,w,h)
      assert.ok(e.position.distanceTo(c.position)<=r+1e-12)
      const image=(eye,z)=>new Vector3(.09*z,-.12*z,-z).applyMatrix4(c.matrixWorld).project(eye)
      const delta=z=>image(e,z).sub(image(c,z)).multiply(new Vector3(w/2,h/2,0)).add(new Vector3(sample[1],sample[2],0))
      assert.ok(delta(d).length()<1e-8)
      assert.ok(delta(1e6).length()<=4.250001)
      assert.ok(delta(.75*d).dot(delta(1.5*d))<0)
      const corner=new Vector3(.3,-.8,.01)
      assert.ok(corner.clone().unproject(e).project(e).distanceTo(corner)<1e-10)
    }
  }
  assert.throws(()=>aperture(c,.01,1))
})

test('Finite shutter time stays inside every cut and never moves the restored optical centre',()=>{
  const c=new PerspectiveCamera(50,16/9,.01,40)
  for(const velocity of [0,2,7]){
    let low,high
    const pose=t=>{
      low=Math.min(t,low)
      high=Math.max(t,high)
      c.position.set(.2,1,1.1)
      c.rotation.set(0,velocity*t,0)
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
    }
    for(const t of [2,2.00001,2.472,2.9999]){
      low=Infinity;high=-Infinity
      pose(t)
      const before=c.matrixWorld.clone()
      const span=shutter(c,pose,t,2,3,.67,false,16,3840,2160)
      assert.ok(span>=0&&span<=1/120&&low>=2&&high<3)
      assert.ok(before.equals(c.matrixWorld))
      if(t===2)assert.equal(span,0)
      if(t===2.472){
        if(!velocity)assert.equal(span,1/120)
        else assert.ok(shutter(c,pose,t,2,3,.67,true,16,3840,2160)<span)
      }
    }
  }
})
