import './plan.css'
import './plan-pose.css'
import {Vector3} from 'three'
import {icon} from './shared.js'

// Keep the rotation, centre and scale of the footprint in sync with the floor mesh.
const unit = Math.sqrt((600 * .3048 ** 2) / 29681.09)
const spanX = 145 * unit, spanZ = 209.6 * unit
const plot = [
  [478.2,333.9], [495.5,333.4], [495.5,300.3], [623.2,300],
  [623.2,509.6], [491.9,509.6], [491.9,504.3], [485.6,504.3],
  [485.6,499.3], [478.2,499.3]
]
const sides = [
  ['tubes','water','terminal','desk'],
  ['microscope','arm','sink','fridge','incubator']
]
const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi))

// Each leader ends on the label, while the actual button remains centered on
// its exact 3D target. The outer labels are ordered along the two aisles.
function columns(pins, box, top, bottom, compact) {
  const labels=[], runs=[]
  for (const [i,ids] of sides.entries()) {
    const dir = i===0 ? -1 : 1
    const list=ids.map(id=>pins.get(id)).filter(Boolean)
    if (!list.length) continue
    const gap=Math.min((bottom-top)/list.length,Math.max(...list.map(p=>p.h)) + (compact?6:11))
    const y=list.map(p=>p.y)
    const fridge=list.findIndex(p=>p.id==='fridge')
    if(fridge>=0) y[fridge]-=gap*.52
    y[0]=Math.max(y[0],top+gap/2)
    for(let n=1;n<y.length;n++) y[n]=Math.max(y[n],y[n-1]+gap)
    y[y.length-1]=Math.min(y.at(-1),bottom-gap/2)
    for(let n=y.length-2;n>=0;n--) y[n]=Math.min(y[n],y[n+1]-gap)
    const edge = dir===1 ? box.r : box.l
    const margin = Math.min(compact?18:32,
      (dir===1 ? box.right-edge : edge-box.left)-Math.max(...list.map(p=>p.w)))
    const end=edge+dir*margin
    for(const [j,p] of list.entries()) {
      const row=y[j]
      labels.push([p,dir===1?end:end-p.w,row-p.h/2])
      const target = end-dir*3
      const elbow = p.id==='incubator' ? p.x+Math.min(18,box.scale*.41)
        : p.x+dir*Math.min(Math.abs(target-p.x)*.6,Math.abs(row-p.y)+10)
      runs.push('M'+p.x+' '+p.y+' L'+elbow+' '+row+' H'+target)
    }
  }
  return {labels,runs}
}

// In portrait view the floor gets the full width. Rank the nearby positions,
// rejecting those which obscure another pin, label or control. A compact
// second ring handles neighbouring cabinets on a small phone.
const preferences = {
  fridge:['E','S','NE'],incubator:['W','N','SW'],desk:['N','S','NE'],
  terminal:['N','S','W'],sink:['N','S','W'],arm:['S','E','N'],
  microscope:['N','W','S'],water:['S','N','E'],tubes:['N','W','E']
}
function innerLabels(pins, box, top, bottom, diameter, visitor) {
  const labels=[],runs=[], r=diameter/2
  const blocked=[...pins.values()].map(({x,y})=>[x-r,y-r,x+r,y+r])
  blocked.push(visitor.bounds)
  function cost([a,b,c,d]) {
    let area=0
    for (const [l,t,h,k] of blocked) {
      area+=Math.max(0,Math.min(c,h)-Math.max(a,l)+2) * Math.max(0,Math.min(d,k)-Math.max(b,t)+2)
    }
    return area
  }
  for(const id of Object.keys(preferences)) {
    const p=pins.get(id)
    if(!p)continue
    let best,score=Infinity
    const candidates=[...new Set([...preferences[id],'N','S','E','W','NE','NW','SE','SW'])]
    for(const offset of [4,16,30,45]) {
      for (const [rank,d] of candidates.entries()) {
        const dx=d.includes('E')?1:d.includes('W')?-1:0
        const dy=d.includes('S')?1:d.includes('N')?-1:0
        const x=clamp(p.x+dx*(r+p.w/2+offset)-p.w/2,box.left,box.right-p.w)
        const y=clamp(p.y+dy*(r+p.h/2+offset)-p.h/2,top,bottom-p.h)
        const bounds=[x,y,x+p.w,y+p.h],overlap=cost(bounds)
        const tx=clamp(p.x,x,x+p.w),ty=clamp(p.y,y,y+p.h)
        const distance=Math.hypot(tx-p.x,ty-p.y)
        const effort=1000*overlap+distance+rank*1.1+offset*.2
        if(effort<score){score=effort;best={x,y,tx,ty,bounds,distance}}
      }
      if(score<1000)break
    }
    blocked.push(best.bounds)
    labels.push([p,best.x,best.y])
    if(best.distance>r+6)runs.push('M'+p.x+' '+p.y+' L'+best.tx+' '+best.ty)
  }
  return {labels,runs}
}

// Keep the walking camera's position and heading when switching to the
// overhead camera. Zoom, pitch and eye height do not change the footprint.
function entryPose(camera){
  const {x,z}=camera.position
  const direction=camera.getWorldDirection(new Vector3())
  const angle=Math.atan2(direction.x,-direction.z)
  return {x,z,angle}
}

function visitorMark(visitor,labels,diameter,box,top,bottom,compact,scaleBar){
  const {x,y,angle,radius}=visitor
  const blocked=[]
  if(scaleBar)blocked.push([scaleBar.left,scaleBar.top,scaleBar.right,scaleBar.bottom])
  const fits=([a,b,c,d])=>a>=box.left&&b>=top&&c<=box.right&&d<=bottom&&
    blocked.every(([l,t,r,h])=>a>=r+3||c<=l-3||b>=h+3||d<=t-3)
  for(const [p,l,t] of labels){
    const r=diameter/2
    blocked.push([p.x-r,p.y-r,p.x+r,p.y+r],[l,t,l+p.w,t+p.h])
  }
  // On a very small plan the eye can be directly beneath an equipment
  // marker. Keep its button intact and tether the arrow to the exact point.
  let a=x,b=y,r=radius
  const clear=()=>fits([a-r,b-r,a+r,b+r])
  if(!clear()){
    r=Math.max(7,radius*.7)
    for(let d=3;!clear()&&d<80;d+=3){
      for(let i=0;i<16&&!clear();i++){
        a=x+Math.sin(i*Math.PI/8)*d
        b=y+Math.cos(i*Math.PI/8)*d
      }
    }
    if(!clear())return ''
  }
  const link=a===x&&b===y?'':`<path class="planTether" d="M${x} ${y}L${a} ${b}"/>`
  // Leave the equipment leader lines legible. Prefer a label behind the
  // arrow. The compact version omits it if there is only room for the mark.
  for(const [p,l,t] of labels){
    blocked.push([Math.min(p.x,l),Math.min(p.y,t),Math.max(p.x,l+p.w),Math.max(p.y,t+p.h)])
  }
  const choices=[[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]
  const score=([dx,dy])=>dx*Math.sin(angle)-dy*Math.cos(angle)+Math.abs(dx*dy)
  choices.sort((u,v)=>score(u)-score(v))
  function caption(name,w,h){
    for(const [dx,dy] of choices){
      const l=a+dx*(r+4+w/2)-w/2,t=b+dy*(r+4+h/2)-h/2
      if(!fits([l,t,l+w,t+h]))continue
      return `<g class="planHere" transform="translate(${l} ${t})">
        <rect width="${w}" height="${h}" rx="7"/><text x="${w/2}" y="${h/2}" dy=".35em" text-anchor="middle">${name}</text>
      </g>`
    }
    return ''
  }
  const text=(!compact&&caption('You are here',96,26))||caption('You',38,21)
  return `<g id="planPose">${link}
    <g class="planArrow" transform="translate(${a} ${b}) rotate(${angle*180/Math.PI}) scale(${r/14})">
      <path d="M0 -12L8 9L0 5L-8 9Z"/>
    </g>${text}</g>`
}

// A one-metre bar shares the model's actual projection. It only appears if
// there is room above the first right-hand callout, clear of the drawing.
function scaleBar(labels,{r,t,right,scale}) {
  const first=labels.find(([p])=>p.id==='microscope')
  if(!first || scale<32 || first[2]-t<47 || right-r<scale+16)return ''
  const x=Math.min(first[1],right-scale-8)
  return `<g class="planScale" transform="translate(${x} ${t+24})">
    <path d="M0 -5V0H${scale}V-5 M${scale/2} -3V0" fill="none" stroke="currentColor" stroke-width="1.25"/>
    <text x="${scale/2}" y="-10" text-anchor="middle" fill="currentColor">1 m</text>
  </g>`
}

export function floorPlan({hud,w,redraw,project,stations}) {
  const panel=hud.querySelector('#planInfo')
  const anchors=hud.querySelector('#points')
  const graphic=document.createElement('div')
  graphic.id='planGraphic'
  graphic.hidden=true
  graphic.innerHTML='<svg class="planGrid" width="100%" height="100%"></svg><svg class="planLeaders" width="100%" height="100%"></svg>'
  anchors.before(graphic)
  const grid=graphic.querySelector('.planGrid'), lines=graphic.querySelector('.planLeaders')
  panel.setAttribute('aria-label','Floor plan and room dimensions')
  panel.innerHTML=`
    <div class="planHead">
      <div class="tag">${icon('Map',14)} Moneta</div>
      <h2>ScaleLab 6</h2>
      <p>Babraham Research Campus</p>
    </div>
    <dl class="planFacts">
      <div><dt>Gross area</dt><dd>600 ft² <span>·</span> 55.74 m²</dd></div>
      <div><dt>Est. inside span</dt><dd>5.83 × 8.39 m</dd></div>
    </dl>
    <p id="planNote">Look for suite 6 on the <a href="https://babraham.com/media/0ovc3at2/monteta_scalelab6_261118-outlines.svg" target="_blank" rel="noopener noreferrer">original plan ${icon('ArrowUpRight',13)}</a></p>
    <div class="planLinks">
      <button type="button" class="secondary" data-do="cutaway" title="Furnished cutaway" aria-label="Furnished cutaway">${icon('Box',16)}<span>Cutaway</span></button>
      <button type="button" class="secondary" data-do="plan" title="Return to the 3D room" aria-label="Return to the 3D room">${icon('Footprints',16)}<span>Walk</span></button>
    </div>`
  let enabled=false,stamp='',observed=null,entry
  const xy=(x,z)=>project(new Vector3(x,0,z))
  function position() {
    if(!enabled || !w.plan)return
    const width=innerWidth,height=innerHeight
    const rail=width>=550 && width/height>=1.12
    const compact=height<520||width<800
    const short=height<420
    panel.dataset.layout=rail?'rail':'bottom'
    panel.dataset.size=compact?'compact':'full'
    panel.dataset.short=short?'yes':'no'
    hud.classList.toggle('planRail',rail)
    const edge=Number.parseFloat(getComputedStyle(hud).getPropertyValue('--edge'))||14
    const topBar=hud.querySelector('#top').getBoundingClientRect()
    const card=panel.getBoundingClientRect()
    const external=rail || width>=660 || short || (width>=465 && height<=550)
    const pad=compact?8:16
    const left=rail?card.right+pad:pad, right=width-pad
    const top=Math.max(topBar.bottom+pad,edge),bottom=(rail?height:card.top)-pad
    const gutter=external?(compact?clamp((right-left)*.29,104,122):clamp((right-left)*.215,127,170)):6
    const scale=Math.min((right-left-2*gutter)/spanX,(bottom-top-2*pad)/spanZ)
    if(!(scale>0))return
    const cx=(left+right)/2,cy=(top+bottom)/2
    const c=w.mapCam
    c.zoom=scale*(c.top-c.bottom)/height
    c.position.x=(width/2-cx)/scale
    c.position.z=(height/2-cy)/scale
    c.updateProjectionMatrix()
    c.updateMatrixWorld(true)
    const [l,t]=xy(-spanX/2,-spanZ/2), [r,b]=xy(spanX/2,spanZ/2)
    const outline=plot.map(([u,v])=>xy((550.7-u)*unit,(404.8-v)*unit).slice(0,2).join(' ')).join(' L')
    const box={left,right,l,t,r,b,scale}
    const diameter=clamp(scale*.79,9,compact?21:24)
    anchors.style.setProperty('--spot',diameter+'px')
    anchors.dataset.small=compact?'yes':'no'
    const pins=new Map()
    for(const button of anchors.querySelectorAll('[data-pin]')){
      const id=button.dataset.pin
      const [x,y]=project(new Vector3(...stations[id][1]))
      button.hidden=false
      button.style.left=x+'px'
      button.style.top=y+'px'
      const label=button.querySelector('span')
      const {width:w,height:h}=label.getBoundingClientRect()
      pins.set(id,{id,x,y,w,h,button})
    }
    const [x,y]=xy(entry.x,entry.z),radius=clamp(scale*.26,8,17)
    const visitor={x,y,angle:entry.angle,radius,bounds:[x-radius,y-radius,x+radius,y+radius]}
    const {labels,runs}=external?columns(pins,box,top,bottom,compact):innerLabels(pins,box,top,bottom,diameter,visitor)
    const step=scale<38?scale:scale/2
    grid.innerHTML=`<defs><pattern id="meterGrid" patternUnits="userSpaceOnUse" x="${cx}" y="${cy}" width="${step}" height="${step}"><path d="M${step} 0H0V${step}" fill="none" stroke="#90d5d9" stroke-opacity=".105" stroke-width="1"/></pattern></defs>
      <path d="M0 0 H${width} V${height} H0Z M${outline}Z" fill-rule="evenodd" fill="url(#meterGrid)"/>
      <path d="M${outline}Z" fill="none" stroke="#d1f6f7" stroke-opacity=".72" stroke-width="1"/>
      ${external?scaleBar(labels,box):''}`
    for(const [p,x,y] of labels){
      p.button.style.setProperty('--tag-x',x-p.x+diameter/2+'px')
      p.button.style.setProperty('--tag-y',y-p.y+diameter/2+'px')
    }
    const d=runs.join(' ')
    const leaders=d?`<path d="${d}" stroke="#0a222e" stroke-width="3.3" opacity=".8"/><path d="${d}" stroke="#8ae7d8" stroke-width="1.25"/>`:''
    const ruler=grid.querySelector('.planScale')?.getBoundingClientRect()
    lines.innerHTML=leaders+visitorMark(visitor,labels,diameter,box,top,bottom,compact,ruler)
    observed=anchors.firstElementChild
    stamp=width+' '+height
    redraw(.18)
  }
  function update(isVisible) {
    const previous=enabled
    enabled=isVisible
    graphic.hidden=!enabled
    if(!enabled){
      hud.classList.remove('planRail')
      return
    }
    if(!previous){
      entry=entryPose(w.inputCamera||w.camera)
      const bearing=['top','top right','right','bottom right','bottom','bottom left','left','top left']
      graphic.setAttribute('role','img')
      graphic.setAttribute('aria-label','You are here. Facing the '+bearing[(8+Math.round(entry.angle*4/Math.PI))%8]+' of the plan.')
    }
    position()
  }
  function after() {
    if(!enabled)return
    if(stamp!==innerWidth+' '+innerHeight || observed!==anchors.firstElementChild)position()
    // The general walk view hides edge markers. Every Plan target has
    // reserved space and must stay addressable on short screens.
    for(const pin of anchors.children)if(pin.hidden)pin.hidden=false
  }
  document.fonts.ready.then(()=>{if(enabled)position()})
  return {update,after}
}
