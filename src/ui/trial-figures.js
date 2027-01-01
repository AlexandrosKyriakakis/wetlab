import {trial} from '../trial-data.js'
import './trial-figures.css'

// One record, three publications. Keep each report's endpoint, units and
// precision together. No point on these charts represents an individual.
const {groups,assigned,total,initial,planned,extended}=trial
const years=[initial.year,planned.year,extended.year]
const credits=['FDA','Diaz et al.','André et al.']
const cite=i=>credits[i]+' · '+years[i]
const esc=s=>String(s).replace(/[<>&"']/g,k=>'&#'+k.charCodeAt(0)+';')
const one=n=>n.toFixed(1)
const three=n=>n.toFixed(3)
const pct=(x,maximum)=>100*x/maximum+'%'
const share=i=>one(100*assigned[i]/total)+'%'
const interval=i=>initial.pfs95[i].map(one).join('–')
const survival=i=>one(extended.fiveYearPercent[i])+'%'
const difference=one((Math.round(extended.fiveYearPercent[0]*10)-Math.round(extended.fiveYearPercent[1]*10))/10)
const mark=i=>`<i class="tf-symbol tf-tone-${i}" aria-hidden="true"></i>`
const name=i=>`<span class="tf-name">${mark(i)}${esc(groups[i])}</span>`
const chevron='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg>'

function choice(i,cls,body,description,style=''){
  return `<button type="button" class="tf-choice ${cls}" data-tf-choice="${i}" aria-pressed="${i===0}"
    aria-label="${esc(description)}" style="${style}">${body}</button>`
}

// A pair of equal-radius arcs gives each group its share of the total
// area. Draw from 12 o'clock, clockwise, using the actual group counts.
function population(){
  const split=assigned[0]/total
  return `<div class="tf-population">
    <div class="tf-wheel">
      <svg viewBox="0 0 240 240" aria-hidden="true" focusable="false">
        <g fill="none" transform="rotate(-90 120 120)">
          <circle cx="120" cy="120" r="117" class="tf-rim"/>
          <circle cx="120" cy="120" r="83" class="tf-rim"/>
          ${assigned.map((n,i)=>`<circle cx="120" cy="120" r="100" pathLength="${total}" stroke-width="25"
            stroke-dasharray="${n} ${total-n}" stroke-dashoffset="${i?-assigned[0]:0}"
            data-tf-mark="${i}" class="tf-arc tf-tone-${i}"/>`).join('')}
          <path class="tf-seam" d="M206 120h28"/>
          <path class="tf-seam" transform="rotate(${360*split} 120 120)" d="M206 120h28"/>
        </g>
        <g class="tf-arc-key"><circle cx="220" cy="120" r="5.5"/><path d="M20 113l7 7-7 7-7-7Z"/></g>
      </svg>
      <span class="tf-total"><strong>${total}</strong>participants</span>
    </div>
    <div class="tf-pair">
      ${groups.map((g,i)=>choice(i,'tf-pop tf-tone-'+i,
        `${name(i)}<span class="tf-result">${assigned[i]} <small>people</small></span>
         <span class="tf-share">${share(i)}</span>`,
        g+', '+assigned[i]+' of '+total+' participants, '+share(i))).join('')}
    </div>
  </div>`
}

function ticks(count,max,format=String){
  return Array.from({length:count+1},(_,i)=>`<span style="left:${pct(i,count)}">${format(i*max/count)}</span>`).join('')
}

// All intervals use the same zero-based month scale. Five-year estimates
// use a separate full percentage scale. The scales never share an axis.
function comparison(months){
  const values=months?initial.pfsMonths:extended.fiveYearPercent
  const step=months?5:20
  const max=months?step*Math.ceil(Math.max(...initial.pfs95.flat())/step):100
  const count=max/step
  const grid=Array.from({length:count+1},(_,j)=>`<i style="left:${pct(j,count)}"></i>`).join('')
  return `<div class="tf-comparison ${months?'tf-months':'tf-percent'}">
    ${values.map((v,i)=>{
      const units=months?'months':'%'
      const [lo,hi]=initial.pfs95[i]
      const bar=months?`<span class="tf-interval" style="left:${pct(lo,max)};width:${pct(hi-lo,max)}">
        <span>${one(lo)}</span><span>${one(hi)}</span></span>`:'<span class="tf-bar"></span>'
      return choice(i,'tf-row tf-tone-'+i,
        `<span class="tf-group">${name(i)}
          <span class="tf-result">${one(v)}${months?' <small>months</small>':'%'}</span>
          ${months?`<span class="tf-ci">95% CI &nbsp;${interval(i)}</span>`:''}
        </span>
        <span class="tf-lane" aria-hidden="true">${grid}
          <span class="tf-axisline"></span>${bar}<span class="tf-point">${mark(i)}</span>
        </span>`,
        groups[i]+', '+(months?'median progression-free survival ':'estimated five-year survival ')+one(v)+' '+units+
          (months?', 95% confidence interval '+one(lo)+' to '+one(hi)+' months':''),
        '--tf-value:'+pct(v,max))
    }).join('')}
    <div class="tf-axis" aria-hidden="true">
      <span class="tf-unit">${months?'Months':'Share alive'}</span>
      <span class="tf-ticks">${ticks(count,max,n=>n+(months?'':'%'))}</span>
    </div>
  </div>`
}

function significance(){
  const max=.06
  const observed=pct(planned.p,max),boundary=pct(planned.alpha,max)
  return `<div class="tf-test" style="--tf-observed:${observed};--tf-boundary:${boundary}">
    ${choice(0,'tf-stat tf-observed',`<span>Reported p-value</span><b>${three(planned.p)}</b>`,'Reported p-value '+three(planned.p))}
    <div class="tf-ruler" aria-hidden="true">
      <span class="tf-rule-zone" data-tf-mark="1"></span><span class="tf-cutoff" data-tf-mark="1"></span><span class="tf-reading" data-tf-mark="0"></span>
    </div>
    ${choice(1,'tf-stat tf-boundary',`<b>${three(planned.alpha)}</b><span>Planned cutoff</span>`,'Planned significance cutoff '+three(planned.alpha))}
    <div class="tf-ticks" aria-hidden="true">${ticks(6,max,n=>n===0?'0':n.toFixed(2))}</div>
  </div>`
}

// Publication order is categorical. The three measures cannot be joined
// into a trend or converted into a survival curve.
function reports(){
  const labels=['Median progression-free survival','Overall survival test','Five-year overall survival']
  const rows=[initial.pfsMonths.map(v=>one(v)+' months'),null,groups.map((_,i)=>survival(i))]
  return `<div class="tf-reports">
    <div class="tf-legend">${name(0)}${name(1)}</div>
    ${rows.map((values,i)=>{
      const outcome=values?values.map((n,j)=>`<span>${mark(j)}${n}</span>`).join(''):
        `<span class="tf-test-pair">p = ${three(planned.p)} <i>above</i> ${three(planned.alpha)} cutoff</span>`
      const reading=values?values.map((n,j)=>groups[j]+' '+n).join(', '):
        'p-value '+three(planned.p)+', cutoff '+three(planned.alpha)
      return choice(i,'tf-report',`<span class="tf-year">${years[i]}<small>${credits[i]}</small></span>
        <span class="tf-label">${labels[i]}</span>
        <span class="tf-outcome">${outcome}</span>`,
        cite(i)+', '+labels[i]+', '+reading)
    }).join('')}
  </div>`
}

const charts=[
  {
    scope:'Participants',source:credits[2]+' · '+initial.year,title:'Who was compared?',
    takeaway:`${total} people with metastatic colorectal cancer classified as MSI-H or dMMR were randomly assigned to two groups.`,
    render:population,labels:groups,
    notes:[
      `${assigned[0]} people joined this group. Across both groups, cancer had spread and no one had received treatment for that metastatic disease.`,
      'This group had one more person. Random assignment helps make groups comparable, though differences can remain.'
    ],
    explanation:`Each arc shows a group’s share of all ${total} participants. The percentages are calculated from the counts and rounded to one decimal place. These are assignments at the start of the trial.`
  },
  {
    scope:'Progression-free survival',source:cite(0),title:'Time until progression or death',
    takeaway:'At the median, an estimated half the group was alive without the cancer getting worse.',
    render:()=>comparison(true),labels:groups,
    notes:[
      `The median was longer in this group. The wider confidence interval shows greater uncertainty around the estimate.`,
      `The median was shorter in this group. Its narrower confidence interval indicates a more precise estimate.`
    ],
    explanation:'The circle and diamond mark the medians. The ends of each line give the 95% confidence interval (CI), a measure of uncertainty in the estimated median. Individual times can fall outside this interval.'
  },
  {
    scope:'Overall survival',source:cite(1),title:'Did the survival test meet its cutoff?',
    takeaway:'The p-value for overall survival exceeded the cutoff for statistical significance. Both values are rounded as in the abstract.',
    render:significance,labels:['Reported p-value','Planned cutoff'],
    notes:[
      'Assuming equal survival, the p-value gives the chance of a result at least this extreme in the direction tested.',
      'The trial set this cutoff in advance. Missing it leaves uncertainty about the difference between the groups.'
    ],
    explanation:'The dot shows the one-sided p-value. The striped area marks values below the planned cutoff. Overall survival tracks time until death from any cause.'
  },
  {
    scope:'Longer follow-up',source:cite(2),title:'Estimated survival at five years',
    takeaway:`The later analysis was exploratory. The estimates differed by ${difference} percentage points.`,
    render:()=>comparison(false),labels:groups,
    notes:[
      `An estimated ${survival(0)} of this group were alive five years after assignment. The later analysis used data through July ${extended.cutoff.slice(0,4)}.`,
      `${extended.crossed[0]+extended.crossed[1]} of the ${assigned[1]} people assigned to chemotherapy later received immunotherapy. The comparison keeps them in their original group.`
    ],
    explanation:`Both bars start at zero and use the same 100% scale. Their ends show estimates, so exact counts of survivors cannot be read from them. The report appeared online in December ${extended.online.slice(0,4)} and in the ${extended.year} journal issue.`
  },
  {
    scope:'Across reports',source:'Context · NCI · Prognosis',title:'One trial, different questions',
    takeaway:'The later estimates add context. The result of the planned test stays on record.',
    render:reports,labels:years.map((_,i)=>cite(i)),
    notes:[
      'Progression-free survival counts either cancer worsening or death, whichever came first.',
      'Overall survival counts death from any cause. The p-value and cutoff are rounded as in the study abstract.',
      'Five-year estimates describe the groups at one point in time. They cannot tell us what will happen to an individual.'
    ],
    explanation:`Read the rows separately. The first gives times in months. The middle row compares a p-value with a cutoff. The last gives percentages at one time point. The dates are publication years.`
  }
]

export function trialFigure(stage){
  const i=Number.isInteger(stage)&&charts[stage]?stage:0
  const chart=charts[i]
  return `<section class="trialFigure" data-stage="${i}" aria-label="${esc(trial.trial+' · '+chart.title)}">
    <div class="tf-page">
      <div class="tf-heading">
        <div class="tf-meta">
          <span>${esc(trial.trial)}</span><span>${esc(chart.scope)}</span>
          <span class="tf-credit">${esc(chart.source)}</span>
        </div>
        <h3>${esc(chart.title)}</h3><p>${esc(chart.takeaway)}</p>
      </div>
      <div class="tf-plot" role="group" aria-label="Select a mark to read its interpretation">${chart.render()}</div>
      <div class="tf-foot">
        <div class="tf-insight" role="status" aria-atomic="true">
          <span class="tf-focus">${esc(chart.labels[0])}</span>
          <p>${esc(chart.notes[0])}</p>
        </div>
        <details class="tf-guide">
          <summary>Explain the marks ${chevron}</summary>
          <p>${esc(chart.explanation)}</p>
        </details>
      </div>
    </div>
  </section>`
}

const bindings=new WeakMap()
export function bindFigure(el){
  const root=el?.matches?.('.trialFigure')?el:el?.querySelector('.trialFigure')
  if(!root)return ()=>{}
  bindings.get(root)?.()
  const chart=charts[Number(root.dataset.stage)]
  const buttons=[...root.querySelectorAll('[data-tf-choice]')]
  const guide=root.querySelector('.tf-guide')
  const life=new AbortController(),options={signal:life.signal}
  function select(i){
    if(!buttons[i]||root.dataset.active===String(i))return
    root.dataset.active=i
    for(const [j,b] of buttons.entries())b.setAttribute('aria-pressed',String(i===j))
    root.querySelector('.tf-focus').textContent=chart.labels[i]
    root.querySelector('.tf-insight p').textContent=chart.notes[i]
  }
  function activate(e){
    if(e.type==='pointermove'&&e.pointerType==='touch')return
    const mark=e.target.closest('[data-tf-choice],[data-tf-mark]')
    if(mark)select(Number(mark.dataset.tfChoice??mark.dataset.tfMark))
  }
  root.addEventListener('focusin',activate,options)
  root.addEventListener('pointermove',activate,options)
  root.addEventListener('click',activate,options)
  guide.addEventListener('toggle',()=>{
    if(!guide.open)return
    const below=guide.getBoundingClientRect().bottom-root.getBoundingClientRect().bottom
    if(below>0)root.scrollTop+=below+8
  },options)
  root.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if((e.key==='Enter'||e.key===' ')&&e.target.closest('button,summary'))e.stopPropagation()
    if(e.key==='Escape'&&guide.open){
      e.stopPropagation()
      e.preventDefault()
      guide.open=false
      guide.querySelector('summary').focus()
      return
    }
    const i=buttons.indexOf(e.target)
    if(i<0)return
    const n=buttons.length
    const target={ArrowLeft:(i+n-1)%n,ArrowUp:(i+n-1)%n,ArrowRight:(i+1)%n,ArrowDown:(i+1)%n,Home:0,End:n-1}[e.key]
    if(!Number.isInteger(target))return
    e.preventDefault()
    e.stopPropagation()
    select(target)
    buttons[target].focus()
  },options)
  select(0)
  const unbind=()=>{
    life.abort()
    if(bindings.get(root)===unbind)bindings.delete(root)
  }
  bindings.set(root,unbind)
  return unbind
}
