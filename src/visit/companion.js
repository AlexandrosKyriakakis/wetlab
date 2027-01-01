import {readingPrompt,previousPrompt} from '../reading-phrases.js'
import {conceptReply} from '../oncology/context.js'
import {api} from '../ui/shared.js'
import {reply} from '../ui/guidebook.js'
import {guideQuestion} from '../iris-question.js'
import {archive,defaultRequest} from '../model.js'
import {programme,visitTime} from './program.js'
import {lessonFor} from './lessons.js'
import {pointAt} from './camera.js'

export async function respond(text,{row,elapsed,sim}){
  const question=guideQuestion(text),when=visitTime(elapsed),label=lessonFor(row)
  const point=pointAt(row,elapsed-row.at)
  const make=(body,refs=label.refs)=>({body,refs,when,title:label.title})
  const item=row.mode==='archive'&&row.step>0?archive[row.step-1]:null
  const next=programme[row.index+1]
  const q=question.toLowerCase().replace(/[?.,!]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:wait |so )?(?:please )?(?:(?:can|could|would) you )?(?:please )?(?:tell me )?/,'')
    .replace(/^what['’]s /,'what is ')
  function previousScene(){
    const previous=programme[row.index-1]
    if(!previous)return {...make('This is the first scene. '+label.look+' '+label.why),when:visitTime(row.at)}
    const prior=lessonFor(previous)
    return {body:'The previous view was “'+prior.title+'”. '+prior.look+' '+prior.why,
      title:prior.title,when:visitTime(previous.at),refs:prior.refs}
  }
  if(previousPrompt(q))return previousScene()
  const archiveView=row.mode==='archive'||row.topic==='archive'
  const medicine=/^(?:(?:which|what) (?:drug|medicine) (?:is this|was studied|are we (?:reading|talking|learning) about|did they study|was used in this trial)|what (?:is|was) (?:the|this) (?:name of (?:the|this) (?:drug|medicine)|(?:drug|medicine) called|brand name|generic name))$/.test(q)
  // Unqualified references to the medicine belong to the archive on screen.
  const generic=archiveView&&!/\b(?:key[ -]?note|keytruda|pembro(?:lizumab)?)\b/.test(q)&&/\b(?:drug|medicine|this trial|which antibody|what antibody)\b/.test(q)
  const background=generic?null:conceptReply(text)
  if(background)return make(background.body,background.refs)
  let answer
  try{answer=await api('/api/ask',{question:text})}catch{}
  const intent=answer?.accepted?answer.id:null
  if(/\b(cure|cured|cures|curing|cancer|tumou?rs?|treatment|medical advice)\b/i.test(text))return make('The last reading examines three reports from KEYNOTE-177, a particular study of metastatic colorectal cancer. We can read what those researchers measured in their groups. A group result cannot establish a cure or predict an individual outcome.',['oncology-01','oncology-04'])
  if(answer?.engine==='scope')return make('I can talk about the room and explain the evidence on screen. I can’t plan a real biological experiment or advise on treatment. Try “What can this show?”')
  const retell=()=>make(label.look+' '+label.why)
  if(archiveView&&medicine){
    if(row.topic)return retell()
    if(!row.step)return make(label.title+'. '+label.why)
    const names=lessonFor({clip:'archive-1'})
    return make(names.look,names.refs)
  }
  if(row.topic==='study'&&medicine){
    const names=conceptReply('What is pembrolizumab?')
    return make(names.body,names.refs)
  }
  if(row.topic==='study'&&/^(?:are we on the same medicine|is this the same (?:study|medicine)|what is this)$/.test(q))return retell()
  if(/^(?:how (?:do|can) i (?:replay (?:this|the visit)|watch (?:this|it) again)|can i see it again)$/.test(q))
    return make('When the visit has finished, return to the visit screen. Choose Replay to revisit the tour or Study to open its clinical reading.')
  if(/^(?:what can i (?:do here|ask you)|how can i review my notes)$/.test(q))
    return make('Field notes explain this view and link to its sources. The discovery essays are for the five ivacaftor cards. The clinical reading has its own notebook.')
  if(row.stop==='tubes'&&/^(?:what is|why is it called) a ?(?:2|two)$/.test(q))return retell()
  if(!row.request&&(intent==='task'||/^(?:what did i ask|what was the question|what is the task)$/.test(q)))return retell()
  const local=readingPrompt(question)
  if(row.request&&(local==='source'||/^what was the (?:original )?question$/.test(q))){
    const response=reply(local==='source'?'trust':'task',sim,point,{request:row.request},question)
    return make(response.body,label.refs)
  }
  if(local==='write')return make(label.prompt||label.why+' '+label.limit)
  if(local==='source')return make('Check the references for this view. '+label.limit)
  if(local==='why')return make(label.why)
  if(local==='limit')return make(label.look+' '+label.limit)
  if(local==='now'||local==='numbers'||local==='recap'&&elapsed>=row.speak)return retell()
  if(local==='recap'||intent==='previous'&&!row.request)return previousScene()
  if(/\b(?:essay|what should i write|writing prompt|write about|note down)\b/i.test(text))return make(label.prompt||'Think about which detail comes directly from a source and which one comes from the illustration.')
  if(/\b(?:can.t tell|doesn.t prove|what can this show|cannot show|limitations?|limits?|caveat|uncertain)\b/i.test(text))return make(item?.limit||label.limit)
  if(/\b(?:read the source|what is the source|sources?|where do the numbers|evidence for this)\b/i.test(text)&&!/\b(light|power)\b/i.test(text))return make('Open the references below to check this part. '+label.limit,item?.sources||label.refs)
  if(intent==='why'||/^why\b( is this important| this| now| this step| do that| this stage)?[?.! ]*$/i.test(text))return make(item?.why||label.why)
  if(intent==='next'||/what.{0,3} (happens |comes )?next/i.test(text))return next?make('At '+visitTime(next.at)+' we turn to “'+lessonFor(next).title+'”. '+lessonFor(next).look,lessonFor(next).refs):make('The next subject is KEYNOTE-177. Its clinical reading has a separate notebook.',['oncology-01'])
  if((!intent||intent==='now'||intent==='task')&&!/\b(arm|robot|gripper)\b/i.test(text)&&(/\b(what.*(happening|going on|doing|watching|right now)|current step|now|where are we|what is going on)\b/i.test(text)||intent==='now'))return make((elapsed<row.at+row.move?'We are moving to the next view. ':'')+(item?.finding||label.look)+' '+label.why)
  const job={request:row.request||defaultRequest,status:sim.status,id:sim.id,elapsed:sim.elapsed}
  if(intent){
    const response=reply(intent,sim,point,job,typeof question==='string'?question:text)
    if(response?.body)return make(response.body,response.refs?.length?response.refs:label.refs)
  }
  return make('I couldn’t match that question to a specific object or source. In this view, look for the following detail. '+label.look)
}
