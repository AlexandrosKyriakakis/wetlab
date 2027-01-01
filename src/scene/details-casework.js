import {Group} from 'three'

// Make a rigid study before the room batches repeated meshes. An array denotes
// siblings. Copying their local transforms together keeps the real clearances,
// including the very small steps between the drain, bowl and work surface.
function sample(source, title) {
  if (!source) return
  let node
  if (Array.isArray(source)) {
    if (!source.length || source.some(x => !x || x.parent !== source[0].parent)) return
    node = new Group()
    node.name = title
    for (const child of source) node.add(child.clone(true))
  } else {
    node = source.clone(true)
  }
  let visible = false
  node.traverseVisible(o => {
    if (o.isMesh && !o.userData.shadowCard) visible = true
  })
  if (!visible) return
  node.updateMatrixWorld(true)
  return node
}

const named = (parent, name) => parent?.getObjectByName(name)
const supportName = 'Powder-coated cantilever'

function furniture(root, id, add) {
  const island = id === 'island'
  const support = named(root, supportName)
  const outlet = named(root, 'Double outlet')
  const channel = named(root, 'Challenger service strip')
  const cabinet = named(root, 'Mobile cabinet')

  add('power', 'Double outlet', outlet, [.12,.09,1],
    'Two switches sit between the sockets on a 146 × 86 mm plate. The small red marks and raised emblems follow the reference photo.',
    ['casework-24','casework-22'])

  if (channel?.parent) {
    // The outlet plates are siblings of the strip, not children of its housing.
    const fittings = channel.parent.children.filter(o => o.name === 'Double outlet' || o.name === 'Wall data outlet')
    add('trunking', 'Wall service channel', [channel, ...fittings], [.38,.28,1],
      'The faceplates sit in a flat band between two angled covers. The model uses a 167 mm tall channel as a comparison.',
      ['casework-22','rooms-04'])
  }
  add('dataoutlet', 'Data outlet', named(root, 'Wall data outlet'), [-.23,.15,1],
    'A campus photo shows a rectangular port beside a blank insert. Its connection is unknown.',
    ['rooms-04'])
  add('shelves', 'Wall shelves', named(root, 'Slotted shelf standards'), [.42,.33,1],
    'Two rows of slots run down each upright. Short brackets project from the uprights to carry the shelves.',
    ['rooms-03','rooms-04'])
  add('spine', 'Island shelves', named(root, 'Island service spine'), [-.56,.37,1],
    'Shelves face both aisles. The uprights carry the shelves above the counter, leaving space below for the work surface.',
    ['rooms-05','rooms-02','casework-01'])
  add('rail', 'Angled socket rail', named(root, 'Angled service channel'), [.35,.2,1],
    'Three pairs of sockets face one aisle from below the shelf. The exact spacing is an estimate.',
    ['casework-12','casework-24'])
  add('cabinet', 'Rolling cupboard', cabinet, [.57,.31,1],
    'The cabinet rolls underneath the bench on four castors. Two doors meet beneath a pair of metal pulls.',
    ['rooms-05','casework-20','casework-04'])
  const wheel = cabinet?.children.find(o => o.name === 'Swivel castor' && o.position.z > 0)
  add('castor', 'Twin-wheel castor', wheel, [1,.43,.85],
    'Two wheels share one swivelling mount. The short ridged tab above them represents a brake.',
    ['casework-20','casework-04'])
  if (!support) return
  add('support', island ? 'Island end support' : 'Bench end support', support, [-1,.17,.4],
    island
      ? 'The upright meets a long foot beneath both sides of the island. A narrow cover hides the center of the post.'
      : 'The rear post and two projecting arms form a C. This shape leaves the front of the bench open.',
    island ? ['rooms-05','rooms-03'] : ['casework-14','rooms-05'])

  // The freestanding camera table is already bare in the normal exhibit.
  if (root.name === 'Freestanding camera table') return
  const frame = root.children.filter(o => o.name === supportName || o.name === 'Window return' || (o.isMesh && !o.name))
  if (frame.some(o => o.isMesh)) {
    add(island ? 'island' : 'romero', 'Worktop and frame', frame, [.58,.56,1],
      island
        ? 'Both sides share a 3.99 m long worktop in the model. The floor plan gives its approximate footprint.'
        : 'A pale surface covers a dark core. The 900 mm work height comes from a catalog option and remains unverified for this room.',
      island ? ['rooms-05','rooms-02','casework-13'] : ['rooms-03','casework-20','casework-14'])
  }
}

function washStation(root, add) {
  const bowl = named(root, '500 × 400 × 250 mm steel bowl')
  const drain = named(root, 'Drain strainer')
  const board = named(root, 'Draining board')
  add('tap', 'Swan-neck tap', named(root, 'White swan-neck tap'), [-1,.32,.59],
    'The white spout curves forward and down over the bowl. A stepped tip narrows the opening above the drain.')
  add('bowl', 'Steel sink bowl', [bowl, drain], [.11,1,.20],
    'Only the inner surface is modeled. The 500 × 400 mm opening measures 508 × 408 mm across the outer edges of the rim.')
  add('dry', 'Drying rack', named(root, 'Drying board and drip tray'), [.60,.30,1],
    'Eighteen pegs tilt upward in three rows. Water can drip from the glassware into the shallow trays below.')
  add('handle', 'Tap handle', named(root, 'Green four-lobe knob'), [.41,.33,1],
    'Four rounded corners give the handle a grip. The letters on the blue center reproduce a detail of the reference fitting.',
    ['casework-17','casework-07'])
  add('drain', 'Drain strainer', drain, [.35,1.49,1],
    'Ten openings surround a central screw. This pattern is an illustration of a strainer, whose job is to catch larger debris.',
    ['casework-02'])
  if (board && bowl && drain) {
    const deck = root.children.filter(o => (o.isMesh && !o.userData.shadowCard) || o === drain)
    add('deck', 'Draining board', deck, [.37,1.12,1],
      'Nine shallow ridges sit beside the bowl. The raised edge and three splash guards separate the sink from the surrounding benches.',
      ['casework-19','rooms-04','casework-18'])
  }
  add('base', 'Sink cupboard', named(root, 'Sink base'), [-.57,.22,1],
    'A wide front panel spans both doors, covering the space occupied by the bowl. A recessed base supports the cupboard.',
    ['rooms-04','casework-02'])
}

export function details(exhibits) {
  const rows = []
  for (const id of ['bench','island','sink']) {
    exhibits.get(id)?.forEach((root, which) => {
      if (!root || root.name.startsWith('Stock cartons')) return
      const add = (key, title, source, view, note, refs) => {
        const node = sample(source, title)
        if (node) rows.push({id, which, key, title, note, node, view, refs})
      }
      if (id === 'sink') washStation(root, add)
      else furniture(root, id, add)
    })
  }
  return rows
}
