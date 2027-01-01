// The notebook follows the ledger on the center display. Inspecting a past
// choice changes only this view, never the active search or its playback.
import {icon,esc,time} from '../ui/shared.js'
import './depth-desk.css'

const metres=m=>m.toFixed(1)+' m'
function percent(p){
  let digits=2
  while(digits<8&&p!==50&&Number(p.toFixed(digits))===50)digits++
  return p.toFixed(digits)+'%'
}
const two=n=>String(n).padStart(2,'0')
const ink=nm=>nm<445?'#bfa6ff':nm<490?'#71baff':nm<505?'#73dbef':nm<565?'#7ce4ad':nm<590?'#efdb89':nm<625?'#ffbb77':'#ff9383'

// A distance is a point on the horizontal axis, not a time in the replay.
// Until the equation check, only the observed points have a vertical value.
function plot(d,rows,check,answer) {
  const x=m=>53+71.8*m,y=p=>164-1.42*p
  const last=rows.at(-1),next=last?last.next:d.next,lo=last?.lo??0,hi=last?.hi
  const color=ink(d.nm)
  const scale=[0,25,50,75,100].map(p=>`<path d="M53 ${y(p)}H412" stroke="${p===50?'#75e7ce':'#a2ced326'}" ${p===50?'stroke-dasharray="6 4" stroke-width="1.5"':''}/>
    <text x="44" y="${y(p)+5}" fill="${p===50?'#91f7df':'#a5bfcd'}" text-anchor="end">${p}%</text>`).join('')
  const ticks=[0,1,2,3,4,5].map(m=>`<path d="M${x(m)} 22V164" stroke="#abd3e51a"/>
    <text x="${x(m)}" y="192" text-anchor="middle">${m} m</text>`).join('')
  const ruler=Array.from({length:51},(_,i)=>'M'+x(i/10).toFixed(2)+' 164v'+(i%10===0?8:i%5===0?6:3)).join('')
  let curve=''
  if(check){
    // Continuous illustration of the published formula, independent of the
    // discrete set of tests. Never extend the chart beyond the search range.
    const path=Array.from({length:101},(_,i)=>{
      const m=i/20
      return (i?'L':'M')+x(m).toFixed(2)+' '+y(100*Math.exp(-d.perMetre*m)).toFixed(2)
    }).join('')
    curve=`<path d="${path}L412 164H53Z" fill="url(#od-decay)"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2.8"/>`
  }
  const span=next!=null&&hi!=null?`<rect x="${x(lo)}" y="22" width="${x(hi)-x(lo)}" height="142" fill="#68f3cf1f"/>
    <path d="M${x(lo)} 164V22H${x(hi)}V164" fill="none" stroke="#84dfce87" stroke-width="1.25"/>`:''
  const pending=next!=null?`<path d="M${x(next)} 15V164" stroke="#ffce8c" stroke-dasharray="3 4" stroke-width="1.8"/>
    <path d="M${x(next)-5.5} 8h11l-5.5 8Z" fill="#ffce8c"/>`:''
  const selectedPoint=answer??last
  const dots=rows.map(r=>{
    const selected=r===selectedPoint,above=r.length===r.lo
    const px=x(r.length),py=y(r.percent)
    return `<g transform="translate(${px} ${py})"><title>${metres(r.length)} · ${percent(r.percent)} left</title>
      ${selected?'<circle r="9" stroke="#e9faff" stroke-width="1.5" fill="#06151d5e"/>':''}
      <circle r="${selected?5.4:4.2}" stroke="#0a202b" stroke-width="1.5" fill="${above?'#bddbef':'#67f4d0'}"/></g>`
  }).join('')
  const mark=answer?`<path d="M${x(answer.length)} 68V${y(answer.percent)-10}" stroke="#8ef8db" stroke-width="1.5"/>
    <rect x="${x(answer.length)-30}" y="43" width="60" height="25" rx="6" fill="#9cf9e0"/>
    <text x="${x(answer.length)}" y="60" text-anchor="middle" fill="#0b2529">${metres(answer.length)}</text>`:''
  const alt='Light remaining by distance. The dashed line marks 50%.'+
    (selectedPoint?' '+metres(selectedPoint.length)+' leaves '+percent(selectedPoint.percent)+'.':'')+
    (next==null?'':' Next distance '+metres(next)+'.')+(check?' The colored curve shows the absorption model.':'')
  return `<svg viewBox="0 0 432 200" role="img" aria-label="${esc(alt)}">
    <defs>
      <linearGradient id="od-decay" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".2"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient>
      <linearGradient id="od-target" x2="0" y2="1"><stop stop-color="#67f4d0" stop-opacity=".1"/><stop offset="1" stop-color="#67f4d0" stop-opacity=".01"/></linearGradient>
    </defs>
    <rect x="53" y="93" width="359" height="71" fill="url(#od-target)"/>
    ${span}${ticks}${scale}${curve}<path d="${ruler}" stroke="#91b4c5a6"/>
    <circle cx="53" cy="22" r="4.3" fill="#0d212e" stroke="#bfd8e1" stroke-width="2"><title>Starting light at 0 m</title></circle>
    ${pending}${dots}${mark}</svg>`
}

function story(s,d,rows,review,step,check){
  const r=rows.at(-1)
  if(!r){
    const focus='Step '+two(s.step+1)
    if(s.step===0)return [focus,'Find the first tenth','Each small tick on the chart is a possible distance, from 0.1 to 5.0 m. The search picks one at a time.',
      'What counts as an answer?','Find the shortest of those distances with 50% or less left. If none qualifies, the answer is outside this range.']
    if(s.step===1)return [focus,step.title,step.body,'What does this number do?','The coefficient tells us how fast the light fades. The model includes absorption alone.']
    return [focus,'Start at '+metres(d.next),'The longest path tells us whether a solution is possible within the search range.',
      'Why start there?',step.why]
  }
  const label=(review?'Review · ':'')+'Test '+two(rows.length)+' · '+time(r.time)
  if(r.next!=null){
    // The ledger's choice of bound records the unrounded decision. Never
    // infer a decision from a percentage formatted for the screen.
    const high=r.lo===r.length
    const middle=(r.lo+r.hi)/2
    const cut=Math.abs(middle-r.next)>.001
    const why='Halfway between '+metres(r.lo)+' and '+metres(r.hi)+' is '+middle.toFixed(cut?2:1)+' m.'+
      (cut?' The search rounds down to the nearest tenth.':' This splits the remaining range in two.')
    return [label,percent(r.percent)+' left at '+metres(r.length),
      high?'More than half remains. Every shorter distance leaves even more light, so we can rule those out.':
           'Half or less remains. This distance works, but a shorter one might work too.',
      (s.status==='canceled'?'Planned check at ':'Why try ')+metres(r.next)+(s.status==='canceled'?'':'?'),why]
  }
  const outside=r.hi==null
  const title=outside?'Beyond '+metres(r.lo):'Half or less at '+metres(r.hi)
  const at=m=>percent(rows.find(row=>row.length===m).percent)
  const body=outside?percent(r.percent)+' of the light remains even at the longest distance. Every shorter path leaves more.':
    at(r.hi)+' of the light remains there. One step earlier, at '+metres(r.lo)+', '+at(r.lo)+' still remains.'
  if(review||!check)return [label,title,body,'Why stop here?',outside?
    'The search ends at the longest allowed path. A single calculation settles the question.':
    'The two distances are 0.1 m apart. There is no other tenth of a metre between them.']
  const exact=outside?d.continuous.toPrecision(3):d.continuous.toFixed(3)
  return [s.status==='completed'?'Result · '+rows.length+(rows.length===1?' test':' tests'):s.step===5?'Report':'Equation check',
    title,body,'Exactly 50% left','ln(2) ÷ '+d.perMetre+' ≈ '+exact+' m. '+(outside?
      'This estimate extends the model beyond the 5.0 m search limit.':
      'The search uses tenths of a metre, so it takes the first mark at or above this distance.')]
}

export function depthDesk(ordinary,sourceLink){
  const host=document.createElement('section')
  host.className='od-depth'
  host.hidden=true
  host.setAttribute('aria-label','Half the light decisions')
  host.innerHTML=`
    <article aria-live="polite" aria-atomic="true">
      <small class="od-kicker"></small><h2></h2><p></p><h3></h3><p></p>
    </article>
    <figure>
      <figcaption><b>Light remaining</b><span></span></figcaption>
      <div class="od-depth-plot"></div>
      <div class="od-depth-links">${sourceLink}<button data-do="trace-depth">${icon('GitBranch',16)} Decisions ${icon('ArrowUpRight',15)}</button></div>
    </figure>
    <div class="od-depth-base"></div>
    <div class="od-depth-history" role="group" aria-label="Review a test without changing playback">
      <div><small>Review tests</small><button>${icon('ArrowRight',14)}<span></span></button></div>
      <p>The search uses the full value before rounding the percentage for display.</p>
    </div>`
  ordinary.after(host)
  const get=sel=>host.querySelector(sel)
  const history=get('.od-depth-history'),latest=get('.od-depth-history button')
  const precision=get('.od-depth-history p'),choices=[]
  const intro=get('.od-depth-base'),label=get('figcaption span'),chart=get('.od-depth-plot')
  const texts=[...get('article').children]
  let frame,step,pin=null

  function paint(){
    const s=frame,d=s.depth,all=d.trace
    const review=pin!=null,rows=review?all.slice(0,pin+1):all
    const row=rows.at(-1),next=row?row.next:d.next
    const check=!review&&s.step>=4&&d.continuous!=null&&next==null
    // The test that settles the question may be one tenth BEFORE the answer.
    const answer=!review&&d.status==='found'?all.find(test=>test.length===d.hi):null
    const copy=story(s,d,rows,review,step,check).map(text=>text.replace(/(\d) m\b/g,'$1\u00a0m'))
    texts.forEach((node,i)=>{if(node.textContent!==copy[i])node.textContent=copy[i]})
    host.style.setProperty('--beam',ink(d.nm))
    const plan=s.status==='canceled'?'Planned':'Next'
    label.textContent=next!=null?plan+' · '+metres(next):check?'Model · '+d.nm+' nm':'Tests · '+d.nm+' nm'
    label.classList.toggle('pending',next!=null)
    chart.innerHTML=plot(d,rows,check,answer)
    get('[data-do=trace-depth]').hidden=['idle','canceled'].includes(s.status)
    intro.hidden=!!all.length
    if(!all.length)intro.innerHTML=s.step===0?
      '<span>Starting light <b>100%</b></span><span>Target <b>≤ 50%</b></span><span>Step size <b>0.1 m</b></span>':
      '<span>Light left (%)</span><b>100 × exp(−'+d.perMetre+' × distance in metres)</b>'

    history.hidden=!all.length
    latest.hidden=!review
    latest.querySelector('span').textContent=all.at(-1)?.next===null?'Result':'Latest'
    precision.hidden=all.length>3
    while(choices.length>all.length)choices.pop().remove()
    all.forEach((test,i)=>{
      let choice=choices[i]
      if(!choice){
        choice=document.createElement('button')
        choice.dataset.test=String(i)
        choices.push(choice)
        history.append(choice)
      }
      const m=metres(test.length),p=percent(test.percent)
      const title='Test '+(i+1)+' at '+time(test.time)+', '+m+', '+p+' remaining'
      if(choice.title!==title){
        choice.title=title
        choice.setAttribute('aria-label',title)
        choice.innerHTML='<b>'+m+'</b><span>'+p+'</span>'
      }
      choice.setAttribute('aria-pressed',String(i===pin))
      choice.classList.toggle('current',!review&&test===(answer??all.at(-1)))
      choice.setAttribute('aria-current',test===answer?'true':'false')
    })
  }
  history.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button||!frame?.depth)return
    const n=Number(button.dataset.test)
    pin=button===latest||pin===n?null:n
    paint()
    if(button===latest)choices.at(-1)?.focus({preventScroll:true})
  })

  return (s,detail)=>{
    ordinary.hidden=!!s.depth
    host.hidden=!s.depth
    if(!s.depth){pin=frame=null;return}
    if(frame?.id!==s.id||frame?.depth.nm!==s.depth.nm||pin>=s.depth.trace.length)pin=null
    frame=s
    step=detail
    paint()
  }
}
