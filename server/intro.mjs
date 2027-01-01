// The optional introduction and the reading share an ID. Both clocks
// use saved timestamps, independent of the lifetime of a browser window.
import {createHash} from 'node:crypto'
import {primer,primerTitle,spokenText} from '../src/oncology/context.js'
import {scenes,lessonLength} from '../src/oncology/timeline.js'
import {readRefs} from '../src/reading.js'

const iso=t=>new Date(t).toISOString()
const paper=primer.map(({id,tag,title,lines,note,limit,sources},i)=>{
  const {begin,speak,end,sha256}=scenes[i]
  const refs=readRefs(sources).map(({id,title,publisher,url,locator})=>({id,title,publisher,url,locator}))
  if(refs.length!==sources.length)throw Error('Missing illustrated reading reference.')
  return {id,tag,title,begin,speak,end,narrationSha256:sha256,transcript:lines.map(spokenText).join(' '),note,limit,refs}
})
const fingerprint=createHash('sha256').update(JSON.stringify(paper)).digest('hex')
export function openIntro(job,now){
  job.intro={title:primerTitle,edition:'keynote-177-medicine.1',recordSha256:fingerprint,
    startedAt:iso(now),status:'playing',seconds:lessonLength,items:[]}
  job.readingAt=iso(now+lessonLength*1000)
  job.programmeSeconds=lessonLength+job.total
}
export const compatible=intro=>!intro||intro.status==='completed'||
  intro.recordSha256===fingerprint&&intro.seconds===lessonLength&&intro.edition==='keynote-177-medicine.1'
export function introTime(intro,now){
  const filed=intro.items.at(-1)?.end||0
  if(intro.status==='interrupted')return filed
  return Math.max(filed,Math.min(intro.seconds,(now-Date.parse(intro.startedAt))/1000))
}
export function advanceIntro(intro,now){
  if(intro.status!=='playing')return
  const clock=introTime(intro,now)
  for(const item of paper.slice(intro.items.length)){
    if(item.end>clock)break
    const filedAt=iso(Date.parse(intro.startedAt)+item.end*1000)
    intro.items.push({...item,filedAt})
  }
  if(intro.items.length===paper.length){
    intro.status='completed'
    intro.completedAt=intro.items.at(-1).filedAt
  }
}
