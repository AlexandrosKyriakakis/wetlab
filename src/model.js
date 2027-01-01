import nist from '../references/optics/measurements.json' with {type:'json'}
import absorption from '../references/water/absorption.json' with {type:'json'}
import archive from '../references/evidence/stages.json' with {type:'json'}
import {isDepth,initialDepth,advanceDepth,visibleDepth,depthDetail,depthStory,question,depthSteps} from './depth.js'
export {nist,archive,absorption}
export const modes={
  optics:{name:'Optical bench',label:'Filter stability',source:'NIST · SRM 930',subtitle:'Did the same piece of glass transmit the same amount of light years later?',times:[5,9,10,12,10,6],short:['Request','Identify','Reference','Read','Compare','Report']},
  water:{name:'Water & light',label:'The color of water',source:'Pope & Fry · 1997',subtitle:'Which colors of light survive a longer path through pure water?',times:[4,5,6,14,7,5],short:['Request','Record','Distance','Sweep','Compare','Report']},
  density:{name:'Balance',label:'Mass of water',source:'NIST · GLP 10',subtitle:'Do two equal volumes of pure water always have the same mass?',times:[5,7,9,9,9,6],short:['Request','Volume','Case A','Case B','Compare','Report']},
  archive:{name:'Discovery archive',label:'Ivacaftor · Stages 0–4',source:'8 published sources',subtitle:'What changes as the evidence moves from a molecule to a whole animal?',times:[8,14,21,21,21,22],short:['Request','0 · Identity','1 · ADME','2 · Cells','3 · Tissue','4 · Review']}
}
export const defaultRequest={mode:'optics',filter:'10',year:1992,limit:0.5}
export function normalize(request) {
  function check(ok,msg){if(!ok)throw Object.assign(new Error(msg),{status:400})}
  check(request && typeof request==='object' && !Array.isArray(request),'Expected a JSON object')
  const {mode,filter='10',year=1992,length=1,limit=.5,first=4,second=30}=request
  check(typeof mode==='string' && Object.hasOwn(modes,mode),'Choose optics, water, density or archive')
  const keys=mode==='optics'?['filter','year','limit']:mode==='water'?['length']:mode==='density'?['first','second']:[]
  check(Object.keys(request).every(k=>k==='mode'||keys.includes(k)),'This exhibit accepts only the listed demo fields')
  if(mode==='optics') {
    check(['10','20','30'].includes(filter),'Use a filter ID of "10", "20" or "30"')
    check(nist.years.includes(year),'Choose a year from 1974 to 1992')
    check(typeof limit==='number' && limit>=0 && limit<=100,'Use a relative difference limit between 0 and 100')
    return {mode,filter,year,limit}
  }
  if(mode==='water'){
    check(typeof length==='number' && length>=.1 && length<=5,'Choose a water path between 0.1 and 5 metres')
    return {mode,length}
  }
  if(mode==='density'){
    check([first,second].every(t=>Number.isInteger(t)&&t>=0&&t<=40),'Select whole degrees from 0 to 40 °C')
    return {mode,first,second}
  }
  return {mode}
}
export const duration=mode=>modes[mode].times.reduce((a,b)=>a+b,0)
export const offset=(mode,step)=>modes[mode].times.slice(0,step).reduce((a,b)=>a+b,0)
export const decimal=(n,d=2)=>Number(n.toFixed(d))
export const signed=(n,d=2)=>(decimal(n,d)>0?'+':'')+decimal(n,d).toFixed(d)
// Keep two decimal places unless that would move an optical change across
// the comparison limit or obscure an exact tie. Reports store eight places.
export function opticalChange(value,limit){
  const change=decimal(value,8), magnitude=Math.abs(change)
  let digits=2
  if(Number.isFinite(limit)){
    const side=Math.sign(magnitude-limit)
    while(digits<8 && Math.sign(decimal(magnitude,digits)-limit)!==side)digits++
  }
  return signed(change,digits)
}
const transmit=(a,length)=>100*Math.exp(-a*length)
// NISTIR 7383 (2013), GLP 10, Eq. 1. This is the air-free model.
// 100 mL is 0.0001 cubic metres, so mass in grams is density / 10.
export function densityAt(celsius){
  const t=celsius
  const rho=999.974950*(1-((t-3.983035)**2*(t+301.797))/(522528.9*(t+69.34881)))
  return {celsius,kgM3:decimal(rho,6),grams:decimal(rho/10,7)}
}
export function result(request,search) {
  if(isDepth(request)){
    const depth=search||advanceDepth(initialDepth(request),duration('water'))
    if(depth.next!==null||depth.nm!==request.nm)throw new Error('Water search is incomplete')
    const length=depth.hi??5
    const base=result({mode:'water',length})
    return {...base,depth,question:question(depth.nm),answer:depth.status==='found',
      conclusion:depthDetail(depth),notice:'Calculated over a 0.1–5.0 m grid. The spectrum shows the final comparison distance of '+length.toFixed(1)+' m. '+base.notice}
  }
  const {mode,filter,year,length,limit}=request
  if(mode==='optics'){
    const f=nist.filters.find(f=>f.id===filter)
    const vals=f.transmittancePercent[nist.years.indexOf(year)]
    const readings=nist.wavelengthsNm.map((nm,i)=>{
      const baseline=f.transmittancePercent[0][i],percent=vals[i]
      return {nm,baseline,percent,points:decimal(percent-baseline,2),relativePercent:decimal(100*(percent/baseline-1),8)}
    })
    const largest=readings.reduce((a,b)=>Math.abs(a.relativePercent)>=Math.abs(b.relativePercent)?a:b)
    return {type:'historical replay',question:'Are all absolute relative changes from 1974 within the selected teaching limit?',answer:Math.abs(largest.relativePercent)<=limit,limit,largest,readings,referenceYear:1974,notice:'Historical observations. The chosen comparison limit is illustrative and has no certification meaning.',source:nist.url,table:f.table,sources:['optics-01']}
  }
  if(mode==='water'){
    const readings=absorption.rows.map(([nm,perMetre])=>({nm,perMetre,percent:decimal(transmit(perMetre,length),6)}))
    return {type:'derived from published coefficients',length,question:'Does more blue light (450 nm) remain than red (650 nm)?',answer:readings[10].percent>readings[50].percent,readings,notice:'Percent remaining from absorption alone. This model excludes scattering, reflections and instrument losses.',formula:'100 × exp(−absorptionPerMetre × lengthMetres)',sources:[absorption.source]}
  }
  if(mode==='density'){
    const a=densityAt(request.first),b=densityAt(request.second)
    const delta=decimal(b.grams-a.grams,7)
    return {type:'calculated from a reference equation',question:'Does the second 100 mL of air-free water have more mass than the first?',answer:delta>0,volumeML:100,deltaGrams:delta,readings:[a,b],sources:['water-04'],notice:'Ideal equal volumes of air-free water. Values are calculated from NISTIR 7383, GLP 10, Eq. 1. Container mass, air buoyancy, heat transfer and balance errors are outside the model.'}
  }
  return {type:'published evidence review',stageReached:4,answer:null,notice:'Five categories reviewed across separate publications. Findings vary by model. No new experiment, partner request, approval or treatment decision.',records:archive,sources:[...new Set(archive.flatMap(a=>a.sources))]}
}
export function frame(job,elapsed=job.elapsed) {
  const {mode,filter='10',year=1992,length=1,limit=.5}=job.request
  const times=modes[mode].times,total=duration(mode)
  elapsed=Math.max(0,Math.min(elapsed,total))
  let step=0,t=elapsed
  while(step<times.length-1 && t>=times[step]) { t-=times[step++ ] }
  const progress=Math.min(1,t/times[step])
  const f=nist.filters.find(a=>a.id===filter)
  const values=f.transmittancePercent[nist.years.indexOf(year)]
  const sweep=step<3?0:step>3?1:progress
  const i=Math.min(4,Math.floor(sweep*5))
  const row=absorption.rows[step===3?Math.round(60*sweep):30]
  const wave=mode==='water'?row[0]:nist.wavelengthsNm[i]
  if(isDepth(job.request)){
    const depth=job.depth?visibleDepth(job.depth,elapsed):advanceDepth(initialDepth(job.request),elapsed)
    const current=depth.trace.at(-1)
    return {id:job.id,mode,year,filter,limit,length:current?.length??5,values,wave:depth.nm,percent:current?.percent??0,
      step,progress,total,elapsed,playing:job.status==='running'&&elapsed<total,status:job.status,speed:job.speed??1,depth}
  }
  const mass=mode==='density'?{densityA:densityAt(job.request.first),densityB:densityAt(job.request.second)}:{}
  return {id:job.id,mode,year,filter,limit,length,...mass,values,wave,percent:mode==='water'?transmit(row[1],length):values[i],step,progress,total,elapsed,playing:job.status==='running'&&elapsed<total,status:job.status,speed:job.speed??1}
}
export function stepLabels(s){return s.depth?depthSteps:modes[s.mode].short}
export function describe(s) {
  if(s.depth)return depthStory(s)
  const {mode,step,filter,year,limit,length}=s
  if(mode==='archive' && step>0){
    const c=archive[step-1]
    return {title:c.title,body:c.finding,why:c.why,limit:c.limit,source:c.sources,focus:['desk','desk','screen','screen','desk'][step-1]}
  }
  if(mode==='density'){
    const {densityA:a,densityB:b}=s
    const rounded=a.grams!==b.grams&&a.grams.toFixed(4)===b.grams.toFixed(4)
    const [title,body,why,focus]=[
      ['Accept the request','Compare 100 mL of pure water at '+a.celsius+' °C and '+b.celsius+' °C. Both cases use the air-free water equation in a NIST publication.','This is a numerical comparison. The temperatures describe two cases in an equation. No heater, cell or balance is controlled.','terminal'],
      ['Hold volume constant','Each case represents 100 millilitres. The graduated cylinder illustrates what volume means.','Volume is the space a material occupies. Holding volume constant lets you see the effect of density on mass.','cylinder'],
      ['Case A · '+a.celsius+' °C','The balance display represents '+a.grams.toFixed(4)+' g of water. Its model density is '+a.kgM3.toFixed(3)+' kg per cubic metre.','A cubic metre contains 10,000 portions of 100 mL. Converting kilograms to grams gives a shortcut here. Divide the density number by ten.','balance'],
      ['Case B · '+b.celsius+' °C','The second 100 mL represents '+b.grams.toFixed(4)+' g. The cell stays the same size because the two cases have equal volume.','The display shows only the mass of water. The calculation leaves out the container, dissolved air and any weighing errors.','balance'],
      ['Compare equal volumes','Case A gives '+a.grams.toFixed(4)+' g and case B gives '+b.grams.toFixed(4)+' g. '+(b.grams===a.grams?'The masses agree.':(b.grams>a.grams?'B':'A')+(rounded?' is slightly heavier in the calculation. The display rounds both to the same value.':' has more mass.')),'In this model, liquid water is densest near 4 °C. At equal volume the denser case has more mass. A temperature change in either direction from that peak lowers density.','desk'],
      ['Return both cases','The report keeps the two temperatures, the fixed volume and both calculated masses together.','A displayed number can be a prediction. Its decimal places do not establish the accuracy of a physical measurement.','desk']
    ][step]
    return {title,body,why,focus,source:['water-04','instruments-01','glass-04']}
  }
  const titles={
    optics:[
      ['Accept the request','A local API asks how much the '+filter+'% filter changed between 1974 and '+year+'. The answer will come from an archived set of measurements.','The request fixes the comparison before the result is visible. The server assigns a run ID and records the input.','terminal'],
      ['Identify the glass','The arm approaches the cassette for the nominal '+filter+'% filter in NIST set 100. The model shows one selected filter at a time.','The percentage on a filter is a name, not a reading at every color. Matching the same piece of glass across years makes the comparison meaningful.','arm'],
      ['Find the baseline','The display pairs the filter with its five readings from 1974. The arm seats the cassette on the reader.','A baseline is an earlier observation. It tells us what to compare at each wavelength. The robot motion is an illustration of the handoff.','reader'],
      ['Read five wavelengths','The display reveals the '+year+' readings from blue to red. Transmittance is the percentage of incoming light that passes through.','Glass can transmit different amounts at different wavelengths. A single average could hide a change at just one color.','reader'],
      ['Compare with 1974','The arm returns the cassette. The program compares each change with its own starting value, then checks the largest one against '+limit+'%.','For example, a change from 10.00% to 10.06% is 0.06 percentage points, or 0.60% relative to the starting reading. Your limit is a teaching choice.','arm'],
      ['Return the result','The report keeps the five comparisons, original request, decision rule and source table together.','You can check the answer independently. These are historical NIST measurements. This animation cannot certify an instrument.','desk']],
    water:[
      ['Accept the request','The API asks how much light survives a '+length+' m path through pure water. The tablet illustrates that distance through water.','A path length gives the calculation a physical meaning. The number is a model input, not a new measurement.','terminal'],
      ['Find the water record','The model loads 61 measured absorption coefficients from 400 to 700 nanometres. Each describes how strongly pure water absorbs one color.','The coefficients come from Pope and Fry. They distinguish actual absorption from losses due to scattering.','water'],
      ['Set the path length','The display represents '+length+' m of water. For a fixed color, each additional metre removes the same fraction of the remaining light.','Fractions compound. The amount remaining follows an exponential curve, so doubling the distance does not simply double the loss.','water'],
      ['Sweep the spectrum','Watch the color of the beam change. The display calculates what fraction of each color survives absorption.','A nanometre is a billionth of a metre. Shorter visible wavelengths appear blue or violet and longer ones appear red. The beam colors are illustrative.','water'],
      ['Compare red and blue','The simulation compares light at 450 and 650 nm. Both travel the same distance.','Pure water absorbs red more strongly. That difference contributes to its color over long paths. Scattering and reflections would also affect what you see.','water'],
      ['Return the spectrum','Your result includes the calculated percentage remaining at all 61 wavelengths and the published coefficients.','Separating measured inputs from calculated outputs lets you change the distance without mistaking a prediction for a new measurement.','water']],
    archive:[['Open the case file','The local API opens a retrospective review of ivacaftor across five evidence categories. The instruments are exhibits throughout this case.','The categories follow your project vocabulary. They group findings from different papers and years. They are neither clinical phases nor one experimental sequence.','terminal']]
  }
  const [title,body,why,focus]=titles[mode][step]
  return {title,body,why,focus,source:mode==='archive'?['evidence-01','evidence-02']:mode==='water'?['water-01']:['optics-01','optics-02']}
}
