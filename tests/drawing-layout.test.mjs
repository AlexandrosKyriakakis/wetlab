import test from 'node:test'
import assert from 'node:assert/strict'
import {division,ports,planar,zoomAt,newPose,sampleWithin,projected,orthogonal} from '../src/ui/drawing-layout.js'
import {projection} from '../src/ui/drawing-model.js'
import {Vector3} from 'three'
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const sizes=[[90,80,40],[278.9,10.9,114.9],[6000,6,800],[5,4,0],[6600,2880,8800],[6,740,12],[677,789,738],[597,1884,699]]
const plane=(W,H,D,view)=>projection({extent:new Vector3(W,H,D).multiplyScalar(.001),center:new Vector3()},view,1723)
test('top, front and right share a single scale for flat, thin, wide and tall objects',()=>{
  for(const [W,H,D] of sizes)for(const [w,h] of [[738,353],[900,554],[1024,560],[2000,980],[3200,1870]]){
    const {left,high,pixels}=division({W,H,D},w,h)
    const views=ports.slice(0,3).map(port=>{
      const im=plane(W,H,D,port)
      const width=port==='right'?w-left-1:left,height=port==='top'?high:h-high-1
      const plan=planar(port,im,width,height,pixels,newPose())
      near(plan.px,pixels)
      assert.ok(plan.x-plan.u*pixels/2>=19.99)
      assert.ok(plan.y-plan.v*pixels/2>=38.99)
      return plan
    })
    near(views[1].x,views[0].x)
    near(views[1].y,views[2].y)
  }
})
test('a zoom under the pointer preserves the anchor and physical measurements',()=>{
  for(const [W,H,D] of sizes)for(const port of ports){
    const move=newPose(),im=plane(W,H,D,port)
    const layout=()=>planar(port,im,1180,800,0,move)
    const initial=layout()
    const pos={x:initial.u*.375,y:-initial.v*.27}
    const anchor=initial.screen(pos)
    zoomAt(move,initial,pos,anchor,3.8)
    const updated=layout()
    const same=updated.local(anchor)
    near(pos.x,same.x);near(pos.y,same.y)
    const a=sampleWithin({x:1e6,y:1e6},updated)
    const b=sampleWithin({x:-1e6,y:-1e6},updated)
    near(projected(a,b),Math.hypot(initial.u,initial.v))
    near(projected(a,orthogonal(a,b)),Math.max(initial.u,initial.v))
    zoomAt(move,updated,same,anchor,.001)
    assert.deepEqual(move,newPose())
  }
})
