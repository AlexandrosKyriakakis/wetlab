import * as T from 'three'
import {projection} from './drawing-model.js'

// Geometry buffer for visible-line illustrations. The first two channels
// store the surface normal, the third the paper tone and the last the type
// of surface. The depth texture is sampled without colour conversion.
const vertex=`
  varying vec2 st;
  varying vec3 vn;
  void main(){
    st=uv;
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    #ifdef USE_INSTANCING
      mat3 a=mat3(instanceMatrix);
      n/=max(vec3(.0000001),vec3(dot(a[0],a[0]),dot(a[1],a[1]),dot(a[2],a[2])));
      n=a*n;
      p=instanceMatrix*p;
    #endif
    vn=normalMatrix*n;
    gl_Position=projectionMatrix*modelViewMatrix*p;
  }
`
const encode=`
  varying vec2 st;
  varying vec3 vn;
  uniform sampler2D decal;
  uniform float albedo,cutoff;
  void main(){
    vec3 n=normalize(vn);
    if(!gl_FrontFacing)n=-n;
    n/=max(1.e-5,abs(n.x)+abs(n.y)+abs(n.z));
    float tone=albedo;
    float flag=.5;
    #ifdef PRINT
      vec4 c=texture2D(decal,st);
      if(c.a<cutoff)discard;
      tone*=sqrt(dot(c.rgb,vec3(.2126,.7152,.0722)));
      flag=1.;
    #endif
    gl_FragColor=vec4(.5*n.xy+.5,tone,flag);
  }
`
const ink=`
  varying vec2 st;
  uniform sampler2D plate,shell,windowPane;
  uniform highp sampler2D mainDepth,shellDepth,paneDepth;
  uniform vec2 pitch;
  uniform float span;
  uniform bool hasShell,hasPane;
  vec3 normalAt(vec4 s){
    vec2 d=s.xy*2.-1.;
    return normalize(vec3(d,max(0.,1.-abs(d.x)-abs(d.y))));
  }
  float pen(sampler2D image,highp sampler2D depth,vec4 center,vec3 n,float z,vec2 direction){
    vec2 uv=st+pitch*direction;
    vec4 other=texture2D(image,uv);
    if(other.a<.1)return 1.;
    vec3 m=normalAt(other);
    float d=(texture2D(depth,uv).r-z)*span;
    float crease=1.-clamp(dot(n,m),0.,1.);
    float step=max(abs(d*n.z-dot(n.xy,direction)),abs(d*m.z-dot(m.xy,direction)));
    float seam=smoothstep(.22,1.3,step);
    float curve=smoothstep(.023,.16,crease);
    float base=.59*smoothstep(.08,.51,abs(center.b-other.b));
    return max(base,max(seam*.91,curve*.82));
  }
  float linework(sampler2D image,highp sampler2D depth,vec4 pixel,float z){
    vec3 n=normalAt(pixel);
    float r=pen(image,depth,pixel,n,z,vec2(1.,0.));
    float l=pen(image,depth,pixel,n,z,vec2(-1.,0.));
    float t=pen(image,depth,pixel,n,z,vec2(0.,1.));
    float b=pen(image,depth,pixel,n,z,vec2(0.,-1.));
    return min(1.,max(max(l,r),max(t,b))*.74+(r+l+b+t)*.16);
  }
  void main(){
    vec4 s=texture2D(plate,st);
    float z=texture2D(mainDepth,st).r;
    vec4 g=hasShell?texture2D(shell,st):vec4(0.);
    float h=hasShell?texture2D(shellDepth,st).r:1.;
    bool outside=g.a>.05&&h<=z+.000008;
    vec4 windowSurface=hasPane?texture2D(windowPane,st):vec4(0.);
    float paneZ=hasPane?texture2D(paneDepth,st).r:1.;
    bool glazed=windowSurface.a>.05&&paneZ<=min(z,h)+.000008;
    if(s.a<.1&&!outside&&!glazed){gl_FragColor=vec4(0.);return;}
    vec3 ink=vec3(.065,.175,.219);
    vec3 paper=vec3(.965,.978,.966);
    vec3 steel=vec3(.36,.525,.587);
    vec3 color=paper;
    if(s.a>.1){
      float edge=linework(plate,mainDepth,s,z);
      vec3 n=normalAt(s);
      float diffuse=.5+.5*dot(n,normalize(vec3(-.69,.99,.51)));
      float v=.21+.44*diffuse+.30*s.b;
      float farLip=1.-smoothstep(.0,.11,n.z);
      color=mix(steel,paper,v);
      if(s.a>.8)color=mix(ink,paper,.1+.9*s.b);
      color=mix(color,ink,max(.45*farLip,edge));
    }
    if(outside){
      float outline=linework(shell,shellDepth,g,h);
      vec3 n=normalAt(g);
      vec3 cyan=vec3(.10,.51,.57);
      color=mix(color,cyan,.07+.22*pow(1.-n.z,2.));
      color=mix(color,ink,.88*outline);
    }
    if(glazed){
      float seal=linework(windowPane,paneDepth,windowSurface,paneZ);
      color=mix(color,vec3(.39,.73,.77),.08);
      color=mix(color,ink,.84*seal);
    }
    gl_FragColor=vec4(color,1.);
  }
`

export function drawingRender(renderer,model){
  const cards=new Map()
  function map(paint){
    if(cards.has(paint))return cards.get(paint)
    const {color:c,map:print}=paint
    const tone=c?Math.min(1,Math.sqrt(c.r*.2126+c.g*.7152+c.b*.0722)):1
    const clear=!print&&(paint.transparent||paint.transmission>.1)&&paint.opacity<.85
    // Keep glass vessels behind cabinet doors visible in projection.
    const pane=clear&&/^(cabinet-glass|px-glass|room-glazing)/.test(paint.customProgramCacheKey?.())
    const layer=pane?2:clear?1:0
    const material=new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:encode,side:T.DoubleSide,
      defines:print?{PRINT:1}:{},
      toneMapped:false,
      uniforms:{decal:{value:print||null},albedo:{value:tone},cutoff:{value:Math.max(paint.alphaTest||0,.25)}}
    })
    material.polygonOffset=paint.polygonOffset
    material.polygonOffsetFactor=paint.polygonOffsetFactor
    material.polygonOffsetUnits=paint.polygonOffsetUnits
    const info={material,layer}
    cards.set(paint,info)
    return info
  }
  let hasShell=false,hasPane=false
  for(const entry of model.entries){
    const multi=Array.isArray(entry.material)
    const values=multi?entry.material.map(map):[map(entry.material)]
    entry.shell=Math.min(...values.map(m=>m.layer))
    if(entry.shell===1)hasShell=true
    if(entry.shell===2)hasPane=true
    entry.object.material=multi?values.map(m=>m.material):values[0].material
  }
  function target(){
    const t=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1),minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    t.depthTexture.minFilter=t.depthTexture.magFilter=T.NearestFilter
    return t
  }
  const main=target(),glass=target(),pane=target()
  const finished=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const quad=new T.BufferGeometry()
  quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const uniforms={
    plate:{value:main.texture},mainDepth:{value:main.depthTexture},
    windowPane:{value:pane.texture},paneDepth:{value:pane.depthTexture},hasPane:{value:hasPane},
    shell:{value:glass.texture},shellDepth:{value:glass.depthTexture},
    pitch:{value:new T.Vector2()},span:{value:1},hasShell:{value:hasShell}
  }
  const pigment=new T.ShaderMaterial({
    vertexShader:`
      varying vec2 st;
      void main(){
        gl_Position=vec4(position.xy,0.,1.);
        st=position.xy*vec2(.5,-.5)+.5;
      }
    `,fragmentShader:ink,uniforms,toneMapped:false,depthTest:false,depthWrite:false
  })
  const image=new T.Mesh(quad,pigment),screen=new T.Scene(),eye=new T.Camera()
  image.frustumCulled=false
  screen.add(image)
  function render(view,length=1440,orientation){
    const result=projection(model,view,length,orientation)
    const {w,h,camera,depthPixels}=result
    const old=renderer.getRenderTarget(),clear=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
    const oldScissor=renderer.getScissorTest()
    const bytes=new Uint8Array(w*h*4)
    try{
      renderer.setScissorTest(false)
      renderer.setClearColor(0,0)
      function layer(target,transparent){
        for(const row of model.entries)row.object.visible=row.shell===transparent
        target.setSize(w,h)
        renderer.setRenderTarget(target)
        renderer.render(model.scene,camera)
      }
      layer(main,0)
      if(hasShell)layer(glass,1)
      if(hasPane)layer(pane,2)
      finished.setSize(w,h)
      uniforms.pitch.value.set(1/w,1/h)
      uniforms.span.value=depthPixels
      renderer.setRenderTarget(finished)
      renderer.render(screen,eye)
      renderer.readRenderTargetPixels(finished,0,0,w,h,bytes)
    }finally{
      renderer.setRenderTarget(old)
      renderer.setClearColor(clear,alpha)
      renderer.setScissorTest(oldScissor)
      for(const row of model.entries)row.object.visible=true
    }
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer),w,h),0,0)
    return {...result,canvas}
  }
  function dispose(){
    main.dispose()
    glass.dispose()
    pane.dispose()
    finished.dispose()
    for(const {material} of cards.values())material.dispose()
    quad.dispose()
    pigment.dispose()
    model.dispose()
  }
  return {render,dispose}
}
