import {ShaderChunk} from 'three'

// Parallax correction for the interior reflection probe. Trace each reflected
// direction to a room-sized box and look up that point from the capture pose.
// The roughest reflections fade back to the full spherical convolution.
// openLight is the baked irradiance at the capture pose, at room strength.
export function roomReflections(openLight) {
  const marker='reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );'
  const source=ShaderChunk.envmap_physical_pars_fragment
  if(!source.includes(marker)||source.includes('suiteProbe'))return
  ShaderChunk.envmap_physical_pars_fragment=`
    // Approximate the fraction of a glossy reflection lobe on each real
    // ceiling panel. Ported from the Claude Opus 5.6 lighting study.
    float monetaDay=1.;
    float paneBand(float x,float halfWidth,float b){
      vec2 edge=vec2(x+halfWidth,x-halfWidth);
      edge*=inversesqrt(edge*edge+b*b);
      return .5*(edge.x-edge.y);
    }
    float panelBand(float x,float b){
      vec2 edge=vec2(x+.2745,x-.2745);
      edge*=inversesqrt(edge*edge+b*b);
      return .5*(edge.x-edge.y);
    }
  `+source.replace(marker,marker+`
    float fixtureReturn=0.,paneReturn=0.;
    #if defined( STANDARD ) && !defined( MONETA_OBJECT_VIEW ) && !defined( MONETA_FLOOR_MIRROR )
      const vec3 suiteProbe=vec3(.03,1.56,.36);
      const vec3 innerMin=vec3(-2.906,-.005,-4.094);
      const vec3 innerMax=vec3(2.927,2.857,4.302);
      vec3 roomPos=clamp(cameraPosition-(vec4(vViewPosition,0.0)*viewMatrix).xyz,innerMin+.002,innerMax-.002);
      vec3 face=mix(innerMin,innerMax,step(vec3(0.),reflectVec));
      vec3 t=abs(face-roomPos)/max(abs(reflectVec),vec3(.00001));
      vec3 hit=roomPos+min(min(t.x,t.y),t.z)*reflectVec;
      // Integrate the support of the two openings over the reflection cone.
      // Project its major and minor axes onto the plane of the glazing.
      if(reflectVec.z<-.075 && roughness<.8 && roomPos.z> -4.09){
        float reach=(-4.445-roomPos.z)/reflectVec.z;
        vec2 q=roomPos.xy+reflectVec.xy*reach;
        float spread=1.68*roughness*roughness+.003;
        float faceOn=clamp(dot(viewDir,normal),.04,1.);
        vec3 n=transformDirectionByInverseViewMatrix(normal,viewMatrix);
        vec3 major=normalize(n-reflectVec*dot(n,reflectVec)+vec3(.0001));
        vec3 minor=cross(reflectVec,major)*faceOn;
        vec2 a=major.xy-reflectVec.xy*(major.z/reflectVec.z);
        vec2 b=minor.xy-reflectVec.xy*(minor.z/reflectVec.z);
        vec2 r=min(vec2(9.),vec2(.006)+spread*reach*sqrt(a*a+b*b));
        float u=paneBand(q.x+.3922,.8127,r.x)+paneBand(q.x-1.7118,.8149,r.x);
        float v=paneBand(q.y-1.812,.6765,r.y);
        paneReturn=u*v*mix(.13,1.,monetaDay)*(1.-smoothstep(.61,.80,roughness))*smoothstep(.075,.31,-reflectVec.z)*mix(1.,1.65,smoothstep(.47,.58,roughness));
      }
      if(reflectVec.y>.04 && roughness<.54 && roomPos.y<2.82){
        float reach=(2.846-roomPos.y)/reflectVec.y;
        vec2 q=roomPos.xz+reflectVec.xz*reach;
        float spread=1.88*roughness*roughness+.003;
        float faceOn=clamp(dot(viewDir,normal),.04,1.);
        vec3 n=transformDirectionByInverseViewMatrix(normal,viewMatrix);
        vec3 major=normalize(n-reflectVec*dot(n,reflectVec)+vec3(.0001));
        vec3 minor=cross(reflectVec,major)*faceOn;
        // Intersect the lobe axes with the ceiling. At grazing angles a
        // diffuse reflection of a ceiling panel stretches along the floor.
        vec2 a=major.xz-reflectVec.xz*(major.y/reflectVec.y);
        vec2 b=minor.xz-reflectVec.xz*(minor.y/reflectVec.y);
        vec2 radius=min(vec2(5.),vec2(.007)+spread*reach*sqrt(a*a+b*b));
        bool endRow=q.y>2.50;
        float u=panelBand(q.x+2.4,radius.x)+panelBand(q.x+(endRow?.6:0.),radius.x)+panelBand(q.x-(endRow?1.8:2.4),radius.x);
        float v=panelBand(q.y+3.196,radius.y)+panelBand(q.y+.796,radius.y)+panelBand(q.y-1.604,radius.y)+panelBand(q.y-3.404,radius.y);
        float over=1.-smoothstep(.38,.54,roughness);
        fixtureReturn=u*v*over*mix(.72,1.,smoothstep(.15,.83,roomPos.y));
      }
      reflectVec=normalize(mix(normalize(hit-suiteProbe),reflectVec,smoothstep(.22,.82,roughness)));
    #endif
  `).replace('return envMapColor.rgb * envMapIntensity;','return (envMapColor.rgb + vec3(5.1,5.02,4.78)*fixtureReturn + vec3(4.1,4.85,6.4)*paneReturn) * envMapIntensity;')
   .replace('return PI * envMapColor.rgb * envMapIntensity;',`
     #ifdef MONETA_OBJECT_VIEW
       return PI * envMapColor.rgb * envMapIntensity;
     #else
       // The light field carries the diffuse room. This is only its floor.
       return PI * envMapColor.rgb * envMapIntensity * .07;
     #endif
   `)
  // The room field stores the open and shaded exposures separately.
  // Follow the same interpolated weights for the two glossy window lobes.
  ShaderChunk.lights_fragment_maps=`
    #if defined( STANDARD ) && defined( USE_ENVMAP ) && NUM_LIGHT_PROBE_GRIDS > 1 && !defined( MONETA_OBJECT_VIEW )
      monetaDay=probesIntensity[0]/max(.01,probesIntensity[0]+probesIntensity[1]);
    #endif
  `+ShaderChunk.lights_fragment_maps
  // Opacity describes what a clear sheet absorbs. Its surface still returns
  // the whole Fresnel reflection, so restore the part that opacity removed.
  // Skip artwork, satin plastics, fully hidden parts and liquid inside glass.
  if(ShaderChunk.opaque_fragment)ShaderChunk.opaque_fragment+=`
    #if defined( STANDARD ) && !defined( OPAQUE ) && !defined( USE_MAP ) && !defined( MONETA_LIQUID ) && !defined( MONETA_OBJECT_VIEW )
    {
      float unseen=(1.-gl_FragColor.a)*smoothstep(0.,.03,gl_FragColor.a)*(1.-smoothstep(.12,.34,roughnessFactor));
      vec3 surface=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*unseen;
      float cover=min(1.-gl_FragColor.a,max(surface.r,max(surface.g,surface.b)));
      gl_FragColor=vec4((gl_FragColor.rgb*gl_FragColor.a+surface)/max(.001,gl_FragColor.a+cover),gl_FragColor.a+cover);
    }
    #endif
  `
  const end=ShaderChunk.lights_fragment_end
  if(!/RE_IndirectDiffuse\(\s*irradiance\b/.test(end)||!/RE_IndirectSpecular\(\s*radiance,\s*clearcoatRadiance\b/.test(end)){
    console.warn('Room light balance skipped: unexpected Three.js light chunk')
    return
  }
  // One central probe would shine through benches and cabinets. The light
  // field knows how much of the room reaches each surface, so scale the
  // reflection by local irradiance over irradiance at the capture pose.
  const visible=openLight>.05?`
      float roomShare=min(1.,.08+1.08*dot(irradiance,vec3(.2126,.7152,.0722))/${openLight.toFixed(4)});
      radiance*=roomShare;
      clearcoatRadiance*=roomShare;`:''
  ShaderChunk.lights_fragment_end=`
    #if defined( STANDARD ) && defined( USE_ENVMAP ) && !defined( MONETA_OBJECT_VIEW )
    {
      // Foliage outside tints the baked field. Return whites to neutral.
      irradiance*=vec3(1.02,.99,1.005);${visible}
      // Panels and windows are already reflected at their true place and
      // size. A full highlight from the key would show the ceiling twice.
      reflectedLight.directSpecular*=.37;
    }
    #endif
  `+end
}
