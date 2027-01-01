import {controls} from './input.js'
import {controlsSurface} from './surface.js'
import {scopeOf,primary} from './routes.js'
import {one,stickKeys,keyIn} from './focus.js'
import {screenItems} from './deck.js'

function validPad(p){
  return p&&['x','y','rx','ry','zoom'].every(v=>Number.isFinite(p[v])&&Math.abs(p[v])<=1.001)&&
    ['buttons','pressed'].every(k=>Array.isArray(p[k])&&p[k].length<=16&&p[k].every(v=>controls.includes(v)))
}
// Only one center controller exists. A targeted peer accepts discrete pad
// controls for the current layout epoch. No draft, action selector, microphone
// command or native window focus request is sent over this channel.
export function screenLink({role,epoch,post,w,diagnostic,validRole}){
  if(diagnostic)return
  const master=role==='center'
  let receiver,local=null,serial=0,active=0,sent=0,seen=0,peer='',expires
  const answer=op=>post({kind:'padReply',to:'center',op,epoch:epoch(),serial:active})
  function stop(){
    clearTimeout(expires)
    local?.stop();active=0
  }
  function send(to,value){
    if(!master||!epoch()||to==='center'||!validRole(to))return
    if(value.type==='enter'){peer=to;serial++;sent=0}
    if(peer!==to)return
    const payload={kind:'padControls',to,epoch:epoch(),serial,seq:++sent,type:value.type}
    if(value.type==='buttons'){
      if(!validPad(value.p))return
      const {x,y,rx,ry,zoom,buttons,pressed}=value.p
      payload.p={x,y,rx,ry,zoom,buttons,pressed}
    }
    post(payload)
    if(value.type==='release')peer=''
  }
  function message(d){
    if(!epoch()||d.epoch!==epoch()||d.to!==role||document.hidden)return
    if(master){
      if(d.kind==='padReply'&&d.from===peer&&serial===d.serial&&['ack','back','action'].includes(d.op))
        receiver?.(peer,d.op)
      return
    }
    if(d.from!=='center'||d.kind!=='padControls'||!Number.isSafeInteger(d.serial)||!Number.isSafeInteger(d.seq))return
    if(d.type==='enter'&&d.serial>serial){
      stop()
      serial=active=d.serial;seen=d.seq
      if(!local)local=remoteSurface(w,op=>{if(active)answer(op)})
      local.start();answer('ack')
    }else if(!active||active!==d.serial||d.seq<=seen)return
    else if(d.type==='release'){stop();return}
    else if(d.type==='buttons'&&validPad(d.p)){
      seen=d.seq
      local.step(d.p)
      if(d.seq%6===0||!d.p.buttons.length)answer('ack')
    }else return
    clearTimeout(expires);expires=setTimeout(stop,2300)
  }
  addEventListener('pagehide',stop)
  if(!master)document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  return {send,message,receive(fn){receiver=fn}}
}

function remoteSurface(w,reply){
  const current=()=>scopeOf(w,true)
  const UI=controlsSurface({current,prefer:primary,play:()=>reply('action'),notify:()=>{},
    custom:el=>el.matches('#mic,[data-rr=speak],[data-vv=mic],a[target=_blank]')})
  const {keyboard,bar,deck,focus}=UI
  const view=stickKeys(),motion=stickKeys()
  let last=0
  function stop(){
    UI.closeAll()
    keyboard.close(false);deck.close()
    last=0
  }
  function draw(s,now){
    if(UI.over)return bar.hide()
    const empty=!s.roots?.length
    bar.show(s,focus.current,now,empty?'No controls in this view · View to return':'View · Return to center')
  }
  function start(){
    stop()
    const s=current()
    UI.update(s)
    if(s.roots.length)focus.move(s.roots,'right',primary(s))
    draw(s,performance.now())
  }
  function step(p){
    const now=performance.now(),dt=Math.min((now-last)/1000,.065)
    last=now
    const s=current()
    UI.update(s)
    for(const k of p.pressed){
      if(UI.overlay(s,k,p))break
      if(k==='b'){
        if(s.id==='visitBook')one(s.roots,'[data-book=close]')?.click()
        else reply('back')
      }else if(k==='y'){
        const input=one(s.roots,'#ask input,.rrAsk input,.vvInput input,.ew-field')
        if(input)keyboard.open(input)
        else one(s.roots,'[data-rr=tab-iris],[data-vv=ask]')?.click()
      }else if(k==='x'){
        deck.show('On this display',[{id:'here',label:'On screen',items:screenItems(s.roots)}])
      }else UI.press(s,k,p)
      break
    }
    if(!UI.animate(s,p,now,dt)){
      const image=one(s.roots,'.rs-stage,.rsStage, [data-ri-pane]')
      if(image){
        const dir=view.step(p.rx,p.ry,now,.18),z=motion.step(p.zoom,0,now,.23)
        if(dir)keyIn(image,'Arrow'+dir[0].toUpperCase()+dir.slice(1))
        if(z)keyIn(image,z==='left'?'+':'-')
      }
      UI.move(s,p,now,dt,true,!image)
    }
    draw(s,now)
  }
  return {start,step,stop}
}
