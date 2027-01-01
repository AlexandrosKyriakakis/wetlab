// Only explicit load/save calls contact the local reading endpoint. A stash
// is synchronous so a closed tab does not lose the last debounced keystroke.
export const MAX_ESSAY_LENGTH=20_000
const indices=[0,1,2,3,4]
const versionOK=n=>Number.isSafeInteger(n)&&n>=0
const textOK=s=>typeof s==='string'&&s.length<=MAX_ESSAY_LENGTH&&!/[\0\uD800-\uDFFF]/u.test(s)
const rowOK=(r,i)=>r?.index===i&&versionOK(r.version)&&textOK(r.text)
const copy=({index,text,version})=>({index,text,version})
const equal=(a,b)=>!!a&&!!b&&a.version===b.version&&a.text===b.text
function decode(raw,i){
  try{const row=JSON.parse(raw);if(rowOK(row,i))return copy(row)}catch{}
}
async function withBase(row,baseline){
  if(row.version===0||typeof baseline!=='string')return row
  const bits=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(baseline))
  const baseDigest=Array.from(new Uint8Array(bits),x=>x.toString(16).padStart(2,'0')).join('')
  return {...row,baseDigest}
}
function browserStorage(){
  try{return globalThis.localStorage}catch{return null}
}

// State is 'saved' (server), 'offline' (cached or blank), 'pending' (durable
// local edit), 'unsaved' (memory only), or 'conflict' (see current and local).
export function createEssayClient({
  readingId,url='/api/essays/'+readingId,storage=browserStorage(),
  fetch:send=globalThis.fetch?.bind(globalThis),timeoutMs=8000
}={}){
  if(typeof readingId!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(readingId)||
     typeof url!=='string'||!/^\/(?!\/)[A-Za-z0-9_./-]+$/.test(url))throw new TypeError('Invalid reading.')
  const prefix='moneta.essay.v1:'+readingId+':'
  const controllers=new Set()
  let closed=false,loadSequence=0
  function get(key){try{return storage?.getItem(key)}catch{}}
  function put(key,row){
    try{
      if(!storage)return false
      storage.setItem(key,JSON.stringify(row))
      return true
    }catch{return false}
  }
  function remove(key){if(key)try{storage?.removeItem(key)}catch{}}

  // Immutable keys let two tabs start with the same offline draft without
  // later typing in either tab overwriting the other tab's recovery copy.
  const slots=indices.map(index=>{
    const key=prefix+index,known=decode(get(key),index)
    return {index,key,known,cached:!!known,online:false,edit:0,revision:0,chain:Promise.resolve()}
  })
  try{
    for(let n=0;n<storage?.length;n++){
      const key=storage.key(n)
      if(!key?.startsWith(prefix))continue
      const [index,stamp]=key.slice(prefix.length).split(':')
      const s=slots[Number(index)]
      if(!s||!stamp||Number(stamp)<(s.stamp||0))continue
      const raw=get(key),draft=decode(raw,s.index)
      if(draft){
        const prior=JSON.parse(raw).baseline
        const baseline=textOK(prior)?prior:draft.version===s.known?.version?s.known.text:undefined
        Object.assign(s,{draft,baseline,recovery:key,stamp:Number(stamp),local:true})
      }
    }
  }catch{}
  function slot(index){
    if(!indices.includes(index))throw new RangeError('Invalid draft number.')
    return slots[index]
  }
  function view(s){
    const row=s.draft||s.known||{index:s.index,version:0,text:''}
    const local=s.draft?!!s.local:!!s.cached
    const sameNumber=s.draft&&s.known&&s.draft.version===s.known.version
    const changed=sameNumber&&typeof s.baseline==='string'&&s.baseline!==s.known.text
    if(s.draft&&s.known&&(changed||(!sameNumber&&(s.online||s.draft.version<s.known.version)))){
      return {...row,state:'conflict',local,current:copy(s.known)}
    }
    const state=s.draft?(local?'pending':'unsaved'):(s.online?'saved':'offline')
    return {...row,state,local}
  }
  const snapshot=()=>slots.map(view)
  function persist(s,draft,baseline=s.draft?.version===draft.version?s.baseline:
    s.known?.version===draft.version?s.known.text:draft.version===0?'':undefined){
    s.draft=draft
    s.baseline=baseline
    s.stamp=Math.max(Date.now(),(s.stamp||0)+1)
    const key=s.key+':'+s.stamp+':'+(globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2))
    s.local=put(key,{...draft,baseline})
    if(s.local){remove(s.recovery);s.recovery=key}
  }
  // An untouched recovery draft may have been superseded by its original writer.
  function recoveryCurrent(index){
    const s=slot(index)
    return !s.recovery||equal(decode(get(s.recovery),index),s.draft)
  }
  function clearDraft(s){
    remove(s.recovery)
    s.recovery=null
    s.draft=null
    s.baseline=undefined
  }
  function remember(s,row){
    const cached=decode(get(s.key),s.index)
    // Never replace a newer snapshot written by another tab. A restored
    // server copy can be adopted after preserving our own newer draft.
    const replace=!cached||cached.version<=row.version||(equal(cached,s.known)&&(!s.draft||s.local))
    s.known=copy(row)
    s.online=true
    s.cached=equal(cached,row)||(replace&&put(s.key,s.known))
  }
  function stash(index,text,version){
    const s=slot(index)
    if(closed)return view(s)
    if(!versionOK(version)||version===Number.MAX_SAFE_INTEGER||!textOK(text))throw new RangeError('Invalid draft text or version.')
    const draft={index,text,version}
    const changed=!equal(s.draft,draft)
    if(changed)s.edit++
    if(changed||!s.local)persist(s,draft)
    return view(s)
  }
  function accept(index,current){
    const s=slot(index)
    if(closed||!rowOK(current,index)||!equal(current,s.known)||view(s).state!=='conflict')return view(s)
    s.revision++
    clearDraft(s)
    return view(s)
  }

  function keep(index,text,current){
    const s=slot(index)
    if(closed||!textOK(text)||!rowOK(current,index)||!equal(current,s.known)||view(s).state!=='conflict')return view(s)
    // Only the explicit comparison control can resolve a conflict when
    // both copies have the same revision number.
    s.edit++;s.revision++
    persist(s,{index,text,version:current.version},current.text)
    return view(s)
  }

  async function request(row,baseline){
    if(closed||!send)return null
    const controller=new AbortController()
    controllers.add(controller)
    const timer=setTimeout(()=>controller.abort(),timeoutMs)
    try{
      const aborted=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}))
      const receive=async()=>{
        const payload=row?await withBase(row,baseline):null
        if(closed||controller.signal.aborted)return null
        const response=await send(url,{
          method:row?'POST':'GET',cache:'no-store',mode:'same-origin',credentials:'same-origin',
          // WebKit otherwise sends an opaque Origin for this POST when the
          // document uses no-referrer. Send the local origin only, no path.
          referrerPolicy:'strict-origin',redirect:'error',signal:controller.signal,
          ...(row?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})
        })
        return {status:response.status,body:await response.json()}
      }
      return await Promise.race([receive(),aborted])
    }catch{
      // No response details or draft text belong in logs.
    }finally{
      clearTimeout(timer)
      controllers.delete(controller)
    }
    return null
  }
  async function load(){
    const requestNumber=++loadSequence
    const revisions=slots.map(s=>s.revision)
    const result=await request()
    if(requestNumber!==loadSequence||closed)return snapshot()
    const drafts=result?.body?.drafts
    const ok=result?.status===200&&Array.isArray(drafts)&&drafts.length===5&&
      indices.every(i=>rowOK(drafts[i],i))
    for(const s of slots){
      if(s.sending||s.revision!==revisions[s.index])continue
      if(!ok){s.online=false;continue}
      const row=drafts[s.index]
      if(s.draft?.text===row.text&&row.version>s.draft.version)clearDraft(s)
      // A restored server directory can be older than the last known copy.
      if(!s.draft&&s.known?.version>=row.version&&s.known.text!==row.text)persist(s,s.known)
      if(s.draft?.version===row.version&&s.baseline===undefined){
        // Older recovery records may predate the baseline field.
        if(s.known?.version===row.version)persist(s,s.draft,s.known.text)
        else if(row.version===0)persist(s,s.draft,'')
      }
      remember(s,row)
    }
    return snapshot()
  }
  async function save(index,text,version){
    stash(index,text,version)
    const s=slot(index),edit=s.edit
    const commit=async()=>{
      if(!s.draft||s.edit!==edit||closed||view(s).state==='conflict')return view(s)
      const sent=s.draft
      s.sending=true
      const result=await request(sent,s.baseline)
      s.sending=false
      if(closed)return view(s)
      const ok=result?.status===200||result?.status===201
      const row=ok?result.body:result?.status===409?result.body?.current:null
      if(!rowOK(row,index)||(ok&&(row.version!==sent.version+1||row.text!==sent.text))){
        s.online=false
        return view(s)
      }
      s.revision++
      if(s.draft?.text===row.text)clearDraft(s)
      else if(s.draft?.version===sent.version&&sent.text===row.text){
        // The prior POST committed while the next sentence was being typed.
        persist(s,{...s.draft,version:row.version},row.text)
      }
      remember(s,row)
      return view(s)
    }
    // A later edit supersedes a queued request. An in-flight save can
    // advance its successor's expected version without replacing its text.
    s.chain=s.chain.then(commit,commit)
    return s.chain
  }
  function destroy(){
    closed=true
    for(const controller of controllers)controller.abort()
  }
  return {snapshot,load,stash,save,accept,keep,destroy,recoveryCurrent}
}

// Read-only check for a personal export. A cached saved version is harmless.
// Report a different uncommitted edit, even in the other notebook.
export function unmatchedDrafts(readingId,saved,storage=browserStorage()){
  const client=createEssayClient({readingId,storage})
  try{
    return client.snapshot().filter(row=>
      ['pending','conflict','unsaved'].includes(row.state)&&row.text!==saved[row.index]?.text
    ).map(row=>row.index)
  }finally{client.destroy()}
}
