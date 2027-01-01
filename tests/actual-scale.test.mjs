import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {pitch,correctPitch,validPitch,projectedCamera,rulerSize} from '../src/ui/actual-scale.js'

function near(v,ref,tol=1e-8){
  assert(Number.isFinite(v)&&Math.abs(v-ref)<tol,v+' ≠ '+ref)
}
test('Full-width Dell follows CSS coordinates across HiDPI modes',()=>{
  for(const screenWidth of [1440,1920,2048,2304,2560,2880,3008,3360,3840,5120]){
    const info={screenWidth,screenHeight:Math.round(screenWidth*9/16),windowWidth:screenWidth*.74}
    const auto=pitch(info),pano=pitch({...info,windowWidth:screenWidth,panorama:true,screenWidth:1728,screenHeight:1117})
    assert.equal(auto.key,'dell')
    assert.equal(pano.key,'dell')
    near(auto.pixels,screenWidth/(3840*.1554))
    near(auto.pixels,pano.pixels)
    near(100*auto.pixels*3840/screenWidth*.1554,100)
  }
})
test('Laptop and unknown screens use separate estimates',()=>{
  near(pitch({screenWidth:1728,screenHeight:1117}).pixels*344.24,1728)
  near(pitch({screenWidth:390,screenHeight:844}).pixels*25.4,96)
  assert.equal(pitch({screenWidth:1728,screenHeight:1117,device:'reference'}).key,'reference')
})
test('Ruler correction converges after one exact observation',()=>{
  for(const w of [230,390,832,1512,2560,3840])for(const start of [.8,2,4.29,6,9,16.3,23.5]){
    const mm=rulerSize(start,w-55)
    assert(mm*start<w-55)
    const actual=start*mm/5.33
    near(correctPitch(start,mm,actual),5.33)
  }
  for(const bad of [NaN,-.3,0,Infinity,100000])assert.equal(correctPitch(4,100,bad),null)
  for(const bad of [undefined,0,'4.0',25,NaN])assert(!validPitch(bad))
})
test('A 100 mm front edge stays 100 mm at any supported depth, orientation and pan',()=>{
  const rig=projectedCamera(),center=new Vector3(.003,-.117,.23)
  for(const [width,height,pixels] of [[2560,1440,2560/(3840*.1554)],[1728,1085,5],[320,568,3.8],[1440,810,2.1]]){
    for(const [yaw,elevation] of [[0,0],[Math.PI/2,0],[0,Math.PI/2],[-1.3,-.21]]){
      for(const [x,y] of [[0,0],[35,-26],[-99,121]]){
        const cam=rig.place({width,height,pixels,center,x,y,yaw,elevation})
        const at=(u,v,d)=>{
          const p=new Vector3(u,v,d).applyQuaternion(cam.quaternion).add(center).project(cam)
          return [(1+p.x)*width/2,(1-p.y)*height/2]
        }
        for(const depth of [-2,-.25,0,.4,2.8]){
          const [sx,sy]=at(0,0,depth),[tx,ty]=at(.1,-.1,depth)
          near(sx,width/2+x);near(sy,height/2+y)
          near((tx-sx)/pixels,100);near((ty-sy)/pixels,100)
        }
      }
    }
  }
  assert.throws(()=>rig.place({width:123,height:12,pixels:0}))
})
