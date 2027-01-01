// The visitor's selection is independent of the last thing Iris described.
// Keep only a small, local context for follow-ups. A moving simulation clock
// can change the live answer without changing what the visitor just heard.
import {describe,stepLabels} from '../model.js'
import {guide} from '../guide.js'
import {route} from './tour.js'
import {directionOf} from './sight.js'

export const conversationFocus=({s,selected,product,held,lesson,review,card})=>
  [selected,product,held,lesson?.index,s.id,s.mode,s.depth?.nm].join('/')+(review?'/study/'+review.serial:'')+(card?'/card/'+card.clip:'')

const words=q=>q.toLowerCase().trim().replace(/[,.?! ]+$/,'').replace(/^and[, ]+/,'')
const why=/^why(?: is that| was that| did it do that| is it doing that| does that matter| does it matter| is it here| is it there)?$/
const more=/^(?:tell me more|say more|can you (?:tell me|say) more|explain (?:it|that))(?: about (?:it|that))?$/
const source=/^(?:how (?:do you|do we) know(?: that)?|can you (?:prove that|show me the source)|where did you get that|what is your source|how did you decide that)$/
const objectIntents=['selected','identification','fidelity','usage']

// Use a fresh view for "and on my left?" and "this one". An explicit
// selection still owns "this". A missing hit cannot become another brand.
export function followDirection(q,prior,selected){
  if(!['item','miss'].includes(prior?.kind))return
  const text=words(q)
  if(!selected&&/^(?:(?:what|how) about )?(?:this|that)(?: one)?$/.test(text))return 'view'
  if(!/^(?:and\b|(?:how|what) about\b)/i.test(q))return
  const side=text.replace(/^(?:how|what) about /,'').replace(/^the one /,'')
  if(/^(?:the )?middle$/.test(side))return 'ahead'
  return directionOf('what is '+side,true)
}

const live=['now','why','next','previous','reading','task','trust','rule','waterMath','massMath','chartKey','spectrum','passMeaning','largestChange','inquiry','graphClock']
export function rememberAnswer({s,lesson,selected,product},intent,response,visual,hit,atStop){
  const id=response.target
  if(visual)return id?{kind:'item',id,key:hit?.key}:{kind:'miss'}
  if(atStop&&id)return {kind:'tour',index:lesson.index+Number(intent==='next')}
  const key=response.tip?.startsWith('product-')?response.tip.slice(8):''
  const arm=id==='arm'&&response.refs?.includes('robot-01')
  if(id&&(key||arm||response.targetTitle&&objectIntents.includes(intent))){
    const part=key||(selected===id?product:'')||(arm?'fr3':'')
    const activity=arm&&!key||intent==='usage'||intent?.startsWith('usage/')
    return {kind:'item',id,key:part,activity}
  }
  if(!live.includes(intent)&&!intent?.startsWith('depth'))return
  if(intent==='depthSetup')return
  if(s.status==='idle'||s.status==='canceled')return {kind:'inactive',s:{...s}}
  if(s.status==='completed'&&intent==='now')intent='reading'
  const step=intent==='previous'?Math.max(0,s.step-1):intent==='next'&&!s.depth?Math.min(stepLabels(s).length-1,s.step+1):s.step
  return {kind:'run',s:{...s,step},intent}
}

// Only resolve short references after the normal question matcher accepts
// them. Explicit questions about the live step, room or device pass through.
export function followAnswer(prior,intent,q,selected){
  if(!intent)return
  const text=words(q)
  const reason=why.test(text),detail=more.test(text),origin=source.test(text)
  const simple=intent==='simple'&&!/\b(?:machine|object|device|instrument)\b/.test(text)
  const pronoun=/\b(?:it|its|that)\b/.test(text)
  const object=objectIntents.includes(intent)&&!detail&&(pronoun||!selected)
  const doing=/^(?:what is it doing(?: (?:right )?now)?|is it (?:active|doing anything|working|running)(?: now)?)$/.test(text)
  const unclear={body:'I’m not sure which item you mean. Click it or ask “What am I looking at?”',tip:'products'}
  if(/^(?:what about (?:the other one|over there)|which one is the other one)$/.test(text))return {answer:unclear}
  if(prior?.kind==='inactive'){
    if(origin||intent==='fidelity'&&pronoun)return {intent:'trust',s:prior.s}
    if(reason||detail||simple)return {intent:'reading',s:prior.s}
  }
  if(prior?.kind==='miss'&&(object||doing||reason||detail||simple||origin))return {answer:unclear}
  if(!prior){
    if(!selected&&(pronoun&&object||text==='which one did you mean'))return {answer:unclear}
    if(selected&&(reason||detail))return {intent:'detail',id:selected}
    return
  }
  if(prior.kind==='item'){
    const {id,key}=prior
    if(/^(?:what is (?:to|on) the (?:left|right) of it)$/.test(text))
      return {answer:{body:'I can check the view from where you stand. To ask about a neighboring item, click it or ask “What’s on my left?”'}}
    if(/^(?:where is (?:it|that)|how do i get there|which one did you mean)$/.test(text)){
      const answer={body:'Use the '+guide[id].title+' link to look toward that station, or choose Walk there.',target:id,refs:guide[id].sources}
      return {answer}
    }
    if(id==='arm'&&text==='can it move on its own')return {arm:'now',id,key}
    if(id==='arm'&&(doing||intent==='next'&&pronoun||reason&&prior.activity))
      return {arm:doing?'now':reason?'why':'next',id,key}
    if(!reason&&!detail&&!origin&&!simple&&!object&&!doing)return
    return {id,key,intent:doing?'usage':origin?'fidelity':reason||detail?'detail':intent}
  }
  if(prior.kind==='tour'){
    const [id,,body]=route[prior.index]
    if(object||doing||origin)return {intent:doing?'usage':origin?'fidelity':intent,id}
    if(reason||detail||simple)return {answer:{body:reason?guide[id].why:body,target:id,refs:guide[id].sources}}
  }
  if(prior.kind!=='run')return
  const {s,intent:last}=prior
  if(s.depth&&intent==='depthChoice'&&/\bthat (?:distance|depth)\b/.test(text))
    return {intent:['next','depthNext'].includes(last)?'depthNext':'depthChoice',s}
  if(origin||intent==='fidelity'&&pronoun)return {intent:'trust',s}
  if(intent==='selected'&&/^(?:what is it|what does it do|what is it for)$/.test(text))return {intent:'simple',s}
  if(!reason&&!detail&&!simple)return
  if(['now','next','previous','why'].includes(last)&&!(s.depth&&last==='next')){
    const step=describe(s)
    const body=reason?step.why:simple?step.body:step.body+' '+step.why
    return {answer:{body,target:step.focus,refs:step.source,tip:s.depth?'trace-depth':''}}
  }
  if(simple)return {intent:'simple',s}
  if(s.depth){
    if(last==='depthNext'||last==='next')return {intent:'depthNext',s}
    const explain={depthLatest:'depthChoice',depthChoice:'depthMovement',depthCheck:'depthHalf',depthSource:'depthFormula',depthFormula:'depthSource',trust:'depthFormula',task:'depthHalf'}
    return {intent:explain[last]||(s.depth.next===null?'depthStop':'depthChoice'),s}
  }
  if(last==='inquiry'&&s.mode==='optics')return {intent:'rule',s}
  if(last==='task')return {intent:'simple',s}
  if(s.mode==='archive')return {intent:'review',s}
  return {intent:({optics:'rule',water:'waterMath',density:'massMath'})[s.mode],s}
}
