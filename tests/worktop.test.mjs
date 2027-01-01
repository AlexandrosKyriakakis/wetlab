import test from 'node:test'
import assert from 'node:assert/strict'
import {surfaces,gap,onTop,toWorld,supported,firstSpace,touches,slide,fits} from '../src/worktop.js'
const flask={side:0,w:106,d:106,r:53,u:0,v:0,a:0,code:'a'}
const pad={side:0,w:225,d:315,r:0,u:0,v:0,a:0,code:'board'}
const pen={side:0,w:12,d:135,r:0,u:0,v:0,a:0,code:'pen'}
test('right, left and front edges of the two continuous worktop patches',()=>{
 for(const [side,t] of surfaces.entries())for(let x=0;x<=100;x++)for(let y=0;y<=100;y++){
    const u=(x/100-.5)*t.width,v=(y/100-.5)*t.depth
    const [X,Y,Z]=toWorld({side,u,v})
    assert.equal(Y,.9)
    assert(side?X>=-2.61000001&&X<=-2.19999999&&Z>=-2.610001&&Z<=-1.989999:X>=2.209999&&X<=2.620001&&Z>=.389999&&Z<=1.130001)
    const p=onTop(side,X,Z);assert(Math.hypot(u-p.u,v-p.v)<1e-8)
 }
})
test('clipboard turns a full circle while centred on either panel',()=>{
 for(let side=0;side<=1;side++){
   let p={...pad,side}
   for(let i=0;i<360;i++){p=slide(p,[],0,0,p.a+1);assert(supported(p));assert.equal(p.a,(i+181)%360-180)}
 }
})
test('an arbitrarily large drag cannot skip through a pen or the edge',()=>{
 const target={...pen,code:'pen2'}
 const p=slide({...pen,u:-270},[target],1000000,0)
 assert(p.u<0&&p.u>=-16&&!touches(p,target))
 const dragged=slide({...flask,u:-240},[target],450,0)
 assert(dragged.u<=-(target.w/2+flask.r+gap)&&!touches(target,dragged))
 assert(!touches({...pad,side:1},flask))
 const corner=slide(flask,[],1000,1000)
 assert(supported(corner)&&corner.u>300&&corner.v>=149)
})
test('a range of bent and straight moves preserve support, clearance and object identity',()=>{
 let seed=341,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const occupied=[]
 for(let i=0;i<11;i++){
   const p=firstSpace({...([pad,flask,pen][Math.min(i,2)]),code:String(i)},occupied)
   assert(p&&fits(p,occupied));occupied.push(p)
 }
 for(let n=0;n<400;n++){
   const i=Math.floor(rand()*occupied.length),o=occupied[i]
   const p=slide(o,occupied,rand()*1000-500,rand()*560-280,rand()*360)
   assert(fits(p,occupied))
   assert.equal(p.code,o.code)
   occupied[i]=p
 }
 assert.equal(firstSpace({...pad,w:955,d:1290,code:'no'},occupied),null)
})
