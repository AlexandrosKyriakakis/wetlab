import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {bank} from '../server/answers.mjs'
import {rank,close} from '../server/semantic.mjs'
import {guideQuestion} from '../src/iris-question.js'
import {advanceDepth,depthRequest,initialDepth,observationTimes} from '../src/depth.js'
import {absorption,describe,duration,frame,result} from '../src/model.js'
import {companion,reply,verdict} from '../src/ui/guidebook.js'

after(close)
const goal=nm=>depthRequest({mode:'water',find:'half-light',nm})
function scene(nm,elapsed=0,status='running',recorded=elapsed){
  const request=goal(nm),depth=advanceDepth(initialDepth(request),recorded)
  const job={id:'M-0023',request,elapsed,status,speed:1,depth}
  if(status==='completed')job.result=result(request,depth)
  return {s:frame(job),job,selected:'',product:''}
}
async function ask({s,job},q){
  const answer=await rank(q,bank)
  assert.equal(answer.accepted,true,q)
  return reply(answer.id,s,'',job,guideQuestion(q))
}

test('Iris names the request, separates source from calculations and waits for an observed distance',async()=>{
  const state=scene(650)
  const task=await ask(state,'Hey Iris! What question did I send?')
  assert.match(task.body,/M-0023.*650 nm.*0\.1 m.*half or less/i)
  assert.equal(task.tip,'trace-depth')
  assert.equal(task.target,'terminal')
  assert.deepEqual(task.refs,['water-01'])
  assert.match((await ask(state,'Why half?')).body,/50%.*0\.1 m.*before rounding/)
  assert.match((await ask(state,'Why this distance?')).body,/5\.0 m.*shorter path/)
  assert.match((await ask(state,'How was this calculated?')).body,/100 × exp.*0\.34 per metre.*650 nm/)
  assert.match((await ask(state,'What was measured and what was calculated?')).body,/Pope and Fry measured.*NASA.*0\.34.*calculation/)
  assert.equal((await ask(state,'Can I try another wavelength?')).tip,'depth')
  const waiting=scene(650,17,'running',0)
  for(const q of ['How much light is left?', 'What’s next?', 'Why this step?', 'What does this graph mean?', 'What does the check mean?']){
    const {body,tip}=await ask(waiting,q)
    assert.equal(tip,'trace-depth',q)
    assert.doesNotMatch(body,/0\.00%|18\.27%|48\.97%|2\.039 m|2\.1 m|blue.*red|undefined|NaN/i,q)
  }
})

test('in progress the previous bounds explain the latest choice, and the new bounds explain the next',async()=>{
  const state=scene(650,17,'paused')
  assert.match((await ask(state,'Why did it pick this distance?')).body,/paused.*0\.0 m and 2\.5 m.*1\.25 m.*down.*1\.2 m.*66\.50%/)
  assert.match((await ask(state,'Which distance is next?')).body,/paused.*1\.8 m.*1\.2 m and 2\.5 m/)
  assert.match((await ask(state,'How many checks has it done?')).body,/3 distances/)
  assert.match((await ask(state,'How much longer will this take?')).body,/24 simulated seconds/)
  assert.match((await ask(state,'What is a nanometer?')).body,/one billionth.*650 nm/)
  assert.match((await ask(state,'Why does the distance go up and down?')).body,/longer.*shorter.*narrows/)
  assert.match((await ask(state,'What is happening right now?')).body,/Half the light.*paused.*1\.2 m/i)
  assert.equal((await ask(state,'Why this step?')).body,describe(state.s).why)
  assert.doesNotMatch((await ask(state,'What does the equation check mean?')).body,/2\.039|2\.1 m/)
  const ended=scene(650,17,'canceled')
  const response=await ask(ended,'What does the answer mean?')
  assert.match(response.body,/canceled.*before/i)
  assert.equal(response.tip,'depth')
})

test('a later point can be below the answer, and a single point can rule out the range',async()=>{
  const state=scene(650,25)
  assert.match((await ask(state,'What is the exact answer?')).body,/2\.039 m.*2\.1 m/)
  assert.match((await ask(state,'What was the last check?')).body,/50\.66%.*2\.0 m.*2\.1 m/)
  assert.match((await ask(state,'Why did it stop?')).body,/2\.1 m.*0\.1 m separates/)
  const red=scene(650,duration('water'),'completed')
  // An old UI frame must not displace a completed report.
  red.s.depth=scene(650,17).s.depth
  const answer=await ask(red,'What does the answer mean?')
  assert.equal(answer.body,verdict(red.job.result))
  assert.match(answer.body,/650 nm.*2\.1 m.*48\.97%.*50\.66%.*2\.0 m/)
  const blue=scene(450,12)
  assert.match((await ask(blue,'Why did it stop after one check?')).body,/95\.49%.*5\.0 m.*shorter.*beyond/)
  assert.match((await ask(blue,'What happens next?')).body,/No more distances.*equation check/)
  assert.match((await ask(blue,'What does the check mean?')).body,/75\.179 m.*extrapolation.*beyond 5\.0 m.*No distance there was tested/)
})

test('all wavelengths use observed rows and stay inside the visible trace when revisiting a step',()=>{
  let found=0,outside=0
  for(const [nm] of absorption.rows){
    const final=scene(nm,duration('water'),'completed')
    const report=verdict(final.job.result)
    const {trace,status,hi}=final.s.depth
    const first=trace.find(row=>row.length===(hi??5))
    assert.ok(report.includes(first.percent.toFixed(2)+'%'),report)
    assert.ok(report.includes(first.length.toFixed(1)+' m'),report)
    assert.doesNotMatch(report,/undefined|NaN|Infinity|blue.*red/i)
    if(status==='outside')outside++;else found++
    const job={...final.job,status:'running'}
    for(const t of [0,11,...observationTimes,29,36]){
      const s=frame(job,t)
      const reading=reply('reading',s,'',job)
      const check=reply('depthCheck',s,'',job)
      if(s.depth.next!==null){
        assert.notEqual(reading.body,report)
        assert.doesNotMatch(check.body,/\d+\.\d{3} m/)
      }else assert.equal(reading.body,report)
    }
  }
  assert.deepEqual({found,outside},{found:22,outside:39})
})

test('prompts, voice snapshots, held objects, refusals and ordinary water keep their own context',async t=>{
  t.mock.method(globalThis,'fetch',async(path,{body})=>{
    assert.equal(path,'/api/ask')
    return {ok:true,json:()=>rank(JSON.parse(body).question,bank)}
  })
  let last
  const live=scene(450,duration('water'),'completed')
  const chat=companion(()=>live,{speak:q=>{last=q}},()=>{})
  assert.match(chat.prompts(),/Why this distance/)
  await chat.ask('Iris, why this distance?',scene(650,17))
  assert.match(last,/1\.25 m.*1\.2 m/)
  await chat.ask('What is the result?')
  assert.match(last,/450 nm.*95\.49%/)
  Object.assign(live,{selected:'desk',product:'jotter',held:'Blue pen'})
  assert.doesNotMatch(chat.prompts(),/Why this distance/)
  await chat.ask('What am I holding?')
  assert.match(last,/Blue pen.*Parker/)
  const blocked='Iris, start the real robot.'
  assert.equal((await rank(blocked,bank)).engine,'scope')
  await chat.ask(blocked)
  assert.doesNotMatch(last,/Parker|water|distance|450 nm/)
  const request={mode:'water',length:1}
  const job={request,status:'completed',elapsed:duration('water'),result:result(request)}
  const state={job,s:frame(job)}
  assert.match((await ask(state,'What question did I send?')).body,/blue.*red/)
  assert.match((await ask(state,'What does the answer mean?')).body,/blue.*red/)
  assert.equal((await ask(state,'How do I open Half the light?')).tip,'depth')
})
