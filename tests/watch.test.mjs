import test from 'node:test'
import assert from 'node:assert/strict'
import {attachWatch,watchBridge,staleReview} from '../src/oncology/watch.js'
import {ReadingRoom} from '../server/readings.mjs'

function service(t,elapsed=0){
  let time=Date.UTC(2026,1,1)
  const room=new ReadingRoom(':memory:',{clock:()=>time,directory:null})
  t.after(()=>room.close())
  const calls=[]
  const request=async (path,data)=>{
    calls.push(path)
    if(path==='/evaluate'){
      assert.deepEqual(data,{mode:'oncology',intro:'medicine'})
      return room.create(data)
    }
    if(path==='/api/reviews/current')return room.tick()
    assert(/^\/api\/reviews\/R-\d{4,12}$/.test(path))
    return room.get(path.split('/').pop())
  }
  const skip=seconds=>{time+=seconds*1000}
  if(elapsed){
    room.create({mode:'oncology',intro:'medicine'})
    skip(elapsed)
  }
  return {room,request,calls,skip}
}
const yes=()=>true
test('only the active single or center medicine view with native support can ask for a watch grant',async()=>{
  const w={location:{search:'',hash:'#oncology/medicine'},webkit:{messageHandlers:{monetaWatchStudy:{postMessage:async m=>m}}}}
  for(const p of ['left','right','below',undefined])assert.equal(watchBridge(p,w),undefined)
  for(const p of ['center','single'])assert.equal(await watchBridge(p,w)('ready'),'ready')
  w.location.search='?pano=center&probe=1'
  assert(!watchBridge('center',w))
  w.location.search=''
  w.location.hash='#oncology'
  assert(!watchBridge('single',w))
  w.location.hash='#oncology/medicine'
  delete w.webkit
  assert(!watchBridge('single',w))
})
test('a fresh launch makes one fixed educational request',async t=>{
  const {request,calls,room}=service(t)
  const job=await attachWatch('once',request,yes)
  assert.equal(job.id,'R-0001')
  assert.equal(job.intro.seconds,98)
  assert.equal(job.status,'running')
  assert.deepEqual(calls,['/api/reviews/current','/evaluate'])
  assert.equal(room.tick().id,job.id)
})
test('joining the first, second or final active minute never submits again',async t=>{
  for(const offset of [42,104,227]){
    const {request,calls}=service(t,offset)
    const job=await attachWatch('once',request,yes)
    assert.equal(job.id,'R-0001')
    assert.equal(job.intro.elapsed+job.elapsed,offset)
    assert.deepEqual(calls,['/api/reviews/current'])
  }
})
test('an independent reading remains untouched',async t=>{
  const {request,calls,room}=service(t)
  room.create({mode:'oncology'})
  assert.equal((await attachWatch('once',request,yes)).intro,undefined)
  assert.deepEqual(calls,['/api/reviews/current'])
})
test('restoring after completion only reads the original record',async t=>{
  const {request,calls}=service(t,250)
  assert.equal((await attachWatch('R-0001',request,yes)).status,'completed')
  assert.deepEqual(calls,['/api/reviews/R-0001'])
  assert.equal((await attachWatch('once',request,yes)).id,'R-0002')
  assert.equal((await attachWatch('R-0001',request,yes)).id,'R-0001')
})
test('an ambiguous response is reconciled by reading once',async t=>{
  const {request,calls}=service(t)
  const lost=async(...args)=>{
    const result=await request(...args)
    if(args[0]==='/evaluate')throw Error('No reply')
    return result
  }
  assert.equal((await attachWatch('once',lost,yes)).id,'R-0001')
  assert.deepEqual(calls,['/api/reviews/current','/evaluate','/api/reviews/current'])
})
test('manual navigation, probe and unknown grants issue no request',async t=>{
  const {request,calls}=service(t)
  for(const g of [null,'closed','wait','R-1','R-0001.html','../../x','visit',''])assert.equal(await attachWatch(g,request,yes),undefined)
  assert.deepEqual(calls,[])
  assert.equal(await attachWatch('once',request,()=>false),undefined)
  assert.deepEqual(calls,['/api/reviews/current'])
})
test('late events cannot move a chapter or introduction back in time',t=>{
  const {room,skip}=service(t,1)
  const records=[room.tick()]
  for(const step of [2,10,30,54,1,1,145,2]){
    skip(step);records.push(room.tick())
  }
  for(const [i,a] of records.entries()){
    assert(!staleReview(a,a))
    if(!i)continue
    assert(!staleReview(records[i-1],a))
    assert(staleReview(a,records[i-1]),i)
  }
})
