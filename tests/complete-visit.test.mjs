// In-process integration tests. No TCP listener, media, real-time waits or installed data.
import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {EventEmitter} from 'node:events'
import {tmpdir} from 'node:os'
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {readingAPI} from '../server/reading-http.mjs'

const V='/api/visits',R='/api/reviews',E='/api/essays/'
const original={mode:'first-visit'},extended={...original,intro:'medicine'}
const start=Date.UTC(2031,10,25,23,54,12,321)
const iso=ms=>new Date(start+ms).toISOString()
const handoff=477500,study=575500,finish=723500
const cuts=[13,28,44,59,78,98],stages=[0,1,2,3,4]
const ids=rows=>rows.map(row=>row.id)
const read=(...path)=>readFileSync(join(...path),'utf8')
const json=(...path)=>JSON.parse(read(...path))

function fixture(t){
  const root=mkdtempSync(join(tmpdir(),'moneta-complete-'))
  const v=join(root,'visits'),r=join(root,'reviews')
  let api,elapsed=0
  t.mock.method(Date,'now',()=>start+elapsed)
  t.mock.timers.enable({apis:['setInterval']})
  t.after(()=>{try{api?.close()}finally{rmSync(root,{recursive:true,force:true})}})
  function restart(ms){
    api?.close()
    elapsed=ms
    api=readingAPI({runtime:root,reports:r,visitsDirectory:v,
      json(res,data,status=200){res.status=status;res.data=structuredClone(data)}})
  }
  function tick(ms){
    elapsed=ms
    t.mock.timers.tick(450) // one service pulse, even after a large clock jump
  }
  async function request(path,packet,expected=200){
    const res={
      setHeader(name,value){this[name.toLowerCase()]=value},
      writeHead(status){this.status=status},
      end(value){this.data=path.endsWith('.json')?JSON.parse(value):value}
    }
    try{
      // server.mjs delegates first-visit packets at /evaluate directly to begin.
      if(path==='/evaluate')api.begin(res,structuredClone(packet))
      else await api.route({method:packet===undefined?'GET':'POST'},res,path,async()=>structuredClone(packet))
    }catch(error){
      if(!error.status)throw error
      res.status=error.status
    }
    assert.equal(res.status,expected,path)
    if(expected===202)assert.equal(res.location,(res.data.id.startsWith('V')?V:R)+'/'+res.data.id)
    return res.data
  }
  async function watch(){
    const res=new EventEmitter()
    res.writeHead=code=>assert.equal(code,200)
    res.write=line=>{if(line.startsWith('data: '))res.latest=JSON.parse(line.slice(6))}
    await api.route({method:'GET'},res,R+'/live')
    t.after(()=>res.emit('close'))
    return res
  }
  restart(0)
  return {v,r,tick,restart,request,watch,visit:()=>request(V+'/V-0001.json'),review:()=>request(R+'/R-0001.json')}
}

function complete(doc,delay=0){
  assert.equal(doc.status,'completed')
  assert.equal(doc.startedAt,iso(0))
  assert.equal(doc.seconds,477.5)
  assert.equal(doc.total,(finish+delay)/1000)
  assert.equal(doc.completedAt,iso(delay+finish))
  assert.equal(doc.index,38)
  assert.equal(doc.count,5)
  assert.equal(doc.entries.length,38)
  assert.deepEqual(doc.entries.flatMap(e=>e.card?[e.card.stage]:[]),stages)
  let end=0
  for(const [index,e] of doc.entries.entries()){
    assert.equal(e.index,index)
    assert.equal(e.at,end)
    assert.equal(e.filedAt,iso(e.end*1000))
    assert.match(e.transcript,/\S/)
    assert.match(e.narrationSha256,/^[a-f0-9]{64}$/)
    end=e.end
  }
  assert.equal(end,477.5)
  const r=doc.review
  assert.equal(r.visitId,doc.id)
  assert.equal(r.id,doc.studyId)
  assert.equal(r.startedAt,doc.studyAt)
  assert.equal(r.startedAt,iso(delay+handoff))
  assert.deepEqual(r.request,{mode:'oncology',intro:'medicine'})
  assert.equal(r.status,'completed')
  assert.equal(r.programmeSeconds,246)
  assert.equal(r.total,148)
  assert.equal(r.intro.seconds,98)
  assert.equal(r.intro.startedAt,r.startedAt)
  assert.equal(r.intro.completedAt,r.readingAt)
  assert.equal(r.readingAt,iso(delay+study))
  assert.equal(r.intro.status,'completed')
  assert.deepEqual(r.intro.items.map(i=>i.end),cuts)
  for(const i of r.intro.items){
    assert.equal(i.filedAt,iso(delay+handoff+i.end*1000))
    assert.match(i.transcript,/\S/)
    assert.match(i.narrationSha256,/^[a-f0-9]{64}$/)
    assert.ok(i.refs.length)
  }
  assert.equal(r.events.length,22)
  assert.equal(r.events[0].at,r.readingAt)
  assert.equal(r.events.at(-1).at,doc.completedAt)
  assert.equal(r.completedAt,doc.completedAt)
  for(const event of r.events)assert.equal(event.at,iso(delay+study+event.elapsed*1000))
  assert.deepEqual(r.stages.map(s=>s.stage),stages)
  assert.deepEqual(r.events.filter(e=>e.type==='filed').map(e=>e.at),r.stages.map(s=>s.completedAt))
}

test('Only the two first-visit packets are accepted and both entry points share one active ID',async t=>{
  const c=fixture(t)
  for(const packet of [
    ...[null,true,1,'','Medicine','medicine ',['medicine'],{}].map(intro=>({...original,intro})),
    {...original,custom:true},{...extended,speed:1},{...extended,studyId:'R-0001'}
  ]){
    await c.request(V,packet,400)
    await c.request('/evaluate',packet,400)
  }
  for(const packet of [null,false,'first-visit',[],{},{intro:'medicine'},{mode:'oncology',intro:'medicine'}])await c.request(V,packet,400)
  assert.deepEqual(await c.request(V),[])
  const [first,repeated]=await Promise.all([c.request('/evaluate',extended,202),c.request(V,extended,409)])
  assert.equal(first.id,'V-0001')
  assert.equal(first.total,723.5)
  assert.deepEqual(first.request,extended)
  assert.equal(repeated.active,first.id)
  assert.equal((await c.request(V,original,409)).active,first.id)
  assert.deepEqual(ids(await c.request(V)),[first.id])
  assert.deepEqual(await c.request(R),[])
})

test('Each introductory item reaches both automatic archives before the next chapter begins',async t=>{
  const c=fixture(t)
  await c.request(V,extended,202)
  const stream=await c.watch()
  c.tick(handoff-1)
  assert.equal(stream.latest,null)
  assert.equal((await c.visit()).entries.length,37)
  assert.deepEqual(await c.request(R),[])
  c.tick(handoff)
  const first=await c.visit()
  assert.equal(first.studyId,'R-0001')
  assert.equal(first.studyAt,iso(handoff))
  assert.equal(first.total,723.5)
  assert.equal(first.review.intro.status,'playing')
  assert.equal(first.review.intro.items.length,0)
  assert.deepEqual(first.review.events,[])
  for(const [i,seconds] of cuts.entries()){
    const at=handoff+seconds*1000
    c.tick(at-1)
    const before=await c.review()
    assert.equal(before.intro.items.length,i)
    assert.deepEqual(before.events,[])
    c.tick(at)
    const a=json(c.v,'V-0001','timeline.json').review,b=json(c.r,'R-0001','events.json')
    assert.equal(a.intro.items.length,i+1)
    assert.deepEqual(a.intro.items,b.intro.items)
    assert.deepEqual(stream.latest.intro.items,b.intro.items)
    assert.deepEqual(a.events,b.events)
    assert.equal(a.events.length,at===study?1:0)
    assert.equal(a.elapsed,0)
    const item=a.intro.items[i]
    assert.equal(item.filedAt,iso(at))
    for(const ext of ['html','md']){
      assert.ok(read(c.v,'V-0001','Visit.'+ext).includes(item.transcript))
      assert.ok(read(c.r,'R-0001','Review.'+ext).includes(item.title))
    }
  }
  assert.equal((await c.request(R,{mode:'oncology'},409)).active,'R-0001')
  c.tick(finish-1)
  assert.equal((await c.visit()).status,'reading')
  assert.equal((await c.request(V,original,409)).active,'V-0001')
  c.tick(finish)
  const doc=await c.visit()
  complete(doc)
  assert.deepEqual(stream.latest.events,doc.review.events)
  for(const [path,dir,base] of [[V+'/V-0001',join(c.v,'V-0001'),'Visit'],[R+'/R-0001',join(c.r,'R-0001'),'Review']]){
    const html=await c.request(path+'.html'),md=await c.request(path+'.md')
    assert.equal(html,read(dir,base+'.html'))
    assert.equal(md,read(dir,base+'.md'))
    assert.doesNotMatch(html+md,/\b(undefined|NaN)\b/)
    const items=doc.review.intro.items
    for(const [index,item] of items.entries()){
      const section=text=>text.split(item.title)[1]?.split(items[index+1]?.title)[0]
      const inHTML=section(html.replaceAll('&amp;','&')),inMD=section(md)
      assert.ok(inHTML&&inMD,base+' introduction title '+item.id)
      for(const ref of item.refs){
        assert.ok(inHTML.includes('href="'+ref.url+'"'),base+' HTML source '+ref.id)
        assert.ok(inMD.includes(']('+ref.url+')'),base+' Markdown source '+ref.id)
      }
    }
  }
})

test('Overnight catch-up without intermediate pulses produces one stable pair of records',async t=>{
  const c=fixture(t)
  await c.request(V,extended,202)
  c.restart(86400000)
  const saved=await c.visit()
  complete(saved)
  assert.deepEqual(json(c.v,'V-0001','timeline.json').review,json(c.r,'R-0001','events.json'))
  c.restart(172800000)
  assert.deepEqual(await c.visit(),saved)
  assert.deepEqual(ids(await c.request(V)),['V-0001'])
  assert.deepEqual(ids(await c.request(R)),['R-0001'])
})

test('Restarts and a clock reversal preserve one linked review and leave the short visit unchanged',async t=>{
  const c=fixture(t)
  await c.request(V,extended,202)
  c.restart(handoff+45000)
  const partial=await c.visit()
  assert.equal(partial.review.intro.items.length,3)
  c.restart(handoff+14000)
  assert.deepEqual((await c.review()).intro.items,partial.review.intro.items)
  c.restart(study+63000)
  const progress=await c.review()
  assert.equal(progress.elapsed,63)
  assert.ok(progress.stages.length>0&&progress.stages.length<5)
  c.restart(finish+400000)
  const first=await c.visit()
  complete(first)
  assert.deepEqual(first.review.events.slice(0,progress.events.length),progress.events)
  assert.deepEqual(first.review.intro.items.slice(0,3),partial.review.intro.items)
  assert.deepEqual(ids(await c.request(R)),['R-0001'])
  const next=await c.request(V,original,202)
  assert.equal(next.id,'V-0002')
  assert.equal(next.total,625.5)
  c.restart(finish+400000+625500)
  const short=await c.request(V+'/V-0002.json')
  assert.equal(short.status,'completed')
  assert.equal(short.total,625.5)
  assert.equal(short.studyId,'R-0002')
  assert.equal(short.review.intro,undefined)
  assert.equal(short.review.startedAt,short.review.events[0].at)
  const withoutDate=({filedAt,...entry})=>entry
  const withoutTime=({at,...event})=>event
  assert.deepEqual(short.entries.map(withoutDate),first.entries.map(withoutDate))
  assert.deepEqual(short.review.events.map(withoutTime),first.review.events.map(withoutTime))
  assert.deepEqual((await c.visit()).review,first.review)
  assert.deepEqual(ids(await c.request(R)),['R-0002','R-0001'])
})

test('A competing review keeps its slot, then the complete follow-up starts exactly once',async t=>{
  const c=fixture(t)
  await c.request(V,extended,202)
  c.tick(handoff-10000)
  const earlier=await c.request(R,{mode:'oncology'},202)
  assert.equal(earlier.id,'R-0001')
  const delay=138000
  c.restart(handoff+delay-1)
  const waiting=await c.visit()
  assert.equal(waiting.status,'waiting')
  assert.equal(waiting.studyId,null)
  assert.equal(waiting.review,null)
  assert.equal((await c.request(V,extended,409)).active,waiting.id)
  c.restart(handoff+delay)
  const linked=await c.visit()
  assert.equal(linked.studyId,'R-0002')
  assert.equal(linked.status,'reading')
  assert.equal(linked.total,861.5)
  assert.equal(linked.review.intro.elapsed,0)
  assert.equal(linked.studyAt,(await c.review()).completedAt)
  assert.equal((await c.review()).visitId,undefined)
  assert.equal((await c.request(R,{mode:'oncology',intro:'medicine'},409)).active,linked.studyId)
  c.restart(finish+delay+100000)
  complete(await c.visit(),delay)
  assert.deepEqual(ids(await c.request(R)),['R-0002','R-0001'])
})

test('Both archives retry independently by ID after a newer session while the two notebooks stay private',async t=>{
  const c=fixture(t)
  const errors=t.mock.method(console,'error',()=>{})
  const v=join(c.v,'V-0001'),r=join(c.r,'R-0001')
  mkdirSync(c.v);mkdirSync(c.r)
  writeFileSync(v,'busy');writeFileSync(r,'busy')
  const markers=['PRIVATEVISIT7423 Ω','PRIVATEREVIEW5839 Ω']
  const first=await c.request(V,extended,202)
  assert.equal(first.files,'retrying')
  await c.request(E+first.id,{index:4,text:markers[0],version:0})
  await c.request(E+'R-0001',undefined,404)
  c.tick(handoff+1000)
  const active=await c.review()
  assert.equal(active.files,'retrying')
  await c.request(E+active.id,{index:4,text:markers[1],version:0})
  c.restart(finish+10)
  complete(await c.visit())
  assert.equal((await c.request(V,original,202)).id,'V-0002')
  c.restart(finish+625600)
  assert.equal((await c.request(R+'/current')).id,'R-0002')
  rmSync(v)
  c.tick(finish+625700)
  const archived=json(v,'timeline.json')
  complete(archived)
  assert.equal(archived.review.files,undefined)
  assert.equal((await c.visit()).files,'ready')
  assert.equal((await c.review()).files,'retrying')
  rmSync(r)
  c.tick(finish+625800)
  assert.deepEqual(json(r,'events.json'),archived.review)
  assert.equal((await c.review()).files,'ready')
  for(const [i,[dir,prefix,id]] of [[v,V,first.id],[r,R,active.id]].entries()){
    const {drafts}=await c.request(E+id)
    assert.equal(drafts.length,5)
    assert.equal(drafts[4].text,markers[i])
    const fresh=await c.request(E+id.slice(0,2)+'0002')
    assert.ok(fresh.drafts.every(d=>d.text===''&&d.version===0))
    const files=readdirSync(dir)
    assert.deepEqual(files.filter(f=>f.startsWith('Stage-')).sort(),stages.map(n=>'Stage-'+n+'.md'))
    const output=files.map(file=>read(dir,file))
    for(const ext of ['html','md','json'])output.push(JSON.stringify(await c.request(prefix+'/'+id+'.'+ext)))
    for(const value of output)for(const marker of markers)assert.ok(!value.includes(marker),'Private text leaked into '+id)
  }
  for(const call of errors.mock.calls)for(const marker of markers)assert.ok(!call.arguments.join(' ').includes(marker))
})
