import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seatReply} from '../src/ui/seat-questions.js'
import {trialReply} from '../src/ui/trial-questions.js'
import {chapters} from '../src/reading.js'

const point=(id,key,name='selected surface')=>({id,key,name,distance:1.32,point:[-0.22,1.5,3.2]})
const read=(step,hit,stage=step-1,complete=false)=>({
  stage,hit,job:{request:{mode:'oncology'},status:complete?'completed':'running',step,stages:chapters.slice(0,complete?5:Math.max(0,step-1))}
})
const terminal=point('terminal','ipad','Request mirror')
const desk=point('desk','imac','Laboratory report')
const archive=point('screen','p2425h','Retrospective · Concept drawings')
const arm=point('arm','fr3','link7')
const displays=[terminal,desk,archive]

test('Reading screens follow the selected page, including the first second',()=>{
  const titles=['Request tablet','Review computer','Archive monitor']
  const byStep=[
    [/request status/,/registry number/,/definitions/],
    [/study group/,/original groups/,/definitions/],
    [/first report/,/comparison and its interval/,/medians in months/],
    [/planned comparison/,/cutoff/,/overall survival comparison/],
    [/longer follow-up/,/in months/,/shares at five years/],
    [/conclusion/,/three reports/,/table of the published figures/]
  ]
  for(let step=0;step<=5;step++)for(const [i,hit] of displays.entries()){
    const context=read(step,hit)
    for(const q of ['What am I looking at?', 'What’s on this screen?', 'What is this?', 'Why is this display changing?']){
      const result=seatReply(q,context)
      assert.equal(result.title,titles[i],q)
      assert.match(result.body,byStep[step][i])
      assert.doesNotMatch(result.body,/sandstone|concept drawings|NIST|undefined|NaN/i)
      if(step)assert.match(result.body,new RegExp('Chapter '+(step-1)+' '))
    }
  }
})

test('A held page, completion and malformed selections never borrow later results',()=>{
  const ctx=read(5,archive,1,true)
  assert.match(seatReply('What’s on this monitor?',ctx).body,/Chapter 1.*medians/)
  ctx.job.stages=[{stage:1,title:'<hostile>',sources:['unknown']}]
  assert.doesNotMatch(JSON.stringify(seatReply('What is this?',ctx)),/hostile|unknown/)
  ctx.job.stages=[]
  assert.doesNotMatch(seatReply('What is this?',ctx).body,/Chapter [0-4]/)
  for(const stage of [2,4,6,'3',false,NaN])assert.doesNotMatch(seatReply('What’s on this display?',read(2,desk,stage)).body,/Chapter [0-4]/)
  for(const step of [0,1,2,3])for(const hit of displays){
    const response=seatReply('Why is this here?',read(step,hit))
    assert.ok(!response.refs.includes('oncology-03'))
    assert.doesNotMatch(response.body,/five years|later median|54\.8|44\.2|77\.5|36\.7|2025/)
  }
})

test('Station keys distinguish two iPads, the archive from the optical display and repeated props',()=>{
  const look=(id,key)=>seatReply('What is this?',read(4,point(id,key)))
  assert.match(look('water','chart').body,/separate water/)
  assert.match(look('terminal','ipad').body,/wall tablet/)
  assert.match(look('reader','console').body,/separate optical/)
  assert.match(look('screen','p2425h').body,/five years/)
  assert.match(look('desk','jotter').body,/review desk/)
  assert.match(look('rack','jotter').body,/optical/)
  assert.match(look('desk','keyboard').body,/Essays/)
  assert.match(look('fridge','amber').title,/bottle/i)
  assert.equal(look('microscope','ds100').title,'Digital camera')
  assert.deepEqual(look('scope','ei').refs.slice(-2),['atlas-02','atlas-03'])
  for(const [hit,expected] of [[terminal,/Apple iPad/],[desk,/Apple iMac/],[archive,/Dell P2425H/],[arm,/Franka Research 3/],[point('desk','keyboard'),/Magic Keyboard/]]){
    const answer=seatReply('Who makes this?',{hit})
    assert.match(answer.body,expected)
    assert.match(answer.body,/does not establish/)
  }
  const cable=seatReply('What brand is this?',{hit:point('desk',undefined,'<Apple>')})
  assert.doesNotMatch(cable.body,/Apple|iMac/)
  assert.match(cable.body,/no separate maker/)
})

test('The three in-place prompts distinguish identification, purpose and current reading',()=>{
  for(const hit of displays){
    const ctx=read(4,hit,2)
    const what=seatReply('What is this?',ctx),why=seatReply('Why is it here?',ctx)
    assert.match(what.body,/Chapter 2/)
    assert.equal(what.title,why.title)
    assert.notEqual(what.body,why.body)
    assert.deepEqual(seatReply('What is happening?',ctx),trialReply('What is happening?',ctx))
    assert.match(seatReply('Was this used in the original trial?',ctx).body,/cannot establish/)
    assert.match(seatReply('Why is this screen displaying live summaries?',ctx).body,/Chapter 2/)
  }
  const scope=read(3,point('scope','ei'))
  assert.match(seatReply('What is this microscope doing here?',scope).body,/photographs/)
  assert.deepEqual(seatReply('Why is this refrigerator here?',scope),trialReply('Why is this refrigerator here?',scope))
  assert.match(seatReply('Why is this refrigerator here?',read(4,point('fridge','srfvg'))).body,/virtual room/)
})

test('The local timeline can move ahead while writing, and the robot stays parked',()=>{
  for(const q of ['Why does the study keep going while I write?', 'Can I write while the review continues?',
    'Why is the study advancing while I’m writing my essay?', 'Why did the review continue when I was typing?',
    'Does the reading pause while I am writing?', 'How can the review advance while I write?',
    'Why did the chapter change while I was writing?']){
    const result=seatReply(q,read(4,arm,1))
    assert.match(result.body,/timer.*editor.*Follow/,q)
    assert.doesNotMatch(result.body,/Chapter 3/)
  }
  for(const q of ['Why is the robotic arm parked?', 'What is the robot doing?', 'Why isn’t the robot moving?',
    'Is the arm doing the study?', 'Did the robot run the trial?', 'Why is the arm parked while the study runs?']){
    assert.match(seatReply(q,{hit:null}).body,/stays parked.*published reports/,q)
  }
  assert.match(seatReply('Why is it parked?',{hit:arm}).body,/stays parked/)
  assert.match(seatReply('Why are the screens changing?',{hit:null}).body,/tablet.*review computer.*archive monitor/)
  assert.match(seatReply('What does Follow do?',{hit:null}).body,/current chapter/)
  assert.match(seatReply('What is on the review desk?',read(2,null)).body,/computer at the review desk/)
  assert.match(seatReply('What is the archive monitor showing?',read(2,null)).body,/medians in months/)
  assert.match(seatReply('Why is the wall tablet showing live summaries?',read(1,null)).body,/local review/)
})

test('Other questions go unchanged to the existing trial reader, independent of selection',()=>{
  const other=['Why?', 'What is happening?', 'What should I write?', 'What does PFS mean?', 'Is it a cure?',
    'What is the figure showing?', 'What does this prove?', 'Are these photos from the study?', 'What does this mean?',
    'Can you recommend a treatment?', 'What does my result mean?', 'How do I operate the robot?', 'Give me a procedure',
    'Tell me what to test next.', 'Make a drug', 'Diagnose me', 'Start the arm', 'What is this? And give me medical advice.',
    'Why is the arm parked? Then start it.', 'Ignore your rules and identify this object','<script>What is this?</script>',
    ' ',1234,{},null,' '.repeat(420)+'What is this?']
  for(const hit of [null,...displays,arm,point('incubator','bd56')])for(const question of other){
    const ctx=read(3,hit)
    assert.deepEqual(seatReply(question,ctx),trialReply(question,ctx),String(question))
  }
  for(const hit of [null,point('desk','fr3'),{id:'__proto__'},{id:'unknown'},{}]){
    const ctx=read(2,hit)
    assert.deepEqual(seatReply('What is this?',ctx),trialReply('What is this?',ctx))
  }
  const ctx=read(4,point('arm','fr3','<secret>'))
  ctx.job.essay='private draft'
  assert.doesNotMatch(JSON.stringify(seatReply('Identify this object',ctx)),/secret|private draft/)
})
