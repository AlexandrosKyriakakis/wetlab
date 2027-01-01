import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {choices,handBounds,targetPose,handLayer,eligible} from '../src/scene/hand.js'

const V=(...a)=>new T.Vector3(...a)
const cube=(x,y,z)=>new T.Mesh(new T.BoxGeometry(x,y,z),new T.MeshBasicMaterial())
function props(){
 const p=new T.Group()
 p.position.set(-1.37,.91,-2.613)
 p.rotation.y=1.28
 const dry=new T.Group()
 dry.name='Empty low-form beaker'
 dry.position.set(.13,.25,.42)
 dry.rotation.y=-.192
 p.add(dry)
 const body=cube(.07,.091,.07)
 body.position.y=.0455
 const shadow=cube(.3,.001,.3)
 shadow.userData.shadowCard=true
 const absent=cube(.55,.008,.9)
 absent.visible=false
 dry.add(body,shadow,absent)
 const blue=dry.clone()
 const fill=cube(.05,.022,.05)
 fill.name='Illustrative water surface'
 blue.add(fill)
 const green=dry.clone()
 const tint=fill.clone()
 tint.name='Water tint'
 green.add(tint)
 p.add(blue,green)
 p.updateMatrixWorld(true)
 const w={exhibits:new Map([['glass',[dry,blue,green]]])}
 return {p,dry,blue,green,body,shadow,absent,w}
}
test('hotspots prefer the exact dry display item and exclude the two fluid representations',()=>{
 const {w,dry,blue,green}=props()
 const {main,all}=choices(w)
 assert.equal(all.length,1);assert.equal(main.length,1)
 assert.equal(all[0].node,dry)
 for(const g of [blue,green,dry])assert.equal(eligible(w,'glass',g)[0].node,dry)
 assert.deepEqual(eligible(w,'reader',dry),[])
})
test('visible local geometry governs size, independently of parent rotation, hidden elements and contact shadows',()=>{
 const {w}=props()
 const b=handBounds(choices(w).all[0])
 assert(b.span.distanceTo(V(.07,.091,.07))<1e-8)
 assert(b.center.distanceTo(V(0,.0455,0))<1e-8)
})
test('500 independent rotations and distances leave parent transforms, visibility, model size and rest pose intact',()=>{
 const {w,body,dry,shadow,absent}=props()
 const item=choices(w).all[0],b=handBounds(item),eye=new T.PerspectiveCamera()
 const h=handLayer(w)
 const base=body.matrixWorld.clone(),original=dry.matrix.clone()
 let refresh=0
 const maps={dirty(){refresh++}}
 for(let i=0;i<500;i++){
   const k=i*.697
   eye.position.set(Math.sin(k)*2,1.58,Math.cos(k))
   eye.rotation.set(-.19+k*.008,.25*k,0,'YXZ')
   const rotation=new T.Quaternion().setFromEuler(new T.Euler(k,2*k,3*k))
   const f=targetPose(eye,b,rotation,.16,-.04,.216+i/1000)
   const pose={code:item.code,matrix:f.matrix.toArray()}
   try{
     h.mount(pose,maps)
     assert.equal(h.held,dry)
     assert.equal(shadow.visible,false)
     assert.equal(absent.visible,false)
     assert(body.getWorldPosition(V()).distanceTo(f.p)<1e-8)
     assert(Math.abs(dry.matrixWorld.determinant()-1)<1e-12)
     const test=V(.16,-.04,-.216-i/1000).applyQuaternion(eye.quaternion).add(eye.position)
     assert(test.distanceTo(f.p)<1e-8)
   }finally{h.restore()}
   assert.equal(h.held,null)
   assert.equal(shadow.visible,true)
   assert.equal(absent.visible,false)
   assert.equal(dry.matrixAutoUpdate,true)
   assert(original.equals(dry.matrix))
   assert(base.equals(body.matrixWorld))
 }
 h.mount(null,maps);h.restore()
 assert.equal(refresh,501)
})
