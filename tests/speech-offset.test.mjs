import assert from 'node:assert/strict'
import test from 'node:test'
import {speechOffset} from '../src/ui/voice.js'
import {intervals,readEnd,readStart} from '../src/reading.js'

test('Every regular clinical chapter update keeps its opening word',()=>{
  const durations=[8.376,17.088,18.672,17.688,17.856,17.472]
  for(const [step,decoded] of durations.entries()){
    const slot=readEnd(step-1)-readStart(step-1)
    assert.equal(slot,intervals[step])
    for(const late of [0,.012,.184,.679,1,1.5])assert.equal(speechOffset(late,slot,decoded),0)
  }
})
test('A genuine join skips to the current sentence and respects cancelled or missed clips',()=>{
  for(const at of [-.47,0,1.501,5.45,8,12,Infinity])assert.equal(speechOffset(at,12,8),at)
  assert.equal(speechOffset(.36,12,9,.35),.36)
  assert.equal(speechOffset(.3,12,9,.35),0)
  assert.equal(speechOffset(.21,12,11.76),.21)
  assert.equal(speechOffset(.21,12,11.69),0)
  assert.equal(speechOffset(.5,12,.4),.5)
})
