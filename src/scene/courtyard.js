import * as T from 'three'

// Poly Haven's overcast courtyard is a visual analogue. A finite projection
// shell lets the scenery move against the window frames as the eye moves.
// Its radius and orientation are estimates, not site measurements.
export async function courtyard(renderer){
  if(!('DecompressionStream' in globalThis)||renderer.capabilities.maxTextureSize<4096)return null
  const r=await fetch('/lighting/courtyard.rgb.gz')
  if(!r.ok)return null
  const stream=r.body.pipeThrough(new DecompressionStream('gzip'))
  const buf=await new Response(stream).arrayBuffer()
  const [signature,w,h,low,hi,resolution]=new Int32Array(buf,0,6)
  if(signature!==0x31445259||w*h*4+24!==buf.byteLength)throw new Error('Bad background texture')
  const map=new T.DataTexture(new Uint8Array(buf,24),w,h)
  map.name='Quadrangle Cloudy · daylight hemisphere'
  map.format=T.RGBAFormat
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  const mat=new T.ShaderMaterial({
    uniforms:{radiance:{value:map},gain:{value:11.4}},
    side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      varying vec2 uvDay;
      void main(){
        uvDay=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D radiance;
      uniform float gain;
      varying vec2 uvDay;
      void main(){
        // Expose the distant scene by +1.0 EV. A fractional mip bias softens
        // the foliage without filtering the sash, slats or room surfaces.
        vec3 encoded=texture2D(radiance,uvDay,0.04).rgb;
        vec3 sun=(exp2(10.0*encoded)-1.0)*(.015625*gain);
        sun*=exp2(1.0);
        float grey=dot(sun,vec3(.2126,.7152,.0722));
        sun=max(vec3(0.),mix(vec3(grey),sun,1.37));
        // Compress only bright outdoor highlights, preserving channel ratios.
        float peak=max(sun.r,max(sun.g,sun.b));
        float hot=max(peak-1.2,0.);
        sun*=1.-hot*hot/(max(peak,1.)*(hot+14.0));
        gl_FragColor=vec4(sun,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const g=new T.PlaneGeometry(1,1,152,100)
  const {position,uv}=g.attributes
  const radius=18
  for(let i=0;i<position.count;i++){
    const bearing=(uv.getX(i)-.5)*Math.PI
    const latitude=(low+(hi-low)*uv.getY(i))*2*Math.PI/resolution
    const z=radius*Math.cos(latitude)
    position.setXYZ(i,z*Math.sin(bearing),radius*Math.sin(latitude),-z*Math.cos(bearing))
  }
  g.computeBoundingSphere()
  const shell=new T.Mesh(g,mat)
  shell.position.set(.03,1.63,-4.43)
  shell.name='Courtyard beyond the windows'
  shell.userData.noExport=true
  shell.raycast=()=>{}
  shell.renderOrder=10
  return shell
}
