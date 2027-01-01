import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {build} from '../src/scene/office.js'
import {frame,absorption} from '../src/model.js'
import {observationTimes,depthSteps} from '../src/depth.js'

// Inspect the two actual CanvasTextures. The recorder needs no WebGL context.
function canvasRecorder(){
  const image={entries:[],points:new Set()}
  const g=new Proxy({
    createRadialGradient:()=>({addColorStop(){}}),
    fillRect(x,y,w,h){
      if(!x&&!y&&w===image.width&&h===image.height){
        image.entries=[]
        image.points.clear()
      }
    },
    arc(x,y){image.points.add(x+','+y)},
    fillText(value,x,y){image.entries.push({value,x,y})}
  },{get:(target,key)=>target[key]??(()=>{})})
  image.getContext=()=>g
  return image
}
const scene=new Scene(),updates=[],before=globalThis.document
let toggle
try{
  globalThis.document={createElement:canvasRecorder}
  await build({
    scene,exhibit(){},block(){},update(fn){updates.push(fn)},
    action(id,label,fn){if(id==='desk')toggle=fn}
  })
}finally{
  if(before===undefined)delete globalThis.document
  else globalThis.document=before
}
const desk=scene.getObjectByName('Laboratory report').material.map
const pad=scene.getObjectByName('Request mirror').material.map
const words=t=>t.image.entries.map(e=>e.value).join(' ')
function show(nm,elapsed,status='running',depth){
  const s=frame({id:'M-0023',request:{mode:'water',find:'half-light',nm},elapsed,status,depth})
  for(const fn of updates)fn(0,s)
  return s
}

test('half-light monitors show live trials, withhold later values and reset on seek',()=>{
  const {depth}=show(650,41,'completed')
  // The last calculation was 2.0 m. Trial five gives the first passing distance.
  assert.match(words(pad),/2\.1 m.*48\.97%/)
  assert.match(words(desk),/2\.0 m.*50\.66%.*2\.1 m.*48\.97%/)
  assert.match(words(desk),/2\.039 m/)
  for(const t of [0,4,9,11.99,...observationTimes,28.999,29,36,39,14]){
    const s=show(650,t,'paused',depth)
    assert.ok(words(pad).includes(depthSteps[s.step]))
    assert.equal(desk.image.points.size,s.depth.trace.length)
    assert.equal(words(desk).includes('2.039 m'),t>=29)
    if(t<12)assert.doesNotMatch(words(pad)+words(desk),/18\.27%|0\.00%/)
    if(t<21)assert.doesNotMatch(words(pad)+words(desk),/48\.97%/)
    const versions=[pad.version,desk.version]
    show(650,t,'paused',depth)
    assert.deepEqual([pad.version,desk.version],versions)
  }
  show(650,19,'canceled',depth)
  assert.match(words(pad),/CANCELED/)
  assert.doesNotMatch(words(desk),/2\.039 m|Next distance/)
  show(450,41,'completed')
  assert.match(words(pad),/5\.0 m.*95\.49%/)
  assert.match(words(desk),/Beyond the 5\.0 m limit/)
  assert.equal(desk.image.points.size,1)
})

test('the half-light table records only visible trials at all 61 wavelengths',()=>{
  const row=label=>{
    const items=desk.image.entries,head=items.find(e=>e.value===label)
    return items.filter(e=>e.y===head.y&&e!==head).map(e=>e.value)
  }
  toggle()
  try{
    for(const [nm,k] of absorption.rows)for(const t of [0,...observationTimes,41]){
      const {trace}=show(nm,t).depth
      assert.deepEqual(row('Trial'),trace.map((_,i)=>String(i+1)))
      assert.deepEqual(row('Distance (m)'),trace.map(r=>r.length.toFixed(1)))
      assert.deepEqual(row('Light left (%)'),trace.map(r=>(100*Math.exp(-k*r.length)).toFixed(2)))
      assert.deepEqual(row('Next distance (m)'),trace.map(r=>r.next?.toFixed(1)??'—'))
    }
    const ordinary=frame({request:{mode:'water',length:5},elapsed:41,status:'completed'})
    for(const fn of updates)fn(0,ordinary)
    assert.match(words(pad),/Water and light/)
    assert.match(words(desk),/Wavelength \(nm\)/)
    assert.doesNotMatch(words(desk)+words(pad),/Half the light/)
  }finally{toggle()}
})
