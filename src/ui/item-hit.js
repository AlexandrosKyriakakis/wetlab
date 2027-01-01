// A shared exhibit can contain an entire computer or a family of vessels.
// Keep the triangle's own product identity as well as the enclosing exhibit.
// Remote panels send only a short key and a validated rack position.
import {equipment,productFor,atStation} from '../products.js'
import {guide} from '../guide.js'
import {subject,notes} from './sight.js'
const products=new Map(equipment.map(o=>[o.key,o]))
const address=/^[A-F](?:[1-9]|1[0-2])$/
export function partAt(mesh,id){
  const piece=subject(mesh)
  if(!piece||piece.id!==id)return
  let cell
  if(id==='tubes'){
    for(let o=mesh;o;o=o.parent){
      const label=o.name?.match(/^Glass tube ([A-F]\d{1,2})$/)?.[1]
      if(address.test(label)){cell=label;break}
      if(o.userData.exhibitId)break
    }
  }
  return {key:piece.key,cell}
}
export function rackAddress(item){
  return item?.id==='tubes'&&address.test(item.part?.cell)?item.part.cell:''
}
// Some common fittings have no verified product identity. Give them a
// descriptive note instead of falling back to the station's first brand.
const unbranded={
  plinth:'Robot base',stock:'Storage bottle',pedestal:'Instrument stand',
  files:'Ring binders',lead:'Cable',cabinet:'Storage cabinet',dataOutlet:'Data outlet',
  entrance:'Entrance door',window:'Window',ceiling:'Suspended ceiling',detector:'Ceiling detector',
  occupancy:'Occupancy sensor',controls:'Wall controls',terminal:'Tablet mount',
  tubeCarton:'Glass tube carton',beakerCarton:'Beaker carton',bottleCarton:'Glass bottle carton'
}
export function illustration(id,key){
  if(!Object.hasOwn(unbranded,key)||!Object.hasOwn(guide,id)||!Object.hasOwn(notes,key))return
  return {place:id,key,part:unbranded[key],match:'This is '+notes[key],grade:'note',refs:guide[id].sources,
    limit:'The shape and position are estimates. We have no verified make, model or dimensions for this specific item.'}
}
export function hitRecord(item){
  const k=item.part?.key
  return atStation(item.id,products.get(k))||illustration(item.id,k)
}
export function isAccessory(id,group,record){
  return !!record&&record.key!==productFor(id,group)?.key
}
export function itemTitle(id,group,record,cell=''){
  if(cell)return 'Glass tube '+cell
  if(isAccessory(id,group,record))return record.part
  if(['glass','bottles'].includes(id)){
    const size=group?.name?.match(/^\d+ mL/)?.[0]
    const part=productFor(id,group)?.part
    if(part)return part+(size?' · '+size:'')
  }
  return guide[id]?.title||''
}
export function hoverText(w,item){
  if(!item)return ''
  const placed=w.worktops?.find(item.worktop)
  if(placed)return placed.item.name
  const record=hitRecord(item)
  const title=itemTitle(item.id,item.group,record,rackAddress(item))
  const act=w.actions.get(item.id)?.[item.action]
  const grip=w.grips?.at(item.gripHit||item.hit)
  if(grip)return grip.label+' · Hold to drag'
  return act?title+' · '+act.label:title
}
