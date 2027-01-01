import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Raycaster, Vector2, Vector3, Vector4 } from 'three'
import { centerHeight, defaults, deskLayout, project, coverage, clampEye } from '../src/panorama/projection.js'

const roles = ['left','center','right','below']
const W=3840*.1554, H=2160*.1554, w=344.24, h=w*(1117-32)/1728
const rad=Math.PI/180
const displays = [
  {...defaults, fold:0, tilt:0},
  defaults,
  deskLayout,
  {...deskLayout,distance:315},
  {...deskLayout,fold:70,rightFold:8,gap:8,shift:-20,advance:125,drop:30},
  {distance:425, fold:38, gap:13, tilt:53, drop:27, shift:-54, rise:71, advance:138},
  {distance:325, fold:80, gap:18, tilt:80, drop:34, shift:94, rise:150, advance:250},
  {distance:590, fold:66, gap:6, tilt:17, drop:20, shift:82, rise:-150, advance:-100}
]

function close(actual, expected, tolerance=1e-9) {
  assert.ok(Math.abs(actual-expected) < tolerance, actual+' should equal '+expected)
}

// Independent construction in the shared eye frame. Coordinates are fractions
// of the physical screen from its upper-left corner, including the edges.
function point(role, u, v, p, zoom) {
  const d=p.distance*zoom
  if (role==='below') {
    return new Vector3(p.shift+w*(u-.5), -H/2-p.rise-p.drop-h*v*Math.cos(p.tilt*rad),
      -d+p.advance*zoom+h*v*Math.sin(p.tilt*rad))
  }
  if (role==='center') return new Vector3(W*(u-.5),H*(.5-v)-p.rise,-d)
  const turn = role==='right' ? p.rightFold??p.fold : p.fold
  const along = W*(role==='right'?u:1-u)
  return new Vector3((role==='right'?1:-1)*(W/2+p.gap+along*Math.cos(turn*rad)), H*(.5-v)-p.rise, -d+along*Math.sin(turn*rad))
}

function ray(camera, u, v) {
  const r=new Raycaster()
  r.setFromCamera(new Vector2(2*u-1,1-2*v),camera)
  return r.ray
}

function rig(p,zoom=1,lead=new PerspectiveCamera(),eye) {
  return Object.fromEntries(roles.map(role=>[role,project(lead.clone(),role,p,zoom,eye)]))
}

test('every edge, center and sample pixel points through its physical panel after head motion',()=>{
  close(centerHeight,H)
  assert.equal(defaults.rise,0)
  assert.equal(defaults.advance,0)
  const base=new PerspectiveCamera(65,1.3,.018,40)
  // Simulate a lead camera with a previous UI crop. It must not be inherited.
  base.filmOffset=16
  base.zoom=1.6
  base.setViewOffset(3200,2100,396,80,2400,1850)
  for(const [x,y,z,pitch,yaw,roll] of [[0,0,0,0,0,0],[.4,1.7,-2.16,-.58,2.4,.31],[-2.2,.36,3.8,1.42,-.8,-1.15]]) {
    base.position.set(x,y,z)
    base.rotation.set(pitch,yaw,roll,'YXZ')
    for(const config of displays) for(const zoom of [.6,1,2.5]) {
      const cameras=rig(config,zoom,base)
      for(const role of roles) {
        const panel=cameras[role]
        assert.equal(panel.near,base.near)
        assert.equal(panel.far,base.far)
        const [width,height]=role==='below'?[1728,1085]:[2560,1440]
        close(panel.aspect,width/height)
        panel.updateProjectionMatrix()
        for(const [px,py] of [[0,0],[width,height],[0,height],[width,0],[width/2,height/2],[.5,height-.5],[width-.5,.5],[227.5,798.5]]) {
          const u=px/width, v=py/height
          const expected=point(role,u,v,config,zoom).normalize().applyQuaternion(base.quaternion)
          const line=ray(panel,u,v)
          close(line.origin.distanceTo(base.position),0)
          close(line.direction.distanceTo(expected),0)
          // Also check forward projection into logical pixels, independent
          // of the canvas's backing scale / device pixel ratio.
          const screen=expected.multiplyScalar(4).add(base.position).project(panel)
          close((screen.x+1)*width/2,px,1e-7)
          close((1-screen.y)*height/2,py,1e-7)
        }
      }
    }
  }
})

test('zero-gap panels agree at both side borders and along the full notebook hinge',()=>{
  const lead=new PerspectiveCamera()
  lead.rotation.set(-.37,1.02,-.26,'YXZ')
  lead.position.set(1.7,1.37,-2.6)
  for (const fold of [0,15,45,68,80]) for (const tilt of [0,22,55,80]) for(const zoom of [.6,1,2]) for(const rise of [-150,0,150]) {
    const shift=-95
    const {left,right,center,below}=rig({fold,tilt,shift,rise},zoom,lead)
    for (let i=0;i<=24;i++) {
      const u=i/24
      close(ray(left,1,u).direction.distanceTo(ray(center,0,u).direction),0)
      close(ray(right,0,u).direction.distanceTo(ray(center,1,u).direction),0)
      const upperX=.5+(shift+w*(u-.5))/W
      close(ray(center,upperX,1).direction.distanceTo(ray(below,u,0).direction),0)
    }
  }
})

test('bezel gaps preserve the missing millimetres at each screen depth',()=>{
  const p={distance:420,gap:12.8,drop:32.7,shift:95,tilt:60,fold:72,rise:102,advance:184}
  for(const zoom of [.65,1,2.2]) {
    const {left,right,center,below}=rig(p,zoom)
    function hit(cam,u,v) {
      const a=ray(cam,u,v).direction
      const depth=(cam===below?p.distance-p.advance:p.distance)*zoom
      return a.multiplyScalar(-depth/a.z)
    }
    for (const t of [0,.16,.5,.92,1]) {
      close(hit(right,0,t).x-hit(center,1,t).x,p.gap)
      close(hit(center,0,t).x-hit(left,1,t).x,p.gap)
      close(hit(center,.5,1).y-hit(below,t,0).y,p.drop)
      close(hit(below,t,0).x,p.shift+(t-.5)*w)
      close(hit(below,t,0).z-hit(center,t,1).z,p.advance*zoom)
      close(hit(center,t,.5).y,-p.rise)
    }
  }
})

test('an advanced notebook reprojects its entire border through the center screen plane',()=>{
  // The screens do not physically share an edge once the laptop comes
  // forward. Extend rays to the center plane, then project those same points
  // into the notebook, without using the notebook camera to construct them.
  for(const advance of [-100,0,125,250]) for(const rise of [-150,0,136]) for(const zoom of [.82,1,1.8]){
    const p={...defaults,tilt:49,shift:71,drop:16,rise,advance}
    const {center,below}=rig(p,zoom)
    for(let i=0;i<=20;i++) {
      const t=i/20
      for(const [u,v] of [[t,0],[t,1],[0,t],[1,t]]){
        const hinge=point('below',u,v,p,zoom)
        const edge=hinge.multiplyScalar(-p.distance*zoom/hinge.z)
        const viewport=edge.clone().project(center)
        const through=ray(center,(viewport.x+1)/2,(1-viewport.y)/2).at(5,new Vector3())
        const pixel=through.project(below)
        close((pixel.x+1)*864,u*1728,1e-7)
        close((1-pixel.y)*542.5,v*1085,1e-7)
      }
    }
  }
})

test('a shared vanishing point stays on the seam under yaw, pitch, roll and translation',()=>{
  const lead=new PerspectiveCamera()
  lead.rotation.set(.18,-1.3,.85,'YXZ')
  lead.position.set(-2.31,1.68,2.24)
  const zoom=1.35
  const {center,right}=rig(defaults,zoom,lead)
  const dir=point('center',1,.33,defaults,zoom).applyQuaternion(lead.quaternion)
  for(const [camera,edge] of [[center,1],[right,-1]]){
    const infinity=new Vector4(dir.x,dir.y,dir.z,0)
      .applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
    close(infinity.x/infinity.w,edge)
    close(infinity.y/infinity.w,.34)
  }
  const flat=rig({fold:0})
  close(new Vector3(0,0,-1).project(flat.left).x,2)
  close(new Vector3(0,0,-1).project(flat.right).x,-2)
})

test('coverage equals the outer ray angles, including side panels wrapped behind the eye',()=>{
  const span = coverage()
  close(span.horizontal,163.7178934293)
  close(span.vertical,57.3973266798)
  for(const config of displays) for(const zoom of [.6,1,2.5]) {
    const {left,center,right,below}=rig(config,zoom)
    const span=coverage(config,zoom)
    const bearing=d=>Math.atan2(d.x,-d.z)/rad
    const elevation=d=>Math.atan2(d.y,-d.z)/rad
    close(span.horizontal,bearing(ray(right,1,.5).direction)-bearing(ray(left,0,.5).direction))
    close(span.vertical,elevation(ray(center,.5,0).direction)-elevation(ray(below,.5,1).direction))
    assert.ok(coverage(config,zoom*1.1).horizontal<span.horizontal)
    assert.ok(coverage(config,zoom*1.1).vertical<span.vertical)
    close(center.fov,2*Math.atan(H/(2*config.distance*zoom))/rad)
  }
  assert.ok(coverage({fold:80}).horizontal>180)
})

test('a parented eye remains stationary and invalid inputs fail before changing its pose',()=>{
  const head=new Group(), camera=new PerspectiveCamera()
  head.rotation.set(.2,.3,-.4)
  head.position.set(-1.6,1.8,.21)
  camera.position.set(.13,-.09,.12)
  head.add(camera)
  const origin=camera.getWorldPosition(new Vector3())
  const expected=point('right',.7,.1,defaults,1).normalize().applyQuaternion(head.quaternion)
  project(camera,'right')
  close(ray(camera,.7,.1).direction.distanceTo(expected),0)
  close(ray(camera,.7,.1).origin.distanceTo(origin),0)
  const pose=camera.quaternion.clone()
  assert.throws(()=>project(camera,'other'),RangeError)
  assert.throws(()=>project(camera,'center',{distance:0}),RangeError)
  assert.throws(()=>project(camera,'right',{fold:NaN}),RangeError)
  assert.throws(()=>project(camera,'below',defaults,0),RangeError)
  assert.throws(()=>project(camera,'center',{rise:151}),RangeError)
  assert.throws(()=>project(camera,'below',{advance:-101}),RangeError)
  assert.throws(()=>project(camera,'below',{advance:251}),RangeError)
  assert.throws(()=>project(camera,'below',{advance:240,distance:240}),RangeError)
  assert.ok(camera.quaternion.equals(pose))
})

test('desk fit aims both side screen centres at the eye from the measured seat',async()=>{
  const {deskMeasurements}=await import('../src/panorama/projection.js')
  const s=deskMeasurements(deskLayout)
  assert.ok(s.left>359&&s.left<360)
  close(s.left,s.right)
  for(const distance of [300,410,525,550,575,830,1200]){
    for(const gap of [0,6,12,25,60]){
      const p={...deskLayout,gap,distance}
      const {turn}=deskMeasurements(p)
      const fitted={...p,fold:turn,rightFold:turn}
      const {width,left,right}=deskMeasurements(fitted)
      const ll=point('left',0,.5,fitted,1),rr=point('right',1,.5,fitted,1)
      close(width,rr.x-ll.x);close(left,distance+ll.z);close(right,distance+rr.z)
      for(const role of ['left','right']){
        const mid=point(role,.5,.5,fitted,1).normalize()
        const tangent=point(role,1,.5,fitted,1).sub(point(role,0,.5,fitted,1)).normalize()
        close(mid.dot(tangent),0)
      }
    }
  }
  assert.throws(()=>deskMeasurements({...deskLayout,distance:0}),RangeError)
})

const asymmetric = [
  {...defaults,fold:68,rightFold:27,tilt:47,shift:-74,rise:36},
  {...deskLayout,distance:512,fold:24,rightFold:73,tilt:53,gap:12.8,drop:31,shift:55,rise:67,advance:125}
]
const offsets = [new Vector3(85,-41,68),new Vector3(-128,72,-78),new Vector3(140,110,-100)]

test('all four views translate from a common rolled pose and look through fixed screen pixels',()=>{
  const lead=new PerspectiveCamera(65,1.3,.018,40)
  lead.position.set(1.7,1.37,-2.6)
  for (const [pitch,yaw,roll] of [[-.37,1.02,-.26],[1.41,-2.3,.86]]) {
    lead.rotation.set(pitch,yaw,roll,'YXZ')
    for (const p of asymmetric) for (const zoom of [.6,1,1.8]) for (const eye of offsets) {
      const cameras=rig(p,zoom,lead,eye)
      const origin=eye.clone().multiplyScalar(.001).applyQuaternion(lead.quaternion).add(lead.position)
      for (const role of roles) {
        const camera=cameras[role]
        close(camera.position.distanceTo(origin),0)
        camera.updateProjectionMatrix()
        for (const [u,v] of [[0,0],[1,0],[1,1],[0,1],[.5,.5],[.17,.82],[0,.43],[1,.93],[.27,0],[.65,1]]) {
          const direction=point(role,u,v,p,zoom).sub(eye).normalize().applyQuaternion(lead.quaternion)
          const line=ray(camera,u,v)
          close(line.origin.distanceTo(origin),0)
          close(line.direction.distanceTo(direction),0)
        }
      }
    }
  }
})

test('static room geometry projects at the eye-to-object intersection with each physical rectangle',()=>{
  const lead=new PerspectiveCamera()
  lead.rotation.set(.73,-.84,.37,'YXZ')
  lead.position.set(-2.31,1.68,2.24)
  for (const p of asymmetric) for (const zoom of [.72,1.6]) for (const role of roles) {
    const corner=point(role,0,0,p,zoom)
    const right=point(role,1,0,p,zoom).sub(corner)
    const down=point(role,0,1,p,zoom).sub(corner)
    const normal=right.clone().cross(down).normalize()
    // Targets in front of, on and behind the panel stay fixed as the eye moves.
    for (const depth of [.78,1,2.6]) {
      const target=point(role,.48,.36,p,zoom).multiplyScalar(depth)
      const world=target.clone().multiplyScalar(.001).applyQuaternion(lead.quaternion).add(lead.position)
      for (const eye of offsets) {
        const line=target.clone().sub(eye)
        const t=corner.clone().sub(eye).dot(normal)/line.dot(normal)
        const hit=eye.clone().addScaledVector(line,t).sub(corner)
        const camera=project(lead.clone(),role,p,zoom,eye)
        const pixel=world.clone().project(camera)
        close((1+pixel.x)/2,hit.dot(right)/right.lengthSq())
        close((1-pixel.y)/2,hit.dot(down)/down.lengthSq())
      }
    }
  }
})

test('a moving eye preserves shared edges and measured bezel gaps at each display depth',()=>{
  for (const p of asymmetric) for (const zoom of [.65,1,2.2]) for (const eye of offsets) {
    const {left,right,center,below}=rig(p,zoom,undefined,eye)
    function hit(camera,u,v) {
      const line=ray(camera,u,v).direction
      const depth=(camera===below?p.distance-p.advance:p.distance)*zoom
      return eye.clone().addScaledVector(line,(-depth-eye.z)/line.z)
    }
    for (const t of [0,.16,.5,.92,1]) {
      const upperX=.5+(p.shift+w*(t-.5))/W
      const a=hit(center,0,t).sub(hit(left,1,t))
      const b=hit(right,0,t).sub(hit(center,1,t))
      const c=hit(below,t,0).sub(hit(center,upperX,1))
      close(a.distanceTo(new Vector3(p.gap,0,0)),0)
      close(b.distanceTo(new Vector3(p.gap,0,0)),0)
      close(c.distanceTo(new Vector3(0,-p.drop,p.advance*zoom)),0)
    }
  }
})

test('the optional eye limit protects every panel with a single displacement',()=>{
  const lead=new PerspectiveCamera()
  const request=Object.freeze({x:280,y:-200,z:-140})
  assert.deepEqual(clampEye(request),{x:140,y:-110,z:-100})
  assert.deepEqual(clampEye({y:21}),{x:0,y:21,z:0})
  assert.throws(()=>clampEye({x:NaN}),RangeError)
  assert.throws(()=>project(lead,'right',defaults,1,{z:Infinity}),RangeError)
  const p={...defaults,distance:300,advance:250,rise:-150,tilt:75,fold:76,rightFold:20}
  const zoom=.5
  assert.throws(()=>project(lead,'below',p,zoom,request),RangeError)
  assert.ok(lead.position.equals(new Vector3()))
  assert.ok(lead.quaternion.equals(new PerspectiveCamera().quaternion))
  const eye=clampEye(request,p,zoom)
  const scale=eye.x/140
  assert.ok(scale>0&&scale<1)
  close(eye.y/-110,scale)
  close(eye.z/-100,scale)
  close(((p.distance-p.advance)*zoom+eye.z)*Math.cos(p.tilt*rad)+(H/2+p.rise+eye.y)*Math.sin(p.tilt*rad),10)
  for (const role of roles) {
    const camera=project(lead.clone(),role,p,zoom,eye)
    assert.ok(camera.projectionMatrix.elements.every(Number.isFinite))
    close(camera.position.distanceTo(new Vector3(eye.x,eye.y,eye.z).multiplyScalar(.001)),0)
    const neutral=project(lead.clone(),role,p,zoom)
    const zero=project(lead.clone(),role,p,zoom,{x:0,y:0,z:0})
    assert.ok(neutral.matrixWorld.equals(zero.matrixWorld))
    assert.ok(neutral.projectionMatrix.equals(zero.projectionMatrix))
  }
})
