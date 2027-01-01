// An original seamless simulation material. The Forbo reference (materials-16,
// materials-17) sets the mean visible reflectance and approximate grain variance.
// No publisher image pixels are embedded here or in the portable exports.
import * as T from 'three'
export function mottledVinyl(){
  const n=1024, map=document.createElement('canvas')
  map.width=map.height=n
  const g=map.getContext('2d',{alpha:false})
  let seed=38411907
  function u(){seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296}
  const noise=()=>u()+u()+u()+u()-2
  // A low frequency cloud, a middle grain and a fine particulate layer are
  // tileable by construction. The repetition scale is an appearance estimate.
  const variances=new Float32Array(n*n)
  for(const [w,amt] of [[11,2],[57,4.1],[244,5.6],[512,4.4]]){
    const tones=Float32Array.from({length:w*w},()=>noise()*amt)
    for(let i=0;i<n;++i){
      const y=i*w/n, a=y|0,b=(a+1)%w,v=y-a
      for(let j=0;j<n;++j){
        const x=j*w/n,l=x|0,r=(l+1)%w,f=x-l
        const top=tones[a*w+l]*(1-f)+tones[a*w+r]*f
        const bot=tones[b*w+l]*(1-f)+tones[b*w+r]*f
        variances[i*n+j]+=top*(1-v)+bot*v
      }
    }
  }
  // A minority of the flecks have a darker, asymmetric core. Keep the
  // broad mottling and compensate the average change to the silver grey.
  let fleckSum=0
  for(let k=0;k<7900;++k){
    const x=(u()*n)|0,y=(u()*n)|0, radius=1.5+u()**2*5.7
    const a=1+u()*.8,b=noise()*.4,c=noise()*10,r=Math.ceil(radius)
    const dark=k%11===5
    for(let p=-r;p<=r;++p)for(let q=-r;q<=r;++q){
      const d=(p*p+(a*q+b*p)**2)/radius**2
      if(d>=1)continue
      // Vary the taper around the edge of each chip.
      const tip=p/radius
      const center=dark?29*Math.max(0,1-1.35*d+.43*tip*(4*tip*tip-3*d)):0
      fleckSum+=center
      variances[((y+p)&1023)*n+((x+q)&1023)]+=(d>.8?1.8:c)-center
    }
  }
  const correction=fleckSum/(n*n)
  const pixels=g.createImageData(n,n)
  for(let i=0;i<n*n;++i){
    const v=variances[i]+noise()*4.6+correction
    const off=i*4
    pixels.data[off]=184+v
    pixels.data[off+1]=182+v
    pixels.data[off+2]=181.8+v+noise()
    pixels.data[off+3]=255
  }
  g.putImageData(pixels,0,0)
  const texture=new T.CanvasTexture(map)
  texture.name='Silver grey vinyl · reconstructed 47% LRV'
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=8
  texture.repeat.set(6.283746657/.53,9.08326413/.53)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}
export function floorFinish(material,normal){
  material.color.setRGB(1,1,1)
  material.map=mottledVinyl()
  material.roughness=.384
  material.normalMap=normal
  material.normalScale.set(.024,.024)
  material.metalness=0
}
