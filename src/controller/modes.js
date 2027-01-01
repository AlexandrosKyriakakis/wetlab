import {arrows,one,keyIn,stickKeys,enabled,visible,change} from './focus.js'
import {action} from './routes.js'

const named=(name)=>'Arrow'+name[0].toUpperCase()+name.slice(1)
const views={ocular:'.oc-lens',microscopy:'.mi-field',lifeSize:'.sizeStage',matchPhoto:'.matchArt',drawing:'figure[data-di-view]',referenceScreen:'.rsStage'}
const scrollChat='#answers,.rrMessages,.vvAnswers,.vvHistory,.sdLog'
const bumpers=['lb','rb']
export function modelControls({w,ui,nav,redraw,focus,play,activate,notify}){
  const nudge=stickKeys(),lens=stickKeys(),magnify=stickKeys()
  let grip=null,blocked=false
  const eye=()=>w.inputCamera||w.camera
  function atlas(root){
    const pane=el=>el?.closest?.('[data-ri-pane]')
    return [pane(focus.current),pane(document.activeElement),one(root,'[data-ri-pane]')].find(b=>visible(b)&&root.contains(b))||root
  }
  function begin(g){
    if(!g||w.grips.active||!w.grips.accept('center',g.key,'start',g.read(),eye().position))return false
    grip=g;blocked=false
    nav.stopWalk();nav.controller();nav.look.stop()
    redraw(.35)
    return true
  }
  function end(cancel=false){
    if(!grip)return false
    w.grips.accept('center',grip.key,cancel?'cancel':'end',grip.read(),eye().position)
    grip=null
    redraw(.5)
    return true
  }
  function shift(to){
    if(!grip)return
    const result=w.grips.accept('center',grip.key,'move',Math.max(0,Math.min(to,1)),eye().position)
    if(!result){end();return}
    if(result.blocked&&!blocked)play('contact')
    blocked=result.blocked
    redraw(.25)
  }
  function gripFor(item){
    return !ui.measuring()&&w.grips?.at(item?.gripHit||item?.hit)
  }
  function gripText(){
    if(!grip)return ''
    const unit=grip.kind==='hinge'?'°':' mm'
    const d=Math.abs(grip.travel)*grip.read()*(unit==='°'?180/Math.PI:1000)
    return (blocked?'Blocked · ':grip.label+' · ')+Math.round(d)+unit
  }
  function keyGrip(k){
    if(k==='a'||k==='b'){end(k==='b');play('action');return}
    if(k==='x')shift(grip.read()<.5?1:0)
    if(arrows.includes(k)){
      const step=(grip.kind==='hinge'?Math.PI/180:.001)/Math.abs(grip.travel)
      shift(grip.read()+(['left','down'].includes(k)?-step:step))
    }
  }
  function shortcuts(scope,aim){
    const items=[]
    const add=(...args)=>items.push(action(...args))
    const key=(label,note,glyph,k)=>add('key-'+k,label,note,glyph,()=>keyIn(scope.root,k))
    const click=(sel,label,note,glyph)=>{
      const target=one(scope.roots,sel)
      if(target)add('hot-'+items.length,label,note,glyph,()=>{if(enabled(target))activate(target)})
    }
    if(scope.id==='walk'&&aim){
      const grip=gripFor(aim)
      if(grip)add('grip','Move the handle',grip.label,'Hand',()=>begin(grip))
      add('inspect','Inspect this object',ui.lookName(aim),'Search',()=>ui.lookInfo(aim))
    }
    if(scope.id==='panel'&&scope.detail==='inspect'){
      click('[data-do=assembly]','Take apart','Open the parts view','Layers3')
      click('[data-do=study]','Rotate in 3D','Turn and inspect this model','Orbit')
      click('[data-do^="hold-"]','Hold','Pick up this item','Hand')
      click('[data-do=drawing]','Drawing','See the dimensions','Ruler')
    }
    if(scope.id==='assembly'){
      click('[data-layer=toggle]','Separate or rejoin','Change the assembly view','Layers3')
      click('[data-layer=only]','Isolate or restore','See a single part or all parts','Eye')
      click('[data-layer=detail]','Inspect selection','Open its detailed model','Search')
      key('Hide selected','Keep the other parts visible','Eye','Backspace')
      key('Undo visibility','Restore the last set of visible parts','History','z')
    }
    if(scope.id==='inHand'){
      add('place','Place on worktop','Arrange this exact object','PanelBottomOpen',()=>ui.inHand.gesture('key','j'))
    }
    if(scope.id==='worktop'){
      add('hold','Inspect in hand','Pick up the active object','Hand',()=>ui.table.gesture('key','u'))
      add('undo','Undo','Undo the latest edit','History',()=>ui.table.gesture('key','z'))
    }
    if(scope.id==='drawing'){
      key('Ruler','Measure a detail with the pointer','Ruler','q')
      key('Full sheet','Reset the drawing view','Scan','Home')
    }
    if(scope.id==='firstVisit'){
      click('[data-vv=begin]','Begin with Iris','Guided visit with narration','Play')
      click('[data-vv=quiet]','Quiet visit','Follow without narration','BookOpen')
      click('[data-vv=ask]','Ask Iris','Questions about this scene','Sparkles')
      click('[data-vv=write]','Essay','Open the current stage','PencilRuler')
    }
    if(scope.id==='readingRoom'&&!['medicine','seats','reel'].includes(scope.detail)){
      for(const [k,title] of Object.entries({w:'Watch',i:'Ask Iris',e:'Write',a:'Log',g:'Chart',p:'Images',m:'Illustrated study'}))key(title,'Reading room','BookOpen',k)
    }
    if(scope.id==='panel'&&scope.detail==='chat'||scope.id==='firstVisit'||scope.id==='readingRoom'){
      click('#ask input,.rrAsk input,.vvInput input','Type a question','Open the keyboard','PencilRuler')
      click('#mic,[data-rr=speak],[data-vv=mic]','Speak a question','Turn on the microphone','Mic')
    }
    return items
  }
  function press(scope,k,p){
    const {id,root,detail}=scope
    const prev=k==='lb',delta=prev?-1:1,bump=bumpers.includes(k)
    const fire=sel=>{const b=one(scope.roots,sel);if(!b)return false;activate(b);return true}
    const shortcut=(key,el=root)=>{keyIn(el,key);return true}
    if(grip){keyGrip(k);return true}
    if(id==='visitBook'){
      if(k==='y')return fire('.ew-field')
      if(bump){
        const stages=[...root.querySelectorAll('button[data-stage]')]
        const at=stages.findIndex(b=>b.getAttribute('aria-pressed')==='true')
        const next=stages[at+delta]
        if(enabled(next))activate(next)
        return true
      }
    }
    if(id==='worktop'){
      if(k==='x'&&root.dataset.item)return fire('[data-top=hold]')
      if(bump||k==='y'||k==='b'||k==='x'||k==='rs'){
        const cmd=({b:'escape',y:'i',lb:'q',rb:'e',x:']',rs:'z'})[k]
        ui.table.gesture('key',cmd,'center',Math.abs(p.zoom)>.24)
        return true
      }
    }
    if(id==='inHand'){
      const cmd=({x:'j',y:'i',lb:'[',rb:']',rs:'r',ls:' ',up:'arrowup',down:'arrowdown',left:'q',right:'e',a:'f',b:'escape'})[k]
      if(cmd){ui.inHand.gesture('key',cmd);return true}
    }
    if(id==='assembly'){
      if(bump){root.padStage?.cycle(delta);focus.clear();play('step');return true}
      if(k==='x')return fire('[data-layer=toggle]')
      if(k==='y')return fire('[data-layer=only]')
      if(k==='rs')return shortcut('Home')
      if(k==='ls')return fire('[data-layer=detail]')
    }
    if(id==='study'){
      if(bump)return shortcut(prev?'[':']')
      if(k==='rs')return shortcut('Home')
      if(k==='x')return fire('[data-do=assembly]')||fire('[data-do=actual]')
      if(k==='y')return fire('[data-do=compare]')||fire('[data-do=drawing]')
    }
    if(id==='photoLoupe'&&bump)return shortcut(prev?'ArrowLeft':'ArrowRight')
    if(id==='productDialog'){
      if(bump)return shortcut(prev?'ArrowUp':'ArrowDown')
      if(k==='x')return fire('[data-code=rotate]')
      if(k==='y')return fire('input[type=search],input[type=text],input:not([type])')
    }
    if(id==='library'){
      if(bump)return shortcut(prev?'ArrowLeft':'ArrowRight')
      if(k==='x')return fire('.lib-cover')
      if(k==='y')return fire('input[type=search]')
    }
    if(id==='drawingIndex'&&k==='y')return fire('input')
    if(id==='drawing'||id==='matchPhoto'||id==='lifeSize'){
      if(k==='rs')return shortcut(id==='matchPhoto'?'0':'Home')
      if(bump)return shortcut(id==='lifeSize'?(prev?'1':'3'):prev?'[':']')
      if(k==='x')return shortcut(id==='drawing'?'q':id==='matchPhoto'?'w':'r')
      if(k==='y')return shortcut(id==='drawing'?'i':id==='matchPhoto'?'b':'2')
    }
    if(id==='ocular'||id==='microscopy'){
      const el=root.querySelector(views[id])||root
      if(k==='rs')return shortcut('0',el)
      if(k==='y')return shortcut('g',el)
      if(k==='x')return id==='ocular'?shortcut('q',el):fire(root.querySelector('[data-micro=wipe][aria-pressed=true]')?'[data-micro=pair]':'[data-micro=wipe]')
      if(bump)return shortcut(id==='ocular'?(prev?'Backspace':' '):prev?'[':']',el)
      if(k==='a'&&id==='ocular'&&root.dataset.rule==='true'&&!focus.current)return shortcut('Enter',el)
    }
    if(id==='evidence-lens'&&bump)return shortcut(prev?'ArrowLeft':'ArrowRight')
    if(id==='firstVisit'){
      if(k==='x')return fire('[data-vv=notes]')
      if(k==='y'&&detail!=='iris')return fire('[data-vv=ask]')||fire('[data-vv=iris]')
      if(bump&&fire(prev?'[data-vv=prev]':'[data-vv=next]'))return true
    }
    if(id==='readingRoom'){
      if(k==='y'&&detail!=='iris')return fire('[data-med=ask]')||fire('[data-place=iris]')||fire('[data-rr=tab-iris]')||shortcut('i')
      if(k==='x'&&detail==='write')return fire('.ew-field')
      if(k==='x'&&detail==='seats')return fire('[data-place=write]')
      if(k==='x'&&detail==='medicine')return fire('[data-med=play]')
      if(k==='x'&&detail==='reel')return fire('video')
      if(k==='x'&&detail!=='images')return shortcut('e')
      if(bump&&detail==='medicine')return fire(prev?'[data-med=prev]':'[data-med=next]')
      if(detail==='images'&&bump)return shortcut(prev?'[':']',atlas(root))
      if(k==='rs'&&detail==='images')return shortcut('Home',atlas(root))
      if(k==='rs'&&detail==='medicine')return fire('[data-med=reset]')
    }
    if(id==='panoGridTest'){
      if(k==='b')return shortcut('Escape')
      if(k==='a')return fire('[data-pattern=done]')
      if(arrows.includes(k))return shortcut(named(k))
    }
    return false
  }
  function move(scope,p,dt,now,rx,ry){
    const {id,root,detail}=scope
    const {zoom:z,x,y}=p
    if(grip){
      const input=[x,-y,z,-ry].sort((a,b)=>Math.abs(b)-Math.abs(a))[0]
      if(input)shift(grip.read()+input*dt*.76)
      return true
    }
    if(id==='worktop'){
      const k=nudge.step(x,y,now,.19)
      if(k)ui.table.gesture('key','arrow'+k,'center',Math.abs(z)>.24)
      return true
    }
    if(id==='inHand'){
      if(x||y)ui.inHand.gesture('drag',x*dt*.49,y*dt*.49,true)
      if(rx||ry)ui.inHand.gesture('drag',rx*dt*.48,ry*dt*.48,false)
      if(z)ui.inHand.gesture('wheel',z*dt*605)
      return true
    }
    if(root?.padStage){
      if(rx||ry||z)root.padStage.turn(rx*dt*1.92,ry*dt*1.55,z*dt*1.48)
      if(id==='assembly'&&(x||y)){
        const range=one(root,'#axAmount')
        if(range){
          const d=Math.abs(x)>Math.abs(y)?x:-y
          const next=String(Math.round(Math.max(0,Math.min(100,+range.value+d*Math.max(1,90*dt)))))
          if(next!==range.value){range.value=next;change(range)}
        }
      }
      return true
    }
    if(id==='readingRoom'&&['seats','medicine'].includes(detail)){
      if(rx||ry||z){
        const state=w.reading.state
        w.reading.command({[detail==='seats'?'turn':'adjust']:[rx*dt*1.57,-ry*dt*1.19,Math.exp(-z*dt*1.2)]},state?.nonce)
      }
      return true
    }
    if(views[id]||id==='readingRoom'&&detail==='images'){
      const el=id==='readingRoom'?atlas(root):root.padPane?.()||one(root,views[id])||root
      const dir=lens.step(rx,ry,now,.14),scale=magnify.step(z,0,now,.15)
      if(dir)keyIn(el,named(dir),{shiftKey:Math.max(Math.abs(rx),Math.abs(ry))<.46})
      if(scale)keyIn(el,scale==='left'?'+':'-')
      return true
    }
    if(ry&&['chat','iris'].includes(detail)){
      const box=one(scope.roots,scrollChat)
      if(box){box.scrollBy(0,ry*dt*730);return true}
    }
    return false
  }
  function reset(){nudge.reset(false);lens.reset(false);magnify.reset(false)}
  return {shortcuts,press,move,reset,begin,end,gripFor,gripText,get gripping(){return !!grip}}
}
