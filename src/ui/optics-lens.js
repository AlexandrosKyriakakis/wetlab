import { nist, normalize, result, opticalChange } from '../model.js'
import './optics-lens.css'

let closePrior
const nm=nist.wavelengthsNm
const years=nist.years
const first=years[0], last=years.at(-1)
const colors=['#b2a1ff','#5ebaff','#78e2a8','#ffc169','#ff807c']
const monoDigits=(v,places=2)=>Number(v).toFixed(places)
const signed=(v,places=2)=> (v>0?'+':v<0?'−':'')+monoDigits(Math.abs(v),places)
const percentage=v=>monoDigits(v)+'%'
const changeText=(value,limit)=>opticalChange(value,limit).replace('-','−')+'%'
const icons={
  aperture:'<circle cx="12" cy="12" r="10"/><path d="m14.3 8 4.9 8.5M9.7 8h9.8M7.4 12l4.9-8.5M9.7 16 4.8 7.5M14.3 16H4.5M16.6 12l-4.9 8.5"/>',
  close:'<path d="M5 5l14 14m0-14L5 19"/>',
  back:'<path d="m14.5 6-6 6 6 6"/>',
  next:'<path d="m9.5 6 6 6-6 6"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  external:'<path d="M7 17 17 7M7 7h10v10"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.2"/>',
  paper:'<path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7M9 17h5"/>'
}
const icon=(name,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'

// Shapes distinguish wavelengths even if the viewer cannot see the colors.
const markers=[
  '<circle r="4.25"/>',
  '<path d="M0-5.3 5.3 0 0 5.3-5.3 0Z"/>',
  '<rect x="-4" y="-4" width="8" height="8" rx=".7"/>',
  '<path d="M0-5.1 5 4.1H-5Z"/>',
  '<path d="M0-5.1 4.9-1.6 3 4.2H-3l-1.9-5.8Z"/>'
]
const swatch=i=>'<svg width="13" height="13" viewBox="-6 -6 12 12" fill="'+colors[i]+'" aria-hidden="true">'+markers[i]+'</svg>'
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const limitText=v=>Number.isInteger(100*v)?monoDigits(v):String(v)

function initial(input){
  const {filter,year,limit}=input||{}
  try {return normalize({mode:'optics',filter,year,limit})}
  catch {return normalize({mode:'optics'})}
}

function template(hasAction){
  return `
    <header class="ol-top">
      <div class="ol-width ol-top-inner">
        <span class="ol-icon">${icon('aperture',24)}</span>
        <h1 id="ol-title">Glass filter explorer</h1>
        <span class="ol-source-title ol-kicker">NIST · SRM 930 · Set 100</span>
        <span class="ol-space"></span>
        ${hasAction?'<button class="ol-use" type="button">Use in experiment '+icon('arrow',16)+'</button>':''}
        <button type="button" class="ol-close" aria-label="Close glass filter explorer" title="Close (Esc)" autofocus>${icon('close',19)}</button>
      </div>
    </header>
    <div class="ol-width ol-content">
      <div class="ol-intro">
        <div>
          <h2>Did the glass change over time?</h2>
          <p id="ol-description">NIST tracked the same three filters for 19 years. Choose a filter and compare each color of light with its reading in 1974.</p>
        </div>
        <div class="ol-controls">
          <fieldset class="ol-field">
            <legend>Nominal filter</legend>
            <div class="ol-switch ol-filter">
              ${nist.filters.map(f=>'<label><input type="radio" name="ol-filter" value="'+f.id+'"><span>'+f.nominalPercent+'%</span></label>').join('')}
            </div>
          </fieldset>
          <div class="ol-field">
            <label for="ol-limit">Teaching limit</label>
            <div class="ol-number">
              <span aria-hidden="true">±</span>
              <input id="ol-limit" inputmode="decimal" type="number" step="any" min="0" max="100" required aria-label="Teaching limit in percent" aria-describedby="ol-limit-help">
              <span aria-hidden="true">%</span>
            </div>
          </div>
          <p id="ol-limit-help" class="ol-sr">Set a maximum relative change from zero to one hundred percent. This is a learning exercise.</p>
          <p class="ol-error" role="alert" hidden>Enter a limit from 0 to 100%.</p>
        </div>
      </div>
      <div class="ol-deck">
        <section class="ol-card ol-history" aria-labelledby="ol-chart-title">
          <div class="ol-row ol-chart-head">
            <h3 id="ol-chart-title">Change from 1974</h3>
            <fieldset class="ol-switch ol-view" aria-label="Chart display">
              <label><input type="radio" name="ol-view" value="change" checked><span>Change</span></label>
              <label><input type="radio" name="ol-view" value="raw"><span>Readings</span></label>
            </fieldset>
          </div>
          <div class="ol-legend" role="group" aria-label="Highlight a wavelength">
            ${nm.map((wave,i)=>'<button type="button" data-wave="'+i+'" aria-pressed="false" aria-label="Highlight '+wave+' nanometers">'+swatch(i)+'<span>'+wave+'<span class="ol-nm"> nm</span></span><span class="ol-live-val" aria-hidden="true"></span></button>').join('')}
          </div>
          <div class="ol-plot">
            <svg class="ol-chart" role="img" aria-labelledby="ol-chart-title ol-alt" aria-describedby="ol-chart-hint" width="100%" height="100%"></svg>
            <div class="ol-hover" hidden></div>
          </div>
          <p id="ol-alt" class="ol-sr"></p>
          <div class="ol-year-row">
            <label class="ol-year-label" for="ol-year">Year <output for="ol-year" id="ol-cursor"></output></label>
            <button type="button" class="ol-step" data-step="-1" aria-label="Previous year">${icon('back')}</button>
            <input id="ol-year" type="range" min="${first}" max="${last}" step="1" aria-label="Comparison year" aria-describedby="ol-chart-hint">
            <button type="button" class="ol-step" data-step="1" aria-label="Next year">${icon('next')}</button>
          </div>
          <p class="ol-hint" id="ol-chart-hint">Drag the chart or use the year slider. Select a wavelength to trace it, then select it again to see all five.</p>
        </section>

        <section class="ol-card ol-report" aria-labelledby="ol-compare-title">
          <div class="ol-row ol-compare-head">
            <h3 id="ol-compare-title">Year comparison</h3>
            <span class="ol-counter"></span>
          </div>
          <table>
            <caption class="ol-sr">Percent of reference light transmitted at five wavelengths and relative change from 1974</caption>
            <thead><tr>
              <th scope="col"><abbr title="Wavelength in nanometers">nm</abbr></th>
              <th scope="col">${first}</th>
              <th scope="col" class="ol-end-year"></th>
              <th scope="col">Change</th>
            </tr></thead>
            <tbody>${nm.map((wave,i)=>`<tr data-row="${i}">
              <th scope="row"><button type="button" data-trace="${i}" aria-pressed="false" aria-label="Trace ${wave} nanometers">${swatch(i)} ${wave}</button></th>
              <td></td><td></td><td></td>
            </tr>`).join('')}</tbody>
          </table>
          <div class="ol-verdict" role="status" aria-atomic="true"></div>
        </section>
      </div>
      <div class="ol-bottom">
        <section class="ol-calculation" aria-labelledby="ol-example">
          <div>
            <div class="ol-kicker" id="ol-example">Reading the numbers</div>
            <h3 class="ol-change-title"></h3>
            <p class="ol-math"></p>
          </div>
          <div class="ol-method">
            <p><strong>Transmittance</strong> is the percentage of incoming light that passes through. The filter label is approximate. Each color has its own reading.</p>
            <p><strong>Wavelength</strong> identifies the light’s color here. One nanometer (nm) is a billionth of a meter.</p>
          </div>
        </section>
        <section class="ol-sources" aria-label="Evidence">
          <div>
            <div class="ol-kicker">NIST SP 260-116 · 1994</div>
            <p class="ol-locator"></p>
          </div>
          <div class="ol-links">
            <a class="ol-scan" target="_blank" rel="noopener noreferrer">${icon('paper',16)} Original table ${icon('external',15)}</a>
            <a class="ol-csv" href="/references/optics/measurements.csv" download="NIST-SRM930-set100.csv">${icon('download',16)} All 285 readings</a>
          </div>
        </section>
      </div>
      <p class="ol-fine">These are historical measurements of one filter set. The limit is a teaching choice and has no certification meaning.</p>
    </div>`
}

// A common relative scale makes the three filters directly comparable.
// In the absolute view use whole-percent ticks around the recorded range.
function axes(rows,relative){
  if(relative)return {min:-.2,max:.7,ticks:[-.2,0,.2,.4,.6]}
  const all=rows.flatMap(r=>r.readings.map(q=>q.percent))
  const min=Math.floor(Math.min(...all)-.13)
  const max=Math.ceil(Math.max(...all)+.13)
  return {min,max,ticks:Array.from({length:max-min+1},(_,i)=>min+i)}
}

function draw(svg,state){
  const {rows,view,year,focus,limit}=state
  const w=Math.round(svg.getBoundingClientRect().width)
  const h=Math.round(svg.getBoundingClientRect().height)
  const small=w<535
  const relative=view==='change'
  const {min,max,ticks}=axes(rows,relative)
  const left=relative ? (small?45:55) : (small?36:43)
  const right=w-(small?16:21), top=21, bottom=h-29
  const px=i=>left+(right-left)*i/(years.length-1)
  const py=v=>bottom-(v-min)/(max-min)*(bottom-top)
  const xCursor=px(year-first)
  const xTicks=w<470 ? 6 : w<780?3:2
  const selected=year-first
  let body=''
  const line=(x,y,x2,y2,cls)=>'<line class="'+cls+'" x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'"/>'
  const text=(x,y,value,anchor='middle',className='')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" class="'+className+'">'+value+'</text>'
  const value=q=>relative?q.relativePercent:q.percent

  if(relative && limit!==null){
    for(const boundary of new Set([limit,-limit])){
      if(boundary<min || boundary>max)continue
      const y=py(boundary)
      if(limit>0)body+='<rect x="'+left+'" y="'+(boundary>0?top:y)+'" width="'+(right-left)+'" height="'+Math.max(0,boundary>0?y-top:bottom-y)+'" fill="#ffb562" opacity=".045"/>'
    }
  }
  for(const t of ticks){
    const y=py(t)
    body+=line(left,y,right,y,t===0?'ol-baseline':'ol-grid')
    body+=text(left-9,y+4,relative?(t===0?'0':signed(t,1))+'%':t+'%','end')
  }
  years.forEach((y,i)=>{
    const x=px(i)
    if(i%xTicks===0) {
      body+=line(x,top,x,bottom,'ol-vertical')
      body+=text(x,h-7,y)
    }
  })
  if(relative && limit!==null){
    for(const boundary of new Set([limit,-limit])){
      if(boundary>=min && boundary<=max)body+=line(left,py(boundary),right,py(boundary),'ol-guide')
    }
  }
  body+=line(xCursor,top-5,xCursor,bottom,'ol-highlight')
  const order=nm.map((_,i)=>i).sort((a,b)=>Number(a===focus)-Number(b===focus))
  for(const i of order){
    const points=rows.map((row,j)=>[px(j),py(value(row.readings[i]))])
    const dim=focus!==null && focus!==i
    const width=focus===i?2.9:small?1.55:2
    body+='<g data-line="'+nm[i]+'" opacity="'+(dim ? .135 : 1)+'" fill="'+colors[i]+'">'
    body+='<polyline stroke="'+colors[i]+'" stroke-width="'+width+'" fill="none" stroke-linecap="round" stroke-linejoin="round" points="'+points.map(([x,y])=>x+','+y).join(' ')+'"/>'
    points.forEach(([x,y],j)=>{
      const active=selected===j
      const size=active ? (small ? .93 : 1.13) : (small ? .43 : .61)
      body+='<g transform="translate('+x+' '+y+') scale('+size+')" stroke="#0b1c26" stroke-width="'+(active?1.45:1.0)+'">'+markers[i]+'</g>'
    })
    body+='</g>'
  }
  // The selected year stays pinned even while a pointer previews another year.
  const xLabel=clamp(xCursor,left+18,right-18)
  body+='<rect x="'+(xLabel-22)+'" y="0" rx="5" width="44" height="19" fill="#234649"/>'
  body+=text(xLabel,13,year,'middle','ol-year-mark')
  svg.setAttribute('viewBox','0 0 '+w+' '+h)
  svg.innerHTML=body
  return {left,right,px}
}

export function opticsLens(request,onChoose){
  closePrior?.()
  const originalFocus=document.activeElement
  const state={...initial(request),view:'change',focus:null,rows:[]}
  const dialog=document.createElement('dialog')
  dialog.id='optics-lens'
  dialog.setAttribute('aria-labelledby','ol-title')
  dialog.setAttribute('aria-describedby','ol-description')
  dialog.innerHTML=template(typeof onChoose==='function')
  document.body.append(dialog)
  const $=s=>dialog.querySelector(s)
  const $$=s=>[...dialog.querySelectorAll(s)]
  const chart=$('.ol-chart'), plot=$('.ol-plot')
  const limit=$('#ol-limit'), slider=$('#ol-year'), hover=$('.ol-hover')
  const apply=$('.ol-use')
  let disposed=false, geometry, drag=null
  const observer=new ResizeObserver(()=>{ if(!disposed)renderChart() })

  function dispose(){
    if(disposed)return
    disposed=true
    closePrior=undefined
    observer.disconnect()
    if(dialog.open)dialog.close()
    dialog.remove()
    if(originalFocus?.isConnected && !document.querySelector('#optics-lens'))originalFocus.focus({preventScroll:true})
  }
  closePrior=dispose
  dialog.addEventListener('close',dispose,{once:true})
  dialog.addEventListener('cancel',e=>{ e.preventDefault();dispose() })
  $('.ol-close').addEventListener('click',dispose)
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation()
    if(e.key==='Escape'){
      e.preventDefault()
      dispose()
      return
    }
    if(!['INPUT','BUTTON','A','SUMMARY'].includes(e.target.tagName) && /^Arrow(Left|Right)$/.test(e.key)){
      e.preventDefault()
      chooseYear(state.year+(e.key==='ArrowRight'?1:-1))
    }
  })
  for(const event of ['keyup','wheel','pointerdown','pointermove','pointerup','click']){
    dialog.addEventListener(event,e=>e.stopPropagation(),{passive:true})
  }

  function selectedRequest(){
    return normalize({mode:'optics',filter:state.filter,year:state.year,limit:state.limit})
  }
  apply?.addEventListener('click',()=>{
    if(!limit.checkValidity() || state.limit===null){
      limit.reportValidity()
      return
    }
    const selected=selectedRequest()
    dispose()
    onChoose(selected)
  })

  function refreshSeries(){
    state.rows=years.map(year=>result({mode:'optics',year,filter:state.filter,limit:state.limit??0}))
  }
  function renderChart(){
    geometry=draw(chart,state)
    hover.hidden=true
  }

  function update(){
    const indexed=nist.filters.findIndex(f=>f.id===state.filter)
    const details=nist.filters[indexed]
    const report=state.rows[state.year-first]
    const relative=state.view==='change'
    const {largest,readings}=report
    const total=readings.filter(r=>Math.abs(r.relativePercent)<=state.limit).length
    const threshold=state.limit===null?'':limitText(state.limit)
    const verdict=$('.ol-verdict')
    const invalid=state.limit===null
    if(apply)apply.disabled=invalid
    limit.setAttribute('aria-invalid',String(invalid))
    $('.ol-error').hidden=!invalid
    slider.value=String(state.year)
    $('#ol-cursor').textContent=String(state.year)
    $$('[data-step]').forEach(b=>b.disabled=state.year+Number(b.dataset.step)<first||state.year+Number(b.dataset.step)>last)
    $('.ol-end-year').textContent=state.year===first?'Same year':state.year
    $('.ol-counter').textContent=invalid?'':total+' of 5 within limit'
    $('.ol-counter').dataset.state=report.answer?'within':'outside'
    $('.ol-counter').hidden=invalid
    $$('[data-wave]').forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(state.focus===i))
      b.classList.toggle('ol-dim',state.focus!==null&&state.focus!==i)
      b.querySelector('.ol-live-val').textContent=relative ? changeText(readings[i].relativePercent,state.limit) : percentage(readings[i].percent)
    })
    $$('[data-row]').forEach((tr,i)=>{
      const r=readings[i]
      const over=!invalid&&Math.abs(r.relativePercent)>state.limit
      const number=changeText(r.relativePercent,state.limit)
      tr.classList.toggle('ol-on',state.focus===i)
      tr.classList.toggle('ol-over',over)
      tr.querySelector('button').setAttribute('aria-pressed',String(state.focus===i))
      tr.cells[1].textContent=percentage(r.baseline)
      tr.cells[2].textContent=percentage(r.percent)
      tr.cells[3].textContent=number
      tr.cells[3].title=signed(r.relativePercent,8)+'%'+(invalid?'':over?' · Outside the limit':' · Within the limit')
      if(over)tr.cells[3].insertAdjacentHTML('beforeend','<span class="ol-sr"> outside the limit</span>')
    })
    const rel=changeText(largest.relativePercent,state.limit)
    const decision=invalid?'Choose a valid limit':report.answer?'Within ±'+threshold+'%':'Outside ±'+threshold+'%'
    const explanation=invalid?'Use a number from 0 to 100.':state.year===first?'Both columns show the same year. Move the year slider to see how the readings changed.':
      'The largest relative change was '+rel+' at '+largest.nm+' nm. Every wavelength must stay within the limit.'
    verdict.dataset.state=invalid?'blank':report.answer?'within':'outside'
    verdict.innerHTML='<h4>'+icon(invalid||!report.answer?'alert':'check',18)+decision+'</h4><p>'+explanation+'</p>'
    const selected=state.focus===null?largest:readings[state.focus]
    const relation=changeText(selected.relativePercent,state.limit)
    $('.ol-change-title').innerHTML=swatch(nm.indexOf(selected.nm))+' '+selected.nm+' nm <span>'+percentage(selected.baseline)+' '+icon('arrow',16)+' '+percentage(selected.percent)+'</span>'
    $('.ol-math').innerHTML='Subtract the 1974 reading to get <strong>'+signed(selected.points)+' percentage points</strong>. Divide this difference by '+monoDigits(selected.baseline)+' and multiply by 100 for a relative change of <strong>'+relation+'</strong>.'
    $('.ol-locator').textContent='Table '+details.table+' · p. '+(48+indexed)+' · Set 100, '+details.nominalPercent+'% filter'
    $('.ol-scan').href='https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication260-116.pdf#page='+(indexed+72)
    $('.ol-scan').setAttribute('aria-label','Open original NIST table '+details.table+' in a new tab (PDF)')
    $('#ol-chart-title').textContent=relative?'Change from 1974':'Light transmitted'
    const hint=relative&&!invalid&&state.limit<=.7 ? (state.limit>0&&state.limit<=.2 ? ' Dashed lines mark both limits.' : ' The dashed line marks the limit.') : ''
    $('.ol-hint').textContent='Drag to change the year. Select a color to trace it. Select it again to see all five.'+hint
    $('#ol-alt').textContent=state.filter+'% nominal glass, '+first+' to '+last+'. '+(relative?'Relative change':'Transmittance')+' at '+state.year+'. '+readings.map(r=>r.nm+' nm, '+(relative?changeText(r.relativePercent,state.limit):percentage(r.percent))).join('. ')
    renderChart()
  }

  limit.value=limitText(state.limit)
  $$('[name="ol-filter"]').forEach(radio=>{
    radio.checked=state.filter===radio.value
    radio.addEventListener('change',()=>{
      state.filter=radio.value
      refreshSeries()
      update()
    })
  })
  $$('[name="ol-view"]').forEach(radio=>radio.addEventListener('change',()=>{
    state.view=radio.value
    update()
  }))
  limit.addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault()
    const step=e.shiftKey ? .5 : .05
    const next=clamp((state.limit??0)+(e.key==='ArrowUp'?step:-step),0,100)
    limit.value=limitText(Number(next.toFixed(8)))
    limit.dispatchEvent(new Event('input'))
  })
  limit.addEventListener('input',()=>{
    state.limit=limit.validity.valid ? limit.valueAsNumber : null
    refreshSeries()
    update()
  })
  function chooseYear(year){
    const next=clamp(Math.round(year),first,last)
    if(next===state.year)return
    state.year=next
    update()
  }
  function trace(i){
    state.focus=state.focus===i?null:i
    update()
  }
  $$('[data-wave]').forEach((btn,i)=>btn.addEventListener('click',()=>trace(i)))
  $$('[data-row]').forEach((row,i)=>row.addEventListener('click',()=>trace(i)))
  $$('[data-step]').forEach(b=>b.addEventListener('click',()=>chooseYear(state.year+Number(b.dataset.step))))
  slider.addEventListener('input',()=>chooseYear(slider.valueAsNumber))

  function pointerIndex(e){
    const x=e.clientX-plot.getBoundingClientRect().left
    return clamp(Math.round((x-geometry.left)/(geometry.right-geometry.left)*(years.length-1)),0,years.length-1)
  }
  plot.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return
    drag=e.pointerId
    if(!e.padInput)plot.setPointerCapture(drag)
    hover.hidden=true
    if(e.pointerType==='mouse')slider.focus({preventScroll:true})
    chooseYear(years[pointerIndex(e)])
  })
  plot.addEventListener('pointermove',e=>{
    if(!e.isPrimary)return
    const i=pointerIndex(e)
    if(drag===e.pointerId){
      chooseYear(years[i])
    }else if(e.pointerType==='mouse'){
      const x=geometry.px(i)
      const reading=state.focus===null?null:state.rows[i].readings[state.focus]
      hover.dataset.caption=years[i]+(reading?'  ·  '+(state.view==='change'?changeText(reading.relativePercent,state.limit):percentage(reading.percent)):'')
      hover.style.left=x+'px'
      hover.classList.toggle('ol-left',x>plot.clientWidth/2)
      hover.hidden=years[i]===state.year
    }
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])plot.addEventListener(event,e=>{
    if(drag===e.pointerId)drag=null
    hover.hidden=true
  })
  plot.addEventListener('pointerleave',()=>{hover.hidden=true})
  dialog.showModal()
  refreshSeries()
  update()
  observer.observe(plot)
  return dialog
}
