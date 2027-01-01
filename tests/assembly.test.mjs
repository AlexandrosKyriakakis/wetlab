import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  Box3,BoxGeometry,Color,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,
  OrthographicCamera,Raycaster,Vector3
} from 'three'
import {layoutFor} from '../src/scene/assemblies.js'
import {makeAssembly,surfaces} from '../src/scene/assembly-geometry.js'
import {arrangeSuite,suite} from '../src/scene/suite.js'
import {applyVisibility,receivers} from '../src/scene/visibility.js'
import {cameraFrame,projectFrame} from '../src/ui/assembly-camera.js'

function group(parent,name,station){
  const node=new Group()
  node.name=name
  if(station)node.userData.exhibitId=station
  parent.add(node)
  return node
}
function box(parent,name,x=0,y=0,z=0,size=[.1,.1,.1]){
  const mesh=new Mesh(new BoxGeometry(...size),new MeshStandardMaterial())
  mesh.name=name
  mesh.position.set(x,y,z)
  parent.add(mesh)
  return mesh
}
function near(actual,expected,tol=1e-8){
  assert.ok(Math.abs(actual-expected)<tol,actual+' should equal '+expected)
}

test('a partly open drawer keeps its local pose through a reversal while the room moves on',()=>{
  const scene=new Group(),bank=group(scene,'Four-drawer pedestal','island')
  bank.rotation.y=Math.PI/2
  bank.position.set(-1.3,.9,2.1)
  const drawer=group(bank,'Sliding drawer 1','drawer')
  drawer.position.set(.16,.33,.204)
  const grip=group(drawer,'Grip')
  grip.position.set(.1,.05,.29)
  grip.scale.set(1.5,.9,1)
  const pull=box(grip,'Bar',.01,.01,0,[.12,.01,.01])
  pull.rotation.z=.31
  pull.renderOrder=4
  box(drawer,'Front',0,0,.266)
  box(drawer,'Tray')
  box(drawer,'Contact shadow · temporary')
  box(drawer,'Decal').userData.shadowCard=true
  box(group(drawer,'Power lead'),'Connector')
  const hidden=group(drawer,'Hidden')
  hidden.visible=false
  box(hidden,'Bar')

  const model=makeAssembly(drawer,null,layoutFor('drawer',drawer))
  assert.deepEqual(model.parts.map(p=>[p.key,p.count]),[['pull',1],['front',1],['tray',1]])
  const [part]=model.parts,copy=part.group.children[0]
  const initial=grip.matrix.clone().multiply(pull.matrix)
  assert.equal(copy.renderOrder,pull.renderOrder)
  assert.equal(copy.geometry,pull.geometry)
  assert.equal(copy.material,pull.material)
  near(part.center.distanceTo(new Vector3().setFromMatrixPosition(initial)),0)
  grip.rotation.y=.72
  drawer.position.z=0
  scene.updateMatrixWorld(true)
  const live=pull.matrixWorld.clone()
  for(const amount of [0,.67,.29,.95,1,.5,0]){
    model.separate(amount)
    const expected=initial.clone()
    expected.setPosition(part.center.clone().addScaledVector(part.offset,amount))
    expected.elements.forEach((v,i)=>near(copy.matrixWorld.elements[i],v))
    scene.updateMatrixWorld(true)
    assert.ok(live.equals(pull.matrixWorld))
  }
  model.dispose()
  assert.equal(pull.parent,grip)
  assert.equal(hidden.visible,false)
  assert.equal(model.group.children.length,0)
})

test('batched copies keep source paths, hit targets and colors after splitting and filtering',()=>{
  const root=new Group(),bank=group(root,'Bench','bench')
  root.rotation.y=.6
  const handles=group(bank,'Sliding drawer 1','drawer'),chair=group(root,'Seat','chair')
  const source=[
    {parent:handles,name:'Bar'}, {parent:bank,name:'Cable jacket'},
    {parent:chair,name:'Pad'}, {parent:bank,name:'Panel'},
    {parent:group(bank,'Signal lead'),name:'Plug'}
  ]
  const live=new InstancedMesh(new BoxGeometry(.1,.1,.1),new MeshStandardMaterial(),source.length)
  live.name='Copies · Bar'
  live.position.set(-2,.5,.75)
  live.renderOrder=3
  root.add(live)
  for(let i=0;i<source.length;i++){
    live.setMatrixAt(i,new Matrix4().makeTranslation(i,0,0))
    live.setColorAt(i,new Color(.125*i,.75,.5))
  }
  const origins=new WeakMap([[live,source]])
  const rows=surfaces(root,origins)
  assert.deepEqual(rows.map(({meta})=>[meta.index,meta.path,meta.station]),[
    [0,'Bench / Sliding drawer 1 / Bar','drawer'],[2,'Seat / Pad','chair'],[3,'Bench / Panel','bench']
  ])
  const model=makeAssembly(root,origins,suite)
  arrangeSuite(model)
  model.separate(1)
  assert.deepEqual(model.parts.map(p=>[p.key,p.count]),[['office',1],['storage',2]])
  const disposed=[]
  const track=o=>o.addEventListener('dispose',()=>disposed.push(o))
  for(const shared of [live,live.geometry,live.material])track(shared)
  const copies=[]
  for(const p of model.parts){
    const [copy]=p.group.children
    track(copy)
    copies.push(copy)
    assert.ok(copy.isInstancedMesh)
    assert.equal(copy.count,p.count)
    assert.equal(copy.renderOrder,live.renderOrder)
    for(const i of p.key==='storage'?[0,3]:[2]){
      const from=new Vector3(i-2,.5,2).add(p.offset)
      const [hit]=new Raycaster(from,new Vector3(0,0,-1)).intersectObject(copy)
      assert.ok(hit,'Missing copy from original index '+i)
      assert.equal(hit.object.userData.owners[hit.instanceId],source[i].parent)
      const got=new Color(),expected=new Color()
      copy.getColorAt(hit.instanceId,got)
      live.getColorAt(i,expected)
      assert.ok(got.equals(expected))
    }
  }
  model.dispose()
  assert.equal(disposed.length,copies.length)
  for(const copy of copies)assert.ok(disposed.includes(copy))
  assert.equal(live.parent,root)
})

test('only filled vessels have a water layer, separate from the printed scale',()=>{
  for(const [name,fill] of [
    ['250 mL • Erlenmeyer flask','Water tint'],
    ['500 mL • low-form beaker','Illustrative water surface']
  ]){
    const root=new Group()
    root.name=name
    const body=group(root,'Turning vessel')
    box(body,'Hollow wall with rolled lip')
    const ink=box(body,'Approximate scale')
    const water=box(body,fill)
    for(const filled of [false,true]){
      water.visible=filled
      const model=makeAssembly(root,null,layoutFor('glass',root))
      const layers=Object.fromEntries(model.parts.map(p=>[p.key,p.group.children]))
      assert.deepEqual(Object.keys(layers),filled?['wall','water','print']:['wall','print'],name)
      assert.equal(layers.print.length,1)
      assert.equal(layers.print[0].geometry,ink.geometry)
      if(filled)assert.equal(layers.water[0].geometry,water.geometry)
      model.dispose()
    }
  }
})

test('nested fittings stay together in the bench view and separate in their own view',()=>{
  const bench=group(new Group(),'East instruments bench','bench')
  box(bench,'',0,.895)
  box(bench,'',0,.2)
  const sink=group(bench,'Wash station','sink')
  sink.position.set(2.8,.9,.071)
  box(sink,'Draining board')
  box(sink,'500 × 400 × 250 mm steel bowl')
  box(group(sink,'White swan-neck tap'),'Spout')
  box(group(sink,'Running tap'),'Stream')
  const full=makeAssembly(bench,null,layoutFor('bench',bench))
  const detail=makeAssembly(sink,null,layoutFor('sink',sink))
  assert.deepEqual(full.parts.map(p=>[p.key,p.count]),[['sink',4],['top',1],['frame',1]])
  assert.ok(full.parts[0].group.children.every(c=>c.userData.owner===sink))
  assert.deepEqual(detail.parts.map(p=>[p.key,p.count]),[['bowl',3],['deck',1]])
  full.dispose()
  detail.dispose()
  // These separate scene objects share the furniture ID in the inspector.
  for(const name of ['Wall outlet behind instrument stand','Stock cartons · Beakers']){
    assert.ok(!layoutFor('bench',{name}),name)
  }
})

function furnished(){
  const scene=new Group(),room=group(scene,'Moneta • architectural study','room')
  const floor=box(room,'Continuous floor',0,-.05,0,[6,.1,8])
  const walls=group(room,'Envelope and glazing')
  box(walls,'East wall',3,1.5,0,[.1,3,8])
  box(walls,'West wall',-3,1.5,0,[.1,3,8])
  box(group(walls,'North • daylight glazing'),'Glass',1,1.5,-4,[2,1.5,.1])
  const office=group(walls,'Observation room','partition')
  box(office,'Frame',-1,1,2,[2,2,.1])
  const ceiling=group(room,'Suspended ceiling')
  box(ceiling,'Panel',0,3,0,[6,.1,8])
  const headers=group(ceiling,'Doorway headers')
  const inner=box(headers,'',-.5,2.4,2)
  const outer=box(headers,'',.75,2.4,4)
  box(group(scene,'Bench','bench'),'Worktop',0,.9,-1,[1.5,.1,4])
  box(group(scene,'Camera','microscope'),'Stand',2,.95,1)
  box(group(scene,'Display','reader'),'Frame',-.5,1.1,-.5)
  box(group(scene,'Shelf','bottles'),'Cap',-2,1.6,-2)
  box(group(scene,'Courtyard beyond the windows'),'Sky',0,0,-23,[60,60,.1])
  return {scene,room,floor,office,inner,outer}
}

test('switching from shell to furnished cutaway keeps lintels at their doorways and shadows in the live room',()=>{
  const {scene,room,floor,office,inner,outer}=furnished()
  const plain=floor.material
  const maps=new Map(receivers(scene).map(({id})=>[id,{width:1,height:1,data:new Uint8Array([128])}]))
  applyVisibility(scene,maps)
  const shaded=floor.material
  assert.notEqual(shaded,plain)
  const shell=makeAssembly(room,null,layoutFor('room',room))
  const model=makeAssembly(scene,null,suite)
  arrangeSuite(model)
  const parts=Object.fromEntries(model.parts.map(p=>[p.key,p]))
  const piece=(model,mesh)=>model.parts.find(p=>p.group.children.some(c=>c.geometry===mesh.geometry))
  assert.equal(piece(shell,inner).key,'partition')
  assert.equal(piece(shell,outer).key,'entrance')
  assert.equal(piece(model,inner),parts.office)
  assert.equal(piece(model,outer),parts.front)
  assert.ok(parts.office.group.children.some(c=>c.userData.owner===office))
  assert.equal(parts.base.count,1)
  assert.equal(parts.base.group.children[0].material,plain)
  assert.equal(parts.far.count,2)
  assert.equal(model.parts.length,9)
  assert.deepEqual(model.parts.filter(p=>!p.group.visible).map(p=>p.key).sort(),['canopy','front'])
  assert.ok(room.visible)
  model.dispose()
  shell.dispose()
  assert.equal(floor.material,shaded)
})

// Project the actual copies through Three's camera into CSS pixels. The stage
// has a sidebar on a desktop and controls beneath the object on a phone.
function pixels(camera,part,w,h){
  const projection=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
  const bounds=new Box3().setFromObject(part.group).applyMatrix4(projection)
  assert.ok(bounds.min.z>=-1&&bounds.max.z<=1,'Part crosses a clipping plane')
  return bounds.applyMatrix4(new Matrix4().makeScale(w/2,-h/2,1).setPosition(w/2,h/2,0))
}

test('spread groups fit separate screen regions and recombine without changing the source positions',()=>{
  const {scene}=furnished()
  const model=makeAssembly(scene,null,suite)
  arrangeSuite(model)
  const {parts,view}=model
  for(const p of parts)p.group.visible=true
  model.separate(1)
  const camera=new OrthographicCamera()
  const rect={x:0,y:0,width:900,height:900}
  projectFrame(camera,view,cameraFrame(parts,view,900,900),rect,900,900,100)
  const occupied=[]
  for(const p of parts){
    const b=pixels(camera,p,900,900)
    b.min.z=b.max.z=0
    for(const [key,other] of occupied)assert.ok(!b.intersectsBox(other),p.key+' overlaps '+key)
    occupied.push([p.key,b])
  }
  model.separate(0)
  for(const {group,box} of parts){
    const closed=new Box3().setFromObject(group)
    near(closed.min.distanceTo(box.min),0)
    near(closed.max.distanceTo(box.max),0)
  }
  model.dispose()
})

test('the camera fits only the visible or focused geometry inside the off-center stage',()=>{
  const {scene}=furnished()
  const model=makeAssembly(scene,null,suite)
  arrangeSuite(model)
  const {parts,view}=model,camera=new OrthographicCamera()
  const detail=parts.find(p=>p.key==='optical')
  // Cover both OrbitControls limits and exact vertical views. A lookAt tilt
  // of even 0.0001 radians would crop the smallest focused object.
  const angles=[view,new Vector3(-1,-.45,.31).normalize(),
    new Vector3(0,1,1e-6).normalize(),new Vector3(1e-6,-1,0).normalize(),
    new Vector3(0,1,0),new Vector3(0,-1,0)]
  for(const [w,h,rect] of [
    [1728,1085,{x:20,y:80,width:1290,height:875}],
    [390,844,{x:8,y:54,width:374,height:412}]
  ])for(const angle of angles){
    for(const amount of [0,.38,1])for(const focus of [null,detail]){
      model.separate(amount)
      const frame=cameraFrame(parts,angle,rect.width,rect.height,focus)
      projectFrame(camera,angle,frame,rect,w,h,100)
      near(camera.getWorldDirection(new Vector3()).add(angle).length(),0)
      const b=new Box3()
      for(const p of focus?[focus]:parts.filter(p=>p.group.visible))b.union(pixels(camera,p,w,h))
      const center=b.getCenter(new Vector3()),size=b.getSize(new Vector3())
      near(center.x,rect.x+rect.width/2,.1)
      near(center.y,rect.y+rect.height/2,.1)
      const fill=Math.max(size.x/rect.width,size.y/rect.height)
      assert.ok(fill>.85&&fill<1,'Stage fill '+fill)
    }
  }
  for(const p of parts)p.group.visible=false
  assert.equal(cameraFrame(parts,view,320,480),undefined)
  model.dispose()
})
