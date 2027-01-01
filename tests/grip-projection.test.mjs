import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {gripSet,gripPoint,gripGuide} from '../src/grips.js'
import {deskLayout,project} from '../src/panorama/projection.js'

const point=(x,y,z)=>new Vector3(x,y,z)
function joint(kind,axis,travel,initial=.27){
  const scene=new Group(),object=new Group(),handle=new Group()
  scene.add(object)
  object.add(handle)
  object.position.set(.008,.015,0)
  handle.position.set(-.42,.09,.032)
  let t
  const set=v=>{
    t=v
    if(kind==='hinge')object.rotation[axis]=v*travel
    else object.position[axis]=v*travel
    scene.updateMatrixWorld(true)
    return t<.5?'Open':'Close'
  }
  set(initial)
  return {scene,handle,spec:{id:'fixture',kind,axis,travel,object,set,read:()=>t}}
}

test('predict a real mesh point through a rotated hinge or linear guide from an intermediate pose',()=>{
  let count=0
  for(const [kind,axis,travel] of [['slide','z',.393],['slide','y',-1.267],['slide','y',.25],['hinge','y',1.70],['hinge','y',-Math.PI/2]]){
    const {scene,handle,spec}=joint(kind,axis,travel)
    scene.rotation.set(.03,-1.62,.08)
    scene.scale.setScalar(1.116)
    scene.position.set(-1.04,.93,2.1)
    const actual=()=>handle.getWorldPosition(point(0,0,0))
    const project=gripPoint(spec,actual())
    for(let i=0;i<=200;i++){
      spec.set(i/200)
      assert(actual().distanceTo(project(i/200))<1e-10)
      count++
    }
  }
  assert.equal(count,1005)
})

test('drag along a physical motion on each panel, or an adjacent rail in a foreshortened view',()=>{
  for(const role of ['left','right','below','center']){
    const camera=new PerspectiveCamera()
    project(camera,role,deskLayout,1,{x:.025,y:-.04,z:.016})
    camera.updateMatrixWorld(true)
    const center=point(0,0,.35).unproject(camera).normalize().multiplyScalar(2.15)
    const {scene,handle,spec}=joint('slide','z',.393)
    scene.quaternion.copy(camera.quaternion)
    scene.rotateY(Math.PI/2)
    scene.position.copy(center.clone().sub(handle.getWorldPosition(point())))
    const track=gripGuide(spec,handle.getWorldPosition(point()),camera,1600,900)
    assert(!track.rail,'motion should be visible on '+role)
    for(let i=0;i<=100;i++){
      const target=i/100,p=track.at(target)
      assert(Math.abs(track.read(p.x,p.y)-target)<.0001)
      assert(p.x>0&&p.x<1600&&p.y>0&&p.y<900)
    }
  }
  const camera=new PerspectiveCamera(65,1.66,.018,40)
  const {scene,handle,spec}=joint('slide','z',.393)
  scene.position.copy(point(0,0,-1).sub(handle.getWorldPosition(point())))
  const track=gripGuide(spec,handle.getWorldPosition(point()),camera,1600,900)
  assert(track.rail)
  assert(Math.abs(track.read(track.start.x,track.start.y)-track.initial)<1e-10)
})

test('a fast drawer drag stops at the visitor, allows backing away and cancels without a jump',()=>{
  const {spec,handle}=joint('slide','z',.393,0)
  const actions=new Map([['fixture',[{label:'Open'}]]])
  const eye=point(0,1.62,.45)
  const boxes=[()=>[[-.22,0,.22,spec.object.position.z]]]
  const grips=gripSet(actions,boxes)
  grips.register('drawer',spec)
  const drag=(phase,value=0,owner='left')=>grips.accept(owner,'drawer',phase,value,eye)
  assert.equal(grips.at({object:handle}).key,'drawer')
  drag('start')
  const hit=drag('move',1)
  assert(hit.blocked)
  assert(hit.value>.64&&hit.value<.71)
  assert.equal(actions.get('fixture')[0].label,'Close')
  assert.equal(drag('move',0,'right'),undefined)
  assert.equal(spec.read(),hit.value)
  assert.equal(grips.consume(),true)
  assert.equal(grips.consume(),false)
  assert(!drag('move',.21).blocked)
  assert.equal(drag('cancel').value,0)
  assert.equal(actions.get('fixture')[0].label,'Open')
  assert.equal(grips.active,null)
  drag('start')
  drag('move',.29)
  grips.release('left')
  assert.equal(spec.read(),.29)
  assert(!grips.preview)
  assert.equal(grips.accept('left','drawer','start',NaN),undefined)
})

test('only enabled hinges can start a gesture, absolute snapshots can restore coupled poses',()=>{
  const {spec,handle}=joint('hinge','y',1.53)
  spec.enabled=()=>false
  const grips=gripSet(new Map(),[])
  grips.register('inner',spec)
  assert.equal(grips.at({object:handle}),null)
  assert.equal(grips.accept('center','inner','start',0),undefined)
  grips.pose('inner',.6)
  assert.equal(spec.read(),.6)
  grips.pose('inner',NaN)
  assert.equal(spec.read(),.6)
})
