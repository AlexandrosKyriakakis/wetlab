import {leadScreen, screenIndex} from './row.js'

/**
 * A single eye looking through physical rectangles. Units are millimetres
 * in eye space, +X right, +Y up, -Z forward. The lead camera supplies the pose
 * in the room. Normalize each panel's height to its active pixel aspect.
 */
// U2723QE active area at 0.1554 mm pitch. The notebook viewport begins
// below the 32-point camera strip, leaving 1085 of 1117 logical rows.
const W = 596.736, H = 335.664
export const centerHeight = H
const notebookW = 344.24, notebookH = notebookW * 1085 / 1728
const rad = Math.PI / 180

export const defaults = Object.freeze({
  distance: 525, fold: 45, gap: 0, tilt: 22, drop: 0, shift: 0, rise: 0, advance: 0
})

// Symmetric midpoint of two estimates from the Dell picture edges.
// Eye distance, the clear gap under the centre panel and the fully open
// notebook posture are deliberately adjustable starting points.
export const deskLayout = Object.freeze({
  distance:550, fold:37, rightFold:37, linked:true, gap:12, tilt:45, drop:10, shift:0, rise:0, advance:0
})

// Model the front active edges, not the outer shell or the stands. At the
// fitted turn the horizontal eye ray through each side panel's midpoint
// is perpendicular to it, so D sin(t) - (W/2 + gap) cos(t) = W/2.
export function deskMeasurements({distance,fold,rightFold=fold,gap=0}){
  if(!(distance>0)||![distance,fold,rightFold,gap].every(Number.isFinite)||gap<0)
    throw new RangeError('Check the viewing distance, side angles and gap.')
  const a=W/2+gap
  const turn=(Math.atan2(a,distance)+Math.asin((W/2)/Math.hypot(distance,a)))/rad
  return {
    turn, width:2*a+W*(Math.cos(fold*rad)+Math.cos(rightFold*rad)),
    left:W*Math.sin(fold*rad),right:W*Math.sin(rightFold*rad)
  }
}

function layout(params, zoom) {
  const {
    distance = defaults.distance, fold = defaults.fold, rightFold = fold, gap = defaults.gap,
    tilt = defaults.tilt, drop = defaults.drop, shift = defaults.shift,
    rise = defaults.rise, advance = defaults.advance
  } = params
  const depth = distance * zoom
  const notebookDepth = (distance - advance) * zoom
  if (![distance, fold, rightFold, gap, tilt, drop, shift, rise, advance, zoom, depth, notebookDepth].every(Number.isFinite) ||
      distance <= 0 || zoom <= 0 || depth <= 0 || notebookDepth <= 0) {
    throw new RangeError('Panel dimensions and angles must be finite, with positive viewing distance and zoom.')
  }
  if (Math.abs(rise) > 150 || advance < -100 || advance > 250) {
    throw new RangeError('Eye rise must be within ±150 mm and notebook advance between −100 and 250 mm.')
  }
  // Raising the eye moves all four rectangles down in eye space.
  // Browser windows share a single flat plane. The lead window supplies
  // the aspect, so moving or maximizing a peer cannot break a shared seam.
  if (params.screens) {
    const {screens, aspect} = params
    if (!Number.isSafeInteger(screens) || screens < 2 || !Number.isFinite(aspect) || aspect <= 0)
      throw new RangeError('Expected a horizontal row and a positive aspect ratio.')
    return {depth, screens, width:H*aspect}
  }
  return { depth, notebookDepth, leftEdge: W/2 + gap, topEdge: H/2 + rise + drop,
    fold: fold*rad, rightFold:rightFold*rad, tilt: tilt*rad, shift, rise }
}

const neutral = Object.freeze({x:0,y:0,z:0})

function eyeOffset(eye) {
  if (eye == null) return neutral
  const {x=0,y=0,z=0} = eye
  if (![x,y,z].every(Number.isFinite)) throw new RangeError('Eye displacement must be finite.')
  return {x,y,z}
}

// Project the fixed screen into its own local basis relative to the moving
// eye. Zoom has already moved the screens. It never scales eye displacement.
function panel(role, geometry, {x,y,z}) {
  const {depth, notebookDepth, leftEdge, topEdge, fold, rightFold, tilt, shift, rise} = geometry
  if (geometry.screens) {
    const {screens,width} = geometry
    const index = screenIndex(role,screens)
    if (!index) throw new RangeError('Unknown display role: ' + role)
    return {width, height:H, normalDepth:depth+z, cx:(index-leadScreen(screens))*width-x, cy:-y, yaw:0, pitch:0}
  }
  let width = W, height = H, normalDepth = depth+z
  let cx = -x, cy = -rise-y, yaw = 0, pitch = 0

  if (role === 'left' || role === 'right') {
    const side = role === 'right' ? 1 : -1
    const turn = side>0 ? rightFold : fold
    const c = Math.cos(turn), s = Math.sin(turn)
    const edge = leftEdge - side*x
    normalDepth = (depth+z)*c + edge*s
    cx = side * (edge*c - (depth+z)*s + W/2)
    yaw = -side*turn
  } else if (role === 'below') {
    const c = Math.cos(tilt), s = Math.sin(tilt)
    width = notebookW
    height = notebookH
    normalDepth = (notebookDepth+z)*c + (topEdge+y)*s
    cx = shift-x
    cy = (notebookDepth+z)*s - (topEdge+y)*c - height/2
    pitch = -tilt
  } else if (role !== 'center') {
    throw new RangeError('Unknown display role: ' + role)
  }
  return {width,height,normalDepth,cx,cy,yaw,pitch}
}

/**
 * Optional shared limit for a moving eye. Clip each coordinate in mm, then
 * shorten the displacement along its direction if it approaches any panel.
 * Signed plane distance varies linearly with that displacement. Applying a
 * single scale keeps all four views at one eye, even near a tilted screen.
 */
export function clampEye(eye, params = defaults, zoom = 1) {
  const geometry = layout(params,zoom)
  const {x,y,z} = eyeOffset(eye)
  const clip = (v,limit)=>Math.max(-limit,Math.min(limit,v))
  const bounded = {x:clip(x,140),y:clip(y,110),z:clip(z,100)}
  let scale = 1
  // Every panel in a row has the same depth.
  for (const role of geometry.screens ? ['center'] : ['left','center','right','below']) {
    const start = panel(role,geometry,neutral).normalDepth
    const end = panel(role,geometry,bounded).normalDepth
    if (!(start>0)) throw new RangeError('The neutral eye must lie in front of every panel.')
    const margin = Math.min(10, start/2)
    if (end < margin) scale = Math.min(scale, (start-margin)/(start-end))
  }
  return {x:bounded.x*scale,y:bounded.y*scale,z:bounded.z*scale}
}

/**
 * Apply one panel to a PerspectiveCamera initialized with the neutral pose.
 * Restore that pose before projecting another panel or frame. Optional eye
 * displacement is in neutral axes, mm right/up/back toward the viewer.
 */
export function project(camera, role, params = defaults, zoom = 1, eye = neutral) {
  const offset = eyeOffset(eye)
  const {width,height,normalDepth,cx,cy,yaw,pitch} = panel(role,layout(params,zoom),offset)
  if (!(normalDepth > 0)) throw new RangeError('The eye must lie in front of the panel.')

  // Translate in the neutral camera frame before applying the panel turn.
  if (offset.x) camera.translateX(offset.x/1000)
  if (offset.y) camera.translateY(offset.y/1000)
  if (offset.z) camera.translateZ(offset.z/1000)
  // Local rotations compose after the lead's orientation, including roll.
  if (yaw) camera.rotateY(yaw)
  if (pitch) camera.rotateX(pitch)
  camera.fov = 2 * Math.atan2(height/2, normalDepth) / rad
  camera.zoom = 1
  camera.filmOffset = 0
  // Three's view offsets are in arbitrary film-plane units, +Y downward.
  // Using the panel's own width and height retains its complete rectangle
  // and lets future updateProjectionMatrix() calls rebuild the exact frustum.
  camera.setViewOffset(width, height, cx, -cy, width, height)
  if (!camera.matrixAutoUpdate) camera.updateMatrix()
  camera.updateWorldMatrix(true, false)
  return camera
}

/**
 * Outside edge-to-edge angular spans in the lead's XZ and YZ planes, in
 * degrees. Both include bezels. atan2 remains continuous past 180° when the
 * outer panel edges wrap behind the eye. Lateral shift only changes the
 * notebook's horizontal alignment, not its extent in the YZ plane.
 */
export function coverage(params = defaults, zoom = 1) {
  const geometry = layout(params,zoom)
  const {depth, notebookDepth, leftEdge, topEdge, fold, rightFold, tilt, rise} = geometry
  if (geometry.screens) {
    const {screens,width} = geometry
    const left = leadScreen(screens) - .5
    const span = panels => Math.atan2(width*panels,depth)
    return {horizontal:(span(left)+span(screens-left))/rad, vertical:2*Math.atan2(H/2,depth)/rad}
  }
  const span = angle=>Math.atan2(leftEdge + W*Math.cos(angle), depth - W*Math.sin(angle))
  const down = Math.atan2(topEdge + notebookH*Math.cos(tilt), notebookDepth - notebookH*Math.sin(tilt))
  return { horizontal: (span(fold)+span(rightFold))/rad, vertical: (Math.atan2(H/2 - rise, depth) + down)/rad }
}
