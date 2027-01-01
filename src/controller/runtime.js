import {edgeReader,eventCue} from './input.js'
import {screenIndex} from '../panorama/row.js'
import {gamepadDevice} from './device.js'
import {controllerPanel} from './panel.js'
import {controlsSurface} from './surface.js'
import {scopeOf,dockScope,groupsFor,stations,primary,$,rendered} from './routes.js'
import {arrows,enabled,one,keyIn,cancelLayer,isText,isRange,stickKeys} from './focus.js'
import {screenItems} from './deck.js'
import {modelControls} from './modes.js'
import './console.css'

const aim=(nav,room=false)=>nav.pick(innerWidth/2,innerHeight/2,room)
const live=()=>!document.hidden&&document.hasFocus()
const modality=s=>s.id==='panel'&&s.detail==='chat'||['firstVisit','readingRoom'].includes(s.id)&&s.detail==='iris'
const question='#ask input,.rrAsk input,.vvInput input'
const prompts='.prompts [data-query],.vvChoices button,.rrSuggestions button'
const buttonNames={below:'MacBook',left:'Left screen',right:'Right screen'}
export function gameControls(w,nav,ui,redraw,screens){
  const device=gamepadDevice(),reader=edgeReader(),sheetStick=stickKeys()
  const dot=document.createElement('div'),label=document.createElement('div'),legend=document.createElement('button')
  dot.id='padAim';label.id='padHint'
  dot.hidden=label.hidden=legend.hidden=true
  dot.setAttribute('aria-hidden','true')
  legend.type='button';legend.className='padLegend plate'
  legend.innerHTML='<span><strong>A</strong> Use &nbsp; <strong>Y</strong> Iris &nbsp; </span><strong>✚ →</strong> Actions &nbsp; <strong>☰</strong> Controls'
  legend.title='Actions · D-pad right'
  legend.setAttribute('aria-label','Controller actions')
  $('#guideBar')?.prepend(legend)
  document.body.append(dot,label)
  let current=null,owned=false,index=0,priorStep=null,hitAt=-Infinity
  let until=0,lastImpact=-Infinity,contact=false,flash='',flashUntil=0,targetAt=0
  let viewAt=null,dock=false,lastAnalog=false,lastScope=''
  let peer='',peerUntil=0,lastPeer=0,peerActive=false,lessonAt=0
  function scope(){
    const s=scopeOf(w)
    if(dock&&s.id==='walk')return dockScope()
    if(s.id!=='walk')dock=false
    return s
  }
  function announce(t,ms=1450){flash=t;flashUntil=performance.now()+ms;targetAt=0}
  function play(cue){
    if(!live()||!current||!panel.prefs.level||!current.rumble)return Promise.resolve(false)
    const now=performance.now()
    if(cue!=='test'&&now<until)return Promise.resolve(false)
    until=now+({test:865,finish:590,denied:395,contact:265}[cue]||170)
    return device.play(cue,panel.prefs.level)
  }
  function stopMotion(){
    nav.controller();viewAt=null
    dot.hidden=label.hidden=true;targetAt=0;surface?.bar.hide()
    sheetStick.reset()
  }
  function typingDone(el,sent){
    if(sent){
      const r=el.closest('#panel,#readingRoom,#firstVisit')
      if(r)surface.later(r,prompts)
      play('action')
    }else if(el.isConnected){
      const s=scope()
      if(s.id==='panel'&&s.detail==='catalog')surface.later(s.root,'.catalogRow')
      else if(s.id==='productDialog')surface.later(s.root,'[data-item][aria-current=true]')
      else surface.focus.set(el,s.roots)
    }
  }
  const surface=controlsSurface({current:scope,play,notify:announce,reset:stopMotion,prefer:primary,onCommit:typingDone,
    custom(el,s){
      if(el.matches('.padLegend')){openActions();return true}
      if(el.matches('[data-do=chat]')){iris();return true}
      if(el.matches('[data-way=write],[data-vv=write],[data-vv=book],[data-rr=discovery]')){
        w.padLocalBook=true
        try{el.click()}finally{w.padLocalBook=false}
        play('action');return true
      }
      return false
    }
  })
  const {bar,focus,keyboard,deck,pointer,activate}=surface
  const models=modelControls({w,ui,nav,redraw,focus,play,activate,notify:announce})
  function panelReset(){
    stopMotion();focus.clear();reader.clear()
  }
  const panel=controllerPanel({
    onShow(){nav.look.stop();nav.stopWalk();panelReset()},
    onHide(){panelReset();redraw(.35)},
    onActions(){openActions()},
    onChange(p){if(!p.level)device.quiet()},
    test:()=>play('test')
  })
  function show(){
    if(keyboard.active)return
    if(peer)leavePeer()
    if(deck.active)deck.close()
    pointer.stop()
    if(models.gripping)models.end(true)
    panel.show();panel.update(current,!!current)
  }
  window.monetaController=Object.freeze({show,actions:()=>openActions()})
  legend.addEventListener('click',()=>openActions())
  function release(){
    leavePeer();models.end(true);models.reset()
    surface.closeAll()
    stopMotion();legend.hidden=true
    $('#hints')?.removeAttribute('data-using-pad')
    dock=false;owned=false;contact=false;priorStep=null
    flash='';flashUntil=0;lastAnalog=false;lastScope=''
  }
  function reset(){
    device.clear();reader.clear()
    if(owned||current)release()
    current=null
  }
  window.addEventListener('blur',reset)
  window.addEventListener('pagehide',reset)
  document.addEventListener('visibilitychange',reset)
  window.addEventListener('gamepaddisconnected',reset)
  window.addEventListener('pointerdown',e=>{
    if(e.padInput||e.target.closest?.('#padSheet,.padLegend,#padType,#padDeck'))return
    if(owned)release()
  },true)
  window.addEventListener('keydown',e=>{
    if(e.padInput||keyboard.active||deck.active)return
    if(e.key==='F8'&&!isText(e.target)&&!e.metaKey&&!e.altKey&&!e.ctrlKey){
      e.preventDefault();e.stopImmediatePropagation()
      if(!e.repeat)panel.open?panel.close():show()
      return
    }
    if(!panel.open&&owned&&!e.metaKey&&!e.altKey&&!e.ctrlKey)release()
  },true)
  function leavePeer(){
    if(!peer)return
    screens?.controller?.send(peer,{type:'release'})
    peer='';peerActive=false;lastPeer=0;reader.clear()
    stopMotion()
  }
  function enterPeer(role){
    if(!screens?.controller)return
    stopMotion();focus.clear()
    peer=role;peerUntil=performance.now()+1800
    screens.controller.send(role,{type:'enter'})
    reader.clear()
  }
  screens?.controller?.receive((role,op)=>{
    if(role!==peer)return
    if(op==='back'){leavePeer();return}
    if(op==='ack')peerUntil=performance.now()+1800
    if(op==='action')play('action')
  })
  function peerInput(p,now){
    if(now>peerUntil||p.pressed.includes('view')||p.pressed.includes('menu')){
      const expired=now>peerUntil;leavePeer()
      if(expired)announce('Screen unavailable · Back on center')
      return
    }
    if(p.active||peerActive||now-lastPeer>=380){
      lastPeer=now;peerActive=p.active
      screens.controller.send(peer,{type:'buttons',p})
    }
    const count=window.monetaPano?.screens
    bar.show({id:'remote',detail:count?'Screen '+screenIndex(peer,count):buttonNames[peer]},null,now)
  }
  function iris(){
    dock=false;focus.clear()
    ui.remote('chat')
    const root=$('#panel')
    if(root?.dataset.type==='chat')surface.later(root,prompts)
  }
  function dispatch(cmd){
    dock=false;focus.clear()
    if(cmd==='chat'){iris();return}
    if($('#hud')?.classList.contains('minimal')&&cmd!=='hide')ui.remote('hide')
    const reading=({images:'images',seats:'seats',medicine:'medicine',reel:'film'})[cmd]
    if(reading)ui.remote('oncology',reading)
    else ui.remote(cmd)
    if(cmd==='observe')dock=true
    if(cmd==='tour-0'||cmd==='visit-open')lessonAt=0
    play('action')
  }
  function confirmJournal(){
    if(!device.native||!current?.journal)return
    deck.show('Return to your journal?',[{id:'leave',label:'Leave this room',items:[
      {id:'stay',label:'Keep exploring',note:'Continue in 3D',icon:'Footprints'},
      {id:'journal',label:'Return to journal',note:'Press A to close this 3D room',icon:'BookOpen',async run(){
        try{if(await window.webkit.messageHandlers.monetaGamepad.postMessage('journal')===true)return}catch{}
        announce('Use A on the controller or press ⌘E to return.')
      }}
    ]}])
  }
  function openActions(here=false){
    if(keyboard.active||models.gripping||deck.active)return
    const s=scope()
    if(s.id==='voice')return
    nav.look.stop()
    const item=s.id==='walk'&&!nav.transitioning?aim(nav):null
    const links=window.monetaPano?.stats?.().links||[]
    const hereItems=models.shortcuts(s,item)
    if(s.id==='walk'){
      for(const action of screenItems(dockScope().roots)){
        const el=action.control
        if(el.matches('.padLegend,[data-do=look]'))continue
        const valid=action.valid
        delete action.control
        action.run=()=>{if(valid()){dock=true;activate(el);if(!el.closest('#watchWindow'))dock=false}}
        hereItems.push(action)
      }
    }
    const groups=groupsFor(s,{dispatch,here:hereItems,peer:screens?.controller?enterPeer:null,
      links,settings:show,showPointer:()=>pointer.start(scope()),
      returnRoom:device.native&&current?.journal&&s.id==='walk'?confirmJournal:null})
    deck.show(here?'On this screen':'Explore Moneta',groups,here?'here':'start')
  }
  function route(delta){
    focus.clear();dock=false
    const place=stations.indexOf(nav.following)
    if(place!==-1)index=place
    else if(nav.isHome)index=0
    index=(index+delta+stations.length)%stations.length
    ui.remote('inspect-'+stations[index])
    play('step')
  }
  function posture(crawl){
    if(w.plan)return
    if(nav.level(crawl?'x':'c')===false){play('denied');return}
    announce(nav.low?nav.height===.44?'Crawling':'Crouching':'Standing',750)
    play('step')
  }
  function use(){
    if(nav.onFoot){nav.stopWalk();return}
    if(nav.transitioning)return
    const measuring=ui.measuring()
    const item=aim(nav,!!measuring)
    if(item){
      nav.look.stop()
      ui.pick(item)
      play('action')
    }else{
      announce('Aim at an object and press A')
      play('denied')
    }
  }
  function back(s){
    focus.clear()
    if(s.id==='dock'){dock=false;return}
    if(s.id==='library'||s.id==='libZoom'){keyIn($('#library'),'Escape');return}
    if(s.id==='matchPhoto'||s.id==='lifeSize'){keyIn(s.root,'Escape');return}
    if(s.modal){cancelLayer(s.modal);return}
    if(s.id==='walkLesson'){
      const b=one(s.roots,'[data-way=return]')
      if(b){b.click();return}
    }
    if(nav.look.active){nav.look.stop();return}
    if(w.plan&&s.id!=='panel'){nav.toggleMap(false);return}
    if(nav.stopWalk()||ui.escape())return
    if(nav.low)posture(nav.height===.44)
    else nav.resetZoom()
  }

  function press(s,k,p){
    if(panel.open){
      if(k==='y'){panel.close();openActions();return}
      panel.press(k);return
    }
    if(surface.overlay(s,k,p))return
    const {id,detail,root,roots}=s
    if(id==='voice'){
      const b=k==='b'?root.querySelector('[aria-label="Cancel voice question"]'):
        k==='a'&&root.dataset.phase==='listening'?root.querySelector('[aria-label="Send voice question"]'):null
      if(enabled(b))b.click()
      return
    }
    if(k==='menu'){show();return}
    if(models.gripping){models.press(s,k,p);return}
    if(k==='view'){
      if(id==='walk'||id==='plan'){focus.clear();ui.remote('plan')}
      else openActions(true)
      return
    }
    const chat=modality(s)
    if(chat&&(k==='x'||k==='y')){
      const b=one(roots,k==='x'?'#mic,[data-rr=speak],[data-vv=mic]':question)
      if(b)activate(b)
      else announce(k==='x'?'Microphone unavailable here.':'Question field unavailable.')
      return
    }
    if(id==='skyRoom'){
      if(k==='b'){focus.clear();w.sphere.remote('back');return}
      if(k==='a'&&focus.get(roots)){activate(focus.current);return}
      if(arrows.includes(k)){surface.press(s,k,p);return}
      const cmd=({a:'probe',x:'labels',y:'about',lb:'previous',rb:'next',rs:'reset',ls:'map'})[k]
      if(cmd){focus.clear();w.sphere.remote(cmd)}
      return
    }
    if(models.press(s,k,p))return
    if(k==='b'){back(s);return}
    if(id==='panel'){
      if(k==='y'){
        if(detail==='catalog'||detail==='glossary'){
          const field=one(roots,'input[type=search],#find,#glossaryFind')
          if(field){activate(field);return}
        }
        iris();return
      }
      if(k==='x'){
        const target=detail==='inspect'?one(roots,'[data-do=assembly]')||one(roots,'[data-do=study]'):
          detail==='props'?one(focus.get(roots)?.closest('.pr-row')||roots,'[data-prop=arrange]'):detail==='tour'?one(roots,'[data-do=readtour]'):null
        if(target)activate(target)
        else openActions(true)
        return
      }
      if(k==='lb'||k==='rb'){
        if(detail==='inspect'){route(k==='lb'?-1:1);return}
        if(detail==='tour'){
          const navs=[...root.querySelectorAll('.tourProgress [data-do^=tour-]')]
          const i=navs.findIndex(b=>b.classList.contains('here'))
          const next=navs[i+(k==='lb'?-1:1)]
          if(enabled(next))activate(next)
          return
        }
      }
      if(k==='a'&&!focus.current&&detail==='inspect'){
        const b=one(roots,'[data-do=act-0]')
        if(b){activate(b);return}
      }
    }
    if(id==='plan'&&k==='y'){iris();return}
    if(id==='walkLesson'&&k==='y'){iris();return}
    if(id!=='walk'){
      if(k==='rs'&&id==='panel'&&detail==='inspect')nav.resetZoom()
      surface.press(s,k,p)
      return
    }
    if(w.visit.active||ui.blocked())return
    if(k==='y'){iris();return}
    if(k==='ls'&&!p.x&&!p.y){
      const grip=models.gripFor(aim(nav))
      if(grip&&models.begin(grip))play('action')
      return
    }
    if(k==='a'){use();return}
    if(k==='x'){if(ui.measuring())ui.hotkey('backspace');else posture(false);return}
    if(k==='rs'){nav.resetZoom();return}
    if(k==='lb'||k==='rb'){route(k==='lb'?-1:1);return}
    if(k==='down'){posture(true);return}
    if(k==='up'){dispatch('home');return}
    if(k==='left'){dispatch('catalog');return}
    if(k==='right'){openActions();return}
  }
  function move(s,p,now,dt){
    nav.controller()
    if(panel.open){
      const k=sheetStick.step(p.x,p.y,now)
      if(k)panel.press(k)
      if(p.ry)$('#padSheet .pgScroll')?.scrollBy(0,p.ry*dt*725)
      return
    }
    if(surface.animate(s,p,now,dt))return
    const {x,y,zoom}=p
    const scale=panel.prefs.sensitivity/100
    const rx=p.rx*scale,ry=p.ry*scale*(panel.prefs.invert?-1:1)
    const {id,detail}=s
    if(models.gripping){models.move(s,p,dt,now,rx,ry);return}
    if(id==='skyRoom'){
      if(rx||ry)w.sphere.remote('pan',-rx*dt*1.95,-ry*dt*1.5)
      if(zoom)w.sphere.remote('zoom',-zoom*dt*1.18)
      surface.move(s,p,now,dt,true,false)
      return
    }
    if(id!=='walk'&&id!=='walkLesson'){
      const used=models.move(s,p,dt,now,rx,ry)
      surface.move(s,p,now,dt,!['assembly','worktop','inHand'].includes(id),!used)
      if(id==='panel'&&detail==='inspect'&&zoom&&!isRange(focus.current))nav.remoteZoom(zoom*dt*685)
      return
    }
    if(w.visit.active||w.plan||ui.blocked()||w.grips?.active)return
    if(x||y||rx||ry||zoom){
      if(id==='walkLesson'){
        const follow=one(s.roots,'[data-way=follow][aria-pressed=true]')
        if(follow)follow.click()
      }
      focus.clear()
      if(nav.look.active)nav.look.stop()
      nav.controller(x,y,p.buttons.includes('ls'))
      if(rx||ry)nav.remoteLook(rx*dt*584,ry*dt*426)
      if(zoom)nav.remoteZoom(zoom*dt*685)
    }
  }
  function hint(s,now){
    const hidden=!owned||panel.open||keyboard.active||deck.active
    if(hidden){dot.hidden=label.hidden=true;bar.hide();return}
    const walking=s.id==='walk'||s.id==='walkLesson'
    const cursor=pointer.active
    const target=walking&&!cursor&&!models.gripping&&!nav.look.active&&!nav.transitioning&&!nav.onFoot
    dot.hidden=!target
    const note=now<flashUntil?flash:''
    const override=cursor?'pointer':models.gripping?'grip':walking&&ui.measuring()?'measure':''
    if(override||!walking||s.id==='walkLesson'){
      bar.show(s,focus.current,now,models.gripText()||note,override)
    }else bar.hide()
    if(!target){label.hidden=true;targetAt=0;return}
    if(now<targetAt)return
    targetAt=now+122
    const item=aim(nav,!!ui.measuring())
    dot.classList.toggle('hot',!!item)
    const grip=item&&models.gripFor(item)
    const prefix=!note&&item
    const line=note||(item?(ui.measuring()?'Mark point':grip?grip.label+'  ·  LS to move':w.actions.get(item.id)?.[item.action]?.label||ui.lookName(item)):'')
    label.hidden=!line
    if(line&&label.dataset.line!==line){
      label.dataset.line=line;label.textContent=line
      if(prefix){
        const key=document.createElement('b');key.textContent='A';label.prepend(key)
      }
    }
  }
  function tick(now,dt){
    if(!live()){if(current||owned)reset();return}
    const packet=device.read(performance.now())
    if(device.waiting){nav.controller();return}
    if(current&&!packet){
      if(!panel.open&&owned)ui.notice('Controller disconnected · Keyboard and mouse are available.')
      release();reader.clear()
    }
    if(packet&&current?.id!==packet.id){
      if(current)release()
      if(!panel.open&&!w.visit?.active&&!w.reading?.active)ui.notice('Controller connected · D-pad → Actions · Menu for settings.')
    }
    current=packet
    if(!packet){panel.update(null,false);return}
    const p=reader.step(packet,now,panel.open||surface.over||models.gripping||!!peer||!!lastScope&&lastScope!=='walk')
    panel.update(packet,!!p?.neutral)
    if(!p?.neutral){nav.controller();return}
    if(!owned&&!p.active)return
    if(peer){peerInput(p,now);return}
    if(p.active&&!owned){
      if(isText(document.activeElement)&&!p.buttons.length&&!surface.over&&!panel.open)return
      owned=true;targetAt=0;ui.hover?.()
      $('#hints')?.setAttribute('data-using-pad','')
      legend.hidden=false
    }
    if(p.active&&(!lastAnalog||p.pressed.length))document.dispatchEvent(new Event('moneta-pad-action'))
    lastAnalog=p.active
    if(document.body.classList.contains('monetaTeaching')&&now>lessonAt&&$('#panel')?.dataset.type==='tour'){
      lessonAt=now+550
      ui.remote('hide')
    }
    let s=scope()
    surface.update(s)
    lastScope=s.id
    if(panel.open||surface.over||models.gripping||s.id==='voice'){
      viewAt=null
    }else if(p.pressed.includes('view')){viewAt=now}
    let viewChanged=false
    if(viewAt!==null){
      if(!p.buttons.includes('view')){
        viewAt=null;viewChanged=true
        press(s,'view',p)
      }else if(now-viewAt>=640){
        viewChanged=true;stopMotion();focus.clear();pointer.start(s)
      }
    }
    if(!viewChanged)for(const k of p.pressed){
      if(viewAt!==null)break
      press(s,k,p)
      // A simultaneous button cannot act in a newly opened window.
      break
    }
    if(viewChanged||p.pressed.length||s.root&&!Array.isArray(s.root)&&!s.root.isConnected)s=scope()
    move(s,p,now,Math.min(dt,.065))
    hint(s,now)
  }
  function after(now,sim){
    if(!current||!owned||surface.over||panel.open||peer)return
    if(nav.impact&&!contact&&now-lastImpact>480){lastImpact=now;play('contact')}
    if(nav.impact){contact=true;hitAt=now}
    else if(now-hitAt>133)contact=false
    const cue=eventCue(priorStep,sim)
    if(cue)play(cue)
    priorStep={id:sim.id,status:sim.status,step:sim.step}
  }
  return {tick,after,show}
}
