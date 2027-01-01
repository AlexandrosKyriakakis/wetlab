import {drawing} from '../ui/drawing.js'
import {study} from '../ui/study.js'
import {atlas} from '../ui/drawing-index.js'
import {findSheet} from '../ui/drawing-catalog.js'

// Keep rotation, zoom, panning and the ruler private to this display.
// Changing the object is a request to the center, which owns the address.
export function reviewLeft(w,send,dirty){
  let current=null,panel,records=[]
  const redraw=(seconds=.45)=>dirty(seconds*1000)
  function step(direction){
    if(!current)return
    const index=Math.max(0,findSheet(current))
    const {id,which,key}=atlas[(index+direction+atlas.length)%atlas.length]
    send('choose',{id,which,key})
  }
  function show(info){
    if(info?.serial===current?.serial)return
    panel?.close()
    current=info
    panel=null
    if(!info)return
    const {id,which,key}=info
    const peer={send,step}
    if(info.mode==='drawing'){
      panel=study(w,id,w.exhibits.get(id)[which],()=>{},redraw,()=>{},'',key,null,null,peer)
    }else{
      panel=drawing(w,info,redraw,records,null,peer)
      if(!records.length)fetch('/api/sources').then(r=>r.json()).then(data=>{if(Array.isArray(data))records=data}).catch(()=>{})
    }
    redraw()
  }
  return {show,destroy:()=>show(null)}
}
