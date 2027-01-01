import {inquiries} from '../src/inquiry.js'
import {depthRequest,initialDepth,advanceDepth,depthSteps,isDepth} from '../src/depth.js'
import {DatabaseSync} from 'node:sqlite'
import {normalize,duration,offset,modes,frame,result} from '../src/model.js'

function fail(status,message){throw Object.assign(new Error(message),{status})}
const iso=t=>new Date(t).toISOString()
export class Ledger {
  constructor(file,clock=Date.now){
    this.clock=clock
    this.db=new DatabaseSync(file)
    this.db.exec('CREATE TABLE IF NOT EXISTS jobs (num INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL)')
    this.put=this.db.prepare('UPDATE jobs SET data=? WHERE num=?')
    this.one=this.db.prepare('SELECT data FROM jobs WHERE num=?')
    this.active=this.db.prepare('SELECT data FROM jobs ORDER BY num DESC LIMIT 1')
    this.history=this.db.prepare('SELECT data FROM jobs ORDER BY num DESC LIMIT 100')
    this.add=this.db.prepare('INSERT INTO jobs(data) VALUES (?)')
    this.tick()
  }
  close(){this.db.close()}
  _save(job){this.put.run(JSON.stringify(job),job.num)}
  _new(request,now,series=null,speed=1){
    const num=this.add.run('{}').lastInsertRowid
    const job={id:'M-'+String(num).padStart(4,'0'),num,request,status:'running',at:now,elapsed:0,speed,startedAt:iso(now),events:[{at:iso(now),type:'accepted',elapsed:0}]}
    if(isDepth(request))job.depth=initialDepth(request)
    if(series)job.series={...series,id:series.id||job.id}
    if(series?.investigation)job.events.push({at:iso(now),type:'selection',label:'Archive search · '+request.year+' selected',elapsed:0})
    this._save(job)
    return job
  }
  create(packet){
    if(isDepth(packet))return this._begin(depthRequest(packet))
    if(packet&&Object.hasOwn(packet,'find')){
      const {investigation,requests}=inquiries(packet)
      const [first,...upcoming]=requests
      return this._begin(first,{position:1,total:requests.length,upcoming,investigation})
    }
    return this._begin(normalize(packet))
  }
  playlist(packet){
    if(!Array.isArray(packet?.requests) || Object.keys(packet).length!==1 || packet.requests.length<2 || packet.requests.length>8)fail(400,'Choose 2 to 8 playback requests')
    const [first,...upcoming]=packet.requests.map(normalize)
    return this._begin(first,{position:1,total:packet.requests.length,upcoming})
  }
  _begin(request,series){
    // Let elapsed playback finish before checking whether a new request fits.
    this.tick()
    this.db.exec('BEGIN IMMEDIATE')
    try{
      const row=this.active.get()
      const latest=row&&JSON.parse(row.data)
      if(latest && ['running','paused'].includes(latest.status)) fail(409,'One run is already active. Finish or cancel it first.')
      const job=this._new(request,this.clock(),series)
      this.db.exec('COMMIT')
      return job
    }catch(error){this.db.exec('ROLLBACK');throw error}
  }
  tick(){
    const row=this.active.get()
    if(!row)return null
    let job=JSON.parse(row.data)
    const now=this.clock()
    // A Mac may have slept through several exhibits. Carry over the elapsed
    // time and make each report and its successor durable together.
    while(job.status==='running'){
      const was=job.id
      job=this._advance(job,now)
      if(job.id===was)break
    }
    return job
  }
  _observe(job,at){
    if(!job.depth)return []
    // Keep an immutable event for every observation. A replay of an
    // earlier step changes the visible prefix, never the recorded history.
    const count=job.depth.trace.length
    job.depth=advanceDepth(job.depth,job.elapsed)
    return job.depth.trace.slice(count).map((point,i)=>({
      type:'comparison',at:at(point.time),elapsed:point.time,number:count+i+1,
      label:point.length.toFixed(1)+' m · '+point.percent.toFixed(2)+'% remains',
      ...point
    }))
  }
  _advance(job,now){
    const {mode}=job.request
    const prev=job.elapsed
    job.elapsed=Math.min(duration(mode),prev+Math.max(0,now-job.at)/1000*job.speed)
    let changed=false
    const arrival=sec=>iso(job.at+(sec-prev)*1000/job.speed)
    const updates=this._observe(job,arrival)
    for(let i=1;i<6;i++){
      const sec=offset(mode,i)
      if(prev<sec && sec<=job.elapsed){
        updates.push({at:arrival(sec),type:'step',step:i,label:(job.depth?depthSteps:modes[mode].short)[i],elapsed:sec})
      }
    }
    if(updates.length){
      updates.sort((a,b)=>a.elapsed-b.elapsed||Number(a.type!=='step')-Number(b.type!=='step'))
      job.events.push(...updates)
      changed=true
    }
    if(job.elapsed===duration(mode)){
      job.status='completed'
      job.finishedAt=arrival(job.elapsed)
      job.result=result(job.request,job.depth)
      job.events.push({at:job.finishedAt,type:'completed',elapsed:job.elapsed})
      changed=true
      if(job.series?.upcoming.length){
        const {id,total,position,investigation,upcoming:[next,...rest]}=job.series
        job.series.upcoming=[]
        this.db.exec('BEGIN IMMEDIATE')
        try {
          const following=this._new(next,Date.parse(job.finishedAt),{id,total,position:position+1,upcoming:rest,...(investigation?{investigation}:{})},job.speed)
          job.series.nextId=following.id
          this._save(job)
          this.db.exec('COMMIT')
          return following
        }catch(error){this.db.exec('ROLLBACK');throw error}
      }
    }
    job.at=now
    if(changed)this._save(job)
    return job
  }
  get(id){
    const latest=this.tick()
    if(id===undefined || latest?.id===id)return latest
    if(!/^M-[0-9]{4,12}$/.test(id))fail(404,'Unknown run')
    const row=this.one.get(Number(id.slice(2)))
    if(!row)fail(404,'Unknown run')
    const j=JSON.parse(row.data)
    if(j.id!==id) fail(404,'Unknown run')
    return j
  }
  list(){
    const last=this.tick()
    return this.history.all().map(row=>{
      const j=JSON.parse(row.data)
      const {id,request,startedAt,status,finishedAt,series}=j.id===last?.id?last:j
      return {id,request,startedAt,status,finishedAt,...(series?{seriesId:series.id}:{}),...(series?.investigation?{find:'first-crossing'}:isDepth(request)?{find:'half-light'}:{})}
    })
  }
  action(id,{action,value}){
    const job=this.tick()
    if(!job || id!==job.id)fail(409,'Only the current run accepts controls')
    const {mode}=job.request
    if(!['paused','running'].includes(job.status))fail(409,'This run has ended. Start a new run to replay it.')
    if(action==='pause' && job.status==='running')job.status='paused'
    else if(action==='resume' && job.status==='paused')job.status='running'
    else if(action==='cancel'||(action==='finishList'&&job.series?.upcoming.length)){
      if(action==='cancel')job.status='canceled'
      if(job.series?.upcoming.length){
        job.series.skipped=job.series.upcoming.length
        job.series.upcoming=[]
      }
    }
    else if(action==='speed' && [.25,.5,1,2,4,8].includes(value))job.speed=value
    else if(action==='seek' && Number.isInteger(value) && value>=0 && value<6)job.elapsed=offset(mode,value)
    else fail(400,'Unknown action, value or state')
    job.at=this.clock()
    if(action==='cancel')job.finishedAt=iso(job.at)
    job.events.push({at:iso(job.at),type:action,elapsed:job.elapsed,...(['seek','speed'].includes(action)?{value}:{})})
    if(action==='seek'&&job.depth)job.events.push(...this._observe(job,()=>iso(job.at)))
    this._save(job)
    return job
  }
}
export function project(job){
  if(!job)return null
  const {num,at,...rest}=job
  const s=frame(job)
  return {...rest,...(s.depth?{depth:s.depth}:{}),step:s.step,stepName:(s.depth?depthSteps:modes[s.mode].short)[s.step],duration:s.total,...(s.mode==='archive'?{stageReached:s.step-1<0?null:s.step-1}:{})}
}
