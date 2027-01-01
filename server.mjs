import {transcript,stopVoice} from './server/dictate.mjs'
import {media} from './server/media.mjs'
import {narrate,stopNarration} from './server/narrate.mjs'
import {createServer} from 'node:http'
import {join,resolve,extname,dirname,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createReadStream,existsSync,mkdirSync,readFileSync,readdirSync,statSync} from 'node:fs'
import {readingAPI} from './server/reading-http.mjs'
import {Ledger,project} from './server/jobs.mjs'
import {rank,warm,close} from './server/semantic.mjs'

const root=dirname(fileURLToPath(import.meta.url))
const port=Number(process.env.PORT||4242), host='127.0.0.1'
const runtime=resolve(root,process.env.LAB_DATA||'.runtime')
mkdirSync(runtime,{recursive:true})
const ledger=new Ledger(join(runtime,'history.sqlite'))
const formats={'.gz':'application/octet-stream','.wav':'audio/wav','.mp3':'audio/mpeg','.css':'text/css','.js':'text/javascript','.html':'text/html','.json':'application/json','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.glb':'model/gltf-binary','.hdr':'application/octet-stream','.woff2':'font/woff2','.pdf':'application/pdf','.csv':'text/csv','.dae':'model/vnd.collada+xml','.txt':'text/plain','.md':'text/plain'}
function sources(){
  const entries=[]
  for(const category of readdirSync(join(root,'references'))){
    const base=join(root,'references',category),index=join(base,'index.json')
    if(!existsSync(index))continue
    for(const record of JSON.parse(readFileSync(index,'utf8'))){
      const path=join(base,record.local||'')
      const local=record.local && existsSync(path) && statSync(path).isFile()
      const thumb='/thumbs/'+record.id+'.jpg'
      entries.push({...record,category,bytes:local?statSync(path).size:null,href:local?'/references/'+category+'/'+encodeURIComponent(record.local):null,thumbnail:existsSync(root+'/dist'+thumb)?thumb:null})
    }
  }
  return entries
}
let bank
async function knowledge(){
  if(!bank)bank=(await import('./server/answers.mjs')).bank
  return bank
}
const readings=readingAPI({runtime,json,ledger,
  visitsDirectory:join(runtime,'visits'),
  reports:join(runtime,'reviews')})
const pending=new Set()
function json(res,value,status=200){
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'})
  res.end(JSON.stringify(value))
}
function notify(){
  const line='data: '+JSON.stringify(project(ledger.tick()))+'\n\n'
  for(const res of pending)if(!res.writableNeedDrain)res.write(line)
}
let prev
const tick=setInterval(()=>{
  const j=ledger.tick(),key=j?.id+' '+j?.status+' '+j?.step
  if(key!==prev || (j?.status==='running' && pending.size))notify()
  prev=key
},500)
const keepalive=setInterval(()=>{for(const res of pending)res.write(': ping\n\n')},15000)
async function body(req,max=8192){
  if(!/^application\/json\b/i.test(req.headers['content-type']||''))throw Object.assign(new Error('Use application/json'),{status:415})
  const chunks=[]
  let bytes=0
  for await(const buf of req) {
    bytes+=buf.length
    if(bytes>max)throw Object.assign(new Error('Request too large'),{status:413})
    chunks.push(buf)
  }
  const value=JSON.parse(Buffer.concat(chunks).toString())
  if(!value || typeof value!=='object' || Array.isArray(value))throw new SyntaxError('Object required')
  return value
}
export const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self' blob: data:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; script-src 'self'; worker-src 'self' blob:; frame-ancestors 'self'; base-uri 'none'")
  try{
    const domain=req.headers.host
    if(![host+':'+port,'localhost:'+port].includes(domain) || (req.headers.origin && req.headers.origin!=='http://'+domain))return json(res,{error:'Local requests only'},403)
    const path=decodeURIComponent(new URL(req.url,'http://'+domain).pathname)
    if(/^\/api\/(?:reviews|essays|visits)(?:\/|$)/.test(path))return await readings.route(req,res,path,body)
    const job=path.match(/^\/api\/runs\/(M-\d+)$/)
    if(req.method==='POST'){
      if(path==='/api/dictate')return json(res,await transcript(req))
      const input=await body(req)
      if(path==='/evaluate'&&input.mode==='first-visit')return readings.begin(res,input)
      if(path==='/evaluate'&&input.mode==='oncology')return readings.create(res,input)
      if(path==='/api/narration'){
        const wav=await narrate(input.text)
        if(!wav)return json(res,{error:'Local voice unavailable'},503)
        res.writeHead(200,{'Content-Type':'audio/wav','Content-Length':wav.byteLength,'Cache-Control':'no-store'})
        return res.end(wav)
      }
      if(path==='/evaluate' || path==='/api/runs' || path==='/api/playlist'){
        const j=path==='/api/playlist'?ledger.playlist(input):ledger.create(input)
        notify()
        res.setHeader('Location','/api/runs/'+j.id)
        return json(res,project(j),202)
      }
      if(job){
        const j=ledger.action(job[1],input)
        notify()
        return json(res,project(j))
      }
      if(path==='/api/ask'){
        const {question}=input
        if(typeof question!=='string' || !question.trim()||question.length>420)return json(res,{error:'Enter a short question'},400)
        const match=await rank(question,await knowledge())
        return json(res,match)
      }
      return json(res,{error:'Unknown request'},404)
    }
    if(!['GET','HEAD'].includes(req.method))return json(res,{error:'Method not supported'},405)
    if(path==='/api/live'){
      res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store','connection':'keep-alive'})
      pending.add(res)
      res.on('close',()=>pending.delete(res))
      return res.write('data: '+JSON.stringify(project(ledger.tick()))+'\n\n')
    }
    if(path==='/api/health')return json(res,{service:'moneta',version:1})
    if(path==='/api/sources')return json(res,sources())
    if(path==='/api/current')return json(res,project(ledger.tick()))
    if(path==='/api/runs')return json(res,ledger.list())
    if(job)return json(res,project(ledger.get(job[1])))
    if(media(req,res,root,path))return
    const base=join(root,path.startsWith('/references/')?'references':'dist')
    const file=resolve(base,path==='/'?'index.html':'.'+(path.startsWith('/references/')?path.slice(11):path))
    const type=formats[extname(file).toLowerCase()]
    if(!file.startsWith(base+sep)||!type||!existsSync(file)||!statSync(file).isFile())return json(res,{error:'File not found'},404)
    if(type==='application/pdf')res.removeHeader('Content-Security-Policy')
    res.setHeader('Content-Type',type)
    res.setHeader('Content-Length',statSync(file).size)
    res.setHeader('Cache-Control',path.startsWith('/references/')||path.startsWith('/thumbs/')?'private, max-age=3600':'no-cache')
    if(req.method==='HEAD')return res.end()
    createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  }catch(e){
    const status=e instanceof SyntaxError||e instanceof URIError?400:e.status||500
    if(status===500)console.error(e)
    json(res,{error:status===500?'Local service unavailable':status===400&&e instanceof SyntaxError?'Invalid JSON':e.message},status)
  }
})
server.once('error',err=>{
  if(err.code!=='EADDRINUSE')throw err
  console.error('Port '+port+' is in use. Stop the other server or set PORT to another number and run npm start.')
  stop()
  process.exitCode=1
})
server.listen(port,host,()=>{
  const url = 'http://'+host+':'+port
  console.log('\n  Wetlab  ·  Moneta\n\n  Open the lab     '+url+'/\n  Set up screens   '+url+'/screens.html\n\n  Press Ctrl+C to stop.\n')
  if(existsSync(join(root,'server/answers.mjs')))knowledge().then(warm).catch(console.error)
})
function stop(){
  clearInterval(tick);clearInterval(keepalive)
  server.close()
  server.closeAllConnections()
  readings.close()
  ledger.close()
  stopVoice()
  stopNarration()
  close()
}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
