// The packed surface atlas contains only static geometry from Moneta.glb.
// Coordinates, eye positions and returned distances use Three.js world metres.
// Boxes reject work. A result always comes from a triangle at the captured pose.
const invalid=()=>{throw new Error('Unrecognized or incomplete Moneta surface data')}
const pause=()=>new Promise(resolve=>setTimeout(resolve,0))

/** Decode gzip bytes, or plain bytes if the host already handled Content-Encoding.
 * Returns cast([ox,oy,oz],[dx,dy,dz]) → {id,key?,name,point,distance} or null.
 * Decode once and reuse the synchronous function for all eight eyes.
 */
export async function decodeSolids(input){
  if(!(input instanceof Uint8Array))throw new TypeError('Expected surface data as a Uint8Array')
  const zipped=input[0]===31&&input[1]===139
  const buffer=zipped?await new Response(new Blob([input]).stream()
    .pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():new Uint8Array(input).buffer
  if(buffer.byteLength<8||new DataView(buffer).getUint32(0)!==0x4d4e5331)invalid() // MNS1
  const length=new DataView(buffer).getUint32(4,true)
  if(length>buffer.byteLength-8)invalid()
  const {blockSize,shapes,instances,labels,masks}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,length)))
  if(!blockSize||blockSize%3||!shapes?.length||!instances?.length||!labels?.length||!Array.isArray(masks))invalid()
  let offset=8+Math.ceil(length/8)*8,nv=0,nu=0,ni=0,nb=instances.length
  const layout=shapes.map(([vertices,count,uv])=>{
    if(!(vertices>0&&vertices<=32768&&count>0&&count%3===0))invalid()
    const shape={base:3*nv,tex:2*nu,start:ni,end:ni+count,block:count>blockSize?nb*6:-1}
    nv+=vertices
    ni+=count
    if(uv)nu+=vertices
    if(count>blockSize)nb+=Math.ceil(count/blockSize)
    return shape
  })
  function take(Type,count){
    const from=offset
    offset+=count*Type.BYTES_PER_ELEMENT
    if(offset>buffer.byteLength)invalid()
    return new Type(buffer,from,count)
  }
  const transforms=take(Float64Array,instances.length*12)
  const bounds=take(Float32Array,nb*6),uv=take(Float32Array,nu*2)
  const xyz=take(Uint8Array,nv*12),lanes=take(Uint8Array,ni*2)
  const decals=masks.map(([w,h])=>({w,h,bits:take(Uint8Array,Math.ceil(w*h/8))}))
  if(offset!==buffer.byteLength)invalid()

  // No mesh construction in the browser. Undo the lossless byte shuffle in
  // short slices, reusing the unpacked storage for both positions and indices.
  const scratch=new Uint8Array(Math.max(xyz.length,lanes.length))
  let since=performance.now()
  scratch.set(xyz)
  for(let lane=0;lane<12;lane++){
    const start=lane*nv
    for(let i=0,j=lane;i<nv;i++,j+=12)xyz[j]=scratch[start+i]
    if(performance.now()-since>5){await pause();since=performance.now()}
  }
  const positions=new Float32Array(buffer,xyz.byteOffset,3*nv)
  const indices=new Uint16Array(buffer,lanes.byteOffset,ni)
  scratch.set(lanes)
  for(const s of layout){
    let vertex=0
    for(let i=s.start;i<s.end;i++){
      const delta=scratch[i]|(scratch[i+ni]<<8)
      vertex+=(delta>>>1)^-(delta&1)
      indices[i]=vertex
    }
    if(performance.now()-since>5){await pause();since=performance.now()}
  }
  return caster({blockSize,layout,instances,labels,transforms,bounds,positions,indices,uv,decals})
}

// Slab test. Avoid 0 × Infinity for axial rays starting on a box face.
function reciprocal(x){return x===0?1e300:1/x}
function intersects(b,i,x,y,z,rx,ry,rz,max){
  const x0=(b[i]-x)*rx,x1=(b[i+1]-x)*rx
  const y0=(b[i+2]-y)*ry,y1=(b[i+3]-y)*ry
  const z0=(b[i+4]-z)*rz,z1=(b[i+5]-z)*rz
  return Math.max(0,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1))<=
    Math.min(max,Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1))
}

// Empty texels on artwork must not intercept the ray. Real glass and clear
// panels are measurable physical surfaces, even where an object shows through.
function printed(mask,uv,tex,a,b,c,u,v){
  a=tex+2*a
  b=tex+2*b
  c=tex+2*c
  const w=1-u-v
  const x=Math.floor(mask.w*(w*uv[a]+u*uv[b]+v*uv[c]))
  const y=Math.floor(mask.h*(w*uv[a+1]+u*uv[b+1]+v*uv[c+1]))
  const i=Math.max(0,Math.min(mask.h-1,y))*mask.w+Math.max(0,Math.min(mask.w-1,x))
  return mask.bits[i>>3]&(1<<(i&7))
}

function caster({blockSize,layout,instances,labels,transforms:m,bounds,positions:p,indices,uv,decals}){
  return function cast(origin,direction){
    if(origin?.length!==3||direction?.length!==3)return null
    const x=origin[0],y=origin[1],z=origin[2]
    const norm=Math.hypot(direction[0],direction[1],direction[2])
    if(!(norm>0)||!Number.isFinite(norm)||!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return null
    const dx=direction[0]/norm,dy=direction[1]/norm,dz=direction[2]/norm
    const rx=reciprocal(dx),ry=reciprocal(dy),rz=reciprocal(dz)
    let distance=Infinity,label
    for(let n=0;n<instances.length;n++){
      if(!intersects(bounds,n*6,x,y,z,rx,ry,rz,distance))continue
      const instance=instances[n],s=layout[instance[0]],base=s.base,t=12*n
      const decal=decals[instance[2]],twoSides=instance[3]
      // Inverse affine transform. Keep the local direction unnormalized so
      // the triangle parameter remains a distance in the original world.
      const ox=m[t]*x+m[t+1]*y+m[t+2]*z+m[t+3]
      const oy=m[t+4]*x+m[t+5]*y+m[t+6]*z+m[t+7]
      const oz=m[t+8]*x+m[t+9]*y+m[t+10]*z+m[t+11]
      const vx=m[t]*dx+m[t+1]*dy+m[t+2]*dz
      const vy=m[t+4]*dx+m[t+5]*dy+m[t+6]*dz
      const vz=m[t+8]*dx+m[t+9]*dy+m[t+10]*dz
      const ix=reciprocal(vx),iy=reciprocal(vy),iz=reciprocal(vz)
      for(let j=s.start,block=s.block;j<s.end;j+=blockSize,block+=6){
        if(block>=0&&!intersects(bounds,block,ox,oy,oz,ix,iy,iz,distance))continue
        const end=Math.min(s.end,j+blockSize)
        // Möller–Trumbore with the original primitive's backface setting.
        for(let i=j;i<end;i+=3){
          const a=base+3*indices[i],b=base+3*indices[i+1],c=base+3*indices[i+2]
          const ax=p[a],ay=p[a+1],az=p[a+2]
          const axb=p[b]-ax,ayb=p[b+1]-ay,azb=p[b+2]-az
          const axc=p[c]-ax,ayc=p[c+1]-ay,azc=p[c+2]-az
          const px=vy*azc-vz*ayc,py=vz*axc-vx*azc,pz=vx*ayc-vy*axc
          const det=axb*px+ayb*py+azb*pz
          if(det===0||(!twoSides&&det<0))continue
          const sx=ox-ax,sy=oy-ay,sz=oz-az
          const u=(sx*px+sy*py+sz*pz)/det
          // Inclusive shared edges. Rounding near a triangle diagonal can
          // otherwise let a ray pass between two adjoining triangles.
          if(u< -1e-12||u>1+1e-12)continue
          const qx=sy*azb-sz*ayb,qy=sz*axb-sx*azb,qz=sx*ayb-sy*axb
          const v=(vx*qx+vy*qy+vz*qz)/det
          if(v< -1e-12||u+v>1+1e-12)continue
          const d=(axc*qx+ayc*qy+azc*qz)/det
          if(!(d>0&&d<distance))continue
          if(decal&&!printed(decal,uv,s.tex,indices[i],indices[i+1],indices[i+2],u,v))continue
          distance=d
          label=labels[instance[1]]
        }
      }
    }
    return label?{...label,point:[x+dx*distance,y+dy*distance,z+dz*distance],distance}:null
  }
}
