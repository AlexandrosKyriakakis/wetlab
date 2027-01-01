import {test} from 'node:test'
import assert from 'node:assert/strict'
import {settings,defaults,controls,radial,decode,edgeReader,eventCue,cues,gains} from '../src/controller/input.js'
import {gamepadDevice,fromBrowser} from '../src/controller/device.js'
import {frame,defaultRequest} from '../src/model.js'
const pad=(id=1,keys=[],axes=[0,0,0,0])=>({id,rumble:true,xbox:true,axes,buttons:controls.map(k=>keys.includes(k)?1:0)})
const standard=(index=1,id='Xbox Wireless Controller')=>({...pad(),mapping:'standard',id,index,connected:true})
const flush=()=>new Promise(r=>setImmediate(r))

test('Xbox radial dead zone, diagonal speed, axes and trigger directions',()=>{
  assert.deepEqual(radial(.07,-.06),[0,0])
  const [x,y]=radial(1,1)
  assert(Math.abs(Math.hypot(x,y)-1)<1e-6&&x===y)
  assert(radial(.5,0)[0]>0&&radial(.5,0)[0]<.5)
  assert.equal(decode(pad(1,['lt'])).zoom,-1)
  assert.equal(decode(pad(1,['rt'])).zoom,1)
  assert.equal(decode(pad(1,['a','menu','view','x','rt'])).buttons.join(','),'a,x,view,menu')
  assert.equal(decode(pad(1,[],[0,NaN,0,0])),null)
  assert(!decode({...pad(),buttons:[0,1]}))
})
test('A held button cannot fire on focus, reconnect, replacement or autorepeat',()=>{
  const r=edgeReader()
  assert(!r.step(pad(1,['a']),0).neutral)
  assert(!r.step(pad(1,[],[0,1,0,0]),1).neutral)
  assert.deepEqual(r.step(pad(),2).pressed,[])
  assert.deepEqual(r.step(pad(1,['a']),5).pressed,['a'])
  assert.deepEqual(r.step(pad(1,['a']),650,true).pressed,[])
  assert(!r.step(pad(2,['a']),800).neutral)
  assert(r.step(pad(2),805).neutral)
  assert.equal(r.step(null,820),null)
  assert(!r.step(pad(2,['a']),860).neutral)
})
test('Only the d-pad repeats in menus',()=>{
  const r=edgeReader(),down=pad(1,['down','b'])
  r.step(pad(),0)
  assert.deepEqual(r.step(down,1,true).pressed,['b','down'])
  assert.deepEqual(r.step(down,234,true).pressed,[])
  assert.deepEqual(r.step(down,453,true).pressed,['down'])
  assert.deepEqual(r.step(down,615,true).pressed,['down'])
  assert.deepEqual(r.step(down,1500,false).pressed,[])
})
test('Settings retain silent mode and bound sensitivity. Max is the default',()=>{
  assert.deepEqual(settings(null),defaults)
  assert.deepEqual(settings({level:0,sensitivity:-100,invert:1}),{level:0,sensitivity:30,invert:false})
  assert.deepEqual(settings({level:12,sensitivity:880,invert:true}),{level:3,sensitivity:180,invert:true})
  assert.equal(settings().level,3)
})
test('Only edges of the same simulated job give process feedback',()=>{
  const a=frame({id:'A',request:defaultRequest,status:'running',elapsed:0})
  const b=frame({id:'A',request:defaultRequest,status:'running',elapsed:a.total-0.01})
  const c={...b,status:'completed'}
  assert.equal(eventCue(a,b),'step')
  assert.equal(eventCue(b,c),'finish')
  assert.equal(eventCue(c,c),'')
  assert.equal(eventCue(a,{...b,id:'B'}),'')
  assert.equal(eventCue(a,{...a,status:'cancelled'}),'denied')
  assert.equal(eventCue(null,b),'')
  assert.equal(eventCue(b,a),'')
})
test('Browser favors Xbox, refuses malformed pads and works without rumble',async()=>{
  const xbox=standard(),other=standard(0,'Another controller')
  assert(fromBrowser([null,other,xbox]).data.xbox)
  assert(!fromBrowser([{...xbox,connected:false},{...xbox,mapping:''}]))
  assert.equal(fromBrowser([xbox]).data.rumble,false)
  const input=gamepadDevice({performance,navigator:{getGamepads:()=>[xbox]}})
  assert.equal(input.read(0).id,'browser-1')
  assert.equal(await input.play('test',3),false)
  input.clear()
})
test('Browser motor obeys Off and cooldown and cancels the second pulse on blur',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const events=[]
  let at=30
  const input=gamepadDevice({performance:{now:()=>at},navigator:{getGamepads:()=>[{...standard(),vibrationActuator:{
    playEffect(kind,s){events.push([kind,s.strongMagnitude,s.weakMagnitude,s.duration]);return 'complete'},reset(){events.push('stop')}
  }}]}})
  input.read(at)
  assert.equal(await input.play('contact',0),false)
  assert.equal(await input.play('custom',3),false)
  assert.equal(await input.play('test',3),true)
  assert.equal(await input.play('contact',3),false)
  at+=450;input.read(at)
  t.mock.timers.tick(505)
  assert.deepEqual(events,[['dual-rumble',1,1,320],['dual-rumble',1,1,320]])
  at+=1020
  assert(await input.play('test',2))
  input.clear()
  t.mock.timers.tick(600)
  assert.equal(events.length,4)
  assert.equal(events.at(-1),'stop')
})
test('A stale Mac reply cannot move a disconnected controller or trigger a rumble',async()=>{
  let at=0,answer
  const calls=[]
  const api={postMessage(op){calls.push(op);return op==='poll'?new Promise(resolve=>answer=resolve):true}}
  const d=gamepadDevice({performance:{now:()=>at},webkit:{messageHandlers:{monetaGamepad:api}}})
  assert(d.native)
  assert(!d.read(at))
  d.clear();answer(pad());await flush()
  assert(!d.read(at))
  assert(!(await d.play('test',3)))
  answer(pad(23));await flush()
  assert.equal(d.read(at).id,23)
  assert(await d.play('contact',3))
  assert.deepEqual(calls.at(-1),{cue:'contact',level:3,id:23})
  at+=500
  assert(!d.read(at))
  assert(d.waiting)
  answer(pad(23,['b']));await flush()
  assert.deepEqual(decode(d.read(at)).buttons,['b'])
  assert(!d.waiting)
  answer(null);await flush()
  assert(!d.read(at)&&!d.waiting)
  d.clear()
})
test('controller pulses have bounded gains, non-overlapping intervals and a fixed duration budget',()=>{
  assert.deepEqual(gains,[0,.52,.78,1])
  assert.deepEqual(Object.keys(cues).sort(),['action','contact','denied','finish','step','test'])
  for(const taps of Object.values(cues)){
    assert(taps.length>=1&&taps.length<=2)
    let end=0
    assert.equal(taps[0][0],0)
    for(const [at,duration,amp,sharp] of taps){
      assert(at>=end&&duration>0&&at+duration<850)
      assert(amp>0&&amp<=1&&sharp>=0&&sharp<=1)
      end=at+duration
    }
  }
})
