import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import reference from './fixtures/rays.json' with {type:'json'}
import {decodeSolids} from '../src/sphere/solids.js'
import {views,landmarks} from '../src/sphere/views.js'
import {guide} from '../src/guide.js'
import {equipment} from '../src/products.js'

const asset=await readFile(new URL('../assets/360/solids.bin.gz',import.meta.url))
const cast=await decodeSolids(asset)
const toward=(eye,target)=>target.map((v,i)=>v-eye[i])
const near=(x,y,tolerance=1e-8)=>assert(Math.abs(x-y)<tolerance,x+' differs from '+y)

test('offline gzip and decoded HTTP bytes share the same world coordinates',async()=>{
  const plain=gunzipSync(asset)
  const unaligned=Buffer.concat([Buffer.of(0),plain]).subarray(1)
  const fromHTTP=await decodeSolids(unaligned)
  assert(plain.equals(unaligned),'decoder modified the supplied bytes')
  for(const v of views){
    const direction=toward(v.eye,v.aim)
    assert.deepEqual(fromHTTP(v.eye,direction),cast(v.eye,direction))
  }
  assert.equal(cast([10,10,10],[0,0,1]),null)
  assert.equal(cast(views[0].eye,[0,0,0]),null)
  assert.equal(cast([0,NaN,0],[1,0,0]),null)
  assert.equal(cast(views[0].eye,[1,Infinity,0]),null)
  await assert.rejects(decodeSolids(plain.subarray(0,70)))
  await assert.rejects(decodeSolids(new Uint8Array(8)))
})

test('two bench picks measure 100 mm, and the floor and real window glazing intercept axial rays',()=>{
  const eye=views[1].eye
  const hits=[-.62,-.52].map(x=>cast(eye,toward(eye,[x,.9,.245])))
  for(const {point,id} of hits){
    assert.equal(id,'island')
    near(point[1],.900)
  }
  near(new Vector3(...hits[0].point).distanceTo(new Vector3(...hits[1].point)),.100)
  const arrival=views[0].eye
  const floor=cast(arrival,[0,-1,0])
  assert.equal(floor.key,'floor')
  near(floor.point[1],0)
  near(floor.distance,arrival[1])
  const glass=cast(arrival,[0,0,-1])
  assert.equal(glass.name,'Glazing')
  near(glass.point[2],-4.445)
  assert.equal(glass.key,undefined)
})

test('captured pose, real labels and nested catalogue parts from each camera',()=>{
  const cases=[
    ['arrival',[-.20494,1.26673,-.16272],'filter','holder'],
    ['arrival',[-.15638,1.46353,-.16272],'arm','hand'],
    ['arrival',[2.76,.9007,1.9345],'sink','tap'],
    ['island',[-.224,.996,.245],'reader','console','NIST transmittance record'],
    ['island',[-.469,1.09765,-.19706],'reader','g5','Reader status'],
    ['island',[.513,1.101,-.199],'rack','case'],
    ['glass',[-2.403,.97,1.252],'glass','flask'],
    ['glass',[-2.39,1.04,-1.132],'water','chart'],
    ['glass',[-2.47,1.057,-.907],'water','dr6000'],
    ['glass',[-.591,.7,.261],'drawer','drawer','Sliding drawer 1'],
    ['rack',[-.489,1.005,-1.864],'tubes','tube','Glass tube E6'],
    ['rack',[-.4031,.935,-1.768],'tubes','tray'],
    ['rack',[-.109,1.51,-2.044],'bottles','kimble'],
    // A real shelf bottle occludes this line of sight toward the far bench.
    ['aisle',[1.62,1.117,-3.628],'bottles','amber'],
    ['bench',[2.355,1.475,-2.10],'microscope','ds100','Camera body'],
    ['bench',[2.455,1.463,-2.118],'microscope','ds100','Digital Sight 100'],
    ['bench',[2.455,1.493,-2.162],'microscope','ds100','Camera lettering'],
    ['bench',[2.455,1.493,-2.112],'microscope','ds100','Front indicator'],
    ['bench',[2.38,1.13,-2.08],'microscope','lv100'],
    ['bench',[2.6007,1.196,-1.311],'screen','p2425h'],
    ['cold',[1.48,1.182,3.69],'fridge','srfvg','Insulated door'],
    ['cold',[.545,1.185,3.58],'incubator','bd56'],
    ['desk',[-2.46,.75,3.806],'desk','keyboard'],
    ['desk',[-2.48,.76,3.56],'desk','mouse'],
    ['desk',[-.092,1.2295,3.38],'ppe',undefined,'Glasses shelf'],
    ['desk',[-.092,1.252,3.333],'ppe','rush','Protective eyewear'],
    ['desk',[-.092,1.25,3.361],'ppe','rush','Temple hinge 1']
  ]
  for(const [view,target,id,key,name] of cases){
    const {eye}=views.find(v=>v.key===view)
    const result=cast(eye,toward(eye,target))
    assert.equal(result?.id,id,view+' → '+target)
    assert.equal(result?.key,key,view+' → '+target)
    if(name)assert.equal(result?.name,name)
  }
})

// Each fixture row records [exhibit ID, distance in metres] from a Three.js
// raycast on the full-resolution model, including its texture alpha cutouts.
// The runtime only needs the much smaller packed geometry.
test('packed solids match 1,368 independent reference rays',()=>{
  const packed=gunzipSync(asset)
  const header=JSON.parse(packed.toString('utf8',8,8+packed.readUInt32LE(4)))
  assert.deepEqual(new Set(header.labels.map(l=>l.id)),new Set(Object.keys(guide)))
  for(const {id,key,name} of header.labels){
    assert(Object.hasOwn(guide,id))
    assert(name&&!/^(Contact shadow|Faux shadow)$/i.test(name))
    if(key)assert(equipment.some(p=>p.key===key))
  }
  let count=0
  for(const {eye,aim,key} of views){
    const directions=[aim,...Object.values(landmarks)].map(p=>toward(eye,p))
    directions.push([1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1])
    for(let i=0;i<140;i++){
      const y=1-2*(i+.5)/140,r=Math.sqrt(1-y*y),a=i*2.399963229728653
      directions.push([r*Math.cos(a),y,r*Math.sin(a)])
    }
    assert.equal(reference[key].length,directions.length)
    for(const [i,dir] of directions.entries()){
      const [id,distance]=reference[key][i]
      const hit=cast(eye,dir)
      assert.equal(hit?.id,id,key+' → '+dir)
      near(hit.distance,distance)
      const expected=new Vector3(...eye).addScaledVector(new Vector3(...dir).normalize(),distance)
      near(expected.distanceTo(new Vector3(...hit.point)),0)
      count++
    }
  }
  assert.equal(count,1368)
})
