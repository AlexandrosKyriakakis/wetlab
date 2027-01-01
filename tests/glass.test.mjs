import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Matrix4, Raycaster, Scene, Vector3 } from 'three'
import { build } from '../src/scene/glass.js'
import { build as buildBenches } from '../src/scene/benches.js'

// Only the labels and shadows need a canvas. All coordinates, model profiles,
// hierarchy, hit targeting and reversible animations are the actual exhibits.
const scene = new Scene(), casework = new Scene(), exhibits = {}, actions = {}, updates = []
const before = globalThis.document
try {
  globalThis.document = {
    createElement() {
      const ink = {
        createRadialGradient: () => ({addColorStop(){}}),
        save(){}, restore(){}, translate(){}, fillRect(){}, fillText(){},
        beginPath(){}, closePath(){}, lineTo(){}, fill(){}
      }
      return { getContext: () => ink }
    }
  }
  await build({
    scene,
    exhibit(id,obj) { (exhibits[id] ??= []).push(obj) },
    action(id,label,fn) { actions[id]=fn },
    update(fn) { updates.push(fn) }
  })
  await buildBenches({scene:casework,exhibit(){},action(){},update(){},block(){},dynamicBlocks(){}})
} finally {
  if (before===undefined) delete globalThis.document
  else globalThis.document=before
}
scene.updateMatrixWorld(true)
casework.updateMatrixWorld(true)

// Measure actual vertices in the exhibit frame, regardless of shelf direction.
function sizeMM(obj,include=()=>true) {
  const box = new Box3(), point = new Vector3(), local = new Matrix4()
  const inverse = obj.matrixWorld.clone().invert()
  obj.traverse(mesh=>{
    if (!mesh.isMesh || !mesh.visible || mesh.userData.shadowCard || !include(mesh)) return
    const p = mesh.geometry.attributes.position
    local.multiplyMatrices(inverse,mesh.matrixWorld)
    for (let i=0; i<p.count; i++) box.expandByPoint(point.fromBufferAttribute(p,i).applyMatrix4(local))
  })
  return box.getSize(point).multiplyScalar(1000).toArray()
}
function near(mm,expected) {
  assert.ok(Math.abs(mm-expected)<.01, 'Expected '+expected+' mm, measured '+mm)
}

test('storage bottles and vessels match published sizes in glass-01 to glass-04',()=>{
  const sizes = { 100:[56,100], 250:[70,138], 500:[86,176], 1000:[101,225] }
  for(const bottle of exhibits.bottles){
    const [diameter,height]=sizes[parseInt(bottle.name,10)]
    const [x,y,z]=sizeMM(bottle,m=>m.name!=='Capacity and writing patch')
    near(x,diameter)
    near(y,height)
    near(z,diameter)
  }
  for(const vessel of exhibits.glass){
    const heights = vessel.name.includes('flask')
      ? {100:105,250:140,500:175} : {100:72,250:97,400:113,500:118}
    near(sizeMM(vessel)[1],heights[parseInt(vessel.name,10)])
  }
  for(const cylinder of exhibits.cylinder) near(sizeMM(cylinder)[1],256)
})

test('tube and rack dimensions match glass-05 and glass-06',()=>{
  for(const rack of exhibits.tubes){
    const [width,height,depth] = sizeMM(rack,m=>m.parent===rack)
    near(width,248)
    near(height,70)
    near(depth,127)
    const slots = new Set()
    for(const tube of rack.children.filter(n=>n.isGroup)){
      assert.match(tube.name,/^Glass tube [A-F](?:[1-9]|1[012])$/)
      assert.ok(!slots.has(tube.name))
      slots.add(tube.name)
      const [x,y,z]=sizeMM(tube)
      near(x,16)
      near(y,y<125?100:150)
      near(z,16)
    }
    assert.ok(slots.has('Glass tube A2'))
  }
})

test('a selection moves only its own display and reverses even partway through',()=>{
  function pose(item) {
    const values=[]
    item.traverse(o=>values.push(o.position.y,o.rotation.y,o.visible))
    return values.join('/')
  }
  const advance=dt=>updates.forEach(fn=>fn(dt,{}))
  assert.deepEqual(Object.keys(exhibits).sort(),['bench','bottles','cylinder','glass','island','tubes'])
  assert.deepEqual(Object.keys(actions).sort(),['bottles','cylinder','glass','tubes'])
  for(const id of Object.keys(actions)){
    const items=exhibits[id]
    const toggle=actions[id]
    const initial=items.map(pose)
    for(const [index,item] of items.entries()){
      toggle(item)
      advance(.09)
      assert.notEqual(pose(item),initial[index])
      toggle(item)
      advance(.12)
      assert.equal(pose(item),initial[index])
      toggle(item)
      advance(1)
      for(const [i,other] of items.entries()){
        if(i===index) assert.notEqual(pose(other),initial[i])
        else assert.equal(pose(other),initial[i])
      }
      toggle(item)
      advance(1)
      assert.equal(pose(item),initial[index])
    }
    // A guided stop without a picked object should address its anchor.
    toggle()
    advance(1)
    assert.notEqual(pose(items[0]),initial[0])
    toggle()
    advance(1)
    assert.deepEqual(items.map(pose),initial)
  }
})

test('all displays and stock cartons rest on real shelf or worktop meshes',()=>{
  const surfaces=[]
  casework.traverse(m=>{
    if(!m.isMesh || m.userData.shadowCard || m.material.transparent) return
    const box=new Box3().setFromObject(m,true)
    if(box.max.y>.89) surfaces.push({m,box})
  })
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.002)
  const stock=new Set([...exhibits.bench,...exhibits.island])
  // A station groups stacks with the same label for efficient instancing.
  // Measure each real stack separately, in the same frame as the shelves.
  assert.equal(stock.size,6)
  const stacks=Array.from(stock).flatMap(group=>{
    assert.equal(group.matrixWorld.equals(new Matrix4()),true)
    return group.children
  })
  assert.equal(stacks.length,22)
  assert.equal(stacks.flatMap(g=>g.children.filter(c=>c.name==='Stock carton')).length,26)
  const items=scene.children[0].children.flatMap(item=>stock.has(item)?item.children:[item])
  function checkSupport(item,box){
    const {x,y,z}=item.position
    const support=surfaces.filter(s=>Math.abs(s.box.max.y-y)<.00001).map(s=>s.m)
    // Sample the centre and the four limits of the footprint. A centre-only
    // test would miss a carton hanging over the end of a shortened shelf.
    const probes=[[x,z]]
    for (const a of [box.min.x+.001,box.max.x-.001]) {
      for (const b of [box.min.z+.001,box.max.z-.001]) probes.push([a,b])
    }
    for (const [a,b] of probes){
      ray.ray.origin.set(a,y+.001,b)
      const hit=ray.intersectObjects(support,false)[0]
      assert.ok(hit, item.name+' unsupported at '+[a,y,b])
      near(hit.point.y*1000,y*1000)
    }
  }
  // Check the whole display envelope with caps and tubes both lowered and
  // raised. Ignore the soft floor shadows, which extend beyond the object.
  function checkClearance(){
    scene.updateMatrixWorld(true)
    const occupied=[]
    for (const item of items){
      const box=new Box3()
      item.traverseVisible(m=>{
        if(m.isMesh && !m.userData.shadowCard) box.expandByObject(m,true)
      })
      near(box.min.y*1000,item.position.y*1000)
      checkSupport(item,box)
      box.expandByScalar(-.0001)
      const label=item.name+' at '+item.position.toArray()
      const overlap=occupied.find(o=>o.box.intersectsBox(box))
      assert.ok(!overlap,label+' overlaps '+overlap?.label)
      const obstruction=surfaces.find(s=>s.box.intersectsBox(box))
      assert.ok(!obstruction,label+' intersects '+obstruction?.m.parent.name)
      occupied.push({box,label})
    }
  }
  function toggleAll(){
    for(const id of Object.keys(actions))for(const item of exhibits[id]) actions[id](item)
    updates.forEach(fn=>fn(1,{}))
  }
  checkClearance()
  toggleAll()
  try { checkClearance() } finally { toggleAll() }
})
