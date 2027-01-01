import * as T from 'three'

// Static near-field visibility for fixed, flat room surfaces. Receiver bounds
// are matched to the live meshes. Missing or edited geometry stays unmodified.
// This function is also run in the offline geometry capture.
export function receivers(scene){
  const offline=!scene
  if(offline)scene=window.lab.scene
  scene.updateMatrixWorld(true)
  const surfaces=[]
  const round=x=>Math.round(x*1e5)/1e5
  scene.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.material?.isMeshStandardMaterial)return
    const name=mesh.name
    const side=({'West wall':1,'East wall':-1,'Entrance return':-1})[name]||0
    const floor=name.startsWith('Continuous floor')
    const bench=['Double-sided island','West instruments bench','Window bench','East instruments bench','Freestanding camera table','Observation desk','Slotted shelf standards','Island service spine'].includes(mesh.parent?.name)
    if(!floor&&!bench&&!side)return
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    const {min:a,max:b}=g.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
    const w=b.x-a.x,d=b.z-a.z,h=b.y-a.y
    if(!floor&&!side&&(Math.abs(h-.003)>.0001||w*d<.18||b.y<.74))return
    const rect=(side?[side>0?b.x:a.x,a.y,a.z,0,h,d]:[a.x,b.y,a.z,w,0,d]).map(round)
    const pitch=floor?.004:side?.0035:.0018
    const id=side+':'+rect.join(',')
    const item={id,side,rect,width:Math.ceil((side?h:w)/pitch),height:Math.ceil(d/pitch)}
    if(!offline)item.mesh=mesh
    surfaces.push(item)
  })
  return surfaces
}

async function atlas(file,expected,channels){
  if(!('DecompressionStream' in globalThis))return
  const r=await fetch('/lighting/'+file+'.bin.gz')
  if(!r.ok)return
  const buf=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [signature,length]=new Uint32Array(buf,0,2)
  if(signature!==expected||length>buf.byteLength-8)throw Error('Incorrect light image header')
  const rows=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,length)))
  const maps=new Map()
  let cursor=8+length
  for(const {id,width,height} of rows){
    maps.set(id,{width,height,data:new Uint8Array(buf,cursor,width*height*channels)})
    cursor+=width*height*channels
  }
  if(cursor!==buf.byteLength)throw Error('Unexpected image bytes')
  return maps
}

export const occlusionMaps=()=>atlas('contact',0x31434f4d,1)
export const surfaceMaps=()=>atlas('surfaces',0x314c464d,4)

// Contact images are projected in room coordinates. Object inspection has
// its own coordinate system with the surrounding objects removed.
const unshaded=new WeakMap()
// Low probes include the underside of the bench and the seat above
// the footrest. Use the original finish in the separate object viewer.
export function lowMirrors(scene,probes){
  const copies=new Map()
  const p=new T.Vector3()
  scene.traverse(root=>{
    if(root.userData.exhibitId!=='stool'||root.parent?.userData.exhibitId==='stool')return
    root.getWorldPosition(p)
    const texture=probes[p.x<0?0:1]
    if(!texture)return
    texture.mapping=T.EquirectangularReflectionMapping
    root.traverse(o=>{
      const m=o.material
      if(!o.isMesh||m?.metalness<.88||!m?.isMeshStandardMaterial||m.defines?.MONETA_FLOOR_MIRROR)return
      const key=m.uuid+'-'+texture.uuid
      if(!copies.has(key)){
        const copy=m.clone()
        copy.envMap=texture
        copy.envMapIntensity=.61
        copy.defines={...copy.defines,MONETA_FLOOR_MIRROR:1}
        copies.set(key,copy)
        unshaded.set(copy,m)
      }
      o.material=copies.get(key)
    })
  })
  return copies.size
}
export function outsideRoom(material){
  return unshaded.get(material)||material
}

export function applyVisibility(scene,maps,strength=.88,surfaces=null){
  if(!maps?.size)return 0
  let count=0
  for(const {id,side,rect,mesh} of receivers(scene)){
    const row=maps.get(id)
    if(!row)continue
    const {data,width,height}=row
    const texture=new T.DataTexture(data,width,height,T.RedFormat)
    texture.name='Architectural contact'
    texture.anisotropy=4
    texture.magFilter=T.LinearFilter
    texture.minFilter=T.LinearMipmapLinearFilter
    texture.generateMipmaps=true
    texture.unpackAlignment=1
    texture.needsUpdate=true
    // Add this last so the base material and its GLB parameters are intact.
    const field=surfaces?.get(id)
    let light
    if(field){
      light=new T.DataTexture(field.data,field.width,field.height,T.RGBAFormat)
      light.name='Reflected daylight on room surfaces'
      light.anisotropy=4
      light.magFilter=T.LinearFilter
      light.minFilter=T.LinearMipmapLinearFilter
      light.generateMipmaps=true
      light.needsUpdate=true
    }
    const m=mesh.material.clone()
    const compile=mesh.material.onBeforeCompile
    const code=mesh.material.customProgramCacheKey()
    const st=side?new T.Vector4(rect[1],rect[2],rect[4],rect[5]):new T.Vector4(rect[0],rect[2],rect[3],rect[5])
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      if(light){
        shader.uniforms.roomIncident={value:light}
        shader.fragmentShader='uniform sampler2D roomIncident;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>',`
          float fieldMix=0.;
          #if NUM_LIGHT_PROBE_GRIDS > 0
            // Reconstruct the plane ordinates in metres. Preserve the
            // volume field on vertical edges of a horizontal receiver.
            vec3 atPoint=cameraPosition-(vec4(vViewPosition,0.0)*viewMatrix).xyz;
            vec2 atUv=(mix(atPoint.yz,atPoint.xz,contactNormal.y)-contactRect.xy)/contactRect.zw;
            vec3 facing=(vec4(normal,0.0)*viewMatrix).xyz;
            float day=probesIntensity[0];
            float dim=0.;
            #if NUM_LIGHT_PROBE_GRIDS > 1
              dim=probesIntensity[1];
            #endif
            float up=day/max(.01,day+dim);
            vec4 F=texture2D(roomIncident,atUv);
            F*=F*vec4(7.4740,4.7123,2.1201,2.1217);
            vec3 upper=vec3(1.018,1.,.959)*F.x+vec3(1.03,1.,.94)*F.z;
            vec3 north=vec3(.86,1.,1.185)*F.y+vec3(.964,1.,1.04)*F.w;
            vec3 lit=(upper+north*(.33+.67*up))*(day+dim);
            lit+=vec3(1.,1.,0.8636)*0.1836;
            vec2 setA=contactNormal.y>.5?(atPoint.y<.22?vec2(0.7986,0.9884):vec2(0.4840,1.067)):vec2(0.605,1.139);
            lit*=setA.y;
            fieldMix=setA.x*smoothstep(.55,.91,dot(facing,contactNormal))*mix(.53,1.,up);
            irradiance=mix(irradiance,lit,fieldMix);
          #endif
          #include <lights_fragment_end>
        `)
      }
      shader.uniforms.contactTexture={value:texture}
      shader.uniforms.contactRect={value:st}
      shader.uniforms.contactNormal={value:new T.Vector3(side,side?0:1,0)}
      shader.uniforms.contactStrength={value:strength}
      shader.fragmentShader=`
        uniform sampler2D contactTexture;
        uniform vec4 contactRect;
        uniform vec3 contactNormal;
        uniform float contactStrength;
      `+shader.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        vec3 contactPoint=cameraPosition-(vec4(vViewPosition,0.0)*viewMatrix).xyz;
        vec2 contactUv=(mix(contactPoint.yz,contactPoint.xz,contactNormal.y)-contactRect.xy)/contactRect.zw;
        vec3 contactN=(vec4(normal,0.0)*viewMatrix).xyz;
        float contactAmount=texture2D(contactTexture,contactUv).r*contactStrength*smoothstep(.15,.80,dot(contactN,contactNormal));
        reflectedLight.indirectDiffuse*=1.0-contactAmount${light?'*(1.-0.9946*fieldMix)':''};
        reflectedLight.directDiffuse*=1.0-contactAmount*.78;
        reflectedLight.indirectSpecular*=1.0-contactAmount*.69;
        reflectedLight.directSpecular*=1.0-contactAmount*.45;
      `)
    }
    m.customProgramCacheKey=()=>code+(light?':surface-1':':contact-1')
    unshaded.set(m,mesh.material)
    mesh.material=m
    count++
  }
  return count
}
