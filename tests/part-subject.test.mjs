import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh} from 'three'
import {subject,sightAnswer} from '../src/ui/sight.js'

// Match the live scene's mesh → parent traversal, including unnamed faces.
function part(id,...path){
  let node=new Group()
  node.userData.exhibitId=id
  node.name=path.shift()
  for(const [i,name] of path.entries()){
    const child=i===path.length-1?new Mesh():new Group()
    child.name=name
    node.add(child)
    node=child
  }
  return node
}
function match(id,key,...path){
  const found=subject(part(id,...path))
  assert.deepEqual(found,{id,key},path.join(' / '))
  const answer=sightAnswer(found)
  assert.equal(answer.target,id)
  return answer
}

test('the reference cell, readout and balance have distinct physical labels',()=>{
  const base='Pioneer PX224/E · analytical balance'
  for(const path of [['Density reference cell','Cap fluting'],['Sloped keypad','Net mass display','Modelled water mass']]){
    const cell=match('balance','cell',base,...path)
    assert.equal(cell.tip,'product-cell')
    assert.match(cell.body,/100 mL/)
  }
  assert.equal(match('balance','px224',base,'Weighing pan','').tip,'product-px224')
  assert.equal(match('balance','lead',base,'Power lead','Cable jacket').tip,undefined)
})

test('child identity wins over the assembly, including shared stationery and combined labels',()=>{
  match('desk','jotter','Observation desk','Archive folio','Retractable pen','')
  match('rack','jotter','Filter stand','NIST archival reference card','Capped blue pen','Retractable pen','PARKER')
  match('rack','maul','Filter stand','NIST archival reference card','Archive folio','Set 100  /  printed reference')
  match('rack','holder','Filter stand','Reference dock','SRM 930  /  storage tin','SRM 930  /  anodized holder','R')
  match('rack','case','Filter stand','Reference dock','SRM 930  /  storage tin','Rolled case shell')
  const pair='Nikon ECLIPSE LV100N POL LED · Digital Sight 100'
  match('microscope','lv100',pair,'Polarizing microscope','Rear column')
  match('microscope','ds100',pair,'Polarizing microscope','Digital Sight 100','Underside')
  const stand='Eppendorf Research plus · Pipette Carousel 2'
  match('carousel','research',stand,'Blue shell · lower body')
  match('carousel','carousel',stand,'Carousel crown')
})

test('grouped copies keep their station, and a nested exhibit takes priority',()=>{
  match('room','light','Moneta • architectural study','Suspended ceiling','Copies · Panel diffuser • 549 mm')
  match('room','ceiling','Moneta • architectural study','Suspended ceiling','Copies · BoxGeometry')
  match('island','power','Double-sided island','Copies · Double outlet · fittings')
  match('bench','trunking','Window bench','North services','Challenger service strip','Challenger housing','')
  match('island','cabinet','Double-sided island','Copies · Swivel castor · fittings')
  const inner=part('drawer','Sliding drawer 1','')
  part('island','Double-sided island','Four-drawer pedestal').add(inner.parent)
  assert.deepEqual(subject(inner),{id:'drawer',key:'drawer'})
  inner.userData.shadowCard=true
  assert.equal(subject(inner),null)
  assert.equal(subject(new Mesh()),null)
})

test('shared tablet, mounting bracket and service hardware follow the exhibit actually selected',()=>{
  match('water','chart','Hach DR6000 • water and light model','Water study tablet','iPad A16','Interactive screen')
  match('water','dr6000','Hach DR6000 • water and light model','Hach DR6000','DR6000 display area')
  match('terminal','ipad','Wall-mounted request terminal','iPad A16','')
  match('partition','terminal','Observation room','Terminal support','')
  match('partition','trunking','Observation room','Utility rail','')
  match('partition','power','Observation room','Utility rail','Double outlet','')
  match('bench','dataOutlet','East instruments bench','East services','Wall data outlet','')
  match('room','occupancy','Moneta • architectural study','Suspended ceiling','Occupancy sensor','Faceted lens')
  match('room','detector','Moneta • architectural study','Suspended ceiling','Ceiling detector','')
})

test('cartons identify printed contents even on batched tape and unlabelled faces',()=>{
  for(const id of ['bench','island']){
    for(const [name,key] of [['Glass tubes','tubeCarton'],['Beakers','beakerCarton'],['Glass bottles','bottleCarton']]){
      const category='Stock cartons · '+name
      const answer=match(id,key,category,'Borosilicate glass • stock','Stock carton','Contents')
      assert.equal(answer.tip,undefined)
      assert.match(answer.body,/a carton labelled for/)
      match(id,key,category,'Copies · Folded tape')
      match(id,key,category,'Copies · BoxGeometry')
    }
  }
  const plate='Wall outlet behind instrument stand'
  match('bench','power',plate,'Double outlet','Double outlet · fittings')
  match('bench','power',plate,plate+' · fittings')
  match('bench','power',plate,'')
  assert.equal(subject(part(undefined,'Courtyard beyond the windows','')),null)
})
