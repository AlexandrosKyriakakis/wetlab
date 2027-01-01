// Both GameController and the browser use the standard Xbox arrangement.
// Diagonal motion has one circular dead zone, so small aim adjustments stay
// possible while the sticks are moving and a resting stick never creeps.
export const controls=['a','b','x','y','lb','rb','lt','rt','view','menu','ls','rs','up','down','left','right']
export const defaults=Object.freeze({level:3,sensitivity:100,invert:false})
const finite=n=>Number.isFinite(n)?n:0
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
export function settings(raw={}){
  return {level:Number.isInteger(raw?.level)?clamp(raw.level,0,3):defaults.level,
    sensitivity:Number.isFinite(raw?.sensitivity)?clamp(Math.round(raw.sensitivity/5)*5,30,180):defaults.sensitivity,
    invert:raw?.invert===true}
}
export function radial(x,y,dead=.16,power=1.25){
  x=finite(x);y=finite(y)
  const m=Math.hypot(x,y)
  if(m<=dead)return [0,0]
  const factor=(clamp((m-dead)/(1-dead),0,1)**power)/m
  return [x*factor,y*factor]
}
const trigger=v=>clamp((finite(v)-.075)/.925,0,1)
export function decode(packet){
  if(!packet||!Array.isArray(packet.axes)||packet.axes.length!==4||!Array.isArray(packet.buttons)||packet.buttons.length!==16||
      !packet.axes.every(Number.isFinite)||!packet.buttons.every(Number.isFinite))return null
  const {axes:a,buttons:b}=packet
  const [x,y]=radial(a[0],a[1],.165,1.15)
  const [rx,ry]=radial(a[2],a[3],.155,1.55)
  const zoom=trigger(b[7])-trigger(b[6])
  const buttons=controls.filter((k,i)=>i!==6&&i!==7&&b[i]>.5)
  return {x,y,rx,ry,zoom,buttons,active:!!(x||y||rx||ry||zoom||buttons.length)}
}
export function edgeReader(){
  let lastId,armed=false,held=new Set(),next=0,repeat=''
  function clear(){lastId=undefined;held.clear();armed=false;repeat='';next=0}
  function step(packet,now,repeatArrows=false){
    const cur=decode(packet)
    if(!cur){clear();return null}
    if(packet.id!==lastId){clear();lastId=packet.id}
    // A reconnect or focus change must not turn a held A into a click.
    if(!armed&&!cur.active)armed=true
    if(!armed)return {neutral:false}
    const pressed=cur.buttons.filter(k=>!held.has(k))
    held=new Set(cur.buttons)
    const direction=cur.buttons.find(k=>['up','down','left','right'].includes(k))
    if(!repeatArrows||!direction){repeat='';next=0}
    else if(direction!==repeat){repeat=direction;next=now+440}
    else if(now>=next){next=now+145;pressed.push(direction)}
    return {...cur,pressed,neutral:true}
  }
  return {step,clear}
}
export function eventCue(previous,current){
  if(!previous||!current||!current.id||current.id!==previous.id)return ''
  if(current.status==='completed'&&previous.status!=='completed')return 'finish'
  if(['interrupted','canceled','cancelled','stopped','failed'].includes(current.status)&&previous.status!==current.status)return 'denied'
  if(current.status==='running'&&Number.isInteger(current.step)&&current.step>previous.step)return 'step'
  return ''
}

export const cues=Object.freeze({
  test:[[0,320,1,.50],[500,320,1,.50]],
  contact:[[0,240,1,.24]],
  denied:[[0,135,.94,.31],[230,140,.94,.31]],
  action:[[0,170,.96,.60]],
  step:[[0,140,.89,.48]],
  finish:[[0,165,.94,.44],[285,275,1,.30]]
})
export const gains=[0,.52,.78,1]
