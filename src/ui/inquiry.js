import './inquiry.css'
import {opticalChange} from '../model.js'
import {choiceNote} from '../inquiry.js'
import {icon,sources,esc} from './shared.js'
export function questionForm(last,active){
  const filter=last.filter||'10',limit=last.limit??.5
  const options=(xs,v)=>xs.map(x=>`<option value="${x}" ${x==v?'selected':''}>${x}%</option>`).join('')
  return `<div class="qmark">${icon('Search',19)} Search the NIST archive</div>
    <h2>Which year crossed the limit first?</h2>
    <p>Ask Moneta to choose the records for you. It will compare each year with 1974, then replay the most informative years at the optical bench.</p>
    <form id="inquiry">
      <div class="fields pairFields"><label>Glass filter<select name="filter">${options(['10','20','30'],filter)}</select></label>
        <label>Relative limit<select name="limit">${options([...new Set([0,.05,.1,.25,.5,.6,1,2,limit])].sort((a,b)=>a-b),limit)}</select></label>
      </div>
      ${active?'<p class="warning">Finish the current run before asking a new question.</p><button class="secondary full" data-do="live" type="button">Watch current run</button>':`<button class="primary full" type="submit">${icon('Play',16)} Find and replay</button>`}
    </form>
    <div class="qbranches">
      <div>${icon('GitBranch')}<div><strong>If a year crosses</strong><span>Replay the year before, then the first year outside. Up to 1 min 44 s at normal speed.</span></div></div>
      <div>${icon('ChartNoAxesCombined')}<div><strong>If every year stays inside</strong><span>Replay the single year with the largest change. 52 seconds at normal speed.</span></div></div>
    </div>
    <p class="faint">The limit is a teaching choice. Values exactly on the limit count as inside. The search reads existing records. No new measurements are made.</p>
    <div class="line wide">${sources(['optics-01'])}<button class="linkBtn" data-do="optics">Choose a year instead ${icon('ChevronRight',14)}</button></div>
    <details class="apiBox"><summary>${icon('Terminal',16)} Ask via local API ${icon('ChevronDown',14)}</summary>
      <pre id="snippet"></pre><button class="linkBtn" data-do="copy">${icon('Copy',14)} Copy request</button></details>`
}
export function questionHint(job){
  if(!job?.series?.investigation)return ''
  return `<button data-do="decision-${job.id}" class="qchosen">${icon('GitBranch',17)}<span><b>Why ${job.request.year}?</b>${esc(choiceNote(job))}</span>${icon('ChevronRight',14)}</button>`
}
function ink(a,limit){
  return opticalChange(a.relativePercent,limit)+'%'
}
// Each bar is a year, height is the greatest absolute relative difference.
// A tabular alternative includes its sign and wavelength.
export function decision(j){
  const a=j.series.investigation,{limit}=a.request
  const peak=Math.max(...a.trace.map(q=>Math.abs(q.relativePercent)))
  const ceiling=Math.max(.1,peak,Math.min(limit,peak*1.35))*1.13
  const y=n=>100-100*n/ceiling
  const drawLimit=limit<=ceiling
  const plot=`<svg viewBox="0 0 288 125" role="img" aria-label="Largest absolute relative change each year, from 1975 to 1992. The table gives signed changes and decisions.">
    <g fill="#bfd3de" font-size="10"><text x="0" y="118">1975</text><text x="144" y="118" text-anchor="middle">1983 / 84</text><text x="288" y="118" text-anchor="end">1992</text></g>
    <path d="M0 100H288 M0 50H288 M0 1H288" stroke="#bfd3de" stroke-opacity=".14"/>
    ${a.trace.map((q,i)=>`<rect x="${i*16+2}" y="${y(Math.abs(q.relativePercent))}" width="12" height="${100-y(Math.abs(q.relativePercent))}" rx="2" fill="${q.outside?'#ffb578':'#72d1c4'}" ${j.request.year===q.year?'stroke="#fff" stroke-width="1.8"':''}><title>${q.year} · ${q.nm} nm · ${ink(q,limit)}</title></rect>`).join('')}
    ${drawLimit?`<path d="M0 ${y(limit)}H288" stroke="#fff" stroke-width="1.2" stroke-dasharray="4 3"/>`:''}</svg>`
  return `<div class="qview">
    <small class="tag">${j.series.id} · 90 comparisons</small>
    <h3>${esc(a.question)}</h3>
    <p class="lead">${esc(a.conclusion)}</p>
    <div class="qplot"><span>Largest change in either direction</span>
      ${plot}<small>${drawLimit?'Dashed line':'Above chart'} · ${limit}% limit</small>
      <div><i></i> Inside <i></i> Outside</div>
    </div>
    <h4>How Moneta chose the replay</h4><p>${esc(a.choice)}</p>
    <p class="faint">Each year has five readings. The search compares each one with the same color in 1974. It checks all 18 later years because a change can reverse.</p>
    <div class="line wide">${sources(a.sources)}<button class="linkBtn" data-do="lens-optics">Explore all readings ${icon('ArrowUpRight',14)}</button></div>
    <div class="hr"></div><h4>Largest relative change per year</h4>
    <p class="faint">The sign shows the direction. Each mark uses the absolute change before display rounding. The selected year has a white outline on the chart.</p>
    <table><thead><tr><th>Year</th><th>nm</th><th>Change</th><th>Limit</th></tr></thead>
      <tbody>${a.trace.map(q=>`<tr class="${q.outside?'flag':''}"><td>${q.year}</td><td>${q.nm}</td><td>${ink(q,limit)}</td><td>${q.outside?'Outside':'Inside'}</td></tr>`).join('')}</tbody></table>
    <h4>Question received</h4><pre>POST /evaluate\n${esc(JSON.stringify(a.request,null,2))}</pre>
    <div class="line wide"><button class="linkBtn" data-do="decision-csv">${icon('Download',14)} Search CSV</button><button class="linkBtn" data-do="investigate">New question ${icon('ChevronRight',14)}</button></div>
  </div>`
}
export function decisionData(j){
  const a=j.series.investigation
  return [['filter_nominal_pct','limit_relative_pct','reference_year','year','wavelength_nm','reference_transmittance_pct','transmittance_pct','largest_relative_change_pct','outside','first_crossing','selected_for_replay'],
    ...a.trace.map(q=>[a.request.filter,a.request.limit,a.baseline,q.year,q.nm,q.start,q.percent,q.relativePercent,q.outside,q.year===a.firstYear,a.years.includes(q.year)])].map(row=>row.join(',')).join('\r\n')
}
