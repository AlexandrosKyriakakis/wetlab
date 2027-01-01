// All times are local presentation time. This fixed programme combines the
// walk, the historic data exhibits and a separate clinical reading at the end.
import tracks from './voice-index.json' with {type:'json'}
import {interludes} from './interludes.js'
import {modes,normalize,frame,defaultRequest} from '../model.js'
import {readDuration} from '../reading.js'
import {guidedRequest,lessonLength} from '../oncology/timeline.js'

export const visitEdition='first-visit.1'
export const visitTitle='A first visit to Moneta'
export const visitRequest=Object.freeze({mode:'first-visit'})
export const completeVisitRequest=Object.freeze({...visitRequest,intro:guidedRequest.intro})
export const completeTitle='Inside Moneta · From the room to a cancer study'
export const visitGroups=['Inside the room','A glass reference','Light in water','Mass of water','The discovery archive','A clinical study']
export const stops=['room','terminal','tubes','fridge','balance','arm','reader','water','desk']
const walkSeconds=[2.5,3.5,4.5,6.5,4.5,3.5,2.5,3.5,5.5]
const shots=[]
const breathe=clip=>Math.ceil((tracks[clip].seconds+.85)*2)/2
function add(group,clip,seconds,move,details){
  const at=shots.at(-1)?.end||0
  const spare=seconds-move-tracks[clip].seconds
  if(spare<.15)throw Error('Short slot for '+clip)
  const speak=at+move+Math.min(.38,spare*.33)
  shots.push(Object.freeze({index:shots.length,group,clip,at,speak,move,end:at+seconds,...details}))
}
stops.forEach((stop,i)=>{
  const move=walkSeconds[i],clip='visit-'+stop
  add(0,clip,move+breathe(clip),move,{stop})
})
;['optics','water','density','archive','study'].forEach((topic,i)=>{
  const intro='intro-'+topic
  add(i+1,intro,breathe(intro),0,{topic,title:interludes[topic].headline})
  if(topic==='study')return
  const request=Object.freeze(normalize({mode:topic}))
  const from=shots.at(-1).end
  modes[topic].times.forEach((seconds,step)=>{
    add(i+1,topic+'-'+step,seconds,0,{mode:topic,from,step,request})
  })
})
export const programme=Object.freeze(shots)
export const visitSeconds=programme.at(-1).end
export const totalVisitSeconds=visitSeconds+readDuration
export const completeVisitSeconds=totalVisitSeconds+lessonLength
export const completeTrialAt=visitSeconds+lessonLength
export const visitChapters=visitGroups.map((title,i)=>({title,at:programme.find(row=>row.group===i).at}))
export const visitAt=elapsed=>programme.find(row=>row.end>elapsed)||programme.at(-1)
export const visitFiled=elapsed=>programme.filter(r=>r.mode==='archive'&&r.step>0&&r.end<=elapsed).length
export function visitFrame(elapsed,id){
  const row=visitAt(elapsed)
  if(!row.request){
    const idle=frame({id,status:'idle',elapsed:0,request:defaultRequest})
    // These two cuts continue to show the office displays. Their messages
    // preview the public reading without creating or advancing a study.
    if(row.topic==='archive'||row.topic==='study')idle.visitPreview=row.topic
    return idle
  }
  return frame({id,request:row.request,status:'running',elapsed:elapsed-row.from})
}
export function visitTime(seconds){
  const t=Math.max(0,Math.floor(seconds))
  return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
