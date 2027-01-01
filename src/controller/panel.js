import {padDrawing} from './diagram.js'
import {controls,defaults,settings} from './input.js'
import './panel.css'

const key='moneta.control.v1'
const levels=['Off','Light','Medium','Max']
const rows=[
  ['Left stick','Walk','Hold to hurry · Click at a handle to move it'],
  ['Right stick','Look','Click to reset zoom'],
  ['LT / RT','Zoom in / out','Squeeze further to zoom faster'],
  ['LB / RB','Change view','Previous or next exhibit'],
  ['A','Interact','Use the object under the dot'],
  ['B','Back','Close a panel or stand up'],
  ['X','Crouch','Press again to stand'],
  ['Y','Ask Iris','Y again to type · X to speak'],
  ['← / →','Equipment / Actions','In panels, use the D-pad to choose'],
  ['↓ / ↑','Crawl / home','With the panel closed'],
  ['View','Map or screen actions','Hold for the precision pointer'],
  ['Menu','Controller settings','Press Y here for all actions']
]
export function controllerPanel({onShow,onHide,onChange,onActions,test}){
  let prefs=defaults
  try{prefs=settings(JSON.parse(localStorage.getItem(key)))}catch{}
  const modal=document.createElement('dialog')
  modal.id='padSheet'
  modal.setAttribute('aria-labelledby','padTitle')
  modal.innerHTML=`<div class="pgFrame">
    <div class="pgHead"><div><div class="pgKicker">Moneta &nbsp; / &nbsp; Input</div><h2 id="padTitle">Controller &amp; vibration</h2></div>
      <button type="button" data-pad="close" title="Close · B or Escape" aria-label="Close controller settings">×</button></div>
    <div class="pgScroll"><div class="pgBody">
      <section class="pgDevice">
        <div class="pgSource"><i></i><strong id="pgDeviceName">Looking for a controller</strong><span id="pgState"></span></div>
        ${padDrawing()}
        <div id="pgHint" role="status"></div>
        <div class="pgSettings">
          <button type="button" class="pgPrimary" data-pad="pulse"><span>Test vibration</span><small>Two pulses</small></button>
          <button type="button" data-pad="power"><span>Vibration</span><b></b></button>
          <button type="button" data-pad="sensitivity"><span>Look speed</span><b></b></button>
          <button type="button" data-pad="invert"><span>Invert vertical look</span><b></b></button>
        </div>
      </section>
      <section class="pgMap"><h3>Walking controls</h3>${rows.map(([b,title,hint])=>`<div><kbd>${b}</kbd><div><strong>${title}</strong><small>${hint}</small></div></div>`).join('')}</section>
    </div></div>
    <div class="pgFoot"><span><b>↑ ↓</b> Select</span><span><b>← →</b> Adjust</span><span><b>A</b> Choose</span><span><b>B</b> Back</span><button type="button" data-pad="actions"><b>Y</b> All actions</button></div></div>`
  const get=s=>modal.querySelector(s)
  const frame=get('.pgFrame'),hint=get('#pgHint'),buttons=Array.from(modal.querySelectorAll('.pgSettings button'))
  const diagram=Array.from(modal.querySelectorAll('[data-button]'))
  const sticks=[get('[data-stick=ls]'),get('[data-stick=rs]')]
  const el=name=>get(`[data-pad="${name}"]`)
  let index=0,lastStatus='',restore,stamp=0,confirmed=0,noticeTimer,neutral=false
  function message(s){
    clearTimeout(noticeTimer);confirmed=Date.now()+2700
    hint.textContent=s
    noticeTimer=setTimeout(()=>{confirmed=0;lastStatus=''},2750)
  }
  function highlight(i,scroll=true){
    index=(i+buttons.length)%buttons.length
    for(const [j,b] of buttons.entries())b.classList.toggle('pgCurrent',index===j)
    if(scroll){
      buttons[index].focus({preventScroll:true})
      buttons[index].scrollIntoView({block:'nearest'})
    }
  }
  function sync(){
    el('power').querySelector('b').textContent=levels[prefs.level]
    el('sensitivity').querySelector('b').textContent=prefs.sensitivity+'%'
    el('invert').querySelector('b').textContent=prefs.invert?'On':'Off'
    el('invert').setAttribute('aria-pressed',String(prefs.invert))
    el('pulse').setAttribute('aria-disabled',String(!prefs.level||!frame.classList.contains('pgRumble')))
  }
  function update(packet,safe){
    if(!modal.open)return
    const status=[!!packet,packet?.id,packet?.rumble,packet?.xbox,safe].join(' ')
    neutral=safe
    if(lastStatus!==status){
      lastStatus=status
      frame.classList.toggle('pgReady',!!packet)
      frame.classList.toggle('pgRumble',!!packet?.rumble)
      get('#pgState').textContent=packet?'Connected':'Waiting'
      get('#pgDeviceName').textContent=packet?(packet.xbox?'Xbox controller':'Game controller'):'No controller yet'
      if(Date.now()>=confirmed){
        hint.textContent=!packet?'Pair in Bluetooth settings, then press A.':!safe?'Release both sticks, triggers and buttons.':
            !packet.rumble?'This connection supports controls only. Try another connection or browser.':
            'Move a stick to check it. Use Bluetooth for rumble on Mac.'
      }
      sync()
    }
    for(const b of diagram){
      const value=packet?.buttons[controls.indexOf(b.dataset.button)]||0
      b.classList.toggle('pgLit',value>.18)
    }
    sticks.forEach((el,i)=>{
      const x=packet?.axes[2*i]||0,y=packet?.axes[2*i+1]||0
      el.setAttribute('transform',`translate(${(10*x).toFixed(2)} ${(10*y).toFixed(2)})`)
    })
  }
  function adjust(name,n=1,cycle=false){
    const p={...prefs}
    if(name==='power')p.level=cycle?(p.level+n+4)%4:p.level+n
    if(name==='sensitivity')p.sensitivity=cycle&&p.sensitivity===180?30:p.sensitivity+n*10
    if(name==='invert')p.invert=!p.invert
    prefs=settings(p)
    sync()
    try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}
    onChange(prefs)
    if(name==='power')message(prefs.level?'Vibration · '+levels[prefs.level]:'Vibration is off.')
  }
  async function run(name){
    if(name==='close')return close()
    if(name==='actions'){close();onActions();return}
    if(name!=='pulse')return adjust(name,1,true)
    if(!frame.classList.contains('pgReady'))return message('Connect a controller and press A to wake it.')
    if(!prefs.level)return message('Select a vibration level first.')
    if(!frame.classList.contains('pgRumble'))return message('No vibration output here. Try another connection or browser.')
    if(!neutral)return message('Release the controls first.')
    const id=++stamp
    const ok=await test()
    if(modal.open&&stamp===id)message(ok?'Two pulses sent · '+levels[prefs.level]:'Could not play. Wait a moment and try again.')
  }
  function close(){
    if(!modal.open)return
    ++stamp;modal.close();modal.remove()
    clearTimeout(noticeTimer);confirmed=0;lastStatus=''
    if(restore?.isConnected)restore.focus({preventScroll:true})
    restore=null
    onHide()
  }
  function show(){
    if(modal.open)return
    restore=document.activeElement
    onShow()
    document.body.append(modal)
    modal.showModal()
    get('.pgScroll').scrollTop=0
    sync();highlight(0,false)
    buttons[0].focus({preventScroll:true})
    lastStatus=''
  }
  function press(k){
    if(k==='b'||k==='menu')return close()
    if(k==='up'||k==='down')return highlight(index+(k==='down'?1:-1))
    const name=buttons[index].dataset.pad
    if(k==='a')return void run(name)
    if((k==='left'||k==='right')&&name!=='pulse')adjust(name,k==='right'?1:-1)
  }
  modal.addEventListener('click',e=>{
    const b=e.target.closest('[data-pad]')
    if(b){if(buttons.includes(b))highlight(buttons.indexOf(b),false);void run(b.dataset.pad)}
    else if(e.target===modal)close()
  })
  modal.addEventListener('focusin',e=>{if(buttons.includes(e.target))highlight(buttons.indexOf(e.target),false)})
  modal.addEventListener('cancel',e=>{e.preventDefault();close()})
  modal.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return
    e.stopPropagation()
    const k=({ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Escape:'b'})[e.key]
    if(k){e.preventDefault();press(k)}
  })
  return {show,close,update,press,get open(){return modal.open},get prefs(){return prefs}}
}
