// The screen inserts use the original physical meshes in world space. Reflected
// light is part of the Cycles image and the chart light is evaluated separately.
import * as T from 'three'
import {sphereCamera} from './camera.js'
import seats from '../reading-seats.json' with {type:'json'}
import {drawTrialMonitor,drawTrialDell,drawTrialTablet} from '../scene/trial-screen.js'
import transmission from '../../assets/seats/through.json' with {type:'json'}

const nativeFaces=typeof __STUDY_CUBES__==='undefined'?{}:__STUDY_CUBES__
const toDegrees=180/Math.PI
const opening=(aspect,zoom)=>2*toDegrees*Math.atan(Math.max(.314,.523/aspect)/zoom)
export const studyEyes=seats.map((s,i)=>{
  const delta=new T.Vector3().fromArray(s.target).sub(new T.Vector3().fromArray(s.eye))
  return {...s,i,angle:opening,key:s.id,pitch:Math.asin(delta.y/delta.length()),heading:Math.atan2(delta.x,-delta.z)}
})
export function studyPose(i){
  const {heading,pitch}=studyEyes[i]
  return {i,heading,pitch,zoom:1}
}
export const validPose=p=>!!p&&Number.isInteger(p.i)&&p.i>=0&&p.i<seats.length&&
  Number.isFinite(p.heading)&&Math.abs(p.heading)<=Math.PI*2&&Number.isFinite(p.pitch)&&Math.abs(p.pitch)<=1.57&&
  Number.isFinite(p.zoom)&&p.zoom>=.45&&p.zoom<=3.5
const visible=[[true,false,true],[false,true,true],[true,true,true]]
const specs=[[720,500,drawTrialTablet],[1280,720,drawTrialMonitor],[1280,720,drawTrialDell]]
const path='/seats/'
function field({w,h,runs}){
  const pixels=new Uint8Array(w*h)
  let cursor=0
  for(const [value,n] of runs){
    pixels.fill(value,cursor,cursor+n)
    cursor+=n
  }
  if(cursor!==w*h)throw Error('Missing screen coverage')
  const cov=new T.DataTexture(pixels,w,h,T.RedFormat)
  cov.generateMipmaps=true
  cov.minFilter=T.LinearMipmapLinearFilter
  cov.magFilter=T.LinearFilter
  cov.needsUpdate=true
  return cov
}
function bitmap(url){
  const image=new Image()
  image.decoding='async'
  return new Promise((resolve,reject)=>{
    image.onerror=()=>reject(Error('Unavailable '+url))
    image.onload=async()=>{
      try{await image.decode?.();resolve(image)}catch(e){reject(e)}
    }
    image.src=url
  })
}
const vertexShader=`
varying vec2 screen;
varying vec3 ray;
void main(){
  vec4 wpos=modelMatrix*vec4(position,1.);
  screen=uv;
  ray=wpos.xyz-cameraPosition;
  gl_Position=projectionMatrix*viewMatrix*wpos;
}`
const fragmentShader=`
varying vec2 screen;
varying vec3 ray;
uniform sampler2D sphere,chart,calibrate,cover;
uniform bool remote;
vec3 agx(vec3 srgb){
  // Blender's display transform for an emissive screen at strength 2.7.
  vec3 value=clamp(srgb,0.,1.)*32.;
  float b=floor(value.b);
  vec2 p=(value.rg+vec2(33.*b+.5,.5))/vec2(1089.,33.);
  vec3 first=texture2D(calibrate,p).rgb;
  vec3 next=texture2D(calibrate,p+vec2(1./33.,0.)).rgb;
  return mix(first,next,fract(value.b));
}
vec3 linearize(vec3 v){
  return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v));
}
vec3 encode(vec3 v){
  return mix(12.92*v,1.055*pow(max(v,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,v));
}
void main(){
  const float PI=3.14159265358979;
  vec3 d=normalize(ray);
  vec2 uv1=vec2(atan(d.x,-d.z)*(.5/PI),asin(clamp(d.y,-1.,1.))/PI)+.5;
  vec2 a=dFdx(uv1),b=dFdy(uv1);
  a.x-=floor(a.x+.5);
  b.x-=floor(b.x+.5);
  vec3 reflection=linearize(textureGrad(sphere,uv1,a,b).rgb);
  vec3 light=linearize(agx(texture2D(chart,screen).rgb));
  float part=remote?texture2D(cover,vec2(screen.x,1.-screen.y)).r:1.;
  if(part<=0.)discard;
  // Bounded sum in display-linear space. A dark pixel preserves the light
  // reflected from the room. The two sources never clip to a flat white.
  vec3 total=reflection+(1.-reflection)*light;
  gl_FragColor=vec4(encode(total),part);
}`

function screenLayer(room,insert){
  const fields=new Map()
  const items=[]
  const calibrate=new T.Texture()
  calibrate.flipY=false
  calibrate.generateMipmaps=false
  calibrate.minFilter=calibrate.magFilter=T.LinearFilter
  const {renderer}=room
  function decorate(scene,state){
    for(const [i,seat] of studyEyes.entries()){
      const screen=room.scene.getObjectByName(seat.name)
      if(!screen)throw Error('Missing monitor '+seat.name)
      screen.updateWorldMatrix(true,false)
      const [width,height,paint]=specs[i]
      const surface=document.createElement('canvas')
      const scale=Math.min(1,(renderer.capabilities.maxTextureSize||4096)/seat.pixels[0])
      surface.width=Math.round(seat.pixels[0]*scale)
      surface.height=Math.round(seat.pixels[1]*scale)
      const g=surface.getContext('2d',{alpha:false})
      g.setTransform(surface.width/width,0,0,surface.height/height,0,0)
      const tex=new T.CanvasTexture(surface)
      tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
      const uniforms={sphere:state.sphere,chart:{value:tex},calibrate:{value:calibrate},cover:{value:null},remote:{value:false}}
      const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false})
      const m=new T.Mesh(screen.geometry,mat)
      m.name=seat.name
      m.matrixAutoUpdate=false
      m.matrix.copy(screen.matrixWorld)
      m.updateMatrixWorld(true)
      m.visible=false
      m.renderOrder=1
      scene.add(m)
      let key=''
      items.push({draw(view,s,frustum){
        const active=visible[view][i]&&frustum.intersectsObject(m)
        if(active&&!m.visible){
          const k=seats[view].id+'-'+seat.id
          const map=transmission[k]
          if(map&&!fields.has(k))fields.set(k,field(map))
          uniforms.remote.value=!!map
          uniforms.cover.value=fields.get(k)||null
        }
        m.visible=active
        if(!active)return
        const stamp=[s.id,s.status,s.step,s.loaded,i===0?Math.floor(s.progress*48):0].join('|')
        if(stamp!==key){
          if(insert)insert(g,s,width,height,i)
          else paint(g,s)
          tex.needsUpdate=true
          key=stamp
        }
      },clear(){m.visible=false},close(){surface.width=surface.height=1;tex.dispose();mat.dispose();m.removeFromParent()},mesh:m})
    }
  }
  const projection=new T.Matrix4(),frustum=new T.Frustum()
  return {decorate,
    set(image){calibrate.image=image;calibrate.needsUpdate=true},
    reset(){for(const obj of items)obj.clear()},
    update(cam,place,s){
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
      for(const item of items)item.draw(place,s,frustum)
    },
    dispose(){for(const obj of items)obj.close();calibrate.dispose();for(const texture of fields.values())texture.dispose()}
  }
}
export function studyPainter(room,{redraw,onChange,projection,insert}){
  let active=-1,target=-1,done=false,token=0,loaded=false,failed=false
  const boards=screenLayer(room,insert),cache=new Map()
  const get=i=>{
    if(!cache.has(i))cache.set(i,bitmap(path+studyEyes[i].id+'.jpg'))
    return cache.get(i)
  }
  const lut=bitmap(path+'display.png')
  const camera=sphereCamera(room.renderer,redraw,quality=>onChange({quality}),{
    eyes:studyEyes,detail:{sets:nativeFaces,root:path+'faces/',limit:7680},decorate:boards.decorate,
    prepare:(c,p)=>boards.update(c,p.i,display)
  })
  let display={}
  async function select(i){
    target=i
    const t=++token
    failed=false
    onChange({loading:true,error:false})
    let map,light
    try{
      ;[map,light]=await Promise.all([get(i),lut])
      if(t!==token||done)return
      if(!loaded){boards.set(light);loaded=true}
      boards.reset()
      camera.set(map)
      active=i
      onChange({loading:false,quality:'',width:map.naturalWidth})
      // Two other angles can be decoded while the current chart is visible.
      // Only the chosen 360° image occupies a GPU panorama texture.
      for(let step=1;step<seats.length;step++){
        const j=(i+step)%seats.length
        if(!cache.has(j))get(j).catch(()=>cache.delete(j))
      }
    }catch(e){
      if(t!==token||done)return
      failed=true
      onChange({loading:false,error:true})
    }finally{if(!done&&token===t)redraw(.68)}
  }
  return {
    preview(i){if(i!==target)select(i)},
    render(pose,s){
      if(done)return
      if(target!==pose.i)select(pose.i)
      if(active!==pose.i||failed)return
      display=s
      return camera.render(pose,projection?.())
    },
    dispose(){
      done=true
      token++
      camera.dispose()
      boards.dispose()
      cache.clear()
    }
  }
}
