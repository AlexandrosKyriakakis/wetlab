import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Ledger,project} from '../server/jobs.mjs'

const optics={mode:'optics'}, water={mode:'water'}, archive={mode:'archive'}
const list={requests:[optics,water,archive]}
test('playlists are bounded and validated in full before the first replay',()=>{
  const ledger=new Ledger(':memory:')
  try{
    for(const bad of [{},{requests:[]},{requests:[water]}, {requests:[water,water],loop:true},{requests:[water,{...optics,foo:'bar'}]},{requests:Array(9).fill(water)}]){
      assert.throws(()=>ledger.playlist(bad),e=>e.status===400)
      assert.equal(ledger.list().length,0)
    }
    const a=ledger.playlist(list)
    assert.equal(a.series.position,1)
    assert.equal(a.series.upcoming.length,2)
    assert.throws(()=>ledger.playlist(list),e=>e.status===409)
    assert.throws(()=>ledger.create(water),e=>e.status===409)
  }finally{ledger.close()}
})
test('unattended replays survive closed sessions and keep independent reports',()=>{
  let t=1000
  const dir=mkdtempSync(join(tmpdir(),'moneta-playlist-'))
  const start=()=>new Ledger(join(dir,'history.sqlite'),()=>t)
  let db=start()
  try{
    const j=db.playlist(list)
    assert.equal(j.series.id,j.id)
    t+=52000
    const next=db.tick()
    assert.equal(next.series.id,j.id)
    assert.equal(next.series.position,2)
    assert.equal(next.elapsed,0)
    assert.equal(db.get(j.id).result.answer,false)
    assert.equal(db.get(j.id).series.nextId,next.id)
    assert.equal(db.get(j.id).finishedAt,next.startedAt)
    db.action(next.id,{action:'pause'})
    t+=50000
    assert.equal(db.tick().elapsed,0)
    db.action(next.id,{action:'speed',value:2})
    db.action(next.id,{action:'resume'})
    db.close()
    t+=32000
    db=start()
    const c=project(db.tick())
    assert.equal(c.elapsed,23)
    assert.equal(c.speed,2)
    assert.equal(c.stageReached,1)
    assert.equal(c.series.position,3)
    assert.equal(db.get(next.id).result.readings.length,61)
    t+=55000
    assert.equal(db.tick().result.answer,null)
    assert.equal(db.list().length,3)
    assert.ok(db.list().every(r=>r.seriesId===j.id&&r.status==='completed'))
    assert.equal(db.create(water).series,undefined)
  }finally{db.close();rmSync(dir,{recursive:true})}
})
test('finish after this item, stop immediately, and catch up eight together',()=>{
  let t=1000
  const db=new Ledger(':memory:',()=>t)
  try {
    let a=db.playlist(list)
    db.action(a.id,{action:'finishList'})
    t+=250000
    assert.equal(db.tick().series.skipped,2)
    assert.equal(db.get(a.id).status,'completed')
    a=db.playlist(list)
    assert.equal(db.action(a.id,{action:'cancel'}).series.skipped,2)
    a=db.playlist({requests:Array(8).fill(water)})
    t+=1000000
    const j=db.tick()
    assert.equal(j.series.position,8)
    assert.equal(j.status,'completed')
    assert.equal(Date.parse(j.finishedAt)-Date.parse(a.startedAt),41000*8)
    assert.equal(db.list().length,10)
  }finally{db.close()}
})
