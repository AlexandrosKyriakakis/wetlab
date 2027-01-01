import {Vector3} from 'three'

// Local CC0 field recordings. See references/audio/README.md for the cue
// sheet and edits. The room mix is illustrative, independent of system volume.
const clips=['air','hum','drawer-open','drawer-close','fridge-open','fridge-close',
  'click','step1','step2','step3','step4','door-open','door-close']

export function roomAudio(w,nav,say){
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext
  const samples=new Map(), channels=new Map(), hooks=new Map()
  const ear=new Vector3(),right=new Vector3(),delta=new Vector3(),last=new Vector3()
  let ctx,bus,retiring,loading,generation=0,wanted=false,disposed=false,suspendTimer
  let camera,previous,travel=0,foot=0,rest=.5,ducked=false
  const first=id=>w.exhibits.get(id)?.[0]
  const at=(parent,x,y,z)=>({parent,point:new Vector3(x,y,z)})
  const fridge=first('fridge'),cabinet=first('incubator')
  const hinge=first('partition')?.getObjectByName('Hinged study door')
  const cold=fridge?.getObjectByName('Right hinge · refrigerator')
  const outer=cabinet?.getObjectByName('Outer door hinge')
  const inner=cabinet?.getObjectByName('Glass door hinge')
  const mouse=first('desk')?.getObjectByName('Wireless mouse')
  // The air loop represents the ceiling grilles as one broad overhead source.
  const air=at(null,.15,2.85,.40)
  const hum=at(fridge,0,.37,0)
  const door=hinge?at(hinge,1.006,.943,0):at(null,-1.04,.943,2.34)
  const seal=cold?at(cold,-.51,1.04,.04):at(fridge,-.24,1.04,.33)
  const cover=outer?at(outer,-.51,.323,.04):at(cabinet,-.24,.323,.29)
  const latch=inner?at(inner,-.38,.323,0):at(cabinet,-.18,.323,.21)
  const pointer=mouse?at(mouse,0,.01,0):at(first('desk'),-.242,.76,.138)
  const drawers=w.exhibits.get('drawer')||[]
  const open=new Set(drawers.filter(d=>d.position.z>0))

  function listener(){
    camera=w.inputCamera||w.camera
    camera.getWorldPosition(ear)
    right.setFromMatrixColumn(camera.matrixWorld,0).normalize()
  }
  function distance(anchor){
    delta.copy(anchor.point)
    anchor.parent?.localToWorld(delta)
    return delta.sub(ear).length()
  }
  function target(param,value,duration,initial){
    if(initial)param.value=value
    else param.setTargetAtTime(value,ctx.currentTime,duration)
  }
  function locate(channel,initial=false){
    const {name,anchor,level,gain,pan}=channel
    const d=distance(anchor)
    const side=right.dot(delta)/Math.max(.7,d)
    const balance=side*(name==='air'?.12:name==='hum'?.45:.64)
    const volume=name==='air'?level:name==='hum'?
      .02+.14/(1+(Math.max(0,d-1.1)/1.7)**2):
      level/(1+.24*Math.max(0,d-1.45))
    // Ignore sub-pixel changes to keep stationary views off the audio queue.
    if(initial||Math.abs(channel.volume-volume)>.00035){
      channel.volume=volume
      target(gain.gain,volume,.075,initial)
    }
    if(initial||Math.abs(channel.balance-balance)>.003){
      channel.balance=balance
      target(pan.pan,balance,.055,initial)
    }
  }
  function stop(key,fade=.025){
    const ch=channels.get(key)
    if(!ch)return
    channels.delete(key)
    const now=ctx.currentTime
    if(fade)ch.gain.gain.setTargetAtTime(0,now,fade/5)
    ch.source.stop(now+fade)
  }
  function play(key,name,anchor,level,delay=0,side=0){
    if(!bus||document.hidden||ctx.state!=='running')return
    stop(key)
    const buffer=samples.get(name)
    if(!buffer)return
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
    const ch={source,gain,pan,name,anchor,level}
    source.buffer=buffer
    source.loop=name==='air'||name==='hum'
    if(anchor)locate(ch,true)
    else {gain.gain.value=level;pan.pan.value=side}
    source.connect(gain).connect(pan).connect(bus)
    source.onended=()=>{
      if(channels.get(key)===ch)channels.delete(key)
      source.disconnect()
      gain.disconnect()
      pan.disconnect()
    }
    source.start(ctx.currentTime+delay)
    channels.set(key,ch)
  }

  // The scene returns the next button label. The drawer has no such label,
  // so follow its per-object target even when audio is disabled or loading.
  function effect(id,index,hit,next){
    let drawer
    if(id==='drawer'){
      if(index===0){
        drawer=drawers.includes(hit)?hit:drawers[0]
        if(!drawer)return
        if(open.has(drawer))open.delete(drawer)
        else open.add(drawer)
      }else{
        if(!open.size)return
        if(bus){
          listener()
          let best=Infinity
          for(const d of open){
            const range=distance(at(d,0,0,.28))
            if(range<best){drawer=d;best=range}
          }
        }
        open.clear()
      }
    }
    if(!bus||document.hidden)return
    listener()
    if(id==='drawer'){
      play(id,open.has(drawer)?'drawer-open':'drawer-close',at(drawer,0,0,.28),.22)
    }else if(id==='desk'){
      play(id,'click',pointer,.14)
    }else if(id==='partition'){
      const closing=next==='Open study door'
      // Match the latch peak to the end of the actual swing. Reversals
      // cancel pending impacts and reduce the remaining time to contact.
      const remaining=1.16*Math.abs(hinge?.rotation.y??Math.PI/2)/(Math.PI/2)
      play(id,closing?'door-close':'door-open',door,.22,closing?Math.max(0,remaining-.498):0)
    }else if(id==='fridge'){
      const closing=next==='Open door'
      const remaining=.82*(cold?.rotation.y??1.7)/1.7
      play(id,closing?'fridge-close':'fridge-open',seal,.22,closing?Math.max(0,remaining-.374):0)
    }else if(id==='incubator'){
      // The glass latch clicks separately from the insulated outer seal.
      stop('latch')
      if(next==='Open glass door')play(id,'fridge-open',cover,.19)
      else if(next==='Close both doors')play('latch','click',latch,.14)
      else{
        const inside=.65*(inner?.rotation.y??1.53)/1.53
        const outside=.65*(outer?.rotation.y??1.82)/1.82
        if(inside>.03)play('latch','click',latch,.13,inside-.02)
        play(id,'fridge-close',cover,.19,Math.max(0,inside+outside-.374))
      }
    }
  }
  for(const id of ['partition','fridge','incubator','drawer','desk']){
    const items=w.actions.get(id)||[]
    items.slice(0,id==='drawer'?2:1).forEach((item,index)=>{
      if(hooks.has(item))return
      const prior=item.fn
      function wrapped(...args){
        const value=prior.apply(this,args)
        // Audio errors must never prevent a successful scene action from
        // updating its label or being forwarded to the panorama peers.
        if(!disposed){
          try{effect(id,index,args[0],value)}
          catch{deactivate()}
        }
        return value
      }
      hooks.set(item,{prior,wrapped})
      item.fn=wrapped
    })
  }

  function update(dt){
    if(!bus||document.hidden||ctx.state!=='running')return
    listener()
    if(ducked!==Boolean(say.busy)){
      ducked=Boolean(say.busy)
      target(bus.gain,ducked?.21:1,ducked?.028:.22)
    }
    for(const ch of channels.values())if(ch.anchor)locate(ch)
    const moved=Math.hypot(ear.x-last.x,ear.z-last.z)
    const height=nav.height??ear.y
    const walking=nav.walking&&!w.plan&&!nav.following&&height>.5
    // Reject camera flights, collision corrections, altitude changes and
    // jumps after sleep. Only real horizontal travel contributes to a step.
    const valid=walking&&previous===camera&&dt>0&&dt<=.15&&
      moved<=dt*2.7+.012&&Math.abs(ear.y-last.y)<.015
    previous=walking?camera:null
    last.copy(ear)
    rest+=Math.max(0,dt||0)
    if(!valid||moved<.00001){travel=0;return}
    const low=height<1.2
    const stride=low?.55:moved/dt>2?.91:.73
    travel+=moved
    const threshold=rest>.85?.27:stride
    if(travel>=threshold&&rest>.28){
      // Separate channels let the previous heel decay at a brisk pace.
      play(foot%2?'right':'left','step'+(foot%4+1),null,low?.13:.17,0,foot%2?.1:-.1)
      foot++
      travel=Math.min(.12,travel-threshold)
      rest=0
    }
  }

  function finishFade(){
    clearTimeout(suspendTimer)
    retiring?.disconnect()
    retiring=null
  }
  function silence(immediate){
    generation++
    loading?.abort()
    loading=null
    previous=null
    travel=0
    rest=1
    finishFade()
    if(!ctx)return
    retiring=bus
    bus=null
    const fade=immediate?0:.055
    for(const key of channels.keys())stop(key,fade)
    function pause(){
      finishFade()
      if(ctx.state!=='closed')ctx.suspend().catch(()=>{})
    }
    if(immediate)pause()
    else suspendTimer=setTimeout(pause,85)
  }
  async function activate(){
    const token=++generation
    finishFade()
    try{
      ctx??=new Context()
      const audio=ctx
      const {signal}=loading=new AbortController()
      // Resume during the user gesture. Never queue actions while fetching.
      const ready=audio.resume()
      const missing=clips.filter(key=>!samples.has(key))
      const reads=missing.map(async key=>{
        const res=await fetch('/references/audio/'+key+'.wav',{signal,mode:'same-origin',redirect:'error'})
        if(!res.ok)return
        const decoded=await audio.decodeAudioData(await res.arrayBuffer())
        if(!signal.aborted)samples.set(key,decoded)
      })
      await Promise.all([ready,Promise.allSettled(reads)])
      if(token!==generation||!wanted||document.hidden)return false
      loading=null
      if(audio.state!=='running'||!samples.has('air')&&!samples.has('hum'))throw Error('Room sound unavailable')
      bus=audio.createGain()
      bus.gain.value=0
      bus.connect(audio.destination)
      listener()
      play('vent','air',air,.075)
      play('compressor','hum',hum,.16)
      ducked=Boolean(say.busy)
      target(bus.gain,ducked?.21:1,.16)
      return true
    }catch{
      if(token===generation)deactivate()
      return false
    }
  }
  async function toggle(){
    if(disposed||!Context)return false
    if(wanted){wanted=false;silence(false);return false}
    if(document.hidden)return false
    wanted=true
    return activate()
  }
  function visibility(){
    if(!wanted)return
    if(document.hidden)silence(true)
    else if(!bus&&!loading)activate()
  }
  function deactivate(){
    wanted=false
    silence(true)
  }
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',deactivate)
  function dispose(){
    if(disposed)return
    disposed=true
    deactivate()
    document.removeEventListener('visibilitychange',visibility)
    window.removeEventListener('pagehide',deactivate)
    for(const [item,{prior,wrapped}] of hooks)if(item.fn===wrapped)item.fn=prior
    hooks.clear()
    samples.clear()
    open.clear()
    ctx?.close().catch(()=>{})
  }
  return {get on(){return wanted},get supported(){return !!Context},toggle,update,dispose}
}
