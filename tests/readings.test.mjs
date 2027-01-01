import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {ReadingRoom,readingSchedule} from '../server/readings.mjs'
import {checkReading,chapters,trialSources,positionAt,readStart,readEnd,readDuration,intervals} from '../src/reading.js'
import {trial} from '../src/trial-data.js'
import {reportHTML,reportMarkdown} from '../src/trial-report.js'
import {captions} from '../src/reading-captions.js'
import {readingVoice} from '../src/reading-voice.js'

const request={mode:'oncology'}
function fixture(t){
  const folder=mkdtempSync(join(tmpdir(),'moneta-reading-'))
  let milliseconds=0
  const start=Date.UTC(2026,11,31,23,59,20)
  let room
  const enter=()=>{
    room?.close()
    return room=new ReadingRoom(join(folder,'log.sqlite'),{clock:()=>start+milliseconds})
  }
  enter()
  t.after(()=>{room.close();rmSync(folder,{recursive:true})})
  return {get r(){return room},start,advance:delta=>{milliseconds+=delta;return room.tick()},
    set:t=>{milliseconds=t},reload:enter,dir:join(folder,'reviews','R-0001')}
}
test('group-level transcription, missingness, publication order and calculated values',()=>{
  assert.equal(trial.registry,'NCT02563002')
  assert.deepEqual(trial.assigned,[153,154])
  assert.equal(checkReading(0).total,307)
  assert.deepEqual(checkReading(1).medians,[16.5,8.2])
  assert.equal(checkReading(1).gap,8.3)
  assert.equal(checkReading(2).passed,false)
  assert.deepEqual(checkReading(2).medians,[null,36.7])
  assert.equal(checkReading(2).p,.036)
  assert.equal(checkReading(2).alpha,.025)
  assert.equal(checkReading(3).switched,96)
  assert.equal(checkReading(3).denominator,154)
  assert.equal(checkReading(3).gap,10.6)
  assert.equal(checkReading(4).cureEstablished,false)
  assert.deepEqual(checkReading(4).outcomes,['PFS','OS'])
  for(const row of chapters){
    for(const id of row.sources)assert.equal(trialSources.filter(x=>x.id===id&&x.url.startsWith('https://')).length,1)
    assert.equal(row.calculation,checkReading(row.stage).calculation)
  }
  assert.throws(()=>checkReading(0,{...trial,total:306}))
  assert.throws(()=>checkReading(2,{...trial,planned:{...trial.planned,osMonths:[0,36.7]}}))
  assert.throws(()=>checkReading(3,{...trial,extended:{...trial.extended,crossed:[57,33]}}))
})
test('22 dated events, five reports, no client requests, no launch on GET and no duplicate after restart',t=>{
  const f=fixture(t)
  assert.deepEqual(f.r.list(),[])
  assert.equal(f.r.tick(),null)
  const first=f.r.create(request)
  assert.equal(first.id,'R-0001')
  assert.deepEqual(first.stages,[])
  assert.deepEqual(first.sources,[])
  assert.equal(first.status,'running')
  assert.deepEqual(readdirSync(f.dir),['events.json'])
  assert.equal(readingSchedule().length,22)
  for(const d of [11999,12000,17000,25000,35999,36000,36999,64000,92000,94000,123999,124000,147999,148000,160000]){
    f.set(d)
    const row=f.r.tick()
    const at=d/1000
    assert.equal(row.stages.length,chapters.filter((c,i)=>readEnd(i)<=at).length)
    assert.equal(row.step,chapters.filter((c,i)=>readStart(i)<=at).length)
    assert.equal(row.events.length,readingSchedule().filter(e=>e.elapsed<=at).length)
    if(at<148)assert.throws(()=>f.r.create(request),e=>e.status===409&&e.active===first.id)
    for(const event of row.events)assert.equal(Date.parse(event.at),f.start+event.elapsed*1000)
    if(row.stages.length){
      const html=readFileSync(join(f.dir,'Review.html'),'utf8')
      const md=readFileSync(join(f.dir,'Review.md'),'utf8')
      for(const c of chapters)assert.equal(md.includes(c.prompt),row.stages.length>c.stage)
      if(row.stages.length<4)assert(!html.includes('54.8%'))
      for(const s of row.stages)assert(readFileSync(join(f.dir,'Stage-'+s.stage+'.md'),'utf8').includes(s.calculation))
    }
    assert.deepEqual(f.reload().get(first.id),row)
  }
  const report=f.r.get(first.id)
  assert.equal(report.events.length,22)
  assert.equal(report.stages.length,5)
  assert.equal(readdirSync(f.dir).length,8)
  assert.equal(Date.parse(report.completedAt)-f.start,148000)
  assert.equal(report.files,'ready')
  assert.equal(f.r.create(request).id,'R-0002')
  assert.equal(f.r.get(first.id).status,'completed')
  assert.equal(f.r.list().length,2)
})
test('restart while idle and skipped steps are filed exactly once',t=>{
  const f=fixture(t)
  f.r.create(request)
  f.advance(41000)
  f.set(49000000)
  f.reload()
  const arrived=f.r.tick()
  assert.equal(arrived.status,'completed')
  assert.equal(arrived.events.length,22)
  assert.deepEqual(arrived.events.map(e=>e.elapsed),readingSchedule().map(e=>e.elapsed))
  assert.equal(arrived.stages.length,5)
  assert.deepEqual(f.r.tick(),arrived)
})
test('allow only the fixed reading, not arbitrary work or row traversal',t=>{
  const f=fixture(t)
  for(const input of [{},null,[],1,'x',{mode:'unknown'},{...request,url:'test'},{...request,script:'x'},{...request,number:2}]){
    assert.throws(()=>f.r.create(input),e=>e.status===400)
  }
  for(const id of ['R-1','R-0001','R-00001','../x','M-0001'])assert.throws(()=>f.r.get(id),e=>e.status===404)
  assert.deepEqual(f.r.list(),[])
})
test('private writing stays out of automatic files and is escaped in personal exports',t=>{
  const f=fixture(t)
  f.r.create(request)
  const job=f.advance(148000)
  const injected='Δοκιμή <script>parent.close()</script> & \n\n[link](javascript:demo())'
  const essays=[{index:0,text:injected}]
  const book=reportHTML(job,essays)
  const report=reportHTML(job)
  assert.match(book,/Δοκιμή/)
  assert(!book.includes('<script>'))
  assert(!book.includes('href="javascript:'))
  assert(!report.includes('Δοκιμή'))
  assert(!reportMarkdown(job).includes('Δοκιμή'))
  assert(reportMarkdown(job,essays).includes('Δοκιμή'))
  for(const file of readdirSync(f.dir))assert(!readFileSync(join(f.dir,file),'utf8').includes('Δοκιμή'))
})
test('timed captions reproduce the complete narration within every chapter',()=>{
  assert.equal(captions.length,6)
  assert.equal(captions.flat().length,43)
  for(const [index,track] of captions.entries()){
    assert.equal(track.map(c=>c[2]).join(' '),readingVoice[index])
    let end=0
    for(const [t1,t2] of track){assert(t1>=end&&t1<t2&&t2<=intervals[index]);end=t2}
  }
  assert.equal(readDuration,148)
  for(let t=0;t<=readDuration*16;t++){
    const p=positionAt(t/16)
    assert(p.step>=0&&p.step<=5&&p.progress>=0&&p.progress<=1)
  }
})

import {guidedRequest,lessonLength,scenes,introIsLive,position} from '../src/oncology/timeline.js'
import {primer,spokenText,viewReply,conceptReply} from '../src/oncology/context.js'
import {createHash} from 'node:crypto'
test('six optional views have distinct sources, exact narration and aligned captions',()=>{
  assert.equal(lessonLength,98)
  assert.equal(primer.length,6)
  const ids=new Set()
  let count=0
  for(const [i,p] of primer.entries()){
    assert.ok(!ids.has(p.id));ids.add(p.id)
    const s=scenes[i]
    assert.equal(position(s.begin).step,i)
    assert.equal(position(s.end-.01).step,i)
    const bytes=readFileSync(new URL('../assets/voice/'+s.clip+'.mp3',import.meta.url))
    assert.equal(createHash('sha256').update(bytes).digest('hex'),s.sha256)
    assert.ok(s.seconds<s.end-s.speak)
    assert.equal(p.lines.length,s.cues.length)
    let last=0
    for(const [j,[from,to,line]] of s.cues.entries()){
      count++
      assert.ok(from>=last&&to<=s.seconds+.001)
      assert.equal(spokenText(line),spokenText(p.lines[j]))
      assert.equal(position(s.speak+(from+to)/2).caption,spokenText(line))
      last=to
    }
    assert.equal(conceptReply(p.ask).title,p.tag)
    assert.equal(viewReply('What am I looking at?',i).body,p.note)
    assert.equal(viewReply('What can I conclude?',i).body,p.limit)
    for(const id of [...p.sources,...conceptReply(p.ask).refs]){
      assert.ok(trialSources.some(r=>r.id===id&&r.url.startsWith('https://')))
    }
  }
  assert.equal(count,27)
  assert.equal(position(lessonLength).ended,true)
  assert.equal(conceptReply('What treatment is right for me?'),undefined)
  assert.equal(viewReply('What can I do for my diagnosis?',1),undefined)
})

test('the introduction is filed before the five timed chapters and continues through restarts',t=>{
  const f=fixture(t)
  assert.throws(()=>f.r.create({...request,intro:'other'}),e=>e.status===400)
  assert.throws(()=>f.r.create({...guidedRequest,custom:true}),e=>e.status===400)
  const job=f.r.create(guidedRequest)
  assert.equal(job.programmeSeconds,246)
  assert.deepEqual(job.events,[])
  assert.equal(introIsLive(job),true)
  assert.equal(job.intro.items.length,0)
  for(const [i,s] of scenes.entries()){
    f.set(s.end*1000-10)
    const before=f.r.tick()
    assert.equal(before.events.length,0)
    assert.equal(before.intro.items.length,i)
    assert.throws(()=>f.r.create(request),e=>e.active===job.id)
    f.set(s.end*1000)
    f.reload()
    const found=f.r.get(job.id),item=found.intro.items[i]
    assert.equal(found.intro.items.length,i+1)
    assert.equal(item.filedAt,new Date(f.start+s.end*1000).toISOString())
    assert.equal(item.title,primer[i].title)
    assert.ok(reportHTML(found).includes(item.title))
    assert.ok(reportMarkdown(found).includes(item.title))
    assert.equal(found.events.length,i===5?1:0)
    assert.equal(found.elapsed,0)
  }
  assert.equal(introIsLive(f.r.tick()),false)
  f.set(246000)
  f.reload()
  const final=f.r.get(job.id)
  assert.equal(final.status,'completed')
  assert.equal(final.intro.status,'completed')
  assert.equal(final.intro.completedAt,final.readingAt)
  assert.equal(final.events[0].at,final.readingAt)
  assert.equal(final.stages.length,5)
  assert.equal(final.events.length,22)
  assert.equal(final.total,148)
  assert.equal(final.elapsed,148)
  assert.equal(final.completedAt,new Date(f.start+246000).toISOString())
  assert.equal(JSON.parse(readFileSync(join(f.dir,'events.json'))).intro.items.length,6)
  assert.ok(!reportHTML(final).includes('draft-marker'))
  const next=f.r.create(request)
  assert.equal(next.intro,undefined)
  assert.equal(next.events.length,1)
  assert.equal(next.id,'R-0002')
})
