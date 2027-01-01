import tracks from './voice-index.json' with {type:'json'}
import {visitCaptions} from './visit-captions.js'
import {visitLessons} from './visit-lessons.js'
import {interludes} from './interludes.js'
import {archive} from '../model.js'
import {visitGroups} from './program.js'

export function cuesFor(row){
  return (visitCaptions[row.clip]||tracks[row.clip]).cues
}
export function textAt(row,elapsed){
  const t=elapsed-row.speak
  return cuesFor(row).find(c=>t>=c[0]&&t<c[1])?.[2]||''
}
const leads={
  optics:['Find the same glass in two years of a published table.','The equipment in the scene illustrates the comparison. The values come from NIST.','optics-01'],
  water:['The next example uses a formula to ask how much light remains.','It only accounts for absorption by pure water.','water-01'],
  density:['Two identical volumes can contain different masses of water.','Both readings use an equation for ideal water.','water-04'],
  archive:['Ivacaftor is a medicine for certain forms of cystic fibrosis. Older papers call it VX-770.','These five categories organise separate publications. They are independent of clinical trial phases.','evidence-01'],
  study:['Read what the researchers asked, which groups they compared and how long they followed them.','These published results concern a different medicine. A study of one cancer cannot establish a cure for cancer.','oncology-01']
}
export function lessonFor(row){
  if(row.topic){
    const [why,limit,ref]=leads[row.topic]
    return {title:row.title,look:interludes[row.topic].lines.join(' '),why,limit,refs:[ref]}
  }
  return visitLessons[row.clip]
}
export function entryFor(row){
  const {index,group,clip,at,speak,end}=row
  const entry={index,group:visitGroups[group],clip,at,speak,end,...lessonFor(row),
    transcript:cuesFor(row).map(c=>c[2].replace(/\s+/g,' ').trim()).join(' ')}
  if(row.mode==='archive'&&row.step>0){
    entry.card=archive[row.step-1]
    entry.refs=[...new Set([...entry.refs,...entry.card.sources])]
  }
  return entry
}
