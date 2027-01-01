// Published aggregates only. Shape and colour identify the same two groups
// throughout. The plots show the reported estimates, never a fitted curve.
import {trial} from '../trial-data.js'

const {initial,planned,extended}=trial
const early='FDA · '+initial.year,final='Diaz et al. · '+planned.year,late='André et al. · '+extended.year
const stages=['Request','Study group','First report','Planned test','Follow-up','Conclusion']
const questions=[
  'What changed with longer follow-up?',
  'Who took part in the trial?',
  'How long until progression or death?',
  'What did the planned analysis find?',
  'What did longer follow-up add?',
  'What can the reports tell us?'
]
const night={paper:'#0a1d29',ink:'#f4f8f7',muted:'#b0c6d1',rule:'#375060',field:'#112f3c',a:'#76f2d0',b:'#ffc683'}
const day={paper:'#f1f3ee',ink:'#0c2935',muted:'#415968',rule:'#bdc9c7',field:'#dde7e3',a:'#006a61',b:'#a04d16'}
const index=s=>Math.max(0,Math.min(5,s.step|0))
const stage=k=>k?'Chapter '+(k-1)+'    /    '+stages[k]:'Review request'
const months=n=>n===null?'Not reached':n.toFixed(1)+' months'
const percent=n=>n.toFixed(1)+'%'
const ci=(pair,digits)=>pair.map(n=>n.toFixed(digits)).join('–')

function state(s){
  if(s.status==='reference')return 'REFERENCE'
  if(s.status==='canceled')return 'CANCELED'
  if(s.status==='completed'||s.step===5&&s.progress>=1)return 'COMPLETE'
  if(s.status==='paused')return 'PAUSED'
  return s.playing||s.status==='running'?'PLAYING':'READY'
}

function sheet(g,theme=night,width=1280,height=720){
  const {paper,ink,rule,a,b}=theme
  g.save()
  const text=(v,x,y,size,col=ink,weight=500,align='left',face='Arial')=>{
    g.fillStyle=col
    g.font=weight+' '+size+'px '+face
    g.textAlign=align
    g.textBaseline='alphabetic'
    g.fillText(String(v),x,y)
  }
  const title=(v,x,y,size,col=ink)=>text(v,x,y,size,col,700,'left','Georgia')
  const box=(x,y,w,h,c=rule)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const point=(i,x,y,r=10)=>{
    if(i)box(x-r,y-r,2*r,2*r,b)
    else {g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=a;g.fill()}
  }
  const diamond=(x,y,r)=>{
    g.save();g.translate(x,y);g.rotate(Math.PI/4)
    box(-r,-r,2*r,2*r,ink)
    g.restore()
  }
  const group=(i,x,y,size=31)=>{
    point(i,x+10,y-size*.36)
    text(trial.groups[i],x+37,y,size,ink,600)
  }
  box(0,0,width,height,paper)
  return {...theme,text,title,box,point,group,diamond}
}

function spread(g,k,theme){
  const p=sheet(g,theme)
  const {text,box,a,muted}=p
  text('MONETA    /    '+trial.trial,52,60,27,a,700)
  text(stage(k).toUpperCase(),1228,60,25,muted,600,'right')
  box(52,89,1176,2)
  p.end=(source,note)=>{
    box(52,629,1176,2)
    text(source,52,683,25,a,600)
    text(note,1228,683,25,muted,500,'right')
    g.restore()
  }
  return p
}

function cover(g,p,canceled){
  const {title,text,box,a,b,ink,paper,muted}=p
  text('PUBLISHED EVIDENCE',52,180,26,a,700)
  title('What changed with',52,287,68)
  title('longer follow-up?',52,373,68)
  text('Three reports from one clinical trial.',52,478,35,muted)
  text(canceled?'Review canceled':trial.registry,52,549,29,ink,600)
  // Three overlapping report covers. No marks depict participants or data.
  const [name,number]=trial.trial.split('-')
  for(const [i,color] of [b,a,ink].entries()){
    g.save()
    g.translate(969,363)
    g.rotate((i-1)*.20)
    const x=-117+(i-1)*46
    box(x-4,-176,257,352,paper)
    box(x,-172,249,344,color)
    box(x+18,-172,3,344,paper)
    box(x+40,-136,182,6,paper)
    text(name,x+40,-75,33,paper,700)
    title(number,x+38,1,76,paper)
    box(x+40,101,182,2,paper)
    text('TRIAL REVIEW',x+40,136,22,paper,700)
    g.restore()
  }
  p.end('Trial archive','Group summaries only')
}

function population(p){
  const {text,title,group,box,muted,a,b}=p
  title('Who took part?',52,184,65)
  text(trial.scope,52,246,32,muted)
  text(trial.total,64,448,115,undefined,700)
  text('Randomly assigned',68,504,30,muted)
  box(367,428,86,4)
  box(451,351,4,158)
  for(const i of [0,1]){
    const y=351+i*158
    box(452,y-2,108,4,i?b:a)
    text(trial.assigned[i],592,y+23,72,i?b:a,700)
    group(i,790,y+13,39)
  }
  p.end(early+'    /    André et al. · '+initial.year,trial.registry)
}

function glossary(p){
  const {title,text,box,muted,a}=p
  title('Two measures of time',52,184,62)
  text('Both start at random assignment.',52,243,33,muted)
  box(52,286,1176,2)
  for(const [i,short,long,note] of [
    [0,'PFS','Progression-free survival','Time to disease progression or death, whichever came first.'],
    [1,'OS','Overall survival','Time to death from any cause.']
  ]){
    const y=373+i*158
    text(short,55,y+20,70,a,700)
    text(long,282,y,39,undefined,700)
    text(note,282,y+54,32,muted)
    if(!i)box(52,458,1176,2)
  }
  p.end('NCI · Dictionary of Cancer Terms','Reading the endpoints')
}

function progression(p){
  const {title,text,group,box,point,ink,muted,a,b}=p
  title('Progression-free survival',52,176,60)
  text('Time to disease progression or death, whichever came first.',52,231,32,muted)
  text('MONTHS',353,302,23,muted,700)
  text('MEDIAN',992,302,23,muted,700,'right')
  text('95% INTERVAL',1228,302,23,muted,700,'right')
  const x=n=>355+n*14
  for(let n=0;n<=36;n+=6){
    box(x(n),325,2,204)
    text(n,x(n),570,25,muted,500,'center')
  }
  for(const i of [0,1]){
    const y=376+i*103,range=initial.pfs95[i],median=initial.pfsMonths[i],color=i?b:a
    group(i,52,y+11)
    box(x(range[0]),y-3,x(range[1])-x(range[0]),6,color)
    for(const v of range)box(x(v)-2,y-13,4,26,color)
    point(i,x(median),y,12)
    text(median.toFixed(1),992,y+15,46,color,700,'right')
    text(ci(range,1),1228,y+11,32,ink,500,'right')
  }
  p.end(early,'Points show medians. Lines show 95% confidence intervals.')
}

function hazard(p,first){
  const {title,text,box,muted,a,ink}=p
  const d=first?initial:planned,value=first?d.pfsHR:d.osHR
  title(first?'Progression-free survival':'Overall survival',52,173,60)
  text(trial.groups[0]+' versus '+trial.groups[1].toLowerCase(),52,230,33,muted)
  text('HAZARD RATIO',54,317,24,muted,700)
  text(value.toFixed(2),50,420,92,a,700)
  text('95% CI    '+ci(d.hr95,2),54,478,31,ink,600)
  const x=n=>444+n*610,y=397
  for(let n=0;n<=6;n++){
    const t=x(n/5)
    box(t-1,304,n===5?4:2,160,n===5?muted:p.rule)
    text((n/5).toFixed(1),t,507,26,muted,500,'center')
  }
  box(x(d.hr95[0]),y-3,x(d.hr95[1])-x(d.hr95[0]),6,a)
  for(const v of d.hr95)box(x(v)-2,y-16,4,32,a)
  p.diamond(x(value),y,12)
  text('A hazard ratio of 1 means equal event rates among those still at risk.',52,585,31,ink)
  p.end(first?early:final,'CI    /    Confidence interval')
}

function plannedAnalysis(p){
  const {title,text,box,muted,field,group,a}=p
  title('Overall survival',52,176,61)
  text('The final planned analysis did not meet its preset threshold.',52,233,32,muted)
  box(52,278,1176,162,field)
  text('ONE-SIDED P-VALUE',330,329,25,muted,700,'center')
  text('PRESET THRESHOLD',950,329,25,muted,700,'center')
  text(planned.p.toFixed(3),330,412,77,a,700,'center')
  text('>',640,392,69,muted,500,'center')
  text(planned.alpha.toFixed(3),950,412,77,undefined,700,'center')
  for(const i of [0,1]){
    const x=54+606*i
    group(i,x,511,30)
    text('Median',x,579,31,muted)
    text(months(planned.osMonths[i]),x+134,580,39,undefined,600)
  }
  p.end(final,'P-value and threshold rounded as in the abstract')
}

function followUp(p,fiveYears){
  const {title,text,box,group,point,a,b,muted}=p
  title(fiveYears?'Overall survival at five years':'Median overall survival',52,179,59)
  text(fiveYears?'Estimated share alive five years after assignment, by original group.':'The exploratory follow-up gives a median for both groups.',52,236,32,muted)
  const values=fiveYears?extended.fiveYearPercent:extended.osMonths
  const x=n=>380+n*6
  for(let n=0;n<=100;n+=25){
    box(x(n),308,2,219)
    text(n+(fiveYears?'%':''),x(n),572,26,muted,500,'center')
  }
  for(const i of [0,1]){
    const y=361+i*112,v=values[i],col=i?b:a
    group(i,52,y+12,33)
    box(x(0),y-5,x(v)-x(0),10,col)
    point(i,x(v),y,15)
    text(fiveYears?percent(v):v.toFixed(1),1228,y+19,61,col,700,'right')
  }
  if(!fiveYears)text('MONTHS',1228,303,23,muted,700,'right')
  p.end(late,fiveYears?'Exploratory analysis    /    Median follow-up of '+months(extended.followUpMonths)
    :'Online December '+extended.online.slice(0,4)+'    /    '+extended.year+' journal issue')
}

function table(p,k){
  const {title,text,box,group,a,b,muted}=p
  if(!k){
    title('Reading guide',52,175,58)
    for(let i=1;i<=5;i++){
      const y=267+81*(i-1)
      text('0'+(i-1),52,y,30,a,700)
      text(stages[i],144,y,33,undefined,600)
      text(questions[i],510,y,33,muted)
      if(i<5)box(52,y+28,1176,2)
    }
    p.end(trial.registry,'Published records only')
    return
  }
  title('Published figures',52,172,58)
  const xs=[712,1067]
  for(const i of [0,1])group(i,xs[i]-130,235,30)
  const rows=[
    [1,'Original assignment',trial.assigned,String],
    [2,'Median PFS · '+initial.year,initial.pfsMonths,months],
    [3,'Median OS · '+planned.year,planned.osMonths,months],
    [4,'Median OS · '+extended.year,extended.osMonths,months],
    [4,'Five-year OS · '+extended.year,extended.fiveYearPercent,percent]
  ]
  rows.forEach(([from,label,values,format],j)=>{
    const y=306+j*72
    box(52,y-47,1176,2)
    text(label,52,y,32,k>=from?p.ink:muted)
    for(const i of [0,1]){
      text(k>=from?format(values[i]):'—',xs[i],y,34,k>=from?(i?b:a):muted,600,'center')
    }
  })
  const credits=k<3?[early]:k===3?[early,final]:[early,final,late]
  p.end(credits.join('    /    '),k<4?'—    Awaiting review':'Group estimates')
}

function conclusion(p){
  const {title,text,box,a,field}=p
  title('What changed with follow-up?',52,172,59)
  const rows=[
    [early,'The first report compared progression-free survival.'],
    [final,'The planned survival test missed its preset threshold.'],
    [late,'Both groups now had a median survival estimate.']
  ]
  rows.forEach(([source,note],i)=>{
    const y=265+i*93
    text(source,52,y,28,a,600)
    text(note,378,y,31)
    if(i<2)box(52,y+33,1176,2)
  })
  box(52,509,1176,91,field)
  text('Group estimates cannot predict one person’s outcome.',80,568,36,undefined,600)
  p.end('NCI · Prognosis','Historical evidence    /    '+trial.registry)
}

// All three textures are redrawn from the current step, including on rewind.
export function drawTrialMonitor(g,s,showTable=false){
  const k=index(s),p=spread(g,k,night)
  if(s.status==='canceled'||!k&&!showTable)cover(g,p,s.status==='canceled')
  else if(showTable)table(p,k)
  else if(k===1)population(p)
  else if(k===2)hazard(p,true)
  else if(k===3)plannedAnalysis(p)
  else if(k===4)followUp(p,false)
  else conclusion(p)
}

export function drawTrialDell(g,s){
  const k=index(s),p=spread(g,k,day)
  if(k<=1)glossary(p)
  else if(k===2)progression(p)
  else if(k===3)hazard(p,false)
  else if(k===4)followUp(p,true)
  else table(p,k)
}

export function drawTrialTablet(g,s){
  const k=index(s)
  const {title,text,box,muted,a}=sheet(g,night,720,500)
  text('MONETA    /    LAB 01',38,56,23,a,700)
  text(s.id?'LOCAL    /    '+s.id:'LOCAL',682,56,21,muted,600,'right')
  box(38,85,644,2)
  title(trial.trial,36,177,66)
  text(questions[k],38,238,32)
  text(stage(k),38,331,31,a,600)
  text(state(s),682,331,22,muted,700,'right')
  for(let i=0;i<6;i++){
    const x=38+i*109
    box(x,358,99,8)
    if(i<=k)box(x,358,i<k?99:Math.max(4,Math.min(99,(s.progress||0)*99)),8,a)
  }
  text('Published records only',38,447,25,muted)
  text(k===0?'Request terminal':k===2||k===4?'Archive monitor':'Review desk',682,447,25,undefined,600,'right')
  g.restore()
}
