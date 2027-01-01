import {index} from '../screening/index.mjs'
import assert from 'node:assert/strict'

// Keep the same B labels as the full visit, while making every timestamp
// relative to the 4:06 standalone film, including its own caption track.
export function edition(clinical=false) {
  if(!clinical)return index()
  const data=index('medicine')
  const toLocal=new Map(data.parts.map((p,i)=>[p.i,i]))
  data.clinical=true
  data.parts=data.parts.map((p,i)=>({...p,i}))
  data.sections=data.sections.map(s=>({...s,part:toLocal.get(s.part)}))
  assert.equal(data.total,246000)
  assert.deepEqual(data.sections.map(s=>s.part),[0,0,0,0,0,0,1,1,1,1,1,1])
  assert.deepEqual(data.sections.filter(s=>s.essay).map(s=>[s.essay.record,s.essay.stage]),[[1,0],[1,1],[1,2],[1,3],[1,4]])
  return data
}
export function illustrations(data,all) {
  if(!data.clinical)return all
  const full=index()
  return data.sections.map(s=>{
    const original=full.sections.find(row=>row.clip===s.clip)
    const figure=all.find(f=>f.clip===s.clip)
    assert.equal(original.end-original.start,s.end-s.start)
    assert(figure)
    return Number.isFinite(figure.at)?{...figure,at:figure.at-original.start+s.start}:{...figure}
  })
}
