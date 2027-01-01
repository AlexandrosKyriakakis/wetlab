// A metric perspective grid at the calibration eye. All panels use the
// identical reference room. Projecting 3D segments instead of copying a
// 2D repeat keeps the sight lines continuous across angled panels.
import {PerspectiveCamera, Vector4} from 'three'
import {project,coverage} from './projection.js'
import {screenIndex} from './row.js'

const captions={center:'Center',right:'Right',left:'Left',below:'MacBook'}
const changes=[
  ['distance','Eye to screen',5,'mm'],
  ['fold','Left angle',1,'°'],
  ['rightFold','Right angle',1,'°'],
  ['gap','Side gap',1,'mm'],
  ['rise','Eye height offset',5,'mm'],
  ['drop','Space above MacBook',5,'mm'],
  ['advance','MacBook forward',5,'mm'],
  ['tilt','MacBook tilt',1,'°'],
  ['shift','MacBook horizontal offset',5,'mm']
]

export function drawGrid(role,p,index){
  const camera=project(new PerspectiveCamera(),role,p)
  const c=document.createElement('canvas'),s=Math.min(devicePixelRatio,2)
  const width=innerWidth,height=innerHeight
  c.width=Math.floor(width*s);c.height=Math.floor(height*s)
  const g=c.getContext('2d',{alpha:false})
  g.scale(s,s)
  g.fillStyle='#07161e'
  g.fillRect(0,0,width,height)
  const plot=v=>new Vector4(...v,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
  const scale=Math.max(.75,height/1080)
  function line(a,b,color,weight=1){
    const u=plot(a),v=plot(b)
    if(u.w<.01&&v.w<.01)return
    if(u.w<.01)u.lerp(v,(.01-u.w)/(v.w-u.w))
    if(v.w<.01)v.lerp(u,(.01-v.w)/(u.w-v.w))
    g.lineWidth=weight*scale
    g.strokeStyle=color
    g.beginPath()
    g.moveTo((1+u.x/u.w)*width*.5,(1-u.y/u.w)*height*.5)
    g.lineTo((1+v.x/v.w)*width*.5,(1-v.y/v.w)*height*.5)
    g.stroke()
  }
  const mint='#5deeca',gold='#ffd08a',grid='#29414e',heavy='#4e7986'
  const color=i=>i===0?mint:i%4===0?heavy:grid
  for(let i=-16;i<=16;i++){
    const a=i/4
    for(const z of [-4,4])line([a,-2,z],[a,2,z],color(i),i===0?2:1)
    for(const x of [-4,4])line([x,-2,a],[x,2,a],color(i),i===0?2:1)
    for(const y of [-2,2]){
      line([a,y,-4],[a,y,4],color(i),i===0?2:1)
      line([-4,y,a],[4,y,a],color(i),i===0?2:1)
    }
  }
  for(let i=-8;i<=8;i++){
    const y=i/4
    for(const z of [-4,4])line([-4,y,z],[4,y,z],i===0?gold:color(i),i===0?3:1)
    for(const x of [-4,4])line([x,y,-4],[x,y,4],i===0?gold:color(i),i===0?3:1)
  }
  // Alternate diagonals are collinear across a seam when viewed from the eye.
  for(const z of [-4,4]){
    line([-4,-2,z],[4,2,z],mint,1.8)
    line([-4,2,z],[4,-2,z],mint,1.8)
  }
  for(const x of [-4,4]){
    line([x,-2,-4],[x,2,4],mint,1.8)
    line([x,2,-4],[x,-2,4],mint,1.8)
  }
  const a=coverage(p), center=role==='center'
  g.font='500 '+Math.round(18*scale)+'px "IBM Plex Mono", monospace'
  g.textAlign='center'
  g.textBaseline='middle'
  const caption=p.screens?'SCREEN '+screenIndex(role,p.screens)+' OF '+p.screens:captions[role].toUpperCase()
  const text='MONETA   /   '+caption+'     '+a.horizontal.toFixed(1)+'° H   '+a.vertical.toFixed(1)+'° V'
  const tw=g.measureText(text).width
  g.fillStyle='#0c2431'
  g.fillRect((width-tw)/2-18*scale,25*scale,tw+36*scale,44*scale)
  g.fillStyle=mint
  g.fillText(text,width/2,47*scale)
  c.setAttribute('aria-hidden','true')
  const container=document.createElement('div')
  container.id='panoGridTest'
  container.append(c)
  if(center){
    const [key,caption,,unit]=changes[index]
    const name=key==='fold'&&p.linked?'Side angle':caption
    const control=document.createElement('div')
    control.className='patternCard'
    control.innerHTML=`<span>Sit at your usual position. Check that the diagonal lines stay straight over each seam.</span>
      <div><button data-pattern="prev" aria-label="Previous setting">↑</button>
       <button data-pattern="next" aria-label="Next setting">↓</button>
       <b>${name} <em>${p[key]}${unit}</em></b>
       <button data-pattern="less" aria-label="Decrease value">−</button>
       <button data-pattern="more" aria-label="Increase value">+</button>
       <button data-pattern="done">Done</button></div>
       <small>↑ ↓ Pick a setting &nbsp; · &nbsp; ← → Adjust &nbsp; · &nbsp; Esc Return to settings</small>`
    if(p.screens)control.innerHTML=`<span>Line up the windows from left to right. Adjust the field of view in settings.</span>
      <div><button data-pattern="settings">Settings</button><button data-pattern="done">Done</button></div>`
    container.append(control)
  }
  const prev=document.querySelector('#panoGridTest')
  if(prev)prev.replaceWith(container)
  else document.body.append(container)
}

// Keep calibration transient. An accidental exit cannot persist the grid.
export function gridMode({role,get,change,done,remote}){
  let active=false,index=1,last=''
  function action(cmd){
    if(role!=='center'){remote(cmd);return}
    if(!['prev','next','more','less','done','settings'].includes(cmd))return
    if(!active)return
    if(cmd==='done'||cmd==='settings')return done(cmd==='settings')
    if(get().screens)return
    if(cmd==='prev'||cmd==='next'){
      do index=(index+(cmd==='prev'?-1:1)+changes.length)%changes.length
      while(get().linked&&changes[index][0]==='rightFold')
    }
    else{
      const p=get(),[key,,inc]=changes[index]
      change({...p,[key]:p[key]+(cmd==='more'?inc:-inc)})
    }
    update(true)
  }
  function update(enabled){
    active=enabled
    if(!active){
      if(last)document.querySelector('#panoGridTest')?.remove()
      last=''
      return
    }
    const p=get(),hash=JSON.stringify([p,index,innerWidth,innerHeight])
    if(hash===last)return
    drawGrid(role,p,index)
    last=hash
  }
  addEventListener('keydown',e=>{
    if(!active||e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault();e.stopImmediatePropagation()
    const command=({ArrowUp:'prev',ArrowDown:'next',ArrowLeft:'less',ArrowRight:'more',Escape:'settings',Enter:'done',p:'settings',P:'settings','-':'less','=':'more','+':'more'})[e.key]
    if(command)action(command)
  },true)
  addEventListener('click',e=>{
    if(!active)return
    const cmd=e.target.closest?.('[data-pattern]')?.dataset.pattern
    if(cmd)action(cmd)
  },true)
  addEventListener('resize',()=>{if(active)update(true)})
  return {update,action,get active(){return active}}
}
