import {nist, normalize, result} from './model.js'

// A question about a finite, published table. The choice of record comes
// from this search. The later animation only illustrates the selected data.
export function investigate(input){
  if(!input || input.mode!=='optics' || input.find!=='first-crossing' ||
     Object.keys(input).some(k=>!['mode','find','filter','limit'].includes(k))){
    throw Object.assign(new Error('Use an optical first-crossing question with only a filter and a teaching limit.'),{status:400})
  }
  const {filter,limit}=normalize({mode:'optics',filter:input.filter,limit:input.limit})
  const request={mode:'optics',find:'first-crossing',filter,limit}
  const trace=[],baseline=nist.years[0]
  // Scan every annual record. A later year may fall inside the limit again.
  for(const year of nist.years.slice(1)){
    const r=result({mode:'optics',filter,limit,year})
    const {nm,baseline:start,percent,relativePercent}=r.largest
    trace.push({year,nm,start,percent,relativePercent,outside:!r.answer})
  }
  const first=trace.find(a=>a.outside)
  const peak=trace.reduce((p,a)=>Math.abs(a.relativePercent)>Math.abs(p.relativePercent)?a:p)
  const reset=first&&trace.find(a=>a.year>first.year&&!a.outside)
  const years=first?[first.year-1,first.year]:[peak.year]
  const conclusion=first
    ? 'The first year outside '+limit+'% is '+first.year+'. The largest change that year was at '+first.nm+' nm.'+(reset?' In '+reset.year+' all five colors were back inside the limit.':'')
    : 'No year was outside '+limit+'%. Even the largest change, at '+peak.nm+' nm in '+peak.year+', was within the limit.'
  const choice=first
    ? 'The replay shows '+years[0]+' and '+years[1]+'. One is the year immediately before the first crossing. The other shows the crossing itself.'
    : 'Only '+peak.year+' needs a replay. It has the largest absolute relative change in the archive for this filter. The earliest year wins a tie.'
  return {request,baseline,years,firstYear:first?.year??null,peakYear:peak.year,backInside:reset?.year??null,
    question:'When did the '+filter+'% filter first exceed a '+limit+'% relative change from 1974 at any wavelength?',
    conclusion,choice,trace,sources:['optics-01']}
}
export function inquiries(packet){
  const investigation=investigate(packet)
  const {filter,limit}=investigation.request
  const requests=investigation.years.map(year=>({mode:'optics',filter,limit,year}))
  return {investigation,requests}
}
export function choiceNote(job){
  const a=job?.series?.investigation
  if(!a)return ''
  if(!a.firstYear)return job.request.year+' had the largest change. Every year stayed within the teaching limit.'
  if(job.request.year===a.firstYear)return job.request.year+' is the first year outside the teaching limit.'
  return job.request.year+' is the last year before the first crossing in '+a.firstYear+'.'
}
