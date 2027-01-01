import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3, Matrix4, PerspectiveCamera, Raycaster, Scene, Vector3} from 'three'
import {build} from '../src/scene/carousel.js'
import {build as benches} from '../src/scene/benches.js'
import {build as glass} from '../src/scene/glass.js'
import {landmarks} from '../src/ui/parts.js'
import {stations} from '../src/world.js'

const previous=globalThis.document
const display=new Scene(),adjacent=new Scene(),registrations=[],labels=[]
const gradient=()=>({addColorStop(){}})
try {
  // The atlas is the only browser dependency. Keep the 3D meshes, all world
  // transforms, worktop surface and nearest glassware for physical checks.
  globalThis.document={createElement(){
    const ink=new Proxy({
      measureText:s=>({width:s.length*10}),
      fillText:s=>labels.push(s),
      createLinearGradient:gradient,createRadialGradient:gradient
    },{get:(obj,key)=>obj[key]??(()=>{})})
    return {getContext:()=>ink}
  }}
  await build({scene:display,exhibit:(id,obj)=>registrations.push([id,obj])})
  const ctx={scene:adjacent,exhibit(){},action(){},update(){},block(){},dynamicBlocks(){}}
  await benches(ctx)
  await glass(ctx)
}finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
}
display.updateMatrixWorld(true)
adjacent.updateMatrixWorld(true)
const root=display.children[0]
const physical=root.children.filter(c=>c.isMesh&&!c.userData.shadowCard)
const shells=physical.filter(m=>m.name.startsWith('Research plus'))
const bounds=obj=>new Box3().setFromObject(obj,true)
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b} (tolerance ${tol})`)

test('one static carousel with six shells and all named inspection landmarks',()=>{
  assert.equal(registrations.length,1)
  assert.equal(registrations[0][0],'carousel')
  assert.equal(registrations[0][1],root)
  assert.equal(shells.length,6)
  assert.deepEqual(labels.slice(0,3),['eppendorf','eppendorf','Research plus'])
  assert.equal(landmarks.carousel.length,4)
  for(const [name] of landmarks.carousel){
    const part=root.getObjectByName(name)
    assert.ok(part?.isMesh&&part.visible&&!part.userData.shadowCard,name)
  }
  const cradle=root.getObjectByName('Pipette Holder 2 · cradle')
  const copies=root.getObjectByName('Five matching cradles')
  const supports=root.getObjectByName('Six lower supports')
  assert.equal(copies.count,5)
  assert.equal(supports.count,6)
  assert.equal(copies.geometry,cradle.geometry)
  for(let i=0;i<6;i++) {
    const upper=cradle.matrix.clone(),lower=new Matrix4()
    if(i<5)copies.getMatrixAt(i,upper)
    supports.getMatrixAt(i,lower)
    for(const support of [upper,lower])support.elements.forEach((v,j)=>near(v,shells[i].matrix.elements[j],1e-6))
  }
})

test('study markers identify the blue cap, upper bridge, crown and base',()=>{
  const heights=[.336,.304,.373,.017]
  for(const [i,[name]] of landmarks.carousel.entries()){
    const center=bounds(root.getObjectByName(name)).getCenter(new Vector3())
    near(center.y-root.position.y,heights[i],.001)
  }
})

test('the blue exterior retains its published 242 mm length',()=>{
  const record=JSON.parse(readFileSync(new URL('../references/carousel/index.json',import.meta.url)))
  assert.match(record.find(r=>r.id==='carousel-07').note,/242 mm/)
  const blue=root.getObjectByName('Research plus · blue shell')
  const whole=bounds(blue).union(bounds(root.getObjectByName('Blue shell · lower body')))
  near(whole.getSize(new Vector3()).y,.242,1e-6)
})

test('projected silhouette and five visible lower ends match carousel-01',()=>{
  // Fit to carousel-01 (1440 × 1506) using the ellipses of the crown and
  // foot, cap centres and blue shell length. These are photo coordinates.
  // This regression check uses the same photographic fit as the model.
  const axis=new Vector3(0,1,0),pitch=.4453,roll=-.0044
  const frame=new Box3(),part=new Box3(),point=new Vector3()
  const ends=new Map([
    ['Blue shell · lower body',1069],[shells[1].name,1016],
    [shells[2].name,918],[shells[4].name,932],[shells[5].name,1040]
  ])
  // The purple silhouette is obscured by the column in carousel-01.
  // Its lower end is visible in carousel-08 and was estimated separately.
  for(const m of physical) {
    if(m.isInstancedMesh)continue // bracket copies lie inside the full outline
    part.makeEmpty()
    const p=m.geometry.getAttribute('position')
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(m.matrix).applyAxisAngle(axis,-Math.atan(.52))
      const {x,y,z}=point
      const scale=4566.56/(1.561894-y*Math.sin(pitch)-z*Math.cos(pitch))
      const u=x*scale,v=(y*Math.cos(pitch)-z*Math.sin(pitch))*scale
      point.set(707.05+u*Math.cos(roll)-v*Math.sin(roll),1277.96-u*Math.sin(roll)-v*Math.cos(roll),0)
      frame.expandByPoint(point)
      part.expandByPoint(point)
    }
    if(m.name==='Flared foot')near(part.max.x-part.min.x,554,6)
    if(m.name==='Carousel crown')near(part.max.x-part.min.x,230,6)
    if(ends.has(m.name))near(part.max.y,ends.get(m.name),6)
  }
  near(frame.min.x,406,6)
  near(frame.max.x,1020,6)
  near(frame.min.y,123,6)
  near(frame.max.y,1404,6)
})

test('the foot rests on the west counter clear of glassware and the partition',()=>{
  const box=new Box3()
  for(const m of physical)box.union(bounds(m))
  near(box.min.y,.9,1e-6)
  assert.ok(box.max.z<2.106)
  const footprint=bounds(root.getObjectByName('Flared foot'))
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.005)
  for(const x of [footprint.min.x,footprint.max.x])for(const z of [footprint.min.z,footprint.max.z]) {
    ray.ray.origin.set(x,.903,z)
    const hit=ray.intersectObject(adjacent.getObjectByName('West instruments bench'),true)[0]
    near(hit.point.y,.9,1e-6)
  }
  box.min.y+=.001
  adjacent.traverse(m=>{
    if(!m.isMesh||m.userData.shadowCard||!m.visible)return
    assert.ok(!box.intersectsBox(bounds(m)),'Nearby mesh '+(m.name||m.parent.name))
  })
})

test('the inspection camera has a clear line of sight and frames the complete prop',()=>{
  const [eye,target,fov]=stations.carousel
  const camera=new PerspectiveCamera(fov,1,.018,40)
  camera.position.fromArray(eye)
  camera.lookAt(...target)
  camera.updateMatrixWorld()
  const point=new Vector3()
  for(const m of physical) {
    if(m.isInstancedMesh)continue
    const p=m.geometry.getAttribute('position')
    for(let i=0;i<p.count;i++) {
      point.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).project(camera)
      assert.ok(Math.max(Math.abs(point.x),Math.abs(point.y))<.96&&Math.abs(point.z)<1,m.name)
    }
  }
  const ray=new Raycaster()
  ray.setFromCamera({x:0,y:0},camera)
  const hit=ray.intersectObjects([display,adjacent],true).find(h=>!h.object.userData.shadowCard)
  assert.equal(hit.object.parent,root)
})

test('printed surfaces stay in a compact batch budget',()=>{
  const draws=physical.length
  const triangles=physical.reduce((sum,m)=>sum+m.geometry.index.count*(m.count||1)/3,0)
  assert.ok(draws<=13)
  assert.ok(triangles<47000,triangles+' triangles')
  assert.equal(new Set(physical.map(m=>m.material.map)).size,1)
  for(const m of physical)for(const attr of Object.values(m.geometry.attributes))
    assert.ok(attr.array.every(Number.isFinite),m.name)
})

test('the exported exterior has unit normals and no collapsed triangles',()=>{
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  for(const g of new Set(physical.map(m=>m.geometry))){
    const {position,normal}=g.attributes,idx=g.index.array
    for(let i=0;i<normal.count;i++)near(a.fromBufferAttribute(normal,i).length(),1,1e-5)
    for(let i=0;i<idx.length;i+=3){
      a.fromBufferAttribute(position,idx[i])
      b.fromBufferAttribute(position,idx[i+1])
      c.fromBufferAttribute(position,idx[i+2])
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-27)
    }
  }
})
