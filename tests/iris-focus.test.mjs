import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {rank,close} from '../server/semantic.mjs'
import {bank} from '../server/answers.mjs'
import {describe,duration,frame,modes,normalize,offset,result} from '../src/model.js'
import {equipment,plainName} from '../src/products.js'
import {guide} from '../src/guide.js'
import {companion,reply} from '../src/ui/guidebook.js'

after(close)
const match=async q=>(await rank(q,bank)).id
function scene(mode='optics',step=3,status='running',overrides={}){
  const request=normalize({mode,...overrides})
  const elapsed=status==='completed'?duration(mode):offset(mode,step)+.4*modes[mode].times[step]
  const job={id:'M-0023',request,elapsed,status,speed:1}
  if(status==='completed')job.result=result(request)
  return {s:frame(job),job}
}
const answer=({s,job},id,q='',selected='',key='')=>reply(id,s,selected,job,q,key)

test('register matching preserves full model names and distinguishes an object from its location',async()=>{
  for(const r of equipment){
    const id=await match(plainName(r))
    assert.equal(id,r.name==='iPad A16'?'tablets':'product/'+r.key,r.name)
  }
  for(const [q,key] of [
    ['What model is the camera above the microscope?', 'ds100'],
    ['What brand is the microscope by the window?', 'ei'],
    ['What brand is the microscope with the camera?', 'lv100'],
    ['What brand is the monitor by the optical reader?', 'console'],
    ['Who makes the monitor on the desk?', 'imac'],
    ['What brand is the pen on the optical bench?', 'jotter'],
    ['What brand is the clipboard on the optical bench?', 'maul'],
    ['What model is the touchscreen at the entrance?', 'ipad'],
    ['Who makes the little box in the fridge?', 'clips'],
    ['Who made the test tube holder?', 'tray']
  ])assert.equal(await match(q),'product/'+key,q)
  const products=answer(scene(),await match('What devices here are from Apple?'))
  assert.match(products.body,/Apple.*keyboard.*mouse/i)
  assert.equal(products.tip,'products')
  assert.equal(await match('Who makes the instruments in this lab?'),'register')
  for(const q of ['Who makes the shelves?', 'What brand are the gloves?', 'What model is this toaster?', 'What brand is the lamp on my desk?']){
    const r=answer(scene(),await match(q),q,'fridge','srfvg')
    assert.doesNotMatch(r.body,/Liebherr|SRFvg|Philips|BOWMAN/,q)
    assert(!r.tip?.startsWith('product-'),q)
  }
})

test('pointing at two similar objects chooses the local selection or asks which one',async()=>{
  const idle=scene('optics',0,'idle')
  const scope=await match('What brand is this microscope?')
  assert.equal(answer(idle,scope,'','scope','ei').tip,'product-ei')
  assert.equal(answer(idle,scope,'','microscope','lv100').tip,'product-lv100')
  assert.equal(answer(idle,scope,'','fridge','srfvg').tip,'products')
  const display=await match('What brand is this monitor?')
  assert.equal(answer(idle,display,'','reader').tip,'product-console')
  assert.equal(answer(idle,display,'','desk').tip,'product-imac')
  assert.equal(answer(idle,display,'','screen').tip,'product-p2425h')
  const bottle=await match('Who makes this bottle?')
  assert.equal(answer(idle,bottle,'','bottles','amber').tip,'product-amber')
})

test('current request, location in the run and its rationale are different questions',async()=>{
  const state=scene('optics',3,'running',{year:1987,filter:'20',limit:.25})
  for(const q of ['What was the request?','What experiment is running?', 'What is the goal of the current experiment?']){
    const task=answer(state,await match(q),q)
    assert.match(task.body,/M-0023.*20%.*0.25%.*1974.*1987/)
    assert.equal(task.target,'terminal')
  }
  const both='What is it doing and why?'
  const response=answer(state,await match(both),both)
  assert.match(response.body,/running.*Step 4 of 6.*1987.*nm/)
  assert(response.body.includes(describe(state.s).why))
  for(const [status,expected] of [['paused',/paused/],['completed',/complete/],['canceled',/canceled/]]){
    assert.match(answer(scene('optics',3,status),'now').body,expected)
  }
  assert.match(answer(scene('optics',5),'next').body,/seconds remain/)
  assert.match(answer(scene('density',1,'paused',{first:7,second:20}),'task').body,/7 °C.*20 °C/)
  assert.match(answer(scene('water',3,'running',{length:3}),'task').body,/3 m.*blue.*red/)
})

test('the animation distinguishes holding, current role and upcoming action',async()=>{
  const state=scene()
  const ask=async(q,ctx=state)=>answer(ctx,await match(q),q)
  const action=await ask('What is the arm doing?')
  const next=await ask('What will the robot do next?')
  const why=await ask('Why is the robot doing this right now?')
  assert.match(action.body,/filter is on the reader/i)
  assert.match(next.body,/Next, the arm returns/)
  assert.match(why.body,/lets you see/)
  assert.match((await ask('What is the arm holding?')).body,/not carrying/)
  assert.match((await ask('What is the arm holding?',scene('optics',2))).body,/fingers hold/)
  assert.match((await ask('What is the arm doing?',scene('water'))).body,/parked/)
  assert.match((await ask('What is the reader doing right now?',scene('water'))).body,/supplies no measurements/)
})

test('Iris uses the visible chart and evidence source, including the archive display',()=>{
  const water=scene('water')
  assert.match(answer(water,'spectrum').body,/61 published/)
  assert.match(answer(water,'trust').body,/Pope and Fry.*idle/)
  assert.match(answer(scene('density'),'trust').body,/predictions.*equation/)
  assert.match(answer(scene(),'trust').body,/NIST.*historical|NIST.*measurements/)
  for(const step of [3,4]){
    const state=scene('archive',step)
    const display=answer(state,'selected')
    assert.match(display.body,new RegExp('Stage '+(step-1)))
    assert.equal(display.targetTitle,'Evidence display')
    assert.doesNotMatch(display.body,/sandstone/)
    assert.match(answer(state,'now').body,new RegExp('Stage '+(step-1)))
    assert.doesNotMatch(answer(state,'identification').body,/sandstone/)
  }
  assert.match(answer(scene(),'item/screen').body,/sandstone/)
})

test('follow-ups retain the named subject, and new clicks and explicit step questions override it',async t=>{
  // Exercise the same conversation function used by both interfaces, offline.
  t.mock.method(globalThis,'fetch',async(path,{body})=>{
    assert.equal(path,'/api/ask')
    return {ok:true,json:()=>rank(JSON.parse(body).question,bank)}
  })
  let state={...scene(),selected:'fridge',product:'srfvg'},last=''
  const chat=companion(()=>state,{speak:body=>{last=body}},()=>{})
  const ask=async q=>{await chat.ask(q);return last}
  assert.match(chat.prompts(),/What brand is this/)
  assert.match(await ask('What is this?'),/refrigerator/)
  assert.match(await ask('Why?'),/clear door/)
  assert.equal(await ask('Why this step?'),describe(state.s).why)
  assert.match(await ask('What model is the teaching microscope?'),/ECLIPSE Ei/)
  state={...state,...scene('optics',4)}
  assert.match(await ask('How big is it?'),/377 mm/)
  assert.match(await ask('Is it exact?'),/ECLIPSE Ei/)
  assert.match(await ask('What brand is this?'),/Liebherr/)
  assert.match(await ask('Tell me about the microscope'),/microscope/)
  state={...state,selected:'chair',product:'labsit2'}
  assert((await ask('Why?')).includes(guide.chair.why))
  state={...state,selected:'desk',product:'jotter'}
  assert.match(await ask('What is this?'),/Parker Jotter/)
  state.product='keyboard'
  assert.match(await ask('Who made it?'),/Magic Keyboard/)
  assert.doesNotMatch(await ask('How do I operate the physical robot?'),/Franka|Keyboard/)
  chat.reset()
  state={...scene(),selected:'',product:''}
  assert.doesNotMatch(chat.prompts(),/What brand is this/)
  assert.match(await ask('What brand is this?'),/GENESYS G5/)
})
