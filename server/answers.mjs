import {phrases} from './semantic/phrases.mjs'
import {guide} from '../src/guide.js'
import {concepts} from '../src/concepts.js'
import {archive} from '../src/model.js'
const topics={
  simple:['Explain it to me like a beginner', 'Can you explain that in simpler words?', 'Make it simpler', 'Explain this in plain English', 'Put it simply'],
  task:['What was the request?', 'What did I ask the lab to do?', 'What experiment is running?', 'What is this experiment?', 'What is the name of the current experiment?', 'What are we trying to find out?', 'What question are we answering?', 'What is our task?', 'What is the current task?', 'What is the task right now?', 'What job are you working on?', 'What is the purpose of this experiment?', 'Why are we doing this experiment?', 'What is the goal?', 'What did I request?', 'What is the goal of the current experiment?', 'What question are we trying to answer?', 'What are we trying to learn?'],
  usage:['Is this being used right now?', 'Is this part of the current experiment?', 'Do we use this machine in this experiment?', 'What does the selected instrument do in this run?', 'Is this machine doing anything?', 'What is this machine doing?', 'Is this being used in this run?'],
  installed:['Is it really installed there?', 'Which instruments are actually installed?', 'Which brands in here are real?', 'Are these actual products?', 'What equipment here is confirmed?', 'Is this exactly what is in ScaleLab 6?', 'What parts did you make up?', 'Is this one really here?', 'Does this exist in the real lab?'],
  tablets:['Which tablets are here?', 'Is that an Apple iPad?', 'Which iPad is this?', 'Are both tablets the same?'],
  identification:['Which model is this?','What is the brand?','Who makes this?','Who made it?','What brand is it?', 'What brand is this?', 'What is the manufacturer?', 'Which company makes it?', 'What model number is this?', 'What make is it?','What product is this?'],
  fidelity:['Is it one to one?', 'Is this an exact replica?', 'Does it match reality?', 'Is every detail accurate?', 'How close is it to the real thing?', 'Is this to scale?', 'What was estimated?', 'How accurate is this model?', 'Is it exact?','How realistic is this?'],
  register:['What brands are in this lab?', 'Which are the best brands?', 'Are these the best instruments?', 'Can I see the equipment list?', 'Show me every model', 'Which instruments do you have?', 'Do you have an equipment register?', 'Show the equipment register'],
  inquiry:['Why this year?', 'Why did you pick these years?', 'Why pick these records?', 'Why 1986?', 'What was the first year outside?', 'When did it first cross the limit?', 'What is the first crossing?', 'Search filter history','How do I find the first year outside?'],
  now:['What is happening right now?', 'What is the arm doing?', 'What is it doing?', 'Where are we in the run?', 'Explain this step', 'What is the current stage?', 'What is the lab doing now?', 'What am I looking at right now?', 'Explain the current step', 'What stage is this?', 'What is happening here?','current status','What are we doing?'],
  why:['Why?', 'Why is it doing that?', 'Why this step?', 'Why is the robot doing this right now?', 'What is the point of this stage?', 'Why does this matter?', 'What is it trying to find?', 'Why did it do that?'],
  next:['What happens next?', 'Where is it going?', 'What will happen after this?', 'Next step', 'What is left?'],
  reading:['How much light got through?', 'What is the current measurement?', 'How much did it change?', 'Show me my results', 'Did it pass?', 'What reading do we have?', 'What did we find?', 'What is the answer?', 'Is this a pass or fail?', 'Explain the result'],
  intro:['What can I do here?', 'What can I ask you?', 'Where should I start?', 'Give me a tour','Help', 'What are the controls?', 'How can I watch this again?', 'How do I walk around?', 'Start a simulation', 'Hi', 'Hello', 'What is Moneta?'],
  selected:['What is this?', 'What is this thing for?', 'Tell me about this machine', 'What am I looking at?', 'What did I just click?', 'How big is it?', 'What is this used for?'],
  spectrum:['What is transmittance?', 'How does the filter work?', 'What is a wavelength?', 'What is a nanometre?', 'Why five colors?', 'What does the graph mean?', 'What does nm mean?'],
  rule:['What does the threshold mean?', 'Why is there a 0.5 percent limit?', 'What is relative change?', 'How is drift calculated?', 'What is the difference between percent and percentage points?', 'Explain the baseline'],
  massMath:['How much does water weigh?', 'What is the mass of water?', 'What is the mass of 100 milliliters?', 'What is the water density experiment?', 'Why is one water sample heavier?', 'Why are the weights different?', 'What is case A?', 'What is case B?', 'What does model net mean?', 'Is the water really being weighed?', 'When is water the densest?', 'Why does temperature matter for density?', 'Which one is heavier?', 'What is the water mass model?'],
  waterMath:['Why is water blue?', 'Why does water absorb red light?', 'Is the water really five metres deep?', 'What is the water equation?', 'What is absorption?', 'Explain the water formula', 'Why does depth matter?'],
  stages:['What are stages zero through four?', 'What are the five stages?', 'How does discovery work?', 'How do the stages fit together?', 'How does this relate to drug discovery?', 'What is ADME?', 'What are all the stages?', 'What is the discovery archive?'],
  trust:['Is this real?', 'Where do the data come from?', 'What is simulated?', 'Is this accurate?', 'Can I trust this result?', 'Where is the evidence?', 'What are the sources?', 'Is this a real experiment?', 'What is NIST?'],
  api:['What is an API?', 'How does a request get here?', 'How do I submit a run?', 'What does the server do?', 'Explain POST evaluate', 'Where are the results stored?'],
  autonomous:['Is this autonomous?', 'What is automated?', 'Does it control a real lab?', 'What needs human approval?', 'How is the lab autonomous?', 'What is the human role?', 'Can I run a real experiment?']
}
const more=[['What is ivacaftor?','What is VX-770?','Kalydeco','Where does the molecule come from?'],['What does ADME stand for?', 'What is CFTR?', 'What is binding?'],['What are 2D cells?', 'What is a cell sheet?'],['What is an organoid?', 'How are 3D models different?', 'What is 3D tissue?'],['What is an external research partner?', 'What about the animal study?', 'Who signs off?', 'What is a CRO?']]
export const bank=[
  ...concepts.map(c=>({id:'concept/'+c.id,questions:c.questions})),
  ...Object.entries(topics).map(([id,questions])=>({id,questions})),
  ...Object.entries(guide).map(([id,g])=>({id:'item/'+id,questions:[g.title,'Tell me about '+g.title,...g.questions]})),
  ...archive.map((c,i)=>({id:'stage/'+i,questions:[c.title,c.question,'What happens in stage '+i+'?', 'stage '+i,'Explain stage '+['zero','one','two','three','four'][i],...more[i]]}))
]

// Short conversational questions are opt-in per answer. Preserve the set
// of example sentences used for statistical matching and fallback scoring.
for(const [id,exact] of Object.entries(phrases)){
  const topic=bank.find(row=>row.id===id)
  if(topic)topic.exact=exact
  else bank.push({id,questions:[],exact})
}
