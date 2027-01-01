import {Group} from 'three'

// Keep the room's geometry and materials. Take a snapshot before instancing
// only for groups whose children could be moved into a larger batch.
function part(root,name){
  const node=root?.getObjectByName(name)
  if(!node?.getObjectByProperty('isMesh',true))return
  return node.userData.dynamic||node.userData.layer?node:node.clone(true)
}

// These pieces share one parent. Copying their local transforms together
// preserves the spacing, including all the instances around the carousel.
function assembly(name,pieces){
  if(!pieces?.length||pieces.some(o=>!o?.isMesh))return
  const node=new Group()
  node.name=name
  for(const piece of pieces)node.add(piece.clone(true))
  return node
}

export function details(exhibits){
  const rows=[]
  const root=id=>exhibits.get(id)?.[0]
  function add(id,key,title,note,source,view,refs){
    const node=typeof source==='string'?part(root(id),source):source
    if(node)rows.push({id,which:0,key,title,note,node,view,refs})
  }

  add('microscope','ds100','Digital microscope camera',
    'The ribbed camera sits above the eyepieces. The sandstone images on the nearby screen come from a separate archive.',
    'Digital Sight 100',[.41,.29,1],['polarizing-03','polarizing-04','polarizing-06'])
  add('microscope','head','Viewing head',
    'Two angled tubes end in soft eyecups. The round fitting on top of the head supports the camera.',
    'Trinocular head',[.71,.67,1],['polarizing-05','polarizing-01'])
  add('microscope','objectives','Five objective lenses',
    'The objective forms the first enlarged image. Five lens barrels share one circular mount, with colored bands near its edge.',
    'Reversed quintuple nosepiece',[.52,-.65,1],['polarizing-05','polarizing-01'])
  add('microscope','stage','Circular stage',
    'This round platform sits beneath the objectives. An angle scale surrounds the clips and central opening.',
    'Graduated circular stage',[.24,1,.45],['polarizing-05','polarizing-01'])
  add('microscope','focus','Focus wheel',
    'Two ribbed wheels share an axis. Focus determines which plane of the image looks sharp.',
    'Concentric focus wheel',[.28,1,.79],['polarizing-01','polarizing-02'])

  add('scope','eyepieces','Paired eyepieces',
    'The two eyepieces face the viewer. The dark housing behind them joins the pair to the top of the microscope.',
    'Folding binocular head',[.76,.46,1],['instruments-12','instruments-05'])
  // The Ei carrier and clip are partly merged into the stand. The individual
  // barrel and the platform each have a complete, independent mesh boundary.
  add('scope','objective','Single objective lens',
    'The yellow band circles one lens barrel. Its 10× mark describes this objective alone, before the eyepiece adds magnification.',
    'Objective barrel',[.28,-.38,1],['instruments-13','instruments-11'])
  add('scope','platform','Rectangular stage',
    'The opening lets light pass up through the flat platform. This view hides the clip and its supports.',
    'Mechanical stage',[.35,1,.73],['instruments-11','instruments-12'])

  add('balance','pan','Weighing pan',
    'This shallow metal disc is 90 mm across. It sits above the floor of the glass enclosure.',
    'Weighing pan',[.37,.63,1],['visuals-03','visuals-04','instruments-01'])
  const sliders=root('balance')?.getObjectByName('Glass sliders')
  const door=sliders?.children.filter(o=>o.position.x>0)
  if(door?.some(o=>o.name==='Curved side handle')&&door.some(o=>o.material?.transparent)){
    add('balance','shield','Glass side door',
      'A curved handle and two small fasteners mark the outside of the pane. The full enclosure shields the pan from moving air.',
      assembly('Right glass door',door),[1,.26,.56],['visuals-03','visuals-04','instruments-01'])
  }
  add('balance','readout','Balance display',
    'The letter g stands for grams. During the water comparison, MODEL and NET identify the calculated mass of water alone.',
    'Sloped keypad',[.18,.16,1],['visuals-02','visuals-03'])
  // This live group is hidden until a density comparison supplies its label.
  add('balance','cell','Water reference cell',
    'The blue cap and metal base frame a fixed 100 mL of water. The calculation excludes the container.',
    'Density reference cell',[.17,.23,1])

  add('centrifuge','faceplate','Front panel',
    'Two blue dials project from the panel below a recessed window. The standby message is a fixed illustration.',
    'Closed faceplate',[.43,.28,1],['instruments-04'])
  add('screen','panel','Monitor housing',
    'The slim frame thickens around the rear mount. With the stand and image hidden, the vents and recessed connectors are easier to see.',
    'P2425H · panel',[.17,-1,-.51],['instruments-16','instruments-14','instruments-15'])
  add('screen','pedestal','Monitor stand',
    'A narrow opening for cables passes through the upright just above the foot. The upright leans slightly away from the screen.',
    'P2425H · pedestal',[.77,.36,1],['instruments-15','instruments-14'])

  const stand=root('carousel')
  const carousel=(title,...names)=>assembly(title,names.map(name=>stand?.getObjectByName(name)))
  add('carousel','research','Blue pipette',
    'The blue cap matches the band on the white handle. The complete exterior is 242 mm long and the dark window is illustrative.',
    carousel('Blue pipette','Research plus · blue shell','Blue shell · lower body'),
    [.04,.17,1],['carousel-05','carousel-06','carousel-01'])
  add('carousel','carousel','Empty stand',
    'The six pipettes are hidden here. Each upper cradle lines up with a lower fork around the central column.',
    carousel('Empty stand','Flared foot','Centre column','Carousel crown','Pipette Holder 2 · cradle','Five matching cradles','Six lower supports'),
    [.52,.45,1],['carousel-02','carousel-04','carousel-03'])

  const rack=root('tubes')
  const grid=['Moulded nylon grid and slotted foot','Column numbers','Row letters']
  add('tubes','tray','Empty tube rack',
    'Two grids sit above a slotted base. Letters mark six rows and numbers mark twelve columns, giving each opening its own address.',
    assembly('Empty tube rack',grid.map(name=>rack?.getObjectByName(name))),
    [-.51,.85,1],['glass-18','glass-06'])
  add('tubes','tube','Glass tube A2',
    'The straight rim and rounded base belong to the same glass wall. This 150 mm tube is the longer of the two sizes in the rack.',
    'Glass tube A2',[.28,.29,1],['glass-17','glass-05'])
  return rows
}
