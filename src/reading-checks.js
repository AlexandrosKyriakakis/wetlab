// A reproducible reading of five published aggregate results, in film order.
// Values, source IDs and the sign of each comparison come from the local
// transcription. Templates below are for this study and this edition alone.
import {trial} from './trial-data.js'
import {checkReading} from './reading.js'

const here=(id,where)=>({id,where})
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const requireValue=(valid,reason)=>{if(!valid)throw new Error('Review KEYNOTE-177 transcription · '+reason)}
const finite=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max
const pair=(xs,max)=>Array.isArray(xs)&&xs.length===2&&xs.every(n=>finite(n,max))
const fixed=(n,d=1)=>n.toFixed(d)
const sign=(left,right)=>left>right?' > ':left<right?' < ':' = '
const compare=(left,right,d)=>fixed(left,d)+sign(left,right)+fixed(right,d)
const months=['January','February','March','April','May','June','July','August','September','October','November','December']
function date(iso){
  requireValue(typeof iso==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(iso)&&new Date(iso+'T00:00:00Z').toISOString().startsWith(iso),'check the date')
  const [y,m,d]=iso.split('-').map(Number)
  return `${d} ${months[m-1]} ${y}`
}

export function readingChecks(d=trial){
  const {initial:first,planned:plan,extended:later}=d
  requireValue(d.trial==='KEYNOTE-177'&&d.registry==='NCT02563002','trial identity')
  requireValue(same(d.groups,['Pembrolizumab','Chemotherapy']),'group order')
  requireValue(same([first.source,plan.source,plan.fullText?.source,later.source],['oncology-01','oncology-02','oncology-07','oncology-03']),'publication order')
  requireValue([first.year,plan.year,later.year].every(Number.isInteger)&&first.year<plan.year&&plan.year<later.year&&plan.cutoff<later.cutoff&&later.cutoff<later.online,'publication dates')
  requireValue(d.assigned.every(n=>Number.isSafeInteger(n)&&n>0),'participant counts')
  requireValue(pair(first.pfsMonths,Infinity)&&first.pfsMonths[0]>first.pfsMonths[1]&&first.pfsMonths.every(n=>Number.isInteger(10*n)),'months')
  requireValue(Array.isArray(first.pfs95)&&first.pfs95.length===2&&first.pfs95.every((bounds,i)=>pair(bounds,Infinity)&&bounds[0]<first.pfsMonths[i]&&bounds[1]>first.pfsMonths[i]&&bounds.every(n=>Number.isInteger(10*n))),'confidence intervals')
  const published=plan.fullText
  requireValue([published.p,published.alpha].every(n=>finite(n,1)&&n>0&&Math.abs(n*10000-Math.round(n*10000))<1e-8)&&
    [published.p,published.alpha].every((n,i)=>Math.round(n*1000)===[plan.p,plan.alpha][i]*1000)&&
    published.p>published.alpha&&plan.p>plan.alpha,'abstract and full report')
  requireValue(pair(later.fiveYearPercent,100)&&later.fiveYearPercent.every(n=>Number.isInteger(10*n))&&later.fiveYearPercent[0]>later.fiveYearPercent[1],'percentages')
  requireValue(pair(later.crossed,d.assigned[1])&&later.crossed.every(Number.isInteger)&&Number.isInteger(plan.crossed)&&finite(plan.crossed,d.assigned[1]),'changes in treatment')
  const [a,b,c,e,z]=[0,1,2,3,4].map(i=>checkReading(i,d))
  requireValue(e.switched>=plan.crossed&&e.switched<=e.denominator,'people counted at each date')
  requireValue(!c.passed&&c.medians[0]===null&&finite(c.medians[1],Infinity)&&c.medians[1]>0&&pair(later.osMonths,Infinity)&&later.osMonths[0]>0,'unreached median and later estimate')
  requireValue(!z.cureEstablished&&same(z.outcomes,['PFS','OS']),'outcomes')

  const [drug,comparison]=d.groups
  const [n,m]=a.assignment
  const [before,after]=b.medians.map(t=>fixed(t))
  const [u,v]=e.percent.map(t=>fixed(t))
  const [within,outside]=later.crossed
  const [pfs,os]=z.outcomes
  const reports=[first,plan,later]
  const rows=[
    {
      title:'Who is counted?',report:`${d.trial} · ${d.registry}`,
      reported:`The researchers assigned ${n} people to ${drug.toLowerCase()} and ${m} to ${comparison.toLowerCase()}. They reported ${d.total} people in total.`,
      formula:`${n} + ${m} = ${a.total} people`,
      explain:'Adding the two starting groups reproduces the published total. Later comparisons keep people in their original groups.',
      also:{label:'Share of the whole group',formula:a.assignment.map(value=>fixed(100*value/a.total)+'%').join(' and '),
        why:`Divide each starting count by ${a.total}, multiply by 100 and round to one decimal place. ${drug} comes first throughout this reading.`},
      limit:'These people had previously untreated metastatic colorectal cancer with MSI-H or dMMR. This group cannot represent everyone with cancer.',
      refs:[
        here(plan.source,'The first sentence of Findings gives the count for each group.'),
        here('oncology-08','The original abstract describes the study group under Methods.')
      ]
    },
    {
      title:'What stopped the clock?',report:`${first.year} · First report`,
      reported:`Median progression-free survival was ${before} months for the ${drug.toLowerCase()} group and ${after} months for the ${comparison.toLowerCase()} group.`,
      formula:`${before} − ${after} = ${fixed(b.gap)} months`,
      explain:'The median marks the halfway point on each curve. The event here is cancer worsening or death, whichever comes first.',
      also:{label:'Uncertainty around the medians',formula:first.pfs95.map(range=>range.map(n=>fixed(n)).join('–')).join(' and ')+' months',
        why:'These are the reported 95% confidence intervals for the two separate medians. Their endpoints cannot simply be subtracted to give an interval for the difference.'},
      limit:`The ${fixed(b.gap)} months compare groups. We cannot say how much time any one person gained. Overall survival still needed more follow-up.`,
      refs:[
        here(first.source,'Find the paragraph with “Median PFS” in the FDA summary. Each median has its own interval.'),
        here('oncology-04','The NCI dictionary explains what progression-free survival measures.')
      ]
    },
    {
      title:'Did the planned test pass?',report:`${plan.year} · Data through ${date(plan.cutoff)}`,
      reported:`The report gives a one-sided p value of ${fixed(published.p,4)} for overall survival. The test required a value below ${fixed(published.alpha,4)} to establish superiority.`,
      formula:compare(published.p,published.alpha,4),
      explain:'The p value exceeds the required threshold. The planned test did not establish a difference in overall survival.',
      also:{label:'Why the film uses fewer digits',formula:compare(c.p,c.alpha,3),
        why:'The abstract rounds both values to three decimal places. The comparison comes out the same at either precision.'},
      limit:`This does not establish equality either. The first group’s median was still unknown. We cannot compare it numerically with the other group’s ${fixed(c.medians[1])} months.`,
      refs:[
        here(published.source,'In Results, the paragraph citing Figure 2 gives the p value and threshold to four decimal places.'),
        here(plan.source,'The abstract gives the rounded values and the medians under Findings.')
      ]
    },
    {
      title:'What changed at five years?',report:`${later.year} · Data through ${date(later.cutoff)}`,
      reported:`At five years the estimated share alive was ${u}% in the ${drug.toLowerCase()} group and ${v}% in the ${comparison.toLowerCase()} group.`,
      formula:`${u}% − ${v}% = ${fixed(e.gap)} percentage points`,
      explain:'Subtract the percentages at the same point in time. The paper used survival curves, so we cannot recover exact headcounts from these estimates.',
      also:{label:'Later changes in treatment',formula:`${within} + ${outside} = ${e.switched} of ${m} ≈ ${later.effectiveCrossoverPercent}%`,
        why:`Of the ${m} originally assigned to chemotherapy, ${within} later received immunotherapy within the trial and ${outside} outside it. The earlier report counted ${plan.crossed} in total.`},
      limit:'This later comparison was exploratory. It cannot change the planned test or tell us what would have happened if no one had changed treatment.',
      refs:[
        here('oncology-27','See Figure 1B for overall survival and Statistical analysis for the limits of this comparison.'),
        here(later.source,'The abstract gives the five-year estimates and both counts under Results.'),
        here(plan.source,'Findings gives the earlier count for people who later received immunotherapy.')
      ]
    },
    {
      title:'Does survival establish a cure?',report:`${first.year}–${later.year} · ${d.trial}`,
      reported:'One trial measured time before progression or death and time until death from any cause. The last two reports looked at overall survival at different dates.',
      formula:`${reports.length} reports · 1 trial · ${z.outcomes.length} outcomes`,
      explain:`Count each of the two survival measures once. The reports use ${pfs} for progression-free survival and ${os} for overall survival.`,
      also:{label:'One result that changed',formula:`Not reached → ${fixed(later.osMonths[0])} months`,
        why:`The ${drug.toLowerCase()} group’s median overall survival became estimable with longer follow-up. An unreached median has no numerical value to subtract.`},
      limit:'A person can be alive at five years and still have cancer. These records cannot show that cancer has disappeared and will never return.',
      refs:[
        here('oncology-06','The section on remission and cure explains why follow-up matters.'),
        here(first.source,'The FDA names both main outcomes and describes the early evidence.'),
        here(plan.source,'Findings reports that the first group’s median was still unreached.'),
        here(later.source,'Results gives the later estimate for the same group.')
      ]
    }
  ]
  return Object.fromEntries(rows.map((row,i)=>['B'+i,{code:'B'+i,clip:'reading-'+(i+1),...row}]))
}

export const checks=readingChecks()


// Each figure answer is prewritten against the fixed publication record.
// It can be read aloud by the local guide. Numbers are never accepted from
// a viewer, a draft, dictation or a URL.
function reviewed(row,heading,text,extra=[]){
  const refs=[...new Set([...row.refs.map(r=>r.id),...extra])]
  requireValue(text.length<=340&&/^[^<>]+$/.test(text),'unexpected speech fragment')
  return {heading,text,clip:row.clip,refs}
}
export function checkNotes(d=trial){
  const rows=readingChecks(d)
  const {B0,B1,B2,B3,B4}=rows
  const {planned,extended}=d
  const [a,b]=extended.crossed
  const changes=checkReading(3,d)
  const low=fixed(planned.alpha,3)
  const p=fixed(planned.p,3)
  const exact=fixed(planned.fullText.p,4)
  const rule=fixed(planned.fullText.alpha,4)
  return {
    tally:reviewed(B0,'How the two groups add up',B0.formula+'. '+B0.explain),
    split:reviewed(B0,B0.also.label,B0.also.formula+'. '+B0.also.why),
    difference:reviewed(B1,'Difference between group medians',B1.formula+'. '+B1.limit),
    intervals:reviewed(B1,'Two separate intervals','The intervals are '+B1.also.formula+'. '+B1.also.why),
    ci:reviewed(B1,'What 95% refers to','A confidence interval shows uncertainty in a group estimate. Imagine repeating a study many times under the same assumptions. About 95% of intervals made this way would cover the true value. They do not tell us where 95% of individual times fall.',['oncology-29']),
    precision:reviewed(B2,'Two levels of precision',`The full report compares ${exact} with a threshold of ${rule}. The abstract rounds those to ${p} and ${low}. Both comparisons lead to the same conclusion. The planned test did not establish superior overall survival.`),
    pvalue:reviewed(B2,'What a p value means',`Assume no difference and the model used by the researchers. A p value measures how often a result at least this extreme would occur under those assumptions. Here the rounded value was ${p}, above the required ${low}. It cannot tell you the chance that a conclusion is true.`,['oncology-28']),
    meaning:reviewed(B2,'A threshold set in advance',`The researchers set a rule for the comparison before seeing the result. The p value had to be below ${rule}. They got ${exact}. Even a different rule that might give another conclusion cannot be substituted after seeing the figures.`,['oncology-28']),
    points:reviewed(B3,'Subtract at the same time point',B3.formula+'. '+B3.explain),
    switched:reviewed(B3,'Why the denominator is '+changes.denominator,`The later report counts ${a} within the study and ${b} outside it. Add them to get ${changes.switched}, then divide by the ${changes.denominator} people originally assigned to chemotherapy. That gives about ${fixed(100*changes.switched/changes.denominator)}%, which the paper rounds to ${extended.effectiveCrossoverPercent}%.`),
    dates:reviewed(B3,'A different date for each count',`The planned analysis with data through ${date(planned.cutoff)} counted ${planned.crossed}. At ${date(extended.cutoff)}, the total was ${changes.switched}. Both counts refer to changes in treatment among the same ${changes.denominator} people originally assigned to chemotherapy.`),
    repeat:reviewed(B3,'Why the original test still stands','The authors followed the same groups for longer and described what they saw. They had already completed the planned statistical test. The later report adds information about five years of follow-up. It cannot replace that test.'),
    bound:reviewed(B4,'Counting the outcomes',B4.explain+' '+B4.limit),
    later:reviewed(B4,'Why a median appeared later',`At the first overall survival analysis, the authors could not estimate a time when half the first group would still be alive. With more follow-up they could. Their later estimate was ${fixed(extended.osMonths[0])} months. Subtracting zero from that value would be misleading.`)
  }
}
