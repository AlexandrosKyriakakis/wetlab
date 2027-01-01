import {join} from 'node:path'
import {ReadingRoom} from './readings.mjs'
import {Visits} from './visits.mjs'
import {visitHTML,visitMarkdown} from '../src/visit/report.js'
import {createEssayStore} from './essays.mjs'
import {reportHTML,reportMarkdown} from '../src/trial-report.js'

export function readingAPI({runtime,reports,visitsDirectory=join(runtime,'visits'),json,ledger}){
  const room=new ReadingRoom(join(runtime,'readings.sqlite'),{directory:reports})
  const visits=new Visits(room,{directory:visitsDirectory})
  const essays=createEssayStore({directory:join(runtime,'essays')})
  const watching=new Set()
  let sent,prev=0
  const send=job=>'data: '+JSON.stringify(job)+'\n\n'
  function pulse(force=false){
    const now=Date.now()
    visits.tick()
    const job=room.tick()
    const key=job?.id+'.'+job?.events.length+'-'+job?.files+'-'+job?.status+'-'+job?.intro?.items.length
    if(!force&&sent===key&&now-prev<15000)return
    const line=sent!==key||force||job?.status==='running'?send(job):': ping\n\n'
    sent=key
    for(const res of watching)if(!res.writableNeedDrain)res.write(line)
    prev=now
  }
  const interval=setInterval(()=>{
    try{pulse()}catch{for(const res of watching)res.end()}
  },450)
  function begin(res,packet){
    try{
      const visit=visits.create(packet)
      res.setHeader('Location','/api/visits/'+visit.id)
      json(res,visit,202)
    }catch(e){
      if(e.active)return json(res,{error:e.message,active:e.active},409)
      throw e
    }
  }
  function create(res,packet){
    try{
      const job=room.create(packet)
      pulse(true)
      res.setHeader('Location','/api/reviews/'+job.id)
      json(res,job,202)
    }catch(e){
      if(e.active)return json(res,{error:e.message,active:e.active},409)
      throw e
    }
  }
  async function route(req,res,path,body){
    const read=req.method==='GET'||req.method==='HEAD'
    if(path==='/api/visits'&&req.method==='POST')return begin(res,await body(req))
    if(read&&path==='/api/visits')return json(res,visits.list())
    if(read&&path==='/api/visits/current')return json(res,visits.tick())
    const visit=path.match(/^\/api\/visits\/(V-\d{4,12})(?:\.(html|md|json))?$/)
    if(read&&visit){
      const [,id,ext]=visit
      const job=visits.get(id,!!ext)
      if(!ext)return json(res,job)
      const type={html:'text/html',md:'text/markdown',json:'application/json'}
      const content=ext==='html'?visitHTML(job):ext==='md'?visitMarkdown(job):JSON.stringify(job,null,2)
      res.writeHead(200,{'content-type':type[ext]+'; charset=utf-8','cache-control':'no-store',
        'content-disposition':'attachment; filename="Moneta-'+id+'.'+ext+'"'})
      return res.end(content)
    }
    const review=path.match(/^\/api\/reviews\/(R-\d{4,12})(?:\.(html|md|json))?$/)
    const essay=path.match(/^\/api\/essays\/([MRV]-\d{4,12})$/)
    if(essay){
      const id=essay[1]
      if(id[0]==='R')room.get(id)
      else if(id[0]==='V')visits.get(id)
      else ledger.get(id)
      if(read)json(res,{drafts:await essays.load(id)})
      else if(req.method==='POST'){
        const input=await body(req,131072)
        if(Object.keys(input).some(k=>!['index','text','version','baseDigest'].includes(k)))return json(res,{error:'Unexpected essay field'},400)
        try{json(res,await essays.save(id,input.index,input))}
        catch(e){
          if(e.status!==409)throw e
          json(res,{current:e.current,error:e.message},409)
        }
      }else json(res,{error:'Unsupported method'},405)
      return
    }
    if(path==='/api/reviews'&&req.method==='POST')return create(res,await body(req))
    if(!read)return json(res,{error:'Unsupported method'},405)
    if(path==='/api/reviews')return json(res,room.list())
    if(path==='/api/reviews/current')return json(res,room.tick())
    if(path==='/api/reviews/live'){
      res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store','connection':'keep-alive'})
      if(req.method==='HEAD')return res.end()
      watching.add(res)
      res.on('close',()=>watching.delete(res))
      return res.write(send(room.tick()))
    }
    if(review){
      const [,id,ext]=review
      const job=room.get(id)
      if(!ext)return json(res,job)
      const type={html:'text/html',md:'text/markdown',json:'application/json'}
      const content=ext==='html'?reportHTML(job):ext==='md'?reportMarkdown(job):JSON.stringify(job,null,2)
      res.writeHead(200,{'content-type':type[ext]+'; charset=utf-8','cache-control':'no-store',
        'content-disposition':'attachment; filename="Moneta-'+id+'.'+ext+'"'})
      return res.end(content)
    }
    json(res,{error:'Unknown reading'},404)
  }
  return {route,create,begin,close(){clearInterval(interval);room.close()}}
}
