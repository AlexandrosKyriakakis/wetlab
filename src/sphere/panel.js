import {Vector3} from 'three'
import {icon,esc,brand} from '../ui/shared.js'
import {guide} from '../guide.js'
import {spatialDetails} from './ruler.js'
import {views,landmarks} from './views.js'

const btn=(action,image,title)=>`<button data-sp="${action}" title="${title}" aria-label="${title}">${icon(image,18)}</button>`
const n=i=>String(i+1).padStart(2,'0')
function map(){
  // Same orientation as the floor-plan tool. One plan unit here is a metre.
  const path='M-2.904 4.299V-4.091H2.925V2.824H2.09V4.299Z'
  const shapes=[[-2.90,-3.775,.76,5.84],[-.676,-3.324,1.434,3.991],[-2.586,-4.091,5.4,.75],
    [2.11,-3.324,.812,5.92],[-2.9,2.4,.74,1.887],[.246,3.46,.60,.81],[1.174,3.45,.625,.821]]
  return `<div class="sp-plan"><svg viewBox="-3.2 -4.46 6.4 9.16" aria-hidden="true">
   <path d="${path}" fill="#173541" stroke="#71939f" stroke-width=".08"/>
   <path d="M-2.904 2.111H-1.87M-.75 2.111H-.01V4.299" fill="none" stroke="#71939f" stroke-width=".085"/>
   <path d="M-2.5 -4.09H-.2M.16 -4.09H2.52" fill="none" stroke="#ddf3fc" stroke-width=".09"/>
   ${shapes.map(([x,y,a,b])=>`<rect x="${x}" y="${y}" width="${a}" height="${b}" rx=".045" fill="#466470"/>`).join('')}
   <path class="sp-cone" fill="#66ffdb55" d="M0 0 L-.92 -1.35 Q0 -1.86 .92 -1.35Z"/>
   </svg>
   ${views.map(v=>`<button title="${v.title}" aria-label="${v.title}" style="left:${(v.eye[0]+3.2)*100/6.4}%;top:${(v.eye[2]+4.46)*100/9.16}%" data-sp="move-${v.i}">${v.i+1}</button>`).join('')}
   </div>`
}
const diagram=()=>`<div class="sp-caption">Choose a viewpoint</div>
  <div class="sp-picker">${map()}<div>
  ${views.map(v=>`<button data-sp="move-${v.i}"><span>${n(v.i)}</span>${v.title}</button>`).join('')}
  </div></div><div class="sp-keyrow">1 – 8 &nbsp; Jump &nbsp; · &nbsp; M &nbsp; Map &nbsp; · &nbsp; 0 &nbsp; Reset</div>`

export function panel(offline,mirror){
  const root=document.createElement('section')
  root.id='skyRoom'
  root.hidden=true
  root.classList.toggle('sp-mirror',!!mirror)
  root.setAttribute('aria-label','360° rendered views')
  root.tabIndex=-1
  const home=offline?'http://127.0.0.1:4242/':''
  root.innerHTML=`<div class="sp-pad" aria-hidden="true"></div>
    <div class="sp-pins"></div>
    <div class="sp-loading" role="status" hidden></div>
    ${mirror?'':`<div class="sp-toolbar">
      <div class="sp-product">${brand}<strong>Moneta</strong> <b>360°</b></div>
      <div class="sp-credit"><span>Blender render</span> <small>Optical replay frozen at 17.3 s</small></div>
      <div class="sp-actions">${btn('hide','EyeOff','Hide controls · H')}${btn('full','Maximize','Full screen')}
      ${offline?`<a href="${home}" target="_blank" rel="noopener">Live lab ${icon('ArrowUpRight',15)}</a>`:`<button class="sp-resume" data-sp="walk" aria-label="Walk here" title="Walk here">${icon('Footprints',16)} <span>Walk here</span></button>${btn('exit','X','Return to the live lab · Esc')}`}</div>
    </div>
    <div class="sp-idle">Drag to look &nbsp; · &nbsp; Click to identify &nbsp; · &nbsp; Q to measure</div>
    <div class="sp-footer">
      <div class="sp-left">
        <div class="sp-caption"><span class="sp-current">01</span> / 08 &nbsp; <span class="sp-split">•</span> &nbsp; <span class="sp-height"></span></div>
        <div class="sp-title"><span></span> ${btn('about','Info','About this view · I')}</div>
        <div class="sp-nav">${btn('previous','ChevronLeft','Previous view · [')}
        <div class="sp-stops">${views.map(v=>`<button title="${v.title}" aria-label="View ${v.i+1}, ${v.title}" data-sp="move-${v.i}"><i></i></button>`).join('')}</div>
        ${btn('next','ChevronRight','Next view · ]')}</div>
      </div>
      <div class="sp-controls">
        <div class="sp-bar">${btn('labels','MapPin','Equipment labels · L')}${btn('ruler','Ruler','Measure two surfaces · Q')}${btn('map','Map','Choose a viewpoint · M')}${btn('turn','Play','Auto rotate · Space')}</div>
        <div class="sp-bar">${btn('minus','Minus','Zoom out')}<button data-sp="reset" title="Reset view · 0">1×</button>${btn('plus','Plus','Zoom in')}</div>
      </div>
    </div>
    <aside class="sp-info" hidden><button data-sp="dismiss" aria-label="Close details">${icon('X',17)}</button><div class="sp-body"></div></aside>`}`
  document.body.appendChild(root)
  const q=s=>root.querySelector(s)
  const pins=q('.sp-pins'),load=q('.sp-loading'),body=q('.sp-body'),info=q('.sp-info')
  const pos=new Vector3()
  let items=[],last=-1,selected=''
  const set=(sel,text)=>{if(q(sel).textContent!==text)q(sel).textContent=text}
  function mark(i){
    const v=views[i]
    last=i
    pins.innerHTML=v.spots.map(id=>`<button data-sp="spot-${id}" aria-label="${esc(guide[id].title)}" hidden><i></i><span>${esc(guide[id].title)}</span></button>`).join('')
    items=v.spots.map((id,j)=>({button:pins.children[j],at:landmarks[id],id}))
    if(mirror)return
    set('.sp-current',n(i))
    set('.sp-title>span',v.title)
    set('.sp-height',v.eye[1].toFixed(2)+' m eye height')
    root.querySelectorAll('.sp-stops button').forEach((el,k)=>el.setAttribute('aria-current',k===i))
  }
  function showContent(s){
    const v=views[s.i]
    if(!s.hit)info.classList.remove('sp-align-left')
    if(!s.info){info.hidden=true;return}
    if(s.info==='map'){
      body.innerHTML=diagram()
      body.querySelectorAll('[data-sp]').forEach(el=>el.setAttribute('aria-current',el.dataset.sp==='move-'+s.i))
    }else if(s.info==='about'){
      body.innerHTML=`<div class="sp-caption">View ${n(v.i)} &nbsp; / &nbsp; 08</div>
        <h2>${v.title}</h2><p>${v.note}</p>
        <p class="sp-fine">A fixed rendering of the model. The real room’s layout is estimated from a plan. The furnishings, exterior view and device placement are illustrative.${offline?' Open Moneta.app before using links to the live lab.':' Any active simulation continues in the live lab.'}</p>
        <div class="sp-links"><button data-sp="labels-show">${icon('MapPin',15)} Show objects</button><button data-sp="map">${icon('Map',15)} Viewpoints</button></div>`
    }else{
      const data=guide[s.info]
      if(!data){info.hidden=true;return}
      const label=`Inspect in live lab ${icon('ArrowUpRight',16)}`
      body.innerHTML=`<div class="sp-caption">Object &nbsp; / &nbsp; ${v.title}</div>
        <h2>${esc(data.title)}</h2><p>${esc(data.what)}</p>
        <h3>Why it’s here</h3><p>${esc(data.why)}</p>
        ${spatialDetails(s.hit)}
        <div class="sp-links">${offline?`<a target="_blank" rel="noopener" href="${home}#exhibit/${s.info}">${label}</a>`:`<button data-sp="inspect-${s.info}">${label}</button>`}</div>`
    }
    info.hidden=false
    info.scrollTop=0
  }
  function update(s){
    const changed=last!==s.i
    if(changed)mark(s.i)
    root.classList.toggle('sp-clear',s.clean)
    pins.hidden=!s.labels||s.clean||!!s.info||!!s.measure||!load.hidden
    if(mirror)return
    if(changed||selected!==s.info){
      selected=s.info
      showContent(s)
    }
    set('[data-sp=reset]',(Math.round(s.zoom*10)/10)+'×')
    for(const action of ['turn','labels','map','about']){
      const el=q('[data-sp='+action+']')
      const pressed=String(!!s[action]||s.info===action)
      if(el.getAttribute('aria-pressed')!==pressed){
        el.setAttribute('aria-pressed',pressed)
        if(action==='turn'){
          el.innerHTML=icon(s.turn?'Pause':'Play',18)
          el.setAttribute('aria-label',s.turn?'Pause rotation':'Auto rotate')
        }
      }
    }
    q('[data-sp=ruler]').setAttribute('aria-pressed',String(!!s.measure))
    const cone=q('.sp-cone')
    if(cone){
      const [x,,z]=views[s.i].eye
      cone.setAttribute('transform',`translate(${x} ${z}) rotate(${s.heading*180/Math.PI})`)
    }
  }
  function project(c,s){
    if(pins.hidden)return
    const used=[]
    const top=mirror?24:68,bottom=innerHeight-(mirror?24:innerWidth<=640?164:144)
    for(const {button,at} of items){
      pos.fromArray(at).project(c)
      const x=(pos.x+1)*innerWidth/2,y=(1-pos.y)*innerHeight/2
      const ok=pos.z>-1&&pos.z<1&&x>22&&x<innerWidth-22&&y>top&&y<bottom&&!used.some(([a,b])=>Math.abs(x-a)<41&&Math.abs(y-b)<41)
      button.hidden=!ok
      if(ok){
        button.style.transform=`translate3d(${x}px,${y}px,0)`
        button.classList.toggle('sp-flip',x>innerWidth-190)
        button.classList.toggle('sp-tight',used.some(([a,b])=>Math.abs(x-a)<177&&Math.abs(y-b)<40))
        used.push([x,y])
      }
    }
  }
  function message(msg,failed=false){
    load.hidden=!msg
    load.innerHTML=msg?`<span>${esc(msg)}</span>${failed&&!mirror?`<button data-sp="retry">Try again</button>`:''}`:''
  }
  return {root,update,project,message,show(){
    root.hidden=false
    root.classList.remove('sp-used')
    document.documentElement.classList.add('sky-open')
    if(!mirror)root.focus({preventScroll:true})
  },hide(){
    root.hidden=true
    document.documentElement.classList.remove('sky-open')
  }}
}
