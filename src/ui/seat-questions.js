import {guide} from '../guide.js'
import {atStation,equipment,plainName} from '../products.js'
import {chapters} from '../reading.js'
import {trialReply} from './trial-questions.js'

// This layer knows the selected model surface, not the visitor's location,
// any essay text or a patient. Only complete room questions take this route.
const reply=(title,body,...refs)=>({title,body,refs:[...new Set(refs.filter(Boolean))]})
function words(value){
  if(typeof value!=='string'||value.length>420)return ''
  return value.normalize('NFKC').toLowerCase().replace(/[’‘ʼ]/g,"'")
    .replace(/\bwhat'?s\b/g,'what is').replace(/\bwhy'?s\b/g,'why is')
    .replace(/\bisn'?t\b/g,'is not').replace(/\bdoesn'?t\b/g,'does not')
    .replace(/\bi'm\b/g,'i am').replace(/\bi (pad|mac)\b/g,'i$1')
    .replace(/\bkey[ -]?note[ -]?177\b/g,'keynote').replace(/\b(?:robotic|robot) arm\b/g,'arm')
    .replace(/\bdisplaying\b/g,'showing').replace(/\b(?:essay|draft) writing\b/g,'writing')
    .replace(/[.,?!‐‑–—-]+/g,' ').replace(/\s+/g,' ').trim()
    .replace(/^(?:(?:hey|hi|ok|okay) )?(?:iris )?(?:please )?(?:(?:could|can|would) you (?:please )?(?:tell me )?)?/,'')
    .replace(/ (?:iris|please)$/,'')
}

// Never invent a product for an unlabelled cable or a shared station. Some
// labelled bottles are inside the fridge in the reading room's surface atlas.
function selected(hit){
  if(typeof hit?.id!=='string'||!Object.hasOwn(guide,hit.id))return
  const {id,key}=hit
  const home=id==='fridge'&&(key==='kimble'||key==='amber')?'bottles':id
  const model=key==null?null:atStation(home,equipment.find(item=>item.key===key))
  if(key!=null&&!model)return
  const station=guide[home]
  const role=id==='desk'&&key&&key!=='imac'?'writing':home
  const title=role==='screen'?'Archive monitor':role==='terminal'?'Request tablet':
    key==='imac'?'Review computer':key==='chart'?'Water display':model?.part||station.title
  return {role,title,model,ref:model?.refs[0]||(role==='screen'?'instruments-07':station.sources[0])}
}

// The monitor, tablet and archive share one selected chapter. Entries follow
// drawTrialMonitor, drawTrialTablet and drawTrialDell in scene/trial-screen.js.
const displays={
  terminal:{
    intro:'The wall tablet shows the reading question and the request status.',
    why:'The wall tablet keeps the question and progress visible at the entrance. That leaves the larger screens free for charts and supporting information.',
    job:'The wall tablet shows the chapter question, review status and progress. The first mark represents the request. The next five track the reading chapters.',
    pages:['the study group','the first report','the planned comparison','longer follow-up','the conclusion']
  },
  desk:{
    intro:'The review computer shows the opening question and the trial registry number.',
    why:'The review desk gives the main comparison a screen of its own. Its position in the side room is an illustration. The wall tablet can show progress while the chart stays in view.',
    job:'The computer at the review desk presents the main comparison or summary for each chapter.',
    pages:['the two original groups and their total','the first report’s comparison and its interval','the planned comparison and its cutoff','the later median estimates in months','a summary of the three reports']
  },
  screen:{
    intro:'The archive monitor opens with definitions of the two measures of time.',
    why:'The archive monitor gives definitions and supporting figures their own space. The review computer can keep the main comparison in view. Both draw on the same published study.',
    job:'The archive monitor adds definitions, a chart or a table from the same reading.',
    pages:['the definitions of PFS and OS','the first report’s group medians in months','the overall survival comparison and its interval','the estimated shares at five years','a table of the published figures']
  }
}
function page(job,stage){
  if(!job)return stage===-1?-1:null
  if(job.request?.mode!=='oncology'||!['running','completed'].includes(job.status))return null
  if(!Number.isInteger(job.step)||job.step<0||job.step>chapters.length)return null
  if(stage===-1&&job.step===0)return -1
  if(!Number.isInteger(stage)||stage<0||stage>=job.step)return null
  if(stage===job.step-1||Array.isArray(job.stages)&&job.stages.some(row=>row?.stage===stage))return stage
  return null
}
function displayAnswer(item,index){
  const {role,title,ref}=item,display=displays[role]
  const summary=index===-1?display.intro:display.job
  const focus=index==null||index===-1?'':' Chapter '+index+' covers '+display.pages[index]+'.'
  const end=role==='terminal'?' The progress belongs to the local review.':' The screen updates from published records, without a live feed from an instrument.'
  const source=role==='screen'&&(index===0||index===-1)?['oncology-04','oncology-05']:
    index===4&&role!=='terminal'?['oncology-01','oncology-02','oncology-03']:
    index!=null&&index>=0&&role!=='terminal'?[chapters[index].sources[0]]:[]
  return reply(title,summary+focus+end,ref,...source)
}

const roomRoles={
  arm:'The robot arm stays parked throughout this reading. The local review moves through published reports, so the arm has no task. It gathers no evidence for KEYNOTE-177.',
  writing:'This is part of the illustrated review desk. Your writing belongs to the Essays panel. It stays separate from the published study figures.',
  water:'This belongs to the separate water and light exhibit. The tablet there is a water display. The wall tablet tracks the reading.',
  reader:'This belongs to a separate optical exhibit. The figures in this reading come from published reports. The optical reader contributes no data to them.',
  rack:'This belongs to the optical display in the room. It plays no part in reviewing the published study.',
  filter:'The glass filter belongs to a separate exhibit about light. The reading uses published study figures.',
  balance:'This is part of a separate exhibit about water. The review draws its figures from the published trial reports.',
  microscope:'The camera microscope is a room exhibit. The two teaching photographs in Images come from independent public sources. Neither was taken here or supplied by the trial.',
  scope:'The teaching microscope is a room exhibit. The photographs in Images have their own sources. This model did not produce them.',
  room:'The setting borrows the floor plan of ScaleLab 6 at Babraham Research Campus. The placement of the exhibits is illustrative. The room does not identify a trial site.',
  partition:'This part of the model separates the review desk from the main room. The small room appears on the campus plan. Its use as an office is an illustration.',
  chair:'This chair faces the review computer in the observation room. It helps show where someone might read a report.'
}
function exhibitAnswer(item,index){
  const {role,title,model,ref}=item
  if(Object.hasOwn(displays,role))return displayAnswer(item,index)
  const extra=role==='scope'||role==='microscope'?['atlas-02','atlas-03']:
    role==='room'||role==='partition'?['rooms-14']:[]
  const text=roomRoles[role]||'This object belongs to the virtual room. The review reads published summaries. Nothing here measures or changes those results.'
  const lead=model&&!['fr3','labsit2','ei','lv100'].includes(model.key)?'The model shows the '+model.part.toLowerCase()+'. ':''
  return reply(title,lead+text,ref,...extra)
}
function identity({model,title,ref}){
  if(!model)return reply(title,'This selection identifies the '+title.toLowerCase()+' area. The selected surface has no separate maker or model in the catalogue.',ref)
  const visual=model.grade==='display'?'This is an illustration made for Moneta.':
    'The visual reference for this '+(model.key==='p2425h'?'archive monitor':model.part.toLowerCase())+' is '+plainName(model)+'.'
  return reply(title,visual+' The reference describes the room model. It does not establish which equipment the study used.',ref)
}

const writing=/^(?:(?:why|how) (?:can|does|did|is) (?:the |this )?(?:study|review|reading|chapter|timer|clock|it) (?:advance|advancing|continue|continuing|move on|keep going|keep running|move ahead|change|still running|still going|still playing) (?:while|when) i (?:am writing|write|was writing|take notes|am typing|was typing)(?: my essay)?|(?:does|will) (?:the |this )?(?:review|study|reading) (?:pause|stop|continue|keep going) (?:while|when|if) i (?:write|am writing|take notes)|can i (?:write|take notes|work on my essay) while (?:the review|the study|the reading|it) (?:continues|runs|is running|keeps going|plays)|why (?:is my essay still on the previous chapter|is the clock still running while i write))$/
const follow=/^(?:why (?:does the (?:camera|view) (?:change|move|switch screens|keep moving)|did the view change|did it switch screens)|what does follow (?:mean|do)|how (?:do|can) i (?:get back to|follow) the (?:live|current) chapter)$/
const screens=/^(?:why (?:are the screens (?:changing|live|different)|do the screens (?:change|show different things|update)|are there (?:two|three|multiple) screens)|what (?:are the screens (?:showing|for)|is (?:live|changing) in (?:this|the) room)|(?:do|are) (?:the |both |these )?screens (?:live|in sync|show the same thing)|where (?:does|do) the (?:screen|screens|displays) get (?:the|their) (?:data|numbers))$/
const robot=/^(?:why (?:is(?: not)? (?:the |this )?(?:arm|robot) (?:parked|idle|still|stopped|moving|not moving|standing still|doing nothing)(?: during the (?:study|review)| while the (?:study|review) runs)?|does(?: not)? (?:the |this )?(?:arm|robot) (?:stay still|not move|move))|what is (?:the |this )?(?:arm|robot) (?:doing|doing here|for)|(?:is|did|does) (?:the |this )?(?:arm|robot) (?:running|doing|performing|run|do|perform|part of) (?:the |this )?(?:review|trial|study|keynote))$/
const object=/^(?:what (?:is (?:it|this|that)(?: (?:object|item|thing|machine|device|model))?(?: called| for| doing here| doing)?|(?:did i|have i) (?:select|selected|click|click on|pick)|am i (?:looking at|pointing at)|does (?:it|this|that) do(?: here| in this review)?|role does (?:this|it|that) play(?: here| in the study)?)|why is (?:it|this|that)(?: (?:object|item|machine|device))? here|(?:explain|identify) (?:this|that|the selected) (?:object|item|model)|is (?:this|it|that) (?:part of|used in|collecting data for) (?:the |this )?(?:review|trial|study|keynote))$/
const maker=/^(?:who (?:made|makes) (?:it|this|that)(?: (?:device|object|model))?|what (?:brand|model|make) is (?:it|this|that)|what is (?:the |its )?(?:brand|model name|manufacturer))$/
const monitor=/^(?:what (?:is (?:on |happening on )?|does )|why (?:is |does ))(this|that|the) (screen|display|monitor|computer|desk|tablet|ipad|imac|review desk|archive (?:monitor|screen)|dell|request (?:terminal|tablet)|wall tablet)(?: (?:show|showing|do|for|here|live|changing|update|updating|showing live summaries|showing the study|showing the numbers|showing live data|showing a chart))?(?: now| right now)?$/
const historical=/^(?:(?:was|were) (?:this|it|this room|this device|these objects) (?:used in|part of) (?:the |this )?(?:original |real )?(?:trial|study|keynote)|(?:was|is) this where (?:they (?:ran|did) the study|the trial took place)|did they use (?:this|it) in the (?:study|trial))$/
const names={
  microscope:['microscope'],scope:['microscope'],incubator:['incubator'],centrifuge:['centrifuge'],
  fridge:['fridge','refrigerator'],arm:['arm','robot'],reader:['reader'],chair:['chair'],stool:['stool'],
  tubes:['tube','test tube','rack'],balance:['balance','scale'],sink:['sink'],glass:['glassware']
}
function namesSelection(q,item){
  const match=q.match(/^(?:what (?:is|does)|why is) (?:this|that) ([a-z ]{2,30}?) (?:for|doing|here|do here|doing here|doing in the study)$/)
  if(!match)return false
  const noun=match[1]
  return names[item.role]?.includes(noun)||item.model?.part.toLowerCase()===noun
}

export function seatReply(question,context={}){
  const {job,stage,hit}=context||{}
  const q=words(question)
  const delegate=()=>trialReply(question,{job,stage})
  if(!q)return delegate()
  if(writing.test(q)){
    const done=job?.request?.mode==='oncology'&&job.status==='completed'&&job.step===5
    return reply('Writing at your own pace',(done?'This review has finished. ':'')+'The review has its own timer. While you write, the editor keeps your chapter open and the reading can move ahead. Follow returns the view to the current chapter. Your notes do not change the study figures.')
  }
  if(follow.test(q))return reply('Following the reading','Follow brings the view to the current chapter. It starts at the wall tablet and switches between the review desk and archive monitor as the reading advances. The view changes so you can see the relevant screen.')
  if(screens.test(q))return reply('Three views of one reading','The tablet tracks the question and progress. The review computer presents the main comparison and the archive monitor adds context. Only the local presentation changes. The figures come from published reports.','oncology-08')
  const item=selected(hit),index=page(job,stage)
  if(item&&historical.test(q))return reply('The room and the study','This is an illustrated setting for reading public reports. The room plan and product references describe the model. They cannot establish which equipment or rooms the researchers used for KEYNOTE-177.',item.ref,'oncology-08')
  if(item&&Object.hasOwn(displays,item.role)&&/^(?:why is (?:it|this|that) here|what is (?:it|this|that) for)$/.test(q))
    return reply(item.title,displays[item.role].why,item.ref)
  if(robot.test(q))return exhibitAnswer(item?.role==='arm'?item:selected({id:'arm'}),index)
  if(item&&maker.test(q))return identity(item)
  if(item&&(object.test(q)||namesSelection(q,item)))return exhibitAnswer(item,index)
  if(item?.role==='arm'&&/^why is(?: not)? (?:it|this) (?:parked|idle|still|moving|not moving)$/.test(q))return exhibitAnswer(item,index)
  const match=q.match(monitor)
  if(match){
    const [,article,noun]=match
    const named=/^(?:imac|review desk|desk)$/.test(noun)?'desk':/^(?:dell|archive )/.test(noun)?'screen':
      /^(?:request |wall )/.test(noun)?'terminal':null
    if(article==='the'&&named)return exhibitAnswer(selected({id:named}),index)
    if(!item||named&&item.role!==named)return delegate()
    const isTablet=item.role==='terminal'||item.model?.key==='chart'
    const isDisplay=isTablet||item.role==='desk'||item.role==='screen'||item.model?.key==='console'
    if((noun==='tablet'||noun==='ipad')?!isTablet:(noun==='desk'||noun==='computer')?item.role!=='desk':!isDisplay)return delegate()
    return exhibitAnswer(item,index)
  }
  return delegate()
}
