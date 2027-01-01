// The furnished model groups visible surfaces by where they belong. Two walls
// and the ceiling are initially hidden so all benches remain visible at once.
import {groups} from './assembly-room.js'
import {Vector3} from 'three'

function shell(row){
  if(row.station!=='room'&&row.station!=='partition')return
  const path=row.path.replace(/^Moneta • architectural study \/ /,'')
  const item={...row,path}
  return groups.room.items.find(r=>!r[4]||r[4](item))?.[0]
}
const positions={
  canopy:[2,0],front:[0,0],far:[1,0],
  office:[0,1],storage:[1,1],stations:[2,1],
  optical:[0,2],glass:[1,2],base:[2,2]
}
export const suite={
  view:[.60,1.14,1],
  items:[
    ['front','Near walls','The entrance wall and the stepped wall on the right would block your view from this angle.',[0,0,0],r=>['east','entrance'].includes(shell(r))],
    ['far','Window and west wall','The windows face the long wall benches. The setbacks beside the glass make the room narrower at that end.',[0,0,0],r=>['windows','west'].includes(shell(r))],
    ['canopy','Ceiling','Switch on this group to see the light panels and grilles above the room. Rotate underneath to see their faces.',[0,0,0],r=>shell(r)==='ceiling'],
    ['office','Side room and entry','The partition frames a view from the desk. A tablet beside the door mirrors the active request.',[0,0,0],r=>shell(r)==='partition'||['desk','chair','terminal','ppe'].includes(r.station)],
    ['storage','Bench furniture','The island leaves an aisle on each side. Drawers, shelves and outlets share the bench frames.',[0,0,0],r=>['bench','island','sink','drawer','stool'].includes(r.station)],
    ['stations','Instruments','The instruments occupy the perimeter and leave the central island visible. Choose another group to locate the glassware.',[0,0,0],r=>['fridge','incubator','balance','centrifuge','microscope','screen','scope','water'].includes(r.station)],
    ['optical','Optical replay','The stand, arm and reader form the three physical landmarks in the glass filter replay.',[0,0,0],r=>['reader','arm','rack','filter'].includes(r.station)],
    ['glass','Glassware and stands','Large and small vessels share the shelves with storage boxes. Labels distinguish similar-looking objects.',[0,0,0],r=>['glass','bottles','cylinder','carousel','tubes'].includes(r.station)],
    ['base','Floor','The footprint follows the campus letting plan. The inside dimensions depend on the assumed wall thickness.',[0,0,0]]
  ]
}
export function arrangeSuite(model){
  const front=model.view
  const right=new Vector3(front.z,0,-front.x).normalize()
  const up=new Vector3().crossVectors(front,right)
  const span=new Vector3()
  let step=0,rise=0
  for(const p of model.parts){
    p.box.getSize(span)
    step=Math.max(step,Math.abs(right.x)*span.x+Math.abs(right.z)*span.z)
    rise=Math.max(rise,Math.abs(up.x)*span.x+Math.abs(up.y)*span.y+Math.abs(up.z)*span.z)
    p.group.visible=p.key!=='front'&&p.key!=='canopy'
  }
  for(const p of model.parts){
    const [col,row]=positions[p.key]
    p.offset.copy(p.center).negate().addScaledVector(right,(col-1)*step*1.08).addScaledVector(up,(1-row)*rise*1.06)
  }
}
