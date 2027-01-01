import {DatabaseSync} from 'node:sqlite'
import {reportQueue} from './report-queue.mjs'
import {guidedRequest} from '../src/oncology/timeline.js'
import {advanceIntro,compatible,openIntro,introTime} from './intro.mjs'
import {createHash} from 'node:crypto'
import {renameSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {caseTitle,caseQuestion,caseRequest,chapters,readDuration,positionAt,readStart,readEnd,checkReading,readRefs,edition} from '../src/reading.js'
import {trial} from '../src/trial-data.js'
import {reportHTML,reportMarkdown} from '../src/trial-report.js'

const iso=t=>new Date(t).toISOString()
const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
const name=n=>'R-'+String(n).padStart(4,'0')
function error(status,message,extra={}){throw Object.assign(new Error(message),{status,...extra})}
function recordFile(file,text){
  const tmp=file+'.'+process.pid+'.partial'
  writeFileSync(tmp,text,{mode:0o600})
  renameSync(tmp,file)
}
function verify(){
  if(trial.trial!==caseTitle||!trial.registry||chapters.length!==5)throw Error('Unexpected publication')
  for(const c of chapters){
    if(readRefs(c.sources).length!==c.sources.length)throw Error('Unresolved citations for '+c.title)
    const data=checkReading(c.stage)
    if(data.calculation!==c.calculation)throw Error('Inconsistent calculations')
  }
}
function extract(i){
  switch(i){
    case 0:return {trial:trial.trial,registry:trial.registry,scope:trial.scope,groups:trial.groups,assigned:trial.assigned,total:trial.total}
    case 1:return trial.initial
    case 2:return trial.planned
    case 3:return trial.extended
    case 4:return {publications:[trial.initial,trial.planned,trial.extended].map(r=>({source:r.source,year:r.year}))}
  }
}
// A bounded, versioned schedule for a reader. Every line refers to the
// published record. No arbitrary tasks, input data or experimental actions.
export function readingSchedule(){
  const events=[{type:'accepted',elapsed:0,label:'Received one question about a published study.'}]
  for(const c of chapters){
    const stage=c.stage,t=readStart(stage)
    const line=(type,elapsed,label)=>events.push({stage,type,elapsed,label,sources:c.sources})
    line('open',t,c.question)
    line('read',t+5,c.finding)
    line('check',t+13,c.calculation)
    line('filed',readEnd(stage),c.title+' · Record saved')
  }
  events.push({type:'completed',elapsed:readDuration,label:'Filed five chapters with the source trail.'})
  return events
}

export function makeReading(number,now,guided=false){
  verify()
  const data={id:name(number),request:caseRequest,edition,startedAt:iso(now),speed:1,status:'running',
    title:caseTitle,question:caseQuestion,timeline:'Local reading clock · seconds',total:readDuration,
    events:[],stages:[],sources:[],recordSha256:digest(trial),historyAt:0}
  if(guided){data.request=guidedRequest;openIntro(data,now)}
  return advanceReading(data,now)
}
export function advanceReading(job,now){
  if(job.status!=='running')return job
  if(job.edition!==edition||job.recordSha256!==digest(trial)||job.total!==readDuration||!compatible(job.intro)){
    if(job.intro?.status==='playing')job.intro.status='interrupted'
    job.status='interrupted'
    job.interruptedAt=iso(now)
    job.reason='This version cannot continue the original reading. Previously filed chapters and essays are preserved.'
    return job
  }
  if(job.intro){
    advanceIntro(job.intro,now)
    if(job.intro.status!=='completed')return job
  }
  const start=Date.parse(job.readingAt||job.startedAt)
  const elapsed=Math.min(readDuration,Math.max(0,job.historyAt,(now-start)/1000))
  for(const line of readingSchedule().slice(job.events.length)){
    if(line.elapsed>elapsed)break
    const at=iso(start+line.elapsed*1000),event={...line,at}
    if(line.type==='check')event.check=checkReading(line.stage)
    if(line.type==='read')event.record=extract(line.stage)
    if(line.type==='filed'){
      const c=chapters[line.stage]
      job.stages.push({...c,completedAt:at,check:checkReading(c.stage)})
      job.sources=readRefs(job.stages.flatMap(r=>r.sources))
    }
    if(line.type==='completed'){
      job.status='completed'
      job.completedAt=at
      job.conclusion=job.stages[4].finding
    }
    job.events.push(event)
    job.historyAt=line.elapsed
  }
  return job
}
export function projectReading(row,time){
  if(!row)return null
  const {historyAt,...data}=row
  if(data.intro)data.intro={...data.intro,elapsed:introTime(data.intro,time)}
  const elapsed=data.status==='interrupted'?historyAt:
    Math.max(historyAt,Math.min(data.total,(time-Date.parse(data.readingAt||data.startedAt))/1000))
  return {...data,elapsed,...positionAt(elapsed)}
}


function reportCard(item,job){
  const lines=['# '+job.title+' · '+item.title,item.completedAt+' · '+job.id+' · Stage '+item.stage,
    item.question,item.finding,'## Check',item.calculation,item.why,'## Limit',item.limit,
    '## Your essay',item.prompt,'## Sources',
    ...item.sources.map(id=>job.sources.find(r=>r.id===id)).filter(Boolean).map(r=>'- ['+r.title+']('+r.url+') · '+r.locator),
    'Local retrospective reading. All study numbers are historical group summaries.']
  return lines.join('\n\n')+'\n'
}
// Each review has its own clock. A paused optical exhibit stays paused.
export class ReadingRoom {
  constructor(file,{clock=Date.now,directory=join(dirname(file),'reviews')}={}){
    this.clock=clock
    this.directory=directory
    this.db=new DatabaseSync(file)
    this.db.exec('PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS readings (n INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL)')
    this.add=this.db.prepare("INSERT INTO readings(data) VALUES ('{}')")
    this.save=this.db.prepare('UPDATE readings SET data=? WHERE n=?')
    this.top=this.db.prepare('SELECT data,n FROM readings ORDER BY n DESC LIMIT 1')
    this.one=this.db.prepare('SELECT data FROM readings WHERE n=?')
    this.all=this.db.prepare('SELECT data FROM readings ORDER BY n DESC LIMIT 100')
    this.reports=reportQueue(this.db,'readings',this.directory)
    this.lastExport=''
    this.tick()
  }
  close(){this.db.close()}
  export(row,now,active=true){
    if(!row||!this.directory)return true
    const key=[row.id,row.events.length,row.status,row.intro?.items.length].join('-')
    if(active&&this.lastExport===key)return true
    const n=Number(row.id.slice(2)),dir=join(this.directory,row.id)
    const ok=this.reports.publish(n,()=>{
      mkdirSync(dir,{recursive:true,mode:0o700})
      const job=projectReading(row,now)
      recordFile(join(dir,'events.json'),JSON.stringify(job,null,2)+'\n')
      if(job.stages.length||job.intro||job.status==='interrupted'){
        for(const item of job.stages){
          const file=join(dir,'Stage-'+item.stage+'.md')
          if(!existsSync(file))recordFile(file,reportCard(item,job))
        }
        recordFile(join(dir,'Review.md'),reportMarkdown(job))
        recordFile(join(dir,'Review.html'),reportHTML(job))
      }
    })
    if(active)this.lastExport=ok?key:''
    return ok
  }
  tick(){
    const record=this.top.get()
    if(!record)return null
    const now=this.clock(),data=JSON.parse(record.data),count=data.events.length
    const introCount=data.intro?.items.length,prior=data.status,row=advanceReading(data,now)
    if(count!==row.events.length||row.status!==prior||row.intro?.items.length!==introCount)this.save.run(JSON.stringify(row),record.n)
    const ok=this.export(row,now)
    this.reports.retry(record.n,old=>this.export(old,now,false))
    return {...projectReading(row,now),files:ok?'ready':'retrying'}
  }
  create(packet){
    const guided=packet?.intro===guidedRequest.intro
    if(!packet||packet.mode!=='oncology'||Object.keys(packet).length!==(guided?2:1))error(400,'Only the fixed oncology reading is available here')
    this.tick()
    this.db.exec('BEGIN IMMEDIATE')
    let row
    const now=this.clock()
    try{
      const record=this.top.get(),active=record&&JSON.parse(record.data)
      if(active?.status==='running')error(409,'A reading is already in progress.',{active:active.id})
      const n=this.add.run().lastInsertRowid
      row=makeReading(n,now,guided)
      this.save.run(JSON.stringify(row),n)
      this.db.exec('COMMIT')
    }catch(err){this.db.exec('ROLLBACK');throw err}
    const ok=this.export(row,now)
    return {...projectReading(row,now),files:ok?'ready':'retrying'}
  }
  list(){
    this.tick()
    return this.all.all().map(({data})=>{
      const {id,status,startedAt,completedAt,title,stages}=JSON.parse(data)
      return {id,status,startedAt,completedAt,title,count:stages.length}
    })
  }
  get(id){
    if(!/^R-\d{4,12}$/.test(id))error(404,'Unknown reading')
    const current=this.tick()
    if(current?.id===id)return current
    const data=this.one.get(Number(id.slice(2)))?.data
    if(!data)error(404,'Unknown reading')
    const row=JSON.parse(data)
    if(row.id!==id)error(404,'Unknown reading')
    const now=this.clock()
    const ok=!this.reports.pending(Number(id.slice(2)))||this.export(row,now,false)
    return {...projectReading(row,now),files:ok?'ready':'retrying'}
  }
}
