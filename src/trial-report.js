import {trial} from './trial-data.js'

const {groups,assigned,initial,planned,extended}=trial
const list=x=>Array.isArray(x)?x:[]
const str=x=>typeof x==='string'?x:''
const clean=x=>str(x).replace(/\r\n?/g,'\n')
const quote=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const html=x=>quote(x).replaceAll('"','&quot;').replaceAll("'","&#39;")
const parts=5
const attribution='A retrospective review of published group results. These figures cannot predict an individual outcome or guide treatment.'
const method='Each chapter pairs the published findings with an automated check.'
const writing='These personal drafts are separate from the published evidence and the automated checks.'
const action={open:'Opened',read:'Read',check:'Checked',filed:'Filed'}

function iso(value){
  if(!str(value)||!Number.isFinite(Date.parse(value)))return ''
  return new Date(value).toISOString()
}
function day(value){
  const date=iso(value)
  if(!date)return ''
  const [y,m,d]=date.slice(0,10).split('-')
  return `${Number(d)} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Number(m)-1]} ${y}`
}
function stamp(date,base){
  return (base&&base.slice(0,10)===date.slice(0,10)?'':day(date)+' ')+date.slice(11,19)
}
function link(value){
  try{
    const url=new URL(value)
    if(/^https?:$/.test(url.protocol)&&!url.username&&!url.password)return url.href
  }catch{}
  return ''
}

// One disclosure boundary for both formats. In-flight events, the complete
// source index and any writing accidentally carried by the job stay out.
function snapshot(job,drafts){
  const stageRows=[],refs=new Map()
  const records=new Map(list(job?.sources).map(source=>[source?.id,source]))
  const start=iso(job?.startedAt)
  for(const row of list(job?.stages)){
    const i=stageRows.length
    if(i===parts||row?.stage!==i)break
    const cited=[]
    for(const id of new Set(list(row.sources).filter(x=>str(x)))){
      if(!refs.has(id)){
        const source=records.get(id)
        refs.set(id,{n:refs.size+1,id,title:str(source?.title)||'Source record unavailable',
          publisher:str(source?.publisher),locator:str(source?.locator),url:link(source?.url),chapters:[]})
      }
      const ref=refs.get(id)
      ref.chapters.push(i)
      cited.push(ref)
    }
    const trace=[]
    for(const e of list(job?.events)){
      if(e?.stage!==i||!Object.hasOwn(action,e.type)||!iso(e.at))continue
      trace.push({label:action[e.type],at:iso(e.at)})
    }
    if(iso(row.completedAt)&&!trace.some(e=>e.label===action.filed)){
      trace.push({label:action.filed,at:iso(row.completedAt)})
    }
    const {title,short,heading,question,finding,why,limit,calculation}=row
    stageRows.push({i,title:str(title)||str(short)||'Chapter '+i,short:str(short),
      question:str(question),finding:str(finding),why:str(why),limit:str(limit),prompt:str(row.prompt),
      calculation:str(calculation),cited,trace,chart:figure(i,str(heading))})
  }
  const essays=[]
  for(const draft of list(drafts)){
    const index=draft?.index
    if(!Number.isInteger(index)||index<0||index>=parts||!str(draft.text).trim())continue
    const title=stageRows[index]?.title||(job?.status==='interrupted'?'Interrupted reading':'Reading in progress')
    essays.push({index,title:'Essay '+index+' · '+title,text:clean(draft.text)})
  }
  essays.sort((a,b)=>a.index-b.index)
  const overview=job?.intro?{
    title:str(job.intro.title),start:iso(job.intro.startedAt),items:list(job.intro.items).slice(0,6).map(item=>({
      title:str(item.title),at:iso(item.filedAt),note:str(item.note),limit:str(item.limit),
      refs:list(item.refs).map(ref=>({title:str(ref.title),url:link(ref.url),publisher:str(ref.publisher)}))
    }))
  }:null
  const complete=job?.status==='completed'&&stageRows.length===parts
  return {
    id:str(job?.id),title:str(job?.title)||trial.trial,question:str(job?.question),
    status:complete?'Complete':job?.status==='interrupted'?'Interrupted · filed chapters only':'In progress',start,end:complete?iso(job.completedAt):'',
    overview,stageRows,refs:[...refs.values()],essays
  }
}

// Static vector marks. The same text summaries supply the HTML captions
// and Markdown equivalents. All scales are linear and every bar starts at zero.
const teal='#006256',rust='#934312',ink='#183643',slate='#405e69',rule='#b7c9ca'
const line=(x,y,u,v,stroke=rule,weight=1)=>`<path d="M${x} ${y}L${u} ${v}" stroke="${stroke}" stroke-width="${weight}"/>`
const text=(x,y,value,size=14,anchor='start',fill=ink,weight=500)=>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${fill}" font-weight="${weight}">${html(value)}</text>`
const mark=(x,y,i)=>i?`<rect x="${x-5}" y="${y-5}" width="10" height="10" fill="${rust}"/>`:
  `<circle cx="${x}" cy="${y}" r="6" fill="${teal}"/>`

function assignment(){
  return groups.map((name,i)=>{
    const left=i*200
    const dots=Array.from({length:assigned[i]},(_,n)=>{
      const x=left+29+n%14*10,y=54+Math.floor(n/14)*7.25
      return i?`M${x-2} ${y-2.5}h5v5h-5Z`:`M${x-2.8} ${y}a2.8 2.8 0 1 1 5.6 0a2.8 2.8 0 1 1-5.6 0`
    }).join('')
    return text(left+94,14,name,15,'middle',ink,600)+text(left+94,40,assigned[i],24,'middle',i?rust:teal,700)+
      `<path fill="${i?rust:teal}" d="${dots}"/>`
  }).join('')+line(194,5,194,131)
}
function paired(percentage){
  const max=percentage?100:35
  const x=n=>20+348*n/max
  const values=percentage?extended.fiveYearPercent:initial.pfsMonths
  return groups.map((name,i)=>{
    const y=34+i*53,value=values[i],color=i?rust:teal
    let symbols=line(20,y,368,y,rule,percentage?3:1)
    if(percentage)symbols+=line(20,y,x(value),y,color,10)
    else{
      const [lo,hi]=initial.pfs95[i].map(x)
      symbols+=line(lo,y,hi,y,color,3)+line(lo,y-6,lo,y+6,color,2)+line(hi,y-6,hi,y+6,color,2)
    }
    const valueLabel=percentage?value+'%':value+' ('+initial.pfs95[i].join('–')+')'
    return text(20,y-15,name,16,'start',ink,600)+text(368,y-15,valueLabel,17,'end',color,700)+
      symbols+mark(x(value),y,i)
  }).join('')+(percentage?[0,25,50,75,100]:[0,5,10,15,20,25,30,35]).map(n=>
    line(x(n),102,x(n),107,slate)+text(x(n),123,n+(percentage?'%':''),14,'middle',slate)
  ).join('')
}
function threshold(){
  const x=n=>18+n/.04*352,cut=x(planned.alpha),p=x(planned.p)
  return line(18,58,370,58,slate,2)+line(cut,30,cut,87,teal,2)+line(p,28,p,55,rust,2)+
    text(377,19,'Reported p = '+planned.p.toFixed(3),16,'end',rust,700)+
    text(cut-9,39,'Planned cutoff',14,'end',teal)+text(cut-9,81,planned.alpha.toFixed(3),16,'end',teal,700)+
    mark(p,58,1)+[0,.01,.02,.03,.04].map(n=>line(x(n),90,x(n),95,rule)+
      text(x(n),111,n===0?'0':n.toFixed(2),14,'middle',slate)).join('')
}
function timeline(){
  const reports=[[initial.year,'Progression-free survival','Months'],[planned.year,'Planned survival test','p-value'],
    [extended.year,'Alive at five years','Percent']]
  return line(13,21,13,101,slate,2)+reports.map(([year,label,unit],i)=>{
    const y=21+40*i
    return `<circle cx="13" cy="${y}" r="6" fill="${teal}"/>`+text(31,y+5,year,15,'start',teal,700)+
      text(86,y+5,label,15,'start',ink,600)+text(377,y+5,unit,14,'end',slate)
  }).join('')
}

function figure(i,heading){
  const [a,b]=groups
  const common=(label,period,summary,explain,draw,height=132)=>({
    label:heading||label,period,summary,explain,draw,height
  })
  switch(i){
    case 0:
      return common('Original assignments',initial.year+' report',
        `${trial.total} people. ${a} ${assigned[0]} · ${b} ${assigned[1]}.`,
        'Each mark represents one original assignment.',assignment,138)
    case 1:{
      const {pfsMonths:m,pfs95:ci}=initial
      return common('Median progression-free survival',initial.year+' report',
        `Median progression-free survival in months (95% confidence interval). ${a} ${m[0]} (${ci[0].join('–')}) · ${b} ${m[1]} (${ci[1].join('–')}).`,
        'The markers show medians in months. Each line spans the 95% confidence interval in parentheses.',()=>paired(false))
    }
    case 2:
      return common('Planned overall survival test',`${planned.year} report · Data through ${day(planned.cutoff)}`,
        `Overall survival. Reported p = ${planned.p.toFixed(3)}, planned cutoff ${planned.alpha.toFixed(3)}. Both values are rounded as in the abstract.`,
        `Median overall survival in the ${a.toLowerCase()} group was ${planned.osMonths[0]===null?'not reached':planned.osMonths[0]+' months'}. It was ${planned.osMonths[1]} months in the ${b.toLowerCase()} group.`,threshold,118)
    case 3:
      return common('Estimated survival at five years',
        `${extended.year} issue · Online ${day(extended.online)} · Data through ${day(extended.cutoff)}`,
        `Estimated alive five years after assignment. ${a} ${extended.fiveYearPercent[0]}% · ${b} ${extended.fiveYearPercent[1]}%.`,
        `Median overall survival was ${extended.osMonths[0]} and ${extended.osMonths[1]} months, respectively. This later analysis was exploratory.`,()=>paired(true))
    case 4:
      return common('Publication sequence',`${initial.year}–${extended.year} · One trial across three reports`,
        `${initial.year} progression-free survival · ${planned.year} planned overall survival test · ${extended.year} extended follow-up.`,
        'These reports describe the same original groups. Each row addresses a different question.',timeline,122)
  }
}
const key=r=>'['+r.n+']'
const cites=(row,fn)=>row.cited.map(fn).join(' ')
const xref=r=>`<a href="#ref-${r.n}" aria-label="Source ${r.n}">${key(r)}</a>`
const when=(at,base)=>`<time datetime="${at}">${stamp(at,base)}</time>`
const countText=m=>`${m.stageRows.length} of ${parts} chapters filed`
const none='No chapters have been filed yet. Each chapter appears after its evidence check is complete.'

function stageHTML(row){
  const {i,title,short,question,finding,why,limit,calculation,chart:c}=row
  return `<article class="chapter" id="chapter-${i}" aria-labelledby="h-${i}">
  <header>
    <div class="row"><span class="eyebrow">Chapter ${i}${short?' · '+html(short):''}</span><span class="dated">${html(c.period)}</span></div>
    <h2 id="h-${i}">${html(title)}</h2>
    ${question&&question!==title?`<p class="question">${html(question)}</p>`:''}
  </header>
  <div class="body">
    <div>
      ${finding?`<p>${html(finding)}</p>`:''}
      ${why?`<p class="why">${html(why)}</p>`:''}
    </div>
    <figure>
      <h3>${html(c.label)}</h3>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 388 ${c.height}" role="img" aria-labelledby="chart-${i} desc-${i}" font-family="Arial, sans-serif">
        <title id="chart-${i}">${html(c.label)}</title>
        <desc id="desc-${i}">${html(c.summary)}</desc>
        ${c.draw()}
      </svg>
      <figcaption>${html(c.explain)}</figcaption>
    </figure>
  </div>
  ${calculation?`<p class="calc"><strong>Automated check</strong> ${html(calculation)}</p>`:''}
  ${limit?`<p class="limit"><strong>Evidence limit</strong> ${html(limit)}</p>`:''}
  ${row.cited.length?`<footer>Sources ${cites(row,xref)}</footer>`:''}
</article>`
}

function traceHTML(m){
  const rows=m.stageRows.filter(r=>r.trace.length)
  if(!rows.length)return ''
  return `<section class="trace" aria-labelledby="history">
  <h2 id="history">Reading log <small>UTC</small></h2>
  <ol>${rows.map(({i,title,short,trace})=>`<li><a href="#chapter-${i}">${i} · ${html(short||title)}</a>
    <div>${trace.map(e=>`<span>${e.label} ${when(e.at,m.start)}</span>`).join(' ')}</div></li>`).join('\n')}</ol>
</section>`
}
function sourcesHTML(m){
  if(!m.refs.length)return ''
  return `<section class="sources" aria-labelledby="sources">
  <h2 id="sources">Source record</h2>
  <ol>${m.refs.map(r=>`<li id="ref-${r.n}">
    <span class="marker">${key(r)}</span>
    <div>
      <h3>${html(r.title)}</h3>
      <p>${[r.publisher,r.locator].filter(Boolean).map(html).join(' · ')}</p>
      <p class="key">${html(r.id)} · ${r.chapters.length===1?'Chapter':'Chapters'} ${r.chapters.map(i=>`<a href="#chapter-${i}">${i}</a>`).join(', ')}</p>
      ${r.url?`<a class="url" rel="noreferrer noopener" href="${html(r.url)}">${html(r.url)}</a>`:''}
    </div>
  </li>`).join('\n')}</ol>
</section>`
}
function worksheet(m){
  const rows=m.stageRows.filter(s=>s.prompt)
  if(!rows.length)return ''
  return `<section class="worksheet" aria-labelledby="writing">
    <div class="row"><span class="eyebrow">Notes · ${html(m.title)}</span><span class="serial">${html(m.id)}</span></div>
    <h2 id="writing">Questions for your essays</h2>
    <p>Use these lines to sketch an argument. Choose one figure or citation from the chapter and explain a limit of that evidence.</p>
    ${rows.map(s=>`<article><h3><a href="#chapter-${s.i}">${s.i} · ${html(s.short)}</a></h3><p>${html(s.prompt)}</p><div class="rules" aria-hidden="true"><i></i><i></i><i></i></div></article>`).join('')}
  </section>`
}
function essaysHTML(m){
  if(!m.essays.length)return ''
  return `<section aria-labelledby="essays" class="essays">
  <h2 id="essays">Personal essays</h2>
  <p>${writing}</p>
  ${m.essays.map(row=>`<article><h3>${html(row.title)}</h3>
    <div class="draft" dir="auto">${html(row.text)}</div></article>`).join('\n')}
</section>`
}

export function reportHTML(job,drafts=null){
  const m=snapshot(job,drafts)
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="x-dns-prefetch-control" content="off">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <title>${html(m.title)} · Reading report${m.id?' · '+html(m.id):''}</title>
  <style>${styles}</style>
</head>
<body>
<main>
  <header class="mast">
    <div class="row"><span class="brand">Moneta <span>Reading room</span></span><span class="serial">${html(m.id)}</span></div>
    <div class="row title"><h1>${html(m.title)}</h1><p class="registry">Registry ${html(trial.registry)}</p></div>
    ${m.question?`<p class="lead">${html(m.question)}</p>`:''}
    <div class="status"><strong>${m.status}</strong> ${countText(m)}${m.start?`<span>Started ${when(m.start)} UTC</span>`:''}${m.end?`<span>Finished ${when(m.end,m.start)} UTC</span>`:''}</div>
    <p class="summary">${attribution} ${method}</p>
  </header>
  ${m.overview?overviewHTML(m.overview):''}
  ${m.stageRows.map(stageHTML).join('\n')||`<p class="empty">${none}</p>`}
  ${traceHTML(m)}
  ${sourcesHTML(m)}
  ${worksheet(m)}
  ${essaysHTML(m)}
</main>
</body>
</html>
`
}

const overviewNote='These six views explain the historical context. Each timestamp records when the presentation reached that point. It cannot say who was watching.'
function overviewHTML(o){
  return `<section class="introduction">
    <h2>${html(o.title)}</h2>
    <p>${o.items.length} of 6 views filed. ${overviewNote}</p>
    ${o.items.map((item,i)=>`<article>
      <small>${i+1} / 6 &nbsp; · &nbsp; ${when(item.at,o.start)} UTC</small>
      <h3>${html(item.title)}</h3>
      <p>${html(item.note)}</p><p>${html(item.limit)}</p>
      <p>${item.refs.map(r=>r.url?`<a rel="noreferrer" href="${html(r.url)}">${html(r.title)}</a>`:html(r.title)).join(' &nbsp; · &nbsp; ')}</p>
    </article>`).join('')}
  </section>`
}

// Keep Markdown prose literal, even when an essay contains Markdown syntax.
const md=value=>quote(clean(value)).replace(/[\\`*_[\]~|]/g,'\\$&')
  .replace(/^([ \t]*)(#{1,6}|[-+=!])/gm,'$1\\$2').replace(/^([ \t]*\d+)([.)])(?=\s|$)/gm,'$1\\$2')
const urlMD=s=>s.replace(/[()<>\\`"]/g,ch=>'%'+ch.charCodeAt(0).toString(16).toUpperCase())
const essayMD=s=>md(s).split('\n').map(line=>'> '+(line||'&nbsp;')).join('  \n')
const sourceMD=r=>[
  `**${key(r)} ${r.url?`[${md(r.title)}](${urlMD(r.url)})`:md(r.title)}**`,
  [r.publisher,r.locator].filter(Boolean).map(md).join(' · '),
  `${md(r.id)} · ${r.chapters.length===1?'Chapter':'Chapters'} ${r.chapters.join(', ')}`
].filter(Boolean).join('  \n')
function stageMarkdown(row){
  const {i,title,question,finding,why,limit,calculation,chart:c}=row
  return [
    `## Chapter ${i} · ${md(title)}`,
    `**${md(c.label)}** · ${md(c.period)}`,
    question&&question!==title?md(question):'',
    md(finding),md(why),
    `**${i===4?'Publication sequence':'Published figures'}**  \n${md(c.summary)}${i===2||i===3?' '+md(c.explain):''}`,
    calculation?'**Automated check**  \n'+md(calculation).replaceAll(' &gt; ',' > '):'',
    limit?'**Evidence limit**  \n'+md(limit):'',
    row.cited.length?'**Sources** '+cites(row,key):''
  ].filter(Boolean).join('\n\n')
}
export function reportMarkdown(job,drafts=null){
  const m=snapshot(job,drafts)
  const output=[
    '# '+md(m.title),
    md(m.question),
    ['Moneta · Reading room',md(m.id),'Registry '+md(trial.registry)].filter(Boolean).join(' · '),
    [`**${m.status}** · ${countText(m)}`,
      m.start?'Started '+stamp(m.start)+' UTC':'',m.end?'Finished '+stamp(m.end,m.start)+' UTC':''].filter(Boolean).join('  \n'),
    attribution+' '+method
  ]
  if(m.overview){
    const o=m.overview
    output.push('## '+md(o.title),o.items.length+' of 6 views filed. '+overviewNote)
    o.items.forEach((item,i)=>output.push('### '+(i+1)+' / 6 · '+md(item.title),stamp(item.at,o.start)+' UTC',
      md(item.note),md(item.limit),item.refs.map(r=>r.url?'['+md(r.title)+']('+urlMD(r.url)+')':md(r.title)).join(' · ')))
  }
  if(!m.stageRows.length)output.push(none)
  output.push(...m.stageRows.map(stageMarkdown))
  const history=m.stageRows.filter(r=>r.trace.length)
  if(history.length)output.push('## Reading log · UTC',history.map(({i,short,title,trace})=>
    `- **${i} · ${md(short||title)}** · ${trace.map(e=>e.label+' '+stamp(e.at,m.start)).join(' · ')}`).join('\n'))
  if(m.refs.length)output.push('## Source record',...m.refs.map(sourceMD))
  const questions=m.stageRows.filter(r=>r.prompt)
  if(questions.length)output.push('## Questions for your essays',...questions.map(r=>'**'+r.i+' · '+md(r.short)+'**  \n'+md(r.prompt)))
  if(m.essays.length){
    output.push('## Personal essays',writing)
    for(const e of m.essays)output.push('### '+md(e.title),essayMD(e.text))
  }
  return output.filter(Boolean).join('\n\n')+'\n'
}
const styles=`
:root{
  color-scheme:light;
  --paper:#fff;
  --ink:#183643;
  --quiet:#405e69;
  --teal:#006256;
  --rust:#934312;
  --line:#c5d4d4;
  --serif:Georgia,'Times New Roman',serif;
  --mono:ui-monospace,'SFMono-Regular',Consolas,monospace
}
*{box-sizing:border-box}
body{
  margin:0;
  background:#eef3f1;
  color:var(--ink);
  font:16px/1.52 -apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;
  font-variant-numeric:tabular-nums;
  overflow-wrap:anywhere
}
main{max-width:65rem;margin:clamp(.5rem,4vw,4rem) auto;padding:clamp(1rem,5vw,4rem);background:var(--paper)}
a{color:var(--teal);text-decoration:underline;text-underline-offset:.17em}
a:focus-visible{outline:3px solid var(--rust);outline-offset:3px}
:target{scroll-margin-top:1rem}
h1,h2,h3,p,ol,figure{margin:0}
ol{padding:0;list-style:none}
h1,h2{line-height:1.14;letter-spacing:-.032em}
h2,.lead{text-wrap:balance}
h1{font-size:clamp(2.2rem,7vw,4.65rem);letter-spacing:-.055em}
h2{font:500 clamp(1.55rem,3.4vw,2.25rem)/1.16 var(--serif)}
h3{font-size:1em;line-height:1.35}
.row{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:.35em 1em}
.brand,.serial,.registry,.eyebrow,.dated,.key,small{font:600 .78em/1.42 var(--mono)}
.brand,.eyebrow{text-transform:uppercase;color:var(--teal);letter-spacing:.09em}
.brand:before{content:'';display:inline-block;width:.53em;height:1.1em;border-inline:3px solid;transform:skew(-23deg);margin:0 .85em -.16em .22em}
.brand span{margin-left:.65em;color:var(--quiet)}
.serial,.registry,.dated,.key,small{color:var(--quiet)}
.mast>.row:first-child{padding-bottom:1.2em;border-bottom:3px solid var(--teal)}
.title{margin-top:1.8em}
.lead{margin-top:.15em;font:500 clamp(1.45rem,3.4vw,2.4rem)/1.2 var(--serif);letter-spacing:-.022em}
.status{display:flex;flex-wrap:wrap;align-items:baseline;gap:.4em 1.15em;margin:1.4em 0 .9em;font-size:.86em}
.status strong{color:var(--teal)}
.introduction{max-width:42em;margin:2.4em 0}
.introduction article{break-inside:avoid;padding:1.13em 0;border-top:1px solid var(--rule,#becdcb)}
.introduction h3{margin:.25em 0}
.introduction article p{margin:.48em 0;line-height:1.45}
.introduction article p:last-child{font-size:.9em}
.introduction small{color:var(--teal);font-weight:600}
.summary,.empty,.essays>p{color:var(--quiet);max-width:84ch}
.empty{border-top:1px solid var(--line);margin-top:2em;padding:1em 0}
.chapter,.trace,.sources,.essays{margin-top:2.3em;padding-top:1.35em;border-top:1px solid var(--line)}
.chapter h2{margin:.34em 0 .18em}
.question{color:var(--quiet)}
.body{display:grid;grid-template-columns:1.1fr 1fr;align-items:start;gap:clamp(1rem,3vw,2.2rem);margin:1em 0}
.body>*{min-width:0}
.why{margin-top:.65em}
figure{background:#f3f8f6;border:1px solid #d0dfdd;padding:.88em 1em;border-radius:.6em}
figure h3{font-size:.94em}
svg{display:block;width:100%;max-width:30em;margin:.65em auto}
figcaption{font-size:.845em;line-height:1.45;color:var(--quiet)}
.calc,.limit{font-size:.93em;padding:.28em 0 .28em .9em;border-left:3px solid var(--teal)}
.calc strong,.limit strong{margin-right:.45em;color:var(--teal)}
.limit{margin-top:.3em;border-color:#bc6738}
.limit strong{color:var(--rust)}
.chapter footer{margin-top:.7em;color:var(--quiet);font-size:.84em}
.chapter footer a{font-weight:650;margin-left:.5em;white-space:nowrap}
.trace h2,.sources h2,.essays h2{font-size:1.63em;margin-bottom:.55em}
small{font-size:.49em;letter-spacing:.06em}
.trace ol,.sources ol{font-size:.88em}
.trace li{display:grid;grid-template-columns:10em 1fr;gap:.6em;border-top:1px solid var(--line);padding:.52em 0}
.trace li>a,.marker{font-weight:650}
.trace li span{display:inline-block;margin-right:.7em}
time{white-space:nowrap}
.sources li{display:grid;grid-template-columns:2.8em minmax(0,1fr);padding:.68em 0;border-top:1px solid var(--line)}
.sources li p{color:var(--quiet)}
.marker{color:var(--teal);white-space:nowrap}
.key{margin:.2em 0;font-size:.9em;font-weight:500}
.url{font-size:.9em;overflow-wrap:anywhere}
.essays{border-color:var(--rust)}
.essays h2{color:var(--rust)}
.essays article{margin-top:1.4em}
.draft{font:1.08em/1.6 var(--serif);white-space:pre-wrap;white-space:break-spaces;overflow-wrap:anywhere;tab-size:3;margin-top:.5em}
@media screen and (max-width:735px){
  main{margin:0}
  .body,.trace li{grid-template-columns:1fr}
  .chapter{margin-top:1.65em}
  .title{margin-top:1.1em}
  figure{padding:.75em}
}
@media screen and (max-width:370px){
  body{font-size:15px}
  .brand,.serial,.registry,.dated,.eyebrow{font-size:.75em}
  .title h1{font-size:2rem}
}
.worksheet{margin-top:2em;padding-top:1em;border-top:1px solid var(--line)}
.worksheet article{margin-top:1.3em;break-inside:avoid}
.worksheet h2{margin:.4em 0}
.worksheet .rules i{display:block;border-bottom:1px solid var(--line);height:1.8em}
@page{margin:14mm 15mm 15mm}
@media print{
  body{font-size:9.7pt;line-height:1.38;background:#fff}
  main{max-width:none;padding:0;margin:0}
  h1{font-size:28pt}
  h2{font-size:18pt}
  .lead{font-size:16pt}
  h1,h2,h3,.mast,.essays>p{break-after:avoid}
  .mast>.row:first-child{padding-bottom:.7em;border-bottom-width:2px}
  .title{margin-top:.7em}
  .status{margin:.9em 0 .5em}
  .chapter,.trace,.sources,.essays{margin-top:1.25em;padding-top:.8em}
  .chapter,.trace,figure,.sources li{break-inside:avoid}
  .chapter h2{font-size:16pt;margin:.2em 0}
  .chapter footer{margin-top:.5em}
  .body{gap:1.4em;margin:.7em 0}
  figure{padding:.75em;background:transparent;border-radius:0}
  figure h3{font-size:9.5pt}
  figcaption,.dated,.eyebrow{font-size:8.5pt}
  .sources li,.trace li{padding:.45em 0}
  .sources ol,.trace ol{font-size:9pt}
  .trace h2,.sources h2,.essays h2{font-size:15pt}
  .worksheet,.essays,.sources{break-before:page}
  .sources{margin-top:0;padding:0;border:none}
  .sources ol{font-size:8.75pt;line-height:1.22}
  .sources li{padding:.27em 0}
  .sources li a{line-height:1.19}
  .worksheet{margin-top:0;padding:0;border:none}
  .worksheet h2{font-size:21pt}
  .worksheet>p{color:var(--quiet)}
  .worksheet h3{margin-bottom:.2em}
  .worksheet article{margin-top:3.6mm}
  .worksheet .rules i{height:6.3mm}
  p,.draft{orphans:3;widows:3}
}
`
