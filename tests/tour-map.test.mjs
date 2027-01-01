import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {fixed} from '../src/floor.js'
import {stations} from '../src/world.js'
import {route} from '../src/ui/tour.js'
import {tourMap} from '../src/panorama/tour-map.js'

// Small SVG tree for exercising the same mount and update calls in Node.
function node(tag) {
  return {
    tag,children:[],attr:{},writes:0,
    ownerDocument:{createElementNS:(_,tag)=>node(tag)},
    append(child){this.children.push(child)},
    replaceChildren(child){this.children=[child]},
    setAttribute(key,value){this.attr[key]=String(value);this.writes++},
    all(){return [this,...this.children.flatMap(n=>n.all())]},
    part(name){return this.all().find(n=>n.attr['data-part']===name)}
  }
}
function mount() {
  const host=node('div')
  const update=tourMap(host), svg=host.children[0]
  return {svg,update,viewer:svg.part('viewer'),cone:svg.part('field').children[0],marker:svg.part('stop')}
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' should equal '+b)
const numbers=s=>s.match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/g).map(Number)

test('footprints agree with the room model, including the entrance notch and a metre scale',()=>{
  const {svg}=mount()
  assert.equal(svg.tag,'svg')
  assert.equal(svg.attr.role,'img')
  assert.equal(svg.attr.preserveAspectRatio,'xMidYMid meet')
  const [x,z,w,h]=numbers(svg.attr.viewBox)
  const cases=svg.part('casework').children.filter(n=>n.attr['data-footprint']!==undefined)
  assert.equal(cases.length,11)
  for (const {attr:a} of cases) {
    const actual=[+a.x,+a.y,Number(a.x)+Number(a.width),Number(a.y)+Number(a.height)]
    const expected=fixed[a['data-footprint']]
    actual.forEach((v,i)=>close(v,expected[i]*1000))
    assert.ok(actual[0]>x&&actual[1]>z&&actual[2]<x+w&&actual[3]<z+h)
  }
  assert.match(svg.part('floor').attr.d,/H2925V2873H2171V4299/)
  const [, , ,start, ,end]=numbers(svg.part('scale').children[0].attr.d)
  close(end-start,1000)
})

test('all tour poses match the station target and camera direction without a goal override',()=>{
  const {svg,update,viewer,cone,marker}=mount()
  const c=new PerspectiveCamera()
  for (const [stop,[id]] of route.entries()) {
    const [eye,goal,fov]=stations[id]
    c.position.set(...eye)
    c.lookAt(...goal)
    update({stop,eye:[...eye,...c.quaternion.toArray(),fov]})
    const [gx,gz]=numbers(marker.attr.transform)
    close(gx,goal[0]*1000)
    close(gz,goal[2]*1000)
    const [x,z,heading]=numbers(viewer.attr.transform)
    close(x,eye[0]*1000)
    close(z,eye[2]*1000)
    const length=Math.hypot(gx-x,z-gz)
    close(Math.sin(heading*Math.PI/180),(gx-x)/length)
    close(Math.cos(heading*Math.PI/180),(z-gz)/length)
    assert.equal(viewer.attr.transform,cone.attr.transform)
    assert.equal(marker.children.at(-1).textContent,String(stop+1))
    assert.ok(svg.attr['aria-label'].includes('Stop '+(stop+1)+' of '+route.length))
  }
})

test('a live update moves the arrow, preserves the map and handles roll or vertical gaze',()=>{
  const {svg,update,viewer,cone,marker}=mount()
  const c=new PerspectiveCamera()
  const initial=svg.all()
  const state={stop:4,walking:true,goal:[.31,1.08,-1.47]}
  for (const yaw of [-3.1,-.8,0,.4,1.9,3.0]) {
    c.rotation.set(1.02,yaw,-.37,'YXZ')
    const eye=[.36,1.65,-2.16,...c.quaternion.toArray(),40]
    update({...state,eye})
    const [, ,heading]=numbers(viewer.attr.transform)
    const dir=c.getWorldDirection(new Vector3())
    close(heading,Math.atan2(dir.x,-dir.z)*180/Math.PI)
    assert.deepEqual(numbers(marker.attr.transform),[310,-1470])
    assert.match(svg.attr['aria-label'],/walking/)
    const writes=svg.all().map(n=>n.writes)
    update({...state,eye})
    assert.deepEqual(svg.all().map(n=>n.writes),writes)
  }
  const pose=viewer.attr.transform
  c.rotation.set(Math.PI/2,1.1,0,'YXZ')
  update({eye:[.36,1.65,-2.16,...c.quaternion.toArray(),24],stop:1})
  assert.equal(viewer.attr.transform,pose)
  assert.doesNotMatch(svg.attr['aria-label'],/walking/)
  assert.doesNotMatch(cone.attr.d,/NaN/)
  assert.ok(svg.all().every((n,i)=>n===initial[i]))
  update({eye:[0,0,0,0,0,0,0],stop:1})
  assert.equal(viewer.attr.visibility,'hidden')
  assert.equal(cone.attr.visibility,'hidden')
  update({eye:[0,0,0,0,0,0,1]})
  assert.equal(viewer.attr.visibility,'visible')
})
