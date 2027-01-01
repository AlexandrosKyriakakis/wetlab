import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Box3,Vector3} from 'three'
import {build} from '../src/scene/instruments.js'
import {frame,offset} from '../src/model.js'

// Keep the real scene tree, including the inactive overlay. The canvas
// recorder captures only the text currently visible on each surface.
const scene=new Scene(),exhibits={},actions=[],updates=[]
const original=globalThis.document
try{
  globalThis.document={
    createElement(){
      const canvas={words:[]}
      const brush={
        createRadialGradient:()=>({addColorStop(){}}),
        fillText(text){canvas.words.push(text)},
        fillRect(x,y,w,h){if(x===0&&y===0&&w===canvas.width&&h===canvas.height)canvas.words=[]}
      }
      canvas.getContext=()=>brush
      return canvas
    }
  }
  await build({
    scene,
    asset:path=>path,
    exhibit(id,obj){exhibits[id]=obj},
    action(id,label,callback){if(id==='balance')actions.push(callback)},
    update(callback){updates.push(callback)}
  })
}finally{
  if(original===undefined)delete globalThis.document
  else globalThis.document=original
}
const balance=exhibits.balance
const get=name=>balance.getObjectByName(name)
const cell=get('Density reference cell'),panel=get('Net mass display'),blank=get('—  g')
const label=get('Fixed volume and temperature'),lcd=get('Modelled water mass')
function display(step,first=4,second=30,status='running',mode='density'){
  const sim=frame({request:{mode,first,second},elapsed:offset(mode,step),status})
  for(const fn of updates)fn(.1,sim)
  scene.updateMatrixWorld(true)
  return sim
}
function words(obj){return obj.material.map.image.words}
function visible(){
  const nodes=[]
  balance.traverseVisible(obj=>{if(obj.isMesh)nodes.push(obj)})
  return nodes
}
const initial=visible()

test('the cell and mass display exist for object-view cloning and stay hidden until the volume step',()=>{
  assert.equal(actions.length,1)
  for(const node of [cell,panel])assert.equal(node.userData.dynamic,true)
  assert.ok(initial.includes(blank))
  assert.ok(!initial.includes(label)&&!initial.includes(lcd))
  display(0)
  assert.deepEqual(visible(),initial)
  display(1)
  assert.ok(!visible().includes(blank))
  assert.deepEqual(words(label),['100 mL','WATER'])
  assert.deepEqual(words(lcd),['MODEL / NET','100 mL','—','g'])
  display(2)
  assert.deepEqual(words(lcd),['MODEL / NET','A   4 °C','99.9975','g'])
  display(3)
  assert.deepEqual(words(lcd),['MODEL / NET','B   30 °C','99.5649','g'])
  for(const [mode,status] of [['water','paused'],['optics','running'],['archive','running'],['density','canceled']]){
    display(2,0,40,status,mode)
    assert.deepEqual(visible(),initial)
  }
})

test('the balance shows net mass to four decimals and the right case at all 41 temperatures',()=>{
  for(let t=0;t<=40;t++){
    for(const [step,caseName] of [[2,'A'],[3,'B'],[4,'B'],[5,'B']]){
      const sim=display(step,t,40-t,step===5?'completed':'paused')
      const sample=sim['density'+caseName]
      const temp=caseName==='A'?t:40-t
      assert.deepEqual(words(lcd),['MODEL / NET',caseName+'   '+temp+' °C',sample.grams.toFixed(4),'g'])
      assert.deepEqual(words(label),['100 mL',caseName+'  '+temp+' °C'])
    }
  }
  display(2,0,40)
  const v=lcd.material.map.version
  display(2,0,40,'paused')
  assert.equal(lcd.material.map.version,v)
  display(1)
  assert.deepEqual(words(lcd),['MODEL / NET','100 mL','—','g'])
})

test('the illustrated 100 mL stays centred on the pan through seek, comparison and the independent shield action',()=>{
  display(1)
  const water=get('100 mL water volume')
  const ml=Math.PI*water.scale.x*water.scale.z*water.scale.y*1e6
  assert.ok(Math.abs(ml-100)<1e-8)
  const baseline=cell.matrixWorld.clone()
  const origin=cell.getWorldPosition(new Vector3())
  assert.ok(origin.distanceTo(new Vector3(-2.488,.9918,.36))<1e-7)
  const bounds=new Box3().setFromObject(cell,true)
  assert.ok(Math.abs(bounds.min.y-origin.y)<1e-7)
  assert.ok(bounds.max.y<1.196)
  for(const stage of [2,3,4,5,1,3,2]){
    if(stage===4||stage===1)actions[0]()
    display(stage,0,40)
    assert.ok(cell.matrixWorld.equals(baseline))
    assert.ok(new Box3().setFromObject(cell,true).equals(bounds))
  }
})
