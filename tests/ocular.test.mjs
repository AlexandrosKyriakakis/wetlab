import test from 'node:test'
import assert from 'node:assert/strict'
import {home,camera,rectangle,fieldPixels,displayedScale,zoomAt,view,specimen,lengthText,separation,validPoint,meanCodes} from '../src/ui/ocular-math.js'
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b)
test('a millimetre corresponds to the black graphic, excluding its surrounding box',()=>{
 assert.equal(lengthText([0,5],[365,5]),'≈ 1.00 mm')
 assert.equal(lengthText([0,5],[0,78]),'≈ 0.20 mm')
 assert.equal(lengthText([0,5],[1,5]),'< 0.01 mm')
 near(separation([61,84],[61+219,84+292]),1)
 near(separation([63,90],[63+219,90+292]),1)
})
test('continuous scale, inverse mapping and zoom at an image point',()=>{
 for(const size of [239.73,358,489.5,1024,3968.8])for(let i=0;i<1000;i++){
   const k=i/999,z=1+9*k,c={...home(),zoom:z}
   const b=displayedScale(c,size)
   near(b.span/size,b.mm*365/fieldPixels(c))
   assert(b.span/size<=.255&&b.span/size>.08)
   const pos=[size*(.6-.23*k),size*(.32+.41*k)]
   const pt=specimen(c,size,pos),v=view(c,size,pt)
   v.forEach((value,i)=>near(value,pos[i]))
   const changed=zoomAt(c,size,z+.8,pos)
   const after=specimen(changed,size,pos)
   after.forEach((value,i)=>near(value,pt[i]))
 }
})
test('only specimen, never scale stamp pixels, can enter the readout',()=>{
 const c=camera({x:-10,y:1e6,zoom:1e6})
 assert.deepEqual(c,{x:7,y:1609,zoom:10})
 assert(c.y+6+6<1627)
 assert(validPoint([7,0])&&!validPoint([0,rectangle[1]])&&!validPoint([NaN,7]))
 assert.deepEqual(meanCodes(new Uint8ClampedArray([233,20,255,255,30,0,45,255])),[132,10,150])
})
