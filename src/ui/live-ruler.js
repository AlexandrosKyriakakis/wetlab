// The points stay fixed in room coordinates as you move or turn. Clip the
// segment against each eye frustum before dividing by depth. A point behind
// one display can be visible on a side panel.
import {screenLine,lengths} from '../sphere/rays.js'
const mm=v=>(v*1000).toFixed(1)+' mm'
export function rulerText(marks){
  if(!marks.length)return 'Pick a surface for point A'
  if(marks.length===1)return 'Pick another surface for point B'
  const {length}=lengths(...marks)
  return 'A – B   '+mm(length)+' · Model distance'
}
const active=new WeakMap()
export function drawMarks(svg,camera,marks){
  if(!svg)return
  if(!marks?.length){
    if(active.has(svg)){svg.replaceChildren();active.delete(svg)}
    return
  }
  const {points,line}=screenLine(camera,marks,innerWidth,innerHeight)
  const key=JSON.stringify([points,line])
  if(active.get(svg)===key)return
  active.set(svg,key)
  const circles=points.map((point,i)=>{
    if(!point)return ''
    const [x,y]=point
    const cap=(n,s)=>Math.max(14,Math.min(n-14,s))
    const dx=cap(innerWidth,x+18),dy=cap(innerHeight,y-20)
    const name=i?'B':'A'
    return `<g data-point="${name}"><circle cx="${x}" cy="${y}" r="5" stroke="white" fill="#14877b" stroke-width="2"/>
      <circle cx="${dx}" cy="${dy}" r="10.5" stroke="#fff9" stroke-width="1" fill="#042c37"/>
      <text x="${dx}" y="${dy+4}" text-anchor="middle" fill="#85ffe1" font-size="12" font-weight="650">${name}</text></g>`
  }).join('')
  let stroke=''
  if(line){
    const [[x,y],[u,v]]=line
    const attrs=`x1="${x}" y1="${y}" x2="${u}" y2="${v}"`
    stroke=`<line ${attrs} stroke="#042c37" stroke-width="4"/><line ${attrs} stroke="#67f4d0" stroke-width="2"/>`
  }
  svg.innerHTML=stroke+circles
}
