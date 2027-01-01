import {enabled,one,arrows,isText,isRange,keyIn,adjust,change,contains,padFocus,stickKeys} from './focus.js'
import {padKeyboard} from './keyboard.js'
import {actionDeck,listChoices} from './deck.js'
import {cursorControl} from './cursor.js'
import {coach} from './coach.js'

export function controlsSurface({current,play,notify,reset=()=>{},onCommit,token,prefer,custom=()=>false}){
  const focus=padFocus(),stick=stickKeys(),bar=coach()
  let pending=null,activeScope=''
  function modalReset(){
    focus.clear();bar.hide();stick.reset();reset()
  }
  const keyboard=padKeyboard({onOpen:modalReset,onClose:modalReset,onCommit,token})
  const pointer=cursorControl({activate:b=>activate(b,true),feedback:play})
  const deck=actionDeck({before:modalReset,after:modalReset,open(item){
    if(item.control){
      if(!item.valid()||!contains(current().roots,item.control)){
        notify('This view changed. Open Actions again.')
        return
      }
      activate(item.control)
    }else item.run?.()
  }})
  function later(root,sel){
    pending={root,sel,until:performance.now()+800}
  }
  function update(scope){
    const name=scope.id+'/'+(scope.detail||'')
    if(name!==activeScope){
      focus.clear();activeScope=name
      stick.reset()
    }
    if(pending){
      const {root,sel,until}=pending
      if(!root?.isConnected||performance.now()>until){pending=null}
      else{
        const target=one(root,sel)
        if(target&&contains(scope.roots,target)){
          focus.set(target,scope.roots)
          pending=null
        }
      }
    }
  }
  function closeAll(){
    pointer.stop();focus.clear();bar.hide();stick.reset();pending=null
  }
  function activate(el,point=false){
    if(!enabled(el))return false
    const scope=current()
    if(!point&&!contains(scope.roots,el))return false
    if(el.closest('[inert]')||el.matches(':disabled'))return false
    if(custom(el,scope))return true
    if(isText(el)){
      pointer.stop()
      return keyboard.open(el)
    }
    if(el.localName==='select'){
      pointer.stop()
      return deck.show(el.getAttribute('aria-label')||'Choose an option',listChoices(el,i=>{
        el.selectedIndex=i;change(el);if(el.isConnected)change(el,'change')
        focus.set(el,current().roots)
        play('action')
      }))
    }
    if(el.matches('video,audio')){
      if(el.paused)el.play()?.catch(()=>notify('Playback needs permission in this window.'))
      else el.pause()
      return true
    }
    if(el.matches('input[type=range],[role=slider]')){
      if(!point)focus.set(el,scope.roots)
      notify('Use ← and → to adjust. Hold a trigger for larger steps.')
      return true
    }
    if(el.matches('a[href]')&&el.target==='_blank'&&window.webkit?.messageHandlers?.monetaGamepad){
      notify('External link · Open with a click in Panorama.')
      return true
    }
    if(el.matches('canvas[role=button]'))keyIn(el,'Enter')
    else if(typeof el.click==='function')el.click()
    else keyIn(el,'Enter')
    if(el.matches('[data-item]')&&scope.id==='productDialog')later(scope.root,'article [data-code=visit],article [data-code=rotate]')
    if(el.matches('[data-vv=ask],[data-vv=iris],[data-rr=tab-iris],[data-place=iris],[data-med=ask]'))later(scope.root,'.rrSuggestions button,.vvChoices button,.vvInput input,.rrAsk input')
    play('action')
    return true
  }
  function press(scope,k,p){
    const cur=focus.get(scope.roots)
    if(k==='a'){
      if(cur)return activate(cur)
      if(focus.move(scope.roots,'right',prefer?.(scope)))return true
      return false
    }
    if(!arrows.includes(k)&&k!=='lb'&&k!=='rb')return false
    if((k==='left'||k==='right')&&cur&&isRange(cur)&&adjust(cur,k==='left'?-1:1,Math.abs(p.zoom)>.45))return true
    const ok=focus.move(scope.roots,k,prefer?.(scope))
    if(!ok)focus.pan(scope.roots,['left','up','lb'].includes(k)?-180:180,performance.now())
    return true
  }
  function move(scope,p,now,dt,allowStick=true,allowScroll=true){
    if(allowStick){
      const direction=stick.step(p.x,p.y,now)
      if(direction)press(scope,direction,p)
    }else stick.reset()
    if(allowScroll&&p.ry)focus.pan(scope.roots,p.ry*dt*760,now)
  }
  function overlay(scope,k,p){
    if(keyboard.active){keyboard.press(k);return true}
    if(deck.active){deck.press(k);return true}
    if(pointer.active){pointer.press(scope,k);return true}
    return false
  }
  function animate(scope,p,now,dt){
    if(keyboard.active){keyboard.move(p,now,dt);return true}
    if(deck.active){deck.move(p,now,dt);return true}
    if(pointer.active){pointer.move(scope,p,dt);return true}
    return false
  }
  return {focus,keyboard,pointer,deck,bar,later,update,closeAll,activate,press,move,overlay,animate,
    get over(){return keyboard.active||deck.active||pointer.active}}
}
