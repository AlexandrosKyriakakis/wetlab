import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Ledger,project} from '../server/jobs.mjs'
import {frame,normalize,duration,result,offset,describe} from '../src/model.js'

test('a clock drives the simulation across page closes, pause, speed and restart',()=>{
  let t=1000
  const dir=mkdtempSync(join(tmpdir(),'moneta-ledger-'))
  const start=()=>new Ledger(join(dir,'history.sqlite'),()=>t)
  let db=start()
  try {
    assert.equal(db.tick(),null)
    const a=db.create({mode:'optics'})
    assert.equal(a.id,'M-0001')
    assert.throws(()=>db.create({mode:'water'}),e=>e.status===409)
    t+=9000
    assert.equal(project(db.tick()).step,1)
    db.action(a.id,{action:'pause'})
    t+=99000
    assert.equal(db.tick().elapsed,9)
    db.close()
    db=start()
    assert.equal(db.get(a.id).status,'paused')
    db.action(a.id,{action:'speed',value:2})
    db.action(a.id,{action:'resume'})
    t+=2600
    assert.equal(project(db.tick()).step,2)
    db.close()
    t+=1000000
    db=start()
    const j=db.get(a.id)
    assert.equal(j.status,'completed')
    assert.equal(j.elapsed,52)
    assert.equal(j.events.filter(e=>e.type==='step').length,5)
    assert.equal(j.result.answer,false)
    assert.equal(j.result.largest.nm,635)
    assert.equal(j.result.largest.relativePercent,.6)
    assert.equal(Date.parse(j.finishedAt),130500)
    assert.throws(()=>db.action(a.id,{action:'resume'}),e=>e.status===409)
    const b=db.create({mode:'water'})
    assert.equal(b.id,'M-0002')
    db.action(b.id,{action:'seek',value:4})
    assert.equal(project(db.tick()).step,4)
    db.action(b.id,{action:'cancel'})
    assert.equal(db.get(b.id).result,undefined)
    assert.equal(db.list().length,2)
    assert.equal(db.get(a.id).status,'completed')
    assert.equal(db.get(b.id).status,'canceled')
  }finally{db.close();rmSync(dir,{recursive:true})}
})
test('input is restricted to fixed exhibits and valid ranges',()=>{
  for(const payload of [{},{mode:'other'},{mode:'optics',year:1993},{mode:'archive',id:'custom'},{mode:'optics',filter:'50'},{mode:'optics',year:'1992'},{mode:'water',length:0},{mode:'water',length:5.1},{mode:'optics',limit:-.1},{mode:'archive',mode2:'water'},{mode:'archive',url:'file:///etc/hosts'},{mode:'constructor'},null,2,[]]){
    assert.throws(()=>normalize(payload),e=>e.status===400)
  }
})
test('water inputs, optical thresholds and retrospective archive are separate',()=>{
  const opt=result(normalize({mode:'optics',year:1992,filter:'10',limit:.6}))
  assert.equal(opt.answer,true)
  const water=result(normalize({mode:'water',length:1}))
  assert.equal(water.readings.length,61)
  assert.equal(water.readings[10].percent.toFixed(2),'99.08')
  assert.equal(water.readings[50].percent.toFixed(2),'71.18')
  const history=result(normalize({mode:'archive'}))
  assert.equal(history.answer,null)
  assert.equal(history.records.length,5)
  assert.equal(history.sources.length,8)
  for(const mode of ['optics','water','archive']){
    for(let i=0;i<6;i++){
      const s=frame({request:normalize({mode}),elapsed:offset(mode,i),status:'running'})
      assert.equal(s.step,i)
      assert.equal(s.progress,0)
      assert.ok(describe(s).why.length>25)
    }
    const last=frame({request:normalize({mode}),elapsed:duration(mode),status:'completed'})
    assert.equal(last.progress,1)
    assert.equal(last.playing,false)
  }
})
