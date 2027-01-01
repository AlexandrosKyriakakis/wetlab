import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  BoxGeometry,BufferGeometry,Float32BufferAttribute,Group,InstancedMesh,
  Matrix4,Mesh,MeshBasicMaterial,PlaneGeometry,Scene,Vector3
} from 'three'
import {drawingViews,projection,snapshot,studyFrame,subject} from '../src/ui/drawing-model.js'
import {build as instruments} from '../src/scene/instruments.js'
import {details as instrumentParts} from '../src/scene/details-instruments.js'

const vec=(...xyz)=>new Vector3(...xyz)
const near=(x,y,tol=1e-9)=>assert.ok(Math.abs(x-y)<=tol,`${x} differs from ${y}`)
function close(p,q,tol){
  for(const a of ['x','y','z'])near(p[a],q[a],tol)
}
function box(name){
  const mesh=new Mesh(new BoxGeometry(.125,.25,.5),new MeshBasicMaterial())
  mesh.name=name
  return mesh
}

test('a selection resolves the exact owner, instance and optional part, including index zero',()=>{
  const w={exhibits:new Map([['bench',[new Group(),new Group()]],['island',[new Group()]]]),details:[]}
  for(const [id,which] of [['island',0],['bench',1],['bench',0]]){
    w.details.push({id,which,key:'power',node:box(id+which)})
  }
  const benches=w.exhibits.get('bench')
  assert.equal(subject(w,'bench').root,benches[0])
  assert.equal(subject(w,'bench',1,'').root,benches[1])
  assert.equal(subject(w,'bench',0,'power').root,w.details[2].node)
  assert.equal(subject(w,'bench',1,'power').part,w.details[1])
  assert.equal(subject(w,'island',0,'power').root,w.details[0].node)
  for(const args of [['bench',0,'missing'],['bench',-1],['bench',2],['island',1,'power'],['unknown']]){
    assert.equal(subject(w,...args),undefined)
  }
})

test('the idle balance hides its reference cell while the isolated drawing includes it',async t=>{
  const scene=new Scene(),exhibits=new Map(),before=globalThis.document
  // The actual scene and detail hierarchy need only a canvas stub for ink.
  const ink={createRadialGradient:()=>({addColorStop(){}}),fillText(){},fillRect(){}}
  try{
    globalThis.document={createElement:()=>({getContext:()=>ink})}
    await instruments({scene,asset:s=>s,action(){},update(){},exhibit(id,o){exhibits.set(id,[o])}})
  }finally{
    if(before===undefined)delete globalThis.document
    else globalThis.document=before
  }
  const w={exhibits,details:instrumentParts(exhibits)}
  const owner=subject(w,'balance'),selected=subject(w,'balance',0,'cell')
  const cell=owner.root.getObjectByName('Density reference cell')
  assert.equal(selected.root,cell)
  assert.equal(cell.visible,false)
  const whole=snapshot(owner),detail=snapshot(selected)
  t.after(()=>{whole.dispose();detail.dispose()})
  const label='Fixed volume and temperature'
  assert.equal(whole.scene.getObjectByName(label),undefined)
  assert.ok(detail.scene.getObjectByName(label))
  assert.ok(detail.scene.getObjectByName('Cap fluting').isInstancedMesh)
  assert.equal(cell.visible,false)
  assert.equal(cell.parent,owner.root)
  near(whole.mm.W,209,.001)
  near(detail.mm.W,50,.001)
})

test('hidden branches, cables and contact cards do not change the outline',()=>{
  const room=new Group(),roof=new Group(),hidden=new Group(),card=new Group()
  roof.name='Suspended ceiling'
  roof.add(box('Tile'))
  hidden.add(box('Invisible prop'))
  hidden.visible=false
  card.userData.shadowCard=true
  card.add(box('Shade'))
  const masked=box('Masked surface')
  masked.material.visible=false
  for(const node of [roof,hidden,card,masked,...['Display lead','Power lead 2','Signal lead',
    'Contact shadow','Cable jacket','Cable loom'].map(box)]){
    node.position.set(1,2,3)
    room.add(node)
  }
  assert.equal(snapshot({id:'room',root:room}),undefined)
  room.add(box('Cabinet'))
  const shell=snapshot({id:'room',root:room})
  assert.deepEqual(shell.entries.map(e=>e.object.name),['Cabinet'])
  assert.deepEqual(shell.mm,{W:125,H:250,D:500})
  const tile=snapshot({id:'room',root:roof,part:{key:'tiles'}})
  assert.ok(tile.scene.getObjectByName('Tile'))
  shell.dispose()
  tile.dispose()
})

test('the selected frame removes translation and rotation while retaining nested physical scales',()=>{
  const parent=new Group(),part=new Group(),child=box('Asymmetric shell')
  parent.position.set(1,2,-3)
  parent.rotation.set(.7,-.43,.31)
  parent.scale.set(2,3,4)
  part.position.set(-1,.6,3)
  part.rotation.y=Math.PI/2
  part.scale.set(.5,.25,.5)
  child.position.set(.125,-.25,.375)
  child.rotation.y=Math.PI/2
  parent.add(part)
  part.add(child)
  // In part coordinates the inherited scales are (4,3,2). Applying the
  // part's own scale gives (2,.75,1). The child swaps width and depth.
  const model=snapshot({root:part})
  close(model.center,vec(.25,-.1875,.375))
  close(model.extent,vec(1,.1875,.125))
  const copy=model.entries[0].object
  assert.equal(copy.parent,model.scene)
  assert.equal(child.parent,part)
  assert.equal(copy.geometry,child.geometry)
  assert.equal(copy.material,child.material)
  assert.notEqual(copy,child)
  child.position.x+=1
  parent.updateMatrixWorld(true)
  close(copy.getWorldPosition(vec()),model.center)
  model.dispose()
  assert.equal(model.scene.children.length,0)
  assert.equal(child.parent,part)
})

test('an oblique child of a stretched parent retains both world-space diagonal lengths',()=>{
  const parent=new Group(),part=new Group(),surface=new Mesh(new PlaneGeometry(.1,.1))
  parent.scale.set(2,1,1)
  part.rotation.z=Math.PI/4
  parent.add(part)
  part.add(surface)
  const model=snapshot({root:part})
  // The two diagonals point along distinct parent axes. Removing world
  // orientation must preserve their 2:1 ratio even though the axes shear.
  for(const sign of [-1,1]){
    const diagonal=obj=>obj.localToWorld(vec(.05,sign*.05,0))
      .distanceTo(obj.localToWorld(vec(-.05,-sign*.05,0)))
    near(diagonal(surface),Math.SQRT2*(sign===1 ? .1 : .2))
    near(diagonal(model.entries[0].object),diagonal(surface))
  }
  model.dispose()
})

test('a fixed-matrix ancestor and a live joint define the same rigid frame as their rotations',()=>{
  const parent=new Group(),part=new Group()
  parent.matrixAutoUpdate=false
  parent.matrix.makeRotationY(-.31).scale(vec(2,.7,1.3)).setPosition(1,2,-3)
  parent.matrixWorldNeedsUpdate=true
  part.position.set(.13,-.37,.23)
  part.rotation.x=.72
  parent.add(part)
  part.updateWorldMatrix(true,false)
  const origin=part.getWorldPosition(vec())
  const target=new Matrix4().makeTranslation(3,2,1)
  const frame=studyFrame(part,target)
  assert.equal(frame,target)
  near(frame.determinant(),1)
  close(origin.clone().applyMatrix4(frame),vec())
  for(const axis of [vec(1,0,0),vec(0,1,0),vec(0,0,1)]){
    const world=axis.clone().applyAxisAngle(vec(1,0,0),.72)
      .applyAxisAngle(vec(0,1,0),-.31).add(origin)
    close(world.applyMatrix4(frame),axis)
  }
})

test('instances use active transforms and actual vertices, with independent snapshot buffers',()=>{
  // The missing corner of this triangle would overstate the rotated bounds
  // if the renderer transformed an axis-aligned bounding box instead.
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute([0,0,0,.25,0,0,0,.25,0],3))
  const source=new InstancedMesh(geo,new MeshBasicMaterial(),3)
  const a=new Matrix4().makeRotationZ(Math.PI/4),b=new Matrix4().makeTranslation(.5,-.5,.75)
  source.setMatrixAt(0,a)
  source.setMatrixAt(1,b)
  source.setMatrixAt(2,new Matrix4().makeTranslation(100,100,100))
  source.count=2
  source.position.set(.5,0,.125)
  const parent=new Group()
  parent.add(source)
  const model=snapshot({root:parent})
  const clone=model.entries[0].object
  assert.equal(model.vertices,6)
  assert.equal(clone.count,2)
  assert.notEqual(clone.instanceMatrix,source.instanceMatrix)
  close(model.box.min,vec(.5-.25*Math.SQRT1_2,-.5,.125),1e-7)
  close(model.box.max,vec(1.25,.25*Math.SQRT1_2,.875),1e-7)
  source.setMatrixAt(1,new Matrix4())
  const stored=new Matrix4()
  clone.getMatrixAt(1,stored)
  assert.ok(stored.equals(b))
  const disposed=[]
  for(const [name,o] of Object.entries({geo,clone,source,material:source.material})){
    o.addEventListener('dispose',()=>disposed.push(name))
  }
  model.dispose()
  assert.deepEqual(disposed,['clone'])
})

// Each pair gives signed right and up in part coordinates. The isometric
// plane uses (x−z)/√2 along the page and (2y−x−z)/√6 up the page.
const planes={
  front:['W','H',[1,0,0],[0,1,0]],
  rear:['W','H',[-1,0,0],[0,1,0]],
  right:['D','H',[0,0,-1],[0,1,0]],
  left:['D','H',[0,0,1],[0,1,0]],
  top:['W','D',[1,0,0],[0,0,-1]],
  bottom:['W','D',[1,0,0],[0,0,1]],
  iso:['','',[1,0,-1],[-1,2,-1]]
}
const sample={center:vec(.17,-2.14,3.8),extent:vec(.32,.54,.11)}
test('all seven views use the intended signed axes and a square metric pixel',()=>{
  assert.deepEqual(Object.keys(drawingViews).sort(),Object.keys(planes).sort())
  for(const [name,[u,v,x,y]] of Object.entries(planes)){
    const p=projection(sample,name)
    assert.ok(p.camera.isOrthographicCamera)
    assert.deepEqual([p.u,p.v],[u,v])
    assert.equal(Math.max(p.w,p.h),1440)
    const right=vec(...x).normalize(),up=vec(...y).normalize()
    const front=right.clone().cross(up)
    close(p.camera.getWorldDirection(vec()),front.clone().negate())
    near(p.depthPixels*p.pitch,p.camera.far-p.camera.near)
    close(p.vector(p.w/2,p.h/2),sample.center)
    close(p.vector(p.w/2+1,p.h/2).sub(sample.center),right.multiplyScalar(p.pitch))
    close(p.vector(p.w/2,p.h/2-1).sub(sample.center),up.multiplyScalar(p.pitch))
  }
})

test('all eight corners fit every view and round-trip to the ruler plane at different resolutions',()=>{
  for(const model of [sample,{center:vec(),extent:vec(.07,.000002,.13)}]){
    for(const name of Object.keys(planes))for(const size of [360,1440,2080]){
      const p=projection(model,name,size)
      const xs=[],ys=[]
      for(let bits=0;bits<8;bits++){
        const corner=vec(bits&1 ? .5 : -.5,bits&2 ? .5 : -.5,bits&4 ? .5 : -.5)
          .multiply(model.extent).add(model.center)
        const point=corner.clone().project(p.camera)
        const x=(1+point.x)*p.w/2,y=(1-point.y)*p.h/2
        assert.ok(Math.abs(point.z)<1)
        assert.ok(Math.min(x,y,p.w-x,p.h-y)>=5.74999)
        xs.push(x)
        ys.push(y)
        const flattened=p.vector(x,y)
        near(flattened.clone().sub(model.center).dot(p.camera.getWorldDirection(vec())),0)
        const screen=flattened.project(p.camera)
        near(screen.x,point.x)
        near(screen.y,point.y)
      }
      const span=xs=>(Math.max(...xs)-Math.min(...xs))*p.pitch
      near(span(xs),p.spanU)
      near(span(ys),p.spanV)
      near(Math.max(p.spanU,p.spanV)/p.pitch,size-12)
      assert.equal(Math.max(p.w,p.h),size)
      assert.ok(Math.min(p.w,p.h)>=16)
    }
  }
})

test('the free isometric orientation remains usable at either pole',()=>{
  for(const direction of [vec(0,1,0),vec(0,-1,0),vec(-3,4,.7)]){
    const original=direction.clone()
    const p=projection(sample,'iso',1200,direction)
    close(direction,original)
    close(p.camera.getWorldDirection(vec()),original.normalize().negate())
    const point=p.vector(43,75).project(p.camera)
    near((1+point.x)*p.w/2,43)
    near((1-point.y)*p.h/2,75)
  }
})
