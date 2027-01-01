// A stationary eye can average more rays without introducing a motion history.
// Paired offsets have zero mean. Each panel keeps its own asymmetric camera.
// All textures used below are display-encoded. The running mean is linear.
import * as T from 'three'

const offsets=[[1,-3],[-1,3],[5,1],[-5,-1],[-3,-7],[3,7],[7,-5],[-7,5]]
export function stillImage(renderer,camera){
  const scene=new T.Scene(),eye=new T.Camera()
  const weights={inputImage:{value:null},amount:{value:1},finish:{value:false}}
  const shader=new T.ShaderMaterial({uniforms:weights,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 uv0;
      void main(){
        gl_Position=vec4(position.xy,0.,1.);
        uv0=.5*position.xy+.5;
      }
    `,
    fragmentShader:`
      varying vec2 uv0;
      uniform sampler2D inputImage;
      uniform float amount;
      uniform bool finish;
      void main(){
        vec3 c=texture2D(inputImage,uv0).rgb;
        if(finish){gl_FragColor=vec4(sqrt(max(c,vec3(0.))),1.);}
        else{gl_FragColor=vec4(c*c,amount);}
      }
    `})
  const tri=new T.BufferGeometry()
  tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const mesh=new T.Mesh(tri,shader);mesh.frustumCulled=false;scene.add(mesh)
  const size=new T.Vector2(),pose=new T.Matrix4(),frustum=new T.Matrix4()
  let mean,pixels,width=0,height=0,index=0,fail=false
  const support=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  function dispose(){
    mean?.dispose()
    pixels?.dispose()
    mean=pixels=null
    width=height=index=0
  }
  function check(){
    const {x,y}=renderer.getDrawingBufferSize(size)
    if(x===width&&y===height)return
    dispose()
    width=x;height=y
    pixels=new T.FramebufferTexture(x,y)
    pixels.magFilter=pixels.minFilter=T.NearestFilter
    mean=new T.WebGLRenderTarget(x,y,{type:T.HalfFloatType,depthBuffer:false,stencilBuffer:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  }
  function run(draw){
    if(fail||!support){draw();return}
    const auto=renderer.autoClear
    camera.updateMatrixWorld()
    if(!frustum.equals(camera.projectionMatrix)||!pose.equals(camera.matrixWorld)){
      index=0
      frustum.copy(camera.projectionMatrix)
      pose.copy(camera.matrixWorld)
    }
    try{
      check()
      if(index===offsets.length)return
      const [x,y]=offsets[index]
      const e=camera.projectionMatrix.elements
      e[8]+=x/(width*8);e[9]+=y/(height*8)
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      draw()
      renderer.setRenderTarget(null)
      renderer.copyFramebufferToTexture(pixels)
      renderer.autoClear=false
      weights.inputImage.value=pixels
      weights.amount.value=1/(index+1)
      weights.finish.value=false
      renderer.setRenderTarget(mean)
      renderer.render(scene,eye)
      weights.inputImage.value=mean.texture
      weights.finish.value=true
      renderer.setRenderTarget(null)
      renderer.render(scene,eye)
      index++
    }catch(error){
      console.warn('Static detail unavailable',error)
      fail=true
      dispose()
    }finally{
      renderer.autoClear=auto
      renderer.setRenderTarget(null)
      camera.projectionMatrix.copy(frustum)
      camera.projectionMatrixInverse.copy(frustum).invert()
    }
    if(fail)draw()
  }
  return {run,reset(){index=0},dispose,
    get available(){return support&&!fail}, get samples(){return index}, get pending(){return support&&!fail&&index>0&&index<offsets.length}}
}
