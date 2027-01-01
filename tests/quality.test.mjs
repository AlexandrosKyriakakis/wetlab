import {test} from 'node:test'
import assert from 'node:assert/strict'
import {displayRatio,steadyView,sizes} from '../src/panorama/quality.js'
test('the Auto setting can only change between the two tested allocations',()=>{
  for(const [role,width] of [['left',2560],['right',2560],['center',2560],['below',1728]]){
    const buffer=(mode,still)=>Math.round(width*displayRatio(mode,role,width,still))
    assert.equal(buffer('auto',false),width)
    assert.equal(buffer('auto',true),role==='below'?3456:3840)
    for(const mode of sizes.slice(0,-1))assert.equal(buffer(mode,false),buffer(mode,true))
  }
})
test('rest, single redraws and momentary taps keep all four buffers in place',()=>{
  const ready=steadyView()
  for(let t=0;t<3e4;t+=20)assert.equal(ready(t,t%200<=40),true)
})
test('one switch in each direction during sustained turns with short pauses',()=>{
  for(const hz of [8,12,24,30,50,59.94,60,90,120]){
    const ready=steadyView()
    const changes=[]
    let state=true
    for(let i=0;i<5*hz;i++){
      const t=i*1000/hz,high=ready(t,t>750&&t<4200&&(t<1800||t>2000))
      if(state!==high)changes.push(t)
      state=high
    }
    assert.equal(changes.length,2)
    assert(changes[0]>=798&&changes[0]<=1100)
    assert(changes[1]>=4475&&changes[1]<=4725)
  }
})
