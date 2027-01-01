import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera} from 'three'
import {wing,wingCamera,screenWidth as W} from '../scripts/film/wings.js'
import {deskLayout as desk,centerHeight as H,project} from '../src/panorama/projection.js'
import {offsetEye,rays} from '../scripts/film/lens.js'
const rad=Math.PI/180
const view=(fov)=>{
 const c=new PerspectiveCamera(fov,16/9,.015,44)
 c.position.set(1.71,1.56,.52)
 c.lookAt(.41,1.27,-.71)
 c.rotateZ(-.12)
 c.updateMatrixWorld()
 return c
}
// Build a target using the actual material display in eye coordinates.
// The centre camera maps it by its own zoom and aperture projection.
function target(c,sign,u,v,layout=desk){
 const a=(sign<0?layout.fold:layout.rightFold)*rad,d=layout.distance
 const k=.5*(sign*u+1)
 const z=d-W*k*Math.sin(a)
 const x=sign*(W/2+layout.gap+W*k*Math.cos(a))
 const xx=x*d/z/(W*.5)
 const yy=d/z*v
 return new Vector3(xx,yy,0).unproject(c)
}
test('physical frustum, panel corners and display edges agree at all focal lengths',()=>{
 const samples=rays(32)
 let worst=0,n=0
 for(const fov of [11,21,31,32.992,35,42,51,65,80,105])for(const sign of [-1,1])
 for(const sample of [[0,0,0,0,0],...samples]){
   const c=view(fov)
   offsetEye(c,.58,.003,sample,3840,2160)
   const side=c.clone()
   wing(side,sign)
   for(const u of [-1,-.999,.12,.987,1])for(const v of [-1,-.703,0,.756,1]){
     const p=target(c,sign,u,v).project(side)
     const error=Math.hypot((p.x-u)*1920,(p.y-v)*1080)
     worst=Math.max(worst,error)
     n++
   }
 }
 console.log({n,worst})
 assert(worst<.000001)
})
test('at normal zoom physical surfaces match the interactive camera including the gap',()=>{
 for(const r of ['left','right']){
   const c=view(2*Math.atan(.5*H/desk.distance)/rad)
   const other=c.clone()
   project(other,r,desk);wing(c,r==='left'?-1:1)
   for(let i=0;i<16;i++){
     assert(Math.abs(c.projectionMatrix.elements[i]-other.projectionMatrix.elements[i])<1e-11)
     assert(Math.abs(c.matrixWorld.elements[i]-other.matrixWorld.elements[i])<1e-11)
   }
 }
})
test('calculation restores every offset on success and error',()=>{
 const c=view(22)
 offsetEye(c,1,.002,rays(4)[0],3840,2160)
 const orig=c.clone(),draw=wingCamera(c,'right')
 for(const abort of [false,true]){
   try{draw(()=>{assert(!c.matrixWorld.equals(orig.matrixWorld));if(abort)throw Error('test')})}
   catch(e){assert.equal(e.message,'test')}
   for(const k of ['projectionMatrix','projectionMatrixInverse','matrixWorld','matrixWorldInverse'])assert(c[k].equals(orig[k]),k)
 }
})
