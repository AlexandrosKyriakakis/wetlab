import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Box3, Vector3, Raycaster } from 'three'
import { build, createCarrier } from '../src/scene/optical.js'
import records from '../references/optics/measurements.json' with { type: 'json' }

// Capture text painted to the real console geometry without requiring WebGL.
function canvas() {
  const commands = []
  const context = {
    beginPath(){}, moveTo(){}, lineTo(){}, stroke(){}, roundRect(){}, fill(){},
    createRadialGradient: () => ({addColorStop(){}}),
    fillRect(x,y,w,h){ if(!x && !y && w===el.width && h===el.height) commands.length=0 },
    fillText(str){ commands.push(str) }
  }
  const el = {commands, getContext:()=>context}
  return el
}

async function station(){
  const scene=new Scene(), actions={}, updates=[]
  const ctx={
    scene, update(fn){updates.push(fn)},
    action(id,label,fn){ (actions[id] ??= []).push(fn) },
    exhibit(id,obj){obj.userData.exhibitId=id}
  }
  const original=globalThis.document
  try {
    globalThis.document={createElement:canvas}
    await build(ctx)
    const carrier=createCarrier(ctx,scene)
    carrier.position.set(.361,1.05,-.203)
  } finally {
    if(original===undefined)delete globalThis.document
    else globalThis.document=original
  }
  const object=name=>scene.getObjectByName(name)
  const tick=s=>{ for(const fn of updates) fn(1,s) }
  const words=name=>object(name).material.map.image.commands
  return {scene,object,actions,tick,chart:words('NIST transmittance record'),panel:words('Reader status')}
}

test('the console progressively reveals all 285 observations and their differences from 1974', async()=>{
  const {tick,actions,chart,panel}=await station()
  actions.reader[0]() // table
  for(const filter of records.filters){
    for(const [index,year] of records.years.entries()){
      const values=filter.transmittancePercent[index]
      const differences=values.map((v,j)=>Math.round(v*100)-Math.round(filter.transmittancePercent[0][j]*100))
      for(const [k,wave] of records.wavelengthsNm.entries()){
        tick({mode:'optics',step:3,wave,year,filter:filter.id,values})
        assert.ok(panel.includes(wave+' nm'))
        assert.ok(panel.includes(values[k].toFixed(2)+'%'))
        for(const [j,nm] of records.wavelengthsNm.entries()){
          const line=chart.indexOf(nm+' nm')
          assert.ok(line>0)
          assert.equal(chart[line+1],filter.transmittancePercent[0][j].toFixed(2)+'%')
          assert.equal(chart[line+2],j<=k ? values[j].toFixed(2)+'%' : '—')
          const delta=differences[j]
          assert.equal(chart[line+3],j<=k ? (delta>0?'+':'')+(delta/100).toFixed(2)+' pp':'—')
        }
      }
    }
  }
  for(const mode of ['water','archive','density']){
    tick({mode,step:3})
    assert.ok(chart.includes('Optical reader on standby'))
    assert.ok(panel.includes('No active record'))
  }
})

test('the display keys and case lid are reachable from the observation side', async()=>{
  const {scene,object,actions,tick,panel}=await station()
  scene.updateMatrixWorld(true)
  const bounds=name=>new Box3().setFromObject(object(name),true)
  const frame=bounds('SRM 930  /  anodized holder').getSize(new Vector3())
  assert.ok(frame.distanceTo(new Vector3(.0127,.05715,.0127))<1e-6)
  for(const [name,index] of [
    ['NIST transmittance record',0],['Reader status',1],['Console key  /  VIEW',0],
    ['Console key  /  NEXT λ',1],['View control',1],['Removable case lid',0]
  ]){
    const eye=name==='Removable case lid'?new Vector3(1.001,1.49,.367):new Vector3(-.429,1.58,.787)
    const ray=new Raycaster(eye,bounds(name).getCenter(new Vector3()).sub(eye).normalize())
    const hit=ray.intersectObjects(scene.children,true).find(h=>!h.object.userData.shadowCard)
    assert.equal(hit?.object.userData.actionIndex,index,name)
  }
  const frameState={mode:'optics',step:4,filter:'10',year:1992}
  tick(frameState)
  for(let i=0;i<5;i++){
    actions.reader[1]()
    tick(frameState)
    assert.ok(panel.includes(records.wavelengthsNm[(i+3)%5]+' nm'))
  }
  for(const height of [1.095,1.05]){
    actions.rack[0]()
    tick(frameState)
    scene.updateMatrixWorld(true)
    assert.ok(Math.abs(bounds('Removable case lid').min.y-height)<1e-6)
  }
})

test('the optical exhibit fits the plan island and both pads meet the cassette base', async()=>{
  const {scene,object}=await station()
  scene.updateMatrixWorld(true)
  const bounds=new Box3().setFromObject(scene,true)
  assert.ok(bounds.min.x>=-.676 && bounds.max.x<=.758)
  assert.ok(bounds.min.z>=-1.554 && bounds.max.z<=.667)
  for(const name of ['Reference dock','Visible spectrophotometer','Replay terminal','NIST archival reference card','Capped blue pen']){
    const base=new Box3().setFromObject(object(name),true).min.y
    assert.ok(Math.abs(base-.9)<1e-6,name+' sits on the worktop')
  }
  for(const [name,x] of [['Filter stand',.361],['Optical station',-.279]]) {
    const pad=object(name).getObjectByName('Single carrier recess')
    assert.ok(pad.getWorldPosition(new Vector3()).distanceTo(new Vector3(x,1.05,-.203))<1e-8)
    const ray=new Raycaster(new Vector3(x,1.1,-.203),new Vector3(0,-1,0))
    const surface=ray.intersectObject(pad,true)[0].point
    assert.ok(Math.abs(surface.y-1.05)<1e-7)
  }
  for(const [name,x,z] of [['Replay terminal',-.224,.239],['NIST archival reference card',.329,.241]]) {
    assert.ok(object(name).getWorldPosition(new Vector3()).distanceTo(new Vector3(x,.9,z))<1e-8)
  }
})
