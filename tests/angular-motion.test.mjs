import test from 'node:test'
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import * as T from 'three'

// Control both the viewer's render clock and the instant a decode resolves.
// In particular, a timer firing does not imply the old pose is still current.
async function viewer(t,worker=true){
  const jobs=[],images=[],uploads=[],redraws=[],uniforms={}
  const globals={
    __ROOM_CUBES__:{rack:['front','right'],desk:['front','right']},
    location:{search:''},matchMedia:()=>({matches:false}),
    Image:class{
      constructor(){this.width=this.height=6144;images.push(this)}
      removeAttribute(){this.src=''}
    },
    fetch:async()=>({ok:true,blob:async()=>new Blob()}),
    OffscreenCanvas:class{},createImageBitmap:()=>{},
    Worker:worker?class{
      postMessage(){jobs.push(this)}
      finish(){this.onmessage({data:{width:6144,height:6144,bytes:new Uint8ClampedArray(4)}})}
      terminate(){this.stopped=true}
    }:undefined
  }
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  const {angularDetail}=await import('../src/sphere/details.js?motion')
  let time=0
  t.mock.timers.enable({apis:['setTimeout']})
  t.mock.method(performance,'now',()=>time)
  const renderer={
    capabilities:{maxTextureSize:8192,maxTextures:16,getMaxAnisotropy:()=>8},
    domElement:{height:1440},initTexture:texture=>uploads.push({time,texture})
  }
  const details=angularDetail(renderer,uniforms,()=>redraws.push(time))
  const camera=new T.PerspectiveCamera(54,1)
  async function frame(at,heading=0,key='rack',role){
    const dt=at-time
    time=at
    t.mock.timers.tick(dt)
    camera.rotation.y=-heading
    camera.updateMatrixWorld()
    details.update(camera,key,{heading,pitch:0,zoom:1},role&&{role,config:{}})
    await setImmediate()
  }
  return {jobs,images,uploads,redraws,uniforms,frame,clear:details.clear}
}

test('A 6K decode completing during a turn waits for 500 ms at the new pose',async t=>{
  const {frame,jobs,uploads,redraws,uniforms,clear}=await viewer(t)
  await frame(0)
  await frame(200)
  assert.deepEqual(redraws,[200])
  await frame(303,.1)
  jobs[0].finish()
  assert.equal(uploads.length,0)
  // The queued wake and a second camera movement coincide.
  await frame(803,.2)
  assert.deepEqual(redraws,[200,803])
  await frame(1302,.2)
  assert.equal(uploads.length,0)
  await frame(1303,.2)
  assert.equal(jobs.length,1)
  assert.equal(uploads.length,1)
  assert.equal(uploads[0].time,1303)
  const texture=uniforms.face_front.value
  assert(texture.isDataTexture)
  assert.equal(texture.minFilter,T.LinearMipmapLinearFilter)
  assert.equal(texture.anisotropy,4)
  assert.equal(texture.image.data,null)
  assert.equal(uniforms.gain_front.value,0)
  await frame(1533,.2)
  assert.equal(uniforms.gain_front.value,1)
  let disposed=false
  texture.addEventListener('dispose',()=>disposed=true)
  clear()
  assert(disposed)
})

test('Turning away, moving between viewpoints and closing all cancel stale decodes',async t=>{
  const {frame,jobs,uploads,clear}=await viewer(t)
  await frame(0)
  await frame(200)
  await frame(300,Math.PI/2)
  assert(jobs[0].stopped)
  await frame(500,Math.PI/2)
  await frame(600,0,'desk')
  assert(jobs[1].stopped)
  await frame(800,0,'desk')
  jobs[0].finish()
  jobs[1].finish()
  await frame(1100,0,'desk')
  clear()
  assert(jobs[2].stopped)
  jobs[2].finish()
  assert.deepEqual(uploads,[])
})

test('HTML image fallback observes the same stillness rule after decode',async t=>{
  const {frame,images,uploads}=await viewer(t,false)
  await frame(0)
  await frame(200)
  await frame(490,.08)
  await images[0].onload()
  await frame(989,.08)
  assert.equal(uploads.length,0)
  await frame(990,.08)
  assert.equal(uploads[0].texture.image,images[0])
})

test('Four panels stagger their 6K uploads within the same 450–550 ms window',async t=>{
  const {frame,jobs,uploads,clear}=await viewer(t)
  let start=0
  for(const [role,delay] of Object.entries({center:455,left:485,right:515,below:545})){
    const count=uploads.length
    const render=ms=>frame(start+ms,0,'rack',role)
    await render(0)
    await render(250)
    jobs.at(-1).finish()
    await render(delay-1)
    assert.equal(uploads.length,count,role)
    await render(delay)
    assert.equal(uploads.at(-1).time,start+delay,role)
    clear()
    start+=1000
  }
})
