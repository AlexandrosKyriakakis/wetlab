import * as T from 'three'

// A contact pass for isolated geometry. No floor from the walkthrough is
// present here, and ink, glass and annotation lines are not occluders.
// Recover view-space positions from the actual perspective or orthographic
// projection. A horizon estimate along eight spokes limits dark corners
// to the scale of the visible object, from a keyboard key to a whole room.
export function studioShade(){
  const viewport=new T.Vector2(),pixel=new T.Vector2(),inv=new T.Matrix4()
  const depth=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),minFilter:T.NearestFilter,magFilter:T.NearestFilter
  })
  const contact=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const depthOnly=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  const camera=new T.Camera()
  const tri=new T.BufferGeometry()
  tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const pass=new T.Scene()
  const radius={value:32},strength={value:0}
  const material=new T.ShaderMaterial({
    uniforms:{zMap:{value:depth.depthTexture},toView:{value:inv},stepUV:{value:pixel},radius},
    toneMapped:false,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      void main(){
        gl_Position=vec4(position.xy,0.,1.);
        st=position.xy*.5+.5;
      }
    `,
    fragmentShader:`
      varying vec2 st;
      uniform highp sampler2D zMap;
      uniform vec2 stepUV;
      uniform float radius;
      uniform mat4 toView;
      vec3 pointAt(vec2 uv){
        float z=texture2D(zMap,uv).r;
        vec4 v=toView*vec4(uv*2.-1.,z*2.-1.,1.);
        return v.xyz/v.w;
      }
      vec3 jump(vec2 shift,vec3 p){
        vec3 a=pointAt(st+shift)-p;
        vec3 b=p-pointAt(st-shift);
        return (abs(a.z)<abs(b.z))?a:b;
      }
      void main(){
        if(texture2D(zMap,st).r>.999999){gl_FragColor=vec4(0.);return;}
        vec3 p=pointAt(st);
        vec3 dx=jump(vec2(stepUV.x,0.),p),dy=jump(vec2(0.,stepUV.y),p);
        vec3 n=cross(dx,dy);
        n*=inversesqrt(max(1.e-32,dot(n,n)));
        float span=max(.0000001,radius*max(abs(dx.x),abs(dy.y)));
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float angle=.7853982*noise;
        vec2 dir=vec2(cos(angle),sin(angle));
        float total=0.;
        for(int i=0;i<8;i++){
          float horizon=0.;
          for(int k=0;k<6;k++){
            float r=(float(k)+.4+.42*fract(noise*3.47))/6.;
            vec2 uv=st+round(dir*(1.+radius*r*r))*stepUV;
            vec3 delta=pointAt(uv)-p;
            float d=length(delta);
            float elevation=dot(n,delta)/max(d,.0000001);
            float weight=1.-smoothstep(.15,1.35,d/span);
            horizon=max(horizon,(elevation-.067)*weight);
          }
          total+=horizon;
          dir=vec2(dir.x-dir.y,dir.x+dir.y)*.70710678;
        }
        // Depth in the two remaining channels guides a small bilateral filter.
        float z=clamp(log2(-p.z)*.04+.60,0.,1.)*255.;
        gl_FragColor=vec4(total*.125,floor(z)/255.,fract(z),1.);
      }
    `
  })
  const quad=new T.Mesh(tri,material)
  quad.frustumCulled=false
  pass.add(quad)
  const hidden=[]
  function prepare(renderer,scene,view){
    const target=renderer.getRenderTarget()
    const {background,environment,overrideMaterial}=scene
    renderer.getDrawingBufferSize(viewport)
    const scale=Math.min(1,1850/Math.max(viewport.x,viewport.y))
    const w=Math.max(2,Math.round(viewport.x*scale)),h=Math.max(2,Math.round(viewport.y*scale))
    pixel.set(1/w,1/h)
    radius.value=Math.min(78,Math.max(14,.058*Math.min(w,h)))
    depth.setSize(w,h)
    contact.setSize(w,h)
    inv.copy(view.projectionMatrixInverse)
    scene.traverseVisible(o=>{
      if(!o.isMesh&&!o.isLine)return
      const m=o.material
      if(o.isLine||m.transparent||m.depthWrite===false||m.alphaTest>0){
        o.visible=false
        hidden.push(o)
      }
    })
    try{
      scene.overrideMaterial=depthOnly
      scene.background=scene.environment=null
      renderer.setRenderTarget(depth)
      renderer.render(scene,view)
      renderer.setRenderTarget(contact)
      renderer.render(pass,camera)
    }finally{
      renderer.setRenderTarget(target)
      scene.overrideMaterial=overrideMaterial
      scene.background=background
      scene.environment=environment
      for(const obj of hidden)obj.visible=true
      hidden.length=0
    }
  }
  function apply(m,source){
    if(source.transparent||!source.depthWrite)return
    const compile=source.onBeforeCompile,code=source.customProgramCacheKey()
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      shader.uniforms.contactBuffer={value:contact.texture}
      shader.uniforms.contactSize={value:viewport}
      shader.uniforms.contactPixel={value:pixel}
      shader.uniforms.contactWeight=strength
      shader.fragmentShader=`
        uniform sampler2D contactBuffer;
        uniform vec2 contactSize,contactPixel;
        uniform float contactWeight;
        float contactAmount(vec2 st,float z){
          float sum=0.,count=0.;
          for(int j=-1;j<=1;j++){
            for(int i=-1;i<=1;i++){
              vec4 sample4=texture2D(contactBuffer,st+vec2(float(i),float(j))*contactPixel);
              float dz=abs((sample4.g+sample4.b/255.)-z);
              float w=sample4.a/(1.+dz*940.);
              sum+=w*sample4.r;
              count+=w;
            }
          }
          return min(.64,sum/max(count,.002)*1.12)*contactWeight;
        }
      `+shader.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        if(contactWeight>0.){
          float z=clamp(log2(max(1.e-7,vViewPosition.z))*.04+.60,0.,1.);
          float shade=contactAmount(gl_FragCoord.xy/contactSize,z);
          reflectedLight.indirectDiffuse*=1.-shade;
          reflectedLight.indirectSpecular*=1.-shade*.78;
          reflectedLight.directDiffuse*=1.-shade*.61;
          reflectedLight.directSpecular*=1.-shade*.44;
        }
      `)
    }
    m.customProgramCacheKey=()=>code+':study-contact'
  }
  function render(renderer,scene,view){
    prepare(renderer,scene,view)
    strength.value=1
    try{renderer.render(scene,view)}
    finally{strength.value=0}
  }
  function dispose(){
    material.dispose()
    depthOnly.dispose()
    tri.dispose()
    depth.dispose()
    contact.dispose()
  }
  return {apply,render,dispose}
}
