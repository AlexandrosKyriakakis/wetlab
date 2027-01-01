import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Scene,Vector3} from 'three'
import {frame,offset} from '../src/model.js'
import {observationTimes} from '../src/depth.js'
import {build} from '../src/scene/water.js'
import data from '../references/water/absorption.json' with {type:'json'}

// Inspect the scene's actual display data without a browser or graphics driver.
// Each redraw replaces the earlier text and set of visible gradient fills.
function canvasRecorder(){
  const canvas={words:[],fills:[]}
  const gradient=()=>({stops:[],addColorStop(...stop){this.stops.push(stop)}})
  const brush=new Proxy({
    canvas,createLinearGradient:gradient,createRadialGradient:gradient,
    fillText(text){canvas.words.push(text)},
    fillRect(x,y,w,h){
      if(x===0&&y===0&&w===canvas.width&&h===canvas.height){
        canvas.words=[]
        canvas.fills=[]
      }
      if(this.fillStyle?.stops)canvas.fills.push(this.fillStyle.stops)
    },
  },{get:(target,key)=>target[key]??(()=>{})})
  canvas.getContext=()=>brush
  return canvas
}

const original=globalThis.document
const scene=new Scene(),actions=new Map()
let root,update
try{
  globalThis.document={createElement:canvasRecorder}
  await build({
    scene,
    exhibit(id,obj){assert.equal(id,'water');root=obj},
    action(id,label,callback){assert.equal(id,'water');actions.set(label,callback)},
    update(callback){update=callback},
  })
}finally{
  if(original===undefined)delete globalThis.document
  else globalThis.document=original
}
scene.updateMatrixWorld(true)
const get=name=>root.getObjectByName(name)
const tablet=get('Interactive screen')
const texture=tablet.children[0].material.map
const canvas=texture.image
const start=offset('water',3),end=offset('water',4)
function cue(elapsed,length=1){
  const sim=frame({request:{mode:'water',length},elapsed,status:'paused'})
  update(0,sim)
  return canvas.words
}

test('the idle DR6000 matches its published envelope and 7-inch diagonal',()=>{
  const hach=get('Hach DR6000'),glass=get('DR6000 display area')
  // The shared display bench faces +X. Its local width lies on world Z.
  const box=new Box3().setFromObject(hach,true)
  const {x:depth,y:height,z:width}=box.getSize(new Vector3())
  for(const [actual,expected] of [[width,.5],[height,.215],[depth,.46],[box.min.y,.90]]){
    assert.ok(Math.abs(actual-expected)<1e-6)
  }
  const {width:w,height:h}=glass.geometry.parameters
  assert.ok(Math.abs(Math.hypot(w,h)-7*.0254)<1e-7)
  assert.equal(glass.material.map,null)
  assert.equal(hach.getObjectByName('Interactive screen'),undefined)
  assert.ok(!box.intersectsBox(new Box3().setFromObject(get('iPad A16'),true)))
  for(const name of ['Sample compartment cover','Hach oval','Front USB and RFID windows','R1 display stand']){
    assert.ok(get(name),name)
  }
  const surfaces=['Illumination head','Water surface','Receiver head','Light remaining • calculated spectrum']
  assert.deepEqual(surfaces.map(name=>get(name).userData.actionIndex),[0,0,0,1])
  for(const name of surfaces)assert.equal(get(name).material.map,texture)
})

test('the teaching tablet follows all 61 published wavelengths at three distances and holds on pause',()=>{
  assert.equal(data.rows.length,61)
  for(const length of [.1,1,5])for(const [i,[nm,perMetre]] of data.rows.entries()){
    const elapsed=Math.min(start+(end-start)*i/60,end-.001)
    const words=cue(elapsed,length)
    assert.ok(words.includes('Spectral sweep'))
    assert.ok(words.includes(nm+' nm'))
    assert.ok(words.includes(length.toFixed(2)+' m'))
    const percent=(100*Math.exp(-length*perMetre)).toFixed(2)+'%'
    assert.ok(words.includes(percent),nm+' nm, '+length+' m')
    const version=texture.version
    cue(elapsed,length)
    assert.equal(texture.version,version)
  }
})

test('chart and beam controls are independent of one another and of the values on the tablet',()=>{
  const beam=actions.get('Hide illustrated beam'),chart=actions.get('Switch chart')
  const elapsed=start+(end-start)/6
  const spectrum=cue(elapsed)
  const coloured=canvas.fills.length
  assert.ok(spectrum.includes('99.08%'))
  assert.equal(beam(),'Show illustrated beam')
  assert.deepEqual(cue(elapsed),spectrum)
  assert.ok(canvas.fills.length<coloured)
  chart()
  const compare=cue(elapsed)
  for(const text of ['Three wavelengths','99.08%','94.51%','71.18%']){
    assert.ok(compare.includes(text),text)
  }
  assert.equal(beam(),'Hide illustrated beam')
  assert.deepEqual(cue(elapsed),compare)
  chart()
  assert.deepEqual(cue(elapsed),spectrum)
  assert.equal(canvas.fills.length,coloured)
  assert.ok(cue(end).includes('Three wavelengths'))
  assert.ok(cue(offset('water',5)).includes('Transmission (%)'))
  assert.ok(cue(end).includes('Three wavelengths'))
  assert.deepEqual(cue(elapsed),spectrum)
  update(0,{mode:'density'})
  assert.ok(canvas.words.includes('Preview'))
  assert.ok(canvas.words.includes('99.08%'))
})

function halfLight(nm,elapsed,depth){
  const sim=frame({request:{mode:'water',find:'half-light',nm},elapsed,depth,status:'paused'})
  update(0,sim)
  return sim.depth
}

test('the tablet reveals one test at a time even at constant wavelength, including after a backward seek',()=>{
  const full=halfLight(650,41)
  halfLight(650,observationTimes[0]-.01,full)
  assert.ok(canvas.words.includes('Waiting'))
  assert.ok(!canvas.words.some(s=>String(s).endsWith('% left')))
  assert.ok(!canvas.words.includes('2.1 m'))
  let version=texture.version
  for(const [i,row] of full.trace.entries()){
    halfLight(650,row.time,full)
    assert.ok(texture.version>version)
    version=texture.version
    assert.ok(canvas.words.includes('Test '+(i+1)))
    assert.ok(canvas.words.includes(row.length.toFixed(1)+' m'))
    assert.ok(canvas.words.includes(row.percent.toFixed(2)+'% left'))
    assert.ok(canvas.words.includes(row.lo.toFixed(1)+' m'))
    assert.ok(canvas.words.includes(row.hi.toFixed(1)+' m'))
    if(row.next!==null)assert.ok(canvas.words.includes(row.next.toFixed(1)+' m'))
    halfLight(650,row.time,full)
    assert.equal(texture.version,version)
  }
  assert.ok(canvas.words.includes('50.66% left'))
  halfLight(650,offset('water',4),full)
  assert.ok(canvas.words.includes('48.97% left'))
  assert.ok(canvas.words.some(s=>String(s).includes('2.039 m')))
  halfLight(650,offset('water',5),full)
  assert.ok(canvas.words.includes('48.97% left'))
  assert.ok(canvas.words.includes('2.1 m'))
  halfLight(650,observationTimes[0],full)
  assert.ok(canvas.words.includes('18.27% left'))
  assert.ok(!canvas.words.includes('2.1 m'))
  assert.ok(!canvas.words.includes('48.97% left'))
})

test('the two charts respect out-of-range results and the ordinary spectrum resumes independently',()=>{
  const chart=actions.get('Switch chart'),beam=actions.get('Hide illustrated beam')
  const early=observationTimes[0]
  halfLight(450,early)
  assert.ok(canvas.words.includes('95.49% left'))
  assert.ok(canvas.words.some(s=>String(s).includes('Beyond the 5.0 m limit')))
  assert.ok(!canvas.words.includes('Next'))
  chart()
  halfLight(450,early)
  assert.ok(canvas.words.includes('50%'))
  assert.ok(canvas.words.includes('95.49% left'))
  const fills=canvas.fills.length
  assert.equal(beam(),'Show illustrated beam')
  halfLight(450,early)
  assert.ok(canvas.fills.length<fills)
  assert.equal(beam(),'Hide illustrated beam')
  halfLight(450,offset('water',4))
  assert.ok(canvas.words.some(s=>String(s).includes('75.2 m')))
  assert.ok(canvas.words.some(s=>String(s).includes('beyond the 5.0 m')))
  const ordinary=cue(offset('water',4))
  assert.ok(ordinary.includes('Three wavelengths'))
  assert.ok(!ordinary.some(s=>String(s).includes('75.2 m')))
})

test('all 61 reports put the first qualifying observation or the five-metre limit on the readout',()=>{
  for(const [nm,coefficient] of data.rows){
    const {trace,hi}=halfLight(nm,offset('water',5))
    const length=hi??5
    const index=canvas.words.indexOf(hi===null?'Test 1':'First ≤ 50%')
    assert.ok(index>=0,nm+' nm')
    assert.equal(canvas.words[index+1],length.toFixed(1)+' m')
    assert.equal(canvas.words[index+2],(100*Math.exp(-length*coefficient)).toFixed(2)+'% left')
    assert.ok(trace.some(row=>row.length===length))
  }
})
