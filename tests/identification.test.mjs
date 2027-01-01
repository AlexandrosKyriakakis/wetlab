import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {bank} from '../server/answers.mjs'
import {rank,close} from '../server/semantic.mjs'
import {lookupProduct} from '../server/semantic/products.mjs'
import {equipment,plainName,identify,basis,productFor} from '../src/products.js'
import {guide} from '../src/guide.js'
after(close)
test('every equipment identification has an evidence grade and a stated limit',()=>{
  const keys=new Set()
  for(const item of equipment){
    assert(!keys.has(item.key));keys.add(item.key)
    const {body,tip,target,refs}=identify(item,true)
    assert.equal(tip,'product-'+item.key)
    assert(body.includes(item.limit)&&(item.grade==='display'||body.includes(plainName(item))))
    assert(!body.includes('..'))
    assert(body.includes(basis[item.grade][1])&&guide[target]&&refs.length>0)
    assert.equal(lookupProduct('Who makes the '+item.part+'?'),'product/'+item.key,item.part)
  }
  assert.equal(identify().tip,'products')
  assert.equal(productFor('bottles',{name:'Bottle',getObjectByName:()=>({material:{name:'SIMAX amber'}})}).key,'amber')
  assert.equal(productFor('glass',{name:'Large flask'}).key,'flask')
})
test('equipment aliases resolve to the intended exhibit',async()=>{
  for(const [prompt,id] of [
    ['What brand is the robot arm?', 'fr3'],['Which brand is the microscope?', 'lv100'],
    ['Which model is the teaching microscope?', 'ei'],['Who makes the monitor?', 'p2425h'],
    ['Who makes the reader?', 'g5'],['What brand is the water spectrophotometer?', 'dr6000'],
    ['Who makes the amber bottles?', 'amber'],['What brand are the glasses?', 'rush'],
    ['What is the brand of the centrifuge?', '5425'],['What model is the laptop-sized monitor on the optical bench?', 'console'],
    ['Who makes the pen?', 'jotter'],['What is the brand of the fridge?', 'srfvg'],
    ['Who makes the faucet?', 'tap'],['How wide is the island?', 'island'],
    ['PX224/E','px224'],['What model is the glass filter?', 'holder'],['What model is the stand for the tablet?', 'r1'],
  ]){
    const value=await rank(prompt,bank)
    assert.equal(value.id,'product/'+id,prompt)
  }
  for(const q of ['What is the arm doing?','What is it doing?','What is the next stage?','Can I see the equipment list?']){
    assert(!String((await rank(q,bank)).id).startsWith('product/'))
  }
})
