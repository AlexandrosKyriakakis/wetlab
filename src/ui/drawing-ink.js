import {clamp,distanceText,projected} from './drawing-layout.js'
function numberLabel(value,x,y,vertical){
  const t=value.toFixed(2),w=t.length*7+12
  const transform=`translate(${x} ${y}) ${vertical?'rotate(-90)':''}`
  return `<g transform="${transform}"><rect class="diTag" x="${-w/2}" y="-8" width="${w}" height="16" rx="3"/><text y="4">${t}</text></g>`
}
function across(cx,view,at,value){
  const a=cx-view/2,b=cx+view/2,Y=at+15
  const short=view<value.toFixed(2).length*7+23
  return `<g class="diSpan diWidth"><path d="M${a} ${at+3}V${Y+5} M${b} ${at+3}V${Y+5} M${a-2} ${Y}H${b+2} M${a-3} ${Y+3}l6 -6 M${b-3} ${Y+3}l6 -6"/>
    ${numberLabel(value,cx,Y+(short?14:0),false)}</g>`
}
function down(cy,view,at,value){
  const a=cy-view/2,b=cy+view/2,X=at-19
  const short=view<value.toFixed(2).length*7+23
  return `<g class="diSpan diHeight"><path d="M${at-3} ${a}H${X-5} M${at-3} ${b}H${X-5} M${X} ${a-2}V${b+2} M${X-3} ${a+3}l6 -6 M${X-3} ${b+3}l6 -6"/>
    ${numberLabel(value,X-(short?14:0),cy,true)}</g>`
}
export function dimensionLines(port,plan){
  if(port==='iso')return ''
  const {x,y,u,v,px}=plan
  return (port!=='top'?across(x,u*px,y+v*px/2,u):'')+
    (port!=='right'?down(y,v*px,x-u*px/2,v):'')
}
export function rulerInk(points,preview,plan,w,h){
  if(!points.length)return ''
  const dot=(p,label)=>`<circle cx="${p.x}" cy="${p.y}" r="5"/><text class="diDot" x="${p.x+12}" y="${p.y-7}">${label}</text>`
  const a=plan.screen(points[0])
  const p=points[1]||preview
  let ink=dot(a,'A')
  if(p){
    const b=plan.screen(p)
    const length=distanceText(projected(points[0],p))
    const n=length.length*7.9+18
    const x=clamp((a.x+b.x)/2,n/2+4,w-n/2-4)
    const y=clamp((a.y+b.y)/2-21,50,h-16)
    ink=`<line class="diRulerBase" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><line class="diRulerLine" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`+ink+dot(b,'B')+
      `<g transform="translate(${x} ${y})"><rect rx="6" x="${-n/2}" y="-12" width="${n}" height="24"/><text y="4">${length}</text></g>`
  }
  return `<g class="diRuler${preview?' preview':''}">${ink}</g>`
}
