import test from 'node:test'
import assert from 'node:assert/strict'
import {validAddress,targetFor,validInfo} from '../src/panorama/review.js'
import {inspectionReply} from '../src/ui/inspection-reply.js'
import {questionContext} from '../src/ui/sight.js'
import {published} from '../src/ui/drawing-data.js'
import {sourcesFor,cornerFor} from '../src/ui/drawing-references.js'
import {atlas} from '../src/ui/drawing-index.js'
import {drawingCaption} from '../src/ui/drawing-captions.js'
const w={exhibits:new Map([['desk',[{}]],['fridge',[{}]]]),details:[{id:'desk',which:0,key:'keyboard'}]}
const row={id:'desk',which:0,key:'keyboard',mode:'studio',serial:7}
const testAction=(op,card=row,more={})=>targetFor(w,{op,epoch:'visit',serial:7,...more},card,'visit')
test('an auxiliary display only requests the available object in the current study',()=>{
 assert.ok(validAddress(w,row)&&validInfo(w,row))
 for(const fields of [{which:-1},{which:1},{which:NaN},{which:'0'},{key:'shelf'},{id:'record'},{serial:undefined},{mode:'room'}])assert.ok(!validInfo(w,{...row,...fields}))
 assert.equal(testAction('swap').op,'drawing')
 assert.equal(testAction('swap',{...row,mode:'drawing'}).op,'studio')
 for(const op of ['hold','reset','submit','act-0','apply'])assert.equal(testAction(op),undefined)
 assert.equal(testAction('close',row,{serial:6}),undefined)
 assert.equal(testAction('where',row,{epoch:'expired'}),undefined)
 assert.equal(testAction('where',null),undefined)
 assert.equal(testAction('choose',row,{address:{...row,key:'other'}}),undefined)
 assert.deepEqual(testAction('choose',row,{address:{id:'fridge',which:0,key:''}}),{op:'studio',id:'fridge',which:0,key:''})
})
test('the eight unique corners begin on the meaningful face of each item',()=>{
 for(const a of atlas){
   const dirs=Array.from({length:8},(_,k)=>cornerFor(a,k))
   assert.equal(new Set(dirs.map(v=>v.join(' '))).size,8)
   for(const v of dirs)assert.equal(v.every(n=>Math.abs(n)===1),true)
 }
 assert.deepEqual(cornerFor({id:'room',key:'diffuser'}),[1,-1,1])
 assert.deepEqual(cornerFor({id:'incubator',key:'liner'}),[1,1,-1])
 assert.ok(sourcesFor(row).includes('office-11'))
})
test('the MacBook explains the difference between cabinet and handle in the captured context',()=>{
 const card={id:'fridge',key:'',which:0,title:'Glass-front refrigerator',notes:drawingCaption('fridge'),refs:['cabinets-01'],
    size:published('fridge'),mm:{W:597,H:1884,D:699},serial:83,mode:'drawing'}
 const frozen=questionContext({review:card,s:{},job:{}})
 card.mm.D=1300
 const dims=inspectionReply(frozen.review,null,'What size is this part?')
 assert.match(dims.body,/699 mm deep/)
 assert.match(dims.body,/654 mm deep/)
 assert.match(dims.body,/pull/)
 assert.deepEqual(dims.refs,['cabinets-01'])
 assert.match(inspectionReply(frozen.review,'massMath','Why can the sizes differ?').body,/handle/)
 assert.match(inspectionReply(card,null,'How do I read this drawing?').body,/omits distance/)
 assert.match(inspectionReply(card,'selected','What is this?').body,/refrigerator/i)
 assert.equal(inspectionReply(card,'now','What is happening right now?'),null)
 assert.equal(inspectionReply(card,'repeat','Repeat that.'),null)
 const bare={...card,size:[]}
 assert.match(inspectionReply(bare,'fidelity','How accurate is this model?').body,/no independent published dimension/)
})
