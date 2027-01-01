// Local screen-space approximation for curved walls in close-up. Reuse
// the rendered colour once per view, before the near glass is drawn. This
// is a visual effect, not a ray model for the educational measurements.
import * as T from 'three'

const texture={value:null}, screen={value:new T.Vector4()}, enabled={value:0}
const region={value:new T.Vector2(1,1)},current=new T.Vector4()
const point=new T.Vector3(),eye=new T.Vector3(),dims=new T.Vector2()
let active, destination, copied
export function beginGlassFrame(renderer,target){
  active=renderer
  destination=target
  copied=false
  enabled.value=0
}
function capture(renderer,scene,camera,geometry,obj){
  if(renderer!==active||renderer.getRenderTarget()!==destination||!camera.isPerspectiveCamera){
    enabled.value=0
    return
  }
  if(copied){enabled.value=1;return}
  if(!obj||point.setFromMatrixPosition(obj.matrixWorld).distanceToSquared(eye.setFromMatrixPosition(camera.matrixWorld))>2.65*2.65)return
  const p=camera.projectionMatrix.elements
  let type=T.UnsignedByteType
  if(destination){
    dims.set(destination.width,destination.height)
    type=destination.texture.type
  }else renderer.getDrawingBufferSize(dims)
  const {x:w,y:h}=dims
  let t=texture.value
  if(!w||!h||w>renderer.capabilities.maxTextureSize||h>renderer.capabilities.maxTextureSize)return
  if(!t||t.image.width!==w||t.image.height!==h||t.type!==type){
    t?.dispose()
    t=texture.value=new T.FramebufferTexture(w,h)
    t.name='Nearby glass · transient background'
    t.type=type
    t.minFilter=t.magFilter=T.LinearFilter
    t.needsUpdate=true
  }
  renderer.copyFramebufferToTexture(t)
  const rect=renderer.getCurrentViewport(current)
  // Panorama's moving view can occupy a portion of the drawing buffer.
  // Compute refraction in view coordinates, then address that exact region.
  const vw=destination?w:(rect.z||w),vh=destination?h:(rect.w||h)
  region.value.set(vw/w,vh/h)
  screen.value.set(1/vw,1/vh,p[0]/2,p[5]/2)
  copied=true
  enabled.value=1
}

export function throughGlass(mat,kind){
  if(kind==='amber')return
  const liquid=kind==='liquid'
  const tube=kind==='tube'
  const setup=mat.onBeforeCompile
  mat.onBeforeRender=capture
  mat.onBeforeCompile=shader=>{
    setup(shader)
    shader.uniforms.nearGlass=texture
    shader.uniforms.glassRegion=region
    shader.uniforms.glassShape=screen
    shader.uniforms.glassActive=enabled
    // Captured pixels and this pass share the same target colour space.
    // Combine after the renderer's colour conversion so an undisturbed
    // part of the window cannot acquire a second exposure or tone map.
    shader.fragmentShader=`
      uniform highp sampler2D nearGlass;
      uniform vec4 glassShape;
      uniform vec2 glassRegion;
      uniform float glassActive;
    `+shader.fragmentShader.replace('#include <colorspace_fragment>',`
      #include <colorspace_fragment>
      if(glassActive>.5&&vViewPosition.z<2.5){
        vec2 st=gl_FragCoord.xy*glassShape.xy;
        vec3 eyeRay=-normalize(vViewPosition);
        vec3 front=faceforward(normal,eyeRay,normal);
        vec3 bend=refract(eyeRay,front,${liquid?'0.751':'0.681'});
        float skew=1.-abs(dot(eyeRay,front));
        float thickness=${liquid?'0.044':tube?'tubeOptics.x':'0.0032+0.006*skew*skew'};
        vec3 path=bend*(thickness/max(.45,-dot(front,bend)));
        vec2 shift=glassShape.zw*(path.xy-vViewPosition.xy/vViewPosition.z*path.z)/max(.09,vViewPosition.z-path.z);
        vec2 at=st+clamp(shift,vec2(-.15),vec2(.15));
        vec2 border=min(at,1.-at);
        float mask=smoothstep(.0,.015,min(border.x,border.y))*(1.-smoothstep(1.34,2.50,vViewPosition.z));
        vec3 background=texture2D(nearGlass,clamp(at,vec2(0.),vec2(1.))*glassRegion).rgb${tube?'*tubeOptics.z':''};
        float gain=mask*${liquid?'0.69':tube?'tubeOptics.y':'(0.06+0.40*smoothstep(.15,.83,skew))'}*(1.-gl_FragColor.a);
        float a=gl_FragColor.a+gain;
        gl_FragColor=vec4((gl_FragColor.rgb*gl_FragColor.a+background*gain)/max(.001,a),a);
      }
    `)
  }
}
