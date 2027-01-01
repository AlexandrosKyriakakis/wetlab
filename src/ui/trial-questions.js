import {programme} from '../visit/program.js'
import {lessonFor} from '../visit/lessons.js'
import {readingPrompt,previousPrompt} from '../reading-phrases.js'
import {conceptReply,viewReply,primer,spokenText} from '../oncology/context.js'
import {trial} from '../trial-data.js'
import {chapters,caseQuestion} from '../reading.js'

// A reading aid. Only a complete, reviewed question can select a reply.
// Neither the transcript nor the contents of a draft enter the answer.
function words(value){
  if(typeof value!=='string'||value.length>420)return ''
  return value.normalize('NFKC').trim().toLowerCase().replace(/[’‘ʼ]/g,"'").replace(/[“”"]/g,'')
    .replace(/\bp[. ]*f[. ]*s\b/g,'pfs').replace(/\bo[. ]+s\b/g,'os')
    .replace(/\bm[. ]*s[. ]*i[. -]*h\b/g,'msi h').replace(/\bd[. ]*m[. ]*m[. ]*r\b/g,'dmmr')
    .replace(/\b(pfs|os)\.? *\/ *(os|pfs)\b/g,'$1 and $2')
    .replace(/\bmsi h\.? *(?:\/|slash) *dmmr\b/g,'msi h and dmmr')
    .replace(/\bkey[ -]?note(?:[ ‐‑–—-]?(?:177|one (?:seven seven|seventy seven|hundred (?:and )?seventy seven)))?\b/g,'keynote')
    .replace(/\bin silico\b/g,'insilico').replace(/\bginko\b/g,'ginkgo')
    .replace(/\bp(?:ee)?[ -]value\b/g,'p value').replace(/\bfollowup\b/g,'follow up')
    .replace(/\bthree hundred (?:and )?seven\b/g,'307').replace(/\bsixty[ -]two percent\b/g,'62%')
    .replace(/\bsixteen point five\b/g,'16.5').replace(/\beight point two\b/g,'8.2').replace(/\beight point three\b/g,'8.3')
    .replace(/\bzero point zero three six\b/g,'0.036').replace(/\bzero point zero two five\b/g,'0.025')
    .replace(/\bfifty[ -]four point eight\b/g,'54.8').replace(/\bforty[ -]four point two\b/g,'44.2').replace(/\bten point six\b/g,'10.6')
    .replace(/\bwhat(?:'| )s\b/g,'what is').replace(/\bwhats\b/g,'what is')
    .replace(/\bwhere(?:'| )s\b/g,'where is')
    .replace(/(\d)\.(?=\d)/g,'$1 point ').replace(/(\d) *(?:percent|per cent)\b/g,'$1%')
    .replace(/[,?!.'‐‑–—-]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:(?:hey|hello|hi|ok|okay|so|um|uh) )?(?:iris )?(?:so )?(?:please )?(?:(?:can|could|would) you )?(?:please )?(?:tell me |help me understand )?/,'')
    .replace(/ (?:please|iris)$/,'')
    .replace(/^(?:in (?:plain english|simple terms|simple words) |i m confused |i don t understand )/,'')
    .replace(/^what exactly /,'what ').replace(/^what (?:a |an )?([a-z ]{2,36}) is$/,'what is $1')
    .replace(/^(what (?:is|are|does|do)) exactly /,'$1 ')
}
const say=(title,body,refs=[])=>({title,body,refs:[...new Set(refs)]})
const explanation=(title,body,...ids)=>say(title,body,ids.map(i=>'oncology-'+String(i).padStart(2,'0')))
const terms={
  clinical:()=>explanation('What a clinical trial is','A clinical trial is research in people. A trial might compare two ways of treating a particular disease. Here the participants were assigned to groups by chance. We are reading the published comparison.',17,8),
  five:()=>explanation('Survival at five years','The estimate answers “What share of the group was alive five years after the starting point?” In this study the clock starts at group assignment. Some people who are alive may still have cancer.',16,5,6),
  alive:()=>explanation('Does five-year survival prove cure?','No. Five-year survival counts people who are alive, including people who may still have cancer or whose cancer has returned. The reports cannot establish that the disease has gone away forever. A survival percentage cannot tell us how many people were cured.',16,6),
  remission:()=>explanation('Remission and cure','In partial remission, signs and symptoms of cancer have decreased. In complete remission they have disappeared. Cancer can still return later. Cure would mean that it will never return. The survival figures alone cannot distinguish these situations.',6),
  group:()=>explanation('The two groups','A study group, sometimes called an arm, is a set of people in the comparison. Here people were assigned to groups by chance. The reports describe the groups as a whole. They cannot tell you what happened to one particular person.',8,6),
  outcome:()=>explanation('What was counted','An outcome is what the authors report about the people in a study. Here the two main questions are how long people lived without the cancer getting worse and how long they lived overall. These are different measures.',4,5,8),
  follow:()=>explanation('Follow-up','Follow-up is the time over which a study tracks what happened to people. Longer follow-up lets the authors report what they could see later in the same groups. It does not turn group statistics into personal predictions.',8,6),
  phases:()=>explanation('Reading chapters','The chapter numbers organize your reading of one trial. Each chapter asks a question, points to evidence and gives you a writing prompt. These numbers tell you where you are in the review. They say nothing about a person’s cancer stage.',8),
  average:()=>explanation('Median and average','The median marks the halfway point. It can differ from the arithmetic average. For overall survival the median is the point where the estimated share still alive reaches half. It cannot tell us one person’s outcome.',9,6),
  progression:()=>explanation('Progression','In this report “progression” means the cancer got worse. “Progression-free” means a person was still alive without that worsening. Cancer could still be present during that time.',4,8),
  pfs:()=>explanation('Progression-free survival','PFS counts time alive without the cancer getting worse. In this trial the clock started at group assignment and stopped at the first documented worsening or death. Cancer could still be present.',4,8),
  os:()=>explanation('Overall survival','OS counts time alive from a defined starting point. Here that was assignment to a study group. Someone whose cancer got worse could still be alive and count toward overall survival.',5,8),
  both:()=>explanation('Two different questions','PFS asks how long people lived without their cancer getting worse. OS asks how long they lived. A person can be alive after the cancer worsens, so those two times can differ.',4,5),
  median:()=>explanation('The halfway point','A median is the halfway point. For overall survival, it is the time when the estimated share of people still alive falls to half. People in the same group can have very different outcomes.',9,6),
  medianPFS:()=>explanation('Median PFS','The median is the point where the estimated share of people alive without worsening falls to half. It describes a group. It cannot tell you how much time a particular person gained.',4,9,6),
  missing:()=>explanation('Median not reached','“Not reached” means the available follow-up did not show when the survival estimate fell to half. A blank value for this median means there was no estimate yet. It cannot be read as zero months or a cure.',9,6),
  features:()=>explanation('MSI-H and dMMR','MSI-H means high microsatellite instability. Many short, repeated pieces of DNA have changes. dMMR means deficient mismatch repair, a problem correcting copying errors in DNA. These terms describe the specific group in this trial.',13,14,8),
  spread:()=>explanation('Metastatic','Metastatic means the cancer has spread from where it began to another part of the body. The term helps describe which group of people the report covers.',15,8),
  crossover:()=>explanation('Crossover','Crossover means that some people receive another group’s treatment later. A comparison based on the original groups can then include people who received both treatments. That makes the difference harder to interpret.',8),
  cure:()=>explanation('What cure would mean','Cure would mean the cancer was gone and would never return. Neither time alive nor time without worsening establishes that. The study reports group outcomes and cannot predict one person’s future.',6,4,5),
  trial:()=>explanation(trial.trial,'A clinical trial is a study involving people. '+trial.trial+' looked at a particular form of colorectal cancer. Its registry number is '+trial.registry+'. The chapters organize the reading. They do not mark phases of the trial.',8),
  video:()=>explanation('The tour and the trial',trial.trial+' is a clinical trial. The Insilico Medicine lab tour inspired this topic and Ginkgo’s page helped shape the presentation. The trial reports supply the numbers. Neither website supplied clinical evidence.',8,11,12)
}
function subject(q){
  return q.replace(/^(?:what do you mean by |what (?:is|are|does|do) |explain |define |what about |about |the meaning of )/,'')
    .replace(/^(?:the |a |an |this )?(?:word |term |phrase )?/,'')
    .replace(/(?: (?:mean|stand for|in plain english|in simple terms|in simple words|in this trial|in this study|here|again))+$/,'')
}

// The snapshot identifies a reading chapter, never a patient or a particular
// picture. Use only the supplied captions and give the Images tab its own refs.
const atlas=(title,body,...ids)=>say(title,body,ids.map(i=>'atlas-0'+i))
function imageReply(input){
  const q=input.replace(/\b(?:picture|photo(?:graph)?|image|pic)(s?)\b/g,'image$1')
    .replace(/\bmicro graphs?\b/g,x=>x.replace(' ','')).replace(/\bcolo rectal\b/g,'colorectal')
    .replace(/\badeno carcinoma\b/g,'adenocarcinoma').replace(/\bh *(?:and|&) *e\b/g,'h and e')
    .replace(/\b(?:drawing|illustration)\b/g,'diagram').replace(/\b(?:both|two|2) (images|micrographs)\b/g,'$1')
    .replace(/\bbefore *\/ *after\b/g,'before and after')
  const t=subject(q)
  if(/^(?:micrographs?|microscope images?|photomicrographs?|difference between a (?:diagram and a micrograph|micrograph and a diagram))$/.test(t)||/^(?:is a micrograph (?:an image|a real image)|how is a micrograph different from a diagram)$/.test(q))
    return atlas('A picture through a microscope','A micrograph is an image taken through a microscope. The two here are published photographs. The separate drawing shows where the colon and rectum are. None of these images came from the trial.',2,3,1)
  if(/^(?:colorectal )?adenocarcinoma$/.test(t)||/^(?:why is it called (?:colorectal )?adenocarcinoma|is adenocarcinoma a (?:type|kind) of cancer)$/.test(q))
    return atlas('Reading the name','“Adenocarcinoma” names a type of cancer by the tissue where it starts. “Colorectal” tells you the location, the colon or rectum. Here the name comes from the published caption of a separate teaching photograph.',4,5,3)
  if(/^(?:colorectal(?: cancer)?|colon|rectum|large (?:bowel|intestine)|colon and (?:the )?rectum|difference between (?:the )?colon and (?:the )?rectum)$/.test(t)||
      /^(?:where (?:is|are) (?:the )?(?:colon|rectum|colon and (?:the )?rectum)|are the colon and (?:the )?rectum the same(?: thing)?|why is it called colorectal(?: cancer)?)$/.test(q))
    return atlas('What colorectal means','“Colorectal” refers to the colon or rectum. They are two different parts of the large intestine, also called the large bowel. The labelled drawing in Images shows both.',1,5)
  if(/^(?:(?:large bowel |bowel |colon )?diagram|diagram (?:show|showing|of)|labels on the diagram)$/.test(t)||/^(?:what am i looking at in the diagram|who (?:made|drew) the diagram|where did the diagram come from)$/.test(q))
    return atlas('The large bowel drawing','Cancer Research UK made this general illustration. The labels show the colon and rectum as parts of the large bowel. The drawing helps explain the word “colorectal”.',1,5)
  if(/^(?:h and e|(?:colou?rs|colou?ring) in (?:the|these) (?:images|micrographs))$/.test(t)||/^(?:why (?:are|do) (?:they|the images|these images|the micrographs) (?:look )?(?:pink and purple|purple and pink|colou?red)|what do the colou?rs mean)$/.test(q))
    return atlas('The colours in the photos','Both published photo records mention H&E, the name for the colouring you see. The colours belong to these teaching images. They don’t measure a change in someone’s health or a treatment result.',6,2,3)
  if(/^(?:before and after(?: images)?|(?:is|are) (?:it|this|that|these|those|they|(?:these|those|the) (?:images?|micrographs?)) (?:a |the )?(?:before and after(?: (?:images?|treatment|pair))?|(?:from |of |showing )?(?:the )?same (?:person|patient|case)(?: before and after)?)|is (?:one|this) before and (?:one|the other|that) after|do (?:the images|these images|they) show (?:a change|progression|a treatment result|improvement))$/.test(q))
    return atlas('Two independent examples','These photographs come from separate public sources. They do not form a before-and-after pair or follow one person over time. Comparing them cannot tell us whether a treatment worked.',2,3)
  if(/^(?:(?:are|is) (?:these|those|they|this|that) (?:a |an |the )?(?:trial|study|keynote|trial participant) images?|(?:are|is) (?:these|those|this|that) (?:an? )?images? from (?:the |this )?(?:trial|study|keynote))$/.test(q)||
      /^(?:(?:are|were|is|was) (?:these|those|they|(?:this |that |these |those |the )?(?:microscope )?(?:images?|micrographs?)) (?:taken |actually |really )?(?:from|of|part of|in|used in|linked to) (?:the |this )?(?:trial|study|keynote(?: trial)?|trial participants|(?:actual )?patients in the (?:trial|study))|did (?:these|the) (?:images|micrographs) come from (?:the |this )?(?:trial|study|keynote)|what do (?:these|the) images have to do with (?:the trial|keynote))$/.test(q))
    return atlas('Teaching images and the trial','The Images tab contains independent teaching examples. None comes from KEYNOTE-177 or shows the outcome of a trial participant. The study figures come from published reports about groups of people.',1,2,3)
  if(/^(?:is (?:this|that) (?:a real|an actual) (?:microscope image|micrograph)|where (?:did|do) (?:the |these |those )?(?:images|micrographs) come from|where are (?:the |these |those )?(?:images|micrographs) from|who (?:took|made|published) (?:the |these |those )?(?:images|micrographs)|(?:are|were) (?:(?:the images|these images|the micrographs) (?:real(?: images)?|ai generated)|(?:these|they) real images)|image (?:credits|sources))$/.test(q))
    return atlas('Image credits','Cancer Research UK made the diagram. CoRus13 and Nephron contributed the two photographs. These are full-resolution images from Wikimedia Commons. They are separate from the trial.',1,2,3)
  if(/^(?:(?:these |those )?(?:images?|micrographs) (?:show|showing|of|tell me|tell us|prove)|(?:these |those )?images?|images tab|(?:normal colon|adenocarcinoma|cancer) image|(?:normal )?colon tissue)$/.test(t)||
      /^(?:what (?:am i (?:seeing|looking at) (?:in|on) (?:the |these )?images(?: tab)?|is in (?:the |these )?images(?: tab)?|is the difference between the images)|why are (?:there |these |the )?(?:images|micrographs) here|which image is which|compare the images)$/.test(q))
    return atlas('What the images show','The diagram labels the large bowel. The photo captions describe one example of normal colon tissue and one of colorectal adenocarcinoma. The pictures explain terms. They do not show a change over time or a trial result.',1,2,3)
}
function survivalQuestion(q){
  const year=q.replace(/\bfive\b/g,'5').replace(/\bfiveyear\b/g,'5 year')
  if(/^(?:(?:5 years? (?:of )?(?:overall )?survival|(?:overall )?survival (?:after|at) 5 years)(?: rate)?)$/.test(subject(year)))return 'five'
  if(/^(?:(?:does|can|did|would|do) (?:the )?(?:5 years? (?:of )?(?:overall )?(?:survival|follow up)|(?:overall )?survival (?:after|at|for) 5 years|surviving (?:for )?5 years|being alive (?:after|at|for) 5 years|living (?:for )?5 years|the 5 year survival (?:number|rate)) (?:actually |really |necessarily )?(?:prove|mean|show|establish|guarantee|imply) (?:that )?(?:(?:a )?cure|(?:they (?:are|were) |everyone (?:is|was) |you are )?(?:cured|cancer free)|the cancer (?:is|was) gone)|if they (?:are alive after|survive|live for|live) 5 years (?:are|were) they (?:cured|cancer free)|(?:are|were) they (?:still )?(?:cancer free|cured) (?:after|at) 5 years|why (?:isn t|is not) 5 year survival (?:a )?cure|how many (?:people|participants|patients) (?:were|are) (?:actually )?cured|are they still cancer free)$/.test(year))return 'alive'
}
function term(q){
  const t=subject(q)
  if(/^(?:(?:clinical|cancer|cancer clinical) (?:trial|study)|clinical trials|clinical studies)$/.test(t))return 'clinical'
  if(/^(?:(?:complete|partial) remission|remission|(?:difference between )?(?:a )?(?:remission and (?:a )?cure|cure and remission|partial and complete remission|complete and partial remission))$/.test(t)||/^(?:is (?:complete )?remission (?:a cure|the same as (?:a cure|being cured))|can (?:cancer|it) (?:come back|return) after (?:complete )?remission)$/.test(q))return 'remission'
  if(/^(?:(?:study |trial |treatment )?(?:arm|group)s?|random(?:ly)? (?:assigned|assignment)|randomi[sz](?:ed|ation))$/.test(t)||/^(?:how were (?:people|participants) assigned to (?:the )?groups|what are the two groups called|what does assigned by chance mean)$/.test(q))return 'group'
  if(/^(?:(?:clinical |study |survival |trial )?(?:outcomes?|end ?points?)|two (?:outcomes|survival measures))$/.test(t)||/^(?:what did (?:they|the study|the trial) measure|what (?:is|was) (?:this|the) (?:trial|study) trying to find out|what were they measuring)$/.test(q))return 'outcome'
  if(/^(?:longer |extended )?follow up$/.test(t)||/^(?:why does longer follow up matter|what does following (?:people|them) for longer mean)$/.test(q))return 'follow'
  if(/^(?:are (?:these|the chapters|these stages) (?:the )?(?:trial phases|phases of the trial|cancer stages)|what do the chapter numbers mean|why (?:are there )?(?:five|5) (?:chapters|stages)|why (?:does it |do we )?start (?:at|with) (?:chapter |stage )?(?:zero|0))$/.test(q))return 'phases'
  if(/^(?:difference between (?:the )?median and (?:the )?(?:mean|average)|median (?:versus|vs|and) (?:average|mean))$/.test(t)||/^(?:is (?:the )?median (?:just |the same as )?(?:an? |the )?average|does median mean average)$/.test(q))return 'average'
  if(/^(?:progression|progression free|cancer progression)$/.test(t)||/^(?:does progression mean the cancer got worse|does progression free mean cancer free|is progression free (?:the same as )?cancer free)$/.test(q))return 'progression'
  if(/^(?:is (?:a )?blank (?:the same as )?zero|does (?:a )?blank mean zero|why is (?:that|this|one) (?:value|number|median) (?:blank|missing)|why is one of the (?:numbers|medians) missing|why is there a dash|what does the dash mean|why is one (?:value |median )?not reached)$/.test(q)||t==='unreached median')return 'missing'
  if(/^(?:(?:does|did) (?:survival|being alive|living (?:five|5) years|(?:five|5) year survival|that|this) mean (?:the cancer (?:is|was) gone|they (?:are|were) cured|cancer free|a cure)|is (?:being alive|survival|progression free) the same as (?:being cured|a cure)|did (?:that|this) cure (?:everyone|anyone|them)|did (?:they|the study) prove (?:a )?cure|does (?:that|this) mean (?:they (?:are|were) )?cancer free|why (?:isn t|is not) (?:that|this|survival) (?:a )?cure)$/.test(q))return 'cure'
  if(/^(?:what (?:was|is) (?:the |this )?(?:trial|study) called|what (?:is|was) the name of (?:this|the) (?:trial|study)|what is the study id|which (?:study|trial) (?:are we reading|is this)|what was keynote)$/.test(q))return 'trial'
  if(/^(?:(?:is|was) (?:keynote|this) (?:the same as |from )?(?:the )?(?:insilico|ginkgo|lab tour|video|youtube video|lab in the video)|did (?:this|the trial|keynote) (?:happen|take place) in the lab (?:in|from) the video|are we (?:watching|looking at) the (?:trial|lab) from the video|what (?:is|was) the connection to (?:the video|ginkgo|insilico))$/.test(q))return 'video'
  if(/^(?:msi h(?: cancer)?|dmmr|msi h (?:or|and) dmmr)$/.test(t))return 'features'
  if(/^(?:metastatic(?: cancer)?|metastasis)$/.test(t))return 'spread'
  if(/^(?:pfs|progression free survival)$/.test(t))return 'pfs'
  if(/^(?:os|overall survival)$/.test(t))return 'os'
  if(/^(?:difference between )?(?:pfs (?:and|vs|versus|or) os|os (?:and|vs|versus|or) pfs|progression free survival and overall survival)$/.test(t)||
    /^(?:how (?:are pfs and os different|does pfs differ from os)|are pfs and os the same)$/.test(q))return 'both'
  if(/^median (?:pfs|progression free survival)$/.test(t))return 'medianPFS'
  if(/^median(?: os| overall survival| survival| time)?$/.test(t))return 'median'
  if(/^(?:median )?not reached$/.test(t)||/^(?:why (?:was|is) the median (?:missing|not reached)|why is there a blank)$/.test(q))return 'missing'
  if(/^(?:clinical |treatment |trial )?cross ?over$/.test(t)||/^(?:why does cross ?over matter|what does it mean to cross over)$/.test(q))return 'crossover'
  if(/^(?:cure|cured)$/.test(t)||/^(?:is (?:this|that|it) a cure|does (?:this|that|it|survival|pfs|os|keynote|the trial) (?:prove|show|mean|establish) (?:a |they were )?cured?|was anyone cured|were they cured|did they (?:find a cure|cure cancer)|does this mean (?:cancer is|they are) cured|(?:can|did) (?:the trial|keynote) cure cancer)$/.test(q))return 'cure'
  if(/^(?:(?:keynote|keynote trial|trial|clinical trial|study)(?: about)?|name of the trial|registry number)$/.test(t))return 'trial'
  if(/^(?:is (?:keynote|this|that) (?:the |from the |the same )?(?:lab|laboratory|trial|study) (?:in|from) the video|is this (?:the same as|from) the video|where did the idea come from|what inspired this|what about the video|is keynote (?:insilico|ginkgo)|did (?:ginkgo|insilico) do this study|how is this related to the video)$/.test(q))return 'video'
}

// The current chapter is visible when it opens. A previous chapter must
// already be filed. Always take the text from the reviewed chapter table.
function visible(job,index){
  if(!Number.isInteger(index)||index<0||index>=chapters.length||!Number.isInteger(job?.step))return
  if(job.step<1||job.step>chapters.length||index>=job.step||job.request?.mode!=='oncology'||!['running','completed'].includes(job.status))return
  if(index===job.step-1||Array.isArray(job.stages)&&job.stages.some(row=>row?.stage===index))return chapters[index]
}

// Phrases are deliberately finite. A second request in the same question,
// even after a valid term, cannot turn this into open-ended advice.
const conversational={
  start:/^(?:hi|hello|hey|iris|hi iris|hello iris|help(?: me)?|i m (?:lost|confused|new here)|i don t understand|where (?:should|do) i start|how do i (?:start|get started)|what can (?:i ask(?: you)?|you (?:do|help me with))|give me (?:an )?overview|explain this to a beginner)$/,
  purpose:/^(?:what (?:is (?:the |our )?(?:goal|purpose|big question)|(?:question )?(?:do|did) we (?:ask|send)|question (?:does this answer|are we answering)|are we trying to (?:learn|find out)|is this all about)|why (?:this trial|are we here today))$/,
  reality:/^(?:is (?:this|it|any of this) (?:made up|based on (?:a )?real (?:data|trial|study)|a real experiment)|(?:are|were) (?:these|the) (?:numbers|results|data) (?:real|simulated|made up)|did (?:you|iris|the lab|the computer) (?:make up (?:the|these) numbers|run (?:this|the) (?:study|trial|experiment))|are we running (?:a trial|an experiment))$/,
  now:/^(?:what (?:am i (?:seeing|reading|watching)|are (?:we|you) looking at|chapter are we on|stage (?:are we|am i) (?:at|on|in)|is this (?:screen|part|page) (?:about|showing))(?:(?: right)? now| here)?|walk me through (?:this|this (?:part|step|chapter))|explain (?:it|this)(?: more)? (?:simply|like i m (?:five|5|ten|10)|in (?:plain english|simple (?:words|terms)))|(?:this |the )?(?:chapter|step|stage)|say that again)$/,
  why:/^(?:why (?:do we care|should i care|is this (?:here|relevant)|are we doing (?:it|that|this|this step)|does (?:the |this )?(?:chapter|step|stage) matter)|what is the point of (?:this|that) (?:step|chapter|stage)|why (?:is|does) (?:this|that) (?:important|matter) here)$/,
  numbers:/^(?:what (?:are we comparing|do (?:those|all these|the two) numbers mean|do the (?:bars|percentages) (?:show|mean)|is (?:the|this) (?:graph|chart) showing|did the (?:researchers|authors|paper) (?:find|report)|were the results here)|how (?:should|do|can) i read (?:the|this) (?:chart|graph|table)|(?:the|these) (?:numbers|figures)|explain (?:this|the) (?:graph|table|results|percentages)|read (?:the|these) numbers(?: to me)?)$/,
  write:/^(?:what (?:am i supposed to write|should i (?:focus on|write about|put|note|jot down))(?: (?:here|in my (?:essay|notes|notebook)|for this (?:chapter|step)))?|(?:help me|give me (?:a |an )?(?:idea|hint|question|prompt))(?: (?:for|with) my (?:writing|notes|essay))?|what is (?:the |my )?(?:essay|writing) prompt|how (?:can|should|do) i start (?:my|an) essay)$/,
  limit:/^(?:what (?:can (?:i|we) (?:take away|learn|conclude) (?:from|about) (?:this|these findings|this chapter)|should i (?:take away|remember) (?:from this|here)|does (?:that|this) actually (?:tell us|mean|prove)|can t (?:we|i) (?:tell|say|claim|learn)|are (?:the )?limitations|is the (?:main |key )?(?:point|takeaway|limitation)|have we learned)|what (?:doesn t (?:it|this|that)|does (?:it|this|that) not) (?:show|tell us|prove)|is this conclusive|what can t it tell us)$/,
  source:/^(?:where (?:can i (?:check|verify|read|find) (?:this|that|the paper|the source|the numbers|the original study)|did (?:you|they) get (?:this|that|the data|these numbers|those numbers|the numbers))|how can i (?:verify|check) (?:this|that)|(?:which|what) (?:report|paper|study) (?:is this from|are we reading)|what (?:year is this|is your source for this)|who (?:wrote|reported) (?:this|the paper)|cite (?:the |your )?sources?)$/,
  estimates:/^(?:what (?:are|were) (?:the )?(?:two )?(?:median values|median times|overall survival medians)|what were the median overall survival times)$/,
  crossed:/^(?:how many (?:people |participants )?(?:switched|changed) (?:groups|treatments?)|what (?:percentage|percent|fraction) (?:of people )?crossed over|how common was crossover)$/
}
const questions={
  purpose:/^(?:what (?:(?:is|was) the (?:original |main )?question|did i ask|are we trying to answer|is the point of this)|why are we reading this)$/,
  reality:/^(?:is this (?:a (?:real )?(?:clinical )?(?:trial|study)|an experiment|real|a simulation)|what is real)$/,
  estimates:/^(?:what (?:were|are) the (?:median survival times|medians|survival medians)|what was (?:the )?median (?:os|overall survival))$/,
  now:/^(?:what (?:is happening|is going on|are you doing|are we (?:doing|reading|looking at)|am i looking at|is this (?:step|stage|chapter|about))(?: here| right now| now)?|what is this (?:step|chapter|stage) about|where are we|explain (?:this|it|this chapter|this step|this stage)|what does (?:this|that) mean|what is this|more)$/,
  why:/^(?:why|why (?:this|that)(?: (?:step|chapter|stage|question))?|why (?:does (?:this|that|it) matter|is (?:it|this|that) important|are we (?:here|looking at this|looking at these numbers)))$/,
  numbers:/^(?:numbers|results?|what (?:are|were) (?:the |these )?(?:numbers|figures|results|findings|values)|what (?:do (?:these|the) (?:numbers|figures)|does (?:the|this) (?:graph|chart|calculation)) (?:mean|show|say)|what is the difference|what did (?:we|they) find|explain (?:the |these )?(?:numbers|chart|graph|calculation)|how (?:do i read|did you get) (?:these|the) numbers)$/,
  write:/^(?:what (?:can|should|could|do) i write(?: down| about(?: here| this chapter| this stage)?| here| in my essay| for this chapter)?|what should i (?:mention|include|say)|give me (?:an? |some )?(?:writing |essay )?(?:ideas?|prompt)|essay ideas|writing prompt|help me (?:write|with my essay))$/,
  limit:/^(?:what (?:does|can|did) (?:this|that|it|the study|the trial) (?:prove(?: about cancer)?|tell (?:us|me)|show|establish)|what have i learned|what (?:can we|can i) (?:conclude|learn|say)(?: from this)?|what (?:are the limits|is the limit|is the takeaway|can t we conclude)|what does this not prove|does this prove anything)$/,
  source:/^(?:where (?:did|does|do) (?:this|it|the data|the numbers|these numbers|this information) come from|where (?:is this|are these numbers) from|what (?:is|are) (?:your |the )?sources?|how do (?:we|you) know(?: that)?|show me the sources?|is this real data|who published this|which paper is this|when was this published|sources?)$/,
  crossed:/^(?:how many (?:people )?crossed over|what (?:was|is) the crossover rate|how many changed treatment)$/
}

// Questions about one particular result only apply in that chapter.
const details=[
  /^(?:who (?:was|were) in (?:the|this) (?:study|trial)|who is this about|who (?:took part|participated) in (?:the|this) (?:study|trial)|how many (?:people|participants|patients) (?:were there|took part|participated|were in (?:(?:the|this) (?:trial|study)|each group))|what (?:are|were) the two groups)$/,
  /^(?:what (?:was the median pfs|stopped the clock)|how long before the cancer got worse)$/,
  /^(?:what (?:was|is) (?:a|the) (?:p value|threshold|cutoff)|what does the p value mean|did (?:the comparison|the test|it) pass|why (?:didn t|did not) the test pass|why did the test miss the cutoff|p value)$/,
  /^(?:what (?:changed with longer follow up|did the follow up show)|how many (?:people )?were (?:still )?alive (?:at|after) (?:five|5) years|what changed)$/,
  /^(?:was (?:a )?cure established|what is the (?:conclusion|final answer)|what do all the reports tell us)$/
]
const origins=[
  'André and colleagues described the groups in the first report in '+trial.initial.year+'.',
  'The FDA summarized the first report in '+trial.initial.year+'.',
  'Diaz and colleagues published the planned analysis in '+trial.planned.year+'. The displayed figures use the abstract’s rounding.',
  'André and colleagues used records through July 2023 in the '+trial.extended.year+' follow-up paper.',
  'This review draws on the three trial reports and the National Cancer Institute’s explanation of cure.'
]
const {assigned,initial,planned,extended}=trial
// A visitor can read a number out loud. Compare only to a figure from
// their visible chapter. A number in the question never becomes evidence.
const figures=[
  [trial.total,...assigned,assigned.join(' and ')],
  [...initial.pfsMonths,initial.pfsMonths.join(' and ')],
  [planned.p,planned.alpha,planned.p+' and '+planned.alpha],
  [...extended.fiveYearPercent,extended.fiveYearPercent.join(' and ')],
  []
].map(row=>row.map(n=>words(String(n))))
function localDetail(q,chapter){
  const {stage,short,sources}=chapter
  const answer=(title,body)=>say(title,body,sources)
  const summary=()=>answer(short,summaries[stage]())
  if(stage===0&&/^(?:who was in keynote|why do the two numbers add up to 307|who was assigned to each group|why two groups)$/.test(q))return summary()
  if(stage===1&&/^(?:what is the difference in months|what (?:does|do) 16 point 5 months (?:and|versus|vs) 8 point 2 months mean)$/.test(q))return summary()
  if(stage===1&&q==='is that how long they lived')return terms.both()
  if(stage===1&&/^(?:did each person live|does that mean everyone got) 8 point 3 months longer$/.test(q))return answer('What this supports',limits[1])
  if(stage===2&&/^(?:why did it fail|why did(?:n t| not) it pass|why was the result uncertain|is 0 point 036 (?:bigger|larger|greater) than 0 point 025)$/.test(q))return summary()
  if(stage===2&&q==='is this saying they are the same')return answer('What this supports',limits[2])
  if(stage===3&&/^(?:how many people is (?:54 point 8|44 point 2)%)$/.test(q))return answer('The five-year estimates',chapter.limit)
  if(stage===4&&q==='can i say they were cured')return terms.cure()
  if(stage===1&&/^(?:(?:does|did) everyone (?:gain|get|live) (?:that much time|8 point 3 (?:extra )?months(?: longer)?)|is that (?:an )?extra 8 point 3 months for everyone)$/.test(q))
    return answer('What this supports',limits[1])
  if(stage===2&&/^(?:what does inconclusive mean|does (?:that|this) mean (?:there was no difference|the groups were (?:the same|equal))|were the groups (?:the same|equal)|is (?:inconclusive|that) the same as no difference)$/.test(q))
    return answer('What this supports',limits[2])
  if(stage===3&&/^(?:why (?:are there two dates|2023 and 2025|does it say 2023 and 2025|does the screen show 2023 and 2025)|when (?:did follow up end|was the cutoff)|is this (?:a new|(?:still )?the same|a different) (?:study|trial))$/.test(q))
    return answer(short,'The authors used data through July 2023. The paper appeared in a 2025 journal issue. The dates refer to the records and the publication. It is the same trial with more follow-up. The earlier planned test still stands.')
  if(stage===3&&/^(?:how many people is that|what (?:is|does) (?:the )?(?:five|5) year survival(?: mean)?|are (?:those|these) exact (?:numbers|counts)|can we (?:count|tell) (?:exactly )?how many people survived)$/.test(q))
    return answer('The five-year estimates','The 2025 paper estimated the share of each original group still alive five years after assignment. The percentages cannot give an exact head count. Someone can be alive at five years and still have cancer.')
  const amount=q.replace(/^(?:what (?:does|do|is|are) |where (?:does|did) |how did (?:you|they) get |explain )/,'')
    .replace(/ (?:mean|come from|represent|refer to)$/,'').replace(/ (?:vs|versus) /,' and ')
  if(stage===3&&amount===extended.effectiveCrossoverPercent+'%')return answer('Crossover in the follow-up',reasons[3]())
  if(stage===1&&/^8 point 3(?: months)?$/.test(amount))
    return answer(short,'In the 2020 report the two medians for time alive without worsening were 16.5 and 8.2 months. Subtracting the second from the first gives a gap of 8.3 months. This compares groups. It cannot tell us how much time any one person gained.')
  if(stage===3&&/^10 point 6(?: percentage points)?$/.test(amount))
    return answer(short,'The 2025 paper estimated five-year survival at 54.8% and 44.2% in the two original groups. Their difference is 10.6 percentage points. These are group estimates. They leave the earlier planned test unchanged.')
  const value=stage===1?amount.replace(/ months$/,''):stage===3?amount.replace(/%(?= and |$)/g,''):amount
  if(figures[stage].includes(value))
    return answer(short,summaries[stage]())
}
const summaries=[
  ()=>`In ${initial.year} the authors reported ${assigned[0]} people assigned to pembrolizumab and ${assigned[1]} to chemotherapy. All ${trial.total} had metastatic colorectal cancer with MSI-H or dMMR. These results concern that specific group.`,
  ()=>`The ${initial.year} report placed median time alive without worsening at ${initial.pfsMonths[0]} months for pembrolizumab and ${initial.pfsMonths[1]} for chemotherapy. ${chapters[1].limit}`,
  ()=>`The ${planned.year} abstract gives a rounded p value of ${planned.p}, above the planned cutoff of ${planned.alpha}. The study did not establish superiority for overall survival in this test. That leaves uncertainty about the difference. It does not establish equality.`,
  ()=>`With data through July 2023, the ${extended.year} paper estimated five-year survival at ${extended.fiveYearPercent[0]}% for pembrolizumab and ${extended.fiveYearPercent[1]}% for chemotherapy. These are estimates for the original groups. This later look leaves the planned test unchanged.`,
  ()=>'Three reports describe one trial. They measure time alive without worsening and time alive overall. Either is possible while cancer is still present. Neither establishes a cure or predicts one person’s future.'
]
const reasons=[
  ()=>chapters[0].why,
  ()=>chapters[1].why+' A difference between medians cannot predict an individual outcome.',
  ()=>'The study set a rule in advance for the planned '+planned.year+' analysis. '+chapters[2].limit,
  ()=>`The ${extended.year} report describes crossover. By July 2023, ${extended.crossed[0]+extended.crossed[1]} of the ${assigned[1]} people assigned to chemotherapy (about ${extended.effectiveCrossoverPercent}%) had later received immunotherapy. The comparison kept the original groups. That makes the survival difference harder to interpret.`,
  ()=>chapters[4].why+' None of these outcomes rules out cancer returning.'
]
const actions=[
  'We’re checking that the two group counts add up to everyone in the trial and asking who those people were.',
  'We’re comparing how long people in each group lived before their cancer got worse or they died. The measure is called progression-free survival.',
  'We’re comparing a number called the p value with a cutoff the study chose in advance. Here the question is about time alive, even after the cancer got worse.',
  'We’re looking at estimates of how many people in the same groups were alive at five years. The later paper has more follow-up, but the earlier test still stands.',
  'We’re checking the claim that survival means cure. A person may still have cancer at the end of follow-up.'
]
const limits=[
  chapters[0].limit,
  'A person could still have cancer without it getting worse. The difference in the two medians does not measure time added to an individual life.',
  'The planned comparison did not establish a difference in overall survival. It also did not prove that the groups had identical outcomes.',
  chapters[3].limit,
  'The reports describe time alive and time without worsening. Neither can show that cancer will never return. '+chapters[4].limit
]
// A lesson can be opened over a saved chapter. Generic references to the
// picture or numbers belong to the foreground lesson, not the hidden page.
function lessonAnswer(q,part,topic){
  const sayView=(body,title=part.title)=>say(title,body,part.sources)
  const spoken=spokenText(part.lines.join(' '))
  if(/^(?:can i see it again|how (?:do|can) i (?:replay (?:this|the lesson|this view)|watch (?:it|this|this view) again))$/.test(q))
    return sayView('The guided presentation advances on its own. In the standalone medicine lesson, choose one of the six topics or move the time bar to revisit a view.','Revisit the medicine lesson')
  if(topic==='write')return sayView(part.title+' '+part.limit,'A question for your notes')
  if(topic==='source')return sayView(part.note,'Sources for this view')
  if(topic==='limit')return sayView(part.limit,'What this view can establish')
  if(['now','why','purpose','recap','start'].includes(topic)||q===words(part.title))return sayView(spoken)
  if(topic==='numbers'||topic==='estimates'){
    if(/\b(?:results?|findings|medians?)\b/.test(q))return sayView(part.limit)
    if(part.id==='history')return sayView(spokenText(part.lines[0])+' '+part.note)
    return sayView(part.id==='group'?spoken:part.limit)
  }
  if(/^(?:what (?:does|can) (?:this|that|the) (?:picture|image|illustration|graphic|slide|view|screen) (?:show|mean|tell (?:us|me))|what is (?:in|on) (?:this|that|the) (?:picture|image|slide|screen)|what (?:image|picture|slide) is this)$/.test(q))return sayView(spoken)
  if(part.id==='name'&&/^(?:what is the name of (?:the|this) (?:drug|medicine)|are those two different (?:drugs|medicines))$/.test(q))return sayView(spoken)
  if(part.id==='cell'){
    if(/^(?:what is a micrograph|micrograph)$/.test(q))return sayView('A micrograph is an image taken through a microscope. '+part.note)
    const image=q.replace(/ again$/,'').replace(/\b(?:photo(?:graph)?|picture|micrograph|image)\b/g,'image')
    if(/^(?:where (?:did (?:this|the) image come from|is (?:this|the) image from)|who (?:took|published) (?:this|the) image|is (?:this (?:a real image|one of the patients)|(?:this|the) image from (?:the trial|the study|keynote|a trial participant)))$/.test(image))
      return sayView(part.lines[2]+' '+part.note,'Sources for this view')
    if(/^(?:what is (?:this|the) image(?: showing(?: us)?)?|what does (?:this|the) image (?:show|mean|tell us))$/.test(image))return sayView(spoken)
  }
  if((part.id==='signal'||part.id==='target')&&/^(?:what (?:is (?:this|the) (?:diagram|drawing|illustration)|does (?:this|the) (?:diagram|drawing|illustration) (?:show|mean))|explain the shapes)$/.test(q))return sayView(spoken)
  if(part.id==='signal'&&/^(?:what do (?:the|these) shapes mean|is (?:the|this) (?:drawing|diagram) to scale)$/.test(q))return sayView(part.note)
  if(part.id==='target'&&/^does (?:this|the) (?:drawing|diagram) show (?:a result|the results)$/.test(q))return sayView(part.limit)
  if(part.id==='history'&&/^(?:who (?:got|won) the nobel prize|what happened in 1992|why are there two dates|is this the trial result)$/.test(q))
    return sayView(q==='is this the trial result'?part.limit:spokenText(part.lines[0])+' '+part.note)
  if(part.id==='group'){
    if(/^(?:who (?:took part(?: in (?:this|the) (?:trial|study))?|was in keynote)|how many (?:people|participants) (?:took part|were there)|what does 307 mean|explain (?:the 307 people|307))$/.test(q))return sayView(spoken)
    if(/^(?:what were those letters|are those two different groups)$/.test(q))return sayView(part.lines[1]+' '+part.note)
  }
}

// The preceding scene is relative to the user's selection. Reuse reviewed
// text, never the transcript or chapter copy supplied with a saved record.
function earlierReply(job,stage,lesson,part,guided){
  const picture=i=>say('View '+(i+1)+' · '+primer[i].title,spokenText(primer[i].lines.join(' ')),primer[i].sources)
  if(part){
    if(lesson>0)return picture(lesson-1)
    if(guided&&guided===job?.id&&job?.visitId&&job?.request?.mode==='oncology'){
      const prior=lessonFor(programme.at(-1))
      return say(prior.title,prior.look+' '+prior.why,prior.refs)
    }
    return say('The first view','This is the first picture. '+spokenText(part.lines.join(' ')),part.sources)
  }
  const selected=visible(job,stage)
  if(selected&&stage>0){
    const row=visible(job,stage-1)
    if(row)return say('Chapter '+(stage-1)+' · '+row.title,summaries[stage-1](),row.sources)
    return say('Earlier chapter unavailable','I couldn’t find a saved record of the preceding chapter. Ask “What is happening?” for the selection you have open.')
  }
  if(selected||stage===-1&&job?.step===0&&job.request?.mode==='oncology'&&job.status==='running'){
    const intro=job?.intro
    if(intro?.status==='completed'&&Array.isArray(intro.items)&&intro.items.length===primer.length&&primer.every((p,i)=>p.id===intro.items[i]?.id))
      return picture(primer.length-1)
    if(selected)return say('The first chapter','This is the first chapter. '+actions[0],selected.sources)
  }
  return say('Waiting for a chapter','There isn’t an earlier scene available in this reading yet. Ask “What is happening?” for the current view.')
}

export function trialReply(question,{job,stage,lesson,guided}={}){
  const q=words(question)
  const topic=Object.keys(questions).find(tag=>questions[tag].test(q))||Object.keys(conversational).find(tag=>conversational[tag].test(q))||readingPrompt(q)
  const part=Number.isInteger(lesson)&&primer[lesson]
  if(previousPrompt(q))return earlierReply(job,stage,lesson,part,guided)
  if(part){
    const local=(topic!=='write'&&viewReply(question,lesson))||lessonAnswer(q,part,topic)
    if(local)return local
  }
  if(/^(?:can i see it again|how (?:do|can) i (?:replay (?:a |the |this )?(?:film|chapter|video|recording)|watch (?:it|this|the (?:film|video|movie|chapter)) again)|where is the (?:movie|film|video))$/.test(q))
    return say('Replay a chapter','In a finished review, open Essays and choose Play chapter. Use the menu above the film to revisit a different scene while you keep writing. Reports also offers the whole film with captions.')
  if(/^(?:where (?:do|can) i (?:find|read) (?:my |the )?(?:essays?|reports?|notes?|drafts?)|where (?:are|is) (?:my |the )?(?:essays?|reports?|notes?|drafts?) (?:saved|stored)|how (?:can|do) i (?:save|export|download) (?:my |the )?(?:essays?|reports?|notes?|drafts?))$/.test(q))
    return say('Keep your writing','Drafts are saved locally on this computer for each review. Wait for “Saved locally”, then choose Reports and Essay book for a personal copy. Automatic reports and the public study worksheet leave out your drafts.')
  const basic=conceptReply(question)
  if(basic)return basic
  const image=imageReply(q)
  if(image){
    // A bare drawing or photograph is local. Explicit atlas subjects stay in Images.
    if(part&&!/\b(?:difference|different|images tab|colon|colorectal|bowel|rectum|adenocarcinoma|tissue|large intestine)\b/.test(q)){
      if(/\b(?:photo|photograph|picture|image|micrograph|diagram|drawing|illustration)\b/.test(q))return say(part.title,spokenText(part.lines.join(' ')),part.sources)
    }
    return image
  }
  const key=term(q),chapter=part?null:visible(job,stage)
  const detail=details.findIndex((pattern,i)=>pattern.test(q)||[chapters[i].title,chapters[i].question].some(text=>words(text)===q))
  if(topic==='start')return explanation('Start with one question','This reading follows one published trial. Ask “What is happening?” about the selected chapter, then “What does this prove?” for its limits. You can also ask “Are these photos from the study?” or “What can I write about?”',8)
  if(topic==='purpose'||q==='what will we read'||q===words(caseQuestion)&&chapter?.stage!==3)return explanation('The reading question','What changed with longer follow-up? This reading compares reports of one trial. Look for the group being described, the outcome being counted and the date of each report.',8)
  if(q==='what kind of study is this')return terms.trial()
  if(topic==='reality')return explanation('A reading of a real trial',trial.trial+' was a real clinical trial. Here you are reading its published group results. The simulation compares reports. It runs no experiment and has no patient records.',8)
  if(key==='crossover'||topic==='crossed'){
    if(chapter?.stage!==3)return terms.crossover()
    return say('Crossover in the follow-up',reasons[3](),chapter.sources)
  }
  if(key==='median'&&chapter?.stage===1&&!/\b(?:os|survival)\b/.test(q))return terms.medianPFS()
  if(key)return terms[key]()
  const local=chapter&&localDetail(q,chapter)
  if(local)return local
  const survival=survivalQuestion(q)
  if(survival)return terms[survival]()
  if(detail!==-1&&detail!==chapter?.stage)return say('Stay with the selected chapter','I can explain a result when its chapter is open and selected. Ask “What is happening?” for the current reading.')
  if(topic==='estimates'){
    if(chapter?.stage===2)return say('At the planned analysis','In the '+planned.year+' report the chemotherapy group’s median overall survival was '+planned.osMonths[1]+' months. The other group had yet to reach its median. That means the report could not give a number for it. The planned comparison was inconclusive.',chapter.sources)
    if(chapter?.stage===3)return say('After longer follow-up','The '+extended.year+' paper used data through July 2023. It estimated median overall survival at '+extended.osMonths[0]+' months for pembrolizumab and '+extended.osMonths[1]+' for chemotherapy. These estimates describe groups and leave the original test unchanged.',chapter.sources)
    if(chapter?.stage===1&&!/(?:os|survival)/.test(q))return say('Median PFS',summaries[1](),chapter.sources)
    return terms.median()
  }
  if(!topic&&detail===-1)return explanation('About this reading','I can explain the selected chapter, the published numbers and their limits. I can’t recommend a treatment, predict a personal outcome or give experimental instructions. Try “What does this prove?”',6)
  if(!chapter){
    if(topic==='source')return explanation('The source','This reading uses public reports of '+trial.trial+', registered as '+trial.registry+'. Each chapter identifies the source behind its figures.',8)
    if(topic==='write')return explanation('A question for your notes','What would you want to know about the people behind a study result? Keep your own question in mind as you read.',8)
    if(topic==='limit')return explanation('Reading the evidence','A trial describes a particular group of people. Its results alone cannot tell us what will happen to one person.',6)
    if(topic==='numbers')return say('Waiting for a chapter','Select an open chapter to discuss its numbers. I only explain the figures in the selected chapter.')
    return explanation('Reading '+trial.trial,'This reading asks what changed with longer follow-up in one published trial. Each chapter connects a question to a finding and a limit. Ask “What is happening?” as a chapter opens, or ask what PFS means.',8)
  }
  const here=(title,body)=>say(title,body,chapter.sources)
  if(topic==='source')return here('Sources for this chapter',origins[stage]+' The group results come from '+trial.trial+' ('+trial.registry+').')
  if(topic==='write')return here('A question for your notes',chapter.prompt)
  if(topic==='why')return here('Why this matters',reasons[stage]())
  if(topic==='limit')return here('What this supports',limits[stage])
  if(topic==='numbers'||topic==='recap'||detail!==-1)return here(chapter.short,summaries[stage]())
  const status=job.step===stage+1&&job.status!=='completed'?'You’re reading':'You’re revisiting'
  return here(chapter.title,status+' chapter '+stage+'. '+actions[stage])
}
