import {selector,visible,enabled,adjust,vector} from './focus.js'

export function floatLayer(id){
  const node=document.createElement('div')
  node.id=id;node.dataset.padDecoration='';node.setAttribute('aria-hidden','true')
  const floating='showPopover' in node
  if(floating)node.setAttribute('popover','manual')
  let previous=null
  function hide(){
    if(!node.isConnected)return
    if(floating&&node.matches(':popover-open'))node.hidePopover()
    node.remove();previous=null
  }
  function show(host){
    if(host===previous&&node.isConnected&&(!floating||node.matches(':popover-open')))return
    hide()
    previous=host
    const parent=host?.isConnected?host:document.body
    parent.append(node)
    if(floating)try{node.showPopover()}catch{}
  }
  return {node,show,hide}
}

// A precision reticle for drawing measurements and other continuous surfaces.
// It is entirely local to the web view. Input never leaves Moneta. The original
// pointerdown target receives the whole gesture instead of browser capture.
export function cursorControl({activate,feedback}){
  const layer=floatLayer('padCursor')
  const el=layer.node
  el.innerHTML='<i></i>'
  let x=0,y=0,active=false,down=null,hot=null
  const clamp=(n,max)=>Math.max(1,Math.min(max-2,n))
  const hit=()=>document.elementFromPoint(x,y)
  function send(target,type,extra={}){
    if(!target)return
    const EventClass=type==='click'?MouseEvent:type==='wheel'?WheelEvent:PointerEvent
    const evt=new EventClass(type,{bubbles:true,cancelable:true,composed:true,view:window,
      clientX:x,clientY:y,button:0,buttons:down?1:0,pointerId:98765,pointerType:'mouse',isPrimary:true,...extra})
    Object.defineProperty(evt,'padInput',{value:true})
    return target.dispatchEvent(evt)
  }
  function style(){
    el.style.left=x+'px';el.style.top=y+'px'
    const target=hit()?.closest(selector)
    if(hot!==target){
      hot?.removeAttribute('data-pad-point')
      hot=target
      if(enabled(hot))hot.setAttribute('data-pad-point','')
    }
    el.classList.toggle('pcHeld',!!down)
  }
  function start(scope){
    if(active)return
    x=Math.round(innerWidth/2);y=Math.round(innerHeight/2)
    active=true
    layer.show(scope.modal);style()
  }
  function point(scope){
    if(down)return
    const target=hit()
    if(!target||target.closest('#stick,[inert],[data-pad-decoration]'))return
    const control=target.closest(selector)
    const model=target.closest('.turntable,.axStage')?.closest('dialog')?.padStage
    if(control&&!enabled(control))return
    down={target,x,y,control,model,moved:false}
    if(!control&&!model)send(target,'pointerdown')
    style()
  }
  function up(cancel=false){
    if(!down)return
    const {target,control,model,moved,x:x0,y:y0}=down
    down=null
    if(control){
      if(!cancel&&enabled(control)&&control.contains(hit())){
        if(control.matches('input[type=range]')){
          const rect=control.getBoundingClientRect()
          const min=Number(control.min)||0,max=Number(control.max||100)
          control.value=String(min+(max-min)*(x-rect.left)/Math.max(1,rect.width))
          for(const type of ['input','change'])control.dispatchEvent(new Event(type,{bubbles:true}))
        }else if(!moved)activate(control)
      }
    }else if(model){
      if(!cancel&&!moved)model.point(x0,y0)
    }else{
      send(target,cancel?'pointercancel':'pointerup')
      send(target,'lostpointercapture')
      if(!cancel&&!moved&&target.isConnected&&target===hit())send(target,'click')
    }
    if(!cancel&&!control)feedback('action')
    style()
  }
  function stop(){
    if(!active)return
    up(true);hot?.removeAttribute('data-pad-point')
    active=false;hot=null;layer.hide()
  }
  function step(dx,dy){
    const px=x,py=y
    x=clamp(x+dx,innerWidth);y=clamp(y+dy,innerHeight)
    if(down&&Math.hypot(x-down.x,y-down.y)>=4)down.moved=true
    if(down?.model)down.model.turn((x-px)*.007,(y-py)*.007,0)
    else if(!down?.control)send(down?.target||hit(),'pointermove')
    style()
  }
  function press(scope,k){
    if(k==='a')point(scope)
    if(k==='b'||k==='view')stop()
    if(k==='rs')step(innerWidth/2-x,innerHeight/2-y)
    if(vector[k])step(...vector[k])
    if(k==='lb'||k==='rb')adjust(hit()?.closest(selector),k==='lb'?-1:1)
  }
  function move(scope,p,dt){
    if(!active)return
    layer.show(scope.modal)
    if(down&&!p.buttons.includes('a'))up()
    if(down&&!down.target.isConnected)up(true)
    const speed=Math.max(570,innerHeight*.96)*dt*(p.zoom<-.1?.15:p.zoom>.1?1.85:1)
    if(p.x||p.y)step(p.x*speed,p.y*speed)
    if(p.ry||p.rx){
      const target=hit(),dy=p.ry*dt*840,dx=p.rx*dt*840
      if(send(target,'wheel',{deltaX:dx,deltaY:dy})){
        for(let n=target;n;n=n.parentElement){
          if(n.scrollHeight>n.clientHeight+1&&/auto|scroll/.test(getComputedStyle(n).overflowY)){
            n.scrollBy(dx,dy);break
          }
        }
      }
    }
  }
  return {start,stop,press,move,get active(){return active},get holding(){return !!down}}
}
