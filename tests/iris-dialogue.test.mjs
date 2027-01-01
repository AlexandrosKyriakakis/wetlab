import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {bank} from '../server/answers.mjs'
import {rank,close} from '../server/semantic.mjs'
import {normalize,offset,duration,describe,frame,result} from '../src/model.js'
import {guide} from '../src/guide.js'
import {companion} from '../src/ui/guidebook.js'
import {questionContext} from '../src/ui/sight.js'

after(close)
const hit=(id,key)=>({id,key,x:0,y:0})
const pen=hit('reader','jotter'),fridge=hit('fridge','srfvg'),chair=hit('chair','labsit2')
const select=({id,key})=>({selected:id,product:key})
function run(mode='water',step=3,elapsed,id='M-0001'){
  const request=mode==='depth'?{mode:'water',find:'half-light',nm:650}:normalize({mode})
  const job={id,request,elapsed:elapsed??offset(request.mode,step)+.2,status:'running',speed:1}
  if(job.elapsed===duration(request.mode)){
    job.status='completed'
    job.result=result(request)
  }
  return {s:frame(job),job}
}

// Exercise the shared chat without a browser or a network. The icon stub
// allows checking the actual navigation and source links on each turn.
function chat(t,initial={}){
  t.mock.method(globalThis,'fetch',async(path,{body})=>{
    assert.equal(path,'/api/ask')
    return {ok:true,json:()=>rank(JSON.parse(body).question,bank)}
  })
  const before=globalThis.document
  globalThis.document={createElementNS:()=>({setAttribute(){},appendChild(){},append(){},outerHTML:'<svg/>'})}
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document})
  const state={...run(),selected:'',product:'',sight:dir=>dir==='left'?pen:dir==='right'?chair:fridge,...initial}
  let answer
  const iris=companion(()=>state,{speak:q=>{answer=q}},()=>{})
  const ask=async(q,snap)=>{
    answer=''
    await iris.ask(q,snap)
    assert.ok(answer,q)
    return answer
  }
  const link=()=>iris.html().split('<article').at(-1).split('</article>')[0]
  return {ask,link,state,iris}
}

test('Iris keeps the physical station when a product appears at several places',async t=>{
  const {ask,link,state}=chat(t,select(fridge))
  assert.match(await ask('What is on my left?'),/pen/)
  for(const q of ['Who made it?','How big is it?','How do you know?','Repeat that.','Is it needed?','Where is it?']){
    await ask(q)
    assert.match(link(),/look-reader.*walk-reader/,q)
    assert.doesNotMatch(link(),/look-desk|walk-desk/,q)
  }
  assert.match(await ask('What is this?'),/refrigerator/)
  Object.assign(state,select(hit('rack','jotter')),{held:'Pen'})
  assert.match(await ask('What am I holding?'),/Pen.*Parker/)
  assert.match(link(),/look-rack.*walk-rack.*product-jotter/)
  assert.match(await ask('What is on my right?'),/chair/)
  assert.match(await ask('Who made it?'),/Bimos/)
  assert.match(await ask('What am I holding?'),/Pen.*Parker/)
})

test('short questions use a new direction, preserve the last item and avoid guessing an unverified brand',async t=>{
  const {ask,link,state}=chat(t)
  assert.match(await ask('What is on my left?'),/pen/)
  assert.match(await ask('And on my right?'),/chair/)
  assert.match(await ask('And the one on my left?'),/pen/)
  assert.match(await ask('And on my right?'),/chair/)
  assert.match(await ask('Who makes it?'),/Bimos/)
  assert.match(await ask('What about the middle?'),/refrigerator/)
  state.sight=()=>hit('room','window')
  assert.match(await ask('And this one?'),/windows/)
  for(const q of ['What brand is it?', 'Why?', 'Tell me more about it.']){
    assert.match(await ask(q),/no verified make/,q)
    assert.doesNotMatch(link(),/product-dr6000|Hach/)
  }
  state.sight=()=>null
  await ask('What am I looking at?')
  assert.match(await ask('Who made it?'),/which item/)
  assert.doesNotMatch(link(),/product-|look-water/)
})

test('why and simpler explanations follow the answered step while live prompts read the latest one',async t=>{
  const {ask,state}=chat(t,{...run('optics',2),...select(fridge)})
  const earlier=questionContext(state)
  Object.assign(state,run('optics',3))
  assert.match(await ask('What is happening right now?',earlier),/baseline/i)
  assert.equal(await ask('Why?'),describe(earlier.s).why)
  assert.equal(await ask('What does that mean?'),describe(earlier.s).body)
  assert.equal(await ask('Why this step?'),describe(state.s).why)
  await ask('What happens next?')
  assert.equal(await ask('And why?'),describe({...state.s,step:4}).why)
  await ask('What was the previous step?')
  assert.equal(await ask('Why is that?'),describe(earlier.s).why)
  assert.match(await ask('What is this?'),/refrigerator/)
})

test('tour stops, active runs and selected items have separate explanations',async t=>{
  const {ask,state,link}=chat(t,{...select(fridge),lesson:{index:3}})
  assert.match(await ask('What happens next?'),/analytical balance/)
  assert.equal(await ask('Why?'),guide.balance.why)
  assert.match(link(),/walk-balance/)
  assert.match(await ask('What was the request?'),/blue.*red/i)
  assert.match(await ask('Can you simplify that?'),/each color/)
  state.lesson=null
  assert.match(await ask('Why?'),/clear door/)
  await ask('What is on my left?')
  state.lesson={index:3}
  assert.match(await ask('Why?'),/Stop 4.*clear door/)
})

test('earlier replies keep their subject, and different selections, jobs, refusals and resets clear it',async t=>{
  const {ask,state,link,iris}=chat(t)
  const first=await ask('What is on my left?')
  await ask('What is on my right?')
  assert.equal(await ask('What did you say before that?'),first)
  assert.match(await ask('Who made it?'),/Parker/)
  Object.assign(state,select(fridge))
  assert.match(await ask('Who made it?'),/Liebherr/)
  assert.match(await ask('What did you say before that?'),/no earlier answer/)
  state.selected=state.product=''
  await ask('What is on my left?')
  Object.assign(state,run('water',3,17,'M-0002'))
  assert.match(await ask('Who made it?'),/which item/)
  await ask('What is on my left?')
  assert.doesNotMatch(await ask('Start the real robot.'),/Parker|robot arm/i)
  assert.match(link(),/GUIDE SCOPE/)
  assert.match(await ask('Who made it?'),/which item/)
  iris.reset()
  assert.match(await ask('Repeat that'),/no earlier answer/)
})

test('an activity answer about the arm keeps its subject without taking over explicit run questions',async t=>{
  const {ask,state}=chat(t,{...run('optics',1),...select(fridge)})
  assert.match(await ask('Who makes the robotic arm?'),/Franka/)
  assert.match(await ask('What is it doing?'),/arm.*filter/)
  assert.match(await ask('Why is it doing that?'),/request identifies/)
  assert.match(await ask('What is it going to do next?'),/filter travels/)
  assert.match(await ask('What brand is it?'),/Franka/)
  assert.equal(await ask('Why this step?'),describe(state.s).why)
  assert.match(await ask('What is this?'),/refrigerator/)
})

test('a result and a half-light choice keep their own explanation instead of switching to the instrument',async t=>{
  const {ask,state}=chat(t,{...select(fridge),...run('water',5,duration('water'))})
  assert.match(await ask('What is the result?'),/blue light/)
  assert.match(await ask('Why?'),/absorbs red more strongly/i)
  assert.match(await ask('How do you know?'),/Pope and Fry/)
  assert.match(await ask('Tell me more.'),/absorption/)
  Object.assign(state,run('depth',3,17,'M-0003'))
  assert.match(await ask('What was the last check?'),/1\.2 m/)
  Object.assign(state,run('depth',3,23,'M-0003'))
  assert.match(await ask('Why did it pick that distance?'),/1\.25 m.*1\.2 m/)
  assert.match(await ask('Why did it choose this distance?'),/1\.8 m and 2\.1 m.*1\.9 m/)
  assert.match(await ask('Tell me more.'),/longer.*shorter/)
  assert.match(await ask('What does that mean?'),/shortest path/)
  assert.match(await ask('What happens next?'),/2\.0 m/)
  Object.assign(state,run('depth',3,25,'M-0003'))
  assert.match(await ask('How did it choose that distance?'),/2\.0 m.*1\.9 m and 2\.1 m/)
  assert.match(await ask('What is the result?'),/2\.1 m.*48\.97%/)
  Object.assign(state,run('water',3,17,'M-0004'))
  state.job.status=state.s.status='canceled'
  assert.match(await ask('What is the result?'),/canceled/)
  assert.match(await ask('Why?'),/canceled/)
})
