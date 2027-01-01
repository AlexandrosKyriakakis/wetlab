import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lessonReply} from '../src/ui/guidebook.js'
import {route} from '../src/ui/tour.js'
import {guide} from '../src/guide.js'
import {questionContext} from '../src/ui/sight.js'
test('Iris names every stop, its explanation and the following stop',()=>{
  for(const [index,[id,,body]] of route.entries()){
    const ask=(intent,walking=false)=>lessonReply(intent,{index,walking},id,'')
    const now=ask('now')
    assert(now.body.includes(body))
    assert.equal(now.target,id)
    assert.deepEqual(now.refs,guide[id].sources)
    assert.equal(ask('why').body,'Stop '+(index+1)+' of 9. '+guide[id].why)
    assert(ask('now',true).body.includes('walking to'))
    if(index+1<route.length)assert.equal(ask('next').target,route[index+1][0])
    else assert(ask('next').body.includes('last stop'))
  }
})
test('new equipment takes precedence and reference to a run uses run data',()=>{
  assert.equal(lessonReply('why',{index:1},'desk','Why?'),undefined)
  assert.equal(lessonReply('why',{index:1},'terminal','Why is the arm moving?'),undefined)
  assert.equal(lessonReply('next',{index:1},'terminal','What happens in this run?'),undefined)
  assert.equal(lessonReply(null,{index:1},'terminal',''),undefined)
  assert.equal(lessonReply('now',{index:91},'terminal',''),undefined)
})
test('a later walking update cannot change the stop in a sent question',()=>{
  const data={lesson:{index:4,walking:true},selected:'balance'}
  const history=questionContext(data)
  data.lesson.index=6;data.lesson.walking=false
  const reply=lessonReply('now',history.lesson,history.selected,'What is happening right now?')
  assert(reply.body.includes('Stop 5 of 9')&&reply.body.includes('walking'))
})
