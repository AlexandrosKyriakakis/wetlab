// An optional still on one of the three displays has a public subject.
// Carry that subject into typed and spoken questions, never the photograph,
// the playhead, a journal identifier, an essay or a WebKit object.
import {answer} from '../../scripts/study/answers.js'
import {passiveDisplay} from '../scene/journal-card.js'
import {primer} from '../oncology/context.js'
const index=typeof __ROOM_NOTES__==='undefined'?null:__ROOM_NOTES__
export const cardPrompts=['What does this display show?','What can I conclude?','Which source is this from?','How do I return to the journal?']

export function cardSubject(world,s){
  const card=world?.card
  if(!card||passiveDisplay(world,s)!==card)return
  const {station,plate,primer:i}=card
  const entry=station==='terminal',group=plate[0]
  let clip
  if(card.mode==='oncology')clip=i!=null?'primer-'+primer[i].id:plate==='study'&&!entry?'intro-study':'reading-'+card.step
  else if(card.mode==='archive'&&plate==='archive'&&!entry)clip='intro-archive'
  else clip=card.mode+'-'+card.step
  const name=i!=null?'Illustration '+(i+1):/^[ab][0-4]$/.test(plate)?group.toUpperCase()+plate.slice(1):'Exhibit'
  return {station,clip,label:name+' · '+(station==='screen'?'Archive monitor':entry?'Terminal':'Review desk')}
}

function normalize(text){
  return text.trim().toLowerCase().replace(/[?!. ]+$/,'').replace(/['’]s\b/g,' is').replace(/^(?:please |could you |can you )/,'')
}
export function cardReply(context,input,options={},data=index){
  const {card,s,held,review,selected,lesson}=context
  if(!card||!data||held||review||lesson||s?.status!=='idle'||s.id||
     typeof input!=='string'||input.length>420||options.scope)return
  const q=normalize(input)
  if(/^(?:(?:(?:how (?:do|can) i|can i) )?(?:return|get back|go back|back) to (?:my |the )?(?:journal|film|notebook|writing)|resume (?:the |my )?(?:journal|film|writing))$/.test(q)){
    return {body:'Choose Back to journal or press Command E to close this walk. Your writing stays in the journal. If the app was closed, reopen it in Finder.',refs:[],topic:card.clip}
  }
  if(selected||options.hit&&options.hit.id!==card.station)return
  const explicit=/^(?:what (?:am i seeing|are we looking at|am i looking at) on (?:this|the) (?:monitor|display|screen)|what do (?:those|the|these) numbers on (?:this|the) (?:monitor|display|screen) mean|what (?:does|is on) (?:this|that|the) (?:screen|chart|display|monitor)(?: show| mean)?|explain (?:the|this) (?:chart|display|screen|monitor)|what (?:is this|is happening|am i seeing)(?: right now)?)$/
  const source=/^(?:where did the numbers on (?:this|the) (?:monitor|display|screen) come from|which source is this from|what is the source for (?:this|the) (?:screen|display|chart)|where (?:are|do) these (?:numbers|figures|data) (?:come )?from)$/
  if(options.prior&&options.prior!=='card'&&!options.hit&&!explicit.test(q)&&!source.test(q))return
  const query=explicit.test(q)?'What am I seeing?':source.test(q)?'Where did this come from?':input
  const result=answer(data,card.clip,query,options.previous)
  // Player navigation, application controls and uncited help are specific to
  // the journal. Only return passages attached to the public source list.
  if(!result.refs?.length||!result.text)return
  const response={body:result.text,refs:result.refs,topic:result.clip}
  if(result.clip===card.clip)Object.assign(response,{target:card.station,targetTitle:card.label})
  return response
}
export function cardText(clip){
  const row=index?.sections?.find(s=>s.clip===clip)
  if(!row)return null
  return {title:row.title.replace(/^(?:Stage )?[0-4] · /,''),refs:row.refs,look:row.look,why:row.why,limit:row.limit}
}
