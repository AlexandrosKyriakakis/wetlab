import {createReadStream, statSync} from 'node:fs'
import {join} from 'node:path'

const files=new Map([
  ['/film', ['docs/walkthrough.mp4','video/mp4']],
  ['/study-film', ['assets/study/review.mp4','video/mp4']],
  ['/study-captions', ['assets/study/review.vtt','text/vtt']]
])

// Safari seeks using partial reads. Keep downloads scoped to this fixed list.
export function media(req,res,root,path){
  const pair=files.get(path)
  if(!pair)return false
  const [name,type]=pair
  const file=join(root,name)
  const info=statSync(file,{throwIfNoEntry:false})
  if(!info?.isFile()){res.writeHead(404);res.end();return true}
  const {size}=info
  const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
  let start=0,end=size-1
  if(match){
    if(match[1]){
      start=Number(match[1])
      if(match[2])end=Math.min(end,Number(match[2]))
    }else if(match[2])start=Math.max(0,size-Number(match[2]))
    if((!match[1]&&!match[2])||start>end){
      res.writeHead(416,{'Content-Range':'bytes */'+size})
      res.end()
      return true
    }
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
  }
  res.setHeader('Content-Disposition','inline; filename="'+name.split('/').pop()+'"')
  res.writeHead(match?206:200,{
    'Content-Type':type, 'Content-Length':end-start+1, 'Accept-Ranges':'bytes',
    'Cache-Control':'private, no-cache', 'Last-Modified':info.mtime.toUTCString()
  })
  if(req.method==='HEAD')res.end()
  else{
    const stream=createReadStream(file,{start,end})
    res.once('close',()=>stream.destroy())
    stream.on('error',()=>res.destroy()).pipe(res)
  }
  return true
}
