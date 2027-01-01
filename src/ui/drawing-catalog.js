import {sourcesFor} from './drawing-references.js'
import {guide} from '../guide.js'
import {atlas} from './drawing-index.js'
import {published} from './drawing-data.js'
import {esc,icon} from './shared.js'
import {drawingCaption} from './drawing-captions.js'

export const sheetCode=i=>'D'+String(i+1).padStart(3,'0')
export const findSheet=({id,which=0,key=''})=>atlas.findIndex(r=>r.id===id&&r.which===which&&r.key===key)
export function drawingTitle(subject){
  const n=findSheet(subject)
  if(n>=0)return atlas[n].title
  const {id,which,key,part}=subject
  const values=published(id,which,key)
  return part?.title||(values.length===1?values[0].title:guide[id]?.title)||subject.root.name
}
export function catalogResults(input=''){
  const terms=input.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const sections=new Map()
  for(const [index,row] of atlas.entries()){
    const s=sheetCode(index)
    const words=[s,row.section,row.title,guide[row.id].title,...published(row.id,row.which,row.key).map(r=>r.title+' '+r.ref)].join(' ').toLowerCase()
    if(!terms.every(t=>words.includes(t)))continue
    if(!sections.has(row.section))sections.set(row.section,[])
    sections.get(row.section).push(`<button data-index="${index}" data-type="${row.key?'detail':'whole'}"><small>${s}</small><span>${esc(row.title)}</span></button>`)
  }
  return Array.from(sections,([name,items])=>`<h4>${esc(name)}</h4>${items.join('')}`).join('')||'<p class="diEmpty">No matching drawing. Try a shorter name or a sheet number.</p>'
}
function localLink(records,id,label,cls=''){
  const q=records.find(r=>r.id===id)
  const href=q?.href?.startsWith('/references/')?q.href:/^https?:\/\//.test(q?.pageUrl||q?.url)?(q.pageUrl||q.url):''
  if(!href)return `<span class="${cls}">${esc(label||id)}</span>`
  return `<a class="${cls}" target="_blank" rel="noopener noreferrer" title="${esc(q.title+' · '+q.publisher)}" href="${esc(href)}">${esc(label||q.title)}${icon('ArrowUpRight',14)}</a>`
}
export function referenceNote(item,mm,records){
  const {id,which,key,part}=item
  const rows=published(id,which,key)
  const note=drawingCaption(id,which,key)||part?.note||guide[id].what
  const refs=sourcesFor(item)
  const label={W:'Width',D:'Depth',H:'Height'}
  const parent=key&&findSheet({id,which})
  return `<div class="diBody">
    <div class="diLabel">Model size · mm</div>
    <dl>${['W','D','H'].map(k=>`<div><dt>${label[k]}</dt><dd data-axis="${k}">${mm[k].toFixed(2)}</dd></div>`).join('')}</dl>
    <p>${esc(note)}</p>
    ${key&&parent>=0?`<button class="diToParent" data-index="${parent}">${icon('CornerDownLeft',15)} ${esc(atlas[parent].title)}</button>`:''}
    <div class="diLabel diSplit">Published sizes · mm</div>
    ${rows.length?rows.map(r=>`<article>
       <header><strong>${esc(r.title)}</strong>${localLink(records,r.ref,r.ref,'diCite')}</header>
       <div class="diSpecs">${r.axes.map((a,j)=>`<span>${a} ${r.expected[j]}</span>`).join('')}</div>
       <p>${esc(r.note)}</p>
     </article>`).join(''):
       '<p>The dimensions above come from the model. This view has no matched published measurement.</p>'}
    <details class="diGuide"><summary>How to read this drawing</summary>
      <p>Each view looks straight at a face of the object. Front, top and right share a scale before zooming. The angled view fits its own frame.</p>
      <p>Numbers span the model’s outermost points on each axis at the instant you open the drawing. Published figures apply to the named components. The same object may be measured without trim, with a lid closed or from a different angle.</p>
      <p>W means width, D depth, H height and Ø diameter. The ruler measures projections. Depth toward the screen is excluded. Decimal places describe model geometry only.</p>
    </details>
    <div class="diLabel diSplit">Related sources</div>
    <div class="diLinks">${refs.map(r=>localLink(records,r)).join('')}</div>
    <div class="diFootnote">For visual study only. Check dimensions with the manufacturer before using them for installation.</div>
  </div>`
}
