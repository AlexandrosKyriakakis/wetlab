import {visitTime} from './program.js'
import {archive} from '../model.js'
const h=text=>String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const clean=s=>String(s||'').replace(/\r\n?/g,'\n')
const lines=s=>clean(s).split('\n').map(line=>'> '+line.replace(/([\\<>*_()\[\]\x60])/g,'\\$1')).join('\n')
const note='A timed local presentation. Each entry records when the programme reached that point. It cannot say who watched. The visualisations illustrate published data and calculations. No physical experiments ran.'
const context='The five ivacaftor essays concern the discovery archive. KEYNOTE-177 is a separate clinical study of colorectal cancer with its own five chapters.'
const when=item=>visitTime(item.at)+' – '+visitTime(item.end)
function section(job,item){
  const all=[item.title,item.look,item.why,item.limit]
  const c=item.card
  if(c)all.push('Stage '+c.stage+' · '+c.question,c.finding,c.why,c.limit)
  return {text:all,refs:item.refs.map(id=>job.sources.find(r=>r.id===id)).filter(Boolean)}
}
const linkMD=r=>'['+r.publisher+' · '+r.title+']('+r.url+')'+(r.locator?' · '+r.locator:'')
const linkHTML=r=>'<a rel="noreferrer" href="'+h(r.url)+'">'+h(r.publisher+' · '+r.title)+'</a>'+(r.locator?' · '+h(r.locator):'')
export function stageMD(job,item){
  const {text,refs}=section(job,item)
  return ['# Ivacaftor · '+text[0],job.id+' · '+item.filedAt,...text.slice(4),'## Your essay',item.prompt,'## Sources',...refs.map(linkMD),context].join('\n\n')+'\n'
}
function clinical(job){
  const r=job.review
  if(job.status==='interrupted')return 'Interrupted · '+(r?r.id+' · '+r.stages.length+' of 5 clinical chapters filed. ':'')+(job.reason||'Only completed records are included.')
  if(!r)return job.request?.intro==='medicine'
    ?'The illustrated introduction and clinical reading follow the discovery archive.'
    :'The clinical reading will open after the discovery archive.'
  const progress=r.intro?r.intro.items.length+' of 6 illustrations filed · ':''
  return r.id+' · '+r.title+' · '+progress+r.stages.length+' of 5 chapters filed'
}
export function visitMarkdown(job,drafts=null){
  const out=['# '+job.title,job.id+' · '+job.startedAt,note,context]
  let group
  for(const item of job.entries){
    if(group!==item.group)out.push('## '+(group=item.group))
    const {text,refs}=section(job,item)
    out.push('### '+when(item)+' · '+text.shift(),item.filedAt,'> '+item.transcript,...text)
    if(item.prompt)out.push('**Think about it**  \n'+item.prompt)
    if(item.card&&drafts)out.push('**My essay**',lines(drafts[item.card.stage]))
    out.push(...refs.map(linkMD))
  }
  if(drafts)for(const c of archive.slice(job.count)){
    out.push('## Stage '+c.stage+' · Preview',c.question,'**My essay**',lines(drafts[c.stage]))
  }
  out.push('## KEYNOTE-177',clinical(job))
  if(job.review){
    for(const [i,item] of (job.review.intro?.items||[]).entries()){
      out.push('### Illustration '+(i+1)+' · '+item.title,item.filedAt,'> '+item.transcript,item.note,item.limit,...item.refs.map(linkMD))
    }
    for(const s of job.review.stages)out.push('### '+s.title,s.question,s.finding,s.calculation,s.limit,s.prompt)
    out.push(...job.review.sources.map(r=>'['+r.title+']('+r.url+') · '+r.locator))
  }
  return out.join('\n\n')+'\n'
}
const css=`*{box-sizing:border-box}body{max-width:52rem;margin:0 auto;padding:5vw 6vw;font:17px/1.6 system-ui;color:#1e3837;background:#fcfaf5}p,li,h2,h3,blockquote{overflow-wrap:anywhere}
h1,h2{font-family:Georgia,serif;letter-spacing:-.03em;font-weight:normal;line-height:1.14}
h1{font-size:clamp(34px,6vw,63px);margin:.55em 0 .4em}h2{font-size:34px;margin:2em 0 .35em}
h3{margin:.4em 0 1em;font-size:22px;line-height:1.32}
small,li,nav{font-size:14px;color:#506765}small{letter-spacing:.045em}section,footer{border-top:1px solid #ccdbd4;padding:1.6em 0}
blockquote{border-left:3px solid #b97146;color:#7c4928;margin:1em 0;padding:0 1em}ul{padding-left:18px}
a{color:#10645f;text-underline-offset:.2em}nav{display:flex;gap:.5em 1.25em;flex-wrap:wrap;margin:1.8em 0}
aside{background:#e8efe9;padding:1em 1.2em;margin-bottom:1em;white-space:pre-wrap;overflow-wrap:anywhere}
@media print{body{padding:0;background:white;font-size:10pt}h2{break-before:page;margin-top:0}section{break-inside:avoid}h1,h2,h3,small{break-after:avoid}a{color:inherit}li,small{font-size:8.5pt}}`
export function visitHTML(job,drafts=null){
  const groups=[...new Set(job.entries.map(e=>e.group))]
  const personal=drafts?'<p>This personal copy includes your five discovery drafts.</p>':''
  const out=[`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${h(job.title)} · ${h(job.id)}</title><style>${css}</style><body><header><small>MONETA &nbsp; / &nbsp; ${h(job.id)} &nbsp; · &nbsp; ${h(job.startedAt)}</small><h1>${h(job.title)}</h1><p>${note}</p><p>${context}</p>${personal}<nav>${groups.map((g,n)=>`<a href="#g${n}">${h(g)}</a>`).join('')}<a href="#r">KEYNOTE-177</a></nav></header>`]
  let last
  for(const item of job.entries){
    if(last!==item.group)out.push(`<h2 id="g${groups.indexOf(item.group)}">${h(last=item.group)}</h2>`)
    const {text,refs}=section(job,item)
    out.push(`<section><small>${when(item)} &nbsp; · &nbsp; ${h(item.filedAt)}</small><h3>${h(text.shift())}</h3><blockquote>${h(item.transcript)}</blockquote>`)
    for(const line of text)out.push('<p>'+h(line)+'</p>')
    if(item.prompt)out.push('<p><b>Think about it</b><br>'+h(item.prompt)+'</p>')
    if(item.card&&drafts)out.push('<aside><b>My essay</b><br>'+h(clean(drafts[item.card.stage]))+'</aside>')
    out.push('<ul>'+refs.map(r=>'<li>'+linkHTML(r)+'</li>').join('')+'</ul></section>')
  }
  if(drafts)for(const c of archive.slice(job.count)){
    out.push(`<section><small>STAGE ${c.stage} · PREVIEW</small><h3>${h(c.question)}</h3><aside><b>My essay</b><br>${h(clean(drafts[c.stage]))}</aside></section>`)
  }
  out.push('<h2 id="r">KEYNOTE-177</h2><p>'+h(clinical(job))+'</p>')
  if(job.review){
    for(const [i,item] of (job.review.intro?.items||[]).entries()){
      out.push(`<section><small>ILLUSTRATION ${i+1} · ${h(item.filedAt)}</small><h3>${h(item.title)}</h3>
        <blockquote>${h(item.transcript)}</blockquote><p>${h(item.note)}</p><p>${h(item.limit)}</p>
        <ul>${item.refs.map(r=>'<li>'+linkHTML(r)+'</li>').join('')}</ul></section>`)
    }
    for(const s of job.review.stages)out.push(`<section><small>CHAPTER ${s.stage}</small><h3>${h(s.title)}</h3><p>${h(s.question)}</p><p>${h(s.finding)}</p><p>${h(s.calculation)}</p><p>${h(s.limit)}</p><blockquote>${h(s.prompt)}</blockquote></section>`)
    out.push('<ul>'+job.review.sources.map(r=>'<li>'+linkHTML({...r,publisher:'Study'})+'</li>').join('')+'</ul>')
  }
  return out.join('\n')+'<footer>Moneta · Local study record</footer></body></html>'
}
