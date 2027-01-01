import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PerspectiveCamera,Vector3} from 'three'
import {deskLayout} from '../src/panorama/projection.js'
import {aim} from '../src/sphere/camera.js'
import {studyEyes,studyPose,validPose} from '../src/sphere/study.js'
import {seatHit,validMark,validRay} from '../src/sphere/seat-focus.js'
import {direction,screenLine} from '../src/sphere/rays.js'
import {decodeSolids} from '../src/sphere/solids.js'
import {equipment} from '../src/products.js'
import {guide} from '../src/guide.js'

const cast=await decodeSolids(await readFile(new URL('../assets/seats/solids.bin.gz',import.meta.url)))
const roles=['left','center','right','single']
const near=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' differs from '+y)
const same=(a,b)=>a.forEach((n,i)=>near(n,b[i]))
const to=(eye,p)=>new Vector3(...p).sub(new Vector3(...eye)).normalize().toArray()
const ids=equipment.map(p=>p.key)
const camera=(pose,role,config=deskLayout)=>aim(new PerspectiveCamera(57,16/9,.01,100),pose,16/9,
  role==='single'?null:{role,config},studyEyes)
const pick=(c,u,v)=>seatHit(cast,c.position.toArray(),direction(c,u,v))
const label=h=>[h?.id,h?.key,h?.name]

// Construct a physical point on the 27-inch displays independently of
// project(), setViewOffset and the camera matrices. Then rotate about the eye.
function expected({zoom,heading:h,pitch:p},role,u,v,gap=12){
  const w=596.736,turn=37*Math.PI/180
  let x=w*(u-.5),y=335.664*(.5-v),z=-550*zoom
  if(role==='single'){
    x=(2*u-1)*.314*16/9
    y=(1-2*v)*.314
    z=-zoom
  }else if(role!=='center'){
    const d=w*(role==='left'?1-u:u)
    x=(role==='left'?-1:1)*(w/2+gap+d*Math.cos(turn))
    z+=d*Math.sin(turn)
  }
  const depth=y*Math.sin(p)+z*Math.cos(p)
  return new Vector3(x*Math.cos(h)-depth*Math.sin(h),y*Math.cos(p)-z*Math.sin(p),
    x*Math.sin(h)+depth*Math.cos(h)).normalize().toArray()
}

test('the three reading seats face the published screen meshes on single and centre displays',()=>{
  const screens=[['terminal','ipad'],['desk','imac'],['screen','p2425h']]
  assert.deepEqual(studyEyes.map(s=>s.id),['tablet','imac','archive'])
  for(const {i,eye,name,target} of studyEyes)for(const role of ['single','center']){
    const c=camera(studyPose(i),role),hit=pick(c,.5,.5)
    assert.deepEqual(label(hit),[...screens[i],name])
    assert(!hit.through)
    same(c.position.toArray(),eye)
    same(hit.point,target)
    near(hit.distance,Math.hypot(...target.map((v,j)=>v-eye[j])))
  }
})

test('default poses, high pitch and zoom limits match physical display rays and pixel positions',()=>{
  for(const {i,eye} of studyEyes)for(const pose of [
    studyPose(i),{i,heading:3.12,pitch:1.56,zoom:.45},{i,heading:-3.13,pitch:-1.56,zoom:3.5}
  ])for(const role of roles){
    assert(validPose(pose))
    const c=camera(pose,role)
    for(const u of [0,.023,.5,.93,1])for(const v of [0,.04,.5,.96,1]){
      const dir=direction(c,u,v)
      same(dir,expected(pose,role,u,v))
      assert(validRay({i,dir}))
      const hit=seatHit(cast,eye,dir)
      assert(hit&&Object.hasOwn(guide,hit.id)&&hit.name)
      if(hit.key)assert(ids.includes(hit.key))
      assert(validMark({i,at:hit.point}))
      same(hit.point,eye.map((x,j)=>x+dir[j]*hit.distance))
      if(u>0&&u<1&&v>0&&v<1){
        const [xy]=screenLine(c,[hit.point],1920,1080).points
        same(xy,[1920*u,1080*v])
      }
    }
  }
})

test('panel joins share a ray at zero gap and leave the 12 mm bezel unprojected at 55 cm',()=>{
  for(const {i,eye} of studyEyes)for(const side of ['left','right']){
    const pose=studyPose(i),u=side==='left'?0:1
    for(const gap of [0,12]){
      const config={...deskLayout,gap}
      const a=camera(pose,'center',config),b=camera(pose,side,config)
      for(const v of [0,.17,.5,.89,1]){
        const da=direction(a,u,v),db=direction(b,1-u,v)
        same(db,expected(pose,side,1-u,v,gap))
        if(!gap){
          same(da,db)
          same(pick(a,u,v).point,pick(b,1-u,v).point)
        }else{
          const mid=expected(pose,side,1-u,v,gap/2).map((n,j)=>eye[j]+n)
          for(const c of [a,b])assert.equal(screenLine(c,[mid],1920,1080).points[0],null)
        }
      }
    }
  }
})

test('off-axis fixtures retain product and station identities, including an unbranded folder',()=>{
  const cases=[
    [0,'left',.427,.23,'fridge','srfvg','Insulated door'],
    [0,'right',.54,.50,'partition','door','Flush door with glazed aperture'],
    [0,'center',.93,.75,'chair','labsit2','Swivelling seat',true],
    [0,'single',.91,.78,'chair','labsit2','Swivelling seat',true],
    [1,'left',.50,.50,'room',undefined,'Envelope and glazing'],
    [1,'right',.51,.617,'desk',undefined,'Reference files'],
    [1,'right',.33,.64,'desk','power','Double outlet'],
    [1,'single',.81,.883,'desk','imac','24-inch report display'],
    [2,'left',.49,.45,'microscope','lv100','Illuminator bridge'],
    [2,'left',.49,.767,'microscope','lv100','Graduated circular stage'],
    [2,'center',.10,.683,'bench','power','Double outlet'],
    [2,'right',.68,.70,'centrifuge','5425','Closed upper cover'],
    [2,'right',.50,.717,'bench','trunking','Challenger service strip'],
    [2,'single',.11,.683,'bench','power','Double outlet']
  ]
  for(const [i,role,u,v,id,key,name,pane=false] of cases){
    const c=camera(studyPose(i),role)
    for(const [du,dv] of [[0,0],[-4/1920,4/1080],[4/1920,-4/1080]]){
      const h=pick(c,u+du,v+dv)
      assert.deepEqual(label(h),[id,key,name],[i,role,u,v].join(' '))
      assert.equal(!!h.through,pane)
    }
  }
})

test('transparent partition, door glass, support, external window and shared triangle edges',()=>{
  const [tablet,imac,archive]=studyEyes
  const cases=[
    [tablet,archive.target,'screen','p2425h',archive.name],
    [archive,tablet.target,'terminal','ipad',tablet.name],
    [archive,imac.target,'desk','imac',imac.name,'door'],
    [imac,tablet.target,'partition',undefined,'Terminal support','glass'],
    [imac,archive.target,'partition',undefined,'Observation room'],
    [imac,[2.5997,1.30,-1.08],'screen','p2425h',archive.name,'glass'],
    [tablet,imac.target,'partition',undefined,'Observation room']
  ]
  for(const [{eye},target,id,key,name,pane] of cases){
    const dir=to(eye,target),hit=seatHit(cast,eye,dir)
    assert.deepEqual(label(hit),[id,key,name])
    same(hit.point,eye.map((v,i)=>v+dir[i]*hit.distance))
    if(pane){
      assert.deepEqual(hit.through,cast(eye,dir))
      assert.deepEqual(label(hit.through),['partition',pane==='door'?'door':undefined,'Glazing'])
      assert(hit.through.distance<hit.distance)
    }else assert(!hit.through)
  }
  const window=seatHit(cast,archive.eye,[0,0,-1])
  assert.deepEqual(label(window),['room',undefined,'Glazing'])
  assert(!window.through)
  near(window.point[2],-4.445)
})

test('unresolved glazing retains the first surface, and invalid cross-panel payloads are rejected',()=>{
  const pane={id:'partition',name:'Glazing',pane:true,distance:1}
  for(const next of [null,{...pane,distance:2}]){
    const hits=[pane,next]
    assert.equal(seatHit(()=>hits.shift(),[0,0,0],[1,0,0]),pane)
  }
  for(const dir of [[0,0,0],[NaN,1,0],[0,1],[Infinity,0,1],[0,0,2]])assert(!validRay({i:0,dir}))
  for(const i of [-1,3,.1,'0']){
    assert(!validMark({i,at:[0,1,0]}))
    assert(!validRay({i,dir:[0,1,0]}))
  }
  assert(!validMark({i:0,at:[0,Infinity,0]}))
})

test('rounded directions cannot select the door glass twice or change the distance',()=>{
  const [,imac,{i,eye}]=studyEyes
  for(const scale of [.99999,1.00009]){
    const dir=to(eye,imac.target).map(v=>v*scale)
    assert(validRay({i,dir}))
    const hit=seatHit(cast,eye,dir)
    assert.deepEqual(label(hit),['desk','imac',imac.name])
    assert.deepEqual(label(hit.through),['partition','door','Glazing'])
    same(hit.point,imac.target)
    near(hit.distance,Math.hypot(...imac.target.map((v,j)=>v-eye[j])))
  }
})
