// A fixed teaching plate can follow a visitor into the room. It is never
// a job, API request, playback event or trial record. Only the three
// monitor textures see these values. Other exhibits remain independent.
import {normalize,frame,duration} from '../model.js'
import {preparePhotograph} from '../oncology/plates.js'
const subjects={mass:'density',water:'water',light:'optics'}
const exhibits={
  desk:new Set(['light','water','mass','archive','study','a0','a1','a4','b0','b2','b4','p0','p1','p2','p3','p4','p5']),
  screen:new Set(['a2','a3','b1','b3']),
  terminal:new Set(['archive','study','light','mass','water'])
}
export function journalCard(hash){
  const [action,station,subject,...extra]=String(hash).slice(1).split('/')
  if(!hash?.startsWith('#')||!['walk','display'].includes(action)||extra.length||
    !Object.hasOwn(exhibits,station)||!exhibits[station].has(subject))return null
  const common={plate:subject,station,status:'reference',playing:false,progress:0,step:0}
  if(Object.hasOwn(subjects,subject)){
    const mode=subjects[subject],request=normalize({mode})
    const record=frame({request,elapsed:station==='terminal'?0:duration(mode),status:common.status})
    return {...common,...record}
  }
  if(subject==='archive'||subject==='study'){
    return {...common,mode:subject==='archive'?'archive':'oncology'}
  }
  const i=Number(subject[1])
  if(subject[0]==='p')return {...common,mode:'oncology',primer:i}
  return {...common,mode:subject[0]==='a'?'archive':'oncology',step:i+1,progress:1}
}
export async function prepareCard(hash){
  const card=journalCard(hash)
  if(card?.primer===1){
    try{card.image=await preparePhotograph()}catch{delete card.primer}
  }
  return card&&Object.freeze(card)
}
export function passiveDisplay(world,s){
  // A live visit or reading always takes priority, including a manual pause.
  if(world.reading?.sim)return world.reading.sim
  if(world.card&&!world.visit?.active&&s.status==='idle'&&!s.id)return world.card
  return null
}
