import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {fits} from '../src/ui/fits.js'
import {alignCamera} from '../src/ui/alignment-camera.js'
import {readdirSync,readFileSync,existsSync} from 'node:fs'

const photos=new Map()
for(const dir of readdirSync('references')){
  const index='references/'+dir+'/index.json'
  if(existsSync(index))for(const r of JSON.parse(readFileSync(index)))photos.set(r.id,r)
}
test('each calibrated view has a public product reference, a specific subject and a comparison note',()=>{
  const keys=new Set()
  for(const f of fits){
    const key=[f.which,f.ref].join('/')
    if(f.part)assert.match(f.part,/^[a-z0-9]+$/)
    assert(!keys.has(key))
    keys.add(key)
    const source=photos.get(f.ref)
    assert(source&&source.title&&source.publisher,f.ref)
    assert.equal(new URL(source.url).protocol,'https:')
    assert(['photo','catalogue'].includes(source.type),f.ref)
    assert.equal(source.local,'',f.ref)
    assert(f.note.length>40)
    assert(f.span>0&&f.cx>0&&f.cx<1&&f.cy>0&&f.cy<1)
    assert(Number.isInteger(f.which)&&f.which>=0)
  }
  assert(fits.length>=45)
  assert(fits.filter(f=>f.part).length>=17)
})
test('photo origin and frame corners project into the correct pixels in both camera types',()=>{
  for(const f of fits)for(const [w,h] of [[121.6,934],[1414,888],[1994.4,880.7]]){
    const c=alignCamera(f,w,h)
    assert(c.isOrthographicCamera||c.near>=.15*f.distance)
    const project=p=>p.applyQuaternion(c.quaternion).project(c)
    for(const [u,v] of [[0,0],[1,1],[.5,.5],[f.cx,f.cy],[.28,.6]]){
      const xy=()=>new Vector3((u-f.cx)*(w/h)*f.span,(f.cy-v)*f.span,0)
      c.setViewOffset(w,h,(.5-f.cx)*w,(.5-f.cy)*h,w,h)
      const p=project(xy())
      assert(Math.abs((p.x+1)*.5-u)<1e-10)
      assert(Math.abs((1-p.y)*.5-v)<1e-10)
      const X=23.75,Y=-331
      c.setViewOffset(w,h,(.5-f.cx)*w-X,(.5-f.cy)*h-Y,3840,2160)
      const q=project(xy())
      assert(Math.abs((q.x+1)*1920-X-w*u)<1e-7)
      assert(Math.abs((1-q.y)*1080-Y-h*v)<1e-7)
    }
  }
})
test('invalid camera values fail early',()=>{
  for(const args of [[{},10,10],[{span:.4},0,23],[{distance:-1,span:.5},30,20],[{span:.5,cx:NaN},130,202]])
    assert.throws(()=>alignCamera(...args),RangeError)
})
