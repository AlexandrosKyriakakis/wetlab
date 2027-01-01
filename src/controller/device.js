import {cues,gains} from './input.js'

// Browser fallback for Moneta.app. In Panorama the owning WKWebView uses
// GameController directly. Never consume the same physical pad in both paths.
export function fromBrowser(list){
  const candidates=Array.from(list||[]).filter(p=>p&&p.connected!==false&&p.mapping==='standard'&&
      p.axes?.length>=4&&p.buttons?.length>=16)
  const xbox=p=>/xbox|045e[-:]|vendor:\s*045e/i.test(p.id||'')
  const raw=candidates.find(xbox)||candidates[0]
  if(!raw)return null
  const motor=raw.vibrationActuator||raw.hapticActuators?.[0]
  const data={id:'browser-'+raw.index,xbox:xbox(raw),axes:Array.from(raw.axes).slice(0,4),
    buttons:Array.from(raw.buttons).slice(0,16).map(b=>typeof b==='number'?b:b?.value??(b?.pressed?1:0)),
    rumble:!!(motor?.playEffect||motor?.pulse)}
  return {motor,data}
}

export function gamepadDevice(win=window){
  const api=win.webkit?.messageHandlers?.monetaGamepad
  let data=null,motor=null,seq=0,pending=false,next=0,last=-Infinity,expire=0,generation=0,pulseTimer
  let requested=0,waiting=false
  const post=async value=>api.postMessage(value)
  function quiet(){
    generation++
    clearTimeout(pulseTimer)
    if(api)post('stop').catch(()=>{})
    else if(motor?.reset)try{Promise.resolve(motor.reset()).catch(()=>{})}catch{}
    last=-Infinity
  }
  function clear(){
    if(data||pending)quiet()
    data=motor=null
    pending=waiting=false;seq++;next=expire=requested=0
  }
  function read(now){
    if(api){
      // A long GPU frame can outlive a valid snapshot. Pause motion while
      // awaiting a fresh one, without losing button edges on the next frame.
      if(now>expire)data=null
      waiting=!data&&expire>0&&now<expire+620
      if(pending&&now-requested>420){pending=false;seq++}
      if(!pending&&now>=next){
        pending=true;requested=now
        const i=++seq
        const received=p=>{
          if(i!==seq)return
          pending=false
          const end=win.performance.now()
          if(p&&typeof p==='object'){
            next=end
            if(end-now>210)return
            data=p
            expire=end+200
          }else{
            data=null
            expire=0
            next=end+(p===false?138:280)
          }
        }
        post('poll').then(received,()=>received(null))
      }
    }else{
      let hit
      try{hit=fromBrowser(win.navigator?.getGamepads?.())}catch{}
      if(data&&data.id!==hit?.data.id)quiet()
      data=hit?.data||null;motor=hit?.motor||null
    }
    return data
  }
  async function play(cue,level){
    const at=win.performance.now()
    if(!data?.rumble||!gains[level]||!Object.hasOwn(cues,cue)||at-last<95)return false
    last=at
    if(api){
      try{return await post({cue,level,id:data.id})===true}catch{return false}
    }
    const owner=data.id,id=++generation
    clearTimeout(pulseTimer)
    const send=async([,duration,power,sharp])=>{
      const current=motor
      if(owner!==data?.id||id!==generation||!current)return false
      const intensity=power*gains[level]
      try{
        if(current.playEffect){
          const status=await current.playEffect('dual-rumble',{startDelay:0,duration,
            strongMagnitude:intensity,weakMagnitude:cue==='test'?intensity:intensity*(.52+sharp*.48)})
          return status!=='preempted'&&status!==false
        }
        return await current.pulse(intensity,duration)===true
      }catch{return false}
    }
    const [first,rest]=cues[cue]
    if(rest)pulseTimer=setTimeout(()=>send(rest),rest[0])
    return send(first)
  }
  return {read,play,clear,quiet,native:!!api,get waiting(){return waiting}}
}
