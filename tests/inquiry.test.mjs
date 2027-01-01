import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Ledger,project} from '../server/jobs.mjs'
import {investigate,inquiries,choiceNote} from '../src/inquiry.js'
import {nist} from '../src/model.js'

const ask=(filter='10',limit=.5)=>({mode:'optics',find:'first-crossing',filter,limit})
test('search compares every wavelength in every annual record with the same filter in 1974',()=>{
  for(const filter of nist.filters){
    const t=filter.transmittancePercent
    for(const limit of [0,.05,.1,.25,.5,.6,1,2,100]){
      const a=investigate(ask(filter.id,limit))
      assert.equal(a.trace.length,18)
      const outside=[]
      for(let i=1;i<19;++i){
        const pct=t[i].map((x,j)=>Math.round(100*x)-Math.round(100*t[0][j]))
        const values=pct.map((x,j)=>100*x/Math.round(100*t[0][j]))
        const max=Math.max(...values.map(Math.abs))
        const j=values.findIndex(x=>Math.abs(x)===max)
        const q=a.trace[i-1]
        assert.equal(q.year,1974+i)
        assert.equal(q.nm,nist.wavelengthsNm[j])
        assert.ok(Math.abs(q.relativePercent-values[j])<5.1e-9)
        assert.equal(q.outside,max>limit)
        if(max>limit)outside.push(i+1974)
      }
      assert.equal(a.firstYear,outside[0]??null)
      assert.equal(a.years.length,outside.length?2:1)
      if(outside.length)assert.deepEqual(a.years,[outside[0]-1,outside[0]])
    }
  }
})
test('0.5% flags the 10% filter in 1986 then re-enters in 1987, 0.6% keeps ties inside',()=>{
  const search=investigate(ask())
  assert.deepEqual(search.years,[1985,1986])
  assert.equal(search.backInside,1987)
  assert.equal(search.trace[11].nm,590)
  assert.equal(search.firstYear,1986)
  assert.equal(investigate(ask('10',.6)).firstYear,null)
  assert.deepEqual(investigate(ask('10',.6)).years,[1989])
  assert.deepEqual(inquiries(ask('20')).requests,[{mode:'optics',filter:'20',limit:.5,year:1986}])
  assert.deepEqual(investigate(ask('30')).years,[1988])
  assert.deepEqual(investigate(ask('10',0)).years,[1974,1975])
})
test('automatic year selection stays attached to both reports across pauses, completion and cancellation',()=>{
  let t=1000
  const db=new Ledger(':memory:',()=>t)
  try {
    let a=db.create(ask())
    assert.equal(a.series.total,2)
    assert.equal(a.request.year,1985)
    assert.match(choiceNote(a),/before/)
    assert.equal(a.events[1].type,'selection')
    db.action(a.id,{action:'pause'})
    t+=1000000
    assert.equal(db.tick().elapsed,0)
    db.action(a.id,{action:'resume'})
    t+=104000
    let b=project(db.tick())
    assert.equal(b.status,'completed')
    assert.equal(b.result.answer,false)
    assert.equal(db.get(a.id).result.answer,true)
    assert.equal(db.get(a.id).series.nextId,b.id)
    assert.deepEqual(b.series.investigation,a.series.investigation)
    assert.match(choiceNote(b),/first year outside/)
    assert.equal(db.list()[0].find,'first-crossing')
    const single=db.create(ask('20'))
    t+=52000
    assert.equal(db.tick().id,single.id)
    assert.equal(db.tick().result.answer,true)
    assert.equal(single.series.total,1)
    const stop=db.create(ask())
    db.action(stop.id,{action:'cancel'})
    t+=500000
    assert.equal(db.tick().id,stop.id)
    assert.equal(db.tick().series.skipped,1)
    assert.equal(db.tick().result,undefined)
  }finally{db.close()}
})
test('an archive question rejects simultaneous years, wrong modes, extra instructions and nested playlists',()=>{
  const db=new Ledger(':memory:')
  try {
    for(const bad of [{mode:'archive'},{year:1974},{limit:-1},{find:'other'},{filter:10},{find:true},{filter:'0'},{device:'anything'}]){
      assert.throws(()=>db.create({...ask(),...bad}),e=>e.status===400)
    }
    assert.throws(()=>db.playlist({requests:[ask(),ask()]}),e=>e.status===400)
    assert.equal(db.list().length,0)
  }finally{db.close()}
})
