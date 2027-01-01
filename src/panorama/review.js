import {icon} from '../ui/shared.js'
import {subject,snapshot} from '../ui/drawing-model.js'

const modes=['studio','drawing','assembly']
const ops=['close','swap','where','choose','studio','drawing','assembly']
export function validAddress(w,row){
  if(typeof row?.id!=='string'||typeof row.key!=='string'||!Number.isInteger(row.which)||row.which<0)return false
  if(!w.exhibits.get(row.id)?.[row.which])return false
  return !row.key||w.details.some(p=>p.id===row.id&&p.which===row.which&&p.key===row.key)
}
export function validInfo(w,card){
  return !!card&&modes.includes(card.mode)&&Number.isSafeInteger(card.serial)&&validAddress(w,card)
}
export function targetFor(w,d,shown,epoch){
  if(!shown||d.epoch!==epoch||d.serial!==shown.serial||!ops.includes(d.op))return
  const to=d.op==='choose'?d.address:shown
  if(!validAddress(w,to))return
  let op=d.op
  if(op==='swap')op=shown.mode==='drawing'?'studio':'drawing'
  if(op==='choose')op=shown.mode==='assembly'?'studio':shown.mode
  return {op,id:to.id,key:to.key,which:to.which}
}

// The studio remains live. Compare only local transforms and visibility
// at low frequency, then measure once when the shape stops changing.
// An articulated arm may keep moving for many frames during the replay.
function watcher(w,row){
  const item=subject(w,row.id,row.which,row.key)
  const members=[]
  item.root.traverse(node=>members.push({node,matrix:node.matrix.clone(),visible:node.visible}))
  let last=0,start=null
  return now=>{
    if(now-last<108)return
    last=now
    let dirty=false
    for(const entry of members){
      const o=entry.node
      if(o.visible!==entry.visible||!o.matrix.equals(entry.matrix)){
        dirty=true
        entry.visible=o.visible
        entry.matrix.copy(o.matrix)
      }
    }
    if(dirty){start=now;return}
    if(start===null||now-start<284)return
    start=null
    const model=snapshot(item)
    if(!model)return
    const mm=model.mm
    model.dispose()
    return mm
  }
}
function doorInfo(w,id,which,key){
  if(which||key)return
  const keys=id==='fridge'?['fridge']:id==='incubator'?['incubator-outer','incubator-inner']:id==='partition'?['partition']:[]
  const doors=keys.map(k=>w.grips?.handles.get(k)).filter(Boolean)
  if(doors.length)return doors.map(d=>({label:d.label,angle:Math.abs(d.travel*d.read()*180/Math.PI)}))
}

// An optional secondary drawing may live on top of a studio close-up.
// A delayed click from a different sheet has no effect after a change,
// reconnect, local transition, or return to an earlier study.
export function reviewCenter(w,ui,redraw){
  let enabled=true,revision=0
  const layers=[]
  const head=()=>layers.at(-1)
  function info(){
    if(!enabled)return null
    const item=head()
    if(item?.watch){
      const next=item.watch(performance.now())
      if(next){
        const {id,which,key,mm}=item.row
        item.row={...item.row,mm:next,previous:mm,doors:doorInfo(w,id,which,key)}
        sync()
      }
    }
    return item?.row||null
  }
  function sync(){
    if(head()?.row)head().row.serial=++revision
    for(const l of layers){
      l.btn?.setAttribute('aria-pressed',String(enabled))
      if(l.btn)l.btn.title=enabled?'Restore the room on the other displays':'Use the other displays for drawings, photographs and Iris'
    }
    redraw(.42)
  }
  function begin(mode,close,dialog,toolbar,back=close){
    if(!modes.includes(mode))throw Error('Unknown view')
    const entry={mode,close,back},btn=document.createElement('button')
    btn.type='button'
    btn.className='prToggle'
    btn.setAttribute('aria-label','Use all displays for this object')
    btn.innerHTML=icon('GalleryHorizontalEnd',17)+'<span>All displays</span>'
    btn.addEventListener('click',e=>{
      e.stopPropagation()
      enabled=!enabled
      sync()
    })
    toolbar.prepend(btn)
    entry.btn=btn
    layers.push(entry)
    sync()
    return {
      select(id,which=0,key='',mm){
        if(!layers.includes(entry)||!validAddress(w,{id,which,key}))return
        const src=entry.row
        if(src?.id===id&&src.which===which&&src.key===key)return
        if(!mm){
          const geometry=snapshot(subject(w,id,which,key))
          if(!geometry)return
          mm=geometry.mm
          geometry.dispose()
        }
        entry.row={mode,id,which,key,mm:{W:mm.W,H:mm.H,D:mm.D},doors:doorInfo(w,id,which,key),ref:'',serial:0}
        if(mode==='studio')entry.watch=watcher(w,entry.row)
        if(head()===entry)sync()
      },
      reference(ref){
        if(entry.row&&entry.row.ref!==(ref||'')){
          entry.row.ref=ref||''
          if(head()===entry)redraw(.28)
        }
      },
      release(){
        const i=layers.indexOf(entry)
        if(i<0)return
        layers.splice(i,1)
        if(!layers.length)enabled=true
        sync()
      }
    }
  }
  function accept(d,epoch){
    const row=targetFor(w,d,info(),epoch)
    if(!row)return
    if(row.op==='close'){head().back();return}
    const current=head().row
    const underneath=layers.at(-2)?.row
    if(underneath&&underneath.mode===row.op&&underneath.id===row.id&&underneath.which===row.which&&underneath.key===row.key){
      head().close()
      return
    }
    if(current.mode===row.op&&current.id===row.id&&current.which===row.which&&current.key===row.key)return
    for(const item of [...layers].reverse())item.close()
    ui.reviewTarget(row)
    redraw(.62)
  }
  return {begin,accept,info}
}
