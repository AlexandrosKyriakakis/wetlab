// The caller verifies that the reading exists before using this store.
// Each slot has its own optimistic version and a complete UTF-8 JSON file.
import {link,mkdir,readFile,readdir,unlink,writeFile} from 'node:fs/promises'
import {createHash,randomUUID} from 'node:crypto'
import {join,resolve} from 'node:path'

export const MAX_ESSAY_LENGTH=20_000 // UTF-16 units, the same as textarea.maxLength
const slots=[0,1,2,3,4]
const decodeText=new TextDecoder('utf-8',{fatal:true})
const validText=text=>typeof text==='string' && !/[\0\uD800-\uDFFF]/u.test(text)
const validVersion=v=>Number.isSafeInteger(v)&&v>=0

class EssayError extends Error {
  constructor(status,message,current){
    super(message)
    this.status=status
    // The endpoint can return current explicitly. Ordinary error logging
    // and serialization must never include the writer's text.
    if(current)Object.defineProperty(this,'current',{value:current})
  }
}
const invalid=()=>new EssayError(400,'Check the reading, draft number, text and version.')
const conflict=row=>new EssayError(409,'A different draft is available.',row)
async function guarded(action){
  try{return await action()}
  catch(error){
    if(error instanceof EssayError)throw error
    // Parse errors and underlying storage failures may include file contents.
    throw new EssayError(500,'The essay store could not complete the request.')
  }
}

function folder(root,id,index){
  if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(id)||!slots.includes(index))throw invalid()
  // Preserve case distinctions even on a case-insensitive Mac volume.
  return join(root,Buffer.from(id).toString('hex'),String(index))
}
const pathFor=(dir,version)=>join(dir,'v'+version+'.json')
async function latest(dir,index){
  // A newer publication can retire the file between readdir and readFile.
  for(let round=0;round<8;round++){
    let names
    try{names=await readdir(dir)}
    catch(error){if(error.code==='ENOENT')return {index,text:'',version:0};throw error}
    let version=0
    for(const name of names){
      const match=/^v([1-9]\d*)\.json$/.exec(name)
      if(match)version=Math.max(version,Number(match[1]))
    }
    if(!version)return {index,text:'',version}
    let data
    try{data=JSON.parse(decodeText.decode(await readFile(pathFor(dir,version))))}
    catch(error){if(error.code==='ENOENT')continue;throw error}
    if(data?.index!==index||data.version!==version||!validVersion(version)||
       !validText(data.text)||data.text.length>MAX_ESSAY_LENGTH)throw new Error('Invalid record')
    return {index,text:data.text,version}
  }
  throw new EssayError(503,'The draft is busy. Try again.')
}

export function createEssayStore({directory='.runtime/essays'}={}){
  if(typeof directory!=='string'||!directory)throw new TypeError('Choose an essay directory.')
  const root=resolve(directory)
  return {
    load(id){
      return guarded(()=>Promise.all(slots.map(index=>latest(folder(root,id,index),index))))
    },
    save(id,index,body){
      return guarded(async()=>{
        const dir=folder(root,id,index)
        const {text,version,baseDigest}=body??{}
        if(baseDigest!==undefined&&(typeof baseDigest!=='string'||!/^[a-f0-9]{64}$/.test(baseDigest)))throw invalid()
        if(!validVersion(version)||version===Number.MAX_SAFE_INTEGER||!validText(text)||
           (Object.hasOwn(body,'index')&&body.index!==index))throw invalid()
        if(text.length>MAX_ESSAY_LENGTH)throw new EssayError(413,'This essay is too long.')
        const previous=await latest(dir,index)
        if(version!==previous.version)throw conflict(previous)
        // Restoring a different archive may reuse the same version number.
        // Older clients still supply only the numeric optimistic version.
        if(baseDigest!==undefined&&baseDigest!==createHash('sha256').update(previous.text,'utf8').digest('hex'))throw conflict(previous)
        const next={index,text,version:version+1}
        await mkdir(dir,{recursive:true,mode:0o700})
        const tmp=join(dir,'.stage-'+randomUUID()),file=pathFor(dir,next.version)
        try{
          await writeFile(tmp,JSON.stringify(next),{encoding:'utf8',flag:'wx',mode:0o600,flush:true})
          // link() publishes the complete file atomically, never replacing
          // a concurrent writer's version, even across server processes.
          try{await link(tmp,file)}
          catch(error){if(error.code==='EEXIST')throw conflict(await latest(dir,index));throw error}
        }finally{await unlink(tmp).catch(()=>{})}
        if(version)await unlink(pathFor(dir,version)).catch(()=>{})
        // A delayed writer can race two newer commits and publish an already
        // retired number. Only the greatest version is ever authoritative.
        const winner=await latest(dir,index)
        if(winner.version!==next.version){
          await unlink(file).catch(()=>{})
          throw conflict(winner)
        }
        return next
      })
    }
  }
}
