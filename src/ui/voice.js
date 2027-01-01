import {depthSpoken,spoken} from '../spoken.js'

// Allow the complete opening word when a regular state update or local
// decode arrives a little late. A real mid-chapter join keeps its offset.
// Keep scheduled starts (negative), missed scenes and cancellations intact.
export function speechOffset(requested,slot,decoded,grace=1.5){
  if(!(requested>0&&requested<=grace&&requested<decoded))return requested
  return requested+decoded+.075<=slot?0:requested
}

// Narration comes from the same local speaker for pre-rendered steps and
// spontaneous answers. With the optional model missing, use a local OS voice.
export function voice(){
  let ctx,resuming,source,ticket=0,request,on=false,track='',fallback,listening=false
  let startTime=0
  const synth=window.speechSynthesis
  const context=()=>{
    if(!window.AudioContext)return
    if(!ctx)ctx=new AudioContext()
    // Safari may finish decoding a short local clip before the audio
    // device has acknowledged the gesture that woke it.
    if(ctx.state!=='running'&&!resuming){
      resuming=ctx.resume().catch(()=>{}).finally(()=>{resuming=null})
    }
    return ctx
  }
  function stop(){
    ++ticket
    request?.abort()
    request=null
    if(source){
      try{source.stop()}catch{}
      source.disconnect()
      source=null
    }
    if(fallback){synth?.cancel();fallback=null}
    track=''
  }
  function local(t,done){
    if(!synth)return done?.(false)
    const voices=synth.getVoices().filter(a=>a.localService&&a.lang.startsWith('en'))
    if(!voices.length)return done?.(false)
    const v=new SpeechSynthesisUtterance(t.replaceAll(' nm',' nanometres').replaceAll('ADME','A D M E').replaceAll('CFTR','C F T R'))
    v.voice=voices.find(a=>/Samantha|Daniel|Serena/.test(a.name))||voices[0]
    v.lang=v.voice.lang
    fallback=v
    v.onend=v.onerror=e=>{if(fallback===v){fallback=null;track='';done?.(e.type==='end')}}
    synth.speak(v)
  }
  async function render(t,kind,clip='',done,seek=null){
    if(!t||document.hidden||listening)return done?.(false)
    if(kind==='step'&&['answer','tour'].includes(track))return
    stop()
    track=kind
    const id=ticket
    try{
      const ctx=context()
      if(!ctx||(!clip&&typeof __LIVE_VOICE__!=='undefined'&&!__LIVE_VOICE__))return local(t,done)
      request=new AbortController()
      const res=clip?await fetch('/voice/'+clip+'.mp3',{signal:request.signal}):
        await fetch('/api/narration',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:t}),signal:request.signal})
      if(!res.ok)throw Error('Voice unavailable')
      const audio=await ctx.decodeAudioData(await res.arrayBuffer())
      if(id!==ticket)return
      if(ctx.state==='suspended'&&resuming){
        let timer
        try{await Promise.race([resuming,new Promise(r=>{timer=setTimeout(r,1200)})])}
        finally{clearTimeout(timer)}
        if(id!==ticket)return
      }
      if(ctx.state==='suspended')throw Error('Gesture needed')
      const node=ctx.createBufferSource()
      node.buffer=audio
      node.connect(ctx.destination)
      source=node
      node.onended=()=>{
        node.disconnect()
        if(source===node){source=null;track='';done?.(true)}
      }
      const offset=seek?seek(audio.duration):0,from=Math.max(0,offset)
      if(from>=audio.duration){
        node.disconnect()
        source=null
        track=''
        return done?.(true)
      }
      const scheduled=ctx.currentTime+Math.max(0,-offset)
      startTime=scheduled-from
      node.start(offset<0?scheduled:0,from)
    }catch{
      if(id===ticket){
        track=''
        local(t,done)
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  return {
    toggle(){on=!on;if(!on)stop();else context();return on},
    get on(){return on},
    get stepTime(){return track==='step'&&ctx&&source?Math.max(0,ctx.currentTime-startTime):undefined},
    get busy(){return !!(track||source||fallback||listening)},
    listen(active){listening=active;if(active)stop()},
    get supported(){return !!window.AudioContext||!!synth},
    prepare:context,
    speak(t,force=false,kind='answer'){if(on||force)render(t,kind)},
    moment(clip,text,seek,done){
      if(on)render(text,'step',clip,done,seek)
    },
    visit(id,text,done){render(text,'tour','visit-'+id,done)},
    reading(step,text){if(on)render(text,'step','reading-'+step)},
    step(s){
      if(!on||s.speed>1||s.status!=='running')return
      if(s.depth){
        const id=s.step+([3,4].includes(s.step)&&s.depth.status==='outside'?'-outside':'')
        render(depthSpoken[id],'step','depth-'+id)
      }else render(spoken[s.mode][s.step],'step',s.mode+'-'+s.step)
    },
    stopStep(){if(track==='step')stop()},
    stop
  }
}
