// The iPad is a view of the current trace. Only the rows already revealed
// by the playback may become points, bounds or readings on this display.
import { depthSteps } from '../depth.js'
const white = '#f3ffff', dim = '#b7cfd9', mint = '#67f4d0', amber = '#ffd18a'
const metres = d => d.toFixed(1) + ' m'
const percent = row => row.percent.toFixed(2) + '%'
// The search has already classified the point before rounding its percentage.
const above = row => row.length === row.lo
const side = row => above(row) ? amber : mint
const x = distance => 487 + distance * 128

function decision(search, step, last) {
  const { status, continuous, next, perMetre, lo, hi, trace } = search
  if (!last) {
    if (step === 0) return [
      'When does half the light remain?',
      'Look for the first 0.1 m step with 50% or less left.'
    ]
    if (step === 1) return [
      'Absorption   ' + perMetre + ' per metre',
      'Water absorbs more light as the path gets longer.'
    ]
    return [
      'Start at the far end of the range',
      'If more than half remains there, it does at every shorter distance.'
    ]
  }
  if (status === 'testing') {
    const midpoint = (lo + hi) / 2
    const split = midpoint.toFixed(2) !== next.toFixed(2)
      ? 'The ' + midpoint.toFixed(2) + ' m midpoint rounds down.'
      : 'The next test splits the range evenly.'
    return [
      (above(last) ? 'Longer path' : 'Shorter path') + '   →   ' + metres(next) + ' next',
      (above(last) ? 'More than half remains. ' : 'Half or less remains. ') + split
    ]
  }
  if (step === 4 && Number.isFinite(continuous)) return [
    'Equation check   ≈ ' + (status === 'found' ? continuous.toFixed(3) : continuous.toPrecision(3)) + ' m',
    status === 'outside'
      ? 'This estimate extends beyond the 5.0 m search limit.'
      : 'Exactly half remains between ' + metres(lo) + ' and ' + metres(hi) + '.'
  ]
  if (status === 'outside') return [
    'Beyond the 5.0 m limit',
    'Even the longest path leaves more than half the light.'
  ]
  const lower = trace.find(row => row.length === lo)
  const upper = trace.find(row => row.length === hi)
  return [
    'First step at or below half   ·   ' + metres(hi),
    metres(lo) + ' leaves ' + (lower ? percent(lower) : '100%') +
      ' and ' + metres(hi) + ' leaves ' + percent(upper) + '.'
  ]
}

export function drawHalfLight({ g, write, lines, beam }, search, { step, colour, showRay, compare }) {
  const { trace, lo, hi, status, next, nm, perMetre } = search
  const last = trace.at(-1)
  // The final test can be the lower bound. Keep it visible during search,
  // then show the first qualifying distance for the check and report.
  const answer = status === 'found' && step >= 4
  const shown = answer ? trace.find(row => row.length === hi) : last
  const distance = shown?.length ?? next
  write('MONETA    /    HALF THE LIGHT', 82, 52, 35, white, 700)
  write(depthSteps[step], 1150, 52, 36, mint, 600, 'right')
  beam(colour, shown ? perMetre * distance : null, showRay, nm + ' nm   ·   Pure water')

  const caption = answer ? 'First ≤ 50%' : last ? 'Test ' + trace.length : 'First test'
  write(caption, 42, 367, 40, dim, 600)
  write(metres(distance), 36, 473, 104, white, 700)
  write(shown ? percent(shown) + ' left' : 'Waiting', 42, 545, 56, shown ? side(shown) : dim, 600)
  lines('#334956', 393, 338, 2, 220)

  function dot(cx, cy, r, color, outline) {
    g.beginPath()
    g.arc(cx, cy, r, 0, Math.PI * 2)
    g.fillStyle = color
    g.fill()
    if (outline) {
      g.lineWidth = 4
      g.strokeStyle = outline
      g.stroke()
    }
  }

  if (compare) {
    // Plot only observations, with no interpolation or projected curve.
    const py = p => 514 - 1.68 * p
    for (const p of [100, 50, 0]) {
      const y = py(p)
      lines(p === 50 ? white : '#35505d', x(0), y - 1, 640, p === 50 ? 3 : 2)
      write(p + '%', x(0) - 13, y + 10, 28, p === 50 ? white : dim, 600, 'right')
    }
    if (!shown) write('Waiting for the first test', x(2.5), 402, 36, dim, 500, 'center')
    for (const row of trace) {
      if (row !== shown) dot(x(row.length), py(row.percent), 9, side(row))
    }
    if (shown) dot(x(shown.length), py(shown.percent), 11, side(shown), white)
  } else {
    write('Above half', 438, 365, 35, amber, 600)
    write('Half or less', 1150, 365, 35, mint, 600, 'right')
    write(metres(lo), 435, 429, 56, white, 600)
    write(hi == null ? '—' : metres(hi), 1150, 429, 56, white, 600, 'right')
    // Zero is the entrance baseline. All other bound markers come from tests.
    lines('#38515b', x(0), 470, 640, 12)
    lines(amber, x(0), 470, x(lo) - x(0), 12)
    if (hi != null) lines(mint, x(hi), 470, x(5) - x(hi), 12)
    for (let i = 0; i <= 50; i++) {
      lines(i % 10 ? '#607e8b' : white, x(i / 10) - 1, 496, 2, i % 10 ? 7 : 16)
    }
    lines(amber, x(lo) - 4, 460, 8, 32)
    if (hi != null) lines(mint, x(hi) - 4, 460, 8, 32)
    if (next != null) {
      // The white marker points to the exact next tenth, including when
      // only a narrow gap remains between the two known bounds.
      const tip = x(next)
      g.beginPath()
      g.moveTo(tip - 12, 446)
      g.lineTo(tip + 12, 446)
      g.lineTo(tip, 464)
      g.closePath()
      g.fillStyle = white
      g.fill()
      lines(white, tip - 2, 462, 4, 29)
      if (last) {
        write('Next', x(2.5), 365, 35, dim, 600, 'center')
        write(metres(next), x(2.5), 429, 56, white, 600, 'center')
      }
    }
  }
  for (let i = 0; i <= 5; i++) {
    write(i === 5 ? '5 m' : i, x(i), 557, 32, dim, 600, 'center')
  }

  const [title, reason] = decision(search, step, last)
  lines('#102c37', 0, 587, 1200, 164)
  write(title, 42, 655, 53, white, 600)
  write(reason, 42, 716, 36, '#cde4ed')
  write('Model   ·   Absorption only', 42, 805, 32, mint, 600)
  write('Pope & Fry  /  NASA', 1150, 805, 32, dim, 500, 'right')
}
