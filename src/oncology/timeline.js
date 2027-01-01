import {primer,spokenText} from './context.js'
import index from './voice-index.json' with {type:'json'}

const spans=[13,15,16,15,19,20]
const sum=a=>a.reduce((x,y)=>x+y,0)
export const scenes=primer.map(({id},i)=>({
  begin:sum(spans.slice(0,i)),speak:sum(spans.slice(0,i))+.47,end:sum(spans.slice(0,i+1)),clip:'primer-'+id,...index['primer-'+id]
}))
export const lessonLength=sum(spans)
export const position=seconds=>{
  const elapsed=Math.max(0,Math.min(lessonLength,Number.isFinite(seconds)?seconds:0))
  const step=Math.max(0,scenes.findLastIndex(s=>elapsed>=s.begin))
  const scene=scenes[step],offset=elapsed-scene.speak
  const line=scene.cues.find(([from,to])=>offset>=from&&offset<to)?.[2]||''
  return {elapsed,step,offset,scene,ended:elapsed===lessonLength,caption:spokenText(line)}
}


export const guidedRequest=Object.freeze({mode:'oncology',intro:'medicine'})
export const introIsLive=job=>!!job?.intro&&job.status==='running'&&job.intro.status==='playing'
