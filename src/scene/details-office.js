import {Group} from 'three'

// office.js batches each of these landmarks independently. Keep their live
// roots so that screen textures, glasses hinges and held objects stay in sync.
export function details(exhibits){
  const rows=[]
  function find(id,name){
    const node=exhibits.get(id)?.[0]?.getObjectByName?.(name)
    if(node?.userData?.dynamic && node.visible && node.getObjectByProperty?.('isMesh',true))return node
  }
  function add(id,key,title,node,view,note,refs){
    if(node)rows.push({id,which:0,key,title,node,view,note,refs})
  }

  // Two photos show several adjacent items. Retain the siblings' common
  // coordinates and shared geometry, materials and maps in a detached group.
  function together(name,...pieces){
    if(!pieces.every(p=>p && p.parent===pieces[0].parent))return
    const group=new Group()
    group.name=name
    for(const piece of pieces)group.add(piece.clone(true))
    group.updateMatrixWorld(true)
    return group
  }

  const display=find('desk','24-inch report display')
  const keyboard=find('desk','Wireless keyboard')
  const mouse=find('desk','Wireless mouse')
  add('desk','imac','Review computer',display,[.28,.19,1],
    'The screen tilts above a folded metal stand. Turn the model around to see the cable opening and four narrow ports.',
    ['office-09','office-13','office-14'])
  add('desk','keyboard','Wireless keyboard',keyboard,[.05,1,.28],
    'The rear edge lifts the keys slightly. Look for the Touch ID ring at the top right of the British layout.')
  add('desk','mouse','Wireless mouse',mouse,[.65,.74,.36],
    'A continuous white surface curves over a silver shell. Two parallel black runners sit underneath.')
  add('desk','jotter','Ballpoint pen',find('desk','Retractable pen'),[.54,1,.74],
    'The steel clip tapers to an arrow above the blue barrel. The pen length and clip shape are estimates from the photograph.')
  add('desk','maul','A4 clipboard',find('desk','MAULflexx A4 clipboard'),[.085,1,.23],
    'Two dark grips cap the ends of the spring clip. The model adds the printed sheet over the blue board.')
  add('desk','desktop','Computer and accessories',together('Review station',display,keyboard,mouse),[0,.24,1],
    'The keyboard sits almost exactly in line with the display. The report and the spacing between items are specific to this room.',['office-09'])
  add('desk','power','Double wall socket',find('desk','Double outlet'),[.32,.19,1],
    'The model uses a 146 × 86 mm faceplate with two switches. The brand of the installed sockets is unknown.',['casework-24'])

  add('ppe','howie','Coat and hanger',find('ppe','Hanging coat'),[.2,.12,1],
    'The snaps run to one side of the standing collar. The model adds the wall hooks and estimates how the fabric hangs.')
  // Match the catalogue's open pose without moving the pair on the shelf.
  const unfolded=find('ppe','Protective eyewear')?.clone(true)
  unfolded?.traverse(o=>{if(o.name.startsWith('Temple hinge '))o.rotation.y=0})
  add('ppe','rush','Protective glasses',unfolded,[.45,.16,1],
    'One clear lens curves around the nosepiece. The arms are open here. To fold or unfold them, return to the whole exhibit.')
  add('ppe','dispenser','Glove carton holder',together('Glove carton holder',
    find('ppe','Wall glove dispenser'),find('ppe','Glove carton')),[.4,.48,1],
    'The steel holder sits upright in the photo and sideways in this room. The glove extends beyond the 97 mm deep case.')

  add('terminal','ipad','Silver tablet',find('terminal','iPad A16'),[.32,.18,1],
    'The front camera sits halfway along the long bezel. The wall bracket normally hides the plain rear face of this model.')
  add('chair','seat','Seat and backrest',find('chair','Swivelling seat'),[-.72,.34,-1],
    'A blue shell supports the dark cushion. The raised rail on the back forms an open handgrip.',['office-20','office-21','office-22'])
  add('chair','castor','Twin-wheel castor',find('chair','Twin wheel'),[1,.4,.7],
    'Two wheels flank the central support. Each of the five spokes on the chair base ends in a pair like this.',['office-20'])
  return rows
}
