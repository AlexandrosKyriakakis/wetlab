import {$,icon} from './shared.js'
import './dictate.css'

// A question belongs to the view and the chat button that opened it. A
// replacement panel or a cancelled prompt must never receive the old audio.
export function dictation(say,chat,notify,remember,host=null){
  const lifetime=new AbortController(),{signal}=lifetime
  const micButton=()=>host?host.querySelector('[data-rr="speak"]'):document.querySelector('#mic')
  let current,processing
  const badge=document.createElement('section')
  badge.id=host?'readingVoice':'voiceQuestion'
  badge.hidden=true
  badge.setAttribute('aria-label','Voice question')
  badge.innerHTML=`<i></i><div><b role="status"></b><small></small></div>
    <button aria-label="Send voice question" title="Stop and ask Iris · V">Ask</button>
    <button aria-label="Cancel voice question" title="Cancel · Escape">${icon('X',16)}</button>`
  const mount=host||document.body
  mount.append(badge)
  const [sendBtn,cancelBtn]=badge.querySelectorAll('button')
  sendBtn.onclick=()=>stop(true)
  cancelBtn.onclick=()=>stop()
  const status=badge.querySelector('b'),sub=badge.querySelector('small')
  function state(label){
    const live=label==='listening'
    badge.hidden=label==='off'
    badge.dataset.phase=label
    sendBtn.hidden=!live
    status.textContent=({listening:'Listening',opening:'Opening microphone',decoding:'Transcribing'})[label]||''
    sub.textContent=live?'Auto-send in 15 s':'On this computer'
    const button=micButton()
    if(!button)return
    button.dataset.state=label
    button.classList.toggle('recording',live)
    button.disabled=['decoding','opening'].includes(label)
    button.innerHTML=icon(live?'Square':'Mic',16)
    button.setAttribute('aria-label',live?'Stop and ask Iris':'Speak a question')
    button.title=live?'Stop and ask Iris':'Speak a question · Processed on this computer'
    const inp=host?host.querySelector('.rrAsk input'):$('#ask input')
    if(inp)inp.placeholder=({listening:'Listening… tap to send',opening:'Opening microphone…',decoding:'Transcribing locally…'})[label]||(host?'Ask about this chapter…':'Ask about this lab…')
  }
  function attached(c){
    if(host)return host.open&&(host.dataset.tab==='iris'||!!c.button?.closest('.rrSeatIris'))&&c.button&&c.button===micButton()&&!document.hidden
    return c.button&&c.button===micButton()&&!document.hidden&&
      !document.querySelector('#hud.minimal #mic, #panoGridTest, dialog[open]:not(#inHand), #library, #skyRoom:not([hidden])')
  }
  function release(c){
    clearTimeout(c.timer)
    clearInterval(c.clock)
    c.stream?.getTracks().forEach(t=>t.stop())
    if(c.proc){c.proc.port.onmessage=null;c.proc.disconnect()}
    c.ctx.close().catch(()=>{})
    say.listen(false)
  }
  async function stop(send=false){
    if(processing&&!send){
      processing.abort()
      processing=null
      state('off')
    }
    const c=current
    if(!c||send&&!c.until)return
    current=null
    release(c)
    if(!send||!attached(c)){state('off');return}
    const pending=processing=new AbortController()
    state('decoding')
    try{
      const whenAsked=remember?.()
      const data=new Float32Array(c.count)
      let cursor=0
      for(const buf of c.buffers){data.set(buf,cursor);cursor+=buf.length}
      const step=c.ctx.sampleRate/16000
      const samples=new Int16Array(Math.min(240000,Math.floor(data.length/step)))
      for(let i=0;i<samples.length;i++){
        const a=Math.floor(i*step),b=Math.max(a+1,Math.floor((i+1)*step))
        let sum=0
        for(let j=a;j<b;j++)sum+=data[j]
        samples[i]=Math.round(32767*Math.max(-1,Math.min(1,sum/(b-a))))
      }
      if(samples.length<3200)throw Error('Tap the microphone and speak a little longer.')
      const res=await fetch('/api/dictate',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:samples,signal:pending.signal})
      const {text}=await res.json()
      if(processing!==pending||!attached(c))return
      if(!text)throw Error('I didn’t catch that. Tap the microphone again or type a question.')
      processing=null
      state('off')
      await chat.ask(text,whenAsked)
      if(!host&&!say.on&&!current&&!processing)$('#answers .answer:last-child .iBtn')?.click()
    }catch(e){if(!pending.signal.aborted)notify(e.message)}
    finally{if(processing===pending){processing=null;state('off')}}
  }
  async function toggle(){
    if(current)return stop(true)
    if(processing||!micButton()||micButton().disabled||document.hidden)return
    if(typeof __CAN_DICTATE__!=='undefined'&&!__CAN_DICTATE__)return notify('Local dictation is not installed. Type a question for Iris instead.')
    if(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode)return notify('This browser does not support local dictation. Use the text field.')
    const c={ctx:new AudioContext(),buffers:[],count:0,button:micButton()}
    if(!attached(c)){c.ctx.close().catch(()=>{});return}
    say.listen(true)
    current=c
    state('opening')
    try{
      await c.ctx.resume()
      if(current!==c)return
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false})
      if(current!==c){stream.getTracks().forEach(t=>t.stop());return}
      c.stream=stream
      if(!attached(c))return stop()
      await c.ctx.audioWorklet.addModule('/pcm.js')
      if(current!==c)return
      if(!attached(c))return stop()
      const proc=new AudioWorkletNode(c.ctx,'moneta-capture')
      c.proc=proc
      proc.port.onmessage=e=>{
        if(current!==c||c.count>=15*c.ctx.sampleRate)return
        c.buffers.push(e.data)
        c.count+=e.data.length
      }
      const muted=c.ctx.createGain();muted.gain.value=0
      c.ctx.createMediaStreamSource(stream).connect(proc).connect(muted).connect(c.ctx.destination)
      state('listening')
      c.until=performance.now()+15000
      c.clock=setInterval(()=>{
        if(current!==c)return
        if(!attached(c))return stop()
        sub.textContent='Auto-send in '+Math.max(1,Math.ceil((c.until-performance.now())/1000))+' s'
      },200)
      c.timer=setTimeout(()=>{if(current===c)stop(true)},15000)
    }catch{
      if(current===c){stop();notify('Microphone unavailable. You can still type a question.')}
    }
  }
  addEventListener('keydown',e=>{
    if((current||processing)&&e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();stop()
    }
  },{capture:true,signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal})
  addEventListener('blur',()=>{if(current?.until)stop()},{signal})
  addEventListener('pagehide',()=>stop(),{signal})
  return {toggle,stop,destroy(){stop();lifetime.abort();badge.remove()}}
}
