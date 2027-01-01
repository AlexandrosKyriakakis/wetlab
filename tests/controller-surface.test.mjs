import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adjust, cancelLayer, padFocus, spatial, stickKeys } from '../src/controller/focus.js'
import { replaceText } from '../src/controller/keyboard.js'
import { edgeReader, controls, eventCue } from '../src/controller/input.js'

const rect = (left, top, width = 80, height = 28) => ({ left, top, width, height })

test('D-pad directions follow the visible layout, independent of DOM ordering', () => {
  const boxes = [rect(104,45), rect(208,45), rect(104,90), rect(0,45), rect(104,0)]
  assert.equal(spatial(boxes,0,'up'),4)
  assert.equal(spatial(boxes,0,'down'),2)
  assert.equal(spatial(boxes,0,'left'),3)
  assert.equal(spatial(boxes,0,'right'),1)
  assert.equal(spatial(boxes,1,'right'),-1)
  assert.equal(spatial(boxes,4,'up'),-1)
})

test('Spatial focus prefers aligned neighbors over a closer diagonal or tiny offset', () => {
  const boxes = [rect(0,0), rect(86,48), null, rect(155,0), rect(1,0), rect(-90,0)]
  assert.equal(spatial(boxes,0,'right'),3)
  assert.equal(spatial(boxes,0,'left'),5)
  // A wide row should admit the button below its edge.
  assert.equal(spatial([rect(0,0,280), rect(215,40,60), rect(390,31)],0,'down'),1)
})

test('Crossing into a menu with the stick held requires a return to center', () => {
  const s = stickKeys()
  s.reset()
  assert.equal(s.step(1,0,0),'')
  assert.equal(s.step(0,-.8,3000),'')
  assert.equal(s.step(0,-.32,3001),'')
  assert.equal(s.step(0,-.8,3002),'')
  assert.equal(s.step(.05,0,3003),'')
  assert.equal(s.step(0,-.8,3004),'up')
  assert.equal(s.step(-.9,.2,3005),'left')
  assert.equal(s.step(.2,.8,3006),'down')
})

test('Held sticks wait before repeating, speed up under pressure and rearm on release', () => {
  const s = stickKeys()
  assert.equal(s.step(.12,0,0),'')
  assert.equal(s.step(.6,0,10),'right')
  assert.equal(s.step(.6,0,200),'')
  assert.equal(s.step(.6,0,400),'right')
  assert.equal(s.step(.6,0,520),'')
  assert.equal(s.step(1,0,600),'right')
  assert.equal(s.step(1,0,720),'right')
  assert.equal(s.step(0,0,721),'')
  assert.equal(s.step(.6,0,722),'right')
})

test('A held across a layer change cannot commit a question or dismiss the new layer', () => {
  const reader = edgeReader()
  const pad = (...keys) => ({ id:1, axes:[0,0,0,0], buttons:controls.map(k => +keys.includes(k)) })
  reader.step(pad(),0)
  assert.deepEqual(reader.step(pad('a'),5,true).pressed,['a'])
  reader.clear()
  assert.equal(reader.step(pad('a','menu'),600,true).neutral,false)
  assert.equal(reader.step(pad('menu'),1200,true).neutral,false)
  assert.deepEqual(reader.step(pad(),1300,true).pressed,[])
  assert.deepEqual(reader.step(pad('menu'),1310,true).pressed,['menu'])
  assert.deepEqual(reader.step(pad('menu'),2110,true).pressed,[])
})

test('The simulator’s canceled status gives one denied cue', () => {
  const run = { id:'M-1', status:'running', step:1 }
  const stopped = { ...run, status:'canceled' }
  assert.equal(eventCue(run,stopped),'denied')
  assert.equal(eventCue(stopped,stopped),'')
  assert.equal(eventCue(run,{...stopped,id:'M-2'}),'')
})

test('Typing replaces the selected range and keeps the caret immediately after the insertion', () => {
  assert.deepEqual(replaceText('Ask Iris',0,3,'Tell'),{value:'Tell Iris',point:4})
  assert.deepEqual(replaceText('αβ',1,1,'🎮'),{value:'α🎮β',point:3})
  assert.deepEqual(replaceText('αβ',1,1,'\n'),{value:'α\nβ',point:2})
  assert.deepEqual(replaceText('123',0,3,'delete'),{value:'',point:0})
})

test('Backspace respects UTF-16 selection offsets and never deletes text before offset zero', () => {
  assert.deepEqual(replaceText('α🎮β',3,3,'delete'),{value:'αβ',point:1})
  assert.deepEqual(replaceText('α🎮β',1,3,'delete'),{value:'αβ',point:1})
  assert.deepEqual(replaceText('α🎮β',0,0,'delete'),{value:'α🎮β',point:0})
  assert.deepEqual(replaceText('',0,0,'delete'),{value:'',point:0})
})

test('Character limits apply after selection replacement and reject a partial emoji', () => {
  assert.equal(replaceText('ab',1,1,'🎮',3),null)
  assert.deepEqual(replaceText('ab',0,1,'🎮',3),{value:'🎮b',point:2})
  assert.deepEqual(replaceText('ab',0,1,'z',2),{value:'zb',point:1})
  assert.equal(replaceText('',0,0,'q',0),null)
})

test('A modal can consume Back to leave its detail view before closing', () => {
  const dialog = new EventTarget()
  Object.assign(dialog,{tagName:'DIALOG',open:true,close(){ this.open = false }})
  dialog.addEventListener('cancel',e => e.preventDefault(),{once:true})
  cancelLayer(dialog)
  assert.equal(dialog.open,true)
  cancelLayer(dialog)
  assert.equal(dialog.open,false)
})

// A small stand-in for these tests' visible controls. No browser or gamepad required.
function control(localName, id, left = 0) {
  const attributes = new Map()
  return Object.assign(new EventTarget(),{
    localName,id,isConnected:true,closest:()=>null,matches:()=>false,
    getClientRects:()=>[rect(left,0)],getBoundingClientRect:()=>rect(left,0),
    setAttribute:(name,val)=>attributes.set(name,val),
    removeAttribute:name=>attributes.delete(name),
    getAttribute:name=>attributes.get(name)??null
  })
}
function visibleControls(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis,'getComputedStyle')
  globalThis.getComputedStyle = () => ({ visibility:'visible' })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,'getComputedStyle',previous)
    else delete globalThis.getComputedStyle
  })
}

test('Focus follows the same action through a redraw, never its former list position', t => {
  visibleControls(t)
  const focus = padFocus()
  const a = control('button','back')
  const b = control('button','ask',100)
  const root = { isConnected:true, children:[a,b], contains(el){return el === this || this.children.includes(el)}, querySelectorAll(){return this.children} }
  assert(focus.set(a,root))
  assert(focus.move(root,'right'))
  assert.equal(focus.get(root),b)
  const replacement = control('button','ask')
  b.isConnected = false
  root.children = [replacement,a]
  assert.equal(focus.get(root),replacement)
  assert.equal(b.getAttribute('data-pad-focus'),null)
  replacement.isConnected = false
  root.children = [a]
  assert.equal(focus.get(root),null)
  assert.equal(focus.current,null)
})

test('Select adjustment skips hidden and unavailable options, wraps, and emits input before change', t => {
  visibleControls(t)
  const el = control('select','copies')
  el.options = [{},{disabled:true},{hidden:true},{parentElement:{disabled:true}},{}].map((o,index)=>({...o,index}))
  el.selectedIndex = 0
  Object.defineProperty(el,'selectedOptions',{get:()=>[el.options[el.selectedIndex]]})
  const events = []
  for(const type of ['input','change'])el.addEventListener(type,e=>events.push([e.type,el.selectedIndex,e.bubbles]))
  assert(adjust(el,1))
  assert.deepEqual(events,[['input',4,true],['change',4,true]])
  assert(adjust(el,1))
  assert.equal(el.selectedIndex,0)
  assert(adjust(el,-1))
  assert.equal(el.selectedIndex,4)
  el.options[0].disabled = true
  events.length = 0
  assert(adjust(el,1))
  assert.deepEqual(events,[])
})

test('A value change that rebuilds its control does not fire change on the removed node', t => {
  visibleControls(t)
  const el = control('input','level')
  Object.assign(el,{value:'90',min:'0',max:'100',step:'any',matches:s=>s.includes('input[type=range]')})
  const events = []
  el.addEventListener('input',()=>{events.push('input');el.isConnected=false})
  el.addEventListener('change',()=>events.push('change'))
  assert(adjust(el,1,true))
  assert.equal(el.value,'100')
  assert.deepEqual(events,['input'])
  assert.equal(adjust(el,-1),false)
})

test('one delete removes an entire composed character', () => {
  for (const character of ['👩‍🔬','α\u0301','🇬🇷']) {
    const end=character.length+1
    assert.deepEqual(replaceText('X'+character+'Y',end,end,'delete'),{value:'XY',point:1})
  }
})
