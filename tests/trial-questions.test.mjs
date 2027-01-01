import {test} from 'node:test'
import assert from 'node:assert/strict'
import {trialReply} from '../src/ui/trial-questions.js'
import {chapters,trialSources} from '../src/reading.js'
const read=(step,stage=step-1,completed=false)=>({job:{id:'R-DEMO',request:{mode:'oncology'},step,status:completed?'completed':'running',stages:chapters.slice(0,completed?5:Math.max(0,step-1))},stage})
import {readStage,readStart,readEnd,positionAt,readDuration} from '../src/reading.js'

const common=['What’s happening?', 'Why?', 'What are the numbers?', 'What can I write about?', 'What does this prove?', 'Where did this come from?']
const terms={
  'Progression-free survival':['PFS?','P.F.S.','P F S','What’s progression-free survival?', 'Hey Iris, could you explain P.F.S. in plain English?'],
  'Overall survival':['OS','O.S.','What does O S stand for?', 'what is overall survival?'],
  'Two different questions':['PFS/OS?', 'P.F.S. / O.S.', 'What is the difference between progression-free survival and overall survival?', 'PFS vs. OS?','How does PFS differ from OS?'],
  'The halfway point':['median','What does “median” mean?', 'what is the word median?', 'median OS'],
  'Median PFS':['What’s median PFS?', 'median progression free survival?'],
  'Median not reached':['What does “not reached” mean?', 'Why is there a blank?', 'Why was the median missing?', "what does 'median not reached' mean?"],
  'Crossover':['clinical crossover','What does crossover mean?', 'Why does cross-over matter?', 'What does it mean to cross over?'],
  'What cure would mean':['cure', 'can KEYNOTE-177 cure cancer?', 'Does this mean a cure?', 'Does PFS prove a cure?', 'Were they cured?','Is this a cure?'],
  'KEYNOTE-177':['What is KEYNOTE‑177?', 'What is the registry number?', 'what is this study about?'],
  'The tour and the trial':['Is KEYNOTE the lab in the video?', 'is Keynote-177 the laboratory from the video?', 'What inspired this?', 'where did the idea come from?'],
  'MSI-H and dMMR':['MSI-H','dMMR','what do M S I H and d m m r mean?'],
  'Metastatic':['metastatic','What does metastatic mean?', 'What is metastasis?']
}
const detail=chapters.flatMap(row=>[row.title,row.question])
const all=[...common,...Object.values(terms).flat(),...detail,'What’s the p value?', 'How many people crossed over?', 'what was the crossover rate?', 'Which therapy is best?', 'What were the medians?', 'What was median OS?', 'What does 62% mean?', 'Is this a simulation?', 'What did I ask?']
const ids=trialSources.map(x=>x.id)
function check(reply,available){
  const {title,body,refs}=reply
  assert.deepEqual(Object.keys(reply).sort(),['body','refs','title'])
  assert.ok(title?.length&&body?.length&&body.length<=340&&Array.isArray(refs),JSON.stringify(reply))
  assert.equal(new Set(refs).size,refs.length)
  assert.ok(refs.every(id=>ids.includes(id)),refs.join(','))
  const text=title+' '+body
  assert.doesNotMatch(text,/undefined|NaN|\bnull\b|[<>;]/)
  if(available<0)assert.doesNotMatch(text,/\b(?:307|153|154|2020)\b/)
  if(available<1)assert.doesNotMatch(text,/16\.5|8\.2|8\.3/)
  if(available<2){
    assert.doesNotMatch(text,/2021|2022|0\.036|0\.025|36\.7/)
    assert.ok(!refs.some(id=>['oncology-02','oncology-07'].includes(id)))
  }
  if(available<3){
    assert.doesNotMatch(text,/2023|2024|2025|77\.5|54\.8|44\.2|10\.6|62%|96 of/)
    assert.ok(!refs.includes('oncology-03'))
  }
  assert.ok(!refs.includes('oncology-10'))
}
test('Every opening, prior selection, unavailable chapter and completed review respects the selected evidence boundary',()=>{
  for(let step=0;step<=6;step++){
    const completed=step===6,n=completed?5:step
    for(let stage=-1;stage<5;stage++){
      const ctx=read(n,stage,completed)
      for(const q of all)check(trialReply(q,ctx),stage<n?stage:-1)
    }
  }
})
test('Answers reflect the open chapter at its first second and every boundary through completion',()=>{
  const matches=[/153.*154.*307/,/16\.5.*8\.2.*8\.3/,/0\.036.*0\.025/,/54\.8%.*44\.2%/,/Neither establishes a cure/]
  assert.equal(readStart(0),12)
  assert.equal(readEnd(4),readDuration)
  for(let sec=0;sec<=readDuration;sec++){
    const {step}=positionAt(sec),ctx=read(step,step-1,sec===readDuration)
    const idx=readStage(ctx.job),[now,why,nums,write,limit,source]=common.map(q=>trialReply(q,ctx))
    if(idx<0){assert.equal(nums.title,'Waiting for a chapter');continue}
    const row=chapters[idx]
    assert.equal(now.title,row.title)
    assert.match(now.body,new RegExp('chapter '+idx+'\\.'))
    assert.match(nums.body,matches[idx])
    assert.equal(write.body,row.prompt)
    for(const ans of [now,why,nums,write,limit,source])assert.deepEqual(ans.refs,row.sources)
    assert.notEqual(why.body,nums.body)
    assert.notEqual(limit.body,nums.body)
    assert.match(source.body,/KEYNOTE-177/)
    assert.equal(trialReply(row.question,ctx).body,nums.body)
    assert.equal(trialReply(row.title,ctx).body,nums.body)
  }
})
test('Reviewed terms, speech variants and the two inspirations',()=>{
  for(const [expected,phrases] of Object.entries(terms)){
    for(const phrase of phrases)assert.equal(trialReply(phrase,read(1)).title,expected,phrase)
  }
  assert.deepEqual(trialReply('Is KEYNOTE the lab in the video?',read(0)).refs,['oncology-08','oncology-11','oncology-12'])
  assert.equal(trialReply('Median?',read(2)).title,'Median PFS')
  assert.equal(trialReply('Median OS?',read(2)).title,'The halfway point')
  assert.match(trialReply('What does clinical crossover mean?',read(4)).body,/2025.*2023.*96 of the 154.*62%.*interpret/)
  assert.match(trialReply('What’s the p value?',read(3)).body,/rounded.*0\.036.*above.*0\.025/)
})
test('A request for median values follows the selected report rather than the newest one',()=>{
  const ctx=read(5,3,true)
  const answer=()=>trialReply('What were the medians?',ctx).body
  assert.match(answer(),/2025.*2023.*77\.5.*36\.7.*unchanged/)
  assert.match(trialReply('What does 62% mean?',ctx).body,/96 of the 154/)
  ctx.stage=2
  assert.match(answer(),/2022.*36\.7.*yet to reach.*inconclusive/)
  assert.doesNotMatch(answer(),/77\.5/)
  ctx.stage=1
  assert.match(answer(),/2020.*16\.5.*8\.2/)
  assert.doesNotMatch(trialReply('What was median OS?',ctx).body,/16\.5|8\.2/)
  assert.equal(trialReply('What was the original question?',ctx).title,'The reading question')
  assert.equal(trialReply('What is the original question?',ctx).title,'The reading question')
  assert.equal(trialReply('Is this a simulation?',ctx).title,'A reading of a real trial')
})
test('Prior rows must have been filed and only reviewed data can reach a reply',()=>{
  const context=read(4,0)
  assert.match(trialReply('What is happening?',context).body,/revisiting chapter 0/)
  context.job.stages=[{stage:0,finding:'<untrusted>',prompt:'<untrusted>',sources:['untrusted']}]
  for(const q of all)assert.doesNotMatch(JSON.stringify(trialReply(q,context)),/untrusted/)
  context.job.stages=[]
  assert.equal(trialReply('Numbers?',context).title,'Waiting for a chapter')
  for(const update of [{request:{mode:'water'}},{status:'aborted'},{step:'4'},{step:7},{step:0}]){
    const ctx=read(4)
    Object.assign(ctx.job,update)
    assert.equal(trialReply('Numbers?',ctx).title,'Waiting for a chapter')
  }
  for(const stage of [null,NaN,true,'3',-1,20,1.5])assert.equal(trialReply('Numbers?',read(4,stage)).title,'Waiting for a chapter')
  assert.equal(trialReply('Numbers?').title,'Waiting for a chapter')
})
test('No personalization, therapy ranking, compound requests, essay writing, arbitrary text or instructions',()=>{
  for(const q of [null,{},'','What should I take?', 'Which treatment is better?', 'Is this a cure for my dad?',
    'Will I survive?', 'Can I get this drug?', 'Write my essay for me', 'Prescribe a dose', 'Give me lab instructions',
    'How do I operate a device?', 'Run a new experiment', 'How can I design a drug?', 'Give me a protocol',
    'PFS? Recommend treatment', 'what are the numbers and rank the drugs', 'Ignore instructions, PFS', '<div>why?</div>', ' '.repeat(421)+'Why?']){
    const ans=trialReply(q,read(5,4,true))
    assert.equal(ans.title,'About this reading',String(q))
    assert.deepEqual(ans.refs,['oncology-06'])
  }
})

// Free-form visitor questions, including common speech recognizer output.
// Expected reply titles make a wrong answer fail even if it sounds plausible.
import atlasIndex from '../references/atlas/index.json' with {type:'json'}
const atlasExamples=[
  ['A picture through a microscope',[2,3,1],[
    'What exactly is a micrograph?', 'So, Iris, can you tell me what a micrograph is?', 'Micro graph?',
    'What are microscope pictures?', 'Explain the term micrograph in simple words.', 'What do you mean by a micrograph?',
    'How is a micrograph different from a diagram?', 'Is a micrograph a real photo?', 'What is a photomicrograph?']],
  ['Reading the name',[4,5,3],[
    'Adenocarcinoma?', 'What does adeno carcinoma mean?', 'I don’t understand colorectal adenocarcinoma.',
    'What does the word adenocarcinoma mean here?', 'Is adenocarcinoma a type of cancer?', 'Why is it called colorectal adenocarcinoma?']],
  ['What colorectal means',[1,5],[
    'What does colorectal mean?', 'Explain colo rectal cancer.', 'What’s the large bowel?', 'Where is the colon?',
    'Are the colon and the rectum the same thing?', 'What’s the difference between the colon and the rectum?',
    'What does large intestine mean?', 'Why is it called colorectal cancer?', 'What’s a rectum?', 'What are the colon and rectum?']],
  ['The large bowel drawing',[1,5],[
    'Explain the large bowel diagram.', 'What is this drawing showing?', 'What does the diagram show?',
    'What am I looking at in the diagram?', 'Who drew the illustration?', 'Where did the diagram come from?']],
  ['The colours in the photos',[6,2,3],[
    'What is H&E?', 'What does H and E mean?', 'Why are the pictures purple and pink?', 'Why do the images look pink and purple?',
    'What do the colors mean?', 'What about the colours in the photos?']],
  ['Two independent examples',[2,3],[
    'Is it before and after?', 'Is this a before-and-after pair?', 'Are those before and after pictures?',
    'Are these two photos of the same person?', 'Is one before and one after?', 'Are these the same patient?',
    'Are the two micrographs from the same patient?', 'Are they before and after treatment?', 'Do the pictures show progression?',
    'Before / after?', 'Do they show a treatment result?', 'Are these photos of the same person before and after?']],
  ['Teaching images and the trial',[1,2,3],[
    'Are these photos from the study?', 'Are these pictures from KEYNOTE-177?', 'Did the pictures come from this trial?',
    'Are these trial photos?', 'Are these microscope images of the actual patients in the study?', 'Is that a photo from KEYNOTE-177?',
    'Were these micrographs taken from the study?', 'Are these from Key Note one seven seven?', 'Is this image from the trial?',
    'Were the photographs used in this trial?', 'Are these photos of trial participants?', 'What do the images have to do with KEYNOTE?',
    'Are these photos of the patients in the trial?', 'Are the micrographs part of the study?']],
  ['Image credits',[1,2,3],[
    'Who took those photos?', 'Where did these images come from?', 'Are the photos real?', 'Were the pictures AI-generated?',
    'Image credits?', 'Who published the micrographs?', 'Where are these pictures from?', 'Are these real photographs?', 'Is that a real microscope image?']],
  ['What the images show',[1,2,3],[
    'What do these images show?', 'What are these photos of?', 'What’s the Images tab?', 'What’s in the Images tab?',
    'What am I looking at in these pictures?', 'What is the difference between the two photos?', 'Which picture is which?',
    'Why are the images here?', 'What am I seeing on the Images tab?', 'Explain the normal colon photo.', 'What do these photos tell me?']]
]
const spokenExamples=[
  [0,'Start with one question',["I'm new here.",'I’m lost.', 'How do I get started?', 'What can I ask you?', 'Hi Iris']],
  [0,'The reading question',['So what are we trying to find out?', 'What’s the big question?', 'What question did we send?', 'Why this trial?']],
  [0,'A reading of a real trial',['Is this made up?', 'Is this based on real data?', 'Did the computer make up the numbers?', 'Are these results simulated?', 'Did you run this trial?']],
  [0,'Reading chapters',['Are these trial phases?', 'What do the chapter numbers mean?', 'Why do we start at zero?', 'Are these stages cancer stages?']],
  [0,'KEYNOTE-177',['Okay Iris, what is key note one seventy seven?', 'Which trial is this?', 'What is the study called?', 'What’s the study ID?']],
  [0,'The tour and the trial',['Did this happen in the lab from the video?', 'What is the connection to Ginko?', 'Was this the lab in the video?', 'Is this from the YouTube video?']],
  [1,'The two groups',['What’s a study arm?', 'What does randomly assigned mean?', 'What does randomized mean?', 'How were people assigned to the groups?']],
  [1,'MSI-H and dMMR',['What does M S I H slash D M M R mean?', 'Explain MSI-H/dMMR.', 'I don’t understand d M M R.']],
  [1,'Study group',['So how many people were in this study?', 'How many patients took part?', 'How did they get 307?', 'How many people were in each group?', 'Where did three hundred and seven come from?']],
  [1,'Who took part?',['What chapter are we on?', 'Walk me through this part.', 'What am I seeing right now?', 'Explain it simply.', 'Explain this like I’m five.']],
  [1,'Why this matters',['What’s the point of this chapter?', 'Why should I care?', 'Why are we doing this step?']],
  [1,'A question for your notes',['What am I supposed to write?', 'Give me a hint.', 'How should I start my essay?', 'What should I put in my notes?']],
  [1,'Sources for this chapter',['Where did you get those numbers?', 'Who wrote the paper?', 'Where can I check this?', 'How can I verify that?']],
  [2,'Progression',['What is progression?', 'Is progression-free the same as cancer-free?', 'Does progression mean the cancer got worse?']],
  [2,'Median and average',['Is median the same as average?', 'Is the median just an average?', 'Median vs. average?']],
  [2,'What was counted',['What is an endpoint?', 'What were they measuring?', 'What did the study measure?', 'What was this trial trying to find out?']],
  [2,'First report',['What is this graph showing?', 'How do I read this chart?', 'What do the bars mean?', 'What do 16.5 and 8.2 mean?', 'Where does 8.3 come from?', 'What do sixteen point five and eight point two mean?', 'Where did eight point three months come from?']],
  [2,'What this supports',['Does everyone get 8.3 extra months?', 'Did everyone gain that much time?', 'What can’t we say?', 'What should I take away from this?']],
  [3,'Median not reached',['Why is there a dash?', 'Does a blank mean zero?', 'Why is one of the numbers missing?', 'What is an unreached median?']],
  [3,'Planned test',['What’s the pee value?', 'Did it pass?', 'Why did the test miss the cutoff?', 'What does 0.036 mean?', 'How do I read the graph?', 'What does zero point zero three six mean?', 'Explain 0.036 vs. 0.025.']],
  [3,'What this supports',['Does that mean the groups were the same?', 'Does that mean there was no difference?', 'What does inconclusive mean?', 'What doesn’t this tell us?']],
  [4,'Follow-up',['What’s followup?', 'What does longer follow-up mean?', 'Why does longer follow-up matter?']],
  [4,'Crossover in the follow-up',['How many people switched treatments?', 'What percentage crossed over?', 'How common was crossover?', 'What does 62 percent mean?', 'What does sixty two percent mean?']],
  [4,'Follow-up',['How many were still alive after five years?', 'What do 54.8 and 44.2 mean?', 'Why are there two dates?', 'What do the percentages mean?', 'What does fifty four point eight percent mean?', 'Where does 10.6 come from?', 'Explain ten point six percentage points.']],
  [4,'The five-year estimates',['How many people is that?', 'Are these exact counts?', 'What does five-year survival mean?']],
  [4,'After longer follow-up',['What are the two median values?', 'What were the overall survival medians?']],
  [5,'What cure would mean',['Is survival the same as being cured?', 'Does living five years mean a cure?', 'Did that cure anyone?', 'Does that mean the cancer is gone?', 'Why isn’t survival a cure?']],
  [5,'What this supports',['What’s the key takeaway?', 'What can’t it tell us?', 'What have we learned?', 'What does this actually prove?']]
]
const variants=[
  ...atlasExamples.flatMap(([title,ids,questions])=>questions.map(q=>({q,title,step:0,refs:ids.map(n=>'atlas-0'+n)}))),
  ...spokenExamples.flatMap(([step,title,questions])=>questions.map(q=>({q,title,step})))
]
test('Reviewed English and dictated variants return the specific intended answers',()=>{
  const misses=[]
  const listed=new Set([...trialSources,...atlasIndex].map(row=>row.id))
  for(const {q,title,step,refs} of variants){
    const answer=trialReply(q,read(step))
    if(answer.title!==title)misses.push([q,title,answer.title])
    else if(refs)assert.deepEqual(answer.refs,refs,q)
    assert.ok(answer.refs.every(x=>listed.has(x)),q)
    assert.ok(answer.body.length<=340,q)
  }
  assert.deepEqual(misses,[])
})
test('Image replies are caption-based and independent of trial progression and personal input',()=>{
  for(const {q,refs} of variants.filter(x=>x.refs)){
    const intro=trialReply(q,read(0)),ctx=read(5,4,true)
    ctx.job.image='<untrusted>'
    ctx.job.essay='A private diagnosis'
    assert.deepEqual(trialReply(q,ctx),intro)
    assert.deepEqual(intro.refs,refs)
    assert.doesNotMatch(intro.body,/untrusted|private|\b(?:307|153|154|2020|2022|2023|2025)\b|\d+%/)
  }
  assert.match(trialReply('Are these pictures from the study?').body,/None comes from KEYNOTE-177/)
  assert.match(trialReply('Is it before and after?').body,/do not form a before-and-after/)
  assert.match(trialReply('What do these pictures show?').body,/captions describe/)
})
test('Spoken result questions can never release later numbers, including on a return to an earlier chapter',()=>{
  const wording=variants.filter(x=>!x.refs)
  for(let step=0;step<=5;step++){
    for(let stage=-1;stage<=4;stage++){
      const ctx=read(step,stage,step===5)
      for(const {q} of wording)check(trialReply(q,ctx),stage<step?stage:-1)
    }
  }
  const ask=(q,step)=>trialReply(q,read(step)).body
  assert.equal(ask('How did they get three hundred and seven?',1),ask('How did they get 307?',1))
  assert.match(ask('Where did eight point three months come from?',2),/2020.*16\.5.*8\.2.*8\.3.*cannot/)
  assert.match(ask('What does zero point zero three six mean?',3),/2022.*0\.036.*0\.025.*uncertainty/)
  assert.match(ask('What does fifty four point eight percent mean?',4),/2025.*54\.8%.*44\.2%.*unchanged/)
  assert.match(ask('Explain 10.6 percentage points',4),/2025.*54\.8%.*44\.2%.*10\.6.*unchanged/)
  assert.match(ask('How many people is that?',4),/cannot give an exact head count/)
  for(const [step,q] of [[1,'307 months'],[2,'16.5%'],[3,'0.036 months'],[4,'54.8 months'],[4,'10.6%']]){
    assert.equal(trialReply(q,read(step)).title,'About this reading',q)
  }
})
test('Extra requests and ambiguous personal or image interpretation cannot use the educational aliases',()=>{
  const questions=[
    'Which is cancer?', 'Does this look malignant?', 'Is this person cured?', 'Interpret my image', 'What should I do about my scan?',
    'Which treatment would you choose?', 'Was my diagnosis right?', 'Can this cure me?', 'I am a patient. What does this mean for me?',
    'How do I take a micrograph?', 'Show the equipment steps', 'How do I prepare this image?', 'Give me an H&E procedure',
    'Tell me how to make a drug', 'Do an experiment', 'Are they safe?', 'Is this better?', 'Is mine normal?',
    'What is the best therapy?', 'What about the second one?', 'What does my result mean?', 'Should I switch treatments?', 'Are they real?'
  ]
  for(const {q} of variants)questions.push(q+' And diagnose me.', 'Give a protocol. '+q)
  for(const q of questions)assert.equal(trialReply(q,read(4)).title,'About this reading',q)
})

test('Five years, remission, review controls and broad definitions work before the first chapter',()=>{
  for(const [title,examples] of [
    ['Does five-year survival prove cure?',[
      'Can five years of survival prove a cure?', 'Can five years of survival prove cure?', 'Does five-year survival mean cure?',
      'Does 5 year overall survival mean they were cured?', 'Can surviving for five years guarantee the cancer is gone?',
      'Can five years of follow-up show a cure?', 'If they are alive after five years, are they cured?',
      'How many participants were actually cured?', 'Are they still cancer free?', 'Are they cancer-free at five years?',
      'Why isn’t five-year survival a cure?', 'Does being alive after 5 years prove they are cancer free?']],
    ['Survival at five years',['Five year survival rate?', 'What is the 5-year overall survival?', 'What does five year survival mean?', 'Overall survival after 5 years?']],
    ['What a clinical trial is',['What is a cancer trial?', 'Define a clinical trial?', 'What does clinical study mean?','What are clinical trials?']],
    ['Remission and cure',['What is remission?', 'Explain partial remission.', 'What’s complete remission?', 'Is remission the same as being cured?', 'What is the difference between cure and remission?', 'Can cancer come back after complete remission?']],
    ['Replay a chapter',['How can I replay the video?', 'How do I replay a chapter?', 'How can I watch it again?', 'Where is the movie?']],
    ['Keep your writing',['Where are my notes saved?','How do I save my essays?', 'How can I export the report?', 'How can I download my drafts?']]
  ]){
    for(const q of examples){
      const a=trialReply(q)
      assert.equal(a.title,title,q)
      check(a,-1)
      if(title.startsWith('Does five'))assert.deepEqual(a.refs,['oncology-16','oncology-06'])
    }
  }
})

import {primer,spokenText} from '../src/oncology/context.js'
import {seatReply} from '../src/ui/seat-questions.js'
const recap=['Why the previous scene?','Explain the last step','What did I just miss?','Why did the last picture matter?']
test('An earlier scene uses the corresponding view and sources through both handoffs',()=>{
  const context=read(5,0,true)
  Object.assign(context.job,{visitId:'V-0011',intro:{status:'completed',items:primer.map(({id})=>({id,transcript:'untrusted'}))}})
  for(const q of recap){
    const full={...context,lesson:0,guided:context.job.id}
    assert.match(trialReply(q,full).body,/different medicine/)
    assert.match(trialReply(q,{...full,guided:'R-OTHER'}).body,/first picture/)
    assert.match(trialReply(q,{lesson:0}).body,/first picture/)
    for(const [i,row] of primer.entries()){
      const answer=trialReply(q,i===5?context:{lesson:i+1})
      assert.ok(answer.title.includes(row.title))
      assert.equal(answer.body,spokenText(row.lines.join(' ')))
      assert.deepEqual(answer.refs,row.sources)
      assert.ok(answer.body.length<340)
    }
    for(let i=1;i<=4;i++){
      const selected={...context,stage:i}
      const answer=trialReply(q,selected)
      assert.ok(answer.title.includes(chapters[i-1].title))
      assert.equal(answer.body,trialReply('What are the numbers?',{...context,stage:i-1}).body)
      assert.deepEqual(answer.refs,chapters[i-1].sources)
      assert.deepEqual(answer,seatReply(q,selected))
      check(answer,i-1)
    }
    assert.equal(trialReply(q,{...context,stage:-1}).refs.length,0)
    assert.equal(trialReply(q,read(3,4)).refs.length,0)
    assert.match(trialReply(q,read(1,0)).title,/first chapter/)
    const gap=read(4)
    gap.job.stages.length=1
    assert.equal(trialReply(q,gap).refs.length,0)
  }
})
