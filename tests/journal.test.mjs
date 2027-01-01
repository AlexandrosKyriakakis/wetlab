import test from 'node:test'
import assert from 'node:assert/strict'
import {journalData,journalHTML,journalMarkdown,loadJournal} from '../src/visit/journal.js'
import {ReadingRoom} from '../server/readings.mjs'
import {Visits} from '../server/visits.mjs'
import {visitRequest,completeVisitRequest} from '../src/visit/program.js'

// Build anonymous fixtures from the public programme without reading a saved journal.
function finishedVisit(request){
  let now=Date.UTC(2026,0,1)
  const room=new ReadingRoom(':memory:',{clock:()=>now,directory:null})
  try{
    const visits=new Visits(room)
    const visit=visits.create(request)
    now+=visit.total*1000
    return visits.get(visit.id,true)
  }finally{room.close()}
}
const full=finishedVisit(completeVisitRequest)
const direct=finishedVisit(visitRequest)
const {id,studyId}=full
function dummy(){
  return Object.fromEntries([id,studyId].map(key=>[key,Array.from({length:5},(_,index)=>({index,
    text:'Note '+key+' '+index+'\nΔοκιμή à & 🙌\n<mark>1</mark>\n~~~\n```',version:index+1})).reverse()]))
}

test('neither recording includes writing by default. The extra introduction shifts the second group only',()=>{
  for(const v of [full,direct]){
    const a=journalData(v,v.id,v.studyId)
    const [x,y]=a.groups
    assert.equal(a.written,0)
    assert.equal(a.personal,false)
    assert.equal(a.filed,10)
    assert.equal(x.sections[0].range,'06:07.5 – 06:21.5')
    assert.equal(y.sections[0].range,v===full?'09:47.5 – 10:11.5':'08:09.5 – 08:33.5')
    assert(y.sections.at(-1).range.endsWith(a.duration))
    for(const s of [...x.sections,...y.sections]){
      assert.ok(s.refs.length)
      assert.ok(s.limit.length&&s.why.length&&s.prompt.length)
      assert.equal(s.draft,undefined)
    }
    const html=journalHTML(a)
    assert.equal((html.match(/<article /g)||[]).length,10)
    assert.equal((html.match(/href="https:/g)||[]).length,30)
    assert.equal((html.match(/class="blank"/g)||[]).length,10)
    assert.doesNotMatch(html,/<script|<img|@import|url\(/i)
  }
})

test('the reader resolves the two exact IDs and each saved stage by number',async()=>{
  const data=dummy(),seen=[]
  const get=async path=>{
    seen.push(path)
    if(path==='/api/visits/'+id+'.json')return full
    return {drafts:data[path.split('/').at(-1)]}
  }
  const book=await loadJournal(get,id,studyId)
  assert.deepEqual(seen,['/api/visits/'+id+'.json','/api/essays/'+id,'/api/essays/'+studyId])
  assert.equal(book.written,10)
  const html=journalHTML(book),md=journalMarkdown(book)
  for(const g of book.groups)for(const s of g.sections){
    const tag='Note '+g.id+' '+s.index
    assert.equal(s.draft.version,s.index+1)
    assert(s.draft.text.startsWith(tag))
    assert.equal(html.split(tag).length,2)
    assert.equal(md.split(tag).length,2)
  }
  assert.ok(md.includes('~~~~text\nNote'))
  assert.ok(html.includes('&lt;mark&gt;1&lt;/mark&gt;'))
  assert.ok(!html.includes('<mark>'))
})

test('a broken link between records is rejected before collecting drafts',async()=>{
  const v=structuredClone(full)
  v.review.visitId='V-0321'
  const seen=[]
  await assert.rejects(loadJournal(async path=>{seen.push(path);return v},id,studyId),/different visits/)
  assert.equal(seen.length,1)
  assert.throws(()=>journalData(full,id,'R-0231',dummy()),/different visits/)
  const a=dummy()
  a[studyId][1].index=0
  assert.throws(()=>journalData(full,id,studyId,a),/draft record/)
  assert.throws(()=>journalData(full,id,studyId,{[id]:a[id]}),/all five/)
})

test('an unfinished chapter shows a preview and saved text but no unfiled conclusions',()=>{
  const v=structuredClone(full)
  v.status='reading'
  v.review.status='running'
  v.review.stages.length=1
  const b=journalData(v,id,studyId,dummy())
  assert.equal(b.filed,6)
  for(const s of b.groups[1].sections.slice(1)){
    assert.equal(s.filed,false)
    assert.ok(s.prompt)
    assert.ok(s.draft?.text)
    for(const k of ['finding','limit','calculation','refs','filedAt','range'])assert(!(k in s))
  }
  const html=journalHTML(b)
  assert.equal(html.split('had no filing').length,5)
  assert.ok(!html.includes('10.6 percentage points'))
})

test('full-length drafts stay literal. Publication links are limited to HTTPS',()=>{
  const notes=dummy(),v=structuredClone(full)
  const text='<script></script>\n&\n'+'~'.repeat(19955)+'\nLAST NOTE'
  notes[id][0].text=text
  const journal=journalData(v,id,studyId,notes)
  assert.match(journalMarkdown(journal),/LAST NOTE/)
  assert.match(journalHTML(journal),/LAST NOTE/)
  assert.doesNotMatch(journalHTML(journal),/<script/i)
  v.review.sources.forEach(s=>s.url='data:text/plain,example')
  assert.throws(()=>journalData(v,id,studyId,notes),/source link/)
})
