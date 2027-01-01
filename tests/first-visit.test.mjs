import test from 'node:test'
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {demonstration} from '../scripts/demo-server.mjs'
import {ReadingRoom} from '../server/readings.mjs'
import {Visits} from '../server/visits.mjs'
import {programme,visitAt,visitFrame,visitFiled,totalVisitSeconds,visitSeconds,visitRequest} from '../src/visit/program.js'
import {lessonFor,textAt,cuesFor} from '../src/visit/lessons.js'
import {visitHTML,visitMarkdown} from '../src/visit/report.js'
import tracks from '../src/visit/voice-index.json' with {type:'json'}
const start=Date.UTC(2026,5,1)
function setUp(t,{disk=true}={}){
  const root=mkdtempSync(join(tmpdir(),'moneta-visit-')),directory=join(root,'visits')
  const ctx={time:0,directory,review:join(root,'reviews'),offset:0}
  ctx.clock=()=>start+ctx.time*1000
  ctx.reopen=()=>{
    ctx.room?.close()
    ctx.room=new ReadingRoom(join(root,'books.sqlite'),{clock:ctx.clock,directory:disk?ctx.review:null})
    ctx.book=new Visits(ctx.room,{directory:disk?directory:null})
  }
  t.after(()=>{ctx.room.close();rmSync(root,{recursive:true,force:true})})
  ctx.reopen()
  return ctx
}
test('The 38 timed parts align with the audio and the fixed illustrations',()=>{
  let t=0,notes=0
  assert.equal(programme.length,38)
  for(const row of programme){
    assert.equal(row.at,t)
    assert.equal(visitAt(t),row)
    const a=tracks[row.clip],cues=cuesFor(row),info=lessonFor(row)
    assert.ok(a&&info.title&&info.limit&&info.why&&info.look&&info.refs.length)
    const file=readFileSync(new URL('../assets/voice/'+row.clip+'.mp3',import.meta.url))
    assert.equal(createHash('sha256').update(file).digest('hex'),a.sha256)
    assert.ok(row.speak>=row.at+row.move)
    assert.ok(row.speak+a.seconds<row.end)
    let last=0
    for(const [begin,end,text] of cues){
      assert.ok(begin>=last&&end>begin&&end<=a.seconds+.001&&text)
      assert.equal(textAt(row,row.speak+(begin+end)/2),text)
      last=end
    }
    assert.equal(textAt(row,row.end),'')
    for(const elapsed of [row.at,row.at+.1,row.end-.001]){
      const sim=visitFrame(elapsed,'V-0001')
      if(row.request){assert.equal(sim.mode,row.mode);assert.equal(sim.step,row.step)}
      else assert.equal(sim.status,'idle')
    }
    t=row.end
    if(row.mode==='archive'&&row.step>0)notes++
    assert.equal(visitFiled(t),notes)
  }
  assert.equal(t,visitSeconds)
  assert.equal(notes,5)
  assert.equal(totalVisitSeconds,625.5)
})
test('A complete unattended visit files each source as it appears',t=>{
  const c=setUp(t),b=c.book
  assert.equal(b.tick(),null)
  assert.equal(b.create(visitRequest).id,'V-0001')
  for(const row of programme){
    c.time=row.end-.002
    assert.equal(b.tick().index,row.index)
    c.time=row.end
    const snap=b.tick()
    assert.equal(snap.index,row.index+1)
    assert.equal(snap.count,visitFiled(c.time))
    const doc=b.get(snap.id,true)
    assert.equal(doc.entries.at(-1).filedAt,new Date(c.clock()).toISOString())
    assert.ok(doc.entries.every(e=>e.refs.every(id=>doc.sources.some(s=>s.id===id))))
    assert.equal(doc.review?.status,row.end===visitSeconds?'running':undefined)
  }
  c.time=totalVisitSeconds
  const rec=b.tick()
  assert.equal(rec.status,'completed')
  assert.equal(rec.studyId,'R-0001')
  assert.equal(rec.files,'ready')
  const folder=join(c.directory,rec.id)
  assert.equal(readdirSync(folder).length,8)
  const doc=JSON.parse(readFileSync(join(folder,'timeline.json')))
  assert.equal(doc.review.visitId,rec.id)
  assert.equal(doc.review.events.length,22)
  assert.equal(doc.review.stages.length,5)
  assert.equal(doc.entries.filter(e=>e.card).length,5)
  assert.equal(doc.entries.filter(e=>e.result).length,3)
  for(const file of ['Visit.md','Visit.html']){
    const text=readFileSync(join(folder,file),'utf8')
    assert.match(text,/ivacaftor/i)
    assert.match(text,/KEYNOTE-177/)
    assert.doesNotMatch(text,/undefined|\bNaN\b/)
  }
  const malicious=['<script>alert(1)</script>','](javascript:test)','Δ\n2']
  assert.ok(!visitHTML(doc,malicious).includes('<script>'))
  assert.ok(!visitMarkdown(doc,malicious).includes('](javascript:'))
  assert.ok(!visitHTML(doc).includes('alert(1)'))
})
test('Sleep, clock reversal and restarts never produce two clinical reviews',t=>{
  const c=setUp(t)
  c.book.create(visitRequest)
  c.time=410
  const mid=c.book.tick()
  c.time=95
  c.reopen()
  assert.equal(c.book.tick().index,mid.index)
  c.time=visitSeconds+39
  c.reopen()
  assert.equal(c.book.tick().studyId,'R-0001')
  assert.equal(c.room.tick().elapsed,39)
  assert.throws(()=>c.book.create(visitRequest),e=>e.active==='V-0001')
  c.time=totalVisitSeconds+60
  c.reopen()
  assert.equal(c.room.list().length,1)
  assert.equal(c.book.tick().status,'completed')
  assert.equal(c.book.create(visitRequest).id,'V-0002')
  c.time+=totalVisitSeconds+120
  c.reopen()
  assert.equal(c.room.list().length,2)
  assert.equal(c.book.get('V-0001',true).review.id,'R-0001')
  assert.equal(c.book.tick().studyId,'R-0002')
  assert.equal(c.book.list().length,2)
  assert.equal(c.book.tick().status,'completed')
})
test('An independent review keeps its place and drafts',t=>{
  const c=setUp(t,{disk:false})
  c.book.create(visitRequest)
  c.time=visitSeconds-10
  c.room.create({mode:'oncology'})
  c.time=visitSeconds+2
  assert.equal(c.book.tick().status,'waiting')
  assert.equal(c.room.tick().elapsed,12)
  c.time+=140
  const linked=c.book.tick()
  assert.equal(linked.status,'reading')
  assert.equal(linked.studyId,'R-0002')
  assert.equal(linked.studyAt,c.room.get('R-0001').completedAt)
  assert.equal(c.room.tick().elapsed,4)
  assert.equal(c.room.get('R-0001').visitId,undefined)
  c.time=linked.total
  assert.equal(c.book.tick().status,'completed')
})
test('An export failure is recoverable without losing a milestone',t=>{
  const c=setUp(t)
  writeFileSync(c.directory,'busy')
  c.book.create(visitRequest)
  c.time=399
  assert.equal(c.book.tick().files,'retrying')
  rmSync(c.directory)
  assert.equal(c.book.tick().files,'ready')
  assert.equal(c.book.get('V-0001',true).entries.length,c.book.tick().index)
})
test('The local API accepts one fixed visit and keeps personal text separate',async t=>{
  const d=await demonstration()
  t.after(d.close)
  const post=(path,obj)=>fetch(d.url+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(obj)})
  for(const data of [{mode:'other'},{mode:'first-visit',additional:true},{}]){
    const res=await post('api/visits',data)
    assert.equal(res.status,400)
  }
  const res=await post('evaluate',visitRequest)
  assert.equal(res.status,202)
  assert.equal(res.headers.get('location'),'/api/visits/V-0001')
  assert.equal((await post('api/visits',visitRequest)).status,409)
  assert.equal((await d.req('api/visits/current')).id,'V-0001')
  assert.equal((await d.req('api/visits')).length,1)
  assert.equal((await d.req('api/visits/V-0001')).studyId,null)
  assert.equal((await fetch(d.url+'api/visits/V-00001')).status,404)
  assert.equal((await fetch(d.url+'api/essays/V-0002')).status,404)
  const text='My private discovery essay'
  await d.req('api/essays/V-0001',{index:0,text,version:0})
  assert.equal((await d.req('api/essays/V-0001')).drafts[0].text,text)
  for(const ext of ['md','html','json']){
    const file=await fetch(d.url+'api/visits/V-0001.'+ext)
    assert.equal(file.status,200)
    assert.ok(!(await file.text()).includes(text))
  }
})

test('an archived visit finishes on its verified original timeline after a duration change',t=>{
  const c=setUp(t),initial=c.book.create(visitRequest)
  const stored=c.book.one.get(1)
  const book=JSON.parse(stored.book),row=JSON.parse(stored.data)
  book.entries.at(-1).end+=5
  row.seconds+=5;row.total+=5
  row.bookSha256=createHash('sha256').update(JSON.stringify(book)).digest('hex')
  c.room.db.prepare('UPDATE visits SET data=?,book=? WHERE n=1').run(JSON.stringify(row),JSON.stringify(book))
  c.time=visitSeconds+2
  c.reopen()
  assert.equal(c.book.tick().index,book.entries.length-1)
  assert.equal(c.room.tick(),null)
  c.time=visitSeconds+5
  assert.equal(c.book.tick().status,'reading')
  assert.equal(c.room.tick().elapsed,0)
  c.time=initial.total+600
  c.reopen()
  const doc=c.book.get(initial.id,true)
  assert.equal(doc.entries.length,book.entries.length)
  assert.equal(doc.status,'completed')
  assert.equal(doc.studyAt,new Date(start+row.seconds*1000).toISOString())
  assert.equal(doc.total,initial.total+5)
  assert.equal(c.book.create(visitRequest).id,'V-0002')
})

test('an incompatible active presentation preserves filed items, releases the service and never mixes versions',t=>{
  const c=setUp(t)
  const first=c.book.create(visitRequest)
  c.time=110
  const before=c.book.tick()
  c.room.db.exec("UPDATE visits SET data=json_set(data,'$.edition','archive.0')")
  c.time=totalVisitSeconds+40
  c.reopen()
  const older=c.book.get(first.id,true)
  assert.equal(older.status,'interrupted')
  assert.equal(older.index,before.index)
  assert.equal(older.entries.length,before.index)
  assert.equal(older.elapsed,older.entries.at(-1).end)
  assert.equal(c.room.tick(),null)
  assert.match(visitMarkdown(older),/Interrupted/)
  assert.match(visitHTML(older),/Interrupted/)
  assert.equal(c.book.create(visitRequest).id,'V-0002')
  c.time+=totalVisitSeconds+10
  assert.equal(c.book.tick().status,'completed')
  assert.equal(c.room.list().length,1)
})

test('an incompatible linked review keeps its chapters and cannot block a fresh visit',t=>{
  const c=setUp(t)
  c.book.create(visitRequest)
  c.time=visitSeconds+50
  c.book.tick()
  const before=c.room.tick()
  c.room.db.exec("UPDATE readings SET data=json_set(data,'$.recordSha256','different')")
  c.time+=400
  c.reopen()
  const old=c.book.get('V-0001',true)
  assert.equal(old.status,'interrupted')
  assert.equal(old.review.status,'interrupted')
  assert.deepEqual(old.review.stages,before.stages)
  assert.deepEqual(old.review.events,before.events)
  assert.match(readFileSync(join(c.review,'R-0001','Review.md'),'utf8'),/Interrupted/)
  assert.match(readFileSync(join(c.review,'R-0001','Review.html'),'utf8'),/Interrupted/)
  const next=c.book.create(visitRequest)
  c.time+=totalVisitSeconds+100
  c.reopen()
  const doc=c.book.get(next.id,true)
  assert.equal(doc.studyId,'R-0002')
  assert.equal(doc.status,'completed')
  assert.equal(doc.review.stages.length,5)
})

test('interrupted disk copies recover by ID even after newer sessions and restart',t=>{
  const c=setUp(t)
  writeFileSync(c.directory,'busy')
  writeFileSync(c.review,'busy')
  for(let i=0;i<3;i++){
    c.book.create(visitRequest)
    c.time+=totalVisitSeconds+50
    assert.equal(c.book.tick().files,'retrying')
    assert.equal(c.room.tick().files,'retrying')
  }
  c.reopen()
  rmSync(c.directory);rmSync(c.review)
  for(let j=0;j<6;j++){c.room.tick();c.book.tick()}
  for(let i=1;i<=3;i++){
    const id='V-000'+i,rid='R-000'+i
    const record=JSON.parse(readFileSync(join(c.directory,id,'timeline.json')))
    assert.equal(record.id,id)
    assert.equal(record.entries.length,38)
    assert.equal(record.review.id,rid)
    assert.equal(record.review.status,'completed')
    assert.equal(record.review.files,undefined)
    assert.equal(c.book.get(id,true).files,'ready')
    assert.equal(c.room.get(rid).files,'ready')
    const events=JSON.parse(readFileSync(join(c.review,rid,'events.json')))
    assert.equal(events.id,rid)
    assert.equal(events.events.length,22)
    for(const path of [join(c.review,rid),join(c.directory,id)])assert.equal(readdirSync(path).filter(f=>/^Stage-/.test(f)).length,5)
  }
  for(const name of ['readings_reports','visits_reports'])assert.equal(c.room.db.prepare('SELECT * FROM '+name).all().length,0)
})
