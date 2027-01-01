import {outcomeDepth} from './depth-search.js'
import {isDepth} from '../depth.js'
import {isAccessory} from './item-hit.js'
import {surfaces} from '../worktop.js'
import {handButtons} from './hand.js'
import {visitorPanel,cameraDefaults} from '../comfort.js'
import {questionHint} from './inquiry.js'
import {modes,describe,nist,archive,result,duration,opticalChange} from '../model.js'
import {guide} from '../guide.js'
import {makerRow,searchTerms,countProducts} from './register.js'
import {productFor,plainName} from '../products.js'
import {landmarks} from './parts.js'
import {layoutFor} from '../scene/assemblies.js'
function assemblyButton(world,id,picked){
  return layoutFor(id,picked,world?.exhibits?.get(id)?.indexOf(picked))?`<button data-do="assembly" class="secondary">${icon('Layers3')} Assembly view</button>`:''
}
import {concepts} from '../concepts.js'
function explore(mode){
  if(!mode)return ''
  if(mode==='micro')return `<button type="button" class="lensLink" data-do="eyepiece">${icon('Eye',16)} Look through the eyepiece ${icon('ArrowUpRight',14)}</button><button type="button" class="lensLink" data-do="lens-micro">${icon('Scan',16)} Compare sandstone images ${icon('ArrowUpRight',14)}</button>`
  if(mode==='density')return `<button type="button" class="lensLink" data-do="lens-density">${icon('Droplets',15)} Explore density ${icon('ArrowUpRight',14)}</button>`
  if(mode==='archive')return `<button type="button" class="lensLink" data-do="lens-archive">${icon('BookOpen',15)} Explore the five stages ${icon('ArrowUpRight',14)}</button>`
  return `<button type="button" class="lensLink" data-do="lens-${mode}">${icon('ChartSpline',16)}
    ${mode==='water'?'Compare two depths':'Explore 19 years of readings'} ${icon('ArrowUpRight',14)}</button>`
}
export function glossary(){
  return `<label class="find">${icon('Search')}<input id="glossaryFind" autocomplete="off" placeholder="Find a term or question" aria-label="Search terms"></label>
   <div class="guideGlossary">${[...concepts].sort((a,b)=>a.title.localeCompare(b.title)).map(c=>`<details class="concept" data-terms="${esc(c.questions.join(' ').toLowerCase())}">
    <summary>${esc(c.title)}${icon('ChevronDown',16)}</summary>
    <p>${esc(c.body)}</p>
    <div class="line wide">${sources(c.refs)}<button data-do="inspect-${c.target}" class="linkBtn">${icon('Focus',14)} See object</button></div>
    </details>`).join('')}</div>
    <p id="noConcepts" hidden>No matching concepts. Try one word.</p>`
}
import {verdict} from './guidebook.js'
import {icon,btn,esc,sources,iris,time,modeIcons,modeSub} from './shared.js'
function placedDetails(o,actions){
  const {item,side,u,v,a}=o
  const t=surfaces[side],r=item.record
  return `${makerRow(item.id,item.node,r)}
    <p class="lead">${esc(r.match)}</p>
    <div class="actionList">
      <button data-do="arrange-${item.code}" class="primary">${icon('PackageOpen')} Edit placement</button>
      <button data-do="hold-${item.code}" class="secondary">${icon('Hand')} Hold in view</button>
      ${['desk','rack'].includes(item.id)?'':actions.map(({label},i)=>`<button data-do="act-${i}" class="secondary">${icon('Hand')} ${esc(label)}</button>`).join('')}
      <button data-do="putback-${item.code}" class="secondary">${icon('RotateCcw')} Return to original spot</button>
    </div>
    <h4>${t.name} worktop</h4>
    <p>The centre sits ${Math.round(u+t.width/2)} mm from the left edge and ${Math.round(t.depth/2-v)} mm from the front of the marked area. Rotation is ${Math.round(a*10)/10}°. Positions last until reload.</p>
    <h4>Model detail</h4><p>${esc(r.limit)}</p>
    <div class="line">${sources(r.refs)}</div>`
}
function detailOfPart(id,world,picked,r,cell,actions){
  const card=guide[id]
  const paper=r.key==='maul'&&id==='rack'
  const note=cell?'This is row '+cell[0]+', column '+cell.slice(1)+'. The position identifies a place in this rack. To find out what a tube contains, you would need a separate record.':
    paper?'This page shows the 1974 reference readings for three glass filters. Pick it up to read the five colours, or open the chart to see what happened in later years.':r.match
  const canHold=['maul','jotter','rush'].includes(r.key)
  const controls=cell==='A2'||['rush','clips','hand','chart','console','samplewheel','stand','case','tap','dry'].includes(r.key)
  return `${r.grade==='note'?'<p class="tag">Illustrative detail</p>':makerRow(id,picked,r)}<p class="lead">${esc(note)}</p>
    <div class="actionList">
      ${canHold?handButtons(world,id,picked,r.key):''}
      ${controls?actions.map(({label},i)=>`<button data-do="act-${i}" class="primary">${icon('Hand')} ${esc(label)}</button>`).join(''):''}
      ${landmarks[id]?`<button data-do="study" class="secondary">${icon('Orbit')} Rotate in 3D</button>${assemblyButton(world,id,picked)}<button data-do="drawing" class="secondary">${icon('PencilRuler')} Object drawing</button>`:''}
      ${paper?`<button data-do="lens-optics" class="secondary">${icon('ChartSpline')} Filter history</button>`:''}
    </div>
    ${id==='microscope'?explore('micro'):''}
    <h4>${esc(card.title)}</h4><p>${esc(card.what)}</p>
    <h4>Model detail</h4><p>${esc(r.limit)}</p>
    <div class="line">${sources(r.refs)}<button data-do="inspect-${id}" class="linkBtn">${icon('Focus',14)} Whole exhibit</button></div>`
}
export function inspect(id,world,picked,record,onTop,cell=''){
  const card=guide[id]
  const actions=world.actions.get(id)||[]
  if(onTop)return placedDetails(onTop,actions)
  if(cell||isAccessory(id,picked,record))return detailOfPart(id,world,picked,record||productFor(id,picked),cell,actions)
  const cta={terminal:['experiments','New request'],desk:['log','Review runs'],reader:['optics','Optical experiment'],arm:['optics','Optical experiment'],water:['water','Water experiment'],balance:['density','Mass experiment'],cylinder:['density','Mass experiment']}[id]
  return `${makerRow(id,picked,record)}<p class="lead">${card.what}</p>
  ${id==='room'?`<button data-do="cutaway" class="qentry">${icon('House')} Furnished cutaway ${icon('ChevronRight',15)}</button>`:''}
  ${id==='water'?`<button data-do="depth" class="qentry">${icon('GitBranch')} Find where half the light remains ${icon('ChevronRight',15)}</button>`:''}
  <div class="actionList">${landmarks[id]?`<button data-do="study" class="secondary">${icon('Orbit')} Rotate in 3D</button>${assemblyButton(world,id,picked)}<button data-do="drawing" class="secondary">${icon('PencilRuler')} Object drawing</button>`:''}${handButtons(world,id,picked,record?.key)}${actions.map(({label},i)=>`<button data-do="act-${i}" class="primary">${icon('Hand')} ${esc(label)}</button>`).join('')}${cta?`<button data-do="${cta[0]}" class="secondary">${icon('ArrowUpRight')} ${cta[1]}</button>`:''}</div>
  ${['bench','island','glass','bottles','ppe'].includes(id)?`<button type="button" class="lensLink" data-do="arrange">${icon('PackageOpen',16)} Arrange a worktop ${icon('ArrowUpRight',14)}</button>`:''}
  ${explore(({screen:'micro',microscope:'micro',scope:'micro',balance:'density',cylinder:'density',water:'water',reader:'optics',filter:'optics',rack:'optics'})[id])}
  <h4>Why it’s here</h4><p>${card.why}</p>
  <h4>Look closer</h4><p>${card.detail}</p>
  <div class="scaleInfo">${icon('Ruler')}<span>${card.scale}</span></div>
  <div class="line">${sources(card.sources)}<button data-do="look-${id}" class="linkBtn">${icon('Focus',14)} Center view</button></div>`
}
const options=(list,val,unit='')=>list.map(v=>`<option value="${v}" ${val==v?'selected':''}>${v}${unit}</option>`).join('')
export function setup(request,active){
  const {mode,filter,year,length,limit,first,second}=request
  const m=modes[mode]
  const temperatures=Array.from({length:41},(_,i)=>i)
  const controls=mode==='density'?`<div class="fields pairFields">
    <label>Case A<select name="first">${options(temperatures,first,' °C')}</select></label>
    <label>Case B<select name="second">${options(temperatures,second,' °C')}</select></label></div>
    <p class="faint">The model compares two equal 100 mL volumes of air-free water. Temperatures are inputs to a published equation.</p>`:
    mode==='optics'?`<div class="fields">
    <label>Filter label<select name="filter">${options(['10','20','30'],filter,'%')}</select></label>
    <label>Compare to 1974<select name="year">${options([...nist.years].reverse(),year)}</select></label>
    <label>Limit, relative %<select name="limit">${options([...new Set([.05,.1,.25,.5,1,2,limit])].sort((a,b)=>a-b),limit,'%')}</select></label></div>
    <p class="faint">The limit is your comparison rule. The report flags any color whose relative change exceeds it.</p>`:
    mode==='water'?`<label class="lengthLabel">Water path <output id="distance">${length.toFixed(1)} m</output><input type="range" min=".1" max="5" step=".1" value="${length}" name="length"></label><p class="faint">The display calculates how much light survives absorption at 61 wavelengths. The tablet illustrates the distance you choose.</p>`:
    `<p class="faint">A retrospective review across eight sources. The archive uses your project’s stages for organizing evidence. It does not predict drug success or order experiments.</p><ol class="chapters">${archive.map(c=>`<li><b>0${c.stage}</b>${c.title}</li>`).join('')}</ol>`
  return `${active?'':`<button data-do="demo" class="listenAll demoPanel">${icon('AudioLines',16)} Play all four with Iris <small>4:05</small>${icon('ChevronRight',14)}</button>`}
  <div class="experimentList">${Object.entries(modes).map(([id,a])=>`<button data-do="${id}" class="${id===mode?'picked':''}">${icon(modeIcons[id],23)}<div><strong>${a.label}</strong><small>${modeSub[id]} · ${time(duration(id))}</small></div>${icon(id===mode?'CircleDot':'ChevronRight',18)}</button>`).join('')}</div>
  ${mode==='optics'?`<button data-do="investigate" class="qentry">${icon('GitBranch')} Find the first year outside ${icon('ChevronRight',15)}</button>`:mode==='water'?`<button data-do="depth" class="qentry">${icon('GitBranch')} Find where half the light remains ${icon('ChevronRight',15)}</button>`:''}<h3>${m.subtitle}</h3>
  <button data-do="full-visit/full" class="qentry">${icon('Footprints')} Full visit with Iris · 12:04 ${icon('ChevronRight',15)}</button>
  <button data-do="oncology" class="qentry" title="KEYNOTE-177 · Y">${icon('BookMarked')} Cancer study · Reading room ${icon('ChevronRight',15)}</button>
  <form id="request">${controls}
  <div class="line modeRefs"><span>${m.source}</span>${sources(mode==='archive'?archive.flatMap(c=>c.sources):mode==='water'?['water-01','water-02']:mode==='density'?['water-04']:['optics-01','optics-02'])}</div>
  ${active?'<p class="warning">Finish or stop the active run before starting another.</p><button class="secondary full" data-do="live" type="button">Return to run</button>':`<button class="primary full" type="submit">${icon('Play')} ${mode==='archive'?'Start review':'Start run'}</button>`}
  </form>
  <div class="experimentExtras">${explore(mode)}<button class="linkBtn" data-do="cue-add">${icon('Plus',15)} Add to playlist</button></div>
  <details class="apiBox"><summary>${icon('Terminal',16)} Send via local API ${icon('ChevronDown',14)}</summary>
  <p>Run this in Terminal while the local server is open. Follow the returned ID using GET /api/runs/{id}.</p>
  <pre id="snippet"></pre><button class="linkBtn" data-do="copy">${icon('Copy',14)} Copy request</button></details>`
}
export function activity(s){
  const d=describe(s)
  const c=s.mode==='archive'&&s.step>0?archive[s.step-1]:null
  return `<div class="line wide"><small class="tag">${s.mode==='archive'&&s.step?'Stage 0'+(s.step-1):'STEP 0'+(s.step+1)+' / 06'}</small><span class="tag muted">${s.id||'Preview'}</span></div>
  <h2>${d.title}</h2>${c?`<h3>${c.question}</h3>`:''}
  <p class="lead">${d.body}</p>
  <h4>Why it matters</h4><p>${d.why}</p>
  ${d.limit?`<div class="scaleInfo">${icon('Info')}<span>${d.limit}</span></div>`:''}
  <div class="line">${sources(d.source)}<button class="linkBtn" data-do="follow">${icon('Focus',14)} Follow run</button></div>
  ${s.mode==='archive'?explore('archive'):''}<div class="hr"></div><h4>Timeline</h4><div class="timeline">${modes[s.mode].short.map((name,i)=>`<button data-do="step-${i}" class="${s.step===i?'current':i<s.step?'past':''}"><span>${i<s.step?icon('Check',13):i+1}</span> ${name}${icon('ChevronRight',14)}</button>`).join('')}</div>`
}
export function logbook(list){
  if(!list.length)return `<div class="empty">${icon('NotebookTabs',38)}<h2>No runs yet</h2><p>Start a run here or send a local API request. Inputs, events and reports will appear here.</p><button class="primary" data-do="experiments">New request</button></div>`
  return `<div class="line wide"><button class="linkBtn" data-do="cue-list">${icon('List',14)} Playlists</button><button class="linkBtn" data-do="cue-compare">${icon('ChartNoAxesCombined',14)} Compare reports</button></div>
   <p class="faint">Recent requests on this computer. Open a row for its evidence, event history and exports.</p><div class="runRows">${list.map(j=>`<button data-do="job-${j.id}"><div><small>${j.id} · ${new Date(j.startedAt).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small><strong>${isDepth(j.request)?'Half the light · '+j.request.nm+' nm':j.find?'Year search · '+j.request.year:modes[j.request.mode].label}</strong></div><span class="state ${j.status}">${j.status}</span>${icon('ChevronRight',14)}</button>`).join('')}</div>`
}
function chart(rows){
  const pts=rows.map(({percent:p},i)=>[i*300/(rows.length-1),128-p*1.25])
  const coords=pts.map(pt=>pt.join(',')).join(' ')
  return `<svg class="chart" viewBox="-4 -10 308 165" aria-label="Percentage of light remaining from blue to red"><defs><linearGradient id="visible"><stop stop-color="#8579ed"/><stop offset=".2" stop-color="#6ac1ff"/><stop offset=".45" stop-color="#67edb6"/><stop offset=".72" stop-color="#ffd086"/><stop offset="1" stop-color="#fa7f71"/></linearGradient></defs>
  <path d="M0 3H300M0 65.5H300M0 128H300" stroke="#fff3" stroke-dasharray="3 4"/>
  <polygon points="0,128 ${coords} 300,128" fill="url(#visible)" opacity=".15"/><polyline points="${coords}" fill="none" stroke="url(#visible)" stroke-width="2.6"/>
  <g fill="#c6d6de" font-size="10"><text x="0" y="146">400 nm</text><text x="150" y="146" text-anchor="middle">550 nm</text><text x="300" y="146" text-anchor="end">700 nm</text><text x="300" y="-1" text-anchor="end">100%</text><text x="0" y="124">0%</text></g></svg>`
}
function outcome(r,j){
  if(r.records)return `<p class="lead">${r.notice}</p>${explore('archive')}${r.records.map(c=>`<details class="paper"><summary>${c.stage} · ${c.title}${icon('ChevronDown',15)}</summary><h4>${c.question}</h4><p>${c.finding}</p><p>${c.why}</p><p class="faint">${c.limit}</p>${sources(c.sources)}</details>`).join('')}`
  if(j.request.mode==='density'){
    return `<h3>${esc(r.question)}</h3><div class="resultText">${verdict(r)}</div>
     <div class="scrollTable"><table><thead><tr><th>Case</th><th>°C</th><th>kg / m³</th><th>g / 100 mL</th></tr></thead>
     <tbody>${r.readings.map((pt,i)=>`<tr><td>${i?'B':'A'}</td><td>${pt.celsius}</td><td>${pt.kgM3.toFixed(3)}</td><td>${pt.grams.toFixed(4)}</td></tr>`).join('')}</tbody></table></div>
     <p class="faint">${esc(r.notice)}</p>${sources(r.sources)}`
  }
  const water=j.request.mode==='water'
  return `<h3>${esc(r.question)}</h3><div class="resultText">${verdict(r)}</div>
  ${water?chart(r.readings):''}
  <div class="scrollTable"><table><thead>${water?'<tr><th>nm</th><th>Absorption / m</th><th>Remaining</th></tr>':`<tr><th>nm</th><th>1974</th><th>${j.request.year}</th><th>Change¹</th></tr>`}</thead><tbody>
  ${r.readings.map(a=>water?`<tr><td>${a.nm}</td><td>${a.perMetre}</td><td>${a.percent.toFixed(3)}%</td></tr>`:`<tr><td>${a.nm}</td><td>${a.baseline.toFixed(2)}%</td><td>${a.percent.toFixed(2)}%</td><td class="${Math.abs(a.relativePercent)>r.limit?'warn':''}">${opticalChange(a.relativePercent,r.limit)}%</td></tr>`).join('')}</tbody></table></div>
  <p class="faint">${water?r.formula+'. '+r.notice:'¹ Relative change from 1974. Compared before rounding. NIST SRM 930, set 100, nominal '+j.request.filter+'% filter, table '+r.table+'.'}</p>${sources(r.sources)}`
}
export function record(j,active){
  const r=j.result
  return `<div class="line wide"><span class="tag">${j.id}</span><span class="state ${j.status}">${j.status}</span></div><h2>${j.depth?'Half the light':modes[j.request.mode].label}</h2>
  ${questionHint(j)}${r?.depth?outcomeDepth(r):r?outcome(r,j):`<p>${j.status==='canceled'?'This request ended before a result was recorded.':'The report becomes available when the run finishes.'}</p>`}
  ${r?.depth?`<button class="secondary full" data-do="depth-csv">${icon('Download',15)} Download search history · CSV</button>`:''}
  <div class="line exportRow"><button class="secondary" data-do="json">${icon('Download',15)} JSON</button>
  ${r?.readings?`<button class="secondary" data-do="csv">${icon('Download',15)} ${r.depth?'Spectrum':'CSV'}</button>`:''}
  ${!active?`<button class="primary" data-do="replay">${icon('RotateCcw',15)} Replay</button>`:'<button class="primary" data-do="live">View live</button>'}</div>
  ${r?.readings?`<div class="experimentExtras">${r.depth?'':explore(j.request.mode)}<button class="linkBtn" data-do="cue-compare-${j.id}">${icon('ChartNoAxesCombined',14)} Compare reports</button></div>`:''}
  ${j.series?`<p class="faint">Playlist ${j.series.id} · Run ${j.series.position} of ${j.series.total}${j.series.skipped?' · '+j.series.skipped+' skipped':''}</p>
  ${j.series.nextId?`<button class="linkBtn" data-do="job-${j.series.nextId}">Next report ${j.series.nextId} ${icon('ArrowRight',14)}</button>`:''}`:''}
  ${j.series?.investigation?`<h4>Search request</h4><pre>POST /evaluate\n${esc(JSON.stringify(j.series.investigation.request,null,2))}</pre>
  <button class="linkBtn" data-do="investigate">${icon('Search',14)} Ask a new question</button>`:''}
  <h4>${j.series?'Replay inputs':'Original request'}</h4><pre>${j.series?'':'POST /evaluate\n'}${esc(JSON.stringify(j.request,null,2))}</pre>
  <h4>Event log</h4>
  <div class="events">${j.events.map(e=>`<div><span>${new Date(e.at).toLocaleTimeString()}</span>${esc(e.label||e.type)} ${e.type==='speed'?e.value+'×':''}</div>`).join('')}</div>
  <button class="linkBtn" data-do="log">${icon('ArrowLeft',15)} All runs</button>`
}
export function catalog(walk=false){
  return `<button type="button" class="makerLink" data-do="products">${icon('ScanLine')}<span><b>Equipment register</b><small>${countProducts()} records · Brands, models and scale</small></span>${icon('ArrowUpRight',17)}</button><button type="button" class="lensLink" data-do="props">${icon('Hand',16)} Objects you can hold ${icon('ArrowUpRight',14)}</button><button type="button" class="lensLink" data-do="drawings">${icon('PencilRuler',16)} Drawings · 179 sheets ${icon('ArrowUpRight',14)}</button><label class="find">${icon('Search')}<input id="find" autocomplete="off" placeholder="Find a brand, model or fixture" aria-label="Search exhibits"></label>
  <div class="walkSwitch" role="group" aria-label="Travel to an exhibit"><button data-do="select-focus" aria-pressed="${!walk}">${icon('Focus',16)} Go straight there</button><button data-do="select-walk" aria-pressed="${walk}">${icon('Footprints',16)} Walk there</button></div>
  <div id="catalog">${Object.entries(guide).map(([id,v],i)=>`<button class="catalogRow" data-do="inspect-${id}" data-find="${esc((v.title+' '+v.what+' '+id+' '+searchTerms(id)).toLowerCase())}"><span>${String(i+1).padStart(2,'0')}</span><div>${v.title}${productFor(id)?`<small>${esc(plainName(productFor(id)))}</small>`:''}</div>${icon('ChevronRight',15)}</button>`).join('')}</div><p id="noMatches" hidden>No matching exhibits.</p>`
}
export function help(quality,voice,sounds,visitor=cameraDefaults){
  return `<h3>Start with the optical bench</h3>
  <p>Take a guided tour or choose <strong>Glass replay</strong> to follow a request. Select a step to revisit it or press I to ask why it matters.</p>
  <div class="visitFinish"><button class="primary" data-do="tour-0">Guided tour ${icon('ArrowRight')}</button><button class="linkBtn" data-do="start">${icon('Play',15)} Glass replay · 52s</button></div><div class="line wide guideGlossary"><button data-do="glossary" class="linkBtn">${icon('BookOpen',15)} Glossary</button>
    <button data-do="admin" class="linkBtn">${icon('Activity',15)} Run console</button></div>
    <div class="shortcuts">${[['W A S D','Walk'],['T','Guided tour'],['R','360° renders'],['Q','Measure between surfaces'],['G','Glossary'],['K','Run console'],['O','Open a virtual camera'],['Drag · ↑ ↓ ← →','Look around'],['L','Mouse look · Esc to release'],['Scroll','Zoom'],['Click · E','Inspect object'],['Hold · drag','Move doors, seats, blinds or drawers'],['U','Hold a prop in view'],['J','Arrange a worktop'],['1:1','Life size in Rotate in 3D'],['C · X','Crouch · Crawl'],['Shift','Walk faster'],['M','Floor plan'],['F','Follow run'],['Space','Play or pause'],['I','Ask Iris'],['V','Speak · tap again to send'],['N','Room sounds'],['H','Hide or show controls'],...(window.monetaPano?[["P","Align screens"],...(window.monetaPano.screens?[]:[["B","Switch laptop view"]]),["0","Reset zoom"]]:[]),['Esc','Back']].map(([a,b])=>`<div><kbd>${a}</kbd><span>${b}</span></div>`).join('')}</div>
  <button type="button" id="controllerOpen" class="setting" data-do="controller">Controller &amp; vibration <b>Menu · F8</b>${icon('ChevronRight',15)}</button>
  <h4>Watch or read</h4>
  <button class="setting" data-do="sphere">${icon('Orbit')} 360° renders <b>8 viewpoints</b>${icon('ChevronRight',15)}</button>
  <div class="resourceLinks">
    <a target="_blank" rel="noopener" href="/screens.html">${icon('Monitor',16)} Set up screens ${icon('ArrowUpRight',14)}</a>
    <a target="_blank" rel="noopener" href="/#first-visit/full">${icon('Play',16)} Full visit · 12:04 ${icon('ArrowUpRight',14)}</a>
    <a target="_blank" rel="noopener" href="/film">${icon('Play',16)} Walkthrough · 0:40 ${icon('ArrowUpRight',14)}</a>
  </div>
  <h4>View settings</h4>
  <button class="setting" data-do="look">${icon('Crosshair')} Mouse look <b>L</b>${icon('ChevronRight',15)}</button>
  <p class="faint">Move the mouse to turn. Click a labeled control to use it or press E to inspect. Press Esc to release. Some browsers steer toward the pointer when capture is unavailable.</p>
  ${visitorPanel(visitor)}
  <button class="setting" data-do="quality">${icon('Layers')} Rendering <b>${window.monetaPano?'Panorama':quality==='studio'?'Studio':'Fast'}</b>${icon('ChevronRight',15)}</button>
  <button class="setting" data-do="sound">${icon(sounds?.on?'Volume2':'VolumeX')} Room sounds <b>${sounds?.on?'On':'Off'}</b>${icon('ChevronRight',15)}</button>
  <button class="setting" data-do="voice">${icon(voice.on?'Volume2':'VolumeX')} Narration <b>${voice.on?'On':'Off'}</b>${icon('ChevronRight',15)}</button>
  <p class="faint">Room sounds follow your position and soften while Iris speaks. At 1× or slower Iris can narrate each step. The microphone requires a separate local speech model. Questions are matched to this guide locally. Audio and conversation text stay out of the run log.</p>
  <h4>About Moneta</h4><p>We scaled Babraham’s ScaleLab 6 floor plan to the advertised 600 ft² to estimate room dimensions. The model uses published product sizes. The review office, equipment choices and motion are illustrative. No physical devices or live samples are connected. ${sources(['rooms-14','rooms-01'])}</p>
  <p>The case file uses five stages of discovery evidence. It reviews separate studies. It cannot provide medical advice, authorize research or assess a new molecule.</p>
  <p class="faint">FR3 geometry © Franka Robotics GmbH · Apache 2.0. Interior references © their owners. See Sources for credits and rights. This local study is unaffiliated with the campus and manufacturers.</p>
  <button data-do="sources" class="linkBtn">${icon('LibraryBig',15)} Browse sources</button>`
}
