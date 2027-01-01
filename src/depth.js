// An inverse optics question on a finite grid. This module has no inputs
// beyond the published table, wavelength and elapsed simulation time.
import absorption from '../references/water/absorption.json' with {type:'json'}
export const depthSteps=['Request','Source','Range','Search','Check','Report']
export const observationTimes=[12,15,17,19,21,23,25]
const coefficients=new Map(absorption.rows)
export const isDepth=r=>r?.mode==='water'&&r.find==='half-light'
export function depthRequest(input){
  if(!isDepth(input)||!coefficients.has(input.nm)||Object.keys(input).some(k=>!['mode','find','nm'].includes(k)))
    throw Object.assign(new Error('Choose a wavelength from 400 to 700 nm in 5 nm steps. Use only mode, find and nm.'),{status:400})
  return {mode:'water',find:'half-light',nm:input.nm}
}
export function question(nm){
  return 'At '+nm+' nm, what is the first 0.1 m step through pure water at which half or less of the light remains?'
}
export function initialDepth(request){
  const {nm}=depthRequest(request)
  return {nm,perMetre:coefficients.get(nm),status:'waiting',lo:0,hi:null,next:5,trace:[],continuous:null}
}
function withTrace(base,trace){
  const row=trace.at(-1),done=row?.next===null
  return {nm:base.nm,perMetre:base.perMetre,status:!row?'waiting':!done?'testing':row.hi==null?'outside':'found',
    lo:row?.lo??0,hi:row?.hi??null,next:row?row.next:5,trace,
    continuous:done?Math.log(2)/base.perMetre:null}
}
function observe(d,time){
  // Ask the forward model only at the distance selected by the previous
  // result. Branch on the full value. Round only the archived percentage.
  const length=d.next
  const p=100*Math.exp(-d.perMetre*length)
  const lo=p>50?length:d.lo,hi=p<=50?length:d.hi
  const a=Math.round(10*lo),b=Math.round(10*hi)
  const next=hi===null||b-a===1?null:Math.floor((a+b)/2)/10
  return withTrace(d,[...d.trace,{time,length,percent:Number(p.toFixed(8)),lo,hi,next}])
}
// Only the ledger advances an active search. The client can interpolate a
// camera and scrub old observations, never reveal an unrecorded calculation.
export function advanceDepth(current,elapsed){
  let d=current
  while(d.next!==null){
    const t=observationTimes[d.trace.length]
    if(t==null)throw new Error('Unresolved water interval')
    if(t>elapsed)break
    d=observe(d,t)
  }
  return d
}
export function visibleDepth(current,elapsed){
  if(!current.trace.length||current.trace.at(-1).time<=elapsed)return current
  return withTrace(current,current.trace.filter(r=>r.time<=elapsed))
}
export function depthDetail(d){
  const {nm,lo,hi,status}=d
  if(status==='outside')return 'At '+nm+' nm, more than half the light remains even at 5.0 m. No distance in the search reached half.'
  if(status==='found')return 'At '+nm+' nm, '+hi.toFixed(1)+' m is the first step with half or less left. At '+lo.toFixed(1)+' m, more than half remains.'
  if(status==='waiting')return 'The longest path in this model is 5.0 m. That will be the first check.'
  const p=d.trace.at(-1)
  return 'At '+p.length.toFixed(1)+' m, '+p.percent.toFixed(2)+'% remains. Try '+d.next.toFixed(1)+' m next.'
}
export function depthStory(s){
  const d=s.depth,done=d.next===null,outside=d.status==='outside'
  const focus='water'
  const [title,body,why,station]=[
    ['Ask about half the light',question(d.nm),'The program gets one wavelength. It must choose the distances from the calculated results.','terminal'],
    ['Find the colour in the table','The published absorption coefficient for '+d.nm+' nm is '+d.perMetre+' per metre.','Each wavelength loses light at its own rate. The table supplies that rate. Every percentage in this search is calculated.',focus],
    ['Check the far end',d.trace.length?'At 5.0 m, '+d.trace[0].percent.toFixed(2)+'% of the light remains.':'Start with 5.0 m, the longest path in this search.','The fraction remaining can only fall as the path grows. If more than half remains at 5.0 m, all shorter paths will leave even more.',focus],
    [done?outside?'Beyond this range':'Two adjacent distances':'Narrow the interval',depthDetail(d),
      outside?'Shortening the path would let more light through. The search stops here.':
      done?'Only 0.1 m separates these two results. There is no other step between them on this grid.':
      'Each result tells us which side of halfway the distance is on. The next check is near the middle of the remaining interval.',focus],
    ['Check the answer',done?'The equation gives '+d.continuous.toFixed(3)+' m for exactly 50% remaining.'+(outside?' That lies beyond this search.':' The search uses whole tenths of a metre.'):'Review the recorded comparisons.',
      'The equation gives a continuous distance. The search asks for the first available tenth of a metre that meets the rule.',focus],
    ['Save the search',depthDetail(d),'The report keeps the order of the checks, the remaining light and how each result changed the next choice.','desk']
  ][s.step]
  return {title,body,why,focus:station,source:[absorption.source]}
}
