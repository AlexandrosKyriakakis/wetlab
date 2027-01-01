import {existsSync,mkdirSync,renameSync,writeFileSync,readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {visitEdition,visitTitle,visitRequest,programme,visitSeconds,totalVisitSeconds,completeVisitRequest,completeTitle,completeVisitSeconds} from '../src/visit/program.js'
import {entryFor} from '../src/visit/lessons.js'
import {visitHTML,visitMarkdown,stageMD} from '../src/visit/report.js'
import {makeReading,advanceReading} from './readings.mjs'
import {result} from '../src/model.js'
import {reportQueue} from './report-queue.mjs'
import tracks from '../src/visit/voice-index.json' with {type:'json'}

const iso=t=>new Date(t).toISOString()
const name=n=>'V-'+String(n).padStart(4,'0')
const digest=obj=>createHash('sha256').update(JSON.stringify(obj)).digest('hex')
function error(status,message,extra={}){throw Object.assign(new Error(message),{status,...extra})}
function write(file,content){
  const tmp=file+'.'+process.pid+'.partial'
  writeFileSync(tmp,content,{mode:0o600})
  renameSync(tmp,file)
}
let library
function volume(){
  if(library)return library
  const folder=fileURLToPath(new URL('../references/',import.meta.url))
  const entries=programme.map(row=>{
    const entry=entryFor(row)
    if(row.request&&row.step===0)entry.example=row.request
    if(row.mode&&row.mode!=='archive'&&row.step===5)entry.result=result(row.request)
    return {...entry,narrationSha256:tracks[row.clip].sha256}
  })
  const ids=[...new Set(entries.flatMap(e=>e.refs))]
  const refs=new Map()
  for(const d of readdirSync(folder)){
    const path=join(folder,d,'index.json')
    if(!existsSync(path))continue
    for(const {id,url,publisher,title,locator} of JSON.parse(readFileSync(path,'utf8'))){
      if(ids.includes(id))refs.set(id,{id,url,publisher,title,locator})
    }
  }
  if(ids.some(id=>!refs.has(id)||!/^https?:\/\//.test(refs.get(id).url)))throw Error('Visit contains an unknown reference')
  library={entries,sources:ids.map(id=>refs.get(id))}
  return library
}
function projection(row,time){
  const {through,...data}=row
  const elapsed=row.status==='interrupted'?through:Math.max(through,Math.min(row.seconds,(time-Date.parse(row.startedAt))/1000))
  return {...data,elapsed}
}
function pack(row,time,book,review){
  const entries=book.entries.slice(0,row.index).map(e=>({...e,filedAt:iso(Date.parse(row.startedAt)+e.end*1000)}))
  const ids=new Set(entries.flatMap(e=>e.refs))
  return {...projection(row,time),entries,sources:book.sources.filter(s=>ids.has(s.id)),review}
}

// A visit owns no devices or open-ended instructions. Only the presentation
// clock advances. Its fixed clinical reading has its own ID, clock and drafts.
export class Visits {
  constructor(room,{directory=null}={}){
    this.room=room
    this.directory=directory
    this.original=null
    const db=room.db
    db.exec('CREATE TABLE IF NOT EXISTS visits (n INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL, book TEXT NOT NULL)')
    this.reports=reportQueue(db,'visits',this.directory)
    this.add=db.prepare("INSERT INTO visits(data,book) VALUES ('{}',?)")
    this.save=db.prepare('UPDATE visits SET data=? WHERE n=?')
    this.top=db.prepare('SELECT data,n FROM visits ORDER BY n DESC LIMIT 1')
    this.one=db.prepare('SELECT data,book FROM visits WHERE n=?')
    this.all=db.prepare('SELECT data FROM visits ORDER BY n DESC LIMIT 100')
    this.tick()
  }
  archived(row,active=false){
    const key=row.id+'/'+row.bookSha256+'/'+row.seconds
    if(active&&this.original?.key===key)return this.original.book
    const source=this.one.get(Number(row.id.slice(2)))?.book
    if(!source)return null
    let book
    try{book=JSON.parse(source)}catch{return null}
    if(digest(book)!==row.bookSha256||!Array.isArray(book?.entries)||!Array.isArray(book?.sources))return null
    let previous=0
    for(const e of book.entries){
      if(!e||!Number.isFinite(e.end)||e.at!==previous||e.end<=previous||!Array.isArray(e.refs))return null
      previous=e.end
    }
    if(previous!==row.seconds||row.index>book.entries.length)return null
    if(active)this.original={key,book}
    return book
  }
  export(row,time,review,active=true){
    const key=[row.id,row.index,row.status,review?.events.length,review?.status,review?.intro?.items.length].join('/')
    if(!this.directory||active&&key===this.lastExport)return true
    const n=Number(row.id.slice(2))
    const ok=this.reports.publish(n,()=>{
      const book=this.archived(row,active)
      if(!book)throw Error('Missing archived visit')
      // Output status is temporary and lives only in the live API.
      const report=review?{...review}:null
      if(report)delete report.files
      const doc=pack(row,time,book,report)
      const dir=join(this.directory,row.id)
      mkdirSync(dir,{recursive:true,mode:0o700})
      for(const entry of doc.entries.filter(e=>e.card)){
        const file=join(dir,'Stage-'+entry.card.stage+'.md')
        if(!existsSync(file))write(file,stageMD(doc,entry))
      }
      write(join(dir,'Visit.html'),visitHTML(doc))
      write(join(dir,'Visit.md'),visitMarkdown(doc))
      write(join(dir,'timeline.json'),JSON.stringify(doc,null,2)+'\n')
    })
    if(active)this.lastExport=ok?key:''
    return ok
  }
  create(packet){
    const extended=packet?.intro===completeVisitRequest.intro
    const request=extended?completeVisitRequest:visitRequest
    if(!packet||typeof packet!=='object'||Array.isArray(packet)||
       !Object.keys(request).every(k=>Object.hasOwn(packet,k)&&packet[k]===request[k])||
       Object.keys(packet).length!==Object.keys(request).length)error(400,'Choose the fixed first visit with or without the illustrated introduction')
    this.tick()
    const {db,clock}=this.room,book=volume(),now=clock()
    let row
    db.exec('BEGIN IMMEDIATE')
    try{
      const record=this.top.get(),active=record&&JSON.parse(record.data)
      if(active&&!['completed','interrupted'].includes(active.status))error(409,'A visit is already under way.',{active:active.id})
      const n=this.add.run(JSON.stringify(book)).lastInsertRowid
      row={id:name(n),request,edition:visitEdition,title:extended?completeTitle:visitTitle,bookSha256:digest(book),
        startedAt:iso(now),seconds:visitSeconds,total:extended?completeVisitSeconds:totalVisitSeconds,status:'presenting',index:0,count:0,through:0,studyId:null}
      this.save.run(JSON.stringify(row),n)
      db.exec('COMMIT')
    }catch(err){db.exec('ROLLBACK');throw err}
    const ok=this.export(row,now,null)
    return {...projection(row,now),files:ok?'ready':'retrying'}
  }
  // Saving the link and the new reading in a single transaction prevents a
  // duplicate review after a restart. An independent review keeps its turn.
  handoff(n,now){
    const {room}=this,{db}=room
    room.tick()
    let row
    db.exec('BEGIN IMMEDIATE')
    try{
      row=JSON.parse(this.one.get(n).data)
      if(!row.studyId){
        const active=room.top.get(),prior=active&&JSON.parse(active.data)
        if(prior?.status==='running'){
          row.status='waiting'
        }else{
          const start=Date.parse(row.startedAt)
          const due=Math.max(start+row.seconds*1000,prior?Date.parse(prior.completedAt||prior.interruptedAt)||0:0)
          const index=room.add.run().lastInsertRowid
          const review=advanceReading(makeReading(index,due,row.request?.intro===completeVisitRequest.intro),now)
          review.visitId=row.id
          room.save.run(JSON.stringify(review),index)
          row.status='reading'
          row.studyId=review.id
          row.studyAt=review.startedAt
          row.total=(due-start)/1000+(review.programmeSeconds??review.total)
        }
        this.save.run(JSON.stringify(row),n)
      }
      db.exec('COMMIT')
    }catch(err){db.exec('ROLLBACK');throw err}
    return row
  }
  tick(){
    const record=this.top.get()
    if(!record)return null
    const now=this.room.clock()
    let row=JSON.parse(record.data)
    this.reports.retry(record.n,old=>this.export(old,now,old.studyId?this.room.get(old.studyId):null,false))
    if(['completed','interrupted'].includes(row.status)&&this.lastExport?.startsWith(row.id+'/'))return {...projection(row,now),files:'ready'}
    const interrupt=reason=>{
      row.status='interrupted'
      row.interruptedAt=iso(now)
      row.reason=reason
      this.save.run(JSON.stringify(row),record.n)
    }
    if(['presenting','waiting'].includes(row.status)){
      const book=this.archived(row,true)
      if(!book||row.edition!==visitEdition){
        interrupt('This version cannot continue the original presentation. Filed items and essays are preserved.')
      }else{
        const elapsed=projection(row,now).elapsed,before=row.index
        while(row.index<book.entries.length&&elapsed>=book.entries[row.index].end){
          const e=book.entries[row.index++]
          row.through=e.end
          if(e.card)row.count++
        }
        if(row.index!==before)this.save.run(JSON.stringify(row),record.n)
      }
    }
    if(!row.studyId&&row.status!=='interrupted'&&row.through>=row.seconds){
      if(row.status!=='waiting'||this.room.tick()?.status!=='running')row=this.handoff(record.n,now)
    }
    const review=row.studyId?this.room.get(row.studyId):null
    if(row.status==='reading'&&review?.status==='completed'){
      row.status='completed'
      row.completedAt=review.completedAt
      this.save.run(JSON.stringify(row),record.n)
    }
    if(row.status==='reading'&&review?.status==='interrupted'){
      interrupt('The linked reading stopped after a change of edition. Filed items and essays are preserved.')
    }
    const ok=this.export(row,now,review)
    return {...projection(row,now),files:ok?'ready':'retrying'}
  }
  list(){
    this.tick()
    return this.all.all().map(({data})=>{
      const {id,status,startedAt,completedAt,title,count,studyId}=JSON.parse(data)
      return {id,status,startedAt,completedAt,title,count,studyId}
    })
  }
  get(id,full=false){
    if(!/^V-\d{4,12}$/.test(id))error(404,'Unknown visit')
    const current=this.tick()
    if(!full&&current?.id===id)return current
    const rec=this.one.get(Number(id.slice(2)))
    if(!rec)error(404,'Unknown visit')
    const data=JSON.parse(rec.data)
    if(data.id!==id)error(404,'Unknown visit')
    const now=this.room.clock(),retry=current?.id!==id&&this.reports.pending(Number(id.slice(2)))
    const reading=(full||retry)&&data.studyId?this.room.get(data.studyId):null
    const files=current?.id===id?current.files:!retry||this.export(data,now,reading,false)?'ready':'retrying'
    if(!full)return {...projection(data,now),files}
    const book=this.archived(data)
    if(!book)error(409,'This visit’s original record could not be verified. The saved essays are still available.')
    return {...pack(data,now,book,reading),files}
  }
}
