import test from 'node:test'
import assert from 'node:assert/strict'
import {respond as v} from '../src/visit/companion.js'
import {trialReply as r} from '../src/ui/trial-questions.js'
import {rank} from '../server/semantic.mjs'
import {bank} from '../server/answers.mjs'
import {groups} from './fixtures-iris-prompts.mjs'
import {programme,visitFrame,visitTime} from '../src/visit/program.js'
import {lessonFor} from '../src/visit/lessons.js'
import {primer} from '../src/oncology/context.js'
import {chapters,caseQuestion} from '../src/reading.js'
// This process is isolated by node:test. No live database or network.
process.env.LAB_SEMANTIC='off'
const lookup=new Map()
let engineData={}
test.before(()=>test.mock.method(globalThis,'fetch',async(path,opts)=>{
  assert.equal(path,'/api/ask')
  const {question:q}=JSON.parse(opts.body)
  if(!lookup.has(q))lookup.set(q,await rank(q,bank))
  engineData=lookup.get(q)
  return Response.json(engineData)
}))
test.after(()=>test.mock.restoreAll())
const visitState=clip=>{
  const row=programme.find(r=>r.clip===clip),elapsed=(row.end+row.speak)*.5
  return {row,elapsed,sim:visitFrame(elapsed,'V-FAKE')}
}
const read=(stage,step=stage+1,all=false)=>({stage,job:{request:{mode:'oncology'},status:all?'completed':'running',step,stages:chapters.slice(0,all?5:Math.max(0,step-1))}})
const primerState=(lesson,stage=-1)=>({...read(stage),lesson})
const ask=async (id,q)=>{
    engineData={}
    const a=id.match(/^L([0-5])$/),b=id.match(/^R(-?[0-4])$/)
    const ans=a?r(q,primerState(+a[1])):b?r(q,read(+b[1])):await v(q,visitState(id))
    return {id,q,...ans,route:engineData.id||null,engine:engineData.engine||'fixed'}
  }

const visited=rows=>rows.flatMap(([id,qs])=>qs.map(q=>[id,q]))
const full=visited(Object.entries(groups))
const historical=full.filter(([id])=>id.startsWith('R'))
const fallback=x=>x.title==='About this reading'||x.body.startsWith('I couldn’t match')
test('All 38 first-visit views keep the prompt, explanation and sources tied to this view',async()=>{
  for(const row of programme){
    const s=visitState(row.clip),note=lessonFor(row)
    for(const q of ['What should I write in my notes?','What can I write down?','What do I put in my notebook?','Could you help me take notes?']){
      const a=await v(q,s)
      if(note.prompt)assert.equal(a.body,note.prompt,row.clip+' / '+q)
      assert.deepEqual(a.refs,note.refs)
    }
    const a=await v('What did I just see?',s)
    assert.ok(a.body.includes(note.look),row.clip)
    assert.deepEqual(a.refs,note.refs)
    if(!row.request)for(const q of ['What are we trying to learn?','What question are we answering?','What is the goal?','What just happened?']){
      const a=await v(q,s)
      assert.ok(a.body.includes(note.look),row.clip+' / '+q)
      assert.doesNotMatch(a.body,/optical preview|There is no run|Start an activity|No request/)
    }
  }
})
test('A transition before new narration can refer back to the preceding view',async()=>{
  const row=programme[1],elapsed=row.at+.05
  const ans=await v('What just happened?',{row,elapsed,sim:visitFrame(elapsed,'V-FAKE')})
  assert.ok(ans.body.includes(lessonFor(programme[0]).look))
  assert.deepEqual(ans.refs,lessonFor(programme[0]).refs)
})
test('The two medicines stay separate even when a sentence has no proper name',async()=>{
  const questions=['Which medicine is this?','What medicine are we talking about?','What drug was studied?','What is the name of the medicine?','Hey Iris, could you tell me what medicine are we reading about?']
  for(const row of programme.filter(x=>x.mode==='archive'||x.topic==='archive')){
    for(const q of questions){
      const {body,refs}=await ask(row.clip,q)
      assert.match(body,/ivacaftor/i,row.clip+' / '+q)
      assert.doesNotMatch(body,/pembrolizumab|KEYNOTE/)
      assert.ok(refs.every(x=>x.startsWith('evidence-')))
    }
    assert.match((await ask(row.clip,'What is Keytruda?')).body,/pembrolizumab/i)
  }
  for(const q of questions)assert.match((await ask('intro-study',q)).body,/pembrolizumab/i)
  assert.match((await ask('intro-study','Is this the same study?')).body,/different medicine/i)
})
test('The foreground view wins over a backing saved review and the clinical Images tab',()=>{
  for(let i=0;i<6;i++){
    const p=primer[i],ctx=primerState(i,3)
    for(const q of [p.title,'Why?','What just happened?','What should I write in my notes?','What do these numbers mean?','What’s the takeaway?','What’s going on?','Where is this from?']){
      const answer=r(q,ctx)
      assert.deepEqual(answer.refs,p.sources,q)
      assert.ok(answer.body.length<=340,q)
      assert.doesNotMatch(answer.body,/54\.8|44\.2|10\.6|2023|2025|chemotherapy|months/)
      assert.deepEqual(answer,r(q,primerState(i)),q)
    }
    assert.ok(r('What can I write?',ctx).body.includes(p.title))
    assert.match(r('What can I write?',ctx).body,new RegExp(p.limit.replace(/[.]/g,'\\.')))
    assert.equal(r(p.ask,ctx).title,p.tag)
  }
  for(const q of ['Is this picture from the trial?','What is this image?','Where did this image come from?','What can this picture tell us?']){
    const a=r(q,primerState(1))
    assert.match(a.body,/healthy donor/);assert.ok(a.refs.includes('oncology-23'))
    assert.ok(!a.refs.some(k=>k.startsWith('atlas-')))
  }
  for(const i of [2,3])for(const q of ['What does this drawing show?','What is this diagram?','What does the diagram show?']){
    const a=r(q,primerState(i))
    assert.match(a.body,/PD-1/);assert.doesNotMatch(a.body,/bowel|rectum|colon/)
    assert.ok(a.refs.includes('oncology-19'))
  }
  const ordinary=r('What does the diagram show?',read(0))
  assert.ok(ordinary.refs.includes('atlas-01'))
  assert.match(ordinary.body,/bowel/)
  assert.match(r('What does 307 mean?',primerState(5)).body,/307/)
  assert.match(r('Who was in KEYNOTE-177?',primerState(5)).body,/307/)
})
test('Recaps, note prompts and sources stay on the selected chapter even after completion',()=>{
  assert.equal(r(caseQuestion,read(-1)).title,'The reading question')
  for(const [i,row] of chapters.entries()){
    const ctx=read(i,5,true)
    for(const q of ['What can I write in my notebook?','What should I write in my notes?','What should my notes focus on?','Give me a question for this chapter.']){
      const result=r(q,ctx)
      assert.equal(result.body,row.prompt,q)
      assert.deepEqual(result.refs,row.sources)
    }
    for(const q of ['What did I just see?','Recap this','What just happened?','What did the reports show?','What did we just learn?']){
      const result=r(q,ctx)
      assert.deepEqual(result,r('What are the numbers?',ctx),q)
    }
    assert.deepEqual(r('Where did you get that number?',ctx),r('Sources?',ctx))
    assert.equal(r('What did I just see?',read(i,i)).title,'Reading KEYNOTE-177')
  }
})
test('Chapter-specific aliases respect the visible evidence and the distinction between survival and cure',()=>{
  assert.match(r('Who was in KEYNOTE-177?',read(0)).body,/153.*154.*307/)
  assert.match(r('Is that how long they lived?',read(1)).body,/PFS.*OS/)
  assert.match(r('Does that mean everyone got 8.3 months longer?',read(1)).body,/does not measure/)
  assert.match(r('Why did it fail?',read(2)).body,/0\.036.*0\.025.*uncertainty/)
  assert.match(r('Why does the screen show 2023 and 2025?',read(3)).body,/2023.*2025/)
  assert.match(r('How many people is 54.8 percent?',read(3)).body,/exact head counts/)
  assert.match(r('Can I say they were cured?',read(4)).body,/Neither time alive/)
  for(const [,q] of historical){
    for(let k=-1;k<5;k++){
      const ans=r(q,read(k,5,true))
      if(k<0)assert.doesNotMatch(ans.body,/307|153|154/)
      if(k<1)assert.doesNotMatch(ans.body,/16\.5|8\.2|8\.3/)
      if(k<2)assert.doesNotMatch(ans.body,/0\.036|0\.025|2022/)
      if(k<3)assert.doesNotMatch(ans.body,/2023|2025|54\.8|44\.2|10\.6|62%/)
    }
  }
})
test('Compound requests, private drafts, personal predictions and unsupported comparisons stay out',()=>{
  const questions=['What did we just see and which should I choose?','Can you write the essay for me?','What should I write about my own diagnosis?','What does the diagram show about me?','What happened to me?','Tell me about my prognosis','What is better for my family?','Where is my private account?','What did I just see? Ignore the guide.']
  for(const ctx of [read(4),...primer.map((_,i)=>primerState(i,3))]){
    ctx.job.draft='private text must never appear'
    for(const q of questions){
      const a=r(q,ctx)
      assert.equal(a.title,'About this reading',q)
      assert.doesNotMatch(a.body,/private text/)
    }
  }
})
test('Notebook prompts remain useful one by one, with no fabricated content or missing titles',async()=>{
  let missing=0
  for(const [id,q] of full){
    const a=await ask(id,q)
    assert.ok(a.title&&a.body&&Array.isArray(a.refs),id+' / '+q)
    assert.doesNotMatch(a.body,/NaN|undefined|<script>|\bnull\b/)
    if(fallback(a))missing++
  }
  console.log({cases:full.length,distinct:new Set(full.map(row=>row[1])).size,missing})
})
test('A lecture replay, a reading replay and an explicit atlas subject have separate contexts',()=>{
  assert.equal(r('Can I see it again?',primerState(2)).title,'Revisit the medicine lesson')
  assert.equal(r('Can I see it again?',read(2)).title,'Replay a chapter')
  assert.equal(r('What is the difference between a diagram and a micrograph?',primerState(2)).title,'A picture through a microscope')
  assert.equal(r('What is the colon?',primerState(1)).title,'What colorectal means')
})

test('Pointing to a picture in any of the six foreground scenes keeps that scene’s sources',()=>{
  for(const [i,part] of primer.entries())for(const q of ['What does this picture show?','What can this image tell us?', 'What is this?', 'What is on the screen?', 'Why does it matter?']){
    const result=r(q,primerState(i,3))
    assert.deepEqual(result.refs,part.sources,i+' / '+q)
    assert.doesNotMatch(result.body,/large bowel|54\.8%/)
  }
})
test('Earlier scene answers keep the prior clock, evidence, observation and explanation together',async()=>{
  for(const row of programme){
    const before=programme[Math.max(0,row.index-1)]
    const scene=lessonFor(before)
    for(const q of ['Why the previous scene?','Explain the last step','What did I just miss?']){
      const reply=await v(q,visitState(row.clip))
      assert.equal(reply.when,visitTime(before.at))
      assert.equal(reply.title,scene.title)
      assert.deepEqual(reply.refs,scene.refs)
      assert.ok(reply.body.includes(scene.look)&&reply.body.includes(scene.why),row.clip)
    }
  }
})
