import * as T from 'three'
import {project} from '../panorama/projection.js'
import {views} from './views.js'
import {angularDetail} from './details.js'

const deg=180/Math.PI
export const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))
export const field=(aspect,zoom)=>2*deg*Math.atan(Math.tan((aspect<.85?74:57)/(2*deg))/zoom)
export function aim(c,pose,aspect,panel,eyes=views){
  const v=eyes[pose.i]
  c.position.fromArray(v.eye)
  c.rotation.set(pose.pitch,-pose.heading,0,'YXZ')
  if(panel)return project(c,panel.role,panel.config,pose.zoom)
  c.aspect=aspect
  c.fov=(v.angle||field)(aspect,pose.zoom)
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
  return c
}

export function sphereCamera(renderer,invalidate,report,options={}){
  const eyes=options.eyes||views
  // Use the calibrated asymmetric frustum on each panel. Reconstruct rays
  // directly from it to avoid a second cube conversion and loss of detail.
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.01,100)
  const uniforms={sphere:{value:null},ready:{value:false},rayMatrix:{value:new T.Matrix4()}}
  const details=angularDetail(renderer,uniforms,invalidate,report,options.detail)
  const shader=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
    varying vec3 direction;
    uniform mat4 rayMatrix;
    void main(){
      direction=(rayMatrix*vec4(position.xy,1.,1.)).xyz;
      gl_Position=vec4(position.xy,0.,1.);
    }`,
    fragmentShader:`
    varying vec3 direction;
    uniform sampler2D sphere;
    uniform bool ready;
    ${details.declarations}
    const float PI=3.14159265358979;
    void main(){
      if(!ready){gl_FragColor=vec4(.044,.094,.133,1.);return;}
      vec3 d=normalize(direction);
      vec2 uv=vec2(atan(d.x,-d.z)*(.5/PI),asin(clamp(d.y,-1.,1.))/PI)+.5;
      // The image and destination are already display encoded. Keep the
      // derivatives continuous around the horizontal wrap for mip selection.
      vec2 a=dFdx(uv),b=dFdy(uv);
      a.x-=floor(a.x+.5);
      b.x-=floor(b.x+.5);
      gl_FragColor=textureGrad(sphere,uv,a,b);
      ${details.sample}
    }`
  })
  // One oversized triangle avoids a diagonal derivative seam.
  const tri=new T.BufferGeometry()
  tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const mesh=new T.Mesh(tri,shader)
  mesh.frustumCulled=false
  scene.add(mesh)
  options.decorate?.(scene,uniforms)
  function release(){
    details.clear()
    uniforms.sphere.value?.dispose()
    uniforms.sphere.value=null
    uniforms.ready.value=false
  }
  function set(image){
    const map=new T.Texture(image)
    map.wrapS=T.RepeatWrapping
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    map.needsUpdate=true
    renderer.initTexture(map)
    release()
    uniforms.sphere.value=map
    uniforms.ready.value=true
  }
  function render(pose,panel,ready=true){
    aim(camera,pose,innerWidth/innerHeight,panel,eyes)
    if(ready)details.update(camera,eyes[pose.i].key,pose,panel)
    options.prepare?.(camera,pose)
    uniforms.rayMatrix.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    renderer.setRenderTarget(null)
    renderer.render(scene,camera)
    return camera
  }
  return {set,render,release,dispose(){release();tri.dispose();shader.dispose()}}
}
