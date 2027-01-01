import {modes,describe,result,archive,frame,opticalChange} from '../model.js'
import {question as depthQuestion,depthDetail} from '../depth.js'
import {cardReply,cardPrompts} from './card-reply.js'
import {inspectionReply} from './inspection-reply.js'
import {guide} from '../guide.js'
import {route as tourRoute} from './tour.js'
import {illustration} from './item-hit.js'
import {equipment,identify,productFor,atStation} from '../products.js'
import {directionOf,sightAnswer} from './sight.js'
import {guideQuestion} from '../iris-question.js'
import {conversationFocus,followDirection,followAnswer,rememberAnswer} from './iris-dialogue.js'
import {visitorHelp} from './iris-help.js'
import {concepts} from '../concepts.js'
import {icon,btn,esc,sources,iris,api,$} from './shared.js'
export {voice} from './voice.js'

const catalogEntry=key=>equipment.find(r=>r.key===key)
// Shared objects can belong to more than one station. Look and Walk must
// stay with the instance the visitor saw, even when the source is shared.
function localEntry(id,key){
  const record=catalogEntry(key)
  return atStation(id,record)||record
}
const evidenceScreen=s=>s.mode==='archive'&&s.status!=='canceled'&&[3,4].includes(s.step)
const chapter=s=>s.mode==='archive'&&s.step?'Stage '+(s.step-1):'Step '+(s.step+1)+' of '+modes[s.mode].times.length
const runLabel=s=>s.depth?'Half the light':modes[s.mode].label
const position=s=>runLabel(s)+' is '+(s.status==='paused'?'paused':s.playing?'running':'finishing')+'. '+chapter(s)+', '+describe(s).title+'.'

// Report the visitor's request separately from the explanation of one step.
function task(s,job){
  if(s.depth)return depthExplanation('task',s,job)
  if(s.status==='idle')return {body:'No request has been submitted. The optical preview asks whether the same piece of glass transmitted the same amount of light years later.',tip:'experiments',refs:['optics-01']}
  const search=job.series?.investigation
  const label={running:'Current',paused:'Paused',completed:'Completed',canceled:'Canceled'}[s.status]
  const question=search?.question||{
    optics:'Did all five readings for the '+s.filter+'% glass filter stay within '+s.limit+'% of their 1974 values in '+s.year+'?',
    water:'After '+s.length+' m through pure water, does more blue light remain than red light?',
    density:'Which 100 mL of pure water has more mass, the one at '+s.densityA?.celsius+' °C or the one at '+s.densityB?.celsius+' °C?',
    archive:modes.archive.subtitle
  }[s.mode]
  const reason=search?.choice||{
    optics:'Comparing each color separately helps reveal a change that one average could hide.',
    water:'This calculation helps explain why deep, clear water can look blue.',
    density:'Holding volume fixed makes the effect of density easier to see. Both masses come from an equation.',
    archive:'The archive compares published studies. No new experiment is performed.'
  }[s.mode]
  return {body:label+' request '+s.id+' · '+modes[s.mode].label+'. '+question+' '+reason,target:'terminal',refs:search?.sources||describe({...s,step:0}).source,tip:search?'decision-'+s.id:'log'}
}

// These boundaries describe only the illustrated replay in scene/arm.js.
function armReply(intent,s,q){
  const answer=body=>({body,target:'arm',refs:['robot-01','optics-02','optics-01']})
  if(s.mode!=='optics')return answer('The arm stays parked throughout '+runLabel(s)+'. Its only animated role is in the optical replay.')
  if(s.status==='idle')return answer('The arm is parked with empty fingers. The optical replay starts when the simulator receives a request.')
  if(s.status==='completed')return answer('The replay is complete. The filter is back on its stand and the arm is parked.')
  if(s.status==='canceled')return answer('The replay was canceled. The animation stopped before the report.')
  const p=s.step+s.progress
  const moments=[
    [.29,'The arm is parked while the request opens.','the arm approaches the filter on the stand.'],
    [1.8,'The arm is approaching the selected filter.','the filter travels to the reader.'],
    [2.68,'The arm is carrying the sealed filter toward the reader.','the filter stays on the reader while the arm moves clear.'],
    [3.52,'The filter is on the reader. The arm is out of the way of the display.','the arm returns to the filter on the reader.'],
    [4.2,'The arm is returning to the filter on the reader.','the filter travels back to the stand.'],
    [4.8,'The arm is carrying the filter back to its stand.','the arm returns to its parked position.'],
    [5.82,'The filter is back on its stand and the arm is parking.','the arm stays parked while the report finishes.'],
    [Infinity,'The filter is on its stand and the arm is parked.','the report finishes without further motion.']
  ]
  const [,action,next]=moments.find(([end])=>p<end)
  if(intent==='next')return answer((s.playing?'Next, ':'If playback resumes, ')+next+' This is an animation.')
  const holding=/\b(?:holding|carrying)\b/i.test(q)
  const hand=p>=1.8&&p<2.68||p>=4.2&&p<4.8?'The fingers hold the carrier for the '+s.filter+'% glass filter. ':'The arm is not carrying the filter at this point. '
  const reason=p<1.8?'The request identifies which piece of glass to compare across years.':
    p<2.68?'Moving the carrier shows which filter the five historical readings describe.':
    p<4.2?'Moving clear lets you see the measurements for each color.':
    'Returning the carrier marks the end of the reading. The report keeps all five comparisons.'
  const why=intent==='why'||/\bwhy\b/i.test(q)
  return answer((s.status==='paused'?'The replay is paused. ':'')+(holding?hand:'')+action+' '+(why?reason+' ':'')+'The motion is animated. The readings come from the historical record.')
}

function activity(s,id,key){
  const item=localEntry(id,key)||productFor(id)
  if(!item)return identify()
  const target=item.place,refs=item.refs,tip='product-'+item.key
  if(target==='arm')return armReply('now',s,'')
  if(s.status==='idle')return {body:'No run is active. '+(item===productFor(target)?guide[target].what:item.match),target,refs,tip}
  if(s.status==='canceled'||s.status==='completed')return {body:'The run has ended. '+item.limit,target,refs,tip}
  const description={
    ipad:'The wall tablet mirrors the current request and its progress.',
    imac:'The review computer presents the same run in more detail.',
    dr6000:'The Hach instrument stays idle. The neighboring tablet illustrates a separate water calculation.',
    chart:s.mode==='water'&&'The tablet shows the light remaining in a calculation based on published data.',
    g5:s.mode==='optics'&&'The reader is part of the animation. No new measurement is taken.',
    console:s.mode==='optics'&&'The replay screen displays the historical NIST record.',
    holder:s.mode==='optics'&&'The glass filter is the object being compared across years.',
    px224:s.mode==='density'&&'The balance displays calculated masses. It is not weighing anything.',
    graduate:s.mode==='density'&&'The cylinder illustrates the equal volume used in the two cases.',
    p2425h:evidenceScreen(s)&&'The screen shows evidence from a published study.'
  }[item.key]
  const role=description||'The '+item.part.toLowerCase()+' is a visual reference. It supplies no measurements to this run.'
  return {body:role+' '+position(s),target,refs,tip}
}

// Answers about Half the light read only the saved question and the
// visible trace. As the interval closes the last trial can be the LOWER
// endpoint. The answer is the first passing distance, not the last trial.
const metres=m=>m.toFixed(1)+' m'
const halfRule='Half means 50% of the starting light. It gives us the same reference point for every color. The model checks steps of 0.1 m, so a step can land just below half. It compares the full value before rounding the display.'
const stoppingRule='If more than half remains at 5.0 m, the answer lies outside this range. Otherwise the search stops when the two distances on either side of the target are only 0.1 m apart.'
const farEnd='The search starts at 5.0 m, the longest path in this model. A shorter path always leaves more light, so one calculation can rule out the entire range.'
function depthFinding(d){
  if(d.status==='outside')return 'At '+d.nm+' nm, '+d.trace[0].percent.toFixed(2)+'% remains at 5.0 m. Every shorter path leaves even more light. The halfway point is beyond this search.'
  if(d.status!=='found')return depthDetail(d)
  const value=length=>d.trace.find(row=>row.length===length).percent.toFixed(2)+'%'
  return 'At '+d.nm+' nm, '+metres(d.hi)+' is the first 0.1 m step with half or less left. The model gives '+value(d.hi)+' there and '+value(d.lo)+' at '+metres(d.lo)+'.'
}
function depthStop(d){
  if(d.next!==null)return stoppingRule
  return depthFinding(d)+(d.status==='found'?' Only 0.1 m separates these two distances. There is no step between them left to check.':'')
}
function depthChoice(d){
  if(d.status==='found')return depthStop(d)
  const before=d.trace.at(-2),last=d.trace.at(-1)
  if(!before)return farEnd+(last?' '+depthDetail(d):'')
  const middle=((before.lo+before.hi)/2).toFixed(2)
  const choice='The halfway point lies between '+metres(before.lo)+' and '+metres(before.hi)+'. Checking near the middle rules out about half the possibilities. The midpoint is '+middle+' m. '
  const grid=Number(middle)===last.length?'That distance is already on the 0.1 m grid. ':'Rounding down to a tenth gave '+metres(last.length)+'. '
  return choice+grid+'At '+metres(last.length)+', '+last.percent.toFixed(2)+'% remains.'
}
function depthNext(d,s){
  if(s.status==='completed')return 'The report is saved. You can review each choice in the search or try another wavelength.'
  if(!d.trace.length)return (s.step===0?'The model looks up the absorption rate for '+d.nm+' nm. ':'')+farEnd
  if(d.next!==null){
    const midpoint=((d.lo+d.hi)/2).toFixed(2)
    const grid=Number(midpoint)===d.next?'That is already a multiple of 0.1 m.':'Rounding down to the nearest tenth gives '+metres(d.next)+'.'
    return 'The next distance is '+metres(d.next)+'. The answer lies between '+metres(d.lo)+' and '+metres(d.hi)+'. Their midpoint is '+midpoint+' m. '+grid
  }
  if(s.step===5)return 'This is the last step. The report keeps the distances in the order the model checked them.'
  return 'No more distances are needed. '+(s.step<4?'A separate equation check comes next, followed by the report.':'Next the report will save the answer and each choice that led to it.')
}
function depthExplanation(intent,s,job,q,step){
  const d=s.status==='completed'?job?.result?.depth||s.depth:s.depth
  if(!d){
    if(intent==='depthTrace'&&/\b(?:dots|points|numbers)\b/i.test(q))return reply('spectrum',s,'',job,'chart')
    if(intent==='depthSource'||intent==='depthFormula')return reply('waterMath',s,'',job)
  }
  if(intent==='depthSetup'||!d&&intent?.startsWith('depth')){
    const intro=intent!=='depthSetup'&&s.mode==='water'?'The ordinary water calculation uses a fixed path of '+s.length+' m. ':''
    return {body:intro+'In Half the light, choose a wavelength. The model finds the first tenth of a metre where half or less of the light remains in pure water, up to 5.0 m. Opening the form leaves the run unchanged.',tip:'depth',refs:['water-01']}
  }
  if(!d)return
  const link=s.status==='idle'||s.status==='canceled'?'depth':'trace-depth'
  const message=(body,target='water')=>({body,target,tip:link,refs:['water-01']})
  if(intent==='reading'&&/\bexact\b/i.test(q))intent='depthCheck'
  const done=d.next===null
  const last=d.trace.at(-1)
  const prefix=s.status==='paused'?'The search is paused. ':''
  if(intent==='task'){
    const label=s.status==='idle'?'Preview':s.status==='canceled'?'Canceled request':s.status==='completed'?'Completed request':'Request'
    return message(label+(s.id?' '+s.id:'')+'. '+depthQuestion(d.nm)+' The request specifies the wavelength. Each calculation helps choose the next distance.','terminal')
  }
  if(intent==='spectrum'&&/\b(?:nm|nanometre|nanometer|what is a wavelength)\b/i.test(q))
    return message('A nanometre, written nm, is one billionth of a metre. Wavelength is the spacing between successive peaks of a light wave. This search holds the wavelength at '+d.nm+' nm and varies the distance through water in metres.')
  if(intent==='depthMovement')return message('If more than half the light gets through, the next distance needs to be longer. If half or less gets through, a shorter distance might qualify. Each choice narrows the gap.'+(d.next===null?' '+depthStop(d):''))
  if(intent==='depthHalf'||intent==='passMeaning'||intent==='rule'&&!/\b(?:glass|filter|1974|relative)\b/i.test(q))
    return message((intent==='passMeaning'?'This search has no pass or fail score. ':'')+halfRule)
  if(intent==='depthCompare'||intent==='autonomous'&&!/\b(?:device|robot|hardware|instrument|stage)\b/i.test(q))
    return message('In the ordinary water calculation, you choose one distance and see 61 colors. Here you choose one wavelength, '+d.nm+' nm. The software uses each result to choose the next distance or stop. No physical device receives a command.')
  if(intent==='trust'&&/\bhow (?:is|was) (?:it|this|that) calculated\b/i.test(q))intent='depthFormula'
  if(intent==='depthSource'||intent==='trust'&&!/\b(?:room|place|building|lab|all|glass|nist)\b/i.test(q))
    return message('Pope and Fry measured how strongly pure water absorbs light. NASA reproduces their table. At '+d.nm+' nm the absorption coefficient is '+d.perMetre+' per metre. Every percentage in this search comes from a calculation.')
  if(intent==='depthFormula'||intent==='waterMath'&&!/\b(?:blue|red|colo[u]?rs?)\b/i.test(q))
    return message('Each extra metre absorbs the same fraction of the light still present. The percentage left is 100 × exp(−k × L). Here k is '+d.perMetre+' per metre at '+d.nm+' nm, and L is the distance in metres. Only absorption is modeled.')
  if(!['depthRange','depthChoice','depthLatest','depthStop','depthNext','depthCheck','depthTrace','depthMeaning','depthProgress','now','why','next','reading','graphClock','chartKey','spectrum'].includes(intent))return
  if(s.status==='canceled')return message('The search was canceled before it saved a final report. You can start another search.')
  if(s.status==='idle')return message('The search has not started yet. '+depthQuestion(d.nm))
  switch(intent){
    case 'depthRange':return message(farEnd)
    case 'depthStop':return message(depthStop(d))
    case 'depthLatest':{
      const latest=last?'The most recent calculation left '+last.percent.toFixed(2)+'% at '+metres(last.length)+'.':'No distance has been checked yet. '+farEnd
      const answer=d.status==='found'&&d.hi!==last.length?' The answer is '+metres(d.hi)+' because that is the first point with 50% or less left.':''
      return message(prefix+latest+answer)
    }
    case 'depthChoice':return message(prefix+depthChoice(d))
    case 'depthNext':
    case 'next':{
      const clock=s.status!=='completed'&&/\b(?:time|long(?:er)?|seconds|left)\b/i.test(q)?' About '+Math.ceil(s.total-s.elapsed)+' simulated seconds remain.':''
      return message(prefix+depthNext(d,s)+clock)
    }
    case 'depthCheck':{
      if(!done)return message('The equation check follows the search. It asks where exactly 50% remains, allowing any distance between the tenths. '+depthNext(d,s))
      const outside=d.status==='outside'
      return message('Dividing the natural log of two by the absorption coefficient gives about '+d.continuous.toFixed(3)+' m for exactly 50% remaining. '+(outside?'That is an extrapolation beyond 5.0 m. No distance there was tested.':'The search reports whole tenths, so its first qualifying distance is '+metres(d.hi)+'.'))
    }
    case 'depthTrace':
      if(/\b(?:dots|points|numbers)\b/i.test(q))return message('Each check pairs a distance in metres with the percentage of light left at '+d.nm+' nm. '+depthDetail(d))
      return message((last?'The model has checked '+d.trace.length+(d.trace.length===1?' distance. ':' distances. '):'There are no calculated points yet. ')+depthDetail(d))
    case 'graphClock':return message(prefix+(done?'The search stopped because the answer is known. '+depthFinding(d):depthNext(d,s)))
    case 'chartKey':
    case 'spectrum':
      if(/\b(?:glass|filter|nist|five)\b/i.test(q))return
      return message('Follow '+d.nm+' nm through the search. Each point pairs a distance with the percentage of light left. The target is 50% or less. '+depthDetail(d))
    case 'depthMeaning':
    case 'reading':
      return message(prefix+(done?depthFinding(d):last?'The search is still open. '+depthDetail(d):'There is no calculated percentage yet. '+depthDetail(d)))
    case 'depthProgress':
    case 'now':
      if(s.status==='completed')return message('Half the light is complete. '+depthFinding(d))
      return message(position(s)+' '+step.body+(/\bwhy\b/i.test(q)?' '+step.why:'')+(/\b(?:far along|progress|elapsed|time)\b/i.test(q)?' The clock shows '+Math.floor(s.elapsed)+' of '+s.total+' simulated seconds.':''),step.focus)
    case 'why':
      if(s.status==='paused'&&/\bstop(?:ped)?\b/i.test(q))return message(prefix+depthDetail(d))
      if(/\bstop(?:ped)?\b/i.test(q))return message(depthStop(d))
      return message(step.why,step.focus)
  }
}

export function reply(intent,s,selected,job,q='',key=''){
  const step=describe(s)
  if(Object.hasOwn(visitorHelp,intent))return {...visitorHelp[intent]}
  const note=illustration(selected,key)
  if(note&&['selected','detail','simple','identification','fidelity','usage'].includes(intent))
    return {body:note.match.replace(/^This is the (windows|ring binders)\b/,'These are the $1')+' '+note.limit,target:selected,targetTitle:note.part,refs:note.refs}
  const arm=/\b(?:arm|robot|robotic|gripper|cassette)\b/i.test(q)
  if(arm&&(['why','now','next'].includes(intent)||intent==='item/arm'&&/\b(?:holding|carrying)\b/i.test(q)))return armReply(intent,s,q)
  if(intent?.startsWith('usage/'))return activity(s,'',intent.slice(6))
  if(intent==='now'&&selected&&/\blooking at\b/i.test(q))intent='selected'
  if(s.depth||job?.result?.depth||intent?.startsWith('depth')){
    const response=depthExplanation(intent,s,job,q,step)
    if(response)return response
  }
  let target=step.focus,refs=step.source,body='',tip=''
  if(intent?.startsWith('choices/')){
    const options=intent.split('/').slice(1).map(catalogEntry).filter(Boolean)
    const place=selected||(s.status==='idle'?'':step.focus)
    const record=options.find(r=>r.key===key)||options.find(r=>r.place===place)
    if(!record){
      const names=new Intl.ListFormat('en',{type:'disjunction'}).format(options.map(r=>r.part.toLowerCase()))
      return {body:'Several designs fit that description. Select the '+names+' and ask again.',tip:'products',refs:options.map(r=>r.refs[0])}
    }
    intent='product/'+record.key
  }
  if(intent?.startsWith('maker/')){
    const maker=catalogEntry(intent.slice(6))?.maker
    const records=equipment.filter(r=>r.maker===maker)
    if(!records.length)return identify()
    const parts=new Intl.ListFormat('en').format(records.map(r=>r.part.toLowerCase()))
    return {body:'We used '+maker+' design references for the '+parts+'. The public plan cannot confirm which brands were installed.',tip:'products',refs:[...new Set(records.map(r=>r.refs[0]))]}
  }
  if(intent==='tablets'){
    const r=catalogEntry(selected==='water'||!selected&&s.mode==='water'?'chart':'ipad')
    return {body:'Both tablets are modeled on the Apple iPad A16. The wall tablet mirrors the request. The one beside the Hach instrument shows the calculated water spectrum. Moneta added both screens and their mounts.',target:r.place,refs:['office-04','office-10','water-12'],tip:'product-'+r.key}
  }
  if(intent==='installed')return {body:'The campus plan confirms the layout of ScaleLab 6. Photos of the neighboring suite informed the finishes. The equipment register names real designs we used as references. The public plan cannot confirm which models are installed there. The replay, charts and office arrangement are illustrations.',tip:'products',refs:['rooms-14','rooms-01','rooms-03','rooms-05']}
  if(intent==='register')return {body:'The register covers '+equipment.length+' products and design references. Examples include the Franka arm, a Thermo Scientific reader, a Hach exterior and two Nikon microscopes. The public plan does not inventory every instrument. A manufacturer’s reputation alone cannot establish the best fit for a particular study.',tip:'products',refs:['rooms-14','robot-01','optics-05','water-06','instruments-12']}
  if(intent?.startsWith('product/')||intent==='identification'||intent==='fidelity'){
    const named=intent.startsWith('product/')
    const r=named?localEntry(selected,intent.slice(8)):localEntry(selected,key)||productFor(selected||(s.status==='idle'?'':step.focus))
    if(intent==='fidelity'&&!r)return {body:'The room is an estimate based on the ScaleLab 6 floor drawing and 600 ft² listing. Models use different evidence, from Franka’s public exterior meshes to dimensions and reference photographs. Lighting, finishes and moving displays are interpretations. The register shows what was checked on each object.',tip:'products',refs:['rooms-14','rooms-01','robot-01']}
    const activeScreen=r?.key==='p2425h'&&evidenceScreen(s)
    const record=activeScreen?{...r,limit:'The screen currently shows published evidence. Its position on the stand is illustrative.'}:r
    const answer=identify(record,intent==='fidelity'||/\b(?:accurate|reality|scale|exact|modelled|modeled|realistic)\b/i.test(q))
    if(record&&/\b(?:real|simulated)\b/i.test(q))answer.body='This is a virtual exhibit. '+answer.body
    return answer
  }
  if(intent?.startsWith('concept/')){
    const c=concepts.find(a=>a.id===intent.slice(8))
    if(c)return {body:c.body,target:c.target,refs:c.refs,tip:'glossary'}
  }
  if(intent?.startsWith('stage/')){
    const c=archive[Number(intent.slice(6))]
    target=null
    return {body:c.finding+' '+c.why+' '+c.limit,refs:c.sources,tip:'archive'}
  }
  if(intent?.startsWith('item/')||intent==='selected'||intent==='detail'||intent==='simple'&&selected){
    const id=intent.startsWith('item/')?intent.slice(5):selected||(s.status==='idle'?'room':step.focus)
    const g=guide[id]
    if(!g)return identify()
    const record=atStation(id,catalogEntry(key)),main=productFor(id)
    const item=!intent.startsWith('item/')&&record?.place===id?record:main
    if(intent==='simple'&&item!==main)return {body:item.match,target:id,tip:'product-'+item.key,refs:item.refs}
    if(item!==main||/\b(?:brand|manufacturer|make and model|how big|dimensions)\b/i.test(q))return identify(item)
    if(id==='screen'&&evidenceScreen(s)){
      return {body:'The evidence display is showing '+chapter(s)+' of the published review. '+step.title+'. '+(intent==='detail'?step.why:step.limit)+' No live camera feed is involved.',target:id,targetTitle:'Evidence display',refs:step.source,tip:'product-p2425h'}
    }
    const more=intent==='detail'||/^why\b/i.test(q)
    const actual=/\b(?:actually|real|live|right now|running|this run|did .*measure)\b/i.test(q)
    const text=intent==='simple'?g.what:more?g.why+' '+g.detail:actual?g.what+' '+g.detail:g.what+' '+g.why+' '+g.scale
    return {tip:item?'product-'+item.key:'',body:text,target:id,refs:g.sources}
  }
  switch(intent){
    case 'simple':
      if(s.depth)return {body:'Choose one color of light. The computer looks for the shortest path through pure water that leaves half the light or less, checking distances in tenths of a metre.',target:'water',tip:['idle','canceled'].includes(s.status)?'depth':'trace-depth',refs:['water-01']}
      if(s.status==='idle')return {body:'This is a virtual lab. Start a run to watch it answer a question, or click an object to learn what it does.',tip:'experiments'}
      body={
        optics:'We compare old records to see whether light passed through the same piece of glass differently over time. The robot illustrates the story.',
        water:'The computer works out how much of each color of light would pass through water. The numbers come from a published study.',
        density:'Imagine two equal amounts of water at different temperatures. We calculate how much each would weigh. The balance shows that calculation.',
        archive:'We are reading what different studies found. Each stage asks a different question about the evidence. Nothing new is being tested.'
      }[s.mode]
      break
    case 'task':return task(s,job)
    case 'review':{
      const current=s.mode==='archive'&&s.status!=='canceled'&&s.step?' You are at '+chapter(s)+', '+step.title+'.':''
      return {body:'An evidence review asks what published studies can tell us. This archive groups separate papers into five stages. We are reading their findings. No study is repeated here.'+current,refs:result({mode:'archive'}).sources,tip:'archive'}
    }
    case 'previous':{
      if(s.status==='idle')return {body:'There is no run yet. Start an activity to see the first step.',tip:'experiments'}
      if(!s.step)return {body:'This is the first step. '+step.body,target,refs}
      const prior={...s,step:s.step-1}
      const last=describe(prior)
      return {body:chapter(prior)+', '+last.title+'. '+last.body,target:last.focus,refs:last.source,tip:'log'}
    }
    case 'passMeaning':
      if(s.mode!=='optics')return {body:'The pass or fail comparison belongs to the optical replay. '+task(s,job).body,refs}
      return {body:'A pass means every color stayed within the '+s.limit+'% limit for relative change since 1974. If one color exceeds the limit, the comparison fails. This teaching rule cannot certify an instrument.',target:'reader',refs:['optics-01']}
    case 'usage':return activity(s,selected||(s.status==='idle'?'':step.focus),key)
    case 'inquiry':{
      const inv=job.series?.investigation
      if(inv)return {body:inv.conclusion+' '+inv.choice+' The search checks 18 years against 1974. The replay shows existing observations.',refs:inv.sources,tip:'decision-'+job.id}
      if(s.mode==='optics'&&!/\b(?:search|cross|crossing|first|outside)\b/i.test(q)){
        const year=q.match(/\b19\d\d\b/)?.[0]
        const choice=s.status==='idle'?'The preview uses '+s.year+'.':s.year+' is the comparison year in this request.'
        const context=year&&Number(year)!==s.year?' The active comparison does not use '+year+'.':''
        return {body:choice+context+' The first record, from 1974, is the baseline. This comparison uses the requested year directly. A separate history search can find the first year outside the limit.',target:'reader',refs:['optics-01'],tip:'investigate'}
      }
      return {body:'I can search the filter records from 1975 through 1992. Choose a filter and a teaching limit. The simulation will select the first year outside and the year before it, or the largest change if everything stayed inside.',tip:'investigate',refs:['optics-01']}
    }
    case 'now':{
      if(s.status==='idle')return {body:'The virtual lab is waiting for your first request. Start the optical bench to watch the arm move a sealed filter. I’ll explain how five historical readings become a result.',target:'arm',tip:'experiments'}
      if(s.status==='canceled')return reply('reading',s,selected,job)
      if(s.status==='completed'){
        const answer=reply('reading',s,selected,job)
        const question=job.result?.question||result(job.request).question
        return {...answer,body:modes[s.mode].label+' is complete. '+(question?question+' ':'')+answer.body}
      }
      body=position(s)+' '+step.body
      if(['water','optics'].includes(s.mode)&&s.step===3)body+=' Right now, '+s.percent.toFixed(2)+'% at '+s.wave+' nm is on display.'
      if(/\b(?:far along|progress|elapsed|time)\b/i.test(q))body+=' The clock shows '+Math.floor(s.elapsed)+' of '+s.total+' simulated seconds.'
      if(/\bwhy\b/i.test(q))body+=' '+step.why
      break
    }
    case 'why':
      if(s.status==='idle')return selected?reply('detail',s,selected,job,q,key):task(s,job)
      if(s.status==='canceled')return reply('reading',s,selected,job)
      if(s.status==='paused'&&/\bstop(?:ped)?\b/i.test(q))return {body:'The replay clock is paused at '+chapter(s)+'. The current view stays in place. '+step.body,target,refs}
      body=step.why;break
    case 'next':
      if(s.status==='idle')return {body:'Choose the question you want to explore. For a first visit try the optical bench. It shows how a request turns into a set of readings and a comparison.',tip:'experiments'}
      if(s.step===5&&job.series?.upcoming?.length&&s.status!=='canceled'){
        const [request]=job.series.upcoming
        const title=modes[request.mode].label
        const next=describe(frame({request,elapsed:0,status:'idle'}))
        return {body:'This report is followed by '+title+', number '+(job.series.position+1)+' of '+job.series.total+' in the playlist. '+next.body,target:next.focus,refs:next.source}
      }
      if(s.status==='canceled'||s.status==='completed')return {body:'That is the end of the sequence. Use the run log to inspect the request, compare results, or start a fresh run.',tip:'log'}
      const remaining='About '+Math.ceil(s.total-s.elapsed)+' simulated seconds remain.'+(s.status==='paused'?' The clock is paused.':'')
      if(s.step===5)return {body:'This is the last step. '+remaining,target,refs}
      const n=describe({...s,step:s.step+1})
      return {body:n.title+'. '+n.body+' '+remaining,target:n.focus,refs:n.source}
    case 'reading':
      if(s.status==='idle')return {body:'There is no run yet. Start an activity and ask me again when the reading appears.',tip:'experiments'}
      if(s.status==='canceled')return {body:'This run was canceled, so it has no final result. You can still inspect its event history.',tip:'log'}
      if(s.mode!=='optics'&&/\b(?:pass|fail)(?:es|ed)?\b/i.test(q)){
        const explanation={water:'We compare blue and red light.',density:'We compare two calculated masses.',archive:'We review separate published findings.'}[s.mode]
        return {body:'This activity has no pass or fail score. '+explanation+' '+step.body,target,refs}
      }
      if(s.mode==='archive'&&s.status==='completed'){
        const summary=job.result||result(job.request)
        return {body:summary.notice,refs:summary.sources,tip:'report'}
      }
      if(s.mode==='archive')return {body:step.body+' '+(step.limit||'This is a review of published findings.'),refs:step.source}
      if(s.mode==='density'&&s.step<4)return {body:step.body+' '+step.why,target,refs}
      if(s.step<3)return {body:'The reading has not started yet. '+step.body,target,refs}
      if(s.step===3)return {body:`At ${s.wave} nanometres, ${s.percent.toFixed(2)}% of the light remains. ${s.mode==='water'?'This is calculated from a published absorption coefficient.':'That is the archived '+s.year+' value.'}${s.playing?' The display keeps advancing as we talk.':''}`,target,refs}
      const report=job.result||result(job.request)
      body=(/\b(?:results?|outcome|conclusion)\b/i.test(q)&&report.question?report.question+' ':'')+verdict(report)
      tip=s.status==='completed'?'report':''
      break
    case 'intro':
      return {body:'I’m Iris, the local guide to this simulation. Start a run or click an object. Drag to look, use W A S D to move and scroll to zoom. C crouches, X crawls and M opens the plan. Ask me about a brand, the current step, why it matters or where the numbers came from.',tip:'help'}
    case 'largestChange':{
      if(s.mode!=='optics')return {body:'The comparison of changes by color belongs to the glass replay. '+task(s,job).body,refs}
      if(s.status==='idle'||s.status==='canceled')return reply('reading',s,selected,job)
      if(s.step<4)return {body:'The comparison comes after all five colors have appeared. The replay will compare each one with its own 1974 value.',target:'reader',refs:['optics-01']}
      const r=job.result||result(job.request)
      const biggest=Math.abs(r.largest.relativePercent)
      const ties=r.readings.filter(row=>Math.abs(row.relativePercent)===biggest)
      const wavelengths=new Intl.ListFormat('en').format(ties.map(row=>String(row.nm)))
      const change=opticalChange(biggest,s.limit).replace(/^\+/,'')
      return {body:'The largest relative change was '+change+'% at '+wavelengths+' nanometres. We compare the size of each change from 1974, whether it rose or fell.',target:'reader',refs:['optics-01']}
    }
    case 'graphClock':{
      if(s.status==='paused')return {body:'The simulation is paused at '+chapter(s)+'. Press Space outside a text field to resume.',target,refs}
      if(s.status!=='running')return reply('now',s,selected,job)
      if(s.mode!=='optics'&&s.mode!=='water')return reply('spectrum',s,selected,job,'graph')
      const when=s.step<3?'The readings appear in step 4.':s.step===3?'The readings are advancing in step 4.':'The readings have finished. The chart stays in place for comparison.'
      return {body:when+' '+position(s),target,refs}
    }
    case 'chartKey':
      if(s.mode==='optics')return {body:'The five colors mark different wavelengths, labeled in nanometres. A transmission percentage tells you how much light passed through the glass. The relative change column compares that reading with the same color in 1974.',target:'reader',refs:['optics-01']}
      return reply('spectrum',s,selected,job,'chart')
    case 'spectrum':
      if(/\b(?:graph|chart|plot|axes|axis)\b/i.test(q)&&!/\b(?:glass|nist|filter|transmittance|spectrum|optical|wavelength)\b/i.test(q)){
        if(s.mode==='density')return {body:'The two cases compare calculated masses in grams. Each represents 100 mL of water. A is at '+s.densityA.celsius+' °C and B is at '+s.densityB.celsius+' °C. With equal volumes, the denser case weighs more.',target:'balance',refs:step.source}
        if(s.mode==='archive')return {body:chapter(s)+', '+step.title+'. The display summarizes published evidence. '+(step.limit||step.why),target,refs:step.source}
      }
      if(s.mode==='water'&&!/\b(?:glass|nist|five)\b/i.test(q)){
        return {body:'The horizontal axis shows the wavelength, or color, of the light in nanometres. The vertical axis shows the percentage left after '+s.length+' m through water. The line uses 61 published absorption coefficients. A lower point means the water absorbed more of that color.',target:'water',refs:['water-01','water-02']}
      }
      body='Transmittance tells you how much light gets through. A reading of 10% means one tenth of the incoming light reached the other side. The wavelength in nanometres (nm) identifies the light’s color. On this display, each NIST reading represents a different color.'
      refs=['optics-01'];target='reader';break
    case 'rule':
      body='Compare each reading with the 1974 value for the same filter and wavelength. Divide the change by the old value and multiply by 100. In the 10% filter record at 635 nm, 10.00% grew to 10.06% by 1992. That is +0.06 percentage points and +0.60% relative change. You choose the teaching limit.'
      refs=['optics-01'];target='reader';break
    case 'massMath':{
      const info=s.mode==='density'&&s.step>=2?' '+(s.step<=3?step.body:verdict(result(job.request))):''
      return {body:'Density means mass per unit of volume. A 100 millilitre volume of air-free water has the most mass close to 4 degrees Celsius. Case A and case B use the same volume at two chosen temperatures. The balance shows calculated water mass only.'+info,target:'balance',refs:['water-04','instruments-01'],tip:'density'}
    }
    case 'waterMath':
      body='Pure water absorbs red more strongly than blue. At each wavelength the model calculates 100 × exp(−a × L). Here a is the measured absorption per metre and L is the distance in metres. Only absorption is represented, so it leaves out scattering and reflections.'
      target='water';refs=['water-01','water-02'];break
    case 'stages':
      return {body:'Your Stage 0 is molecule identity and sourcing. Stage 1 asks about the target and ADME, how the body absorbs, distributes, changes and clears it. Stages 2 and 3 look at flat cell layers and 3D tissue models. Stage 4 reviews an external animal study. The archive compares published evidence for ivacaftor. These are your project labels, distinct from clinical phases.',refs:archive.flatMap(c=>c.sources),tip:'archive'}
    case 'trust':
      if(s.status!=='idle'&&!/\b(?:room|place|building|lab|all)\b/i.test(q)){
        const origin={
          optics:'NIST published the original glass measurements in 1994. This replay compares the '+s.year+' measurements with 1974. The arm is animated and the reader takes no new measurements.',
          water:'Pope and Fry measured how strongly water absorbs each color. Here the tablet calculates how much light remains after '+s.length+' m from those published numbers. The Hach instrument is idle.',
          density:'Both masses are predictions for 100 mL of air-free water, calculated with a published NIST equation. The virtual balance has no physical sample.',
          archive:'The archive groups findings from separate publications. These are historical studies. The simulation does not repeat the studies or dispatch any work.'
        }[s.mode]
        return {body:origin,target,refs:s.mode==='archive'?result(job.request).sources:step.source}
      }
      return {body:'This is a simulation based on a real place. We estimated room dimensions from the ScaleLab 6 plan and its advertised 600 ft². Photos of ScaleLab 5 informed the finishes. The office, equipment choices and motion are illustrative. The US National Institute of Standards and Technology (NIST) published the glass readings in 1994. The water spectrum and mass are calculations. No new sample is being measured.',refs:['rooms-14','rooms-01','rooms-03','optics-01','water-01','water-04']}
    case 'api':
      return {body:'An API is a way for programs to exchange requests and results. Here POST /evaluate starts a local simulation. It returns an ID you can use to follow the run. The server keeps inputs, playback events and the final record in a database on this computer. Open the experiments panel for a working example.',target:'terminal',tip:'experiments'}
    case 'autonomous':
      return {body:'After one request the local simulation advances to a report even if the browser closes, while its server is running. It cannot drive a physical device. In your Stage 4 concept an external research partner and human oversight matter. Here you read a prior study with its own approval. Nothing is dispatched.',refs:['evidence-06'],tip:'archive'}
    default:return {body:'I can explain this room, the current step, its data and the published case. Try “Why this step?”, “Where did the data come from?” or the name of an object.',tip:'log'}
  }
  return {body,target,refs,tip}
}
export function verdict(r){
  if(r.depth)return depthFinding(r.depth)
  if(r.volumeML){
    if(r.deltaGrams===0)return 'No. The two cases have equal mass, '+r.readings[0].grams.toFixed(4)+' g each. This calculation holds the water volume fixed.'
    if(r.readings[0].grams.toFixed(4)===r.readings[1].grams.toFixed(4))return (r.answer?'Yes. Case B':'No. Case A')+' is heavier by '+(1000*Math.abs(r.deltaGrams)).toFixed(4)+' milligrams before rounding. Both masses look identical at the displayed precision. This is a model difference, not a measured one.'
    return (r.answer?'Yes. Case B has ':'No. Case A has ')+Math.abs(r.deltaGrams).toFixed(4)+' g more mass than '+(r.answer?'A.':'B.')+' Both represent 100 mL of air-free water. The denser case has more mass.'
  }
  if(r.readings && 'limit' in r){
    const l=r.largest
    return `${r.answer?'Yes. All five relative changes fall within':'No. At least one relative change falls outside'} the ${r.limit}% comparison limit. The largest relative change was ${opticalChange(l.relativePercent,r.limit)}% at ${l.nm} nm. This classroom comparison cannot certify an instrument.`
  }
  if(r.readings)return `Yes. ${r.readings[10].percent.toFixed(2)}% of blue light and ${r.readings[50].percent.toFixed(2)}% of red light remain after ${r.length} m in the absorption model.`
  return r.notice
}
function pointsAtView(q){
  const words=q.toLowerCase().replace(/[?!. ]+$/,'')
  return /^(?:what does (?:this|that)(?: (?:machine|device|object|instrument|thing))? do|what is (?:this|that) (?:machine|device|instrument|thing|object)(?: for)?)$/.test(words)
    ||['tell me about what i am looking at','what is that','what is that for','what is this for'].includes(words)
}

async function captureView(sight,direction){
  if(!direction)return null
  try{return await sight(direction)}catch{return null}
}

// Generic "now / why / next" questions follow the visible tour. An
// explicit machine or run question still goes to its own live explanation.
export function lessonReply(intent,lesson,selected,question){
  if(!lesson||!Number.isInteger(lesson.index)||!['now','why','next'].includes(intent))return
  const stop=tourRoute[lesson.index]
  if(!stop||stop[0]!==selected||/\b(arm|robot|gripper|cassette|job|request|replay|run|measuring|doing|looking at)\b/i.test(question))return
  const [id,,body]=stop
  const counter='Stop '+(lesson.index+1)+' of '+tourRoute.length
  const answer=(msg,target=id)=>({body:msg,target,refs:guide[target].sources})
  if(intent==='why')return answer(counter+'. '+guide[id].why)
  if(intent==='now')return answer(counter+'. '+(lesson.walking?'We are walking to the next viewpoint. ':'')+body)
  const next=tourRoute[lesson.index+1]
  if(!next)return answer('This is the last stop. Choose Glass replay for a 52-second example, or Evidence 0–4 to review published findings.')
  return answer('At the next stop, look for the '+guide[next[0]].title.toLowerCase().replace(/^the /,'')+'. '+next[2].split('. ')[0]+'.',next[0])
}

export function companion(context,say,refresh){
  let history=[],recent=null,earlier=null,busy=false,revision=0
  function line(a){
    if(a.q)return `<div class="ask-q">${esc(a.q)}</div>`
    const action=a.tip?.startsWith('product-')?'Equipment record':a.tip==='products'?'Equipment register':a.tip?.startsWith('decision-')?'See year search':{investigate:'Search filter history',log:'Run log',experiments:'Experiments',archive:'View case',report:'View result',help:'Controls',glossary:'Glossary',density:'Mass experiment',depth:'Half the light','trace-depth':'See the search'}[a.tip]
    return `<article class="answer"><small>${iris} Iris  <em>${esc(a.note||'LAB GUIDE')}</em> ${say.supported?btn('read-'+a.key,'Volume2','Read answer','',14):''}</small><p>${esc(a.body)}</p><div class="line">${a.target?`<button data-do="look-${a.target}" class="linkBtn">${icon('Focus',14)} ${esc(a.targetTitle||guide[a.target]?.title)}</button><button data-do="walk-${a.target}" class="linkBtn">${icon('Footprints',14)} Walk there</button>`:''}${a.refs?.length?sources(a.refs):''}${action?`<button data-do="${a.tip}" class="linkBtn">${action} ${icon('ArrowUpRight',14)}</button>`:''}</div></article>`
  }
  function prompts(){
    const {s,selected,job,sight,held,lesson,review,card}=context()
    const choices=['What is happening right now?','Why this step?',job?.series?.investigation?'Why this year?':selected?'What is this?':'Where do the data come from?',selected?'What brand is this?':'What are the five stages?']
    const depth=s?.depth&&!lesson&&!held
    if(depth)choices.splice(selected?3:2,0,'Why this distance?')
    if(lesson)choices.splice(0,choices.length,'What is happening right now?','Why this step?','What happens next?','What is this?')
    if(held)choices.splice(0,choices.length,'What am I holding?','How accurate is this model?','What is happening right now?','Why this step?')
    if(sight&&!selected)choices.splice(job?.series?.investigation||depth?3:2,0,'What am I looking at?')
    if(card&&!lesson&&!selected&&!held)choices.splice(0,choices.length,...cardPrompts)
    if(review)choices.splice(0,choices.length,'What is this?','What size is this part?',review.size.length?'Why can the sizes differ?':'How accurate is this model?','How do I read this drawing?')
    return choices.slice(0,history.length&&!selected&&!job?.series?.investigation&&!depth?3:4).map(q=>`<button data-query="${q}">${q}</button>`).join('')
  }
  function html(){
    return `<div id="chat"><div id="answers" role="log">${history.length?history.map(line).join(''):`<div class="salute">${iris}<h2>Ask Iris</h2><p>Ask about the view in front of you, the object you selected or the current step.</p><small>On-device AI · Answers from the lab guide</small><br><button data-do="glossary" class="linkBtn">${icon('BookOpen',14)} Browse glossary</button></div>`}${busy?'<div class="thinking">Looking through the guide…</div>':''}</div>
    <div class="prompts">${prompts()}</div>
    <form id="ask"><button id="mic" type="button" data-do="mic" aria-label="Speak a question" title="Speak a question · Processed on this computer" ${busy?'disabled':''}>${icon('Mic',16)}</button><input autocomplete="off" name="q" maxlength="420" aria-label="Ask Iris" placeholder="Ask about this lab…" required><button ${busy?'disabled':''} title="Ask" aria-label="Ask">${icon('ArrowUp')}</button></form></div>`
  }
  async function ask(transcript,snapshot){
    if(busy||typeof transcript!=='string'||!transcript.trim())return
    const question=guideQuestion(transcript)
    // Dictation captures this context when the visitor sends the question.
    // The simulation may already have moved on by the time decoding finishes.
    const when=snapshot||context()
    const {s,selected,job,product,sight,held,lesson}=when
    const focus=conversationFocus(when),ticket=revision
    const current=recent?.focus===focus?recent:null
    const prior=current?.topic
    const here=!selected&&!(prior?.kind==='item'&&/\bthat\b/i.test(question))&&pointsAtView(question)
    const heading=sight&&(directionOf(question,selected)||followDirection(question,prior,selected)||(here?'view':null))
    const direction=held&&['view','ahead'].includes(heading)?null:heading
    // Capture before the chat redraw or any wait for the guide. Never move the eye.
    const view=captureView(sight,direction)
    busy=true
    history.push({q:transcript})
    refresh()
    try{
      const [answer,hit]=await Promise.all([api('/api/ask',{question:transcript}),view])
      const visual=direction&&answer.engine!=='scope'
      if(ticket!==revision)return
      let intent=answer.accepted?answer.id:null
      if(intent==='overview'&&selected&&/^how does this work[?!. ]*$/i.test(question))intent='selected'
      const repeat=intent==='repeat'?recent:intent==='earlier'&&current?earlier:null
      const follow=!visual&&!repeat&&followAnswer(prior,intent,question,selected)
      const heldItem=held&&!visual&&(!follow||follow.id===selected&&follow.key===product)&&
        (intent==='identification'||intent==='selected'&&/\b(holding|in my hand|what is this|looking at)\b/i.test(question))&&
        localEntry(selected,product)
      const atStop=!held&&!visual&&(!follow||!prior)&&lessonReply(intent,lesson,selected,question)
      const studyNote=when.review&&answer.engine!=='scope'?inspectionReply(when.review,intent,question):null
      const displayNote=!repeat&&!studyNote&&!atStop&&cardReply(when,question,{
        scope:answer.engine==='scope',hit:visual?hit:null,previous:prior?.kind==='card'?prior.clip:null,prior:prior?.kind})
      let response
      if(studyNote)response=studyNote
      else if(displayNote)response=displayNote
      else if(repeat)response=repeat.focus===focus?{...repeat.response}:{body:repeat.response.body,refs:repeat.response.refs}
      else if(intent==='earlier')response={...visitorHelp.repeat}
      else if(heldItem){
        response=identify(heldItem)
        response.body=held+'. '+response.body
      }else if(atStop)response=atStop
      else if(visual)response=sightAnswer(hit,evidenceScreen(s))
      else if(follow?.answer)response=follow.answer
      else if(follow?.arm)response=armReply(follow.arm,s,question)
      else if(follow){
        const part=follow.key||(follow.id===selected?product:'')
        response=reply(follow.intent,follow.s||s,follow.id||'',job,question,part)
      }else response=reply(intent,s,selected,job,question,product)
      if(!studyNote&&!displayNote&&!visual&&!intent&&answer.engine!=='scope'&&/\b(?:brand|manufacturer|maker|makes|model number)\b/i.test(question)){
        response.body='I could not match that name to a specific design in the register. A nearby object can have a different maker. Try a more specific description or open the register.'
        response.tip='products'
      }
      if(response.target==='screen'&&!displayNote&&evidenceScreen(s))response.targetTitle='Evidence display'
      if(repeat){
        if(intent==='earlier')earlier=current
        recent=repeat.focus===focus?repeat:null
      }else if(displayNote){
        earlier=current
        recent={focus,topic:{kind:'card',clip:response.topic},response}
      }else if(studyNote){
        earlier=current
        recent={focus,topic:{kind:'item',id:when.review.id,key:when.review.key},response}
      }else if(visual||intent&&intent!=='repeat'&&intent!=='earlier'){
        let topic=rememberAnswer(when,intent,response,visual,hit,atStop)
        if(follow&&prior&&!atStop&&!heldItem)topic=follow.arm?{...prior,activity:true}:prior
        earlier=current
        recent={focus,topic,response}
      }else recent=earlier=null
      history.push({...response,key:history.length,note:studyNote?'OBJECT GUIDE':displayNote?'DISPLAY GUIDE':atStop?'GUIDED TOUR':visual?'LIVE VIEW':answer.engine.startsWith('bge')?'LOCAL AI':answer.engine==='register'?'EQUIPMENT':answer.engine==='scope'?'GUIDE SCOPE':'LAB GUIDE'})
      say.speak(history.at(-1).body)
    }catch{
      if(ticket!==revision)return
      recent=earlier=null
      history.push({key:history.length,body:'The local guide could not answer. Check the connection to Moneta and try again.'})
    }
    busy=false
    refresh()
  }
  return {html,ask,prompts,read:i=>say.speak(history[i]?.body,true),reset(){revision++;history=[];recent=earlier=null;busy=false;refresh()}}
}
