// An isolated copy of the real simulator for recording documentation.
// Its history is always separate from the installed visitor's database.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createServer} from 'node:net'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtempSync,rmSync} from 'node:fs'

export async function demonstration({finishedReading=false,visitOffset=null,guideOffset=null,completeVisit=false}={}){
  const local=createServer().listen(0,'127.0.0.1')
  await once(local,'listening')
  const {port}=local.address()
  const url=`http://127.0.0.1:${port}/`
  local.close()
  await once(local,'close')
  const folder=mkdtempSync(join(tmpdir(),'moneta-camera-'))
  if(finishedReading){
    const {ReadingRoom}=await import('../server/readings.mjs')
    let clock=Date.now()-180000
    const room=new ReadingRoom(join(folder,'readings.sqlite'),{clock:()=>clock})
    try{
      room.create({mode:'oncology'})
      clock+=160000
      if(room.tick().status!=='completed')throw Error('Missing study')
    }finally{room.close()}
  }
  if(Number.isFinite(guideOffset)&&guideOffset>=0){
    const {ReadingRoom}=await import('../server/readings.mjs')
    const at=Date.now()-Math.round(guideOffset*1000)
    const room=new ReadingRoom(join(folder,'readings.sqlite'),{clock:()=>at})
    try{room.create({mode:'oncology',intro:'medicine'})}finally{room.close()}
  }
  if(Number.isFinite(visitOffset)&&visitOffset>=0){
    const {ReadingRoom}=await import('../server/readings.mjs')
    const {Visits}=await import('../server/visits.mjs')
    const now=Date.now()-Math.round(visitOffset*1000)
    const room=new ReadingRoom(join(folder,'readings.sqlite'),{clock:()=>now})
    try{
      new Visits(room).create(completeVisit?{mode:'first-visit',intro:'medicine'}:{mode:'first-visit'})
    }finally{room.close()}
  }
  const service=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:port,LAB_DATA:folder},stdio:['ignore','ignore','inherit']})
  async function req(path,data){
    const res=await fetch(url+path,data?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}:{})
    if(!res.ok)throw Error(path+' returned '+res.status)
    return res.json()
  }
  async function close(){
    if(service.exitCode===null&&service.signalCode===null){
      const ended=once(service,'exit')
      service.kill('SIGTERM')
      await ended
    }
    rmSync(folder,{recursive:true})
  }
  for(let n=0;n<65;++n){
    await delay(110)
    try{
      if((await req('api/health')).service==='moneta')return {url,req,close}
    }catch{}
  }
  await close()
  throw Error('Could not launch the demo service')
}
