// This is a reading of fixed, historical aggregate data. There are no
// patient-level records, simulated patients, treatment or device actions.
import {trial} from './trial-data.js'
import citations from '../references/oncology/index.json' with {type:'json'}

export const trialSources=citations
export const caseTitle='KEYNOTE-177'
export const caseQuestion='What changed with longer follow-up?'
export const caseSub='A published colorectal cancer study'
export const caseRequest={mode:'oncology'}
export const edition='keynote-177.1'
export const intervals=[12,24,28,30,30,24]
export const readDuration=intervals.reduce((n,v)=>n+v,0)
export const readStart=i=>intervals.slice(0,i+1).reduce((n,v)=>n+v,0)
export const readEnd=i=>readStart(i+1)
export const readRefs=keys=>[...new Set(keys)].map(key=>citations.find(c=>c.id===key)).filter(Boolean)
export const readStage=job=>job?.step>0?Math.min(4,job.step-1):-1
export function positionAt(t){
  let step=0,time=Math.max(0,Math.min(readDuration,t))
  while(step<5&&time>=intervals[step])time-=intervals[step++]
  return {step,progress:time/intervals[step]}
}

// Keep assignment order explicit. Do arithmetic on the originally reported
// decimals, and keep the planned and exploratory analyses as separate rows.
const diff=([a,b])=>(Math.round(a*10)-Math.round(b*10))/10
const sum=values=>values.reduce((a,b)=>a+b,0)
export function checkReading(stage,d=trial){
  switch(stage){
    case 0:{
      const total=sum(d.assigned)
      if(!Number.isInteger(total)||total!==d.total||d.assigned.length!==2||d.groups.length!==2)
        throw new Error('Published study totals disagree')
      return {assignment:d.assigned.slice(),total,calculation:d.assigned.join(' + ')+' = '+total+' participants'}
    }
    case 1:{
      const gap=diff(d.initial.pfsMonths)
      const unit='months'
      return {outcome:'PFS',unit,medians:d.initial.pfsMonths.slice(),gap,calculation:d.initial.pfsMonths.join(' − ')+' = '+gap.toFixed(1)+' months between medians'}
    }
    case 2:{
      const {p,alpha,osMonths}=d.planned
      if(osMonths[0]!==null)throw new Error('The planned report has an unreached median')
      const passed=p<alpha
      return {outcome:'OS',p,alpha,passed,medians:osMonths.slice(),
        calculation:p.toFixed(3)+(passed?' < ':p>alpha?' > ':' = ')+alpha.toFixed(3)+' · rounded values in the abstract'}
    }
    case 3:{
      const {fiveYearPercent,crossed,effectiveCrossoverPercent}=d.extended
      const switched=sum(crossed),gap=diff(fiveYearPercent)
      if(Math.round(switched*100/d.assigned[1])!==effectiveCrossoverPercent)
        throw new Error('Crossover totals disagree')
      return {outcome:'OS',year:5,percent:fiveYearPercent.slice(),gap,switched,denominator:d.assigned[1],
        calculation:fiveYearPercent.join(' − ')+' = '+gap.toFixed(1)+' percentage points'}
    }
    case 4:{
      const outcomes=[...new Set([1,2,3].map(i=>checkReading(i,d).outcome))]
      return {outcomes,cureEstablished:false,calculation:'3 reports · 1 trial · '+outcomes.length+' survival outcomes reviewed'}
    }
    default:throw new RangeError('Expected a reading chapter between 0 and 4')
  }
}
const {groups:[first,second],assigned,initial,planned,extended}=trial
const [a,b]=initial.pfsMonths,[u,v]=extended.fiveYearPercent
const earlier=planned.osMonths,later=extended.osMonths

export const chapters=[
  {
    short:'Study group',title:'Who took part?',heading:'One trial, two groups',year:'2020',
    question:'Do the two groups add up to everyone in the study?',
    finding:`The trial randomly assigned ${assigned[0]} people to ${first.toLowerCase()} and ${assigned[1]} to ${second.toLowerCase()}. All ${trial.total} had metastatic colorectal cancer with a feature called MSI-H or dMMR. They had received no previous treatment for their metastatic disease.`,
    why:'Metastatic means the cancer has spread. MSI-H and dMMR describe findings related to faulty repair of DNA. This distinction narrows the group the evidence describes.',
    limit:'This particular group cannot represent every person with colorectal cancer, much less every cancer.',
    prompt:'Describe who took part in one sentence. Which detail would change the meaning if you left it out?',
    sources:['oncology-08','oncology-01','oncology-13','oncology-14','oncology-15'],focus:'desk'
  },
  {
    short:'First report',title:'How long before progression?',heading:'Progression-free survival',year:'2020',
    question:'What did the earlier report actually measure?',
    finding:`The FDA reported median progression-free survival of ${a} months with pembrolizumab and ${b} months with chemotherapy. The study counted the time to the cancer getting worse or death, whichever came first.`,
    why:'The median is where the estimated share still alive without progression falls to half. It helps compare groups even when some people are still being followed.',
    limit:`The ${checkReading(1).gap.toFixed(1)}-month difference compares two group medians. It cannot say how much time any one person gained. The overall survival data were still immature.`,
    prompt:'Explain what stopped the progression-free clock. Why would adding the difference between medians to an individual’s life expectancy be a mistake?',
    sources:['oncology-01','oncology-04','oncology-08'],focus:'screen'
  },
  {
    short:'Planned test',title:'Did the planned test pass?',heading:'Overall survival',year:'2022',
    question:'Was the difference in overall survival conclusive in the planned analysis?',
    finding:`For overall survival, the clock runs until death from any cause. At the planned analysis the one-sided p value was ${planned.p}, above the study’s ${planned.alpha} threshold. Those are the rounded numbers in the abstract.`,
    why:`The study set the rule in advance. The planned test did not establish superiority for overall survival. The pembrolizumab group had yet to reach its median. The chemotherapy median was ${earlier[1]} months.`,
    limit:'Missing the threshold leaves uncertainty. It does not prove the groups had identical outcomes. An unreached median has no numeric value at this date.',
    prompt:'Explain the difference between an inconclusive comparison and proof that two outcomes are equal. How would you describe the missing median?',
    sources:['oncology-02','oncology-07','oncology-05','oncology-09'],focus:'desk'
  },
  {
    short:'Follow-up',title:'What did longer follow-up add?',heading:'Survival at five years',year:'2025',
    question:'What can we see after following the same groups for longer?',
    finding:`The later paper estimated ${u}% alive at five years in the pembrolizumab group and ${v}% in the chemotherapy group. Both medians could now be estimated, at ${later[0]} and ${later[1]} months respectively.`,
    why:`The follow-up used data through July 2023. The authors reported that ${sum(extended.crossed)} of the ${assigned[1]} people originally assigned to chemotherapy later received immunotherapy. The comparison keeps people in their original groups.`,
    limit:'This later, exploratory analysis describes the same trial. It leaves the planned test on record. The percentages are survival estimates, so multiplying by group size will not reconstruct exact head counts.',
    prompt:'Explain how the group labels can stay the same after some people change treatment. What can a later analysis add without changing the first test?',
    sources:['oncology-03','oncology-02','oncology-05','oncology-09'],focus:'screen'
  },
  {
    short:'Conclusion',title:'Where does the evidence stop?',heading:'Does survival establish cure?',year:'Review',
    question:'Can these reports establish that colorectal cancer was cured?',
    finding:'No. More time without progression and being alive at five years are different outcomes. People can reach either milestone while they still have cancer. The reports cannot establish that cancer will never return.',
    why:'These reports cover one trial in one defined group. The earlier report measured progression, the planned analysis tested survival, and the later paper followed the same groups for longer.',
    limit:'The review does not predict an individual outcome, recommend treatment or create new clinical evidence. The group data cannot answer a question about permanent cure.',
    prompt:'Write a headline that the evidence supports. Then identify one stronger claim that it cannot support and explain what is missing.',
    sources:['oncology-06','oncology-01','oncology-02','oncology-03'],focus:'desk'
  }
].map((c,stage)=>({...c,stage,calculation:checkReading(stage).calculation}))
