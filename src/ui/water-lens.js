import { absorption, result } from '../model.js'
import { icon } from './shared.js'
import './water-lens.css'

// Wavelength colours are illustrative screen colours. All percentages, including
// the profiles inside the two cells, come from the same model as the run report.
const spectrum = [
  [400, '#a481f7'], [440, '#7285ff'], [470, '#58baff'], [495, '#55e9f1'],
  [530, '#72efa7'], [555, '#b8ec6e'], [580, '#ffd969'], [605, '#ffa064'],
  [640, '#ff776b'], [700, '#eb5572']
]
const nmMin = absorption.rows[0][0]
const nmMax = absorption.rows.at(-1)[0]
const step = absorption.rows[1][0] - nmMin
const color = wavelength => {
  const end = spectrum.findIndex(([nm]) => nm >= wavelength)
  if (end === 0) return spectrum[0][1]
  const [a, left] = spectrum[end - 1], [b, right] = spectrum[end]
  const mix = (wavelength - a) / (b - a)
  const rgb = [1, 3, 5].map(i => Math.round(
    (1 - mix) * parseInt(left.slice(i, i + 2), 16) + mix * parseInt(right.slice(i, i + 2), 16)))
  return 'rgb(' + rgb.join(',') + ')'
}
const position = nm => 100 * (nm - nmMin) / (nmMax - nmMin)
const distance = m => Number.isInteger(m * 10) ? m.toFixed(1) : String(m)
const percent = p => p.toFixed(2) + '%'
const choices = ['A', 'B']
const models = length => result({ mode: 'water', length }).readings
const svg = 'http://www.w3.org/2000/svg'
const xy = (x, y) => 'translate(' + x + ' ' + y + ')'
const source = (link, name) =>
  `<a href="${link}" rel="noopener noreferrer" target="_blank">${name} ${icon('ArrowUpRight', 13)}</a>`

function beamDiagram(id) {
  // Left and right cells share a fixed five-metre ruler. The travel distance in
  // water scales with length. Light in the unfilled span is drawn at the exit level.
  return `<svg viewBox="0 0 500 54" class="wl-cell" aria-hidden="true">
    <defs>
      <linearGradient id="wl-depth-${id}" x2="0" y2="1">
        <stop stop-color="#b3eeff" stop-opacity=".55"/>
        <stop offset=".08" stop-color="#498fbb" stop-opacity=".32"/>
        <stop offset=".48" stop-color="#0c2537" stop-opacity=".7"/>
        <stop offset=".93" stop-color="#316580" stop-opacity=".52"/>
        <stop offset="1" stop-color="#7ed6fd" stop-opacity=".56"/>
      </linearGradient>
      <linearGradient id="wl-beam-${id}"></linearGradient>
      <linearGradient id="wl-metal-${id}" x2="0" y2="1">
        <stop stop-color="#c5dae0"/><stop offset=".15" stop-color="#4f7488"/>
        <stop offset=".52" stop-color="#1b3544"/><stop offset=".85" stop-color="#365563"/>
        <stop offset="1" stop-color="#758e98"/>
      </linearGradient>
      <g id="wl-cap-${id}" stroke="#c5e1ef" stroke-opacity=".44" stroke-width=".8">
        <rect x="-3" y="6" width="6" height="42" rx="1.5" fill="url(#wl-metal-${id})"/>
        <path d="M-1 7V47" opacity=".5"/>
      </g>
    </defs>
    <path d="M21 27 H479" stroke="#010d15" stroke-width="24" stroke-linecap="round"/>
    <g fill="#213b4d" stroke="#5b7c8e">
      <rect x="3" y="10" width="14" height="34" rx="3"/>
      <rect x="483" y="10" width="14" height="34" rx="3"/>
    </g>
    <path d="M17 27 H37" stroke-width="3.5" stroke="var(--wl-wave)"/>
    <path d="M17 27 H37" stroke-width="13" stroke="var(--wl-wave)" opacity=".15"/>
    <rect data-cell-width x="37" y="9" height="36" rx="3" fill="url(#wl-depth-${id})" stroke="#8ac4d5" stroke-opacity=".35"/>
    <rect data-cell-width x="37" y="11.5" height="1" fill="#def5ff" opacity=".66"/>
    <rect data-cell-width x="37" y="42" height="1.25" fill="#8ac4d5" opacity=".36"/>
    <rect data-cell-width x="37" y="20" height="14" fill="url(#wl-beam-${id})" opacity=".19"/>
    <rect data-cell-width x="37" y="25.25" height="3.5" fill="url(#wl-beam-${id})"/>
    <g data-outgoing fill="var(--wl-wave)">
      <rect y="20" height="14" opacity=".14"/>
      <rect y="25.25" height="3.5"/>
      <rect x="481" y="18" width="3" height="18" rx="1.5"/>
    </g>
    <use href="#wl-cap-${id}" x="37"/>
    <use data-out-cap href="#wl-cap-${id}"/>
    <rect x="16" y="18" width="3" height="18" rx="1.5" fill="var(--wl-wave)"/>
  </svg>`
}

function pathControls(id) {
  return `<section class="wl-path" data-id="${id}">
    <div class="wl-row">
      <label for="wl-length-${id}" class="wl-path-label"><span aria-hidden="true"></span>Path ${id}</label>
      <span class="wl-length" data-length></span>
      <span class="wl-number" data-output></span>
    </div>
    ${beamDiagram(id)}
    <input id="wl-length-${id}" type="range" min="0.1" max="5" step="0.1" aria-label="Path ${id} length" />
    <div class="wl-ruler" aria-hidden="true"><span>0.1 m</span><span>5.0 m</span></div>
  </section>`
}

function spectrumPlot() {
  const ticks = [0, 25, 50, 75, 100]
  return `<div class="wl-chart">
    <div class="wl-labels" aria-hidden="true">${ticks.map(y =>
      `<span style="bottom:${y}%">${y}%</span>`).join('')}</div>
    <div class="wl-plot" data-plot>
      <svg viewBox="0 0 600 200" preserveAspectRatio="none" role="img" aria-labelledby="wl-graph-title" aria-describedby="wl-graph-data">
        <defs>
          <linearGradient id="wl-spectrum">${spectrum.map(([nm, rgb]) =>
            `<stop offset="${position(nm)}%" stop-color="${rgb}"/>`).join('')}</linearGradient>
        </defs>
        ${ticks.map(y => `<path d="M0 ${y * 2} H600" stroke="#accfe532" vector-effect="non-scaling-stroke"/>`).join('')}
        ${[0, 100, 200, 300, 400, 500, 600].map(x =>
          `<path d="M${x} 0 V200" stroke="#accfe51c" vector-effect="non-scaling-stroke"/>`).join('')}
        <polygon data-shade fill="url(#wl-spectrum)" opacity=".16"/>
        ${choices.map(id =>
          `<polyline data-line="${id}" stroke="var(--wl-${id})" fill="none" stroke-width="2.6"
            stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"
            ${id === 'B' ? 'stroke-dasharray="6 6"' : ''}/>`).join('')}
      </svg>
      <div class="wl-cursor" aria-hidden="true"><i data-dot="A"></i><i data-dot="B"></i></div>
    </div>
    <input type="range" id="wl-wave" min="${nmMin}" max="${nmMax}" step="${step}" aria-label="Wavelength" aria-describedby="wl-graph-hint"/>
    <div class="wl-scale" aria-hidden="true">${[400,450,500,550,600,650,700].map(nm => `<span>${nm}</span>`).join('')}</div>
  </div>`
}

function layout(canChoose) {
  return `<header class="wl-header"><div class="wl-frame">
    ${icon('Waves', 24)}<h1 id="wl-title">Water &amp; light explorer</h1>
    <span class="wl-credit">Pope &amp; Fry · 1997</span>
    ${canChoose ? `<div class="wl-choose">
      <fieldset><legend class="wl-sr">Path to use in experiment</legend>
        ${choices.map(id => `<label><input type="radio" name="wl-path" value="${id}" ${id === 'A' ? 'checked' : ''}/><span>Path ${id}</span></label>`).join('')}
      </fieldset>
      <button type="button" class="wl-apply" aria-describedby="wl-chosen">Use in experiment ${icon('ArrowRight', 16)}</button>
      <span class="wl-sr" id="wl-chosen"></span>
    </div>` : ''}
    <button type="button" aria-label="Close water explorer" title="Close (Esc)" class="wl-close" autofocus>${icon('X', 19)}</button>
  </div></header>
  <div class="wl-frame wl-content">
    <div class="wl-intro">
      <div><h2>How much light gets through?</h2>
      <p>Pick a wavelength and change the distance light travels through pure water.</p></div>
      <button type="button" class="wl-reset">${icon('RotateCcw', 15)} Reset</button>
    </div>
    <div class="wl-grid">
      <section class="wl-panel wl-graph" aria-labelledby="wl-graph-title">
        <div class="wl-tag">01 / Choose a color</div>
        <div class="wl-row wl-graph-head">
          <h3 id="wl-graph-title">Light remaining</h3>
          <label for="wl-wave"><i></i><span data-wave></span></label>
        </div>
        <div class="wl-key" id="wl-graph-data">${choices.map(id => `<span data-key="${id}"><i></i><span></span></span>`).join('')}</div>
        ${spectrumPlot()}
        <div class="wl-presets">${[['Blue',450],['Green',550],['Red',650]].map(([name,nm]) =>
          `<button type="button" data-nm="${nm}" style="--preset:${color(nm)}"><i></i>${name} <span>${nm} nm</span></button>`).join('')}</div>
        <p class="wl-note" id="wl-graph-hint">Drag the curve or move the slider. Wavelength identifies a color of light in nanometers (nm).</p>
      </section>
      <section class="wl-panel wl-paths" aria-labelledby="wl-paths-title">
        <div class="wl-tag">02 / Change the distance</div>
        <h3 id="wl-paths-title">Two paths, one color</h3>
        ${choices.map(pathControls).join('')}
        <p class="wl-note">Each beam starts at 100%. The number on the right shows how much reaches the sensor.</p>
      </section>
    </div>
    <div class="wl-interpret">
      <section>
        <div class="wl-tag">At this wavelength</div>
        <p data-effect></p>
      </section>
      <section>
        <div class="wl-tag">Why water can look blue</div>
        <p data-color></p>
      </section>
    </div>
    <details class="wl-math">
      <summary>${icon('ChartSpline',18)} Check the calculation <span data-coefficient></span> ${icon('ChevronDown', 17)}</summary>
      <div class="wl-math-content">
        <p>At a fixed wavelength, every extra meter absorbs the same fraction of the light still passing through the water. A higher absorption coefficient means less light gets through.</p>
        <p class="wl-equation">Light remaining (%) = 100 × e<sup>−coefficient × distance</sup></p>
        <div class="wl-equations">${choices.map(id => `<div data-equation="${id}"></div>`).join('')}</div>
        <p>Only the absorption coefficients come from measurements. The two percentages are predictions. The model omits scattering, surface reflections and instrument losses. Beam colors and brightness are illustrative.</p>
        <div class="wl-table-wrap" tabindex="0" aria-label="Calculated spectrum">
          <table>
            <caption>All ${absorption.rows.length} measured wavelengths</caption>
            <thead><tr><th scope="col">nm</th><th scope="col">Absorption / m</th><th scope="col">Path A</th><th scope="col">Path B</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </details>
    <footer><span>Calculated from published absorption data. Display colors are approximate.</span>
      <nav aria-label="Water data sources">
        ${source('https://pubmed.ncbi.nlm.nih.gov/18264420/', 'Pope &amp; Fry (1997)')}
        ${source('https://oceandata.sci.gsfc.nasa.gov/files/resources/docs/technical/volivch1err1.pdf#page=3', 'NASA Table 1.1')}
        ${source('https://www.oceanopticsbook.info/view/absorption/measurement-of-absorption', 'Absorption model')}
      </nav>
    </footer>
    <span class="wl-sr" role="status" aria-live="polite" aria-atomic="true"></span>
  </div>`
}

export function waterLens(request, onChoose) {
  const old = document.getElementById('water-lens')
  if (old) { old.close(); old.remove() }
  const canChoose = typeof onChoose === 'function'
  const first = Number.isFinite(request?.length) ? Math.min(5, Math.max(.1, request.length)) : 1
  const initial = [first, first <= 3 ? 5 : 1]
  const modal = document.createElement('dialog')
  modal.id = 'water-lens'
  modal.setAttribute('aria-labelledby', 'wl-title')
  modal.setAttribute('aria-modal', 'true')
  modal.innerHTML = layout(canChoose)
  document.body.append(modal)
  const $ = sel => modal.querySelector(sel)
  const all = sel => Array.from(modal.querySelectorAll(sel))
  const wave = $('#wl-wave')
  const plot = $('[data-plot]')
  const panels = choices.map((id, i) => {
    const section = $('[data-id="' + id + '"]')
    const slider = section.querySelector('input')
    const stops = Array.from({ length: 13 }, (_, j) => {
      const stop = document.createElementNS(svg, 'stop')
      stop.setAttribute('offset', String(j / 12))
      stop.setAttribute('stop-color', 'var(--wl-wave)')
      $('#wl-beam-' + id).append(stop)
      return stop
    })
    return { id, section, slider, stops, length: initial[i], readings: [] }
  })
  let chosen = 'A'
  let selected = 650
  let tableDirty = true
  const values = () => panels.map(p => p.readings[(selected - nmMin) / step])
  const pick = id => {
    if (!canChoose) return
    chosen = id
    const chosenPanel = panels.find(p => p.id === chosen)
    $('[name="wl-path"][value="' + id + '"]').checked = true
    $('#wl-chosen').textContent = 'Path ' + id + ', ' + distance(chosenPanel.length) + ' meters'
    $('.wl-apply').title = 'Use ' + distance(chosenPanel.length) + ' m from path ' + chosen
  }
  function calculate(panel) {
    const { id, section, slider, length } = panel
    panel.readings = models(length)
    // The setup panel steps in tenths. Preserve finer incoming values when
    // opening an API run rather than rounding an existing observation.
    slider.step = Number.isInteger(length * 10) ? '.1' : 'any'
    slider.value = String(length)
    slider.setAttribute('aria-valuetext', distance(length) + ' meters')
    slider.style.setProperty('--pos', ((length - .1) / 4.9 * 100) + '%')
    section.querySelector('[data-length]').textContent = distance(length) + ' m'
    const span = 426 * length / 5
    section.querySelectorAll('[data-cell-width]').forEach(n => n.setAttribute('width', span))
    section.querySelector('[data-out-cap]').setAttribute('transform', xy(37 + span, 0))
    section.querySelectorAll('[data-outgoing] rect:not([x="481"])').forEach(n => {
      n.setAttribute('x', 37 + span)
      n.setAttribute('width', 445 - span)
    })
    const points = panel.readings.map(r => [position(r.nm) * 6, 200 - r.percent * 2].join(','))
    panel.points = points
    $('[data-line="' + id + '"]').setAttribute('points', points.join(' '))
    tableDirty = true
  }

  function table() {
    if (!$('details').open) return
    const body = $('tbody')
    if (tableDirty) {
      body.innerHTML = panels[0].readings.map((row, i) =>
        `<tr data-row="${row.nm}"><th scope="row">${row.nm}</th><td>${row.perMetre}</td><td>${percent(row.percent)}</td><td>${percent(panels[1].readings[i].percent)}</td></tr>`).join('')
      tableDirty = false
    }
    body.querySelector('[aria-current]')?.removeAttribute('aria-current')
    body.querySelector('[data-row="' + selected + '"]').setAttribute('aria-current', 'true')
  }

  function update() {
    const [a, b] = values()
    const readings = [a, b]
    modal.style.setProperty('--wl-wave', color(selected))
    modal.style.setProperty('--wl-pos', position(selected) + '%')
    wave.value = String(selected)
    wave.setAttribute('aria-valuetext', selected + ' nanometers')
    $('[data-wave]').textContent = selected + ' nm'
    all('[data-nm]').forEach(el => el.setAttribute('aria-pressed', Number(el.dataset.nm) === selected))
    for (const [i, panel] of panels.entries()) {
      const { id, section, stops, length } = panel
      const value = readings[i].percent
      const label = percent(value)
      section.querySelector('[data-output]').textContent = label
      section.querySelector('[data-outgoing]').setAttribute('opacity', value / 100)
      stops.forEach((s, j) => s.setAttribute('stop-opacity', Math.pow(value / 100, j / (stops.length - 1))))
      $('[data-dot="' + id + '"]').style.bottom = value + '%'
      $('[data-key="' + id + '"] span').textContent = id + ' · ' + distance(length) + ' m · ' + label
      $('[data-equation="' + id + '"]').innerHTML = `<b>${id}</b> 100 × e<sup>−${a.perMetre} × ${distance(length)}</sup> = ${label}`
    }
    $('[data-shade]').setAttribute('points', [...panels[0].points, ...panels[1].points.slice().reverse()].join(' '))
    const longer = panels[0].length > panels[1].length ? 0 : 1
    const difference = Math.abs(b.percent - a.percent)
    const delta = difference < .01 ? 'less than 0.01' : difference.toFixed(2)
    const effect = panels[0].length === panels[1].length
      ? 'Both distances are equal, so both paths let ' + percent(a.percent) + ' of the ' + selected + ' nm light through. Move either slider to separate the curves.'
      : 'At ' + selected + ' nm, the share of light reaching the sensor is ' + delta + ' percentage points lower on path ' + panels[longer].id + '. The shaded gap shows the difference across colors.'
    $('[data-effect]').textContent = effect
    const path = panels[longer]
    const through = nm => percent(path.readings[(nm - nmMin) / step].percent)
    $('[data-color]').textContent = 'After ' + distance(path.length) + ' m, ' + through(450) + ' of blue light (450 nm) remains, compared with ' + through(650) + ' of red (650 nm). Water absorbs red more strongly.'
    $('[data-coefficient]').textContent = 'Absorption at ' + selected + ' nm · ' + a.perMetre + ' m⁻¹'
    $('[role="status"]').textContent = selected + ' nm. Path A transmits ' + percent(a.percent) + '. Path B transmits ' + percent(b.percent) + '.'
    pick(chosen)
    table()
  }

  function reset() {
    selected = 650
    chosen = 'A'
    panels.forEach((panel, i) => {
      panel.length = initial[i]
      calculate(panel)
    })
    update()
  }
  function dismiss() {
    if (!modal.open) return
    modal.close()
    modal.remove()
  }
  function chooseWave(nm) {
    if (nm === selected) return
    selected = nm
    update()
  }
  const pointerToWave = e => {
    const bounds = plot.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width))
    chooseWave(nmMin + Math.round((absorption.rows.length - 1) * x) * step)
  }
  plot.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    if(!e.padInput)plot.setPointerCapture(e.pointerId)
    wave.focus({ preventScroll: true })
    pointerToWave(e)
  })
  plot.addEventListener('pointermove', e => {
    if (e.padInput?e.buttons===1:plot.hasPointerCapture(e.pointerId)) pointerToWave(e)
  })
  wave.addEventListener('input', () => chooseWave(Number(wave.value)))
  all('[data-nm]').forEach(n => n.addEventListener('click', () => chooseWave(Number(n.dataset.nm))))
  for (const panel of panels) panel.slider.addEventListener('input', () => {
    panel.length = Math.round(Number(panel.slider.value) * 10) / 10
    calculate(panel)
    pick(panel.id)
    update()
  })
  all('[name="wl-path"]').forEach(n => n.addEventListener('change', () => pick(n.value)))
  $('details').addEventListener('toggle', table)
  $('.wl-reset').addEventListener('click', reset)
  $('.wl-close').addEventListener('click', dismiss)
  $('.wl-apply')?.addEventListener('click', () => {
    const length = panels.find(p => p.id === chosen).length
    dismiss()
    onChoose({ mode: 'water', length })
  })
  modal.addEventListener('close', () => modal.remove(), { once: true })
  modal.addEventListener('cancel', e => { e.preventDefault(); dismiss() })
  modal.addEventListener('keydown', e => {
    e.stopPropagation()
    if (e.key === 'Escape') { e.preventDefault(); dismiss() }
  })
  for (const name of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keyup', 'click']) {
    modal.addEventListener(name, e => e.stopPropagation(), { passive: true })
  }
  reset()
  modal.showModal()
  return modal
}
