import {absorption,describe,stepLabels} from '../model.js'
import {esc,icon,sources} from './shared.js'
import './depth-search.css'

const metres=n=>n.toFixed(1)+' m'
const remaining=p=>p.toFixed(2)+'%'
const ask=()=>'<button class="linkBtn" data-do="chat">'+icon('Sparkles',15)+' Ask Iris</button>'
const spectrum=()=>'<button class="linkBtn" data-do="lens-water" aria-label="Compare paths in the spectrum explorer">'+icon('Waves',16)+' Compare paths</button>'
const reference=()=>`<div class="hl-reference"><span>Pope &amp; Fry · 1997</span>${sources([absorption.source])}</div>`

export function setupDepth(nm=650,active=false){
  const selected=absorption.rows.find(([wave])=>wave===Number(nm))?.[0]??650
  const options=absorption.rows.map(([wave])=>
    `<option value="${wave}"${wave===selected?' selected':''}>${wave} nm</option>`).join('')
  return `<section class="halfLight">
    <form id="depthRequest" style="--hl-position:${(selected-400)/3}%">
      <h3>At <output id="depthNm" for="hl-wave">${selected} nm</output>, how far does light travel in pure water before half or less remains?</h3>
      <label class="hl-wave" for="hl-wave">
        <span>Wavelength<small>In nanometres (nm)</small></span>
        <select id="hl-wave" name="nm">${options}</select>
      </label>
      <div class="hl-spectrum" aria-hidden="true"><i></i><span>400 nm</span><span>550 nm</span><span>700 nm</span></div>
      ${active?`<p class="warning">Finish or stop the active run before starting a search.</p>
        <button class="secondary full" type="button" data-do="live">View live run</button>`:
        `<button class="primary full" type="submit" data-do="submit-depth">${icon('Play',16)} Start search <small>0:41</small></button>`}
    </form>
    <div class="hl-explain">
      ${icon('Search',18)}<div><strong>Start at 5.0 m</strong>
        <p>Water absorbs more light over a longer path. If more than half remains at 5.0 m, every shorter path leaves even more.</p></div>
      ${icon('GitBranch',18)}<div><strong>Let each answer choose the next path</strong>
        <p>Otherwise, narrow the range until you find the first 0.1 m step with 50% or less left.</p></div>
    </div>
    <p class="hl-note">The model uses published absorption data. It leaves out scattering and reflections.</p>
    ${reference()}
    <div class="hl-actions">${spectrum()}${ask()}</div>
    <details class="apiBox"><summary>${icon('Terminal',16)} Ask via local API ${icon('ChevronDown',14)}</summary>
      <pre id="snippet"></pre><button class="linkBtn" data-do="copy">${icon('Copy',14)} Copy request</button>
    </details>
  </section>`
}

// A turn in the search can finish on the distance just BEFORE the answer.
// Read both neighbours from the recorded checks. Never infer test results
// from the coefficient or an unobserved, future part of the trace.
function readout(d){
  const last=d.trace.at(-1)
  let a,b,note=''
  if(!last){
    a=['Target','≤ 50%']
    b=['First check',metres(d.next)]
  }else if(d.status==='testing'){
    a=['Left at '+metres(last.length),remaining(last.percent)]
    b=[last.length>d.next?'Try shorter':'Try longer',metres(d.next)]
    note='Half remains somewhere between '+(d.lo?metres(d.lo):'the start')+' and '+metres(d.hi)+'.'
  }else if(d.status==='outside'){
    a=['Longest path',metres(last.length)]
    b=['Light left',remaining(last.percent)]
    note='More than half remains throughout the search range.'
  }else{
    const before=d.trace.find(p=>p.length===d.lo)
    const first=d.trace.find(p=>p.length===d.hi)
    a=['First step',metres(d.hi)]
    b=['Light left',remaining(first.percent)]
    note='At '+metres(before.length)+', one step earlier, '+remaining(before.percent)+' remains.'
  }
  const stat=([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`
  return `<div class="hl-readout" role="status" aria-atomic="true" data-depth-state="${d.status}">
    ${stat(a)}${icon('ArrowRight',17)}${stat(b)}
    ${note?`<p>${note}</p>`:''}
  </div>`
}

function traceChart(d){
  if(!d.trace.length)return ''
  // The actual percentage text and next distance are the accessible
  // equivalent of every bar. Length always encodes a fraction of 100%.
  const rows=d.trace.map((row,i)=>{
    const selected=d.status==='found'?row.length===d.hi:i===d.trace.length-1
    // The chosen bound encodes the decision before percentage rounding.
    return `<tr class="${row.length===row.lo?'hl-more':'hl-half'}${selected?' hl-selected':''}">
      <th scope="row"${selected&&d.status==='found'?' aria-label="Check '+(i+1)+', first step with half or less"':''}>${i+1}</th>
      <td>${metres(row.length)}</td>
      <td aria-hidden="true"><span class="hl-bar"><i style="width:${row.percent}%"></i></span></td>
      <td>${remaining(row.percent)}</td>
      <td>${row.next===null?'Stop':metres(row.next)}</td>
    </tr>`
  }).join('')
  return `<div class="hl-trace">
    <table><caption>Checks in order</caption>
      <thead><tr><th scope="col" aria-label="Check">#</th><th scope="col">Path</th>
        <th aria-hidden="true">50%</th><th scope="col">Light left</th><th scope="col">Next</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="hl-key"><span class="hl-more">Over half</span><span class="hl-half">Half or less</span></div>
  </div>`
}

export function progressDepth(s){
  const d=s.depth,story=describe(s)
  // The decision already gives the latest figures in steps 3 and 4.
  const body=!d.trace.length||s.step===4
  return `<section class="halfLight hl-progress">
    <div class="line wide"><small class="tag">Step 0${s.step+1} / 06 · <span>${d.nm} nm</span></small><span class="tag muted">${esc(s.id||'Preview')}</span></div>
    <h2>${esc(story.title)}</h2>
    ${body?`<p class="lead">${esc(story.body)}</p>`:''}
    ${readout(d)}
    <p class="hl-why"><strong>Why?</strong> ${esc(story.why)}</p>
    ${traceChart(d)}
    <div class="hl-actions">${sources(story.source)}${ask()}<button class="linkBtn" data-do="follow">${icon('Focus',14)} Follow run</button></div>
    <h4>Timeline</h4>
    <div class="timeline">${stepLabels(s).map((name,i)=>`<button data-do="step-${i}" class="${i===s.step?'current':i<s.step?'past':''}"${i===s.step?' aria-current="step"':''}>
      <span>${i<s.step?icon('Check',13):i+1}</span> ${esc(name)}${icon('ChevronRight',14)}</button>`).join('')}</div>
  </section>`
}

export function outcomeDepth(r){
  const d=r.depth
  const beyond=d.status==='outside'
  const estimate=beyond?d.continuous.toPrecision(3):d.continuous.toFixed(3)
  return `<section class="halfLight hl-result">
    <h3>${esc(r.question)}</h3>
    ${readout(d)}
    ${traceChart(d)}
    <p class="hl-note">The dashed line marks 50%. The search compares values before rounding.</p>
    <h4>Where exactly half remains</h4>
    <p>Divide ln(2), about 0.693, by the absorption coefficient per metre at ${d.nm} nm.</p>
    <div class="hl-equation">ln(2) ÷ ${d.perMetre} ≈ <strong>${estimate} m</strong></div>
    <p>${beyond?'This estimate extends beyond the 5.0 m search limit. The search never checked that far.':
        'The equation allows any distance. Rounding up to the next 0.1 m step gives the search result.'}</p>
    <p class="hl-note">The model includes absorption alone. It leaves out scattering, reflections and instrument losses.</p>
    ${reference()}
    <div class="hl-actions"><button class="linkBtn" data-do="depth">${icon('Search',15)} New search</button>${spectrum()}${ask()}</div>
  </section>`
}
