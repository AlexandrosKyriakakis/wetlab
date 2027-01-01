// This export runs only on a reader's explicit request. It never writes
// to a filing, the automatic report, or either draft store.
import {chapters} from '../reading.js'
import {journalStyle} from './journal-style.js'

const books=[
  {prefix:'A',name:'Ivacaftor',title:'The discovery archive',subtitle:'Five kinds of evidence about a medicine for cystic fibrosis. The numbers organise the sources. They do not describe a development plan.'},
  {prefix:'B',name:'Pembrolizumab',title:'The KEYNOTE-177 study',subtitle:'A separate medicine and one published colorectal cancer trial. These are reading chapters, distinct from cancer stages and clinical trial phases.'}
]
const limit='This is a reading of published findings. The visit did not make or test a medicine. Group results cannot predict an individual outcome or establish a cure.'
const h=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const clean=value=>String(value??'').replace(/\r\n?/g,'\n')
const two=n=>String(n).padStart(2,'0')
function stamp(seconds){
  const t=Math.round(seconds*10)
  return two(Math.floor(t/600))+':'+two(Math.floor(t/10)%60)+(t%10?'.'+(t%10):'')
}
const date=iso=>new Date(iso).toISOString().slice(0,19).replace('T',' ')+' UTC'
function source(rows,id){
  const a=rows.find(r=>r.id===id)
  if(!a)throw Error('Missing publication in the visit record.')
  const link=new URL(a.url)
  if(link.protocol!=='https:'||link.username||link.password)throw Error('Unexpected source link.')
  return {id,title:a.title,publisher:a.publisher,url:link.href,locator:a.locator}
}
function checkPair(visit,v,r){
  if(!/^V-\d{4,12}$/.test(v)||!/^R-\d{4,12}$/.test(r)||
    visit?.id!==v||visit?.review?.id!==r||visit.studyId!==r||visit.review.visitId!==v)
    throw Error('These notebooks belong to different visits. Open the linked study in Reports.')
}
function ordered(rows){
  if(!Array.isArray(rows)||rows.length!==5)throw Error('Could not load all five essays. Try again.')
  return Array.from({length:5},(_,index)=>{
    const row=rows.find(x=>x?.index===index)
    if(!row||typeof row.text!=='string'||!Number.isSafeInteger(row.version)||row.version<0)
      throw Error('A draft record is missing. Try again.')
    return {index,version:row.version,text:clean(row.text)}
  })
}

export function journalData(visit,visitId,reviewId,notebooks=null){
  checkPair(visit,visitId,reviewId)
  const review=visit.review
  // Show presentation time on the paired visit, independent of any wait for
  // another study to finish. Archive the actual UTC filing time separately.
  const offset=visit.seconds+(review.intro?.seconds||0)
  const entries=visit.entries.filter(e=>e.card)
  if(entries.length!==5||!Number.isFinite(offset))throw Error('The discovery record is incomplete.')
  const groups=books.map((book,b)=>{
    const id=b?reviewId:visitId
    const drafts=notebooks?ordered(notebooks[id]):null
    const sections=Array.from({length:5},(_,i)=>{
      const event=b?null:entries.find(e=>e.card.stage===i)
      const card=b?review.stages.find(s=>s.stage===i):event?.card
      if(!card&&!b)throw Error('A discovery card is missing.')
      const guide=card||chapters[i],code=book.prefix+i
      const row={code,id,index:i,title:guide.title,question:guide.question,
        prompt:b?guide.prompt:event.prompt,draft:drafts?.[i],filed:!!card}
      if(!card)return row
      const elapsed=type=>review.events.find(e=>e.type===type&&e.stage===i)?.elapsed
      const start=b?offset+elapsed('open'):event.at
      const end=b?offset+elapsed('filed'):event.end
      const filedAt=b?card.completedAt:event.filedAt
      if(!Number.isFinite(start+end+Date.parse(filedAt))||start<0||end<=start)throw Error('Could not read the filing times.')
      return {...row,range:stamp(start)+' – '+stamp(end),filedAt:date(filedAt),
        finding:card.finding,why:card.why,limit:card.limit,calculation:card.calculation||'',
        refs:card.sources.map(key=>source(b?review.sources:visit.sources,key))}
    })
    return {...book,id,sections}
  })
  const all=groups.flatMap(g=>g.sections),personal=!!notebooks
  return {groups,personal,title:personal?'My study journal':'The study journal',label:personal?'Personal copy · Saved drafts':'Example · No personal writing',
    ids:visitId+'  /  '+reviewId,started:date(visit.startedAt),filed:all.filter(s=>s.filed).length,
    written:all.filter(s=>s.draft?.text.trim()).length,duration:stamp(offset+review.total),limit}
}

export async function loadJournal(request,visitId,reviewId){
  // Ask for the exact pair. "Current" might be a different study entirely.
  if(!/^V-\d{4,12}$/.test(visitId))throw Error('A visit number is required.')
  const visit=await request('/api/visits/'+visitId+'.json')
  checkPair(visit,visitId,reviewId)
  const [first,second]=await Promise.all([visitId,reviewId].map(id=>request('/api/essays/'+id)))
  return journalData(visit,visitId,reviewId,{[visitId]:first.drafts,[reviewId]:second.drafts})
}

const version=s=>s.draft?.version?'Version '+s.draft.version:s.draft?'Blank':'Writing space'
const footnote='Time ranges follow the presentation. Filing times use UTC and record the programme clock. They cannot confirm who watched or wrote.'
const unpublished='This chapter had no filing when this copy was created. The question is a preview.'
const essayTitle=s=>s.draft?'My essay':'Writing prompt'
function indexPage(book){
  return `<header id="index">
    <div class="line"><strong><span class="logo" aria-hidden="true">///</span> Moneta</strong><span>${h(book.label)}</span></div>
    <h1>${h(book.title)}</h1>
    <p class="intro">Two medicines, ten questions. Select a title to read the evidence, what it leaves open and your writing prompt.</p>
    <div class="run"><span>${h(book.ids)}</span><span>${h(book.started)}</span><span>${h(book.duration)} visit</span></div>
    <div class="count">${book.filed} of 10 topics filed${book.personal?' &nbsp; · &nbsp; '+book.written+' of 10 drafts contain writing':''}</div>
    <nav aria-label="Essay index">${book.groups.map((g,i)=>`
      <section class="set ${i?'second':''}"><div class="kicker">${g.prefix} &nbsp; / &nbsp; ${h(g.title)}</div>
        <h2>${h(g.name)}</h2><p>${h(g.subtitle)}</p>
        <ol>${g.sections.map(s=>`<li><a href="#${s.code}"><b>${s.code}</b><span>${h(s.title)}</span><small>${s.filed?s.range.split(' ')[0]:'Pending'}</small></a></li>`).join('')}</ol>
      </section>`).join('')}</nav>
    <p class="note">${h(book.limit)}</p>
    <p class="end">${footnote} ${book.personal?'This copy includes saved writing from both notebooks. It does not update after download.':'This example contains no drafts. Print it to write by hand.'}</p>
  </header>`
}
function leaf(g,s){
  const prompts=`<div class="prompt">
    <div class="line"><h3>${essayTitle(s)}</h3><small>${version(s)}</small></div>
    <p>${h(s.prompt)}</p>${s.draft?.text?`<div class="draft" dir="auto">${h(s.draft.text)}</div>`:'<div class="blank" aria-label="Blank writing space"></div>'}</div>`
  const evidence=`<div class="evidence"><h3>What the record shows</h3><p>${h(s.finding)}</p>
      ${s.calculation?`<div class="calc">${h(s.calculation)}</div>`:''}
      <h3>Why it matters</h3><p>${h(s.why)}</p>
      <h3>What remains open</h3><p>${h(s.limit)}</p>
    </div>`
  const links=s.filed?`<div class="refs"><h3>Sources</h3><ul>${s.refs.map(a=>`<li><a href="${h(a.url)}" rel="noreferrer noopener" target="_blank">${h(a.title)}</a><span>${h(a.publisher)}${a.locator?' · '+h(a.locator):''}</span></li>`).join('')}</ul></div>`:''
  return `<article class="${g.prefix==='B'?'second':''}" id="${s.code}" aria-labelledby="h${s.code}">
    <div class="line stamp"><span>Moneta &nbsp; / &nbsp; ${h(g.name)} &nbsp; / &nbsp; ${s.code}</span><a href="#index">↑ &nbsp; Index</a><span class="paper">${h(g.title)}</span></div>
    <div class="leaf"><div class="kicker">${h(s.range||'Preview')} &nbsp; · &nbsp; ${h(s.title)}</div>
    <h2 id="h${s.code}">${h(s.question)}</h2>
    <div class="body">${s.filed?evidence:'<p class="note">'+unpublished+'</p>'}${prompts}</div>${links}</div>
    <footer class="line"><span>${h(s.id)} &nbsp; / &nbsp; ${s.code}</span><span>${s.filed?'Filed '+h(s.filedAt):'No filing'}</span></footer>
  </article>`
}
export function journalHTML(book){
  const guards="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="${guards}">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="referrer" content="no-referrer">
    <title>${h(book.title)} · ${h(book.ids)} · Moneta</title>
    <style>${journalStyle}</style></head><body><main>
    ${indexPage(book)}
    ${book.groups.map(g=>g.sections.map(s=>leaf(g,s)).join('\n')).join('\n')}
    </main></body></html>`
}

// Preserve punctuation, blank lines and literal HTML from the writer.
// Always use a longer fence than any the text contains.
function literal(text){
  const size=Math.max(2,...Array.from(text.matchAll(/~+/g),m=>m[0].length))+1
  const fence='~'.repeat(size)
  return fence+'text\n'+text+'\n'+fence
}
const plain=value=>h(value).replace(/[\\*_\[\]\x60~]/g,'\\$&')
export function journalMarkdown(book){
  const out=['# '+book.title,book.label,book.ids+' · '+book.started+' · '+book.duration+' visit',
    book.filed+' of 10 topics filed'+(book.personal?' · '+book.written+' of 10 drafts contain writing':''),book.limit,footnote]
  for(const group of book.groups){
    out.push('## '+group.prefix+' · '+group.name,group.subtitle)
    for(const s of group.sections){
      out.push('### '+s.code+' · '+plain(s.title),plain(s.question))
      if(s.filed){
        out.push(s.range+' · Filed '+s.filedAt,plain(s.finding))
        if(s.calculation)out.push('**Check**  \n'+plain(s.calculation))
        out.push('**Why it matters**  \n'+plain(s.why),'**What remains open**  \n'+plain(s.limit))
      }else out.push(unpublished)
      out.push('**'+essayTitle(s)+' · '+version(s)+'**  \n'+plain(s.prompt))
      if(s.draft?.text)out.push(literal(s.draft.text))
      if(s.filed)out.push('**Sources**',s.refs.map(a=>'- ['+plain(a.title)+'](<'+a.url+'>) · '+plain(a.publisher)+(a.locator?' · '+plain(a.locator):'')).join('\n'))
    }
  }
  return out.join('\n\n')+'\n'
}
