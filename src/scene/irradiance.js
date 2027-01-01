import * as T from 'three'
import {LightProbeGridWebGL} from 'three/addons/lighting/LightProbeGridWebGL.js'

// The scene uses the same lookup on every screen. Values depend on the meter
// position and surface normal, so they stay fixed when the visitor turns.
async function atlas(id){
  const response=await fetch('/lighting/'+id+'.sh.gz')
  if(!response.ok)return null
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
  const buf=await new Response(stream).arrayBuffer()
  const [signature,nx,ny,nz]=new Int32Array(buf,0,4)
  const size=nx*ny*(nz+2)*7*4
  if(signature!==0x3148534d||size*2!==buf.byteLength-16)throw Error('Incorrect light atlas')
  const data=new Uint16Array(buf,16)
  const texture=new T.Data3DTexture(data,nx,ny,7*(nz+2))
  texture.type=T.HalfFloatType
  texture.format=T.RGBAFormat
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.generateMipmaps=false
  texture.needsUpdate=true
  texture.name='Suite 6 · offline light field'
  const probe=new LightProbeGridWebGL(6,3,8.7,nx,ny,nz)
  probe.name='Soft indirect light · '+id
  probe.texture=texture
  probe.position.set(0,1.4,.15)
  probe.updateBoundingBox()
  // Irradiance averaged over every facing at (.03,1.56,.36), where the
  // reflection probe was captured. This is the constant harmonic, the first
  // packed term, behind one slice of padding. Reflections scale against it.
  const cell=4*(Math.round(.505*(nx-1))+nx*(Math.round(.5533*(ny-1))+ny*(1+Math.round(.5241*(nz-1)))))
  const [r,g,b]=[0,1,2].map(i=>T.DataUtils.fromHalfFloat(data[cell+i]))
  probe.userData.openLight=.886227*(.2126*r+.7152*g+.0722*b)
  return probe
}

// Both grids cover exactly the same world-space box. The default r188 shader
// selects the last matching grid. Weight both states only while the blind
// moves, skipping all texture fetches for the state at zero weight.
export async function indirectLight(renderer){
  if(!('DecompressionStream' in globalThis))return null
  const gl=renderer.getContext()
  if(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)<623)return null
  const select='if ( probeGrid == UNROLLED_LOOP_INDEX )'
  const mix='if ( probeGrid != -1 && probesIntensity[ i ] > 0.00001 )'
  const chunks=T.ShaderChunk
  const match=chunks.lights_fragment_begin.includes(select)||chunks.lights_fragment_begin.includes(mix)
  const [day,dim]=await Promise.all([atlas('open'),match?atlas('lower').catch(()=>null):null])
  if(!day)return null
  // The frames are recessed beyond the z=-4.2 m end of the grid.
  // Carry radiance from the inner reveal through to the outer pane.
  const marker='vec3 probeWorldNormal ='
  if(!chunks.lights_fragment_begin.includes('probeWorldPos.z = max('))
    chunks.lights_fragment_begin=chunks.lights_fragment_begin.replace(marker,
      'probeWorldPos.z = max(probeWorldPos.z, -4.063);\n\t\t'+marker)
  const group=new T.Group()
  group.name='Lighting from the window and ceiling panels'
  group.userData.noExport=true
  group.openLight=day.userData.openLight
  group.add(day)
  if(dim){
    chunks.lights_fragment_begin=chunks.lights_fragment_begin.replace(select,mix)
    group.add(dim)
  }
  group.applyLight=(strength,t)=>{
    day.intensity=strength*(1-t*(dim?1:.18))
    if(dim)dim.intensity=strength*t
  }
  group.applyLight(1,0)
  return group
}
