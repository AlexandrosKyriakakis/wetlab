// Compile a fixed, local viewing index from the public presentation only.
// No service or browser state is required. Time is integer ms throughout.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {plan} from '../film/timing.mjs'
import {entryFor} from '../../src/visit/lessons.js'
import {programme} from '../../src/visit/program.js'
import {primer} from '../../src/oncology/context.js'
import {chapters,caseQuestion,caseSub} from '../../src/reading.js'

import {checks,checkNotes} from '../../src/reading-checks.js'

function catalogue(){
  const ids=new Map()
  for(const d of readdirSync('references')){
    const path=join('references',d,'index.json')
    if(!existsSync(path))continue
    for(const {id,title,url,locator,publisher} of JSON.parse(readFileSync(path))){
      assert(!ids.has(id),id)
      ids.set(id,{title,url,publisher,locator})
    }
  }
  return ids
}
const ms=seconds=>Math.round(seconds*1000)
export function index(kind='complete'){
  const figures=checkNotes()
  const film=plan(kind),all=catalogue(),sources={},entries=programme.map(entryFor)
  const groups=['Inside the room','The glass reference','Light in water','Mass of water','Ivacaftor','Pembrolizumab','KEYNOTE-177']
  const records=['Ivacaftor','KEYNOTE-177']
  const sections=film.sections.map(({at,end,clip,title},i)=>{
    const visit=entries.find(e=>e.clip===clip)
    const medicine=primer.find(e=>'primer-'+e.id===clip)
    let part,look,why,limit,question,prompt,refs,essay=null
    if(visit){
      const {card}=visit
      part=Math.min(4,programme.find(s=>s.clip===clip).group)
      ;({look,why,limit,prompt,refs}=visit)
      if(card){
        essay={record:0,stage:card.stage}
        question=card.question
        look=card.finding
      }
    }else if(medicine){
      part=5
      // Keep the spoken track intact. Print the conventional names in observations.
      look=medicine.lines.join(' ').replaceAll('P D L one','PD-L1').replaceAll('P D one','PD-1')
      why=medicine.note
      limit=medicine.limit
      refs=medicine.sources
    }else{
      assert(clip.startsWith('reading-'))
      part=6
      const n=+clip.slice(8)-1
      if(n<0){
        question=caseQuestion
        look=caseSub+'. The question follows a single trial through three publications.'
        why='The reports cover different dates. First identify the group, then the outcome and the time horizon in each report.'
        limit='This reading uses published group summaries. It cannot predict what would happen to one person.'
        refs=['oncology-08','oncology-02','oncology-03']
      }else{
        const c=chapters[n]
        essay={record:1,stage:c.stage}
        ;({finding:look,why,limit,question,prompt,sources:refs}=c)
        // The self-contained film also points to exact tables, abstracts and
        // figures used to verify the group counts and the later estimates.
        refs=[...refs,...checks['B'+c.stage].refs.map(r=>r.id),
          ...Object.values(figures).filter(row=>row.clip===clip).flatMap(row=>row.refs)]
        look+=' '+c.calculation+'.'
      }
    }
    assert.ok([title,look,why,limit].every(v=>v&&typeof v==='string'),clip)
    if(essay)assert(prompt&&question&&Number.isInteger(essay.stage))
    refs=[...new Set(refs)]
    assert.ok(refs.length>0)
    for(const key of refs){
      const ref=all.get(key)
      assert(ref&&ref.title&&/^https?:$/.test(new URL(ref.url).protocol),key)
      sources[key]=ref
    }
    return {i,start:ms(at),end:ms(end),clip,title,part,look,why,limit,question,prompt,refs,essay}
  })
  const cues=film.subtitles.map(({start,end,line},i)=>{
    const item=sections.find(s=>s.start<=start&&end<=s.end)
    assert(item)
    return {i,start,end,line,section:item.i}
  })
  assert(sections.every(s=>cues.some(c=>c.section===s.i)))
  const parts=groups.map((name,i)=>({name,i,start:sections.find(s=>s.part===i)?.start})).filter(p=>Number.isInteger(p.start))
  const total=ms(film.seconds)
  const expected={complete:[50,196,10],visit:[44,169,10],medicine:[12,70,5]}
  assert.deepEqual([sections.length,cues.length,sections.filter(s=>s.essay).length],expected[kind])
  assert.equal(parts[0].start,0)
  assert.equal(sections.at(-1).end,total)
  return {total,parts,records,sections,cues,sources,figures}
}
