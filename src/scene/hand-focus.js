import * as T from 'three'
import {beginGlassFrame} from './transmission.js'

// A short-focus approximation for the in-room viewer. Use the actual panel's
// pixel focal length and the depth of the held object, a 3.2 mm aperture and
// one representative room plane. Keep the foreground shape and the refracted
// background separate. This does not claim measured optical properties.
export function handFocus(renderer,scene,camera){
  const lights=[]
  scene.traverse(o=>{if(o.isLight)lights.push(o)})
  const pass=new T.Scene(),eye=new T.Camera()
  const u={image:{value:null},stepUV:{value:new T.Vector2()},coverage:{value:new T.Vector2(1,1)}}
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const material=new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 uv0;
      void main(){
        gl_Position=vec4(position.xy,0.,1.);
        uv0=.5*position.xy+.5;
      }
    `,
    fragmentShader:`
      uniform highp sampler2D image;
      uniform vec2 stepUV,coverage;
      varying vec2 uv0;
      vec3 colour(float x){
        vec2 st=clamp(uv0+stepUV*x,vec2(.0002),vec2(.9997))*coverage;
        vec3 c=texture2D(image,st).rgb;
        return c*c;
      }
      void main(){
        vec3 c=colour(0.)*.224;
        c+=(colour(-1.)+colour(1.))*.192;
        c+=(colour(-2.)+colour(2.))*.122;
        c+=(colour(-3.)+colour(3.))*.058;
        c+=(colour(-4.)+colour(4.))*.016;
        gl_FragColor=vec4(sqrt(c),1.);
      }
    `})
  const quad=new T.Mesh(geom,material)
  quad.frustumCulled=false
  pass.add(quad)
  const size=new T.Vector2(),view=new T.Vector4()
  let captured,half
  function discard(){
    if(!captured)return
    captured.dispose()
    half.dispose()
    half=captured=null
    u.image.value=null
  }
  function defocus(distance){
    const {x:W,y:H}=renderer.getDrawingBufferSize(size)
    const v=renderer.getViewport(view),r=renderer.getPixelRatio()
    const width=Math.round(v.z*r),height=Math.round(v.w*r)
    const fy=Math.abs(camera.projectionMatrix.elements[5])*height*.5
    const radius=T.MathUtils.clamp(.0016*fy*(1/Math.max(.15,distance)-1/2.5),.5,20)
    if(captured&&(captured.image.width!==W||captured.image.height!==H))discard()
    if(!captured){
      captured=new T.FramebufferTexture(W,H)
      captured.minFilter=captured.magFilter=T.LinearFilter
      half=new T.WebGLRenderTarget(Math.ceil(W/2),Math.ceil(H/2),{depthBuffer:false,stencilBuffer:false})
    }
    renderer.copyFramebufferToTexture(captured)
    u.coverage.value.set(width/W,height/H)
    u.stepUV.value.set(.31*radius/width,0)
    u.image.value=captured
    renderer.setRenderTarget(half)
    renderer.render(pass,eye)
    u.coverage.value.set(1,1)
    u.stepUV.value.set(0,.31*radius/height)
    u.image.value=half.texture
    renderer.setRenderTarget(null)
    renderer.render(pass,eye)
  }
  function draw(object,pose,room){
    const auto=renderer.autoClear,sky=scene.background,mask=camera.layers.mask
    const nodes=[]
    try{
      object.visible=false
      room()
      object.visible=true
      renderer.setRenderTarget(null)
      renderer.autoClear=false
      if(pose.soft)defocus(pose.depth)
      renderer.clearDepth()
      // The room is already in the frame. Render only the selected object
      // into the same colour buffer with the same room lights and glass pass.
      function enable(node){
        nodes.push([node,node.layers.mask])
        node.layers.enable(14)
      }
      for(const light of lights)enable(light)
      object.traverseVisible(enable)
      camera.layers.set(14)
      scene.background=null
      beginGlassFrame(renderer,null)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(null)
      renderer.autoClear=auto
      camera.layers.mask=mask
      for(const [node,original] of nodes)node.layers.mask=original
      object.visible=true
      scene.background=sky
    }
  }
  return {draw,discard}
}
