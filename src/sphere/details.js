// Higher angular resolution for the three display panels and zoomed views.
// CPU face choice and the GLSL use the same axes. Axes are forward, right,
// up in the right-handed room. Each square has 0.3% overscan per edge.
import * as T from 'three'
export const directions={
  front:[[0,0,-1],[1,0,0],[0,1,0]],
  right:[[1,0,0],[0,0,1],[0,1,0]],
  back:[[0,0,1],[-1,0,0],[0,1,0]],
  left:[[-1,0,0],[0,0,-1],[0,1,0]],
  up:[[0,1,0],[1,0,0],[0,0,1]],
  down:[[0,-1,0],[1,0,0],[0,0,-1]]
}
const names=Object.keys(directions)
const normal=names.map(n=>new T.Vector3(...directions[n][0]))
const catalogue=typeof __ROOM_CUBES__==='undefined'?{}:__ROOM_CUBES__
const basis=v=>'vec3('+v.map(n=>n.toFixed(1)).join(',')+')'
const declarations=names.map(n=>`uniform sampler2D face_${n};uniform float gain_${n};`).join('\n')
const sample=names.map(n=>{
  const [f,r,u]=directions[n].map(basis)
  return `
  if(gain_${n}>0. && dot(d,${f})>.9941*major){
    vec3 loc=vec3(dot(d,${r}),dot(d,${u}),dot(d,${f}));
    vec2 shift=loc.xy/loc.z;
    vec2 uv1=shift*(.5/1.006)+.5;
    float scale=.5/(loc.z*1.006);
    vec2 du=scale*(vec2(dot(dx,${r}),dot(dx,${u}))-shift*dot(dx,${f}));
    vec2 dv=scale*(vec2(dot(dy,${r}),dot(dy,${u}))-shift*dot(dy,${f}));
    float weight=gain_${n}*smoothstep(.9941,1.,loc.z/major);
    total+=weight;
    detail+=weight*textureGrad(face_${n},uv1,du,dv).rgb;
  }`
}).join('\n')

export function visibleFaces(c,possible=names){
  // A perspective camera has a convex frustum. Clip the screen rectangle
  // against the four face boundaries in homogeneous space. Do not send
  // individual screen pixels through a CPU raycaster.
  const mat=new T.Matrix4().extractRotation(c.matrixWorld).multiply(c.projectionMatrixInverse)
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{
    const v=new T.Vector4(x,y,1,1).applyMatrix4(mat)
    return {x,y,d:new T.Vector3(v.x,v.y,v.z)}
  })
  const hits=[]
  for(const name of possible){
    const ai=names.indexOf(name)
    if(ai<0)continue
    let poly=corners
    for(const n of normal){
      if(n===normal[ai])continue
      const axis=normal[ai].clone().sub(n)
      const result=[]
      if(!poly.length)break
      for(let j=0;j<poly.length;j++){
        const a=poly[j],b=poly[(j+1)%poly.length],k=a.d.dot(axis),m=b.d.dot(axis)
        if(k>=0)result.push(a)
        if((k>=0)!==(m>=0)){
          const t=k/(k-m)
          result.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,d:a.d.clone().lerp(b.d,t)})
        }
      }
      poly=result
    }
    const area=Math.abs(poly.reduce((sum,p,j)=>{
      const q=poly[(j+1)%poly.length]
      return sum+p.x*q.y-q.x*p.y
    },0))/8
    if(area>1e-7)hits.push({name,area})
  }
  return hits.sort((a,b)=>b.area-a.area)
}

// WebGL can spend over 100 ms converting a 6K HTML image on the main thread.
// Prepare the same display-encoded RGBA pixels off-thread, including the Y
// flip normally done by Three. Transfer the buffer instead of copying it.
const decodeFace=`
  onmessage=async({data})=>{
    try{
      const image=await createImageBitmap(data,{imageOrientation:'flipY',premultiplyAlpha:'none'})
      const {width,height}=image
      if(width!==height||width<2048||width>7680){image.close();postMessage(null);return}
      const canvas=new OffscreenCanvas(width,height)
      const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
      ctx.drawImage(image,0,0)
      image.close()
      const bytes=ctx.getImageData(0,0,width,height).data
      postMessage({width,height,bytes},[bytes.buffer])
    }catch{postMessage(null)}
  }`
const fetchDelay=200,uploadDelay=500
// Four simultaneous 144 MiB uploads compete for memory bandwidth. Put the
// centre first, with 30 ms between panels. A standalone window stays at 500.
const panelOffset={center:-45,left:-15,right:15,below:45}

export function angularDetail(renderer,uniforms,invalidate,report,options={}){
  const sets=options.sets||catalogue,root=options.root||'/360/faces/',limit=options.limit||6144
  const disabled=!Object.keys(sets).length||new URLSearchParams(location.search).has('base360')||
    renderer.capabilities.maxTextureSize<limit||renderer.capabilities.maxTextures<8||matchMedia('(pointer:coarse)').matches
  if(disabled)return {declarations:'',sample:'',clear(){},update(){}}
  for(const n of names){
    uniforms['face_'+n]={value:null}
    uniforms['gain_'+n]={value:0}
  }
  let current='',waiting=null,request=null,wanted=[],lastMoves=0,offset=0,lastStatus='',lastHeading=NaN,lastPitch=NaN,lastZoom=NaN
  let canDecode=typeof Worker==='function'&&typeof OffscreenCanvas==='function'&&typeof createImageBitmap==='function'
  const lastProjection=new T.Matrix4()
  const mounted=new Map(),skip=new Set()
  const publish=state=>{if(lastStatus!==state){lastStatus=state;report?.(state)}}
  const discard=n=>{
    uniforms['face_'+n].value?.dispose()
    uniforms['face_'+n].value=null
    uniforms['gain_'+n].value=0
    mounted.delete(n)
  }
  function cancel(){
    const job=request
    request=null
    job?.controller?.abort()
    job?.worker?.terminate()
    if(job?.img){
      job.img.onload=job.img.onerror=null
      job.img.removeAttribute('src')
    }
  }
  function clear(){
    clearTimeout(waiting)
    waiting=null
    cancel()
    for(const name of mounted.keys())discard(name)
    current=''
    skip.clear()
    wanted=[]
    lastHeading=lastPitch=lastZoom=NaN
    publish('')
  }
  const pending=()=>wanted.find(n=>!mounted.has(n)&&!skip.has(n))
  // The viewer sleeps between frames. Timers and decode callbacks only wake
  // it up. Both the fetch and the upload require a fresh camera pose.
  function wake(){
    if(waiting!==null||!pending()||(request&&!request.decoded))return
    const delay=(request?uploadDelay:fetchDelay)+offset-(performance.now()-lastMoves)
    waiting=setTimeout(()=>{waiting=null;invalidate(.1)},Math.max(0,Math.ceil(delay)))
  }
  function fail(job){
    if(job!==request)return
    skip.add(job.name)
    cancel()
    invalidate(.24)
  }
  async function load(name){
    const src=root+current+'/'+name+'.jpg'
    const job=request={name}
    const ready=decoded=>{
      if(job!==request)return
      if(decoded.width!==decoded.height||decoded.width<2048||decoded.width>limit)return fail(job)
      job.decoded=decoded
      wake()
    }
    const fallback=()=>{
      if(job!==request||job.img)return
      canDecode=false
      job.worker?.terminate()
      const img=job.img=new Image()
      img.decoding='async'
      img.onerror=()=>fail(job)
      img.onload=async()=>{
        try{await img.decode?.();ready(img)}catch{fail(job)}
      }
      img.src=src
    }
    if(!canDecode)return fallback()
    const controller=job.controller=new AbortController()
    let blob
    try{
      const response=await fetch(src,{signal:controller.signal})
      if(!response.ok)return fail(job)
      blob=await response.blob()
    }catch{return fail(job)}
    if(job!==request)return
    try{
      const url=URL.createObjectURL(new Blob([decodeFace],{type:'text/javascript'}))
      try{job.worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
      job.worker.onerror=e=>{e.preventDefault();fallback()}
      job.worker.onmessage=({data})=>{
        job.worker.terminate()
        if(data)ready(data)
        else fallback()
      }
      job.worker.postMessage(blob)
    }catch{fallback()}
  }
  function upload(job){
    const {name,decoded}=job
    let texture
    try{
      if(decoded.bytes){
        texture=new T.DataTexture(new Uint8Array(decoded.bytes.buffer),decoded.width,decoded.height)
        texture.generateMipmaps=true
        texture.minFilter=T.LinearMipmapLinearFilter
        texture.magFilter=T.LinearFilter
      }else{
        decoded.onload=decoded.onerror=null
        texture=new T.Texture(decoded)
      }
      texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
      texture.needsUpdate=true
      renderer.initTexture(texture)
      // These maps are immutable. Avoid retaining 144 MiB of CPU memory per
      // face per screen after upload. Context loss already requires a reload.
      if(texture.isDataTexture)texture.image.data=job.decoded=null
    }catch{
      texture?.dispose()
      return fail(job)
    }
    uniforms['face_'+name].value=texture
    mounted.set(name,performance.now())
    request=null
    invalidate(.36)
  }
  function update(c,key,pose,panel){
    if(key!==current){
      clear()
      current=key
    }
    if(!sets[key])return
    offset=panelOffset[panel?.role]||0
    const now=performance.now()
    const density=renderer.domElement.height*Math.abs(c.projectionMatrix.elements[5])*.5
    // For small previews the initial 8K sphere already has enough samples.
    // Zooming or a high-density buffer can make a larger face worthwhile.
    if(panel?.config.resolution==='smooth'||density<785){
      if(mounted.size||request||wanted.length)clear()
      return
    }
    if(lastHeading!==pose.heading||lastPitch!==pose.pitch||lastZoom!==pose.zoom||!lastProjection.equals(c.projectionMatrix)){
      lastMoves=now
      lastHeading=pose.heading;lastPitch=pose.pitch;lastZoom=pose.zoom
      lastProjection.copy(c.projectionMatrix)
    }
    const list=visibleFaces(c,sets[key])
    const plan=list.filter((v,i)=>i===0||v.area>.009).slice(0,4).map(v=>v.name)
    if(plan.join('|')!==wanted.join('|')){
      wanted=plan
      for(const name of mounted.keys())if(!wanted.includes(name))discard(name)
      if(request&&!wanted.includes(request.name))cancel()
    }
    // Keep at most one face in flight. A turn may have started while it was
    // downloading or decoding, even if the same face is still on screen.
    const still=now-lastMoves-offset
    if(request?.decoded&&still>=uploadDelay)upload(request)
    else if(!request&&still>=fetchDelay){
      const name=pending()
      if(name)load(name)
    }
    wake()
    let fading=false
    for(const [name,time] of mounted){
      const k=Math.min(1,Math.max(0,(now-time)/230))
      uniforms['gain_'+name].value=k*k*(3-2*k)
      if(k<1)fading=true
    }
    if(fading)invalidate(.06)
    const ready=wanted.length&&wanted.every(n=>mounted.has(n))
    publish(ready&&!fading?'full':mounted.size?'partial':request||pending()?'waiting':'')
  }
  return {declarations,sample:`
    vec3 ad=abs(d);
    float major=max(ad.x,max(ad.y,ad.z));
    vec3 dx=dFdx(d),dy=dFdy(d);
    vec3 detail=vec3(0.);
    float total=0.;
    ${sample}
    gl_FragColor.rgb=mix(gl_FragColor.rgb,detail/max(total,1e-5),min(1.,total));`,clear,update}
}
