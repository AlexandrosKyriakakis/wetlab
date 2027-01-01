import {Group} from 'three'

// These objects are selected before the room batches repeated meshes.
// Static copies keep the original geometry and materials. The moving blind
// and door already have their own boundaries in the scene.
const find=(parent,name)=>parent?.getObjectByName(name)
const copy=(parent,name)=>find(parent,name)?.clone(true)

function assembly(name,members){
  if(!members?.length)return
  const root=new Group()
  root.name=name
  for(const node of members)root.add(node.clone(true))
  return root
}

function tileField(ceiling){
  // The acoustic panels are already one mesh. Keep their genuine colours
  // and gaps and pair them with the runners in the same coordinate system.
  const sheet=find(ceiling,'Acoustic ceiling tiles • 600 mm grid')
  if(!sheet)return
  return assembly('Ceiling tile grid',[sheet,...ceiling.children.filter(n=>n.name==='Grid runner')])
}

function sidelight(partition){
  // The frame, seals and sill are direct siblings of the glass. Pick just
  // the trim surrounding the first pane, excluding the plaster and doorway.
  const pane=partition?.children.find(n=>n.name==='Glazing')
  const width=pane?.geometry?.parameters?.width
  if(!width)return
  const trim=partition.children.filter(n=>n.isMesh&&n.geometry.type==='BoxGeometry'&&
    !n.material.vertexColors&&Math.abs(n.position.z-pane.position.z)<.001&&
    Math.abs(n.position.x-pane.position.x)<width/2+.03)
  if(trim.length)return assembly('Interior window',[pane,...trim])
}

export function details(exhibits){
  const rows=[]
  const room=exhibits.get('room')?.[0]
  const ceiling=find(room,'Suspended ceiling')
  const reveal=find(room,'Deep window recess')
  const partition=exhibits.get('partition')?.[0]
  const rail=find(partition,'Utility rail')
  // The short return beneath the end wall shows the curved profile at a
  // useful size. Its dimensions and end faces come straight from the room.
  const upstand=partition?.children.find(n=>n.name==='Vinyl upstand'&&
    n.children.some(m=>m.geometry?.type==='BoxGeometry'&&m.scale.x<.2))
  const add=(id,key,title,node,view,note,refs)=>{
    if(!node?.getObjectByProperty('isMesh',true))return
    const row={id,which:0,key,title,node,view,note}
    if(refs)row.refs=refs
    rows.push(row)
  }

  // The indicator appears on panels in the last row, near the entrance.
  const lights=ceiling?.children.filter(n=>n.name==='Recessed panel • 595 mm')
  const panel=lights?.find(n=>n.position.z>3)??lights?.[0]
  add('room','light','Recessed ceiling light',panel?.clone(true),[.25,-1,.54],
    'Two slender strips cross the luminous square. Its 595 mm housing fits inside one 600 mm ceiling bay.',['rooms-07','rooms-15','rooms-17'])
  add('room','tiles','Ceiling tiles and rails',tileField(ceiling),[.08,-1,.67],
    'The narrow rails divide the ceiling into 600 mm squares. The gaps show where lights, vents and boxed sections interrupt the tiles.')
  add('room','diffuser','Swirl diffuser',copy(ceiling,'Swirl diffuser'),[0,-1,.07],
    'Count the 24 dark vanes around the central cap. Only the visible face is modeled.')
  add('room','grille','Perforated ceiling grille',copy(ceiling,'Vent grille'),[0,-1,.12],
    'Zoom in to see staggered rows of dots. A surface pattern represents the small openings in the metal face.')
  add('room','detector','Round ceiling detector',copy(ceiling,'Ceiling detector'),[.65,-.71,1],
    'A ring of short ribs surrounds the dark band. The campus photo shows the stepped shape but gives no model number.',['rooms-17'])
  add('room','sensor','Square ceiling fitting',copy(ceiling,'Occupancy sensor'),[-.42,-.8,1],
    'The small dome projects below a square mounting plate. Its shape and size are estimates from a campus photo.',['rooms-17'])

  add('room','blind','Venetian blind',find(reveal,'Venetian blind'),[.37,-.28,1],
    'The model has 63 curved slats on four sets of cords. They stack above the lower rail when the blind is raised.')
  add('room','window','Exterior window frame',copy(reveal,'Window frame'),[.42,.21,1],
    'A dark crossbar divides the glass. The plan suggests the width of the opening and a campus photo guides the height.',['rooms-17','rooms-15','rooms-03'])
  add('room','switch','Wall dial and switch',copy(room,'Wall fittings'),[.4,.15,1],
    'A pale dial sits above a rocker switch beside the door. The photograph leaves their functions unclear.',['rooms-16','rooms-04'])
  add('room','floor','Vinyl floor and slab',copy(room,'Continuous floor • 55.74 m² gross'),[.1,1,.75],
    'The notch follows the letting plan. The 105 mm depth includes the slab beneath the thin vinyl finish.',['materials-16','rooms-05','rooms-14'])

  add('partition','door','Glazed interior door',find(partition,'Hinged study door'),[.39,.14,-1],
    'Look for the timber trim around the pane and the metal kick plate below. The lever on the reverse is an estimate.')
  add('partition','sidelight','Interior window',sidelight(partition),[.54,.21,1],
    'The narrow pane sits beside the door. Dark seals surround the glass and a pale sill projects beyond the frame.',['rooms-04','rooms-02'])
  add('partition','trunking','Service channel',rail?.clone(true),[.37,.32,1],
    'Two pairs of sockets project from the central strip. A catalog profile sets the depth of the rounded channel.')
  add('partition','power','Double socket plate',copy(rail,'Double outlet'),[.29,.21,1],
    'The plate has two switches and two sets of rectangular openings. The catalog example sets the scale.')
  add('partition','floor','Curved floor edge',upstand?.clone(true),[1,.49,.79],
    'The vinyl curves up at the base of the wall. The height and rounded corner are estimates.',['rooms-04','rooms-05','materials-16'])
  return rows
}
