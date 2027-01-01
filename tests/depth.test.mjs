import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Ledger,project} from '../server/jobs.mjs'
import {depthRequest,initialDepth,advanceDepth,visibleDepth,depthSteps,observationTimes} from '../src/depth.js'
import {absorption,frame,result,stepLabels,describe} from '../src/model.js'

const goal=nm=>({mode:'water',find:'half-light',nm})
test('all wavelengths reproduce a separate scan of the 50 depths and the closed-form solution',()=>{
  let found=0,outside=0,total=0
  for(const [nm,k] of absorption.rows){
    // Use a full grid and an independent expression for the exponential.
    const expected=Array.from({length:50},(_,i)=>(i+1)/10).find(x=>1/Math.pow(Math.E,k*x)<=.5)
    const r=result(goal(nm)),d=r.depth
    assert.equal(d.nm,nm);assert.equal(d.perMetre,k)
    assert.equal(d.next,null);assert(d.trace.length<=7)
    assert.equal(d.hi,expected??null)
    assert.equal(r.answer,!!expected)
    assert.equal(r.length,expected??5)
    assert.equal(r.readings.length,61)
    assert(Math.abs(d.continuous-Math.LN2/k)<1e-10)
    if(expected){
      found++
      assert.equal(d.status,'found')
      assert.equal(Math.round((d.hi-d.lo)*10),1)
      assert(d.lo<d.continuous&&d.hi>=d.continuous)
    }else{
      outside++
      assert.equal(d.status,'outside');assert.equal(d.trace.length,1)
      assert(d.continuous>5)
    }
    const seen=new Set()
    let last=0,lo=0,hi,proposed=5
    for(const [idx,p] of d.trace.entries()){
      total++
      assert(p.length===proposed&&p.time>last)
      assert(!seen.has(p.length))
      assert(Math.abs(100/Math.pow(Math.E,k*p.length)-p.percent)<5.01e-9)
      assert.equal(p.time,observationTimes[idx])
      assert.notEqual(p.percent.toFixed(2),'50.00','rounded comparison is ambiguous')
      seen.add(p.length);last=p.time
      if(p.percent>50)lo=p.length
      else hi=p.length
      assert.equal(p.lo,lo);assert.equal(p.hi,hi??null)
      if(p.next!==null){
        assert(p.next>lo&&p.next<hi)
        assert(Math.abs(p.next-(hi+lo)/2)<.051)
      }
      proposed=p.next
      assert.equal(visibleDepth(d,p.time-.001).trace.length,idx)
      assert.equal(visibleDepth(d,p.time).trace.length,idx+1)
    }
    assert.equal(proposed,null)
  }
  console.log({wavelengths:found+outside,found,outside,observations:total,referenceChecks:absorption.rows.length*50})
  assert.equal(found+outside,61)
})
test('the first observation is real model output and the next choice follows only after it',()=>{
  const question=goal(650)
  let d=initialDepth(question)
  for(const [i,t] of observationTimes.entries()){
    const unchanged=advanceDepth(d,t-.001)
    assert.equal(unchanged,d)
    assert.equal(d.trace.length,i)
    assert.equal(d.continuous,null)
    const next=advanceDepth(d,t)
    assert.equal(next.trace.at(-1).length,d.next)
    // A client cannot infer an observation from its interpolated animation time.
    const pending=frame({request:question,depth:d,status:'running',elapsed:t-.2},t+.2)
    assert.equal(pending.depth.trace.length,i)
    d=next
  }
  assert.deepEqual(d.trace.map(p=>p.length),[5,2.5,1.2,1.8,2.1,1.9,2])
  assert.equal(d.hi,2.1);assert.equal(d.lo,2)
  assert.equal(result(question,d).readings.find(p=>p.nm===650).percent,Number((100*Math.exp(-.34*2.1)).toFixed(6)))
})
test('plain questions retain their original variant and only a listed wavelength is valid',()=>{
  assert.equal(result({mode:'water',length:1}).depth,undefined)
  const l=new Ledger(':memory:')
  try{
    for(const bad of [{...goal(650),length:1},goal(404),goal('650'),goal(null),goal(705),goal(650.1),goal(undefined),{mode:'optics',find:'half-light',nm:650}]){
      assert.throws(()=>depthRequest(bad),{status:400})
      assert.throws(()=>l.create(bad),{status:400})
    }
    assert.throws(()=>l.playlist({requests:[goal(600),goal(700)]}),{status:400})
    assert.equal(l.list().length,0)
  }finally{l.close()}
})
test('one automatic history survives restart, pause, rewind, repeated checks and completion',()=>{
  const base=mkdtempSync(join(tmpdir(),'moneta-optics-test-')),path=join(base,'history.sqlite')
  let now=0,l=new Ledger(path,()=>now)
  try{
    const j=l.create(goal(650))
    assert.equal(j.depth.trace.length,0)
    now=17200;assert.equal(l.tick().depth.trace.length,3)
    l.action(j.id,{action:'pause'})
    l.close();now+=600000;l=new Ledger(path,()=>now)
    assert.equal(l.tick().depth.trace.length,3)
    let old=project(l.action(j.id,{action:'seek',value:1}))
    assert.equal(old.depth.trace.length,0)
    assert.equal(old.stepName,'Source')
    assert.equal(old.events.filter(e=>e.type==='comparison').length,3)
    const after=project(l.action(j.id,{action:'seek',value:4}))
    assert.equal(after.status,'paused');assert.equal(after.depth.trace.length,7)
    assert.equal(after.result,undefined)
    assert.equal(after.stepName,'Check')
    l.action(j.id,{action:'resume'})
    now+=30000
    const saved=project(l.tick())
    assert.equal(saved.id,j.id);assert.equal(saved.status,'completed')
    assert.equal(saved.events.filter(e=>e.type==='comparison').length,7)
    assert.deepEqual(saved.result,result(goal(650)))
    assert.equal(l.list()[0].find,'half-light')
    l.close();l=new Ledger(path,()=>now+900000)
    assert.deepEqual(project(l.get(j.id)),saved)
  }finally{l.close();rmSync(base,{recursive:true,force:true})}
})
test('one late clock tick catches up all checks in chronological order across a sleep',()=>{
  let t=1000
  const l=new Ledger(':memory:',()=>t)
  try{
    for(const [nm] of absorption.rows){
      const start=t
      const {id}=l.create(goal(nm))
      l.action(id,{action:'speed',value:8})
      t+=1200000
      const j=project(l.tick())
      assert.equal(j.status,'completed')
      assert.deepEqual(j.result,result(goal(nm)))
      assert.equal(j.events.filter(e=>e.type==='comparison').length,j.result.depth.trace.length)
      assert.deepEqual(j.events.filter(e=>e.type==='step').map(e=>e.label),depthSteps.slice(1))
      for(const [i,v] of j.events.entries()){
        assert.equal(Date.parse(v.at),start+v.elapsed*125)
        if(i>0)assert(v.elapsed>=j.events[i-1].elapsed)
      }
      for(let elapsed=0;elapsed<=41;elapsed+=.5){
        const s=frame(j,elapsed),rubric=describe(s)
        assert.equal(stepLabels(s)[s.step],depthSteps[s.step])
        assert.deepEqual(rubric.source,['water-01'])
        assert(!/(undefined|null|NaN)/.test(JSON.stringify([rubric.title,rubric.body,rubric.why])))
      }
    }
  }finally{l.close()}
})
test('cancel records only observed comparisons and never publishes a result',()=>{
  let t=0
  const l=new Ledger(':memory:',()=>t)
  try{
    const {id}=l.create(goal(700))
    t=16000
    const j=l.action(id,{action:'cancel'})
    assert.equal(j.depth.trace.length,2)
    t+=50000
    assert.deepEqual(l.tick(),j);assert.equal(j.result,undefined)
    assert.equal(j.status,'canceled')
  }finally{l.close()}
})
