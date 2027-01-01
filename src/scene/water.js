import * as THREE from 'three'
import { group, mat, box, cyl, shadow } from './kit.js'
import { iPadA16 } from './office.js'
import { dr6000 } from './dr6000.js'
import { drawHalfLight } from './depth-screen.js'
import water from '../../references/water/absorption.json' with { type: 'json' }

// The calculation is drawn on a separate teaching tablet. The closed
// spectrophotometer beside it is a passive exhibit with a dark screen.
// No hardware input, scattering or reflections enter this prediction.
const { rows } = water
const remaining = (coefficient, length) => 100 * Math.exp(-coefficient * length)
const channels = [450, 550, 650].map(nm => rows.find(([w]) => w === nm))
const steps = ['Request', 'Pure water', 'Path length', 'Spectral sweep', 'Compare', 'Result']

// Illustrative display colours. A monitor cannot reproduce spectral light.
const ramp = [
  [400, '#994bff'], [440, '#4d60ff'], [470, '#278cff'], [495, '#16def1'],
  [530, '#42ed8c'], [555, '#a0eb57'], [580, '#ffd638'], [605, '#ff8527'],
  [640, '#ff4942'], [700, '#db2551']
]
function tint(nm) {
  const idx = Math.max(1, ramp.findIndex(([w]) => w >= nm))
  const [a, c] = ramp[idx - 1], [b, d] = ramp[idx]
  return new THREE.Color(c).lerp(new THREE.Color(d), (nm - a) / (b - a))
}
const palette = rows.map(([nm]) => tint(nm))
// The R1 is posed under the tablet, so the two hinges sit at different
// angles. The manufacturer gives an overall size but no unfolded drawing.
// The hinge radii, slots, plates and pads follow photos water-10 and -11.
function stand(cradle, mount) {
  const parent=group(cradle,'R1 display stand')
  parent.userData.layer=parent.name
  const aluminum=mat(0x91959e,.32,.72)
  const silver=mat(0xd0d5df,.22,.85)
  const rubber=mat(0x252931,.71)
  const gap=mat(0x171b23,.36,.19)
  function flat(parent,name,shape,finish,thickness,x,y,z) {
    const geometry=new THREE.ExtrudeGeometry(shape,{
      depth:thickness-.00034,bevelEnabled:true,bevelThickness:.00017,bevelSize:.00017,
      bevelSegments:2,curveSegments:name.includes("rest")||name.includes("grip")?23:5,
    })
    geometry.translate(0,0,-.5*(thickness-.00034))
    const part=new THREE.Mesh(geometry,finish)
    part.castShadow=part.receiveShadow=true
    part.name=name
    part.position.set(x,y,z)
    parent.add(part)
    return part
  }
  function roundPlate(w,h,r) {
    const a=w/2-.00017,b=h/2-.00017,s=new THREE.Shape()
    s.moveTo(-a+r,-b)
    s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r)
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b)
    s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r)
    s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
    return s
  }
  const base=flat(parent,'R1 base',roundPlate(.1143,.121,.011),aluminum,.0029,0,.00235,-.0079)
  base.rotation.x=-Math.PI*.5
  const pad=flat(parent,'Base pad',roundPlate(.108,.113,.010),rubber,.001,0,.00050,-.0079)
  pad.rotation.x=base.rotation.x
  shadow(cradle,0,0,-.013,.219,.206,.47)
  shadow(cradle,0,0,-.0079,.142,.159,.59)
  box(parent,aluminum,.031,.003,.022,0,.005,-.069,.00145)
  const bottom=new THREE.Vector3(0,.0145,-.073)
  mount.updateMatrix()
  const top=new THREE.Vector3(0,-.0074,-.0167).applyMatrix4(mount.matrix)
  function hinge(point,radius,label) {
    const hinge=group(parent,label,...point.toArray())
    const band=(m,rad,len,x)=>{
      const part=cyl(hinge,m,rad,len,x,0,0,40)
      part.rotation.z=Math.PI*.5
    }
    band(gap,radius*.98,.088,0)
    band(aluminum,radius,.032,0)
    for(const sign of [-1,1]) {
      band(aluminum,radius,.0264,sign*.02965)
      band(gap,radius*.96,.0016,sign*.04342)
      band(silver,radius*.85,.0014,sign*.0445)
    }
  }
  hinge(bottom,.01435,'Base hinge')
  hinge(top,.0101,'Cradle hinge')

  const arm=new THREE.Shape()
  const h=top.distanceTo(bottom)
  arm.moveTo(-.043,0)
  arm.lineTo(-.0164,0);arm.lineTo(-.0164,.023)
  arm.quadraticCurveTo(-.0164,.025,-.0144,.025)
  arm.lineTo(.0144,.025);arm.quadraticCurveTo(.0164,.025,.0164,.023)
  arm.lineTo(.0164,0);arm.lineTo(.043,0)
  arm.lineTo(.043,h);arm.lineTo(.0164,h);arm.lineTo(.0164,h-.040)
  arm.quadraticCurveTo(.0164,h-.042,.0144,h-.042)
  arm.lineTo(-.0144,h-.042);arm.quadraticCurveTo(-.0164,h-.042,-.0164,h-.040)
  arm.lineTo(-.0164,h);arm.lineTo(-.043,h);arm.closePath()
  const back=flat(parent,'Folding rear plate',arm,aluminum,.003,...bottom.toArray())
  back.rotation.x=Math.atan2(top.z-bottom.z,top.y-bottom.y)

  const tray=group(parent,'Tablet support',...mount.position.toArray())
  tray.rotation.copy(mount.rotation)
  flat(tray,'Support face',roundPlate(.0855,.061,.005),aluminum,.0025,0,-.0465,-.0067)
  const link=box(tray,aluminum,.031,.016,.0024,0,-.013,-.0095,.0011)
  link.rotation.x=-.58
  flat(tray,'Rubber contact sheet',roundPlate(.080,.055,.0035),rubber,.002,0,-.046,-.0045)
  for(const sign of [-1,1]){
    const x=sign*.0304
    box(tray,silver,.003,.044,.0004,x,-.046,-.00372)
    box(tray,silver,.022,.003,.0004,x*.69,-.067,-.00372)
    // The tablet rests between an aluminium curl and a resilient inner strip.
    function rest(m,r,thickness,w,label) {
      const curve=new THREE.Shape()
      curve.absarc(0,0,r,Math.PI,Math.PI*2,false)
      curve.lineTo(r-thickness,0)
      curve.absarc(0,0,r-thickness,Math.PI*2,Math.PI,true)
      curve.closePath()
      const tab=flat(tray,label,curve,m,w,x,-.0815,.0014)
      tab.rotation.y=-Math.PI*.5
    }
    box(tray,aluminum,.024,.009,.0023,x,-.0774,-.0078,.0011)
    rest(aluminum,.01055,.0022,.024,'Curved metal rest')
    rest(rubber,.0086,.00085,.0234,'Soft grip insert')
  }
}

function tablet(root) {
  const cradle=group(root,'Water study tablet',.269,0,.104,-.17)
  const mount=group(cradle,'Tablet holder',0,.144,0)
  mount.rotation.x=-.475
  stand(cradle,mount)
  const {body,panel}=iPadA16(mount,1200,834)
  body.position.y+=.0025 // Clear the curved pads of the folding stand.
  const screen=group(body,'Interactive screen')
  panel.m.removeFromParent()
  panel.m.geometry.dispose()
  panel.m.material.dispose()
  return createPanel(screen,panel)
}

function createPanel(parent,panel) {
  const {g,texture:image}=panel
  const canvas=image.image
  image.name = 'Pure water • absorption display'
  image.colorSpace = THREE.SRGBColorSpace
  image.anisotropy = 4
  const pixels = .227 / 1200
  const screen = new THREE.MeshBasicMaterial({
    map: image, toneMapped: false,
    // Keep the 0.03 mm gap above the iPad glass visible from across the room.
    polygonOffset: true, polygonOffsetFactor: -.25, polygonOffsetUnits: -2
  })
  // Each anchor is the corresponding piece of the live screen, with one
  // shared canvas. The three top strips show the optical path illustration.
  function patch(name, start, top, w, h, rounded = 0) {
    const x = start - 600, y = 417 - top, r = Math.abs(rounded)
    const shape = new THREE.Shape()
    const a = rounded > 0 ? r : 0, b = rounded < 0 ? r : 0
    shape.moveTo(x + a, y)
    shape.lineTo(x + w - a, y)
    if(a)shape.quadraticCurveTo(x + w, y, x + w, y - a)
    shape.lineTo(x + w, y - h + b)
    if(b)shape.quadraticCurveTo(x + w, y - h, x + w - b, y - h)
    shape.lineTo(x + b, y - h)
    if(b)shape.quadraticCurveTo(x, y - h, x, y - h + b)
    shape.lineTo(x, y - a)
    if(a)shape.quadraticCurveTo(x, y, x + a, y)
    const geo = new THREE.ShapeGeometry(shape, 8)
    const {position,uv} = geo.attributes
    for (let i=0; i<uv.count; i++) uv.setXY(i,.5 + position.getX(i)/1200,.5 + position.getY(i)/834)
    geo.scale(pixels,pixels,1)
    const plate = new THREE.Mesh(geo,screen)
    plate.position.z = .00353
    plate.name = name
    if(top > 0)plate.userData.actionIndex = top===80 ? 0 : 1
    parent.add(plate)
  }
  patch('Water model title',0,0,1200,80,26)
  patch('Illumination head',0,80,182,214)
  patch('Water surface',182,80,836,214)
  patch('Receiver head',1018,80,182,214)
  patch('Light remaining • calculated spectrum',0,294,1200,540,-26)
  const white = '#f3ffff', dim = '#acc4cf', green = '#67f4d0'
  const write = (value, x, y, size, colour = white, weight = 500, align = 'left') => {
    g.textAlign = align
    g.fillStyle = colour
    g.font = weight + ' ' + size + 'px Arial, sans-serif'
    g.fillText(value, x, y)
  }
  const lines = (c, x, y, w, h = 2) => {
    g.fillStyle = c
    g.fillRect(x, y, w, h)
  }
  const band = g.createLinearGradient(544, 0, 1150, 0)
  for (const [nm, rgb] of ramp) band.addColorStop((nm - 400) / 300, rgb)
  const area = g.createLinearGradient(0, 172, 0, 428)
  area.addColorStop(0, '#67f4d03a')
  area.addColorStop(1, '#67f4d000')
  function trace(x, y, w, h, length) {
    g.beginPath()
    for (const [nm, a] of rows) {
      const px = x + w * (nm - 400) / 300
      const py = y + h * (1 - remaining(a, length) / 100)
      if (nm === 400) g.moveTo(px, py)
      else g.lineTo(px, py)
    }
    g.lineWidth = 6
    g.strokeStyle = green
    g.lineJoin = 'round'
    g.stroke()
    g.lineTo(x + w, y + h)
    g.lineTo(x, y + h)
    g.closePath()
    g.fillStyle = area
    g.fill()
  }
  function spectrum(length, wave, percent, color) {
    const x = 544, y = 172, w = 606, h = 256
    write('Transmission (%)', x, y - 45, 33, dim)
    for (const t of [0, .5, 1]) {
      lines('#32495a', x, y + h * t, w)
      write((1 - t) * 100, x - 19, y + h * t + 10, 29, dim, 500, 'right')
    }
    trace(x, y, w, h, length)
    const mx = x + w * (wave - 400) / 300, my = y + h * (1 - percent / 100)
    lines(color, mx - 2, my, 4, y + h - my + 16)
    g.fillStyle = color
    g.beginPath()
    g.arc(mx, my, 14, 0, Math.PI * 2)
    g.fill()
    g.lineWidth = 5
    g.strokeStyle = white
    g.stroke()
    lines(band, x, 440, w, 9)
    write('400', x, 487, 29, dim)
    write('550', x + w / 2, 487, 29, dim, 500, 'center')
    write('700 nm', x + w, 487, 29, dim, 500, 'right')
  }
  function comparison(length) {
    write('Three wavelengths', 491, 132, 33, dim)
    for (const [i, [nm, a]] of channels.entries()) {
      const color = palette[(nm - 400) / 5].getStyle()
      const v = remaining(a, length)
      const y = 201 + i * 108
      write(nm + ' nm', 491, y, 35, white)
      write(v.toFixed(2) + '%', 1150, y, 39, white, 600, 'right')
      lines('#293f50', 491, y + 20, 659, 19)
      lines(color, 491, y + 20, 659 * v / 100, 19)
    }
  }
  // The drawing keeps a constant width. Its luminous band falls off according
  // to the same exponential as the graph. Colours are illustrative.
  function beam(colour, depth, show, caption) {
    const ink='#192e3c'
    const panel=(x,y,w,h,r,c)=>{
      g.fillStyle=c
      g.beginPath()
      g.roundRect(x,y,w,h,r)
      g.fill()
    }
    const glass=g.createLinearGradient(0,122,0,213)
    glass.addColorStop(0,'#487889')
    glass.addColorStop(.24,'#1b4755')
    glass.addColorStop(.55,'#163447')
    glass.addColorStop(.91,'#264e63')
    glass.addColorStop(1,'#47677a')
    panel(172,123,852,88,7,glass)
    lines('#80b0c1',185,131,831,3)
    lines('#49778c',185,202,831,3)
    if(show && depth === null) {
      // Identify the selected colour without predicting an untested result.
      for (let i=0; i<10; i++) lines(colour.getStyle(),205+82*i,161,45,12)
    } else if(show) {
      const beam=g.createLinearGradient(179,0,1021,0)
      for(let i=0; i<=24; i++)beam.addColorStop(i/24,colour.clone().multiplyScalar(Math.exp(-i*depth/24)).getStyle())
      g.globalAlpha=.22
      lines(beam,179,142,842,50)
      g.globalAlpha=1
      lines(beam,179,157,842,20)
    }
    for (const sign of [-1,1]) {
      const center=600+sign*495
      panel(center-62,112,124,111,12,ink)
      panel(center-59,115,118,105,10,'#2c495b')
      lines('#9fb6bf',center-sign*66-11,120,22,94)
      lines('#668999',center-sign*66-8,120,6,94)
      g.strokeStyle='#d2e7ee'
      g.lineWidth=5
      g.lineCap='round'
      for (let i=-1; i<=1; i++) {
        g.beginPath()
        g.moveTo(center+sign*28,167+i*8)
        g.lineTo(center-sign*28,167+i*29)
        g.stroke()
      }
    }
    write('Source',105,266,31,dim,600,'center')
    write('Detector',1095,266,31,dim,600,'center')
    if(caption) write(caption,600,270,43,white,600,'center')
    else write('Illustrated path',600,266,31,dim,500,'center')
    lines('#334956',42,303,1108)
  }
  return function draw({ wave, length, percent, colour, step, compare, active, showRay, depth, search }) {
    const color = colour.getStyle()
    lines('#0a1922', 0, 0, canvas.width, canvas.height)
    lines('#17323e', 0, 0, 1200, 80)
    lines(green, 42, 26, 19, 23)
    if (search) {
      drawHalfLight({ g, write, lines, beam }, search, { step, colour, showRay, compare })
      image.needsUpdate = true
      return
    }
    write('MONETA    /    PURE WATER', 82, 52, 35, white, 700)
    write(active ? steps[step] : 'Preview', 1150, 50, 35, green, 600, 'right')
    beam(colour,depth,showRay)
    g.save()
    g.translate(0,234)
    write('Light remaining', 42, 144, 37, dim)
    write(percent.toFixed(2) + '%', 38, 246, 93, white, 600)
    lines(color, 46, 289, 22, 42)
    write(wave + ' nm', 85, 332, 61, white, 600)
    write('Modeled path', 42, 412, 34, dim)
    write(length.toFixed(2) + ' m', 42, 480, 59, white, 600)
    lines('#334956', 441, 111, 2, 376)
    if (compare) comparison(length)
    else spectrum(length, wave, percent, color)
    lines('#334956', 42, 518, 1108)
    write('Model   ·   Absorption only', 42, 570, 32, green, 600)
    write('Pope & Fry  /  NASA', 1150, 570, 32, dim, 500, 'right')
    g.restore()
    image.needsUpdate = true
  }
}

export async function build(ctx) {
  const root = group(ctx.scene, 'Hach DR6000 • water and light model', -2.49, .90, -.87, Math.PI / 2)
  ctx.exhibit('water', root)
  dr6000(root)
  const draw = tablet(root)
  let showRay = true, previous = '', previousStep, comparison = false
  ctx.action('water', 'Hide illustrated beam', () => {
    showRay = !showRay
    return showRay ? 'Hide illustrated beam' : 'Show illustrated beam'
  })
  ctx.action('water', 'Switch chart', () => {
    comparison = !comparison
  })
  function update(_dt, sim) {
    const active = sim.mode === 'water'
    const step = active ? sim.step : 0
    const search = active && sim.depth
    const length = active && Number.isFinite(sim.length) ? sim.length : 1
    const nm = active && Number.isFinite(sim.wave) ? sim.wave : 450
    const idx = THREE.MathUtils.clamp(Math.round((nm - 400) / 5), 0, rows.length - 1)
    const [wave, coefficient] = rows[idx]
    const percent = active && nm === wave && Number.isFinite(sim.percent)
      ? sim.percent : remaining(coefficient, length)
    // At the comparison and report breaks, cue the appropriate chart. A
    // visitor can always flip it back, including while playback is paused.
    const phase = search ? 'depth-' + step : active ? step : -1
    if (phase !== previousStep) comparison = active && step === 4
    previousStep = phase
    const compare = comparison
    // The first observation has the same wavelength and distance as its
    // waiting state. Include the revealed trace in the redraw decision.
    const cursor = search ? [search.trace.length, search.status, search.lo, search.hi, search.next, search.continuous].join(':') : ''
    const key = [active, step, wave, length, percent, compare, showRay, cursor].join('/')
    if (previous === key) return
    previous = key
    const colour = palette[idx]
    draw({ wave, length, percent, colour, step, compare, active, showRay, depth: coefficient * length, search })
  }
  update(0, {})
  ctx.update(update)
}
