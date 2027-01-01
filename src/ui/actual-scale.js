// Distances in this module are model metres, physical panel millimetres and
// CSS pixels. Device pixels are used only by the renderer and never as CSS px.
import {OrthographicCamera,Vector3} from 'three'
import {centerHeight} from '../panorama/projection.js'
export const dellWidth=centerHeight*16/9
export const macWidth=344.24
const bound=(n,min,max)=>Math.max(min,Math.min(max,n))
export const validPitch=n=>Number.isFinite(n)&&n>=.7&&n<=24
export function pitch({device='auto',screenWidth,screenHeight,windowWidth,panorama=false}){
  if(panorama&&device!=='custom')return {pixels:windowWidth/dellWidth,title:'Center Dell',key:'dell'}
  const ratio=screenWidth/screenHeight
  const screenName=device!=='auto'?device:
    Math.abs(ratio-16/9)<.012&&screenWidth>=1440?'dell':
    Math.abs(ratio-1728/1117)<.012&&screenWidth>=1200?'mac':'reference'
  if(screenName==='dell')return {pixels:screenWidth/dellWidth,title:'27″ Dell',key:screenName}
  if(screenName==='mac')return {pixels:screenWidth/macWidth,title:'16″ MacBook',key:screenName}
  return {pixels:96/25.4,title:'Browser estimate',key:'reference'}
}
export function correctPitch(pixels,len,measured){
  if(![pixels,len,measured].every(n=>Number.isFinite(n)&&n>0))return null
  const p=pixels*len/measured
  return validPitch(p)?p:null
}
export function rulerSize(pixels,available){
  return [100,50,20,10,5].find(n=>n*pixels<available-2)||5
}
export function projectedCamera(){
  const camera=new OrthographicCamera(-1,1,1,-1,.002,30)
  const origin=new Vector3()
  camera.rotation.order='YXZ'
  function place({width,height,pixels,x=0,y=0,yaw=0,elevation=0,center=origin}){
    if(!validPitch(pixels)||!(width>0&&height>0))throw new RangeError('Check the display scale.')
    const m=1/(1000*pixels)
    const cx=width/2+x,cy=height/2+y
    camera.left=-cx*m
    camera.right=(width-cx)*m
    camera.top=cy*m
    camera.bottom=(cy-height)*m
    camera.rotation.set(-bound(elevation,-Math.PI/2,Math.PI/2),yaw,0)
    camera.position.set(0,0,8).applyQuaternion(camera.quaternion).add(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return camera
  }
  return {camera,place}
}
