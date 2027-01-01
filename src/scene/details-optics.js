// Take snapshots only where instancing would detach part of an assembly.
// Every mesh keeps the room's geometry and material, including live screens.
const holderName = 'SRM 930  /  anodized holder'
const caseName = 'SRM 930  /  storage tin'
const find = (root, name) => root?.getObjectByName(name)

function carousel(reader) {
  // The number ring and blue grip are siblings in the room. Keep their
  // common frame and omit the two chamber rims and the dark chamber floor.
  // The latter shares its finish with the pedestal and includes a thin seam.
  const chamber = find(reader, 'Open optical chamber')?.clone(true)
  const wheel = find(chamber, 'Eight-position carousel · 840-303400')
  const stem = find(chamber, 'Central pedestal')
  if (!stem || !find(chamber, 'Blue cap') || !find(wheel, 'Numbered inner ring')) return
  for (const part of [...wheel.children]) {
    if (part.geometry?.type === 'TorusGeometry' || part.material === stem.material) part.removeFromParent()
  }
  return chamber
}

function bareStand(dock) {
  if (!find(dock, 'Single carrier recess')) return
  const stand = dock.clone(false)
  for (const part of dock.children) {
    if (part.name !== caseName && !part.userData.shadowCard) stand.add(part.clone(true))
  }
  return stand
}

export function details(exhibits) {
  const rows = []
  function add(id, key, title, note, node, view) {
    if (node) rows.push({ id, which: 0, key, title, note, node, view })
  }

  const reader = exhibits.get('reader')?.[0]
  add('reader', 'g5', 'GENESYS G5 reader',
    'A spectrophotometer measures how much light passes through an object. The display here repeats historical NIST readings.',
    find(reader, 'Visible spectrophotometer')?.clone(true), [.39, .55, 1])
  add('reader', 'samplewheel', 'Eight-position carousel',
    'Eight openings surround the blue grip. The replay uses the grip as a seat for the oversized carrier.',
    carousel(reader), [.27, .88, 1])
  add('reader', 'console', 'Replay display',
    'Each bar or row represents a wavelength. The percentage tells you how much light passed through the glass at that wavelength.',
    find(reader, 'Replay terminal')?.clone(true), [-.22, .62, 1])

  const rack = exhibits.get('rack')?.[0]
  const dock = find(rack, 'Reference dock')
  const tin = find(dock, caseName)
  const reference = tin?.children.find(part => part.name === holderName && find(part, 'R'))
  add('rack', 'case', 'Filter case and lid',
    'Four places hold three filters and one empty reference holder. The vacant place belongs to the filter shown in the carrier.',
    tin?.clone(true), [.18, .99, 1])
  add('rack', 'holder', 'Empty reference holder',
    'The R marks a holder with no glass, a reference for comparison. The dark panels are protective covers.',
    reference?.clone(true), [.42, .94, 1])
  add('rack', 'stand', 'Carrier stand',
    'The circular pad marks where the carrier rests. Moneta adds this raised stand to make the handoff visible.',
    bareStand(dock), [.47, .58, 1])
  add('rack', 'maul', '1974 reference sheet',
    'The columns show how much light passed through each filter in 1974. Each row gives a wavelength in nanometres.',
    find(rack, 'MAULflexx A4 clipboard'), [.025, 1, .19])
  add('rack', 'jotter', 'Parker Jotter pen',
    'Look for the arrowhead and the short ridges on the clip. The model estimates the pen’s length from a photograph.',
    find(rack, 'Retractable pen'), [.14, 1, .22])

  const filter = exhibits.get('filter')?.[0]
  add('filter', 'holder', 'Glass filter holder',
    'The 12.7 mm frame surrounds a long window of dark glass. The larger blue sleeve belongs to the replay.',
    find(filter, holderName), [.25, .16, 1])

  const water = exhibits.get('water')?.[0]
  add('water', 'dr6000', 'Hach DR6000 reader',
    'The silver grip spans the front of the grey cover. This instrument stays idle while the separate tablet shows a calculation.',
    find(water, 'Hach DR6000'), [.49, .69, 1])
  add('water', 'chart', 'Water absorption chart',
    'The tablet illustrates how much light remains after travelling through pure water. The calculation leaves out scattering.',
    find(water, 'iPad A16'), [.09, .11, 1])
  add('water', 'r1', 'Folding tablet stand',
    'Two hinges connect the broad base to the tablet support. The curved rests have soft strips where they touch the tablet.',
    find(water, 'R1 display stand'), [.91, .56, 1])
  return rows
}
