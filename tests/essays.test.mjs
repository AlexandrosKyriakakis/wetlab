import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,readdir,rm,stat,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {inspect} from 'node:util'
import {createEssayStore,MAX_ESSAY_LENGTH as serverLimit} from '../server/essays.mjs'
import {createEssayClient,MAX_ESSAY_LENGTH} from '../src/ui/essay-store.js'

const id='M-0001'
const sample='  Ερώτηση 🇬🇷\r\nΔοκιμή\t😀 <b>literal</b> & e\u0301  '
const deferred=()=>{
  let resolve
  const promise=new Promise(done=>{resolve=done})
  return {promise,resolve}
}
class Storage {
  data=new Map()
  get length(){return this.data.size}
  key(i){return [...this.data.keys()][i]}
  getItem(k){return this.data.get(k)??null}
  setItem(k,v){
    if(this.full)throw new Error('Quota')
    this.data.set(k,String(v))
  }
  removeItem(k){this.data.delete(k)}
}
async function privateStore(t){
  const directory=await mkdtemp(join(tmpdir(),'moneta-essays-'))
  t.after(()=>rm(directory,{recursive:true,force:true}))
  const store=createEssayStore({directory}),storage=new Storage(),calls=[]
  const endpoint=async(url,options)=>{
    calls.push({url,...options})
    if(url!=='/api/essays/'+id)throw new Error('Unexpected path')
    try{
      if(options.method==='GET'){
        const drafts=await store.load(id)
        return {status:200,json:async()=>({drafts})}
      }
      if(options.method!=='POST')throw new Error('Unexpected method')
      const body=JSON.parse(options.body)
      const row=await store.save(id,body.index,body)
      return {status:200,json:async()=>row}
    }catch(e){
      if(e.status!==409)throw e
      return {status:409,json:async()=>({current:e.current})}
    }
  }
  const client=(opts={})=>{
    const c=createEssayClient({readingId:id,storage,fetch:endpoint,...opts})
    t.after(()=>c.destroy())
    return c
  }
  return {directory,store,storage,calls,endpoint,client}
}

test('five isolated Unicode drafts survive a reopen and clearing one text',async t=>{
  const {store,directory}=await privateStore(t)
  const blank=[0,1,2,3,4].map(index=>({index,text:'',version:0}))
  assert.deepEqual(await store.load(id),blank)
  assert.deepEqual(await readdir(directory),[])
  const rows=await Promise.all(blank.map(({index})=>store.save(id,index,{text:sample+index,version:0})))
  const reopened=createEssayStore({directory})
  assert.deepEqual(await reopened.load(id),rows)
  for(const other of ['m-0001','archive','oncology','afed3210-b000-1000-9000-1234567890ab']){
    assert.deepEqual(await reopened.load(other),blank)
  }
  rows[3]=await reopened.save(id,3,{text:'',version:1})
  assert.deepEqual(rows[3],{index:3,text:'',version:2})
  assert.deepEqual(await store.load(id),rows)
  const files=(await readdir(directory,{recursive:true})).filter(path=>path.endsWith('.json'))
  assert.equal(files.length,5)
  for(const file of files){
    const path=join(directory,file)
    const row=JSON.parse(await readFile(path,'utf8'))
    assert.deepEqual(row,rows[row.index])
    if(process.platform!=='win32')assert.equal((await stat(path)).mode&0o077,0)
  }
})

test('rejects invalid IDs, slots, versions, malformed text and over-limit drafts',async t=>{
  const {store,client,directory}=await privateStore(t)
  assert.equal(serverLimit,MAX_ESSAY_LENGTH)
  assert.equal(serverLimit,20_000)
  for(const bad of ['','../other','a/b','a\\b','A'.repeat(97),' ','foo\n',null,123]){
    await assert.rejects(store.load(bad),{status:400})
    await assert.rejects(store.save(bad,1,{text:'',version:0}),{status:400})
    assert.throws(()=>client({readingId:bad}))
  }
  const c=client()
  for(const i of [-1,1.5,5,'0',null,undefined]){
    await assert.rejects(store.save(id,i,{text:'',version:0}),{status:400})
    assert.throws(()=>c.stash(i,'',0),RangeError)
  }
  for(const version of [-1,.1,'1',undefined,NaN,Number.MAX_SAFE_INTEGER+1]){
    await assert.rejects(store.save(id,1,{text:'',version}),{status:400})
    await assert.rejects(c.save(1,'',version),RangeError)
  }
  for(const text of [null,{},false,1,'a\0b','\ud800','\udf00']){
    await assert.rejects(store.save(id,2,{text,version:0}),{status:400})
    assert.throws(()=>c.stash(2,text,0),RangeError)
  }
  await assert.rejects(store.save(id,2,{index:4,text:'',version:0}),{status:400})
  const max='🙂'.repeat(10_000)
  await assert.rejects(store.save(id,2,{text:max+'x',version:0}),{status:413})
  await assert.rejects(c.save(2,max+'x',0),RangeError)
  assert.deepEqual(await readdir(directory),[])
  assert.equal((await c.save(2,max,0)).state,'saved')
})

test('racing independent writers cannot both advance the same version',async t=>{
  const {store,directory}=await privateStore(t)
  for(let version=0;version<5;version++){
    const writes=Array.from({length:12},(_,n)=>createEssayStore({directory})
      .save(id,2,{text:'private-author-'+n,version}))
    const results=await Promise.allSettled(writes)
    const wins=results.filter(r=>r.status==='fulfilled')
    assert.equal(wins.length,1)
    const current=(await store.load(id))[2]
    assert.deepEqual(wins[0].value,current)
    assert.equal(current.version,version+1)
    for(const {reason} of results.filter(r=>r.status==='rejected')){
      assert.equal(reason.status,409)
      assert.deepEqual(reason.current,current)
      assert.doesNotMatch(inspect(reason)+JSON.stringify(reason),/private-author/)
    }
  }
})

test('an unreadable record fails closed without echoing or replacing its contents',async t=>{
  const {store,directory}=await privateStore(t)
  await store.save(id,0,{text:'first',version:0})
  const file=(await readdir(directory,{recursive:true})).find(p=>p.endsWith('.json'))
  const path=join(directory,file),broken='private-broken-marker!'
  await writeFile(path,broken)
  for(const run of [()=>store.load(id),()=>store.save(id,0,{text:'another',version:1})]){
    await assert.rejects(run,e=>e.status===500&&!inspect(e).includes(broken))
  }
  assert.equal(await readFile(path,'utf8'),broken)
})

test('sync stash, offline reload and explicit saving never require third-party requests',async t=>{
  const {client,store,calls}=await privateStore(t)
  const offline={fetch:async()=>{throw new Error('Offline')}}
  const first=client()
  assert.equal(first.snapshot()[3].state,'offline')
  assert.equal(first.stash(3,sample,0).state,'pending')
  first.destroy()
  const second=client(offline)
  assert.equal(second.snapshot()[3].text,sample)
  assert.equal((await second.load())[3].state,'pending')
  assert.equal((await second.save(3,sample,0)).local,true)
  assert.equal(calls.length,0)
  const online=client()
  const resumed=(await online.load())[3]
  assert.equal(resumed.state,'pending')
  assert.equal(calls.length,1)
  assert.equal((await online.save(3,resumed.text,resumed.version)).state,'saved')
  const cached=(await client(offline).load())[3]
  assert.deepEqual(cached,{index:3,text:sample,version:1,state:'offline',local:true})
  const cleared=await client(offline).save(3,'',1)
  assert.equal(cleared.state,'pending')
  assert.equal(client().snapshot()[3].text,'')
  assert.equal((await store.load(id))[3].text,sample)
  for(const call of calls){
    assert.equal(call.url,'/api/essays/'+id)
    assert.equal(call.mode,'same-origin')
    assert.equal(call.referrerPolicy,'strict-origin')
    assert.equal(call.redirect,'error')
    assert.equal(call.cache,'no-store')
  }
  for(const url of ['//example.org','https://example.org','/\\example.org']){
    assert.throws(()=>client({url}),TypeError)
  }
})

test('separate tabs keep both pending copies and require a deliberate conflict choice',async t=>{
  const {store,client}=await privateStore(t)
  const a=client(),b=client()
  await Promise.all([a.load(),b.load()])
  a.stash(0,'first',0)
  b.stash(0,'second',0)
  assert.equal((await a.save(0,'first',0)).version,1)
  assert.equal(client().snapshot()[0].text,'second')
  const conflict=await b.save(0,'second',0)
  assert.deepEqual(conflict,{index:0,text:'second',version:0,state:'conflict',local:true,
    current:{index:0,text:'first',version:1}})
  const edit=b.stash(0,'second plus',0)
  assert.equal(edit.state,'conflict')
  assert.deepEqual(edit.current,conflict.current)
  assert.equal((await b.save(0,edit.text,0)).state,'conflict')
  assert.equal((await store.load(id))[0].text,'first')
  const merged=await b.save(0,edit.text,edit.current.version)
  assert.equal(merged.version,2)
  assert.equal(merged.state,'saved')
  const later=await a.save(0,'third',1)
  assert.equal(later.state,'conflict')
  assert.equal(a.accept(0,conflict.current).state,'conflict')
  assert.deepEqual(a.accept(0,later.current),merged)
  assert.equal(client().snapshot()[0].text,'second plus')
  assert.equal((await store.load(id))[0].version,2)
})

test('typing before the initial load finishes surfaces the remote version beside the edit',async t=>{
  const {store,client,endpoint}=await privateStore(t)
  await store.save(id,1,{text:'remote',version:0})
  const gate=deferred()
  const c=client({fetch:async(...args)=>{await gate.promise;return endpoint(...args)}})
  const loading=c.load()
  c.stash(1,'written now',0)
  gate.resolve()
  const row=(await loading)[1]
  assert.equal(row.state,'conflict')
  assert.equal(row.text,'written now')
  assert.equal(row.current.text,'remote')
})

test('an older GET and a slow POST cannot erase a quick clear or a newer queued sentence',async t=>{
  const {client,store,endpoint}=await privateStore(t)
  const started=deferred(),post=deferred(),read=deferred()
  const c=client({fetch:async(url,opts)=>{
    if(opts.method==='GET'){const old=await endpoint(url,opts);await read.promise;return old}
    started.resolve()
    await post.promise
    return endpoint(url,opts)
  }})
  const loading=c.load()
  const saving=c.save(0,'sent once',0)
  await started.promise
  c.stash(0,'',0)
  read.resolve()
  await loading
  post.resolve()
  const newer=await saving
  assert.deepEqual(newer,{index:0,text:'',version:1,state:'pending',local:true})
  assert.deepEqual(client().snapshot()[0],newer)
  const gate=deferred(),began=deferred()
  const b=client({fetch:async(...args)=>{began.resolve();await gate.promise;return endpoint(...args)}})
  const first=b.save(0,'new first',1)
  await began.promise
  const next=b.save(0,'new second',1)
  gate.resolve()
  assert.equal((await first).state,'pending')
  assert.equal((await next).version,3)
  assert.equal((await store.load(id))[0].text,'new second')
})

test('lost acknowledgement recovers on load without sending a duplicate',async t=>{
  const {client,endpoint,store,calls}=await privateStore(t)
  const c=client({fetch:async(...args)=>{await endpoint(...args);throw new Error('Network dropped')}})
  assert.equal((await c.save(1,sample,0)).state,'pending')
  const row=(await client().load())[1]
  assert.equal(row.state,'saved')
  assert.equal(row.version,1)
  assert.equal((await store.load(id))[1].text,sample)
  assert.equal(calls.filter(call=>call.method==='POST').length,1)
})

test('quota, malformed responses, timeout and destruction preserve available local edits',async t=>{
  const {client,storage}=await privateStore(t)
  storage.full=true
  const c=client({fetch:async()=>({status:200,json:async()=>({})})})
  assert.equal(c.stash(0,sample,0).state,'unsaved')
  assert.equal((await c.save(0,sample,0)).state,'unsaved')
  assert.equal(c.snapshot()[0].text,sample)
  assert.equal((await client({storage:null}).save(1,sample,0)).local,false)
  storage.full=false
  const blocked=()=>new Promise(()=>{})
  assert.equal((await client({fetch:blocked,timeoutMs:8}).save(2,sample,0)).state,'pending')
  const started=deferred()
  const d=client({fetch:()=>{started.resolve();return blocked()}})
  const saving=d.save(3,sample,0)
  await started.promise
  d.destroy()
  assert.equal((await saving).state,'pending')
  assert.equal(client().snapshot()[3].text,sample)
})

test('a late GET cannot rewind the version established by a newer GET',async t=>{
  const {client,store,endpoint}=await privateStore(t)
  const blocked=deferred(),ready=deferred()
  let first=true
  const c=client({fetch:async(...args)=>{
    const response=await endpoint(...args)
    if(first){first=false;ready.resolve();await blocked.promise}
    return response
  }})
  const old=c.load()
  await ready.promise
  await store.save(id,0,{text:'later',version:0})
  const fresh=(await c.load())[0]
  blocked.resolve()
  assert.equal(fresh.text,'later')
  assert.equal(fresh.state,'saved')
  assert.deepEqual((await old)[0],fresh)
})

test('an older restored server directory cannot silently replace the browser copy',async t=>{
  const {client,storage}=await privateStore(t)
  await client().save(1,sample,0)
  const restored=await privateStore(t)
  const c=restored.client({storage})
  const row=(await c.load())[1]
  assert.equal(row.state,'conflict')
  assert.equal(row.text,sample)
  assert.equal(row.current.version,0)
  assert.equal(c.accept(1,row.current).text,'')
  assert.equal((await restored.client({storage}).load())[1].state,'saved')
})

test('a superseded queued save never sends the later unscheduled text',async t=>{
  const {client,calls}=await privateStore(t)
  const c=client()
  const queued=c.save(3,'scheduled',0)
  c.stash(3,'still typing',0)
  assert.equal((await queued).text,'still typing')
  assert.equal(calls.length,0)
  c.destroy()
  await c.save(3,'stale timer',0)
  assert.equal(client().snapshot()[3].text,'still typing')
  assert.equal(calls.length,0)
})

test('a restored archive reusing a version preserves the two copies until a decision',async t=>{
  const a=await privateStore(t),b=await privateStore(t)
  await a.client().save(2,'Source archive',0)
  await b.client().save(2,'Restored archive',0)
  const second=b.client({storage:a.storage})
  const v=(await second.load())[2]
  assert.equal(v.state,'conflict')
  assert.equal(v.version,1)
  assert.deepEqual(v.current,{index:2,text:'Restored archive',version:1})
  assert.equal(v.text,'Source archive')
  const reopened=b.client({storage:a.storage})
  const conflict=(await reopened.load())[2]
  assert.deepEqual(conflict,v)
  assert.equal((await reopened.save(2,'More typing',1)).state,'conflict')
  assert.equal((await b.store.load(id))[2].text,'Restored archive')
  assert.equal(reopened.keep(2,'Edited comparison',{...v.current,text:'stale'}).state,'conflict')
  assert.equal(reopened.keep(2,'Edited comparison',v.current).state,'pending')
  assert.equal((await reopened.save(2,'Edited comparison',1)).state,'saved')
  assert.equal((await b.store.load(id))[2].text,'Edited comparison')
  assert.equal((await b.client({storage:a.storage}).load())[2].state,'saved')
})

test('a pending edit survives an equal-version restore before the next GET',async t=>{
  const first=await privateStore(t),restored=await privateStore(t)
  const old=first.client()
  await old.save(0,'prior',0)
  old.stash(0,'typed offline',1)
  old.destroy()
  await restored.client().save(0,'another',0)
  const current=restored.client({storage:first.storage})
  const v=await current.save(0,'typed offline',1)
  assert.equal(v.state,'conflict')
  assert.equal(v.text,'typed offline')
  assert.equal(v.current.text,'another')
  assert.equal(v.version,v.current.version)
  assert.equal(current.accept(0,v.current).text,'another')
  assert.equal((await restored.store.load(id))[0].version,1)
})

test('an archive restored while the editor is open cannot silently replace its pending text',async t=>{
  const first=await privateStore(t),restored=await privateStore(t)
  let live=first
  const c=first.client({fetch:(...args)=>live.endpoint(...args)})
  await c.save(4,'prior',0)
  await restored.store.save(id,4,{text:'replacement',version:0})
  live=restored
  const reply=await c.save(4,'updated',1)
  assert.equal(reply.state,'conflict')
  assert.equal(reply.current.text,'replacement')
  assert.equal(reply.text,'updated')
  const other=live.client({storage:first.storage})
  assert.deepEqual((await other.load())[4],reply)
  assert.equal((await live.store.load(id))[4].text,'replacement')
})

test('a second display recognises a superseded, unedited recovery fragment',async t=>{
  const {client}=await privateStore(t)
  const a=client()
  a.stash(4,'First sentence',0)
  const b=client()
  await b.load()
  assert.equal(b.recoveryCurrent(4),true)
  a.stash(4,'First sentence continued',0)
  assert.equal(b.recoveryCurrent(4),false)
  assert.equal(a.recoveryCurrent(4),true)
  assert.equal(client().snapshot()[4].text,'First sentence continued')
})

test('an invalid UTF-8 byte never becomes a replacement character in a saved essay',async t=>{
  const {store,directory}=await privateStore(t)
  await store.save(id,1,{version:0,text:'valid'})
  const file=join(directory,Buffer.from(id).toString('hex'),'1','v1.json')
  const raw=Buffer.concat([Buffer.from('{"index":1,"version":1,"text":"'),Buffer.from([0xff]),Buffer.from('"}')])
  await writeFile(file,raw)
  await assert.rejects(store.load(id),e=>e.status===500)
  await assert.rejects(store.save(id,1,{text:'replace',version:1}),e=>e.status===500)
  assert.deepEqual(await readFile(file),raw)
})
