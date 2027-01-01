import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Scene, Vector3 } from 'three'
import { build } from '../src/scene/office.js'
import { frame, offset, duration, nist, result, archive } from '../src/model.js'

// Keep the actual scene graph, transforms, status logic and data projection.
// A tiny canvas recorder captures visible text without a GPU dependency.
const scene = new Scene(), actions = {}, exhibits = {}, updates = [], blocks = []
const before = globalThis.document
try {
  globalThis.document = {
    createElement() {
      const canvas = { text: [] }
      const context = {
        save(){},restore(){},translate(){},rotate(){},fill(){},stroke(){},arc(){},
        beginPath(){},roundRect(){},lineTo(){},
        createRadialGradient: () => ({addColorStop(){}}),
        fillText(value,x,y){ canvas.text.push({value,x,y}) },
        fillRect(x,y,w,h){ if(!x && !y && w===canvas.width && h===canvas.height) canvas.text=[] }
      }
      canvas.getContext = () => context
      return canvas
    }
  }
  await build({
    scene,
    exhibit(id,obj) { exhibits[id]=obj },
    action(id,label,fn) { (actions[id] ??= []).push(fn) },
    update(fn) { updates.push(fn) },
    block(...box) { blocks.push(box) }
  })
} finally {
  if (before===undefined) delete globalThis.document
  else globalThis.document=before
}

const read = (object) => scene.getObjectByName(object).material.map.image.text
const chart = () => read('Laboratory report').map(t=>t.value)
const terminal = () => read('Request mirror').map(t=>t.value)
const optics={mode:'optics',year:1992,filter:'10',limit:.5}
function display(request=optics,step=5,status='running',dt=0,advance=0) {
  const elapsed=step===6?duration(request.mode):offset(request.mode,step)+advance
  const s=frame({id:'M-0023',request,elapsed,status})
  updates.forEach(fn=>fn(dt,s))
  scene.updateMatrixWorld(true)
}

test('the desk reveals the current optical record and honors seek, cancel and pause',()=>{
  display(optics,0,'paused')
  assert.ok(terminal().includes('PAUSED'))
  assert.ok(terminal().some(v=>v.includes('M-0023')))
  display(optics,3)
  assert.ok(chart().includes('9.49%'))
  assert.ok(!chart().includes('10.06%'))
  display(optics,6)
  assert.ok(terminal().includes('COMPLETE'))
  assert.ok(chart().includes('10.06%'))
  display(optics,1,'canceled')
  assert.ok(terminal().includes('CANCELED'))
  assert.ok(!chart().includes('9.49%'))
})

test('all 285 values on the review desk match the archived filter readings',()=>{
  const [toggle]=actions.desk
  toggle()
  for (const f of nist.filters) for (const [i,year] of nist.years.entries()) {
    display({...optics,filter:f.id,year})
    const items=read('Laboratory report')
    const label=items.find(t=>t.value==='Selected year (%)')
    const row=items.filter(t=>t.y===label.y&&t!==label).map(t=>t.value)
    assert.deepEqual(row,f.transmittancePercent[i].map(v=>v.toFixed(2)))
  }
  display()
  assert.ok(chart().includes('+0.60'))
  toggle()
})

test('the simulated water spectrum and archive do not retain optical replay values',()=>{
  const request={mode:'water',length:4}
  const [toggle]=actions.desk
  toggle()
  display(request)
  for(const d of result(request).readings.filter((_,i)=>i%10===0)){
    assert.ok(chart().includes(d.percent.toFixed(2)))
    assert.ok(chart().includes(String(d.perMetre)))
  }
  toggle()
  for(const c of archive) {
    display({mode:'archive'},c.stage+1)
    assert.ok(chart().includes(c.title))
    assert.ok(chart().includes(c.question))
    assert.ok(!chart().includes('10.06%'))
  }
})

test('density overview and terminal honor staged readouts, seeking and reversed cases',()=>{
  const request={mode:'density',first:4,second:30}
  const [a,b]=result(request).readings.map(d=>d.grams.toFixed(4)+' g')
  display(request,0)
  assert.ok(terminal().includes('Water density'))
  assert.ok(terminal().some(v=>v.includes('4 °C') && v.includes('30 °C') && v.includes('100 mL each')))
  assert.ok(!chart().includes(a) && !chart().includes(b))
  display(request,2)
  assert.ok(chart().includes(a) && !chart().includes(b))
  display(request,3)
  assert.ok(chart().includes(a) && chart().includes(b))
  assert.ok(!chart().some(v=>v.includes('has more mass')))
  display(request,4)
  assert.ok(chart().some(v=>v.startsWith('Case A has more mass')))
  display({...request,first:30,second:4},4)
  assert.ok(chart().some(v=>v.startsWith('Case B has more mass')))
  display(request,1,'paused')
  assert.ok(terminal().includes('PAUSED'))
  assert.ok(!chart().includes(a) && !chart().includes(b))
  display()
  assert.ok(!chart().includes('Water density') && !terminal().includes('Water density'))
})

test('density table agrees with all temperature pairs, including displayed rounding ties',()=>{
  const [toggle]=actions.desk
  toggle()
  try {
    for(let first=0;first<=40;first++)for(let second=0;second<=40;second++){
      const request={mode:'density',first,second}
      display(request,5)
      const {readings,deltaGrams}=result(request)
      const values=chart()
      for(const row of readings) {
        assert.ok(values.includes(row.celsius+' °C'))
        assert.ok(values.includes(row.grams.toFixed(4)))
        assert.ok(values.includes(row.kgM3.toFixed(6)))
      }
      const sameDisplay=readings[0].grams.toFixed(4)===readings[1].grams.toFixed(4)
      assert.equal(values.some(v=>v.includes('before rounding')),sameDisplay&&deltaGrams!==0)
      if(deltaGrams===0) assert.ok(values.includes('The two masses are equal.'))
      else assert.ok(values.some(v=>v.startsWith('Case '+(deltaGrams>0?'B':'A')+' has more mass')))
    }
  } finally {toggle()}
})

function physicalBounds(object) {
  const box=new Box3(),v=new Vector3()
  object.traverse(m=>{
    if(!m.isMesh || m.userData.shadowCard) return
    const points=m.geometry.attributes.position
    for(let i=0;i<points.count;i++) box.expandByPoint(v.fromBufferAttribute(points,i).applyMatrix4(m.matrixWorld))
  })
  return box
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' should equal '+y)

test('west worktop, in-room PPE and lab-facing tablet fit the scaled suite plan',()=>{
  display(optics,0,'idle')
  // Sample the front and back edges at bare points between the desktop props.
  const desk=exhibits.desk
  for(const z of [2.351,4.288]){
    for(const x of [-2.891,-2.330]){
      const top=new Raycaster(new Vector3(x,.79,z),new Vector3(0,-1,0)).intersectObject(desk,true)
      near(top[0].point.y,.75)
    }
  }
  const deskBox=physicalBounds(desk)
  near(deskBox.min.x,-2.904) // service strip fixed to the west wall
  near(deskBox.max.x,-2.327)
  near(deskBox.min.z,2.346)
  near(deskBox.max.z,4.293)
  const ppe=physicalBounds(exhibits.ppe)
  near(ppe.max.x,-.004)
  near(ppe.min.x,-.180)
  assert.ok(ppe.min.z>3.24 && ppe.max.z<4.2)
  const terminal=physicalBounds(exhibits.terminal)
  near(terminal.max.z,2.106)
  near(terminal.getCenter(new Vector3()).x,-.404)
  const report=scene.getObjectByName('Laboratory report')
  assert.ok(report.getWorldDirection(new Vector3()).x>.99)
  assert.ok(scene.getObjectByName('Request mirror').getWorldDirection(new Vector3()).z<-.99)
  near(report.getWorldPosition(new Vector3()).z,3.8045)
})

test('no physical exhibit intersects the hinged partition swing, including handle clearance',()=>{
  display(optics,0,'idle')
  // The door sweeps into the room from x -2.045, z 2.34. An additional
  // allowance covers handle depth. These bounds enclose the entire swing.
  const swing=new Box3(new Vector3(-2.16,0,2.34),new Vector3(-.81,2.18,3.50))
  for(const [id,obj] of Object.entries(exhibits)) assert.ok(!physicalBounds(obj).intersectsBox(swing),id)
})

test('the object viewer can isolate complete parts after mesh batching',()=>{
  display(optics,0,'idle')
  // The keyboard overlay and file labels are planes. Assert the physical
  // parts behind those labels remain in the highlighted subtrees too.
  for(const [id,name,minHeight] of [
    ['desk','Wireless keyboard',.009],
    ['desk','Reference files',.30],
    ['ppe','Hanging coat',1],
    ['ppe','Protective eyewear',.03],
    ['chair','Twin wheel',.04],
    ['chair','Swivelling seat',.4]
  ]) {
    const part=exhibits[id].getObjectByName(name)
    assert.ok(part.userData.dynamic,name)
    assert.ok(physicalBounds(part).getSize(new Vector3()).y>minHeight,name)
  }
})

test('the chair swivels within its footprint without entering the worktop',()=>{
  const seat=exhibits.chair.getObjectByName('Swivelling seat')
  const [[xmin,zmin,xmax,zmax]]=blocks
  const v=new Vector3()
  display(optics,0,'idle',3)
  const {min,max}=physicalBounds(exhibits.chair)
  assert.ok(min.x>=xmin && min.z>=zmin && max.x<=xmax && max.z<=zmax,'Castor clearance')
  const initialAngle=seat.rotation.y
  actions.chair[0]()
  for(let i=0;i<36;i++) {
    display(optics,0,'idle',.025)
    seat.traverse(o=>{
      if(!o.isMesh) return
      const position=o.geometry.attributes.position
      for(let j=0;j<position.count;j++){
        v.fromBufferAttribute(position,j).applyMatrix4(o.matrixWorld)
        assert.ok(v.x>=xmin && v.x<=xmax && v.z>=zmin && v.z<=zmax)
        assert.ok(v.x> -2.327 && v.z>3.50 && v.z<4.299,'Chair clearance at '+v.toArray().join(', '))
      }
    })
  }
  assert.ok(seat.getWorldDirection(v).z<-.99)
  actions.chair[0]()
  display(optics,0,'idle',3)
  assert.ok(Math.abs(seat.rotation.y-initialAngle)<.0001)
})

test('eyewear hinges move one at a time and stay clear of the wall and shelf',()=>{
  const eyewear=exhibits.ppe.getObjectByName('Protective eyewear')
  const hinges=[-1,1].map(n=>eyewear.getObjectByName('Temple hinge '+n))
  const v=new Vector3()
  assert.equal(actions.ppe[0](),'Fold glasses')
  for(let i=0;i<24;i++) {
    display(optics,0,'idle',.05)
    for(const arm of hinges) arm.traverse(o=>{
      if(!o.isMesh) return
      const position=o.geometry.attributes.position
      for(let j=0;j<position.count;j++){
        v.fromBufferAttribute(position,j).applyMatrix4(o.matrixWorld)
        assert.ok(v.x<-.009 && v.x>-.180 && v.y>1.232)
      }
    })
  }
  for(const arm of hinges) assert.ok(Math.abs(arm.rotation.y)<.001)
  assert.equal(actions.ppe[0](),'Unfold glasses')
  display(optics,0,'idle',1)
  for(const arm of hinges) assert.ok(Math.abs(arm.rotation.y)>1.2)
})

test('The handoff from discovery to the separate clinical case never shows the default optics request',async()=>{
  const {programme,visitFrame}=await import('../src/visit/program.js')
  for(const [clip,name] of [['intro-archive','Ivacaftor'],['intro-study','KEYNOTE-177']]){
    const row=programme.find(s=>s.clip===clip)
    const s=visitFrame(row.at+1,'V-0329')
    assert.equal(s.status,'idle')
    updates.forEach(fn=>fn(0,s))
    for(const board of [chart(),terminal()]){
      assert.ok(board.includes(name))
      assert.ok(board.some(t=>t.includes('V-0329')))
      assert.ok(board.includes('UP NEXT'))
      assert.doesNotMatch(board.join(' '),/Optical|SRM 930|R-0/)
    }
  }
  display(optics,0,'paused')
  assert.ok(terminal().includes('Optical replay'))
})
