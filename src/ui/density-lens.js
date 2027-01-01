import { densityAt, normalize, result } from '../model.js'
import { icon } from './shared.js'
import './density-lens.css'

const names = ['A', 'B']
const keys = ['first', 'second']
const samples = Array.from({ length: 41 }, (_, t) => densityAt(t))
const peak = samples.reduce((max, r) => r.grams > max.grams ? r : max)
const grams = r => r.grams.toFixed(4) + ' g'
const degrees = t => t + ' °C'
const nist = 'https://www.nist.gov/system/files/documents/2017/05/09/NISTIR_7383_2013-04-24_2015-01-14.pdf#page=14'

function initial(request) {
  try {
    return normalize({ mode: 'density', first: request?.first, second: request?.second })
  } catch {
    return normalize({ mode: 'density' })
  }
}

// Reuse the same illustration at both temperatures. These are separate equal
// volumes of water. Heating a fixed mass would represent a different question.
function vessel(id) {
  return `<svg class="dl-vessel" viewBox="0 0 224 171" aria-hidden="true">
    <defs>
      <linearGradient id="dl-glass-${id}">
        <stop stop-color="#def6ff" stop-opacity=".47"/>
        <stop offset=".045" stop-color="#cedff3" stop-opacity=".1"/>
        <stop offset=".17" stop-color="#95c7dc" stop-opacity=".27"/>
        <stop offset=".38" stop-color="#e4f7ff" stop-opacity=".06"/>
        <stop offset=".72" stop-color="#5a89a0" stop-opacity=".05"/>
        <stop offset=".96" stop-color="#74a3b8" stop-opacity=".23"/>
        <stop offset="1" stop-color="#def6ff" stop-opacity=".58"/>
      </linearGradient>
      <linearGradient id="dl-water-${id}">
        <stop stop-color="#357897"/><stop offset=".18" stop-color="#357295"/>
        <stop offset=".39" stop-color="#235577"/><stop offset=".74" stop-color="#183d5a"/>
        <stop offset="1" stop-color="#4c91ba"/>
      </linearGradient>
      <linearGradient id="dl-rim-${id}" x2="0" y2="1">
        <stop stop-color="#84cfeb" stop-opacity=".14"/>
        <stop offset=".27" stop-color="#84cfeb" stop-opacity=".04"/>
        <stop offset=".86" stop-color="#05171e" stop-opacity=".28"/>
        <stop offset="1" stop-color="#83e9ff" stop-opacity=".4"/>
      </linearGradient>
      <linearGradient id="dl-plate-${id}">
        <stop stop-color="#112933"/><stop offset=".1" stop-color="#769ba9"/>
        <stop offset=".34" stop-color="#234557"/><stop offset=".79" stop-color="#1b3444"/>
        <stop offset=".92" stop-color="#567880"/><stop offset="1" stop-color="#102735"/>
      </linearGradient>
    </defs>
    <ellipse cx="112" cy="155" rx="96" ry="13" fill="#04111a"/>
    <path d="M27 145v6a85 12 0 0 0 170 0v-6Z" fill="url(#dl-plate-${id})"/>
    <ellipse cx="112" cy="145" rx="85" ry="12" fill="#375365" stroke="#688799"/>
    <ellipse cx="112" cy="146" rx="70" ry="9.5" fill="#132d3b"/>
    <path d="M60 14v123q0 11 52 11t52-11V14" fill="url(#dl-glass-${id})" stroke="#95b5bf" stroke-width="1.4"/>
    <ellipse cx="112" cy="14" rx="54" ry="7.5" fill="#8fc8e3" fill-opacity=".08" stroke="#b6d2d9" stroke-width="1.4"/>
    <ellipse cx="112" cy="14.5" rx="51.5" ry="6.1" fill="none" stroke="#ebfdff" stroke-opacity=".5"/>
    <path d="M64 46v89q0 8.5 48 8.5t48-8.5V46Z" fill="url(#dl-water-${id})"/>
    <path d="M64 46v89q0 8.5 48 8.5t48-8.5V46Z" fill="url(#dl-rim-${id})"/>
    <ellipse cx="112" cy="46" rx="48.2" ry="5.8" fill="#67abc8" fill-opacity=".65" stroke="#98d9ef" stroke-width=".8"/>
    <path class="dl-meniscus" d="M64 45c.4 8.6 95.6 8.6 96 0" fill="none" stroke="#dbf9ff" stroke-width="1.5"/>
    <path d="M69 21v115M155 20v114" stroke="#f4fcff" stroke-opacity=".45" stroke-width="2"/>
    <path d="M75 22v114" stroke="#fff" stroke-opacity=".18" stroke-width="5"/>
    <path d="M66 141q46 10 92 0" stroke="#c2ecff" stroke-opacity=".6" stroke-width="2" fill="none"/>
    <g fill="#e1f4ff" font-family="Arial, sans-serif" font-weight="600" font-size="12">
      <text x="109" y="71" text-anchor="middle">100 mL</text>
      <text x="109" y="98" text-anchor="middle" opacity=".8" font-size="10">H₂O</text>
    </g>
    <path d="M129 51h20m-10 8.8h10m-10 8.8h10m-10 8.8h10m-10 8.8h10m-20 8.8h20m-10 8.8h10m-10 8.8h10m-10 8.8h10m-10 8.8h10" stroke="#d5f3ff" stroke-width="1.2" opacity=".79"/>
    <path d="M13 51h47m104 0h47" stroke="#adcbdc" stroke-dasharray="3 4" stroke-opacity=".7"/>
    <path d="M154 51l14-4v8Z" fill="var(--case)"/>
    <path d="M78 157q34 3 68 0" fill="none" stroke="var(--case)" stroke-width="1.4"/>
  </svg>`
}

function samplePanel(id) {
  return `<section class="dl-case" data-case="${id}">
    <label for="dl-t${id}" class="dl-row"><span><i></i>Case ${id}</span><b data-temp></b></label>
    ${vessel(id)}
    <div class="dl-mass" data-mass></div>
    <div class="dl-density" data-density></div>
    <input id="dl-t${id}" type="range" min="0" max="40" step="1" aria-label="Case ${id} temperature" />
    <div class="dl-ruler" aria-hidden="true"><span>0 °C</span><span>40 °C</span></div>
  </section>`
}

function chart() {
  return `<section class="dl-panel dl-graph" aria-labelledby="dl-graph-title">
    <div class="dl-tag">02 / Explore the curve</div>
    <div class="dl-row dl-graph-head">
      <h3 id="dl-graph-title">Mass of 100 mL</h3>
      <button type="button" class="dl-zoom" aria-pressed="false" aria-controls="dl-plot">${icon('ZoomIn',15)}<span>Zoom near 4 °C</span></button>
    </div>
    <div role="group" aria-label="Case to move on the chart" class="dl-key">
      ${names.map(id => `<button type="button" data-choose="${id}" aria-label="Move case ${id} on chart"><i></i><span></span></button>`).join('')}
    </div>
    <div class="dl-chart">
      <div class="dl-y-axis" aria-hidden="true"></div>
      <div class="dl-plot" id="dl-plot" data-plot>
        <svg viewBox="0 0 600 200" preserveAspectRatio="none" role="img" aria-labelledby="dl-graph-title" aria-describedby="dl-chart-alt">
          <defs>
            <linearGradient id="dl-area" x2="0" y2="1"><stop stop-color="#76dffd" stop-opacity=".2"/><stop offset="1" stop-color="#76dffd" stop-opacity=".01"/></linearGradient>
          </defs>
          <g data-grid></g>
          <path data-fill fill="url(#dl-area)"/>
          <polyline data-curve fill="none" stroke="#a1d6f1" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        </svg>
        <div class="dl-points" aria-hidden="true"></div>
        ${names.map(id => `<div class="dl-marker" data-marker="${id}" aria-hidden="true"><i></i></div>`).join('')}
        <div class="dl-probe" hidden aria-hidden="true"><span></span></div>
      </div>
      <div class="dl-x-axis" aria-hidden="true"></div>
    </div>
    <div class="dl-axis-caption">Temperature (°C)</div>
    <p class="dl-note" data-guide></p>
    <span class="dl-sr" id="dl-chart-alt"></span>
  </section>`
}

function layout(canChoose) {
  return `<header class="dl-header"><div class="dl-frame">
    ${icon('Droplets',24)}<h1 id="dl-title">Water density explorer</h1>
    <span class="dl-credit">NIST · GLP 10 · Eq. 1</span>
    <div class="dl-actions">
      ${canChoose ? `<button type="button" class="dl-apply" aria-describedby="dl-summary">Use in experiment ${icon('ArrowRight',16)}</button>` : ''}
      <button type="button" aria-label="Close density explorer" title="Close (Esc)" class="dl-close" autofocus>${icon('X',19)}</button>
    </div>
  </div></header>
  <div class="dl-frame dl-content">
    <div class="dl-intro">
      <div><h2>Same volume, same mass?</h2>
      <p>Each glass holds 100&nbsp;mL of air-free water. Move the sliders to compare temperatures.</p></div>
      <button type="button" class="dl-reset">${icon('RotateCcw',15)} Reset</button>
    </div>
    <div class="dl-grid">
      <section class="dl-panel dl-compare" aria-labelledby="dl-compare-title">
        <div class="dl-tag">01 / Compare temperatures</div>
        <h3 id="dl-compare-title">Two equal volumes</h3>
        <div class="dl-cases">${names.map(samplePanel).join('')}</div>
        <div class="dl-presets" role="group" aria-label="Example comparisons">
          <button type="button" data-pair="0,4">0 vs 4 °C</button>
          <button type="button" data-pair="4,40">4 vs 40 °C</button>
          <button type="button" data-pair="same" aria-label="Match A by setting B to the same temperature">Match A</button>
        </div>
      </section>
      ${chart()}
    </div>
    <div class="dl-interpret">
      <section>
        <div class="dl-tag">Difference in mass</div>
        <h3 data-verdict></h3>
        <p data-effect></p>
      </section>
      <section>
        <div class="dl-tag">Why the peak matters</div>
        <h3>Water is densest near 4 °C</h3>
        <p>Density is mass per unit of volume. At a fixed volume, the mass peaks with the density. Choose 0 vs 4&nbsp;°C to see the rise before the peak.</p>
      </section>
    </div>
    <details class="dl-math">
      <summary>${icon('ChartSpline',18)} Check the calculation <span>Mass = density × volume</span> ${icon('ChevronDown',17)}</summary>
      <div class="dl-math-content">
        <div>
          <p>Equation 1 gives density in kilograms per cubic meter. A 100 mL volume is 0.0001 cubic meters. Multiply by that volume and then by 1,000 to convert kilograms to grams.</p>
          <div class="dl-equations">${names.map(id=>`<div data-equation="${id}"></div>`).join('')}</div>
          <p data-precision></p>
          <p>These are ideal calculations for separate equal volumes. They exclude container mass, buoyancy in air, heat transfer and balance errors. Extra digits show model precision only.</p>
        </div>
        <div class="dl-table-wrap" tabindex="0" aria-label="Calculated water density and mass">
          <table>
            <caption>41 calculated values at whole degrees</caption>
            <thead><tr><th scope="col">°C</th><th scope="col">Density (kg/m³)</th><th scope="col">Mass (g)</th></tr></thead>
            <tbody>${samples.map(r => `<tr data-row="${r.celsius}"><th scope="row">${r.celsius}</th><td>${r.kgM3.toFixed(6)}</td><td>${r.grams.toFixed(7)}</td></tr>`).join('')}</tbody>
          </table>
        </div>
      </div>
    </details>
    <footer><span>Calculated from NISTIR 7383 (2013), GLP 10, Equation 1. The curve uses a magnified mass scale.</span>
      <nav aria-label="Water density sources">
        <a href="${nist}" target="_blank" rel="noopener noreferrer">NIST equation (PDF) ${icon('ArrowUpRight',14)}</a>
      </nav>
    </footer>
    <span class="dl-sr" id="dl-summary" role="status" aria-live="polite" aria-atomic="true"></span>
  </div>`
}

export function densityLens(request, onChoose) {
  const old = document.getElementById('density-lens')
  if (old) { old.close(); old.remove() }
  const start = initial(request)
  const modal = document.createElement('dialog')
  modal.id = 'density-lens'
  modal.setAttribute('aria-labelledby','dl-title')
  modal.setAttribute('aria-modal','true')
  modal.innerHTML = layout(typeof onChoose === 'function')
  document.body.append(modal)
  const $ = sel => modal.querySelector(sel)
  const all = sel => Array.from(modal.querySelectorAll(sel))
  const plot = $('[data-plot]')
  const probe = $('.dl-probe')
  const sliders = all('.dl-case input')
  const cases = all('[data-case]')
  const current = {...start}
  let active = 1, zoom = false, ticks = 40, low = 99.2
  const x = t => t * 100 / ticks
  const y = r => 100 * (r.grams - low) / (100 - low)

  function setAxis(narrow) {
    zoom = narrow
    ticks = zoom ? 10 : 40
    low = zoom ? 99.968 : 99.2
    const xDivisions = zoom ? 5 : 8
    const w = Array.from({length:xDivisions + 1}, (_,i) => i * ticks / xDivisions)
    const v = Array.from({length:5}, (_,i) => i * 25)
    $('.dl-zoom').setAttribute('aria-pressed',zoom)
    $('.dl-zoom span').textContent = zoom ? 'Show 0–40 °C' : 'Zoom near 4 °C'
    $('.dl-x-axis').innerHTML = w.map(t => `<span style="left:${x(t)}%">${t}</span>`).join('')
    $('.dl-y-axis').innerHTML = v.map(p => `<span style="bottom:${p}%">${(low + p * (100-low)/100).toFixed(zoom ? 3 : 1)} g</span>`).join('')
    $('[data-grid]').innerHTML = [
      ...v.map(p => `<path d="M0 ${p * 2} H600" stroke="#accee532" vector-effect="non-scaling-stroke"/>`),
      ...w.map(t => `<path d="M${x(t)*6} 0 V200" stroke="#accee51c" vector-effect="non-scaling-stroke"/>`)
    ].join('')
    const data = samples.slice(0, ticks+1)
    const points = data.map(r => x(r.celsius) * 6 + ',' + (200 - y(r)*2)).join(' ')
    $('[data-curve]').setAttribute('points',points)
    $('[data-fill]').setAttribute('d','M0,200 L' + points + ' L600,200Z')
    $('.dl-points').innerHTML = data.map(r => `<i style="left:${x(r.celsius)}%;bottom:${y(r)}%"></i>`).join('')
    probe.hidden = true
  }

  function update() {
    const report = result(current)
    const {readings, deltaGrams} = report
    const out = []
    for (const [i,r] of readings.entries()) {
      const id = names[i], panel = cases[i], slider = sliders[i]
      const marker = $('[data-marker="' + id + '"]')
      const choose = $('[data-choose="' + id + '"]')
      slider.value = String(r.celsius)
      slider.setAttribute('aria-valuetext', degrees(r.celsius) + ', ' + grams(r))
      slider.style.setProperty('--pos',r.celsius * 2.5 + '%')
      panel.querySelector('[data-temp]').textContent = degrees(r.celsius)
      panel.querySelector('[data-mass]').textContent = grams(r)
      panel.querySelector('[data-density]').textContent = r.kgM3.toFixed(3) + ' kg/m³'
      choose.setAttribute('aria-pressed', i === active)
      choose.querySelector('span').textContent = id + ' · ' + degrees(r.celsius) + ' · ' + grams(r)
      marker.hidden = r.celsius > ticks
      if (marker.hidden) out.push(id)
      else {
        marker.style.left = x(r.celsius) + '%'
        marker.style.height = y(r) + '%'
        marker.classList.toggle('dl-active',i === active)
      }
      $('[data-equation="' + id + '"]').innerHTML = `<b>${id}</b> ${r.kgM3.toFixed(6)} × 0.0001 × 1,000 = ${r.grams.toFixed(7)} g`
    }
    const selected = readings[active]
    const message = out.length === 2 ? 'Both cases are outside this view. ' :
      out.length ? 'Case ' + out[0] + ' is outside this view. ' : ''
    $('[data-guide]').textContent = message + 'Drag the graph to move case ' + names[active] + '. Select A or B to switch cases.'
    $('#dl-chart-alt').textContent = 'The curve peaks near ' + degrees(peak.celsius) + ', at ' + grams(peak) +
      ' per 100 mL. Current range is 0 to ' + degrees(ticks) + '. ' + message +
      'Selected case ' + names[active] + ' is at ' + degrees(selected.celsius) + '.'
    const heavier = deltaGrams > 0 ? 'B' : 'A'
    const amount = Math.abs(deltaGrams)
    const massDiff = amount < .001 ? (amount*1000).toFixed(4) + ' mg' : amount.toFixed(4) + ' g'
    const verdict = !deltaGrams ? 'The two masses are equal' : 'Case ' + heavier + ' has ' + massDiff + ' more mass'
    const densityGap = Math.abs(readings[0].kgM3 - readings[1].kgM3)
    $('[data-verdict]').textContent = verdict
    $('[data-effect]').textContent = !deltaGrams
      ? 'The two temperatures match. The markers overlap because the water has the same density in both cases.'
      : grams(readings[0]) === grams(readings[1])
        ? 'Both displays round to the same value. The difference in milligrams uses more digits from the calculation.'
        : 'The water levels line up because the volumes are equal. Case ' + heavier + ' is denser by ' + densityGap.toFixed(3) + ' kg/m³, so it contains more mass in the same space.'
    $('[data-precision]').textContent = 'Subtracting A from B gives ' + deltaGrams.toFixed(7) + ' g. The main displays round each case separately to four decimal places.'
    $('#dl-summary').textContent = readings.map((r,i) => 'Case ' + names[i] + ' at ' + degrees(r.celsius) + ' has ' + grams(r) + '.').join(' ') + ' ' + verdict + '.'
    all('[data-row].dl-marked').forEach(el => el.classList.remove('dl-marked'))
    readings.forEach(r => $('[data-row="' + r.celsius + '"]').classList.add('dl-marked'))
    all('[data-pair]').forEach(b => {
      const pair = b.dataset.pair
      b.setAttribute('aria-pressed',pair === 'same' ? current.first === current.second : pair === [current.first,current.second].join(','))
    })
  }
  function changeCase(i,t) {
    active=i
    current[keys[i]]=t
    if (t > ticks) setAxis(false)
    update()
  }
  function fromPointer(event) {
    const bounds = plot.getBoundingClientRect()
    return Math.max(0,Math.min(ticks,Math.round((event.clientX - bounds.left) * ticks / bounds.width)))
  }
  function drag(event) {
    const t = fromPointer(event)
    if (current[keys[active]] !== t) changeCase(active,t)
  }
  function preview(event) {
    const t = fromPointer(event)
    const r = samples[t]
    probe.hidden = false
    probe.style.left = x(t) + '%'
    probe.style.setProperty('--height',y(r) > 50 ? '70%' : '20%')
    probe.style.setProperty('--shift',x(t) > 52 ? 'calc(-100% - 6px)' : '6px')
    probe.querySelector('span').textContent = degrees(t) + '  ·  ' + grams(r)
  }
  plot.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    probe.hidden = true
    if(!e.padInput)plot.setPointerCapture(e.pointerId)
    // Let visitors grab either marker directly, including when both are close.
    const box = plot.getBoundingClientRect()
    const hit = keys.map(k=>current[k]).map(t => t > ticks ? Infinity :
      Math.hypot(box.left + x(t) / 100 * box.width - e.clientX,
        box.bottom - y(samples[t]) / 100 * box.height - e.clientY))
    const other = 1-active
    if (hit[other] < 14 && hit[other] < hit[active]) active=other
    sliders[active].focus({preventScroll:true})
    changeCase(active,fromPointer(e))
  })
  plot.addEventListener('pointermove', e=> {
    if (e.padInput?e.buttons===1:plot.hasPointerCapture(e.pointerId)) drag(e)
    else if (e.pointerType === 'mouse') preview(e)
  })
  plot.addEventListener('pointerleave', ()=>{probe.hidden=true})
  $('.dl-zoom').addEventListener('click',()=>{setAxis(!zoom);update()})
  for (const [i,slider] of sliders.entries()) {
    slider.addEventListener('input',()=>changeCase(i,Number(slider.value)))
    slider.addEventListener('focus',()=>{active=i;update()})
  }
  all('[data-choose]').forEach((btn,i)=>btn.addEventListener('click',()=>{
    active=i
    update()
  }))
  all('[data-pair]').forEach(btn=>btn.addEventListener('click',()=>{
    const preset=btn.dataset.pair
    const [first,second] = preset === 'same' ? [current.first,current.first] : preset.split(',').map(Number)
    Object.assign(current, {first,second})
    active=1
    setAxis(preset==='0,4' || (preset==='same' && zoom && first<=10))
    update()
  }))
  function reset() {
    Object.assign(current, start)
    active=1
    setAxis(false)
    update()
  }
  function dismiss() {
    if (!modal.open) return
    modal.close()
    modal.remove()
  }
  $('.dl-reset').addEventListener('click',reset)
  $('.dl-close').addEventListener('click',dismiss)
  $('.dl-apply')?.addEventListener('click',()=>{
    const value=normalize(current)
    dismiss()
    onChoose(value)
  })
  modal.addEventListener('cancel',e=>{ e.preventDefault(); dismiss() })
  modal.addEventListener('close',()=>modal.remove(),{ once:true })
  modal.addEventListener('keydown',e=>{
    e.stopPropagation()
    if (e.key==='Escape') { e.preventDefault(); dismiss() }
  })
  for (const name of ['pointerdown','pointerup','pointermove','wheel','keyup','click']) {
    modal.addEventListener(name,e=>e.stopPropagation(),{ passive:true })
  }
  reset()
  modal.showModal()
  return modal
}
