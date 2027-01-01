import { Group } from 'three'

const find = (root,name) => root?.getObjectByName?.(name)

// FR3 links form a nested chain. Stop at the next housing instead of
// bringing the rest of the arm along with an individual shell.
function section(root,start,end) {
  const source = find(root,start)
  if (!find(source,end)) return
  function copy(part) {
    const node = part.clone(false)
    for (const child of part.children) if (child.name !== end) node.add(copy(child))
    return node
  }
  return copy(source)
}

// Capture only the listed children. Their transforms remain relative to
// their common parent. Geometry, maps and materials stay shared.
function selection(...parts) {
  if (!parts.length || parts.some(p=>!p)) return
  const group = new Group()
  for (const part of parts) group.add(part.clone(true))
  return group
}

function armParts(root,add) {
  const wrist = find(root,'link7')
  const hand = find(wrist,'hand')
  const plate = find(root,'Display plinth')
  if (find(hand,'fingerL') && find(hand,'fingerR')) {
    add('hand','Hand and fingers',
      'The two dark pads face each other beneath the white shell. A black lead curves from the hand to the wrist.',
      wrist.clone(true),[1,-.38,-.46],['robot-23','robot-25','robot-26','robot-24','robot-22','robot-19','robot-20'])
  }
  add('finger','Single gripper finger',
    'The metal finger narrows above the dark pad. Turn it around to see the flat contact face on the other side.',
    find(hand,'fingerL')?.clone(true),[1,-.28,.86],['robot-23','robot-26','robot-22','robot-20'])
  add('collar','Brushed wrist collar',
    'Fine lines run around the metal band. Four small fasteners surround the dark fitting beside the X6 mark.',
    section(root,'link7','hand'),[.18,-.16,-1],['robot-06','robot-05','robot-18'])
  add('emblem','Wrist emblem',
    'The small angular figure sits in a pale circle. The dark surround follows the older finish in the university photos.',
    section(root,'link6','link7'),[-.39,.24,1],['robot-07','robot-04','robot-17'])
  add('forearm','Lettered forearm',
    'The raised Franka Emika lettering follows the dark inset. More recent photographs show a different wordmark.',
    section(root,'link5','link6'),[-.20,.23,-1],['robot-08','robot-21','robot-16'])
  add('elbow','Elbow covers',
    'The dark covers wrap around the ends of two pale shells. Look for the fine seams and the row of narrow openings.',
    section(root,'link3','link5'),[.40,.22,-1],['robot-22','robot-21','robot-14','robot-15'])
  add('shoulder','Shoulder shells',
    'Two pale shells meet at a rounded shoulder. The recessed fasteners and seams are estimates from photographs.',
    section(root,'link1','link3'),[.53,.18,-1],['robot-22','robot-09','robot-12','robot-13'])
  add('base','Base and maker mark',
    'The raised lettering follows the curve of the dark band. The small silver label omits individual tracking details.',
    section(root,'link0','link1'),[-.20,.36,-1],['robot-21','robot-22','robot-10','robot-11'])
  add('plinth','Slotted display plate',
    'Eight slots interrupt the brushed surface. This plate belongs to the exhibit and its shape follows the university photos.',
    selection(find(plate,'Slotted aluminium base plate'),find(plate,'Underside of plate'),find(plate,'Display identification')),
    [.36,1,.62],['robot-21','robot-22'])
  add('boot','Ribbed cable sleeve',
    'The black sleeve tapers in steps away from the silver ring. The shape of this fitting is an estimate.',
    find(plate,'Cable boot')?.clone(true),[.48,.29,1],['robot-21','robot-22'])
}

function refrigeratorParts(root,add) {
  const box = find(root,'Closed storage box A1')
  const door = find(root,'Insulated door')
  add('clips','Lidded storage box',
    'Clear ribs project from the corners of this empty box. The A1 label marks a shelf address in the exhibit.',
    box?.clone(true),[.62,.49,1],['cabinets-14'])
  // The cabinet builder combines the blue arches into a single opaque
  // mesh. Keep their true separation across the depth of the box.
  const clips = box?.children.find(o=>o.isMesh && o.name===box.name+' · fittings' && !o.material.transparent)
  add('arches','Blue lid clips',
    'The two arches sit at opposite ends of the same lid. Their spacing here matches the box in the room.',
    selection(clips),[.69,.55,1],['cabinets-14'])
  add('address','Shelf address label',
    'A1 identifies where the box sits in the exhibit. The label gives no information about its contents.',
    selection(box?.children.find(o=>o.geometry?.type==='RoundedBoxGeometry'),find(box,'A1')),
    [.22,.18,1],['cabinets-14'])
  add('pull','Enamel door pull',
    'Two offset brackets leave a gap behind the long grip. The ends of the grip extend past both brackets.',
    find(door,'Enamel pull')?.clone(true),[-.56,.41,-1],['cabinets-04','cabinets-06'])
  add('trim','Display and lock',
    'The square display sits between a round lock and a pale cover. The dashes stand in for an inactive screen.',
    find(door,'Liebherr trim')?.clone(true),[.09,.10,1],['cabinets-03','cabinets-04'])
  add('jamb','Upper maker mark',
    'A second Liebherr wordmark appears on a dark strip above the opening. The closed door hides this strip.',
    find(root,'Upper jamb')?.clone(true),[.25,.17,1],['cabinets-05','cabinets-06'])
  add('door','Glass refrigerator door',
    'A narrow metal border outlines the pane. On the reverse, several pale ridges run around the door seal.',
    door?.clone(true),[-.57,.14,1],['cabinets-04','cabinets-06'])
}

// The letters remain children of Key row. The key faces and the last
// symbol are two batches in their parent's coordinates. Select just
// those batches by their span across the row, leaving the panel intact.
function keyFaces(panel) {
  const row = find(panel,'Key row')
  if (!row) return
  const faces = panel.children.filter(o=>{
    if (!o.isMesh || o.name!==panel.name+' · fittings') return false
    const points = o.geometry.attributes.position
    for (let i=0;i<points.count;i++)
      if (Math.abs(points.getY(i)-row.position.y)>.010) return false
    return true
  })
  if (faces.length===2) return selection(row,...faces)
}

function incubatorParts(root,add) {
  const outer = find(root,'Insulated outer door')
  const inner = find(root,'Glass inner door')
  const panel = find(outer,'Control fascia · display only')
  add('panel','Red corner panel',
    'The triangular panel carries the BINDER mark above a dark display. The screen and keys here are visual details only.',
    panel?.clone(true),[.28,-.16,1],['cabinets-08','cabinets-09'])
  add('keys','Five key faces',
    'White symbols contrast with dark faces. The five keys keep the same spacing as on the red panel.',
    keyFaces(panel),[.18,.27,1],['cabinets-08'])
  add('handle','Outer door pull',
    'The dark grip curves away from the door at its lower end. Its upper edge rolls back toward the panel.',
    find(outer,'Charcoal outer pull')?.clone(true),[1,.17,.43],['cabinets-08','cabinets-11'])
  add('latch','Inner glass latch',
    'The small dark latch sits on the clear inner door. Two round fasteners flank the shorter raised grip.',
    find(inner,'Glass door latch')?.clone(true),[.63,.18,1],['cabinets-09','cabinets-10'])
  add('pane','Inner glass door',
    'The pane has rounded corners, two short hinges and its own narrow latch. The thin tinted edge traces the glass.',
    inner?.clone(true),[.40,.24,1],['cabinets-09','cabinets-10'])
  add('liner','Outer door lining',
    'Five broad raised ribs cross the brushed inner panel. Short slots sit in two rows above the clipped corners.',
    outer?.clone(true),[.42,.25,-1],['cabinets-10','cabinets-09'])
}

export function details(exhibits) {
  const rows = []
  for (const [id,collect] of [['arm',armParts],['fridge',refrigeratorParts],['incubator',incubatorParts]]) {
    const root = exhibits.get(id)?.[0]
    if (!root) continue
    collect(root,(key,title,note,node,view,refs)=>{
      if (!node?.getObjectByProperty('isMesh',true)) return
      node.name = title
      rows.push({id,which:0,key,title,note,node,view,refs})
    })
  }
  return rows
}
