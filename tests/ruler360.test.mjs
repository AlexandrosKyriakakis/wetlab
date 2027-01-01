import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {deskLayout} from '../src/panorama/projection.js'
import {aim} from '../src/sphere/camera.js'
import {views} from '../src/sphere/views.js'
import {direction,lengths,screenLine} from '../src/sphere/rays.js'

const near=(v,expected)=>assert(Math.abs(v-expected)<1e-6,v+' != '+expected)
test('a virtual 3D ruler ray lands where the visitor pressed on any panel',()=>{
 let count=0
 for(const role of ['center','below','right','left','single'])for(const v of views){
   const panel=role==='single'?null:{role,config:{...deskLayout,fold:45,rightFold:61,rise:36,shift:21,tilt:55}}
   for(const zoom of [.64,1,2.1,4]){
     const c=aim(new PerspectiveCamera(55,1,.01,100),{...v,zoom},16/9,panel)
     for(const u of [.005,.34,.50,.96])for(const w of [.013,.5,.89]){
       const ray=new Vector3(...direction(c,u,w));near(ray.length(),1)
       const position=ray.multiplyScalar(.95+3*u).add(c.position)
       const {points}=screenLine(c,[position.toArray()],3840,2160)
       near(points[0][0],u*3840);near(points[0][1],w*2160)
       count++
     }
   }
 }
 assert.equal(count,1920)
})
test('clip full spans, an invisible segment and an endpoint behind the camera',()=>{
 const c=new PerspectiveCamera(90,1,.01,50)
 const project=(a,b)=>screenLine(c,[a,b],700,700)
 const span=project([-5,.6,-2],[5,.6,-2])
 assert.deepEqual(span.points,[null,null])
 for(const i of [0,1]){near(span.line[i][0],i*700);near(span.line[i][1],245)}
 assert(!project([-5,5,-2],[5,5,-2]).line)
 assert(!project([0,0,1],[0,0,5]).line)
 const toBack=project([0,0,-1],[1,0,1])
 near(toBack.line[0][0],350);near(toBack.line[1][0],700)
})
test('distance is measured on the model independently of magnification',()=>{
 const check=lengths([1,.6,-1],[1.3,1.8,-1.4])
 near(check.length,1.3);near(check.height,1.2);near(check.horizontal,.5)
})
